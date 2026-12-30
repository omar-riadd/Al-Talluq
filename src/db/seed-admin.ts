import crypto from "node:crypto";
import { and, eq, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { hashPassword } from "better-auth/crypto";
import { account, session, user, verification } from "./schema/auth.ts";

async function seedAdmin() {
  const databaseUrl = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const name = process.env.SEED_ADMIN_NAME?.trim() || "System Administrator";

  if (!databaseUrl) {
    console.error("Missing required env var: DATABASE_URL or DATABASE_URL_DIRECT.");
    process.exitCode = 1;
    return;
  }

  if (!email || !password) {
    console.error("Missing required env vars: SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD.");
    process.exitCode = 1;
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("SEED_ADMIN_EMAIL must be a valid email address.");
    process.exitCode = 1;
    return;
  }

  if (password.length < 12) {
    console.error("SEED_ADMIN_PASSWORD must be at least 12 characters long.");
    process.exitCode = 1;
    return;
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);

  try {
    const existing = await db.select().from(user).where(eq(user.email, email)).limit(1);
    const existingUser = existing[0];

    if (existingUser) {
      await db
        .update(user)
        .set({
          role: "admin",
          isActive: true,
          emailVerified: true,
          updatedAt: new Date(),
        })
        .where(eq(user.id, existingUser.id));

      if (process.env.SEED_ADMIN_RESET_PASSWORD === "true") {
        const passwordHash = await hashPassword(password);
        await db
          .update(account)
          .set({ password: passwordHash, updatedAt: new Date() })
          .where(and(eq(account.userId, existingUser.id), eq(account.providerId, "credential")));
        // An emergency reset must also end stolen sessions and forget remembered devices.
        await db.delete(session).where(eq(session.userId, existingUser.id));
        await db
          .delete(verification)
          .where(
            and(
              eq(verification.value, existingUser.id),
              like(verification.identifier, "trust-device-%"),
            ),
          );
        console.log(`Updated existing admin user (${email}) and reset password.`);
      } else {
        console.log(`Admin user (${email}) already exists; ensured role=admin and is_active=true.`);
      }
      return;
    }

    const userId = crypto.randomUUID();
    const accountId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await db.transaction(async (tx) => {
      await tx.insert(user).values({
        id: userId,
        name,
        email,
        emailVerified: true,
        role: "admin",
        isActive: true,
        twoFactorEnabled: false,
      });

      await tx.insert(account).values({
        id: accountId,
        userId,
        accountId: userId,
        providerId: "credential",
        password: passwordHash,
      });
    });

    console.log(`Bootstrapped initial admin account (${email}). Enable TOTP 2FA on first login.`);
  } finally {
    await pool.end();
  }
}

seedAdmin().catch((err) => {
  console.error("Failed to bootstrap admin account:", err);
  process.exitCode = 1;
});
