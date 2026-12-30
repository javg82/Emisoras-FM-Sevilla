"""Marco común: metros locales con origen junto al muelle de Bajo de Guía.
x = este, z = sur, y = altura. Todo es lineal en lon/lat, suficiente para 9 km."""
import numpy as np
L0, A0 = -6.3524, 36.7890
KX, KZ = 89246.0, 110968.0
CERCA = (-6.3600, 36.7845, -6.3440, 36.7930)   # ortofoto a 0,35 m/px
MEDIO = (-6.4050, 36.7600, -6.3150, 36.8250)   # a 2-3 m/px
LEJOS = (-6.52, 36.69, -6.20, 36.89)           # a 19 m/px
BONANZA = (-6.3385, 36.8010, -6.3330, 36.8050)  # entorno del faro, a 0,48 m/px
def xz(lon, lat): return (np.asarray(lon) - L0) * KX, -(np.asarray(lat) - A0) * KZ
def caja(b):  # x0,z0,x1,z1
    x0, z0 = xz(b[0], b[3]); x1, z1 = xz(b[2], b[1]); return float(x0), float(z0), float(x1), float(z1)
