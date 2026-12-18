import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { AppShell } from '@/components/layout/AppShell';
import { PersonalTaskDetailActions } from '@/components/student/PersonalTaskDetailActions';
import { NotFoundError } from '@/lib/errors';
import { requirePageSession } from '@/lib/page-auth';
import { parseBigIntId } from '@/lib/serializer';
import { formatJakartaDateTime } from '@/lib/timezone';
import { AuthGuardError } from '@/modules/auth/guard';
import { getPersonalTaskById } from '@/modules/personal-tasks/service';

export const dynamic = 'force-dynamic';

export default async function PersonalTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { session, initialTheme } = await requirePageSession(['mahasiswa']);
  const { id } = await params;
  const taskId = parseBigIntId(id);
  if (!taskId) {
    notFound();
  }

  let task;
  try {
    task = await getPersonalTaskById(session.user, taskId);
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
      pageTitle="Detail Tugas Pribadi"
      initialTheme={initialTheme}
    >
      <div className="d-flex flex-column gap-3">
        <div>
          <Link href="/mahasiswa/tasks" className="btn btn-outline-secondary btn-sm">
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Kembali ke Daftar Tugas
          </Link>
        </div>

        <section className="app-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
            <div>
              <div className="mb-1">
                <StatusBadge label="Tugas Pribadi" variant="info" />
              </div>
              <h2 className="h5 fw-bold mb-1">{task.judul_tugas}</h2>
              <p className="text-secondary small mb-0">
                Deadline: {formatJakartaDateTime(task.deadline)}
              </p>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <StatusBadge label={task.prioritas.nama_prioritas} variant="secondary" />
              <StatusBadge
                label={task.statusTugas?.nama_status ?? 'Belum Dikerjakan'}
                variant={task.statusTugas?.nama_status === 'Selesai' ? 'success' : 'warning'}
              />
              {task.is_archived ? <StatusBadge label="Diarsipkan" variant="danger" /> : null}
            </div>
          </div>

          <dl className="row small mb-4">
            <dt className="col-sm-3 text-secondary">Mata Kuliah</dt>
            <dd className="col-sm-9">
              {task.mataKuliah
                ? `${task.mataKuliah.kode_mata_kuliah} — ${task.mataKuliah.nama_mata_kuliah}`
                : 'Umum (Tanpa Mata Kuliah)'}
            </dd>
            <dt className="col-sm-3 text-secondary">Deskripsi</dt>
            <dd className="col-sm-9" style={{ whiteSpace: 'pre-wrap' }}>
              {task.deskripsi ?? '—'}
            </dd>
          </dl>

          <PersonalTaskDetailActions
            taskId={task.id_tugas.toString()}
            judulTugas={task.judul_tugas}
            isArchived={task.is_archived}
          />
        </section>
      </div>
    </AppShell>
  );
}

