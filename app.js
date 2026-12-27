{
const $ = id => document.getElementById(id);
const audio = new Audio();
audio.preload = "none";

const HLS = "application/vnd.apple.mpegurl";
const WAIT_MS = 12000;      // tiempo máximo para que una fuente empiece a sonar
const RETRIES = 4;          // reconexiones si se corta una emisora que ya sonaba

let cur = -1, src = 0, want = false, heard = false, tries = 0, run = 0;
let user = false, tab = 0, status = "idle", timer = 0, idle = 0, hls = null, sleepAt = 0, sleepT = 0;

const save = (k, v) => { try { localStorage.setItem("radio-" + k, v); } catch {} };
const load = k => { try { return localStorage.getItem("radio-" + k); } catch { return null; } };

/* ---------- dibujo ---------- */
// Orden del dial: se alternan noticias, música y clásicos, como en un dial de verdad.
const rows = PESTANAS.map((_, t) => EMISORAS.map((_, i) => i).filter(i => EMISORAS[i].tipo === t));
const order = [];
for (let k = 0; order.length < EMISORAS.length; k++) for (const r of rows) if (k in r) order.push(r[k]);
const slot = i => order.indexOf(i);
PESTANAS.forEach((t, i) => {
  const b = document.createElement("button");
  b.className = "tab"; b.id = "t" + i; b.textContent = t;
  b.setAttribute("role", "tab"); b.setAttribute("aria-controls", "k" + i);
  b.onclick = () => openTab(i);
  $("tabs").append(b);
});
$("tabs").onkeydown = e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d) { openTab((tab + d + PESTANAS.length) % PESTANAS.length); $("t" + tab).focus(); }
};
function openTab(i) {
  tab = i; save("pestana", i);
  PESTANAS.forEach((_, n) => {
    $("t" + n).setAttribute("aria-selected", n === i); $("t" + n).tabIndex = n === i ? 0 : -1;
    $("k" + n).hidden = n !== i;
  });
}
$("strip").style.setProperty("--n", EMISORAS.length);
$("dial").setAttribute("aria-valuemax", EMISORAS.length);
order.forEach((i, k) => {
  const stop = document.createElement("div"), s = document.createElement("span");
  stop.className = "stop"; stop.style.setProperty("--i", k);
  s.id = "d" + i; s.className = "r" + EMISORAS[i].tipo; s.textContent = EMISORAS[i].dial;
  stop.append(s); $("strip").append(stop);
});
EMISORAS.forEach((e, i) => {
  if (!e.tecla) return;
  const b = document.createElement("button"), n = document.createElement("b"), d = document.createElement("small");
  b.className = "key"; b.id = "e" + i; n.textContent = e.nombre; d.textContent = e.detalle;
  b.append(n, d, document.createElement("i"));
  b.onclick = () => { if (i === cur && want) return pause(); noisy = true; tune(i); };
  $("k" + e.tipo).append(b);
});
function mark(i) {          // resalta una emisora en el dial
  EMISORAS.forEach((_, n) => $("d" + n).classList.toggle("sel", n === i));
  if (i >= 0) { $("dial").setAttribute("aria-valuenow", slot(i) + 1); $("dial").setAttribute("aria-valuetext", EMISORAS[i].nombre); }
}

const TEXT = {
  idle: () => "Desliza el dial o toca una tecla",
  wait: () => heard ? "Recuperando la señal…" : "Conectando…",
  on: () => { const a = EMISORAS[cur].fuentes[src].aviso; return "En directo" + (a ? ", " + a : ""); },
  off: () => "En pausa",
  tap: () => "Pulsa el botón para escucharla",
  bad: () => navigator.onLine === false ? "No tienes conexión a internet" : "No responde ahora mismo. Vuelve a intentarlo o prueba otra."
};
function show(s) {
  status = s;
  if (s !== "wait" && !user) noisy = false;
  const e = EMISORAS[cur], busy = s === "on" || s === "wait";
  mix();
  $("name").textContent = e ? e.nombre : "Elige una emisora";
  $("state").textContent = TEXT[s]();
  $("play").setAttribute("aria-label", busy ? "Parar" : "Escuchar");
  $("ico").setAttribute("d", busy ? "M6 5h4v14H6zM14 5h4v14h-4z" : "M8 5v14l11-7z");
  document.body.classList.toggle("live", s === "on");
  PESTANAS.forEach((_, n) => $("t" + n).classList.toggle("live", s === "on" && !!e.tecla && e.tipo === n));
  if (!user) { mark(cur); if (e) glide(cur); }
  EMISORAS.forEach((x, i) => {
    if (!x.tecla) return;
    $("e" + i).setAttribute("aria-pressed", i === cur);
    $("e" + i).dataset.s = i === cur ? s : "";
  });
  if ("mediaSession" in navigator) navigator.mediaSession.playbackState = busy ? "playing" : e ? "paused" : "none";
}

