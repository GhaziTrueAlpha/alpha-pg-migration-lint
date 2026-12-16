import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { lintSql, RULES } from "./rules.ts";
import { SEVERITY_RANK } from "./types.ts";
import type { CliIo, Finding, Severity } from "./types.ts";

const USAGE = [
  "Usage: node --experimental-strip-types src/cli.ts <file-or-dir>... [options]",
  "Options:",
  "  --json                    Emit JSON findings",
  "  --min-severity <level>    Show low, medium, or high findings (default: low)",
  "  --fail-on <level|none>    Exit 1 at this severity (default: high)",
  "  --list-rules              Print the rule catalog",
  "  -h, --help                Show this help"
].join("\n");

interface CliOptions {
  files: string[];
  json: boolean;
  minSeverity: Severity;
  failOn: Severity | "none";
  listRules: boolean;
  help: boolean;
}

function parseSeverity(value: string, flag: string): Severity {
  if (value === "low" || value === "medium" || value === "high") return value;
  throw new Error(flag + " must be low, medium, or high");
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { files: [], json: false, minSeverity: "low", failOn: "high", listRules: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--json") options.json = true;
    else if (arg === "--list-rules") options.listRules = true;
    else if (arg === "-h" || arg === "--help") options.help = true;
    else if (arg === "--min-severity" || arg === "--fail-on") {
      if (i + 1 >= argv.length) throw new Error(arg + " requires a value");
      const value = argv[++i];
      if (arg === "--min-severity") options.minSeverity = parseSeverity(value, arg);
      else if (value === "none") options.failOn = "none";
      else options.failOn = parseSeverity(value, arg);
    } else if (arg.startsWith("--min-severity=")) {
      options.minSeverity = parseSeverity(arg.slice("--min-severity=".length), "--min-severity");
    } else if (arg.startsWith("--fail-on=")) {
      const value = arg.slice("--fail-on=".length);
      options.failOn = value === "none" ? "none" : parseSeverity(value, "--fail-on");
    } else if (arg.startsWith("-")) {
      throw new Error("unknown option: " + arg);
    } else {
      options.files.push(arg);
    }
  }
  if (!options.help && !options.listRules && options.files.length === 0) throw new Error("provide at least one SQL file or directory");
  return options;
}

function collectSqlFiles(inputs: string[]): string[] {
  const files: string[] = [];
  const visit = (target: string): void => {
    const info = statSync(target);
    if (info.isDirectory()) {
      const entries = readdirSync(target, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
      for (const entry of entries) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
        visit(path.join(target, entry.name));
      }
    } else if (info.isFile() && target.toLowerCase().endsWith(".sql")) {
      files.push(target);
    }
  };
  for (const input of inputs) visit(input);
  return files;
}

function renderText(findings: Finding[], fileCount: number, failOn: Severity | "none"): string {
  const lines: string[] = [];
  for (const finding of findings) {
    lines.push(finding.file + ":" + finding.line + " [" + finding.severity + "] " + finding.rule + " - " + finding.message);
  }
  lines.push(findings.length + " finding(s) across " + fileCount + " SQL file(s); fail-on=" + failOn);
  return lines.join("\n");
}

export function runCli(argv: string[], io: CliIo = { stdout: process.stdout, stderr: process.stderr }): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (err) {
    io.stderr.write("error: " + (err instanceof Error ? err.message : String(err)) + "\n");
    return 2;
  }
  if (options.help) {
    io.stdout.write(USAGE + "\n");
    return 0;
  }
  if (options.listRules) {
    for (const rule of RULES) io.stdout.write(rule.id + "  " + rule.severity + "  " + rule.summary + "\n");
    return 0;
  }
  try {
    const files = collectSqlFiles(options.files);
    const fileCount = files.length;
    if (files.length === 0) throw new Error("no .sql files found in the given paths");
    const all: Finding[] = [];
    for (const file of files) all.push(...lintSql(file, readFileSync(file, "utf8")));
    const shown = all.filter((finding) => SEVERITY_RANK[finding.severity] >= SEVERITY_RANK[options.minSeverity]);
    if (options.json) {
      const summary = {
        files: fileCount,
        total: shown.length,
        high: shown.filter((finding) => finding.severity === "high").length,
        medium: shown.filter((finding) => finding.severity === "medium").length,
        low: shown.filter((finding) => finding.severity === "low").length
      };
      io.stdout.write(JSON.stringify({ summary, findings: shown }, null, 2) + "\n");
    } else {
      io.stdout.write(renderText(shown, fileCount, options.failOn) + "\n");
    }
    if (options.failOn === "none") return 0;
    return shown.some((finding) => SEVERITY_RANK[finding.severity] >= SEVERITY_RANK[options.failOn as Severity]) ? 1 : 0;
  } catch (err) {
    io.stderr.write("error: " + (err instanceof Error ? err.message : String(err)) + "\n");
    return 2;
  }
}

if (process.argv[1] && process.argv[1].endsWith("cli.ts")) {
  process.exitCode = runCli(process.argv.slice(2));
}
