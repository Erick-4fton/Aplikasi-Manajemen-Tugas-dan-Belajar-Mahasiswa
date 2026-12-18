'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';
import { IssuedTempPasswordBanner } from '@/components/feedback/IssuedTempPasswordBanner';
import { ConfirmModal } from '@/components/overlays/ConfirmModal';

export interface StudentDetailData {
  id_mahasiswa: string;
  id_user: string;
  npm: string;
  nama_lengkap: string;
  is_archived: boolean;
  tanggal_arsip: string | null;
  user: {
    id: string;
    username: string;
    is_active: boolean;
    must_change_password: boolean;
  };
  enrollments: Array<{
    id_mahasiswa_mata_kuliah: string;
    tahun_akademik: string;
    semester: string;
    tanggal_daftar: string;
    status: string;
    mataKuliah: {
      id_mata_kuliah: string;
      kode_mata_kuliah: string;
      nama_mata_kuliah: string;
      is_archived: boolean;
    };
  }>;
}

export function AdminStudentDetailClient({
  initialStudent,
}: {
  initialStudent: StudentDetailData;
}) {
  const [student, setStudent] = useState<StudentDetailData>(initialStudent);
  const [namaLengkap, setNamaLengkap] = useState(initialStudent.nama_lengkap);
  const [savingName, setSavingName] = useState(false);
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
    setSavingName(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/students/${student.id_mahasiswa}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama_lengkap: namaLengkap }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memperbarui nama mahasiswa.');
        return;
      }
      setStudent((prev) => ({
        ...prev,
        nama_lengkap: json.data.nama_lengkap,
        user: json.data.user,
      }));
      setNamaLengkap(json.data.nama_lengkap);
      setFeedbackMsg('Nama lengkap mahasiswa berhasil diperbarui.');
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setSavingName(false);
    }
  }

  async function handleToggleActive() {
    setBusyAction(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/students/${student.id_mahasiswa}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !student.user.is_active }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal mengubah status akun.');
        return;
      }
      setStudent((prev) => ({ ...prev, user: json.data.user }));
      setFeedbackMsg(
        json.data.user.is_active ? 'Akun berhasil diaktifkan.' : 'Akun berhasil dinonaktifkan.'
      );
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyAction(false);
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
          `/api/admin/students/${student.id_mahasiswa}/temporary-password`,
          { method: 'POST' }
        );
        const json = await res.json();
        if (!res.ok) {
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
          `/api/admin/students/${student.id_mahasiswa}/${confirmKind}`,
          { method: 'PATCH' }
        );
        const json = await res.json();
        if (!res.ok) {
          setErrorMsg(json?.error?.message ?? 'Gagal memperbarui status arsip.');
          return;
        }
        setStudent((prev) => ({
          ...prev,
          is_archived: json.data.is_archived,
          tanggal_arsip: json.data.tanggal_arsip,
          user: json.data.user,
        }));
        setFeedbackMsg(
          confirmKind === 'archive'
            ? 'Akun mahasiswa diarsipkan.'
            : 'Akun mahasiswa dipulihkan.'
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
        <Link href="/admin/students" className="btn btn-outline-secondary btn-sm">
          <i className="bi bi-arrow-left me-1" aria-hidden="true" />
          Kembali ke Daftar Mahasiswa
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
            <h2 className="h5 fw-bold mb-1">{student.nama_lengkap}</h2>
            <p className="text-secondary small mb-0">
              @{student.user.username} · NPM <span className="font-monospace">{student.npm}</span>
            </p>
          </div>
          <div className="d-flex gap-2">
            <StatusBadge
              label={student.user.is_active ? 'Login Aktif' : 'Nonaktif'}
              variant={student.user.is_active ? 'success' : 'secondary'}
            />
            {student.is_archived ? <StatusBadge label="Diarsipkan" variant="warning" /> : null}
          </div>
        </div>

        <form onSubmit={(e) => void handleSaveName(e)} className="row g-3 mb-4">
          <div className="col-md-4">
            <label htmlFor="detail-username" className="form-label small fw-semibold">
              Username (Immutable)
            </label>
            <input
              id="detail-username"
              className="form-control"
              value={student.user.username}
              disabled
              readOnly
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="detail-npm" className="form-label small fw-semibold">
              NPM (Immutable)
            </label>
            <input
              id="detail-npm"
              className="form-control font-monospace"
              value={student.npm}
              disabled
              readOnly
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="detail-nama" className="form-label small fw-semibold">
              Nama Lengkap
            </label>
            <input
              id="detail-nama"
              className="form-control"
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              maxLength={100}
              required
            />
          </div>
          <div className="col-12 d-flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={savingName}>
              {savingName ? 'Menyimpan...' : 'Simpan Nama Lengkap'}
            </button>
            <button
              type="button"
              className="btn btn-outline-warning btn-sm"
              disabled={busyAction}
              onClick={() => setConfirmKind('temp-password')}
            >
              Terbitkan Password Sementara
            </button>
            {!student.is_archived ? (
              <>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  disabled={busyAction}
                  onClick={() => void handleToggleActive()}
                >
                  {student.user.is_active ? 'Nonaktifkan Login' : 'Aktifkan Login'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  disabled={busyAction}
                  onClick={() => setConfirmKind('archive')}
                >
                  Arsipkan Akun
                </button>
              </>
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
        <h3 className="h6 fw-bold mb-3">Riwayat Enrollment</h3>
        {student.enrollments.length === 0 ? (
          <EmptyState
            icon="bi-card-checklist"
            title="Belum ada enrollment"
            description="Mahasiswa ini belum terdaftar pada mata kuliah apa pun."
          />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Mata Kuliah</th>
                  <th>Periode</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {student.enrollments.map((enr) => (
                  <tr key={enr.id_mahasiswa_mata_kuliah}>
                    <td className="font-monospace small">{enr.mataKuliah.kode_mata_kuliah}</td>
                    <td>{enr.mataKuliah.nama_mata_kuliah}</td>
                    <td className="small">
                      {enr.tahun_akademik} ({enr.semester})
                    </td>
                    <td>
                      <StatusBadge
                        label={enr.status}
                        variant={enr.status === 'Terdaftar' ? 'success' : 'secondary'}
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
              ? 'Arsipkan Akun Mahasiswa?'
              : 'Pulihkan Akun Mahasiswa?'
        }
        message={
          confirmKind === 'temp-password'
            ? 'Password lama akan diganti, sesi aktif saat ini akan dicabut, dan mahasiswa wajib mengganti password saat login berikutnya.'
            : confirmKind === 'archive'
              ? 'Akun akan diarsipkan dan status login dinonaktifkan.'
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

