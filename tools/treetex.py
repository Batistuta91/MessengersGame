# בונה את data/treetex.js: אטלס עלווה (צבע + שקיפות) ושתי קליפות, מצילומים.
# מקור: ez-tree מאת Daniel Greenheck (רישיון MIT; הקליפות מ־ambientCG, רישיון CC0).
# שימוש: python3 tools/treetex.py <תיקייה עם הקבצים שחולצו מהחבילה> data/treetex.js
import sys, io, base64, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
rnd = random.Random(7)
def twig(n):
    im = Image.open(f'{SRC}/{n}').convert('RGBA'); return im.crop(im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox())
ASH, ASP, OAK = twig('x16_ME.png'), twig('x17_wE.png'), twig('x18_cE.png')
def ramp(im, stops, gain=1.0):
    a = np.asarray(im).astype(float); l = (a[..., 0] * .35 + a[..., 1] * .5 + a[..., 2] * .15) / 255
    al = a[..., 3] > 40; lo, hi = np.percentile(l[al], [3, 98]); t = np.clip((l - lo) / (hi - lo), 0, 1) ** gain
    xs = np.linspace(0, 1, len(stops)); o = a.copy()
    for c in range(3): o[..., c] = np.interp(t, xs, [s[c] for s in stops])
    return Image.fromarray(o.astype('uint8'), 'RGBA')
def tone(im, m, sat=1.0):
    a = np.asarray(im).astype(float); g = a[..., :3].mean(-1, keepdims=True); a[..., :3] = np.clip((g + (a[..., :3] - g) * sat) * np.array(m), 0, 255); return Image.fromarray(a.astype('uint8'), 'RGBA')
