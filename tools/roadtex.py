#!/usr/bin/env python3
"""בונה את data/roadtex.js: אספלט, אבנים משתלבות, מרצפות חצר ובטון של אבן שפה, מצילומים (CC0).
   שימוש: python3 tools/roadtex.py <תיקיית Textures של com.mavrodiev.asset-library@1.4.0>
   כל מרקם: צבע + גובה (לתבליט). pave = 2.8×2 מ' (u=0 בצד הכביש), slab = 2×2 מ', asph = 3.1 מ', curb = יחסי (128 = צבע האבן)."""
import sys, os, io, base64, re
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
S = 1024; SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
def img(im, s=S): return np.asarray(im.convert('RGB').resize((s, s), Image.LANCZOS)).astype(float) / 255
def load(p, s=S): return img(Image.open(os.path.join(SRC, p)), s)
lum = lambda a: a @ np.array([.3, .59, .11])
hp = lambda h, r: h - gf(h, r, mode='wrap')
def flat(a, r): return a / np.stack([gf(a[..., c], r, mode='wrap') for c in range(3)], -1)
std = lambda h: h / h.std()
rng = np.random.default_rng(77)
cp = load('PolyHaven/concrete_pavement_02/concrete_pavement_02_diff_1k.jpg')
ca = load('PolyHaven/clean_asphalt/clean_asphalt_diff_1k.jpg'); sand = load('PolyHaven/coast_sand_01/coast_sand_01_diff_1k.jpg'); c34 = load('ambientCG/Concrete034/Concrete034_1K-JPG_Color.jpg')
old = img(Image.open(io.BytesIO(base64.b64decode(re.search(r"asphalt:'data:[^,]*,([^']*)'", open(HERE + '/../data/ground.js').read()).group(1)))))
out = {}
# ---- אספלט: גרגירי חצץ ----
g = std(hp(lum(old), 5)); g2 = std(hp(lum(sand), 3)); gr = np.clip(.75 * g + .45 * np.roll(g2, 301, 0), -2.6, 3)
base = np.array([112, 114, 122]) / 255 * old.mean((0, 1))
c = base * (flat(ca, 200) ** 1.1) * (flat(old, 60) ** .6) * (1 + .17 * gr)[..., None]
w = np.clip(gr - 1.6, 0, 1)[..., None]; c = c * (1 - .35 * w) + np.array([.47, .45, .42]) * .35 * w   # אבנים בהירות שנחשפו
out['asph'] = (c, np.clip(.5 + gf(gr, .8) * .2, 0, 1))
# ---- אריחים: כל אבן נחתכת ממקום אחר בצילום ----
stoneA, sg = flat(c34, 120), std(hp(lum(sand), 4))
CELL = []                                                              # פנים של 36 האריחים בצילום, בלי התפרים, כל אחד מנורמל
for j in range(6):
    for i in range(6):
        q = cp[int((j + .1) * S / 6):int((j + .9) * S / 6), int((i + .1) * S / 6):int((i + .9) * S / 6)]; CELL.append(q / q.mean((0, 1)))
def stone(k, w):
    q = CELL[int(rng.random() * 36)]
    if k > q.shape[0] or w > q.shape[1]: q = np.stack([np.asarray(Image.fromarray(q[..., c].astype('float32')).resize((max(w, 137), max(k, 137)), Image.BICUBIC)) for c in range(3)], -1)
    y, x = int(rng.random() * (q.shape[0] - k + 1)), int(rng.random() * (q.shape[1] - w + 1)); q = q[y:y + k, x:x + w]
    return q[::-1] if rng.random() < .5 else q[:, ::-1]
