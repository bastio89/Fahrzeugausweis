CREATE INDEX "cost_entry_user_id_index" ON "cost_entry" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "fuel_entry_user_id_index" ON "fuel_entry" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "odometer_entry_user_id_index" ON "odometer_entry" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "push_subscription_user_id_index" ON "push_subscription" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "scan_job_vehicle_id_index" ON "scan_job" USING btree ("vehicle_id");