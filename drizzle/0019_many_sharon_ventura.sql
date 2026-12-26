CREATE TABLE "daily_email_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"send_date" date NOT NULL,
	"status" varchar(12) NOT NULL,
	"error" varchar(300),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_email_settings" (
	"key" varchar(16) PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"send_hour" integer DEFAULT 8 NOT NULL,
	"send_minute" integer DEFAULT 0 NOT NULL,
	"subject" varchar(140) NOT NULL,
	"headline" varchar(90) NOT NULL,
	"message" varchar(400) DEFAULT '' NOT NULL,
	"cta_label" varchar(40) NOT NULL,
	"app_url" varchar(300) NOT NULL,
	"blocks" jsonb NOT NULL,
	"last_sent_on" date,
	"last_sent_at" timestamp with time zone,
	"last_sent_count" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_email_settings_hour" CHECK ("daily_email_settings"."send_hour" >= 0 and "daily_email_settings"."send_hour" <= 23),
	CONSTRAINT "daily_email_settings_minute" CHECK ("daily_email_settings"."send_minute" >= 0 and "daily_email_settings"."send_minute" <= 59)
);
--> statement-breakpoint
CREATE TABLE "user_day_stats" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"highest_score" integer DEFAULT 0 NOT NULL,
	"games_played" integer DEFAULT 0 NOT NULL,
	"correct_answers" integer DEFAULT 0 NOT NULL,
	"questions_answered" integer DEFAULT 0 NOT NULL,
	"best_streak" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_day_stats_pk" PRIMARY KEY("user_id","day")
);
--> statement-breakpoint
ALTER TABLE "daily_email_log" ADD CONSTRAINT "daily_email_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_day_stats" ADD CONSTRAINT "user_day_stats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "daily_email_log_user_date_unique" ON "daily_email_log" USING btree ("user_id","send_date");--> statement-breakpoint
CREATE INDEX "daily_email_log_date_idx" ON "daily_email_log" USING btree ("send_date","status");--> statement-breakpoint
CREATE INDEX "user_day_stats_day_idx" ON "user_day_stats" USING btree ("day");