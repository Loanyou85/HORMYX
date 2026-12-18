"""Prépare le logo HORMYX fourni (assets/logo-source.webp) pour le web.

Le logo n'est PAS modifié : on retire seulement le cadre noir autour de la tuile
blanche arrondie, puis on le redimensionne (header, favicon, icônes PWA).
Usage : python3 scripts/process_logo.py
"""
from PIL import Image
import numpy as np

src = Image.open("assets/logo-source.webp").convert("RGB")
a = np.asarray(src)

# Limites de la tuile blanche
ys, xs = np.where(a.min(axis=2) > 235)
box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
tile = src.crop(box)
w, h = tile.size
side = max(w, h)
sq = Image.new("RGB", (side, side), (0, 0, 0))
sq.paste(tile, ((side - w) // 2, (side - h) // 2))

# Coins : le noir du fichier devient transparent (pixels de la tuile inchangés)
arr = np.asarray(sq).astype(np.float32)
chroma = arr.max(axis=2) - arr.min(axis=2)
alpha = np.where(chroma > 30, 255, np.clip(arr.mean(axis=2) / 235.0, 0, 1) * 255)
rgb = np.asarray(sq).copy()
rgb[alpha < 255] = 255  # bord anti-crénelé : blanc + alpha, pas de gris
logo = Image.fromarray(np.dstack([rgb, alpha.astype(np.uint8)]), "RGBA")

logo.resize((512, 512), Image.LANCZOS).save("public/logo.png", optimize=True)
for s in (192, 512):
    logo.resize((s, s), Image.LANCZOS).save(f"public/icon-{s}.png", optimize=True)
for s in (32, 48):
    logo.resize((s, s), Image.LANCZOS).save(f"public/favicon-{s}.png", optimize=True)
# iOS applique son propre arrondi : fond blanc plein
apple = Image.new("RGB", (180, 180), (255, 255, 255))
apple.paste(logo.resize((180, 180), Image.LANCZOS), (0, 0), logo.resize((180, 180), Image.LANCZOS))
apple.save("public/apple-touch-icon.png", optimize=True)
print("tuile", box)
