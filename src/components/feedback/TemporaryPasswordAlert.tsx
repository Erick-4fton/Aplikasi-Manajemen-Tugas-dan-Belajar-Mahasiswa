import Link from 'next/link';

export interface TemporaryPasswordAlertProps {
  showActionLink?: boolean;
}

export function TemporaryPasswordAlert({
  showActionLink = false,
}: TemporaryPasswordAlertProps) {
  return (
    <div className="alert alert-warning d-flex align-items-start gap-2 mb-3" role="alert">
      <i className="bi bi-exclamation-triangle-fill mt-1" aria-hidden="true" />
      <div>
        <strong>Rotasi Password Diperlukan:</strong> Anda sedang menggunakan password sementara.
        Demi keamanan akun, segera tetapkan password baru sebelum mengakses fitur lainnya.
        {showActionLink ? (
          <div className="mt-2">
            <Link href="/account/password" className="btn btn-warning btn-sm fw-semibold">
              Ganti Password Sekarang
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}

