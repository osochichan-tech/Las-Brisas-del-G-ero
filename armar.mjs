// Empaqueta las pantallas y los endpoints reales de Floot para correrlos aquí.
import { build } from "esbuild"; import { existsSync, globSync, rmSync } from "node:fs"; import path from "node:path";
const doble = { name: "dobles", setup(b) {
  // Lo que es propio de Floot (o no he leído) sale de dobles/
  b.onResolve({ filter: /^\.\.?\// }, (a) => {
    const base = path.resolve(a.resolveDir, a.path);
    const rel = path.relative(path.resolve("app"), base);
    if (rel.startsWith("..")) return;
    if (/endpoints\/asistente_POST$/.test(base)) return { path: path.resolve("dobles/endpoints/asistente_POST.ts") }; // la IA no corre aquí
    if (/FlootRealtimeProvider$/.test(base)) return { path: path.resolve("dobles/components/FlootRealtimeProvider.tsx") };
    if (["", ".tsx", ".ts"].some((e) => existsSync(base + e) )) return;
    for (const e of ["", ".tsx", ".ts"]) { const d = path.resolve("dobles", rel) + e; if (existsSync(d)) return { path: d }; }
    if (base.endsWith(".module.css")) return { path: base, namespace: "vacio" };
  });
  b.onLoad({ filter: /.*/, namespace: "vacio" }, () => ({ contents: "", loader: "local-css" }));
} };
rmSync("salida/web", { recursive: true, force: true }); rmSync("salida/api", { recursive: true, force: true });
const comun = { bundle: true, logLevel: "warning", plugins: [doble] };
await Promise.all([
  process.env.SOLO_API || build({ ...comun, entryPoints: ["principal.tsx", "muestras.tsx"], alias: { "@floot/examples": "./dobles/floot-examples.ts" }, outdir: "salida/web", format: "esm", jsx: "automatic", external: ["/_cdn/*"], loader: { ".module.css": "local-css" }, define: { "process.env.NODE_ENV": '"production"' }, minify: false, sourcemap: "inline" }),
  build({ ...comun, entryPoints: [...globSync("app/endpoints/{mesa,admin,aparato,_realtime,__dev}/*_{GET,POST}.ts"), "sesion.ts"], outdir: "salida/api", outbase: ".", format: "esm", platform: "node", packages: "external", splitting: true, outExtension: { ".js": ".mjs" }, alias: { "@floot/realtime": "./dobles/realtime-servidor.ts" } }),
]);
