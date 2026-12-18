import { AdminStudentsManager } from '@/components/admin/AdminStudentsManager';
import { AppShell } from '@/components/layout/AppShell';
import { requirePageSession } from '@/lib/page-auth';
import { serializeBigInt } from '@/lib/serializer';
import { listStudents } from '@/modules/accounts/service';

export const dynamic = 'force-dynamic';

export default async function AdminStudentsPage() {
  const { session, initialTheme } = await requirePageSession(['admin']);
  const result = await listStudents(session.user, { page: 1, limit: 15 });
  const initialItems = serializeBigInt(result.items);

  return (
    <AppShell
      role={session.user.role}
      userName={session.user.namaLengkap}
      pageTitle="Manajemen Mahasiswa"
      initialTheme={initialTheme}
    >
      <AdminStudentsManager initialItems={initialItems} initialMeta={result.meta} />
    </AppShell>
  );
}

