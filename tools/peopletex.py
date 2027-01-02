#!/usr/bin/env python3
"""בונה את data/peopletex.js: עור ופנים ברזולוציה גבוהה, קפלי בד אמיתיים, סריגה וארג, צורות פנים וצל פינות לכל דמות.
   שימוש: python3 tools/peopletex.py <ara3d-data@1.4.0/assets/web/textures> <makehuman/data מהמאגר של makehumancommunity> <Textures של com.mavrodiev.asset-library@1.4.0>
   הכול CC0. דורש: numpy scipy pillow trimesh embreex."""
import sys, os, io, re, json, glob, struct, base64
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, rotate, zoom
TEX, MH, AL = sys.argv[1:4]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
b64 = lambda b: base64.b64encode(b).decode()
def webp(a, q, mode='RGB', **k):
    im = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype('uint8'), mode)
    f = io.BytesIO(); im.save(f, 'WEBP', quality=q, method=6, **k); return f.getvalue()
img = lambda p: np.asarray(Image.open(p).convert('RGB')).astype(float) / 255
out = {}

# ================= עור: רק הפנים והידיים חדים; הגוף (תמיד מתחת לבגד) מטושטש לגמרי =================
SK = {'m1': 'young_caucasian_male', 'm2': 'young_caucasian_male2', 'm3': 'young_asian_male', 'm4': 'middleage_caucasian_male', 'm5': 'middleage_asian_male', 'm6': 'old_caucasian_male', 'm7': 'young_african_male',
      'f1': 'young_caucasian_female', 'f2': 'young_caucasian_female2', 'f3': 'young_asian_female', 'f4': 'middleage_caucasian_female', 'f5': 'middleage_asian_female', 'f6': 'old_caucasian_female', 'f7': 'young_african_female'}
