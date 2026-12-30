import { eq } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins/two-factor";
import { db } from "@/db";
import * as authSchema from "@/db/schema/auth";

/** Same rule as the admin forms, so the raw `/api/auth/change-password` endpoint cannot bypass it. */
export const MIN_STAFF_PASSWORD_LENGTH = 12;

export const auth = betterAuth({
  appName: "Al-Ta'lluq Golden Admin",
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: authSchema.user,
      session: authSchema.session,
      account: authSchema.account,
      verification: authSchema.verification,
      twoFactor: authSchema.twoFactor,
      rateLimit: authSchema.rateLimit,
    },
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: MIN_STAFF_PASSWORD_LENGTH,
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "editor",
        input: false,
      },
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh every 24 hours
  },
  databaseHooks: {
    session: {
      create: {
        before: async (sessionData) => {
          const rows = await db
            .select({ isActive: authSchema.user.isActive })
            .from(authSchema.user)
            .where(eq(authSchema.user.id, sessionData.userId))
            .limit(1);

          if (!rows[0] || !rows[0].isActive) {
            return false;
          }
          return { data: sessionData };
        },
      },
    },
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ["cf-connecting-ip"],
    },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    modelName: "rateLimit",
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": {
        window: 60 * 15,
        max: 10,
      },
      "/two-factor/verify-totp": {
        window: 60 * 15,
        max: 5,
      },
      "/two-factor/verify-backup-code": {
        window: 60 * 15,
        max: 5,
      },
      "/two-factor/*": {
        window: 60 * 15,
        max: 10,
      },
    },
  },
  plugins: [
    twoFactor({
      issuer: "Al-Ta'lluq Golden",
      backupCodeOptions: {
        storeBackupCodes: "encrypted",
      },
    }),
    nextCookies(),
  ],
});

export type AuthInstance = typeof auth;
