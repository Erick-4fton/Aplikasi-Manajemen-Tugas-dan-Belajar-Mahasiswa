import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { AppShell } from '@/components/layout/AppShell';
import { StudyActivityDetailActions } from '@/components/student/StudyActivityDetailActions';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { AuthGuardError } from '@/modules/auth/guard';
import { getStudyActivityById } from '@/modules/study-activities/service';

export const dynamic = 'force-dynamic';

export default async function StudyActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const { id } = await params;
  const activityId = parseBigIntId(id);
  if (!activityId) {
    notFound();
  }

  let activity;
  try {
    activity = await getStudyActivityById(session.user, activityId);
  } catch (error) {
    if (
      error instanceof NotFoundError ||
      (error instanceof AuthGuardError && error.status === 404)
    ) {
      notFound();
    }
    throw error;
  }

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Detail Aktivitas Belajar"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link href="/mahasiswa/study-activities" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Aktivitas Belajar
          </Link>
        </div>

        <section className="app-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <h2 className="h5 fw-bold mb-1">{activity.judul_aktivitas}</h2>
              <p className="text-secondary small mb-0">
                Mulai: {formatJakartaDateTime(activity.waktu_mulai)} · Durasi{' '}
                {activity.durasi_menit} menit
              </p>
            </div>
            <div className="d-flex gap-2">
              <StatusBadge
                label={activity.statusBelajar.nama_status}
                variant={
                  activity.statusBelajar.nama_status === 'Selesai' ? 'success' : 'primary'
                }
              />
              {activity.is_archived ? (
                <StatusBadge label="Diarsipkan" variant="warning" />
              ) : null}
            </div>
          </div>

          <dl className="row small mb-4">
            <dt className="col-sm-3 text-secondary">Mata Kuliah</dt>
            <dd className="col-sm-9">
              {activity.mataKuliah
                ? `${activity.mataKuliah.kode_mata_kuliah} — ${activity.mataKuliah.nama_mata_kuliah}`
                : 'Umum (Tanpa Mata Kuliah)'}
            </dd>
            <dt className="col-sm-3 text-secondary">Materi Belajar</dt>
            <dd className="col-sm-9" style={{ whiteSpace: 'pre-wrap' }}>
              {activity.materi_belajar ?? '—'}
            </dd>
          </dl>

          <StudyActivityDetailActions
            activityId={activity.id_aktivitas.toString()}
            judulAktivitas={activity.judul_aktivitas}
            isArchived={activity.is_archived}
          />
        </section>
      </div>
    </AppShell>
  );
}

