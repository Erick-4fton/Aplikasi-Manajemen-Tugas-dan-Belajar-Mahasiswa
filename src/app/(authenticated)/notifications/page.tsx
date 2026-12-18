import { AppShell } from '@/components/layout/AppShell';
import { NotificationsInboxClient } from '@/components/notifications/NotificationsInboxClient';
import { requirePageSession } from '@/lib/page-auth';
import { serializeBigInt } from '@/lib/serializer';
import { listNotificationsForUser } from '@/modules/notifications/service';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const { session, initialTheme } = await requirePageSession();
  const result = await listNotificationsForUser(session.user, {
    page: 1,
    limit: 50,
  });

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Notifikasi"
      initialTheme={initialTheme}
    >
      <NotificationsInboxClient
        initialItems={serializeBigInt(result.items)}
        initialUnreadCount={result.unreadCount}
      />
    </AppShell>
  );
}

