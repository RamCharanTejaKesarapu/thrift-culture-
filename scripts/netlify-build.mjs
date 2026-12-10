import { execSync } from "node:child_process";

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
  console.log("PostgreSQL URL detected — generating PostgreSQL Prisma Client...");
  const envOverride = { DATABASE_URL: dbUrl };
  run(
    "npx prisma generate --schema=prisma/schema.postgresql.prisma",
    envOverride
  );
  run("node scripts/check-and-seed.mjs", envOverride);
} else {
  console.log("Using default Prisma schema (SQLite)...");
  run("npx prisma generate");
}

run("npm run build");
