// Lee cada QR del PDF como lo haría un teléfono (dos lectores distintos) y lo compara con el de su mesa. No enseña los códigos.
import { createRequire } from "node:module"; import { readFileSync, globSync } from "node:fs"; const r = createRequire(import.meta.url); const jsQR = r("jsqr"); const { PNG } = r("pngjs"); const Z = r("@zxing/library");
const REALES = JSON.parse(readFileSync("../privado/mesas-reales.json", "utf8")); let mal = 0;
for (const [sucursal, codigos] of Object.entries(REALES)) { const leidos = [];
  for (const f of globSync(`../privado/hoja-${sucursal}-*.png`).sort()) { const im = PNG.sync.read(readFileSync(f)); const w = im.width >> 1, h = im.height >> 1;
    for (const y of [0, 1]) for (const x of [0, 1]) { const d = new Uint8ClampedArray(w * h * 4), g = new Uint8ClampedArray(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = ((y * h + j) * im.width + x * w + i) * 4; d.set(im.data.subarray(o, o + 4), (j * w + i) * 4); g[j * w + i] = im.data[o + 1]; }
      let b = null; try { b = new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(g, w, h)))).getText(); } catch {} leidos.push([jsQR(d, w, h)?.data ?? null, b]); } }
  const bien = codigos.map((codigo, i) => { const debe = `https://las-brisas-del-g-ero.pages.dev/carta.html?sucursal=${sucursal}&mesa=${i + 1}&codigo=${codigo}`; return leidos[i].every((x) => x === debe); }); const sobran = leidos.slice(codigos.length).filter((x) => x.some(Boolean)).length;
  mal += bien.filter((x) => !x).length + sobran; console.log(`${sucursal}: ${bien.filter(Boolean).length} de ${codigos.length} códigos correctos con los dos lectores${sobran ? `, sobran ${sobran}` : ""}`); if (bien.includes(false)) console.log("  mal:", bien.flatMap((x, i) => x ? [] : [i + 1]).join(", ")); }
process.exit(mal ? 1 : 0);
