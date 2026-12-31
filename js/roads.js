// כבישים ומדרכות: אספלט עם בלאי, טלאים וסדקים, אבני שפה תלת־ממדיות (אדום־לבן, כחול־לבן, אפור),
// פינות מעוגלות בצמתים, וסימוני כביש במידות אמיתיות. js/city.js קורא ל־G.ROADS אם הקובץ נטען.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const S = G.STREET;
  if (!S || !S.hook) return;
  const R = (G.ROADS = {});

  function noisy(mat) {
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => {
      base(sh);
      sh.vertexShader = 'attribute float aHW;\nvarying float vHW;\nvarying vec2 vRUv;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHW = aHW;\nvRUv = uv;');
      sh.fragmentShader = 'varying float vHW;\nvarying vec2 vRUv;\n' + S.NOISE + sh.fragmentShader;
      // גרגירים: נורמל עדין מהצילום, רק מקרוב
      if (!S.low) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (nearK > 0.01) normal = normalize(normal + (viewMatrix * vec4(bump.x, 0.0, bump.y, 0.0)).xyz * nearK);');
    };
    return mat;
  }
  // צילומים עם גובה באלפא (data/roadtex.js); עד שנטענו או בלעדיהם נשארת הטקסטורה המצוירת
  const PH = !!(window.WALLTEX && window.WALLTEX.asph), ph = (k) => G.BLDG.photo(k); // js/buildings.js נטען אחרינו, לכן רק בזמן הבנייה
  const FIXA = PH ? 'diffuseColor.a /= max(sampledDiffuseColor.a, 0.004);\n' : '';
  const NEAR = 'float wDist = isOrthographic ? 60.0 : distance(cameraPosition, vWPos);\nfloat nearK = 1.0 - smoothstep(8.0, 32.0, wDist);\nvec2 bump = vec2(0.0);\n';
  const WETTAIL = 'if (uWet > 0.01) { ' + S.VIEW +
    'float g = 1.0 - max(wV.y, 0.0);\nfloat fr = mix(0.02 + 0.30 * pow(g, 6.0), 0.08 + 0.58 * pow(g, 3.0), pud);\n' +
    'vec3 rd = reflect(-wV, normalize(vec3((vn(vWPos.xz * 3.0) - 0.5) * 0.05, 1.0, (vn(vWPos.zx * 3.0) - 0.5) * 0.05)));\n' +
    'gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uHor, uTop, pow(max(rd.y, 0.0), 0.7)), uWet * fr); }';

  // ---------- אספלט ----------
  // vHW = חצי רוחב הכביש במטרים (0 = קצה עגול או פינה, בלי עקבות גלגלים)
  R.asphalt = (mat) => noisy(S.hook(PH ? Object.assign(mat, { map: ph('asph') }) : mat, 'rdAsphalt', NEAR + FIXA +
    'vec2 P = vWPos.xz;\nvec3 a1 = texture2D(map, P / 3.1).rgb, a2 = texture2D(map, vec2(P.y, -P.x) / 7.7 + 0.37).rgb;\n' +
    'diffuseColor.rgb = mix(a1, a2, 0.42) * vec3(1.02, 1.0, 0.97);\n' +
    (S.low ? '' : PH ? 'if (nearK > 0.01) { float e = 0.006, l0 = texture2D(map, P / 3.1).a; bump = vec2(texture2D(map, (P + vec2(e, 0.0)) / 3.1).a - l0, texture2D(map, (P + vec2(0.0, e)) / 3.1).a - l0) * -0.55; }\n' : 'if (nearK > 0.01) { float e = 0.012, l0 = a1.g; bump = vec2(texture2D(map, (P + vec2(e, 0.0)) / 3.1).g - l0, texture2D(map, (P + vec2(0.0, e)) / 3.1).g - l0) * -2.6; }\n') +
    'float big = vn(P * 0.045) * 0.6 + vn(P * 0.17) * 0.4;\nfloat tone = 1.06 + 0.4 * big;\n' +
    'if (vHW > 0.1) {\n' +
    '  float ac = (vRUv.x - 0.5) * 2.0 * vHW, al = vRUv.y * 2.0 * vHW, lw = vHW > 5.5 ? vHW * 0.5 : vHW;\n' +
    '  float q = fract(ac / lw + 10.0);\n' +
    // עקבות גלגלים מבריקות ופס שמן כהה באמצע הנתיב
    '  float tr = exp(-pow((q - 0.25) * 9.0, 2.0)) + exp(-pow((q - 0.75) * 9.0, 2.0));\n' +
    '  tone += 0.12 * tr * (0.5 + vn(vec2(al * 0.12, ac))) - 0.12 * exp(-pow((q - 0.5) * 7.0, 2.0)) * vn(vec2(al * 0.3, ac * 2.0));\n' +
    // טלאי תיקון מלבניים עם תפר זפת
    '  vec2 cs = vec2(9.0, lw), ci = floor(vec2(al, ac + 40.0 * lw) / cs), cp = (fract(vec2(al, ac + 40.0 * lw) / cs) - 0.5) * cs; float h = h2(ci + floor(vWPos.xz / 120.0) * 7.0);\n' +
    '  if (h > 0.80) { vec2 hs = vec2(1.0 + 2.6 * h2(ci + 3.0), lw * (0.22 + 0.2 * h2(ci + 5.0))), dq = abs(cp) - hs; float ed = max(dq.x, dq.y); float w = fwidth(ed) + 0.01;\n' +
    '    tone *= mix(1.0, 0.66 + 0.5 * h2(ci + 9.0), 1.0 - smoothstep(-w, w, ed)); tone *= 1.0 - 0.26 * (1.0 - smoothstep(0.02, 0.035 + w, abs(ed))) * (1.0 - smoothstep(30.0, 70.0, wDist)); }\n' +
    // אבק ולכלוך ליד אבן השפה
    '  float gu = smoothstep(vHW - 0.75, vHW, abs(ac));\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.33, 0.28), gu * (0.22 + 0.4 * vn(P * 1.3)));\n  tone *= 1.0 - 0.16 * gu;\n}\n' +
    // סדקים דקים, באזורים ישנים בלבד
    'float ck = abs(vn(P * 0.75 + vn(P * 2.3) * 0.7) - 0.5); float cm = smoothstep(0.6, 0.72, vn(P * 0.07 + 31.0)) * (1.0 - smoothstep(9.0, 24.0, wDist));\n' +
    'tone *= 1.0 - 0.24 * cm * (1.0 - smoothstep(0.002, 0.009, ck));\n' +
    'diffuseColor.rgb *= tone;\n' +
    'float pn = vn(P * 0.16) * 0.6 + vn(P * 0.47) * 0.3 + vn(P * 1.7) * 0.1;\nfloat pud = smoothstep(0.60, 0.67, pn);\n' +
    'diffuseColor.rgb *= mix(1.0, mix(0.55, 0.36, pud), uWet);', WETTAIL));

  // ---------- מדרכה: אבנים משתלבות ----------
  // u=0 בצד הכביש; טקסטורה אחת = 2.8 מטר רוחב × 2 מטר אורך
  R.paveTex = () => {
    if (PH) return ph('pave');
    const t = G.canvasTex(512, 512, (g) => {
      const r = G.rng(3301), K = 512 / (G.SMOOTH ? 1 : 1), cols = 14, rows = 20, w = K / cols, h = K / rows;
      g.fillStyle = '#8d877c';
      g.fillRect(0, 0, K, K);
      for (let y = 0; y < rows; y++)
        for (let x = -1; x < cols; x++) {
          const px = (x + (y % 2 ? 0.5 : 0)) * w, l = 172 + r() * 26, warm = r() * 10, red = x + (y % 2 ? 0.5 : 0) >= 10 && x + (y % 2 ? 0.5 : 0) < 11;
          g.fillStyle = red ? 'rgb(' + [l - 22, l - 66, l - 82].map((v) => v | 0).join(',') + ')' : 'rgb(' + [l + warm * 0.4, l - 3, l - 13 - warm].map((v) => v | 0).join(',') + ')';
          g.fillRect(px + 1.2, y * h + 1.2, w - 2.4, h - 2.4);
          g.fillStyle = 'rgba(255,255,255,.16)';
          g.fillRect(px + 1.2, y * h + 1.2, w - 2.4, 1.6);
          g.fillStyle = 'rgba(0,0,0,.12)';
          g.fillRect(px + 1.2, (y + 1) * h - 3, w - 2.4, 1.6);
          for (let k = 0; k < 7; k++) {
            g.fillStyle = r() < 0.5 ? 'rgba(60,55,48,.13)' : 'rgba(255,250,240,.13)';
            g.fillRect(px + 2 + r() * (w - 6), y * h + 2 + r() * (h - 6), 2, 2);
          }
        }
      // אבן גן בקצה הרחוק מהכביש
      g.fillStyle = '#a9a398';
      g.fillRect(K - 16, 0, 16, K);
      g.fillStyle = 'rgba(40,36,30,.5)';
      g.fillRect(K - 18, 0, 2, K);
      for (let y = 0; y < 2; y++) g.fillRect(K - 16, (y * K) / 2, 16, 2);
    }, true, true);
    t.anisotropy = 8;
    return t;
  };
  // מרצפות גדולות לרחבות שלפני חנויות (2×2 מטר)
  R.slabTex = () => {
    if (PH) return ph('slab');
    const t = G.canvasTex(256, 256, (g) => {
      const r = G.rng(515), N = 5, w = 256 / N;
      g.fillStyle = '#857e72';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const l = 186 + r() * 20;
          g.fillStyle = 'rgb(' + [l, l - 6, l - 18].map((v) => v | 0).join(',') + ')';
          g.fillRect(x * w + 1, y * w + 1, w - 2, w - 2);
          for (let k = 0; k < 40; k++) {
            g.fillStyle = r() < 0.5 ? 'rgba(80,72,60,.14)' : 'rgba(255,250,240,.16)';
            g.fillRect(x * w + 2 + r() * (w - 5), y * w + 2 + r() * (w - 5), 1.5, 1.5);
          }
        }
    }, true, true);
    t.anisotropy = 8;
    return t;
  };
  R.pave = (mat) => noisy(S.hook(mat, 'rdPave', NEAR + FIXA +
    // תבליט האבנים: שיפוע הגובה בטקסטורה, מתורגם לכיווני העולם דרך הנגזרות של הקואורדינטות
    (S.low ? '' : PH ? '{ vec2 dx = dFdx(vWPos.xz), dy = dFdy(vWPos.xz), ux = dFdx(vRUv), uy = dFdy(vRUv); float det = dx.x * dy.y - dx.y * dy.x, e = 0.0014, l0 = texture2DGradEXT(map, vRUv, ux, uy).a;\n' +
      'float hu = (texture2DGradEXT(map, vRUv + vec2(e, 0.0), ux, uy).a - l0) / e, hv = (texture2DGradEXT(map, vRUv + vec2(0.0, e), ux, uy).a - l0) / e, gx = hu * ux.x + hv * ux.y, gy = hu * uy.x + hv * uy.y;\n' +
      'if (abs(det) > 1e-10) bump = clamp(vec2(gx * dy.y - gy * dx.y, gy * dx.x - gx * dy.x) / det * -0.006, -0.55, 0.55); }\n' : 'if (nearK > 0.01) { float l0 = sampledDiffuseColor.g; vec2 dx = dFdx(vWPos.xz), dy = dFdy(vWPos.xz); float gx = dFdx(l0), gy = dFdy(l0), det = dx.x * dy.y - dx.y * dy.x; if (abs(det) > 1e-9) bump = clamp(vec2(gx * dy.y - gy * dx.y, gy * dx.x - gx * dy.x) / det * -0.012, -0.35, 0.35); }\n') +
    'vec2 P = vWPos.xz;\nfloat st = vn(P * 0.35) * 0.55 + vn(P * 1.9) * 0.45;\ndiffuseColor.rgb *= 0.80 + 0.32 * st;\n' +
    // כתמי מסטיק ושמן
    'vec2 gi = floor(P * 1.4), gp = fract(P * 1.4) - 0.2 - 0.6 * vec2(h2(gi), h2(gi + 7.0)); if (h2(gi + 3.0) > 0.72) diffuseColor.rgb *= 1.0 - 0.38 * (1.0 - smoothstep(0.025, 0.045, length(gp))) * nearK;\n' +
    'float pud = smoothstep(0.66, 0.74, vn(P * 0.4));\ndiffuseColor.rgb *= mix(1.0, mix(0.66, 0.5, pud), uWet);', WETTAIL.replace('uWet * fr)', 'uWet * fr * 0.8)')));

  // צבע סימון שחוק
  const markMat = () => {
    const at = PH ? ph('asph') : null;
    const m = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    S.hook(m, 'rdMark', 'vec2 P = vWPos.xz; float wn = vn(P * 2.1) * 0.5 + vn(P * 9.0) * 0.35 + vn(P * 0.3) * 0.15' + (at ? ' + (texture2D(uAsp, P / 3.1).a - 0.44) * 0.55' : '') + ';\ndiffuseColor.a *= 0.93 * smoothstep(0.16, 0.42, wn);\ndiffuseColor.rgb *= (0.84 + 0.2 * vn(P * 0.8)) * (1.0 - 0.3 * uWet);', '');
    const b = m.onBeforeCompile;
    m.onBeforeCompile = (sh) => { b(sh); if (at) sh.uniforms.uAsp = { value: at }; sh.fragmentShader = (at ? 'uniform sampler2D uAsp;\n' : '') + S.NOISE + sh.fragmentShader; };
    return m;
  };

  // אבן שפה מבטון עם צבע שמתקלף. aCU: x = מטרים לאורך (מישק בכל מטר), y = לרוחב: שלילי בפאה שמול הכביש, 0 בקצה, מעל 0.16 שיפוע המדרכה
  const curbMatOf = () => {
    const m = new T.MeshLambertMaterial({ vertexColors: true });
    if (!PH) return m;
    S.hook(m, 'rdCurb', 'float wDist = isOrthographic ? 60.0 : distance(cameraPosition, vWPos), nk = 1.0 - smoothstep(10.0, 36.0, wDist);\nvec2 P = vWPos.xz, cu = vCU.xy, bump = vec2(0.0); vec4 cb = texture2D(uCb, cu + vec2(0.0, floor(cu.x) * 0.37));\n' +
      'vec3 pc = vColor.rgb; float mx = max(pc.r, max(pc.g, pc.b)), mn = min(pc.r, min(pc.g, pc.b)), pt = clamp(step(0.2, mx - mn) + step(0.78, mx) + step(mx, 0.3), 0.0, 1.0);\n' +
      'float edge = 1.0 - smoothstep(0.0, 0.03, abs(cu.y)), id = fract(sin(floor(cu.x) * 12.99) * 437.5);\n' +
      'float we = smoothstep(0.60, 0.80, vn(P * 1.7 + 5.0) * 0.38 + vn(P * 8.0) * 0.22 + vn(P * 31.0) * 0.12 + (1.0 - cb.a) * 0.30 + edge * 0.10 + id * 0.12);\n' +
      'vec3 co = vec3(0.60, 0.585, 0.55) * (0.88 + 0.2 * id) * cb.rgb * 2.0, col = mix(co, pc * (0.62 + 0.72 * cb.g), pt * (1.0 - 0.88 * we));\n' +
      // לכלוך למטה, סימני צמיגים על הפאה, ומישק בין האבנים
      'float fc = 1.0 - step(-0.002, cu.y); col *= 1.0 - fc * (0.42 * (1.0 - smoothstep(-0.115, -0.05, cu.y)) + 0.30 * smoothstep(0.55, 0.75, vn(vec2(cu.x * 1.3, cu.y * 30.0))));\n' +
      'float jd = min(fract(cu.x), 1.0 - fract(cu.x)), jw = fwidth(cu.x); col *= 1.0 - 0.62 * (1.0 - smoothstep(0.004, 0.010 + jw, jd)) * (1.0 - smoothstep(0.03, 0.12, jw));\n' +
      'vec4 pv = texture2D(uPv, vec2((cu.y - 0.16) / 2.8, cu.x * 0.5)); float sl = smoothstep(0.158, 0.164, cu.y); col = mix(col, pv.rgb * (0.80 + 0.32 * (vn(P * 0.35) * 0.55 + vn(P * 1.9) * 0.45)), sl);\n' +
      'diffuseColor.rgb = col / max(pc, vec3(0.02)) * mix(1.0, 0.62, uWet);', '');
    const b = m.onBeforeCompile;
    m.onBeforeCompile = (sh) => {
      b(sh);
      sh.uniforms.uCb = { value: ph('curb') };
      sh.uniforms.uPv = { value: ph('pave') };
      sh.vertexShader = 'attribute vec3 aCU;\nvarying vec3 vCU;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCU = aCU;');
      sh.fragmentShader = 'uniform sampler2D uCb, uPv;\nvarying vec3 vCU;\n' + S.NOISE + sh.fragmentShader
        // הקצה העליון של האבן מעוגל, ופני הבטון מחוספסים מקרוב
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * 0.8 * smoothstep(-0.03, 0.0, vCU.y) * (1.0 - step(0.0, vCU.y)));' +
          (S.low ? '' : '\nif (nk > 0.01) normal = normalize(normal + (viewMatrix * vec4((texture2D(uCb, cu + vec2(0.006, floor(cu.x) * 0.37)).a - cb.a), 0.0, (texture2D(uCb, cu + vec2(0.0, 0.006 + floor(cu.x) * 0.37)).a - cb.a), 0.0)).xyz * -0.7 * nk * (1.0 - sl));'));
    };
    return m;
  };

  // ================= גאומטריה לפי אריח =================
  // ctx: { W, roads, near, gnode, TILE, roadMat }
  R.init = function (ctx) {
    const { W, roads, near, gnode, TILE, roadMat } = ctx;
    // ---------- צמתים: זרועות ממוינות לפי זווית ----------
    const nodes = new Map();
    for (const rd of roads) {
      if (rd.cls === 'path') continue;
      rd.arm = rd.pts.map(() => ({}));
      let acc = 0;
      rd.acc = [0];
      for (let i = 0; i < rd.pts.length - 1; i++) {
        const a = rd.pts[i], b = rd.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        acc += L;
        rd.acc.push(acc);
        if (L < 0.01) continue;
        const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
        const f = { rd, dx, dz, h: rd.w / 2, L, cutL: 0, cutR: 0 }, k = { rd, dx: -dx, dz: -dz, h: rd.w / 2, L, cutL: 0, cutR: 0 };
        rd.arm[i].f = f;
        rd.arm[i + 1].b = k;
        for (const [p, arm] of [[a, f], [b, k]]) {
          const n = gnode(p[0], p[1]);
          if (!nodes.has(n)) nodes.set(n, { x: n.x, z: n.z, arms: [], corners: [], real: false, major: false });
          const nd = nodes.get(n);
          nd.arms.push(arm);
          arm.nd = nd;
        }
      }
    }
    const byTile = new Map(), tkey = (x, z) => Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    for (const nd of nodes.values()) {
      const A = nd.arms;
      nd.real = A.filter((a) => a.rd.t !== 'service').length >= 3;
      nd.major = A.some((a) => a.rd.cls === 'major');
      if (A.length < 2) continue;
      for (const a of A) a.ang = Math.atan2(a.dz, a.dx);
      A.sort((p, q) => p.ang - q.ang);
      for (let i = 0; i < A.length; i++) {
        const a = A[i], b = A[(i + 1) % A.length];
        let th = b.ang - a.ang;
        if (th <= 0) th += Math.PI * 2;
        if (th > 3.25) {
          // צד חיצוני של עיקול: קשת סביב הצומת
          if (a.rd.t !== 'service' && b.rd.t !== 'service') nd.corners.push({ arc: true, cx: nd.x, cz: nd.z, r: (a.h + b.h) / 2, a0: a.ang + Math.PI / 2, a1: b.ang - Math.PI / 2 + (b.ang < a.ang ? Math.PI * 2 : 0), out: 1, rd: a.rd });
          continue;
        }
        if (th > 2.8 || th < 0.35) continue;
        const s = Math.sin(th), c = Math.cos(th), pa = (b.h + a.h * c) / s, pb = (a.h + b.h * c) / s;
        const px = nd.x + (b.h * a.dx + a.h * b.dx) / s, pz = nd.z + (b.h * a.dz + a.h * b.dz) / s;
        const tl = Math.tan(th / 2), serv = a.rd.t === 'service' || b.rd.t === 'service';
        // רדיוס הפינה, כל עוד יש מקום על שתי הזרועות
        let r = A.length < 3 ? 1.5 : serv ? 1.4 : a.rd.cls === 'major' && b.rd.cls === 'major' ? 5 : 3.4;
        r = Math.min(r, (a.L * 0.8 - pa) * tl, (b.L * 0.8 - pb) * tl);
        if (r < 0.4) {
          a.cutR = Math.max(a.cutR, Math.min(pa, a.L));
          b.cutL = Math.max(b.cutL, Math.min(pb, b.L));
          continue;
        }
        const t = r / tl;
        a.cutR = pa + t;
        b.cutL = pb + t;
        const mx = a.dx + b.dx, mz = a.dz + b.dz, ml = Math.hypot(mx, mz) || 1, cd = r / Math.sin(th / 2);
        const cx = px + (mx / ml) * cd, cz = pz + (mz / ml) * cd;
        let a0 = Math.atan2(pz + a.dz * t - cz, px + a.dx * t - cx), a1 = Math.atan2(pz + b.dz * t - cz, px + b.dx * t - cx);
        const d = G.wrapAngle(a1 - a0);
        nd.corners.push({ cx, cz, r, a0, a1: a0 + d, px, pz, out: -1, rd: a.rd, curb: !(a.rd.t === 'service' && b.rd.t === 'service') });
      }
      if (nd.corners.length) {
        const k = tkey(nd.x, nd.z);
        if (!byTile.has(k)) byTile.set(k, []);
        byTile.get(k).push(nd);
      }
    }
    // הרמזורים נקבעים בתנועה (js/traffic.js), אחרי בניית העיר ולפני האריח הראשון
    const mk0 = G.makeTraffic;
    if (mk0)
      G.makeTraffic = function (api) {
        const t = mk0(api);
        W.signalSpots = (t && t.signals) || [];
        G.makeTraffic = mk0;
        return t;
      };
    const curbMat = curbMatOf(), marks = markMat();
    const C = (h) => new T.Color(h);
    const RED = C('#b5332a'), WHT = C('#dedad0'), BLU = C('#2b62ae'), PAVE = C('#aaa498'), GREYS = ['#a7a59e', '#9d9b94', '#b1aea6', '#a19f98'].map(C), MW = C('#ecebe4'), MY = C('#e9b92e');

    return function (t, add) {
      const x0 = t.cx - TILE / 2, x1 = t.cx + TILE / 2, z0 = t.cz - TILE / 2, z1 = t.cz + TILE / 2;
      const mine = (x, z) => x >= x0 && x < x1 && z >= z0 && z < z1;
      const segs = [];
      near(x0 - 8, z0 - 8, x1 + 8, z1 + 8, (o) => { if (o.t === 4 && o.drive) segs.push(o); });
      const cb = { p: [], n: [], c: [], u: [] }, mb = { p: [], c: [] }, fb = { p: [] };
      const inOther = (x, z, rd, list) => {
        for (const o of list || segs) {
          if (o.rd === rd) continue;
          const ex = o.bx - o.ax, ez = o.bz - o.az, L2 = ex * ex + ez * ez, q = L2 ? G.clamp(((x - o.ax) * ex + (z - o.az) * ez) / L2, 0, 1) : 0;
          const dx = x - o.ax - ex * q, dz = z - o.az - ez * q, r = o.w / 2 - 0.12;
          if (dx * dx + dz * dz < r * r) return true;
        }
        return false;
      };
      // ---------- אבן שפה ----------
      const Y0 = 0.03, CW = 0.16, SL = 0.34;
      const V3 = (b, a) => b.push(a[0], a[1], a[2]);
      const quad = (A, B, D, E, nx, ny, nz, c, sa, sb, v0, v1) => {
        // לפי הנורמל הרצוי
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2];
        const ok = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz > 0;
        for (const q of ok ? [A, B, D, A, D, E] : [A, D, B, A, E, D]) {
          V3(cb.p, q);
          cb.n.push(nx, ny, nz);
          cb.c.push(c.r, c.g, c.b);
          cb.u.push(q === A || q === E ? sa : sb, q === A || q === B ? v0 : v1, 0);
        }
      };
      // n0,n1 = כיוון החוצה מהכביש בכל קצה
      const curb = (ax, az, bx, bz, n0, n1, c, hA, hB, sa, sb) => {
        const at = (x, z, n, o, y) => [x + n[0] * o, y, z + n[1] * o], ya = Y0 + hA, yb = Y0 + hB;
        const nx = (n0[0] + n1[0]) / 2, nz = (n0[1] + n1[1]) / 2;
        quad(at(ax, az, n0, 0, Y0), at(bx, bz, n1, 0, Y0), at(bx, bz, n1, 0.02, yb), at(ax, az, n0, 0.02, ya), -nx, 0.15, -nz, c, sa, sb, -CH, 0);
        quad(at(ax, az, n0, 0.02, ya), at(bx, bz, n1, 0.02, yb), at(bx, bz, n1, CW, yb), at(ax, az, n0, CW, ya), 0, 1, 0, c, sa, sb, 0, CW);
        // המדרכה יורדת בעדינות מגובה האבן
        quad(at(ax, az, n0, CW, ya), at(bx, bz, n1, CW, yb), at(bx, bz, n1, CW + SL, Y0 + 0.004), at(ax, az, n0, CW + SL, Y0 + 0.004), nx * 0.2, 0.98, nz * 0.2, PAVE, sa, sb, CW, CW + SL);
      };
      const hash = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
      const CH = 0.115;
      const colorAt = (rd, k, edge, inner) => {
        if (inner) return k % 2 ? WHT : GREYS[0].clone().multiplyScalar(0.28);
        const u = hash(rd.pts[0][0], rd.pts[0][1]);
        // אדום־לבן רק ליד הצומת, וברחובות מגורים קטנים רק בחלק מהם; כחול־לבן איפה שחונים
        if (edge < (rd.cls === 'major' ? 12 : 7) && (rd.cls === 'major' || u < 0.62)) return k % 2 ? WHT : RED;
        if (u < (rd.cls === 'major' ? (W.parkWide && W.parkWide(rd.w) ? 0.8 : 0.45) : 0.3)) return k % 2 ? WHT : BLU;
        return GREYS[(hash(k, u * 99) * 4) | 0];
      };
      // ---------- סימונים ----------
      const mq = (ax, az, bx, bz, cx, cz, dx, dz, c) => {
        const up = (bz - az) * (cx - ax) - (bx - ax) * (cz - az) > 0;
        for (const q of up ? [[ax, az], [bx, bz], [cx, cz], [ax, az], [cx, cz], [dx, dz]] : [[ax, az], [cx, cz], [bx, bz], [ax, az], [dx, dz], [cx, cz]]) {
          mb.p.push(q[0], 0.046, q[1]);
          mb.c.push(c.r, c.g, c.b);
        }
      };
      for (const o of segs) {
        const rd = o.rd;
        if (rd.cls === 'path' || rd.t === 'service') continue;
        let i = -1;
        for (let k = 0; k < rd.pts.length - 1; k++) if (rd.pts[k][0] === o.ax && rd.pts[k][1] === o.az && rd.pts[k + 1][0] === o.bx && rd.pts[k + 1][1] === o.bz) { i = k; break; }
        if (i < 0 || !rd.arm[i].f) continue;
        const f = rd.arm[i].f, b = rd.arm[i + 1].b, L = f.L, ux = f.dx, uz = f.dz, nx = -uz, nz = ux, h = rd.w / 2, S0 = rd.acc[i];
        const J0 = f.nd.real, J1 = b.nd.real;
        const bx0 = Math.min(o.ax, o.bx) - h - 1, bx1 = Math.max(o.ax, o.bx) + h + 1, bz0 = Math.min(o.az, o.bz) - h - 1, bz1 = Math.max(o.az, o.bz) + h + 1;
        const close = segs.filter((q) => q.rd !== rd && Math.min(q.ax, q.bx) - q.w / 2 < bx1 && Math.max(q.ax, q.bx) + q.w / 2 > bx0 && Math.min(q.az, q.bz) - q.w / 2 < bz1 && Math.max(q.az, q.bz) + q.w / 2 > bz0);
        for (const side of [1, -1]) {
          const s0 = side > 0 ? f.cutR : f.cutL, s1 = L - (side > 0 ? b.cutL : b.cutR);
          const N = [nx * side, nz * side];
          for (let k = Math.floor((S0 + s0) / 1); k < S0 + s1; k++) {
            const a = Math.max(s0, k - S0), e = Math.min(s1, k + 1 - S0);
            if (e - a < 0.05) continue;
            const m = (a + e) / 2, mx = o.ax + ux * m + N[0] * h, mz = o.az + uz * m + N[1] * h;
            if (!mine(mx, mz) || inOther(mx + N[0] * 0.05, mz + N[1] * 0.05, rd, close)) continue;
            const edge = Math.min(J0 ? m - s0 : 99, J1 ? s1 - m : 99);
            curb(o.ax + ux * a + N[0] * h, o.az + uz * a + N[1] * h, o.ax + ux * e + N[0] * h, o.az + uz * e + N[1] * h, N, N, colorAt(rd, k, edge, (rd.split || rd.isl) && side < 0), CH, CH, a + S0, e + S0);
          }
        }
        // פס בין s0..s1 לאורך, בין l0..l1 לרוחב
        const line = (s0, s1, l0, l1, c) => {
          const m = (s0 + s1) / 2, l = (l0 + l1) / 2;
          if (s1 - s0 < 0.1 || !mine(o.ax + ux * m + nx * l, o.az + uz * m + nz * l)) return;
          const at = (s, q) => [o.ax + ux * s + nx * q, o.az + uz * s + nz * q], A = at(s0, l0), B = at(s0, l1), D = at(s1, l1), E = at(s1, l0);
          mq(A[0], A[1], B[0], B[1], D[0], D[1], E[0], E[1], c);
        };
        const c0 = J0 ? Math.max(f.cutL, f.cutR, 3) + 0.3 : 0, c1 = L - (J1 ? Math.max(b.cutL, b.cutR, 3) + 0.3 : 0);
        const sig = (nd) => nd.sig !== undefined ? nd.sig : (nd.sig = (W.signalSpots || []).some((q) => Math.hypot(q.x - nd.x, q.z - nd.z) < 1));
        const z0s = J0 && sig(f.nd) ? Math.max(c0, 8.1) : c0, z1s = J1 && sig(b.nd) ? Math.min(c1, L - 8.1) : c1;
        const dashed = (l, on, gap, hw, c) => {
          for (let k = Math.floor((S0 + z0s) / (on + gap)); k * (on + gap) < S0 + z1s; k++) line(Math.max(z0s, k * (on + gap) - S0), Math.min(z1s, k * (on + gap) + on - S0), l - hw, l + hw, c);
        };
        const solid = (a, e, l, hw, c) => {
          a = Math.max(a, z0s);
          e = Math.min(e, z1s);
          for (let s = a; s < e; s += 10) line(s, Math.min(e, s + 10), l - hw, l + hw, c);
        };
        if (rd.cls === 'major') {
          if (rd.oneway) {
            if (rd.lanes === 3) {
              dashed(-rd.w / 6, 3, 6, 0.06, MW);
              if (!rd.bus) dashed(rd.w / 6, 3, 6, 0.06, MW);
              else {
                // נת״צ: קו צהוב מקוטע ומעוינים צהובים בנתיב הימני
                dashed(rd.w / 6, 2, 2, 0.08, MY);
                for (let k = Math.floor((S0 + z0s) / 20); k * 20 + 1 < S0 + z1s; k++) {
                  const s = k * 20 + 10 - S0, l = rd.w / 3;
                  if (s < z0s + 1 || s > z1s - 1) continue;
                  const at = (a, q) => [o.ax + ux * a + nx * q, o.az + uz * a + nz * q], A = at(s - 1.5, l), B = at(s, l + 0.55), C = at(s + 1.5, l), D = at(s, l - 0.55);
                  if (mine((A[0] + C[0]) / 2, (A[1] + C[1]) / 2)) mq(A[0], A[1], B[0], B[1], C[0], C[1], D[0], D[1], MY);
                }
              }
            } else if (rd.w >= 6) dashed(0, 3, 6, 0.06, MW);
          } else if (rd.w >= 11.5) {
            solid(0, L, 0.14, 0.06, MW);
            solid(0, L, -0.14, 0.06, MW);
            for (const l of [h / 2, -h / 2]) dashed(l, 3, 6, 0.06, MW);
          } else {
            // קו לבן מקוטע באמצע, ורציף בגישה לצומת
            const ap = 17, a = J0 ? z0s + ap : 0, e = J1 ? z1s - ap : L;
            if (J0) solid(0, Math.min(a, L), 0, 0.065, MW);
            if (J1) solid(Math.max(e, J0 ? a : 0), L, 0, 0.065, MW);
            for (let k = Math.floor((S0 + a) / 8); k * 8 < S0 + e; k++) line(Math.max(a, k * 8 - S0), Math.min(e, k * 8 + 3 - S0), -0.065, 0.065, MW);
          }
          if (rd.t === 'trunk' || rd.t === 'primary') for (const l of [h - 0.35, -h + 0.35]) solid(0, L, l, 0.06, MY);
        }
        // כניסה לצומת: קו עצירה ברמזור, משולשי ״תן זכות קדימה״ ומעבר חצייה ברחוב קטן שנכנס לראשי
        for (const [nd, J, dir] of [[f.nd, J0, -1], [b.nd, J1, 1]]) {
          if (!J || rd.split || (rd.oneway && dir < 0)) continue; // בדרך רמתיים הסימון מ־js/landmarks.js
          // מרחק d מהצומת, היסט ימני l ביחס לכיוון הנסיעה אל הצומת
          const at = (d, l) => {
            const s = dir > 0 ? L - d : d;
            return [o.ax + ux * s + nx * l * dir, o.az + uz * s + nz * l * dir];
          };
          const box = (d0, d1, l0, l1, c) => {
            const A = at(d0, l0), B = at(d0, l1), D = at(d1, l1), E = at(d1, l0);
            if (mine((A[0] + D[0]) / 2, (A[1] + D[1]) / 2)) mq(A[0], A[1], B[0], B[1], D[0], D[1], E[0], E[1], c);
          };
          const tri = (P, Q, X, c) => { if (mine(P[0], P[1])) mq(P[0], P[1], Q[0], Q[1], X[0], X[1], X[0], X[1], c); };
          const l0 = rd.oneway ? -h + 0.3 : 0.15, l1 = h - 0.3, cut = Math.max(dir > 0 ? Math.max(b.cutL, b.cutR) : Math.max(f.cutL, f.cutR), 3);
          if (sig(nd)) {
            if (L < 12) continue;
            box(8, 8.4, l0, l1, MW);
            if (rd.cls === 'major' && L > 20) {
              // חצים לפני הצומת, אחד לכל נתיב
              const lanes = rd.w >= 11.5 && !rd.oneway ? [h * 0.25, h * 0.75] : rd.oneway && rd.w >= 6 ? [-h / 2, h / 2] : [h / 2];
              lanes.forEach((l, k) => {
                const turn = lanes.length > 1 && k === 0;
                box(12.4, 15.6, l - 0.08, l + 0.08, MW);
                if (turn) {
                  box(12.4, 12.62, l - 0.55, l + 0.08, MW);
                  tri(at(12.05, l - 0.5), at(12.97, l - 0.5), at(12.51, l - 1.15), MW);
                } else tri(at(12.5, l - 0.36), at(12.5, l + 0.36), at(11.1, l), MW);
              });
            }
          } else if (nd.major && rd.cls !== 'major' && L > cut + 6) {
            for (let l = l0 + 0.25; l < l1 - 0.2; l += 0.62) tri(at(cut + 0.95, l - 0.2), at(cut + 0.95, l + 0.2), at(cut + 0.3, l), MW);
            if (hash(nd.x, nd.z + rd.pts[0][0]) < 0.55 && L > cut + 9) for (let l = -h + 0.45; l < h - 0.3; l += 0.95) box(cut + 1.9, cut + 4.5, l, Math.min(h - 0.2, l + 0.48), MW);
          }
        }
      }
      // ---------- פינות מעוגלות ----------
      for (const nd of byTile.get(t.key) || [])
        for (const q of nd.corners) {
          const d = q.a1 - q.a0, n = Math.max(3, Math.ceil((Math.abs(d) * q.r) / 0.9));
          for (let k = 0; k < n; k++) {
            const A = q.a0 + (d * k) / n, B = q.a0 + (d * (k + 1)) / n, p = [q.cx + Math.cos(A) * q.r, q.cz + Math.sin(A) * q.r], e = [q.cx + Math.cos(B) * q.r, q.cz + Math.sin(B) * q.r];
            if (!q.arc) {
              const up = (p[1] - q.pz) * (e[0] - q.px) - (p[0] - q.px) * (e[1] - q.pz) > 0;
              for (const v of up ? [[q.px, q.pz], p, e] : [[q.px, q.pz], e, p]) fb.p.push(v[0], 0.034, v[1]);
              if (!q.curb) continue;
            }
            const mx = (p[0] + e[0]) / 2, mz = (p[1] + e[1]) / 2, m = (A + B) / 2;
            let blocked = false;
            // לא בתוך כביש אחר (כולל שתי הזרועות עצמן, אם הפינה צפופה)
            if (inOther(mx + Math.cos(m) * q.out * 0.25, mz + Math.sin(m) * q.out * 0.25, null)) blocked = true;
            if (!blocked) curb(p[0], p[1], e[0], e[1], [Math.cos(A) * q.out, Math.sin(A) * q.out], [Math.cos(B) * q.out, Math.sin(B) * q.out], nd.real ? (k % 2 ? WHT : RED) : GREYS[k % 4], CH, CH, k, k + 1);
          }
        }
      const geo = (p, extra) => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
        for (const k in extra) g.setAttribute(k, new T.Float32BufferAttribute(extra[k], 3));
        if (!extra.normal) {
          const n = new Float32Array(p.length);
          for (let i = 1; i < n.length; i += 3) n[i] = 1;
          g.setAttribute('normal', new T.BufferAttribute(n, 3));
        }
        g.computeBoundingSphere();
        return g;
      };
      if (cb.p.length) {
        const m = new T.Mesh(geo(cb.p, { normal: cb.n, color: cb.c, aCU: cb.u }), curbMat);
        m.receiveShadow = true;
        add(m);
      }
      if (mb.p.length) {
        const m = new T.Mesh(geo(mb.p, { color: mb.c }), marks);
        m.renderOrder = 4.5;
        m.receiveShadow = true;
        add(m);
      }
      if (fb.p.length) {
        const g = geo(fb.p, {}), uv = new Float32Array((fb.p.length / 3) * 2);
        g.setAttribute('uv', new T.BufferAttribute(uv, 2));
        g.setAttribute('aHW', new T.BufferAttribute(new Float32Array(fb.p.length / 3), 1));
        const m = new T.Mesh(g, roadMat);
        m.renderOrder = 3.5;
        m.receiveShadow = true;
        add(m);
      }
    };
  };
})();
