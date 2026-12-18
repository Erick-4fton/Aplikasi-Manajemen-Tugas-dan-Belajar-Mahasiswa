import 'dotenv/config';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

const E2E_RUN_ID = `${String(process.pid).slice(-4)}${String(Date.now()).slice(-6)}`;
const E2E_USER_PREFIX = `e2e_${E2E_RUN_ID}_`;
const PASSWORD_PLAIN = 'E2ePass123!';
const STUDENT_USER = `${E2E_USER_PREFIX}mhs`;
const LECTURER_USER = `${E2E_USER_PREFIX}dsn`;
const ADMIN_USER = `${E2E_USER_PREFIX}adm`;

async function expectZeroA11yViolations(page: Page, contextLabel: string) {
  await expect(page).toHaveTitle(/.+/);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(
    results.violations,
    `WCAG violations found on ${contextLabel}: ${JSON.stringify(
      results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => n.target),
      })),
      null,
      2
    )}`
  ).toEqual([]);
}

async function loginThroughUi(page: Page, username: string, expectedUrlPattern: RegExp) {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    await page.goto('/login');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill(PASSWORD_PLAIN);
    await page.getByRole('button', { name: 'Masuk' }).click();

    try {
      await expect(page).toHaveURL(expectedUrlPattern, { timeout: 10000 });
      return;
    } catch (error) {
      if (attempt === 2) {
        throw error;
      }
      await page.waitForTimeout(11000);
    }
  }
}

async function cleanupE2eData() {
  const testUsers = await prisma.user.findMany({
    where: { username: { startsWith: E2E_USER_PREFIX } },
    select: { id: true },
  });
  const testUserIds = testUsers.map((u) => u.id);

  const testStudents = await prisma.mahasiswa.findMany({
    where: { id_user: { in: testUserIds } },
    select: { id_mahasiswa: true },
  });
  const testStudentIds = testStudents.map((s) => s.id_mahasiswa);

  if (testUserIds.length > 0) {
    await prisma.notifikasi.deleteMany({
      where: { id_user: { in: testUserIds } },
    });
  }

  if (testStudentIds.length > 0 || testUserIds.length > 0) {
    const testTasks = await prisma.tugas.findMany({
      where: {
        OR: [
          ...(testStudentIds.length > 0
            ? [{ id_mahasiswa_pemilik: { in: testStudentIds } }]
            : []),
          ...(testUserIds.length > 0 ? [{ id_user: { in: testUserIds } }] : []),
        ],
      },
      select: { id_tugas: true },
    });
    const testTaskIds = testTasks.map((t) => t.id_tugas);

    if (testTaskIds.length > 0 || testStudentIds.length > 0) {
      await prisma.progresTugasAkademik.deleteMany({
        where: {
          OR: [
            ...(testTaskIds.length > 0 ? [{ id_tugas: { in: testTaskIds } }] : []),
            ...(testStudentIds.length > 0
              ? [{ id_mahasiswa: { in: testStudentIds } }]
              : []),
          ],
        },
      });
    }

    if (testTaskIds.length > 0) {
      await prisma.tugas.deleteMany({
        where: { id_tugas: { in: testTaskIds } },
      });
    }

    if (testStudentIds.length > 0) {
      await prisma.aktivitasBelajar.deleteMany({
        where: { id_mahasiswa: { in: testStudentIds } },
      });
      await prisma.enrollment.deleteMany({
        where: { id_mahasiswa: { in: testStudentIds } },
      });
    }
  }

  if (testUserIds.length > 0) {
    await prisma.mahasiswa.deleteMany({
      where: { id_user: { in: testUserIds } },
    });
    await prisma.guruDosen.deleteMany({
      where: { id_user: { in: testUserIds } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: testUserIds } },
    });
  }
}

