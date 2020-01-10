# PostgreSQL Migration Safety Linter

> PostgreSQL migrations that look harmless in review can still take ACCESS EXCLUSIVE locks, rewrite huge tables, or run CONCURRENTLY inside a transaction where it is forbidden. This dependency-free TypeScript linter masks SQL literals and comments, splits PL/pgSQL-aware statements, tracks transaction state, and reports lock-heavy or destructive operations with line numbers.

**Stack:** TypeScript

**Status:** v0.2.0 development checkpoint (2020-01-10)

## Recent checkpoints
- v0.1.0 (2020-01-05): Scaffold TypeScript migration linter package, compiler config, and ambient node declarations
- v0.2.0 (2020-01-10): outline Define severity, statement, finding, rule, and CLI IO contracts implementation notes in DEVLOG

## Next milestone
- v0.3.0: Define severity, statement, finding, rule, and CLI IO contracts
