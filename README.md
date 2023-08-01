# PostgreSQL Migration Safety Linter

> PostgreSQL migrations that look harmless in review can still take ACCESS EXCLUSIVE locks, rewrite huge tables, or run CONCURRENTLY inside a transaction where it is forbidden. This dependency-free TypeScript linter masks SQL literals and comments, splits PL/pgSQL-aware statements, tracks transaction state, and reports lock-heavy or destructive operations with line numbers.

**Stack:** TypeScript

**Status:** v0.12.0 development checkpoint (2023-08-01)

## Recent checkpoints
- v0.7.0 (2021-07-17): Add non-concurrent index, destructive statement, and DROP COLUMN rules
- v0.8.0 (2021-07-23): refine Flag object renames and SET NOT NULL table scans implementation notes in DEVLOG
- v0.9.0 (2022-05-03): Flag object renames and SET NOT NULL table scans
- v0.10.0 (2023-07-12): Track BEGIN and COMMIT state for concurrent index operations
- v0.11.0 (2023-07-15): review Wire CLI options, SQL file loading, reports, and severity exit policy implementation notes in DEVLOG
- v0.12.0 (2023-08-01): summarize Wire CLI options, SQL file loading, reports, and severity exit policy implementation notes in DEVLOG

## Next milestone
- v0.13.0: Wire CLI options, SQL file loading, reports, and severity exit policy
