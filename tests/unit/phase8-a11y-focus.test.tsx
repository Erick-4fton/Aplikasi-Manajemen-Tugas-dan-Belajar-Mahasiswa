// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

describe('Phase 8 Accessibility — ConfirmModal Keyboard Focus Trap', () => {
  it('traps Tab and Shift+Tab between modal buttons and closes on Escape', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmModal
        open={true}
        title="Konfirmasi Aksi"
        message="Apakah Anda yakin?"
        cancelLabel="Batal"
        confirmLabel="Lanjutkan"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    const cancelBtn = screen.getByRole('button', { name: 'Batal' });
    const confirmBtn = screen.getByRole('button', { name: 'Lanjutkan' });

    expect(document.activeElement).toBe(cancelBtn);

    // Shift+Tab from first focusable wraps to last focusable
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    // Tab from last focusable wraps back to first focusable
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: false });
    expect(document.activeElement).toBe(cancelBtn);

    // Escape triggers cancel
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

