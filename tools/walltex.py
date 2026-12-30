#!/usr/bin/env python3
"""בונה את data/walltex.js: טיח, אבן מסותתת, בטון ואבן פראית מצולמים (CC0).
   שימוש: python3 tools/walltex.py <תיקיית Textures של com.mavrodiev.asset-library@1.4.0>
   כל מרקם: צבע מנורמל (128 = צבע הקיר עצמו) + גובה בקובץ נפרד לתבליט. 4×4 מטר, חוזר בלי תפר."""
import sys, os, io, base64
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, zoom
S = 1024
SRC = sys.argv[1]
def load(p, s=S):
    return np.asarray(Image.open(os.path.join(SRC, p)).convert('RGB').resize((s, s), Image.LANCZOS)).astype(float) / 255
def norm(a, r=None):
    # יחס לממוצע; r = הסרת כתמים גדולים מ־r פיקסלים
    m = a.mean((0, 1)) if r is None else np.stack([gf(a[..., c], r, mode='wrap') for c in range(3)], -1)
    return a / m
lum = lambda a: a @ np.array([.3, .59, .11])
def hp(h, r): return h - gf(h, r, mode='wrap')
def unit(h): h = h - h.mean(); return np.clip(h / (h.std() * 6 + 1e-9) + .5, 0, 1)
def pw(a, k): return np.clip(a, .05, 4) ** k
def rep(a, n): return np.tile(np.stack([np.asarray(Image.fromarray((np.clip(a[..., c], 0, 1) * 255).astype('uint8')).resize((S // n, S // n), Image.LANCZOS)) for c in range(3)], -1).astype(float) / 255, (n, n, 1))

pg, c34, c8 = load('PolyHaven/plaster_grey_04/plaster_grey_04_diff_1k.jpg'), load('ambientCG/Concrete034/Concrete034_1K-JPG_Color.jpg'), load('ambientCG/Concrete008/Concrete008_1K-JPG_Color.jpg')
sand, rock = load('PolyHaven/coast_sand_01/coast_sand_01_diff_1k.jpg'), load('PolyHaven/rock_face_03/rock_face_03_diff_1k.jpg')
tile = load('PolyHaven/large_floor_tiles_02/large_floor_tiles_02_diff_1k.jpg')

out = {}
# ---- טיח: הכתמים של הקיר המצולם + גרגר של שפריץ ----
g = hp(lum(rep(sand, 2)), 6); g = g / g.std()
col = pw(norm(pg), .8) * (1 + .035 * np.clip(g, -2.5, 2.5))[..., None]
out['plaster'] = (col, unit(np.clip(g, -2, 2.5) + .5 * hp(lum(pg), 10) / hp(lum(pg), 10).std()))
# ---- בטון: לוחות תבנית מצולמים ----
b = lum(c8); col = pw(norm(c8), 1.0) * pw(norm(c34), .5) * pw(norm(pg), .35)
out['concrete'] = (col, unit(np.clip(hp(b, 12) / hp(b, 12).std(), -4, 2)))

# ---- אבן: נדבכים, כל אבן חתוכה ממקום אחר בצילום ----
def ashlar(rows, wmin, wmax, seed, srcs, joint, tone, chis):
    r = np.random.default_rng(seed); u = S / 4
    col, h = np.zeros((S, S, 3)), np.zeros((S, S))
    ys = np.linspace(0, S, rows + 1).round().astype(int)
    for j in range(rows):
        y0, y1 = ys[j], ys[j + 1]; H = y1 - y0
        ws = []
        while sum(ws) < S / u - wmin * .5: ws.append(wmin + r.random() * (wmax - wmin))
        xs = np.concatenate([[0], np.cumsum(ws)]) / sum(ws) * S; off = int(r.random() * .5 * u); xs = xs.round().astype(int)
        for a, c in zip(xs[:-1], xs[1:]):
            W = c - a; src, hs = srcs[int(r.random() * len(srcs))]
            oy, ox = int(r.random() * (S - H)), int(r.random() * (S - W))
            p, q = src[oy:oy + H, ox:ox + W], hs[oy:oy + H, ox:ox + W]
            if r.random() < .5: p, q = p[:, ::-1], q[:, ::-1]
            t = 1 + (r.random() - .5) * tone; w = (r.random() - .5) * tone * .55
            p = p * np.array([t * (1 + w * .5), t, t * (1 - w)])
            Y, X = np.mgrid[0:H, 0:W]; wob = 1.0
            e = np.minimum(np.minimum(X, W - 1 - X), np.minimum(Y, H - 1 - Y)) + .5
            e = e + gf(r.normal(size=(H, W)), 3) * 6 * wob
            m = np.clip((e - joint) / 1.6, 0, 1); bev = np.clip((e - joint) / 7, 0, 1) ** .6
            mort = np.array([.80, .77, .72]) * (1 + gf(r.normal(size=(H, W)), 1)[..., None] * .12)
            ix = (np.arange(a, c) + off) % S
            col[y0:y1, ix] = p * (.86 + .14 * bev)[..., None] * m[..., None] + mort * (1 - m)[..., None]
            h[y0:y1, ix] = (.55 * bev + q * chis) * m + .02 * (1 - m)
    return col, h
def hn(a, r, s=1): x = hp(lum(a), r); return np.clip(x / x.std() * .16 * s, -.45, .45)
limes = [(pw(norm(rep(sand, 1), 90), .42), hn(sand, 14)), (pw(norm(pg, 120), .9) * pw(norm(sand, 60), .2), hn(sand, 8, .8)), (pw(norm(tile, 200), .28) * pw(norm(sand, 80), .25), hn(sand, 14))]
c, h = ashlar(12, .42, .95, 5, limes, 2.0, .17, .55)
out['stone'] = (c / c.mean((0, 1)), np.clip(h, 0, 1))
# אבן פראית (טובזה): פני סלע
rk = [(pw(norm(rock, 110), .55), hn(rock, 45, 1.5)), (pw(norm(rock[::-1], 110), .5) * pw(norm(sand, 60), .2), hn(rock[::-1], 45, 1.5))]
c, h = ashlar(14, .28, .7, 9, rk, 2.2, .24, .8)
out['rough'] = (c / c.mean((0, 1)), np.clip(h, 0, 1))

def b64(im, q):
    f = io.BytesIO(); im.save(f, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode()
js = '// קירות מצולמים (CC0: Poly Haven, ambientCG) - נוצר על ידי tools/walltex.py, רישיון ב־walltex-LICENSE.txt\nwindow.WALLTEX={'
prev = Image.new('RGB', (2048, 1024))
for i, (k, (c, h)) in enumerate(out.items()):
    if k in ('stone', 'rough'): g = lum(c)[..., None]; c = g + (c - g) * (.62 if k == 'stone' else .5)
    c = c / c.mean((0, 1)); ci = Image.fromarray(np.clip(c * 128, 0, 255).astype('uint8')); hi = Image.fromarray((h * 255).astype('uint8'))
    a, b = b64(ci, 62), b64(hi.convert('RGB').resize((S // 2, S // 2), Image.LANCZOS), 55)
    print(k, len(a) // 1024, len(b) // 1024, 'KB', c.std())
    js += f"{k}:['{a}','{b}'],"
    prev.paste(Image.fromarray(np.clip(c * np.array([200, 190, 170]), 0, 255).astype('uint8')).resize((512, 512)), (i * 512, 0)); prev.paste(hi.resize((512, 512)).convert('RGB'), (i * 512, 512))
open(os.path.join(os.path.dirname(__file__), '..', 'data', 'walltex.js'), 'w').write(js + '};\n')
prev.save('/tmp/wtex/prev.png')
