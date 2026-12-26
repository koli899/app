ALTER TABLE "questions" ALTER COLUMN "category" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "questions" ALTER COLUMN "category" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ALTER COLUMN "difficulty" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "hints" text;--> statement-breakpoint
DROP TYPE "public"."question_category";