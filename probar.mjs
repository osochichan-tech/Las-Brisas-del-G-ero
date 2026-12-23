// Corre los *.spec.tsx de Floot con Jasmine, como lo hace run_tests.
import { build } from "esbuild"; import { globSync, rmSync } from "node:fs"; import Jasmine from "jasmine";
const specs = globSync("app/helpers/*.spec.tsx");
rmSync("salida/pruebas", { recursive: true, force: true });
await build({ entryPoints: specs, outdir: "salida/pruebas", bundle: true, platform: "node", format: "esm", outExtension: { ".js": ".mjs" }, packages: "external", loader: { ".css": "empty" }, logLevel: "warning", alias: { "@floot/realtime": "./dobles/realtime-servidor.ts" } });
const j = new Jasmine(); j.exitOnCompletion = true; j.loadConfig({ spec_dir: "salida/pruebas", spec_files: ["**/*.mjs"], random: false });
await j.execute();
