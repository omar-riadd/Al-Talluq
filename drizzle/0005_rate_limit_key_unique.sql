-- Login counters only (no user data). Duplicate keys must go before the constraint can exist.
DELETE FROM "rate_limit";--> statement-breakpoint
ALTER TABLE "rate_limit" ADD CONSTRAINT "rate_limit_key_unique" UNIQUE("key");
