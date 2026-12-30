"""Convierte los datos descargados (descargar.py) en lo que carga la escena:
data/cerca.webp, medio.webp, lejos.webp (ortofoto) y data/escena.bin (relieve, edificios, árboles, barcas, luces).
Uso: python preparar.py <carpeta_datos_brutos> <carpeta_salida>"""
import sys, json, zlib, struct, warnings
import numpy as np, shapely
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage import measure
from comun import *
warnings.filterwarnings('ignore')
IN, OUT = sys.argv[1], sys.argv[2]
rng = np.random.default_rng(82)
U = 0.15  # unidad de cuantización en metros

def carga(n): return json.load(open(f'{IN}/{n}.json'))
def geo(w): return shapely.transform(shapely.from_wkt(w), lambda c: np.c_[(c[:, 0] - L0) * KX, -(c[:, 1] - A0) * KZ])
def partes(g): return [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon']
def rejilla(b, W, H):
    x0, z0, x1, z1 = caja(b); return x0, z0, (x1 - x0) / W, (z1 - z0) / H
def raster(gs, x0, z0, sx, sz, W, H):
    im = Image.new('L', (W, H)); d = ImageDraw.Draw(im)
    for g in gs:
        for p in partes(g):
            d.polygon([((x - x0) / sx, (z - z0) / sz) for x, z in p.exterior.coords], fill=1)
            for i in p.interiors: d.polygon([((x - x0) / sx, (z - z0) / sz) for x, z in i.coords], fill=0)
    return np.asarray(im) > 0

# ---------- 1. agua: OSM en lo grueso, el color de la ortofoto en la orilla ----------
medio = Image.open(f'{IN}/mid.png'); lejos = Image.open(f'{IN}/far.png'); cerca = Image.open(f'{IN}/near.png')
aguas = [geo(r['g']) for r in carga('water') if r['subtype'] in ('river', 'ocean')]
S = 4.0; x0, z0, x1, z1 = caja(MEDIO); W, H = int((x1 - x0) / S), int((z1 - z0) / S)
osm = raster(aguas, x0, z0, S, S, W, H)
a = np.asarray(medio.resize((W, H), Image.BOX)).astype(np.float32)
rg = nd.median_filter(nd.gaussian_filter(a[..., 0], 1) - nd.gaussian_filter(a[..., 1], 1), 5)
din, dout = nd.distance_transform_edt(osm) * S, nd.distance_transform_edt(~osm) * S
X = (np.arange(W) + .5) * S + x0; Z = (np.arange(H) + .5) * S + z0
sw = np.clip((-X[None, :] - 650) / 250, 0, 1) * (Z[:, None] > 250)      # Las Piletas y La Jara: bajos de arena, manda OSM
agua = (din > 70) | (((din > 0) | (dout < 25)) & (rg < 3.8) & (sw < .5)) | (osm & (sw >= .5))
agua = nd.binary_opening(agua, iterations=2)
lab, _ = nd.label(agua); agua = lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1
hue, _ = nd.label(~agua); tam = np.bincount(hue.ravel()); agua |= (tam[hue] < 3000) & (hue > 0) & osm
f = nd.gaussian_filter(np.pad(agua, 8, mode='edge').astype(np.float32), 2.6)[8:-8, 8:-8]
sd4 = nd.gaussian_filter((nd.distance_transform_edt(f <= .5) - nd.distance_transform_edt(f > .5)) * S, 1.2)
def sd_medio(x, z): return nd.map_coordinates(sd4, [(z - z0) / S - .5, (x - x0) / S - .5], order=1, mode='nearest')
FW, FH = lejos.size; fx0, fz0, fsx, fsz = rejilla(LEJOS, FW, FH)
fl = np.asarray(lejos).astype(np.float32); fo = raster(aguas, fx0, fz0, fsx, fsz, FW, FH)
azul = nd.gaussian_filter(fl[..., 2] - fl[..., 0], 2) > 4
lab, _ = nd.label(nd.binary_opening(azul | fo, iterations=2)); mar = lab == np.argmax(np.bincount(lab.ravel())[1:]) + 1
sdf = nd.gaussian_filter((nd.distance_transform_edt(~mar) - nd.distance_transform_edt(mar)) * fsx, 1.0)
def sd(x, z):
    lej = nd.map_coordinates(sdf, [(z - fz0) / fsz - .5, (x - fx0) / fsx - .5], order=1, mode='nearest')
    m = np.minimum.reduce([x - x0, x1 - x, z - z0, z1 - z]); t = np.clip(m / 200, 0, 1)
    return np.where(m > 0, sd_medio(x, z) * t + lej * (1 - t), lej)

# ---------- 2. relieve ----------
D = np.load(f'{IN}/dem.npz'); n = 2.0 ** float(D['z'])
suave = nd.gaussian_filter(D['A'], 2.2); fino = nd.gaussian_filter(D['A'], .9)
def dem(A, x, z):
    lon, lat = x / KX + L0, -z / KZ + A0
    return nd.map_coordinates(A, [((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n - D['y0']) * 256 - .5,
                                  ((lon + 180) / 360 * n - D['x0']) * 256 - .5], order=1, mode='nearest')
def altura(x, z):
    s = sd(x, z); donana = (z < -650 - .1 * x) & (x < 900)
    d = np.where(donana, dem(fino, x, z), dem(suave, x, z))
    playa = 3.0 * (1 - np.exp(-np.maximum(s, 0) / 55))
    k = np.clip((s - 60) / 260, 0, 1); k = k * k * (3 - 2 * k)
    tierra = playa + k * np.maximum(d - 3.0, 0)
    return np.where(s > 0, tierra, -np.minimum(7, -s * .055))
def eje(a0, a1, paso, fin0, fin1, corte0, corte1):
    """denso entre a0 y a1; hasta corte0/corte1 a 32 m; después crece hasta los extremos"""
    c = list(np.arange(a0, a1 + .1, paso))
    for sgn, corte, fin in ((1, corte1, fin1), (-1, corte0, fin0)):
        p, h = paso, c[-1] if sgn > 0 else c[0]; ex = []
        while (h < fin if sgn > 0 else h > fin):
            dentro = h < corte if sgn > 0 else h > corte
            p = min(p * 1.18, 32) if dentro else p * 1.16
            h += sgn * p; ex.append(h)
        c = c + ex if sgn > 0 else ex[::-1] + c
    return np.array(c)
gx = eje(-680, 750, 7.5, -26000, 26000, -4300, 2600); gz = eje(-440, 490, 7.5, -26000, 26000, -3300, 2900)
GX, GZ = np.meshgrid(gx, gz); hh = altura(GX, GZ)
print('rejilla', len(gx), 'x', len(gz), '=', hh.size, 'altura', hh.min().round(1), hh.max().round(1))
def alt(x, z): return nd.map_coordinates(hh, [np.interp(z, gz, np.arange(len(gz))), np.interp(x, gx, np.arange(len(gx)))], order=1)

# ---------- 3. vegetación ----------
nW, nH = cerca.size; nx0, nz0, nsx, nsz = rejilla(CERCA, nW, nH); nx1, nz1 = nx0 + nW * nsx, nz0 + nH * nsz
def verde(im, w, h):
    p = np.asarray(im.resize((w, h), Image.BOX)).astype(np.float32)
    ex = 2 * p[..., 1] - p[..., 0] - p[..., 2]; return p, ex
cw, ch = nW // 3, nH // 3; pc, exc = verde(cerca, cw, ch); csx, csz = nsx * 3, nsz * 3
veg_c = (nd.gaussian_filter(exc, .8) > 11) & (pc.mean(-1) < 112)
mw, mh = medio.size; mx0, mz0, msx, msz = rejilla(MEDIO, mw, mh); pm, exm = verde(medio, mw, mh)
gm = pm.mean(-1); veg_m = (gm < 104) & (exm > 2)
def cerca_de(b, x, z): return (x > nx0) & (x < nx1) & (z > nz0) & (z < nz1)
def poisson(m, x0_, z0_, sx, sz, paso, filtro=None):
    """una muestra por celda de lado `paso`, en el píxel con más vegetación alrededor"""
    q = nd.uniform_filter(m.astype(np.float32), max(1, round(paso / sx * .45)))
    ch_, cw_ = max(1, round(paso / sz)), max(1, round(paso / sx)); out = []
    hh_, ww_ = m.shape; ny, nx_ = hh_ // ch_, ww_ // cw_
    qq = q[:ny * ch_, :nx_ * cw_] + rng.random((ny * ch_, nx_ * cw_)) * .25 * m[:ny * ch_, :nx_ * cw_]
    b = qq.reshape(ny, ch_, nx_, cw_).transpose(0, 2, 1, 3).reshape(ny, nx_, -1); i = b.argmax(-1); v = b.max(-1)
    jj, ii = np.nonzero(v > .55); k = i[jj, ii]
    x = (ii * cw_ + k % cw_ + .5) * sx + x0_; z = (jj * ch_ + k // cw_ + .5) * sz + z0_
    return x, z, q[(jj * ch_ + k // cw_), (ii * cw_ + k % cw_)]
arb = []
x, z, v = poisson(veg_c, nx0, nz0, csx, csz, 8.4); ok = sd(x, z) > 25
for a_, b_, c_ in zip(x[ok], z[ok], v[ok]): arb.append((a_, b_, 1.3 + 2.0 * c_ + rng.random() * .9, 1 if c_ > .62 else 3))
print('árboles cerca', len(arb))
def donana(x, z): return (z < -600) & (x < 1050) & (sd(x, z) > 18)
x, z, v = poisson(veg_m, mx0, mz0, msx, msz, 18); d_ = sd(x, z); ok = donana(x, z) & (d_ < 330) & (z > -2300) & (x > -2600)
for a_, b_ in zip(x[ok], z[ok]): arb.append((a_, b_, 5.2 + rng.random() * 3.2, 0))
x, z, v = poisson(veg_m, mx0, mz0, msx, msz, 47); d_ = sd(x, z); ok = donana(x, z) & ((d_ >= 330) | (z <= -2300) | (x <= -2600))
for a_, b_ in zip(x[ok], z[ok]): arb.append((a_, b_, 9.5 + rng.random() * 5.5, 0))
print('+ Doñana', len(arb))
x, z, v = poisson(veg_m & (exm > 8), mx0, mz0, msx, msz, 25); r_ = np.hypot(x, z)
ok = ~donana(x, z) & ~cerca_de(0, x, z) & (r_ < 2100) & (sd(x, z) > 25) & (z > -2600) & ((z > -600) | (x > 1000))
for a_, b_ in zip(x[ok], z[ok]): arb.append((a_, b_, 3.0 + rng.random() * 2.2, 1))
print('+ pueblo', len(arb))

# ---------- 4. edificios ----------
derribados = [(247, -118), (236, -114), (301, -128), (366, -91), (382, -105), (405, -122)]  # en la huella del IGN, pero solares en la foto
ed = []
for r in carga('building'):
    for p in partes(geo(r['g'])):
        A = p.area; c = p.centroid; R = np.hypot(c.x, c.y)
        if not (mx0 + 40 < c.x < 3250 and -3900 < c.y < 3150): continue
        cer = cerca_de(0, c.x, c.y)
        if A < (9 if cer else 30 if R < 1800 else 55): continue
        if any(np.hypot(c.x - q, c.y - w) < 9 for q, w in derribados): continue
        cl = r['class']; nom = (r.get('names') or {}).get('primary') or ''
        if cl in ('bunker',): continue
        if cer:  # huella que en la foto es arbolado: fuera
            j, i = int((c.y - nz0) / csz), int((c.x - nx0) / csx); w = veg_c[max(0, j - 3):j + 4, max(0, i - 3):i + 4]
            if w.mean() > .75: continue
        barrio = -110 < c.x < 420 and -210 < c.y < 75 and c.y < 95 - .1 * c.x
        fl_ = r['num_floors']
        if fl_ is None: fl_ = (2 if A < 700 else 1) if barrio else 1 if A < 90 or cl in ('industrial', 'roof', 'warehouse') else 4 if (A > 260 and cer) else 2
        ind = cl in ('industrial', 'warehouse', 'greenhouse') or (A > 1500 and r['num_floors'] == 1)
        alto = fl_ * 3.05 + .35 + rng.random() * .5
        if ind: alto = 6.0
        if 'Pabell' in nom: alto, ind = 12.0, True
        q = p.simplify(.25 if cer else .9 if R < 2000 else 1.6)
        if q.geom_type != 'Polygon' or q.is_empty: continue
        q = shapely.geometry.polygon.orient(q, 1.0); co = np.array(q.exterior.coords)[:-1]
        if len(co) > 60: co = np.array(shapely.geometry.polygon.orient(p.simplify(2.0), 1.0).exterior.coords)[:-1]
        if len(co) < 3 or len(co) > 120: continue
        ed.append((co, alto, (1 if cer else 0) | (2 if barrio else 0) | (4 if ind else 0), min(fl_, 12)))
print('edificios', len(ed), 'vértices', sum(len(e[0]) for e in ed), 'cerca', sum(e[2] & 1 for e in ed))
huellas = shapely.STRtree([shapely.Polygon(e[0]).buffer(0) for e in ed])
def dentro(x, z, m=0.0): return len(huellas.query(shapely.Point(x, z).buffer(m) if m else shapely.Point(x, z), 'intersects')) > 0
arb = [t for t in arb if t[3] == 0 or not dentro(t[0], t[1])]; print('árboles', len(arb))

# ---------- 5. barcas ----------
nr = np.asarray(cerca).astype(np.float32).min(-1); cl_ = nd.gaussian_filter(nr, 1.2) - nd.uniform_filter(nr, 61)
gxn = np.arange(nW) * nsx + nx0
WD = np.stack([-sd_medio(gxn, np.full(nW, j * nsz + nz0)) for j in range(nH)])
lab, _ = nd.label(nd.binary_closing((cl_ > 34) & (WD > 4), iterations=2)); bar = []
for r in measure.regionprops(lab):
    A, L = r.area * nsx * nsz, r.axis_major_length * nsx
    if A < 4 or A > 60 or not 3 <= L <= 16 or r.solidity < .7: continue
    cz, cx = r.centroid; x, z = cx * nsx + nx0, cz * nsz + nz0
    if np.hypot(x + 46, z + 125) < 32 or np.hypot(x - 28, z + 115) < 22 or np.hypot(x + 95, z + 219) < 14: continue  # barco y barcazas, modelados aparte
    bar.append((x, z, np.arctan2(np.cos(r.orientation), np.sin(r.orientation)), np.clip(L, 4.2, 9)))
nb = len(bar)
Lb = pm.min(-1); th = Lb - nd.median_filter(Lb, 9); lab, _ = nd.label(th > 26, np.ones((3, 3))); vis = []
for r in measure.regionprops(lab):
    if r.area > 14: continue
    cz, cx = r.centroid; x, z = cx * msx + mx0, cz * msz + mz0; s_ = -float(sd_medio(np.array([x]), np.array([z]))[0])
    if s_ < 22 or cerca_de(0, x, z) or not ((-2300 < x < -700 and 250 < z < 1100) or (900 < x < 1420 and -1430 < z < -500)): continue
    if any(np.hypot(x - q[0], z - q[1]) < 9 for q in vis): continue
    vis.append((x, z)); bar.append((x, z, 1.25 + rng.normal() * .22 if x > 0 else .15 + rng.normal() * .25, 5 + rng.random() * 2.5))
print('barcas', nb, '+', len(bar) - nb)

# ---------- 6. farolas del barrio y luces lejanas ----------
far, luz = [], []
for r in carga('segment'):
    if r['subtype'] != 'road' or r['class'] in ('track', 'path', 'steps', 'cycleway'): continue
    g = geo(r['g'])
    if g.geom_type != 'LineString' or g.length < 12: continue
    paso = 27 if r['class'] != 'footway' else 34
    for t in np.arange(paso * .35, g.length, paso):
        p = g.interpolate(t); q = g.interpolate(min(t + 1, g.length)); dx, dz = q.x - p.x, q.y - p.y; L = np.hypot(dx, dz) or 1
        o = 3.6 * (1 if int(t / paso) % 2 else -1); x, z = p.x - dz / L * o, p.y + dx / L * o
        if cerca_de(0, x, z):
            s_ = float(sd_medio(np.array([x]), np.array([z]))[0])
            if s_ > 38 and not dentro(x, z, .5) and all(np.hypot(x - q[0], z - q[1]) > 15 for q in far): far.append((x, z))
for r in carga('segment'):
    if r['subtype'] != 'road' or r['class'] in ('track', 'path', 'steps', 'cycleway', 'footway'): continue
    g = geo(r['g'])
    if g.geom_type != 'LineString': continue
    for t in np.arange(15, g.length, 58):
        p = g.interpolate(t)
        if cerca_de(0, p.x, p.y) or donana(np.array([p.x]), np.array([p.y]))[0] or not (mx0 < p.x < 3250 and -3900 < p.y < 3150): continue
        luz.append((p.x, p.y))
print('farolas', len(far), 'luces', len(luz))

# ---------- 7. ortofoto ----------
def retoque(p, sat=1.55):
    """la PNOA sale apagada y fría: contraste, saturación y arena dorada, como en las fotos a pie de playa"""
    p = p / 255.0; l = p @ np.array([.3, .59, .11], np.float32); p = l[..., None] + (p - l[..., None]) * sat
    p = (p - .5) * 1.13 + .5; return np.clip(p * np.array([1.06, .985, .855], np.float32), 0, 1)
FONDO = np.array([.47, .40, .29], np.float32)
def textura(im, b, w, h, q, out, sdfun, m0, m1, sat=1.55):
    p = retoque(np.asarray(im.resize((w, h), Image.LANCZOS)).astype(np.float32), sat); x0_, z0_, sx, sz = rejilla(b, w, h)
    xs = (np.arange(w) + .5) * sx + x0_
    s = np.stack([sdfun(xs, np.full(w, (j + .5) * sz + z0_)) for j in range(h)]); t = np.clip((-s - m0) / (m1 - m0), 0, 1)[..., None]
    p = p * (1 - t) + FONDO * t
    Image.fromarray((p * 255).round().astype(np.uint8)).save(f'{OUT}/{out}', quality=q, method=6)
    import os; print(out, (w, h), os.path.getsize(f'{OUT}/{out}') // 1024, 'KB')
textura(cerca, CERCA, 4096, 2706, 66, 'cerca.webp', sd_medio, 2, 16)
textura(medio, MEDIO, 2560, 2298, 60, 'medio.webp', sd, 4, 26)
textura(lejos, LEJOS, 1280, 995, 62, 'lejos.webp', sd, 10, 90, .62)

textura(Image.open(f'{IN}/faro.png'), BONANZA, 1024, 928, 64, 'faro.webp', sd, 4, 22)

# ---------- 8. empaquetado ----------
blo = {}
def mete(k, v, t): blo[k] = np.asarray(v).astype(t)
mete('gx', np.round(gx * 10), '<i4'); mete('gz', np.round(gz * 10), '<i4')
q = np.round(hh * 20).astype(np.int32); dq = q.copy(); dq[:, 1:] -= q[:, :-1]; mete('h', dq, '<i2')     # 5 cm, delta por filas
mete('en', [len(e[0]) for e in ed], '<u1'); mete('ea', [round(e[1] * 10) for e in ed], '<u1'); mete('ef', [e[2] | e[3] << 4 for e in ed], '<u1')
xy = np.round(np.concatenate([e[0] for e in ed]) / U).astype(np.int32); dl = xy.copy(); dl[1:] -= xy[:-1]; mete('exy', np.where(np.abs(dl) > 32767, 0, dl), '<i2')
assert np.abs(dl).max() < 32768
mete('t', np.c_[[(round(t[0] / U), round(t[1] / U)) for t in arb]], '<i2'); mete('tr', [round(t[2] * 10) for t in arb], '<u1'); mete('tk', [t[3] for t in arb], '<u1')
mete('b', [(round(b[0] / U), round(b[1] / U)) for b in bar], '<i2'); mete('ba', [round((b[2] % (2 * np.pi)) / (2 * np.pi) * 255) for b in bar], '<u1'); mete('bl', [round(b[3] * 10) for b in bar], '<u1')
mete('f', [(round(b[0] / U), round(b[1] / U)) for b in far], '<i2'); mete('l', [(round(b[0] / U), round(b[1] / U)) for b in luz], '<i2')
cab, cuerpo = {}, b''
for k in sorted(blo, key=lambda k: -blo[k].itemsize):
    v = blo[k]; cab[k] = [v.dtype.str[1:], len(cuerpo), int(v.size)]; cuerpo += v.tobytes(); cuerpo += b'\0' * (-len(cuerpo) % 4)
meta = json.dumps(dict(v=cab, u=U, cerca=caja(CERCA), medio=caja(MEDIO), lejos=caja(LEJOS), faro=caja(BONANZA))).encode(); meta += b' ' * (-len(meta) % 4)
bruto = struct.pack('<I', len(meta)) + meta + cuerpo; z_ = zlib.compress(bruto, 9)
open(f'{OUT}/escena.bin', 'wb').write(z_); print('escena.bin', len(bruto) // 1024, '->', len(z_) // 1024, 'KB')
