// Rompe el servidor de una regla a la vez y revisa que pagos.mjs lo note. Usa varios laboratorios a la vez, cada uno con su copia, su puerto y su base.
//   node mutar-lab.mjs <casos.json> [carriles] [prueba]     prueba: "pagos.mjs", o por ejemplo "azar.mjs 500 7"
import { spawn, spawnSync } from "node:child_process"; import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"; import path from "node:path";
const casos = JSON.parse(readFileSync(process.argv[2], "utf8")); const CARRILES = Number(process.argv[3] ?? 3); const PRUEBA = (process.argv[4] ?? "pagos.mjs").split(" ");
const AQUI = process.cwd(); const RAIZ = path.resolve("../carriles"); rmSync(RAIZ, { recursive: true, force: true });
const correr = (cmd, args, opciones, limite = 60_000) => new Promise((ok) => {
  const p = spawn(cmd, args, { ...opciones, stdio: ["ignore", "pipe", "pipe"] }); let salida = ""; p.stdout.on("data", (d) => (salida += d)); p.stderr.on("data", (d) => (salida += d));
  const reloj = setTimeout(() => { salida += "\n(se tardó demasiado)"; p.kill("SIGKILL"); }, limite); p.on("close", (codigo) => { clearTimeout(reloj); ok({ codigo, salida }); });
});
const fila = [null, ...casos]; let mal = 0; // null: sin romper nada, para saber que el carril sirve
async function carril(n) {
  const cwd = path.join(RAIZ, String(n)); mkdirSync(cwd, { recursive: true });
  for (const f of ["app", "dobles", "armar.mjs", "servidor.mjs", "aparatos.mjs", "pagos.mjs", "azar.mjs", "restaurante.mjs", "migrar.mjs", "sesion.ts", "esquema.sql", "carta-supabase.json", "package.json", "tsconfig.json"]) if (existsSync(f)) cpSync(f, path.join(cwd, f), { recursive: true });
  symlinkSync(path.join(AQUI, "node_modules"), path.join(cwd, "node_modules")); symlinkSync(path.join(AQUI, "arte"), path.join(cwd, "arte"));
  const PUERTO = 8800 + n; const base = `carril_${n}`; const LAB_BASE = `postgres://postgres@127.0.0.1:5544/${base}`;
  const env = { ...process.env, SOLO_API: "1", PUERTO: String(PUERTO), LAB: `http://localhost:${PUERTO}`, LAB_BASE, FLOOT_DATABASE_URL: LAB_BASE, JWT_SECRET: "laboratorio-local-sin-secretos" };
  const psql = (b, ...a) => spawnSync("psql", ["-h", "127.0.0.1", "-p", "5544", "-U", "postgres", "-q", "-d", b, ...a], { cwd, encoding: "utf8" });
  psql("postgres", "-c", `drop database if exists ${base} with (force)`, "-c", `create database ${base}`); psql(base, "-f", "esquema.sql"); await correr("node", ["migrar.mjs"], { cwd, env });
  while (fila.length) {
    const caso = fila.shift(); const [archivo, antes, despues, que] = caso ?? [];
    const ruta = archivo && path.join(cwd, archivo); const bueno = ruta && readFileSync(ruta, "utf8");
    if (ruta) { if (bueno.split(antes).length !== 2) { mal++; console.log(`?? está ${bueno.split(antes).length - 1} veces: ${que}`); continue; } writeFileSync(ruta, bueno.replace(antes, () => despues)); }
    const armado = await correr("node", ["armar.mjs"], { cwd, env });
    const s = spawn("node", ["--use-env-proxy", "--no-warnings", "servidor.mjs"], { cwd, env, stdio: "ignore" });
    for (let i = 0; i < 60; i++) { if (await fetch(`http://localhost:${PUERTO}/mesas`).then(() => true, () => false)) break; await new Promise((r) => setTimeout(r, 100)); }
    const { codigo, salida } = await correr("node", PRUEBA, { cwd, env }); s.kill("SIGKILL");
    if (ruta) writeFileSync(ruta, bueno);
    const primero = salida.split("\n").find((l) => /^✗|Error|tardó/.test(l)) ?? "";
    if (!caso) { console.log(codigo === 0 ? "✓ sin romper nada, todo bien" : `✗ EL CARRIL NO SIRVE: ${salida.slice(-600)}`); if (codigo) process.exit(1); continue; }
    if (armado.codigo) { mal++; console.log(`?? no compila: ${que}\n${armado.salida.slice(0, 400)}`); continue; }
    if (codigo === 0) mal++;
    console.log(codigo === 0 ? `✗ NADIE LO NOTA: ${que}` : `✓ lo nota: ${que}  |  ${primero.slice(0, 110)}`);
  }
  psql("postgres", "-c", `drop database if exists ${base} with (force)`);
}
await Promise.all(Array.from({ length: CARRILES }, (_, n) => carril(n)));
rmSync(RAIZ, { recursive: true, force: true }); console.log(mal ? `\n${mal} por ver` : "\nTodas se notan"); process.exit(0);
