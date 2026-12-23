// פירוט הרחוב: השתקפויות בחלונות, כביש רטוב, ספסלים, פחים, שיחים, סוככים ודשא תלת־ממדי ליד השחקן.
// הכול בקוד, בלי קבצים נוספים. js/city.js משתמש ב־G.STREET אם הקובץ נטען.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const low = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

  // צבעי השמיים והשמש — המשחק מחבר אותם לשמיים האמיתיים (js/game.js), כך שההשתקפות משתנה עם השעה
  const U = {
    uTop: { value: new T.Color(0x5fa8e0) }, uHor: { value: new T.Color(0xd8ecf8) },
    uSunV: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color(0xffffff) }, uWet: { value: 0 },
  };
  const HEAD =
    'uniform vec3 uTop, uHor, uSunV, uSunC; uniform float uWet;\nvarying vec3 vWPos;\n' +
    'vec3 skyAt(vec3 d) {\n' +
    '  vec3 c = mix(uHor, uTop, pow(max(d.y, 0.0), 0.55));\n' +
    // קו בתים מדומה באופק, כדי שההשתקפות לא תהיה חלקה מדי
    '  float a = atan(d.x, d.z) * 9.0; float roof = 0.10 + 0.07 * fract(sin(floor(a) * 78.23) * 437.5);\n' +
    '  c = mix(c * vec3(0.42, 0.42, 0.44), c, smoothstep(roof - 0.015, roof + 0.015, d.y));\n' +
    '  return c + uSunC * (pow(max(dot(d, uSunV), 0.0), 350.0) * 1.6 + pow(max(dot(d, uSunV), 0.0), 24.0) * 0.18);\n}\n';
  function hook(mat, key, body, tail) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = HEAD + sh.fragmentShader;
      if (body) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + body);
      if (tail) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', tail + '\n#include <fog_fragment>');
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }
  const VIEW = 'vec3 wV = normalize(cameraPosition - vWPos);\nif (isOrthographic) wV = vec3(0.577);\n';

  const S = (G.STREET = { U, low });
  // חלונות: מזהים את הזכוכית לפי הגוון הכחול בטקסטורה, ומשקפים בה שמיים, בתים ושמש
  S.glass = (mat) => hook(mat, 'stGlass', '',
    '#ifdef USE_MAP\n{ vec3 tx = sampledDiffuseColor.rgb; float gl = smoothstep(0.03, 0.12, tx.b - tx.r) * (1.0 - smoothstep(0.55, 0.75, tx.r));\n' +
    'gl *= 1.0 - clamp(dot(totalEmissiveRadiance, vec3(0.6)), 0.0, 1.0);\n' + VIEW +
    'vec3 wN = inverseTransformDirection(normal, viewMatrix);\n' +
    // כל שמשה מוטה קצת אחרת — כמו בבניין אמיתי
    'vec2 pane = floor(vec2(dot(vWPos.xz, vec2(-wN.z, wN.x)) / 2.0, vWPos.y / 3.2)); float pr = fract(sin(dot(pane, vec2(12.99, 78.23))) * 43758.5) - 0.5;\n' +
    'wN = normalize(wN + vec3(wN.z, 0.35, -wN.x) * pr * 0.09);\n' +
    'float fr = 0.28 + 0.62 * pow(1.0 - max(dot(wV, wN), 0.0), 3.0);\n' +
    'gl_FragColor.rgb = mix(gl_FragColor.rgb, skyAt(reflect(-wV, wN)), gl * fr); }\n#endif');
  // כביש: כתמים עדינים ששוברים את החזרתיות, ובגשם — רטוב עם שלוליות שמשקפות את השמיים
  const NOISE =
    'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
    'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }\n';
  S.road = (mat) => {
    hook(mat, 'stRoad',
      'float pn = vn(vWPos.xz * 0.16) * 0.6 + vn(vWPos.xz * 0.47) * 0.3 + vn(vWPos.xz * 1.7) * 0.1;\nfloat pud = smoothstep(0.60, 0.67, pn);\n' +
      'diffuseColor.rgb *= (0.88 + 0.24 * pn) * mix(1.0, mix(0.55, 0.36, pud), uWet);',
      'if (uWet > 0.01) { ' + VIEW +
      // אספלט רטוב: ברק חלש ומטושטש; שלולית: מראה של השמיים
      'float g = 1.0 - max(wV.y, 0.0);\nfloat fr = mix(0.02 + 0.30 * pow(g, 6.0), 0.08 + 0.58 * pow(g, 3.0), pud);\n' +
      'vec3 rd = reflect(-wV, normalize(vec3((vn(vWPos.xz * 3.0) - 0.5) * 0.05, 1.0, (vn(vWPos.zx * 3.0) - 0.5) * 0.05)));\n' +
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uHor, uTop, pow(max(rd.y, 0.0), 0.7)), uWet * fr); }');
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => { base(sh); sh.fragmentShader = NOISE + sh.fragmentShader; };
    return mat;
  };
  // אדמה ודשא: גוונים גדולים שמשתנים לאורך השטח, במקום משטח אחיד
  S.ground = (mat) => hook(mat, 'stGround',
    '#ifdef USE_MAP\n{ float a = sin(vWPos.x * 0.043 + sin(vWPos.z * 0.031) * 2.0) * sin(vWPos.z * 0.052 + sin(vWPos.x * 0.027) * 1.7);\n' +
    'float b = sin(vWPos.x * 0.23 + 1.3 * sin(vWPos.z * 0.19)) * sin(vWPos.z * 0.27 + sin(vWPos.x * 0.11));\n' +
    'diffuseColor.rgb *= mix(vec3(0.62, 0.86, 0.66), vec3(0.98, 0.96, 0.84), 0.5 + 0.34 * a + 0.16 * b); }\n#endif', '');

  // ---------- ריהוט רחוב (מופעים לכל אריח) ----------
  const cache = {};
  const once = (k, f) => cache[k] || (cache[k] = f());
  S.mat = () => once('mat', () => new T.MeshLambertMaterial({ vertexColors: true }));
  S.bench = () => once('bench', () => {
    const p = [];
    for (let i = 0; i < 3; i++) p.push({ w: 1.7, h: 0.05, d: 0.13, y: 0.46, z: -0.15 + i * 0.16, c: i % 2 ? '#9a6536' : '#a87040' });
    for (let i = 0; i < 2; i++) p.push({ w: 1.7, h: 0.13, d: 0.05, y: 0.66 + i * 0.17, z: -0.25 - i * 0.03, rx: -0.15, c: i ? '#a87040' : '#9a6536' });
    for (const x of [-0.7, 0.7]) p.push({ w: 0.06, h: 0.46, d: 0.42, x, y: 0.22, c: '#2f3338' }, { w: 0.06, h: 0.5, d: 0.05, x, y: 0.68, z: -0.29, rx: -0.15, c: '#2f3338' });
    return G.mergeParts(p);
  });
  S.bin = () => once('bin', () => G.mergeParts([
    { g: 'cyl', r: 0.24, r2: 0.2, h: 0.72, y: 0.42, seg: 10, c: '#2f7d4f' }, { g: 'cyl', r: 0.27, h: 0.07, y: 0.81, seg: 10, c: '#1f5236' },
    { g: 'cyl', r: 0.17, h: 0.02, y: 0.86, seg: 10, c: '#15171a' }, { g: 'cyl', r: 0.05, h: 0.1, y: 0.05, seg: 6, c: '#2f3338' },
  ]));
  // פח אשפה ירוק עם גלגלים
  S.dumpster = () => once('dump', () => G.mergeParts([
    { w: 1.3, h: 0.95, d: 0.95, y: 0.68, c: '#3c6e47' }, { w: 1.4, h: 0.1, d: 1.05, y: 1.2, c: '#2c5335' }, { w: 1.36, h: 0.06, d: 1.0, y: 1.08, c: '#4a8257' },
    { w: 0.1, h: 0.2, d: 0.2, x: -0.5, y: 0.1, z: 0.35, c: '#1a1a1a' }, { w: 0.1, h: 0.2, d: 0.2, x: 0.5, y: 0.1, z: 0.35, c: '#1a1a1a' },
    { w: 0.1, h: 0.2, d: 0.2, x: -0.5, y: 0.1, z: -0.35, c: '#1a1a1a' }, { w: 0.1, h: 0.2, d: 0.2, x: 0.5, y: 0.1, z: -0.35, c: '#1a1a1a' },
  ]));
  // שיח: כמה גושים לא סדירים, כהה למטה ובהיר למעלה, ובחלק מהסוגים פרחים
  S.bush = (flower) => once('bush' + flower, () => {
    const r = G.rng(flower ? 77 : 31), pos = [], col = [], c = new T.Color(), v = new T.Vector3();
    const lo = new T.Color('#2c5526'), hi = new T.Color('#6ea044'), fl = new T.Color(flower || '#fff');
    for (const [x, y, z, s] of [[0, 0.42, 0, 0.52], [0.42, 0.34, 0.1, 0.4], [-0.4, 0.32, -0.08, 0.38]]) {
      const g = new T.IcosahedronGeometry(s, s > 0.5 ? 1 : 0).toNonIndexed(), p = g.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        const petal = flower && r() < 0.2 && p.getY(i) > -0.1;
        for (let k = 0; k < 3; k++) {
          v.fromBufferAttribute(p, i + k);
          const n = 1 + 0.16 * Math.sin(v.x * 17 + y * 9) * Math.cos(v.z * 19 + v.y * 11);
          v.multiplyScalar(n);
          pos.push(v.x + x, Math.max(0, v.y * 0.95 + y), v.z + z);
          c.copy(lo).lerp(hi, G.clamp((v.y + y) / 0.95, 0, 1));
          if (petal) c.copy(fl);
          col.push(c.r, c.g, c.b);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  });
  // סוכך מפוספס מעל חזית חנות: מוסיף חלקים לרשימת הפרטים של האריח
  S.awning = (add, s) => {
    const e = s.e, n = Math.max(4, Math.round(s.fl / 0.62)), w = s.fl / n, ry = Math.atan2(e.nx, e.nz), ux = Math.cos(ry), uz = -Math.sin(ry);
    for (let i = 0; i < n; i++) {
      const o = (i + 0.5) * w - s.fl / 2, c = i % 2 ? '#f4efe4' : s.kind[1];
      // שלוש מדרגות יורדות = שיפוע (בלי סיבוב כפול)
      for (let k = 0; k < 3; k++) add({ w: w, h: 0.07, d: 0.42, x: e.mx + ux * o + e.nx * (0.25 + k * 0.38), y: 2.66 - k * 0.075, z: e.mz + uz * o + e.nz * (0.25 + k * 0.38), ry, c });
      add({ w: w, h: 0.2, d: 0.03, x: e.mx + ux * o + e.nx * 1.23, y: 2.4, z: e.mz + uz * o + e.nz * 1.23, ry, c });
    }
  };

  // ---------- דשא תלת־ממדי סביב השחקן ----------
  S.grass = function (scene, isGrass) {
    if (low) return null;
    const STEP = 0.85, R = 26, MAX = 3000;
    const r = G.rng(9), pos = [], nor = [], col = [], c = new T.Color();
    for (let b = 0; b < 9; b++) {
      const a = r() * 6.28, d = r() * 0.34, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.16 + r() * 0.2, f = r() * 6.28, lx = (r() - 0.5) * 0.2, lz = (r() - 0.5) * 0.2, w = 0.022;
      pos.push(x - Math.cos(f) * w, 0, z - Math.sin(f) * w, x + Math.cos(f) * w, 0, z + Math.sin(f) * w, x + lx, h, z + lz);
      nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      for (const k of [0, 0, 1]) { c.set(k ? '#a3b552' : '#4c6a2a'); col.push(c.r, c.g, c.b); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    const wind = (G.NAT && G.NAT.wind) || { value: 0 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWind = wind;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvec2 gp = vec2(instanceMatrix[3].x, instanceMatrix[3].z);\ntransformed.xz += vec2(0.09, 0.05) * position.y * 3.0 * sin(uWind * 2.1 + gp.x * 0.5 + gp.y * 0.37);');
      // תמיד מוארים כמו הקרקע, משני הצדדים
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
    };
    mat.customProgramCacheKey = () => 'stGrass';
    const im = new T.InstancedMesh(geo, mat, MAX);
    im.receiveShadow = true;
    im.count = 0;
    scene.add(im);
    let cells = new Map(), lx = 1e9, lz = 1e9;
    const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    const hash = (i, j, k) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); };
    return function (x, z) {
      if (Math.abs(x - lx) + Math.abs(z - lz) < 2) return;
      lx = x;
      lz = z;
      if (cells.size > 40000) cells = new Map();
      const ci = Math.round(x / STEP), cj = Math.round(z / STEP), N = Math.ceil(R / STEP);
      let n = 0;
      for (let i = ci - N; i <= ci + N; i++) for (let j = cj - N; j <= cj + N; j++) {
        const px = (i + hash(i, j, 1) - 0.5) * STEP, pz = (j + hash(i, j, 2) - 0.5) * STEP, d = Math.hypot(px - x, pz - z);
        if (d > R || n >= MAX) continue;
        const k = i * 65536 + j;
        let ok = cells.get(k);
        if (ok === undefined) cells.set(k, (ok = isGrass(px, pz)));
        if (!ok) continue;
        // נמוך יותר ככל שמתרחקים — בלי קו סיום חד
        const sc = (0.65 + hash(i, j, 3) * 0.7) * G.clamp((R - d) / 9, 0.05, 1);
        m.compose(p.set(px, 0, pz), q.setFromAxisAngle(UP, hash(i, j, 4) * 6.28), s.set(1, sc, 1));
        im.setMatrixAt(n++, m);
      }
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
    };
  };
})();
