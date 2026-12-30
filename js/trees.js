// עצים, דקלים ושיחים: שלד ענפים שנבנה בקוד, ועליו ענפי עלים וקליפה מצולמים (data/treetex.js, נבנה ב־tools/treetex.py).
// לכל סוג שני דגמים: מלא מקרוב, ודליל לצל ולמרחק. קריאת ציור אחת לכל סוג באריח.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const low = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const wind = { value: 0 };

  // ---------- הטקסטורות המצולמות (הפענוח ברקע; עד אז העלים שקופים) ----------
  const TX = window.TREETEX || {}, S = low ? 1024 : 2048;
  const dtex = (w, fill) => {
    const t = new T.DataTexture(new Uint8Array(w * w * 4).fill(fill), w, w, T.RGBAFormat);
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = low ? 2 : 8;
    t.needsUpdate = true;
    return t;
  };
  const leafT = dtex(S, 0), barkT = dtex(512, 120), palmT = dtex(512, 120);
  for (const t of [barkT, palmT]) t.wrapS = t.wrapT = T.RepeatWrapping;
  const pixels = (src, w) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = w;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0, w, w);
      ok(g.getImageData(0, 0, w, w).data);
    };
    im.onerror = () => ok(null);
    im.src = src || '';
  });
  if (TX.col) {
    Promise.all([pixels(TX.col, S), pixels(TX.a, S)]).then(([c, a]) => {
      if (!c || !a) return;
      const d = leafT.image.data;
      for (let i = 0; i < d.length; i += 4) { d[i] = c[i]; d[i + 1] = c[i + 1]; d[i + 2] = c[i + 2]; d[i + 3] = a[i]; }
      leafT.needsUpdate = true;
      delete window.TREETEX;
    });
    for (const [k, t] of [['bark', barkT], ['palm', palmT]]) pixels(TX[k], 512).then((c) => { if (c) { t.image.data.set(c); t.needsUpdate = true; } });
  }

  // ---------- בונה גאומטריה ----------
  function Buf() {
    return { p: [], n: [], u: [], c: [], k: [] };
  }
  const V = (x, y, z) => new T.Vector3(x, y, z);
  // paint: ‏1 עלים, 0 קליפה, ‎-1 קליפת דקל
  function vert(b, p, n, u, v, c, paint) {
    b.p.push(p.x, p.y, p.z);
    b.n.push(n.x, n.y, n.z);
    b.u.push(u, v);
    b.c.push(c.r, c.g, c.b);
    b.k.push(paint);
  }
  // צינור לאורך נקודות; rep = כמה פעמים הקליפה מקיפה את הגזע
  function tube(b, pts, rads, seg, tint, rep, paint) {
    let s = V(1, 0, 0.01);
    const rings = pts.map((p, i) => {
      const d = V(0, 0, 0).subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      s = s.clone().addScaledVector(d, -s.dot(d)).normalize();
      const t = d.clone().cross(s), out = [];
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a));
        out.push({ n, p: p.clone().addScaledVector(n, rads[i]) });
      }
      return out;
    });
    let len = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const v0 = len * 0.62, v1 = (len += pts[i].distanceTo(pts[i + 1])) * 0.62;
      for (let k = 0; k < seg; k++) {
        const q = [[rings[i][k], k, v0], [rings[i][k + 1], k + 1, v0], [rings[i + 1][k + 1], k + 1, v1], [rings[i + 1][k], k, v1]];
        for (const o of [0, 1, 2, 0, 2, 3]) vert(b, q[o][0].p, q[o][0].n, (q[o][1] / seg) * rep, q[o][2], tint, paint || 0);
      }
    }
  }
  const TILE = { ficus: [0, 0, 0.5], ash: [0.5, 0, 0.5], olive: [0, 0.5, 0.5], flower: [0.5, 0.75, 0.25], spike: [0.75, 0.75, 0.25] };
  // ענף עלים: משטח שיוצא מ־pos לכיוון dir, מתקפל מעט לאורך השדרה ונשמט בקצה
  function spray(b, pos, dir, size, tile, col, core, r, flat) {
    const up = V(r() - 0.5, 1 + r() * 0.6, r() - 0.5), side = dir.clone().cross(up).normalize(), nrm = side.clone().cross(dir).normalize();
    const [tu, tv, ts] = TILE[tile], w = size * (tile === 'spike' ? 0.42 : 0.5), wu = tile === 'spike' ? 0.42 : 0.5, rows = flat ? 1 : 2, cols = flat ? [-1, 1] : [-1, 0, 1];
    const at = (x, t) => {
      const p = pos.clone().addScaledVector(dir, size * t).addScaledVector(side, x * w).addScaledVector(nrm, flat ? 0 : -0.16 * size * Math.abs(x) - 0.13 * size * t * t);
      const n = p.clone().sub(core).normalize().multiplyScalar(0.72).addScaledVector(nrm, nrm.dot(p.clone().sub(core)) < 0 ? -0.3 : 0.3).add(V(0, 0.28, 0)).normalize();
      return [p, n, tu + (0.5 + x * wu * 0.985) * ts, tv + (1 - t * 0.99 - 0.004) * ts];
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols.length - 1; i++) {
      const q = [at(cols[i], j / rows), at(cols[i + 1], j / rows), at(cols[i + 1], (j + 1) / rows), at(cols[i], (j + 1) / rows)];
      for (const o of [0, 1, 2, 0, 2, 3]) vert(b, q[o][0], q[o][1], q[o][2], q[o][3], col, 1);
    }
  }
  function finish(b) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
    g.setAttribute('aPaint', new T.Float32BufferAttribute(b.k, 1));
    g.computeBoundingSphere();
    return g;
  }
  // o: seed, h (גובה הגזע), R (רדיוס הצמרת), flat (גובה הצמרת ביחס לרוחב), tile, n (ענפי עלים), size, limbs, open (כמה פתוחה), flower/bloom
  // lt: הדגם הדליל — אותו עץ, שליש מהענפים וגדולים יותר
  function tree(o, lt) {
    const r = G.rng(o.seed), b = Buf(), bark = new T.Color(o.bark || '#ffffff'), bend = (r() - 0.5) * 0.4, bz = (r() - 0.5) * 0.4, seg = lt ? 5 : low ? 8 : 11;
    const top = V(bend, o.h, bz), H = o.R * o.flat, core = V(bend, o.h + H * 0.62, bz), tr = o.trunk || 0.17;
    tube(b, lt ? [V(0, -0.05, 0), V(bend * 0.6, o.h * 0.6, bz * 0.6), top] : [V(0, -0.05, 0), V(bend * 0.04, 0.16, bz * 0.04), V(bend * 0.12, 0.5, bz * 0.1), V(bend * 0.7, o.h * 0.6, bz * 0.45), top], lt ? [tr * 1.25, tr * 0.95, tr * 0.8] : [tr * 1.75, tr * 1.28, tr * 1.05, tr * 0.92, tr * 0.86], seg, bark, 1);
    // ענפים ראשיים, כל אחד נושא גוש צמרת משלו
    const nl = o.limbs || 6, L = [];
    for (let i = 0; i <= nl; i++) {
      const lead = i === nl, a = (i / nl) * 6.28 + (r() - 0.5) * 0.7, d = lead ? 0.12 : 0.5 + r() * 0.14, y = lead ? 0.62 : -0.12 + r() * 0.42;
      const e = V(core.x + Math.cos(a) * d * o.R, core.y + y * H, core.z + Math.sin(a) * d * o.R), s = top.clone().add(V(0, -0.1 - r() * o.h * 0.16, 0)), m = s.clone().lerp(e, 0.5).add(V((r() - 0.5) * 0.3, (lead ? 0 : -0.1) + r() * 0.16, (r() - 0.5) * 0.3));
      if (!lt) tube(b, [s, s.clone().lerp(m, 0.55).add(V(0, -0.04, 0)), m, e], [tr * 0.62, tr * 0.5, tr * 0.36, tr * 0.16], low ? 4 : 6, bark, 0.5);
      L.push({ e, m, k: 0.86 + r() * 0.3 });
    }
    const n = lt ? o.n : Math.round(o.n * (low ? 0.62 : 1)), col = new T.Color(), tint = new T.Color(o.tint || '#ffffff'), fl = new T.Color(o.flower || '#fff'), big = lt ? 1.55 : low ? 1.2 : 1;
    for (let i = 0; i < n; i++) {
      // נקודות מפוזרות שווה על פני הצמרת; תחתית הצמרת פתוחה, והעומק משתנה
      const y = 1 - ((i + 0.5) / n) * 1.62, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(Math.max(0, 1 - y * y)), dep = i % 4 === 3 ? 0.42 + r() * 0.2 : 0.8 + r() * 0.24;
      const out = V(Math.cos(a) * q, y, Math.sin(a) * q);
      let best = L[0], bd = 1e9;
      const p0 = V(core.x + out.x * o.R, core.y + out.y * H, core.z + out.z * o.R);
      for (const l of L) { const d = l.e.distanceToSquared(p0); if (d < bd) { bd = d; best = l; } }
      const sz = o.size * (0.84 + r() * 0.34) * big, tip = V(core.x + out.x * o.R * dep * best.k, core.y + out.y * H * dep * best.k, core.z + out.z * o.R * dep * best.k);
      const dir = out.clone().multiply(V(1, 0.75, 1)).add(V((r() - 0.5) * 0.75, 0.34 - (o.droop || 0) + (r() - 0.5) * 0.4, (r() - 0.5) * 0.75)).normalize(), base = tip.clone().addScaledVector(dir, -sz * 0.72);
      const bl = o.flower && dep > 0.7 && r() < o.bloom && y > -0.5, ht = G.clamp((tip.y - (core.y - H * 0.7)) / (H * 1.7), 0, 1), lum = (0.50 + 0.5 * ht) * (dep < 0.7 ? 0.62 : 1) * (0.88 + r() * 0.24);
      const keep = !lt || i % 3 === 0;
      if (keep) spray(b, base, dir, bl ? sz * 0.86 : sz, bl ? o.ft || 'flower' : o.tile, col.copy(bl ? fl : tint).multiplyScalar(bl ? 0.72 + lum * 0.4 : lum * 1.12), core, r, lt);
      else r(), r(), r();
      if (!lt && i % (low ? 4 : 2) === 0) { const s = best.m.clone().lerp(best.e, 0.25 + r() * 0.75); tube(b, [s, s.clone().lerp(base, 0.55).add(V(0, 0.06, 0)), base], [tr * 0.17, tr * 0.12, tr * 0.07], 3, bark, 0.2); }
    }
    return finish(b);
  }
  function palm(o, lt) {
    const r = G.rng(o.seed), b = Buf(), white = new T.Color(o.bark || '#e9dcc6'), H = o.h, bx = o.bend;
    const at = (f) => V(bx * f * f, H * f, bx * 0.4 * f * f);
    if (lt) tube(b, [at(0), at(0.5), at(1)], [0.27, 0.2, 0.2], 5, white, 2, -1);
    else tube(b, [at(0), at(0.03), at(0.1), at(0.35), at(0.7), at(0.94), at(1), at(1.035)], [0.4, 0.3, 0.235, 0.21, 0.195, 0.215, 0.27, 0.1], low ? 9 : 13, white, 2, -1);
    const top = at(1), c0 = new T.Color(), N = lt ? Math.round(o.fronds * 0.5) : low ? Math.round(o.fronds * 0.72) : o.fronds, seg = lt ? 3 : low ? 4 : 6;
    for (let i = 0; i < N; i++) {
      const f = i / N, a = i * 2.39996 + r() * 0.3, dead = f > 0.93, up = 1.32 - f * 1.85 + (r() - 0.5) * 0.16, Lf = o.L * (0.86 + r() * 0.22) * (dead ? 0.75 : 1), w = lt ? 0.95 : 0.74, dx = Math.cos(a), dz = Math.sin(a), side = V(-dz, 0, dx);
      c0.set(dead ? '#d2a860' : '#ffffff').multiplyScalar((1.24 - f * 0.46) * (0.92 + r() * 0.16));
      const P = [];
      let p = top.clone(), ang = up;
      for (let k = 0; k <= seg; k++) {
        P.push([p.clone(), ang]);
        p.add(V(dx * Math.cos(ang), Math.sin(ang), dz * Math.cos(ang)).multiplyScalar(Lf / seg));
        ang -= ((0.3 + 0.16 * (k / seg) * 4) * 4.6) / seg / 1.75;
      }
      const fold = 0.3 + r() * 0.3;
      for (let k = 0; k < seg; k++)
        for (const s of [1, -1]) {
          const mk = (j, e) => {
            const [q, an] = P[j], n = V(-dx * Math.sin(an), Math.cos(an), -dz * Math.sin(an));
            return [q.clone().addScaledVector(side, s * e * w).addScaledVector(n, -e * w * fold), n.clone().addScaledVector(side, s * 0.45).add(V(0, 0.3, 0)).normalize(), 0.5 + (j / seg) * 0.498, 0.625 + s * e * 0.123];
          };
          const q = [mk(k, 0), mk(k, 1), mk(k + 1, 1), mk(k + 1, 0)];
          for (const oo of [0, 1, 2, 0, 2, 3]) vert(b, q[oo][0], q[oo][1], q[oo][2], q[oo][3], c0, 1);
        }
    }
    return finish(b);
  }
  function bush(flower) {
    const r = G.rng(flower ? 501 : 77), b = Buf(), col = new T.Color(), core = V(0, 0.05, 0), N = low ? 13 : 24;
    for (let i = 0; i < N; i++) {
      const y = 1 - ((i + 0.5) / N) * 0.95, a = i * 2.39996, q = Math.sqrt(1 - y * y), out = V(Math.cos(a) * q, y * 0.8, Math.sin(a) * q), dir = out.clone().add(V((r() - 0.5) * 0.5, 0.45, (r() - 0.5) * 0.5)).normalize();
      const bl = flower && r() < 0.36, sz = (low ? 0.62 : 0.54) * (0.85 + r() * 0.3), tip = V(out.x * 0.72, 0.12 + out.y * 0.82, out.z * 0.66);
      col.set(bl ? flower : '#ffffff').multiplyScalar((0.6 + 0.5 * y) * (0.88 + r() * 0.24));
      spray(b, tip.addScaledVector(dir, -sz * 0.8), dir, sz, bl ? 'flower' : i % 4 ? 'ficus' : 'ash', col, core, r, low);
    }
    return finish(b);
  }

  const SPEC = {
    // פיקוס: צמרת מלאה וכהה
    ficusA: (q) => tree({ seed: 11, h: 2.3, R: 2.25, flat: 0.92, tile: 'ficus', n: 156, size: 1.00, limbs: 6, trunk: 0.2, bark: '#d8d2c8', tint: '#f4f8ea' }, q),
    ficusB: (q) => tree({ seed: 23, h: 2.6, R: 2.0, flat: 1.2, tile: 'ficus', n: 144, size: 0.96, limbs: 5, trunk: 0.17, bark: '#d8d2c8', tint: '#fffbe6' }, q),
    olive: (q) => tree({ seed: 37, h: 1.7, R: 1.95, flat: 0.88, tile: 'olive', n: 138, size: 0.84, limbs: 7, trunk: 0.21, bark: '#dcd6ca', tint: '#ffffff' }, q),
    carob: (q) => tree({ seed: 41, h: 2.2, R: 2.4, flat: 0.78, tile: 'ash', n: 156, size: 1.00, limbs: 7, trunk: 0.21, bark: '#c9b8a4', tint: '#c6d2b4' }, q),
    // מכנף: ענפים נוטים מטה, ירוק בהיר
    ash: (q) => tree({ seed: 47, h: 2.7, R: 2.15, flat: 1.02, tile: 'ash', n: 132, size: 1.08, limbs: 6, trunk: 0.18, bark: '#ddd6cc', tint: '#ffffff', droop: 0.42 }, q),
    // סיגלון: פריחה סגולה
    sigalon: (q) => tree({ seed: 59, h: 2.6, R: 2.2, flat: 0.86, tile: 'ash', n: 138, size: 0.96, limbs: 6, trunk: 0.16, bark: '#cfc6ba', tint: '#f4ffe0', flower: '#a48ae6', bloom: 0.55, ft: 'spike' }, q),
    bougain: (q) => tree({ seed: 67, h: 1.9, R: 1.75, flat: 1.0, tile: 'ficus', n: 126, size: 0.84, limbs: 5, trunk: 0.13, bark: '#cbbca8', tint: '#f4f8ea', flower: '#ea4f9a', bloom: 0.5, droop: 0.2 }, q),
    palmA: (q) => palm({ seed: 71, h: 5.8, bend: 0.35, fronds: 34, L: 2.9 }, q),
    palmB: (q) => palm({ seed: 83, h: 6.6, bend: -0.5, fronds: 30, L: 2.6 }, q),
  };
  const cache = {}, liteC = {};
  const geo = (k) => cache[k] || (cache[k] = G.GLSL.weld(SPEC[k] ? SPEC[k](false) : bush(k.slice(4))));
  // גרסה דלילה — לצל ולעצים רחוקים
  const lite = (k) => liteC[k] || (liteC[k] = G.GLSL.weld(SPEC[k](true)));

  let mat = null;
  G.NAT = {
    lite,
    wind,
    trees: ['ficusA', 'ficusB', 'carob', 'olive', 'ash', 'sigalon', 'ficusB', 'bougain', 'ash'],
    palms: ['palmA', 'palmB'],
    geo,
    bush: (flower) => geo('bush' + flower),
    litter: () => cache.litter || (cache.litter = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
    litterMat() {
      if (cache.litterMat) return cache.litterMat;
      const tx = G.canvasTex(512, 512, (g) => {
        const r = G.rng(4242);
        g.clearRect(0, 0, 512, 512);
        for (let i = 0; i < 300; i++) {
          const a = r() * 6.28, d = Math.pow(r(), 0.7) * 238, l = 2.8 + r() * 2.6, w = 1.1 + r() * 1.1, k = 120 + r() * 135;
          g.save();
          g.translate(256 + Math.cos(a) * d, 256 + Math.sin(a) * d);
          g.rotate(r() * 6.28);
          g.fillStyle = 'rgb(' + [k, k * (0.86 + r() * 0.14), k * (0.72 + r() * 0.28)].map((v) => v | 0).join(',') + ')';
          g.beginPath();
          g.moveTo(-l, 0);
          g.quadraticCurveTo(0, -w * 1.6, l, 0);
          g.quadraticCurveTo(0, w * 1.6, -l, 0);
          g.fill();
          g.restore();
        }
      }, false, true);
      return (cache.litterMat = new T.MeshLambertMaterial({ map: tx, alphaTest: 0.35, transparent: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    },
    mat() {
      if (mat) return mat;
      mat = new T.MeshLambertMaterial({ vertexColors: true, map: leafT, alphaTest: 0.4, side: T.DoubleSide });
      const U = G.STREET ? G.STREET.U : null;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uWind = wind;
        sh.uniforms.uBark = { value: barkT };
        sh.uniforms.uBarkP = { value: palmT };
        if (U) Object.assign(sh.uniforms, { uSunV: U.uSunV, uSunC: U.uSunC });
        sh.vertexShader = 'attribute float aPaint;\nuniform float uWind;\nvarying float vLeaf;\nvarying vec3 vTW;\nvarying vec2 vBU;\n' + sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vLeaf = aPaint; vBU = uv; float lf = max(aPaint, 0.0);
          #ifdef USE_INSTANCING
            vec2 wp = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
            float wh = max(position.y - 0.6, 0.0);
            float ws = sin(uWind * 1.3 + wp.x * 0.31 + wp.y * 0.17) + 0.45 * sin(uWind * 2.9 + wp.x * 0.07 - wp.y * 0.13);
            transformed.xz += vec2(1.0, 0.55) * ws * wh * wh * 0.004;
            transformed.y += lf * 0.022 * sin(uWind * 3.7 + position.x * 3.1 + position.z * 2.3 + wp.x);
          #endif`
        ).replace('#include <project_vertex>', `#include <project_vertex>
          vec4 tw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            tw = instanceMatrix * tw;
          #endif
          vTW = (modelMatrix * tw).xyz;`
        ).replace(
          '#include <color_vertex>',
          `#if defined( USE_COLOR )
            vColor = vec3( 1.0 );
            vColor.xyz *= color.xyz;
          #endif
          #ifdef USE_INSTANCING_COLOR
            vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, max(aPaint, 0.0) );
          #endif`
        );
        sh.fragmentShader = 'vec3 stCam() { return -(vec4(viewMatrix[3].xyz, 0.0) * viewMatrix).xyz; }\n#define cameraPosition stCam()\n' + 'varying float vLeaf;\nvarying vec3 vTW;\nvarying vec2 vBU;\nuniform sampler2D uBark, uBarkP;\n' + (U ? 'uniform vec3 uSunV, uSunC;\n' : '') + sh.fragmentShader
          // גזע וענפים: קליפה מצולמת
          .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 bkA = texture2D(uBark, vBU).rgb, bkB = texture2D(uBarkP, vBU).rgb;\nif (vLeaf < 0.5) diffuseColor = vec4(diffuse * (vLeaf < -0.5 ? bkB : bkA), 1.0);')
          // קצה עלה חד בכל מרחק, ועלווה שלא ״נעלמת״ מרחוק
          .replace('#include <alphatest_fragment>', 'float aw = max(fwidth(diffuseColor.a), 0.001);\nif (vLeaf > 0.5) {\n            // מרחוק הטקסטורה נמרחת: מרקם בגודל עלה שומר על צמרת מנומרת ועל רווחי שמיים\n            float lz = vn(vBU * 150.0) * 0.6 + vn(vBU * 310.0 + 7.0) * 0.4, far = smoothstep(0.02, 0.10, aw);\n            diffuseColor.a -= far * 0.42 * smoothstep(0.62, 0.30, lz); diffuseColor.rgb *= 0.72 + 0.62 * lz;\n          }\n          diffuseColor.a = clamp((diffuseColor.a - 0.42) / aw + 0.5, 0.0, 1.0);\n#include <alphatest_fragment>')
          // נורמל כדורי משני צדי הכרטיס
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
        // אור שעובר דרך העלים כשמסתכלים לכיוון השמש
        if (U) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `if (!isOrthographic) { vec3 tv = normalize(vTW - cameraPosition), tn = inverseTransformDirection(normal, viewMatrix); float sv = max(dot(tv, uSunV), 0.0), bl = pow(sv, 4.0) * 0.55 + 0.42 * max(-dot(tn, uSunV), 0.0) * (0.35 + 0.65 * sv);
          float lv = vn(vTW.xz * 1.9 + vTW.y * 1.3);
          gl_FragColor.rgb *= mix(vec3(1.0), mix(vec3(0.80, 0.86, 0.78), vec3(1.16, 1.12, 0.86), lv), max(vLeaf, 0.0));
          gl_FragColor.rgb += diffuseColor.rgb * vec3(1.05, 1.1, 0.38) * uSunC * bl * (0.55 + 0.9 * lv) * max(vLeaf, 0.0); }
#include <fog_fragment>`);
      };
      mat.customProgramCacheKey = () => 'natLeaf';
      return mat;
    },
  };
})();
