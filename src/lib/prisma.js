import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = globalThis;

function getPoolConfig() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return { connectionString };

  const url = new URL(connectionString);
  const sslMode = url.searchParams.get("sslmode");
  url.searchParams.delete("sslmode");
  const usesSsl = sslMode && sslMode !== "disable";

  return {
    connectionString: url.toString(),
    ...(usesSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

const pool = new Pool(getPoolConfig());
const adapter = new PrismaPg(pool);

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
