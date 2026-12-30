// Pinos de Doñana, arbolado del pueblo, cañaveral y palmeras, situados donde la ortofoto es verde.
import * as THREE from 'three';
import { D, U, altura, azar } from './datos.js';
import { Malla } from './malla.js';
import { parchea, BRILLO_CALLE } from './comun.js';
import * as P from './lugar.js';

const r = azar(7);
function copa(m, x, y, z, rx, ry, seg, an, c0, c1, irr = .16, plano = 0) { // bola achatada con sombra propia: abajo más oscura
  const a = new THREE.Color(c0), b = new THREE.Color(c1), base = m.p.length / 3, tw = r() * 6;
  for (let j = 0; j <= an; j++) for (let i = 0; i < seg; i++) { const f = j / an * Math.PI, t = i / seg * Math.PI * 2 + tw + j * .3, k = 1 + (r() - .5) * irr * 2, cy = Math.cos(f), s = Math.sin(f); const yy = cy < 0 ? cy * (1 - plano) : cy;
    m.p.push(x + Math.cos(t) * s * rx * k, y + yy * ry * k, z + Math.sin(t) * s * rx * k); const n = new THREE.Vector3(Math.cos(t) * s / rx, cy / ry, Math.sin(t) * s / rx).normalize(); m.n.push(n.x, n.y, n.z); const q = Math.pow((cy + 1) / 2, 1.1), c = a.clone().lerp(b, q); m.c.push(c.r, c.g, c.b, 0); }
  for (let j = 0; j < an; j++) for (let i = 0; i < seg; i++) { const p = base + j * seg + i, q = base + j * seg + (i + 1) % seg, u = p + seg, v = q + seg; if (j) m.i.push(p, q, u); if (j < an - 1) m.i.push(q, v, u); }
}
const MODELOS = {
  pino() { const m = new Malla(); m.tubo(0, 0, 0, .035, .024, .72, 4, '#4a3426', 0, false); copa(m, 0, .80, 0, .52, .25, 8, 4, '#1a2612', '#566a30', .14, .55); return m; },
  pinoLejos() { const m = new Malla(); copa(m, 0, .66, 0, .56, .34, 6, 3, '#1c2913', '#50642d', .2, .3); return m; },
  arbol() { const m = new Malla(); m.tubo(0, 0, 0, .045, .03, .45, 4, '#4d3a2a', 0, false); copa(m, 0, .66, 0, .42, .36, 7, 4, '#202c15', '#6b8040', .24); copa(m, .17, .50, .12, .28, .24, 6, 3, '#202c15', '#647a3b', .24); return m; },
  mata() { const m = new Malla(); copa(m, 0, .18, 0, .55, .42, 6, 3, '#28331a', '#76844a', .34); return m; },
  palmera() { const m = new Malla(); const alt = 1; let a = [0, 0, 0]; m.tubo(0, 0, 0, .030, .021, alt * .86, 6, '#80705c', 0, false); m.tubo(0, .74, 0, .026, .062, .10, 6, '#857050', 0, false); // faldón de hojas secas
    for (let k = 0; k < 38; k++) { const g = k * 2.399, e = 1.2 - k / 38 * 1.95, L = .23, w = .034, c = k < 12 ? '#84984c' : k < 28 ? '#677f3d' : '#8f8655'; const p = t => { const x = L * t * Math.cos(e * .8), y = .86 + L * t * Math.sin(e) - .16 * t * t; return [Math.cos(g) * x, y, Math.sin(g) * x]; };
      const l = [-Math.sin(g) * w, 0, Math.cos(g) * w], A = p(.12), B = p(.62), C = p(1); m.cara([A, [B[0] + l[0], B[1] - .012, B[2] + l[2]], C, [B[0] - l[0], B[1] - .012, B[2] - l[2]]], c); } return m; },
};
const matHoja = (lado, viento) => parchea(new THREE.MeshLambertMaterial({ side: lado }), { clave: 'hoja' + viento, pv: 'attribute vec4 aC; varying vec3 vC; attribute float aT; varying float vT;',
  v: `vC = aC.rgb; vT = aT; { float f = instanceMatrix[3].x * .21 + instanceMatrix[3].z * .13; transformed.xz += (sin(uT * 1.3 + f) * .6 + sin(uT * 2.7 + f * 1.7) * .4) * ${viento.toFixed(4)} * position.y * position.y; }`, pf: 'varying vec3 vC; varying float vT;',
  color: `{ float n = texture2D(tRuido, vMundo.xz * .16 + vMundo.y * .11).r, f = texture2D(tRuido, vMundo.xz * .7 + vMundo.yy * .5).g; diffuseColor.rgb = vC * (.55 + .95 * n) * (.72 + .56 * f) * vT; }`, brillo: BRILLO_CALLE });

