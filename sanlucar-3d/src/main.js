import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { D, U, altura, azar } from './datos.js';
import { G, preparaTexturas } from './comun.js';
import { creaEntorno, uC } from './entorno.js';
import { creaTerreno } from './terreno.js';
import { creaAgua } from './agua.js';
import { creaEdificios } from './edificios.js';
import { creaFrente, farolas } from './frente.js';
import { creaBarcas } from './barcos.js';
import { creaVegetacion } from './vegetacion.js';
import { Malla, matMalla } from './malla.js';
import { FARO } from './lugar.js';

const $ = s => document.querySelector(s), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, tactil = matchMedia('(pointer: coarse)').matches;
const lienzo = $('#lienzo');

// cámara y punto de mira de cada vista
const VISTAS = {
  barrio: [[-188, 47, -2], [58, 0, -148]], paseo: [[213, 3.6, -112.6], [150, 3.3, -78]], rio: [[20, 5.5, -215], [122, 4, -52]],
  donana: [[215, 118, 190], [-60, 0, -330]], faro: [[1408, 5.5, -1497], [1461, 10.5, -1531]], barra: [[1050, 780, 950], [-520, 0, -560]],
};
const ROTULOS = [['Bajo de Guía', 135, 15, -52, 1500], ['Muelle de Olaso', -47, 12, -127, 900], ['Parque Nacional de Doñana', -260, 24, -1090, 6000], ['Río Guadalquivir', -330, 2, -480, 4200], ['Punta de Malandar', -1560, 10, -650, 6000], ['Faro de Bonanza', FARO[0], 29, FARO[1], 4200], ['Bonanza', 1590, 22, -1130, 4200], ['Sanlúcar, Barrio Alto', 250, 60, 1650, 5000], ['Pabellón de Sanlúcar', -140, 20, 120, 700]];

