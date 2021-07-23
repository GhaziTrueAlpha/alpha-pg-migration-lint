# PostgreSQL Migration Safety Linter

> PostgreSQL migrations that look harmless in review can still take ACCESS EXCLUSIVE locks, rewrite huge tables, or run CONCURRENTLY inside a transaction where it is forbidden. This dependency-free TypeScript linter masks SQL literals and comments, splits PL/pgSQL-aware statements, tracks transaction state, and reports lock-heavy or destructive operations with line numbers.

**Stack:** TypeScript

**Status:** v0.8.0 development checkpoint (2021-07-23)

## Recent checkpoints
- v0.3.0 (2020-05-17): Define severity, statement, finding, rule, and CLI IO contracts
- v0.4.0 (2020-09-05): Implement SQL statement splitter with simple comment and quote masking
- v0.5.0 (2021-01-25): Detect NOT NULL ADD COLUMN and volatile DEFAULT rewrites in ALTER TABLE
- v0.6.0 (2021-02-06): review Add non-concurrent index, destructive statement, and DROP COLUMN rules implementation notes in DEVLOG
- v0.7.0 (2021-07-17): Add non-concurrent index, destructive statement, and DROP COLUMN rules
- v0.8.0 (2021-07-23): refine Flag object renames and SET NOT NULL table scans implementation notes in DEVLOG

## Next milestone
- v0.9.0: Flag object renames and SET NOT NULL table scans
