// טנק המבצעים — קרוואן ״ניידות חב״ד״ מפורט: גוף מעוגל עם בתי גלגלים, זכוכית וצבע מחזירי אור, גריל, פנסים, מראות וציוד גג.
// כל החלקים הקטנים מאוחדים לרשת אחת (js/rides.js, KIT), כך שהפירוט כמעט לא עולה בציור.
(function () {
  'use strict';
  const G = window.G, T = THREE, K = G.RIDE_KIT;
  const { rod, mesh, box, cyl, sph } = K;
  const W = 2.3, Y0 = 0.5, Y1 = 2.9, ZB = -3.0, ZF = 2.95, L = ZF - ZB, AX = [1.95, -1.75], AR = 0.57, H = W / 2;
  const FONT = '"Rubik", "Arial Hebrew", Arial, sans-serif';
  const CH = '#cfd4d8', DK = '#1c1e21', GR = '#5a5f64', WH = '#f4f2ea';

  function wrap(c, w, h) {
    const g = c.createLinearGradient(0, h, 0, 0);
    for (const [k, v] of [[0, '#b8121a'], [0.2, '#e2231a'], [0.36, '#f47b20'], [0.52, '#ffd200'], [0.68, '#fff3b0'], [0.8, '#fbfaf5'], [1, '#fbfaf5']]) g.addColorStop(k, v);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
  function wave(c, w, h, y, amp, col, ph) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) c.lineTo(x, y + Math.sin((x / w) * Math.PI * 3 + ph) * amp);
    c.lineTo(w, h);
    c.fill();
  }
  function txt(c, t, x, y, size, fill, stroke) {
    c.font = '900 ' + size + 'px ' + FONT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    if (stroke) {
      c.lineWidth = size / 6;
      c.lineJoin = 'round';
      c.strokeStyle = stroke;
      c.strokeText(t, x, y);
    }
    c.fillStyle = fill;
    c.fillText(t, x, y);
  }
  // u=0 בחזית בצד ימין, ובאחור בצד שמאל — כדי שהכתב יהיה קריא משני הצדדים
  const sideTex = (left) => G.canvasTex(1024, 400, (c, w, h) => {
    if (left) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    wrap(c, w, h);
    wave(c, w, h, h * 0.8, 14, '#b5121b', 0.5);
    wave(c, w, h, h * 0.9, 8, '#8e0d14', 2);
    for (const [col, x, y] of [['#5b3a8c', 0.84, 0.42], ['#2b6cb0', 0.9, 0.5], ['#e85d75', 0.82, 0.6], ['#3a7d44', 0.95, 0.4], ['#f7a823', 0.89, 0.34]]) {
      const g = c.createRadialGradient(w * x - 8, h * y - 9, 2, w * x, h * y, h * 0.075);
      g.addColorStop(0, G.shade(col, 0.45));
      g.addColorStop(1, col);
      c.fillStyle = g;
      c.beginPath();
      c.arc(w * x, h * y, h * 0.07, 0, Math.PI * 2);
      c.fill();
    }
    // תפרי דלת ופחים
    c.strokeStyle = 'rgba(60,30,10,.5)';
    c.lineWidth = 2.5;
    c.strokeRect(w * 0.1, h * 0.1, w * 0.135, h * 0.77);
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(60,30,10,.22)';
    for (const x of [0.29, 0.79]) {
      c.beginPath();
      c.moveTo(w * x, h * 0.03);
      c.lineTo(w * x, h * 0.97);
      c.stroke();
    }
    // לכלוך דרך עדין למטה
    const d = c.createLinearGradient(0, h, 0, h * 0.72);
    d.addColorStop(0, 'rgba(70,58,44,.34)');
    d.addColorStop(1, 'rgba(70,58,44,0)');
    c.fillStyle = d;
    c.fillRect(0, h * 0.72, w, h * 0.28);
    if (left) c.setTransform(c.canvas.width / w, 0, 0, c.canvas.height / h, 0, 0);
    txt(c, 'ניידות חב״ד', w * 0.52, h * 0.47, 100, '#c4161c', '#fff8d0');
    txt(c, 'להפצת יהדות', w * 0.52, h * 0.7, 76, '#c4161c', '#fff8d0');
    txt(c, 'יחי אדוננו מורנו ורבנו מלך המשיח לעולם ועד', w * 0.5, h * 0.08, 22, '#1b3a8a');
  }, false, true);
  const frontTex = () => G.canvasTex(512, 256, (c, w, h) => {
    wrap(c, w, h);
    wave(c, w, h, h * 0.86, 6, '#b5121b', 1);
    c.fillStyle = '#fffaf0';
    c.strokeStyle = '#d4a017';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(w * 0.05, h * 0.09);
    c.quadraticCurveTo(w * 0.5, h * 0.02, w * 0.95, h * 0.09);
    c.lineTo(w * 0.95, h * 0.31);
    c.quadraticCurveTo(w * 0.5, h * 0.24, w * 0.05, h * 0.31);
    c.closePath();
    c.fill();
    c.stroke();
    txt(c, 'ברוך הבא מלך המשיח', w * 0.5, h * 0.17, 40, '#c4161c');
  }, false, true);
  const rearTex = () => G.canvasTex(256, 256, (c, w, h) => {
    wrap(c, w, h);
    wave(c, w, h, h * 0.82, 6, '#b5121b', 2);
    c.fillStyle = '#1b3a8a';
    c.fillRect(w * 0.14, h * 0.36, w * 0.72, h * 0.14);
    txt(c, 'בית חב״ד', w * 0.5, h * 0.432, 30, '#ffd23f');
    c.strokeStyle = 'rgba(60,30,10,.5)';
    c.lineWidth = 1.5;
    c.strokeRect(w * 0.1, h * 0.05, w * 0.8, h * 0.72);
  }, false, true);
  const plateTex = () => G.canvasTex(256, 56, (c, w, h) => {
    c.fillStyle = '#f6c915';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1b4fb0';
    c.fillRect(0, 0, 24, h);
    c.strokeStyle = '#222';
    c.lineWidth = 4;
    c.strokeRect(2, 2, w - 4, h - 4);
    c.fillStyle = '#161616';
    c.font = 'bold 42px Arial';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('770-73', w * 0.54, h * 0.54);
  }, false, true);

  const rr = (x0, y0, x1, y1, r) => {
    const s = new T.Shape();
    s.moveTo(x0 + r, y0);
    s.lineTo(x1 - r, y0);
    s.quadraticCurveTo(x1, y0, x1, y0 + r);
    s.lineTo(x1, y1 - r);
    s.quadraticCurveTo(x1, y1, x1 - r, y1);
    s.lineTo(x0 + r, y1);
    s.quadraticCurveTo(x0, y1, x0, y1 - r);
    s.lineTo(x0, y0 + r);
    s.quadraticCurveTo(x0, y0, x0 + r, y0);
    return s;
  };
  // פרופיל הצד: חזית משופעת, פינות מעוגלות ובתי גלגלים; d = כמה להיכנס פנימה
  function profile(d) {
    const s = new T.Shape(), b = Y0 + d;
    s.moveTo(ZB + d, b);
    for (const z of [AX[1], AX[0]]) {
      const dy = b - 0.47, x = Math.sqrt(AR * AR - dy * dy);
      s.lineTo(z - x, b);
      s.absarc(z, 0.47, AR, Math.PI - Math.asin(dy / AR), Math.asin(dy / AR), true);
    }
    s.lineTo(ZF - d - 0.08, b);
    s.quadraticCurveTo(ZF - d, b, ZF - d, b + 0.08);
    s.lineTo(ZF - d, 1.24);
    s.quadraticCurveTo(ZF - d, 1.46, ZF - d - 0.1, 1.64);
    s.lineTo(ZF - d - 0.6, 2.64);
    s.quadraticCurveTo(ZF - d - 0.73, Y1 - d, ZF - d - 1.0, Y1 - d);
    s.lineTo(ZB + d + 0.14, Y1 - d);
    s.quadraticCurveTo(ZB + d, Y1 - d, ZB + d, Y1 - d - 0.14);
    s.closePath();
    return s;
  }
  let glassM = null, wheelG = null;
  const paint = (m, k) => (G.STREET && G.STREET.paint ? G.STREET.paint(m, 'ridePaint', k) : m);
  // לוח צד: הצורה במישור (z,y) נשענת על דופן ימין (sd=1) או שמאל
  function sidePlate(shape, sd, off, mat, uv) {
    const g = new T.ShapeGeometry(shape, 14), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const z = p.getX(i), y = p.getY(i);
      if (uv) u.setXY(i, sd > 0 ? (ZF - z) / L : (z - ZB) / L, (y - Y0) / (Y1 - Y0));
      p.setXYZ(i, sd * (H + off), y, z);
      n.setXYZ(i, sd, 0, 0);
    }
    if (sd > 0) {
      const x = g.index.array;
      for (let i = 0; i < x.length; i += 3) [x[i + 1], x[i + 2]] = [x[i + 2], x[i + 1]];
    }
    return new T.Mesh(g, mat);
  }

  function wheel() {
    if (!wheelG) {
      const P = [], ring = (r, t, c, x, s) => P.push([new T.TorusGeometry(r, t, 8, 26), c, x, 0, 0, 0, Math.PI / 2, 0, 1, 1, s || 1]);
      // צמיג, דופן, ג׳אנט פלדה עם חורים, צלחת וברגים
      P.push([new T.CylinderGeometry(0.455, 0.455, 0.2, 28, 1, true), '#17181a', 0, 0, 0, 0, 0, Math.PI / 2]);
      for (const s of [-1, 1]) {
        ring(0.392, 0.066, '#1b1c1f', s * 0.095, 0.85);
        ring(0.298, 0.018, CH, s * 0.128);
        P.push([cyl(0.3, 0.02, 26), '#aeb4b9', s * 0.085, 0, 0, 0, 0, Math.PI / 2]);
        P.push([sph(1), '#c7ccd0', s * 0.095, 0, 0, 0, 0, 0, 0.05, 0.17, 0.17], [cyl(0.062, 0.05, 16), CH, s * 0.145, 0, 0, 0, 0, Math.PI / 2]);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          P.push([cyl(0.036, 0.012, 10), '#101113', s * 0.094, Math.cos(a) * 0.228, Math.sin(a) * 0.228, 0, 0, Math.PI / 2]);
          if (k % 2) P.push([cyl(0.013, 0.02, 6), '#e6e9eb', s * 0.142, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, 0, Math.PI / 2]);
        }
      }
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * Math.PI * 2;
        P.push([box(0.19, 0.012, 0.035), '#0e0f10', 0, Math.cos(a) * 0.457, Math.sin(a) * 0.457, a]);
      }
      wheelG = mesh(P);
    }
    const m = new T.Mesh(wheelG.geometry, wheelG.material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  G.makeVan = function () {
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    const phong = (o) => new T.MeshPhongMaterial(Object.assign({ shininess: 60, specular: 0x444444 }, o));
    const glass = glassM || (glassM = paint(phong({ color: 0x33434f, shininess: 40, specular: 0x090909 }), 1.35));
    const add = (m, cast) => {
      m.castShadow = !!cast;
      m.receiveShadow = true;
      body.add(m);
      return m;
    };
    // ---------- קליפה מעוגלת ----------
    const bev = 0.075, shell = new T.ExtrudeGeometry(profile(bev), { depth: W - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 12 });
    shell.rotateY(-Math.PI / 2);
    shell.translate(H - bev, 0, 0);
    const pos = shell.attributes.position, uv = shell.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5, (pos.getY(i) - Y0) / (Y1 - Y0));
    const grad = paint(phong({ map: G.canvasTex(8, 256, wrap, false, true) }), 0.55);
    add(new T.Mesh(shell, grad), true);
    for (const sd of [1, -1]) add(sidePlate(profile(bev + 0.004), sd, 0.004, paint(phong({ map: sideTex(sd < 0) }), 0.5), true));
    const pF = add(new T.Mesh(new T.PlaneGeometry(W - 0.2, 0.86), paint(phong({ map: frontTex() }), 0.5)));
    pF.position.set(0, 1.03, ZF + 0.006);
    const pB = add(new T.Mesh(new T.PlaneGeometry(W - 0.2, Y1 - Y0 - 0.22), paint(phong({ map: rearTex() }), 0.5)));
    pB.position.set(0, (Y0 + Y1) / 2, ZB - 0.006);
    pB.rotation.y = Math.PI;
    // ---------- חלונות ----------
    const rubber = new T.MeshLambertMaterial({ color: 0x17191b });
    const quad = (q) => {
      const s = new T.Shape();
      q.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      s.closePath();
      return s;
    };
    for (const sd of [1, -1]) {
      add(sidePlate(quad([[1.38, 1.7], [2.72, 1.7], [2.33, 2.5], [1.38, 2.5]]), sd, 0.01, rubber));
      add(sidePlate(quad([[1.44, 1.76], [2.62, 1.76], [2.29, 2.44], [1.44, 2.44]]), sd, 0.016, glass));
      for (const [a, b] of [[-2.55, -1.75], [0.35, 1.1]]) {
        add(sidePlate(rr(a, 2.18, b, 2.62, 0.09), sd, 0.01, rubber));
        add(sidePlate(rr(a + 0.045, 2.225, b - 0.045, 2.575, 0.06), sd, 0.016, glass));
      }
    }
    // שמשה: יושבת על שיפוע החזית
    const slope = Math.atan2(0.5, 1.0);
    for (const [w, h, off, m] of [[W - 0.24, 1.0, 0.006, rubber], [W - 0.34, 0.9, 0.012, glass]]) {
      const s = add(new T.Mesh(new T.ShapeGeometry(rr(-w / 2, -h / 2, w / 2, h / 2, 0.1), 6), m));
      s.position.set(0, 2.14 + Math.sin(slope) * off, ZF - 0.35 + Math.cos(slope) * off);
      s.rotation.x = -slope;
    }
    const rw = add(new T.Mesh(new T.ShapeGeometry(rr(-0.62, -0.24, 0.62, 0.24, 0.08), 6), glass));
    rw.position.set(0, 2.42, ZB - 0.014);
    rw.rotation.y = Math.PI;
    // ---------- כל הפרטים הקטנים ----------
    const P = [], both = (f) => { for (const s of [1, -1]) f(s); };
    // תחתית, בתי גלגלים וסרנים
    P.push([box(W - 0.5, 0.2, L - 0.3), '#141516', 0, 0.5, -0.02]);
    for (const z of AX) {
      P.push([new T.CylinderGeometry(AR - 0.005, AR - 0.005, W - 0.1, 20, 1, true, -Math.PI / 2, Math.PI), '#111213', 0, 0.47, z, 0, 0, Math.PI / 2], [cyl(0.05, W - 0.4, 10), '#26282a', 0, 0.46, z, 0, 0, Math.PI / 2]);
      both((s) => P.push([new T.TorusGeometry(AR + 0.012, 0.026, 6, 22, Math.PI), DK, s * (H + 0.004), 0.47, z, 0, Math.PI / 2, 0, 1, 1, 0.9]));
    }
    // פגושים
    for (const [z, s] of [[ZF + 0.05, 1], [ZB - 0.05, -1]]) {
      P.push([new T.CapsuleGeometry(0.12, W - 0.2, 6, 14), '#3d4145', 0, 0.56, z, 0, 0, Math.PI / 2, 1, 1, 0.85], [box(W - 0.3, 0.02, 0.02), CH, 0, 0.6, z + s * 0.1]);
      both((k) => P.push([sph(0.035), s > 0 ? '#fff2cc' : '#c81e1e', k * 0.72, 0.53, z + s * 0.095, 0, 0, 0, 1.3, 1, 0.5]));
    }
    // גריל עם פסי כרום
    P.push([box(1.0, 0.36, 0.03), '#0f1011', 0, 0.98, ZF + 0.016], [new T.TorusGeometry(0.075, 0.012, 6, 20), CH, 0, 0.99, ZF + 0.05], [cyl(0.068, 0.012, 20), '#1b3a8a', 0, 0.99, ZF + 0.046, Math.PI / 2]);
    for (let k = 0; k < 5; k++) P.push([box(0.96, 0.018, 0.035), CH, 0, 0.845 + k * 0.068, ZF + 0.028]);
    P.push([box(1.06, 0.022, 0.04), CH, 0, 1.17, ZF + 0.024], [box(1.06, 0.022, 0.04), CH, 0, 0.79, ZF + 0.024]);
    both((s) => {
      // בית פנס, איתות, מגב
      P.push([new T.TorusGeometry(0.135, 0.022, 8, 26), CH, s * 0.76, 1.0, ZF + 0.03], [cyl(0.135, 0.03, 26), '#2a2d30', s * 0.76, 1.0, ZF + 0.012, Math.PI / 2]);
      P.push([new T.CapsuleGeometry(0.04, 0.12, 4, 10), '#ff9a1f', s * 0.76, 0.79, ZF + 0.012, 0, 0, Math.PI / 2, 1, 1, 0.5]);
      const q = s * 0.4 - 0.32, zy = (y) => ZF - 0.075 - (y - 1.64) * 0.5;
      P.push(rod([q, 1.67, zy(1.67)], [q + 0.36, 1.78, zy(1.78)], 0.008, DK), rod([q + 0.06, 1.72, zy(1.72)], [q + 0.66, 1.84, zy(1.84)], 0.011, DK));
      // מראות גדולות על זרוע
      P.push(rod([s * H, 1.62, 2.5], [s * (H + 0.24), 1.7, 2.6], 0.014, DK), rod([s * H, 2.2, 2.32], [s * (H + 0.24), 2.12, 2.58], 0.014, DK));
      P.push([new T.CapsuleGeometry(0.09, 0.3, 5, 12), DK, s * (H + 0.27), 1.91, 2.6, 0, 0, 0, 1, 1, 0.55], [box(0.13, 0.36, 0.004), '#a9bcc9', s * (H + 0.27), 1.91, 2.548]);
      // ידית, מכסה דלק, פנסי סימון, פס תחתון ומגיני בוץ
      P.push([new T.CapsuleGeometry(0.014, 0.13, 3, 8), CH, s * (H + 0.022), 1.58, 1.56, Math.PI / 2], [box(0.02, 0.05, 0.3), DK, s * (H + 0.006), Y0 + 0.03, 1.0]);
      for (const z of [-2.75, -0.1, 1.2]) P.push([box(0.022, 0.035, 0.09), '#ff9a1f', s * (H + 0.01), 0.7, z]);
      P.push([box(0.02, 0.03, 2.3), CH, s * (H + 0.006), 0.66, 0.1]);
      for (const z of AX) P.push([box(0.3, 0.26, 0.015), '#121314', s * 0.98, 0.38, z - AR - 0.02]);
      // פנסים אחוריים: מסגרת, איתות ורוורס (האור האדום נפרד, נדלק בבלימה)
      P.push([box(0.2, 0.66, 0.03), DK, s * 0.96, 1.12, ZB - 0.012], [box(0.15, 0.13, 0.03), '#ff9a1f', s * 0.96, 1.33, ZB - 0.026], [box(0.15, 0.12, 0.03), '#eef1f2', s * 0.96, 0.87, ZB - 0.026]);
      // מסילות גג
      P.push(rod([s * 0.92, Y1 + 0.13, 1.5], [s * 0.92, Y1 + 0.13, -2.7], 0.018, CH));
      for (const z of [1.5, 0.1, -1.3, -2.7]) P.push(rod([s * 0.92, Y1 - 0.02, z], [s * 0.92, Y1 + 0.13, z], 0.014, CH));
    });
    P.push([cyl(0.075, 0.02, 18), CH, H + 0.008, 0.98, -2.55, 0, 0, Math.PI / 2], [cyl(0.03, 0.3, 10), GR, -0.7, 0.36, ZB + 0.05, Math.PI / 2], [cyl(0.022, 0.31, 10), '#0b0b0b', -0.7, 0.36, ZB + 0.04, Math.PI / 2]);
    // מדרגה לדלת וידית
    P.push([box(0.26, 0.03, 0.62), '#2b2e31', H + 0.06, 0.42, 1.86 - 0.86], [new T.CapsuleGeometry(0.014, 0.14, 3, 8), CH, H + 0.024, 1.52, 1.62]);
    // סולם אחורי וידית דלת
    for (const x of [0.28, 0.62]) P.push(rod([x, 0.78, ZB - 0.09], [x, Y1 + 0.06, ZB - 0.09], 0.016, CH));
    for (let k = 0; k < 7; k++) P.push(rod([0.28, 0.9 + k * 0.29, ZB - 0.09], [0.62, 0.9 + k * 0.29, ZB - 0.09], 0.012, CH));
    P.push([box(0.16, 0.05, 0.04), CH, -0.45, 1.2, ZB - 0.03]);
    // גג: רשת, מזגן מעוגל, קולט שמש, צופרי סימון וסוכך מקופל
    for (const z of [-2.7, -2.0, -1.3, 0.1]) P.push(rod([-0.92, Y1 + 0.13, z], [0.92, Y1 + 0.13, z], 0.012, CH));
    P.push([sph(1), WH, 0, Y1 + 0.06, -0.55, 0, 0, 0, 0.5, 0.26, 0.56], [box(0.96, 0.1, 1.04), '#dedcd3', 0, Y1 + 0.05, -0.55]);
    for (let k = 0; k < 5; k++) P.push([box(0.55, 0.012, 0.02), '#8e9295', 0, Y1 + 0.17, -1.0 + k * 0.04, 0.5]);
    P.push([new T.CapsuleGeometry(0.065, 3.2, 5, 12), '#e4e2da', H + 0.04, Y1 + 0.025, -0.75, Math.PI / 2], [new T.CapsuleGeometry(0.05, 3.2, 4, 10), '#c4161c', H + 0.07, Y1 - 0.01, -0.75, Math.PI / 2]);
    for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) P.push([new T.CapsuleGeometry(0.03, 0.08, 4, 8), '#ff8a1a', x, 2.83, ZF - 0.79, 0, 0, Math.PI / 2, 1, 1, 1]);
    // רמקולים: משפך אמיתי עם שפה, גב ותושבת
    const flare = [[0.05, 0], [0.065, 0.1], [0.085, 0.22], [0.13, 0.36], [0.21, 0.48], [0.31, 0.56], [0.325, 0.565]].map(([a, b]) => new T.Vector2(a, b));
    for (const s of [1, -1]) {
      const z = 1.2 + s * 0.12, y = Y1 + 0.47, rx = (s * Math.PI) / 2;
      P.push([new T.LatheGeometry(flare, 30), '#dfe3e6', 0, y, z, rx], [new T.TorusGeometry(0.322, 0.014, 6, 30), CH, 0, y, z + s * 0.565], [cyl(0.075, 0.16, 16), GR, 0, y, z - s * 0.02, Math.PI / 2], [sph(0.045), '#3a3d41', 0, y, z + s * 0.36]);
    }
    P.push([box(0.09, 0.36, 0.09), GR, 0, Y1 + 0.2, 1.2], [box(0.34, 0.03, 0.34), GR, 0, Y1 + 0.02, 1.2]);
    // דגל צהוב על התורן
    P.push(rod([-0.98, Y1 - 0.02, -2.75], [-0.98, Y1 + 1.0, -2.8], 0.012, CH), [sph(0.024), '#d8b13a', -0.98, Y1 + 1.01, -2.8]);
    add(mesh(P), true);
    const flagTex = G.canvasTex(128, 80, (c, w, h) => {
      c.fillStyle = '#ffd400';
      c.fillRect(0, 0, w, h);
      txt(c, 'משיח', w / 2, h * 0.56, 40, '#1b3a8a');
    }, false, true);
    const fg = new T.PlaneGeometry(0.62, 0.38, 10, 2);
    fg.translate(0.31, 0, 0);
    const flag = add(new T.Mesh(fg, new T.MeshLambertMaterial({ map: flagTex, side: T.DoubleSide })), true);
    flag.position.set(-0.98, Y1 + 0.8, -2.8);
    flag.rotation.y = Math.PI / 2;
    const plate = new T.MeshLambertMaterial({ map: plateTex() });
    for (const [z, r] of [[ZF + 0.158, 0], [ZB - 0.158, Math.PI]]) {
      const p = add(new T.Mesh(new T.PlaneGeometry(0.52, 0.114), plate));
      p.position.set(0, 0.5, z);
      p.rotation.y = r;
    }
    // ---------- אורות ----------
    const lightMat = new T.MeshBasicMaterial({ color: 0xfff1c4 }), tailMat = new T.MeshBasicMaterial({ color: 0x8c1512 });
    for (const s of [1, -1]) {
      const l = new T.Mesh(new T.SphereGeometry(0.118, 22, 12), lightMat);
      l.scale.z = 0.38;
      l.position.set(s * 0.76, 1.0, ZF + 0.022);
      const t = new T.Mesh(new T.BoxGeometry(0.15, 0.3, 0.03), tailMat);
      t.position.set(s * 0.96, 1.1, ZB - 0.027);
      body.add(l, t);
    }
    // ---------- גלגלים ----------
    const wheels = [];
    for (const [x, z] of [[-0.98, AX[0]], [0.98, AX[0]], [-0.98, AX[1]], [0.98, AX[1]]]) {
      const w = wheel();
      w.position.set(x, 0.46, z);
      w.rotation.order = 'YXZ';
      g.add(w);
      wheels.push(w);
    }
    const glowMat = new T.MeshBasicMaterial({ map: G.glowTex('255,236,170'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const glowGeo = new T.PlaneGeometry(4.5, 7);
    glowGeo.rotateX(-Math.PI / 2);
    const glow = new T.Mesh(glowGeo, glowMat);
    glow.position.set(0, 0.08, ZF + 3.6);
    g.add(glow);
    // הדגל מתנופף לפי המהירות
    const fp = fg.attributes.position, bx = Array.from({ length: fp.count }, (_, i) => fp.getX(i));
    let ft = 0;
    const animate = (dt, v) => {
      ft += dt * (4 + Math.min(14, Math.abs(v)));
      const k = Math.min(1, 0.45 + Math.abs(v) / 14);
      for (let i = 0; i < fp.count; i++) {
        const a = bx[i] / 0.62;
        fp.setX(i, bx[i] * (0.75 + 0.25 * k));
        fp.setZ(i, Math.sin(a * 5.5 - ft) * 0.075 * a);
      }
      fp.needsUpdate = true;
    };
    return { group: g, body, wheels, steerW: [wheels[0], wheels[1]], glowMat, lightMat, tailMat, animate, roofY: Y1 + 0.05 };
  };
})();
