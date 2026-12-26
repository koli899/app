CREATE TYPE "public"."question_category" AS ENUM('science', 'geography', 'history', 'sports', 'technology', 'business', 'general_knowledge');--> statement-breakpoint
CREATE TYPE "public"."question_difficulty" AS ENUM('easy', 'medium', 'hard');--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "question" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "category" "question_category" NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "difficulty" "question_difficulty" NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "explanation" text;