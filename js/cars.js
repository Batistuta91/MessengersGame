// רכבים מפורטים בקוד (מחליפים את דגמי data/vehicles.js): גוף מעוגל עם נורמלים רכים, שמשות, קשתות גלגלים,
// חישוקים, פנסים, לוחיות צהובות וקווי דלתות. אותו ממשק של G.VEH ואותם שמות דגמים.
// כל הדגמים חולקים אטלס אחד (קווי דלתות, גריל, חישוקים, לוחיות) — ולכן קריאת ציור אחת לכל דגם.
// z+ = קדימה, x+ = שמאל הרכב.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const low = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const { lerp, clamp } = G;
  const smooth = (t) => t * t * (3 - 2 * t);

  // סוג חומר לכל קודקוד (aKind)
  const MATTE = 0, GLOSS = 1, GLASS = 2, CHROME = 3, HEAD = 4, TAIL = 5, BLINK = 6, ROOM = 7, SIGN = 8;
  const C_TRIM = '#1a1b1e', C_GLASS = '#222b33', C_IN = '#0d0e10', C_CH = '#c4c9ce';

  // ---------- מפרטי הדגמים ----------
  // belt: גובה "קו המותן" (כתף הצד ושפת מכסה המנוע) לאורך הרכב, מאחור לפנים. cab: תא הנוסעים —
  // wb/wt בסיס וראש השמשה הקדמית, rb/rt אחורית, bp עמוד אמצעי, cb/ct סוף חלון צד, tum נטיית הדפנות
  const SPEC = {
    // משפחתית נמוכה (המכונית של משה)
    q_car1: { chr: 1, L: 4.45, W: 1.84, H: 1.43, wr: 0.325, wz: [1.3, -1.32], sill: 0.2, crown: 0.05, rim: 0, nose: 0.17, tail: 0.13,
      belt: [[-2.2, 0.95], [-1.4, 0.97], [0.6, 0.93], [1.2, 0.88], [1.75, 0.8], [2.2, 0.72]], cab: { wb: 1.13, wt: 0.3, rb: -1.72, rt: -0.95, bp: -0.12, cb: -1.18, ct: -0.86, tum: 0.17 } },
    // האצ'בק קטנה
    q_car2: { L: 4.0, W: 1.79, H: 1.5, wr: 0.31, wz: [1.24, -1.2], sill: 0.2, crown: 0.06, rim: 1, nose: 0.18, tail: 0.11,
      belt: [[-2, 0.99], [-1.2, 1.0], [0.6, 0.95], [1.2, 0.9], [1.7, 0.82], [2, 0.75]], cab: { wb: 1.18, wt: 0.42, rb: -1.93, rt: -1.6, bp: -0.06, cb: -1.12, ct: -0.98, tum: 0.15 } },
    // ג'יפון
    q_suv: { chr: 1, L: 4.6, W: 1.92, H: 1.68, wr: 0.36, wz: [1.38, -1.36], sill: 0.27, crown: 0.06, rim: 2, nose: 0.15, tail: 0.1, clad: 1, rails: 1,
      belt: [[-2.3, 1.08], [-1.2, 1.08], [0.6, 1.02], [1.2, 0.99], [1.8, 0.92], [2.3, 0.84]], cab: { wb: 1.2, wt: 0.5, rb: -2.2, rt: -1.86, bp: -0.1, cb: -1.32, ct: -1.12, tum: 0.17 } },
    // קופה ספורטיבית
    q_sport: { L: 4.45, W: 1.88, H: 1.33, wr: 0.33, wz: [1.38, -1.36], sill: 0.16, crown: 0.07, rim: 2, nose: 0.2, tail: 0.15,
      belt: [[-2.2, 0.88], [-1.3, 0.9], [0.4, 0.83], [1.2, 0.78], [1.8, 0.68], [2.2, 0.58]], cab: { wb: 0.98, wt: 0.12, rb: -1.86, rt: -0.72, bp: -0.42, cb: -1.22, ct: -0.8, tum: 0.2 } },
    // מונית
    q_taxi: { chr: 1, L: 4.6, W: 1.84, H: 1.46, wr: 0.315, wz: [1.36, -1.36], sill: 0.2, crown: 0.05, rim: 3, nose: 0.16, tail: 0.13, taxi: 1,
      belt: [[-2.3, 0.98], [-1.4, 0.98], [0.6, 0.94], [1.2, 0.89], [1.8, 0.81], [2.3, 0.73]], cab: { wb: 1.16, wt: 0.36, rb: -1.68, rt: -1.02, bp: -0.12, cb: -1.18, ct: -0.92, tum: 0.16 } },
    r_hatch: { L: 3.85, W: 1.72, H: 1.52, wr: 0.295, wz: [1.21, -1.2], sill: 0.2, crown: 0.07, rim: 3, nose: 0.19, tail: 0.12,
      belt: [[-1.9, 0.98], [-1, 0.97], [0.6, 0.91], [1.1, 0.87], [1.6, 0.79], [1.9, 0.71]], cab: { wb: 1.2, wt: 0.46, rb: -1.85, rt: -1.58, bp: -0.05, cb: -1.08, ct: -1.0, tum: 0.14 } },
    r_sedan: { chr: 1, L: 4.6, W: 1.83, H: 1.45, wr: 0.315, wz: [1.38, -1.4], sill: 0.2, crown: 0.05, rim: 1, nose: 0.17, tail: 0.13,
      belt: [[-2.3, 0.97], [-1.5, 0.98], [0.6, 0.94], [1.2, 0.89], [1.8, 0.81], [2.3, 0.73]], cab: { wb: 1.15, wt: 0.32, rb: -1.78, rt: -0.98, bp: -0.12, cb: -1.22, ct: -0.9, tum: 0.17 } },
    r_suv: { L: 4.7, W: 1.93, H: 1.75, wr: 0.37, wz: [1.42, -1.42], sill: 0.29, crown: 0.05, rim: 0, nose: 0.12, tail: 0.08, clad: 1, rails: 1,
      belt: [[-2.35, 1.12], [-1.2, 1.12], [0.6, 1.08], [1.2, 1.06], [1.9, 1.0], [2.35, 0.92]], cab: { wb: 1.18, wt: 0.58, rb: -2.28, rt: -2.0, bp: -0.08, cb: -1.32, ct: -1.22, tum: 0.15 } },
    r_pickup: { L: 5.2, W: 1.9, H: 1.78, wr: 0.375, wz: [1.62, -1.62], sill: 0.32, crown: 0.05, rim: 2, nose: 0.12, tail: 0.05, clad: 1, bed: -0.72,
      belt: [[-2.6, 1.08], [-1.2, 1.09], [0.6, 1.08], [1.4, 1.06], [2.1, 1.0], [2.6, 0.92]], cab: { wb: 1.36, wt: 0.76, rb: -0.7, rt: -0.58, bp: 0.26, cb: -0.42, ct: -0.38, tum: 0.15 } },
    // מסחרית
    r_van: { L: 5.0, W: 1.95, H: 2.05, wr: 0.335, wz: [1.56, -1.6], sill: 0.24, crown: 0.07, rim: 3, nose: 0.15, tail: 0.06, van: 1,
      belt: [[-2.5, 1.16], [0.6, 1.16], [1.2, 1.14], [1.8, 1.06], [2.2, 0.96], [2.5, 0.86]], cab: { wb: 2.0, wt: 1.0, rb: -2.46, rt: -2.36, bp: 0.42, cb: -2.2, ct: -2.14, tum: 0.11 } },
    // אוטובוס עירוני ירוק
    r_bus: { L: 12, W: 2.5, H: 3.05, wr: 0.48, wz: [3.3, -2.95], sill: 0.32, crown: 0, rim: 4, nose: 0.13, tail: 0.07, bus: 1, tw: 0.28,
      belt: [[-6, 1.2], [6, 1.2]], cab: { wb: 5.97, wt: 5.86, rb: -5.97, rt: -5.92, bp: 0, cb: -5.6, ct: -5.6, tum: 0.05 } },
    // משאית חלוקה: תא נהג + ארגז
    r_truck: { L: 6.4, W: 2.3, H: 3.0, wr: 0.42, wz: [2.2, -1.75], sill: 0.42, crown: 0, rim: 4, nose: 0.16, tail: 0.03, truck: 1, tw: 0.26, bodyL: 1.95, bodyZ: 2.225, bodyH: 2.35,
      belt: [[-1, 1.38], [1, 1.34]], cab: { wb: 0.94, wt: 0.68, rb: -0.95, rt: -0.93, bp: -0.35, cb: -0.35, ct: -0.35, tum: 0.1 } },
    r_mini: { L: 3.6, W: 1.64, H: 1.5, wr: 0.28, wz: [1.16, -1.12], sill: 0.19, crown: 0.07, rim: 3, nose: 0.2, tail: 0.13,
      belt: [[-1.8, 1.0], [-1, 0.98], [0.5, 0.92], [1.0, 0.88], [1.45, 0.8], [1.8, 0.71]], cab: { wb: 1.16, wt: 0.5, rb: -1.76, rt: -1.56, bp: -0.02, cb: -1.02, ct: -0.96, tum: 0.13 } },
    r_wagon: { chr: 1, L: 4.65, W: 1.82, H: 1.5, wr: 0.32, wz: [1.38, -1.36], sill: 0.2, crown: 0.05, rim: 1, nose: 0.17, tail: 0.1, rails: 1,
      belt: [[-2.32, 1.0], [-1.4, 0.99], [0.6, 0.95], [1.2, 0.9], [1.8, 0.82], [2.32, 0.74]], cab: { wb: 1.16, wt: 0.36, rb: -2.24, rt: -1.92, bp: -0.12, cb: -1.3, ct: -1.12, tum: 0.16 } },
    r_mpv: { L: 4.75, W: 1.87, H: 1.74, wr: 0.33, wz: [1.44, -1.42], sill: 0.21, crown: 0.06, rim: 2, nose: 0.18, tail: 0.09,
      belt: [[-2.37, 1.06], [-1.3, 1.05], [0.6, 1.0], [1.3, 0.97], [1.9, 0.88], [2.37, 0.78]], cab: { wb: 1.52, wt: 0.56, rb: -2.3, rt: -2.02, bp: 0.04, cb: -1.3, ct: -1.18, tum: 0.15 } },
    r_cross: { L: 4.25, W: 1.82, H: 1.6, wr: 0.34, wz: [1.3, -1.28], sill: 0.25, crown: 0.06, rim: 0, nose: 0.17, tail: 0.1, clad: 1,
      belt: [[-2.12, 1.08], [-1.2, 1.05], [0.6, 0.99], [1.1, 0.96], [1.65, 0.89], [2.12, 0.8]], cab: { wb: 1.16, wt: 0.46, rb: -2.04, rt: -1.66, bp: -0.08, cb: -1.2, ct: -1.02, tum: 0.16 } },
  };
  const KEYS = Object.keys(SPEC);
  const beltAt = (s, z) => {
    const b = s.belt;
    if (z <= b[0][0]) return b[0][1];
    for (let i = 1; i < b.length; i++)
      if (z <= b[i][0]) {
        // ספליין דרך נקודות הבקרה — קו רציף בלי שבירות
        const p0 = b[Math.max(0, i - 2)], p1 = b[i - 1], p2 = b[i], p3 = b[Math.min(b.length - 1, i + 1)], t = (z - p1[0]) / (p2[0] - p1[0]), d = p2[0] - p1[0];
        const m1 = i > 1 ? ((p2[1] - p0[1]) / (p2[0] - p0[0])) * d : p2[1] - p1[1], m2 = i < b.length - 1 ? ((p3[1] - p1[1]) / (p3[0] - p1[0])) * d : p2[1] - p1[1];
        const t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[1] + (t3 - t2) * m2;
      }
    return b[b.length - 1][1];
  };

  // ---------- אטלס ----------
  const AW = 2048, AH = 2456, RS = 520, RF = 252, RH = 176;
  const REG = {};
  KEYS.forEach((k, i) => {
    const s = SPEC[k], r = (REG[k] = {});
    if (s.bus) {
      r.S = [4, 1064, 1016, 262];
      r.S2 = [1028, 1064, 1016, 262];
      r.F = [4, 1334, 268, 330];
      r.R = [280, 1334, 268, 330];
    } else {
      const x = (i % 2) * 1024, y = ((i / 2) | 0) * RH;
      const X = s.truck ? 0 : x, Y = s.truck ? 5 * RH : i > 11 ? 2048 + (((i - 12) / 2) | 0) * RH : y;
      r.S = [X + 2, Y + 2, RS - 8, RH - 4];
      r.F = [X + RS, Y + 2, RF - 4, RH - 4];
      r.R = [X + RS + RF, Y + 2, RF - 4, RH - 4];
    }
  });
  const WHEEL = (n) => [560 + n * 292, 1340, 280, 280];
  const PLATE = (n) => n > 11 ? [4 + (n - 12) * 250, 2404, 240, 46] : [1040 + (n % 4) * 250, 900 + ((n / 4) | 0) * 52, 240, 46];
  const SIGNR = [4, 1690, 520, 90], SIGN2 = [540, 1690, 200, 90], TAXIR = [760, 1690, 240, 90];
  // קווי האוטובוס לפי עיר: יעד → מספרי קווים, מהרשימה שדודו שלח. קו עירוני מציג את שם העיר.
  // בהוד השרון רק שני קווים ברשימה מתחילים בעיר, ולכן נוספו קווים שמסתיימים בכפר סבא השכנה (מוצגים רק לכיוונה)
  const LINES = {
    pt: ['פתח תקווה', { 'בת ים': '1', 'כפר קאסם': '5', 'עירוני': '16 22 23 25 31 61 62 63א 88א 91 96 97 98א 99 333', 'ראש העין': '17 27', 'תל אביב': '20 34 49 50 51 64 66 82 128 166 238 266 466', 'רמת גן': '21א 48 69 87 287', 'חולון': '38 41 143 145', 'כפר סבא': '42 561', 'קריית אונו': '47', 'נופים': '65', 'גני תקווה': '75', 'אור יהודה': '76 77 78', 'שדי חמד': '83א', 'מזור': '84', 'שוהם': '85 535', 'אריאל': '86 95 486', 'נחשונים': '89', 'בני ברק': '92 138 292', 'הרצליה': '127 551 553', 'קלנסווה': '140', 'כוכב יאיר': '142', 'קדומים': '152', 'באר יעקב': '159', 'רחובות': '164 165 249', 'אלעד': '179 279', 'נירית': '183', 'אורנית': '184', 'עץ אפרים': '185', 'מודיעין': '201 202', 'בית אריה': '257', 'אשדוד': '317', 'קריית גת': '372', 'בית שמש': '408', 'ירושלים': '426 427', 'נתב"ג': '446', 'נתניה': '616 641', 'ג\'ת': '620', 'חצור הגלילית': '847', 'מודיעין עילית': '872 882 892', 'חיפה': '921 947' }],
    rh: ['ראש העין', { 'פתח תקווה': '17 27', 'קריית אונו': '30', 'בני ברק': '37 470', 'תל אביב': '250 282 471 472 473', 'רעננה': '252', 'כפר סבא': '576' }],
    hod: ['הוד השרון', { 'תל אביב': '248 570', 'כפר סבא': '42 231 259 561 564 576' }, 'כפר סבא'],
  };
  const SLOT = [[0, 0], [0, 94], [0, 188], [1010, 0], [1010, 94], [1010, 188]];
  // שישה קווים שונים בכל טעינה, לכל אחד אחד משני הכיוונים. אקראיות נפרדת, כדי שמבנה העיר לא ישתנה
  let picked = null;
  function routes() {
    if (picked) return picked;
    const [home, to, one] = LINES[(window.CITY_DATA || {}).id] || LINES.hod, r = G.rng((Date.now() % 1e6) + 1), all = [];
    for (const k in to) for (const n of to[k].split(' ')) all.push([n, k === 'עירוני' || (k !== one && r() < 0.35) ? home : k]);
    picked = SLOT.map(([dx, dy]) => [...all.splice((r() * all.length) | 0, 1)[0], dx, dy]);
    return picked;
  }
  const WHITE = [2030, 2030];
  const HLR = [4, 1974, 420, 68], TLR = [440, 1974, 420, 68], TLV = [876, 1974, 68, 68];
  // פנס קדמי: בית כהה, שתי עדשות ופס אור יום. פנס אחורי: זכוכית אדומה, פס לד ואור רוורס (u: מהמרכז אל הפינה)
  function drawLamps(g) {
    const box = ([x, y, w, h], f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
    box(HLR, (w, h) => {
      const q = g.createLinearGradient(0, 0, 0, h);
      q.addColorStop(0, '#15181c'); q.addColorStop(0.55, '#3b4249'); q.addColorStop(1, '#1c2024');
      g.fillStyle = q; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(190,200,210,.22)'; g.lineWidth = 1.2;
      for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(i * 17, 0); g.lineTo(i * 17 + 10, h); g.stroke(); }
      for (const [cx, r] of [[0.2, 25], [0.47, 23]]) {
        const X = cx * w, Y = h * 0.44, ring = (k, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, r * k * 1.15, r * k, 0, 0, 7); g.fill(); };
        ring(1, '#0c0e10'); ring(0.92, '#aab3bb'); ring(0.8, '#1a1d21');
        const e = g.createRadialGradient(X - 5, Y - 6, 1, X, Y, r * 0.75);
        e.addColorStop(0, '#ffffff'); e.addColorStop(0.35, '#c9d6e0'); e.addColorStop(1, '#4e5b67');
        g.fillStyle = e; g.beginPath(); g.ellipse(X, Y, r * 0.8, r * 0.7, 0, 0, 7); g.fill();
      }
      g.strokeStyle = '#f6fafc'; g.lineWidth = 6.5; g.beginPath(); g.moveTo(w * 0.03, h - 7); g.lineTo(w * 0.62, h - 7); g.lineTo(w * 0.72, h * 0.22); g.stroke();
      g.fillStyle = '#6b3d12'; g.fillRect(w * 0.77, h * 0.2, w * 0.23, h * 0.6);
    });
    box(TLR, (w, h) => {
      g.fillStyle = '#5d0a10'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#85111a'; for (let i = 0; i < 24; i++) g.fillRect(i * 18, 0, 9, h);
      g.fillStyle = '#e8ebee'; g.fillRect(w * 0.1, h * 0.68, w * 0.24, h * 0.22);
      g.strokeStyle = '#ff5148'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, h * 0.36); g.lineTo(w * 0.86, h * 0.36); g.lineTo(w * 0.92, h * 0.86); g.stroke();
      g.fillStyle = 'rgba(20,4,6,.7)'; g.fillRect(0, 0, w, 4); g.fillRect(0, h - 4, w, 4);
    });
    // אנכי (מסחרית וטנדר)
    box(TLV, (w, h) => {
      g.fillStyle = '#6d0c13'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ff5148'; g.lineWidth = 9; g.strokeRect(12, 24, w - 24, h * 0.32);
      g.fillStyle = '#e8ebee'; g.fillRect(10, h - 16, w - 20, 11);
    });
  }

  let atlas = null;
  function makeAtlas() {
    if (atlas) return atlas;
    const c = document.createElement('canvas'), S = low ? 0.5 : 1.5;
    c.width = AW * S;
    c.height = AH * S;
    const g = c.getContext('2d'), rnd = G.rng(70707);
    g.scale(S, S);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, AW, AH);
    g.lineJoin = g.lineCap = 'round';
    G2 = g;
    for (const k of KEYS) drawModel(g, k, rnd);
    for (let i = 0; i < 5; i++) drawWheel(g, WHEEL(i), i);
    drawLamps(g);
    KEYS.forEach((k, i) => drawPlate(g, PLATE(i), rnd));
    // שלטי יעד לאוטובוס ושלט מונית
    const sign = ([x, y, w, h], txt, size, bg, fg, font) => {
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.fillStyle = bg;
      g.fillRect(x, y, w, h);
      g.fillStyle = fg;
      g.font = `bold ${size}px ${font || 'Arial, sans-serif'}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.direction = 'rtl';
      g.fillText(txt, x + w / 2, y + h / 2 + 3, w - 12);
      g.restore();
    };
    for (const [n, to, dx, dy] of routes()) {
      sign([SIGNR[0] + dx, SIGNR[1] + dy, SIGNR[2], SIGNR[3]], n + '  ' + to, 58, '#120d05', '#ffb52a');
      sign([SIGN2[0] + dx, SIGN2[1] + dy, SIGN2[2], SIGN2[3]], n, 72, '#120d05', '#ffb52a');
    }
    sign(TAXIR, 'מונית', 62, '#ffe03a', '#15130a');
    atlas = new T.CanvasTexture(c);
    atlas.anisotropy = low ? 2 : 8;
    return atlas;
  }
  function drawPlate(g, [x, y, w, h], rnd) {
    g.fillStyle = '#15130a';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#ffcf1a';
    g.fillRect(x + 2, y + 2, w - 4, h - 4);
    g.fillStyle = '#1d4fb5';
    g.fillRect(x + 2, y + 2, 24, h - 4);
    g.fillStyle = '#fff';
    g.fillRect(x + 6, y + 8, 16, 11);
    g.fillStyle = '#1d4fb5';
    g.fillRect(x + 6, y + 10, 16, 1.5);
    g.fillRect(x + 6, y + 15.5, 16, 1.5);
    g.fillStyle = '#fff';
    g.font = 'bold 13px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = 'ltr';
    g.fillText('IL', x + 14, y + 33);
    const d = (n) => Array.from({ length: n }, () => (rnd() * 10) | 0).join('');
    g.fillStyle = '#15130a';
    g.font = 'bold 37px Arial, sans-serif';
    g.fillText(d(3) + '-' + d(2) + '-' + d(3), x + 26 + (w - 28) / 2, y + h / 2 + 2, w - 40);
  }
  // פני הגלגל: דופן הצמיג וחישוק (5 עיצובים)
  function drawWheel(g, [x, y, w], n) {
    g.save();
    g.beginPath();
    g.rect(x, y, w, w);
    g.clip();
    g.translate(x + w / 2, y + w / 2);
    const R = w / 2;
    g.fillStyle = '#17181a';
    g.fillRect(-R, -R, w, w);
    g.strokeStyle = '#26282b';
    g.lineWidth = 3;
    for (const r of [0.94, 0.8]) {
      g.beginPath();
      g.arc(0, 0, R * r, 0, 7);
      g.stroke();
    }
    const disc = (r, c) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, R * r, 0, 7);
      g.fill();
    };
    const steel = n === 3 || n === 4, metal = g.createLinearGradient(-R * 0.6, -R * 0.7, R * 0.6, R * 0.7);
    metal.addColorStop(0, '#f1f3f5');
    metal.addColorStop(0.5, '#b3b9bf');
    metal.addColorStop(1, '#8a9096');
    disc(0.73, '#0c0d0e');
    disc(0.71, n === 2 ? '#c9ced2' : metal);
    disc(0.65, '#141517');
    // דיסק הבלם נראה בין החישורים
    if (!steel) {
      disc(0.44, '#5a5e62');
      disc(0.2, '#26282a');
    }
    g.fillStyle = metal;
    const N = [5, 10, 6, 8, 8][n];
    if (steel) {
      disc(0.65, n === 4 ? '#d4d7d9' : metal);
      for (let i = 0; i < N; i++) {
        g.save();
        g.rotate((i / N) * Math.PI * 2);
        g.fillStyle = '#1c1d20';
        g.beginPath();
        g.ellipse(0, -R * 0.49, R * (n === 4 ? 0.075 : 0.05), R * (n === 4 ? 0.075 : 0.11), 0, 0, 7);
        g.fill();
        g.restore();
      }
      if (n === 4) {
        disc(0.33, '#8f9498');
        disc(0.27, '#c6cacd');
      }
    } else
      for (let i = 0; i < N; i++) {
        g.save();
        g.rotate((i / N) * Math.PI * 2);
        const w0 = [0.1, 0.05, 0.075][n] * R, w1 = [0.15, 0.045, 0.11][n] * R;
        g.fillStyle = metal;
        g.beginPath();
        g.moveTo(-w0, 0);
        g.lineTo(-w1, -R * 0.67);
        g.lineTo(w1, -R * 0.67);
        g.lineTo(w0, 0);
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,.35)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-w0, -R * 0.1);
        g.lineTo(-w1, -R * 0.66);
        g.moveTo(w0, -R * 0.1);
        g.lineTo(w1, -R * 0.66);
        g.stroke();
        if (n === 0) {
          g.fillStyle = '#17181a';
          g.beginPath();
          g.moveTo(0, -R * 0.24);
          g.lineTo(-w1 * 0.42, -R * 0.62);
          g.lineTo(w1 * 0.42, -R * 0.62);
          g.fill();
        }
        g.restore();
      }
    disc(0.15, '#aeb4b9');
    disc(0.1, '#33363a');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283 + 0.6;
      g.fillStyle = '#3a3d41';
      g.beginPath();
      g.arc(Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2, R * 0.022, 0, 7);
      g.fill();
    }
    g.restore();
  }
  // קווי דלתות, מסגרות חלונות, צללית מושבים, גריל — ציור אחד לכל דגם
  function drawModel(g, k, rnd) {
    const s = SPEC[k], r = REG[k], L = s.bodyL || s.L, H = s.bodyH || s.H, W = s.W, c = s.cab;
    const view = (R, w) => {
      const [x, y, rw, rh] = R;
      const X = (v) => x + ((v + w / 2) / w) * rw, Y = (v) => y + rh - (v / H) * rh;
      return { X, Y, sx: rw / w, sy: rh / H, line(pts, lw, col) {
        if (!col && lw < 2.5) this.line(pts, lw * 3.4, 'rgba(8,9,11,.13)');
        g.strokeStyle = col || 'rgba(8,9,11,.82)';
        g.lineWidth = lw;
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
        g.stroke();
      }, poly(pts, col) {
        g.fillStyle = col;
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
        g.closePath();
        g.fill();
      }, rect(x0, y0, x1, y1, rad, col) {
        g.fillStyle = col;
        const a = X(x0), b = Y(y1), ww = X(x1) - a, hh = Y(y0) - b, q = Math.min(rad, ww / 2, hh / 2);
        g.beginPath();
        g.moveTo(a + q, b);
        g.arcTo(a + ww, b, a + ww, b + hh, q);
        g.arcTo(a + ww, b + hh, a, b + hh, q);
        g.arcTo(a, b + hh, a, b, q);
        g.arcTo(a, b, a + ww, b, q);
        g.fill();
      } };
    };
    const clip = (R, f) => {
      g.save();
      g.beginPath();
      g.rect(R[0] - 1, R[1] - 1, R[2] + 2, R[3] + 2);
      g.clip();
      f();
      g.restore();
    };
    const dirt = (R) => {
      const gr = g.createLinearGradient(0, R[1] + R[3] * 0.62, 0, R[1] + R[3] * 0.93);
      gr.addColorStop(0, 'rgba(60,52,44,0)');
      gr.addColorStop(1, 'rgba(60,52,44,.32)');
      g.fillStyle = gr;
      g.fillRect(R[0], R[1], R[2], R[3]);
    };
    const yb = (z) => beltAt(s, z);
    if (s.bus) return drawBus(g, s, r, view, clip, dirt, rnd);
    // ----- צד -----
    clip(r.S, () => {
      const v = view(r.S, L);
      dirt(r.S);
      if (s.truck) {
        v.line([[-0.62, 0.5], [-0.62, 2.1]], 2.4);
        v.line([[0.62, 1.34], [0.62, 0.95], [0.5, 0.86]], 2.4);
        v.line([[-0.62, 1.36], [0.9, 1.34]], 2);
        v.rect(-0.5, 1.2, -0.3, 1.25, 3, '#1b1c1f');
        winSide(v, s, 0, rnd);
        return;
      }
      const top = H - 0.07, wf = s.wz[0], wrr = s.wz[1], R = s.wr + 0.06;
      const zd = Math.min(wf - R - 0.06, c.wb - 0.28), sill = s.sill + 0.09;
      // דלת קדמית, עמוד אמצעי, דלת אחורית שעוקפת את קשת הגלגל
      v.line([[zd + 0.06, yb(zd) - 0.02], [zd, yb(zd) - 0.2], [zd - 0.02, sill + 0.05], [zd - 0.08, sill]], 1.9);
      v.line([[zd - 0.08, sill], [c.bp, sill]], 1.9);
      const bx = c.bp + 0.01;
      v.line([[bx, top], [bx, sill]], 1.9);
      if (s.van) {
        // דלת הזזה ומסילה
        v.line([[bx - 1.15, H - 0.2], [bx - 1.15, sill]], 1.9);
        v.line([[bx, H - 0.2], [bx - 1.15, H - 0.2]], 1.6);
        v.line([[bx, sill], [bx - 1.15, sill]], 1.6);
        v.line([[bx - 1.15, 1.02], [-2.2, 1.02]], 3.2);
      } else {
        const e = c.cb + 0.02, a0 = Math.max(wrr + R * 0.75, wrr + 0.2);
        v.line([[bx, sill], [wrr + R + 0.05, sill], [wrr + R + 0.02, s.wr + 0.12], [a0, s.wr + R + 0.02], [Math.max(e, wrr + 0.02), yb(e) - 0.16], [e, yb(e)]], 1.9);
      }
      // קו אופי עדין: צל ומעליו ברק
      const ln = [];
      for (let z = -L / 2 + 0.35; z < L / 2 - 0.5; z += 0.2) ln.push([z, s.sill + (yb(z) - s.sill) * 0.77]);
      v.line(ln, 2.6, 'rgba(0,0,0,.13)');
      // פתח תדלוק
      if (!s.van && !s.bed) {
        const fz = Math.min(wrr + 0.02, c.cb - 0.2), fy = yb(fz) - 0.2;
        v.line([[fz - 0.08, fy - 0.07], [fz + 0.08, fy - 0.07], [fz + 0.08, fy + 0.07], [fz - 0.08, fy + 0.07], [fz - 0.08, fy - 0.07]], 1.2, 'rgba(8,9,11,.6)');
      }
      // שקע מתחת לידיות
      for (const z of s.van ? [bx + 0.16, bx - 0.2] : s.bed ? [bx + 0.16, c.cb + 0.2] : [bx + 0.17, c.cb + 0.14]) v.rect(z - 0.11, yb(z) - 0.165, z + 0.11, yb(z) - 0.1, 4, 'rgba(10,10,12,.5)');
      winSide(v, s, top, rnd);
    });
    // ----- חזית -----
    clip(r.F, () => {
      const v = view(r.F, W);
      dirt(r.F);
      const hb = yb(L / 2), lo = s.sill;
      if (s.truck) {
        v.rect(-0.8, 0.82, 0.8, 1.16, 8, '#191a1d');
        for (let i = 0; i < 4; i++) v.line([[-0.76, 0.88 + i * 0.075], [0.76, 0.88 + i * 0.075]], 1.6, '#4a4d52');
        v.rect(-1.1, 0.42, 1.1, 0.7, 6, '#2b2d31');
        winFront(v, s, c.wt, rnd);
        return;
      }
      const suv = s.clad || s.van, gy = suv ? hb - 0.27 : hb - 0.16, gh = suv ? 0.19 : 0.08, gw = suv ? 0.44 : 0.4;
      // גריל עליון עם פסים
      v.rect(-gw, gy, gw, gy + gh, 7, '#101113');
      for (let i = 1; i < (suv ? 5 : 3); i++) v.line([[-gw + 0.03, gy + (gh * i) / (suv ? 5 : 3)], [gw - 0.03, gy + (gh * i) / (suv ? 5 : 3)]], 1.3, '#4c5056');
      // חריץ מכסה המנוע ושפה תחתונה שחורה
      v.line([[-0.6, hb - 0.012], [0.6, hb - 0.012]], 1.6);
      v.rect(-W, -0.1, W, lo + 0.035, 0, '#141517');
      // פגוש: פתח אוויר תחתון, חריצי ערפל וקו מכסה מנוע
      const by = lo + 0.05, bh = suv ? 0.19 : 0.16;
      v.poly([[-0.58, by], [0.58, by], [0.5, by + bh], [-0.5, by + bh]], '#121315');
      for (let i = 1; i < 4; i++) v.line([[-0.52, by + (bh * i) / 4], [0.52, by + (bh * i) / 4]], 1.2, '#3a3d42');
      for (const q of [-1, 1]) v.poly([[q * 0.66, by + 0.02], [q * 0.84, by + 0.06], [q * 0.82, by + 0.18], [q * 0.68, by + 0.13]], '#131416');
      v.line([[-W / 2, lo + (hb - lo) * 0.6], [-0.62, lo + (hb - lo) * 0.58], [-0.5, hb - 0.2]], 1.2, 'rgba(8,9,11,.4)');
      v.line([[W / 2, lo + (hb - lo) * 0.6], [0.62, lo + (hb - lo) * 0.58], [0.5, hb - 0.2]], 1.2, 'rgba(8,9,11,.4)');
      winFront(v, s, 0, rnd);
    });
    // ----- אחור -----
    clip(r.R, () => {
      const v = view(r.R, W);
      dirt(r.R);
      const hb = yb(-L / 2), lo = s.sill;
      if (s.truck) return;
      // פגוש, דיפיוזר, תא מטען
      v.poly([[-0.66, 0], [0.66, 0], [0.58, lo + 0.15], [-0.58, lo + 0.15]], '#17181a');
      v.line([[-W / 2, lo + 0.27], [W / 2, lo + 0.27]], 1.7, 'rgba(8,9,11,.65)');
      const tx = W / 2 - 0.2;
      if (s.van) {
        v.line([[0, lo + 0.27], [0, H]], 2.2);
        v.line([[-tx, lo + 0.27], [-tx, H - 0.1], [tx, H - 0.1], [tx, lo + 0.27]], 1.8);
      } else if (s.bed) v.line([[-tx + 0.02, lo + 0.27], [-tx + 0.02, hb], [tx - 0.02, hb], [tx - 0.02, lo + 0.27]], 2);
      else v.line([[-tx + 0.12, hb], [-tx + 0.17, lo + 0.27], [tx - 0.17, lo + 0.27], [tx - 0.12, hb]], 1.7);
      // שקע ללוחית
      v.rect(-0.31, lo + 0.31, 0.31, lo + 0.47, 5, 'rgba(12,13,15,.55)');
      winBack(v, s, rnd);
    });
  }
  const cabRows = [0, 0.05, 0.5, 0.9, 1];
  // נקודת פינה בתא: גובה לפי הבסיס
  const cabY = (s, z, t) => lerp(beltAt(s, z) - 0.012, (s.bodyH || s.H) - 0.075, t);
  const FR = '#050608', SEAT = '#6d747b', SEAT2 = '#525960';
  function pane(v, pts, inner) {
    g_clipPoly(v, pts, inner);
    v.line(pts.concat([pts[0], pts[1]]), 5, FR);
  }
  let G2 = null;
  function g_clipPoly(v, pts, f) {
    const g = G2;
    g.save();
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(v.X(p[0]), v.Y(p[1])) : g.moveTo(v.X(p[0]), v.Y(p[1]))));
    g.closePath();
    g.clip();
    f();
    g.restore();
  }
  // מושב + משענת ראש כצללית מאחורי הזכוכית
  const seatSide = (v, z, y) => {
    v.rect(z - 0.17, y - 0.5, z + 0.1, y + 0.1, 8, SEAT2);
    v.rect(z - 0.13, y + 0.13, z + 0.01, y + 0.29, 5, SEAT);
  };
  function winSide(v, s, top, rnd) {
    const C = cabCols(s);
    for (let i = 3; i < C.length - 1; i++) {
      if (C[i].k !== 'gs') continue;
      const a = C[i], b = C[i + 1], p = (q, t) => [lerp(q.zb, q.zt, t), cabY(s, lerp(q.zb, q.zt, t), t)];
      const pts = [p(a, 0.05), p(a, 0.5), p(a, 0.9), p(b, 0.9), p(b, 0.5), p(b, 0.05)];
      pane(v, pts, () => {
        const yb0 = cabY(s, a.zb, 0);
        v.rect(-9, 0, 9, yb0 + 0.05, 0, '#8a9198');
        seatSide(v, b.zb + 0.2, yb0 + 0.08);
        // משולש עמוד אחורי/קדמי קטן
        if (i === 3 && !s.truck) v.line([[a.zb - 0.2, yb0], [a.zb - 0.32, yb0 + 0.3]], 4, FR);
      });
    }
  }
  function winFront(v, s, z, rnd) {
    const c = s.cab, xb = s.W / 2 - 0.16, xt = xb - c.tum - 0.0, H = s.bodyH || s.H, y0 = cabY(s, c.wb - 0.1, 0.05), y1 = cabY(s, c.wt, 0.9);
    pane(v, [[-xb, y0], [-lerp(xb, xt, 0.9), y1], [lerp(xb, xt, 0.9), y1], [xb, y0]], () => {
      v.rect(-2, 0, 2, y0 + 0.07, 0, '#5c636a');
      for (const q of [-0.36, 0.36]) {
        v.rect(q - 0.23, 0, q + 0.23, y0 + 0.2, 10, SEAT2);
        v.rect(q - 0.12, y0 + 0.22, q + 0.12, y0 + 0.36, 6, SEAT);
      }
      // נהג (שמאל = x חיובי) והגה, מראה
      v.rect(0.25, y0 + 0.17, 0.47, y0 + 0.43, 12, '#8f7f72');
      v.rect(0.16, y0 - 0.1, 0.56, y0 + 0.17, 10, '#7b8894');
      v.line([[0.18, y0 + 0.02], [0.24, y0 + 0.12], [0.48, y0 + 0.12], [0.54, y0 + 0.02]], 3, FR);
      v.rect(-0.11, y1 - 0.13, 0.11, y1 - 0.06, 3, FR);
    });
    // מגבים
    v.line([[-0.55, y0 + 0.02], [0.0, y0 + 0.07]], 2.2, FR);
    v.line([[0.05, y0 + 0.02], [0.6, y0 + 0.07]], 2.2, FR);
  }
  function winBack(v, s) {
    const c = s.cab, H = s.H, xb = s.W / 2 - 0.2, xt = xb - c.tum + 0.02;
    const t0 = s.van ? 0.3 : 0.05, t1 = 0.9, y0 = cabY(s, c.rb, t0), y1 = cabY(s, c.rt, t1);
    const inner = () => {
      for (const q of [-0.4, 0, 0.4]) v.rect(q - 0.12, y0 + 0.03, q + 0.12, y0 + 0.17, 6, SEAT2);
      for (let i = 1; i < 6; i++) v.line([[-1, lerp(y0, y1, i / 6)], [1, lerp(y0, y1, i / 6)]], 0.8, 'rgba(120,80,50,.5)');
    };
    if (s.van) for (const q of [-1, 1]) pane(v, [[q * 0.07, y0], [q * 0.07, y1], [q * lerp(xb, xt, 0.9), y1], [q * xb, y0]], () => {});
    else pane(v, [[-xb, y0], [-lerp(xb, xt, t1), y1], [lerp(xb, xt, t1), y1], [xb, y0]], inner);
  }
  // דלתות האוטובוס בצד ימין: [z1, z2]
  const BUS_DOORS = [[4.05, 5.35], [-0.65, 0.95], [-5.0, -3.85]];
  function drawBus(g, s, r, view, clip, dirt, rnd) {
    const people = (v, a, b, y, step) => {
      for (let z = a; z < b; z += step * (0.7 + rnd() * 0.7)) {
        if (rnd() < 0.35) continue;
        const h = y + 0.36 + rnd() * 0.12, col = ['#8a7d70', '#6c7884', '#7d6a62', '#5d6873'][(rnd() * 4) | 0];
        v.rect(z - 0.21, y - 0.5, z + 0.21, h - 0.13, 9, col);
        v.rect(z - 0.1, h - 0.1, z + 0.1, h + 0.14, 8, '#9a8576');
      }
    };
    for (const right of [true, false])
      clip(right ? r.S : r.S2, () => {
        const v = view(right ? r.S : r.S2, s.L), R = right ? r.S : r.S2;
        dirt(R);
        // פסי עיצוב בהירים אי אפשר (כפל בלבד) — פסים כהים וקווי פחים
        v.poly([[-6, 0.32], [-6, 0.62], [6, 0.52], [6, 0.32]], 'rgba(20,40,30,.35)');
        for (let z = -5.2; z < 5; z += 1.3) v.line([[z, 0.34], [z, 1.18]], 0.9, 'rgba(8,9,11,.35)');
        v.line([[-6, 1.05], [6, 1.05]], 0.9, 'rgba(8,9,11,.4)');
        const y0 = cabY(s, 0, 0.05), y1 = cabY(s, 0, 0.9);
        // סרט חלונות
        v.rect(-5.62, y0 - 0.02, 5.6, y1 + 0.02, 0, FR);
        const xs = [-5.55, -3.72, -2.0, -0.72, 1.02, 2.5, 3.95, 5.5];
        for (let i = 0; i < xs.length - 1; i++) {
          v.rect(xs[i] + 0.05, y0 + 0.05, xs[i + 1] - 0.05, y1 - 0.04, 5, '#ffffff');
          g.save();
          g.beginPath();
          g.rect(v.X(xs[i] + 0.05), v.Y(y1 - 0.04), v.X(xs[i + 1] - 0.05) - v.X(xs[i] + 0.05), v.Y(y0 + 0.05) - v.Y(y1 - 0.04));
          g.clip();
          v.rect(-6, y0, 6, y0 + 0.16, 0, '#7d878f');
          people(v, xs[i] + 0.35, xs[i + 1] - 0.1, y0 + 0.12, 0.62);
          v.line([[xs[i], y1 - 0.3], [xs[i + 1], y1 - 0.3]], 1.4, FR);
          v.line([[(xs[i] + xs[i + 1]) / 2, y0], [(xs[i] + xs[i + 1]) / 2, y1]], 1.8, '#c9b23a');
          g.restore();
        }
        if (right)
          for (const [a, b] of BUS_DOORS) {
            const m = (a + b) / 2;
            v.rect(a, 0.36, b, 2.62, 2, FR);
            for (const [p, q] of [[a, m], [m, b]]) {
              v.rect(p + 0.06, 0.46, q - 0.06, 2.54, 5, '#ffffff');
              v.rect(p + 0.06, 0.46, q - 0.06, 0.62, 3, '#6a737a');
              v.line([[p + 0.13, 0.9], [p + 0.13, 1.7]], 2, '#c9b23a');
            }
          }
      });
    clip(r.F, () => {
      const v = view(r.F, s.W);
      dirt(r.F);
      v.rect(-1.12, 1.16, 1.12, 2.86, 14, FR);
      v.rect(-1.05, 1.24, 1.05, 2.5, 12, '#ffffff');
      g.save();
      g.beginPath();
      g.rect(v.X(-1.05), v.Y(2.5), v.X(1.05) - v.X(-1.05), v.Y(1.24) - v.Y(2.5));
      g.clip();
      v.rect(-1.1, 1.2, 1.1, 1.45, 0, '#5c636a');
      v.rect(0.3, 1.3, 0.95, 1.78, 12, '#7b8894');
      v.rect(0.5, 1.76, 0.75, 2.08, 12, '#98867a');
      v.line([[0.35, 1.4], [0.45, 1.56], [0.8, 1.56], [0.9, 1.4]], 4, FR);
      for (const [q, y] of [[-0.6, 1.62], [-0.15, 1.75]]) { v.rect(q - 0.16, 1.3, q + 0.16, y, 9, '#5d6873'); v.rect(q - 0.09, y + 0.02, q + 0.09, y + 0.24, 8, '#80736a'); }
      g.restore();
      v.line([[-0.95, 1.27], [-0.1, 1.42]], 3, FR);
      v.line([[0.05, 1.27], [0.9, 1.42]], 3, FR);
      v.rect(-0.75, 0.42, 0.75, 0.66, 8, '#17181b');
      for (let i = 0; i < 3; i++) v.line([[-0.7, 0.48 + i * 0.06], [0.7, 0.48 + i * 0.06]], 1.4, '#45484d');
      v.line([[-1.25, 0.76], [1.25, 0.76]], 1.6, 'rgba(8,9,11,.6)');
    });
    clip(r.R, () => {
      const v = view(r.R, s.W);
      dirt(r.R);
      v.rect(-0.98, 1.55, 0.98, 2.5, 12, FR);
      v.rect(-0.92, 1.61, 0.92, 2.44, 10, '#ffffff');
      for (const q of [-0.55, 0, 0.5]) { v.rect(q - 0.18, 1.55, q + 0.18, 1.8, 9, '#5d6873'); v.rect(q - 0.09, 1.82, q + 0.09, 2.03, 8, '#80736a'); }
      // תא מנוע עם רפפות
      v.line([[-0.9, 0.62], [-0.9, 1.42], [0.9, 1.42], [0.9, 0.62], [-0.9, 0.62]], 2);
      v.rect(-0.75, 1.05, 0.75, 1.34, 5, '#17181b');
      for (let i = 0; i < 5; i++) v.line([[-0.72, 1.09 + i * 0.052], [0.72, 1.09 + i * 0.052]], 1.5, '#45484d');
      v.rect(-1.25, 0, 1.25, 0.42, 0, '#1a1b1e');
    });
  }

  // ---------- בונה הגאומטריה ----------
  const col = new T.Color();
  class Builder {
    constructor() {
      this.f = [];
      this.oz = 0;
      this.ref = [0, 0.6, 0];
    }
    // משולש: נקודות [x,y,z], o: {c צבע, p צבע־גוף, k סוג, uv פונקציה (x,y,z)→[u,v], g קבוצת החלקה, in הפוך, ref מרכז, one בלי שיקוף, w מרכז גלגל}
    tri(a, b, c, o) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const A = Math.hypot(nx, ny, nz);
      if (A < 1e-7) return;
      const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, mz = (a[2] + b[2] + c[2]) / 3;
      const R = o.ref || [0, this.ref[1], clamp(mz, -this.ref[2], this.ref[2])];
      let out = nx * (mx - R[0]) + ny * (my - R[1]) + nz * (mz - R[2]) >= 0;
      if (o.in) out = !out;
      const s = out ? 1 : -1;
      const P = out ? [a, b, c] : [a, c, b];
      const face = { P, n: [(nx * s) / A, (ny * s) / A, (nz * s) / A], A, o };
      this.f.push(face);
      if (!o.one) {
        const mir = (p) => [-p[0], p[1], p[2], p[3], p[4]];
        this.f.push({ P: [mir(P[0]), mir(P[2]), mir(P[1])], n: [-face.n[0], face.n[1], face.n[2]], A, o });
      }
    }
    quad(a, b, c, d, o) {
      // האלכסון הקצר — משטח חלק יותר
      const d1 = (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2 + (a[2] - c[2]) ** 2, d2 = (b[0] - d[0]) ** 2 + (b[1] - d[1]) ** 2 + (b[2] - d[2]) ** 2;
      if (d1 <= d2) {
        this.tri(a, b, c, o);
        this.tri(a, c, d, o);
      } else {
        this.tri(a, b, d, o);
        this.tri(b, c, d, o);
      }
    }
    // רשת נקודות [שורה][עמודה]
    grid(rows, o) {
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) this.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], typeof o === 'function' ? o(i, j) : o);
    }
    box(x0, x1, y0, y1, z0, z1, o, skip) {
      const v = (x, y, z) => [x, y, z], R = { ...o, ref: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], g: 'b' + this.f.length };
      const S = skip || '';
      if (!S.includes('t')) this.quad(v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1), R);
      if (!S.includes('d')) this.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y0, z1), v(x0, y0, z1), R);
      if (!S.includes('l')) this.quad(v(x0, y0, z0), v(x0, y1, z0), v(x0, y1, z1), v(x0, y0, z1), R);
      if (!S.includes('r')) this.quad(v(x1, y0, z0), v(x1, y1, z0), v(x1, y1, z1), v(x1, y0, z1), R);
      if (!S.includes('b')) this.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0), R);
      if (!S.includes('f')) this.quad(v(x0, y0, z1), v(x1, y0, z1), v(x1, y1, z1), v(x0, y1, z1), R);
    }
    // נורמלים: ממוצע הפאות הסמוכות באותה קבוצה, חוץ מפינות חדות
    build() {
      const map = new Map(), n = this.f.length * 3, key = (p, g) => Math.round(p[0] * 5000) + ',' + Math.round(p[1] * 5000) + ',' + Math.round(p[2] * 5000) + '|' + g;
      for (const f of this.f) for (const p of f.P) {
        const k = key(p, f.o.g);
        const a = map.get(k);
        if (a) a.push(f);
        else map.set(k, [f]);
      }
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), cl = new Float32Array(n * 3), uv = new Float32Array(n * 2), pt = new Float32Array(n), kd = new Float32Array(n), wh = new Float32Array(n * 3);
      let i = 0;
      const flat = [WHITE[0] / AW, 1 - WHITE[1] / AH];
      for (const f of this.f) {
        const o = f.o, cr = o.cr === undefined ? 0.77 : o.cr;
        col.set(o.p ? '#ffffff' : o.c || '#ffffff');
        for (const p of f.P) {
          let x = 0, y = 0, z = 0;
          for (const q of map.get(key(p, o.g))) if (q.n[0] * f.n[0] + q.n[1] * f.n[1] + q.n[2] * f.n[2] > cr) {
            x += q.n[0] * q.A;
            y += q.n[1] * q.A;
            z += q.n[2] * q.A;
          }
          const l = Math.hypot(x, y, z) || 1;
          pos.set([p[0], p[1], p[2] + this.oz], i * 3);
          nor.set([x / l, y / l, z / l], i * 3);
          cl.set([col.r, col.g, col.b], i * 3);
          uv.set(p[3] !== undefined ? [p[3], p[4]] : o.uv ? o.uv(p[0], p[1], p[2]) : flat, i * 2);
          pt[i] = o.p ? 1 : 0;
          kd[i] = o.k || 0;
          if (o.w) wh.set([p[0] < 0 ? -o.w[0] : o.w[0], o.w[1], o.w[2] + this.oz], i * 3);
          i++;
        }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.BufferAttribute(nor, 3));
      g.setAttribute('color', new T.BufferAttribute(cl, 3));
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setAttribute('aPaint', new T.BufferAttribute(pt, 1));
      g.setAttribute('aKind', new T.BufferAttribute(kd, 1));
      g.setAttribute('aWh', new T.BufferAttribute(wh, 3));
      g.computeBoundingSphere();
      return g;
    }
  }
  const mapRect = ([x, y, w, h], u, v) => [(x + u * w) / AW, 1 - (y + (1 - v) * h) / AH];

  // עמודות התא (חצי): מהשמשה הקדמית, לאורך הצד, עד האחורית. k = מה יש בין העמודה לבאה אחריה
  function cabCols(s) {
    const c = s.cab, xb = s.W / 2 - (s.bus ? 0.0 : s.truck ? 0.03 : 0.1), xt = xb - c.tum, C = [];
    const add = (b, zb, t, zt, k) => C.push({ xb: b, zb, xt: t, zt, k });
    if (s.bus) {
      add(0, c.wb, 0, c.wt, 'gf');
      add(0.8, c.wb - 0.015, 0.8, c.wt - 0.015, 'gf');
      add(xb - 0.11, c.wb - 0.08, xt - 0.1, c.wt - 0.07, 'gf');
      add(xb - 0.02, c.wb - 0.2, xt - 0.01, c.wt - 0.17, 'gs');
      add(xb, 5.55, xt, 5.5, 'gs');
      add(xb, -5.6, xt, -5.6, 'p');
      add(xb - 0.03, c.rb + 0.12, xt - 0.02, c.rt + 0.12, 'p');
      add(xb - 0.13, c.rb + 0.03, xt - 0.12, c.rt + 0.03, 'gr');
      add(0, c.rb, 0, c.rt, '');
      return C;
    }
    const bw = s.truck ? 0.1 : 0.19;
    add(0, c.wb, 0, c.wt, 'gf');
    add(xb * 0.55, c.wb - bw * 0.3, xt * 0.55, c.wt - 0.02, 'gf');
    add(xb - 0.07, c.wb - bw, xt - 0.05, c.wt - 0.08, 'p');
    add(xb, c.wb - bw - 0.12, xt, c.wt - 0.17, 'gs');
    if (s.truck) {
      add(xb, c.bp, xt, c.bp, 'p');
      add(xb, c.rb + 0.1, xt, c.rt + 0.1, 'p');
      add(xb - 0.08, c.rb, xt - 0.08, c.rt, 'p');
      add(0, c.rb, 0, c.rt, '');
      return C;
    }
    add(xb, c.bp + 0.045, xt, c.bp + 0.04, 'b');
    add(xb, c.bp - 0.045, xt, c.bp - 0.04, s.van ? 'p' : 'gs');
    add(xb - 0.005, c.cb, xt - 0.005, c.ct, 'p');
    const d = c.rt - c.rb;
    add(xb - 0.035, c.rb + 0.16 + d * 0.12, xt - 0.02, c.rt + 0.12, 'p');
    add(xb - 0.12, c.rb + 0.05, xt - 0.1, c.rt + 0.03, 'gr');
    add(xb * 0.5, c.rb + 0.012, xt * 0.5, c.rt + 0.008, 'gr');
    add(0, c.rb, 0, c.rt, '');
    return C;
  }

  // שורות הגוף: סף, דלת שקועה מעט, קו כתף חד שתופס אור, וכתף שנסגרת אל החלונות
  const ROW = low ? [0, 0.16, 0.45, 0.68, 0.755, 0.8, 0.93, 1] : [0, 0.05, 0.16, 0.3, 0.48, 0.64, 0.745, 0.79, 0.87, 0.94, 1], TOP = ROW.length - 1;
  const ROWF = [0, 0.16, 0.45, 0.77, 0.93, 1];
  const INS = [[0, 0.05], [0.05, 0.022], [0.16, 0.01], [0.3, 0.017], [0.48, 0.024], [0.64, 0.016], [0.745, 0], [0.79, 0.004], [0.87, 0.02], [0.94, 0.044], [1, 0.088]];
  function inset(t) {
    for (let i = 1; i < INS.length; i++) if (t <= INS[i][0]) return lerp(INS[i - 1][1], INS[i][1], (t - INS[i - 1][0]) / (INS[i][0] - INS[i - 1][0]));
    return 0.085;
  }

  function buildModel(k) {
    const s = SPEC[k], rg = REG[k], B = new Builder(), W = s.W, H = s.bodyH || s.H, L = s.bodyL || s.L, hw = W / 2, sill = s.sill, tw = s.tw || 0.2;
    B.oz = s.bodyZ || 0;
    B.ref = [0, H * 0.45, L * 0.28];
    const wz = s.bodyL ? [s.wz[0] - s.bodyZ] : s.wz, R = s.wr + (s.clad ? 0.075 : 0.055), big = s.bus || s.truck;
    const uvS = (x, y, z) => mapRect(s.bus && x > 0 ? rg.S2 : rg.S, (z + L / 2) / L, clamp(y / H, 0, 1));
    const uvF = (x, y) => mapRect(rg.F, (x + hw) / W, clamp(y / H, 0, 1));
    const uvR = (x, y) => mapRect(rg.R, (x + hw) / W, clamp(y / H, 0, 1));
    const belt = (z) => beltAt(s, z);
    const zF = L / 2, zR = -L / 2, cd = big ? 0.32 : 0.52;
    // ----- תחנות לאורך -----
    let st = [];
    const cn = big ? [0.1, 0.17, cd] : [0.1, 0.19, 0.32, cd];
    for (const d of cn) st.push(zF - d, zR + (d === 0.1 ? 0.07 : d * 0.85));
    const keep = new Set();
    for (const w of wz) {
      for (const a of low ? [0, 27, 56, 90, 124, 153, 180] : [0, 14, 31, 50, 70, 90, 110, 130, 149, 166, 180]) {
        const z = w - Math.cos((a * Math.PI) / 180) * R;
        if (z > zR + 0.08 && z < zF - 0.12) {
          st.push(z);
          keep.add(z);
        }
      }
    }
    if (!s.bus && !s.truck) st.push(0.35, -0.35);
    if (s.bed) st.push(s.bed);
    st.sort((a, b) => a - b);
    st = st.filter((z, i) => keep.has(z) || z === st[0] || i === st.length - 1 || !st.some((q) => (keep.has(q) || q < z) && q !== z && Math.abs(q - z) < (low ? 0.05 : 0.04) && q !== st[0]));
    const arch = (z) => {
      let y = sill;
      for (const w of wz) {
        const d = Math.abs(z - w);
        if (d < R - 1e-4) y = Math.max(y, s.wr + Math.sqrt(R * R - d * d));
      }
      return y;
    };
    // היצרות הפינות מלפנים ומאחור (0..1)
    const cf = (z) => clamp((cd - (zF - z)) / (cd - 0.1), 0, 1), cr = (z) => clamp((cd * 0.85 - (z - zR)) / (cd * 0.85 - 0.07), 0, 1);
    const half = (z) => hw - s.nose * Math.pow(cf(z), 2.1) - s.tail * Math.pow(cr(z), 2.1);
    // נטיית החזית והאחור לפי הגובה: הפגוש בולט, מכסה המנוע נסוג
    const FO = big ? [-0.05, 0, 0, 0, -0.01, -0.015] : s.clad || s.van ? [-0.07, 0, 0, -0.015, -0.06, -0.13] : [-0.06, 0, 0, -0.035, -0.1, -0.19];
    const RO = big ? [0.04, 0, 0, 0, 0.0, 0.0] : [0.09, 0, 0.0, 0.03, 0.045, 0.07];
    const scale = (o, t) => {
      for (let i = 1; i < 6; i++) if (t <= ROWF[i]) return lerp(o[i - 1], o[i], (t - ROWF[i - 1]) / (ROWF[i] - ROWF[i - 1]));
      return o[5];
    };
    const flat = big ? 0.25 : 1; // דפנות ישרות באוטובוס ובמשאית
    const sect = st.map((z) => {
      const hs = belt(z), ab = arch(z), w = half(z), col5 = [];
      for (let r = 0; r <= TOP; r++) {
        const y = Math.max(lerp(sill, hs, ROW[r]), ab), t = (y - sill) / (hs - sill);
        // בליטה עדינה מעל הגלגלים
        let fl = 0;
        for (const q of wz) fl = Math.max(fl, 1 - Math.abs(Math.abs(z - q) - R * 0.6) / (R * 1.1));
        const x = w - inset(t) * flat + (big ? 0 : 0.014 * smooth(Math.max(0, fl)) * (1 - Math.abs(t - 0.5)));
        const cF = smooth(cf(z)), cR = smooth(cr(z));
        col5.push([x, y, z + scale(FO, t) * cF + scale(RO, t) * cR]);
      }
      return col5;
    });
    const crown = (f) => s.crown * (1 - f * f);
    const F3 = [1, 0.66, 0.33, 0], CZ = [0, 0.065, 0.092, 0.1], CR = [0, 0.045, 0.065, 0.07];
    const body = { p: 1, k: GLOSS, uv: uvS, g: 'body', cr: 0.45 }, trim = { c: C_TRIM, uv: uvS, g: 'body', cr: 0.45 };
    // ----- דפנות -----
    for (let i = 0; i < st.length - 1; i++)
      for (let r = 0; r < TOP; r++) {
        const o = s.clad && ROW[r + 1] < 0.17 ? trim : body;
        B.quad(sect[i][r], sect[i + 1][r], sect[i + 1][r + 1], sect[i][r + 1], o);
      }
    // ----- מכסה מנוע ותא מטען -----
    const c = s.cab, topRow = (i) => F3.map((f) => [sect[i][TOP][0] * f, sect[i][TOP][1] + crown(f), sect[i][TOP][2]]);
    const noseTop = F3.map((f, j) => [sect[st.length - 1][TOP][0] * f, sect[st.length - 1][TOP][1] + crown(f), sect[st.length - 1][TOP][2] + CZ[j]]);
    const tailTop = F3.map((f, j) => [sect[0][TOP][0] * f, sect[0][TOP][1] + crown(f), sect[0][TOP][2] - CR[j]]);
    const TR = st.map((z, i) => (i === st.length - 1 ? noseTop : i === 0 ? tailTop : topRow(i)));
    const topO = { p: 1, k: GLOSS, g: 'body', cr: 0.45 };
    if (!s.bus && !s.truck)
      for (let i = 0; i < st.length - 1; i++) {
        const za = st[i], zb = st[i + 1];
        if (s.bed && zb <= s.bed + 0.001) continue;
        if (za >= c.wb - 0.55 || (zb <= c.rb + 0.45 && !s.bed)) B.grid([TR[i], TR[i + 1]], topO);
      }
    // ארגז פתוח בטנדר
    if (s.bed) {
      const fy = 0.66, ix = hw - 0.17;
      for (let i = 0; i < st.length - 1; i++) {
        if (st[i + 1] > s.bed + 0.001) break;
        const a = sect[i][TOP], b = sect[i + 1][TOP], za = i ? a[2] : zR + 0.16, q = { p: 1, k: GLOSS, g: 'rail' };
        B.quad(a, b, [ix, b[1], b[2]], [ix, a[1], za], q);
        B.quad([ix, a[1], za], [ix, b[1], b[2]], [ix, fy, b[2]], [ix, fy, za], { c: '#25272a', g: 'bed', in: 1 });
      }
      const y5 = sect[0][TOP][1], yB = belt(s.bed);
      B.quad([0, fy, s.bed], [ix, fy, s.bed], [ix, yB, s.bed], [0, yB + 0.03, s.bed], { c: '#25272a', g: 'bedw', ref: [0, 1, 1] });
      B.quad([0, yB + 0.02, s.bed], [ix + 0.05, yB, s.bed], [ix + 0.05, yB, s.bed + 0.2], [0, yB + 0.02, s.bed + 0.2], { p: 1, k: GLOSS, g: 'bedl' });
      B.quad([0, fy, zR + 0.16], [ix, fy, zR + 0.16], [ix, fy, s.bed], [0, fy, s.bed], { c: '#2e3033', g: 'bedf', ref: [0, 0, -1.5] });
      B.quad([0, fy, zR + 0.16], [ix, fy, zR + 0.16], [ix, y5, zR + 0.16], [0, y5, zR + 0.16], { c: '#25272a', g: 'bedt', ref: [0, 1, -3] });
      B.quad(tailTop[0], tailTop[3], [0, y5 + 0.001, zR + 0.16], [ix, y5, zR + 0.16], { p: 1, k: GLOSS, g: 'rail2', ref: [0, 0, -2.5] });
    }
    // ----- חזית ואחור -----
    const cap = (sec, dir, off, uv) => {
      const rows = [];
      for (let r = 0; r <= TOP; r++) rows.push(F3.map((f, j) => [sec[r][0] * f, sec[r][1] + (r === TOP ? crown(f) : 0), sec[r][2] + dir * off[j]]));
      const o = { p: 1, k: GLOSS, uv, g: 'body', cr: 0.45 }, t = { c: C_TRIM, uv, g: 'body', cr: 0.45 };
      B.grid(rows, (r) => (s.clad && ROW[r + 1] < 0.17 ? t : o));
      return rows;
    };
    const capF = cap(sect[st.length - 1], 1, CZ, uvF), capR = cap(sect[0], -1, CR, (x, y) => uvR(x, big ? y : Math.min(y, belt(zR) - 0.055)));
    // ----- תחתית, קשתות גלגלים -----
    const dark = { c: C_IN, g: 'under' };
    B.quad([0, sill + 0.03, zR + 0.12], [hw - 0.12, sill + 0.03, zR + 0.12], [hw - 0.12, sill + 0.03, zF - 0.15], [0, sill + 0.03, zF - 0.15], { ...dark, ref: [0, 5, 0] });
    for (const w of wz) {
      const xi = hw - tw - 0.13, pts = [];
      for (let i = 0; i < st.length; i++) if (Math.abs(st[i] - w) <= R + 0.001) pts.push(sect[i][0]);
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        B.quad(a, b, [xi, b[1], b[2]], [xi, a[1], a[2]], { c: C_IN, g: 'arch' + w, ref: [0, s.wr, w], in: 1 });
        B.tri([xi, a[1], a[2]], [xi, b[1], b[2]], [xi, sill, w], { c: C_IN, g: 'archw' + w, ref: [0, s.wr, w] });
        // מסגרת הקשת: פלסטיק שחור בג'יפים, שפה כהה דקה בשאר
        const m = s.clad ? 0.048 : big ? 0 : 0.02;
        if (m) {
          const e = (p) => {
            const d = Math.hypot(p[1] - s.wr, p[2] - w) || 1, y = p[1] + ((p[1] - s.wr) / d) * m, z = p[2] + ((p[2] - w) / d) * m;
            return [p[0] + (s.clad ? 0.028 : 0.009), Math.max(y, sill), z];
          };
          const o1 = s.clad ? { c: C_TRIM, g: 'lip' + w } : { p: 1, k: GLOSS, g: 'lip' + w };
          const a1 = [a[0] + 0.006, a[1], a[2]], b1 = [b[0] + 0.006, b[1], b[2]];
          B.quad(a1, b1, e(b), e(a), { ...o1, ref: [0, s.wr, w] });
        }
      }
    }
    // ----- תא הנוסעים -----
    const C = cabCols(s), y1 = H - 0.075, nC = C.length;
    const rows = cabRows.map((t) => C.map((q, j) => {
      const z = lerp(q.zb, q.zt, t), x = lerp(q.xb, q.xt, t), b = Math.sin(t * Math.PI) * (big ? 0 : 0.022);
      const side = q.xb > 0.3 ? 1 : 0, fr = j < 3 ? 1 : j >= nC - 3 ? -1 : 0;
      const y = lerp(belt(clamp(q.zb, zR + 0.1, zF - 0.1)) - 0.012, y1, t);
      return [x + (fr ? 0 : b * side), y, z + fr * b];
    }));
    const kinds = { gf: uvF, gs: uvS, gr: uvR };
    for (let r = 0; r < 4; r++)
      for (let j = 0; j < nC - 1; j++) {
        const kd = C[j].k;
        let o;
        const uv = kinds[kd] || uvS;
        const glassRow = r === 1 || r === 2;
        if (s.bus) {
          if (j === 2) o = { c: '#0b0c0e', k: GLASS, g: 'cab' };
          else if (kd === 'p') o = { p: 1, k: GLOSS, uv: j >= 6 ? uvR : uvS, g: 'cab' };
          else if (kd === 'gr') o = { c: C_GLASS, k: ROOM, uv: uvR, g: 'cabr' };
          else if (r === 3) o = kd === 'gf' ? { c: '#0b0c0e', k: GLASS, g: 'cab' } : { p: 1, k: GLOSS, uv: uvS, g: 'cab' };
          else o = { c: C_GLASS, k: ROOM, uv, g: 'cab' };
          if (kd === 'gr' && (r === 0 || r === 3)) o = { p: 1, k: GLOSS, uv: uvR, g: 'cabr' };
        } else if (kd === 'b' && r < 3) o = { c: '#0e0f11', k: GLASS, g: 'cab' };
        else if (kd[0] === 'g' && glassRow) o = { c: C_GLASS, k: GLASS, uv, g: 'glass' + kd };
        else if (kd[0] === 'g' && r === 0) o = s.chr && kd === 'gs' ? { c: C_CH, k: CHROME, g: 'cabc' } : { c: '#0e0f11', k: MATTE, g: 'cab' };
        else o = { p: 1, k: GLOSS, g: 'cab' };
        B.quad(rows[r][j], rows[r][j + 1], rows[r + 1][j + 1], rows[r + 1][j], o);
      }
    // גג: טבעות שמתכנסות
    const zc = (C[0].zt + C[nC - 1].zt) / 2, ring = rows[4], rf = { p: 1, k: GLOSS, g: 'cab' };
    const ringAt = (sx, y) => ring.map((p) => [p[0] * sx, y, zc + (p[2] - zc) * (1 - (1 - sx) * (big ? 0.18 : 0.36))]);
    const r1 = ringAt(0.93, H - 0.03), r2 = ringAt(0.6, H - 0.006), r3 = ringAt(0.0, H);
    B.grid([ring, r1, r2, r3], rf);

    // ----- מדבקות שעוטפות את הגוף (פנסים) -----
    // מסלול לאורך ההיקף: מהמרכז, סביב הפינה ולאורך הצד
    const wrap = (front) => {
      const cp = front ? capF : capR, cols = [];
      for (let j = 3; j >= 0; j--) cols.push(cp.map((r) => r[j]));
      const m = st.length;
      for (let i = 1; i < 6; i++) cols.push(sect[front ? m - 1 - i : i]);
      const at = (cl, y) => {
        for (let r = 1; r <= TOP; r++) if (y <= cl[r][1] || r === TOP) {
          const a = cl[r - 1], b = cl[r], t = clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1);
          return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
        }
      };
      return (y) => {
        const P = cols.map((q) => at(q, y)), S = [0];
        for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]));
        return { P, S };
      };
    };
    const capY = (front) => (front ? capF : capR).slice(1, TOP).map((r) => r[0][1]);
    const patch = (front, s0, s1, yLo, yHi, o, off) => {
      const sk = wrap(front), ym = (yLo((s0 + s1) / 2) + yHi((s0 + s1) / 2)) / 2, mid = sk(ym), brk = [s0, s1];
      for (const q of mid.S) if (q > s0 + 0.03 && q < s1 - 0.03) brk.push(q);
      brk.sort((a, b) => a - b);
      // גם שורות הגוף שעוברות בתוך המדבקה — שלא תישקע במשטח הקמור
      const ms = (s0 + s1) / 2, rowsY = capY(front).filter((y) => y > yLo(ms) + 0.012 && y < yHi(ms) - 0.012);
      const cs = brk.map((q) => {
        const lo = yLo(q), hi = yHi(q), out = [];
        for (const y of [lo, ...rowsY.map((v) => clamp(v, lo, hi)), hi]) {
          const pt = (yy) => {
            const w = sk(yy);
            let i = 1;
            while (i < w.S.length - 1 && w.S[i] < q) i++;
            const t = clamp((q - w.S[i - 1]) / (w.S[i] - w.S[i - 1] || 1), 0, 1), a = w.P[i - 1], b = w.P[i];
            return { p: [lerp(a[0], b[0], t), yy, lerp(a[2], b[2], t)], d: [b[0] - a[0], b[2] - a[2]] };
          };
          // נורמל אמיתי של המשטח (כולל הנטייה לאחור), והמדבקה מורמת לאורכו
          const c0 = pt(y), up = pt(y + 0.02).p, dn = pt(y - 0.02).p, l = Math.hypot(c0.d[0], c0.d[1]) || 1, sg = front ? 1 : -1;
          const nx = Math.abs(c0.d[1]) / l, nz = (sg * Math.abs(c0.d[0])) / l, sl = ((up[0] - dn[0]) * nx + (up[2] - dn[2]) * nz) / 0.04, m = Math.hypot(1, sl);
          const k2 = off * Math.min(m, 2.2);
          out.push([c0.p[0] + nx * k2, y, c0.p[2] + nz * k2]);
        }
        return out;
      });
      B.grid(cs, o);
      return cs;
    };
    const info = { L: s.L, W, H: s.H + (s.taxi ? 0.13 : 0), wr: s.wr };
    const lin = (a, b, y0, y1) => (q) => lerp(y0, y1, (q - a) / (b - a));
    const hF = belt(zF - 0.1), hR = belt(zR + 0.1);
    if (!big) {
      const suv = s.clad || s.van;
      const s0 = 0.47, s1 = hw + (suv ? 0.12 : 0.26), y0 = hF - (suv ? 0.27 : 0.17), y1h = hF - (suv ? 0.075 : 0.045);
      // בית הפנס כהה, ובתוכו עדשות בהירות ופס אור יום
      const hx1 = hw - s.nose * 0.12, luv = (rc, x0, a, b) => (x, y) => mapRect(rc, clamp((Math.abs(x) - x0) / (hx1 - x0), 0.01, 0.99), clamp((y - a) / (b - a), 0.02, 0.98));
      patch(true, s0, s1, lin(s0, s1, y0, y0 + 0.05), lin(s0, s1, y1h - 0.015, y1h + 0.045), { c: '#fff', k: HEAD, g: 'hl', cr: 0.3, uv: luv(HLR, s0, y0 + 0.01, y1h + 0.01) }, 0.011);
      patch(true, lerp(s0, s1, 0.78), s1 - 0.03, () => y0 + 0.07, () => y1h + 0.0, { c: '#b06a24', k: BLINK, g: 'hl3' }, 0.018);
      info.hl = [hw - 0.32, (y0 + y1h) / 2, zF - 0.02];
      // סמל, לוחיות
      const gy = suv ? hF - 0.175 : hF - 0.12;
      B.quad([0, gy - 0.045, zF - 0.025 + 0.02], [0.055, gy, zF - 0.01], [0, gy + 0.045, zF - 0.045 + 0.02], [0, gy, zF - 0.005], { c: C_CH, k: CHROME, g: 'logo' });
      // פנסים אחוריים
      if (s.van || s.bed) {
        const t0 = hw - 0.17, t1 = hw + 0.03;
        patch(false, t0, t1, () => hR - 0.42, () => hR - 0.07, { c: '#fff', k: TAIL, g: 'tl', uv: luv(TLV, t0, hR - 0.42, hR - 0.07) }, 0.012);
        patch(false, t0 + 0.015, t1 - 0.015, () => hR - 0.17, () => hR - 0.09, { c: '#e8983a', k: BLINK, g: 'tl2' }, 0.02);
        info.tl = [hw - 0.12, hR - 0.25, zR];
      } else {
        const t0 = hw - 0.42, t1 = hw + 0.2, a = hR - 0.25, b = hR - 0.07;
        patch(false, t0, t1, lin(t0, t1, a + 0.05, a), lin(t0, t1, b - 0.01, b + 0.02), { c: '#fff', k: TAIL, g: 'tl', cr: 0.3, uv: luv(TLR, t0, a + 0.01, b) }, 0.011);
        patch(false, t1 - 0.12, t1 - 0.03, () => a + 0.05, () => b - 0.01, { c: '#e8983a', k: BLINK, g: 'tl2' }, 0.018);
        // פס אור מחבר בג'יפונים
        if (s.clad) patch(false, 0, t0, () => (a + b) / 2 - 0.008, () => (a + b) / 2 + 0.026, { c: '#7c0c14', k: TAIL, g: 'tl4' }, 0.008);
        info.tl = [hw - 0.28, (a + b) / 2, zR + 0.03];
      }
    }
    const pl = PLATE(KEYS.indexOf(k)), plate = (y, z, dir, w) => {
      const x = w || 0.26, h = x * 0.22;
      const p = (u, v) => [dir * (u - 0.5) * 2 * x, y + (v - 0.5) * 2 * h, z, ...mapRect(pl, u, v)];
      B.quad(p(0, 0), p(1, 0), p(1, 1), p(0, 1), { c: '#fff', g: 'pl' + dir, one: 1, ref: [0, y, z - dir] });
    };
    plate(sill + (s.truck ? 0.14 : s.bus ? 0.27 : 0.17), zF + 0.012, 1);
    if (!s.truck) plate(sill + (s.bus ? 0.2 : 0.39), zR - 0.012, -1);

    // ----- מראות, ידיות ותוספות -----
    if (!s.bus) {
      const mz = c.wb - (s.truck ? 0.02 : 0.52), my = belt(mz) + (s.truck ? 0.4 : 0.1), mx = hw + (s.truck ? 0.1 : 0.06), a = 0.105, bM = s.truck ? 0.2 : 0.07, d = 0.055;
      const ring8 = (z, k2) => [[-1, -0.6], [-0.6, -1], [0.6, -1], [1, -0.5], [1, 0.5], [0.6, 1], [-0.6, 1], [-1, 0.6]].map(([u, v]) => [mx + u * a * k2, my + v * bM * k2, z]);
      const ra = ring8(mz - d, 1), rb = ring8(mz + d * 0.3, 0.98), rc = ring8(mz + d * 1.4, 0.6), o = { ...(s.truck ? { c: C_TRIM } : { p: 1, k: GLOSS }), g: 'mir', ref: [mx, my, mz - 0.03] };
      for (const [u, w] of [[ra, rb], [rb, rc]]) for (let i = 0; i < 8; i++) B.quad(u[i], u[(i + 1) % 8], w[(i + 1) % 8], w[i], o);
      for (let i = 1; i < 7; i++) {
        B.tri(rc[0], rc[i], rc[i + 1], o);
        B.tri(ra[0], ra[i], ra[i + 1], { c: '#5b6b78', k: GLASS, g: 'mirg', ref: [mx, my, mz + 1] });
      }
      // זרוע
      B.quad([hw - 0.15, my - 0.05, mz - 0.02], [mx, my - 0.05, mz - 0.02], [mx, my - 0.05, mz + 0.05], [hw - 0.15, my - 0.05, mz + 0.05], { c: C_TRIM, g: 'arm', ref: [0, 0, 0] });
      if (!s.truck) {
        const hz = s.van ? [c.bp + 0.16, c.bp - 0.2] : s.bed ? [c.bp + 0.16, c.cb + 0.2] : [c.bp + 0.17, c.cb + 0.14];
        for (const z of hz) {
          const y = belt(z) - 0.125, x = hw - 0.004;
          B.box(x - 0.02, x + 0.022, y - 0.013, y + 0.017, z - 0.095, z + 0.095, s.clad || s.van ? { c: C_TRIM } : { p: 1, k: GLOSS }, 'l');
        }
        // אנטנת סנפיר
        const az = c.rt + 0.22;
        B.tri([0.02, H - 0.012, az + 0.1], [0, H + 0.05, az - 0.06], [0.02, H - 0.012, az - 0.08], { c: C_TRIM, g: 'fin' });
      }
      if (s.rails) {
        const x = C[4].xt - 0.055;
        B.box(x - 0.02, x + 0.02, H - 0.015, H + 0.035, c.rt + 0.2, c.wt - 0.25, { c: '#2a2c30', k: GLOSS }, 'd');
      }
      if (s.taxi) {
        const p = (u, v, z) => [(u - 0.5) * 0.62, H - 0.01 + v * 0.17, z, ...mapRect(TAXIR, u, v)];
        const o = { c: '#fff', k: SIGN, one: 1, g: 'tx' }, z = -0.12;
        B.quad(p(0, 0, z + 0.1), p(1, 0, z + 0.1), p(1, 1, z + 0.07), p(0, 1, z + 0.07), { ...o, ref: [0, H, z] });
        B.quad(p(1, 0, z - 0.1), p(0, 0, z - 0.1), p(0, 1, z - 0.07), p(1, 1, z - 0.07), { ...o, ref: [0, H, z] });
        // הטקסט מאחור לא הפוך
        for (const f of B.f.slice(-2)) for (const q of f.P) q[3] = mapRect(TAXIR, 0.5 - q[0] / 0.62, 0)[0];
        B.quad([0.31, H - 0.01, z - 0.1], [0.31, H - 0.01, z + 0.1], [0.31, H + 0.16, z + 0.07], [0.31, H + 0.16, z - 0.07], { c: '#e6c62c', k: SIGN, g: 'tx2', ref: [0, H, z] });
        B.quad([0, H + 0.16, z + 0.07], [0.31, H + 0.16, z + 0.07], [0.31, H + 0.16, z - 0.07], [0, H + 0.16, z - 0.07], { c: '#e6c62c', k: SIGN, g: 'tx3', ref: [0, H, z] });
      }
    }
    if (s.bus) {
      // פנסים קדמיים, אחוריים, שלט יעד, דלתות, מראות ומזגן על הגג
      const x0 = 0.74, x1 = 1.2;
      patch(true, x0, x1, () => 0.8, () => 1.06, { c: '#fff', k: HEAD, g: 'hl', uv: (x, y) => mapRect(HLR, clamp((Math.abs(x) - x0) / (x1 - x0), 0.01, 0.99), clamp((y - 0.8) / 0.26, 0.02, 0.98)) }, 0.012);
      patch(true, x0 + 0.38, x1 - 0.02, () => 0.85, () => 1.02, { c: '#e8983a', k: BLINK, g: 'hl3' }, 0.02);
      info.hl = [0.92, 0.93, zF];
      patch(false, 0.98, 1.2, () => 0.55, () => 1.05, { c: '#8c0d16', k: TAIL, g: 'tl' }, 0.012);
      patch(false, 1.0, 1.18, () => 0.78, () => 0.88, { c: '#e8983a', k: BLINK, g: 'tl2' }, 0.02);
      info.tl = [1.08, 0.7, zR];
      const sg = (rc, xa, xb, ya, yb2, z, dir) => {
        const p = (u, v) => [dir * lerp(xa, xb, u), lerp(ya, yb2, v), z, ...mapRect(rc, u, v)];
        B.quad(p(0, 0), p(1, 0), p(1, 1), p(0, 1), { c: '#fff', k: SIGN, one: 1, g: 'sg' + dir, ref: [0, ya, z - dir] });
      };
      sg(SIGNR, -0.85, 0.85, 2.56, 2.82, zF - 0.035, 1);
      sg(SIGN2, -0.3, 0.3, 2.55, 2.8, zR + 0.03, -1);
      for (const [a, b] of BUS_DOORS) {
        const x = -(hw + 0.006);
        B.quad([x, 0.36, a], [x, 0.36, b], [x + 0.045, 2.62, b], [x + 0.045, 2.62, a], { c: C_GLASS, k: ROOM, one: 1, uv: (px, y, z) => uvS(-1, y, z), g: 'door', ref: [0, 1.4, a] });
      }
      B.box(0, 0.82, H - 0.02, H + 0.17, -3.6, -0.9, { p: 1, k: GLOSS }, 'dl');
      B.box(0, 0.7, H - 0.02, H + 0.12, 1.6, 3.0, { c: '#c9cdd0' }, 'dl');
      // מראות "אוזניים"
      B.box(hw + 0.02, hw + 0.24, 1.95, 2.42, zF + 0.1, zF + 0.2, { c: C_TRIM });
      B.box(hw - 0.2, hw + 0.13, 2.42, 2.47, zF - 0.14, zF + 0.17, { c: C_TRIM });
    }
    if (s.truck) {
      patch(true, 0.72, 1.08, () => 0.76, () => 0.98, { c: '#fff', k: HEAD, g: 'hl', uv: (x, y) => mapRect(HLR, clamp((Math.abs(x) - 0.72) / 0.36, 0.01, 0.99), clamp((y - 0.76) / 0.22, 0.02, 0.98)) }, 0.012);
      patch(true, 0.95, 1.06, () => 0.785, () => 0.955, { c: '#e8983a', k: BLINK, g: 'hl3' }, 0.02);
      info.hl = [0.85, 0.87, s.L / 2];
      const oz = B.oz, z = (v) => v - oz;
      // שלדה, פח צד, ארגז עם מסגרת, דלתות אחוריות ופנסים
      B.box(0, 0.42, 0.55, 0.92, z(-3.0), z(1.4), { c: '#202225' }, 'ltf');
      const bx = 1.18, ya = 0.95, yb2 = 3.0, z0 = z(-3.2), z1 = z(1.12), wh = { p: 1, k: GLOSS, g: 'cargo', cr: 0.3 }, bv = 0.05;
      const sec = (zz, e) => [[0, ya], [bx - bv - e, ya], [bx - e, ya + bv], [bx - e, (ya + yb2) / 2], [bx - e, yb2 - bv - e], [bx - bv - e, yb2 - e], [0, yb2 - e]].map(([x, y]) => [x, y, zz]);
      const S3 = [sec(z0, bv), sec(z0 + bv, 0), sec(z1 - bv, 0), sec(z1, bv)], rf2 = [0, 2, (z0 + z1) / 2];
      B.grid(S3, { ...wh, ref: undefined, uv: undefined });
      for (const [q, dir] of [[S3[0], -1], [S3[3], 1]]) for (let i = 0; i < q.length - 1; i++) B.tri([0, 2, q[0][2]], q[i], q[i + 1], { p: 1, k: GLOSS, g: 'cend' + dir, ref: rf2 });
      const dk = { c: '#3a3d41', ref: [0, 2, z0 + 2], g: 'dl' };
      const strip = (xa, xb, y0, y2, zz) => B.quad([xa, y0, zz], [xb, y0, zz], [xb, y2, zz], [xa, y2, zz], dk);
      strip(0, 0.012, 1.05, 2.9, z0 - 0.006);
      strip(0.24, 0.27, 1.05, 2.9, z0 - 0.012);
      strip(bx - 0.09, bx - 0.075, 1.05, 2.9, z0 - 0.006);
      B.box(bx - 0.14, bx + 0.015, ya - 0.05, ya + 0.04, z0 + 0.02, z1 - 0.02, { c: '#5a5e63' }, 'l');
      B.box(0, 1.12, 0.5, 0.72, z(-3.22), z(-3.12), { c: '#26282b' }, 'l');
      B.quad([0.72, 0.53, z(-3.23)], [1.08, 0.53, z(-3.23)], [1.08, 0.69, z(-3.23)], [0.72, 0.69, z(-3.23)], { c: '#8c0d16', k: TAIL, g: 'tl', ref: [0, 0.6, z(-2)] });
      B.quad([0.94, 0.55, z(-3.24)], [1.06, 0.55, z(-3.24)], [1.06, 0.67, z(-3.24)], [0.94, 0.67, z(-3.24)], { c: '#e8983a', k: BLINK, g: 'tl2', ref: [0, 0.6, z(-2)] });
      B.box(0.86, 1.1, 0.5, 0.86, z(-0.6), z(0.55), { c: '#33363a' });
      plate(0.61, z(-3.235), -1, 0.24);
      info.tl = [0.9, 0.61, -3.2];
    }

    // ----- גלגלים -----
    const list = [], wx = hw - tw / 2 - 0.035;
    for (const z of s.truck ? [2.2, -1.2, -2.35] : s.wz) list.push([wx, s.wr, z], [-wx, s.wr, z]);
    info.wheels = list;
    const nBody = B.f.length;
    const bodyGeo = B.build();
    const B2 = new Builder();
    for (const w of list) if (w[0] > 0) wheelParts(B2, s, tw, w, 16);
    const wheels = B2.build(), all = concat([bodyGeo, wheels]);
    const B3 = new Builder();
    wheelParts(B3, s, tw, [0, 0, 0], 24, true);
    // במונית של השחקן js/game.js מוסיף שלט עברי משלו — בלי השלט שלנו
    const total = nBody + B2.f.length;
    let own = bodyGeo;
    if (s.taxi) {
      B.f = B.f.filter((f) => !/^tx/.test(f.o.g));
      own = B.build();
    }
    return { all, body: own, wheel: B3.build(), info, tris: total };
  }
  function wheelParts(B, s, tw, [x, y, z], seg, single) {
    const r = s.wr, h = tw / 2, rc = WHEEL(s.rim), ref = [x, y, z], w = single ? undefined : [x, y, z];
    const prof = low ? [[-h, r * 0.93], [-h * 0.8, r], [h * 0.72, r], [h, r * 0.94]] : [[-h, r * 0.93], [-h * 0.8, r], [h * 0.66, r], [h * 0.9, r * 0.975], [h, r * 0.94]], deep = single || !low;
    const ring = (px, pr) => Array.from({ length: seg + 1 }, (_, i) => {
      const a = (i / seg) * Math.PI * 2, u = Math.cos(a) * pr, v = Math.sin(a) * pr;
      return [x + px, y + v, z + u];
    });
    const R = prof.slice(single ? 0 : 1).map(([px, pr]) => ring(px, pr));
    B.grid(R, { c: '#131314', g: 'tire' + z, ref, w, one: single, cr: 0.5 });
    // פנים: דופן שטוחה, ואז חישוק שקוע מעט
    const uv = (px, py, pz) => mapRect(rc, 0.5 + (pz - z) / (2 * r * 0.95), 0.5 + (py - y) / (2 * r * 0.95));
    const outer = ring(h, r * 0.94), c0 = [x + h - (low ? 0.045 : 0.03), y, z];
    if (low ? single : deep) {
      const o = { c: '#fff', k: GLOSS, uv, g: 'face' + z, ref: [x - 1, y, z], w, one: single, cr: 0.86 };
      // דופן צמיג תפוחה, שפת חישוק בולטת ופנים שקועות
      const inn = ring(h - (low ? 0.03 : 0.052), r * 0.61);
      B.grid(low ? [outer, ring(h - 0.004, r * 0.72), inn] : [outer, ring(h + 0.012, r * 0.85), ring(h + 0.004, r * 0.725), ring(h + 0.006, r * 0.68), inn], o);
      for (let i = 0; i < seg; i++) B.tri(inn[i], inn[i + 1], c0, o);
    } else for (let i = 0; i < seg; i++) B.tri(outer[i], outer[i + 1], c0, { c: '#fff', k: GLOSS, uv, g: 'face' + z, ref: [x - 1, y, z], w });
  }
  function concat(gs) {
    const g = new T.BufferGeometry();
    for (const n in gs[0].attributes) {
      const sz = gs[0].attributes[n].itemSize, len = gs.reduce((s, q) => s + q.attributes[n].array.length, 0), a = new Float32Array(len);
      let o = 0;
      for (const q of gs) {
        a.set(q.attributes[n].array, o);
        o += q.attributes[n].array.length;
      }
      g.setAttribute(n, new T.BufferAttribute(a, sz));
    }
    g.computeBoundingSphere();
    return g;
  }

  // ---------- חומר ----------
  // uNight משותף לכל הרכבים; aSig (רק בתנועה): x בלם, y איתות (1- ימין, 1 שמאל), z סיבוב גלגלים, w היגוי
  const U = { uNight: { value: 0 }, uBlink: { value: 0 } };
  function carMat(mode, sig) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, map: makeAtlas() });
    const st = !!G.STREET;
    if (st) G.STREET.hook(m, 'car', '', '');
    const base = st ? m.onBeforeCompile : null;
    // הקוד שלנו נכנס אחרי ההשתקפות של S.paint (ומשתמש ב־skyAt שלה)
    m.onBeforeCompile = (sh, r) => {
      if (base) base(sh, r);
      sh.uniforms.uNight = U.uNight;
      sh.uniforms.uBlink = U.uBlink;
      if (sig) sh.uniforms.uSig = sig;
      const src = mode === 'traffic' ? 'aSig' : mode === 'drive' ? 'uSig' : 'vec4(0.0)';
      sh.vertexShader = 'attribute float aPaint; attribute float aKind; attribute vec3 aWh;\n' + (mode === 'traffic' ? 'attribute vec4 aSig;\n' : mode === 'drive' ? 'uniform vec4 uSig;\n' : '') +
        'varying float vKind; varying float vPnt; varying vec3 vSig; varying vec3 vDst;\n' + sh.vertexShader
        .replace('#include <color_vertex>', '#if defined( USE_COLOR )\nvColor = color;\n#endif\n#ifdef USE_INSTANCING_COLOR\nvColor.xyz = mix( vColor.xyz, instanceColor.xyz, aPaint );\n#endif\n' +
          // vDst: גובה ומיקום על הרכב, וכמה הוא מאובק (קבוע לכל רכב חונה)
          'vKind = aKind; vPnt = aPaint; vDst = vec3(position.y, position.z + position.x * 0.7, ' + (mode === 'static' ? '\n#ifdef USE_INSTANCING\n0.12 + 0.88 * pow(fract(sin(dot(instanceMatrix[3].xz, vec2(12.99, 78.23))) * 437.58), 1.6)\n#else\n0.12\n#endif\n' : mode === 'drive' ? '0.08' : '0.16') + '); { vec4 sg = ' + src + '; vSig = vec3(sg.x, max(0.0, sg.y * sign(position.x)), ' + (mode === 'static' ? '0.0' : mode === 'drive' ? 'sg.z' : '1.0') + '); }')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (mode === 'traffic' ?
          'mat2 rl = mat2(1.0), se = mat2(1.0);\nif (aWh.y > 0.0) { float c1 = cos(aSig.z), s1 = sin(aSig.z); rl = mat2(c1, s1, -s1, c1); objectNormal.yz = rl * objectNormal.yz;\n' +
          'if (aWh.z > 0.5) { float c2 = cos(aSig.w), s2 = sin(aSig.w); se = mat2(c2, -s2, s2, c2); objectNormal.xz = se * objectNormal.xz; } }' : ''))
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (mode === 'traffic' ? 'if (aWh.y > 0.0) { vec3 q = transformed - aWh; q.yz = rl * q.yz; q.xz = se * q.xz; transformed = q + aWh; }' : ''));
      sh.fragmentShader = 'uniform float uNight, uBlink; varying float vKind; varying float vPnt; varying vec3 vSig; varying vec3 vDst;\n' + (st ? G.STREET.NOISE + G.STREET.ENV : '') + sh.fragmentShader.replace('#include <fog_fragment>',
        '{ float tx = texture2D(map, vUv).r, k = floor(vKind + 0.5);\n' +
        (st ? 'vec3 cV = normalize(cameraPosition - vWPos); if (isOrthographic) cV = vec3(0.577);\n' +
        'vec3 cN = inverseTransformDirection(normal, viewMatrix), cQ = reflect(-cV, cN), cR = skyAt(cQ); float cF = 1.0 - max(dot(cV, cN), 0.0);\n' +
        // הרחוב האמיתי שצולם סביב השחקן (js/env.js); עד שיש צילום — קו בתים ועצים מדומה
        '{ float az = atan(cQ.x, cQ.z) * 5.0 + dot(vWPos.xz, vec2(0.05, 0.037)), bi = floor(az), bf = fract(az), bh = fract(sin(bi * 78.23) * 437.5), dyl = clamp(dot(uHor, vec3(0.33)), 0.04, 1.0), rf = 0.13 + 0.24 * bh;\n' +
        'vec3 bc = bh < 0.3 ? vec3(0.20, 0.30, 0.12) : mix(vec3(0.62, 0.55, 0.45), vec3(0.42, 0.44, 0.48), fract(bh * 7.3)); if (bh < 0.3) rf *= 0.6 + 0.5 * sin(bf * 3.14159);\n' +
        'bc *= dyl * 0.8; cR = mix(bc, cR, smoothstep(rf - 0.02, rf + 0.02, cQ.y)); cR = mix(vec3(0.17, 0.17, 0.18) * dyl, cR, smoothstep(-0.10, 0.015, cQ.y));\n' +
        'float eb = max(length(fwidth(cQ)) * 0.12, 0.0015); vec3 er = envAt(cQ, vWPos, eb); er = mix(vec3(0.15, 0.15, 0.16) * dyl, er, smoothstep(-0.36, -0.22, cQ.y)); cR = mix(cR, er, uEnvC.w); }\n' +
        // אבק וכתמי בוץ: בתחתית הדלתות, על הגג ומכסה המנוע, פחות אחרי גשם
        'float dn = vn(vDst.yx * 2.3 + vDst.z * 9.0) * 0.6 + vn(vDst.yx * 9.0) * 0.4, dst = vDst.z * (0.85 * (1.0 - smoothstep(0.22, 0.62 + 0.3 * dn, vDst.x)) + 0.55 * smoothstep(0.55, 0.95, cN.y) * dn + 0.10 * dn) * (1.0 - 0.75 * uWet);\n' +
        'if (k > 2.5 && k < 9.0) dst *= 0.35; if (vKind < -0.5) dst = 0.0;\n' +
        'float dl = dot(gl_FragColor.rgb, vec3(0.33)) / max(dot(diffuseColor.rgb, vec3(0.33)), 0.05); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.50, 0.44, 0.35) * min(dl, 1.6), clamp(dst, 0.0, 0.7)); \n' +
        // ברק השמש על הלכה: נקודה חדה והילה רחבה, רק היכן שהשמש באמת מגיעה
        'float cS = max(dot(cQ, uSunV), 0.0), lt = smoothstep(0.55, 1.05, dl) * smoothstep(-0.05, 0.12, dot(cN, uSunV)), cln = 1.0 - 0.85 * clamp(dst * 1.4, 0.0, 1.0); vec3 sp = uSunC * lt * (pow(cS, 900.0) * 5.0 + pow(cS, 90.0) * 0.35);\n' +
        // זכוכית: כהה במבט ישר, מראה בזווית; כרום; לכה שקופה מעל הצבע, ופתיתי מתכת שמחשיכים אותו בזווית
        'if (k == 2.0 || k == 7.0) { float f = (0.10 + 0.80 * pow(cF, 3.0)) * smoothstep(0.1, 0.5, tx); gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - f) + cR * f + sp * 0.9; }\n' +
        'else if (k == 3.0) gl_FragColor.rgb = gl_FragColor.rgb * 0.3 + cR * 0.75 + sp;\n' +
        'else if (k > 3.5 && k < 6.5) { float f = 0.12 + 0.6 * pow(cF, 3.0); gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - f) + cR * f + sp * 0.8; }\n' +
        'else if (k == 1.0) { float pt = smoothstep(0.2, 0.6, tx) * cln, wh = smoothstep(0.55, 0.85, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));\n' +
        'if (vPnt > 0.5) { float f = (0.105 + 0.68 * pow(cF, 3.2)) * pt; gl_FragColor.rgb *= mix(mix(1.10, 0.74, cF), 1.0, wh); gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - f) + cR * f * 1.15 + sp * pt * 0.8; }\n' +
        'else { float f = smoothstep(0.45, 0.85, tx) * 0.28; gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - f) + cR * f + sp * f; } }\n' : '') +
        // אורות: נהיגה בלילה, בלם, איתות, חלונות מוארים ושלטים
        'float on = vSig.z, nt = uNight;\n' +
        'if (k == 4.0) gl_FragColor.rgb += on * nt * tx * tx * vec3(2.7, 2.55, 2.2);\n' +
        'else if (k == 5.0) gl_FragColor.rgb += on * (0.35 + 0.85 * tx) * (nt * vec3(0.55, 0.02, 0.03) + vSig.x * vec3(0.95, 0.10, 0.08));\n' +
        'else if (k == 6.0) gl_FragColor.rgb += on * uBlink * vSig.y * vec3(1.3, 0.62, 0.05);\n' +
        'else if (k == 7.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.90, 0.66) * tx * tx * (0.75 + 0.25 * tx), on * nt * 0.5);\n' +
        'else if (k == 8.0) gl_FragColor.rgb += on * (0.25 + 0.6 * nt) * texture2D(map, vUv).rgb;\n}\n#include <fog_fragment>');
      // three r149 לא מעדכן את cameraPosition בחומר Lambert — מחשבים את מיקום המצלמה ממטריצת המבט
      sh.fragmentShader = 'vec3 camPos() { return -(vec4(viewMatrix[3].xyz, 0.0) * viewMatrix).xyz; }\n' + sh.fragmentShader.replace(/\bcameraPosition\b/g, 'camPos()');
    };
    m.customProgramCacheKey = () => 'car_' + mode;
    return m;
  }

  // ---------- הממשק (כמו js/vehmodels.js) ----------
  const cache = {};
  const model = (k) => cache[k] || (cache[k] = buildModel(k));
  let inst = null, traf = null;
  function painted(g, color) {
    const out = new T.BufferGeometry();
    for (const n in g.attributes) out.setAttribute(n, g.attributes[n]);
    out.boundingSphere = g.boundingSphere;
    const cl = new T.Color(color === undefined || color === null ? 0xffffff : color), a = g.attributes.color.array.slice(), p = g.attributes.aPaint.array;
    for (let i = 0; i < p.length; i++) if (p[i] > 0.5) a.set([cl.r, cl.g, cl.b], i * 3);
    out.setAttribute('color', new T.BufferAttribute(a, 3));
    return out;
  }
  let plain = null;
  G.VEH = {
    has: (k) => !!SPEC[k],
    info: (k) => SPEC[k] && model(k).info,
    // למופעים: שלושת המאפיינים הקטנים בחוצץ אחד (מגבלת שמונה חוצצים)
    geo(k) {
      if (!SPEC[k]) return null;
      const m = model(k);
      if (!m.packed) {
        const g = (m.packed = new T.BufferGeometry()), w = G.GLSL ? G.GLSL.weld(m.all) : m.all;
        for (const n in w.attributes) g.setAttribute(n, w.attributes[n]);
        if (w.index) g.setIndex(w.index);
        g.boundingSphere = m.all.boundingSphere;
        if (G.GLSL) G.GLSL.pack(g, ['aPaint', 'aKind', 'aWh']);
      }
      return m.packed;
    },
    // אוטובוס עם מספר קו: אותה גאומטריה, רק השלטים מצביעים על שורה אחרת באטלס
    routes: SLOT.length,
    line: (n) => routes()[n % SLOT.length], // [מספר, יעד]
    busGeo(n) {
      const src = this.geo('r_bus'), [dx, dy] = SLOT[n % SLOT.length], g = new T.BufferGeometry();
      for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
      if (src.index) g.setIndex(src.index);
      g.boundingSphere = src.boundingSphere;
      if (dx || dy) {
        const uv = src.attributes.uv.clone(), y1 = 1 - (SIGNR[1] - 1) / AH, y0 = 1 - (SIGNR[1] + SIGNR[3] + 1) / AH, x1 = (SIGN2[0] + SIGN2[2] + 1) / AW;
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i), v = uv.getY(i);
          if (u <= x1 && v >= y0 && v <= y1) uv.setXY(i, u + dx / AW, v - dy / AH);
        }
        g.setAttribute('uv', uv);
      }
      return g;
    },
    instMat: () => inst || (inst = carMat('static')),
    trafficMat: () => traf || (traf = carMat('traffic')),
    U,
    // רכב בודד, סטטי (חונה/תקוע)
    mesh(k, color) {
      const m = new T.Mesh(painted(model(k).all, color), plain || (plain = carMat('static')));
      m.castShadow = true;
      return m;
    },
    // רכב לנהיגה: גוף + גלגלים שמסתובבים (סביב ציר X). sig: אורות הרכב — x בלם, y איתות, z פנסים דולקים (js/traffic.js מעדכן)
    drive(k, color) {
      const d = model(k), g = new T.Group(), body = new T.Group(), sig = { value: new T.Vector4(0, 0, 0, 0) }, mat = carMat('drive', sig);
      g.add(body);
      const bm = new T.Mesh(painted(d.body, color), mat);
      bm.castShadow = true;
      body.add(bm);
      const wheels = [];
      for (const [x, y, z] of d.info.wheels) {
        const w = new T.Mesh(d.wheel, plain || (plain = carMat('static')));
        w.position.set(x, y, z);
        // גלגלי הצד השני הפוכים; סדר XYZ — הסיבוב (X) אחרי ההיפוך, כך שכל הגלגלים מסתובבים לאותו כיוון
        if (x < 0) w.rotation.y = Math.PI;
        w.castShadow = true;
        g.add(w);
        wheels.push(w);
      }
      return { group: g, body, wheels, info: d.info, sig: sig.value };
    },
  };
})();
