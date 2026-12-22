import { sql } from "drizzle-orm";
import { db } from "@/db";

// Health check for kamal-proxy and Docker: the app answers and reaches the database.
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ status: "ok" });
  } catch {
    return Response.json({ status: "database unavailable" }, { status: 503 });
  }
}
