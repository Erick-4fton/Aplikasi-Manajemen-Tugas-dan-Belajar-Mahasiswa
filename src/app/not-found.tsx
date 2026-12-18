import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <main
      id="main-content"
      className="app-guest d-flex flex-column align-items-center justify-content-center"
    >
      <section className="app-card app-guest-card p-4 text-center">
        <i className="bi bi-compass fs-1 text-secondary d-block mb-2" aria-hidden="true" />
        <h1 className="h4 fw-bold mb-2">Halaman Tidak Ditemukan (404)</h1>
        <p className="text-secondary small mb-4">
          Resource yang Anda cari tidak tersedia atau Anda tidak memiliki akses ke halaman ini.
        </p>
        <div className="d-flex justify-content-center gap-2">
          <Link href="/" className="btn btn-primary btn-sm">
            Kembali ke Beranda
          </Link>
          <Link href="/login" className="btn btn-outline-secondary btn-sm">
            Halaman Login
          </Link>
        </div>
      </section>
    </main>
  );
}

