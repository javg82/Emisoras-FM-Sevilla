// Uniformes y GLSL compartidos por todos los materiales.
import * as THREE from 'three';
import { D, U, CERCA, MEDIO, LEJOS, FARO_CAJA, rejillaAltura, azar } from './datos.js';

const v4 = b => new THREE.Vector4(...b);
export const G = {
  tCerca: { value: null }, tMedio: { value: null }, tLejos: { value: null }, tFaro: { value: null }, bF: { value: v4(FARO_CAJA) },
  tRuido: { value: null }, tLuzC: { value: null }, tLuzM: { value: null }, tAltC: { value: null }, tAltM: { value: null },
  bC: { value: v4(CERCA) }, bM: { value: v4(MEDIO) }, bL: { value: v4(LEJOS) },
  uT: { value: 0 }, uNoche: { value: 0 }, uFarola: { value: new THREE.Color(1, .62, .27) }, uCielo: { value: new THREE.Color() },
};

export const GLSL = /* glsl */`
uniform sampler2D tCerca, tMedio, tLejos, tFaro, tRuido, tLuzC, tLuzM;
uniform vec4 bC, bM, bL, bF; uniform float uT, uNoche; uniform vec3 uFarola, uCielo;
vec2 enCaja(vec2 p, vec4 b){ return (p - b.xy) / (b.zw - b.xy); }
float borde(vec2 u, float m){ vec2 e = min(u, 1. - u); return smoothstep(0., m, min(e.x, e.y)); }
vec3 orto(vec2 p){
  vec2 c = enCaja(p, bC), m = enCaja(p, bM), l = enCaja(p, bL);
  vec3 a = texture2D(tLejos, clamp(l, .001, .999)).rgb;
  a = mix(a, texture2D(tMedio, m).rgb, borde(m, .06));
  vec2 f = enCaja(p, bF); a = mix(a, texture2D(tFaro, f).rgb, borde(f, .04));
  return mix(a, texture2D(tCerca, c).rgb, borde(c, .015));
}
float luzCalle(vec2 p){
  vec2 c = enCaja(p, bC), m = enCaja(p, bM);
  float k = borde(c, .01);
  return texture2D(tLuzC, c).r * k + texture2D(tLuzM, m).r * borde(m, .02) * (1. - k);
}
float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

// Engancha GLSL propio en un material de three sin perder luces, sombras ni niebla.
export function parchea(mat, { pv = '', v = '', pf = '', color = '', brillo = '', clave }) {
  mat.onBeforeCompile = s => {
    for (const k in G) s.uniforms[k] = G[k];
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo; uniform float uT;\n${pv}`)
      .replace('#include <project_vertex>', `${v}\n#include <project_vertex>
        vec4 mw = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          mw = instanceMatrix * mw;
        #endif
        vMundo = (modelMatrix * mw).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo;\n${GLSL}\n${pf}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${color}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${brillo}`);
  };
  mat.customProgramCacheKey = () => clave;
  return mat;
}
// luz de farola sobre cualquier superficie
export const BRILLO_CALLE = `totalEmissiveRadiance += diffuseColor.rgb * uFarola * luzCalle(vMundo.xz) * uNoche * exp(-max(vMundo.y - 4., 0.) * .16);`;

function textura(datos, w, h, formato, rep = false) {
  const t = new THREE.DataTexture(datos, w, h, formato, THREE.UnsignedByteType);
  t.magFilter = THREE.LinearFilter; t.minFilter = rep ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = rep;
  t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

function ruido() { // fbm repetible en R, otro en G, grano en B
  const n = 256, d = new Uint8Array(n * n * 4), r = azar(5);
  const capa = (f) => { const g = new Float32Array(f * f).map(() => r()); const s = t => t * t * (3 - 2 * t);
    return (x, y) => { const X = x * f / n, Y = y * f / n, i = X | 0, j = Y | 0, u = s(X - i), v = s(Y - j), a = (p, q) => g[(q % f) * f + p % f];
      return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; }; };
  const A = [4, 8, 16, 32, 64, 128].map(capa), B = [8, 16, 32, 64, 128].map(capa);
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    let a = 0, b = 0, w = .5; for (const c of A) { a += c(x, y) * w; w *= .5; } w = .5; for (const c of B) { b += c(x, y) * w; w *= .5; }
    d[o] = Math.min(255, a * 259); d[o + 1] = Math.min(255, b * 263); d[o + 2] = r() * 255; d[o + 3] = 255;
  }
  return textura(d, n, n, THREE.RGBAFormat, true);
}

