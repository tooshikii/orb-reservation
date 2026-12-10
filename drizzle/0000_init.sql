CREATE TYPE "public"."accent" AS ENUM('ice', 'acid', 'bubble', 'tangerine', 'lilac', 'mint');--> statement-breakpoint
CREATE TYPE "public"."booking_source" AS ENUM('online', 'stylist');--> statement-breakpoint
CREATE TYPE "public"."booking_status" AS ENUM('pending', 'confirmed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."calendar_status" AS ENUM('connected', 'needs_reconnect', 'none');--> statement-breakpoint
CREATE TYPE "public"."cancel_reason" AS ENUM('client', 'stylist', 'declined', 'expired');--> statement-breakpoint
CREATE TYPE "public"."gcal_sync" AS ENUM('ok', 'pending', 'failed');--> statement-breakpoint
CREATE TYPE "public"."stylist_status" AS ENUM('draft', 'live');--> statement-breakpoint
CREATE TYPE "public"."time_off_kind" AS ENUM('off', 'extra');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('stylist', 'admin');--> statement-breakpoint
CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "booking" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stylist_id" uuid NOT NULL,
	"service_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"service_name" text NOT NULL,
	"price_cents" integer NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"status" "booking_status" NOT NULL,
	"cancel_reason" "cancel_reason",
	"source" "booking_source" NOT NULL,
	"reminder" boolean DEFAULT false NOT NULL,
	"reminder_sent_at" timestamp with time zone,
	"note" text,
	"manage_token" text NOT NULL,
	"pending_expires_at" timestamp with time zone,
	"gcal_event_id" text,
	"gcal_sync" "gcal_sync" DEFAULT 'pending' NOT NULL,
	"privacy_notice_version" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "booking_order" CHECK ("booking"."ends_at" > "booking"."starts_at"),
	CONSTRAINT "booking_note_length" CHECK (char_length("booking"."note") <= 500),
	CONSTRAINT "booking_cancel_reason" CHECK (("booking"."status" = 'cancelled') = ("booking"."cancel_reason" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "booking_block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"stylist_id" uuid NOT NULL,
	"during" "tstzrange" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "client" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"instagram_handle" text,
	"last_booking_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "client_contact" CHECK ("client"."email" IS NOT NULL OR "client"."instagram_handle" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "salon" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"directions" text DEFAULT '' NOT NULL,
	"closed_dates" date[] DEFAULT '{}' NOT NULL,
	"booking_approval" boolean DEFAULT false NOT NULL,
	CONSTRAINT "salon_single_row" CHECK ("salon"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "service" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stylist_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price_cents" integer NOT NULL,
	"price_from" boolean DEFAULT false NOT NULL,
	"duration_min" integer NOT NULL,
	"gap_start_min" integer,
	"gap_length_min" integer,
	"hidden" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "service_duration_positive" CHECK ("service"."duration_min" > 0),
	CONSTRAINT "service_price_non_negative" CHECK ("service"."price_cents" >= 0),
	CONSTRAINT "service_gap_inside_duration" CHECK (("service"."gap_start_min" IS NULL AND "service"."gap_length_min" IS NULL) OR (
        "service"."gap_start_min" > 0 AND "service"."gap_length_min" > 0
        AND "service"."gap_start_min" + "service"."gap_length_min" < "service"."duration_min"))
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "stylist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"display_name" text NOT NULL,
	"instagram_handle" text,
	"photo_url" text,
	"accent" "accent" DEFAULT 'ice' NOT NULL,
	"status" "stylist_status" DEFAULT 'draft' NOT NULL,
	"google_calendar_id" text,
	"google_refresh_token" text,
	"calendar_status" "calendar_status" DEFAULT 'none' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stylist_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "stylist_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "time_off" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stylist_id" uuid NOT NULL,
	"kind" time_off_kind NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "time_off_order" CHECK ("time_off"."ends_at" > "time_off"."starts_at")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'stylist' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "working_hours" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"stylist_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"every_other_week" boolean DEFAULT false NOT NULL,
	"anchor_date" date,
	CONSTRAINT "working_hours_weekday" CHECK ("working_hours"."weekday" BETWEEN 1 AND 7),
	CONSTRAINT "working_hours_order" CHECK ("working_hours"."end_time" > "working_hours"."start_time"),
	CONSTRAINT "working_hours_anchor" CHECK (NOT "working_hours"."every_other_week" OR "working_hours"."anchor_date" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_stylist_id_stylist_id_fk" FOREIGN KEY ("stylist_id") REFERENCES "public"."stylist"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_service_id_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."service"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_client_id_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."client"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_block" ADD CONSTRAINT "booking_block_booking_id_booking_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."booking"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_block" ADD CONSTRAINT "booking_block_stylist_id_stylist_id_fk" FOREIGN KEY ("stylist_id") REFERENCES "public"."stylist"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service" ADD CONSTRAINT "service_stylist_id_stylist_id_fk" FOREIGN KEY ("stylist_id") REFERENCES "public"."stylist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stylist" ADD CONSTRAINT "stylist_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "time_off" ADD CONSTRAINT "time_off_stylist_id_stylist_id_fk" FOREIGN KEY ("stylist_id") REFERENCES "public"."stylist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "working_hours" ADD CONSTRAINT "working_hours_stylist_id_stylist_id_fk" FOREIGN KEY ("stylist_id") REFERENCES "public"."stylist"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_manage_token_idx" ON "booking" USING btree ("manage_token");--> statement-breakpoint
CREATE INDEX "booking_stylist_start_idx" ON "booking" USING btree ("stylist_id","starts_at");--> statement-breakpoint
CREATE INDEX "booking_reminder_idx" ON "booking" USING btree ("starts_at") WHERE "booking"."reminder" AND "booking"."reminder_sent_at" IS NULL AND "booking"."status" = 'confirmed';--> statement-breakpoint
CREATE INDEX "booking_block_booking_idx" ON "booking_block" USING btree ("booking_id");--> statement-breakpoint
CREATE INDEX "client_email_idx" ON "client" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "client_handle_idx" ON "client" USING btree (lower("instagram_handle"));--> statement-breakpoint
CREATE INDEX "service_stylist_idx" ON "service" USING btree ("stylist_id","sort_order");--> statement-breakpoint
CREATE INDEX "time_off_stylist_idx" ON "time_off" USING btree ("stylist_id","starts_at");--> statement-breakpoint
CREATE INDEX "working_hours_stylist_idx" ON "working_hours" USING btree ("stylist_id");