CREATE TABLE "service_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"date" date NOT NULL,
	"odometer_km" integer,
	"workshop" text,
	"work" text,
	"cost_entry_id" uuid,
	"tire_set_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tire_set" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"season" text NOT NULL,
	"label" text,
	"size" text,
	"dot" text,
	"tread_mm" numeric(3, 1),
	"tread_measured_at" date,
	"storage" text,
	"mounted" boolean DEFAULT false NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "service_entry" ADD CONSTRAINT "service_entry_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_entry" ADD CONSTRAINT "service_entry_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_entry" ADD CONSTRAINT "service_entry_cost_entry_id_cost_entry_id_fk" FOREIGN KEY ("cost_entry_id") REFERENCES "public"."cost_entry"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_entry" ADD CONSTRAINT "service_entry_tire_set_id_tire_set_id_fk" FOREIGN KEY ("tire_set_id") REFERENCES "public"."tire_set"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tire_set" ADD CONSTRAINT "tire_set_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tire_set" ADD CONSTRAINT "tire_set_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "service_entry_vehicle_id_index" ON "service_entry" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "service_entry_user_id_index" ON "service_entry" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "service_entry_cost_entry_id_index" ON "service_entry" USING btree ("cost_entry_id");--> statement-breakpoint
CREATE INDEX "tire_set_vehicle_id_index" ON "tire_set" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "tire_set_user_id_index" ON "tire_set" USING btree ("user_id");