async function arranca() {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' }); }
  catch { $('#carga').textContent = 'Este navegador no puede mostrar 3D (falta WebGL 2). Prueba con otro o activa la aceleración gráfica.'; return; }
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(46, 1, .5, 45000);
  const far = farolas(), farU = new Int16Array(far.length * 2); far.forEach(([x, z], i) => { farU[i * 2] = x / U; farU[i * 2 + 1] = z / U; });
  await preparaTexturas(Math.min(8, renderer.capabilities.getMaxAnisotropy()), farU);
  const pausa = () => new Promise(r => setTimeout(r)); // deja pintar el aviso de carga

  const ent = creaEntorno(scene); scene.add(creaTerreno()); await pausa();
  const edif = creaEdificios(); scene.add(edif); await pausa();
  scene.add(creaFrente(edif)); await pausa();
  const barcas = creaBarcas(); scene.add(barcas, creaVegetacion()); const agua = creaAgua(scene); await pausa();

  { // farolas del paseo: fuste negro y farol, como en las fotos
    const m = new Malla(); m.tubo(0, 0, 0, .13, .11, .5, 6, '#141517').tubo(0, .5, 0, .06, .05, 3.5, 6, '#141517', 0, false).tubo(0, 4.0, 0, .12, .23, .5, 4, '#ffd9a0', 7, false, .5).tubo(0, 4.5, 0, .30, .05, .26, 4, '#141517', 0, true, .5);
    const im = new THREE.InstancedMesh(m.geometria(), matMalla('farola'), far.length), M = new THREE.Matrix4(); far.forEach(([x, z], i) => im.setMatrixAt(i, M.makeTranslation(x, altura(x, z) + .1, z))); im.castShadow = true; im.frustumCulled = false; im.layers.enable(1); scene.add(im);
  }
  const brillos = resplandores(far, barcas.luces); scene.add(brillos); scene.add(gaviotas());

  const con = new OrbitControls(camera, lienzo);
  Object.assign(con, { enableDamping: !quieto, dampingFactor: .07, minDistance: 6, maxDistance: 5200, maxPolarAngle: 1.535, zoomToCursor: !tactil, screenSpacePanning: false, rotateSpeed: tactil ? .7 : .6, zoomSpeed: 1.1 });
  con.listenToKeyEvents(window); con.keyPanSpeed = 20;

  let ancho = 1, alto = 1, calidad = Math.min(devicePixelRatio || 1, tactil ? 1.75 : 2), cadaReflejo = 1;
  const mide = () => { ancho = innerWidth; alto = innerHeight; renderer.setPixelRatio(calidad); renderer.setSize(ancho, alto, false); camera.aspect = ancho / alto; camera.fov = ancho < alto ? 58 : 46; camera.updateProjectionMatrix();
    const k = Math.min(1, 1000 / Math.max(ancho, alto) / calidad) * calidad * .62; agua.tamano(Math.max(256, ancho * k | 0), Math.max(256, alto * k | 0)); brillos.material.uniforms.uAlto.value = alto * calidad; };
  addEventListener('resize', mide); mide();
  const tamSombra = tactil ? 1536 : 2048; ent.sol.shadow.mapSize.set(tamSombra, tamSombra);

  // --- vistas y horas ---
  let viaje = null; const encuadre = n => { const [c, t] = VISTAS[n].map(v => new THREE.Vector3(...v)); if (camera.aspect < 1 && n === 'barrio') t.set(96, 0, -118); // en vertical, que entren la playa y las casas
    if (camera.aspect < 1 && n !== 'paseo') c.sub(t).multiplyScalar(1 + (1 - camera.aspect) * .55).add(t); return [c, t]; };
  function vista(n, seg = quieto ? 0 : 2.4) { const [c, t] = encuadre(n); document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vista === n));
    if (!seg) { camera.position.copy(c); con.target.copy(t); con.update(); viaje = null; return; } viaje = { c0: camera.position.clone(), t0: con.target.clone(), c, t, k: 0, seg, sube: Math.min(500, camera.position.distanceTo(c) * .16) }; con.enabled = false; }
  function hora(h, seg = quieto ? 0 : 2.2) { ent.pon(h, seg, renderer); sucia = true; document.documentElement.dataset.hora = h; document.querySelectorAll('[data-hora-boton]').forEach(b => b.setAttribute('aria-pressed', b.dataset.horaBoton === h)); }
  let sucia = true;
  document.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => vista(b.dataset.vista)); document.querySelectorAll('[data-hora-boton]').forEach(b => b.onclick = () => hora(b.dataset.horaBoton));
  const suelta = () => { if (viaje) { viaje = null; con.enabled = true; } document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', 'false')); };
  lienzo.addEventListener('pointerdown', suelta); lienzo.addEventListener('wheel', suelta, { passive: true });
  const info = $('#info'); $('#abre-info').onclick = () => info.showModal(); info.addEventListener('click', e => { if (e.target === info) info.close(); });
  const rot = $('#rotulos'), bRot = $('#ver-rotulos'), etiq = ROTULOS.map(([t, x, y, z, lej]) => { const e = document.createElement('span'); e.textContent = t; rot.append(e); return { e, p: new THREE.Vector3(x, y, z), lej }; });
  bRot.onclick = () => { const v = rot.hidden; rot.hidden = !v; bRot.setAttribute('aria-pressed', v); };

  // --- sombras que siguen a la mirada ---
  const cen = new THREE.Vector3(1e9), nueva = new THREE.Vector3(); let radio = 0;
  function sombras() { const d = camera.position.distanceTo(con.target), R = Math.min(620, Math.max(70, d * .8)); nueva.copy(con.target); nueva.y = 0;
    if (!sucia && Math.abs(R / radio - 1) < .12 && nueva.distanceTo(cen) < radio * .1) return; if (Math.abs(R / radio - 1) >= .12 || !radio) radio = R; cen.copy(nueva); sucia = false;
    const s = ent.sol, dir = uC.uSol.value; s.target.position.copy(cen); s.position.copy(cen).addScaledVector(dir, 1500); const c = s.shadow.camera; c.left = c.bottom = -radio; c.right = c.top = radio; c.near = 200; c.far = 2800; c.updateProjectionMatrix(); s.shadow.normalBias = radio / 620 * .55 + .04; renderer.shadowMap.needsUpdate = true; }

  const reloj = new THREE.Timer(); reloj.connect(document); const v = new THREE.Vector3(); let cuadro = 0, suma = 0, cuenta = 0, usado = false; con.addEventListener('start', () => { usado = true; $('#pista').classList.add('fuera'); });
  function paso(t) {
    reloj.update(t); const dt = Math.min(.1, reloj.getDelta()); G.uT.value += quieto ? dt * .35 : dt; cuadro++;
    if (viaje) { const w = viaje; w.k = Math.min(1, w.k + dt / w.seg); const e = w.k < .5 ? 4 * w.k ** 3 : 1 - (-2 * w.k + 2) ** 3 / 2; camera.position.lerpVectors(w.c0, w.c, e); camera.position.y += Math.sin(e * Math.PI) * w.sube; con.target.lerpVectors(w.t0, w.t, e); camera.lookAt(con.target); if (w.k >= 1) { viaje = null; con.enabled = true; con.update(); } }
    else con.update();
    const T = con.target; v.copy(T); T.x = Math.min(2700, Math.max(-3400, T.x)); T.z = Math.min(2600, Math.max(-3300, T.z)); T.y = Math.max(T.y, 0); if (!viaje) { camera.position.x += T.x - v.x; camera.position.z += T.z - v.z; }
    camera.position.y = Math.max(camera.position.y, Math.max(0, altura(camera.position.x, camera.position.z)) + 1.5);
    const dist = camera.position.distanceTo(T), n = Math.min(14, Math.max(.35, Math.min(dist * .02, camera.position.y * .12))); if (Math.abs(n / camera.near - 1) > .05) { camera.near = n; camera.updateProjectionMatrix(); }
    if (ent.avanza(dt, renderer)) sucia = true;
    sombras(); camera.updateMatrixWorld(); renderer.info.reset();
    if (cuadro % cadaReflejo === 0) agua.refleja(renderer, camera);
    renderer.render(scene, camera);
    if (!rot.hidden) for (const o of etiq) { v.copy(o.p).project(camera); const d = camera.position.distanceTo(o.p), ve = v.z < 1 && Math.abs(v.x) < .97 && Math.abs(v.y) < .92 && d < o.lej && d > 45; o.e.style.opacity = ve ? Math.min(1, (o.lej - d) / o.lej * 4) : 0; if (ve) o.e.style.transform = `translate(${((v.x + 1) / 2 * ancho).toFixed(1)}px,${((1 - v.y) / 2 * alto).toFixed(1)}px) translate(-50%,-100%)`; }
    // si el equipo va justo, baja resolución antes que fluidez
    if (cuadro > 20 && !document.hidden && dt < .1) { suma += dt; if (++cuenta === 45) { const ms = suma / 45 * 1000; suma = cuenta = 0; if (ms > 27 && calidad > .8) { calidad = Math.max(.75, calidad * .82); cadaReflejo = 2; mide(); } } }
  }
  hora('dia', 0); vista('barrio', 0);
  window.sanlucar = { camera, con, vista, hora, renderer, scene, VISTAS, paso, uT: G.uT };
  paso(performance.now()); document.body.classList.add('lista'); $('#carga').remove(); renderer.setAnimationLoop(paso);
}

