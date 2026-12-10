import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const pgFromDatabaseUrl =
  process.env.DATABASE_URL?.startsWith("postgresql://") ||
  process.env.DATABASE_URL?.startsWith("postgres://")
    ? process.env.DATABASE_URL
    : undefined;

const pgFromNetlify =
  process.env.NETLIFY_DB_URL?.startsWith("postgresql://") ||
  process.env.NETLIFY_DB_URL?.startsWith("postgres://")
    ? process.env.NETLIFY_DB_URL
    : undefined;

const databaseUrl =
  pgFromNetlify || pgFromDatabaseUrl || process.env.DATABASE_URL;

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
