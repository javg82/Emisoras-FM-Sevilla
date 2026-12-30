// Barcas donde están fondeadas en la ortofoto; el barco del muelle y las dos barcazas, con sus medidas.
import * as THREE from 'three';
import { D, U, altura, azar } from './datos.js';
import { Malla, matMalla } from './malla.js';
import * as P from './lugar.js';

const MECE = 'vec3 pb = instanceMatrix[3].xyz; float fa = pb.x * .13 + pb.z * .17, fl = step(pb.y, .02); transformed.y += fl * (sin(uT * 1.05 + fa) * .05 + position.x * sin(uT * .83 + fa * 1.3) * .016 + position.z * sin(uT * 1.27 + fa * .7) * .045);';

function patera(c, borda, dentro) { const m = new Malla(); m.casco(5.4, 2.0, .62, c, { banda: borda, fondo: '#5b2c22', cubierta: { c: dentro, h: .35 }, hondo: .3 }); m.caja(-.9, .3, 0, .3, .14, 1.6, '#a58a63').caja(.7, .32, 0, .3, .14, 1.5, '#a58a63').caja(-2.72, .25, 0, .34, .62, .34, '#1d1f22').caja(-2.8, -.35, 0, .12, .7, .1, '#1d1f22'); return m; }
function lancha(c, borda) { const m = new Malla(); m.casco(6, 2.3, .78, c, { banda: borda, fondo: '#23364f', cubierta: { c: '#ddd8cc', h: .5 }, hondo: .35 }); m.caja(.2, .4, 0, .75, .85, .8, '#eceae4').cara([[.62, 1.2, -.4], [.62, 1.2, .4], [.42, 1.62, .4], [.42, 1.62, -.4]], '#39495a').caja(-3.02, .3, 0, .4, .8, .4, '#1d1f22').caja(-1.4, .4, 0, .5, .4, 1.4, '#d8d4c8');
  for (const s of [-.95, .95]) m.barra([-1.1, .5, s], [-1.1, 2.05, s], .05, '#c9ccce').barra([.7, .6, s], [.5, 2.05, s], .05, '#c9ccce'); m.cara([[-1.4, 2.08, 1.05], [.8, 2.08, 1.05], [.8, 2.08, -1.05], [-1.4, 2.08, -1.05]], '#e9e6de').cara([[-1.4, 2.06, -1.05], [.8, 2.06, -1.05], [.8, 2.06, 1.05], [-1.4, 2.06, 1.05]], '#cfcac0'); return m; }
function pesquero(c, borda, bajo) { const m = new Malla(); m.casco(7.6, 2.7, 1.0, c, { banda: borda, fondo: bajo, cubierta: { c: '#9c7f58', h: .62 }, arrufo: .55, hondo: .5, proa: .9 }); m.caja(.7, .6, 0, 1.5, 1.75, 1.45, '#eeece5', 0, '#d9d5ca').caja(1.46, 1.5, 0, .04, .55, 1.15, '#2a3a44').caja(.7, 1.5, .74, 1.1, .5, .03, '#2a3a44').caja(.7, 1.5, -.74, 1.1, .5, .03, '#2a3a44').caja(.7, 2.35, 0, 1.75, .1, 1.7, '#e3e0d6');
  m.barra([-.4, 2.4, 0], [-.4, 5.1, 0], .09, '#d9c79c').barra([-3, .8, .8], [-2.6, 3.3, 0], .07, '#e6e3da').barra([-3, .8, -.8], [-2.6, 3.3, 0], .07, '#e6e3da').barra([-2.6, 3.3, 0], [-.4, 4.6, 0], .04, '#888').barra([-.4, 5, 0], [3.7, 1.5, 0], .03, '#777').caja(-2.3, .6, 0, .8, .5, 1.2, '#2f6d5b').tubo(-1.2, .62, .5, .3, .3, .5, 8, '#c5702f'); return m; }

