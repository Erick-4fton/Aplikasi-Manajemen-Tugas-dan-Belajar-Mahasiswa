import { prisma } from '@/lib/prisma';

const PRIORITAS_VALUES = ['Rendah', 'Sedang', 'Tinggi'] as const;
const STATUS_TUGAS_VALUES = ['Belum Dikerjakan', 'Sedang Dikerjakan', 'Selesai'] as const;
const STATUS_BELAJAR_VALUES = ['Direncanakan', 'Sedang Berlangsung', 'Selesai'] as const;

export async function seedReferenceData() {
  const now = new Date();

  for (const nama_prioritas of PRIORITAS_VALUES) {
    await prisma.prioritas.upsert({
      where: { nama_prioritas },
      update: { updated_at: now },
      create: { nama_prioritas, created_at: now, updated_at: now },
    });
  }

  for (const nama_status of STATUS_TUGAS_VALUES) {
    await prisma.statusTugas.upsert({
      where: { nama_status },
      update: { updated_at: now },
      create: { nama_status, created_at: now, updated_at: now },
    });
  }

  for (const nama_status of STATUS_BELAJAR_VALUES) {
    await prisma.statusBelajar.upsert({
      where: { nama_status },
      update: { updated_at: now },
      create: { nama_status, created_at: now, updated_at: now },
    });
  }

  return {
    prioritas: PRIORITAS_VALUES.length,
    statusTugas: STATUS_TUGAS_VALUES.length,
    statusBelajar: STATUS_BELAJAR_VALUES.length,
  };
}

