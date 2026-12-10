ALTER TABLE "booking" ADD COLUMN "cancel_note" text;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_cancel_note_length" CHECK (char_length("booking"."cancel_note") <= 500);