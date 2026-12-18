ALTER TABLE "vehicle" ADD COLUMN "leasing_start_date" date;--> statement-breakpoint
ALTER TABLE "vehicle" ADD COLUMN "leasing_km_per_year" integer;--> statement-breakpoint
ALTER TABLE "vehicle" ADD COLUMN "leasing_start_km" integer;--> statement-breakpoint
ALTER TABLE "vehicle" ADD COLUMN "leasing_excess_chf_per_km" numeric(6, 3);