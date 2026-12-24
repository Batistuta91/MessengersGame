// קטנוע שליחויות ואופניים מפורטים (מחליפים את דגמי הקופסאות ב־js/entities.js). הכול בקוד:
// כל חלק מאוחד לרשת אחת — גוף, כידון וגלגלים — כך שאין יותר קריאות ציור מקודם.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), C = new T.Color(), UP = new T.Vector3(0, 1, 0);
  // חלק: [גאומטריה, צבע, x, y, z, rx, ry, rz, sx, sy, sz]
  function fuse(parts) {
    const pos = [], nor = [], col = [];
    for (const [g, c, x, y, z, rx, ry, rz, sx, sy, sz] of parts) {
      const k = g.index ? g.toNonIndexed() : g.clone();
      if (rx && rx.isQuaternion) Q.copy(rx);
      else Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0));
      const qs = rx && rx.isQuaternion;
      k.applyMatrix4(M.compose(P.set(x || 0, y || 0, z || 0), Q, S.set((!qs && sx) || 1, (!qs && sy) || 1, (!qs && sz) || 1)));
      C.set(c);
      const p = k.attributes.position, n = k.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        nor.push(n.getX(i), n.getY(i), n.getZ(i));
        col.push(C.r, C.g, C.b);
      }
      k.dispose();
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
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
  G.RIDE_KIT = { fuse, rod, mesh, box, cyl, sph, shiny };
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

  G.makeScooter = function (color) {
    const g = new T.Group(), body = new T.Group(), bar = new T.Group();
    const c = '#' + new T.Color(color).getHexString(), c2 = G.shade(c, -0.25);
    g.add(body);
    bar.position.z = 0.55;
    body.add(bar);
    body.add(mesh([
      // מגן קדמי מעוגל ועמוד ההיגוי
      [new T.CylinderGeometry(0.27, 0.21, 0.66, 18, 1, true, -1.15, 2.3), c, 0, 0.71, 0.2, -0.16, 0, 0, 1, 1, 0.95],
      [new T.TorusGeometry(0.27, 0.014, 6, 18, 2.3), CH, 0, 1.035, 0.148, Math.PI / 2 - 0.16, 0, 0.42],
      [new T.CapsuleGeometry(0.06, 0.52, 4, 10), c, 0, 0.74, 0.44, -0.2],
      // רצפה
      [box(0.38, 0.09, 0.5), c, 0, 0.32, 0.1], [box(0.33, 0.02, 0.46), DK, 0, 0.375, 0.1],
      [box(0.03, 0.025, 0.44), '#55585c', -0.1, 0.39, 0.1], [box(0.03, 0.025, 0.44), '#55585c', 0, 0.39, 0.1], [box(0.03, 0.025, 0.44), '#55585c', 0.1, 0.39, 0.1],
      // גוף אחורי
      [sph(1), c, 0, 0.6, -0.36, 0.1, 0, 0, 0.215, 0.24, 0.47], [sph(1), c2, 0.13, 0.52, -0.42, 0, 0, 0, 0.13, 0.17, 0.32], [sph(1), c2, -0.13, 0.52, -0.42, 0, 0, 0, 0.13, 0.17, 0.32],
      [box(0.3, 0.34, 0.08), c, 0, 0.55, -0.13, 0.1],
      // מושב
      [new T.CapsuleGeometry(0.15, 0.42, 6, 14), DK, 0, 0.835, -0.24, Math.PI / 2 - 0.04, 0, 0, 1, 1, 0.45], [new T.CapsuleGeometry(0.152, 0.42, 4, 14), '#8b8f94', 0, 0.815, -0.24, Math.PI / 2 - 0.04, 0, 0, 1, 1, 0.3],
      // מנוע, אגזוז ובולם
      [box(0.2, 0.17, 0.4), '#3a3d41', -0.05, 0.3, -0.42], [cyl(0.055, 0.44, 12, 0.045), CH, 0.19, 0.3, -0.56, Math.PI / 2 - 0.12], [cyl(0.03, 0.05, 10), RB, 0.19, 0.327, -0.785, Math.PI / 2 - 0.12],
      rod([-0.16, 0.26, -0.56], [-0.13, 0.6, -0.5], 0.03, '#d23b2e'),
      // כנף אחורית, פנס אחורי, איתותים ולוחית
      [new T.TorusGeometry(0.27, 0.035, 6, 14, 1.9), DK, 0, 0.25, -0.55, 0, Math.PI / 2, 0, 1, 1, 1.9],
      [sph(0.07), '#ff2d1f', 0, 0.66, -0.8, 0, 0, 0, 1.3, 0.8, 0.6], [sph(0.035), '#ff9a1f', -0.16, 0.62, -0.75], [sph(0.035), '#ff9a1f', 0.16, 0.62, -0.75],
      [box(0.23, 0.13, 0.012), '#f6c915', 0, 0.45, -0.85, 0.15], [box(0.03, 0.13, 0.014), '#1b4fb0', -0.105, 0.45, -0.851, 0.15],
      // סבל וארגז שליחויות
      [box(0.3, 0.03, 0.36), CH, 0, 0.9, -0.66], [box(0.44, 0.4, 0.4), c2, 0, 1.12, -0.7], [box(0.47, 0.07, 0.43), DK, 0, 1.345, -0.7], [box(0.455, 0.025, 0.415), '#f1f1ee', 0, 1.02, -0.7],
    ]));
    const label = new T.Mesh(new T.PlaneGeometry(0.4, 0.17), new T.MeshLambertMaterial({ map: G.textTex('שליחויות', { w: 128, h: 48, size: 26, bg: c2, fg: '#ffffff', border: c2 }) }));
    label.position.set(0, 1.18, -0.903);
    label.rotation.y = Math.PI;
    body.add(label);
    bar.add(mesh([
      // מזלג וכנף קדמית
      rod([-0.075, 0.24, 0], [-0.065, 0.68, -0.09], 0.022, CH), rod([0.075, 0.24, 0], [0.065, 0.68, -0.09], 0.022, CH), [box(0.17, 0.05, 0.07), '#3a3d41', 0, 0.67, -0.09],
      [new T.TorusGeometry(0.262, 0.05, 8, 16, 2.0), c, 0, 0.24, 0, 0, Math.PI / 2, 0, 1, 1, 1.35], rod([0, 0.6, -0.08], [0, 1.12, -0.17], 0.035, '#3a3d41'),
      // ראש, פנס ולוח שעונים
      [sph(1), c, 0, 1.12, -0.12, -0.2, 0, 0, 0.165, 0.1, 0.13], [cyl(0.075, 0.05, 20), CH, 0, 1.12, -0.005, Math.PI / 2], [sph(0.068), '#fff6d8', 0, 1.12, 0.012, 0, 0, 0, 1, 1, 0.45],
      [cyl(0.075, 0.03, 20), DK, 0, 1.205, -0.16, -0.62], [cyl(0.062, 0.004, 20), '#e9f2f4', 0, 1.219, -0.17, -0.62], [box(0.006, 0.004, 0.05), '#d02a1e', 0.012, 1.228, -0.166, -0.62, 0.6],
      // כידון, ידיות, ברקסים
      rod([-0.31, 1.17, -0.2], [0.31, 1.17, -0.2], 0.014, CH), rod([-0.36, 1.17, -0.215], [-0.22, 1.17, -0.2], 0.022, RB), rod([0.36, 1.17, -0.215], [0.22, 1.17, -0.2], 0.022, RB),
      rod([-0.34, 1.155, -0.135], [-0.2, 1.165, -0.17], 0.007, CH), rod([0.34, 1.155, -0.135], [0.2, 1.165, -0.17], 0.007, CH),
      // מראות
      rod([-0.2, 1.17, -0.19], [-0.3, 1.36, -0.16], 0.007, DK), rod([0.2, 1.17, -0.19], [0.3, 1.36, -0.16], 0.007, DK),
      [sph(1), DK, -0.32, 1.4, -0.15, 0, 0, 0, 0.075, 0.05, 0.022], [sph(1), DK, 0.32, 1.4, -0.15, 0, 0, 0, 0.075, 0.05, 0.022],
    ]));
    const wheels = [];
    const wg = [[new T.TorusGeometry(0.187, 0.053, 10, 24), RB, 0, 0, 0, 0, Math.PI / 2, 0, 1, 1, 1.1], [new T.TorusGeometry(0.142, 0.014, 6, 20), CH, 0, 0, 0, 0, Math.PI / 2], [cyl(0.045, 0.13, 12), '#3a3d41', 0, 0, 0, 0, 0, Math.PI / 2], [cyl(0.085, 0.012, 16), '#9aa0a5', 0.05, 0, 0, 0, 0, Math.PI / 2]];
    for (let k = 0; k < 5; k++) wg.push([box(0.03, 0.13, 0.028), CH, 0, Math.cos((k / 5) * 6.283) * 0.085, Math.sin((k / 5) * 6.283) * 0.085, (k / 5) * 6.283]);
    for (const [z, to] of [[0, bar], [-0.55, body]]) {
      const w = mesh(wg);
      w.position.set(0, 0.24, z);
      to.add(w);
      wheels.push(w);
    }
    const mirrors = mirrorGlass(bar);
    return { group: g, body, wheels, bar, mirrors, ride: { eye: [1.6, -0.11], hip: [0, 0.975, -0.18], grip: [0.29, 1.17, -0.208], bend: 0.26, knee: 0.3, floor: [0.125, 0.402, 0.12] }, arms: arms(bar, 0.29, 1.17, -0.208) };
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
