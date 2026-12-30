// מזג אוויר חי: ממטרים במשחק החופשי (לא רק במשימה), השתקפויות של אורות בכביש רטוב, ברקים, וטיפות ומגבים על השמשה.
// ההשתקפויות כאן זולות (משטח אחד שוכב על הכביש לכל אור) ולכן עובדות גם בטלפון; js/game.js מוסיף במחשב חזק גם השתקפות של התמונה עצמה.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const WX = (G.WX = { rain: 0, cloud: 0, flash: 0, mode: 'auto' });
  const ss = (a, b, x) => { const k = G.clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const forced = /[?&]rain=1/.test(location.search);

  // ================= מתי יורד גשם =================
  // לכל יום משחק תוכנית קבועה: בערך יום אחד מכל שניים וחצי יורד ממטר אחד של שתיים־שלוש דקות
  const planOf = (day, city) => {
    const r = G.rng(9137 + day * 613 + city * 71);
    for (let i = 0; i < 3; i++) r();
    return r() < 0.42 ? { h0: 7 + r() * 14, len: 3.6 + r() * 2.6, top: 0.55 + r() * 0.45 } : null;
  };
  let plan = null, key = '', t = 0, amt = 0, told = false, nextFlash = 20, fl = 0;
  // o: hour, day, city (מספר), busy (משימה פעילה), play, inside
  WX.update = function (dt, o) {
    const k = o.day + '|' + o.city;
    if (k !== key) { key = k; plan = planOf(o.day, o.city); told = false; }
    const mode = forced ? 'rain' : WX.mode;
    let want = 0, sky = 0;
    if (mode === 'rain') want = sky = 1;
    else if (mode === 'auto' && plan && !o.busy) {
      const a = o.hour - plan.h0;
      // העננים מתקדרים לפני הטיפה הראשונה ומתפזרים אחרי האחרונה
      sky = ss(-0.7, 0, a) * (1 - ss(plan.len, plan.len + 0.5, a));
      want = a > 0 && a < plan.len ? plan.top : 0;
    }
    t += dt;
    if (want > 0) want *= mode === 'rain' ? 0.86 + 0.14 * Math.sin(t * 0.11) : 0.72 + 0.28 * Math.sin(t * 0.13) * Math.sin(t * 0.047 + 1);
    // קישור או כפתור ״גשם״: מתחיל מיד; ממטר טבעי: מטפטף ומתחזק בהדרגה
    amt += G.clamp(want - amt, -dt * 0.09, dt * (mode === 'rain' ? 0.5 : 0.055));
    WX.rain = amt < 0.004 ? 0 : amt;
    WX.cloud = Math.max(sky, Math.min(1, amt * 1.6));
    if (mode === 'auto' && WX.rain > 0.03 && !told && o.play) { told = true; WX.say && WX.say('מתחיל לטפטף 🌧'); }
    // ברק רחוק ורעם שמגיע אחריו
    fl = Math.max(0, fl - dt * 2.6);
    if (WX.rain > 0.6 && (nextFlash -= dt) <= 0) {
      nextFlash = 24 + Math.random() * 46;
      fl = 1;
      const d = 0.7 + Math.random() * 2.4;
      if (!o.inside) setTimeout(() => G.Audio && G.Audio.thunder && G.Audio.thunder(1.1 - d * 0.25), d * 1000);
    }
    WX.flash = fl > 0 ? fl * fl * (0.55 + 0.45 * Math.sin(fl * 23)) : 0;
  };

  // ================= השתקפות של נורה בכביש רטוב =================
  // הנקודה על הכביש שבה רואים את הנורה, ומסביבה פס שנמתח אל העין — כמו שאספלט מחוספס מורח אור.
  // P מיקום הנורה, C צבע, R רדיוס הנורה במטרים
  WX.VS = `varying vec3 vC; varying vec4 vS; varying vec2 vW;
    vec4 streak(vec3 P, vec3 C, float R, vec2 q, float far) {
      vec2 d = P.xz - cameraPosition.xz; float D = max(length(d), 0.5); vec2 f = d / D; float H = max(cameraPosition.y, 0.6);
      float dm = D * H / (H + P.y), th = atan(H / dm), sg = 0.11;
      float a = H / tan(min(th + sg * 1.7, 1.45)), b = min(H / tan(max(th - sg * 1.2, 0.012)), D * 0.97);
      float al = mix(a, max(b, a + 0.2), q.y + 0.5), w = al * (2.0 * R / D + 0.034);
      vec2 g = cameraPosition.xz + f * al + vec2(f.y, -f.x) * q.x * w;
      vS = vec4(q.x * 2.0, al, H, th); vW = g;
      vC = C * (0.24 + 0.9 * pow(1.0 - sin(th), 3.0)) * (1.0 - smoothstep(far * 0.6, far, D)) * smoothstep(0.8, 3.0, dm);
      return projectionMatrix * viewMatrix * vec4(g.x, 0.13, g.y, 1.0);
    }`;
  WX.FS = `uniform float wet; varying vec3 vC; varying vec4 vS; varying vec2 vW;
    void main() {
      float v = (atan(vS.z / max(vS.y, 0.05)) - vS.w) / 0.11, x = max(1.0 - vS.x * vS.x, 0.0), pn = vn(vW * 0.16) * 0.6 + vn(vW * 0.47) * 0.3 + vn(vW * 1.7) * 0.1;
      float pud = smoothstep(0.55, 0.67, pn), br = 0.45 + 1.1 * vn(vW * 2.3);
      // שלולית: כתם קצר וחד; אספלט: מריחה ארוכה ושבורה
      float k = mix(exp(-v * v * 1.5) * br * 0.75, exp(-v * v * 7.0) * 1.7, pud);
      gl_FragColor = vec4(vC * (x * x * k * smoothstep(0.08, 0.7, wet)), 1.0);
    }`;
  const mat = (vs, uni) => new T.ShaderMaterial({ uniforms: uni, vertexShader: vs, fragmentShader: WX.FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const U = { wet: { value: 0 }, on: { value: 0 } };
  const put = (scene, g, m, ro) => {
    const q = new T.Mesh(g, m);
    q.frustumCulled = false;
    q.visible = false;
    q.renderOrder = ro;
    scene.add(q);
    return q;
  };

  // geo: ההילות של פנסי הרכבים (js/traffic.js) — אותם נתונים, ציור אחד נוסף
  let carM = null;
  WX.cars = function (scene, geo) {
    carM = put(scene, geo, mat(`attribute vec3 aDir, iPos; attribute vec4 aCol; ` + WX.VS + `
      void main() { vec3 v = normalize(cameraPosition - iPos); gl_Position = streak(iPos, aCol.rgb * 0.8 * smoothstep(0.0, 0.6, dot(v, aDir)) * (isOrthographic ? 0.0 : 1.0), 0.16, position.xy, 130.0); }`, U), 6);
  };

  // פנסי רחוב, חלונות ראווה ורמזורים: רשימה אחת של אורות קרובים
  WX.make = function (scene, W, touch, lampPos) {
    const N = touch ? 26 : 72, iP = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage), iC = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage);
    const base = new T.PlaneGeometry(1, 1, 1, 6), quad = new T.PlaneGeometry(1, 1);
    const mk = (b) => {
      const g = new T.InstancedBufferGeometry();
      g.index = b.index;
      g.setAttribute('position', b.attributes.position);
      g.setAttribute('uv', b.attributes.uv);
      g.setAttribute('iP', iP);
      g.setAttribute('iC', iC);
      g.instanceCount = 0;
      return g;
    };
    const st = put(scene, mk(base), mat('attribute vec4 iP; attribute vec3 iC; uniform float on; ' + WX.VS + ' void main() { gl_Position = streak(iP.xyz, iC * on * (isOrthographic ? 0.0 : 1.0), iP.w, position.xy, 120.0); }', U), 5);
    // הילה לרמזורים (הראשונים ברשימה)
    const halo = put(scene, mk(quad), new T.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec4 iP; attribute vec3 iC; uniform float on, wet; varying vec2 vUv; varying vec3 vC; void main() { vUv = uv; vec4 mv = viewMatrix * vec4(iP.xyz, 1.0); float d = length(mv.xyz); vC = iC * on * (1.0 - smoothstep(70.0, 120.0, d)); mv.xyz *= 1.0 - 0.4 / max(d, 1.0); mv.xy += position.xy * (0.9 + 0.7 * wet + d * 0.012); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main() { float a = max(0.0, 1.0 - length(vUv - 0.5) * 2.0); gl_FragColor = vec4(vC * a * a * 0.55, 1.0); }',
    }), 61);
    const RYG = { r: [1.25, 0.12, 0.08], y: [1.2, 0.75, 0.1], g: [0.12, 1.1, 0.5] };
    let tick = 0;
    return {
      update(dt, x, z, fx, fz, night, wet, TR, cam) {
        U.wet.value = wet;
        const on = Math.max(G.clamp((night - 0.2) / 0.5, 0, 1), 0.28 * WX.cloud);
        U.on.value = on;
        st.visible = wet > 0.08 && on > 0.02;
        halo.visible = on > 0.02;
        if (carM) carM.visible = wet > 0.08 && (night > 0.03 || wet * 0.55 > 0.03);
        if (!halo.visible) return;
        if ((tick -= dt) > 0) return;
        tick = 0.3;
        const L = [];
        let ns = 0;
        const front = (X, Z) => (X - x) * fx + (Z - z) * fz > -8;
        for (const s of (TR && TR.sigNow && TR.sigNow(x, z, 110)) || []) if (ns < 12 && front(s[0], s[2])) { L.push([s[0], s[1], s[2], 0.14, RYG[s[3]], 1]); ns++; }
        if (st.visible) {
          const C = [];
          for (const s of W.shops || []) {
            const dx = s.x - x, dz = s.z - z, d = dx * dx + dz * dz;
            if (d < 8100 && front(s.x, s.z) && dx * s.nx + dz * s.nz < 2) C.push([d, s]);
          }
          C.sort((a, b) => a[0] - b[0]);
          for (const c of C.slice(0, touch ? 8 : 22)) {
            const s = c[1], h = Math.abs(Math.sin(s.x * 3.7 + s.z * 1.9)), c3 = h < 0.6 ? [0.62, 0.46, 0.26] : h < 0.8 ? [0.3, 0.42, 0.56] : [0.62, 0.24, 0.2];
            L.push([s.x - s.nx * 1.4, 2.1, s.z - s.nz * 1.4, 1.5, c3, 1]);
          }
          for (const p of lampPos()) { if (L.length >= N) break; if (front(p[0], p[2])) L.push([p[0], p[1], p[2], 0.3, p[3], 1.15]); }
        }
        // על דשא אין השתקפות: בודקים את הנקודה על הקרקע שבה היא הייתה נראית
        if (W.isGrass) for (let i = L.length - 1; i >= ns; i--) { const q = L[i], k = cam.y / (cam.y + q[1]); if (W.isGrass(cam.x + (q[0] - cam.x) * k, cam.z + (q[2] - cam.z) * k)) L.splice(i, 1); }
        const n = Math.min(N, L.length);
        for (let i = 0; i < n; i++) {
          const q = L[i];
          iP.setXYZW(i, q[0], q[1], q[2], q[3]);
          iC.setXYZ(i, q[4][0] * q[5], q[4][1] * q[5], q[4][2] * q[5]);
        }
        iP.needsUpdate = iC.needsUpdate = true;
        st.geometry.instanceCount = n;
        halo.geometry.instanceCount = ns;
      },
    };
  };

  // ================= השמשה מבפנים: טיפות ומגבים =================
  // base, top: [גובה, קדימה] של השמשה; w, wt: חצי רוחב למטה ולמעלה (מידות התא ב־js/cabin.js)
  const GU = { time: { value: 0 }, amt: { value: 0 }, sweep: { value: 0 }, col: { value: new T.Color(0.8, 0.85, 0.9) } };
  WX.glass = function (base, top, w, wt) {
    const hgt = Math.hypot(top[0] - base[0], top[1] - base[1]), g = new T.BufferGeometry(), P = [], M = [], I = [], n = 6;
    for (let j = 0; j <= n; j++) for (const s of [-1, 1]) {
      const k = j / n, x = s * (w + (wt - w) * k) * 0.985;
      P.push(x, base[0] + (top[0] - base[0]) * k, base[1] + (top[1] - base[1]) * k - 0.015);
      M.push(-x, hgt * k);
    }
    for (let j = 0; j < n; j++) I.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(M, 2));
    g.setIndex(I);
    const m = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: Object.assign({ R: { value: Math.min(hgt * 0.93, w * 0.98) }, W0: { value: w } }, GU), transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float time, amt, sweep, R, W0; uniform vec3 col; varying vec2 vUv;
        float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        // טיפה: כהה למעלה ובהירה למטה, כי היא הופכת את התמונה
        vec2 drops(vec2 p, float s, float age, float seed) {
          vec2 q = p / s, c = floor(q), f = fract(q) - 0.5; float r = h1(c + seed), r2 = h1(c * 1.7 + seed + 4.0);
          vec2 o = f - (vec2(r2, h1(c + seed + 9.0)) - 0.5) * 0.55; o.y *= 0.82; float rad = 0.13 + 0.2 * r2, d = length(o) / rad;
          float a = (1.0 - smoothstep(0.75, 1.0, d)) * step(r, amt * 0.75) * smoothstep(r * 2.2, r * 2.2 + 0.15, age);
          return vec2(a, 0.5 - o.y / rad * 0.62);
        }
        void main() {
          vec2 p = vUv; float age = 9.0, bl = 0.0;
          for (int i = 0; i < 2; i++) {
            vec2 c = vec2(i == 0 ? -W0 * 0.86 : W0 * 0.06, 0.0), v = p - c; float r = length(v), a = atan(v.y, v.x) / 2.05;
            if (r < R && r > 0.09 && a > 0.0 && a < 1.0 && sweep > 0.0) {
              float u = acos(1.0 - 2.0 * a) / 6.28318, ph = fract(time / 1.5), now = 0.5 - 0.5 * cos(ph * 6.28318);
              age = min(age, min(fract(ph - u + 1.0), fract(ph + u)) * 1.5);
              bl = max(bl, 1.0 - smoothstep(0.004, 0.009, abs(a - now) * 2.05 * r));
            }
          }
          vec2 A = drops(p, 0.034, age, 1.0), B = drops(p + 0.013, 0.019, age, 7.0);
          float al = max(A.x, B.x), sh = A.x > B.x ? A.y : B.y;
          vec3 c = col * (0.35 + 1.0 * clamp(sh, 0.0, 1.0));
          gl_FragColor = vec4(mix(c, vec3(0.012), bl), max(al * 0.42 * smoothstep(0.02, 0.2, amt), bl * 0.95));
        }`,
    }));
    m.renderOrder = 75;
    m.frustumCulled = false;
    m.onBeforeRender = () => {};
    m.userData.glass = true;
    WX.panes.push(m);
    m.visible = false;
    return m;
  };
  WX.panes = [];
  WX.drive = function (dt, rain, night, hor) {
    GU.time.value = (GU.time.value + dt) % 3000;
    GU.amt.value = rain;
    GU.sweep.value = rain > 0.05 ? 1 : 0;
    if (hor) GU.col.value.copy(hor).multiplyScalar(1 + 0.6 * night).addScalar(0.05 + 0.08 * night);
    for (const m of WX.panes) m.visible = rain > 0.02;
  };
})();
