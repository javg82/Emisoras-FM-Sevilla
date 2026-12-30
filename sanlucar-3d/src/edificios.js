// Edificios: huella y plantas del IGN, extruidos. Las fachadas (huecos, rejas, zócalos, luces) se dibujan en el sombreador.
import * as THREE from 'three';
import { D, U, CERCA, MEDIO, altura } from './datos.js';
import { parchea, BRILLO_CALLE } from './comun.js';
import { MURETE, distLinea } from './lugar.js';

const FACHADA = /* glsl */`
varying vec2 vF; flat varying vec4 vQ; flat varying vec2 vD; // u, v, largo, alto · semilla, plantas, clase (0 lejos, 1 cerca, 2 barrio, 3 primera línea, 4 nave)
float caja(vec2 p, vec2 c, vec2 m, vec2 w){ vec2 d = abs(p - c) - m; vec2 a = 1. - smoothstep(-w, w, d); return a.x * a.y; }
vec3 paleta(float h, bool barrio, bool bloque){
  vec3 cal = vec3(.86, .85, .81);
  if (bloque) return h < .5 ? vec3(.74, .62, .49) : h < .8 ? vec3(.80, .74, .64) : cal;
  if (barrio) return h < .80 ? cal : h < .88 ? vec3(.78, .70, .56) : h < .94 ? vec3(.83, .79, .70) : vec3(.80, .60, .30);
  return h < .64 ? cal : h < .78 ? vec3(.81, .76, .65) : h < .88 ? vec3(.78, .62, .38) : h < .95 ? vec3(.75, .56, .44) : vec3(.72, .72, .70);
}
vec3 remate(float h){ return h < .34 ? vec3(.70, .42, .10) : h < .58 ? vec3(.46, .13, .07) : h < .72 ? vec3(.10, .20, .42) : h < .84 ? vec3(.36, .35, .33) : vec3(.84, .83, .79); }
float gLuz; vec3 gLuzC;`;

