import * as THREE from 'three';
import { gx, gz, NX, NZ, H } from './datos.js';
import { parchea, BRILLO_CALLE } from './comun.js';

export function creaTerreno() {
  const p = new Float32Array(NX * NZ * 3), n = new Int8Array(NX * NZ * 4);
  for (let j = 0, o = 0; j < NZ; j++) for (let i = 0; i < NX; i++, o++) {
    p[o * 3] = gx[i]; p[o * 3 + 1] = H[o]; p[o * 3 + 2] = gz[j];
    const a = Math.max(0, i - 1), b = Math.min(NX - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(NZ - 1, j + 1);
    const dx = (H[j * NX + b] - H[j * NX + a]) / (gx[b] - gx[a]), dz = (H[d * NX + i] - H[c * NX + i]) / (gz[d] - gz[c]), l = 127 / Math.hypot(dx, 1, dz);
    n[o * 4] = -dx * l; n[o * 4 + 1] = l; n[o * 4 + 2] = -dz * l;
  }
  const pos = new THREE.BufferAttribute(p, 3), nor = new THREE.BufferAttribute(n, 4, true), grupo = new THREE.Group(), K = 40, losetas = [];
  for (let J = 0; J < NZ - 1; J += K) for (let I = 0; I < NX - 1; I += K) {
    const ix = [], caja = new THREE.Box3(), v = new THREE.Vector3();
    for (let j = J; j < Math.min(NZ - 1, J + K); j++) for (let i = I; i < Math.min(NX - 1, I + K); i++) {
      const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
      if (Math.max(H[a], H[b], H[c], H[d]) < -3.2) continue; // fondo que nunca se ve
      ix.push(a, c, b, b, c, d); for (const q of [a, d]) caja.expandByPoint(v.fromArray(p, q * 3));
    }
    if (!ix.length) continue; caja.expandByScalar(12);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); g.boundingBox = caja; g.boundingSphere = caja.getBoundingSphere(new THREE.Sphere()); losetas.push(g);
  }
  const m = parchea(new THREE.MeshLambertMaterial(), { clave: 'terreno',
    color: /* glsl */`{
      vec2 q = vMundo.xz; vec3 o = orto(q); float d = length(cameraPosition - vMundo);
      float cer = 1. - smoothstep(60., 420., d), muy = 1. - smoothstep(12., 90., d);
      float grano = texture2D(tRuido, q * .11).r * .6 + texture2D(tRuido, q * .7).g * .4;
      float fino = texture2D(tRuido, q * 2.3).b * .5 + texture2D(tRuido, q * 1.1).g * .5;
      o *= 1. + (grano - .5) * .55 * cer + (fino - .5) * .5 * muy;
      float moj = 1. - smoothstep(.0, .55, vMundo.y); // arena mojada
      o *= mix(1., .62, moj); diffuseColor.rgb = o; }`,
    brillo: BRILLO_CALLE });
  for (const g of losetas) { const t = new THREE.Mesh(g, m), c = g.boundingSphere.center; t.receiveShadow = true; if (Math.hypot(c.x, c.z) < 7000) t.layers.enable(1); grupo.add(t); }
  return grupo;
}
