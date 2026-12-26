ALTER TABLE "user_stats" ADD COLUMN "current_match_score" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "user_question_stats" DROP COLUMN "current_match_score";