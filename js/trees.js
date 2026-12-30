// עצים, דקלים ושיחים עם עלווה אמיתית: אשכולות עלים מצוירים (אלפא) על ענפים, הכול בקוד ובלי קבצים.
// מחליף את המודלים הזוויתיים. עץ שלם הוא כ־300 משולשים וקריאת ציור אחת לכל סוג באריח.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const low = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const wind = { value: 0 };

  // ---------- אטלס: עלים רחבים | עלים צרים / כף דקל | קליפה, קליפת דקל, פרחים ----------
  let tex = null;
  function atlas() {
    if (tex) return tex;
    const S = low ? 512 : 1024, H = 512, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d', { willReadFrequently: true }), r = G.rng(1234);
    g.scale(S / 1024, S / 1024);
    const leaf = (x, y, a, L, w, col) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(L * 0.45, -w, L, 0);
      g.quadraticCurveTo(L * 0.45, w, 0, 0);
      g.fill();
      g.strokeStyle = 'rgba(235,245,190,.28)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(L * 0.08, 0);
      g.lineTo(L * 0.9, 0);
      g.stroke();
      g.restore();
    };
    const hsl = (h, s, l) => 'hsl(' + h + ',' + s + '%,' + l + '%)';
    // אשכול: ענפים מהמרכז ועלים לאורכם, כהים מאחור ובהירים מלפנים
    const cluster = (cx, cy, R, n, L, w, hue, sat, lit) => {
      g.strokeStyle = '#4a3a26';
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 6.28 + r() * 0.5;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(cx, cy);
        g.quadraticCurveTo(cx + Math.cos(a) * R * 0.5, cy + Math.sin(a) * R * 0.5 - 14, cx + Math.cos(a + 0.2) * R * 0.82, cy + Math.sin(a + 0.2) * R * 0.82);
        g.stroke();
      }
      for (let i = 0; i < n; i++) {
        const f = i / n, d = Math.sqrt(r()) * (R - L * 0.75), a = r() * 6.28, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        leaf(x, y, a + (r() - 0.5) * 2.2, L * (0.7 + r() * 0.5), w * (0.8 + r() * 0.4), hsl(hue + (r() - 0.5) * 16, sat, lit * (0.55 + 0.55 * f) + r() * 7));
      }
    };
    cluster(256, 256, 246, 420, 54, 17, 100, 33, 33);
    cluster(768, 256, 246, 760, 42, 6, 92, 24, 38);
    // כף דקל: שדרה מרכזית משמאל לימין ועלעלים משני הצדדים
    const cy = H + 256;
    for (let i = 0; i < 74; i++) {
      const f = i / 73, x = 14 + f * 470, len = 235 * Math.pow(Math.sin(Math.min(1, f * 1.35 + 0.16) * 1.57), 1) * (1 - 0.72 * f * f);
      for (const s of [1, -1]) leaf(x, cy, s * (1.12 - 0.62 * f) + (r() - 0.5) * 0.1, len * (0.92 + r() * 0.1), 7.5, hsl(88 + (r() - 0.5) * 12, 38, 30 + r() * 14));
    }
    g.strokeStyle = '#9aa05a';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(0, cy);
    g.lineTo(486, cy);
    g.stroke();
    // קליפת עץ
    g.fillStyle = '#7a6750';
    g.fillRect(512, 512, 128, 512);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(48,36,24,.35)' : 'rgba(176,156,128,.25)';
      g.fillRect(512 + r() * 128, 512 + r() * 512, 2 + r() * 4, 14 + r() * 60);
    }
    // קליפת דקל: טבעות
    g.fillStyle = '#8d7a60';
    g.fillRect(640, 512, 128, 512);
    for (let y = 0; y < 512; y += 26) {
      g.fillStyle = 'rgba(52,40,28,.55)';
      g.fillRect(640, 512 + y, 128, 6);
      g.fillStyle = 'rgba(205,186,150,.35)';
      g.fillRect(640, 512 + y + 6, 128, 7);
    }
    // פרחים (לבנים — הצבע מגיע מהקודקודים)
    for (let i = 0; i < 95; i++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 100, x = 896 + Math.cos(a) * d, y = 640 + Math.sin(a) * d, s = 0.72 + 0.28 * (i / 95);
      g.fillStyle = 'rgb(' + [255 * s, 255 * s, 255 * s].map((v) => v | 0).join(',') + ')';
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.ellipse(x + Math.cos(k * 1.256 + a) * 8, y + Math.sin(k * 1.256 + a) * 8, 8, 5.5, k * 1.256 + a, 0, 7);
        g.fill();
      }
      g.fillStyle = '#f6e27a';
      g.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    // שקוף = צבע עלים (בלי שוליים שחורים כשהטקסטורה קטנה מרחוק)
    const d = g.getImageData(0, 0, S, S), p = d.data;
    for (let i = 0; i < p.length; i += 4)
      if (p[i + 3] < 12) {
        const px = ((i / 4) % S) / S, py = ((i / 4 / S) | 0) / S, fl = px > 0.75 && py > 0.5;
        p[i] = fl ? 235 : 72;
        p[i + 1] = fl ? 235 : 94;
        p[i + 2] = fl ? 235 : 42;
      }
    tex = new T.DataTexture(new Uint8Array(p.buffer), S, S, T.RGBAFormat);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // ---------- בונה גאומטריה ----------
  function Buf() {
    return { p: [], n: [], u: [], c: [], k: [] };
  }
  const V = (x, y, z) => new T.Vector3(x, y, z);
  function vert(b, p, n, u, v, c, paint) {
    b.p.push(p.x, p.y, p.z);
    b.n.push(n.x, n.y, n.z);
    b.u.push(u, v);
    b.c.push(c.r, c.g, c.b);
    b.k.push(paint);
  }
  // צינור לאורך נקודות; u0 = עמודת הקליפה באטלס
  function tube(b, pts, rads, seg, u0, tint) {
    const rings = pts.map((p, i) => {
      const d = V(0, 0, 0).subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
      const s = V(1, 0, 0.01).cross(d).normalize(), t = d.clone().cross(s), out = [];
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2, n = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a));
        out.push({ n, p: p.clone().addScaledVector(n, rads[i]) });
      }
      return out;
    });
    let len = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const L = pts[i].distanceTo(pts[i + 1]), v0 = 0.51 + ((len * 0.13) % 0.2), v1 = v0 + Math.min(0.27, L * 0.13);
      len += L;
      for (let k = 0; k < seg; k++) {
        const q = [[rings[i][k], k, v0], [rings[i][k + 1], k + 1, v0], [rings[i + 1][k + 1], k + 1, v1], [rings[i + 1][k], k, v1]];
        for (const o of [0, 2, 1, 0, 3, 2]) vert(b, q[o][0].p, q[o][0].n, u0 + 0.005 + (q[o][1] / seg) * 0.115, q[o][2], tint, 0);
      }
    }
  }
  const TILE = { broad: [0, 0, 0.5], fine: [0.5, 0, 0.5], flower: [0.765, 0.515, 0.22] };
  // כרטיס עלים: מישור מוטה, נורמלים כדוריים סביב מרכז הצמרת — תאורה רכה כמו של עץ מלא
  function card(b, pos, out, size, tile, col, core, r) {
    const nrm = out.clone().add(V(r() - 0.5, r() * 0.7 - 0.2, r() - 0.5).multiplyScalar(1.3)).normalize();
    const s = V(0, 1, 0.02).cross(nrm).normalize(), t = nrm.clone().cross(s), a = r() * 6.28;
    const ex = s.clone().multiplyScalar(Math.cos(a)).addScaledVector(t, Math.sin(a)), ey = nrm.clone().cross(ex);
    const [tu, tv, ts] = TILE[tile], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => {
      const p = pos.clone().addScaledVector(ex, (x * size) / 2).addScaledVector(ey, (y * size) / 2);
      const n = p.clone().sub(core).normalize().add(V(0, 0.35, 0)).normalize();
      return [p, n, tu + ((x + 1) / 2) * ts, tv + ((y + 1) / 2) * ts];
    });
    for (const o of [0, 1, 2, 0, 2, 3]) vert(b, q[o][0], q[o][1], q[o][2], q[o][3], col, 1);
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
  // o: seed, h (גובה הגזע), R (רדיוס הצמרת), flat, tile, tint, flower
  function tree(o) {
    const r = G.rng(o.seed), b = Buf(), bark = new T.Color(o.bark || '#ffffff'), bend = (r() - 0.5) * 0.35, bz = (r() - 0.5) * 0.35;
    const top = V(bend, o.h, bz), core = V(bend, o.h + o.R * o.flat * 0.75, bz);
    tube(b, [V(0, -0.05, 0), V(bend * 0.1, 0.35, bz * 0.1), V(bend * 0.6, o.h * 0.6, bz * 0.6), top], [0.27, 0.18, 0.15, 0.13], 7, 0.5, bark);
    const blobs = [];
    const nb = o.blobs || 6;
    for (let i = 0; i < nb; i++) {
      const a = (i / nb) * 6.28 + r() * 0.7, d = o.R * (0.5 + r() * 0.12), y = core.y + (r() - 0.55) * o.R * o.flat * 0.7;
      blobs.push([V(core.x + Math.cos(a) * d, y, core.z + Math.sin(a) * d), o.R * (0.5 + r() * 0.12)]);
    }
    blobs.push([V(core.x, core.y + o.R * o.flat * 0.5, core.z), o.R * 0.6]);
    blobs.forEach(([p], i) => {
      if (i % 2 && i < nb) return;
      const m = top.clone().lerp(p, 0.55).add(V(0, 0.12, 0));
      tube(b, [top.clone().add(V(0, -0.12, 0)), m, p], [0.1, 0.065, 0.03], 4, 0.5, bark);
    });
    const per = o.cards || 13, col = new T.Color(), tint = new T.Color(o.tint || '#ffffff'), fl = new T.Color(o.flower || '#fff');
    for (const [p, br] of blobs)
      for (let i = 0; i < per; i++) {
        const y = 1 - ((i + 0.5) / per) * 2, a = i * 2.39996 + r(), q = Math.sqrt(1 - y * y), out = V(Math.cos(a) * q, y * o.flat, Math.sin(a) * q);
        const pos = p.clone().addScaledVector(out, br * (0.55 + r() * 0.3));
        const lum = 0.62 + 0.5 * G.clamp((pos.y - (core.y - o.R * o.flat * 0.7)) / (o.R * o.flat * 1.6), 0, 1), blossom = o.flower && r() < (o.bloom || 0.4) && y > -0.4;
        col.copy(blossom ? fl : tint).multiplyScalar(blossom ? 0.75 + lum * 0.25 : lum);
        card(b, pos, out, br * (1.25 + r() * 0.35), blossom ? 'flower' : o.tile, col, core, r);
      }
    return finish(b);
  }
  function palm(o) {
    const r = G.rng(o.seed), b = Buf(), white = new T.Color(1, 1, 1), H = o.h, bx = o.bend;
    const at = (f) => V(bx * f * f, H * f, bx * 0.4 * f * f);
    tube(b, [at(0), at(0.06), at(0.35), at(0.7), at(1)], [0.34, 0.24, 0.2, 0.18, 0.2], 8, 0.625, white);
    const top = at(1), c0 = new T.Color(), N = o.fronds;
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996 + r() * 0.3, f = i / N, up = 1.15 - f * 1.75, L = o.L * (0.88 + r() * 0.2), w = 0.62, dx = Math.cos(a), dz = Math.sin(a), side = V(-dz, 0, dx);
      c0.set(f > 0.9 ? '#c9a45e' : '#ffffff').multiplyScalar(1.18 - f * 0.4);
      const P = [];
      let p = top.clone(), ang = up;
      const seg = 4;
      for (let k = 0; k <= seg; k++) {
        P.push([p.clone(), ang]);
        p.add(V(dx * Math.cos(ang), Math.sin(ang), dz * Math.cos(ang)).multiplyScalar(L / seg));
        ang -= 0.42 + 0.1 * k;
      }
      for (let k = 0; k < seg; k++)
        for (const s of [1, -1]) {
          const mk = (j, e) => {
            const [q, an] = P[j], n = V(-dx * Math.sin(an), Math.cos(an), -dz * Math.sin(an));
            return [q.clone().addScaledVector(side, s * e * w).addScaledVector(n, -e * w * 0.38), n.clone().addScaledVector(side, s * 0.4).add(V(0, 0.4, 0)).normalize(), (j / seg) * 0.49, 0.75 + s * e * 0.24];
          };
          const q = [mk(k, 0), mk(k, 1), mk(k + 1, 1), mk(k + 1, 0)];
          for (const oo of [0, 1, 2, 0, 2, 3]) vert(b, q[oo][0], q[oo][1], q[oo][2], q[oo][3], c0, 1);
        }
    }
    return finish(b);
  }
  function bush(flower) {
    const r = G.rng(flower ? 501 : 77), b = Buf(), col = new T.Color(), core = V(0, 0.15, 0), N = low ? 14 : 22;
    for (let i = 0; i < N; i++) {
      const y = 1 - (i + 0.5) / N, a = i * 2.39996, q = Math.sqrt(1 - y * y), out = V(Math.cos(a) * q, y, Math.sin(a) * q), pos = V(out.x * 0.42, 0.22 + y * 0.42, out.z * 0.36);
      const bl = flower && r() < 0.42;
      col.set(bl ? flower : '#ffffff').multiplyScalar(0.62 + 0.5 * y);
      card(b, pos, out, 0.62, bl ? 'flower' : i % 3 ? 'broad' : 'fine', col, core, r);
    }
    return finish(b);
  }

  const SPEC = {
    ficusA: () => tree({ seed: 11, h: 2.3, R: 2.05, flat: 0.82, tile: 'broad', tint: '#e6f2dc' }),
    ficusB: () => tree({ seed: 23, h: 2.6, R: 1.85, flat: 1.0, tile: 'broad', tint: '#f6ffe0', blobs: 5 }),
    olive: () => tree({ seed: 37, h: 1.9, R: 1.8, flat: 0.8, tile: 'fine', tint: '#eef0e4', bark: '#cfc6b6' }),
    carob: () => tree({ seed: 41, h: 2.2, R: 2.2, flat: 0.68, tile: 'fine', tint: '#cfe6b0', blobs: 7 }),
    // סיגלון: פריחה סגולה
    sigalon: () => tree({ seed: 59, h: 2.5, R: 2.0, flat: 0.75, tile: 'fine', tint: '#e4f4c4', flower: '#a58be0', bloom: 0.55 }),
    bougain: () => tree({ seed: 67, h: 2.0, R: 1.6, flat: 0.9, tile: 'broad', tint: '#eaf6d8', flower: '#f08ab4', bloom: 0.35, blobs: 5 }),
    palmA: () => palm({ seed: 71, h: 5.8, bend: 0.35, fronds: 17, L: 2.7 }),
    palmB: () => palm({ seed: 83, h: 6.6, bend: -0.5, fronds: 15, L: 2.4 }),
  };
  const cache = {};
  const raw = {}, rawGeo = (k) => raw[k] || (raw[k] = SPEC[k] ? SPEC[k]() : bush(k.slice(4)));
  const geo = (k) => cache[k] || (cache[k] = G.GLSL.weld(rawGeo(k)));

  let mat = null;
  // גרסה דלילה: שליש מכרטיסי העלים, גדולים יותר, ובלי ענפים — לצל ולעצים רחוקים
  const liteC = {};
  function lite(k) {
    if (liteC[k]) return liteC[k];
    const g = rawGeo(k), A = g.attributes, pal = /^palm/.test(k), out = {}, take = [];
    let q = 0;
    const n = A.position.count, trunk = pal ? 4 * 8 * 6 : 3 * 7 * 6;
    for (let i = 0; i < n; ) {
      if (A.aPaint.getX(i) < 0.5) { if (i < trunk) take.push([i, 0]); i += 1; continue; }
      if (pal || q % 3 === 0) for (let j = 0; j < 6; j++) take.push([i + j, pal ? 0 : i]);
      q++;
      i += 6;
    }
    for (const a in A) out[a] = [];
    for (const [i, base] of take) {
      for (const a in A) for (let c = 0; c < A[a].itemSize; c++) out[a].push(A[a].getComponent(i, c));
      if (base) for (let c = 0; c < 3; c++) {
        const m = (A.position.getComponent(base, c) + A.position.getComponent(base + 2, c)) / 2, L = out.position.length - 3 + c;
        out.position[L] = m + (out.position[L] - m) * 1.5;
      }
    }
    const r = new T.BufferGeometry();
    for (const a in A) r.setAttribute(a, new T.Float32BufferAttribute(out[a], A[a].itemSize));
    r.computeBoundingSphere();
    return (liteC[k] = G.GLSL.weld(r));
  }
  G.NAT = {
    lite,
    wind,
    trees: ['ficusA', 'ficusB', 'carob', 'olive', 'ficusA', 'sigalon', 'ficusB', 'bougain', 'carob'],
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
      mat = new T.MeshLambertMaterial({ vertexColors: true, map: atlas(), alphaTest: 0.4, side: T.DoubleSide });
      const U = G.STREET ? G.STREET.U : null;
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uWind = wind;
        if (U) Object.assign(sh.uniforms, { uSunV: U.uSunV, uSunC: U.uSunC });
        sh.vertexShader = 'attribute float aPaint;\nuniform float uWind;\nvarying float vLeaf;\nvarying vec3 vTW;\n' + sh.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vLeaf = aPaint;
          #ifdef USE_INSTANCING
            vec2 wp = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
            float wh = max(position.y - 0.6, 0.0);
            float ws = sin(uWind * 1.3 + wp.x * 0.31 + wp.y * 0.17) + 0.45 * sin(uWind * 2.9 + wp.x * 0.07 - wp.y * 0.13);
            transformed.xz += vec2(1.0, 0.55) * ws * wh * wh * 0.004;
            transformed.y += aPaint * 0.022 * sin(uWind * 3.7 + position.x * 3.1 + position.z * 2.3 + wp.x);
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
            vColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, aPaint );
          #endif`
        );
        sh.fragmentShader = 'vec3 stCam() { return -(vec4(viewMatrix[3].xyz, 0.0) * viewMatrix).xyz; }\n#define cameraPosition stCam()\n' + 'varying float vLeaf;\nvarying vec3 vTW;\n' + (U ? 'uniform vec3 uSunV, uSunC;\n' : '') + sh.fragmentShader
          // קצה עלה חד בכל מרחק, ועלווה שלא ״נעלמת״ מרחוק
          .replace('#include <alphatest_fragment>', 'float aw = max(fwidth(diffuseColor.a), 0.001);\ndiffuseColor.a = clamp((diffuseColor.a - 0.38) / aw + 0.5, 0.0, 1.0);\n#include <alphatest_fragment>')
          // נורמל כדורי משני צדי הכרטיס
          .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
        // אור שעובר דרך העלים כשמסתכלים לכיוון השמש
        if (U) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', `if (!isOrthographic) { vec3 tv = normalize(vTW - cameraPosition), tn = inverseTransformDirection(normal, viewMatrix); float sv = max(dot(tv, uSunV), 0.0), bl = pow(sv, 4.0) * 0.5 + 0.30 * max(-dot(tn, uSunV), 0.0) * (0.35 + 0.65 * sv);
          float lv = vn(vTW.xz * 1.9 + vTW.y * 1.3);
          gl_FragColor.rgb *= mix(vec3(1.0), mix(vec3(0.80, 0.86, 0.78), vec3(1.16, 1.12, 0.86), lv), vLeaf);
          if (vLeaf < 0.5) { float bk = vn(vec2(vTW.x * 9.0 + vTW.z * 7.0, vTW.y * 1.3)) * 0.6 + vn(vec2(vTW.x * 31.0 - vTW.z * 27.0, vTW.y * 5.0)) * 0.4; gl_FragColor.rgb *= 0.62 + 0.76 * bk; }
          gl_FragColor.rgb += diffuseColor.rgb * vec3(1.05, 1.1, 0.38) * uSunC * bl * (0.55 + 0.9 * lv) * vLeaf; }
#include <fog_fragment>`);
      };
      mat.customProgramCacheKey = () => 'natLeaf';
      return mat;
    },
  };
})();
