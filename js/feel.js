// תחושת נסיעה: משקל וקפיצים. מראה בלבד — מיקום הרכב, ההתנגשויות והמשימות לא מושפעים.
// לכל רכב שלושה קפיצים (גובה, אף למעלה/למטה, גלגול) שמגיבים להאצה, לבלימה, לפנייה ולכביש.
(function () {
  'use strict';
  const G = window.G;
  // w = קשיחות, z = ריסון, k = כמה האף יורד בבלימה, r = גלגול בפנייה, b = כמה מרגישים את הכביש, L = חצי מרחק בין הסרנים
  const TUNE = {
    tank: { w: 7.5, z: 0.32, k: 0.0027, r: 0.075, b: 1.5, L: 1.85 },
    breslev: { w: 7.5, z: 0.34, k: 0.0028, r: 0.07, b: 1.4, L: 1.7 },
    bus: { w: 6, z: 0.36, k: 0.0022, r: 0.05, b: 1.2, L: 3.1 },
    car: { w: 11, z: 0.42, k: 0.0026, r: 0.04, b: 0.8, L: 1.3 },
    taxi: { w: 10, z: 0.4, k: 0.0028, r: 0.045, b: 0.9, L: 1.35 },
    scooter: { w: 14, z: 0.4, k: 0.0014, r: 0, b: 0.6, L: 0.55 },
    bike: { w: 20, z: 0.6, k: 0.0007, r: 0, b: 0.4, L: 0.5 },
  };
  const fr = (v) => v - Math.floor(v), hs = (i, j) => fr(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
  function noise(x, z) {
    const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    return (hs(i, j) * (1 - u) + hs(i + 1, j) * u) * (1 - v) + (hs(i, j + 1) * (1 - u) + hs(i + 1, j + 1) * u) * v - 0.5;
  }
  // גובה פני הדרך (במטרים, סביב אפס): גלים ארוכים, חספוס קצר, ומדי פעם מכסה ביוב או טלאי
  function road(x, z, rough) {
    const p = hs(Math.floor(x / 2.6) + 91, Math.floor(z / 2.6) - 17);
    return noise(x * 0.22, z * 0.22) * 0.05 + noise(x * 1.3, z * 1.3) * 0.016 * rough - (p > 0.94 ? 0.022 : 0);
  }
  const fresh = () => ({ y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, pv: 0, a: 0, off: [0, 0], shake: 0 });
  G.FEEL = {
    get: (v) => v.feel || (v.feel = fresh()),
    // דחיפה חד־פעמית: עלייה לרכב, ירידה, פגיעה
    kick(v, y, p, r) {
      const s = this.get(v);
      s.vy += y || 0;
      s.vp += p || 0;
      s.vr += r || 0;
    },
    step(v, dt, W, live) {
      const s = v.feel;
      if (!s && !live) return;
      const q = this.get(v), t = TUNE[v.type] || TUNE.car;
      if (!live && Math.abs(q.vy) + Math.abs(q.vp) + Math.abs(q.vr) + Math.abs(q.y) + Math.abs(q.p) + Math.abs(q.r) < 1e-3) {
        q.y = q.p = q.r = q.vy = q.vp = q.vr = q.a = 0;
        q.pv = v.v;
        return;
      }
      if (dt <= 0) return;
      const acc = G.clamp((v.v - q.pv) / dt, -32, 18);
      q.pv = v.v;
      q.a += (acc - q.a) * (1 - Math.exp(-12 * dt));
      const spd = Math.abs(v.v), fast = G.clamp(spd / 12, 0, 1), fx = Math.sin(v.h), fz = Math.cos(v.h);
      let hf = 0, hb = 0;
      if (spd > 0.2) {
        for (let i = 0; i < 2; i++) {
          const o = i ? -t.L : t.L, x = v.x + fx * o, z = v.z + fz * o;
          let out = 0;
          if (W && W.nearestRoad) {
            const n = W.nearestRoad(x, z, 16);
            out = !n || n.d > n.seg.w / 2 + 0.1 ? 1 : 0;
          }
          // אבן שפה: הסרן הזה קופץ, קודם הקדמי ואז האחורי
          if (out !== q.off[i]) {
            const j = 0.35 + 0.75 * fast;
            q.off[i] = out;
            q.vy += (out ? j : -j * 0.6) * 0.45 * t.b;
            q.vp += (i ? 1 : -1) * (out ? j : -j * 0.6) * 0.32 * Math.sqrt(t.b);
          }
          const h = road(x, z, out ? 3.2 : 1) * t.b * fast;
          if (i) hb = h;
          else hf = h;
        }
      }
      const n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n, w2 = t.w * t.w, c = 2 * t.z * t.w;
      const ty = (hf + hb) / 2, tp = G.clamp(-q.a * t.k, -0.06, 0.08) - (hf - hb) / (2 * t.L) * 0.8, tr = (v.turn || 0) * t.r * (0.35 + 0.65 * G.clamp(spd / 18, 0, 1));
      for (let i = 0; i < n; i++) {
        q.vy += (w2 * 2.2 * (ty - q.y) - c * 1.4 * q.vy) * d;
        q.y += q.vy * d;
        q.vp += (w2 * (tp - q.p) - c * q.vp) * d;
        q.p += q.vp * d;
        q.vr += (w2 * (tr - q.r) - c * q.vr) * d;
        q.r += q.vr * d;
      }
      q.y = G.clamp(q.y, -0.09, 0.14);
      q.p = G.clamp(q.p, -0.11, 0.13);
      q.r = G.clamp(q.r, -0.12, 0.12);
    },
  };
})();
