import type { Statement } from "./types.ts";

function countNewlines(text: string): number {
  let total = 0;
  for (const ch of text) {
    if (ch === "\n") total += 1;
  }
  return total;
}

export function splitStatements(sql: string): Statement[] {
  const statements: Statement[] = [];
  let text = "";
  let masked = "";
  let line = 1;
  let stmtLine = 1;
  const appendCode = (chunk: string): void => {
    for (const ch of chunk) {
      text += ch;
      masked += ch;
      if (ch === "\n") line += 1;
    }
  };
  const appendMasked = (chunk: string): void => {
    for (const ch of chunk) {
      text += ch;
      if (ch === "\n") {
        masked += "\n";
        line += 1;
      } else {
        masked += " ";
      }
    }
  };
  const push = (): void => {
    const trimmed = text.trim();
    if (trimmed.length > 0) {
      const leading = text.length - text.trimStart().length;
      statements.push({ text: trimmed, masked: masked.slice(leading, leading + trimmed.length), line: stmtLine + countNewlines(text.slice(0, leading)) });
    }
    text = "";
    masked = "";
    stmtLine = line;
  };
  let i = 0;
  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === "-" && next === "-") {
      const end = sql.indexOf("\n", i);
      const stop = end === -1 ? sql.length : end;
      appendMasked(sql.slice(i, stop));
      i = stop;
      continue;
    }
    if (ch === "/" && next === "*") {
      let depth = 1;
      let j = i + 2;
      while (j < sql.length && depth > 0) {
        if (sql[j] === "/" && sql[j + 1] === "*") {
          depth += 1;
          j += 2;
        } else if (sql[j] === "*" && sql[j + 1] === "/") {
          depth -= 1;
          j += 2;
        } else {
          j += 1;
        }
      }
      appendMasked(sql.slice(i, j));
      i = j;
      continue;
    }
    if (ch === "'") {
      const escapeString = i > 0 && (sql[i - 1] === "E" || sql[i - 1] === "e") && (i < 2 || !/[A-Za-z0-9_$]/.test(sql[i - 2]));
      let j = i + 1;
      while (j < sql.length) {
        if (escapeString && sql[j] === "\\") {
          j += 2;
          continue;
        }
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") {
            j += 2;
            continue;
          }
          j += 1;
          break;
        }
        j += 1;
      }
      const stop = Math.min(j, sql.length);
      appendMasked(sql.slice(i, stop));
      i = stop;
      continue;
    }
    if (ch === "$") {
      const match = /^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/.exec(sql.slice(i));
      if (match) {
        const delimiter = match[0];
        const close = sql.indexOf(delimiter, i + delimiter.length);
        const stop = close === -1 ? sql.length : close + delimiter.length;
        appendMasked(sql.slice(i, stop));
        i = stop;
        continue;
      }
    }
    if (ch === '"') {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === '"') {
          if (sql[j + 1] === '"') {
            j += 2;
            continue;
          }
          j += 1;
          break;
        }
        j += 1;
      }
      const stop = Math.min(j, sql.length);
      appendCode(sql.slice(i, stop));
      i = stop;
      continue;
    }
    if (ch === ";") {
      push();
      i += 1;
      continue;
    }
    appendCode(ch);
    i += 1;
  }
  push();
  return statements;
}

export function lineAt(statement: Statement, index: number): number {
  return statement.line + countNewlines(statement.masked.slice(0, index));
}