/* ---------- reproducción ---------- */
function drop() {           // suelta la conexión actual
  clearTimeout(timer); clearTimeout(idle);
  if (hls) { hls.destroy(); hls = null; }
}
function tune(i) {
  cur = i;
  src = 0; tries = 0; heard = false; want = true;
  save("emisora", EMISORAS[i].nombre); meta(); start();
}
function step(d) {          // anterior o siguiente: entre las teclas de su pestaña, o por el dial
  const e = EMISORAS[cur], g = e && !e.tecla ? order : rows[e ? e.tipo : tab].filter(i => EMISORAS[i].tecla);
  tune(g[(g.indexOf(cur) + d + g.length) % g.length]);
}
function start() {
  drop();
  const me = ++run, url = EMISORAS[cur].fuentes[src].url;
  show("wait");
  timer = setTimeout(() => me === run && fail(), WAIT_MS);
  const go = () => {
    const p = audio.play();
    if (p) p.catch(err => {
      if (me !== run) return;
      if (err.name === "NotAllowedError") { want = false; drop(); show("tap"); }
      else if (err.name !== "AbortError") fail();
    });
  };
  if (/\.m3u8/.test(url) && !audio.canPlayType(HLS)) {
    lib().then(() => {
      if (me !== run) return;
      if (!Hls.isSupported()) return fail();
      hls = new Hls({ liveDurationInfinity: true });
      hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal && me === run) fail(); });
      hls.loadSource(url); hls.attachMedia(audio); go();
    }, () => me === run && fail());
  } else { audio.src = url; go(); }
}
let libP;
const lib = () => libP ??= new Promise((ok, no) => {
  const s = document.createElement("script");
  s.src = "hls.js"; s.onload = ok; s.onerror = () => { libP = null; no(); }; document.head.append(s);
});
function fail() {           // siguiente fuente; si ya sonaba, reintenta
  if (!want) return;
  drop(); run++;
  const list = EMISORAS[cur].fuentes;
  if (src + 1 < list.length) { src++; return start(); }
  if (heard && tries < RETRIES) {
    src = 0; show("wait");
    const me = run;
    timer = setTimeout(() => me === run && want && start(), 1500 * 2 ** tries++);
    return;
  }
  want = false; clear(); show("bad");
}
function clear() { audio.pause(); audio.removeAttribute("src"); audio.load(); }
function pause() {
  want = false; run++; drop(); audio.pause(); show("off");
  idle = setTimeout(clear, 60000);      // tras un minuto en pausa deja de gastar datos
}
function toggle() { want ? pause() : tune(cur < 0 ? 0 : cur); }   // al volver, siempre al directo

audio.addEventListener("playing", () => {
  if (!want) return;
  clearTimeout(timer); heard = true; tries = 0; show("on");
});
audio.addEventListener("waiting", () => {
  if (!want || status !== "on") return;
  show("wait"); const me = run;
  clearTimeout(timer); timer = setTimeout(() => me === run && fail(), WAIT_MS);
});
audio.addEventListener("error", () => { if (want && !hls && audio.getAttribute("src")) fail(); });
audio.addEventListener("ended", () => { if (want) fail(); });
audio.addEventListener("pause", () => {  // llamada entrante, auriculares desconectados…
  if (want && status === "on" && !audio.ended) pause();
});
addEventListener("online", () => { if (cur >= 0 && status === "bad" && heard) tune(cur); });