const COLOR = /* glsl */`
gLuz = 0.; gLuzC = vec3(1., .70, .36);
if (vD.y < 0.) { // cubierta: el color real de la ortofoto
  vec3 o = orto(vMundo.xz); diffuseColor.rgb = o * (.92 + .22 * texture2D(tRuido, vMundo.xz * .23).r);
} else {
  float s = vQ.x, L = vD.x, A = vD.y, pl = floor(vQ.y + .5); bool barrio = vQ.z > 1.5 && vQ.z < 3.5, frente = barrio && vQ.z > 2.5, nave = vQ.z > 3.5, bloque = vQ.z > .5 && vQ.z < 1.5 && pl > 3.5;
  vec2 uv = vF; vec2 w = max(fwidth(uv) * .75, vec2(.004)); float lejos = smoothstep(.35, 1.1, max(w.x, w.y));
  vec3 pared = nave ? mix(vec3(.80, .79, .74), vec3(.62, .60, .55), h11(s + 3.)) : paleta(h11(s), barrio, bloque), rem = remate(h11(s + 1.7));
  float mancha = texture2D(tRuido, vec2(uv.x * .05 + s * 7., uv.y * .035)).r, chorr = texture2D(tRuido, vec2(uv.x * .6 + s, uv.y * .02)).g;
  vec3 c = pared * (.90 + .20 * mancha) * (1. - .16 * smoothstep(.55, .85, chorr) * smoothstep(A - 2.2, A, uv.y));
  float hr = h11(s + 5.3), alturaP = 3.05;
  if (!nave) {
    float zoc = hr < .42 ? .95 : hr < .6 ? .45 : 0.;                       // zócalo
    c = mix(c, rem * (.9 + .2 * mancha), (1. - smoothstep(zoc - w.y, zoc + w.y, uv.y)) * step(.01, zoc));
    if (hr > .22) { float cor = caja(uv, vec2(L * .5, A - .62), vec2(L, .10), w); if (pl > 1.5 && hr > .5) cor = max(cor, caja(uv, vec2(L * .5, alturaP), vec2(L, .09), w)); c = mix(c, h11(s + 8.) < .55 ? rem : pared * 1.04, cor); }
    float planta = floor(uv.y / alturaP), fv = uv.y - planta * alturaP;
    float ciega = step(h11(s * 3. + floor(L * 7.3)), barrio ? .10 : .22);  // medianeras sin huecos
    if (L > 2.3 && planta < pl && ciega < .5) {
      float nb = max(1., floor(L / (barrio ? 2.55 : 2.95))), bw = L / nb, b = floor(uv.x / bw), fu = uv.x - (b + .5) * bw, h = h21(vec2(b + s * 91., planta + s * 37.)), h2 = h11(h * 91.7 + s);
      bool bajo = planta < .5, local = bajo && frente, puerta = bajo && !local && h < .30, cochera = bajo && !local && !puerta && h > .90 && bw > 2.6, balcon = !bajo && (frente || barrio ? h11(s + 12.) < .72 : h11(s + 12.) < .38);
      vec2 cen = local ? vec2(0., 1.32) : puerta ? vec2(0., 1.08) : cochera ? vec2(0., 1.18) : balcon ? vec2(0., 1.24) : vec2(0., 1.62), med = local ? vec2(bw * .36, 1.22) : puerta ? vec2(.52, 1.08) : cochera ? vec2(1.18, 1.18) : balcon ? vec2(.58, 1.12) : vec2(.50 + .16 * h2, .66);
      vec2 q = vec2(fu, fv); float hueco = caja(q, cen, med, w), marco = caja(q, cen, med + .15, w) - hueco, dentro = caja(q, cen, med - .07, w);
      if (hr > .45) c = mix(c, rem, marco * .85); else c = mix(c, pared * 1.08, marco * .6);
      vec3 madera = h2 < .4 ? vec3(.16, .08, .035) : h2 < .6 ? vec3(.035, .11, .07) : h2 < .75 ? vec3(.04, .08, .17) : vec3(.50, .49, .46);
      vec3 vidrio = mix(vec3(.018, .024, .030), uCielo * .34, .35 + .3 * h2);
      float baja = h2 > .52 && !local ? smoothstep(-.02, .02, q.y - (cen.y + med.y - (h2 - .45) * 2.6 * med.y)) : 0.; // persiana
      vec3 pers = vec3(.60, .58, .53) * (.86 + .14 * sin(q.y * 62.) * (1. - smoothstep(.02, .06, w.y)));
      float cruz = 1. - caja(vec2(abs(fract(q.x / (med.x) + .5) - .5) * med.x, 0.), vec2(0.), vec2(.028, 1.), w);
      vec3 ven = puerta ? madera : cochera ? vec3(.42, .43, .42) : mix(mix(madera * 1.2, vidrio, dentro * cruz), pers, baja * dentro);
      if (bajo && !local && !puerta && !cochera) ven = mix(ven, vec3(.02), (1. - smoothstep(.022, .022 + w.x * 1.4, abs(fract(q.x / .15) - .5) * .15)) * (1. - smoothstep(.02, .10, w.x)) * .9); // reja
      float sombra = caja(q, cen + vec2(0., med.y - .09), vec2(med.x, .09), w); ven *= 1. - .5 * sombra;
      c = mix(c, ven, hueco);
      float enc = local ? 1. : step(barrio ? .50 : .66, h21(vec2(b * 3.1 + s * 17., planta * 5.3 + s * 71.)));
      gLuz = enc * dentro * (puerta || cochera ? 0. : 1.) * (1. - baja * .92) * (.45 + .75 * h2); gLuzC = h2 < .82 ? vec3(1., .66, .32) : vec3(.72, .84, 1.);
    }
    // de lejos los huecos se promedian para que no parpadeen
    vec3 media = pared * .80 + vec3(.012, .015, .018); c = mix(c, media, lejos); gLuz = mix(gLuz, .055, lejos);
  } else c *= .94 + .06 * step(.5, fract(uv.x / 5.));
  c *= mix(.72, 1., smoothstep(-.2, .8, uv.y)); // pie de muro
  if (!gl_FrontFacing) c = pared * .86;
  diffuseColor.rgb = c;
}`;

