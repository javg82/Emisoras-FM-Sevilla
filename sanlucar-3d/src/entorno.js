// Cielo, sol, luna, niebla y las tres horas del día.
import * as THREE from 'three';
import { G } from './comun.js';

const dir = (az, alt) => { const a = az * Math.PI / 180, h = alt * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h)); };
const c = (r, g, b) => new THREE.Color(r, g, b); // lineal

// Azimuts reales de verano: tarde de junio (~19:30), ocaso hacia el oeste-noroeste (sobre la punta de Malandar) y luna alta de poniente.
export const HORAS = {
  dia: { sol: dir(277, 33), luz: c(1, .93, .82), fuerza: 3.9, arriba: c(.66, .78, 1), abajo: c(.82, .69, .52), amb: 2.75,
    cenit: c(.045, .17, .56), horiz: c(.52, .70, .88), halo: c(.55, .50, .40), disco: 40, nubes: c(1.25, 1.27, 1.3), nubeS: c(.62, .70, .82), nub: .42,
    niebla: c(.54, .70, .87), densidad: .000060, rio: c(.150, .175, .125), mar: c(.022, .105, .135), brilloAgua: 1, expo: .82, noche: 0 },
  atardecer: { sol: dir(289, 8), luz: c(1, .60, .30), fuerza: 3.8, arriba: c(.66, .56, .68), abajo: c(.52, .38, .32), amb: 2.6,
    cenit: c(.070, .13, .36), horiz: c(.50, .32, .31), halo: c(1.75, .62, .12), disco: 26, nubes: c(.95, .40, .27), nubeS: c(.20, .14, .23), nub: .50,
    niebla: c(.44, .29, .28), densidad: .000078, rio: c(.135, .115, .110), mar: c(.060, .070, .100), brilloAgua: 1.25, expo: .92, noche: .28 },
  noche: { sol: dir(292, 27), luz: c(.42, .56, .95), fuerza: .55, arriba: c(.10, .16, .36), abajo: c(.05, .06, .09), amb: 1.0,
    cenit: c(.0030, .0070, .024), horiz: c(.020, .030, .062), halo: c(.05, .07, .12), disco: 6, nubes: c(.030, .038, .062), nubeS: c(.010, .014, .028), nub: .34,
    niebla: c(.017, .026, .054), densidad: .000072, rio: c(.0040, .0062, .0100), mar: c(.0024, .0052, .0110), brilloAgua: .5, expo: 1.25, noche: 1 },
};

export const uC = {
  uSol: { value: new THREE.Vector3() }, uLuz: { value: new THREE.Color() }, uCenit: { value: new THREE.Color() }, uHoriz: { value: new THREE.Color() },
  uHalo: { value: new THREE.Color() }, uNubes: { value: new THREE.Color() }, uNubeS: { value: new THREE.Color() }, uNub: { value: 0 }, uDisco: { value: 1 },
  uRio: { value: new THREE.Color() }, uMar: { value: new THREE.Color() }, uNiebla: { value: new THREE.Color() }, uDens: { value: 0 }, uBrilloAgua: { value: 1 },
  uNoche: G.uNoche, uT: G.uT, tRuido: G.tRuido,
};