yy, xx = np.mgrid[0:1024, 0:1024]
sharp = np.zeros((1024, 1024)); sharp[175:880, 645:] = 1; sharp[815:1010, 372:790] = 1
sharp = gf(sharp, 6)[..., None]
skins = {}
for k, n in SK.items():
    a = img(f'{TEX}/skin_{n}.jpg')
    a[700:, 985:] = a[650, 1015]  # סימן המים בפינה, מחוץ לעור
    avg = a[470:600, 745:790].reshape(-1, 3).mean(0)  # המצח: הגוון הבסיסי
    low = np.stack([gf(a[..., c], 34) for c in range(3)], -1)
    o = a * sharp + low * (1 - sharp)
    d = webp(o, 84); skins[k] = {'d': b64(d), 'avg': [round(float(v), 3) for v in avg]}
    print(k, len(d) // 1024, 'K', skins[k]['avg'])
out['skin'] = skins

# ================= קפלים: גובה מתוך מפות הנורמל של הבגדים =================
def height(nm):
    n = nm * 2 - 1; bad = nm.sum(-1) < .9
    gx, gy = -n[..., 0] / np.clip(n[..., 2], .3, 1), n[..., 1] / np.clip(n[..., 2], .3, 1)
    gx[bad] = gy[bad] = 0; gx, gy = np.clip(gx, -1, 1), np.clip(gy, -1, 1)
    h, w = gx.shape; fx, fy = np.meshgrid(np.fft.fftfreq(w) * 2j * np.pi, np.fft.fftfreq(h) * 2j * np.pi)
    den = (fx * np.conj(fx) + fy * np.conj(fy)).real; den[0, 0] = 1
    H = np.fft.ifft2((np.conj(fx) * np.fft.fft2(gx) + np.conj(fy) * np.fft.fft2(gy)) / den).real
    return H - gf(H, 45)
H3 = height(img(f'{TEX}/outfit_male_casualsuit03_normal.jpg'))
# (x0, y0, x1, y1) של אזורים עם קפלים טובים; הכתפיים והשרוולים שוכבים, לכן מסובבים
P = [(160, 90, 400, 560, 0), (560, 110, 790, 560, 0), (310, 790, 530, 950, 0), (20, 560, 105, 860, 0), (130, 770, 280, 980, 0), (730, 590, 960, 700, 90), (590, 720, 800, 830, 90), (600, 875, 830, 960, 90)]
S = 512; rng = np.random.default_rng(11); acc = np.zeros((S, S)); w2 = np.zeros((S, S)) + 1e-6
for i in range(170):
    x0, y0, x1, y1, r = P[rng.integers(len(P))]
    q = H3[y0:y1, x0:x1]; q = np.rot90(q) if r else q
    if rng.random() < .5: q = q[:, ::-1]
    q = rotate(q, rng.uniform(-18, 18), reshape=False, order=1, mode='nearest')
    q = zoom(q, rng.uniform(.6, 1.0), order=1); h, w = q.shape
    v, u = np.mgrid[0:h, 0:w]; m = np.clip(1 - ((u / w - .5) * 2) ** 2, 0, 1) ** 1.5 * np.clip(1 - ((v / h - .5) * 2) ** 2, 0, 1) ** 1.5
    m = m ** 2 * (.4 + rng.random())
    Y, X = (v + rng.integers(S)) % S, (u + rng.integers(S)) % S
    np.add.at(acc, (Y, X), (q - (q * m).sum() / m.sum()) * m); np.add.at(w2, (Y, X), m)
F = acc / w2; F -= gf(F, 60, mode='wrap'); F = np.clip(F / (F.std() * 6.5) + .5, 0, 1)

# ================= סריגה וארג =================
lum = lambda a: a @ np.array([.3, .59, .11])
kn = lum(np.asarray(Image.open(f'{AL}/ambientCG/Fabric019/Fabric019_1K-JPG_Color.jpg').convert('RGB').resize((S, S), Image.LANCZOS)) / 255.)
wv = lum(np.asarray(Image.open(f'{AL}/ambientCG/Fabric031/Fabric031_1K-JPG_Color.jpg').convert('RGB').resize((S, S), Image.LANCZOS)) / 255.)
nrm = lambda a, r, k: np.clip((a - gf(a, r, mode='wrap')) / ((a - gf(a, r, mode='wrap')).std() * k) + .5, 0, 1)
out['cloth'] = []  # שלוש תמונות אפורות (קפלים, סריגה, ארג) — js/realchar.js מחבר אותן למרקם אחד
for a, q in ((F, 86), (nrm(kn, 20, 6), 70), (nrm(wv, 30, 7), 60)): d = webp(np.repeat(a[..., None], 3, 2), q); out['cloth'].append(b64(d)); print('cloth', len(d) // 1024, 'K')
for k in ('02', '03', '04', '06'):
    d = webp(img(f'{TEX}/outfit_male_casualsuit{k}_normal.jpg'), 80); out['n' + k] = b64(d); print('n' + k, len(d) // 1024, 'K')

# ================= שיער: בהירות יחסית (הצבע נקבע בקוד) ואלפא =================
out['hair'] = {}
for k in ('short01', 'short02', 'short03', 'short04', 'bob02', 'ponytail01'):
    a = np.asarray(Image.open(f'{TEX}/hair_{k}.png').convert('RGBA')).astype(float) / 255; l, al = lum(a[..., :3]), a[..., 3]
    w = np.clip(al, .001, 1); m = gf(l * w, 22) / gf(w, 22); far = (l * w).sum() / w.sum()
    r = (l + .03) / (m + .03) * ((m + .05) / (far + .05)) ** .35; r = np.where(al > .02, r, 1); q = np.clip(.5 + .42 * np.log(np.clip(r, .1, 8)), 0, 1)
    al = gf(al, 2.6 if k[0] == 's' else 1.1)
    d = webp(Image.fromarray((np.dstack([q, q, q, al]) * 255).round().astype('uint8'), 'RGBA'), 56, alpha_quality=45); out['hair'][k] = b64(d); print('hair', k, len(d) // 1024, 'K')

# ================= צורות פנים =================
# לכל נקודת uv של הפנים: תזוזה במטרים לכל צורה. העיניים עצמן לא זזות
V, VT, pair = [], [], {}
grp = ''
for l in open(f'{MH}/3dobjs/base.obj'):
    s = l.split()
    if not s: continue
    if s[0] == 'v': V.append([float(t) for t in s[1:4]])
    elif s[0] == 'vt': VT.append([float(s[1]), float(s[2])])
    elif s[0] == 'g': grp = s[1]
    elif s[0] == 'f' and grp == 'body':
        for q in s[1:]: a = q.split('/'); pair[int(a[1]) - 1] = int(a[0]) - 1
V, VT = np.array(V), np.array(VT)
def target(*names):
    D = np.zeros_like(V)
    for n in names:
        for l in open(f'{MH}/targets/{n}.target'):
            if l[0] == '#' or not l.strip(): continue
            s = l.split(); D[int(s[0])] += [float(t) for t in s[1:4]]
    return D * .1
SH = {'noseW': ['nose/nose-scale-horiz-incr'], 'noseD': ['nose/nose-scale-depth-incr'], 'hump': ['nose/nose-hump-incr'], 'noseV': ['nose/nose-scale-vert-incr'], 'tip': ['nose/nose-point-up'],
      'chinW': ['chin/chin-width-incr'], 'chinP': ['chin/chin-prominent-incr'], 'jaw': ['chin/chin-bones-incr'], 'cheek': ['cheek/l-cheek-volume-incr', 'cheek/r-cheek-volume-incr'],
      'bone': ['cheek/l-cheek-bones-incr', 'cheek/r-cheek-bones-incr'], 'fat': ['head/head-fat-incr'], 'mouthW': ['mouth/mouth-scale-horiz-incr']}
D = {k: target(*v) for k, v in SH.items()}
# מרכז העין: הנקודה הקדמית של גלגלי העיניים בבסיס
E = []
grp = ''
for l in open(f'{MH}/3dobjs/base.obj'):
    s = l.split()
    if s and s[0] == 'g': grp = s[1]
    elif s and s[0] == 'f' and re.search('eye', grp) and 'lash' not in grp: E += [(grp, int(q.split('/')[0]) - 1) for q in s[1:]]
L = np.array([V[i] for g, i in E if V[i][0] > 0]); ec = (L.max(0) + L.min(0)) / 2; print('eye', ec, {g for g, _ in E})
r = np.minimum(np.linalg.norm(V - ec, axis=1), np.linalg.norm(V - ec * [-1, 1, 1], axis=1))
keep = np.clip((r - .21) / .2, 0, 1); keep = (keep * keep * (3 - 2 * keep))[:, None]
neck = np.clip((V[:, 1] - (ec[1] - 2.0)) / .7, 0, 1)[:, None]
for k in D: D[k] = D[k] * keep * neck
vt = np.array(sorted(pair)); vi = np.array([pair[t] for t in vt]); stack = np.stack([D[k][vi] for k in SH], 1)
on = np.abs(stack).max((1, 2)) > 5e-5; vt, stack = vt[on], stack[on]
sc = np.abs(stack).max((0, 2)); print('morph', len(vt), dict(zip(SH, (sc * 1000).round(1))))
uv = (np.stack([VT[vt][:, 0], 1 - VT[vt][:, 1]], 1) * 16384).round().astype('<u2')
out['face'] = {'n': int(len(vt)), 'k': list(SH), 's': [round(float(s), 6) for s in sc], 'uv': b64(uv.tobytes()), 'd': b64((stack / sc[None, :, None] * 127).round().astype('i1').tobytes())}

# ================= צל פינות לכל נקודה =================
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
rng = np.random.default_rng(3); g = rng.normal(size=(96, 3)); g /= np.linalg.norm(g, axis=1)[:, None]
def glb(s):
    for m in re.finditer(r'[A-Za-z0-9+/=]{5000,}', s):
        b = base64.b64decode(m[0]); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
        if j.get('materials'): return j, b[20 + jl + 8:]
def acc_(j, B, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; t = {5126: '<f4', 5123: '<u2', 5125: '<u4'}[a['componentType']]
    assert not v.get('byteStride') or v['byteStride'] == n * np.dtype(t).itemsize
    return np.frombuffer(B, t, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
ao = {}
for f in sorted(glob.glob(f'{ROOT}/data/npc_*.js')) + [f'{ROOT}/data/shaliach.js']:
    key = os.path.basename(f)[:-3].replace('npc_', ''); j, B = glb(open(f, encoding='utf8').read()); parts = []
    for m in j['meshes']:
        for p in m['primitives']:
            A = p['attributes']; parts.append((j['materials'][p['material']]['name'], acc_(j, B, A['POSITION']), acc_(j, B, A['NORMAL']), acc_(j, B, p['indices']).reshape(-1, 3)))
    cov = [q for q in parts if not re.search('eye|lash|brow|beard|moust|short0|bob0|ponytail|long0', q[0])]
    n = 0; VV, FF = [], []
    for q in cov: VV.append(q[1]); FF.append(q[3].astype(int) + n); n += len(q[1])
    R = RayMeshIntersector(trimesh.Trimesh(np.concatenate(VV), np.concatenate(FF), process=False)); o = {}
    for name, p, nn, ix in parts:
        if re.search('eyebrow|lash|low-poly|beard|moust', name): continue
        nn = nn / np.maximum(1e-6, np.linalg.norm(nn, axis=1))[:, None]; dot = nn @ g.T
        sgn = np.sign(dot); d = g[None] * sgn[..., None]; w = np.abs(dot)
        org = np.repeat(p + nn * .004, 96, 0); dd = d.reshape(-1, 3).astype(float)
        loc, ri, _ = R.intersects_location(org, dd, multiple_hits=False)
        t = np.full(len(org), 9.); t[ri] = np.linalg.norm(loc - org[ri], axis=1)
        vis = np.clip(t / .35, 0, 1).reshape(len(p), 96)
        a = (vis * w).sum(1) / w.sum(1)
        o[name.split('.')[-1]] = b64((np.clip(a, 0, 1) * 255).round().astype('u1').tobytes())
    ao[key] = o; print('ao', key, {k: len(v) for k, v in o.items()})
out['ao'] = ao
s = '// דמויות: עור, צורות פנים וקפלי בד מ־MakeHuman (CC0); סריגה וארג מ־ambientCG (CC0). נבנה על ידי tools/peopletex.py\nwindow.PEOPLETEX=' + json.dumps(out, separators=(',', ':')) + ';\n'
open(f'{ROOT}/data/peopletex.js', 'w', encoding='utf8', newline='\n').write(s); print('total', len(s) // 1024, 'K')