function resplandores(far, barcos) { // halos de farolas y luces del pueblo; también salen en el reflejo del río
  const p = [], c = [], s = [], r = azar(3), pon = (x, y, z, col, t) => { p.push(x, y, z); c.push(...col); s.push(t); };
  for (const [x, z] of far) pon(x, altura(x, z) + 4.35, z, [1, .66, .30], 2.3);
  for (let i = 0; i < D.l.length; i += 2) { const x = D.l[i] * U, z = D.l[i + 1] * U, b = r(); pon(x, altura(x, z) + 7, z, b < .82 ? [1, .62, .27] : [.86, .90, 1], 2.4 + r() * 1.4); }
  for (const [x, y, z] of barcos) pon(x, y, z, [1, .95, .85], 1.2);
  for (const [x, z] of [[-66, -110], [-46, -119], [-28, -127], [-20, -88], [-8, -66]]) pon(x, 4, z, [.9, 1, .92], 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNoche: G.uNoche, uAlto: { value: 800 }, uDens: uC.uDens },
    vertexShader: `attribute vec3 aC; attribute float aS; uniform float uAlto, uNoche, uDens; varying vec3 vC; void main(){ vec4 q = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * q; float d = length(q.xyz), t = uAlto * aS / max(d, 1.); gl_PointSize = clamp(t, 2.2, 90.); float f = exp(-uDens * uDens * d * d); vC = aC * f * smoothstep(.12, .75, uNoche) * min(1., .35 + t * .12); if (uNoche < .1) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = max(0., 1. - r); gl_FragColor = vec4(vC * (a * a * .42 + pow(a, 9.) * 2.6), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 8; o.layers.enable(1); return o;
}

function gaviotas() { // un puñado, dando vueltas sobre las barcas
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .28, 0, 0, -.32, .95, 0, -.02, 0, 0, .28, 0, 0, -.32, -.95, 0, -.02], 3)); g.setIndex([0, 2, 1, 3, 4, 5]);
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: G.uT, uNoche: G.uNoche }, vertexShader: `uniform float uT; attribute vec4 aV; varying float vL; void main(){ float w = uT * aV.w + aV.x * 6.28, a = uT * 5. + aV.x * 30.; vec3 p = position; float ala = sin(a) * (.35 + .35 * sin(uT * .5 + aV.x * 20.)); p.y += abs(p.x) * ala + abs(p.x) * .12; p.z -= p.x * p.x * .22; vL = .8 + .2 * step(0., p.x);
    vec3 f = vec3(-sin(w), 0., cos(w)), s = vec3(cos(w), 0., sin(w)); vec3 c = vec3(-60. + aV.y * 90., 16. + aV.z * 22. + sin(uT * .3 + aV.x * 9.) * 3., -170. + aV.x * 110. - 50.) + s * (26. + 40. * aV.z); vec3 q = c + s * p.x + vec3(0., p.y + p.x * .3, 0.) + f * p.z; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragmentShader: `uniform float uNoche; varying float vL; void main(){ gl_FragColor = vec4(vec3(.82, .83, .84) * vL * mix(1., .06, uNoche), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const r = azar(4), n = 11, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([r(), r() * 2 - 1, r(), .22 + r() * .2], i * 4); const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('aV', new THREE.InstancedBufferAttribute(a, 4)); ig.instanceCount = n;
  const o = new THREE.Mesh(ig, m); o.frustumCulled = false; return o;
}

arranca().catch(e => { console.error(e); const c = $('#carga'); if (c) c.textContent = 'No se ha podido montar la escena: ' + e.message; });
