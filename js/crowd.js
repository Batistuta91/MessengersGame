// קהל ברחוב: עשרות הולכי רגל מסביב לשחקן בקומץ קריאות ציור.
// הגוף נבנה בקוד (טבעות מעוגלות), וההליכה מחושבת בכרטיס המסך: כף הרגל נעוצה בקרקע לפי המרחק שנעשה בפועל — בלי החלקה.
// js/game.js קורא ל־G.makeCrowd אם הקובץ נטען; בלי העיר האמיתית (W.pathsNear) אין קהל.
(function () {
  'use strict';
  const G = window.G, T = THREE;

  // אביזרים ותכונות לבוש — ביט לכל אחד; השיידר מקפל לנקודה חלקים שלא נבחרו לאותו אדם
  const B = {
    HAIR: 1, KIPPAH: 2, HAT: 4, BEARD: 8, JACKET: 16, SKIRT: 32, PACK: 64, BAG: 128, SHORT: 256, SHORTS: 512, CAP: 1024,
    GLASSES: 2048, TZITZIT: 4096, LONG: 8192, TICHEL: 16384, HANDBAG: 32768, SNEAK: 65536, BUN: 131072, PHONE: 262144, STRIPES: 524288, PLAID: 1048576, PRINT: 2097152,
  };

  // ================= גוף =================
  // aLimb = (איבר, משקל מפרק ראשון, משקל מפרק שני, משקל קרסול); aLook = (צבע, ביט, הצללה, אזור)
  // איברים: 0 גוף, 1/2 רגל שמאל/ימין, 3/4 יד שמאל/ימין, 5 חצאית, 6 ראש
  // צבעים: 0 חולצה, 1 מכנסיים/חצאית, 2 שיער, 3 עור, 4 אביזר, 5 לבן, 6 נעל, 7 שחור
  // אזורים (לציור בשיידר): 1 פנים, 2 חזה, 3 שרוול, 4 מכנס, 5 זקן, 7 חצאית/מעיל
  function buildBody(woman, near) {
    const P = [], N = [], L = [], K = [], I = [];
    const sg = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    // צינור מטבעות: [y, rx, rzFront, rzBack, {x, z, w: [w1, w2, w3], tilt, sh}]; ציר z — לנעליים
    function tube(rings, seg, o) {
      const base = P.length / 3, first = I.length, n = o.n || 2, e = 2 / n;
      if (!near && rings.length > 4) rings = rings.filter((r, i) => i === 0 || i === rings.length - 1 || (o.keep ? i % 2 === 0 : !(r[4] && r[4].d)));
      const put = (x, y, z, r) => {
        const q = r[4] || {}, w = q.w || o.w || [0, 0, 0];
        P.push(x, y, z);
        L.push(o.limb || 0, w[0], w[1], w[2]);
        K.push(o.slot || 0, o.bit || 0, q.sh || o.sh || 1, o.zone || 0);
      };
      for (const r of rings) {
        const q = r[4] || {}, cx = (q.x || 0) + (o.x || 0), cz = (q.z || 0) + (o.z || 0);
        for (let k = 0; k < seg; k++) {
          const a = (k / seg) * Math.PI * 2, u = sg(Math.cos(a), e), v = sg(Math.sin(a), e);
          const pz = v * (v > 0 ? r[2] : r[3]);
          if (o.axis === 'z') put(cx + u * r[1], Math.max(0.004, (q.y || 0) + pz), r[0] + (o.z || 0), r);
          else put(cx + u * r[1], r[0] + (q.tilt || 0) * pz, cz + pz, r);
        }
      }
      for (let i = 0; i < rings.length - 1; i++)
        for (let k = 0; k < seg; k++) {
          const a = base + i * seg + k, b = base + i * seg + ((k + 1) % seg), c = a + seg, d = b + seg;
          I.push(a, c, b, b, c, d);
        }
      // מכסים מעוגלים בקצוות
      const cap = (i, flip, bulge) => {
        const r = rings[i], q = r[4] || {}, c = P.length / 3, cx = (q.x || 0) + (o.x || 0), cz = (q.z || 0) + (o.z || 0);
        if (o.axis === 'z') put(cx, q.y || 0, r[0] + bulge + (o.z || 0), r);
        else put(cx, r[0] + bulge, cz + (r[2] - r[3]) / 2, r);
        for (let k = 0; k < seg; k++) {
          const a = base + i * seg + k, b = base + i * seg + ((k + 1) % seg);
          if (flip) I.push(a, b, c);
          else I.push(b, a, c);
        }
      };
      const up = rings[rings.length - 1][0] > rings[0][0] ? 1 : -1;
      if (o.c0 !== false) cap(0, true, -up * (o.b0 || 0));
      if (o.c1 !== false) cap(rings.length - 1, false, up * (o.b1 || 0));
      // כיוון המשולשים: החוצה (לפי הנפח המסומן)
      let vol = 0;
      const ref = base * 3, V = (i, j) => P[i * 3 + j] - P[ref + j];
      for (let i = first; i < I.length; i += 3) {
        const a = I[i], b = I[i + 1], c = I[i + 2];
        vol += V(a, 0) * (V(b, 1) * V(c, 2) - V(b, 2) * V(c, 1)) - V(a, 1) * (V(b, 0) * V(c, 2) - V(b, 2) * V(c, 0)) + V(a, 2) * (V(b, 0) * V(c, 1) - V(b, 1) * V(c, 0));
      }
      if (vol < 0) for (let i = first; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
      // נורמלים חלקים לחלק הזה
      const nr = new Float32Array(P.length - base * 3);
      for (let i = first; i < I.length; i += 3) {
        const a = I[i], b = I[i + 1], c = I[i + 2], g = (p, j) => P[p * 3 + j];
        const ux = g(b, 0) - g(a, 0), uy = g(b, 1) - g(a, 1), uz = g(b, 2) - g(a, 2), vx = g(c, 0) - g(a, 0), vy = g(c, 1) - g(a, 1), vz = g(c, 2) - g(a, 2);
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        for (const p of [a, b, c]) {
          const j = (p - base) * 3;
          nr[j] += nx;
          nr[j + 1] += ny;
          nr[j + 2] += nz;
        }
      }
      for (let i = 0; i < nr.length; i += 3) {
        const l = Math.hypot(nr[i], nr[i + 1], nr[i + 2]) || 1;
        N.push(nr[i] / l, nr[i + 1] / l, nr[i + 2] / l);
      }
    }
    const S = near ? 12 : 6, A = near ? 8 : 4, d = { d: 1 }, W = woman;

    // ---------- רגליים ונעליים ----------
    for (const s of [1, -1]) {
      const limb = s > 0 ? 1 : 2, x = s * 0.086, w = (a, b, c) => ({ w: [a, b, c || 0] }), m = (o, e) => Object.assign(o, e);
      tube([
        [0.055, 0.044, 0.052, 0.05, w(1, 1, 0.5)],
        [0.1, 0.045, 0.05, 0.052, w(1, 1, 0)],
        [0.2, 0.05, 0.05, 0.06, m(w(1, 1), d)],
        [0.32, 0.056, 0.053, 0.068, w(1, 1)],
        [0.42, 0.057, 0.06, 0.058, m(w(1, 0.8), d)],
        [0.47, 0.059, 0.064, 0.057, w(1, 0.5)],
        [0.52, 0.062, 0.064, 0.06, m(w(1, 0.2), d)],
        [0.64, 0.071, 0.074, 0.072, w(1, 0)],
        [0.78, 0.08, 0.084, 0.086, w(1, 0)],
        [0.9, 0.08, 0.085, 0.092, w(0.7, 0)],
      ], A, { limb, x, slot: 1, zone: 4, c0: false });
      // נעל לאורך ציר z: עקב, קימור, אצבעות
      const f = near ? 8 : 4, fw = W ? 0.9 : 1;
      tube([
        [-0.075, 0.024 * fw, 0.035, 0.03, { y: 0.036 }],
        [-0.055, 0.036 * fw, 0.055, 0.04, { y: 0.04 }],
        [0.0, 0.039 * fw, 0.06, 0.04, { y: 0.04 }],
        [0.07, 0.044 * fw, 0.035, 0.04, { y: 0.038 }],
        [0.14, 0.046 * fw, 0.022, 0.035, { y: 0.034 }],
        [0.185, 0.032 * fw, 0.014, 0.028, { y: 0.029 }],
      ], f, { limb, x: x + s * 0.004, w: [1, 1, 1], slot: 6, axis: 'z', b0: 0.006, b1: 0.014, keep: true });
    }
    // ---------- אגן, חזה וצוואר ----------
    tube([[0.86, 0.1, 0.066, 0.086, { sh: 0.95 }], [0.89, W ? 0.17 : 0.16, 0.098, 0.124], [0.97, W ? 0.168 : 0.16, 0.105, 0.118, d], [1.04, 0.14, 0.1, 0.098]], S, { slot: 1, zone: 4, n: 2.3, b0: 0.02, bit: 0 });
    if (W)
      tube([
        [0.885, 0.182, 0.118, 0.14, { sh: 0.93 }], [0.98, 0.172, 0.114, 0.124, d], [1.09, 0.142, 0.104, 0.1], [1.2, 0.15, 0.116, 0.104, d],
        [1.27, 0.16, 0.135, 0.108], [1.35, 0.17, 0.118, 0.108, d], [1.405, 0.176, 0.086, 0.096], [1.44, 0.138, 0.064, 0.08], [1.465, 0.082, 0.056, 0.064], [1.485, 0.053, 0.051, 0.055],
      ], S, { slot: 0, zone: 2, n: 2.3 });
    else
      tube([
        [0.88, 0.178, 0.12, 0.134, { sh: 0.93 }], [1.0, 0.17, 0.12, 0.118, d], [1.1, 0.165, 0.12, 0.11], [1.22, 0.178, 0.127, 0.118, d],
        [1.32, 0.193, 0.127, 0.125], [1.39, 0.206, 0.106, 0.116, d], [1.435, 0.178, 0.078, 0.094], [1.465, 0.118, 0.064, 0.076], [1.49, 0.062, 0.057, 0.06],
      ], S, { slot: 0, zone: 2, n: 2.5 });
    tube([[1.43, W ? 0.054 : 0.06, 0.052, 0.054, { sh: 0.86 }], [1.5, W ? 0.048 : 0.056, 0.048, 0.053, { z: 0.004, sh: 0.86 }], [1.57, W ? 0.049 : 0.057, 0.048, 0.058, { z: 0.008, sh: 0.8 }]], A, { limb: 6, slot: 3, c0: false, c1: false });

    // ---------- ידיים ----------
    const sx = W ? 0.172 : 0.198, ar = W ? 0.86 : 1;
    for (const s of [1, -1]) {
      const limb = s > 0 ? 3 : 4, r = (y, rx, rz, x, b, e) => [y, rx * ar, rz * ar, rz * ar, Object.assign({ x: s * (sx + x), w: [1, b, 0] }, e || {})];
      tube([
        r(1.44, 0.022, 0.03, -0.022, 0), r(1.42, 0.046, 0.055, -0.012, 0), r(1.365, 0.056, 0.063, 0.001, 0), r(1.27, 0.05, 0.055, 0.012, 0), r(1.17, 0.042, 0.046, 0.022, 0.15, d),
        r(1.13, 0.041, 0.044, 0.026, 0.5), r(1.09, 0.041, 0.043, 0.028, 0.85, d), r(1.01, 0.038, 0.04, 0.032, 1, d), r(0.9, 0.029, 0.032, 0.036, 1),
      ], A, { limb, slot: 0, zone: 3, b0: 0.01 });
      // כף יד: שטוחה, עם אגודל
      tube([r(0.915, 0.021, 0.025, 0.036, 1), r(0.875, 0.018, 0.033, 0.037, 1), r(0.83, 0.018, 0.036, 0.035, 1), r(0.785, 0.014, 0.03, 0.03, 1), r(0.752, 0.009, 0.017, 0.025, 1)], near ? 7 : 4, { limb, slot: 3, b1: 0.006 });
      if (near) tube([[0.875, 0.012, 0.012, 0.012, { x: s * (sx + 0.03), z: 0.03, w: [1, 1, 0] }], [0.83, 0.012, 0.012, 0.012, { x: s * (sx + 0.024), z: 0.05, w: [1, 1, 0] }], [0.805, 0.007, 0.007, 0.007, { x: s * (sx + 0.022), z: 0.053, w: [1, 1, 0] }]], 5, { limb, slot: 3 });
    }

    // ---------- ראש ----------
    const H = near ? 14 : 6, h = { limb: 6, z: 0.008 }, hd = (y, rx, f, b, e) => [y, rx * (W ? 0.95 : 1), f, b, e];
    tube([
      hd(1.527, 0.03, 0.068, 0.0, { sh: 0.85 }), hd(1.538, 0.045, 0.084, 0.03, { sh: 0.9 }), hd(1.565, 0.062, 0.093, 0.066), hd(1.6, 0.071, 0.095, 0.092, d),
      hd(1.635, 0.076, 0.094, 0.103), hd(1.67, 0.078, 0.094, 0.106, d), hd(1.71, 0.074, 0.087, 0.101), hd(1.745, 0.056, 0.064, 0.078), hd(1.765, 0.028, 0.03, 0.04, d),
    ], H, Object.assign({ slot: 3, zone: 1, n: 2.15, b1: 0.006, b0: 0.004 }, h));
    if (near) {
      // אף ואוזניים
      tube([[1.598, 0.017, 0.012, 0.02], [1.606, 0.017, 0.022, 0.02], [1.625, 0.012, 0.018, 0.02], [1.655, 0.008, 0.006, 0.02]], 6, { limb: 6, z: 0.1, slot: 3, sh: 0.97 });
      for (const s of [1, -1]) tube([[1.6, 0.005, 0.008, 0.008], [1.62, 0.01, 0.016, 0.016], [1.65, 0.011, 0.018, 0.02], [1.665, 0.006, 0.01, 0.012]], 6, { limb: 6, x: s * 0.079, z: -0.006, slot: 3, sh: 0.92, bit: W ? -B.TICHEL : 0 });
    }
    // שיער קצר: קליפה מעל הגולגולת, קו השיער גבוה מלפנים ונמוך בעורף
    tube([[1.638, 0.081, 0.09, 0.107, { tilt: 0.95 }], [1.665, 0.088, 0.1, 0.118, { tilt: 0.72 }], [1.71, 0.087, 0.104, 0.121, { tilt: 0.36 }], [1.75, 0.074, 0.093, 0.105, { tilt: 0.12 }], [1.777, 0.047, 0.062, 0.07], [1.788, 0.018, 0.024, 0.028]].map((e) => (W ? [e[0], e[1] * 1.04, e[2], e[3] * 1.05, e[4]] : e)), H, Object.assign({ slot: 2, zone: 6, bit: W ? -B.TICHEL : B.HAIR, c0: false, b1: 0.003, keep: true }, h));
    if (W) {
      // שיער ארוך עד הכתפיים / פקעת; כיסוי ראש (מטפחת) עם נפח מאחור
      tube([[1.44, 0.075, 0.012, 0.03, { z: -0.062, sh: 0.85 }], [1.52, 0.092, 0.034, 0.055, { z: -0.045 }], [1.6, 0.096, 0.046, 0.074, { z: -0.035 }], [1.68, 0.093, 0.05, 0.09, { z: -0.03 }], [1.74, 0.066, 0.05, 0.07, { z: -0.03 }]], near ? 12 : 6, { limb: 6, slot: 2, zone: 6, bit: B.LONG });
      tube([[1.66, 0.025, 0.02, 0.025], [1.68, 0.046, 0.03, 0.045], [1.715, 0.05, 0.03, 0.05], [1.745, 0.026, 0.02, 0.026]], near ? 8 : 5, { limb: 6, slot: 2, bit: B.BUN, zone: 6, z: -0.125 });
      tube([[1.625, 0.086, 0.095, 0.118, { tilt: 1.0 }], [1.66, 0.092, 0.107, 0.14, { tilt: 0.72 }], [1.7, 0.094, 0.111, 0.152, { tilt: 0.42 }], [1.74, 0.081, 0.1, 0.14, { tilt: 0.1 }], [1.783, 0.052, 0.065, 0.09], [1.8, 0.02, 0.025, 0.035]], H, Object.assign({ slot: 4, bit: B.TICHEL, b1: 0.003, keep: true, c0: false }, h));
      tube([[1.53, 0.04, 0.02, 0.03], [1.57, 0.07, 0.04, 0.05], [1.63, 0.08, 0.05, 0.06], [1.69, 0.065, 0.05, 0.05]], near ? 9 : 5, { limb: 6, slot: 4, bit: B.TICHEL, z: -0.088, sh: 0.93 });
    } else {
      // זקן, כיפה, מגבעת, כובע מצחייה
      tube([[1.615, 0.074, 0.097, 0.03], [1.59, 0.075, 0.107, 0.04], [1.55, 0.065, 0.113, 0.03], [1.51, 0.052, 0.104, 0.0, d], [1.47, 0.036, 0.09, -0.02], [1.445, 0.016, 0.066, -0.03]], near ? 12 : 6, { limb: 6, z: 0.006, slot: 2, bit: B.BEARD, zone: 5, n: 2.3 });
      tube([[1.754, 0.071, 0.07, 0.07, { tilt: 0.42 }], [1.775, 0.057, 0.055, 0.056, { tilt: 0.42 }], [1.788, 0.029, 0.029, 0.029, { tilt: 0.42 }]], near ? 12 : 6, { limb: 6, slot: 4, bit: B.KIPPAH, z: -0.034, b1: 0.003 });
      tube([[1.716, 0.092, 0.105, 0.12], [1.713, 0.142, 0.158, 0.158], [1.722, 0.148, 0.165, 0.165], [1.727, 0.142, 0.158, 0.158], [1.728, 0.096, 0.111, 0.125], [1.752, 0.094, 0.109, 0.122], [1.825, 0.086, 0.1, 0.11], [1.85, 0.07, 0.086, 0.094], [1.842, 0.03, 0.05, 0.06]], near ? 16 : 7, Object.assign({ slot: 7, bit: B.HAT, c0: false, keep: true }, h));
      tube([[1.69, 0.095, 0.112, 0.13, { tilt: 0.15 }], [1.745, 0.093, 0.114, 0.125], [1.79, 0.066, 0.082, 0.09], [1.813, 0.024, 0.03, 0.034]], H, Object.assign({ slot: 4, bit: B.CAP, c0: false, b1: 0.003, keep: true }, h));
      tube([[1.7, 0.055, 0.03, 0.03, { z: 0.115 }], [1.708, 0.066, 0.075, 0.04, { z: 0.115, tilt: -0.15 }], [1.714, 0.055, 0.06, 0.03, { z: 0.115, tilt: -0.15 }]], near ? 10 : 4, { limb: 6, slot: 4, bit: B.CAP, sh: 0.85 });
      if (near) {
        for (const s of [1, -1]) {
          tube([[0.93, 0.012, 0.012, 0.012], [0.8, 0.008, 0.008, 0.008], [0.62, 0.012, 0.01, 0.01]], 4, { x: s * 0.152, z: 0.055, slot: 5, bit: B.TZITZIT });
          tube([[1.63, 0.009, 0.01, 0.01], [1.58, 0.01, 0.012, 0.012], [1.53, 0.006, 0.007, 0.007]], 5, { limb: 6, x: s * 0.083, z: 0.022, slot: 2, bit: B.HAT });
        }
      }
    }
    // ---------- חצאית ארוכה (נשים) / מעיל ארוך (חרדים): נעה עם שתי הרגליים ----------
    const sk = (y, rx, f, b, w1, w2, e) => [y, rx, f, b, Object.assign({ w: [w1, w2, 0] }, e || {})];
    if (W)
      tube([sk(0.27, 0.215, 0.165, 0.175, 1, 0.85, { sh: 0.85 }), sk(0.4, 0.205, 0.158, 0.168, 1, 0.65), sk(0.52, 0.198, 0.152, 0.163, 1, 0.25), sk(0.68, 0.188, 0.142, 0.158, 0.85, 0), sk(0.8, 0.182, 0.13, 0.148, 0.55, 0, d), sk(0.92, 0.168, 0.106, 0.126, 0.1, 0), sk(1.04, 0.13, 0.09, 0.088, 0, 0)], near ? 16 : 7, { limb: 5, slot: 1, bit: B.SKIRT, zone: 7, n: 2.2 });
    else
      tube([sk(0.62, 0.19, 0.148, 0.158, 0.95, 0, { sh: 0.85 }), sk(0.72, 0.186, 0.143, 0.153, 0.85, 0, d), sk(0.82, 0.184, 0.136, 0.147, 0.5, 0), sk(0.92, 0.181, 0.126, 0.138, 0.1, 0), sk(1.04, 0.155, 0.108, 0.1, 0, 0)], near ? 14 : 7, { limb: 5, slot: 0, bit: B.SKIRT, zone: 7, n: 2.4, c1: false });
    // ---------- תיקים ----------
    tube([[1.02, 0.12, 0.06, 0.05, { sh: 0.85 }], [1.06, 0.14, 0.07, 0.08], [1.22, 0.142, 0.07, 0.088, d], [1.36, 0.13, 0.07, 0.07], [1.43, 0.085, 0.05, 0.03]], near ? 10 : 4, { z: -0.175, slot: 4, bit: B.PACK, n: 3.5, b1: 0.008 });
    const bx = -(sx + 0.03), bh = W ? 0.03 : 0;
    tube([[0.36 + bh, 0.05, 0.12, 0.12, { sh: 0.85 }], [0.4 + bh, 0.062, 0.14, 0.14], [0.55 + bh, 0.056, 0.13, 0.13, d], [0.66 + bh, 0.02, 0.12, 0.12]], near ? 8 : 5, { limb: 4, w: [1, 1, 0], x: bx - 0.012, slot: 4, bit: B.BAG, n: 3 });
    tube([[0.64 + bh, 0.006, 0.075, 0.075], [0.78, 0.006, 0.016, 0.016]], 5, { limb: 4, w: [1, 1, 0], x: bx - 0.008, slot: 4, bit: B.BAG });
    if (W) tube([[0.9, 0.028, 0.1, 0.1, { sh: 0.85 }], [0.93, 0.038, 0.115, 0.115], [1.05, 0.034, 0.105, 0.105], [1.09, 0.012, 0.09, 0.09]], near ? 8 : 5, { x: 0.15, z: -0.115, slot: 4, bit: B.HANDBAG, n: 3 });
    // טלפון ביד ימין
    if (near) tube([[0.8, 0.034, 0.005, 0.005], [0.665, 0.034, 0.005, 0.005]], 4, { limb: 4, w: [1, 1, 0], x: -(sx + 0.008), z: 0.03, slot: 7, bit: B.PHONE, n: 8 });

    return { P, N, L, K, I };
  }

  // ================= שיידר =================
  const uTime = { value: 0 }, uSunW = { value: new T.Vector3(0, 1, 0) };
  const VHEAD = `
    attribute vec4 aLimb, aLook, iTop, iBot, iHair, iSkin, iAcc, iAct, iArm;
    uniform float uTime;
    #define TAU 6.2831853
    float hasB(float m, float b) { return mod(floor(m / b + 0.001), 2.0); }
    // סיבוב קדימה סביב ציר הכתפיים: v = (y, z)
    vec2 fw(vec2 v, float a) { float s = sin(a), c = cos(a); return vec2(v.x * c + v.y * s, v.y * c - v.x * s); }
    vec2 ry(vec2 v, float a) { float s = sin(a), c = cos(a); return vec2(v.x * c + v.y * s, v.y * c - v.x * s); }
    // רגל: מיקום הקרסול לפי שלב הצעד, ומשם זוויות הירך, הברך והקרסול (IK)
    // cyc: רכיבה על אופניים — הקרסול הולך עם הדוושה
    vec3 legA(float u, float A, float sit, float hipY, float cyc) {
      float z, p, l = 0.0, t;
      if (u < 0.6) {
        t = u / 0.6;
        z = mix(0.30, -0.42, t) * A;
        p = t < 0.16 ? 0.3 * (1.0 - t / 0.16) : t > 0.55 ? -0.8 * pow((t - 0.55) / 0.45, 1.8) : 0.0;
      } else {
        t = (u - 0.6) / 0.4;
        z = mix(-0.42, 0.30, t * t * (3.0 - 2.0 * t)) * A;
        p = mix(-0.8, 0.3, smoothstep(0.0, 0.85, t));
        l = 0.07 * sin(3.14159 * t);
      }
      p *= min(A, 1.0);
      float piv = p < 0.0 ? 0.125 : -0.05;
      vec2 o = fw(vec2(0.085, -piv), p);
      vec2 an = mix(vec2(z + piv + o.y, l * A + o.x), vec2(0.40, 0.085), sit);
      an = mix(an, vec2(0.08 + 0.165 * cos(TAU * u), hipY - 0.58 - 0.165 * sin(TAU * u)), cyc);
      p *= 1.0 - sit;
      float Y = hipY - an.y, D = min(length(vec2(an.x, Y)), 0.8125);
      float bend = 3.14159 - acos(clamp((0.333125 - D * D) / 0.3311, -1.0, 1.0));
      float th = atan(an.x, Y) + acos(clamp((0.036675 + D * D) / (0.86 * D), -1.0, 1.0));
      return vec3(th, bend, p - (th - bend));
    }
    void legSkin(inout vec2 p, inout vec2 n, vec3 a, vec3 w) {
      p = vec2(0.085, 0.0) + fw(p - vec2(0.085, 0.0), a.z * w.z); n = fw(n, a.z * w.z);
      p = vec2(0.47, 0.0) + fw(p - vec2(0.47, 0.0), -a.y * w.y); n = fw(n, -a.y * w.y);
      p = vec2(0.90, 0.0) + fw(p - vec2(0.90, 0.0), a.x * w.x); n = fw(n, a.x * w.x);
    }
    void crowd(inout vec3 p, inout vec3 n) {
      float bit = aLook.y, m = iTop.w;
      if (bit > 0.5 ? hasB(m, bit) < 0.5 : bit < -0.5 && hasB(m, -bit) > 0.5) { p = vec3(0.0, 1.0, 0.0); return; }
      float limb = aLimb.x, ph = iBot.w, A = iHair.w, sit = min(iSkin.w, 1.0), cyc = step(1.5, iSkin.w), sd = iAcc.w;
      float dy = mix(-0.020 * A - 0.018 * A * cos(2.0 * TAU * (ph - 0.05)), -0.355, sit);
      float ry0 = p.y;
      vec3 w = aLimb.yzw;
      if (limb > 0.5 && limb < 2.5) {
        vec3 a = legA(fract(ph + (limb > 1.5 ? 0.5 : 0.0)), A, sit, 0.90 + dy, cyc);
        legSkin(p.yz, n.yz, a, w);
      } else if (limb > 4.5 && limb < 5.5) {
        vec3 aL = legA(fract(ph), A, sit, 0.90 + dy, cyc), aR = legA(fract(ph + 0.5), A, sit, 0.90 + dy, cyc);
        // הבד לא מתקפל אחורה עם השוק: רק חלק מכיפוף הברך
        float soft = mix(0.55, 1.0, sit); aL.y *= soft; aR.y *= soft;
        float k = smoothstep(-0.09, 0.09, p.x);
        vec2 q = p.yz, r = p.yz, nq = n.yz, nr = n.yz;
        legSkin(q, nq, aL, w); legSkin(r, nr, aR, w);
        p.yz = mix(r, q, k); n.yz = mix(nr, nq, k);
      } else if (limb > 2.5 && limb < 4.5) {
        float R = limb > 3.5 ? 1.0 : 0.0, sg = R > 0.5 ? -1.0 : 1.0;
        // לכל אחד תנופת ידיים משלו: מי שמנופף חזק ומי שכמעט לא
        float sw = cos(TAU * ph) * A * (0.62 + 0.62 * fract(sd * 7.31)) * (R > 0.5 ? 1.0 : 0.86 + 0.28 * fract(sd * 3.7)), carry = R * hasB(m, 128.0);
        float sh = -sg * 0.40 * sw - 0.02, el = 0.20 + 0.18 * A + 0.14 * A * max(0.0, -sg * cos(TAU * ph)), yw = 0.0, ab = 0.05;
        sh *= 1.0 - 0.72 * carry; el *= 1.0 - 0.85 * carry;
        sh = mix(sh, 0.25, sit); el = mix(el, 0.88, sit); yw = mix(yw, 0.35, sit);
        // שיחה: מחוות ידיים; אחזקה (טלפון או מטרייה) ביד ימין
        float g = iAct.x * (1.0 - carry) * smoothstep(-0.1, 0.5, sin(uTime * 0.7 + sd * 40.0 + R * 1.7));
        sh = mix(sh, 0.45 + 0.12 * sin(uTime * 2.3 + sd * 9.0 + R), g); el = mix(el, 1.35 + 0.35 * sin(uTime * 3.1 + sd * 17.0 + R * 2.0), g); yw = mix(yw, 0.25 + 0.3 * sin(uTime * 1.9 + sd * 5.0), g);
        float hl = R * step(0.5, iAct.y);
        sh = mix(sh, iAct.y > 1.5 ? 0.35 : 0.55, hl); el = mix(el, iAct.y > 1.5 ? 1.95 : 1.62, hl); yw = mix(yw, iAct.y > 1.5 ? 0.15 : 0.62, hl);
        // תנוחה מפורשת (ריקוד, נשיאה, כידון): זווית כתף לכל יד, הרחקה מהגוף וכיפוף מרפק
        sh = mix(sh, R > 0.5 ? iArm.y : iArm.x, iArm.w); el = mix(el, 0.42, iArm.w); yw = mix(yw, 0.0, iArm.w); ab = mix(ab, iArm.z, iArm.w);
        vec3 e = vec3(sg * 0.222, 1.13, 0.0), s0 = vec3(sg * 0.19, 1.40, 0.0);
        p -= e; p.yz = fw(p.yz, el * w.y); n.yz = fw(n.yz, el * w.y);
        p.xz = ry(p.xz, -sg * yw * w.y); n.xz = ry(n.xz, -sg * yw * w.y);
        p += e - s0; p.yz = fw(p.yz, sh * w.x); n.yz = fw(n.yz, sh * w.x);
        // הרחקה קלה מהגוף
        p.xy = ry(p.xy, -sg * ab * w.x); n.xy = ry(n.xy, -sg * ab * w.x);
        p += s0;
      }
      if (limb < 0.5 || limb > 2.5 && limb < 4.5 || limb > 5.5) {
        if (limb > 5.5) {
          float k = smoothstep(1.46, 1.56, ry0);
          p -= vec3(0.0, 1.5, 0.0); p.yz = fw(p.yz, iAct.w * k); n.yz = fw(n.yz, iAct.w * k);
          p.xz = ry(p.xz, iAct.z * k); n.xz = ry(n.xz, iAct.z * k); p += vec3(0.0, 1.5, 0.0);
        }
        // הגו: סיבוב נגדי לרגליים, נטייה קלה קדימה ונשימה
        float up = limb < 0.5 ? smoothstep(0.95, 1.3, ry0) : 1.0, yaw = 0.09 * A * cos(TAU * ph) * up;
        if (limb < 5.5) { p.xz = ry(p.xz, yaw); n.xz = ry(n.xz, yaw); }
        p.z += (p.y - 0.95) * up * (0.03 * A - 0.05 * sit + 0.33 * cyc);
        if (limb < 0.5) p.z += 0.004 * sin(uTime * 1.6 + sd * 30.0) * up * step(0.0, p.z);
      }
      p.x += (0.012 + 0.012 * fract(sd * 5.3)) * A * sin(TAU * ph) * clamp(ry0 / 0.9, 0.0, 1.0);
      // עמידה: המשקל עובר לאט מרגל לרגל, והכתפיים מאזנות
      float ws = (1.0 - min(A * 3.0, 1.0)) * (1.0 - sit) * sin(uTime * (0.22 + 0.2 * fract(sd * 9.1)) + sd * 60.0); ws *= 1.6 - 0.6 * abs(ws);
      p.x += 0.034 * ws * smoothstep(0.05, 0.95, ry0) * (1.0 - 0.75 * smoothstep(1.0, 1.55, ry0));
      p.y += dy;
    }
  `;
  const VVAR = 'varying vec3 vCC, vCS, vCA, vCH, vRest, vZone;\n';
  const VCOL = `
    { float s = aLook.x; vec3 c = iTop.rgb;
      if (s > 6.5) c = vec3(0.055, 0.055, 0.065); else if (s > 5.5) c = hasB(iTop.w, 65536.0) > 0.5 ? mix(vec3(0.82), iAcc.rgb, 0.25) : vec3(0.10, 0.085, 0.075);
      else if (s > 4.5) c = vec3(0.92); else if (s > 3.5) c = iAcc.rgb; else if (s > 2.5) c = iSkin.rgb; else if (s > 1.5) c = iHair.rgb; else if (s > 0.5) c = iBot.rgb;
      vCC = c; vCS = iSkin.rgb; vCA = iAcc.rgb; vCH = iHair.rgb; vRest = position; vZone = vec3(aLook.w, iTop.w, aLook.z); }
  `;
  // ציור פרטים על הגוף לפי המיקום במצב מנוחה: פנים, צווארון, חליפה, כפתורים, שרוולים, רצועות תיק
  const FCOL = `
    { float z = floor(vZone.x + 0.5), m = floor(vZone.y + 0.5); vec3 c = vCC, q = vRest; float aa = 0.0008 + 0.0011 * length(vViewPosition);
      if (isOrthographic) aa = 0.02;
      #define HB(b) (mod(floor(m / b + 0.001), 2.0) > 0.5)
      float fr = smoothstep(0.0, 0.03, q.z);
      if (z == 1.0) {
        float near1 = 1.0 - smoothstep(9.0, 20.0, length(vViewPosition)); if (isOrthographic) near1 = 0.0;
        vec2 e = vec2(abs(q.x) - 0.031, q.y - 1.652); float f = smoothstep(0.05, 0.07, q.z);
        c *= 1.0 - 0.14 * f * (1.0 - smoothstep(0.4, 1.3, length(e / vec2(0.030, 0.021))));
        float lens = 1.0 - smoothstep(1.0 - aa * 60.0, 1.0 + aa * 60.0, length(e / vec2(0.0172, 0.0092)));
        c = mix(c, vec3(0.93, 0.92, 0.90), lens * f * near1);
        float ir = 1.0 - smoothstep(0.0074 - aa, 0.0074 + aa, length(e - vec2(0.0, 0.001)));
        c = mix(c, vec3(0.10, 0.065, 0.045), ir * lens * f * near1);
        float lash = (1.0 - smoothstep(0.0018, 0.0022 + aa, abs(e.y - 0.0086 + e.x * e.x * 18.0))) * (1.0 - smoothstep(0.016, 0.019, abs(e.x)));
        c = mix(c, vec3(0.09, 0.06, 0.05), lash * f * 0.8);
        float br = (1.0 - smoothstep(0.0028, 0.0036 + aa, abs(e.y - 0.0262 + e.x * e.x * 14.0))) * (1.0 - smoothstep(0.018, 0.024, abs(e.x)));
        c = mix(c, vCH * 0.7, br * f * 0.7);
        vec2 mo = vec2(q.x, q.y - 1.573 - q.x * q.x * 5.0);
        c = mix(c, c * vec3(0.80, 0.52, 0.50), (1.0 - smoothstep(0.6, 1.05, length(mo / vec2(0.026, 0.0085)))) * f * 0.8);
        c = mix(c, c * 0.45, (1.0 - smoothstep(0.0008, 0.0014 + aa, abs(mo.y))) * (1.0 - smoothstep(0.02, 0.026, abs(q.x))) * f);
        c *= 1.0 + vec3(0.05, -0.03, -0.03) * (1.0 - smoothstep(0.3, 1.0, length((vec2(abs(q.x), q.y) - vec2(0.045, 1.612)) / vec2(0.03, 0.026)))) * f;
        if (HB(2048.0)) { float g = length(e / vec2(1.0, 0.85)); float rim = 1.0 - smoothstep(0.0016, 0.0024 + aa, abs(g - 0.0225)); rim = max(rim, (1.0 - smoothstep(0.0014, 0.002 + aa, abs(e.y - 0.004))) * step(abs(q.x), 0.0095)); rim = max(rim, (1.0 - smoothstep(0.0014, 0.002 + aa, abs(e.y - 0.004))) * step(0.052, abs(q.x)) * step(0.0, q.z)); c = mix(c, vec3(0.06), rim); }
      } else if (z == 5.0) {
        c *= 0.9 + 0.2 * fract(sin(floor(q.x * 260.0) * 12.9) * 437.5);
        vec2 mo = vec2(q.x, q.y - 1.577);
        c = mix(c, vCS * vec3(0.78, 0.5, 0.48), (1.0 - smoothstep(0.7, 1.1, length(mo / vec2(0.022, 0.006)))) * fr);
      } else if (z == 6.0) {
        float a = atan(q.x, q.z + 0.03), st = fract(sin(floor(a * 26.0 + sin(q.y * 40.0) * 0.8) * 12.9898) * 43758.5);
        c *= (0.78 + 0.44 * st) * mix(0.82, 1.12, smoothstep(1.62, 1.76, q.y));
        c += 0.02;
      } else if (z == 2.0) {
        if (HB(16.0)) {
          // חליפה: חולצה לבנה במפתח ה־V, דשים, תפר וכפתורים
          float wv = 0.066 * smoothstep(1.10, 1.44, q.y), d = abs(q.x) - wv, line = 1.0 - smoothstep(0.002, 0.004 + aa, abs(d));
          vec3 sh = vec3(0.90, 0.90, 0.88) * (1.0 - 0.25 * (1.0 - smoothstep(0.001, 0.002 + aa, abs(q.x))));
          c = mix(c, sh, (1.0 - smoothstep(0.0, 0.003 + aa, d)) * fr * step(1.10, q.y));
          c = mix(c, vec3(0.90, 0.90, 0.88), smoothstep(1.462, 1.466, q.y) );
          c = mix(c, c * 1.9 + 0.012, (1.0 - smoothstep(0.002, 0.004 + aa, abs(d - 0.034 * smoothstep(1.10, 1.3, q.y) * (1.0 - smoothstep(1.32, 1.42, q.y))))) * fr * step(1.12, q.y) * 0.5);
          c = mix(c, c * 0.4, line * fr);
        } else {
          if (HB(524288.0)) c = mix(c, vec3(0.88), step(0.5, fract(q.y * 17.0)) * 0.8);
          // משבצות ופרחים: כמו הדוגמה של הדמות מקרוב (js/realchar.js)
          if (HB(1048576.0)) { vec2 a = step(0.5, fract(q.xy * 14.0)); c = mix(c, mix(vec3(0.85), vec3(0.16, 0.18, 0.24), step(0.5, dot(vCC, vec3(0.333)))), (a.x + a.y) * 0.25); }
          if (HB(2097152.0)) { vec2 g = q.xy * 14.0, f = fract(g) - 0.5; c = mix(c, mix(vec3(0.85, 0.80, 0.74), vec3(0.34, 0.20, 0.26), step(0.5, dot(vCC, vec3(0.333)))), (1.0 - smoothstep(0.24, 0.32, length(f))) * 0.7); }
          bool wm = HB(32.0) || HB(8192.0) || HB(131072.0) || HB(16384.0);
          if (!wm && !HB(256.0)) {
            // חולצה מכופתרת
            c *= 1.0 - 0.22 * (1.0 - smoothstep(0.0015, 0.003 + aa, abs(abs(q.x) - 0.014))) * fr;
            c *= 1.0 - 0.35 * (1.0 - smoothstep(0.003, 0.005 + aa, length(vec2(q.x, (fract(q.y * 11.0) - 0.5) / 11.0)))) * fr;
          }
          float neck = 1.452 - 0.030 * fr * (1.0 - smoothstep(0.02, 0.07, abs(q.x)));
          c = mix(c, vCS * 0.92, smoothstep(neck - aa, neck + aa, q.y));
          c *= 1.0 - 0.2 * (1.0 - smoothstep(0.003, 0.006 + aa, abs(q.y - neck + 0.010)));
        }
        if (HB(64.0)) { float st = 1.0 - smoothstep(0.018, 0.020 + aa, abs(abs(q.x) - 0.105 - (1.4 - q.y) * 0.05)); c = mix(c, vCA * 0.75, st * fr * step(1.12, q.y) * step(q.y, 1.45)); }
        if (HB(32768.0)) { float st = 1.0 - smoothstep(0.007, 0.009 + aa, abs(q.x + 0.09 - (1.42 - q.y) * 0.52)); c = mix(c, vCA * 0.7, st * step(1.02, q.y)); }
        // קפלי בד רכים
        c *= 1.0 + 0.045 * sin(q.x * 38.0 + q.y * 16.0 + vZone.y) * sin(q.y * 27.0 - q.x * 9.0) * (1.0 - smoothstep(1.2, 1.4, q.y));
      } else if (z == 3.0) {
        if (HB(256.0)) c = mix(c, vCS, 1.0 - smoothstep(1.215 - aa, 1.215 + aa, q.y));
        else { if (HB(16.0)) c = mix(vec3(0.88), c, smoothstep(0.915 - aa, 0.915 + aa, q.y)); if (HB(524288.0)) c = mix(c, vec3(0.88), step(0.5, fract(q.y * 17.0)) * 0.8); }
        c *= 1.0 + 0.06 * sin(q.y * 60.0 + q.z * 40.0) * (1.0 - smoothstep(0.03, 0.10, abs(q.y - 1.13)));
      } else if (z == 4.0) {
        if (HB(512.0)) { c = mix(vCS, c, smoothstep(0.50 - aa, 0.50 + aa, q.y)); c = mix(vec3(0.85), c, smoothstep(0.13 - aa, 0.13 + aa, q.y)); }
        else if (HB(32.0) && !HB(16.0) && q.y < 0.6) c = HB(16384.0) ? vec3(0.07, 0.065, 0.07) : vCS * 0.92;
        else { c *= 1.0 + 0.07 * sin(q.y * 48.0 + q.x * 20.0) * (1.0 - smoothstep(0.04, 0.12, abs(q.y - 0.46))); c *= 1.0 - 0.12 * (1.0 - smoothstep(0.002, 0.004 + aa, abs(q.z))); }
      } else if (z == 7.0) {
        float a = atan(q.x, q.z);
        if (HB(16.0)) c = mix(c, c * 0.35, (1.0 - smoothstep(0.003, 0.005 + aa, abs(q.x))) * fr);
        else c *= 1.0 + 0.10 * sin(a * 13.0 + 0.6 * sin(a * 5.0)) * smoothstep(0.95, 0.5, q.y);
      }
      diffuseColor.rgb = c * vZone.z; }
  `;
  let mats = null;
  function materials() {
    if (mats) return mats;
    const main = new T.MeshLambertMaterial();
    main.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.uniforms.uSunW = uSunW;
      sh.vertexShader = VVAR + 'uniform vec3 uSunW;\n' + VHEAD + sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 cP = position, objectNormal = normal;\ncrowd(cP, objectNormal);\nobjectNormal = normalize(objectNormal);\n' + VCOL)
        .replace('#include <begin_vertex>', 'vec3 transformed = cP;')
        // הצל שנופל על האדם נדגם מעט לכיוון השמש: מוצל כשעומדים בצל בית, בלי כתמים של הצל העצמי
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition.xyz += uSunW * 0.75;\n#endif');
      sh.fragmentShader = VVAR + sh.fragmentShader.replace('#include <color_fragment>', FCOL);
    };
    main.customProgramCacheKey = () => 'crowd';
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    depth.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = VHEAD + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position, cN = vec3(0.0, 1.0, 0.0);\ncrowd(transformed, cN);');
    };
    depth.customProgramCacheKey = () => 'crowdDepth';
    return (mats = { main, depth });
  }
  const DN = 28; // מספרים לכל אדם (שבעה vec4)
  function makeMesh(woman, near, cap) {
    const b = buildBody(woman, near), g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(b.N, 3));
    g.setAttribute('aLimb', new T.Float32BufferAttribute(b.L, 4));
    g.setAttribute('aLook', new T.Float32BufferAttribute(b.K, 4));
    g.setIndex(b.I);
    const ib = new T.InstancedInterleavedBuffer(new Float32Array(cap * DN), DN);
    ib.setUsage(T.DynamicDrawUsage);
    ['iTop', 'iBot', 'iHair', 'iSkin', 'iAcc', 'iAct', 'iArm'].forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(ib, 4, i * 4)));
    const M = materials(), im = new T.InstancedMesh(g, M.main, cap);
    im.instanceMatrix.setUsage(T.DynamicDrawUsage);
    im.customDepthMaterial = M.depth;
    im.frustumCulled = false;
    im.receiveShadow = true;
    im.count = 0;
    im.raycast = () => {};
    im.userData.data = ib;
    im.userData.tris = b.I.length / 3;
    return im;
  }

  // ================= מראה: אוכלוסיית הרחוב =================
  const SKIN = [0xdcb08e, 0xd6a27c, 0xcb946c, 0xb87f56, 0x9c6640, 0x74462c, 0xe0b89a, 0xcf9c76];
  const HAIR = [0x17120f, 0x241812, 0x3a2616, 0x5a3b20, 0x8a6238, 0xb58c54, 0x77726c, 0xa8a49c];
  const TOPS = [0xeeeeea, 0x2c3e57, 0x8aa6bf, 0x8f4440, 0x56684f, 0xcfc1a4, 0x3a3d42, 0xb07f50, 0x6a6080, 0x47787a, 0xb4babf, 0xc79298, 0x1f2a44, 0xcdb06a, 0xe6e2d8, 0x5d7390, 0x22242a];
  const PANTS = [0x2b3650, 0x3c4f73, 0x1f2126, 0x5b5146, 0x8a7a5e, 0x4a4d52, 0x6a7f9c];
  const SKIRTS = [0x23273a, 0x4a3040, 0x3b4a3c, 0x5c4a3a, 0x2a2a2e, 0x6b3a3a, 0x35506b, 0x7a6a58];
  const SCARF = [0x35506b, 0x7a3348, 0x4c6b58, 0xb08a5a, 0x2a2f45, 0x8a6f9a, 0xc9b8a0, 0x9a4a2e];
  const BAGS = [0x23262d, 0x7a3b2a, 0x2f4f6f, 0x6b6a3a, 0xc4b59a, 0x8c2f39, 0xe8e6e0];
  function makeLook(r, kind, d) {
    const pick = (a) => a[(r() * a.length) | 0], rgb = (o, h) => { d[o] = ((h >> 16) & 255) / 255; d[o + 1] = ((h >> 8) & 255) / 255; d[o + 2] = (h & 255) / 255; };
    let m = 0, top = pick(TOPS), bot = pick(PANTS), hair = HAIR[(Math.pow(r(), 1.3) * 8) | 0], acc = pick(BAGS), woman = false;
    const skin = pick(SKIN);
    let scale = 0.985 + r() * 0.07;
    if (kind === 'man' || kind === 'dati') {
      m |= B.HAIR;
      if (r() < 0.55) m |= B.SHORT;
      else if (r() < 0.25) m |= B.STRIPES;
      if (r() < 0.3) m |= B.BEARD * (r() < 0.6 ? 1 : 0);
      if (r() < 0.2) m |= B.GLASSES;
      if (r() < 0.55) m |= B.SNEAK;
      const u = r();
      if (u < 0.22) m |= B.PACK;
      else if (u < 0.36) m |= B.BAG;
      if (kind === 'dati') {
        m |= B.KIPPAH;
        acc = pick([0x23315c, 0x17181c, 0xe9e6dc, 0x3f5a48, 0x6d3f36]);
        if (r() < 0.65) m |= B.TZITZIT;
        if (r() < 0.4) { top = 0xf2f2ee; m &= ~(B.SHORT | B.STRIPES); }
      } else {
        if (r() < 0.2) m |= B.CAP;
        if (r() < 0.16) m |= B.SHORTS | B.SHORT | B.SNEAK;
      }
    } else if (kind === 'haredi') {
      m |= B.HAIR | B.HAT | B.BEARD | B.JACKET;
      if (r() < 0.55) m |= B.SKIRT;
      if (r() < 0.35) m |= B.GLASSES;
      if (r() < 0.25) m |= B.BAG;
      top = pick([0x15161a, 0x101114, 0x1a1c24]);
      bot = 0x131418;
      acc = 0xdedbd2;
      if (r() < 0.3) hair = pick([0x8a8680, 0xb5b1a8]);
    } else if (kind === 'woman') {
      woman = true;
      m |= r() < 0.62 ? B.LONG : B.BUN;
      if (r() < 0.6) m |= B.SHORT;
      if (r() < 0.22) m |= B.SKIRT;
      if (r() < 0.15) m |= B.STRIPES;
      if (r() < 0.15) m |= B.GLASSES;
      if (r() < 0.6) m |= B.SNEAK;
      const u = r();
      m |= u < 0.45 ? B.HANDBAG : u < 0.6 ? B.BAG : u < 0.7 ? B.PACK : 0;
      scale *= 0.945;
    } else if (kind === 'modest') {
      // לבוש צנוע: חצאית ארוכה, שרוול ארוך, כיסוי ראש
      woman = true;
      m |= B.SKIRT | (r() < 0.8 ? B.TICHEL : B.BUN);
      bot = pick(SKIRTS);
      acc = pick(SCARF);
      if (r() < 0.5) m |= B.HANDBAG;
      else if (r() < 0.4) m |= B.BAG;
      scale *= 0.945;
    } else {
      // ילד / ילדה
      woman = kind === 'girl';
      if (woman) m |= r() < 0.5 ? B.LONG | B.SKIRT : B.BUN | B.SKIRT * (r() < 0.5 ? 1 : 0);
      else m |= B.HAIR | (r() < 0.5 ? B.KIPPAH : 0) | (r() < 0.3 ? B.SHORTS : 0);
      m |= B.SHORT | B.SNEAK | (r() < 0.45 ? B.PACK : 0);
      top = pick([0xf2f2ee, 0x7fa3c4, 0xd98a94, 0xe0b84c, 0x5fa07a, 0x9c3b34]);
      acc = pick([0x23315c, 0x8c2f39, 0x2f7f7a, 0x6d5a86]);
      hair = HAIR[(r() * 6) | 0];
      scale = 0.64 + r() * 0.16;
    }
    rgb(0, top);
    rgb(4, bot);
    rgb(8, hair);
    rgb(12, skin);
    rgb(16, acc);
    d[3] = m;
    d[19] = r();
    return { woman, scale, mask: m };
  }
  G.crowdBits = B;

  // ================= הקהל =================
  // api: scene, W, player, vehicles, npcs, isTouch, TR() — תנועת המכוניות
  G.makeCrowd = function (api) {
    const { scene, W, player, vehicles, npcs, isTouch } = api;
    if (!W.pathsNear || !W.paths || !W.paths.length || !W.nearestRoad) return null;
    const rnd = G.rng(52613), pick = (a) => a[(rnd() * a.length) | 0];
    const MAXP = isTouch ? 20 : 84, OUT = 140, NEAR = isTouch ? 14 : 30, CAP = MAXP + 150; // + מחליפים לדמויות הקלאסיות (עוברי אורח, משימות, אירועים)
    // אוכלוסייה לפי העיר
    const mix = { pt: [0.24, 0.2, 0.18, 0.2], rh: [0.26, 0.24, 0.08, 0.22] }[W.cityId] || [0.34, 0.17, 0.08, 0.13];
    const adult = () => {
      const u = rnd();
      return u < mix[0] ? 'man' : u < mix[0] + mix[1] ? 'dati' : u < mix[0] + mix[1] + mix[2] ? 'haredi' : u < mix[0] + mix[1] + mix[2] + mix[3] ? 'modest' : 'woman';
    };

    // ---------- ציור ----------
    const IM = [makeMesh(false, true, CAP), makeMesh(true, true, CAP), makeMesh(false, false, CAP), makeMesh(true, false, CAP)];
    for (const im of IM) scene.add(im);
    IM[0].castShadow = IM[1].castShadow = !isTouch;
    // צל רך מתחת לרגליים (גם בלילה ורחוק מטווח הצללים)
    const blobGeo = new T.PlaneGeometry(1, 1);
    blobGeo.rotateX(-Math.PI / 2);
    const blobs = new T.InstancedMesh(blobGeo, new T.MeshBasicMaterial({ map: G.glowTex('0,0,0'), transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), CAP);
    // מטריות בגשם: כיפה בת שמונה צלעות ומוט
    const UMB = 24, umbG = (() => {
      const pos = [], col = [], k = 8, R = 0.5;
      const pt = (a, t) => [Math.sin(a) * R * Math.sin(t), 0.62 + 0.34 * (Math.cos(t) - Math.cos(1.45)), Math.cos(a) * R * Math.sin(t)];
      for (let i = 0; i < k; i++) {
        const a0 = (i / k) * Math.PI * 2, a1 = ((i + 1) / k) * Math.PI * 2, am = (a0 + a1) / 2;
        for (const [t0, t1] of [[0.001, 0.75], [0.75, 1.45]]) {
          const A = pt(a0, t0), A2 = pt(a1, t0), C = pt(a0, t1), D = pt(a1, t1);
          if (t1 > 1) { const q = pt(am, t1); q[1] += 0.03; q[0] *= 0.93; q[2] *= 0.93; pos.push(...A, ...C, ...q, ...A, ...q, ...A2, ...A2, ...q, ...D); for (let c = 0; c < 9; c++) col.push(1, 1, 1); }
          else { pos.push(...A, ...C, ...D, ...A, ...D, ...A2); for (let c = 0; c < 6; c++) col.push(1, 1, 1); }
        }
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * 6.2832, b = a + 1.5708, r = 0.008, q = (t, y) => [Math.sin(t) * r, y, Math.cos(t) * r];
        pos.push(...q(a, -0.08), ...q(b, -0.08), ...q(b, 0.92), ...q(a, -0.08), ...q(b, 0.92), ...q(a, 0.92));
        for (let c = 0; c < 6; c++) col.push(0.15, 0.15, 0.16);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      return g;
    })();
    const umbs = new T.InstancedMesh(umbG, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), UMB);
    const cc = new T.Color();
    for (let i = 0; i < UMB; i++) umbs.setColorAt(i, cc.set([0x1d1f26, 0x8c2f39, 0x23315c, 0x2f7f7a, 0x1d1f26, 0xd9a63a, 0x6d5a86][i % 7]));
    umbs.castShadow = !isTouch;
    blobs.renderOrder = 5.5;
    for (const im of [blobs, umbs]) {
      im.frustumCulled = false;
      im.count = 0;
      im.raycast = () => {};
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(im);
    }

    // ---------- מסלולים ----------
    const info = new Map(), bgrid = new Map();
    for (const t of (W.tiles && W.tiles.values()) || [])
      for (const b of t.B)
        for (let i = Math.floor(b.minx / 40); i <= Math.floor(b.maxx / 40); i++)
          for (let j = Math.floor(b.minz / 40); j <= Math.floor(b.maxz / 40); j++) {
            const k = i * 100003 + j;
            if (!bgrid.has(k)) bgrid.set(k, []);
            bgrid.get(k).push(b);
          }
    function inBuilding(x, z) {
      const a = bgrid.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40));
      if (a)
        for (const b of a) {
          if (x < b.minx || x > b.maxx || z < b.minz || z > b.maxz) continue;
          const p = b.p;
          let s = false;
          for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) s = !s;
          if (s) return true;
        }
      return false;
    }
    let roadHit = false, rx = 0, rz = 0;
    const roadPred = (o) => {
      if (roadHit || o.rd.t === 'service') return false;
      const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez || 1;
      const t = G.clamp(((rx - o.ax) * ex + (rz - o.az) * ez) / L2, 0, 1), dx = rx - o.ax - ex * t, dz = rz - o.az - ez * t, w = o.w / 2 + 0.2;
      if (dx * dx + dz * dz < w * w) roadHit = true;
      return false;
    };
    function onRoad(x, z) {
      roadHit = false;
      rx = x;
      rz = z;
      W.nearestRoad(x, z, 16, roadPred);
      return roadHit;
    }
    // כניסה לחניה או דרך שירות: מותר לחצות, לא לעמוד
    const onLane = (x, z) => { const e = W.nearestRoad(x, z, 16); return !!e && e.d < e.seg.w / 2 + 0.6; };
    const cumOf = (p) => {
      let q = info.get(p);
      if (!q) {
        const cum = [0];
        for (let i = 1; i < p.pts.length; i++) cum.push(cum[i - 1] + Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]));
        info.set(p, (q = { pts: p.pts, cum, len: cum[cum.length - 1] || 1, flag: null }));
      }
      return q;
    };
    const P2 = [0, 0, 0, 1]; // x, z, כיוון
    function at(q, s) {
      const c = q.cum;
      s = s < 0 ? 0 : s > q.len ? q.len : s;
      let lo = 1, hi = c.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (c[m] < s) lo = m + 1;
        else hi = m;
      }
      const a = q.pts[lo - 1], b = q.pts[lo], L = c[lo] - c[lo - 1] || 1, f = (s - c[lo - 1]) / L;
      P2[0] = a[0] + (b[0] - a[0]) * f;
      P2[1] = a[1] + (b[1] - a[1]) * f;
      P2[2] = (b[0] - a[0]) / L;
      P2[3] = (b[1] - a[1]) / L;
      return P2;
    }
    // סימון כל מטר במסלול, מחושב רק כשצריך: 0 מדרכה, 1 כביש (חצייה), 2 בתוך בניין
    function flagAt(q, s) {
      const f = q.flag || (q.flag = new Uint8Array(Math.ceil(q.len) + 1).fill(255)), i = Math.max(0, Math.min(f.length - 1, Math.round(s)));
      if (f[i] === 255) {
        const g = at(q, i), x = g[0], z = g[1];
        f[i] = inBuilding(x, z) ? 2 : onRoad(x, z) ? 1 : 0;
      }
      return f[i];
    }
    // הקצוות נמצאים לרוב באמצע הצומת — המסלול נגמר לפני הכביש
    function ends(q) {
      if (q.a !== undefined) return q;
      const n = Math.ceil(q.len);
      let a = 0, b = n;
      while (a < n && flagAt(q, a)) a++;
      while (b > a && flagAt(q, b)) b--;
      q.a = a;
      q.b = Math.min(b, q.len);
      return q;
    }
    // הצד הפנימי של כיכר תנועה הוא אי באמצע הכביש — לא הולכים שם
    const isIsland = (q) => {
      const a = q.pts[0], b = q.pts[q.pts.length - 1];
      return q.len < 130 && q.pts.length > 4 && Math.hypot(a[0] - b[0], a[1] - b[1]) < q.len * 0.25;
    };

    // W.paths מדלג על כבישים קצרים מ־40 מטר (ליד צמתים וכיכרות) — משלימים כאן את המדרכות שלהם, רק לקהל
    const shortP = [];
    for (const rd of W.roadList || []) {
      if (rd.cls === 'path' || rd.t === 'service') continue;
      let len = 0;
      for (let i = 1; i < rd.pts.length; i++) len += Math.hypot(rd.pts[i][0] - rd.pts[i - 1][0], rd.pts[i][1] - rd.pts[i - 1][1]);
      if (len >= 40 || len < 10) continue;
      for (const off of [rd.w / 2 + 1.4, -rd.w / 2 - 1.4])
        shortP.push({
          pts: rd.pts.map((p, i) => {
            const a = rd.pts[Math.max(0, i - 1)], b = rd.pts[Math.min(rd.pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
            return [p[0] - (dz / L) * off, p[1] + (dx / L) * off];
          }),
        });
    }
    // W.pathsNear מוצא מדרכה לפי האמצע שלה בלבד, וברחוב ארוך האמצע רחוק — הרחוב הראשי נשאר ריק. כאן לפי כל נקודה לאורכה
    const pgrid = new Map();
    for (const p of W.paths) {
      let last = '';
      for (let i = 0; i < p.pts.length; i++) {
        const a = p.pts[i], b = p.pts[Math.min(i + 1, p.pts.length - 1)], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 60) || 1;
        for (let j = 0; j < n; j++) {
          const k = Math.floor((a[0] + ((b[0] - a[0]) * j) / n) / 100) + ',' + Math.floor((a[1] + ((b[1] - a[1]) * j) / n) / 100);
          if (k === last) continue;
          last = k;
          const s = pgrid.get(k);
          if (s) s.add(p);
          else pgrid.set(k, new Set([p]));
        }
      }
    }
    const pathsHere = (x, z) => {
      const out = new Set(), cx = Math.floor(x / 100), cz = Math.floor(z / 100);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const p of pgrid.get(cx + i + ',' + (cz + j)) || []) out.add(p);
      return [...out];
    };
    // נקודות אפשריות סביב השחקן (מתעדכן כשהוא מתרחק)
    let near = [], benches = [], nx0 = 1e9, nz0 = 1e9;
    function survey(px, pz) {
      nx0 = px;
      nz0 = pz;
      near = [];
      for (const p of pathsHere(px, pz).concat(shortP.filter((e) => Math.abs(e.pts[0][0] - px) < 200 && Math.abs(e.pts[0][1] - pz) < 200))) {
        const q = cumOf(p);
        if (!q.smp) {
          q.smp = [];
          if (!isIsland(q)) for (let s = 4; s < q.len; s += 8) { const g = at(q, s); q.smp.push({ q, s, x: g[0], z: g[1] }); }
        }
        for (const o of q.smp) if (Math.abs(o.x - px) < 175 && Math.abs(o.z - pz) < 175) near.push(o);
      }
      benches = [];
      if (W.tiles) for (const t of W.tiles.values()) if (Math.abs(t.cx - px) < 260 && Math.abs(t.cz - pz) < 260) for (const b of t.bench) if (Math.hypot(b[0] - px, b[1] - pz) < 150) benches.push(b);
    }
    // מקומות משימה: לא עומדים ולא יושבים לידם
    const keep = [];
    for (const set of [W.spots || {}, W.places || {}])
      for (const k in set) for (const p of Array.isArray(set[k]) ? set[k] : [set[k]]) if (p && p.x !== undefined && p.z !== undefined) keep.push(p);
    const isKeep = (x, z, r) => keep.some((p) => Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) || npcs.some((n) => !n.hidden && Math.abs(n.x - x) < r * 0.6 && Math.abs(n.z - z) < r * 0.6) || vehicles.some((v) => Math.hypot(v.x - x, v.z - z) < 4);

    // ---------- אנשים וקבוצות ----------
    const ppl = [], units = [];
    const addP = () => {
      const p = { d: new Float32Array(DN), on: false, x: 0, z: 0, h: 0, vx: 0, vz: 0, v: 0, s: 0, dir: 1, lane: 0.5, sp: 1.2, ph: 0, amp: 0, sit: 0, wait: 0, stuck: 0, carT: 0, cross: 0, yaw: 0, scale: 1, woman: false, bag: 0, q: null, u: null, umb: false };
      p.id = ppl.push(p);
      return p;
    };
    while (ppl.length < MAXP) {
      const n = ppl.length < MAXP - 2 && units.length % 5 < 2 ? 2 : 1, u = { m: [], st: 'off', q: null, t: 0 };
      for (let i = 0; i < n; i++) {
        const p = addP();
        p.u = u;
        u.m.push(p);
      }
      units.push(u);
    }
    const dress = (p, kind) => {
      const l = makeLook(rnd, kind, p.d);
      if (p.act) p.act = null;
      if (G.castLook) G.castLook(p, kind, rnd);
      p.woman = l.woman;
      p.scale = l.scale;
      p.kid = kind === 'boy' || kind === 'girl';
      p.umb = rnd() < 0.7 && !p.kid && !(p.d[3] & B.BAG);
      p.phone = p.text = p.call = false;
      p.att = p.wave = 0;
      p.attCd = 2 + rnd() * 6;
      p.ph = rnd();
      p.v = p.amp = p.wait = p.stuck = p.cross = p.vx = p.vz = 0;
      p.d[20] = p.d[21] = p.d[22] = p.d[23] = p.d[24] = p.d[25] = p.d[26] = p.d[27] = 0;
      p.prop = null;
      p.nextStop = 15 + rnd() * 50;
    };
    const free = (x, z, r) => !W.collide(x, z, r).hit && !inBuilding(x, z);
    // ניסיון אחד להציב קבוצה; ok(x, z) — האם מותר להופיע שם כרגע
    function spawn(u, ok) {
      const pair = u.m.length > 1, r = rnd(), a = u.m[0], b = u.m[1];
      if (rnd() < (pair ? 0.12 : 0.1) && benches.length) {
        const c = pick(benches);
        if (!ok(c[0], c[1]) || isKeep(c[0], c[1], 5) || units.some((o) => o.bench === c)) return false;
        const fx = Math.sin(c[2]), fz = Math.cos(c[2]);
        u.m.forEach((p, i) => {
          dress(p, adult());
          const o = pair ? (i ? 0.38 : -0.38) : rnd() < 0.5 ? 0.4 : -0.4;
          p.x = c[0] + fz * o - fx * 0.06;
          p.z = c[1] - fx * o - fz * 0.06;
          p.h = c[2] + (pair ? (i ? -0.25 : 0.25) : 0);
          p.sit = 1;
          p.on = true;
        });
        // על הספסל אין תיק גב או תיק ביד שנכנס בתוך המושב
        for (const p of u.m) {
          const m = p.d[3];
          p.d[3] = m & ~(B.PACK | B.BAG | B.HANDBAG | B.TZITZIT);
          if (!pair && rnd() < 0.6) p.phone = true;
        }
        u.st = 'sit';
        u.talk = pair;
        u.bench = c;
        return true;
      }
      // מעדיפים מדרכות קרובות: שם רואים את האנשים
      let c = pick(near);
      for (let k = 0; k < 4 && c; k++) {
        const e = pick(near);
        if (ok(e.x, e.z) && (!ok(c.x, c.z) || Math.hypot(e.x - lastX, e.z - lastZ) < Math.hypot(c.x - lastX, c.z - lastZ))) c = e;
      }
      if (!c || !ok(c.x, c.z) || flagAt(c.q, c.s) || c.s < ends(c.q).a || c.s > c.q.b) return false;
      const [x, z, ux, uz] = at(c.q, c.s);
      if (pair ? r < 0.3 : r < 0.07) {
        // עומדים בצד המדרכה הרחוק מהכביש: שיחה בשניים, או אדם עם טלפון
        const rd = W.nearestRoad(x, z, 16, (o) => o.rd.t !== 'service');
        if (!rd || isKeep(x, z, 8)) return false;
        const L = Math.hypot(x - rd.x, z - rd.z) || 1, ox = (x - rd.x) / L, oz = (z - rd.z) / L, cx = x + ox * 0.75, cz = z + oz * 0.75;
        if (!free(cx, cz, pair ? 0.75 : 0.4) || onRoad(cx, cz) || onLane(cx, cz)) return false;
        const an = rnd() * 0.8 - 0.4, tx = ux * Math.cos(an) - uz * Math.sin(an), tz = uz * Math.cos(an) + ux * Math.sin(an);
        const k1 = adult();
        u.m.forEach((p, i) => {
          dress(p, i && rnd() < 0.7 ? k1 : i ? adult() : k1);
          const o = pair ? (i ? 0.46 : -0.46) : 0;
          p.x = cx + tx * o;
          p.z = cz + tz * o;
          p.h = pair ? Math.atan2(-tx * o, -tz * o) : Math.atan2(-ox, -oz) + rnd() - 0.5;
          p.sit = 0;
          p.on = true;
          if (!pair) { p.phone = true; p.d[3] &= ~B.BAG; }
        });
        u.st = 'stand';
        u.talk = pair;
        u.bench = null;
        u.t = 40 + rnd() * 120;
        return true;
      }
      const dir = rnd() < 0.5 ? 1 : -1, sp = 1.0 + rnd() * 0.5, fam = pair && r > 0.75;
      if (pair && !fam) {
        const k = adult();
        dress(a, k);
        dress(b, k === 'haredi' ? (rnd() < 0.6 ? 'haredi' : 'modest') : k === 'modest' ? pick(['modest', 'modest', 'dati']) : k === 'dati' ? pick(['dati', 'modest']) : pick(['man', 'woman', 'woman']));
      } else {
        dress(a, adult());
        if (b) dress(b, rnd() < 0.5 ? 'boy' : 'girl');
      }
      u.m.forEach((p, i) => {
        p.q = c.q;
        p.s = c.s + (pair ? 0 : rnd() * 4 - 2);
        p.dir = dir;
        p.sp = fam ? 1.0 : sp;
        p.lane = pair ? (i ? 0.95 : 0.22) : 0.2 + rnd() * 0.7;
        const g = at(p.q, p.s), rxx = -g[3] * dir, rzz = g[2] * dir;
        p.x = g[0] + rxx * p.lane;
        p.z = g[1] + rzz * p.lane;
        p.h = Math.atan2(g[2] * dir, g[3] * dir);
        p.v = p.sp;
        p.sit = 0;
        p.on = true;
      });
      u.st = 'walk';
      u.bench = null;
      u.talk = pair && rnd() < 0.6;
      // הולכים עם הטלפון: מסתכלים במסך או מדברים
      if (!pair && !a.kid && !(a.d[3] & (B.BAG | B.HAT))) { const v = rnd(); if (v < 0.13) a.text = true; else if (v < 0.24) a.call = true; if (a.text) a.sp *= 0.82; }
      // עגלת תינוק או כלב ברצועה (הציור ב־js/streetlife.js)
      if (G.makeStreetLife && !a.kid && (!pair || fam)) {
        const v = rnd();
        if (v < (fam ? 0.4 : 0.045)) a.prop = 'stroller';
        else if (!fam && v < 0.16 && !(a.d[3] & B.HAT)) a.prop = 'dog';
        if (a.prop) {
          a.umb = a.text = a.call = false;
          a.d[3] &= ~(B.BAG | (a.prop === 'dog' ? 0 : B.HANDBAG));
          a.sp = Math.min(a.sp, 1.15);
          if (a.prop === 'stroller') { a.d[24] = a.d[25] = 0.5; a.d[26] = 0.03; a.d[27] = 1; }
        }
      }
      return true;
    }
    // קמים או מפסיקים לדבר וממשיכים ללכת במסלול הקרוב
    function toWalk(u) {
      const p0 = u.m[0];
      let best = null, bd = 12;
      for (const c of near) {
        const d = Math.hypot(c.x - p0.x, c.z - p0.z);
        if (d < bd && !flagAt(c.q, c.s) && c.s >= ends(c.q).a && c.s <= c.q.b) {
          bd = d;
          best = c;
        }
      }
      if (!best) return;
      const dir = rnd() < 0.5 ? 1 : -1;
      u.m.forEach((p, i) => {
        p.q = best.q;
        p.s = best.s + dir * 2;
        p.dir = dir;
        p.lane = u.m.length > 1 ? (i ? 0.95 : 0.22) : 0.5;
        p.phone = p.text = p.call = false;
      });
      u.st = 'walk';
      u.bench = null;
    }
    // סוף המדרכה: ממשיכים למדרכה סמוכה (מעבר לפינה או לכביש), ואם אין — מסתובבים
    function turnAt(u) {
      const p0 = u.m[0], c = [];
      const hx = Math.sin(p0.h), hz = Math.cos(p0.h);
      for (const o of near) {
        if (o.q === p0.q) continue;
        const dx = o.x - p0.x, dz = o.z - p0.z, d = Math.hypot(dx, dz);
        if (d < 2 || d > 17 || flagAt(o.q, o.s) || o.s < ends(o.q).a || o.s > o.q.b) continue;
        let wall = false;
        for (let k = 1; k < d && !wall; k += 1.2) wall = inBuilding(p0.x + (dx * k) / d, p0.z + (dz * k) / d);
        if (wall) continue;
        c.push([d - ((dx * hx + dz * hz) / d) * 5 + rnd() * 9, o]);
      }
      if (c.length) {
        c.sort((x, y) => x[0] - y[0]);
        const o = c[0][1];
        const g = at(o.q, o.s), al = g[2] * (o.x - p0.x) + g[3] * (o.z - p0.z);
        let dir = al >= 0 ? 1 : -1;
        if ((dir > 0 ? o.q.b - o.s : o.s - o.q.a) < 12) dir = -dir;
        for (const p of u.m) {
          p.q = o.q;
          p.s = o.s;
          p.dir = dir;
          p.cross = 1;
        }
      } else
        for (const p of u.m) {
          p.dir = -p.dir;
          p.s += p.dir * 1.5;
        }
    }

    // ---------- לולאה ----------
    let frameN = 0, idle = 0, first = true, lastX = 0, lastZ = 0, cars = [], carsF = -99, active = 0, clock = 0, ui = 0, crowdScale = 1;
    const v3 = new T.Vector3(), camD = new T.Vector3(), peds = [], out = [];
    const nearN = [];
    const ctx = { cam: null }, env = { veh: [], driving: false }, extras = []; // extras — דמויות שמנוהלות ב־js/streetlife.js ומצוירות כאן
    let honk = 0;
    const seen = (x, z, h) => {
      v3.set(x, h || 1, z).project(ctx.cam);
      return v3.z < 1 && Math.abs(v3.x) < 1.12 && Math.abs(v3.y) < 1.25;
    };
    const getCars = () => {
      if (frameN - carsF > 5) {
        carsF = frameN;
        cars.length = 0;
        const tr = api.TR && api.TR();
        if (tr && tr.obstacles) tr.obstacles(cars);
      }
      return cars;
    };
    function population(hour, rain) {
      const h = hour, k = h < 5 ? 0.06 : h < 7.5 ? G.lerp(0.1, 1, (h - 5) / 2.5) : h < 19.5 ? 1 : h < 23 ? G.lerp(1, 0.25, (h - 19.5) / 3.5) : 0.15;
      return k * (1 - 0.55 * rain);
    }
    function step(u, dt, env) {
      const pair = u.m.length > 1;
      if (u.st !== 'walk') {
        // עומדים/יושבים: מבט, מחוות; כשרכב מתקרב או שהזמן עבר — הולכים
        u.t -= dt;
        let scare = false;
        u.m.forEach((p, i) => {
          p.v = 0;
          const o = u.m[1 - i];
          // שיחה: מדברים בתורות באורך משתנה; השני מקשיב ומהנהן
          if (u.talk && !i && (u.turnT = (u.turnT || 0) - dt) < 0) { u.turnT = 1.8 + rnd() * 5; u.turn = u.turn ? 0 : 1; }
          const on = u.talk && u.turn === i;
          p.d[20] += ((on ? 1 : 0) - p.d[20]) * Math.min(1, dt * 5);
          p.listen = u.talk && !on;
          p.yaw = u.talk && o && u.st === 'sit' ? (i ? -0.55 : 0.55) : u.talk ? Math.sin(clock * 0.37 + p.d[19] * 20) * 0.2 : p.phone ? 0 : Math.sin(clock * 0.3 + p.d[19] * 30) * 0.7;
          for (const c of env.veh) if (Math.hypot(c.x - p.x, c.z - p.z) < c.r + 1 && c.v > 1) scare = true;
          if (!env.driving && Math.hypot(player.x - p.x, player.z - p.z) < 0.6) scare = u.st === 'stand' || scare;
        });
        if (scare || (u.st === 'stand' && u.t < 0)) toWalk(u);
        else return;
      }
      for (let i = 0; i < u.m.length; i++) {
        const p = u.m[i], q = p.q;
        p.listen = false;
        if (p.call && p.wait <= 0) p.phone = !p.open;
        // ---------- יעד: נקודה על המדרכה, צמוד לימין ----------
        const g = at(q, p.s), dx = g[2] * p.dir, dz = g[3] * p.dir;
        let tx = g[0] - dz * p.lane, tz = g[1] + dx * p.lane;
        let ex = tx - p.x, ez = tz - p.z, d = Math.hypot(ex, ez) || 1e-3;
        let sp = p.sp;
        if (pair) {
          const o = u.m[1 - i];
          if (o.q === q) sp *= 1 + G.clamp((o.s - p.s) * p.dir * 0.5, -0.45, 0.3);
        }
        const here = p.cross && d > 2.5 ? 1 : flagAt(q, p.s);
        if (p.cross && d < 2) p.cross = 0;
        // לפני ירידה לכביש: מחכים אם יש מכונית קרובה
        const ns = p.s + p.dir * 1.6, nf = flagAt(q, ns);
        if (!p.road && (p.cross === 1 || (nf === 1 && here !== 1))) {
          const cx = p.cross ? p.x + (ex / d) * 4 : g[0] + dx * 4, cz = p.cross ? p.z + (ez / d) * 4 : g[1] + dz * 4;
          let busy = false;
          for (const c of getCars()) if ((c.x - cx) * (c.x - cx) + (c.z - cz) * (c.z - cz) < 72) { busy = true; break; }
          // ברמזור מחכים לאור ירוק להולכי רגל
          const tr = api.TR && api.TR(), red = !!(tr && tr.pedRed && tr.pedRed(p.x, p.z, p.cross ? ex : dx, p.cross ? ez : dz));
          if ((busy || red) && p.carT < (red ? 12 : 7)) {
            p.carT += dt;
            sp = 0;
            for (const o of u.m) o.hold = 0.3;
          } else if (p.cross) p.cross = 2;
        } else p.carT = Math.max(0, p.carT - dt);
        p.road = here === 1;
        if ((p.hold = (p.hold || 0) - dt) > 0 && !p.road) sp = 0;
        // הפסקה קצרה באמצע הדרך (רק הולכים לבד, ורק על המדרכה)
        if (p.wait > 0) {
          p.wait -= dt;
          if (p.wait <= 0) p.phone = !!p.call;
          sp = 0;
        } else if (!pair && !p.road && (p.nextStop -= dt) < 0) {
          p.nextStop = 25 + rnd() * 60;
          if (!p.cross && !nf && !isKeep(p.x, p.z, 8) && !onLane(p.x, p.z)) {
            p.wait = 3 + rnd() * 7;
            p.phone = !p.prop && !(p.d[3] & B.BAG) && rnd() < 0.7;
          }
        }
        if (sp > 0) p.s += p.dir * sp * dt * G.clamp((1.5 - d) / 0.5, 0, 1);
        let mx = (ex / d) * sp, mz = (ez / d) * sp;
        // ---------- שמירת מרחק מאנשים, מהשחקן ומדמויות ----------
        let ax = 0, az = 0;
        const fx = Math.sin(p.h), fz = Math.cos(p.h);
        const shy = (ox, oz, R, k) => {
          const rx2 = p.x - ox, rz2 = p.z - oz, dd = rx2 * rx2 + rz2 * rz2;
          if (dd > R * R || dd < 1e-6) return;
          const l = Math.sqrt(dd), w = ((R - l) / R) * k, side = -(rx2 * fz - rz2 * fx);
          ax += (rx2 / l) * w;
          az += (rz2 / l) * w;
          // חולפים מימין
          if (Math.abs(side) < 0.35 && rx2 * fx + rz2 * fz < 0) {
            ax -= fz * w * 0.8;
            az += fx * w * 0.8;
          }
        };
        for (const o of ppl) {
          if (o === p || !o.on) continue;
          const qx = o.x - p.x;
          if (qx > 1.3 || qx < -1.3) continue;
          const qz = o.z - p.z;
          if (qz > 1.3 || qz < -1.3) continue;
          shy(o.x, o.z, o.u === u ? 0.62 : 1.25, 1.5);
        }
        for (const n of nearN) shy(n.x, n.z, 1.3, 1.8);
        if (!env.driving) shy(player.x, player.z, 1.25, 2.4);
        // ---------- כלי רכב: זזים הצידה מבעוד מועד ----------
        let flee = 0;
        for (const c of env.veh) {
          const rx2 = p.x - c.x, rz2 = p.z - c.z, l = Math.hypot(rx2, rz2);
          if (l < c.r + 1.4) {
            const w = (c.r + 1.4 - l) * (c.v > 1 ? 4 : 1.6);
            ax += (rx2 / (l || 1)) * w;
            az += (rz2 / (l || 1)) * w;
            flee = Math.max(flee, c.v > 1 ? 3 : 0);
          } else if (c.v > 2.5 && l < 5 + c.v) {
            const al = rx2 * c.fx + rz2 * c.fz, la = rx2 * c.fz - rz2 * c.fx;
            if (al > 0 && al < 3 + c.v && Math.abs(la) < c.r + 0.9) {
              const sd = la >= 0 ? 1 : -1;
              ax += c.fz * sd * 2.6;
              az -= c.fx * sd * 2.6;
              flee = 3;
            }
          }
        }
        if (flee) p.wait = 0;
        mx += ax;
        mz += az;
        const vm = Math.hypot(mx, mz), lim = Math.max(flee, p.sp * 1.35);
        if (vm > lim) {
          mx *= lim / vm;
          mz *= lim / vm;
        }
        // האצה הדרגתית: בלי קפיצות בכיוון ובמהירות
        const k = 1 - Math.exp(-(flee ? 12 : 5) * dt);
        p.vx += (mx - p.vx) * k;
        p.vz += (mz - p.vz) * k;
        let x = p.x + p.vx * dt, z = p.z + p.vz * dt;
        for (const c of env.veh) {
          const rx2 = x - c.x, rz2 = z - c.z, l = Math.hypot(rx2, rz2), R = c.r + 0.3;
          if (l < R && l > 1e-4) {
            x = c.x + (rx2 / l) * R;
            z = c.z + (rz2 / l) * R;
          }
        }
        if (flee || (frameN + p.id) % 3 === 0) {
          const c = W.collide(x, z, 0.27);
          if (c.hit) {
            x = c.x;
            z = c.z;
          }
        }
        const sx = x - p.x, sz = z - p.z, moved = Math.hypot(sx, sz);
        p.x = x;
        p.z = z;
        p.v = dt > 0 ? moved / dt : 0;
        if (moved > 0.12 * dt) p.h = G.lerpAngle(p.h, Math.atan2(sx, sz), (1 - Math.exp(-7 * dt)) * G.clamp(p.v / 0.5, 0, 1));
        if (sp > 0 && p.v < 0.25) {
          if ((p.stuck += dt) > 2.5) {
            p.stuck = 0;
            for (const o of u.m) {
              o.dir = -o.dir;
              o.s = p.s + o.dir * 2.5;
              o.cross = 0;
            }
          }
        } else p.stuck = Math.max(0, p.stuck - dt);
        // שיחה תוך כדי הליכה: מבט אחד לשני
        p.d[20] = 0;
        p.yaw = pair && u.talk ? (i ? 1 : -1) * Math.max(0, Math.sin(clock * 0.5 + i * 2 + p.d[19] * 9)) * 0.6 : Math.sin(clock * 0.4 + p.d[19] * 40) * 0.22;
        if (p.wait > 0 && !p.phone) p.yaw *= 3;
      }
      // הגיעו לקצה המסלול (המוביל קובע לכולם)
      const p0 = u.m[0], q = p0.q;
      if (p0.dir > 0 ? p0.s > q.b - 0.5 : p0.s < q.a + 0.5) turnAt(u);
      else if (flagAt(q, p0.s + p0.dir * 1.2) === 2) for (const p of u.m) p.dir = -p.dir;
    }

    // ---------- כתיבה למאגרי הציור ----------
    const cnt = [0, 0, 0, 0];
    let LASTM = null; // המאגר שאליו נכתב האדם האחרון
    function write(o, d, x, z, h, sc, dist, nearR) {
      const i = (dist < nearR ? 0 : 2) + (o.woman ? 1 : 0), im = IM[i], n = cnt[i];
      if (n >= CAP) return -1;
      LASTM = im.instanceMatrix.array;
      cnt[i]++;
      const c = Math.cos(h) * sc, s = Math.sin(h) * sc, a = im.instanceMatrix.array, k = n * 16;
      a[k] = c; a[k + 1] = 0; a[k + 2] = -s; a[k + 3] = 0;
      a[k + 4] = 0; a[k + 5] = sc; a[k + 6] = 0; a[k + 7] = 0;
      a[k + 8] = s; a[k + 9] = 0; a[k + 10] = c; a[k + 11] = 0;
      a[k + 12] = x; a[k + 13] = 0.03; a[k + 14] = z; a[k + 15] = 1;
      im.userData.data.array.set(d, n * DN);
      if (ui < CAP) {
        const b = blobs.instanceMatrix.array, j = ui++ * 16, si = Math.min(1, d[15]), w = 0.95 * sc * (1 + 0.35 * si), f = 0.22 * si;
        b[j] = w; b[j + 1] = 0; b[j + 2] = 0; b[j + 3] = 0; b[j + 4] = 0; b[j + 5] = 1; b[j + 6] = 0; b[j + 7] = 0;
        b[j + 8] = 0; b[j + 9] = 0; b[j + 10] = w; b[j + 11] = 0; b[j + 12] = x + Math.sin(h) * f; b[j + 13] = 0.055; b[j + 14] = z + Math.cos(h) * f; b[j + 15] = 1;
      }
      return k;
    }

    // כל דמות שנבנתה ב־G.makePerson (שחקן, דמויות משימה, עוברי אורח, רוקדים וילדים) מצוירת כאן בגוף המעוגל
    // כל עוד אין לה דמות מציאותית מוכנה. ב״דמויות: קלאסיות״ חוזרים החלקים המקוריים.
    function standLook(p) {
      const s = { d: new Float32Array(DN), ph: 0, amp: 0, px: 1e9, pz: 0, scale: 1 }, L = p.look || {}, r = G.rng(700 + ((p.id * 37) % 9973));
      const woman = p.woman || (L.tichel !== undefined), kind = L.tichel !== undefined ? 'modest' : woman ? 'woman' : L.hat ? 'haredi' : L.kippah !== undefined ? 'dati' : 'man';
      Object.assign(s, makeLook(r, kind, s.d));
      s.scale = 1.02;
      const rgb = (o, h) => { if (h !== undefined) { s.d[o] = ((h >> 16) & 255) / 255; s.d[o + 1] = ((h >> 8) & 255) / 255; s.d[o + 2] = (h & 255) / 255; } };
      let m = s.d[3];
      const flag = (b, on) => (m = on ? m | b : m & ~b);
      rgb(4, L.pants);
      rgb(8, L.hair !== undefined && L.beard === undefined ? L.hair : L.beard !== undefined ? L.beard : L.hair);
      if (!woman) {
        flag(B.BEARD, L.beard !== undefined);
        flag(B.SHORTS, !!L.shorts);
        flag(B.TZITZIT, !!L.tzitzit);
        flag(B.JACKET, L.jacket !== undefined);
        flag(B.PACK, L.backpack !== undefined);
        flag(B.CAP, L.cap !== undefined);
        flag(B.BAG | B.STRIPES, false);
        if (L.jacket !== undefined) flag(B.SHORT, false);
      } else flag(B.SKIRT, true), flag(B.SHORT, false);
      flag(B.GLASSES, !!L.glasses);
      if (kind === 'haredi') { flag(B.HAT, true); flag(B.SKIRT, false); }
      if (kind === 'dati') { flag(B.KIPPAH, true); rgb(16, L.kippah); }
      if (kind === 'modest') rgb(16, L.tichel);
      if (L.backpack !== undefined) rgb(16, L.backpack);
      if (L.cap !== undefined) rgb(16, L.cap);
      // עור: גוונים טבעיים במקום הכתום הקלאסי; החולצות הצעקניות מרוככות
      if (L.skin !== undefined) { rgb(12, L.skin); for (let i = 0; i < 3; i++) s.d[12 + i] *= [0.93, 0.92, 0.93][i]; }
      rgb(0, L.jacket !== undefined ? L.jacket : L.shirt);
      const g = (s.d[0] + s.d[1] + s.d[2]) / 3;
      for (let i = 0; i < 3; i++) s.d[i] = G.lerp(s.d[i], g, 0.3) * 0.93;
      for (let i = 0; i < 6; i++) { const k = i < 3 ? i : i + 1; s.d[k] = Math.max(s.d[k], i % 3 === 2 ? 0.085 : 0.075); } // שחור של בד אינו אפס
      s.d[3] = m;
      return s;
    }
    const PV = new T.Vector3();
    function person(p, dt, classic, cp, persp, px, pz) {
      const g = p.group;
      if (!g.parent || !g.visible) return;
      const own = classic || !!p.real;
      if (p.crowdOn !== !own || p.wasReal !== !!p.real) {
        p.crowdOn = !own;
        p.wasReal = !!p.real;
        for (const o of p.parts) o.visible = classic;
      }
      if (own) { if (p.real && p.real !== 'far') blob(g.position.x, g.position.z, p.riding ? 0 : 1); return; }
      const top = g.parent.type === 'Scene', x = top ? g.position.x : PV.setFromMatrixPosition(g.matrixWorld).x, z = top ? g.position.z : PV.z;
      const dx = x - (persp ? cp.x : px), dz = z - (persp ? cp.z : pz), dist = Math.hypot(dx, dz);
      if (dist > 170 || (persp && dist > 16 && dx * camD.x + dz * camD.z < -4)) return;
      const s = p.stand || (p.stand = standLook(p)), d = s.d, sc = s.scale * g.scale.x;
      s.woman = !!s.woman;
      // ההליכה לפי הדרך שנעשתה בפועל
      const mv = Math.hypot(x - s.px, z - s.pz);
      s.px = x;
      s.pz = z;
      const sit = p.riding || (p.legL.rotation.x < -1.2 && p.legR.rotation.x < -1.2) ? 1 : 0;
      if (dt > 0) {
        const v = mv > 2 ? 0 : mv / dt / Math.max(0.4, g.scale.x), A = sit ? 0 : G.clamp(0.35 + v * 0.5, 0, 1.3) * G.clamp(v * 3, 0, 1);
        s.amp += (A - s.amp) * (1 - Math.exp(-8 * dt));
        if (mv < 2 && s.amp > 0.05) s.ph = (s.ph + mv / (1.2 * Math.max(s.amp, 0.3) * sc)) % 1;
      }
      d[7] = s.ph;
      d[11] = s.amp;
      d[15] = sit;
      d[20] = p.talking ? 1 : 0;
      d[21] = p.look && p.look.phone && p.armR.rotation.x < -2 ? 1 : 0;
      const al = -p.armL.rotation.x, ar = -p.armR.rotation.x, arm = !d[21] && (Math.abs(al) > 0.75 || Math.abs(ar) > 0.75) && !(sit && !p.riding);
      d[24] = al;
      d[25] = ar;
      d[26] = 0.08 + Math.abs(p.armL.rotation.z);
      d[27] = arm ? 1 : 0;
      if (g.matrixAutoUpdate) g.updateMatrix();
      const k = write(s, d, x, z, 0, sc, dist, NEAR);
      if (k < 0) return;
      // מטריצה מלאה: גם נטייה על הקטנוע, קפיצה בריקוד וילדים קטנים
      const a = LASTM, e = top ? g.matrix.elements : g.matrixWorld.elements;
      for (let i = 0; i < 12; i++) a[k + i] = e[i] * s.scale;
      a[k + 12] = e[12];
      a[k + 13] = e[13] - (p.riding ? 0 : p.bob || 0) + (sit && !p.riding ? 0.44 : 0) + 0.03;
      a[k + 14] = e[14];
    }
    function blob(x, z, w) {
      if (!w || ui >= CAP) return;
      const b = blobs.instanceMatrix.array, j = ui++ * 16;
      b.fill(0, j, j + 16);
      b[j] = b[j + 10] = w;
      b[j + 5] = b[j + 15] = 1;
      b[j + 12] = x;
      b[j + 13] = 0.055;
      b[j + 14] = z;
    }

    function update(dt, c) {
      // c: cam, x, z, driving, hour, rain
      frameN++;
      clock += dt;
      uTime.value = clock;
      if (G.STREET) uSunW.value.copy(G.STREET.U.uSunV.value);
      ctx.cam = c.cam;
      const px = c.x, pz = c.z;
      honk -= dt;
      if (dt > 0) {
        const jump = Math.hypot(px - lastX, pz - lastZ) > 60;
        lastX = px;
        lastZ = pz;
        if (Math.hypot(px - nx0, pz - nz0) > 40) survey(px, pz);
        const want = population(c.hour, c.rain) * MAXP * crowdScale;
        active = 0;
        let close = 0;
        for (const p of ppl)
          if (p.on) {
            active++;
            if (Math.abs(p.x - px) < 55 && Math.abs(p.z - pz) < 55) close++;
          }
        // הרחוב שלידנו ריק? מי שרחוק ולא נראה עובר לכאן (מחוץ לשדה הראייה)
        const thin = close < want * 0.32;
        if (first || jump) {
          // טעינה או קפיצה למקום אחר: מאכלסים הכול בבת אחת
          first = false;
          for (const u of units) { u.st = 'off'; u.bench = null; for (const p of u.m) p.on = false; }
          active = 0;
          const ok = (x, z) => { const d = Math.hypot(x - px, z - pz); return d > 7 && d < 115; };
          for (const u of units) for (let k = 0; k < 25 && active < want; k++) if (spawn(u, ok)) { active += u.m.length; break; }
        } else {
          // אין מקום מתאים כרגע? מחכים כמה תמונות לפני שמנסים שוב
          let budget = frameN > idle ? 2 : 0, tried = 0, ok1 = 0;
          for (const u of units) {
            if (u.st !== 'off') {
              const p = u.m[0], d = Math.hypot(p.x - px, p.z - pz);
              const far = d > OUT || (active > want + 2 && d > 25) || (thin && d > 80 && frameN > idle && !seen(p.x, p.z)) || (c.driving && c.speed > 4 && d > 55 && (p.x - px) * c.fx + (p.z - pz) * c.fz < -30);
              if (!far || (d < OUT + 25 && seen(p.x, p.z))) continue;
              u.st = 'off';
              u.bench = null;
              for (const m of u.m) m.on = false;
              active -= u.m.length;
            }
            if (active < want && budget > 0) {
              budget--;
              tried++;
              // לא מופיעים מול העיניים: מחוץ לשדה הראייה, או רחוק מאוד
              const ok = (x, z) => { const d = Math.hypot(x - px, z - pz); return d < (thin ? 80 : 135) && d > 28 && (d > 118 || !seen(x, z)); };
              for (let k = 0; k < 6; k++) if (spawn(u, ok)) { active += u.m.length; ok1++; break; }
            }
          }
          if (tried && !ok1) idle = frameN + 8;
        }
        // רכבים כעיגולים, ודמויות קרובות — פעם אחת לכל הקהל
        const veh = [];
        for (const v of vehicles) {
          if (Math.abs(v.x - px) > OUT || Math.abs(v.z - pz) > OUT) continue;
          const s = Math.sin(v.h), k = Math.cos(v.h), g = v.v < 0 ? -1 : 1;
          for (const o of (v.P && v.P.offs) || [0]) veh.push({ x: v.x + s * o, z: v.z + k * o, r: (v.P && v.P.r) || 1, v: Math.max(Math.abs(v.v || 0), honk > 0 && Math.abs(v.x - px) + Math.abs(v.z - pz) < 0.5 ? 8 : 0), fx: s * g, fz: k * g });
        }
        nearN.length = 0;
        for (const n of npcs) if (!n.hidden && Math.abs(n.x - px) < 60 && Math.abs(n.z - pz) < 60) nearN.push(n);
        for (const a of extras) if (a.on && a.solid) nearN.push(a);
        env.veh = veh;
        env.driving = c.driving;
        for (const u of units) if (u.st !== 'off') step(u, dt, env);
        // הליכה: השלב מתקדם לפי המרחק שנעשה בפועל — כף הרגל לא מחליקה
        for (const p of ppl) {
          if (!p.on) continue;
          const A = G.clamp(0.4 + p.v * 0.48, 0, 1.35) * G.clamp((p.v - 0.05) * 4, 0, 1) * (p.d[3] & B.SKIRT && p.woman ? 0.86 : 1);
          p.amp += (A - p.amp) * (1 - Math.exp(-9 * dt));
          if (p.v > 0.02) p.ph = (p.ph + (p.v * dt) / (1.2 * Math.max(p.amp, 0.3) * p.scale)) % 1;
          p.sit += ((p.u.st === 'sit' ? 1 : 0) - p.sit) * (1 - Math.exp(-4 * dt));
          const d = p.d, umb = c.rain > 0.25 && p.umb && p.sit < 0.5 && !p.phone;
          p.open = umb;
          d[7] = p.ph;
          d[11] = p.amp;
          d[15] = p.sit;
          d[21] = umb ? 2 : p.phone || p.text ? 1 : 0;
          d[3] = p.phone || p.text ? d[3] | B.PHONE : d[3] & ~B.PHONE;
          const e = 1 - Math.exp(-3 * dt);
          // צפירה קרובה: מסובבים את הראש אל הרכב
          if (honk > -0.8 && Math.abs(p.x - px) < 18 && Math.abs(p.z - pz) < 18) d[22] += (G.clamp(G.wrapAngle(Math.atan2(px - p.x, pz - p.z) - p.h), -1.2, 1.2) - d[22]) * Math.min(1, 7 * dt);
          else {
            // השליח מתקרב: מרימים אליו מבט לרגע, חלק גם מנופפים או מהנהנים. טנק שעובר עם מוזיקה מושך עוד מבטים
            const dx = px - p.x, dz = pz - p.z, dd = Math.hypot(dx, dz), an = G.wrapAngle(Math.atan2(dx, dz) - p.h);
            p.attCd -= dt;
            if (p.att > 0) p.att -= dt;
            else if (p.attCd < 0 && dd < (c.driving ? 13 : 5.5) && Math.abs(an) < 1.35) {
              const go = rnd() < (c.driving ? 0.45 : 0.8);
              p.att = go ? 1.1 + rnd() * 1.8 : 0;
              p.attCd = 9 + rnd() * 16;
              if (go && !p.woman && !p.phone && !p.text && !p.prop && !umb && !(d[3] & B.BAG) && Math.abs(an) < 1 && rnd() < (p.kid ? 0.6 : 0.24)) p.wave = 1.7;
            }
            const see = p.att > 0 && Math.abs(an) < 1.5;
            d[22] += ((see ? G.clamp(an, -1.15, 1.15) : p.yaw) - d[22]) * (see ? 1 - Math.exp(-6 * dt) : e);
          }
          p.wave = Math.max(0, (p.wave || 0) - dt);
          if (!p.prop) {
            d[24] = 0.05;
            d[25] = 2.35 + Math.sin(clock * 11) * 0.16;
            d[26] = 0.16;
            d[27] += ((p.wave > 0.15 ? 1 : 0) - d[27]) * Math.min(1, dt * 7);
            if (d[27] < 0.01) d[27] = 0;
          }
          d[23] += ((p.text && p.att <= 0 ? -0.42 : p.listen ? Math.max(0, Math.sin(clock * 0.9 + d[19] * 20)) * Math.sin(clock * 6.5) * 0.09 : 0) - d[23]) * (p.listen ? Math.min(1, dt * 14) : e);
        }
      }
      C0 = c;
    }
    // נקרא בסוף התמונה, אחרי שכל הדמויות זזו
    let C0 = null;
    function draw(dt, classic) {
      const c = C0;
      if (!c) return;
      const px = c.x, pz = c.z;
      // ---------- ציור ----------
      cnt[0] = cnt[1] = cnt[2] = cnt[3] = ui = 0;
      let nu = 0;
      const cp = c.cam.position, persp = c.cam.isPerspectiveCamera;
      c.cam.getWorldDirection(camD);
      const one = (o, d, x, z, h, sc) => {
        const dx = x - (persp ? cp.x : px), dz = z - (persp ? cp.z : pz), dist = Math.hypot(dx, dz);
        if (dist > 170 || (persp && dist > 16 && dx * camD.x + dz * camD.z < -4)) return false;
        write(o, d, x, z, h, sc, dist, NEAR);
        return true;
      };
      for (const p of ppl) {
        if (!p.on) continue;
        // מקרוב: הדמות המציאותית (js/people.js), כאן רק הצל הרך
        if (p.act && p.act.ok && p.act.g.visible) blob(p.x, p.z, 0.95);
        else if (!one(p, p.d, p.x, p.z, p.h, p.scale)) continue;
        if (p.open && nu < UMB) {
          // יד ימין אוחזת במוט, לפני הכתף
          const s = Math.sin(p.h), k = Math.cos(p.h), a = umbs.instanceMatrix.array, j = nu++ * 16, lx = (p.woman ? -0.13 : -0.15) * p.scale, lz = 0.27 * p.scale;
          a.fill(0, j, j + 16);
          a[j] = k; a[j + 2] = -s; a[j + 5] = 1; a[j + 8] = s; a[j + 10] = k; a[j + 15] = 1;
          a[j + 12] = p.x + k * lx + s * lz;
          a[j + 13] = 1.36 * p.scale;
          a[j + 14] = p.z - s * lx + k * lz;
        }
      }
      for (const p of extras) {
        if (!p.on) continue;
        if (p.act && p.act.ok && p.act.g.visible) { blob(p.x, p.z, 0.95); continue; }
        const dx = p.x - (persp ? cp.x : px), dz = p.z - (persp ? cp.z : pz), dist = Math.hypot(dx, dz);
        if (dist > 150 || (persp && dist > 16 && dx * camD.x + dz * camD.z < -4)) continue;
        const u0 = ui, k = write(p, p.d, p.x, p.z, p.h, p.scale, dist, NEAR);
        if (k < 0) continue;
        if (p.y > 1) ui = u0; // על מרפסת אין צל על הקרקע
        const a = LASTM;
        a[k + 13] = 0.03 + p.y;
        if (p.roll) {
          // נטייה בפנייה יחד עם האופניים, סביב נקודת המגע בכביש
          const c1 = Math.cos(p.h), s1 = Math.sin(p.h), cr = Math.cos(p.roll) * p.scale, sr = Math.sin(p.roll) * p.scale;
          a[k] = cr * c1; a[k + 1] = sr; a[k + 2] = -cr * s1;
          a[k + 4] = -sr * c1; a[k + 5] = cr; a[k + 6] = sr * s1;
          a[k + 12] -= Math.sin(p.roll) * p.y * c1;
          a[k + 14] += Math.sin(p.roll) * p.y * s1;
        }
      }
      for (const p of G.persons) person(p, dt, classic, cp, persp, px, pz);
      IM.forEach((im, i) => {
        im.count = cnt[i];
        im.visible = cnt[i] > 0;
        im.instanceMatrix.needsUpdate = im.userData.data.needsUpdate = true;
      });
      blobs.count = ui;
      blobs.instanceMatrix.needsUpdate = true;
      umbs.count = nu;
      umbs.visible = nu > 0;
      if (nu) umbs.instanceMatrix.needsUpdate = true;
    }
    return {
      update, draw, ppl, units, extras, env, inBuilding,
      // דמות נוספת: נראית כמו שאר הקהל, אבל מי שיצר אותה קובע איפה היא ומה היא עושה
      extra(o) {
        const p = Object.assign({ d: new Float32Array(DN), on: false, x: 0, y: 0, z: 0, h: 0, roll: 0, scale: 1, woman: false, solid: false }, o);
        extras.push(p);
        return p;
      },
      dress(p, kind) {
        const kd = kind || adult(), l = makeLook(rnd, kd, p.d);
        if (p.act) p.act = null;
        if (G.castLook) G.castLook(p, kd, rnd);
        p.woman = l.woman;
        p.scale = l.scale;
        p.d.fill(0, 20, 28);
        p.d[7] = rnd();
        p.d[11] = p.d[15] = 0;
        return p;
      },
      // ישיבה (באוטובוס): בלי תיקים על הגב, ואם צריך — טלפון ביד
      sit(p, phone) {
        p.d[15] = 1;
        p.d[3] &= ~(B.PACK | B.BAG | B.HANDBAG | B.TZITZIT);
        p.d[21] = phone ? 1 : 0;
        if (phone) p.d[3] |= B.PHONE;
      },
      seen: (x, z, h) => !!ctx.cam && seen(x, z, h),
      honk() { honk = 0.6; },
      get honking() { return honk > -0.8; },
      // מי שירד מהאוטובוס: מצטרף להולכי הרגל מהנקודה הזאת
      join(x, z) {
        const u = units.find((o) => o.m.length === 1 && (o.st === 'off' || (Math.hypot(o.m[0].x - x, o.m[0].z - z) > 60 && !seen(o.m[0].x, o.m[0].z))));
        let best = null, bd = 14;
        for (const c of near) {
          const d = Math.hypot(c.x - x, c.z - z);
          if (d < bd && !flagAt(c.q, c.s) && c.s >= ends(c.q).a && c.s <= c.q.b) { bd = d; best = c; }
        }
        if (!u || !best) return false;
        const p = u.m[0], g = at(best.q, best.s);
        dress(p, adult());
        p.q = best.q;
        p.s = best.s;
        p.dir = rnd() < 0.5 ? 1 : -1;
        p.lane = 0.5;
        p.x = x;
        p.z = z;
        p.h = Math.atan2(g[0] - x, g[1] - z);
        p.sit = 0;
        p.sp = 1.25;
        p.on = true;
        u.st = 'walk';
        u.bench = null;
        u.talk = false;
        return true;
      },
      setScale(k) { crowdScale = k; },
      get active() { return active; },
      stats: () => ({ tris: IM.map((m) => m.userData.tris), counts: IM.map((m) => m.count) }),
      // למכוניות: מי שחוצה עכשיו את הכביש נחשב מכשול — הן עוצרות לפניו
      withCrossing(list) {
        out.length = 0;
        for (const v of list) out.push(v);
        let n = 0;
        for (const p of ppl) {
          if (!p.on || !p.road || p.u.st !== 'walk') continue;
          const o = peds[n] || (peds[n] = { id: 'ped', type: 'ped', x: 0, z: 0, h: 0, v: 0, P: { len: 0.8, r: 0.4, offs: [0] } });
          n++;
          o.x = p.x;
          o.z = p.z;
          out.push(o);
        }
        return out;
      },
    };
  };
})();
