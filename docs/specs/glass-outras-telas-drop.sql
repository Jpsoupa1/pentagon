-- Segundo PR do Pentagon Glass nas outras telas: tira de vez "settings"."movimento_fundo".
-- Só abrir depois do PR da T-024 estar em produção, com o sim do dono (spec, Suposição 1).
-- Entra no drizzle como migration custom: npx drizzle-kit generate --custom --name=movimento_fundo_drop
-- e o corpo abaixo vai nela. Nenhum código lê a coluna desde o primeiro PR.
SET LOCAL lock_timeout = '5s';--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN IF EXISTS "movimento_fundo";
