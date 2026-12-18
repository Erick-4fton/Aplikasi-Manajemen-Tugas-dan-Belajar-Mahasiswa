// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { StudentDashboardWorkspace } from '@/components/dashboard/StudentDashboardWorkspace';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppearanceForm } from '@/components/forms/AppearanceForm';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { ThemeToggle } from '@/components/navigation/ThemeToggle';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

const refreshMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    refresh: refreshMock,
  }),
  usePathname: () => '/mahasiswa/dashboard',
}));

describe('Phase 2E Shared UI Components', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders StatusBadge with explicit text label and semantic class', () => {
    render(<StatusBadge label="Sedang Dikerjakan" variant="warning" icon="bi-clock" />);
    const labelEl = screen.getByText('Sedang Dikerjakan');
    expect(labelEl).toBeInTheDocument();
    expect(labelEl.parentElement).toHaveClass('badge', 'text-bg-warning');
  });

  it('renders EmptyState title, description, and optional action', () => {
    render(
      <EmptyState
        title="Belum ada tugas"
        description="Tambahkan tugas baru untuk mulai mencatat jadwal."
        action={<button type="button">Tambah Tugas</button>}
      />
    );
    expect(screen.getByRole('heading', { name: 'Belum ada tugas' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tambah Tugas' })).toBeInTheDocument();
  });

  it('toggles Light/Dark theme attribute on documentElement and syncs with AppearanceForm', () => {
    document.documentElement.dataset.theme = 'light';
    document.documentElement.setAttribute('data-bs-theme', 'light');

    render(
      <>
        <ThemeToggle initialTheme="light" />
        <AppearanceForm initialTheme="light" />
      </>
    );

    const button = screen.getByRole('button', { name: 'Ubah ke tema gelap' });
    const lightRadio = screen.getByLabelText('Light Mode (Terang)') as HTMLInputElement;
    const darkRadio = screen.getByLabelText('Dark Mode (Gelap)') as HTMLInputElement;

    expect(lightRadio.checked).toBe(true);
    expect(darkRadio.checked).toBe(false);

    fireEvent.click(button);

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.getAttribute('data-bs-theme')).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Ubah ke tema terang' })).toBeInTheDocument();
    expect(darkRadio.checked).toBe(true);
    expect(lightRadio.checked).toBe(false);

    fireEvent.click(lightRadio);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.getAttribute('data-bs-theme')).toBe('light');
    expect(screen.getByRole('button', { name: 'Ubah ke tema gelap' })).toBeInTheDocument();
  });

  it('handles ConfirmModal open/close, Escape key, and confirm callback', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmModal
        open={true}
        title="Arsipkan Tugas?"
        message="Tugas akan dipindahkan ke riwayat arsip."
        confirmLabel="Ya, Arsipkan"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByText('Arsipkan Tugas?')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Ya, Arsipkan' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('filters unified academic and personal tasks in StudentDashboardWorkspace and highlights MobileBottomNav', () => {
    render(
      <>
        <StudentDashboardWorkspace
          tasks={[
            {
              key: 'academic-1',
              idTugas: '10',
              taskType: 'academic',
              judulTugas: 'Implementasi REST API',
              courseLabel: 'IF302 — RPL',
              priorityLabel: 'Tinggi',
              statusLabel: 'Sedang Dikerjakan',
              isClosed: false,
              deadlineIso: '2026-12-15T16:59:00.000Z',
              actionHref: '/mahasiswa/academic-tasks/10',
              actionLabel: 'Update Progres',
            },
            {
              key: 'personal-2',
              idTugas: '20',
              taskType: 'personal',
              judulTugas: 'Rangkuman Normalisasi 3NF',
              courseLabel: 'IF204 — Basis Data',
              priorityLabel: 'Sedang',
              statusLabel: 'Belum Dikerjakan',
              isClosed: false,
              deadlineIso: '2026-12-16T13:00:00.000Z',
              actionHref: '/mahasiswa/tasks/personal/20',
              actionLabel: 'Detail',
            },
          ]}
          studySessions={[
            {
              idAktivitas: '5',
              judulAktivitas: 'Sesi Fokus REST API',
              courseCode: 'IF302',
              waktuMulaiIso: '2026-12-14T12:30:00.000Z',
              durasiMenit: 90,
              statusLabel: 'Direncanakan',
            },
          ]}
        />
        <MobileBottomNav role="mahasiswa" />
      </>
    );

    expect(screen.getByText('Implementasi REST API')).toBeInTheDocument();
    expect(screen.getByText('Rangkuman Normalisasi 3NF')).toBeInTheDocument();
    expect(screen.getByText('Sesi Fokus REST API')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Akademik (1)' }));
    expect(screen.getByText('Implementasi REST API')).toBeInTheDocument();
    expect(screen.queryByText('Rangkuman Normalisasi 3NF')).not.toBeInTheDocument();

    const homeLink = screen.getByRole('link', { name: 'Beranda' });
    expect(homeLink).toHaveAttribute('aria-current', 'page');
  });
});