export function creaEdificios() {
  const grupo = new THREE.Group(), n = D.en.length, trozos = new Map();
  const [cx0, cz0, cx1, cz1] = CERCA, [mx0, mz0, mx1, mz1] = MEDIO;
  // reparto en trozos para poder descartar los que no se ven
  let o = 0, ax = 0, az = 0; const lista = [];
  for (let i = 0; i < n; i++) {
    const m = D.en[i], v = new Float32Array(m * 2); let sx = 0, sz = 0;
    for (let k = 0; k < m; k++, o += 2) { ax += D.exy[o]; az += D.exy[o + 1]; v[k * 2] = ax * U; v[k * 2 + 1] = az * U; sx += v[k * 2]; sz += v[k * 2 + 1]; }
    const cer = D.ef[i] & 1; sx /= m; sz /= m;
    const k = cer ? `c${Math.floor((sx - cx0) / (cx1 - cx0) * 4)}_${Math.floor((sz - cz0) / (cz1 - cz0) * 3)}` : `m${Math.floor((sx - mx0) / (mx1 - mx0) * 7)}_${Math.floor((sz - mz0) / (mz1 - mz0) * 7)}`;
    const e = { v, m, alto: D.ea[i] / 10, f: D.ef[i] & 15, pl: D.ef[i] >> 4, s: (i * .61803) % 1, x: sx, z: sz }; lista.push(e);
    if (e.f & 2 && !(e.f & 4) && sx > 45 && sx < 392) { let d = 1e9; for (let q = 0; q < m; q++) d = Math.min(d, distLinea(MURETE, v[q * 2], v[q * 2 + 1])); e.frente = d < 19; }
    (trozos.get(k) ?? trozos.set(k, []).get(k)).push(e);
  }
  const mat = (lado, clave) => parchea(new THREE.MeshLambertMaterial({ side: lado }), { clave,
    pv: 'attribute vec4 aF; attribute vec4 aQ; varying vec2 vF; flat varying vec4 vQ; flat varying vec2 vD;', v: 'vF = aF.xy; vD = aF.zw; vQ = vec4(aQ.x, aQ.yzw * 255.);', pf: FACHADA, color: COLOR,
    brillo: BRILLO_CALLE + 'totalEmissiveRadiance += gLuzC * gLuz * smoothstep(.15, .8, uNoche) * 1.5;' });
  const mC = mat(THREE.DoubleSide, 'edif'), mL = mat(THREE.FrontSide, 'edif');
  mC.shadowSide = THREE.DoubleSide;
  for (const [k, es] of trozos) {
    const cer = k[0] === 'c'; let nv = 0; for (const e of es) nv += e.m * 5;
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), F = new Float32Array(nv * 4), Q = new Uint8Array(nv * 4), I = []; let p = 0;
    const pon = (x, y, z, nx, ny, nz, a, b, c, d, e) => { P[p * 3] = x; P[p * 3 + 1] = y; P[p * 3 + 2] = z; N[p * 4] = nx * 127; N[p * 4 + 1] = ny * 127; N[p * 4 + 2] = nz * 127;
      F[p * 4] = a; F[p * 4 + 1] = b; F[p * 4 + 2] = c; F[p * 4 + 3] = d; Q[p * 4] = e.s * 255; Q[p * 4 + 1] = e.pl; Q[p * 4 + 2] = e.f & 4 ? 4 : e.frente ? 3 : e.f & 2 ? 2 : e.f & 1; return p++; };
    for (const e of es) {
      let ymin = 1e9, ymed = 0; for (let i = 0; i < e.m; i++) { const y = altura(e.v[i * 2], e.v[i * 2 + 1]); ymin = Math.min(ymin, y); ymed += y / e.m; }
      const pretil = cer && !(e.f & 4) ? .45 + e.s * .55 : 0, techo = ymed + e.alto, coron = techo + pretil, con = []; e.techo = techo; e.suelo = ymed;
      for (let i = 0; i < e.m; i++) {
        const j = (i + 1) % e.m, x0 = e.v[i * 2], z0 = e.v[i * 2 + 1], x1 = e.v[j * 2], z1 = e.v[j * 2 + 1], dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || .01, nx = dz / L, nz = -dx / L, A = coron - ymed;
        const a = pon(x0, ymin - .3, z0, nx, 0, nz, 0, ymin - .3 - ymed, L, A, e), b = pon(x1, ymin - .3, z1, nx, 0, nz, L, ymin - .3 - ymed, L, A, e), c = pon(x1, coron, z1, nx, 0, nz, L, A, L, A, e), d = pon(x0, coron, z0, nx, 0, nz, 0, A, L, A, e);
        I.push(a, c, b, a, d, c); con.push(new THREE.Vector2(x0, z0));
      }
      const b0 = p; for (let i = 0; i < e.m; i++) pon(e.v[i * 2], techo, e.v[i * 2 + 1], 0, 1, 0, 0, 0, 0, -1, e);
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(con, [])) { // caras hacia arriba
        const A = con[a], B = con[b], C = con[c], giro = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x); giro > 0 ? I.push(b0 + a, b0 + c, b0 + b) : I.push(b0 + a, b0 + b, b0 + c);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    g.setAttribute('aF', new THREE.BufferAttribute(F, 4)); g.setAttribute('aQ', new THREE.BufferAttribute(Q, 4, true)); g.setIndex(I);
    const m = new THREE.Mesh(g, cer ? mC : mL); m.receiveShadow = cer; m.castShadow = cer; g.computeBoundingSphere(); const bs = g.boundingSphere.center; if (cer || (bs.x > 850 && bs.z < -250)) m.layers.enable(1); grupo.add(m);
  }
  grupo.lista = lista; return grupo;
}
