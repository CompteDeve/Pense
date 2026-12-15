CREATE TABLE "chapters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"subject_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN "chapter_id" uuid;--> statement-breakpoint
-- Les cours déjà déposés vont dans un premier chapitre « Chapitre 1 » de leur matière
INSERT INTO "chapters" ("subject_id", "title", "position")
SELECT DISTINCT "subject_id", 'Chapitre 1', 1 FROM "resources";--> statement-breakpoint
UPDATE "resources" r SET "chapter_id" = c."id" FROM "chapters" c WHERE c."subject_id" = r."subject_id";--> statement-breakpoint
ALTER TABLE "resources" ALTER COLUMN "chapter_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "chapters_subject_idx" ON "chapters" USING btree ("subject_id","position");--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_chapter_id_chapters_id_fk" FOREIGN KEY ("chapter_id") REFERENCES "public"."chapters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "resources_chapter_idx" ON "resources" USING btree ("chapter_id");