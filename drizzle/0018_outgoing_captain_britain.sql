CREATE TABLE "daily_challenge_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"challenge_id" uuid NOT NULL,
	"challenge_date" date NOT NULL,
	"user_id" uuid NOT NULL,
	"question_ids" integer[] NOT NULL,
	"answers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"score" integer DEFAULT 0 NOT NULL,
	"correct_answers" integer DEFAULT 0 NOT NULL,
	"best_streak" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_challenge_attempts_score_range" CHECK ("daily_challenge_attempts"."score" >= 0 and "daily_challenge_attempts"."score" <= 7000),
	CONSTRAINT "daily_challenge_attempts_correct_range" CHECK ("daily_challenge_attempts"."correct_answers" >= 0 and "daily_challenge_attempts"."correct_answers" <= 7)
);
--> statement-breakpoint
CREATE TABLE "daily_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"challenge_date" date NOT NULL,
	"theme" varchar(80) NOT NULL,
	"question_ids" integer[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_challenges_question_count" CHECK (cardinality("daily_challenges"."question_ids") = 7)
);
--> statement-breakpoint
ALTER TABLE "daily_challenge_attempts" ADD CONSTRAINT "daily_challenge_attempts_challenge_id_daily_challenges_id_fk" FOREIGN KEY ("challenge_id") REFERENCES "public"."daily_challenges"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_challenge_attempts" ADD CONSTRAINT "daily_challenge_attempts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "daily_challenge_attempts_user_date_unique" ON "daily_challenge_attempts" USING btree ("user_id","challenge_date");--> statement-breakpoint
CREATE INDEX "daily_challenge_attempts_date_score_idx" ON "daily_challenge_attempts" USING btree ("challenge_date","score");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_challenges_date_unique" ON "daily_challenges" USING btree ("challenge_date");