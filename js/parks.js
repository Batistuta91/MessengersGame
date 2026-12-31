// שטחים פתוחים: פארקים (שבילים, רחבות, ערוגות, גדרות חיות), גני שעשועים, מגרשי ספורט, חניונים מסומנים עם רכבים,
// חצרות בתי ספר, אתרי בנייה, שדות ופרדסים, וגבעות מעבר לקצה העיר.
// המיקומים נקבעים פעם אחת לכל העיר (אקראיות נפרדת); הגאומטריה נבנית עם האריח ומצטרפת לרשת הפרטים שלו.
(function () {
  'use strict';
  const G = window.G, T = THREE, ST = G.STREET, BL = G.BLDG;
  if (!ST || !ST.hook || !BL) return;
  const { rgb, bx, qd, FR, mul, rail, h01 } = BL, WHITE = [1, 1, 1];
  // סוגי קרקע (aK): 0 חלק, 1 אבן משתלבת, 2 גומי, 3 אדמה וחיפוי, 4 צבע סימון, 5 דשא מכוסח, 6 אספלט ישן
  const PAVE = 1, RUB = 2, SOIL = 3, LINE = 4, TURF = 5, ASPH = 6;
  const C_PATH = rgb('#aca08c'), C_PLAZA = rgb('#bdb09a'), C_SOIL = rgb('#6b4c33'), C_LINE = rgb('#ecebe4');
  const FLOW = ['#ff7fb0', '#ffe27a'];

  let C = null, ground = null;

  // ================= חומר הקרקע של הפרטים =================
  function groundMat() {
    if (ground) return ground;
    ground = new T.MeshLambertMaterial({ vertexColors: true });
    ST.hook(ground, 'pkGround', '', '');
    const b0 = ground.onBeforeCompile;
    ground.onBeforeCompile = (sh) => {
      b0(sh);
      sh.vertexShader = 'attribute float aK;\nvarying float vK;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = aK;');
      if (PVT) sh.uniforms.uPv = { value: PVT };
      sh.fragmentShader = 'varying float vK;\n' + ST.NOISE + PVF + sh.fragmentShader.replace('#include <map_fragment>',
        '{ vec2 p = vWPos.xz; float n = vn(p * 0.35) * 0.5 + vn(p * 1.9) * 0.3 + vn(p * 9.0) * 0.2, fw = length(fwidth(p)), k = floor(vK + 0.5), v = 0.86 + 0.28 * n; vec2 gdx = dFdx(p), gdy = dFdy(p);\n' +
        (PVT ? 'if (k == 1.0) diffuseColor.rgb *= pvTex(p, gdx, gdy);\n' : 'if (k == 1.0) { vec2 q = p * vec2(5.0, 10.0); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q); float j = max(step(f.x, 0.07), step(f.y, 0.13)), nr = 1.0 - smoothstep(0.02, 0.07, fw); v *= mix(1.0, (0.90 + 0.2 * h2(floor(q))) * (1.0 - 0.34 * j), nr); }\n') +
        'else if (k == 2.0) v *= 0.93 + 0.14 * h2(floor(p * 40.0)) * (1.0 - smoothstep(0.01, 0.04, fw));\n' +
        'else if (k == 3.0) v = 0.62 + 0.76 * (vn(p * 7.0) * 0.6 + vn(p * 23.0) * 0.4);\n' +
        'else if (k == 4.0) v = 0.84 + 0.2 * vn(p * 6.0);\n' +
        'else if (k == 6.0) v = 0.8 + 0.4 * (vn(p * 0.5) * 0.6 + vn(p * 14.0) * 0.4);\n' +
        'diffuseColor.rgb *= v; }');
    };
    return C.decal(ground);
  }
  // שטחי הדשא והשדות: גוונים, כתמים יבשים ופסי כיסוח; בשדות — חלקות בכיוונים שונים עם תלמים
  // ריצוף מצולם (data/roadtex.js): שני המטרים הראשונים של מרקם המדרכה, בלי הפס האדום. מחזיר יחס לגוון הממוצע
  const PVT = window.WALLTEX && window.WALLTEX.pave && G.BLDG && G.BLDG.photo ? G.BLDG.photo('pave') : null;
  const PVF = PVT ? 'uniform sampler2D uPv;\nvec3 pvTex(vec2 p, vec2 dx, vec2 dy) { vec2 k = vec2(0.35714, 0.5); return texture2DGradEXT(uPv, vec2(fract(p.x * 0.5) * 0.71428, p.y * 0.5), dx * k, dy * k).rgb / vec3(0.668, 0.640, 0.592); }\n' : '';
  const PAV = PVT ? PVF + 'vec3 paver(vec2 p) { return pvTex(p, dFdx(p), dFdy(p)) * (0.80 + 0.2 * vn(p * 0.35) + 0.12 * vn(p * 1.9)); }\n' : // אבן משתלבת קטנה, עם גוונים גדולים ורכים
    'float paver(vec2 p) { float fw = length(fwidth(p)); vec2 q = p * vec2(5.0, 10.0); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q); float j = max(step(f.x, 0.07), step(f.y, 0.13)), nr = 1.0 - smoothstep(0.02, 0.07, fw);\n' +
    ' return (0.84 + 0.2 * vn(p * 0.35) + 0.1 * vn(p * 1.9)) * mix(1.0, (0.90 + 0.2 * h2(floor(q))) * (1.0 - 0.34 * j), nr); }\n';
  function hookN(mat, key, body, pre) {
    ST.hook(mat, key, body, '');
    const b0 = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => { b0(sh); if (PVT) sh.uniforms.uPv = { value: PVT }; sh.fragmentShader = ST.NOISE + (pre || '') + sh.fragmentShader; };
    return mat;
  }
  const vec = (c) => 'vec3(' + rgb(c).map((v) => v.toFixed(3)).join(',') + ')';
  const paveMat = (mat, col) => hookN(mat, 'pkPave' + (col || ''), 'diffuseColor.rgb = ' + vec(col || '#a0968a') + ' * paver(vWPos.xz);', PAV);
  function areaMat(mat, col) {
    const c = new T.Color(col), field = col === '#93a061' || col === '#7f9a52', green = c.g > c.r * 1.15 && c.g > c.b * 1.3;
    if (col === '#a08a6a') return hookN(mat, 'pkDirt', '{ vec2 p = vWPos.xz; float n = vn(p * 0.12) * 0.45 + vn(p * 0.7) * 0.3 + vn(p * 5.0) * 0.25; diffuseColor.rgb = mix(vec3(0.42, 0.32, 0.22), vec3(0.70, 0.59, 0.44), n); }');
    if (col === '#5c5e63') return mat;
    if (!green && !field) return paveMat(mat, G.shade(col, -0.1));
    ST.hook(mat, field ? 'pkField' : 'pkLawn', field
      ? '{ vec2 p = vWPos.xz, ip = floor(p / vec2(170.0, 130.0) + vec2(0.37, 0.61)); float s = h2(ip), a = floor(s * 4.0) * 0.785 + 0.2, u = p.x * cos(a) + p.y * sin(a), fw = length(fwidth(p));\n' +
        'float kd = h2(ip + 7.0); vec3 crop = kd < 0.3 ? vec3(0.62, 0.46, 0.30) : kd < 0.55 ? vec3(0.70, 0.62, 0.41) : kd < 0.8 ? vec3(0.38, 0.49, 0.23) : vec3(0.50, 0.56, 0.31);\n' +
        'float w = kd < 0.3 ? 0.9 : 1.6, r = abs(fract(u / w) - 0.5) * 2.0, nr = 1.0 - smoothstep(0.25, 0.8, fw); r = mix(0.5, smoothstep(0.25, 0.6, r), nr);\n' +
        'float big = 0.5 + 0.5 * sin(u / 9.0); vec3 soil = vec3(0.50, 0.37, 0.25);\n' +
        'diffuseColor.rgb = mix(soil, crop, 0.55 + 0.45 * r) * (0.78 + 0.34 * vn(p * 0.06) + 0.16 * vn(p * 1.3) + 0.06 * big) * (0.75 + 0.5 * dot(diffuseColor.rgb, vec3(0.33))); }'
      : '{ vec2 p = vWPos.xz; float a = vn(p * 0.045), b = vn(p * 0.21 + 9.0), c = vn(p * 1.1), fw = length(fwidth(p));\n' +
        'float mow = 0.5 + 0.5 * sin((p.x * 0.8 + p.y * 0.6) * 1.15); mow = mix(0.5, smoothstep(0.35, 0.65, mow), 1.0 - smoothstep(0.4, 1.6, fw));\n' +
        'float dry = smoothstep(0.60, 0.85, b * 0.6 + a * 0.4 + c * 0.12);\n' +
        'diffuseColor.rgb *= mix(vec3(0.80, 0.93, 0.78), vec3(1.08, 1.03, 0.92), a) * (0.93 + 0.14 * mow) * (0.9 + 0.2 * c);\n' +
        'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.56, 0.34) * (0.7 + 0.6 * dot(diffuseColor.rgb, vec3(0.33))), dry * 0.5); }', '');
    const b0 = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh) => { b0(sh); sh.fragmentShader = ST.NOISE + sh.fragmentShader; };
    return mat;
  }

  // ================= עזרי גאומטריה =================
  const GB = () => ({ p: BL.fa(), n: BL.fa(), c: BL.fa(), k: BL.fa(4096) });
  const gb = GB(), Y = 0.0185;
  // מצולע קמור על הקרקע (נקודות x,z) כמניפה
  function flat(P, c, kind) {
    const n = P.length;
    let A = 0;
    for (let i = 0; i < n; i++) { const q = P[(i + 1) % n]; A += P[i][0] * q[1] - q[0] * P[i][1]; }
    BL.need(gb.p, n * 9); BL.need(gb.n, n * 9); BL.need(gb.c, n * 9); BL.need(gb.k, n * 3);
    for (let i = 1; i < n - 1; i++) for (const k of A > 0 ? [0, i + 1, i] : [0, i, i + 1]) {
      gb.p.a.set([P[k][0], Y, P[k][1]], gb.p.n); gb.p.n += 3;
      gb.n.a.set([0, 1, 0], gb.n.n); gb.n.n += 3;
      gb.c.a.set(c, gb.c.n); gb.c.n += 3;
      gb.k.a[gb.k.n++] = kind;
    }
  }
  const disc = (x, z, r, c, kind, n, rz, a) => { const P = [], N = n || 18, ca = Math.cos(a || 0), sa = Math.sin(a || 0); for (let i = 0; i < N; i++) { const q = (i / N) * 6.2832, u = Math.cos(q) * r, v = Math.sin(q) * (rz || r); P.push([x + u * ca - v * sa, z + u * sa + v * ca]); } flat(P, c, kind); };
  // מסגרת מקומית של מלבן: u לאורך, v לרוחב
  const L2 = (q, u, v) => [q.x + q.ux * u - q.uz * v, q.z + q.uz * u + q.ux * v];
  const rect = (q, u0, v0, u1, v1, c, kind) => flat([L2(q, u0, v0), L2(q, u1, v0), L2(q, u1, v1), L2(q, u0, v1)], c, kind);
  const ln = (q, u0, v0, u1, v1, w) => { const h = (w || 0.08) / 2; if (Math.abs(u1 - u0) > Math.abs(v1 - v0)) rect(q, Math.min(u0, u1), v0 - h, Math.max(u0, u1), v0 + h, C_LINE, LINE); else rect(q, u0 - h, Math.min(v0, v1), u0 + h, Math.max(v0, v1), C_LINE, LINE); };
  function arc(q, u, v, r, a0, a1, w, n) {
    for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, h = (w || 0.08) / 2; flat([L2(q, u + Math.cos(a) * (r - h), v + Math.sin(a) * (r - h)), L2(q, u + Math.cos(b) * (r - h), v + Math.sin(b) * (r - h)), L2(q, u + Math.cos(b) * (r + h), v + Math.sin(b) * (r + h)), L2(q, u + Math.cos(a) * (r + h), v + Math.sin(a) * (r + h))], C_LINE, LINE); }
  }
  // גליל קטן בין שתי נקודות מקומיות (חתך מרובע) — צינורות של מתקנים
  function bar(o, f, a, b, w, c) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1, h = w / 2;
    const d = [dx / L, dy / L, dz / L], s = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [d[2] / Math.hypot(d[0], d[2]), 0, -d[0] / Math.hypot(d[0], d[2])], t = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    const P = (q, i, j) => [q[0] + (s[0] * i + t[0] * j) * h, q[1] + (s[1] * i + t[1] * j) * h, q[2] + (s[2] * i + t[2] * j) * h], K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [u, v] = K[i], [m, n] = K[(i + 1) % 4]; qd(o, f, [P(a, u, v), P(a, m, n), P(b, m, n), P(b, u, v)], c, false); }
  }
  // מנסרה מסביב לציר y
  function cyl(o, f, x, y, z, r0, r1, h, n, c, top) {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, p = (q, r, yy) => [x + Math.sin(q) * r, yy, z + Math.cos(q) * r]; qd(o, f, [p(a, r0, y), p(b, r0, y), p(b, r1, y + h), p(a, r1, y + h)], c); if (top && i % 2 === 0) qd(o, f, [[x, y + h, z], p(a, r1, y + h), p(b, r1, y + h), p(b + 6.2832 / n, r1, y + h)], top); }
  }
  const pal = ['#d9483b', '#2f7fc1', '#f2b632', '#3f9b57', '#e07a2c', '#8a55a8'].map(rgb), STEEL = rgb('#a5abae'), DARK = rgb('#3a3f44'), WOOD = rgb('#9a6b42'), WD2 = rgb('#b07f50'), STONE = rgb('#d3c6ad');

  // ================= מתקנים (o = חוצץ הפרטים של האריח) =================
  const DRAW = {
    path: (o, i) => flat(i.P, i.c || C_PATH, i.g || PAVE),
    disc: (o, i) => disc(i.x, i.z, i.r, i.c, i.g, i.n, i.rz, i.a),
    bench: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a));
      for (let k = 0; k < 3; k++) bx(o, f, 0, 0.45, -0.16 + k * 0.16, 1.7, 0.05, 0.13, k % 2 ? WOOD : WD2, 31);
      for (let k = 0; k < 2; k++) bx(o, f, 0, 0.66 + k * 0.17, -0.27 - k * 0.03, 1.7, 0.12, 0.05, k ? WD2 : WOOD, 47);
      for (const x of [-0.7, 0.7]) { bx(o, f, x, 0.22, 0, 0.07, 0.44, 0.42, DARK, 39); bx(o, f, x, 0.6, -0.31, 0.07, 0.6, 0.05, DARK, 38); }
    },
    picnic: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a));
      bx(o, f, 0, 0.74, 0, 1.8, 0.06, 0.8, WD2, 63);
      for (const s of [-1, 1]) { bx(o, f, 0, 0.45, s * 0.72, 1.8, 0.05, 0.28, WOOD, 63); for (const x of [-0.65, 0.65]) bar(o, f, [x, 0, s * 0.8], [x, 0.74, s * 0.15], 0.08, DARK); }
    },
    bin: (o, i) => { const f = FR(i.x, i.z, 0, 1); cyl(o, f, 0, 0, 0, 0.2, 0.24, 0.8, 8, rgb('#2f7d4f'), DARK); },
    // אי פרחים: אדמה, אבן שפה
    bed: (o, i) => { disc(i.x, i.z, i.r, mul(STONE, 0.95), 0, 16, i.rz, i.a); disc(i.x, i.z, i.r - 0.16, C_SOIL, SOIL, 16, i.rz - 0.16, i.a); },
    rock: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), s = i.s, c = rgb(i.v ? '#b9ad97' : '#a39a88'), n = 6, P = (k, r, y) => { const a = (k / n) * 6.2832; const q = r * (0.8 + 0.35 * Math.abs(Math.sin(k * 2.3 + i.a))); return [Math.sin(a) * q * s, y * s, Math.cos(a) * q * s * 0.8]; };
      for (let k = 0; k < n; k++) { qd(o, f, [P(k, 0.55, 0), P(k + 1, 0.55, 0), P((k + 1) % n, 0.46, 0.34), P(k, 0.46, 0.34)], mul(c, 0.85 + 0.12 * (k % 2))); qd(o, f, [P(k, 0.46, 0.34), P((k + 1) % n, 0.46, 0.34), P((k + 1) % n, 0.16, 0.55), P(k, 0.16, 0.55)], mul(c, 1.03 - 0.07 * (k % 3))); }
      qd(o, f, [P(0, 0.16, 0.55), P(2, 0.16, 0.55), P(3, 0.16, 0.55), P(5, 0.16, 0.55)], c);
    },
    // מזרקה עגולה
    fountain: (o, i) => {
      const f = FR(i.x, i.z, 0, 1), W1 = rgb('#7fc0d6');
      cyl(o, f, 0, 0, 0, 2.3, 2.3, 0.5, 16, STONE); cyl(o, f, 0, 0.0, 0, 2.02, 2.02, 0.4, 16, W1, W1);
      for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.2832, b = ((k + 1) / 16) * 6.2832; qd(o, f, [[Math.sin(a) * 2.35, 0.5, Math.cos(a) * 2.35], [Math.sin(b) * 2.35, 0.5, Math.cos(b) * 2.35], [Math.sin(b) * 2.0, 0.5, Math.cos(b) * 2.0], [Math.sin(a) * 2.0, 0.5, Math.cos(a) * 2.0]], mul(STONE, 1.08)); }
      cyl(o, f, 0, 0, 0, 0.32, 0.24, 1.25, 8, STONE); cyl(o, f, 0, 1.2, 0, 0.3, 0.95, 0.22, 12, STONE, W1); cyl(o, f, 0, 1.4, 0, 0.12, 0.02, 0.9, 6, rgb('#dff2f7'));
    },
    // פרגולת עץ עם ספסלים
    pergola: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a));
      for (const x of [-2.6, 0, 2.6]) for (const z of [-1.5, 1.5]) bx(o, f, x, 1.25, z, 0.16, 2.5, 0.16, WOOD, 39);
      for (const z of [-1.5, 1.5]) bx(o, f, 0, 2.55, z, 6.2, 0.18, 0.12, WOOD, 63);
      for (let k = 0; k < 13; k++) bx(o, f, -3 + k * 0.5, 2.7, 0, 0.09, 0.12, 3.9, WD2, 63);
      for (const z of [-1.15, 1.15]) bx(o, f, 0, 0.42, z, 4.4, 0.08, 0.42, WD2, 63);
    },
    sail: (o, i) => {
      // מפרשי הצללה על ארבעה עמודים
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), a = i.w / 2, b = i.d / 2, H = [4.4, 3.3, 4.4, 3.3], K = [[-a, -b], [a, -b], [a, b], [-a, b]], c = pal[i.v % 6];
      K.forEach((p, k) => bar(o, f, [p[0] * 1.06, 0, p[1] * 1.06], [p[0], H[k], p[1]], 0.13, STEEL));
      const M = [0, 3.35, 0];
      for (let k = 0; k < 4; k++) { const p = K[k], q = K[(k + 1) % 4], P = [p[0], H[k] - 0.05, p[1]], Q = [q[0], H[(k + 1) % 4] - 0.05, q[1]], m = [((p[0] + q[0]) / 2) * 0.84, (P[1] + Q[1]) / 2 - 0.12, ((p[1] + q[1]) / 2) * 0.84]; qd(o, f, [P, m, Q, M], mul(c, k % 2 ? 1 : 0.93), true); }
    },
    // מתקן משולב: מגדל עם גג, מגלשה, סולם וקיר טיפוס
    tower: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), c = pal[i.v % 6], c2 = pal[(i.v + 2) % 6], c3 = pal[(i.v + 1) % 6];
      for (const x of [-0.75, 0.75]) for (const z of [-0.75, 0.75]) bx(o, f, x, 1.45, z, 0.12, 2.9, 0.12, c, 39);
      bx(o, f, 0, 1.35, 0, 1.6, 0.1, 1.6, DARK, 63);
      for (const s of [-1, 1]) qd(o, f, [[-0.95, 2.75, s * 0.95], [0.95, 2.75, s * 0.95], [0.95, 3.55, 0], [-0.95, 3.55, 0]], c2, true);
      bx(o, f, 0, 1.75, -0.78, 1.5, 0.7, 0.05, c3, 63); bx(o, f, -0.78, 1.75, 0, 0.05, 0.7, 1.5, c3, 63);
      // מגלשה
      const S = [[1.4, 0.8], [1.15, 1.4], [0.6, 2.4], [0.28, 3.0], [0.24, 3.6]];
      for (let k = 0; k < 4; k++) { const [y0, z0] = S[k], [y1, z1] = S[k + 1]; qd(o, f, [[-0.32, y1, z1], [0.32, y1, z1], [0.32, y0, z0], [-0.32, y0, z0]], c2, true); for (const x of [-0.34, 0.34]) qd(o, f, [[x, y1, z1], [x, y0, z0], [x, y0 + 0.22, z0], [x, y1 + 0.22, z1]], mul(c2, 0.9), true); }
      for (const x of [0.95, 1.55]) bar(o, f, [x + 0.35, 0, -0.35 + (x > 1 ? 0 : 0)], [0.8, 1.4, x > 1 ? 0.35 : -0.35], 0.06, c);
      for (let k = 1; k < 5; k++) bx(o, f, 1.45 - k * 0.14, k * 0.28, 0, 0.06, 0.05, 0.8, STEEL, 63);
    },
    swings: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), c = pal[i.v % 6];
      for (const x of [-1.9, 1.9]) for (const z of [-0.9, 0.9]) bar(o, f, [x, 0, z], [x * 0.95, 2.3, 0], 0.09, c);
      bx(o, f, 0, 2.3, 0, 3.8, 0.1, 0.1, c, 63);
      for (const x of [-0.95, 0.95]) { for (const s of [-0.22, 0.22]) bx(o, f, x + s, 1.38, 0.02, 0.02, 1.8, 0.02, STEEL, 7); bx(o, f, x, 0.48, 0.02, 0.5, 0.05, 0.2, DARK, 63); }
    },
    seesaw: (o, i) => { const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), c = pal[i.v % 6]; bx(o, f, 0, 0.25, 0, 0.3, 0.5, 0.3, DARK, 39); bar(o, f, [-1.5, 0.35, 0], [1.5, 0.8, 0], 0.13, c); for (const s of [-1, 1]) { bx(o, f, s * 1.35, 0.62 + s * 0.2, 0, 0.35, 0.05, 0.25, pal[(i.v + 3) % 6], 63); bx(o, f, s * 1.05, 0.75 + s * 0.17, 0, 0.04, 0.3, 0.34, STEEL, 63); } },
    spring: (o, i) => { const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), c = pal[i.v % 6]; cyl(o, f, 0, 0, 0, 0.1, 0.1, 0.42, 6, DARK); bx(o, f, 0, 0.6, 0, 0.16, 0.36, 0.85, c, 63); bx(o, f, 0, 0.88, 0.36, 0.14, 0.34, 0.26, c, 63); bx(o, f, 0, 0.8, -0.12, 0.28, 0.05, 0.34, pal[(i.v + 2) % 6], 63); bx(o, f, 0, 0.98, 0.2, 0.42, 0.04, 0.04, DARK, 63); },
    carousel: (o, i) => { const f = FR(i.x, i.z, 0, 1); cyl(o, f, 0, 0.12, 0, 1.15, 1.15, 0.1, 12, pal[i.v % 6], pal[(i.v + 2) % 6]); cyl(o, f, 0, 0.2, 0, 0.06, 0.06, 0.75, 6, STEEL); for (let k = 0; k < 4; k++) { const a = k * 1.571; bar(o, f, [Math.sin(a) * 0.1, 0.9, Math.cos(a) * 0.1], [Math.sin(a) * 1.0, 0.85, Math.cos(a) * 1.0], 0.05, STEEL); bar(o, f, [Math.sin(a) * 1.0, 0.2, Math.cos(a) * 1.0], [Math.sin(a) * 1.0, 0.87, Math.cos(a) * 1.0], 0.05, STEEL); } },
    // מתקני כושר
    gym: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), c = rgb('#2f7fc1'), y = rgb('#f2b632'), v = i.v % 4;
      bx(o, f, 0, v === 3 ? 1.2 : 0.75, 0, 0.14, v === 3 ? 2.4 : 1.5, 0.14, c, 47);
      if (v === 0) { for (const s of [-1, 1]) { bar(o, f, [s * 0.35, 1.5, 0], [s * 0.45, 0.35, 0.3 * s], 0.06, y); bx(o, f, s * 0.45, 0.33, 0.3 * s, 0.16, 0.05, 0.38, DARK, 63); } bx(o, f, 0, 1.45, 0, 0.9, 0.07, 0.07, y, 63); }
      else if (v === 1) { bx(o, f, 0, 0.5, 0.55, 0.4, 0.07, 0.4, y, 63); bx(o, f, 0, 0.8, 0.8, 0.4, 0.55, 0.06, y, 63); bar(o, f, [0, 0.35, 0], [0, 0.45, 0.55], 0.09, c); for (const s of [-1, 1]) bar(o, f, [0, 1.45, 0], [s * 0.45, 1.1, 0.5], 0.05, c); }
      else if (v === 2) { cyl(o, f, 0, 0.1, 0.5, 0.35, 0.35, 0.08, 10, y, y); for (const s of [-1, 1]) bar(o, f, [0, 1.4, 0], [s * 0.4, 1.2, 0.35], 0.05, y); }
      else { bx(o, f, 1.4, 1.2, 0, 0.14, 2.4, 0.14, c, 47); bx(o, f, 0.7, 2.3, 0, 1.4, 0.06, 0.06, y, 63); bx(o, f, 0.7, 1.4, 0, 1.4, 0.06, 0.06, y, 63); }
    },
    rail: (o, i) => {
      // קטע גדר: עמודים, סורג מהאטלס וקורה עליונה
      const dx = i.x1 - i.x0, dz = i.z1 - i.z0, L = Math.hypot(dx, dz), f = FR(i.x0, i.z0, -dz / L, dx / L), c = i.c || WHITE;
      rail(f, 0, 0, L, 0, 0.06, i.h, i.row, i.t || WHITE);
      const n = Math.max(1, Math.round(L / 3));
      for (let k = 0; k <= n; k++) bx(o, f, (k * L) / n, i.h / 2, 0, 0.07, i.h + 0.12, 0.07, c, 47);
      if (i.base) bx(o, f, L / 2, 0.15, 0, L, 0.3, 0.2, rgb('#c9c0ae'), 41);
    },
    panel: (o, i) => { const dx = i.x1 - i.x0, dz = i.z1 - i.z0, L = Math.hypot(dx, dz), f = FR(i.x0, i.z0, -dz / L, dx / L), n = Math.max(1, Math.round(L / 1.2)); for (let k = 0; k < n; k++) bx(o, f, ((k + 0.5) * L) / n, 1.05, (k % 2) * 0.05, L / n, 2.1, 0.05, mul(rgb(i.v ? '#e4e6e4' : '#5f8fb0'), 0.94 + 0.06 * (k % 3)), 47); },
    // שער כדורגל
    goal: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), w = i.w / 2, h = i.h, d = i.w * 0.22;
      for (const s of [-w, w]) { bx(o, f, s, h / 2, 0, 0.11, h, 0.11, WHITE, 47); bar(o, f, [s, h, 0], [s, 0, -d * 1.6], 0.05, STEEL); rail(f, s, 0, s, -d, 0, h * 0.72, 1, [0.9, 0.9, 0.9]); }
      bx(o, f, 0, h, 0, i.w + 0.1, 0.11, 0.11, WHITE, 63); bx(o, f, 0, 0.04, -d * 1.6, i.w, 0.05, 0.05, STEEL, 47); rail(f, -w, -d, w, -d, 0, h * 0.72, 1, [0.9, 0.9, 0.9]);
    },
    hoop: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), O = rgb('#e2572b');
      bx(o, f, 0, 1.6, 0, 0.2, 3.2, 0.2, rgb('#2f5f9a'), 47); bar(o, f, [0, 3.1, 0], [0, 3.35, 1.1], 0.14, rgb('#2f5f9a'));
      bx(o, f, 0, 3.45, 1.15, 1.8, 1.05, 0.05, rgb('#f2f3f1'), 63); for (const s of [1.12, 1.18]) { bx(o, f, 0, 3.55, s, 0.62, 0.05, 0.02, O, 33); bx(o, f, 0, 3.12, s, 0.62, 0.05, 0.02, O, 33); for (const x of [-0.3, 0.3]) bx(o, f, x, 3.33, s, 0.05, 0.45, 0.02, O, 33); }
      for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832, b = ((k + 1) / 8) * 6.2832, p = (q, r, y) => [Math.sin(q) * r, y, 1.45 + Math.cos(q) * r]; qd(o, f, [p(a, 0.24, 3.05), p(b, 0.24, 3.05), p(b, 0.24, 3.09), p(a, 0.24, 3.09)], O, true); if (k % 2) qd(o, f, [p(a, 0.15, 2.65), p(b, 0.15, 2.65), p(b, 0.23, 3.05), p(a, 0.23, 3.05)], WHITE, true); }
    },
    flood: (o, i) => { const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)); bx(o, f, 0, i.h / 2, 0, 0.2, i.h, 0.2, STEEL, 39); bx(o, f, 0, i.h, 0.1, 1.8, 0.1, 0.1, DARK, 63); for (const x of [-0.65, 0, 0.65]) bx(o, f, x, i.h + 0.22, 0.2, 0.5, 0.36, 0.16, rgb('#e9ecec'), 63); },
    // מגרש ספורט: משטח וסימונים. u לאורך, v לרוחב
    court: (o, i) => {
      const a = i.a, b = i.b, q = i;
      if (i.t === 'foot') {
        const n = 10; for (let k = 0; k < n; k++) rect(q, -a + (2 * a * k) / n, -b, -a + (2 * a * (k + 1)) / n, b, k % 2 ? rgb('#5c8646') : rgb('#507a3e'), 0);
        const w = 0.14, m = 1.6, A = a - m, B2 = b - m;
        for (const s of [-1, 1]) { ln(q, -A, s * B2, A, s * B2, w); ln(q, s * A, -B2, s * A, B2, w); const pw = Math.min(20, B2 * 0.62), pd = Math.min(16.5, A * 0.32), gw = pw * 0.45, gd = pd * 0.34; for (const [x, y] of [[pd, pw], [gd, gw]]) { ln(q, s * (A - x), -y, s * (A - x), y, w); for (const t of [-1, 1]) ln(q, s * A, t * y, s * (A - x), t * y, w); } disc(...L2(q, s * (A - pd * 0.67), 0), 0.18, C_LINE, LINE, 8); }
        ln(q, 0, -B2, 0, B2, w); arc(q, 0, 0, Math.min(9.15, B2 * 0.3), 0, 6.2832, w, 28); disc(q.x, q.z, 0.22, C_LINE, LINE, 8);
      } else {
        const cs = [['#3f6f9f', '#b5573c'], ['#4a8a5c', '#a8503a'], ['#8c8f92', '#5f7f9f'], ['#b5653f', '#3f7f6a']][i.v % 4].map(rgb), w = 0.07;
        rect(q, -a, -b, a, b, cs[1], ASPH);
        const A = a - 1.1, B2 = b - 1.0;
        rect(q, -A, -B2, A, B2, cs[0], ASPH);
        for (const s of [-1, 1]) { ln(q, -A, s * B2, A, s * B2, w); ln(q, s * A, -B2, s * A, B2, w); }
        ln(q, 0, -B2, 0, B2, w); arc(q, 0, 0, Math.min(1.8, B2 * 0.3), 0, 6.2832, w, 18);
        for (const s of [-1, 1]) {
          const kd = Math.min(5.8, A * 0.42), kw = Math.min(2.45, B2 * 0.36);
          rect(q, s > 0 ? A - kd : -A, -kw, s > 0 ? A : -A + kd, kw, cs[1], ASPH);
          ln(q, s * (A - kd), -kw, s * (A - kd), kw, w); for (const t of [-1, 1]) ln(q, s * A, t * kw, s * (A - kd), t * kw, w);
          arc(q, s * (A - kd), 0, Math.min(1.8, kw), 0, 6.2832, w, 14);
          const r3 = Math.min(6.75, B2 * 0.9); arc(q, s * (A - 1.57), 0, r3, s > 0 ? 1.571 : -1.571, s > 0 ? 4.712 : 1.571, w, 18);
        }
      }
    },
    bay: (o, i) => { // סימון שורת חניה: קווים בין המקומות
      const q = i, d = i.d;
      for (const u of i.L) ln(q, u, -d / 2, u, d / 2, 0.11);
      if (i.dis) { const [x, z] = L2(q, i.dis, 0); flat([L2(q, i.dis - 1, -1), L2(q, i.dis + 1, -1), L2(q, i.dis + 1, 1), L2(q, i.dis - 1, 1)], rgb('#2f63b0'), LINE); disc(x, z, 0.42, C_LINE, LINE, 10); disc(x, z, 0.28, rgb('#2f63b0'), LINE, 10); }
    },
    stop: (o, i) => bx(o, FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), 0, 0.06, 0, 1.7, 0.12, 0.16, rgb('#d9d6cc'), 15),
    pcar: (o, i) => stampCar(o, i),
    crane: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), Y2 = rgb('#e6b422'), H = i.h, s = 0.75;
      bx(o, f, 0, 0.5, 0, 3.6, 1, 3.6, rgb('#b3aea4'), 47);
      for (const x of [-s, s]) for (const z of [-s, s]) bx(o, f, x, H / 2, z, 0.16, H, 0.16, Y2, 39);
      for (let y = 1, k = 0; y < H; y += 1.6, k++) { const d = k % 2 ? 1 : -1; bar(o, f, [-s * d, y, s], [s * d, y + 1.6, s], 0.08, Y2); bar(o, f, [s, y, s * d], [s, y + 1.6, -s * d], 0.08, Y2); bar(o, f, [-s * d, y, -s], [s * d, y + 1.6, -s], 0.08, Y2); bar(o, f, [-s, y, s * d], [-s, y + 1.6, -s * d], 0.08, Y2); }
      bx(o, f, 0, H + 1.6, 0.9, 1.4, 1.8, 1.4, rgb('#eceae2'), 63); const J = 34;
      for (const x of [-0.55, 0.55]) bx(o, f, x, H + 0.6, J / 2 - 5, 0.14, 0.14, J + 10, Y2, 63); bx(o, f, 0, H + 1.7, J / 2, 0.14, 0.14, J, Y2, 63);
      for (let z = 1, k = 0; z < J - 1; z += 1.7, k++) for (const x of [-0.55, 0.55]) bar(o, f, [x, H + 0.6, z], [0, H + 1.7, z + 0.85], 0.07, Y2);
      bar(o, f, [0, H + 5.5, 0], [0, H + 1.7, J * 0.7], 0.06, DARK); bar(o, f, [0, H + 5.5, 0], [0, H + 0.7, -9], 0.06, DARK); for (const x of [-0.5, 0.5]) bar(o, f, [x, H, 0], [0, H + 5.6, 0], 0.14, Y2);
      bx(o, f, 0, H - 0.2, -8.6, 1.5, 1.8, 1.8, rgb('#8f8b84'), 63); bar(o, f, [0, H + 0.5, J * 0.6], [0, H - 9, J * 0.6], 0.05, DARK); bx(o, f, 0, H - 9.6, J * 0.6, 1.6, 0.9, 0.9, rgb('#b9573c'), 63);
    },
    // שלד בטון של בניין בבנייה
    frame: (o, i) => {
      const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), w = i.w, d = i.d, c = rgb('#b9b6ae'), n = Math.round(w / 5), m = Math.max(1, Math.round(d / 5));
      for (let k = 0; k <= i.f; k++) { bx(o, f, 0, k * 3.2 + 0.1, 0, w + 0.8, 0.26, d + 0.8, mul(c, 1 - 0.03 * (k % 2)), 63); if (k === i.f) break; for (let a = 0; a <= n; a++) for (let b = 0; b <= m; b++) if (a % n === 0 || b % m === 0) bx(o, f, -w / 2 + (a * w) / n, k * 3.2 + 1.6, -d / 2 + (b * d) / m, 0.38, 3, 0.38, mul(c, 0.94), 39); if (k < i.f - 1) bx(o, f, 0, k * 3.2 + 1.6, 0, 3, 3, 4, mul(c, 0.85), 39); }
      for (let a = 0; a <= n; a++) for (const s of [-1, 1]) bx(o, f, -w / 2 + (a * w) / n, i.f * 3.2 + 0.8, (s * d) / 2, 0.06, 1.2, 0.06, rgb('#8a5a3c'), 39);
      for (const s of [-1, 1]) bx(o, f, 0, i.f * 3.2 + 1.2, s * (d / 2 + 0.35), w, 0.06, 0.06, rgb('#e6b422'), 63);
    },
    box: (o, i) => bx(o, FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), 0, i.y || i.h / 2, 0, i.w, i.h, i.d, rgb(i.c), 47),
    pile: (o, i) => cyl(o, FR(i.x, i.z, 0, 1), 0, 0, 0, i.r, i.r * 0.12, i.r * 0.62, 10, rgb(i.c), rgb(i.c)),
    bale: (o, i) => { const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), c = rgb('#cfae5c'), n = 10; for (let k = 0; k < n; k++) { const p = (q, x, r) => [x, 0.72 + Math.sin(q) * r, Math.cos(q) * r], a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832; qd(o, f, [p(a, 0.65, 0.72), p(a, -0.65, 0.72), p(b, -0.65, 0.72), p(b, 0.65, 0.72)], mul(c, k % 2 ? 1 : 0.93)); if (k % 2 === 0) for (const s of [-0.65, 0.65]) qd(o, f, [[s, 0.72, 0], p(a, s, 0.72), p(b, s, 0.72), p(b + 6.2832 / n, s, 0.72)], mul(c, 0.82), true); } },
    grave: (o, i) => { const f = FR(i.x, i.z, Math.sin(i.a), Math.cos(i.a)), c = mul(rgb('#dcd6c8'), i.v); bx(o, f, 0, 0.22, 0, 0.9, 0.44, 1.9, c, 47); bx(o, f, 0, 0.75, -0.85, 0.85, 0.8, 0.14, mul(c, 1.05), 47); },
  };

  // ---------- רכב חונה קל (כ־170 משולשים), צבוע לפי הקריאה ----------
  let carT = null;
  function stampCar(o, i) {
    if (!carT) {
      const b = { p: BL.fa(), n: BL.fa(), c: BL.fa() }, f = FR(0, 0, 0, 1), P = [1, 0, 1], GL = rgb('#1e2830'), K = rgb('#17191b');
      // פרופיל צד (z, y) של הגוף ושל התא
      const B1 = [[2.12, 0.3], [2.16, 0.62], [2.02, 0.8], [0.98, 0.96], [-1.72, 1.0], [-2.1, 0.92], [-2.16, 0.4], [-2.08, 0.28]], CB = [[1.02, 0.95], [0.32, 1.42], [-0.95, 1.46], [-1.75, 1.0]], w = 0.87, wc = 0.7;
      for (let k = 0; k < B1.length; k++) { const a = B1[k], q = B1[(k + 1) % B1.length]; if (k === B1.length - 1) continue; qd(b, f, [[w, a[1], a[0]], [w, q[1], q[0]], [-w, q[1], q[0]], [-w, a[1], a[0]]], P); }
      for (const s of [1, -1]) { const F2 = [[0, 1, 2, 7], [2, 3, 6, 7], [3, 4, 5, 6]]; for (const t of F2) { const V = t.map((k) => [s * w, B1[k][1], B1[k][0]]); qd(b, f, s > 0 ? V.reverse() : V, P); }
        const top = CB.map((v, k) => [s * (k === 1 || k === 2 ? wc : w * 0.96), v[1], v[0]]); qd(b, f, s > 0 ? top.slice().reverse() : top, GL);
        for (const z of [-0.32]) bx(b, f, s * 0.79, 1.2, z, 0.05, 0.46, 0.08, P, 55);
        for (const z of [1.32, -1.32]) { const N = 10; for (let k = 0; k < N; k++) { const a = (k / N) * 6.2832, q = ((k + 1) / N) * 6.2832, R = 0.32, pt = (v, r, x) => [s * x, 0.32 + Math.sin(v) * r, z + Math.cos(v) * r]; const V = [pt(a, R, 0.9), pt(q, R, 0.9), pt(q, R, 0.7), pt(a, R, 0.7)]; qd(b, f, s > 0 ? V : V.reverse(), K); const H = [pt(a, 0, 0.905), pt(a, R, 0.905), pt(q, R, 0.905), pt(q, 0.01, 0.905)]; qd(b, f, s > 0 ? H.reverse() : H, k % 2 ? rgb('#8d9396') : K); } }
        bx(b, f, s * 0.62, 0.68, 2.1, 0.36, 0.13, 0.1, rgb('#f2f0e2'), 63); bx(b, f, s * 0.66, 0.76, -2.12, 0.3, 0.16, 0.08, rgb('#a8201c'), 63); bx(b, f, s * 0.95, 0.98, 0.62, 0.16, 0.1, 0.08, P, 63); }
      qd(b, f, [[-w * 0.96, 0.96, 1.0], [w * 0.96, 0.96, 1.0], [wc, 1.42, 0.32], [-wc, 1.42, 0.32]], GL); qd(b, f, [[wc, 1.46, -0.95], [w * 0.96, 1.0, -1.74], [-w * 0.96, 1.0, -1.74], [-wc, 1.46, -0.95]], GL); qd(b, f, [[-wc, 1.42, 0.32], [wc, 1.42, 0.32], [wc, 1.46, -0.95], [-wc, 1.46, -0.95]], P);
      for (const z of [2.17, -2.17]) bx(b, f, 0, 0.5, z, 0.52, 0.12, 0.02, rgb('#f0c22e'), 63); bx(b, f, 0, 0.33, 2.12, 1.7, 0.12, 0.08, K, 63); bx(b, f, 0, 0.33, -2.12, 1.7, 0.12, 0.08, K, 63);
      carT = { p: b.p.a.slice(0, b.p.n), n: b.n.a.slice(0, b.n.n), c: b.c.a.slice(0, b.c.n) };
    }
    const n = carT.p.length, s = Math.sin(i.a), c = Math.cos(i.a), q = rgb(i.c), k = i.v % 3 === 0 ? 1.12 : 1;
    BL.need(o.p, n); BL.need(o.n, n); BL.need(o.c, n);
    const p = o.p.a, m = o.n.a, e = o.c.a;
    let a = o.p.n;
    for (let j = 0; j < n; j += 3, a += 3) {
      const X = carT.p[j], Z = carT.p[j + 2], U = carT.n[j], V = carT.n[j + 2], pt = carT.c[j] === 1 && carT.c[j + 1] === 0 && carT.c[j + 2] === 1;
      p[a] = i.x + X * c + Z * s; p[a + 1] = carT.p[j + 1] * k; p[a + 2] = i.z - X * s + Z * c;
      m[a] = U * c + V * s; m[a + 1] = carT.n[j + 1]; m[a + 2] = -U * s + V * c;
      e[a] = pt ? q[0] : carT.c[j]; e[a + 1] = pt ? q[1] : carT.c[j + 1]; e[a + 2] = pt ? q[2] : carT.c[j + 2];
    }
    o.p.n = o.n.n = a;
    o.c.n += n;
  }

  // ================= תכנון =================
  const add = (x, z, it) => { const t = C.tileAt(x, z); (t.pk || (t.pk = [])).push(it); return it; };
  const put = (k, x, z, a, v, o) => add(x, z, Object.assign({ k, x, z, a: a || 0, v: v || 0 }, o));
  const bush = (x, z, s, kind, r) => { const t = C.tileAt(x, z); (t.pkB || (t.pkB = [])).push([x, z, r() * 6.28, s, kind || 0]); };
  const areaOf = (p) => { let A = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) A += p[j] * p[i + 1] - p[i] * p[j + 1]; return Math.abs(A / 2); };
  // המלבן הקטן ביותר שמקיף את המצולע
  function obb(p) {
    let best = null;
    for (let i = 0, n = p.length; i < n; i += 2) {
      const dx = p[(i + 2) % n] - p[i], dz = p[(i + 3) % n] - p[i + 1], L = Math.hypot(dx, dz);
      if (L < 1) continue;
      const ux = dx / L, uz = dz / L;
      let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
      for (let k = 0; k < n; k += 2) { const u = p[k] * ux + p[k + 1] * uz, v = -p[k] * uz + p[k + 1] * ux; a = Math.min(a, u); b = Math.max(b, u); c = Math.min(c, v); d = Math.max(d, v); }
      const A = (b - a) * (d - c);
      if (!best || A < best.A) best = { A, ux, uz, u: (a + b) / 2, v: (c + d) / 2, a: (b - a) / 2, b: (d - c) / 2 };
    }
    if (!best) return null;
    const q = best;
    if (q.b > q.a) { [q.ux, q.uz] = [-q.uz, q.ux]; [q.u, q.v] = [q.v, -q.u]; [q.a, q.b] = [q.b, q.a]; }
    q.x = q.u * q.ux - q.v * q.uz;
    q.z = q.u * q.uz + q.v * q.ux;
    return q;
  }
  // רחוק מכבישים ומשבילים קיימים (r = רדיוס הדבר שמציבים)
  function offRoad(x, z, r, noPath) {
    let ok = true;
    // כל כביש רשום ברשת עם שוליים ברוחב שלו, לכן מספיק לחפש עד r + 3
    const R = Math.min(14, r + 3);
    C.nearRoads(x - R, z - R, x + R, z + R, (o) => {
      if (!ok) return true;
      if (noPath && !o.drive) return;
      const ex = o.bx - o.ax, ez = o.bz - o.az, L = ex * ex + ez * ez, t = L ? G.clamp(((x - o.ax) * ex + (z - o.az) * ez) / L, 0, 1) : 0;
      if (Math.hypot(x - o.ax - ex * t, z - o.az - ez * t) < o.w / 2 + r + (o.drive && o.rd.t !== 'service' ? 2.9 : 0.15)) ok = false;
    });
    return ok;
  }
  const inside = (p, x, z, m) => C.pip(x, z, p) && (!m || (C.pip(x + m, z, p) && C.pip(x - m, z, p) && C.pip(x, z + m, p) && C.pip(x, z - m, p)));
  const ok = (p, x, z, r, m) => inside(p, x, z, m === undefined ? r : m) && C.isFree(x, z, r) && offRoad(x, z, r) && C.clear(x, z, 7);
  const angC = (dx, dz) => Math.atan2(dx, dz);
  // גדר לאורך קו: מדלגת על כבישים, שבילים, בניינים ונקודות סיפור, ומשאירה פתח כל כ־30 מטר
  function fence(ax, az, bx2, bz, o, r, gapEvery) {
    const L = Math.hypot(bx2 - ax, bz - az);
    if (L < 1.5) return;
    const n = Math.max(1, Math.round(L / 3)), ux = (bx2 - ax) / n, uz = (bz - az) / n, gap = gapEvery ? Math.round(gapEvery / (L / n)) : 1e9, ph = (n >> 1) % Math.max(1, gap);
    for (let i = 0; i < n; i++) {
      if (gapEvery && n > 3 && i % gap === ph) continue;
      const x0 = ax + ux * i, z0 = az + uz * i, x1 = x0 + ux, z1 = z0 + uz, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      if (!offRoad(mx, mz, 1.4) || !offRoad(x0, z0, 0.4) || !offRoad(x1, z1, 0.4) || !C.clear(mx, mz, 10) || !C.isFree(mx, mz, 1.0) || !C.isFree(x0, z0, 0.2) || !C.isFree(x1, z1, 0.2)) continue;
      add(mx, mz, Object.assign({ x0, z0, x1, z1 }, o));
      C.later.push([x0, z0, x1, z1]);
    }
  }
  function flushFences() { for (const s of C.later) C.addSeg(s[0], s[1], s[2], s[3]); C.later.length = 0; }

  function kit(p, q, r, big) {
    // מתקני גן שעשועים סביב מרכז q, בתוך המצולע p
    const L = big ? [['tower', 0, 0, 2.4], ['swings', 0.62, 0, 2.2], ['carousel', -0.6, 0.35, 1.3], ['seesaw', -0.6, -0.4, 1.6], ['spring', 0.3, 0.62, 0.6], ['spring', 0.1, -0.65, 0.6], ['spring', -0.2, 0.68, 0.6]] : [['tower', 0.18, 0, 2.1], ['swings', -0.6, 0, 1.9], ['spring', 0.7, 0.5, 0.6], ['spring', 0.7, -0.5, 0.6], ['seesaw', 0.0, 0.7, 1.5]];
    let n = 0;
    for (const [k, u, v, rad] of L) {
      const [x, z] = L2(q, u * q.a, v * q.b);
      if (!ok(p, x, z, rad, rad * 0.6)) continue;
      put(k, x, z, angC(q.ux, q.uz) + (k === 'swings' ? 1.571 : 0) + (k === 'spring' ? r() * 6 : 0), (r() * 6) | 0);
      if (k === 'swings') { for (const s of [-1.9, 1.9]) C.addCircle(x + Math.cos(angC(q.ux, q.uz) + 1.571) * s, z - Math.sin(angC(q.ux, q.uz) + 1.571) * s, 0.35); } else C.addCircle(x, z, k === 'tower' ? 1.05 : k === 'carousel' ? 1.15 : 0.35);
      n++;
    }
    const w = Math.min(9, q.a * 1.3), d = Math.min(7.5, q.b * 1.4), cs = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map((s) => L2(q, (s[0] * w) / 2 * 1.06, (s[1] * d) / 2 * 1.06));
    if (n && w > 4 && d > 4 && cs.every((c) => inside(p, c[0], c[1], 0.3) && offRoad(c[0], c[1], 0.5) && C.clear(c[0], c[1], 6))) {
      const i = put('sail', q.x, q.z, angC(-q.uz, q.ux), (r() * 6) | 0, { w, d });
      void i;
      for (const c of cs) C.addCircle(c[0], c[1], 0.12);
    }
    return n;
  }

  function planPlayground(a, r) {
    const p = a.p, q = obb(p);
    if (!q || a.A < 60) return;
    const cols = ['#b5573c', '#3f7f9f', '#4f8f5a', '#c98a3c'].map(rgb), v = (r() * 4) | 0;
    // משטח גומי: עיגולים צבעוניים בתוך השטח
    const n = Math.min(9, 2 + a.A / 90);
    for (let k = 0; k < n; k++) { const [x, z] = L2(q, (r() - 0.5) * q.a * 1.4, (r() - 0.5) * q.b * 1.4), R = Math.min(q.b * 0.7, 1.6 + r() * 2.6); if (inside(p, x, z, R * 0.95)) put('disc', x, z, 0, 0, { r: R, c: cols[(v + k) % 4], g: RUB, n: 22 }); }
    kit(p, q, r, q.a > 9 && q.b > 6);
    if (a.A > 700) { const [x, z] = L2(q, q.a * 0.55, -q.b * 0.5), s = { ...q, x, z, a: Math.min(9, q.a * 0.4), b: Math.min(7, q.b * 0.45) }; kit(p, s, r, false); }
    for (let i = 0, m = p.length; i < m; i += 2) fence(p[i], p[i + 1], p[(i + 2) % m], p[(i + 3) % m], { k: 'rail', h: 0.95, row: 1, c: pal[(v + i / 2) % 6], t: pal[(v + i / 2) % 6] }, r, 14);
    for (let k = 0; k < Math.min(5, 1 + a.A / 200); k++) { const s = r() < 0.5 ? 1 : -1, [x, z] = L2(q, (r() - 0.5) * q.a * 1.6, s * q.b * 0.82); if (ok(p, x, z, 0.8, 0.5)) { put('bench', x, z, angC(q.uz * s, -q.ux * s)); C.addCircle(x, z, 0.5); } }
  }

  function planPitch(a, r) {
    const p = a.p, q = obb(p);
    if (!q || q.a < 5 || q.b < 3.4) return;
    const fill = a.A / (4 * q.a * q.b);
    if (fill < 0.72) { q.a *= 0.8; q.b *= 0.78; }
    if (![[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0], [0.5, 0], [-0.5, 0]].every((s) => { const [x, z] = L2(q, s[0] * q.a * 0.9, s[1] * q.b * 0.9); return C.isFree(x, z, 0.5) && offRoad(x, z, 0.2, 1); })) return;
    const foot = q.a > 24, basket = !foot && r() < 0.62, v = (r() * 4) | 0, A = angC(q.ux, q.uz);
    // המגרש כולו שייך לאריח של המרכז
    add(q.x, q.z, { k: 'court', t: foot ? 'foot' : 'mini', x: q.x, z: q.z, ux: q.ux, uz: q.uz, a: q.a, b: q.b, v });
    const both = (u, vv, fn) => { for (const s of [-1, 1]) { const [x, z] = L2(q, s * u, vv); if (C.clear(x, z, 7)) fn(x, z, A + (s > 0 ? Math.PI : 0)); } };
    if (foot || !basket) { const w = foot ? Math.min(7.3, q.b * 0.42) : 3, h = foot ? Math.min(2.44, w * 0.42) : 2; both(q.a - (foot ? 1.6 : 1.1), 0, (x, z, an) => { put('goal', x, z, an, 0, { w, h }); for (const s of [-w / 2, w / 2]) C.addCircle(x + Math.cos(an) * s, z - Math.sin(an) * s, 0.15); }); }
    if (!foot) both(q.a - 0.55, 0, (x, z, an) => { if (basket) { put('hoop', x, z, an); C.addCircle(x, z, 0.2); } });
    // גדר סביב, עם פתחים; ועמודי תאורה בפינות
    const e = foot ? 1.5 : 0.35, K = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((s) => L2(q, s[0] * (q.a + e), s[1] * (q.b + e)));
    for (let i = 0; i < 4; i++) { const s = K[i], t = K[(i + 1) % 4]; fence(s[0], s[1], t[0], t[1], { k: 'rail', h: foot ? 1.1 : 2.8, row: foot ? 1 : 2, c: foot ? WHITE : rgb('#2f6a4c') }, r, foot ? 34 : 24); }
    if (q.a > 9) for (const s of K) { const x = q.x + (s[0] - q.x) * 1.04, z = q.z + (s[1] - q.z) * 1.04; if (C.isFree(x, z, 0.4) && offRoad(x, z, 0.4) && C.clear(x, z, 7)) { put('flood', x, z, angC(q.x - x, q.z - z), 0, { h: foot ? 12 : 7 }); C.addCircle(x, z, 0.18); } }
    if (foot) for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) { const [x, z] = L2(q, k * 7, s * (q.b + 3)); if (C.isFree(x, z, 0.9) && offRoad(x, z, 0.8) && C.clear(x, z, 7)) { put('bench', x, z, angC(q.uz * s, -q.ux * s)); C.addCircle(x, z, 0.5); } }
  }

  const CARC = ['#e9eaea', '#d5d8da', '#2b2f34', '#7f868c', '#b8bcc0', '#8f2f2a', '#2f5d8f', '#f2f1ec', '#4a5058', '#b9a27a', '#e4e6e6', '#3f6f5a'];
  function planParking(a, r) {
    const p = a.p, q = obb(p);
    if (!q || a.A < 90 || q.b < 2.6) return;
    const W2 = q.b * 2, d = 5, S = [];
    // שורות לאורך הציר הארוך: זוגות של שורות עם מעבר של 6 מטר
    if (W2 < 9) S.push(0); else { const m = Math.max(1, Math.floor((W2 + 0.5) / 16.2)), pit = W2 / m; for (let k = 0; k < m; k++) { const c = -q.b + (k + 0.5) * pit, o = Math.min(pit / 2 - 2.6, 5.6); S.push(c - o); if (W2 > 13) S.push(c + o); } }
    let cars = 0;
    const fr = 0.35 + r() * 0.3, max = Math.min(90, a.A / 28);
    S.forEach((v, si) => {
      const n = Math.floor((q.a * 2 - 1) / 2.55);
      let run = null;
      const flush = () => { if (run && run.L.length > 1) { const u = (run.L[0] + run.L[run.L.length - 1]) / 2, c = L2(q, 0, v); const m = L2(q, u, v); add(m[0], m[1], { k: 'bay', x: c[0], z: c[1], ux: q.ux, uz: q.uz, L: run.L, d, dis: run.dis }); } run = null; };
      for (let i = 0; i < n; i++) {
        const u = -q.a + 0.5 + (i + 0.5) * 2.55 + ((q.a * 2 - 1) - n * 2.55) / 2, [x, z] = L2(q, u, v);
        const good = i % 9 !== 8 && [[-1.1, -2.3], [1.1, -2.3], [1.1, 2.3], [-1.1, 2.3]].every((s) => { const c = L2(q, u + s[0], v + s[1]); return C.pip(c[0], c[1], p); }) && C.isFree(x, z, 1.5) && offRoad(x, z, 1.7) && offRoad(...L2(q, u, v + 2), 0.3) && offRoad(...L2(q, u, v - 2), 0.3);
        if (!good) {
          flush();
          // אי ירוק עם עץ בין המקומות
          if (i % 9 === 8 && inside(p, x, z, 1.4) && C.isFree(x, z, 1.4) && offRoad(x, z, 1.2) && C.clear(x, z, 7)) { put('bed', x, z, angC(q.uz, q.ux), 0, { r: 1.0, rz: 2.2, a: Math.atan2(q.uz, q.ux) }); C.tree(x, z, 0.8 + r() * 0.3, false); C.addCircle(x, z, 0.4); }
          continue;
        }
        if (!run) run = { L: [u - 1.275], dis: si === 0 && i === 0 ? u : 0 };
        run.L.push(u + 1.275);
        if (cars < max && r() < fr && C.clear(x, z, 8)) {
          const an = angC(-q.uz, q.ux) + (r() < 0.5 ? Math.PI : 0) + (r() - 0.5) * 0.06, ox = Math.sin(an), oz = Math.cos(an);
          cars++;
          if (r() < 0.12) C.tileAt(x, z).cars.push([x, z, an, (r() * 11) | 0]); else put('pcar', x, z, an, (r() * 9) | 0, { c: CARC[(r() * CARC.length) | 0] });
          C.laterC.push([x + ox * 1.3, z + oz * 1.3, 0.95], [x - ox * 1.3, z - oz * 1.3, 0.95]);
        } else if (r() < 0.5) { const s = v > 0 ? 2.2 : -2.2, w = L2(q, u, v + s); put('stop', w[0], w[1], angC(-q.uz, q.ux)); }
      }
      flush();
    });
    for (const c of C.laterC) C.addCircle(c[0], c[1], c[2]);
    C.laterC.length = 0;
    if (a.A > 500) for (const s of [[-0.5, 0], [0.5, 0]]) { const [x, z] = L2(q, s[0] * q.a, s[1]); if (inside(p, x, z, 1) && C.isFree(x, z, 0.8) && offRoad(x, z, 0.8) && C.clear(x, z, 7)) { put('flood', x, z, r() * 6, 0, { h: 7 }); C.addCircle(x, z, 0.2); } }
  }

  function planPark(a, r) {
    const p = a.p, A = a.A;
    if (A < 140) return;
    let cx = 0, cz = 0;
    const n0 = p.length / 2;
    for (let i = 0; i < p.length; i += 2) { cx += p[i] / n0; cz += p[i + 1] / n0; }
    const q = obb(p);
    if (!C.pip(cx, cz, p)) { cx = q.x; cz = q.z; }
    const cen = C.pip(cx, cz, p) && offRoad(cx, cz, 2), story = !C.clear(cx, cz, 9), N = 36, D = [];
    // כמה שבילים אמיתיים כבר עוברים כאן
    let have = 0;
    C.near(a.x1, a.z1, a.x2, a.z2, (o) => { if (o.t === 4 && !o.drive && C.pip((o.ax + o.bx) / 2, (o.az + o.bz) / 2, p)) have += Math.hypot(o.bx - o.ax, o.bz - o.az); });
    const loop = [];
    if (cen && A > 650 && A < 60000) {
      for (let i = 0; i < N; i++) {
        const an = (i / N) * 6.2832, dx = Math.cos(an), dz = Math.sin(an);
        let d = 1e9;
        for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) { const ex = p[k] - p[j], ez = p[k + 1] - p[j + 1], det = dx * ez - dz * ex; if (Math.abs(det) < 1e-9) continue; const t = ((p[j] - cx) * ez - (p[j + 1] - cz) * ex) / det, s = ((p[j] - cx) * dz - (p[j + 1] - cz) * dx) / det; if (t > 0 && s >= 0 && s <= 1 && t < d) d = t; }
        D.push(d === 1e9 ? 5 : d);
      }
      let R = D.map((d) => Math.min(d * 0.64, 55));
      for (let k = 0; k < 5; k++) R = R.map((v, i) => Math.min(D[i] * 0.78, (R[(i + N - 1) % N] + v * 2 + R[(i + 1) % N]) / 4));
      for (let i = 0; i < N; i++) loop.push([cx + Math.cos((i / N) * 6.2832) * R[i], cz + Math.sin((i / N) * 6.2832) * R[i]]);
    }
    const PT = [], seg = (x0, z0, x1, z1, w) => {
      const L = Math.hypot(x1 - x0, z1 - z0);
      if (L < 0.2) return;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, nx = (-(z1 - z0) / L) * (w / 2), nz = ((x1 - x0) / L) * (w / 2), ex = ((x1 - x0) / L) * 0.12, ez = ((z1 - z0) / L) * 0.12;
      if (!C.isFree(mx, mz, w / 2 + 0.2) || !C.pip(mx, mz, p)) return;
      add(mx, mz, { k: 'path', P: [[x0 + nx - ex, z0 + nz - ez], [x1 + nx + ex, z1 + nz + ez], [x1 - nx + ex, z1 - nz + ez], [x0 - nx - ex, z0 - nz - ez]] });
      PT.push([mx, mz, w / 2, (x1 - x0) / L, (z1 - z0) / L, L]);
    };
    const offP = (x, z, m) => !PT.some((s) => Math.hypot(s[0] - x, s[1] - z) < Math.max(s[2] + m, 0) + (s[5] > 3 ? s[5] * 0.22 : 0));
    const w = A > 4000 ? 2.6 : 1.9, plazaR = Math.min(6.5, Math.sqrt(A) * 0.11);
    if (loop.length && (have < Math.sqrt(A) * 1.6 || A > 5000)) {
      for (let i = 0; i < N; i++) { const s = loop[i], t = loop[(i + 1) % N]; seg(s[0], s[1], t[0], t[1], w); add(s[0], s[1], { k: 'disc', x: s[0], z: s[1], r: w / 2, c: C_PATH, g: PAVE, n: 10 }); }
      // כניסות: מהרחבה דרך הלולאה אל הרחוב
      const sp = A > 2500 ? 4 : 3, o0 = (r() * N) | 0;
      for (let k = 0; k < sp; k++) { const i = (o0 + Math.round((k * N) / sp)) % N, an = (i / N) * 6.2832, E = Math.min(D[i] - 0.2, 75), st = 4; for (let d = plazaR * 0.9; d < E; d += st) seg(cx + Math.cos(an) * d, cz + Math.sin(an) * d, cx + Math.cos(an) * Math.min(E, d + st), cz + Math.sin(an) * Math.min(E, d + st), w * 0.9); }
      if (!story && C.isFree(cx, cz, 2.5)) {
        put('disc', cx, cz, 0, 0, { r: plazaR, c: mul(C_PATH, 0.84), g: PAVE, n: 28 });
        put('disc', cx, cz, 0, 0, { r: plazaR - 0.35, c: C_PLAZA, g: PAVE, n: 28 });
        PT.push([cx, cz, plazaR, 1, 0, 0]);
        const u = r();
        if (plazaR > 3.6 && u < 0.4) { put('fountain', cx, cz); C.addCircle(cx, cz, 2.35); }
        else if (plazaR > 3.6 && u < 0.7) { put('pergola', cx, cz, angC(q.uz, -q.ux)); for (const s of [-2.6, 0, 2.6]) for (const t of [-1.5, 1.5]) { const an = angC(q.uz, -q.ux); C.addCircle(cx + Math.cos(an) * s + Math.sin(an) * t, cz - Math.sin(an) * s + Math.cos(an) * t, 0.16); } }
        else { put('bed', cx, cz, 0, 0, { r: 1.7, rz: 1.7 }); C.tree(cx, cz, 1.25, r() < 0.3); C.addCircle(cx, cz, 0.6); for (let k = 0; k < 9; k++) bush(cx + Math.cos(k * 0.698) * 1.15, cz + Math.sin(k * 0.698) * 1.15, 0.5, 1 + (k % 2), r); }
        for (let k = 0; k < 4; k++) { const an = k * 1.571 + 0.785, x = cx + Math.cos(an) * (plazaR - 0.6), z = cz + Math.sin(an) * (plazaR - 0.6); if (plazaR > 3 && C.isFree(x, z, 0.7)) { put('bench', x, z, angC(cx - x, cz - z)); C.addCircle(x, z, 0.5); } }
      }
    }
    // ספסלים, פחים ופנסים לאורך הלולאה
    if (PT.length > 8) {
      let acc = 6, k = 0;
      for (const s of PT.slice(0, N)) {
        acc += s[5];
        if (acc < 9) continue;
        acc = 0;
        const sd = k % 2 ? 1 : -1, x = s[0] - s[4] * sd * (w / 2 + 0.75), z = s[1] + s[3] * sd * (w / 2 + 0.75);
        if (!ok(p, x, z, 0.7, 0.5)) continue;
        if (k % 3 === 1) { C.lamp(x, z, angC(s[4] * sd, -s[3] * sd)); C.addCircle(x, z, 0.22); }
        else { put('bench', x, z, angC(s[4] * sd, -s[3] * sd)); C.addCircle(x, z, 0.5); const bx2 = x + s[3] * 1.4, bz = z + s[4] * 1.4; if (k % 3 === 0 && C.isFree(bx2, bz, 0.4)) { put('bin', bx2, bz); C.addCircle(bx2, bz, 0.25); } }
        k++;
      }
    }
    const rp = () => [a.x1 + r() * (a.x2 - a.x1), a.z1 + r() * (a.z2 - a.z1)];
    // גן שעשועים ומתקני כושר בפארק גדול
    const spotFor = (R2) => { for (let k = 0; k < 24; k++) { const [x, z] = rp(); if (ok(p, x, z, R2, R2) && offP(x, z, R2)) return [x, z]; } return null; };
    if (A > 1800 && !a.hasPlay) { const s = spotFor(6.5); if (s) { put('disc', s[0], s[1], 0, 0, { r: 7.2, c: mul(STONE, 0.9), g: 0, n: 26 }); put('disc', s[0], s[1], 0, 0, { r: 7.0, c: rgb('#c9834f'), g: RUB, n: 26 }); put('disc', s[0] + 2, s[1] + 1, 0, 0, { r: 3.4, c: rgb('#4f8fa8'), g: RUB, n: 22 }); kit(p, { ...q, x: s[0], z: s[1], a: 6, b: 5 }, r, true); PT.push([s[0], s[1], 7, 1, 0, 0]); } }
    if (A > 2600) { const s = spotFor(4.2); if (s) { put('disc', s[0], s[1], 0, 0, { r: 4.6, c: rgb('#5b86a0'), g: RUB, n: 24 }); for (let k = 0; k < 5; k++) { const an = k * 1.2566, x = s[0] + Math.cos(an) * 2.9, z = s[1] + Math.sin(an) * 2.9; put('gym', x, z, angC(s[0] - x, s[1] - z), k); C.addCircle(x, z, 0.4); } PT.push([s[0], s[1], 4.6, 1, 0, 0]); } }
    // ערוגות פרחים
    for (let k = 0, m = Math.min(14, A / 330); k < m; k++) {
      const [x, z] = rp(), R1 = 1.1 + r() * 1.3, R2 = R1 * (0.55 + r() * 0.4), an = r() * 3;
      if (!ok(p, x, z, R1 + 0.3, R1) || !offP(x, z, R1)) continue;
      put('bed', x, z, an, 0, { r: R1, rz: R2 });
      const c = r() < 0.5 ? 1 : 2, cnt = Math.round(R1 * R2 * 3.4);
      for (let j = 0; j < cnt; j++) { const t = j * 2.4, d = Math.sqrt((j + 0.5) / cnt) * 0.78, u = Math.cos(t) * d * R1, v = Math.sin(t) * d * R2; bush(x + u * Math.cos(an) - v * Math.sin(an), z + u * Math.sin(an) + v * Math.cos(an), 0.42 + r() * 0.16, j % 5 === 0 ? 0 : c, r); }
      PT.push([x, z, R1, 1, 0, 0]);
    }
    for (let k = 0, m = A > 1500 ? Math.min(5, A / 1500) : 0; k < m; k++) { const [x, z] = rp(); if (ok(p, x, z, 1.4, 1.2) && offP(x, z, 1.4)) { put('picnic', x, z, r() * 6); C.addCircle(x, z, 0.85); PT.push([x, z, 1.4, 1, 0, 0]); } }
    // גדר חיה לאורך שפת הפארק
    let hd = 0;
    for (let i = 0, m = p.length; i < m && hd < 260; i += 2) {
      const ax = p[i], az = p[i + 1], ex = p[(i + 2) % m] - ax, ez = p[(i + 3) % m] - az, L = Math.hypot(ex, ez);
      if (L < 5 || r() < 0.35) continue;
      let nx = -ez / L, nz = ex / L;
      if (!C.pip(ax + ex / 2 + nx, az + ez / 2 + nz, p)) { nx = -nx; nz = -nz; }
      for (let s = 1; s < L - 1; s += 0.95) { if (((s / 11) | 0) % 3 === 2) continue; const x = ax + (ex / L) * s + nx * 0.7, z = az + (ez / L) * s + nz * 0.7; if (C.W.cityId === 'hod' && x < 436 && x > 424 && z > -412 && z < -350) continue; if (hd < 260 && C.isFree(x, z, 0.4) && offRoad(x, z, 0.4) && offP(x, z, 0.5) && C.clear(x, z, 7)) { bush(x, z, 0.95 + r() * 0.2, r() < 0.04 ? 1 : 0, r); hd++; } }
    }
    // עצים, שיחים וסלעים
    for (let k = 0, m = Math.min(90, A / 95); k < m; k++) { const [x, z] = rp(); if (ok(p, x, z, 2.3, 0.8) && offP(x, z, 0.9)) { C.tree(x, z, 0.95 + r() * 0.65, r() < 0.12); C.addCircle(x, z, 0.45); } }
    for (let k = 0, m = Math.min(40, A / 170); k < m; k++) { const [x, z] = rp(); if (!ok(p, x, z, 1, 0.8) || !offP(x, z, 0.8)) continue; if (r() < 0.3) { const s = 0.5 + r() * 0.9; put('rock', x, z, r() * 6, r() < 0.5 ? 1 : 0, { s }); if (s > 0.8) C.addCircle(x, z, s * 0.45); } else for (let j = 0; j < 3; j++) bush(x + (r() - 0.5) * 1.6, z + (r() - 0.5) * 1.6, 0.7 + r() * 0.6, r() < 0.2 ? 1 : 0, r); }
  }

  function planSchool(a, r) {
    const p = a.p;
    if (a.A < 500 || a.A > 90000) return;
    for (let i = 0, m = p.length; i < m; i += 2) fence(p[i], p[i + 1], p[(i + 2) % m], p[(i + 3) % m], { k: 'rail', h: 1.9, row: 2, c: rgb('#3f6f5a'), base: 1 }, r, 40);
    // מגרש בחצר, במקום הפנוי הראשון
    const q = obb(p);
    for (let k = 0; k < 40; k++) {
      const x = a.x1 + r() * (a.x2 - a.x1), z = a.z1 + r() * (a.z2 - a.z1), c = { ...q, x, z, a: 12, b: 7 };
      if (![[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], [0, 1], [0, -1]].every((s) => { const [u, v] = L2(c, s[0] * 12.5, s[1] * 7.5); return C.pip(u, v, p) && C.isFree(u, v, 3.2) && offRoad(u, v, 0.5); }) || !C.clear(x, z, 14)) continue;
      add(x, z, { k: 'court', t: 'mini', x, z, ux: q.ux, uz: q.uz, a: 12, b: 7, v: (r() * 4) | 0 });
      for (const s of [-1, 1]) { const [u, v] = L2(c, s * 11.5, 0); put('hoop', u, v, angC(q.ux, q.uz) + (s > 0 ? Math.PI : 0)); C.addCircle(u, v, 0.2); }
      C.block.push([x, z, 13]);
      break;
    }
    const free = (x, z) => !C.block.some((b) => Math.hypot(b[0] - x, b[1] - z) < b[2]);
    for (let k = 0, m = Math.min(26, a.A / 260); k < m; k++) { const x = a.x1 + r() * (a.x2 - a.x1), z = a.z1 + r() * (a.z2 - a.z1); if (!ok(p, x, z, 2, 1) || !free(x, z)) continue; if (r() < 0.75) { put('bed', x, z, 0, 0, { r: 1, rz: 1 }); C.tree(x, z, 0.85 + r() * 0.5, r() < 0.15); C.addCircle(x, z, 0.45); } else { put('bench', x, z, r() * 6); C.addCircle(x, z, 0.5); } }
  }

  function planSite(a, r) {
    const p = a.p;
    if (a.A < 350) return;
    if (a.A < 60000) for (let i = 0, m = p.length; i < m; i += 2) fence(p[i], p[i + 1], p[(i + 2) % m], p[(i + 3) % m], { k: 'panel', v: (r() * 1.6) | 0 }, r, 45);
    const q = obb(p), big = Math.min(4, 1 + a.A / 9000);
    for (let j = 0; j < big; j++) for (let k = 0; k < 30; k++) {
      const x = a.x1 + r() * (a.x2 - a.x1), z = a.z1 + r() * (a.z2 - a.z1), w = 14 + ((r() * 3) | 0) * 5, d = 10 + ((r() * 2) | 0) * 5, an = angC(-q.uz, q.ux), R = Math.hypot(w, d) / 2 + 1;
      if (!inside(p, x, z, R * 0.8) || !C.isFree(x, z, R) || !offRoad(x, z, R) || !C.clear(x, z, R + 8)) continue;
      put('frame', x, z, an, 0, { w, d, f: 2 + ((r() * 6) | 0) });
      const c = Math.cos(an), s = Math.sin(an), K = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((t) => [x + (c * t[0] * w) / 2 + (s * t[1] * d) / 2, z - (s * t[0] * w) / 2 + (c * t[1] * d) / 2]);
      for (let i = 0; i < 4; i++) C.addSeg(K[i][0], K[i][1], K[(i + 1) % 4][0], K[(i + 1) % 4][1]);
      const cx = x + c * (w / 2 + 3.5), cz = z - s * (w / 2 + 3.5);
      if (C.isFree(cx, cz, 2) && offRoad(cx, cz, 2) && C.clear(cx, cz, 8)) { put('crane', cx, cz, r() * 6.28, 0, { h: 24 + r() * 16 }); for (const t of [[1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) C.addCircle(cx + t[0], cz + t[1], 0.6); }
      break;
    }
    for (let k = 0, m = Math.min(12, 2 + a.A / 500); k < m; k++) {
      const x = a.x1 + r() * (a.x2 - a.x1), z = a.z1 + r() * (a.z2 - a.z1), u = r();
      if (!ok(p, x, z, 2.2, 1.5)) continue;
      if (u < 0.35) { const R = 1 + r() * 1.4; put('pile', x, z, 0, 0, { r: R, c: r() < 0.5 ? '#c2a878' : '#8f8a80' }); C.addCircle(x, z, R * 0.75); }
      else if (u < 0.6) { put('box', x, z, r() * 3, 0, { w: 2.4, h: 2.5, d: 6, c: ['#3f6f9a', '#a8492f', '#dcdcd4'][(r() * 3) | 0] }); C.addCircle(x, z, 1.9); }
      else { put('box', x, z, r() * 3, 0, { w: 1.2, h: 0.7, d: 2.4, c: r() < 0.5 ? '#b5835a' : '#9a9c9c' }); C.addCircle(x, z, 0.9); }
    }
  }

  // ---------- שטחים גדולים: ממלאים אריח־אריח לפי רשת קבועה, רק כשמתקרבים ----------
  const FIELD = { landuse_farmland: 1, orchard: 1, forest: 1, wood: 1, scrub: 1, meadow: 1, grassland: 1, landuse_cemetery: 1, landuse_brownfield: 1 };
  function lazyTile(t) {
    if (t.pkDone) return;
    t.pkDone = true;
    const x0 = t.cx - C.TILE / 2, z0 = t.cz - C.TILE / 2, L = C.big.filter((a) => a.x1 < x0 + C.TILE && a.x2 > x0 && a.z1 < z0 + C.TILE && a.z2 > z0);
    if (!L.length) return;
    for (const a of L) {
      const p = a.p, k = a.k, r = G.rng((t.seed ^ (a.i * 2654435761)) >>> 0);
      const rnd = (n, fn) => { for (let i = 0; i < n; i++) { const x = x0 + r() * C.TILE, z = z0 + r() * C.TILE; if (C.pip(x, z, p)) fn(x, z); } };
      const plant = (x, z, s, rad) => { if (C.isFree(x, z, rad) && offRoad(x, z, 0.8) && C.clear(x, z, 7)) { t.trees.push([x, z, s]); C.addCircle(x, z, 0.4); return true; } return false; };
      if (k === 'orchard') { for (let i = 0; i < 17; i++) for (let j = 0; j < 14; j++) { const x = x0 + (i + 0.5) * 6.4, z = z0 + (j + 0.5) * 7.8; if (C.pip(x, z, p) && C.isFree(x, z, 1.2) && offRoad(x, z, 0.8) && C.clear(x, z, 7)) { (t.pkB || (t.pkB = [])).push([x, z, r() * 6, 2.6 + r() * 0.5, 0]); C.addCircle(x, z, 0.5); } } }
      else if (k === 'forest' || k === 'wood') { rnd(46, (x, z) => plant(x, z, 1.05 + r() * 0.8, 1.6)); rnd(24, (x, z) => C.isFree(x, z, 0.8) && offRoad(x, z, 0.5) && bush(x, z, 0.8 + r() * 0.8, 0, r)); }
      else if (k === 'landuse_cemetery') { if (a.A < 700000) for (let i = 0; i < 26; i++) for (let j = 0; j < 30; j++) { if (i % 9 === 8 || j % 10 === 9) continue; const x = x0 + (i + 0.5) * 4.2, z = z0 + (j + 0.5) * 3.6; if (r() < 0.62 && C.pip(x, z, p) && C.isFree(x, z, 1.1) && offRoad(x, z, 1.4)) { add(x, z, { k: 'grave', x, z, a: 0, v: 0.86 + r() * 0.18 }); C.addCircle(x, z, 0.6); } } rnd(10, (x, z) => plant(x, z, 0.9 + r() * 0.5, 1.4)); }
      else if (k === 'landuse_farmland') { if (r() < 0.45) rnd(8, (x, z) => { if (C.isFree(x, z, 1.2) && offRoad(x, z, 2) && C.clear(x, z, 8) && !W0.areaAt2(x, z)) { put('bale', x, z, r() * 6); C.addCircle(x, z, 0.75); } }); if (r() < 0.35) rnd(5, (x, z) => plant(x, z, 1.1 + r() * 0.6, 2)); }
      else { rnd(k === 'scrub' ? 60 : 34, (x, z) => { if (!C.isFree(x, z, 0.8) || !offRoad(x, z, 0.6) || !C.clear(x, z, 7)) return; const u = r(); if (u < 0.2) put('rock', x, z, r() * 6, r() < 0.5 ? 1 : 0, { s: 0.5 + r() }); else bush(x, z, 0.6 + r() * 0.9, u < 0.42 ? 1 + ((u * 100) & 1) : 0, r); }); rnd(k === 'scrub' ? 16 : 7, (x, z) => plant(x, z, 0.9 + r() * 0.7, 1.8)); }
    }
  }
  const W0 = { areaAt2: () => false };

  // שטחים שלא צוירו עד עכשיו (חצרות בתי ספר, יערות, כרי דשא, בתי עלמין): רשת אחת לכל העיר
  function extraGround() {
    const pos = [], col = [], nor = [], kd = [];
    const S = { edu: ['#b9b3a6', PAVE], forest: ['#6d7a45', SOIL], grassland: ['#8ba058', 0], landuse_cemetery: ['#c4bba4', SOIL], landuse_industrial: ['#a7a59e', ASPH], landuse_commercial: ['#b4aea2', PAVE], landuse_brownfield: ['#a8987a', SOIL] };
    for (const a of C.extra) {
      const s = S[a.edu ? 'edu' : a.k];
      if (!s || (a.A > 700000)) continue;
      const P = [];
      for (let i = 0; i < a.p.length; i += 2) P.push(new T.Vector2(a.p[i], a.p[i + 1]));
      let tr = [];
      try { tr = T.ShapeUtils.triangulateShape(P, []); } catch (e) { continue; }
      const c = rgb(s[0]);
      for (const [i, j, k] of tr) { let q = [P[i], P[j], P[k]]; if ((q[1].y - q[0].y) * (q[2].x - q[0].x) - (q[1].x - q[0].x) * (q[2].y - q[0].y) < 0) q = [q[0], q[2], q[1]]; for (const v of q) { pos.push(v.x, 0.005, v.y); nor.push(0, 1, 0); col.push(c[0], c[1], c[2]); kd.push(s[1]); } }
      if (a.edu || a.k === 'landuse_cemetery' || a.k === 'landuse_industrial' || a.k === 'landuse_commercial') C.hard(a);
    }
    if (!pos.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(kd, 1));
    const m = new T.Mesh(g, groundMat());
    m.renderOrder = 1.03;
    m.receiveShadow = true;
    C.scene.add(m);
  }

  // ================= קצה העיר: גבעות, חורשות וכפרים מעבר לגבול הנתונים =================
  function edges() {
    const H = C.HALF, out = C.W.out, r = G.rng(8080), noise = (x, z) => 0.5 + 0.27 * Math.sin(x * 0.0061 + 1.3) * Math.cos(z * 0.0053) + 0.23 * Math.sin(x * 0.0147 + z * 0.0109 + 2.1);
    const hgt = (x, z) => { const d = out(x, z); if (d < 45) return -0.3; const t = Math.min(1, (d - 45) / 420); return t * t * (3 - 2 * t) * (14 + 46 * noise(x, z)) - 0.3; };
    const mat = new T.MeshLambertMaterial({ vertexColors: true }), c = new T.Color(), A = ['#8f9d63', '#7f9550', '#a89a66', '#6f8748', '#b3a26a', '#93a45c'].map((v) => new T.Color(v));
    const tone = (x, z) => { const u = h01(Math.floor(x / 95 + noise(z, x) * 1.5), Math.floor(z / 80), 3); return A[(u * 6) | 0]; };
    // כל צד מחולק לקטעים של כ־450 מטר: מה שמעבר לטווח המצלמה לא מצויר
    // כל צלע: מ־(x,z) בכיוון השעון; e0/e1 — פינה בולטת (1, הרצועה מתרחבת) או פנימית (‎-1, מתקצרת)
    const E = C.D.ext, V = E ? [[-H, -H, 1], [H, -H, 1], [H, E[1], -1], [E[2], E[1], 1], [E[2], E[3], 1], [E[0], E[3], 1], [E[0], H, -1], [-H, H, 1]] : [[-H, -H, 1], [H, -H, 1], [H, H, 1], [-H, H, 1]];
    const SD = V.map((p, i) => { const q = V[(i + 1) % V.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: p[0], z: p[1], dx: (q[0] - p[0]) / L, dz: (q[1] - p[1]) / L, L, e0: p[2], e1: q[2], x0: p[2] > 0 ? 350 : 0, x1: q[2] > 0 ? 350 : 0 }; });
    (E ? SD : [SD[0], SD[2], SD[1], SD[3]]).forEach((S0, s) => { const NS = Math.max(2, Math.round((S0.L + S0.x0 + S0.x1) / 450)); for (let sg = 0; sg < NS; sg++) {
      const pos = [], col = [], idx = [], nx = 11, nd = 11, R2 = (a, d) => { const t = a + S0.L / 2; return [S0.x + S0.dx * t + S0.dz * d, S0.z + S0.dz * t - S0.dx * d]; };
      for (let j = 0; j <= nd; j++) for (let i = 0; i <= nx; i++) {
        const d = 30 + Math.pow(j / nd, 1.35) * 560, a = -S0.L / 2 - S0.e0 * d + ((sg + i / nx) / NS) * (S0.L + (S0.e0 + S0.e1) * d), [x, z] = R2(a, d), y = hgt(x, z);
        pos.push(x, y, z);
        c.copy(tone(x, z)).multiplyScalar(0.85 + 0.25 * noise(x * 3, z * 3));
        col.push(c.r, c.g, c.b);
        if (i < nx && j < nd) { const k = j * (nx + 1) + i; idx.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
      }
      const vtx = (x, y, z, cl, k) => { pos.push(x, y, z); c.set(cl).multiplyScalar(k); col.push(c.r, c.g, c.b); };
      const blob = (x, y, z, R, h, cl) => { // גוש עץ מעוגל: שתי טבעות וקודקוד
        const b = pos.length / 3, n = 6;
        for (const [q, f, k] of [[0.72, 0.18, 0.6], [1, 0.48, 0.85], [0.62, 0.86, 1.08]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + x, w = R * q * (0.85 + 0.3 * h01(i, x, f)); vtx(x + Math.cos(a) * w, y + h * f, z + Math.sin(a) * w, cl, k); }
        vtx(x, y + h, z, cl, 1.15);
        for (let j = 0; j < 2; j++) for (let i = 0; i < n; i++) { const e = (i + 1) % n, u = b + j * n; idx.push(u + i, u + n + i, u + n + e, u + i, u + n + e, u + e); }
        for (let i = 0; i < n; i++) idx.push(b + 3 * n, b + 2 * n + ((i + 1) % n), b + 2 * n + i);
      };
      const house = (x, y, z, w, h, d, cl) => { // כל פאה עם קודקודים משלה — פינות חדות; פסי חלונות כהים לכל קומה
        const K = [[-w, -d], [w, -d], [w, d], [-w, d]], f4 = (P, k) => { const b = pos.length / 3; for (const p of P) vtx(p[0], p[1], p[2], cl, k); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
        for (let k = 0; k < 4; k++) { const p = K[k], q = K[(k + 1) % 4], ox = (p[0] + q[0]) * 0.004, oz = (p[1] + q[1]) * 0.004; f4([[x + p[0], y - 2, z + p[1]], [x + p[0], y + h, z + p[1]], [x + q[0], y + h, z + q[1]], [x + q[0], y - 2, z + q[1]]], 0.9); for (let v = 1.1; v < h - 1; v += 3.2) { const a = (t) => [x + ox + p[0] + (q[0] - p[0]) * t, z + oz + p[1] + (q[1] - p[1]) * t], m = a(0.12), n = a(0.88); f4([[m[0], y + v, m[1]], [m[0], y + v + 1.3, m[1]], [n[0], y + v + 1.3, n[1]], [n[0], y + v, n[1]]], 0.5); } }
        f4([[x - w, y + h, z - d], [x - w, y + h, z + d], [x + w, y + h, z + d], [x + w, y + h, z - d]], 1.05);
      };
      const len = (S0.L + S0.x0 + S0.x1) / NS, a0 = -S0.L / 2 - S0.x0 + len * (sg + 0.5), cl = ['#4f6e34', '#5d7c3c', '#46632f', '#6b8545'];
      for (let k = 0, m = len / 3; k < m; k++) { const g = a0 + (r() - 0.5) * len, d = 26 + Math.pow(r(), 1.7) * 420, dens = h01(Math.floor(g / 60), s, Math.floor(d / 70)); if (dens < 0.35 && r() < 0.8) continue; const [x, z] = R2(g, d), S = 2.2 + r() * 2.6; if (out(x, z) < 20) continue; blob(x, Math.max(-0.2, hgt(x, z)), z, S, S * 1.6, cl[(r() * 4) | 0]); }
      if (r() < 0.65) { const g0 = a0 + (r() - 0.5) * len * 0.5, d0 = 190 + r() * 130; for (let k = 0; k < 14; k++) { const [x, z] = R2(g0 + (r() - 0.5) * 170, d0 + (r() - 0.5) * 90), t = r() < 0.2; if (out(x, z) > 90) house(x, hgt(x, z), z, 5 + r() * 5, t ? 14 + r() * 14 : 5 + r() * 5, 5 + r() * 4, ['#e9e4d8', '#dcd4c2', '#f0ede6', '#d8c9ae'][(r() * 4) | 0]); } }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
      g.computeVertexNormals();
      const m = new T.Mesh(g, mat);
      m.matrixAutoUpdate = false;
      C.scene.add(m);
    } });
  }

  // ================= חיבור לעיר =================
  const EDU = /ספר|תיכון|חטיב|ישיב|תלמוד|אולפנ|מכלל|חינוך|סמינר|גן /;
  function plan(ctx) {
    C = Object.assign(ctx, { later: [], laterC: [], block: [], big: [], extra: [] });
    // המשטחים שליד שדה: ערמות קש רק היכן שאין שטח אחר מעל החלקה
    W0.areaAt2 = (x, z) => { const k = C.areaAt(x, z); return !!k && k !== 'landuse_farmland'; };
    const mk = (a, i) => { const q = { k: a.k, n: a.n || '', p: a.p, i, A: areaOf(a.p), x1: 1e9, z1: 1e9, x2: -1e9, z2: -1e9 }; for (let j = 0; j < a.p.length; j += 2) { q.x1 = Math.min(q.x1, a.p[j]); q.x2 = Math.max(q.x2, a.p[j]); q.z1 = Math.min(q.z1, a.p[j + 1]); q.z2 = Math.max(q.z2, a.p[j + 1]); } return q; };
    const L = C.D.areas.filter((a) => a.p.length >= 6).map(mk), seed = (a) => G.rng((Math.round(a.x1 * 13 + a.z1 * 31) ^ 0x5bd1) >>> 0);
    const play = L.filter((a) => a.k === 'playground');
    for (const a of L) { a.edu = (a.k === 'amenity' || a.k === 'school' || a.k === 'kindergarten') && EDU.test(a.n) && a.A < 90000; if (FIELD[a.k]) C.big.push(a); if (a.edu || ['forest', 'grassland', 'landuse_cemetery', 'landuse_industrial', 'landuse_commercial', 'landuse_brownfield'].includes(a.k)) C.extra.push(a); }
    extraGround();
    // הסדר חשוב: קודם מה שגודלו קבוע (מגרשים, חניות), ואחר כך צמחייה סביבו
    for (const a of L) if (a.k === 'pitch') planPitch(a, seed(a));
    for (const a of play) planPlayground(a, seed(a));
    // מקומות משחק לילדים (js/streetlife.js)
    if (ctx.W) ctx.W.play = L.filter((a) => (a.k === 'playground' && a.A > 90) || (a.k === 'pitch' && a.A > 150));
    for (const a of L) if (a.k === 'parking') planParking(a, seed(a));
    for (const a of L) if (a.edu) planSchool(a, seed(a));
    for (const a of L) if (a.k === 'landuse_construction') planSite(a, seed(a));
    for (const a of L) if (['park', 'garden', 'village_green', 'dog_park', 'recreation_ground'].includes(a.k)) {
      a.hasPlay = play.some((q) => q.x1 > a.x1 - 5 && q.x2 < a.x2 + 5 && q.z1 > a.z1 - 5 && q.z2 < a.z2 + 5);
      planPark(a, seed(a));
    }
    flushFences();
    edges();
  }
  // בזמן בניית אריח: כל הפרטים אל חוצץ הפרטים; מחזיר גאומטריה של הקרקע (שבילים, סימונים) אם יש
  function tile(t, o, by) {
    if (t.pkB) for (const b of t.pkB) by[b[4]].push([b[0], b[1], b[2], b[3]]);
    if (!t.pk) return null;
    for (const k in gb) gb[k].n = 0;
    for (const i of t.pk) DRAW[i.k](o, i);
    if (!gb.p.n) return null;
    const g = new T.BufferGeometry(), at = (n, q, k) => g.setAttribute(n, new T.BufferAttribute(q.a.slice(0, q.n), k));
    at('position', gb.p, 3); at('normal', gb.n, 3); at('color', gb.c, 3); at('aK', gb.k, 1);
    g.computeBoundingSphere();
    return g;
  }
  G.PARKS = { paveMat, plan, tile, lazyTile, groundMat, areaMat };
})();
