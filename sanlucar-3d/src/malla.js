// Constructor sencillo: junta cajas, cilindros y chapas de color en una sola malla.
import * as THREE from 'three';
import { parchea, BRILLO_CALLE } from './comun.js';

const col = new THREE.Color();
export class Malla {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.m = new THREE.Matrix4(); this.pila = []; }
  en(x, y, z, giro = 0) { this.pila.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().makeRotationY(giro).setPosition(x, y, z)); return this; }
  fin() { this.m = this.pila.pop(); return this; }
  cara(pts, color, luz = 0) { // polígono plano convexo, visto en sentido antihorario
    const b = this.p.length / 3, v = pts.map(p => new THREE.Vector3(...p).applyMatrix4(this.m)), n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(); col.set(color);
    for (const q of v) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(col.r, col.g, col.b, luz); }
    for (let k = 1; k < v.length - 1; k++) this.i.push(b, b + k, b + k + 1); return this;
  }
  caja(x, y, z, a, h, l, color, luz = 0, tapa) { // centro en planta, y = base
    const X = a / 2, Z = l / 2, q = [[x - X, y, z + Z], [x + X, y, z + Z], [x + X, y, z - Z], [x - X, y, z - Z]], t = q.map(p => [p[0], y + h, p[2]]);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; this.cara([q[k], q[j], t[j], t[k]], color, luz); }
    this.cara(t, tapa ?? color, luz); return this;
  }
  tubo(x, y, z, r0, r1, h, lados, color, luz = 0, tapa = true, fase = 0) {
    const a = k => (k + fase) / lados * Math.PI * 2, B = [], T = [];
    for (let k = 0; k < lados; k++) { B.push([x + Math.cos(a(k)) * r0, y, z - Math.sin(a(k)) * r0]); T.push([x + Math.cos(a(k)) * r1, y + h, z - Math.sin(a(k)) * r1]); }
    for (let k = 0; k < lados; k++) { const j = (k + 1) % lados; r1 < .001 ? this.cara([B[k], B[j], T[j]], color, luz) : this.cara([B[k], B[j], T[j], T[k]], color, luz); }
    if (tapa && r1 > .001) this.cara(T, color, luz); return this;
  }
  barra(a, b, g, color, luz = 0) { // listón entre dos puntos
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize(), s = Math.abs(d.y) > .95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = d.clone().cross(s).normalize().multiplyScalar(g / 2), w = u.clone().cross(d).normalize().multiplyScalar(g / 2);
    const e = P => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => P.clone().addScaledVector(u, i).addScaledVector(w, j).toArray()), E = e(A), F = e(B);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; this.cara([E[k], F[k], F[j], E[j]], color, luz); } return this;
  }
  casco(L, M, alto, color, { proa = 1, popa = .8, arrufo = .25, fondo, banda, cubierta, n = 8, hondo = .5 } = {}) { // eje +x = proa, y=0 en la línea de agua
    const sec = []; for (let k = 0; k <= n; k++) { const t = k / n, w = t < .45 ? popa + (1 - popa) * Math.sin(t / .45 * Math.PI / 2) : Math.pow(Math.max(0, 1 - Math.pow((t - .45) / .55, 2.2 * proa)), .8); sec.push({ x: (t - .5) * L, w: Math.max(.015, w * M / 2), h: alto * (1 + arrufo * Math.pow(Math.max(0, t - .3) / .7, 2)) }); }
    for (const s of [1, -1]) for (let k = 0; k < n; k++) { const a = sec[k], b = sec[k + 1], q = (e, y, f) => [e.x, y, s * e.w * f], par = (y0, y1, f0, f1, c0) => { const v = [q(a, y0(a), f0), q(b, y0(b), f0), q(b, y1(b), f1), q(a, y1(a), f1)]; this.cara(s > 0 ? v : v.reverse(), c0); };
      par(() => -hondo, () => .06, .62, .90, fondo ?? color); par(() => .06, e => e.h * .72, .90, .985, color); par(e => e.h * .72, e => e.h, .985, 1, banda ?? color); }
    const a = sec[0]; this.cara([[a.x, a.h, -a.w], [a.x, -hondo, -a.w * .62], [a.x, -hondo, a.w * .62], [a.x, a.h, a.w]], color);
    const hd = cubierta?.h ?? .75, cc = cubierta?.c ?? '#c9c2b2'; // cubierta hundida y cara interior de la borda
    for (let k = 0; k < n; k++) { const a = sec[k], b = sec[k + 1]; this.cara([[a.x, a.h * hd, a.w * .94], [b.x, b.h * hd, b.w * .94], [b.x, b.h * hd, -b.w * .94], [a.x, a.h * hd, -a.w * .94]], cc);
      for (const s of [1, -1]) { const v = [[a.x, a.h * hd, s * a.w * .94], [b.x, b.h * hd, s * b.w * .94], [b.x, b.h, s * b.w], [a.x, a.h, s * a.w]]; this.cara(s > 0 ? v.reverse() : v, banda ?? color); } }
    return this;
  }
  geometria() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
export function matMalla(clave = 'malla', extra = {}) {
  return parchea(new THREE.MeshLambertMaterial({ side: extra.lado ?? THREE.FrontSide }), { clave, pv: 'attribute vec4 aC; varying vec4 vC;' + (extra.pv ?? ''), v: 'vC = aC;' + (extra.v ?? ''), pf: 'varying vec4 vC;' + (extra.pf ?? ''),
    color: 'diffuseColor.rgb = vC.rgb;' + (extra.color ?? ''), brillo: BRILLO_CALLE + 'totalEmissiveRadiance += vC.rgb * vC.a * smoothstep(.1, .7, uNoche);' });
}
