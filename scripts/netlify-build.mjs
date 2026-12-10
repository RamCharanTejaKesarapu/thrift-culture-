import { execSync } from "node:child_process";

const pgUrl =
  (process.env.NETLIFY_DB_URL?.startsWith("postgres")
    ? process.env.NETLIFY_DB_URL
    : "") ||
  (process.env.DATABASE_URL?.startsWith("postgres")
    ? process.env.DATABASE_URL
    : "");

function run(cmd, extraEnv = {}) {
  console.log(`> ${cmd}`);
  execSync(cmd, {
    stdio: "inherit",
    env: { ...process.env, ...extraEnv },
  });
}

if (pgUrl) {
  console.log("PostgreSQL URL detected — generating PostgreSQL Prisma Client...");
  run("npx prisma generate --schema=prisma/schema.postgresql.prisma", {
    DATABASE_URL: pgUrl,
  });
} else {
  console.log("Using default Prisma schema (SQLite)...");
  run("npx prisma generate");
}

run("npm run build");
