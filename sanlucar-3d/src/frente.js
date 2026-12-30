// Paseo, soportales de los restaurantes, balcones, muelle, playa, faro y puerto.
import * as THREE from 'three';
import { D, U, altura, azar, CERCA } from './datos.js';
import { Malla, matMalla } from './malla.js';
import { parchea, BRILLO_CALLE } from './comun.js';
import * as P from './lugar.js';

const r = azar(1970);

export function farolas() { // posiciones: las del paseo medidas, las del resto repartidas por las calles
  const v = [];
  for (const q of P.porLinea(P.MURETE, 21, 6)) v.push([q.x - q.dz * 1.5, q.z + q.dx * 1.5]);
  for (const q of P.porLinea(P.MARITIMO, 24, 9)) v.push([q.x - q.dz * 7, q.z + q.dx * 7]);
  for (let i = 0; i < D.f.length; i += 2) { const x = D.f[i] * U, z = D.f[i + 1] * U; if (P.distLinea(P.MURETE, x, z) > 13 && P.distLinea(P.MARITIMO, x, z) > 13) v.push([x, z]); }
  return v;
}

function cinta(L, a, b, alto) { // banda pavimentada paralela a una línea
  const q = P.porLinea(L, 3), p = [], uv = [], ix = []; let s = 0;
  q.forEach((o, i) => { for (const w of [a, (a + b) / 2, b]) { const x = o.x - o.dz * w, z = o.z + o.dx * w; p.push(x, Math.max(altura(x, z), altura(x + o.dz * 2, z - o.dx * 2)) + alto, z); uv.push(s, w); } s += 3; if (i) for (let k = 0; k < 2; k++) { const c = i * 3 + k, d = c - 3; ix.push(d, d + 1, c, c, d + 1, c + 1); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function creaFrente(edificios) {
  const grupo = new THREE.Group(), m = new Malla(), y = altura;
  const matSolado = parchea(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { clave: 'solado', pv: 'attribute vec2 aUv; varying vec2 vU;', v: 'vU = aUv;', pf: 'varying vec2 vU;',
    color: `{ vec2 q = vU; float f = max(fwidth(q.x), fwidth(q.y)), ver = 1. - smoothstep(.03, .14, f); vec2 l = q / vec2(.42, .21); l.x += .5 * mod(floor(l.y), 2.); vec2 k = abs(fract(l) - .5);
      float j = max(smoothstep(.44, .49, k.x), smoothstep(.40, .47, k.y)); vec3 c = vec3(.50, .43, .33) * (.86 + .26 * h21(floor(l)) * ver) * (.86 + .3 * texture2D(tRuido, vMundo.xz * .09).r);
      float ban = smoothstep(.36, .30, abs(mod(q.x, 9.) - 4.5)) + smoothstep(.22, .16, abs(q.y - 1.1)); c = mix(c, vec3(.40, .19, .13), clamp(ban, 0., 1.) * .55); diffuseColor.rgb = c * (1. - .35 * j * ver); }`, brillo: BRILLO_CALLE });
  for (const g of [cinta(P.MURETE, .2, 8.2, .13), cinta(P.MARITIMO, .2, 15, .12)]) { const s = new THREE.Mesh(g, matSolado); s.receiveShadow = true; s.layers.enable(1); grupo.add(s); }

  // murete blanco de bloques, como en las fotos del paseo
  for (const L of [P.MURETE, P.MARITIMO]) for (const q of P.porLinea(L, 2.35, 1)) { const g = Math.atan2(-q.dz, q.dx); m.en(q.x, y(q.x, q.z) - .25, q.z, g).caja(0, 0, 0, 2.27, .78, .42, r() < .5 ? '#d9d5c9' : '#cfcabc', 0, '#e4e0d4').fin(); }

  // toldos, soportales y mesas
  const mesa = (x, z, c) => { const h = y(x, z) + .14; m.tubo(x, h, z, .05, .05, .72, 4, '#6d6a66', 0, false).caja(x, h + .72, z, .82, .04, .82, '#eeeae0'); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .3 * r(), cx = x + Math.cos(a) * .68, cz = z + Math.sin(a) * .68; m.en(cx, h, cz, -a).caja(0, .42, 0, .42, .05, .42, c).caja(.2, .47, 0, .04, .42, .42, c).fin(); } };
  for (const [a, b, c, d, color, fald] of P.TOLDOS) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), M = Math.hypot(d[0] - a[0], d[1] - a[1]), n = Math.max(2, Math.round(L / 3)), en = (u, v) => { const x = (a[0] * (1 - u) + b[0] * u) * (1 - v) + (d[0] * (1 - u) + c[0] * u) * v, z = (a[1] * (1 - u) + b[1] * u) * (1 - v) + (d[1] * (1 - u) + c[1] * u) * v; return [x, z]; };
    const h0 = Math.max(y(...a), y(...b)) + 2.75, h1 = Math.max(y(...c), y(...d)) + 3.15;
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n, p = [en(u0, 0), en(u1, 0), en(u1, 1), en(u0, 1)], um = (u0 + u1) / 2, q0 = en(um, 0), q1 = en(um, 1), t = i % 2 ? color : new THREE.Color(color).multiplyScalar(.95);
      m.cara([[p[0][0], h0, p[0][1]], [q0[0], h0 + .12, q0[1]], [q1[0], h1 + .12, q1[1]], [p[3][0], h1, p[3][1]]], t, .10).cara([[q0[0], h0 + .12, q0[1]], [p[1][0], h0, p[1][1]], [p[2][0], h1, p[2][1]], [q1[0], h1 + .12, q1[1]]], t, .10);
      m.cara([[p[0][0], h0 - (fald ? .62 : .26), p[0][1]], [p[1][0], h0 - (fald ? .62 : .26), p[1][1]], [p[1][0], h0, p[1][1]], [p[0][0], h0, p[0][1]]], fald ?? color, .12);
    }
    for (let i = 0; i <= n; i++) for (const v of [0.02, .98]) { const [x, z] = en(Math.min(.995, Math.max(.005, i / n)), v), s = y(x, z); m.barra([x, s, z], [x, v < .5 ? h0 : h1, z], .13, '#ece8dd'); }
    for (let i = 0; i < Math.floor(L / 2.5); i++) for (let j = 0; j < Math.max(1, Math.floor((M - .8) / 2.4)); j++) if (r() < .9) { const [x, z] = en((i + .5) / Math.floor(L / 2.5), (j + .5) / Math.max(1, Math.floor((M - .8) / 2.4))); mesa(x, z, ['#dcd7ca', '#2f5a96', '#7a5230'][Math.floor(L) % 3]); }
  }

  // balcones, toldos de fachada y cubiertas del barrio
  const [cx0, cz0, cx1, cz1] = CERCA; let nf = 0;
  for (const e of edificios.lista) {
    if (!(e.f & 1) || e.f & 4) continue; const barrio = e.f & 2; let ar = 0;
    for (let i = 0; i < e.m; i++) {
      const j = (i + 1) % e.m, x0 = e.v[i * 2], z0 = e.v[i * 2 + 1], x1 = e.v[j * 2], z1 = e.v[j * 2 + 1], L = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / L, nz = -(x1 - x0) / L; ar += (x0 * z1 - x1 * z0) / 2;
      if (!e.frente || L < 4.2 || e.pl < 2 || nx * -.43 + nz * -.9 < .8) continue;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, g = Math.atan2(-(z1 - z0), x1 - x0), w = L - .9, tipo = nf++ % 5;
      m.en(mx + nx * .48, e.suelo + 3.0, mz + nz * .48, g); // el eje local +x sigue la fachada y -z mira al río
      m.caja(0, 0, 0, w, .14, .95, '#ddd8cb'); const c = '#17181a';
      m.barra([-w / 2, 1.05, -.44], [w / 2, 1.05, -.44], .05, c).barra([-w / 2, .22, -.44], [w / 2, .22, -.44], .035, c);
      for (let t = 0; t <= w + .01; t += .155) m.barra([-w / 2 + t, .14, -.44], [-w / 2 + t, 1.05, -.44], .018, c);
      for (const s of [-1, 1]) m.barra([s * w / 2, 1.05, -.44], [s * w / 2, 1.05, .46], .05, c).barra([s * w / 2, .14, -.44], [s * w / 2, 1.05, -.44], .05, c);
      if (tipo === 1 || tipo === 3) { const k = Math.max(1, Math.round(L / 3)), a = w / k; for (let q = 0; q < k; q++) { const x = -w / 2 + a * (q + .5), o = a * .46, col = tipo === 1 ? '#1f55a8' : '#1e7a4b', rayas = tipo === 1 ? 1 : 6;
        for (let f = 0; f < rayas; f++) { const xa = x - o + 2 * o * f / rayas, xb = x - o + 2 * o * (f + 1) / rayas, cc = f % 2 ? '#e8e6de' : col; m.cara([[xb, 2.62, .40], [xa, 2.62, .40], [xa, 1.98, -.55], [xb, 1.98, -.55]], cc).cara([[xb, 1.98, -.55], [xa, 1.98, -.55], [xa, 1.80, -.57], [xb, 1.80, -.57]], cc); } } }
      m.fin();
    }
    const dentroCerca = e.x > cx0 && e.x < cx1 && e.z > cz0 && e.z < cz1;
    if (Math.abs(ar) > 55 && dentroCerca && e.s < (barrio ? .62 : .34) && e.pl < 5) { // castilletes de azotea, depósitos y antenas
      const poly = []; for (let i = 0; i < e.m; i++) poly.push([e.v[i * 2], e.v[i * 2 + 1]]);
      if (P.dentro(poly, e.x, e.z)) { const g = Math.atan2(-(e.v[3] - e.v[1]), e.v[2] - e.v[0]); m.en(e.x, e.techo, e.z, g); if (e.s < .42) m.caja(0, 0, 0, 3 + e.s * 2, 2.35, 2.5, '#dedbd1', 0, '#b9a48c').caja(.4, .05, 1.27, .8, 1.9, .04, '#4a3a2c');
        if (e.s > .2 && barrio) m.tubo(2.4, .5, .8, .45, .45, 1.1, 8, '#b7b5ae'); if (e.s * 7 % 1 < .5) { m.barra([-1, 0, -.6], [-1, 4.2, -.6], .035, '#8b8b88').barra([-1.5, 4, -.6], [-.4, 4, -.6], .03, '#8b8b88').barra([-1.2, 3.7, -.6], [-.7, 3.7, -.6], .03, '#8b8b88'); } m.fin(); }
    }
  }

  // muelle de Olaso: pasarela verde sobre pilotes y cabeza en T
  const verde = '#3f7a66', H = 1.75, pas = P.MUELLE.pasarela, tramo = (a, b, w, h0, h1) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * w / 2, nz = ux * w / 2, p = (q, s, h) => [q[0] + nx * s, h, q[1] + nz * s];
    m.cara([p(a, -1, h0), p(a, 1, h0), p(b, 1, h1), p(b, -1, h1)].reverse(), '#56806f').cara([p(a, -1, h0 - .3), p(b, -1, h1 - .3), p(b, -1, h1), p(a, -1, h0)], verde).cara([p(a, 1, h0 - .3), p(b, 1, h1 - .3), p(b, 1, h1), p(a, 1, h0)], verde);
    for (const s of [-1, 1]) { for (const k of [.5, 1.05]) m.barra(p(a, s, h0 + k), p(b, s, h1 + k), .055, verde); const n = Math.max(1, Math.round(L / 2)); for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + ux * L * t + nx * s, z = a[1] + uz * L * t + nz * s, h = h0 + (h1 - h0) * t; m.barra([x, h, z], [x, h + 1.05, z], .05, verde); if (i % 3 === 0) m.barra([x, Math.min(-2.5, y(x, z) - 1), z], [x, h - .1, z], .26, '#4c5a52'); } } };
  const hb = y(...pas[0]) + .2; pas.forEach((a, i) => { if (i < pas.length - 1) tramo(a, pas[i + 1], 2.5, i ? H : hb, H); }); tramo(...P.MUELLE.cabeza, 3.6, H - .55, H - .55);
  { const [a, b] = P.MUELLE.rampa; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * 2.6, nz = (b[0] - a[0]) / L * 2.6; m.cara([[a[0] - nx, y(...a) + .2, a[1] - nz], [a[0] + nx, y(...a) + .2, a[1] + nz], [b[0] + nx, hb, b[1] + nz], [b[0] - nx, hb, b[1] - nz]].reverse(), '#b9b4a8'); }
  for (const t of [.05, .35, .65, .95]) { const [a, b] = P.MUELLE.cabeza, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; m.tubo(x, -3, z + 1.9, .22, .22, 5.2, 8, '#3a3f3c'); }

  // playa: sombrillas de brezo y parasoles
  for (const [x, z] of P.SOMBRILLAS) { const h = y(x, z); m.barra([x, h, z], [x, h + 2.3, z], .09, '#5a4329').tubo(x, h + 1.85, z, 1.45, .06, .75, 9, r() < .5 ? '#7d6644' : '#8a7350', 0, false); }
  const cp = ['#c8372d', '#2b67b1', '#e8e4d8', '#e0a02a', '#3f8f6a']; for (const [x, z] of P.PARASOLES) { const h = y(x, z), c = cp[Math.floor(r() * 5)]; m.barra([x, h, z], [x, h + 2, z], .05, '#dddddd').tubo(x, h + 1.7, z, 1.05, .05, .42, 8, c, 0, false).caja(x + 1, h, z + .4, .7, .32, 1.8, '#e6e2d6'); }

  // velas de sombra del jardín junto al varadero y tapia del varadero
  for (const [x, z] of [[-101, 47], [-96, 41], [-91, 36], [-94, 48], [-88, 43], [-84, 39]]) { const h = y(x, z) + 2.6; m.cara([[x - 3, h + .7, z], [x, h - .3, z + 2.8], [x + 3, h + .7, z], [x, h - .3, z - 2.8]], '#eceae2'); for (const [a, b] of [[-3, 0], [3, 0]]) m.barra([x + a, h - 2.7, z + b], [x + a, h + .7, z + b], .1, '#cfcac0'); }
  for (const q of P.porLinea([[-99, 7], [-52, -36.5], [-20, -9], [-4, 7]], 4, 0)) m.en(q.x + q.dx * 2, y(q.x, q.z) - .2, q.z + q.dz * 2, Math.atan2(-q.dz, q.dx)).caja(0, 0, 0, 4.02, 1.7, .22, '#c9c3b4').fin();

  // puerto de Bonanza: solo muelle y dique, según OSM
  for (const p of P.PUERTO) { const h = 1.7; m.cara(p.map(q => [q[0], h, q[1]]), '#8f8b82').cara(p.map(q => [q[0], h, q[1]]).reverse(), '#8f8b82'); p.forEach((a, i) => { const b = p[(i + 1) % p.length]; m.cara([[a[0], -3, a[1]], [b[0], -3, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]], '#77736a'); }); }

  const g = m.geometria(), malla = new THREE.Mesh(g, matMalla('frente', { lado: THREE.DoubleSide })); malla.castShadow = malla.receiveShadow = true; malla.frustumCulled = false; malla.layers.enable(1); grupo.add(malla);
  grupo.add(faro()); return grupo;
}

