ALTER TABLE "subjects" ADD COLUMN "short_code" text;--> statement-breakpoint
-- Matières existantes : 3 lettres du nom + un numéro unique (ex. MAT101)
UPDATE "subjects" s SET "short_code" = x.code FROM (
  SELECT "id",
    rpad(left(upper(regexp_replace(translate("name", 'àâäáãçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ', 'aaaaaceeeeiiiinooooouuuuyyAAAAACEEEEIIIINOOOOOUUUUY'), '[^A-Za-z]', '', 'g')), 3), 3, 'X')
      || (100 + row_number() OVER (ORDER BY "created_at", "id"))::text AS code
  FROM "subjects"
) x WHERE x."id" = s."id";--> statement-breakpoint
ALTER TABLE "subjects" ALTER COLUMN "short_code" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_short_code_unique" UNIQUE("short_code");
