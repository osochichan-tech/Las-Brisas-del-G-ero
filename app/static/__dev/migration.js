// Los cambios de la base de datos de las mesas, la cocina y la barra. Floot la corre al unir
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
];

export default async function (ctx) {
  for (const paso of PASOS) await ctx.targetQuery(paso);
}
