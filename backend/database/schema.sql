CREATE TABLE IF NOT EXISTS operators (
  "id"        SERIAL PRIMARY KEY,
  "nome"      VARCHAR(120) NOT NULL,
  "usuario"   VARCHAR(60)  NOT NULL UNIQUE,
  "senhaHash" VARCHAR      NOT NULL,
  "createdAt" TIMESTAMP    NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  "id"        SERIAL PRIMARY KEY,
  "pin"       VARCHAR(6) NOT NULL UNIQUE,
  "status"    VARCHAR    NOT NULL DEFAULT 'PENDENTE',
  "createdAt" TIMESTAMP  NOT NULL DEFAULT now()
);

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS "resultado"  JSONB;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS "finishedAt" TIMESTAMP;

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS "operatorId" INTEGER;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_sessions_operator') THEN
    ALTER TABLE sessions
      ADD CONSTRAINT fk_sessions_operator
      FOREIGN KEY ("operatorId") REFERENCES operators("id") ON DELETE SET NULL;
  END IF;
END $$;
