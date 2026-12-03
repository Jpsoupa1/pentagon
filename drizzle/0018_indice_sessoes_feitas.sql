SET LOCAL lock_timeout = '5s';--> statement-breakpoint
CREATE INDEX "study_sessions_user_feita_idx" ON "study_sessions" USING btree ("user_id","feita_em");