def tiles(cells, W, H, joint, bevel, wear, tone=.24):
    col, h = np.zeros((S, S, 3)), np.full((S, S), .08); r = rng
    js = np.array([.50, .46, .39]) * flat(sand, 40) ** .8 * .92; col[:] = js
    ax, ay = W / S, H / S                                             # מטר לפיקסל
    for (x0, y0, x1, y1, tint) in cells:
        i0, i1, j0, j1 = [int(round(v)) for v in (x0 / ax, x1 / ax, y0 / ay, y1 / ay)]
        w, k = i1 - i0, j1 - j0
        if w < 2 or k < 2: continue
        oy, ox = int(r.random() * (S - k)), int(r.random() * (S - w)); m = r.random()
        B = np.clip(stone(k, w), .2, 3); p = stoneA[oy:oy + k, ox:ox + w] ** 1.2 * B ** (.55 if m < .7 else .85); gl = std(lum(B) - lum(B).mean())
        Y, X = np.mgrid[0:k, 0:w]; e = np.minimum(np.minimum(X + .5, w - .5 - X) * ax, np.minimum(Y + .5, k - .5 - Y) * ay)
        e = e + gf(r.normal(size=(k, w)), 2.2) * .0035 * wear
        mk = np.clip((e - joint) / .0022, 0, 1); bv = np.clip((e - joint) / bevel, 0, 1) ** .7
        t = tint * (1 + (r.random() - .5) * tone) * (1 + (np.array([r.random(), r.random(), r.random()]) - .5) * .02)
        q = p * t * (.80 + .20 * bv)[..., None]
        tilt = ((X / w - .5) * (r.random() - .5) + (Y / k - .5) * (r.random() - .5)) * .16 + (r.random() - .5) * .10
        yy, xx = np.arange(j0, j1) % S, np.arange(i0, i1) % S
        a = np.ix_(yy, xx); col[a] = q * mk[..., None] + col[a] * (1 - mk)[..., None]
        h[a] = (.62 * bv + .1 + tilt + np.clip(gl, -2, 2) * .035) * mk + .08 * (1 - mk)
    return col, np.clip(h, 0, 1)
GREY, RED = np.array([.715, .695, .650]), np.array([.62, .405, .335])
cells = []
for y in range(20):
    for x in range(-1, 14):
        q = x + (.5 if y % 2 else 0)
        if q + 1 <= 0 or q >= 13.6: continue
        cells.append((max(q, -.5) * .2, y * .1, min(q + 1, 13.6) * .2, (y + 1) * .1, RED if 10 <= q < 11 else GREY))
for y in range(4): cells.append((2.72, y * .5, 2.8, y * .5 + .5, GREY * .93))                         # אבן גן
cells = [c for c in cells if c[0] >= 0] + [(0, c[1], c[2], c[3], c[4]) for c in cells if c[0] < 0]
out['pave'] = tiles(cells, 2.8, 2, .003, .009, 1)
cells = [(x * .4, y * .4, x * .4 + .4, y * .4 + .4, np.array([.735, .70, .635]) * (1 if (x * 3 + y * 5) % 4 else .93)) for y in range(5) for x in range(5)]
out['slab'] = tiles(cells, 2, 2, .003, .008, .8, .13)
# ---- בטון אבן השפה: יחסי ----
c = flat(c34, 160) ** 1.8 * (1 + .07 * np.clip(sg, -2.5, 2.5))[..., None]; c = c / c.mean((0, 1)) * .5
out['curb'] = (c, np.clip(.5 + .13 * np.clip(sg, -3, 3) + .5 * (lum(flat(c34, 60)) - 1) * 4, 0, 1))
def b64(im, q): f = io.BytesIO(); im.save(f, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode()
js = '// כבישים ומדרכות מצולמים (CC0: Poly Haven, ambientCG) - נוצר על ידי tools/roadtex.py, רישיון ב־walltex-LICENSE.txt\nwindow.WALLTEX=Object.assign(window.WALLTEX||{},{'
prev = Image.new('RGB', (2400, 1200))
for i, (k, (c, h)) in enumerate(out.items()):
    z = 512 if k == 'curb' else S
    ci = Image.fromarray(np.clip(c * 255, 0, 255).astype('uint8')).resize((z, z), Image.LANCZOS); hi = Image.fromarray((h * 255).astype('uint8')).convert('RGB').resize((S // 2, S // 2), Image.LANCZOS)
    a, b = b64(ci, 60), b64(hi, 50); print(k, len(a) // 1024, len(b) // 1024, 'KB', c.mean((0, 1)).round(3)); js += f"{k}:['{a}','{b}'],"
    prev.paste(ci.resize((600, 600)), (i * 600, 0)); prev.paste(hi.resize((600, 600)), (i * 600, 600))
open(HERE + '/../data/roadtex.js', 'w').write(js + '});\n'); prev.save('/tmp/wtex/prev2.png')
