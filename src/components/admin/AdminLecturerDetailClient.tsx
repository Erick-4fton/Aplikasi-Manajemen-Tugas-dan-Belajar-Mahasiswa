'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { IssuedTempPasswordBanner } from '@/components/feedback/IssuedTempPasswordBanner';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

export interface LecturerDetailData {
  id_guru_dosen: string;
  id_user: string;
  nip_guru: string;
  nama_lengkap: string;
  is_archived: boolean;
  tanggal_arsip: string | null;
  user: {
    id: string;
    username: string;
    is_active: boolean;
  };
  mataKuliah: Array<{
    id_mata_kuliah: string;
    kode_mata_kuliah: string;
    nama_mata_kuliah: string;
    is_archived: boolean;
    row_version: number;
  }>;
}

export function AdminLecturerDetailClient({
  initialLecturer,
}: {
  initialLecturer: LecturerDetailData;
}) {
  const [lecturer, setLecturer] = useState<LecturerDetailData>(initialLecturer);
  const [namaLengkap, setNamaLengkap] = useState(initialLecturer.nama_lengkap);
  const [saving, setSaving] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [issuedTemp, setIssuedTemp] = useState<{
    username: string;
    temporaryPassword: string;
    expiresAt: string;
  } | null>(null);
  const [confirmKind, setConfirmKind] = useState<
    'archive' | 'restore' | 'temp-password' | null
  >(null);

  async function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/lecturers/${lecturer.id_guru_dosen}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama_lengkap: namaLengkap }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memperbarui nama dosen.');
        return;
      }
      setLecturer((prev) => ({
        ...prev,
        nama_lengkap: json.data.nama_lengkap,
        user: json.data.user,
      }));
      setNamaLengkap(json.data.nama_lengkap);
      setFeedbackMsg('Nama lengkap guru/dosen berhasil diperbarui.');
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmedAction() {
    if (!confirmKind) return;
    setBusyAction(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      if (confirmKind === 'temp-password') {
        const res = await fetch(
          `/api/admin/lecturers/${lecturer.id_guru_dosen}/temporary-password`,
          { method: 'POST' }
        );
        const json = await res.json();
        if (!res.ok) {
          setConfirmKind(null);
          setErrorMsg(json?.error?.message ?? 'Gagal menerbitkan password sementara.');
          return;
        }
        setIssuedTemp({
          username: json.data.username,
          temporaryPassword: json.data.temporaryPassword,
          expiresAt: json.data.expiresAt,
        });
        setFeedbackMsg('Password sementara baru telah diterbitkan.');
      } else {
        const res = await fetch(
          `/api/admin/lecturers/${lecturer.id_guru_dosen}/${confirmKind}`,
          { method: 'PATCH' }
        );
        const json = await res.json();
        if (!res.ok) {
          setConfirmKind(null);
          setErrorMsg(json?.error?.message ?? 'Gagal memperbarui status arsip dosen.');
          return;
        }
        setLecturer((prev) => ({
          ...prev,
          is_archived: json.data.is_archived,
          tanggal_arsip: json.data.tanggal_arsip,
          user: json.data.user,
        }));
        setFeedbackMsg(
          confirmKind === 'archive'
            ? 'Akun guru/dosen diarsipkan.'
            : 'Akun guru/dosen dipulihkan.'
        );
      }
      setConfirmKind(null);
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div>
        <Link href="/admin/lecturers" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Kembali ke Daftar Guru / Dosen
        </Link>
      </div>

      {issuedTemp ? (
        <IssuedTempPasswordBanner
          username={issuedTemp.username}
          temporaryPassword={issuedTemp.temporaryPassword}
          expiresAt={issuedTemp.expiresAt}
          onDismiss={() => setIssuedTemp(null)}
        />
      ) : null}

      {errorMsg ? (
        <div className="alert alert-danger mb-0" role="alert">
          {errorMsg}
        </div>
      ) : null}
      {feedbackMsg ? (
        <div className="alert alert-success mb-0" role="status">
          {feedbackMsg}
        </div>
      ) : null}

      <section className="app-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
          <div>
            <h2 className="h5 fw-bold mb-1">{lecturer.nama_lengkap}</h2>
            <p className="text-secondary small mb-0">
              @{lecturer.user.username} · NIP{' '}
              <span className="font-monospace">{lecturer.nip_guru}</span>
            </p>
          </div>
          <div className="d-flex gap-2">
            <StatusBadge
              label={lecturer.user.is_active ? 'Aktif' : 'Nonaktif'}
              variant={lecturer.user.is_active ? 'success' : 'secondary'}
            />
            {lecturer.is_archived ? <StatusBadge label="Diarsipkan" variant="warning" /> : null}
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveName(e)} className="row g-3">
          <div className="col-md-4">
            <label htmlFor="lect-username" className="form-label small fw-semibold">
              Username (Immutable)
            </label>
            <input
              id="lect-username"
              className="form-control"
              value={lecturer.user.username}
              disabled
              readOnly
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="lect-nip" className="form-label small fw-semibold">
              NIP (Immutable)
            </label>
            <input
              id="lect-nip"
              className="form-control font-monospace"
              value={lecturer.nip_guru}
              disabled
              readOnly
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="lect-nama" className="form-label small fw-semibold">
              Nama Lengkap
            </label>
            <input
              id="lect-nama"
              className="form-control"
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              maxLength={100}
              required
            />
          </div>
          <div className="col-12 d-flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Menyimpan...' : 'Simpan Nama Lengkap'}
            </button>
            <button
              type="button"
              className="btn btn-outline-warning btn-sm"
              disabled={busyAction}
              onClick={() => setConfirmKind('temp-password')}
            >
              Terbitkan Password Sementara
            </button>
            {!lecturer.is_archived ? (
              <button
                type="button"
                className="btn btn-outline-danger btn-sm"
                disabled={busyAction}
                onClick={() => setConfirmKind('archive')}
              >
                Arsipkan Akun
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline-success btn-sm"
                disabled={busyAction}
                onClick={() => setConfirmKind('restore')}
              >
                Pulihkan Akun
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="app-card p-4">
        <h3 className="h6 fw-bold mb-3">Mata Kuliah yang Diampu</h3>
        {lecturer.mataKuliah.length === 0 ? (
          <EmptyState
            icon="bi-journals"
            title="Belum ada mata kuliah"
            description="Dosen ini belum ditugaskan mengampu mata kuliah apa pun."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Mata Kuliah</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {lecturer.mataKuliah.map((mk) => (
                  <tr key={mk.id_mata_kuliah}>
                    <td className="font-monospace small">{mk.kode_mata_kuliah}</td>
                    <td>{mk.nama_mata_kuliah}</td>
                    <td>
                      <StatusBadge
                        label={mk.is_archived ? 'Diarsipkan' : 'Aktif'}
                        variant={mk.is_archived ? 'warning' : 'success'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmKind !== null}
        title={
          confirmKind === 'temp-password'
            ? 'Terbitkan Password Sementara Baru?'
            : confirmKind === 'archive'
              ? 'Arsipkan Akun Guru/Dosen?'
              : 'Pulihkan Akun Guru/Dosen?'
        }
        message={
          confirmKind === 'temp-password'
            ? 'Password lama akan diganti dan seluruh sesi aktif saat ini dicabut.'
            : confirmKind === 'archive'
              ? 'Akun hanya dapat diarsipkan bila seluruh mata kuliah yang diampu sudah diarsipkan atau dialihkan.'
              : 'Akun akan dipulihkan dan login diaktifkan kembali.'
        }
        confirmVariant={confirmKind === 'archive' ? 'danger' : 'primary'}
        confirmLabel="Ya, Lanjutkan"
        busy={busyAction}
        onCancel={() => setConfirmKind(null)}
        onConfirm={() => void handleConfirmedAction()}
      />
    </div>
  );
}

