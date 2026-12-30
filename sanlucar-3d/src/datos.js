// Descomprime escena.bin y ofrece la altura del terreno en cualquier punto (metros locales: x este, z sur).
import { unzlibSync } from 'three/examples/jsm/libs/fflate.module.js';

const TIPO = { u1: Uint8Array, i2: Int16Array, i4: Int32Array };

function deBase64(id) {
  const s = atob(document.getElementById(id).textContent.trim());
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}

const crudo = unzlibSync(deBase64('d-escena'));
const nMeta = new DataView(crudo.buffer, crudo.byteOffset).getUint32(0, true);
const meta = JSON.parse(new TextDecoder().decode(crudo.subarray(4, 4 + nMeta)));
const base = 4 + nMeta;
export const D = {};
for (const [k, [t, o, n]] of Object.entries(meta.v)) {
  const T = TIPO[t], ini = crudo.byteOffset + base + o;
  D[k] = new T(crudo.buffer.slice(ini, ini + n * T.BYTES_PER_ELEMENT));
}
export const U = meta.u, CERCA = meta.cerca, MEDIO = meta.medio, LEJOS = meta.lejos, FARO_CAJA = meta.faro;

export const gx = Float32Array.from(D.gx, v => v / 10), gz = Float32Array.from(D.gz, v => v / 10);
export const NX = gx.length, NZ = gz.length;
export const H = new Float32Array(NX * NZ);
for (let j = 0, i = 0; j < NZ; j++) for (let k = 0, a = 0; k < NX; k++, i++) { a += D.h[i]; H[i] = a / 20; }

export function tramo(g, v) { // índice y fracción en un eje no uniforme
  let a = 0, b = g.length - 1;
  if (v <= g[0]) return [0, 0];
  if (v >= g[b]) return [b - 1, 1];
  while (b - a > 1) { const m = (a + b) >> 1; if (g[m] <= v) a = m; else b = m; }
  return [a, (v - g[a]) / (g[a + 1] - g[a])];
}
export function altura(x, z) {
  const [i, u] = tramo(gx, x), [j, v] = tramo(gz, z), p = j * NX + i;
  return (H[p] * (1 - u) + H[p + 1] * u) * (1 - v) + (H[p + NX] * (1 - u) + H[p + NX + 1] * u) * v;
}
export function rejillaAltura(caja, w, h) {
  const [x0, z0, x1, z1] = caja, out = new Float32Array(w * h);
  const cx = [], cu = [];
  for (let i = 0; i < w; i++) { const [a, u] = tramo(gx, x0 + (i + .5) / w * (x1 - x0)); cx.push(a); cu.push(u); }
  for (let j = 0, o = 0; j < h; j++) {
    const [b, v] = tramo(gz, z0 + (j + .5) / h * (z1 - z0)), p = b * NX;
    for (let i = 0; i < w; i++, o++) {
      const q = p + cx[i], u = cu[i];
      out[o] = (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + NX] * (1 - u) + H[q + NX + 1] * u) * v;
    }
  }
  return out;
}

// Azar repetible: la escena sale siempre igual.
export function azar(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
