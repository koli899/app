CREATE TABLE "mail_broadcast_log" (
	"broadcast_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" varchar(12) NOT NULL,
	"error" varchar(300),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mail_broadcast_log_pk" PRIMARY KEY("broadcast_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "mail_broadcasts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject" varchar(140) NOT NULL,
	"headline" varchar(90) NOT NULL,
	"message" varchar(400) DEFAULT '' NOT NULL,
	"cta_label" varchar(40) NOT NULL,
	"app_url" varchar(300) NOT NULL,
	"include_theme" boolean DEFAULT false NOT NULL,
	"status" varchar(12) DEFAULT 'sending' NOT NULL,
	"sent_count" integer DEFAULT 0 NOT NULL,
	"failed_count" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "mail_broadcast_log" ADD CONSTRAINT "mail_broadcast_log_broadcast_id_mail_broadcasts_id_fk" FOREIGN KEY ("broadcast_id") REFERENCES "public"."mail_broadcasts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mail_broadcast_log" ADD CONSTRAINT "mail_broadcast_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mail_broadcast_log_status_idx" ON "mail_broadcast_log" USING btree ("broadcast_id","status");