const CIELO = /* glsl */`
uniform vec3 uSol, uLuz, uCenit, uHoriz, uHalo, uNubes, uNubeS; uniform float uNub, uDisco, uNoche, uT; uniform sampler2D tRuido;
float hh(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
vec3 cielo(vec3 d){
  float y = max(d.y, 0.), s = max(dot(d, uSol), 0.);
  vec3 col = mix(uHoriz, uCenit, 1. - exp(-y * 3.6));
  float az = max(dot(normalize(d.xz + 1e-5), normalize(uSol.xz)), 0.);
  col += uHalo * (pow(s, 5.) * .22 + pow(s, 28.) * .42 + pow(s, 260.) * 1.2) + uHalo * pow(az, 5.) * exp(-y * 8.) * .30;
  // estrellas
  if (uNoche > .3) { vec3 g = d * 190., q = floor(g); float e = hh(q); vec3 f = fract(g) - .5;
    col += step(.989, e) * smoothstep(.34, .0, length(f)) * vec3(.85, .92, 1.) * (hh(q + 7.) * .9 + .12) * smoothstep(.02, .25, d.y) * (uNoche - .3) * 1.3; }
  // nubes
  if (d.y > .008) { vec2 p = d.xz / (d.y + .16);
    float n = texture2D(tRuido, p * .085 + uT * .00035).r * .68 + texture2D(tRuido, p * .27 - uT * .0005).g * .32;
    float k = smoothstep(.62 - uNub * .22, .80 - uNub * .06, n) * smoothstep(.008, .15, d.y);
    float lado = smoothstep(.50, .85, texture2D(tRuido, p * .085 + uT * .00035 + uSol.xz * .02).r);
    vec3 nb = mix(uNubes, uNubeS, lado * .8) + uHalo * pow(s, 9.) * .75; col = mix(col, nb, k * .86); }
  // sol o luna
  float r = uNoche > .6 ? .99991 : .99994; col += uLuz * uDisco * smoothstep(r - .00003, r + .00002, dot(d, uSol));
  return col;
}`;

export function creaEntorno(scene) {
  const sol = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  sol.castShadow = true; sol.shadow.bias = -.0004; sol.shadow.normalBias = .35; sol.shadow.intensity = .92;
  sol.layers.enable(1); hemi.layers.enable(1); scene.add(sol, sol.target, hemi);
  scene.fog = new THREE.FogExp2(0xffffff, .0001);
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
    uniforms: uC, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); p.z = p.w * .9999; gl_Position = p; }',
    fragmentShader: `varying vec3 d; ${CIELO}\nvoid main(){ gl_FragColor = vec4(cielo(normalize(d)), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  }));
  cupula.frustumCulled = false; cupula.renderOrder = -10; cupula.layers.enable(1); scene.add(cupula);

  const est = {}; const A = {};
  for (const k in HORAS.dia) { const v = HORAS.dia[k]; est[k] = v.clone ? v.clone() : v; A[k] = est[k].clone ? est[k].clone() : est[k]; }
  const aplica = renderer => {
    uC.uSol.value.copy(est.sol).normalize(); uC.uLuz.value.copy(est.luz); uC.uCenit.value.copy(est.cenit); uC.uHoriz.value.copy(est.horiz); uC.uHalo.value.copy(est.halo);
    uC.uNubes.value.copy(est.nubes); uC.uNubeS.value.copy(est.nubeS); uC.uNub.value = est.nub; uC.uDisco.value = est.disco; uC.uRio.value.copy(est.rio); uC.uMar.value.copy(est.mar);
    uC.uNiebla.value.copy(est.niebla); uC.uDens.value = est.densidad; uC.uBrilloAgua.value = est.brilloAgua; G.uNoche.value = est.noche; G.uCielo.value.copy(est.horiz);
    sol.color.copy(est.luz); sol.intensity = est.fuerza; hemi.color.copy(est.arriba); hemi.groundColor.copy(est.abajo); hemi.intensity = est.amb;
    scene.fog.color.copy(est.niebla); scene.fog.density = est.densidad; renderer.toneMappingExposure = est.expo;
  };
  let hacia = HORAS.dia, t = 1, dur = 1;
  return {
    sol, cupula,
    pon(hora, seg, renderer) { for (const k in est) est[k].copy ? A[k].copy(est[k]) : A[k] = est[k]; hacia = HORAS[hora]; t = 0; dur = seg; if (!seg) { t = 1; this.mezcla(1); aplica(renderer); } },
    mezcla(f) { for (const k in est) { const a = A[k], b = hacia[k]; if (typeof b === 'number') est[k] = a + (b - a) * f; else est[k].copy(a).lerp(b, f); } },
    avanza(dt, renderer) { if (t >= 1) return false; t = Math.min(1, t + dt / dur); this.mezcla(t * t * (3 - 2 * t)); aplica(renderer); return true; },
  };
}
