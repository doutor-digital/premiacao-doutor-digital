-- Esquema do banco para a Premiação Doutor Hérnia
-- Um registro por (unidade, mês). Os dados dos colaboradores ficam
-- no campo JSONB `dc`, mapeado por id do colaborador.

CREATE TABLE IF NOT EXISTS unit_months (
  unit_id    TEXT          NOT NULL,
  mes        TEXT          NOT NULL,
  fat        NUMERIC(14,2) NOT NULL DEFAULT 0,
  canc       NUMERIC(14,2) NOT NULL DEFAULT 0,
  cons_uni   INTEGER       NOT NULL DEFAULT 0,
  unit_v4    BOOLEAN       NOT NULL DEFAULT false,
  dc         JSONB         NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ   NOT NULL DEFAULT now(),
  PRIMARY KEY (unit_id, mes),
  CHECK (mes ~ '^[0-9]{4}-[0-9]{2}$'),
  CHECK (mes >= '2026-04'),
  CHECK (fat >= 0 AND canc >= 0 AND cons_uni >= 0)
);

CREATE INDEX IF NOT EXISTS idx_unit_months_mes ON unit_months(mes);
