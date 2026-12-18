/**
 * Aturan Dependency Asiklik Modular Monolith (`CP-2D`):
 * - `shared` & `auth` dapat diimpor oleh seluruh modul domain.
 * - `accounts` & `courses` tidak boleh mengimpor modul task/study/enrollments.
 * - `enrollments` boleh mengoordinasikan `academic-tasks` & `notifications` via service boundary.
 * - `personal-tasks` & `study-activities` terisolasi penuh terhadap peran non-mahasiswa.
 * - `notifications` hanya bergantung pada `shared`, `auth`, dan `lib/*`.
 */
export * from '@/modules/shared/types';
export * from '@/modules/auth';
export * from '@/modules/accounts';
export * from '@/modules/courses';
export * from '@/modules/enrollments';
export * from '@/modules/personal-tasks';
export * from '@/modules/academic-tasks';
export * from '@/modules/study-activities';
export * from '@/modules/notifications';

