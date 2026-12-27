# Radios de Sevilla

App web de radio. El dial de arriba se desliza y recorre todas las emisoras; abajo hay 15 accesos directos en tres pestañas: Noticias, Música y Clásicos.

- `emisoras.js`: la lista. Es lo único que hay que tocar para cambiar emisoras.
- `index.html`, `app.css`, `app.js`: la app.
- `sw.js`, `manifest.webmanifest`, iconos: permiten instalarla en la pantalla de inicio.
- `hls.js`: reproductor para navegadores que no leen las señales .m3u8 por sí solos (licencia Apache 2.0).

Tiene que servirse desde una dirección https. Abrir `index.html` como archivo suelto en el iPhone no funciona.
Direcciones de las señales: listado público TDTChannels, https://github.com/LaQuay/TDTChannels
