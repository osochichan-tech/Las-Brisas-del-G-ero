import postgres from "postgres"; import migrar from "./app/static/__dev/migration.js";
const sql = postgres(process.env.FLOOT_DATABASE_URL, { onnotice() {} });
await migrar({ targetQuery: (q) => sql.unsafe(q) }); await migrar({ targetQuery: (q) => sql.unsafe(q) }); // dos veces: no debe romper nada
console.log("tablas:", (await sql`select table_name from information_schema.tables where table_schema='public' order by 1`).map((t) => t.table_name).join(", "));
await sql.end();
