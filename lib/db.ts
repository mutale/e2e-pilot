import { PrismaClient } from "./generated/prisma/client";
import path from "node:path";

function createPrismaClient() {
  const dbUrl = process.env.DATABASE_URL;

  if (dbUrl && dbUrl.startsWith("postgresql://")) {
    // PostgreSQL mode — requires regenerating Prisma with provider = "postgresql"
    // and installing @prisma/adapter-pg. For now, fall through to SQLite.
  }

  // SQLite mode (default for development)
  // Dynamic import to avoid bundling better-sqlite3 in production
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { PrismaBetterSqlite3 } = require("@prisma/adapter-better-sqlite3");
  const dbPath = path.join(process.cwd(), "dev.db");
  const adapter = new PrismaBetterSqlite3({ url: `file:${dbPath}` });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