export function olas() { // mapa de normales de oleaje corto de río, repetible, con el viento de poniente
  const n = 256, h = new Float32Array(n * n), r = azar(11), ondas = [];
  for (let i = 0; i < 46; i++) { const k = 2 + Math.pow(r(), 1.5) * 26, a = .35 + (r() - .5) * 2.3; ondas.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * 6.283, Math.pow(k, -1.25)]); }
  for (const [kx, ky, f, a] of ondas) { const c = 2 * Math.PI / n; for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o++) h[o] += a * Math.sin((kx * x + ky * y) * c + f); }
  const d = new Uint8Array(n * n * 4), H = (x, y) => h[(y & 255) * n + (x & 255)];
  for (let y = 0, o = 0; y < n; y++) for (let x = 0; x < n; x++, o += 4) {
    d[o] = Math.max(0, Math.min(255, 127.5 + (H(x - 1, y) - H(x + 1, y)) * 300)); d[o + 1] = Math.max(0, Math.min(255, 127.5 + (H(x, y - 1) - H(x, y + 1)) * 300));
    d[o + 2] = Math.max(0, Math.min(255, 127.5 + H(x, y) * 80)); d[o + 3] = 255;
  }
  const t = textura(d, n, n, THREE.RGBAFormat, true); t.anisotropy = 4; return t;
}

function mapaLuz(caja, w, h, puntos, radio, fuerza) {
  const [x0, z0, x1, z1] = caja, a = new Float32Array(w * h), sx = (x1 - x0) / w, sz = (z1 - z0) / h, R = Math.ceil(radio * 2.6 / sx);
  for (let k = 0; k < puntos.length; k += 2) {
    const px = (puntos[k] * U - x0) / sx, pz = (puntos[k + 1] * U - z0) / sz;
    for (let j = Math.max(0, pz - R | 0); j < Math.min(h, pz + R); j++) for (let i = Math.max(0, px - R | 0); i < Math.min(w, px + R); i++) {
      const dx = (i + .5 - px) * sx, dz = (j + .5 - pz) * sz, q = (dx * dx + dz * dz) / (radio * radio); a[j * w + i] += fuerza / Math.pow(1 + q, 1.6);
    }
  }
  const d = new Uint8Array(w * h); for (let i = 0; i < d.length; i++) d[i] = 255 * (1 - Math.exp(-a[i])); return textura(d, w, h, THREE.RedFormat);
}
function mapaAltura(caja, w, h) { // orilla y calado, en coma flotante de 16 bits para que la espuma no haga escalones
  const a = rejillaAltura(caja, w, h), d = new Uint16Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(Math.max(-4, Math.min(4, a[i])));
  const t = textura(d, w, h, THREE.RedFormat); t.type = THREE.HalfFloatType; return t;
}

export async function preparaTexturas(aniso, farolas) {
  G.tRuido.value = ruido();
  G.tLuzC.value = mapaLuz(CERCA, 1024, 676, farolas, 8.5, .95);
  G.tLuzM.value = mapaLuz(MEDIO, 1004, 902, D.l, 15, .55);
  G.tAltC.value = mapaAltura(CERCA, 1024, 676); G.tAltM.value = mapaAltura(MEDIO, 1004, 902);
  const carga = async (id, k) => {
    const im = new Image(); im.src = document.getElementById(id).textContent.trim(); await im.decode();
    const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; G[k].value = t;
  };
  await Promise.all([carga('d-cerca', 'tCerca'), carga('d-medio', 'tMedio'), carga('d-lejos', 'tLejos'), carga('d-faro', 'tFaro')]);
}
