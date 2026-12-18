-- Referensi DDL Aditif Better Auth 1.7.29 untuk Cutover / Staging Migration
-- Catatan:
--   1. File ini bersifat referensi dan TIDAK dijalankan otomatis di Phase 2
--      agar database legacy `db_manajemen_akademik` tetap utuh selama pembangunan.
--   2. Seluruh tabel baru wajib memakai ENGINE=InnoDB, CHARSET=utf8mb4, dan
--      COLLATE=utf8mb4_unicode_ci agar konsisten dengan FK ke `users.id_user`.
--   3. Nama tabel `auth_sessions` dipakai untuk menghindari konflik dengan tabel
--      infrastruktur Laravel `sessions` (yang dilindungi `externalTables` pra-cutover).

ALTER TABLE `users`
  ADD COLUMN `name` VARCHAR(100) NULL AFTER `username`,
  ADD COLUMN `email` VARCHAR(191) NULL AFTER `name`,
  ADD COLUMN `email_verified` TINYINT(1) NOT NULL DEFAULT 0 AFTER `email`,
  ADD COLUMN `display_username` VARCHAR(50) NULL AFTER `username`,
  ADD UNIQUE INDEX `users_email_unique` (`email`);

CREATE TABLE `auth_sessions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `token` VARCHAR(191) NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `ip_address` VARCHAR(45) NULL,
  `user_agent` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `auth_sessions_token_unique` (`token`),
  INDEX `auth_sessions_user_id_index` (`user_id`),
  CONSTRAINT `auth_sessions_user_id_foreign`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id_user`)
    ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `auth_accounts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `account_id` VARCHAR(191) NOT NULL,
  `provider_id` VARCHAR(64) NOT NULL,
  `access_token` TEXT NULL,
  `refresh_token` TEXT NULL,
  `id_token` TEXT NULL,
  `access_token_expires_at` DATETIME(3) NULL,
  `refresh_token_expires_at` DATETIME(3) NULL,
  `scope` TEXT NULL,
  `password` VARCHAR(255) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `auth_accounts_provider_account_unique` (`provider_id`, `account_id`),
  INDEX `auth_accounts_user_id_index` (`user_id`),
  CONSTRAINT `auth_accounts_user_id_foreign`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id_user`)
    ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `auth_verifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `identifier` VARCHAR(191) NOT NULL,
  `value` TEXT NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  INDEX `auth_verifications_identifier_index` (`identifier`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

