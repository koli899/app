CREATE TABLE "user_question_stats" (
	"user_id" uuid NOT NULL,
	"questions_attempted" integer[] DEFAULT '{}' NOT NULL,
	"correct_answers" integer[] DEFAULT '{}' NOT NULL,
	"current_match_score" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_question_stats_pk" PRIMARY KEY("user_id")
);
--> statement-breakpoint
ALTER TABLE "user_question_stats" ADD CONSTRAINT "user_question_stats_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "current_match_score";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "answered_questions";