// Junta código, three.js y datos en un único HTML que abre sin conexión.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'inline', charset: 'utf8' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script'), b64 = f => readFileSync(`data/${f}`).toString('base64');
const plano = (id, t) => `<script type="text/plain" id="${id}">${t}</script>`;
const datos = [plano('d-escena', b64('escena.bin')), ...['cerca', 'medio', 'lejos', 'faro'].map(n => plano(`d-${n}`, `data:image/webp;base64,${b64(n + '.webp')}`))].join('\n');
const html = readFileSync('src/index.html', 'utf8').replace('<!--DATOS-->', () => datos).replace('<!--APP-->', () => `<script>${js}</script>`);
writeFileSync('bajo-de-guia-3d.html', html);
console.log(`bajo-de-guia-3d.html  ${(statSync('bajo-de-guia-3d.html').size / 1e6).toFixed(2)} MB  (código ${(js.length / 1e3).toFixed(0)} KB)`);
