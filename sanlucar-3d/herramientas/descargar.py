"""Descarga los datos de partida que usa preparar.py. No pide claves.
- Ortofoto PNOA: WMS del IGN.
- Relieve: Terrain Tiles (formato terrarium), en S3.
- Edificios, calles y agua: Overture Maps, leyendo de S3 solo los trozos de la zona.
Uso: python descargar.py <carpeta_datos_brutos>"""
import sys, os, io, re, json, math, html
import numpy as np, requests, shapely, pyarrow.parquet as pq
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
from comun import CERCA, MEDIO, LEJOS, BONANZA

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
S = requests.Session(); S.mount('https://', requests.adapters.HTTPAdapter(pool_maxsize=40, max_retries=3))

# ---------- ortofoto ----------
def wms(b, w, h):
    for _ in range(4):
        r = S.get('https://www.ign.es/wms-inspire/pnoa-ma', params=dict(SERVICE='WMS', VERSION='1.1.1', REQUEST='GetMap', LAYERS='OI.OrthoimageCoverage', STYLES='',
                  SRS='EPSG:4326', BBOX=','.join(map(str, b)), WIDTH=w, HEIGHT=h, FORMAT='image/png'), timeout=90)
        if r.headers.get('content-type', '').startswith('image'): return Image.open(io.BytesIO(r.content)).convert('RGB')
    raise RuntimeError(r.text[:300])

def mosaico(b, W, H, nx, ny, nombre):
    im = Image.new('RGB', (W, H)); trozos = []
    for i in range(nx):
        for j in range(ny):
            x0, x1, y0, y1 = W * i // nx, W * (i + 1) // nx, H * j // ny, H * (j + 1) // ny
            trozos.append((x0, y0, (b[0] + (b[2] - b[0]) * x0 / W, b[3] - (b[3] - b[1]) * y1 / H, b[0] + (b[2] - b[0]) * x1 / W, b[3] - (b[3] - b[1]) * y0 / H), x1 - x0, y1 - y0))
    with ThreadPoolExecutor(4) as ex:
        for (x, y, *_), t in zip(trozos, ex.map(lambda t: wms(*t[2:]), trozos)): im.paste(t, (x, y))
    im.save(f'{OUT}/{nombre}.png'); print(nombre, im.size, flush=True)

# ---------- relieve ----------
def relieve(z=13):
    n = 2 ** z; tx = lambda lon: (lon + 180) / 360 * n; ty = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    X = range(int(tx(LEJOS[0])), int(tx(LEJOS[2])) + 1); Y = range(int(ty(LEJOS[3])), int(ty(LEJOS[1])) + 1)
    def losa(a):
        r = S.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{a[0]}/{a[1]}.png', timeout=40); r.raise_for_status()
        p = np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float); return p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768
    A = np.zeros((len(Y) * 256, len(X) * 256), np.float32); L = [(x, y) for x in X for y in Y]
    with ThreadPoolExecutor(8) as ex:
        for (x, y), d in zip(L, ex.map(losa, L)): A[(y - Y[0]) * 256:(y - Y[0] + 1) * 256, (x - X[0]) * 256:(x - X[0] + 1) * 256] = d
    np.savez(f'{OUT}/dem.npz', A=A, x0=X[0], y0=Y[0], z=z); print('relieve', A.shape, flush=True)

# ---------- Overture Maps ----------
CUBO, VERSION = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/', '2026-12-16.0'
ZONA = (-6.42, 36.765, -6.325, 36.83)
CAMPOS = ['id', 'bbox', 'geometry', 'height', 'num_floors', 'class', 'subtype', 'names', 'sources']

class Remoto(io.RawIOBase):
    """Archivo de S3 leído por rangos, con el final (el índice del parquet) en memoria."""
    def __init__(s, k, n): s.k, s.n, s.p, s.cola = k, n, 0, None
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.n + o; return s.p
    def rango(s, a, b): r = S.get(CUBO + s.k, headers={'Range': f'bytes={a}-{b - 1}'}, timeout=60); r.raise_for_status(); return r.content
    def read(s, n=-1):
        a, b = s.p, min(s.n, s.p + (s.n - s.p if n < 0 else n)); s.p = b
        if b <= a: return b''
        ini = max(0, s.n - (1 << 20))
        if a < ini: return s.rango(a, b)
        if s.cola is None: s.cola = s.rango(ini, s.n)
        return s.cola[a - ini:b - ini]
    def readinto(s, m): d = s.read(len(m)); m[:len(d)] = d; return len(d)

def lista(prefijo):
    out, sigue = [], None
    while True:
        t = S.get(CUBO, params={'list-type': 2, 'prefix': prefijo, **({'continuation-token': sigue} if sigue else {})}, timeout=30).text
        out += [(k, int(n)) for k, n in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', t)]
        m = re.search(r'<NextContinuationToken>([^<]+)', t)
        if not m: return out
        sigue = html.unescape(m[1])

def toca(x0, x1, y0, y1): return x0 <= ZONA[2] and x1 >= ZONA[0] and y0 <= ZONA[3] and y1 >= ZONA[1]
def leer(archivo):
    pf = pq.ParquetFile(Remoto(*archivo)); md = pf.metadata; col = {md.schema.column(i).path: i for i in range(md.num_columns)}; filas = []
    for g in range(md.num_row_groups):
        e = {c: md.row_group(g).column(col['bbox.' + c]).statistics for c in ('xmin', 'xmax', 'ymin', 'ymax')}
        if toca(e['xmin'].min, e['xmax'].max, e['ymin'].min, e['ymax'].max):
            filas += [r for r in pf.read_row_group(g, columns=[c for c in CAMPOS if c in pf.schema_arrow.names]).to_pylist() if toca(*(r['bbox'][c] for c in e))]
    return filas

def overture(tema, tipo):
    with ThreadPoolExecutor(32) as ex: filas = [r for l in ex.map(leer, lista(f'release/{VERSION}/theme={tema}/type={tipo}/')) for r in l]
    json.dump([{**{k: v for k, v in r.items() if k not in ('geometry', 'bbox')}, 'g': shapely.to_wkt(shapely.from_wkb(r['geometry']), 7)} for r in filas], open(f'{OUT}/{tipo}.json', 'w'), default=str, ensure_ascii=False)
    print(tipo, len(filas), flush=True)

if __name__ == '__main__':
    tareas = [(mosaico, CERCA, 4096, 2706, 4, 3, 'near'), (mosaico, MEDIO, 4096, 3678, 3, 3, 'mid'), (mosaico, LEJOS, 1536, 1194, 1, 1, 'far'), (mosaico, BONANZA, 1400, 1268, 1, 1, 'faro'),
              (relieve,), (overture, 'buildings', 'building'), (overture, 'transportation', 'segment'), (overture, 'base', 'water')]
    with ThreadPoolExecutor(4) as ex:
        for t in [ex.submit(f, *a) for f, *a in tareas]: t.result()
