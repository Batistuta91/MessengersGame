// חיי רחוב: רוכבי אופניים וקורקינטים בתנועה, מטיילים עם כלב או עגלה, סועדים בבתי הקפה, ממתינים בתחנות שעולים לאוטובוס,
// ילדים שמשחקים בכדור, כביסה ואנשים במרפסות, ועלים שנסחפים ברוח ומתעופפים מאחורי מי שעובר.
// האנשים מצוירים ברשתות של js/crowd.js (בלי קריאות ציור נוספות); כאן רק האביזרים, בכמה רשתות מופעים סביב השחקן.
(function () {
  'use strict';
  const G = window.G, T = THREE;

  G.makeStreetLife = function (api) {
    const { scene, W, player, vehicles, isTouch, CROWD } = api, K = G.RIDE_KIT, B = G.crowdBits;
    if (!K || !K.loft || !CROWD || !W.tiles) return null;
    const { fuse, loft, sph, rod, cyl, box } = K, R = Math.random, W1 = '#ffffff', DK = '#1d1f22', CHR = '#aab1b7';
    const mat = new T.MeshLambertMaterial({ vertexColors: true }), matW = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const pools = [];
    const pool = (geo, n, m) => {
      const im = new T.InstancedMesh(geo, m, n);
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      im.receiveShadow = true;
      im.frustumCulled = false;
      im.raycast = () => {};
      const c = new T.Color(1, 1, 1);
      for (let i = 0; i < n; i++) im.setColorAt(i, c);
      im.count = 0;
      im.visible = false;
      im.userData.cap = n;
      scene.add(im);
      pools.push(im);
      return im;
    };
    const mb = new T.Matrix4(), ml = new T.Matrix4(), mm = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(0, 0, 0, 'YXZ'), p3 = new T.Vector3(), s3 = new T.Vector3(), v3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0), col = new T.Color();
    const mtx = (out, x, y, z, rx, ry, rz, s) => out.compose(p3.set(x, y, z), q4.setFromEuler(e3.set(rx, ry, rz)), s3.set(s, s, s));
    // מטילים צל רק כשאחד מהם קרוב: חוסך קריאות ציור במפות הצל
    const shade = (im, d) => { if (d < 38 && !isTouch) im.castShadow = true; };
    // הוספת מופע לתמונה הנוכחית
    const put = (im, m, c) => {
      if (im.count >= im.userData.cap) return;
      if (c !== undefined) im.setColorAt(im.count, col.setHex(c));
      im.setMatrixAt(im.count++, m);
    };
    // מוט דק בין שתי נקודות (רצועה, חבל כביסה, זרועות המתלה)
    const line = (x1, y1, z1, x2, y2, z2, r, c) => {
      v3.set(x2 - x1, y2 - y1, z2 - z1);
      const L = v3.length() || 1e-3;
      mm.compose(p3.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2), q4.setFromUnitVectors(UP, v3.multiplyScalar(1 / L)), s3.set(r, L, r));
      put(rodM, mm, c);
    };

    // ================= דגמים =================
    const NB = isTouch ? 4 : 8;
    const tor = (r, t) => new T.TorusGeometry(r, t, 5, 22), H = Math.PI / 2;
    // אופני עיר חשמליים. z קדימה, האמצע בין הגלגלים; החלקים הלבנים נצבעים לפי המופע
    const cycleM = pool(fuse([
      rod([0, 0.3, -0.05], [0, 0.88, -0.23], 0.018, W1), rod([0, 0.36, -0.03], [0, 0.78, 0.35], 0.026, W1), rod([0, 0.7, -0.17], [0, 0.86, 0.33], 0.018, W1), rod([0, 0.72, 0.36], [0, 0.92, 0.32], 0.024, W1),
      ...[-0.055, 0.055].flatMap((x) => [rod([x, 0.34, -0.54], [x * 0.5, 0.3, -0.05], 0.011, W1), rod([x, 0.34, -0.54], [x * 0.4, 0.72, -0.18], 0.01, W1), rod([x, 0.34, 0.54], [x, 0.72, 0.38], 0.014, W1)]),
      [box(0.075, 0.36, 0.085), DK, 0, 0.56, 0.17, -0.74], [loft([[-0.4, 0.95, 0.075, 0.035], [-0.3, 0.955, 0.08, 0.035], [-0.12, 0.945, 0.026, 0.022]], 10, 2), DK],
      rod([0, 0.92, 0.32], [0, 1.03, 0.29], 0.015, CHR), rod([-0.17, 1.045, 0.28], [0.17, 1.045, 0.28], 0.012, CHR),
      ...[-1, 1].flatMap((s) => [rod([s * 0.17, 1.045, 0.28], [s * 0.28, 1.05, 0.15], 0.012, CHR), rod([s * 0.262, 1.05, 0.17], [s * 0.3, 1.052, 0.1], 0.018, DK), rod([s * 0.23, 1.035, 0.23], [s * 0.29, 1.02, 0.2], 0.006, DK)]),
      [cyl(0.075, 0.012, 14), CHR, 0.035, 0.3, -0.05, 0, 0, H], [box(0.02, 0.05, 0.42), DK, 0.05, 0.33, -0.28, 0.09],
      [box(0.13, 0.018, 0.4), DK, 0, 0.75, -0.55], rod([0.06, 0.74, -0.68], [0.06, 0.34, -0.56], 0.006, DK), rod([-0.06, 0.74, -0.68], [-0.06, 0.34, -0.56], 0.006, DK),
      [sph(0.035), '#f7f2dc', 0, 0.9, 0.4, 0, 0, 0, 1, 1, 0.8], [box(0.07, 0.035, 0.02), '#c02018', 0, 0.71, -0.76],
      // כנפיים מעל הגלגלים
      ...[-0.54, 0.54].flatMap((z) => [0, 1, 2, 3, 4].map((i) => { const a = (z > 0 ? 0.1 : -0.35) + i * 0.38; return [box(0.055, 0.006, 0.145), DK, 0, 0.34 + Math.cos(a - 0.4) * 0.375, z - Math.sin(a - 0.4) * 0.375, a - 0.4 === 0 ? 0 : -(a - 0.4)]; })),
    ]), NB, mat);
    const wheelM = pool(fuse([
      [tor(0.325, 0.02), DK, 0, 0, 0, 0, H], [tor(0.302, 0.009), CHR, 0, 0, 0, 0, H], [cyl(0.03, 0.09, 8), CHR, 0, 0, 0, 0, 0, H],
      ...[0, 1, 2, 3, 4, 5].map((i) => [box(0.004, 0.6, 0.005), '#c4c9cd', 0, 0, 0, (i * Math.PI) / 6]),
    ]), NB * 2, mat);
    const crankM = pool(fuse([rod([0.06, 0, 0], [0.075, 0, 0.165], 0.011, CHR), rod([-0.06, 0, 0], [-0.075, 0, -0.165], 0.011, CHR), [cyl(0.026, 0.09, 6), DK, 0.115, 0, 0.165, 0, 0, H], [cyl(0.026, 0.09, 6), DK, -0.115, 0, -0.165, 0, 0, H], [cyl(0.018, 0.13, 8), CHR, 0, 0, 0, 0, 0, H]]), NB, mat);
    const kickM = pool(fuse([
      [loft([[-0.42, 0.15, 0.07, 0.02], [-0.36, 0.145, 0.085, 0.032], [0.28, 0.145, 0.085, 0.032], [0.36, 0.17, 0.05, 0.03]], 10, 1), '#2a2d31'], [box(0.145, 0.006, 0.56), '#55595d', 0, 0.18, -0.04],
      rod([0, 0.16, 0.34], [0, 0.3, 0.47], 0.03, W1), rod([0, 0.24, 0.49], [0, 1.12, 0.36], 0.024, W1), rod([-0.23, 1.13, 0.35], [0.23, 1.13, 0.35], 0.013, DK), rod([-0.24, 1.13, 0.35], [-0.14, 1.13, 0.35], 0.019, '#3a3e43'), rod([0.24, 1.13, 0.35], [0.14, 1.13, 0.35], 0.019, '#3a3e43'),
      [box(0.06, 0.02, 0.08), '#3a3e43', 0, 1.15, 0.37], [sph(0.03), '#f7f2dc', 0, 1.0, 0.41], [box(0.08, 0.03, 0.02), '#c02018', 0, 0.2, -0.45],
      ...[-0.47, 0.5].flatMap((z) => [[cyl(0.105, 0.045, 16), '#17181a', 0, 0.105, z, 0, 0, H], [cyl(0.055, 0.05, 10), CHR, 0, 0.105, z, 0, 0, H]]), [box(0.06, 0.012, 0.16), DK, 0, 0.225, 0.5], [box(0.06, 0.012, 0.16), DK, 0, 0.225, -0.47],
    ]), NB, mat);
    // כלב: גוף, ראש עם חוטם ואוזניים שמוטות, זנב מורם; הרגליים בנפרד
    const dogM = pool(fuse([
      [loft([[-0.27, 0.41, 0.045, 0.05], [-0.22, 0.41, 0.082, 0.09], [-0.05, 0.4, 0.08, 0.085], [0.12, 0.39, 0.095, 0.115], [0.22, 0.42, 0.075, 0.09], [0.3, 0.52, 0.05, 0.06]], 14, 3), W1],
      [sph(0.075), W1, 0, 0.57, 0.33, 0, 0, 0, 0.95, 0.95, 1.1], [loft([[0.36, 0.555, 0.042, 0.04], [0.47, 0.54, 0.028, 0.026], [0.485, 0.54, 0.012, 0.012]], 10, 2), '#e8dccb'], [sph(0.016), '#1a1716', 0, 0.555, 0.488],
      [sph(0.05), '#b9a48c', 0.072, 0.565, 0.31, 0.2, 0, 0.25, 0.32, 1.15, 0.75], [sph(0.05), '#b9a48c', -0.072, 0.565, 0.31, 0.2, 0, -0.25, 0.32, 1.15, 0.75], [sph(0.011), '#14110f', 0.036, 0.59, 0.392], [sph(0.011), '#14110f', -0.036, 0.59, 0.392],
      [new T.TorusGeometry(0.062, 0.011, 5, 14), '#c0342c', 0, 0.49, 0.262, 0.9], [new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0.44, -0.25], [0, 0.53, -0.34], [0, 0.64, -0.35], [0, 0.7, -0.29]].map((q) => new T.Vector3(...q))), 12, 0.019, 6), W1],
    ]), 10, mat);
    const pawM = pool(fuse([rod([0, 0.02, 0], [0, -0.16, 0.02], 0.028, W1), rod([0, -0.15, 0.02], [0, -0.35, -0.005], 0.019, W1), [sph(0.028), '#e8dccb', 0, -0.355, 0.012, 0, 0, 0, 1, 0.65, 1.4]]), 40, mat);
    // עגלת תינוק: הידית בגובה הידיים של ההורה (הראשית בין הרגליים שלו)
    const pramM = pool(fuse([
      [loft([[0.5, 0.62, 0.17, 0.05], [0.56, 0.6, 0.2, 0.13], [1.04, 0.56, 0.2, 0.13], [1.14, 0.6, 0.15, 0.06]], 14, 2), '#2b2f36'], [loft([[0.62, 0.7, 0.16, 0.04], [0.9, 0.68, 0.17, 0.045], [1.05, 0.66, 0.13, 0.03]], 12, 2), W1],
      [new T.SphereGeometry(0.235, 16, 8, 0, Math.PI * 2, 0, H), W1, 0, 0.68, 0.68, -0.55, 0, 0, 0.9, 1.05, 0.95], [sph(0.062), '#dcb08e', 0, 0.755, 0.7],
      ...[-1, 1].flatMap((s) => [rod([s * 0.2, 0.96, 0.36], [s * 0.2, 0.52, 0.72], 0.012, CHR), rod([s * 0.2, 0.52, 0.72], [s * 0.2, 0.13, 1.1], 0.012, CHR), rod([s * 0.2, 0.52, 0.8], [s * 0.21, 0.15, 0.56], 0.012, CHR), [cyl(0.15, 0.04, 16), DK, s * 0.24, 0.15, 0.55, 0, 0, H], [cyl(0.09, 0.045, 10), CHR, s * 0.24, 0.15, 0.55, 0, 0, H], [cyl(0.1, 0.04, 14), DK, s * 0.23, 0.1, 1.12, 0, 0, H], [cyl(0.055, 0.045, 8), CHR, s * 0.23, 0.1, 1.12, 0, 0, H]]),
      rod([-0.21, 0.965, 0.35], [0.21, 0.965, 0.35], 0.019, DK), [box(0.36, 0.13, 0.36), '#3a3f47', 0, 0.3, 0.82],
    ]), 10, mat);
    const rodM = pool(fuse([[cyl(1, 1, 5), W1]]), 70, mat);
    const ballM = pool(fuse([[new T.IcosahedronGeometry(0.115, 2), W1], ...[[0, 1, 0], [0, -1, 0], [0.89, 0.45, 0], [-0.89, -0.45, 0], [0.28, 0.45, 0.85], [-0.28, -0.45, -0.85], [-0.72, 0.45, 0.53], [0.72, -0.45, -0.53]].map((v) => [sph(0.035), '#20242c', v[0] * 0.085, v[1] * 0.085, v[2] * 0.085])]), 2, mat);
    // בגדים על החבל: הראשית בנקודת התלייה. דו־צדדיים, עם קימור קל
    const cloth = (P, F) => {
      const pos = [], nor = [], c = [], n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
      for (const f of F) {
        a.set(P[f[1]][0] - P[f[0]][0], P[f[1]][1] - P[f[0]][1], P[f[1]][2] - P[f[0]][2]);
        b.set(P[f[2]][0] - P[f[0]][0], P[f[2]][1] - P[f[0]][1], P[f[2]][2] - P[f[0]][2]);
        n.crossVectors(a, b).normalize();
        for (const i of f) { pos.push(...P[i]); nor.push(n.x, n.y, n.z); const k = 0.86 + 0.14 * Math.min(1, 0.4 - P[i][1]); c.push(k, k, k); }
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
      return g;
    };
    const shirtM = pool(cloth([[-0.2, 0, 0], [0.2, 0, 0], [0.4, -0.2, 0.02], [0.31, -0.29, 0.02], [0.215, -0.2, 0.03], [0.22, -0.64, 0.05], [-0.22, -0.64, 0.02], [-0.215, -0.2, 0.03], [-0.31, -0.29, 0.02], [-0.4, -0.2, 0.02], [0, -0.03, 0.05], [0, -0.64, 0.08]],
      [[0, 7, 10], [7, 6, 11], [7, 11, 10], [10, 11, 4], [11, 5, 4], [10, 4, 1], [1, 4, 2], [4, 3, 2], [0, 9, 7], [9, 8, 7]]), 40, matW);
    const towelM = pool(cloth([[-0.25, 0, 0], [0, 0, 0.02], [0.25, 0, 0], [-0.25, -0.4, 0.04], [0, -0.4, 0], [0.25, -0.4, 0.04], [-0.245, -0.78, 0.02], [0, -0.78, 0.06], [0.245, -0.78, 0.02]], [[0, 3, 4], [0, 4, 1], [1, 4, 5], [1, 5, 2], [3, 6, 7], [3, 7, 4], [4, 7, 8], [4, 8, 5]]), 40, matW);
    // עלה: ארבעה משולשים סביב קפל אמצעי
    const NLEAF = isTouch ? 26 : 74;
    const leafM = pool(cloth([[0, 0, -0.075], [0.034, 0.012, -0.01], [0, 0, 0.075], [-0.034, 0.012, -0.01], [0, -0.003, 0]], [[0, 4, 1], [1, 4, 2], [2, 4, 3], [3, 4, 0]]), NLEAF, matW);

    // ================= עזרים =================
    let scale = 1, first = true, lastX = 1e9, lastZ = 1e9, lookT = 0;
    const near = (o, x, z, r) => Math.abs(o.x - x) < r && Math.abs(o.z - z) < r;
    const V = (o, x, z) => ({ x: o.x + Math.cos(o.a) * x + Math.sin(o.a) * z, z: o.z - Math.sin(o.a) * x + Math.cos(o.a) * z });
    const tables = [], stops = [], play = (W.play || []).map((a) => ({ a, x: (a.x1 + a.x2) / 2, z: (a.z1 + a.z2) / 2, k: a.k, c: undefined }));
    for (const t of W.tiles.values())
      for (const i of t.fx || []) {
        if (i.k === 'table') tables.push({ x: i.x, z: i.z, a: i.a, umb: !!i.umb, seats: [{ s: 1 }, { s: -1 }] });
        else if (i.k === 'stop') stops.push({ x: i.x, z: i.z, a: i.a, wait: [], on: false, empty: 0 });
      }
    // הדמויות הנוספות: מאגר קבוע, כל אחת מושאלת לתפקיד אחד
    const free = [];
    for (let i = 0; i < (isTouch ? 10 : 30); i++) free.push(CROWD.extra({ solid: true }));
    const take = (kind) => {
      const p = free.pop();
      if (!p) return null;
      CROWD.dress(p, kind);
      Object.assign(p, { on: true, y: 0, roll: 0, v: 0, amp: 0, yaw: 0, solid: true, seat: R() * 9, ex: 0, ez: 0 });
      return p;
    };
    const drop = (p) => {
      p.on = false;
      free.push(p);
    };
    // בישיבה אין תיק שנכנס לתוך הכיסא
    const sit = (p) => {
      p.d[15] = 1;
      p.d[3] &= ~(B.PACK | B.BAG | B.HANDBAG | B.TZITZIT);
    };
    // הליכה או ריצה אל נקודה; מחזיר את המרחק שנותר. כף הרגל נעוצה לפי הדרך שנעשתה
    function go(p, tx, tz, sp, dt) {
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), want = d < 0.12 ? 0 : Math.min(sp, d * 2.5 + 0.2);
      p.v = G.moveToward(p.v, want, (want > p.v ? 3.5 : 7) * dt);
      if (d > 0.12) p.h = G.lerpAngle(p.h, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
      const st = Math.min(d, p.v * dt);
      if (d > 1e-4) {
        p.x += (dx / d) * st;
        p.z += (dz / d) * st;
      }
      gait(p, dt);
      return d;
    }
    function gait(p, dt) {
      const A = G.clamp(0.4 + p.v * 0.46, 0, 1.35) * G.clamp((p.v - 0.05) * 4, 0, 1);
      p.amp += (A - p.amp) * (1 - Math.exp(-9 * dt));
      if (p.v > 0.02) p.d[7] = (p.d[7] + (p.v * dt) / (1.2 * Math.max(p.amp, 0.3) * p.scale)) % 1;
      p.d[11] = p.amp;
    }
    // זזים מדרכו של רכב שעולה על המדרכה, וחוזרים אחר כך
    function dodge(p, dt) {
      let hit = false;
      for (const c of CROWD.env.veh) {
        const rx = p.x - c.x, rz = p.z - c.z, l = Math.hypot(rx, rz), m = c.r + (c.v > 1 ? 1.3 : 0.35);
        if (l > m || l < 1e-3) continue;
        const k = Math.min(m - l, (c.v > 1 ? 5 : 2) * dt) + Math.max(0, c.r + 0.25 - l), q = W.collide(p.x + (rx / l) * k, p.z + (rz / l) * k, 0.26);
        p.x = q.x;
        p.z = q.z;
        hit = true;
      }
      return hit;
    }
    // הראש: מבט רגוע, ובצפירה — אל הרכב
    function head(p, yaw, dt, o, nod) {
      if (CROWD.honking && near(p, o.x, o.z, 18)) yaw = G.clamp(G.wrapAngle(Math.atan2(o.x - p.x, o.z - p.z) - p.h), -1.2, 1.2);
      const e = 1 - Math.exp(-4 * dt);
      p.d[22] += (yaw - p.d[22]) * e;
      p.d[23] += ((nod || 0) - p.d[23]) * e;
    }
    // מותר להופיע: בטעינה, רחוק, או מחוץ לשדה הראייה
    const hidden = (x, z, o) => first || Math.hypot(x - o.x, z - o.z) > 58 || !CROWD.seen(x, z);
    const busy = (h) => (h < 6.5 ? 0 : h < 9 ? 0.55 : h < 21.5 ? 0.8 : h < 23.5 ? 0.35 : 0);

    // ================= רוכבים =================
    const PAINT = [0xc8372d, 0x2f6fb5, 0x2f8f5e, 0x33373d, 0xe0a02c, 0xe9e7e0, 0x5a7f8c, 0x7a4a86], riders = [];
    function updateRiders(dt, o) {
      const tr = api.TR && api.TR();
      if (!tr) return;
      let i = 0;
      for (const c of tr.cars) {
        if (!c.bike) continue;
        let r = riders[i];
        if (!r) r = riders[i] = { p: CROWD.extra({}), x: 1e9, z: 0, h: 0, roll: 0, ph: 0, wh: 0, tint: PAINT[(i * 3) % 8] };
        i++;
        const p = r.p, D = Math.hypot(c.x - o.x, c.z - o.z);
        if (D > 150) { p.on = false; r.x = 1e9; continue; }
        if (Math.hypot(c.x - r.x, c.z - r.z) > 12) {
          // רוכב חדש
          let k = 0;
          do CROWD.dress(p, ['man', 'dati', 'man', 'woman'][(R() * 4) | 0]); while (p.d[3] & B.SKIRT && k++ < 20);
          p.d[3] = (p.d[3] & ~(B.BAG | B.HANDBAG | B.TZITZIT | B.SKIRT)) | (R() < 0.45 ? B.PACK : 0);
          if (!p.woman && !(p.d[3] & B.KIPPAH) && R() < 0.6) p.d[3] |= B.CAP;
          // שליח: תיק גדול בצבע בולט
          if (p.d[3] & B.PACK && R() < 0.5) { const t = [[0.05, 0.62, 0.66], [0.95, 0.42, 0.1]][(R() * 2) | 0]; p.d[16] = t[0]; p.d[17] = t[1]; p.d[18] = t[2]; }
          p.scale = 1;
          p.d[15] = c.kick ? 0 : 2;
          p.d[24] = p.d[25] = c.kick ? 0.56 : 0.6;
          p.d[26] = 0.07;
          p.d[27] = 1;
          r.h = c.h;
          r.roll = 0;
          r.tint = PAINT[(R() * 8) | 0];
        }
        r.x = c.x;
        r.z = c.z;
        if (dt > 0) {
          const w = G.wrapAngle(c.h - r.h) / dt;
          r.h = c.h;
          r.roll += (G.clamp(-w * c.v * 0.09, -0.3, 0.3) - r.roll) * (1 - Math.exp(-5 * dt));
          r.wh = (r.wh + (c.v * dt) / 0.34) % 6.2832;
          // מפסיקים לדווש כשמאטים
          if (c.v > 0.4 && c.brk < 0.5) r.ph = (r.ph + (c.v * dt) / 4.6) % 1;
        }
        const s = Math.sin(c.h), k = Math.cos(c.h), roll = r.roll + (c.v < 0.4 ? 0.07 : 0), back = c.kick ? -0.12 : -0.22;
        p.on = true;
        p.x = c.x + s * back;
        p.z = c.z + k * back;
        p.h = c.h;
        p.y = c.kick ? 0.155 : 0.44;
        p.roll = roll;
        p.d[7] = r.ph;
        head(p, Math.sin(o.t * 0.5 + i * 2) * 0.35, dt, o, c.kick ? 0 : -0.05);
        if (!vis(c.x, c.z, o)) continue;
        mtx(mb, c.x, 0.01, c.z, 0, c.h, roll, 1);
        shade(c.kick ? kickM : cycleM, D);
        if (c.kick) { put(kickM, mb, r.tint); continue; }
        put(cycleM, mb, r.tint);
        put(wheelM, ml.multiplyMatrices(mb, mtx(mm, 0, 0.34, 0.54, r.wh, 0, 0, 1)));
        put(wheelM, ml.multiplyMatrices(mb, mtx(mm, 0, 0.34, -0.54, r.wh, 0, 0, 1)));
        // הקרסול בשיידר: z=cos, y=-sin — אותה זווית כאן
        if (vis(c.x, c.z, o, 32)) put(crankM, ml.multiplyMatrices(mb, mtx(mm, 0, 0.3, -0.05, r.ph * 6.2832, 0, 0, 1)));
      }
    }
    // מה שמאחורי המצלמה או רחוק לא נשלח לציור
    let cx = 0, cz = 0, fx = 0, fz = 1, persp = true;
    const vis = (x, z, o, far) => {
      const dx = x - (persp ? cx : o.x), dz = z - (persp ? cz : o.z), d2 = dx * dx + dz * dz, f = far || 120;
      return d2 < f * f && !(persp && d2 > 120 && dx * fx + dz * fz < 0);
    };

    // ================= כלבים ועגלות =================
    const FUR = [0xc79a62, 0xf1ece2, 0x4a3d33, 0x8c6a48, 0xd9b98a, 0x2e2b2a], PRAM = [0x5f7f9a, 0xb5535a, 0x6f8f74, 0x8a7aa0, 0x3f4a5c, 0xc79a5a], dogs = new Map();
    function updateProps(dt, o) {
      for (const p of CROWD.ppl) {
        if (!p.prop || !p.on) { if (p.dog) p.dog = null; continue; }
        const s = Math.sin(p.h), k = Math.cos(p.h), show = vis(p.x, p.z, o, 90);
        if (p.prop === 'stroller') {
          if (show) shade(pramM, Math.hypot(p.x - o.x, p.z - o.z));
          if (show) put(pramM, mtx(mb, p.x, 0.03, p.z, 0, p.h, 0, 1), PRAM[p.id % 6]);
          continue;
        }
        let g = p.dog;
        if (!g || Math.hypot(g.x - p.x, g.z - p.z) > 6) g = p.dog = { x: p.x + s, z: p.z + k, h: p.h, v: 0, ph: 0, sit: 0, s: 0.72 + R() * 0.45, c: FUR[(R() * 6) | 0], sd: R() * 20 };
        if (dt > 0) {
          // רץ מעט לפני הבעלים, משמאל ומימין לסירוגין, ומרחרח כשעוצרים
          const w = 0.55 + 0.28 * Math.sin(o.t * 0.31 + g.sd), f = 0.95 + 0.35 * Math.sin(o.t * 0.23 + g.sd * 2), tx = p.x + s * f - k * w, tz = p.z + k * f + s * w;
          const dx = tx - g.x, dz = tz - g.z, d = Math.hypot(dx, dz);
          g.v += ((d > 0.25 ? Math.min(3.2, d * 2.2) : 0) - g.v) * (1 - Math.exp(-6 * dt));
          if (d > 0.05) {
            if (g.v > 0.15) g.h = G.lerpAngle(g.h, Math.atan2(dx, dz), 1 - Math.exp(-6 * dt));
            const q = W.collide(g.x + (dx / d) * g.v * dt, g.z + (dz / d) * g.v * dt, 0.2);
            g.x = q.x;
            g.z = q.z;
          }
          g.ph += g.v * dt * (7.5 / g.s);
        }
        if (!show) continue;
        const run = G.clamp(g.v * 0.6, 0, 1), sn = g.v < 0.15 ? 0.1 * Math.max(0, Math.sin(o.t * 0.9 + g.sd)) : 0;
        mtx(mb, g.x, 0.035 + Math.abs(Math.sin(g.ph)) * 0.02 * run, g.z, sn, g.h, 0, g.s);
        put(dogM, mb, g.c);
        const close = vis(g.x, g.z, o, 48);
        if (close) for (let j = 0; j < 4; j++) put(pawM, ml.multiplyMatrices(mb, mtx(mm, j & 1 ? 0.055 : -0.055, 0.365, j < 2 ? 0.16 : -0.2, Math.sin(g.ph + (j === 0 || j === 3 ? 0 : Math.PI)) * 0.55 * run, 0, 0, 1)), g.c);
        // הרצועה מהיד הימנית לקולר
        if (!vis(g.x, g.z, o, 32)) continue;
        const gs = Math.sin(g.h), gk = Math.cos(g.h);
        line(p.x - k * 0.24 * p.scale + s * 0.08, 0.86 * p.scale, p.z + s * 0.24 * p.scale + k * 0.08, g.x + gs * 0.25 * g.s, 0.52 * g.s, g.z + gk * 0.25 * g.s, 0.006, 0x8c2f39);
      }
    }

    // ================= בתי קפה =================
    function surveyCafe(o) {
      const occ = busy(o.hour) * (o.rain > 0.25 ? 0 : 1) * (0.5 + 0.5 * scale);
      for (const t of tables) {
        const d = Math.hypot(t.x - o.x, t.z - o.z), on = d < 72 && occ > 0;
        if (t.on && (d > 88 || (!occ && hidden(t.x, t.z, o)))) {
          t.on = false;
          for (const s of t.seats) if (s.p) { drop(s.p); s.p = null; }
        } else if (on && !t.on && hidden(t.x, t.z, o)) {
          t.on = true;
          const pair = R() < 0.62;
          if (R() > occ) continue;
          for (const s of t.seats) {
            if (s.p || (!pair && s.s < 0)) continue;
            const p = (s.p = take());
            if (!p) break;
            const q = V(t, s.s * 0.62, 0);
            p.x = q.x;
            p.z = q.z;
            p.h = Math.atan2(t.x - q.x, t.z - q.z);
            p.solid = false;
            sit(p);
            p.phone = !pair && R() < 0.7;
            p.d[21] = p.phone ? 1 : 0;
            if (p.phone) p.d[3] |= B.PHONE;
          }
        }
      }
    }
    function updateCafe(dt, o) {
      for (const t of tables) {
        if (!t.on) continue;
        const both = t.seats[0].p && t.seats[1].p;
        t.seats.forEach((s, i) => {
          const p = s.p;
          if (!p) return;
          p.d[20] = both ? Math.max(0, Math.sin(o.t * 0.4 + p.seat + i * Math.PI)) : 0;
          head(p, both ? Math.sin(o.t * 0.33 + p.seat * 5) * 0.25 : p.phone ? 0 : Math.sin(o.t * 0.21 + p.seat * 5) * 0.8, dt, o, p.phone ? -0.4 : 0);
        });
      }
    }

    // ================= תחנות אוטובוס =================
    // מקומות בתחנה: שניים על הספסל, והשאר עומדים לפני הסככה
    const SPOT = [[-0.72, -0.27, 1], [0.95, 0.62, 0], [-0.02, -0.27, 1], [-1.35, 0.7, 0], [1.75, 0.95, 0]];
    function fill(s, o) {
      const n = Math.round(busy(o.hour) * (2.2 + R() * 4) * (0.5 + 0.5 * scale));
      SPOT.forEach(([x, z, st], i) => {
        if (i >= n) return;
        const q = V(s, x + (R() - 0.5) * 0.15, z);
        if (!st && W.collide(q.x, q.z, 0.2).hit) return;
        const p = take();
        if (!p) return;
        p.x = p.hx = q.x;
        p.z = p.hz = q.z;
        p.h = p.hh = s.a + (R() - 0.5) * (st ? 0.3 : 1.1);
        if (st) { sit(p); p.solid = false; }
        p.phone = R() < 0.45 && !(p.d[3] & B.BAG);
        p.d[21] = p.phone ? 1 : 0;
        if (p.phone) p.d[3] |= B.PHONE;
        p.go = 0;
        s.wait.push(p);
      });
    }
    function surveyStops(o) {
      for (const s of stops) {
        const d = Math.hypot(s.x - o.x, s.z - o.z);
        if (s.on && d > 110) {
          s.on = false;
          for (const p of s.wait) drop(p);
          s.wait.length = 0;
        } else if (d < 92 && !s.bus && (!s.on || (!s.wait.length && o.t > s.empty)) && hidden(s.x, s.z, o)) {
          s.on = true;
          s.empty = o.t + 30;
          fill(s, o);
        }
      }
    }
    function updateStops(dt, o) {
      const tr = api.TR && api.TR();
      for (const s of stops) {
        if (!s.on) continue;
        let bus = null;
        if (tr) for (const c of tr.cars) if (c.dwell > 0 && c.at && c.at.x === s.x && c.at.z === s.z) bus = c;
        if (bus && bus !== s.bus) {
          // נעצר: אחד או שניים יורדים מהדלת האחורית, והממתינים עולים בתור
          s.out = 1 + ((R() * 2) | 0);
          s.outT = 1.4;
          s.wait.forEach((p, i) => { p.go = 0.8 + i * 0.7 + R() * 0.3; });
        }
        s.bus = bus;
        const lo = !bus ? 0 : bus.hw + 0.32, door = (z) => ({ x: bus.x - bus.dz * lo + bus.dx * z, z: bus.z + bus.dx * lo + bus.dz * z });
        if (bus && s.out > 0 && bus.v < 0.05 && (s.outT -= dt) < 0) {
          s.out--;
          s.outT = 1.3;
          const q = door(-bus.len * 0.12);
          CROWD.join(q.x, q.z);
        }
        for (let i = s.wait.length - 1; i >= 0; i--) {
          const p = s.wait[i];
          if (bus && p.go > 0 && bus.v < 0.05) {
            if ((p.go -= dt) <= 0) {
              // קמים, מורידים את הטלפון ומתקדמים
              p.go = -1;
              p.solid = false;
              p.d[21] = 0;
              p.d[3] &= ~B.PHONE;
            }
          }
          if (p.go < 0) {
            p.d[15] = Math.max(0, p.d[15] - dt * 2.2);
            const q = bus ? door(bus.len / 2 - 1.5) : { x: p.hx, z: p.hz };
            // מי שישב יוצא קודם אל מול הסככה
            if (p.d[15] > 0.3) continue;
            const d = go(p, q.x, q.z, 1.5, dt);
            head(p, 0, dt, o);
            if (bus && d < 0.3) {
              drop(p);
              s.wait.splice(i, 1);
              s.empty = o.t + 25;
            } else if (!bus && d < 0.15) { p.go = 0; p.h = p.hh; p.solid = true; p.v = p.amp = p.d[11] = 0; }
            continue;
          }
          // ממתינים: מציצים לכיוון שממנו בא האוטובוס (משמאל לפונים אל הכביש)
          const look = Math.sin(o.t * 0.17 + p.seat * 3) > 0.35;
          if (!p.d[15] && !dodge(p, dt) && Math.hypot(p.hx - p.x, p.hz - p.z) > 0.2) { go(p, p.hx, p.hz, 1.2, dt); p.back = true; }
          else if (p.back) { p.back = false; p.h = p.hh; p.v = p.amp = p.d[11] = 0; }
          head(p, look ? G.clamp(G.wrapAngle(s.a + 1.35 - p.h), -1.2, 1.2) : p.phone ? 0 : Math.sin(o.t * 0.3 + p.seat * 7) * 0.6, dt, o, p.phone && !look ? -0.42 : 0);
        }
      }
    }

    // ================= ילדים במגרש ובגן =================
    const pip = (x, z, p) => { let s = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) s = !s; return s; };
    const okAt = (a, x, z, r) => pip(x, z, a.p) && !W.collide(x, z, r).hit && !CROWD.inBuilding(x, z);
    // מרכז פנוי למשחק: כל המעגל בתוך השטח ובלי מתקנים. נבדק פעם אחת לכל מקום
    function court(g) {
      if (g.c !== undefined) return g.c;
      g.c = null;
      const a = g.a;
      for (const rad of a.k === 'pitch' ? [5.5, 3.6] : [3.4, 2.3])
        for (let k = 0; k < 14 && !g.c; k++) {
          const x = a.x1 + R() * (a.x2 - a.x1), z = a.z1 + R() * (a.z2 - a.z1);
          let ok = okAt(a, x, z, 0.8);
          for (let i = 0; i < 8 && ok; i++) for (const f of [0.55, 1]) ok = ok && okAt(a, x + Math.sin(i * 0.785) * rad * f, z + Math.cos(i * 0.785) * rad * f, 0.5);
          if (ok) g.c = { x, z, r: rad };
        }
      return g.c;
    }
    let game = null;
    const ball = { x: 0, y: 0.115, z: 0, vx: 0, vy: 0, vz: 0, to: null, wait: 0, rx: 0 };
    function endGame() {
      for (const p of game.kids) drop(p);
      game = null;
    }
    function surveyPlay(o) {
      if (W.noPlay) { if (game) endGame(); return; } // משחק כדורגל של ממש על המגרש
      const ok = o.hour > 7.5 && o.hour < 20.5 && o.rain < 0.2;
      if (game && (Math.hypot(game.x - o.x, game.z - o.z) > 105 || (!ok && hidden(game.x, game.z, o)))) endGame();
      if (game || !ok) return;
      let best = null, bd = 85;
      for (const g of play) {
        const d = Math.hypot(g.x - o.x, g.z - o.z);
        if (d < bd && court(g) && hidden(g.c.x, g.c.z, o)) { bd = d; best = g; }
      }
      if (!best) return;
      const c = best.c, n = Math.max(3, Math.round((c.r > 5 ? 6 : 5) * (0.5 + 0.5 * scale)));
      game = { x: c.x, z: c.z, r: c.r, kids: [] };
      for (let i = 0; i < n; i++) {
        const p = take(R() < (best.k === 'pitch' ? 0.8 : 0.55) ? 'boy' : 'girl');
        if (!p) break;
        p.d[3] &= ~B.PACK;
        if (best.k === 'pitch') p.scale = 0.78 + R() * 0.12;
        const a = (i / n) * 6.283;
        // שניים רודפים זה אחרי זה, השאר מוסרים כדור
        p.tag = n > 4 && i >= n - 2 ? i - n + 3 : 0;
        p.an = a;
        p.x = p.tx = c.x + Math.sin(a) * c.r * 0.75;
        p.z = p.tz = c.z + Math.cos(a) * c.r * 0.75;
        p.h = a + Math.PI;
        p.t = R() * 2;
        game.kids.push(p);
      }
      ball.x = c.x;
      ball.z = c.z;
      ball.vx = ball.vy = ball.vz = 0;
      ball.to = null;
      ball.wait = 0.5;
    }
    function updatePlay(dt, o) {
      if (!game || !dt) { if (game && vis(ball.x, ball.z, o, 80)) put(ballM, mtx(mb, ball.x, ball.y, ball.z, ball.rx, 0, 0, 1), 0xffffff); return; }
      const KD = game.kids, team = KD.filter((p) => !p.tag), g = game;
      // כדור: קופץ, מתגלגל ונעצר
      const v = Math.hypot(ball.vx, ball.vz);
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      ball.y += ball.vy * dt;
      ball.vy -= 9 * dt;
      if (ball.y < 0.12) { ball.y = 0.12; ball.vy = ball.vy < -1 ? -ball.vy * 0.5 : 0; const f = Math.exp(-0.55 * dt); ball.vx *= f; ball.vz *= f; }
      ball.rx += v * dt * 8;
      if (Math.hypot(ball.x - g.x, ball.z - g.z) > g.r) { const a = Math.atan2(g.x - ball.x, g.z - ball.z), w = Math.min(v, 2); ball.vx = Math.sin(a) * w; ball.vz = Math.cos(a) * w; }
      // השחקן בועט אם הוא עובר ליד הכדור
      if (Math.hypot(ball.x - o.x, ball.z - o.z) < (o.driving ? 1.3 : 0.6)) { ball.vx = Math.sin(o.h) * 5; ball.vz = Math.cos(o.h) * 5; ball.vy = 2; ball.to = null; }
      ball.wait -= dt;
      let chase = ball.to;
      if (!chase || v < 0.6) { chase = null; let bd = 1e9; for (const p of team) { const d = Math.hypot(p.x - ball.x, p.z - ball.z); if (d < bd) { bd = d; chase = p; } } }
      for (const p of KD) {
        if (p.tag) {
          // תופסת: סביב המעגל, עם שינויי כיוון
          p.t -= dt;
          const q = KD.find((e) => e.tag === 3 - p.tag);
          if (p.tag === 1 && p.t < 0) { p.t = 1.5 + R() * 3; g.dir = R() < 0.3 ? -(g.dir || 1) : g.dir || 1; g.sp = R() < 0.15 ? 0 : 1.9 + R() * 1.3; }
          if (p.tag === 1) p.an += ((g.dir || 1) * (g.sp === undefined ? 2 : g.sp) * dt) / g.r;
          else if (q) p.an = q.an - (g.dir || 1) * (0.55 + 0.2 * Math.sin(o.t * 0.8));
          go(p, g.x + Math.sin(p.an) * g.r * 0.98, g.z + Math.cos(p.an) * g.r * 0.98, 3.4, dt);
          head(p, 0, dt, o);
        } else if (p === chase) {
          const d = Math.hypot(p.x - ball.x, p.z - ball.z);
          if (d > 0.42) go(p, ball.x, ball.z, 2.9, dt);
          else {
            p.v = 0;
            gait(p, dt);
            if (ball.wait < 0 && team.length > 1) {
              // בעיטה אל ילד אחר
              let q = p;
              while (q === p) q = team[(R() * team.length) | 0];
              const dx = q.x - ball.x, dz = q.z - ball.z, l = Math.hypot(dx, dz) || 1, s = 3.2 + l * 0.55;
              ball.vx = (dx / l) * s;
              ball.vz = (dz / l) * s;
              ball.vy = R() < 0.5 ? 2.2 : 0.5;
              ball.to = q;
              ball.wait = 0.9;
              p.h = Math.atan2(dx, dz);
              p.amp = 1.2;
              p.d[7] = 0.62;
            }
          }
          head(p, 0, dt, o, -0.2);
        } else {
          // מחזיקים מקום על המעגל, פונים אל הכדור
          p.t -= dt;
          if (p.t < 0) { p.t = 2 + R() * 3; const a = p.an + (R() - 0.5) * 0.7; p.tx = g.x + Math.sin(a) * g.r * 0.72; p.tz = g.z + Math.cos(a) * g.r * 0.72; }
          if (go(p, p.tx, p.tz, 1.7, dt) < 0.2) p.h = G.lerpAngle(p.h, Math.atan2(ball.x - p.x, ball.z - p.z), 1 - Math.exp(-6 * dt));
          head(p, 0, dt, o);
        }
        dodge(p, dt);
      }
      if (vis(ball.x, ball.z, o, 80)) put(ballM, mtx(mb, ball.x, ball.y, ball.z, ball.rx, 0, 0, 1), 0xffffff);
    }

    // ================= מרפסות: כביסה ואנשים =================
    let lines = [];
    const CLOTH = [0xf4f3ee, 0x86a9c8, 0xf0ead8, 0xc65a4e, 0x3f5f8a, 0xe6c25a, 0x7fa98a, 0xe9e9ee, 0x4a4d55, 0xd9a0a8], balc = new Map(), MAXL = isTouch ? 4 : 9;
    function surveyBalconies(o) {
      const L = [], rest = [];
      for (const t of W.tiles.values()) {
        if (!t.grp || Math.abs(t.cx - o.x) > 190 || Math.abs(t.cz - o.z) > 190) continue;
        for (const b of t.B) if (b.wash && b.wash.length && b.minx < o.x + 62 && b.maxx > o.x - 62 && b.minz < o.z + 62 && b.maxz > o.z - 62)
          for (const w of b.wash) { const d = Math.hypot(w.x - o.x, w.z - o.z) + w.y; if (d < 72) (w.h < 0.62 ? L : rest).push([d, w]); }
      }
      L.sort((a, b) => a[0] - b[0]);
      rest.sort((a, b) => a[0] - b[0]);
      lines = o.rain > 0.25 ? [] : L.slice(0, MAXL).map((q) => q[1]);
      // אנשים שנשענים על המעקה, ביום ובערב
      const want = new Set(o.rain > 0.25 || o.hour < 7 || o.hour > 22.5 || scale < 0.6 ? [] : rest.slice(0, isTouch ? 1 : 4).map((q) => q[1]));
      for (const [w, p] of balc) if (!want.has(w)) { drop(p); balc.delete(w); }
      for (const w of want) {
        if (balc.has(w)) continue;
        const p = take();
        if (!p) break;
        const s = Math.sin(w.a), k = Math.cos(w.a), u = (w.h - 0.81) * 3 * Math.max(0.2, w.w / 2 - 0.5);
        p.solid = false;
        p.d[3] &= ~(B.PACK | B.BAG | B.HANDBAG | B.HAT);
        p.x = w.x - s * 0.36 + k * u;
        p.z = w.z - k * 0.36 - s * u;
        p.y = w.y - 0.02;
        p.h = w.a + (R() - 0.5) * 0.5;
        p.d[24] = p.d[25] = 0.35;
        p.d[26] = 0.22;
        p.d[27] = 1;
        balc.set(w, p);
      }
    }
    function updateBalconies(dt, o) {
      for (const [, p] of balc) head(p, Math.sin(o.t * 0.2 + p.seat * 4) * 0.8, dt, o, -0.25);
      for (const w of lines) {
        if (!vis(w.x, w.z, o, 95)) continue;
        const s = Math.sin(w.a), k = Math.cos(w.a), L = Math.min(2.6, w.w - 0.35), y = w.y + 0.9, d = 0.2, X = (u) => w.x + s * d + k * u, Z = (u) => w.z + k * d - s * u, sd = Math.floor(w.h * 9973);
        line(X(-L / 2), y, Z(-L / 2), X(L / 2), y, Z(L / 2), 0.007, 0xd8d8d2);
        for (const e of [-L / 2, L / 2]) line(X(e), y, Z(e), X(e) - s * d, y - 0.02, Z(e) - k * d, 0.011, 0x9aa1a5);
        // בגדים צמודים זה לזה, כל אחד מתנדנד בקצב שלו
        let u = -L / 2 + 0.12, i = 0;
        while (u < L / 2 - 0.3) {
          const r = (sd * (i + 3) * 7919) % 101, sh = r % 5 < 2, wd = sh ? 0.66 : 0.5 + (r % 3) * 0.06, c = CLOTH[(r + i) % 10];
          if (u + wd > L / 2) break;
          const a = -(0.05 + gust * 0.42) * (1 + 0.55 * Math.sin(o.t * (2.3 + (r % 4) * 0.21) + u * 2.1 + sd)), z2 = 0.07 * gust * Math.sin(o.t * 1.7 + r);
          mtx(mb, X(u + wd / 2), y - 0.005, Z(u + wd / 2), a, w.a, z2, 1);
          if (!sh) mb.scale(s3.set(wd / 0.52, 0.72 + (r % 7) * 0.06, 1));
          put(sh ? shirtM : towelM, mb, c);
          u += wd + 0.05;
          i++;
        }
      }
    }

    // ================= עלים ברוח =================
    const LEAF = [0x9a7a34, 0xb08a3a, 0x7c5a2c, 0x8a8a3c, 0x6f7f38, 0xc49a45, 0xa3622c], leaves = [];
    let gust = 0.3, wx = 1, wz = 0;
    for (let i = 0; i < NLEAF; i++) leaves.push({ x: 1e9, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: R() * 6, b: 0, c: 0, wa: 0, air: false, s: 0.95 + R() * 0.75, ph: R() * 9, col: LEAF[(R() * 7) | 0] });
    leaves.forEach((l, i) => leafM.setColorAt(i, col.setHex(l.col)));
    const wakes = [];
    function updateLeaves(dt, o) {
      // רוח: משבים איטיים, חזקה יותר בגשם
      const w = o.t * 0.09;
      gust = G.clamp(0.32 + 0.3 * Math.sin(o.t * 0.37) * Math.sin(o.t * 0.113 + 1) + 0.18 * Math.sin(o.t * 0.9 + 2) + o.rain * 0.35, 0.04, 1);
      wx = Math.sin(0.8 + Math.sin(w) * 0.6);
      wz = Math.cos(0.8 + Math.sin(w) * 0.6);
      wakes.length = 0;
      if (o.driving && Math.abs(o.v) > 3) wakes.push(o.x, o.z, Math.sin(o.h) * o.v, Math.cos(o.h) * o.v, 2.1);
      const tr = api.TR && api.TR();
      if (tr) for (const c of tr.cars) if (c.v > 4 && !c.bike && near(c, o.x, o.z, 22) && wakes.length < 30) wakes.push(c.x, c.z, c.dx * c.v, c.dz * c.v, c.bus ? 2.6 : 1.9);
      let budget = first ? NLEAF : 3;
      const wet = o.rain > 0.25;
      leafM.count = 0;
      for (const l of leaves) {
        if (Math.abs(l.x - o.x) > 27 || Math.abs(l.z - o.z) > 27) {
          if (budget-- <= 0) continue;
          // עלה חדש סביב השחקן, ובנסיעה — לפניו
          const a = R() * 6.283, d = first ? 3 + R() * 22 : 12 + R() * 14, f = o.driving ? G.clamp(o.v, -8, 12) : 0, x = o.x + Math.sin(a) * d + Math.sin(o.h) * f, z = o.z + Math.cos(a) * d + Math.cos(o.h) * f;
          if (Math.abs(x - o.x) > 26 || Math.abs(z - o.z) > 26 || CROWD.inBuilding(x, z)) continue;
          l.x = x;
          l.z = z;
          l.air = !wet && R() < 0.4;
          l.y = l.air ? 1 + R() * 4 : 0.05;
          l.vx = l.vy = l.vz = 0;
          l.b = l.c = 0;
        }
        if (dt > 0) {
          for (let i = 0; i < wakes.length; i += 5) {
            const rx = l.x - wakes[i], rz = l.z - wakes[i + 1], d2 = rx * rx + rz * rz, m = wakes[i + 4];
            if (d2 > m * m || l.y > 1.6) continue;
            // מערבולת של רכב עובר: נסחפים אחריו ונזרקים הצידה ולמעלה
            const f = wet ? 0.12 : 0.36, d = Math.sqrt(d2) || 1;
            l.vx = wakes[i + 2] * f + (rx / d) * 1.2 + (R() - 0.5);
            l.vz = wakes[i + 3] * f + (rz / d) * 1.2 + (R() - 0.5);
            l.vy = (wet ? 0.5 : 1.3) + R() * 1.5;
            l.air = true;
          }
          if (!l.air && !wet && gust > 0.42 && R() < dt * gust * 0.8) { l.air = true; l.vy = 0.5 + R() * 1.1; }
          if (l.air) {
            const k = 1 - Math.exp(-1.6 * dt), sw = Math.sin(o.t * 2.6 + l.ph) * 0.7, g2 = 0.5 + gust * 3.2;
            l.vx += (wx * g2 - wz * sw - l.vx) * k;
            l.vz += (wz * g2 + wx * sw - l.vz) * k;
            l.vy += (-0.75 + 0.35 * Math.sin(o.t * 1.9 + l.ph * 3) - l.vy) * k;
            l.x += l.vx * dt;
            l.y += l.vy * dt;
            l.z += l.vz * dt;
            l.a += (1.5 + l.ph * 0.2) * dt;
            l.b = Math.sin(o.t * 3.1 + l.ph) * 1.1;
            l.c = Math.sin(o.t * 2.3 + l.ph * 2) * 0.9;
            if (l.y < 0.05) { l.y = 0.05; l.vy = 0; if (gust < 0.5 || R() < 0.1) l.air = false; }
          } else {
            l.b *= 1 - Math.min(1, dt * 8);
            l.c *= 1 - Math.min(1, dt * 8);
          }
        }
        if (l.x > 1e8 || !vis(l.x, l.z, o, 32)) continue;
        put(leafM, mtx(mb, l.x, l.y, l.z, l.b, l.a, l.c, l.s), l.col);
      }
    }

    // ================= השוק המקורה: מוכרים מאחורי הדלפקים וקונים במעבר =================
    const ML = W.indoor && G.LANDMARKS && G.LANDMARKS.mall, MK = W.indoor && !ML && G.LANDMARKS ? G.LANDMARKS.market : null, MF = MK && MK.f, mk = [];
    let mkOn = false;
    if (MK) for (let i = 0; i < (isTouch ? 11 : 24); i++) mk.push(CROWD.extra({ solid: false }));
    const mkAt = (p, x, z) => { p.x = MF.x + MF.ux * x + MF.nx * z; p.z = MF.z + MF.uz * x + MF.nz * z; };
    function updateMarket(dt, o) {
      if (!MK) return;
      const lx = (o.x - MF.x) * MF.ux + (o.z - MF.z) * MF.uz, lz = (o.x - MF.x) * MF.nx + (o.z - MF.z) * MF.nz, on = Math.abs(lx) < 30 && lz > -28 && lz < MK.L + 28 && o.hour > 6.5 && o.hour < 21;
      const nv = isTouch ? 5 : 11, S0 = 10, PIT = 5.6, NS = Math.floor((MK.L - 19) / PIT);
      if (!on) { if (mkOn) for (const p of mk) p.on = false; mkOn = false; return; }
      mk.forEach((p, i) => {
        if (i < nv) {
          // מוכר: הדוכנים הקרובים אליי, לסירוגין בשני הצדדים
          const s = i & 1 ? 1 : -1, base = G.clamp(Math.round((lz - S0) / PIT - nv / 4), 0, NS - Math.ceil(nv / 2)), k = base + (((i >> 1) - (base % Math.ceil(nv / 2)) + Math.ceil(nv / 2) * 2) % Math.ceil(nv / 2)), id = k * 2 + (s > 0 ? 1 : 0);
          if (!mkOn || p.slot !== id) {
            const far = !mkOn || Math.abs(S0 + (k + 0.5) * PIT - lz) > 9 || Math.abs(lx) > 9;
            if (!far && p.on) return;
            CROWD.dress(p, ['man', 'dati', 'man', 'haredi', 'modest'][id % 5]);
            Object.assign(p, { on: true, y: 0, roll: 0, v: 0, amp: 0, slot: id, seat: id * 1.7 });
            p.d[3] &= ~(B.PACK | B.BAG | B.HANDBAG);
            mkAt(p, s * 6.1, S0 + (k + 0.5) * PIT + Math.sin(id * 3.1) * 1.2);
            p.hh = p.h = Math.atan2(-s * MF.ux, -s * MF.uz);
          }
          const d = Math.hypot(o.x - p.x, o.z - p.z), yaw = d < 7 ? G.clamp(G.wrapAngle(Math.atan2(o.x - p.x, o.z - p.z) - p.h), -1.2, 1.2) : Math.sin(o.t * 0.4 + p.seat) * 0.6;
          head(p, yaw, dt, o, 0);
        } else {
          // קונה: הולך לאורך המעבר, ועוצר מול דוכנים
          const pz = (p.x - MF.x) * MF.nx + (p.z - MF.z) * MF.nz;
          if (!mkOn || Math.abs(pz - lz) > 48) {
            CROWD.dress(p, ['modest', 'man', 'dati', 'woman', 'haredi', 'modest', 'man'][(R() * 7) | 0]);
            const z = G.clamp(mkOn ? lz + (R() < 0.5 ? -1 : 1) * (30 + R() * 14) : lz + (R() - 0.5) * 70, 4, MK.L - 4), sd = i & 1 ? 1 : -1;
            Object.assign(p, { on: true, y: 0, roll: 0, v: 0, amp: 0, sd, wait: R() * 4, tz: z });
            p.d[3] &= ~B.PACK;
            mkAt(p, sd * (1 + R() * 1.6), z);
            p.gx = p.x; p.gz = p.z;
          }
          if (p.wait > 0) {
            p.wait -= dt;
            p.v = 0; gait(p, dt);
            p.h = G.lerpAngle(p.h, Math.atan2(p.sd * MF.ux, p.sd * MF.uz), 1 - Math.exp(-4 * dt));
            head(p, Math.sin(o.t * 0.7 + i) * 0.5, dt, o, -0.2);
            if (p.wait <= 0) { const z = G.clamp(p.tz + (R() < 0.5 ? -1 : 1) * (4 + R() * 14), 4, MK.L - 4), x = p.sd * (1.2 + R() * 1.7); p.tz = z; p.gx = MF.x + MF.ux * x + MF.nx * z; p.gz = MF.z + MF.uz * x + MF.nz * z; }
          } else {
            // לא דורכים על השחקן
            if (Math.hypot(o.x - p.x, o.z - p.z) < 0.9) { p.v = 0; gait(p, dt); p.wait = 0.8; return; }
            if (go(p, p.gx, p.gz, 1.1, dt) < 0.25) p.wait = 2 + R() * 6;
            head(p, 0, dt, o, 0);
          }
        }
      });
      mkOn = true;
    }

    // ================= קניון שרונים: קונים שמטיילים משני צדי האולם, ומוכרים בחנויות =================
    const mlP = [];
    let mlOn = false;
    if (ML) for (let i = 0; i < (isTouch ? 12 : 22); i++) mlP.push(CROWD.extra({ solid: false }));
    function updateMall(dt, o) {
      if (!ML) return;
      const [lx, lz] = ML.loc(o.x, o.z), on = Math.abs(lx) < 30 && lz > -26 && lz < ML.L + 26;
      if (!on) { if (mlOn) for (const p of mlP) p.on = false; mlOn = false; return; }
      const nv = isTouch ? 4 : 8, L = ML.L, at = (p, x, z) => { const q = ML.wld(x, z); p.x = q[0]; p.z = q[1]; };
      mlP.forEach((p, i) => {
        if (!mlOn) {
          CROWD.dress(p, ['modest', 'man', 'dati', 'woman', 'haredi', 'modest', 'man'][(R() * 7) | 0]);
          Object.assign(p, { on: true, y: 0, roll: 0, v: 0, amp: 0, sd: i & 1 ? 1 : -1, wait: R() * 5, seat: i * 1.7 });
          p.d[3] &= ~B.PACK;
          if (i < nv) { p.d[3] &= ~(B.BAG | B.HANDBAG); at(p, p.sd * 13.3, 4.5 + (((i >> 1) * 1.5 + 0.75) % 6) * ((L - 7) / 6)); p.hh = p.h = Math.atan2(-p.sd * ML.I.ux, -p.sd * ML.I.uz); }
          else { p.lx = p.sd * (4.6 + R() * 2); p.lz = 5 + R() * (L - 8); at(p, p.lx, p.lz); p.gx = p.x; p.gz = p.z; }
        }
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (i < nv) return head(p, d < 6 ? G.clamp(G.wrapAngle(Math.atan2(o.x - p.x, o.z - p.z) - p.h), -1.2, 1.2) : Math.sin(o.t * 0.4 + p.seat) * 0.6, dt, o, 0);
        if (p.wait > 0) {
          p.wait -= dt; p.v = 0; gait(p, dt);
          p.h = G.lerpAngle(p.h, Math.atan2(p.sd * ML.I.ux, p.sd * ML.I.uz), 1 - Math.exp(-4 * dt));
          head(p, Math.sin(o.t * 0.7 + i) * 0.5, dt, o, -0.1);
          if (p.wait <= 0) { p.lz = G.clamp(p.lz + (R() < 0.5 ? -1 : 1) * (5 + R() * 16), 4.5, L - 3); p.lx = p.sd * (4.6 + R() * 2); const q = ML.wld(p.lx, p.lz); p.gx = q[0]; p.gz = q[1]; }
        } else {
          if (d < 0.9) { p.v = 0; gait(p, dt); p.wait = 0.8; return; }
          if (go(p, p.gx, p.gz, 1.1, dt) < 0.25) p.wait = 2 + R() * 7;
          head(p, 0, dt, o, 0);
        }
      });
      mlOn = true;
    }

    // ================= לולאה =================
    const dir = new T.Vector3();
    return {
      riders, stops, tables, play, pools, leaves, balc,
      get lines() { return lines; }, get game() { return game; }, get free() { return free.length; }, ball, court,
      setScale(k) { scale = k; },
      update(dt, t, o) {
        o.t = t;
        const c = o.cam;
        persp = !!c.isPerspectiveCamera;
        cx = c.position.x;
        cz = c.position.z;
        c.getWorldDirection(dir);
        fx = dir.x;
        fz = dir.z;
        for (const im of pools) { im.count = 0; im.castShadow = false; }
        const jump = Math.hypot(o.x - lastX, o.z - lastZ) > 40;
        if (jump) first = true;
        lookT -= dt;
        if (jump || lookT < 0) {
          lookT = 0.6;
          surveyCafe(o);
          surveyStops(o);
          surveyPlay(o);
          surveyBalconies(o);
        }
        if (!(W.indoor && W.indoor(o.x, o.z))) updateLeaves(dt, o);
        updateRiders(dt, o);
        updateProps(dt, o);
        updateCafe(dt, o);
        updateStops(dt, o);
        updatePlay(dt, o);
        updateBalconies(dt, o);
        updateMarket(dt, o);
        updateMall(dt, o);
        wheelM.castShadow = cycleM.castShadow;
        first = false;
        lastX = o.x;
        lastZ = o.z;
        for (const im of pools) {
          im.visible = im.count > 0;
          if (!im.visible) continue;
          im.instanceMatrix.needsUpdate = true;
          im.instanceColor.needsUpdate = true;
        }
      },
    };
  };
})();
