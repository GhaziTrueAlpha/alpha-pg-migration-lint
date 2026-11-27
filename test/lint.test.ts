import test from "node:test";
import assert from "node:assert/strict";
import { splitStatements } from "../src/sql.ts";
import { lintSql } from "../src/rules.ts";

test("splits statements around comments and quoted semicolons", () => {
  const sql = [
    "-- leading; comment",
    "CREATE TABLE notes (body text DEFAULT 'a;b');",
    "/* outer /* inner ; */ still ; */",
    "INSERT INTO notes VALUES ($$x;y$$);",
    "SELECT 1;"
  ].join("\n");
  const statements = splitStatements(sql);
  assert.equal(statements.length, 3);
  assert.ok(statements[0].masked.trim().startsWith("CREATE TABLE"));
  assert.match(statements[1].masked, /INSERT INTO notes/);
  assert.ok(!statements[1].masked.includes("x;y"));
  assert.match(statements[2].masked, /SELECT 1/);
});

test("keeps E-strings and quoted identifiers intact while finding real delimiters", () => {
  const sql = "SELECT E'it\\'s;ok', \"semi;col\" FROM t; SELECT 2;";
  const statements = splitStatements(sql);
  assert.equal(statements.length, 2);
  assert.match(statements[0].text, /semi;col/);
  assert.match(statements[0].masked, /semi;col/);
  assert.ok(!statements[0].masked.includes("it"));
});

test("flags NOT NULL column additions and volatile defaults but allows constant defaults", () => {
  const sql = [
    "ALTER TABLE users ADD COLUMN email text NOT NULL;",
    "ALTER TABLE users ADD COLUMN role text DEFAULT 'member' NOT NULL;",
    "ALTER TABLE users ADD COLUMN token text DEFAULT gen_random_uuid() NOT NULL;",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS score int DEFAULT 0 NOT NULL;"
  ].join("\n");
  const findings = lintSql("columns.sql", sql);
  assert.deepEqual(findings.map((item) => [item.line, item.rule]), [[1, "add-not-null-column"], [3, "volatile-default-rewrite"]]);
});

test("reports index, destructive, column, rename, and SET NOT NULL hazards", () => {
  const sql = [
    "CREATE INDEX idx_users_email ON users (email);",
    "ALTER TABLE users ALTER COLUMN email SET NOT NULL, RENAME COLUMN email TO mail;",
    "DELETE FROM users;",
    "DELETE FROM users WHERE id = 1;",
    "DROP TABLE old_users;",
    "ALTER TABLE users DROP COLUMN legacy;",
    "TRUNCATE audit_log;"
  ].join("\n");
  const findings = lintSql("hazards.sql", sql);
  const rules = new Set(findings.map((item) => item.rule));
  for (const expected of ["nonconcurrent-index", "set-not-null-scan", "rename-object", "destructive-statement", "drop-column"]) {
    assert.ok(rules.has(expected));
  }
  assert.deepEqual(findings.filter((item) => item.rule === "destructive-statement").map((item) => item.line), [3, 5, 7]);
  assert.equal(findings.some((item) => item.rule === "set-not-null-scan" && item.line === 2), true);
  assert.equal(findings.some((item) => item.rule === "rename-object" && item.line === 2), true);
});

test("tracks transaction state across START TRANSACTION, savepoint rollback, and COMMIT", () => {
  const sql = [
    "START TRANSACTION;",
    "CREATE INDEX CONCURRENTLY idx_a ON a (id);",
    "ROLLBACK TO SAVEPOINT s1;",
    "CREATE INDEX CONCURRENTLY idx_b ON b (id);",
    "COMMIT;",
    "DROP INDEX CONCURRENTLY idx_c;"
  ].join("\n");
  const findings = lintSql("tx.sql", sql);
  const tx = findings.filter((item) => item.rule === "concurrent-index-in-transaction");
  assert.equal(tx.length, 2);
  assert.deepEqual(tx.map((item) => item.line), [2, 4]);
  assert.equal(findings.some((item) => item.rule === "nonconcurrent-index"), false);
});
