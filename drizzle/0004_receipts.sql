ALTER TABLE "cost_entry" ADD COLUMN "document_id" uuid;--> statement-breakpoint
ALTER TABLE "fuel_entry" ADD COLUMN "document_id" uuid;--> statement-breakpoint
ALTER TABLE "scan_job" ADD COLUMN "kind" text DEFAULT 'registration' NOT NULL;--> statement-breakpoint
ALTER TABLE "cost_entry" ADD CONSTRAINT "cost_entry_document_id_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."document"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fuel_entry" ADD CONSTRAINT "fuel_entry_document_id_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."document"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cost_entry_document_id_index" ON "cost_entry" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX "fuel_entry_document_id_index" ON "fuel_entry" USING btree ("document_id");