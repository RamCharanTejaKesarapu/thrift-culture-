import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const dbUrl = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || "";
const isPostgres =
  dbUrl.startsWith("postgresql://") || dbUrl.startsWith("postgres://");

function run(cmd, extraEnv = {}) {
  console.log(`> ${cmd}`);
  execSync(cmd, {
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
}

if (isPostgres) {
  console.log("PostgreSQL URL detected — switching Prisma schema to PostgreSQL...");
  const pgSchema = path.join(root, "prisma", "schema.postgresql.prisma");
  const activeSchema = path.join(root, "prisma", "schema.prisma");
  fs.copyFileSync(pgSchema, activeSchema);

  const envOverride = { DATABASE_URL: dbUrl };
  run("npx prisma generate", envOverride);
  run("npx prisma db push --skip-generate", envOverride);

  let needsSeed = false;
  try {
    execSync(
      `node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.category.count().then(c => process.exit(c === 0 ? 42 : 0)).catch(() => process.exit(0)).finally(() => p.$disconnect())"`,
      { stdio: "inherit", env: { ...process.env, ...envOverride } }
    );
  } catch (err) {
    if (err && typeof err === "object" && "status" in err && err.status === 42) {
      needsSeed = true;
    }
  }
  if (needsSeed) {
    console.log("Empty database detected — seeding initial catalog & admin...");
    run("npx tsx prisma/seed.ts", envOverride);
  }
} else {
  console.log("Using existing Prisma schema (SQLite / default)...");
  run("npx prisma generate");
}

run("npm run build");