FIC = ramp(ASP, [(34, 50, 20), (80, 112, 42), (124, 156, 66), (200, 216, 150)], .9)
PIS = tone(ASH, (1.28, 1.24, 1.1), .85)
OLI = ramp(ASH, [(56, 62, 44), (108, 118, 86), (152, 162, 126), (196, 202, 176)], .9)
WHT = ramp(ASP, [(120, 112, 118), (196, 190, 194), (236, 232, 234), (255, 255, 255)], .8)
STEM = (74, 60, 44, 255)
def place(tile, im, x, y, ang, size, lum):
    k = size / im.height; t = im.resize((max(2, int(im.width * k)), int(size)), Image.LANCZOS)
    pad = Image.new('RGBA', (t.width * 2 + 4 + t.height * 2, t.height * 2 + 4)); cx = pad.width // 2
    pad.paste(t, (cx - t.width // 2, 2)); pad = pad.rotate(ang, Image.BICUBIC, center=(cx, t.height + 2))
    a = np.asarray(pad).astype(float); a[..., :3] = np.clip(a[..., :3] * lum, 0, 255); pad = Image.fromarray(a.astype('uint8'), 'RGBA')
    # צל רך על מה שמאחור
    al = pad.getchannel('A'); sh = Image.new('RGBA', pad.size, (8, 14, 6, 0)); sh.putalpha(al.filter(ImageFilter.GaussianBlur(9)).point(lambda v: int(v * .42)))
    base = tile.getchannel('A').copy(); off = (int(x - cx), int(y - t.height - 2))
    lay = Image.new('RGBA', tile.size); lay.paste(sh, (off[0] + 5, off[1] + 9)); out = Image.alpha_composite(tile, lay); out.putalpha(base)
    lay = Image.new('RGBA', tile.size); lay.paste(pad, off); return Image.alpha_composite(out, lay)
def spray(S, kinds, n, size, spread=1.0):
    T = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(T); W = S / 1024
    top = (S * .5, S * .34); d.line([(S * .5, S), (S * .49, S * .7), top], fill=STEM, width=int(13 * W))
    jobs = []
    for i in range(n):
        f = i / (n - 1); s = -1 if i % 2 else 1; y = S * (.95 - .56 * f); a = s * (76 - 50 * f) * spread + rnd.uniform(-12, 12); L = size * S * (1.0 - .28 * abs(f - .4)) * rnd.uniform(.85, 1.1)
        jobs.append((rnd.random() * .7 + f * .3, S * .5 + rnd.uniform(-10, 10) * W, y, a, L))
    jobs.append((.5, *top, 0, size * S * .72))
    jobs.sort()
    for i, (_, x, y, a, L) in enumerate(jobs):
        T = place(T, kinds[i % len(kinds)], x, min(y, S * .97), a, L, .60 + .5 * i / len(jobs))
    return T
def frond(W, H):
    k = 2; T = Image.new('RGBA', (W * k, H * k)); d = ImageDraw.Draw(T); cy = H * k / 2; n = 118
    for layer in range(2):
        for i in range(n):
            f = i / (n - 1); x = (10 + f * (W - 60)) * k; L = H * k * .60 * math.sin(min(1, f * 1.5 + .22) * 1.57) * (1 - .62 * f * f)
            for s in (1, -1):
                a = s * (1.13 - .72 * f + rnd.uniform(-.09, .09)); l = L * rnd.uniform(.86, 1.02); ex, ey = x + math.cos(a) * l, cy + math.sin(a) * l * .98; w = 5.2 * k * (1 - .35 * f)
                nx, ny = -math.sin(a) * w, math.cos(a) * w; m = .32; mx, my = x + (ex - x) * m, cy + (ey - cy) * m; g = rnd.uniform(.72, 1.1) * (.72 + .3 * layer); c = lambda q: tuple(int(min(255, v * g * q)) for v in (92, 112, 62)) + (255,)
                if ey < 4 or ey > H * k - 4: ey = max(4, min(H * k - 4, ey))
                d.polygon([(x, cy), (mx + nx, my + ny), (ex, ey), (mx, my)], fill=c(1.12)); d.polygon([(x, cy), (mx, my), (ex, ey), (mx - nx, my - ny)], fill=c(.78))
    d.polygon([(0, cy - 9 * k), (W * k * .96, cy - 1), (W * k * .96, cy + 1), (0, cy + 9 * k)], fill=(158, 156, 96, 255))
    return T.resize((W, H), Image.LANCZOS)
A = Image.new('RGBA', (2048, 2048))
A.paste(spray(1024, [FIC], 13, .43), (0, 0))
A.paste(spray(1024, [PIS, PIS, tone(PIS, (.9, 1, .9))], 14, .45), (1024, 0))
A.paste(spray(1024, [OLI], 15, .43), (0, 1024))
A.paste(frond(1024, 512), (1024, 1024))
A.paste(spray(512, [WHT], 11, .43), (1024, 1536))
A.paste(spray(512, [WHT], 30, .25, 1.1), (1536, 1536))
# צבע אטום שממשיך מעבר לקצה העלה, כדי שלא יהיו שוליים כהים מרחוק
a = np.asarray(A).astype(np.float32); al = a[..., 3:] / 255; rgb = a[..., :3] * al; w = al.copy()
fill, fw = np.zeros_like(rgb), np.zeros_like(w)
def box(m, r):
    c = np.cumsum(np.pad(m, ((r + 1, r), (0, 0)), 'edge').astype(np.float64), 0); return ((c[2 * r + 1:] - c[:-2 * r - 1]) / (2 * r + 1)).astype(np.float32)
for r in (2, 5, 12, 40, 120):
    b = lambda ch: box(box(ch, r).T, r).T
    B = np.stack([b(rgb[..., c]) for c in range(3)], -1); Bw = b(w[..., 0])[..., None]; ok = (fw < .5) & (Bw > .004); fill = np.where(ok, B / np.maximum(Bw, 1e-4), fill); fw = np.where(ok, 1, fw)
col = np.where(al > .6, a[..., :3], fill * (1 - al) + a[..., :3] * al)
def url(im, q, **k): o = io.BytesIO(); im.save(o, 'WEBP', quality=q, method=6, **k); print(im.size, len(o.getvalue()) // 1024, 'KB'); return 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode()
def bark(c, ao, size, m, sat, crop=None):
    im = Image.open(f'{SRC}/{c}').convert('RGB'); s = Image.open(f'{SRC}/{ao}').convert('L').resize(im.size); x = np.asarray(im).astype(float); g = x.mean(-1, keepdims=True); x = (g + (x - g) * sat) * (.55 + .45 * np.asarray(s)[..., None] / 255) * np.array(m)
    return Image.fromarray(np.clip(x, 0, 255).astype('uint8')).resize(size, Image.LANCZOS)
J = {'col': url(Image.fromarray(np.clip(col, 0, 255).astype('uint8')), 74), 'a': url(A.getchannel('A').convert('RGB'), 60), 'bark': url(bark('x13_EE.jpeg', 'x12_BE.jpeg', (512, 512), (1.12, 1.12, 1.1), .75), 78), 'palm': url(bark('x9_SB.jpeg', 'x8_dB.jpeg', (512, 512), (1.75, 1.95, 2.05), .5), 74)}
open(OUT, 'w').write("// עלווה וקליפות מצולמות (tools/treetex.py). מקור: ez-tree, Daniel Greenheck — רישיון MIT; קליפות: ambientCG — CC0\nwindow.TREETEX = {" + ','.join(f'{k}: "{v}"' for k, v in J.items()) + "};\n")
bg = Image.new('RGB', (2048, 2048), (120, 160, 215)); bg.paste(A, (0, 0), A); bg.resize((1100, 1100)).save('/tmp/atlas.jpg')