export function creaBarcas() {
  const g = new THREE.Group(), r = azar(33), modelos = [
    { g: patera('#e4e1d8', '#2f5f9e', '#b9b2a2'), L: 5.4 }, { g: patera('#dfe3e2', '#d8d4c8', '#c9c3b4'), L: 5.4 }, { g: patera('#3d7a8c', '#e4e1d8', '#a89d86'), L: 5.4 },
    { g: lancha('#e9e7e0', '#c9ccce'), L: 6 }, { g: lancha('#e9e7e0', '#23456f'), L: 6 }, { g: pesquero('#ebe8df', '#a5342a', '#7c2a22'), L: 7.6 }, { g: pesquero('#ebe8df', '#2b5f9a', '#1f4c39'), L: 7.6 }];
  const puestos = modelos.map(() => []), cerca = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Euler();
  const pon = (k, x, yy, z, giro, esc, vuelco = 0) => { M.compose(V.set(x, yy, z), Q.setFromEuler(E.set(vuelco, giro, 0, 'YXZ')), S.setScalar(esc)); puestos[k].push(M.clone()); };
  for (let i = 0; i < D.bl.length; i++) { const L = D.bl[i] / 10, x = D.b[i * 2] * U, z = D.b[i * 2 + 1] * U, a = D.ba[i] / 255 * Math.PI * 2, k = L > 6.6 ? (r() < .55 ? 5 + (r() * 2 | 0) : 3 + (r() * 2 | 0)) : r() < .62 ? r() * 3 | 0 : 3 + (r() * 2 | 0);
    let g0 = -a; if (Math.cos(g0) > 0 === (x < 900)) g0 += Math.PI; // aproadas todas a la corriente
    pon(k, x, 0, z, g0 + (r() - .5) * .1, Math.min(1.12, Math.max(.82, L / modelos[k].L))); if (k >= 5 && r() < .5) cerca.push([x, 4.6, z]); }
  for (const [x, z] of P.VARADAS) pon(r() * 3 | 0, x, altura(x, z) + .22, z, .35 + (r() - .5) * .8, .82 + r() * .14, (r() - .5) * .24);
  // varadero: filas dentro de su recinto real
  for (let u = -36; u < 36; u += 3.0) for (let v = -34; v < 34; v += 6.6) { const x = -58 + u * .66 + v * .75 + (r() - .5) * .8, z = -10 + u * .75 - v * .66 + (r() - .5) * .8; if (P.dentro(P.VARADERO, x, z) && r() < .86) pon(r() < .5 ? r() * 3 | 0 : 3 + (r() * 2 | 0), x, altura(x, z) + .3, z, -.72 + (r() < .5 ? Math.PI : 0) + (r() - .5) * .2, .84 + r() * .2, (r() - .5) * .1); }
  modelos.forEach((o, k) => { const n = puestos[k].length; if (!n) return; const im = new THREE.InstancedMesh(o.g.geometria(), matMalla('barca', { lado: THREE.DoubleSide, v: MECE }), n); puestos[k].forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.frustumCulled = false; im.layers.enable(1); g.add(im); });

  const m = new Malla(); // barco de pasajeros del muelle: perfil deducido de la vista aérea
  { const { x, z, giro, L, M: W } = P.BARCO; m.en(x, 0, z, giro).casco(L, W, 1.7, '#e6e2d8', { banda: '#7b2f26', fondo: '#2a2f33', cubierta: { c: '#8d8578', h: .72 }, arrufo: .12, proa: 1.7, popa: .94, n: 14, hondo: .8 });
    m.caja(-2.4, 1.3, 0, 30, 2.5, 9.4, '#ece9e0', 0, '#d3cfc3'); for (const s of [-1, 1]) for (let k = 0; k < 13; k++) m.caja(-16 + k * 2.27, 2.1, s * 4.72, 1.75, 1.15, .06, '#222e36', k % 3 ? .9 : 0);
    m.caja(-2.6, 6.15, 0, 29, .16, 10.2, '#c9c6bd', 0, '#59616b'); for (const s of [-1, 1]) for (let k = 0; k <= 9; k++) m.barra([-17 + k * 3.2, 3.8, s * 4.8], [-17 + k * 3.2, 6.2, s * 4.8], .1, '#ece9e0'); for (const s of [-1, 1]) for (const h of [4.3, 4.85]) m.barra([-17, h, s * 4.8], [12, h, s * 4.8], .05, '#ece9e0');
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) m.caja(-13 + k * 6.6, 6.33, s * 2.2, 6, .05, 3.7, '#39434f'); m.caja(13.6, 1.3, 0, 3.6, 4.7, 4.6, '#ece9e0', 0, '#e2ded3').caja(15.42, 4.3, 0, .05, 1.2, 4, '#222e36', .3).barra([12.6, 6, 0], [12.6, 9.6, 0], .12, '#ece9e0').barra([-17.6, 2, 0], [-17.6, 7.5, 0], .1, '#ece9e0').fin(); }
  const barcaza = (x, z, giro, L, W, techo) => { m.en(x, 0, z, giro).casco(L, W, 1.15, '#2c5a8f', { banda: '#dfdcd2', fondo: '#1c2c3a', cubierta: { c: '#6f7274', h: .45 }, arrufo: 0, proa: 5, popa: 1, n: 10, hondo: .5 }); // proa plana con rampa
    m.caja(-L / 2 + 2, .5, 0, 3, 4.1, W * .8, '#ece9e0', 0, '#d9d5ca').caja(-L / 2 + .48, 3.1, 0, .05, .9, W * .6, '#222e36', .4).caja(-L / 2 + .48, .6, W * .2, .05, 1.9, .8, '#2c5a8f').caja(-L / 2 + 2, 2.55, 0, 3.06, .22, W * .81, '#2c5a8f').caja(-L / 2 + 3.52, 3.1, 0, .05, 1, W * .66, '#222e36', .5).barra([-L / 2 + 1.6, 4.6, 0], [-L / 2 + 1.6, 7.4, 0], .1, '#ddd');
    const l0 = -L / 2 + 4, l1 = l0 + techo; m.caja((l0 + l1) / 2, 3.2, 0, techo, .12, W * .9, '#efece4'); for (let q = l0 + .2; q <= l1; q += (techo - .4) / 4) for (const s of [-1, 1]) m.barra([q, .5, s * W * .43], [q, 3.2, s * W * .43], .09, '#dcd8cc'); return m; };
  barcaza(27.7, -118.5, -Math.PI / 2 + .08, 23, 5.2, 9.5); m.cara([[11.3, .75, 2.1], [21.5, .55, 1.9], [21.5, .55, -1.9], [11.3, .75, -2.1]], '#9a9c9a').cara([[11.3, .7, -2.1], [21.5, .5, -1.9], [21.5, .5, 1.9], [11.3, .7, 2.1]], '#777').fin();
  barcaza(-94.4, -218.4, -Math.PI / 2 + .335, 24, 7.6, 16.5); m.barra([11.9, .8, 0], [17, 1.6, 0], .5, '#7d8082').fin();
  const gr = new THREE.Mesh(m.geometria(), matMalla('barcos', { lado: THREE.DoubleSide, v: 'transformed.y += sin(uT * .6 + position.x * .02) * .03;' })); gr.castShadow = gr.receiveShadow = true; gr.frustumCulled = false; gr.layers.enable(1); g.add(gr);
  g.luces = cerca; return g;
}
