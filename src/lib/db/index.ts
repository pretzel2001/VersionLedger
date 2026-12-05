import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

// Reuse the connection pool during Next.js development.
const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
};

const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.pgPool = pool;
}

export const db = drizzle({ client: pool, schema });

export async function checkDatabaseConnection(): Promise<{
  connected: boolean;
  database: string;
  tableCount: number;
}> {
  const result = await pool.query<{ db: string; table_count: string }>(
    `SELECT current_database() AS db,
            (SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public') AS table_count`
  );
  const row = result.rows[0];
  return {
    connected: true,
    database: row?.db ?? "unknown",
    tableCount: Number(row?.table_count ?? 0),
  };
}

export { pool, schema };