test.describe('Phase 8 E2E & WCAG 2.2 AA Accessibility Audit', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    await cleanupE2eData();
    const passwordHash = await bcrypt.hash(PASSWORD_PLAIN, 12);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const stuUser = await tx.user.create({
        data: {
          username: STUDENT_USER,
          password: passwordHash,
          role: 'mahasiswa',
          is_active: true,
          must_change_password: false,
          created_at: now,
          updated_at: now,
        },
      });
      const uniqueDigits = `${String(process.pid).slice(-4)}${String(Date.now()).slice(-6)}`;
      await tx.mahasiswa.create({
        data: {
          id_user: stuUser.id,
          npm: `T94${uniqueDigits}`,
          nama_lengkap: 'Mahasiswa E2E A11y',
          is_archived: false,
          created_at: now,
          updated_at: now,
        },
      });

      const lecUser = await tx.user.create({
        data: {
          username: LECTURER_USER,
          password: passwordHash,
          role: 'guru_dosen',
          is_active: true,
          must_change_password: false,
          created_at: now,
          updated_at: now,
        },
      });
      await tx.guruDosen.create({
        data: {
          id_user: lecUser.id,
          nip_guru: `N94${uniqueDigits}`,
          nama_lengkap: 'Dosen E2E A11y',
          is_archived: false,
          created_at: now,
          updated_at: now,
        },
      });

      await tx.user.create({
        data: {
          username: ADMIN_USER,
          password: passwordHash,
          role: 'admin',
          is_active: true,
          must_change_password: false,
          created_at: now,
          updated_at: now,
        },
      });
    });
  });

  test.afterAll(async () => {
    await cleanupE2eData();
    await prisma.$disconnect();
  });

  test('audits guest & auth pages in both Light and Dark themes with 0 WCAG violations', async ({
    page,
  }) => {
    for (const path of ['/', '/login', '/register']) {
      await page.goto(path);
      await expectZeroA11yViolations(page, `${path} (light)`);

      const toggleBtn = page.getByRole('button', { name: /Ubah ke tema gelap/i });
      if (await toggleBtn.isVisible()) {
        await toggleBtn.click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
        await expectZeroA11yViolations(page, `${path} (dark)`);

        const backToLight = page.getByRole('button', { name: /Ubah ke tema terang/i });
        if (await backToLight.isVisible()) {
          await backToLight.click();
          await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
          await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light');
        }
      }
    }
  });

  test('verifies Mahasiswa E2E task creation, mobile drawer keyboard handling, and 0 WCAG violations', async ({
    page,
    isMobile,
  }) => {
    await loginThroughUi(page, STUDENT_USER, /\/mahasiswa\/dashboard/);
    await expectZeroA11yViolations(page, '/mahasiswa/dashboard');

    if (isMobile || (page.viewportSize()?.width ?? 1280) < 992) {
      const openMenu = page.getByRole('button', { name: 'Buka menu navigasi' });
      await openMenu.click();
      const drawer = page.getByRole('dialog', { name: 'Menu navigasi mobile' });
      await expect(drawer).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
    }

    await page.goto('/mahasiswa/tasks/personal/create');
    await expectZeroA11yViolations(page, '/mahasiswa/tasks/personal/create');

    await page.getByLabel('Judul Tugas').fill('Tugas E2E A11y Test');
    await page.getByRole('button', { name: 'Simpan Tugas Pribadi' }).click();
    await expect(page).toHaveURL(/\/mahasiswa\/tasks\/personal\/\d+/, {
      timeout: 15000,
    });
    await expectZeroA11yViolations(page, '/mahasiswa/tasks/personal/[id]');

    for (const route of [
      '/mahasiswa/tasks',
      '/mahasiswa/study-activities',
      '/mahasiswa/courses',
      '/notifications',
      '/account',
      '/account/appearance',
    ]) {
      await page.goto(route);
      await expectZeroA11yViolations(page, route);
    }
  });

  test('verifies Guru/Dosen routes pass WCAG 2.2 AA with 0 violations', async ({ page }) => {
    await loginThroughUi(page, LECTURER_USER, /\/guru-dosen\/dashboard/);

    for (const route of [
      '/guru-dosen/dashboard',
      '/guru-dosen/courses',
      '/guru-dosen/academic-tasks',
    ]) {
      await page.goto(route);
      await expectZeroA11yViolations(page, route);
    }
  });

  test('verifies Admin routes pass WCAG 2.2 AA with 0 violations', async ({ page }) => {
    await loginThroughUi(page, ADMIN_USER, /\/admin\/dashboard/);

    for (const route of [
      '/admin/dashboard',
      '/admin/students',
      '/admin/lecturers',
      '/admin/courses',
      '/admin/enrollments',
      '/admin/academic-monitoring',
    ]) {
      await page.goto(route);
      await expectZeroA11yViolations(page, route);
    }
  });
});

