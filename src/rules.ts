import type { Finding, RuleInfo, Severity, Statement } from "./types.ts";
import { lineAt, splitStatements } from "./sql.ts";

export const RULES: RuleInfo[] = [
  { id: "add-not-null-column", severity: "high", summary: "ADD COLUMN NOT NULL without a constant DEFAULT fails or blocks on populated tables." },
  { id: "volatile-default-rewrite", severity: "medium", summary: "A volatile DEFAULT on ADD COLUMN forces a full table rewrite." },
  { id: "nonconcurrent-index", severity: "high", summary: "CREATE/DROP/REINDEX without CONCURRENTLY takes locks that block writes." },
  { id: "concurrent-index-in-transaction", severity: "high", summary: "CONCURRENTLY index operations cannot run inside a transaction block." },
  { id: "destructive-statement", severity: "high", summary: "DROP TABLE, TRUNCATE, and DELETE without WHERE destroy data." },
  { id: "drop-column", severity: "medium", summary: "DROP COLUMN can break running application versions." },
  { id: "rename-object", severity: "medium", summary: "Renaming objects breaks older application code during rollout." },
  { id: "set-not-null-scan", severity: "medium", summary: "SET NOT NULL scans the table under an ACCESS EXCLUSIVE lock." }
];

interface Clause {
  text: string;
  start: number;
}

function splitClauses(masked: string): Clause[] {
  const clauses: Clause[] = [];
  let depth = 0;
  let inDouble = false;
  let start = 0;
  for (let i = 0; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '"') {
      if (inDouble && masked[i + 1] === '"') {
        i += 1;
        continue;
      }
      inDouble = !inDouble;
      continue;
    }
    if (inDouble) continue;
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === "," && depth === 0) {
      clauses.push({ text: masked.slice(start, i), start });
      start = i + 1;
    }
  }
  clauses.push({ text: masked.slice(start), start });
  return clauses;
}

function addFinding(findings: Finding[], file: string, stmt: Statement, rule: string, severity: Severity, index: number, message: string): void {
  findings.push({
    rule,
    severity,
    file,
    line: lineAt(stmt, index),
    message,
    statement: stmt.text.replace(/\s+/g, " ").slice(0, 180)
  });
}

export function lintSql(file: string, sql: string): Finding[] {
  const statements = splitStatements(sql);
  const findings: Finding[] = [];
  let inTransaction = false;
  for (const stmt of statements) {
    const masked = stmt.masked;
    const trimmed = masked.trim();
    const txStart = /^(?:BEGIN\b|START\s+TRANSACTION\b)/i.exec(trimmed);
    const txEnd = /^(?:COMMIT\b|END\b)/i.exec(trimmed) || (/^ROLLBACK\b/i.test(trimmed) && !/^ROLLBACK\s+(?:WORK\s+)?TO\b/i.test(trimmed));
    if (txStart) {
      inTransaction = true;
      continue;
    }
    if (txEnd) {
      inTransaction = false;
      continue;
    }
    if (/^\s*ALTER\s+TABLE\b/i.test(masked)) {
      for (const clause of splitClauses(masked)) {
        const leading = clause.text.length - clause.text.trimStart().length;
        const clauseText = clause.text.trimStart();
        const clauseStart = clause.start + leading;
        const addMatch = /\bADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?/i.exec(clauseText);
        if (addMatch && !/\bADD\s+CONSTRAINT\b/i.test(clauseText)) {
          const notNull = /\bNOT\s+NULL\b/i.exec(clauseText);
          if (notNull && !/\bDEFAULT\b/i.test(clauseText)) {
            addFinding(findings, file, stmt, "add-not-null-column", "high", clauseStart + addMatch.index, "ADD COLUMN ... NOT NULL without DEFAULT fails on populated tables; add a default/backfill or use a CHECK constraint.");
          } else if (notNull) {
            const defaultMatch = /\bDEFAULT\b/i.exec(clauseText);
            const afterDefault = defaultMatch ? clauseText.slice(defaultMatch.index) : "";
            if (/\b(?:random|gen_random_uuid|uuid_generate_v4|clock_timestamp|timeofday|nextval)\s*\(/i.test(afterDefault)) {
              addFinding(findings, file, stmt, "volatile-default-rewrite", "medium", clauseStart + addMatch.index, "Volatile DEFAULT on a new column rewrites the table; add the column nullable, backfill in batches, then set the default.");
            }
          }
        }
        const setNotNull = /\bALTER\s+(?:COLUMN\s+)?(?:[\w$"]+\.)?[\w$"]+\s+SET\s+NOT\s+NULL\b/i.exec(clauseText);
        if (setNotNull) {
          addFinding(findings, file, stmt, "set-not-null-scan", "medium", clauseStart + setNotNull.index, "SET NOT NULL scans the table under an ACCESS EXCLUSIVE lock; validate a CHECK (col IS NOT NULL) constraint first.");
        }
      }
    }
    if (/^\s*(?:CREATE\s+(?:UNIQUE\s+)?INDEX|DROP\s+INDEX|REINDEX)\b/i.test(masked)) {
      const op = /^\s*((?:CREATE\s+(?:UNIQUE\s+)?INDEX)|(?:DROP\s+INDEX)|REINDEX)\b/i.exec(masked);
      const idx = op ? op.index : 0;
      const concurrent = /\bCONCURRENTLY\b/i.test(masked);
      if (concurrent && inTransaction) {
        addFinding(findings, file, stmt, "concurrent-index-in-transaction", "high", idx, "CONCURRENTLY index operations cannot run inside BEGIN/COMMIT; run them outside the transaction.");
      } else if (!concurrent) {
        addFinding(findings, file, stmt, "nonconcurrent-index", "high", idx, "Index operation without CONCURRENTLY blocks writes; use CONCURRENTLY outside a transaction.");
      }
    }
    if (/^\s*(?:DROP\s+TABLE|TRUNCATE\b)/i.test(masked)) {
      const idx = masked.search(/\S/);
      addFinding(findings, file, stmt, "destructive-statement", "high", idx, "DROP TABLE/TRUNCATE destroys data and takes strong locks; archive data and roll out in stages.");
    } else if (/^\s*DELETE\s+FROM\b/i.test(masked) && !/\bWHERE\b/i.test(masked)) {
      const idx = masked.search(/\S/);
      addFinding(findings, file, stmt, "destructive-statement", "high", idx, "DELETE without WHERE removes every row; add a WHERE clause or use a batched backfill.");
    }
    const dropColumn = /\bDROP\s+COLUMN\b/gi;
    let dropMatch: RegExpExecArray | null;
    while ((dropMatch = dropColumn.exec(masked)) !== null) {
      addFinding(findings, file, stmt, "drop-column", "medium", dropMatch.index, "DROP COLUMN breaks older application versions; stop writing/reading it first and drop in a later release.");
    }
    const rename = /\bRENAME\s+(?:COLUMN\s+|CONSTRAINT\s+|TO\s+)/i.exec(masked);
    if (rename) {
      addFinding(findings, file, stmt, "rename-object", "medium", rename.index, "Renaming objects breaks running code; use an expand/contract migration with a compatibility view.");
    }
  }
  findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
  return findings;
}
