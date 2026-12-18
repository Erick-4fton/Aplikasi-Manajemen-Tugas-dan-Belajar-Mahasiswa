'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { SelectOptionItem } from '@/components/student/StudentTasksManager';

function toJakartaInputValue(iso: string | undefined): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

export interface AcademicTaskFormInitialData {
  id_tugas: string;
  id_mata_kuliah: string;
  id_prioritas: string;
  judul_tugas: string;
  deskripsi: string | null;
  deadline: string;
  row_version: number;
  is_archived: boolean;
}

export function AcademicTaskForm({
  mode,
  courses,
  priorities,
  defaultPriorityId,
  initialTask,
}: {
  mode: 'create' | 'edit';
  courses: SelectOptionItem[];
  priorities: SelectOptionItem[];
  defaultPriorityId: string;
  initialTask?: AcademicTaskFormInitialData;
}) {
  const router = useRouter();
  const [idMataKuliah, setIdMataKuliah] = useState(
    initialTask?.id_mata_kuliah ?? courses[0]?.id ?? ''
  );
  const [idPrioritas, setIdPrioritas] = useState(
    initialTask?.id_prioritas ?? defaultPriorityId
  );
  const [judul, setJudul] = useState(initialTask?.judul_tugas ?? '');
  const [deskripsi, setDeskripsi] = useState(initialTask?.deskripsi ?? '');
  const [deadline, setDeadline] = useState(toJakartaInputValue(initialTask?.deadline));
  const [rowVersion, setRowVersion] = useState(initialTask?.row_version ?? 1);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLocked = Boolean(initialTask?.is_archived);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setConflict(false);
    setErrorMsg(null);

    try {
      const payload =
        mode === 'create'
          ? {
              id_mata_kuliah: idMataKuliah,
              id_prioritas: idPrioritas || null,
              judul_tugas: judul,
              deskripsi: deskripsi.trim() ? deskripsi.trim() : null,
              deadline: `${deadline}:00+07:00`,
            }
          : {
              id_prioritas: idPrioritas || null,
              judul_tugas: judul,
              deskripsi: deskripsi.trim() ? deskripsi.trim() : null,
              deadline: `${deadline}:00+07:00`,
              row_version: rowVersion,
            };

      const url =
        mode === 'create'
          ? '/api/guru-dosen/academic-tasks'
          : `/api/guru-dosen/academic-tasks/${initialTask!.id_tugas}`;

      const res = await fetch(url, {
        method: mode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          setConflict(true);
        }
        const firstFieldMsg = json?.error?.fields
          ? Object.values<string[]>(json.error.fields)[0]?.[0]
          : null;
        setErrorMsg(firstFieldMsg ?? json?.error?.message ?? 'Gagal menyimpan tugas akademik.');
        return;
      }

      const targetId = mode === 'create' ? json.data.task.id_tugas : json.data.id_tugas;
      if (mode === 'edit') {
        setRowVersion(json.data.row_version);
      }
      router.push(`/guru-dosen/academic-tasks/${targetId}`);
      router.refresh();
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <Link href="/guru-dosen/academic-tasks" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Kembali ke Tugas Akademik
        </Link>
      </div>

      {errorMsg ? (
        <div
          className="alert alert-danger d-flex justify-content-between align-items-center mb-0"
          role="alert"
        >
          <span>{errorMsg}</span>
          {conflict ? (
            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => window.location.reload()}
            >
              Muat Ulang
            </button>
          ) : null}
        </div>
      ) : null}

      <section className="app-card p-4">
        <form onSubmit={(e) => void handleSubmit(e)} className="row g-3">
          {mode === 'create' ? (
            <div className="col-md-6">
              <label htmlFor="acad-course" className="form-label small fw-semibold">
                Mata Kuliah
              </label>
              <select
                id="acad-course"
                className="form-select"
                value={idMataKuliah}
                onChange={(e) => setIdMataKuliah(e.target.value)}
                required
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className={mode === 'create' ? 'col-md-6' : 'col-md-6'}>
            <label htmlFor="acad-priority" className="form-label small fw-semibold">
              Prioritas
            </label>
            <select
              id="acad-priority"
              className="form-select"
              value={idPrioritas}
              onChange={(e) => setIdPrioritas(e.target.value)}
              disabled={isLocked}
              required
            >
              {priorities.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12">
            <label htmlFor="acad-judul" className="form-label small fw-semibold">
              Judul Tugas Akademik
            </label>
            <input
              id="acad-judul"
              className="form-control"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              maxLength={150}
              disabled={isLocked}
              required
            />
          </div>

          <div className="col-12">
            <label htmlFor="acad-deskripsi" className="form-label small fw-semibold">
              Instruksi / Deskripsi (Opsional)
            </label>
            <textarea
              id="acad-deskripsi"
              className="form-control"
              rows={4}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              maxLength={2000}
              disabled={isLocked}
            />
          </div>

          <div className="col-md-6">
            <label htmlFor="acad-deadline" className="form-label small fw-semibold">
              Deadline (WIB)
            </label>
            <input
              id="acad-deadline"
              type="datetime-local"
              className="form-control"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              disabled={isLocked}
              required
            />
          </div>

          <div className="col-12">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || isLocked || (mode === 'create' && courses.length === 0)}
            >
              {saving
                ? 'Menyimpan...'
                : mode === 'create'
                  ? 'Buat & Distribusikan Tugas'
                  : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

