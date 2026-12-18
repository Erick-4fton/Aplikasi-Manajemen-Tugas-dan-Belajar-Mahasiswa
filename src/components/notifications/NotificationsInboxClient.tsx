'use client';

import Link from 'next/link';
import { useState } from 'react';
import { StatusBadge } from '@/components/data-display/StatusBadge';
import { EmptyState } from '@/components/feedback/EmptyState';

export interface NotificationListItem {
  id_notifikasi: string;
  tipe: string;
  judul: string;
  pesan: string;
  is_read: boolean;
  tanggal_dibuat: string;
  resourceUrl: string | null;
}

function formatWib(iso: string) {
  return `${new Date(iso).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })} WIB`;
}

export function NotificationsInboxClient({
  initialItems,
  initialUnreadCount,
}: {
  initialItems: NotificationListItem[];
  initialUnreadCount: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [filterUnread, setFilterUnread] = useState<'all' | 'unread'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function refreshList(nextFilter = filterUnread) {
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: '1',
        limit: '50',
        unread: nextFilter,
      });
      const res = await fetch(`/api/notifications?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal memuat notifikasi.');
        return;
      }
      setItems(json.data);
      if (typeof json.meta?.unreadCount === 'number') {
        setUnreadCount(json.meta.unreadCount);
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    }
  }

  async function handleMarkRead(id: string) {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/notifications/${id}/read`, {
        method: 'PATCH',
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal menandai notifikasi.');
        return;
      }
      setItems((prev) =>
        prev.map((item) =>
          item.id_notifikasi === id ? { ...item, is_read: true } : item
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      if (filterUnread === 'unread') {
        await refreshList('unread');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleMarkAllRead() {
    setBusyAll(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/notifications/read-all', {
        method: 'PATCH',
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json?.error?.message ?? 'Gagal menandai semua notifikasi.');
        return;
      }
      setItems((prev) => prev.map((item) => ({ ...item, is_read: true })));
      setUnreadCount(0);
      if (filterUnread === 'unread') {
        await refreshList('unread');
      }
    } catch {
      setErrorMsg('Terjadi kesalahan jaringan.');
    } finally {
      setBusyAll(false);
    }
  }

  return (
    <div className="d-flex flex-column gap-3">
      <div className="app-card p-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div className="d-flex align-items-center gap-2">
          <StatusBadge
            label={`${unreadCount} Belum Dibaca`}
            variant={unreadCount > 0 ? 'primary' : 'secondary'}
            icon="bi-bell"
          />
          <div className="btn-group btn-group-sm" role="group" aria-label="Filter notifikasi">
            <button
              type="button"
              className={`btn ${filterUnread === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => {
                setFilterUnread('all');
                void refreshList('all');
              }}
            >
              Semua
            </button>
            <button
              type="button"
              className={`btn ${filterUnread === 'unread' ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => {
                setFilterUnread('unread');
                void refreshList('unread');
              }}
            >
              Belum Dibaca
            </button>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-outline-primary btn-sm"
          disabled={busyAll || unreadCount === 0}
          onClick={() => void handleMarkAllRead()}
        >
          {busyAll ? 'Memproses...' : 'Tandai Semua Dibaca'}
        </button>
      </div>

      {errorMsg ? (
        <div className="alert alert-danger mb-0" role="alert">
          {errorMsg}
        </div>
      ) : null}

      <section className="app-card p-0 overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon="bi-bell-slash"
            title="Tidak ada notifikasi"
            description="Notifikasi tugas dan aktivitas belajar Anda akan muncul di sini."
          />
        ) : (
          <div className="list-group list-group-flush">
            {items.map((item) => (
              <div
                key={item.id_notifikasi}
                className={`list-group-item p-3 d-flex flex-wrap justify-content-between align-items-start gap-3${
                  !item.is_read ? ' bg-body-tertiary' : ''
                }`}
              >
                <div className="flex-grow-1" style={{ minWidth: '240px' }}>
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <span className="fw-bold">{item.judul}</span>
                    {!item.is_read ? (
                      <StatusBadge label="Baru" variant="primary" />
                    ) : (
                      <StatusBadge label="Dibaca" variant="secondary" />
                    )}
                  </div>
                  <p className="mb-1 small">{item.pesan}</p>
                  <div className="small text-secondary">{formatWib(item.tanggal_dibuat)}</div>
                </div>

                <div className="d-flex flex-wrap gap-2">
                  {item.resourceUrl ? (
                    <Link href={item.resourceUrl} className="btn btn-outline-primary btn-sm">
                      Buka
                    </Link>
                  ) : null}
                  {!item.is_read ? (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      disabled={busyId === item.id_notifikasi}
                      onClick={() => void handleMarkRead(item.id_notifikasi)}
                    >
                      {busyId === item.id_notifikasi ? '...' : 'Tandai Dibaca'}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

