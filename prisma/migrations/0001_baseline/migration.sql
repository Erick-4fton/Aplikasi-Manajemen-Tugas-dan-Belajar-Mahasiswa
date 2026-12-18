-- Baseline migration marker for existing legacy database `db_manajemen_akademik`.
-- Intentionally contains no DDL so it cannot re-create or alter existing legacy tables.
-- Full from-empty DDL reference is preserved in `prisma/baseline-reference.sql`.
-- On an existing legacy database, mark as applied with:
--   npx prisma migrate resolve --applied 0001_baseline
SELECT 1;

