// Corre ensayo.mjs contra el laboratorio, para saber que la prueba sirve antes de gastar acciones de Floot.
import { limpia } from "../local/restaurante.mjs"; import { LAB, sql } from "../local/aparatos.mjs";
await limpia();
globalThis.API_DE_PRUEBA = `${LAB}/_api`;
globalThis._floot = { runSQLQuery: async ({ query }) => ({ rows: [...(await sql.unsafe(query))] }) };
await import("./ensayo.mjs"); await sql.end();
