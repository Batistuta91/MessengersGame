// שמיים, אור ומזג אוויר: טבלת האור לפי שעה, שמיים עם עננים מוארים, ערפל שמתמזג באופק,
// צל בשתי מפות (קרוב חד + רחוק), הילות של פנסי רחוב, וגשם עם נתזים.
// js/game.js מחבר את הכול; נטען לפני שנבנה חומר כלשהו (משנה כמה קטעי שיידר משותפים של three).
(function () {
  'use strict';
  const G = window.G, T = THREE, N = T.TSL;
  const S = (G.SKY = {});

  // ================= ערכים משותפים לכל החומרים =================
  // UniformsUtils.clone מעתיק צבעים ווקטורים, אבל Float32Array עובר לפי הפניה — כך כל חומר רואה את אותו ערך
  const f3 = () => ({ value: new Float32Array(3) }), f4 = () => ({ value: new Float32Array(4) });
  // skSunV: כיוון השמש לשמיים ולערפל; skHorS: צבע האופק בצד השמש; skBnc: אור חם שחוזר מקירות מוארים
  // skP: [עוצמת ערפל בקרבה, רטיבות, לילה, חוזק צד השמש]
  const U = (S.U = { skSunV: f3(), skHorS: f3(), skBnc: f3(), skP: f4() });
  const put = (u, c, k) => { u.value[0] = c.r * k; u.value[1] = c.g * k; u.value[2] = c.b * k; };

  const sh = (k) => G.GLSL.uniNode(U[k], k === 'skP' ? 'vec4' : 'vec3');
  const sunH = () => N.normalize(N.vec2(sh('skSunV').x, sh('skSunV').z).add(1e-5));

  // ---------- ערפל: נקי מקרוב, ונצבע לפי הכיוון לשמש כמו השמיים שמאחוריו ----------
  S.fog = (scene) => {
    const col = N.reference('color', 'color', scene.fog).setGroup(N.renderGroup), den = N.reference('density', 'float', scene.fog).setGroup(N.renderGroup);
    return N.Fn(() => {
      const P = N.positionView, o = G.GLSL.isOrtho(), fd = N.select(o, P.z.negate(), P.length()), x = den.mul(fd).toVar(), x2 = x.mul(x);
      const f = N.float(1).sub(N.exp(N.select(o, x2, x2.mul(N.mix(x.mul(0.512), 1, sh('skP').x))).negate()));
      const w = N.vec4(P, 0).mul(N.cameraViewMatrix).xyz, s = N.dot(N.normalize(w.xz.add(1e-5)), sunH());
      const c = N.select(o, N.vec3(col), N.mix(N.vec3(col), sh('skHorS'), N.pow(s.mul(0.5).add(0.5).max(0), 3).mul(sh('skP').w)));
      return N.vec4(N.mix(N.output.xyz, c, f), N.output.w);
    })();
  };

  // ---------- אור סביבה: שמיים מלמעלה, החזר מהקרקע, והחזר חם מהקירות המוארים שממול ----------
  T.HemisphereLightNode.prototype.setup = function (b) {
    const n = N.normalWorld, up = n.y, h = sunH(), a = N.dot(n, N.vec3(h.x, 0, h.y)).toVar(), w = N.float(1).sub(up.abs()).toVar();
    const irr = N.mix(this.groundColorNode, this.colorNode, up.mul(0.5).add(0.5)).mul(a.mul(w).mul(0.14).add(1));
    b.context.irradiance.addAssign(irr.add(sh('skBnc').mul(Math.PI).mul(a.negate().max(0).mul(w).add(up.negate().max(0).mul(0.35)))));
  };
  // פנסי הרחוב: אור נקודתי אחד בסצנה שמייצג את כולם, בלולאה על רשימת הפנסים הדולקים.
  // כך הקוד מופיע פעם אחת בכל שיידר (ההכנה בטעינה קצרה בהרבה), וביום הלולאה פשוט ריקה.
  const LMAX = 8, lampD = new Float32Array(LMAX * 8), lampV = new T.Vector3(), lampL = (S.lampList = []);
  const lampB = N.buffer(lampD, 'vec4', LMAX * 2).setGroup(N.renderGroup).onRenderUpdate((f) => {
    for (let i = 0, k = 0; i < lampL.length && k < LMAX; i++) {
      const l = lampL[i];
      if (l.intensity <= 0) continue;
      lampV.copy(l.position).applyMatrix4(f.camera.matrixWorldInverse).toArray(lampD, k * 8);
      const m = l.intensity * Math.PI;
      lampD[k * 8 + 4] = l.color.r * m;
      lampD[k * 8 + 5] = l.color.g * m;
      lampD[k * 8 + 6] = l.color.b * m;
      k++;
    }
  });
  const lampN = N.uniform(0, 'int').setGroup(N.renderGroup).onRenderUpdate(() => lampL.reduce((n, l) => n + (l.intensity > 0 ? 1 : 0), 0));
  // אור שיורד מהגוף כלפי מטה, דעיכה רכה עד 26 מטר
  T.PointLightNode.prototype.setup = function (b) {
    N.Loop({ start: N.int(0), end: lampN, type: 'int', condition: '<' }, ({ i }) => {
      const L = lampB.element(i.mul(2)).xyz.sub(N.positionView).toVar(), d = L.length().toVar();
      N.If(d.lessThan(26), () => {
        const dir = L.div(d).toVar(), pw = N.saturate(N.float(1).sub(d.mul(d).div(26 * 26))), pc = N.dot(dir, N.cameraViewMatrix.element(1).xyz);
        b.lightsNode.setupDirectLight(b, this, { lightDirection: dir, lightColor: lampB.element(i.mul(2).add(1)).xyz.mul(pw.mul(pw)).div(d.mul(d).mul(0.026).add(1)).mul(N.mix(0.05, 1, N.smoothstep(-0.12, 0.62, pc))) });
      });
    });
  };
  // פנס הרכב: כביש בזווית שטוחה עדיין נראה מואר
  const spot = T.SpotLightNode.prototype;
  spot.setup = function (b) {
    N.If(this.colorNode.x.greaterThan(0), () => {
      const q = this.setupDirect(b), nl = N.dot(N.normalView, q.lightDirection).toVar();
      b.lightsNode.setupDirectLight(b, this, { lightDirection: q.lightDirection, lightColor: q.lightColor.mul(N.select(nl.greaterThan(0), nl.mul(0.58).add(0.42).div(nl.max(0.05)).mul(N.smoothstep(0, 0.04, nl)), 0)) });
    });
  };

  // ---------- שתי מפות צל לאור אחד: קרובה חדה ורחוקה גדולה ----------
  // ארבע דגימות עם השוואה בחומרה: קצה רך בלי גרגירים
  const soft = N.Fn(({ depthTexture, shadowCoord, shadow }) => {
    const px = N.vec2(1).div(N.reference('mapSize', 'vec2', shadow).setGroup(N.renderGroup)), t = (x, y) => N.texture(depthTexture, shadowCoord.xy.add(N.vec2(x, y).mul(px))).level(0).compare(shadowCoord.z);
    return t(-0.6, -0.6).add(t(0.6, -0.6)).add(t(-0.6, 0.6)).add(t(0.6, 0.6)).mul(0.25);
  });
  S.shadowNode = (sun, far, on) => {
    sun.shadow.filterNode = soft;
    const n0 = N.shadow(sun), at = (l) => N.lightShadowMatrix(l).mul(N.vec4(N.positionWorld, 1)).xyz, edge = (c) => N.max(c.x.sub(0.5).abs(), c.y.sub(0.5).abs()).mul(2);
    if (!far) return n0;
    far.shadow.filterNode = soft;
    const n1 = N.shadow(far);
    return N.Fn(() => {
      // כל פיקסל דוגם רק את המפה שהוא צריך (שתיהן רק ברצועת המעבר); צד שפונה מהשמש לא דוגם בכלל
      const w = N.smoothstep(0.84, 0.97, edge(at(sun))).toVar(), s0 = N.float(1).toVar(), s1 = N.float(1).toVar(), lit = N.dot(N.normalView, N.lightViewPosition(sun).sub(N.positionView)).greaterThan(0);
      N.If(lit.and(w.lessThan(1)), () => { s0.assign(n0); });
      N.If(lit.and(w.greaterThan(0)).and(on.greaterThan(0)), () => { s1.assign(N.mix(n1, 1, N.smoothstep(0.88, 0.99, edge(at(far))))); });
      return N.mix(s0, s1, w);
    })();
  };

  // ================= טבלת האור לפי שעה =================
  // top/hor/horS: שמיים למעלה, אופק, אופק בצד השמש. sun: צבע ועוצמה. hs/hg/hi: אור סביבה — שמיים, קרקע, עוצמה.
  // ca/cb: ענן מואר ומוצל. n: לילה (חלונות, פנסים). ex: חשיפה. cv: כיסוי עננים
  const K = [
    { h: 0, top: 0x060a1c, hor: 0x2a2a42, horS: 0x33303f, sun: 0xa8bcff, si: 0.2, hs: 0x6880bc, hg: 0x54432f, hi: 0.76, ca: 0x2b2f48, cb: 0x11152a, n: 1, ex: 1, cv: 0.56 },
    { h: 4.9, top: 0x0a1230, hor: 0x343450, horS: 0x4a4358, sun: 0xa8bcff, si: 0.16, hs: 0x6880bc, hg: 0x54432f, hi: 0.76, ca: 0x343850, cb: 0x161a32, n: 1, ex: 1, cv: 0.56 },
    { h: 5.7, top: 0x2b4482, hor: 0x9b8fb0, horS: 0xf5a878, sun: 0xff9a60, si: 0, hs: 0x8a9ad0, hg: 0x5c5058, hi: 0.66, ca: 0xf2a890, cb: 0x5e5a86, n: 0.55, ex: 1, cv: 0.54 },
    { h: 6.35, top: 0x4b80c8, hor: 0xd9ccd2, horS: 0xffcf98, sun: 0xffb878, si: 0.72, hs: 0xa6bdec, hg: 0x867262, hi: 0.7, ca: 0xffe0c0, cb: 0x9a9cc0, n: 0.1, ex: 1, cv: 0.56 },
    { h: 7.1, top: 0x3f86dc, hor: 0xc9dff2, horS: 0xffe9c8, sun: 0xffdca8, si: 0.98, hs: 0xb0cbf6, hg: 0x907f68, hi: 0.74, ca: 0xfff4e4, cb: 0xa9b9d6, n: 0, ex: 1, cv: 0.55 },
    { h: 9.5, top: 0x2a78d8, hor: 0xb6d8f4, horS: 0xdcecf6, sun: 0xfff0d6, si: 0.93, hs: 0xb2d0fc, hg: 0xa08e74, hi: 0.7, ca: 0xffffff, cb: 0xb4c6de, n: 0, ex: 1, cv: 0.56 },
    { h: 14, top: 0x2673d4, hor: 0xb4d8f5, horS: 0xd6eaf7, sun: 0xfff4e0, si: 0.94, hs: 0xb2d0fc, hg: 0xa59276, hi: 0.7, ca: 0xffffff, cb: 0xb2c5de, n: 0, ex: 1, cv: 0.56 },
    { h: 16.3, top: 0x337bd0, hor: 0xcad6de, horS: 0xffe2ae, sun: 0xffd698, si: 1.02, hs: 0xacc6f2, hg: 0xa0866a, hi: 0.74, ca: 0xfff6e2, cb: 0xb0b9ce, n: 0, ex: 1, cv: 0.55 },
    { h: 17.5, top: 0x3e74c0, hor: 0xe4c4a8, horS: 0xffc06c, sun: 0xffb765, si: 1.2, hs: 0xd2bfc6, hg: 0xa67c58, hi: 0.94, ca: 0xffdcaa, cb: 0x9a8fae, n: 0.12, ex: 1.08, cv: 0.55 },
    { h: 18.15, top: 0x38549e, hor: 0xc794a6, horS: 0xff9048, sun: 0xff8d48, si: 0.86, hs: 0xc6a6bc, hg: 0xa87452, hi: 1.04, ca: 0xffab78, cb: 0x725a88, n: 0.42, ex: 1.14, cv: 0.53 },
    { h: 18.65, top: 0x243a80, hor: 0x82688e, horS: 0xf07c50, sun: 0xff7a50, si: 0, hs: 0x9c92cc, hg: 0x5e4c5c, hi: 1, ca: 0xd87a78, cb: 0x3e3a68, n: 0.66, ex: 1.12, cv: 0.53 },
    { h: 19.2, top: 0x132258, hor: 0x44446e, horS: 0x9c5a62, sun: 0xa8bcff, si: 0, hs: 0x7084c8, hg: 0x5a4838, hi: 0.84, ca: 0x6a5074, cb: 0x20244c, n: 0.9, ex: 1.04, cv: 0.54 },
    { h: 20.1, top: 0x080e26, hor: 0x2c2d48, horS: 0x3c3648, sun: 0xa8bcff, si: 0.18, hs: 0x6880bc, hg: 0x54432f, hi: 0.77, ca: 0x30344e, cb: 0x13172e, n: 1, ex: 1, cv: 0.56 },
    { h: 24, top: 0x060a1c, hor: 0x2a2a42, horS: 0x33303f, sun: 0xa8bcff, si: 0.2, hs: 0x6880bc, hg: 0x54432f, hi: 0.76, ca: 0x2b2f48, cb: 0x11152a, n: 1, ex: 1, cv: 0.56 },
  ];
  const COLS = ['top', 'hor', 'horS', 'sun', 'hs', 'hg', 'ca', 'cb'], NUMS = ['si', 'hi', 'n', 'ex', 'cv'];
  for (const k of K) for (const c of COLS) k[c] = new T.Color(k[c]);
  // גשם: כיפה אפורה ואחידה, כמעט בלי שמש ישירה
  const RAIN_DAY = { top: 0x7f8b99, hor: 0xb3bcc4, horS: 0xb8bfc4, sun: 0xe4e8ee, hs: 0xc3ccd8, hg: 0x7c7a76, ca: 0xaab3bd, cb: 0x6b7582 };
  const RAIN_NIGHT = { top: 0x141722, hor: 0x35323c, horS: 0x3a363e, sun: 0x93a4d0, hs: 0x6a7898, hg: 0x574634, ca: 0x3e3c48, cb: 0x1d1f2a };
  for (const o of [RAIN_DAY, RAIN_NIGHT]) for (const c in o) o[c] = new T.Color(o[c]);
  const E = (S.env = {}), rc = new T.Color();
  for (const c of COLS) E[c] = new T.Color();
  // כיוון השמש: זורחת במזרח, עוברת בדרום, ושוקעת במערב ב־18:25
  const moonV = new T.Vector3(0.55, 0.62, 0.56).normalize();
  E.sunV = new T.Vector3();
  E.litV = new T.Vector3();
  E.moonV = moonV;
  const sunAt = (h, v) => {
    const a = ((h - 5.75) / 12.67) * Math.PI;
    return v.set(Math.cos(a) * 0.9, Math.sin(a) * 0.95, 0.5).normalize();
  };
  S.evalEnv = function (h, rain) {
    let i = 0;
    while (i < K.length - 2 && K[i + 1].h <= h) i++;
    const a = K[i], b = K[i + 1], f = (h - a.h) / (b.h - a.h);
    for (const c of COLS) E[c].copy(a[c]).lerp(b[c], f);
    for (const c of NUMS) E[c] = G.lerp(a[c], b[c], f);
    if (rain > 0.001) {
      for (const c of COLS) E[c].lerp(rc.copy(RAIN_DAY[c]).lerp(RAIN_NIGHT[c], E.n), rain * 0.95);
      E.si *= 1 - 0.84 * rain;
      E.hi *= 1 + 0.12 * rain;
      E.cv = G.lerp(E.cv, 0.3, rain);
    }
    sunAt(h, E.sunV);
    // שעת הזהב: איזון צבע חם מעט, בבוקר מוקדם ולפני השקיעה
    E.gold = Math.max(G.clamp((h - 15.8) / 1.6, 0, 1) * G.clamp((18.8 - h) / 0.6, 0, 1), 0.5 * G.clamp((h - 5.9) / 0.4, 0, 1) * G.clamp((8.2 - h) / 1.2, 0, 1)) * (1 - rain);
    // האור עצמו: מדרגות זעירות של כיוון (הצל לא ״רועד״ בכל תמונה), ולא נמוך מדי.
    // המעבר לירח קורה כשעוצמת האור אפס, אז לא רואים קפיצה
    E.moon = h > 18.65 || h < 5.7;
    if (E.moon) E.litV.copy(moonV);
    else {
      sunAt(Math.round(h * 90) / 90, E.litV);
      E.litV.y = Math.max(E.litV.y, 0.15);
      E.litV.normalize();
    }
    return E;
  };

  // ================= כיפת השמיים =================
  // רעש חלק ואריח: R = עננים, G = פירוט
  function noiseTex() {
    const N = 256, d = new Uint8Array(N * N * 4), r = G.rng(4242), P = [];
    for (let i = 0; i < 4096; i++) P.push(r());
    const vn = (x, y, per, o) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const h = (a, b) => P[(((a % per) + per) % per) * 57 + (((b % per) + per) % per) * 131 + o * 977 & 4095];
      return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
    };
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const u = x / N, v = y / N;
        let a = 0, b = 0, w = 0.5, wb = 0.5;
        for (let o = 0; o < 6; o++) {
          const p = 4 << o;
          const n = vn(u * p, v * p, p, o);
          // ״גבנון״: עננים עגולים מלמעלה במקום מריחה
          a += w * (o < 2 ? n : 1 - Math.abs(2 * n - 1));
          b += wb * vn(u * p * 2, v * p * 2, p * 2, o + 7);
          w *= 0.5;
          wb *= 0.55;
        }
        const i = (y * N + x) * 4;
        d[i] = G.clamp(a, 0, 1) * 255;
        d[i + 1] = G.clamp(b, 0, 1) * 255;
        d[i + 3] = 255;
      }
    const t = new T.DataTexture(d, N, N);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  }
  S.makeDome = function (scene) {
    const mat = new T.ShaderMaterial({
      uniforms: {
        top: { value: E.top }, hor: { value: E.hor }, horS: { value: E.horS }, sunC: { value: new T.Color() }, ca: { value: E.ca }, cb: { value: E.cb },
        sunV: { value: E.sunV }, moonV: { value: moonV }, noise: { value: noiseTex() }, time: { value: 0 }, cover: { value: 0.5 }, night: { value: 0 }, rain: { value: 0 }, bow: { value: 0 }, flash: { value: 0 },
      },
      // תמיד בקצה העומק: מצויר אחרי העיר, ורק היכן שהשמיים באמת נראים
      vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = vec4(p.xy, p.w * 0.999999, p.w); }',
      fragmentShader: `
        uniform vec3 top, hor, horS, sunC, ca, cb, sunV, moonV; uniform sampler2D noise; uniform float time, cover, night, rain, bow, flash; varying vec3 vP;
        float dens(vec2 p) { return texture2D(noise, p * 0.105 + vec2(time * 0.0009, time * 0.0004)).r * 0.72 + texture2D(noise, p * 0.37 - vec2(time * 0.0013, 0.0)).r * 0.28; }
        void main() {
          vec3 d = normalize(vP); float h = max(d.y, 0.0);
          float az = dot(normalize(d.xz + 1e-5), normalize(sunV.xz + 1e-5)), s = max(dot(d, sunV), 0.0), up = smoothstep(-0.09, 0.04, sunV.y);
          vec3 hc = mix(hor, horS, pow(0.5 + 0.5 * az, 3.0));
          vec3 c = mix(hc, top, 1.0 - exp(-h * mix(4.6, 2.2, rain)));
          // הילה סביב השמש, רחבה וחמה כשהיא נמוכה
          float low = 1.0 - smoothstep(0.0, 0.45, sunV.y);
          c += sunC * (pow(s, 5.0) * 0.16 * low + pow(s, 48.0) * 0.22 + pow(s, 700.0) * 0.7) * (1.0 - rain) * (0.25 + 0.75 * up);
          vec3 disc = sunC * 2.5 * smoothstep(0.99980, 0.99990, s) * up * (1.0 - rain);
          // כוכבים וירח
          if (night > 0.5 && d.y > 0.0) {
            vec3 q = d * 210.0, qi = floor(q), qf = fract(q) - 0.5; float n = fract(sin(dot(qi, vec3(12.99, 78.23, 37.72))) * 43758.5);
            float st = step(0.9935, n) * (1.0 - smoothstep(0.05, 0.42, length(qf))) * (0.35 + 0.65 * fract(n * 7919.0)) * (0.8 + 0.2 * sin(time * 2.0 + n * 900.0));
            c += vec3(0.82, 0.88, 1.0) * st * (night - 0.5) * 2.0 * smoothstep(0.05, 0.4, d.y) * (1.0 - rain);
            float m = dot(d, moonV); vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), moonV)), my = cross(moonV, mx); vec2 mp = vec2(dot(d, mx), dot(d, my)) / 0.021;
            float mr = length(mp), k = (1.0 - rain) * (night - 0.5) * 2.0;
            disc += step(0.0, m) * (1.0 - smoothstep(0.93, 1.0, mr)) * vec3(1.0, 0.97, 0.88) * (0.86 + 0.2 * texture2D(noise, mp * 0.09 + 0.3).r - 0.22 * smoothstep(0.45, 0.62, texture2D(noise, mp * 0.13).r)) * k;
            c += vec3(0.5, 0.6, 0.9) * (pow(max(m, 0.0), 60.0) * 0.16 + pow(max(m, 0.0), 900.0) * 0.3) * k;
          }
          float cm = 0.0;
          if (d.y > 0.004) {
            // נוצות גבוהות ודקות
            vec2 p1 = d.xz / (d.y + 0.22); float ci = texture2D(noise, vec2(p1.x * 0.05 + p1.y * 0.02, p1.y * 0.17) + time * 0.0003).g;
            c = mix(c, mix(ca, hc, 0.25), smoothstep(0.56, 0.9, ci) * 0.34 * smoothstep(0.03, 0.3, d.y) * (1.0 - rain));
            // ענני ערימה: הצפיפות נדגמת שוב לכיוון השמש — צד מואר, בטן מוצלת ושפה זוהרת
            vec2 p = d.xz / (d.y + 0.13); float n = dens(p);
            vec2 to = normalize(sunV.xz + 1e-5) * 0.30; float n2 = dens(p + to);
            float cv = cover; cm = smoothstep(cv, cv + mix(0.085, 0.3, rain), n) * smoothstep(0.012, 0.13, d.y);
            float lit = clamp(0.62 + (n - n2) * 3.4 - (n - cv) * 1.15, 0.0, 1.0), thin = 1.0 - smoothstep(cv, cv + 0.22, n);
            vec3 cc = mix(cb, ca, lit) + sunC * pow(s, 6.0) * thin * 0.55 * (1.0 - rain);
            cc = mix(cc, hc, 0.55 * exp(-h * 7.0));
            c = mix(c, cc, cm * 0.94);
          }
          c += disc * (1.0 - cm);
          // קשת בענן: אחרי הגשם, בצד שמול השמש
          if (bow > 0.01) {
            float q = (dot(d, -sunV) - 0.738) / 0.03, b = smoothstep(0.0, 0.18, q) * (1.0 - smoothstep(0.82, 1.0, q));
            vec3 hu = clamp(vec3(1.3 - abs(q - 0.1) * 3.4 + smoothstep(0.8, 1.0, q) * 0.5, 1.15 - abs(q - 0.48) * 3.2, 1.2 - abs(q - 0.82) * 3.0), 0.0, 1.0);
            c += (hu * b * 0.6 + 0.05 * smoothstep(0.9, 1.1, q)) * bow * smoothstep(0.0, 0.1, d.y);
          }
          c += vec3(0.62, 0.66, 0.85) * flash * (0.35 + 0.65 * texture2D(noise, d.xz / (h + 0.3) * 0.12).r);
          if (d.y < 0.0) c = mix(hc, hc * 0.8, min(1.0, -d.y * 4.0));
          gl_FragColor = vec4(c, 1.0);
        }`,
      side: T.BackSide, depthWrite: false, fog: false,
    });
    const m = new T.Mesh(new T.SphereGeometry(1, 24, 16), mat);
    m.renderOrder = 50;
    m.frustumCulled = false;
    m.userData.sky = true;
    scene.add(m);
    return m;
  };

  // ================= שמש וצל =================
  // near: ריבוע קטן וחד לפני המצלמה; far: ריבוע גדול שמתרענן לעיתים רחוקות. שניהם נעולים לרשת הפיקסלים של המפה
  S.makeSun = function (scene, touch) {
    const sun = new T.DirectionalLight(0xffffff, 1), far = new T.DirectionalLight(0x000000, 0);
    sun.castShadow = true;
    scene.add(sun, sun.target);
    const RANGE = 420, BACK = 230;
    const setup = (l, px) => {
      l.shadow.mapSize.set(px, px);
      l.shadow.camera.near = 1;
      l.shadow.camera.far = RANGE;
      l.userData.size = 0;
    };
    // שכבות: 0 הכול, 1 צל של עצים, 2 מה שמטיל צל גם במפה הרחוקה (בניינים ועצים)
    setup(sun, touch ? 1024 : 2048);
    sun.shadow.camera.layers.mask = 3;
    sun.shadow.radius = 1;
    if (!touch) {
      setup(far, 2048);
      far.shadow.camera.layers.mask = 4;
      far.castShadow = true;
      far.shadow.autoUpdate = false;
      far.shadow.needsUpdate = true;
      far.shadow.radius = 1;
    }
    sun.shadow.autoUpdate = false;
    const farOn = N.uniform(0);
    sun.shadow.shadowNode = S.shadowNode(sun, touch ? null : far, farOn);
    const R = new T.Vector3(), Up = new T.Vector3(), Y = new T.Vector3(0, 1, 0), c = new T.Vector3();
    function place(l, x, z, size, dir) {
      const cam = l.shadow.camera, px = l.shadow.mapSize.x, texel = size / px;
      if (l.userData.size !== size) {
        l.userData.size = size;
        cam.left = cam.bottom = -size / 2;
        cam.right = cam.top = size / 2;
        cam.updateProjectionMatrix();
        // הזחה קטנה: מספיקה לפיקסל אחד של צל, בלי שהצל יתנתק מהרגליים
        l.shadow.normalBias = texel * 1.5;
        l.shadow.bias = -(0.012 + texel * 0.35) / RANGE;
      }
      R.crossVectors(Y, dir).normalize();
      Up.crossVectors(dir, R);
      c.set(x, 0, z);
      const a = c.dot(R), b = c.dot(Up);
      c.addScaledVector(R, Math.round(a / texel) * texel - a).addScaledVector(Up, Math.round(b / texel) * texel - b);
      l.target.position.copy(c);
      l.position.copy(c).addScaledVector(dir, BACK);
      l.target.updateMatrixWorld();
      l.updateMatrixWorld();
    }
    let n = 0;
    return {
      sun, far,
      set castShadow(v) {
        sun.castShadow = v;
        far.castShadow = v && !touch;
      },
      // o: x,z מרכז; fx,fz כיוון המבט; iso; csm = כל כמה תמונות לרענן את המפה הרחוקה (0 = כבויה)
      update(o) {
        const on = o.csm > 0 && !o.iso && !touch, size = o.iso ? 110 : on ? 52 : 112, k = on ? 17 : o.iso ? 0 : 30;
        place(sun, o.x + o.fx * k, o.z + o.fz * k, size, E.litV);
        if (touch) return;
        farOn.value = on ? 1 : 0;
        if (on && n++ % o.csm === 0) {
          place(far, o.x + o.fx * 75, o.z + o.fz * 75, 250, E.litV);
          far.shadow.needsUpdate = true;
        }
      },
      force() { n = 0; },
    };
  };

  // ================= פנסי רחוב =================
  // רוב הפנסים לד חם, חלק נתרן כתום ישן — קבוע לפי המיקום (גם הכתם על הכביש ב־js/city.js)
  const LED = [1, 0.8, 0.55], SOD = [1, 0.66, 0.32];
  S.lampTint = (x, z) => (Math.abs(Math.sin(Math.round(x / 90) * 12.9 + Math.round(z / 90) * 78.2) * 43758.5) % 1 < 0.38 ? SOD : LED);
  S.makeLamps = function (scene, W, touch) {
    const arm = G.SHOPFX ? G.SHOPFX.LAMP.arm : 0, ly = G.SHOPFX ? G.SHOPFX.LAMP.y : 4.55, H = touch ? 24 : 56, N = touch ? 4 : 8;
    const lights = [];
    for (let i = 0; i < N; i++) {
      const l = { position: new T.Vector3(0, ly - 0.15, 0), color: new T.Color(1, 1, 1), intensity: 0, userData: { lp: null } };
      lights.push(l);
      S.lampList.push(l);
    }
    scene.add(new T.PointLight(0xffffff, 1, 26, 1));
    // הילה (לוח שפונה למצלמה) וחרוט אור עדין — ציור אחד לכל סוג
    const pos = new T.InstancedBufferAttribute(new Float32Array(H * 3), 3).setUsage(T.DynamicDrawUsage), colA = new T.InstancedBufferAttribute(new Float32Array(H * 3), 3).setUsage(T.DynamicDrawUsage);
    const u = { on: { value: 0 }, wet: { value: 0 }, rmax: { value: 150 } };
    const mk = (geo, vs, fs) => {
      const g = new T.InstancedBufferGeometry();
      g.index = geo.index;
      g.setAttribute('position', geo.attributes.position);
      g.setAttribute('uv', geo.attributes.uv);
      if (geo.attributes.normal) g.setAttribute('normal', geo.attributes.normal);
      g.setAttribute('iP', pos);
      g.setAttribute('iC', colA);
      g.instanceCount = 0;
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 60;
      scene.add(m);
      return m;
    };
    const halo = mk(new T.PlaneGeometry(1, 1),
      `attribute vec3 iP, iC; uniform float on, wet, rmax; varying vec2 vUv; varying vec3 vC;
       void main() { vUv = uv; vec4 mv = viewMatrix * vec4(iP, 1.0); float d = length(mv.xyz);
         vC = iC * on * (0.3 + 0.7 * smoothstep(3.0, 14.0, d)) * (1.0 - smoothstep(rmax * 0.75, rmax, d)); mv.xyz *= 1.0 - 0.35 / max(d, 1.0);
         mv.xy += position.xy * (3.0 + 2.2 * wet + d * 0.03); gl_Position = projectionMatrix * mv; }`,
      'varying vec2 vUv; varying vec3 vC; void main() { float d = min(1.0, length(vUv - 0.5) * 2.0), a = 1.0 - d; gl_FragColor = vec4(vC * (a * a * a * 0.34 + pow(a, 9.0) * 0.8 + 1.3 * smoothstep(0.92, 1.0, a)), 1.0); }');
    const cone = touch ? null : mk(new T.CylinderGeometry(0.16, 3.1, 1, 20, 1, true),
      `attribute vec3 iP, iC; uniform float on, wet, rmax; varying float vY; varying vec3 vC;
       void main() { vY = position.y + 0.5; vec3 p = vec3(position.x + iP.x, vY * iP.y, position.z + iP.z); vec4 mv = viewMatrix * vec4(p, 1.0);
         vec3 n = normalize(mat3(viewMatrix) * normal); float d = length(mv.xyz), f = abs(dot(n, normalize(mv.xyz)));
         vC = iC * on * f * f * smoothstep(2.5, 9.0, d) * (1.0 - smoothstep(rmax * 0.4, rmax * 0.7, d)) * (0.2 + 0.2 * wet); gl_Position = projectionMatrix * mv; }`,
      'varying float vY; varying vec3 vC; void main() { gl_FragColor = vec4(vC * vY * vY * (0.35 + 0.65 * vY), 1.0); }');
    let t = 0, near = [];
    const tipX = (l) => l[0] + Math.sin(l[2] || 0) * (l[3] || arm), tipZ = (l) => l[1] + Math.cos(l[2] || 0) * (l[3] || arm), tipY = (l) => l[4] || ly;
    return {
      lights,
      // הפנסים הקרובים (מיקום הנורה וצבע) — להשתקפויות ב־js/weather.js
      heads: () => near.map((q) => [tipX(q[1]), tipY(q[1]), tipZ(q[1]), S.lampTint(q[1][0], q[1][1])]),
      update(dt, x, z, fx, fz, night, wet) {
        const on = G.clamp((night - 0.25) / 0.5, 0, 1);
        halo.visible = on > 0.01;
        if (cone) cone.visible = on > 0.01;
        if (on <= 0.01) {
          for (const l of lights) l.intensity = 0;
          t = 0;
          return;
        }
        t -= dt;
        if (t <= 0) {
          t = 0.35;
          near = [];
          for (const l of W.lamps || []) {
            const d = (l[0] - x) ** 2 + (l[1] - z) ** 2;
            if (d < 25600) near.push([d, l]);
          }
          near.sort((a, b) => a[0] - b[0]);
          const n = Math.min(H, near.length);
          for (let i = 0; i < n; i++) {
            const l = near[i][1], c = S.lampTint(l[0], l[1]);
            pos.setXYZ(i, tipX(l), tipY(l) - 0.02, tipZ(l));
            colA.setXYZ(i, c[0], c[1], c[2]);
          }
          pos.needsUpdate = colA.needsUpdate = true;
          halo.geometry.instanceCount = n;
          if (cone) cone.geometry.instanceCount = Math.min(n, 24);
          u.rmax.value = near.length > H ? Math.sqrt(near[H][0]) : 160;
        }
        u.on.value = on;
        u.wet.value = wet;
        // האורות האמיתיים: כל פנס נדלק ונכבה בהדרגה לפי המרחק, ואור עובר לפנס אחר רק כשהוא כבוי
        const cx = x + fx * 9, cz = z + fz * 9, cand = [];
        for (let i = 0; i < near.length && i < 30; i++) {
          const l = near[i][1];
          cand.push([Math.hypot(tipX(l) - cx, tipZ(l) - cz), l]);
        }
        cand.sort((a, b) => a[0] - b[0]);
        const edge = Math.min(48, cand.length > N ? cand[N][0] : 48), take = cand.slice(0, N).filter((c) => c[0] < edge);
        for (const q of lights) {
          const k = take.findIndex((c) => c[1] === q.userData.lp);
          q.userData.w = 0;
          if (k >= 0) {
            q.userData.w = Math.min(1, (edge - take[k][0]) / 14);
            take.splice(k, 1);
          } else q.userData.lp = null;
        }
        for (const q of lights) {
          if (!q.userData.lp && take.length) {
            const c = take.shift(), l = c[1], tc = S.lampTint(l[0], l[1]);
            q.userData.lp = l;
            q.userData.w = Math.min(1, (edge - c[0]) / 14);
            q.position.set(tipX(l), tipY(l) - 0.1, tipZ(l));
            q.userData.up = tipY(l) > 6 ? 1.35 : 1; // פנס גבוה חזק יותר
            q.color.setRGB(tc[0], tc[1], tc[2]);
          }
          q.intensity = on * q.userData.w * 1.75 * (q.userData.up || 1);
        }
      },
    };
  };

  // ================= גשם =================
  S.makeRain = function (scene, touch) {
    const N = touch ? 500 : 2600, M = touch ? 90 : 420, r = G.rng(515);
    const base = new T.PlaneGeometry(1, 1), u = { time: { value: 0 }, amt: { value: 0 }, dry: { value: 0 }, cen: { value: new T.Vector3() }, col: { value: new T.Color() } };
    const mk = (n, vs, fs, ro) => {
      const g = new T.InstancedBufferGeometry(), a = new Float32Array(n * 4);
      for (let i = 0; i < a.length; i++) a[i] = r();
      g.index = base.index;
      g.setAttribute('position', base.attributes.position);
      g.setAttribute('uv', base.attributes.uv);
      g.setAttribute('iR', new T.InstancedBufferAttribute(a, 4));
      g.instanceCount = n;
      const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: T.DoubleSide }));
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = ro;
      scene.add(m);
      return m;
    };
    const HEAD = 'attribute vec4 iR; uniform float time, amt, dry; uniform vec3 cen; varying vec2 vUv; varying float vA;\n';
    // קופסה של 36 מטר סביב המצלמה: הטיפות קבועות בעולם ונכנסות מהצד השני
    const drops = mk(N, HEAD + `void main() { vUv = uv; float sp = 15.0 + 6.0 * iR.w; vec3 fall = vec3(-1.6, -sp, -1.1);
        vec3 b = vec3(36.0, 18.0, 36.0), p = iR.xyz * b + fall * time; p = mod(p - cen + b * 0.5, b) + cen - b * 0.5;
        vec3 dir = normalize(fall), v = isOrthographic ? vec3(0.577) : normalize(cameraPosition - p); float d = distance(cameraPosition, p);
        p += normalize(cross(dir, v)) * position.x * (0.009 + 0.0016 * d) - dir * position.y * (0.45 + 0.35 * iR.w);
        vA = amt * smoothstep(0.8, 2.6, d) * smoothstep(dry, dry + 0.5, d) * (1.0 - smoothstep(12.0, 18.0, d)) * step(iR.w, amt + 0.05) * step(0.02, p.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      'uniform vec3 col; varying vec2 vUv; varying float vA; void main() { float x = 1.0 - abs(vUv.x - 0.5) * 2.0; gl_FragColor = vec4(col, vA * x * smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y)) * 0.62); }', 70);
    // נתזים: כתר קטן בכל פגיעה, במקום חדש בכל מחזור
    const spl = mk(M, HEAD + `float h(float n) { return fract(sin(n) * 43758.5453); }
      void main() { vUv = uv; float t = time * (2.4 + iR.z) + iR.w * 9.0, k = fract(t), s = floor(t) * 1.7 + iR.x * 311.0;
        vec2 b = vec2(26.0), q = vec2(h(s), h(s + 4.1)) * b; q = mod(q - cen.xz + b * 0.5, b) + cen.xz - b * 0.5;
        vec3 p = vec3(q.x, 0.05, q.y); vec4 mv = viewMatrix * vec4(p, 1.0); float d = length(mv.xyz);
        mv.xy += vec2(position.x * (0.05 + 0.10 * k), (position.y + 0.5) * 0.11 * sin(k * 3.14));
        vA = amt * (1.0 - k) * smoothstep(1.0 + dry, 2.0 + dry, d) * (1.0 - smoothstep(9.0, 13.0, d)); gl_Position = projectionMatrix * mv; }`,
      'uniform vec3 col; varying vec2 vUv; varying float vA; void main() { vec2 q = vec2(abs(vUv.x - 0.5) * 2.0, vUv.y); float a = (1.0 - smoothstep(0.0, 0.28, abs(q.x - 0.25 - 0.6 * q.y))) * (1.0 - q.y) + 0.5 * (1.0 - smoothstep(0.0, 0.35, q.y)); gl_FragColor = vec4(col, a * vA * 0.75); }', 69);
    return {
      // dry: בתוך רכב — כמה מטרים סביב העיניים בלי טיפות
      update(dt, cam, rain, night, k, dry) {
        const on = rain > 0.01;
        drops.visible = spl.visible = on;
        if (!on) return;
        u.time.value = (u.time.value + dt) % 3600;
        u.amt.value = rain;
        u.dry.value = dry || 0;
        u.cen.value.copy(cam);
        u.col.value.setRGB(0.86, 0.9, 0.96).lerp(rc.setRGB(0.5, 0.5, 0.56), night);
        drops.geometry.instanceCount = Math.round(N * k);
        spl.geometry.instanceCount = Math.round(M * k);
      },
    };
  };

  // ================= מצב מזג האוויר =================
  // רטיבות: נרטב תוך כמה שניות, ומתייבש לאט אחרי שהגשם פוסק
  let wet = 0, over = 0;
  S.weather = function (dt, rain, cloud) {
    if (S.forceWet !== undefined) return (wet = over = S.forceWet);
    wet = rain > wet ? Math.min(rain, wet + dt * 0.14) : Math.max(rain, wet - dt * 0.011);
    const c = Math.max(rain, cloud || 0);
    over = G.moveToward ? G.moveToward(over, c, dt * 0.3) : c;
    return wet;
  };
  S.over = () => over;
  // מעדכן את הערכים המשותפים אחרי evalEnv
  S.share = function (rain, wetNow) {
    U.skSunV.value.set([E.sunV.x, E.sunV.y, E.sunV.z]);
    put(U.skHorS, E.horS, 1);
    put(U.skBnc, E.sun, E.moon ? 0 : E.si * 0.2);
    U.skP.value.set([0.1 + 0.9 * rain, wetNow, E.n, 1]);
  };
})();
