// הניידת של ברסלב, לפי צילומים של ניידות אמיתיות (ויקישיתוף): ואן לבן עם כתב יד גדול, גגון עץ על קשתות מתכת,
// לוחות צהובים, רמקול ענק שפונה אחורה, סולם — ושני חבר׳ה שרוקדים על הגג. מחליף את הדגם הישן ב־js/entities.js.
(function () {
  'use strict';
  const G = window.G, T = THREE, K = G.RIDE_KIT;
  const { rod, mesh, box, cyl, sph } = K;
  const W = 2.1, H = W / 2, Y0 = 0.42, Y1 = 2.4, ZB = -2.7, ZF = 2.7, L = ZF - ZB, AX = [1.75, -1.75], AY = 0.4, AR = 0.5;
  const FONT = '"Rubik", "Arial Hebrew", Arial, sans-serif', CH = '#cfd4d8', DK = '#1c1e21', WOOD = ['#a9743c', '#b88347', '#96642f', '#a16d38'];
  const WORDS = ['נַ', 'נַחְ', 'נַחְמָ', 'נַחְמָן', 'מֵאוּמָן'], TAU = Math.PI * 2;
  const paint = (m, k) => (G.STREET && G.STREET.paint ? G.STREET.paint(m, 'ridePaint', k) : m);

  // כתב יד: כל מילה בצבע, בזווית ובגובה קצת אחרים. מימין לשמאל
  function hand(c, words, x1, y, size, cols, edge, wob, maxW) {
    c.font = '900 ' + size + 'px ' + FONT;
    c.direction = 'rtl';
    c.textAlign = 'right';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const gap = size * 0.28, tot = words.reduce((a, t) => a + c.measureText(t).width + gap, -gap), k = Math.min(1, maxW / tot);
    let x = x1;
    words.forEach((t, i) => {
      c.save();
      c.translate(x, y + (i % 2 ? wob : -wob));
      c.rotate((i % 2 ? 1 : -1) * wob * 0.004);
      c.scale(k, 1);
      if (edge) {
        c.lineWidth = size * 0.16;
        c.strokeStyle = edge;
        c.strokeText(t, 0, 0);
      }
      c.fillStyle = cols[i % cols.length];
      c.fillText(t, 0, 0);
      x -= (c.measureText(t).width + gap) * k;
      c.restore();
    });
  }
  const dirt = (c, w, h, a) => {
    const d = c.createLinearGradient(0, h, 0, h * 0.62);
    d.addColorStop(0, 'rgba(92,78,58,' + a + ')');
    d.addColorStop(1, 'rgba(92,78,58,0)');
    c.fillStyle = d;
    c.fillRect(0, h * 0.6, w, h * 0.4);
  };
  const sticker = (c, x, y, w, h, bg, fg, t, r) => {
    c.save();
    c.translate(x, y);
    c.rotate(r || 0);
    c.fillStyle = bg;
    c.fillRect(-w / 2, -h / 2, w, h);
    c.fillStyle = fg;
    c.font = '900 ' + h * 0.62 + 'px ' + FONT;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.direction = 'rtl';
    c.fillText(t, 0, h * 0.05, w * 0.9);
    c.restore();
  };
  const sideTex = (left) => G.canvasTex(1024, 376, (c, w, h) => {
    c.fillStyle = '#f3f3ee';
    c.fillRect(0, 0, w, h);
    dirt(c, w, h, 0.34);
    // תפרי דלתות: u=0 בחזית בצד ימין, ובאחור בצד שמאל — כדי שהכתב יהיה קריא משני הצדדים
    c.strokeStyle = 'rgba(40,44,50,.42)';
    c.lineWidth = 2.5;
    const X = (u) => (left ? 1 - u : u) * w, line = (u, y0, y1) => { c.beginPath(); c.moveTo(X(u), h * y0); c.lineTo(X(u), h * y1); c.stroke(); };
    line(0.215, 0.42, 0.93);
    line(0.405, 0.06, 0.93);
    line(0.62, 0.06, 0.93);
    c.strokeStyle = 'rgba(40,44,50,.2)';
    c.beginPath();
    c.moveTo(0, h * 0.475);
    c.lineTo(w, h * 0.475);
    c.stroke();
    hand(c, WORDS, w * 0.955, h * 0.615, 108, ['#15171a', '#1f63b8'], '#ffffff', 7, w * 0.91);
    c.font = '700 21px ' + FONT;
    c.textAlign = 'center';
    c.fillStyle = '#b8871b';
    c.fillText('מצווה גדולה להיות בשמחה תמיד', X(0.5), h * 0.86);
    sticker(c, X(0.945), h * 0.81, 66, 30, '#cf2027', '#ffffff', 'נ נח', left ? 0.05 : -0.05);
  }, false, true);
  const rearTex = () => G.canvasTex(512, 480, (c, w, h) => {
    c.fillStyle = '#f3f3ee';
    c.fillRect(0, 0, w, h);
    dirt(c, w, h, 0.3);
    // חלונות עם מדבקות: אדום על שחור וזהב על שחור
    const win = (x, col, a, b) => {
      c.fillStyle = '#20262c';
      c.beginPath();
      c.roundRect ? c.roundRect(x, h * 0.07, w * 0.39, h * 0.4, 16) : c.rect(x, h * 0.07, w * 0.39, h * 0.4);
      c.fill();
      hand(c, a, x + w * 0.37, h * 0.18, 44, [col], '#0c0e10', 2, w * 0.35);
      hand(c, b, x + w * 0.36, h * 0.33, 50, [col], '#0c0e10', 2, w * 0.33);
    };
    win(w * 0.08, '#e23a30', ['נ', 'נח', 'נחמ'], ['נחמן', 'מאומן']);
    win(w * 0.53, '#f2b91f', ['אשרינו'], ['איזו', 'שמחה!']);
    c.strokeStyle = 'rgba(40,44,50,.55)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(w / 2, h * 0.03);
    c.lineTo(w / 2, h * 0.94);
    c.stroke();
    // פסי אזהרה אלכסוניים
    c.save();
    c.beginPath();
    c.rect(w * 0.1, h * 0.86, w * 0.8, h * 0.07);
    c.clip();
    c.fillStyle = '#f4f1ea';
    c.fillRect(0, h * 0.84, w, h * 0.1);
    c.fillStyle = '#d3262b';
    for (let i = -1; i < 11; i++) {
      c.beginPath();
      c.moveTo(i * 52, h * 0.86);
      c.lineTo(i * 52 + 28, h * 0.86);
      c.lineTo(i * 52 + 52, h * 0.93);
      c.lineTo(i * 52 + 24, h * 0.93);
      c.fill();
    }
    c.restore();
    for (const x of [0.13, 0.87]) sticker(c, w * x, h * 0.545, 72, 34, '#cf2027', '#ffffff', 'נ נח', 0);
  }, false, true);
  const boardTex = () => G.canvasTex(1024, 128, (c, w, h) => {
    c.fillStyle = '#f6c21c';
    c.fillRect(0, 0, w, h);
    // לוח עץ צבוע: סיבים, תפרים וברגים
    c.fillStyle = 'rgba(150,95,10,.1)';
    for (let i = 0; i < 26; i++) c.fillRect(0, (i * 37) % h, w, 1 + (i % 3));
    c.fillStyle = 'rgba(90,60,10,.35)';
    for (const x of [0.25, 0.5, 0.75]) c.fillRect(w * x, 0, 2, h);
    for (const x of [0.02, 0.48, 0.52, 0.98]) for (const y of [0.14, 0.86]) { c.beginPath(); c.arc(w * x, h * y, 4, 0, TAU); c.fill(); }
    hand(c, WORDS, w * 0.965, h * 0.53, 98, ['#16305f', '#16305f', '#c4242a', '#16305f', '#16305f'], '#fff6cf', 4, w * 0.93);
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
    c.fillText('148-36', w * 0.54, h * 0.54);
  }, false, true);

  // פרופיל הצד: מכסה מנוע קצר, שמשה משופעת, גב כמעט ישר ובתי גלגלים
  function profile(d) {
    const s = new T.Shape(), b = Y0 + d;
    s.moveTo(ZB + d, b + 0.06);
    s.quadraticCurveTo(ZB + d, b, ZB + d + 0.06, b);
    for (const z of [AX[1], AX[0]]) {
      const dy = b - AY, x = Math.sqrt(AR * AR - dy * dy), a = Math.asin(dy / AR);
      s.lineTo(z - x, b);
      s.absarc(z, AY, AR, Math.PI - a, a, true);
    }
    s.lineTo(ZF - d - 0.1, b);
    s.quadraticCurveTo(ZF - d, b, ZF - d, b + 0.1);
    s.lineTo(ZF - d, 1.06);
    s.quadraticCurveTo(ZF - d, 1.24, ZF - d - 0.2, 1.28);
    s.lineTo(1.86 - d, 1.42);
    s.lineTo(1.2 - d, 2.2);
    s.quadraticCurveTo(1.04 - d, Y1 - d, 0.8 - d, Y1 - d);
    s.lineTo(ZB + d + 0.24, Y1 - d);
    s.quadraticCurveTo(ZB + d + 0.08, Y1 - d, ZB + d + 0.06, Y1 - d - 0.18);
    s.closePath();
    return s;
  }
  function sidePlate(shape, sd, off, mat, uv) {
    const g = new T.ShapeGeometry(shape, 12), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal;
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
  const poly = (q) => {
    const s = new T.Shape();
    q.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    return s;
  };

  let wheelG = null, roof = null;
  function wheel() {
    if (!wheelG) {
      const P = [[new T.CylinderGeometry(0.4, 0.4, 0.2, 26, 1, true), '#17181a', 0, 0, 0, 0, 0, Math.PI / 2]];
      for (const s of [-1, 1]) {
        P.push([new T.TorusGeometry(0.34, 0.062, 8, 26), '#1b1c1f', s * 0.09, 0, 0, 0, Math.PI / 2], [cyl(0.27, 0.02, 24), '#b4b9be', s * 0.085, 0, 0, 0, 0, Math.PI / 2], [new T.TorusGeometry(0.262, 0.016, 6, 24), CH, s * 0.12, 0, 0, 0, Math.PI / 2]);
        P.push([sph(1), '#d5d9dc', s * 0.09, 0, 0, 0, 0, 0, 0.055, 0.14, 0.14]);
        for (let k = 0; k < 8; k++) P.push([cyl(0.03, 0.012, 8), '#101113', s * 0.094, Math.cos((k / 8) * TAU) * 0.2, Math.sin((k / 8) * TAU) * 0.2, 0, 0, Math.PI / 2]);
      }
      wheelG = mesh(P);
    }
    const m = new T.Mesh(wheelG.geometry, wheelG.material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  G.makeBreslevVan = function () {
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    const phong = (o) => new T.MeshPhongMaterial(Object.assign({ shininess: 50, specular: 0x3a3a3a }, o)), lam = (o) => new T.MeshLambertMaterial(o);
    const add = (m, cast) => {
      m.castShadow = !!cast;
      m.receiveShadow = true;
      body.add(m);
      return m;
    };
    // ---------- גוף ----------
    const bev = 0.07, shell = new T.ExtrudeGeometry(profile(bev), { depth: W - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 });
    shell.rotateY(-Math.PI / 2);
    shell.translate(H - bev, 0, 0);
    add(new T.Mesh(shell, paint(phong({ color: 0xf3f3ee }), 0.5)), true);
    for (const sd of [1, -1]) add(sidePlate(profile(bev + 0.004), sd, 0.004, paint(phong({ map: sideTex(sd < 0) }), 0.45), true));
    // הגב נוטה קלות, כמו בפרופיל
    const pB = add(new T.Mesh(new T.PlaneGeometry(W - 0.18, 1.7), paint(phong({ map: rearTex() }), 0.45)));
    pB.position.set(0, 1.35, ZB + 0.018);
    pB.rotation.set(-0.033, Math.PI, 0, 'YXZ');
    // ---------- חלונות ----------
    const glass = paint(phong({ color: 0x2f3d47, shininess: 40, specular: 0x090909 }), 1.35), rubber = lam({ color: 0x17191b });
    for (const sd of [1, -1]) {
      add(sidePlate(poly([[0.56, 1.5], [1.66, 1.5], [1.13, 2.16], [0.56, 2.16]]), sd, 0.01, rubber));
      add(sidePlate(poly([[0.61, 1.55], [1.55, 1.55], [1.1, 2.11], [0.61, 2.11]]), sd, 0.016, glass));
      for (const [a, b] of [[-0.62, 0.48], [-2.42, -0.72]]) {
        add(sidePlate(poly([[a, 1.52], [b, 1.52], [b, 2.16], [a + 0.04, 2.16]]), sd, 0.01, rubber));
        add(sidePlate(poly([[a + 0.05, 1.57], [b - 0.05, 1.57], [b - 0.05, 2.11], [a + 0.08, 2.11]]), sd, 0.016, glass));
      }
    }
    const sl = Math.atan2(0.66, 0.78);
    for (const [w, h, off, m] of [[W - 0.2, 0.92, 0.026, rubber], [W - 0.3, 0.82, 0.033, glass]]) {
      const s = add(new T.Mesh(new T.PlaneGeometry(w, h), m));
      s.position.set(0, 1.81 + Math.sin(sl) * off, 1.53 + Math.cos(sl) * off);
      s.rotation.x = -sl;
    }
    // ---------- פרטים ----------
    const P = [], both = (f) => { for (const s of [1, -1]) f(s); };
    P.push([box(W - 0.4, 0.18, L - 0.3), '#141516', 0, 0.43, 0]);
    for (const z of AX) {
      P.push([new T.CylinderGeometry(AR - 0.005, AR - 0.005, W - 0.1, 18, 1, true, -Math.PI / 2, Math.PI), '#111213', 0, AY, z, 0, 0, Math.PI / 2]);
      both((s) => P.push([new T.TorusGeometry(AR + 0.01, 0.022, 6, 20, Math.PI), '#dcdcd6', s * (H + 0.002), AY, z, 0, Math.PI / 2]));
    }
    for (const [z, s] of [[ZF + 0.06, 1], [ZB - 0.08, -1]]) P.push([new T.CapsuleGeometry(0.11, W - 0.16, 5, 12), '#aeb3b8', 0, 0.52, z, 0, 0, Math.PI / 2, 1, 1, 0.8], [box(W - 0.3, 0.05, 0.03), '#3a3d41', 0, 0.52, z + s * 0.085]);
    P.push([box(1.06, 0.34, 0.03), '#0f1011', 0, 0.92, ZF + 0.014]);
    for (let k = 0; k < 4; k++) P.push([box(1.02, 0.022, 0.035), CH, 0, 0.81 + k * 0.075, ZF + 0.026]);
    both((s) => {
      P.push([box(0.36, 0.26, 0.03), CH, s * 0.76, 0.93, ZF + 0.008], [box(0.34, 0.07, 0.03), '#ff9a1f', s * 0.76, 0.74, ZF + 0.012]);
      // מראות, ידיות, מגבים
      P.push(rod([s * H, 1.52, 1.5], [s * (H + 0.2), 1.6, 1.62], 0.014, DK), [new T.CapsuleGeometry(0.085, 0.2, 5, 12), DK, s * (H + 0.24), 1.68, 1.62, 0, 0, 0, 1, 1, 0.55], [box(0.12, 0.25, 0.004), '#a9bcc9', s * (H + 0.24), 1.68, 1.57]);
      for (const z of [0.68, 0.36, -0.55]) P.push([box(0.03, 0.035, 0.13), DK, s * (H + 0.014), 1.4, z]);
      P.push(rod([s * 0.5 - 0.3, 1.46, 1.89], [s * 0.5 + 0.22, 1.62, 1.75], 0.011, DK));
      P.push([box(0.03, 0.04, 2.1), '#c9ccca', s * (H + 0.008), 0.62, 0]);
      // בית פנס אחורי גבוה (האור עצמו נפרד)
      P.push([box(0.2, 0.52, 0.03), '#2a2d30', s * 0.93, 0.98, ZB - 0.004], [box(0.15, 0.12, 0.03), '#f1f3f2', s * 0.93, 0.8, ZB - 0.016]);
    });
    P.push([box(0.56, 0.2, 0.03), '#24272a', 0.28, 0.98, ZB - 0.004], [box(0.05, 0.12, 0.05), DK, -0.06, 1.05, ZB - 0.02], [cyl(0.03, 0.26, 10), '#5a5f64', -0.7, 0.32, ZB + 0.02, Math.PI / 2]);
    // סולם על הדלת האחורית, עד הגגון
    const DY = Y1 + 0.27;
    for (const x of [0.36, 0.76]) P.push(rod([x, 0.72, ZB - 0.12], [x, DY + 0.32, ZB - 0.06], 0.019, CH), rod([x, 0.72, ZB - 0.12], [x, 0.72, ZB], 0.015, CH));
    for (let k = 0; k < 7; k++) P.push(rod([0.36, 0.86 + k * 0.29, ZB - 0.117 + k * 0.009], [0.76, 0.86 + k * 0.29, ZB - 0.117 + k * 0.009], 0.015, CH));
    // ---------- גגון: קשתות מתכת, קרשים, מעקה ולוחות צהובים ----------
    const Z0 = -2.72, Z1 = 0.95, DX = 0.98;
    for (let z = Z0 + 0.15; z < Z1; z += 0.68) {
      P.push([box(DX * 2, 0.06, 0.07), '#7d5226', 0, DY - 0.07, z]);
      both((s) => P.push([new T.TorusGeometry(0.085, 0.02, 6, 14, Math.PI), CH, s * (DX + 0.02), DY + 0.2, z, 0, Math.PI / 2], rod([s * (DX + 0.02), Y1 - 0.06, z - 0.085], [s * (DX + 0.02), DY + 0.2, z - 0.085], 0.02, CH), rod([s * (DX + 0.02), Y1 - 0.06, z + 0.085], [s * (DX + 0.02), DY + 0.2, z + 0.085], 0.02, CH)));
    }
    for (let k = 0; k < 9; k++) P.push([box(0.2, 0.04, Z1 - Z0 + (k % 3) * 0.03), WOOD[k % 4], -0.88 + k * 0.22, DY - 0.02, (Z0 + Z1) / 2]);
    both((s) => {
      P.push([box(0.05, 0.62, 3.36), '#d9a816', s * (DX - 0.05), DY + 0.33, -0.76]);
      P.push(rod([s * (DX - 0.05), DY + 0.78, Z0 + 0.1], [s * (DX - 0.05), DY + 0.78, Z1], 0.022, CH));
      for (const z of [Z0 + 0.1, -0.8, Z1]) P.push(rod([s * (DX - 0.05), DY, z], [s * (DX - 0.05), DY + 0.78, z], 0.02, CH));
    });
    P.push(rod([-DX + 0.05, DY + 0.78, Z1], [DX - 0.05, DY + 0.78, Z1], 0.022, CH), rod([-DX + 0.05, DY + 0.42, Z1], [DX - 0.05, DY + 0.42, Z1], 0.016, CH));
    // הרמקול הענק (פונה אחורה) ומגבר לידו, ושני משפכים בחזית
    const SY = DY + 0.44, SZ = -2.28, SX0 = -0.3;
    P.push([box(1.12, 0.84, 0.66), '#d8d5cb', SX0, SY, SZ], [box(1.0, 0.72, 0.03), '#26292c', SX0, SY, SZ - 0.33], [box(0.24, 0.5, 0.03), '#0d0e10', SX0 + 0.33, SY + 0.06, SZ - 0.342]);
    for (const [a, b] of [[-0.55, -0.41], [0.55, -0.41], [-0.55, 0.41], [0.55, 0.41]]) P.push([box(0.09, 0.09, 0.7), '#8f9397', SX0 + a, SY + b, SZ]);
    for (let k = 0; k < 4; k++) P.push([box(0.2, 0.02, 0.05), '#3b3f43', SX0 + 0.33, SY - 0.1 + k * 0.11, SZ - 0.355]);
    P.push([new T.TorusGeometry(0.29, 0.03, 8, 30), '#0c0d0e', SX0 - 0.17, SY, SZ - 0.35], [box(0.5, 0.34, 0.5), '#1f2225', 0.62, DY + 0.19, SZ]);
    for (let k = 0; k < 3; k++) P.push([cyl(0.022, 0.03, 10), CH, 0.5 + k * 0.12, DY + 0.24, SZ - 0.26, Math.PI / 2]);
    const flare = [[0.04, 0], [0.055, 0.1], [0.075, 0.2], [0.12, 0.32], [0.19, 0.42], [0.25, 0.48]].map(([a, b]) => new T.Vector2(a, b));
    both((s) => P.push([new T.LatheGeometry(flare, 24), '#e2e5e7', s * 0.56, DY + 0.98, Z1 - 0.12, Math.PI / 2, 0, 0], [new T.TorusGeometry(0.25, 0.012, 6, 24), CH, s * 0.56, DY + 0.98, Z1 + 0.36], [cyl(0.06, 0.14, 12), '#5a5f64', s * 0.56, DY + 0.98, Z1 - 0.16, Math.PI / 2], rod([s * 0.56, DY + 0.76, Z1], [s * 0.56, DY + 0.94, Z1], 0.018, CH)));
    // תרנים לדגלים
    both((s) => P.push(rod([s * 0.9, DY, Z0 + 0.1], [s * 0.9, DY + 2.0, Z0 + 0.02], 0.014, CH), [sph(0.026), '#d8b13a', s * 0.9, DY + 2.02, Z0 + 0.02]));
    add(mesh(P), true);
    const board = lam({ map: boardTex() });
    both((s) => {
      const b = add(new T.Mesh(new T.PlaneGeometry(3.3, 0.56), board));
      b.position.set(s * (DX - 0.022), DY + 0.33, -0.76);
      b.rotation.y = (s * Math.PI) / 2;
    });
    const cone = add(new T.Mesh(new T.ConeGeometry(0.27, 0.1, 28, 1, true), lam({ color: 0x2b2e33, side: T.DoubleSide })));
    cone.position.set(SX0 - 0.17, SY, SZ - 0.33);
    cone.rotation.x = Math.PI / 2;
    const cap = add(new T.Mesh(new T.SphereGeometry(0.075, 14, 10), lam({ color: 0x3b5bdb })));
    cap.position.set(SX0 - 0.17, SY, SZ - 0.34);
    const plate = lam({ map: plateTex() });
    for (const [x, y, z, r] of [[0, 0.52, ZF + 0.16, 0], [0.28, 0.98, ZB - 0.022, Math.PI]]) {
      const p = add(new T.Mesh(new T.PlaneGeometry(0.48, 0.115), plate));
      p.position.set(x, y, z);
      p.rotation.y = r;
    }
    // ---------- דגלים ----------
    const flags = [], FW = 0.78;
    [['#ffffff', '#1f63b8', 'נ נח'], ['#f6c21c', '#16305f', 'שמחה']].forEach(([bg, fg, t], i) => {
      const tex = G.canvasTex(160, 100, (c, w, h) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, w, h);
        c.fillStyle = fg;
        c.fillRect(0, h * 0.06, w, h * 0.07);
        c.fillRect(0, h * 0.87, w, h * 0.07);
        c.font = '900 50px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.direction = 'rtl';
        c.fillText(t, w / 2, h * 0.53, w * 0.86);
      }, false, true);
      const fg2 = new T.PlaneGeometry(FW, 0.48, 9, 1);
      fg2.translate(FW / 2, 0, 0);
      const f = add(new T.Mesh(fg2, lam({ map: tex, side: T.DoubleSide })), true);
      f.position.set(i ? -0.9 : 0.9, DY + 1.72, Z0 + 0.03);
      f.rotation.y = Math.PI / 2;
      const p = fg2.attributes.position;
      flags.push([p, Array.from({ length: p.count }, (_, k) => p.getX(k)), i * 1.7]);
    });
    // ---------- שרשרת נורות צבעוניות סביב הגגון ----------
    const BC = ['#ff4d4d', '#ffd23f', '#4dc3ff', '#6be675', '#ff7ad1'], bp = [];
    const nz = 12, nx = 5;
    for (let k = 0; k < nz; k++) for (const s of [1, -1]) bp.push([s * (DX + 0.01), Z0 + 0.2 + (k / (nz - 1)) * (Z1 - Z0 - 0.3)]);
    for (let k = 0; k < nx; k++) bp.push([-0.7 + k * 0.35, Z1 + 0.04]);
    const bulbs = [0, 1].map((h) => {
      const m = new T.Mesh(K.fuse(bp.filter((_, i) => i % 2 === h).map(([x, z], i) => [new T.SphereGeometry(0.036, 8, 6), BC[(i + h * 2) % 5], x, DY + 0.7 + Math.sin(i * 2.1) * 0.015, z])), new T.MeshBasicMaterial({ vertexColors: true }));
      body.add(m);
      return m;
    });
    // ---------- אורות ----------
    const lightMat = new T.MeshBasicMaterial({ color: 0xfff1c4 }), tailMat = new T.MeshBasicMaterial({ color: 0x8c1512 });
    both((s) => {
      const l = new T.Mesh(new T.BoxGeometry(0.31, 0.2, 0.03), lightMat), t = new T.Mesh(new T.BoxGeometry(0.15, 0.28, 0.03), tailMat);
      l.position.set(s * 0.76, 0.93, ZF + 0.014);
      t.position.set(s * 0.93, 1.04, ZB - 0.016);
      body.add(l, t);
    });
    const glowMat = new T.MeshBasicMaterial({ map: G.glowTex('255,236,170'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending });
    const glow = new T.Mesh(new T.PlaneGeometry(4.5, 7).rotateX(-Math.PI / 2), glowMat);
    glow.position.set(0, 0.08, ZF + 3.6);
    g.add(glow);
    // אורות מסיבה על הכביש, רק בלילה וכשמנגנים
    const disco = new T.Group(), dm = [];
    ['255,70,90', '80,150,255', '255,210,70', '110,235,130'].forEach((c, i) => {
      const m = new T.MeshBasicMaterial({ map: G.glowTex(c), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }), q = new T.Mesh(new T.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2), m);
      q.position.set(Math.cos((i * Math.PI) / 2) * 3.4, 0.09, Math.sin((i * Math.PI) / 2) * 3.4);
      q.raycast = () => {};
      disco.add(q);
      dm.push(m);
    });
    disco.visible = false;
    g.add(disco);
    // תווים שעולים מהרמקול
    const notes = [], nt = ['♪', '♫'].map((t, i) => G.canvasTex(64, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h);
      c.font = '900 54px Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 7;
      c.strokeStyle = '#ffffff';
      c.strokeText(t, w / 2, h / 2);
      c.fillStyle = i ? '#1f63b8' : '#d3262b';
      c.fillText(t, w / 2, h / 2);
    }, false, true));
    for (let i = 0; i < 6; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: nt[i % 2], transparent: true, opacity: 0, depthWrite: false }));
      s.visible = false;
      s.raycast = () => {}; // המצלמה בודקת מה מסתיר את השחקן; תווים לא מסתירים
      g.add(s);
      notes.push(s);
    }
    // ---------- גלגלים ----------
    const wheels = [];
    for (const [x, z] of [[-0.9, AX[0]], [0.9, AX[0]], [-0.9, AX[1]], [0.9, AX[1]]]) {
      const w = wheel();
      w.position.set(x, AY, z);
      w.rotation.order = 'YXZ';
      g.add(w);
      wheels.push(w);
    }
    // ---------- שני רוקדים על הגג (אותם שניים בכל פעם שהניידת מופיעה) ----------
    if (!roof) roof = [
      { shirt: 0xffffff, pants: 0x20242b, skin: 0xe2b088, kippah: 0xffffff, beard: 0x4a2f1b, tzitzit: true },
      { shirt: 0xffffff, pants: 0x3a3f46, skin: 0xf0c8a0, kippah: 0xffffff, hair: 0x8a5a2a, tzitzit: true },
    ].map((l) => G.makePerson(l));
    roof.forEach((p) => { body.add(p.group); p.group.visible = true; });
    let t = 0;
    const model = {
      group: g, body, wheels, steerW: [wheels[0], wheels[1]], lightMat, tailMat, glowMat, roofY: DY, party: 0,
      // יורדת מהכביש: הרוקדים לא נשארים באוויר
      dispose() { for (const p of roof) if (p.group.parent === body) { p.group.visible = false; body.remove(p.group); } },
      animate(dt, v, night) {
        t += dt;
        const s = Math.abs(v), k = Math.min(1, 0.4 + s / 12), on = this.party, beat = t * TAU * 1.05, hop = Math.abs(Math.sin(beat));
        for (const [p, bx, ph] of flags) {
          for (let i = 0; i < p.count; i++) {
            const a = bx[i] / FW;
            p.setX(i, bx[i] * (0.76 + 0.24 * k));
            p.setZ(i, Math.sin(a * 5 - t * (4 + Math.min(12, s)) + ph) * 0.09 * a);
          }
          p.needsUpdate = true;
        }
        // הממברנה דופקת לפי הקצב
        const z = SZ - 0.33 - on * 0.035 * Math.pow(hop, 3);
        cone.position.z = z;
        cap.position.z = z - 0.01;
        // נורות: שתי קבוצות שמתחלפות
        bulbs.forEach((b, i) => b.material.color.setScalar((on > 0.05 ? (Math.floor(t * 4) % 2 === i ? 1.25 : 0.35) : 0.8) * (night > 0.3 ? 1.25 : 0.85)));
        glowMat.opacity = night * 0.7;
        disco.visible = on > 0.05 && night > 0.15;
        if (disco.visible) {
          disco.rotation.y = t * 0.9;
          dm.forEach((m, i) => (m.opacity = on * night * (0.32 + 0.3 * Math.max(0, Math.sin(beat + i * 1.6)))));
        }
        notes.forEach((q, i) => {
          const a = (t * 0.42 + i / 6) % 1;
          q.visible = on > 0.1;
          if (!q.visible) return;
          q.position.set(SX0 + Math.sin(i * 2.4 + a * 5) * 0.5, SY + 0.3 + a * 1.9, SZ - 0.6 - a * (0.8 + (i % 3) * 0.4) - s * a * 0.12);
          q.scale.setScalar(0.24 + a * 0.2);
          q.material.opacity = on * Math.min(1, a * 6) * (1 - a);
        });
        // בנסיעה רוקדים בעדינות וקרוב למרכז, בעמידה — מכל הלב
        const E = (on > 0.05 ? 1 : 0.35) * (1 - 0.6 * Math.min(1, s / 7));
        roof.forEach((p, i) => {
          if (p.group.parent !== body) return;
          const h = beat + i * 0.9, sd = i ? -1 : 1;
          G.animatePerson(p, h, 0.35 + E * 0.6);
          p.group.position.set(Math.sin(t * 0.7 + i * 3) * 0.28 * E + sd * 0.2, DY + Math.abs(Math.sin(h)) * 0.2 * E, (i ? -1.2 : 0.1) + Math.cos(t * 0.6 + i) * 0.14 * E);
          p.group.rotation.y = sd * 0.5 + Math.sin(t * 0.8 + i * 2) * 1.3 * E;
          // ידיים למעלה, וכשנוסעים — יד אחת על המעקה
          p.armL.rotation.x = -1.1 - 1.6 * E + Math.sin(h) * 0.3 * E;
          p.armR.rotation.x = -0.7 - 2 * E + Math.sin(h + 0.6) * 0.3 * E;
          p.armL.rotation.z = -0.3;
          p.armR.rotation.z = 0.3;
        });
      },
    };
    return model;
  };
})();
