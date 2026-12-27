// Pestañas y emisoras de la app. Para cambiar una emisora, edita su bloque.
//   tecla:   true = tiene acceso directo abajo; sin ella, solo sale en el dial
//   tipo:    0 = Noticias, 1 = Música, 2 = Clásicos
//   dial:    nombre corto que sale en el dial
//   fuentes: direcciones del directo por orden; si una falla, la app prueba la siguiente.
//            "aviso" se muestra cuando suena esa fuente (por ejemplo, la señal nacional).
const PESTANAS = ["Noticias", "Música", "Clásicos"];
const EMISORAS = [
  { tecla: true, tipo: 0, nombre: "COPE Más Sevilla", dial: "COPE+", detalle: "La segunda señal de COPE en Sevilla", fuentes: [
    { url: "https://wecast-bl01.flumotion.com/copesedes/sevilla-mas.mp3" } ] },
  { tecla: true, tipo: 0, nombre: "COPE Sevilla", dial: "COPE", detalle: "Actualidad y programas", fuentes: [
    { url: "https://wecast-bl01.flumotion.com/copesedes/sevilla.mp3" },
    { url: "https://sevilla-copesedes-rrcast.flumotion.com/copesedes/sevilla.mp3" },
    { url: "https://flucast09-h-cloud.flumotion.com/cope/net1.mp3", aviso: "señal nacional" } ] },
  { tecla: true, tipo: 0, nombre: "Canal Sur Radio", dial: "Canal Sur", detalle: "Sevilla y Andalucía", fuentes: [
    { url: "https://rtva-live-radio.flumotion.com/rtva/csrsev.mp3" },
    { url: "https://rtva-live-radio.flumotion.com/rtva/csr.mp3", aviso: "señal de Andalucía" } ] },
  { tecla: true, tipo: 0, nombre: "Onda Cero Sevilla", dial: "Onda Cero", detalle: "Actualidad y programas", fuentes: [
    { url: "https://radio-atres-live.ondacero.es/api/livestream-redirect/OC_SEVILLAAAC.m3u8" },
    { url: "https://radio-atres-live.ondacero.es/api/livestream-redirect/OC_SEVILLAAAC.aac" },
    { url: "https://radio-atres-live.ondacero.es/api/livestream-redirect/OCAAC.aac", aviso: "señal nacional" } ] },
  { tecla: true, tipo: 0, nombre: "Radio Nacional", dial: "RNE", detalle: "Señal de Andalucía", fuentes: [
    { url: "https://dispatcher.rndfnk.com/crtve/rne1/and/mp3/high" },
    { url: "https://rtvelivestream.rtve.es/rtvesec/rne/rne_r1_main.m3u8", aviso: "señal nacional" } ] },

  { tecla: true, tipo: 1, nombre: "LOS40", dial: "LOS40", detalle: "Éxitos actuales", fuentes: [
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40.mp3" },
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40AAC.aac" } ] },
  { tecla: true, tipo: 1, nombre: "Cadena 100", dial: "C100", detalle: "Pop variado", fuentes: [
    { url: "https://cadena100-cope.flumotion.com/playlist.m3u8" } ] },
  { tecla: true, tipo: 1, nombre: "Cadena Dial", dial: "Dial", detalle: "Pop en español", fuentes: [
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/CADENADIAL.mp3" },
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/CADENADIALAAC.aac" } ] },
  { tecla: true, tipo: 1, nombre: "Europa FM Sevilla", dial: "Europa FM", detalle: "Pop y dance", fuentes: [
    { url: "https://radio-atres-live.ondacero.es/api/livestream-redirect/EFM_SEVILLAAAC.m3u8" },
    { url: "https://radio-atres-live.ondacero.es/api/livestream-redirect/EFM_SEVILLAAAC.aac" },
    { url: "https://radio-atres-live.ondacero.es/api/livestream-redirect/EFMAAC.aac", aviso: "señal nacional" } ] },
  { tecla: true, tipo: 1, nombre: "Canal Fiesta", dial: "Fiesta", detalle: "Pop latino y andaluz", fuentes: [
    { url: "https://rtva-live-radio.flumotion.com/rtva/cfr.mp3" } ] },

  { tecla: true, tipo: 2, nombre: "Radiolé", dial: "Radiolé", detalle: "Copla, rumba y flamenco", fuentes: [
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/RADIOLE.mp3" },
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/RADIOLEAAC.aac" } ] },
  { tecla: true, tipo: 2, nombre: "LOS40 Classic", dial: "Classic", detalle: "Éxitos de los 80, 90 y 2000", fuentes: [
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_CLASSIC.mp3" },
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_CLASSICAAC.aac" } ] },
  { tecla: true, tipo: 2, nombre: "Rock FM", dial: "Rock FM", detalle: "Rock clásico", fuentes: [
    { url: "https://rockfm-cope.flumotion.com/playlist.m3u8" } ] },
  { tecla: true, tipo: 2, nombre: "Kiss FM", dial: "Kiss FM", detalle: "Baladas y pop desde los 80", fuentes: [
    { url: "https://kissfm.kissfmradio.cires21.com/kissfm.mp3" } ] },
  { tecla: true, tipo: 2, nombre: "Radio Clásica", dial: "Clásica", detalle: "Música clásica y ópera", fuentes: [
    { url: "https://rtvelivestream.rtve.es/rtvesec/rne/rne_r2_main.m3u8" },
    { url: "https://dispatcher.rndfnk.com/crtve/rnerc/main/mp3/high" } ] },

  // Solo en el dial
  { tipo: 0, nombre: "Radio 5", dial: "Radio 5", detalle: "Noticias a todas horas", fuentes: [
    { url: "https://dispatcher.rndfnk.com/crtve/rne5/sev/mp3/high" }, { url: "https://rtvelivestream.rtve.es/rtvesec/rne/rne_r5_madrid_main.m3u8", aviso: "señal nacional" } ] },
  { tipo: 0, nombre: "Radio Andalucía Información", dial: "Andalucía Inf.", detalle: "Noticias de Andalucía", fuentes: [
    { url: "https://rtva-live-radio.flumotion.com/rtva/rai.mp3" } ] },
  { tipo: 0, nombre: "esRadio", dial: "esRadio", detalle: "Actualidad y opinión", fuentes: [
    { url: "https://libertaddigital-radio-live1.flumotion.com/libertaddigital/ld-live1-high.mp3" } ] },
  { tipo: 0, nombre: "Radio Marca Sevilla", dial: "Marca", detalle: "Deportes", fuentes: [
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/RADIOMARCA_SEVILLA.mp3" }, { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/RADIOMARCA_NACIONAL.mp3", aviso: "señal nacional" } ] },
  { tipo: 0, nombre: "Real Betis Radio", dial: "Betis", detalle: "Fútbol", fuentes: [
    { url: "https://comcast01-h-cloud.flumotion.com/betistv/radio1.mp3" } ] },
  { tipo: 0, nombre: "Sevilla FC Radio", dial: "Sevilla FC", detalle: "Fútbol", fuentes: [
    { url: "https://livesg.sevillafc.hiway.media/restreamer/sevillafc_client/gpu-f-c1-7/restreamer/outgest/77e28a19-40d0-4940-8524-d2fab3d287e6/audio_manifest.m3u8" } ] },
  { tipo: 1, nombre: "LOS40 Urban", dial: "Urban", detalle: "Reguetón y urbano", fuentes: [
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_URBAN.mp3" }, { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_URBANAAC.aac" } ] },
  { tipo: 1, nombre: "LOS40 Dance", dial: "Dance", detalle: "Electrónica", fuentes: [
    { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_DANCE.mp3" }, { url: "https://playerservices.streamtheworld.com/api/livestream-redirect/LOS40_DANCEAAC.aac" } ] },
  { tipo: 1, nombre: "MegaStar FM", dial: "MegaStar", detalle: "Éxitos para público joven", fuentes: [
    { url: "https://megastar-cope.flumotion.com/playlist.m3u8" } ] },
  { tipo: 1, nombre: "Hit FM", dial: "Hit FM", detalle: "Éxitos actuales", fuentes: [
    { url: "https://kissfm.kissfmradio.cires21.com/hitfm.mp3" } ] },
  { tipo: 1, nombre: "Radio 3", dial: "Radio 3", detalle: "Indie y alternativa", fuentes: [
    { url: "https://rtvelivestream.rtve.es/rtvesec/rne/rne_r3_main.m3u8" } ] },
  { tipo: 2, nombre: "Melodía FM", dial: "Melodía", detalle: "Éxitos de los 70, 80 y 90", fuentes: [
    { url: "https://radio-atres-live.ondacero.es/api/livestream-redirect/MELODIA_FMAAC.aac" } ] },
  { tipo: 2, nombre: "Canal Sur Radio Copla", dial: "Copla", detalle: "Copla", fuentes: [
    { url: "https://rtva-live-radio.flumotion.com/rtva/csm.mp3" } ] },
  { tipo: 2, nombre: "Flamenco Radio", dial: "Flamenco", detalle: "Flamenco", fuentes: [
    { url: "https://rtva-live-radio.flumotion.com/rtva/flamenco.mp3" } ] }
];
