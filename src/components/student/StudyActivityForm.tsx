'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { SelectOptionItem } from '@/components/student/StudentTasksManager';

function toJakartaInputValue(iso: string | undefined): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 2 * 60 * 60 * 1000);
  const shifted = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16);
}

export interface StudyActivityFormInitialData {
  id_aktivitas: string;
  judul_aktivitas: string;
  materi_belajar: string | null;
  waktu_mulai: string;
  durasi_menit: number;
  id_status_belajar: string;
  id_mata_kuliah: string | null;
  row_version: number;
  is_archived: boolean;
}

export function StudyActivityForm({
  mode,
  statuses,
  courses,
  defaultStatusId,
  initialActivity,
}: {
  mode: 'create' | 'edit';
  statuses: SelectOptionItem[];
  courses: SelectOptionItem[];
  defaultStatusId: string;
  initialActivity?: StudyActivityFormInitialData;
}) {
  const router = useRouter();
  const [judul, setJudul] = useState(initialActivity?.judul_aktivitas ?? '');
  const [materi, setMateri] = useState(initialActivity?.materi_belajar ?? '');
  const [waktuMulai, setWaktuMulai] = useState(
    toJakartaInputValue(initialActivity?.waktu_mulai)
  );
  const [durasiMenit, setDurasiMenit] = useState(
    initialActivity?.durasi_menit ?? 60
  );
  const [idStatus, setIdStatus] = useState(
    initialActivity?.id_status_belajar ?? defaultStatusId
  );
  const [idMataKuliah, setIdMataKuliah] = useState(
    initialActivity?.id_mata_kuliah ?? ''
  );
  const [rowVersion, setRowVersion] = useState(initialActivity?.row_version ?? 1);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isLocked = Boolean(initialActivity?.is_archived);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setConflict(false);
    setErrorMsg(null);
    try {
      const payload = {
        judul_aktivitas: judul,
        materi_belajar: materi.trim() ? materi.trim() : null,
        waktu_mulai: `${waktuMulai}:00+07:00`,
        durasi_menit: Number(durasiMenit),
        id_status_belajar: idStatus || null,
        id_mata_kuliah: idMataKuliah || null,
        ...(mode === 'edit' ? { row_version: rowVersion } : {}),
      };

      const url =
        mode === 'create'
          ? '/api/mahasiswa/study-activities'
          : `/api/mahasiswa/study-activities/${initialActivity!.id_aktivitas}`;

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
        setErrorMsg(firstFieldMsg ?? json?.error?.message ?? 'Gagal menyimpan aktivitas belajar.');
        return;
      }

      if (mode === 'edit') {
        setRowVersion(json.data.row_version);
      }
      router.push(`/mahasiswa/study-activities/${json.data.id_aktivitas}`);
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
        <Link href="/mahasiswa/study-activities" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Kembali ke Aktivitas Belajar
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
            <label htmlFor="study-judul" className="form-label small fw-semibold">
              Judul Aktivitas
            </label>
            <input
              id="study-judul"
              className="form-control"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              maxLength={150}
              disabled={isLocked}
              required
            />
          </div>

          <div className="col-12">
            <label htmlFor="study-materi" className="form-label small fw-semibold">
              Materi Belajar (Opsional)
            </label>
            <textarea
              id="study-materi"
              className="form-control"
              rows={3}
              value={materi}
              onChange={(e) => setMateri(e.target.value)}
              maxLength={2000}
              disabled={isLocked}
            />
          </div>

          <div className="col-md-6">
            <label htmlFor="study-waktu" className="form-label small fw-semibold">
              Waktu Mulai (WIB)
            </label>
            <input
              id="study-waktu"
              type="datetime-local"
              className="form-control"
              value={waktuMulai}
              onChange={(e) => setWaktuMulai(e.target.value)}
              disabled={isLocked}
              required
            />
          </div>

          <div className="col-md-6">
            <label htmlFor="study-durasi" className="form-label small fw-semibold">
              Durasi (Menit)
            </label>
            <input
              id="study-durasi"
              type="number"
              min={1}
              max={65535}
              className="form-control"
              value={durasiMenit}
              onChange={(e) => setDurasiMenit(Number(e.target.value))}
              disabled={isLocked}
              required
            />
          </div>

          <div className="col-md-6">
            <label htmlFor="study-course" className="form-label small fw-semibold">
              Mata Kuliah (Opsional)
            </label>
            <select
              id="study-course"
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
            <label htmlFor="study-status-select" className="form-label small fw-semibold">
              Status Belajar
            </label>
            <select
              id="study-status-select"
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

          <div className="col-12">
            <button type="submit" className="btn btn-primary" disabled={saving || isLocked}>
              {saving
                ? 'Menyimpan...'
                : mode === 'create'
                  ? 'Simpan Aktivitas Belajar'
                  : 'Perbarui Aktivitas Belajar'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

