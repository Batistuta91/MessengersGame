// קטנוע שליחויות ואופניים מפורטים (מחליפים את דגמי הקופסאות ב־js/entities.js). הכול בקוד:
// כל חלק מאוחד לרשת אחת — גוף, כידון וגלגלים — כך שאין יותר קריאות ציור מקודם.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color(), UP = new T.Vector3(0, 1, 0);
  // חלק: [גאומטריה, צבע, x, y, z, rx, ry, rz, sx, sy, sz]
  function fuse(parts) {
    let N = 0, at = 0;
    for (const q of parts) N += q[0].index ? q[0].index.count : q[0].attributes.position.count;
    const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), NM = new T.Matrix3();
    for (const [g, c, x, y, z, rx, ry, rz, sx, sy, sz] of parts) {
      if (rx && rx.isQuaternion) Q.copy(rx);
      else Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0));
      const qs = rx && rx.isQuaternion;
      M.compose(P.set(x || 0, y || 0, z || 0), Q, S.set((!qs && sx) || 1, (!qs && sy) || 1, (!qs && sz) || 1));
      C.set(c);
      const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index && g.index.array, cnt = ix ? ix.length : p.length / 3, m = M.elements, q = NM.getNormalMatrix(M).elements;
      for (let i = 0; i < cnt; i++, at += 3) {
        const v = (ix ? ix[i] : i) * 3, a = p[v], b = p[v + 1], d = p[v + 2], e = n[v], f = n[v + 1], h = n[v + 2];
        pos[at] = m[0] * a + m[4] * b + m[8] * d + m[12];
        pos[at + 1] = m[1] * a + m[5] * b + m[9] * d + m[13];
        pos[at + 2] = m[2] * a + m[6] * b + m[10] * d + m[14];
        const X = q[0] * e + q[3] * f + q[6] * h, Y = q[1] * e + q[4] * f + q[7] * h, Z = q[2] * e + q[5] * f + q[8] * h, l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
        nor[at] = X * l;
        nor[at + 1] = Y * l;
        nor[at + 2] = Z * l;
        col[at] = C.r;
        col[at + 1] = C.g;
        col[at + 2] = C.b;
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    return g;
  }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (r, h, s, r2) => new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, s || 10), sph = (r) => new T.SphereGeometry(r, 18, 12);
  // צינור בין שתי נקודות
  function rod(a, b, r, c) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    return [cyl(r, L, 8), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, new T.Quaternion().setFromUnitVectors(UP, d.normalize())];
  }
  let mat = null;
  const shiny = () => {
    if (mat) return mat;
    mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 55, specular: 0x555555, side: T.DoubleSide });
    if (G.STREET && G.STREET.paint) G.STREET.paint(mat, 'ridePaint', 0.8);
    return mat;
  };
  const mesh = (parts) => {
    const m = new T.Mesh(fuse(parts), shiny());
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  G.RIDE_KIT = { fuse, loft, rod, mesh, box, cyl, sph, shiny };
  const CH = '#c9ced3', DK = '#1b1c1f', RB = '#121314';

  // ידי הרוכב — מוצגות רק במצלמת גוף ראשון (אז הדמות עצמה מוסתרת)
  function arms(bar, gx, gy, gz) {
    const parts = [];
    for (const s of [-1, 1]) {
      const h = [s * gx, gy + 0.02, gz], el = [s * (gx + 0.1), gy - 0.06, gz - 0.3], sh = [s * 0.24, gy + 0.12, gz - 0.62];
      parts.push(rod(el, h, 0.045, '#17181b'), rod(sh, el, 0.058, '#17181b'), [sph(0.058), '#17181b', el[0], el[1], el[2]], rod([h[0], h[1], h[2] - 0.045], [h[0], h[1], h[2] - 0.015], 0.047, '#f2f2ee'));
      parts.push([sph(1), '#e0b08c', h[0], h[1] + 0.008, h[2] + 0.01, 0, 0, 0, 0.048, 0.032, 0.05]);
      for (let k = 0; k < 4; k++) parts.push([new T.CapsuleGeometry(0.0115, 0.035, 3, 6), '#dcaa86', h[0] + (k - 1.5) * 0.023, h[1] - 0.002, h[2] + 0.052, 0.5]);
      parts.push([new T.CapsuleGeometry(0.013, 0.04, 3, 6), '#dcaa86', h[0] - s * 0.05, h[1] - 0.012, h[2] + 0.012, 1.2, 0, 0]);
    }
    const m = mesh(parts);
    m.castShadow = false;
    m.visible = false;
    bar.add(m);
    return m;
  }

  // זכוכית המראות: בגוף ראשון מקבלת את התמונה האמיתית מאחור (js/game.js), אחרת גוון שמיים
  function mirrorGlass(bar) {
    const u = { map: { value: null, rt: true }, on: { value: 0 }, sky: G.STREET ? G.STREET.U.uHor : { value: new T.Color('#a9c6d8') } };
    for (const s of [1, -1]) {
      const g = new T.CircleGeometry(1, 28), uv = g.attributes.uv;
      // תמונת המצלמה האחורית הפוכה מימין לשמאל; כל מראה מציגה חצי ממנה
      for (let i = 0; i < uv.count; i++) uv.setX(i, (s > 0 ? 1 : 0.5) - 0.5 * uv.getX(i));
      const m = new T.Mesh(g, new T.ShaderMaterial({
        uniforms: u,
        vertexShader: 'varying vec2 vUv; varying vec2 vP; void main(){ vUv = uv; vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform float on; uniform vec3 sky; varying vec2 vUv; varying vec2 vP; void main(){ vec3 c = mix(sky * (0.55 + 0.35 * vP.y), texture2D(map, vUv).rgb * 0.94, on); c *= 1.0 - 0.45 * smoothstep(0.86, 1.0, length(vP)); gl_FragColor = vec4(c, 1.0); }',
      }));
      m.position.set(s * 0.32, 1.4, -0.1755);
      m.rotation.y = Math.PI;
      m.scale.set(0.068, 0.044, 1);
      bar.add(m);
    }
    return u;
  }

  // גוף רציף לאורך z: חתכים [z, גובה המרכז, חצי רוחב, חצי גובה, חדות הפינות, הסטה ב־x]
  function loft(secs, seg, sub) {
    const n = seg || 24, k = sub || 3, pos = [], idx = [], R = [];
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    for (let i = 0; i < secs.length - 1; i++) {
      const q = [secs[Math.max(0, i - 1)], secs[i], secs[i + 1], secs[Math.min(secs.length - 1, i + 2)]];
      for (let j = 0; j < k + (i === secs.length - 2 ? 1 : 0); j++) R.push([0, 1, 2, 3, 4, 5].map((e) => cr(...q.map((o) => o[e] === undefined ? (e === 4 ? 2.4 : 0) : o[e]), j / k)));
    }
    for (const [z, y, hw, hh, e, x] of R)
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t);
        pos.push(x + Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * Math.max(0.001, hw), y + Math.sign(q) * Math.pow(Math.abs(q), 2 / e) * Math.max(0.001, hh), z);
      }
    for (let r = 0; r < R.length - 1; r++)
      for (let i = 0; i < n; i++) {
        const A = r * n + i, B = r * n + ((i + 1) % n), D = A + n, F = B + n;
        idx.push(A, B, D, B, F, D);
      }
    const last = (R.length - 1) * n;
    for (let i = 1; i < n - 1; i++) idx.push(0, i + 1, i, last, last + i, last + i + 1);
    // החתכים יכולים לרדת או לעלות ב־z — הנורמל תמיד החוצה
    if (secs[0][0] > secs[secs.length - 1][0]) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  // לוח עם פינות וקצוות מעוגלים
  function slab(w, h, d, r, b) {
    const x = w / 2 - b, y = h / 2 - b, q = new T.Shape();
    q.moveTo(-x + r, -y); q.lineTo(x - r, -y); q.quadraticCurveTo(x, -y, x, -y + r); q.lineTo(x, y - r); q.quadraticCurveTo(x, y, x - r, y);
    q.lineTo(-x + r, y); q.quadraticCurveTo(-x, y, -x, y - r); q.lineTo(-x, -y + r); q.quadraticCurveTo(-x, -y, -x + r, -y);
    const g = new T.ExtrudeGeometry(q, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -(d / 2 - b));
    return g;
  }
  const tube = (pts, r, n, closed) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q)), !!closed), n || 32, r, 7, !!closed);
  // מגן הרגליים: לוח מעוקל, צר למטה ומעוגל למעלה
  const shieldAt = (u, v) => {
    const hw = (0.17 + 0.095 * Math.sin(Math.min(1, v * 1.25) * Math.PI / 2)) * (v > 0.86 ? 1 - 0.55 * Math.pow((v - 0.86) / 0.14, 2.2) : 1);
    return [u * hw, 0.33 + v * 0.75, 0.475 - 0.115 * v - 0.125 * u * u * (0.6 + 0.4 * v)];
  };
  function shield(off) {
    const pos = [], idx = [], A = 16, B = 18;
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) { const q = shieldAt((i / A) * 2 - 1, j / B); pos.push(q[0], q[1], q[2] - off); }
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, c = a + A + 1; if (off) idx.push(a, c, a + 1, a + 1, c, c + 1); else idx.push(a, a + 1, c, a + 1, c + 1, c); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  G.makeScooter = function (color) {
    const g = new T.Group(), body = new T.Group(), bar = new T.Group();
    const c = '#' + new T.Color(color).getHexString(), c2 = G.shade(c, -0.25), GR = '#3a3d41';
    g.add(body);
    bar.position.z = 0.55;
    body.add(bar);
    const rim = [];
    for (let i = 0; i <= 10; i++) rim.push(shieldAt(-1, i / 10));
    for (let i = 1; i < 8; i++) rim.push(shieldAt(-1 + i / 4, 1));
    for (let i = 10; i >= 0; i--) rim.push(shieldAt(1, i / 10));
    const parts = [
      // מגן רגליים עם מסגרת כרום, תא כפפות, צופר ותג
      [shield(0), c], [shield(0.014), c2], [tube(rim, 0.011, 72), CH],
      [slab(0.27, 0.2, 0.1, 0.03, 0.012), GR, 0, 0.84, 0.31, -0.12], [box(0.07, 0.014, 0.012), CH, 0, 0.9, 0.253],
      [loft([[0.5, 0.42, 0.03, 0.05], [0.49, 0.6, 0.055, 0.1], [0.45, 0.86, 0.06, 0.12]], 14), c], [tube([[0, 0.45, 0.485], [0, 0.7, 0.462], [0, 0.98, 0.405]], 0.05, 16), c],
      [cyl(0.042, 0.02, 18), CH, 0, 0.72, 0.51, Math.PI / 2 - 0.15], [cyl(0.03, 0.024, 14), DK, 0, 0.72, 0.511, Math.PI / 2 - 0.15],
      // רצפה: משטח מעוגל עם פסי גומי ופס כרום בצד
      [slab(0.4, 0.56, 0.075, 0.05, 0.014), c, 0, 0.337, 0.12, Math.PI / 2], [slab(0.35, 0.5, 0.022, 0.04, 0.006), DK, 0, 0.379, 0.12, Math.PI / 2],
      // גוף אחורי רציף
      [loft([[-0.06, 0.52, 0.1, 0.15, 3], [-0.1, 0.565, 0.155, 0.22, 3], [-0.22, 0.59, 0.18, 0.235], [-0.4, 0.61, 0.185, 0.22], [-0.6, 0.635, 0.168, 0.18], [-0.76, 0.66, 0.13, 0.135], [-0.86, 0.675, 0.085, 0.085], [-0.89, 0.68, 0.03, 0.03]], 28, 4), c],
      // מושב דו־מפלסי עם פס בהיר
      [loft([[0.06, 0.82, 0.045, 0.02], [0.03, 0.832, 0.085, 0.042], [-0.08, 0.845, 0.135, 0.054], [-0.2, 0.846, 0.158, 0.056], [-0.32, 0.858, 0.16, 0.064], [-0.42, 0.872, 0.155, 0.066], [-0.5, 0.872, 0.13, 0.054], [-0.53, 0.868, 0.07, 0.03]], 26, 4), DK],
      [loft([[0.055, 0.803, 0.05, 0.012], [-0.08, 0.806, 0.14, 0.022], [-0.32, 0.808, 0.166, 0.024], [-0.48, 0.814, 0.145, 0.022], [-0.525, 0.818, 0.07, 0.012]], 22, 3), '#9a9ea3'],
      // מנוע, מתלה ואגזוז עם מגן חום
      [slab(0.17, 0.2, 0.42, 0.04, 0.02), GR, -0.07, 0.3, -0.4], [cyl(0.085, 0.03, 18), '#7d8287', -0.165, 0.29, -0.5, 0, 0, Math.PI / 2], [cyl(0.05, 0.034, 14), DK, -0.166, 0.29, -0.5, 0, 0, Math.PI / 2],
      [loft([[-0.34, 0.27, 0.025, 0.025, 2, 0.17], [-0.4, 0.275, 0.05, 0.05, 2, 0.185], [-0.72, 0.31, 0.06, 0.062, 2, 0.19], [-0.8, 0.32, 0.045, 0.046, 2, 0.19]], 18), '#b4b9be'], [cyl(0.026, 0.03, 12), RB, 0.19, 0.322, -0.806, Math.PI / 2], [slab(0.012, 0.07, 0.24, 0.004, 0.003), DK, 0.252, 0.305, -0.58, -0.1],
      rod([0.06, 0.34, -0.1], [0.17, 0.27, -0.35], 0.018, '#8d9297'),
      rod([-0.17, 0.27, -0.56], [-0.15, 0.62, -0.5], 0.014, CH), rod([-0.02, 0.31, 0.0], [0.12, 0.13, -0.09], 0.01, GR),
      // כנף אחורית, איתותים, לוחית ותומך
      [new T.TorusGeometry(0.27, 0.03, 6, 16, 1.7), DK, 0, 0.25, -0.55, 0, Math.PI / 2, 0, 1, 1, 1.9], rod([0, 0.6, -0.84], [0, 0.42, -0.885], 0.02, DK),
      [slab(0.25, 0.14, 0.014, 0.012, 0.003), DK, 0, 0.45, -0.89, 0.15], [box(0.23, 0.12, 0.006), '#f6c915', 0, 0.45, -0.899, 0.15], [box(0.028, 0.12, 0.007), '#1b4fb0', -0.101, 0.45, -0.8995, 0.15],
      [loft([[-0.835, 0.68, 0.075, 0.05], [-0.89, 0.685, 0.082, 0.054], [-0.9, 0.685, 0.07, 0.044]], 20), CH],
      // סבל על ארבע רגליים, וארגז
      [slab(0.32, 0.34, 0.018, 0.04, 0.005), GR, 0, 0.892, -0.71, Math.PI / 2],
      [slab(0.45, 0.36, 0.41, 0.045, 0.02), c2, 0, 1.082, -0.715], [slab(0.475, 0.075, 0.435, 0.03, 0.018), DK, 0, 1.285, -0.715], [slab(0.456, 0.022, 0.416, 0.008, 0.003), '#f1f1ee', 0, 0.965, -0.715],
      [box(0.07, 0.05, 0.016), CH, 0, 1.235, -0.937], [box(0.03, 0.05, 0.02), CH, 0.14, 1.235, -0.5], [box(0.03, 0.05, 0.02), CH, -0.14, 1.235, -0.5],
    ];
    for (const s of [1, -1]) {
      parts.push(
        // כנף צד תפוחה, פס כרום ופתחי אוורור
        [loft([[-0.2, 0.52, 0.02, 0.04, 2.2, s * 0.15], [-0.26, 0.535, 0.055, 0.115, 2.2, s * 0.155], [-0.42, 0.55, 0.085, 0.16, 2.2, s * 0.152], [-0.6, 0.57, 0.082, 0.142, 2.2, s * 0.14], [-0.74, 0.6, 0.052, 0.09, 2.2, s * 0.12], [-0.8, 0.615, 0.014, 0.03, 2.2, s * 0.1]], 22, 4), c2],
        [tube([[s * 0.197, 0.565, -0.245], [s * 0.236, 0.585, -0.38], [s * 0.232, 0.605, -0.55], [s * 0.176, 0.63, -0.735]], 0.0065, 20), CH],
        [box(0.012, 0.018, 0.36), CH, s * 0.2, 0.337, 0.12],
        [sph(0.036), '#ff9a1f', s * 0.15, 0.7, -0.815, 0, 0, 0, 1, 0.8, 0.8], [sph(0.03), '#ffa52e', s * 0.17, 0.9, 0.312, 0, 0, 0, 1.3, 0.8, 0.6],
        rod([s * 0.11, 0.77, -0.6], [s * 0.13, 0.885, -0.6], 0.009, CH), rod([s * 0.09, 0.76, -0.76], [s * 0.13, 0.885, -0.82], 0.009, CH),
        rod([s * 0.14, 0.3, -0.12], [s * 0.21, 0.31, -0.12], 0.013, RB));
      for (let k = 0; k < 3; k++) parts.push([box(0.012, 0.012, 0.09), DK, s * (0.226 - k * 0.004), 0.5 - k * 0.028, -0.5]);
    }
    for (let k = -3; k <= 3; k++) parts.push([box(0.016, 0.008, 0.42), '#4b4e52', k * 0.045, 0.392, 0.12]);
    body.add(mesh(parts));
    // פנס אחורי: מתחזק בבלימה (js/game.js)
    const tailMat = new T.MeshBasicMaterial({ color: 0x7d1411 });
    const tail = new T.Mesh(new T.SphereGeometry(1, 16, 10), tailMat);
    tail.position.set(0, 0.685, -0.893);
    tail.scale.set(0.066, 0.04, 0.018);
    body.add(tail);
    const label = new T.Mesh(new T.PlaneGeometry(0.38, 0.15), new T.MeshLambertMaterial({ map: G.textTex('שליחויות', { w: 256, h: 96, size: 54, bg: c2, fg: '#ffffff', border: c2 }) }));
    label.position.set(0, 1.1, -0.9225);
    label.rotation.y = Math.PI;
    body.add(label);
    bar.add(mesh([
      // מזלג וכנף קדמית
      rod([-0.075, 0.24, 0], [-0.065, 0.68, -0.09], 0.022, CH), rod([0.075, 0.24, 0], [0.065, 0.68, -0.09], 0.022, CH), [box(0.17, 0.05, 0.07), '#3a3d41', 0, 0.67, -0.09],
      [new T.TorusGeometry(0.262, 0.05, 8, 16, 2.0), c, 0, 0.24, 0, 0, Math.PI / 2, 0, 1, 1, 1.35], rod([0, 0.6, -0.08], [0, 1.12, -0.17], 0.035, '#3a3d41'),
      // ראש, פנס ולוח שעונים
      [loft([[0.012, 1.12, 0.08, 0.08, 2], [-0.03, 1.12, 0.1, 0.09, 2.1], [-0.12, 1.12, 0.15, 0.076, 2.4], [-0.2, 1.135, 0.16, 0.05, 2.6], [-0.245, 1.145, 0.1, 0.03, 2.4]], 24, 4), c], [new T.TorusGeometry(0.077, 0.01, 8, 26), CH, 0, 1.12, 0.014], [sph(0.07), '#fff6d8', 0, 1.12, 0.008, 0, 0, 0, 1, 1, 0.35], [box(0.05, 0.02, 0.09), RB, 0, 0.3, -0.27, 0.5], [cyl(0.075, 0.006, 20), '#aeb4b9', 0.062, 0.24, 0, 0, 0, Math.PI / 2],
      [cyl(0.075, 0.03, 20), DK, 0, 1.222, -0.16, -0.62], [cyl(0.062, 0.004, 20), '#e9f2f4', 0, 1.236, -0.17, -0.62], [box(0.006, 0.004, 0.05), '#d02a1e', 0.012, 1.245, -0.166, -0.62, 0.6],
      // כידון, ידיות, ברקסים
      rod([-0.31, 1.17, -0.2], [0.31, 1.17, -0.2], 0.014, CH), rod([-0.36, 1.17, -0.215], [-0.22, 1.17, -0.2], 0.022, RB), rod([0.36, 1.17, -0.215], [0.22, 1.17, -0.2], 0.022, RB),
      rod([-0.34, 1.155, -0.135], [-0.2, 1.165, -0.17], 0.007, CH), rod([0.34, 1.155, -0.135], [0.2, 1.165, -0.17], 0.007, CH),
      // מראות
      rod([-0.2, 1.17, -0.19], [-0.3, 1.36, -0.16], 0.007, DK), rod([0.2, 1.17, -0.19], [0.3, 1.36, -0.16], 0.007, DK),
      [sph(1), DK, -0.32, 1.4, -0.15, 0, 0, 0, 0.075, 0.05, 0.022], [sph(1), DK, 0.32, 1.4, -0.15, 0, 0, 0, 0.075, 0.05, 0.022],
    ]));
    const wheels = [];
    const wg = [[new T.TorusGeometry(0.187, 0.053, 10, 24), RB, 0, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1.1], [new T.TorusGeometry(0.142, 0.014, 6, 20), CH, 0, 0, 0, 0, Math.PI / 2], [cyl(0.045, 0.13, 12), '#3a3d41', 0, 0, 0, 0, 0, Math.PI / 2], [cyl(0.085, 0.012, 16), '#9aa0a5', 0.05, 0, 0, 0, 0, Math.PI / 2], [new T.TorusGeometry(0.172, 0.009, 6, 28), '#e6e3da', 0.055, 0, 0, 0, Math.PI / 2, 0, 1, 1, 0.6], [new T.TorusGeometry(0.172, 0.009, 6, 28), '#e6e3da', -0.055, 0, 0, 0, Math.PI / 2, 0, 1, 1, 0.6]];
    for (let k = 0; k < 5; k++) wg.push([box(0.03, 0.13, 0.028), CH, 0, Math.cos((k / 5) * 6.283) * 0.085, Math.sin((k / 5) * 6.283) * 0.085, (k / 5) * 6.283]);
    for (const [z, to] of [[0, bar], [-0.55, body]]) {
      const w = mesh(wg);
      w.position.set(0, 0.24, z);
      to.add(w);
      wheels.push(w);
    }
    const mirrors = mirrorGlass(bar);
    return { group: g, body, wheels, bar, mirrors, tailMat, ride: { eye: [1.6, -0.11], hip: [0, 0.975, -0.18], grip: [0.29, 1.17, -0.208], bend: 0.26, knee: 0.3, floor: [0.125, 0.402, 0.12] }, arms: arms(bar, 0.29, 1.17, -0.208) };
  };

  G.makeBike = function (color) {
    const g = new T.Group(), body = new T.Group(), bar = new T.Group();
    const c = '#' + new T.Color(color).getHexString();
    g.add(body);
    bar.position.z = 0.52;
    body.add(bar);
    const BB = [0, 0.32, -0.05], ST = [0, 0.78, -0.2], HT = [0, 0.84, 0.36], HB = [0, 0.7, 0.4];
    body.add(mesh([
      rod(BB, ST, 0.02, c), rod(ST, HT, 0.019, c), rod(BB, HB, 0.024, c), rod(HB, HT, 0.026, c), rod([0, 0.74, -0.19], [0.05, 0.34, -0.52], 0.011, c), rod([0, 0.74, -0.19], [-0.05, 0.34, -0.52], 0.011, c),
      rod(BB, [0.05, 0.34, -0.52], 0.012, c), rod(BB, [-0.05, 0.34, -0.52], 0.012, c), rod(ST, [0, 0.89, -0.235], 0.014, CH),
      [new T.CapsuleGeometry(0.055, 0.15, 4, 10), DK, 0, 0.91, -0.21, Math.PI / 2, 0, 0, 1.15, 1, 0.5], [sph(1), DK, 0, 0.91, -0.31, 0, 0, 0, 0.09, 0.035, 0.07],
      rod([0.07, 0.405, -0.05], [0.07, 0.375, -0.52], 0.006, '#2a2a2a'), rod([0.07, 0.235, -0.05], [0.07, 0.305, -0.52], 0.006, '#2a2a2a'),
      [new T.TorusGeometry(0.375, 0.02, 5, 16, 1.9), c, 0, 0.34, -0.52, 0, Math.PI / 2, 0, 1, 1, 1.8], [sph(0.028), '#ff2d1f', 0, 0.62, -0.79],
    ]));
    const front = [
      rod([0.045, 0.34, 0], [0.035, 0.7, -0.11], 0.012, CH), rod([-0.045, 0.34, 0], [-0.035, 0.7, -0.11], 0.012, CH), [box(0.09, 0.03, 0.04), CH, 0, 0.7, -0.115], rod([0, 0.7, -0.12], [0, 0.98, -0.175], 0.014, CH),
      rod([0, 0.98, -0.175], [0.16, 1.03, -0.16], 0.012, CH), rod([0, 0.98, -0.175], [-0.16, 1.03, -0.16], 0.012, CH), rod([0.16, 1.03, -0.16], [0.29, 1.02, -0.26], 0.012, CH), rod([-0.16, 1.03, -0.16], [-0.29, 1.02, -0.26], 0.012, CH),
      rod([0.24, 1.024, -0.222], [0.32, 1.018, -0.283], 0.019, RB), rod([-0.24, 1.024, -0.222], [-0.32, 1.018, -0.283], 0.019, RB), [sph(0.022), '#d8b13a', 0.12, 1.05, -0.16],
      [sph(0.035), '#fff6d8', 0, 0.9, -0.07],
    ];
    // סל קדמי
    for (let k = 0; k < 4; k++) front.push([box(0.32, 0.008, 0.008), '#7d6a4a', 0, 0.8 + k * 0.055, 0.14], [box(0.32, 0.008, 0.008), '#7d6a4a', 0, 0.8 + k * 0.055, -0.06], [box(0.008, 0.008, 0.2), '#7d6a4a', 0.16, 0.8 + k * 0.055, 0.04], [box(0.008, 0.008, 0.2), '#7d6a4a', -0.16, 0.8 + k * 0.055, 0.04]);
    for (let k = 0; k < 6; k++) front.push([box(0.01, 0.17, 0.01), '#8d7853', -0.16 + k * 0.064, 0.885, 0.14], [box(0.01, 0.17, 0.01), '#8d7853', -0.16 + k * 0.064, 0.885, -0.06]);
    front.push([box(0.31, 0.01, 0.2), '#7d6a4a', 0, 0.8, 0.04]);
    bar.add(mesh(front));
    // ארכובות ודוושות: מסתובבות עם הרכיבה, והדוושות נשארות אופקיות (js/game.js, poseRider)
    const crank = new T.Group(), pedals = [];
    crank.position.set(BB[0], BB[1], BB[2]);
    crank.add(mesh([
      [new T.TorusGeometry(0.085, 0.008, 5, 24), '#6a6e72', 0.07, 0, 0, 0, Math.PI / 2], [box(0.004, 0.15, 0.016), '#6a6e72', 0.07, 0, 0, 0.6], [box(0.004, 0.15, 0.016), '#6a6e72', 0.07, 0, 0, 1.65], [box(0.004, 0.15, 0.016), '#6a6e72', 0.07, 0, 0, 2.7],
      [cyl(0.018, 0.17, 10), CH, 0, 0, 0, 0, 0, Math.PI / 2], [box(0.012, 0.165, 0.02), CH, 0.085, -0.075, 0], [box(0.012, 0.165, 0.02), CH, -0.085, 0.075, 0],
    ]));
    for (const s of [1, -1]) {
      const pd = mesh([[box(0.085, 0.018, 0.075), DK, s * 0.135, 0, 0], [box(0.02, 0.02, 0.02), CH, s * 0.095, 0, 0], [box(0.075, 0.006, 0.006), '#c9ced3', s * 0.135, 0.009, 0.026], [box(0.075, 0.006, 0.006), '#c9ced3', s * 0.135, 0.009, -0.026]]);
      pd.position.y = -s * 0.155;
      crank.add(pd);
      pedals.push(pd);
    }
    body.add(crank);
    const wg = [[new T.TorusGeometry(0.31, 0.02, 7, 30), RB, 0, 0, 0, 0, Math.PI / 2], [new T.TorusGeometry(0.29, 0.009, 5, 30), CH, 0, 0, 0, 0, Math.PI / 2], [cyl(0.02, 0.09, 8), CH, 0, 0, 0, 0, 0, Math.PI / 2]];
    for (let k = 0; k < 9; k++) wg.push([box(0.0035, 0.58, 0.0035), CH, 0, 0, 0, (k / 9) * Math.PI]);
    const wheels = [];
    for (const [z, to] of [[0, bar], [-0.52, body]]) {
      const w = mesh(wg);
      w.position.set(0, 0.34, z);
      to.add(w);
      wheels.push(w);
    }
    // ride: נתונים לישיבת הרוכב — מפרק הירך, הידיות (יחסית לכידון), כמה הגו נוטה
    return { group: g, body, wheels, bar, crank, pedals, ride: { eye: [1.62, 0.02], hip: [0, 1.0, -0.235], grip: [0.283, 1.02, -0.255], bend: 0.34, knee: 0.10 }, arms: arms(bar, 0.28, 1.022, -0.253) };
  };
})();
