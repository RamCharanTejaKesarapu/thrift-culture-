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

  let needsSeed = false;
  try {
    execSync(
      `node -e "const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.category.count().then(c => { console.log('Existing categories:', c); process.exit(c === 0 ? 42 : 0); }).catch(err => { console.error('Seed check skipped:', err.message); process.exit(0); }).finally(() => p.$disconnect())"`,
      { stdio: "inherit", env: { ...process.env, ...envOverride } }
    );
  } catch (err) {
    if (err && typeof err === "object" && "status" in err && err.status === 42) {
      needsSeed = true;
    }
  }
  if (needsSeed) {
    console.log("Empty PostgreSQL database detected — seeding initial catalog & admin...");
    run("npx tsx prisma/seed.ts", envOverride);
  }
} else {
  console.log("Using default Prisma schema (SQLite)...");
  run("npx prisma generate");
}

run("npm run build");
