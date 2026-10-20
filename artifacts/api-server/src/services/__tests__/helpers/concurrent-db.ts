import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import * as schema from "@workspace/db/schema";

// Never use public tables or change DATABASE_URL. Every connection, including
// transactions on other pool clients, is pinned to this disposable schema.
export const schemaName = `directive_race_${randomUUID().replaceAll("-", "")}`;
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  application_name: schemaName,
  options: `-c search_path=${schemaName} -c statement_timeout=15000`,
  connectionTimeoutMillis: 5000,
});
export const testDb = drizzle(pool, { schema });

export async function createTestSchema() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Daily plan integration tests require a development DATABASE_URL");
  }
  await pool.query(`CREATE SCHEMA "${schemaName}"`);
  // Generate from the production table definitions, including partial unique
  // indexes. Hand-written copies could miss exactly the constraint under test.
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  );
  for (const statement of statements) {
    await pool.query(statement.replaceAll('"public".', `"${schemaName}".`));
  }
}

export async function destroyTestSchema() {
  try {
    await pool.query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
  } finally {
    await pool.end();
  }
}

export async function holdWrites(table: "directives" | "missions" | "profile") {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // SHARE permits the initial SELECTs but holds all subsequent writes at the
    // same point. For completions, lock the profile rows instead, allowing every
    // transaction to read the still-incomplete mission before claiming rewards.
    if (table === "profile") {
      await client.query('SELECT id FROM "profile" FOR UPDATE');
    } else {
      await client.query(`LOCK TABLE "${table}" IN SHARE MODE`);
    }
  } catch (error) {
    await client.query("ROLLBACK");
    client.release();
    throw error;
  }
  let released = false;
  return async () => {
    if (released) return;
    released = true;
    try {
      await client.query("ROLLBACK");
    } finally {
      client.release();
    }
  };
}

export async function waitForBlockedQueries(queryPattern: string, count: number) {
  const deadline = performance.now() + 10_000;
  let observed = 0;
  while (performance.now() < deadline) {
    const result = await pool.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM pg_stat_activity
       WHERE application_name = $1 AND wait_event_type = 'Lock'
         AND query LIKE $2`,
      [schemaName, queryPattern],
    );
    observed = result.rows[0].count;
    if (observed === count) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`Expected ${count} blocked ${queryPattern} queries, observed ${observed}`);
}
