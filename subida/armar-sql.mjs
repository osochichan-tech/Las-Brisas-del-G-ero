// Arma el SQL que se corre en la base real: nada más los pasos que todavía no tiene
import { writeFileSync } from "node:fs";
const pasosDe = async (archivo) => { const pasos = []; await (await import(archivo)).default({ targetQuery: (q) => pasos.push(q) }); return pasos; };
const antes = await pasosDe("../local/floot/static/__dev/migration.js"); const nuevos = (await pasosDe("../local/app/static/__dev/migration.js")).filter((p) => !antes.includes(p));
const limpio = (q) => q.split("\n").map((l) => l.replace(/^ {3}/, "")).join("\n").trim();
writeFileSync(new URL("./pagos.sql", import.meta.url), nuevos.map((q) => limpio(q) + ";").join("\n\n") + "\n");
console.log(`${antes.length} pasos ya están; ${nuevos.length} nuevos`);
