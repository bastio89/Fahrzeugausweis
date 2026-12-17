CREATE TABLE "offer_click" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text,
	"vehicle_id" uuid,
	"partner_id" text NOT NULL,
	"placement" text NOT NULL,
	"locale" text NOT NULL,
	"data_shared" boolean DEFAULT false NOT NULL,
	"shared_fields" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offer_conversion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"click_id" uuid,
	"partner_id" text NOT NULL,
	"external_id" text NOT NULL,
	"type" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"commission_chf" numeric(10, 2),
	"currency" text,
	"amount_original" numeric(10, 2),
	"occurred_at" timestamp with time zone NOT NULL,
	"raw" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offer_dismissal" (
	"vehicle_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"until" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offer_dismissal_vehicle_id_kind_pk" PRIMARY KEY("vehicle_id","kind")
);
--> statement-breakpoint
CREATE TABLE "offer_impression_daily" (
	"day" date NOT NULL,
	"partner_id" text NOT NULL,
	"placement" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "offer_impression_daily_day_partner_id_placement_pk" PRIMARY KEY("day","partner_id","placement")
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "offers_in_app" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "offers_email" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "offers_email_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "offers_email_asked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "offers_data_sharing" text DEFAULT 'ask' NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicle" ADD COLUMN "insurance_coverage" text;--> statement-breakpoint
ALTER TABLE "vehicle" ADD COLUMN "insurance_premium_chf" numeric(10, 2);--> statement-breakpoint
ALTER TABLE "offer_click" ADD CONSTRAINT "offer_click_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_click" ADD CONSTRAINT "offer_click_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_conversion" ADD CONSTRAINT "offer_conversion_click_id_offer_click_id_fk" FOREIGN KEY ("click_id") REFERENCES "public"."offer_click"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_dismissal" ADD CONSTRAINT "offer_dismissal_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offer_dismissal" ADD CONSTRAINT "offer_dismissal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "offer_click_user_id_index" ON "offer_click" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "offer_click_vehicle_id_index" ON "offer_click" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "offer_click_created_at_index" ON "offer_click" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "offer_conversion_partner_id_external_id_index" ON "offer_conversion" USING btree ("partner_id","external_id");--> statement-breakpoint
CREATE INDEX "offer_conversion_click_id_index" ON "offer_conversion" USING btree ("click_id");--> statement-breakpoint
CREATE INDEX "offer_conversion_occurred_at_index" ON "offer_conversion" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "offer_dismissal_user_id_index" ON "offer_dismissal" USING btree ("user_id");--> statement-breakpoint
-- Lead time of the automatic insurance notice reminder: 14 -> 30 days (docs/AFFILIATE.md 4.2).
-- Only reminders still on the old default are changed; lead times chosen by the user stay.
UPDATE "reminder" SET "lead_days" = 30, "updated_at" = now() WHERE "type" = 'insurance' AND "auto_managed" = true AND "lead_days" = 14;
