# הרחבת הוד השרון דרומה לאורך דרך רמתיים, עד קניון שרונים: מוסיף ל-data/city.js את מה שחסר בו, בלי לשנות את הקיים.
#   python tools/extend-hod.py south-osm.json      (פלט Overpass ב-JSON, אותו מרכז: 32.155, 34.89)
import json, math, re, sys, subprocess
LAT, LON = 32.155, 34.89
KX, KZ = math.cos(math.radians(LAT)) * 111320.0, 110540.0
BOX = (-200, 540, 1330, 2700)  # x0, z0, x1, z1 — החלק הדרומי שאפשר לנסוע בו
M = 60
SRC = 'data/city.js'
js = open(SRC, encoding='utf-8').read()
if 'ext:' in js: sys.exit('data/city.js כבר הורחב')
old = json.loads(subprocess.check_output(['node', '-e', 'global.window={};require("./data/city.js");process.stdout.write(JSON.stringify(window.CITY_DATA))']))
els = json.load(open(sys.argv[1], encoding='utf-8'))['elements']
P = lambda q: (round((q['lon'] - LON) * KX, 1), round(-(q['lat'] - LAT) * KZ, 1))
num = lambda v: ('%.1f' % v).replace('.0', '') if ('%.1f' % v).endswith('.0') else '%.1f' % v
flat = lambda g: '[' + ','.join(num(c) for p in g for c in p) + ']'
Q = lambda s: 'null' if not s else json.dumps(s, ensure_ascii=False)
inb = lambda x, z, m=0: BOX[0] - m < x < BOX[2] + m and BOX[1] - m < z < BOX[3] + m
def ring(e):
    g = [P(p) for p in e['geometry']]
    return g[:-1] if len(g) > 1 and g[0] == g[-1] else g
mid = lambda g: (sum(p[0] for p in g) / len(g), sum(p[1] for p in g) / len(g))
def pip(x, z, p):
    c = False
    for i in range(len(p)):
        (ax, az), (bx, bz) = p[i], p[i - 1]
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax: c = not c
    return c
pairs = lambda a: [(a[i], a[i + 1]) for i in range(0, len(a), 2)]
oldB = [pairs(b['p']) for b in old['buildings']]; oldC = [mid(b) for b in oldB]
oldA = [(a['k'], mid(pairs(a['p']))) for a in old['areas']]
segs = [(q[i - 1], q[i]) for r in old['roads'] for q in [pairs(r['p'])] for i in range(1, len(q))]
def onold(x, z):
    for (ax, az), (bx, bz) in segs:
        if min(ax, bx) - 1.2 < x < max(ax, bx) + 1.2 and min(az, bz) - 1.2 < z < max(az, bz) + 1.2:
            ex, ez = bx - ax, bz - az; L = ex * ex + ez * ez
            t = max(0, min(1, ((x - ax) * ex + (z - az) * ez) / L)) if L else 0
            if math.hypot(x - ax - ex * t, z - az - ez * t) < 1.0: return True
    return False
B, R, A, POI, TR = [], [], [], [], []
AR = ('park', 'garden', 'playground', 'pitch', 'dog_park')
LU = ('grass', 'recreation_ground', 'village_green', 'meadow', 'orchard', 'forest')
for e in els:
    t = e['tags']
    if e['type'] == 'node':
        x, z = P(e)
        if not inb(x, z): continue
        if t.get('natural') == 'tree': TR.append((x, z))
        elif z > 690 and (t.get('shop') or t.get('amenity')):
            POI.append('{x:%s,z:%s,k:%s,n:%s,r:null}' % (num(x), num(z), Q('shop:' + t['shop'] if t.get('shop') else 'amenity:' + t['amenity']), Q(t.get('name'))))
        continue
    if 'building' in t:
        if int(t.get('layer', 0)) < 0 or t['building'] == 'roof': continue
        g = ring(e)
        if len(g) < 3: continue
        c = mid(g)
        if not inb(*c, 20) or any(math.hypot(c[0] - o[0], c[1] - o[1]) < 3 for o in oldC) or any(pip(*c, b) for b in oldB): continue
        lv = t.get('building:levels', '')
        B.append('{p:%s,l:%s,h:null,k:%s,n:%s,a:%s}' % (flat(g), lv if lv.isdigit() and lv != '0' else 'null', Q(t['building']), Q(t.get('name')), Q(t.get('amenity'))))
    elif 'highway' in t:
        if t['highway'] in ('proposed', 'construction') or int(t.get('layer', 0)) < 0 or t.get('tunnel'): continue
        g = [P(p) for p in e['geometry']]
        run = []
        def out():
            if len(run) > 1:
                R.append('{p:%s,t:%s,n:%s,ne:null,o:%d,ln:%s}' % (flat(run), Q(t['highway']), Q(t.get('name')), t.get('oneway') == 'yes', t.get('lanes') if t.get('lanes', '').isdigit() else 'null'))
            run.clear()
        for a, b in zip(g, g[1:]):
            m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if a == b: continue
            if (inb(*a, M) or inb(*b, M)) and not (onold(*a) and onold(*b) and onold(*m)):
                if not run: run.append(a)
                run.append(b)
            else: out()
        out()
    else:
        k = t['leisure'] if t.get('leisure') in AR else t['landuse'] if t.get('landuse') in LU else t['natural'] if t.get('natural') in ('wood', 'scrub', 'grassland') else 'parking' if t.get('amenity') == 'parking' else 'amenity' if t.get('amenity') else 'landuse_' + t['landuse'] if t.get('landuse') else None
        g = ring(e)
        if not k or len(g) < 3: continue
        c = mid(g); xs = [p[0] for p in g]; zs = [p[1] for p in g]
        if max(xs) < BOX[0] or min(xs) > BOX[2] or max(zs) < BOX[1] or min(zs) > BOX[3]: continue
        if any(o[0] == k and math.hypot(c[0] - o[1][0], c[1] - o[1][1]) < 6 for o in oldA): continue
        A.append('{p:%s,k:%s,n:%s,a:%s}' % (flat(g), Q(k), Q(t.get('name')), Q(t.get('amenity'))))
TR = [p for p in TR if all(math.hypot(p[0] - q[0], p[1] - q[1]) > 1 for q in old['trees'])]
def add(key, rows, sep=',\n'):
    global js
    i = js.index('\n' + key + ': [') + len(key) + 4
    j = js.index(']\n};' if key == 'trees' else '],\n', i)
    js = js[:j] + (sep if js[i:j].strip() else '') + sep.join(rows) + js[j:]
if TR: add('trees', ['[%s,%s]' % (num(a), num(b)) for a, b in TR], ',')
if POI: add('pois', POI)
add('areas', A); add('roads', R); add('buildings', B)
js = js.replace('window.CITY_DATA = {\n', 'window.CITY_DATA = {\nid: "hod", name: "הוד השרון", half: 640, base: [%d, %d, %d], ext: [%d, %d, %d, %d],\n' % (len(old['buildings']), len(old['roads']), len(old['areas']), *BOX), 1)
open(SRC, 'w', encoding='utf-8', newline='\n').write(js)
print('buildings +%d roads +%d areas +%d pois +%d trees +%d' % (len(B), len(R), len(A), len(POI), len(TR)))
