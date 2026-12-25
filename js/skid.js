// תחושת מהירות: סימני צמיגים ועשן בהחלקה, חלקיקי אוויר שחולפים על פני המצלמה, ושריקה כשעוברים צמוד לרכב.
// מראה וקול בלבד — ההחלקה עצמה מחושבת ב־updateVehicle (js/game.js) ונשמרת ב־v.slip
(function () {
  'use strict';
  const G = window.G, T = THREE;
  G.makeSkid = function (scene, W, FX, isTouch) {
    // ---------- סימני צמיגים: רצועה אחת לכל העיר, הישן נמחק ----------
    const N = isTouch ? 140 : 320, LIFE = 14;
    const pos = new Float32Array(N * 12), col = new Float32Array(N * 16), born = new Float32Array(N).fill(-99), str = new Float32Array(N), idx = new Uint16Array(N * 6);
    for (let i = 0; i < N; i++) idx.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
    const g = new T.BufferGeometry(), aP = new T.BufferAttribute(pos, 3), aC = new T.BufferAttribute(col, 4);
    aP.setUsage(T.DynamicDrawUsage);
    aC.setUsage(T.DynamicDrawUsage);
    g.setAttribute('position', aP);
    g.setAttribute('color', aC);
    g.setIndex(new T.BufferAttribute(idx, 1));
    const mat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    const marks = new T.Mesh(g, mat);
    marks.frustumCulled = false;
    marks.renderOrder = 6;
    marks.visible = false;
    scene.add(marks);
    let head = 0, now = 0, live = 0, fadeT = 0;
    const last = [null, null];
    function quad(a, b, w, k) {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w, nz = (dx / L) * w, y = 0.056;
      pos.set([a[0] + nx, y, a[1] + nz, a[0] - nx, y, a[1] - nz, b[0] - nx, y, b[1] - nz, b[0] + nx, y, b[1] + nz], head * 12);
      born[head] = now;
      str[head] = k;
      for (let v = 0; v < 4; v++) col.set([0.02, 0.02, 0.022, k], head * 16 + v * 4);
      head = (head + 1) % N;
      live = LIFE;
      aP.needsUpdate = aC.needsUpdate = true;
    }

    // ---------- אוויר: קווים דקים שעומדים בעולם, והנסיעה חולפת על פניהם ----------
    const M = isTouch ? 22 : 40, sp = new Float32Array(M * 6), pt = [], R = 13;
    const sg = new T.BufferGeometry(), aS = new T.BufferAttribute(sp, 3);
    aS.setUsage(T.DynamicDrawUsage);
    sg.setAttribute('position', aS);
    const sm = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    const air = new T.LineSegments(sg, sm);
    air.frustumCulled = false;
    air.renderOrder = 7;
    air.visible = false;
    scene.add(air);
    for (let i = 0; i < M; i++) pt.push([0, -99, 0]);
    let airK = 0;
    function stepAir(dt, v, cam, night) {
      const s = v ? Math.abs(v.v) : 0, want = v && !v.auto ? G.clamp((s - 13) / 14, 0, 1) : 0;
      // ירדו מהרכב (גם תוך כדי נסיעה): אין יותר רוח
      airK = v ? airK + (want - airK) * (1 - Math.exp(-4 * dt)) : 0;
      air.visible = airK > 0.02;
      if (!air.visible) return;
      const a = v.h - (v.slip || 0), fx = Math.sin(a), fz = Math.cos(a), len = 0.25 + s * 0.035, c = cam.position;
      for (let i = 0; i < M; i++) {
        const p = pt[i];
        let along = (p[0] - v.x) * fx + (p[2] - v.z) * fz;
        // מאחור או רחוק מדי: מופיע מחדש קדימה, אף פעם לא ממש מול הפנים
        if (along < -7 || along > 34 || p[1] < 0 || Math.hypot(p[0] - v.x, p[2] - v.z) > 40) {
          along = 12 + Math.random() * 20;
          const side = (Math.random() < 0.5 ? -1 : 1) * (2.2 + Math.random() * (R - 5));
          p[0] = v.x + fx * along + fz * side;
          p[1] = 0.5 + Math.random() * 4.2;
          p[2] = v.z + fz * along - fx * side;
        }
        const near = Math.hypot(p[0] - c.x, p[1] - c.y, p[2] - c.z) < 1.2 ? 0 : len;
        sp.set([p[0], p[1], p[2], p[0] + fx * near, p[1], p[2] + fz * near], i * 6);
      }
      aS.needsUpdate = true;
      sm.opacity = airK * (night > 0.4 ? 0.26 : 0.5);
    }

    let passCd = 0, smokeT = 0;
    const seen = new Map();
    return {
      marks,
      get power() { return this.k; },
      k: 0,
      update(dt, v, cam, TR, night, wet, onPass) {
        if (dt <= 0) return;
        now += dt;
        stepAir(dt, v, cam, night);
        // ---------- החלקה ----------
        let k = 0;
        if (v && !v.auto) {
          const s = Math.abs(v.v), slip = Math.abs(v.slip || 0);
          k = Math.max(G.clamp((slip - 0.07) / 0.25, 0, 1), v.brkIn === 2 && s > 5 ? 0.75 : v.brkIn === 1 && s > 13 ? 0.45 : 0) * G.clamp(s / 6, 0, 1);
          const q = W.nearestRoad ? W.nearestRoad(v.x, v.z, 16) : null, off = !!W.nearestRoad && (!q || q.d > q.seg.w / 2);
          if (off) k = 0;
          if (FX) FX.offRoad = off;
        }
        this.k = k;
        if (k > 0.1) {
          const fx = Math.sin(v.h), fz = Math.cos(v.h), two = v.P.hide ? 2 : 1, back = v.P.hide ? v.P.len * 0.31 : 0.52, half = v.P.hide ? 0.72 : 0;
          for (let i = 0; i < two; i++) {
            const o = i ? half : -half, p = [v.x - fx * back + fz * o, v.z - fz * back - fx * o], l = last[i];
            if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 3) last[i] = p;
            else if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.3) {
              quad(l, p, v.P.hide ? 0.1 : 0.05, 0.5 * k * (1 - 0.7 * wet));
              last[i] = p;
            }
          }
          smokeT -= dt;
          if (FX && smokeT <= 0 && wet < 0.4 && v.type !== 'bike') {
            smokeT = isTouch ? 0.07 : 0.035;
            const o = two > 1 ? (Math.random() < 0.5 ? -half : half) : 0;
            FX.smoke(v.x - fx * back + fz * o, v.z - fz * back - fx * o, fx * v.v * 0.25, fz * v.v * 0.25, k);
          }
        } else last[0] = last[1] = null;
        // דהייה: ארבע פעמים בשנייה מספיק
        if (live > 0 && (fadeT -= dt) <= 0) {
          fadeT = 0.25;
          live -= 0.25;
          for (let i = 0; i < N; i++) {
            const a = str[i] * G.clamp(1 - (now - born[i]) / LIFE, 0, 1);
            col[i * 16 + 3] = col[i * 16 + 7] = col[i * 16 + 11] = col[i * 16 + 15] = a;
          }
          aC.needsUpdate = true;
        }
        marks.visible = live > 0;
        // ---------- עוברים צמוד לרכב ----------
        passCd -= dt;
        if (!v || v.auto || !TR || Math.abs(v.v) < 9) return seen.clear();
        const fx = Math.sin(v.h), fz = Math.cos(v.h);
        for (const c of TR.cars) {
          const dx = c.x - v.x, dz = c.z - v.z;
          if (!c.e || Math.abs(dx) + Math.abs(dz) > 16) { seen.delete(c); continue; }
          const al = dx * fx + dz * fz, was = seen.get(c), sd = Math.abs(dx * fz - dz * fx) - v.P.r - 0.9;
          seen.set(c, al);
          // הרכב עבר מלפנינו לאחורינו (או להפך) ממש עכשיו
          if (was === undefined || was * al > 0 || sd > 1.5 || passCd > 0 || v.blocked > 0) continue;
          const rel = Math.hypot(fx * v.v - (c.dx || 0) * (c.v || 0), fz * v.v - (c.dz || 0) * (c.v || 0));
          if (rel < 7) continue;
          passCd = 0.5;
          onPass(G.clamp(rel / 32, 0.2, 1) * (1 - 0.35 * G.clamp(sd, 0, 1.5)), dx * fz - dz * fx > 0 ? -1 : 1, !!c.bus);
        }
      },
    };
  };
})();
