import { describe, expect, it } from 'vitest';
import { notificationQuerySchema } from '@/modules/notifications/schemas';
import { resolveNotificationResourceUrl } from '@/modules/notifications/service';

describe('Phase 7 Notification Schemas & Resource URL Resolver', () => {
  it('validates notificationQuerySchema defaults and boundaries', () => {
    expect(notificationQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      unread: 'all',
    });

    expect(
      notificationQuerySchema.parse({ page: '3', limit: '50', unread: 'unread' })
    ).toEqual({
      page: 3,
      limit: 50,
      unread: 'unread',
    });

    expect(() => notificationQuerySchema.parse({ page: 0 })).toThrow();
    expect(() => notificationQuerySchema.parse({ limit: 101 })).toThrow();
  });

  it('resolves role-appropriate resource URLs for notifications', () => {
    expect(
      resolveNotificationResourceUrl(
        { resource_type: 'tugas', resource_id: BigInt(12) },
        'mahasiswa'
      )
    ).toBe('/mahasiswa/academic-tasks/12');

    expect(
      resolveNotificationResourceUrl(
        { resource_type: 'tugas', resource_id: BigInt(12) },
        'guru_dosen'
      )
    ).toBe('/guru-dosen/academic-tasks/12');

    expect(
      resolveNotificationResourceUrl(
        { resource_type: 'tugas', resource_id: BigInt(12) },
        'admin'
      )
    ).toBeNull();

    expect(
      resolveNotificationResourceUrl(
        { resource_type: 'aktivitas_belajar', resource_id: BigInt(77) },
        'mahasiswa'
      )
    ).toBe('/mahasiswa/study-activities/77');

    expect(
      resolveNotificationResourceUrl(
        { resource_type: 'aktivitas_belajar', resource_id: null },
        'mahasiswa'
      )
    ).toBeNull();
  });
});

