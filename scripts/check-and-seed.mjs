import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const dbUrl = process.env.DATABASE_URL || process.env.NETLIFY_DB_URL || "";

async function main() {
  const prisma = new PrismaClient({
    ...(dbUrl ? { datasources: { db: { url: dbUrl } } } : {}),
  });

  try {
    const count = await prisma.category.count();
    console.log("Existing categories in PostgreSQL:", count);
    if (count === 0) {
      console.log("Empty PostgreSQL database detected — seeding initial catalog & admin...");
      execSync("npx tsx prisma/seed.ts", {
        stdio: "inherit",
        env: { ...process.env, DATABASE_URL: dbUrl },
      });
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("PostgreSQL check/seed failed:", err);
  process.exit(1);
});
