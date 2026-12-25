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
        if (rg >= 0) a.out.push({ from: a, to: b, len, w: r.w, speed: rg ? 7 : speed, ring: !!rg });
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
      const sig = { n, offset: rnd() * 16, heads: [], grp: new T.Group() };
      scene.add(sig.grp);
      n.signal = sig;
      signals.push(sig);
      // עמוד בפינה, עם ראש לכל ציר
      const e0 = inc.find((e) => e.speed > 9) || inc[0];
      const dx = (e0.to.x - e0.from.x) / e0.len, dz = (e0.to.z - e0.from.z) / e0.len;
      const px = n.x - dz * (e0.w / 2 + 1.0) - dx * (e0.w / 2 + 1.5), pz = n.z + dx * (e0.w / 2 + 1.0) - dz * (e0.w / 2 + 1.5);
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
        if (e.len < 9) continue;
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
    function updateSignals(dt) {
      sigClock += dt;
      // רמזורים רחוקים מוסתרים (בעיר גדולה יש מאות)
      if ((sigVisT -= dt) <= 0) {
        sigVisT = 0.5;
        for (const s of signals) {
          const on = (s.grp.visible = Math.hypot(s.n.x - player.x, s.n.z - player.z) < 260);
          // רמזור רחוק יוצא מהסצנה לגמרי: מאות רמזורים הם אלפי עצמים שהמנוע עובר עליהם בכל תמונה
          if (on !== !!s.grp.parent) on ? scene.add(s.grp) : scene.remove(s.grp);
        }
      }
      for (const s of signals)
        if (s.grp.visible)
        for (const ax of [0, 1]) {
          const st = stateOf(s, ax), L = s.heads[ax];
          for (const k of ['r', 'y', 'g']) L[k].color.setHex(k === st ? lampOn[k] : lampOff[k]);
        }
    }

    // צומת אמיתי: שלושה כיוונים ומעלה. occ — הרכבים שקיבלו זכות מעבר ועוד לא פינו אותו
    for (const n of N) {
      n.deg = new Set((n.inc || []).map((e) => e.from).concat(n.out.map((e) => e.to))).size;
      n.occ = [];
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
    const NCAR = touchDev ? 36 : 44, NBUS = touchDev ? 3 : 4;
    const COLS = [0xc0392b, 0x2980b9, 0x16a085, 0xf39c12, 0x8e44ad, 0x7f8c8d, 0xecf0f1, 0x2c3e50, 0xbdc3c7, 0x34495e, 0xd35400, 0xf5f5f5, 0x1a1a1a, 0x95a5a6];
    const col = new T.Color();
    const cars = [];
    const IMS = [], SIGS = [];
    // מודלים אמיתיים (data/vehicles.js): כל דגם — InstancedMesh אחד; צבע המופע צובע רק את גוף הרכב
    const useVeh = !!(G.VEH && G.VEH.has('r_bus') && G.CAR_MODELS);
    if (useVeh) {
      const POOL = G.CAR_MODELS.concat(['q_taxi', 'q_taxi', 'r_truck']);
      for (let i = 0; i < NCAR + NBUS; i++) {
        const bus = i >= NCAR, model = bus ? 'r_bus' : POOL[(rnd() * POOL.length) | 0];
        const tint = bus ? 0x2e9d5f : model === 'q_taxi' ? 0xf5c518 : model === 'r_truck' ? [0xf2f2ee, 0x2c3e50, 0xc0392b][(rnd() * 3) | 0] : COLS[(rnd() * COLS.length) | 0];
        cars.push({ bus, model, tint, e: null, t: 0, v: 0, x: 0, z: 0, h: 0, stuck: 0, ghost: 0, wait: 0, len: G.VEH.info(model).L, info: G.VEH.info(model) });
      }
      const byModel = {};
      let nBus = 0;
      for (const c of cars) {
        // לכל אוטובוס מספר קו משלו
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
      c.turnD = c.bus ? 10 : c.len > 5.5 ? 7.5 : c.bike ? 4.2 : 5.5;
      c.roll = c.steer = c.off = c.brk = c.side = 0;
      c.holds = [];
    });

    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), p3 = new T.Vector3(), s3 = new T.Vector3(1, 1, 1), sc = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    // ---------- מיקום והצבה ----------
    const lane = (e) => G.clamp(e.w / 4, 1.1, 1.8);
    for (const e of edges) {
      e.dx = (e.to.x - e.from.x) / e.len;
      e.dz = (e.to.z - e.from.z) / e.len;
      e.L = lane(e);
      // ברחוב שחונים בו: הנתיב צמוד יותר לאמצע, כך שעוברים ליד הרכבים החונים ולא דרכם
      if (!e.ring && e.speed < 10 && W.parkOff) e.L = Math.min(e.L, W.parkOff(e.w) - 2.05);
      e.h = Math.atan2(e.dx, e.dz);
      // קטע קצר בתוך צומת (בין שני מסלולים של שדרה): לא עוצרים בו, מפנים את הצומת
      e.inner = !e.ring && e.len < 18 && e.from.deg > 2 && e.to.deg > 2;
    }
    // רוכבים: צמוד לשפת הכביש; ברחוב עם חניה — לצד הרכבים החונים, רחוק מדלת נפתחת
    for (const e of edges) e.edge = e.ring ? 0 : -Math.max(0, (e.speed < 10 && W.parkOff ? W.parkOff(e.w) - 1.55 : e.w / 2 - 0.55) - e.L);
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
      // קו עצירה: רחוק מספיק כדי שמי שחוצה או פונה בצומת יעבור לפני הממתינים, גם כשהרחובות נפגשים באלכסון
      for (const n of N) {
        if (n.deg < 3) continue;
        for (const e of n.inc || []) {
          let need = 0;
          const ex = n.x - e.dz * e.L, ez = n.z + e.dx * e.L, chk = (x, z, dx, dz) => {
            const rx = x - ex, rz = z - ez, back = -(rx * e.dx + rz * e.dz), lat = Math.abs(rx * e.dz - rz * e.dx);
            const dot = dx * e.dx + dz * e.dz;
            // רכב ממול בנתיב שלו לא מפריע; מי שחוצה באלכסון צריך גם מקום לחרטום
            if (back > need && back < 13 && lat < (dot < -0.93 ? 1.6 : 2.9) && dot < 0.8) need = back;
          };
          if (!e.ring && !e.inner) for (const a of n.inc) if (a !== e) for (const o of n.out) {
            if (o.to === a.from || o.to === e.from) continue;
            const d = turnLen(probe, a, o);
            for (let u = 0; u <= 1; u += 0.1) { const p = bez(a, o, d, u); chk(p.x, p.z, p.dx, p.dz); }
            // ההמשך, גם דרך קטעים קצרצרים של עיקול
            let q = o, left = 16;
            for (let g = 0; g < 4 && left > 0 && q; g++) {
              for (let t = 0; t < Math.min(q.len, left); t += 1.5) chk(q.from.x + q.dx * t - q.dz * q.L, q.from.z + q.dz * t + q.dx * q.L, q.dx, q.dz);
              left -= q.len;
              const f = q;
              q = q.to.out.filter((z) => z.to !== f.from).sort((A, B) => Math.abs(G.wrapAngle(A.h - f.h)) - Math.abs(G.wrapAngle(B.h - f.h)))[0];
            }
          }
          e.stopD = need ? Math.min(need + 2.4, e.len < 16 ? 11 : Math.max(6, e.len - 8)) : 0;
        }
      }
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
    // האם רכב שיתקדם עוד מעט ייכנס לתוך רכב אחר? (שני מלבנים מסובבים)
    function hits(a, b, adv, m) {
      const dx = b.x - a.x - a.dx * adv, dz = b.z - a.z - a.dz * adv, la = a.len / 2 + m, wa = a.hw + m, lb = b.len / 2, wb = b.hw;
      const c = Math.abs(a.dx * b.dx + a.dz * b.dz), s = Math.abs(a.dx * b.dz - a.dz * b.dx);
      return Math.abs(dx * a.dx + dz * a.dz) < la + lb * c + wb * s && Math.abs(dx * a.dz - dz * a.dx) < wa + lb * s + wb * c
        && Math.abs(dx * b.dx + dz * b.dz) < lb + la * c + wa * s && Math.abs(dx * b.dz - dz * b.dx) < wb + la * s + wa * c;
    }
    // אינדקס קטעים לפי משבצות של 200 מטר — כדי למצוא מהר קטע ליד השחקן גם בעיר גדולה
    const egrid = new Map();
    for (const e of edges) {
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
      return out.length ? out : edges;
    }
    const leave = (c, n) => {
      const i = n.occ.indexOf(c);
      if (i >= 0) n.occ.splice(i, 1);
    };
    function spawn(c, px, pz, far) {
      const near = edgesNear(px, pz);
      for (const h of c.holds) leave(c, h.n);
      c.holds.length = 0;
      c.pe = c.nx = c.n2 = null;
      c.off = c.ghost = c.stuck = c.brk = c.idle = 0;
      c.queue = 0;
      c.jam = c.scan = false;
      c.who = null;
      // אוטובוס: קודם מנסים רחוב שיש בהמשכו תחנה
      const line = c.bus ? near.filter((e) => e.stops) : [];
      for (let k = 0; k < 40; k++) {
        const e = line.length && k < 15 ? line[(rnd() * line.length) | 0] : near[(rnd() * near.length) | 0];
        const d = Math.hypot(e.from.x - px, e.from.z - pz);
        if (d > (far ? 70 : 15) && d < (c.bike ? 125 : 230) && (!c.bus || e.speed > 9) && (!c.bike || (e.w < 12 && !e.ring && !e.inner))) {
          c.e = e;
          c.t = rnd() * (line.length && k < 15 ? Math.max(1, e.stops[0].t - 12) : e.len);
          c.v = e.speed * 0.6;
          place(c, true);
          // שני אוטובוסים צמודים נתקעים זה בזה בכיכרות
          if (c.bus && k < 30 && cars.some((o) => o !== c && o.bus && o.e && Math.hypot(o.x - c.x, o.z - c.z) < 130)) continue;
          // לא מציבים רכב על רכב אחר
          if (cars.some((o) => o !== c && o.e && Math.hypot(o.x - c.x, o.z - c.z) < (o.len + c.len) / 2 + 3)) continue;
          c.nx = nextEdge(c);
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
      c.e = edges[(rnd() * edges.length) | 0];
      c.t = 0;
      place(c, true);
      c.nx = nextEdge(c);
    }
    const bend = (a, b) => G.wrapAngle(b.h - a.h);
    function nextEdge(c, e) {
      e = e || c.e;
      const at = e.to, back = e.from;
      let opts = at.out.filter((o) => o.to !== back);
      // אוטובוס: בלי פניות חדות, ומעדיף רחובות ראשיים
      if (c.bus) {
        const wide = opts.filter((o) => Math.abs(bend(e, o)) < 1.9), main = wide.filter((o) => o.speed > 9 || o.ring), st = main.filter((o) => o.stops);
        if (st.length && !e.ring && rnd() < 0.35) return st[0];
        if (main.length) opts = main;
        else if (wide.length) opts = wide;
      }
      if (!opts.length) opts = at.out;
      if (!opts.length) return null;
      // בכיכר יוצאים באחת היציאות הראשונות ולכל המאוחר ברביעית; קודם רוב הרכבים הסתובבו בה סיבובים שלמים וסתמו אותה
      if (e.ring) {
        const exits = opts.filter((o) => !o.ring);
        if (exits.length && (rnd() < 0.5 || (c.laps = (c.laps || 0) + 1) > 3)) return exits[(rnd() * exits.length) | 0];
      } else c.laps = 0;
      // מעדיפים להמשיך ישר, אבל לפעמים פונים
      opts.sort((a, b) => Math.abs(bend(e, a)) - Math.abs(bend(e, b)));
      return rnd() < 0.55 ? opts[0] : opts[(rnd() * opts.length) | 0];
    }
    // האם שני רכבים מתנגשים בצומת? לא — אם באו מאותו כיוון, או זה מול זה בלי פנייה שמאלה
    function crosses(a, b, o) {
      if (o.from === a) return false;
      if (o.to === b) return true;
      return !(a.dx * o.from.dx + a.dz * o.from.dz < -0.7 && bend(a, b) < 0.5 && bend(o.from, o.to) < 0.5);
    }
    let mine = null; // הרכב שהשחקן נוהג בו עכשיו
    function askNode(c, n, E, X) {
      if (c.holds.some((h) => h.n === n)) return true;
      // בתוך הכיכר יש זכות קדימה; הנכנסים אליה ממתינים למי שכבר מתקרב מתוכה
      // (מי שמחכה כבר כמה שניות משתלב ברווח קטן יותר — אחרת כיכר עמוסה מרעיבה את הכניסות אליה)
      const gap = (c.idle || 0) > 5 ? 36 : 100;
      if (!E.ring && X && X.ring)
        for (const o of cars) if (o !== c && o.e && o.e.ring && !(o.nx && !o.nx.ring)) { // מי שיוצא מהכיכר לפני הכניסה הזו לא מפריע
          const rx = n.x - o.x, rz = n.z - o.z, d = rx * rx + rz * rz;
          if (d < gap && rx * o.dx + rz * o.dz > -o.len / 2) return false;
        }
      // וגם לשחקן שכבר נוסע בתוך הכיכר
      if (!E.ring && X && X.ring && mine) {
        const rx = n.x - mine.x, rz = n.z - mine.z;
        if (Math.abs(mine.v) > 1 && rx * rx + rz * rz < gap && rx * Math.sin(mine.h) + rz * Math.cos(mine.h) > 0) return false;
      }
      // לא נכנסים לצומת אם אין לאן לצאת ממנו
      if (X && cars.some((o) => o !== c && o.e === X && (X.ring ? o.v < 0.3 && o.t < 4 : o.v < 1.5 && (X.inner || o.t < c.len + o.len * 0.8 + 2)))) return false;
      // היציאה מתעקלת אחרי כמה מטרים: מי שעומד מעבר לעיקול סוגר גם את הצומת
      if (X && X.len < 14 && X.to.deg === 2 && cars.some((o) => o !== c && o.e && o.e.from === X.to && o.e.to !== X.from && o.v < 1.5 && X.len + o.t < c.len + o.len * 0.8 + 2)) return false;
      if (!E.ring && !E.inner) for (const o of n.occ) {
        const h = o.holds.find((q) => q.n === n);
        if (X && X.ring && h && h.s < 0 && (o.x - n.x) ** 2 + (o.z - n.z) ** 2 >= gap) continue;
        if (h && X && crosses(E, X, h)) return false;
      }
      // מי שלפניו באותו נתיב עוד לא קיבל זכות: לתפוס את הצומת מאחוריו רק היה חוסם את כל השאר
      if (!c.bike && c.scanWho && c.ahead < 9 && !c.scanWho.bike && c.scanWho.e === c.e && c.scanWho.holds && !c.scanWho.holds.some((h) => h.n === n)) return false;
      n.occ.push(c);
      c.got = sigClock;
      c.holds.push({ n, from: E, to: X, s: -1 });
      return true;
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
    let nearby = 0, blinkT = 0, frame = 0;
    // מיקומי המכשולים והרכבים גם במערכים שטוחים: רוב הזוגות רחוקים ונפסלים בלי לגעת באובייקטים
    const obst = [], OX = new Float64Array(1024), OZ = new Float64Array(1024);
    function update(dt, ctx) {
      updateSignals(dt);
      const px = ctx.px, pz = ctx.pz;
      // מכשולים כעיגולים קטנים לאורך כל רכב (ולא עיגול אחד ענק) — כך אוטובוס שפונה לא חוסם רחוב שלם
      let no = 0;
      const put = (x, z, r, car) => {
        const o = obst[no] || (obst[no] = {});
        no++;
        OX[no - 1] = o.x = x;
        OZ[no - 1] = o.z = z;
        o.r = r;
        o.car = car;
      };
      mine = (ctx.driving && ctx.vehicles.find((v) => Math.abs(v.x - px) + Math.abs(v.z - pz) < 0.05)) || null;
      if (!ctx.driving) put(px, pz, 0.5, null);
      for (const v of ctx.vehicles) {
        if (Math.abs(v.x - px) + Math.abs(v.z - pz) > 400) continue;
        const fx = Math.sin(v.h), fz = Math.cos(v.h);
        for (const k of v.P.offs) put(v.x + fx * k, v.z + fz * k, v.P.r, null);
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
          if (c.bike && c.x !== 1e5 && c.rank >= NBIKE * (night > 0.5 ? 0.4 : 1) * (1 - 0.7 * wet)) { for (const h of c.holds) leave(c, h.n); c.holds.length = 0; c.x = c.z = 1e5; }
          if (c.bike && c.rank >= NBIKE * (night > 0.5 ? 0.4 : 1) * (1 - 0.7 * wet)) { c.retry = 2; if (pools.visible) setLights(c, 0); continue; }
          spawn(c, px, pz, true);
          if (c.x === 1e5) {
            if (pools.visible) setLights(c, 0);
            continue;
          }
        }
        e = c.e;
        // מה יש לפנינו? מסתכלים לאורך המסלול (גם בעקומה), לא רק ישר
        let ahead = 99, who = null, still = false, dodge = 0;
        if ((c.id + frame) & (c.bike ? 3 : 1) && c.scan) {
          // סריקת מכשולים בכל תמונה שנייה (חצי מהרכבים בכל פעם); בינתיים ממשיכים עם התוצאה הקודמת
          ahead = c.ahead - c.v * dt;
          who = c.scanWho;
          still = c.still;
          dodge = c.dodge;
        } else if (c.ghost <= 0 || c.side) {
          const q = pathAt(c, c.t + 4.5), lx = q.x - c.x, lz = q.z - c.z, ll = Math.hypot(lx, lz) || 1, ux = lx / ll, uz = lz / ll, front = c.len / 2, X0 = c.x, Z0 = c.z;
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
            if (a < ahead) {
              ahead = a;
              who = o.car;
              still = !o.car;
              // כמה צריך לסטות כדי לעבור לידו, ולאיזה צד (חיובי = שמאלה)
              if (still) {
                const la = rx * uz - rz * ux, need = c.hw + o.r + 0.5 - Math.abs(la);
                dodge = la > 0 ? -Math.min(need, 2) : Math.min(need, 2.8);
              }
            }
          }
        }
        c.scan = true;
        c.ahead = ahead;
        c.scanWho = who;
        c.still = still;
        c.dodge = dodge;
        c.who = ahead < 3 ? who : null;
        const vmax = c.bike ? Math.min(c.vmax, e.speed) : e.speed;
        let target = vmax, base = c.bike ? e.edge : 0;
        if (ahead < 2.0) target = 0;
        else if (ahead < 11) target = Math.min(target, ((ahead - 2.0) / 9) * e.speed);
        // בין רוכב לרוכב מספיק רווח קטן
        if (c.bike && who && ahead > 0.8) target = Math.max(target, Math.min(vmax, (ahead - 0.8) * 1.2));
        const left = e.len - c.t, turn = c.nx ? bend(e, c.nx) : 0, sharp = Math.abs(turn);
        if (left < 12 && sharp > 0.45) target = Math.min(target, (c.bus ? 4 : 5.2) + Math.max(0, left - c.turnD) * 0.8);
        if (c.pe && c.t < c.turnD && Math.abs(bend(c.pe, e)) > 0.45) target = Math.min(target, c.bus ? 4.5 : 6);
        // הצומת הבא: לפעמים הקטע האחרון לפניו קצרצר (עיקול של כמה מטרים), ואז מסתכלים דרכו כבר מהקטע הזה
        const via = !!(c.nx && e.to.deg === 2 && c.nx.len < 16 && c.nx.to.deg > 2 && !e.ring && !c.nx.ring);
        if (via && !c.n2) c.n2 = nextEdge(c, c.nx);
        const J = via ? c.nx : e, jn = J.to, jl = via ? left + J.len : left;
        if (jn.deg > 2 && jl < 8) target = Math.min(target, 8);
        // רמזור: עוצרים לפני קו העצירה כשאדום או צהוב
        const sig = jn.signal, over = c.len / 2 - c.ax;
        let red = false;
        const toStop = jl - over - Math.max(J.stopD || 0, sig ? 7.6 : Math.min(7, J.w / 2 + 2.2));
        if (sig) {
          const st = stateOf(sig, axisOf(J));
          if (st !== 'g' && toStop > -1.5 && !J.inner) {
            red = true;
            if (toStop < 0.5) target = 0;
            else if (toStop < 14) target = Math.min(target, (toStop / 14) * e.speed);
          }
        }
        // קיבל זכות מעבר אבל האור התחלף לפני שנכנס: מחזיר אותה, אחרת הוא חוסם מרחוק את מי שיש לו ירוק
        if (red) {
          const i = c.holds.findIndex((h) => h.n === jn && h.s < 0);
          if (i >= 0) {
            leave(c, jn);
            c.holds.splice(i, 1);
          }
        }
        // קיבל זכות מעבר ועומד לפני הצומת (משהו חוסם אותו): מוותר עליה לזמן קצר, אחרים עוברים בינתיים
        if ((c.idle || 0) > 1.5 && sigClock - c.got > 1.8 && c.holds.length && toStop > -1) {
          const i = c.holds.findIndex((h) => h.n === jn && h.s < 0);
          if (i >= 0) {
            leave(c, jn);
            c.holds.splice(i, 1);
            c.shy = 1;
          }
        }
        c.shy = (c.shy || 0) - dt;
        // זכות מעבר בצומת: ממתינים לפני הצומת עד שהמסלול פנוי
        let yields = false;
        if (!red && jn.deg > 2 && toStop < 9 && c.ghost <= 0 && (c.shy > 0 || !askNode(c, jn, J, via ? c.n2 : c.nx)) && toStop > -1.5) {
          // מחכה כבר הרבה: פונה לרחוב אחר שהדרך אליו פנויה, כמו נהג שמתייאש מהפקק
          if (!via && (c.idle || 0) > 7 && !(c.shy > 0) && toStop < 2.5 && left > c.turnD + 0.3) for (const o of jn.out) {
            if (o === c.nx || o.to === J.from || o.inner || (o.len < 25 && !o.ring) || (c.bus && (o.speed < 9 || Math.abs(bend(J, o)) > 1.5)) || !askNode(c, jn, J, o)) continue;
            c.nx = o;
            c.n2 = null;
            break;
          }
          yields = true;
          target = toStop < 0.5 ? 0 : Math.min(target, (toStop / 9) * e.speed);
        }
        // אוטובוס בתחנה: נצמד למדרכה, עוצר, מחכה לנוסעים וממשיך
        c.dwell = 0;
        if (c.bus && e.stops) for (const s of e.stops) {
          const g = s.t + c.ax - c.t;
          if (c.did === s || g < -3 || g > 30) continue;
          base = -G.clamp(e.w / 2 - e.L - c.hw - 0.4, 0, 2.4);
          if (g > 0.25 && !(c.at === s)) { target = Math.min(target, Math.sqrt(4.5 * g) + 0.25); continue; }
          if (c.at !== s) { c.at = s; c.stay = 7 + rnd() * 3; }
          target = 0;
          yields = true;
          c.idle = 0;
          c.dwell = c.stay;
          if (c.v < 0.05 && (c.stay -= dt) <= 0) { c.did = s; c.at = null; c.dwell = 0; }
        }
        if (c.ghost > 0) target = Math.min(target, 4.5);
        const v0 = c.v;
        c.v = c.v < target ? Math.min(target, c.v + 4 * dt) : Math.max(target, c.v - 10 * dt);
        if (c.wait > 0) {
          c.wait -= dt;
          c.v = 0;
        }
        // לעולם לא נכנסים לתוך רכב אחר, גם כשזכות הקדימה לא ברורה
        if (c.v > 0 && !(c.ghost > 0 && !c.side)) for (const o of cars) {
          const rx = o.x - c.x, rz = o.z - c.z;
          if (o === c || !o.e) continue;
          if (rx > 14 || rx < -14 || rz > 14 || rz < -14 || rx * c.dx + rz * c.dz < 0) continue;
          const adv = 0.35 + c.v * 0.12;
          // כבר חופפים זה לזה: אחד יוצא קודם, אחרת שניהם נעולים
          if (c.id < o.id && hits(c, o, 0, -0.05)) continue;
          if (hits(c, o, adv, 0.08) && !(o.blk === c && c.id < o.id && !hits(c, o, 0.1, 0))) {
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
        // תקוע זמן רב מאחורי משהו שלא זז: עוקפים. תור ברמזור הוא לא "תקוע"
        // (המספר = המקום בתור; מעגל של רכבים שחוסמים זה את זה גדל עד 20 ומתאפס)
        const q0 = who && ahead < 3 ? who.queue || (who.jam ? 1 : 0) : 0;
        // גם מי שנותן זכות קדימה הוא ״תור״ ולא ״תקוע״: אחרת אחרי 9 שניות הוא נדחף לתוך הכיכר ונערם על מי שבתוכה
        c.queue = red || yields ? 1 : q0 && q0 < 20 ? q0 + 1 : 0;
        c.jam = still && ahead < 3;
        if (c.v < 0.3 && target < 0.3 && !c.queue) c.stuck += dt;
        else c.stuck = Math.max(0, c.stuck - dt);
        // גם תור אמיתי זז לפחות פעם במחזור רמזור; מי שלא זז יותר מזה — בפקק סגור במעגל, ומשתחרר
        c.idle = c.v < 0.3 ? (c.idle || 0) + dt : 0;
        if (c.idle > 24) {
          c.idle = 0;
          c.stuck = 10;
        }
        // מכשול עומד (רכב חונה, השחקן): סוטים ימינה מיד אם אפשר, או עוקפים משמאל כשהנתיב הנגדי פנוי
        if (still && ahead < 8 && c.ghost <= 0 && !red) {
          const free = dodge < 0 || c.stuck > 5 || !cars.some((o) => {
            const rx = o.x - c.x, rz = o.z - c.z, al = rx * c.dx + rz * c.dz, la = rx * c.dz - rz * c.dx;
            return o !== c && al > -4 && al < 30 && la > 0.8 && la < 5.5;
          });
          if (free) {
            c.ghost = 4.5;
            c.side = dodge;
            c.stuck = 0;
          }
        } else if (c.stuck > 9) {
          // פקק שלא נפתר: רחוק מהשחקן — הרכב עובר לרחוב אחר; קרוב אליו — מתקדם לאט
          c.stuck = 0;
          // (גם רכב קרוב שמאחורי הגב; מה שרואים — מחכה קודם בסבלנות)
          const rx = c.x - px, rz = c.z - pz, far = Math.hypot(rx, rz);
          if (far > 60 || (far > 14 && ctx.vx !== undefined && rx * ctx.vx + rz * ctx.vz < 0)) {
            spawn(c, px, pz, true);
            continue;
          }
          if ((c.pat = (c.pat || 0) + 1) < 3) continue;
          c.pat = 0;
          c.ghost = 2.5;
          c.side = 0;
        }
        c.ghost -= dt;
        c.off = G.moveToward(c.off, c.ghost > 0.8 ? c.side : base, dt * Math.min(2, c.v * 0.6));
        const step = c.v * dt;
        c.t += step;
        for (let i = c.holds.length - 1; i >= 0; i--) {
          const h = c.holds[i];
          if (h.s >= 0 && (h.s -= step) < 0) {
            leave(c, h.n);
            c.holds.splice(i, 1);
          }
        }
        let guard = 0;
        while (c.t > c.e.len && guard++ < 4) {
          const n = c.nx || nextEdge(c);
          if (!n) {
            spawn(c, px, pz, true);
            break;
          }
          // עברנו את מרכז הצומת: משחררים אותו אחרי שכל אורך הרכב יצא
          for (const h of c.holds) if (h.n === c.e.to && h.s < 0) h.s = c.len * 0.8 + 3;
          c.t -= c.e.len;
          c.pe = c.e;
          c.e = n;
          c.nx = c.n2 || nextEdge(c);
          c.n2 = null;
        }
        place(c);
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
      // לבדיקות: הצבת רכב על קטע מסוים
      putCar(c, e, t) {
        for (const h of c.holds) leave(c, h.n);
        c.holds.length = 0;
        c.e = e;
        c.t = t;
        c.pe = c.n2 = null;
        c.ghost = c.off = 0;
        place(c, true);
        c.nx = nextEdge(c);
      },
      update,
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
