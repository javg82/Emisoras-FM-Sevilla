// Agua con reflejo plano propio (basado en la idea de Water.js de three, MIT), color de río a mar y espuma de orilla.
import * as THREE from 'three';
import { G, olas } from './comun.js';
import { uC } from './entorno.js';

export function creaAgua(scene) {
  const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 0 });
  const esp = new THREE.PerspectiveCamera(); esp.layers.set(1);
  const mt = { value: new THREE.Matrix4() };
  const mat = new THREE.ShaderMaterial({
    transparent: true, fog: false,
    uniforms: { ...uC, tEspejo: { value: rt.texture }, uMT: mt, tOlas: { value: olas() }, tAltC: G.tAltC, tAltM: G.tAltM, bC: G.bC, bM: G.bM },
    vertexShader: 'uniform mat4 uMT; varying vec4 vE; varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vE = uMT * w; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D tEspejo, tOlas, tAltC, tAltM, tRuido; uniform vec4 bC, bM; uniform float uT, uNoche, uDens, uBrilloAgua;
      uniform vec3 uSol, uLuz, uRio, uMar, uNiebla, uHoriz, uCenit; varying vec4 vE; varying vec3 vP;
      vec2 enCaja(vec2 p, vec4 b){ return (p - b.xy) / (b.zw - b.xy); }
      float borde(vec2 u){ vec2 e = min(u, 1. - u); return smoothstep(0., .01, min(e.x, e.y)); }
      void main(){
        vec2 p = vP.xz; vec3 v = cameraPosition - vP; float d = length(v); v /= d;
        vec2 uc = enCaja(p, bC), um = enCaja(p, bM);
        float hm = mix(-4., texture2D(tAltM, um).r, borde(um)), h = mix(hm, texture2D(tAltC, uc).r, borde(uc)), prof = -h;
        // oleaje: rizado corto cerca, ondas largas lejos
        vec2 co = vec2(.30, -.16) * uT; // corriente
        vec2 n1 = texture2D(tOlas, (p + co * 2.) / 21.).rg - .5, n2 = texture2D(tOlas, (p.yx * vec2(1., -1.) - co * 3.1) / 47.).rg - .5, n3 = texture2D(tOlas, (p - co * 5.) / 173.).rg - .5, n4 = texture2D(tOlas, (p + co * 9.) / 610.).rg - .5;
        float ce = 1. / (1. + d * .006);
        vec2 n = n1 * .85 * ce + n2 * .75 * mix(.35, 1., ce) + n3 * .6 + n4 * .45;
        float racha = texture2D(tRuido, p * .0011 + uT * .0012).r; n *= .22 + racha * .55;
        n *= smoothstep(-.1, 1.1, prof) * .8 + .2;
        vec3 N = normalize(vec3(n.x, 1., n.y)); float mir = max(dot(v, N), 0.);
        float fres = .02 + .98 * pow(1. - max(mir, .0), 5.); fres = min(fres, .80);
        // reflejo, estirado en vertical como hace el agua movida
        vec2 e = vE.xy / vE.w, des = n * vec2(.10, .16) * mix(1., .45, smoothstep(50., 900., d));
        vec3 R = vec3(0.); float w = 0.;
        for (int i = 0; i < 5; i++) { float k = (float(i) - 1.6) * .014; float q = 1. - abs(float(i) - 1.6) * .22; R += texture2D(tEspejo, clamp(e + des + vec2(0., k), .002, .998)).rgb * q; w += q; }
        R /= w;
        // cuerpo de agua: pardo verdoso en el río, verde azulado hacia la barra
        float mar = smoothstep(-700., -3600., p.x + (p.y + 500.) * -.25 + (texture2D(tRuido, p * .0004).r - .5) * 1500.);
        vec3 cuerpo = mix(uRio, uMar, mar) * (.82 + .5 * texture2D(tRuido, p * .0021).g) * (.75 + .5 * max(uSol.y, .2));
        cuerpo = mix(cuerpo * 1.55 + uRio * .35, cuerpo, smoothstep(0., 2.6, prof));
        vec3 c = mix(cuerpo, R, fres);
        // centelleo del sol o la luna
        vec3 r = reflect(-v, normalize(vec3(n.x * 1.25, 1., n.y * 1.25))); float s = max(dot(r, uSol), 0.);
        c += uLuz * uBrilloAgua * (pow(s, 900.) * 9. + pow(s, 130.) * .85) * smoothstep(-.02, .06, uSol.y);
        // espuma de orilla
        float on = sin(uT * .55 + texture2D(tRuido, p * .012).r * 9.) * .5 + .5, lin = .10 + on * .20;
        float es = smoothstep(.09, .0, abs(prof - lin)) * smoothstep(.36, .62, texture2D(tRuido, p * .19 + uT * .01).r + .12) + smoothstep(.10, .0, prof) * .35;
        float al = smoothstep(.0, .30, prof) * .94; al = mix(al, 1., smoothstep(.5, 1.4, prof));
        vec3 esp = (uHoriz * .75 + uLuz * .35 * max(uSol.y, .15) * (1. - uNoche * .7)) * 1.05; c = mix(c, esp, clamp(es, 0., 1.) * .72); al = max(al, clamp(es, 0., 1.) * .7);
        float f = 1. - exp(-uDens * uDens * d * d); c = mix(c, uNiebla, f); al *= 1. - smoothstep(20000., 36000., d);
        gl_FragColor = vec4(c, al);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const g = new THREE.PlaneGeometry(80000, 80000, 24, 24); g.rotateX(-Math.PI / 2);
  const agua = new THREE.Mesh(g, mat); agua.frustumCulled = false; agua.renderOrder = 5; scene.add(agua);

  const plano = new THREE.Plane(), nor = new THREE.Vector3(0, 1, 0), clip = new THREE.Vector4(), q = new THREE.Vector4(), S = new THREE.Matrix4().makeScale(1, -1, 1), cero = new THREE.Vector3();
  agua.tamano = (w, h) => rt.setSize(w, h);
  agua.refleja = (renderer, camera) => {
    // cámara simétrica respecto al plano y=0 (con el eje vertical también invertido para no dar la vuelta a las caras)
    const m = camera.matrixWorld, dirv = new THREE.Vector3(0, 0, -1).transformDirection(m), arr = new THREE.Vector3(0, 1, 0).transformDirection(m), pos = new THREE.Vector3().setFromMatrixPosition(m);
    esp.position.set(pos.x, -pos.y, pos.z); esp.up.set(-arr.x, arr.y, -arr.z); esp.lookAt(pos.x + dirv.x, -pos.y - dirv.y, pos.z + dirv.z); esp.far = camera.far; esp.updateMatrixWorld();
    esp.projectionMatrix.copy(camera.projectionMatrix);
    mt.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(esp.projectionMatrix).multiply(esp.matrixWorldInverse);
    // plano de corte oblicuo: nada sumergido entra en el reflejo
    plano.setFromNormalAndCoplanarPoint(nor, cero).applyMatrix4(esp.matrixWorldInverse); clip.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant + .05);
    const P = esp.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); clip.multiplyScalar(2 / clip.dot(q));
    P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1; P[14] = clip.w; esp.projectionMatrixInverse.copy(esp.projectionMatrix).invert();
    const antes = renderer.getRenderTarget(), sm = renderer.shadowMap.autoUpdate, nu = renderer.shadowMap.needsUpdate; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    agua.visible = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, esp); renderer.setRenderTarget(antes); agua.visible = true;
    renderer.shadowMap.autoUpdate = sm; renderer.shadowMap.needsUpdate = nu;
  };
  return agua;
}
