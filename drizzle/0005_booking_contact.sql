CREATE TYPE "public"."booking_contact" AS ENUM('instagram', 'email');--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "contact" "booking_contact";--> statement-breakpoint
-- Existing rows: email only when the client gave no handle (the safe guess: no unasked emails).
UPDATE "booking" SET "contact" = CASE WHEN c."instagram_handle" IS NULL THEN 'email'::booking_contact ELSE 'instagram'::booking_contact END FROM "client" c WHERE c."id" = "booking"."client_id";--> statement-breakpoint
ALTER TABLE "booking" ALTER COLUMN "contact" SET NOT NULL;
