export type Severity = "low" | "medium" | "high";

export interface RuleInfo {
  id: string;
  severity: Severity;
  summary: string;
}

export interface Statement {
  text: string;
  masked: string;
  line: number;
}

export interface Finding {
  rule: string;
  severity: Severity;
  file: string;
  line: number;
  message: string;
  statement: string;
}

export interface CliIo {
  stdout: { write(chunk: string): void };
  stderr: { write(chunk: string): void };
}

export const SEVERITY_RANK: Record<Severity, number> = { low: 1, medium: 2, high: 3 };
