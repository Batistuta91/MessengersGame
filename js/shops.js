// חזיתות חנויות וריהוט רחוב: אטלס חזיתות ברזולוציה גבוהה, פנים חנות עם עומק, שלטים בעברית, דוכנים על המדרכה,
// תחנות אוטובוס, שלטי רחוב עם השמות האמיתיים, מכסי ביוב, עמודונים, אופניים וציוד על הגגות.
// הכול מצויר בקוד. js/city.js משתמש ב־G.SHOPFX אם הקובץ נטען; בלעדיו נשארות החזיתות הישנות.
(function () {
  'use strict';
  const G = window.G, T = THREE, ST = G.STREET;
  if (!ST || !ST.hook) return;
  const low = ST.low;
  const pickR = (r, a) => a[(r() * a.length) | 0];

  // ================= עזרי ציור (יחידות: מטרים) =================
  const FONT = 'Arial, "Segoe UI", "DejaVu Sans", sans-serif';
  // גודל גופן קטן מפיקסל אחד לא אמין בקנבס — כותבים פי 100 ומקטינים. maxW: רוחב מרבי (מוקטן אם צריך)
  function txt(g, s, x, y, size, col, maxW, o) {
    o = o || {};
    g.save();
    g.translate(x, y);
    g.scale(size / 100, size / 100);
    g.font = (o.w || 'bold') + ' 100px ' + FONT;
    g.textAlign = o.al || 'center';
    g.textBaseline = 'middle';
    g.direction = o.ltr ? 'ltr' : 'rtl';
    const w = g.measureText(s).width, k = maxW ? Math.min(1, (maxW * 100) / size / w) : 1;
    g.scale(k, k);
    if (o.sh) {
      g.fillStyle = o.sh;
      g.fillText(s, 5, 7);
    }
    if (o.st) {
      g.strokeStyle = o.st;
      g.lineWidth = 10;
      g.lineJoin = 'round';
      g.strokeText(s, 0, 0);
    }
    g.fillStyle = col;
    g.fillText(s, 0, 0);
    g.restore();
  }
  const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const disc = (g, x, y, r, c, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry || r, 0, 0, 7); g.fill(); };
  const poly = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.fill(); };
  const line = (g, pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
  const vgrad = (g, y0, y1, a, b) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  function rrect(g, x, y, w, h, r, c) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
    if (c) { g.fillStyle = c; g.fill(); }
  }
  // תא באטלס: גזירה, הזזה וקנה מידה למטרים
  function cell(g, px, py, pw, ph, wm, hm, fn) {
    g.save();
    g.beginPath();
    g.rect(px, py, pw, ph);
    g.clip();
    g.translate(px, py);
    g.scale(pw / wm, ph / hm);
    fn(g, wm, hm);
    g.restore();
  }

  // ================= סוגי החנויות =================
  // הסדר זהה ל־SHOPS ב־js/city.js. c: צבע ראשי, d: מסגרת, f: צבע הטקסט בשלט, names: שלטים, sub: שורה קטנה
  const K = [
    { n: 'פיצה', c: '#b3271e', d: '#3b2a26', f: '#fff6e0', names: ['פיצה הטאבון', 'פיצה משולש', 'פיצה השכונה'], sub: 'מהתנור · משלוחים · כשר', win: ['משולש ב־12', 'מגש משפחתי 55', 'בצק טרי כל יום'], hot: 'פיצה חמה' },
    { n: 'פלאפל', c: '#d9731a', d: '#4a3a2a', f: '#fffbe8', names: ['פלאפל הזהב', 'פלאפל הכיכר', 'פלאפל של סבא'], sub: 'חם · טרי · כשר', win: ['מנה בפיתה 20', 'חצי מנה 12', 'סלטים חופשי'], hot: 'פלאפל חם' },
    { n: 'מכולת', c: '#1f8a4c', d: '#2f3a34', f: '#ffffff', names: ['מכולת השכונה', 'מינימרקט הפינה', 'מכולת ברכה'], sub: 'לחם · חלב · ביצים · הקפה', win: ['לחם אחיד 7', 'חלב טרי 6', 'מבצע! 2 ב־10'], hot: 'מבצעי השבוע' },
    { n: 'קפה', c: '#5a3520', d: '#2b211c', f: '#f7e3bf', names: ['קפה הבוקר', 'קפה השדרה', 'קפה ועוגה'], sub: 'מאפים · כריכים · קפה טרי', win: ['קפה ומאפה 18', 'ארוחת בוקר', 'עוגות הבית'], hot: 'קפה ומאפה' },
    { n: 'ספרים', c: '#26384c', d: '#5b4128', f: '#f3e6c8', names: ['ספרי המרכז', 'חנות הספרים', 'ספרים וסיפורים'], sub: 'ילדים · עיון · ספרי קודש', win: ['ספר שני ב־50%', 'שעת סיפור', 'ספרי קודש'], hot: 'ספר שני בחצי מחיר' },
    { n: 'פרחים', c: '#7a3a94', d: '#46604a', f: '#ffffff', names: ['פרחי השדה', 'פרחים לשבת', 'זר ועוד פרח'], sub: 'זרים · עציצים · משלוחים', win: ['זר לשבת 35', 'עציצים', 'זרים לאירועים'], hot: 'זר לשבת' },
    { n: 'מספרה', c: '#1f6ea8', d: '#30343a', f: '#ffffff', names: ['מספרת הכיכר', 'מספרה לגברים', 'מספרת השכונה'], sub: 'גברים · ילדים · בלי תור', win: ['תספורת 50', 'ילדים 40', 'בלי תור'], hot: 'תספורת בלי תור' },
    { n: 'בורקס', c: '#c25412', d: '#50341f', f: '#fff3d6', names: ['בורקס חם', 'הבורקס של סבתא', 'מאפיית הבוקר'], sub: 'גבינה · תפוחי אדמה · תרד', win: ['בורקס וביצה 16', 'חם מהתנור', 'מגש לאירוח'], hot: 'חם מהתנור' },
    { n: 'יודאיקה', c: '#1b3a8a', d: '#4b3b22', f: '#ffe08a', names: ['יודאיקה ומתנות', 'אור יודאיקה', 'תשמישי קדושה'], sub: 'תפילין · מזוזות · טליתות', win: ['בדיקת מזוזות', 'נרות שבת', 'גביעי קידוש'], hot: 'בדיקת תפילין ומזוזות' },
    { n: 'ירקות', c: '#33802f', d: '#4e3c28', f: '#ffffff', names: ['ירקות השוק', 'פירות וירקות', 'ירקות טריים'], sub: 'ישר מהשדה · כל יום', win: ['עגבניות 4.90', 'מלפפון 3.90', 'אבטיח על הסכין'], hot: 'הכול טרי' },
    { n: 'אופטיקה', c: '#128672', d: '#3a4146', f: '#ffffff', names: ['אופטיקה במבט', 'משקפי המרכז', 'אופטיקה ברורה'], sub: 'בדיקת ראייה · משקפי שמש', win: ['בדיקת ראייה', 'זוג שני מתנה', 'משקפי שמש'], hot: 'בדיקת ראייה' },
    { n: 'שווארמה', c: '#93431f', d: '#33261f', f: '#ffe9b8', names: ['שווארמה השדרה', 'שווארמה הלהבה', 'שווארמה בפיתה'], sub: 'על האש · לאפה · כשר', win: ['פיתה 38', 'לאפה 45', 'צלחת 55'], hot: 'שווארמה בלאפה' },
    // חנות כללית: חזית בלי שם של סוג, לשלטים של דרך רמתיים שאין להם סוג משלהם. בלי כניסה פנימה
    { n: '', c: '#46525c', d: '#2f3438', f: '#ffffff', names: ['', '', ''], sub: '', win: ['מבחר גדול', 'שירות אישי', 'מחירי השכונה'], hot: 'ברוכים הבאים' },
  ];
  const GOODS = ['#d8412f', '#f0b429', '#2f8f4e', '#2f6fb5', '#f2efe6', '#e4752b', '#7b3f98', '#c9d64a', '#1f9aa0', '#b98b56'];

  // סמל לכל סוג חנות, בתיבה של 1×1 סביב המרכז
  function icon(g, k, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    switch (k) {
      case 0:
        poly(g, [[-0.42, -0.3], [0.42, -0.3], [0, 0.48]], '#f6c04c');
        g.strokeStyle = '#b9722d'; g.lineWidth = 0.13; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-0.4, -0.33); g.quadraticCurveTo(0, -0.48, 0.4, -0.33); g.stroke();
        for (const [a, b] of [[-0.17, -0.12], [0.15, -0.1], [0, 0.14]]) disc(g, a, b, 0.09, '#c0321f');
        break;
      case 1:
        g.fillStyle = '#e8c98c'; g.beginPath(); g.arc(0, 0.02, 0.42, 0, Math.PI); g.fill();
        for (const [a, b] of [[-0.26, -0.06], [0, -0.14], [0.26, -0.06]]) disc(g, a, b, 0.16, '#8a5326');
        disc(g, -0.13, 0, 0.08, '#4aa04a'); disc(g, 0.13, 0.0, 0.08, '#d8412f');
        break;
      case 2:
        poly(g, [[-0.4, -0.05], [0.4, -0.05], [0.3, 0.42], [-0.3, 0.42]], '#e2b45c');
        line(g, [[-0.28, -0.05], [-0.12, -0.4], [0.12, -0.4], [0.28, -0.05]], '#e2b45c', 0.07);
        for (let i = -2; i < 3; i++) line(g, [[i * 0.13, 0.03], [i * 0.11, 0.34]], '#a87a2c', 0.03);
        break;
      case 3:
        rrect(g, -0.34, -0.12, 0.54, 0.46, 0.1, '#fff');
        g.strokeStyle = '#fff'; g.lineWidth = 0.07; g.beginPath(); g.arc(0.22, 0.08, 0.13, -1.4, 1.4); g.stroke();
        disc(g, -0.07, -0.1, 0.23, '#7a4a28', 0.045);
        for (const a of [-0.18, 0, 0.14]) line(g, [[a, -0.22], [a + 0.05, -0.3], [a, -0.42]], '#fff', 0.035);
        break;
      case 4:
        poly(g, [[0, -0.22], [0.44, -0.32], [0.44, 0.24], [0, 0.34]], '#fff');
        poly(g, [[0, -0.22], [-0.44, -0.32], [-0.44, 0.24], [0, 0.34]], '#e6dcc6');
        for (let i = 0; i < 4; i++) { line(g, [[0.08, -0.13 + i * 0.1], [0.36, -0.19 + i * 0.1]], '#8b98a5', 0.022); line(g, [[-0.08, -0.13 + i * 0.1], [-0.36, -0.19 + i * 0.1]], '#8b98a5', 0.022); }
        break;
      case 5:
        line(g, [[0, 0.05], [0.02, 0.47]], '#58a04a', 0.05);
        disc(g, 0.13, 0.32, 0.12, '#58a04a', 0.05);
        for (let i = 0; i < 6; i++) disc(g, Math.cos(i * 1.047) * 0.2, -0.12 + Math.sin(i * 1.047) * 0.2, 0.14, i % 2 ? '#ff8fc0' : '#ffb3d4');
        disc(g, 0, -0.12, 0.11, '#ffd23f');
        break;
      case 6:
        line(g, [[-0.22, -0.42], [0.16, 0.2]], '#f0f3f6', 0.08);
        line(g, [[0.22, -0.42], [-0.16, 0.2]], '#d5dbe0', 0.08);
        g.strokeStyle = '#ff6b57'; g.lineWidth = 0.07;
        for (const a of [-0.23, 0.23]) { g.beginPath(); g.arc(a, 0.31, 0.12, 0, 7); g.stroke(); }
        break;
      case 7:
        poly(g, [[-0.45, 0.28], [0.45, 0.28], [0, -0.4]], '#e0a040');
        poly(g, [[-0.28, 0.2], [0.28, 0.2], [0, -0.22]], '#f1c063');
        for (const [a, b] of [[-0.1, 0.1], [0.1, 0.12], [0, -0.06], [0.2, 0.17], [-0.2, 0.18]]) disc(g, a, b, 0.03, '#fff5d8');
        break;
      case 8:
        poly(g, [[-0.24, -0.36], [0.24, -0.36], [0.15, 0.05], [-0.15, 0.05]], '#ffd86b');
        box(g, -0.035, 0.03, 0.07, 0.28, '#e2b23a');
        disc(g, 0, 0.36, 0.22, '#ffd86b', 0.07);
        disc(g, 0, -0.36, 0.24, '#7a1f38', 0.05);
        break;
      case 9:
        disc(g, -0.12, 0.08, 0.28, '#e0402c');
        poly(g, [[-0.12, -0.16], [-0.28, -0.28], [-0.12, -0.24], [0.02, -0.3], [-0.06, -0.14]], '#58b04a');
        poly(g, [[0.12, -0.1], [0.36, -0.02], [0.2, 0.46]], '#f28a2a');
        for (const a of [-0.36, -0.2, -0.05]) line(g, [[0.25, -0.06], [0.25 + a * 0.5 + 0.12, -0.4]], '#58b04a', 0.05);
        break;
      case 10:
        g.strokeStyle = '#fff'; g.lineWidth = 0.07;
        for (const a of [-0.24, 0.24]) { g.beginPath(); g.arc(a, 0.02, 0.18, 0, 7); g.fillStyle = 'rgba(170,220,240,.55)'; g.fill(); g.stroke(); }
        line(g, [[-0.07, -0.02], [0, -0.06], [0.07, -0.02]], '#fff', 0.06);
        line(g, [[-0.42, -0.02], [-0.47, -0.12]], '#fff', 0.06); line(g, [[0.42, -0.02], [0.47, -0.12]], '#fff', 0.06);
        break;
      default:
        line(g, [[0, -0.48], [0, 0.48]], '#dfe3e6', 0.05);
        poly(g, [[-0.3, -0.34], [0.3, -0.34], [0.16, 0.34], [-0.16, 0.34]], '#b5652b');
        for (let i = 0; i < 6; i++) line(g, [[-0.26 + i * 0.022, -0.26 + i * 0.1], [0.26 - i * 0.022, -0.22 + i * 0.1]], i % 2 ? '#7d3f18' : '#d98a45', 0.035);
    }
    g.restore();
  }

  // ---------- סחורה ----------
  function packs(g, r, x0, x1, y, hMax, cols) {
    for (let x = x0; x < x1 - 0.05; ) {
      const w = 0.07 + r() * 0.12, h = hMax * (0.55 + r() * 0.45), c = pickR(r, cols || GOODS), n = 1 + ((r() * 3) | 0);
      for (let i = 0; i < n && x < x1 - w; i++, x += w + 0.008) {
        box(g, x, y - h, w, h, c);
        box(g, x, y - h * 0.68, w, h * 0.32, r() < 0.5 ? '#fbf7ea' : G.shade(c, -0.35));
        box(g, x + w * 0.82, y - h, w * 0.18, h, 'rgba(0,0,0,.2)');
      }
      x += 0.015;
    }
  }
  function bottles(g, r, x0, x1, y, h, cols) {
    for (let x = x0 + 0.04; x < x1 - 0.03; x += 0.085) {
      const c = cols[((x * 3.1) | 0) % cols.length];
      box(g, x - 0.03, y - h * 0.68, 0.06, h * 0.68, c);
      box(g, x - 0.012, y - h, 0.024, h * 0.4, c);
      box(g, x - 0.014, y - h, 0.028, h * 0.09, '#f5f5f0');
      box(g, x - 0.03, y - h * 0.48, 0.06, h * 0.22, '#f7f2e2');
      box(g, x - 0.024, y - h * 0.66, 0.012, h * 0.6, 'rgba(255,255,255,.4)');
    }
  }
  function books(g, r, x0, x1, y, h) {
    for (let x = x0; x < x1 - 0.03; ) {
      const w = 0.03 + r() * 0.04, k = h * (0.7 + r() * 0.3), c = pickR(r, ['#7a2230', '#27496b', '#2f5a3c', '#c8a04a', '#e9e1cc', '#46315c', '#a8522a', '#1e2a38', '#8a9a5b', '#b8433a']);
      box(g, x, y - k, w, k, c);
      box(g, x + w * 0.15, y - k * 0.82, w * 0.7, 0.014, '#e8cf86');
      box(g, x + w * 0.15, y - k * 0.3, w * 0.7, 0.014, '#e8cf86');
      box(g, x + w * 0.85, y - k, w * 0.15, k, 'rgba(0,0,0,.3)');
      x += w + 0.003;
    }
  }
  function heap(g, r, x, y, w, h, c, d) {
    d = d || 0.05;
    const rows = Math.max(1, Math.round(h / (d * 1.2)));
    for (let j = 0; j < rows; j++) {
      const in2 = (j / rows) * w * 0.28;
      for (let a = x + d + in2; a < x + w - d * 0.6 - in2; a += d * 1.75) {
        const yy = y - d - j * d * 1.25, xx = a + (r() - 0.5) * d * 0.5;
        disc(g, xx, yy, d, G.shade(c, (r() - 0.7) * 0.35));
        disc(g, xx - d * 0.3, yy - d * 0.35, d * 0.3, 'rgba(255,255,255,.4)');
      }
    }
  }
  function flowersIn(g, r, x, y, w, h, c, pot) {
    poly(g, [[x + w * 0.12, y - h * 0.38], [x + w * 0.88, y - h * 0.38], [x + w * 0.76, y], [x + w * 0.24, y]], pot || '#5f7f8c');
    for (let i = 0; i < 16; i++) {
      const a = x + w * r(), b = y - h * (0.42 + r() * 0.52);
      line(g, [[x + w / 2, y - h * 0.36], [a, b]], '#3c7a35', 0.014);
    }
    for (let i = 0; i < 26; i++) {
      const a = x + w * r(), b = y - h * (0.46 + r() * 0.52), q = 0.028 + r() * 0.022;
      if (r() < 0.25) disc(g, a, b, q, '#4d8f3c', q * 0.6);
      else { disc(g, a, b, q, G.shade(c, (r() - 0.6) * 0.5)); disc(g, a, b, q * 0.35, '#ffe27a'); }
    }
  }
  const pastry = (g, r, x, y, w, c) => { for (let a = x; a < x + w - 0.08; a += 0.115) { poly(g, [[a, y], [a + 0.12, y], [a + 0.06, y - 0.085]], G.shade(c, (r() - 0.6) * 0.3)); line(g, [[a + 0.03, y - 0.02], [a + 0.06, y - 0.06]], 'rgba(255,240,200,.6)', 0.01); } };
  const pizzaPie = (g, x, y, q) => { disc(g, x, y, q, '#c98b45', q * 0.36); disc(g, x, y - 0.008, q * 0.86, '#f3b941', q * 0.29); for (let i = 0; i < 6; i++) disc(g, x + Math.cos(i * 1.1) * q * 0.55, y - 0.008 + Math.sin(i * 1.1) * q * 0.17, q * 0.12, i % 2 ? '#c0321f' : '#3f7d34', q * 0.05); };
  function spectacles(g, x, y, s, c) {
    g.strokeStyle = c; g.lineWidth = s * 0.13; g.fillStyle = 'rgba(120,170,190,.45)';
    for (const a of [-0.5, 0.5]) { g.beginPath(); g.ellipse(x + a * s, y, s * 0.36, s * 0.28, 0, 0, 7); g.fill(); g.stroke(); }
    line(g, [[x - s * 0.14, y - s * 0.06], [x + s * 0.14, y - s * 0.06]], c, s * 0.12);
  }
  function kiddush(g, x, y, h, c) {
    poly(g, [[x - h * 0.24, y - h], [x + h * 0.24, y - h], [x + h * 0.13, y - h * 0.45], [x - h * 0.13, y - h * 0.45]], c);
    box(g, x - h * 0.04, y - h * 0.5, h * 0.08, h * 0.42, c);
    box(g, x - h * 0.2, y - h * 0.1, h * 0.4, h * 0.1, c);
    box(g, x - h * 0.17, y - h * 0.94, h * 0.07, h * 0.4, 'rgba(255,255,255,.6)');
  }
  function candles(g, x, y, h, c) {
    for (const a of [-1, 1]) { const q = x + a * h * 0.22; box(g, q - h * 0.05, y - h * 0.55, h * 0.1, h * 0.55, c); box(g, q - h * 0.13, y - h * 0.08, h * 0.26, h * 0.08, c); box(g, q - h * 0.035, y - h * 0.88, h * 0.07, h * 0.34, '#fffbe8'); disc(g, q, y - h * 0.94, h * 0.035, '#ffb52e', h * 0.07); }
  }
  function menorah(g, x, y, h, c) {
    g.strokeStyle = c; g.lineWidth = h * 0.055;
    for (const q of [0.16, 0.32, 0.48, 0.64]) { g.beginPath(); g.arc(x, y - h * 0.75, h * q * 0.72, 0, Math.PI); g.stroke(); }
    box(g, x - h * 0.03, y - h * 0.9, h * 0.06, h * 0.85, c); box(g, x - h * 0.2, y - h * 0.08, h * 0.4, h * 0.08, c);
  }
  const shelf = (g, x, y, w, c) => { box(g, x, y, w, 0.035, c || '#c9b48c'); box(g, x, y + 0.035, w, 0.03, 'rgba(0,0,0,.28)'); };
  function menuBoard(g, x, y, w, h, title, rows, bg) {
    box(g, x - 0.02, y - 0.02, w + 0.04, h + 0.04, '#8a6a44');
    box(g, x, y, w, h, bg || '#22282a');
    txt(g, title, x + w / 2, y + h * 0.17, h * 0.19, '#ffe08a', w * 0.9);
    rows.forEach((s, i) => txt(g, s, x + w / 2, y + h * (0.4 + i * 0.2), h * 0.13, '#f2efe6', w * 0.88));
  }
  function counter(g, y, c, top) {
    box(g, 0, y, 4.4, 2.6 - y, c);
    for (let x = 0.1; x < 4.4; x += 0.55) { box(g, x, y + 0.12, 0.45, 2.6 - y - 0.24, 'rgba(255,255,255,.08)'); box(g, x, y + 0.12, 0.45, 0.012, 'rgba(0,0,0,.3)'); }
    box(g, 0, y - 0.05, 4.4, 0.06, top);
  }
  function tiles(g, y0, y1, a, b, q) {
    for (let y = y0, j = 0; y < y1; y += q, j++) for (let x = 0, i = 0; x < 4.4; x += q, i++) box(g, x + 0.006, y + 0.006, q - 0.012, q - 0.012, (i + j) % 2 ? a : b);
  }
  function pendant(g, x, y) {
    line(g, [[x, 0], [x, y]], '#1c1c1c', 0.015);
    poly(g, [[x - 0.05, y], [x + 0.05, y], [x + 0.16, y + 0.14], [x - 0.16, y + 0.14]], '#2b2b2b');
    disc(g, x, y + 0.14, 0.1, '#fff0b8', 0.04);
    const q = g.createRadialGradient(x, y + 0.2, 0, x, y + 0.2, 0.55);
    q.addColorStop(0, 'rgba(255,225,150,.45)'); q.addColorStop(1, 'rgba(255,225,150,0)');
    g.fillStyle = q; g.fillRect(x - 0.6, y - 0.1, 1.2, 0.9);
  }
  function clerk(g, x, y, shirt, apron) {
    // המוכר: ראש, כיפה, גוף וסינר
    rrect(g, x - 0.23, y - 0.62, 0.46, 0.75, 0.12, shirt);
    box(g, x - 0.15, y - 0.42, 0.3, 0.5, apron);
    box(g, x - 0.05, y - 0.72, 0.1, 0.12, '#c99872');
    disc(g, x, y - 0.83, 0.12, '#d9a981', 0.145);
    g.fillStyle = '#2d221b'; g.beginPath(); g.ellipse(x, y - 0.88, 0.125, 0.11, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#20293c'; g.beginPath(); g.ellipse(x, y - 0.95, 0.085, 0.045, 0, Math.PI, 0); g.fill();
  }

  // ---------- פנים החנות (הקיר האחורי, 4.4×2.6 מטר) ----------
  const ROOMS = [
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#e9d3b0'); tiles(g, 1.0, 1.7, '#c9402f', '#f0e3cc', 0.17);
      rrect(g, 2.75, 0.5, 1.4, 1.25, 0.5, '#8c4a33');
      for (let y = 0.6; y < 1.7; y += 0.12) for (let x = 2.8 + ((y * 8) | 0) % 2 * 0.1; x < 4.05; x += 0.24) box(g, x, y, 0.21, 0.09, G.shade('#a85a3c', (r() - 0.6) * 0.3));
      g.fillStyle = '#1d0f08'; g.beginPath(); g.arc(3.45, 1.42, 0.38, Math.PI, 0); g.fill(); box(g, 3.07, 1.4, 0.76, 0.12, '#1d0f08');
      for (let i = 0; i < 9; i++) poly(g, [[3.15 + i * 0.07, 1.5], [3.23 + i * 0.07, 1.5], [3.19 + i * 0.07, 1.36 - r() * 0.18]], i % 2 ? '#ffb52e' : '#ff7a1f');
      menuBoard(g, 0.2, 0.3, 1.5, 0.7, 'תפריט', ['משולש 12 · מגש 55', 'תוספות 5']); clerk(g, 2.15, 1.72, '#f5f2ea', '#b3271e');
      counter(g, 1.75, '#7d2a20', '#e6ded0'); for (let i = 0; i < 5; i++) pizzaPie(g, 0.45 + i * 0.85, 1.7, 0.3);
    },
    (g, r) => {
      tiles(g, 0, 1.8, '#f2ead8', '#e3d6ba', 0.2); menuBoard(g, 0.25, 0.25, 1.6, 0.75, 'פלאפל', ['מנה 20 · חצי 12', 'צ׳יפס 10']); menuBoard(g, 2.6, 0.25, 1.5, 0.75, 'שתייה', ['פחית 7', 'לימונדה 9'], '#2b3a2a');
      clerk(g, 2.2, 1.72, '#e9e6dc', '#d9731a'); counter(g, 1.75, '#c4b9a6', '#dfe3e6');
      ['#d8412f', '#4aa04a', '#e8e2c8', '#7b3f98', '#f0b429', '#8a5326', '#8a5326'].forEach((c, i) => { box(g, 0.12 + i * 0.6, 1.5, 0.54, 0.2, '#aab2b8'); heap(g, r, 0.14 + i * 0.6, 1.62, 0.5, 0.1, c, 0.035); });
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#d9d4c6');
      for (let u = 0; u < 3; u++) { const x = 0.06 + u * 1.05; box(g, x, 0.25, 0.98, 2.3, '#b9b3a4'); for (let i = 0; i < 5; i++) { packs(g, r, x + 0.03, x + 0.95, 0.68 + i * 0.44, 0.34); shelf(g, x, 0.68 + i * 0.44, 0.98, '#ece8de'); box(g, x + 0.1, 0.685 + i * 0.44, 0.2, 0.03, '#ffe14d'); box(g, x + 0.6, 0.685 + i * 0.44, 0.2, 0.03, '#ffe14d'); } }
      box(g, 3.24, 0.15, 1.12, 2.4, '#e8ecef'); box(g, 3.3, 0.42, 1.0, 2.05, '#d5f0fa'); txt(g, 'שתייה קרה', 3.8, 0.29, 0.17, '#1f6ea8', 1);
      for (let i = 0; i < 5; i++) { bottles(g, r, 3.32, 4.28, 0.82 + i * 0.4, 0.33, ['#c9302c', '#e8a21c', '#3f8f3a', '#eef4f7', '#6b3e1f']); box(g, 3.3, 0.82 + i * 0.4, 1.0, 0.02, '#9fb2bb'); } box(g, 3.79, 0.42, 0.03, 2.05, '#9fb2bb');
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#6d5140'); for (let x = 0; x < 4.4; x += 0.22) box(g, x, 0, 0.008, 2.6, 'rgba(0,0,0,.35)');
      menuBoard(g, 0.2, 0.35, 1.2, 0.9, 'קפה', ['הפוך 13', 'אספרסו 9', 'שוקו 14']); for (let i = 0; i < 2; i++) { shelf(g, 1.65, 0.85 + i * 0.42, 1.5, '#b98b56'); for (let x = 1.75; x < 3.1; x += 0.16) { rrect(g, x, 0.73 + i * 0.42, 0.11, 0.12, 0.03, i ? '#f5f1e8' : pickR(r, ['#d9e2dc', '#c25412', '#f5f1e8', '#2f6b6b'])); } }
      box(g, 3.35, 1.05, 0.85, 0.55, '#c8ced2'); box(g, 3.35, 1.05, 0.85, 0.12, '#8a2a20'); box(g, 3.42, 1.4, 0.7, 0.2, '#4a4f54'); disc(g, 3.6, 1.28, 0.05, '#2b2b2b'); disc(g, 3.95, 1.28, 0.05, '#2b2b2b');
      clerk(g, 2.45, 1.7, '#efe9dd', '#3b2a20'); counter(g, 1.68, '#4a3123', '#d9c7a8');
      for (let i = 0; i < 6; i++) { disc(g, 0.3 + i * 0.3, 1.58, 0.11, '#f5f1e8', 0.03); pastry(g, r, 0.2 + i * 0.3, 1.57, 0.2, '#d99a45'); } for (const x of [0.8, 2.2, 3.7]) pendant(g, x, 0.16);
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#5b4128');
      for (let u = 0; u < 4; u++) { const x = 0.05 + u * 1.09; box(g, x, 0.18, 1.03, 2.4, '#3f2c1a'); for (let i = 0; i < 6; i++) { books(g, r, x + 0.04, x + 0.99, 0.54 + i * 0.39, 0.32); shelf(g, x, 0.54 + i * 0.39, 1.03, '#9a7040'); } }
      ['ילדים', 'עיון', 'קודש', 'מתח'].forEach((s, i) => { box(g, 0.32 + i * 1.09, 0.05, 0.5, 0.15, '#f3e6c8'); txt(g, s, 0.57 + i * 1.09, 0.13, 0.12, '#3b2a1a', 0.45); });
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#dfe7d6'); for (let i = 0; i < 3; i++) box(g, 0, 1.0 + i * 0.55, 4.4, 0.05, '#8a6a44');
      const C = ['#e0453a', '#ffd23f', '#ff8fc0', '#ffffff', '#a15fd0', '#ff9a3c', '#6f8fe0'];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 8; i++) flowersIn(g, r, 0.05 + i * 0.54, 1.0 + j * 0.55, 0.5, 0.62 + (j === 2 ? 0.1 : 0), C[(i * 3 + j * 2) % 7], ['#5f7f8c', '#b5623c', '#e8e4da'][(i + j) % 3]);
      for (let i = 0; i < 12; i++) line(g, [[i * 0.38, 0], [i * 0.38 + 0.1, 0.2 + r() * 0.2]], '#4d8f3c', 0.05);
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#e8ecee'); tiles(g, 1.55, 2.6, '#2b2f34', '#f3f3f0', 0.22);
      for (let i = 0; i < 3; i++) { const x = 0.75 + i * 1.45; rrect(g, x - 0.42, 0.3, 0.84, 1.1, 0.08, '#fff6d8'); rrect(g, x - 0.35, 0.37, 0.7, 0.96, 0.05, '#9fbccb'); poly(g, [[x - 0.3, 1.3], [x + 0.05, 0.4], [x + 0.2, 0.4], [x - 0.12, 1.3]], 'rgba(255,255,255,.35)');
        box(g, x - 0.5, 1.45, 1.0, 0.07, '#5b4128'); bottles(g, r, x - 0.45, x + 0.45, 1.45, 0.17, ['#2f8fb0', '#e8a21c', '#d9e2dc', '#7b3f98']);
        rrect(g, x - 0.24, 1.4, 0.48, 0.55, 0.08, '#a3261e'); rrect(g, x - 0.3, 1.85, 0.6, 0.18, 0.05, '#c23a2e'); box(g, x - 0.04, 2.02, 0.08, 0.35, '#b9c0c5'); disc(g, x, 2.4, 0.25, '#9aa2a8', 0.05); }
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#ecdcb8'); for (let i = 0; i < 3; i++) { shelf(g, 0.15, 0.62 + i * 0.36, 2.6, '#a87a44'); pastry(g, r, 0.2, 0.62 + i * 0.36, 1.2, '#d99a45'); heap(g, r, 1.5, 0.62 + i * 0.36, 1.2, 0.1, ['#c98540', '#b46a2c', '#e0b060'][i], 0.055); }
      box(g, 3.0, 0.4, 1.2, 1.3, '#aab2b8'); for (let i = 0; i < 3; i++) { box(g, 3.08, 0.5 + i * 0.4, 1.04, 0.32, '#3a1c08'); box(g, 3.08, 0.5 + i * 0.4, 1.04, 0.05, '#ff9a3c'); pastry(g, r, 3.12, 0.8 + i * 0.4, 0.98, '#e6ac50'); }
      clerk(g, 2.85, 1.72, '#ffffff', '#c25412'); counter(g, 1.75, '#8a5a34', '#e8dcc4'); for (let i = 0; i < 4; i++) { box(g, 0.1 + i * 1.07, 1.62, 0.98, 0.08, '#c8ced2'); pastry(g, r, 0.12 + i * 1.07, 1.63, 0.94, ['#d99a45', '#c98540'][i % 2]); }
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#efe6d2'); for (let u = 0; u < 3; u++) { const x = 0.08 + u * 1.45; box(g, x, 0.2, 1.36, 2.35, '#6b4a2a'); box(g, x + 0.05, 0.25, 1.26, 2.2, '#f7efda'); for (let i = 0; i < 4; i++) shelf(g, x + 0.05, 0.75 + i * 0.52, 1.26, '#b98b56'); }
      for (let i = 0; i < 5; i++) { kiddush(g, 0.3 + i * 0.24, 0.75, 0.3, i % 2 ? '#c9ced2' : '#d8a93a'); candles(g, 1.75 + i * 0.25, 1.27, 0.34, '#c9ced2'); }
      menorah(g, 0.5, 1.27, 0.4, '#d8a93a'); menorah(g, 1.05, 1.27, 0.36, '#aeb5ba'); books(g, r, 1.65, 2.8, 0.75, 0.34); books(g, r, 0.18, 1.35, 1.79, 0.36); books(g, r, 1.65, 2.8, 1.79, 0.36);
      for (let i = 0; i < 5; i++) { const x = 3.12 + i * 0.24; box(g, x, 0.45, 0.17, 0.3, '#1b3a8a'); disc(g, x + 0.085, 0.6, 0.045, '#ffd86b'); box(g, x, 0.97, 0.19, 0.3, '#f7f7f4'); for (const q of [0.03, 0.06, 0.13, 0.16]) box(g, x + q, 0.97, 0.014, 0.3, '#26282c'); box(g, x + 0.02, 1.53, 0.09, 0.26, ['#8a5a34', '#c9ced2', '#2f6fb5'][i % 3]); }
      for (let u = 0; u < 3; u++) packs(g, r, 0.18 + u * 1.45, 1.36 + u * 1.45, 2.31, 0.3, ['#7a2230', '#1b3a8a', '#c8a04a', '#f3e6c8']);
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#cfe0c0'); const C = ['#e0402c', '#f28a2a', '#4aa04a', '#f0c22e', '#7b3f98', '#9ccc4e', '#b98b56', '#d8412f', '#2f7d3a'];
      txt(g, 'פירות וירקות', 2.2, 0.3, 0.3, '#2f6b2a', 3); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { const x = 0.05 + i * 0.87, y = 0.95 + j * 0.5; heap(g, r, x + 0.02, y - 0.1, 0.8, 0.17, C[(i * 2 + j * 3) % 9], 0.055); box(g, x, y - 0.12, 0.84, 0.2, '#b98b56'); box(g, x, y - 0.03, 0.84, 0.015, '#7a5a34'); box(g, x + 0.28, y - 0.2, 0.28, 0.15, '#fffbe0'); txt(g, (3 + ((r() * 9) | 0)) + '.90', x + 0.42, y - 0.12, 0.12, '#c0321f', 0.26, { ltr: 1 }); }
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#f3f6f6'); for (let u = 0; u < 3; u++) { const x = 0.12 + u * 1.43; box(g, x, 0.3, 1.3, 1.75, '#dfe9ea'); for (let i = 0; i < 6; i++) { box(g, x, 0.55 + i * 0.28, 1.3, 0.02, '#a9b8bc'); box(g, x, 0.57 + i * 0.28, 1.3, 0.05, 'rgba(255,250,215,.9)'); for (let q = 0; q < 5; q++) spectacles(g, x + 0.15 + q * 0.25, 0.48 + i * 0.28, 0.1, pickR(r, ['#1c1c1c', '#7a4a28', '#b8372f', '#2f6fb5', '#c8a04a'])); } }
      box(g, 0, 2.12, 4.4, 0.48, '#ffffff'); box(g, 0, 2.08, 4.4, 0.05, '#128672'); box(g, 1.7, 0.02, 1.0, 0.24, '#fff'); 'אבגדהוז'.split('').forEach((s, i) => txt(g, s, 1.8 + i * 0.13, 0.14, 0.13, '#222'));
    },
    (g, r) => {
      tiles(g, 0, 1.8, '#d8b48a', '#caa274', 0.22); menuBoard(g, 0.2, 0.25, 1.6, 0.8, 'שווארמה', ['פיתה 38 · לאפה 45', 'צלחת 55']);
      for (const x of [2.7, 3.55]) { box(g, x - 0.3, 0.55, 0.6, 1.15, '#3a3f44'); box(g, x - 0.25, 0.6, 0.5, 1.05, '#ff6a1f'); box(g, x - 0.25, 0.6, 0.5, 1.05, 'rgba(60,10,0,.35)'); poly(g, [[x - 0.23, 0.65], [x + 0.23, 0.65], [x + 0.12, 1.55], [x - 0.12, 1.55]], '#9c5426'); for (let i = 0; i < 9; i++) line(g, [[x - 0.2 + i * 0.011, 0.72 + i * 0.09], [x + 0.2 - i * 0.011, 0.75 + i * 0.09]], i % 2 ? '#6e3414' : '#d08a48', 0.03); }
      clerk(g, 1.95, 1.72, '#2b2b2b', '#93431f'); counter(g, 1.75, '#5a4a40', '#dfe3e6'); ['#d8412f', '#4aa04a', '#f0b429', '#7b3f98', '#e8e2c8'].forEach((c, i) => heap(g, r, 0.15 + i * 0.85, 1.7, 0.7, 0.1, c, 0.04));
    },
    // לובי של בניין מגורים: תיבות דואר, מדרגות ומעלית
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#e6dfd0'); box(g, 0, 1.5, 4.4, 1.1, '#cfc4ae'); box(g, 0, 1.48, 4.4, 0.03, '#a89a80');
      for (const o of [0, 2.2]) { box(g, o + 0.15, 0.95, 0.8, 0.6, '#8f979c'); for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) { box(g, o + 0.17 + x * 0.195, 0.97 + y * 0.19, 0.18, 0.17, '#c3cacd'); box(g, o + 0.2 + x * 0.195, 1.0 + y * 0.19, 0.12, 0.02, '#4a4f54'); }
        box(g, o + 1.15, 0.5, 0.9, 2.1, '#7d868c'); box(g, o + 1.21, 0.56, 0.38, 2.04, '#b5bdc2'); box(g, o + 1.61, 0.56, 0.38, 2.04, '#aab2b8'); disc(g, o + 1.6, 0.35, 0.18, '#fff6d0', 0.07); }
    },
    (g, r) => {
      box(g, 0, 0, 4.4, 2.6, '#d9d2c4'); for (const o of [0, 2.2]) { for (let i = 0; i < 9; i++) { box(g, o + 0.5 + i * 0.18, 2.45 - i * 0.18, 2.2 - 0.5 - i * 0.18, 0.18, i % 2 ? '#bdb4a2' : '#c9c1b0'); box(g, o + 0.5 + i * 0.18, 2.45 - i * 0.18, 2.2 - 0.5 - i * 0.18, 0.02, '#f2ece0'); } line(g, [[o + 0.5, 1.6], [o + 2.1, 0.0]], '#3a3f46', 0.05); for (let i = 0; i < 9; i++) line(g, [[o + 0.55 + i * 0.18, 2.4 - i * 0.18], [o + 0.55 + i * 0.18, 1.55 - i * 0.18]], '#3a3f46', 0.02); }
    },
  ];
  // ---------- תצוגה בחלון הראווה (רקע שקוף): מדף בגובה חצי מטר ----------
  const SY = 2.02; // גובה המשטח בתמונה (2.6 = רצפה)
  const DISP = [
    (g, r) => { for (let i = 0; i < 5; i++) { box(g, 0.3 + i * 0.88, SY - 0.12, 0.05, 0.12, '#8a8f94'); pizzaPie(g, 0.33 + i * 0.88, SY - 0.14, 0.34); } },
    (g, r) => { for (let i = 0; i < 5; i++) { rrect(g, 0.05 + i * 0.88, SY - 0.2, 0.76, 0.2, 0.05, '#c8ced2'); heap(g, r, 0.07 + i * 0.88, SY - 0.16, 0.72, 0.16, ['#8a5326', '#d8412f', '#4aa04a', '#8a5326', '#e8c23a'][i], 0.05); } },
    (g, r) => { packs(g, r, 0.05, 1.5, SY, 0.42); bottles(g, r, 1.6, 2.8, SY, 0.38, ['#c9302c', '#3f8f3a', '#e8a21c']); packs(g, r, 2.9, 4.35, SY, 0.45); },
    (g, r) => { for (let i = 0; i < 5; i++) { const x = 0.45 + i * 0.88; box(g, x - 0.02, SY - 0.2, 0.04, 0.2, '#f5f1e8'); disc(g, x, SY - 0.2, 0.27, '#f5f1e8', 0.05); rrect(g, x - 0.2, SY - 0.4, 0.4, 0.2, 0.04, ['#5a3220', '#f3d9b0', '#d65a7a', '#5a3220', '#f0b429'][i]); box(g, x - 0.2, SY - 0.42, 0.4, 0.05, '#fff6e6'); disc(g, x, SY - 0.45, 0.035, '#c0321f'); } },
    (g, r) => { for (let i = 0; i < 9; i++) { const x = 0.06 + i * 0.485, c = ['#b8433a', '#27496b', '#e8a21c', '#2f5a3c', '#7b3f98'][i % 5]; box(g, x, SY - 0.55, 0.38, 0.52, c); box(g, x, SY - 0.55, 0.04, 0.52, 'rgba(0,0,0,.3)'); box(g, x + 0.08, SY - 0.46, 0.26, 0.05, '#f7f0dc'); box(g, x + 0.12, SY - 0.38, 0.18, 0.03, '#f7f0dc'); disc(g, x + 0.21, SY - 0.19, 0.08, G.shade(c, 0.45)); } },
    (g, r) => { ['#e0453a', '#ffffff', '#ffd23f', '#ff8fc0', '#a15fd0', '#ff9a3c', '#e0453a'].forEach((c, i) => flowersIn(g, r, 0.02 + i * 0.62, SY + 0.05, 0.62, 0.8, c, '#8fa9b0')); },
    (g, r) => { bottles(g, r, 0.2, 1.4, SY, 0.34, ['#2f8fb0', '#1c1c1c', '#e8a21c']); bottles(g, r, 3.0, 4.2, SY, 0.34, ['#7b3f98', '#d9e2dc', '#2f8f4e']); for (const x of [1.8, 2.5]) { disc(g, x, SY - 0.42, 0.13, '#c9a27e', 0.17); box(g, x - 0.05, SY - 0.28, 0.1, 0.18, '#c9a27e'); rrect(g, x - 0.16, SY - 0.12, 0.32, 0.12, 0.05, '#26282c'); g.fillStyle = '#3a2618'; g.beginPath(); g.ellipse(x, SY - 0.47, 0.145, 0.15, 0, Math.PI, 0); g.fill(); } },
    (g, r) => { for (let i = 0; i < 5; i++) { rrect(g, 0.05 + i * 0.88, SY - 0.13, 0.78, 0.13, 0.05, '#a87a44'); heap(g, r, 0.07 + i * 0.88, SY - 0.08, 0.74, 0.16, ['#d99a45', '#b46a2c', '#e6b45c'][i % 3], 0.07); } pastry(g, r, 0.1, SY - 0.32, 0.6, '#e6ac50'); },
    (g, r) => { box(g, 0, SY - 0.02, 4.4, 0.06, '#1b2f66'); for (let i = 0; i < 4; i++) { kiddush(g, 0.3 + i * 1.1, SY, 0.34, i % 2 ? '#d8a93a' : '#cfd5d9'); candles(g, 0.62 + i * 1.1, SY, 0.44, '#cfd5d9'); box(g, 0.86 + i * 1.1, SY - 0.3, 0.3, 0.26, '#26407f'); disc(g, 1.01 + i * 1.1, SY - 0.17, 0.07, '#ffd86b'); } menorah(g, 2.2, SY, 0.6, '#d8a93a'); },
    (g, r) => { ['#e0402c', '#f28a2a', '#f0c22e', '#4aa04a', '#7b3f98'].forEach((c, i) => { heap(g, r, 0.05 + i * 0.88, SY - 0.14, 0.78, 0.26, c, 0.06); box(g, 0.04 + i * 0.88, SY - 0.16, 0.8, 0.18, '#b98b56'); box(g, 0.04 + i * 0.88, SY - 0.08, 0.8, 0.012, '#7a5a34'); }); },
    (g, r) => { for (let i = 0; i < 8; i++) { const x = 0.3 + i * 0.54, h = 0.16 + (i % 3) * 0.12; box(g, x - 0.17, SY - h, 0.34, h, '#ffffff'); box(g, x - 0.17, SY - h, 0.34, 0.02, '#128672'); spectacles(g, x, SY - h - 0.08, 0.17, ['#1c1c1c', '#b8372f', '#7a4a28', '#2f6fb5'][i % 4]); } },
    (g, r) => { for (let i = 0; i < 4; i++) { rrect(g, 0.05 + i * 1.1, SY - 0.2, 1.0, 0.2, 0.05, '#c8ced2'); heap(g, r, 0.08 + i * 1.1, SY - 0.16, 0.94, 0.14, ['#d8412f', '#4aa04a', '#f0b429', '#7b3f98'][i], 0.045); } for (let i = 0; i < 5; i++) disc(g, 0.4 + i * 0.12, SY - 0.4, 0.13, '#ecd2a0', 0.035); },
  ];

  // ================= אטלס החזיתות =================
  // כל חנות: A (חלון רחב), A2, B (חלון צר) ו־D (דלת). שקוף = זכוכית: דרכה השיידר מצייר את פנים החנות.
  const HF = 2.6, AW = 4096, AH = 2048, PX = 156, CH = 406;
  const Wd = { A: 3.0, B: 1.3, D: 1.8, E: 1.9 };
  const rect = {}; // שם ← [u0, v0, u1, v1]
  const put = (name, x, y, w, h, W0, H0, ins) => (rect[name] = [(x + (ins || 1)) / W0, 1 - (y + h - (ins || 1)) / H0, (x + w - (ins || 1)) / W0, 1 - (y + (ins || 1)) / H0]);
  const note = (g, r, x, y, s, a, b, bg) => {
    g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.16);
    box(g, -s / 2 + 0.01, -s * 0.36 + 0.012, s, s * 0.72, 'rgba(0,0,0,.25)'); box(g, -s / 2, -s * 0.36, s, s * 0.72, bg || '#fff27a');
    txt(g, a, 0, -s * 0.13, s * 0.21, '#1c1c1c', s * 0.9); if (b) txt(g, b, 0, s * 0.16, s * 0.3, '#c0221a', s * 0.9, { ltr: 1 });
    g.restore();
  };
  const PRICE = [['משולש', '12 ₪'], ['מנה', '20 ₪'], ['חלב', '6 ₪'], ['הפוך', '13 ₪'], ['מבצע', '49 ₪'], ['זר', '35 ₪'], ['תספורת', '50 ₪'], ['בורקס', '9 ₪'], ['נרות', '15 ₪'], ['עגבניות', '4.90'], ['מסגרת', '199 ₪'], ['לאפה', '45 ₪']];
  function poster(g, k, x, y, w, h, alt) {
    const q = K[k];
    box(g, x + 0.012, y + 0.015, w, h, 'rgba(0,0,0,.3)');
    box(g, x, y, w, h, '#fffaf0'); g.fillStyle = vgrad(g, y, y + h, G.shade(q.c, 0.25), q.c); g.fillRect(x + 0.02, y + 0.02, w - 0.04, h - 0.04);
    disc(g, x + w / 2, y + h * 0.42, w * 0.36, 'rgba(255,255,255,.18)');
    icon(g, k, x + w / 2, y + h * 0.42, w * 0.62);
    txt(g, alt ? q.win[2] : q.hot, x + w / 2, y + h * 0.12, h * 0.11, '#fff', w * 0.88);
    txt(g, alt ? 'היום' : q.win[0], x + w / 2, y + h * 0.84, h * 0.12, '#ffe08a', w * 0.88);
  }
  function sill(g, k, w) {
    // בסיס מתחת לחלון: אבן, אריחים או עץ לפי החנות, ומסילת חלון מעל
    const q = K[k], y = 2.12, kind = k % 3;
    box(g, 0, y, w, HF - y, kind === 0 ? '#b9b0a0' : kind === 1 ? G.shade(q.d, 0.12) : G.shade(q.c, -0.25));
    if (kind === 0) for (let x = 0; x < w; x += 0.5) { box(g, x, y, 0.012, 0.5, 'rgba(60,50,40,.5)'); box(g, x + 0.25, y + 0.24, 0.012, 0.3, 'rgba(60,50,40,.5)'); }
    if (kind === 0) box(g, 0, y + 0.23, w, 0.012, 'rgba(60,50,40,.5)');
    if (kind === 1) for (let x = 0.04; x < w; x += 0.11) box(g, x, y + 0.06, 0.012, 0.42, 'rgba(0,0,0,.35)');
    if (kind === 2) for (let x = 0.08; x < w - 0.1; x += 0.72) { g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 0.02; g.strokeRect(x, y + 0.11, Math.min(0.62, w - x - 0.08), 0.28); }
    g.fillStyle = vgrad(g, y + 0.25, HF, 'rgba(30,24,18,0)', 'rgba(30,24,18,.5)'); g.fillRect(0, y + 0.25, w, HF - y - 0.25);
    box(g, 0, y - 0.05, w, 0.06, '#d5d8da'); box(g, 0, y + 0.01, w, 0.025, 'rgba(0,0,0,.4)');
  }
  function frame(g, k, w) {
    const c = K[k].d;
    box(g, 0, 0, w, 0.09, c); box(g, 0, 0, 0.045, 2.12, c); box(g, w - 0.045, 0, 0.045, 2.12, c);
    box(g, 0.045, 0.09, w - 0.09, 0.02, 'rgba(0,0,0,.45)'); box(g, 0.045, 0.09, 0.012, 2.0, 'rgba(255,255,255,.25)');
    // ברק אלכסוני עדין על הזכוכית
    poly(g, [[w * 0.55, 0.1], [w * 0.72, 0.1], [w * 0.4, 2.07], [w * 0.23, 2.07]], 'rgba(255,255,255,.045)');
  }
  function winA(g, k, r, alt) {
    const q = K[k], w = Wd.A;
    if (!alt) {
      // רצועת ויניל עם שם וסמל, ושלוש מדבקות מחיר
      box(g, 0.05, 0.6, w - 0.1, 0.26, G.shade(q.c, -0.1)); box(g, 0.05, 0.57, w - 0.1, 0.015, '#fff'); box(g, 0.05, 0.875, w - 0.1, 0.015, '#fff');
      txt(g, q.win[0] + '  ·  ' + q.win[1], w / 2, 0.735, 0.17, '#fff', w - 0.4);
      note(g, r, 0.42, 1.72, 0.36, PRICE[k][0], PRICE[k][1]); note(g, r, 2.62, 1.66, 0.34, 'טרי', '', '#c9f08a'); if (k !== 10 && k !== 8) note(g, r, 2.24, 1.84, 0.3, 'מבצע', '2+1', '#ffb3a0');
    } else {
      poster(g, k, 0.14, 0.62, 0.62, 0.92, true);
      txt(g, q.n, 1.85, 0.78, 0.34, '#ffffff', 1.9, { sh: 'rgba(0,0,0,.35)' });
      txt(g, q.win[2], 1.85, 1.1, 0.15, '#ffffff', 1.9, { sh: 'rgba(0,0,0,.35)' });
      line(g, [[1.2, 0.97], [2.5, 0.97]], '#fff', 0.015);
      note(g, r, 2.68, 1.76, 0.32, PRICE[k][0], PRICE[k][1], '#fff');
    }
    sill(g, k, w); frame(g, k, w);
  }
  function winB(g, k, r) {
    const w = Wd.B;
    poster(g, k, 0.2, 0.42, 0.72, 1.02); note(g, r, 0.95, 1.78, 0.3, PRICE[k][0], PRICE[k][1]);
    sill(g, k, w); frame(g, k, w);
  }
  const HOURS = ['א׳–ה׳  8:00–20:00', 'ו׳  8:00–14:00', 'שבת סגור'];
  function door(g, k) {
    const q = K[k], w = Wd.D, c = q.d;
    box(g, 0, 0, w, 0.1, c); box(g, 0, 0, 0.1, HF, c); box(g, w - 0.1, 0, 0.1, HF, c); box(g, 0, 0.4, w, 0.07, c); // משקוף
    // שמשה צרה בצד ודלת זכוכית
    box(g, 1.24, 0.4, 0.07, 2.2, c); box(g, 1.3, 2.1, 0.42, 0.5, G.shade(c, 0.1));
    const lx = 0.14, lw = 1.07, y0 = 0.5, lf = k % 2 ? '#c3c8cb' : G.shade(q.c, -0.15);
    box(g, lx, y0, lw, 0.1, lf); box(g, lx, y0, 0.1, HF - y0, lf); box(g, lx + lw - 0.1, y0, 0.1, HF - y0, lf); box(g, lx, 2.2, lw, 0.4, lf);
    box(g, lx + 0.14, 2.28, lw - 0.28, 0.22, 'rgba(0,0,0,.18)'); box(g, lx, y0, lw, 0.012, 'rgba(255,255,255,.4)'); box(g, lx + lw, y0, 0.02, 2.1, 'rgba(0,0,0,.6)');
    box(g, lx + lw - 0.075, 1.2, 0.05, 0.55, '#eef1f2'); box(g, lx + lw - 0.035, 1.2, 0.012, 0.55, 'rgba(0,0,0,.45)');
    rrect(g, 0.44, 0.76, 0.46, 0.24, 0.03, '#1f8a4c'); txt(g, 'פתוח', 0.67, 0.885, 0.17, '#fff', 0.4);
    box(g, 0.42, 1.9, 0.5, 0.15, '#fff'); txt(g, 'משוך', 0.67, 1.98, 0.12, '#333', 0.4);
    box(g, 1.33, 0.85, 0.35, 0.55, 'rgba(255,255,255,.92)'); txt(g, 'שעות', 1.505, 0.93, 0.09, q.c, 0.3); HOURS.forEach((s, i) => txt(g, s, 1.505, 1.07 + i * 0.12, 0.06, '#222', 0.32));
    txt(g, q.n, w / 2 - 0.05, 0.25, 0.2, '#fff', 1.3, { sh: 'rgba(0,0,0,.4)' });
    box(g, 0, 2.56, w, 0.04, '#6a6a66');
  }
  // כניסות לבנייני מגורים
  function entrance(g, v) {
    const w = Wd.E, fr = ['#c9ced1', '#6b4326', '#2c3036', '#e6e3da'][v];
    box(g, 0, 0, w, HF, ['#d9d3c8', '#cfc4ae', '#b9b3a8', '#c9bfae'][v]); for (let y = 0; y < HF; y += 0.32) box(g, 0, y, w, 0.01, 'rgba(70,60,50,.35)');
    const x0 = 0.2, dw = 1.12, y0 = 0.22, h = HF - y0;
    g.clearRect(x0, y0, dw, h);
    box(g, x0 - 0.05, y0 - 0.05, dw + 0.1, 0.09, fr); box(g, x0 - 0.05, y0, 0.09, h, fr); box(g, x0 + dw - 0.04, y0, 0.09, h, fr); box(g, x0, 0.58, dw, 0.06, fr);
    if (v === 1) { box(g, x0 + 0.04, 0.64, dw - 0.08, h, fr); for (let i = 0; i < 4; i++) box(g, x0 + 0.1 + i * 0.25, 0.7, 0.015, 1.85, 'rgba(0,0,0,.35)'); g.clearRect(x0 + 0.3, 0.8, 0.2, 1.35); g.clearRect(x0 + 0.62, 0.8, 0.2, 1.35); }
    else if (v === 2) { for (let i = 1; i < 9; i++) box(g, x0 + (i * dw) / 9, 0.64, 0.022, 2, fr); for (const y of [1.1, 1.62, 2.14]) box(g, x0, y, dw, 0.03, fr); box(g, x0, 2.2, dw, 0.4, fr); }
    else { box(g, x0 + dw / 2 - 0.05, 0.6, 0.1, 2, fr); box(g, x0, 2.36, dw, 0.24, fr); box(g, x0, 1.52, dw, v ? 0.05 : 0.09, fr); }
    box(g, x0 + dw * 0.5 + 0.1, 1.38, 0.035, 0.42, '#f2f4f5'); box(g, x0 + dw * 0.5 + 0.135, 1.38, 0.012, 0.42, 'rgba(0,0,0,.5)');
    // אינטרקום: לוח מתכת, רמקול, כפתורים ושמות; ומעליו פתק ועד הבית
    rrect(g, 1.5, 1.05, 0.26, 0.5, 0.02, '#8f979c'); rrect(g, 1.515, 1.065, 0.23, 0.47, 0.02, '#c3cacd'); for (let i = 0; i < 4; i++) box(g, 1.55, 1.09 + i * 0.02, 0.16, 0.008, '#4a4f54');
    for (let i = 0; i < 6; i++) { box(g, 1.535, 1.195 + i * 0.053, 0.13, 0.036, '#fffbe8'); disc(g, 1.71, 1.213 + i * 0.053, 0.015, '#3a3f44'); }
    box(g, 1.5, 0.66, 0.24, 0.3, '#fff'); txt(g, 'ועד הבית', 1.62, 0.72, 0.055, '#1b3a8a', 0.2); for (let i = 0; i < 4; i++) box(g, 1.53, 0.77 + i * 0.04, 0.18, 0.008, '#777');
    g.fillStyle = vgrad(g, 2.1, HF, 'rgba(40,30,20,0)', 'rgba(40,30,20,.35)'); g.fillRect(0, 2.1, x0 - 0.05, 0.5); g.fillRect(x0 + dw + 0.05, 2.1, 0.6, 0.5);
  }

  const mkCanvas = (w, h, k) => { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); return [c, g]; };
  function mkTex(c, pre) {
    const t = new T.CanvasTexture(c);
    t.premultiplyAlpha = !!pre;
    t.anisotropy = low ? 2 : 8;
    // גם במראה הפיקסלי הכתב חייב להיות קריא — מקטינים עם סינון, מגדילים בפיקסלים חדים
    if (!G.SMOOTH) t.magFilter = T.NearestFilter;
    return t;
  }
  const scaleOf = () => (low ? 0.5 : G.SMOOTH ? 1 : 0.5);
  function frontAtlas() {
    const [c, g] = mkCanvas(AW, AH, scaleOf()), r = G.rng(4021);
    for (let k = 0; k < 12; k++) {
      let x = (k % 4) * 952;
      const y = ((k / 4) | 0) * CH;
      for (const [nm, fn] of [['A', (q) => winA(q, k, r, false)], ['B', (q) => winB(q, k, r)], ['D', (q) => door(q, k)]]) {
        const w = Math.round(Wd[nm] * PX);
        cell(g, x, y, w, CH, Wd[nm], HF, fn);
        put(nm + k, x, y, w, CH, AW, AH, 2);
        x += w;
      }
      const x2 = (k % 8) * 468, y2 = (3 + ((k / 8) | 0)) * CH;
      cell(g, x2, y2, 468, CH, Wd.A, HF, (q) => winA(q, k, r, true));
      put('a' + k, x2, y2, 468, CH, AW, AH, 2);
    }
    // החזית הכללית (סוג 12): חלון עם רצועה חלקה, חלון צר ודלת
    {
      const y = 4 * CH, q = K[12], win = (g2, w) => { box(g2, 0.05, 1.86, w - 0.1, 0.2, G.shade(q.c, 0.1)); box(g2, 0.05, 1.84, w - 0.1, 0.015, '#fff'); txt(g2, w > 2 ? q.win[0] + '  ·  ' + q.win[1] : q.win[2], w / 2, 1.965, 0.13, '#fff', w - 0.3); sill(g2, 12, w); frame(g2, 12, w); };
      let x = 4 * 468 + 1200;
      for (const [nm, fn] of [['A', (g2) => { note(g2, r, 2.62, 1.5, 0.3, 'חדש', '', '#c9f08a'); win(g2, Wd.A); }], ['B', (g2) => win(g2, Wd.B)], ['D', (g2) => door(g2, 12)]]) {
        const w = Math.round(Wd[nm] * PX);
        cell(g, x, y, w, CH, Wd[nm], HF, fn);
        put(nm + '12', x, y, w, CH, AW, AH, 2);
        x += w;
      }
      rect.a12 = rect.A12;
    }
    for (let v = 0; v < 4; v++) {
      const x = 4 * 468 + v * 300, y = 4 * CH;
      cell(g, x, y, 296, CH, Wd.E, HF, (q) => entrance(q, v));
      put('E' + v, x, y, 296, CH, AW, AH, 2);
    }
    return mkTex(c, true);
  }
  function roomAtlas() {
    const [c, g] = mkCanvas(2048, 2048, low ? 0.5 : 1), r = G.rng(977);
    ROOMS.forEach((fn, k) => cell(g, (k % 4) * 512, ((k / 4) | 0) * 256, 512, 256, 4.4, HF, (q) => { fn(q, r); q.fillStyle = vgrad(q, 0, HF, 'rgba(255,240,205,.10)', 'rgba(20,14,8,.28)'); q.fillRect(0, 0, 4.4, HF); }));
    DISP.forEach((fn, k) => cell(g, (k % 4) * 512, (4 + ((k / 4) | 0)) * 256, 512, 256, 4.4, HF, (q) => { box(q, 0, SY, 4.4, 0.05, '#d8cdb4'); box(q, 0, SY + 0.05, 4.4, 0.6, '#6e6250'); fn(q, r); }));
    return mkTex(c, true);
  }

  // ================= אטלס השלטים: שלטי חנות, שלטים בולטים, לוחות, אותיות לשלטי רחוב =================
  // XS: שלטים לפי מקום (דרך רמתיים) — שורות נוספות בתחתית האטלס, רק בעיר שצריכה אותן
  const SW = 2048;
  let XS = [], SHH = 2048;
  const loadXS = () => { XS = (G.LANDMARKS && G.LANDMARKS.shopSigns && G.LANDMARKS.shopSigns()) || []; SHH = 2048 + Math.ceil(XS.length / 3) * 108; };
  const GLYPHS = 'אבגדהוזחטיךכלםמןנסעףפץצקרשתABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789\'"-.()/,׳״–&';
  const gl = {}; // אות ← { r: מלבן, w: רוחב יחסי לגובה }
  const BLUE = '#1c4f9c';
  function signAtlas() {
    loadXS();
    const [c, g] = mkCanvas(SW, SHH, scaleOf());
    g.fillStyle = '#fff';
    g.fillRect(0, 0, SW, SHH);
    for (let k = 0; k < 12; k++) {
      const q = K[k];
      for (let v = 0; v < 3; v++) {
        const x = v * 682, y = k * 108, bg = v === 1 ? '#f7f2e6' : v === 2 ? G.shade(q.c, -0.62) : q.c, fg = v === 1 ? q.c : v === 2 ? '#ffe3a0' : q.f;
        cell(g, x, y, 682, 108, 6.31, 1, (h) => {
          h.fillStyle = vgrad(h, 0, 1, G.shade(bg, 0.12), G.shade(bg, -0.14)); h.fillRect(0, 0, 6.31, 1);
          h.strokeStyle = v === 1 ? q.c : 'rgba(255,255,255,.75)'; h.lineWidth = 0.035; rrect(h, 0.06, 0.06, 6.19, 0.88, 0.09); h.stroke();
          disc(h, 5.72, 0.5, 0.39, v === 1 ? q.c : 'rgba(255,255,255,.16)'); icon(h, k, 5.72, 0.5, 0.66);
          txt(h, q.names[v], 2.75, 0.4, 0.6, fg, 4.9, { sh: v === 1 ? null : 'rgba(0,0,0,.35)' });
          txt(h, q.sub, 2.75, 0.81, 0.19, fg, 4.9);
        });
        put('S' + k + '_' + v, x, y, 682, 108, SW, SHH, 2);
      }
      cell(g, k * 170, 1296, 170, 170, 1, 1, (h) => {
        h.fillStyle = vgrad(h, 0, 1, G.shade(q.c, 0.12), G.shade(q.c, -0.2)); h.fillRect(0, 0, 1, 1); h.strokeStyle = '#fff'; h.lineWidth = 0.03; h.strokeRect(0.05, 0.05, 0.9, 0.9);
        icon(h, k, 0.5, 0.4, 0.58); txt(h, q.n, 0.5, 0.82, 0.22, '#fff', 0.84);
      });
      put('L' + k, k * 170, 1296, 170, 170, SW, SHH, 2);
      cell(g, k * 170, 1466, 170, 250, 0.68, 1, (h) => {
        box(h, 0, 0, 0.68, 1, '#8a6238'); box(h, 0.03, 0.03, 0.62, 0.94, '#20262a');
        icon(h, k, 0.34, 0.24, 0.3); txt(h, q.hot, 0.34, 0.49, 0.11, '#ffe08a', 0.56); txt(h, q.win[0], 0.34, 0.65, 0.1, '#f4f1e8', 0.56); txt(h, q.win[1], 0.34, 0.77, 0.08, '#f4f1e8', 0.56); line(h, [[0.12, 0.56], [0.56, 0.56]], '#e07a5a', 0.01); txt(h, 'ברוכים הבאים', 0.34, 0.9, 0.06, '#9fd0a0', 0.5);
      });
      put('P' + k, k * 170, 1466, 170, 250, SW, SHH, 2);
    }
    XS.forEach((q, i) => {
      const x = (i % 3) * 682, y = 2048 + ((i / 3) | 0) * 108, k = q.k;
      cell(g, x, y, 682, 108, 6.31, 1, (h) => {
        h.fillStyle = vgrad(h, 0, 1, G.shade(q.c, 0.1), G.shade(q.c, -0.12)); h.fillRect(0, 0, 6.31, 1);
        if (q.e) { box(h, 0, 0, 6.31, 0.07, q.e); box(h, 0, 0.93, 6.31, 0.07, q.e); }
        const ic = k < 12 && !q.ni;
        if (ic) { disc(h, 5.72, 0.5, 0.39, 'rgba(255,255,255,.2)'); icon(h, k, 5.72, 0.5, 0.66); }
        txt(h, q.n, ic ? 2.75 : 3.155, q.s ? 0.4 : 0.52, q.s ? 0.58 : 0.7, q.f, ic ? 4.9 : 5.9);
        if (q.s) txt(h, q.s, ic ? 2.75 : 3.155, 0.8, 0.2, q.f, ic ? 4.9 : 5.9);
      });
      put('X' + i, x, y, 682, 108, SW, SHH, 2);
    });
    // אותיות: לבן על כחול, רווח של פיקסלים כחולים מסביב
    box(g, 0, 1716, SW, 152, BLUE);
    g.font = 'bold 54px ' + FONT;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.direction = 'ltr';
    g.fillStyle = '#fff';
    let x = 6, row = 0;
    for (const ch of GLYPHS) {
      const w = g.measureText(ch).width;
      if (x + w + 12 > SW) { x = 6; row++; }
      const y = 1716 + row * 76;
      g.fillText(ch, x, y + 39);
      gl[ch] = { r: [(x - 1) / SW, 1 - (y + 72) / SHH, (x + w + 1) / SW, 1 - (y + 4) / SHH], w: (w + 2) / 68 };
      x += w + 9;
    }
    const y3 = 1868;
    // תחנת אוטובוס: שלט צהוב, ושתי כרזות
    cell(g, 0, y3, 120, 180, 0.6, 0.9, (h) => {
      box(h, 0, 0, 0.6, 0.9, '#f7c600'); box(h, 0.02, 0.02, 0.56, 0.86, '#ffd21f'); rrect(h, 0.13, 0.09, 0.34, 0.27, 0.04, '#16181c'); box(h, 0.17, 0.13, 0.26, 0.11, '#ffd21f'); box(h, 0.29, 0.13, 0.015, 0.11, '#16181c'); disc(h, 0.2, 0.36, 0.035, '#16181c'); disc(h, 0.4, 0.36, 0.035, '#16181c'); disc(h, 0.19, 0.3, 0.018, '#ffd21f'); disc(h, 0.41, 0.3, 0.018, '#ffd21f');
      txt(h, 'תחנה', 0.3, 0.47, 0.13, '#16181c', 0.5); [['5', '#c0322a'], ['18', '#1c4f9c'], ['26', '#2f8f4e'], ['41', '#7b3f98']].forEach(([n, q], i) => { const a = 0.05 + (i % 2) * 0.26, b = 0.57 + ((i / 2) | 0) * 0.15; rrect(h, a, b, 0.24, 0.13, 0.02, q); txt(h, n, a + 0.12, b + 0.07, 0.12, '#fff', 0.2, { ltr: 1 }); });
    });
    put('bus', 0, y3, 120, 180, SW, SHH, 2);
    [['#23406e', 'שבת שלום', 'נרות שבת בזמן', 8], ['#2f7d4f', 'עיר ירוקה', 'שומרים על הרחוב', 5], ['#a8442a', 'מצווה קטנה', 'עושה יום גדול', 1]].forEach(([q, a, b, ic], i) => {
      cell(g, 124 + i * 124, y3, 120, 180, 1, 1.5, (h) => { h.fillStyle = vgrad(h, 0, 1.5, G.shade(q, 0.3), G.shade(q, -0.25)); h.fillRect(0, 0, 1, 1.5); disc(h, 0.5, 0.75, 0.36, 'rgba(255,255,255,.15)'); if (i === 2) { txt(h, '✦', 0.5, 0.78, 0.6, '#ffe08a'); } else if (i === 0) candles(h, 0.5, 1.05, 0.62, '#dfe3e6'); else icon(h, ic, 0.5, 0.75, 0.6); txt(h, a, 0.5, 0.22, 0.2, '#fff', 0.88); txt(h, b, 0.5, 1.3, 0.13, '#ffe9b0', 0.88); });
      put('ad' + i, 124 + i * 124, y3, 120, 180, SW, SHH, 2);
    });
    // סימונים על הקרקע (שקופים מסביב): מכסה ביוב, סבכת ניקוז וצל רך
    g.clearRect(512, y3, 560, 180);
    cell(g, 516, y3 + 2, 172, 172, 1, 1, (h) => {
      disc(h, 0.5, 0.5, 0.48, '#2a2b2d'); disc(h, 0.5, 0.5, 0.43, '#5b5d60'); h.save(); h.beginPath(); h.arc(0.5, 0.5, 0.4, 0, 7); h.clip(); for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) box(h, 0.08 + i * 0.088, 0.08 + j * 0.088, 0.05, 0.05, (i + j) % 2 ? '#76797c' : '#47494c'); h.restore();
      disc(h, 0.5, 0.5, 0.15, '#4b4d50'); txt(h, 'ביוב', 0.5, 0.51, 0.13, '#9b9ea1', 0.26); disc(h, 0.2, 0.5, 0.03, '#17181a'); disc(h, 0.8, 0.5, 0.03, '#17181a');
    });
    put('man', 516, y3 + 2, 172, 172, SW, SHH, 1);
    cell(g, 696, y3 + 2, 172, 86, 1, 0.5, (h) => { box(h, 0, 0, 1, 0.5, '#606367'); for (let i = 0; i < 11; i++) box(h, 0.06 + i * 0.082, 0.06, 0.045, 0.38, '#0d0e10'); box(h, 0, 0.235, 1, 0.03, '#6d7074'); });
    put('drain', 696, y3 + 2, 172, 86, SW, SHH, 2);
    cell(g, 880, y3 + 2, 172, 172, 1, 1, (h) => { const q = h.createRadialGradient(0.5, 0.5, 0.1, 0.5, 0.5, 0.49); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(0.6, 'rgba(0,0,0,.26)'); q.addColorStop(1, 'rgba(0,0,0,0)'); h.fillStyle = q; h.fillRect(0, 0, 1, 1); });
    put('blob', 880, y3 + 2, 172, 172, SW, SHH, 1);
    put('white', 1100, y3 + 40, 40, 40, SW, SHH, 10);
    box(g, 1160, y3, 100, 100, BLUE);
    put('blue', 1180, y3 + 30, 40, 40, SW, SHH, 10);
    return mkTex(c, false);
  }

  // ================= חומרים =================
  let M = null;
  // תחתית מרפסות וסוככים: אור הקרקע של המשחק כתום מאוד — מאזנים אותו כלפי אפור
  const FLOOR_FIX = '#include <normal_fragment_maps>\n{ float dn = clamp(-inverseTransformDirection(normal, viewMatrix).y, 0.0, 1.0); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.97, 1.42), dn); }';
  function materials() {
    if (M) return M;
    const front = new T.MeshLambertMaterial({ map: frontAtlas(), emissive: 0xffffff, emissiveIntensity: 0 });
    const rooms = { value: roomAtlas() };
    ST.hook(front, 'shFront', 'float fa = sampledDiffuseColor.a;',
      '{ ' + ST.VIEW + 'vec3 wN = inverseTransformDirection(normalize(vNormal), viewMatrix), gT = vec3(wN.z, 0.0, -wN.x);\n' +
      'float nv = max(dot(wV, wN), 0.09); vec2 dd = vec2(-dot(wV, gT), -wV.y) / nv, ro = vIn.xy, dx = dFdx(ro) / vec2(4.4, 2.6), dy = dFdy(ro) / vec2(4.4, 2.6);\n' +
      'float kc = mod(vIn.z + 0.5, 4.0), kr = floor((vIn.z + 0.5) / 4.0); kc = floor(kc);\n' +
      'const float D = 2.3; vec2 h = ro + dd * D; vec3 c; float dep = D;\n' +
      'if (h.y < 0.0) { dep = ro.y / max(-dd.y, 1e-3); vec2 q = vec2(ro.x + dd.x * dep, dep) * 2.2; vec2 fq = fract(q); float ck = mod(floor(q.x) + floor(q.y), 2.0); c = mix(vec3(0.52, 0.47, 0.40), vec3(0.66, 0.62, 0.55), ck) * (0.75 + 0.25 * step(0.04, min(fq.x, fq.y))); }\n' +
      'else if (h.y > 2.6) { dep = (2.6 - ro.y) / max(dd.y, 1e-3); vec2 q = vec2(ro.x + dd.x * dep, dep); vec2 fq = abs(fract(q * vec2(0.55, 0.9)) - 0.5); c = mix(vec3(0.72, 0.71, 0.68), vec3(1.5, 1.42, 1.2), step(fq.x, 0.3) * step(fq.y, 0.14)); }\n' +
      'else { vec2 uv = vec2((kc + clamp(fract(h.x / 4.4 + 0.5), 0.004, 0.996)) / 4.0, 1.0 - (kr + 1.0) / 8.0 + clamp(h.y / 2.6, 0.01, 0.99) / 8.0); c = texture2DGradEXT(uRooms, uv, dx / vec2(4.0, 8.0), dy / vec2(4.0, 8.0)).rgb; }\n' +
      'c *= 1.0 - 0.13 * dep;\n' +
      'if (vIn.z < 11.9) { vec2 p = ro + dd * 0.32; if (p.y > 0.0 && p.y < 2.6) { vec2 uv = vec2((kc + clamp(fract(p.x / 4.4 + 0.5), 0.004, 0.996)) / 4.0, 1.0 - (kr + 5.0) / 8.0 + clamp(p.y / 2.6, 0.01, 0.99) / 8.0); vec4 s = texture2DGradEXT(uRooms, uv, dx / vec2(4.0, 8.0), dy / vec2(4.0, 8.0)); c = s.rgb * 1.12 + c * (1.0 - s.a); } }\n' +
      'float lit = clamp(emissive.r * 1.25, 0.0, 1.0), day = clamp(dot(uHor, vec3(0.33)), 0.05, 1.0);\n' +
      'if (vIn.z > 11.9) { lit *= 0.7; c *= 0.62; }\n' +
      'c = max(mix(vec3(dot(c, vec3(0.33))), c, 1.4) * 1.08 - 0.06, 0.0);\n' +
      'c *= mix(vec3(0.92 * day), vec3(1.18, 1.04, 0.82), lit);\n' +
      'float fr = (0.05 + 0.60 * pow(1.0 - nv, 3.0)) * (1.0 - 0.7 * lit);\n' +
      // מול החלון עומדים בתים ולא שמיים: ההשתקפות הנמוכה כהה יותר
      'vec3 rf = reflect(-wV, wN); vec3 sk = skyAt(rf) * mix(0.55, 1.0, smoothstep(0.05, 0.4, rf.y));\n' +
      'gl_FragColor.rgb += (1.0 - fa) * mix(c, sk, fr); }');
    const b0 = front.onBeforeCompile;
    front.onBeforeCompile = (sh) => {
      b0(sh);
      sh.uniforms.uRooms = rooms;
      sh.vertexShader = 'attribute vec3 aIn;\nvarying vec3 vIn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = aIn;');
      sh.fragmentShader = 'uniform sampler2D uRooms;\nvarying vec3 vIn;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb * (vIn.z > 11.9 ? 0.12 : 0.5);');
    };
    // שלטים: aLit קובע כמה כל שלט מאיר בלילה (שלט חנות — מלא, שלט רחוב — מעט)
    const signs = new T.MeshLambertMaterial({ map: signAtlas(), vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.3 });
    signs.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute float aLit;\nvarying float vLit;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLit;');
      sh.fragmentShader = 'varying float vLit;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb * vLit;');
    };
    signs.customProgramCacheKey = () => 'shSigns';
    const ground = new T.MeshLambertMaterial({ map: signs.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    return (M = { front, signs, ground });
  }

  // ================= בנייה של רשתות =================
  const cc = new T.Color(), colCache = {};
  const rgb = (c) => colCache[c] || (colCache[c] = (cc.set(c), [cc.r, cc.g, cc.b]));
  // מסגרת מקומית: x ימינה (למי שמסתכל על החזית), z החוצה
  const frameAt = (x, z, nx, nz) => ({ x, z, nx, nz, ux: nz, uz: -nx });
  const frameA = (x, z, a) => frameAt(x, z, Math.sin(a), Math.cos(a));
  // חוצצים קבועים שגדלים לפי הצורך ומשמשים מחדש בכל אריח — בניית אריח בלי הקצאות מיותרות
  const fa = () => ({ a: new Float32Array(12288), n: 0 });
  const need = (q, k) => { if (q.n + k > q.a.length) { const b = new Float32Array(Math.max(q.a.length * 2, q.n + k)); b.set(q.a); q.a = b; } };
  const Buf = () => ({ p: fa(), n: fa(), c: fa(), u: fa(), l: fa(), q: fa() });
  const reset = (b) => { for (const k in b) b[k].n = 0; return b; };
  const V = (f, x, y, z) => [f.x + f.ux * x + f.nx * z, y, f.z + f.uz * x + f.nz * z];
  const ORD = [0, 1, 2, 0, 2, 3];
  // ארבע נקודות מקומיות נגד כיוון השעון; r = מלבן באטלס
  function quad(b, f, P, N, col, r, lit, inn) {
    const nx = f.ux * N[0] + f.nx * N[2], nz = f.uz * N[0] + f.nz * N[2], c = col && rgb(col);
    need(b.p, 18); need(b.n, 18); need(b.c, 18); need(b.u, 12); need(b.l, 6); need(b.q, 18);
    for (let i = 0; i < 6; i++) {
      const k = ORD[i], q = P[k], p = b.p, n = b.n;
      p.a[p.n++] = f.x + f.ux * q[0] + f.nx * q[2]; p.a[p.n++] = q[1]; p.a[p.n++] = f.z + f.uz * q[0] + f.nz * q[2];
      n.a[n.n++] = nx; n.a[n.n++] = N[1]; n.a[n.n++] = nz;
      if (c) { const e = b.c; e.a[e.n++] = c[0]; e.a[e.n++] = c[1]; e.a[e.n++] = c[2]; }
      if (r) { const e = b.u; e.a[e.n++] = k === 0 || k === 3 ? r[0] : r[2]; e.a[e.n++] = k < 2 ? r[1] : r[3]; }
      if (lit !== undefined) b.l.a[b.l.n++] = lit;
      if (inn) { const e = b.q; e.a[e.n++] = inn[k][0]; e.a[e.n++] = inn[k][1]; e.a[e.n++] = inn[k][2]; }
    }
  }
  // תיבת יחידה: 30 קודקודים בלי החזית ועוד 6 של החזית. noFront: בלי הפאה הקדמית
  const UB = (() => {
    const L = [], F = [[[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]], [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]], [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]]];
    for (const [n, P] of F) for (const k of ORD) L.push(P[k][0] / 2, P[k][1] / 2, P[k][2] / 2, n[0], n[1], n[2]);
    return new Float32Array(L);
  })();
  function bx(b, f, x, y, z, w, h, d, col, r, lit, noFront) {
    const c = rgb(col), N = noFront ? 24 : 30, p = b.p, n = b.n, e = b.c;
    need(p, 90); need(n, 90); need(e, 90);
    if (r) { need(b.u, 60); need(b.l, 30); }
    for (let i = 0, j = 0; i < N; i++, j += 6) {
      const X = x + UB[j] * w, Z = z + UB[j + 2] * d;
      p.a[p.n++] = f.x + f.ux * X + f.nx * Z; p.a[p.n++] = y + UB[j + 1] * h; p.a[p.n++] = f.z + f.uz * X + f.nz * Z;
      n.a[n.n++] = f.ux * UB[j + 3] + f.nx * UB[j + 5]; n.a[n.n++] = UB[j + 4]; n.a[n.n++] = f.uz * UB[j + 3] + f.nz * UB[j + 5];
      e.a[e.n++] = c[0]; e.a[e.n++] = c[1]; e.a[e.n++] = c[2];
      if (r) { b.u.a[b.u.n++] = r[0]; b.u.a[b.u.n++] = r[1]; b.l.a[b.l.n++] = lit; }
    }
  }
  function geoOf(b) {
    const g = new T.BufferGeometry(), at = (n, q, k) => q && q.n && g.setAttribute(n, new T.BufferAttribute(q.a.slice(0, q.n), k));
    at('position', b.p, 3); at('normal', b.n, 3); at('color', b.c, 3); at('uv', b.u, 2); at('aLit', b.l, 1); at('aIn', b.q, 3);
    g.computeBoundingSphere();
    return g;
  }
  // תבנית: חלקים קטנים מאוחדים פעם אחת, ואז מועתקים לכל מיקום
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ'), _p = new T.Vector3(), _s = new T.Vector3(), _v = new T.Vector3(), _n3 = new T.Matrix3();
  function tpl(parts) {
    const o = { p: [], n: [], c: [] };
    for (const a of parts) {
      let g;
      if (a.g === 'cyl') g = new T.CylinderGeometry(a.r2 !== undefined ? a.r : a.r, a.r2 !== undefined ? a.r2 : a.r, a.h, a.seg || 8, 1, !!a.open);
      else if (a.g === 'ico') g = new T.IcosahedronGeometry(a.r, a.det || 0);
      else if (a.g === 'tor') g = new T.TorusGeometry(a.r, a.t, a.ts || 4, a.seg || 14);
      else g = new T.BoxGeometry(a.w, a.h, a.d);
      if (g.index) g = g.toNonIndexed();
      _e.set(a.rx || 0, a.ry || 0, a.rz || 0);
      _m.compose(_p.set(a.x || 0, a.y || 0, a.z || 0), _q.setFromEuler(_e), _s.set(a.sx || 1, a.sy || 1, a.sz || 1));
      _n3.getNormalMatrix(_m);
      const P = g.attributes.position, N = g.attributes.normal, c = rgb(a.c);
      for (let i = 0; i < P.count; i++) {
        _v.fromBufferAttribute(P, i).applyMatrix4(_m); o.p.push(_v.x, _v.y, _v.z);
        _v.fromBufferAttribute(N, i).applyMatrix3(_n3).normalize(); o.n.push(_v.x, _v.y, _v.z);
        o.c.push(c[0], c[1], c[2]);
      }
      g.dispose();
    }
    for (const k in o) o[k] = new Float32Array(o[k]);
    return o;
  }
  function stamp(b, t, f, x, y, z) {
    const P = t.p, N = t.n, L = P.length;
    need(b.p, L); need(b.n, L); need(b.c, L);
    const p = b.p.a, n = b.n.a;
    let o = b.p.n;
    for (let i = 0; i < L; i += 3, o += 3) {
      const a = P[i] + x, d = P[i + 2] + z;
      p[o] = f.x + f.ux * a + f.nx * d; p[o + 1] = P[i + 1] + y; p[o + 2] = f.z + f.uz * a + f.nz * d;
      n[o] = f.ux * N[i] + f.nx * N[i + 2]; n[o + 1] = N[i + 1]; n[o + 2] = f.uz * N[i] + f.nz * N[i + 2];
    }
    b.c.a.set(t.c, b.c.n);
    b.p.n = b.n.n = o;
    b.c.n += L;
  }
  const tc = {};
  const once = (k, f) => tc[k] || (tc[k] = tpl(f(G.rng(k.length * 131 + k.charCodeAt(k.length - 1)))));
  const FRUIT = ['#d8301f', '#f28a1e', '#5a9e36', '#f2c62b', '#6b2f7d', '#9ac845', '#b98a55', '#b3202a'];
  const crate = (x, y, z, w, d, c, r, tilt) => {
    const L = [{ w, h: 0.03, d, x, y: y + 0.02, z, c: '#8f6a3c' }, { w, h: 0.15, d: 0.025, x, y: y + 0.08, z: z + d / 2, c: '#c39a5e' }, { w, h: 0.15, d: 0.025, x, y: y + 0.08, z: z - d / 2, c: '#b58b50' }, { w: 0.025, h: 0.15, d, x: x - w / 2, y: y + 0.08, z, c: '#b58b50' }, { w: 0.025, h: 0.15, d, x: x + w / 2, y: y + 0.08, z, c: '#b58b50' }];
    const nx = Math.round(w / 0.125), nz = Math.round(d / 0.125);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) L.push({ g: 'ico', r: 0.072, x: x - w / 2 + ((i + 0.5) * w) / nx + (r() - 0.5) * 0.02, y: y + 0.15 + r() * 0.035, z: z - d / 2 + ((j + 0.5) * d) / nz, ry: r() * 6, rx: r() * 6, c: G.shade(c, (r() - 0.6) * 0.3) });
    return L;
  };
  const TPL = {
    // דוכן ירקות: שלוש מדרגות של ארגזים
    veg: (v) => once('veg' + v, (r) => {
      const L = [{ w: 1.2, h: 0.04, d: 0.8, y: 0.3, z: 0, c: '#6e4e2c' }];
      for (const x of [-0.55, 0.55]) L.push({ w: 0.05, h: 0.32, d: 0.05, x, y: 0.16, z: 0.34, c: '#5a3f24' }, { w: 0.05, h: 0.78, d: 0.05, x, y: 0.39, z: -0.34, c: '#5a3f24' });
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) L.push(...crate(-0.3 + i * 0.6, 0.32 + j * 0.24, 0.2 - j * 0.4, 0.54, 0.36, FRUIT[(v * 4 + i + j * 2) % 8], r));
      L.push({ w: 0.2, h: 0.13, d: 0.012, x: -0.3, y: 0.62, z: 0.39, c: '#fff6c8' }, { w: 0.2, h: 0.13, d: 0.012, x: 0.3, y: 0.62, z: 0.39, c: '#fff6c8' }, { w: 0.12, h: 0.03, d: 0.004, x: -0.3, y: 0.62, z: 0.4, c: '#c0221a' }, { w: 0.12, h: 0.03, d: 0.004, x: 0.3, y: 0.62, z: 0.4, c: '#c0221a' });
      return L;
    }),
    crates: (v) => once('crates' + v, (r) => [].concat(crate(0, 0.0, 0, 0.55, 0.38, FRUIT[(v + 2) % 8], r).slice(0, 5), crate(0.02, 0.19, 0, 0.55, 0.38, FRUIT[(v + 5) % 8], r).slice(0, 5), crate(0, 0.38, 0.01, 0.55, 0.38, FRUIT[v % 8], r))),
    // דלי פרחים על מדף מדורג
    flowers: (v) => once('flowers' + v, (r) => {
      const L = [{ w: 0.95, h: 0.03, d: 0.3, y: 0.42, z: -0.18, c: '#7a5a38' }, { w: 0.04, h: 0.42, d: 0.28, x: -0.45, y: 0.21, z: -0.18, c: '#6a4c2e' }, { w: 0.04, h: 0.42, d: 0.28, x: 0.45, y: 0.21, z: -0.18, c: '#6a4c2e' }];
      const C = ['#e0352b', '#ffd12e', '#ff7fb4', '#fffaf2', '#9a4fd0', '#ff8f2e'];
      for (let i = 0; i < 6; i++) {
        const up = i > 2, x = -0.31 + (i % 3) * 0.31, z = up ? -0.18 : 0.17, y = up ? 0.44 : 0, c = C[(i + v * 2) % 6];
        L.push({ g: 'cyl', r: 0.115, r2: 0.085, h: 0.24, x, y: y + 0.12, z, seg: 8, c: ['#7f99a3', '#3f6f78', '#a9b4b8'][(i + v) % 3] }, { g: 'ico', r: 0.13, x, y: y + 0.33, z, sy: 0.8, c: '#3f7d34' });
        for (let k = 0; k < 9; k++) { const a = k * 2.4, q = 0.045 + 0.1 * Math.sqrt(k / 9); L.push({ g: 'ico', r: 0.045, x: x + Math.cos(a) * q, y: y + 0.45 - q * 0.35 + r() * 0.05, z: z + Math.sin(a) * q, c: G.shade(c, (r() - 0.7) * 0.3) }); }
      }
      return L;
    }),
    // שולחן בית קפה עם שני כיסאות (לאורך הקיר), umb: שמשייה
    table: (v, umb) => once('table' + (umb ? 'u' : 'n') + v, () => {
      const c = ['#b5452f', '#2f6b5a', '#3a4f7a'][v % 3], L = [{ g: 'cyl', r: 0.33, h: 0.03, y: 0.73, seg: 14, c: '#d9c8a4' }, { g: 'cyl', r: 0.025, h: 0.72, y: 0.36, seg: 6, c: '#33373c' }, { g: 'cyl', r: 0.2, h: 0.03, y: 0.015, seg: 10, c: '#33373c' },
        { g: 'cyl', r: 0.035, h: 0.07, x: 0.14, y: 0.78, z: 0.06, seg: 7, c: '#ffffff' }, { g: 'cyl', r: 0.065, h: 0.012, x: 0.14, y: 0.752, z: 0.06, seg: 8, c: '#f3efe4' }, { w: 0.09, h: 0.09, d: 0.05, x: -0.1, y: 0.79, z: -0.08, c: '#2f3338' }];
      for (const s of [-1, 1]) {
        L.push({ w: 0.38, h: 0.035, d: 0.38, x: s * 0.62, y: 0.44, c }, { w: 0.035, h: 0.3, d: 0.38, x: s * 0.82, y: 0.72, rz: -s * 0.12, c });
        for (const a of [-0.16, 0.16]) L.push({ w: 0.03, h: 0.44, d: 0.03, x: s * 0.46, y: 0.22, z: a, c: '#33373c' }, { w: 0.03, h: 0.6, d: 0.03, x: s * 0.79, y: 0.3, z: a, c: '#33373c' });
      }
      if (umb) {
        L.push({ g: 'cyl', r: 0.022, h: 2.3, y: 1.15, seg: 6, c: '#d9dbdc' }, { g: 'cyl', r: 0.05, r2: 1.12, h: 0.36, y: 2.25, seg: 8, open: 1, c }, { g: 'cyl', r: 1.12, r2: 1.12, h: 0.12, y: 2.01, seg: 8, open: 1, c: '#f4efe4' }, { g: 'cyl', r: 1.1, r2: 0.05, h: 0.33, y: 2.2, seg: 8, open: 1, rx: Math.PI, c: '#d8cfbf' }, { g: 'ico', r: 0.05, y: 2.45, c: '#f4efe4' });
      }
      return L;
    }),
    fridge: () => once('fridge', () => {
      const L = [{ w: 0.7, h: 1.85, d: 0.55, y: 0.95, c: '#c8352c' }, { w: 0.58, h: 1.32, d: 0.02, y: 0.88, z: 0.28, c: '#bfe0ec' }, { w: 0.6, h: 0.22, d: 0.02, y: 1.7, z: 0.28, c: '#ffffff' }, { w: 0.03, h: 0.5, d: 0.04, x: 0.27, y: 0.95, z: 0.3, c: '#eeeeee' }];
      for (let j = 0; j < 4; j++) { L.push({ w: 0.56, h: 0.015, d: 0.01, y: 0.3 + j * 0.32, z: 0.292, c: '#8a9aa2' }); for (let i = 0; i < 6; i++) L.push({ w: 0.055, h: 0.2, d: 0.012, x: -0.23 + i * 0.09, y: 0.41 + j * 0.32, z: 0.295, c: ['#c9302c', '#e8a21c', '#3f8f3a', '#5a3018', '#f4f4ee', '#2f6fb5'][(i + j * 2) % 6] }); }
      return L;
    }),
    books: () => once('booksT', (r) => {
      const L = [{ w: 1.1, h: 0.05, d: 0.5, y: 0.62, c: '#7a5632' }, { w: 1.1, h: 0.16, d: 0.03, y: 0.7, z: 0.25, c: '#8a6238' }];
      for (const x of [-0.48, 0.48]) for (const z of [-0.2, 0.2]) L.push({ w: 0.05, h: 0.62, d: 0.05, x, y: 0.31, z, c: '#5a3f24' });
      for (const z of [-0.12, 0.1]) for (let x = -0.5; x < 0.5; ) { const w = 0.03 + r() * 0.035; L.push({ w, h: 0.2 + r() * 0.07, d: 0.16, x: x + w / 2, y: 0.76, z, c: pickR(r, ['#a63a32', '#27496b', '#e0a52c', '#2f6a4c', '#7b3f98', '#efe6d0', '#c8702c']) }); x += w + 0.004; }
      return L;
    }),
    planter: (v) => once('planter' + v, (r) => {
      const L = [{ g: 'cyl', r: 0.24, r2: 0.17, h: 0.42, y: 0.21, seg: 10, c: ['#a8573a', '#4c5257', '#d9d3c6'][v % 3] }, { g: 'cyl', r: 0.21, h: 0.02, y: 0.42, seg: 10, c: '#3a2a1c' }];
      for (const [x, y, z, q] of [[0, 0.72, 0, 0.27], [0.1, 0.52, 0.08, 0.2], [-0.1, 0.54, -0.06, 0.21]]) L.push({ g: 'ico', det: 1, r: q, x, y, z, ry: q * 20, c: G.shade('#4b8a37', (q - 0.23) * 3) });
      return L;
    }),
    board: () => once('board', () => [{ w: 0.62, h: 0.03, d: 0.05, y: 0.99, c: '#6e4a28' }, { w: 0.05, h: 1.0, d: 0.04, x: -0.3, y: 0.5, z: 0.14, rx: -0.27, c: '#6e4a28' }, { w: 0.05, h: 1.0, d: 0.04, x: 0.3, y: 0.5, z: 0.14, rx: -0.27, c: '#6e4a28' }, { w: 0.6, h: 0.95, d: 0.02, y: 0.5, z: -0.13, rx: 0.26, c: '#3a2c1e' }]),
    pole: () => once('barber', () => { const L = [{ g: 'cyl', r: 0.1, h: 0.08, y: 0.42, seg: 10, c: '#c9ced2' }, { g: 'cyl', r: 0.1, h: 0.08, y: -0.42, seg: 10, c: '#c9ced2' }, { g: 'ico', det: 1, r: 0.09, y: 0.5, c: '#f4f4f0' }, { w: 0.05, h: 0.06, d: 0.2, y: 0.42, z: -0.12, c: '#8f979c' }, { w: 0.05, h: 0.06, d: 0.2, y: -0.42, z: -0.12, c: '#8f979c' }]; for (let i = 0; i < 9; i++) L.push({ g: 'cyl', r: 0.075, h: 0.086, y: -0.34 + i * 0.085, seg: 10, open: 1, c: ['#d2302a', '#f7f7f4', '#2458a8'][i % 3] }); return L; }),
    // עמוד תאורה עירוני עם זרוע מעל הכביש. z = לכיוון הכביש
    bollard: () => once('bollard', () => [{ g: 'cyl', r: 0.065, h: 0.82, y: 0.41, seg: 8, c: '#4b5157' }, { g: 'cyl', r: 0.08, h: 0.05, y: 0.84, seg: 8, c: '#6a7177' }, { g: 'cyl', r: 0.069, h: 0.09, y: 0.68, seg: 8, open: 1, c: '#f0c22e' }, { g: 'cyl', r: 0.1, h: 0.04, y: 0.02, seg: 8, c: '#3a3f44' }]),
    elec: (v) => once('elec' + v, () => { const c = v ? '#8f9a8c' : '#b9bdb8', L = [{ w: 1.0, h: 0.14, d: 0.42, y: 0.07, c: '#8e8a82' }, { w: 0.94, h: 1.15, d: 0.36, y: 0.71, c }, { w: 1.0, h: 0.05, d: 0.42, y: 1.31, c: G.shade(c, -0.2) }, { w: 0.012, h: 1.05, d: 0.01, y: 0.71, z: 0.182, c: '#3a3f44' }, { w: 0.03, h: 0.12, d: 0.03, x: 0.06, y: 0.75, z: 0.19, c: '#2b2f33' }, { w: 0.16, h: 0.14, d: 0.008, x: -0.24, y: 0.98, z: 0.183, c: '#ffd21f' }, { w: 0.05, h: 0.09, d: 0.008, x: -0.24, y: 0.98, z: 0.188, rz: 0.4, c: '#1c1c1c' }]; for (let i = 0; i < 5; i++) L.push({ w: 0.3, h: 0.014, d: 0.01, x: 0.25, y: 0.3 + i * 0.04, z: 0.183, c: '#4a4f52' }); return L; }),
    bike: (v) => once('bicycle' + v, () => {
      const c = ['#c0322a', '#2b6fb0', '#2f8f5e', '#26282c'][v % 4], L = [];
      const tube = (x1, y1, x2, y2, q, k) => { const l = Math.hypot(x2 - x1, y2 - y1); L.push({ w: l, h: q, d: q, x: (x1 + x2) / 2, y: (y1 + y2) / 2, rz: Math.atan2(y2 - y1, x2 - x1), c: k || c }); };
      for (const x of [-0.52, 0.52]) { L.push({ g: 'tor', r: 0.32, t: 0.02, ts: 4, seg: 16, x, y: 0.34, c: '#1d1f22' }); for (let i = 0; i < 4; i++) L.push({ w: 0.62, h: 0.007, d: 0.007, x, y: 0.34, rz: (i * Math.PI) / 4, c: '#c9ced2' }); }
      tube(-0.52, 0.34, -0.12, 0.34, 0.028); tube(-0.12, 0.34, -0.22, 0.85, 0.032); tube(-0.2, 0.74, 0.36, 0.78, 0.034); tube(-0.12, 0.34, 0.38, 0.72, 0.034); tube(-0.52, 0.34, -0.2, 0.74, 0.024); tube(0.52, 0.34, 0.34, 0.95, 0.03, '#aab2b8');
      L.push({ w: 0.24, h: 0.05, d: 0.13, x: -0.24, y: 0.89, c: '#1d1f22' }, { w: 0.03, h: 0.03, d: 0.5, x: 0.33, y: 0.97, c: '#2b2f33' }, { w: 0.03, h: 0.2, d: 0.012, x: -0.12, y: 0.34, z: 0.06, rz: 0.5, c: '#8f979c' }, { g: 'cyl', r: 0.08, h: 0.012, x: -0.12, y: 0.34, z: 0.035, rx: Math.PI / 2, seg: 10, c: '#8f979c' });
      return L;
    }),
    kick: (v) => once('kick' + v, () => { const c = ['#2f9e6a', '#e0762a'][v % 2], L = [{ w: 0.75, h: 0.06, d: 0.15, y: 0.15, c: '#26282c' }, { w: 0.6, h: 0.012, d: 0.12, y: 0.186, c }, { w: 0.05, h: 1.0, d: 0.05, x: 0.44, y: 0.63, rz: 0.12, c }, { w: 0.04, h: 0.04, d: 0.46, x: 0.38, y: 1.13, c: '#1d1f22' }, { w: 0.05, h: 0.05, d: 0.07, x: 0.4, y: 1.17, c: '#8fd0e0' }]; for (const x of [-0.42, 0.5]) L.push({ g: 'cyl', r: 0.1, h: 0.045, x, y: 0.1, rx: Math.PI / 2, seg: 12, c: '#17181a' }, { g: 'cyl', r: 0.045, h: 0.05, x, y: 0.1, rx: Math.PI / 2, seg: 8, c: '#9aa2a8' }); return L; }),
    // סככת תחנה: 4 מטר לאורך הכביש, הפתח (z+) אל הכביש
    shelter: () => once('shelter', () => {
      const m = '#3b4147', L = [{ w: 4.3, h: 0.07, d: 1.65, y: 2.5, z: 0.1, c: '#e9ecec' }, { w: 4.34, h: 0.14, d: 0.05, y: 2.48, z: 0.94, c: '#f2b900' }, { w: 4.2, h: 0.05, d: 0.06, y: 2.43, z: -0.62, c: m }, { w: 4.0, h: 0.09, d: 0.05, y: 0.32, z: -0.66, c: m }];
      for (const x of [-2.0, -0.67, 0.67, 2.0]) L.push({ w: 0.08, h: 2.48, d: 0.08, x, y: 1.24, z: -0.66, c: m });
      for (const x of [-1.335, 0, 1.335]) L.push({ w: 1.24, h: 1.85, d: 0.02, x, y: 1.36, z: -0.66, c: '#a3bcc4' }, { w: 1.24, h: 0.1, d: 0.026, x, y: 1.55, z: -0.66, c: '#dfe9ec' });
      for (const x of [-0.95, 0.2]) L.push({ w: 0.06, h: 0.44, d: 0.3, x, y: 0.22, z: -0.32, c: m });
      for (let i = 0; i < 4; i++) L.push({ w: 1.6, h: 0.035, d: 0.085, x: -0.38, y: 0.46, z: -0.46 + i * 0.1, c: i % 2 ? '#a87040' : '#95602f' });
      L.push({ w: 0.12, h: 2.05, d: 1.05, x: 2.0, y: 1.2, z: -0.05, c: '#2d3237' }, { g: 'cyl', r: 0.17, h: 0.6, x: -1.65, y: 0.36, z: -0.3, seg: 10, c: '#4a5157' }, { g: 'cyl', r: 0.18, h: 0.05, x: -1.65, y: 0.68, z: -0.3, seg: 10, c: '#2d3237' });
      return L;
    }),
    post: (h) => once('post' + h, () => [{ g: 'cyl', r: 0.035, h, y: h / 2, seg: 7, c: '#8f979c' }, { g: 'cyl', r: 0.07, h: 0.05, y: 0.025, seg: 8, c: '#6a7177' }]),
    // ציוד גגות
    ac: () => once('acunit', () => { const L = [{ w: 0.95, h: 0.66, d: 0.36, y: 0.45, c: '#dcdcd6' }, { w: 0.9, h: 0.1, d: 0.3, y: 0.06, c: '#77736a' }, { g: 'cyl', r: 0.25, h: 0.02, x: -0.14, y: 0.45, z: 0.18, rx: Math.PI / 2, seg: 12, c: '#4b4f52' }, { g: 'cyl', r: 0.07, h: 0.03, x: -0.14, y: 0.45, z: 0.185, rx: Math.PI / 2, seg: 8, c: '#c9c9c3' }]; for (let i = 0; i < 4; i++) L.push({ w: 0.2, h: 0.02, d: 0.01, x: 0.33, y: 0.3 + i * 0.08, z: 0.183, c: '#9a9a94' }); return L; }),
    dish: () => once('dish', () => [{ g: 'cyl', r: 0.03, h: 0.9, y: 0.45, seg: 6, c: '#8f979c' }, { g: 'cyl', r: 0.42, r2: 0.12, h: 0.13, y: 0.98, z: 0.1, rx: 1.05, seg: 14, c: '#e4e4de' }, { w: 0.02, h: 0.02, d: 0.42, y: 1.02, z: 0.32, rx: -0.5, c: '#77736a' }, { w: 0.07, h: 0.07, d: 0.09, y: 1.14, z: 0.5, c: '#3a3f44' }]),
    tank: () => once('watertank', () => [{ g: 'cyl', r: 0.52, h: 1.0, y: 0.95, seg: 12, c: '#2b2d30' }, { g: 'cyl', r: 0.2, r2: 0.52, h: 0.16, y: 1.53, seg: 12, c: '#3a3d40' }, { g: 'cyl', r: 0.17, h: 0.07, y: 1.63, seg: 10, c: '#1d1f22' }, { w: 1.1, h: 0.07, d: 1.1, y: 0.42, c: '#8a867c' }, { w: 0.08, h: 0.4, d: 1.0, x: -0.45, y: 0.2, c: '#77736a' }, { w: 0.08, h: 0.4, d: 1.0, x: 0.45, y: 0.2, c: '#77736a' }, { g: 'cyl', r: 0.535, h: 0.03, y: 0.75, seg: 12, open: 1, c: '#4a4d50' }, { g: 'cyl', r: 0.535, h: 0.03, y: 1.15, seg: 12, open: 1, c: '#4a4d50' }]),
    antenna: () => once('antenna', () => { const L = [{ w: 0.04, h: 2.4, d: 0.04, y: 1.2, c: '#8f979c' }, { w: 1.0, h: 0.025, d: 0.025, y: 2.2, c: '#aab2b8' }]; for (let i = 0; i < 6; i++) L.push({ w: 0.02, h: 0.02, d: 0.55 - i * 0.05, x: -0.45 + i * 0.18, y: 2.2, c: '#aab2b8' }); return L; }),
  };

  const X = (G.SHOPFX = { K, materials });
  X.FLOOR_FIX = FLOOR_FIX;
  // עמוד תאורה: הגולה (פס ה־LED) בקצה הזרוע, במקום שבו js/city.js מצייר את הנורה
  X.LAMP = { arm: 1.35, y: 5.02 };
  X.lampGeo = () => {
    const t = tpl([{ w: 0.34, h: 0.3, d: 0.34, y: 0.15, c: '#4a4f55' }, { g: 'cyl', r: 0.055, r2: 0.09, h: 4.9, y: 2.6, seg: 8, c: '#59616a' }, { g: 'cyl', r: 0.1, h: 0.5, y: 0.7, seg: 8, c: '#4a5159' },
      { w: 0.055, h: 0.055, d: 1.1, y: 5.08, z: 0.52, rx: -0.07, c: '#59616a' }, { w: 0.03, h: 0.03, d: 0.62, y: 4.86, z: 0.27, rx: -0.6, c: '#59616a' }, { w: 0.26, h: 0.08, d: 0.72, y: 5.1, z: 1.3, c: '#3f464d' }, { w: 0.14, h: 0.05, d: 0.4, y: 5.16, z: 1.25, c: '#59616a' }]);
    return geoOf({ p: { a: t.p, n: t.p.length }, n: { a: t.n, n: t.n.length }, c: { a: t.c, n: t.c.length } });
  };
  X.bulbGeo = () => new T.BoxGeometry(0.2, 0.035, 0.6);
  // דוד שמש: שני קולטים משופעים, מכל שוכב ומעמד
  X.solarGeo = () => {
    const t = tpl([{ w: 0.92, h: 0.06, d: 1.55, x: -0.48, y: 0.55, z: 0.35, rx: 0.6, c: '#9aa2a8' }, { w: 0.84, h: 0.02, d: 1.45, x: -0.48, y: 0.59, z: 0.37, rx: 0.6, c: '#16294a' }, { w: 0.92, h: 0.06, d: 1.55, x: 0.48, y: 0.55, z: 0.35, rx: 0.6, c: '#9aa2a8' }, { w: 0.84, h: 0.02, d: 1.45, x: 0.48, y: 0.59, z: 0.37, rx: 0.6, c: '#1b3158' },
      { g: 'cyl', r: 0.29, h: 1.35, y: 1.3, z: -0.55, rz: Math.PI / 2, seg: 9, c: '#efefea' }, { w: 0.06, h: 1.1, d: 0.06, x: -0.5, y: 0.52, z: -0.5, c: '#80868b' }, { w: 0.06, h: 1.1, d: 0.06, x: 0.5, y: 0.52, z: -0.5, c: '#80868b' }]);
    return geoOf({ p: { a: t.p, n: t.p.length }, n: { a: t.n, n: t.n.length }, c: { a: t.c, n: t.c.length } });
  };

  // ================= תכנון: מיקומים לכל העיר (אקראיות נפרדת) =================
  X.plan = function (C) {
    loadXS();
    const { W, roads, isFree, nearestRoad, tileAt, tiles } = C, keep = [];
    let rs = G.rng(80177);
    for (const set of [W.spots || {}, W.places || {}])
      for (const k in set) for (const p of Array.isArray(set[k]) ? set[k] : [set[k]]) if (p && p.x !== undefined) keep.push(p);
    const okK = (x, z, d) => !keep.some((p) => Math.hypot(p.x - x, p.z - z) < (d || 7.5));
    let mute = false; // חזרה יבשה: אותה צריכת אקראיות בלי להניח כלום
    const add = (x, z, it) => { if (mute) return; const t = tileAt(x, z); (t.fx || (t.fx = [])).push(it); };
    const it = (k, x, z, a, v, o) => add(x, z, Object.assign({ k, x, z, a, v: v || 0 }, o));

    // ---------- דוכנים לפני החנויות: צמוד לקיר, המדרכה עצמה נשארת פנויה ----------
    const XD = [];
    const circ = (x, z, r) => { if (!mute) W.addCircle(x, z, r); };
    const dress = (s) => {
      const e = s.e, f = frameAt(e.mx, e.mz, e.nx, e.nz), a = Math.atan2(e.nx, e.nz), k = s.k = s.sig && !mute ? s.sig.k : C.SHOPS.indexOf(s.kind), H = s.fl / 2;
      const v0 = (rs() * 3) | 0;
      if (!s.row) s.v = v0;
      s.aw = k === 3 ? rs() < 0.25 : rs() < 0.72;
      // פריט במרחק o מהקיר: רדיוס r פנוי, ולפחות 2 מטר בינו לבין שפת הכביש
      const place = (kind, u, o, r, v, opt) => {
        if (Math.abs(u) + r > H + 0.3) return false;
        const [x, , z] = V(f, u, 0, o);
        if (!isFree(x, z, r) || !okK(x, z)) return false;
        const q = nearestRoad(x, z, 16);
        if (q && q.d - r - q.seg.w / 2 < 1.95) return false;
        it(kind, x, z, a, v, Object.assign({ s: k }, opt));
        circ(x, z, r * 0.92);
        return true;
      };
      const both = (from, step, fn) => { for (let u = from, i = 0; u < H - 0.4; u += step) for (const sd of [1, -1]) fn(sd * u, i++); };
      // הדלת: מכאן נכנסים פנימה (js/shopin.js)
      if (s.sig && s.sig.aw !== undefined) s.aw = s.sig.aw;
      const xd = k > 11 && s.sig && G.SHOPX && G.SHOPX.DOOR[s.sig.n]; // חנות מיוחדת: הפנים ב־js/shopx.js. נאספות בנפרד כדי שהמספור של החנויות הוותיקות בשמירה לא יזוז
      if (!mute && xd) XD.push({ x: e.mx + e.nx * 1.15, z: e.mz + e.nz * 1.15, k: xd[0], m: xd[1], v: s.v, name: s.sig.n, kind: s.sig.n, c: s.sig.c });
      if (!mute && k < 12) (W.shopDoors || (W.shopDoors = [])).push({ x: e.mx + e.nx * 1.15, z: e.mz + e.nz * 1.15, k, v: s.v, name: s.sig ? s.sig.n : K[k].names[s.v], kind: K[k].n, c: s.sig ? s.sig.c : K[k].c });
      const side = rs() < 0.5 ? 1 : -1;
      if (k === 9) both(1.75, 1.3, (u, i) => place('veg', u, 0.52, 0.46, i + s.v));
      else if (k === 5) both(1.6, 1.05, (u, i) => place('flowers', u, 0.45, 0.4, i + s.v));
      else if (k === 3) both(2.3, 2.3, (u, i) => place('table', u, 0.75, 0.6, s.v, { umb: !s.aw }));
      else if (k === 2) { place('fridge', side * 1.45, 0.4, 0.34); both(2.3, 0.75, (u, i) => i < 5 && place('crates', u, 0.36, 0.3, i + s.v)); }
      else if (k === 4) { place('books', side * 1.75, 0.45, 0.4); place('books', -side * 1.75, 0.45, 0.4); }
      else if (k === 0 || k === 1 || k === 7 || k === 11) { place('table', side * 2.3, 0.7, 0.58, s.v); if (rs() < 0.5) place('table', -side * 2.4, 0.7, 0.58, s.v); }
      if (k !== 9 && k !== 5 && rs() < 0.6) place('board', -side * 1.45, 0.72, 0.32);
      if (k !== 9 && rs() < 0.45) for (const q of [1, -1]) place('planter', q * (H - 0.35), 0.4, 0.26, s.v);
      // אופניים וקורקינטים שעונים ליד הקצה
      if (rs() < 0.45) {
        const [x, , z] = V(f, side * (H + 1.0), 0, 0.42), kd = rs() < 0.6 ? 'bike' : 'kick', q = nearestRoad(x, z, 16);
        if (isFree(x, z, 0.38) && okK(x, z) && !(q && q.d - q.seg.w / 2 < 2.3)) { it(kd, x, z, a, (rs() * 4) | 0); circ(x, z, 0.34); }
      }
      // עמודונים על שפת המדרכה
      const rd = nearestRoad(e.mx, e.mz, 16, (o) => o.cls === 'major');
      if (rd && rs() < 0.4) {
        const sg = (e.mx - rd.x) * -rd.dz + (e.mz - rd.z) * rd.dx > 0 ? 1 : -1;
        for (let u = -H; u <= H; u += 1.9) {
          const x = rd.x + rd.dx * u - rd.dz * sg * (rd.seg.w / 2 + 0.38), z = rd.z + rd.dz * u + rd.dx * sg * (rd.seg.w / 2 + 0.38);
          // בעיקול או מול רחוב צדדי הקו הישר סוטה מהמדרכה — מדלגים
          const qr = nearestRoad(x, z, 16);
          if (!qr || Math.abs(qr.d - qr.seg.w / 2 - 0.38) > 0.2) continue;
          if (!isFree(x, z, 0.25) || !okK(x, z)) continue;
          it('bollard', x, z, 0);
          circ(x, z, 0.12);
        }
      }
    };
    // שלט לפי הרחוב האמיתי: החנות נשארת במקומה, מתחלפים הסוג, השם והצבעים. האקראיות של שאר העיר לא זזה
    const real = (s) => {
      const i = XS.findIndex((q) => Math.abs(q.z - s.e.mz) < 2.6 && s.e.nx * q.e2 > 0.3 && Math.abs(s.e.mx - q.x) < 45);
      if (i < 0) return dress(s);
      const own = G.rng(4400 + i), keep = rs;
      mute = true; dress(s); mute = false;
      s.sig = XS[i]; s.si = i; rs = own; dress(s); rs = keep;
      // הבליטה הצבעונית לפי השלט
      s.v = i % 2 ? 2 : 0;
    };
    for (const t of [...tiles.values()]) for (const s of t.shops) (XS.length ? real : dress)(s);

    // ---------- לאורך הכבישים: תחנות, ארונות חשמל, מכסים וסבכות ----------
    const stops = [];
    for (const rd of roads) {
      if (rd.cls === 'path' || rd.t === 'service') continue;
      let acc = 0, nB = 60 + rs() * 120, nM = 8 + rs() * 25, nD = 12 + rs() * 20, nE = 25 + rs() * 90, nK = 40 + rs() * 160;
      for (let i = 0; i < rd.pts.length - 1; i++) {
        const [ax, az] = rd.pts[i], [bx1, bz1] = rd.pts[i + 1], L = Math.hypot(bx1 - ax, bz1 - az);
        if (L < 0.1) continue;
        const ux = (bx1 - ax) / L, uz = (bz1 - az) / L, ra = Math.atan2(ux, uz);
        const at = (s, o) => [ax + ux * s - uz * o, az + uz * s + ux * o];
        for (; nM < acc + L; nM += 32 + rs() * 40) { const [x, z] = at(nM - acc, (rs() < 0.5 ? 1 : -1) * rd.w * 0.22); it('man', x, z, ra); }
        for (; nD < acc + L; nD += 38 + rs() * 30) for (const sd of [1, -1]) { const o = sd * (rd.w / 2 - 0.3), [x, z] = at(nD - acc, o), q = nearestRoad(x, z, 12, (p) => p.rd !== rd); if (!q || q.d > q.seg.w / 2 + 0.6) it('drain', x, z, ra + Math.PI / 2); }
        for (; nE < acc + L; nE += 110 + rs() * 120) {
          const sd = rs() < 0.5 ? 1 : -1, [x, z] = at(nE - acc, sd * (rd.w / 2 + 2.75));
          if (isFree(x, z, 0.6) && okK(x, z)) { it('elec', x, z, Math.atan2(uz * sd, -ux * sd), rs() < 0.5 ? 1 : 0); W.addCircle(x, z, 0.48); }
        }
        for (; nK < acc + L; nK += 130 + rs() * 160) {
          const sd = rs() < 0.5 ? 1 : -1, n = 1 + ((rs() * 3) | 0), kd = rs() < 0.5 ? 'kick' : 'bike';
          for (let j = 0; j < n; j++) { const [x, z] = at(nK - acc + j * 0.75, sd * (rd.w / 2 + 2.55)); if (nK - acc + j < L && isFree(x, z, 0.55) && okK(x, z)) { it(kd, x, z, ra + 0.25, j + ((rs() * 3) | 0)); W.addCircle(x, z, 0.36); } }
        }
        // דרך רמתיים: התחנות האמיתיות מהמפה (js/landmarks.js); זזים קצת לאורך הכביש אם המקום תפוס
        if (rd.split && G.LANDMARKS && G.LANDMARKS.ramStops) {
          for (const [Z, e] of G.LANDMARKS.ramStops) {
            if (e !== (uz > 0 ? -1 : 1)) continue;
            const s0 = (Z - az) / uz, w = rd.w / 2;
            if (s0 < 0 || s0 > L) continue;
            let done = false;
            for (let k = 0; k < 40 && !done; k++) {
              const s = s0 + ((k & 1 ? 1 : -1) * ((k + 1) >> 1)), [x, z] = at(s, w + 2.95);
              if (s < 9 || s > L - 11 || !okK(x, z, 5)) continue;
              let ok = true;
              for (const q of [-2.2, -1.1, 0, 1.1, 2.2]) for (const o of [2.35, 3.4]) if (ok && !isFree(...at(s + q, w + o), 0.25)) ok = false;
              if (!ok) continue;
              done = true;
              stops.push([x, z, 1]);
              const a = Math.atan2(uz, -ux), f = frameA(x, z, a), pp = at(s, w + 0.6), q = V(f, -2.75, 0, Math.hypot(pp[0] - x, pp[1] - z));
              it('stop', x, z, a, stops.length, { px: q[0], pz: q[2], name: rd.name });
              for (const o of [-1.7, -0.6, 0.5, 1.6]) { const c = V(f, o, 0, -0.42); W.addCircle(c[0], c[2], 0.42); }
              { const c = V(f, 2.0, 0, 0.1); W.addCircle(c[0], c[2], 0.4); }
              W.addCircle(q[0], q[2], 0.1);
            }
          }
        } else if (rd.cls === 'major' && rd.t !== 'trunk' && !/_link/.test(rd.t))
          for (; nB < acc + L; nB += 45) {
            // הצד שבו נוסעים לאורך הכביש (נהיגה מימין)
            const s = nB - acc, sd = rs() < 0.5 || rd.oneway ? 1 : -1, w = rd.w / 2, [x, z] = at(s, sd * (w + 2.95)); // בחד־סטרי: רק בצד ימין, לא על אי התנועה
            if (s < 4 || s > L - 4 || stops.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] === sd ? 330 : 60))) continue;
            let ok = okK(x, z, 9);
            for (const q of [-2.2, -1.1, 0, 1.1, 2.2]) for (const o of [2.35, 3.5]) if (ok && !isFree(...at(s + q, sd * (w + o)), 0.35)) ok = false;
            const n2 = nearestRoad(x, z, 16, (p) => p.rd !== rd && p.rd.name !== rd.name);
            if (!ok || (n2 && n2.d < n2.seg.w / 2 + 6) || !isFree(...at(s - 2.7, sd * (w + 0.55)), 0.3)) continue;
            stops.push([x, z, sd]);
            const a = Math.atan2(uz * sd, -ux * sd), f = frameA(x, z, a);
            const pp = at(s, sd * (w + 0.6)), q = V(f, -2.75, 0, Math.hypot(pp[0] - x, pp[1] - z));
            it('stop', x, z, a, stops.length, { px: q[0], pz: q[2], name: rd.name });
            for (const o of [-1.7, -0.6, 0.5, 1.6]) { const c = V(f, o, 0, -0.42); W.addCircle(c[0], c[2], 0.42); }
            { const c = V(f, 2.0, 0, 0.1); W.addCircle(c[0], c[2], 0.4); }
            W.addCircle(q[0], q[2], 0.1);
            nB += 90;
          }
        acc += L;
      }
    }
    W.busStops = stops;

    // ---------- שלטי רחוב בצמתים: השם האמיתי מהמפה ----------
    const nodes = new Map();
    for (const rd of roads) {
      if (rd.cls === 'path' || rd.t === 'service' || !rd.name || !/[א-ת]/.test(rd.name)) continue;
      rd.pts.forEach((p, i) => {
        const k = Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2), L = nodes.get(k) || nodes.set(k, []).get(k);
        for (const j of [i - 1, i + 1]) { const q = rd.pts[j]; if (!q) continue; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 0.5) L.push({ rd, x: p[0], z: p[1], dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l }); }
      });
    }
    const signs = W.streetSigns = [];
    for (const L of nodes.values()) {
      if (L.length < 2 || !L.some((o) => o.rd.name !== L[0].rd.name)) continue;
      let done = false;
      for (const A of L) { if (done) break; for (const Bq of L) {
        if (done || A.rd.name >= Bq.rd.name) continue;
        const sn = Math.abs(A.dx * Bq.dz - A.dz * Bq.dx);
        if (sn < 0.5) continue;
        const ka = (Bq.rd.w / 2 + 0.75) / sn, kb = (A.rd.w / 2 + 0.75) / sn, x = A.x + A.dx * ka + Bq.dx * kb, z = A.z + A.dz * ka + Bq.dz * kb;
        const key = A.rd.name + '|' + Bq.rd.name;
        if (!isFree(x, z, 0.3) || !okK(x, z, 4) || signs.some((p) => p.key === key && Math.hypot(p.x - x, p.z - z) < 45)) continue;
        const s = { key, x, z, p: [[A.rd.name, A.rd.ne, Math.atan2(-A.dz, A.dx)], [Bq.rd.name, Bq.rd.ne, Math.atan2(-Bq.dz, Bq.dx)]] };
        signs.push(s);
        it('street', x, z, 0, 0, { p: s.p });
        W.addCircle(x, z, 0.08);
        done = true;
      } }
    }
    // שורות החנויות ברחוב הראשי: אחרונות, במחולל אקראי משלהן
    rs = G.rng(80178);
    for (const { t, s } of C.extra || []) { t.shops.push(s); (XS.length ? real : dress)(s); }
    if (XD.length) W.shopDoors = (W.shopDoors || []).concat(XD);
  };

  // רחבה מרוצפת מקיר החנות ועד המדרכה: ארבע פינות [x, z]
  X.apron = function (s, q) {
    const e = s.e, f = frameAt(e.mx, e.mz, e.nx, e.nz), H = s.fl / 2 + 0.6, d = Math.min(s.row ? 16 : 7, q.d - q.seg.w / 2 - 2.2);
    if (d < 0.3) return null;
    return [[-H, d], [H, d], [H, 0], [-H, 0]].map((p) => { const v = V(f, p[0], 0, p[1]); return [v[0], v[2]]; });
  };

  // ================= טקסט על שלטי רחוב: אות = מרובע מהאטלס =================
  function layout(s) {
    // עברית מימין לשמאל; מספרים ולועזית נשארים בכיוונם
    const he = /[א-ת]/.test(s);
    let out = [...s].filter((c) => c === ' ' || gl[c]);
    if (he) {
      const L = [];
      let run = [];
      for (const c of out.reverse()) { if (/[0-9A-Za-z.]/.test(c)) run.unshift(c); else { L.push(...run); run = []; L.push(c === '(' ? ')' : c === ')' ? '(' : c); } }
      out = L.concat(run);
    }
    return out;
  }
  const widthOf = (L, h) => L.reduce((s, c) => s + (c === ' ' ? 0.26 * h : gl[c].w * h), 0);
  function text(b, f, L, x, y, z, h, maxW, lit) {
    let w = widthOf(L, h), k = 1;
    if (w > maxW) k = maxW / w;
    x -= (w * k) / 2;
    for (const c of L) {
      if (c === ' ') { x += 0.26 * h * k; continue; }
      const q = gl[c].w * h * k;
      quad(b, f, [[x, y - h / 2, z], [x + q, y - h / 2, z], [x + q, y + h / 2, z], [x, y + h / 2, z]], [0, 0, 1], '#ffffff', gl[c].r, lit);
      x += q;
    }
  }
  function streetPlate(b, x, z, ry, y, he, en) {
    const L = layout(he), E = en ? layout(en) : [], w = G.clamp(Math.max(widthOf(L, 0.2), widthOf(E, 0.105)) + 0.14, 0.85, 1.75), h = 0.36;
    for (const s of [0, Math.PI]) {
      const f = frameA(x, z, ry + s), c = s ? -w / 2 - 0.05 : w / 2 + 0.05;
      // מסגרת לבנה, לוח כחול ועליו האותיות
      quad(b, f, [[c - w / 2, y - h / 2, 0.02], [c + w / 2, y - h / 2, 0.02], [c + w / 2, y + h / 2, 0.02], [c - w / 2, y + h / 2, 0.02]], [0, 0, 1], '#ffffff', rect.white, 0.35);
      const m = 0.016;
      quad(b, f, [[c - w / 2 + m, y - h / 2 + m, 0.024], [c + w / 2 - m, y - h / 2 + m, 0.024], [c + w / 2 - m, y + h / 2 - m, 0.024], [c - w / 2 + m, y + h / 2 - m, 0.024]], [0, 0, 1], '#ffffff', rect.blue, 0.35);
      text(b, f, L, c, y + (E.length ? 0.06 : 0), 0.029, 0.2, w - 0.1, 0.35);
      if (E.length) text(b, f, E, c, y - 0.1, 0.029, 0.105, w - 0.1, 0.35);
    }
  }
  // מספר בית: לוח כחול עם ספרות לבנות (f = מסגרת הקיר)
  X.houseNo = function (b, f, x, y, z, n) {
    quad(b, f, [[x - 0.17, y - 0.12, z], [x + 0.17, y - 0.12, z], [x + 0.17, y + 0.12, z], [x - 0.17, y + 0.12, z]], [0, 0, 1], '#ffffff', rect.blue, 0.4);
    text(b, f, [...String(n)], x, y, z + 0.006, 0.2, 0.28, 0.4);
  };

  // ================= גאומטריה לאריח =================
  X.frame = frameAt;
  let scr = null;
  // late: עבודה שנדחית עד שהשחקן מתקרב (פרטים קטנים)
  X.start = () => { materials(); scr = scr || { front: Buf(), sign: Buf(), near: Buf(), far: Buf(), ground: Buf() }; for (const k in scr) reset(scr[k]); return Object.assign({ late: [] }, scr); };
  // חזית חנות: דלת במרכז, חלונות ראווה משני הצדדים, מסגרות בולטות, שלט קופסה ושלט צד
  X.shop = function (o, s, topH) {
    const e = s.e, f = frameAt(e.mx, e.mz, e.nx, e.nz), k = s.k, q = s.sig ? { c: s.sig.aw2 || s.sig.c, d: K[k].d } : K[k], room = k > 11 ? 2 : k, H = s.fl / 2, z = 0.07;
    const pane = (nm, x0, x1) => {
      const r = rect[nm + k];
      quad(o.front, f, [[x0, 0, z], [x1, 0, z], [x1, HF, z], [x0, HF, z]], [0, 0, 1], null, r, undefined, [[x0, 0, room], [x1, 0, room], [x1, HF, room], [x0, HF, room]]);
    };
    const dw = Math.min(0.9, H - 0.4);
    pane('D', -dw, dw);
    const S = H - dw - 0.06, plan = S < 0.75 ? [] : S < 1.8 ? ['B'] : S < 2.45 ? ['B', 'B'] : S < 3.7 ? ['A'] : S < 4.9 ? ['a', 'B'] : ['A', 'a'];
    const tot = plan.reduce((a, n) => a + (n === 'B' ? Wd.B : Wd.A), 0);
    const post = (x, w, d) => bx(o.far, f, x, HF / 2, d / 2, w, HF, d, q.d);
    for (const sd of [1, -1]) {
      let x = dw + 0.06;
      post(sd * (dw + 0.03), 0.09, 0.16);
      plan.forEach((n, i) => {
        // בצד השני מתחילים מהחלון האחר, כדי שהחזית לא תהיה סימטרית
        const nm = sd < 0 && n !== 'B' ? (n === 'A' ? 'a' : 'A') : n, w = (S * (n === 'B' ? Wd.B : Wd.A)) / tot;
        pane(nm, sd > 0 ? x : -x - w, sd > 0 ? x + w : -x);
        x += w;
        if (i < plan.length - 1) post(sd * x, 0.06, 0.13);
      });
      if (plan.length) bx(o.far, f, sd * (dw + 0.06 + S / 2), 0.5, 0.14, S, 0.05, 0.14, '#c9c6be');
      post(sd * (H + 0.02), 0.16, 0.2);
    }
    bx(o.far, f, 0, 0.03, 0.22, dw * 2, 0.06, 0.44, '#a9a49a');
    // קורה לכל האורך, ועליה שלט קופסה
    const y0 = HF + 0.02, sh = Math.min(0.86, Math.max(0.62, topH - y0 - 0.05)), sw = Math.min(s.fl, sh * 6.31), W1 = rect.white, sc = s.sig ? G.shade(s.sig.c, -0.15) : s.v === 1 ? '#efe9da' : G.shade(q.c, s.v === 2 ? -0.62 : -0.2);
    bx(o.sign, f, 0, y0 + sh / 2, 0.08, s.fl + 0.1, sh - 0.04, 0.16, G.shade(q.d, 0.08), W1, 0);
    const r = rect[s.sig ? 'X' + s.si : 'S' + k + '_' + s.v], zf = 0.31;
    quad(o.sign, f, [[-sw / 2, y0, zf], [sw / 2, y0, zf], [sw / 2, y0 + sh, zf], [-sw / 2, y0 + sh, zf]], [0, 0, 1], '#ffffff', r, s.v === 1 ? 0.55 : 1);
    bx(o.sign, f, 0, y0 + sh / 2, 0.235, sw + 0.04, sh + 0.04, 0.15, sc, W1, 0.35, true);
    bx(o.sign, f, 0, y0 + sh / 2, 0.29, sw + 0.04, sh + 0.04, 0.03, sc, W1, 0.35);
    // שלט צד בולט מהקיר, נראה מאורך הרחוב
    if (topH > 5 && s.v !== 1 && k < 12) {
      const sx = (s.v ? 1 : -1) * (H - 0.35), y = y0 + sh + 0.62, L = rect['L' + k];
      bx(o.far, f, sx, y + 0.36, 0.45, 0.04, 0.04, 0.9, '#33373c');
      quad(o.sign, f, [[sx + 0.05, y - 0.38, 0.9], [sx + 0.05, y - 0.38, 0.14], [sx + 0.05, y + 0.38, 0.14], [sx + 0.05, y + 0.38, 0.9]], [1, 0, 0], '#ffffff', L, 1);
      quad(o.sign, f, [[sx - 0.05, y - 0.38, 0.14], [sx - 0.05, y - 0.38, 0.9], [sx - 0.05, y + 0.38, 0.9], [sx - 0.05, y + 0.38, 0.14]], [-1, 0, 0], '#ffffff', L, 1);
      for (const [a, b2, n, h1] of [[0.9, 0.9, [0, 0, 1], 0], [0.9, 0.14, [0, 1, 0], 1], [0.14, 0.9, [0, -1, 0], -1]]) {
        const P = h1 ? [[sx - 0.05, y + h1 * 0.38, a], [sx + 0.05, y + h1 * 0.38, a], [sx + 0.05, y + h1 * 0.38, b2], [sx - 0.05, y + h1 * 0.38, b2]] : [[sx - 0.05, y - 0.38, a], [sx + 0.05, y - 0.38, a], [sx + 0.05, y + 0.38, a], [sx - 0.05, y + 0.38, a]];
        quad(o.sign, f, P, n, G.shade(q.c, -0.3), W1, 0.2);
      }
    }
    if (k === 6) stamp(o.far, TPL.pole(), f, dw + 0.2, 1.75, 0.32);
    // סוכך משופע עם פסים, שוליים גליים וצד תחתון
    if (s.aw) {
      const n = Math.max(4, Math.round(s.fl / 0.55)), w = s.fl / n, yT = HF, yB = 2.28, zo = 1.15, zi = 0.16, nl = Math.hypot(yT - yB, zo - zi), ny = (zo - zi) / nl, nz = (yT - yB) / nl;
      for (let i = 0; i < n; i++) {
        const a = -H + i * w, b2 = a + w, c = i % 2 ? '#f4efe4' : q.c;
        quad(o.far, f, [[a, yB, zo], [b2, yB, zo], [b2, yT, zi], [a, yT, zi]], [0, ny, nz], c);
        quad(o.far, f, [[a, yT, zi], [b2, yT, zi], [b2, yB, zo], [a, yB, zo]], [0, -ny, -nz], G.shade(c, -0.25));
        for (const [v, m, col] of [[1, [0, 1, 2, 3, 4], c], [-1, [4, 3, 2, 1, 0], G.shade(c, -0.3)]]) {
          const P = [[a, yB], [a, yB - 0.13], [a + w / 2, yB - 0.21], [b2, yB - 0.13], [b2, yB]].map((p) => [p[0], p[1], zo + v * 0.004]), Q = m.map((j) => P[j]);
          quad(o.far, f, [Q[0], Q[1], Q[3], Q[4]], [0, 0, v], col);
          quad(o.far, f, [Q[1], Q[2], Q[3], Q[3]], [0, 0, v], col);
        }
      }
      for (const sd of [-1, 1]) bx(o.far, f, sd * (H - 0.05), 2.3, 0.62, 0.03, 0.03, 1.05, '#55595e');
    }
  };
  // דלת כניסה לבניין: זכוכית שדרכה רואים לובי, גגון, מדרגה, מנורה ומספר בית
  X.entry = function (o, x, z, e, v, no, lamp) {
    const f = frameAt(x, z, e.nx, e.nz), W1 = Wd.E / 2, zz = 0.05, kn = v % 2 ? 13 : 12;
    quad(o.front, f, [[-W1, 0, zz], [W1, 0, zz], [W1, HF, zz], [-W1, HF, zz]], [0, 0, 1], null, rect['E' + v], undefined, [[-W1, 0, kn], [W1, 0, kn], [W1, HF, kn], [-W1, HF, kn]]);
    for (const s of [-1, 1]) bx(o.far, f, s * (W1 + 0.05), HF / 2, 0.07, 0.12, HF, 0.14, '#d3ccbf');
    bx(o.far, f, 0, HF + 0.07, 0.5, Wd.E + 0.5, 0.12, 1.0, '#d5cec1');
    bx(o.far, f, 0, HF - 0.01, 0.99, Wd.E + 0.5, 0.05, 0.03, '#8f8a80');
    bx(o.far, f, 0, 0.05, 0.4, Wd.E + 0.3, 0.1, 0.8, '#bab4a8');
    o.late.push((q) => { bx(q.near, f, 0, HF - 0.03, 0.45, 0.3, 0.06, 0.3, '#fff3d0'); X.houseNo(q.sign, f, W1 + 0.38, 2.0, 0.03, no); });
  };
  X.pipe = (o, e, h, r, end) => {
    const f = frameAt(end ? e.bx : e.ax, end ? e.bz : e.az, e.nx, e.nz), s = (e.bx - e.ax) * f.ux + (e.bz - e.az) * f.uz > 0 === !end ? 1 : -1, x = s * 0.22;
    const c = r < 0.5 ? '#e2ddd2' : '#b9b4a8';
    bx(o.far, f, x, h / 2 + 0.1, 0.075, 0.09, h - 0.2, 0.09, c);
    o.late.push((q) => { for (let y = 1.4; y < h; y += 3.2) bx(q.near, f, x, y, 0.07, 0.14, 0.05, 0.12, '#8f8a80'); bx(q.near, f, x, 0.13, 0.14, 0.09, 0.09, 0.2, c); });
  };
  // כבלי תקשורת שנמתחו לאורך החזית, עם שקיעה קלה בין התפסים וירידה בפינה
  X.cable = (o, e, h, r) => o.late.push((q) => {
    const f = frameAt((e.ax + e.bx) / 2, (e.az + e.bz) / 2, e.nx, e.nz), y = h > 7.5 ? 6.62 : h - 0.32, n = Math.max(2, Math.round(e.L / 2.4)), w = (e.L - 0.3) / n, sd = r() < 0.5 ? -1 : 1, two = r() < 0.6;
    for (let i = 0; i < n; i++) {
      const x = -e.L / 2 + 0.15 + (i + 0.5) * w, s = 0.03 + r() * 0.05;
      bx(q.near, f, x - w / 3, y, 0.05, w / 3, 0.022, 0.022, '#1c1d20');
      bx(q.near, f, x, y - s, 0.055, w / 3, 0.022, 0.022, '#1c1d20');
      bx(q.near, f, x + w / 3, y, 0.05, w / 3, 0.022, 0.022, '#1c1d20');
      if (two) bx(q.near, f, x, y - 0.09, 0.05, w, 0.016, 0.016, '#d8d4ca');
    }
    const X0 = sd * (e.L / 2 - 0.5);
    bx(q.near, f, X0, (y + 1.5) / 2, 0.05, 0.03, y - 1.5, 0.025, '#1c1d20');
    bx(q.near, f, X0, 1.5, 0.1, 0.34, 0.44, 0.16, '#c6c8c4');
  });
  X.roof = function (o, b, x, z, r) {
    const f = frameA(x, z, ((r() * 4) | 0) * (Math.PI / 2) + 0.1), u = r();
    o.late.push((q) => stamp(q.near, u < 0.45 ? TPL.ac() : u < 0.65 ? TPL.dish() : u < 0.85 ? TPL.tank() : TPL.antenna(), f, 0, b.h, 0));
  };
  const flat = (b, f, w, d, y, r) => quad(b, f, [[-w / 2, y, d / 2], [w / 2, y, d / 2], [w / 2, y, -d / 2], [-w / 2, y, -d / 2]], [0, 1, 0], null, r);
  const BLOB = { veg: [1.7, 1.2], flowers: [1.3, 0.95], crates: [0.9, 0.7], fridge: [1.0, 0.85], table: [2.1, 1.1], books: [1.4, 0.8], planter: [0.7, 0.7], board: [0.9, 0.7], elec: [1.4, 0.8], bike: [1.7, 0.45], kick: [1.2, 0.4], bollard: [0.42, 0.42], stop: [4.8, 2.0], street: [0.35, 0.35] };
  X.props = function (o, L) {
    for (const p of L) {
      const f = frameA(p.x, p.z, p.a), k = p.k;
      if (k === 'man') { flat(o.ground, f, 0.78, 0.78, 0.052, rect.man); continue; }
      if (k === 'drain') { flat(o.ground, f, 0.8, 0.42, 0.052, rect.drain); continue; }
      flat(o.ground, f, BLOB[k][0], BLOB[k][1], 0.05, rect.blob);
      if (k === 'street') {
        stamp(o.near, TPL.post(3.1), f, 0, 0, 0);
        streetPlate(o.sign, p.x, p.z, p.p[0][2], 2.9, p.p[0][0], p.p[0][1]);
        streetPlate(o.sign, p.x, p.z, p.p[1][2], 2.42, p.p[1][0], p.p[1][1]);
      } else if (k === 'stop') {
        stamp(o.near, TPL.shelter(), f, 0, 0, 0);
        // כרזה משני צדי הדופן
        const A = rect['ad' + (p.v % 3)];
        for (const s of [1, -1]) quad(o.sign, f, s > 0 ? [[2.068, 0.3, 0.42], [2.068, 0.3, -0.52], [2.068, 2.1, -0.52], [2.068, 2.1, 0.42]] : [[1.932, 0.3, -0.52], [1.932, 0.3, 0.42], [1.932, 2.1, 0.42], [1.932, 2.1, -0.52]], [s, 0, 0], '#ffffff', A, 0.8);
        if (p.name) { const f2 = f, L2 = layout(p.name), w = Math.min(2.4, widthOf(L2, 0.2) + 0.2); quad(o.sign, f2, [[-w / 2, 2.36, 0.97], [w / 2, 2.36, 0.97], [w / 2, 2.6, 0.97], [-w / 2, 2.6, 0.97]], [0, 0, 1], '#ffffff', rect.blue, 0.5); text(o.sign, f2, L2, 0, 2.48, 0.976, 0.2, w - 0.1, 0.5); }
        // עמוד עם שלט צהוב, ניצב לכביש כדי שיראו אותו מהנסיעה
        const g = frameA(p.px, p.pz, p.a);
        stamp(o.near, TPL.post(3.0), g, 0, 0, 0);
        quad(o.sign, g, [[0.045, 2.0, 0.34], [0.045, 2.0, -0.34], [0.045, 3.0, -0.34], [0.045, 3.0, 0.34]], [1, 0, 0], '#ffffff', rect.bus, 0.5);
        quad(o.sign, g, [[-0.045, 2.0, -0.34], [-0.045, 2.0, 0.34], [-0.045, 3.0, 0.34], [-0.045, 3.0, -0.34]], [-1, 0, 0], '#ffffff', rect.bus, 0.5);
      } else if (k === 'table') stamp(o.near, TPL.table(p.v % 3, p.umb), f, 0, 0, 0);
      else if (k === 'board') {
        stamp(o.near, TPL.board(), f, 0, 0, 0);
        quad(o.sign, f, [[-0.29, 0.06, 0.285], [0.29, 0.06, 0.285], [0.29, 0.98, 0.035], [-0.29, 0.98, 0.035]], [0, 0.26, 0.965], '#ffffff', rect['P' + p.s], 0.1);
      } else stamp(o.near, TPL[k](k === 'veg' || k === 'elec' ? p.v % 2 : k === 'crates' ? p.v % 4 : k === 'flowers' ? p.v % 3 : p.v % 4), f, 0, 0, 0);
    }
  };
  X.geoOf = geoOf;
})();
