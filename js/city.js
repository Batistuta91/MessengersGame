// בניית העיר האמיתית — מרכז הוד השרון — מנתוני OpenStreetMap (data/city.js)
// מספק את אותו ממשק כמו world.js, ובנוסף: התנגשות מצולעים, מפה, שמות רחובות ונקודות לסיפור
(function () {
  'use strict';
  const G = window.G, T = THREE;

  G.buildCity = function (scene, D) {
    // מה שנוסף לעיר אחר כך (D.base: כמה בניינים, כבישים ושטחים היו לפני) מגריל מזרע משלו — כדי שהעיר הקיימת ובית חב״ד לא יזוזו
    const rnd0 = G.rng(5150), rndX = G.rng(5151), base = D.base || [1e9, 1e9, 1e9];
    let added2 = false;
    const rnd = () => (added2 ? rndX() : rnd0());
    const W = {
      city: true, noFade: true, HALF: D.half || 640, mapExtent: D.ext ? Math.max(...D.ext.map(Math.abs)) + 60 : (D.half || 640) + 60, cityId: D.id || 'hod', cityName: D.name || 'הוד השרון', cityEn: { pt: 'Petah Tikva', rh: 'Rosh HaAyin' }[D.id] || 'Hod HaSharon',
      buildings: [], litSigns: [], placeLights: {}, places: [], spots: {}, paths: [], mapDirty: false,
    };
    // גבול העיר: ריבוע ±HALF, ובהוד השרון גם מלבן שממשיך דרומה (D.ext: x0,z0,x1,z1). out — כמה מטרים מחוץ לגבול (שלילי = בפנים)
    W.rects = [[-W.HALF, -W.HALF, W.HALF, W.HALF]].concat(D.ext ? [D.ext] : []);
    W.out = (x, z) => { let m = 1e9; for (const q of W.rects) m = Math.min(m, Math.max(q[0] - x, x - q[2], q[1] - z, z - q[3])); return m; };
    // הנקודה הקרובה ביותר שנמצאת לפחות r מטרים בתוך הגבול
    W.keepIn = (x, z, r) => {
      let b = null, bd = 1e18;
      for (const q of W.rects) { const px = G.clamp(x, q[0] + r, q[2] - r), pz = G.clamp(z, q[1] + r, q[3] - r), d = (px - x) ** 2 + (pz - z) ** 2; if (d < bd) { bd = d; b = [px, pz, d > 0]; } }
      return b;
    };
    W.big = W.HALF > 1000 || !!D.ext;
    const lam = (c, e) => new T.MeshLambertMaterial(Object.assign({ color: c }, e || {}));
    const vcMat = (e) => new T.MeshLambertMaterial(Object.assign({ vertexColors: true }, e || {}));
    const pick = (a) => a[(rnd() * a.length) | 0];

    // ================= רשת מרחבית: התנגשויות, בניינים, כבישים =================
    // הלוח המרכזי (‎±8 ק״מ) הוא מערך שטוח — הגישה אליו מהירה בהרבה ממפה; מה שמחוצה לו נשמר במפה
    const CELL = 16, GW = 1024, flat = new Array(GW * GW).fill(null), cells = new Map();
    const ck = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
    const cellAt = (cx, cz) => {
      const i = cx + 512, j = cz + 512;
      return i >= 0 && j >= 0 && i < GW && j < GW ? flat[i * GW + j] : cells.get(ck(cx, cz));
    };
    // לכל הפריטים אותו מבנה, בכל הסוגים: כך הדפדפן מריץ את החיפושים הכי מהר
    const cellItem = (o) => ({ t: o.t, _s: 0, ax: o.ax || 0, az: o.az || 0, bx: o.bx || 0, bz: o.bz || 0, x: o.x || 0, z: o.z || 0, r: o.r || 0, x1: o.x1 || 0, x2: o.x2 || 0, z1: o.z1 || 0, z2: o.z2 || 0, w: o.w || 0, cls: o.cls, rd: o.rd, drive: o.drive, b: o.b, p: o.p, na: undefined, nb: undefined });
    function gridAdd(item, x1, z1, x2, z2) {
      for (let cx = Math.floor(x1 / CELL); cx <= Math.floor(x2 / CELL); cx++)
        for (let cz = Math.floor(z1 / CELL); cz <= Math.floor(z2 / CELL); cz++) {
          let a = cellAt(cx, cz);
          if (!a) {
            a = [];
            const i = cx + 512, j = cz + 512;
            if (i >= 0 && j >= 0 && i < GW && j < GW) flat[i * GW + j] = a;
            else cells.set(ck(cx, cz), a);
          }
          a.push(item);
        }
    }
    // רשת נפרדת לכבישים בלבד: רוב החיפושים בבניית העיר הם ״כמה רחוק הכביש״
    const roadFlat = new Array(GW * GW).fill(null);
    function roadAdd(o, x1, z1, x2, z2) {
      gridAdd(o, x1, z1, x2, z2);
      for (let i = Math.max(0, Math.floor(x1 / CELL) + 512); i <= Math.min(GW - 1, Math.floor(x2 / CELL) + 512); i++)
        for (let j = Math.max(0, Math.floor(z1 / CELL) + 512); j <= Math.min(GW - 1, Math.floor(z2 / CELL) + 512); j++) {
          const k = i * GW + j;
          if (roadFlat[k]) roadFlat[k].push(o);
          else roadFlat[k] = [o];
        }
    }
    function nearRoads(x1, z1, x2, z2, fn) {
      stamp++;
      const i0 = Math.max(0, Math.floor(x1 / CELL) + 512), i1 = Math.min(GW - 1, Math.floor(x2 / CELL) + 512), j0 = Math.max(0, Math.floor(z1 / CELL) + 512), j1 = Math.min(GW - 1, Math.floor(z2 / CELL) + 512);
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const a = roadFlat[i * GW + j];
          if (!a) continue;
          for (let q = 0; q < a.length; q++) {
            const it = a[q];
            if (it._s === stamp) continue;
            it._s = stamp;
            if (fn(it) === true) return;
          }
        }
    }
    let stamp = 1;
    // הפונקציה יכולה להחזיר true כדי לעצור את החיפוש
    function near(x1, z1, x2, z2, fn) {
      stamp++;
      const i0 = Math.floor(x1 / CELL), i1 = Math.floor(x2 / CELL), j0 = Math.floor(z1 / CELL), j1 = Math.floor(z2 / CELL);
      for (let cx = i0; cx <= i1; cx++)
        for (let cz = j0; cz <= j1; cz++) {
          const a = cellAt(cx, cz);
          if (!a) continue;
          for (let q = 0; q < a.length; q++) {
            const it = a[q];
            if (it._s === stamp) continue;
            it._s = stamp;
            if (fn(it) === true) return;
          }
        }
    }
    W.addBox = (x1, x2, z1, z2) => gridAdd(cellItem({ t: 0, x1, x2, z1, z2 }), x1, z1, x2, z2);
    W.addCircle = (x, z, r) => {
      const o = cellItem({ t: 1, x, z, r });
      gridAdd(o, x - r, z - r, x + r, z + r);
      return o;
    };
    const addSeg = (ax, az, bx, bz) => gridAdd(cellItem({ t: 2, ax, az, bx, bz }), Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
    W.collide = function (x, z, r, dyn) {
      let hit = false;
      for (let it = 0; it < 2; it++) {
        near(x - r, z - r, x + r, z + r, (o) => {
          if (o.t === 0) {
            if (x + r < o.x1 || x - r > o.x2 || z + r < o.z1 || z - r > o.z2) return;
            const cx = Math.max(o.x1, Math.min(x, o.x2)), cz = Math.max(o.z1, Math.min(z, o.z2));
            const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
            if (d2 >= r * r) return;
            hit = true;
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              x = cx + (dx / d) * r;
              z = cz + (dz / d) * r;
            } else {
              const l = x - o.x1, rr = o.x2 - x, t = z - o.z1, bt = o.z2 - z, m = Math.min(l, rr, t, bt);
              if (m === l) x = o.x1 - r;
              else if (m === rr) x = o.x2 + r;
              else if (m === t) z = o.z1 - r;
              else z = o.z2 + r;
            }
          } else if (o.t === 1) {
            const dx = x - o.x, dz = z - o.z, R = r + o.r, d2 = dx * dx + dz * dz;
            if (d2 >= R * R || d2 < 1e-8) return;
            const d = Math.sqrt(d2);
            x = o.x + (dx / d) * R;
            z = o.z + (dz / d) * R;
            hit = true;
          } else if (o.t === 2) {
            const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez;
            let t = L2 ? ((x - o.ax) * ex + (z - o.az) * ez) / L2 : 0;
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            const cx = o.ax + ex * t, cz = o.az + ez * t, dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
            if (d2 >= r * r || d2 < 1e-8) return;
            const d = Math.sqrt(d2);
            x = cx + (dx / d) * r;
            z = cz + (dz / d) * r;
            hit = true;
          }
        });
        if (dyn)
          for (const c of dyn) {
            const dx = x - c.x, dz = z - c.z, R = r + c.r, d2 = dx * dx + dz * dz;
            if (d2 >= R * R || d2 < 1e-8) continue;
            const d = Math.sqrt(d2);
            x = c.x + (dx / d) * R;
            z = c.z + (dz / d) * R;
            hit = true;
          }
      }
      if (W.out(x, z) > -r) { const q = W.keepIn(x, z, r); if (q[2]) hit = true; x = q[0]; z = q[1]; }
      return { x, z, hit };
    };
    // האם הקו בין שתי נקודות חוצה קיר (בניין הוא רק קו היקף — מי שעבר אותו ״חופשי״ בפנים ולכוד)
    W.crossesWall = function (ax, az, bx, bz) {
      let hit = false;
      near(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), (o) => {
        if (hit || o.t !== 2) return;
        const rx = bx - ax, rz = bz - az, sx = o.bx - o.ax, sz = o.bz - o.az, den = rx * sz - rz * sx;
        if (Math.abs(den) < 1e-9) return;
        const t = ((o.ax - ax) * sz - (o.az - az) * sx) / den, u = ((o.ax - ax) * rz - (o.az - az) * rx) / den;
        hit = t >= 0 && t <= 1 && u >= 0 && u <= 1;
      });
      return hit;
    };
    function pip(x, z, p) {
      let inside = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      return inside;
    }
    // האם נקודה פנויה (לא בתוך בניין ולא קרוב לקיר/מכשול)
    function isFree(x, z, r) {
      let free = true;
      near(x - r, z - r, x + r, z + r, (o) => {
        if (!free) return true;
        if (o.t === 3) {
          if (pip(x, z, o.b.p)) free = false;
        } else if (o.t === 2) {
          const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez;
          let t = L2 ? ((x - o.ax) * ex + (z - o.az) * ez) / L2 : 0;
          t = G.clamp(t, 0, 1);
          if (Math.hypot(x - o.ax - ex * t, z - o.az - ez * t) < r) free = false;
        } else if (o.t === 1) {
          if (Math.hypot(x - o.x, z - o.z) < r + o.r) free = false;
        } else if (o.t === 0) {
          if (x + r > o.x1 && x - r < o.x2 && z + r > o.z1 && z - r < o.z2) free = false;
        } else if (o.t === 4 && o.drive) {
          const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez;
          let t = L2 ? ((x - o.ax) * ex + (z - o.az) * ez) / L2 : 0;
          t = G.clamp(t, 0, 1);
          if (Math.hypot(x - o.ax - ex * t, z - o.az - ez * t) < o.w / 2 + r * 0.5) free = false;
        }
      });
      return free;
    }

    // האם הנקודה על דשא: לא בבניין, לא בכביש/מדרכה/שביל ולא בשטח מרוצף
    const HARD = new Set(['parking', 'school', 'kindergarten', 'playground', 'landuse_retail', 'landuse_construction', 'recreation_ground', 'landuse_farmland']);
    W.isGrass = function (x, z) {
      let ok = true;
      near(x - 0.3, z - 0.3, x + 0.3, z + 0.3, (o) => {
        if (!ok) return;
        if (o.t === 3) ok = !pip(x, z, o.b.p);
        else if (o.t === 0) ok = x < o.x1 || x > o.x2 || z < o.z1 || z > o.z2;
        else if (o.t === 5) ok = !pip(x, z, o.p);
      });
      if (!ok) return false;
      near(x - 10.5, z - 10.5, x + 10.5, z + 10.5, (o) => {
        if (!ok || o.t !== 4) return;
        const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez;
        const t = L2 ? G.clamp(((x - o.ax) * ex + (z - o.az) * ez) / L2, 0, 1) : 0;
        // בכביש מפוצל אין מדרכה בצד האי: הדשא מתחיל מיד אחרי אבן השפה
        const pad = o.rd.cls === 'path' || o.rd.t === 'service' ? 0.25 : (o.rd.split || o.rd.isl) && (z - o.az) * ex - (x - o.ax) * ez < 0 ? 0.45 : 3;
        // הריבון של הכביש ממשיך עד 4 מטר מעבר לקצה הקטע
        if (Math.hypot(x - o.ax - ex * t, z - o.az - ez * t) < o.w / 2 + pad) ok = false;
      });
      return ok;
    };

    // ================= כבישים: סיווג ורוחב =================
    const RW = { trunk: 14, primary: 12, secondary: 10.5, tertiary: 9, unclassified: 8, residential: 8.4, living_street: 6.6, service: 4.5, pedestrian: 4, footway: 2.2, path: 2, cycleway: 2.2, steps: 2.2, track: 3 };
    // הרוחב שלפיו מחליטים איפה עצים וחניה (כמו לפני ההרחבה — כדי שהמקומות בעיר לא יזוזו)
    const RW0 = { tertiary: 9, unclassified: 6.5, residential: 7, living_street: 5.5 };
    const MAJOR = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
    const PATHS = new Set(['footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track', 'bridleway', 'corridor']);
    const roads = [];
    const GN = [], gmap = new Map();
    function gnode(x, z) {
      const k = Math.round(x * 2) + ',' + Math.round(z * 2);
      let n = gmap.get(k);
      if (!n) {
        n = { id: GN.length, x, z, adj: [] };
        gmap.set(k, n);
        GN.push(n);
      }
      return n;
    }
    let ri = 0;
    // דרך רמתיים: שני המסלולים זזים לחתך האמיתי שלהם (js/landmarks.js), וכל רחוב שמתחבר אליהם זז עם הצומת
    const ramMv = new Map(), isRam = (r) => W.cityId === 'hod' && r.n === 'דרך רמתיים' && r.o === 1, ramDir = (r) => (r.p[r.p.length - 1] > r.p[1] ? -1 : 1);
    if (G.LANDMARKS && G.LANDMARKS.ramMove) for (const r of D.roads) if (isRam(r)) for (let i = 0; i < r.p.length; i += 2) if (r.p[i + 1] < 2580) ramMv.set(r.p[i] + ',' + r.p[i + 1], G.LANDMARKS.ramMove(r.p[i], r.p[i + 1], ramDir(r)));
    for (const r of D.roads) {
      const nw = ri++ >= base[1];
      const t = r.t.replace('_link', '');
      if (G.LANDMARKS && G.LANDMARKS.skipRoad(r)) continue; // גשר הולכי רגל: מודל, לא שביל על הכביש
      if (t === 'construction' || t === 'proposed' || t === 'platform') continue;
      const cls = MAJOR.has(r.t) ? 'major' : PATHS.has(t) ? 'path' : 'minor';
      // דרך רמתיים: שני נתיבים לכל כיוון, מדרכה רק בצד ימין, וביניהם אי תנועה נטוע (js/landmarks.js, site ram)
      const split = W.cityId === 'hod' && r.n === 'דרך רמתיים' && r.o === 1;
      const w = split ? 7 : RW[t] || (cls === 'major' ? 9 : cls === 'path' ? 2 : 6);
      const pts = [];
      for (let i = 0; i < r.p.length; i += 2) pts.push(ramMv.get(r.p[i] + ',' + r.p[i + 1]) || [r.p[i], r.p[i + 1]]);
      if (pts.length < 2) continue;
      if (split && G.LANDMARKS && G.LANDMARKS.ramCut) {
        const raw = pts.map((_, i) => [r.p[i * 2], r.p[i * 2 + 1]]);
        for (const [q, w] of G.LANDMARKS.ramCut(raw, pts, ramDir(r))) addRoad(r, q, cls, w, t, split, nw);
        continue;
      }
      addRoad(r, pts, cls, w, t, split, nw);
    }
    function addRoad(r, pts, cls, w, t, split, nw) {
      const rd = { pts, cls, w, w0: split ? 7 : RW0[t] || w, lanes: split ? (w > 9 || (w > 8 && ramDir(r) > 0) ? 3 : 2) : 0, bus: split && w > 9, t, name: r.n, ne: r.ne, oneway: r.o === 1, split, nw };
      roads.push(rd);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const item = cellItem({ t: 4, ax, az, bx, bz, w, cls, rd, drive: cls !== 'path' });
        if (item.drive) {
          // גרף הכבישים לניווט (GPS)
          const na = gnode(ax, az), nb = gnode(bx, bz);
          if (na !== nb) {
            const L = Math.hypot(bx - ax, bz - az);
            // שכן, אורך, ומחיר בנסיעה: נגד הכיוון ברחוב חד־סטרי ״ארוך״ יותר — שה־GPS לא יוביל מול התנועה כשיש דרך אחרת
            na.adj.push(nb.id, L, L);
            nb.adj.push(na.id, L, rd.oneway ? L * 3 + 20 : L);
          }
          item.na = na;
          item.nb = nb;
        }
        roadAdd(item, Math.min(ax, bx) - w, Math.min(az, bz) - w, Math.max(ax, bx) + w, Math.max(az, bz) + w);
      }
    }
    // הנקודה הקרובה ביותר על כביש (לנסיעה)
    function nearestRoad(x, z, maxR, pred) {
      let best = null, bd = 1e9;
      for (let R = 16; R <= (maxR || 120) && !best; R *= 2)
        nearRoads(x - R, z - R, x + R, z + R, (o) => {
          if (!o.drive || (pred && !pred(o))) return;
          const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez;
          let t = L2 ? ((x - o.ax) * ex + (z - o.az) * ez) / L2 : 0;
          t = G.clamp(t, 0, 1);
          const px = o.ax + ex * t, pz = o.az + ez * t, d = Math.hypot(x - px, z - pz);
          if (d < bd) {
            bd = d;
            const L = Math.sqrt(L2) || 1;
            best = { x: px, z: pz, d, dx: ex / L, dz: ez / L, seg: o };
          }
        });
      return best;
    }
    W.nearestRoad = nearestRoad;
    // כביש דו־מסלולי: שני קווים חד־סטריים נגדיים. הצד השמאלי של כל אחד הוא אי תנועה (rd.isl) — בלי מדרכה ובלי חניה
    {
      const cell = new Map(), one = roads.filter((r) => r.oneway && r.cls !== 'path' && r.t !== 'service' && !r.split), C = 40;
      for (const r of one) for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], q = [r, ax, az, bx, bz];
        for (let a = Math.floor(Math.min(ax, bx) / C); a <= Math.floor(Math.max(ax, bx) / C); a++) for (let b = Math.floor(Math.min(az, bz) / C); b <= Math.floor(Math.max(az, bz) / C); b++) { const k = a * 65536 + b; (cell.get(k) || (cell.set(k, []), cell.get(k))).push(q); }
      }
      for (const r of one) {
        let n = 0, hit = 0, sum = 0;
        for (let i = 1; i < r.pts.length; i++) {
          const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], L = Math.hypot(bx - ax, bz - az);
          if (L < 0.5) continue;
          const ux = (bx - ax) / L, uz = (bz - az) / L;
          for (let s = Math.min(3, L / 2); s < L; s += 6) {
            const x = ax + ux * s, z = az + uz * s;
            let best = 99;
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of cell.get((Math.floor(x / C) + a) * 65536 + Math.floor(z / C) + b) || []) {
              if (q[0] === r) continue;
              const ex = q[3] - q[1], ez = q[4] - q[2], l = Math.hypot(ex, ez);
              if (l < 1 || ux * ex + uz * ez > -0.9 * l) continue;
              const t = ((x - q[1]) * ex + (z - q[2]) * ez) / l;
              if (t < -1 || t > l + 1) continue;
              const px = q[1] + (ex / l) * t - x, pz = q[2] + (ez / l) * t - z, d = px * uz - pz * ux; // שמאלה מכיוון הנסיעה
              if (d > 0) best = Math.min(best, d - r.w / 2 - q[0].w / 2);
            }
            n++;
            if (best < 9) { hit++; sum += best; }
          }
        }
        if (n && hit / n > 0.55) { r.isl = true; r.islW = sum / hit; }
      }
    }
    W.roadList = roads;

    // ================= GPS: המסלול הקצר ביותר ברשת הכבישים (A*) =================
    const gCost = new Float64Array(GN.length), gPrev = new Int32Array(GN.length), gSeen = new Uint32Array(GN.length);
    let gStamp = 0, gMain = null;
    // רק כבישים שאפשר באמת לנסוע בהם: כביש שיוצא מגבול המפה חסום שם, וקטע שמגיעים אליו רק מבחוץ מנותק מהעיר.
    // gMain: 1 = שייך לרשת הראשית שבתוך הגבולות
    const gOut = (a, b) => {
      const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 6) || 1;
      for (let i = 0; i <= n; i++) if (W.out(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n) > -2) return true;
      return false;
    };
    function gNet() {
      const comp = new Int32Array(GN.length), size = [0];
      for (const n of GN) { const keep = []; for (let k = 0; k < n.adj.length; k += 3) if (!gOut(n, GN[n.adj[k]])) keep.push(n.adj[k], n.adj[k + 1], n.adj[k + 2]); n.adj = keep; }
      for (const n of GN) {
        if (comp[n.id]) continue;
        const c = size.length, st = [n.id];
        comp[n.id] = c;
        let k = 0;
        while (st.length) { const a = GN[st.pop()].adj; k++; for (let i = 0; i < a.length; i += 3) if (!comp[a[i]]) { comp[a[i]] = c; st.push(a[i]); } }
        size.push(k);
      }
      const big = size.indexOf(Math.max(...size));
      gMain = Uint8Array.from(comp, (c) => (c === big ? 1 : 0));
    }
    const gOk = (o) => !!o.na && !!gMain[o.na.id] && !!gMain[o.nb.id] && !gOut(o.na, o.nb);
    W.route = function (sx, sz, tx, tz, foot) {
      if (!gMain) gNet();
      // מעדיפים רחוב אמיתי (לא דרך שירות/חניון) אם יש כזה בקרבת מקום
      const snap = (x, z) => {
        const real = nearestRoad(x, z, 64, (o) => o.rd.t !== 'service' && gOk(o));
        const any = nearestRoad(x, z, 1100, gOk);
        return real && (!any || real.d < any.d + 25) ? real : any;
      };
      const s = snap(sx, sz), t = snap(tx, tz);
      if (!s || !t || !s.seg.na || !t.seg.na) return null;
      if (s.seg === t.seg) return [[sx, sz], [s.x, s.z], [t.x, t.z], [tx, tz]];
      gStamp++;
      const goalA = t.seg.na, goalB = t.seg.nb;
      const toGoal = { [goalA.id]: Math.hypot(goalA.x - t.x, goalA.z - t.z), [goalB.id]: Math.hypot(goalB.x - t.x, goalB.z - t.z) };
      const heap = [];
      const push = (id, f) => {
        heap.push([f, id]);
        let i = heap.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p][0] <= heap[i][0]) break;
          [heap[p], heap[i]] = [heap[i], heap[p]];
          i = p;
        }
      };
      const pop = () => {
        const top = heap[0], last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          let i = 0;
          for (;;) {
            const l = i * 2 + 1, r = l + 1;
            let m = i;
            if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
            if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
            if (m === i) break;
            [heap[m], heap[i]] = [heap[i], heap[m]];
            i = m;
          }
        }
        return top;
      };
      const relax = (id, c, prev) => {
        if (gSeen[id] === gStamp && gCost[id] <= c) return;
        gSeen[id] = gStamp;
        gCost[id] = c;
        gPrev[id] = prev;
        push(id, c + Math.hypot(GN[id].x - t.x, GN[id].z - t.z));
      };
      for (const n of [s.seg.na, s.seg.nb]) relax(n.id, Math.hypot(n.x - s.x, n.z - s.z), -1);
      let best = -1, bestC = 1e18, guard = 0;
      while (heap.length && guard++ < 400000) {
        const [f, id] = pop();
        if (f >= bestC) break;
        if (gCost[id] + Math.hypot(GN[id].x - t.x, GN[id].z - t.z) < f - 1e-6) continue;
        if (id in toGoal && gCost[id] + toGoal[id] < bestC) {
          bestC = gCost[id] + toGoal[id];
          best = id;
        }
        const adj = GN[id].adj;
        for (let k = 0; k < adj.length; k += 3) relax(adj[k], gCost[id] + adj[k + (foot ? 1 : 2)], id);
      }
      if (best < 0) return null;
      const pts = [];
      for (let id = best; id >= 0; id = gPrev[id]) pts.push([GN[id].x, GN[id].z]);
      pts.reverse();
      return [[sx, sz], [s.x, s.z]].concat(pts, [[t.x, t.z], [tx, tz]]);
    };

    // ================= טקסטורות =================
    const grassDraw = (base, n) => (g) => {
      G.speckle(g, 32, 32, base, rnd, n || 260, 0.36);
      for (let i = 0; i < 24; i++) {
        const x = (rnd() * 32) | 0, y = (rnd() * 31) | 0;
        g.fillStyle = G.shade(base, 0.2);
        g.fillRect(x, y, 1, 1);
        g.fillStyle = G.shade(base, -0.25);
        g.fillRect(x, y + 1, 1, 1);
      }
    };
    const ST = G.STREET; // פירוט רחוב (js/street.js)
    const PK = G.PARKS; // פארקים, מגרשים, חניונים, שדות וקצה העיר (js/parks.js)
    const BL = G.BLDG; // משפחות הבניינים והחומר המשותף לכל הקירות (js/buildings.js)
    const LM = BL && G.LANDMARKS; // נקודות ציון אמיתיות (js/landmarks.js)
    const SX = G.SHOPFX; // חזיתות חנויות וריהוט רחוב (js/shops.js)
    const groundTex = G.canvasTex(32, 32, (g) => {
      grassDraw('#8f9d63', 300)(g);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = G.shade('#a89a72', (rnd() - 0.5) * 0.2);
        g.fillRect((rnd() * 32) | 0, (rnd() * 32) | 0, 2, 1);
      }
    }, true);
    const GS = Math.max(2400, (Math.max(W.HALF, W.mapExtent - 60) + 600) * 2);
    groundTex.repeat.set(GS / 6, GS / 6);
    const ground = new T.Mesh(new T.PlaneGeometry(GS, GS, 80, 80), ST ? ST.ground(lam(0xffffff, { map: groundTex })) : lam(0xffffff, { map: groundTex }));
    ground.material.syncPipe = true; // הקרקע לא נעלמת לרגע בזמן הכנת שיידר (js/engine.js)
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);

    const asphalt = (g, w, h) => {
      G.speckle(g, w, h, '#3d3f45', rnd, 220, 0.3);
      g.fillStyle = '#34363b';
      for (let i = 0; i < 3; i++) g.fillRect((rnd() * w) | 0, (rnd() * h) | 0, 3, 1);
    };
    const texMajor = G.canvasTex(32, 32, (g) => {
      asphalt(g, 32, 32);
      g.fillStyle = '#f0d264';
      g.fillRect(15, 0, 2, 16);
      g.fillStyle = '#d8d8d0';
      g.fillRect(2, 0, 1, 32);
      g.fillRect(29, 0, 1, 32);
    }, true);
    const texMinor = G.canvasTex(32, 32, (g) => asphalt(g, 32, 32), true);
    const texPave = G.canvasTex(16, 16, (g) => {
      const tones = ['#c4bcac', '#b6ae9e', '#bdb5a5', '#c9c1b2'];
      for (let ty = 0; ty < 2; ty++)
        for (let tx = 0; tx < 2; tx++) {
          g.fillStyle = tones[(ty * 2 + tx + ((rnd() * 2) | 0)) % 4];
          g.fillRect(tx * 8, ty * 8, 8, 8);
        }
      g.fillStyle = '#9d9585';
      g.fillRect(0, 7, 16, 1);
      g.fillRect(0, 15, 16, 1);
      g.fillRect(7, 0, 1, 16);
      g.fillRect(15, 0, 1, 16);
    }, true);
    const texCurb = G.canvasTex(16, 16, (g) => {
      // מדרכה עם אבן שפה אדומה-לבנה (ישראלית) בצד הכביש
      const tones = ['#c4bcac', '#b6ae9e', '#bdb5a5'];
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 13; x += 4) { g.fillStyle = tones[(x + y) % 3]; g.fillRect(x, y, 4, 4); }
      g.fillStyle = '#9d9585';
      for (let y = 0; y < 16; y += 4) g.fillRect(0, y, 13, 1);
      for (let y = 0; y < 16; y++) {
        g.fillStyle = (y >> 2) % 2 ? '#e8e4dc' : '#c0392b';
        g.fillRect(13, y, 3, 1);
      }
    }, true);

    // ---------- טקסטורות צילום (ambientCG, CC0) מעל הקרקע, הכבישים והמדרכות ----------
    // הצילום מצויר על בד גדול, ועליו הסימונים (פס צהוב, שוליים לבנים, אבן שפה אדומה-לבנה) באותם יחסים כמו קודם
    function photoTex(tex, key, size, tile, tint, over) {
      const src = window.GROUND_TEX && window.GROUND_TEX[key];
      if (!src) return;
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        for (let y = 0; y < tile; y++) for (let x = 0; x < tile; x++) g.drawImage(img, (x * size) / tile, (y * size) / tile, size / tile, size / tile);
        if (tint) {
          g.globalCompositeOperation = 'multiply';
          g.fillStyle = tint;
          g.fillRect(0, 0, size, size);
          g.globalCompositeOperation = 'source-over';
        }
        if (over) over(g, size);
        tex.image = c;
        tex.magFilter = T.LinearFilter;
        tex.minFilter = T.LinearMipmapLinearFilter;
        tex.generateMipmaps = true;
        tex.anisotropy = 4;
        tex.dispose(); // אם הטקסטורה כבר עלתה לכרטיס בגודל הישן — מקצים מחדש
        tex.needsUpdate = true;
      };
      img.src = src;
    }
    const lanePaint = (g, S, major) => {
      const u = S / 32;
      g.globalAlpha = 0.88;
      if (major) {
        g.fillStyle = '#e8c74e';
        g.fillRect(15 * u, 0, 2 * u, 16 * u);
      }
      g.fillStyle = '#dcdcd4';
      g.fillRect(2 * u, 0, u, S);
      g.fillRect(29 * u, 0, u, S);
      g.globalAlpha = 1;
    };
    photoTex(texMajor, 'asphalt', 512, 2, 'rgb(112,114,122)', (g, S) => lanePaint(g, S, true));
    photoTex(texMinor, 'asphalt', 512, 2, 'rgb(112,114,122)');
    photoTex(groundTex, 'grass', 512, 2, 'rgb(232,226,186)');
    photoTex(texPave, 'pave', 256, 1, 'rgb(236,230,220)');
    photoTex(texCurb, 'pave', 256, 1, 'rgb(236,230,220)', (g, S) => {
      // אבן שפה: 3/16 מהרוחב, ארבעה מקטעים לאורך, עם קו צל כלפי המדרכה
      const x0 = (13 / 16) * S, q = S / 4;
      for (let k = 0; k < 4; k++) {
        g.fillStyle = k % 2 ? '#e6e2da' : '#b8362a';
        g.fillRect(x0, k * q, S - x0, q);
      }
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(x0 - S / 64, 0, S / 64, S);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(x0, 0, S / 96, S);
    });

    // ================= ריבונים: כבישים, מדרכות, שבילים =================
    function Ribbon() {
      return { pos: [], uv: [], hw: [] };
    }
    // פינות: בכל עיקול ממלאים את הטריז החיצוני בקשת, ובקצה הכביש — חצי עיגול. כך אין שיניים במדרכה
    function corners(buf, pts, w, y, uScale, off, capBuf) {
      const world = (P) => P.map((p) => [p[0] / 7, p[1] / 7]);
      const tri = (P, U, to) => {
        if (to || buf === capBuf) U = world(P);
        const B = to || buf;
        // תמיד עם הפנים למעלה
        const up = (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]) - (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) > 0;
        const b = up ? 1 : 2, c = 3 - b;
        B.pos.push(P[0][0], y, P[0][1], P[b][0], y, P[b][1], P[c][0], y, P[c][1]);
        B.uv.push(U[0][0], U[0][1], U[b][0], U[b][1], U[c][0], U[c][1]);
        B.hw.push(0, 0, 0);
      };
      const dir = (i) => Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
      for (let i = 1; i < pts.length - 1; i++) {
        const a0 = dir(i - 1), d = G.wrapAngle(dir(i) - a0);
        if (Math.abs(d) < 0.04) continue;
        // הצד החיצוני: ימין או שמאל לפי כיוון הפנייה
        const s = d > 0 ? -1 : 1, rIn = Math.max(0, off * s - w / 2), rOut = off * s + w / 2;
        if (rOut <= 0) continue;
        const [px, pz] = pts[i], n = Math.max(1, Math.ceil(Math.abs(d) / 0.35));
        const uOf = (r) => ((r * s - off) / w + 0.5) * uScale;
        for (let k = 0; k < n; k++) {
          const q0 = a0 + (d * k) / n + Math.PI / 2, q1 = a0 + (d * (k + 1)) / n + Math.PI / 2;
          const at = (q, r) => [px + Math.cos(q) * r * s, pz + Math.sin(q) * r * s], v0 = (k / n) * Math.abs(d) * rOut / 2, v1 = ((k + 1) / n) * Math.abs(d) * rOut / 2;
          tri([at(q0, rIn), at(q0, rOut), at(q1, rOut)], [[uOf(rIn), v0], [uOf(rOut), v0], [uOf(rOut), v1]]);
          if (rIn > 0) tri([at(q0, rIn), at(q1, rOut), at(q1, rIn)], [[uOf(rIn), v0], [uOf(rOut), v1], [uOf(rIn), v1]]);
        }
      }
      if (!capBuf) return;
      for (const [e, a] of [[0, dir(0) + Math.PI], [pts.length - 1, dir(pts.length - 2)]]) {
        const [px, pz] = pts[e], R2 = w / 2;
        for (let k = 0; k < 6; k++) {
          const q = [a - Math.PI / 2 + (k * Math.PI) / 6, a - Math.PI / 2 + ((k + 1) * Math.PI) / 6];
          const P = [[px, pz]].concat(q.map((x) => [px + Math.cos(x) * R2, pz + Math.sin(x) * R2]));
          tri(P, null, capBuf);
        }
      }
    }
    // capBuf: לאן מצוירים חצאי העיגול שבקצות הכביש (אספלט בלי פסי סימון)
    function ribbon(buf, pts, w, y, uScale, vLen, sideOffset, cap, capBuf) {
      let acc = 0;
      if (cap) corners(buf, pts, w, y, uScale, sideOffset || 0, capBuf);
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 0.01) continue;
        const ux = dx / L, uz = dz / L, nx = -uz, nz = ux;
        // עם חיבורי פינה (cap) אין צורך להאריך כל קטע מעבר לקצה
        const ext = cap ? 0 : Math.min(w / 2, 4);
        const sx = ax - ux * ext, sz = az - uz * ext, ex = bx + ux * ext, ez = bz + uz * ext;
        const o = sideOffset || 0;
        const h = w / 2;
        const lo = o - h, hi = o + h, x0 = sx + nx * lo, z0 = sz + nz * lo, x1 = sx + nx * hi, z1 = sz + nz * hi, x2 = ex + nx * hi, z2 = ez + nz * hi, x3 = ex + nx * lo, z3 = ez + nz * lo;
        const v0 = (acc - ext) / vLen, v1 = (acc + L + ext) / vLen;
        const hw = capBuf ? w / 2 : 0; // חצי רוחב — לעקבות הגלגלים באספלט
        buf.pos.push(x0, y, z0, x1, y, z1, x2, y, z2, x0, y, z0, x2, y, z2, x3, y, z3);
        buf.uv.push(0, v0, uScale, v0, uScale, v1, 0, v0, uScale, v1, 0, v1);
        buf.hw.push(hw, hw, hw, hw, hw, hw);
        acc += L;
      }
    }
    // שכבות קרקע (שטחים, מדרכות, כבישים): בלי כתיבת עומק ובסדר ציור קבוע —
    // כך משטחים חופפים לא ״מרצדים״ אחד על השני (z-fighting), גם מרחוק
    W.decal = function (mat, layer) {
      mat.depthWrite = false;
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -2;
      mat.polygonOffsetUnits = -4;
      return mat;
    };
    function ribbonMesh(buf, mat, layer) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(buf.pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(buf.uv, 2));
      g.setAttribute('aHW', new T.Float32BufferAttribute(buf.hw, 1));
      g.computeVertexNormals();
      const m = new T.Mesh(g, layer ? W.decal(mat) : mat);
      if (layer) m.renderOrder = layer;
      m.receiveShadow = true;
      scene.add(m);
      return m;
    }
    const zoneMeshes = (m, mat, layer) => {
      for (const b of m.values()) {
        const q = ribbonMesh(b, mat, layer);
        if (!q || !q.geometry.attributes.position.count) continue;
        q.geometry.computeBoundingSphere();
        zones.push([q, layer]);
      }
    };
    // רחוב רחוק הוא פחות מפיקסל בגובה העיניים, אבל כל אזור עולה קריאת ציור. קוראים לזה מ־W.stream
    const zones = [], narrow = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const zoneCull = (x, z) => {
      const k = narrow ? 1 : 2.2;
      for (const [q, layer] of zones) {
        const c = q.geometry.boundingSphere;
        q.visible = Math.hypot(c.center.x - x, c.center.z - z) - c.radius < (layer < 3 ? 240 : layer === 3 ? 330 : 520) * k;
      }
    };
    // מחולק לאזורים של 450 מטר, כדי שגם הקרקע תסונן לפי שדה הראייה
    const zMajor = new Map(), zMinor = new Map(), zPath = new Map(), zWalk = new Map(), bufFlood = Ribbon();
    const zoneOf = (m, r) => {
      const p = r.pts[(r.pts.length / 2) | 0], k = Math.floor(p[0] / 450) + ',' + Math.floor(p[1] / 450);
      if (!m.has(k)) m.set(k, Ribbon());
      return m.get(k);
    };
    for (const r of roads) {
      if (r.cls === 'path') {
        // שביל שעובר בתוך אולם פתוח (השוק): שם יש רצפה משלו
        let run = [r.pts[0]];
        const flush = () => { if (run.length > 1) ribbon(zoneOf(zPath, r), run, r.w, 0.022, 1, 2, 0, 'join'); };
        for (let i = 1; i < r.pts.length; i++) {
          const a = r.pts[i - 1], b = r.pts[i];
          if (G.LANDMARKS && G.LANDMARKS.hall(W.cityId, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) { flush(); run = [b]; } else run.push(b);
        }
        flush();
      }
      else {
        ribbon(zoneOf(r.cls === 'major' ? zMajor : zMinor, r), r.pts, r.w, r.cls === 'major' ? 0.04 : 0.034, 1, r.w, 0, 'join', zoneOf(zMinor, r));
        if (r.t !== 'service') {
          ribbon(zoneOf(zWalk, r), r.pts, 2.8, 0.03, 1, 2, r.w / 2 + 1.4, 'join');
          if (!r.split && !r.isl) ribbon(zoneOf(zWalk, r), r.pts, 2.8, 0.03, -1, 2, -(r.w / 2 + 1.4), 'join');
        }
        if (r.name === 'הבנים') ribbon(bufFlood, r.pts, r.w + 1, 0.06, 1, 4, 0);
      }
    }
    if (LM) for (const q of LM.paths(W.cityId)) ribbon(zoneOf(zWalk, q), q.pts, q.w, 0.031, q.w / 2.8, 2, 0, 'join');
    zoneMeshes(zWalk, G.ROADS ? G.ROADS.pave(lam(0xffffff, { map: G.ROADS.paveTex() })) : lam(0xffffff, { map: texCurb }), 2);
    zoneMeshes(zPath, PK ? PK.paveMat(lam(0xffffff, { map: texPave })) : lam(0xffffff, { map: texPave }), 2.1);
    const RDS = G.ROADS; // אספלט, אבני שפה וסימונים (js/roads.js)
    const roadMat = (map) => (RDS ? RDS.asphalt(lam(0xffffff, { map: texMinor })) : ST ? ST.road(lam(0xffffff, { map })) : lam(0xffffff, { map }));
    zoneMeshes(zMinor, roadMat(texMinor), 3);
    zoneMeshes(zMajor, roadMat(texMajor), 4);
    if (LM && LM.marks(W.cityId).length) {
      const mk = Ribbon();
      for (const q of LM.marks(W.cityId)) ribbon(mk, q.pts, q.w, 0.05, 1, 2, 0, 'join');
      zones.push([ribbonMesh(mk, lam(0xdcdbd4), 5), 2]);
      zones[zones.length - 1][0].geometry.computeBoundingSphere();
    }
    W.floodMesh = ribbonMesh(bufFlood, new T.MeshBasicMaterial({ color: 0x4f86c6, transparent: true, opacity: 0, depthWrite: false }));
    W.floodMesh.visible = false;
    W.isFlooded = (x, z) => {
      let f = false;
      near(x - 8, z - 8, x + 8, z + 8, (o) => {
        if (f || o.t !== 4 || o.rd.name !== 'הבנים') return;
        const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez;
        let t = L2 ? ((x - o.ax) * ex + (z - o.az) * ez) / L2 : 0;
        t = G.clamp(t, 0, 1);
        if (Math.hypot(x - o.ax - ex * t, z - o.az - ez * t) < o.w / 2 + 0.5) f = true;
      });
      return f;
    };

    // ================= שטחים: פארקים, חניות, בתי ספר =================
    const AREA_STYLE = {
      park: ['#5f9c45', 0.012], garden: ['#679f4a', 0.012], playground: ['#c9b083', 0.013], grass: ['#6da34f', 0.011], recreation_ground: ['#cdbb9b', 0.013],
      village_green: ['#6da34f', 0.011], meadow: ['#86a45a', 0.01], dog_park: ['#7aa456', 0.012], pitch: ['#4f9a48', 0.014], parking: ['#5c5e63', 0.016],
      school: ['#d6c9a6', 0.008], kindergarten: ['#d6c9a6', 0.008], landuse_farmland: ['#93a061', 0.006], orchard: ['#7f9a52', 0.007],
      landuse_construction: ['#a08a6a', 0.009], landuse_retail: ['#c9c1b2', 0.009], wood: ['#5d8a45', 0.01], scrub: ['#82955a', 0.009],
    };
    const areaBufs = {};
    const areaPolys = [];
    let ai = -1;
    for (const a of D.areas) {
      ai++;
      const st = AREA_STYLE[a.k];
      if (!st || a.p.length < 6) continue;
      const contour = [];
      for (let i = 0; i < a.p.length; i += 2) contour.push(new T.Vector2(a.p[i], a.p[i + 1]));
      let tris;
      try {
        tris = T.ShapeUtils.triangulateShape(contour, []);
      } catch (e) {
        continue;
      }
      const key = st[0] + '|' + st[1];
      const b = areaBufs[key] || (areaBufs[key] = { pos: [], col: st[0], y: st[1], nw: ai >= base[2] });
      for (const [i0, i1, i2] of tris) {
        let A = contour[i0], B = contour[i1], C = contour[i2];
        if ((B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) < 0) [B, C] = [C, B];
        b.pos.push(A.x, st[1], A.y, B.x, st[1], B.y, C.x, st[1], C.y);
      }
      areaPolys.push({ k: a.k, n: a.n, p: a.p });
      // שטח מרוצף ברשת המרחבית — כדי ש־W.isGrass יהיה מהיר גם בעיר גדולה
      if (HARD.has(a.k)) {
        let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
        for (let i = 0; i < a.p.length; i += 2) {
          x1 = Math.min(x1, a.p[i]);
          x2 = Math.max(x2, a.p[i]);
          z1 = Math.min(z1, a.p[i + 1]);
          z2 = Math.max(z2, a.p[i + 1]);
        }
        gridAdd(cellItem({ t: 5, p: a.p }), x1, z1, x2, z2);
      }
    }
    for (const k in areaBufs) {
      const b = areaBufs[k];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
      const uv = [];
      for (let i = 0; i < b.pos.length; i += 3) uv.push(b.pos[i] / 6, b.pos[i + 2] / 6);
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      added2 = b.nw;
      const tex = G.canvasTex(32, 32, grassDraw(b.col, 200), true);
      added2 = false;
      // צילום לפי סוג השטח, צבוע לכיוון הצבע המקורי של השטח
      const cc = new T.Color(b.col), green = cc.g > cc.r * 1.15 && cc.g > cc.b * 1.3;
      if (b.col === '#5c5e63') photoTex(tex, 'asphalt', 256, 1, 'rgb(130,132,140)');
      else if (green) photoTex(tex, 'grass', 256, 1, G.shade(b.col, 0.62));
      else photoTex(tex, 'pave', 256, 2, G.shade(b.col, 0.5));
      const am = lam(0xffffff, { map: tex });
      const m = new T.Mesh(g, W.decal(PK ? PK.areaMat(am, b.col) : am));
      m.renderOrder = 1 + b.y * 10;
      m.receiveShadow = true;
      scene.add(m);
    }

    // ================= בניינים =================
    // טקסטורת חזית ישראלית: טיח בהיר, תריסים, וילונות, מזגנים; 4×4 חלונות (16×12.8 מטר)
    const resLit = [];
    const resTex = G.canvasTex(64, 64, (g) => {
      G.speckle(g, 64, 64, '#f1ede6', rnd, 600, 0.12);
      for (let cy = 0; cy < 4; cy++) {
        g.fillStyle = '#ddd7cc';
        g.fillRect(0, cy * 16 + 15, 64, 1);
        for (let cx = 0; cx < 4; cx++) {
          const ox = cx * 16, oy = cy * 16, kind = rnd();
          resLit.push(kind);
          g.fillStyle = '#c9c2b6';
          g.fillRect(ox + 3, oy + 3, 10, 10);
          g.fillStyle = '#2a3a52';
          g.fillRect(ox + 4, oy + 4, 8, 8);
          g.fillStyle = '#4e6a8e';
          g.fillRect(ox + 4, oy + 4, 3, 2);
          if (kind < 0.45) {
            // תריס גלילה חצי סגור
            const sh = 2 + ((rnd() * 5) | 0);
            g.fillStyle = '#9da3a8';
            g.fillRect(ox + 4, oy + 4, 8, sh);
            g.fillStyle = '#868c91';
            for (let y = oy + 5; y < oy + 4 + sh; y += 2) g.fillRect(ox + 4, y, 8, 1);
          } else if (kind < 0.7) {
            g.fillStyle = pick(['#e8d8b0', '#c0392b', '#7fb3d5', '#d7bde2', '#f5b041']);
            g.fillRect(ox + 4, oy + 4, 2, 8);
            g.fillRect(ox + 10, oy + 4, 2, 8);
          } else if (kind < 0.82) {
            g.fillStyle = '#9da3a8';
            g.fillRect(ox + 4, oy + 4, 8, 8);
            g.fillStyle = '#868c91';
            for (let y = oy + 5; y < oy + 12; y += 2) g.fillRect(ox + 4, y, 8, 1);
          }
          g.fillStyle = '#d9d3c8';
          g.fillRect(ox + 2, oy + 12, 12, 1);
          if (rnd() < 0.3) {
            // מזגן מתחת לחלון
            g.fillStyle = '#e6e6e2';
            g.fillRect(ox + 9, oy + 13, 5, 2);
            g.fillStyle = '#9a9a96';
            g.fillRect(ox + 10, oy + 13, 3, 1);
          }
        }
      }
    }, true);
    const resEmi = G.canvasTex(64, 64, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 64, 64);
      resLit.forEach((kind, i) => {
        if (kind >= 0.82 || rnd() < 0.4) return;
        const ox = (i % 4) * 16, oy = ((i / 4) | 0) * 16;
        g.fillStyle = rnd() < 0.5 ? '#ffcf6b' : '#ffb347';
        g.fillRect(ox + 4, oy + 4, 8, 8);
      });
    }, true);
    const offTex = G.canvasTex(64, 64, (g) => {
      G.speckle(g, 64, 64, '#e2e4e6', rnd, 300, 0.1);
      for (let cy = 0; cy < 4; cy++) {
        g.fillStyle = '#3a5774';
        g.fillRect(0, cy * 16 + 3, 64, 10);
        g.fillStyle = '#5f86a8';
        g.fillRect(0, cy * 16 + 3, 64, 2);
        for (let cx = 0; cx < 8; cx++) {
          g.fillStyle = '#c6cacd';
          g.fillRect(cx * 8 + 7, cy * 16 + 3, 1, 10);
        }
      }
    }, true);
    const offEmi = G.canvasTex(64, 64, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 64, 64);
      for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 8; cx++) if (rnd() < 0.45) { g.fillStyle = '#ffd890'; g.fillRect(cx * 8, cy * 16 + 3, 7, 10); }
    }, true);
    const roofTex = G.canvasTex(16, 16, (g) => {
      G.speckle(g, 16, 16, '#c8c3b9', rnd, 90, 0.2);
      g.fillStyle = '#b3aea4';
      g.fillRect(0, 0, 16, 1);
      g.fillRect(0, 0, 1, 16);
    }, true);
    const tileTex = G.canvasTex(32, 32, (g) => {
      for (let ty = 0; ty < 4; ty++)
        for (let tx = 0; tx < 5; tx++) {
          const ox = tx * 8 - (ty % 2) * 4, oy = ty * 8;
          g.fillStyle = '#b8533a';
          g.fillRect(ox, oy, 8, 8);
          g.fillStyle = '#d4694a';
          g.fillRect(ox + 1, oy + 1, 6, 3);
          g.fillStyle = '#8a3a27';
          g.fillRect(ox, oy + 7, 8, 1);
          g.fillRect(ox + 7, oy, 1, 8);
        }
      g.fillStyle = '#ffffff';
      g.fillRect(30, 0, 2, 2);
    }, true);
    const wallRes = new T.MeshLambertMaterial({ map: resTex, emissive: 0xffffff, emissiveMap: resEmi, emissiveIntensity: 0, vertexColors: true });
    const wallOff = new T.MeshLambertMaterial({ map: offTex, emissive: 0xffffff, emissiveMap: offEmi, emissiveIntensity: 0, vertexColors: true });
    const roofMat = new T.MeshLambertMaterial({ map: roofTex, vertexColors: true });
    const gableMat = new T.MeshLambertMaterial({ map: tileTex, vertexColors: true });
    // חזית אבן: אותם חלונות ואותם אורות לילה כמו הטיח
    const stoneTex = G.canvasTex(4, 4, (g) => { g.fillStyle = '#e6d9c0'; g.fillRect(0, 0, 4, 4); }, true);
    const wallStone = new T.MeshLambertMaterial({ map: stoneTex, emissive: 0xffffff, emissiveMap: resEmi, emissiveIntensity: 0, vertexColors: true });
    if (ST) for (const m of [wallRes, wallOff, wallStone]) ST.glass(m, m === wallOff);
    const STONE_TINT = new T.Color(1, 0.98, 0.94);

    // ---------- חזיתות וגגות בצילום (ambientCG, CC0) ----------
    // אותה פריסה בדיוק כמו הטקסטורות למעלה (יחידות של 64): החלונות יושבים על אורות הלילה.
    // מחולל אקראיות משלהן — rnd קובע את פריסת העיר ואסור לשנות את הרצף שלו.
    const FS = navigator.maxTouchPoints > 0 ? 512 : 1024;
    function drawWindows(g, S) {
      const r = G.rng(7741);
      g.save();
      g.scale(S / 64, S / 64);
      const slats = (x, y, w, h) => {
        g.fillStyle = '#b6babc';
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(70,75,80,.45)';
        for (let k = y + 0.45; k < y + h; k += 0.55) g.fillRect(x, k, w, 0.14);
      };
      resLit.forEach((kind, i) => {
        const ox = (i % 4) * 16, oy = ((i / 4) | 0) * 16;
        // פס קומה וכתמי גשם מתחת לאדן
        g.fillStyle = 'rgba(80,70,60,.22)';
        g.fillRect(ox, oy + 15.5, 16, 0.3);
        const st = g.createLinearGradient(0, oy + 12.5, 0, oy + 15.5);
        st.addColorStop(0, 'rgba(60,50,40,.2)');
        st.addColorStop(1, 'rgba(60,50,40,0)');
        g.fillStyle = st;
        g.fillRect(ox + 3.2, oy + 12.5, 9.6, 3);
        // מסגרת אלומיניום וארגז תריס
        g.fillStyle = '#d6d3cc';
        g.fillRect(ox + 3.4, oy + 3.4, 9.2, 9.2);
        g.fillStyle = '#c4c1ba';
        g.fillRect(ox + 3.4, oy + 2.5, 9.2, 1.2);
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(ox + 3.4, oy + 3.7, 9.2, 0.2);
        // זכוכית שמשקפת שמיים
        const gl = g.createLinearGradient(ox + 4, oy + 4, ox + 12, oy + 12);
        gl.addColorStop(0, '#9dbdd8');
        gl.addColorStop(0.45, '#4d6a88');
        gl.addColorStop(1, '#22303f');
        g.fillStyle = gl;
        g.fillRect(ox + 4, oy + 4, 8, 8);
        g.fillStyle = 'rgba(255,255,255,.1)';
        g.beginPath();
        g.moveTo(ox + 5, oy + 12);
        g.lineTo(ox + 8, oy + 4);
        g.lineTo(ox + 9.6, oy + 4);
        g.lineTo(ox + 6.6, oy + 12);
        g.fill();
        if (kind < 0.45) slats(ox + 4, oy + 4, 8, 2 + r() * 4.5);
        else if (kind < 0.7) {
          const c = ['#efe6d0', '#d9c7a8', '#c9d6e0', '#e6d5dc'][(r() * 4) | 0];
          g.fillStyle = c;
          g.fillRect(ox + 4, oy + 4, 2.2, 8);
          g.fillRect(ox + 9.8, oy + 4, 2.2, 8);
          g.fillStyle = 'rgba(0,0,0,.14)';
          for (let k = 0; k < 3; k++) {
            g.fillRect(ox + 4.5 + k * 0.6, oy + 4, 0.15, 8);
            g.fillRect(ox + 10.2 + k * 0.6, oy + 4, 0.15, 8);
          }
        } else if (kind < 0.82) slats(ox + 4, oy + 4, 8, 8);
        // מחיצה וזיגוג כפול
        g.fillStyle = '#d6d3cc';
        g.fillRect(ox + 7.85, oy + 4, 0.3, 8);
        // אדן
        g.fillStyle = '#e4e0d8';
        g.fillRect(ox + 2.8, oy + 12.2, 10.4, 0.5);
        g.fillStyle = 'rgba(0,0,0,.3)';
        g.fillRect(ox + 2.8, oy + 12.7, 10.4, 0.2);
        if (r() < 0.22) {
          // מעקה מתכת בחלון
          g.fillStyle = '#2b2d30';
          g.fillRect(ox + 3, oy + 9, 10, 0.3);
          g.fillRect(ox + 3, oy + 11.6, 10, 0.2);
          for (let x = ox + 3; x <= ox + 13; x += 1) g.fillRect(x, oy + 9, 0.14, 2.8);
        }
        if (r() < 0.3) {
          // מזגן עם צינור ניקוז
          const ax = ox + (r() < 0.5 ? 9 : 2);
          g.fillStyle = 'rgba(0,0,0,.25)';
          g.fillRect(ax + 0.2, oy + 15.2, 5, 0.3);
          g.fillStyle = '#e8e7e2';
          g.fillRect(ax, oy + 13, 5, 2.2);
          g.fillStyle = '#8c8c88';
          for (let y = oy + 13.3; y < oy + 15; y += 0.4) g.fillRect(ax + 0.4, y, 2.6, 0.16);
          g.fillStyle = '#6f6f6b';
          g.beginPath();
          g.arc(ax + 3.9, oy + 14.1, 0.65, 0, 7);
          g.fill();
        }
      });
      g.restore();
    }
    if (!BL) photoTex(resTex, 'plaster', FS, 4, null, drawWindows);
    if (!BL) photoTex(stoneTex, 'stone', FS, 4, 'rgb(250,240,222)', drawWindows);
    if (!BL) photoTex(offTex, 'plaster', FS >> 1, 2, 'rgb(208,211,216)', (g, S) => {
      const r = G.rng(3319);
      g.save();
      g.scale(S / 64, S / 64);
      for (let cy = 0; cy < 4; cy++) {
        const y = cy * 16 + 3;
        for (let cx = 0; cx < 8; cx++) {
          const gl = g.createLinearGradient(0, y, 0, y + 10), b = r() * 0.14;
          gl.addColorStop(0, 'rgb(' + [150 + b * 200, 186 + b * 200, 214 + b * 200].map((v) => v | 0).join(',') + ')');
          gl.addColorStop(1, '#2f4a66');
          g.fillStyle = gl;
          g.fillRect(cx * 8, y, 8, 10);
        }
        g.fillStyle = '#c6cacd';
        for (let cx = 0; cx < 8; cx++) g.fillRect(cx * 8 + 7.4, y, 0.6, 10);
        g.fillStyle = 'rgba(0,0,0,.28)';
        g.fillRect(0, y, 64, 0.35);
      }
      g.restore();
    });
    // גג שטוח: בטון עם תפרי זפת
    photoTex(roofTex, 'roof', 256, 1, null, (g, S) => {
      g.fillStyle = 'rgba(40,38,36,.35)';
      g.fillRect(0, 0, S, 2);
      g.fillRect(0, 0, 2, S);
      g.fillRect(S * 0.5, 0, 1, S);
    });
    // רעפי חרס: שורות מדורגות, כל רעף בגוון קצת אחר. הפינה הלבנה משמשת את קירות הגמלון
    photoTex(tileTex, 'roof', 512, 1, 'rgb(205,110,74)', (g, S) => {
      const r = G.rng(911), rows = 8, cols = 10, tw = S / cols, th = S / rows;
      for (let y = 0; y < rows; y++)
        for (let x = -1; x < cols; x++) {
          const px = x * tw + (y % 2 ? tw / 2 : 0), py = y * th, sh = r();
          const gr = g.createLinearGradient(0, py, 0, py + th);
          gr.addColorStop(0, 'rgba(70,22,10,.5)');
          gr.addColorStop(0.3, 'rgba(255,170,120,' + (0.06 + sh * 0.16) + ')');
          gr.addColorStop(1, 'rgba(60,18,8,' + (0.1 + sh * 0.22) + ')');
          g.fillStyle = gr;
          g.fillRect(px, py, tw, th);
          g.fillStyle = 'rgba(50,14,6,.5)';
          g.fillRect(px, py, 1.5, th);
          g.fillRect(px, py + th - 2, tw, 2);
        }
      if (BL) return; // הגמלון כבר לא משתמש בפינה הלבנה
      g.fillStyle = '#fff';
      g.fillRect((S * 30) / 32, 0, S / 16, S / 16);
    });
    const PLASTER = ['#f4efe6', '#ece4d4', '#e7ddcc', '#f5f2ec', '#dfd8ca', '#ebdec6', '#dccfb8', '#f0e3cb', '#e6e6df', '#dbcaa9', '#d0dadd', '#ead2b6'];
    const HOUSE_K = new Set(['house', 'detached', 'semidetached_house', 'bungalow', 'terrace']);

    function levelsFor(b) {
      if (b.lv) return Math.max(1, Math.min(BL ? 36 : 14, b.lv));
      if (b.hm) return Math.max(1, Math.round(b.hm / 3.2));
      const a = b.area, k = b.kind;
      if (HOUSE_K.has(k)) return 1 + (rnd() < 0.6 ? 1 : 0);
      if (k === 'apartments' || k === 'residential') return a > 300 ? 4 + ((rnd() * 4) | 0) : 3 + ((rnd() * 2) | 0);
      if (k === 'retail' || k === 'commercial' || k === 'supermarket' || k === 'kiosk') return 1 + (a > 400 ? 1 : 0);
      if (k === 'school' || k === 'public' || k === 'civic' || k === 'synagogue' || k === 'religious' || k === 'kindergarten') return 2;
      if (k === 'garage' || k === 'garages' || k === 'shed' || k === 'carport' || k === 'hut' || k === 'roof' || k === 'service') return 1;
      if (k === 'office') return 4 + ((rnd() * 4) | 0);
      if (a < 50) return 1;
      if (a < 160) return 1 + ((rnd() * 2) | 0);
      if (a < 420) return 2 + ((rnd() * 2) | 0);
      if (a < 1000) return 3 + ((rnd() * 3) | 0);
      return 4 + ((rnd() * 3) | 0);
    }

    const B = [];
    let bi = 0;
    for (const d of LM ? D.buildings.concat(LM.extra(W.cityId)) : D.buildings) {
      added2 = bi++ >= base[0];
      const p = d.p.slice();
      const n = p.length / 2;
      if (n < 3) continue;
      let A = 0, cx = 0, cz = 0, minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
      for (let i = 0; i < n; i++) {
        const x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[((i + 1) % n) * 2], z1 = p[((i + 1) % n) * 2 + 1];
        const c = x0 * z1 - x1 * z0;
        A += c;
        cx += (x0 + x1) * c;
        cz += (z0 + z1) * c;
        minx = Math.min(minx, x0);
        maxx = Math.max(maxx, x0);
        minz = Math.min(minz, z0);
        maxz = Math.max(maxz, z0);
      }
      A /= 2;
      if (Math.abs(A) < 4) continue;
      cx /= 6 * A;
      cz /= 6 * A;
      const b = { p, n, area: Math.abs(A), cx, cz, minx, maxx, minz, maxz, kind: d.k, name: d.n, amen: d.a, lv: d.l, hm: d.h, used: false, idx: B.length, nw: added2 };
      b.levels = levelsFor(b);
      b.h = b.levels * 3.2;
      b.office = d.k === 'office' || (!d.fix && b.levels >= 6 && rnd() < 0.4);
      b.tint = new T.Color(d.fix ? PLASTER[0] : pick(PLASTER));
      B.push(b);
      gridAdd(cellItem({ t: 3, b }), minx, minz, maxx, maxz);
      for (let i = 0; i < n; i++) addSeg(p[i * 2], p[i * 2 + 1], p[((i + 1) % n) * 2], p[((i + 1) % n) * 2 + 1]);
    }
    added2 = false;
    W.B = B;
    if (LM) LM.mark(B, W.cityId, pip);
    // בניין שנכנסים אליו (השוק): השער נפתח בקו המתאר, ומי שבפנים לא נחשב תקוע
    if (LM) for (const b of B) {
      const L = b.land && LM.gates(b);
      if (!L) continue;
      b.open = true;
      for (const g of L) near(g.x - 1, g.z - 1, g.x + 1, g.z + 1, (o) => {
        if (o.t !== 2 || o.gate) return;
        const l = Math.hypot(o.bx - o.ax, o.bz - o.az), ux = (o.bx - o.ax) / l, uz = (o.bz - o.az) / l, t = (g.x - o.ax) * ux + (g.z - o.az) * uz;
        if (Math.abs((g.x - o.ax) * uz - (g.z - o.az) * ux) > 1.2 || t < 0 || t > l) return;
        const { ax, az, bx, bz } = o;
        o.gate = true;
        o.bx = ax + ux * Math.max(0.01, t - g.w / 2); o.bz = az + uz * Math.max(0.01, t - g.w / 2);
        addSeg(ax + ux * (t + g.w / 2), az + uz * (t + g.w / 2), bx, bz);
      });
    }

    // ================= אריחים: בונים רק את מה שקרוב לשחקן =================
    // עיר גדולה (פתח תקווה: ~14 אלף בניינים) לא נכנסת לזיכרון של טלפון בבת אחת.
    // הנתונים (התנגשויות, מקומות) נשמרים לכל העיר; הגיאומטריה נבנית לאריח כשמתקרבים ומשתחררת כשמתרחקים.
    const TILE = 110, tiles = new Map();
    const tileKey = (x, z) => Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    const tileAt = (x, z) => {
      const k = tileKey(x, z);
      let t = tiles.get(k);
      if (!t) {
        const [i, j] = k.split(',').map(Number);
        tiles.set(k, (t = { key: k, cx: (i + 0.5) * TILE, cz: (j + 0.5) * TILE, B: [], trees: [], palms: [], lamps: [], bench: [], bin: [], dump: [], cars: [], shops: [], grp: null, seed: (i * 7919 + j * 104729) >>> 0 }));
      }
      return t;
    };
    function pushV(buf, x, y, z, nx, ny, nz, u, v, c) {
      buf.p.push(x, y, z);
      buf.n.push(nx, ny, nz);
      buf.u.push(u, v);
      buf.c.push(c.r, c.g, c.b);
    }
    const tmpC = new T.Color();
    // צלעות הבניין (לחזיתות, מרפסות וחנויות) — מחושבות לכל העיר, בלי גיאומטריה
    function edgesOf(b) {
      const p = b.p, n = b.n, out = [];
      for (let i = 0; i < n; i++) {
        const ax = p[i * 2], az = p[i * 2 + 1], bx = p[((i + 1) % n) * 2], bz = p[((i + 1) % n) * 2 + 1];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        if (L < 0.05) continue;
        let nx = -dz / L, nz = dx / L;
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        if (pip(mx + nx * 0.08, mz + nz * 0.08, p)) {
          nx = -nx;
          nz = -nz;
        }
        out.push({ ax, az, bx, bz, L, mx, mz, nx, nz });
      }
      return out;
    }
    function wallsFor(buf, b, y0, y1, uOff) {
      let acc = uOff;
      for (const e of b.edges) {
        const { ax, az, bx, bz, L, nx, nz } = e;
        const dx = bx - ax, dz = bz - az;
        const flip = Math.abs(nx - -dz / L) > 1e-6 || Math.abs(nz - dx / L) > 1e-6;
        const ys = y0 === 0 && y1 > 4.6 ? [0, 4.5, y1] : [y0, y1];
        const tint = b.stone ? STONE_TINT : b.tint;
        for (let r = 0; r < ys.length - 1; r++) {
          const ya = ys[r], yb = ys[r + 1];
          const ao = (y) => (y0 > 0 || y >= 4.5 ? 1 : 0.6 + 0.4 * Math.pow(G.clamp(y / 4.5, 0, 1), 0.7));
          const ca = tmpC.copy(tint).multiplyScalar(ao(ya)).clone(), cb = tmpC.copy(tint).multiplyScalar(ao(yb)).clone();
          const u0 = acc / 16, u1 = (acc + L) / 16, va = ya / 12.8, vb = yb / 12.8;
          const V = [
            [ax, ya, az, u0, va, ca], [bx, ya, bz, u1, va, ca], [bx, yb, bz, u1, vb, cb], [ax, yb, az, u0, vb, cb],
          ];
          const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
          for (const k of order) pushV(buf, V[k][0], V[k][1], V[k][2], nx, 0, nz, V[k][3], V[k][4], V[k][5]);
        }
        acc += L;
      }
    }
    function roofFor(buf, b, y, col) {
      const contour = [];
      for (let i = 0; i < b.n; i++) contour.push(new T.Vector2(b.p[i * 2], b.p[i * 2 + 1]));
      let tris;
      try {
        tris = T.ShapeUtils.triangulateShape(contour, []);
      } catch (e) {
        return;
      }
      for (const [i0, i1, i2] of tris) {
        let A = contour[i0], Bv = contour[i1], C = contour[i2];
        if ((Bv.y - A.y) * (C.x - A.x) - (Bv.x - A.x) * (C.y - A.y) < 0) [Bv, C] = [C, Bv];
        for (const v of [A, Bv, C]) pushV(buf, v.x, y, v.y, 0, 1, 0, v.x / 8, v.y / 8, col);
      }
    }
    // מעקה בטון נמוך סביב גג שטוח: צד חיצוני, צד פנימי וראש
    function parapetFor(buf, b, y, h) {
      const T0 = 0.18, top = y + h, c = tmpC.copy(b.stone ? STONE_TINT : b.tint).multiplyScalar(0.95).clone();
      for (const e of b.edges) {
        const { ax, az, bx, bz, L, nx, nz } = e;
        const dx = bx - ax, dz = bz - az;
        const flip = Math.abs(nx - -dz / L) > 1e-6 || Math.abs(nz - dx / L) > 1e-6;
        const ix = -nx * T0, iz = -nz * T0, u = L / 8;
        const quad = (V, n, rev) => {
          for (const k of rev ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) pushV(buf, V[k][0], V[k][1], V[k][2], n[0], n[1], n[2], V[k][3], V[k][4], c);
        };
        quad([[ax, y, az, 0, 0], [bx, y, bz, u, 0], [bx, top, bz, u, 0.09], [ax, top, az, 0, 0.09]], [nx, 0, nz], flip);
        quad([[ax + ix, y, az + iz, 0, 0], [bx + ix, y, bz + iz, u, 0], [bx + ix, top, bz + iz, u, 0.09], [ax + ix, top, az + iz, 0, 0.09]], [-nx, 0, -nz], !flip);
        quad([[ax, top, az, 0, 0], [bx, top, bz, u, 0], [bx + ix, top, bz + iz, u, 0.03], [ax + ix, top, az + iz, 0, 0.03]], [0, 1, 0], !flip);
      }
    }
    // צל רך על הקרקע לאורך הקירות: מחבר את הבניין לאדמה
    const aoMat = new T.MeshBasicMaterial({
      map: G.canvasTex(4, 32, (g) => {
        const gr = g.createLinearGradient(0, 0, 0, 32);
        gr.addColorStop(0, 'rgba(0,0,0,0)');
        gr.addColorStop(1, 'rgba(0,0,0,.42)');
        g.fillStyle = gr;
        g.fillRect(0, 0, 4, 32);
      }, false, true),
      transparent: true, depthWrite: false, fog: false,
    });
    const AO_W = 1.7, AO_Y = 0.085, aoWhite = new T.Color(1, 1, 1);
    function groundAO(buf, b) {
      for (const e of b.edges) {
        const { ax, az, bx, bz, nx, nz } = e;
        const V = [[ax, az, 1], [bx, bz, 1], [bx + nx * AO_W, bz + nz * AO_W, 0], [ax + nx * AO_W, az + nz * AO_W, 0]];
        const up = (bz - az) * nx - (bx - ax) * nz > 0;
        for (const k of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) pushV(buf, V[k][0], AO_Y, V[k][1], 0, 1, 0, 0.5, V[k][2], aoWhite);
      }
    }
    // האם אפשר גג רעפים (מלבן בערך)
    function canGable(b) {
      if (b.n !== 4) return null;
      const e = [];
      for (let i = 0; i < 4; i++) {
        const ax = b.p[i * 2], az = b.p[i * 2 + 1], bx = b.p[((i + 1) % 4) * 2], bz = b.p[((i + 1) % 4) * 2 + 1];
        e.push({ dx: bx - ax, dz: bz - az, L: Math.hypot(bx - ax, bz - az) });
      }
      if (Math.abs(e[0].L - e[2].L) > 0.15 * e[0].L || Math.abs(e[1].L - e[3].L) > 0.15 * e[1].L) return null;
      if (Math.abs(e[0].dx * e[1].dx + e[0].dz * e[1].dz) / (e[0].L * e[1].L) > 0.12) return null;
      return e;
    }
    // גג רעפים לבתים מלבניים קטנים
    function gableFor(buf, b) {
      const e = canGable(b);
      if (!e) return false;
      const long = e[0].L >= e[1].L ? e[0] : e[1], Lx = Math.max(e[0].L, e[1].L), Lz = Math.min(e[0].L, e[1].L);
      const ux = long.dx / long.L, uz = long.dz / long.L, vx = -uz, vz = ux;
      const a = Lx / 2 + 0.35, end = Lx / 2, bw = Lz / 2 + 0.45, rh = BL ? BL.gableH(Lz) : Lz * 0.36, y0 = b.h;
      const W2 = (lx, ly, lz) => [b.cx + ux * lx + vx * lz, y0 + ly, b.cz + uz * lx + vz * lz];
      const slope = Math.hypot(bw, rh);
      const white = new T.Color(1, 1, 1);
      const tri = (P, U, C, nrm) => {
        for (let k = 0; k < 3; k++) pushV(buf, P[k][0], P[k][1], P[k][2], nrm[0], nrm[1], nrm[2], U[k][0], U[k][1], C);
      };
      const quad = (q, side) => {
        const nl = [0, bw / slope, (side * rh) / slope];
        const nrm = [vx * nl[2], nl[1], vz * nl[2]];
        const U = [[0, 0], [(2 * a) / 4, 0], [(2 * a) / 4, slope / 3.2], [0, slope / 3.2]];
        const P = q.map((v) => W2(v[0], v[1], v[2]));
        const ord = side > 0 ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]];
        for (const o of ord) tri(o.map((k) => P[k]), o.map((k) => U[k]), white, nrm);
      };
      quad([[-a, 0, bw], [a, 0, bw], [a, rh, 0], [-a, rh, 0]], 1);
      quad([[-a, 0, -bw], [a, 0, -bw], [a, rh, 0], [-a, rh, 0]], -1);
      const wu = [[0.98, 0.98], [0.98, 0.98], [0.98, 0.98]];
      if (!BL) for (const s of [1, -1]) { // עם js/buildings.js הגמלון הוא חלק מהקיר
        const P = [W2(s * end, 0, Lz / 2), W2(s * end, 0, -Lz / 2), W2(s * end, rh * 0.92, 0)];
        const nrm = [ux * s, 0, uz * s];
        const ord = s > 0 ? [0, 1, 2] : [0, 2, 1];
        tri(ord.map((k) => P[k]), wu, b.tint, nrm);
      }
      return true;
    }
    // בנתוני המפה יש בניינים חופפים (מגדל על בסיס מסחרי, או בניין שצויר פעמיים): שני קירות באותו מקום בדיוק
    // נלחמים על אותם פיקסלים, ונראים כרשת או כפסים אלכסוניים. עוברים מהגבוה לנמוך, וכל בניין שקיר שלו
    // חופף לקיר של בניין שכבר נקבע מתכווץ בכמה סנטימטרים, עד שהוא לגמרי מאחוריו (רק למראה)
    (function separateWalls() {
      const cells = new Map(), key = (i, j) => i + ',' + j;
      for (const b of B) {
        b.edges = edgesOf(b);
        for (const e of b.edges) {
          if (e.L < 0.4) continue;
          e.b = b;
          // כל צלע נרשמת בכל התאים שהיא עוברת בהם
          const i0 = Math.floor(Math.min(e.ax, e.bx) / 40), i1 = Math.floor(Math.max(e.ax, e.bx) / 40), j0 = Math.floor(Math.min(e.az, e.bz) / 40), j1 = Math.floor(Math.max(e.az, e.bz) / 40);
          for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
            const k = key(i, j);
            if (!cells.has(k)) cells.set(k, []);
            cells.get(k).push(e);
          }
        }
      }
      const before = (a, b) => a.levels > b.levels || (a.levels === b.levels && a.idx < b.idx);
      // links: בניין ← [הבניין שלפניו, המרחק המזערי והמרבי שהקיר שלו בולט החוצה ממנו]
      const links = new Map();
      for (const L of cells.values())
        for (let q = 0; q < L.length; q++)
          for (let r = q + 1; r < L.length; r++) {
            let w = L[q], l = L[r];
            if (w.b === l.b || w.nx * l.nx + w.nz * l.nz < 0.99) continue;
            if (!before(w.b, l.b)) [w, l] = [l, w];
            const t = (x, z) => (x - w.mx) * -w.nz + (z - w.mz) * w.nx, D = (x, z) => (x - w.mx) * w.nx + (z - w.mz) * w.nz;
            let a0 = t(l.ax, l.az), b0 = t(l.bx, l.bz), da = D(l.ax, l.az), db = D(l.bx, l.bz);
            if (a0 > b0) [a0, b0, da, db] = [b0, a0, db, da];
            const lo = Math.max(a0, -w.L / 2), hi = Math.min(b0, w.L / 2);
            if (hi - lo < 0.2) continue;
            const at = (x) => da + ((db - da) * (x - a0)) / (b0 - a0 || 1), p = at(lo), r2 = at(hi), mn = Math.min(p, r2), mx = Math.max(p, r2);
            if (mn > 1 || mx < -1.5 || mx > 1) continue;
            if (!links.has(l.b)) links.set(l.b, []);
            links.get(l.b).push([w.b, mn, mx]);
          }
      for (const b of [...links.keys()].sort((x, y) => (before(x, y) ? -1 : 1))) {
        let d = 0;
        for (let it = 0, again = true; again && it < 12; it++) {
          again = false;
          for (const [w, mn, mx] of links.get(b)) {
            const dw = w.inset || 0;
            if (mn - d + dw < 0.06 && mx - d + dw > -0.06) {
              d = mx + dw + 0.07;
              again = true;
            }
          }
        }
        if (d <= 0) continue;
        b.inset = d;
        // כיווץ המצולע: כל קודקוד זז לפי שתי הצלעות שנפגשות בו
        const p = b.p, n = p.length / 2, out = p.slice(), nrm = [];
        for (let i = 0; i < n; i++) {
          const ax = p[i * 2], az = p[i * 2 + 1], bx = p[((i + 1) % n) * 2], bz = p[((i + 1) % n) * 2 + 1], L = Math.hypot(bx - ax, bz - az);
          let nx = L ? -(bz - az) / L : 0, nz = L ? (bx - ax) / L : 0;
          if (L && pip((ax + bx) / 2 + nx * 0.08, (az + bz) / 2 + nz * 0.08, p)) {
            nx = -nx;
            nz = -nz;
          }
          nrm.push([nx, nz]);
        }
        for (let i = 0; i < n; i++) {
          const a = nrm[(i + n - 1) % n], c = nrm[i], k = d / Math.max(0.35, 1 + a[0] * c[0] + a[1] * c[1]);
          out[i * 2] -= (a[0] + c[0]) * k;
          out[i * 2 + 1] -= (a[1] + c[1]) * k;
        }
        b.p = out;
        b.h -= Math.min(0.3, d);
        // כלוא כולו בתוך בניין גבוה ממנו: לא מציירים אותו (המרפסות והסוככים היו בולטים דרך הקיר)
        for (const [w] of links.get(b)) {
          let inside = true;
          for (let i = 0; i < n && inside; i++) inside = pip(out[i * 2], out[i * 2 + 1], w.p);
          if (inside) b.skip = true;
        }
      }
    })();
    // הנקודה בתוך בניין? (js/game.js מחלץ מי שנשמר או נדחף פנימה)
    W.inBuilding = function (x, z) {
      let r = null;
      near(x - 0.2, z - 0.2, x + 0.2, z + 0.2, (o) => {
        if (!r && o.t === 3 && !o.b.open && pip(x, z, o.b.p)) r = o.b;
      });
      return r;
    };
    // מתחת לגג השוק: בלי גשם ובלי עלים ברוח
    const openB = B.filter((b) => b.open);
    if (openB.length) W.indoor = (x, z) => openB.some((b) => x > b.minx && x < b.maxx && z > b.minz && z < b.maxz && pip(x, z, b.p));
    for (const b of B) {
      b.edges = edgesOf(b);
      const isHouse = HOUSE_K.has(b.kind) || (b.kind === 'yes' && b.area > 70 && b.area < 260 && b.levels <= 2);
      added2 = b.nw;
      b.gable = isHouse && rnd() < 0.55 && !!canGable(b);
      // חיפוי אבן: נפוץ יותר בבנייני מגורים גבוהים (לפי מספר הבניין, בלי לגעת ב-rnd)
      b.stone = !b.office && ((b.idx * 2654435761) >>> 0) % 100 < (b.levels >= 3 ? 45 : 18);
      if (!b.skip) tileAt(b.cx, b.cz).B.push(b);
    }
    added2 = false;
    if (BL)
      BL.init({
        D, pip, canGable, nearestRoad, isFree, addSeg, isGrass: (x, z) => W.isGrass(x, z),
        // רחוק מנקודות ומקומות של הסיפור
        clear: (x, z, d) => !keepPts().some((p) => Math.hypot(p.x - x, p.z - z) < d),
      });
    if (LM && LM.looks) LM.looks(W.cityId, B, pip, canGable);
    let keepL = null;
    function keepPts() {
      if (keepL) return keepL;
      // גם נקודות מקוננות (דלת, קהל ואזור של כל בניין במשימה)
      const L = [], walk = (o, d) => {
        if (!o || typeof o !== 'object' || d > 4) return;
        if (typeof o.x === 'number' && typeof o.z === 'number') L.push(o);
        for (const k in o) if (k !== 'b' && k !== 'seg' && k !== 'rd') walk(o[k], d + 1);
      };
      walk(W.spots, 0);
      for (const k in W.places) walk(W.places[k], 1);
      if (W.jogPath) for (const p of W.jogPath) L.push({ x: p[0], z: p[1] });
      return (keepL = L);
    }
    const solarGeo = SX ? SX.solarGeo() : G.mergeParts([
      { w: 1.3, h: 0.06, d: 1.0, y: 0.5, z: 0.25, rx: -0.55, c: '#22406a' },
      { g: 'cyl', r: 0.3, h: 1.3, y: 0.95, z: -0.4, rz: Math.PI / 2, c: '#ececec' },
      { w: 0.06, h: 0.7, d: 0.06, x: -0.5, y: 0.35, z: -0.4, c: '#777' },
      { w: 0.06, h: 0.7, d: 0.06, x: 0.5, y: 0.35, z: -0.4, c: '#777' },
    ]);
    const solarMat = vcMat();
    const m4 = new T.Matrix4(), q4 = new T.Quaternion(), s3 = new T.Vector3(1, 1, 1), p3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    // סינון לפי המצלמה: r149 בודק רק את הגאומטריה של מופע בודד (ומכבה את הסינון למופעים),
    // לכן לכל אוסף נשמר כדור שמקיף את כל המופעים שלו (userData.bs), והוא זה שנבדק — גם במעבר הצללים
    if (!T.Frustum.prototype.hitObject0) {
      T.Frustum.prototype.hitObject0 = T.Frustum.prototype.intersectsObject;
      T.Frustum.prototype.intersectsObject = function (o) {
        return o.userData.bs ? this.intersectsSphere(o.userData.bs) : this.hitObject0(o);
      };
    }
    const bsBox = new T.Box3(), bsV = new T.Vector3();
    function cullSphere(im, geo) {
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      let ms = 0;
      bsBox.makeEmpty();
      for (let i = 0; i < im.count; i++) {
        im.getMatrixAt(i, m4);
        bsBox.expandByPoint(bsV.setFromMatrixPosition(m4));
        ms = Math.max(ms, m4.getMaxScaleOnAxis());
      }
      const s = bsBox.getBoundingSphere(new T.Sphere());
      // תוספת קטנה לתנועת העצים ברוח
      s.radius += (geo.boundingSphere.center.length() + geo.boundingSphere.radius) * ms + 0.5;
      im.userData.bs = s;
      im.frustumCulled = true;
    }
    // כדור שמקיף אריח שלם: אריח מאחורי המצלמה (או מחוץ למפת הצל) נפסל בבדיקה אחת במקום לבדוק כל עצם (js/engine.js)
    function cullGroup(g) {
      const s = new T.Sphere(), b = new T.Sphere(), U = g.userData;
      s.makeEmpty();
      U.cull = null;
      for (const o of g.children) {
        if (!o.isMesh || !o.frustumCulled || o.children.length) return;
        if (o.userData.bs) b.copy(o.userData.bs);
        else {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          b.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
        }
        s.union(b);
      }
      U.cull = s;
      U.cullN = g.children.length;
    }
    // אוסף מופעים (עצים, פנסים...) לאריח אחד
    function inst(grp, geo, mat, n, fill, cast) {
      if (!n) return null;
      geo = G.GLSL.shared(geo);
      const im = new T.InstancedMesh(geo, mat, n);
      for (let i = 0; i < n; i++) fill(im, i);
      im.castShadow = !!cast;
      cullSphere(im, geo);
      grp.add(im);
      return im;
    }
    // פרטים קטנים (שיחים, ספסלים, פחים): מוצגים רק עד SMALL_R מהשחקן
    const SMALL_R = 170;
    function small(t, geo, mat, n, fill, cast) {
      const im = inst(t.grp, geo, mat, n, fill, cast);
      if (im) t.small.push(im);
    }
    function meshOf(bf, mat) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(bf.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(bf.n, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(bf.u, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(bf.c, 3));
      g.computeBoundingSphere();
      return new T.Mesh(g, mat);
    }
    // הזזת החלונות וגוון הגג לפי מספר הבניין — זהים באריח המלא ובאופק (r נצרך כדי לא לשנות את שאר האריח)
    function facadeOf(b) {
      if (b.uo === undefined) {
        const h = ((b.idx * 2654435761) >>> 0) / 4294967296;
        b.uo = h * 64;
        b.rg = 0.72 + h * 0.14;
      }
      return b;
    }
    // קירות וגגות של אריח בחומר המשותף (js/buildings.js) — אותה גאומטריה מקרוב ומרחוק, כדי שההחלפה לא תורגש
    function tileShell(t) {
      const w = BL.start(), roof = { p: [], n: [], u: [], c: [] }, gab = { p: [], n: [], u: [], c: [] };
      for (const b of t.B) {
        if (b.land) continue; // js/landmarks.js מצייר אותו
        const S = BL.style(b);
        BL.walls(w, b);
        if (b.gable) gableFor(gab, b);
        else if (S.hip) BL.hipRoof(b, (P, U, N) => { for (let k = 0; k < 3; k++) pushV(gab, P[k][0], P[k][1], P[k][2], N[0], N[1], N[2], U[k][0], U[k][1], aoWhite); });
        else if (!S.ridge) {
          const T3 = BL.trisOf(b), g = BL.roofTint(b);
          tmpC.setRGB(g[0], g[1], g[2]);
          for (const i of T3) pushV(roof, b.p[i * 2], S.H, b.p[i * 2 + 1], 0, 1, 0, b.p[i * 2] / 8, b.p[i * 2 + 1] / 8, tmpC);
        }
      }
      const out = [];
      if (w.p.n) out.push([new T.Mesh(BL.wallGeo(w), BL.material()), true]);
      if (roof.p.length) out.push([meshOf(roof, roofMat), false]);
      if (gab.p.length) out.push([meshOf(gab, gableMat), true]);
      return out;
    }
    // בניינים של אריח: קירות, גגות, רעפים ודודי שמש
    function buildTileBuildings(t, r) {
      if (!BL) return buildTileBuildings0(t, r);
      const solar = [], ao = { p: [], n: [], u: [], c: [] };
      for (const b of t.B) {
        const S = BL.style(b), rb = G.rng(b.idx * 17 + 3);
        if (!b.round) groundAO(ao, b);
        if (b.land) continue;
        // דוד שמש על הגג — סמל של כל עיר בישראל
        if (b.gable || S.hip || S.ridge || S.fam === 'office' || S.fam === 'tower' || S.fam === 'ind' || S.fam === 'shed' || b.area < 50 || b.area > 1200) continue;
        const lg = b.edges.reduce((a, e) => (!a || e.L > a.L ? e : a), null), ry = Math.atan2(lg.nx, lg.nz), ux = (lg.bx - lg.ax) / lg.L, uz = (lg.bz - lg.az) / lg.L;
        // דודים בשורות ישרות, אחד לכל דירה בערך
        const cnt = Math.min(8, Math.max(1, Math.round((b.area * b.levels) / 260))), y = b.h + (S.vols.length && S.vols[0].pent ? 0.35 : 0), o0 = (rb() - 0.5) * 3, side = rb() < 0.5 ? 1.7 : -1.7;
        for (let k = 0; k < cnt; k++) {
          const o = o0 + ((k >> 1) - (cnt >> 2)) * 2.5, q = (k % 2 ? 1 : -1) * 1.4 + side, x = b.cx + ux * o - uz * q, z = b.cz + uz * o + ux * q;
          if (S.rb && Math.hypot(x - S.rb[0], z - S.rb[1]) < S.rb[2] + 0.9) continue;
          const pl = S.vols.length && S.vols[0].pent ? S.vols[0].p : b.p;
          if (pip(x + ux * 1.1 + uz, z + uz * 1.1 - ux, pl) && pip(x - ux * 1.1 - uz, z - uz * 1.1 + ux, pl)) solar.push([x, y, z, ry]);
        }
      }
      for (const [m, cast] of tileShell(t)) {
        m.castShadow = cast;
        m.layers.mask = 5; // מטיל צל גם במפה הרחוקה (js/sky.js)
        m.receiveShadow = true;
        m.userData = { wall: m.material, roof: m.material, mats: [], fade: 1, tr: false, hit: false, own: true };
        t.grp.add(m);
        t.bmeshes.push(m);
      }
      if (ao.p.length) {
        const m = meshOf(ao, aoMat);
        m.renderOrder = 1;
        m.userData.own = true;
        t.grp.add(m);
      }
      inst(t.grp, solarGeo, solarMat, solar.length, (im, i) => {
        const [x, y, z, ry] = solar[i];
        q4.setFromAxisAngle(UP, ry);
        p3.set(x, y, z);
        s3.set(1, 1, 1);
        m4.compose(p3, q4, s3);
        im.setMatrixAt(i, m4);
      }, true);
    }
    // בלי js/buildings.js: החזיתות הישנות
    function buildTileBuildings0(t, r) {
      const bufs = { res: { p: [], n: [], u: [], c: [] }, sto: { p: [], n: [], u: [], c: [] }, off: { p: [], n: [], u: [], c: [] }, roof: { p: [], n: [], u: [], c: [] }, gab: { p: [], n: [], u: [], c: [] } };
      const solar = [], ao = { p: [], n: [], u: [], c: [] };
      for (const b of t.B) {
        groundAO(ao, b);
        wallsFor(b.office ? bufs.off : b.stone ? bufs.sto : bufs.res, b, 0, b.h, facadeOf(b, r()).uo);
        if (b.gable) gableFor(bufs.gab, b);
        else {
          r();
          const g = facadeOf(b).rg;
          roofFor(bufs.roof, b, b.h, new T.Color(g, g * 0.98, g * 0.95));
          if (b.area >= 30 && !b.noParapet) parapetFor(bufs.roof, b, b.h, 0.7);
          // דוד שמש על הגג — סמל של כל עיר בישראל
          if (!b.office && b.area > 50 && b.area < 1200 && b.kind !== 'garage' && b.kind !== 'roof') {
            const cnt = b.area < 250 ? 1 : b.area < 600 ? 2 : 3;
            for (let k = 0; k < cnt; k++) {
              const x = b.cx + (r() - 0.5) * Math.min(6, b.maxx - b.minx - 2), z = b.cz + (r() - 0.5) * Math.min(6, b.maxz - b.minz - 2);
              if (pip(x, z, b.p)) solar.push([x, b.h, z, ((r() * 4) | 0) * (Math.PI / 2)]);
            }
          }
        }
      }
      for (const [key, mat, cast] of [['res', wallRes, true], ['sto', wallStone, true], ['off', wallOff, true], ['roof', roofMat, false], ['gab', gableMat, true]]) {
        const bf = bufs[key];
        if (!bf.p.length) continue;
        const m = meshOf(bf, mat);
        m.castShadow = cast;
        m.layers.mask = 5; // מטיל צל גם במפה הרחוקה (js/sky.js)
        m.receiveShadow = true;
        m.userData = { wall: mat, roof: mat, mats: [], fade: 1, tr: false, hit: false, own: true };
        t.grp.add(m);
        t.bmeshes.push(m);
      }
      if (ao.p.length) {
        const m = meshOf(ao, aoMat);
        m.renderOrder = 1;
        m.userData.own = true;
        t.grp.add(m);
      }
      inst(t.grp, solarGeo, solarMat, solar.length, (im, i) => {
        const [x, y, z, ry] = solar[i];
        q4.setFromAxisAngle(UP, ry);
        p3.set(x, y, z);
        s3.set(1, 1, 1);
        m4.compose(p3, q4, s3);
        im.setMatrixAt(i, m4);
      }, true);
    }

    // ================= עזרים לבניית מקומות בסיפור =================
    function put(obj, x, y, z, parent) {
      obj.position.set(x, y, z);
      (parent || scene).add(obj);
      return obj;
    }
    function boxMesh(w, h, d, mat, x, y, z, parent) {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
      m.castShadow = m.receiveShadow = true;
      return put(m, x, y, z, parent);
    }
    W.boxMesh = boxMesh;
    function sign(text, w, h, x, y, z, o, parent) {
      o = o || {};
      const tex = G.textTex(text, o);
      const mat = new T.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: o.lit ? 0.3 : 0.08 });
      if (o.lit) W.litSigns.push(mat);
      return put(new T.Mesh(new T.PlaneGeometry(w, h), mat), x, y, z, parent);
    }
    const bulbGeo = new T.BoxGeometry(0.2, 0.24, 0.2);
    const bulbMats = [0xffd23f, 0xff8c42, 0x6ec6ff, 0xffffff, 0xff5e7e].map((c) => new T.MeshBasicMaterial({ color: c }));
    const wireMat = new T.LineBasicMaterial({ color: 0x222222 });
    function makeLights(a, b, n, parent, sag) {
      sag = sag === undefined ? 0.25 : sag;
      const grp = new T.Group();
      (parent || scene).add(grp);
      const pts = [];
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1);
        const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, z = a[2] + (b[2] - a[2]) * t;
        pts.push(new T.Vector3(x, y, z));
        const bulb = new T.Mesh(bulbGeo, bulbMats[k % bulbMats.length]);
        bulb.position.set(x, y - 0.13, z);
        grp.add(bulb);
      }
      grp.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), wireMat));
      return grp;
    }
    W.makeLights = makeLights;
    // מסגרת מקומית: מוצא, וזווית שבה +z המקומי פונה החוצה (לרחוב)
    const F = (fr, lx, lz) => [fr.x + lx * Math.cos(fr.ang) + lz * Math.sin(fr.ang), fr.z - lx * Math.sin(fr.ang) + lz * Math.cos(fr.ang)];
    const spot = (fr, lx, lz, face) => {
      const [x, z] = F(fr, lx, lz);
      return { x, z, rot: fr.ang + (face || 0) };
    };
    const grp = (fr) => {
      const g = new T.Group();
      g.position.set(fr.x, 0, fr.z);
      g.rotation.y = fr.ang;
      scene.add(g);
      return g;
    };
    const circLocal = (fr, lx, lz, r) => {
      const [x, z] = F(fr, lx, lz);
      W.addCircle(x, z, r);
    };
    function buildingNear(x, z, pred) {
      let best = null, bd = 1e9;
      for (const b of B) {
        if (b.used || (pred && !pred(b))) continue;
        const d = Math.hypot(b.cx - x, b.cz - z);
        if (d < bd) {
          bd = d;
          best = b;
        }
      }
      return best;
    }
    // חזית הבניין: הצלע הארוכה מספיק שהכי קרובה לכביש ופונה אליו
    function frontOf(b) {
      let best = null, bs = 1e9;
      for (const e of b.edges) {
        if (e.L < 3) continue;
        const r = nearestRoad(e.mx, e.mz, 120, (o) => o.rd.t !== 'service');
        if (!r) continue;
        const toR = Math.hypot(r.x - e.mx, r.z - e.mz) || 1;
        const dot = (e.nx * (r.x - e.mx) + e.nz * (r.z - e.mz)) / toR;
        const sc = r.d - dot * 8 - Math.min(e.L, 12) * 0.3;
        if (sc < bs) {
          bs = sc;
          best = { x: e.mx, z: e.mz, ang: Math.atan2(e.nx, e.nz), w: e.L, b, road: r };
        }
      }
      b.used = true;
      if (!best) {
        const r = nearestRoad(b.cx, b.cz, 400) || { x: b.cx + 10, z: b.cz, dx: 1, dz: 0, d: 10 };
        best = { x: b.cx, z: b.cz, ang: Math.atan2(r.x - b.cx, r.z - b.cz), w: 6, b, road: r };
      }
      return best;
    }
    const roadSpot = (r, r0) => ({ x: r.x, z: r.z, r: r0 || 7, h: Math.atan2(r.dx, r.dz) });
    const pois = D.pois || [];
    const poi = (re) => pois.find((p) => p.n && re.test(p.n));
    const findB = (re) => B.find((b) => b.name && re.test(b.name));
    const areaBy = (re) => areaPolys.find((a) => a.n && re.test(a.n));
    function centroidOf(p) {
      let x = 0, z = 0;
      for (let i = 0; i < p.length; i += 2) {
        x += p[i];
        z += p[i + 1];
      }
      return [x / (p.length / 2), z / (p.length / 2)];
    }
    const SP = W.spots;
    const placeName = (he, en, x, z, r) => W.places.push({ he, en, x, z, r });

    // ================= פתח תקווה (פרק 2) =================
    function storyPT() {
      // בית חב״ד האמיתי של פתח תקווה (נקודה במפה) — הבניין הקרוב אליו
      const chP = poi(/בית חב"ד|בית חב״ד/) || { x: -665, z: -86 };
      const chB = buildingNear(chP.x, chP.z, (b) => b.area > 60 && b.area < 2500);
      const CH = frontOf(chB);
      W.chabadFrame = CH;
      const chG = grp(CH);
      put(new T.Mesh(new T.PlaneGeometry(1.7, 2.5), lam(0xffd23f)), 0, 1.25, 0.04, chG);
      put(new T.Mesh(new T.PlaneGeometry(1.3, 2.2), lam(0x6b3e1f)), 0, 1.1, 0.05, chG);
      boxMesh(2.2, 0.15, 0.6, lam(0x9a9a9a), 0, 0.075, 0.32, chG);
      sign('בית חב״ד פתח תקווה', 4.2, 0.75, 0, 2.95, 0.06, { w: 144, h: 26, size: 15, bg: '#1b3a8a', fg: '#ffffff', border: '#ffd23f', lit: true }, chG);
      const fw = Math.min(CH.w / 2 - 0.4, 5);
      makeLights([-fw, 3.6, 0.2], [fw, 3.6, 0.2], 12, chG);
      W.places.chabadDoor = spot(CH, 0, 0.7);
      SP.moshe = spot(CH, -1.3, 1.4);
      SP.playerStart = spot(CH, 0.3, 2.3);
      SP.crate = spot(CH, -2.9, 2.6);
      SP.kitchen = spot(CH, 2.4, 0.9);
      SP.vanStart = roadSpot(CH.road);
      {
        const r = CH.road, w = r.seg.w;
        let nx = -r.dz, nz = r.dx;
        if (nx * (CH.x - r.x) + nz * (CH.z - r.z) < 0) {
          nx = -nx;
          nz = -nz;
        }
        const side = (along, off) => ({ x: r.x + r.dx * along + nx * off, z: r.z + r.dz * along + nz * off, h: Math.atan2(r.dx, r.dz) });
        SP.rides = [
          Object.assign({ type: 'scooter', id: 'scooter1' }, side(5, w / 2 + 1.3)),
          Object.assign({ type: 'bike', id: 'bike1' }, side(6.3, w / 2 + 1.3)),
          Object.assign({ type: 'car', id: 'car1' }, side(-8, Math.min(w / 4, 1.6))),
        ];
      }
      placeName('בית חב״ד פתח תקווה', 'Chabad Petah Tikva', CH.x, CH.z, 10);
      W.setChabadLevel = function () {};
      W.dormTable = null;

      // ---------- שוק פתח תקווה: דוכנים ----------
      {
        const mb = findB(/שוק פתח תקווה/) || buildingNear(-658, -652);
        const MK = frontOf(mb);
        const mG = grp(MK);
        if (!mb.open) sign('שוק פתח תקווה', 5.2, 0.9, 0, 3.4, 0.06, { w: 144, h: 26, size: 16, bg: '#b5451b', fg: '#ffffff', border: '#ffd23f', lit: true }, mG);
        const AW = [0xd62828, 0x2e9d5f, 0xf39c12, 0x1b6fd8];
        const GOODS = [[0xe74c3c, 0xf1c40f], [0x27ae60, 0x8bc34a], [0xff9800, 0xffeb3b], [0x9c27b0, 0xe91e63]];
        SP.stalls = [];
        for (let k = 0; k < 4; k++) {
          const lx = (k - 1.5) * 3.4, lz = 2.4;
          boxMesh(2.6, 0.9, 1.0, lam(0x9c6b3c), lx, 0.45, lz, mG);
          boxMesh(2.4, 0.18, 0.8, lam(GOODS[k][0]), lx - 0.6, 0.98, lz, mG);
          boxMesh(1.0, 0.18, 0.8, lam(GOODS[k][1]), lx + 0.8, 0.98, lz, mG);
          const aw = boxMesh(2.9, 0.08, 1.6, lam(AW[k]), lx, 2.5, lz - 0.1, mG);
          aw.rotation.x = 0.18;
          for (const sx of [-1.35, 1.35]) boxMesh(0.07, 2.5, 0.07, lam(0x666666), lx + sx, 1.25, lz + 0.55, mG);
          circLocal(MK, lx, lz, 1.1);
          SP.stalls.push(spot(MK, lx, lz + 1.4, Math.PI));
        }
        W.placeLights.market = makeLights([-6.5, 2.9, 3.2], [6.5, 2.9, 3.2], 16, mG);
        SP.zoneMarket = roadSpot(MK.road, 8);
        placeName('שוק פתח תקווה', 'Petah Tikva Market', MK.x, MK.z, 22);
      }

      // ---------- בית הכנסת הגדול ----------
      {
        const gb = findB(/^בית הכנסת הגדול$/) || buildingNear(-418, -439);
        const GS = frontOf(gb);
        const gG = grp(GS);
        sign('בית הכנסת הגדול', 4, 0.75, 0, Math.min(gb.h - 0.6, 4.4), 0.06, { w: 128, h: 24, size: 15, bg: '#e9e4d8', fg: '#1b3a8a', border: '#1b3a8a' }, gG);
        const gw = Math.min(GS.w / 2 - 0.4, 6);
        W.greatLights = makeLights([-gw, 3.6, 0.2], [gw, 3.6, 0.2], 14, gG);
        W.greatLights.visible = false;
        SP.greatDoor = spot(GS, 0, 0.8);
        SP.zoneGreat = roadSpot(GS.road, 8);
        SP.greatFrame = GS;
        placeName('בית הכנסת הגדול', 'Great Synagogue', GS.x, GS.z, 14);
      }

      // ---------- מרכז שניידר לרפואת ילדים ----------
      {
        const hb = findB(/שניידר/) || buildingNear(-2069, -188);
        // הכניסה הראשית היא בבניין האבן; בלעדיו — החזית של בניין הזכוכית, עם שלט וגגון פשוטים
        const st = B.find((b) => b.land === 'schS'), old = frontOf(hb);
        let HS = old, dz = 1.4;
        if (st) {
          const e = st.edges.reduce((a, q) => (q.nx > 0.7 && (!a || q.L > a.L) ? q : a), null);
          HS = { x: e.mx, z: e.mz, ang: Math.atan2(e.nx, e.nz), w: e.L, b: st, road: nearestRoad(e.mx + e.nx * 12, e.mz + e.nz * 12, 60) || old.road };
          st.used = true;
          dz = 2.6;
        }
        const hG = grp(HS);
        if (!st) sign('מרכז שניידר', 4, 0.8, 0, 3.6, 0.06, { w: 128, h: 26, size: 16, bg: '#ffffff', fg: '#1b6fd8', border: '#1b6fd8', lit: true }, hG);
        if (!st) boxMesh(4.2, 0.12, 2.2, lam(0xdfe8f0), 0, 2.8, 1.1, hG);
        if (!st) for (const sx of [-2, 2]) boxMesh(0.12, 2.8, 0.12, lam(0xbfc8d0), sx, 1.4, 2.1, hG);
        W.placeLights.hosp = makeLights(st ? [-4.6, 3.9, 1.25] : [-2, 2.7, 2.1], st ? [4.6, 3.9, 1.25] : [2, 2.7, 2.1], 9, hG);
        W.placeLights.hosp.visible = false;
        SP.hospDoor = spot(HS, 0, dz);
        SP.zoneHosp = roadSpot(HS.road, 9);
        placeName('מרכז שניידר לרפואת ילדים', 'Schneider Children\'s Medical Center', HS.x, HS.z, 30);
      }

      // ---------- כיכר המתנדבים (ליד בית הכנסת הגדול) ----------
      {
        const pa = areaBy(/כיכר המתנדבים/);
        if (pa) {
          const [cx, cz] = centroidOf(pa.p);
          placeName('כיכר המתנדבים', 'HaMitnadvim Square', cx, cz, 25);
        }
      }
      // קטנועים ואופניים ליד המקומות
      for (const [k, p] of [['scooter', SP.zoneMarket], ['bike', SP.zoneGreat], ['scooter', SP.zoneHosp], ['bike', SP.zoneMarket]]) {
        if (!p) continue;
        const r = nearestRoad(p.x, p.z, 80);
        if (!r) continue;
        const nx = -r.dz, nz = r.dx;
        for (const s of [1, -1]) {
          const x = r.x + nx * s * (r.seg.w / 2 + 1.3) + r.dx * 4, z = r.z + nz * s * (r.seg.w / 2 + 1.3) + r.dz * 4;
          if (isFree(x, z, 0.8)) {
            SP.rides.push({ type: k, id: k + SP.rides.length, x, z, h: Math.atan2(r.dx, r.dz) });
            break;
          }
        }
      }
      return chB;
    }

    // ================= ראש העין (פרק 3) =================
    // בית חב״ד במרכז הוותיק, ליד שכונת הרמב״ם — אפשר ללכת ממנו ברגל לבתי הכנסת ולפארק לב העיר
    function storyRH() {
      const chB = buildingNear(-1420, -330, (b) => b.area > 90 && b.area < 600 && b.levels <= 3 && !b.name);
      const CH = frontOf(chB);
      W.chabadFrame = CH;
      const chG = grp(CH);
      put(new T.Mesh(new T.PlaneGeometry(1.7, 2.5), lam(0xffd23f)), 0, 1.25, 0.04, chG);
      put(new T.Mesh(new T.PlaneGeometry(1.3, 2.2), lam(0x6b3e1f)), 0, 1.1, 0.05, chG);
      boxMesh(2.2, 0.15, 0.6, lam(0x9a9a9a), 0, 0.075, 0.32, chG);
      sign('בית חב״ד ראש העין', 4.2, 0.75, 0, 2.95, 0.06, { w: 144, h: 26, size: 15, bg: '#1b3a8a', fg: '#ffffff', border: '#ffd23f', lit: true }, chG);
      const fw = Math.min(CH.w / 2 - 0.4, 5);
      makeLights([-fw, 3.6, 0.2], [fw, 3.6, 0.2], 12, chG);
      W.places.chabadDoor = spot(CH, 0, 0.7);
      SP.moshe = spot(CH, -1.3, 1.4);
      SP.playerStart = spot(CH, 0.3, 2.3);
      SP.crate = spot(CH, -2.9, 2.6);
      SP.kitchen = spot(CH, 2.4, 0.9);
      SP.vanStart = roadSpot(CH.road);
      SP.chabadFront = spot(CH, 0, 5);
      {
        const r = CH.road, w = r.seg.w;
        let nx = -r.dz, nz = r.dx;
        if (nx * (CH.x - r.x) + nz * (CH.z - r.z) < 0) {
          nx = -nx;
          nz = -nz;
        }
        const side = (along, off) => ({ x: r.x + r.dx * along + nx * off, z: r.z + r.dz * along + nz * off, h: Math.atan2(r.dx, r.dz) });
        SP.rides = [
          Object.assign({ type: 'scooter', id: 'scooter1' }, side(5, w / 2 + 1.3)),
          Object.assign({ type: 'bike', id: 'bike1' }, side(6.3, w / 2 + 1.3)),
          Object.assign({ type: 'car', id: 'car1' }, side(-8, Math.min(w / 4, 1.6))),
        ];
      }
      placeName('בית חב״ד ראש העין', 'Chabad Rosh HaAyin', CH.x, CH.z, 10);
      W.setChabadLevel = function () {};
      W.dormTable = null;

      // ---------- בית הכנסת ״שם ועבר״ בשכונת הרמב״ם — סבא סעדיה ומנחה ----------
      {
        const p = poi(/שם ועבר/) || { x: -1647, z: -644 };
        const SB = frontOf(buildingNear(p.x, p.z, (b) => b.area > 40));
        const sG = grp(SB);
        sign('בית כנסת שם ועבר', 4, 0.75, 0, 3.2, 0.06, { w: 128, h: 24, size: 15, bg: '#e9e4d8', fg: '#1b3a8a', border: '#1b3a8a' }, sG);
        W.placeLights.shemVaever = makeLights([-2.4, 3.6, 0.2], [2.4, 3.6, 0.2], 10, sG);
        W.placeLights.shemVaever.visible = false;
        SP.saadiaShul = SB;
        SP.saadiaDoor = spot(SB, 0, 1.0);
        SP.saadia = spot(SB, -1.8, 1.6);
        SP.zoneSaadia = roadSpot(SB.road, 9);
        placeName('בית כנסת שם ועבר', 'Shem VaEver Synagogue', SB.x, SB.z, 12);
      }
      // ---------- בית הכנסת ״אמת ושלום״ — עשרת הדברות בשבועות ----------
      {
        const p = poi(/אמת ושלום/) || { x: -1557, z: -629 };
        const EB = frontOf(buildingNear(p.x, p.z, (b) => b.area > 40));
        const eG = grp(EB);
        sign('בית כנסת אמת ושלום', 4, 0.75, 0, 3.2, 0.06, { w: 128, h: 24, size: 15, bg: '#e9e4d8', fg: '#1b3a8a', border: '#1b3a8a' }, eG);
        W.placeLights.emetShul = makeLights([-2.4, 3.6, 0.2], [2.4, 3.6, 0.2], 10, eG);
        W.placeLights.emetShul.visible = false;
        SP.emetShul = EB;
        SP.emetDoor = spot(EB, 0, 1.0);
        placeName('בית כנסת אמת ושלום', 'Emet VeShalom Synagogue', EB.x, EB.z, 12);
      }
      // ---------- שכונת הרמב״ם: מורי יחיא, הסופר הוותיק ----------
      {
        const RB = frontOf(buildingNear(-1600, -560, (b) => b.area > 50 && b.area < 400 && !b.name));
        const yG = grp(RB);
        sign('מורי יחיא · סת״ם', 3, 0.6, 0, 2.6, 0.06, { w: 112, h: 22, size: 14, bg: '#f7ecc8', fg: '#5a3a12', border: '#8b5a2b' }, yG);
        boxMesh(1.2, 0.75, 0.7, lam(0x8b5a2b), 1.3, 0.38, 1.0, yG);
        SP.yahya = spot(RB, -0.6, 1.4);
        SP.zoneYahya = roadSpot(RB.road, 8);
        placeName('שכונת הרמב״ם', 'Rambam Quarter', RB.x, RB.z, 40);
      }
      // ---------- פארק לב העיר: מדורת ל״ג בעומר ----------
      {
        const pa = areaBy(/לב העיר/);
        const [cx, cz] = pa ? centroidOf(pa.p) : [-1088, -376];
        let bx = cx, bz = cz;
        for (let k = 0; k < 20 && !isFree(bx, bz, 3); k++) bx += 2;
        SP.bonfire = { x: bx, z: bz };
        placeName('פארק לב העיר', 'Lev HaIr Park', cx, cz, 30);
      }
      // ---------- מקומות נוספים בעיר ----------
      // [שם במפה, עברית, אנגלית, מיקום משוער] — כשיש כמה התאמות (למשל שני ״שוק ראש העין״) לוקחים את הקרובה למיקום המשוער
      const named = [
        [/^שוק ראש העין$/, 'שוק ראש העין', 'Rosh HaAyin Market', -1377, -16],
        [/היכל התרבות/, 'היכל התרבות', 'Culture Hall', -1109, -306],
        [/סקייטפארק/, 'סקייטפארק', 'Skatepark', 1047, 239],
        [/מרכז קהילתי אביב/, 'מרכז קהילתי אביב', 'Aviv Community Center', -725, -207],
        [/G\. Afek Mall/, 'קניון G אפק', 'G Afek Mall', 1413, 127],
        [/אגם ראש העין/, 'אגם ראש העין', 'Rosh HaAyin Lake', 563, -681],
        [/מגדל אפק/, 'מגדל אפק', 'Migdal Afek', -121, 1514],
        [/עיריית ראש העין/, 'עיריית ראש העין', 'City Hall', -195, 136],
      ];
      const xzOf = (p) => (p.p ? centroidOf(p.p) : p.cx !== undefined ? [p.cx, p.cz] : [p.x, p.z]);
      SP.rhPlaces = {};
      for (const [re, he, en, hx, hz] of named) {
        let best = null, bd = 1e9;
        for (const p of [...pois, ...B, ...areaPolys]) {
          const n = p.n || p.name;
          if (!n || !re.test(n)) continue;
          const [x, z] = xzOf(p);
          const d = Math.hypot(x - hx, z - hz);
          if (d < bd) {
            bd = d;
            best = [x, z];
          }
        }
        if (!best) continue;
        SP.rhPlaces[he] = { x: best[0], z: best[1] };
        placeName(he, en, best[0], best[1], 20);
      }
      // נקודה על המדרכה ליד מקום (בצד של המקום, לא על הכביש)
      const curbSpot = (x, z, anyRoad) => {
        const r = nearestRoad(x, z, 160, anyRoad ? null : (o) => o.rd.t !== 'service');
        if (!r) return null;
        let nx = -r.dz, nz = r.dx;
        if (nx * (x - r.x) + nz * (z - r.z) < 0) {
          nx = -nx;
          nz = -nz;
        }
        let off = r.seg.w / 2 + 2.2, sx = r.x + nx * off, sz = r.z + nz * off;
        for (let k = 0; k < 6 && !isFree(sx, sz, 1.2); k++) {
          off += 0.8;
          sx = r.x + nx * off;
          sz = r.z + nz * off;
        }
        return { x: sx, z: sz, rot: Math.atan2(-nx, -nz), road: roadSpot(r, 9) };
      };
      const streetOf = (F) => (F.road && F.road.seg && F.road.seg.rd.name) || null;
      // ---------- ״מזוזה לכל דירה״: ארבעה בניינים חדשים, במרחקים שונים מהרמב״ם ----------
      SP.mezBldgs = [];
      for (const [x, z] of [[-1000, -560], [-300, 700], [390, 1170], [1220, 100]]) {
        const b = buildingNear(x, z, (b) => b.area > 250 && b.area < 3000);
        if (!b) continue;
        const F = frontOf(b);
        SP.mezBldgs.push({ door: spot(F, 0, 1.1), crowd: spot(F, 0, 4), zone: roadSpot(F.road, 9), street: streetOf(F), x: F.x, z: F.z });
      }
      // ---------- ״סבא סעדיה מספר״: שלוש נקודות איסוף ----------
      SP.saadiaPickups = [];
      for (const [he, fx, fz] of [['מרכז קהילתי אביב', -725, -207], ['שוק ראש העין', -1377, -16], ['סקייטפארק', 1047, 239]]) {
        const p = SP.rhPlaces[he] || { x: fx, z: fz };
        const c = curbSpot(p.x, p.z);
        if (c) SP.saadiaPickups.push(Object.assign(c, { name: he }));
      }
      // ---------- שבועות: ארבע משפחות בבתים קרובים לבית הכנסת ״אמת ושלום״ ----------
      SP.shavuotHomes = [];
      {
        const e = SP.emetDoor;
        for (const [dx, dz] of [[150, -90], [-130, 120], [120, 160], [-170, -110]]) {
          const b = buildingNear(e.x + dx, e.z + dz, (b) => b.area > 60 && b.area < 600 && !b.name);
          if (!b) continue;
          const F = frontOf(b);
          SP.shavuotHomes.push(spot(F, 0, 2.2));
        }
      }
      // ---------- מגדל אפק: הספסל של ״השומר״ ----------
      {
        const p = SP.rhPlaces['מגדל אפק'] || { x: -121, z: 1514 };
        // הדרך הקרובה ביותר לחורבות (גם דרך שירות) — שהטנק יוכל להגיע
        SP.afek = curbSpot(p.x, p.z, true);
        SP.afekRuin = { x: p.x, z: p.z };
      }
      for (const [k, p] of [['scooter', SP.zoneSaadia], ['bike', SP.zoneYahya]]) {
        if (!p) continue;
        const r = nearestRoad(p.x, p.z, 80);
        if (!r) continue;
        const nx = -r.dz, nz = r.dx;
        for (const s of [1, -1]) {
          const x = r.x + nx * s * (r.seg.w / 2 + 1.3) + r.dx * 4, z = r.z + nz * s * (r.seg.w / 2 + 1.3) + r.dz * 4;
          if (isFree(x, z, 0.8)) {
            SP.rides.push({ type: k, id: k + SP.rides.length, x, z, h: Math.atan2(r.dx, r.dz) });
            break;
          }
        }
      }
      return chB;
    }

    // מקומות הסיפור: לכל עיר משלה (הוד השרון — פרק 1, פתח תקווה — פרק 2, ראש העין — פרק 3)
    function storyHod() {
      // ================= בית חב״ד =================
      const chB = buildingNear(285, -175, (b) => b.area > 90 && b.area < 450 && b.levels <= 3 && !b.name && !b.gable);
      const CH = frontOf(chB);
      W.chabadFrame = CH;
      const chG = grp(CH);
      put(new T.Mesh(new T.PlaneGeometry(1.7, 2.5), lam(0xffd23f)), 0, 1.25, 0.04, chG);
      put(new T.Mesh(new T.PlaneGeometry(1.3, 2.2), lam(0x6b3e1f)), 0, 1.1, 0.05, chG);
      boxMesh(2.2, 0.15, 0.6, lam(0x9a9a9a), 0, 0.075, 0.32, chG);
      sign('בית חב״ד', 2.8, 0.7, 0, 2.95, 0.06, { w: 96, h: 24, size: 16, bg: '#1b3a8a', fg: '#ffffff', border: '#ffd23f', lit: true }, chG);
      W.places.chabadDoor = spot(CH, 0, 0.7);
      SP.moshe = spot(CH, -1.3, 1.4);
      SP.playerStart = spot(CH, 0.3, 2.3);
      SP.crate = spot(CH, -2.9, 2.6);
      SP.kitchen = spot(CH, 2.4, 0.9);
      SP.zalmanAfter = spot(CH, -2.5, 1.0);
      SP.vanStart = roadSpot(CH.road);
      // כלי רכב נוספים ליד בית חב״ד: קטנוע ואופניים על המדרכה, מכונית על הכביש
      {
        const r = CH.road, w = r.seg.w;
        let nx = -r.dz, nz = r.dx;
        if (nx * (CH.x - r.x) + nz * (CH.z - r.z) < 0) {
          nx = -nx;
          nz = -nz;
        }
        const side = (along, off) => ({ x: r.x + r.dx * along + nx * off, z: r.z + r.dz * along + nz * off, h: Math.atan2(r.dx, r.dz) });
        SP.rides = [
          Object.assign({ type: 'scooter', id: 'scooter1' }, side(5, w / 2 + 1.3)),
          Object.assign({ type: 'bike', id: 'bike1' }, side(6.3, w / 2 + 1.3)),
          Object.assign({ type: 'car', id: 'car1' }, side(-8, Math.min(w / 4, 1.6))),
        ];
      }
      placeName('בית חב״ד', 'Chabad House', CH.x, CH.z, 9);
      const L2 = new T.Group(), L2roof = new T.Group(), L3 = new T.Group();
      L2.visible = L2roof.visible = L3.visible = false;
      chG.add(L2, L2roof, L3);
      const chH = chB.h;
      sign('בית חב״ד', 6, 1.5, 0, chH + 1.0, -0.5, { w: 128, h: 32, size: 22, bg: '#1b3a8a', fg: '#ffd23f', border: '#ffd23f', lit: true }, L2roof);
      sign('מטבח שבת', 2.2, 0.55, 2.4, 2.1, 0.06, { w: 96, h: 24, size: 15, bg: '#ffd23f', fg: '#1b3a8a', border: '#1b3a8a', lit: true }, L2);
      boxMesh(2.4, 0.08, 0.9, lam(0xffffff), 2.0, 0.82, 2.4, L2);
      for (const [lx, lz] of [[1.0, 2.1], [3.0, 2.1], [1.0, 2.7], [3.0, 2.7]]) boxMesh(0.08, 0.8, 0.08, lam(0x6b3e1f), lx, 0.4, lz, L2);
      boxMesh(0.6, 0.25, 0.3, lam(0xc98a3a), 1.5, 0.98, 2.4, L2);
      boxMesh(0.14, 0.4, 0.14, lam(0x7b1e3a), 2.6, 1.06, 2.4, L2);
      const fw = Math.min(CH.w / 2 - 0.4, 5);
      makeLights([-fw, 3.6, 0.2], [fw, 3.6, 0.2], 12, L2);
      for (const fx of [-fw + 0.5, fw - 0.5]) {
        boxMesh(0.08, 2.2, 0.08, lam(0xdddddd), fx, chH + 1.1, -1.5, L2roof);
        boxMesh(0.04, 0.7, 1.1, lam(0xffd23f), fx, chH + 1.85, -0.95, L2roof);
      }
      // דרגה 3: קומה נוספת על אותו קונטור
      {
        const buf = { p: [], n: [], u: [], c: [] }, rb = { p: [], n: [], u: [], c: [] };
        if (!BL) wallsFor(buf, chB, chH, chH + 3.2, 0);
        roofFor(rb, chB, chH + 3.2, new T.Color(0.8, 0.78, 0.75));
        for (const [bf, mat] of [[buf, wallRes], [rb, roofMat]]) {
          if (!bf.p.length) continue;
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(bf.p, 3));
          g.setAttribute('normal', new T.Float32BufferAttribute(bf.n, 3));
          g.setAttribute('uv', new T.Float32BufferAttribute(bf.u, 2));
          g.setAttribute('color', new T.Float32BufferAttribute(bf.c, 3));
          const m = new T.Mesh(g, mat);
          m.castShadow = m.receiveShadow = true;
          m.position.set(-CH.x, 0, -CH.z);
          const holder = new T.Group();
          holder.rotation.y = -CH.ang;
          holder.add(m);
          L3.add(holder);
        }
        if (BL) {
          // הקומה הנוספת בחומר המשותף, באותו סגנון כמו הקומות שמתחתיה
          const w = BL.WB(), c3 = [chB.tint.r, chB.tint.g, chB.tint.b];
          for (const e of chB.edges) {
            const [x0, z0, x1, z1] = BL.ends(e), n = Math.max(1, Math.round(e.L / 3.6)), q = chH / 3.2;
            BL.wq(w, [[x0, chH, z0], [x1, chH, z1], [x1, chH + 3.2, z1], [x0, chH + 3.2, z0]], [e.nx, 0, e.nz], c3, c3, [[0, q], [n, q], [n, q + 1], [0, q + 1]], [e.L / n, e.L < 1.3 ? BL.R.BLANK * 273 : 0, 0, 60.4], [BL.bitsOf(0, 0, 1), 7, 0, 0]);
          }
          const m = new T.Mesh(BL.wallGeo(w), BL.material()), holder = new T.Group();
          m.castShadow = m.receiveShadow = true;
          m.position.set(-CH.x, 0, -CH.z);
          holder.rotation.y = -CH.ang;
          holder.add(m);
          L3.add(holder);
        }
        sign('מרכז קהילתי חב״ד', 7.5, 1.4, 0, chH + 4.3, -0.5, { w: 160, h: 30, size: 19, bg: '#1b3a8a', fg: '#ffd23f', border: '#ffd23f', lit: true }, L3);
        makeLights([-fw, 6.8, 0.2], [fw, 6.8, 0.2], 12, L3);
      }
      // דרגה 4: חזית בהשראת 770 — לבנים אדומות, פסים לבנים, חלונות קשתיים ושלושה גמלונים מדורגים
      const L4 = new T.Group();
      L4.visible = false;
      chG.add(L4);
      {
        const fw4 = Math.max(9, Math.min(CH.w + 1.5, 15)), fh = chH + 3.2 + 1.2;
        const brick = G.canvasTex(32, 32, (g) => {
          g.fillStyle = '#8e3b2c';
          g.fillRect(0, 0, 32, 32);
          for (let y = 0; y < 32; y += 4)
            for (let x = 0; x < 32; x += 8) {
              const ox = (y / 4) % 2 ? 4 : 0;
              g.fillStyle = ['#9a4232', '#86372a', '#a1493a', '#8e3b2c'][((x + y) / 4) % 4];
              g.fillRect(x + ox, y, 7, 3);
            }
          g.fillStyle = '#c9b8a6';
          for (let y = 3; y < 32; y += 4) g.fillRect(0, y, 32, 1);
        }, true);
        brick.repeat.set(fw4 / 2.5, fh / 2.5);
        const brickMat = lam(0xffffff, { map: brick });
        const white = lam(0xf2ede4), dark = lam(0x1d2733);
        boxMesh(fw4, fh, 0.5, brickMat, 0, fh / 2, 0.28, L4);
        // פסים לבנים בין הקומות וכרכוב
        for (const y of [3.4, 6.6, fh - 0.15]) boxMesh(fw4 + 0.3, 0.3, 0.7, white, 0, y, 0.32, L4);
        // שלושה גמלונים מדורגים (האמצעי גבוה יותר)
        const gable = (cx, w, h) => {
          const steps = 4;
          for (let k = 0; k < steps; k++) {
            const sw = w * (1 - k / steps), sh = h / steps;
            boxMesh(sw, sh, 0.5, brickMat, cx, fh + sh * (k + 0.5), 0.28, L4);
            boxMesh(sw + 0.2, 0.18, 0.62, white, cx, fh + sh * (k + 1), 0.3, L4);
          }
        };
        gable(0, fw4 * 0.34, 3.4);
        gable(-fw4 * 0.33, fw4 * 0.24, 2.4);
        gable(fw4 * 0.33, fw4 * 0.24, 2.4);
        // חלונות קשתיים: שלוש קומות
        const cols = Math.max(3, Math.min(5, Math.floor(fw4 / 2.6)));
        for (let r = 0; r < 3; r++)
          for (let k = 0; k < cols; k++) {
            const x = (k - (cols - 1) / 2) * (fw4 / cols), y = 1.9 + r * 3.2;
            if (r === 0 && Math.abs(x) < 2.2) continue;
            boxMesh(1.1, 1.6, 0.1, white, x, y, 0.56, L4);
            boxMesh(0.85, 1.35, 0.12, dark, x, y - 0.05, 0.58, L4);
            const arch = new T.Mesh(new T.CylinderGeometry(0.55, 0.55, 0.1, 12, 1, false, -Math.PI / 2, Math.PI), white);
            arch.rotation.x = Math.PI / 2;
            arch.position.set(x, y + 0.8, 0.56);
            L4.add(arch);
          }
        // שלוש דלתות כניסה קשתיות ומדרגות
        for (const x of [-1.3, 0, 1.3]) {
          boxMesh(1.0, 2.3, 0.12, lam(0x5a3a1a), x, 1.15, 0.58, L4);
          const da = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.12, 12, 1, false, -Math.PI / 2, Math.PI), lam(0x5a3a1a));
          da.rotation.x = Math.PI / 2;
          da.position.set(x, 2.3, 0.58);
          L4.add(da);
        }
        boxMesh(4.6, 0.18, 1.0, lam(0xbdb6aa), 0, 0.09, 0.9, L4);
        boxMesh(4.2, 0.18, 0.6, lam(0xc9c2b6), 0, 0.27, 0.75, L4);
        sign('770', 2.0, 0.8, 0, 3.0, 0.62, { w: 64, h: 26, size: 20, bg: '#f2ede4', fg: '#1b3a8a', border: '#1b3a8a', lit: true }, L4);
        sign('מרכז השליחות', 4.4, 0.7, 0, fh + 4.2, 0.6, { w: 128, h: 24, size: 15, bg: '#1b3a8a', fg: '#ffd23f', border: '#ffd23f', lit: true }, L4);
        makeLights([-fw4 / 2, fh + 0.2, 0.7], [fw4 / 2, fh + 0.2, 0.7], 18, L4, 0.2);
      }
      let l2Applied = false;
      W.setChabadLevel = function (l) {
        L2.visible = l >= 2;
        L2roof.visible = l === 2;
        L3.visible = l >= 3;
        L4.visible = l >= 4;
        if (l >= 2 && !l2Applied) {
          l2Applied = true;
          circLocal(CH, 2.0, 2.4, 1.2);
        }
      };
      W.dormTable = null;

      // ================= מכולת כהן =================
      const grB = buildingNear(394, -437, (b) => b.area > 60 && b.area < 1500);
      const GR = frontOf(grB);
      const grG = grp(GR);
      const awW = Math.min(GR.w - 0.6, 9);
      const awnTex = G.canvasTex(16, 4, (g) => {
        for (let x = 0; x < 16; x++) {
          g.fillStyle = (x >> 1) % 2 ? '#ffffff' : '#2e9d5f';
          g.fillRect(x, 0, 1, 4);
        }
      }, true);
      awnTex.repeat.set(Math.round(awW / 2), 1);
      const awn = boxMesh(awW, 0.12, 1.5, lam(0xffffff, { map: awnTex }), 0, 2.9, 0.75, grG);
      awn.rotation.x = 0.25;
      sign('מכולת כהן', 4.4, 0.85, 0, 3.75, 0.06, { w: 112, h: 24, size: 16, bg: '#2e7d4f', fg: '#ffffff', border: '#ffd23f', lit: true }, grG);
      put(new T.Mesh(new T.PlaneGeometry(1.4, 2.2), lam(0x2b3a55)), 1.6, 1.1, 0.05, grG);
      const fruit = [0xe74c3c, 0xf39c12, 0x27ae60, 0xf1c40f];
      for (let k = 0; k < 3; k++) {
        boxMesh(0.85, 0.5, 0.7, lam(0x9c6b3c), -1.4 - k * 0.95, 0.25, 0.6, grG);
        boxMesh(0.75, 0.12, 0.6, lam(fruit[k]), -1.4 - k * 0.95, 0.55, 0.6, grG);
        circLocal(GR, -1.4 - k * 0.95, 0.6, 0.45);
      }
      SP.cohen = spot(GR, 1.6, 1.3);
      W.placeLights.cohen = makeLights([-awW / 2, 3.45, 0.15], [awW / 2, 3.45, 0.15], 11, grG);
      placeName('מכולת כהן', 'Cohen Grocery', GR.x, GR.z, 9);

      // ================= בית הכנסת =================
      const shB = findB(/האשכנזי/) || findB(/בית כנסת|בית הכנסת/) || buildingNear(540, -396);
      const SH = frontOf(shB);
      const shG = grp(SH);
      sign('בית הכנסת', 3, 0.7, 0, Math.min(shB.h - 0.6, 4.2), 0.06, { w: 96, h: 22, size: 14, bg: '#e9e4d8', fg: '#1b3a8a', border: '#1b3a8a' }, shG);
      const shw = Math.min(SH.w / 2 - 0.4, 5);
      W.shulLights = makeLights([-shw, 3.4, 0.2], [shw, 3.4, 0.2], 10, shG);
      W.shulLights.visible = false;
      SP.shulDoor = spot(SH, 0, 0.6);
      SP.zoneShul = roadSpot(SH.road, 7);
      placeName(shB.name || 'בית הכנסת', 'Synagogue', SH.x, SH.z, 12);

      // ================= תחנת אוטובוס ברחוב הבנים =================
      {
        const r = nearestRoad(335, -90, 200, (o) => o.rd.name === 'הבנים') || nearestRoad(335, -90, 200);
        let nx = -r.dz, nz = r.dx;
        const off = r.seg.w / 2 + 2.0;
        if (!isFree(r.x + nx * off, r.z + nz * off, 1.6)) {
          nx = -nx;
          nz = -nz;
        }
        const BF = { x: r.x + nx * off, z: r.z + nz * off, ang: Math.atan2(-nx, -nz), w: 4 };
        const bG = grp(BF);
        const shelterMat = lam(0x2f6f9f);
        boxMesh(3.6, 0.15, 1.5, shelterMat, 0, 2.5, -0.1, bG);
        boxMesh(3.4, 2.3, 0.06, new T.MeshLambertMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.55 }), 0, 1.25, -0.75, bG);
        boxMesh(0.12, 2.5, 0.12, shelterMat, -1.7, 1.25, -0.7, bG);
        boxMesh(0.12, 2.5, 0.12, shelterMat, 1.7, 1.25, -0.7, bG);
        boxMesh(2.4, 0.12, 0.5, lam(0x8b5a2b), 0, 0.55, -0.45, bG);
        boxMesh(0.1, 2.8, 0.1, lam(0x666666), 2.4, 1.4, 0.4, bG);
        sign('תחנה', 1.0, 0.6, 2.4, 2.75, 0.46, { w: 48, h: 28, size: 14, bg: '#2f6f9f', fg: '#ffffff', border: '#ffffff' }, bG);
        for (const lx of [-1.4, 0, 1.4]) circLocal(BF, lx, -0.7, 0.45);
        SP.yossi = spot(BF, 1.3, 0.8);
        W.placeLights.yossi = makeLights([-1.7, 2.7, 0.6], [1.7, 2.7, 0.6], 7, bG);
        placeName('תחנת הבנים', 'HaBanim Bus Stop', BF.x, BF.z, 6);
      }

      // ================= בית הקפה =================
      const cfB = buildingNear(395, -304, (b) => b.area > 50 && b.area < 2000);
      const CF = frontOf(cfB);
      const cfG = grp(CF);
      sign('קפה בוקר טוב', 4.6, 0.85, 0, 3.0, 0.06, { w: 128, h: 24, size: 15, bg: '#6b3e1f', fg: '#ffe7b0', border: '#ffd23f', lit: true }, cfG);
      for (const tx of [-2.4, 2.4]) {
        put(new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.08, 8), lam(0xffffff)), tx, 0.78, 1.9, cfG);
        boxMesh(0.08, 2.3, 0.08, lam(0x444444), tx, 1.15, 1.9, cfG);
        const umb = new T.Mesh(new T.ConeGeometry(1.2, 0.5, 8), lam(tx < 0 ? 0xd62828 : 0x1b3a8a, { flatShading: true }));
        umb.castShadow = true;
        put(umb, tx, 2.35, 1.9, cfG);
        circLocal(CF, tx, 1.9, 0.6);
      }
      SP.daniel = spot(CF, 0, 1.5);
      const cw = Math.min(CF.w / 2 - 0.3, 4.5);
      W.placeLights.daniel = makeLights([-cw, 3.35, 0.2], [cw, 3.35, 0.2], 10, cfG);
      placeName('קפה בוקר טוב', 'Boker Tov Cafe', CF.x, CF.z, 8);

      // ================= תחנת הדלק =================
      {
        const fp = poi(/סונול/) || pois.find((p) => p.k === 'amenity:fuel') || { x: 441, z: -136 };
        const r = nearestRoad(fp.x, fp.z, 120);
        const ang = Math.atan2(r.x - fp.x, r.z - fp.z);
        // מזיזים את מרכז התחנה עד שיש מקום פנוי לגגון
        let cx = fp.x, cz = fp.z;
        for (let k = 0; k < 8 && !isFree(cx, cz, 3.2); k++) {
          cx += Math.sin(ang) * 1.5;
          cz += Math.cos(ang) * 1.5;
        }
        const GF = { x: cx, z: cz, ang };
        const gG = grp(GF);
        const roomy = isFree(cx, cz, 5);
        if (roomy) {
          boxMesh(9, 0.5, 6, lam(0xffffff), 0, 4.6, 0, gG);
          boxMesh(9.1, 0.22, 6.1, lam(0x1f5fbf), 0, 4.4, 0, gG);
          for (const [px, pz] of [[-4, -2.5], [4, -2.5], [-4, 2.5], [4, 2.5]]) {
            boxMesh(0.35, 4.3, 0.35, lam(0xdddddd), px, 2.15, pz, gG);
            circLocal(GF, px, pz, 0.3);
          }
          sign('סונול', 2.6, 0.6, 0, 5.2, 3.06, { w: 80, h: 20, size: 14, bg: '#1f5fbf', fg: '#ffd23f', border: '#ffffff', lit: true }, gG);
          W.placeLights.roi = makeLights([-4.3, 4.2, 3.05], [4.3, 4.2, 3.05], 12, gG, 0.15);
        } else W.placeLights.roi = makeLights([-2.5, 2.8, 0.8], [2.5, 2.8, 0.8], 8, gG, 0.15);
        for (const px of [-1.8, 1.8]) {
          boxMesh(0.8, 1.6, 1.1, lam(0x1f5fbf), px, 0.8, 0, gG);
          boxMesh(0.82, 0.4, 0.55, lam(0x222222), px, 1.25, 0, gG);
          circLocal(GF, px, 0, 0.7);
        }
        SP.roi = spot(GF, 0, 1.4);
        SP.genHome = spot(GF, 2.6, 2.0);
        SP.kiosk = spot(GF, -2.8, 1.8);
        sign('נתיכים · שמן · מים', 2.4, 0.5, -2.8, 1.6, 1.25, { w: 96, h: 20, size: 11, bg: '#ffd23f', fg: '#1f5fbf', border: '#1f5fbf' }, gG);
        boxMesh(2.4, 1.1, 0.5, lam(0xe8e2d6), -2.8, 0.55, 1.0, gG);
        circLocal(GF, -2.8, 1.0, 0.7);
        // רכב תקוע של שמעון (משימה 2)
        let carSpot = null;
        for (const [lx, lz] of [[6.5, 2.5], [-6.5, 2.5], [6.5, -2], [-6.5, -2], [0, 6]]) {
          const [x, z] = F(GF, lx, lz);
          if (isFree(x, z, 2.2)) {
            carSpot = [lx, lz];
            break;
          }
        }
        if (carSpot) {
          const stuck = G.makeCar(0x7f8c8d);
          stuck.position.set(carSpot[0], 0, carSpot[1]);
          const hood = new T.Mesh(new T.BoxGeometry(1.7, 0.08, 1.2), lam(0x7f8c8d));
          hood.position.set(0, 1.45, 1.5);
          hood.rotation.x = -0.9;
          stuck.add(hood);
          gG.add(stuck);
          circLocal(GF, carSpot[0], carSpot[1] + 1.1, 1.0);
          circLocal(GF, carSpot[0], carSpot[1] - 1.1, 1.0);
          SP.shimon = spot(GF, carSpot[0] - 1.6 * Math.sign(carSpot[0] || 1), carSpot[1] + 1.5);
        } else SP.shimon = spot(GF, -1.5, 3.2);
        placeName('תחנת הדלק סונול', 'Sonol Gas Station', cx, cz, 12);
      }

      // ================= פארק השחר =================
      {
        const pa = areaBy(/פארק השחר/) || areaPolys.find((a) => a.k === 'park');
        const [pcx, pcz] = centroidOf(pa.p);
        const path = [];
        for (let i = 0; i < pa.p.length; i += 2) {
          const dx = pa.p[i] - pcx, dz = pa.p[i + 1] - pcz, L = Math.hypot(dx, dz) || 1;
          const k = Math.max(0.3, 1 - 4 / L);
          path.push([pcx + dx * k, pcz + dz * k]);
        }
        W.jogPath = path;
        SP.ido = { x: path[0][0], z: path[0][1], rot: 0 };
        // ספסל ואברהם במרכז הפארק
        let bx = pcx, bz = pcz;
        if (!pip(bx, bz, pa.p)) [bx, bz] = path[(path.length / 2) | 0];
        const PF = { x: bx, z: bz, ang: 0 };
        const pG = grp(PF);
        boxMesh(1.7, 0.12, 0.55, lam(0x8b5a2b), 0, 0.5, 0, pG);
        boxMesh(1.7, 0.5, 0.1, lam(0x8b5a2b), 0, 0.8, -0.25, pG);
        W.addCircle(bx, bz, 0.8);
        SP.avraham = { x: bx + 1.5, z: bz + 0.6, rot: 0 };
        const lights = new T.Group();
        boxMesh(0.12, 3, 0.12, lam(0x444444), -4, 1.5, 2.2, lights);
        boxMesh(0.12, 3, 0.12, lam(0x444444), 4, 1.5, 2.2, lights);
        makeLights([-4, 2.9, 2.2], [4, 2.9, 2.2], 14, lights, 0.4);
        pG.add(lights);
        W.placeLights.ido = lights;
        const flowerCols = [0xff5e7e, 0xffd23f, 0xffffff, 0xb07cff];
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          boxMesh(0.35, 0.3, 0.35, lam(flowerCols[k % 4]), Math.cos(a) * 3.2, 0.15, Math.sin(a) * 3.2, pG);
        }
        placeName(pa.n || 'פארק השחר', 'HaShachar Park', pcx, pcz, 45);
      }

      // ================= רחבת השחר: מקום החנוכייה =================
      {
        const pl = areaBy(/רחבת השחר/) || areaPolys.find((a) => a.k === 'recreation_ground');
        let [cx, cz] = pl ? centroidOf(pl.p) : [356, 46];
        for (let k = 0; k < 10 && !isFree(cx, cz, 3); k++) cx += 2;
        const r = nearestRoad(cx, cz, 150);
        const PL = { x: cx, z: cz, ang: Math.atan2(r.x - cx, r.z - cz) };
        SP.menorah = { x: cx, z: cz, rot: PL.ang };
        SP.juncs = [spot(PL, -2.6, 1.0), spot(PL, 2.6, 1.0), spot(PL, 0.5, -2.4)];
        SP.genPlaced = spot(PL, -2.4, -2.0);
        SP.zonePlaza = roadSpot(r, 8);
        SP.crowd = [];
        for (let ring = 0; ring < 2; ring++)
          for (let k = 0; k < 7; k++) {
            const a = -1.2 + (k / 6) * 2.4, rad = 4.6 + ring * 1.6;
            const [x, z] = F(PL, Math.sin(a) * rad, Math.cos(a) * rad);
            if (isFree(x, z, 0.5)) SP.crowd.push({ x, z });
          }
        if (SP.crowd.length < 6) for (let k = 0; k < 8; k++) SP.crowd.push(spot(PL, -3.5 + k, 5));
        SP.helperRoi = { from: spot(PL, 7, 6), to: spot(PL, 2.2, 2.6) };
        SP.helperDaniel = { from: spot(PL, -7, 6), to: spot(PL, -2.2, 2.6) };
        placeName((pl && pl.n) || 'רחבת השחר', 'HaShachar Plaza', cx, cz, 18);
      }

      // ================= ״הבאר — מקום לצעירים״: הסטודנטים =================
      {
        const yb = findB(/הבאר/) || buildingNear(586, -321);
        const YF = frontOf(yb);
        const yG = grp(YF);
        const table = new T.Group();
        table.visible = false;
        yG.add(table);
        boxMesh(3.2, 0.08, 1.0, lam(0xffffff), 0, 0.82, 2.0, table);
        for (const [lx, lz] of [[-1.4, 1.6], [1.4, 1.6], [-1.4, 2.4], [1.4, 2.4]]) boxMesh(0.08, 0.8, 0.08, lam(0x6b3e1f), lx, 0.4, lz, table);
        boxMesh(0.6, 0.25, 0.3, lam(0xc98a3a), -0.8, 0.98, 2.0, table);
        boxMesh(0.14, 0.4, 0.14, lam(0x7b1e3a), 0.1, 1.06, 2.0, table);
        boxMesh(0.5, 0.3, 0.5, lam(0x555555), 0.9, 1.0, 2.0, table);
        const candleMat = new T.MeshBasicMaterial({ color: 0xffd27a });
        for (const cx of [-1.3, -1.0]) {
          boxMesh(0.08, 0.35, 0.08, lam(0xffffff), cx, 1.04, 1.75, table);
          boxMesh(0.07, 0.1, 0.07, candleMat, cx, 1.27, 1.75, table);
        }
        const yw = Math.min(YF.w / 2 - 0.3, 4.5);
        makeLights([-yw, 3.2, 0.2], [yw, 3.2, 0.2], 11, table);
        W.dormTable = table;
        sign('הבאר · מקום לצעירים', 4.8, 0.7, 0, 3.0, 0.06, { w: 144, h: 22, size: 13, bg: '#5b3f8c', fg: '#ffffff', border: '#ffd23f', lit: true }, yG);
        SP.alon = spot(YF, -1.8, 3.0);
        SP.maya = spot(YF, 1.8, 3.0);
        // נקודת המסירה: הכביש הקרוב ביותר לסטודנטים (לא לחזית שבנתונים, שיכולה להיות רחוקה)
        SP.zoneDorm = roadSpot(nearestRoad((SP.alon.x + SP.maya.x) / 2, (SP.alon.z + SP.maya.z) / 2, 80) || YF.road, 9);
        placeName('הבאר — מקום לצעירים', 'HaBe\'er Youth Center', YF.x, YF.z, 10);
      }

      // ================= הבית של ר׳ זלמן =================
      {
        const zb = buildingNear(-420, 300, (b) => b.area > 80 && b.area < 600 && !b.name);
        const ZF = frontOf(zb);
        const zG = grp(ZF);
        boxMesh(0.5, 0.08, 0.5, lam(0x8b5a2b), 0.9, 0.45, 1.1, zG);
        boxMesh(0.5, 0.5, 0.08, lam(0x8b5a2b), 0.9, 0.7, 0.88, zG);
        for (const [lx, lz] of [[0.7, 0.9], [1.1, 0.9], [0.7, 1.3], [1.1, 1.3]]) boxMesh(0.05, 0.45, 0.05, lam(0x5a3a1a), lx, 0.22, lz, zG);
        boxMesh(0.4, 0.5, 0.4, lam(0x9c6b3c), -1.0, 0.25, 0.6, zG);
        SP.zalman = spot(ZF, 0.2, 1.4);
      }

      // קטנועים ואופניים פזורים ליד מקומות מרכזיים
      for (const [k, p] of [['scooter', SP.zonePlaza], ['bike', SP.zonePlaza], ['bike', SP.zoneDorm], ['scooter', SP.zoneShul], ['bike', SP.avraham], ['scooter', SP.cohen]]) {
        if (!p) continue;
        const r = nearestRoad(p.x, p.z, 80);
        if (!r) continue;
        let nx = -r.dz, nz = r.dx;
        for (const s of [1, -1]) {
          const x = r.x + nx * s * (r.seg.w / 2 + 1.3) + r.dx * 4, z = r.z + nz * s * (r.seg.w / 2 + 1.3) + r.dz * 4;
          if (isFree(x, z, 0.8)) {
            SP.rides.push({ type: k, id: k + SP.rides.length, x, z, h: Math.atan2(r.dx, r.dz) });
            break;
          }
        }
      }
      return chB;
    }
    const chB = W.cityId === 'pt' ? storyPT() : W.cityId === 'rh' ? storyRH() : storyHod();
    // בית חב״ד נשאר בטיח ובלי מעקה: בשדרוגים נוספת עליו קומה
    chB.stone = false;
    chB.noParapet = true;
    chB.plain = true;
    // בניינים בלי נתוני קומות: באזורים צפופים הבלוקים של 180–420 מ״ר הם בפועל 3–4 קומות (לפי שכונה, בלי לגעת ב-rnd)
    if (BL)
      for (const b of B) {
        if (b.used || b.lv || b.hm || b.gable || b.kind !== 'yes' || b.area < 170 || b.area > 700 || b.levels > 4) continue;
        const nb = BL.h01(Math.floor(b.cx / 260), Math.floor(b.cz / 260), 2), u = BL.h01(b.idx, 4, 7);
        if (u < nb * 1.1) {
          b.levels = Math.min(5, b.levels + 1 + (u < nb * 0.3 ? 1 : 0));
          b.h = b.levels * 3.2;
        }
      }

    // ================= עצים, דקלים, פנסים, רכבים חונים =================
    // המיקומים (וההתנגשויות) נקבעים לכל העיר; הרשתות נבנות לפי אריח
    const lamps = [];
    let nTrees = 0;
    const addTree = (x, z, s, palm) => {
      const t = tileAt(x, z);
      (palm ? t.palms : t.trees).push([x, z, s]);
      nTrees++;
    };
    // ברחוב צר חונים חצי על המדרכה, כדי שיישארו שני נתיבים פנויים. ההזזה עצמה ב־js/traffic.js, אחרי שהעיר מוכנה
    W.parkOff = (w) => (w > 8.5 ? w / 2 - 0.35 : Math.max(w / 2 - 0.7, 3.15));
    // רחובות עורקיים (9 מטר): חניה במפרץ, חצי על המדרכה, והנתיב נשאר פנוי גם לאוטובוס
    W.parkWide = (w) => w > 8.5 && w < 9.5;
    const treeOK = (x, z, r) => isFree(x, z, r);
    for (const rd of roads) {
      if (rd.cls === 'path' || rd.t === 'service') continue;
      added2 = rd.nw;
      let acc = 0, nextT = rnd() * 8, nextL = rnd() * 20, nextC = 4 + rnd() * 10;
      for (let i = 0; i < rd.pts.length - 1; i++) {
        const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 0.1) continue;
        const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux;
        for (let s = 0; s < L; s += 1) {
          const d = acc + s, x = ax + ux * s, z = az + uz * s;
          if (d >= nextT) {
            nextT = d + 9 + rnd() * 6;
            for (const side of [1, -1]) {
              if (rnd() < 0.4 || (rd.split && side < 0)) continue;
              const tx = x + nx * side * (rd.w / 2 + 2.6), tz = z + nz * side * (rd.w / 2 + 2.6);
              if (treeOK(tx, tz, 1.2)) {
                const palm = rd.cls === 'major' && rnd() < 0.45;
                addTree(tx, tz, 0.85 + rnd() * 0.45, palm);
                W.addCircle(tx, tz, 0.4);
              }
            }
          }
          if ((rd.cls === 'major' || (rd.cls === 'minor' && rd.w0 >= 5)) && d >= nextL) {
            nextL = d + (rd.cls === 'major' ? 24 : 32) + rnd() * 6;
            const lx = x + nx * (rd.w / 2 + 0.9), lz = z + nz * (rd.w / 2 + 0.9);
            if (!rd.split && treeOK(lx, lz, 0.6)) {
              lamps.push([lx, lz, Math.atan2(-nx, -nz)]);
              // הזווית: הזרוע פונה לכביש
              tileAt(lx, lz).lamps.push([lx, lz, Math.atan2(-nx, -nz)]);
              W.addCircle(lx, lz, 0.22);
            }
          }
          if (rd.cls === 'minor' && d >= nextC) {
            nextC = d + 7 + rnd() * 16;
            if (rnd() < 0.45 && rd.w0 >= 6) {
              const side = rnd() < 0.5 ? 1 : -1, off = rd.w / 2 - 1.1;
              const cx = x + nx * side * off, cz = z + nz * side * off;
              let ok = true;
              near(cx - 4, cz - 4, cx + 4, cz + 4, (o) => {
                if (o.t === 4 && o.rd !== rd && o.drive) {
                  const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez;
                  let t = L2 ? ((cx - o.ax) * ex + (cz - o.az) * ez) / L2 : 0;
                  t = G.clamp(t, 0, 1);
                  if (Math.hypot(cx - o.ax - ex * t, cz - o.az - ez * t) < o.w / 2 + 3) ok = false;
                }
              });
              if (ok && Math.hypot(cx - SP.vanStart.x, cz - SP.vanStart.z) > 8) {
                const pc = [cx, cz, Math.atan2(ux, uz) + (rnd() < 0.5 ? Math.PI : 0), (rnd() * 11) | 0];
                tileAt(cx, cz).cars.push(pc);
                // הדגמים הארוכים מגיעים ל־5.2 מטר — התנגשות לכל האורך
                pc.push(W.addCircle(cx + ux * 1.6, cz + uz * 1.6, 1), W.addCircle(cx - ux * 1.6, cz - uz * 1.6, 1));
                pc.push(nx * side * (W.parkOff(rd.w) - off), nz * side * (W.parkOff(rd.w) - off));
              }
            }
          }
        }
        acc += L;
      }
    }
    // עצים בפארקים ובחצרות
    for (const a of areaPolys) {
      if (!['park', 'garden', 'grass', 'village_green', 'dog_park', 'wood', 'orchard', 'scrub'].includes(a.k)) continue;
      let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
      for (let i = 0; i < a.p.length; i += 2) {
        minx = Math.min(minx, a.p[i]);
        maxx = Math.max(maxx, a.p[i]);
        minz = Math.min(minz, a.p[i + 1]);
        maxz = Math.max(maxz, a.p[i + 1]);
      }
      added2 = D.areas.indexOf(a) >= base[2];
      const n = Math.min(60, ((maxx - minx) * (maxz - minz)) / 160);
      for (let k = 0; k < n; k++) {
        const x = minx + rnd() * (maxx - minx), z = minz + rnd() * (maxz - minz);
        if (!pip(x, z, a.p) || !treeOK(x, z, 1.5)) continue;
        if (W.jogPath && W.jogPath.some((p) => Math.hypot(p[0] - x, p[1] - z) < 2.5)) continue;
        addTree(x, z, 0.9 + rnd() * 0.6, rnd() < 0.15);
        W.addCircle(x, z, 0.45);
      }
    }
    added2 = false;
    // עצים בחצרות — צפיפות קבועה, עם תקרה לעיר גדולה
    {
      const FILL = Math.min(20000, Math.round(2400 * (W.HALF / 640) ** 2)), span = 2 * (W.HALF - 40);
      let added = 0;
      for (let k = 0; k < FILL * 1.2 && added < FILL; k++) {
        const x = (rnd() - 0.5) * span, z = (rnd() - 0.5) * span;
        if (!treeOK(x, z, 1.8)) continue;
        const r = nearestRoad(x, z, 16);
        if (r && r.d < r.seg.w / 2 + 3) continue;
        addTree(x, z, 0.8 + rnd() * 0.6, false);
        W.addCircle(x, z, 0.45);
        added++;
      }
    }
    // וכך גם בחלק הדרומי (אקראיות נפרדת)
    if (D.ext) {
      const rx = G.rng(77119), [x0, z0, x1, z1] = D.ext, zs = W.HALF - 40;
      for (let k = 0, n = Math.round(((x1 - x0) * (z1 - zs)) / 680); k < n; k++) {
        const x = x0 + 15 + rx() * (x1 - x0 - 30), z = zs + rx() * (z1 - zs - 15), s = 0.8 + rx() * 0.6;
        if (!treeOK(x, z, 1.8)) continue;
        const r = nearestRoad(x, z, 16);
        if (r && r.d < r.seg.w / 2 + 3) continue;
        addTree(x, z, s, false);
        W.addCircle(x, z, 0.45);
      }
    }
    W.lamps = lamps;
    // ספסלים, פחים ומכולות אשפה בשולי המדרכות (אקראיות נפרדת — לא מזיזה שום דבר קיים)
    if (ST) {
      const rs = G.rng(60613), keep = [];
      for (const set of [W.spots || {}, W.places || {}])
        for (const k in set) for (const p of Array.isArray(set[k]) ? set[k] : [set[k]]) if (p && p.x !== undefined) keep.push(p);
      for (const rd of roads) {
        if (rd.cls === 'path' || rd.t === 'service') continue;
        let next = 6 + rs() * 20, acc = 0;
        const gap = rd.cls === 'major' ? 17 : 30;
        for (let i = 0; i < rd.pts.length - 1; i++) {
          const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
          for (; next < acc + L; next += gap * (0.6 + rs() * 0.8)) {
            const s = next - acc, ux = (bx - ax) / L, uz = (bz - az) / L, side = rs() < 0.5 || rd.split || rd.isl ? 1 : -1, off = side * (rd.w / 2 + 2.35);
            const x = ax + ux * s - uz * off, z = az + uz * s + ux * off, u = rs();
            const kind = rd.cls === 'major' ? (u < 0.5 ? 'bench' : 'bin') : u < 0.25 ? 'bench' : u < 0.6 ? 'bin' : 'dump';
            const rad = kind === 'bin' ? 0.3 : 0.75;
            if (!isFree(x, z, rad + 0.25) || keep.some((p) => Math.hypot(p.x - x, p.z - z) < 7)) continue;
            // הפנים לכביש
            tileAt(x, z)[kind].push([x, z, Math.atan2(uz * side, -ux * side)]);
            W.addCircle(x, z, kind === 'bench' ? 0.5 : rad);
          }
          acc += L;
        }
      }
    }
    // רחובות ראשיים: גדר חיה וקבוצות פריחה בין המדרכה לדשא, וערוגות באי התנועה שבין שני הכיוונים (אקראיות נפרדת)
    if (ST) {
      const rh = G.rng(42017), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, st = few ? 1.7 : 1.15;
      const big = roads.filter((r) => r.cls === 'major' && r.w >= 8), keep = [];
      for (const set of [W.spots || {}, W.places || {}])
        for (const k in set) for (const p of Array.isArray(set[k]) ? set[k] : [set[k]]) if (p && p.x !== undefined) keep.push(p);
      const bush = (x, z, k, sc) => { const t = tileAt(x, z); (t.xb || (t.xb = [])).push([k, x, z, rh() * 6.28, sc, 0]); };
      const seg = [], ord = new Map(roads.map((r, i) => [r, i]));
      for (const r of big) for (let i = 1; i < r.pts.length; i++) if (r.oneway) seg.push([r, r.pts[i - 1], r.pts[i]]);
      // המרחק לשפת הכביש הקרוב האחר, לאורך הניצב
      let pair = [];
      const across = (x, z, nx, nz) => {
        let best = null;
        for (const [r, a, b] of pair) {
          const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
          if (L < 0.1 || Math.abs(ex * nx + ez * nz) > L * 0.2) continue;
          const dt = nx * ez - nz * ex, qx = a[0] - x, qz = a[1] - z, d = (qx * ez - qz * ex) / dt, t = (qx * nz - qz * nx) / dt;
          if (d > 0 && d < 24 && t >= 0 && t <= 1 && (!best || d < best.d)) best = { d, r };
        }
        return best;
      };
      // מתרחקים מצמתים, כדי לא להסתיר למי שפונה
      const cross = (rd, x, z) => {
        let hit = false;
        near(x - 9, z - 9, x + 9, z + 9, (o) => {
          if (hit || o.t !== 4 || o.rd === rd || o.rd.cls === 'path') return;
          const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez, t = L2 ? G.clamp(((x - o.ax) * ex + (z - o.az) * ez) / L2, 0, 1) : 0;
          if (Math.hypot(x - o.ax - ex * t, z - o.az - ez * t) < o.w / 2 + 4.5 && !(o.rd.oneway && rd.oneway && o.rd.name === rd.name)) hit = true;
        });
        return hit;
      };
      const close = (list, rd, x1, z1, x2, z2) => list.filter(([r, a, b]) => r !== rd && !(a[0] < x1 && b[0] < x1) && !(a[0] > x2 && b[0] > x2) && !(a[1] < z1 && b[1] < z1) && !(a[1] > z2 && b[1] > z2));
      for (const rd of big) {
        const X = rd.pts.map((p) => p[0]), Z = rd.pts.map((p) => p[1]);
        rd.mate = rd.oneway ? close(seg, rd, Math.min(...X) - 24, Math.min(...Z) - 24, Math.max(...X) + 24, Math.max(...Z) + 24) : [];
      }
      for (const rd of big) for (const side of rd.split ? [1] : [1, -1]) {
        let run = 0, kind = 0, gap = 0, next = 3;
        for (let i = 1; i < rd.pts.length; i++) {
          const [ax, az] = rd.pts[i - 1], [bx, bz] = rd.pts[i], L = Math.hypot(bx - ax, bz - az);
          if (L < 0.1) continue;
          const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * side, nz = ux * side;
          // רק קטעים שקרובים לקטע הזה
          const x1 = Math.min(ax, bx) - 24, x2 = Math.max(ax, bx) + 24, z1 = Math.min(az, bz) - 24, z2 = Math.max(az, bz) + 24;
          pair = next < L ? close(rd.mate, rd, x1, z1, x2, z2) : [];
          for (; next < L; next += st) {
            const x = ax + ux * next, z = az + uz * next;
            if (W.out(x, z) > 25) continue;
            if (run <= 0) {
              if (gap <= 0) { gap = 2 + rh() * 5; kind = rh() < 0.6 ? 0 : rh() < 0.5 ? 1 : 2; run = -1; }
              gap -= st;
              if (gap <= 0) run = kind ? 4 + rh() * 4 : 9 + rh() * 16;
              continue;
            }
            run -= st;
            const m = rd.oneway ? across(x, z, nx, nz) : null;
            if (m) {
              const g = m.d - rd.w / 2 - m.r.w / 2;
              if (g < 1.1 || g > 9 || ord.get(rd) > ord.get(m.r)) continue;
              const px = x + nx * (rd.w / 2 + g / 2), pz = z + nz * (rd.w / 2 + g / 2);
              if (cross(rd, px, pz) || !isFree(px, pz, 0.35) || keep.some((p) => Math.hypot(p.x - px, p.z - pz) < 6)) continue;
              bush(px, pz, kind, Math.min(0.95, 0.55 + g * 0.12));
              continue;
            }
            const px = x + nx * (rd.w / 2 + 3.75), pz = z + nz * (rd.w / 2 + 3.75);
            if (rd.split && px > 425 && pz > -410 && pz < -354) continue; // גן הגיבורים: שם יש קיר אבן
            if (!isFree(px, pz, 0.3) || !W.isGrass(px, pz) || cross(rd, px, pz) || keep.some((p) => Math.hypot(p.x - px, p.z - pz) < 7)) continue;
            bush(px, pz, kind, 0.72 + rh() * 0.2);
          }
          next -= L;
        }
      }
      for (const rd of big) delete rd.mate;
    }
    if (PK)
      PK.plan({
        W, D, scene, TILE, HALF: W.HALF, pip, near, nearRoads, isFree, addSeg, addCircle: W.addCircle, tileAt, decal: W.decal, areaAt: (x, z) => W.areaAt(x, z),
        clear: (x, z, d) => !keepPts().some((p) => Math.hypot(p.x - x, p.z - z) < d),
        tree: (x, z, s, palm) => addTree(x, z, s, palm),
        lamp: (x, z, a) => { tileAt(x, z).lamps.push([x, z, a]); lamps.push([x, z, a]); },
        hard: (a) => gridAdd(cellItem({ t: 5, p: a.p }), a.x1, a.z1, a.x2, a.z2),
      });
    const col = new T.Color();
    const trunkGeo = new T.CylinderGeometry(0.17, 0.24, 1.6, 6), trunkMat = lam(0x6b4a2b);
    const leafGeo = new T.IcosahedronGeometry(1.35, 0), leafGeo2 = new T.IcosahedronGeometry(0.95, 0);
    const leafMat = lam(0xffffff, { flatShading: true }), leafMat2 = lam(0xffffff, { flatShading: true });
    const frond = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      frond.push({ w: 0.35, h: 0.06, d: 2.4, x: Math.sin(a) * 1.0, y: 0, z: Math.cos(a) * 1.0, ry: a, rx: 0.35, c: k % 2 ? '#3f7d34' : '#4d8f3c' });
    }
    const frondGeo = G.mergeParts(frond), frondMat = vcMat();
    const palmGeo = new T.CylinderGeometry(0.16, 0.24, 6, 6), palmMat = lam(0x8a6a44);
    const lampGeo = SX ? SX.lampGeo() : G.mergeParts([
      { w: 0.4, h: 0.3, d: 0.4, y: 0.15, c: '#2c3039' },
      { g: 'cyl', r: 0.08, h: 4.6, y: 2.4, c: '#3a3f4a', seg: 6 },
      { w: 0.5, h: 0.08, d: 0.5, y: 4.78, c: '#2c3039' },
    ]);
    const lampMat = vcMat();
    const bulbMat = new T.MeshBasicMaterial({ color: 0xcccccc });
    const bulbGeo2 = SX ? SX.bulbGeo() : new T.BoxGeometry(0.36, 0.38, 0.36);
    // הנורה והאור על הכביש יושבים בקצה הזרוע
    const LA = SX ? SX.LAMP.arm : 0, LY = SX ? SX.LAMP.y : 4.55;
    const glowGeo = new T.PlaneGeometry(13, 13);
    glowGeo.rotateX(-Math.PI / 2);
    const glowMat = new T.MeshBasicMaterial({ map: G.glowTex('255,255,255'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const carGeo = G.mergeParts([
      { w: 1.8, h: 0.75, d: 3.9, y: 0.65, c: '#ffffff' },
      { w: 1.62, h: 0.44, d: 2.02, y: 1.24, z: -0.25, c: '#26303d' },
      { w: 1.6, h: 0.14, d: 1.9, y: 1.52, z: -0.25, c: '#ffffff' },
      { w: 0.24, h: 0.6, d: 0.6, x: -0.86, y: 0.3, z: 1.25, c: '#1a1a1a' },
      { w: 0.24, h: 0.6, d: 0.6, x: 0.86, y: 0.3, z: 1.25, c: '#1a1a1a' },
      { w: 0.24, h: 0.6, d: 0.6, x: -0.86, y: 0.3, z: -1.25, c: '#1a1a1a' },
      { w: 0.24, h: 0.6, d: 0.6, x: 0.86, y: 0.3, z: -1.25, c: '#1a1a1a' },
    ]);
    const carMat = vcMat();
    // כמו ברחוב ישראלי: רוב הרכבים לבנים, כסופים ואפורים
    const CAR_COLS = [0xf1f2f2, 0xe9eaea, 0xb9bdc1, 0x8d9297, 0xf4f4f1, 0x5b6066, 0xeceded, 0x24272b, 0xc9ccd0, 0x27405f, 0x9c2f2b];
    const setM = (im, i, x, y, z, ry, sx, sy, sz) => {
      q4.setFromAxisAngle(UP, ry);
      p3.set(x, y, z);
      s3.set(sx, sy, sz);
      m4.compose(p3, q4, s3);
      im.setMatrixAt(i, m4);
    };
    // גוון הפנס: לד חם או נתרן כתום, לפי הרחוב (js/sky.js)
    const lampCol = (im, i, l) => { const c = G.SKY ? G.SKY.lampTint(l[0], l[1]) : [1, 0.84, 0.51]; im.setColorAt(i, col.setRGB(c[0], c[1], c[2])); };
    function buildTileProps(t, r) {
      const tr = t.trees;
      const pa = t.palms;
      // עצים ודקלים אמיתיים: דגם לכל עץ לפי מיקומו, גוון עלווה מעט שונה לכל עץ
      const N = G.NAT;
      if (N && N.trees.length && N.palms.length) {
        const plant = (list, models, scaleK) => {
          const by = {}, pair = [];
          for (const p of list) {
            const k = models[Math.abs(Math.round(p[0] * 3 + p[1] * 5)) % models.length];
            (by[k] || (by[k] = [])).push(p);
          }
          for (const k in by) {
            const L = by[k], rot = L.map(() => r() * 6.28), tint = L.map(() => [0.82 + r() * 0.3, 0.88 + r() * 0.24, 0.8 + r() * 0.25]);
            inst(t.grp, N.geo(k), N.mat(), L.length, (im, i) => {
              const s = L[i][2] * scaleK;
              setM(im, i, L[i][0], 0, L[i][1], rot[i], s, s, s);
              im.setColorAt(i, col.setRGB(tint[i][0], tint[i][1], tint[i][2]));
            }, false);
            // אותם מופעים בדגם דליל: מטיל את הצל (שכבות 1, 2), ומרחוק גם מצויר במקום הדגם המלא (setTreeLod)
            const full = t.grp.children[t.grp.children.length - 1], lt = inst(t.grp, N.lite(k), N.mat(), L.length, () => {}, true);
            lt.instanceMatrix = full.instanceMatrix;
            lt.instanceColor = full.instanceColor;
            cullSphere(lt, N.lite(k));
            lt.layers.mask = 6;
            (t.lod || (t.lod = [])).push([full, lt]);
            pair.push([full, lt, L.length]);
          }
          // טלפון: מרחוק כל העצים של האריח בקריאת ציור אחת, בדגם דליל אחד במקום שמונה
          if (narrow && pair.length > 1) {
            const k = models[0], n = pair.reduce((a, q) => a + q[2], 0), all = [];
            for (const [f, , c] of pair) for (let i = 0; i < c; i++) all.push([f, i]);
            const mt = inst(t.grp, N.lite(k), N.mat(), n, (im, i) => {
              all[i][0].getMatrixAt(all[i][1], m4);
              im.setMatrixAt(i, m4);
              all[i][0].getColorAt(all[i][1], col);
              im.setColorAt(i, col);
            }, false);
            mt.visible = false;
            (t.lodAll || (t.lodAll = [])).push([mt, pair.map((q) => q[1])]);
          }
        };
        if (tr.length) plant(tr, N.trees, 1);
        // עלים (ומתחת לסיגלון ולבוגנוויליה — פרחים) שנשרו על המדרכה והדשא
        if (tr.length && !narrow && N.litter) {
          const LC = { sigalon: [0.66, 0.5, 0.95], bougain: [0.98, 0.42, 0.62] }, LB = [[0.72, 0.5, 0.26], [0.8, 0.66, 0.3], [0.56, 0.44, 0.27]];
          inst(t.grp, N.litter(), N.litterMat(), tr.length, (im, i) => {
            const p = tr[i], h = Math.abs(Math.sin(p[0] * 12.99 + p[1] * 78.2) * 43758.5) % 1, s = p[2] * (3.6 + h * 1.6), k = N.trees[Math.abs(Math.round(p[0] * 3 + p[1] * 5)) % N.trees.length], c = LC[k] || LB[(h * 3) | 0];
            setM(im, i, p[0] + Math.sin(h * 40) * 0.5, 0.085 + h * 0.012, p[1] + Math.cos(h * 40) * 0.5, h * 6.28, s, 1, s);
            im.setColorAt(i, col.setRGB(c[0], c[1], c[2]));
          }, false);
          const li = t.grp.children[t.grp.children.length - 1];
          li.receiveShadow = true;
          li.renderOrder = 4.6;
        }
        if (pa.length) plant(pa, N.palms, 1);
      } else if (tr.length) {
        const rr = tr.map(() => [r() * 6, 0.22 + r() * 0.09, 0.27 + r() * 0.08]);
        inst(t.grp, trunkGeo, trunkMat, tr.length, (im, i) => setM(im, i, tr[i][0], 0.8 * tr[i][2], tr[i][1], rr[i][0], tr[i][2], tr[i][2], tr[i][2]), true);
        inst(t.grp, leafGeo, leafMat, tr.length, (im, i) => {
          const s = tr[i][2];
          setM(im, i, tr[i][0], 2.2 * s, tr[i][1], rr[i][0], s, s * 0.9, s);
          im.setColorAt(i, col.setHSL(rr[i][1], 0.45, rr[i][2]));
        }, true);
        inst(t.grp, leafGeo2, leafMat2, tr.length, (im, i) => {
          const s = tr[i][2];
          setM(im, i, tr[i][0] + 0.25 * s, 3.05 * s, tr[i][1] + 0.25 * s, rr[i][0], s, s, s);
          im.setColorAt(i, col.setHSL(rr[i][1] + 0.02, 0.48, rr[i][2] + 0.09));
        }, true);
      }
      if (!(N && N.trees.length && N.palms.length) && pa.length) {
        const ry = pa.map(() => r() * 6);
        inst(t.grp, palmGeo, palmMat, pa.length, (im, i) => setM(im, i, pa[i][0], 3 * pa[i][2], pa[i][1], ry[i], pa[i][2], pa[i][2], pa[i][2]), true);
        inst(t.grp, frondGeo, frondMat, pa.length, (im, i) => setM(im, i, pa[i][0], 6 * pa[i][2], pa[i][1], ry[i], pa[i][2], pa[i][2], pa[i][2]), true);
      }
      const la = t.lamps;
      if (la.length) {
        inst(t.grp, lampGeo, lampMat, la.length, (im, i) => setM(im, i, la[i][0], 0, la[i][1], SX ? la[i][2] : 0, 1, 1, 1), true);
        inst(t.grp, bulbGeo2, bulbMat, la.length, (im, i) => setM(im, i, la[i][0] + Math.sin(la[i][2]) * LA, LY, la[i][1] + Math.cos(la[i][2]) * LA, SX ? la[i][2] : 0, 1, 1, 1) || lampCol(im, i, la[i]), false);
      }
      // הילות אור בלילה: מתחת לפנסים, ומחלונות הראווה על המדרכה
      const gw = la.map((l) => [l[0] + Math.sin(l[2]) * LA, l[1] + Math.cos(l[2]) * LA, 1]);
      if (SX) for (const s of t.shops) gw.push([s.e.mx + s.e.nx * 1.6, s.e.mz + s.e.nz * 1.6, 0.62]);
      inst(t.grp, glowGeo, glowMat, gw.length, (im, i) => setM(im, i, gw[i][0], 0.08, gw[i][1], 0, gw[i][2], 1, gw[i][2]) || lampCol(im, i, la[i] || gw[i]), false);
      if (ST)
        for (const k of ['bench', 'bin', 'dump']) {
          const L = t[k];
          small(t, k === 'dump' ? ST.dumpster() : ST[k](), ST.mat(), L.length, (im, i) => setM(im, i, L[i][0], 0, L[i][1], L[i][2], 1, 1, 1), true);
        }
      const ca = t.cars;
      if (ca.length && G.VEH && G.CAR_MODELS) {
        // מודלים אמיתיים: דגם לכל מכונית לפי מיקומה (קבוע בין טעינות), מופעים לכל דגם
        const byModel = {};
        for (const c of ca) {
          const k = G.CAR_MODELS[(Math.abs(Math.round(c[0] * 7 + c[1] * 13)) + c[3]) % G.CAR_MODELS.length];
          (byModel[k] || (byModel[k] = [])).push(c);
        }
        // מרחוק (setTreeLod): כל מכוניות האריח בקריאת ציור אחת, במודל תיבה פשוט
        const one = inst(t.grp, carGeo, carMat, ca.length, (im, i) => {
          setM(im, i, ca[i][0], 0, ca[i][1], ca[i][2], 1, 1, 1);
          im.setColorAt(i, col.set(CAR_COLS[ca[i][3]]));
        }, !narrow);
        const near = [];
        one.visible = false;
        t.carLod = { one, near, far: false };
        for (const k in byModel) {
          const L = byModel[k];
          near.push(inst(t.grp, G.VEH.geo(k), G.VEH.instMat(), L.length, (im, i) => {
            setM(im, i, L[i][0], 0, L[i][1], L[i][2], 1, 1, 1);
            im.setColorAt(i, col.set(CAR_COLS[L[i][3]]));
          }, true));
        }
      } else if (ca.length)
        inst(t.grp, carGeo, carMat, ca.length, (im, i) => {
          setM(im, i, ca[i][0], 0, ca[i][1], ca[i][2], 1, 1, 1);
          im.setColorAt(i, col.set(CAR_COLS[ca[i][3]]));
        }, true);
    }

    // ================= חזיתות חנויות לאורך רחובות ראשיים =================
    const SHOPS = [['פיצה', '#c0392b'], ['פלאפל', '#e67e22'], ['מכולת', '#27ae60'], ['קפה', '#6b3e1f'], ['ספרים', '#2c3e50'], ['פרחים', '#8e44ad'], ['מספרה', '#2980b9'], ['בורקס', '#d35400'], ['יודאיקה', '#1b3a8a'], ['ירקות', '#3f8f3a'], ['אופטיקה', '#16a085'], ['שווארמה', '#a0522d']];
    const shopFronts = [];
    const shopBase = G.canvasTex(32, 20, (g) => {
      g.fillStyle = '#3a3a3f';
      g.fillRect(0, 0, 32, 20);
      g.fillStyle = '#1d3a4a';
      g.fillRect(2, 2, 18, 15);
      g.fillStyle = '#2e5a70';
      g.fillRect(2, 2, 18, 4);
      g.fillStyle = '#6fa3bf';
      g.fillRect(4, 3, 6, 1);
      g.fillRect(12, 9, 4, 1);
      for (let i = 0; i < 6; i++) {
        g.fillStyle = ['#e74c3c', '#f1c40f', '#ecf0f1', '#27ae60', '#e67e22'][i % 5];
        g.fillRect(3 + i * 3, 13, 2, 3);
      }
      g.fillStyle = '#5a4a3a';
      g.fillRect(23, 4, 7, 16);
      g.fillStyle = '#2b2b2b';
      g.fillRect(24, 5, 5, 14);
      g.fillStyle = '#8a8a8a';
      g.fillRect(0, 18, 32, 2);
    }, true);
    const shopEmi = G.canvasTex(32, 20, (g) => {
      g.fillStyle = '#000';
      g.fillRect(0, 0, 32, 20);
      g.fillStyle = '#ffd890';
      g.fillRect(2, 2, 18, 15);
    }, true);
    // חומר חזית אחד לכל אורך (1–4 חלונות ראווה) — משותף לכל החנויות
    const frontMats = {};
    const frontMat = (rep) => frontMats[rep] || (frontMats[rep] = (() => {
      const tex = shopBase.clone();
      tex.needsUpdate = true;
      tex.repeat.set(rep, 1);
      const m = new T.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: shopEmi, emissiveIntensity: 0 });
      shopFronts.push(m);
      return m;
    })());
    const signMats = {};
    const signMat = (kind) => signMats[kind[0]] || (signMats[kind[0]] = (() => {
      const t = G.textTex(kind[0], { w: 128, h: 24, size: 17, bg: kind[1], fg: '#ffffff', border: '#ffffff' });
      const m = new T.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.15 });
      W.litSigns.push(m);
      return m;
    })());
    for (const b of B) {
      if (b.used || b.office || b.area < 60 || b.area > 3000 || !b.edges) continue;
      let best = null, bd = 1e9;
      for (const e of b.edges) {
        if (e.L < 5) continue;
        const r = nearestRoad(e.mx, e.mz, 16, (o) => o.cls === 'major');
        if (!r || r.d > r.seg.w / 2 + 6) continue;
        const dot = e.nx * (r.x - e.mx) + e.nz * (r.z - e.mz);
        if (dot <= 0) continue;
        if (r.d < bd) {
          bd = r.d;
          best = e;
        }
      }
      if (!best || rnd() < 0.25) continue;
      if (b.land) {
        pick(SHOPS); // אותה צריכת אקראיות
        continue;
      }
      b.shop = true;
      (W.shops || (W.shops = [])).push({ x: best.mx + best.nx * 1.6, z: best.mz + best.nz * 1.6, ang: Math.atan2(best.nx, best.nz), nx: best.nx, nz: best.nz, ux: (best.bx - best.ax) / best.L, uz: (best.bz - best.az) / best.L });
      tileAt(b.cx, b.cz).shops.push({ e: Object.assign(best, { shop: true, h: b.h + (b.gable ? 0 : BL ? 0.4 : 0.7) }), fl: Math.min(best.L - 0.6, 14), kind: pick(SHOPS) });
    }
    // רחוב ראשי של ממש: שורת חנויות צמודות בכל קומת קרקע שפונה אליו (אקראיות נפרדת — שום דבר אחר בעיר לא זז)
    function shopRows() {
      const MAIN = { hod: ['דרך רמתיים'], pt: ['חיים עוזר', 'ההסתדרות', 'חובבי ציון', 'זאב אורלוב'], rh: ['הרב שלום שבזי', 'יהושע בן נון'] }[W.cityId], out = [];
      if (!MAIN) return out;
      const r = G.rng(90210), bag = [];
      let last = -1;
      // 36 שלטים שונים (12 סוגים × 3 שמות) בסדר מעורבב; לא אותו סוג פעמיים ברצף
      const next = () => {
        if (bag.length < 4) { const q = []; for (let i = 0; i < SHOPS.length * 3; i++) q.push(i); for (let i = q.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [q[i], q[j]] = [q[j], q[i]]; } bag.unshift(...q); }
        let i = bag.length - 1;
        while (i > 0 && ((bag[i] / 3) | 0) === last) i--;
        const k = bag.splice(i, 1)[0];
        last = (k / 3) | 0;
        return k;
      };
      for (const b of B) {
        // בתים פרטיים עם גג רעפים נשארים בתים
        if (b.used || b.office || b.land || b.area < 60 || b.area > 3000 || !b.edges || (b.gable && W.cityId !== 'hod')) continue;
        for (const e of b.edges) {
          if (e.L < 5.4) continue;
          const q = nearestRoad(e.mx, e.mz, 32, (o) => o.cls !== 'path' && o.rd && MAIN.includes(o.rd.name));
          if (!q || q.d > q.seg.w / 2 + 15.5 || (e.nx * (q.x - e.mx) + e.nz * (q.z - e.mz)) / q.d < 0.75) continue;
          const old = b.shop && tileAt(b.cx, b.cz).shops.find((s) => s.e === e), ux = (e.bx - e.ax) / e.L, uz = (e.bz - e.az) / e.L, H = e.L / 2 - 0.35;
          for (const [u0, u1] of old ? [[-H, -old.fl / 2 - 0.25], [old.fl / 2 + 0.25, H]] : [[-H, H]]) {
            const len = u1 - u0;
            if (len < 4.4) continue;
            const n = Math.max(1, Math.round(len / 7.4)), w = len / n;
            for (let i = 0; i < n; i++) {
              const u = u0 + (i + 0.5) * w, x = e.mx + ux * u, z = e.mz + uz * u;
              // קיר של שכן, חומה או עמדה צמודים לחזית: אין שם חנות
              if (!isFree(x + e.nx * 1.1, z + e.nz * 1.1, 0.4)) continue;
              // שני מבנים חופפים במפה: חזית אחת מספיקה
              if ((W.shops || []).some((q) => Math.hypot(q.x - x - e.nx * 1.6, q.z - z - e.nz * 1.6) < 3.6)) continue;
              const k = next();
              e.shop = b.shop = true;
              out.push({ t: tileAt(b.cx, b.cz), s: { e: Object.assign({}, e, { mx: x, mz: z, L: w, shop: true, h: b.h + (b.gable ? 0 : BL ? 0.4 : 0.7) }), fl: Math.min(w - 0.3, 14), kind: SHOPS[(k / 3) | 0], v: k % 3, row: true } });
              (W.shops || (W.shops = [])).push({ x: x + e.nx * 1.6, z: z + e.nz * 1.6, ang: Math.atan2(e.nx, e.nz), nx: e.nx, nz: e.nz, ux, uz });
            }
          }
        }
      }
      return out;
    }
    // ================= שדרות: עצים במרווחים קבועים לאורך הרחובות הרחבים (אקראיות נפרדת) =================
    function boulevards() {
      const r = G.rng(51287), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, keep = [];
      for (const set of [W.spots || {}, W.places || {}])
        for (const k in set) for (const p of Array.isArray(set[k]) ? set[k] : [set[k]]) if (p && p.x !== undefined) keep.push(p);
      for (const p of W.busStops || []) keep.push(p);
      for (const rd of roads) {
        if (rd.cls !== 'major' || rd.w < 8.5 || rd.split || rd.t === 'motorway') continue;
        const palm = r() < 0.28, step = few ? 13 : 9.5, size = 0.92 + r() * 0.3;
        for (const side of rd.split || rd.isl ? [1] : [1, -1]) {
          let acc = 0, next = 5 + r() * 4;
          for (let i = 0; i < rd.pts.length - 1; i++) {
            const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, off = side * (rd.w / 2 + 2.35);
            for (; next < acc + L; next += step) {
              const q = next - acc, x = ax + ux * q - uz * off, z = az + uz * q + ux * off, k = r();
              if (k < 0.1 || !isFree(x, z, 1.1) || keep.some((p) => Math.abs(p.x - x) < 6 && Math.abs(p.z - z) < 6)) continue;
              const t = tileAt(x, z);
              // לא מול דלת של חנות ולא צמוד לעץ קיים
              if (t.trees.concat(t.palms).some((p) => Math.abs(p[0] - x) < 4.6 && Math.abs(p[1] - z) < 4.6 && Math.hypot(p[0] - x, p[1] - z) < 4.6)) continue;
              if (t.shops.some((s) => Math.hypot(s.e.mx + s.e.nx * 2 - x, s.e.mz + s.e.nz * 2 - z) < 2.2)) continue;
              (palm ? t.palms : t.trees).push([x, z, size * (0.93 + r() * 0.14)]);
              W.addCircle(x, z, 0.4);
            }
            acc += L;
          }
        }
      }
      // שורת עצים באמצע אי התנועה
      for (const rd of roads) {
        if (!rd.isl || rd.islW < 2 || rd.cls !== 'major') continue;
        const palm = Math.abs(Math.sin(rd.pts[0][0] * 0.013 + rd.pts[0][1] * 0.017)) < 0.35, step = few ? 15 : 10.5;
        let acc = 0, next = 7;
        for (let i = 0; i < rd.pts.length - 1; i++) {
          const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, off = -(rd.w / 2 + rd.islW / 2);
          for (; next < acc + L; next += step) {
            const q = next - acc, x = ax + ux * q - uz * off, z = az + uz * q + ux * off;
            if (!isFree(x, z, 0.85) || keep.some((p) => Math.abs(p.x - x) < 7 && Math.abs(p.z - z) < 7)) continue;
            const t = tileAt(x, z);
            if (t.trees.concat(t.palms).some((p) => Math.hypot(p[0] - x, p[1] - z) < step * 0.62)) continue;
            (palm ? t.palms : t.trees).push([x, z, 0.8 + r() * 0.22]);
            W.addCircle(x, z, 0.4);
          }
          acc += L;
        }
      }
    }
    // ================= רכבים חונים בצפיפות לאורך רחובות מגורים (אקראיות נפרדת) =================
    function parkRows() {
      const r = G.rng(33391), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, keep = [];
      for (const set of [W.spots || {}, W.places || {}])
        for (const k in set) for (const p of Array.isArray(set[k]) ? set[k] : [set[k]]) if (p && p.x !== undefined) keep.push(p);
      const kg = new Map(), kk = (x, z) => Math.floor(x / 20) + ',' + Math.floor(z / 20);
      for (const p of keep) { const k = kk(p.x, p.z); (kg.get(k) || (kg.set(k, []), kg.get(k))).push(p); }
      const nearKeep = (x, z, d) => { const i = Math.floor(x / 20), j = Math.floor(z / 20); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of kg.get(i + a + ',' + (j + b)) || []) if (Math.hypot(p.x - x, p.z - z) < d) return true; return false; };
      const SG = new Map();
      for (const p of W.busStops || []) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(p.x / 20) + a) + ',' + (Math.floor(p.z / 20) + b); (SG.get(k) || (SG.set(k, []), SG.get(k))).push(p); }
      const nearStop = (x, z) => (SG.get(kk(x, z)) || []).some((p) => Math.hypot(p.x - x, p.z - z) < 16);
      for (const rd of roads) {
        const wide = rd.cls === 'major' && W.parkWide(rd.w);
        if ((rd.cls !== 'minor' && !wide) || rd.t === 'service' || rd.w0 < 6.4 || rd.split) continue;
        const gap = wide ? 9 : 5.2, occ = (0.32 + r() * 0.36) * (few ? 0.62 : 1), off = rd.w / 2 - 1.1, sh = W.parkOff(rd.w) - off;
        for (const side of [1, -1]) {
          // ברחוב דו־סטרי כל צד חונה בכיוון הנסיעה שלו
          const flip = rd.oneway ? 0 : side > 0 ? 0 : Math.PI, one = r() < (wide ? 0.6 : 0.36);
          if (one || (rd.isl && side < 0)) continue; // צד אחד בלי חניה
          let acc = 0, next = 9;
          for (let i = 0; i < rd.pts.length - 1; i++) {
            const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
            for (; next < acc + L; next += 5.7 + r() * 0.9) {
              const s = next - acc, go = r() < occ, ci = (r() * 11) | 0;
              if (!go || s < 2.6 || s > L - 2.6) continue;
              const ux = (bx - ax) / L, uz = (bz - az) / L, cx = ax + ux * s - uz * side * off, cz = az + uz * s + ux * side * off;
              // רחוק מצמתים, מכניסות לחניה וממקומות המשימה
              let ok = !nearKeep(cx, cz, 9.5) && !(wide && nearStop(cx, cz));
              if (ok) near(cx - gap, cz - gap, cx + gap, cz + gap, (o) => {
                if (!ok) return true;
                if (o.t === 4 && o.rd !== rd && o.drive) {
                  const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez || 1, t = G.clamp(((cx - o.ax) * ex + (cz - o.az) * ez) / L2, 0, 1);
                  if (Math.hypot(cx - o.ax - ex * t, cz - o.az - ez * t) < o.w / 2 + gap) ok = false;
                } else if (o.t === 1) {
                  // רכב, עץ או פח שכבר עומדים שם (גם אחרי ההזזה לכיוון המדרכה)
                  for (const k of [-1.6, 1.6]) if (Math.hypot(cx - uz * side * sh + ux * k - o.x, cz + ux * side * sh + uz * k - o.z) < 1.0 + o.r + 0.1 || Math.hypot(cx + ux * k - o.x, cz + uz * k - o.z) < 1.0 + o.r + 0.1) ok = false;
                }
              });
              if (!ok || !B.length) continue;
              const pc = [cx, cz, Math.atan2(ux, uz) + (r() < 0.06 ? Math.PI : 0) + flip, ci];
              tileAt(cx, cz).cars.push(pc);
              pc.push(W.addCircle(cx + ux * 1.6, cz + uz * 1.6, 1), W.addCircle(cx - ux * 1.6, cz - uz * 1.6, 1), -uz * side * sh, ux * side * sh);
            }
            acc += L;
          }
        }
      }
    }
    if (SX) {
      const m = SX.materials();
      shopFronts.push(m.front);
      W.litSigns.push(m.signs);
      SX.plan({ W, roads, isFree, nearestRoad, tileAt, tiles, SHOPS, extra: shopRows() });
      parkRows();
      boulevards();
      // רחבה מרוצפת לפני כל חנות (במקום דשא עד הקיר)
      for (const t of tiles.values()) for (const s of t.shops) {
        const q = nearestRoad(s.e.mx, s.e.mz, s.row ? 32 : 16, (o) => o.cls === 'major' || (s.row && o.cls !== 'path')), P = q && SX.apron(s, q);
        if (!P) continue;
        s.ap = P;
        const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
        gridAdd(cellItem({ t: 5, p: P.flat() }), Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
      }
    }
    const apronMat = W.decal(RDS ? RDS.pave(lam(0xf4ece0, { map: RDS.slabTex() })) : lam(0xffffff, { map: texPave }));
    function buildAprons(t) {
      const b = { p: [], n: [], u: [], c: [] };
      for (const s of t.shops) if (s.ap) for (const k of [0, 1, 2, 0, 2, 3]) pushV(b, s.ap[k][0], 0.028, s.ap[k][1], 0, 1, 0, s.ap[k][0] / 2, s.ap[k][1] / 2, aoWhite);
      if (!b.p.length) return;
      const m = meshOf(b, apronMat);
      m.renderOrder = 1.9; // מתחת למדרכות ולכבישים
      m.receiveShadow = true;
      m.userData.own = true;
      t.grp.add(m);
    }
    function buildTileShops(t) {
      if (SX) {
        // כל החזיתות והשלטים של האריח נאספים ב־t.sx ונבנים כמה רשתות בודדות (finishShops)
        t.sx = SX.start();
        for (const s of t.shops) SX.shop(t.sx, s, s.e.h);
        buildAprons(t);
        return;
      }
      for (const s of t.shops) {
        const e = s.e, fl = s.fl;
        const g = new T.Group();
        g.position.set(e.mx, 0, e.mz);
        g.rotation.y = Math.atan2(e.nx, e.nz);
        const fp = new T.Mesh(new T.PlaneGeometry(fl, 2.55), frontMat(Math.max(1, Math.min(4, Math.round(fl / 4)))));
        fp.position.set(0, 1.3, 0.05);
        const sp = new T.Mesh(new T.PlaneGeometry(Math.min(fl, 5), 0.7), signMat(s.kind));
        sp.position.set(0, 3.0, 0.07);
        fp.userData.own = sp.userData.own = true;
        g.add(fp, sp);
        t.grp.add(g);
      }
    }

    // הרשתות של js/shops.js: החזיתות והשלטים נבנים עם האריח, והפרטים הקטנים רק כשהשחקן מתקרב (buildNear)
    function shopMesh(t, b, mat, near, cast) {
      if (!b.p.n) return null;
      const g = new T.Mesh(G.GLSL.quads(SX.geoOf(b)), mat);
      g.userData.own = true;
      g.castShadow = !!cast;
      g.receiveShadow = true;
      t.grp.add(g);
      if (near) t.small.push(g);
      return g;
    }
    function finishShops(t) {
      const o = t.sx, m = SX.materials();
      t.sx = null;
      t.late = o.late;
      shopMesh(t, o.front, m.front);
      shopMesh(t, o.sign, m.signs);
    }
    // ריהוט רחוב, דוכנים, שלטי רחוב, מספרי בתים וציוד גגות של אריח — מאוחדים לשלוש רשתות
    function buildNear(t) {
      const o = SX.start(), m = SX.materials();
      for (const f of t.late) f(o);
      t.late = null;
      if (!t.grp) t.lod = t.lodAll = t.thin = t.carLod = null;
      if (t.fx) SX.props(o, t.fx);
      shopMesh(t, o.near, dMat, true, true);
      shopMesh(t, o.sign, m.signs, true);
      const g = shopMesh(t, o.ground, m.ground, true);
      if (g) g.renderOrder = 4.5; // מעל האספלט
      if (!t.grp) return;
      t.grp.updateMatrixWorld(true);
      cullGroup(t.grp);
    }

    // ================= מרפסות, כניסות ומספרי בתים =================
    // מאוחדים לרשת אחת לכל אריח, כך שאלפי הפרטים לא מכבידים על הציור
    const RAILS = ['#9fc4d6', '#e8e4dc', '#3a3f46', '#c9c2b6'];
    const DOORS = ['#6b3e1f', '#3d3d3d', '#7a5a3a', '#2c3e50', '#8a8a8a'];
    const dMat = vcMat();
    if (SX) {
      // גדרות, מרפסות וכרכובים בהירים מקבלים את אותו טיח מצולם כמו הקירות, לפי מיקום בעולם
      ST.hook(dMat, 'cityDetail', '{ vec3 dn0 = inverseTransformDirection(normalize(vNormal), viewMatrix), dgx = dFdx(vWPos), dgy = dFdy(vWPos), dt0 = normalize(vec3(dn0.z, 0.0, -dn0.x) + vec3(1e-5));\n' +
        'bool flt = abs(dn0.y) > 0.7; vec2 du = flt ? vWPos.xz : vec2(dot(vWPos, dt0), vWPos.y), ux = flt ? dgx.xz : vec2(dot(dgx, dt0), dgx.y), uy = flt ? dgy.xz : vec2(dot(dgy, dt0), dgy.y);\n' +
        'float dl = smoothstep(0.18, 0.42, dot(vColor.rgb, vec3(0.33))); vec4 dp = texture2DGradEXT(uPl, du * 0.31, ux * 0.31, uy * 0.31); vec3 db = texture2DGradEXT(uPl, du.yx * 0.071 + 0.3, ux.yx * 0.071, uy.yx * 0.071).rgb * 2.0;\n' +
        'diffuseColor.rgb *= mix(vec3(1.0), dp.rgb * 2.0 * mix(vec3(1.0), db, 0.8) * (0.90 + 0.2 * dp.a), 0.8 * dl); }', '');
      const dBase = dMat.onBeforeCompile;
      dMat.onBeforeCompile = (sh) => {
        dBase(sh);
        sh.uniforms.uPl = { value: BL.photo('plaster') };
        sh.fragmentShader = 'uniform sampler2D uPl;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', SX.FLOOR_FIX);
      };
    }
    // נעצר כל כמה מילישניות (tileSteps): התוצאה זהה, רק מתחלקת על כמה תמונות
    function* buildTileDetails(t, r) {
      let t0 = performance.now();
      const slow = () => performance.now() - t0 > 3;
      const specs = [], pots = [];
      const rails = { p: [], n: [], u: [], c: [] };
      const addD = (x, z, spec) => specs.push(spec);
      const pk = (a) => a[(r() * a.length) | 0], hedge = [];
      if (BL && SX) {
        BL.railStart();
        for (const b of t.B) {
          if (slow()) { yield; t0 = performance.now(); }
          if (b.land) continue;
          const S = BL.style(b);
          BL.detail(t.sx.far, b, pots, hedge);
          // כניסה: דלת זכוכית ולובי, במרכז תא אטום של החזית
          if (S.door && !b.shop && !b.used && b.area >= 60 && S.fam !== 'ind' && S.fam !== 'shed') SX.entry(t.sx, S.door.x, S.door.z, S.front, b.idx % 4, 1 + ((b.idx * 7) % 98));
          if (b.area > 60 && !b.gable && !S.hip && !S.ridge && S.fam !== 'syn') {
            // מרזב בפינת הבניין וציוד על הגג (אקראיות לפי מספר הבניין)
            const rb = G.rng(b.idx * 31 + 7), pn = S.vols.length && S.vols[0].pent ? S.vols[0].p : null, on = { h: S.H };
            if (S.fam !== 'tower' && S.fam !== 'office') for (const e of b.edges) if (e.L > 5 && (e === S.front ? rb() < 0.5 : rb() < 0.3)) SX.pipe(t.sx, e, S.H, rb(), rb() < 0.5);
            if (!narrow && SX.cable && S.H > 4 && S.H < 24 && !b.shop) { const rc = G.rng(b.idx * 53 + 11); if (rc() < 0.45) for (const e of b.edges) if (e.L > 7 && e.L < 40 && rc() < 0.4) SX.cable(t.sx, e, S.H, rc); }
            for (let k = 0, n = b.area < 200 ? 1 : b.area < 500 ? 3 : 5; k < n; k++) {
              const x = b.minx + 1.2 + rb() * (b.maxx - b.minx - 2.4), z = b.minz + 1.2 + rb() * (b.maxz - b.minz - 2.4);
              if (S.rb && Math.hypot(x - S.rb[0], z - S.rb[1]) < S.rb[2] + 0.8) continue;
              if (pip(x, z, b.p) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every((d) => pip(x + d[0], z + d[1], b.p) && !(pn && pip(x + d[0], z + d[1], pn)))) SX.roof(t.sx, on, x, z, rb);
            }
          }
        }
      } else for (const b of t.B) {
        if (!b.edges || b.area < 40 || b.kind === 'garage' || b.kind === 'roof' || b.kind === 'shed') continue;
        // הצלע הקדמית: הקרובה ביותר לכביש ופונה אליו
        let front = null, fs = 1e9;
        for (const e of b.edges) {
          if (e.L < 3) continue;
          const rd = nearestRoad(e.mx, e.mz, 40);
          if (!rd) continue;
          const dot = e.nx * (rd.x - e.mx) + e.nz * (rd.z - e.mz);
          if (dot <= 0) continue;
          if (rd.d < fs) {
            fs = rd.d;
            front = e;
          }
        }
        const ang = (e) => Math.atan2(-(e.bz - e.az) / e.L, (e.bx - e.ax) / e.L);
        b.front = front;
        // כניסה: דלת, משקוף, מנורה ושלט מספר כחול
        if (front && !b.shop && !b.used && !b.office) {
          const ux = (front.bx - front.ax) / front.L, uz = (front.bz - front.az) / front.L;
          const tt = front.L * (0.3 + r() * 0.4);
          const x = front.ax + ux * tt, z = front.az + uz * tt, ry = ang(front);
          const P = (o) => [x + front.nx * o, z + front.nz * o];
          const [dx, dz] = P(0.05), [fx, fz] = P(0.03), [sx, sz] = P(0.25), [nx, nz] = P(0.04);
          if (SX) {
            // צריכת האקראיות זהה (צבע דלת), כדי ששאר האריח לא ישתנה
            pk(DOORS);
            SX.entry(t.sx, x, z, front, b.idx % 4, 1 + (b.idx * 7) % 98);
          } else {
          addD(x, z, { w: 1.6, h: 2.5, d: 0.06, x: fx, y: 1.25, z: fz, ry, c: '#d9d3c8' });
          addD(x, z, { w: 1.2, h: 2.2, d: 0.1, x: dx, y: 1.1, z: dz, ry, c: pk(DOORS) });
          addD(x, z, { w: 1.9, h: 0.12, d: 0.6, x: sx, y: 0.06, z: sz, ry, c: '#b9b3a8' });
          addD(x, z, { w: 1.9, h: 0.1, d: 0.8, x: sx, y: 2.62, z: sz, ry, c: '#cfc8bb' });
          const [px, pz] = [nx + ux * 1.15, nz + uz * 1.15];
          addD(x, z, { w: 0.34, h: 0.24, d: 0.04, x: px, y: 1.9, z: pz, ry, c: '#1f5fbf' });
          }
        }
        if (SX && b.area > 60 && !b.gable) {
          // מרזב בפינת הבניין וציוד על הגג (אקראיות לפי מספר הבניין)
          const rb = G.rng(b.idx * 31 + 7);
          for (const e of b.edges) if (e.L > 5 && (e === front || rb() < 0.3)) SX.pipe(t.sx, e, b.h, rb(), rb() < 0.5);
          for (let k = 0, n = b.area < 200 ? 1 : b.area < 500 ? 3 : 5; k < n; k++) {
            const x = b.minx + 1.2 + rb() * (b.maxx - b.minx - 2.4), z = b.minz + 1.2 + rb() * (b.maxz - b.minz - 2.4);
            if (pip(x, z, b.p) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every((d) => pip(x + d[0], z + d[1], b.p))) SX.roof(t.sx, b, x, z, rb);
          }
        }
        // מרפסות בבנייני דירות
        if (b.levels >= 3 && !b.office && !b.used) {
          const rail = pk(RAILS), railRow = RAILS.indexOf(rail), railCol = railRow === 3 ? b.tint : aoWhite;
          for (const e of b.edges) {
            if (e.L < 6.5) continue;
            const isFront = e === front;
            if (!isFront && r() < 0.55) continue;
            const ux = (e.bx - e.ax) / e.L, uz = (e.bz - e.az) / e.L, ry = ang(e);
            const n = Math.min(3, Math.floor(e.L / 5.5));
            for (let k = 0; k < n; k++) {
              const tt = ((k + 0.5) / n) * e.L;
              for (let fl = 1; fl < b.levels; fl++) {
                const y = fl * 3.2 + 0.05;
                // מעל חנות אין מרפסת בקומה הראשונה — שם יושב השלט
                if (SX && fl === 1 && e.shop) continue;
                const cx = e.ax + ux * tt, cz = e.az + uz * tt;
                const at = (o) => [cx + e.nx * o, cz + e.nz * o];
                const [sx, sz] = at(0.6), [rx, rz] = at(1.18);
                addD(cx, cz, { w: 3.0, h: 0.16, d: 1.2, x: sx, y, z: sz, ry, c: '#d8d2c6' });
                if (ST) {
                  // שלוש פאות דקות מהאטלס של המעקות (js/street.js), ומאחז יד
                  const c0 = [cx - ux * 1.48, cz - uz * 1.48], c1 = [cx + ux * 1.48, cz + uz * 1.48], o0 = [c0[0] + e.nx * 1.18, c0[1] + e.nz * 1.18], o1 = [c1[0] + e.nx * 1.18, c1[1] + e.nz * 1.18];
                  const face = (a, b2, w, nx, nz) => {
                    const v0 = 1 - (railRow + 1) / 4, v1 = v0 + 0.25, A = [a[0], y + 0.08, a[1], 0, v0], Bq = [b2[0], y + 0.08, b2[1], w, v0], Cq = [b2[0], y + 1.08, b2[1], w, v1], Dq = [a[0], y + 1.08, a[1], 0, v1];
                    for (const q of [A, Bq, Cq, A, Cq, Dq]) pushV(rails, q[0], q[1], q[2], nx, 0, nz, q[3], q[4], railCol);
                  };
                  face(o0, o1, 1, e.nx, e.nz);
                  face(c0, o0, 0.4, -ux, -uz);
                  face(c1, o1, 0.4, ux, uz);
                  addD(cx, cz, { w: 3.02, h: 0.05, d: 0.07, x: rx, y: y + 1.1, z: rz, ry, c: railRow === 3 ? '#d8d2c6' : '#4a4e53' });
                  if (r() < 0.3) {
                    const px = sx + ux * 1.05, pz = sz + uz * 1.05;
                    addD(cx, cz, { w: 0.34, h: 0.3, d: 0.34, x: px, y: y + 0.23, z: pz, ry, c: '#a8573a' });
                    pots.push([px, pz, r() * 6.28, 0.62, y + 0.34]);
                  }
                } else {
                addD(cx, cz, { w: 3.0, h: 0.95, d: 0.05, x: rx, y: y + 0.55, z: rz, ry, c: rail });
                for (const s of [-1.48, 1.48]) addD(cx, cz, { w: 0.05, h: 0.95, d: 1.2, x: sx + ux * s, y: y + 0.55, z: sz + uz * s, ry, c: rail });
                }
              }
            }
          }
        }
      }
      if (ST) {
        if (!SX) for (const s of t.shops) ST.awning((o) => specs.push(o), s);
        // שיחים לאורך קירות (לא בחזית, שם הכניסה), ומעט פרחים
        yield;
        const rs = G.rng(t.seed + 911), by = [hedge, [], pots];
        if (PK && SX) {
          const pg = PK.tile(t, t.sx.far, by);
          if (pg) {
            const m = new T.Mesh(pg, PK.groundMat());
            m.renderOrder = 1.5; // מעל שטחי הדשא, מתחת למדרכות
            m.receiveShadow = true;
            m.userData.own = true;
            t.grp.add(m);
          }
        }
        yield;
        t0 = performance.now();
        const NB = G.NAT && G.NAT.bush, bushGeo = NB || ST.bush, bushMat = NB ? G.NAT.mat : ST.mat;
        for (const b of t.B) {
          if (slow()) { yield; t0 = performance.now(); }
          if (!b.edges || b.area < 60 || b.used || b.land || b.kind === 'garage' || b.kind === 'roof' || b.kind === 'shed') continue;
          for (const e of b.edges) {
            if (e.L < 4 || e === b.front || rs() < 0.45) continue;
            const kind = rs() < 0.6 ? 0 : rs() < 0.5 ? 1 : 2, ux = (e.bx - e.ax) / e.L, uz = (e.bz - e.az) / e.L;
            for (let s = 0.9; s < e.L - 0.7; s += 1.15 + rs() * 0.5) {
              if (rs() < 0.12) continue;
              const x = e.ax + ux * s + e.nx * 0.75, z = e.az + uz * s + e.nz * 0.75;
              if (W.isGrass(x + e.nx * 0.5, z + e.nz * 0.5)) by[kind].push([x, z, rs() * 6.28, 0.75 + rs() * 0.45]);
            }
          }
        }
        yield;
        for (const q of t.xb || []) by[q[0]].push(q.slice(1));
        by.forEach((L, k) => small(t, bushGeo(['', '#ff7fb0', '#ffe27a'][k]), bushMat(), L.length, (im, i) => {
          setM(im, i, L[i][0], L[i][4] || 0, L[i][1], L[i][2], L[i][3], L[i][3], L[i][3]);
          // חומר משותף עם העצים: r149 דורש צבע מופע בכל האוספים שלו
          im.setColorAt(i, col.setRGB(1, 1, 1));
        }, false));
      }
      yield;
      const rg = BL && SX && BL.railGeo();
      if (rg) {
        const m = new T.Mesh(G.GLSL.quads(rg), ST.railMat());
        m.castShadow = m.receiveShadow = true;
        m.userData.own = true;
        t.grp.add(m);
      }
      if (rails.p.length) {
        const m = meshOf(rails, ST.railMat());
        m.castShadow = m.receiveShadow = true;
        m.userData.own = true;
        t.grp.add(m);
      }
      yield;
      const far = SX && t.sx.far;
      if (SX) finishShops(t);
      yield;
      if (!specs.length && !(far && far.p.n)) return;
      const geo = specs.length ? G.mergeParts(specs) : SX.geoOf(far);
      if (specs.length && far && far.p.n) {
        // מסגרות החנויות והמרזבים מצטרפים לרשת הפרטים של האריח — בלי קריאת ציור נוספת
        for (const [n, k] of [['position', 'p'], ['normal', 'n'], ['color', 'c']]) {
          const a = geo.attributes[n].array, c = new Float32Array(a.length + far[k].n);
          c.set(a);
          c.set(far[k].a.subarray(0, far[k].n), a.length);
          geo.setAttribute(n, new T.BufferAttribute(c, 3));
        }
      }
      const m = new T.Mesh(G.GLSL.quads(geo), dMat);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.own = true;
      t.grp.add(m);
    }

    // ================= אופק: בניינים רחוקים =================
    // רק קירות וגגות (בלי עצים, מרפסות, רכבים וצללים), מאותם חומרים ובאותם צבעים כמו מקרוב —
    // כך ההחלפה לאריח המלא כמעט לא מורגשת
    const wideScreen = !('ontouchstart' in window || navigator.maxTouchPoints > 0);
    W.R_FAR = wideScreen ? 850 : 480;
    function buildFar(t) {
      if (BL) {
        t.far = new T.Group();
        for (const [m] of tileShell(t)) {
          m.matrixAutoUpdate = false;
          t.far.add(m);
        }
        t.far.visible = !t.grp || !!t.part;
        scene.add(t.far);
        t.far.updateMatrixWorld(true);
        cullGroup(t.far);
        return;
      }
      const mk = () => ({ p: [], n: [], u: [], c: [] });
      const bufs = { res: mk(), sto: mk(), off: mk(), roof: mk(), gab: mk() };
      for (const b of t.B) {
        facadeOf(b);
        wallsFor(b.office ? bufs.off : b.stone ? bufs.sto : bufs.res, b, 0, b.h, b.uo);
        if (b.gable) gableFor(bufs.gab, b);
        else {
          const g = b.rg;
          roofFor(bufs.roof, b, b.h, new T.Color(g, g * 0.98, g * 0.95));
        }
      }
      t.far = new T.Group();
      for (const [key, mat] of [['res', wallRes], ['sto', wallStone], ['off', wallOff], ['roof', roofMat], ['gab', gableMat]]) {
        if (!bufs[key].p.length) continue;
        const m = meshOf(bufs[key], mat);
        m.matrixAutoUpdate = false;
        t.far.add(m);
      }
      t.far.visible = !t.grp || !!t.part;
      scene.add(t.far);
      t.far.updateMatrixWorld(true);
      cullGroup(t.far);
    }
    function dropFar(t) {
      scene.remove(t.far);
      for (const m of t.far.children) m.geometry.dispose();
      t.far = null;
    }

    // אבני שפה, סימונים ופינות מעוגלות — לפי אריח
    const buildTileRoads = RDS && RDS.init({ W, roads, near, gnode, TILE, roadMat: W.decal(RDS.asphalt(lam(0xffffff, { map: texMinor }))) });

    // ================= הזרמת אריחים: בונים קרוב, משחררים רחוק =================
    const R_BUILD = 330, R_DROP = 460;
    W.tiles = tiles;
    // אריח נבנה בשלבים, שלב אחד בכל קריאה, כדי שלא תהיה תמונה אחת ארוכה. נכנס לסצנה רק כשהוא שלם
    let work = null;
    function buildTile(t, all) {
      const g = tileSteps(t);
      if (all) while (!g.next().done);
      else work = g.next().done ? null : { t, g };
    }
    function finishWork() {
      if (work) while (!work.g.next().done);
      work = null;
    }
    function* tileSteps(t) {
      t.part = true;
      t.grp = new T.Group();
      t.bmeshes = [];
      t.small = [];
      const r = G.rng(t.seed + 17);
      if (PK) PK.lazyTile(t);
      buildTileBuildings(t, r);
      yield;
      buildTileProps(t, r);
      yield;
      buildTileShops(t);
      yield;
      yield* buildTileDetails(t, r);
      yield;
      if (buildTileRoads)
        buildTileRoads(t, (m) => {
          m.userData.own = true;
          t.grp.add(m);
        });
      yield;
      t.part = false;
      // הכול כאן קבוע במקום — אין צורך לחשב מטריצות מחדש בכל תמונה
      t.grp.traverse((o) => {
        o.updateMatrix();
        o.matrixAutoUpdate = false;
      });
      scene.add(t.grp);
      t.grp.updateMatrixWorld(true);
      cullGroup(t.grp);
      if (t.far) t.far.visible = false;
      for (const m of t.bmeshes) W.buildings.push(m);
    }
    function dropTile(t) {
      if (work && work.t === t) work = null;
      t.part = false;
      scene.remove(t.grp);
      t.grp.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        else if (o.isMesh && o.userData.own) o.geometry.dispose();
      });
      for (const m of t.bmeshes) {
        const i = W.buildings.indexOf(m);
        if (i >= 0) W.buildings.splice(i, 1);
      }
      t.grp = null;
      t.late = null;
      if (!t.grp) t.lod = t.lodAll = t.thin = t.carLod = null;
      t.bmeshes = null;
      if (t.far) t.far.visible = true;
    }
    // all=true: בונים מיד את כל מה שבטווח (בטעינה ובקפיצה למקום אחר)
    W.stream = function (x, z, all) {
      zoneCull(x, z);
      // בזמן משחק: אריח אחד בכל קריאה (עד ~10 בשנייה) — בלי קפיצות בקצב התמונה
      let budget = all ? 1e9 : 1;
      if (work) {
        if (all) finishWork();
        else {
          if (work.g.next().done) work = null;
          if (W.landmarks) W.landmarks.stream(x, z, all);
          return;
        }
      }
      const cand = [], farC = [];
      for (const t of tiles.values()) {
        const d = Math.hypot(t.cx - x, t.cz - z);
        if (!t.far && t.B.length && d < W.R_FAR) farC.push([d, t]);
        else if (t.far && d > W.R_FAR + 130) dropFar(t);
        if (!t.grp && d < R_BUILD) cand.push([d, t]);
        else if (t.grp && d > R_DROP) dropTile(t);
        else if (t.grp) {
          for (const m of t.small) m.visible = d < SMALL_R;
          const cl = t.carLod, cf = d > (narrow ? 105 : 240);
          if (cl && cl.far !== cf) {
            cl.far = cf;
            cl.one.visible = cf;
            for (const m of cl.near) m.visible = !cf;
          }
          const thin = d > (narrow ? 60 : 85);
          if (t.lod && t.thin !== thin) {
            t.thin = thin;
            for (const [a, b] of t.lod) (a.visible = !thin), (b.layers.mask = thin ? 7 : 6);
            for (const [a, L] of t.lodAll || []) { a.visible = thin; for (const b of L) b.visible = !thin; }
          }
        }
      }
      cand.sort((a, b) => a[0] - b[0]);
      for (const c of cand) {
        if (budget-- <= 0) break;
        buildTile(c[1], all);
      }
      // פרטים קטנים: אריח אחד בכל קריאה, הקרוב ביותר קודם, ולא באותה קריאה שבה נבנה אריח
      if (SX && (all || !cand.length)) {
        const L = [];
        for (const t of tiles.values()) if (t.grp && !t.part && t.late) {
          const d = Math.hypot(t.cx - x, t.cz - z);
          if (d < SMALL_R) L.push([d, t]);
        }
        L.sort((a, b) => a[0] - b[0]);
        for (const c of all ? L : L.slice(0, 1)) buildNear(c[1]);
      }
      // האופק: עד שלושה אריחים רחוקים בכל קריאה, ורק כשאין אריח קרוב שמחכה
      if (all || !cand.length) {
        farC.sort((a, b) => a[0] - b[0]);
        for (const c of all ? farC : farC.slice(0, narrow ? 1 : 3)) buildFar(c[1]);
      }
      if (W.landmarks) W.landmarks.stream(x, z, all);
    };
    W.tileBusy = () => !!work;
    W.builtTiles = () => {
      let n = 0;
      for (const t of tiles.values()) if (t.grp && !t.part) n++;
      return n;
    };

    // ================= מסלולי הליכה להולכי רגל =================
    for (const rd of roads) {
      if (rd.cls === 'path' || rd.t === 'service') continue;
      let len = 0;
      for (let i = 0; i < rd.pts.length - 1; i++) len += Math.hypot(rd.pts[i + 1][0] - rd.pts[i][0], rd.pts[i + 1][1] - rd.pts[i][1]);
      if (len < 40) continue;
      for (const side of rd.split || rd.isl ? [1] : [1, -1]) {
        const off = side * (rd.w / 2 + 1.4);
        const pts = rd.pts.map((p, i) => {
          const a = rd.pts[Math.max(0, i - 1)], b = rd.pts[Math.min(rd.pts.length - 1, i + 1)];
          const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
          return [p[0] - (dz / L) * off, p[1] + (dx / L) * off];
        });
        W.paths.push({ pts, closed: false });
      }
    }

    // מדרכות קרובות לנקודה (אינדקס במשבצות של 200 מטר) — לאירועים ולהולכי רגל בעיר גדולה
    let pathGrid = null;
    W.pathsNear = function (x, z) {
      if (!pathGrid) {
        pathGrid = new Map();
        for (const p of W.paths) {
          const m = p.pts[(p.pts.length / 2) | 0], k = Math.floor(m[0] / 200) + ',' + Math.floor(m[1] / 200);
          if (!pathGrid.has(k)) pathGrid.set(k, []);
          pathGrid.get(k).push(p);
        }
      }
      const out = [], cx = Math.floor(x / 200), cz = Math.floor(z / 200);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = pathGrid.get(cx + i + ',' + (cz + j));
        if (a) for (const p of a) out.push(p);
      }
      return out;
    };

    // ================= מפה ושמות מקומות =================
    // box (לא חובה): מציירים רק מה שבתוך התחום — למפה אזורית בעיר גדולה
    // mapSteps מצייר בפרוסות (כל next() = עד 60 רחובות או בניינים), כדי שעדכון המפה בנהיגה לא יעצור את המשחק
    W.drawMap = function (g, S, E, box) {
      for (const _ of W.mapSteps(g, S, E, box));
    };
    W.mapSteps = function* (g, S, E, box) {
      let n = 0;
      const inBox = (x1, z1, x2, z2) => !box || !(x2 < box.x1 || x1 > box.x2 || z2 < box.z1 || z1 > box.z2);
      const polyIn = (p) => {
        if (!box) return true;
        let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
        for (let i = 0; i < p.length; i += 2) {
          if (p[i] < a) a = p[i];
          if (p[i] > b) b = p[i];
          if (p[i + 1] < c) c = p[i + 1];
          if (p[i + 1] > d) d = p[i + 1];
        }
        return inBox(a, c, b, d);
      };
      const roadIn = (r) => !box || r.pts.some((p) => inBox(p[0], p[1], p[0], p[1])) || inBox(Math.min(r.pts[0][0], r.pts[r.pts.length - 1][0]), Math.min(r.pts[0][1], r.pts[r.pts.length - 1][1]), Math.max(r.pts[0][0], r.pts[r.pts.length - 1][0]), Math.max(r.pts[0][1], r.pts[r.pts.length - 1][1]));
      const X = (x) => (x + E) * S, Z = (z) => (z + E) * S;
      g.fillStyle = '#8f9d63';
      g.fillRect(0, 0, 2 * E * S, 2 * E * S);
      const poly = (p, fill, stroke) => {
        g.beginPath();
        g.moveTo(X(p[0]), Z(p[1]));
        for (let i = 2; i < p.length; i += 2) g.lineTo(X(p[i]), Z(p[i + 1]));
        g.closePath();
        g.fillStyle = fill;
        g.fill();
        if (stroke) {
          g.strokeStyle = stroke;
          g.lineWidth = 1;
          g.stroke();
        }
      };
      for (const a of areaPolys) {
        const st = AREA_STYLE[a.k];
        if (++n % 60 === 0) yield n;
        if (st && polyIn(a.p)) poly(a.p, st[0]);
      }
      for (const P of W.lakes || []) if (polyIn(P.flat())) poly(P.flat(), '#7db7d6');
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const pass of ['walk', 'road']) {
        for (const r of roads) {
          if (pass === 'walk' && r.cls === 'path') continue;
          if (++n % 60 === 0) yield n;
          if (!roadIn(r)) continue;
          g.strokeStyle = pass === 'walk' ? '#c9c1b2' : r.cls === 'major' ? '#f2f2f2' : r.cls === 'path' ? '#d8cdb5' : '#e2e2e2';
          g.lineWidth = (pass === 'walk' ? r.w + 5 : r.w) * S;
          g.beginPath();
          g.moveTo(X(r.pts[0][0]), Z(r.pts[0][1]));
          for (const p of r.pts) g.lineTo(X(p[0]), Z(p[1]));
          g.stroke();
        }
      }
      for (const b of B) {
        if (++n % 240 === 0) yield n;
        if (inBox(b.minx, b.minz, b.maxx, b.maxz)) poly(b.p, b.land ? '#d9a441' : b.office ? '#9fb1c2' : '#c9b99d', 'rgba(60,50,40,0.5)');
      }
      poly(chB.p, '#3b6fd8', '#ffd23f');
    };
    // סוג השטח בנקודה (פארק, מגרש משחקים, בית ספר...) — לקולות העיר
    for (const a of areaPolys)
      if (!a.bb) {
        a.bb = [1e9, 1e9, -1e9, -1e9];
        for (let i = 0; i < a.p.length; i += 2) {
          a.bb[0] = Math.min(a.bb[0], a.p[i]);
          a.bb[1] = Math.min(a.bb[1], a.p[i + 1]);
          a.bb[2] = Math.max(a.bb[2], a.p[i]);
          a.bb[3] = Math.max(a.bb[3], a.p[i + 1]);
        }
      }
    W.areaAt = function (x, z) {
      for (const a of areaPolys) {
        const b = a.bb;
        if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
        let inside = false;
        for (let i = 0, j = a.p.length - 2; i < a.p.length; j = i, i += 2) {
          const xi = a.p[i], zi = a.p[i + 1], xj = a.p[j], zj = a.p[j + 1];
          if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
        }
        if (inside) return a.k;
      }
      return null;
    };
    W.locationName = function (x, z) {
      for (const p of W.places) if (Math.hypot(x - p.x, z - p.z) < p.r) return [p.he, p.en];
      const r = nearestRoad(x, z, 40, (o) => !!o.rd.name);
      if (r && r.d < 30) return [r.seg.rd.name, r.seg.rd.ne || W.cityEn];
      return [W.cityName, W.cityEn];
    };

    // ================= יום, לילה ותנועה =================
    const cloudTex = G.canvasTex(64, 64, (g) => {
      g.clearRect(0, 0, 64, 64);
      for (let i = 0; i < 9; i++) {
        const cx = rnd() * 64, cy = rnd() * 64, r = 6 + rnd() * 12;
        for (const ox of [-64, 0, 64])
          for (const oy of [-64, 0, 64]) {
            const gr = g.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r);
            gr.addColorStop(0, 'rgba(10,20,40,0.9)');
            gr.addColorStop(1, 'rgba(10,20,40,0)');
            g.fillStyle = gr;
            g.fillRect(cx + ox - r, cy + oy - r, r * 2, r * 2);
          }
      }
    }, true, true);
    cloudTex.repeat.set(10, 10);
    const cloudMat = new T.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.15, depthWrite: false });
    const clouds = new T.Mesh(new T.PlaneGeometry(GS, GS), cloudMat);
    cloudTex.repeat.set(GS / 160, GS / 160);
    clouds.rotation.x = -Math.PI / 2;
    clouds.position.y = 0.1;
    clouds.renderOrder = 1;
    scene.add(clouds);
    const dayBulb = new T.Color(0xc9c9c9), nightBulb = new T.Color(0xffffff).multiplyScalar(1.6);
    W.setNight = function (n) {
      if (BL) BL.material().emissiveIntensity = n * 0.9;
      wallRes.emissiveIntensity = wallStone.emissiveIntensity = wallOff.emissiveIntensity = n * 0.9;
      for (const s of shopFronts) s.emissiveIntensity = n * 0.8;
      bulbMat.color.copy(dayBulb).lerp(nightBulb, n);
      glowMat.opacity = n * 0.62;
      if (W.landmarks) W.landmarks.night(n);
      cloudMat.opacity = 0.15 * (1 - n);
      for (const m of W.litSigns) m.emissiveIntensity = 0.3 + n * 0.7;
    };
    let streamF = 0, streamed = false;
    // מגרש האצטדיון מכוסח: בלי עשב גבוה
    const mown = W.cityId === 'pt' ? (W.play || []).filter((a) => a.k === 'pitch' && a.A > 8000) : [];
    const grass = ST ? ST.grass(scene, (x, z) => W.isGrass(x, z) && !mown.some((a) => x > a.x1 && x < a.x2 && z > a.z1 && z < a.z2 && pip(x, z, a.p))) : null;
    // רמת איכות (js/perf.js): מרחק האופק והדשא התלת־ממדי
    W.setQuality = function (q) {
      W.R_FAR = Math.min(q.far, wideScreen ? 850 : 480);
      if (grass) grass.mesh.visible = !!q.grass;
    };
    W.update = function (t) {
      cloudTex.offset.set(t * 0.0012, t * 0.0006);
      if (W.landmarks) W.landmarks.update(t);
      if (grass && grass.mesh.visible && W.fx !== undefined) grass(W.fx, W.fz);
      // המשחק מעדכן את W.fx/W.fz (מרכז המצלמה); בפעם הראשונה בונים הכול בבת אחת
      if (W.fx !== undefined && (!streamed || ++streamF % (W.tileBusy() ? 1 : 6) === 0)) {
        W.stream(W.fx, W.fz, !streamed);
        streamed = true;
      }
    };
    if (LM && SX)
      W.landmarks = LM.build({
        W, scene, dMat, gableMat, glowMat, bulbMat, sign, inst, addSeg, nearestRoad, tree: addTree, tileAt,
        free: (x, z, r) => isFree(x, z, r) && !keepPts().some((p) => Math.hypot(p.x - x, p.z - z) < 1.6),
        hard: (p) => gridAdd(cellItem({ t: 5, p }), Math.min(p[0], p[2], p[4], p[6]), Math.min(p[1], p[3], p[5], p[7]), Math.max(p[0], p[2], p[4], p[6]), Math.max(p[1], p[3], p[5], p[7])),
        // מפנה עצים (ואם צריך גם ריהוט רחוב) מהמקום של נקודת ציון, עם ההתנגשות שלהם. tall — רק עצים
        clearZone(x, z, r, tall) {
          for (let i = Math.floor((x - r) / TILE); i <= Math.floor((x + r) / TILE); i++) for (let j = Math.floor((z - r) / TILE); j <= Math.floor((z + r) / TILE); j++) {
            const t = tiles.get(i + ',' + j), out = (a, X, Z) => a.filter((q) => {
              const px = X ? q[X] : q[0], pz = Z ? q[Z] : q[1];
              if (Math.hypot(px - x, pz - z) > r) return true;
              near(px - 0.1, pz - 0.1, px + 0.1, pz + 0.1, (o) => { if (o.t === 1 && Math.hypot(o.x - px, o.z - pz) < 0.05) o.x = 1e6; });
              return false;
            });
            if (!t) continue;
            for (const k of tall ? ['trees', 'palms'] : ['trees', 'palms', 'bench', 'bin', 'dump', 'lamps']) t[k] = out(t[k]);
            if (tall) continue;
            if (t.pk) t.pk = out(t.pk.filter((q) => q.x !== undefined), 'x', 'z').concat(t.pk.filter((q) => q.x === undefined));
            if (t.pkB) t.pkB = t.pkB.filter((q) => Math.hypot(q[0] - x, q[1] - z) > r);
            W.lamps = W.lamps.filter((q) => q[3] || Math.hypot(q[0] - x, q[1] - z) > r);
          }
        },
      });
    return W;
  };
})();
