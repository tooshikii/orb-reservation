CREATE TABLE "manage_miss" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ip_key" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE INDEX "manage_miss_ip_at_idx" ON "manage_miss" USING btree ("ip_key","at");