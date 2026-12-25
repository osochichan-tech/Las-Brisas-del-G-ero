CREATE TABLE IF NOT EXISTS pagos (
  id uuid PRIMARY KEY,
  mesa_id integer NOT NULL REFERENCES mesas(id),
  metodo text NOT NULL CHECK (metodo IN ('efectivo', 'terminal', 'transferencia', 'enlinea')),
  monto integer NOT NULL CHECK (monto > 0),
  cobrado_por text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  cerrado_at timestamptz,
  quitado_at timestamptz,
  quitado_por text,
  CHECK ((quitado_at IS NULL) = (quitado_por IS NULL)),
  CHECK (quitado_at IS NULL OR cerrado_at IS NULL)
);

CREATE INDEX IF NOT EXISTS pagos_por_hora ON pagos (created_at);

CREATE INDEX IF NOT EXISTS orders_de_mesa_por_hora ON orders (created_at) WHERE mesa_id IS NOT NULL;

ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS como text CHECK (como IN ('efectivo', 'terminal', 'transferencia'));

ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS con integer CHECK (con > 0);

ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS vista_at timestamptz;

CREATE TABLE IF NOT EXISTS cuenta_banco (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  banco text NOT NULL,
  clabe text NOT NULL CHECK (clabe ~ '^[0-9]{18}$'),
  titular text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
