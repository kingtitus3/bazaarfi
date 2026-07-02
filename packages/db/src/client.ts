import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString =
  process.env.DATABASE_URL ?? "postgres://bazaarfi:bazaarfi@localhost:5434/bazaarfi";

declare global {
  // eslint-disable-next-line no-var
  var __bazaarfiSql: ReturnType<typeof postgres> | undefined;
}

// Reuse the connection pool across HMR reloads in dev.
const sql =
  globalThis.__bazaarfiSql ?? postgres(connectionString, { max: 10, prepare: false });
if (process.env.NODE_ENV !== "production") globalThis.__bazaarfiSql = sql;

export const db = drizzle(sql, { schema });
export { schema };
