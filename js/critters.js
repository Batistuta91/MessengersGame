// חיות רחוב: להקות יונים שמנקרות על המדרכה ומתעופפות כשמתקרבים אליהן, וחתולים שיושבים, מסתובבים ובורחים.
// הכול בכמה רשתות מופעים בלבד; החיות חיות רק סביב השחקן וממוקמות מחדש כשמתרחקים.
(function () {
  'use strict';
  const G = window.G, T = THREE;

  G.makeCritters = function (api) {
    const { scene, W, isTouch, sound } = api, K = G.RIDE_KIT;
    if (!K || !K.loft || !W.nearestRoad) return null;
    const { fuse, loft, sph, rod } = K, R = Math.random;
    const mat = new T.MeshLambertMaterial({ vertexColors: true }), matW = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const pool = (geo, n, m, cast) => {
      const im = new T.InstancedMesh(geo, m || mat, n);
      im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      im.castShadow = !!cast;
      im.receiveShadow = true;
      im.frustumCulled = false;
      const c = new T.Color(1, 1, 1);
      for (let i = 0; i < n; i++) im.setColorAt(i, c);
      scene.add(im);
      return im;
    };
    const m4 = new T.Matrix4(), mb = new T.Matrix4(), ml = new T.Matrix4(), q4 = new T.Quaternion(), e3 = new T.Euler(0, 0, 0, 'YXZ'), p3 = new T.Vector3(), s3 = new T.Vector3();
    const mtx = (out, x, y, z, rx, ry, rz, s) => out.compose(p3.set(x, y, z), q4.setFromEuler(e3.set(rx, ry, rz)), s3.set(s, s, s));
    const HIDE = new T.Matrix4().makeTranslation(0, -60, 0).scale(new T.Vector3(0.001, 0.001, 0.001));
    // נקודה פנויה על מדרכה סביב (x,z)
    function walkSpot(x, z, off) {
      const r = W.nearestRoad(x, z, 48, (o) => o.rd.t !== 'service');
      if (!r) return null;
      const s = (x - r.x) * -r.dz + (z - r.z) * r.dx > 0 ? 1 : -1, d = r.seg.w / 2 + off, px = r.x - r.dz * s * d, pz = r.z + r.dx * s * d;
      const q = W.nearestRoad(px, pz, 16);
      if (q && q.d < q.seg.w / 2 + 0.7) return null;
      if ((W.inBuilding && W.inBuilding(px, pz)) || W.collide(px, pz, 0.7).hit) return null;
      return { x: px, z: pz, dx: r.dx, dz: r.dz, nx: -r.dz * s, nz: r.dx * s };
    }

    // ================= יונים =================
    const FL = isTouch ? 3 : 5, PER = isTouch ? 7 : 10, NB = FL * PER;
    const bodyG = fuse([
      [loft([[-0.17, 0.115, 0.03, 0.006], [-0.1, 0.12, 0.035, 0.022], [-0.03, 0.125, 0.052, 0.05], [0.05, 0.135, 0.05, 0.056], [0.1, 0.16, 0.034, 0.042], [0.12, 0.195, 0.024, 0.026]], 12, 2), '#aab2bd'],
      [loft([[-0.185, 0.113, 0.034, 0.005], [-0.13, 0.117, 0.03, 0.01]], 8, 1), '#4b515b'],
      [sph(0.03), '#5f7f78', 0, 0.187, 0.108, 0, 0, 0, 0.95, 1, 0.9], [sph(0.027), '#7b8490', 0, 0.222, 0.122, 0, 0, 0, 0.9, 1, 1.15], [new T.ConeGeometry(0.008, 0.03, 5), '#3b3a3d', 0, 0.218, 0.163, Math.PI / 2],
      rod([0.02, 0.085, 0.01], [0.022, 0.005, 0.02], 0.005, '#c4574a'), rod([-0.02, 0.085, 0.01], [-0.022, 0.005, 0.02], 0.005, '#c4574a'),
      // כנפיים מקופלות
      [loft([[-0.14, 0.13, 0.008, 0.01, 2, 0.03], [-0.04, 0.142, 0.012, 0.036, 2, 0.05], [0.05, 0.148, 0.01, 0.032, 2, 0.046]], 8, 2), '#8d96a3'], [loft([[-0.14, 0.13, 0.008, 0.01, 2, -0.03], [-0.04, 0.142, 0.012, 0.036, 2, -0.05], [0.05, 0.148, 0.01, 0.032, 2, -0.046]], 8, 2), '#8d96a3'],
    ]);
    // כנף פרוסה: שני משולשים וקצה כהה
    const wing = (s) => {
      const P = [[0, 0.07], [0.15, 0.085], [0.17, -0.05], [0, -0.075], [0.31, -0.01], [0.27, -0.075]], F = [[0, 1, 2], [0, 2, 3], [1, 4, 5], [1, 5, 2]], pos = [], col = [], nor = [], a = new T.Color('#b4bcc7'), b = new T.Color('#50565f');
      F.forEach((f, i) => { for (const k of s > 0 ? f : [f[0], f[2], f[1]]) { pos.push(P[k][0] * s, 0, P[k][1]); nor.push(0, 1, 0); const c = i < 2 ? a : b; col.push(c.r, c.g, c.b); } });
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      return g;
    };
    const bodyM = pool(bodyG, NB, mat, true), wingL = pool(wing(1), NB, matW, false), wingR = pool(wing(-1), NB, matW, false);
    const tones = ['#ffffff', '#dfe5ee', '#c5ccd6', '#b9a99c', '#8f959e', '#f4f4f4'], col = new T.Color();
    const flocks = [];
    for (let f = 0; f < FL; f++) {
      const birds = [];
      for (let i = 0; i < PER; i++) {
        const k = f * PER + i;
        col.set(tones[(R() * tones.length) | 0]);
        for (const im of [bodyM, wingL, wingR]) { im.setColorAt(k, col); im.setMatrixAt(k, HIDE); }
        birds.push({ k, x: 0, y: 0, z: 0, h: 0, tx: 0, tz: 0, vx: 0, vy: 0, vz: 0, ph: R() * 9, wait: 0, peck: 0, go: 0, s: 1.25 + R() * 0.25 });
      }
      flocks.push({ st: 0, x: 0, z: 0, t: f * 0.4, birds });
    }
    function land(fl, cx, cz, first) {
      const a = R() * 6.283, d = first ? 14 + R() * 50 : 45 + R() * 40, s = walkSpot(cx + Math.sin(a) * d, cz + Math.cos(a) * d, 1.7 + R() * 1.2);
      if (!s) return false;
      fl.x = s.x;
      fl.z = s.z;
      fl.d = s;
      for (const b of fl.birds) {
        // מפוזרות לאורך המדרכה, לא על הכביש
        const u = (R() - 0.5) * 4.6, v = (R() - 0.35) * 1.3;
        b.x = b.tx = s.x + s.dx * u + s.nx * v;
        b.z = b.tz = s.z + s.dz * u + s.nz * v;
        b.y = 0;
        b.h = R() * 6.283;
        b.wait = R() * 2;
        b.go = 0;
      }
      fl.st = 1;
      return true;
    }
    function scare(fl, x, z, power) {
      fl.st = 2;
      fl.t = 0;
      const ax = fl.x - x, az = fl.z - z, L = Math.hypot(ax, az) || 1;
      for (const b of fl.birds) {
        const bx = b.x - x, bz = b.z - z, l = Math.hypot(bx, bz) || 1;
        // כל אחת בורחת לכיוון קצת אחר, וגם הזינוק לא מתחיל ברגע אחד
        const dx = bx / l + (ax / L) * 0.8 + (R() - 0.5) * 0.7, dz = bz / l + (az / L) * 0.8 + (R() - 0.5) * 0.7, m = Math.hypot(dx, dz) || 1, v = 5 + R() * 3 + power * 0.15;
        b.vx = (dx / m) * v;
        b.vz = (dz / m) * v;
        b.vy = 3.4 + R() * 1.8;
        b.go = R() * 0.28 + l * 0.02;
      }
      if (sound && L < 28) sound(L);
    }
    function updateBirds(dt, t, o) {
      for (const fl of flocks) {
        const dp = Math.hypot(fl.x - o.x, fl.z - o.z);
        if (fl.st === 0) {
          fl.t -= dt;
          if (fl.t <= 0 && (!o.day || !land(fl, o.x, o.z, o.first))) fl.t = o.first ? 0.05 : 0.5 + R();
          continue;
        }
        if (fl.st === 1) {
          if (dp > 120 || !o.day) {
            fl.st = 0;
            fl.t = R();
            for (const b of fl.birds) for (const im of [bodyM, wingL, wingR]) im.setMatrixAt(b.k, HIDE);
            continue;
          }
          if (dp < (o.ride ? 6.5 + Math.abs(o.v) * 0.55 : o.run ? 6 : 3.6)) scare(fl, o.x, o.z, Math.abs(o.v));
        }
        let up = 0;
        if (fl.st === 2) fl.t += dt;
        for (const b of fl.birds) {
          let rx = 0, fly = false;
          if (fl.st === 2 && (b.go -= dt) <= 0) {
            fly = true;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            b.vy += (1.5 - b.vy) * Math.min(1, 0.9 * dt);
            const sp = 1 + 0.35 * dt;
            b.vx *= sp;
            b.vz *= sp;
            // פונות יחד בקשת רחבה
            const w = 0.35 * dt, c = Math.cos(w), s = Math.sin(w), vx = b.vx * c + b.vz * s;
            b.vz = b.vz * c - b.vx * s;
            b.vx = vx;
            b.h = Math.atan2(b.vx, b.vz);
            rx = -0.35 * Math.max(0, Math.min(1, b.vy / 4));
            up = Math.max(up, b.y);
          } else {
            const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz);
            if (d > 0.04) {
              const st = Math.min(d, 0.42 * dt);
              b.x += (dx / d) * st;
              b.z += (dz / d) * st;
              b.h = G.lerpAngle(b.h, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
              rx = Math.sin(t * 15 + b.ph) * 0.07;
            } else {
              b.wait -= dt;
              // מנקרת: ראש למטה שלוש פעמים, ואז הולכת קצת
              const p = (t * 1.6 + b.ph) % 4;
              rx = p < 2.2 ? 0.75 * Math.pow(Math.abs(Math.sin(p * 4.28)), 1.5) : 0;
              if (b.wait <= 0) {
                b.wait = 1.5 + R() * 4;
                const u = (R() - 0.5) * 4.6, v = (R() - 0.35) * 1.3, S = fl.d;
                b.tx = S.x + S.dx * u + S.nx * v;
                b.tz = S.z + S.dz * u + S.nz * v;
              }
            }
          }
          mtx(mb, b.x, b.y + (rx > 0.1 ? 0.012 : 0), b.z, rx, b.h, 0, o.box && Math.abs(b.x - o.x) + Math.abs(b.z - o.z) < o.box ? 1e-4 : b.s); // לא עפות דרך הרכב שיושבים בו
          bodyM.setMatrixAt(b.k, mb);
          if (fly) {
            const w = Math.sin(t * 34 + b.ph) * 0.95 + 0.15;
            wingL.setMatrixAt(b.k, m4.multiplyMatrices(mb, mtx(ml, 0.03, 0.165, 0.01, 0, 0, w, 1)));
            wingR.setMatrixAt(b.k, m4.multiplyMatrices(mb, mtx(ml, -0.03, 0.165, 0.01, 0, 0, -w, 1)));
          } else {
            wingL.setMatrixAt(b.k, HIDE);
            wingR.setMatrixAt(b.k, HIDE);
          }
        }
        if (fl.st === 2 && (fl.t > 9 || up > 24)) {
          fl.st = 0;
          fl.t = 2 + R() * 4;
          for (const b of fl.birds) for (const im of [bodyM, wingL, wingR]) im.setMatrixAt(b.k, HIDE);
        }
      }
      for (const im of [bodyM, wingL, wingR]) im.instanceMatrix.needsUpdate = true;
    }

    // ================= חתולים =================
    const NC = isTouch ? 3 : 5, W1 = '#ffffff', head = (y, z) => [
      [sph(0.058), W1, 0, y, z, 0, 0, 0, 1, 0.92, 0.95], [sph(0.026), '#fff6ec', 0, y - 0.018, z + 0.045, 0, 0, 0, 1.1, 0.75, 0.8], [sph(0.007), '#d98f86', 0, y - 0.006, z + 0.066],
      [new T.ConeGeometry(0.024, 0.05, 4), W1, 0.034, y + 0.06, z - 0.005, 0, 0.5, -0.2], [new T.ConeGeometry(0.024, 0.05, 4), W1, -0.034, y + 0.06, z - 0.005, 0, -0.5, 0.2],
      [sph(0.0095), '#1f2a18', 0.024, y + 0.012, z + 0.049], [sph(0.0095), '#1f2a18', -0.024, y + 0.012, z + 0.049]];
    // יושב: גב זקוף, רגליים קדמיות וזנב סביב הגוף
    const sitG = fuse([
      [loft([[-0.13, 0.075, 0.05, 0.05], [-0.09, 0.1, 0.085, 0.09], [-0.02, 0.15, 0.078, 0.125], [0.05, 0.2, 0.058, 0.1], [0.09, 0.255, 0.036, 0.05]], 14, 3), W1], ...head(0.32, 0.085),
      rod([0.03, 0.17, 0.085], [0.028, 0.012, 0.1], 0.018, W1), rod([-0.03, 0.17, 0.085], [-0.028, 0.012, 0.1], 0.018, W1),
      [sph(0.05), W1, 0.07, 0.05, -0.01, 0, 0, 0, 0.75, 1, 1.5], [sph(0.05), W1, -0.07, 0.05, -0.01, 0, 0, 0, 0.75, 1, 1.5],
      [new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0.05, -0.12], [0.1, 0.025, -0.12], [0.145, 0.022, -0.02], [0.1, 0.022, 0.1]].map((q) => new T.Vector3(...q))), 14, 0.016, 6), W1, 0, 0, 0],
    ]);
    const walkG = fuse([
      [loft([[-0.2, 0.2, 0.03, 0.03], [-0.16, 0.2, 0.062, 0.066], [-0.02, 0.19, 0.066, 0.07], [0.12, 0.205, 0.06, 0.064], [0.18, 0.235, 0.036, 0.042]], 14, 3), W1], ...head(0.285, 0.22),
      [new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0.21, -0.19], [0, 0.24, -0.27], [0, 0.32, -0.32], [0, 0.4, -0.31]].map((q) => new T.Vector3(...q))), 12, 0.014, 6), W1, 0, 0, 0],
    ]);
    const legG = fuse([rod([0, 0, 0], [0, -0.165, 0.005], 0.0165, W1), [sph(0.02), W1, 0, -0.168, 0.012, 0, 0, 0, 1, 0.7, 1.3]]);
    const sitM = pool(sitG, NC, mat, true), walkM = pool(walkG, NC, mat, true), legM = pool(legG, NC * 4, mat, false);
    const furs = ['#c98644', '#4a4744', '#d9d2c6', '#8d8378', '#2a2928', '#b59a7a'], cats = [];
    for (let i = 0; i < NC; i++) {
      col.set(furs[(i + ((R() * 6) | 0)) % furs.length]);
      sitM.setColorAt(i, col);
      walkM.setColorAt(i, col);
      for (let k = 0; k < 4; k++) legM.setColorAt(i * 4 + k, col);
      cats.push({ st: 0, x: 0, z: 0, h: 0, t: i * 0.3, v: 0, ph: 0, tx: 0, tz: 0, s: 1.15 + R() * 0.25 });
    }
    const LEG = [[0.035, 0.12, 0], [-0.035, 0.12, Math.PI], [0.035, -0.14, Math.PI], [-0.035, -0.14, 0]];
    function updateCats(dt, t, o) {
      cats.forEach((c, i) => {
        const dp = Math.hypot(c.x - o.x, c.z - o.z);
        if (c.st && (dp > 95 || (c.st === 3 && dp > 45))) c.st = 0;
        if (!c.st) {
          c.t -= dt;
          sitM.setMatrixAt(i, HIDE);
          walkM.setMatrixAt(i, HIDE);
          for (let k = 0; k < 4; k++) legM.setMatrixAt(i * 4 + k, HIDE);
          if (c.t > 0) return;
          c.t = o.first ? 0.05 : 0.7 + R();
          const a = R() * 6.283, d = o.first ? 10 + R() * 40 : 38 + R() * 40, s = walkSpot(o.x + Math.sin(a) * d, o.z + Math.cos(a) * d, 1.9 + R() * 1.4);
          if (!s) return;
          c.x = s.x;
          c.z = s.z;
          c.d = s;
          c.h = Math.atan2(-s.nx, -s.nz) + (R() - 0.5) * 1.5;
          c.st = 1;
          c.v = 0;
          c.t = 3 + R() * 9;
        }
        if (c.st < 3 && dp < (o.ride ? 5 + Math.abs(o.v) * 0.4 : o.run ? 4.5 : 1.9)) {
          // בורח לאורך המדרכה, הרחק ממי שמגיע
          c.st = 3;
          const s = (c.x - o.x) * c.d.dx + (c.z - o.z) * c.d.dz >= 0 ? 1 : -1;
          c.tx = c.x + c.d.dx * s * 60;
          c.tz = c.z + c.d.dz * s * 60;
        }
        c.t -= dt;
        if (c.st === 1 && c.t < 0) {
          const s = R() < 0.5 ? 1 : -1, d = 3 + R() * 7;
          c.st = 2;
          c.tx = c.x + c.d.dx * s * d;
          c.tz = c.z + c.d.dz * s * d;
        }
        if (c.st > 1) {
          const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), want = c.st === 3 ? 6.2 : 0.75;
          c.v = G.moveToward(c.v, want, (c.st === 3 ? 16 : 2) * dt);
          c.h = G.lerpAngle(c.h, Math.atan2(dx, dz), 1 - Math.exp(-(c.st === 3 ? 12 : 5) * dt));
          const nx = c.x + Math.sin(c.h) * c.v * dt, nz = c.z + Math.cos(c.h) * c.v * dt, hit = W.collide(nx, nz, 0.18);
          c.x = hit.hit ? hit.x : nx;
          c.z = hit.hit ? hit.z : nz;
          c.ph += c.v * dt * (c.st === 3 ? 6.5 : 11);
          if (d < 0.3 || (hit.hit && c.st === 2)) {
            c.st = 1;
            c.v = 0;
            c.t = 4 + R() * 10;
          }
        }
        if (c.st === 1) {
          // נושם, ומסובב את הגוף מעט לעבר מי שעובר
          mtx(mb, c.x, 0.01, c.z, Math.sin(t * 1.7 + i) * 0.012, c.h, 0, c.s);
          sitM.setMatrixAt(i, mb);
          walkM.setMatrixAt(i, HIDE);
          for (let k = 0; k < 4; k++) legM.setMatrixAt(i * 4 + k, HIDE);
          return;
        }
        const run = c.st === 3, amp = run ? 0.85 : 0.42;
        mtx(mb, c.x, 0.012 + (run ? Math.abs(Math.sin(c.ph)) * 0.05 : 0), c.z, run ? Math.sin(c.ph) * 0.1 : 0, c.h, 0, c.s);
        walkM.setMatrixAt(i, mb);
        sitM.setMatrixAt(i, HIDE);
        LEG.forEach((L, k) => legM.setMatrixAt(i * 4 + k, m4.multiplyMatrices(mb, mtx(ml, L[0], 0.178, L[1], Math.sin(c.ph + (run ? (k < 2 ? 0 : 2.4) : L[2])) * amp, 0, 0, 1))));
      });
      sitM.instanceMatrix.needsUpdate = walkM.instanceMatrix.needsUpdate = legM.instanceMatrix.needsUpdate = true;
    }

    let warm = 0;
    // o: x, z, v (מהירות), ride, run, day
    return {
      flocks, cats, scare,
      update(dt, t, o) {
        o.first = (warm += dt) < 3;
        updateBirds(dt, t, o);
        updateCats(dt, t, o);
      },
    };
  };
})();
