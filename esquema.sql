-- Lo que ya existía en Floot antes de "Mesas y cocina" (según helpers/schema.tsx)
CREATE TYPE order_status AS ENUM ('nuevo','preparando','listo','entregado','cancelado');
CREATE TYPE user_role AS ENUM ('admin','user');
CREATE TABLE users (id serial PRIMARY KEY, email text UNIQUE NOT NULL, display_name text NOT NULL, avatar_url text, role user_role NOT NULL DEFAULT 'user', created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE sessions (id text PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id), created_at timestamptz DEFAULT now(), last_accessed timestamptz DEFAULT now(), expires_at timestamptz NOT NULL);
CREATE TABLE orders (id serial PRIMARY KEY, branch text NOT NULL, mode text NOT NULL, customer_name text NOT NULL, phone text NOT NULL, items jsonb NOT NULL, total integer NOT NULL, notes text NOT NULL DEFAULT '', status order_status NOT NULL DEFAULT 'nuevo', created_at timestamptz NOT NULL DEFAULT now());

CREATE TYPE reservation_status AS ENUM ('cancelada','confirmada','pendiente');
CREATE TYPE review_status AS ENUM ('pendiente','publicada','rechazada');
CREATE TABLE menu_categories (id serial PRIMARY KEY, name text NOT NULL, grp text NOT NULL, note text NOT NULL DEFAULT '', size_labels jsonb NOT NULL DEFAULT '[]', sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE menu_items (id serial PRIMARY KEY, category_id integer NOT NULL REFERENCES menu_categories(id), name text NOT NULL, detail text NOT NULL DEFAULT '', prices jsonb NOT NULL DEFAULT '[]', badge text, image_url text, is_available boolean NOT NULL DEFAULT true, is_featured boolean NOT NULL DEFAULT false, sort_order integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE reservations (id serial PRIMARY KEY, name text NOT NULL, phone text NOT NULL, branch text NOT NULL, reserved_for timestamptz NOT NULL, people integer NOT NULL, notes text NOT NULL DEFAULT '', status reservation_status NOT NULL DEFAULT 'pendiente', created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE reviews (id serial PRIMARY KEY, name text NOT NULL, rating integer NOT NULL, text text NOT NULL, favorite_dish text NOT NULL DEFAULT '', status review_status NOT NULL DEFAULT 'pendiente', ai_note text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
