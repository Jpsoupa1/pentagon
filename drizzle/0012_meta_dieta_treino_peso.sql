ALTER TYPE "public"."area_id" ADD VALUE 'meta';--> statement-breakpoint
CREATE TABLE "meta_ajustes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"data" date NOT NULL,
	"tipo" text NOT NULL,
	"kcal" integer NOT NULL,
	"carbo_g" integer NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"decidido_em" timestamp with time zone,
	"pesagem_base_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_ajustes_tipo" CHECK ("meta_ajustes"."tipo" IN ('somar', 'tirar')),
	CONSTRAINT "meta_ajustes_status" CHECK ("meta_ajustes"."status" IN ('pendente', 'aplicado', 'dispensado')),
	CONSTRAINT "meta_ajustes_valores" CHECK ("meta_ajustes"."kcal" BETWEEN 1 AND 1000 AND "meta_ajustes"."carbo_g" BETWEEN 0 AND 250)
);
--> statement-breakpoint
CREATE TABLE "meta_dia" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"data" date NOT NULL,
	"agua_ml" integer DEFAULT 0 NOT NULL,
	"agua_historico" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"creatina" boolean DEFAULT false NOT NULL,
	"whey" boolean DEFAULT false NOT NULL,
	"peso_opcional_kg" numeric(5, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_dia_agua" CHECK ("meta_dia"."agua_ml" BETWEEN 0 AND 10000)
);
--> statement-breakpoint
CREATE TABLE "meta_exercicios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"treino_id" uuid NOT NULL,
	"ordem" smallint NOT NULL,
	"nome" text NOT NULL,
	"series" smallint NOT NULL,
	"reps_min" smallint NOT NULL,
	"reps_max" smallint NOT NULL,
	"por_perna" boolean DEFAULT false NOT NULL,
	"descanso_s" smallint NOT NULL,
	"incremento_kg" numeric(4, 2) NOT NULL,
	"variantes" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"apelidos" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meta_medidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"data" date NOT NULL,
	"braco_cm" numeric(4, 1),
	"peito_cm" numeric(4, 1),
	"cintura_cm" numeric(4, 1),
	"coxa_cm" numeric(4, 1),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meta_perfil" (
	"user_id" text PRIMARY KEY NOT NULL,
	"altura_cm" smallint NOT NULL,
	"peso_inicial_kg" numeric(5, 2) NOT NULL,
	"data_inicial" date NOT NULL,
	"meta1_kg" numeric(5, 2) NOT NULL,
	"meta1_data" date NOT NULL,
	"meta2_kg" numeric(5, 2) NOT NULL,
	"ritmo2_min" numeric(3, 2) NOT NULL,
	"ritmo2_max" numeric(3, 2) NOT NULL,
	"kcal_dia" integer NOT NULL,
	"proteina_g" integer NOT NULL,
	"carbo_g" integer NOT NULL,
	"gordura_g" integer NOT NULL,
	"agua_ml" integer NOT NULL,
	"creatina_g" smallint NOT NULL,
	"ajuste_kcal_aplicado" integer DEFAULT 0 NOT NULL,
	"ajuste_carbo_aplicado" integer DEFAULT 0 NOT NULL,
	"limiar_baixo" numeric(3, 2) DEFAULT '0.25' NOT NULL,
	"limiar_alto" numeric(3, 2) DEFAULT '0.60' NOT NULL,
	"kcal_somar" integer DEFAULT 250 NOT NULL,
	"kcal_tirar" integer DEFAULT 200 NOT NULL,
	"lembrete_pesagem_ativo" boolean DEFAULT true NOT NULL,
	"lembrete_pesagem_horario" time DEFAULT '06:30' NOT NULL,
	"lembrete_creatina_ativo" boolean DEFAULT true NOT NULL,
	"lembrete_creatina_horario" time DEFAULT '12:30' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_perfil_ajuste_kcal" CHECK ("meta_perfil"."ajuste_kcal_aplicado" BETWEEN -2000 AND 2000),
	CONSTRAINT "meta_perfil_ajuste_carbo" CHECK ("meta_perfil"."ajuste_carbo_aplicado" BETWEEN -500 AND 500)
);
--> statement-breakpoint
CREATE TABLE "meta_pesagens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"data" date NOT NULL,
	"peso_kg" numeric(5, 2) NOT NULL,
	"oficial" boolean DEFAULT false NOT NULL,
	"origem" text DEFAULT 'app' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_pesagens_origem" CHECK ("meta_pesagens"."origem" IN ('app', 'voz', 'hoje')),
	CONSTRAINT "meta_pesagens_hoje_nao_oficial" CHECK (NOT ("meta_pesagens"."origem" = 'hoje' AND "meta_pesagens"."oficial"))
);
--> statement-breakpoint
CREATE TABLE "meta_refeicao_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"data" date NOT NULL,
	"refeicao_id" uuid NOT NULL,
	"feito" boolean DEFAULT true NOT NULL,
	"marcado_em" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meta_refeicoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"chave" text NOT NULL,
	"ordem" smallint NOT NULL,
	"nome" text NOT NULL,
	"horario" time NOT NULL,
	"itens" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"kcal" numeric(6, 1) NOT NULL,
	"proteina_g" numeric(6, 1) NOT NULL,
	"carbo_g" numeric(6, 1) NOT NULL,
	"gordura_g" numeric(6, 1) NOT NULL,
	"substituicoes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"lembrete_ativo" boolean DEFAULT true NOT NULL,
	"lembrete_horario" time,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_refeicoes_chave" CHECK ("meta_refeicoes"."chave" IN ('cafe_da_manha', 'almoco', 'pre_treino', 'lanche', 'jantar'))
);
--> statement-breakpoint
CREATE TABLE "meta_series_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"sessao_id" uuid NOT NULL,
	"exercicio_id" uuid NOT NULL,
	"numero" smallint NOT NULL,
	"carga_kg" numeric(6, 2) NOT NULL,
	"reps" smallint NOT NULL,
	"concluida" boolean DEFAULT true NOT NULL,
	"variante" text,
	"registrado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"chave_idem" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meta_sessoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"data" date NOT NULL,
	"treino_id" uuid NOT NULL,
	"iniciado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"concluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "meta_treinos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"letra" text NOT NULL,
	"nome" text NOT NULL,
	"dia_semana" smallint NOT NULL,
	"horario_inicio" time NOT NULL,
	"horario_fim" time NOT NULL,
	"lembrete_ativo" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meta_treinos_letra" CHECK ("meta_treinos"."letra" IN ('A', 'B', 'C', 'D')),
	CONSTRAINT "meta_treinos_dia" CHECK ("meta_treinos"."dia_semana" BETWEEN 0 AND 6)
);
--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "tema" text DEFAULT 'auto' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "movimento_fundo" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "cor_destaque" text DEFAULT 'azul' NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "notif_meta" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "notif_provas_3d" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "silencio_aula" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "assistente_atalho" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "assistente_mostrar_feito" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "meta_semeada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "meta_aviso_academia" text;--> statement-breakpoint
ALTER TABLE "meta_ajustes" ADD CONSTRAINT "meta_ajustes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_ajustes" ADD CONSTRAINT "meta_ajustes_pesagem_base_id_meta_pesagens_id_fk" FOREIGN KEY ("pesagem_base_id") REFERENCES "public"."meta_pesagens"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_dia" ADD CONSTRAINT "meta_dia_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_exercicios" ADD CONSTRAINT "meta_exercicios_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_exercicios" ADD CONSTRAINT "meta_exercicios_treino_id_meta_treinos_id_fk" FOREIGN KEY ("treino_id") REFERENCES "public"."meta_treinos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_medidas" ADD CONSTRAINT "meta_medidas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_perfil" ADD CONSTRAINT "meta_perfil_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_pesagens" ADD CONSTRAINT "meta_pesagens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_refeicao_log" ADD CONSTRAINT "meta_refeicao_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_refeicao_log" ADD CONSTRAINT "meta_refeicao_log_refeicao_id_meta_refeicoes_id_fk" FOREIGN KEY ("refeicao_id") REFERENCES "public"."meta_refeicoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_refeicoes" ADD CONSTRAINT "meta_refeicoes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_series_log" ADD CONSTRAINT "meta_series_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_series_log" ADD CONSTRAINT "meta_series_log_sessao_id_meta_sessoes_id_fk" FOREIGN KEY ("sessao_id") REFERENCES "public"."meta_sessoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_series_log" ADD CONSTRAINT "meta_series_log_exercicio_id_meta_exercicios_id_fk" FOREIGN KEY ("exercicio_id") REFERENCES "public"."meta_exercicios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_sessoes" ADD CONSTRAINT "meta_sessoes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_sessoes" ADD CONSTRAINT "meta_sessoes_treino_id_meta_treinos_id_fk" FOREIGN KEY ("treino_id") REFERENCES "public"."meta_treinos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_treinos" ADD CONSTRAINT "meta_treinos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "meta_ajustes_user_data_idx" ON "meta_ajustes" USING btree ("user_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_ajustes_pendente_uq" ON "meta_ajustes" USING btree ("user_id") WHERE "meta_ajustes"."status" = 'pendente';--> statement-breakpoint
CREATE UNIQUE INDEX "meta_dia_user_data_uq" ON "meta_dia" USING btree ("user_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_exercicios_user_treino_ordem_uq" ON "meta_exercicios" USING btree ("user_id","treino_id","ordem");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_medidas_user_data_uq" ON "meta_medidas" USING btree ("user_id","data");--> statement-breakpoint
CREATE INDEX "meta_pesagens_user_data_idx" ON "meta_pesagens" USING btree ("user_id","data");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_pesagens_oficial_dia_uq" ON "meta_pesagens" USING btree ("user_id","data") WHERE "meta_pesagens"."oficial";--> statement-breakpoint
CREATE UNIQUE INDEX "meta_pesagens_hoje_dia_uq" ON "meta_pesagens" USING btree ("user_id","data") WHERE "meta_pesagens"."origem" = 'hoje';--> statement-breakpoint
CREATE UNIQUE INDEX "meta_refeicao_log_user_data_refeicao_uq" ON "meta_refeicao_log" USING btree ("user_id","data","refeicao_id");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_refeicoes_user_chave_uq" ON "meta_refeicoes" USING btree ("user_id","chave");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_series_log_user_chave_uq" ON "meta_series_log" USING btree ("user_id","chave_idem");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_series_log_serie_uq" ON "meta_series_log" USING btree ("user_id","sessao_id","exercicio_id","numero");--> statement-breakpoint
CREATE INDEX "meta_series_log_exercicio_idx" ON "meta_series_log" USING btree ("user_id","exercicio_id");--> statement-breakpoint
CREATE INDEX "meta_sessoes_user_treino_idx" ON "meta_sessoes" USING btree ("user_id","treino_id","concluido_em");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_sessoes_aberta_uq" ON "meta_sessoes" USING btree ("user_id","treino_id","data") WHERE "meta_sessoes"."concluido_em" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "meta_treinos_user_letra_uq" ON "meta_treinos" USING btree ("user_id","letra");--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_tema" CHECK ("settings"."tema" IN ('claro', 'escuro', 'auto'));--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_cor_destaque" CHECK ("settings"."cor_destaque" IN ('azul', 'verde', 'roxo', 'laranja'));