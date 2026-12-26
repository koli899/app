CREATE TABLE "candle_settings" (
	"key" varchar(16) PRIMARY KEY NOT NULL,
	"max_candles" integer DEFAULT 3 NOT NULL,
	"refill_seconds" integer DEFAULT 900 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_candles" DROP CONSTRAINT "user_candles_range_check";--> statement-breakpoint
ALTER TABLE "user_candles" ADD COLUMN "max_candles" integer;--> statement-breakpoint
ALTER TABLE "user_candles" ADD COLUMN "refill_seconds" integer;--> statement-breakpoint
ALTER TABLE "user_candles" ADD CONSTRAINT "user_candles_range_check" CHECK ("user_candles"."candles" >= 0);