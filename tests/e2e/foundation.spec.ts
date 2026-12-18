import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Phase 2 Foundation Smoke & Accessibility', () => {
  test('renders home page with Light/Dark theme toggle and zero WCAG 2.2 AA violations', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Aplikasi Manajemen Tugas dan Belajar' })
    ).toBeVisible();

    const lightScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(lightScan.violations).toEqual([]);

    const toggleButton = page.getByRole('button', { name: /Ubah ke tema/i });
    await toggleButton.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page).toHaveTitle(/.+/);

    const darkScan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(darkScan.violations).toEqual([]);
  });

  test('health endpoint returns connected MySQL and Redis status', async ({ request }) => {
    const response = await request.get('/api/health');
    expect(response.status()).toBe(200);
    const json = (await response.json()) as {
      status: string;
      database: string;
      redis: string;
    };
    expect(json.status).toBe('ok');
    expect(json.database).toBe('connected');
    expect(json.redis).toBe('connected');
  });
});

