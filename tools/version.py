# עדכון גרסאות ב־index.html לפני פרסום:  python tools/version.py 20261224m
# קבצי js ו־css מקבלים את המספר שנכתב; קבצי lib ו־data (הגדולים) מקבלים גרסה לפי התוכן שלהם,
# כך שמי שכבר שיחק לא מוריד אותם שוב כל עוד לא השתנו.
import hashlib, json, pathlib, re, sys

root = pathlib.Path(__file__).resolve().parent.parent
page = root / 'index.html'
s = page.read_bytes().decode('utf8')


def ver(rel):
    return 'h' + hashlib.md5((root / rel).read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:8]


if len(sys.argv) > 1:
    s = re.sub(r'((?:js|css|music)/[\w.-]+\?v=)[\w]+', lambda m: m[1] + sys.argv[1], s)
s = re.sub(r'((?:lib|data)/[\w.-]+)\?v=\w+', lambda m: m[1] + '?v=' + ver(m[1]), s)
s = re.sub(r"(?<!js/)(city[\w-]*\.js)\?v=\w+", lambda m: m[1] + '?v=' + ver('data/' + m[1]), s)
late = {p.stem: ver('data/' + p.name) for p in sorted((root / 'data').glob('*.js')) if p.stem.startswith('npc_') or p.stem in ('shaliach', 'peopletex')}
s = re.sub(r'window\.DATA_V = \{.*?\};', lambda m: 'window.DATA_V = ' + json.dumps(late, separators=(',', ':')) + ';', s)
page.write_bytes(s.encode('utf8'))
print(len(re.findall(r'\?v=', s)), 'versions,', len(late), 'late files')
