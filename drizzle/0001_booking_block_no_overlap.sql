-- Double-booking guard (data-model.md). Two blocks of one stylist may not overlap.
CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint
ALTER TABLE "booking_block"
  ADD CONSTRAINT "no_overlap" EXCLUDE USING gist ("stylist_id" WITH =, "during" WITH &&);--> statement-breakpoint
ALTER TABLE "booking_block"
  ADD CONSTRAINT "booking_block_not_empty" CHECK (NOT isempty("during") AND lower_inc("during") AND NOT upper_inc("during"));
