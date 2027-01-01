// בתי חב״ד: החזית ברחוב (G.CHABAD.front, נקראת מ־js/city.js) והחדר שנכנסים אליו (G.CHABAD.room, נפתח דרך js/shopin.js).
// הכתובות אמיתיות: הבנים 10 בהוד השרון, רוטשילד 88 בפתח תקווה, יהודה הלוי 41 בראש העין. הפנים מומצא: כך נראה בית חב״ד טיפוסי.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, s) => new T.CylinderGeometry(a, b, h, s || 16), sph = (r, a) => new T.SphereGeometry(r, a || 16, 12);
  // סיבוב סביב y אחרי הטיה (ב־fuse סדר הסיבובים הפוך)
  const EU = new T.Euler(), part = (a) => { if (a[5] && a[6] && a[8] === undefined) a[5] = new T.Quaternion().setFromEuler(EU.set(a[5], a[6], a[7] || 0, 'YXZ')); else if (a[6] && a[7] && a[8] === undefined) a[5] = new T.Quaternion().setFromEuler(EU.set(0, a[6], a[7], 'YXZ')); return a; };
  const INFO = {
    hod: { name: 'בית חב״ד הוד השרון', addr: 'הבנים 10', velvet: '#6d1426', wall: '#efe6d2', wood: '#7a4a26', kit: '🍲 לארוז ארוחות חמות', kitHi: 'פעמיים בשבוע יוצאות מכאן ארוחות מבושלות למי שצריך.' },
    pt: { name: 'בית חב״ד פתח תקווה', addr: 'רוטשילד 88, פינת דוד פרנקפורטר', velvet: '#16306e', wall: '#ece7dc', wood: '#5b3a22', kit: '🧺 לארוז חבילות לשבת', kitHi: 'חלות, יין ונרות. החבילות יוצאות מכאן לכל השכונה.' },
    rh: { name: 'בית חב״ד ראש העין', addr: 'יהודה הלוי 41', velvet: '#16523e', wall: '#f0e5cb', wood: '#8a5a30', kit: '🎁 לארוז מתנה ליולדת', kitHi: 'כל אימא חדשה מקבלת מאיתנו חבילה הביתה.' },
  };
  const tex = (w, h, fn) => G.canvasTex(w, h, fn, false, true);
  const lamb = (map, glow) => new T.MeshLambertMaterial(glow ? { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : { map });
  const txt = (g, s, x, y, px, c, w) => { g.font = '700 ' + px + 'px Rubik, Arial, sans-serif'; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(s, x, y, w); };
  const SPINE = ['#4a1b16', '#1d2b4f', '#22412f', '#3a2413', '#16171b', '#5c1a2a', '#6a4a1e', '#2a3a5e'];
  // שורת ספרי קודש: שדרות כהות עם פסי זהב
  function spines(g, x0, x1, y1, h, r) {
    for (let x = x0; x < x1 - 3;) {
      const set = SPINE[(r() * SPINE.length) | 0], n = 2 + ((r() * 6) | 0), w = 4 + r() * 3.5, hh = h * (0.72 + r() * 0.24);
      for (let i = 0; i < n && x + w < x1; i++, x += w) {
        g.fillStyle = set; g.fillRect(x, y1 - hh, w - 0.5, hh);
        g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x + 0.6, y1 - hh, w * 0.25, hh);
        g.fillStyle = '#d6ae52'; g.fillRect(x + 0.7, y1 - hh * 0.9, w - 2, 1); g.fillRect(x + 0.7, y1 - hh * 0.62, w - 2, 1); g.fillRect(x + 0.7, y1 - hh * 0.12, w - 2, 1); g.fillRect(x + w * 0.28, y1 - hh * 0.8, w * 0.38, hh * 0.1);
      }
      if (r() < 0.2) x += 3;
    }
  }

  // ================= החזית ברחוב =================
  // o: id, CH (המסגרת של הבניין), g (הקבוצה), W, fuse, circle(x, z, r)
  function front(o) {
    const { id, CH, W } = o, I = INFO[id], hw = CH.w / 2, r = G.rng(613);
    // g — מה שעל הקיר (בדרגה 4 זז קדימה אל חזית הלבנים), ground — מה שעומד על המדרכה
    const g = new T.Group(), ground = new T.Group(); o.g.add(g, ground);
    let P = [], face0 = g; const add = (...a) => P.push(part(a));
    const flush = (G2) => { const m = new T.Mesh(o.fuse(P), new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; G2.add(m); P = []; };
    const face = (w, h, map, x, y, z, glow) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), lamb(map, glow || 0.05)); m.position.set(x, y, z); m.receiveShadow = true; face0.add(m); if (glow) W.litSigns.push(m.material); return m; };
    // דלת עץ כפולה עם זכוכית; מבפנים רואים אור וארון קודש
    face(1.72, 2.46, tex(172, 246, (c) => {
      c.fillStyle = '#6a4224'; c.fillRect(0, 0, 172, 246);
      for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? 'rgba(40,18,4,0.16)' : 'rgba(255,210,150,0.07)'; c.fillRect(r() * 172, 0, 1 + r() * 2, 246); }
      for (const x of [14, 94]) {
        const q = c.createLinearGradient(0, 20, 0, 180); q.addColorStop(0, '#5b4630'); q.addColorStop(0.45, '#e5bd78'); q.addColorStop(1, '#7c5634');
        c.fillStyle = '#3a2210'; c.fillRect(x - 3, 15, 70, 168); c.fillStyle = q; c.fillRect(x, 18, 64, 162);
        c.fillStyle = 'rgba(70,40,20,0.55)'; c.fillRect(x + 4, 120, 56, 60); c.fillStyle = 'rgba(255,240,205,0.75)'; c.fillRect(x + 10, 34, 12, 3); c.fillRect(x + 40, 38, 12, 3);
        c.fillStyle = 'rgba(255,255,255,0.13)'; c.beginPath(); c.moveTo(x, 90); c.lineTo(x + 46, 18); c.lineTo(x + 62, 18); c.lineTo(x, 122); c.fill();
        c.fillStyle = '#57331a'; c.fillRect(x - 2, 194, 68, 40); c.strokeStyle = '#8c5d35'; c.lineWidth = 2; c.strokeRect(x + 4, 200, 56, 28);
      }
      c.fillStyle = I.velvet; c.fillRect(66, 62, 11, 78); c.fillRect(95, 62, 11, 78); c.fillStyle = '#d9b04c'; c.fillRect(66, 62, 11, 5); c.fillRect(95, 62, 11, 5);
      c.fillStyle = '#2b1708'; c.fillRect(85, 0, 2, 246);
    }), 0, 1.25, 0.075, 0.28);
    for (const s of [-1, 1]) { add(box(0.12, 2.6, 0.16), '#4c2c15', s * 0.92, 1.3, 0.08); add(cyl(0.016, 0.016, 0.42, 10), '#d8b45a', s * 0.1, 1.12, 0.13); for (const y of [0.94, 1.3]) add(box(0.02, 0.02, 0.06), '#d8b45a', s * 0.1, y, 0.1); }
    add(box(1.96, 0.12, 0.16), '#4c2c15', 0, 2.54, 0.08);
    // מזוזה: בצד ימין של הנכנס, בשליש העליון, נוטה פנימה
    add(box(0.035, 0.17, 0.03), '#d9dde0', 0.9, 1.66, 0.175, 0, 0, 0.32); add(box(0.014, 0.03, 0.006), '#1b3a8a', 0.9, 1.69, 0.192, 0, 0, 0.32);
    for (const s of [-1, 1]) { add(box(0.1, 0.22, 0.12), '#2a2c30', s * 1.28, 2.1, 0.08); add(sph(0.05), '#ffe9b0', s * 1.28, 2.0, 0.13); }
    // לוחית כתובת
    face(0.62, 0.24, tex(124, 48, (c) => { c.fillStyle = '#1d4fa0'; c.fillRect(0, 0, 124, 48); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(3, 3, 118, 42); txt(c, I.addr.split(',')[0], 62, 25, 21, '#fff', 108); }), -1.42, 1.7, 0.03, 0.05);
    // חלונות ראווה: ספרים, נרות ופוסטרים
    const windowAt = (x, w, posters) => {
      const H = 1.55, k = 84;
      face(w, H, tex(Math.round(w * k), Math.round(H * k), (c, cw, ch) => {
        const q = c.createLinearGradient(0, 0, 0, ch); q.addColorStop(0, '#5d4a33'); q.addColorStop(0.6, '#b8935c'); q.addColorStop(1, '#6b4a2a'); c.fillStyle = q; c.fillRect(0, 0, cw, ch);
        c.fillStyle = '#4b2e17'; c.fillRect(0, ch * 0.44, cw, 4); c.fillRect(0, ch - 8, cw, 8);
        spines(c, 4, cw * 0.58, ch * 0.44, 36, r); spines(c, cw * 0.3, cw - 4, ch - 8, 36, r);
        for (const s of [0, 13]) { c.fillStyle = '#dfe4e7'; c.fillRect(cw * 0.1 + s, ch - 34, 4, 26); c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(cw * 0.1 + s + 2, ch - 39, 3.4, 0, 7); c.fill(); }
        posters.forEach(([a, b, bg, fg], i) => { const pw = Math.min(62, cw / posters.length - 12), px = cw - 10 - pw - i * (pw + 10); c.fillStyle = bg; c.fillRect(px, 10, pw, 46); c.fillStyle = fg; txt(c, a, px + pw / 2, 27, 13, fg, pw - 6); txt(c, b, px + pw / 2, 43, 10, fg, pw - 6); });
        c.fillStyle = 'rgba(255,255,255,0.1)'; c.beginPath(); c.moveTo(0, ch); c.lineTo(cw * 0.5, 0); c.lineTo(cw * 0.72, 0); c.lineTo(cw * 0.22, ch); c.fill();
      }), x, 1.42, 0.06, 0.22);
      for (const y of [0.6, 2.23]) add(box(w + 0.16, 0.08, y < 1 ? 0.26 : 0.12), y < 1 ? '#d9d2c2' : '#3b2817', x, y, y < 1 ? 0.1 : 0.06);
      for (const s of [-1, 0, 1]) add(box(0.06, H, 0.1), '#3b2817', x + s * (w / 2 + (s ? 0.03 : 0)), 1.42, 0.07);
      // סוכך פסים
      const aw = id === 'hod' ? ['#e0ae35', '#c48f22'] : id === 'pt' ? ['#1b3a8a', '#f4f1e6'] : ['#b5563a', '#f3e6cc'], n = Math.round((w + 0.5) / 0.3);
      for (let i = 0; i < n; i++) { const ax = x - (w + 0.5) / 2 + (i + 0.5) * ((w + 0.5) / n); add(box((w + 0.5) / n, 0.03, 1.0), aw[i % 2], ax, 2.56, 0.5, 0.42); add(box((w + 0.5) / n - 0.01, 0.17, 0.02), aw[i % 2], ax, 2.29, 0.95); }
    };
    const fit = (x, w) => Math.abs(x) + w / 2 < hw - 0.25;
    for (const s of [-1, 1]) for (const w of [2.6, 2.0, 1.5]) { const x = s < 0 ? -2.15 - w / 2 : 3.35 + w / 2; if (fit(x, w)) { windowAt(x, w, s < 0 ? [['שיעורי', 'תורה', '#1b3a8a', '#ffffff'], ['ברוכים', 'הבאים', '#ffd23f', '#1b3a8a']] : [['נרות', 'שבת', '#f4efe0', '#8a2432'], ['בר', 'מצווה', '#1f7a5a', '#ffffff']]); break; } }
    // לוח מודעות על הקיר
    const nb = hw > 7.4 ? -6.05 : hw > 6.6 ? 6.55 - 0.1 : 0;
    if (nb && Math.abs(nb) + 0.6 < hw) {
      add(box(1.2, 0.95, 0.06), '#5a3a1e', nb, 1.6, 0.04);
      face(1.08, 0.83, tex(162, 124, (c) => { c.fillStyle = '#b98a55'; c.fillRect(0, 0, 162, 124); [['זמני התפילות', 6, 8, 70, 50, '#fffdf4', '#1b3a8a'], ['שיעור שבועי', 86, 6, 68, 42, '#ffe79a', '#7a2a1a'], ['ארוחת שבת', 10, 68, 62, 46, '#dff0e2', '#1d5a3a'], ['מועדון ילדים', 82, 58, 70, 56, '#dbe8fa', '#1b3a8a']].forEach(([s, x, y, w, h, bg, fg]) => { c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x + 2, y + 2, w, h); c.fillStyle = bg; c.fillRect(x, y, w, h); txt(c, s, x + w / 2, y + 13, 11.5, fg, w - 6); c.fillStyle = 'rgba(40,40,60,0.4)'; for (let i = 0; i < 3; i++) c.fillRect(x + 8, y + 24 + i * 7, w - 16 - (i % 2) * 12, 2); c.fillStyle = '#d23a2a'; c.beginPath(); c.arc(x + w / 2, y + 3, 2.4, 0, 7); c.fill(); }); }), nb, 1.6, 0.075, 0.08);
    }
    flush(g); face0 = ground;
    // עמדת תפילין על המדרכה
    const tx = hw > 6 ? -hw + 1.5 : -hw + 0.8, tz = 2.0;
    add(box(1.3, 0.04, 0.66), '#16306e', tx, 0.82, tz); add(box(1.32, 0.5, 0.01), '#1b3a8a', tx, 0.58, tz + 0.335); for (const s of [-1, 1]) { add(box(0.01, 0.5, 0.67), '#1b3a8a', tx + s * 0.655, 0.58, tz); for (const q of [-0.27, 0.27]) add(box(0.04, 0.8, 0.04), '#8d9296', tx + s * 0.58, 0.4, tz + q); }
    for (const s of [-0.34, 0.1]) { add(box(0.24, 0.05, 0.18), I.velvet, tx + s, 0.865, tz - 0.05); add(box(0.11, 0.03, 0.11), '#111214', tx + s + 0.16, 0.855, tz + 0.15); add(box(0.065, 0.075, 0.065), '#111214', tx + s + 0.16, 0.9, tz + 0.15); }
    add(box(0.14, 0.2, 0.12), '#2f6fb5', tx + 0.52, 0.94, tz - 0.1);
    face(1.2, 0.4, tex(180, 60, (c) => { c.fillStyle = '#1b3a8a'; c.fillRect(0, 0, 180, 60); txt(c, 'הנחת תפילין', 90, 31, 27, '#ffd23f'); }), tx, 0.58, tz + 0.345, 0.12);
    o.circle(tx, tz, 0.66);
    // לכל עיר מה שרואים ליד הבית
    const wall = (x0, x1, z, h, c) => { const n = Math.max(2, Math.round((x1 - x0) / 0.42)); for (let j = 0; j < Math.round(h / 0.22); j++) for (let i = 0; i < n; i++) { const w = (x1 - x0) / n; add(box(w - 0.015, 0.205, 0.26), G.shade(c, (r() - 0.5) * 0.16), x0 + (i + 0.5) * w + (j % 2 ? 0.05 : -0.05), 0.11 + j * 0.22, z); } add(box(x1 - x0 + 0.12, 0.06, 0.34), G.shade(c, 0.1), (x0 + x1) / 2, h + 0.03, z); };
    const bush = (x, z, k, c) => { for (let i = 0; i < 46; i++) { const a = r() * 6.283, y = r(), d = Math.sqrt(1 - y * y * 0.8) * 0.33 * k; add(new T.TetrahedronGeometry(0.1 + r() * 0.05), G.shade(c, (r() - 0.55) * 0.4 + y * 0.12), x + Math.cos(a) * d, 0.36 + y * 0.5 * k, z + Math.sin(a) * d * 0.9, r() * 3, 0, r() * 3); } };
    const green = (x0, x1, z, c, leaf) => { if (x1 - x0 < 1) return; wall(x0, x1, z + 0.38, 0.44, c); add(box(x1 - x0, 0.36, 0.62), '#4a3524', (x0 + x1) / 2, 0.18, z); for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.55) bush(x, z, 0.85 + r() * 0.3, leaf); for (let x = x0 + 0.4; x < x1; x += 0.9) o.circle(x, z, 0.34); };
    if (id === 'pt') { green(7.6, hw - 0.3, 0.95, '#8a5a44', '#5f7f38'); }
    if (id === 'rh') {
      // שביל אבן וגינה עד הרחוב
      for (let z = 0.9, j = 0; z < CH.road.d - CH.road.seg.w / 2 - 2.2; z += 0.62, j++) for (const s of [-1, 1]) add(box(0.78, 0.05, 0.58), G.shade('#cdbb97', (r() - 0.5) * 0.14), s * 0.41 + (j % 2 ? 0.05 : -0.05), 0.045, z);
      green(3.3, hw + 1.2, 0.9, '#cdb98f', '#4f7a34');
    }
    if (id === 'hod') {
      // מרצפות לבנים אדומות לפני הבית, וגגון רעפים סביב הקומה העליונה
      for (let i = 0; i < 2; i++) for (const s of [-1, 1]) { const x = s * (hw - 0.6 - i * 0.2), z = 3.6 + i * 1.5; add(sph(0.24, 18), '#b8202a', x, 0.3, z); add(cyl(0.1, 0.14, 0.1, 14), '#b8202a', x, 0.05, z); o.circle(x, z, 0.3); }
    }
    flush(ground);
    return g;
  }
  // שולי גג רעפים לאורך כל צלעות הבניין (בקואורדינטות עולם יחסית למרכז b)
  function eaves(b, h, fuse) {
    const P = [];
    for (const e of b.edges) { const n = Math.max(1, Math.round(e.L / 0.34)), a = Math.atan2(e.nx, e.nz); P.push(part([box(e.L + 0.9, 0.1, 0.5), '#e5dcc6', e.mx + e.nx * 0.22 - b.cx, h - 0.03, e.mz + e.nz * 0.22 - b.cz, 0, a])); for (let i = 0; i < n + 2; i++) { const s = (i + 0.5 - (n + 2) / 2) * (e.L / n), q = (i * 7) % 5; P.push(part([cyl(0.15, 0.17, 1.15, 7), G.shade('#a9553a', (q - 2) * 0.05), e.mx + e.nz * s - e.nx * 0.02 - b.cx, h + 0.16, e.mz - e.nx * s - e.nz * 0.02 - b.cz, Math.PI / 2 + 0.36, a])); } }
    const m = new T.Mesh(fuse(P), new T.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; m.position.set(b.cx, 0, b.cz);
    return m;
  }

  // ================= החדר =================
  const HOST = ['השליח', 'haredi', { height: 1.79, hat: 'chabad', hair: 0x2a1c12, beard: 0x2a1c12, skin: 0xe0b48e }];
  const GUEST = [['אבי', 'secular2', { height: 1.78, hair: 0x3a2818, skin: 0xd9a87e, noBeard: true }], ['רונן', 'secular1', { height: 1.75, hair: 0x6a5240, skin: 0xe6bf9c, noBeard: true }], ['שחר', 'striped', { height: 1.74, hair: 0x17120f, skin: 0xb87f56, noBeard: true }]];
  const LEARN = [['', 'dati', { height: 1.74, kippah: 0x17181c, hair: 0x17120f, beard: 0x17120f, skin: 0xc99468 }], ['', 'moshe', { height: 1.72, skin: 0xe2b98f }]];
  // מצלמה ומבט לכל פינה
  const VIEW = {
    home: [[-0.35, 1.72, 3.55], [0.05, 1.3, -1.6]], ark: [[0, 1.68, -1.5], [0, 1.62, -4.6]], books: [[-1.75, 1.55, 0.95], [-4.3, 1.35, 0.05]], table: [[1.25, 1.72, 1.25], [3.05, 0.78, -0.75]],
    kitchen: [[1.75, 1.66, -1.6], [4.5, 1.5, -3.05]], kids: [[-1.1, 1.62, 1.2], [-3.9, 0.95, 2.75]], stand: [[1.3, 1.62, 3.55], [3.3, 1.35, 1.5]],
  };
  // o: id, lv (1–4), got (מתנות שנמסרו), isTouch, ver, fuse, hour, low
  function room(o) {
    const I = INFO[o.id], lv = o.lv, got = o.got || {}, r = G.rng(770), P = [], add = (...a) => P.push(part(a)), scene = new T.Scene(), cam = new T.PerspectiveCamera(52, 1.8, 0.05, 30);
    const X = 4.5, Z0 = -5, Z1 = 4, H = 3.2, D = Z1 - Z0, CZ = (Z0 + Z1) / 2;
    scene.background = new T.Color(0xd9d4c8);
    const plane = (w, h, m, x, y, z, rx, ry) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx || 0, ry || 0, 0); p.receiveShadow = true; scene.add(p); return p; };
    const rep = (w, h, rx, ry, fn) => { const t = G.canvasTex(w, h, fn, true, true); t.repeat.set(rx, ry); return new T.MeshLambertMaterial({ map: t }); };
    // ---------- מעטפת ----------
    plane(X * 2, D, rep(64, 64, 7, 7, (g) => { g.fillStyle = '#8f8674'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#cfc4ac' : '#bfb296'; g.fillRect(i * 32 + 0.5, j * 32 + 0.5, 31, 31); } for (let i = 0; i < 150; i++) { g.fillStyle = ['rgba(120,90,60,0.3)', 'rgba(255,255,255,0.35)', 'rgba(70,70,70,0.25)'][i % 3]; g.fillRect(r() * 64, r() * 64, 1, 1); } }), 0, 0, CZ, -Math.PI / 2);
    const wm = rep(64, 64, 4, 1.6, (g) => { g.fillStyle = I.wall; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 160; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(110,80,50,0.045)'; g.fillRect(r() * 64, r() * 64, 2, 1); } });
    plane(X * 2, H, wm, 0, H / 2, Z0); plane(X * 2, H, wm, 0, H / 2, Z1, 0, Math.PI); plane(D, H, wm, -X, H / 2, CZ, 0, Math.PI / 2); plane(D, H, wm, X, H / 2, CZ, 0, -Math.PI / 2);
    const ceil = rep(64, 64, 7.5, 7.5, (g) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#d5d1c6'; g.fillRect(0, 0, 64, 1); g.fillRect(0, 0, 1, 64); }); ceil.emissive.set(0xffffff); ceil.emissiveMap = ceil.map; ceil.emissiveIntensity = 0.42;
    plane(X * 2, D, ceil, 0, H, CZ, Math.PI / 2);
    // חיפוי עץ בתחתית הקירות
    const wood = I.wood, dk = G.shade(wood, -0.25), lt = G.shade(wood, 0.16), gold = '#d8b04a';
    for (const s of [-1, 1]) { add(box(0.03, 0.95, D), wood, s * (X - 0.016), 0.475, CZ); add(box(0.06, 0.05, D), lt, s * (X - 0.03), 0.97, CZ); for (let z = Z0 + 0.4; z < Z1; z += 0.8) add(box(0.045, 0.95, 0.05), dk, s * (X - 0.02), 0.475, z); }
    add(box(X * 2, 0.95, 0.03), wood, 0, 0.475, Z0 + 0.016); add(box(X * 2, 0.05, 0.06), lt, 0, 0.97, Z0 + 0.03);
    // גופי תאורה
    const glow = new T.MeshBasicMaterial({ color: 0xfff6dc });
    for (const [x, z] of [[-2.2, 1.6], [2.2, 1.6], [-2.2, -2.2], [2.2, -2.2]]) { add(box(1.24, 0.05, 0.64), '#dcdad2', x, H - 0.025, z); plane(1.14, 0.54, glow, x, H - 0.052, z, Math.PI / 2); }
    // ---------- ארון הקודש ----------
    const az = Z0 + 0.42, arkW = lv > 1 ? 1.9 : 1.4;
    add(box(arkW + 1.5, 0.14, 1.25), G.shade(wood, 0.04), 0, 0.07, Z0 + 0.62); add(box(arkW + 1.0, 0.14, 0.95), I.velvet, 0, 0.2, Z0 + 0.48); add(box(0.9, 0.006, 1.24), I.velvet, 0, 0.144, Z0 + 0.63);
    add(box(0.08, 2.05, 0.72), wood, -arkW / 2, 1.3, az - 0.03); add(box(0.08, 2.05, 0.72), wood, arkW / 2, 1.3, az - 0.03); add(box(arkW, 2.05, 0.04), dk, 0, 1.3, Z0 + 0.06); add(box(arkW, 0.1, 0.7), dk, 0, 0.32, az - 0.04); add(box(arkW, 0.05, 0.62), lt, 0, 0.78, az - 0.06);
    for (const s of [-1, 1]) { const x = s * (arkW / 2 + 0.17); add(cyl(0.085, 0.085, 1.75, 20), lt, x, 1.32, az + 0.22); add(cyl(0.13, 0.13, 0.1, 20), gold, x, 0.44, az + 0.22); add(cyl(0.14, 0.09, 0.14, 20), gold, x, 2.24, az + 0.22); add(box(0.26, 2.05, 0.4), wood, x, 1.3, az - 0.15); }
    add(box(arkW + 0.75, 0.2, 0.78), wood, 0, 2.42, az - 0.02); add(box(arkW + 0.9, 0.05, 0.88), gold, 0, 2.53, az - 0.02); add(box(arkW + 0.82, 0.04, 0.82), gold, 0, 2.32, az - 0.02);
    // לוחות הברית וכתר
    for (const s of [-1, 1]) { add(box(0.24, 0.3, 0.06), '#f1ead8', s * 0.125, 2.72, az + 0.2); add(cyl(0.12, 0.12, 0.06, 24), '#f1ead8', s * 0.125, 2.87, az + 0.2, Math.PI / 2); for (let i = 0; i < 5; i++) add(box(0.12, 0.014, 0.006), gold, s * 0.125, 2.63 + i * 0.055, az + 0.233); }
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) add(cyl(0.012, 0.03, 0.26 - i * 0.035, 8), gold, s * (0.34 + i * 0.1), 2.68 - i * 0.017, az + 0.2); }
    // ספרי תורה
    const MANT = ['#8c1c2c', '#1d2f6e', '#f0e8d4', '#1f5b43'], nT = lv > 2 ? 3 : lv;
    for (let i = 0; i < nT; i++) { const x = (i - (nT - 1) / 2) * 0.46, c = MANT[i]; add(cyl(0.15, 0.17, 0.72, 22), c, x, 1.16, az - 0.05, 0, 0, 0, 1, 1, 0.62); add(cyl(0.172, 0.172, 0.04, 22), gold, x, 0.84, az - 0.05, 0, 0, 0, 1, 1, 0.62); add(box(0.14, 0.17, 0.02), '#d9dfe3', x, 1.25, az + 0.055); for (const s of [-1, 1]) { add(cyl(0.02, 0.02, 0.22, 10), lt, x + s * 0.075, 1.6, az - 0.05); add(cyl(0.045, 0.03, 0.1, 12), '#d9dfe3', x + s * 0.075, 1.72, az - 0.05); add(sph(0.022), gold, x + s * 0.075, 1.79, az - 0.05); } }
    // פרוכת: שני חצאים שזזים לצדדים
    const par = [], PW = arkW - 0.08, PH = 1.9;
    const pTex = tex(256, 256, (g) => {
      g.fillStyle = I.velvet; g.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 2) { const a = Math.sin(x * 0.17) * 0.5 + Math.sin(x * 0.41) * 0.3; g.fillStyle = a > 0 ? 'rgba(255,255,255,' + a * 0.12 + ')' : 'rgba(0,0,0,' + -a * 0.26 + ')'; g.fillRect(x, 0, 2, 256); }
      g.strokeStyle = '#e0bb5c'; g.lineWidth = 5; g.strokeRect(12, 12, 232, 232); g.lineWidth = 1.5; g.strokeRect(21, 21, 214, 214);
      g.fillStyle = '#e0bb5c'; g.beginPath(); g.moveTo(92, 86); g.lineTo(86, 50); g.lineTo(106, 68); g.lineTo(128, 42); g.lineTo(150, 68); g.lineTo(170, 50); g.lineTo(164, 86); g.fill(); g.fillRect(90, 89, 76, 7);
      txt(g, 'כתר תורה', 128, 124, 30, '#f0d68a'); g.strokeStyle = '#e0bb5c'; g.lineWidth = 2.5;
      for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, 214); g.bezierCurveTo(128 + s * 30, 200, 128 + s * 78, 214, 128 + s * 82, 160); g.stroke(); for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(128 + s * (26 + i * 11), 203 - i * i * 1.3, 7, 3.4, -s * 0.7, 0, 7); g.fill(); } }
      g.fillRect(12, 240, 232, 4); for (let x = 14; x < 244; x += 4) g.fillRect(x, 244, 1.6, 10);
    });
    for (const s of [-1, 1]) { const q = new T.PlaneGeometry(PW / 2, PH, 14, 1), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) { uv.setX(i, uv.getX(i) * 0.5 + (s > 0 ? 0.5 : 0)); p.setX(i, p.getX(i) + PW / 4); p.setZ(i, Math.sin(p.getX(i) * 34) * 0.018); } if (s < 0) for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - PW / 2); q.computeVertexNormals(); const m = new T.Mesh(q, new T.MeshLambertMaterial({ map: pTex, side: T.DoubleSide })); m.position.set(0, 1.32, az + 0.3); m.castShadow = m.receiveShadow = true; scene.add(m); m.userData.s = s; par.push(m); }
    // החצאים נאספים אל הקצה החיצוני
    const curtain = (k) => { for (const m of par) { m.scale.x = 1 - k * 0.8; m.position.x = m.userData.s * (PW / 2) * (1 - m.scale.x); } };
    add(cyl(0.016, 0.016, arkW, 10), gold, 0, 2.285, az + 0.3, 0, 0, Math.PI / 2);
    // נר תמיד
    add(cyl(0.006, 0.006, 0.34, 6), gold, 0.0, H - 0.17, az + 0.75); add(cyl(0.05, 0.09, 0.05, 18), gold, 0, H - 0.34, az + 0.75); add(cyl(0.07, 0.03, 0.05, 18), gold, 0, H - 0.5, az + 0.75);
    const flame = new T.Mesh(sph(0.05), new T.MeshBasicMaterial({ color: 0xff8a3a })); flame.position.set(0, H - 0.42, az + 0.75); scene.add(flame);
    // עמוד החזן
    add(box(0.56, 1.06, 0.4), wood, 1.95, 0.53, Z0 + 0.62); add(box(0.64, 0.04, 0.5), lt, 1.95, 1.1, Z0 + 0.66, 0.22); add(box(0.3, 0.03, 0.22), '#f7f3e6', 1.95, 1.145, Z0 + 0.68, 0.22); add(box(0.58, 0.5, 0.012), I.velvet, 1.95, 0.78, Z0 + 0.83);
    plane(0.78, 0.36, lamb(tex(156, 72, (g) => { g.fillStyle = '#f6eed8'; g.fillRect(0, 0, 156, 72); g.strokeStyle = '#a8843a'; g.lineWidth = 3; g.strokeRect(4, 4, 148, 64); txt(g, 'דע לפני מי', 78, 25, 19, '#2b2118'); txt(g, 'אתה עומד', 78, 49, 19, '#2b2118'); })), 1.95, 1.85, Z0 + 0.035);
    // ---------- בימה ----------
    if (lv > 1) {
      const bz = -1.0; add(box(1.7, 0.16, 1.5), wood, 0, 0.08, bz); add(box(1.5, 0.006, 1.3), I.velvet, 0, 0.165, bz);
      add(box(1.0, 0.82, 0.62), wood, 0, 0.57, bz); add(box(1.12, 0.05, 0.78), lt, 0, 1.0, bz, 0.1); add(box(1.1, 0.012, 0.76), I.velvet, 0, 1.032, bz, 0.1); add(box(1.1, 0.3, 0.012), I.velvet, 0, 0.9, bz + 0.395); for (let i = 0; i < 26; i++) add(box(0.012, 0.05, 0.006), gold, -0.53 + i * 0.0425, 0.73, bz + 0.4);
      plane(0.5, 0.2, new T.MeshLambertMaterial({ map: G.textTex('בימה', { w: 90, h: 36, size: 24, bg: I.velvet, fg: '#e9c76a', border: I.velvet }) }), 0, 0.9, bz + 0.404);
      for (const s of [-1, 1]) { add(box(0.05, 0.05, 1.5), lt, s * 0.82, 0.98, bz); for (let i = 0; i < 6; i++) add(cyl(0.018, 0.026, 0.8, 10), lt, s * 0.82, 0.56, bz - 0.68 + i * 0.272); }
    }
    // ---------- ספרייה ----------
    const shelves = (z0, z1, hgt) => {
      const L = z1 - z0, zc = (z0 + z1) / 2, rows = 5;
      plane(L - 0.06, hgt - 0.1, lamb(tex(Math.round(L * 120), Math.round(hgt * 110), (g, w, h) => { g.fillStyle = '#2c1a0d'; g.fillRect(0, 0, w, h); const rh = h / rows; for (let j = 0; j < rows; j++) { const q = g.createLinearGradient(0, j * rh, 0, (j + 1) * rh); q.addColorStop(0, '#1a0f07'); q.addColorStop(1, '#4a2e18'); g.fillStyle = q; g.fillRect(0, j * rh, w, rh); spines(g, 4, w - 4 - (j === 1 ? w * 0.18 : 0), (j + 1) * rh - 4, rh * 0.82, r); } })), -X + 0.3, hgt / 2, zc, 0, Math.PI / 2);
      for (let j = 0; j <= rows; j++) add(box(0.34, 0.035, L), lt, -X + 0.18, 0.05 + (hgt - 0.1) * (j / rows), zc);
      for (const z of [z0, (z0 + z1) / 2, z1]) add(box(0.35, hgt, 0.045), wood, -X + 0.18, hgt / 2, z);
      add(box(0.42, 0.09, L + 0.14), wood, -X + 0.2, hgt + 0.03, zc);
    };
    shelves(lv > 1 ? -2.35 : -0.9, 1.25, 2.35);
    plane(1.5, 0.28, new T.MeshLambertMaterial({ map: G.textTex('ספרייה', { w: 150, h: 28, size: 20, bg: '#f2e7cc', fg: '#5a3618', border: '#a8843a' }) }), -X + 0.02, 2.66, lv > 1 ? -0.55 : 0.2, 0, Math.PI / 2);
    // ספרים שהבאת: ערמה על שולחן הלימוד
    // ---------- שולחנות לימוד ----------
    const chair = (x, z, ry) => { const c = Math.cos(ry), s = Math.sin(ry), q = (w, h, d, col, lx, y, lz, rx) => add(box(w, h, d), col, x + lx * c + lz * s, y, z - lx * s + lz * c, rx || 0, ry); q(0.42, 0.05, 0.42, '#2f4f86', 0, 0.45, 0); q(0.42, 0.42, 0.04, '#2f4f86', 0, 0.78, -0.2); for (const a of [-1, 1]) for (const b of [-1, 1]) q(0.03, b < 0 ? 0.95 : 0.45, 0.03, '#a9b0b4', a * 0.19, b < 0 ? 0.475 : 0.225, b * 0.19); };
    const open = (x, y, z, ry, k) => { k = k || 1; for (const s of [-1, 1]) add(box(0.13 * k, 0.014, 0.19 * k), '#f8f4e6', x + s * 0.066 * k * Math.cos(ry), y + 0.012, z - s * 0.066 * k * Math.sin(ry), 0, ry, s * -0.07); add(box(0.28 * k, 0.008, 0.205 * k), '#3a2413', x, y + 0.002, z, 0, ry); };
    const study = (x, z, L) => { add(box(0.74, 0.05, L), lt, x, 0.74, z); for (const a of [-1, 1]) for (const b of [-1, 1]) add(box(0.06, 0.72, 0.06), dk, x + a * 0.31, 0.36, z + b * (L / 2 - 0.08)); };
    const SX = -2.35, SZ = -0.5; study(SX, SZ, 2.1);
    chair(SX - 0.68, SZ + 0.5, Math.PI / 2); chair(SX - 0.68, SZ - 0.5, Math.PI / 2); chair(SX + 0.68, SZ + 0.5, -Math.PI / 2); chair(SX + 0.68, SZ - 0.5, -Math.PI / 2);
    open(SX - 0.16, 0.765, SZ + 0.5, Math.PI / 2, 1.25); open(SX + 0.16, 0.765, SZ + 0.5, -Math.PI / 2, 1.25);
    const pile = 2 + Math.min(4, got.book || 0) * 1; for (let i = 0; i < pile; i++) add(box(0.17, 0.045, 0.24), SPINE[i % SPINE.length], SX + 0.05, 0.79 + i * 0.046, SZ - 0.62, 0, (r() - 0.5) * 0.5);
    // ---------- עזרת נשים ----------
    if (lv > 1) {
      add(box(1.7, 0.08, 0.08), lt, -X + 0.85, 2.0, -3.1); add(box(1.7, 0.9, 0.05), wood, -X + 0.85, 0.45, -3.1); add(box(0.08, 2.04, 0.08), lt, -X + 1.7, 1.02, -3.1);
      plane(1.62, 1.06, new T.MeshLambertMaterial({ transparent: true, side: T.DoubleSide, map: tex(162, 106, (g) => { g.clearRect(0, 0, 162, 106); g.fillStyle = 'rgba(255,252,240,0.72)'; g.fillRect(0, 0, 162, 106); g.strokeStyle = lt; g.lineWidth = 3; for (let i = -110; i < 170; i += 13) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 106, 106); g.stroke(); g.beginPath(); g.moveTo(i + 106, 0); g.lineTo(i, 106); g.stroke(); } }) }), -X + 0.85, 1.43, -3.1);
      plane(0.8, 0.2, new T.MeshLambertMaterial({ map: G.textTex('עזרת נשים', { w: 96, h: 24, size: 15, bg: '#f2e7cc', fg: '#5a3618', border: '#a8843a' }) }), -X + 0.85, 2.2, -3.05);
    }
    // ---------- שולחן שבת ----------
    const TX = 3.05, TZ = -0.75, ty = 0.785;
    if (lv > 1) {
      add(box(1.06, 0.03, 2.5), got.cloth ? '#ffffff' : '#f3efe4', TX, 0.77, TZ); for (const s of [-1, 1]) { add(box(0.012, 0.26, 2.5), '#f6f3ea', TX + s * 0.53, 0.645, TZ); add(box(1.06, 0.26, 0.012), '#f6f3ea', TX, 0.645, TZ + s * 1.25); } for (const a of [-1, 1]) for (const b of [-1, 1]) add(box(0.05, 0.76, 0.05), dk, TX + a * 0.45, 0.38, TZ + b * 1.12);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = TZ - 0.93 + i * 0.62; chair(TX + s * 0.84, z, -s * Math.PI / 2); add(cyl(0.125, 0.09, 0.014, 26), '#ffffff', TX + s * 0.36, ty + 0.008, z); add(cyl(0.07, 0.07, 0.003, 22), '#e9eef5', TX + s * 0.36, ty + 0.016, z); add(cyl(0.03, 0.024, 0.09, 14), '#cfe2ec', TX + s * 0.2, ty + 0.045, z + 0.15); add(box(0.014, 0.004, 0.17), '#c9ced2', TX + s * 0.36, ty + 0.003, z - 0.16); }
      // חלות מכוסות, גביע, נרות, בקבוק
      add(box(0.34, 0.02, 0.5), '#9a6a3c', TX, ty + 0.01, TZ + 0.02); for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) add(sph(0.062 - Math.abs(i) * 0.008), i % 2 ? '#b9712c' : '#c98239', TX + s * 0.075, ty + 0.06, TZ + 0.02 + i * 0.075, 0, 0, 0, 1, 0.85, 1);
      add(cyl(0.04, 0.03, 0.09, 20), got.cup ? gold : '#d9dfe3', TX - 0.05, ty + 0.1, TZ + 0.45); add(cyl(0.008, 0.008, 0.05, 8), '#d9dfe3', TX - 0.05, ty + 0.03, TZ + 0.45); add(cyl(0.035, 0.04, 0.01, 20), '#d9dfe3', TX - 0.05, ty + 0.006, TZ + 0.45);
      add(cyl(0.038, 0.038, 0.2, 18), '#3a1226', TX + 0.06, ty + 0.1, TZ + 0.5); add(cyl(0.013, 0.03, 0.09, 14), '#3a1226', TX + 0.06, ty + 0.24, TZ + 0.5); add(cyl(0.0392, 0.0392, 0.08, 18), '#efe4c8', TX + 0.06, ty + 0.1, TZ + 0.5);
      const nc = got.candles ? 4 : 2; for (let i = 0; i < nc; i++) { const x = TX - 0.11 * (nc / 2 - 0.5) + i * 0.11, z = TZ - 0.5; add(cyl(0.045, 0.05, 0.012, 18), '#d9dfe3', x, ty + 0.006, z); add(cyl(0.011, 0.02, 0.17, 12), '#d9dfe3', x, ty + 0.09, z); add(cyl(0.01, 0.01, 0.09, 10), '#fbf6e8', x, ty + 0.215, z); }
      if (got.flowers) { add(cyl(0.05, 0.035, 0.15, 16), '#9cc8dc', TX, ty + 0.075, TZ - 0.78); for (let i = 0; i < 16; i++) add(sph(0.032, 8), ['#e2557a', '#f6d14a', '#ffffff', '#b85cc2'][i % 4], TX + (r() - 0.5) * 0.17, ty + 0.2 + r() * 0.1, TZ - 0.78 + (r() - 0.5) * 0.17); for (let i = 0; i < 8; i++) add(sph(0.03, 6), '#3f7f3a', TX + (r() - 0.5) * 0.2, ty + 0.16 + r() * 0.05, TZ - 0.78 + (r() - 0.5) * 0.2); }
      if (lv > 2) { // נברשת מעל השולחן
        add(cyl(0.008, 0.008, 0.5, 6), gold, TX, H - 0.25, TZ); add(sph(0.07), gold, TX, H - 0.55, TZ); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; add(cyl(0.008, 0.008, 0.3, 6), gold, TX + Math.cos(a) * 0.15, H - 0.6, TZ + Math.sin(a) * 0.15, Math.cos(a + 1.571) * 1.4 * -1, 0, 0); add(cyl(0.045, 0.02, 0.05, 14), gold, TX + Math.cos(a) * 0.3, H - 0.58, TZ + Math.sin(a) * 0.3); const b = new T.Mesh(sph(0.04), glow); b.position.set(TX + Math.cos(a) * 0.3, H - 0.52, TZ + Math.sin(a) * 0.3); scene.add(b); }
      }
    }
    // ---------- מטבח: חלון הגשה בקיר ----------
    if (lv > 1) {
      const kz = -3.15, kw = 1.9, sx = X - 0.02;
      plane(kw, 1.25, lamb(tex(228, 150, (g) => {
        const q = g.createLinearGradient(0, 0, 0, 150); q.addColorStop(0, '#f4f1e6'); q.addColorStop(1, '#cfc8b6'); g.fillStyle = q; g.fillRect(0, 0, 228, 150); g.strokeStyle = 'rgba(120,130,140,0.35)'; for (let x = 0; x < 228; x += 14) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 110); g.stroke(); } for (let y = 40; y < 112; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(228, y); g.stroke(); }
        g.fillStyle = '#8c5d35'; g.fillRect(8, 4, 84, 34); g.fillRect(140, 4, 80, 34); g.strokeStyle = '#5a3618'; g.lineWidth = 2; g.strokeRect(8, 4, 42, 34); g.strokeRect(140, 4, 40, 34);
        g.fillStyle = '#5a6066'; g.fillRect(0, 108, 228, 42); g.fillStyle = '#c9ced2'; g.fillRect(0, 104, 228, 6); for (const [x, w, h] of [[20, 42, 32], [72, 34, 24], [150, 48, 38]]) { const p = g.createLinearGradient(x, 0, x + w, 0); p.addColorStop(0, '#8d949a'); p.addColorStop(0.35, '#eef2f4'); p.addColorStop(1, '#777e84'); g.fillStyle = p; g.fillRect(x, 104 - h, w, h); g.fillStyle = '#4a5056'; g.fillRect(x - 2, 104 - h - 3, w + 4, 4); g.fillRect(x + w / 2 - 3, 104 - h - 8, 6, 5); }
      }), 0.22), sx - 0.01, 1.62, kz, 0, -Math.PI / 2);
      for (const s of [-1, 1]) add(box(0.14, 1.4, 0.09), wood, sx - 0.05, 1.62, kz + s * (kw / 2 + 0.02)); add(box(0.14, 0.1, kw + 0.2), wood, sx - 0.05, 2.29, kz); add(box(0.5, 0.06, kw + 0.3), '#d5d0c4', X - 0.26, 1.0, kz); add(box(0.4, 0.96, kw + 0.2), lt, X - 0.21, 0.48, kz);
      plane(1.0, 0.26, new T.MeshLambertMaterial({ map: G.textTex(I.kit.slice(3).replace('לארוז ', ''), { w: 130, h: 34, size: 18, bg: '#ffd23f', fg: '#1b3a8a', border: '#1b3a8a' }) }), X - 0.02, 2.52, kz, 0, -Math.PI / 2);
      // מיחם, כוסות ומנות ארוזות
      const ux = X - 0.28; add(cyl(0.13, 0.13, 0.36, 24), '#d5dbde', ux, 1.24, kz - 0.72); add(cyl(0.135, 0.135, 0.03, 24), '#3a3f44', ux, 1.43, kz - 0.72); add(box(0.07, 0.03, 0.03), '#2a2c30', ux - 0.15, 1.13, kz - 0.72); for (let i = 0; i < 2; i++) add(cyl(0.035, 0.028, 0.2, 14), '#ffffff', ux - 0.05, 1.13, kz - 0.46 + i * 0.09);
      for (let i = 0; i < 9; i++) { const x = ux - 0.08 + (i % 2) * 0.15, z = kz + 0.02 + ((i / 2) | 0) % 3 * 0.24, y = 1.06 + (i > 5 ? 0.075 : 0); add(box(0.14, 0.06, 0.2), o.id === 'rh' ? ['#f2b8c6', '#bcd8ee'][i % 2] : '#c9ced2', x, y, z); add(box(0.145, 0.012, 0.205), '#fbfaf5', x, y + 0.035, z); }
    }
    // ---------- פינת ילדים ----------
    if (lv > 1) {
      const kx = -3.35, kz = 2.75; plane(2.0, 1.9, lamb(tex(200, 190, (g) => { g.fillStyle = '#3f78c0'; g.fillRect(0, 0, 200, 190); ['#f4c53c', '#e2574c', '#55b06a'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 9; g.strokeRect(14 + i * 16, 14 + i * 16, 172 - i * 32, 162 - i * 32); }); 'אבגד'.split('').forEach((s, i) => txt(g, s, 76 + (i % 2) * 48, 76 + ((i / 2) | 0) * 40, 30, '#fff')); })), kx, 0.012, kz, -Math.PI / 2);
      add(cyl(0.36, 0.36, 0.04, 30), '#f4c53c', kx + 0.1, 0.46, kz - 0.1); add(cyl(0.04, 0.16, 0.44, 14), '#e9e6dc', kx + 0.1, 0.22, kz - 0.1); for (const [a, c] of [[0.4, '#e2574c'], [2.3, '#55b06a'], [4.3, '#3b8ed0']]) { const x = kx + 0.1 + Math.cos(a) * 0.62, z = kz - 0.1 + Math.sin(a) * 0.62; add(cyl(0.16, 0.13, 0.26, 20), c, x, 0.13, z); }
      for (let j = 0; j < 3; j++) { add(box(0.3, 0.03, 1.5), '#f3efe4', -X + 0.17, 0.36 + j * 0.36, kz); const n = got.toys ? 8 : 5; for (let i = 0; i < n; i++) { const z = kz - 0.62 + i * (1.24 / (n - 1)), c = ['#e2574c', '#f4c53c', '#55b06a', '#3b8ed0', '#a86cc0'][(i * 3 + j) % 5]; i % 2 ? add(sph(0.075), c, -X + 0.18, 0.45 + j * 0.36, z) : add(box(0.15, 0.15, 0.13), c, -X + 0.18, 0.45 + j * 0.36, z); } }
      for (const s of [-1, 1]) add(box(0.32, 1.2, 0.03), '#f3efe4', -X + 0.17, 0.6, kz + s * 0.76);
      for (let i = 0; i < 6; i++) add(box(0.09, 0.09, 0.09), ['#e2574c', '#55b06a', '#3b8ed0', '#f4c53c'][i % 4], kx + 0.03 + (i % 3) * 0.1 - (i > 2 ? -0.05 : 0), 0.525 + (i > 2 ? 0.09 : 0), kz - 0.1, 0, 0.3);
      plane(1.5, 0.66, lamb(tex(225, 99, (g) => { g.fillStyle = '#bfe3f5'; g.fillRect(0, 0, 225, 99); g.fillStyle = '#8fca7a'; g.fillRect(0, 72, 225, 27); ['#e2574c', '#f4c53c', '#3b8ed0'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(30 + i * 82, 62, 15, 0, 7); g.fill(); g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(30 + i * 82, 38, 11, 0, 7); g.fill(); g.fillStyle = '#1b3a8a'; g.beginPath(); g.arc(30 + i * 82, 32, 10, Math.PI, 0); g.fill(); }); txt(g, 'פינת הילדים', 112, 15, 21, '#1b3a8a'); })), -X + 0.02, 1.85, kz, 0, Math.PI / 2);
    }
    // ---------- עמדת תפילין, לוח מודעות וקופת צדקה ----------
    const TX2 = 3.95; add(box(0.6, 0.05, 1.3), lt, TX2 + 0.18, 0.9, 1.9); for (const s of [-1, 1]) add(box(0.5, 0.9, 0.05), wood, TX2 + 0.2, 0.45, 1.9 + s * 0.6);
    for (let i = 0; i < 3; i++) { const z = 1.45 + i * 0.4; add(box(0.2, 0.05, 0.26), [I.velvet, '#1d2f6e', '#15161a'][i], TX2 + 0.28, 0.95, z); add(box(0.1, 0.028, 0.1), '#111214', TX2 + 0.05, 0.94, z); add(box(0.06, 0.07, 0.06), '#111214', TX2 + 0.05, 0.98, z); add(new T.TorusGeometry(0.06, 0.008, 6, 18), '#111214', TX2 + 0.06, 0.935, z + 0.14, Math.PI / 2); }
    plane(1.3, 0.3, new T.MeshLambertMaterial({ map: G.textTex('הנחת תפילין', { w: 150, h: 34, size: 23, bg: '#1b3a8a', fg: '#ffd23f', border: '#ffd23f' }) }), X - 0.02, 2.3, 1.9, 0, -Math.PI / 2);
    add(box(0.03, 0.9, 1.3), '#5a3a1e', X - 0.02, 1.62, 1.9);
    plane(1.2, 0.8, lamb(tex(180, 120, (g) => { g.fillStyle = '#b98a55'; g.fillRect(0, 0, 180, 120); [['שיעור שבועי', 8, 8, '#ffe79a', '#7a2a1a'], ['בר מצווה', 96, 6, '#dbe8fa', '#1b3a8a'], ['בדיקת מזוזות', 10, 64, '#fffdf4', '#2b2118'], ['ברוכים הבאים', 96, 62, '#dff0e2', '#1d5a3a']].forEach(([s, x, y, b, f]) => { g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x + 2, y + 2, 74, 46); g.fillStyle = b; g.fillRect(x, y, 74, 46); txt(g, s, x + 37, y + 15, 12, f, 68); g.fillStyle = 'rgba(40,40,60,0.35)'; for (let i = 0; i < 2; i++) g.fillRect(x + 10, y + 27 + i * 7, 54 - i * 14, 2); }); })), X - 0.04, 1.62, 1.9, 0, -Math.PI / 2);
    // קופת צדקה על עמוד
    add(cyl(0.03, 0.03, 0.9, 12), '#8d9296', 1.75, 0.45, 2.3); add(cyl(0.15, 0.17, 0.03, 20), '#8d9296', 1.75, 0.015, 2.3); add(box(0.24, 0.3, 0.18), '#2f6fb5', 1.75, 1.05, 2.3); add(box(0.1, 0.01, 0.02), '#101318', 1.75, 1.203, 2.3);
    plane(0.2, 0.11, new T.MeshLambertMaterial({ map: G.textTex('צדקה', { w: 44, h: 24, size: 15, bg: '#ffffff', fg: '#1b3a8a', border: '#1b3a8a' }) }), 1.75, 1.07, 2.392);
    // מזגן, שעון ודלת היציאה
    add(box(0.24, 0.32, 1.0), '#f4f5f4', -X + 0.13, 2.95, 1.9); add(cyl(0.17, 0.17, 0.03, 30), '#2a2c30', -2.0, 2.45, Z0 + 0.03, Math.PI / 2); add(cyl(0.15, 0.15, 0.032, 30), '#fbfaf5', -2.0, 2.45, Z0 + 0.032, Math.PI / 2); add(box(0.012, 0.1, 0.004), '#17181b', -2.0, 2.49, Z0 + 0.052); add(box(0.08, 0.012, 0.004), '#17181b', -1.965, 2.45, Z0 + 0.052);
    add(box(1.1, 2.2, 0.06), dk, 0, 1.1, Z1 - 0.03);
    if (got.aid) { add(box(0.34, 0.26, 0.1), '#ffffff', 3.1, 1.6, Z0 + 0.06); add(box(0.14, 0.04, 0.02), '#d23a2a', 3.1, 1.6, Z0 + 0.115); add(box(0.04, 0.14, 0.02), '#d23a2a', 3.1, 1.6, Z0 + 0.115); }
    if (got.sign) plane(1.1, 0.3, new T.MeshLambertMaterial({ map: G.textTex('ברוכים הבאים', { w: 132, h: 36, size: 22, bg: '#1f7a5a', fg: '#ffffff', border: '#ffffff' }) }), 3.1, 2.3, Z0 + 0.03);
    if (got.chairs) for (let i = 0; i < 3; i++) chair(-0.95 + i * 0.95, 0.85, Math.PI);
    const body = new T.Mesh(o.fuse(P), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    body.castShadow = body.receiveShadow = true;
    scene.add(body);
    // להבות
    const fl = [];
    if (lv > 1) for (let i = 0, n = got.candles ? 4 : 2; i < n; i++) { const f = new T.Mesh(sph(0.012, 8), new T.MeshBasicMaterial({ color: 0xffc85a })); f.scale.y = 2; f.position.set(TX - 0.11 * (n / 2 - 0.5) + i * 0.11, ty + 0.285, TZ - 0.5); scene.add(f); fl.push(f); }
    // ---------- אור ----------
    scene.add(new T.HemisphereLight(0xfffaf0, 0xa8917a, 0.92));
    const key = new T.DirectionalLight(0xfff0d6, 0.46); key.position.set(2.2, 5.2, 4.2); key.target.position.set(0, 0, -0.8); key.castShadow = true;
    { const s = key.shadow, c = s.camera; s.mapSize.set(o.isTouch ? 1024 : 2048, o.isTouch ? 1024 : 2048); c.left = -5.6; c.right = 5.6; c.top = 5; c.bottom = -5; c.near = 0.5; c.far = 14; s.bias = -0.0008; s.normalBias = 0.06; s.radius = 3; }
    scene.add(key, key.target);
    const warmL = new T.PointLight(0xffc27a, 2.4, 4.5, 2); warmL.position.set(0, 2.5, Z0 + 1.7); scene.add(warmL);
    // ---------- אנשים ----------
    const people = [];
    function person(x, z, ry, W2, tint, ex) {
      const h = new T.Group(); h.position.set(x, -6, z); h.rotation.y = ry; scene.add(h);
      const p = Object.assign({ h, rc: null, on: false, y: 0, ry, st: { moving: false, look: { x: 0, y: 1.5, z: 3 } } }, ex);
      people.push(p);
      G.loadNPCChar(o.ver, W2[1], Object.assign({ free: W2[1] !== 'haredi' && W2[1] !== 'moshe' }, W2[2]), (c) => { c.tint(Object.assign({ skin: W2[2].skin, hair: W2[2].hair }, tint)); p.rc = c; h.add(c.group); c.group.traverse((m) => { if (m.isMesh) { m.receiveShadow = false; m.frustumCulled = false; } }); }, () => { p.on = true; });
      return p;
    }
    const GP = [2.95, 1.55], gw = GUEST[o.day % GUEST.length];
    const host = person(0.95, 1.05, -0.3, HOST, { top: 0x17181c, bottom: 0x17181c });
    const guest = person(GP[0], GP[1], 0, gw, { top: [0x5b7fa8, 0xb9c4a6, 0xd8d2c4][o.day % 3], bottom: 0x2c3340 });
    const sit = (x, z, ry, W2, tint) => { const p = person(x, z, ry, W2, tint, { learner: true }); p.st.sit = true; p.st.seat = 0.47; return p; };
    if (lv > 1) sit(SX - 0.66, SZ + 0.5, Math.PI / 2, LEARN[0], { top: 0xeeeae0, bottom: 0x23252b });
    if (!o.low) sit(SX + 0.66, SZ + 0.5, -Math.PI / 2, LEARN[1], {});

    const cp = new T.Vector3(...VIEW.home[0]), ct = new T.Vector3(...VIEW.home[1]), tp = cp.clone(), tt = ct.clone(), v3 = new T.Vector3(), sp = new T.Vector3(), sl = new T.Vector3();
    let t = 0, talk = 0, shot = null, shotK = 0, open01 = 0, openTo = 0, pray = 0, prayDone = null, at = 'home', served = null;
    return {
      scene, camera: cam, who: gw[0], host: HOST[0], woman: false, salon: true, house: true,
      say() { talk = 2.4; },
      get waiting() { return people.some((p) => !p.on); },
      get keeperRC() { return guest.rc; },
      get cutting() { return pray > 0; },
      get at() { return at; },
      shot(q) { shot = q; }, dressMe() {},
      look(v) { at = v; tp.set(...VIEW[v][0]); tt.set(...VIEW[v][1]); },
      ark(on) { openTo = on ? 1 : 0; },
      pray(done) { pray = 6; prayDone = done; },
      serve(mk) {
        if (served) { scene.remove(served); served.geometry.dispose(); served = null; }
        if (!mk) return;
        served = new T.Mesh(o.fuse(mk), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); served.castShadow = true;
        served.position.set(TX - 0.36, lv > 1 ? ty + 0.02 : 0.775, TZ + 0.31); if (lv < 2) served.position.set(SX + 0.2, 0.775, SZ); scene.add(served);
      },
      update(dt) {
        t += dt; talk -= dt;
        if (pray > 0 && (pray -= dt) <= 0) { pray = 0; const f = prayDone; prayDone = null; if (f) f(); }
        for (const p of people) {
          if (!p.rc) continue;
          const L = p.st.look; p.st.talk = p === host && talk > 0;
          let ry = p.ry;
          if (p.learner) { L.x = p.h.position.x + Math.sin(p.ry) * 1.2; L.y = 0.95 + Math.sin(t * 0.4 + p.ry) * 0.08; L.z = p.h.position.z; }
          else if (pray > 0) { ry = Math.PI; L.x = p.h.position.x; L.y = 1.35; L.z = -4; }
          else { L.x = cam.position.x; L.y = 1.6; L.z = cam.position.z; if (p === host && at !== 'home') ry = Math.atan2(cam.position.x - p.h.position.x, cam.position.z - p.h.position.z); }
          let d = ry - p.h.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.h.rotation.y += d * (1 - Math.exp(-5 * dt));
          p.h.rotation.x = pray > 0 && !p.learner ? Math.sin(t * 3.4 + p.h.position.x) * 0.035 : 0;
          p.rc.update(dt, p.st);
          if (!p.on && p.rc.ready()) { p.on = true; p.h.position.y = p.y; }
          // המארח לא עומד בדרך כשמסתכלים על פינה אחרת
          if (p === host && p.on) p.h.position.y = at === 'table' || at === 'stand' || (at === 'kitchen' && cam.aspect < 1) ? -6 : 0;
        }
        open01 += (openTo - open01) * (1 - Math.exp(-2.6 * dt)); curtain(open01);
        flame.scale.setScalar(1 + Math.sin(t * 7) * 0.06 + Math.sin(t * 11.3) * 0.05); fl.forEach((f, i) => { f.scale.set(1, 2 + Math.sin(t * 9 + i * 2) * 0.25, 1); });
        const asp = window.innerWidth / window.innerHeight;
        if (Math.abs(cam.aspect - asp) > 1e-3 || !cam.userData.ok) { cam.userData.ok = 1; cam.aspect = asp; cam.fov = asp < 1 ? 74 : 54; cam.updateProjectionMatrix(); }
        const k = 1 - Math.exp(-3 * dt); cp.lerp(tp, k); ct.lerp(tt, k);
        cam.position.set(cp.x + Math.sin(t * 0.5) * 0.015, cp.y + Math.sin(t * 0.7) * 0.008, cp.z);
        shotK += ((shot ? 1 : 0) - shotK) * k;
        if (shot) { sp.lerp(v3.set(GP[0] + shot[0][0], shot[0][1], GP[1] + shot[0][2]), sp.y ? k : 1); sl.lerp(v3.set(GP[0] + shot[1][0], shot[1][1], GP[1] + shot[1][2]), sl.y ? k : 1); }
        if (shotK > 0.002 && sp.y) cam.position.lerp(sp, shotK);
        cam.lookAt(shotK > 0.002 && sl.y ? v3.copy(ct).lerp(sl, shotK) : ct);
        cam.updateMatrixWorld();
      },
      dispose() { for (const p of people) if (p.rc) p.rc.dispose(); scene.traverse((m) => { if (m.isMesh && !people.some((p) => p.rc && p.rc.group === m.parent)) m.geometry && m.geometry.dispose(); }); if (key.shadow.dispose) key.shadow.dispose(); },
    };
  }

  // ================= מה עושים בפנים =================
  const PACK = {
    hod: [['משפחה של חמישה. כמה ארוחות באריזה?', 'חמש', 'אחת', 'עשרים'], ['מה שמים ליד האורז והעוף?', 'סלט וחלה', 'כפפות', 'צמיג'], ['הארוחה צריכה להגיע חמה. במה שולחים?', 'בתיק שומר חום', 'במקרר', 'בדואר'], ['מה כותבים על האריזה?', 'בתיאבון, באהבה', 'לא לפתוח', 'סחורה']],
    pt: [['כמה חלות שמים בחבילה לשבת?', 'שתיים', 'אף אחת', 'שלושים'], ['מה עוד צריך לקידוש?', 'מיץ ענבים', 'קפה שחור', 'מרק'], ['מתי מדליקים את הנרות שבחבילה?', 'לפני השקיעה', 'בצהרי שבת', 'ביום ראשון'], ['סבתא גרה בקומה רביעית בלי מעלית. מה עושים?', 'עולים אליה', 'משאירים למטה', 'מוותרים']],
    rh: [['תינוק חדש! מה שמים קודם בחבילה?', 'ארוחה חמה לאימא', 'כדור פלדה', 'ספר טלפונים'], ['מה הכי רך ונעים לתינוק?', 'שמיכה', 'לבנה', 'מגבת נייר'], ['דופקים בדלת בשקט או חזק?', 'בשקט, אולי ישנים', 'חזק מאוד', 'עם תוף'], ['מה כותבים בכרטיס?', 'מזל טוב!', 'דחוף', 'חשבונית']],
  };
  const KIDS = [['מה מברכים על תפוח?', 'העץ', 'האדמה', 'המוציא'], ['כמה חומשים יש בתורה?', 'חמישה', 'שלושה', 'עשרה'], ['מה אומרים כשמישהו נותן לנו משהו?', 'תודה', 'עוד', 'כלום'], ['מי בנה תיבה גדולה?', 'נח', 'משה', 'דוד'], ['באיזה חג יושבים בסוכה?', 'סוכות', 'פורים', 'שבועות'], ['כמה ימים יש בשבוע יחד עם שבת?', 'שבעה', 'שישה', 'שמונה']];
  // c: say, menu, home, joy, once, work, tef, tefToday, coin, buy, read, room, api, S, close
  function menu(c, t) {
    const { api, room: R } = c, id = api.city, I = INFO[id], S = c.S(), lv = R.lv, L = [], here = (v, f) => () => { R.look(v); f(); };
    R.look('home'); R.ark(false); R.serve(null);
    const back = ['↩ חזרה לאמצע החדר', () => menu(c, 'מה עוד נעשה?'), { dim: true }];
    if (id === 'hod') { const up = api.canUp && api.canUp(); L.push([up ? '🏗️ לשדרג את הבית!' : '🏗️ תוכניות הבית', () => { c.close(); api.panel(); }, { on: up, dim: !up }]); }
    const h = S.time || 9, pr = h >= 4 && h < 12 ? 'שחרית' : h >= 12 && h < 18.5 ? 'מנחה' : 'ערבית', pk = (S.day || 0) + pr, done = (S.prayed || {})[id] === pk;
    L.push(['🕍 ארון הקודש', here('ark', () => {
      const ark = (q) => c.menu([done || (S.prayed || {})[id] === pk ? ['✓ התפללת ' + pr, () => c.say('התפללנו ' + pr + ' יחד. התפילה הבאה עוד מעט.'), { dim: true }] : ['🙏 להתפלל ' + pr, () => {
        R.look('home'); R.ark(false); c.menu([]); c.say('מתפללים ' + pr + '…');
        R.pray(() => { (S.prayed || (S.prayed = {}))[id] = pk; c.joy(3); api.toast('🙏 ' + pr + ' במניין · +3 שמחה', 'gold'); api.save(); menu(c, 'יישר כוח! שהתפילות יתקבלו.'); });
      }], q ? ['לסגור את הפרוכת', () => { R.ark(false); ark(false); c.say('ספרי התורה נחים עד הקריאה הבאה.'); }] : ['📜 לפתוח את הארון', () => { R.ark(true); ark(true); if (c.once('ark')) c.joy(1); c.say(lv > 1 ? 'עומדים לכבוד התורה. ספרי התורה כתובים ביד, אות אחר אות.' : 'עומדים לכבוד התורה. בינתיים יש לנו ספר תורה אחד, כתוב ביד.'); }], back]);
      ark(false); c.say('ארון הקודש, ומעליו נר התמיד שלא כבה.');
    })]);
    L.push(['📚 ספרייה', here('books', () => { const m = () => c.menu([['📖 לפתוח ספר', c.read], back]); m(); const n = (S.house && S.house[id] && S.house[id].book) || 0; c.say(n ? 'הספרים שהבאת כבר על השולחן, ולומדים בהם. תודה!' : 'כל ספר כאן פתוח לכולם. קח ושב.'); })]);
    if (lv > 1) {
      L.push(['🍷 שולחן שבת', here('table', () => { const m = () => c.menu([['🍰 לטעום עוגה', () => c.buy(['עוגת שבת', 'hcake', 'mz'])], back]); m(); c.say('ביום שישי השולחן הזה מלא. תמיד יש מקום לעוד אחד.'); })]);
      L.push([I.kit, here('kitchen', () => { c.say(I.kitHi); c.menu([[I.kit, () => c.work({ id: 'pack', joy: 1, q: PACK[id], end: 'הכול ארוז ויוצא לדרך. תזכה למצוות!' })], back]); })]);
      L.push(['🧸 פינת הילדים', here('kids', () => { c.say('כאן נפגשים הילדים אחרי הצהריים.'); c.menu([['🎈 חידון עם הילדים', () => c.work({ id: 'kids', joy: 1, q: KIDS, end: 'הילדים מוחאים כפיים!' })], back]); })]);
    }
    L.push(c.tefToday() ? ['✓ ' + R.who + ' הניח תפילין היום', () => c.say(R.who + ' כבר הניח היום. מחר יבוא עוד מישהו.'), { dim: true }] : ['✡️ תפילין עם ' + R.who, here('stand', c.tef)]);
    L.push(['🪙 צדקה · 5 ₪', c.coin]);
    c.menu(L);
    c.say(t || 'ברוך הבא ל' + I.name + '! אני השליח. תרגיש בבית.');
  }
  G.CHABAD = { INFO, front, eaves, room, menu };
})();
