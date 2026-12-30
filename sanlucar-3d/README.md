# Bajo de Guía en 3D

Escena navegable de Bajo de Guía (Sanlúcar de Barrameda), la desembocadura del Guadalquivir y Doñana, hecha con [three.js](https://github.com/mrdoob/three.js).

**Para verla:** abre `bajo-de-guia-3d.html` en el navegador. Es un solo archivo y funciona sin conexión.

| Acción | Ratón | Dedo |
|---|---|---|
| Girar | Arrastrar | Un dedo |
| Acercar y alejar | Rueda | Pellizco |
| Desplazarse | Botón derecho | Dos dedos |

## Compilar

```sh
npm ci
npm run build   # src/ + data/ → bajo-de-guia-3d.html
```

`data/` ya viene preparada. Solo hace falta rehacerla para cambiar de zona o de fecha (Python con numpy, scipy, scikit-image, shapely, pillow, pyarrow y requests):

```sh
python herramientas/descargar.py brutos
python herramientas/preparar.py brutos data
```

Lo medido a mano sobre la ortofoto (muelle, murete, toldos, palmeras, faro) está en `src/lugar.js`.

## Qué es real y qué es aproximado

- **En su sitio real:** orilla, playa, calles, huellas de los edificios, barcas fondeadas, muelle, toldos y faro.
- **Aproximado:** fachadas y colores (en el estilo del barrio, no casa por casa), alturas sin dato de plantas, altura del faro (unos 21 m), forma de los barcos, farolas y alumbrado.
- El Faro de Bonanza está donde está de verdad, unos 2 km río arriba de Bajo de Guía.

## Fuentes y licencias

| Dato | Fuente | Licencia |
|---|---|---|
| Ortofoto | PNOA, © Instituto Geográfico Nacional de España (scne.es) | CC BY 4.0 |
| Edificios, calles y agua | © colaboradores de OpenStreetMap e IGN, vía Overture Maps 2026-12-16.0 | ODbL / CC BY 4.0 |
| Relieve | Terrain Tiles (Mapzen, AWS) | [Atribución](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) |
| Motor | three.js 0.188.0 | MIT |

Las fotos de Wikimedia Commons solo se han mirado como referencia. No van dentro del archivo.
