-- Segundo PR do Pentagon Glass nas outras telas: tira de vez "settings"."movimento_fundo".
-- Só abrir depois do PR da T-024 estar em produção, com o sim do dono (spec, Suposição 1).
-- Entra no drizzle como migration custom: npx drizzle-kit generate --custom --name=movimento_fundo_drop
-- Pré-condição: o deploy de produção atual já é da T-024 ou mais novo.
-- Depois do DROP, rollback só para deploys da T-024 em diante; deploys anteriores leem a coluna e quebram.
-- Gerar a migration do DROP só com a T-024 na main e conferir que o when novo é maior que todos do journal.
-- O corpo abaixo vai nela. Nenhum código lê a coluna desde o primeiro PR.
SET LOCAL lock_timeout = '5s';--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN IF EXISTS "movimento_fundo";
