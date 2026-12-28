import fs from "node:fs";
import { defineConfig } from "drizzle-kit";

if (fs.existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
} else if (fs.existsSync(".env")) {
  process.loadEnvFile(".env");
}

const migrationUrl = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
if (!migrationUrl) {
  throw new Error("DATABASE_URL_DIRECT or DATABASE_URL must be set for Drizzle Kit.");
}

export default defineConfig({
  out: "./drizzle",
  schema: "./src/db/schema/index.ts",
  dialect: "postgresql",
  dbCredentials: {
    url: migrationUrl,
  },
  strict: true,
  verbose: true,
});
