-- Rebrand the seeded badges from the old "blitz" wording to BrainRot.
UPDATE "badges" SET "name" = 'First rot', "description" = 'Finish your first rot' WHERE "id" = 'first';--> statement-breakpoint
UPDATE "badges" SET "name" = 'Rot regular' WHERE "id" = 'reg';--> statement-breakpoint
UPDATE "badges" SET "name" = 'Brainiac' WHERE "id" = 'sage';
