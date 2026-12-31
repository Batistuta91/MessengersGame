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
    // פנורמה של הרחוב סביב השחקן (js/env.js), והמקום שבו צולמה; w=0: עוד אין
    uEnv: { value: new T.DataTexture(new Uint8Array(4), 1, 1) }, uEnvC: { value: new T.Vector4(0, 0, 0, 0) },
  };
  // three r149 לא שולח את cameraPosition לחומרי Lambert (נשאר 0) — מחשבים אותו ממטריצת המבט
  const CAM = 'vec3 stCam() { return -(vec4(viewMatrix[3].xyz, 0.0) * viewMatrix).xyz; }\n#define cameraPosition stCam()\n';
  const HEAD =
    CAM +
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
      sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp0 = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nwp0 = instanceMatrix * wp0;\n#endif\nvWPos = (modelMatrix * wp0).xyz;');
      sh.fragmentShader = HEAD + sh.fragmentShader;
      if (body) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + body);
      if (tail) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', tail + '\n#include <fog_fragment>');
    };
    mat.customProgramCacheKey = () => key;
    return mat;
  }
  const VIEW = 'vec3 wV = normalize(cameraPosition - vWPos);\nif (isOrthographic) wV = vec3(0.577);\n';

  // הרחוב המצולם בכיוון d מנקודה wp: תיקון מקבילות על גליל ברדיוס 15 מטר, כך שההשתקפות זורמת בנסיעה. b: טשטוש
  const ENV = 'uniform sampler2D uEnv; uniform vec4 uEnvC;\n' +
    'vec3 envAt(vec3 d, vec3 wp, float b) { vec3 p = wp - uEnvC.xyz; p.xz *= min(1.0, 10.0 / max(length(p.xz), 0.01)); float h = max(length(d.xz), 0.02), a = dot(p.xz, d.xz) / h;\n' +
    'vec3 q = normalize(p + d * ((sqrt(a * a + 225.0 - dot(p.xz, p.xz)) - a) / h)); float v = clamp((asin(clamp(q.y, -1.0, 1.0)) + 0.35) / 1.9208, 0.01, 0.99);\n' +
    'return texture2DGradEXT(uEnv, vec2(atan(q.x, q.z) / 6.2831853 + 0.5, 1.0 - v), vec2(b, 0.0), vec2(0.0, b * 3.0)).rgb; }\n';

  const S = (G.STREET = { U, low, hook, VIEW, ENV });
  // צבע רכב מבריק: השתקפות שמיים לפי זווית המבט (לא על צמיגים ופלסטיק שחור)
  S.paint = (mat, key, k) => {
    const prev = mat.onBeforeCompile;
    hook(mat, key, '',
      '{ ' + VIEW + 'vec3 wN = inverseTransformDirection(normal, viewMatrix);\n' +
      'float lum = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), m = smoothstep(0.05, 0.16, max(lum, (diffuseColor.b - diffuseColor.r) * 3.0));\n' +
      'float fr = 0.07 + 0.6 * pow(1.0 - max(dot(wV, wN), 0.0), 4.0);\n' +
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, skyAt(reflect(-wV, wN)), fr * m * ' + k.toFixed(2) + '); }');
    const mine = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); mine(sh, r); };
    return mat;
  };
  // חזיתות: חלונות שקועים בקיר (עם צל אמיתי של השמש על השקע), חדר עם עומק מאחורי הזכוכית, והשתקפות שמיים.
  // הכול בשיידר — בלי אף משולש נוסף. ribbon = חלונות סרט של בנייני משרדים.
  // תא בטקסטורה = 4 מטר רוחב × 3.2 גובה; השקע הוא הרבע־עד־שלושת־רבעי האמצעי (כמו ב־drawWindows)
  S.glass = (mat, ribbon) => {
    const lo = ribbon ? 'vec2(-9.0, 0.1875)' : 'vec2(0.25)', hi = ribbon ? 'vec2(9.0, 0.8125)' : 'vec2(0.75)';
    hook(mat, 'stGlass' + (ribbon ? 'R' : '') + (low ? 'L' : ''), '',
      '#ifdef USE_MAP\n{ vec3 tx = sampledDiffuseColor.rgb; float gl = smoothstep(0.03, 0.12, tx.b - tx.r) * (1.0 - smoothstep(0.62, 0.8, tx.r)) * step(0.5, inWin) * (1.0 - jamb);\n' +
      'float lit = clamp(dot(totalEmissiveRadiance, vec3(0.6)), 0.0, 1.0);\n' +
      (low ? '' :
        // חדר: קרן מהעין דרך החלון אל תיבה של 4×3.2×4.5 מטר
        'vec3 ro = vec3(cellP.x * 4.0, cellP.y * 3.2, 0.0), rd = vec3(-tV.x, -tV.y, max(tV.z, 0.05));\n' +
        'float tx1 = ((rd.x > 0.0 ? 4.0 : 0.0) - ro.x) / (abs(rd.x) < 1e-3 ? 1e-3 : rd.x), ty1 = ((rd.y > 0.0 ? 3.0 : 0.15) - ro.y) / (abs(rd.y) < 1e-3 ? 1e-3 : rd.y), tz1 = 4.5 / rd.z;\n' +
        'float tm = min(min(abs(tx1), abs(ty1)), tz1); vec3 h = ro + rd * tm; float h1 = fract(sin(dot(cellI, vec2(41.3, 289.1))) * 4375.85), h2b = fract(h1 * 57.31);\n' +
        'vec3 wall = mix(vec3(0.82, 0.74, 0.62), vec3(0.62, 0.70, 0.76), h1), room = wall;\n' +
        'if (tm == abs(ty1)) room = rd.y > 0.0 ? vec3(0.9) : vec3(0.42, 0.28, 0.17);\n' +
        'else if (tm == tz1) { room = wall * 0.86; if (h.y < 1.1 && h.x > 0.5 + h2b && h.x < 2.4 + h2b) room = mix(vec3(0.35, 0.22, 0.14), vec3(0.24, 0.34, 0.42), h2b); if (abs(h.y - 1.9) < 0.32 && abs(h.x - 1.5 - h2b) < 0.45) room = mix(vec3(0.75, 0.3, 0.2), vec3(0.2, 0.45, 0.5), h1); }\n' +
        'room *= 1.0 - 0.12 * h.z;\n' +
        'float nr = 1.0 - smoothstep(45.0, 95.0, wDist);\n' +
        'float day = clamp(dot(uHor, vec3(0.33)), 0.05, 1.0);\n' +
        'gl_FragColor.rgb = mix(gl_FragColor.rgb, room * mix(vec3(0.24 * day), vec3(1.25, 0.98, 0.62), lit), gl * nr * 0.9);\n') +
      VIEW + 'vec3 wN = inverseTransformDirection(normal, viewMatrix);\n' +
      // כל שמשה מוטה קצת אחרת — כמו בבניין אמיתי
      'float pr = fract(sin(dot(cellI, vec2(12.99, 78.23))) * 43758.5) - 0.5;\n' +
      'wN = normalize(wN + vec3(wN.z, 0.35, -wN.x) * pr * 0.09);\n' +
      'float fr = 0.2 + 0.7 * pow(1.0 - max(dot(wV, wN), 0.0), 3.0);\n' +
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, skyAt(reflect(-wV, wN)), gl * fr * (1.0 - 0.75 * lit)); }\n#endif');
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => {
      base(sh);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <map_fragment>',
          '#ifdef USE_MAP\nvec3 gN = inverseTransformDirection(normalize(vNormal), viewMatrix), gT = normalize(vec3(gN.z, 0.0, -gN.x) + vec3(1e-5));\n' +
          'vec2 dUx = dFdx(vUv), dUy = dFdy(vUv);\n' +
          'if (dot(gT, dFdx(vWPos)) * dUx.x + dot(gT, dFdy(vWPos)) * dUy.x < 0.0) gT = -gT;\n' +
          'vec3 vv = cameraPosition - vWPos; float wDist = length(vv); vec3 wv0 = isOrthographic ? vec3(0.577) : vv / wDist;\n' +
          'vec3 tV = vec3(dot(wv0, gT), wv0.y, max(dot(wv0, gN), 0.12)), tS = vec3(dot(uSunV, gT), uSunV.y, dot(uSunV, gN));\n' +
          'vec2 cellU = vUv * 4.0, cellI = floor(cellU), cellP = cellU - cellI, lo = ' + lo + ', hi = ' + hi + ';\n' +
          'float inWin = step(lo.x, cellP.x) * step(lo.y, cellP.y) * step(cellP.x, hi.x) * step(cellP.y, hi.y), jamb = 0.0, wShade = 1.0;\n' +
          'float dep = 0.24 * (1.0 - smoothstep(55.0, 100.0, wDist));\nvec2 rUv = vUv;\n' +
          'if (inWin > 0.5 && dep > 0.001) {\n' +
          '  vec2 off = -tV.xy / tV.z * dep / vec2(4.0, 3.2), q = cellP + off;\n' +
          '  vec2 qc = clamp(q, lo, hi);\n' +
          '  if (distance(q, qc) > 1e-5) { jamb = 1.0; wShade = q.y > hi.y ? 0.42 : q.y < lo.y ? 0.98 : 0.66; rUv = (cellI + vec2(0.06, 0.93)) / 4.0; }\n' +
          '  else { rUv = (cellI + q) / 4.0; cellP = q;\n' +
          '    if (tS.z > 0.02) { vec2 s = q + tS.xy / tS.z * dep / vec2(4.0, 3.2); vec2 o = max(max(lo - s, s - hi), 0.0); wShade = 1.0 - 0.5 * smoothstep(0.0, 0.012, max(o.x, o.y)); }\n' +
          '    vec2 e = min(q - lo, hi - q); wShade *= 0.72 + 0.28 * smoothstep(0.0, 0.05, min(e.x, e.y)); }\n}\n' +
          'vec4 sampledDiffuseColor = texture2DGradEXT(map, rUv, dUx, dUy);\ndiffuseColor *= sampledDiffuseColor;\ndiffuseColor.rgb *= wShade;\n#endif')
        .replace('#include <emissivemap_fragment>', '#ifdef USE_EMISSIVEMAP\ntotalEmissiveRadiance *= texture2D(emissiveMap, rUv).rgb * (1.0 - 0.8 * jamb);\n#endif');
    };
    return mat;
  };
  // כביש: כתמים עדינים ששוברים את החזרתיות, ובגשם — רטוב עם שלוליות שמשקפות את השמיים
  const NOISE =
    'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n'; // vn — רעש חלק מטקסטורה (js/glsl.js)
  Object.assign(S, { hook, NOISE, VIEW }); // לשימוש js/roads.js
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
  S.ground = (mat) => {
    hook(mat, 'stGround',
      '#ifdef USE_MAP\n{ float a = sin(vWPos.x * 0.043 + sin(vWPos.z * 0.031) * 2.0) * sin(vWPos.z * 0.052 + sin(vWPos.x * 0.027) * 1.7);\n' +
      'float b = sin(vWPos.x * 0.23 + 1.3 * sin(vWPos.z * 0.19)) * sin(vWPos.z * 0.27 + sin(vWPos.x * 0.11));\n' +
      'diffuseColor.rgb *= mix(vec3(0.55, 0.80, 0.70), vec3(0.84, 0.90, 0.86), 0.5 + 0.34 * a + 0.16 * b);\n' +
      // כתמים יבשים ואדמה חשופה, בגדלים שונים
      'vec2 p = vWPos.xz; float n = vn(p * 0.055) * 0.5 + vn(p * 0.19) * 0.32 + vn(p * 0.9) * 0.18, l = dot(diffuseColor.rgb, vec3(0.33));\n' +
      'diffuseColor.rgb *= 0.86 + 0.28 * vn(p * 0.5 + 3.0);\n' +
      'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.42, 1.16, 0.74) * l * 1.08, 0.62 * smoothstep(0.56, 0.74, n)); }\n#endif', '');
    const base = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => { base(sh); sh.fragmentShader = NOISE + sh.fragmentShader; };
    return mat;
  };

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
  // מעקות מרפסת — ארבע שורות: זכוכית, סורג לבן, סורג שחור, קיר בנוי
  S.railMat = () => once('rail', () => {
    const tex = G.canvasTex(256, 256, (g, w) => {
      const k = (w || 256) / 256;
      g.clearRect(0, 0, 256, 256);
      const gl = g.createLinearGradient(0, 0, 256, 64);
      gl.addColorStop(0, '#a9c9d6');
      gl.addColorStop(0.5, '#86adbf');
      gl.addColorStop(1, '#b8d5de');
      g.fillStyle = gl;
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#dfe5e8';
      for (const x of [0, 83, 168, 252]) g.fillRect(x, 0, 4, 64);
      for (const [y, c] of [[64, '#f0efe9'], [128, '#26282c']]) {
        g.fillStyle = c;
        g.fillRect(0, y + 2, 256, 4);
        g.fillRect(0, y + 56, 256, 4);
        for (let x = 0; x < 256; x += 11) g.fillRect(x, y + 2, 3, 56);
      }
      g.fillStyle = '#efe9dd';
      g.fillRect(0, 192, 256, 64);
      g.fillStyle = 'rgba(90,80,70,.35)';
      g.fillRect(0, 192, 256, 3);
      g.fillRect(0, 252, 256, 4);
    }, false, true);
    tex.wrapS = T.RepeatWrapping; // מעקה ארוך מ־3 מטר חוזר על הדוגמה (בלי זה ההמשך היה לוח אטום)
    return new T.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: 0.45, side: T.DoubleSide });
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
      for (const k of [0, 0, 1]) { c.set(k ? '#84984a' : '#46602a'); col.push(c.r, c.g, c.b); }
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
    const fn = function (x, z) {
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
    fn.mesh = im;
    return fn;
  };
})();
