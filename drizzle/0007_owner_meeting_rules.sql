-- Owner meeting rules (docs/handoff/owner-meeting-rules, ADR 0003). Gap columns drop in 0008.
ALTER TABLE "service" DROP CONSTRAINT "service_gap_inside_duration";--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "needs_approval" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "calendar_starts_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "calendar_ends_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "calendar_moved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_block" ADD COLUMN "kind" text;--> statement-breakpoint
ALTER TABLE "service" ADD COLUMN "long_service" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "service" ADD COLUMN "opening_min" integer;--> statement-breakpoint
ALTER TABLE "stylist" ADD COLUMN "priority" integer;--> statement-breakpoint
ALTER TABLE "salon" DROP COLUMN "booking_approval";--> statement-breakpoint
-- A service with a gap becomes a long service; opening = gap start (kept inside 15..duration-15).
UPDATE "service" SET "long_service" = true,
  "opening_min" = LEAST(GREATEST("gap_start_min", 15), "duration_min" - 15)
  WHERE "gap_start_min" IS NOT NULL AND "duration_min" >= 30;--> statement-breakpoint
-- Rebuild blocks: one hard block, or hard opening + soft rest.
ALTER TABLE "booking_block" DROP CONSTRAINT "no_overlap";--> statement-breakpoint
DELETE FROM "booking_block";--> statement-breakpoint
INSERT INTO "booking_block" ("booking_id", "stylist_id", "during", "kind")
  SELECT b."id", b."stylist_id",
    tstzrange(b."starts_at", CASE WHEN sv."long_service" THEN LEAST(b."starts_at" + make_interval(mins => sv."opening_min"), b."ends_at") ELSE b."ends_at" END, '[)'),
    'hard'
  FROM "booking" b JOIN "service" sv ON sv."id" = b."service_id"
  WHERE b."status" <> 'cancelled';--> statement-breakpoint
INSERT INTO "booking_block" ("booking_id", "stylist_id", "during", "kind")
  SELECT b."id", b."stylist_id", tstzrange(b."starts_at" + make_interval(mins => sv."opening_min"), b."ends_at", '[)'), 'soft'
  FROM "booking" b JOIN "service" sv ON sv."id" = b."service_id"
  WHERE b."status" <> 'cancelled' AND sv."long_service"
    AND b."starts_at" + make_interval(mins => sv."opening_min") < b."ends_at";--> statement-breakpoint
ALTER TABLE "booking_block" ALTER COLUMN "kind" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "booking_block" ADD CONSTRAINT "booking_block_kind" CHECK ("booking_block"."kind" IN ('hard', 'soft'));--> statement-breakpoint
-- Only hard time is protected; soft time may overlap (with approval).
ALTER TABLE "booking_block"
  ADD CONSTRAINT "no_hard_overlap" EXCLUDE USING gist ("stylist_id" WITH =, "during" WITH &&) WHERE ("kind" = 'hard');--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_opening" CHECK ((NOT "service"."long_service" AND "service"."opening_min" IS NULL) OR (
        "service"."long_service" AND "service"."opening_min" IS NOT NULL AND "service"."opening_min" >= 15
        AND "service"."opening_min" <= "service"."duration_min" - 15));