/* ---------- pantalla de bloqueo ---------- */
function meta() {
  if (!("mediaSession" in navigator) || !window.MediaMetadata) return;
  const e = EMISORAS[cur];
  navigator.mediaSession.metadata = new MediaMetadata({
    title: e.nombre, artist: PESTANAS[e.tipo], album: "Radios de Sevilla",
    artwork: [192, 512].map(n => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" }))
  });
}
if ("mediaSession" in navigator) for (const [k, f] of [
  ["play", () => tune(cur < 0 ? 0 : cur)], ["pause", pause], ["stop", pause],
  ["previoustrack", () => step(-1)], ["nexttrack", () => step(1)]
]) try { navigator.mediaSession.setActionHandler(k, f); } catch {}

/* ---------- apagado y volumen ---------- */
const sleepCheck = () => {
  if (!sleepAt || Date.now() < sleepAt) return;
  sleepAt = 0; clearTimeout(sleepT); $("sleep").value = "0";
  if (want) pause();
};
$("sleep").onchange = e => {
  const m = +e.target.value;
  clearTimeout(sleepT); sleepAt = m ? Date.now() + m * 60000 : 0;
  if (m) sleepT = setTimeout(sleepCheck, m * 60000 + 50);
};
audio.addEventListener("timeupdate", sleepCheck);   // sigue contando con la pantalla apagada

audio.volume = 0.5;
if (audio.volume !== 0.5) $("volbox").hidden = true; // el iPhone solo deja usar sus botones
const v = parseFloat(load("volumen"));
audio.volume = $("vol").value = v >= 0 && v <= 1 ? v : 1;
$("vol").oninput = e => { audio.volume = +e.target.value; save("volumen", e.target.value); };

/* ---------- controles ---------- */
$("play").onclick = () => { if (!want) noisy = true; toggle(); };

/* ---------- siseo entre emisoras ---------- */
let ctx = null, gain = null, quiet = 0, noisy = false;
function wake() {           // el navegador solo deja abrir el sonido tras tocar la pantalla
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  if (!ctx) {
    ctx = new C();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    n.buffer = buf; n.loop = true; f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.5;
    gain = ctx.createGain(); gain.gain.value = 0;
    n.connect(f).connect(gain).connect(ctx.destination); n.start();
  }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
}
function hiss(v) {          // 0 = nada, 1 = entre dos emisoras
  if (!ctx) return;
  clearTimeout(quiet);
  if (v > 0 && ctx.state !== "running") ctx.resume().catch(() => {});
  gain.gain.setTargetAtTime(v * 0.09 * $("vol").value, ctx.currentTime, 0.05);
  if (!v) quiet = setTimeout(() => ctx.suspend(), 500);
}
function mix() {            // cuanto más lejos de la emisora, menos voz y más siseo
  if (!noisy) { audio.muted = false; hiss(0); return; }
  const far = want && status === "on" ? Math.abs(dial.scrollLeft / gap() - slot(cur)) : 1;
  audio.muted = far > 0.45;
  hiss(Math.min(1, far * 2));
}

/* ---------- dial: se arrastra y suena por donde pasa ---------- */
const DWELL = 280;          // parada mínima sobre una emisora para que entre sin soltar
const dial = $("dial"), calm = matchMedia("(prefers-reduced-motion:reduce)");
const gap = () => $("strip").offsetWidth / (EMISORAS.length - 1);
const near = x => order[Math.max(0, Math.min(order.length - 1, Math.round(x / gap())))];
let from = null, moved = false, dwell = 0, seen = -1, wheelT = 0;
function glide(i, jump) {
  dial.scrollTo({ left: slot(i) * gap(), behavior: jump || calm.matches ? "auto" : "smooth" });
}
function passing() {        // el dial está en movimiento
  const i = near(dial.scrollLeft);
  noisy = true;
  if (i !== seen) {
    seen = i; mark(i);
    $("name").textContent = EMISORAS[i].nombre;
    $("state").textContent = i === cur && want ? TEXT[status]() : "Buscando señal…";
    clearTimeout(dwell);
    dwell = setTimeout(() => { if (user && !(i === cur && want)) tune(i); }, DWELL);
  }
  mix();
}
function release(i) {       // suelta: encaja en la emisora y suena
  clearTimeout(dwell); user = false; seen = -1;
  if (i === cur && want) { show(status); if (status === "on") noisy = false; mix(); }
  else tune(i);
}
function down(x) { from = { x, left: dial.scrollLeft }; moved = false; }
function move(x) {
  if (!from) return;
  const dx = x - from.x;
  if (!moved && Math.abs(dx) < 5) return;
  if (!moved) { moved = user = true; dial.classList.add("drag"); wake(); }
  dial.scrollLeft = from.left - dx;
  passing();
}
function up() {
  if (from && moved) {
    dial.classList.remove("drag");
    release(near(dial.scrollLeft));     // suena justo donde la dejas
  }
  from = null;
}
dial.addEventListener("touchstart", e => { if (e.touches.length === 1) down(e.touches[0].clientX); }, { passive: true });
dial.addEventListener("touchmove", e => move(e.touches[0].clientX), { passive: true });
dial.addEventListener("touchend", () => { wake(); up(); });
dial.addEventListener("touchcancel", up);
dial.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0) down(e.clientX); });
addEventListener("pointermove", e => { if (e.pointerType === "mouse") move(e.clientX); });
addEventListener("pointerup", e => { if (e.pointerType === "mouse") up(); });
dial.addEventListener("wheel", e => {
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
  if (!d) return;
  e.preventDefault(); user = true; dial.scrollLeft += d; passing();
  clearTimeout(wheelT); wheelT = setTimeout(() => release(near(dial.scrollLeft)), 160);
}, { passive: false });
addEventListener("click", wake, true);
dial.addEventListener("click", e => {    // tocar un nombre lo sintoniza
  if (moved) return;
  const s = e.target.closest("span");
  if (s) { noisy = true; tune(+s.id.slice(1)); }
});
dial.addEventListener("keydown", e => {
  const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
  if (d) { e.preventDefault(); const i = order[cur < 0 ? 0 : slot(cur) + d]; if (i !== undefined) { noisy = true; tune(i); } }
  else if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(); }
});
addEventListener("resize", () => { if (cur >= 0 && !user) glide(cur, true); });

addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("button,select,input,[role=slider]")) return;
  if (e.key === " ") { e.preventDefault(); toggle(); }
  else { const g = EMISORAS.filter(s => s.tecla && s.tipo === tab); if (g[+e.key - 1]) tune(EMISORAS.indexOf(g[+e.key - 1])); }
});

/* ---------- arranque: recuerda la última emisora ---------- */
openTab(PESTANAS[load("pestana")] ? +load("pestana") : 0);
const last = EMISORAS.findIndex(e => e.nombre === load("emisora"));
if (last >= 0) { cur = last; meta(); glide(cur, true); show("tap"); } else show("idle");
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
if (ios && !navigator.standalone) $("hint").hidden = false;
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
}
