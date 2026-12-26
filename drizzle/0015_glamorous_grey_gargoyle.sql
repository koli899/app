CREATE TABLE "user_candles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"candles" integer DEFAULT 3 NOT NULL,
	"refill_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_candles_range_check" CHECK ("user_candles"."candles" >= 0 and "user_candles"."candles" <= 3)
);
--> statement-breakpoint
ALTER TABLE "user_question_stats" ADD COLUMN "match_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user_candles" ADD CONSTRAINT "user_candles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "user_candles_refill_at_idx" ON "user_candles" USING btree ("refill_at");