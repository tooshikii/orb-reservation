/**
 * PR check for migrations. Usage: pnpm db:check-migrations <base-sha>
 * Reads labels from PR_LABELS (JSON array). Writes `touched=true|false` to $GITHUB_OUTPUT
 * and the new statements to $GITHUB_STEP_SUMMARY. Exits 1 on an edited migration or an
 * unlabelled destructive one.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

export type Change = { status: "A" | "M" | "D" | "R"; path: string };

const CONTRACT_LABEL = "contract-ok";
const CONTRACT_HINT =
  "Destructive change: ship it in its own PR after the code that stops using it is live, then add the contract-ok label.";

const COLUMN = String.raw`\bALTER\s+COLUMN\s+\S+\s+`;
const RULES: { rule: string; test: (s: string) => boolean }[] = [
  { rule: "DROP TABLE", test: (s) => /\bDROP\s+TABLE\b/i.test(s) },
  { rule: "DROP COLUMN", test: (s) => /\bDROP\s+COLUMN\b/i.test(s) },
  { rule: "RENAME", test: (s) => /\bRENAME\b/i.test(s) },
  {
    rule: "ALTER COLUMN TYPE",
    test: (s) => new RegExp(`${COLUMN}(SET\\s+DATA\\s+)?TYPE\\b`, "i").test(s),
  },
  {
    rule: "SET NOT NULL",
    test: (s) => new RegExp(`${COLUMN}SET\\s+NOT\\s+NULL\\b`, "i").test(s),
  },
  {
    rule: "DROP DEFAULT",
    test: (s) => new RegExp(`${COLUMN}DROP\\s+DEFAULT\\b`, "i").test(s),
  },
  { rule: "TRUNCATE", test: (s) => /\bTRUNCATE\b/i.test(s) },
  {
    rule: "DELETE without WHERE",
    test: (s) => /\bDELETE\s+FROM\b/i.test(s) && !/\bWHERE\b/i.test(s),
  },
];

/** Statements of a migration file: breakpoints and `;` split, `--` comments dropped. */
export function splitStatements(sql: string) {
  return sql
    .split("--> statement-breakpoint")
    .map((part) => part.replace(/--.*$/gm, ""))
    .flatMap((part) => part.split(";"))
    .map((s) => s.trim())
    .filter(Boolean);
}

export function destructiveStatements(sql: string) {
  return splitStatements(sql).flatMap((statement) =>
    RULES.filter((r) => r.test(statement)).map(({ rule }) => ({
      statement,
      rule,
    })),
  );
}

/** Parses `git diff --name-status`. A rename counts against its old path. */
export function parseNameStatus(out: string): Change[] {
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [code, path] = line.split("\t");
      return { status: code[0] as Change["status"], path };
    });
}

const isSql = (path: string) => /^drizzle\/[^/]+\.sql$/.test(path);

export function checkMigrations(input: {
  changes: Change[];
  read: (path: string) => string;
  labels: string[];
}) {
  const touched = input.changes.some((c) => c.path.startsWith("drizzle/"));
  const errors: string[] = [];
  const newFiles: { path: string; statements: string[] }[] = [];
  const contractOk = input.labels.includes(CONTRACT_LABEL);

  for (const { status, path } of input.changes.filter((c) => isSql(c.path))) {
    if (status !== "A") {
      errors.push(
        `${path}: existing migrations are immutable (applied migrations never change). Add a new migration instead.`,
      );
      continue;
    }
    const sql = input.read(path);
    newFiles.push({ path, statements: splitStatements(sql) });
    if (contractOk) continue;
    for (const { statement, rule } of destructiveStatements(sql))
      errors.push(`${path}: ${rule}: ${statement}\n  ${CONTRACT_HINT}`);
  }
  return { touched, newFiles, errors };
}

function main(base: string | undefined) {
  if (!base) throw new Error("usage: check-migrations <base-sha>");
  const diff = execFileSync(
    "git",
    ["diff", "--name-status", `${base}...HEAD`, "--", "drizzle/"],
    { encoding: "utf8" },
  );
  const result = checkMigrations({
    changes: parseNameStatus(diff),
    read: (p) => readFileSync(p, "utf8"),
    labels: JSON.parse(process.env.PR_LABELS ?? "[]"),
  });

  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT, `touched=${result.touched}\n`);
  const summary = result.newFiles
    .map(
      (f) =>
        `### ${f.path}\n\n\`\`\`sql\n${f.statements.join(";\n\n")};\n\`\`\`\n`,
    )
    .join("\n");
  if (process.env.GITHUB_STEP_SUMMARY && summary)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      `## New migrations\n\n${summary}`,
    );

  console.log(
    result.touched
      ? `drizzle/ changed; new files: ${result.newFiles.map((f) => f.path).join(", ") || "none"}`
      : "drizzle/ unchanged",
  );
  for (const e of result.errors) console.error(e);
  if (result.errors.length) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2]);
