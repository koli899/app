CREATE TYPE "public"."answer_option" AS ENUM('a', 'b', 'c', 'd');--> statement-breakpoint
CREATE TABLE "questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"option_a" text NOT NULL,
	"option_b" text NOT NULL,
	"option_c" text NOT NULL,
	"option_d" text NOT NULL,
	"correct_answer" "answer_option" NOT NULL,
	"description" text
);
