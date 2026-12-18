'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { formatJakartaDateTime } from '@/lib/timezone';
import type { StudyRecommendationsResult } from '@/modules/integrations/service';

function urgencyBadgeClass(level: 'KRITIS' | 'TINGGI' | 'SEDANG' | 'RENDAH'): string {
  switch (level) {
    case 'KRITIS':
      return 'badge text-bg-danger';
    case 'TINGGI':
      return 'badge text-bg-warning';
    case 'SEDANG':
      return 'badge text-bg-primary';
    case 'RENDAH':
      return 'badge text-bg-secondary';
  }
}

export function StudyPlannerClient({ initialYear }: { initialYear: number }) {
  const [year, setYear] = useState(initialYear);
  const [days, setDays] = useState(14);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [payload, setPayload] = useState<StudyRecommendationsResult | null>(null);

  const loadRecommendations = useCallback(async (targetYear: number, targetDays: number) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetch(
        `/api/mahasiswa/study-recommendations?year=${targetYear}&days=${targetDays}`,
        { cache: 'no-store' }
      );
      const json = (await response.json()) as {
        data?: StudyRecommendationsResult;
        error?: { message?: string };
      };
      if (!response.ok || !json.data) {
        throw new Error(json.error?.message ?? 'Gagal memuat rekomendasi belajar.');
      }
      setPayload(json.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Gagal memuat rekomendasi belajar.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRecommendations(year, days);
  }, [loadRecommendations, year, days]);

  return (
    <div className="d-flex flex-column gap-4">
      <div className="app-card p-3 p-md-4">
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3">
          <div>
            <h2 className="h5 mb-1">Integrasi Kalender Libur Nasional &amp; Sistem Pakar Belajar</h2>
            <p className="text-secondary mb-0 small">
              Menggabungkan data tugas pribadi, progres tugas akademik, rencana belajar MySQL, dan
              API publik <code>Nager.Date (ID)</code> dengan cache Redis 24 jam.
            </p>
          </div>
          <form
            className="d-flex flex-wrap align-items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void loadRecommendations(year, days);
            }}
          >
            <div>
              <label htmlFor="planner-year" className="form-label small mb-1">
                Tahun Kalender
              </label>
              <input
                id="planner-year"
                type="number"
                min={2000}
                max={2100}
                className="form-control form-control-sm"
                value={year}
                onChange={(e) => setYear(Number(e.target.value) || initialYear)}
              />
            </div>
            <div>
              <label htmlFor="planner-days" className="form-label small mb-1">
                Rentang Hari Libur
              </label>
              <select
                id="planner-days"
                className="form-select form-select-sm"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              >
                <option value={7}>7 Hari</option>
                <option value={14}>14 Hari</option>
                <option value={30}>30 Hari</option>
                <option value={60}>60 Hari</option>
              </select>
            </div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
              <i className="bi bi-arrow-clockwise me-1" aria-hidden="true" />
              {loading ? 'Memuat...' : 'Sinkronkan'}
            </button>
          </form>
        </div>
      </div>

      {errorMessage ? (
        <div className="alert alert-danger mb-0" role="alert">
          {errorMessage}
        </div>
      ) : null}

      {payload?.holidaySyncStatus === 'degraded' && payload.holidaySyncWarning ? (
        <div className="alert alert-warning mb-0" role="status">
          <strong>Mode Degradasi API Eksternal:</strong> {payload.holidaySyncWarning} Rekomendasi
          tetap dihitung dari data tugas internal Anda.
        </div>
      ) : null}

      {payload ? (
        <>
          <div className="row g-3">
            <div className="col-6 col-xl-3">
              <div className="app-card p-3 h-100">
                <div className="text-secondary small">Tugas Aktif Dianalisis</div>
                <div className="fs-3 fw-bold mt-1">{payload.summary.totalActiveTasks}</div>
              </div>
            </div>
            <div className="col-6 col-xl-3">
              <div className="app-card p-3 h-100">
                <div className="text-secondary small">Prioritas Kritis / Tinggi</div>
                <div className="fs-3 fw-bold mt-1">
                  {payload.summary.criticalCount + payload.summary.highCount}
                </div>
              </div>
            </div>
            <div className="col-6 col-xl-3">
              <div className="app-card p-3 h-100">
                <div className="text-secondary small">Bentrok Libur / Akhir Pekan</div>
                <div className="fs-3 fw-bold mt-1">{payload.summary.holidayConflictCount}</div>
              </div>
            </div>
            <div className="col-6 col-xl-3">
              <div className="app-card p-3 h-100">
                <div className="text-secondary small">Sumber Data Libur</div>
                <div className="fs-5 fw-semibold mt-2 text-uppercase">{payload.holidaySource}</div>
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-12 col-xl-8">
              <div className="app-card p-3 p-md-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h3 className="h6 mb-0">Rekomendasi Prioritas Sistem Pakar (Forward-Chaining)</h3>
                  <span className="text-secondary small">
                    Diperbarui: {formatJakartaDateTime(payload.generatedAt)}
                  </span>
                </div>

                {payload.recommendations.length === 0 ? (
                  <EmptyState
                    icon="bi-check2-circle"
                    title="Semua tugas sudah selesai"
                    description="Tidak ada tugas aktif yang memerlukan penjadwalan ulang saat ini."
                  />
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {payload.recommendations.map((rec) => (
                      <div key={`${rec.taskType}-${rec.idTugas}`} className="border rounded p-3">
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <span className={urgencyBadgeClass(rec.level)}>
                                {rec.level} ({rec.urgencyScore}/100)
                              </span>
                              <span className="badge app-neutral-badge">
                                {rec.taskType === 'academic' ? 'Akademik' : 'Personal'}
                              </span>
                              {rec.courseCode ? (
                                <span className="badge text-bg-info">{rec.courseCode}</span>
                              ) : null}
                            </div>
                            <h4 className="h6 mb-1">{rec.judulTugas}</h4>
                            <div className="small text-secondary">
                              Deadline: <strong>{rec.deadlineDateWib}</strong> | Saran Mulai:{' '}
                              <strong>{rec.suggestedDateWib}</strong> ({rec.recommendedDurationMinutes}{' '}
                              menit)
                              {rec.holidayName ? ` • Libur: ${rec.holidayName}` : ''}
                            </div>
                          </div>
                          <Link
                            href="/mahasiswa/study-activities/create"
                            className="btn btn-outline-primary btn-sm"
                          >
                            Jadwalkan Belajar
                          </Link>
                        </div>

                        <div className="mt-2 d-flex flex-wrap gap-1">
                          {rec.triggeredRules.map((rule) => (
                            <span
                              key={rule.code}
                              className="badge text-bg-secondary"
                              title={rule.explanation}
                            >
                              {rule.code} (+{rule.weight})
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-xl-4">
              <div className="app-card p-3 p-md-4 mb-4">
                <h3 className="h6 mb-3">
                  Hari Libur Nasional Terdekat ({payload.horizonDays} Hari)
                </h3>
                {payload.upcomingHolidays.length === 0 ? (
                  <p className="text-secondary small mb-0">
                    Tidak ada hari libur nasional dalam rentang {payload.horizonDays} hari ke
                    depan.
                  </p>
                ) : (
                  <ul className="list-group list-group-flush">
                    {payload.upcomingHolidays.map((holiday) => (
                      <li
                        key={`${holiday.date}-${holiday.localName}`}
                        className="list-group-item px-0 d-flex justify-content-between align-items-start gap-2"
                      >
                        <div>
                          <div className="fw-semibold small">{holiday.localName}</div>
                          <div className="text-secondary small">{holiday.name}</div>
                        </div>
                        <span className="badge app-neutral-badge">{holiday.date}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="app-card p-3 p-md-4">
                <h3 className="h6 mb-2">Basis Aturan Sistem Pakar</h3>
                <ul className="list-unstyled small text-secondary mb-0 d-flex flex-column gap-2">
                  {payload.rulesReference.map((rule) => (
                    <li key={rule.code}>
                      <code>{rule.code}</code> (+{rule.weight}): {rule.description}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

