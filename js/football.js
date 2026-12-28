// כדורגל באצטדיון המושבה: 11 מול 11 על המגרש האמיתי, במצלמת שידור.
// שליטה: ג׳ויסטיק או חצים, מסירה (בהגנה — החלפת שחקן), בעיטה עם עוצמה (בהגנה — תיקול), וספרינט.
// כל המשחק מחושב במישור (u, v): u ימינה על המסך, v הרחק מהמצלמה, z גובה. השחקנים הם דמויות מ־js/crowd.js
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const TEAMS = [
    { name: 'השליחים', short: 'שלח', top: [0.13, 0.33, 0.85], bot: [0.95, 0.95, 0.95], gk: [0.98, 0.8, 0.12], css: '#2b62e0' },
    { name: 'נערי המושבה', short: 'נער', top: [0.93, 0.5, 0.1], bot: [0.12, 0.12, 0.14], gk: [0.2, 0.75, 0.35], css: '#ee8420', lvl: 0, pay: 40 },
    { name: 'אלופי השוק', short: 'שוק', top: [0.8, 0.12, 0.14], bot: [0.95, 0.95, 0.95], gk: [0.45, 0.2, 0.65], css: '#d22a2e', lvl: 1, pay: 80 },
    { name: 'נבחרת השכונה', short: 'שכנ', top: [0.1, 0.55, 0.3], bot: [0.07, 0.07, 0.09], gk: [0.95, 0.45, 0.65], css: '#1f9a55', lvl: 2, pay: 140 },
  ];
  // רמת היריב: מהירות, סיכוי לחטוף בשנייה, דיוק, זמן החלטה, שוער; mate — חוטפים של הקבוצה שלי
  const LVL = [
    { name: 'קל', sp: 0.88, steal: 0.3, aim: 1.7, think: 0.6, gk: 0.74, mate: 1.7, mygk: 1.04 },
    { name: 'בינוני', sp: 0.96, steal: 0.6, aim: 1.3, think: 0.42, gk: 0.87, mate: 1.25, mygk: 1.0 },
    { name: 'קשה', sp: 1.03, steal: 1.05, aim: 1.0, think: 0.3, gk: 0.96, mate: 0.95, mygk: 0.96 },
  ];
  // מערך 4־3־3: עומק (1 = שער היריב) ורוחב
  const FORM = [[-0.97, 0], [-0.62, 0.26], [-0.62, -0.26], [-0.52, 0.72], [-0.52, -0.72], [-0.2, 0], [-0.08, 0.44], [-0.08, -0.44], [0.4, 0.66], [0.4, -0.66], [0.5, 0]];
  const NAMES = ['יענקי', 'לוי', 'שניאור', 'זלמן', 'ברוך', 'חיים', 'יוסי', 'אריה', 'מענדי', 'נחום', 'דוד'];
  const NAMES2 = ['גיא', 'רון', 'עומר', 'אלון', 'ניר', 'תומר', 'עידן', 'איתי', 'שחר', 'רועי', 'ליאור'];
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), hyp = Math.hypot, R = Math.random;

  G.makeFootball = function (api) {
    const { W, A, scene, CROWD, player, isTouch } = api, site = W.B && W.B.find((b) => b.land === 'stW'), pitch = (W.play || []).filter((a) => a.k === 'pitch' && a.A > 8000 && site && hyp((a.x1 + a.x2) / 2 - site.cx, (a.z1 + a.z2) / 2 - site.cz) < 90)[0];
    if (!pitch || !CROWD) return null;
    // מסגרת המגרש: הציר הארוך, והמצלמה בצד היציע המזרחי
    const pp = pitch.p, cx = (pp[0] + pp[2] + pp[4] + pp[6]) / 4, cz = (pp[1] + pp[3] + pp[5] + pp[7]) / 4;
    const e1 = [pp[2] - pp[0], pp[3] - pp[1]], e2 = [pp[4] - pp[2], pp[5] - pp[3]], l1 = hyp(...e1), l2 = hyp(...e2), lo = l1 > l2 ? e1 : e2, HL = Math.max(l1, l2) / 2 - 1.6, HB = Math.min(l1, l2) / 2 - 1.6;
    let F = [-lo[1], lo[0]].map((q) => q / hyp(...lo));
    if (F[0] * (site.cx - cx) + F[1] * (site.cz - cz) < 0) F = [-F[0], -F[1]];
    const U = [-F[1], F[0]], wx = (u, v) => cx + U[0] * u + F[0] * v, wz = (u, v) => cz + U[1] * u + F[1] * v, head = (du, dv) => Math.atan2(U[0] * du + F[0] * dv, U[1] * du + F[1] * dv);
    const GW = 3.65, GH = 2.44; // חצי רוחב השער וגובהו

    // ================= ציור: כדור, סמן, צל וקהל ביציעים =================
    const grp = new T.Group();
    grp.visible = false;
    scene.add(grp);
    const ballGeo = new T.IcosahedronGeometry(0.23, 2);
    {
      const ico = new T.IcosahedronGeometry(1, 0).attributes.position, p = ballGeo.attributes.position, c = new Float32Array(p.count * 3);
      // הפאות הקרובות ביותר ל־12 הקודקודים צבועות שחור, כמו בכדור קלאסי
      const nr = [];
      for (let i = 0; i < p.count; i += 3) {
        const m = [0, 1, 2].map((q) => p.array[i * 3 + q] + p.array[i * 3 + 3 + q] + p.array[i * 3 + 6 + q]), l = hyp(...m);
        let near = 0;
        for (let k = 0; k < ico.count; k++) near = Math.max(near, (m[0] * ico.getX(k) + m[1] * ico.getY(k) + m[2] * ico.getZ(k)) / l);
        nr.push(near);
      }
      const top = Math.max(...nr) - 0.006;
      nr.forEach((n, i) => { for (let k = 0; k < 9; k++) c[i * 9 + k] = n > top ? 0.06 : 1; });
      ballGeo.setAttribute('color', new T.BufferAttribute(c, 3));
    }
    const ballM = new T.Mesh(ballGeo, new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x333333 }));
    ballM.castShadow = true;
    const shM = new T.Mesh(new T.CircleGeometry(0.24, 16).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }));
    const cone = new T.ConeGeometry(0.34, 0.5, 4).rotateX(Math.PI);
    const mk0 = new T.Mesh(cone, new T.MeshBasicMaterial({ color: 0xffd23f })), mk1 = new T.Mesh(cone, new T.MeshBasicMaterial({ color: 0xff5e5e }));
    const ring = new T.Mesh(new T.RingGeometry(0.62, 0.8, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.85, depthWrite: false }));
    grp.add(ballM, shM, mk0, mk1, ring);
    let fans = null;
    function makeFans() {
      if (fans) return;
      fans = [];
      const body = new T.CylinderGeometry(0.17, 0.24, 0.62, 6).translate(0, 0.75, 0), hd = new T.IcosahedronGeometry(0.13, 1).translate(0, 1.2, 0), rn = G.rng(1948), n = isTouch ? 520 : 1700, C = new T.Color(), m4 = new T.Matrix4();
      const TOP = [0x2b62e0, 0x2b62e0, 0xf4f4f4, 0xf4f4f4, 0x23315c, 0xd22a2e, 0xee8420, 0x1f9a55, 0xe6c25a, 0x16181d], SK = [0xf0c7a0, 0xdca77c, 0xb98056, 0x8a5a3a, 0x2a1d14, 0x16181d];
      const L = [];
      for (const k of ['stW', 'stE']) {
        const b = W.B.find((q) => q.land === k), i = k === 'stW' ? 0 : 2;
        if (!b) continue;
        const p = b.p, a = [p[i * 2], p[i * 2 + 1]], q = [p[(i * 2 + 2) % 8], p[(i * 2 + 3) % 8]], l = hyp(q[0] - a[0], q[1] - a[1]), ux = (q[0] - a[0]) / l, uz = (q[1] - a[1]) / l;
        for (let j = 0; j < n / 2; j++) {
          const r = Math.floor(Math.pow(rn(), 1.25) * 21), blk = Math.floor(rn() * ((l - 6) / 12)), x = 2.7 + blk * 12 + Math.floor(rn() * 16) * 0.64, d = 30.2 - (r * 17) / 22;
          L.push([a[0] + ux * x + uz * d, 1.0 + (r * 8.6) / 22, a[1] + uz * x - ux * d, Math.atan2(uz, -ux)]);
        }
      }
      for (let g = 0; g < 3; g++) {
        const Q = L.filter((_, i) => i % 3 === g), a = new T.InstancedMesh(body, new T.MeshLambertMaterial(), Q.length), h = new T.InstancedMesh(hd, new T.MeshLambertMaterial(), Q.length);
        Q.forEach((q, i) => { m4.makeRotationY(q[3]).setPosition(q[0], q[1], q[2]); a.setMatrixAt(i, m4); h.setMatrixAt(i, m4); a.setColorAt(i, C.set(TOP[(rn() * TOP.length) | 0])); h.setColorAt(i, C.set(SK[(rn() * SK.length) | 0])); });
        a.frustumCulled = h.frustumCulled = false;
        grp.add(a, h);
        fans.push([a, h]);
      }
    }

    // ================= מסך =================
    const root = document.createElement('div');
    root.id = 'fb';
    root.className = 'hidden';
    root.innerHTML = '<div class="fb-top"><div class="fb-board"><span class="fb-t a"></span><b class="fb-s">0 : 0</b><span class="fb-t b"></span><i class="fb-c">0\'</i></div></div><button class="fb-pause btn">⏸</button><div class="fb-say"></div><canvas class="fb-map" width="232" height="150"></canvas><div class="fb-who"><span></span><div class="fb-pw"><i></i></div><div class="fb-st"><i></i></div></div>' +
      '<div class="fb-btns"><button class="fb-b run">ספרינט</button><button class="fb-b pass">מסירה</button><button class="fb-b shot">בעיטה</button></div><div class="fb-menu"><div class="card small"></div></div>';
    document.body.appendChild(root);
    const $q = (s) => root.querySelector(s), menu = $q('.fb-menu'), card = $q('.fb-menu .card'), mc = $q('.fb-map').getContext('2d');
    const K = {}, hold = { shot: 0, run: false };
    let active = false, st = 'menu', M = null, back = null, sayT = 0, opp = 1, mins = 2, openAt = 0;
    const text = (s, t) => { const e = $q(s); if (e.textContent !== t) e.textContent = t; };
    function say(t, hold2) { text('.fb-say', t); $q('.fb-say').classList.add('on'); sayT = hold2 || 2.4; }
    function press(k) {
      if (st !== 'play') return;
      if (k === 'pass') { if (mine()) userPass(); else if (M.ball.o && M.ball.o.t === 1) swap(true); else if (M.ctl && near(M.ctl) < 1.6) M.ctl.first = 'pass'; else swap(true); }
      if (k === 'shot') { if (mine() || !M.ball.o) hold.shot = 0.001; else tackle(M.ctl); }
    }
    function release(k) { if (k === 'shot' && hold.shot > 0) { const p = clamp(hold.shot / 0.85, 0.12, 1); hold.shot = 0; if (st === 'play') { if (mine()) userShot(p); else if (M.ctl && !M.ball.o && near(M.ctl) < 2.2) { M.ctl.first = 'shot'; M.ctl.fp = p; } } } }
    for (const [c, k] of [['.pass', 'pass'], ['.shot', 'shot'], ['.run', 'run']]) {
      const e = $q('.fb-b' + c), up = () => { e.classList.remove('down'); if (k === 'run') hold.run = false; else release(k); };
      e.addEventListener('pointerdown', (v) => { v.preventDefault(); e.classList.add('down'); if (k === 'run') hold.run = true; else press(k); });
      e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('pointerleave', up);
    }
    $q('.fb-pause').addEventListener('click', () => pause());
    addEventListener('keydown', (e) => {
      if (!active) return;
      K[e.code] = true;
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') return st === 'paused' ? resume() : st === 'menu' ? close() : pause();
      if (e.code === 'Enter' && menu.classList.contains('on')) { const b = card.querySelector('.btn.big'); if (b) b.click(); return; }
      if (e.code === 'KeyE' || e.code === 'KeyX' || e.code === 'Enter') press('pass');
      if (e.code === 'Space' || e.code === 'KeyC') press('shot');
    });
    addEventListener('keyup', (e) => { K[e.code] = false; if (active && (e.code === 'Space' || e.code === 'KeyC')) release('shot'); });
    addEventListener('blur', () => { for (const k in K) K[k] = false; hold.run = false; });

    function show(html, on) {
      card.innerHTML = html;
      menu.classList.add('on');
      openAt = performance.now();
      card.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { if (performance.now() - openAt < 250) return; A.click(); on(b.dataset.a, b); }));
    }
    const hideMenu = () => menu.classList.remove('on');
    function mainMenu() {
      st = 'menu';
      const rec = (api.S.fb = api.S.fb || { w: 0, d: 0, l: 0 });
      show('<h2>⚽ אצטדיון המושבה</h2><p class="fb-p">השליחים נגד:</p><div class="fb-row">' + [1, 2, 3].map((i) => '<button class="si-b' + (i === opp ? ' on' : '') + '" data-a="o' + i + '">' + TEAMS[i].name + '<br><small>' + LVL[TEAMS[i].lvl].name + ' · ' + TEAMS[i].pay + ' ₪</small></button>').join('') + '</div><p class="fb-p">אורך כל מחצית:</p><div class="fb-row">' + [1, 2, 4].map((i) => '<button class="si-b' + (i === mins ? ' on' : '') + '" data-a="m' + i + '">' + (i === 1 ? 'דקה' : i === 2 ? '2 דקות' : '4 דקות') + '</button>').join('') +
        '</div><p class="fb-p dim">' + (isTouch ? 'ג׳ויסטיק לריצה · מסירה · החזיקו ״בעיטה״ לעוצמה · בהגנה: החלפה ותיקול' : 'חצים / WASD ריצה · E מסירה · רווח בעיטה (החזקה = עוצמה) · Shift ספרינט · בהגנה: E החלפה, רווח תיקול') + '</p>' + (rec.w + rec.d + rec.l ? '<p class="fb-p dim">ניצחונות ' + rec.w + ' · תיקו ' + rec.d + ' · הפסדים ' + rec.l + '</p>' : '') + '<div class="btns"><button class="btn big" data-a="go">שריקת פתיחה</button><button class="btn ghost" data-a="x">יציאה</button></div>',
        (a) => { if (a === 'x') return close(); if (a === 'go') return start(); if (a[0] === 'o') opp = +a[1]; else mins = +a[1]; mainMenu(); });
    }
    let was = 'play';
    function pause() { if (st === 'menu' || st === 'paused' || st === 'end') return; was = st; st = 'paused'; hold.shot = 0; show('<h2>הפסקה</h2><div class="btns col"><button class="btn big" data-a="r">ממשיכים לשחק</button><button class="btn" data-a="n">משחק חדש</button><button class="btn ghost" data-a="x">יציאה מהמגרש</button></div>', (a) => (a === 'r' ? resume() : a === 'n' ? mainMenu() : close())); }
    function resume() { st = was; hideMenu(); }

    // ================= פתיחה וסגירה =================
    function open(from) {
      if (active) return;
      active = true;
      back = from || { x: player.x, z: player.z, rot: player.rot };
      api.onOpen();
      document.body.classList.add('in-ball');
      root.classList.remove('hidden');
      player.p.group.visible = false;
      player.x = cx; player.z = cz;
      W.noPlay = true;
      W.stream(cx, cz, true);
      makeFans();
      grp.visible = true;
      if (!M) setup();
      reset(0);
      crowdNoise(0.35);
      mainMenu();
      camera(9);
    }
    function close() {
      if (!active) return;
      active = false;
      for (const p of M.P) p.b.on = false;
      grp.visible = false;
      W.noPlay = false;
      crowdNoise(0);
      root.classList.add('hidden');
      document.body.classList.remove('in-ball');
      player.x = back.x; player.z = back.z; player.rot = back.rot;
      player.p.group.visible = true;
      api.shot(null);
      api.onClose();
    }
    function setup() {
      M = { P: [], ball: { u: 0, v: 0, z: 0.19, vu: 0, vv: 0, vz: 0, o: null, last: 0, to: null, safe: 0, spin: 0 }, score: [0, 0], shots: [0, 0], poss: [0, 0], dir: [1, -1], half: 1, t: 0, ctl: null, swT: 0, goals: [] };
      for (let t = 0; t < 2; t++) for (let i = 0; i < 11; i++) M.P.push({ t, i, gk: !i, u: 0, v: 0, vu: 0, vv: 0, h: 0, sp: 0, amp: 0, cd: 0, kick: 0, slide: 0, stun: 0, dive: 0, dv: 0, th: 0, sta: 1, name: (t ? NAMES2 : NAMES)[i], b: CROWD.extra({ solid: false, flat: true }) });
    }
    function kit() {
      const X = G.crowdBits;
      for (const p of M.P) {
        const k = TEAMS[p.t ? opp : 0], d = p.b.d;
        CROWD.dress(p.b, p.t ? 'man' : 'dati');
        d[3] = X.HAIR | X.SHORT | X.SHORTS | X.SNEAK | (p.t ? 0 : X.KIPPAH) | (d[3] & X.BEARD);
        const c = p.gk ? k.gk : k.top;
        d[0] = c[0]; d[1] = c[1]; d[2] = c[2];
        d[4] = k.bot[0]; d[5] = k.bot[1]; d[6] = k.bot[2];
        const hr = [[0.1, 0.07, 0.05], [0.2, 0.13, 0.08], [0.32, 0.2, 0.1], [0.06, 0.05, 0.05]][p.i % 4];
        d[8] = hr[0]; d[9] = hr[1]; d[10] = hr[2];
        if (!p.t) { d[16] = 0.95; d[17] = 0.95; d[18] = 0.95; }
        p.b.scale = 1.02 + (p.i % 3) * 0.02;
        p.b.on = true;
      }
      root.style.setProperty('--t0', TEAMS[0].css);
      root.style.setProperty('--t1', TEAMS[opp].css);
      text('.fb-t.a', TEAMS[0].name);
      text('.fb-t.b', TEAMS[opp].name);
    }
    // עמדות פתיחה
    function reset(team) {
      kit();
      const b = M.ball;
      Object.assign(b, { u: 0, v: 0, z: 0.19, vu: 0, vv: 0, vz: 0, o: null, to: null, last: team, safe: 0 });
      for (const p of M.P) {
        const f = FORM[p.i], d = M.dir[p.t];
        p.u = d * Math.min(f[0] * 0.95 - 0.02, -0.03 - 0.22 * Math.max(0, f[0])) * HL; p.v = f[1] * HB * 0.85;
        p.vu = p.vv = p.sp = p.cd = p.kick = p.slide = p.stun = p.dive = 0;
        if (p.gk) p.u = -d * (HL - 1.2);
        p.sta = Math.min(1, p.sta + 0.3);
        p.h = head(d, 0);
      }
      const k = M.P.find((p) => p.t === team && p.i === 10);
      k.u = -M.dir[team] * 0.6; k.v = 0;
      M.take = { p: k, u: 0, v: 0, t: 0.9 };
      if (!team) M.ctl = k; else M.ctl = M.P[10];
    }
    function start() {
      hideMenu();
      M.score = [0, 0]; M.shots = [0, 0]; M.poss = [0, 0]; M.goals = []; M.half = 1; M.t = 0; M.dir = [1, -1];
      M.lv = LVL[TEAMS[opp].lvl];
      for (const p of M.P) p.sta = 1;
      hud();
      reset(0);
      st = 'ready';
      M.w = 1.2;
      whistle(1);
      crowdNoise(0.7);
      say('יוצאים לדרך! השליחים תוקפים ימינה', 3);
    }

    // ================= עזרים =================
    const near = (p) => hyp(p.u - M.ball.u, p.v - M.ball.v), mine = () => M.ball.o && M.ball.o === M.ctl, gu = (t) => M.dir[t] * HL;
    const oppNear = (p, u, v) => { let d = 99; for (const q of M.P) if (q.t !== p.t) d = Math.min(d, hyp(q.u - u, q.v - v)); return d; };
    function stick() {
      let x = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + api.joy.x, y = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) + api.joy.y;
      const l = hyp(x, y);
      if (l > 1) { x /= l; y /= l; }
      return l < 0.18 ? [0, 0, 0] : [x, y, Math.min(1, l)];
    }
    function swap(manual) {
      const b = M.ball, pu = b.u + b.vu * 0.4, pv = b.v + b.vv * 0.4;
      let best = null, bd = 1e9;
      for (const p of M.P) {
        if (p.t || p.gk || (manual && p === M.ctl) || p.stun > 0) continue;
        // מעדיפים מי שבין הכדור לשער שלנו
        const d = hyp(p.u - pu, p.v - pv) + ((p.u - pu) * M.dir[0] > 1 ? 5 : 0);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) { M.ctl = best; M.swT = 1; }
    }
    function kickBall(p, du, dv, s, vz) {
      const b = M.ball, l = hyp(du, dv) || 1;
      b.o = null; b.last = p.t; b.lastP = p; b.safe = 0;
      b.vu = (du / l) * s; b.vv = (dv / l) * s; b.vz = vz || 0;
      p.cd = 0.4; p.kick = 0.32; p.first = null;
      p.h = head(du, dv);
      sound(s);
    }
    // מסירה: לקרקע, או באוויר אם הדרך חסומה
    function pass(p, q, loft) {
      const b = M.ball;
      let d = hyp(q.u - b.u, q.v - b.v), v0 = Math.sqrt(62 + 7.2 * d), t = d / (v0 * 0.76), tu = clamp(q.u + q.vu * t * 0.9, -HL + 1, HL - 1), tv = clamp(q.v + q.vv * t * 0.9, -HB + 1, HB - 1);
      d = hyp(tu - b.u, tv - b.v);
      const high = loft || (d > 17 && lane(p, tu, tv) < 1.3);
      if (high) { t = 0.85 + d * 0.026; kickBall(p, tu - b.u, tv - b.v, d / t, 4.9 * t); } else kickBall(p, tu - b.u, tv - b.v, Math.sqrt(62 + 7.2 * d), 0.4);
      b.to = q; b.toU = tu; b.toV = tv;
    }
    // המרחק של היריב הקרוב ביותר מקו המסירה
    function lane(p, tu, tv) {
      const b = M.ball, du = tu - b.u, dv = tv - b.v, L = hyp(du, dv) || 1;
      let m = 99;
      for (const q of M.P) if (q.t !== p.t) { const a = clamp(((q.u - b.u) * du + (q.v - b.v) * dv) / L, 0, L); if (a > 1.5) m = Math.min(m, hyp(b.u + (du * a) / L - q.u, b.v + (dv * a) / L - q.v)); }
      return m;
    }
    function shoot(p, aimV, pw, err) {
      const b = M.ball, U0 = gu(p.t), d = hyp(U0 - b.u, aimV - b.v), press = oppNear(p, p.u, p.v) < 1.8 ? 1.5 : 1, e = err * press * (0.35 + d / 26), s = 16 + 15 * pw;
      const tv = aimV + (R() + R() + R() - 1.5) * 1.5 * e, tz = 0.25 + 1.75 * pw * R() + Math.max(0, pw - 0.86) * 9 * R() + (R() - 0.4) * 0.6 * e, t = d / s;
      M.shots[p.t]++;
      M.shotT = 1.6; M.shotBy = p; M.shotAge = 0;
      kickBall(p, U0 - b.u, tv - b.v, s, Math.max(0.3, (Math.max(0.1, tz) + 4.9 * t * t) / t));
      b.to = null;
      if (p.t === 0 || d < 20) say(p.name + ' בועט!', 1.2);
    }
    function userPass() {
      const p = M.ctl, s = stick(), d = s[2] ? [s[0], s[1]] : [M.dir[0] * 0.8, 0.0], dl = hyp(...d) || 1;
      let best = null, bs = -1e9;
      for (const q of M.P) {
        if (q.t || q === p) continue;
        const du = q.u - p.u, dv = q.v - p.v, l = hyp(du, dv);
        if (l < 3) continue;
        const c = (du * d[0] + dv * d[1]) / l / dl, sc = c * (s[2] ? 26 : 10) - Math.abs(l - 15) * 0.32 + Math.min(oppNear(p, q.u, q.v), 6) * 0.6 + (q.gk ? -7 : 0);
        if (c > (s[2] ? 0.35 : -0.6) && sc > bs) { bs = sc; best = q; }
      }
      if (!best) return kickBall(p, d[0], d[1], 13, 1);
      pass(p, best);
      M.ctl = best.gk ? p : best;
      M.swT = 1.2;
    }
    function userShot(pw) {
      const p = M.ctl, s = stick(), far = Math.abs(gu(0) - p.u) > 42;
      if (far) { const d = s[2] ? s : [M.dir[0], 0]; return kickBall(p, d[0], d[1], 13 + 13 * pw, 4 + 5 * pw); }
      const k = M.P.find((q) => q.gk && q.t === 1), av = s[2] && Math.abs(s[1]) > 0.25 ? Math.sign(s[1]) * (1.5 + 1.6 * Math.abs(s[1])) : k.v > 0 ? -2.3 : 2.3;
      shoot(p, av, pw, 0.62);
    }
    function tackle(p) {
      if (!p || p.slide > 0 || p.stun > 0) return;
      p.slide = 0.42;
      const b = M.ball, l = near(p) || 1;
      p.su = (b.u + b.vu * 0.15 - p.u) / l; p.sv = (b.v + b.vv * 0.15 - p.v) / l;
    }
    function own(p) {
      const b = M.ball, prev = b.last;
      b.o = p; b.last = p.t; b.to = null; b.vz = 0; b.z = 0.19;
      p.th = 0.5 + R() * 0.7; p.ownT = 0;
      if (!p.t) { M.ctl = p; M.swT = 0.6; } else if (prev === 0 && M.swT <= 0) swap(false);
    }

    // ================= חוקים =================
    function dead(type, team, u, v) {
      const b = M.ball;
      Object.assign(b, { o: null, vu: 0, vv: 0, vz: 0, to: null });
      let k = null, bd = 1e9;
      for (const p of M.P) if (p.t === team && (type === 'goalkick' ? p.gk : !p.gk)) { const d = hyp(p.u - u, p.v - v); if (d < bd) { bd = d; k = p; } }
      M.take = { p: k, u, v, t: 1.5, type };
      st = 'dead';
      say({ throw: 'הוצאת חוץ', corner: 'קרן!', goalkick: 'בעיטת שער' }[type] + ' ל' + TEAMS[team ? opp : 0].name, 1.6);
      if (type !== 'throw') whistle(1);
      hold.shot = 0;
    }
    function goal(t) {
      M.score[t]++;
      let p = M.ball.lastP;
      if (p && p.t !== t && M.shotBy && M.shotBy.t === t && M.shotAge < 3) p = M.shotBy; // השוער נגע, אבל הגול של הבועט
      const og = p && p.t !== t, m = minute();
      M.goals.push({ t, n: og ? p.name + ' (עצמי)' : p.name, m });
      hud();
      st = 'goal'; M.w = 3.6; M.gt = t; M.gp = og ? null : p;
      whistle(2);
      crowdNoise(1); roar(t ? 0.5 : 1);
      say(t ? 'גול ל' + TEAMS[opp].name + '… ' + (og ? 'שער עצמי' : p.name) + ' בדקה ' + m : 'גוווול! ' + (og ? 'שער עצמי!' : p.name + ' כובש!'), 3.4);
      if (!t && navigator.vibrate) navigator.vibrate([60, 40, 120]);
    }
    const minute = () => Math.min(45, Math.floor((M.t / (mins * 60)) * 45) + 1) + (M.half - 1) * 45;
    function halfTime() {
      whistle(3);
      if (M.half === 1) {
        st = 'half';
        show('<h2>מחצית</h2><p class="fb-big">' + M.score[0] + ' : ' + M.score[1] + '</p>' + stats() + '<div class="btns"><button class="btn big" data-a="g">למחצית השנייה</button></div>', () => {
          hideMenu();
          M.half = 2; M.t = 0; M.dir = [-1, 1];
          reset(1); st = 'ready'; M.w = 1.2; hud(); whistle(1);
          say('מחצית שנייה — עכשיו תוקפים שמאלה', 3);
        });
        return;
      }
      st = 'end';
      const [a, b] = M.score, rec = (api.S.fb = api.S.fb || { w: 0, d: 0, l: 0 }), won = a > b, pay = won ? TEAMS[opp].pay : a === b ? 25 : 10;
      rec[won ? 'w' : a === b ? 'd' : 'l']++;
      if (won) { roar(1); A.cheer(); }
      api.earn(pay, won ? 'ניצחון באצטדיון' : 'משחק באצטדיון');
      if (won) api.addJoy(4 + TEAMS[opp].lvl * 2);
      show('<h2>' + (won ? '🏆 ניצחון!' : a === b ? 'תיקו' : 'הפסד — בפעם הבאה!') + '</h2><p class="fb-big">' + a + ' : ' + b + '</p>' + M.goals.map((g) => '<p class="fb-p">⚽ ' + g.m + '\' ' + g.n + ' · ' + TEAMS[g.t ? opp : 0].name + '</p>').join('') + stats() + '<p class="fb-p">💰 +' + pay + ' ₪</p><div class="btns"><button class="btn big" data-a="n">משחק נוסף</button><button class="btn ghost" data-a="x">יציאה</button></div>', (q) => { if (q === 'x') return close(); M.score = [0, 0]; M.dir = [1, -1]; reset(0); hud(); mainMenu(); });
    }
    function stats() { const s = M.poss[0] + M.poss[1] || 1, p = Math.round((M.poss[0] / s) * 100); return '<p class="fb-p dim">בעיטות ' + M.shots[0] + ' – ' + M.shots[1] + ' · החזקת כדור ' + p + '% – ' + (100 - p) + '%</p>'; }

    // ================= תנועת שחקנים =================
    function run(p, tu, tv, sp, dt, stop) {
      const du = tu - p.u, dv = tv - p.v, d = hyp(du, dv), w = d < (stop || 0.25) ? 0 : Math.min(sp, d * 2.4 + 0.4), k = 1 - Math.exp(-(w ? 7 : 10) * dt);
      p.vu += ((d ? du / d : 0) * w - p.vu) * k; p.vv += ((d ? dv / d : 0) * w - p.vv) * k;
      return d;
    }
    const TOP = (p, sprint) => (sprint ? 6.4 + 1.9 * Math.min(1, p.sta * 3) : 6.1) * (p.t ? M.lv.sp : 1);
    // איפה ומתי אפשר לפגוש כדור חופשי
    function meet(p, sp) {
      const b = M.ball;
      let u = b.u, v = b.v, z = b.z, a = b.vu, c = b.vv, w = b.vz;
      for (let t = 0; t < 3; t += 0.12) {
        if (z < 1.7 && hyp(u - p.u, v - p.v) < sp * t + 0.7) return [u, v, t];
        u += a * 0.12; v += c * 0.12; z += w * 0.12; w -= 9.8 * 0.12;
        if (z < 0.19) { z = 0.19; w = Math.abs(w) > 1.5 ? Math.abs(w) * 0.5 : 0; }
        const s = hyp(a, c) || 1, n = Math.max(0, s - (z < 0.3 ? 3.3 : 0.6) * 0.12) / s;
        a *= n; c *= n;
      }
      return [clamp(u, -HL, HL), clamp(v, -HB, HB), 3];
    }
    function think(dt) {
      const b = M.ball, o = b.o;
      // מי רודף אחרי הכדור בכל קבוצה, ומי מחפה עליו
      const ch = [null, null], cv = [null, null];
      for (let t = 0; t < 2; t++) {
        if (o && o.t === t) continue;
        const L = M.P.filter((p) => p.t === t && !p.gk && p.stun <= 0 && p !== M.ctl).map((p) => { if (o) return [near(p) + ((p.u - b.u) * M.dir[t] > 1.5 ? 4 : 0), p]; const m = meet(p, TOP(p, true)); return [m[2] + (b.to === p ? -0.6 : 0), p, m]; }).sort((x, y) => x[0] - y[0]);
        ch[t] = L[0]; cv[t] = L[1];
      }
      // קו ההגנה האחרון של כל קבוצה (נבדל)
      const last = [0, 1].map((t) => { const s = M.P.filter((p) => p.t === t && !p.gk).map((p) => p.u * M.dir[t]).sort((x, y) => x - y); return s[0]; });
      for (const p of M.P) {
        if (p.stun > 0 || p.slide > 0 || p === M.ctl) continue;
        const d = M.dir[p.t], sp = TOP(p, true);
        if (p.gk) { keeper(p, dt); continue; }
        if (o === p) { carry(p, dt); continue; }
        const c = ch[p.t], c2 = cv[p.t];
        if (c && c[1] === p) {
          // לוחצים על הכדור. בקבוצה שלי הלוחץ השני עדין יותר, כדי להשאיר לשחקן מה לעשות
          if (o) { const lead = 0.25; run(p, b.u + o.vu * lead - d * 0.35, b.v + o.vv * lead, near(p) > 7 ? sp * 0.95 : TOP(p, false) * (p.t ? 0.98 : 0.9), dt, 0.1); } else run(p, c[2][0], c[2][1], sp, dt, 0.05);
          continue;
        }
        if (o && c2 && c2[1] === p) { run(p, b.u - d * 6.5, b.v * 0.82, sp * 0.8, dt); continue; }
        // מחזיקים מערך שזז עם הכדור
        const f = FORM[p.i], att = o ? o.t === p.t : b.last === p.t, bx = (b.u * d) / HL;
        let x = f[0] * 0.62 + bx * 0.5 + (att ? 0.12 : -0.1), y = f[1] * (att ? 0.92 : 0.7) * HB + b.v * (att ? 0.12 : 0.3);
        if (p.i >= 8) x = Math.max(x, bx * 0.5 + 0.08);
        if (att && p.i >= 8) x = Math.min(x + 0.08 + 0.05 * Math.sin(M.clock * 0.7 + p.i * 2), Math.max(-last[1 - p.t] / HL, bx) - 0.012);
        if (M.take && M.take.type === 'corner') { const a = M.take.p.t === p.t; if (p.i > 2) { x = a ? 0.84 + (p.i % 3) * 0.045 : -0.87 - (p.i % 3) * 0.035; y = ((p.i % 5) - 2) * 4.2; } }
        x = clamp(x, -0.9, 0.95);
        const tu = x * d * HL, l = hyp(tu - p.u, y - p.v);
        // בהגנה: מתקרבים ליריב שבאזור
        let mu = tu, mv = y;
        if (!att && p.i < 8) { let q = null, qd = 9; for (const e of M.P) if (e.t !== p.t && !e.gk && e !== o) { const g = hyp(e.u - tu, e.v - y); if (g < qd) { qd = g; q = e; } } if (q) { mu = q.u - d * 1.6; mv = q.v * 0.94; } }
        run(p, mu, mv, l > 9 ? sp * 0.95 : 4.6, dt, 0.7);
      }
    }
    // בינה עם הכדור (יריבים, ושחקן שלי שעדיין לא בשליטה)
    function carry(p, dt) {
      const b = M.ball, d = M.dir[p.t], U0 = gu(p.t), dg = hyp(U0 - p.u, p.v), sp = TOP(p, false) * 0.97;
      let du = U0 - p.u, dv = (dg < 26 ? 0 : p.v * 0.5) - p.v * (dg < 26 ? 1 : 0.6), l = hyp(du, dv) || 1;
      du /= l; dv /= l;
      for (const q of M.P) if (q.t !== p.t) { const a = p.u - q.u, c = p.v - q.v, r = hyp(a, c) || 1; if (r < 6 && -a * d > -1.5) { const k = ((6 - r) / 6) * 1.15; du += (a / r) * k * 0.5; dv += (c / r) * k + (Math.abs(c) < 0.6 ? (p.i & 1 ? 0.5 : -0.5) * k : 0); } }
      if (Math.abs(p.v) > HB - 3) dv -= Math.sign(p.v) * 0.8;
      if (Math.abs(p.u) > HL - 3) du -= Math.sign(p.u) * 0.9;
      l = hyp(du, dv) || 1;
      run(p, p.u + (du / l) * 4, p.v + (dv / l) * 4, sp, dt);
      p.th -= dt; p.ownT = (p.ownT || 0) + dt;
      if (p.th > 0) return;
      p.th = M.lv.think * (0.7 + R() * 0.7);
      const pr = oppNear(p, p.u, p.v), chance = dg < 12 ? 0.8 : dg < 18 ? 0.4 : dg < 25 ? 0.12 : 0;
      if (Math.abs(p.v) < 17 && R() < chance * (pr < 1.4 ? 0.6 : 1)) return shoot(p, (R() < 0.5 ? -1 : 1) * (1.4 + R() * 1.8), 0.35 + R() * 0.5, M.lv.aim);
      let best = null, bs = -1e9;
      for (const q of M.P) {
        if (q.t !== p.t || q === p || q.gk) continue;
        const D = hyp(q.u - p.u, q.v - p.v);
        if (D < 5 || D > 38) continue;
        if (lane(p, q.u, q.v) < 0.9 && D < 17) continue;
        const s = (q.u - p.u) * d * 0.55 + Math.min(oppNear(p, q.u, q.v), 7) * 1.5 + Math.min(lane(p, q.u, q.v), 3) * 3.4 - D * 0.12 + R() * 3;
        if (s > bs) { bs = s; best = q; }
      }
      if (best && (pr < 1.7 ? bs > 7 && R() < 0.6 : bs > 14 && R() < 0.3)) pass(p, best);
      else if (pr < 1.5 && p.u * d < -HL * 0.45) kickBall(p, d, (R() - 0.5) * 0.9, 19, 7.5);
    }
    function keeper(p, dt) {
      const b = M.ball, d = M.dir[p.t], gx = -d * HL, sk = p.t ? M.lv.gk : M.lv.mygk, dist = hyp(b.u - gx, b.v);
      if (b.o === p) {
        // מחזיק את הכדור ומוציא אותו
        run(p, gx + d * 6, p.v * 0.9, 2.5, dt);
        if ((p.ownT = (p.ownT || 0) + dt) > (p.t ? 1.1 : 1.5)) {
          let q = null, bs = -1e9;
          for (const e of M.P) if (e.t === p.t && !e.gk) { const s = Math.min(oppNear(p, e.u, e.v), 9) * 1.4 + Math.min(lane(p, e.u, e.v), 3) * 2 - Math.abs(hyp(e.u - p.u, e.v - p.v) - 22) * 0.2 + R() * 2; if (s > bs) { bs = s; q = e; } }
          pass(p, q);
          if (!p.t) { M.ctl = q; M.swT = 1; }
        }
        return;
      }
      if (p.dive > 0) return;
      const toGoal = b.vu * -d, tt = toGoal > 1 ? (Math.abs(gx - b.u) - 0.6) / toGoal : 99;
      if (!b.o && tt < 1.5 && tt > 0 && hyp(b.vu, b.vv) > 8) {
        // בעיטה לשער: זז לנקודת הפגיעה, וקופץ ברגע האחרון
        const hv = b.v + b.vv * tt * 0.97, hz = Math.max(0.19, b.z + b.vz * tt - 4.9 * tt * tt), off = hv - p.v;
        if (Math.abs(hv) < GW + 1.3) {
          if (p.rt === undefined || p.rt < 0) p.rt = 0.1 + (1 - sk) * 0.5;
          p.rt -= dt;
          if (p.rt > 0) return run(p, p.u, p.v, 0, dt);
          if (tt < 0.5 && Math.abs(off) > 0.75) { p.dive = 0.85; p.dv = Math.sign(off); p.du = clamp(Math.abs(off) / Math.max(tt, 0.12), 2, 5.2 + sk * 3.2); p.dz = hz; p.rt = undefined; return; }
          run(p, gx + d * 0.9, clamp(hv, -GW, GW), 4.4 * sk + 1, dt, 0.05);
          return;
        }
      }
      p.rt = undefined;
      // כדור חופשי ברחבה: יוצא אליו אם הוא הראשון
      if (!b.o && dist < 15 && b.z < 2 && !(b.last === p.t && b.to)) {
        const m = meet(p, 6.4);
        let first = true;
        for (const q of M.P) if (q.t !== p.t && meet(q, 7)[2] < m[2] - 0.05) first = false;
        if (first && Math.abs(m[0] - gx) < 15) return run(p, m[0], m[1], 6.6, dt, 0.05);
      }
      // סוגר זווית; מול יריב לבד — יוצא לקראתו
      const o = b.o && b.o.t !== p.t ? b.o : null, out = o && dist < 13 ? clamp(dist * 0.42, 1, 5.5) : clamp(dist * 0.1, 0.9, 6), l = dist || 1;
      run(p, gx + ((b.u - gx) / l) * out, (b.v / l) * out, 4.6, dt, 0.12);
    }

    // ================= צעד אחד של משחק =================
    function step(dt) {
      const b = M.ball, live = st === 'play';
      M.clock = (M.clock || 0) + dt;
      if (live) {
        M.t += dt;
        if (b.o) M.poss[b.o.t] += dt;
        if (M.t > mins * 60 && !(M.shotT > 0)) return halfTime();
      }
      if (M.shotT > 0) M.shotT -= dt;
      M.shotAge = (M.shotAge || 0) + dt;
      M.swT -= dt; b.safe -= dt;
      // השחקן שלי
      const c = M.ctl, s = stick();
      for (const p of M.P) { p.cd -= dt; if (p.kick > 0) p.kick -= dt; if (p.stun > 0) { p.stun -= dt; run(p, p.u, p.v, 0, dt); } }
      if (st === 'dead' || st === 'ready') {
        const k = M.take;
        if (st === 'dead') {
          b.u += (k.u - b.u) * Math.min(1, dt * 9); b.v += (k.v - b.v) * Math.min(1, dt * 9); b.z = 0.19;
          k.t -= dt;
          M.ctl2 = M.ctl; if (M.ctl && M.ctl !== k.p) M.ctl = null;
          think(dt);
          M.ctl = M.ctl2;
          // היריבים מתרחקים מהכדור
          for (const p of M.P) if (p.t !== k.p.t && !p.gk) { const a = p.u - k.u, e = p.v - k.v, l = hyp(a, e) || 1; if (l < 8) { p.vu += (a / l) * 20 * dt; p.vv += (e / l) * 20 * dt; } }
          const bu = k.u + (k.type === 'goalkick' ? Math.sign(k.u) : k.type === 'corner' ? Math.sign(k.u) * 0.5 : 0) * 0.8, bv = k.v + (k.type === 'goalkick' ? 0 : Math.sign(k.v) * 0.7);
          if (run(k.p, bu, bv, 9, dt, 0.1) > 2 && k.t < 0.5) { k.p.u += (bu - k.p.u) * dt * 5; k.p.v += (bv - k.p.v) * dt * 5; }
          k.p.h = head(b.u - k.p.u, b.v - k.p.v);
          if (k.t <= 0) { b.u = k.u; b.v = k.v; b.o = null; own(k.p); b.safe = 1.6; M.take = null; st = 'play'; k.p.th = 0.6; if (k.type === 'corner' && k.p.t) { const q = M.P.filter((e) => e.t === 1 && e.i > 5 && e !== k.p)[(R() * 4) | 0]; pass(k.p, q, true); } }
        } else {
          for (const p of M.P) run(p, p.u, p.v, 0, dt);
          if ((M.w -= dt) <= 0) { own(M.take.p); b.safe = 1.2; M.take = null; st = 'play'; }
        }
      } else if (st === 'goal') {
        for (const p of M.P) {
          if (M.gp && p.t === M.gt && !p.gk) { const a = p.i * 0.7 + M.clock; if (p === M.gp) run(p, M.dir[p.t] * (HL - 7), HB * 0.62, 6, dt); else run(p, M.gp.u + Math.sin(a) * 2, M.gp.v + Math.cos(a) * 2, 6.6, dt); } else run(p, p.u - M.dir[p.t] * 2, p.v, 1.2, dt);
        }
        if ((M.w -= dt) <= 0) { crowdNoise(0.7); reset(1 - M.gt); st = 'ready'; M.w = 0.9; }
      } else if (live) {
        if (c && c.stun <= 0 && c.slide <= 0) {
          const spr = (hold.run || K.ShiftLeft || K.ShiftRight) && c.sta > 0.03 && s[2] > 0.3, has = b.o === c;
          c.sta = clamp(c.sta + (spr ? -0.16 : 0.09) * dt, 0, 1);
          if (c.gk && has) keeper(c, dt);
          else if (s[2]) run(c, c.u + s[0] * 5, c.v + s[1] * 5, TOP(c, spr) * (has ? 0.94 : 1) * (0.45 + 0.55 * s[2]), dt);
          else if (!b.o) { const m = b.to === c ? [b.toU, b.toV] : null, q = meet(c, 6.5); if (m || q[2] < 1.6) run(c, q[2] < 2.9 ? q[0] : m[0], q[2] < 2.9 ? q[1] : m[1], 7, dt, 0.05); else run(c, c.u, c.v, 0, dt); }
          else run(c, c.u, c.v, 0, dt);
        }
        if (c && c.gk && b.o !== c) swap(false);
        think(dt);
        // בהגנה: עוברים לבד לשחקן קרוב יותר, אם זה שבשליטה נשאר רחוק
        if (M.swT <= 0 && !mine() && c && near(c) > 15) { const w = c; swap(false); if (near(M.ctl) > near(w) - 5) M.ctl = w; }
      }
      // הזזה, הפרדה וגבולות
      for (const p of M.P) {
        if (p.slide > 0) { p.slide -= dt; p.vu = p.su * 9.5 * Math.min(1, p.slide * 4); p.vv = p.sv * 9.5 * Math.min(1, p.slide * 4); if (p.slide <= 0 && b.o !== p) p.stun = 0.45; }
        if (p.dive > 0) { p.dive -= dt; const k = p.dive > 0.35 ? 1 : 0; p.vv = p.dv * p.du * k; p.vu *= 0.9; if (p.dive <= 0) p.stun = 0.25; }
        p.u = clamp(p.u + p.vu * dt, -HL - 2.5, HL + 2.5);
        p.v = clamp(p.v + p.vv * dt, -HB - 2.5, HB + 2.5);
      }
      for (let i = 0; i < 22; i++) for (let j = i + 1; j < 22; j++) { const p = M.P[i], q = M.P[j], a = q.u - p.u, e = q.v - p.v; if (a > 0.75 || a < -0.75 || e > 0.75 || e < -0.75) continue; const l = hyp(a, e) || 0.01; if (l < 0.72) { const k = ((0.72 - l) / l) * 0.5; p.u -= a * k; p.v -= e * k; q.u += a * k; q.v += e * k; } }
      ballStep(dt, live);
    }
    function ballStep(dt, live) {
      const b = M.ball, o = b.o;
      if (o) {
        // כדרור: הכדור מתגלגל לפני הרגל
        const v = hyp(o.vu, o.vv), fu = v > 0.4 ? o.vu / v : b.fu || M.dir[o.t], fv = v > 0.4 ? o.vv / v : b.fv || 0, r = o.gk ? 0.4 : 0.55 + Math.min(v, 8) * 0.045 * (1 + 0.8 * Math.sin(M.clock * 9)), k = 1 - Math.exp(-14 * dt);
        b.fu = fu; b.fv = fv;
        const nu = b.u + (o.u + fu * r - b.u) * k, nv = b.v + (o.v + fv * r - b.v) * k;
        b.vu = (nu - b.u) / dt; b.vv = (nv - b.v) / dt; b.u = nu; b.v = nv; b.z = o.gk ? 0.95 : 0.19;
        if (live && b.safe <= 0 && !(o.gk && Math.abs(o.u) > HL - 17)) {
          for (const p of M.P) {
            if (p.t === o.t || p.stun > 0 || p.cd > 0 || p.dive > 0) continue;
            const d = near(p);
            if (p.slide > 0 ? d < 1.35 : d < 1.05) {
              const user = p === M.ctl, rate = p.slide > 0 ? 9 : user ? 1.1 : p.t ? M.lv.steal : M.lv.mate;
              if (R() < rate * dt) { o.stun = p.slide > 0 ? 0.7 : 0.45; for (const q of M.P) if (q.t === o.t) q.cd = Math.max(q.cd, 0.7); p.slide = Math.min(p.slide, 0.01); own(p); b.safe = 0.35; if (user) say('חטיפה יפה!', 1); break; }
            }
          }
        }
      } else {
        const px = b.u, pz2 = b.z, pv = b.v, s = hyp(b.vu, b.vv), n = s ? Math.max(0, s - (b.z < 0.25 ? 3.3 : 0.045 * s + 0.2) * dt) / s : 0;
        b.vu *= n; b.vv *= n; b.vz -= 9.8 * dt;
        b.u += b.vu * dt; b.v += b.vv * dt; b.z += b.vz * dt;
        if (b.z < 0.19) { b.z = 0.19; if (b.vz < -1.6) { sound(3); b.vz *= -0.52; b.vu *= 0.86; b.vv *= 0.86; } else b.vz = 0; }
        if (!live) { netHold(); return; }
        // שוער: עוצר, הודף או מפספס
        for (const p of M.P) {
          if (!p.gk || p.cd > 0) continue;
          const du = b.u - p.u, dv = b.v - p.v, reach = p.dive > 0.2 ? 1.95 : 1.05;
          if (Math.abs(du) > 0.8 + Math.abs(b.vu) * dt || Math.abs(dv) > reach || b.z > 2.55 || Math.abs(p.u) < HL - 18) continue;
          if (b.lastP === p) continue;
          const sk = p.t ? M.lv.gk : M.lv.mygk, hot = M.shotT > 0 && b.last !== p.t, pr = hot ? sk * (1.06 - Math.max(0, s - 20) * 0.03) - Math.abs(dv) * 0.12 : 1;
          p.cd = 0.5;
          if (R() > pr) continue;
          M.shotT = 0;
          if (s < 21 && R() < 0.72) { own(p); p.ownT = 0; if (hot) { say('השוער תפס!', 1.4); roar(0.35); } } else {
            const k = 6 + R() * 5;
            b.vu = M.dir[p.t] * k * (R() * 1.5 - 0.55); b.vv = (dv >= 0 ? 1 : -1) * k; b.vz = 2 + R() * 3; b.last = p.t; b.lastP = p; b.to = null;
            sound(12); say('איזו הדיפה!', 1.4); roar(0.5);
          }
          return;
        }
        // מסגרת השער, רשת וחוץ
        const side = Math.sign(b.u);
        if (Math.abs(b.u) >= HL && Math.abs(px) < HL) {
          const f = (HL - Math.abs(px)) / (Math.abs(b.u) - Math.abs(px) || 1), hv = pv + (b.v - pv) * f, hz = pz2 + (b.z - pz2) * f, post = Math.abs(Math.abs(hv) - GW) < 0.17 && hz < GH + 0.1, bar = Math.abs(hz - GH) < 0.15 && Math.abs(hv) < GW;
          if (post || bar) { b.u = side * (HL - 0.1); b.vu *= -0.55; if (post) b.vv += (R() - 0.5) * 6; else b.vz = -Math.abs(b.vz) * 0.4; sound(25, 1); say(post ? 'הקורה!' : 'המשקוף!', 1.4); roar(0.6); return; }
          if (Math.abs(hv) < GW && hz < GH) { const t = M.dir[0] === side ? 0 : 1; b.net = side; return goal(t); }
          const def = M.dir[0] === side ? 1 : 0;
          if (b.last === def) return dead('corner', 1 - def, side * (HL - 0.4), Math.sign(b.v || 1) * (HB - 0.4));
          if (M.shotT > 0) { roar(0.4); }
          return dead('goalkick', def, side * (HL - 5.5), Math.sign(b.v || 1) * 5);
        }
        if (Math.abs(b.v) > HB) return dead('throw', 1 - b.last, clamp(b.u, -HL + 1, HL - 1), Math.sign(b.v) * (HB - 0.1));
        // מי משתלט על כדור חופשי
        let best = null, bd = 1e9;
        for (const p of M.P) {
          if (p.cd > 0 || p.stun > 0 || p.gk && p.dive > 0) continue;
          const d = near(p) + (b.to === p ? -0.25 : 0);
          if (d < (b.to && b.to !== p && s > 9 ? 0.62 : b.z > 1.1 ? 0.85 : 1.0) && b.z < 2.35 && d < bd) { bd = d; best = p; }
        }
        if (best) {
          const p = best, U0 = gu(p.t), dg = hyp(U0 - b.u, b.v);
          // נגיחה או בעיטה מהאוויר ליד השער
          if (b.z > 0.9 && dg < 13 && !p.gk && (p !== M.ctl || p.first === 'shot' || R() < 0.5)) { shoot(p, (R() < 0.5 ? -1 : 1) * R() * 3, 0.1 + R() * 0.25, 1.1); say(p.name + ' נוגח!', 1.2); return; }
          if (p === M.ctl && p.first) { const f = p.first; own(p); if (f === 'shot') userShot(p.fp || 0.5); else userPass(); return; }
          // כדור חזק שלא מיועד אליי: לפעמים רק נוגע
          if (s > 15 && b.to !== p && R() < 0.55) { p.cd = 0.3; b.vu *= 0.45; b.vv = b.vv * 0.45 + (R() - 0.5) * 6; b.last = p.t; b.lastP = p; b.to = null; sound(6); return; }
          own(p);
        }
      }
      if (o && live && (Math.abs(b.v) > HB + 0.15 || Math.abs(b.u) > HL + 0.1)) {
        const side = Math.sign(b.u), t = o.t;
        if (Math.abs(b.v) > HB + 0.15) return dead('throw', 1 - t, clamp(b.u, -HL + 1, HL - 1), Math.sign(b.v) * (HB - 0.1));
        if (Math.abs(b.v) < GW && M.dir[t] === side) { b.o = null; b.lastP = o; b.vu = side * 5; b.net = side; return goal(t); }
        return M.dir[t] === side ? dead('goalkick', 1 - t, side * (HL - 5.5), 5 * Math.sign(b.v || 1)) : dead('corner', 1 - t, side * (HL - 0.4), Math.sign(b.v || 1) * (HB - 0.4));
      }
    }
    // הכדור נעצר ברשת
    function netHold() { const b = M.ball; if (st !== 'goal') return; const m = HL + 1.5; if (Math.abs(b.u) > m) { b.u = Math.sign(b.u) * m; b.vu *= -0.1; b.vv *= 0.3; } b.v = clamp(b.v, -GW + 0.2, GW - 0.2); }

    // ================= מצלמה, דמויות ומסך =================
    const cam = { u: 0, v: 0, pos: new T.Vector3(), look: new T.Vector3(), fov: 40 };
    function camera(dt) {
      const b = M.ball, k = 1 - Math.exp(-2.6 * dt), lead = b.o ? M.dir[b.o.t] * 4 : 0;
      cam.u += (clamp(b.u + lead + b.vu * 0.2, -HL + 15, HL - 15) - cam.u) * k;
      cam.v += (clamp(b.v * 0.72, -HB * 0.62, HB * 0.62) - cam.v) * k;
      const near2 = innerWidth / innerHeight < 1.4 ? 1.25 : 1, dv = 24.5 * near2, y = 13.2 * near2;
      cam.pos.set(wx(cam.u * 0.94, cam.v - dv), y, wz(cam.u * 0.94, cam.v - dv));
      cam.look.set(wx(cam.u, cam.v + 1.5), 0, wz(cam.u, cam.v + 1.5));
      api.shot(cam);
      player.x = wx(cam.u, cam.v); player.z = wz(cam.u, cam.v);
    }
    function pose(dt) {
      const b = M.ball;
      for (const p of M.P) {
        const q = p.b, v = hyp(p.vu, p.vv), w = p.gk || (v < 0.5 && p.kick <= 0) ? head(b.u - p.u, b.v - p.v) : p.kick > 0 ? p.h : head(p.vu, p.vv);
        p.h = G.lerpAngle(p.h, w, 1 - Math.exp(-11 * dt));
        q.x = wx(p.u, p.v); q.z = wz(p.u, p.v); q.h = p.h;
        const a = clamp(0.4 + v * 0.2, 0, 1.35) * clamp((v - 0.1) * 3, 0, 1);
        p.amp += (a - p.amp) * (1 - Math.exp(-10 * dt));
        if (v > 0.1) q.d[7] = (q.d[7] + (v * dt) / (1.75 * Math.max(p.amp, 0.45) * q.scale)) % 1;
        q.d[11] = p.amp;
        q.roll = 0; q.y = 0;
        q.d[24] = q.d[25] = q.d[27] = 0; q.d[26] = 0.1;
        if (p.kick > 0) { q.d[11] = 1.35; q.d[7] = 0.62; }
        if (p.gk && b.o === p) { q.d[24] = q.d[25] = 1.2; q.d[27] = 1; q.d[26] = 0.02; }
        const lean = (lv) => { const L = [F[0] * lv, F[1] * lv]; return -Math.sign(L[0] * Math.cos(p.h) - L[1] * Math.sin(p.h)); };
        if (p.dive > 0) { const t = 0.85 - p.dive; q.roll = lean(p.dv) * Math.min(1.35, t * 6); q.y = Math.sin(Math.min(1, t / 0.5) * Math.PI) * Math.min(0.9, (p.dz || 0) * 0.45); q.d[24] = q.d[25] = 2.9; q.d[27] = 1; }
        if (p.slide > 0) { q.roll = 0.95; q.d[11] = 1.3; q.d[7] = 0.62; }
        if (st === 'goal' && M.gp && p.t === M.gt && !p.gk) { q.d[24] = q.d[25] = 2.7 + Math.sin(M.clock * 9 + p.i) * 0.3; q.d[27] = 1; q.d[26] = 0.35; q.y = Math.abs(Math.sin(M.clock * 6 + p.i)) * 0.25; }
      }
      const X = wx(b.u, b.v), Z = wz(b.u, b.v), sp = hyp(b.vu, b.vv);
      ballM.position.set(X, b.z, Z);
      if (sp > 0.1) ballM.rotateOnWorldAxis(axisV.set(U[1] * b.vu + F[1] * b.vv, 0, -(U[0] * b.vu + F[0] * b.vv)).divideScalar(sp), (sp * dt) / 0.19);
      shM.position.set(X, 0.05, Z); shM.scale.setScalar(1 + b.z * 0.25);
      const c = M.ctl, on = c && st !== 'menu' && st !== 'end';
      mk0.visible = ring.visible = !!on;
      if (on) { mk0.position.set(wx(c.u, c.v), 2.45 + Math.sin(clk * 5) * 0.07, wz(c.u, c.v)); mk0.rotation.y = clk * 2; ring.position.set(wx(c.u, c.v), 0.06, wz(c.u, c.v)); }
      const e = b.o && b.o.t ? b.o : null;
      mk1.visible = !!e;
      if (e) { mk1.position.set(wx(e.u, e.v), 2.4, wz(e.u, e.v)); mk1.rotation.y = clk * 2; }
      // הקהל קופץ בגול ומתנדנד כל הזמן
      const j = st === 'goal' ? 1 : M.shotT > 0 ? 0.35 : 0.05;
      jump += (j - jump) * Math.min(1, dt * 4);
      if (fans) fans.forEach((g, i) => { const y = Math.abs(Math.sin(clk * (4.4 + i * 0.7) + i * 2)) * 0.42 * jump; for (const m of g) if (m.position.y !== y) { m.position.y = y; m.updateMatrix(); } });
    }
    const axisV = new T.Vector3();
    let clk = 0, jump = 0, mapT = 0;
    function hud() { text('.fb-s', M.score[0] + ' : ' + M.score[1]); }
    function screen(dt) {
      text('.fb-c', minute() + "'");
      if (sayT > 0 && (sayT -= dt) <= 0) $q('.fb-say').classList.remove('on');
      const b = M.ball, def = !!(b.o && b.o.t === 1);
      text('.fb-b.pass', def ? 'החלפה' : 'מסירה'); text('.fb-b.shot', def ? 'תיקול' : 'בעיטה');
      if (hold.shot > 0) hold.shot += dt;
      $q('.fb-pw i').style.width = (hold.shot > 0 ? clamp(hold.shot / 0.85, 0, 1) * 100 : 0) + '%';
      if (M.ctl) { text('.fb-who span', M.ctl.name); $q('.fb-st i').style.width = Math.round(M.ctl.sta * 100) + '%'; }
      if ((mapT -= dt) > 0) return;
      mapT = 0.08;
      const w = 232, h = 150, sx = (w / 2 - 8) / HL, sy = (h / 2 - 8) / HB, X = (u) => w / 2 + u * sx, Y = (v) => h / 2 - v * sy;
      mc.clearRect(0, 0, w, h);
      mc.fillStyle = 'rgba(20,70,35,0.62)'; mc.fillRect(0, 0, w, h);
      mc.strokeStyle = 'rgba(255,255,255,0.65)'; mc.lineWidth = 1.5;
      mc.strokeRect(8, 8, w - 16, h - 16); mc.beginPath(); mc.moveTo(w / 2, 8); mc.lineTo(w / 2, h - 8); mc.stroke(); mc.beginPath(); mc.arc(w / 2, h / 2, 17, 0, 7); mc.stroke();
      for (const s of [-1, 1]) mc.strokeRect(s < 0 ? 8 : w - 8 - 16.5 * sx, h / 2 - 20 * sy, 16.5 * sx, 40 * sy);
      for (const p of M.P) { mc.fillStyle = p === M.ctl ? '#ffd23f' : TEAMS[p.t ? opp : 0].css; mc.beginPath(); mc.arc(X(p.u), Y(p.v), p === M.ctl ? 6 : 4.5, 0, 7); mc.fill(); }
      mc.fillStyle = '#fff'; mc.beginPath(); mc.arc(X(b.u), Y(b.v), 3.6, 0, 7); mc.fill();
    }

    // ================= קול =================
    let hum = null;
    function crowdNoise(k) {
      const c = A.context && A.context();
      if (!c) return;
      if (!hum && k > 0) {
        const n = c.sampleRate * 3, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
        let a = 0;
        for (let i = 0; i < n; i++) { a = a * 0.86 + (R() * 2 - 1) * 0.14; d[i] = a * 2.2; }
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.6; g.gain.value = 0;
        s.connect(f); f.connect(g); g.connect(A.sfxOut()); s.start();
        hum = { g, f, s };
      }
      if (!hum) return;
      hum.base = k * 0.16;
      hum.g.gain.setTargetAtTime(hum.base, c.currentTime, 0.5);
      if (!k) { const h = hum; hum = null; setTimeout(() => h.s.stop(), 1500); }
    }
    function roar(k) { const c = A.context && A.context(); if (!hum || !c) return; const t = c.currentTime; hum.g.gain.cancelScheduledValues(t); hum.g.gain.setTargetAtTime(0.2 + 0.5 * k, t, 0.08); hum.g.gain.setTargetAtTime(hum.base, t + 0.6 + 2.2 * k, 0.9); hum.f.frequency.setTargetAtTime(900, t, 0.1); hum.f.frequency.setTargetAtTime(620, t + 1.5, 0.8); }
    function tone(f, t, d, g, type) { const c = A.context(), o = c.createOscillator(), a = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(a); a.connect(A.sfxOut()); o.start(t); o.stop(t + d + 0.02); return o; }
    function sound(s, post) { if (!A.live()) return; const t = A.context().currentTime; if (post) { tone(880, t, 0.5, 0.2, 'triangle'); return; } tone(150, t, 0.09, 0.05 + Math.min(0.3, s * 0.012)).frequency.exponentialRampToValueAtTime(60, t + 0.08); }
    function whistle(n) { if (!A.live()) return; const t = A.context().currentTime; for (let i = 0; i < n; i++) { const d = i === n - 1 && n > 1 ? 0.7 : 0.28; for (let k = 0; k < d / 0.035; k++) tone(k & 1 ? 2650 : 2850, t + i * 0.36 + k * 0.035, 0.05, 0.05, 'square'); } }

    return {
      open, close, get active() { return active; }, get state() { return st; }, get match() { return M; }, start, HL, HB, center: { x: cx, z: cz }, stick, press, release, hold, keys: K, step,
      interactable() {
        const du = (player.x - cx) * U[0] + (player.z - cz) * U[1], dv = (player.x - cx) * F[0] + (player.z - cz) * F[1];
        return Math.abs(du) < HL + 4 && Math.abs(dv) < HB + 4 ? { label: '⚽ לשחק כדורגל באצטדיון', run: () => open(), x: player.x, z: player.z } : null;
      },
      update(dt) {
        if (!active) return;
        clk += dt;
        if (['play', 'dead', 'ready', 'goal'].includes(st)) { let t = Math.min(dt, 0.1); while (t > 1e-4) { const d = Math.min(t, 1 / 60); step(d); t -= d; if (!['play', 'dead', 'ready', 'goal'].includes(st)) break; } }
        camera(dt);
        pose(st === 'paused' ? 0 : dt);
        screen(dt);
      },
    };
  };
})();
