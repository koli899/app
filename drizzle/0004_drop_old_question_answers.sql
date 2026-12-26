ALTER TABLE "users" ADD COLUMN "avatar" varchar(255);--> statement-breakpoint
ALTER TABLE "questions" DROP COLUMN "option_a";--> statement-breakpoint
ALTER TABLE "questions" DROP COLUMN "option_b";--> statement-breakpoint
ALTER TABLE "questions" DROP COLUMN "option_c";--> statement-breakpoint
ALTER TABLE "questions" DROP COLUMN "option_d";--> statement-breakpoint
ALTER TABLE "questions" DROP COLUMN "correct_answer";--> statement-breakpoint
DROP TYPE "public"."answer_option";