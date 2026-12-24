import { createRequire } from "node:module"; import { readFileSync, globSync } from "node:fs"; const r = createRequire(import.meta.url); const jsQR = r("jsqr"); const { PNG } = r("pngjs");
const Z = r("@zxing/library");
let bien = 0, zx = 0, n = 0;
for (const f of globSync("../vistas/codigos-*.png").sort()) { const im = PNG.sync.read(readFileSync(f));
  for (const y of [0, 1]) for (const x of [0, 1]) { const w = im.width >> 1, h = im.height >> 1; const d = new Uint8ClampedArray(w * h * 4), g = new Uint8ClampedArray(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = ((y * h + j) * im.width + x * w + i) * 4; d.set(im.data.subarray(o, o + 4), (j * w + i) * 4); g[j * w + i] = im.data[o + 1]; }
    const a = jsQR(d, w, h)?.data; let b; try { b = new Z.QRCodeReader().decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(g, w, h)))).getText(); } catch { b = null; }
    n++; bien += !!a; zx += !!b; console.log(a?.split("?")[1] ?? "jsQR no", "|", b === a ? "ZXing igual" : `ZXing: ${b}`); } }
console.log(`jsQR ${bien}/${n}, ZXing ${zx}/${n}`);
