// משפחות הבניינים של העיר: שיכון על עמודים, בניין אבן, מגדל, תמ״א 38, משרדים, וילות, בתי ספר, בתי כנסת, תעשייה ומסחר.
// כל החזיתות יושבות על חומר אחד: אטלס תאים (4×3.2 מטר) + מאפיינים לקודקוד (סוגי חלונות, צבע הדגשה, חיפוי),
// כך שכל הקירות של אריח הם קריאת ציור אחת. js/city.js משתמש ב־G.BLDG אם הקובץ נטען.
(function () {
  'use strict';
  const G = window.G, T = THREE, ST = G.STREET;
  if (!ST || !ST.hook) return;
  const low = ST.low, FL = 3.2;

  // ================= אטלס תאי החזית =================
  // שורה = סוג פתח, 8 גרסאות לכל סוג. שקוף = הקיר עצמו. המידות במטרים, y כלפי מטה
  const R = { RES: 0, WIDE: 1, DOOR: 2, SMALL: 3, STAIR: 4, TALL: 5, RIBBON: 6, CURTAIN: 7, ARCH: 8, CLERE: 9, ROLLER: 10, LOGGIA: 11, PILOTIS: 12, SCHOOL: 13, LOBBY: 14, BLANK: 15 };
  const NC = 8, NR = 15, PX = low ? 32 : 64, CPW = 4 * PX, CPH = Math.floor(FL * PX);
  // המלבן השקוע של כל סוג: x0, y0, x1, y1 (מטרים, y כלפי מטה) ועומק השקע
  const RC = [
    [1, 0.8, 3, 2.4, 0.24], [0.5, 0.8, 3.5, 2.35, 0.2], [0.7, 0.72, 3.3, 3.12, 0.22], [1.45, 0.8, 2.55, 1.75, 0.2], [1.1, 0, 2.9, 3.2, 0.16],
    [1.15, 0.5, 2.85, 2.95, 0.22], [0, 0.65, 4, 2.5, 0.12], [0, 0, 4, 3.2, 0], [1.25, 0.55, 2.75, 2.75, 0.3], [0.2, 0.5, 3.8, 1.35, 0.12],
    [0.3, 0.45, 3.7, 3.2, 0.25], [0.15, 0.42, 3.85, 3.2, 1.25], [0.22, 0.4, 3.78, 3.2, 4.2], [0.3, 0.65, 3.7, 2.35, 0.22], [0.08, 0.3, 3.92, 3.2, 0.3],
  ];
  const box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const hatch = (g, x, y, w, h, step, th, c) => { g.fillStyle = c; for (let k = y + step * 0.5; k < y + h; k += step) g.fillRect(x, k, w, th); };
  function glass(g, x, y, w, h, o) {
    const q = g.createLinearGradient(x, y, x + w * 0.4, y + h);
    const c = o === 1 ? ['#a9c6d6', '#5d8098', '#2c4256'] : o === 2 ? ['#8fb4d4', '#54789c', '#31506f'] : ['#9dbdd8', '#4d6a88', '#22303f'];
    q.addColorStop(0, c[0]); q.addColorStop(0.45, c[1]); q.addColorStop(1, c[2]);
    g.fillStyle = q;
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.1)';
    g.beginPath(); g.moveTo(x + w * 0.12, y + h); g.lineTo(x + w * 0.5, y); g.lineTo(x + w * 0.68, y); g.lineTo(x + w * 0.3, y + h); g.fill();
  }
  const slats = (g, x, y, w, h, c) => { box(g, x, y, w, h, c || '#b9bcbd'); hatch(g, x, y, w, h, 0.075, 0.022, 'rgba(60,66,72,.4)'); box(g, x, y + h - 0.03, w, 0.03, 'rgba(50,55,60,.6)'); };
  const CURT = ['#efe6d0', '#d9c7a8', '#cfd6da', '#e6d5dc', '#d5d9c8', '#d9cdb8'];
  function curtains(g, r, x, y, w, h) {
    const c = CURT[(r() * CURT.length) | 0], q = w * (0.16 + r() * 0.16);
    for (const [a, b] of [[x, q], [x + w - q, q]]) { box(g, a, y, b, h, c); g.fillStyle = 'rgba(0,0,0,.13)'; for (let k = 0.05; k < b; k += 0.12) g.fillRect(a + k, y, 0.035, h); }
  }
  // חלון: מסגרת, זכוכית, תריס או וילון, חלוקה
  function win(g, r, x, y, w, h, o) {
    o = o || {};
    const fr = o.fr || '#dcdad4', f = o.f || 0.06;
    box(g, x, y, w, h, fr);
    glass(g, x + f, y + f, w - 2 * f, h - 2 * f, o.gl);
    const u = o.u === undefined ? r() : o.u;
    if (u < 0.34) slats(g, x + f, y + f, w - 2 * f, (h - 2 * f) * (0.2 + r() * 0.55), o.sl);
    else if (u < 0.6) curtains(g, r, x + f, y + f, w - 2 * f, h - 2 * f);
    else if (u < 0.7) slats(g, x + f, y + f, w - 2 * f, h - 2 * f, o.sl);
    for (let k = 1; k < (o.n || 2); k++) box(g, x + (w * k) / (o.n || 2) - 0.03, y, 0.06, h, fr);
  }
  const sill = (g, x, y, w) => {
    box(g, x - 0.1, y, w + 0.2, 0.09, '#e6e2da'); box(g, x - 0.1, y + 0.09, w + 0.2, 0.04, 'rgba(0,0,0,.3)');
    const q = g.createLinearGradient(0, y + 0.12, 0, y + 0.7); q.addColorStop(0, 'rgba(60,50,40,.2)'); q.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = q; g.fillRect(x, y + 0.13, w, 0.55);
  };
  const lintel = (g, x, y, w) => { box(g, x - 0.05, y - 0.2, w + 0.1, 0.2, '#cfccc4'); box(g, x - 0.05, y - 0.02, w + 0.1, 0.03, 'rgba(0,0,0,.25)'); };
  function acUnit(g, x, y) {
    box(g, x + 0.04, y + 0.58, 0.9, 0.06, 'rgba(0,0,0,.25)'); box(g, x, y, 0.92, 0.58, '#e6e5df'); box(g, x, y + 0.53, 0.92, 0.05, '#bdbcb6');
    g.fillStyle = '#6b6e6e'; g.beginPath(); g.arc(x + 0.33, y + 0.29, 0.22, 0, 7); g.fill(); g.fillStyle = '#9a9d9c'; g.beginPath(); g.arc(x + 0.33, y + 0.29, 0.07, 0, 7); g.fill();
    for (let k = 0; k < 5; k++) box(g, x + 0.62, y + 0.12 + k * 0.08, 0.22, 0.025, '#9d9d97');
  }
  const DRAW = {
    // חלון דירה רגיל: ארגז תריס, אדן, מזגנים וסורגים
    0: (g, r, v) => {
      lintel(g, 0.92, 0.72, 2.16); box(g, 0.86, 0.68, 2.28, 1.86, '#d6d3cc'); win(g, r, 1, 0.8, 2, 1.6); sill(g, 0.92, 2.46, 2.16);
      if (v === 2 || v === 5) { box(g, 0.8, 1.75, 2.4, 0.06, '#2b2d30'); box(g, 0.8, 2.36, 2.4, 0.05, '#2b2d30'); for (let x = 0.8; x <= 3.2; x += 0.2) box(g, x, 1.75, 0.03, 0.64, '#2b2d30'); }
      if (v === 1 || v === 6) acUnit(g, v === 1 ? 2.3 : 0.7, 2.62 - 0.05);
    },
    // חלון רחב בהזזה
    1: (g, r, v) => { box(g, 0.44, 0.74, 3.12, 1.67, '#c9c8c4'); win(g, r, 0.5, 0.8, 3, 1.55, { n: 3, fr: v % 2 ? '#5a5e62' : '#e4e3de', f: 0.05 }); sill(g, 0.45, 2.38, 3.1); if (v === 3) acUnit(g, 2.8, 2.58); },
    // דלת הזזה למרפסת
    2: (g, r, v) => { box(g, 0.62, 0.64, 2.76, 2.5, '#d9d7d1'); win(g, r, 0.7, 0.72, 2.6, 2.4, { n: v % 3 ? 2 : 3, fr: v % 2 ? '#4e5256' : '#e6e4de', f: 0.05, gl: 1 }); if (v === 4) { box(g, 3.42, 1.1, 0.16, 0.26, '#f3d58a'); } },
    // חלון שירותים / מסתור כביסה
    3: (g, r, v) => {
      if (v < 5) { box(g, 1.37, 0.72, 1.26, 1.1, '#d6d3cc'); win(g, r, 1.45, 0.8, 1.1, 0.95, { n: 2, u: v % 2 ? 0.9 : 0.1 }); sill(g, 1.4, 1.78, 1.2); if (v === 1 || v === 3) acUnit(g, 1.5, 2.2); }
      else { box(g, 0.95, 0.55, 2.1, 2.3, '#c4c1b9'); for (let y = 0.62; y < 2.8; y += 0.15) { box(g, 1.02, y, 1.96, 0.09, v === 6 ? '#8b7355' : '#e9e6df'); box(g, 1.02, y + 0.09, 1.96, 0.06, '#4d4b47'); } }
    },
    // חדר מדרגות: משרבייה (4 דוגמאות) או רצועת זכוכית
    4: (g, r, v) => {
      if (v < 4) {
        box(g, 1.1, 0, 1.8, 3.2, '#3b3834');
        for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) {
          const x = 1.1 + i * 0.45, y = j * 0.4; g.strokeStyle = '#d9d2c4'; g.fillStyle = '#d9d2c4'; g.lineWidth = 0.07; g.strokeRect(x + 0.03, y + 0.03, 0.39, 0.34);
          if (v === 0) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.45, y + 0.4); g.moveTo(x + 0.45, y); g.lineTo(x, y + 0.4); g.stroke(); }
          else if (v === 1) { g.beginPath(); g.arc(x + 0.225, y + 0.2, 0.13, 0, 7); g.stroke(); }
          else if (v === 2) box(g, x + 0.19, y, 0.07, 0.4, '#d9d2c4'); else box(g, x, y + 0.16, 0.45, 0.08, '#d9d2c4');
        }
      } else {
        box(g, 1.1, 0, 1.8, 3.2, v % 2 ? '#4a4e52' : '#dcdad4');
        for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) glass(g, 1.16 + i * 0.86, 0.04 + j * 0.8, 0.82, 0.73, v === 7 ? 2 : 1);
      }
    },
    // חלון גבוה מודרני במסגרת כהה
    5: (g, r, v) => { box(g, 1.1, 0.45, 1.8, 2.55, '#3c4045'); win(g, r, 1.15, 0.5, 1.7, 2.45, { n: v % 3 === 0 ? 1 : 2, fr: '#3c4045', f: 0.045, gl: 1, sl: '#8f9498' }); box(g, 1.2, 2.2, 1.6, 0.04, '#3c4045'); },
    // חלונות סרט של משרדים
    6: (g, r) => { for (let i = 0; i < 4; i++) { glass(g, i, 0.65, 1, 1.85, 2); if (r() < 0.35) slats(g, i, 0.65, 1, 0.3 + r() * 0.9, '#c9cdcf'); box(g, i - 0.025, 0.65, 0.05, 1.85, '#aeb4b8'); } box(g, 0, 0.62, 4, 0.06, '#aeb4b8'); box(g, 0, 2.47, 4, 0.06, '#c6cacd'); box(g, 0, 2.53, 4, 0.05, 'rgba(0,0,0,.3)'); },
    // קיר מסך: זכוכית מלאה, פס קומה אטום
    7: (g, r) => {
      for (let i = 0; i < 4; i++) { glass(g, i, 0, 1, 2.55, 2); if (r() < 0.22) slats(g, i, 0, 1, 0.4 + r() * 1.3, '#c2c8cc'); }
      const q = g.createLinearGradient(0, 2.5, 0, 3.2); q.addColorStop(0, '#5c7a97'); q.addColorStop(1, '#3d5876'); g.fillStyle = q; g.fillRect(0, 2.55, 4, 0.65);
      for (let i = 0; i < 4; i++) box(g, i - 0.02, 0, 0.045, 3.2, '#8e989f'); box(g, 0, 2.52, 4, 0.045, '#8e989f'); box(g, 0, 3.15, 4, 0.05, '#79838b');
    },
    // חלון קשת (בתי כנסת, בתים ישנים)
    8: (g, r, v) => {
      const arch = (x, y, w, h) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); };
      g.fillStyle = '#f3ead8'; arch(1.08, 0.38, 1.84, 2.42); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; arch(1.2, 0.5, 1.6, 2.28); g.fill();
      g.save(); arch(1.25, 0.55, 1.5, 2.2); g.clip(); glass(g, 1.25, 0.55, 1.5, 2.2);
      if (v > 3) { const C = ['#c8a13a', '#a8452f', '#3f6fa8', '#4b8a5a', '#d8c9a0']; for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) { g.globalAlpha = 0.75; box(g, 1.25 + i * 0.375, 0.55 + j * 0.37, 0.375, 0.37, C[(i * 2 + j + v) % 5]); g.globalAlpha = 1; } }
      for (const x of [1.72, 2.22]) box(g, x, 0.5, 0.05, 2.3, '#5b4a36'); for (const y of [1.28, 2.0]) box(g, 1.2, y, 1.6, 0.05, '#5b4a36'); g.restore(); sill(g, 1.15, 2.78, 1.7);
    },
    // חלונות עליונים של אולם תעשייה
    9: (g, r) => { box(g, 0.14, 0.44, 3.72, 0.97, '#9aa0a3'); for (let i = 0; i < 4; i++) { glass(g, 0.2 + i * 0.9, 0.5, 0.86, 0.85); if (r() < 0.25) box(g, 0.2 + i * 0.9, 0.5, 0.86, 0.85, '#8a8f8e'); } },
    // קומת קרקע: תריס גלילה, שער מוסך או חלון ראווה
    10: (g, r, v) => {
      box(g, 0.2, 0.33, 3.6, 2.87, v < 6 ? '#6d7276' : '#cfcac0');
      if (v < 4) { const c = ['#a9afb1', '#5f7f98', '#8d9497', '#b7b3a6'][v]; box(g, 0.3, 0.45, 3.4, 2.75, c); hatch(g, 0.3, 0.45, 3.4, 2.75, 0.11, 0.035, 'rgba(0,0,0,.26)'); box(g, 0.3, 3.08, 3.4, 0.12, '#4d5256'); if (v === 1) box(g, 1.7, 2.7, 0.6, 0.08, '#e0c040'); }
      else if (v < 6) { for (let i = 0; i < 3; i++) glass(g, 0.34 + i * 1.12, 0.5, 1.08, 2.62, 1); box(g, 0.3, 1.02, 3.4, 0.05, '#4d5256'); box(g, 0.34, 2.5, 1.0, 0.5, '#d8d2c4'); box(g, 2.6, 2.3, 0.9, 0.7, '#b98a55'); }
      else { box(g, 0.3, 0.45, 3.4, 2.75, v === 6 ? '#e8e4da' : '#7b5b3c'); for (let y = 0.45; y < 3.1; y += 0.55) { box(g, 0.3, y + 0.5, 3.4, 0.04, 'rgba(0,0,0,.28)'); for (let i = 0; i < 4; i++) { g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 0.025; g.strokeRect(0.42 + i * 0.83, y + 0.1, 0.68, 0.32); } } }
    },
    // הקיר האחורי של מרפסת שקועה: דלת הזזה, מנורה, עציצים, כביסה
    11: (g, r, v) => {
      if (v === 7 || v === 3) { box(g, 0.15, 0.42, 3.7, 2.78, '#d8d5cd'); slats(g, 0.2, 0.46, 3.6, 2.0, '#d3d0c8'); for (const x of [1.35, 2.6]) box(g, x, 0.42, 0.06, 2.1, '#b5b2aa'); return; }
      win(g, r, 0.75, 0.85, 2.1, 2.35, { n: 2, gl: 1, f: 0.05 }); box(g, 3.1, 1.15, 0.2, 0.28, '#f3d58a');
      if (v % 3 === 0) { box(g, 3.2, 2.5, 0.42, 0.7, '#a8573a'); g.fillStyle = '#4f8a3b'; g.beginPath(); g.arc(3.4, 2.2, 0.38, 0, 7); g.fill(); }
      if (v === 1 || v === 4) { box(g, 0.2, 1.35, 3.6, 0.02, '#777'); ['#d84f3f', '#f1f1ec', '#3f78b5', '#e9c23f', '#f1f1ec', '#5a9a6a'].forEach((c, i) => box(g, 0.35 + i * 0.52, 1.36, 0.36, 0.55 + (i % 3) * 0.14, c)); }
      if (v === 2) acUnit(g, 2.85, 2.55);
    },
    // קומת עמודים: הקיר הרחוק בצל — מחסנים, תיבות דואר, רכב חונה, אופניים
    12: (g, r, v) => {
      box(g, 0, 0, 4, 3.2, ['#c9c3b6', '#bcb8ae', '#d2cbb9', '#c4c4be'][v % 4]);
      if (v === 0 || v === 4) { box(g, 0.6, 1.05, 1.0, 2.15, '#6f7a80'); box(g, 2.3, 1.05, 1.0, 2.15, '#6f7a80'); box(g, 1.45, 2.1, 0.06, 0.12, '#222'); box(g, 3.15, 2.1, 0.06, 0.12, '#222'); }
      else if (v === 1) for (let j = 0; j < 3; j++) for (let i = 0; i < 7; i++) { box(g, 0.7 + i * 0.36, 1.3 + j * 0.3, 0.33, 0.27, '#8d9296'); box(g, 0.76 + i * 0.36, 1.36 + j * 0.3, 0.2, 0.03, '#2b2d30'); }
      else if (v === 2 || v === 6 || v === 5) {
        const c = v === 2 ? '#8f2f2a' : v === 5 ? '#e5e5e1' : '#48525c'; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0.9, 3.0, 2.3, 0.2); box(g, 1.1, 2.2, 1.9, 0.75, c); g.fillStyle = c; g.beginPath(); g.moveTo(1.25, 2.25); g.lineTo(1.5, 1.7); g.lineTo(2.6, 1.7); g.lineTo(2.85, 2.25); g.fill();
        g.fillStyle = '#27333d'; g.beginPath(); g.moveTo(1.38, 2.22); g.lineTo(1.57, 1.78); g.lineTo(2.53, 1.78); g.lineTo(2.72, 2.22); g.fill(); box(g, 1.16, 2.4, 0.34, 0.16, '#f4efd8'); box(g, 2.6, 2.4, 0.34, 0.16, '#f4efd8'); box(g, 1.75, 2.66, 0.6, 0.13, '#f2c22e'); box(g, 1.15, 2.9, 0.3, 0.3, '#141414'); box(g, 2.65, 2.9, 0.3, 0.3, '#141414');
      } else if (v === 3) { box(g, 0.8, 0.9, 2.4, 2.3, '#d6d3cc'); glass(g, 0.88, 0.98, 1.1, 2.2, 1); glass(g, 2.04, 0.98, 1.1, 2.2, 1); }
      else { box(g, 1.2, 2.3, 1.4, 0.9, '#3c6e47'); box(g, 1.1, 2.2, 1.6, 0.12, '#2c5335'); }
    },
    // כיתת לימוד: חלונות רחבים עם רפפות
    13: (g, r, v) => { box(g, 0.24, 0.59, 3.52, 1.82, '#e2e0da'); for (let i = 0; i < 4; i++) { glass(g, 0.33 + i * 0.85, 0.68, 0.79, 1.64); if (r() < 0.35) slats(g, 0.33 + i * 0.85, 0.68, 0.79, 0.4 + r() * 0.8, '#d8d6cc'); else if (r() < 0.4) box(g, 0.45 + i * 0.85, 1.5 + r() * 0.3, 0.4, 0.4, ['#e8c23a', '#d8573f', '#4f93c4', '#6aa84f'][(r() * 4) | 0]); } box(g, 0.3, 1.2, 3.4, 0.05, '#e2e0da'); sill(g, 0.3, 2.4, 3.4); },
    // לובי זכוכית
    14: (g, r, v) => { box(g, 0, 0.22, 4, 2.98, '#3f4448'); for (let i = 0; i < 3; i++) glass(g, 0.12 + i * 1.27, 0.32, 1.22, 2.84, 1); if (v % 4 === 1) { box(g, 1.2, 1.7, 1.6, 1.5, '#a9865a'); box(g, 1.1, 1.62, 1.8, 0.1, '#e9e4d8'); } if (v % 4 === 2) { box(g, 0.4, 2.6, 0.5, 0.6, '#dcd6c8'); g.fillStyle = '#4f8a3b'; g.beginPath(); g.ellipse(0.65, 2.1, 0.35, 0.6, 0, 0, 7); g.fill(); } },
  };
  function cellAtlas() {
    const c = document.createElement('canvas');
    c.width = NC * CPW;
    c.height = NR * CPH;
    const g = c.getContext('2d');
    for (let j = 0; j < NR; j++) for (let i = 0; i < NC; i++) {
      g.save();
      g.beginPath();
      g.rect(i * CPW, j * CPH, CPW, CPH);
      g.clip();
      g.translate(i * CPW, j * CPH);
      g.scale(CPW / 4, CPH / FL);
      DRAW[j](g, G.rng(j * 97 + i * 13 + 5), i);
      g.restore();
    }
    const t = new T.CanvasTexture(c);
    t.premultiplyAlpha = true;
    t.wrapS = T.RepeatWrapping;
    t.anisotropy = low ? 2 : 6;
    return t;
  }

  // ================= מרקם הקירות: אדום = טיח, ירוק = לוחות אבן מסותתת, כחול = אבן פראית (4×4 מטר) =================
  function wallTex() {
    const S = low ? 512 : 1024, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true });
    box(g, 0, 0, S, S, 'rgb(128,128,128)');
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = low ? 2 : 4;
    const src = window.GROUND_TEX || {}, im = {};
    // הבהירות של הצילום, מנורמלת סביב 128
    const lumOf = (img, rep) => {
      const q = document.createElement('canvas');
      q.width = q.height = S;
      const h = q.getContext('2d', { willReadFrequently: true });
      for (let y = 0; y < rep; y++) for (let x = 0; x < rep; x++) h.drawImage(img, (x * S) / rep, (y * S) / rep, S / rep, S / rep);
      const d = h.getImageData(0, 0, S, S).data, o = new Float32Array(S * S);
      let m = 0;
      for (let i = 0; i < o.length; i++) m += o[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.6 + d[i * 4 + 2] * 0.1;
      m /= o.length;
      for (let i = 0; i < o.length; i++) o[i] -= m;
      return o;
    };
    const build = () => {
      const pl = im.plaster && lumOf(im.plaster, 2), sn = im.stone && lumOf(im.stone, 2), sp = im.stone && lumOf(im.stone, 4);
      const img = g.getImageData(0, 0, S, S), d = img.data, r = G.rng(404), rows = 10, u = S / 4;
      // שורות אבן של 40 ס״מ, באורכים משתנים
      const lay = [];
      for (let j = 0; j < rows; j++) { const L = []; let x = (r() * 0.5) * u; const x0 = x; while (x < S + x0 - 0.35 * u) { const w = (0.45 + r() * 0.45) * u; L.push([x, r()]); x += w; } L.push([S + x0, L[0][1]]); lay.push(L); }
      const jt = Math.max(1, 0.012 * u);
      for (let y = 0, i = 0; y < S; y++) {
        const j = Math.min(rows - 1, (y / (S / rows)) | 0), yy = y - (j * S) / rows, L = lay[j];
        let k = 0;
        for (let x = 0; x < S; x++, i++) {
          const X = x < L[0][0] ? x + S : x;
          if (x < L[0][0]) k = L.length - 2; else { if (k >= L.length - 1 || L[k][0] > X) k = 0; while (k < L.length - 2 && L[k + 1][0] <= X) k++; }
          const edge = X - L[k][0] < jt || yy < jt, lit = X - L[k][0] < jt * 2.2 || yy < jt * 2.2;
          d[i * 4] = 128 + (pl ? pl[i] * 1.5 : 0);
          d[i * 4 + 1] = edge ? 58 : 128 + (L[k][1] - 0.5) * 62 + (lit ? 16 : 0) + (sp ? sp[i] * 0.55 : 0);
          d[i * 4 + 2] = 128 + (sn ? sn[i] * 1.35 : 0);
        }
      }
      g.putImageData(img, 0, 0);
      t.needsUpdate = true;
    };
    let left = 0;
    for (const k of ['plaster', 'stone']) if (src[k]) {
      left++;
      im[k] = new Image();
      im[k].onload = () => { if (!--left) build(); };
      im[k].src = src[k];
    }
    build();
    return t;
  }

  // ================= קירות מצולמים (data/walltex.js): צבע יחסי ב־rgb, גובה ב־a. עד שהתמונה נטענת — אפור ניטרלי =================
  const PH = {};
  function photo(k) {
    if (PH[k]) return PH[k];
    const w = low ? 512 : 1024, t = new T.DataTexture(new Uint8Array(w * w * 4).fill(128), w, w, T.RGBAFormat), src = (window.WALLTEX || {})[k];
    PH[k] = t;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = low ? 2 : 8;
    t.needsUpdate = true;
    if (!src) return t;
    const px = [];
    let left = 2;
    src.forEach((u, n) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = w;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.translate(0, w);
        g.scale(1, -1);
        g.drawImage(im, 0, 0, w, w);
        px[n] = g.getImageData(0, 0, w, w).data;
        if (--left) return;
        const d = t.image.data;
        d.set(px[0]);
        for (let i = 3; i < d.length; i += 4) d[i] = px[1][i - 1];
        t.needsUpdate = true;
      };
      im.src = u;
    });
    return t;
  }

  // ================= החומר המשותף =================
  let mat = null;
  const rects = RC.map((q) => new T.Vector4(q[0] / 4, 1 - q[3] / FL, q[2] / 4, 1 - q[1] / FL)), deps = RC.map((q) => q[4]);
  function material() {
    if (mat) return mat;
    mat = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0 });
    const own = { uAtl: { value: cellAtlas() }, uWal: { value: wallTex() }, uPl: { value: photo('plaster') }, uSt: { value: photo('stone') }, uCo: { value: photo('concrete') }, uRo: { value: photo('rough') }, uRc: { value: rects }, uDp: { value: deps } };
    ST.hook(mat, 'bldg' + (low ? 'L' : ''), '',
      // השתקפות שמיים וחדר עם עומק מאחורי הזכוכית
      '{ float lit = litOn * clamp(emissive.r * 1.1, 0.0, 1.0);\n' +
      (low ? '' :
        'if (gl > 0.01 && wDist < 95.0) {\n' +
        'vec3 ro = vec3(cp.x * m2.x, cp.y * m2.y, 0.0), rd = vec3(-tV.x, -tV.y, max(tV.z, 0.05));\n' +
        'float tx1 = ((rd.x > 0.0 ? m2.x : 0.0) - ro.x) / (abs(rd.x) < 1e-3 ? 1e-3 : rd.x), ty1 = ((rd.y > 0.0 ? 3.0 : 0.15) - ro.y) / (abs(rd.y) < 1e-3 ? 1e-3 : rd.y), tz1 = 4.5 / rd.z;\n' +
        'float tm = min(min(abs(tx1), abs(ty1)), tz1); vec3 h = ro + rd * tm; float h2b = fract(h1 * 57.31);\n' +
        'vec3 wl = mix(vec3(0.82, 0.74, 0.62), vec3(0.62, 0.70, 0.76), h1), room = wl;\n' +
        'if (tm == abs(ty1)) room = rd.y > 0.0 ? vec3(0.9) : vec3(0.42, 0.28, 0.17);\n' +
        'else if (tm == tz1) { room = wl * 0.86; if (h.y < 1.1 && h.x > 0.5 + h2b && h.x < 2.4 + h2b) room = mix(vec3(0.35, 0.22, 0.14), vec3(0.24, 0.34, 0.42), h2b); if (abs(h.y - 1.9) < 0.32 && abs(h.x - 1.5 - h2b) < 0.45) room = mix(vec3(0.75, 0.3, 0.2), vec3(0.2, 0.45, 0.5), h1); }\n' +
        'room *= 1.0 - 0.12 * h.z;\n' +
        'float day = clamp(dot(uHor, vec3(0.33)), 0.05, 1.0);\n' +
        'gl_FragColor.rgb = mix(gl_FragColor.rgb, room * mix(vec3(0.24 * day), litC * 1.2, lit), gl * (1.0 - smoothstep(45.0, 95.0, wDist)) * (row == 7 || row == 6 ? 0.5 : 0.88)); }\n') +
      'vec3 wN = gN; float pr = h1 - 0.5; wN = normalize(wN + vec3(wN.z, 0.35, -wN.x) * pr * (row == 7 ? 0.035 : 0.09));\n' +
      'float fr = (row == 7 ? 0.42 : 0.2) + (row == 7 ? 0.5 : 0.7) * pow(1.0 - max(dot(wv0, wN), 0.0), 3.0);\n' +
      'vec3 gt = row == 7 || row == 6 ? mix(vec3(1.0), acc * 1.5, 0.6) : vec3(1.0);\n' +
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, skyAt(reflect(-wv0, wN)) * gt, gl * fr * (1.0 - 0.75 * lit)); }');
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => {
      base(sh);
      Object.assign(sh.uniforms, own);
      sh.vertexShader = 'attribute vec2 aF;\nattribute vec4 aA, aB;\nvarying vec2 vFu;\nflat varying vec4 vA, vB;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFu = aF; vA = aA; vB = aB;');
      sh.fragmentShader =
        'uniform sampler2D uAtl, uWal, uPl, uSt, uCo, uRo;\nuniform vec4 uRc[' + NR + '];\nuniform float uDp[' + NR + '];\nvarying vec2 vFu;\nflat varying vec4 vA, vB;\n' +
        'bool archOut(vec2 p) { vec2 a = vec2((p.x - 0.5) * 4.0, (p.y - 0.59375) * 3.2); return a.y > 0.0 && dot(a, a) > 0.5625; }\n' +
        'float hs(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 4375.85); }\n' +
        // קו במרחק x (מטרים) ברוחב w, עם החלקה לפי גודל הפיקסל
        'float ln(float x, float w, float f) { return (1.0 - smoothstep(w, w + f, abs(x))) * min(1.0, 2.0 * w / (w + f)); }\n' +
        sh.fragmentShader.replace('#include <map_fragment>',
          'vec3 gN = inverseTransformDirection(normalize(vNormal), viewMatrix), gT = normalize(vec3(gN.z, 0.0, -gN.x) + vec3(1e-5));\n' +
          'vec3 vv = cameraPosition - vWPos; float wDist = length(vv); vec3 wv0 = isOrthographic ? vec3(0.577) : vv / wDist;\n' +
          'vec3 tV = vec3(dot(wv0, gT), wv0.y, max(dot(wv0, gN), 0.05)), tS = vec3(dot(uSunV, gT), uSunV.y, dot(uSunV, gN));\n' +
          'vec2 m2 = vec2(vA.x, ' + FL.toFixed(1) + '), cu = vFu, dx = dFdx(cu), dy = dFdy(cu), fw = (abs(dx) + abs(dy)) * m2, ci = floor(cu), cp = cu - ci, wm = cu * m2;\n' +
          'int rows = int(vA.y + 0.5), msk = int(vA.z + 0.5), bits = int(vB.x + 0.5), top = int(floor(vA.w)), kind = bits & 7, pat = (bits >> 3) & 15, flg = bits >> 7;\n' +
          'int cb = 1 << int(mod(ci.x, 12.0)); bool a1 = (msk & cb) != 0, a2 = ((msk >> 12) & cb) != 0, up = int(ci.y) >= top;\n' +
          'int row = up ? 15 : a2 ? (rows >> 8) & 15 : a1 ? (rows >> 4) & 15 : rows & 15;\n' +
          'float seed = vB.y; vec3 acc = vec3(float((int(vB.z + 0.5) >> 16) & 255), float((int(vB.z + 0.5) >> 8) & 255), float(int(vB.z + 0.5) & 255)) / 255.0;\n' +
          // ---- הקיר: חיפוי, הדגשות צבע, קווי קומה ולכלוך ----
          'vec4 wt = texture2D(uWal, wm * 0.25 + fract(seed * vec2(0.37, 0.61)));\n' +
          'float am = 0.0, fx = fw.x + 1e-4, fy = fw.y + 1e-4, px = cp.x * m2.x, py = cp.y * m2.y;\n' +
          'if (pat == 1) am = a1 ? 1.0 : 0.0; else if (pat == 2) am = 1.0 - smoothstep(0.78 - fy, 0.78, py); else if (pat == 3) am = step(0.7, hs(floor(ci / vec2(1.0, 2.0)) + seed));\n' +
          'else if (pat == 4) am = smoothstep(0.7, 0.7 + fy, py) * (1.0 - smoothstep(2.5, 2.5 + fy, py)); else if (pat == 5) am = mod(ci.y, 2.0); else if (pat == 6) am = a1 || a2 ? 0.0 : 1.0;\n' +
          'else if (pat == 7) am = int(ci.y) >= top - 2 ? 1.0 : 0.0; else if (pat == 8) am = up || (int(ci.y) == top - 1 && py > 2.2) ? 1.0 : 0.0; else if (pat == 9) am = a2 ? 1.0 : 0.0; else if (pat == 10) am = 1.0; else if (pat == 11) am = 1.0 - smoothstep(0.5, 0.5 + fy, abs(mod(ci.x, 3.0) - 1.0) + (py < 0.7 ? 0.0 : 1.0));\n' +
          'vec3 wc = mix(vColor.rgb, acc * max(vColor.r, max(vColor.g, vColor.b)), am);\n' +
          'if (am > 0.5 && (flg & 2) != 0) kind = 0; else if (am > 0.5 && (flg & 4) != 0) kind = 2;\n' +
          // צילום הקיר: גרדיאנטים מפורשים, כדי שמותר יהיה לדגום בתוך תנאי
          'vec2 pu = wm * 0.25 + fract(seed * vec2(0.37, 0.61)), pdx = dx * m2 * 0.25, pdy = dy * m2 * 0.25, bmp = vec2(0.0); float k = 1.0, agz = hs(vec2(seed, 11.0)); vec4 ph = vec4(0.5);\n' +
          'if (kind == 1) ph = texture2DGradEXT(uSt, pu, pdx, pdy); else if (kind == 6) ph = texture2DGradEXT(uRo, pu, pdx, pdy); else if (kind == 5) ph = texture2DGradEXT(uCo, pu, pdx, pdy); else if (kind == 0 || kind == 4) ph = texture2DGradEXT(uPl, pu, pdx, pdy);\n' +
          'vec3 big = texture2DGradEXT(uPl, wm.yx * 0.043 + fract(seed * vec2(0.13, 0.29)), pdx.yx * 0.172, pdy.yx * 0.172).rgb * 2.0;\n' +
          'if (kind != 2 && kind != 3) wc *= pow(max(ph.rgb * 2.0, vec3(0.05)), vec3(kind == 1 ? 1.35 : kind == 6 ? 1.3 : kind == 5 ? 1.7 : kind == 4 ? 0.3 : 0.25 + 0.55 * agz)) * mix(vec3(1.0), big, kind == 4 ? 0.3 : kind == 0 ? 0.2 + 0.6 * agz : 0.6);\n' +
          (low ? '' :
            'if (wDist < 48.0 && kind != 2 && kind != 3 && kind != 4 && abs(gN.y) < 0.5) { float pe = max(0.0012, max(fw.x, fw.y) * 0.2), am2 = (kind == 1 ? 0.012 : kind == 6 ? 0.026 : kind == 5 ? 0.004 : 0.0045) / (pe * 4.0); vec2 ex = vec2(pe, 0.0), ey = vec2(0.0, pe); float a0 = ph.a, ax, ay;\n' +
            'if (kind == 1) { ax = texture2DGradEXT(uSt, pu + ex, pdx, pdy).a; ay = texture2DGradEXT(uSt, pu + ey, pdx, pdy).a; } else if (kind == 6) { ax = texture2DGradEXT(uRo, pu + ex, pdx, pdy).a; ay = texture2DGradEXT(uRo, pu + ey, pdx, pdy).a; }\n' +
            'else if (kind == 5) { ax = texture2DGradEXT(uCo, pu + ex, pdx, pdy).a; ay = texture2DGradEXT(uCo, pu + ey, pdx, pdy).a; } else { ax = texture2DGradEXT(uPl, pu + ex, pdx, pdy).a; ay = texture2DGradEXT(uPl, pu + ey, pdx, pdy).a; }\n' +
            'bmp = clamp(vec2(ax - a0, ay - a0) * am2, -1.2, 1.2) * (1.0 - smoothstep(22.0, 48.0, wDist)); wc *= 1.0 - 0.22 * bmp.y; }\n') +
          'if (kind == 1 || kind == 6) wc *= mix(vec3(1.03, 0.995, 0.94), vec3(0.98, 1.0, 1.02), texture2D(uWal, wm * 0.053).b);\n' +
          'else if (kind == 2) k = (0.88 + 0.24 * hs(vec2(floor(wm.y / 0.16), floor(wm.x / 2.4 + hs(vec2(floor(wm.y / 0.16), 3.0)))))) * (1.0 - 0.55 * ln(mod(wm.y, 0.16) - 0.08, 0.008, fw.y));\n' +
          'else if (kind == 3) k = 1.0 + 0.2 * sin(wm.x * 26.0) * (1.0 - smoothstep(0.06, 0.16, fw.x)) - 0.2 * ln(mod(wm.y, 2.4) - 1.2, 0.02, fw.y);\n' +
          'else if (kind == 4) k = (1.0 - 0.42 * max(ln(min(px, m2.x - px), 0.012, fx), ln(min(py, m2.y - py), 0.012, fy)));\n' +
          'wc *= k;\n' +
          'if ((flg & 1) != 0 && ci.y > 0.5) wc *= 1.0 - 0.3 * ln(py - 0.03, 0.035, fy) + 0.10 * ln(py - 0.16, 0.09, fy);\n' +
          'if (kind != 4) { float gr = texture2D(uWal, wm * vec2(0.11, 0.013) + seed).r - 0.5; wc *= 1.0 + gr * 0.14 - 0.10 * (1.0 - smoothstep(0.0, 1.1, wm.y)); }\n' +
          // ---- הפתח: שקע עם עומק, מרפסת שקועה או קומת עמודים ----
          'float inWin = 0.0, jamb = 0.0, wShade = 1.0, gl = 0.0, h1 = 0.5, litOn = 0.0; vec4 tc = vec4(0.0); vec3 litC = vec3(1.0, 0.78, 0.45);\n' +
          'if (row < ' + NR + ') {\n' +
          '  vec4 rc = uRc[row]; vec2 lo = rc.xy, hi = rc.zw, q = cp; float deep = row == 11 || row == 12 ? 1.0 : 0.0, dep = uDp[row] * (1.0 - smoothstep(mix(55.0, 170.0, deep), mix(100.0, 300.0, deep), wDist));\n' +
          '  inWin = step(lo.x, cp.x) * step(lo.y, cp.y) * step(cp.x, hi.x) * step(cp.y, hi.y);\n' +
          // חלון קשת: החלק העליון הוא חצי עיגול
          '  if (row == 8 && archOut(cp)) inWin = 0.0;\n' +
          '  bool para = row == 11 && inWin > 0.5 && py < 1.12;\n' +
          '  if (para) { inWin = 0.0; wc = mix(acc, vec3(dot(acc, vec3(0.33))), 0.1) * vColor.g * (1.0 + (wt.r - 0.5) * 0.4) * (1.0 - 0.35 * ln(py - 1.06, 0.05, fy)) * (1.0 - 0.3 * ln(py - 0.02, 0.05, fy)); }\n' +
          '  else if (inWin > 0.5 && dep > 0.001) {\n' +
          '    vec2 kk = -tV.xy / tV.z / m2;\n' +
          '    if (row == 12) {\n' +
          '      float xs = abs(kk.x) < 1e-4 ? 1e3 : ((kk.x > 0.0 ? hi.x : lo.x) - cp.x) / kk.x, ys = abs(kk.y) < 1e-4 ? 1e3 : ((kk.y > 0.0 ? hi.y : 0.0) - cp.y) / kk.y, x2 = fract(cp.x + kk.x * 2.3), fd;\n' +
          '      if (xs < 0.42 && xs < ys) { jamb = 1.0; wShade = 0.62; }\n' +
          '      else if ((x2 < lo.x || x2 > hi.x) && ys > 2.3) { jamb = 1.0; wShade = 0.42; }\n' +
          '      else if (ys < dep) { jamb = 2.0; wShade = kk.y > 0.0 ? 0.36 - 0.03 * ys : 0.62 - 0.09 * ys; }\n' +
          '      else { q = cp + kk * dep; ci.x += floor(q.x); q.x = fract(q.x); wShade = 0.40 + 0.12 * q.y; }\n' +
          '    } else {\n' +
          '      q = cp + kk * dep; vec2 qc = clamp(q, lo, hi);\n' +
          '      if (distance(q, qc) > 1e-5 || (row == 8 && archOut(q))) { jamb = 1.0; wShade = q.y > hi.y ? 0.42 : q.y < lo.y ? 0.98 : 0.66; }\n' +
          '      else { if (tS.z > 0.02) { vec2 s = q + tS.xy / tS.z * dep / m2, o = max(max(lo - s, s - hi), 0.0); wShade = 1.0 - 0.5 * smoothstep(0.0, 0.012, max(o.x, o.y)); }\n' +
          '        vec2 e = min(q - lo, hi - q); wShade *= 0.72 + 0.28 * smoothstep(0.0, 0.05, min(e.x, e.y)); }\n' +
          '      if (row == 11) wShade *= 0.74;\n' +
          '    }\n' +
          '  } else if (row == 12 && inWin > 0.5) wShade = 0.45;\n' +
          '  h1 = hs(ci + seed); float hv = row == 4 ? hs(vec2(seed, 3.0)) : row == 10 ? hs(vec2(seed, 5.0)) * 0.999 * 0.25 + floor(hs(vec2(seed, 7.0)) * 4.0) * 0.25 : h1;\n' +
          '  if (jamb < 0.5 && !para) { vec2 cs = vec2(1.0 / ' + NC + '.0, 1.0 / ' + NR + '.0), p = clamp(q, vec2(row == 6 || row == 7 ? 0.0 : 0.004, 0.006), vec2(row == 6 || row == 7 ? 1.0 : 0.996, 0.994));\n' +
          '    tc = texture2DGradEXT(uAtl, (vec2(floor(hv * 7.999), float(' + (NR - 1) + ' - row)) + p) * cs, dx * cs, dy * cs); if (inWin > 0.5) cp = q; }\n' +
          '  else if (jamb > 1.5) wc = vec3(0.62, 0.60, 0.56);\n' +
          '  vec3 un = tc.rgb / max(tc.a, 0.01); gl = smoothstep(0.03, 0.12, un.b - un.r) * (1.0 - smoothstep(0.62, 0.8, un.r)) * tc.a * inWin * (1.0 - min(jamb, 1.0));\n' +
          '  if (row == 7 || row == 6) tc.rgb *= mix(vec3(1.0), acc * 1.7, 0.75);\n' +
          '  float h3 = fract(h1 * 91.7); litOn = step(h3, fract(vA.w)) * inWin * (1.0 - min(jamb, 1.0));\n' +
          '  if (row == 14 || row == 12) litOn = inWin * (jamb > 0.5 ? 0.3 : 0.75);\n' +
          '  if (row == 6 || row == 7) litC = vec3(0.86, 0.93, 1.0); else { float h4 = fract(h1 * 313.1); litC = h4 < 0.22 ? vec3(0.95, 0.95, 0.9) : h4 < 0.3 ? vec3(0.55, 0.7, 1.0) : mix(vec3(1.0, 0.68, 0.32), vec3(1.0, 0.86, 0.6), h4); }\n' +
          '}\n' +
          // ---- גיל הקיר: סימני מים מתחת לאדני חלונות ולגג, לחות ליד המדרכה, טיח דהוי וטלאים. כל בניין בגיל אחר ----
          'if (wDist < 160.0 && inWin < 0.5 && row != 6 && row != 7) {\n' +
          '  float ag = (0.25 + 0.95 * hs(vec2(seed, 11.0))) * (kind == 4 ? 0.3 : kind == 3 || kind == 2 ? 0.45 : 1.0) * (1.0 - smoothstep(90.0, 160.0, wDist));\n' +
          '  float sk = smoothstep(0.47, 0.66, texture2D(uWal, vec2(wm.x * 0.83 + seed * 0.17, wm.y * 0.021 + seed * 0.3)).r), st = 0.0;\n' +
          '  if (row < 6) { vec4 rs = uRc[row]; float d = (rs.y - cp.y) * m2.y, e = min(cp.x - rs.x, rs.z - cp.x) * m2.x;\n' +
          '    if (d > 0.0) st = smoothstep(-0.10, 0.02, e) * (0.35 + 0.65 * (1.0 - smoothstep(0.0, 0.28, e))) * exp(-d * 1.5) * (0.35 + 0.9 * sk); }\n' +
          '  if (top < 40) st = max(st, exp(-max(float(top) * 3.2 + 0.5 - wm.y, 0.0) * 0.75) * sk * 0.85);\n' +
          '  float n1 = texture2D(uWal, wm * 0.031 + seed * 0.7).b, dm = 1.0 - smoothstep(0.15, 0.35 + 1.1 * n1, wm.y);\n' +
          '  wc *= mix(vec3(1.0), vec3(0.50, 0.46, 0.40), clamp(st * ag * 0.85, 0.0, 0.75));\n' +
          '  wc *= mix(vec3(1.0), vec3(0.70, 0.66, 0.55), dm * ag * 0.7);\n' +
          '  wc = mix(wc, vec3(dot(wc, vec3(0.34))) * vec3(1.06, 1.02, 0.95), 0.30 * ag * smoothstep(0.42, 0.62, n1));\n' +
          '  if (kind == 0 && ag > 0.7) { float pm = smoothstep(0.50, 0.62, n1) * (ag - 0.7) * 2.0, pa = texture2D(uWal, wm * 0.057 + seed * 1.3).g; wc *= 1.0 + pm * 0.12 * smoothstep(0.585, 0.60, pa) - pm * 0.10 * smoothstep(0.60, 0.585, pa) * smoothstep(0.57, 0.585, pa); }\n' +
          '}\n' +
          'diffuseColor.rgb = (wc * (1.0 - tc.a) + tc.rgb) * wShade;')
          .replace('#include <color_fragment>', '')
          .replace('#include <normal_fragment_maps>', low ? '' : 'if (inWin < 0.5) normal = normalize((viewMatrix * vec4(normalize(gN - (gT * bmp.x + vec3(0.0, bmp.y, 0.0)) * (1.0 - tc.a)), 0.0)).xyz);')
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= litC * litOn * (row == 12 ? 0.5 * diffuseColor.rgb : (0.12 + 0.75 * dot(diffuseColor.rgb, vec3(0.33))) * vec3(tc.a) + 0.18 * diffuseColor.rgb);');
    };
    return mat;
  }

  // ================= חוצצים =================
  const fa = (n, C) => ({ a: new (C || Float32Array)(n || 8192), n: 0, C: C || Float32Array });
  const need = (q, k) => { if (q.n + k > q.a.length) { const b = new (q.C || Float32Array)(Math.max(q.a.length * 2, q.n + k)); b.set(q.a); q.a = b; } };
  const WB = () => ({ p: fa(), n: fa(), c: fa(), f: fa(), A: fa(), B: fa(), i: fa(8192, Uint32Array) });
  const reset = (b) => { for (const k in b) b[k].n = 0; return b; };
  const scr = { w: WB(), g: null };
  function wallGeo(b) {
    const g = new T.BufferGeometry(), at = (n, q, k) => g.setAttribute(n, new T.BufferAttribute(q.a.slice(0, q.n), k));
    at('position', b.p, 3); at('normal', b.n, 3); at('color', b.c, 3); at('aF', b.f, 2); at('aA', b.A, 4); at('aB', b.B, 4);
    const ix = b.i.a.subarray(0, b.i.n);
    g.setIndex(new T.BufferAttribute(b.p.n / 3 < 65536 ? new Uint16Array(ix) : ix.slice(), 1));
    g.computeBoundingSphere();
    return g;
  }
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const cc = new T.Color(), colC = {};
  const rgb = (c) => colC[c] || (colC[c] = (cc.set(c), [cc.r, cc.g, cc.b]));
  const packC = (c) => { const q = rgb(c); return (Math.round(q[0] * 255) << 16) | (Math.round(q[1] * 255) << 8) | Math.round(q[2] * 255); };
  // מרובע: P ארבע נקודות נגד כיוון השעון (מבחוץ), F קואורדינטות תא/קומה, A/B מאפייני החזית
  function wq(b, P, N, c0, c1, F, A, B) {
    const s = b.p.n / 3;
    need(b.p, 12); need(b.n, 12); need(b.c, 12); need(b.f, 8); need(b.A, 16); need(b.B, 16); need(b.i, 6);
    for (let k = 0; k < 4; k++) {
      const c = k < 2 ? c0 : c1, q = P[k];
      b.p.a[b.p.n++] = q[0]; b.p.a[b.p.n++] = q[1]; b.p.a[b.p.n++] = q[2];
      b.n.a[b.n.n++] = N[0]; b.n.a[b.n.n++] = N[1]; b.n.a[b.n.n++] = N[2];
      b.c.a[b.c.n++] = c[0]; b.c.a[b.c.n++] = c[1]; b.c.a[b.c.n++] = c[2];
      b.f.a[b.f.n++] = F[k][0]; b.f.a[b.f.n++] = F[k][1];
      b.A.a.set(A, b.A.n); b.A.n += 4;
      b.B.a.set(B, b.B.n); b.B.n += 4;
    }
    const i = b.i.a;
    let n = b.i.n;
    i[n++] = s; i[n++] = s + 1; i[n++] = s + 2; i[n++] = s; i[n++] = s + 2; i[n++] = s + 3;
    b.i.n = n;
  }
  const BLK = R.BLANK * 273; // כל שלוש השורות אטומות
  const bitsOf = (kind, pat, flg) => kind + 8 * (pat || 0) + 128 * (flg || 0);
  // קצוות הצלע כך ש־x גדל ימינה למי שמסתכל על הקיר מבחוץ
  function ends(e) {
    return (e.bx - e.ax) * e.nz - (e.bz - e.az) * e.nx > 0 ? [e.ax, e.az, e.bx, e.bz] : [e.bx, e.bz, e.ax, e.az];
  }
  // קיר חלק לאורך צלע (חדרי גג, פנטהאוז): kind = חיפוי
  function plain(b, e, y0, y1, c, S, face, top) {
    const [x0, z0, x1, z1] = ends(e), n = face ? face.n : Math.max(1, Math.round(e.L / 4)), cw = e.L / n;
    wq(b, [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], [e.nx, 0, e.nz], c, c,
      [[0, 0], [n, 0], [n, (y1 - y0) / FL], [0, (y1 - y0) / FL]], [cw, face ? face.r : BLK, face ? face.m : 0, (top || 0) + (S.lit || 0.4)], [bitsOf(S.k, face ? face.pat : 0, 0), S.seed + 1, S.acc, 0]);
  }
  const polyEdges = (p) => {
    const n = p.length / 2, out = [];
    let A = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; A += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
    const s = A > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], L = Math.hypot(bx - ax, bz - az);
      if (L > 0.05) out.push({ ax, az, bx, bz, L, nx: ((bz - az) / L) * s, nz: (-(bx - ax) / L) * s });
    }
    return out;
  };
  // גג שטוח לפי המשולשים של הבניין (נשמרים — אותו בניין נבנה גם מרחוק וגם מקרוב)
  function trisOf(b) {
    if (b.tris) return b.tris;
    const C = [];
    for (let i = 0; i < b.n; i++) C.push(new T.Vector2(b.p[i * 2], b.p[i * 2 + 1]));
    let t = [];
    try { t = T.ShapeUtils.triangulateShape(C, []); } catch (e) { t = []; }
    b.tris = [];
    for (const [i, j, k] of t) {
      const A = C[i], B = C[j], D = C[k];
      if ((B.y - A.y) * (D.x - A.x) - (B.x - A.x) * (D.y - A.y) < 0) b.tris.push(i, k, j); else b.tris.push(i, j, k);
    }
    return b.tris;
  }
  // מכסה (גג של פנטהאוז או חדר מדרגות) בחומר הקיר
  function cap(b, p, tris, y, c, S) {
    const s = b.p.n / 3, n = p.length / 2;
    need(b.p, n * 3); need(b.n, n * 3); need(b.c, n * 3); need(b.f, n * 2); need(b.A, n * 4); need(b.B, n * 4); need(b.i, tris.length);
    for (let i = 0; i < n; i++) {
      b.p.a.set([p[i * 2], y, p[i * 2 + 1]], b.p.n); b.p.n += 3;
      b.n.a.set([0, 1, 0], b.n.n); b.n.n += 3;
      b.c.a.set(c, b.c.n); b.c.n += 3;
      b.f.a.set([p[i * 2] / 4, p[i * 2 + 1] / FL + 400], b.f.n); b.f.n += 2;
      b.A.a.set([4, BLK, 0, 0], b.A.n); b.A.n += 4;
      b.B.a.set([5, S.seed, 0, 0], b.B.n); b.B.n += 4;
    }
    for (const k of tris) b.i.a[b.i.n++] = s + k;
  }

  // ================= בחירת הסגנון =================
  const PAL = {
    slab: ['#f1ede4', '#ebe2cf', '#dedcd4', '#eae0bd', '#ecd5c6', '#d3dcd4', '#f6f5f1', '#ccd6db', '#e6cfa4', '#d9d9d6'],
    stone: ['#f1e6d0', '#ecdfc6', '#f5f0e4', '#e6d4b4', '#efe7da', '#e3dccd', '#f3ece0'],
    white: ['#f6f5f1', '#efefec', '#e6e6e3', '#f3efe6', '#dcdedf'],
    house: ['#f6f3ea', '#f3e2bf', '#eed0a6', '#f8f7f3', '#ebc49a', '#dfe6e1', '#f0d2c0', '#e0ccaa', '#d4dfe6', '#f3ecd2'],
    accSlab: ['#b9785a', '#8fa3a8', '#c9a35e', '#9aa889', '#a9a296', '#d9d2c2', '#7f93a5', '#c7b08e'],
    accTower: ['#4a4f55', '#6d5442', '#8b8f93', '#a7855c', '#5b6670', '#39424a', '#b5a68c'],
    accTama: ['#cf9a68', '#7c9fa2', '#c4ae74', '#7b8187', '#b07a68', '#97a382', '#768ba2', '#94999d', '#d9d3c6', '#a58d74'],
    glass: ['#6f93b5', '#7fa3a0', '#8b97a3', '#5f86ad', '#94a58c', '#a08a72'],
    pub: ['#dcc070', '#7fa8c2', '#cc8068', '#93b58c', '#a596bd', '#e0a870'],
    metal: ['#d6dadb', '#b9c6cf', '#e6e4da', '#9fb0ba', '#c8c2b0', '#8fa1a6'],
    accMetal: ['#2f6fa8', '#b8402f', '#3d7f5a', '#d9a02c', '#5a646c', '#2c4f7a'],
  };
  const HOUSE_K = new Set(['house', 'detached', 'semidetached_house', 'bungalow', 'terrace', 'farm']);
  const SHED_K = new Set(['garage', 'garages', 'shed', 'carport', 'hut', 'roof', 'service', 'kiosk', 'outbuilding', 'static_caravan', 'gazebo', 'farm_auxiliary']);
  const EDU = /ספר|תיכון|חטיב|ישיב|תלמוד|אולפנ|מכלל|חינוך|סמינר|כולל/, KIN = /גן ילדים|גנון|מעון|צהרון|פעוטון|^גן /, MED = /רפואי|בית חולים|קופ|מרפא|בריאות/;
  let C = null, zones = null;
  const init = (ctx) => {
    C = ctx;
    zones = [];
    for (const a of ctx.D.areas) {
      const k = a.k === 'landuse_industrial' ? 'ind' : a.k === 'landuse_commercial' || a.k === 'landuse_retail' ? 'com' : a.k === 'amenity' || a.k === 'school' || a.k === 'kindergarten' ? 'edu' : a.k === 'landuse_religious' ? 'syn' : a.k === 'landuse_farmland' || a.k === 'orchard' ? 'farm' : null;
      if (!k) continue;
      const q = { k, p: a.p, n: a.n || '', x1: 1e9, z1: 1e9, x2: -1e9, z2: -1e9 };
      for (let i = 0; i < a.p.length; i += 2) { q.x1 = Math.min(q.x1, a.p[i]); q.x2 = Math.max(q.x2, a.p[i]); q.z1 = Math.min(q.z1, a.p[i + 1]); q.z2 = Math.max(q.z2, a.p[i + 1]); }
      q.A = (q.x2 - q.x1) * (q.z2 - q.z1);
      zones.push(q);
    }
    zones.sort((a, b) => a.A - b.A);
  };
  const zoneAt = (x, z) => { for (const q of zones) if (x > q.x1 && x < q.x2 && z > q.z1 && z < q.z2 && C.pip(x, z, q.p)) return q; return null; };
  const h01 = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

  function familyOf(b, r) {
    const k = b.kind, a = b.area, l = b.levels, z = zoneAt(b.cx, b.cz), nm = (b.name || '') + '|' + (z && z.k === 'edu' ? z.n : ''), u = r();
    // שכונה: בניינים סמוכים נוטים לאותה תקופה
    const nb = h01(Math.floor(b.cx / 230), Math.floor(b.cz / 230), 5), v = r() < 0.55 ? nb : r();
    if (k === 'synagogue' || k === 'religious' || b.amen === 'place_of_worship' || /בית כנסת|בית הכנסת/.test(nm)) return a > 45 ? 'syn' : 'shed';
    if (SHED_K.has(k) || a < 42) return 'shed';
    if (b.used) return l >= 3 ? 'stone' : 'house';
    if (KIN.test(nm) || k === 'kindergarten' || b.amen === 'kindergarten') return 'kin';
    if (k === 'school' || k === 'college' || (z && z.k === 'edu' && EDU.test(z.n) && l <= 4 && a > 90)) return 'school';
    if (k === 'hospital' || (z && z.k === 'edu' && MED.test(z.n) && a > 300)) return 'office';
    if (HOUSE_K.has(k) || b.gable) return u < 0.3 ? 'villa' : 'house';
    if (k === 'industrial' || k === 'warehouse' || (z && z.k === 'ind' && l <= 4)) return z && u < 0.22 && l >= 2 ? 'office' : 'ind';
    if (k === 'office' || k === 'government' || k === 'civic' || k === 'public' || k === 'train_station') return 'office';
    if (k === 'retail' || k === 'commercial' || k === 'supermarket' || (z && z.k === 'com' && k !== 'apartments')) return l >= 4 ? 'office' : 'shopc';
    if (z && z.k === 'farm' && a > 200 && l <= 3 && k !== 'apartments') return 'ind';
    if (l >= 10) return b.office && k !== 'apartments' && k !== 'residential' && u < 0.45 ? 'office' : 'tower';
    if (b.office && k !== 'apartments' && k !== 'residential' && l >= 5 && u < 0.4) return 'office';
    if (l >= 7) return v < 0.45 ? 'tower' : v < 0.75 ? 'stone' : 'tama';
    if (l >= 5) return v < 0.4 ? 'stone' : v < 0.72 ? 'tama' : 'slab';
    if (l >= 3) return v < 0.52 ? 'slab' : v < 0.86 ? 'stone' : 'tama';
    if (a > 900) return u < 0.5 ? 'ind' : 'shopc';
    if (a > 420) return u < 0.5 ? 'slab' : u < 0.75 ? 'stone' : 'shopc';
    return u < 0.32 ? 'villa' : 'house';
  }
  const per = (f) => { let m = 0; for (let i = 0; i < 12; i++) if (f(i)) m |= 1 << i; return m; };
  const rowsOf = (a, b, c) => a + 16 * (b === undefined ? a : b) + 256 * (c === undefined ? a : c);

  // הסגנון של בניין: מחושב פעם אחת, לפי מספר הבניין בלבד (זהה באריח הקרוב ובאופק)
  function style(b) {
    if (b.S) return b.S;
    const r = G.rng(b.idx * 7919 + 13), pk = (a) => a[(r() * a.length) | 0], fam0 = b.plain ? 'plain' : familyOf(b, r), LK = b.look, fam = (LK && LK.fam) || fam0; // look: חזית לפי צילום של הבניין האמיתי (js/landmarks.js)
    const S = (b.S = { fam, k: 0, gk: 0, pat: 0, gpat: 0, flg: 1, par: 0.7, lit: 0.42, seed: (b.idx * 37) % 911, vols: [], bal: null, cw: 3.6, corn: 0, roof: 1 });
    // הצלע הקדמית: הקרובה ביותר לכביש ופונה אליו
    let front = null, fs = 1e9;
    if (b.area >= 40) for (const e of b.edges) {
      if (e.L < 3) continue;
      const rd = C.nearestRoad(e.mx, e.mz, 40);
      if (!rd || e.nx * (rd.x - e.mx) + e.nz * (rd.z - e.mz) <= 0) continue;
      if (rd.d < fs) { fs = rd.d; front = e; }
    }
    S.front = b.front = front;
    S.fd = fs;
    let tint = pk(PAL.house), acc = '#a9a296', main = R.RES, alt = R.RES, alt2 = R.STAIR, gm = R.RES, ga = R.BLANK, mA = 0, mB = 0, sideMain = null, gA = 0;
    const p2 = [per((i) => i % 2 === 1), per((i) => i % 3 === 1), per((i) => i % 4 === 1 || i % 4 === 2), per((i) => i % 4 === 0), per((i) => i % 6 === 0 || i % 6 === 5), per((i) => i % 6 === 2 || i % 6 === 3)];
    const free = !b.used && !b.shop && !b.plain;
    if (fam === 'plain') { tint = null; S.par = 0; S.flg = 1; }
    else if (fam === 'slab') {
      tint = pk(PAL.slab); acc = pk(PAL.accSlab); S.cw = 3.1 + r() * 0.6; main = r() < 0.45 ? R.WIDE : R.RES; alt = R.LOGGIA; mA = pk([p2[1], p2[2], p2[0], p2[5]]); S.pat = pk([0, 0, 4, 2, 0]); S.k = r() < 0.2 ? 5 : 0; S.stair = 1; sideMain = R.SMALL; S.par = 0.45 + r() * 0.3; S.corn = r() < 0.6 ? 1 : 0;
      if (free && b.levels >= 3 && b.area > 140 && r() < 0.72) { gm = R.PILOTIS; S.pil = 1; } S.room = r() < 0.75; if (S.pat === 0 && r() < 0.35) { S.bal = 'old'; alt = R.DOOR; }
      if (!S.bal) acc = r() < 0.6 ? tint : acc;
    } else if (fam === 'stone') {
      tint = pk(PAL.stone); acc = r() < 0.5 ? pk(PAL.white) : pk(['#c9b48f', '#b99f78', '#d9c7a5']); S.k = r() < 0.7 ? 1 : 6; S.gk = r() < 0.5 ? 6 : S.k; S.cw = 3.3 + r() * 0.6; main = r() < 0.3 ? R.WIDE : R.RES; alt = R.DOOR; mA = pk([p2[1], p2[2], p2[5], p2[4]]); S.bal = pk(['wall', 'wall', 'stack', 'bars', 'stack']); S.pat = pk([0, 1, 1, 0]); S.flg = 1 | 2; S.stair = 1; S.par = 0.8 + r() * 0.3; S.corn = 1; S.room = 1;
      if (r() < 0.25) { alt = R.LOGGIA; S.bal = null; }
      if (b.levels < 3) { S.bal = null; alt = R.RES; S.pat = 0; }
      if (b.used) S.pat = 0;
    } else if (fam === 'tama') {
      tint = pk(PAL.white); acc = pk(PAL.accTama); S.cw = 3.2 + r() * 0.5; main = r() < 0.5 ? R.WIDE : R.TALL; alt = R.DOOR; mA = pk([p2[2], p2[5], p2[1], p2[4]]); S.bal = pk(['glass', 'glass', 'bars', 'box']); S.pat = pk([7, 1, 7, 3, 9]); S.stair = r() < 0.7; S.gk = pk([0, 1, 2]); S.par = 1; S.room = 1; if (free) gm = pk([R.PILOTIS, R.WIDE, R.LOBBY]);
      if (gm === R.PILOTIS) { S.gk = 0; S.pil = 1; } if (b.levels >= 5) S.pent = 1;
    } else if (fam === 'tower') {
      tint = pk(PAL.white); acc = pk(PAL.accTower); S.k = r() < 0.55 ? 4 : r() < 0.4 ? 1 : 0; if (S.k === 1) tint = pk(PAL.stone); S.cw = 3.1 + r() * 0.5; main = pk([R.TALL, R.WIDE, R.TALL]); alt = R.DOOR; mA = pk([p2[4], p2[2], p2[5], p2[4]]); S.bal = pk(['glass', 'glass', 'glassw', 'box']); S.pat = pk([6, 1, 9, 6, 0]); S.stair = 1; S.flg = 1 | (r() < 0.4 ? 4 : 0); gm = b.used ? R.WIDE : R.LOBBY; S.gk = 1; S.par = 1.1; S.pent = b.levels >= 7 ? (b.levels > 13 ? 2 : 1) : 0; S.room = 1; S.fins = r() < 0.4;
      if (S.pat === 6 && S.k !== 0 && r() < 0.5) S.flg &= ~4;
    } else if (fam === 'office') {
      const t = r(); acc = pk(PAL.glass); tint = pk(PAL.white.concat(['#b9bdc0', '#8f959a', '#cdbfa6'])); S.cw = 3.6 + r() * 0.8; S.par = 1.1; S.room = 1; S.lit = 0.3; gm = R.LOBBY; S.stair = 0;
      if (t < 0.36) { main = alt = R.CURTAIN; S.k = 4; alt2 = R.BLANK; mB = r() < 0.4 ? p2[3] : 0; }
      else if (t < 0.7) { main = alt = R.RIBBON; S.k = r() < 0.6 ? 4 : 1; }
      else { main = alt = R.TALL; S.k = r() < 0.5 ? 1 : 4; S.cw = 2.6; S.fins = 1; acc = tint; }
      if (b.levels >= 6 && r() < 0.5) S.pent = 1;
      if (b.levels < 3) gm = r() < 0.5 ? R.WIDE : R.LOBBY;
    } else if (fam === 'house') {
      S.cw = 3.3 + r() * 0.7; main = r() < 0.75 ? R.RES : R.ARCH; alt = R.SMALL; mA = pk([p2[0], p2[1], p2[3]]); S.lit = 0.5; S.k = r() < 0.18 ? 1 : 0; S.gk = r() < 0.25 ? 6 : S.k; S.flg = r() < 0.5 ? 1 : 0; S.par = 0.5; gm = main; ga = R.BLANK; S.corn = !b.gable && r() < 0.5 ? 1 : 0; if (S.k === 1) tint = pk(PAL.stone); S.yard = 1; if (main === R.ARCH) gm = R.RES;
    } else if (fam === 'villa') {
      tint = pk(PAL.white); acc = pk(['#8a6a4a', '#6d5442', '#55595e', '#b5a68c', '#7c7f82']); S.cw = 3.6 + r() * 0.8; main = pk([R.WIDE, R.TALL]); alt = R.DOOR; mA = p2[1]; S.lit = 0.5; S.pat = pk([3, 1, 3, 0]); S.flg = r() < 0.6 ? 4 : 0; S.par = 0.6; gm = pk([R.WIDE, R.DOOR]); S.gk = r() < 0.4 ? 1 : 0; S.yard = 1; S.bal = b.levels >= 2 ? 'glass' : null; S.flat = 1;
    } else if (fam === 'school' || fam === 'kin') {
      tint = pk(['#efe6d0', '#f2efe6', '#e6d3b0', '#dfe3e2']); acc = pk(PAL.pub); S.cw = 3.8; main = alt = R.SCHOOL; mA = 0; S.pat = fam === 'kin' ? pk([10, 3, 2]) : pk([2, 2, 3, 4, 9]); S.k = r() < 0.25 ? 1 : 0; gm = R.SCHOOL; S.lit = 0.12; S.stair = 1; S.par = 0.8; S.corn = 1; S.fence = 1; S.flag = fam === 'school' && b.area > 350;
      if (S.pat === 4) S.pat = 11;
    } else if (fam === 'syn') {
      tint = pk(PAL.stone); acc = '#c9b48f'; S.k = r() < 0.75 ? 1 : 6; S.gk = S.k; S.cw = 3.2 + r() * 0.6; main = alt = R.ARCH; gm = r() < 0.5 ? R.ARCH : R.RES; S.par = 1.0; S.corn = 1; S.lit = 0.6; S.dome = b.area > 130 && r() < 0.65;
    } else if (fam === 'ind') {
      tint = pk(PAL.metal); acc = pk(PAL.accMetal); S.k = r() < 0.72 ? 3 : 5; S.gk = r() < 0.4 ? 5 : S.k; S.cw = 4 + r() * 1.2; main = alt = R.CLERE; gm = R.ROLLER; ga = R.BLANK; gA = pk([p2[0], p2[1], p2[2]]); S.pat = 8; S.flg = 0; S.lit = 0.1; S.par = 0.9; S.vent = 1; S.metalRoof = r() < 0.6;
      if (b.levels > 2) { main = alt = R.RIBBON; acc = pk(PAL.glass); }
    } else if (fam === 'shopc') {
      tint = pk(PAL.white); acc = pk(PAL.accMetal); S.k = r() < 0.6 ? 4 : 1; if (S.k === 1) tint = pk(PAL.stone); S.gk = 4; S.cw = 3.8; main = alt = pk([R.RIBBON, R.WIDE, R.BLANK]); if (main === R.RIBBON) acc = pk(PAL.glass); else S.pat = 8; gm = pk([R.LOBBY, R.LOBBY, R.ROLLER]); S.par = 1.2; S.lit = 0.2; S.vent = 1;
    } else { // מחסן, מוסך, סככה
      tint = pk(['#c9c6bd', '#d8d2c2', '#b8bdb8', '#cbb79a']); S.k = r() < 0.5 ? 3 : 0; S.gk = S.k; main = alt = gm = R.BLANK; ga = R.BLANK; S.par = 0.15; S.flg = 0; S.cw = 3.4; if (b.area > 12) { gm = R.BLANK; gA = 0; S.shed = 1; }
    }
    if (LK) {
      if (LK.t) tint = LK.t;
      if (LK.a) acc = LK.a;
      if (LK.m) main = sideMain = R[LK.m];
      if (LK.al) alt = R[LK.al];
      if (LK.g) { gm = R[LK.g]; S.pil = LK.g === 'PILOTIS' ? 1 : 0; }
      if (LK.mA !== undefined) mA = LK.mA;
      for (const k of ['pat', 'k', 'gk', 'gpat', 'bal', 'cw', 'corn', 'par', 'flg', 'stair', 'pent', 'fins', 'vent', 'shut']) if (LK[k] !== undefined) S[k] = LK[k];
    }
    if (b.area < 30 || b.noParapet || b.gable) S.par = 0;
    if (b.levels < 2) S.pent = 0;
    if (tint) { b.tint = new T.Color(tint); b.stone = S.k === 1 || S.k === 6; }
    S.c = [b.tint.r, b.tint.g, b.tint.b];
    S.acc = packC(acc);
    S.accC = rgb(acc);
    S.H = b.h; // גובה הגוף הראשי; הקומות של הפנטהאוז נסוגות
    let top = b.levels;
    // פנטהאוז נסוג: מצולע מוקטן סביב המרכז, רק אם כולו בתוך הגג
    if (S.pent && b.levels > S.pent + 1) {
      const k = 0.7 + r() * 0.1, q = [];
      let ok = b.tris !== null;
      for (let i = 0; i < b.n; i++) { const x = b.cx + (b.p[i * 2] - b.cx) * k, z = b.cz + (b.p[i * 2 + 1] - b.cz) * k; q.push(x, z); if (!C.pip(x, z, b.p)) ok = false; }
      if (ok) { top -= S.pent; S.H = top * FL; S.vols.push({ p: q, y0: S.H, y1: b.h, pent: 1 }); }
    }
    S.top = top;
    // חדר מדרגות ומעלית על הגג
    const lg = b.edges.reduce((a, e) => (!a || e.L > a.L ? e : a), null), fits = (x, z, hx, hz, ux, uz) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].every((s) => C.pip(x + ux * hx * s[0] - uz * hz * s[1], z + uz * hx * s[0] + ux * hz * s[1], b.p));
    if (S.room && lg && b.area > 110 && !b.gable) {
      const ux = (lg.bx - lg.ax) / lg.L, uz = (lg.bz - lg.az) / lg.L, hx = 1.6 + r() * 1.6, hz = 1.4 + r() * 0.7;
      for (let t = 0; t < 4; t++) {
        const o = (r() - 0.5) * Math.min(14, lg.L * 0.5), x = b.cx + ux * o, z = b.cz + uz * o;
        if (!fits(x, z, hx + 0.6, hz + 0.6, ux, uz)) continue;
        const P = [[1, 1], [1, -1], [-1, -1], [-1, 1]].flatMap((s) => [x + ux * hx * s[0] - uz * hz * s[1], z + uz * hx * s[0] + ux * hz * s[1]]);
        S.vols.push({ p: P, y0: b.h, y1: b.h + (fam === 'tower' || fam === 'office' ? 3.4 : 2.4), t: [0, 1, 2, 0, 2, 3] });
        S.rb = [x, z, Math.max(hx, hz) + 0.7];
        break;
      }
    }
    // ---- פריסת העמודות של כל צלע ----
    S.F = b.edges.map((e) => {
      const isF = e === front, n = e.L < 1.9 ? 1 : Math.max(1, Math.round(e.L / S.cw)), cw = e.L / n, f = { n, cw, m: 0, r: BLK, gm: 0, gr: BLK, pat: S.pat, isF, bal: 0 };
      if (e.L < 1.3) return f;
      const short = e.L < 6.5;
      let a = mA, m = main, al = alt, m2 = mB;
      if (n < 12) { // בלי חיתוך של הדוגמה: סימטרי ככל האפשר
        a = 0;
        for (let i = 0; i < n; i++) if ((mA >> i) & 1) a |= 1 << i;
      }
      if (short && S.bal) { a = 0; f.pat = S.pat === 6 || S.pat === 1 ? (r() < 0.5 ? 10 : 0) : S.pat; }
      if (short && fam === 'slab') { a = 0; m = n === 1 ? R.SMALL : sideMain; }
      if (!isF && !short && S.bal && r() < 0.4) { al = R.WIDE; f.nob = 1; }
      if (e.L < 2.6 && m !== R.CURTAIN && m !== R.RIBBON) m = R.SMALL;
      f.ga = gA; f.g0 = short && gm === R.LOBBY && !isF ? (fam === 'office' ? R.WIDE : R.BLANK) : gm;
      if (isF) {
        // עמודת הכניסה: הדלת יושבת במרכז תא אטום, ומעליה חדר המדרגות
        const kd = Math.min(n - 1, Math.max(0, Math.round(n * (0.25 + h01(b.idx, 3, 1) * 0.5) - 0.5)));
        f.kd = kd;
        const [x0, z0, x1, z1] = ends(e), t = (kd + 0.5) / n;
        S.door = { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, e };
        if (!b.shop && !b.used && fam !== 'ind') { f.ga |= 1 << kd % 12; if (n > 12) f.ga &= 0xfff; }
        if (S.stair && n > 2 && b.levels > 2) { m2 |= 1 << kd % 12; a &= ~(1 << kd % 12); }
        if (b.used || b.shop) f.g0 = m;
      }
      if (e.shop) f.g0 = R.BLANK; // קיר חלק רק איפה שיש חנות
      f.r = rowsOf(m, al, alt2); f.m = a + 4096 * m2;
      f.gr = rowsOf(f.g0, ga, ga); f.gm = f.ga;
      f.bal = S.bal && !short && !f.nob && b.levels >= (fam === 'villa' ? 2 : 3) && !b.used ? a : 0;
      return f;
    });
    // ---- גג משופע לבתים שאינם מלבן ולאולמות מתכת ----
    if (!b.gable && fam === 'house' && b.n <= 10 && b.area < 320 && !b.used && !b.noParapet && r() < 0.62) {
      const q = [];
      let ok = true;
      for (let i = 0; i < b.n; i++) { const x = b.cx + (b.p[i * 2] - b.cx) * 0.32, z = b.cz + (b.p[i * 2 + 1] - b.cz) * 0.32; q.push(x, z); for (const k of [0.96, 0.7]) if (!C.pip(b.cx + (b.p[i * 2] - b.cx) * k, b.cz + (b.p[i * 2 + 1] - b.cz) * k, b.p)) ok = false; }
      if (ok) { S.hip = q; S.par = 0; S.corn = 0; }
    }
    S.ridge = S.metalRoof && b.area > 150 ? C.canGable(b) : null;
    if (S.ridge) S.par = 0;
    b.shopTop = b.h + S.par;
    // גם לבנייני דירות יש בדרך כלל גדר אבן נמוכה בין המדרכה לגינה
    if (!S.yard && /^(slab|stone|tama|tower|house|villa)$/.test(fam) && b.levels > 1 && b.levels < 10 && !b.used && !b.shop && !b.office && h01(b.idx, 7, 3) < 0.8) S.yard = 1;
    return S;
  }

  // ================= קירות (קרוב ורחוק — אותה גאומטריה) =================
  const gableH = (Lz) => Math.min(3.7, Lz * 0.36);
  // מרפסות סגורות בתריסים לבנים, כמו בבנייני שנות השבעים: לוח מחורץ בפתח של כל מרפסת (חלק נשארו פתוחות)
  function shutters(o, b, S) {
    const z = S.bal === 'old' ? 0.98 : 0.05, W = rgb('#f1f0ea'), G2 = rgb('#c9cac6'), sd = S.seed, y0 = S.bal === 'old' ? 0.12 : 0.82, y1 = 2.72;
    b.edges.forEach((e, i) => {
      const f = S.F[i], a = f.m % 4096;
      if (!a || e.L < 5 || (S.bal === 'old' && !f.bal)) return;
      const [x0, z0] = ends(e), g = FR(x0, z0, e.nx, e.nz), P = (x, y, q) => [g.x + g.ux * x + g.nx * q, y, g.z + g.uz * x + g.nz * q], N = [e.nx, 0, e.nz];
      for (let l = 1; l < S.top; l++) for (let c = 0; c < f.n; c++) {
        if (!((a >> c % 12) & 1)) continue;
        const h = h01(b.idx + c * 3, l, i);
        if (h < 0.2) continue;
        const xa = (c + 0.03) * f.cw, xb = (c + (h < 0.42 ? 0.52 : 0.97)) * f.cw, Y = l * FL, k = 'ontouchstart' in window || navigator.maxTouchPoints > 0 ? 1 : Math.max(1, Math.round((xb - xa) / 1.1)), w = (xb - xa) / k;
        for (let j = 0; j < k; j++) {
          const A = xa + j * w + 0.02, D = xa + (j + 1) * w - 0.03, up = k > 1 && h01(b.idx + j, c, l) < 0.18 ? 0.8 : 0, t = 0.9 + 0.1 * h01(j, c, l + b.idx), C2 = mul(W, t);
          wq(o, [P(A, Y + y0 + up, z), P(D, Y + y0 + up, z), P(D, Y + y1, z), P(A, Y + y1, z)], N, mul(C2, 0.92), C2, [[0, 0], [1, 0], [1, 0.6], [0, 0.6]], [w, BLK, 0, 0], [bitsOf(3, 0, 0), sd, 0, 0]);
        }
        if (z > 0.5) for (const s of [xa, xb]) wq(o, s === xa ? [P(s, Y + y0, 0), P(s, Y + y0, z), P(s, Y + y1, z), P(s, Y + y1, 0)] : [P(s, Y + y0, z), P(s, Y + y0, 0), P(s, Y + y1, 0), P(s, Y + y1, z)], [s === xa ? -g.ux : g.ux, 0, s === xa ? -g.uz : g.uz], G2, G2, [[0, 0], [1, 0], [1, 0.6], [0, 0.6]], [1, BLK, 0, 0], [bitsOf(0, 0, 0), sd, 0, 0]);
      }
    });
  }
  function walls(o, b) {
    const S = style(b), B0 = bitsOf(S.gk, S.gpat, S.flg & 6), H = S.H, top = H + (S.vols.length && S.vols[0].pent ? 1.0 : S.par);
    b.edges.forEach((e, i) => {
      const f = S.F[i], [x0, z0, x1, z1] = ends(e), N = [e.nx, 0, e.nz], c = S.c, n = f.n;
      const gc = S.gk === S.k ? c : S.gk === 6 || S.gk === 1 ? mul(rgb('#d9c8a6'), 1) : c, sd = S.seed;
      wq(o, [[x0, 0, z0], [x1, 0, z1], [x1, FL, z1], [x0, FL, z0]], N, mul(gc, 0.6), mul(gc, 0.97), [[0, 0], [n, 0], [n, 1], [0, 1]], [f.cw, f.gr, f.gm, 1 + S.lit], [B0, sd, S.acc, 0]);
      if (top > FL + 0.01) wq(o, [[x0, FL, z0], [x1, FL, z1], [x1, top, z1], [x0, top, z0]], N, c, c, [[0, 1], [n, 1], [n, top / FL], [0, top / FL]], [f.cw, f.r, f.m, S.top + S.lit], [bitsOf(S.k, f.pat, S.flg), sd, S.acc, 0]);
    });
    if (S.shut) shutters(o, b, S);
    if (b.gable) {
      // קיר הגמלון, עם חלון עליית גג כשהוא גבוה
      const e = C.canGable(b), lo = e[0].L >= e[1].L ? e[0] : e[1], E = Math.max(e[0].L, e[1].L) / 2, Lz = Math.min(e[0].L, e[1].L), ux = lo.dx / lo.L, uz = lo.dz / lo.L, rh = gableH(Lz) * 0.92, q = b.h / FL, w = Lz / 8;
      const P = (x, h, z) => [b.cx + ux * x - uz * z, b.h + h, b.cz + uz * x + ux * z];
      for (const s of [1, -1]) wq(o, [P(s * E, 0, (s * Lz) / 2), P(s * E, 0, (-s * Lz) / 2), P(s * E, rh, 0), P(s * E, rh, 0)], [ux * s, 0, uz * s], S.c, S.c, [[0.5 - w, q], [0.5 + w, q], [0.5, q + rh / FL], [0.5, q + rh / FL]], [4, rowsOf(R.BLANK, R.SMALL, R.BLANK), rh > 2.7 ? 1 : 0, 60 + S.lit], [bitsOf(S.k, 0, S.flg & 6), S.seed, S.acc, 0]);
    }
    for (const v of S.vols) {
      const E = polyEdges(v.p), T1 = v.pent ? Math.round((v.y1 - v.y0) / FL) : 0, col = v.pent ? mul(S.c, 0.96) : mul(S.c, 0.9);
      for (const e of E) {
        const n = Math.max(1, Math.round(e.L / 3.6));
        plain(o, e, v.y0, v.y1 + (v.pent ? 0.35 : 0), col, S, v.pent ? { n, r: e.L < 2 ? BLK : rowsOf(S.fam === 'office' ? R.CURTAIN : R.WIDE, R.DOOR), m: 0x555, pat: S.pat === 7 ? 10 : 0 } : null, T1);
      }
      cap(o, v.p, v.t || trisOf(b), v.y1 + (v.pent ? 0.35 : 0), [0.8, 0.79, 0.77], S);
    }
    if (S.ridge) {
      // גג פח בשיפוע מתון
      const e = S.ridge, lo = e[0].L >= e[1].L ? e[0] : e[1], Lx = Math.max(e[0].L, e[1].L), Lz = Math.min(e[0].L, e[1].L), ux = lo.dx / lo.L, uz = lo.dz / lo.L, a = Lx / 2 + 0.25, w = Lz / 2 + 0.3, rh = Math.min(3.2, Lz * 0.13), y = b.h - 0.05, sl = Math.hypot(w, rh);
      const P = (x, h, z) => [b.cx + ux * x - uz * z, y + h, b.cz + uz * x + ux * z], c = mul(rgb('#c4cbce'), 1), A = [4, BLK, 0, 0], B = [3, S.seed, 0, 0];
      wq(o, [P(-a, 0, w), P(a, 0, w), P(a, rh, 0), P(-a, rh, 0)], [(-uz * rh) / sl, w / sl, (ux * rh) / sl], c, c, [[0, 0], [a / 2, 0], [a / 2, sl / FL], [0, sl / FL]], A, B);
      wq(o, [P(a, 0, -w), P(-a, 0, -w), P(-a, rh, 0), P(a, rh, 0)], [(uz * rh) / sl, w / sl, (-ux * rh) / sl], c, c, [[0, 0], [a / 2, 0], [a / 2, sl / FL], [0, sl / FL]], A, B);
      for (const s of [1, -1]) { const E = Lx / 2; wq(o, [P(s * E, 0, s * -Lz / 2 * -1), P(s * E, 0, (-s * Lz) / 2), P(s * E, rh * 0.96, 0), P(s * E, rh * 0.96, 0)], [ux * s, 0, uz * s], S.c, S.c, [[0, 0], [Lz / 4, 0], [Lz / 8, rh / FL], [Lz / 8, rh / FL]], A, [bitsOf(3, 10, 0), S.seed, S.acc, 0]); }
    }
  }
  // האם לצייר גג שטוח רגיל, ובאיזה גוון (הרבה גגות בארץ מסוידים לבן)
  function roofTint(b) {
    const S = style(b), h = h01(b.idx, 1, 9), w = S.fam === 'ind' || S.fam === 'shed' ? 0.2 : 0.5;
    return h < w ? [0.98 - h * 0.2, 0.97 - h * 0.2, 0.94 - h * 0.2] : h < 0.85 ? [0.62 + h * 0.2, 0.6 + h * 0.2, 0.57 + h * 0.2] : [0.62, 0.47, 0.4];
  }

  // ================= פרטים מקרוב: מרפסות, כרכובים, מעקות גג, פרגולות, חצרות =================
  // נכתבים ישר לחוצץ הפרטים של האריח (צבע לקודקוד, קריאת ציור אחת לכל האריח)
  const FR = (x, z, nx, nz) => ({ x, z, nx, nz, ux: nz, uz: -nx });
  const UF = (() => { // פאות התיבה: חזית 1, ימין 2, שמאל 4, למעלה 8, למטה 16, אחור 32
    const F = [[1, [0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [2, [1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]], [4, [-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
      [8, [0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [16, [0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]], [32, [0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]];
    return F.map(([m, n, P]) => { const a = []; for (const k of [0, 1, 2, 0, 2, 3]) a.push(P[k][0] / 2, P[k][1] / 2, P[k][2] / 2); return [m, n, a]; });
  })();
  // lift: מבהיר את התחתית — פס דק וכהה מתחת לכרכוב מרצד מרחוק
  function bx(b, f, x, y, z, w, h, d, c0, faces, lift) {
    const m = faces || 31, p = b.p, n = b.n, e = b.c;
    need(p, 108); need(n, 108); need(e, 108);
    for (const [bit, N, a] of UF) {
      if (!(m & bit)) continue;
      const c = lift && bit === 16 ? mul(c0, lift) : c0;
      const nx = f.ux * N[0] + f.nx * N[2], nz = f.uz * N[0] + f.nz * N[2];
      for (let i = 0; i < 18; i += 3) {
        const X = x + a[i] * w, Z = z + a[i + 2] * d;
        p.a[p.n++] = f.x + f.ux * X + f.nx * Z; p.a[p.n++] = y + a[i + 1] * h; p.a[p.n++] = f.z + f.uz * X + f.nz * Z;
        n.a[n.n++] = nx; n.a[n.n++] = N[1]; n.a[n.n++] = nz;
        e.a[e.n++] = c[0]; e.a[e.n++] = c[1]; e.a[e.n++] = c[2];
      }
    }
  }
  // מרובע חופשי לפי נקודות מקומיות (x, y, z)
  function qd(b, f, P, c, two) {
    const V = P.map((q) => [f.x + f.ux * q[0] + f.nx * q[2], q[1], f.z + f.uz * q[0] + f.nz * q[2]]);
    const a = [V[1][0] - V[0][0], V[1][1] - V[0][1], V[1][2] - V[0][2]], e = [V[3][0] - V[0][0], V[3][1] - V[0][1], V[3][2] - V[0][2]];
    let N = [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]];
    const l = Math.hypot(N[0], N[1], N[2]) || 1;
    N = N.map((v) => v / l);
    for (const s of two ? [1, -1] : [1]) {
      need(b.p, 18); need(b.n, 18); need(b.c, 18);
      for (const k of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { b.p.a.set(V[k], b.p.n); b.p.n += 3; b.n.a.set([N[0] * s, N[1] * s, N[2] * s], b.n.n); b.n.n += 3; b.c.a.set(c, b.c.n); b.c.n += 3; }
    }
  }
  const RB = { p: fa(), n: fa(), c: fa(), u: fa() };
  const WHITE = [1, 1, 1];
  // פאת מעקה מאטלס המעקות (js/street.js): שורה 0 זכוכית, 1 סורג לבן, 2 סורג שחור, 3 קיר
  function rail(f, x0, z0, x1, z1, y, h, row, c) {
    const L = Math.hypot(x1 - x0, z1 - z0), w = L / 3, dx = (x1 - x0) / L, dz = (z1 - z0) / L, v0 = 1 - (row + 1) / 4, v1 = v0 + 0.25, nx = dz, nz = -dx, q = RB;
    need(q.p, 18); need(q.n, 18); need(q.c, 18); need(q.u, 12);
    const N = [f.ux * -nx + f.nx * -nz, 0, f.uz * -nx + f.nz * -nz];
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const X = k === 1 || k === 2 ? x1 : x0, Z = k === 1 || k === 2 ? z1 : z0, Y = k > 1 ? y + h : y;
      q.p.a.set([f.x + f.ux * X + f.nx * Z, Y, f.z + f.uz * X + f.nz * Z], q.p.n); q.p.n += 3;
      q.n.a.set(N, q.n.n); q.n.n += 3;
      q.c.a.set(c, q.c.n); q.c.n += 3;
      q.u.a[q.u.n++] = k === 1 || k === 2 ? w : 0; q.u.a[q.u.n++] = k > 1 ? v1 : v0;
    }
  }
  function railGeo() {
    if (!RB.p.n) return null;
    const g = new T.BufferGeometry(), at = (n, q, k) => g.setAttribute(n, new T.BufferAttribute(q.a.slice(0, q.n), k));
    at('position', RB.p, 3); at('normal', RB.n, 3); at('color', RB.c, 3); at('uv', RB.u, 2);
    g.computeBoundingSphere();
    return g;
  }
  const TERRA = rgb('#a8573a'), WOOD = rgb('#8a6240'), DARK = rgb('#3c4146'), STEEL = rgb('#9aa1a5');

  function balconies(o, b, S, e, f, r, pots) {
    const k = S.bal, fr = (() => { const [x0, z0] = ends(e); return FR(x0, z0, e.nx, e.nz); })(), D = k === 'old' ? 1.05 : k === 'glass' || k === 'glassw' ? 1.55 : 1.3;
    // רצפים של עמודות מרפסת סמוכות הופכים למרפסת אחת ארוכה
    const runs = [];
    for (let i = 0; i < f.n; i++) if ((f.bal >> i % 12) & 1) { const q = runs[runs.length - 1]; if (q && q[1] === i && q[1] - q[0] < 4) q[1] = i + 1; else runs.push([i, i + 1]); }
    const slab = k === 'glass' || k === 'glassw' || k === 'box' ? rgb('#f1f1ee') : mul(S.c, 0.93), wallC = k === 'stack' && S.flg & 2 && S.pat ? S.accC : mul(S.c, 1.0), edge = k === 'box' ? S.accC : slab;
    const row = k === 'glass' || k === 'glassw' || k === 'box' ? 0 : k === 'bars' || k === 'old' ? (b.idx % 2 ? 1 : 2) : 3;
    for (const [i0, i1] of runs) {
      const ext = k === 'glassw' ? 0.35 : k === 'old' ? -0.45 : -0.18, x0 = Math.max(0.1, i0 * f.cw - ext), x1 = Math.min(e.L - 0.1, i1 * f.cw + ext), w = x1 - x0, xm = (x0 + x1) / 2;
      let first = -1;
      for (let fl = 1; fl < S.top; fl++) {
        if (fl === 1 && e.shop) continue;
        if (k === 'box' && (fl + i0) % 2) continue;
        if (first < 0) first = fl;
        const y = fl * FL + 0.02;
        bx(o, fr, xm, y, D / 2, w, 0.2, D, edge, 31);
        const y1 = y + 0.1;
        rail(fr, x0 + 0.03, D - 0.04, x1 - 0.03, D - 0.04, y1, 1.0, row, row === 3 ? wallC : WHITE);
        if (k !== 'stack') { rail(fr, x0 + 0.03, 0, x0 + 0.03, D - 0.04, y1, 1.0, row, row === 3 ? wallC : WHITE); rail(fr, x1 - 0.03, D - 0.04, x1 - 0.03, 0, y1, 1.0, row, row === 3 ? wallC : WHITE); }
        bx(o, fr, xm, y1 + 1.02, D - 0.04, w, 0.05, 0.08, row === 3 ? mul(S.c, 0.88) : DARK, 1 | 8 | 32);
        if (k === 'box') { for (const s of [x0 + 0.06, x1 - 0.06]) bx(o, fr, s, y + 1.45, D / 2, 0.14, 2.9, D, edge, 1 | 2 | 4); bx(o, fr, xm, y + 2.95, D / 2, w, 0.16, D, edge, 31); }
        // כביסה ואנשים במרפסת (js/streetlife.js): רק רושמים את המקום
        const hw = Math.abs(Math.sin(b.idx * 12.9 + fl * 78.2 + i0 * 37.7) * 4375.5) % 1;
        if (hw < 0.42 && w > 1.7 && fl < 9) b.wash.push({ x: fr.x + fr.ux * xm + fr.nx * D, z: fr.z + fr.uz * xm + fr.nz * D, y: y1, a: Math.atan2(fr.nx, fr.nz), w, h: hw / 0.42 });
        const u = r();
        if (u < 0.2) { const px = u < 0.1 ? x0 + 0.35 : x1 - 0.35; bx(o, fr, px, y1 + 0.18, D - 0.35, 0.36, 0.34, 0.36, TERRA, 1 | 2 | 4 | 8); pots.push([fr.x + fr.ux * px + fr.nx * (D - 0.35), fr.z + fr.uz * px + fr.nz * (D - 0.35), u * 60, 0.62, y1 + 0.3]); }
        else if (u < 0.27 && row !== 3) bx(o, fr, xm, y1 + 0.55, D + 0.02, Math.min(1.6, w * 0.5), 0.7, 0.04, rgb(['#d84f3f', '#f1f1ec', '#3f78b5', '#e9c23f'][(u * 1000 | 0) % 4]), 1 | 32);
        else if (u < 0.36 && k !== 'box') { // סוכך בד
          const yt = y + 2.75, c = rgb(['#d9a441', '#b5533c', '#e9e2d0', '#5f8a6a'][b.idx % 4]);
          qd(o, fr, [[x0 + 0.1, yt - 0.55, D + 0.1], [x1 - 0.1, yt - 0.55, D + 0.1], [x1 - 0.1, yt, 0.05], [x0 + 0.1, yt, 0.05]], c, true);
        }
      }
      if (first < 0) continue;
      const yb = first * FL - 0.08, yt = S.top * FL + (S.vols.length && S.vols[0].pent ? 0 : 0.1);
      if (k === 'stack') { for (const x of [x0 + 0.1, x1 - 0.1]) bx(o, fr, x, (yb + yt) / 2, (D + 0.05) / 2, 0.24, yt - yb, D + 0.05, mul(S.c, 0.97), 1 | 2 | 4 | 16); bx(o, fr, xm, yt, D / 2 + 0.05, w + 0.1, 0.22, D + 0.15, mul(S.c, 0.95), 31); if (b.idx % 3 === 0) qd(o, fr, [[x0 - 0.15, yt + 0.12, D + 0.25], [x1 + 0.15, yt + 0.12, D + 0.25], [x1 + 0.15, yt + 0.85, 0], [x0 - 0.15, yt + 0.85, 0]], rgb('#b8553a')); }
      else if (k === 'glassw') bx(o, fr, xm, yt, D / 2, w, 0.2, D, slab, 31);
    }
  }
  // חצר של בית פרטי: גדר אבן נמוכה עם שער מול הדלת, וגדר חיה מאחוריה. ההתנגשויות נרשמות פעם אחת
  function yardOf(b, S) {
    if (b.yard !== undefined) return b.yard;
    b.yard = null;
    const e = S.front;
    if (!e || !S.door || b.used || b.shop) return null;
    const rd = C.nearestRoad(S.door.x, S.door.z, 40);
    if (!rd) return null;
    const D = Math.min(7, rd.d - rd.seg.w / 2 - (rd.seg.rd.t === 'service' ? 0.7 : 3.2)), f = FR(S.door.x, S.door.z, e.nx, e.nz);
    if (D < 1.2 || Math.abs(e.nx * rd.dx + e.nz * rd.dz) > 0.35) return null;
    const [x0, z0, x1, z1] = ends(e), dl = -Math.hypot(S.door.x - x0, S.door.z - z0) - 1.6, dr = Math.hypot(S.door.x - x1, S.door.z - z1) + 1.6, seg = [];
    const ok = (x) => { const X = f.x + f.ux * x + f.nx * D, Z = f.z + f.uz * x + f.nz * D; return C.isFree(X, Z, 0.35) && C.isGrass(X, Z) && C.clear(X, Z, 9); };
    for (const [a, q] of [[dl, -0.85], [0.85, dr]]) {
      let s = null;
      const n = Math.ceil((q - a) / 0.8);
      for (let i = 0; i <= n; i++) { const x = a + ((q - a) * i) / n, g = ok(x); if (g && s === null) s = x; if ((!g || i === n) && s !== null) { const t = g ? x : a + ((q - a) * (i - 1)) / n; if (t - s > 1) seg.push([s, t]); s = null; } }
    }
    if (!seg.length) return null;
    for (const [a, q] of seg) C.addSeg(f.x + f.ux * a + f.nx * D, f.z + f.uz * a + f.nz * D, f.x + f.ux * q + f.nx * D, f.z + f.uz * q + f.nz * D);
    return (b.yard = { f, D, seg, gate: seg.some((s) => Math.abs(s[1] + 0.85) < 0.1) && seg.some((s) => Math.abs(s[0] - 0.85) < 0.1) });
  }
  function yard(o, b, S, hedge, r) {
    const y = yardOf(b, S);
    if (!y) return;
    const u = r(), h = 0.7 + r() * 0.5, c = u < 0.4 ? rgb('#d8c7a4') : u < 0.75 ? mul(S.c, 0.94) : rgb('#c9c5bb'), { f, D } = y, bars = r() < 0.5;
    for (const [a, q] of y.seg) {
      bx(o, f, (a + q) / 2, h / 2, D, q - a, h, 0.22, c, 47); bx(o, f, (a + q) / 2, h + 0.03, D, q - a + 0.06, 0.07, 0.32, mul(c, 1.08), 63);
      if (bars) rail(f, a, D, q, D, h + 0.06, 0.62, 2, WHITE);
      else for (let x = a + 0.4; x < q - 0.2; x += 0.95) hedge.push([f.x + f.ux * x + f.nx * (D - 0.6), f.z + f.uz * x + f.nz * (D - 0.6), x * 7, 1.05 + 0.2 * Math.sin(x * 5)]);
    }
    if (y.gate) { for (const s of [-0.97, 0.97]) { bx(o, f, s, (h + 0.45) / 2, D, 0.3, h + 0.45, 0.34, c, 47); bx(o, f, s, h + 0.49, D, 0.38, 0.08, 0.42, mul(c, 1.08), 63); } rail(f, -0.8, D, 0, D, 0.08, h + 0.2, 2, WHITE); bx(o, f, -0.97, h * 0.8, D + 0.2, 0.22, 0.3, 0.08, rgb('#3f6f9a'), 15); }
    // שביל מהשער לדלת
    bx(o, f, 0, 0.035, D / 2, 1.3, 0.05, D, rgb('#cfc6b4'), 8 | 2 | 4);
  }
  // כיפה של בית כנסת
  function dome(o, x, y, z, R2, c) {
    const f = FR(x, z, 0, 1), N = 14;
    for (let j = 0; j < 5; j++) for (let i = 0; i < N; i++) {
      const at = (a, t) => [Math.sin(a) * Math.cos(t) * R2, y + Math.sin(t) * R2, Math.cos(a) * Math.cos(t) * R2], a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832, t0 = (j / 5) * 1.5708, t1 = ((j + 1) / 5) * 1.5708;
      qd(o, f, [at(a0, t0), at(a1, t0), at(a1, t1), at(a0, t1)], mul(c, i % 2 ? 1 : 0.94));
    }
  }

  // פרטי בניין אחד. o = חוצץ הפרטים של האריח; pots/hedge = שיחים להוספה
  function detail(o, b, pots, hedge) {
    b.wash = [];
    const S = style(b), r = G.rng(b.idx * 31 + 401), pent = S.vols.length && S.vols[0].pent, topY = S.H + (pent ? 1.0 : S.par);
    b.edges.forEach((e, i) => {
      const f = S.F[i];
      if (e.L < 0.6) return;
      const [x0, z0] = ends(e), fr = FR(x0, z0, e.nx, e.nz), xm = e.L / 2;
      // הצד הפנימי של מעקה הגג וראשו
      if (topY > S.H + 0.05) { bx(o, fr, xm, (S.H + topY) / 2, -0.2, e.L, topY - S.H, 0.02, mul(S.c, 0.86), 32); bx(o, fr, xm, topY + 0.03, -0.07 + S.corn * 0.04, e.L + 0.1 + S.corn * 0.1, 0.11, 0.3 + S.corn * 0.1, S.k === 3 ? S.accC : mul(S.c, 0.97), 57, 2); }
      if (S.corn && e.L > 2) bx(o, fr, xm, S.H - 0.02, 0.07, e.L + 0.14, 0.22, 0.14, mul(S.c, 0.95), 31, 2);
      if (f.bal) balconies(o, b, S, e, f, r, pots);
      if (S.fins && e.L > 5) { const st = S.fam === 'office' ? 1 : 3; for (let k = st; k < f.n; k += st) bx(o, fr, k * f.cw, (FL + topY) / 2, 0.2, 0.14, topY - FL, 0.4, S.fam === 'office' ? mul(S.c, 0.92) : S.accC, 1 | 2 | 4 | 16); }
      // גגון לאורך חזית מסחרית, ופס שלט
      if ((S.fam === 'shopc' || S.fam === 'ind') && f.isF && !b.shop && e.L > 4) bx(o, fr, xm, FL + 0.05, 0.65, e.L - 0.3, 0.14, 1.3, S.fam === 'ind' ? STEEL : S.accC, 31);
      if (S.fam === 'tower' && f.isF && !b.used && !b.shop) bx(o, fr, (f.kd + 0.5) * f.cw, FL - 0.1, 0.9, Math.min(e.L, f.cw * 2.2), 0.22, 1.8, S.accC, 31);
    });
    if (S.vols.length) {
      const v = S.vols[0];
      if (v.pent) for (const e of polyEdges(v.p)) {
        const [x0, z0] = ends(e), fr = FR(x0, z0, e.nx, e.nz);
        bx(o, fr, e.L / 2, v.y1 + 0.38, 0.12, e.L + 0.5, 0.16, 0.6, mul(S.c, 0.97), 57);
        // פרגולה על גג הפנטהאוז
        if (e.L > 6 && r() < 0.55 && S.fam !== 'office') { const w = Math.min(5, e.L * 0.5), D = 1.9; for (let k = 0; k <= 7; k++) bx(o, fr, 1 + (k * w) / 7, v.y0 + 2.62, D / 2, 0.08, 0.14, D, WOOD, 31); for (const x of [1, 1 + w]) bx(o, fr, x, v.y0 + 1.3, D - 0.05, 0.11, 2.6, 0.11, WOOD, 39); bx(o, fr, 1 + w / 2, v.y0 + 2.5, D - 0.05, w + 0.2, 0.14, 0.1, WOOD, 63); }
      }
      if (S.rb) for (const w of S.vols) if (!w.pent) for (const e of polyEdges(w.p)) { const [x0, z0] = ends(e), fr = FR(x0, z0, e.nx, e.nz); bx(o, fr, e.L / 2, w.y1 + 0.04, 0.02, e.L + 0.3, 0.14, 0.34, mul(S.c, 0.92), 57); if (e.L < 4 && r() < 0.6) bx(o, fr, e.L / 2, w.y0 + 1.0, 0.03, 0.85, 2.0, 0.04, rgb('#77808a'), 1); }
    }
    // כרכוב תחתון לגגות רעפים
    if (S.hip || b.gable) for (const e of b.edges) { const [x0, z0] = ends(e), fr = FR(x0, z0, e.nx, e.nz); bx(o, fr, e.L / 2, b.h - 0.08, 0.2, e.L + 0.7, 0.13, 0.44, rgb('#efe9dc'), 17 | 6); }
    if (S.yard) yard(o, b, S, hedge, r);
    if (S.dome) { const R2 = Math.min(5, Math.sqrt(b.area) * 0.24), y = b.h, c = rgb(['#c9a24a', '#e9e4d6', '#6f9aa8', '#d8cfb8'][b.idx % 4]); if (C.pip(b.cx, b.cz, b.p)) { const f = FR(b.cx, b.cz, 0, 1); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832, q = FR(b.cx, b.cz, Math.sin(a), Math.cos(a)); bx(o, q, 0, y + 1.0, R2 * 0.97, R2 * 0.46, 2.0, 0.04, mul(S.c, 0.98), 1); } dome(o, b.cx, y + 2, b.cz, R2, c); bx(o, f, 0, y + 2.4 + R2, 0, 0.07, 0.9, 0.07, STEEL, 47); star(o, b.cx, y + 3.1 + R2, b.cz, S.front); } }
    if (S.fam === 'syn' && S.front && S.front.L > 4) { const e = S.front, f = FR(e.mx, e.mz, e.nx, e.nz); starOn(o, f, 0, Math.min(b.h + 0.2, S.H - 0.5 + S.par), 0.17, 0.62, rgb('#8a6a34')); }
    if (S.flag && S.front && S.door) flag(o, S.door.x + S.front.nx * 0.4 + S.front.nz * 2.6, S.door.z + S.front.nz * 0.4 - S.front.nx * 2.6, b.h);
    if (S.vent && b.area > 150) for (let k = 0; k < Math.min(5, b.area / 220); k++) {
      const x = b.minx + 2 + r() * (b.maxx - b.minx - 4), z = b.minz + 2 + r() * (b.maxz - b.minz - 4), g = r();
      if (S.ridge || ![[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every((d) => C.pip(x + d[0], z + d[1], b.p))) continue;
      const f = FR(x, z, 0, 1);
      if (g < 0.6) { bx(o, f, 0, b.h + 0.75, 0, 2.2, 1.3, 1.5, rgb('#c9cecf'), 47); bx(o, f, 0, b.h + 1.42, 0, 1.2, 0.08, 1.2, DARK, 47); } else bx(o, f, 0, b.h + 0.6, 0, 0.6, 1.2, 0.6, STEEL, 47);
    }
  }
  function starOn(o, f, x, y, z, s, c) {
    for (const g of [0, Math.PI]) for (let k = 0; k < 3; k++) {
      const a0 = Math.PI / 2 + g + (k * 2 * Math.PI) / 3, a1 = a0 + (2 * Math.PI) / 3, w = 0.8;
      const P = (a, q) => [x + Math.cos(a) * s * q, y + Math.sin(a) * s * q, z];
      qd(o, f, [P(a0, w), P(a0, 1), P(a1, 1), P(a1, w)], c, true);
    }
  }
  const star = (o, x, y, z, e) => starOn(o, FR(x, z, e ? e.nx : 0, e ? e.nz : 1), 0, y, 0, 0.45, rgb('#d9b85a'));
  function flag(o, x, z, h) {
    const f = FR(x, z, 0, 1), H = h + 2.2, B = rgb('#2f5fb5'), w = rgb('#f7f7f4');
    bx(o, f, 0, H / 2, 0, 0.07, H, 0.07, STEEL, 47);
    const y = H - 0.75;
    qd(o, f, [[0.05, y - 0.5, 0], [1.5, y - 0.56, 0.12], [1.5, y + 0.44, 0.12], [0.05, y + 0.5, 0]], w, true);
    for (const s of [-0.36, 0.36]) for (const q of [-0.012, 0.012]) qd(o, f, [[0.05, y + s - 0.07, q], [1.5, y + s - 0.13, 0.12 + q], [1.5, y + s + 0.01, 0.12 + q], [0.05, y + s + 0.07, q]], B, true);
    for (const q of [-0.05, 0.11]) starOn(o, FR(x, z, 0, 1), 0.78, y - 0.03, 0.03 + q, 0.17, B);
  }
  // גג רעפים לבית שאינו מלבן: שיפועים מכל הצדדים אל משטח קטן. tri(P, U, N) כותב משולש לחוצץ הרעפים
  function hipRoof(b, tri) {
    const S = style(b), q = S.hip, k = 1 + 0.38 / Math.sqrt(b.area / 3.14), rh = Math.min(2.8, Math.sqrt(b.area) * 0.17), n = b.n, T3 = trisOf(b);
    const O = (i) => [b.cx + (b.p[i * 2] - b.cx) * k, b.h, b.cz + (b.p[i * 2 + 1] - b.cz) * k], I = (i) => [q[i * 2], b.h + rh, q[i * 2 + 1]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = O(i), d = O(j), e = I(j), g = I(i), L = Math.hypot(d[0] - a[0], d[2] - a[2]);
      if (L < 0.1) continue;
      let N = [(d[1] - a[1]) * (g[2] - a[2]) - (d[2] - a[2]) * (g[1] - a[1]), (d[2] - a[2]) * (g[0] - a[0]) - (d[0] - a[0]) * (g[2] - a[2]), (d[0] - a[0]) * (g[1] - a[1]) - (d[1] - a[1]) * (g[0] - a[0])];
      const l = Math.hypot(N[0], N[1], N[2]) || 1, s = N[1] < 0 ? -1 : 1;
      N = N.map((v) => (v * s) / l);
      const ux = (d[0] - a[0]) / L, uz = (d[2] - a[2]) / L, uv = (p) => { const x = (p[0] - a[0]) * ux + (p[2] - a[2]) * uz, w = Math.hypot((p[0] - a[0]) - ux * x, (p[2] - a[2]) - uz * x, p[1] - a[1]); return [x / 4, (w / 3.2) * 0.94]; };
      const P = [a, d, e, g], U = P.map(uv);
      for (const t of s > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]]) tri(t.map((v) => P[v]), t.map((v) => U[v]), N);
    }
    for (let t = 0; t < T3.length; t += 3) tri([I(T3[t]), I(T3[t + 1]), I(T3[t + 2])], [[0.1, 0.1], [0.3, 0.1], [0.2, 0.3]], [0, 1, 0]);
  }

  G.BLDG = { R, FL, init, style, material, photo, walls, wallGeo, start: () => reset(scr.w), WB, trisOf, roofTint, rgb, ends, PAL, h01, polyEdges, wq, rowsOf, bitsOf, packC, gableH, detail, railStart: () => reset(RB), railGeo, rail, hipRoof, bx, qd, FR, mul, zoneAt, fa, need };
})();
