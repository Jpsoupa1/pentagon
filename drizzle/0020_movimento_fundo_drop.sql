-- Tira de vez "settings"."movimento_fundo" (nenhum código lê a coluna desde a 0019).
-- Pré-condição de rollback: depois deste DROP, só dá para voltar a deploys a partir do PR #36; os anteriores leem a coluna e quebram.
SET LOCAL lock_timeout = '5s';--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN IF EXISTS "movimento_fundo";
