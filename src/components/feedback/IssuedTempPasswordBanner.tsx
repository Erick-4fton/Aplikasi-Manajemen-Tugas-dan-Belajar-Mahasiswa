'use client';

export interface IssuedTempPasswordBannerProps {
  username: string;
  temporaryPassword: string;
  expiresAt: string;
  onDismiss?: () => void;
}

export function IssuedTempPasswordBanner({
  username,
  temporaryPassword,
  expiresAt,
  onDismiss,
}: IssuedTempPasswordBannerProps) {
  const formattedExpiry = new Date(expiresAt).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="alert alert-warning d-flex justify-content-between align-items-start gap-3 mb-3" role="alert">
      <div>
        <div className="fw-bold mb-1">
          <i className="bi bi-key-fill me-2" aria-hidden="true" />
          Password Sementara (Ditampilkan Satu Kali)
        </div>
        <p className="mb-1 small">
          Salin dan serahkan kredensial berikut untuk akun <strong>@{username}</strong>. Password ini
          berlaku hingga <strong>{formattedExpiry} WIB</strong> dan wajib diganti pada login pertama.
        </p>
        <div className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded bg-body border font-monospace fw-semibold">
          <span>{temporaryPassword}</span>
        </div>
      </div>
      {onDismiss ? (
        <button
          type="button"
          className="btn-close"
          aria-label="Tutup informasi password sementara"
          onClick={onDismiss}
        />
      ) : null}
    </div>
  );
}

