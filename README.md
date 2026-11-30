# PostgreSQL Migration Safety Linter

> PostgreSQL migrations that look harmless in review can still take ACCESS EXCLUSIVE locks, rewrite huge tables, or run CONCURRENTLY inside a transaction where it is forbidden. This dependency-free TypeScript linter masks SQL literals and comments, splits PL/pgSQL-aware statements, tracks transaction state, and reports lock-heavy or destructive operations with line numbers.

**Stack:** TypeScript

**Status:** v0.18.0 development checkpoint (2026-11-30)

## Recent checkpoints
- v0.13.0 (2024-11-14): Wire CLI options, SQL file loading, reports, and severity exit policy
- v0.14.0 (2026-09-19): Harden SQL scanner for nested comments, E-strings, and dollar-quoted blocks
- v0.15.0 (2026-09-28): summarize Add regression tests for lexer splitting and PostgreSQL lint rules implementation notes in DEVLOG
- v0.16.0 (2026-10-27): Add regression tests for lexer splitting and PostgreSQL lint rules
- v0.17.0 (2026-11-27): Handle START TRANSACTION, END, and ROLLBACK TO SAVEPOINT with tests
- v0.18.0 (2026-11-30): refine Finalize recursive SQL directory discovery, equals-style flags, sample, and CLI tests...

## Next milestone
- v1.0.0: Finalize recursive SQL directory discovery, equals-style flags, sample, and CLI tests