function faro() { // Faro de Bonanza: fuste octogonal de ladrillo, franja de azulejo, linterna blanca y casa con remates albero
  const [x, z] = P.FARO, m = new Malla(), b = altura(x, z), lad = '#7f6050', o = .5;
  m.en(x, b, z, .3);
  m.tubo(0, 0, 0, 2.75, 2.7, .9, 8, '#d9b88f', 0, true, o).tubo(0, .9, 0, 2.35, 1.95, 13.4, 8, lad, 0, true, o);
  m.tubo(0, 14.3, 0, 2.02, 2.25, .22, 8, '#e9e6dc', 0, true, o).tubo(0, 14.52, 0, 2.2, 2.2, .95, 8, '#8fa0b6', 0, true, o).tubo(0, 15.47, 0, 2.36, 2.36, .2, 8, '#f0eee6', 0, true, o).tubo(0, 15.67, 0, 2.2, 2.2, .75, 8, '#e9e6dc', 0, true, o);
  m.tubo(0, 16.42, 0, 1.38, 1.38, 1.1, 14, '#efece4').tubo(0, 17.52, 0, 1.3, 1.3, 1.35, 14, '#3c4a52', .25).tubo(0, 18.87, 0, 1.52, 1.52, .16, 14, '#efece4');
  let r0 = 1.42; for (let k = 1; k <= 5; k++) { const a = k / 5 * Math.PI / 2, r1 = Math.cos(a) * 1.42, y0 = 19.03 + Math.sin((k - 1) / 5 * Math.PI / 2) * 1.0; m.tubo(0, y0, 0, r0, Math.max(r1, .1), 1.0 * (Math.sin(a) - Math.sin((k - 1) / 5 * Math.PI / 2)), 14, '#efece4', 0, k === 5); r0 = r1; }
  m.tubo(0, 20, 0, .28, .22, .5, 8, '#efece4').barra([0, 20.5, 0], [0, 21.9, 0], .05, '#2a2a2a').barra([-.6, 21.2, 0], [.6, 21.2, 0], .05, '#c79a35');
  for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; m.barra([Math.cos(a) * 1.33, 17.5, Math.sin(a) * 1.33], [Math.cos(a) * 1.33, 18.9, Math.sin(a) * 1.33], .06, '#e6e3da'); }
  m.caja(0, 11.2, -2.15, .85, 1.7, .5, '#e9e6dc').caja(0, 11.5, -2.42, .6, 1.15, .04, '#2a343a'); // mirador acristalado
  for (const a of [.9, 2.5, 4.1]) m.en(0, 0, 0, a).caja(0, 11.4, -2.02, .62, 1.35, .12, '#dfe4e2').caja(0, 11.5, -2.09, .46, 1.1, .02, '#27333a').fin();
  m.fin();
  const g = m.geometria(), f = new THREE.Mesh(g, matMalla('faro', { color: `if (vC.r > vC.b * 2.2 && vC.r < .4 && vC.r > .15) { float hy = vMundo.y / .16, lj = abs(fract(hy) - .5), fw = fwidth(hy); diffuseColor.rgb *= (.78 + .5 * texture2D(tRuido, vec2(vMundo.x + vMundo.z, floor(hy) * .37) * .21).r) * (1. + .32 * smoothstep(.40, .47, lj) * (1. - smoothstep(.3, .9, fw))); }` }));
  f.castShadow = f.receiveShadow = true; f.layers.enable(1); return f;
}
