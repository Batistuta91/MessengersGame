// מאפיית המצות בתלת־ממד: חדר שלם שמצויר במקום העיר בזמן שאופים (js/matzah.js מנהל את המשחק עצמו).
// הכול נבנה בקוד בכניסה הראשונה. view(st, dt) מחזיר סצנה ומצלמה, ו־js/game.js מצייר אותן.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  G.makeBakery = function (o) {
    const isTouch = o.isTouch, LIMIT = o.LIMIT, r0 = G.rng(1818), R = (a, b) => a + (b - a) * r0();
    const V3 = (x, y, z) => new T.Vector3(x, y, z), cl = G.clamp, ss = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const scene = new T.Scene();
    scene.background = new T.Color(0x1a110b);
    const cam = new T.PerspectiveCamera(50, 1.8, 0.05, 30);

    // ---------- חומרים ----------
    const mat = (c, q) => {
      q = q || {};
      const p = { color: c };
      for (const k of ['map', 'emissive', 'emissiveMap', 'emissiveIntensity', 'transparent', 'opacity', 'side', 'vertexColors', 'depthWrite', 'alphaTest']) if (q[k] !== undefined) p[k] = q[k];
      if (isTouch) return new T.MeshLambertMaterial(p);
      p.roughness = q.rough === undefined ? 0.85 : q.rough;
      p.metalness = q.metal || 0;
      return new T.MeshStandardMaterial(p);
    };
    const add = (m, x, y, z, cast, par) => { m.position.set(x, y, z); m.castShadow = !!cast; m.receiveShadow = true; (par || scene).add(m); return m; };
    const box = (w, h, d, m, x, y, z, cast, par) => add(new T.Mesh(new T.BoxGeometry(w, h, d), m), x, y, z, cast, par);
    const cyl = (a, b, h, m, x, y, z, cast, par, seg) => add(new T.Mesh(new T.CylinderGeometry(a, b, h, seg || 16), m), x, y, z, cast, par);
    const ball = (r, m, x, y, z, cast, par) => add(new T.Mesh(new T.SphereGeometry(r, 16, 12), m), x, y, z, cast, par);
    const tex = (w, h, rx, ry, fn) => { const t = G.canvasTex(w, h, fn, true, true); t.repeat.set(rx, ry); return t; };
    const noise = (g, w, h, n, c, a) => { for (let i = 0; i < n; i++) { g.fillStyle = 'rgba(' + c + ',' + r0() * a + ')'; const s = 0.5 + r0() * 3; g.fillRect(r0() * w, r0() * h, s, s); } };

    const brickTex = (rx, ry, tone) => tex(128, 128, rx, ry, (g, w, h) => {
      g.fillStyle = '#6a5a4c'; g.fillRect(0, 0, w, h);
      for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) {
        const k = R(0.78, 1.12), c = tone.map((v) => Math.min(255, v * k) | 0);
        g.fillStyle = 'rgb(' + c + ')'; g.fillRect(i * 32 + (j % 2) * 16 + 1.2, j * 16 + 1.2, 29.6, 13.6);
        g.fillStyle = 'rgba(255,235,205,0.10)'; g.fillRect(i * 32 + (j % 2) * 16 + 1.2, j * 16 + 1.2, 29.6, 1.6);
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(i * 32 + (j % 2) * 16 + 1.2, j * 16 + 13, 29.6, 1.8);
      }
      noise(g, w, h, 500, '30,18,10', 0.22);
    });
    const woodTex = (rx, ry, a, b, planks) => tex(128, 128, rx, ry, (g, w, h) => {
      for (let i = 0; i < planks; i++) {
        const y = (i * h) / planks, k = R(0.86, 1.08);
        g.fillStyle = G.shade(a, k - 1); g.fillRect(0, y, w, h / planks);
        for (let q = 0; q < 16; q++) { g.strokeStyle = b; g.globalAlpha = R(0.08, 0.3); g.lineWidth = R(0.3, 1.1); const yy = y + r0() * (h / planks); g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + R(-2, 2), w * 0.7, yy + R(-2, 2), w, yy); g.stroke(); }
        g.globalAlpha = 0.55; g.fillStyle = '#1c0f06'; g.fillRect(0, y, w, 0.9); g.globalAlpha = 1;
      }
    });
    const M = {
      plaster: mat(0xffffff, { map: tex(128, 128, 3, 1.4, (g, w, h) => { g.fillStyle = '#e4d3b4'; g.fillRect(0, 0, w, h); noise(g, w, h, 900, '120,90,55', 0.10); noise(g, w, h, 500, '255,248,230', 0.2); }) }),
      brickLow: mat(0xffffff, { map: brickTex(5, 0.62, [172, 104, 72]) }),
      brick: mat(0xffffff, { map: brickTex(1.1, 1.1, [178, 98, 66]) }),
      brickC: [0xb0623f, 0xa2583a, 0xbd6e49, 0x96502f].map((c) => mat(c)),
      floor: mat(0xffffff, { map: tex(128, 128, 5, 4, (g, w, h) => { g.fillStyle = '#5d4a3a'; g.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = G.shade((i + j) % 2 ? '#b08a64' : '#9a7450', R(-0.08, 0.08)); g.fillRect(i * 32 + 0.8, j * 32 + 0.8, 30.4, 30.4); } noise(g, w, h, 700, '255,250,235', 0.16); }), rough: 0.7 }),
      beam: mat(0xffffff, { map: woodTex(2, 1, '#5a3a22', '#24130a', 2) }),
      wood: mat(0xffffff, { map: woodTex(3, 1, '#b98550', '#5f3716', 4), rough: 0.7 }),
      woodDark: mat(0xffffff, { map: woodTex(1, 1, '#7b4c28', '#331a0a', 2), rough: 0.75 }),
      pin: mat(0xd39a5c, { rough: 0.55 }),
      paper: mat(0xffffff, { map: tex(256, 64, 2, 1, (g, w, h) => { g.fillStyle = '#f1ece0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = r0() < 0.75 ? 'rgba(255,255,255,' + r0() * 0.8 + ')' : 'rgba(170,150,120,' + r0() * 0.16 + ')'; g.beginPath(); g.arc(r0() * w, r0() * h, 0.15 + r0() * 0.55, 0, 7); g.fill(); } for (const x of [84, 170]) { g.fillStyle = 'rgba(130,100,60,0.28)'; g.fillRect(x, 0, 0.8, h); } }) }),
      steel: mat(0xc9ced2, { rough: 0.35, metal: 0.35 }), copper: mat(0xc9793f, { rough: 0.4, metal: 0.3 }), iron: mat(0x2c2a29, { rough: 0.6, metal: 0.3 }),
      shirt: mat(0xf4f3ee), pants: mat(0x23252b), skin: mat(0xe9b48c, { rough: 0.7 }), skin2: mat(0xd49a6e, { rough: 0.7 }), apron: mat(0xfaf6ea), hair: [0x3a2618, 0x1c1512, 0x8a4f28, 0xb9b2a8].map((c) => mat(c)), black: mat(0x16161a),
      flour: mat(0xfffaf0), sack: mat(0xffffff, { map: tex(64, 64, 1, 1, (g, w, h) => { g.fillStyle = '#d9c7a0'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,90,50,0.22)'; g.lineWidth = 0.5; for (let i = 0; i < w; i += 2) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }) }),
      clay: mat(0xb56a3a, { rough: 0.6 }),
      water: mat(0x9fd4ee, { transparent: true, opacity: 0.75, rough: 0.15 }),
    };

    // ---------- החדר ----------
    const X0 = -4.9, X1 = 4.1, ZB = -2.7, H = 3.05;
    const plane = (w, h, m, x, y, z, ry, rx) => { const p = add(new T.Mesh(new T.PlaneGeometry(w, h), m), x, y, z); p.rotation.set(rx || 0, ry || 0, 0); return p; };
    plane(X1 - X0, 8, M.floor, (X0 + X1) / 2, 0, 1.2, 0, -Math.PI / 2);
    plane(X1 - X0, H, M.plaster, (X0 + X1) / 2, H / 2, ZB);
    box(X1 - X0, 1.05, 0.06, M.brickLow, (X0 + X1) / 2, 0.525, ZB + 0.03);
    box(X1 - X0, 0.07, 0.12, M.woodDark, (X0 + X1) / 2, 1.08, ZB + 0.06);
    plane(8, H, M.plaster, X0, H / 2, 1.2, Math.PI / 2);
    plane(8, H, M.plaster, X1, H / 2, 1.2, -Math.PI / 2);
    plane(X1 - X0, 8, mat(0x6b4a30), (X0 + X1) / 2, H, 1.2, 0, Math.PI / 2);
    for (let x = X0 + 0.7; x < X1; x += 1.3) box(0.17, 0.22, 7.6, M.beam, x, H - 0.11, 1.1);
    // חלון: אור יום, סורגים, אדן וקרן אור עם אבק קמח
    const WX = 1.55, WY = 1.78, WW = 1.15, WH = 0.95;
    plane(WW, WH, new T.MeshBasicMaterial({ map: G.canvasTex(64, 54, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#a9d8fb'); q.addColorStop(0.62, '#e8f4fb'); q.addColorStop(0.63, '#b8cf9a'); q.addColorStop(1, '#8fae6c'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#efe4cf'; g.fillRect(5, 22, 17, 15); g.fillRect(40, 18, 19, 19); g.fillStyle = '#c96a42'; g.fillRect(4, 20, 19, 3); g.fillRect(39, 15, 21, 4); g.fillStyle = '#5f8a48'; g.beginPath(); g.arc(30, 32, 7, 0, 7); g.fill(); }, false, true) }), WX, WY, ZB + 0.02);
    for (const s of [-1, 1]) { box(0.08, WH + 0.16, 0.1, M.woodDark, WX + (s * (WW + 0.08)) / 2, WY, ZB + 0.05); box(WW + 0.24, 0.08, 0.1, M.woodDark, WX, WY + (s * (WH + 0.08)) / 2, ZB + 0.05); }
    box(0.04, WH, 0.05, M.woodDark, WX, WY, ZB + 0.05); box(WW, 0.04, 0.05, M.woodDark, WX, WY + 0.1, ZB + 0.05); box(WW + 0.36, 0.05, 0.22, M.wood, WX, WY - WH / 2 - 0.09, ZB + 0.11, true);
    const soft = G.glowTex ? G.canvasTex(64, 64, (g, w) => { const q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,0.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w); }, false, true) : null;
    const rayM = new T.MeshBasicMaterial({ color: 0xffe9bd, transparent: true, opacity: 0.13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, map: G.canvasTex(32, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, w, h); const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, '#000'); s.addColorStop(0.3, 'rgba(0,0,0,0)'); s.addColorStop(0.7, 'rgba(0,0,0,0)'); s.addColorStop(1, '#000'); g.fillStyle = s; g.fillRect(0, 0, w, h); }, false, true) });
    for (const k of [0, 1, 2]) { const p = plane(1.0, 2.9, rayM, WX - 0.5 + k * 0.1, 1.25, ZB + 1.05, 0.25 + k * 0.22, 0); p.rotation.order = 'YXZ'; p.rotation.x = -0.82; p.receiveShadow = false; p.renderOrder = 4; }
    // שלטים על הקיר
    const sign = (t, w, h, x, y, bg, fg, sz, par) => { const m = plane(w, h, mat(0xffffff, { map: G.textTex(t, { w: 128, h: Math.round((128 * h) / w), size: sz, bg, fg, border: fg }) }), x, y, ZB + 0.075); box(w + 0.07, h + 0.07, 0.03, M.woodDark, x, y, ZB + 0.055); return m; };
    sign('לשם מצות מצווה', 1.35, 0.33, -0.65, 1.62, '#20372c', '#f5ead0', 16);
    sign('18 דקות!', 0.72, 0.26, 0.42, 1.36, '#f3e6c8', '#8c2f1e', 24);
    // שעון קיר: המחוג הולך על 18 הדקות, והגזרה האדומה היא שלוש האחרונות
    const clock = new T.Group(); clock.position.set(0.42, 1.86, ZB + 0.09); scene.add(clock);
    { const f = cyl(0.27, 0.27, 0.05, M.woodDark, 0, 0, 0, true, clock, 32); f.rotation.x = Math.PI / 2;
      add(new T.Mesh(new T.CircleGeometry(0.24, 40), mat(0xffffff, { map: G.canvasTex(128, 128, (g, w) => { const c = w / 2; g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(214,60,44,0.35)'; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 58, -Math.PI / 2 + (15 / 18) * Math.PI * 2, -Math.PI / 2 + Math.PI * 2); g.fill(); g.fillStyle = '#3a2414'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 18; i++) { const a = (i / 18) * Math.PI * 2; if (i % 3 === 0) { g.font = 'bold 15px Arial'; g.fillText(i, c + Math.sin(a) * 47, c - Math.cos(a) * 47); } else { g.beginPath(); g.arc(c + Math.sin(a) * 52, c - Math.cos(a) * 52, 1.6, 0, 7); g.fill(); } } }, false, true) })), 0, 0, 0.028, false, clock); }
    const handC = new T.Group(); handC.position.z = 0.036; clock.add(handC); box(0.018, 0.19, 0.008, M.iron, 0, 0.085, 0, false, handC); cyl(0.02, 0.02, 0.02, M.iron, 0, 0, 0, false, handC).rotation.x = Math.PI / 2;

    // מדפים, שקי קמח וכדים
    const label = (t, w, h, bg, fg, sz) => new T.Mesh(new T.PlaneGeometry(w, h), mat(0xffffff, { map: G.textTex(t, { w: 64, h: Math.round((64 * h) / w), size: sz, bg, fg }) }));
    const sackG = (() => { const g = new T.SphereGeometry(0.24, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = ss(0.1, 0.24, y); y = y * 1.35; const q = 1 - k * 0.62; const sq = 1.12 - 0.12 * Math.abs(Math.sin(Math.atan2(z, x) * 2)); p.setXYZ(i, x * q * sq * 1.05, Math.max(y, -0.24), z * q * sq * 0.82); } g.computeVertexNormals(); return g; })();
    const sack = (x, y, z, ry, t, k) => { const g = new T.Group(); g.position.set(x, y + 0.24 * k, z); g.rotation.y = ry; g.scale.setScalar(k); scene.add(g); add(new T.Mesh(sackG, M.sack), 0, 0, 0, true, g); cyl(0.055, 0.05, 0.03, M.woodDark, 0, 0.27, 0, false, g); if (t) { const l = label(t, 0.24, 0.14, '#d9c7a0', '#6d3f14', 22); l.position.set(0, -0.03, 0.212); g.add(l); } };
    for (const y of [1.55, 2.12]) { box(1.35, 0.05, 0.34, M.wood, 3.3, y, ZB + 0.19, true); for (const s of [-1, 1]) box(0.05, 0.2, 0.26, M.woodDark, 3.3 + s * 0.55, y - 0.12, ZB + 0.15); }
    sack(2.95, 1.575, ZB + 0.22, 0.1, 'קמח', 0.72); sack(3.38, 1.575, ZB + 0.22, -0.12, 'שמור', 0.72); sack(3.7, 2.145, ZB + 0.22, 0.2, '', 0.6);
    sack(3.1, 0, -1.95, 0.35, 'קמח מצה', 1.25); sack(3.65, 0, -1.8, -0.4, 'שמור', 1.25); sack(3.42, 0.5, -1.95, 0.1, 'קמח', 1.0);
    const jugG = new T.LatheGeometry([[0.0, 0], [0.09, 0], [0.13, 0.08], [0.14, 0.17], [0.1, 0.27], [0.055, 0.32], [0.06, 0.37], [0.075, 0.39], [0.062, 0.385], [0.045, 0.32]].map((p) => new T.Vector2(p[0], p[1])), 22);
    const jug = (x, y, z, k, t, par) => { const g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(k); (par || scene).add(g); add(new T.Mesh(jugG, M.clay), 0, 0, 0, true, g); const h = add(new T.Mesh(new T.TorusGeometry(0.075, 0.014, 8, 16, Math.PI), M.clay), 0.115, 0.24, 0, true, g); h.rotation.z = -Math.PI / 2 - 0.25; if (t) { const l = label(t, 0.17, 0.075, '#f2e2c0', '#205078', 15); l.position.set(0, 0.15, 0.142); g.add(l); } return g; };
    jug(2.88, 2.145, ZB + 0.2, 0.85, 'מים שלנו'); jug(3.25, 2.145, ZB + 0.2, 0.75, '');
    // מגירות, מגבות תלויות
    for (const [x, c] of [[-1.72, 0xf0eee6], [-1.55, 0x7fa6c4]]) { const t = box(0.14, 0.42, 0.025, mat(c), x, 1.32, ZB + 0.1, true); t.rotation.z = 0.02; }
    box(0.5, 0.03, 0.04, M.woodDark, -1.63, 1.55, ZB + 0.09);

    // ---------- השולחן הארוך: עץ, ומעליו נייר שמחליפים בין סבב לסבב ----------
    const TY = 0.9, TX0 = -1.62, TX1 = 3.05, TW = TX1 - TX0, TC = (TX0 + TX1) / 2;
    box(TW, 0.06, 1.12, M.wood, TC, TY - 0.034, 0, true);
    box(TW - 0.03, 0.006, 1.06, M.paper, TC, TY - 0.001, 0);
    box(TW - 0.2, 0.1, 0.05, M.woodDark, TC, TY - 0.11, 0.48, true); box(TW - 0.2, 0.1, 0.05, M.woodDark, TC, TY - 0.11, -0.48, true);
    for (const x of [TX0 + 0.12, TC, TX1 - 0.12]) for (const z of [-0.45, 0.45]) box(0.09, TY - 0.06, 0.09, M.woodDark, x, (TY - 0.06) / 2, z, true);
    // קמח מפוזר על הנייר
    const dustM = new T.MeshBasicMaterial({ map: soft, color: 0xfffdf6, transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 16; i++) { const p = plane(R(0.2, 0.6), R(0.14, 0.4), dustM, R(TX0 + 0.3, TX1 - 0.3), TY + 0.004 + i * 0.0002, R(-0.35, 0.35), 0, -Math.PI / 2); p.rotation.z = R(0, 3); p.receiveShadow = false; }

    // ---------- תנור הלבנים ----------
    const OX = -3.35, OZ = -1.0, OY = 1.0, OW = 0.56, OH = 0.62; // מרכז הפתח, קו החזית, גובה הרצפה, חצי רוחב, גובה הקשת
    const front = new T.Shape();
    front.moveTo(-1.08, 0); front.lineTo(1.08, 0); front.lineTo(1.08, 2.0); front.lineTo(-1.08, 2.0); front.lineTo(-1.08, 0);
    const hole = new T.Path(); hole.moveTo(-OW, OY); hole.lineTo(-OW, OY + 0.2); hole.absellipse(0, OY + 0.2, OW, OH - 0.2, Math.PI, 0, true); hole.lineTo(OW, OY); hole.lineTo(-OW, OY); front.holes.push(hole);
    const nic = new T.Path(); nic.moveTo(-0.5, 0.1); nic.lineTo(-0.5, 0.42); nic.absellipse(0, 0.42, 0.5, 0.24, Math.PI, 0, true); nic.lineTo(0.5, 0.1); nic.lineTo(-0.5, 0.1); front.holes.push(nic);
    const fg = new T.ExtrudeGeometry(front, { depth: 0.3, bevelEnabled: false, curveSegments: 18 }); fg.translate(OX, 0, OZ - 0.3); add(new T.Mesh(fg, M.brick), 0, 0, 0, true);
    for (const s of [-1, 1]) box(0.1, 2.0, 1.6, M.brick, OX + s * 1.03, 1.0, OZ - 0.9, true);
    box(2.3, 0.1, 1.75, M.brickC[1], OX, 2.04, OZ - 0.8, true);
    { const c = new T.Mesh(new T.CylinderGeometry(0.42, 1.15, 0.95, 4, 1), M.brick); c.rotation.y = Math.PI / 4; add(c, OX, 2.56, OZ - 0.85, true); }
    // אבני הקשת
    const vg = new T.BoxGeometry(0.105, 0.17, 0.12), N = 15;
    for (let i = 0; i <= N; i++) { const a = Math.PI * (i / N), b = add(new T.Mesh(vg, M.brickC[i % 4]), OX + Math.cos(a) * (OW + 0.09), OY + 0.2 + Math.sin(a) * (OH - 0.2 + 0.09), OZ + 0.02, true); b.rotation.z = a - Math.PI / 2; }
    for (const s of [-1, 1]) for (const k of [0, 1]) box(0.17, 0.095, 0.12, M.brickC[(k + s + 1) % 4], OX + s * (OW + 0.09), OY + 0.05 + k * 0.1, OZ + 0.02, true);
    box(1.5, 0.07, 0.34, mat(0x8d8478, { rough: 0.6 }), OX, OY - 0.04, OZ + 0.13, true); // מדף אבן לפני הפתח
    // חלל התנור: קמרון זוהר, רצפה, גחלים, בולי עץ ולהבות
    const inner = new T.MeshBasicMaterial({ side: T.BackSide, map: G.canvasTex(128, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#2b120a'); q.addColorStop(0.55, '#8a3413'); q.addColorStop(1, '#ff9a3a'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(20,6,2,0.35)'; for (let j = 0; j < 8; j++) for (let i = 0; i < 12; i++) { g.fillRect(i * 11 + (j % 2) * 5, j * 8, 0.8, 8); } for (let j = 0; j < 8; j++) g.fillRect(0, j * 8, w, 0.8); }, false, true) });
    { const g = new T.CylinderGeometry(1, 1, 1.35, 28, 1, true, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); g.scale(OW + 0.28, OH, 1); add(new T.Mesh(g, inner), OX, OY + 0.0, OZ - 0.3 - 0.675); }
    const backM = new T.MeshBasicMaterial({ color: 0xb8541c }); { const b = new T.Mesh(new T.CircleGeometry(1, 28, 0, Math.PI), backM); b.scale.set(OW + 0.28, OH, 1); add(b, OX, OY, OZ - 1.62); }
    const hearth = new T.MeshBasicMaterial({ map: G.canvasTex(64, 64, (g, w) => { g.fillStyle = '#b06a3c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = G.shade('#a3592e', R(-0.2, 0.16)); g.fillRect(i * 16 + 0.6, j * 16 + 0.6, 14.8, 14.8); } }, false, true) });
    plane(1.7, 1.75, hearth, OX, OY + 0.002, OZ - 0.75, 0, -Math.PI / 2).receiveShadow = false;
    box(1.7, 0.06, 1.7, M.brickC[3], OX, OY - 0.035, OZ - 0.75);
    const fire = new T.Group(); fire.position.set(OX - 0.4, OY, OZ - 0.98); scene.add(fire);
    const logM = mat(0x3a2114, { emissive: 0xff4a10, emissiveIntensity: 0.35 });
    for (const [x, y, z, a, b] of [[0, 0.06, 0, 1.3, 0], [0.1, 0.06, 0.17, 1.8, 0], [0.02, 0.16, 0.08, 1.5, 0.12]]) { const l = cyl(0.05, 0.055, 0.6, logM, x, y, z, false, fire, 9); l.rotation.set(0, a, Math.PI / 2 + b); l.rotation.order = 'YXZ'; }
    const flameT = G.canvasTex(64, 96, (g, w, h) => { g.clearRect(0, 0, w, h); for (const [k, c0, c1] of [[1, 'rgba(255,86,10,0.95)', 'rgba(255,60,0,0)'], [0.7, 'rgba(255,170,40,1)', 'rgba(255,130,20,0)'], [0.4, 'rgba(255,245,190,1)', 'rgba(255,220,110,0)']]) { const q = g.createRadialGradient(w / 2, h * 0.8, 1, w / 2, h * 0.62, h * 0.52 * k); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.beginPath(); g.moveTo(w / 2, h * (1 - k) * 0.7); g.bezierCurveTo(w * (0.5 + 0.52 * k), h * 0.5, w * (0.5 + 0.5 * k), h, w / 2, h); g.bezierCurveTo(w * (0.5 - 0.5 * k), h, w * (0.5 - 0.52 * k), h * 0.5, w / 2, h * (1 - k) * 0.7); g.fill(); } }, false, true);
    const flameM = new T.MeshBasicMaterial({ map: flameT, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const flameG = new T.PlaneGeometry(0.34, 0.5); flameG.translate(0, 0.22, 0);
    const flames = []; for (let i = 0; i < 9; i++) { const f = new T.Mesh(flameG, flameM); f.position.set(R(-0.24, 0.26), 0.05, R(-0.05, 0.24)); f.userData.p = R(0, 9); f.userData.s = R(0.65, 1.15); f.renderOrder = 3; fire.add(f); flames.push(f); }
    const halo = plane(2.6, 2.1, new T.MeshBasicMaterial({ map: soft, color: 0xff7a24, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false }), OX, OY + 0.28, OZ + 0.1); halo.receiveShadow = false; halo.renderOrder = 4;
    // עצי הסקה: בגומחה ולצד התנור
    const logG = new T.CylinderGeometry(0.06, 0.06, 0.55, 9), bark = mat(0x6b4629), logs = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 7 - (j % 2); i++) logs.push([OX - 0.39 + i * 0.128 + (j % 2) * 0.064, 0.17 + j * 0.112, OZ - 0.32]);
    for (let j = 0; j < 5; j++) for (let i = 0; i < 4 - (j % 2); i++) logs.push([X0 + 0.14 + i * 0.13 + (j % 2) * 0.065, 0.07 + j * 0.113, -0.35]);
    const LI = new T.InstancedMesh(logG, bark, logs.length), endI = new T.InstancedMesh(new T.CircleGeometry(0.055, 12), mat(0xd8ac74), logs.length), m4 = new T.Matrix4(), q4 = new T.Quaternion().setFromAxisAngle(V3(1, 0, 0), Math.PI / 2), one = V3(1, 1, 1);
    logs.forEach((p, i) => { LI.setMatrixAt(i, m4.compose(V3(...p), q4, one)); endI.setMatrixAt(i, m4.makeTranslation(p[0], p[1], p[2] + 0.277)); }); LI.castShadow = true; LI.receiveShadow = endI.receiveShadow = true; scene.add(LI, endI);

    // ---------- מצה: דיסק שמתעוות בזמן אמת — עובי, שפה של עבודת יד, בועות והשחמה ----------
    const RI = 20, RS = isTouch ? 44 : 60;
    const bub = []; for (let i = 0; i < 34; i++) { const a = R(0, 6.283), q = Math.sqrt(r0()) * 0.9; bub.push([Math.cos(a) * q, Math.sin(a) * q, R(0.05, 0.14), R(0.4, 1), R(0, 0.22)]); }
    const holeT = [0, 1, 2, 3].map((rows) => G.canvasTex(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(120,82,40,0.85)'; for (let j = 0; j < rows * 7; j++) for (let i = 0; i < 24; i++) { const x = (i + 0.5 + (j % 2) * 0.5) * (w / 24), y = 12 + j * 11.4; if (Math.hypot(x - w / 2, y - w / 2) < w * 0.47) { g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); } } }, false, true));
    const matzaM = holeT.map((t) => mat(0xffffff, { map: t, vertexColors: true, rough: 0.8, side: T.DoubleSide }));
    function discGeo() {
      const g = new T.BufferGeometry(), n = 1 + RI * RS, uv = new Float32Array(n * 2), ix = [];
      uv[0] = uv[1] = 0.5;
      for (let i = 1; i <= RI; i++) for (let k = 0; k < RS; k++) { const a = (k / RS) * Math.PI * 2, q = Math.min(1, i / (RI - 1)) * 0.5, j = (1 + (i - 1) * RS + k) * 2; uv[j] = 0.5 + Math.cos(a) * q; uv[j + 1] = 0.5 - Math.sin(a) * q; }
      for (let k = 0; k < RS; k++) ix.push(0, 1 + ((k + 1) % RS), 1 + k);
      for (let i = 0; i < RI - 1; i++) for (let k = 0; k < RS; k++) { const a = 1 + i * RS + k, b = 1 + i * RS + ((k + 1) % RS), c = a + RS, d = b + RS; ix.push(a, b, c, b, d, c); }
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix);
      return g;
    }
    // r רדיוס, th עובי, heat 0..1.05, rough — כמה השפה עדיין גושית
    function shape(g, r, th, heat, lump, seed) {
      const P = g.attributes.position.array, C = g.attributes.color.array, puff = ss(0.12, 0.6, heat), gold = ss(0.3, 0.72, heat), burn = ss(0.84, 1.04, heat), sag = heat > 0 ? 1 : 0;
      const put = (i, x, z, y, d) => {
        // d — מרחק מהמרכז ביחידות רדיוס
        let bh = 0, ch = 0;
        if (puff > 0) for (const b of bub) { const dx = x / r - b[0], dz = z / r - b[1], q = 1 - (dx * dx + dz * dz) / (b[2] * b[2]); if (q > 0) { const s = Math.sqrt(q); bh = Math.max(bh, s * b[2] * 0.42 * b[3]); ch = Math.max(ch, q * ss(0.56 + b[4], 0.84 + b[4], heat)); } }
        const e = d > 0.86 ? (d - 0.86) * 4 : 0, wob = Math.sin(x * 31 + seed) * Math.cos(z * 27 + seed * 2);
        P[i * 3] = x; P[i * 3 + 2] = z; P[i * 3 + 1] = y + bh * r * puff + sag * puff * 0.006 * wob + lump * 0.012 * wob * (1 - d);
        const t = 0.5 + 0.5 * Math.sin(x * 60 + z * 47 + seed * 3) * Math.sin(z * 71 - x * 33), gg = cl(gold * (0.72 + 0.3 * t) + e * gold * 0.35, 0, 1);
        let cr = 0.965 + (0.93 - 0.965) * gg, cg = 0.89 + (0.725 - 0.89) * gg, cb = 0.72 + (0.42 - 0.72) * gg;
        const k = cl(ch * 0.55 + e * gold * 0.14, 0, 0.85); cr += (0.3 - cr) * k; cg += (0.165 - cg) * k; cb += (0.08 - cb) * k;
        const bk = burn * (0.75 + 0.25 * t); cr += (0.1 - cr) * bk; cg += (0.07 - cg) * bk; cb += (0.055 - cb) * bk;
        C[i * 3] = cr; C[i * 3 + 1] = cg; C[i * 3 + 2] = cb;
      };
      put(0, 0, 0, th, 0);
      for (let k = 0; k < RS; k++) {
        const a = (k / RS) * Math.PI * 2, edge = 1 + (0.022 + lump * 0.07) * Math.sin(a * 5 + seed) + (0.014 + lump * 0.04) * Math.sin(a * 11 + seed * 2.3) + 0.012 * Math.sin(a * 3 - seed), ca = Math.cos(a), sa = Math.sin(a);
        for (let i = 1; i <= RI; i++) {
          const d = Math.min(1, i / (RI - 1)), q = r * d * edge, dome = th * (1 - Math.pow(d, lump > 0.3 ? 2.2 : 9) * 0.75);
          put(1 + (i - 1) * RS + k, ca * q, sa * q, i === RI ? 0 : dome, d);
        }
      }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    }
    const newDisc = (cast) => { const m = new T.Mesh(discGeo(), matzaM[0]); m.castShadow = cast !== false; m.receiveShadow = true; m.frustumCulled = false; return m; };
    const disc = newDisc(); scene.add(disc);
    const RAD = 0.31;

    // ערימת המצות: שולחן קטן ליד התנור
    const PX = -2.02, PZ = -0.42;
    box(0.78, 0.04, 0.78, M.wood, PX, 0.84, PZ, true); box(0.72, 0.012, 0.72, M.paper, PX, 0.866, PZ);
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.05, 0.82, 0.05, M.woodDark, PX + a * 0.32, 0.41, PZ + b * 0.32, true);
    const pile = []; // ערימה מוכנה מראש לכל הכמות, והגלוי לפי המונה
    for (let i = 0; i < 16; i++) { const m = newDisc(); shape(m.geometry, RAD * R(0.94, 1.03), 0.007, R(0.7, 0.8), 0, i * 1.7); m.material = matzaM[3]; m.position.set(PX + R(-0.03, 0.03), 0.875 + i * 0.022, PZ + R(-0.03, 0.03)); m.rotation.set(R(-0.03, 0.03), R(0, 6.28), R(-0.03, 0.03)); m.visible = false; m.frustumCulled = true; scene.add(m); pile.push(m); }
    // דלי למצות שנשרפו או לא נאפו
    cyl(0.23, 0.18, 0.36, M.steel, -2.5, 0.18, 0.05, true, scene, 20).material.side = T.DoubleSide; cyl(0.215, 0.215, 0.01, M.iron, -2.5, 0.33, 0.05, false, scene, 20);

    // ---------- כלים ----------
    const SX = { knead: 2.28, roll: 0.86, holes: -0.62, oven: OX };
    // קערת נירוסטה, קמח, מים ובצק
    const bowlG = new T.LatheGeometry([[0, 0.012], [0.12, 0.012], [0.22, 0.06], [0.285, 0.15], [0.3, 0.155], [0.295, 0.14], [0.232, 0.045], [0.13, 0], [0, 0]].map((p) => new T.Vector2(p[0], p[1])), 34);
    const bowlM = mat(0xc9ced2, { rough: 0.35, metal: 0.35, side: T.DoubleSide }); add(new T.Mesh(bowlG, bowlM), SX.knead, TY, 0.02, true);
    const mound = add(new T.Mesh((() => { const g = new T.SphereGeometry(0.235, 26, 12, 0, 6.2832, 0, Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z); p.setY(i, p.getY(i) * 0.36 * (1 + 0.1 * Math.sin(x * 40) * Math.sin(z * 37)) - 0.055 * Math.exp(-d * d * 160)); } g.computeVertexNormals(); return g; })(), M.flour), SX.knead, TY + 0.05, 0.02, true);
    const pool = add(new T.Mesh(new T.CircleGeometry(0.07, 22), M.water), SX.knead, TY + 0.098, 0.02); pool.rotation.x = -Math.PI / 2;
    const doughG = new T.IcosahedronGeometry(0.15, isTouch ? 6 : 9), doughP = doughG.attributes.position.array.slice(), doughM = mat(0xf0dfb8, { rough: 0.55 }), dough = add(new T.Mesh(doughG, doughM), SX.knead, TY + 0.09, 0.02, true);
    const pour = jug(SX.knead + 0.3, TY + 0.4, -0.02, 0.8, 'מים שלנו'), stream = cyl(0.008, 0.012, 1, M.water, SX.knead, TY + 0.3, 0.02, false, scene, 8);
    jug(SX.knead + 0.5, TY, -0.34, 0.85, 'מים שלנו'); 
    // מערוך דק וארוך
    const pinG = new T.Group(); scene.add(pinG); { const c = cyl(0.019, 0.019, 0.74, M.pin, 0, 0, 0, true, pinG, 14); c.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const b = ball(0.019, M.pin, s * 0.37, 0, 0, false, pinG); b.scale.x = 0.6; } }
    for (const [x, z, a] of [[1.56, 0.3, 1.2], [0.72, -0.44, 0.06]]) { const c = cyl(0.017, 0.017, 0.62, M.pin, x, TY + 0.018, z, true); c.rotation.set(0, a, Math.PI / 2); c.rotation.order = 'YXZ'; }
    // רדל: גלגל שיניים על ידית
    const wheel = (par) => { const w = new T.Group(); const c = cyl(0.036, 0.036, 0.05, M.steel, 0, 0, 0, true, w, 20); c.rotation.x = Math.PI / 2; const t = new T.InstancedMesh(new T.ConeGeometry(0.0045, 0.014, 5), M.steel, 42), e = new T.Euler(); let n = 0; for (const z of [-0.018, 0, 0.018]) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832 + z * 9; e.set(0, 0, a - Math.PI / 2); t.setMatrixAt(n++, m4.compose(V3(Math.cos(a) * 0.041, Math.sin(a) * 0.041, z), new T.Quaternion().setFromEuler(e), one)); } w.add(t); par.add(w); return w; };
    const redG = new T.Group(); scene.add(redG); const redW = wheel(redG); { const h = new T.Group(); h.rotation.x = 0.62; redG.add(h); box(0.008, 0.075, 0.066, M.steel, 0, 0.035, 0, false, h).visible = false; for (const s of [-1, 1]) box(0.01, 0.075, 0.006, M.steel, 0, 0.034, s * 0.032, false, h); box(0.012, 0.008, 0.07, M.steel, 0, 0.074, 0, false, h); cyl(0.013, 0.016, 0.16, M.woodDark, 0, 0.155, 0, true, h, 12); }
    const zoneM = new T.MeshBasicMaterial({ color: 0x35d878, transparent: true, opacity: 0.4, depthWrite: false }), zone = plane(1, 1, zoneM, 0, TY + 0.016, 0, 0, -Math.PI / 2); zone.renderOrder = 2; zone.receiveShadow = false;
    // מרדה: לוח עץ עגול עם ידית ארוכה
    const peel = new T.Group(); scene.add(peel); { const b = cyl(0.35, 0.35, 0.014, M.pin, 0, 0, 0, true, peel, 34); b.scale.set(1, 1, 1); const h = cyl(0.017, 0.02, 1.7, M.pin, 0, 0.004, 1.15, true, peel, 10); h.rotation.x = Math.PI / 2; }

    // ---------- ידיים ואופים ----------
    const UP = V3(0, 1, 0), tv = V3(0, 0, 0), limbG = new T.CylinderGeometry(0.86, 1, 1, 12);
    const link = (m, a, b, r) => { tv.copy(b).sub(a); const l = tv.length() || 0.01; m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, tv.multiplyScalar(1 / l)); m.scale.set(r, l, r); };
    const limb = (m) => { const x = new T.Mesh(limbG, m); x.castShadow = true; x.receiveShadow = true; x.frustumCulled = false; scene.add(x); return x; };
    const capG = (r, l) => (T.CapsuleGeometry ? new T.CapsuleGeometry(r, l, 4, 8) : new T.CylinderGeometry(r, r, l + r * 2, 8));
    const F1 = capG(0.0105, 0.034), F2 = capG(0.0095, 0.024), PALM = new T.SphereGeometry(0.047, 16, 12);
    function hand(side, skin) {
      const g = new T.Group(); scene.add(g);
      const p = add(new T.Mesh(PALM, skin), 0, 0, 0.012, true, g); p.scale.set(0.9, 0.46, 1.12);
      const curl = [];
      for (let i = 0; i < 4; i++) { const f = new T.Group(); f.position.set((i - 1.5) * 0.0205, 0.001, 0.05 - Math.abs(i - 1.4) * 0.004); g.add(f); const a = add(new T.Mesh(F1, skin), 0, 0, 0.024, true, f); a.rotation.x = Math.PI / 2; const k = new T.Group(); k.position.z = 0.047; f.add(k); const b = add(new T.Mesh(F2, skin), 0, 0, 0.018, true, k); b.rotation.x = Math.PI / 2; curl.push([f, k]); }
      const th = new T.Group(); th.position.set(-side * 0.036, -0.002, 0.014); th.rotation.y = -side * 0.75; g.add(th); const t = add(new T.Mesh(F1, skin), 0, 0, 0.024, true, th); t.rotation.x = Math.PI / 2; t.scale.setScalar(1.12);
      return { g, fold(a) { for (const [f, k] of curl) { f.rotation.x = a; k.rotation.x = a * 1.15; } th.rotation.x = a * 0.6; } };
    }
    // הידיים של השליח: שרוול לבן מהמרפק (מתחת למצלמה) אל כף היד
    const mine = [-1, 1].map((s) => ({ s, h: hand(s, M.skin), a: limb(M.shirt), w: limb(M.skin), c: limb(M.shirt), p: V3(s * 0.2, 1, 0.3), to: V3(0, 0, 0), dir: V3(0, 0, -1), fold: 0, f: 0 }));
    const elbow = V3(0, 0, 0), wr = V3(0, 0, 0), wr2 = V3(0, 0, 0), fw = V3(0, 0, 0);

    let waiting = 0; // אופים שעוד לא הוחלפו בדמות המציאותית
    function baker(x, z, ry, q) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      const sk = q.dark ? M.skin2 : M.skin, hr = M.hair[q.hair];
      for (const s of [-1, 1]) { cyl(0.075, 0.06, 0.86, M.pants, s * 0.1, 0.45, 0, true, g, 10); box(0.1, 0.07, 0.25, M.black, s * 0.1, 0.035, 0.04, true, g); }
      const up = new T.Group(); up.position.y = 0.9; g.add(up);
      const body = add(new T.Mesh(new T.LatheGeometry([[0, -0.06], [0.17, -0.06], [0.185, 0.05], [0.175, 0.2], [0.205, 0.4], [0.2, 0.5], [0.13, 0.575], [0.06, 0.6], [0, 0.6]].map((p) => new T.Vector2(p[0] * (q.w || 1), p[1])), 20), M.shirt), 0, 0, 0, true, up); body.scale.z = 0.7;
      const ap = add(new T.Mesh(new T.CylinderGeometry(0.2 * (q.w || 1), 0.215 * (q.w || 1), 0.86, 16, 1, true, -0.95, 1.9), mat(q.apron || 0xfaf6ea, { side: T.DoubleSide })), 0, -0.02, 0.0, true, up); ap.scale.z = 0.76; for (const s of [-1, 1]) { const b = box(0.03, 0.2, 0.008, ap.material, s * 0.085, 0.47, 0.146 * (q.w || 1) + 0.004, false, up); b.rotation.x = -0.32; }
      cyl(0.052, 0.058, 0.1, sk, 0, 0.62, 0, false, up, 12);
      const hd = new T.Group(); hd.position.set(0, 0.76, 0.01); up.add(hd);
      const he = ball(0.108, sk, 0, 0, 0, true, hd); he.scale.set(0.92, 1.16, 1);
      const ns = ball(0.018, sk, 0, -0.008, 0.108, false, hd); ns.scale.set(0.8, 1.2, 1);
      for (const s of [-1, 1]) { ball(0.02, sk, s * 0.1, -0.002, -0.004, false, hd).scale.set(0.5, 1.2, 0.8); ball(0.0165, M.flour, s * 0.038, 0.022, 0.094, false, hd).scale.set(1, 0.8, 0.5); ball(0.0088, M.black, s * 0.038, 0.02, 0.1025, false, hd); const eb = box(0.036, 0.008, 0.01, hr, s * 0.039, 0.05, 0.1, false, hd); eb.rotation.z = -s * 0.12; if (q.glass) { const gl = add(new T.Mesh(new T.TorusGeometry(0.024, 0.003, 6, 18), M.iron), s * 0.038, 0.02, 0.11, false, hd); gl.scale.y = 0.85; } }
      const cap = add(new T.Mesh(new T.SphereGeometry(0.115, 18, 10, 0, 6.2832, 0, 1.75), hr), 0, 0.02, -0.014, true, hd); cap.scale.set(0.94, 1.08, 1); cap.rotation.x = -0.42;
      if (q.beard) { const b = add(new T.Mesh(new T.SphereGeometry(0.098, 18, 14), hr), 0, -0.075, 0.03, true, hd); b.scale.set(0.98, q.beard, 0.82); const mo = ball(0.034, hr, 0, -0.043, 0.093, false, hd); mo.scale.set(1.35, 0.42, 0.6); const lip = box(0.03, 0.007, 0.01, mat(0xb05a48), 0, -0.063, 0.108, false, hd); lip.visible = true; }
      if (q.hat) { cyl(0.112, 0.118, 0.11, M.apron, 0, 0.125, -0.01, true, hd, 20); } else { const k = add(new T.Mesh(new T.SphereGeometry(0.1, 18, 8, 0, 6.2832, 0, 1.0), q.kip ? mat(q.kip) : M.black), 0, 0.045, -0.02, false, hd); k.rotation.x = -0.2; }
      const simple = [];
      const arms = [-1, 1].map((s) => ({ s, u: limb(M.shirt), e: ball(0.0505, M.shirt, 0, 0, 0, true), f: limb(M.shirt), h: hand(-s, sk) }));
      for (const a of arms) simple.push(a.u, a.e, a.f, a.h.g);
      // דמות מציאותית (js/realchar.js) מחליפה את הפשוטה ברגע שכולה מוכנה
      const holder = new T.Group(); holder.position.set(x, 0, z); holder.rotation.y = ry; scene.add(holder);
      let rc = null, swapped = false;
      if (q.real && G.loadNPCChar) queue.push((next) => G.loadNPCChar(o.ver || '1', q.real[0], Object.assign({ free: true, apron: q.apron }, q.real[1]), (c) => {
        rc = c; holder.add(c.group);
        c.group.traverse((m) => { if (m.isMesh) { m.receiveShadow = false; m.frustumCulled = false; } });
        holder.position.y = -5; // מתחת לרצפה עד שכל החלקים מוכנים בכרטיס המסך
        c.tint({ top: 0xf1f0ea, bottom: 0x23252b, skin: q.real[1].skin, hair: q.real[1].hair });
        next();
      }, () => { waiting--; next(); }));
      if (q.real && G.loadNPCChar) waiting++;
      const S = V3(0, 0, 0), E1 = V3(0, 0, 0), o1 = V3(0, 0, 0), hd2 = [[0, 0, 0, 0], [0, 0, 0, 0]], st = { moving: false, hands: hd2, lean: 0, look: { x: 0, y: 0, z: 0 } };
      const c = Math.cos(ry), sn = Math.sin(ry);
      return {
        g, up, hd, x, z,
        // הידיים מגיעות לנקודות בעולם: כתף → מרפק → כף יד
        pose(L, Rr, lean, look, fold, dt, seeX, seeY, seeZ) {
          if (rc) {
            const set = (h, t) => { const dx = t.x - x, dz = t.z - z; h[0] = dx * c - dz * sn; h[1] = t.y; h[2] = dx * sn + dz * c; h[3] = Math.min(1, (fold === undefined ? 0.35 : fold) * 0.9); };
            set(hd2[0], L); set(hd2[1], Rr);
            st.lean = lean * 1.75; st.look.x = seeX; st.look.y = seeY; st.look.z = seeZ;
            rc.update(dt, st);
            if (!swapped && rc.ready()) { swapped = true; waiting--; holder.position.y = 0; g.visible = false; for (const m of simple) m.visible = false; }
            if (swapped) return;
          }
          up.rotation.x = lean; hd.rotation.set(look[0] - lean * 0.6, look[1], look[2] || 0);
          arms.forEach((a, i) => {
            const t = i ? Rr : L, lx = -a.s * 0.205 * (q.w || 1), ly = 0.9 + 0.5 * Math.cos(lean), lz = 0.5 * Math.sin(lean);
            S.set(x + lx * c + lz * sn, ly, z - lx * sn + lz * c);
            o1.copy(t).sub(S); const D = Math.min(0.585, o1.length()); o1.normalize(); const h2 = Math.sqrt(Math.max(0.0004, 0.09 - (D * D) / 4));
            E1.copy(S).addScaledVector(o1, D / 2); E1.y -= h2 * 0.8; E1.x += -a.s * c * h2 * 0.6; E1.z += a.s * sn * h2 * 0.6;
            wr.copy(S).addScaledVector(o1, D);
            link(a.u, E1, S, 0.054); a.e.position.copy(E1); link(a.f, wr, E1, 0.05);
            a.h.g.position.copy(wr); fw.copy(wr).sub(E1); fw.y *= 0.35; a.h.g.lookAt(fw.add(wr)); a.h.fold(fold === undefined ? 0.35 : fold);
          });
        },
      };
    }
    const queue = [], run = () => { const f = queue.shift(); if (f) f(run); };
    const B1 = baker(1.55, -0.76, 0, { hair: 0, beard: 1.15, hat: 1, apron: 0x3d6080, real: ['dati', { height: 1.76, kippah: 0x17181c, hair: 0x2a1c12, beard: 0x2a1c12, skin: 0xd6a27c }] });
    const B2 = baker(0.1, -0.77, 0.08, { hair: 3, beard: 1.45, glass: 1, dark: 1, w: 1.1, apron: 0xe4dcc8, real: ['nachman', { height: 1.74, kippah: 0x101114, kippahPlain: true, hair: 0xb9b2a8, beard: 0xc9c4ba, glasses: true, skin: 0xe0b89a }] });
    const B3 = baker(-2.12, -1.42, -0.95, { hair: 2, beard: 0.95, kip: 0x27407a, w: 0.97, apron: 0x7d4d30, real: ['secular2', { height: 1.78, kippah: 0x23315c, hair: 0x6a4224, skin: 0xe6bf9c }] });
    const B4 = isTouch ? null : baker(2.98, -0.76, -0.25, { hair: 1, kip: 0x3a3a40, dark: 1, w: 0.92, apron: 0x66785a, real: ['striped', { height: 1.72, kippah: 0x17181c, hair: 0x17120f, skin: 0xb87f56 }] });
    run();
    // מה שהאופים עצמם מכינים
    const d1 = newDisc(), d2 = newDisc(); shape(d1.geometry, 0.27, 0.008, 0, 0.1, 3); shape(d2.geometry, 0.3, 0.006, 0, 0, 5); d2.material = matzaM[2]; d1.position.set(1.55, TY + 0.003, -0.31); d2.position.set(0.12, TY + 0.003, -0.32); scene.add(d1, d2);
    const pin1 = cyl(0.017, 0.017, 0.62, M.pin, 1.55, TY + 0.035, -0.3, true); pin1.rotation.order = 'YXZ';
    const red2 = new T.Group(); scene.add(red2); const red2W = wheel(red2); cyl(0.012, 0.014, 0.16, M.woodDark, 0, 0.12, -0.05, true, red2, 10).rotation.x = -0.4;
    const pole = cyl(0.014, 0.014, 2.1, M.pin, 0, 0, 0, true, scene, 10), drape = newDisc(); drape.material = matzaM[3]; scene.add(drape);
    shape(drape.geometry, 0.27, 0.004, 0, 0, 8); { const p = drape.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const a = x / 0.045, k = Math.abs(a) > 1.45 ? 1 : 0; p.setX(i, k ? Math.sign(a) * (0.045 + y) : Math.sin(a) * (0.045 + y)); p.setY(i, k ? -(Math.abs(x) - 0.065) : Math.cos(a) * (0.045 + y) - 0.03); } drape.geometry.computeVertexNormals(); drape.geometry.computeBoundingSphere(); }
    const db4 = add(new T.Mesh(new T.SphereGeometry(0.1, 20, 14), doughM), 2.86, TY + 0.055, -0.36, true); db4.scale.y = 0.62;

    // מנורות תלויות
    const lampM = mat(0x2f4a3f, { side: T.DoubleSide, rough: 0.5 }), bulbM = new T.MeshBasicMaterial({ color: 0xfff0c0 }), lamps = [];
    for (const x of [2.2, 0.4, -1.5]) { const g = new T.Group(); g.position.set(x, H - 0.2, -0.35); scene.add(g); cyl(0.006, 0.006, 0.52, M.iron, 0, -0.26, 0, false, g, 6); const s = add(new T.Mesh(new T.CylinderGeometry(0.05, 0.2, 0.14, 24, 1, true), lampM), 0, -0.56, 0, false, g); s.receiveShadow = false; ball(0.045, bulbM, 0, -0.62, 0, false, g); const h = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xffcf80, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false })); h.scale.setScalar(0.8); h.position.y = -0.62; g.add(h); lamps.push(g); }

    // ---------- אור ----------
    const hemi = new T.HemisphereLight(0xfff6ea, 0x8a6a50, 0.6); scene.add(hemi);
    const key = new T.DirectionalLight(0xfff1d8, 0.52); key.position.set(2.6, 4.4, 2.6); key.target.position.set(-0.4, 0.7, -0.6); key.castShadow = true;
    { const s = key.shadow; s.mapSize.set(isTouch ? 1024 : 2048, isTouch ? 1024 : 2048); const c = s.camera; c.left = -5; c.right = 4.4; c.top = 3; c.bottom = -3; c.near = 0.5; c.far = 10; s.bias = -0.0008; s.normalBias = 0.03; s.radius = 3; } scene.add(key, key.target);
    const fireL = new T.PointLight(0xff8a35, 1, 5.5, 1.6); fireL.position.set(OX + 0.12, OY + 0.42, OZ - 0.02); scene.add(fireL);
    const glowL = new T.PointLight(0xffe2b8, 0, 1.6, 1); glowL.position.set(OX + 0.2, OY + 0.5, OZ - 0.2); scene.add(glowL);
    const lampL = new T.PointLight(0xffdfae, 0.42, 5, 1.4); lampL.position.set(0.8, 2.25, -0.1); scene.add(lampL);

    // ---------- חלקיקים: קמח, אדים, ניצוצות, עשן ----------
    const PN = isTouch ? 26 : 48, parts = [];
    for (let i = 0; i < PN; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.renderOrder = 5; scene.add(s); parts.push({ s, l: 0 }); }
    let pn = 0;
    function emit(x, y, z, k, n) {
      for (let i = 0; i < n; i++) {
        const p = parts[pn = (pn + 1) % PN], q = { flour: [0xfffaf0, 0.4, 0.5, 0.1, 0.24, -0.2], spark: [0xffb347, 1, 0.9, 0.9, 0.022, 0.4], smoke: [0x4a4440, 0.45, 1.5, 0.4, 0.4, 0.3], steam: [0xffffff, 0.18, 1.2, 0.35, 0.3, 0.2] }[k], e = Math.random;
        p.k = k; p.l = p.m = q[2] * (0.7 + e() * 0.6); p.o = q[1]; p.g = q[5]; p.v = [(e() - 0.5) * 0.5, q[3] * (0.5 + e()), (e() - 0.5) * 0.4]; p.z = q[4] * (0.6 + e() * 0.7);
        p.s.material.color.setHex(q[0]); p.s.material.blending = k === 'spark' ? T.AdditiveBlending : T.NormalBlending; p.s.position.set(x + (e() - 0.5) * 0.16, y, z + (e() - 0.5) * 0.12); p.s.visible = true;
      }
    }
    // אבק קמח שמרחף באור
    const motes = new T.InstancedMesh(new T.PlaneGeometry(0.009, 0.009), new T.MeshBasicMaterial({ color: 0xfff3d2, transparent: true, opacity: 0.6, depthWrite: false }), isTouch ? 24 : 70), mo = []; for (let i = 0; i < motes.count; i++) mo.push([R(-1.5, 3), R(0.95, 2.2), R(-1.6, 0.7), R(0, 9)]); scene.add(motes);

    // ---------- מצלמה: תחנה לכל שלב ----------
    const CAMS = { wide: [V3(0.35, 1.95, 3.55), V3(-0.62, 1.12, -1.2)], oven: [V3(OX + 0.42, 1.74, 0.62), V3(OX + 0.14, 1.0, -1.2)] };
    for (const k of ['knead', 'roll', 'holes']) CAMS[k] = [V3(SX[k] - 0.02, 1.86, 1.22), V3(SX[k] - 0.02, 1.05, -0.32)];
    const cp = CAMS.wide[0].clone(), ct = CAMS.wide[1].clone();
    let time = 0, shown = 'knead', hold = 0, last = null, kick = 0, kSide = 1, stroke = 0, strokeTo = 0, yaw = 0, bakeT = 0, fly = null, intro = 0, wasMade = 0, pourT = 0, lastProg = 0, baker1 = 0;
    const st0 = { made: 0, burnt: 0, raw: 0, rows: 0 };
    function reset() { intro = 1.5; shown = 'knead'; hold = 0; last = null; fly = null; cp.copy(CAMS.wide[0]); ct.copy(CAMS.wide[1]); st0.made = st0.burnt = st0.raw = st0.rows = 0; for (const p of pile) p.visible = false; pourT = 0; }

    function update(st, dt) {
      time += dt;
      const t = time;
      // ---- אירועים: מה השתנה מאז התמונה הקודמת ----
      if (st.stage !== last) {
        if (last === 'oven') {
          const ok = st.made > st0.made; hold = 0.55;
          fly = { t: 0, ok, heat: fly0heat, seed: seed };
          if (!ok) emit(OX, OY + 0.2, OZ - 0.2, fly0heat > 0.8 ? 'smoke' : 'steam', 8);
          else emit(OX, OY + 0.12, OZ + 0.1, 'spark', 7);
          seed = 1 + Math.random() * 60;
        }
        if (st.stage === 'knead') pourT = 0;
        if (st.stage === 'oven') bakeT = 0;
        last = st.stage; lastProg = 0;
      }
      st0.made = st.made;
      if (st.stage === 'knead' && st.prog > lastProg + 0.01) { kick = 1; kSide = -kSide; emit(SX.knead, TY + 0.17, 0.02, 'flour', st.prog < 0.5 ? 3 : 1); }
      if (st.stage === 'roll' && st.prog > lastProg + 0.01) { strokeTo = st.side; }
      if (st.stage === 'holes' && st.rows > st0.rows) emit(SX.holes, TY + 0.03, 0, 'flour', 2);
      st0.rows = st.rows; lastProg = st.prog;
      if (hold > 0) hold -= dt; else shown = st.stage;
      const view = st.done ? 'wide' : shown;

      // ---- לישה ----
      kick = Math.max(0, kick - dt * 6.5); pourT += dt;
      const kp = st.stage === 'knead' ? st.prog : shown === 'knead' ? 1 : 0, wet = st.stage === 'knead' ? ss(0, 0.5, pourT) : 1, dm = ss(0.05, 0.75, kp);
      mound.scale.set(1 - dm * 0.35, Math.max(0.02, 1 - dm * 1.15), 1 - dm * 0.35); mound.visible = dm < 0.9;
      pool.visible = kp < 0.3; pool.scale.setScalar(0.25 + wet * 0.75);
      const pr = st.stage === 'knead' ? ss(0, 0.12, pourT) * (1 - ss(0.55, 0.8, pourT)) : 0; pour.visible = st.stage === 'knead' && pourT < 1.0;
      pour.position.set(SX.knead + 0.2 + (1 - pr) * 0.3, TY + 0.36 + (1 - pr) * 0.05, -0.06); pour.rotation.z = 1.75 * pr;
      stream.visible = pr > 0.8; stream.scale.y = 0.27; stream.position.set(SX.knead - 0.09, TY + 0.24, -0.03);
      dough.visible = dm > 0.02;
      if (dough.visible) {
        const p = doughG.attributes.position.array, q = kick * 0.32, lump = 0.24 * (1 - kp) + 0.06, sx = kSide * 0.05 * kick;
        for (let i = 0; i < p.length; i += 3) { const x = doughP[i], y = doughP[i + 1], z = doughP[i + 2], n = 1 + lump * 0.5 * (Math.sin(x * 34 + kp * 9) * Math.sin(y * 29 + 1) + 0.6 * Math.sin(z * 41 - kp * 7)), dent = q * Math.max(0, 1 - ((x - kSide * 0.06) ** 2 + z * z) / 0.009) * (y > 0 ? 1 : 0); p[i] = x * n * (1 + q * 0.5) + sx * y * 3; p[i + 1] = Math.max(-0.075, y * n * (0.72 - q * 0.3) - dent * 0.07); p[i + 2] = z * n * (1 + q * 0.3); }
        doughG.attributes.position.needsUpdate = true; doughG.computeVertexNormals();
        dough.scale.setScalar(0.45 + dm * 0.55); dough.position.y = TY + 0.055 + dm * 0.045; dough.rotation.y += dt * kick * 2.2 * kSide;
        doughM.color.setRGB(0.985 - kp * 0.035, 0.95 - kp * 0.065, 0.87 - kp * 0.14);
      }
      // ---- רידוד / ניקוב / תנור: אותה מצה ----
      pinG.visible = true;
      zone.visible = false;
      disc.visible = true;
      let discR = RAD;
      if (shown === 'knead' && !fly) disc.visible = false;
      if (st.stage === 'roll') {
        const p = Math.min(1, st.prog); discR = 0.1 + p * 0.21;
        shape(disc.geometry, discR, 0.055 * Math.pow(1 - p, 1.7) + 0.007, 0, 0.75 * (1 - p), seed); disc.material = matzaM[0];
        disc.position.set(SX.roll, TY + 0.003, 0.03); disc.rotation.set(0, st.prog * 5, 0); disc.visible = true;
      } else if (st.stage === 'holes') {
        if (discDirty !== seed) { shape(disc.geometry, RAD, 0.007, 0, 0, seed); discDirty = seed; }
        disc.material = matzaM[Math.min(3, st.rows)]; disc.position.set(SX.holes, TY + 0.003, 0.03); disc.rotation.set(0, 0, 0);
        const z = o.zone(st), w = 0.56; zone.visible = true; zone.scale.set((z[1] - z[0]) * w, 0.17, 1); zone.position.set(SX.holes + ((z[0] + z[1]) / 2 - 0.5) * w, TY + 0.017, 0.03 - 0.185 + st.rows * 0.185); zoneM.opacity = 0.32 + 0.12 * Math.sin(t * 9);
      }
      stroke += (strokeTo - stroke) * Math.min(1, dt * 16);
      const ph = 0.045 * Math.cos(stroke * 1.5) - 0.02; yaw = -stroke * 0.5;
      pinG.position.set(SX.roll + stroke * 0.035, TY + 0.03 + (st.stage === 'roll' ? 0.045 * Math.pow(1 - Math.min(1, st.prog), 1.7) : 0), 0.03 + ph + Math.abs(stroke) * 0.03); pinG.rotation.set(0, yaw, 0); pinG.children[0].rotation.y = 0;
      const mk = st.stage === 'holes' ? st.mark : 0.9, rz = 0.03 - 0.185 + Math.min(2, st.rows) * 0.185;
      redG.position.set(SX.holes + (mk - 0.5) * 0.56, TY + 0.052, st.stage === 'holes' ? rz : 0.2); redW.rotation.z = -mk * 13;
      if (st.stage === 'oven') {
        bakeT += dt; const h = Math.min(1.05, st.heat); fly0heat = h; discDirty = -1; fly = null;
        shape(disc.geometry, RAD, 0.007, h, 0, seed); disc.material = matzaM[3];
        const k = ss(0, 0.32, bakeT), out = ss(0.34, 0.6, bakeT), pz = OZ + 0.75 - k * 1.18; disc.position.set(OX + 0.12, OY + 0.02, pz); disc.rotation.set(0, 0.4, 0); disc.visible = true;
        peel.position.set(OX + 0.12, OY + 0.012, pz + out * 1.0); peel.position.x += out * 0.34; peel.position.y -= out * 0.1; peel.rotation.set(-0.05 * k, out * 0.2, 0);
        if (h > 0.25 && Math.random() < dt * 5) emit(disc.position.x, OY + 0.1, disc.position.z, h > 0.86 ? 'smoke' : 'steam', 1);
      } else if (fly) {
        // יציאה מהתנור על המרדה: מצה טובה עפה לערימה, אחרת לדלי
        fly.t += dt; const a = ss(0, 0.22, fly.t), b = ss(0.2, 0.5, fly.t), ex = fly.ok ? PX : -2.5, ez = fly.ok ? PZ : 0.05, ey = fly.ok ? 0.875 + Math.min(15, st.made - 1) * 0.022 : 0.35;
        const z0 = G.lerp(OZ - 0.43, OZ + 0.55, a);
        if (st.stage !== 'roll' && st.stage !== 'holes') { disc.visible = b < 1; disc.position.set(G.lerp(OX + 0.12, ex, b), G.lerp(OY + 0.02, ey, b) + Math.sin(b * Math.PI) * 0.2, G.lerp(z0, ez, b)); disc.rotation.set(b * (fly.ok ? 6.28 : 3.5), 0.4, 0); }
        peel.position.set(OX + 0.12, OY + 0.012 - b * 0.04, z0 + b * 0.15);
        if (b >= 1) fly = null;
      } else { peel.position.set(OX + 0.12, OY + 0.0, OZ + 0.75); }
      const showN = st.made - (fly && fly.ok ? 1 : 0); glowL.intensity = shown === 'oven' ? 0.5 : 0; for (let i = 0; i < pile.length; i++) pile[i].visible = i < showN;

      // ---- הידיים שלי ----
      const [L, Q] = mine; let sl = 14;
      if (shown === 'knead') { const w = kick; L.to.set(SX.knead - 0.085, TY + 0.2 - (kSide < 0 ? w * 0.075 : -w * 0.02), 0.1); Q.to.set(SX.knead + 0.085, TY + 0.2 - (kSide > 0 ? w * 0.075 : -w * 0.02), 0.1); if (pourT < 0.75 && kp < 0.02) { L.to.x -= 0.1; L.to.y += 0.02; Q.to.x += 0.1; } L.fold = Q.fold = 0.45 + w * 0.35; sl = 26; }
      else if (shown === 'roll') { const c = Math.cos(yaw), s = Math.sin(yaw); for (const h of mine) h.to.set(pinG.position.x + h.s * 0.27 * c, pinG.position.y + 0.028, pinG.position.z - h.s * 0.27 * s + 0.018); L.fold = Q.fold = 0.78; sl = 40; }
      else if (shown === 'holes') { Q.to.set(redG.position.x + 0.012, TY + 0.2, redG.position.z + 0.115); L.to.set(SX.holes - 0.29, TY + 0.035, 0.2); Q.fold = 1.05; L.fold = 0.12; sl = 40; }
      else { Q.to.set(peel.position.x + 0.03, peel.position.y + 0.045, peel.position.z + 0.95); L.to.set(peel.position.x - 0.02, peel.position.y + 0.045, peel.position.z + 0.62); L.fold = Q.fold = 1.05; sl = 40; }
      for (const h of mine) {
        h.p.lerp(h.to, Math.min(1, dt * sl)); if (h.p.distanceTo(h.to) > 1.2) h.p.copy(h.to);
        h.f += (h.fold - h.f) * Math.min(1, dt * 14);
        elbow.set(cp.x + h.s * (shown === 'holes' ? 0.46 : 0.32), cp.y - 0.66, cp.z - 0.16);
        fw.copy(h.p).sub(elbow).normalize(); wr.copy(h.p).addScaledVector(fw, -0.03); wr2.copy(h.p).addScaledVector(fw, -0.1);
        link(h.w, wr2, wr, 0.027); link(h.a, elbow, wr2, 0.055); h.a.scale.z = 0.05; elbow.copy(wr2).addScaledVector(fw, -0.035); link(h.c, elbow, wr2, 0.043);
        h.h.g.position.copy(h.p); fw.y *= 0.45; h.h.g.lookAt(tv.copy(h.p).add(fw)); h.h.fold(h.f);
        const vis = !st.done && intro < 0.5; h.h.g.visible = h.a.visible = h.w.visible = h.c.visible = vis;
      }

      // ---- האופים ----
      const a1 = t * 5.2, s1 = Math.sin(a1), y1 = Math.sin(t * 1.3) * 0.5; pin1.position.set(1.55, TY + 0.03, -0.35 + s1 * 0.07); pin1.rotation.set(0, y1, Math.PI / 2); d1.rotation.y = t * 0.5;
      const hx = (s) => [1.55 + s * 0.24 * Math.cos(y1), TY + 0.058, -0.35 + s1 * 0.07 - s * 0.24 * Math.sin(y1) - 0.02];
      B1.pose(tv1.set(...hx(1)), tv2.set(...hx(-1)), 0.24 + s1 * 0.05, [0.42, Math.sin(t * 0.7) * 0.12], 0.95, dt, 1.55, 0.9, -0.2);
      const a2 = Math.sin(t * 2.6), z2 = -0.35 + Math.round(Math.sin(t * 0.42) * 1.4) * 0.09; red2.position.set(0.12 + a2 * 0.24, TY + 0.052, red2.position.z + (z2 - red2.position.z) * Math.min(1, dt * 5)); red2W.rotation.z = -a2 * 6;
      B2.pose(tv1.set(0.34, TY + 0.02, -0.44), tv2.set(red2.position.x, TY + 0.2, red2.position.z - 0.13), 0.2, [0.45, a2 * 0.1], 0.85, dt, 0.12 + a2 * 0.15, 0.9, -0.25);
      // איש התנור: מוט ארוך עם מצה תלויה, נכנס לתנור ויוצא
      // כשהשליח ליד התנור הוא מחכה בצד
      away += ((view === 'oven' ? 0 : 1) - away) * Math.min(1, dt * 9);
      const c3 = (t * 0.16) % 1, in3 = ss(0.08, 0.3, c3) * (1 - ss(0.62, 0.82, c3)) * away, hxz = [G.lerp(-2.42, -2.6, in3), 1.26, G.lerp(-1.02, -0.86, in3)], tip = [G.lerp(-1.9 - away, -3.05, in3), G.lerp(1.62 + (1 - away) * 0.5, 1.3, in3), G.lerp(0.02 - (1 - away) * 0.3, -0.72, in3)];
      tv1.set(...hxz); tv2.set(...tip); fw.copy(tv2).sub(tv1).normalize(); elbow.copy(tv1).addScaledVector(fw, 0.95); wr2.copy(tv1).addScaledVector(fw, -0.4); link(pole, wr2, elbow, 1); pole.scale.y = elbow.distanceTo(wr2) / 2.1;
      drape.position.copy(elbow).addScaledVector(fw, -0.2); drape.rotation.set(0, Math.atan2(fw.x, fw.z), 0); drape.visible = c3 < 0.5 && in3 < 0.97 && away > 0.6;
      wr.copy(tv1).addScaledVector(fw, -0.2); B3.pose(wr3.copy(tv1).addScaledVector(fw, 0.12), wr4.copy(wr), 0.08 + in3 * 0.12, [0.05, -0.1 + in3 * 0.3], 1.05, dt, -3.1, 1.2, -1.0);
      if (B4) { const s4 = Math.sin(t * 4.4); db4.scale.set(1 + s4 * 0.08, 0.62 - s4 * 0.09, 1 - s4 * 0.04); B4.pose(tv1.set(2.93, TY + 0.13 - s4 * 0.02, -0.4), tv2.set(2.79, TY + 0.13 + s4 * 0.02, -0.4), 0.27 + s4 * 0.04, [0.38, Math.sin(t * 0.5) * 0.3], 0.5, dt, 2.86 - Math.max(0, Math.sin(t * 0.5)) * 1.2, 1.0 + Math.max(0, Math.sin(t * 0.5)) * 0.5, -0.3); }

      // ---- אש, אור, חלקיקים, שעון ----
      const fl = 0.82 + 0.1 * Math.sin(t * 11) + 0.08 * Math.sin(t * 17.3 + 1);
      fireL.intensity = 1.25 * fl * (view === 'oven' ? 1.15 : 1); halo.material.opacity = 0.2 * fl; backM.color.setRGB(0.78 * fl, 0.36 * fl, 0.13 * fl); inner.color.setScalar(0.72 + 0.32 * fl);
      for (const f of flames) { const q = f.userData; f.scale.set(q.s * (0.85 + 0.15 * Math.sin(t * 7 + q.p)), q.s * (0.72 + 0.3 * Math.abs(Math.sin(t * 5.3 + q.p * 2)) + 0.12 * Math.sin(t * 19 + q.p)), 1); f.rotation.y = Math.atan2(cp.x - fire.position.x, cp.z - fire.position.z); f.rotation.z = 0.12 * Math.sin(t * 4 + q.p); }
      if (Math.random() < dt * 4) emit(OX - 0.3, OY + 0.25, OZ - 0.7, 'spark', 1);
      for (const p of parts) if (p.s.visible) { p.l -= dt; if (p.l <= 0) { p.s.visible = false; continue; } const k = p.l / p.m; p.s.position.x += p.v[0] * dt; p.s.position.y += p.v[1] * dt; p.s.position.z += p.v[2] * dt; p.v[1] += (p.k === 'flour' ? -0.9 : 0) * dt; p.s.material.opacity = p.o * k * Math.min(1, (1 - k) * 8); p.s.scale.setScalar(p.z * (p.k === 'spark' ? 1 : 1.5 - k * 0.8)); }
      for (let i = 0; i < mo.length; i++) { const q = mo[i]; m4.compose(tv.set(q[0] + Math.sin(t * 0.21 + q[3]) * 0.25, q[1] + Math.sin(t * 0.17 + q[3] * 2) * 0.2, q[2] + Math.cos(t * 0.19 + q[3]) * 0.2), cam.quaternion, one); motes.setMatrixAt(i, m4); } motes.instanceMatrix.needsUpdate = true;
      handC.rotation.z = -Math.min(1, st.t / LIMIT) * Math.PI * 2;
      lamps.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.9 + i) * 0.012; });

      // ---- מצלמה ----
      if (intro > 0) intro -= dt;
      const V = CAMS[intro > 0.75 ? 'wide' : view], sp = 1 - Math.exp(-dt * (st.done ? 2.2 : intro > 0 ? 4.2 : 6.5));
      const asp = window.innerWidth / window.innerHeight; if (Math.abs(cam.aspect - asp) > 1e-3 || !cam.userData.ok) { cam.userData.ok = 1; cam.aspect = asp; cam.fov = asp < 1 ? 78 : 57; cam.updateProjectionMatrix(); }
      cp.lerp(V[0], sp); ct.lerp(V[1], sp);
      cam.position.set(cp.x + Math.sin(t * 0.6) * 0.012, cp.y + Math.sin(t * 0.83) * 0.008 - kick * 0.008, cp.z); cam.lookAt(ct); cam.updateMatrixWorld();
    }
    let away = 1, seed = 7, discDirty = -1, fly0heat = 0;
    const tv1 = V3(0, 0, 0), tv2 = V3(0, 0, 0), wr3 = V3(0, 0, 0), wr4 = V3(0, 0, 0);
    return { scene, camera: cam, reset, update, cams: CAMS, get waiting() { return waiting; } };
  };
})();
