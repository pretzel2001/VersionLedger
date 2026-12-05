import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/lib/db/schema";

config({ path: ".env.local" });

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured in .env.local");
  }

  const pool = new Pool({ connectionString });
  const db = drizzle({ client: pool, schema });

  try {
    const email = "dev@versionledger.local";
    const [user] = await db
      .insert(schema.users)
      .values({
        email,
        displayName: "Local Developer",
        authProviderSubject: "local-dev-seed",
      })
      .onConflictDoUpdate({
        target: schema.users.email,
        set: { displayName: "Local Developer" },
      })
      .returning();

    const existingMembership = await db
      .select()
      .from(schema.workspaceMembers)
      .where(eq(schema.workspaceMembers.userId, user.id))
      .limit(1);

    let workspaceId = existingMembership[0]?.workspaceId;

    if (!workspaceId) {
      const [ws] = await db
        .insert(schema.workspaces)
        .values({
          name: "Default Workspace",
          ownerUserId: user.id,
        })
        .returning();

      await db.insert(schema.workspaceMembers).values({
        workspaceId: ws.id,
        userId: user.id,
        role: "owner",
      });

      workspaceId = ws.id;
    }

    console.log("Seed complete:", {
      userId: user.id,
      email: user.email,
      workspaceId,
    });
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
