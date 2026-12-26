CREATE TABLE "email_templates" (
	"key" varchar(16) PRIMARY KEY NOT NULL,
	"html" text NOT NULL,
	"css" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
