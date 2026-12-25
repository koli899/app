CREATE TABLE "badges" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"name" varchar(60) NOT NULL,
	"description" varchar(160) NOT NULL,
	"emoji" varchar(16) NOT NULL,
	"metric" varchar(32) NOT NULL,
	"threshold" integer NOT NULL,
	"min_games" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "badges_metric_valid" CHECK ("badges"."metric" in ('games_played','highest_score','best_streak','perfect_sevens','accuracy')),
	CONSTRAINT "badges_threshold_valid" CHECK ("badges"."threshold" >= 0),
	CONSTRAINT "badges_min_games_valid" CHECK ("badges"."min_games" >= 0),
	CONSTRAINT "badges_accuracy_range" CHECK ("badges"."metric" <> 'accuracy' or "badges"."threshold" <= 100)
);
--> statement-breakpoint
-- Seed the badges that shipped before badges became admin-managed.
INSERT INTO "badges" ("id","name","description","emoji","metric","threshold","min_games") VALUES
 ('first','First blitz','Finish your first game','⚡','games_played',1,0),
 ('p7','Perfect 7','Answer all 7 correctly','🏆','perfect_sevens',1,0),
 ('streak','Hot streak','Get 5 correct in a row','🔥','best_streak',5,0),
 ('shot','Sharpshooter','Score 5,000 or more','🎯','highest_score',5000,0),
 ('reg','Regular','Play 10 games','🎒','games_played',10,0),
 ('sage','Know-it-all','80% accuracy over 3+ games','🧠','accuracy',80,3);
--> statement-breakpoint
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_badge_id_badges_id_fk" FOREIGN KEY ("badge_id") REFERENCES "public"."badges"("id") ON DELETE cascade ON UPDATE no action;