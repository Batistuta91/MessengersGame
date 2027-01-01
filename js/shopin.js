// נכנסים לחנויות: כל חנות ברחוב (js/shops.js) נפתחת לחדר בתלת־ממד עם מוכר, ולכל סוג יש מה לעשות בו.
// מספרה — תספורת ופאות, אופטיקה — משקפיים, יודאיקה — כובע או כיפה: המראה נשמר ורואים אותו בעיר.
// אוכל — בוחרים, מברכים את הברכה הנכונה ומקבלים כוח לרוץ. פרחים, ספרים ונרות — מתנה לבית חב״ד.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const BR = { ha: 'המוציא', mz: 'מזונות', etz: 'העץ', ad: 'האדמה', sh: 'שהכול' };
  // לפי הסדר של K ב־js/shops.js. items: [שם, דגם, ברכה]
  const FOOD = {
    0: [['משולש פיצה', 'pizza', 'ha'], ['צ׳יפס', 'chips', 'ad'], ['מים קרים', 'water', 'sh']],
    1: [['פלאפל בפיתה', 'pita', 'ha'], ['צ׳יפס', 'chips', 'ad'], ['לימונדה', 'lemon', 'sh']],
    2: [['תפוח', 'apple', 'etz'], ['שוקולד', 'choc', 'sh'], ['עוגיות', 'cookies', 'mz'], ['מים קרים', 'water', 'sh']],
    3: [['קפה הפוך', 'coffee', 'sh'], ['עוגת שמרים', 'cake', 'mz'], ['קרואסון', 'croissant', 'mz']],
    7: [['בורקס גבינה', 'burekas', 'mz'], ['קרואסון', 'croissant', 'mz'], ['תה חם', 'tea', 'sh']],
    9: [['תפוח', 'apple', 'etz'], ['בננה', 'banana', 'ad'], ['ענבים', 'grapes', 'etz'], ['אבטיח', 'melon', 'ad']],
    11: [['שווארמה בלאפה', 'laffa', 'ha'], ['צ׳יפס', 'chips', 'ad'], ['מים קרים', 'water', 'sh']],
  };
  const PRICE = { pizza: 12, chips: 15, water: 7, pita: 20, lemon: 10, apple: 3, choc: 8, cookies: 10, coffee: 14, cake: 16, croissant: 12, burekas: 16, tea: 8, banana: 3, grapes: 9, melon: 10, laffa: 45, flowers: 35, book: 40, candles: 15, cut: 50, payot: 15 };
  const NIS = (n) => ' · ' + n + ' ₪';
  const NOTE = {
    apple: 'תפוח גדל על עץ', grapes: 'ענבים גדלים על עץ; על היין מברכים הגפן', banana: 'הבננה היא צמח ולא עץ, ולכן האדמה', melon: 'אבטיח גדל על הקרקע', chips: 'תפוח אדמה גדל באדמה',
    coffee: 'על משקאות מברכים שהכול', tea: 'על משקאות מברכים שהכול', water: 'על מים מברכים שהכול', lemon: 'על משקאות מברכים שהכול', choc: 'על שוקולד נהוג לברך שהכול',
    cookies: 'מאפה מדגן שאינו לחם', cake: 'מאפה מדגן שאינו לחם', croissant: 'מאפה מדגן שאינו לחם', burekas: 'מאפה מדגן שאינו לחם', pizza: 'פיצה על בצק לחם: נוטלים ידיים ומברכים המוציא', pita: 'פיתה היא לחם: נוטלים ידיים ומברכים המוציא', laffa: 'לאפה היא לחם: נוטלים ידיים ומברכים המוציא',
  };
  const QUOTES = [
    ['״ואהבת לרעך כמוך״', 'ויקרא י״ט, י״ח'], ['״הוי מקבל את כל האדם בסבר פנים יפות״', 'שמאי, פרקי אבות א׳'], ['״איזהו חכם? הלומד מכל אדם״', 'בן זומא, פרקי אבות ד׳'],
    ['״לא עליך המלאכה לגמור, ולא אתה בן חורין ליבטל ממנה״', 'רבי טרפון, פרקי אבות ב׳'], ['״מצווה גוררת מצווה״', 'בן עזאי, פרקי אבות ד׳'], ['״איזהו עשיר? השמח בחלקו״', 'בן זומא, פרקי אבות ד׳'],
  ];
  const CUTS = [['קצר', 0.955, 'crop'], ['מסודר', 0.985, 'neat'], ['מלא', 1.03, null]], PAYOT = [['בלי', 0], ['קצרות', 0.075], ['ארוכות ומסולסלות', 0.15]];
  const HATS = [['מגבעת', { hat: 'chabad' }, 0], ['המבורג', { hat: 'homburg' }, 120], ['כיפה שחורה', { hat: null, kippah: 0x15161a, kippahPlain: true }, 0], ['כיפה כחולה', { hat: null, kippah: 0x23417f, kippahPlain: false }, 30], ['כיפה לבנה', { hat: null, kippah: 0xf1efe8, kippahPlain: false }, 30]];
  const GLASS = [['בלי', null, 0], ['משקפי ראייה', true, 90], ['משקפי שמש', 'sun', 70]];
  const MEN = [
    ['אבי', 'dati', { height: 1.77, kippah: 0x23315c, hair: 0x2a1c12, beard: 0x2a1c12, skin: 0xd6a27c }], ['יוסי', 'secular2', { height: 1.79, hair: 0x3a2818, skin: 0xe0b48e, noBeard: true }],
    ['מוטי', 'striped', { height: 1.74, kippah: 0x17181c, hair: 0x17120f, skin: 0xb87f56, noBeard: true }], ['שמעון', 'secular1', { height: 1.75, hair: 0x5a4230, skin: 0xe6bf9c, noBeard: true }],
  ];
  const WOMEN = [['דבורה', 'w_datia', { height: 1.64, tichel: 0x35506b, hair: 0x3a2616, skin: 0xe2b593 }], ['רותי', 'w_datia', { height: 1.65, tichel: 0x7a3348, hair: 0x3a2616, skin: 0xd9a582 }]];
  const APRON = ['#b3271e', '#d9731a', '#1f8a4c', '#5a3520', '#26384c', '#7a3a94', '#30343a', '#c25412', '#1b3a8a', '#33802f', '#f2f4f4', '#93431f'];

  // החנויות המיוחדות של דרך רמתיים: נתונים וציוד ב־js/shopx.js
  const X = G.SHOPX || {};
  BR.gf = 'הגפן';
  Object.assign(PRICE, X.PRICE, { hcake: 0 });
  Object.assign(NOTE, X.NOTE, { hcake: 'עוגה היא מאפה מדגן שאינו לחם' });
  const foodOf = (d) => FOOD[d.k] || (d.k === 18 && X.FOOD[d.m]) || null;

  // ================= דגמים קטנים (מטרים, הבסיס ב־y=0) =================
  const kit = () => G.RIDE_KIT;
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, s) => new T.CylinderGeometry(a, b, h, s || 16), sph = (r) => new T.SphereGeometry(r, 16, 12);
  const wedge = (a, r, h) => new T.CylinderGeometry(r, r, h, 14, 1, false, 0, a);
  const ITEM = {
    pizza: () => { const L = [[wedge(0.8, 0.17, 0.012), '#e0a659', 0, 0.006, 0], [wedge(0.8, 0.15, 0.008), '#f4cf62', 0, 0.016, 0]]; for (const [a, d] of [[0.25, 0.06], [0.5, 0.1], [0.2, 0.12], [0.62, 0.06]]) L.push([cyl(0.013, 0.013, 0.005, 10), '#c23a22', Math.sin(a) * d, 0.022, Math.cos(a) * d]); for (let i = 0; i <= 6; i++) { const a = (i / 6) * 0.8; L.push([sph(0.016), '#d08c42', Math.sin(a) * 0.165, 0.014, Math.cos(a) * 0.165]); } return L; },
    chips: () => { const L = [[cyl(0.05, 0.035, 0.09, 14), '#d9342b', 0, 0.045, 0]], r = G.rng(5); for (let i = 0; i < 16; i++) L.push([box(0.009, 0.08, 0.009), i % 3 ? '#f3c54b' : '#e8ae35', (r() - 0.5) * 0.07, 0.1 + r() * 0.02, (r() - 0.5) * 0.07, (r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5]); return L; },
    water: () => [[cyl(0.032, 0.034, 0.16, 18), '#a9dcf3', 0, 0.08, 0], [cyl(0.013, 0.032, 0.04, 18), '#a9dcf3', 0, 0.18, 0], [cyl(0.014, 0.014, 0.02, 14), '#2f6fb5', 0, 0.208, 0], [cyl(0.0345, 0.0345, 0.06, 18), '#2f79c4', 0, 0.09, 0]],
    lemon: () => [[cyl(0.04, 0.03, 0.13, 18), '#f3e36b', 0, 0.065, 0], [cyl(0.026, 0.026, 0.006, 18), '#ffd83a', 0.03, 0.135, 0, 0, 0, 1.2], [cyl(0.004, 0.004, 0.13, 6), '#e2574c', -0.012, 0.15, 0, 0, 0, 0.2]],
    pita: () => { const L = [[sph(0.085), '#e3bd84', 0, 0.085, 0, 0, 0, 0, 1, 1, 0.5]], r = G.rng(8); for (let i = 0; i < 9; i++) L.push([sph(0.02), ['#8a5a26', '#7a4c1e', '#4f8f3a', '#d8412f'][i % 4], (r() - 0.5) * 0.11, 0.15 + r() * 0.02, (r() - 0.5) * 0.05]); L.push([box(0.12, 0.1, 0.075), '#f4f1e8', 0, 0.045, 0]); return L; },
    laffa: () => [[cyl(0.035, 0.04, 0.2, 18), '#dfb67a', 0, 0.045, 0, 0, 0, Math.PI / 2], [cyl(0.042, 0.042, 0.11, 18), '#f4f1e8', -0.05, 0.045, 0, 0, 0, Math.PI / 2], [sph(0.03), '#8a4a26', 0.1, 0.05, 0], [sph(0.014), '#4f8f3a', 0.112, 0.066, 0.012], [sph(0.012), '#d8412f', 0.115, 0.045, -0.014]],
    apple: () => [[sph(0.042), '#cf2f2a', 0, 0.04, 0, 0, 0, 0, 1, 0.92, 1], [cyl(0.003, 0.003, 0.025, 6), '#5b3a1e', 0, 0.086, 0, 0, 0, 0.2], [box(0.022, 0.002, 0.012), '#4f9a3a', 0.014, 0.09, 0, 0, 0, 0.4]],
    banana: () => [[new T.TorusGeometry(0.075, 0.017, 10, 18, 2.0), '#f4d23c', 0, 0.02, 0.02, -Math.PI / 2, 0, 0.55], [new T.TorusGeometry(0.075, 0.017, 10, 18, 2.0), '#efc832', 0.012, 0.045, 0.035, -Math.PI / 2, 0.1, 0.7]],
    grapes: () => { const L = [], r = G.rng(3); for (let i = 0; i < 26; i++) { const t = i / 26; L.push([sph(0.014), i % 3 ? '#6a2f7a' : '#7f3f90', (r() - 0.5) * 0.09 * (1.1 - t * 0.6), 0.015 + r() * 0.035, -0.06 + t * 0.13]); } L.push([cyl(0.003, 0.003, 0.05, 6), '#5b6b2e', 0, 0.05, -0.075, 0.9]); return L; },
    melon: () => [[wedge(1.1, 0.13, 0.035), '#e5463f', -0.05, 0.02, -0.05], [wedge(1.1, 0.138, 0.033), '#f3f0d8', -0.05, 0.019, -0.05], [wedge(1.1, 0.147, 0.031), '#2f7d3a', -0.05, 0.018, -0.05]],
    choc: () => [[box(0.14, 0.012, 0.065), '#4a2413', 0, 0.008, 0], [box(0.085, 0.015, 0.068), '#b3271e', -0.03, 0.008, 0]],
    cookies: () => [0, 1, 2].map((i) => [cyl(0.04, 0.042, 0.013, 18), i % 2 ? '#c98f4e' : '#d9a562', (i - 1) * 0.012, 0.008 + i * 0.014, 0]).concat([[sph(0.007), '#3a1d10', 0.01, 0.045, 0.01], [sph(0.007), '#3a1d10', 0.03, 0.045, -0.012]]),
    coffee: () => [[cyl(0.045, 0.032, 0.07, 22), '#f6f4ee', 0, 0.045, 0], [cyl(0.041, 0.041, 0.004, 22), '#b98452', 0, 0.079, 0], [cyl(0.02, 0.02, 0.005, 16), '#f3e3cc', 0, 0.08, 0], [cyl(0.075, 0.07, 0.01, 26), '#f6f4ee', 0, 0.005, 0], [new T.TorusGeometry(0.018, 0.005, 8, 16), '#f6f4ee', 0.055, 0.048, 0]],
    tea: () => [[cyl(0.035, 0.03, 0.1, 20), '#c4742a', 0, 0.055, 0], [cyl(0.037, 0.032, 0.103, 20), '#d99a54', 0, 0.053, 0], [cyl(0.055, 0.05, 0.008, 22), '#f6f4ee', 0, 0.004, 0], [box(0.018, 0.003, 0.03), '#4f9a3a', 0, 0.107, 0]],
    cake: () => [[box(0.13, 0.055, 0.075), '#c98a45', 0, 0.03, 0], [box(0.132, 0.01, 0.077), '#7a431c', 0, 0.036, 0], [box(0.132, 0.01, 0.077), '#5a2d12', 0, 0.018, 0], [box(0.13, 0.008, 0.075), '#f7efe0', 0, 0.061, 0]],
    croissant: () => { const L = []; for (let i = -3; i <= 3; i++) L.push([sph(0.034 - Math.abs(i) * 0.006), i % 2 ? '#d1893a' : '#c47a2e', i * 0.026, 0.028, i * i * 0.006, 0, 0, 0, 0.85, 0.85, 1.15]); return L; },
    burekas: () => [[new T.CylinderGeometry(0.085, 0.085, 0.035, 3), '#d39a48', 0, 0.02, 0], [new T.CylinderGeometry(0.06, 0.08, 0.018, 3), '#e2b364', 0, 0.044, 0]].concat([[0, 0], [0.02, 0.02], [-0.02, 0.015], [0.005, -0.03], [0.012, 0.038]].map(([x, z]) => [sph(0.004), '#f7ecd0', x, 0.054, z])),
  };
  Object.assign(ITEM, X.ITEM, { hcake: ITEM.cake });
  const at = (L, x, y, z, ry, k) => {
    // הזזה של דגם שלם: מוסיפים לכל חלק מיקום; סיבוב סביב y
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0); k = k || 1;
    return L.map((p) => { const q = p.slice(), X = p[2] || 0, Z = p[4] || 0; q[2] = x + (X * c + Z * s) * k; q[3] = y + (p[3] || 0) * k; q[4] = z + (Z * c - X * s) * k; if (!(p[5] || p[7])) q[6] = (p[6] || 0) + (ry || 0); for (const i of [8, 9, 10]) q[i] = (p[i] || 1) * k; return q; });
  };

  // ================= חדר =================
  function makeRoom(o) {
    const { door, isTouch, ver } = o, k = door.k, r = G.rng(100 + k * 7 + door.v), R = (a, b) => a + (b - a) * r();
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1.8, 0.05, 30), P = [];
    scene.background = new T.Color(0xd9d4c8);
    const add = (...a) => P.push(a), put = (L) => { for (const q of L) P.push(q); };
    const pick = (a) => a[(r() * a.length) | 0], salon = k === 6 || k === 8 || k === 10 || k === 12 || k === 14;
    const W2 = 3.1, ZB = -2.3, H = 2.95;
    const tex = (w, h, rx, ry, fn) => { const t = G.canvasTex(w, h, fn, true, true); t.repeat.set(rx, ry); return t; };
    const plane = (w, h, m, x, y, z, rx, ry) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx || 0, ry || 0, 0); p.receiveShadow = true; scene.add(p); return p; };
    // ---------- מעטפת ----------
    const wallC = ['#f0dcc0', '#f4e4c4', '#e9efe4', '#e8d9c6', '#e6dcc9', '#efe6f0', '#e4ebef', '#f3e2c8', '#ece4d2', '#e6efdf', '#e6f0ee', '#ecd8c2', '#e3eef2', '#e9e2d2', '#efe6d8', '#dfe2e4', '#f0e8d8', '#eceee9', '#f3ead6', '#e6f0e2', '#e4e8ea', '#f4ecee', '#fdf3d8'][k], wood = k === 3 || k === 4 || k === 8 || k === 14 || k === 16 || k === 17 || k === 22;
    const floorM = new T.MeshLambertMaterial({ map: tex(64, 64, wood ? 4 : 6, wood ? 3 : 5, (g, w) => {
      if (wood) for (let i = 0; i < 4; i++) { g.fillStyle = G.shade('#a87647', (i % 2 ? 0.05 : -0.06)); g.fillRect(0, i * 16, w, 16); g.fillStyle = 'rgba(50,25,8,0.5)'; g.fillRect(0, i * 16, w, 0.6); g.fillRect((i * 23) % 64, i * 16, 0.6, 16); }
      else { g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? (salon ? '#3b4046' : '#d9cdb8') : '#efebe2'; g.fillRect(i * 32 + 0.4, j * 32 + 0.4, 31.2, 31.2); } }
    }) });
    plane(W2 * 2, 6.4, floorM, 0, 0, 0.9, -Math.PI / 2);
    const tiled = [0, 1, 7, 11, 9, 2].includes(k);
    const wm = new T.MeshLambertMaterial({ map: tex(64, 64, 3, 1.5, (g, w) => { g.fillStyle = wallC; g.fillRect(0, 0, w, w); for (let i = 0; i < 160; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(110,80,50,0.05)'; g.fillRect((i * 37) % 64, (i * 53) % 64, 1.6, 1.6); } }) });
    plane(W2 * 2, H, wm, 0, H / 2, ZB);
    plane(6.4, H, wm, -W2, H / 2, 0.9, 0, Math.PI / 2);
    plane(6.4, H, wm, W2, H / 2, 0.9, 0, -Math.PI / 2);
    plane(W2 * 2, 6.4, new T.MeshLambertMaterial({ color: 0xf5f2ea }), 0, H, 0.9, Math.PI / 2);
    if (tiled) plane(W2 * 2, 1.3, new T.MeshLambertMaterial({ map: tex(32, 32, 20, 4.4, (g, w) => { g.fillStyle = '#cfcabd'; g.fillRect(0, 0, w, w); g.fillStyle = '#fbfaf5'; g.fillRect(1, 1, 30, 30); g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(3, 3, 26, 5); }) }), 0, 1.5, ZB + 0.01);
    add(box(W2 * 2, 0.1, 0.03), '#6b5a48', 0, 0.05, ZB + 0.02);
    // שלט החנות על הקיר
    const light = ((c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.55)(new T.Color(door.c)); // שלט בהיר: אותיות כהות
    const sg = new T.Mesh(new T.PlaneGeometry(2.3, 0.42), new T.MeshBasicMaterial({ map: G.textTex(door.name, { w: 180, h: 33, size: 22, bg: door.c, fg: light ? '#22303a' : '#fff6df', border: light ? '#22303a' : '#fff6df' }) }));
    sg.position.set(0, 2.58, ZB + 0.07); scene.add(sg);
    add(box(2.4, 0.5, 0.05), G.shade(door.c, -0.4), 0, 2.58, ZB + 0.035);
    // מנורות
    for (const x of [-1.6, 0, 1.6]) { add(cyl(0.006, 0.006, 0.42, 6), '#33363a', x, H - 0.21, 0.1); add(cyl(0.05, 0.17, 0.13, 20), '#2f3338', x, H - 0.46, 0.1); }
    for (const x of [-1.6, 0, 1.6]) { const b = new T.Mesh(sph(0.05), new T.MeshBasicMaterial({ color: 0xfff1c8 })); b.position.set(x, H - 0.53, 0.1); scene.add(b); }
    const shelf = (x, y, w, d, c) => { add(box(w, 0.035, d || 0.26), c || '#9a6a3c', x, y, ZB + (d || 0.26) / 2 + 0.01); };
    const GOODS = ['#d8412f', '#f0b429', '#2f8f4e', '#2f6fb5', '#f2efe6', '#e4752b', '#7b3f98', '#1f9aa0', '#b98b56'];
    const TOP = 0.96;
    let spin = null;
    // ---------- דלפק ----------
    if (!salon) {
      add(box(3.5, 0.9, 0.62), k === 3 || k === 4 ? '#6b452a' : '#e9e4d8', 0, 0.45, 0);
      add(box(3.5, 0.62, 0.02), G.shade(door.c, -0.05), 0, 0.5, 0.32);
      add(box(3.5, 0.03, 0.03), '#f6e7c0', 0, 0.78, 0.335); add(box(3.5, 0.03, 0.03), '#f6e7c0', 0, 0.22, 0.335);
      add(box(3.64, 0.05, 0.74), k === 3 || k === 4 ? '#8d5c36' : '#c9c4b8', 0, 0.935, 0);
      // קופה
      add(box(0.3, 0.1, 0.28), '#2b2e33', 1.38, TOP + 0.05, -0.05); add(box(0.28, 0.2, 0.03), '#1d2024', 1.38, TOP + 0.22, -0.02, -0.35); add(box(0.24, 0.15, 0.005), '#9fd6ef', 1.38, TOP + 0.222, -0.042, -0.35);
      // קופת צדקה
      add(box(0.13, 0.17, 0.11), '#2f6fb5', -1.52, TOP + 0.085, 0.12); add(box(0.06, 0.008, 0.012), '#101318', -1.52, TOP + 0.172, 0.12);
      const pl = new T.Mesh(new T.PlaneGeometry(0.11, 0.06), new T.MeshBasicMaterial({ map: G.textTex('צדקה', { w: 44, h: 24, size: 15, bg: '#ffffff', fg: '#1b3a8a', border: '#1b3a8a' }) })); pl.position.set(-1.52, TOP + 0.09, 0.177); scene.add(pl);
    }
    // ---------- מה שיש בכל חנות ----------
    if (foodOf(door)) {
      // הסחורה עצמה, על מגשים בדלפק
      const it = foodOf(door), n = it.length, w = 2.3 / n;
      it.forEach((q, i) => {
        const x = -1.12 + (i + 0.5) * w, L = ITEM[q[1]]();
        add(box(w - 0.08, 0.02, 0.5), '#d9dcdd', x, TOP + 0.01, -0.02);
        const cols = Math.max(2, Math.floor((w - 0.1) / 0.17));
        for (let a = 0; a < cols; a++) for (let b = 0; b < 2; b++) put(at(L, x + (a - (cols - 1) / 2) * 0.165, TOP + 0.02, -0.13 + b * 0.22, R(-0.3, 0.3)));
      });
    }
    if (k === 0) {
      add(box(1.7, 1.25, 0.6), '#8f4a30', -1.9, 1.35, ZB + 0.3); add(box(1.8, 0.75, 0.62), '#6d3a27', -1.9, 0.38, ZB + 0.31);
      add(cyl(0.42, 0.42, 0.02, 28), '#2a0f07', -1.9, 1.32, ZB + 0.605, Math.PI / 2, 0, 0, 1.25, 1, 0.8); add(cyl(0.3, 0.3, 0.02, 24), '#ff8a2c', -1.9, 1.27, ZB + 0.612, Math.PI / 2, 0, 0, 1.2, 1, 0.55); add(cyl(0.18, 0.18, 0.02, 20), '#ffd36a', -1.9, 1.24, ZB + 0.62, Math.PI / 2, 0, 0, 1.3, 1, 0.5);
      for (const y of [1.45, 1.95]) { shelf(1.6, y, 2.2); for (let i = 0; i < 6; i++) add(box(0.3, 0.035, 0.24), i % 2 ? '#e9e2d0' : '#d8412f', 0.85 + (i % 3) * 0.55, y + 0.04 + ((i / 3) | 0) * 0.04, ZB + 0.15); }
    } else if (k === 1 || k === 11 || k === 7) {
      add(box(2.2, 0.9, 0.55), '#c9ced2', 1.5, 0.45, ZB + 0.3); add(box(2.2, 0.03, 0.57), '#eef1f2', 1.5, 0.91, ZB + 0.3);
      if (k === 11) {
        // שיפוד השווארמה מסתובב
        const g = new T.Group(), q = []; for (let i = 0; i < 15; i++) q.push([cyl(0.1 + 0.075 * Math.sin((i / 15) * 2.6 + 0.35), 0.1 + 0.075 * Math.sin(((i - 1) / 15) * 2.6 + 0.35), 0.05, 18), i % 2 ? '#8a4a26' : '#a35c30', R(-0.008, 0.008), i * 0.047, R(-0.008, 0.008)]);
        q.push([cyl(0.012, 0.012, 1.0, 8), '#d8dcde', 0, 0.4, 0]);
        const m = new T.Mesh(kit().fuse(q), new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; g.add(m); g.position.set(1.0, 1.05, ZB + 0.36); scene.add(g); spin = g;
        add(box(0.42, 0.95, 0.05), '#5a5f63', 1.0, 1.45, ZB + 0.08); for (let i = 0; i < 4; i++) add(box(0.32, 0.03, 0.02), '#ff6a24', 1.0, 1.15 + i * 0.2, ZB + 0.115);
      } else { for (let i = 0; i < 4; i++) { add(box(0.44, 0.05, 0.4), '#b9bfc3', 0.7 + i * 0.5, 0.95, ZB + 0.3); for (let j = 0; j < 14; j++) add(sph(0.034), k === 1 ? pick(['#8a5a26', '#7a4c1e']) : pick(['#d39a48', '#c98a3a']), 0.7 + i * 0.5 + R(-0.17, 0.17), 1.0, ZB + 0.3 + R(-0.15, 0.15)); } }
      shelf(-1.5, 1.45, 2.4); shelf(-1.5, 1.95, 2.4);
      for (let i = 0; i < 11; i++) { add(cyl(0.05, 0.05, 0.17, 14), pick(['#d8412f', '#f0b429', '#2f8f4e', '#e9e4d0']), -2.55 + i * 0.21, 1.55, ZB + 0.14); add(cyl(0.042, 0.042, 0.02, 14), '#2b2e33', -2.55 + i * 0.21, 1.645, ZB + 0.14); if (i % 2) add(cyl(0.085, 0.085, 0.16, 16), '#e3bd84', -2.5 + i * 0.21, 2.05, ZB + 0.14); }
    } else if (k === 2) {
      for (let j = 0; j < 5; j++) { const y = 0.45 + j * 0.44; if (y > 2.2) break; shelf(-0.55, y, 4.7, 0.3, '#e6e3da'); for (let x = -2.8; x < 1.7; ) { const w = R(0.09, 0.2), h = R(0.16, 0.3), c = pick(GOODS); if (r() < 0.35) add(cyl(w / 2.2, w / 2.2, h, 12), c, x + w / 2, y + h / 2 + 0.02, ZB + 0.17); else { add(box(w - 0.012, h, 0.17), c, x + w / 2, y + h / 2 + 0.02, ZB + 0.16); add(box(w - 0.04, h * 0.35, 0.004), '#fbf6e8', x + w / 2, y + h * 0.55, ZB + 0.248); } x += w; } }
      add(box(1.0, 2.1, 0.6), '#f4f6f6', 2.45, 1.05, ZB + 0.32); add(box(0.86, 1.8, 0.02), '#20343d', 2.45, 1.12, ZB + 0.625); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) add(cyl(0.045, 0.045, 0.22, 12), pick(['#ffffff', '#2f79c4', '#d8412f', '#f0b429', '#5fa07a']), 2.1 + i * 0.14, 0.46 + j * 0.43, ZB + 0.66);
    } else if (k === 3) {
      // מכונת אספרסו, כוסות ותפריט על לוח
      add(box(2.6, 0.9, 0.5), '#5a3520', 1.3, 0.45, ZB + 0.28); add(box(2.66, 0.04, 0.54), '#8d5c36', 1.3, 0.92, ZB + 0.28);
      add(box(0.85, 0.42, 0.42), '#c9ced2', 1.1, 1.18, ZB + 0.3); add(box(0.87, 0.08, 0.44), '#b3271e', 1.1, 1.42, ZB + 0.3); for (const x of [0.88, 1.32]) { add(cyl(0.045, 0.045, 0.07, 16), '#2b2e33', x, 1.16, ZB + 0.54); add(cyl(0.012, 0.012, 0.14, 8), '#2b2e33', x, 1.12, ZB + 0.6, Math.PI / 2); }
      for (let i = 0; i < 8; i++) add(cyl(0.04, 0.03, 0.065, 16), '#f6f4ee', 0.8 + (i % 4) * 0.2, 1.5 + ((i / 4) | 0) * 0.066, ZB + 0.3);
      for (let i = 0; i < 4; i++) { add(cyl(0.07, 0.07, 0.2, 16), pick(['#5a2d12', '#7a431c', '#3a2010']), 1.85 + i * 0.2, 1.05, ZB + 0.28); add(cyl(0.072, 0.072, 0.03, 16), '#caa15a', 1.85 + i * 0.2, 1.165, ZB + 0.28); }
      const m = new T.Mesh(new T.PlaneGeometry(1.7, 1.0), new T.MeshLambertMaterial({ map: G.canvasTex(170, 100, (g) => { g.fillStyle = '#23292a'; g.fillRect(0, 0, 170, 100); g.fillStyle = '#f3ead2'; g.direction = 'rtl'; g.textAlign = 'center'; g.font = 'bold 17px Rubik, Arial'; g.fillText('היום אצלנו', 85, 22); g.font = '12px Rubik, Arial'; ['קפה הפוך', 'עוגת שמרים', 'קרואסון חם', 'שיהיה בוקר טוב!'].forEach((s, i) => g.fillText(s, 85, 42 + i * 16)); }) }));
      m.position.set(-1.6, 1.65, ZB + 0.05); scene.add(m); add(box(1.8, 1.1, 0.04), '#7b4c28', -1.6, 1.65, ZB + 0.025);
    } else if (k === 4) {
      for (let j = 0; j < 5; j++) { const y = 0.3 + j * 0.42; shelf(0, y, 5.9, 0.3, '#7b4c28'); for (let x = -2.9; x < 2.85; ) { const w = R(0.025, 0.06), h = R(0.22, 0.33), c = pick(['#5b1f1c', '#1f3a5a', '#24503a', '#6b4a1e', '#3a2a4a', '#8c2f1e', '#c9b48a', '#22252b']); add(box(w - 0.004, h, 0.19), c, x + w / 2, y + h / 2 + 0.02, ZB + 0.17); if (r() < 0.6) add(box(w - 0.012, 0.012, 0.003), '#e6c25a', x + w / 2, y + h * 0.75, ZB + 0.267); x += w; } }
      for (const x of [-2.95, -1, 1, 2.95]) add(box(0.05, 2.35, 0.32), '#5a3518', x, 1.17, ZB + 0.16);
      for (let i = 0; i < 4; i++) { let y = TOP; for (let j = 0; j < 4 - (i % 2); j++) { add(box(0.2, 0.035, 0.27), pick(['#1f3a5a', '#5b1f1c', '#24503a', '#c9b48a']), -0.95 + i * 0.55, y + 0.018, 0.02, 0, R(-0.25, 0.25)); y += 0.036; } }
    } else if (k === 5) {
      const F = ['#e8435a', '#f6c22f', '#ffffff', '#c85fc0', '#f08a3c', '#8f6ad8', '#ff9fb8'];
      const bunch = (x, y, z, s, c, n) => { for (let i = 0; i < n; i++) { const a = R(0, 6.28), d = Math.sqrt(r()) * 0.15 * s, h = R(0.3, 0.42) * s; add(cyl(0.004, 0.004, h, 5), '#3f7a35', x + Math.cos(a) * d * 0.6, y + h / 2, z + Math.sin(a) * d * 0.6, Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); add(sph(0.034 * s), c, x + Math.cos(a) * d, y + h, z + Math.sin(a) * d, 0, 0, 0, 1, 0.7, 1); add(sph(0.012 * s), '#f3d24a', x + Math.cos(a) * d, y + h + 0.02 * s, z + Math.sin(a) * d); } for (let i = 0; i < 6; i++) add(sph(0.04 * s), i % 2 ? '#3f8a3c' : '#2f6f30', x + R(-0.1, 0.1) * s, y + R(0.16, 0.28) * s, z + R(-0.1, 0.1) * s, 0, 0, 0, 1.3, 0.5, 1); };
      for (let j = 0; j < 3; j++) { add(box(5.4, 0.05, 0.4), '#8a6238', 0, 0.45 + j * 0.55, ZB + 0.25 + (2 - j) * 0.12); for (let i = 0; i < 8; i++) { const x = -2.4 + i * 0.68, y = 0.475 + j * 0.55, z = ZB + 0.25 + (2 - j) * 0.12; add(cyl(0.11, 0.085, 0.24, 16), i % 2 ? '#7a8a92' : '#4d6670', x, y + 0.12, z); bunch(x, y + 0.18, z, 0.95, F[(i + j * 3) % 7], isTouch ? 8 : 13); } }
      for (const [x, c] of [[-0.9, F[0]], [-0.25, F[1]], [0.45, F[3]]]) { add(cyl(0.075, 0.055, 0.17, 16), '#e9e4d8', x, TOP + 0.085, 0.0); bunch(x, TOP + 0.13, 0, 0.8, c, 11); }
    } else if (k === 9) {
      // ארגזי פירות וירקות משופעים
      const V = [['#cf2f2a', 0.045], ['#4f9a3a', 0.04], ['#f08a2c', 0.048], ['#f4d23c', 0.04], ['#7a3f90', 0.03], ['#d8412f', 0.04], ['#8fbf4a', 0.045], ['#b98b56', 0.045]];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = -2.25 + i * 0.9, y = 0.45 + j * 0.5, z = ZB + 0.72 - j * 0.24, [c, s] = V[(i * 3 + j * 2) % 8]; add(box(0.84, 0.05, 0.46), '#a87a45', x, y, z, 0.35); add(box(0.84, 0.13, 0.03), '#b98a52', x, y - 0.02, z + 0.23, 0.35); for (let a = 0; a < 7; a++) for (let b = 0; b < 4; b++) add(sph(s), G.shade(c, R(-0.12, 0.12)), x - 0.33 + a * 0.11 + R(-0.01, 0.01), y + 0.06 - (b - 1.5) * 0.037, z - 0.16 + b * 0.105); }
    } else if (k === 6) {
      // מראות, מדפי תכשירים, עמוד מספרה וכיסאות
      for (const x of [-1.75, 0, 1.75]) { add(box(1.16, 1.36, 0.05), '#3a2c22', x, 1.62, ZB + 0.03); const m = plane(1.04, 1.24, new T.MeshBasicMaterial({ map: G.canvasTex(64, 76, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#dfeaf0'); q.addColorStop(0.45, '#b4c6d0'); q.addColorStop(0.55, '#d4e1e8'); q.addColorStop(1, '#93a8b4'); g.fillStyle = q; g.fillRect(0, 0, w, h); }) }), x, 1.62, ZB + 0.06); m.receiveShadow = false; add(box(1.2, 0.05, 0.3), '#e9e4d8', x, 0.86, ZB + 0.17); for (let i = 0; i < 6; i++) { const h = R(0.1, 0.2); add(cyl(0.028, 0.03, h, 12), pick(['#2f79c4', '#d8412f', '#f2efe6', '#2b2e33', '#5fa07a', '#caa15a']), x - 0.45 + i * 0.17, 0.885 + h / 2, ZB + 0.16); } for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const b = new T.Mesh(sph(0.028), new T.MeshBasicMaterial({ color: 0xfff3d0 })); b.position.set(x + s * 0.555, 1.15 + i * 0.32, ZB + 0.07); scene.add(b); } }
      const g = new T.Group(), q = []; for (let i = 0; i < 24; i++) q.push([box(0.055, 0.03, 0.012), ['#d8412f', '#ffffff', '#2f6fb5'][((i / 2) | 0) % 3], 0, i * 0.032, 0.062, 0, (i * 0.9) % 6.28, 0]); q.push([cyl(0.06, 0.06, 0.8, 20), '#f6f6f4', 0, 0.38, 0]);
      for (let i = 0; i < 90; i++) { const a = i * 0.21; q.push([box(0.03, 0.045, 0.006), ['#d8412f', '#2f6fb5'][i % 2], Math.sin(a + (i % 2) * 3.14) * 0.061, (i / 90) * 0.76, Math.cos(a + (i % 2) * 3.14) * 0.061, 0, a + (i % 2) * 3.14, 0.6]); }
      const m = new T.Mesh(kit().fuse(q.slice(24)), new T.MeshLambertMaterial({ vertexColors: true })); g.add(m); g.position.set(2.75, 1.3, ZB + 0.25); scene.add(g); spin = g; add(cyl(0.08, 0.08, 0.05, 20), '#c9ced2', 2.75, 1.27, ZB + 0.25); add(cyl(0.08, 0.08, 0.05, 20), '#c9ced2', 2.75, 2.1, ZB + 0.25);
      const chair = (x, z) => { add(cyl(0.27, 0.3, 0.05, 26), '#b9bfc3', x, 0.025, z); add(cyl(0.05, 0.05, 0.4, 14), '#d8dcde', x, 0.24, z); add(box(0.54, 0.12, 0.52), '#8c1f22', x, 0.5, z); add(box(0.5, 0.62, 0.1), '#8c1f22', x, 0.86, z - 0.27, -0.12); for (const s of [-1, 1]) { add(box(0.07, 0.05, 0.42), '#2b2e33', x + s * 0.32, 0.74, z); add(box(0.03, 0.24, 0.04), '#d8dcde', x + s * 0.32, 0.6, z + 0.12); } add(box(0.4, 0.03, 0.16), '#b9bfc3', x, 0.2, z + 0.5, 0.3); };
      chair(0, 0.25); chair(-1.85, -0.25); chair(1.85, -0.25);
    } else if (k === 8) {
      for (let j = 0; j < 4; j++) { const y = 0.6 + j * 0.45; shelf(0, y, 5.7, 0.3, '#7b4c28'); for (let x = -2.65; x < 2.7; x += 0.31) { const u = (r() * 5) | 0; if (u === 0) { for (const s of [-0.05, 0.05]) { add(cyl(0.012, 0.035, 0.17, 12), '#d8dcde', x + s, y + 0.1, ZB + 0.16); add(cyl(0.009, 0.009, 0.08, 8), '#fbf6e8', x + s, y + 0.23, ZB + 0.16); } } else if (u === 1) { add(cyl(0.04, 0.02, 0.07, 16), '#e2e6e8', x, y + 0.13, ZB + 0.16); add(cyl(0.008, 0.03, 0.08, 12), '#e2e6e8', x, y + 0.055, ZB + 0.16); } else if (u === 2) { add(box(0.15, 0.2, 0.05), pick(['#1f3a5a', '#5b1f1c', '#24503a']), x, y + 0.12, ZB + 0.14); add(box(0.09, 0.05, 0.004), '#e6c25a', x, y + 0.14, ZB + 0.167); } else if (u === 3) { for (let i = 0; i < 4; i++) add(new T.SphereGeometry(0.075, 16, 6, 0, 6.3, 0, 1.2), pick(['#15161a', '#23417f', '#f1efe8', '#5b2f3a']), x, y - 0.02 + i * 0.022, ZB + 0.16); } else { add(box(0.2, 0.1, 0.16), '#f4f1e8', x, y + 0.07, ZB + 0.15); add(box(0.202, 0.015, 0.162), '#1b2f5a', x, y + 0.08, ZB + 0.15); } } }
      for (const [x, st] of [[1.75, 0], [2.35, 1]]) { add(cyl(0.012, 0.012, 1.05, 8), '#6b452a', x, 0.525, 0.1); add(cyl(0.13, 0.15, 0.02, 18), '#6b452a', x, 0.01, 0.1); add(sph(0.095), '#caa57a', x, 1.13, 0.1, 0, 0, 0, 0.85, 1.1, 1); add(cyl(st ? 0.15 : 0.175, st ? 0.15 : 0.175, 0.012, 26), '#15161a', x, 1.19, 0.1, 0, 0, 0, 0.92, 1, 1.08); add(cyl(0.088, 0.1, st ? 0.1 : 0.12, 22), '#15161a', x, 1.25, 0.1, 0, 0, 0, 0.92, 1, 1.08); }
    } else if (k === 10) {
      for (let j = 0; j < 5; j++) { const y = 0.75 + j * 0.34; add(box(5.0, 0.02, 0.12), '#f7fafa', 0, y, ZB + 0.08); for (let i = 0; i < 15; i++) { const x = -2.3 + i * 0.33, c = pick(['#17181b', '#8c2f1e', '#2f6fb5', '#caa15a', '#5a3520', '#128672']), sun = r() < 0.3; for (const s of [-1, 1]) { add(new T.TorusGeometry(0.032, 0.005, 6, 18), c, x + s * 0.039, y + 0.055, ZB + 0.13, -0.15, 0, 0, 1.1, 0.85, 1); if (sun) add(cyl(0.031, 0.031, 0.004, 16), '#1c2126', x + s * 0.039, y + 0.055, ZB + 0.129, Math.PI / 2, 0, 0, 1.1, 1, 0.85); } add(box(0.018, 0.006, 0.006), c, x, y + 0.062, ZB + 0.13); } }
      const m = plane(0.62, 1.24, new T.MeshLambertMaterial({ map: G.canvasTex(62, 124, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 62, 124); g.fillStyle = '#111'; g.textAlign = 'center'; [['א', 34], ['ב ש', 22], ['ל מ ד', 16], ['ק ר נ ה', 11], ['ט צ פ ח ע', 8]].reduce((y, [s, z]) => { g.font = `bold ${z}px Arial`; g.fillText(s, 31, y + z); return y + z + 7; }, 6); }) }), 2.75, 1.55, ZB + 0.04); m.receiveShadow = true;
    }
    let drum = null;
    if (k > 11) { const o2 = X.room({ add, put, at, r, R, pick, shelf, scene, fuse: kit().fuse, ZB, TOP, d: door }); if (o2) drum = o2.q; }
    const body = new T.Mesh(kit().fuse(P), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    body.castShadow = body.receiveShadow = true;
    scene.add(body);

    // ---------- אור ----------
    scene.add(new T.HemisphereLight(0xfffaf0, 0xa58e72, 0.72));
    const key = new T.DirectionalLight(0xfff3dd, 0.55); key.position.set(1.8, 4.2, 3.4); key.target.position.set(0, 0.8, -0.4); key.castShadow = true;
    { const s = key.shadow; s.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048); const c = s.camera; c.left = -3.6; c.right = 3.6; c.top = 3; c.bottom = -2.6; c.near = 0.5; c.far = 10; s.bias = -0.0008; s.normalBias = 0.03; s.radius = 3; }
    scene.add(key, key.target);

    // ---------- המוכר ----------
    const woman = k === 5 || k === 4 || k === 21 || k === 22 || (k === 3 && door.v === 1), who = woman ? WOMEN[door.v % 2] : MEN[(k + door.v) % 4];
    const KP = k === 6 ? [0, -0.36, 0] : salon ? [0.95, -0.55, -0.35] : [0.35, -0.74, 0];
    const people = [];
    function person(x, z, ry, load) {
      const h = new T.Group(); h.position.set(x, -6, z); h.rotation.y = ry; scene.add(h);
      const p = { h, rc: null, on: false, y: 0, st: { moving: false, look: { x: 0, y: 1.5, z: 3 } } };
      people.push(p);
      load((c) => { p.rc = c; h.add(c.group); c.group.traverse((m) => { if (m.isMesh) { m.receiveShadow = false; m.frustumCulled = false; } }); });
      return p;
    }
    const keeper = person(KP[0], KP[1], KP[2], (ok) => G.loadNPCChar(ver, who[1], Object.assign({ free: true, apron: woman || [14, 17, 20].includes(k) ? undefined : parseInt((APRON[k] || '#2f4a5e').slice(1), 16) }, who[2]), (c) => { c.tint({ top: woman ? 0xe8e2d4 : 0xf0efe9, bottom: 0x23252b, skin: who[2].skin, hair: who[2].hair }); ok(c); }, () => {}));
    // השליח עצמו, בחנויות שבהן משנים מראה
    let me = null;
    function dressMe(look) {
      if (!salon) return;
      const old = me, x = k === 6 ? 0 : -0.45, z = k === 6 ? 0.25 : -0.12;
      me = person(x, z, k === 6 ? 0 : 0.12, (ok) => G.loadRealChar(ver, ok, () => {}, look));
      me.y = 0;
      if (k === 6) { me.st.sit = true; me.st.seat = 0.68; }
      me.old = old;
    }
    // גלימת הספר ושערות שנופלות
    let cape = null, bits = null; const bv = [], m4 = new T.Matrix4(), q4 = new T.Quaternion(), e4 = new T.Euler(), v3 = new T.Vector3(), one = new T.Vector3(1, 1, 1);
    if (k === 6) {
      const g = new T.LatheGeometry([[0.078, 1.42], [0.105, 1.395], [0.19, 1.355], [0.265, 1.285], [0.305, 1.16], [0.33, 0.98], [0.36, 0.76], [0.38, 0.5]].map((p) => new T.Vector2(p[0], p[1])), 40), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), f = 1 - Math.min(1, Math.max(0, (y - 0.8) / 0.5)); p.setZ(i, (z > 0 ? z * (0.82 + f * 0.85) : z * 0.8) + 0.02); }
      g.computeVertexNormals();
      cape = new T.Mesh(g, new T.MeshLambertMaterial({ color: 0x1f3a5e, side: T.DoubleSide })); cape.castShadow = true; cape.position.set(0, -4, 0.25); scene.add(cape);
      bits = new T.InstancedMesh(box(0.004, 0.003, 0.02), new T.MeshLambertMaterial({ color: 0x3a281b }), 50); cape.frustumCulled = bits.frustumCulled = false; scene.add(bits);
      for (let i = 0; i < 50; i++) bv.push({ x: 0, y: -1, z: 0, vy: 0, a: i });
    }
    // מה שהוגש ללקוח, על צלחת
    let served = null;
    function serve(id) {
      if (served) { scene.remove(served); served.geometry.dispose(); served = null; }
      if (!id) return;
      const L = at(ITEM[id](), 0, 0.012, 0, 0.3, 1.5); L.push([cyl(0.17, 0.13, 0.014, 30), '#fbfaf5', 0, 0.006, 0]);
      served = new T.Mesh(kit().fuse(L), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
      served.position.set(-0.1, TOP + 0.03, 0.42); served.castShadow = true; served.receiveShadow = true;
      served.userData.t = 0;
      scene.add(served);
    }

    const CAM = salon ? (k === 6 ? [[0.42, 1.5, 1.95], [0.02, 1.2, 0.2]] : k === 14 ? [[0.12, 1.35, 3.2], [0.12, 0.78, -0.1]] : [[0.12, 1.6, 2.0], [0.12, 1.44, -0.1]]) : [[0, 1.62, 2.15], [0, 1.16, -0.5]];
    const cp = v3.clone(), ct = v3.clone(), sp = new T.Vector3(), sl = new T.Vector3();
    let shot = null, shotDt = 0, shotK = 0;
    let wash = 0, washDone = null, wa = 0;
    let t = 0, cut = 0, cutDone = null, snipT = 0, talk = 0;
    const H0 = [[0.14, 1.4, 0.5, 0.6], [-0.14, 1.4, 0.5, 0.6]];
    return {
      scene, camera: cam, who: who[0], woman, serve, dressMe, salon,
      say() { talk = 2.2; },
      // כל הדמויות מוכנות לציור
      get waiting() { return people.some((p) => !p.on); },
      get keeperRC() { return keeper.on ? keeper.rc : null; },
      // תקריב על המוכר בזמן הנחת תפילין: q = [מצלמה, מבט, זווית], יחסית אליו
      shot(q, dt) { shot = q; shotDt = dt || 0; },
      get cutting() { return cut > 0 || wash > 0; },
      // כביסה: השליח מחכה מאחור, התוף מסתובב מהר, ואז הוא יוצא בחליפה הנקייה
      doWash(done) { wash = 3.4; washDone = done; if (me) { me.h.position.y = me.y = -6; } },
      cutHair(done) { cut = 5.2; cutDone = done; cape.position.y = 0; },
      update(dt) {
        t += dt; talk -= dt;
        for (let i = people.length - 1; i >= 0; i--) {
          const p = people[i];
          if (!p.rc) continue;
          p.st.talk = p === keeper && talk > 0;
          if (p === keeper) {
            const L = p.st.look;
            if (cut > 0 || (k === 6 && !cut)) { L.x = 0; L.y = cut > 0 ? 1.4 : 1.5; L.z = cut > 0 ? 0.3 : 3; } else { L.x = salon && talk <= 0 ? -0.45 : cp.x; L.y = 1.55; L.z = salon && talk <= 0 ? 0.6 : cp.z; }
            p.st.hands = null;
            if (cut > 0) { for (const s of [0, 1]) { const a = t * (s ? 1.3 : 1.05) + s * 2, h = H0[s]; h[0] = (s ? -1 : 1) * (0.115 + 0.02 * Math.sin(a * 1.7)); h[1] = 1.46 + 0.07 * Math.sin(a); h[2] = 0.55 + 0.05 * Math.cos(a * 0.9); h[3] = 0.55 + 0.25 * Math.sin(t * 13); } p.st.hands = H0; }
          } else { const L = p.st.look; L.x = cp.x + Math.sin(t * 0.5) * 0.25; L.y = cp.y - 0.05; L.z = cp.z; }
          p.rc.update(dt, p.st);
          if (!p.on && p.rc.ready()) { p.on = true; p.h.position.y = p.y; if (p.old) { const o = p.old; p.old = null; scene.remove(o.h); if (o.rc) o.rc.dispose(); people.splice(people.indexOf(o), 1); } }
        }
        if (drum) { wa += dt * (wash > 0 ? 9 : 1.6); drum.rotation.z = wa; }
        if (wash > 0 && (wash -= dt) <= 0) { wash = 0; const f = washDone; washDone = null; if (f) f(); }
        if (spin) spin.rotation.y = t * (k === 11 ? 0.8 : 1.4);
        if (cut > 0) {
          cut -= dt;
          if ((snipT -= dt) < 0) { snipT = 0.24 + Math.random() * 0.2; o.snip(); for (let n = 0; n < 4; n++) { const b = bv.find((q) => q.y < 0.02); if (b) { const a = Math.random() * 6.28; b.x = Math.cos(a) * 0.09; b.z = 0.25 + Math.sin(a) * 0.09; b.y = 1.42; b.vy = 0; b.vx = Math.cos(a) * 0.25; b.vz = Math.sin(a) * 0.25; } } }
          if (cut <= 0) { cut = 0; cape.position.y = -4; const f = cutDone; cutDone = null; if (f) f(); }
        }
        if (bits) { let any = false; bv.forEach((b, i) => { if (b.y > 0.02) { any = true; b.vy -= 5 * dt; b.y = Math.max(0.012, b.y + b.vy * dt); b.x += b.vx * dt; b.z += b.vz * dt; } m4.compose(v3.set(b.x, b.y, b.z), q4.setFromEuler(e4.set(b.a + b.y * 5, b.a * 2, 0)), one); bits.setMatrixAt(i, m4); }); if (any || t < 0.2) bits.instanceMatrix.needsUpdate = true; }
        if (served) { const u = served.userData; u.t = Math.min(1, u.t + dt * 3); served.scale.setScalar(0.6 + 0.4 * u.t); }
        const asp = window.innerWidth / window.innerHeight;
        if (Math.abs(cam.aspect - asp) > 1e-3 || !cam.userData.ok) { cam.userData.ok = 1; cam.aspect = asp; cam.fov = asp < 1 ? 72 : salon ? 42 : 52; cam.updateProjectionMatrix(); cp.set(...CAM[0]); ct.set(...CAM[1]); }
        cam.position.set(cp.x + Math.sin(t * 0.5) * 0.015, cp.y + Math.sin(t * 0.7) * 0.008, cp.z);
        // גבוה מהדלפק, ובחזרה אל המבט הרגיל בסוף
        shotK += ((shot ? 1 : 0) - shotK) * (1 - Math.exp(-3.2 * dt));
        if (shot) { const k2 = 1 - Math.exp(-3.2 * dt), kx = KP[0], kz = KP[1]; sp.lerp(v3.set(kx + shot[0][0], shot[0][1], kz + shot[0][2]), sp.y ? k2 : 1); sl.lerp(v3.set(kx + shot[1][0], shot[1][1], kz + shot[1][2]), sl.y ? k2 : 1); }
        if (shotK > 0.002 && sp.y) cam.position.lerp(sp, shotK);
        cam.lookAt(shotK > 0.002 && sl.y ? v3.copy(ct).lerp(sl, shotK) : ct);
        cam.updateMatrixWorld();
      },
      dispose() { for (const p of people) if (p.rc) p.rc.dispose(); scene.traverse((m) => { if (m.isMesh && !people.some((p) => p.rc && p.rc.group === m.parent)) { m.geometry && m.geometry.dispose(); } }); if (key.shadow.dispose) key.shadow.dispose(); },
    };
  }

  // ================= החנויות =================
  // api: W, A, S, isTouch, ver, toast, addJoy, addCommunity, save, pay(n), earn(n, why), mark(x, z), onOpen(), onClose(), relook(look), tefillin(npc), noVehicles(), city
  G.makeShopIn = function (api) {
    const { W, A, isTouch, toast } = api, D = W.shopDoors || [];
    if (!D.length || !G.loadNPCChar || !G.RIDE_KIT) return null;
    const root = document.createElement('div');
    root.id = 'shopin';
    root.className = 'hidden';
    root.innerHTML = '<div class="si-top"><button class="btn ghost si-x">✕ יציאה</button><span class="si-money"></span><b class="si-name"></b></div><div class="si-wait"><span></span></div><div class="si-low"><div class="si-say"><b></b><span></span></div><div class="si-btns"></div></div>';
    document.body.appendChild(root);
    const q = (s) => root.querySelector(s), btns = q('.si-btns');
    let cur = null, room = null, last = 0, openAt = 0, pressAt = 0, dirty = false, boost = 0, warm = 0, list = [];
    addEventListener('pointerdown', () => { pressAt = performance.now(); }, true);
    // הלחיצה שפתחה את החנות לא נחשבת כבחירה בתוכה
    root.addEventListener('click', (e) => { if (e.detail && pressAt <= openAt) { e.stopPropagation(); e.preventDefault(); } }, true);
    q('.si-x').addEventListener('click', () => close());
    const S = () => api.S, look = () => S().look || (S().look = {});
    const say = (t) => { q('.si-say span').textContent = t; if (room) room.say(); };
    const wallet = () => { q('.si-money').textContent = '💰 ' + Math.round(S().money || 0) + ' ₪'; };
    // משלמים; אין מספיק — המוכר אומר כמה חסר ואיך מרוויחים
    const buyFor = (n) => { if (api.pay(n)) { wallet(); return true; } say('חסרים לך ' + (n - Math.round(S().money || 0)) + ' ₪. אפשר להרוויח: קח משלוח מאחת החנויות, או סיים משימה.'); return false; };
    const owned = (id, n) => !n || !!(S().own && S().own[id]);
    const own = (id, n) => { if (owned(id, n)) return true; if (!buyFor(n)) return false; (S().own || (S().own = {}))[id] = 1; return true; };
    function menu(L) {
      wallet();
      list = L;
      btns.textContent = '';
      L.forEach(([label, fn, o], i) => {
        const b = document.createElement('button');
        b.className = 'si-b' + (o && o.on ? ' on' : '') + (o && o.dim ? ' dim' : '');
        b.textContent = label;
        if (!isTouch && i < 9) { const n = document.createElement('kbd'); n.textContent = i + 1; b.prepend(n); }
        b.addEventListener('click', () => { b.blur(); act(i); });
        btns.appendChild(b);
      });
    }
    function act(i) {
      if (!list[i] || !cur || (room && room.cutting) || root.classList.contains('wait')) return;
      A.click && A.click();
      list[i][1]();
    }
    const joy = (n, m) => { api.addJoy(n); if (m) toast(m, 'gold'); };

    // ---------- מה עושים בכל חנות ----------
    function home(t) {
      if (room.house) return G.CHABAD.menu(house, t);
      const k = cur.k, L = [];
      if (foodOf(cur)) for (const it of foodOf(cur)) L.push([it[0] + NIS(PRICE[it[1]]), () => buy(it)]);
      if (k === 4) L.push(['📖 לקרוא משפט', read], ['🎁 ספר לבית חב״ד' + NIS(PRICE.book), () => gift('book', 'ספר חדש לספרייה', '📚')]);
      if (k === 5) L.push(['💐 זר לשבת לבית חב״ד' + NIS(PRICE.flowers), () => gift('flowers', 'זר לשבת', '💐')]);
      if (k === 6) L.push(['✂️ תספורת' + NIS(PRICE.cut), cuts], ['🌀 פאות' + NIS(PRICE.payot), payot]);
      if (k === 8) L.push(['🎩 כובע או כיפה', hats], ['🕯️ נרות שבת לבית חב״ד' + NIS(PRICE.candles), () => gift('candles', 'נרות שבת', '🕯️')]);
      if (k === 10) L.push(['👓 לבחור משקפיים', glasses]);
      if (k > 11) special(L);
      L.push(room.woman ? ['🕯️ להציע נרות שבת', candles] : tefToday() ? ['✓ הניח תפילין היום', tef, { dim: true }] : ['✡️ להציע תפילין', tef]);
      if (!room.salon) L.push(['🪙 צדקה' + NIS(5), coin], mine() ? ['✖ לבטל את המשלוח', drop, { dim: true }] : ['📦 לעשות משלוח', offer]);
      menu(L);
      if (t) say(t);
    }
    // ---------- החנויות המיוחדות (js/shopx.js) ----------
    function special(L) {
      const k = cur.k, m = cur.m, g = X.GIFTS[k === 22 ? 'kids' : m];
      if (k === 12) L.push(['🧺 לכבס את החליפה', suits]);
      if (k === 14) L.push(['👟 למדוד נעליים', shoes]);
      if (k === 15) for (const [label, id, n, t] of X.TUNE[m === 'bike' ? 'bike' : 'tank']) if (!owned(id, n)) L.push([label + NIS(n), () => { if (!own(id, n)) return; api.tuneUp(); api.save(); if (A.success) A.success(); toast('🔧 ' + t, 'gold'); home(t); }]);
      if (k === 15 && m !== 'bike') L.push(['🫧 לשטוף את הטנק' + NIS(30), () => { if (!buyFor(30)) return; joy(3); if (A.success) A.success(); toast('🫧 הטנק נוצץ! +3 שמחה', 'gold'); say('אפשר לראות את עצמך בדלת. איזה ברק!'); }]);
      if (k === 20) L.push(['💪 להתאמן', () => train(0)]);
      if (m === 'clinic') L.push(['😊 לשמח את הממתינים', cheer]);
      const j = X.JOB[k === 13 || k === 17 ? m : k === 19 ? 'pets' : k === 22 ? 'kids' : ''];
      if (j) L.push([j.t, () => work(j)]);
      if (g) { const [n, ic, p] = X.GIFT[g]; L.push([ic + ' ' + n + ' לבית חב״ד' + NIS(p), () => gift(g, n, ic, p)]); }
    }
    let joke = 0;
    function cheer() { if (once('cheer')) { joy(3); api.addCommunity(1); } say(X.CHEER[joke++ % X.CHEER.length]); }
    function suits() {
      const now = look().suitC || null;
      menu(X.SUITS.map(([n, c, p, t]) => [n + NIS(p), () => {
        if (!buyFor(p)) return;
        menu([]);
        say('נכנסת למכונה… רגע, קודם מרוקנים כיסים!');
        A.whoosh && A.whoosh(0.7);
        room.doWash(() => { look().suitC = c; dirty = true; room.dressMe(look()); api.save(); if (once('suit')) joy(2); if (A.success) A.success(); home(t); });
      }, { on: c === now }]).concat([back]));
      say('כביסה וגיהוץ. איך תרצה לצאת מכאן?');
    }
    function shoes(t) {
      const now = look().shoes || null;
      menu(X.SHOES.map(([n, c, p, u, run]) => [n + (owned(n, p) ? '' : NIS(p)), () => { if (!own(n, p)) return; change({ shoes: c || undefined, run: run ? 1 : 0 }, u); shoes(u); }, { on: c === now }]).concat([back]));
      say(typeof t === 'string' ? t : 'איזה זוג נמדוד?');
    }
    // אימון: עשר חזרות בקצב שלך, ובסוף כוח לרוץ
    function train(n) {
      if (n >= 10) { boost = 300; if (once('train')) joy(2); if (A.success) A.success(); toast('⚡ חמש דקות של ריצה מהירה', 'gold'); return home('עשר! איזה כוח. לך תרוץ קצת.'); }
      menu([['💪 עוד אחת! ' + n + '/10', () => train(n + 1)], back]);
      say(n === 0 ? 'עשר חזרות. גב ישר, ונושמים!' : n === 5 ? 'חצי! אל תוותר עכשיו.' : n === 9 ? 'אחרונה, הכי חשובה!' : ['יפה!', 'עוד!', 'מצוין!'][n % 3]);
    }
    // עבודה קצרה: שלוש שאלות, תשלום על כל תשובה נכונה מהפעם הראשונה. אחר כך הפסקה של כמה דקות
    function work(j) {
      const T0 = S().workT || (S().workT = {}), id = key() + (j.id || ''), left = Math.ceil(((T0[id] || 0) + 480000 - Date.now()) / 60000);
      if (left > 0 && left < 9) return say('סיימנו להיום הכול, תודה! תחזור בעוד ' + (left === 1 ? 'דקה' : left + ' דקות') + '.');
      const R = Math.random, pool = j.q ? j.q.slice().sort(() => R() - 0.5).slice(0, 3) : [0, 1, 2].map(() => j.make(R));
      let i = 0, good = 0;
      const next = () => {
        if (i === pool.length) {
          room.serve(null);
          T0[id] = Date.now();
          if (j.joy) { joy(good * j.joy); if (good) toast('🎈 +' + good + ' שמחה', 'gold'); } else if (good) { api.earn(good * j.pay, 'עבודה טובה!'); wallet(); }
          if (once('work' + (j.id || ''))) api.addCommunity(1);
          if (A.success && good) A.success();
          api.save();
          return home(good ? j.end : 'לא נורא, גם ככה למדנו משהו.');
        }
        const [t, ok, b, c, it] = pool[i++], ops = [ok, b, c].sort(() => R() - 0.5);
        if (!room.house) room.serve(it || null);
        say(i + '/' + pool.length + ' · ' + t);
        let first = true;
        const ask = () => menu(ops.map((o) => [o, () => {
          if (o === ok) { if (first) good++; return next(); }
          first = false;
          ops.splice(ops.indexOf(o), 1);
          ask();
          say('לא בדיוק… ' + t);
        }]).concat([['↩ להפסיק', () => { room.serve(null); home('אין בעיה, תודה על הרצון הטוב.'); }, { dim: true }]]));
        ask();
      };
      next();
    }
    // לפי שם ומקום, ולא לפי מספר סידורי: ככה זוכרים גם כשנוספות חנויות לעיר
    const key = () => api.city + '_' + cur.name + '_' + Math.round(cur.x) + '_' + Math.round(cur.z);
    const tefToday = () => (S().tef || {})[key()] === (S().day || 0);
    function once(what) {
      const o = S().shopDone || (S().shopDone = {}), id = key() + '_' + what;
      if (o[id]) return false;
      o[id] = 1;
      api.save();
      return true;
    }
    const back = ['↩ חזרה', () => { if (cur.k === 6) room.dressMe(look()); home('מה עוד אפשר בשבילך?'); }, { dim: true }];
    function buy([name, id, br]) {
      if ((S().money || 0) < PRICE[id]) return buyFor(PRICE[id]);
      room.serve(room.house ? plate(id) : id);
      const bread = br === 'ha', opts = [br], r = Math.random, all = Object.keys(BR).filter((b) => b !== br);
      while (opts.length < 3) opts.push(all.splice((r() * all.length) | 0, 1)[0]);
      opts.sort(() => r() - 0.5);
      say(name + ', בבקשה! ' + (bread ? 'יש כיור לנטילת ידיים בצד. ' : '') + 'מה מברכים?');
      let tried = false;
      const ask = () => menu(opts.map((b) => [BR[b], () => {
        if (b !== br) { tried = true; opts.splice(opts.indexOf(b), 1); say('לא בדיוק… נסה שוב.'); return ask(); }
        room.serve(null);
        buyFor(PRICE[id]);
        boost = 120;
        if (!tried) joy(1);
        if (A.success && !tried) A.success();
        toast('⚡ יש לך כוח! רצים מהר יותר בשתי הדקות הבאות', 'gold');
        home((tried ? 'נכון: ' : 'בדיוק! ') + NOTE[id] + '. לבריאות!');
      }]).concat([['↩ התחרטתי', () => { room.serve(null); home('אין בעיה. משהו אחר?'); }, { dim: true }]]));
      ask();
    }
    const plate = (id) => { const L = at(ITEM[id](), 0, 0.012, 0, 0.3, 1.5); L.push([cyl(0.17, 0.13, 0.014, 30), '#fbfaf5', 0, 0.006, 0]); return L; };
    let qi = (Math.random() * QUOTES.length) | 0;
    function read() { const [a, b] = QUOTES[qi++ % QUOTES.length]; if (once('read')) joy(1); say(a + ' — ' + b); }
    function gift(id, name, ic, cost) {
      const b = S().bag || (S().bag = {});
      if (b[id]) return say('כבר יש לך ' + name + ' בתיק. קח אותו לבית חב״ד!');
      if (!buyFor(cost || PRICE[id])) return;
      b[id] = 1;
      api.save();
      say('בשמחה! ארזתי יפה.');
      toast(ic + ' ' + name + ' בתיק — קחו אותו לבית חב״ד', 'gold');
    }
    function coin() { if (!buyFor(5)) return; joy(1); if (A.bell) A.bell(); say('תזכו למצוות! כל מטבע נחשב.'); }
    function candles() { if (once('mitz')) { joy(3); api.addCommunity(1); say('נרות שבת? תודה! אדליק ביום שישי, לפני השקיעה.'); } else say('הנרות כבר מחכים אצלי ליום שישי.'); }
    function tef() {
      if (tefToday()) return say('כבר הנחנו תפילין היום, זוכר? ניפגש מחר!');
      const id = key(), T0 = S().tef || (S().tef = {}), first = T0[id] === undefined;
      root.classList.add('off');
      api.tefillin({ id: 'shop', def: { name: room.who }, rc: room.keeperRC, shot: room.shot, after() {
        room.shot(null);
        root.classList.remove('off');
        openAt = performance.now();
        T0[id] = S().day || 0;
        api.addJoy(first ? 8 : 3);
        if (first) api.addCommunity(1);
        toast(room.who + ' הניח תפילין! +' + (first ? 8 : 3) + ' שמחה', 'gold');
        api.save();
        home(first ? 'תודה, שליח. זה עשה לי את היום.' : 'שוב ביחד! תודה שאתה לא שוכח אותי.');
      } });
    }
    // שינוי מראה: מראים מיד על השליח שבחדר, ובעיר מתעדכן ביציאה
    function change(o, t) { Object.assign(look(), o); dirty = true; room.dressMe(look()); api.save(); warm = 0; say(t); }
    const bare = () => Object.assign({}, look(), look().hat === undefined || look().hat ? { hat: null, kippah: 0x15161a, kippahPlain: true } : {});
    function cuts() {
      const now = look().hairFit;
      menu(CUTS.map(([n, v, hc]) => [n, () => {
        if (!buyFor(PRICE.cut)) return;
        menu([]);
        say('ישיבה זקופה… ובזקן לא נוגעים!');
        room.cutHair(() => { look().hairFit = v; look().hairCut = hc; dirty = true; room.dressMe(bare()); api.save(); if (once('cut')) joy(2); if (A.success) A.success(); capAsk(); });
      }, { on: v === now }]).concat([back]));
      room.dressMe(bare());
      say('הכובע על הקולב. איך להסתפר היום?');
    }
    // אחרי התספורת: תחת מגבעת כמעט לא רואים אותה
    function capAsk() {
      menu([['🎩 לצאת עם המגבעת', () => { change({ hat: 'chabad' }, 'תתחדש!'); home(); }], ['לצאת עם כיפה', () => { change({ hat: null, kippah: look().kippah === undefined ? 0x15161a : look().kippah, kippahPlain: look().kippahPlain !== false }, 'תתחדש! ככה גם רואים את התספורת.'); home(); }]]);
      say('תתחדש! מה שמים על הראש?');
    }
    function payot() { menu(PAYOT.map(([n, v]) => [n, () => { if (v && v !== look().payot && !buyFor(PRICE.payot)) return; change({ payot: v }, v ? 'מסולסלות כמו שצריך!' : 'מסודר מאחורי האוזן.'); payot2(); }, { on: v === (look().payot || 0) }]).concat([back])); say('איזה פאות?'); }
    const payot2 = () => home();
    function hats() {
      const l = look(), is = (h) => (h.hat ? (l.hat === undefined ? 'chabad' : l.hat) === h.hat : l.hat === null && l.kippah === h.kippah);
      menu(HATS.map(([n, v, c]) => [n + (owned(n, c) ? '' : NIS(c)), () => { if (!own(n, c)) return; change(v, 'יושב עליך בול. תתחדש!'); hats2(); }, { on: is(v) }]).concat([back]));
      say('מה מתחשק למדוד?');
    }
    const hats2 = () => { const t = q('.si-say span').textContent; hats(); say(t); };
    function glasses() { menu(GLASS.map(([n, v, c]) => [n + (owned(n, c) ? '' : NIS(c)), () => { if (!own(n, c)) return; change({ glasses: v }, v === 'sun' ? 'וואו, שליח של הוליווד!' : v ? 'עכשיו רואים אותך חכם יותר.' : 'גם בלי נראה מצוין.'); const t = q('.si-say span').textContent; glasses(); say(t); }, { on: v === (look().glasses || null) }]).concat([back])); say('איזה זוג נמדוד?'); }

    // ---------- בית חב״ד (js/chabad.js) ----------
    const house = { api, say, menu, joy, once, work, tef, tefToday, coin, buy, read, S, close: () => close(), get room() { return room; } };
    const HD = G.CHABAD && W.places.chabadDoor ? { k: 30, v: 0, name: G.CHABAD.INFO[api.city].name, c: '#1b3a8a', x: W.places.chabadDoor.x, z: W.places.chabadDoor.z } : null;
    function makeHouse(d) {
      const lv = api.city === 'hod' ? S().chabadLevel : 3, m = G.CHABAD.room({ id: api.city, lv, got: (S().house || {})[api.city], day: S().day || 0, isTouch, ver: api.ver, low: isTouch && S().settings && S().settings.quality === 'low', fuse: kit().fuse });
      m.lv = lv;
      return m;
    }

    // ---------- משלוחים: לוקחים חבילה מחנות לכתובת בעיר ----------
    const WHAT = ['פיצה', 'פלאפל', 'קניות', 'קפה ומאפה', 'ספר', 'זר פרחים', '', 'בורקס', '', 'ירקות', '', 'שווארמה'];
    let deal = null, beam = null, nagT = 0;
    function address() {
      const he = /[א-ת]/, R = (W.roadList || []).filter((r) => r.pts.some((p) => Math.abs(p[0] - cur.x) + Math.abs(p[1] - cur.z) < 1000));
      if (!R.length) return null;
      for (let i = 0; i < 900; i++) {
        const r = R[(Math.random() * R.length) | 0];
        if (!r || r.cls === 'path' || r.t === 'service' || /motorway|trunk|_link/.test(r.t || '') || !r.name || !he.test(r.name) || r.pts.length < 2) continue;
        const j = 1 + ((Math.random() * (r.pts.length - 1)) | 0), a = r.pts[j - 1], b = r.pts[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 6) continue;
        const u = 0.2 + Math.random() * 0.6, o = r.w / 2 + 1.7, x = a[0] + (b[0] - a[0]) * u - ((b[1] - a[1]) / L) * o, z = a[1] + (b[1] - a[1]) * u + ((b[0] - a[0]) / L) * o, d = Math.hypot(x - cur.x, z - cur.z);
        if (d < 220 || d > (i < 500 ? 750 : 1400) || (W.out && W.out(x, z) > -40) || W.collide(x, z, 0.6).hit || (W.inBuilding && W.inBuilding(x, z))) continue;
        const rt = W.route && W.route(cur.x, cur.z, x, z, false);
        if (!rt) continue;
        let len = 0;
        for (let q2 = 1; q2 < rt.length; q2++) len += Math.hypot(rt[q2][0] - rt[q2 - 1][0], rt[q2][1] - rt[q2 - 1][1]);
        if (len > d * 3 + 200) continue;
        return { x, z, len, name: r.name + ' ' + (1 + ((Math.random() * 60) | 0)) };
      }
      return null;
    }
    function offer() {
      const a = address();
      if (!a) return say('אין כרגע משלוחים. נסה עוד מעט.');
      deal = { x: a.x, z: a.z, name: a.name, what: WHAT[cur.k] || X.WHAT[cur.k] || 'חבילה', pay: 5 * Math.round((18 + a.len / 28) / 5), tip: 10, left: Math.round(a.len / 6 + 45), city: api.city };
      menu([['✓ לוקח!', take], ['לא עכשיו', () => home('בסדר, אני פה.'), { dim: true }]]);
      say(deal.what + ' ל' + deal.name + ', ' + Math.round(a.len / 10) * 10 + ' מטר. משלמים ' + deal.pay + ' ₪, ועוד ' + deal.tip + ' ₪ טיפ אם מגיעים מהר.');
    }
    function take() {
      S().job = deal;
      api.mark(deal.x, deal.z);
      api.save();
      home('תודה! סימנתי לך במפה. סע בזהירות.');
      toast('📦 ' + deal.what + ' ל' + deal.name + ' — עקבו אחרי הקו', 'gold');
    }
    function drop() {
      const j = S().job;
      if (j) api.unmark(j.x, j.z);
      S().job = null;
      api.save();
      home('לא נורא, שליח אחר ייקח.');
    }
    // העמודה הזוהרת ביעד
    function showBeam(j) {
      if (!beam) {
        beam = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 9, 28, 1, true), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false }));
        api.scene.add(beam);
      }
      beam.visible = !!j;
      if (j) beam.position.set(j.x, 4.5, j.z);
    }
    const mine = () => { const j = S().job; return j && j.city === api.city ? j : null; };
    function jobTick(dt, p) {
      const j = mine();
      if (beam || j) showBeam(j);
      if (!j) return;
      j.left = Math.max(0, j.left - dt);
      const d = Math.hypot(p.x - j.x, p.z - j.z);
      if (d < 8 && !(p.bus) && Math.abs(p.v || 0) < 11) {
        S().job = null;
        api.unmark(j.x, j.z);
        showBeam(null);
        const tip = j.left > 0;
        api.earn(j.pay + (tip ? j.tip : 0), '📦 המשלוח הגיע' + (tip ? ' מהר, עם טיפ!' : ''));
        api.addJoy(1);
        return;
      }
      // הניווט נסגר (עברו ליד במהירות, או ניווט אחר הסתיים): מסמנים שוב
      if (!api.gps && (nagT -= dt) < 0) { nagT = 6; api.mark(j.x, j.z); }
      j.d = d;
    }

    const HI = { 0: 'שלום וברכה! הפיצה יצאה עכשיו מהתנור.', 1: 'אהלן שליח! פלאפל חם, מה בא לך?', 2: 'ברוך הבא! מה לשים בשקית?', 3: 'בוקר טוב! לשבת או לקחת?', 4: 'שלום! יש כאן ספר לכל אחד.', 5: 'ברוך הבא! מריח טוב, נכון?', 6: 'שב, שב! התור ריק ובזקן לא נוגעים.', 7: 'חם מהתנור! מה לארוז?', 8: 'שלום עליכם! במה אפשר לעזור?', 9: 'הכול הגיע הבוקר מהשדה. תטעם!', 10: 'ברוך הבא! בוא נראה מה מתאים לפנים.', 11: 'אהלן אחי! לאפה כמו שאתה אוהב?' };
    function open(d) {
      cur = d;
      openAt = performance.now();
      api.onOpen();
      if (room && (room.door !== d || d === HD)) { room.dispose(); room = null; }
      if (!room) { room = d === HD ? makeHouse(d) : makeRoom({ door: d, isTouch, ver: api.ver, snip: () => A.snip && A.snip() }); room.door = d; }
      if (room.salon) room.dressMe(d.k === 6 ? look() : look());
      warm = 0; last = 0; dirty = false;
      q('.si-name').textContent = d.name;
      q('.si-say b').textContent = room.host || room.who;
      q('.si-wait span').textContent = 'נכנסים ל' + d.name + '…';
      root.classList.remove('hidden', 'off');
      root.classList.add('wait');
      document.body.classList.add('in-shop');
      waitT = 0;
      A.door && A.door('car');
      home(d === HD ? '' : d.k > 11 ? X.hi(d) : HI[d.k]);
    }
    const GOT = Object.entries(X.GIFT || {}).map(([id, g]) => [id, g[1] + ' ' + g[3]]);
    let waitT = 0;
    function close() {
      if (!cur || (room && room.cutting)) return;
      cur = null;
      if (room.keeperRC) room.keeperRC.tefillin(null);
      root.classList.add('hidden');
      document.body.classList.remove('in-shop');
      room.serve(null);
      A.door && A.door('car');
      if (dirty) api.relook(look());
      api.onClose();
    }
    return {
      get active() { return !!cur; }, get room() { return room; }, get door() { return cur; }, doors: D, act, close, open, openHouse: HD && (() => open(HD)),
      get list() { return list.map((l) => l[0]); },
      get boost() { return boost > 0; },
      jobHTML() {
        const j = mine();
        if (!j) return '';
        const t = Math.ceil(j.left);
        return '<div class="tr-title">📦 משלוח · ' + j.pay + ' ₪</div><div class="tr-obj">' + j.what + ' ל<b>' + j.name + '</b>' + (j.d ? ' · ' + (j.d > 950 ? (j.d / 1000).toFixed(1) + ' ק״מ' : Math.round(j.d / 10) * 10 + ' מ׳') : '') + '</div><div class="tr-obj">' + (t > 0 ? 'טיפ ' + j.tip + ' ₪ עוד ' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') : 'בלי טיפ, אבל עדיין מחכים') + '</div>';
      },
      key(c) { if (c === 'Escape') return close(); const m = /^(Digit|Numpad)([1-9])$/.exec(c); if (m) act(+m[2] - 1); },
      view() {
        if (!cur || !room) return null;
        const now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
        last = now;
        room.update(dt);
        // מסך כניסה קצר עד שהחדר והאנשים מוכנים בכרטיס המסך
        if (root.classList.contains('wait')) {
          waitT += dt;
          warm = (G.renderer && G.renderer.pending) || room.waiting ? 0 : warm + 1;
          if (warm > 3 || waitT > 12) root.classList.remove('wait');
        }
        return room;
      },
      // ברחוב: מתנה שנקנתה נמסרת ליד בית חב״ד
      idle(dt, p) {
        if (boost > 0) boost -= dt;
        jobTick(dt, p);
        const b = S().bag, c = W.places.chabadDoor;
        if (b && c && Math.hypot(p.x - c.x, p.z - c.z) < 5) for (const [id, t] of [['flowers', '💐 הזר לשבת עומד על השולחן בבית חב״ד'], ['book', '📚 הספר החדש נכנס לספרייה של בית חב״ד'], ['candles', '🕯️ נרות השבת הגיעו לבית חב״ד'], ...GOT]) if (b[id]) { delete b[id]; { const H = S().house || (S().house = {}), h = H[api.city] || (H[api.city] = {}); h[id] = (h[id] || 0) + 1; } api.addJoy(5); api.addCommunity(1); toast(t + ' · +5 שמחה', 'gold'); api.save(); break; }
      },
      interactable(p) {
        let best = null, bd = 1.75;
        for (const d of D) { const x = d.x - p.x, z = d.z - p.z; if (x > 2 || x < -2 || z > 2 || z < -2) continue; const l = Math.hypot(x, z); if (l < bd) { bd = l; best = d; } }
        return best && { label: (best.k === 6 ? '💈 ' : '🚪 ') + 'להיכנס ל' + best.name, run: () => { if (api.closed()) return toast('🔒 החנות סגורה לכבוד החג'); open(best); }, x: best.x, z: best.z, d: bd };
      },
    };
  };
})();
