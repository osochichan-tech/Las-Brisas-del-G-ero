// Los cambios de la base de datos de las mesas, la cocina, la barra y los pagos. Floot la corre al unir
// esta copia con el proyecto principal. Cada paso dice IF NOT EXISTS, así que
// correrla dos veces no rompe nada.
const PASOS = [
  // Las mesas de cada sucursal. El código va en su QR: comprueba que el pedido sale de ahí.
  `CREATE TABLE IF NOT EXISTS mesas (
     id serial PRIMARY KEY,
     sucursal text NOT NULL CHECK (sucursal IN ('cubitos', 'plutarco')),
     numero integer NOT NULL CHECK (numero BETWEEN 1 AND 99),
     codigo text NOT NULL CHECK (codigo ~ '^[a-z0-9]{4,12}$'),
     activa boolean NOT NULL DEFAULT true,
     created_at timestamptz NOT NULL DEFAULT now(),
     UNIQUE (sucursal, numero)
   )`,

  // "Que venga el mesero" y "La cuenta, por favor"
  `CREATE TABLE IF NOT EXISTS llamadas (
     id serial PRIMARY KEY,
     mesa_id integer NOT NULL REFERENCES mesas(id) ON DELETE CASCADE,
     motivo text NOT NULL CHECK (motivo IN ('mesero', 'cuenta')),
     created_at timestamptz NOT NULL DEFAULT now(),
     atendida_at timestamptz
   )`,
  // Una sola llamada abierta de cada tipo por mesa, aunque toquen diez veces
  `CREATE UNIQUE INDEX IF NOT EXISTS llamadas_abierta ON llamadas (mesa_id, motivo) WHERE atendida_at IS NULL`,

  // Los pedidos de mesa viven con los demás. folio: lo inventa el teléfono y no se
  // puede repetir, así un reintento nunca se vuelve un segundo pedido.
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS mesa_id integer REFERENCES mesas(id) ON DELETE SET NULL`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS folio uuid`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS confirmed_at timestamptz`,
  // Lo que le toca a la cocina y lo que le toca a la barra: [{ estacion, estado, lista }]
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS partes jsonb NOT NULL DEFAULT '[]'`,
  `ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at timestamptz`,
  `CREATE UNIQUE INDEX IF NOT EXISTS orders_folio_key ON orders (folio)`,
  `CREATE INDEX IF NOT EXISTS orders_mesa_abierta ON orders (mesa_id) WHERE mesa_id IS NOT NULL AND paid_at IS NULL`,

  // Las tabletas y teléfonos vinculados (ver helpers/aparatos). Del pase, que sirve una vez,
  // y de la llave se guarda solo su huella. Sin llave_hash: todavía nadie usa ese pase.
  `CREATE TABLE IF NOT EXISTS aparatos (
     id serial PRIMARY KEY,
     sucursal text NOT NULL CHECK (sucursal IN ('cubitos', 'plutarco')),
     puesto text NOT NULL CHECK (puesto IN ('mesero', 'cocina', 'barra')),
     nombre text NOT NULL CHECK (length(nombre) BETWEEN 1 AND 40),
     pase_hash text UNIQUE,
     pase_vence timestamptz,
     llave_hash text UNIQUE,
     visto_at timestamptz NOT NULL DEFAULT now(),
     created_at timestamptz NOT NULL DEFAULT now()
   )`,

  // ---------- Los pagos ----------

  // Cada vez que alguien paga, aunque sea una parte. El id lo inventa quien cobra: si el
  // internet falla y se manda dos veces, se guarda una (como el folio de los pedidos).
  // Un pago nunca se borra. Si se quita queda marcado, con quién lo quitó: así el dinero
  // no desaparece sin que se note. El nombre va escrito y no como referencia a aparatos,
  // porque un aparato sí se puede borrar.
  // cerrado_at: cuándo se completó la cuenta. Es la misma hora que orders.paid_at, y con
  // ella se sabe qué pagos y qué comandas van juntos. Vacío: todavía falta dinero, o se quitó.
  `CREATE TABLE IF NOT EXISTS pagos (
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
   )`,
  `CREATE INDEX IF NOT EXISTS pagos_por_hora ON pagos (created_at)`,
  `CREATE INDEX IF NOT EXISTS orders_de_mesa_por_hora ON orders (created_at) WHERE mesa_id IS NOT NULL`,

  // Cómo van a pagar y con cuánto, si ya lo dijeron. vista_at: el mesero ya les dijo "Ya voy"
  `ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS como text CHECK (como IN ('efectivo', 'terminal', 'transferencia'))`,
  `ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS con integer CHECK (con > 0)`,
  `ALTER TABLE llamadas ADD COLUMN IF NOT EXISTS vista_at timestamptz`,

  // A dónde transfieren los clientes. Es una sola cuenta: por eso el id solo puede ser 1
  `CREATE TABLE IF NOT EXISTS cuenta_banco (
     id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
     banco text NOT NULL,
     clabe text NOT NULL CHECK (clabe ~ '^[0-9]{18}$'),
     titular text NOT NULL,
     updated_at timestamptz NOT NULL DEFAULT now()
   )`,
];

export default async function (ctx) {
  for (const paso of PASOS) await ctx.targetQuery(paso);
}
