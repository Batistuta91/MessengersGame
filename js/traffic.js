// תנועת רכבים: מכוניות ואוטובוסים שנוסעים ברשת הרחובות האמיתית, בצד ימין,
// מכבדים רחובות חד-סטריים, עוצרים לפני הולכי רגל ורכבים, ופונים בצמתים
(function () {
  'use strict';
  const G = window.G, T = THREE;

  G.makeTraffic = function (api) {
    const { scene, W, A, player } = api;
    // עוצמת הלילה (0..1) לפנסי הרכבים: מצטרפים ל־W.setNight הקיים
    let night = 0;
    if (W.setNight) {
      const prevNight = W.setNight;
      W.setNight = function (n) {
        prevNight.call(W, n);
        night = n;
      };
    }
    if (!W.roadList) return null;
    const rnd = G.rng(9090);

    // ---------- גרף כבישים ----------
    const nodes = new Map(), N = [];
    const key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2);
    const node = (x, z) => {
      const k = key(x, z);
      let n = nodes.get(k);
      if (!n) {
        n = { x, z, out: [] };
        nodes.set(k, n);
        N.push(n);
      }
      return n;
    };
    // כיכר תנועה: כביש סגור ועגול. במפה היא לא מסומנת חד־סטרית, אז קובעים כאן — נוסעים כשהמרכז משמאל
    function ringDir(r) {
      const P = r.pts, n = P.length - 1;
      if (n < 6 || Math.hypot(P[0][0] - P[n][0], P[0][1] - P[n][1]) > 0.5) return 0;
      let cx = 0, cz = 0, A = 0;
      for (let i = 0; i < n; i++) {
        cx += P[i][0] / n;
        cz += P[i][1] / n;
        A += P[i][0] * P[i + 1][1] - P[i + 1][0] * P[i][1];
      }
      const D = P.map((q) => Math.hypot(q[0] - cx, q[1] - cz)), lo = Math.min(...D), hi = Math.max(...D);
      return hi < 50 && lo > hi * 0.55 ? (A < 0 ? 1 : -1) : 0;
    }
    const drivable = W.roadList.filter((r) => !(r.cls === 'path' || r.t === 'service' || r.t === 'living_street' || r.t === 'track'));
    const uses = new Map();
    for (const r of drivable) for (const q of r.pts) uses.set(key(q[0], q[1]), (uses.get(key(q[0], q[1])) || 0) + 1);
    // במפה יש עקומות של עשרות קטעים באורך 2 מ׳. זכות קדימה ורמזור נבדקים לפי הקטע שלפני הצומת,
    // וקטע כזה קצר מכדי לבלום בו — לכן מאחדים נקודות ביניים כל עוד הקו זז פחות מ־35 ס״מ (צמתים נשמרים)
    function simplify(P) {
      const keep = P.map((q, i) => i === 0 || i === P.length - 1 || uses.get(key(q[0], q[1])) > 1);
      const cut = (a, b) => {
        const dx = P[b][0] - P[a][0], dz = P[b][1] - P[a][1], L = Math.hypot(dx, dz);
        let m = -1, md = 0.35;
        for (let i = a + 1; i < b; i++) {
          const ex = P[i][0] - P[a][0], ez = P[i][1] - P[a][1], d = L < 0.1 ? Math.hypot(ex, ez) : Math.abs(ex * dz - ez * dx) / L;
          if (d > md) (md = d), (m = i);
        }
        if (m < 0) return;
        keep[m] = true;
        cut(a, m);
        cut(m, b);
      };
      let last = 0;
      for (let i = 1; i < P.length; i++) if (keep[i]) cut(last, (last = i));
      return keep.map((k, i) => (k ? i : -1)).filter((i) => i >= 0);
    }
    for (const r of drivable) {
      const speed = r.cls === 'major' ? 13 : 9, rg = ringDir(r), I = simplify(r.pts);
      for (let k = 0; k < I.length - 1; k++) {
        const a = node(r.pts[I[k]][0], r.pts[I[k]][1]), b = node(r.pts[I[k + 1]][0], r.pts[I[k + 1]][1]);
        if (a === b) continue;
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (rg >= 0) a.out.push({ from: a, to: b, len, w: r.w, speed: rg ? 7 : speed, ring: !!rg, sp: r.split ? r.lanes : 0 });
        if (rg ? rg < 0 : !r.oneway) b.out.push({ from: b, to: a, len, w: r.w, speed: rg ? 7 : speed, ring: !!rg });
      }
    }
    // כיכר שמורכבת במפה מכמה קשתות נפרדות (ולא מכביש סגור אחד): מוצאים אותה כפאה עגולה קטנה בגרף
    {
      const adj = new Map(N.map((n) => [n, new Set()])), seen = new Set(), id = new Map(N.map((n, i) => [n, i]));
      for (const n of N) for (const e of n.out) adj.get(n).add(e.to), adj.get(e.to).add(n);
      const ang = (a, b) => Math.atan2(b.z - a.z, b.x - a.x);
      for (const s0 of N) for (const s1 of adj.get(s0)) {
        const F = [];
        let a = s0, b = s1, L = 0;
        while (F.length < 40 && L < 190 && !seen.has(id.get(a) * 1e6 + id.get(b))) {
          seen.add(id.get(a) * 1e6 + id.get(b));
          F.push(a);
          L += Math.hypot(b.x - a.x, b.z - a.z);
          let nx = a, best = 9;
          for (const c of adj.get(b)) if (c !== a) {
            const d = (ang(b, c) - ang(b, a) + Math.PI * 4) % (Math.PI * 2);
            if (d < best) (best = d), (nx = c);
          }
          a = b;
          b = nx;
        }
        if (a !== s0 || b !== s1 || F.length < 6) continue;
        // עיגול: גם הפינות וגם אמצעי הצלעות באותו מרחק מהמרכז (גוש בניינים מרובע נופל כאן)
        const P = F.flatMap((q, i) => { const r = F[(i + 1) % F.length]; return [[q.x, q.z], [(q.x + r.x) / 2, (q.z + r.z) / 2]]; });
        const cx = P.reduce((t, q) => t + q[0], 0) / P.length, cz = P.reduce((t, q) => t + q[1], 0) / P.length;
        const D = P.map((q) => Math.hypot(q[0] - cx, q[1] - cz)), hi = Math.max(...D);
        if (hi > 32 || Math.min(...D) < hi * 0.72) continue;
        const A = F.reduce((t, q, i) => { const r = F[(i + 1) % F.length]; return t + q.x * r.z - r.x * q.z; }, 0);
        const R = A < 0 ? F : F.slice().reverse();
        R.forEach((q, i) => {
          const r = R[(i + 1) % R.length], back = r.out.find((o) => o.to === q), e = q.out.find((o) => o.to === r) || (back && !back.ring && Object.assign({}, back, { from: q, to: r }));
          if (!e || e.ring) return;
          q.out = q.out.filter((o) => o.to !== r);
          r.out = r.out.filter((o) => o.to !== q);
          q.out.push(Object.assign(e, { ring: true, speed: 7 }));
        });
      }
    }
    const edges = [];
    for (const n of N) for (const e of n.out) edges.push(e);
    if (!edges.length) return null;

    // ---------- רמזורים ומעברי חצייה בצמתים ראשיים ----------
    for (const e of edges) (e.to.inc || (e.to.inc = [])).push(e);
    const axisOf = (e) => (Math.abs(e.to.z - e.from.z) >= Math.abs(e.to.x - e.from.x) ? 0 : 1);
    const signals = [];
    const lampOff = { r: 0x3a1010, y: 0x3a3010, g: 0x103a14 }, lampOn = { r: 0xff3030, y: 0xffc020, g: 0x30ff60 };
    const zebraTex = G.canvasTex(16, 32, (g) => {
      g.clearRect(0, 0, 16, 32);
      g.fillStyle = '#eeeae0';
      for (let y = 2; y < 32; y += 8) g.fillRect(1, y, 14, 4);
    });
    const zPos = [], zUv = [];
    for (const n of N) {
      const inc = n.inc || [];
      const roadsHere = new Set(inc.map((e) => e.from)).size + new Set(n.out.map((e) => e.to)).size;
      if (roadsHere < 3 || !inc.some((e) => e.speed > 9)) continue;
      // בכיכר אין רמזור: רכב שעצר באדום בתוך הטבעת חסם את כל הכניסות אליה
      if (inc.concat(n.out).some((e) => e.ring)) continue;
      if (signals.some((s) => Math.hypot(s.n.x - n.x, s.n.z - n.z) < 30)) continue;
      const axes = new Set(inc.map(axisOf));
      if (axes.size < 2) continue;
      if (W.cityId === 'hod' && inc.some((e) => e.sp) && ![-460, -90, 546, 720, 881, 1240, 1796, 1900, 2134, 2446].some((z) => Math.abs(n.z - z) < 14)) continue; // בדרך רמתיים: רק הרמזורים שבמפה
      const offset = rnd() * 16;
      // רחוב צדדי שנכנס לכביש ראשי: רמזור רק אחד ל־120 מטר, אחרת עומדים באדום בכל בלוק
      if (new Set(inc.filter((e) => e.speed > 9).map(axisOf)).size < 2 && signals.some((s) => Math.hypot(s.n.x - n.x, s.n.z - n.z) < 120)) continue;
      // הציר הראשי בצומת (דרך רמתיים, או הכביש המהיר והרחב יותר): מקבל ירוק ארוך יותר. ‎-1‎ = שני הכבישים שווים
      const wt = [0, 1].map((a) => Math.max(0, ...inc.filter((e) => axisOf(e) === a).map((e) => (e.sp ? 100 : 0) + e.speed * 2 + e.w))), main = Math.abs(wt[0] - wt[1]) < 2 ? -1 : wt[0] > wt[1] ? 0 : 1;
      const sig = { n, offset, main, heads: [], grp: new T.Group(), need: [0, 0], came: [0, 0] };
      scene.add(sig.grp);
      n.signal = sig;
      signals.push(sig);
      // עמוד בפינה, עם ראש לכל ציר
      const e0 = inc.find((e) => e.speed > 9) || inc[0];
      const dx = (e0.to.x - e0.from.x) / e0.len, dz = (e0.to.z - e0.from.z) / e0.len;
      const px = n.x - dz * (e0.w / 2 + 1.0) - dx * (e0.w / 2 + 1.5), pz = n.z + dx * (e0.w / 2 + 1.0) - dz * (e0.w / 2 + 1.5);
      sig.px = px;
      sig.pz = pz;
      const pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 4.2, 6), new T.MeshLambertMaterial({ color: 0x3a3f46 }));
      pole.position.set(px, 2.1, pz);
      pole.castShadow = true;
      sig.grp.add(pole);
      W.addCircle(px, pz, 0.25);
      for (const ax of [0, 1]) {
        const head = new T.Group();
        head.position.set(px, 3.4, pz);
        head.rotation.y = ax === 0 ? 0 : Math.PI / 2;
        const housing = new T.Mesh(new T.BoxGeometry(0.34, 1.0, 0.24), new T.MeshLambertMaterial({ color: 0x1e2226 }));
        head.add(housing);
        const L = {};
        ['r', 'y', 'g'].forEach((k, i) => {
          const mat = new T.MeshBasicMaterial({ color: lampOff[k] });
          for (const side of [1, -1]) {
            const m = new T.Mesh(new T.BoxGeometry(0.18, 0.18, 0.04), mat);
            m.position.set(0, 0.3 - i * 0.3, side * 0.13);
            head.add(m);
          }
          L[k] = mat;
        });
        sig.grp.add(head);
        sig.heads[ax] = L;
      }
      // מעברי חצייה על כל כביש שנכנס לצומת
      for (const e of inc) {
        const ux = (e.to.x - e.from.x) / e.len, uz = (e.to.z - e.from.z) / e.len;
        if (e.len < 9 || e.sp) continue;
        const cx = n.x - ux * 6, cz = n.z - uz * 6, hw = e.w / 2 + 0.3, hl = 1.3;
        const vx = -uz, vz = ux;
        const P = [[cx - ux * hl - vx * hw, cz - uz * hl - vz * hw], [cx + ux * hl - vx * hw, cz + uz * hl - vz * hw], [cx + ux * hl + vx * hw, cz + uz * hl + vz * hw], [cx - ux * hl + vx * hw, cz - uz * hl + vz * hw]];
        const U = [[0, 0], [1, 0], [1, (hw * 2) / 3], [0, (hw * 2) / 3]];
        for (const k of [0, 2, 1, 0, 3, 2]) {
          zPos.push(P[k][0], 0.05, P[k][1]);
          zUv.push(U[k][0], U[k][1]);
        }
      }
    }
    if (zPos.length) {
      const zg = new T.BufferGeometry();
      zg.setAttribute('position', new T.Float32BufferAttribute(zPos, 3));
      zg.setAttribute('uv', new T.Float32BufferAttribute(zUv, 2));
      zg.computeVertexNormals();
      const zm = new T.Mesh(zg, new T.MeshLambertMaterial({ map: zebraTex, alphaTest: 0.5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, depthWrite: false }));
      zm.renderOrder = 5;
      zm.receiveShadow = true;
      scene.add(zm);
    }
    // מחזור: ציר 0 ירוק 7 שנ׳, צהוב 1.5, ציר 1 ירוק 7, צהוב 1.5
    let sigClock = 0;
    const PERIOD = 21;
    const stateOf = (sig, ax) => {
      const t = (sigClock + sig.offset) % PERIOD, half = PERIOD / 2;
      const local = ax === 0 ? t : (t + half) % PERIOD;
      return local < 9 ? 'g' : local < 10.5 ? 'y' : 'r';
    };
    let sigVisT = 0;
    // רמזור חכם: מי שמגיע לציר הירוק (came) ומי שמחכה באדום (need). אין אף אחד בירוק ויש מי שמחכה — עוברים לצהוב
    function smart(s, dt) {
      for (const ax of [0, 1]) {
        s.need[ax] = Math.max(0, s.need[ax] - dt);
        s.came[ax] = Math.max(0, s.came[ax] - dt);
      }
      for (const ax of [0, 1]) {
        const t = (sigClock + s.offset + (ax ? PERIOD / 2 : 0)) % PERIOD;
        if (t > 3 && t < 9 && !s.came[ax] && s.need[1 - ax]) s.offset += 9 - t;
        // רחוב צדדי: מספיקות 5 שניות אם בכביש הראשי מחכים. בראשי: הירוק נמשך עוד 8 שניות כל עוד מגיעים אליו רכבים
        else if (ax === 1 - s.main && s.main >= 0 && t > 5 && t < 9 && s.need[s.main]) s.offset += 9 - t;
        else if (ax === s.main && t > 8.5 && t < 9 && s.came[ax]) { if (s.ext > 0) { s.offset -= dt; s.ext -= dt; } }
        else if (ax === s.main && t < 2) s.ext = 8;
      }
    }
    function updateSignals(dt) {
      sigClock += dt;
      // רמזורים רחוקים מוסתרים (בעיר גדולה יש מאות)
      if ((sigVisT -= dt) <= 0) {
        sigVisT = 0.5;
        for (const s of signals) {
          const on = (s.grp.visible = Math.hypot(s.n.x - player.x, s.n.z - player.z) < 260);
          // רמזור רחוק יוצא מהסצנה לגמרי: מאות רמזורים הם אלפי עצמים שהמנוע עובר עליהם בכל תמונה
          // גם השחקן נחשב מי שמגיע לצומת
          const dx = s.n.x - player.x, dz = s.n.z - player.z;
          if (on && Math.hypot(dx, dz) < 34) { const ax = Math.abs(dz) >= Math.abs(dx) ? 0 : 1, g = stateOf(s, ax) === 'g'; (g ? s.came : s.need)[ax] = 1.2; }
          if (on !== !!s.grp.parent) on ? scene.add(s.grp) : scene.remove(s.grp);
        }
      }
      for (const s of signals) if (s.need[0] || s.need[1]) smart(s, dt);
      for (const s of signals)
        if (s.grp.visible)
        for (const ax of [0, 1]) {
          const st = stateOf(s, ax), L = s.heads[ax];
          for (const k of ['r', 'y', 'g']) L[k].color.setHex(k === st ? lampOn[k] : lampOff[k]);
        }
    }

    // צומת אמיתי: שלושה כיוונים ומעלה
    for (const n of N) {
      n.deg = new Set((n.inc || []).map((e) => e.from).concat(n.out.map((e) => e.to))).size;
    }

    // ---------- מודלים (מופעים) ----------
    const carGeo = G.mergeParts([
      { w: 1.8, h: 0.72, d: 3.9, y: 0.68, c: '#ffffff' },
      { w: 1.64, h: 0.46, d: 2.04, y: 1.27, z: -0.2, c: '#26303d' },
      { w: 1.62, h: 0.12, d: 1.92, y: 1.55, z: -0.2, c: '#ffffff' },
      { w: 0.36, h: 0.16, d: 0.05, x: -0.6, y: 0.85, z: 1.96, c: '#fff1c4' },
      { w: 0.36, h: 0.16, d: 0.05, x: 0.6, y: 0.85, z: 1.96, c: '#fff1c4' },
      { w: 0.32, h: 0.16, d: 0.05, x: -0.62, y: 0.85, z: -1.96, c: '#d62828' },
      { w: 0.32, h: 0.16, d: 0.05, x: 0.62, y: 0.85, z: -1.96, c: '#d62828' },
      { w: 0.26, h: 0.62, d: 0.62, x: -0.86, y: 0.31, z: 1.25, c: '#151515' },
      { w: 0.26, h: 0.62, d: 0.62, x: 0.86, y: 0.31, z: 1.25, c: '#151515' },
      { w: 0.26, h: 0.62, d: 0.62, x: -0.86, y: 0.31, z: -1.25, c: '#151515' },
      { w: 0.26, h: 0.62, d: 0.62, x: 0.86, y: 0.31, z: -1.25, c: '#151515' },
    ]);
    const busGeo = G.mergeParts([
      { w: 2.5, h: 2.6, d: 11, y: 1.75, c: '#f2f2ee' },
      { w: 2.52, h: 0.9, d: 10.6, y: 2.1, c: '#2a3646' },
      { w: 2.52, h: 0.35, d: 11.02, y: 0.85, c: '#2e9d5f' },
      { w: 2.2, h: 1.0, d: 0.05, y: 2.0, z: 5.51, c: '#2a3646' },
      { w: 1.8, h: 0.35, d: 0.05, y: 2.85, z: 5.52, c: '#ffd23f' },
      { w: 0.3, h: 0.8, d: 0.8, x: -1.15, y: 0.4, z: 3.6, c: '#151515' },
      { w: 0.3, h: 0.8, d: 0.8, x: 1.15, y: 0.4, z: 3.6, c: '#151515' },
      { w: 0.3, h: 0.8, d: 0.8, x: -1.15, y: 0.4, z: -3.6, c: '#151515' },
      { w: 0.3, h: 0.8, d: 0.8, x: 1.15, y: 0.4, z: -3.6, c: '#151515' },
    ]);
    const touchDev = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    // רוכבי אופניים וקורקינטים: נוסעים ברשת הכבישים כמו רכב קטן, צמוד לימין. הציור ב־js/streetlife.js
    const NBIKE = !G.makeStreetLife ? 0 : touchDev ? 4 : 8;
    const NCAR = touchDev ? 25 : 30, NBUS = touchDev ? 3 : 4;
    const COLS = [0xf1f2f2, 0xe9eaea, 0xb9bdc1, 0x8d9297, 0xf4f4f1, 0x5b6066, 0xeceded, 0x24272b, 0xc9ccd0, 0x27405f, 0x9c2f2b, 0xf5f5f5, 0x6f93ae, 0x95a5a6];
    const col = new T.Color();
    const cars = [];
    const IMS = [], SIGS = [];
    // מודלים אמיתיים (data/vehicles.js): כל דגם — InstancedMesh אחד; צבע המופע צובע רק את גוף הרכב
    const useVeh = !!(G.VEH && G.VEH.has('r_bus') && G.CAR_MODELS);
    if (useVeh) {
      const POOL = G.CAR_MODELS.concat(['q_taxi', 'q_taxi', 'r_truck']);
      for (let i = 0; i < NCAR + NBUS; i++) {
        const bus = i >= NCAR, model = bus ? 'r_bus' : POOL[(rnd() * POOL.length) | 0];
        const tint = bus ? 0x2e9d5f : model === 'q_taxi' ? 0xf3f3ef : model === 'r_truck' ? [0xf2f2ee, 0x2c3e50, 0xc0392b][(rnd() * 3) | 0] : COLS[(rnd() * COLS.length) | 0];
        cars.push({ bus, model, tint, e: null, t: 0, v: 0, x: 0, z: 0, h: 0, stuck: 0, ghost: 0, wait: 0, len: G.VEH.info(model).L, info: G.VEH.info(model) });
      }
      const byModel = {};
      let nBus = 0;
      for (const c of cars) {
        // לכל אוטובוס מספר קו משלו
        if (c.bus) c.route = nBus % (G.VEH.routes || 1);
        const key = c.model === 'r_bus' && G.VEH.busGeo ? 'r_bus:' + (nBus++ % G.VEH.routes) : c.model;
        (byModel[key] || (byModel[key] = [])).push(c);
      }
      for (const key in byModel) {
        const list = byModel[key], k = list[0].model;
        // אותה גאומטריה כמו ברכבים החונים, ובנוסף מצב לכל רכב: בלם, איתות, סיבוב גלגלים, היגוי
        let geo = key !== k ? G.VEH.busGeo(+key.slice(6)) : G.VEH.geo(k), sig = null;
        if (G.VEH.trafficMat) {
          const src = geo;
          geo = new T.BufferGeometry();
          for (const n in src.attributes) geo.setAttribute(n, src.attributes[n]);
          if (src.index) geo.setIndex(src.index);
          geo.boundingSphere = src.boundingSphere;
          sig = new T.InstancedBufferAttribute(new Float32Array(list.length * 4), 4);
          sig.setUsage(T.DynamicDrawUsage);
          geo.setAttribute('aSig', sig);
          SIGS.push(sig);
        }
        const im = new T.InstancedMesh(geo, G.VEH.trafficMat ? G.VEH.trafficMat() : G.VEH.instMat(), list.length);
        im.castShadow = true;
        im.frustumCulled = false;
        im.userData.cars = list;
        list.forEach((c, n) => {
          c.im = im;
          c.sg = 0;
          c.idx = n;
          c.sig = sig;
          im.setColorAt(n, col.set(c.tint));
        });
        im.instanceColor.needsUpdate = true;
        scene.add(im);
        IMS.push(im);
      }
    } else {
      const mat = new T.MeshLambertMaterial({ vertexColors: true });
      // לאוטובוסים חומר נפרד וצבע בסיס לבן — חומר משותף בלי צבע מופע יצא שחור לגמרי
      const busMat = new T.MeshLambertMaterial({ vertexColors: true });
      const carIM = new T.InstancedMesh(carGeo, mat, NCAR), busIM = new T.InstancedMesh(busGeo, busMat, NBUS);
      carIM.castShadow = busIM.castShadow = true;
      carIM.frustumCulled = busIM.frustumCulled = false;
      scene.add(carIM, busIM);
      for (let i = 0; i < NCAR + NBUS; i++) {
        const bus = i >= NCAR;
        const c = { bus, idx: bus ? i - NCAR : i, im: bus ? busIM : carIM, e: null, t: 0, v: 0, x: 0, z: 0, h: 0, stuck: 0, ghost: 0, wait: 0, len: bus ? 11 : 3.9 };
        if (!bus) carIM.setColorAt(c.idx, col.set(COLS[(rnd() * COLS.length) | 0]));
        else busIM.setColorAt(c.idx, col.set(0xffffff));
        cars.push(c);
      }
      carIM.instanceColor.needsUpdate = true;
      busIM.instanceColor.needsUpdate = true;
      IMS.push(carIM, busIM);
    }

    for (let i = 0; i < NBIKE; i++) {
      const kick = i % 5 > 2;
      // אותו סדר שדות כמו ברכבים, כדי שהלולאה תישאר מהירה
      const c = { bus: false, model: kick ? 'kick' : 'cycle', tint: 0, e: null, t: 0, v: 0, x: 0, z: 0, h: 0, stuck: 0, ghost: 0, wait: 0, len: 1.75, info: { L: 1.75, W: 0.66, wr: 0.34, wheels: [[0, 0.34, 0.52], [0, 0.34, -0.52]], hl: [0, kick ? 1.0 : 0.86, 0.5], tl: [0, 0.62, -0.7] } };
      c.im = { setMatrixAt() {} };
      c.sg = c.idx = 0;
      c.sig = null;
      cars.push(c);
    }
    cars.forEach((c, i) => {
      const w = c.info && c.info.wheels, rank = i - (cars.length - NBIKE);
      c.bike = rank >= 0;
      c.kick = c.model === 'kick';
      c.rank = rank;
      c.vmax = !c.bike ? 99 : c.kick ? 5.6 + rnd() : 4.6 + rnd() * 1.6;
      c.at = c.did = null;
      c.dwell = c.stay = 0;
      c.id = i;
      // סרן קדמי ומרחק בין הסרנים: החלק הקדמי עוקב אחרי המסלול והאחורי נגרר אחריו
      c.ax = w ? w[0][2] : c.len * 0.3;
      c.wb = w ? c.ax - w[w.length - 1][2] : c.len * 0.6;
      c.hw = c.info ? c.info.W / 2 : c.bus ? 1.25 : 0.9;
      c.cls = c.bike ? 3 : c.bus ? 2 : c.len > 5.5 ? 1 : 0;
      c.turnD = c.bus ? 10 : c.len > 5.5 ? 7.5 : c.bike ? 4.2 : 5.5;
      c.roll = c.steer = c.off = c.brk = c.side = 0;
      c.m = null; // המסלול בצומת הבא (או בצומת שבו הרכב נמצא)
      c.pos = c.back = c.idle = c.got = 0;
      c.no = '';
      c.holds = [];
    });

    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), p3 = new T.Vector3(), s3 = new T.Vector3(1, 1, 1), sc = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    // ---------- מיקום והצבה ----------
    const lane = (e) => (e.sp === 3 ? 0 : G.clamp(e.w / 4, 1.1, 1.8));
    const parks = (e) => W.parkOff && !e.ring && (e.speed < 10 || W.parkWide(e.w)); // רחוב שחונים בו
    for (const e of edges) {
      e.dx = (e.to.x - e.from.x) / e.len;
      e.dz = (e.to.z - e.from.z) / e.len;
      e.L = lane(e);
      // ברחוב שחונים בו: הנתיב צמוד יותר לאמצע, כך שעוברים ליד הרכבים החונים ולא דרכם
      if (parks(e)) e.L = Math.min(e.L, W.parkOff(e.w) - 2.05);
      e.h = Math.atan2(e.dx, e.dz);
    }
    // רוכבים: צמוד לשפת הכביש; ברחוב עם חניה — לצד הרכבים החונים, רחוק מדלת נפתחת
    for (const e of edges) e.edge = e.ring ? 0 : -Math.max(0, (parks(e) ? W.parkOff(e.w) - 1.55 : e.w / 2 - 0.55) - e.L);
    // תחנות אוטובוס (W.busStops): לכל קטע רשימת הנקודות שבהן מרכז האוטובוס עומד מול הסככה
    for (const s of W.busStops || []) {
      let best = null, bd = 9;
      for (const e of edges) {
        if (e.speed < 10 || e.ring || e.len < 14) continue;
        const rx = s[0] - e.from.x, rz = s[1] - e.from.z, t = rx * e.dx + rz * e.dz, side = -(rx * e.dz - rz * e.dx);
        // רק הצד הימני של הנוסע, והאוטובוס כולו בתוך הקטע
        if (t < 7 || t > e.len - 9 || side < 3 || side > e.w / 2 + 4.2) continue;
        if (Math.abs(side - e.w / 2 - 2.95) < bd) { bd = Math.abs(side - e.w / 2 - 2.95); best = { e, t, x: s[0], z: s[1] }; }
      }
      if (best && bd < 1.5) (best.e.stops || (best.e.stops = [])).push(best);
    }
    // נקודה על המסלול: לאורך הנתיב, ובמעבר בין שני קטעים — עקומה חלקה (בזייה) במקום פינה
    const pp = { x: 0, z: 0, dx: 0, dz: 1 };
    const turnLen = (c, a, b) => Math.min(c.turnD, a.len * 0.48, b.len * 0.48);
    function bez(a, b, d, u) {
      const ax = a.to.x - a.dx * d - a.dz * a.L, az = a.to.z - a.dz * d + a.dx * a.L, bx = b.from.x + b.dx * d - b.dz * b.L, bz = b.from.z + b.dz * d + b.dx * b.L;
      const cr = a.dx * b.dz - a.dz * b.dx, dot = a.dx * b.dx + a.dz * b.dz;
      let cx, cz;
      if (Math.abs(cr) > 0.15) {
        // מפגש שני קווי הנתיב
        const k = G.clamp(((bx - ax) * b.dz - (bz - az) * b.dx) / cr, 0.2, d * 2.2);
        cx = ax + a.dx * k;
        cz = az + a.dz * k;
      } else {
        const f = dot < 0 ? d + 3 : 0;
        cx = (ax + bx) / 2 + a.dx * f;
        cz = (az + bz) / 2 + a.dz * f;
      }
      const v = 1 - u;
      pp.x = v * v * ax + 2 * u * v * cx + u * u * bx;
      pp.z = v * v * az + 2 * u * v * cz + u * u * bz;
      const tx = v * (cx - ax) + u * (bx - cx), tz = v * (cz - az) + u * (bz - cz), l = Math.hypot(tx, tz) || 1;
      pp.dx = tx / l;
      pp.dz = tz / l;
      return pp;
    }
    function pathAt(c, t) {
      let e = c.e, pe = c.pe, nx = c.nx;
      if (t > e.len && nx) {
        t = Math.min(t - e.len, nx.len);
        pe = e;
        e = nx;
        nx = null;
      }
      if (nx) {
        const d = turnLen(c, e, nx);
        if (e.len - t < d) return bez(e, nx, d, 0.5 - (0.5 * (e.len - t)) / d);
      }
      if (pe) {
        const d = turnLen(c, pe, e);
        if (t < d) return bez(pe, e, d, 0.5 + (0.5 * t) / d);
      }
      pp.x = e.from.x + e.dx * t - e.dz * e.L;
      pp.z = e.from.z + e.dz * t + e.dx * e.L;
      pp.dx = e.dx;
      pp.dz = e.dz;
      return pp;
    }
    // reset — הצבה מחדש: הרכב ישר לאורך הקטע; אחרת הסרן האחורי נגרר
    function place(c, reset) {
      const p = pathAt(c, c.t), fx = p.x + p.dz * c.off, fz = p.z - p.dx * c.off;
      let dx = p.dx, dz = p.dz;
      if (!reset) {
        dx = fx - c.rx;
        dz = fz - c.rz;
        const l = Math.hypot(dx, dz);
        if (l > 0.01) {
          dx /= l;
          dz /= l;
        } else {
          dx = c.dx;
          dz = c.dz;
        }
      }
      c.rx = fx - dx * c.wb;
      c.rz = fz - dz * c.wb;
      c.dx = dx;
      c.dz = dz;
      c.x = fx - dx * c.ax;
      c.z = fz - dz * c.ax;
      c.h = Math.atan2(dx, dz);
      c.steer = G.clamp(Math.asin(G.clamp(dz * p.dx - dx * p.dz, -1, 1)), -0.6, 0.6);
    }
    // רכב חונה שעומד על מסלול הנסיעה (בעיקול, בפנייה או קרוב מדי לצומת) — לא חונים שם
    if (W.tiles) {
      const cell = new Map();
      for (const t of W.tiles.values()) for (const q of t.cars) {
        // בנתוני העיר הרכב רשום צמוד לשפת הכביש; ברחוב צר הוא זז חצי על המדרכה
        q[0] += q[6] || 0;
        q[1] += q[7] || 0;
        for (const j of [4, 5]) if (q[j] && (q[6] || q[7])) {
          const x = q[j].x + q[6], z = q[j].z + q[7];
          q[j].x = q[j].z = 1e7;
          q[j] = W.addCircle(x, z, 1);
        }
        const k = (Math.floor(q[0] / 12) + 8192) * 16384 + Math.floor(q[1] / 12) + 8192, o = { q, x: q[0], z: q[1], s: Math.sin(q[2]), c: Math.cos(q[2]), bad: false }, L = cell.get(k);
        if (L) L.push(o);
        else cell.set(k, [o]);
      }
      const bad = new Set(), test = (x, z, dx, dz) => {
        const ci = Math.floor(x / 12), cj = Math.floor(z / 12);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
          const L = cell.get((ci + i + 8192) * 16384 + cj + j + 8192);
          if (!L) continue;
          for (let m = 0; m < L.length; m++) {
            const o = L[m], rx = x - o.x, rz = z - o.z;
            if (o.bad || Math.abs(rx * o.s + rz * o.c) >= 3.1 || Math.abs(rx * o.c - rz * o.s) >= 1.9 + Math.abs(dx * o.c - dz * o.s) * 1.1) continue;
            o.bad = true;
            bad.add(o.q);
          }
        }
      };
      const probe = { turnD: 5.5 };
      for (const e of edges) {
        for (let t = 0; t <= e.len; t += 1.5) test(e.from.x + e.dx * t - e.dz * e.L, e.from.z + e.dz * t + e.dx * e.L, e.dx, e.dz);
        for (const n of e.to.out) {
          if (n.to === e.from) continue;
          const d = turnLen(probe, e, n);
          for (let u = 0; u <= 1; u += 0.12) {
            const p = bez(e, n, d, u);
            test(p.x, p.z, p.dx, p.dz);
          }
        }
      }
      for (const t of W.tiles.values()) t.cars = t.cars.filter((q) => {
        if (!bad.has(q) && !(W.inBuilding && [-2, 0, 2].some((k) => [-0.8, 0.8].some((s) => W.inBuilding(q[0] + Math.sin(q[2]) * k + Math.cos(q[2]) * s, q[1] + Math.cos(q[2]) * k - Math.sin(q[2]) * s))))) return true;
        for (const o of [q[4], q[5]]) if (o) o.x = o.z = 1e7;
        return false;
      });
    }
    // הרווח בין שני רכבים (שלילי = חופפים)
    function gapOf(a, b) {
      const dx = b.x - a.x, dz = b.z - a.z, la = a.len / 2, lb = b.len / 2, c = Math.abs(a.dx * b.dx + a.dz * b.dz), s = Math.abs(a.dx * b.dz - a.dz * b.dx);
      return Math.max(Math.abs(dx * a.dx + dz * a.dz) - la - lb * c - b.hw * s, Math.abs(dx * a.dz - dz * a.dx) - a.hw - lb * s - b.hw * c,
        Math.abs(dx * b.dx + dz * b.dz) - lb - la * c - a.hw * s, Math.abs(dx * b.dz - dz * b.dx) - b.hw - la * s - a.hw * c);
    }
    // האם רכב שיתקדם עוד מעט ייכנס לתוך רכב אחר? (שני מלבנים מסובבים)
    function hits(a, b, adv, m) {
      const dx = b.x - a.x - a.dx * adv, dz = b.z - a.z - a.dz * adv, la = a.len / 2 + m, wa = a.hw + m, lb = b.len / 2, wb = b.hw;
      const c = Math.abs(a.dx * b.dx + a.dz * b.dz), s = Math.abs(a.dx * b.dz - a.dz * b.dx);
      return Math.abs(dx * a.dx + dz * a.dz) < la + lb * c + wb * s && Math.abs(dx * a.dz - dz * a.dx) < wa + lb * s + wb * c
        && Math.abs(dx * b.dx + dz * b.dz) < lb + la * c + wa * s && Math.abs(dx * b.dz - dz * b.dx) < wb + la * s + wa * c;
    }
    const bend = (a, b) => G.wrapAngle(b.h - a.h);
    // cls: 0 מכונית, 1 משאית, 2 אוטובוס, 3 רוכב — כל אחד סורק שטח אחר בפנייה
    const probeC = { turnD: 5.5, e: null, pe: null, nx: null };
    const BODY = [0, 1, 2, 3].map((k) => { const q = cars.filter((c) => c.cls === k), mx = (f) => Math.max(...q.map((c) => c[f])); return q.length ? { len: mx('len'), hw: mx('hw'), ax: mx('ax'), wb: mx('wb'), turnD: q[0].turnD } : null; });
    // תנוחות הרכב לאורך מסלול בצומת (הסרן הקדמי על הקו, האחורי נגרר). s = מקום הסרן הקדמי, 0 בנקודת הכניסה;
    // מתחיל כ־12 מטר לפניה ונגמר כשכל הרכב כבר ביציאה
    function poses(E, s, from, end, B) {
      const P = [];
      let rx = 0, rz = 0;
      probeC.turnD = B.turnD;
      for (let i = 0; i < E.length; i++) {
        const e = E[i];
        probeC.e = e; probeC.pe = E[i - 1] || null; probeC.nx = E[i + 1] || null;
        for (let t = Math.max(0, from - s); t < e.len && s + t < end; t += 0.9) {
          const p = pathAt(probeC, t), x = p.x, z = p.z;
          if (!P.length) { rx = x - p.dx * B.wb; rz = z - p.dz * B.wb; }
          let dx = x - rx, dz = z - rz;
          const l = Math.hypot(dx, dz) || 1;
          dx /= l; dz /= l; rx = x - dx * B.wb; rz = z - dz * B.wb;
          P.push({ x: x - dx * B.ax, z: z - dz * B.ax, dx, dz, s: s + t, len: B.len, hw: B.hw });
        }
        s += e.len;
      }
      return P;
    }
    // ---------- רשת הנסיעה: מקטעים וצמתים ----------
    // במפה צומת אחד בנוי לעתים מכמה נקודות סמוכות (שדרה מפוצלת, כיכר). כולן יחד הן צומת אחד (K): נכנסים אליו רק כשכל המסלול
    // עד היציאה פנוי, ויש ביציאה מקום לרכב. בין הצמתים — מקטע (link): שרשרת קטעים בלי הסתעפות, שבה פשוט נוסעים זה אחרי זה.
    const onward = (e) => { if (e.to.deg !== 2 || e.to.K) return null; const o = e.to.out.filter((q) => q.to !== e.from); return o.length === 1 ? o[0] : null; };
    const pred = (e) => { if (e.from.deg !== 2) return null; const o = (e.from.inc || []).filter((q) => q.from !== e.to); return o.length === 1 ? o[0] : null; };
    const links = [];
    {
      const up = new Map(), root = (n) => { while (up.has(n)) n = up.get(n); return n; }, join = (a, b) => { a = root(a); b = root(b); if (a !== b) up.set(a, b); };
      const NEAR = 26, member = new Set(N.filter((n) => n.deg > 2));
      // עיקול שבו שני רכבים שנפגשים זה מול זה היו נוגעים זה בזה — גם הוא נקודה שנכנסים אליה לפי תור
      for (const n of N) {
        if (n.deg !== 2 || n.out.length !== 2 || !n.inc || n.inc.length !== 2) continue;
        const e = n.inc[0], o = onward(e);
        if (!o || Math.abs(bend(e, o)) < 0.2) continue;
        const e2 = n.inc[1], o2 = onward(e2);
        if (!o2) continue;
        const B = BODY[e.speed > 9 ? 2 : e.w > 8.45 ? 1 : 0] || BODY[0], go = (a, b) => { const p = pred(a), q = onward(b), E = [a, b]; let s0 = -a.len; if (p && a.len < 14) { E.unshift(p); s0 -= p.len; } if (q && b.len < 14) E.push(q); return poses(E, s0, -13, 13, B); };
        const A = go(e, o), C = go(e2, o2);
        if (A.some((p) => C.some((q) => hits(p, q, 0, 0.06)))) member.add(n);
      }
      for (const e of edges) if (e.ring) { member.add(e.from); member.add(e.to); join(e.from, e.to); e.core = true; }
      for (const e0 of edges) {
        if (e0.ring || !member.has(e0.from)) continue;
        const L = [e0];
        let len = e0.len, e = e0;
        while (len < NEAR && !member.has(e.to) && L.length < 12) { const n = onward(e); if (!n || n.ring) break; L.push((e = n)); len += n.len; }
        if (len < NEAR && member.has(e.to) && e.to !== e0.from) for (const q of L) { q.core = true; member.add(q.from); member.add(q.to); join(q.from, q.to); }
      }
      const K = new Map();
      for (const n of member) { const r = root(n); if (!K.has(r)) K.set(r, { nodes: [], holds: [], out: [], sig: null, line: [] }); (n.K = K.get(r)).nodes.push(n); }
      for (const k of K.values()) for (const n of k.nodes) if (n.signal && !k.sig) k.sig = n.signal;
      const chain = (e0) => {
        const l = { edges: [], len: 0, from: e0.from.K || null, end: null, stop: 0, trap: false, cars: [] };
        for (let e = e0; e && !e.link; e = e.to.K ? null : onward(e)) { e.link = l; e.ls = l.len; e.li = l.edges.length; l.edges.push(e); l.len += e.len; }
        l.last = l.edges[l.edges.length - 1];
        l.end = l.last.to.K || null;
        if (l.from) l.from.out.push(l);
        links.push(l);
      };
      for (const e of edges) if (!e.core && !e.link && (e.from.K || e.from.deg !== 2)) chain(e);
      for (const e of edges) if (!e.core && !e.link) chain(e);
      // מבוי סתום: לא נכנסים אליו (אין בו איפה להסתובב). כביש שיוצא מהמפה — כן
      const back = (a, b) => a.last.to === b.edges[0].from && b.edges[0].to === a.last.from;
      for (const l of links) if (!l.end) l.trap = !(W.out && W.out(l.last.to.x, l.last.to.z) > -25);
      // שני כבישים שחוצים זה את זה במפה בלי צומת (גשר, מחלף): במשחק הכול בגובה הקרקע, אז בקטן מביניהם לא נוסעים
      {
        const cell = new Map(), ck = (x, z) => (Math.floor(x / 4) + 8192) * 16384 + Math.floor(z / 4) + 8192, rank = (l) => l.last.w * 100 + Math.min(99, l.len / 20);
        for (const l of links) for (const e of l.edges) for (let t = 1; t < e.len; t += 2) {
          const x = e.from.x + e.dx * t - e.dz * e.L, z = e.from.z + e.dz * t + e.dx * e.L, s = e.ls + t, o = { l, x, z, s };
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of cell.get(ck(x + i * 4, z + j * 4)) || []) {
            if (q.l === l || q.l.trap || l.trap || (q.x - x) ** 2 + (q.z - z) ** 2 > 3.6) continue;
            // קרוב לצומת משותף — שם יש כבר ניהול של זכות קדימה
            const near = (a, b) => a && a === b, A = s < 20 ? l.from : null, B = l.len - s < 20 ? l.end : null, C = q.s < 20 ? q.l.from : null, D = q.l.len - q.s < 20 ? q.l.end : null;
            if (near(A, C) || near(A, D) || near(B, C) || near(B, D) || back(l, q.l) || (l.from && l.from === q.l.from && l.end === q.l.end)) continue;
            const w = rank(l) < rank(q.l) ? l : q.l;
            w.trap = w.over = true;
            for (const r of links) if (back(w, r) && r.edges[0].to === w.last.from) r.trap = r.over = true;
          }
          const k = ck(x, z);
          if (cell.has(k)) cell.get(k).push(o);
          else cell.set(k, [o]);
        }
      }
      for (let k = 0, ch = true; ch && k < 30; k++) { ch = false; for (const l of links) if (!l.trap && l.end && l.end.out.every((o) => o.trap || back(l, o))) ch = l.trap = true; }
      for (const l of links) l.back = back;
      // רוכב: יש לו שוליים משלו רק ברחוב רחב. ברחוב צר ובצומת הוא נוסע בטור עם המכוניות
      for (const e of edges) if (e.core) e.edge = 0;
      for (const l of links) { const m = Math.max(...l.edges.map((e) => e.edge)); for (const e of l.edges) e.edge = m > -1.9 ? 0 : m; }
    }
    // כל המסלולים דרך הצומת מקטע מסוים: אחד לכל יציאה, הקצר והישר ביותר
    function movesOf(l, cls) {
      const L0 = l.mv || (l.mv = [null, null, null, null]);
      if (L0[cls]) return L0[cls];
      const Q = [{ e: l.last, c: 0, p: null }], best = new Map([[l.last, 0]]), ex = new Map();
      while (Q.length) {
        let k = 0;
        for (let i = 1; i < Q.length; i++) if (Q[i].c < Q[k].c) k = i;
        const q = Q.splice(k, 1)[0];
        if (q.c > best.get(q.e)) continue;
        for (const o of q.e.to.out) {
          if (o.to === q.e.from) continue;
          const c = q.c + o.len + 5 * Math.abs(bend(q.e, o)), n = { e: o, c, p: q };
          if (!o.core) { if (o.link && (!ex.has(o.link) || ex.get(o.link).c > c)) ex.set(o.link, n); }
          else if (!best.has(o) || best.get(o) > c) { best.set(o, c); Q.push(n); }
        }
      }
      const out = (L0[cls] = []);
      for (const [to, n] of ex) {
        const seq = [];
        for (let q = n; q.p; q = q.p) seq.unshift(q.e);
        const E = [l.last, ...seq];
        let sharp = 0, len = 0;
        for (let i = 1; i < E.length; i++) { sharp = Math.max(sharp, Math.abs(bend(E[i - 1], E[i]))); if (i < E.length - 1) len += E[i].len; }
        out.push({ link: l, cls, seq, out: to, len, sharp, tot: Math.abs(bend(l.last, to.edges[0])), ring: seq.some((e) => e.ring), back: l.back(l, to), with: new Map(), pts: null });
      }
      return out;
    }
    const before = (l, d) => { const E = []; let a = 0; for (let i = l.edges.length - 1; i >= 0 && a < d; i--) { E.unshift(l.edges[i]); a += l.edges[i].len; } return [E, a]; };
    function pathPts(m) {
      if (m.pts) return m.pts;
      const B = BODY[m.cls], [pre, a] = before(m.link, 14), post = [];
      let b = 0;
      for (let i = 0; i < m.out.edges.length && b < B.len + 9; i++) { post.push(m.out.edges[i]); b += m.out.edges[i].len; }
      return (m.pts = poses(pre.concat(m.seq.slice(0, -1), post), -a, -12, m.len + Math.min(b, B.len + 6), B));
    }
    // היכן שני מסלולים מתנגשים: קטעים [a0,a1] על a מול [b0,b1] על b
    function zones(a, b) {
      let Z = a.with.get(b);
      if (Z) return Z;
      Z = [];
      const A = pathPts(a), B = pathPts(b), R = (((BODY[a.cls].len + BODY[b.cls].len) / 2 + 2) ** 2);
      let z = null;
      for (const p of A) {
        // b1 — המקום האחרון של השני שבו הוא עוד חוצה את הדרך שלי; אחריו הוא פשוט נוסע לפניי
        let b0 = 1e9, b1 = -1e9;
        for (const q of B) {
          const dx = p.x - q.x, dz = p.z - q.z;
          if (dx * dx + dz * dz > R || !hits(p, q, 0, 0.21)) continue;
          b0 = Math.min(b0, q.s);
          if (p.dx * q.dx + p.dz * q.dz < 0.93) b1 = Math.max(b1, q.s);
        }
        if (b0 > 1e8) { if (z && p.s - z.a1 > 2) z = null; continue; }
        if (!z) Z.push((z = { a0: p.s, a1: p.s, b0, b1 }));
        else { z.a1 = p.s; z.b0 = Math.min(z.b0, b0); z.b1 = Math.max(z.b1, b1); }
      }
      a.with.set(b, Z);
      return Z;
    }
    // קו העצירה של מקטע: המרחק מהצומת שבו החרטום של הראשון בתור לא נמצא בשטח שאף רכב אחר סורק
    function stopLine(l) {
      if (l.stop) return l.stop;
      const e = l.last, K = l.end, P = [], B = BODY[0], [pre, a] = before(l, 30), mineP = poses(pre, -a, -28, 0, B).reverse();
      for (const o of links4(K)) if (o !== l && !o.trap) for (const k of [0, 1, 2]) if (BODY[k] && (k < 2 || links4(K).some((q) => q.last.w > 8.5))) for (const m of usable(o, k)) {
        for (const p of pathPts(m)) if (Math.abs(p.x - e.to.x) < 34 && Math.abs(p.z - e.to.z) < 34) P.push(p);
      }
      const over = B.len / 2 - B.ax; let base = K.sig && K.sig.n === e.to ? 7.6 : Math.min(7, e.w / 2 + 2.2); const max = Math.max(3, Math.min(e.sp ? 27 : 19, l.len - 6));
      let d = 0;
      // מעבר חציה אמיתי לפני הצומת (דרך רמתיים): עוצרים לפניו
      if (e.sp && W.cityId === 'hod') for (const [x, z, ux, uz] of (G.LANDMARKS && G.LANDMARKS.ramZ) || []) { const a = (e.to.x - x) * ux + (e.to.z - z) * uz; if (ux * e.dx + uz * e.dz > 0.9 && a > -2 && a < 23 && Math.abs((e.to.x - x) * uz - (e.to.z - z) * ux) < 3) base = Math.max(base, Math.min(a + 3.6, max)); }
      for (const p of mineP) {
        const q = -p.s - over;
        if (q < Math.min(base, max) || q > max) continue;
        if (!P.some((o) => hits(p, o, 0, 0.22))) { d = q; break; }
      }
      return (l.stop = d || Math.min(base, max));
    }

    const links4 = (K) => K.in || (K.in = links.filter((l) => l.end === K));
    // אינדקס קטעים לפי משבצות של 200 מטר — כדי למצוא מהר קטע ליד השחקן גם בעיר גדולה
    const egrid = new Map();
    for (const e of edges) {
      if (e.link && e.link.trap || e.core) continue;
      const k = Math.floor(e.from.x / 200) + ',' + Math.floor(e.from.z / 200);
      if (!egrid.has(k)) egrid.set(k, []);
      egrid.get(k).push(e);
    }
    function edgesNear(px, pz) {
      const out = [], cx = Math.floor(px / 200), cz = Math.floor(pz / 200);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = egrid.get(cx + i + ',' + (cz + j));
        if (a) for (const e of a) out.push(e);
      }
      return out.length ? out : edges.filter((e) => e.link && !e.link.trap);
    }
    const leave = (c, h) => {
      const i = h.K.holds.indexOf(h);
      if (i >= 0) h.K.holds.splice(i, 1);
    };
    const quit = (c) => { for (const h of c.holds) leave(c, h); c.holds.length = 0; };
    // המסלולים שרכב כזה בכלל ייסע בהם
    function usable(l, cls) {
      const U = l.us || (l.us = [null, null, null, null]);
      if (U[cls]) return U[cls];
      const all = movesOf(l, cls);
      let M = all.filter((m) => !m.out.trap && !m.back);
      if (!M.length) M = all.filter((m) => !m.out.trap);
      if (!M.length) M = all;
      // אוטובוס: בלי פניות חדות, ומעדיף רחובות ראשיים; משאית לא נכנסת לרחוב צר, ורוכב לא לכיכר
      const w = cls === 0 ? [] : M.filter((m) => (cls === 3 ? !m.ring : cls === 1 ? m.out.edges[0].w > 8.45 : m.sharp < 1.75 && m.out.edges[0].speed > 9));
      return (U[cls] = w.length ? w : M);
    }
    // לאן ממשיכים מהצומת הבא: מעדיפים ישר, לפעמים פונים
    function choose(c, l) {
      if (!l.end) return null;
      if (c.goal) {
        // אוטובוס עם יעד (js/busride.js): לפי המסלול, ואם סטה ממנו — מחשבים מחדש
        let m = c.plan && c.plan.get(l);
        if (!m) { const r = planTo(l, 0, c.goal); c.plan = r && r.plan; m = r && r.plan.get(l); }
        if (m) return m;
      }
      let M = usable(l, c.cls);
      if (c.bus) {
        const st = M.filter((m) => m.out.edges.some((e) => e.stops));
        if (st.length && rnd() < 0.35) return st[0];
      }
      // מקטע קצר מהרכב: אין איפה לעמוד בו
      const fit = M.filter((m) => !m.out.end || m.out.len > c.len + stopLine(m.out) + 4);
      if (fit.length) M = fit;
      if (!M.length) return null;
      if (rnd() < 0.55) return M.reduce((a, m) => (m.tot < a.tot ? m : a));
      return M[(rnd() * M.length) | 0];
    }
    // ---------- מסלול של אוטובוס לתחנה מסוימת ----------
    const stopPos = (s) => s.e.ls + s.t;
    // כל המקטעים שאפשר להגיע אליהם באוטובוס מהמקטע l (ממיקום pos), עד מרחק max: מקטע ← {d: מרחק לתחילתו, m: הפנייה אליו}
    function reach(l, pos, max, goal) {
      const D = new Map([[l, { d: -pos, c: 0, m: null }]]), done = new Set(), Q = [l];
      while (Q.length) {
        let k = 0;
        for (let i = 1; i < Q.length; i++) if (D.get(Q[i]).c < D.get(Q[k]).c) k = i;
        const q = Q.splice(k, 1)[0], n = D.get(q);
        done.add(q);
        if (goal && q === goal && n.m) break;
        if (!q.end) continue;
        for (const m of usable(q, 2)) {
          const o = m.out, len = q.len + m.len, d = n.d + len;
          if (o.trap || m.back || d > max || done.has(o)) continue;
          // מקטע קצר מהאוטובוס ופנייה חדה עולים יותר
          const c = n.c + (n.m ? len : Math.max(0, len - pos)) + m.sharp * 25 + (o.end && o.len < 26 ? 60 : 0), was = D.get(o);
          if (was && was.c <= c) continue;
          if (!was) Q.push(o);
          D.set(o, { d, c, m });
        }
      }
      return D;
    }
    function planTo(l, pos, s, max) {
      const g = s.e.link, sp = stopPos(s);
      if (!g) return null;
      if (g === l && sp > pos) return { plan: new Map(), links: [l], dist: sp - pos };
      const D = reach(l, pos, max || 9000, g), n = D.get(g);
      if (!n || !n.m) return null;
      const plan = new Map(), links = [g];
      for (let q = g; ; ) { const m = D.get(q).m; if (!m || plan.has(m.link)) break; plan.set(m.link, m); links.unshift(m.link); q = m.link; if (q === l) break; }
      return { plan, links, dist: n.d + sp };
    }
    const linkStops = (l) => l.stops || (l.stops = [].concat(...l.edges.map((e) => e.stops || [])).sort((a, b) => stopPos(a) - stopPos(b)));
    // התחנות שבדרך אל היעד, לפי הסדר: [תחנה, מרחק]
    function ahead(c) {
      const out = [];
      if (!c.goal || !c.e) return out;
      let l = c.e.link, d = -c.pos, m = null;
      if (!l) { m = c.m; if (!m) return out; l = m.out; d = Math.max(0, m.len - (c.holds[0] ? c.holds[0].s : 0)); }
      for (let i = 0; i < 80 && l; i++) {
        for (const s of linkStops(l)) if (d + stopPos(s) > -1 && c.did !== s) { out.push([s, Math.max(0, d + stopPos(s))]); if (s === c.goal) return out; }
        m = i === 0 && c.m && c.m.link === l ? c.m : c.plan && c.plan.get(l);
        if (!m) break;
        d += l.len + m.len;
        l = m.out;
      }
      return out;
    }
    // שולח אוטובוס לתחנה. מחזיר מרחק נסיעה, או 0 אם אין דרך
    function send(c, s) {
      const l = c.e.link || (c.m && c.m.out), pos = c.e.link ? c.pos : 0;
      if (!l) return 0;
      const h = c.holds.find((q) => q.m.link === l);
      const r = h ? planTo(h.m.out, 0, s) : planTo(l, pos, s);
      if (!r) return 0;
      c.goal = s;
      c.plan = r.plan;
      if (c.did === s) c.did = null;
      if (!h && c.e.link) { c.m = l.end ? r.plan.get(l) || choose(c, l) : null; c.nx = follow(c); }
      return r.dist + (h ? l.len - pos + h.m.len : 0);
    }
    // מזמין אוטובוס לתחנה: מציב אחד במעלה הדרך, רחוק מהעין, ונותן לו לנסוע אליה
    function call(s, ctx) {
      const near = cars.filter((c) => c.bus && !c.goal);
      if (!near.length) return null;
      let best = null, bs = -1e9;
      const seen = new Set();
      for (const easy of [0, 1]) if (!best) for (const e of (seen.clear(), edgesNear(s.x, s.z))) {
        const l = e.link;
        if (!l || l.trap || seen.has(l)) continue;
        seen.add(l);
        if (l.edges[0].speed < (easy ? 8 : 9.5) || (l.end && l.len < (easy ? 26 : 40))) continue;
        const r = planTo(l, 0, s, 420);
        if (!r) continue;
        const lo = easy ? 9 : 22, hi = l.end ? l.len - stopLine(l) - 9 : l.len - 12;
        for (let p = lo; p <= hi; p += easy ? 5 : 12) {
          const d = r.dist - p;
          if (d < (easy ? 24 : 95) || d > (easy ? 420 : 330)) continue;
          const q = l.edges.find((e) => p < e.ls + e.len) || l.last, t = p - q.ls, x = q.from.x + q.dx * t, z = q.from.z + q.dz * t, far = Math.hypot(x - ctx.px, z - ctx.pz);
          if (far < (easy ? 22 : 70) || far > 235 || cars.some((o) => o.e && Math.hypot(o.x - x, o.z - z) < 16)) continue;
          const seenNow = (x - ctx.px) * ctx.vx + (z - ctx.pz) * ctx.vz > far * 0.3;
          const w = -Math.abs(d - 170) * 0.4 - (seenNow && far < 160 ? 90 : 0) - links4Count(r) * 14;
          if (w > bs) { bs = w; best = { e: q, t }; }
        }
      }
      if (!best) return null;
      near.sort((a, b) => Math.hypot(b.x - ctx.px, b.z - ctx.pz) - Math.hypot(a.x - ctx.px, a.z - ctx.pz));
      const c = near[0];
      drop(c, best.e, best.t);
      c.v = 7;
      return send(c, s) ? c : ((c.goal = c.plan = null), null);
    }
    const links4Count = (r) => r.links.length;
    // מי תופס את המקום שאליו האוטובוס מחכה להיכנס
    const T_who = (c) => (c.no === 'space' || c.no === 'cross' || c.no === 'turn') && c.m ? cars.find((o) => o !== c && o.e && !o.rider && o.idle > (c.idle > 14 ? 1.5 : 6) && (o.e.link === c.m.out || (o.holds.length && o.holds[0].K === c.m.link.end))) : null;
    // הצבת רכב על קטע מסוים
    function drop(c, e, t) {
      quit(c);
      c.m = null;
      c.no = '';
      c.back = c.idle = c.stuck = c.brk = c.wait = c.v = 0;
      c.pos = e.link ? e.ls + t : 0;
      c.e = e;
      c.t = t;
      c.pe = c.at = c.did = c.blk = c.who = null;
      c.scan = false;
      c.ghost = c.off = 0;
      place(c, true);
      c.nx = follow(c);
    }
    // הקטע הבא במסלול של הרכב
    function follow(c) {
      const e = c.e, l = e.link;
      if (l) {
        if (l.edges[e.li + 1]) return l.edges[e.li + 1];
        if (!c.m || c.m.link !== l) c.m = choose(c, l);
        return c.m ? c.m.seq[0] : null;
      }
      const i = c.m ? c.m.seq.indexOf(e) : -1;
      return i >= 0 ? c.m.seq[i + 1] || null : null;
    }
    function spawn(c, px, pz, far) {
      const near = edgesNear(px, pz);
      quit(c);
      c.pe = c.nx = c.m = c.goal = c.plan = null;
      c.keep = c.rider = false;
      c.no = '';
      c.seen = 0;
      c.off = c.ghost = c.stuck = c.brk = c.idle = 0;
      c.queue = 0;
      c.jam = c.scan = false;
      c.who = null;
      // אוטובוס: קודם מנסים רחוב שיש בהמשכו תחנה
      const line = c.bus ? near.filter((e) => e.stops) : [];
      for (let k = 0; k < 40; k++) {
        const e = line.length && k < 15 ? line[(rnd() * line.length) | 0] : near[(rnd() * near.length) | 0];
        const d = Math.hypot(e.from.x - px, e.from.z - pz);
        if (d > (far ? 70 : 15) && d < (c.bike ? 125 : 230) && (!c.bus || e.speed > 9) && (!c.bike || e.w < 12) && (c.cls !== 1 || e.w > 8.45) && e.len > 4) {
          c.e = e;
          c.t = rnd() * (line.length && k < 15 ? Math.max(1, e.stops[0].t - 12) : e.len);
          c.v = e.speed * 0.6;
          c.pos = e.ls + c.t;
          // לא על קו הכניסה למקטע ולא מעבר לקו העצירה
          if ((c.pos < c.len + 8 || (e.link.end && c.pos > e.link.len - stopLine(e.link) - c.len / 2 - 1))) continue;
          // וגם לא למקטע שכבר מלא, או שמישהו בדרך אליו
          if (!c.bike) {
            let used = c.len + 2.6;
            for (const o of cars) if (o !== c && !o.bike && o.e && o.x !== 1e5 && (o.e.link === e.link || (o.m && o.m.out === e.link && o.holds.length))) used += o.len + 2.6;
            if (e.link.end && used > e.link.len - stopLine(e.link)) continue;
          }
          place(c, true);
          // שני אוטובוסים צמודים נתקעים זה בזה בכיכרות
          if (c.bus && k < 30 && cars.some((o) => o !== c && o.bus && o.e && Math.hypot(o.x - c.x, o.z - c.z) < 130)) continue;
          // לא מציבים רכב על רכב אחר
          if (cars.some((o) => o !== c && o.e && Math.hypot(o.x - c.x, o.z - c.z) < (o.len + c.len) / 2 + 3)) continue;
          c.nx = follow(c);
          return;
        }
      }
      if (c.e && far) {
        // לא נמצא מקום פנוי: הרכב מחכה מחוץ למפה וננסה שוב בעוד רגע
        c.x = c.z = 1e5;
        c.dx = 0;
        c.dz = 1;
        c.retry = 0.5 + rnd();
        c.im.setMatrixAt(c.idx, m4.makeTranslation(c.x, -50, c.z));
        return;
      }
      c.e = edges.find((e) => e.link && !e.link.trap) || edges[0];
      c.t = 0;
      c.pos = 0;
      place(c, true);
      c.x = c.z = 1e5;
    }
    let mine = null; // הרכב שהשחקן נוהג בו עכשיו
    // האם מותר להיכנס עכשיו לצומת במסלול m? ריק = מותר; אחרת הסיבה: 'space' אין מקום ביציאה, 'line' מי שלפניו עוד לא קיבל, 'cross' מישהו חוצה
    function ask(c, m, left) {
      const K = m.link.end;
      // מי שלפניי באותו מקטע נכנס קודם
      // (רוכב עובר את הצומת לבדו: לא נכנסים איתו זה לצד זה)
      const side = c.bike && c.off < -1;
      // אוטובוס של השחקן מחכה כאן להיכנס: לא תופסים לו את המקום ביציאה, ואחרי המתנה ארוכה נותנים לו לעבור ראשון
      const pr = K.prio;
      if (pr && pr.c !== c && pr.till > sigClock && !c.bike && m.link !== pr.link && (m.out === pr.out || pr.all)) return 'space';
      let first = null;
      if (side) for (const o of m.link.cars) if (!o.bike && !o.holds.some((h) => h.m.link === m.link) && (!first || o.pos > first.pos)) first = o;
      for (const o of m.link.cars) {
        if (o === c) continue;
        const h = o.holds.find((h) => h.m.link === m.link);
        if (h) continue;
        if (o.bike && o.off < -1 && !c.bike) {
          if (o === c.kb && c.kbT > 0) return (c.why = 1, 'line'); // הרוכב עומד לי בדרך: הוא ראשון
          if (o.no !== 'red' && o.idle > 6 && o.idle > c.idle + 3 && c.pos <= o.pos + 3) return (c.why = 2, 'line'); continue; }
        if (side && o.bike) { if (o.pos > c.pos || (o.pos === c.pos && o.id < c.id)) return (c.why = 9, 'line'); continue; }
        if (side ? o.pos > c.pos + 3 || (o.pos > c.pos - 7 && o === first && o.no !== 'line' && !(c.idle > 6 && c.idle > o.idle + 3)) : o.pos > c.pos || (o.pos === c.pos && o.id < c.id)) return (c.why = 3, 'line');
      }
      for (const h of K.holds) if (h.m.link === m.link && h.c !== c && (h.c.bike || c.bike) && h.s < h.c.len + (c.bike && h.c.bike && !side ? -9 : 4) && (h.s > -left || side)) return (c.why = 4, 'line');
      // מקום ביציאה: כל מי שכבר שם או בדרך לשם, צפופים בתור, ועוד אני
      if (!c.bike) {
        let used = c.len + 2.6, tail = 1e9, slow = false;
        for (const o of m.out.cars) if (o.bike) used += 2.8; else { used += o.len + 2.6; const r = o.pos - o.ax - o.len / 2; if (r < tail) { tail = r; slow = o.v < 2; } }
        let coming = 0;
        for (const h of K.holds) if (h.m.out === m.out && h.s < h.m.len) { used += h.c.len + 2.6; coming += h.c.len + 2.6; }
        const room = m.out.end ? m.out.len - stopLine(m.out) - 7 : 1e9;
        if (used > room && used > c.len + 2.7) return 'space';
        if (tail < c.len + 4 + coming && slow) return 'space';
      }
      // רכב השחקן שכבר נוסע בצומת או מגיע אליו
      if (mine && Math.abs(mine.v) > 1.5) {
        const sx = Math.sin(mine.h) * Math.sign(mine.v), sz = Math.cos(mine.h) * Math.sign(mine.v);
        if (pathPts(m).some((p) => { const rx = p.x - mine.x, rz = p.z - mine.z, al = rx * sx + rz * sz; return p.s > 1 - left && al > 0 && al < 5 + Math.abs(mine.v) * 1.3 && Math.abs(rx * sz - rz * sx) < 2.4; })) return 'cross';
      }
      // מי שכבר עומד בתור של כניסה אחרת, ואין לו איפה לעמוד בלי שאגע בו: הוא נכנס קודם
      if (m.sharp > 0.3 || c.cls === 1 || c.bus) for (const l of links4(K)) if (l !== m.link) for (const o of l.cars) {
        if (l.len - o.pos > 16 || o.v > 1.5 || o.holds.some((h) => h.K === K)) continue;
        if (pathPts(m).some((p) => p.s > -left && (p.x - o.x) ** 2 + (p.z - o.z) ** 2 < 100 && hits(p, o, 0, 0.04))) return 'cross';
      }
      for (const h of K.holds) {
        if (h.c === c || h.m.link === m.link) continue;
        // הוא עומד ומחכה דווקא לי
        if (h.c.who === c && h.c.idle > 3) continue;
        // מי שכבר יצא מהצומת אל המקטע שלי ועומד מאחוריי
        if (h.c.e.link === m.link) continue;
        for (const z of zones(m, h.m)) {
          if (h.s > z.b1 + 0.4) continue;
          if (m.ring && h.m.ring && z.b0 - h.s > (z.a0 + left) * 1.2 + (c.v < 3 ? 10 : 6)) continue;
          return 'cross';
        }
      }
      return '';
    }
    // סדר הוגן: מי שמחכה הרבה יותר זמן, ורק החוצים מונעים ממנו להיכנס — נכנס לפניי
    function polite(c, m) {
      for (const l of links4(m.link.end)) if (l !== m.link) for (const o of l.cars)
        if ((o.no === 'cross' || o.no === 'shy') && o.m && o.m.link === l && (o.idle || 0) > (c.idle || 0) + 4 && zones(m, o.m).length) return false;
      return true;
    }
    function enter(c, m, left) {
      const h = { c, m, K: m.link.end, s: -left };
      h.K.holds.push(h);
      c.holds.push(h);
      c.got = sigClock;
      c.no = '';
      c.gave = 0;
    }
    const px0 = player.x, pz0 = player.z;
    for (const c of cars) spawn(c, px0, pz0, false);

    // ---------- אורות בלילה ----------
    // שתי קריאות ציור לכל הרכבים: כתמי אור על הכביש (מופעים) והילות סביב הפנסים (נקודות)
    // (המקום האחרון שמור לרכב שהשחקן נוהג בו)
    const NL = cars.length + 1, me = { id: cars.length, len: 4.5, hw: 0.92, brk: 0, info: null, x: 0, z: 0, dx: 0, dz: 1, h: 0 };
    const poolTex = G.canvasTex(64, 128, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 64, 128);
      g.globalCompositeOperation = 'lighter';
      for (const [x, y, rx, ry, a] of [[22, 92, 16, 30, 0.5], [42, 92, 16, 30, 0.5], [32, 62, 28, 56, 0.45]]) {
        g.save();
        g.translate(x, y);
        g.scale(rx, ry);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, `rgba(255,255,255,${a})`);
        gr.addColorStop(0.5, `rgba(255,255,255,${a * 0.35})`);
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      }
    }, false, true);
    const poolGeo = new T.PlaneGeometry(1, 1);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.rotateY(Math.PI);
    const poolMat = new T.MeshBasicMaterial({ map: poolTex, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    const pools = new T.InstancedMesh(poolGeo, poolMat, NL * 2);
    pools.frustumCulled = false;
    pools.renderOrder = 6;
    pools.visible = false;
    for (let i = 0; i < NL * 2; i++) pools.setColorAt(i, col.setRGB(1, 1, 1));
    scene.add(pools);
    const gPos = new Float32Array(NL * 12), gDir = new Float32Array(NL * 12), gCol = new Float32Array(NL * 16);
    // הילה = לוח קטן שפונה למסך (ב־WebGPU אין נקודות גדולות)
    const glowGeo = new T.InstancedBufferGeometry(), gQuad = new T.PlaneGeometry(1, 1);
    glowGeo.index = gQuad.index;
    glowGeo.setAttribute('position', gQuad.attributes.position);
    glowGeo.setAttribute('uv', gQuad.attributes.uv);
    glowGeo.instanceCount = NL * 4;
    glowGeo.setAttribute('iPos', new T.InstancedBufferAttribute(gPos, 3).setUsage(T.DynamicDrawUsage));
    glowGeo.setAttribute('aDir', new T.InstancedBufferAttribute(gDir, 3).setUsage(T.DynamicDrawUsage));
    glowGeo.setAttribute('aCol', new T.InstancedBufferAttribute(gCol, 4).setUsage(T.DynamicDrawUsage));
    const glowMat = new T.ShaderMaterial({
      vertexShader: `attribute vec3 aDir, iPos; attribute vec4 aCol; varying vec3 vC; varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mv = viewMatrix * vec4(iPos, 1.0);
          bool ortho = isOrthographic;
          vec3 v = ortho ? vec3(0.577) : normalize(cameraPosition - iPos);
          // ההילה נראית רק כשמסתכלים אל הפנס
          vC = aCol.rgb * smoothstep(0.05, 0.75, dot(v, aDir)) * (1.0 - smoothstep(140.0, 240.0, length(mv.xyz)));
          mv.xyz += ortho ? vec3(0.0) : normalize(-mv.xyz) * 0.25;
          gl_Position = projectionMatrix * mv;
          float px = clamp(aCol.a * projectionMatrix[1][1] * screenSize.y * 0.5 / (ortho ? 1.0 : max(0.5, -mv.z)), 2.0, 220.0);
          gl_Position.xy += position.xy * 2.0 * px / screenSize * gl_Position.w;
        }`,
      fragmentShader: `varying vec3 vC; varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float a = max(0.0, 1.0 - d);
          gl_FragColor = vec4(vC * (a * a * 0.55 + 0.7 * smoothstep(0.75, 1.0, a)), 1.0);
        }`,
      blending: T.AdditiveBlending, transparent: true, depthWrite: false,
    });
    const glows = new T.Mesh(glowGeo, glowMat);
    glows.frustumCulled = false;
    glows.renderOrder = 7;
    glows.visible = false;
    scene.add(glows);
    if (G.WX) G.WX.cars(scene, glowGeo);
    function setLights(c, on) {
      if (c.bike) on *= 0.4;
      const i = c.id, f = c.info, hl = (f && f.hl) || [0.62, 0.7, c.len / 2], tl = (f && f.tl) || [0.62, 0.8, -c.len / 2], dx = c.dx, dz = c.dz, b = c.brk;
      const wide = c.hw * 2;
      // כתם אור לפנים ואדום מאחור
      q4.setFromAxisAngle(UP, c.h);
      const L = 12, m = c.len / 2 + L / 2 - 1.2;
      m4.compose(p3.set(c.x + dx * m, 0.11, c.z + dz * m), q4, sc.set(wide * 2.7, 1, L));
      pools.setMatrixAt(i * 2, m4);
      const k = -(c.len / 2 + 0.9);
      m4.compose(p3.set(c.x + dx * k, 0.11, c.z + dz * k), q4, sc.set(wide * 1.7, 1, 3.6));
      pools.setMatrixAt(i * 2 + 1, m4);
      pools.instanceColor.setXYZ(i * 2, 0.62 * on, 0.56 * on, 0.42 * on);
      const rb = on * (0.2 + 0.55 * b);
      pools.instanceColor.setXYZ(i * 2 + 1, rb, rb * 0.08, rb * 0.06);
      for (let j = 0; j < 4; j++) {
        const o = i * 4 + j, h = j < 2, q = h ? hl : tl, s = j % 2 ? 1 : -1, z = q[2] + (h ? 0.06 : -0.06), x = q[0] * s, g = h ? on : on * (0.35 + 0.75 * b);
        gPos[o * 3] = c.x + dx * z + dz * x;
        gPos[o * 3 + 1] = q[1];
        gPos[o * 3 + 2] = c.z + dz * z - dx * x;
        gDir[o * 3] = h ? dx : -dx;
        gDir[o * 3 + 2] = h ? dz : -dz;
        gCol[o * 4] = g;
        gCol[o * 4 + 1] = g * (h ? 0.93 : 0.09);
        gCol[o * 4 + 2] = g * (h ? 0.76 : 0.07);
        gCol[o * 4 + 3] = (h ? 1.5 : 0.85 + 0.35 * b) * (c.bike ? 0.35 : 1);
      }
    }
    // כלי הרכב של השחקן: פנסים, אור בלם ואיתות (רק בדגמים של js/cars.js)
    function ownLights(dt, ctx, lit) {
      const drv = ctx.driving && ctx.vehicles.find((v) => v.P.hide && Math.abs(v.x - ctx.px) + Math.abs(v.z - ctx.pz) < 0.05);
      if (drv) {
        me.x = drv.x;
        me.z = drv.z;
        me.h = drv.h;
        me.dx = Math.sin(drv.h);
        me.dz = Math.cos(drv.h);
        me.info = drv.m.info || null;
        me.len = me.info ? me.info.L : drv.P.len;
        me.hw = me.info ? me.info.W / 2 : 1;
        me.brk = drv.brkT > 0 ? 1 : 0;
      }
      if (lit > 0.03) setLights(me, drv ? lit : 0);
      for (const v of ctx.vehicles) {
        const s = v.m && v.m.sig;
        const on = ctx.driving && Math.abs(v.x - ctx.px) + Math.abs(v.z - ctx.pz) < 0.05;
        const pv = v.lastV || 0;
        if (on && Math.abs(v.v) < Math.abs(pv) - 7 * dt) v.brkT = 0.18;
        else v.brkT = Math.max(0, (v.brkT || 0) - dt);
        v.lastV = v.v;
        if (s) s.set(v.brkT > 0 ? 1 : 0, on && Math.abs(v.turn || 0) > 0.3 ? Math.sign(v.turn) : 0, on ? 1 : 0, 0);
      }
    }

    // ---------- עדכון ----------
    let nearby = 0, blinkT = 0, frame = 0, mineIdle = 0; // כמה זמן השחקן עומד עם הרכב
    const LOOK = [0.7, 1.6, 2.8, 4.2, 6, 8], rects = [], busy = [], ghostCar = { x: 0, z: 0, dx: 0, dz: 1, len: 0, hw: 0, rx: 0, rz: 0 };
    // איפה הרכב יעמוד אחרי צעד קדימה — בלי להזיז אותו
    // מפנה מקום מאחור: אם צמודים אליי — קודם הם זזים קצת אחורה
    function retreat(c, d, n) {
      if (!c.e || c.back > 0 || c.wait > 0) return false;
      d = Math.min(d, c.t - 0.35);
      if (d < 0.6) return false;
      if (canBack(c, d)) { c.back = d; return true; }
      // מישהו צמוד מאחור (גם אם הוא עוד בצומת): שיזוז קודם
      if (n > 0) for (const o of cars)
        if (o !== c && o.e && Math.abs(o.x - c.x) < 14 && Math.abs(o.z - c.z) < 14 && o.dx * c.dx + o.dz * c.dz > 0.2 && o.v < 0.3 && !(o.back > 0) && !(o.wait > 0) && hits(c, o, -d - 0.3, 0) && !hits(c, o, 0, 0) && retreat(o, d + 0.4, n - 1)) return true;
      if (d > 1.3 && canBack(c, d / 2)) { c.back = d / 2; return true; }
      return false;
    }
    // כמה תנוחות לאורך ההמשך, כשהזנב נגרר בהדרגה
    const TR = [0, 1, 2, 3, 4, 5].map(() => ({ x: 0, z: 0, dx: 0, dz: 1, len: 0, hw: 0 }));
    function trail(c) {
      let rx = c.rx, rz = c.rz;
      for (let i = 0; i < LOOK.length; i++) {
        const p = pathAt(c, c.t + LOOK[i]), g = TR[i], fx = p.x + p.dz * c.off, fz = p.z - p.dx * c.off, dx = fx - rx, dz = fz - rz, l = Math.hypot(dx, dz) || 1;
        g.dx = dx / l; g.dz = dz / l; g.x = fx - g.dx * c.ax; g.z = fz - g.dz * c.ax; g.len = c.len; g.hw = c.hw;
        rx = fx - g.dx * c.wb; rz = fz - g.dz * c.wb;
      }
    }
    function peek(c, step, off) {
      const p = pathAt(c, c.t + step), g = ghostCar, fx = p.x + p.dz * off, fz = p.z - p.dx * off;
      let dx = fx - c.rx, dz = fz - c.rz;
      const l = Math.hypot(dx, dz);
      if (l > 0.01) { dx /= l; dz /= l; } else { dx = c.dx; dz = c.dz; }
      g.dx = dx; g.dz = dz; g.x = fx - dx * c.ax; g.z = fz - dz * c.ax; g.len = c.len; g.hw = c.hw;
      return g;
    }
    // האם הצעד הזה מכניס את הרכב לתוך רכב אחר? (מי שכבר חופף רשאי רק להתרחק)
    function bump(c, step, off) {
      const g = peek(c, step, off), R = c.len / 2 + 7;
      const bad = (o) => {
        const rx = o.x - g.x, rz = o.z - g.z;
        if (rx > R || rx < -R || rz > R || rz < -R ) return false;
        // מי שממש מאחוריי: מותר להתקדם ממנו גם כשהזנב מסתובב קצת
        const k = gapOf(g, o);
        if (step >= 0 && !c.bike && k > -0.08 && (o.x - c.x) * c.dx + (o.z - c.z) * c.dz < -0.4 * (c.len + o.len) && Math.abs((o.x - c.x) * c.dz - (o.z - c.z) * c.dx) < (o.who === c ? 3.2 : 1.6)) return false;
        return k < (c.bike ? -0.04 : 0.01) && k < gapOf(c, o) - 1e-5;
      };
      for (const o of cars) if (o !== c && o.e && bad(o)) return o;
      for (const o of rects) if (bad(o)) return o;
      return null;
    }
    const canStep = (c, d) => !cars.some((o) => o !== c && o.e && hits(c, o, d, 0) && !hits(c, o, 0, 0));
    // נסיגה קצרה: מי שעומד לפני הצומת מפנה מקום למי שתקוע מולו
    function canBack(c, d) {
      if (!c.e || (c.bike && c.idle < 0.8) || c.back > 0 || c.wait > 0 || c.t < d + 0.3) return false;
      return !cars.some((o) => o !== c && o.e && hits(c, o, -d - 0.3, 0) && !hits(c, o, 0, 0)) && !rects.some((o) => hits(c, o, -d - 0.4, 0) && !hits(c, o, 0, 0));
    }
    // מיקומי המכשולים והרכבים גם במערכים שטוחים: רוב הזוגות רחוקים ונפסלים בלי לגעת באובייקטים
    const obst = [], OX = new Float64Array(1024), OZ = new Float64Array(1024);
    function update(dt, ctx) {
      updateSignals(dt);
      const px = ctx.px, pz = ctx.pz;
      // מכשולים כעיגולים קטנים לאורך כל רכב (ולא עיגול אחד ענק) — כך אוטובוס שפונה לא חוסם רחוב שלם
      let no = 0;
      const put = (x, z, r, car, veh) => {
        const o = obst[no] || (obst[no] = {});
        no++;
        OX[no - 1] = o.x = x;
        OZ[no - 1] = o.z = z;
        o.r = r;
        o.car = car;
        o.veh = !!veh;
      };
      mine = (ctx.driving && ctx.vehicles.find((v) => Math.abs(v.x - px) + Math.abs(v.z - pz) < 0.05)) || null;
      if (!ctx.driving) put(px, pz, 0.5, null);
      mineIdle = mine && Math.abs(mine.v) < 0.6 ? mineIdle + dt : 0;
      for (const v of ctx.vehicles) {
        if (Math.abs(v.x - px) + Math.abs(v.z - pz) > 400) continue;
        const fx = Math.sin(v.h), fz = Math.cos(v.h);
        for (const k of v.P.offs) put(v.x + fx * k, v.z + fz * k, v.P.r, null, v.P.len > 1.4);
      }
      for (const o of cars) {
        if (o.x === 1e5) continue;
        if (o.bike) { put(o.x, o.z, 0.55, o); continue; }
        const n = o.len > 9 ? 5 : o.len > 5.5 ? 3 : 2, a = o.len / 2 - o.hw;
        for (let i = 0; i < n; i++) {
          const k = a * ((2 * i) / (n - 1) - 1);
          put(o.x + o.dx * k, o.z + o.dz * k, o.hw, o);
        }
      }
      // כלי רכב אחרים (של השחקן, מונית, אירועים) כמלבנים: דרכם לא עוברים אף פעם
      rects.length = 0;
      for (const v of ctx.vehicles) if (v.P.len && Math.abs(v.x - px) + Math.abs(v.z - pz) < 400) rects.push({ x: v.x, z: v.z, dx: Math.sin(v.h), dz: Math.cos(v.h), len: (v.m && v.m.info && v.m.info.L) || v.P.len, hw: v.m && v.m.info ? v.m.info.W / 2 : 0.95 });
      for (const l of busy) l.cars.length = 0;
      busy.length = 0;
      for (const c of cars) {
        const l = c.e && c.x !== 1e5 ? c.e.link : null;
        if (!l) continue;
        c.pos = c.e.ls + c.t;
        if (!l.cars.length) busy.push(l);
        l.cars.push(c);
      }
      nearby = 0;
      frame++;
      blinkT = (blinkT + dt) % 0.8;
      const wet = G.STREET ? G.STREET.U.uWet.value : 0, on = Math.min(1, Math.max(night, wet * 0.55));
      if (G.VEH && G.VEH.U) {
        G.VEH.U.uNight.value = on;
        G.VEH.U.uBlink.value = blinkT < 0.42 ? 1 : 0;
      }
      pools.visible = glows.visible = on > 0.03;
      ownLights(dt, ctx, on);
      for (const c of cars) {
        let e = c.e;
        if (!e) continue;
        if (Math.hypot(c.x - px, c.z - pz) > (c.bike ? 140 : 260)) {
          if ((c.retry = (c.retry || 0) - dt) > 0) continue;
          // בלילה ובגשם פחות רוכבים
          if (c.bike && c.x !== 1e5 && c.rank >= NBIKE * (night > 0.5 ? 0.4 : 1) * (1 - 0.7 * wet)) { quit(c); c.x = c.z = 1e5; }
          if (c.bike && c.rank >= NBIKE * (night > 0.5 ? 0.4 : 1) * (1 - 0.7 * wet)) { c.retry = 2; if (pools.visible) setLights(c, 0); continue; }
          spawn(c, px, pz, true);
          if (c.x === 1e5) {
            if (pools.visible) setLights(c, 0);
            continue;
          }
        }
        e = c.e;
        // מה יש לפנינו? מסתכלים לאורך המסלול (גם בעקומה), לא רק ישר
        let ahead = 99, who = null, still = false, dodge = 0, sv = 99;
        if ((c.id + frame) & (c.bike ? 3 : 1) && c.scan) {
          // סריקת מכשולים בכל תמונה שנייה (חצי מהרכבים בכל פעם); בינתיים ממשיכים עם התוצאה הקודמת
          ahead = c.ahead - c.v * dt;
          who = c.scanWho;
          still = c.still;
          dodge = c.dodge;
          sv = c.sv - c.v * dt;
        } else if (c.ghost <= 0 || c.side) {
          const q = pathAt(c, c.t + 4.5), lx = q.x + q.dz * c.off - c.x, lz = q.z - q.dx * c.off - c.z, ll = Math.hypot(lx, lz) || 1, ux = lx / ll, uz = lz / ll, front = c.len / 2, X0 = c.x, Z0 = c.z;
          for (let i = 0; i < no; i++) {
            const rx = OX[i] - X0;
            if (rx > 26 || rx < -26) continue;
            const rz = OZ[i] - Z0;
            if (rz > 26 || rz < -26) continue;
            const o = obst[i];
            if (o.car === c || (c.ghost > 0 && !o.car)) continue;
            const along = rx * ux + rz * uz;
            if (along <= front * 0.5 || along > 18 + front) continue;
            const lat = Math.abs(rz * ux - rx * uz);
            // רכב ממול בנתיב שלו אינו מכשול
            const facing = o.car && o.car.dx * c.dx + o.car.dz * c.dz < -0.7;
            if (lat > c.hw + o.r + (facing ? -0.25 : o.car ? 0.2 : 0.35)) continue;
            // שניים שחוסמים זה את זה: אחד מוותר, אחרת שניהם תקועים
            if (o.car && o.car.who === c && c.id < o.car.id) continue;
            const a = along - front - o.r;
            if (o.veh && a < sv) sv = a;
            if (a < ahead) {
              ahead = a;
              who = o.car;
              still = !o.car;
              // כמה צריך לסטות כדי לעבור לידו, ולאיזה צד (חיובי = שמאלה)
              if (still) {
                const la = rx * uz - rz * ux, need = c.hw + o.r + 0.5 - Math.abs(la);
                dodge = la > 0 && (!o.veh || need < 0.9 || c.bike) ? -Math.min(need, 2) : Math.min(la > 0 ? c.hw + o.r + 0.5 + la : need, 3.4);
              }
            }
          }
        }
        c.scan = true;
        c.ahead = ahead;
        c.scanWho = who;
        c.still = still;
        c.dodge = dodge;
        c.sv = sv;
        c.stV = still && sv < 60 && sv < ahead + 0.01;
        // מי שלפנינו באותו מקטע: לפי המרחק לאורך הדרך, גם מעבר לעיקול
        const lk = e.link, over = c.len / 2 - c.ax, H0 = c.holds[c.holds.length - 1];
        let vl = who ? Math.max(0, who.v * (who.dx * c.dx + who.dz * c.dz)) : 0;
        const tail = (list, from) => {
          for (const o of list) {
            if (o === c || o.pos < from || (o.pos === from && o.id > c.id) || (o.bike ? o.off < -1 && !(c.bike && c.off < -1) : c.bike && c.off < -1)) continue;
            const g = o.pos - o.ax - o.len / 2 - from - over;
            if (g < ahead) { ahead = g; who = o; vl = o.v; still = false; }
          }
        };
        if (lk) tail(lk.cars, c.pos);
        else if (H0 && H0.m === c.m) tail(H0.m.out.cars, H0.s - H0.m.len);
        // בצומת מסתכלים לאורך המסלול עצמו: איפה הרכב יהיה בעוד כמה מטרים, ומי עומד שם
        let made = false;
        if (!lk || c.holds.length) for (const o of cars) {
          const rx = o.x - c.x, rz = o.z - c.z;
          if (o === c || !o.e || rx > 20 || rx < -20 || rz > 20 || rz < -20) continue;
          // שנינו עצרנו זה בגלל זה: אחד ממשיך
          if (o.who === c && o.v < 0.2 && c.id < o.id) continue;
          if (!made) { trail(c); made = true; }
          let g0 = null;
          for (let i = 0; i < 6; i++) {
            const d = LOOK[i];
            if (d + 1.2 > ahead) break;
            const g = TR[i], ox = o.x - g.x, oz = o.z - g.z, R = (c.len + o.len) / 2 + 1;
            if (ox * ox + oz * oz > R * R) continue;
            const k = gapOf(g, o);
            if (k > 0.02) continue;
            if (g0 === null) g0 = gapOf(c, o);
            if (k > g0 - 0.01) continue;
            ahead = d + 1.2; who = o; still = false;
            vl = Math.max(0, o.v * (o.dx * g.dx + o.dz * g.dz));
            break;
          }
        }
        c.who = ahead < 3 ? who : null;
        c.ahead2 = ahead;
        if (who && who.bike && ahead < 4 && c.idle > 1.5) { c.kb = who; c.kbT = 2; }
        c.kbT = (c.kbT || 0) - dt;
        const vmax = c.bike ? Math.min(c.vmax, e.speed) : c.goal ? Math.min(15, e.speed * 1.2) : e.speed;
        let target = vmax, base = c.bike ? e.edge : 0;
        // רכב עומד בנתיב: מחכים במרחק שמשאיר מקום לעקוף אותו
        if (sv < 40 && sv > 3 && c.ghost <= 0) target = Math.min(target, Math.sqrt(9 * Math.max(0, sv - (c.bus ? 10 : 7.5))));
        // מהירות שממנה עוד אפשר לעצור שני מטרים אחרי מי שלפנינו
        if (ahead < 40) target = Math.min(target, ahead < 2 ? (ahead > 1.2 ? Math.min(vl, 3) : 0) : Math.sqrt(vl * vl + 9 * (ahead - 2)));
        // בין רוכב לרוכב מספיק רווח קטן
        if (c.bike && who && ahead > 0.8) target = Math.max(target, Math.min(vmax, (ahead - 0.8) * 1.2));
        const left = e.len - c.t, turn = c.nx ? bend(e, c.nx) : 0, sharp = Math.abs(turn);
        if (left < 12 && sharp > 0.45) target = Math.min(target, (c.bus ? 4 : 5.2) + Math.max(0, left - c.turnD) * 0.8);
        if (c.pe && c.t < c.turnD && Math.abs(bend(c.pe, e)) > 0.45) target = Math.min(target, c.bus ? 4.5 : 6);
        // הצומת הבא
        const K = lk && lk.end, toEnd = K ? lk.len - c.pos : 99;
        let red = false, yields = false, toStop = 99;
        if (c.bike) {
          // משתלב מהשוליים לנתיב רק אחרי שקיבל זכות מעבר
          if (!lk || c.holds.some((h) => h.K === lk.end && h.s < 0)) base = 0;
          // אוטובוס שפונה צריך את הפינה שלי: עולה רגע על המדרכה
          else if (c.idle > 1 && cars.some((o) => !o.bike && o.blk === c)) base = e.edge - 1.4;
        }
        if (K && toEnd < 34) {
          if (toEnd < 8 + c.len / 2) target = Math.min(target, 8);
          if (!c.m || c.m.link !== lk) { c.m = choose(c, lk); if (e === lk.last) c.nx = c.m ? c.m.seq[0] : null; }
          toStop = toEnd - over - stopLine(lk);
          let H = c.holds.find((h) => h.K === K && h.s < 0);
          // העדפה לתחבורה ציבורית: הרמזור מתקדם מהר יותר אל הירוק של האוטובוס שהשחקן נוסע בו או מחכה לו
          if (c.goal && K.sig && toStop > -1.2 && stateOf(K.sig, axisOf(lk.last)) === 'r') K.sig.offset += dt * 2.5;
          // רמזור: עוצרים לפני קו העצירה כשאדום או צהוב
          if (K.sig && toStop > -1.2 && toStop < 34) { const ax = axisOf(lk.last), g = stateOf(K.sig, ax) === 'g'; (g ? K.sig.came : K.sig.need)[ax] = g ? 1.2 : 0.5; }
          if (K.sig && toStop > -1.2 && stateOf(K.sig, axisOf(lk.last)) !== 'g') {
            red = true;
            // קיבל זכות מעבר והאור התחלף לפני שנכנס: מחזיר אותה
            if (H) { leave(c, H); c.holds.splice(c.holds.indexOf(H), 1); H = null; }
          }
          // קיבל זכות ולא נכנס (משהו חוסם אותו): מוותר עליה לזמן קצר, אחרים עוברים בינתיים
          if (H && c.idle > 2 && sigClock - c.got > 2.5 && toStop > -0.8) { leave(c, H); c.holds.splice(c.holds.indexOf(H), 1); H = null; c.shy = 1.2; }
          c.shy = (c.shy || 0) - dt;
          // מי שנדחה שואל שוב כמה פעמים בשנייה, לא בכל תמונה
          const again = c.no && c.no !== 'red' && c.v < 0.3 && (c.askT = (c.askT || 0) - dt) > 0;
          if (!again) c.no = red ? 'red' : '';
          if (!again && !red && !H && c.m && toStop < 11) {
            c.askT = 0.14;
            const left = e.len - c.t, free = e !== lk.last || left > c.turnD + 0.2;
            c.no = c.shy > 0 ? 'shy' : ask(c, c.m, toEnd) || (c.gave > 14 || polite(c, c.m) ? '' : 'turn');
            if (c.no === 'turn') c.gave = (c.gave || 0) + 0.14;
            // מחכה כבר הרבה: פונה לרחוב אחר שהדרך אליו פנויה, כמו נהג שמתייאש מהפקק
            if (c.no && c.idle > (c.goal ? 40 : 7) && c.shy <= 0 && toStop < 3 && free && c.no !== 'line')
              for (const m of usable(lk, c.cls)) {
                if (m === c.m || m.out.trap || m.back || (m.out.end && m.out.len < c.len + stopLine(m.out) + 4) || ask(c, m, toEnd)) continue;
                c.m = m;
                if (e === lk.last) c.nx = m.seq[0];
                c.no = '';
                break;
              }
            if (!c.no) enter(c, c.m, toEnd);
          }
          if (c.no) {
            yields = !red;
            target = toStop < 0.4 ? 0 : Math.min(target, Math.sqrt(9 * (toStop - 0.3)));
          }
        } else c.no = '';
        // אוטובוס בתחנה: נצמד למדרכה, עוצר, מחכה לנוסעים וממשיך
        c.dwell = 0;
        if (c.bus && e.stops) for (const s of e.stops) {
          const g = s.t + c.ax - c.t;
          if (c.did === s || g < -3 || g > 30) continue;
          base = -G.clamp(e.w / 2 - e.L - c.hw - 0.4, 0, e.sp ? 3.6 : 2.4);
          if (g > 0.25 && !(c.at === s)) { target = Math.min(target, Math.sqrt(4.5 * g) + 0.25); continue; }
          if (c.at !== s) { c.at = s; c.stay = c.rider ? 4.5 : 7 + rnd() * 3; }
          target = 0;
          yields = true;
          c.idle = 0;
          c.dwell = c.stay;
          if (c.v < 0.05 && !c.keep && (c.stay -= dt) <= 0) { c.did = s; c.at = null; c.dwell = 0; }
        }
        if (c.ghost > 0) target = Math.min(target, 4.5);
        const v0 = c.v;
        c.v = c.v < target ? Math.min(target, c.v + 4 * dt) : Math.max(target, c.v - 10 * dt);
        if (c.wait > 0) {
          c.wait -= dt;
          c.v = 0;
        }
        // מישהו עומד ממש מולנו (גם אם זכות הקדימה לא ברורה): עוצרים לפניו
        if (c.v > 0) for (const o of cars) {
          const rx = o.x - c.x, rz = o.z - c.z;
          if (o === c || !o.e) continue;
          if (rx > 14 || rx < -14 || rz > 14 || rz < -14 || rx * c.dx + rz * c.dz < 0) continue;
          const k = gapOf(peek(c, 0.3 + c.v * 0.12, c.off), o);
          if (k < 0.03 && k < gapOf(c, o) - 0.002) {
            // נוסעים באותו כיוון והוא מהיר ממני — אין צורך לעצור
            if (o.v > c.v && o.dx * c.dx + o.dz * c.dz > 0.9) continue;
            c.v = 0;
            target = 0;
            c.blk = o;
            c.blkT = 0.4;
            break;
          }
        }
        if ((c.blkT = (c.blkT || 0) - dt) < 0) c.blk = null;
        // אור בלם: מאט ממש, או עומד
        const braking = c.v < v0 - 1.2 * dt || c.v < 0.15 ? 1 : 0;
        c.brk = dt > 0.0005 ? G.moveToward(c.brk, braking, dt * (braking ? 12 : 5)) : c.brk;
        c.idle = c.v < 0.3 && !c.dwell ? c.idle + dt : 0;
        c.stuck = c.v < 0.3 && still && ahead < 3 && !red ? c.stuck + dt : 0;
        // נעולים זה מול זה: מי שעוד לא נכנס לצומת נסוג מטר־שניים ומפנה
        const jam = c.blk || (c.idle > 4 && ahead < 2.2 && who && (who.blk === c || who.scanWho === c || who.who === c || (c.idle > 6 && who.e && who.e.link && who.e.link !== e.link && who.no)) ? who : null);
        if (jam && c.idle > 2.5 && !(e.link && jam.e && jam.e.link === e.link)) {
          const o = jam;
          if (!(o.back > 0 || o.wait > 0)) for (const q of [o.holds && !o.holds.length ? o : null, c.holds.length ? null : c, o.holds ? o : null, c]) if (q) { const d = canBack(q, 1.5) ? 1.5 : canBack(q, 0.7) ? 0.7 : 0; if (d) { q.back = d; break; } }
        }
        const rx0 = c.x - px, rz0 = c.z - pz, far = Math.hypot(rx0, rz0), unseen = ctx.vx === undefined ? far > 90 : far > 150 || (far > 14 && rx0 * ctx.vx + rz0 * ctx.vz < 0);
        // פקק שלא נפתר, במקום שלא רואים: הרכב ממשיך ברחוב אחר
        // האוטובוס של השחקן נעול מול רכב אחר: הרכב האחר מפנה את הדרך
        if (c.goal && K && c.m && c.no && (c.idle > 2.5 || red)) { const q = K.prio || (K.prio = {}); q.c = c; q.link = lk; q.out = c.m.out; q.till = sigClock + 0.6; q.all = c.idle > 12 && !red; }
        if (c.goal && c.idle > 9 && !red) {
          const o = c.blk || (ahead < 4 ? who : null) || (T_who(c));
          if (o && o.model && !o.rider && (o.idle > 6 || c.idle > 16)) { spawn(o, px, pz, true); c.idle = 4; }
        }
        // חוסם את השחקן ונעול מולו: מפנה לו את הדרך
        if (mineIdle > 5 && (c.idle > 5 || c.sT > 7) && !red && !c.rider && !c.goal && !c.dwell && far < (c.bus ? 14 : 11)) {
          const fx = Math.sin(mine.h), fz = Math.cos(mine.h), al = rx0 * fx + rz0 * fz, la = Math.abs(rx0 * fz - rz0 * fx);
          if (al > 0 && la < 4.5) { c.idle = c.sT = 0; spawn(c, px, pz, true); continue; }
        }
        // לא התקדם שלושה מטרים כבר חצי דקה (גם אם הוא זוחל קדימה ואחורה): אותו דבר
        if (c.dwell || c.keep || !c.sx || Math.abs(c.x - c.sx) + Math.abs(c.z - c.sz) > 3) { c.sx = c.x; c.sz = c.z; c.sT = 0; }
        else c.sT += dt;
        if ((c.idle > (unseen ? 14 : far > 70 ? 30 : 70) || c.sT > (unseen ? 22 : far > 45 ? 32 : 60)) && !c.goal && !c.rider) {
          c.idle = 0;
          c.sT = 0;
          spawn(c, px, pz, true);
          continue;
        }
        // מכשול עומד (רכב חונה, השחקן): סוטים ימינה מיד אם אפשר, או עוקפים משמאל כשהנתיב הנגדי פנוי
        if (still && ahead < (c.stV ? 15 : 8) && c.ghost <= 0 && !red &&
          // השחקן רק מחכה ברמזור או בתור: עומדים מאחוריו, לא עוקפים ונתקעים לידו
          !(mine && mineIdle < 7 && !c.bike && Math.hypot(mine.x - c.x, mine.z - c.z) < 24) && (c.stV || c.stuck > 2.5 || ahead > 3)) {
          const free = dodge < 0 || c.stuck > 12 || !cars.some((o) => {
            const rx = o.x - c.x, rz = o.z - c.z, al = rx * c.dx + rz * c.dz, la = rx * c.dz - rz * c.dx;
            return o !== c && al > -4 && al < 34 && la > 0.8 && la < 5.5 && !(o.v < 0.2 && o.dx * c.dx + o.dz * c.dz > 0.5);
          });
          if (free) {
            c.ghost = 4.5;
            c.side = c.off + dodge;
            if (Math.abs(c.side) < 0.05) c.side = 0.05;
            // צמוד מדי בשביל לצאת: קודם קצת אחורה
            if (ahead < 5) retreat(c, 3, 4);
          }
        }
        // לא הצלחתי לצאת מאחוריו: קצת אחורה וסטייה גדולה יותר
        if (c.ghost > 0 && c.side && c.blk && !c.blk.model && c.idle > 1.5 && !(c.back > 0) && retreat(c, 3, 4) && c.back > 0) { c.side += Math.sign(c.side) * 0.4; c.idle = 0; }
        // עוד לא עברתי את הרכב העומד: לא חוזרים לנתיב
        if (c.ghost > 0 && c.side) for (const o of rects) {
          const rx = o.x - c.x, rz = o.z - c.z, al = rx * c.dx + rz * c.dz;
          if (Math.abs(rx * c.dz - rz * c.dx) < 4 && al > -(c.len + o.len) / 2 - 1.5 && al < 14) { c.ghost = Math.max(c.ghost, 1.3); break; }
        }
        c.ghost -= dt;
        let step = 0;
        if (c.back > 0) {
          const d = Math.min(c.back, 1.3 * dt), q = pathAt(c, c.t - d - c.wb), rx = q.x + q.dz * c.off, rz = q.z - q.dx * c.off;
          c.v = 0;
          c.back -= d;
          if (c.t - d < 0.1 || !canStep(c, -d)) c.back = 0;
          else {
            c.t -= d;
            for (const h of c.holds) h.s -= d;
            // הגב חוזר אל קו הנסיעה, לאט
            c.rx += G.clamp(rx - c.rx, -2 * d, 2 * d);
            c.rz += G.clamp(rz - c.rz, -2 * d, 2 * d);
          }
          if (c.back <= 0 && !(c.ghost > 0)) c.wait = 2;
          place(c);
        } else {
          let off = G.moveToward(c.off, c.ghost > 0.8 ? c.side : base, dt * Math.min(2.4, c.v * (c.ghost > 0 && c.side ? 0.75 : 0.6) + (c.bike ? 0.3 : 0)));
          step = c.v * dt;
          // הכלל שאין לו יוצא מן הכלל: רכב לא נכנס לתוך רכב
          if (step > 0 || off !== c.off) {
            // רוכב עומד שזז הצידה: כל האופניים זזים, לא רק החזית
            const sl = c.bike && step < 0.01 ? off - c.off : 0, sx = c.dz * sl, sz = -c.dx * sl;
            c.rx += sx; c.rz += sz;
            let o = bump(c, step, off);
            // מישהו לידי מפריע לזוז הצידה: ממשיכים ישר
            if (o && step > 0 && off !== c.off && !bump(c, step, c.off)) { o = null; off = c.off; }
            if (o) {
              c.rx -= sx; c.rz -= sz;
              step = 0;
              off = c.off;
              c.v = 0;
              c.blk = o;
              c.blkT = 0.4;
            }
          }
          c.off = off;
          c.t += step;
          for (let i = c.holds.length - 1; i >= 0; i--) {
            const h = c.holds[i];
            h.s += step;
            // כל הרכב כבר ביציאה: הצומת פנוי
            if (h.s > h.m.len + c.len + 6.5) {
              leave(c, h);
              c.holds.splice(i, 1);
            }
          }
          let guard = 0, gone = false;
          while (c.t > c.e.len && guard++ < 6) {
            const n = c.nx || follow(c);
            if (!n) {
              gone = true;
              break;
            }
            c.t -= c.e.len;
            c.pe = c.e;
            c.e = n;
            c.nx = follow(c);
          }
          if (gone) {
            spawn(c, px, pz, true);
            continue;
          }
          place(c);
        }
        q4.setFromAxisAngle(UP, c.h);
        p3.set(c.x, 0, c.z);
        m4.compose(p3, q4, s3);
        if (!c.sig) c.im.setMatrixAt(c.idx, m4);
        if (c.sig) {
          c.roll = (c.roll + step / c.info.wr) % (Math.PI * 2);
          const l2 = c.e.len - c.t, b2 = c.nx ? bend(c.e, c.nx) : 0, b1 = c.pe && c.t < c.turnD ? bend(c.pe, c.e) : 0, b = Math.abs(b1) > 0.6 ? b1 : l2 < 28 && Math.abs(b2) > 0.6 ? b2 : c.ghost > 0 ? c.side : 0;
          c.sg = b ? Math.sign(b) : 0;
        }
        if (pools.visible) setLights(c, on);
        if (c.v > 2 && !c.bike && Math.hypot(c.x - px, c.z - pz) < 45) nearby++;
      }
      // רק רכבים שיכולים להופיע בתמונה (או להטיל בה צל) נשלחים לכרטיס המסך
      for (const im of IMS) {
        const list = im.userData.cars;
        if (!list || !list[0].sig) continue;
        let k = 0;
        for (const c of list) {
          const rx = c.x - px, rz = c.z - pz, D = Math.hypot(rx, rz);
          if (D > 270 || (D > 70 && ctx.vx !== undefined && rx * ctx.vx + rz * ctx.vz < D * 0.4)) continue;
          im.setMatrixAt(k, m4.compose(p3.set(c.x, 0, c.z), q4.setFromAxisAngle(UP, c.h), s3));
          im.setColorAt(k, col.set(c.tint));
          c.sig.setXYZW(k++, c.brk, c.sg, c.roll, c.steer);
        }
        im.count = k;
        im.instanceColor.needsUpdate = true;
      }
      for (const im of IMS) im.instanceMatrix.needsUpdate = true;
      for (const s of SIGS) s.needsUpdate = true;
      if (pools.visible) {
        pools.instanceMatrix.needsUpdate = pools.instanceColor.needsUpdate = true;
        glowGeo.attributes.iPos.needsUpdate = glowGeo.attributes.aDir.needsUpdate = glowGeo.attributes.aCol.needsUpdate = true;
      }
    }
    return {
      cars,
      edges,
      links,
      dbg: { zones, pathPts, stopLine, links4, usable, gapOf },
      why(c) { // לבדיקות: שרשרת הסיבות לעמידה
        const out = [], seen = new Set();
        for (let q = c; q && !seen.has(q) && out.length < 14; ) {
          seen.add(q);
          if (!q.model) { out.push('RECT'); break; }
          const l = q.e.link;
          out.push([q.id, ['c', 'T', 'B', 'k'][q.cls], Math.round(q.x), Math.round(q.z), q.no + (q.no === 'line' ? q.why : ''), 'v' + q.v.toFixed(1), 'i' + q.idle.toFixed(0), q.blk ? 'BLK' : '', q.still ? 'still' : '', 'a' + (q.ahead2 || 0).toFixed(1), l ? 'r' + (l.len - q.pos).toFixed(1) + '/' + (l.stop || 0).toFixed(1) : 'in', q.holds.map((h) => 'h' + h.s.toFixed(1) + '/' + h.m.len.toFixed(0)).join('+'), q.back > 0 ? 'back' : '', q.wait > 0 ? 'wait' : ''].filter(Boolean).join(' '));
          let n = q.blk || (q.ahead2 < 4 ? q.who || q.scanWho : null);
          if (!n && q.no === 'cross') { const h = l.end.holds.find((h) => h.c !== q && zones(q.m, h.m).some((z) => h.s <= z.b1 + 0.4)); n = h && h.c; }
          if (!n && q.no === 'space') n = q.m.out.cars.filter((o) => !o.bike).sort((a, b) => a.pos - b.pos)[0] || (l.end.holds.find((h) => h.m.out === q.m.out) || {}).c;
          if (!n && q.no === 'line') n = l.cars.filter((o) => o.pos > q.pos).sort((a, b) => a.pos - b.pos)[0];
          q = n;
        }
        if (seen.size && out.length < 14) out.push('END');
        return out;
      },
      // לבדיקות: הצבת רכב על קטע מסוים
      putCar: drop,
      // לנסיעה באוטובוס (js/busride.js)
      bus: {
        stops: [].concat(...edges.map((e) => e.stops || [])),
        call,
        send,
        ahead,
        // לאן אפשר להגיע מכאן: [תחנה, מרחק]
        from(s, max) {
          const go = (l, pos) => {
            const out = [];
            if (l) for (const [q, n] of reach(l, pos, max)) for (const o of linkStops(q)) if (o !== s && (n.m || stopPos(o) > pos)) out.push([o, n.d + stopPos(o)]);
            return out;
          };
          const out = go(s.e.link, stopPos(s));
          if (out.length > 2) return out;
          // תחנה אחרונה, הרחוב יוצא מהמפה: האוטובוס מסתובב וחוזר מהצד השני של הכביש
          const e = edges.find((q) => q.from === s.e.to && q.to === s.e.from && q.link && q.link !== s.e.link), t = e ? e.len - s.t : 0, back = e ? go(e.link, e.ls + t) : out;
          if (back.length <= out.length) return out;
          s.rev = { e, t };
          return back;
        },
        turn(c, s) {
          for (const o of cars) if (o !== c && o.e && Math.hypot(o.x - s.x, o.z - s.z) < 30) { quit(o); o.x = o.z = 1e5; o.goal = null; o.retry = 1; }
          drop(c, s.rev.e, s.rev.t);
        },
        // קפיצה קדימה: האוטובוס עומד כבר בתחנה, והדרך סביבו פנויה
        jump(c, s) {
          for (const o of cars) if (o !== c && o.e && Math.hypot(o.x - s.x, o.z - s.z) < 45) { quit(o); o.x = o.z = 1e5; o.goal = null; o.retry = 1; }
          drop(c, s.e, Math.max(0.5, s.t - 2));
          c.goal = s;
          c.plan = new Map();
        },
        free(c) { c.goal = c.plan = null; c.keep = c.rider = false; },
      },
      update,
      // רמזורים דולקים סביב נקודה: [x, גובה, z, צבע] של הראש שפונה אליה
      sigNow: (x, z, r) => signals.filter((s) => s.grp.visible && Math.hypot(s.px - x, s.pz - z) < r).map((s) => { const k = stateOf(s, Math.abs(s.pz - z) >= Math.abs(s.px - x) ? 0 : 1); return [s.px, 3.4 + (k === 'r' ? 0.3 : k === 'y' ? 0 : -0.3), s.pz, k]; }),
      signals: signals.map((s) => ({ x: s.n.x, z: s.n.z })),
      // אדום להולך רגל: ליד רמזור, והכביש שהוא עומד לחצות (בכיוון dx,dz) עדיין לא באדום
      pedRed(x, z, dx, dz) {
        for (const s of signals) if (s.grp.visible && Math.abs(s.n.x - x) + Math.abs(s.n.z - z) < 24 && Math.hypot(s.n.x - x, s.n.z - z) < 17) return stateOf(s, Math.abs(dx) > Math.abs(dz) ? 0 : 1) !== 'r';
        return false;
      },
      get nearby() {
        return nearby;
      },
      // עיגולי התנגשות לרכבים קרובים לשחקן
      obstacles(out) {
        for (const c of cars) {
          if (!c.e || Math.hypot(c.x - player.x, c.z - player.z) > 40) continue;
          if (c.bike) { out.push({ x: c.x, z: c.z, r: 0.5 }); continue; }
          const offs = c.bus ? [-3.8, -1.3, 1.3, 3.8] : c.len > 5.5 ? [-2.2, 0, 2.2] : [-1.2, 1.2];
          for (const k of offs) out.push({ x: c.x + c.dx * k, z: c.z + c.dz * k, r: c.bus || c.len > 5.5 ? 1.25 : 0.95 });
        }
        return out;
      },
      // התנגשות ברכב: הנהג עוצר וצופר
      bumped(v) {
        let best = null, bd = 6;
        for (const c of cars) {
          const d = Math.hypot(c.x - v.x, c.z - v.z);
          if (d < bd) {
            bd = d;
            best = c;
          }
        }
        if (best) {
          best.wait = 2.5;
          setTimeout(() => (best.bike && A.bell ? A.bell() : A.beep()), 250);
        }
      },
    };
  };
})();
