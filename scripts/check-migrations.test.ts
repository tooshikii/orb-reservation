import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkMigrations,
  destructiveStatements,
  parseNameStatus,
  splitStatements,
} from "./check-migrations";

const repoSql = (tag: string) => readFileSync(`drizzle/${tag}.sql`, "utf8");
const rulesIn = (sql: string) => destructiveStatements(sql).map((d) => d.rule);

describe("destructiveStatements", () => {
  it.each([
    ["DROP TABLE x;", "DROP TABLE"],
    ['ALTER TABLE "a" DROP COLUMN "b";', "DROP COLUMN"],
    ["alter table a rename to b;", "RENAME"],
    ['ALTER TABLE "a" RENAME COLUMN "b" TO "c";', "RENAME"],
    ['ALTER TABLE "a" ALTER COLUMN "b" TYPE text;', "ALTER COLUMN TYPE"],
    [
      'ALTER TABLE "a" ALTER COLUMN "b" SET DATA TYPE text;',
      "ALTER COLUMN TYPE",
    ],
    ['ALTER TABLE "a" ALTER COLUMN "b" SET NOT NULL;', "SET NOT NULL"],
    ['ALTER TABLE "a" ALTER COLUMN "b" DROP DEFAULT;', "DROP DEFAULT"],
    ["TRUNCATE a;", "TRUNCATE"],
    ['DELETE FROM "a";', "DELETE without WHERE"],
  ])("flags %s", (sql, rule) => {
    expect(rulesIn(sql)).toEqual([rule]);
  });

  it.each([
    'CREATE TABLE "a" ("id" int);',
    'ALTER TABLE "a" ADD COLUMN "b" text;',
    'ALTER TABLE "a" DROP CONSTRAINT "c";',
    'ALTER TABLE "a" ALTER COLUMN "b" DROP NOT NULL;',
    'DELETE FROM "a" WHERE "id" = 1;',
    "CREATE INDEX i ON a (b);",
    "-- DROP TABLE a; only a comment\nSELECT 1;",
  ])("passes %s", (sql) => {
    expect(rulesIn(sql)).toEqual([]);
  });

  it("flags 0007 and 0008 from this repo", () => {
    expect(rulesIn(repoSql("0007_owner_meeting_rules"))).toEqual(
      expect.arrayContaining([
        "DROP COLUMN",
        "DELETE without WHERE",
        "SET NOT NULL",
      ]),
    );
    expect(rulesIn(repoSql("0008_drop_service_gap"))).toEqual([
      "DROP COLUMN",
      "DROP COLUMN",
    ]);
  });

  it("passes 0000 to 0006, except 0005 (SET NOT NULL, listed)", () => {
    const tags = [
      "0000_init",
      "0001_booking_block_no_overlap",
      "0002_booking_cancel_note",
      "0003_booking_price_from",
      "0004_manage_miss",
      "0006_booking_email_bounced",
    ];
    for (const tag of tags) expect(rulesIn(repoSql(tag)), tag).toEqual([]);
    expect(rulesIn(repoSql("0005_booking_contact"))).toEqual(["SET NOT NULL"]);
  });
});

describe("splitStatements", () => {
  it("splits on breakpoints and semicolons, drops comments and blanks", () => {
    expect(
      splitStatements("-- note\nA;--> statement-breakpoint\nB;\nC;\n"),
    ).toEqual(["A", "B", "C"]);
  });
});

describe("parseNameStatus", () => {
  it("reads git diff --name-status lines, renames by old path", () => {
    expect(
      parseNameStatus(
        "A\tdrizzle/0009_x.sql\nM\tdrizzle/meta/_journal.json\nR100\tdrizzle/0001_a.sql\tdrizzle/0001_b.sql\n",
      ),
    ).toEqual([
      { status: "A", path: "drizzle/0009_x.sql" },
      { status: "M", path: "drizzle/meta/_journal.json" },
      { status: "R", path: "drizzle/0001_a.sql" },
    ]);
  });
});

describe("checkMigrations", () => {
  const files: Record<string, string> = {
    "drizzle/0009_add.sql": 'ALTER TABLE "a" ADD COLUMN "b" text;',
    "drizzle/0009_drop.sql": 'ALTER TABLE "a" DROP COLUMN "b";',
  };
  const read = (p: string) => files[p];

  it("reports nothing when drizzle/ is untouched", () => {
    const r = checkMigrations({ changes: [], read, labels: [] });
    expect(r).toEqual({ touched: false, newFiles: [], errors: [] });
  });

  it("marks a PR touching drizzle/ and lists new statements", () => {
    const r = checkMigrations({
      changes: [
        { status: "A", path: "drizzle/0009_add.sql" },
        { status: "M", path: "drizzle/meta/_journal.json" },
      ],
      read,
      labels: [],
    });
    expect(r.touched).toBe(true);
    expect(r.errors).toEqual([]);
    expect(r.newFiles).toEqual([
      {
        path: "drizzle/0009_add.sql",
        statements: ['ALTER TABLE "a" ADD COLUMN "b" text'],
      },
    ]);
  });

  it("fails a destructive new file without contract-ok", () => {
    const r = checkMigrations({
      changes: [{ status: "A", path: "drizzle/0009_drop.sql" }],
      read,
      labels: [],
    });
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toContain("drizzle/0009_drop.sql");
    expect(r.errors[0]).toContain('DROP COLUMN "b"');
    expect(r.errors[0]).toContain("DROP COLUMN");
    expect(r.errors[0]).toContain(
      "Destructive change: ship it in its own PR after the code that stops using it is live, then add the contract-ok label.",
    );
  });

  it("passes a destructive new file with contract-ok", () => {
    const r = checkMigrations({
      changes: [{ status: "A", path: "drizzle/0009_drop.sql" }],
      read,
      labels: ["contract-ok"],
    });
    expect(r.errors).toEqual([]);
  });

  it.each([
    "M",
    "D",
    "R",
  ] as const)("always fails an existing migration with status %s, even with contract-ok", (status) => {
    const r = checkMigrations({
      changes: [{ status, path: "drizzle/0003_booking_price_from.sql" }],
      read,
      labels: ["contract-ok"],
    });
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toContain("drizzle/0003_booking_price_from.sql");
    expect(r.errors[0]).toMatch(/immutable/i);
  });
});
