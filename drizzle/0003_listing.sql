CREATE TABLE "vehicle_listing" (
	"vehicle_id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"asking_price_chf" integer,
	"description" text,
	"contact_name" text,
	"contact_phone" text,
	"contact_email" text,
	"show_photo" boolean DEFAULT true NOT NULL,
	"show_plate" boolean DEFAULT false NOT NULL,
	"show_identifiers" boolean DEFAULT false NOT NULL,
	"show_history" boolean DEFAULT true NOT NULL,
	"show_odometer" boolean DEFAULT true NOT NULL,
	"show_consumption" boolean DEFAULT true NOT NULL,
	"show_costs" boolean DEFAULT false NOT NULL,
	"share_token" text,
	"share_created_at" timestamp with time zone,
	"share_views" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_listing_shareToken_unique" UNIQUE("share_token")
);
--> statement-breakpoint
ALTER TABLE "contact_message" ADD COLUMN "user_id" text;--> statement-breakpoint
ALTER TABLE "contact_message" ADD COLUMN "plan" text;--> statement-breakpoint
ALTER TABLE "contact_message" ADD COLUMN "priority" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "vehicle_listing" ADD CONSTRAINT "vehicle_listing_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_listing" ADD CONSTRAINT "vehicle_listing_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vehicle_listing_user_id_index" ON "vehicle_listing" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "contact_message" ADD CONSTRAINT "contact_message_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;