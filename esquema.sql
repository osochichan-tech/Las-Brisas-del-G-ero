-- Lo que ya existía en Floot antes de "Mesas y cocina" (según helpers/schema.tsx)
CREATE TYPE order_status AS ENUM ('nuevo','preparando','listo','entregado','cancelado');
CREATE TYPE user_role AS ENUM ('admin','user');
CREATE TABLE users (id serial PRIMARY KEY, email text UNIQUE NOT NULL, display_name text NOT NULL, avatar_url text, role user_role NOT NULL DEFAULT 'user', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE sessions (id text PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id), created_at timestamptz DEFAULT now(), last_accessed timestamptz DEFAULT now(), expires_at timestamptz NOT NULL);
CREATE TABLE orders (id serial PRIMARY KEY, branch text NOT NULL, mode text NOT NULL, customer_name text NOT NULL, phone text NOT NULL, items jsonb NOT NULL, total integer NOT NULL, notes text NOT NULL DEFAULT '', status order_status NOT NULL DEFAULT 'nuevo', created_at timestamptz NOT NULL DEFAULT now());
