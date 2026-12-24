// מודלים פשוטים בסגנון low-poly: אנשים, טנק המבצעים ומכוניות חונות
(function () {
  'use strict';
  const G = window.G, T = THREE;

  const geoCache = {};
  function bgeo(w, h, d) {
    const k = w + '_' + h + '_' + d;
    return geoCache[k] || (geoCache[k] = new T.BoxGeometry(w, h, d));
  }
  const matCache = {};
  function lmat(c) {
    return matCache[c] || (matCache[c] = new T.MeshLambertMaterial({ color: c }));
  }
  function box(parent, w, h, d, c, x, y, z) {
    const m = new T.Mesh(bgeo(w, h, d), typeof c === 'number' ? lmat(c) : c);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  G.box = box;
  G.lmat = lmat;

  // דמות: כל איבר מאוחד לרשת אחת עם צבעי קודקודים (6 קריאות ציור לדמות במקום ~40)
  const personMat = new T.MeshLambertMaterial({ vertexColors: true });
  const geoMemo = new Map();
  function limb(parts) {
    const key = JSON.stringify(parts);
    let geo = geoMemo.get(key);
    if (!geo) geoMemo.set(key, (geo = G.mergeParts(parts)));
    const m = new T.Mesh(geo, personMat);
    m.castShadow = true;
    return m;
  }

  G.makePerson = function (o) {
    o = o || {};
    const g = new T.Group();
    const skin = o.skin !== undefined ? o.skin : 0xf1c9a0;
    const pants = o.pants !== undefined ? o.pants : 0x333333;
    const shirt = o.shirt !== undefined ? o.shirt : 0xffffff;
    const top = o.jacket !== undefined ? o.jacket : shirt;
    const shoes = o.shoes !== undefined ? o.shoes : 0x1c1c1c;
    const longSleeve = o.jacket !== undefined;
    const cyl = (r, r2, h, x, y, z, c, seg, extra) => Object.assign({ g: 'cyl', r, r2, h, x, y, z, c, seg: seg || 8 }, extra || {});
    const bx = (w, h, d, x, y, z, c, extra) => Object.assign({ w, h, d, x, y, z, c }, extra || {});
    const sph = (r, x, y, z, c, sx, sy, sz, hemi) => ({ g: 'sph', r, x, y, z, c, sx: sx || 1, sy: sy || 1, sz: sz || 1, hemi: !!hemi });

    // רגליים
    const legParts = [];
    if (o.shorts) {
      legParts.push(cyl(0.095, 0.085, 0.4, 0, -0.2, 0, pants));
      legParts.push(cyl(0.065, 0.055, 0.46, 0, -0.62, 0, skin));
    } else legParts.push(cyl(0.09, 0.07, 0.86, 0, -0.43, 0, pants));
    legParts.push(bx(0.13, 0.09, 0.27, 0, -0.87, 0.05, shoes));
    const legL = new T.Group(), legR = new T.Group();
    legL.position.set(-0.11, 0.92, 0);
    legR.position.set(0.11, 0.92, 0);
    legL.add(limb(legParts));
    legR.add(limb(legParts));
    g.add(legL, legR);

    // גוף: אגן, פלג גוף, חזה, צוואר ואביזרים
    const tp = [
      bx(0.36, 0.2, 0.22, 0, 0.95, 0, pants),
      cyl(0.21, 0.17, 0.62, 0, 1.33, 0, top, 10, { sz: 0.62 }),
      sph(0.21, 0, 1.6, 0, top, 1, 0.35, 0.62, true),
      cyl(0.05, 0.055, 0.12, 0, 1.68, 0, skin),
    ];
    if (o.jacket !== undefined) tp.push(bx(0.11, 0.5, 0.02, 0, 1.36, 0.135, shirt));
    if (o.apron !== undefined) tp.push(bx(0.32, 0.6, 0.02, 0, 1.12, 0.14, o.apron));
    if (o.tzitzit) tp.push(bx(0.02, 0.32, 0.02, -0.17, 0.78, 0.08, 0xffffff), bx(0.02, 0.32, 0.02, 0.17, 0.78, 0.08, 0xffffff));
    if (o.backpack !== undefined) tp.push(bx(0.34, 0.42, 0.16, 0, 1.33, -0.2, o.backpack));
    const torso = limb(tp);
    g.add(torso);

    // ידיים
    const armParts = (right) => {
      const a = [cyl(0.058, 0.05, 0.34, 0, -0.17, 0, top), cyl(0.048, 0.042, 0.3, 0, -0.47, 0, longSleeve ? top : skin), sph(0.047, 0, -0.65, 0.01, skin, 0.9, 1.1, 0.8)];
      if (right && o.phone) a.push(bx(0.05, 0.13, 0.08, 0, -0.68, 0.06, 0x111111));
      return a;
    };
    const armL = new T.Group(), armR = new T.Group();
    armL.position.set(-0.25, 1.58, 0);
    armR.position.set(0.25, 1.58, 0);
    armL.add(limb(armParts(false)));
    armR.add(limb(armParts(true)));
    g.add(armL, armR);

    // ראש: פנים, שיער, זקן וכובע
    const brow = o.hair !== undefined ? o.hair : o.beard !== undefined ? o.beard : 0x3a2a1a;
    const hp = [
      sph(0.115, 0, 0, 0, skin, 1, 1.15, 1.05),
      bx(0.03, 0.05, 0.05, 0, -0.01, 0.12, skin),
      bx(0.03, 0.05, 0.03, -0.115, 0, 0, skin),
      bx(0.03, 0.05, 0.03, 0.115, 0, 0, skin),
      ...(G.SMOOTH
        ? [
            // מראה חלק: עיניים ״מצוירות״ — לבן ואישון
            sph(0.026, -0.042, 0.022, 0.104, 0xffffff, 1, 1.15, 0.5),
            sph(0.026, 0.042, 0.022, 0.104, 0xffffff, 1, 1.15, 0.5),
            sph(0.014, -0.04, 0.02, 0.118, 0x1a1a1a, 1, 1.2, 0.5),
            sph(0.014, 0.04, 0.02, 0.118, 0x1a1a1a, 1, 1.2, 0.5),
          ]
        : [bx(0.028, 0.022, 0.01, -0.042, 0.025, 0.112, 0x1a1a1a), bx(0.028, 0.022, 0.01, 0.042, 0.025, 0.112, 0x1a1a1a)]),
      bx(0.04, 0.01, 0.01, -0.042, 0.052, 0.114, brow),
      bx(0.04, 0.01, 0.01, 0.042, 0.052, 0.114, brow),
      bx(0.04, 0.008, 0.01, 0, -0.06, 0.112, 0x9a4a3a),
    ];
    if (o.hair !== undefined) hp.push(sph(0.123, 0, 0.015, -0.005, o.hair, 1, 1.15, 1.07, true), bx(0.2, 0.12, 0.05, 0, -0.02, -0.1, o.hair));
    if (o.beard !== undefined) hp.push(sph(0.1, 0, -0.085, 0.045, o.beard, 1.05, 0.95, 0.75), bx(0.04, 0.1, 0.12, -0.1, -0.03, 0.01, o.beard), bx(0.04, 0.1, 0.12, 0.1, -0.03, 0.01, o.beard));
    if (o.hat === 'fedora') hp.push(cyl(0.21, 0.21, 0.02, 0, 0.1, 0, 0x111111, 14), cyl(0.115, 0.13, 0.15, 0, 0.18, 0, 0x151515, 12), cyl(0.131, 0.131, 0.035, 0, 0.125, 0, 0x2c2c2c, 12));
    if (o.kippah !== undefined) hp.push(cyl(0.07, 0.075, 0.02, 0, 0.13, -0.03, o.kippah, 10));
    if (o.cap !== undefined) hp.push(sph(0.125, 0, 0.03, 0, o.cap, 1, 0.9, 1.05, true), bx(0.16, 0.02, 0.12, 0, 0.04, 0.15, o.cap));
    if (o.headphones)
      hp.push(
        bx(0.27, 0.025, 0.04, 0, o.cap !== undefined ? 0.15 : 0.14, 0, 0x222222),
        cyl(0.05, 0.05, 0.04, -0.13, 0, 0, 0xe74c3c, 10, { rz: Math.PI / 2 }),
        cyl(0.05, 0.05, 0.04, 0.13, 0, 0, 0xe74c3c, 10, { rz: Math.PI / 2 })
      );
    const head = new T.Group();
    head.position.set(0, 1.85, 0);
    // מראה חלק: ראש מעט גדול יותר — סגנון מצויר
    if (G.SMOOTH) {
      head.scale.setScalar(1.25);
      head.position.y = 1.88;
    }
    head.add(limb(hp));
    g.add(head);
    // js/crowd.js מצייר את האדם בגוף המעוגל במקום החלקים האלה (חוץ מב״דמויות: קלאסיות״)
    const p = { group: g, legL, legR, armL, armR, head, torso, parts: [legL.children[0], legR.children[0], torso, armL.children[0], armR.children[0], head.children[0]], look: o, id: G.persons.length, bob: 0, real: null };
    G.persons.push(p);
    return p;
  };
  G.persons = [];

  // מחזיר את גובה הקפיצה הקטנה של ההליכה
  G.animatePerson = function (p, phase, amt) {
    const s = Math.sin(phase) * 0.6 * amt;
    p.legL.rotation.x = s;
    p.legR.rotation.x = -s;
    p.armL.rotation.x = -s * 0.75;
    p.armR.rotation.x = s * 0.75;
    p.armL.rotation.z = -0.06;
    p.armR.rotation.z = 0.06;
    p.head.rotation.z = 0;
    p.torso.rotation.y = s * 0.12;
    return (p.bob = Math.abs(Math.cos(phase)) * 0.05 * amt);
  };

  // טנק המבצעים: js/van.js
  // הניידת של ברסלב: ואן לבן, רמקול ענק על גגון עץ, שלט צהוב ״נ נח נחמ נחמן מאומן״
  G.makeBreslevVan = function () {
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    const FONT = '"Rubik", "Arial Hebrew", Arial, sans-serif';
    const NA = 'נ נח נחמ נחמן מאומן';
    const lam = (o) => new T.MeshLambertMaterial(o);
    const side = (flip) => G.canvasTex(512, 200, (c, w, h) => {
      c.fillStyle = '#f7f7f2';
      c.fillRect(0, 0, w, h);
      // חלונות (בצד הקדמי של הוואן)
      c.fillStyle = '#26303b';
      const wx = flip ? w * 0.7 : w * 0.06;
      c.fillRect(wx, h * 0.08, w * 0.24, h * 0.3);
      c.font = '900 50px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.direction = 'rtl';
      c.fillStyle = '#111';
      c.fillText(NA, w * 0.5, h * 0.62);
      c.fillStyle = '#c9a227';
      c.font = '700 20px ' + FONT;
      c.fillText('שמחה גדולה להיות תמיד בשמחה', w * 0.5, h * 0.86);
    }, false, true);
    const rearTex = G.canvasTex(256, 220, (c, w, h) => {
      c.fillStyle = '#f7f7f2';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1d232b';
      c.fillRect(w * 0.06, h * 0.06, w * 0.41, h * 0.45);
      c.fillRect(w * 0.53, h * 0.06, w * 0.41, h * 0.45);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.direction = 'rtl';
      c.fillStyle = '#ffd200';
      c.font = '900 20px ' + FONT;
      c.fillText('נ נח נחמ', w * 0.735, h * 0.2);
      c.fillText('נחמן מאומן', w * 0.735, h * 0.34);
      c.fillStyle = '#e03b2f';
      c.fillText('נ נח נחמ', w * 0.265, h * 0.2);
      c.fillText('נחמן מאומן', w * 0.265, h * 0.34);
      // פסים אדום-צהוב בתחתית
      for (let i = 0; i < 12; i++) {
        c.fillStyle = i % 2 ? '#ffd200' : '#d62828';
        c.beginPath();
        c.moveTo(i * 24, h);
        c.lineTo(i * 24 + 24, h);
        c.lineTo(i * 24 + 44, h * 0.88);
        c.lineTo(i * 24 + 20, h * 0.88);
        c.fill();
      }
      c.fillStyle = '#ffd200';
      c.fillRect(w * 0.36, h * 0.62, w * 0.28, h * 0.1);
      c.fillStyle = '#111';
      c.font = 'bold 16px Arial';
      c.fillText('69-024-50', w * 0.5, h * 0.675);
    }, false, true);
    const W = 2.1, L = 5.4, Y0 = 0.5, Y1 = 2.55;
    const white = lam({ color: 0xf7f7f2 });
    // גוף + מכסה מנוע נמוך
    const main = new T.Mesh(new T.BoxGeometry(W, Y1 - Y0, L - 1.0), white);
    main.position.set(0, (Y0 + Y1) / 2, -0.5);
    const hood = new T.Mesh(new T.BoxGeometry(W, 0.85, 1.0), white);
    hood.position.set(0, Y0 + 0.42, L / 2 - 0.5);
    const glassMat = lam({ color: 0x26303b });
    const ws = new T.Mesh(new T.PlaneGeometry(W - 0.2, 0.95), glassMat);
    ws.position.set(0, Y0 + 1.35, L / 2 - 0.98);
    ws.rotation.x = -0.35;
    const wsBlock = new T.Mesh(new T.BoxGeometry(W, 1.15, 0.5), white);
    wsBlock.position.set(0, Y0 + 1.42, L / 2 - 1.25);
    for (const m of [main, hood, wsBlock]) m.castShadow = m.receiveShadow = true;
    body.add(main, hood, wsBlock, ws);
    const pR = new T.Mesh(new T.PlaneGeometry(L - 1.02, Y1 - Y0 - 0.02), lam({ map: side(false) }));
    pR.position.set(W / 2 + 0.01, (Y0 + Y1) / 2, -0.5);
    pR.rotation.y = Math.PI / 2;
    const pL = new T.Mesh(new T.PlaneGeometry(L - 1.02, Y1 - Y0 - 0.02), lam({ map: side(true) }));
    pL.position.set(-W / 2 - 0.01, (Y0 + Y1) / 2, -0.5);
    pL.rotation.y = -Math.PI / 2;
    const pB = new T.Mesh(new T.PlaneGeometry(W - 0.02, Y1 - Y0 - 0.02), lam({ map: rearTex }));
    pB.position.set(0, (Y0 + Y1) / 2, -0.5 - (L - 1.0) / 2 - 0.01);
    pB.rotation.y = Math.PI;
    body.add(pR, pL, pB);
    // פנסים, פגושים, גריל
    const lightMat = new T.MeshBasicMaterial({ color: 0xfff1c4 });
    box(body, 0.36, 0.2, 0.05, lightMat, -0.72, Y0 + 0.55, L / 2 + 0.01);
    box(body, 0.36, 0.2, 0.05, lightMat, 0.72, Y0 + 0.55, L / 2 + 0.01);
    box(body, 0.9, 0.3, 0.05, 0x9a9a9a, 0, Y0 + 0.55, L / 2 + 0.01);
    box(body, W + 0.06, 0.2, 0.16, 0x8a8a8a, 0, Y0 + 0.1, L / 2 + 0.05);
    box(body, W + 0.06, 0.2, 0.16, 0x8a8a8a, 0, Y0 + 0.1, -L / 2 - 0.05);
    const tail = new T.MeshBasicMaterial({ color: 0xd62828 });
    box(body, 0.22, 0.5, 0.06, tail, -0.95, Y0 + 0.75, -L / 2 - 0.02);
    box(body, 0.22, 0.5, 0.06, tail, 0.95, Y0 + 0.75, -L / 2 - 0.02);
    for (const sd of [1, -1]) {
      box(body, 0.08, 0.32, 0.22, 0x1a1a1a, sd * (W / 2 + 0.16), Y0 + 1.3, L / 2 - 1.1);
      const dw = new T.Mesh(new T.PlaneGeometry(0.75, 0.55), glassMat);
      dw.position.set(sd * (W / 2 + 0.015), Y0 + 1.45, L / 2 - 1.35);
      dw.rotation.y = (sd * Math.PI) / 2;
      body.add(dw);
    }
    // סולם מאחור
    for (const x of [-0.45, -0.15]) box(body, 0.05, 1.9, 0.05, 0xbfbfbf, x, Y0 + 1.0, -L / 2 - 0.12);
    for (let i = 0; i < 6; i++) box(body, 0.32, 0.04, 0.04, 0xbfbfbf, -0.3, Y0 + 0.2 + i * 0.32, -L / 2 - 0.12);
    // גגון עץ, מעקה, רמקול ענק ושלט צהוב
    box(body, W - 0.1, 0.1, L - 1.6, 0x8b5a2b, 0, Y1 + 0.22, -0.7);
    for (const x of [-0.9, 0.9]) for (const z of [-2.6, -0.7, 1.2]) box(body, 0.06, 0.24, 0.06, 0xbfbfbf, x, Y1 + 0.1, z);
    for (const x of [-0.98, 0.98]) box(body, 0.05, 0.05, L - 1.6, 0xbfbfbf, x, Y1 + 0.5, -0.7);
    const spk = box(body, 1.05, 0.95, 0.75, 0xdedbd2, 0, Y1 + 0.75, -2.3);
    const cone = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.06, 16), lam({ color: 0x2b2b2b }));
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0.1, Y1 + 0.72, -2.3 - 0.39);
    const dust = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.07, 10), lam({ color: 0x3b5bdb }));
    dust.rotation.x = Math.PI / 2;
    dust.position.set(0.1, Y1 + 0.72, -2.3 - 0.41);
    body.add(cone, dust);
    const signTex = G.canvasTex(512, 64, (c, w, h) => {
      c.fillStyle = '#ffd200';
      c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c9a227';
      c.lineWidth = 4;
      c.strokeRect(2, 2, w - 4, h - 4);
      c.fillStyle = '#111';
      c.font = '900 40px ' + FONT;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.direction = 'rtl';
      c.fillText(NA, w / 2, h / 2 + 2);
    }, false, true);
    const signMat = lam({ map: signTex, side: T.DoubleSide });
    const sign = new T.Mesh(new T.PlaneGeometry(3.4, 0.5), signMat);
    sign.position.set(0, Y1 + 0.62, 0.0);
    sign.rotation.y = Math.PI / 2;
    body.add(sign);
    box(body, 0.04, 0.56, 3.45, 0xc9a227, 0, Y1 + 0.62, 0.0);
    const wheels = [];
    const wGeo = new T.CylinderGeometry(0.4, 0.4, 0.3, 12);
    for (const [x, z] of [[-0.95, 1.75], [0.95, 1.75], [-0.95, -1.75], [0.95, -1.75]]) {
      const w = new T.Mesh(wGeo, lmat(0x1e1e1e));
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.4, z);
      w.castShadow = true;
      g.add(w);
      wheels.push(w);
    }
    return { group: g, body, wheels, lightMat, speaker: spk };
  };
  // קטנוע (קורקינט ממונע עירוני)
  G.makeScooter = function (color) {
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    const bar0 = new T.Group();
    bar0.position.z = 0.55;
    body.add(bar0);
    box(body, 0.42, 0.12, 1.05, 0x2a2a2a, 0, 0.32, -0.05);
    box(body, 0.44, 0.45, 0.62, color, 0, 0.6, -0.3);
    box(body, 0.38, 0.12, 0.62, 0x1a1a1a, 0, 0.88, -0.28);
    box(body, 0.42, 0.55, 0.16, color, 0, 0.62, 0.42);
    const col = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 0.75, 6), lmat(0x555555));
    col.position.set(0, 0.9, -0.05);
    col.rotation.x = -0.25;
    col.castShadow = true;
    bar0.add(col);
    box(bar0, 0.62, 0.05, 0.05, 0x222222, 0, 1.25, 0.03);
    box(bar0, 0.16, 0.1, 0.06, 0xfff1c4, 0, 1.08, 0.07);
    box(body, 0.36, 0.3, 0.32, 0x2a2a2a, 0, 1.0, -0.62);
    const wheels = [];
    for (const z of [0.55, -0.55]) {
      const w = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.12, 12), lmat(0x1a1a1a));
      w.rotation.z = Math.PI / 2;
      w.position.set(0, 0.24, z);
      w.castShadow = true;
      (z > 0 ? bar0 : body).add(w); // הגלגלים נוטים עם הגוף, והקדמי פונה עם הכידון
      if (z > 0) w.position.z = 0;
      wheels.push(w);
    }
    return { group: g, body, wheels, bar: bar0 };
  };

  // אופניים
  G.makeBike = function (color) {
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    const bar0 = new T.Group();
    bar0.position.z = 0.52;
    body.add(bar0);
    const wheels = [];
    for (const z of [0.52, -0.52]) {
      const w = new T.Mesh(new T.TorusGeometry(0.32, 0.035, 6, 18), lmat(0x1a1a1a));
      w.rotation.y = Math.PI / 2;
      w.position.set(0, 0.34, z);
      w.castShadow = true;
      (z > 0 ? bar0 : body).add(w); // הגלגלים נוטים עם הגוף, והקדמי פונה עם הכידון
      if (z > 0) w.position.z = 0;
      wheels.push(w);
    }
    const bar = (len, x, y, z, rx, c, to) => {
      const m = new T.Mesh(new T.CylinderGeometry(0.025, 0.025, len, 5), lmat(c || color));
      m.position.set(x, y, z);
      m.rotation.x = rx;
      m.castShadow = true;
      (to || body).add(m);
    };
    bar(0.8, 0, 0.62, 0.05, Math.PI / 2 - 0.25);
    bar(0.55, 0, 0.55, -0.32, 0.5);
    bar(0.55, 0, 0.55, -0.1, -0.35, null, bar0);
    bar(0.42, 0, 0.6, -0.12, 0);
    box(body, 0.14, 0.05, 0.26, 0x1a1a1a, 0, 0.92, -0.18);
    box(bar0, 0.5, 0.04, 0.04, 0x333333, 0, 1.0, -0.02);
    box(body, 0.1, 0.1, 0.1, 0x333333, 0, 0.36, 0);
    return { group: g, body, wheels, bar: bar0 };
  };

  // מכונית לנהיגה (עם גוף וגלגלים נפרדים לאנימציה)
  G.makeDriveCar = function (color, model) {
    // מודל אמיתי (אם נטען), אחרת — הקופסאות הישנות
    if (G.VEH && G.VEH.has(model || 'q_car1')) return G.VEH.drive(model || 'q_car1', color);
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    box(body, 1.8, 0.7, 3.9, color, 0, 0.7, 0);
    box(body, 1.64, 0.46, 2.04, 0x26303d, 0, 1.28, -0.2);
    box(body, 1.62, 0.12, 1.92, color, 0, 1.56, -0.2);
    box(body, 1.7, 0.2, 0.1, 0x222222, 0, 0.55, 1.97);
    box(body, 0.36, 0.16, 0.05, 0xfff1c4, -0.6, 0.85, 1.96);
    box(body, 0.36, 0.16, 0.05, 0xfff1c4, 0.6, 0.85, 1.96);
    box(body, 0.32, 0.16, 0.05, 0xd62828, -0.62, 0.85, -1.96);
    box(body, 0.32, 0.16, 0.05, 0xd62828, 0.62, 0.85, -1.96);
    const wheels = [];
    for (const [x, z] of [[-0.86, 1.25], [0.86, 1.25], [-0.86, -1.25], [0.86, -1.25]]) {
      const w = new T.Mesh(new T.CylinderGeometry(0.33, 0.33, 0.24, 10), lmat(0x1a1a1a));
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.33, z);
      w.castShadow = true;
      g.add(w);
      wheels.push(w);
    }
    return { group: g, body, wheels };
  };

  // מכוניות פרטיות לחניה ולתנועה (מודלים אמיתיים)
  G.CAR_MODELS = ['q_car1', 'q_car2', 'q_suv', 'q_sport', 'r_hatch', 'r_sedan', 'r_suv', 'r_pickup', 'r_van'];
  G.makeCar = function (color, model) {
    const g = new T.Group();
    if (G.VEH) {
      const k = model || G.CAR_MODELS[Math.abs(color | 0) % G.CAR_MODELS.length];
      if (G.VEH.has(k)) {
        g.add(G.VEH.mesh(k, color));
        return g;
      }
    }
    box(g, 1.8, 0.75, 3.9, color, 0, 0.65, 0);
    box(g, 1.62, 0.44, 2.02, 0x22334d, 0, 1.24, -0.25);
    box(g, 1.6, 0.14, 1.9, color, 0, 1.52, -0.25);
    for (const [x, z] of [[-0.86, 1.25], [0.86, 1.25], [-0.86, -1.25], [0.86, -1.25]]) box(g, 0.24, 0.6, 0.6, 0x1a1a1a, x, 0.3, z);
    box(g, 0.36, 0.16, 0.05, 0xfff1c4, -0.6, 0.78, 1.96);
    box(g, 0.36, 0.16, 0.05, 0xfff1c4, 0.6, 0.78, 1.96);
    return g;
  };
})();
