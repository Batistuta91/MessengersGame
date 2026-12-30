// נהיגה מתוך הרכב: תא נהג לכל רכב סגור — הגה שמסתובב עם הידיים, לוח מחוונים עם מחט, מראה פנימית, מושבים וריפוד.
// נבנה בפעם הראשונה שנכנסים למבט גוף ראשון, ונראה רק בו. js/game.js שם את המצלמה ב־eye.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  // w/wt חצי רוחב בקו החלונות ובגג, base/top שמשה קדמית [y, z], belt אדן החלון, bp עמוד אמצעי, rear סוף התא
  const SPEC = {
    car: { w: 0.8, wt: 0.62, base: [0.93, 1.06], top: [1.36, 0.27], belt: 0.94, roof: 1.385, floor: 0.3, eye: [0.35, 1.17, -0.2], bp: -0.14, rear: -1.62, R: 0.18, max: 180, trim: '#2a2d32', seat: '#3b4048', wood: '#4a4f57' },
    taxi: { w: 0.8, wt: 0.63, base: [0.94, 1.08], top: [1.39, 0.33], belt: 0.95, roof: 1.415, floor: 0.32, eye: [0.35, 1.19, -0.16], bp: -0.14, rear: -1.6, R: 0.18, max: 180, trim: '#2b2a28', seat: '#4a3d30', wood: '#6b4a2a' },
    tank: { w: 1.06, wt: 0.98, base: [1.62, 2.72], top: [2.62, 2.24], belt: 1.72, roof: 2.78, floor: 0.75, eye: [0.52, 2.02, 1.62], bp: 1.3, rear: -2.9, R: 0.225, max: 120, trim: '#3a3f46', seat: '#27477c', wood: '#8d5c36', van: 1 },
    breslev: { w: 0.96, wt: 0.88, base: [1.44, 1.78], top: [2.16, 1.2], belt: 1.5, roof: 2.3, floor: 0.6, eye: [0.46, 1.83, 0.6], bp: 0.42, rear: -2.6, R: 0.215, max: 100, trim: '#4a4640', seat: '#5b6d8a', wood: '#b98a52', van: 2 },
  };
  G.makeCabin = function (type) {
    const S = SPEC[type], K = G.RIDE_KIT;
    if (!S || !K) return null;
    const { box, cyl, sph, rod, fuse } = K, P = [], add = (...a) => P.push(a), E = S.eye, both = (f) => { for (const s of [1, -1]) f(s); };
    const DK = '#1b1d20', LN = '#d8d5cc', group = new T.Group();
    const dz = E[2] + (S.van ? 0.7 : 0.66), by = S.base[0], depth = S.base[1] - dz;
    // ---------- לוח המחוונים ----------
    add(box(S.w * 2 - 0.04, 0.05, depth + 0.1), S.trim, 0, by - 0.035, dz + depth / 2);
    add(cyl(0.04, S.w * 2 - 0.05, 14), S.trim, 0, by - 0.05, dz - 0.04, 0, 0, Math.PI / 2);
    add(box(S.w * 2 - 0.06, 0.2, 0.07), S.trim, 0, by - 0.16, dz - 0.03, 0.18);
    add(box(S.w * 2 - 0.08, 0.035, 0.075), S.wood, 0, by - 0.2, dz - 0.055, 0.18);
    add(box(S.w * 2 - 0.06, 0.34, 0.2), DK, 0, by - 0.42, dz + 0.1);
    both((s) => add(box(0.13, 0.075, 0.02), '#0d0e10', s * (S.w - 0.13), by - 0.115, dz - 0.062, 0.18));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(box(0.12, 0.004, 0.012), '#4a4e54', s * (S.w - 0.13), by - 0.14 + i * 0.017, dz - 0.076 - i * -0.003, 0.18);
    // כיסוי מעל השעונים
    add(box(0.38, 0.022, 0.19), DK, E[0], by + 0.085, dz + 0.02, 0.1);
    both((s) => add(box(0.02, 0.12, 0.17), DK, E[0] + s * 0.18, by + 0.03, dz + 0.03));
    // קונסולה, מסך וידית הילוכים
    add(box(0.27, 0.17, 0.03), '#0c0d0f', 0, by + 0.035, dz - 0.03, 0.16);
    add(box(0.24, 0.3, 0.62), S.trim, 0, S.floor + 0.2, E[2] + 0.36);
    add(cyl(0.035, 0.05, 14), DK, 0, S.floor + 0.37, E[2] + 0.42); P.push(rod([0, S.floor + 0.37, E[2] + 0.42], [0, S.floor + 0.52, E[2] + 0.38], 0.011, '#c9ced3')); add(sph(0.032), DK, 0, S.floor + 0.54, E[2] + 0.375);
    for (let i = 0; i < 3; i++) add(cyl(0.021, 0.02, 16), '#c9ced3', -0.07 + i * 0.07, by - 0.115, dz - 0.082, Math.PI / 2 + 0.18);
    // ---------- מסגרת השמשה, גג ועמודים ----------
    both((s) => {
      P.push(rod([s * S.w, by - 0.02, S.base[1] - 0.04], [s * S.wt, S.top[0], S.top[1]], S.van ? 0.05 : 0.036, S.van ? S.trim : '#c9c6bd'));
      P.push(rod([s * S.wt, S.top[0], S.top[1]], [s * (S.wt + 0.01), S.roof - 0.03, S.rear + 0.3], 0.034, LN));
      add(box(0.05, S.roof - S.belt, S.van ? 0.13 : 0.1), LN, s * (S.w + S.wt) / 2, (S.roof + S.belt) / 2, S.bp, 0, 0, s * (S.w - S.wt) / (S.roof - S.belt));
      // סוכך שמש
      add(box(S.wt * 0.72, 0.018, 0.13), '#c4c0b4', s * S.wt * 0.5, S.roof - 0.045, S.top[1] - 0.09, 0.25);
    });
    add(box(S.wt * 2, 0.05, 0.08), LN, 0, S.top[0] + 0.015, S.top[1]);
    add(box(S.wt * 2 + 0.02, 0.025, S.top[1] - S.rear - 0.2), '#e4e1d8', 0, S.roof, (S.top[1] + S.rear + 0.2) / 2);
    add(box(0.16, 0.02, 0.1), '#f7f3e4', 0, S.roof - 0.02, E[2] + 0.18);
    // ---------- דלתות ----------
    const doorL = S.base[1] - 0.05 - S.bp;
    both((s) => {
      const z = S.bp + doorL / 2, h = S.belt - S.floor;
      add(box(0.06, h, doorL), S.trim, s * (S.w + 0.03), S.floor + h / 2, z);
      add(box(0.1, 0.035, doorL), DK, s * (S.w + 0.0), S.belt - 0.005, z);
      add(box(0.02, h * 0.42, doorL * 0.8), S.seat, s * (S.w - 0.008), S.belt - 0.09 - h * 0.21, z - 0.03);
      add(box(0.1, 0.05, 0.36), DK, s * (S.w - 0.05), S.belt - 0.24, E[2] + 0.12);
      add(box(0.02, 0.025, 0.11), '#c9ced3', s * (S.w - 0.02), S.belt - 0.11, E[2] + 0.36);
      add(cyl(0.075, 0.012, 22), '#111214', s * (S.w - 0.01), S.floor + 0.24, E[2] + 0.5, 0, 0, Math.PI / 2);
    });
    add(box(S.w * 2, 0.04, S.base[1] - S.rear), '#232527', 0, S.floor - 0.02, (S.base[1] + S.rear) / 2);
    // ---------- מושבים ----------
    const seat = (x, z, w) => {
      const y = E[1] - 0.72;
      add(box(w, 0.13, 0.48), S.seat, x, y, z + 0.06); add(box(w * 0.7, 0.02, 0.4), G.shade(S.seat, 0.12), x, y + 0.07, z + 0.07);
      add(box(w, 0.6, 0.12), S.seat, x, y + 0.34, z - 0.24, -0.16); add(box(w * 0.66, 0.5, 0.02), G.shade(S.seat, 0.12), x, y + 0.35, z - 0.172, -0.16);
      add(box(w * 0.5, 0.16, 0.08), S.seat, x, y + 0.74, z - 0.31, -0.1);
      add(box(w * 0.8, y - S.floor, 0.4), DK, x, (y + S.floor) / 2 - 0.03, z + 0.04);
    };
    seat(-E[0], E[2], 0.5);
    if (!S.van) {
      const y = E[1] - 0.72;
      add(box(1.24, 0.14, 0.46), S.seat, 0, y, -1.02); add(box(1.24, 0.56, 0.12), S.seat, 0, y + 0.33, -1.33, -0.24);
      both((s) => { add(box(0.24, 0.14, 0.07), S.seat, s * 0.36, y + 0.66, -1.42, -0.1); add(box(0.06, 0.44, 0.84), S.trim, s * (S.w + 0.03), S.belt - 0.22, -0.6); P.push(rod([s * S.wt, S.roof - 0.02, -0.78], [s * (S.w - 0.02), S.belt - 0.02, -1.5], 0.06, LN)); });
      add(box(1.4, 0.03, 0.36), DK, 0, S.belt - 0.01, -1.58);
    } else {
      // מאחור: ניידת — ספסלים, ארון ספרים, שולחן וחלונות
      const z0 = S.bp - 0.05, z1 = S.rear, L = z0 - z1, zc = (z0 + z1) / 2, wy = S.van === 1 ? 2.2 : S.belt;
      both((s) => {
        add(box(0.05, wy - S.floor, L), '#ece7da', s * (S.w + 0.02), (wy + S.floor) / 2, zc);
        add(box(0.05, 0.03, L), S.wood, s * S.w, wy, zc);
        add(box(0.05, S.roof - wy - 0.34, L), '#ece7da', s * (S.wt + 0.03), S.roof - (S.roof - wy - 0.34) / 2, zc);
        for (let i = 0; i <= 3; i++) add(box(0.05, S.roof - wy, 0.12), '#ece7da', s * (S.wt + 0.04), (S.roof + wy) / 2, z0 - (L * i) / 3);
        add(box(0.4, 0.4, L * 0.55), S.wood, s * (S.w - 0.22), S.floor + 0.2, z1 + L * 0.36); add(box(0.42, 0.08, L * 0.55), S.seat, s * (S.w - 0.22), S.floor + 0.44, z1 + L * 0.36);
      });
      add(box(S.w * 2, S.roof - S.floor, 0.05), '#ece7da', 0, (S.roof + S.floor) / 2, z1);
      const r = G.rng(77), COL = ['#5b1f1c', '#1f3a5a', '#24503a', '#c9b48a', '#6b4a1e'];
      for (let j = 0; j < 3; j++) { const y = S.floor + 0.62 + j * 0.36; if (y > S.roof - 0.35) break; add(box(1.2, 0.03, 0.2), S.wood, 0, y, z1 + 0.13); for (let x = -0.56; x < 0.55; ) { const w = 0.03 + r() * 0.03; add(box(w - 0.004, 0.2 + r() * 0.08, 0.15), COL[(r() * 5) | 0], x + w / 2, y + 0.14, z1 + 0.12); x += w; } }
      add(box(0.5, 0.03, 0.7), S.wood, 0, S.floor + 0.62, z1 + L * 0.36); add(cyl(0.03, 0.6, 10), '#c9ced3', 0, S.floor + 0.31, z1 + L * 0.36);
    }
    const body = new T.Mesh(fuse(P), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    group.add(body);

    // ---------- שעונים ----------
    const tex = G.canvasTex(256, 96, (g, w, h) => {
      g.fillStyle = '#0a0c0f'; g.fillRect(0, 0, w, h);
      const dial = (x, r, n, lab, f) => {
        g.strokeStyle = '#aab4c2'; g.lineWidth = 1.4; g.beginPath(); g.arc(x, 50, r, 0, 7); g.stroke();
        g.fillStyle = '#e9eef5'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let i = 0; i <= n * 2; i++) { const a = (-225 + (270 * i) / (n * 2)) * (Math.PI / 180), q = i % 2 ? 4 : 7; g.lineWidth = i % 2 ? 0.9 : 1.8; g.strokeStyle = '#e9eef5'; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.95, 50 + Math.sin(a) * r * 0.95); g.lineTo(x + Math.cos(a) * (r * 0.95 - q), 50 + Math.sin(a) * (r * 0.95 - q)); g.stroke(); if (!(i % 2)) { g.font = 'bold 8.5px Arial'; g.fillText(f(i / 2), x + Math.cos(a) * r * 0.66, 50 + Math.sin(a) * r * 0.66); } }
        g.font = '7px Arial'; g.fillStyle = '#8fa0b5'; g.fillText(lab, x, 50 + r * 0.45);
      };
      dial(78, 41, 6, 'km/h', (i) => (S.max / 6) * i);
      dial(186, 35, 4, '×1000', (i) => i * 1.5);
      g.fillStyle = '#35d07f'; g.fillRect(124, 82, 9, 3); g.fillStyle = '#ffb52a'; g.fillRect(137, 82, 9, 3);
    });
    const cl = new T.Group();
    cl.position.set(E[0], by + 0.028, dz - 0.03);
    // פונים אל העיניים
    cl.rotation.set(0.3, Math.PI, 0, 'YXZ');
    cl.rotation.x = -0.28;
    const face = new T.Mesh(new T.PlaneGeometry(0.33, 0.124), new T.MeshBasicMaterial({ map: tex }));
    cl.add(face);
    const nm = new T.MeshBasicMaterial({ color: 0xff4a2a }), needle = (x, l) => { const q = new T.Group(), m = new T.Mesh(box(0.0032, l, 0.002), nm); m.position.y = l * 0.42; q.add(m); const c = new T.Mesh(cyl(0.007, 0.004, 14), new T.MeshBasicMaterial({ color: 0x24282e })); c.rotation.x = Math.PI / 2; q.add(c); q.position.set(x, -0.003, 0.003); cl.add(q); return q; };
    const n1 = needle((78 / 256 - 0.5) * 0.33, 0.05), n2 = needle((186 / 256 - 0.5) * 0.33, 0.042);
    group.add(cl);
    // מסך הרדיו
    const scr = new T.Mesh(new T.PlaneGeometry(0.235, 0.135), new T.MeshBasicMaterial({ map: G.canvasTex(188, 108, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#16305e'); q.addColorStop(1, '#0b1730'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.direction = 'rtl'; g.textAlign = 'center'; g.fillStyle = '#ffd23f'; g.font = 'bold 21px Rubik, Arial'; g.fillText(type === 'breslev' ? 'נ נח נחמ נחמן' : type === 'taxi' ? 'מונית' : 'רדיו קול חב״ד', w / 2, 38); g.fillStyle = '#cfe0ff'; g.font = '13px Rubik, Arial'; g.fillText('♪ ♫ ♪', w / 2, 62); g.fillStyle = '#2f5fae'; for (let i = 0; i < 16; i++) g.fillRect(18 + i * 9.6, 96 - (5 + ((i * 7) % 5) * 4), 6, 5 + ((i * 7) % 5) * 4); }) }));
    scr.position.set(0, by + 0.0375, dz - 0.0465);
    scr.rotation.set(0.16, Math.PI, 0);
    group.add(scr);

    // ---------- מראה פנימית: תמונה אמיתית מאחור (js/game.js) ----------
    const mu = { map: { value: null, rt: true }, on: { value: 0 }, sky: G.STREET ? G.STREET.U.uHor : { value: new T.Color('#a9c6d8') } };
    const mg = new T.Group(), gl = new T.PlaneGeometry(0.235, 0.066), uv = gl.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), 0.2 + uv.getY(i) * 0.6);
    const mir = new T.Mesh(gl, new T.ShaderMaterial({
      uniforms: mu,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform float on; uniform vec3 sky; varying vec2 vUv; void main(){ vec3 c = mix(sky * (0.45 + 0.5 * vUv.y), texture2D(map, vUv).rgb * 0.92, on); gl_FragColor = vec4(c, 1.0); }',
    }));
    mir.position.z = 0.012;
    const mb = new T.Mesh(fuse([[box(0.255, 0.084, 0.02), DK], [cyl(0.009, 0.09, 8), DK, 0, 0.06, -0.02, -0.4]]), new T.MeshLambertMaterial({ vertexColors: true }));
    mg.add(mb, mir);
    mg.position.set(0, S.top[0] - (S.van ? 0.13 : 0.075), S.top[1] + (S.van ? 0.0 : 0.02));
    group.add(mg);
    mg.lookAt(E[0], E[1], E[2]);

    // ---------- הגה וידיים ----------
    const col = new T.Group(), wh = new T.Group(), R = S.R;
    col.position.set(E[0], E[1] - (S.van ? 0.36 : 0.35), E[2] + (S.van ? 0.47 : 0.45));
    col.rotation.x = S.van ? 0.75 : 0.42; // נוטה אל הנהג; ציר ההגה = z מקומי
    group.add(col);
    col.add(wh);
    const Q = [[new T.TorusGeometry(R, 0.0135, 12, 44), '#16181b'], [new T.SphereGeometry(0.058, 18, 12), '#24272c', 0, -0.008, 0, 0, 0, 0, 1.1, 0.95, 0.42], [cyl(0.018, 0.006, 18), '#c9ced3', 0, -0.006, -0.025, Math.PI / 2]];
    for (const a of [0.06, Math.PI - 0.06, -Math.PI / 2]) { const c = Math.cos(a), s = Math.sin(a); Q.push(rod([c * 0.045, s * 0.045, 0], [c * R * 0.97, s * R * 0.97, 0], 0.0105, '#33373d')); }
    const wm = new T.Mesh(fuse(Q), new T.MeshPhongMaterial({ vertexColors: true, shininess: 40, specular: 0x333333 }));
    wh.add(wm);
    const stem = new T.Mesh(cyl(0.028, 0.3, 14), new T.MeshLambertMaterial({ color: 0x1b1d20 })); stem.rotation.x = Math.PI / 2; stem.position.z = 0.16; col.add(stem);
    // כף יד אוחזת: אגודל, אצבעות סביב החישוק
    const skin = '#dfae8b', handG = (s) => {
      // הכף מבחוץ, האצבעות מקיפות את החישוק מאחור, והאגודל לאורכו בצד הנהג
      const L = [[sph(1), skin, s * 0.017, -0.004, -0.012, 0, 0, s * 0.12, 0.021, 0.043, 0.02], [sph(1), skin, s * 0.013, -0.034, -0.022, 0, 0, 0, 0.022, 0.024, 0.02]];
      for (let i = 0; i < 4; i++) {
        const y = 0.031 - i * 0.0195, r = 0.0098 - (i === 3 ? 0.0014 : 0), a = [s * 0.031, y, 0.002], b = [s * 0.012, y + 0.002, 0.026], c = [-s * 0.014, y + 0.002, 0.02], d = [-s * 0.022, y, 0.001];
        L.push(rod(a, b, r, skin), rod(b, c, r * 0.95, skin), rod(c, d, r * 0.88, skin));
        for (const [p, k] of [[a, 1.12], [b, 1], [c, 0.95], [d, 0.88]]) L.push([sph(r * k), p === a ? '#d8a27f' : skin, ...p]);
      }
      const t0 = [s * 0.006, -0.006, -0.026], t1 = [-s * 0.006, 0.024, -0.025], t2 = [-s * 0.01, 0.05, -0.019];
      L.push(rod(t0, t1, 0.0122, skin), rod(t1, t2, 0.0106, skin), [sph(0.0125), skin, ...t1], [sph(0.0104), skin, ...t2], [sph(1), '#f0cdb4', -s * 0.0105, 0.053, -0.0265, 0, 0, 0, 0.0062, 0.0076, 0.003]);
      return fuse(L);
    };
    const hm = new T.MeshLambertMaterial({ vertexColors: true }), sleeve = new T.MeshLambertMaterial({ color: 0x1b1c20 }), cuffM = new T.MeshLambertMaterial({ color: 0xf2f2ee });
    const arms = [1, -1].map((s) => {
      const h = new T.Mesh(handG(s), hm), a = new T.Mesh(cyl(1, 1, 16, 0.78), sleeve), c = new T.Mesh(cyl(1, 1, 16), cuffM);
      const an = s > 0 ? 0.28 : Math.PI - 0.28;
      h.position.set(Math.cos(an) * R, Math.sin(an) * R, 0);
      wh.add(h);
      group.add(a, c);
      return { s, h, a, c, el: new T.Vector3(E[0] + s * 0.3, E[1] - 0.6, E[2] + 0.02) };
    });
    group.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = false; } });
    const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
    // קטע גליל בין שתי נקודות
    const link = (m, a, b, r) => { v3.copy(b).sub(a); const l = v3.length() || 1e-3; m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, v3.multiplyScalar(1 / l)); m.scale.set(r, l, r); };
    let turn = 0, sp = 0, rp = 0;
    if (G.WX) group.add(G.WX.glass(S.base, S.top, S.w, S.wt));
    group.visible = false;
    return {
      group, eye: new T.Vector3(E[0], E[1], E[2]), mirrors: mu, dry: S.van ? 2.4 : 1.7,
      update(dt, v) {
        const k = 1 - Math.exp(-9 * dt);
        turn += (G.clamp(v.steer || 0, -1, 1) * 1.15 - turn) * k;
        wh.rotation.z = -turn;
        sp += (Math.abs(v.v) * 3.6 - sp) * k;
        const gear = (Math.abs(v.v) % 8) / 8, want = Math.abs(v.v) < 0.3 ? 0.8 : 1.2 + gear * 2.6 + Math.max(0, v.thr || 0) * 0.5;
        rp += (want - rp) * (1 - Math.exp(-5 * dt));
        // סולם השעון: 270 מעלות, מתחיל למטה משמאל
        const rot = (f) => ((135 - 270 * G.clamp(f, 0, 1)) * Math.PI) / 180;
        n1.rotation.z = rot(sp / S.max);
        n2.rotation.z = rot(rp / 6);
        col.updateMatrix(); wh.updateMatrix();
        for (const a of arms) {
          v1.copy(a.h.position); v1.z -= 0.03; v1.y -= 0.012; v1.applyMatrix4(wh.matrix).applyMatrix4(col.matrix);
          v2.copy(a.el).sub(v1).normalize();
          const w1 = v2.clone().multiplyScalar(0.05).add(v1), w2 = v2.clone().multiplyScalar(0.085).add(v1);
          link(a.c, v1, w2, 0.03);
          link(a.a, a.el, w1.addScaledVector(v2, 0.018), 0.046);
        }
      },
    };
  };
})();
