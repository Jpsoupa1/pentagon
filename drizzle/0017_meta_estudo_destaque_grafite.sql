SET LOCAL lock_timeout = '5s';--> statement-breakpoint
ALTER TABLE "settings" DROP CONSTRAINT "settings_cor_destaque";--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "meta_estudo_min" smallint DEFAULT 120 NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_meta_estudo_min" CHECK ("settings"."meta_estudo_min" BETWEEN 15 AND 600);--> statement-breakpoint
UPDATE "settings" SET "cor_destaque" = 'azul' WHERE "cor_destaque" = 'roxo';--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_cor_destaque" CHECK ("settings"."cor_destaque" IN ('azul', 'verde', 'laranja', 'grafite'));