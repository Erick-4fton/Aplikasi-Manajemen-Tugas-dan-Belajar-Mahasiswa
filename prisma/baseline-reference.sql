-- CreateTable
CREATE TABLE `users` (
    `id_user` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(50) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `role` ENUM('mahasiswa', 'guru_dosen', 'admin') NOT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,
    `must_change_password` BOOLEAN NOT NULL DEFAULT false,
    `temporary_password_expires_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `users_username_unique`(`username`),
    PRIMARY KEY (`id_user`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mahasiswa` (
    `id_mahasiswa` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_user` BIGINT UNSIGNED NOT NULL,
    `npm` VARCHAR(20) NOT NULL,
    `nama_lengkap` VARCHAR(100) NOT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `tanggal_arsip` TIMESTAMP(0) NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `mahasiswa_id_user_unique`(`id_user`),
    UNIQUE INDEX `mahasiswa_npm_unique`(`npm`),
    PRIMARY KEY (`id_mahasiswa`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `guru_dosen` (
    `id_guru_dosen` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_user` BIGINT UNSIGNED NOT NULL,
    `nip_guru` VARCHAR(30) NOT NULL,
    `nama_lengkap` VARCHAR(100) NOT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `tanggal_arsip` TIMESTAMP(0) NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `guru_dosen_id_user_unique`(`id_user`),
    UNIQUE INDEX `guru_dosen_nip_guru_unique`(`nip_guru`),
    PRIMARY KEY (`id_guru_dosen`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mata_kuliah` (
    `id_mata_kuliah` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `kode_mata_kuliah` VARCHAR(20) NOT NULL,
    `nama_mata_kuliah` VARCHAR(100) NOT NULL,
    `guru_dosen_id` BIGINT UNSIGNED NOT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `tanggal_arsip` TIMESTAMP(0) NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,
    `row_version` INTEGER UNSIGNED NOT NULL DEFAULT 1,

    UNIQUE INDEX `mata_kuliah_kode_mata_kuliah_unique`(`kode_mata_kuliah`),
    INDEX `mata_kuliah_guru_dosen_id_is_archived_index`(`guru_dosen_id`, `is_archived`),
    PRIMARY KEY (`id_mata_kuliah`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `mahasiswa_mata_kuliah` (
    `id_mahasiswa_mata_kuliah` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_mahasiswa` BIGINT UNSIGNED NOT NULL,
    `id_mata_kuliah` BIGINT UNSIGNED NOT NULL,
    `tahun_akademik` VARCHAR(9) NOT NULL,
    `semester` ENUM('Ganjil', 'Genap') NOT NULL,
    `tanggal_daftar` DATE NOT NULL,
    `status` ENUM('Terdaftar', 'Ditolak', 'Dibatalkan', 'Selesai') NOT NULL DEFAULT 'Terdaftar',
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    INDEX `mahasiswa_mata_kuliah_id_mahasiswa_status_index`(`id_mahasiswa`, `status`),
    INDEX `mahasiswa_mata_kuliah_id_mata_kuliah_status_index`(`id_mata_kuliah`, `status`),
    UNIQUE INDEX `mahasiswa_mata_kuliah_periode_unique`(`id_mahasiswa`, `id_mata_kuliah`, `tahun_akademik`, `semester`),
    PRIMARY KEY (`id_mahasiswa_mata_kuliah`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `prioritas` (
    `id_prioritas` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama_prioritas` VARCHAR(20) NOT NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `prioritas_nama_prioritas_unique`(`nama_prioritas`),
    PRIMARY KEY (`id_prioritas`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `status_tugas` (
    `id_status` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama_status` VARCHAR(30) NOT NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `status_tugas_nama_status_unique`(`nama_status`),
    PRIMARY KEY (`id_status`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `status_belajar` (
    `id_status_belajar` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nama_status` VARCHAR(30) NOT NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `status_belajar_nama_status_unique`(`nama_status`),
    PRIMARY KEY (`id_status_belajar`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tugas` (
    `id_tugas` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_mata_kuliah` BIGINT UNSIGNED NULL,
    `id_prioritas` BIGINT UNSIGNED NOT NULL,
    `id_status` BIGINT UNSIGNED NULL,
    `id_user` BIGINT UNSIGNED NOT NULL,
    `id_pembuat_guru_dosen` BIGINT UNSIGNED NULL,
    `id_mahasiswa_pemilik` BIGINT UNSIGNED NULL,
    `task_type` ENUM('personal', 'academic') NOT NULL,
    `judul_tugas` VARCHAR(150) NOT NULL,
    `deskripsi` TEXT NULL,
    `deadline` DATETIME(0) NOT NULL,
    `is_closed` BOOLEAN NOT NULL DEFAULT false,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `tanggal_arsip` TIMESTAMP(0) NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,
    `row_version` INTEGER UNSIGNED NOT NULL DEFAULT 1,

    INDEX `tugas_pemilik_archived_index`(`id_mahasiswa_pemilik`, `task_type`, `is_archived`),
    INDEX `tugas_pembuat_index`(`id_pembuat_guru_dosen`, `task_type`, `is_closed`, `is_archived`),
    INDEX `tugas_mata_kuliah_index`(`id_mata_kuliah`, `task_type`, `is_closed`, `is_archived`),
    INDEX `tugas_id_prioritas_foreign`(`id_prioritas`),
    INDEX `tugas_id_status_foreign`(`id_status`),
    INDEX `tugas_id_user_foreign`(`id_user`),
    PRIMARY KEY (`id_tugas`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `aktivitas_belajar` (
    `id_aktivitas` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_mata_kuliah` BIGINT UNSIGNED NULL,
    `id_status_belajar` BIGINT UNSIGNED NOT NULL,
    `id_mahasiswa` BIGINT UNSIGNED NOT NULL,
    `judul_aktivitas` VARCHAR(150) NOT NULL,
    `materi_belajar` TEXT NULL,
    `waktu_mulai` DATETIME(0) NOT NULL,
    `durasi_menit` SMALLINT UNSIGNED NOT NULL,
    `tanggal_dibuat` DATE NOT NULL,
    `is_archived` BOOLEAN NOT NULL DEFAULT false,
    `tanggal_arsip` TIMESTAMP(0) NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,
    `row_version` INTEGER UNSIGNED NOT NULL DEFAULT 1,

    INDEX `aktivitas_belajar_owner_index`(`id_mahasiswa`, `is_archived`, `waktu_mulai`),
    INDEX `aktivitas_belajar_id_mata_kuliah_foreign`(`id_mata_kuliah`),
    INDEX `aktivitas_belajar_id_status_belajar_foreign`(`id_status_belajar`),
    PRIMARY KEY (`id_aktivitas`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tugas_akademik_progress` (
    `id_progress` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_tugas` BIGINT UNSIGNED NOT NULL,
    `id_mahasiswa` BIGINT UNSIGNED NOT NULL,
    `id_status` BIGINT UNSIGNED NOT NULL,
    `id_user_diubah_oleh` BIGINT UNSIGNED NOT NULL,
    `tanggal_ubah` DATETIME(0) NOT NULL,
    `row_version` INTEGER UNSIGNED NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    INDEX `tugas_akademik_progress_id_mahasiswa_id_status_index`(`id_mahasiswa`, `id_status`),
    INDEX `tugas_akademik_progress_id_tugas_id_status_index`(`id_tugas`, `id_status`),
    INDEX `tugas_akademik_progress_id_status_foreign`(`id_status`),
    INDEX `tugas_akademik_progress_id_user_diubah_oleh_foreign`(`id_user_diubah_oleh`),
    UNIQUE INDEX `tugas_akademik_progress_unique`(`id_tugas`, `id_mahasiswa`),
    PRIMARY KEY (`id_progress`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `notifikasi` (
    `id_notifikasi` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_user` BIGINT UNSIGNED NOT NULL,
    `tipe` VARCHAR(50) NOT NULL,
    `judul` VARCHAR(150) NOT NULL,
    `pesan` TEXT NOT NULL,
    `resource_type` VARCHAR(50) NULL,
    `resource_id` BIGINT UNSIGNED NULL,
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `read_at` TIMESTAMP(0) NULL,
    `dedup_key` VARCHAR(191) NOT NULL,
    `tanggal_dibuat` DATETIME(0) NOT NULL,
    `created_at` TIMESTAMP(0) NULL,
    `updated_at` TIMESTAMP(0) NULL,

    INDEX `notifikasi_inbox_index`(`id_user`, `is_read`, `tanggal_dibuat`),
    INDEX `notifikasi_retention_index`(`tanggal_dibuat`),
    UNIQUE INDEX `notifikasi_dedup_unique`(`id_user`, `dedup_key`),
    PRIMARY KEY (`id_notifikasi`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `mahasiswa` ADD CONSTRAINT `mahasiswa_id_user_foreign` FOREIGN KEY (`id_user`) REFERENCES `users`(`id_user`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `guru_dosen` ADD CONSTRAINT `guru_dosen_id_user_foreign` FOREIGN KEY (`id_user`) REFERENCES `users`(`id_user`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `mata_kuliah` ADD CONSTRAINT `mata_kuliah_guru_dosen_id_foreign` FOREIGN KEY (`guru_dosen_id`) REFERENCES `guru_dosen`(`id_guru_dosen`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `mahasiswa_mata_kuliah` ADD CONSTRAINT `mahasiswa_mata_kuliah_id_mahasiswa_foreign` FOREIGN KEY (`id_mahasiswa`) REFERENCES `mahasiswa`(`id_mahasiswa`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `mahasiswa_mata_kuliah` ADD CONSTRAINT `mahasiswa_mata_kuliah_id_mata_kuliah_foreign` FOREIGN KEY (`id_mata_kuliah`) REFERENCES `mata_kuliah`(`id_mata_kuliah`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas` ADD CONSTRAINT `tugas_id_mata_kuliah_foreign` FOREIGN KEY (`id_mata_kuliah`) REFERENCES `mata_kuliah`(`id_mata_kuliah`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas` ADD CONSTRAINT `tugas_id_prioritas_foreign` FOREIGN KEY (`id_prioritas`) REFERENCES `prioritas`(`id_prioritas`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas` ADD CONSTRAINT `tugas_id_status_foreign` FOREIGN KEY (`id_status`) REFERENCES `status_tugas`(`id_status`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas` ADD CONSTRAINT `tugas_id_user_foreign` FOREIGN KEY (`id_user`) REFERENCES `users`(`id_user`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas` ADD CONSTRAINT `tugas_id_pembuat_guru_dosen_foreign` FOREIGN KEY (`id_pembuat_guru_dosen`) REFERENCES `guru_dosen`(`id_guru_dosen`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas` ADD CONSTRAINT `tugas_id_mahasiswa_pemilik_foreign` FOREIGN KEY (`id_mahasiswa_pemilik`) REFERENCES `mahasiswa`(`id_mahasiswa`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `aktivitas_belajar` ADD CONSTRAINT `aktivitas_belajar_id_mata_kuliah_foreign` FOREIGN KEY (`id_mata_kuliah`) REFERENCES `mata_kuliah`(`id_mata_kuliah`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `aktivitas_belajar` ADD CONSTRAINT `aktivitas_belajar_id_status_belajar_foreign` FOREIGN KEY (`id_status_belajar`) REFERENCES `status_belajar`(`id_status_belajar`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `aktivitas_belajar` ADD CONSTRAINT `aktivitas_belajar_id_mahasiswa_foreign` FOREIGN KEY (`id_mahasiswa`) REFERENCES `mahasiswa`(`id_mahasiswa`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas_akademik_progress` ADD CONSTRAINT `tugas_akademik_progress_id_tugas_foreign` FOREIGN KEY (`id_tugas`) REFERENCES `tugas`(`id_tugas`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas_akademik_progress` ADD CONSTRAINT `tugas_akademik_progress_id_mahasiswa_foreign` FOREIGN KEY (`id_mahasiswa`) REFERENCES `mahasiswa`(`id_mahasiswa`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas_akademik_progress` ADD CONSTRAINT `tugas_akademik_progress_id_status_foreign` FOREIGN KEY (`id_status`) REFERENCES `status_tugas`(`id_status`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `tugas_akademik_progress` ADD CONSTRAINT `tugas_akademik_progress_id_user_diubah_oleh_foreign` FOREIGN KEY (`id_user_diubah_oleh`) REFERENCES `users`(`id_user`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `notifikasi` ADD CONSTRAINT `notifikasi_id_user_foreign` FOREIGN KEY (`id_user`) REFERENCES `users`(`id_user`) ON DELETE RESTRICT ON UPDATE NO ACTION;

