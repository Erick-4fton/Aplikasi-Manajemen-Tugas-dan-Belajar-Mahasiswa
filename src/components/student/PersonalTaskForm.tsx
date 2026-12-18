'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { SelectOptionItem } from '@/components/student/StudentTasksManager';

function toJakartaInputValue(iso: string | undefined): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

export interface PersonalTaskFormInitialData {
  id_tugas: string;
  judul_tugas: string;
  deskripsi: string | null;
  deadline: string;
  id_prioritas: string;
  id_status: string | null;
  id_mata_kuliah: string | null;
  row_version: number;
  is_archived: boolean;
}

export function PersonalTaskForm({
  mode,
  priorities,
  statuses,
  courses,
  defaultPriorityId,
  defaultStatusId,
  initialTask,
}: {
  mode: 'create' | 'edit';
  priorities: SelectOptionItem[];
  statuses: SelectOptionItem[];
  courses: SelectOptionItem[];
  defaultPriorityId: string;
  defaultStatusId: string;
  initialTask?: PersonalTaskFormInitialData;
}) {
  const router = useRouter();
  const [judul, setJudul] = useState(initialTask?.judul_tugas ?? '');
  const [deskripsi, setDeskripsi] = useState(initialTask?.deskripsi ?? '');
  const [deadline, setDeadline] = useState(toJakartaInputValue(initialTask?.deadline));
  const [idPrioritas, setIdPrioritas] = useState(
    initialTask?.id_prioritas ?? defaultPriorityId
  );
  const [idStatus, setIdStatus] = useState(initialTask?.id_status ?? defaultStatusId);
  const [idMataKuliah, setIdMataKuliah] = useState(initialTask?.id_mata_kuliah ?? '');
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
      const payload = {
        judul_tugas: judul,
        deskripsi: deskripsi.trim() ? deskripsi.trim() : null,
        deadline: `${deadline}:00+07:00`,
        id_prioritas: idPrioritas || null,
        id_status: idStatus || null,
        id_mata_kuliah: idMataKuliah || null,
        ...(mode === 'edit' ? { row_version: rowVersion } : {}),
      };

      const url =
        mode === 'create'
          ? '/api/mahasiswa/tasks/personal'
          : `/api/mahasiswa/tasks/personal/${initialTask!.id_tugas}`;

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
        setErrorMsg(firstFieldMsg ?? json?.error?.message ?? 'Gagal menyimpan tugas personal.');
        return;
      }

      if (mode === 'edit') {
        setRowVersion(json.data.row_version);
      }
      router.push(`/mahasiswa/tasks/personal/${json.data.id_tugas}`);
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
        <Link href="/mahasiswa/tasks" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Kembali ke Daftar Tugas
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
          <div className="col-12">
            <label htmlFor="personal-judul" className="form-label small fw-semibold">
              Judul Tugas
            </label>
            <input
              id="personal-judul"
              className="form-control"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              maxLength={150}
              disabled={isLocked}
              required
            />
          </div>

          <div className="col-12">
            <label htmlFor="personal-deskripsi" className="form-label small fw-semibold">
              Deskripsi (Opsional)
            </label>
            <textarea
              id="personal-deskripsi"
              className="form-control"
              rows={3}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              maxLength={2000}
              disabled={isLocked}
            />
          </div>

          <div className="col-md-6">
            <label htmlFor="personal-deadline" className="form-label small fw-semibold">
              Deadline (WIB)
            </label>
            <input
              id="personal-deadline"
              type="datetime-local"
              className="form-control"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              disabled={isLocked}
              required
            />
          </div>

          <div className="col-md-6">
            <label htmlFor="personal-course" className="form-label small fw-semibold">
              Mata Kuliah (Opsional)
            </label>
            <select
              id="personal-course"
              className="form-select"
              value={idMataKuliah}
              onChange={(e) => setIdMataKuliah(e.target.value)}
              disabled={isLocked}
            >
              <option value="">Tanpa Mata Kuliah</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-md-6">
            <label htmlFor="personal-priority" className="form-label small fw-semibold">
              Prioritas
            </label>
            <select
              id="personal-priority"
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

          <div className="col-md-6">
            <label htmlFor="personal-status" className="form-label small fw-semibold">
              Status
            </label>
            <select
              id="personal-status"
              className="form-select"
              value={idStatus}
              onChange={(e) => setIdStatus(e.target.value)}
              disabled={isLocked}
              required
            >
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12 d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={saving || isLocked}>
              {saving
                ? 'Menyimpan...'
                : mode === 'create'
                  ? 'Simpan Tugas Pribadi'
                  : 'Perbarui Tugas Pribadi'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

