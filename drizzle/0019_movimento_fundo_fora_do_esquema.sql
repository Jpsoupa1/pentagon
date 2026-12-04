-- A coluna "settings"."movimento_fundo" saiu do esquema do código (Pentagon Glass), mas continua no banco
-- de propósito: as migrations rodam no build, antes do código novo, e o código em produção ainda faz
-- select de todas as colunas de "settings". Um DROP aqui quebraria essa leitura durante o deploy.
-- O DROP COLUMN vem num PR seguinte, só depois deste estar em produção: docs/specs/glass-outras-telas-drop.sql.
-- A coluna é NOT NULL com default, então o código novo insere sem ela e o banco preenche.
SELECT 1;
