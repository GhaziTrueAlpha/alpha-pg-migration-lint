# PostgreSQL Migration Safety Linter

PostgreSQL migrations that look harmless in review can still take ACCESS EXCLUSIVE locks, rewrite huge tables, or run CONCURRENTLY inside a transaction where it is forbidden. This dependency-free TypeScript linter masks SQL literals and comments, splits PL/pgSQL-aware statements, tracks transaction state, and reports lock-heavy or destructive operations with line numbers.

**Stack:** TypeScript  
**Edition:** Public  
**Maintainer:** Alpha Insiders

## Features
- SQL scanner masks line, nested block comments and string literals while preserving line numbers
- Rules for NOT NULL columns, volatile defaults, index concurrency, renames, scans, and destructive DDL
- File and directory discovery with JSON output, severity filters, and CI exit thresholds

## Quick start
```bash
node --experimental-strip-types src/cli.ts examples/unsafe.sql --fail-on high --json
```

## Project layout
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `VERSION`
- `docs/DEVLOG.md`
- `examples/unsafe.sql`
- `package.json`
- `src/cli.ts`
- `src/env.d.ts`
- `src/rules.ts`
- `src/sql.ts`
- `src/types.ts`
- `test/lint.test.ts`
- `tsconfig.json`

## Versioning
This repository follows a versioned commit timeline: each commit in the history records a concrete milestone, starting from 0.1.0 up to v1.0.0. See `CHANGELOG.md` for the full release timeline.

## License
MIT © 2026 Alpha Insiders
