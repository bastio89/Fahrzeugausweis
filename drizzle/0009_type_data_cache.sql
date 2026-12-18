CREATE TABLE "type_data_cache" (
	"number" text PRIMARY KEY NOT NULL,
	"entries" jsonb,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
