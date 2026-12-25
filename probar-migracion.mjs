// El cambio a la base de datos, sobre una base como la que está en vivo y con datos adentro. Revisa que:
//   1. no cambia nada de lo que ya había, aunque corra dos veces
//   2. la app que hoy está publicada sigue funcionando con la base nueva, mientras se publica la otra
import { spawn, spawnSync } from "node:child_process"; import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync } from "node:fs"; import path from "node:path"; import { randomUUID } from "node:crypto";
import postgres from "postgres"; import superjson from "superjson";
import viva from "./floot/static/__dev/migration.js"; import nueva from "./app/static/__dev/migration.js";
const BASE = "migracion"; const URL_BASE = `postgres://postgres@127.0.0.1:5544/${BASE}`; const PUERTO = "8899"; const LAB = `http://localhost:${PUERTO}`; let mal = 0;
const ver = (bien, que) => { if (!bien) mal++; console.log(`${bien ? "✓" : "✗"} ${que}`); };
const psql = (b, ...a) => { const r = spawnSync("psql", ["-h", "127.0.0.1", "-p", "5544", "-U", "postgres", "-q", "-v", "ON_ERROR_STOP=1", "-d", b, ...a], { encoding: "utf8" }); if (r.status) throw new Error(r.stderr); };
psql("postgres", "-c", `drop database if exists ${BASE} with (force)`, "-c", `create database ${BASE}`); psql(BASE, "-f", "esquema.sql");
const sql = postgres(URL_BASE, { onnotice() {} }); const correr = (pasos) => pasos({ targetQuery: (q) => sql.unsafe(q) });

// ---------- Como está en vivo, con datos
await correr(viva);
await sql`insert into mesas (sucursal, numero, codigo) select s, n, 'abc' || lpad(n::text, 3, '2') from unnest(array['cubitos', 'plutarco']) s, generate_series(1, 7) n`;
const lineas = [{ itemId: 13, name: "Entradas · Torre de mariscos", size: null, price: 260, qty: 1, note: "" }]; const partes = [{ estacion: "barra", estado: "entregado", lista: "2026-12-23T19:00:00.000Z" }];
await sql`insert into orders (branch, mode, customer_name, phone, items, total, status) values ('cubitos', 'recoger', 'Alguien', '0000000000', ${sql.json(lineas)}, 260, 'nuevo')`;
await sql`insert into orders (branch, mode, customer_name, phone, items, total, status, mesa_id, folio, confirmed_at, partes, paid_at) values ('cubitos', 'comer', 'Mesa 1', '', ${sql.json(lineas)}, 260, 'entregado', 1, ${randomUUID()}, now(), ${sql.json(partes)}, now()), ('cubitos', 'comer', 'Mesa 2', '', ${sql.json(lineas)}, 260, 'nuevo', 2, ${randomUUID()}, null, '[]', null)`;
await sql`insert into llamadas (mesa_id, motivo, atendida_at) values (1, 'cuenta', now()), (2, 'mesero', null)`;
await sql`insert into aparatos (sucursal, puesto, nombre, llave_hash) values ('cubitos', 'mesero', 'Teléfono de Juan', 'x')`;
const TABLAS = ["mesas", "orders", "llamadas", "aparatos", "users"]; const foto = async () => { const f = {}; for (const t of TABLAS) f[t] = await sql`select * from ${sql(t)} order by id`; return f; };
const antes = await foto(); const columnas = Object.fromEntries(TABLAS.map((t) => [t, Object.keys(antes[t][0] ?? {})]));
const igual = (ahora) => TABLAS.every((t) => JSON.stringify(ahora[t].map((f) => Object.fromEntries(columnas[t].map((c) => [c, f[c]])))) === JSON.stringify(antes[t]));

