CREATE TABLE "deleted_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" varchar(20),
	"email" varchar(254) NOT NULL,
	"deletion_count" integer DEFAULT 1 NOT NULL,
	"first_deleted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_deleted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "deleted_accounts_email_lower_unique" ON "deleted_accounts" USING btree (lower("email"));