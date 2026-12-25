ALTER TABLE "questions" ADD COLUMN "correct_answer" text NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN "incorrect_answers" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_incorrect_answers_count" CHECK (cardinality("questions"."incorrect_answers") = 3);