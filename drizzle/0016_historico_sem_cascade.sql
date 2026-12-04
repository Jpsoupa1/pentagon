ALTER TABLE "meta_series_log" DROP CONSTRAINT "meta_series_log_exercicio_id_meta_exercicios_id_fk";
--> statement-breakpoint
ALTER TABLE "meta_sessoes" DROP CONSTRAINT "meta_sessoes_treino_id_meta_treinos_id_fk";
--> statement-breakpoint
ALTER TABLE "meta_series_log" ADD CONSTRAINT "meta_series_log_exercicio_id_meta_exercicios_id_fk" FOREIGN KEY ("exercicio_id") REFERENCES "public"."meta_exercicios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_sessoes" ADD CONSTRAINT "meta_sessoes_treino_id_meta_treinos_id_fk" FOREIGN KEY ("treino_id") REFERENCES "public"."meta_treinos"("id") ON DELETE no action ON UPDATE no action;