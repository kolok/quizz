import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type DB = NodePgDatabase<typeof schema>;

const globalForDb = globalThis as unknown as { __quizzPool?: Pool; __quizzDb?: DB };

function createDb(): DB {
  const pool =
    globalForDb.__quizzPool ??
    new Pool({
      connectionString: process.env.DATABASE_URL ?? "postgres://quizz:quizz@localhost:5432/quizz",
      max: 10,
    });
  globalForDb.__quizzPool = pool;
  return drizzle(pool, { schema });
}

export const db: DB = globalForDb.__quizzDb ?? (globalForDb.__quizzDb = createDb());
export { schema };
