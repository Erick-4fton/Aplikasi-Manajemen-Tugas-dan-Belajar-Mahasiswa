import { AdminLecturersManager } from '@/components/admin/AdminLecturersManager';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { serializeBigInt } from '@/lib/serializer';
import { listLecturers } from '@/modules/accounts/service';

export const dynamic = 'force-dynamic';

export default async function AdminLecturersPage() {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const result = await listLecturers(session.user, { page: 1, limit: 15 });

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Manajemen Guru / Dosen"
      initialTheme={initialTheme}
    >
      <AdminLecturersManager
        initialItems={serializeBigInt(result.items)}
        initialMeta={result.meta}
      />
    </AppShell>
  );
}