// ---------- El cambio
await correr(nueva); const unaVez = await foto(); ver(igual(unaVez), "después del cambio, todo lo que había sigue idéntico");
await correr(nueva); ver(JSON.stringify(await foto()) === JSON.stringify(unaVez), "correrlo otra vez no hace nada");
ver((await sql`select count(*)::int as n from pagos`)[0].n === 0 && (await sql`select count(*)::int as n from cuenta_banco`)[0].n === 0, "las tablas nuevas empiezan vacías");

// ---------- La app de hoy, con la base nueva
const cwd = path.resolve("../carriles-viva"); rmSync(cwd, { recursive: true, force: true }); mkdirSync(cwd, { recursive: true }); cpSync("floot", path.join(cwd, "app"), { recursive: true });
for (const f of ["dobles", "armar.mjs", "servidor.mjs", "sesion.ts", "carta-supabase.json", "package.json", "tsconfig.json"]) if (existsSync(f)) cpSync(f, path.join(cwd, f), { recursive: true });
for (const f of ["node_modules", "arte"]) symlinkSync(path.resolve(f), path.join(cwd, f));
const env = { ...process.env, SOLO_API: "1", PUERTO, FLOOT_DATABASE_URL: URL_BASE, JWT_SECRET: "laboratorio-local-sin-secretos" };
const armado = spawnSync("node", ["armar.mjs"], { cwd, env, encoding: "utf8" }); if (armado.status) throw new Error(armado.stderr);
const servidor = spawn("node", ["--use-env-proxy", "--no-warnings", "servidor.mjs"], { cwd, env, stdio: "ignore" });
for (let i = 0; i < 60; i++) { if (await fetch(`${LAB}/mesas`).then(() => true, () => false)) break; await new Promise((r) => setTimeout(r, 100)); }
const cookie = (await fetch(`${LAB}/__entrar`)).headers.getSetCookie().map((c) => c.split(";")[0]).join("; "); const mesa = { sucursal: "cubitos", mesa: 3, codigo: "abc223" };
const tel = async (ruta, cuerpo) => { const r = await fetch(`${LAB}/_api/mesa/${ruta}`, { headers: { origin: "http://localhost:8765" }, ...(cuerpo && { method: "POST", body: JSON.stringify(cuerpo) }) }); return [r.status, await r.json()]; };
const toca = async (accion) => { const r = await fetch(`${LAB}/_api/admin/tablero`, { method: "POST", headers: { cookie }, body: superjson.stringify({ sucursal: "cubitos", accion }) }); return [r.status, superjson.parse(await r.text())]; };
const folio = randomUUID(); const [pidio, pedido] = await tel("pedido", { ...mesa, folio, lineas: [{ id: 142, cantidad: 2, tamano: null, opcion: null, nota: "" }] }); ver(pidio === 200, "con la app de hoy: se puede pedir");
const id = pedido.pedido; const pasos = [await toca({ tipo: "confirmar", id, confirmada: true }), await toca({ tipo: "parte", id, estacion: "barra", de: "preparando", estado: "listo" }), await toca({ tipo: "parte", id, estacion: "barra", de: "listo", estado: "entregado" })]; ver(pasos.every(([s]) => s === 200), "confirmar, preparar y entregar");
ver((await tel("llamada", { ...mesa, motivo: "cuenta" }))[0] === 200 && (await tel("llamada", { ...mesa, motivo: "cuenta" }))[0] === 200, "pedir la cuenta, dos veces");
const [cobro, tablero] = await toca({ tipo: "cobrar", ids: [id], cobrada: true }); ver(cobro === 200 && !tablero.comandas.some((c) => c.id === id), "y cobrar como hoy");
const [, estado] = await tel(`estado?folios=${folio}`); ver(estado.pedidos[0]?.estado === "entregado", "el teléfono ve su pedido");
servidor.kill(); await sql.end(); psql("postgres", "-c", `drop database if exists ${BASE} with (force)`); rmSync(cwd, { recursive: true, force: true });
console.log(mal ? `\n${mal} por corregir` : "\nTodo bien"); process.exit(mal ? 1 : 0);
