import type { Finding, RuleInfo, Severity, Statement } from "./types.ts";
import { lineAt, splitStatements } from "./sql.ts";

export const RULES: RuleInfo[] = [
  { id: "add-not-null-column", severity: "high", summary: "ADD COLUMN NOT NULL without a constant DEFAULT fails or blocks on populated tables." },
  { id: "volatile-default-rewrite", severity: "medium", summary: "A volatile DEFAULT on ADD COLUMN forces a full table rewrite." }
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
  for (const stmt of statements) {
    const masked = stmt.masked;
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
      }
    }
  }
  findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
  return findings;
}