export function creaVegetacion() {
  const grupo = new THREE.Group(), sacos = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3();
  const pon = (tipo, trozo, x, y, z, ex, ey) => { const k = tipo + '|' + trozo; (sacos.get(k) ?? sacos.set(k, []).get(k)).push(M.compose(V.set(x, y, z), Q.setFromAxisAngle(Y, r() * 6.28), S.set(ex, ey, ex)).clone()); };
  const orilla = (x, z) => P.distLinea(P.MURETE, x, z) < 70 || P.distLinea(P.MARITIMO, x, z) < 70 || (x > 700 && z < -300 && x < 1500); // solo estos se reflejan en el agua
  for (let i = 0; i < D.tk.length; i++) { const x = D.t[i * 2] * U, z = D.t[i * 2 + 1] * U, R = D.tr[i] / 10, k = D.tk[i], y = altura(x, z), tr = `${Math.floor(x / 700)}_${Math.floor(z / 700)}`;
    if (P.distLinea(P.MURETE, x, z) < 7 || P.dentro(P.VARADERO, x, z)) continue;
    if (k === 0) R > 9 ? pon('pinoLejos', tr, x, y, z, R * 1.5, 8 + r() * 4) : pon('pino', tr, x, y, z, R * 1.75, 7 + r() * 4.5);
    else if (k === 1) pon('arbol', (orilla(x, z) ? 'r' : '') + tr, x, y, z, R * 1.75, 3.2 + R * 1.05 + r() * 1.4); else pon('mata', (orilla(x, z) ? 'r' : '') + tr, x, y, z, R * 1.7, R * 1.5 + 1); }
  for (const [x, z] of P.PALMERAS) pon('palmera', 'p', x, altura(x, z), z, 9.5, 8.2 + r() * 3.4);
  for (const [a, b, paso] of [[9.5, 13.5, 8]]) for (const q of P.porLinea(P.MARITIMO, paso, 3)) for (const w of [a, b]) { const x = q.x - q.dz * w, z = q.z + q.dx * w, grupo2 = (x > -510 && x < -462) || (x > -396 && x < -340) || x < -560; if (grupo2 ? r() < .92 : r() < .22) pon('palmera', 'm', x + (r() - .5), altura(x, z), z + (r() - .5), 8.5, 6.2 + r() * 2.6); }
  const geo = {}, mat = { palmera: matHoja(THREE.DoubleSide, .035) }, comun = matHoja(THREE.FrontSide, .006);
  for (const [k, ms] of sacos) { const t = k.split('|')[0], g = (geo[t] ??= MODELOS[t]().geometria()).clone(), im = new THREE.InstancedMesh(g, mat[t] ?? comun, ms.length), tono = new Float32Array(ms.length); let cerca = false;
    ms.forEach((m, i) => { im.setMatrixAt(i, m); tono[i] = .8 + r() * .45; cerca ||= Math.abs(m.elements[12]) < 760 && Math.abs(m.elements[14]) < 500; }); g.setAttribute('aT', new THREE.InstancedBufferAttribute(tono, 1)); im.computeBoundingSphere(); im.castShadow = cerca; im.receiveShadow = cerca; if (k.includes('|r') || t === 'pino' || t === 'palmera') im.layers.enable(1); grupo.add(im); }
  return grupo;
}
