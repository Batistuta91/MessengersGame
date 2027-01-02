// הקהל מקרוב: כל אדם ברחוב שמתקרב למצלמה מקבל דמות מציאותית (js/realchar.js) באותם בגדים, צבעי שיער ועור,
// וכשהוא מתרחק חוזר לגוף הקל של js/crowd.js. מספר הדמויות קבוע ומוגבל, והן עוברות מאדם לאדם.
(function () {
  'use strict';
  const G = window.G, T = THREE, B = G.crowdBits;
  if (!B) return;
  const JEANS = [0x46648a, 0x35506f, 0x5a7690], WHITE = 0xf2f2ee, DARK = 0x16181d;
  const TOPS = [0xeeeeea, 0x2c3e57, 0x7f9dba, 0x8f4440, 0x5d7357, 0xcfc1a4, 0x3a3d42, 0xb9824e, 0x4f7f82, 0xb4babf, 0xc48b92, 0x1f2a44, 0xd0b264, 0x5d7390, 0x22242a, 0x6f9472];
  const PANTS = [0x2b3650, 0x23252b, 0x5b5146, 0x8a7a5e, 0x4a4d52, 0x74705f];
  // k דגם, h גובה, o אפשרויות לדגם, m ביטים של js/crowd.js, w שכיחות; top/bot — צבעים אפשריים (jeans: מרקם הג׳ינס המקורי)
  const S = B.SHORT, H = B.HAIR, L = 0;
  const SHAPES = [
    { t: 'man', k: 'secular1', h: 1.75, m: H | S, w: 5 }, { t: 'man', k: 'secular2', h: 1.78, m: H | S, w: 5 }, { t: 'man', k: 'striped', h: 1.74, m: H | L, w: 4 },
    { t: 'man', k: 'striped', h: 1.76, m: H | B.STRIPES, w: 2, orig: 1, top: [0x6d3a44], jeans: 1 }, { t: 'man', k: 'dati', h: 1.8, m: H | B.BEARD, w: 3 }, { t: 'man', k: 'ido', h: 1.79, m: H | S | B.SNEAK, w: 3 },
    { t: 'man', k: 'worker', h: 1.74, m: H | S, w: 0.8, orig: 1, top: [0xe9ebee], bot: [0x5b8ac0] }, { t: 'man', k: 'suit', h: 1.8, m: H | B.JACKET, w: 1.2, orig: 1, top: [0x1d1e22], bot: [0x1d1e22], o: { tieless: 1 } },
    { t: 'man', k: 'secular1', h: 1.72, m: H | S | B.PACK, w: 2, o: { backpack: 0x2f4f6f }, acc: 0x2f4f6f }, { t: 'man', k: 'secular2', h: 1.8, m: H | S | B.CAP, w: 2, o: { cap: 0x2a3550 }, acc: 0x2a3550 }, { t: 'man', k: 'secular2', h: 1.76, m: H | S | B.GLASSES, w: 2, o: { glasses: true } },
    { t: 'dati', k: 'dati', h: 1.78, m: H | B.KIPPAH | B.BEARD | B.TZITZIT, w: 4, o: { kippah: 0x23315c, tzitzit: true }, acc: 0x23315c }, { t: 'dati', k: 'striped', h: 1.75, m: H | B.KIPPAH | B.TZITZIT, w: 4, o: { kippah: 0x17181c, tzitzit: true }, acc: 0x17181c, top: [WHITE, WHITE, 0xb9cbdd], bot: [0x1c1f27, 0x2b3650] },
    { t: 'dati', k: 'secular2', h: 1.79, m: H | B.KIPPAH | S, w: 3, o: { kippah: 0x3f5a48 }, acc: 0x3f5a48 }, { t: 'dati', k: 'secular1', h: 1.72, m: H | B.KIPPAH | S | B.PACK | B.GLASSES, w: 2, o: { kippah: 0x23315c, glasses: true, backpack: 0x23262d }, acc: 0x23315c },
    { t: 'haredi', k: 'haredi', h: 1.79, m: H | B.HAT | B.BEARD | B.JACKET | B.TZITZIT, w: 5, orig: 1, top: [0x17181c], bot: [0x17181c], o: { hat: 'homburg', tzitzit: true } }, { t: 'haredi', k: 'haredi', h: 1.76, m: H | B.HAT | B.BEARD | B.JACKET | B.GLASSES, w: 3, orig: 1, top: [0x17181c], bot: [0x17181c], o: { hat: 'homburg', glasses: true } },
    { t: 'haredi', k: 'moshe', h: 1.74, m: H | B.HAT | B.BEARD | B.JACKET, w: 2, orig: 1, top: [0x17181c], bot: [0x17181c], hair: [0xc9c5bd, 0x9a958c], o: { hat: 'homburg', shirtFront: true } }, { t: 'haredi', k: 'nachman', h: 1.76, m: H | B.KIPPAH | B.BEARD | B.TZITZIT, w: 2, top: [WHITE], bot: [DARK], acc: 0x101114, o: { kippah: 0x101114, kippahPlain: true, tzitzit: true } },
    { t: 'woman', k: 'w_hilonit', h: 1.67, m: B.LONG | B.SKIRT, w: 5 }, { t: 'woman', k: 'maya', h: 1.62, m: B.LONG | B.SKIRT, w: 4 }, { t: 'woman', k: 'w_hilonit', h: 1.7, m: B.LONG | B.SKIRT | B.GLASSES, w: 2, o: { glasses: true } },
    { t: 'modest', k: 'w_haredit', h: 1.64, m: B.LONG | B.SKIRT, w: 3 },
  ];
  const KT = [0xf2f2ee, 0x7fa3c4, 0xc8707c, 0xe0b84c, 0x5fa07a, 0x9c3b34, 0x4f7f82];
  SHAPES.push(
    { t: 'boy', k: 'secular1', h: 1.25, m: H | S | B.SNEAK, w: 3, top: KT, kid: 1.3 }, { t: 'boy', k: 'striped', h: 1.25, m: H | B.KIPPAH, w: 3, top: [WHITE, WHITE, 0x7fa3c4], bot: [0x1c1f27, 0x2b3650], kid: 1.3, o: { kippah: 0x23315c }, acc: 0x23315c },
    { t: 'boy', k: 'secular2', h: 1.25, m: H | S | B.PACK, w: 3, top: KT, kid: 1.28, o: { backpack: 0x2f7f7a }, acc: 0x2f7f7a }, { t: 'girl', k: 'maya', h: 1.22, m: B.LONG | B.SKIRT, w: 3, top: KT, kid: 1.24 }, { t: 'girl', k: 'w_hilonit', h: 1.25, m: B.LONG | B.SKIRT, w: 2, top: KT, kid: 1.3 },
  );
  for (const [c, w] of [[0x35506b, 2], [0x7a3348, 2], [0x4c6b58, 1.5], [0xc9b8a0, 1.5]]) SHAPES.push({ t: 'modest', k: 'w_datia', h: 1.64, m: B.TICHEL | B.SKIRT, w, o: { tichel: c }, acc: c });
  const LTOPS = [0x9fb8d6, 0x7a2f42, 0x3f7f78, 0xe8e2d4, 0x28483a, 0x1f2d52, 0xc48b92, 0xb9854e, 0x6a5b86, 0x2b2d33], SKIRTS = [0x23273a, 0x4a3040, 0x3b4a3c, 0x8a7862, 0x2a2a2e, 0x6b3a3a, 0x35506b, 0xb9ab97];
  const by = {};
  SHAPES.forEach((s, i) => { s.i = i; s.woman = /woman|modest|girl/.test(s.t); (by[s.t] || (by[s.t] = [])).push(s); });
  const hex = (d, o, h) => { d[o] = ((h >> 16) & 255) / 255; d[o + 1] = ((h >> 8) & 255) / 255; d[o + 2] = (h & 255) / 255; };
  const num = (d, o) => (Math.round(d[o] * 255) << 16) | (Math.round(d[o + 1] * 255) << 8) | Math.round(d[o + 2] * 255);

  // נקרא מ־js/crowd.js אחרי שנבחר מראה לאדם: מתאים אותו לאחד הדגמים, כדי שהמעבר מרחוק לקרוב לא ייראה
  G.castLook = function (p, kind, r) {
    const A = by[kind];
    p.sh = null;
    if (!A) return;
    let q = 0;
    for (const s of A) q += s.w;
    q *= r();
    let s = A[0];
    for (const x of A) { s = x; if ((q -= x.w) < 0) break; }
    const pick = (a) => a[(r() * a.length) | 0], d = p.d;
    p.sh = s;
    p.jeans = !s.woman && !s.orig && !s.bot && r() < 0.5;
    hex(d, 0, pick(s.top || (s.woman ? LTOPS : TOPS)));
    hex(d, 4, s.bot ? pick(s.bot) : s.woman ? pick(SKIRTS) : s.jeans || p.jeans ? pick(JEANS) : pick(PANTS));
    if (s.hair) hex(d, 8, pick(s.hair));
    else if (d[12] + d[13] + d[14] < 1.55) hex(d, 8, pick([0x17120f, 0x1d1511, 0x241812])); // עור כהה: שיער כהה
    if (s.acc !== undefined) hex(d, 16, s.acc);
    // ---------- פנים: מרקם עור לפי גיל וגוון, וצורת פנים משלו לכל אדם ----------
    const g = (x) => ((r() + r() + r()) / 1.5 - 1) * x, tone = d[12] + d[13] + d[14], hl = d[8] + d[9] + d[10], kid = !!s.kid, W = s.woman;
    const old = !kid && hl > 1.5 && Math.abs(d[8] - d[10]) < 0.14;
    p.skin = (W ? 'f' : 'm') + (tone < 1.25 ? 7 : old ? 6 : kid ? pick([1, 2, 3]) : pick([1, 2, 2, 3, 4, 4, 5]));
    // noseW noseD hump noseV tip chinW chinP jaw cheek bone fat mouthW
    p.face = kid ? [g(0.5), -0.3 + g(0.4), g(0.2), g(0.4), 0.3, g(0.5), g(0.3), g(0.4), 0.4 + g(0.5), g(0.4), 0.3 + g(0.5), g(0.5)]
      : [g(1.3) + (tone < 1.25 ? 0.7 : 0), g(1.1) + (W ? -0.15 : 0.15), g(1.2) + (W ? 0 : 0.25), g(1), g(0.9), g(1), g(0.9), g(0.9), g(1), g(1), g(1.1) + (old ? 0.3 : 0), g(1)];
    // ---------- בד: דוגמה, סריגה, כפתורים ----------
    const v = r(), lum = (d[0] + d[1] + d[2]) / 3, mix = (h, t) => { const c = [d[0], d[1], d[2]].map((x, i) => Math.round(G.clamp(G.lerp(x, [(h >> 16) & 255, (h >> 8) & 255, h & 255][i] / 255, t), 0, 1) * 255)); return (c[0] << 16) | (c[1] << 8) | c[2]; };
    const pt = (p.pat = { o: r() * 3, n: 1, f: 0.85 + r() * 0.4 }), con = lum > 0.5 ? mix(pick([0x22304c, 0x5a2a30, 0x2c4a3c, 0x3a3a40]), 0.75) : mix(0xe9e6dc, 0.72);
    let m2 = 0;
    if (!s.orig && !kid) {
      if (W) {
        if (v < 0.3) Object.assign(pt, { t: 4, s: 11 + r() * 10, c: con, a: 0.85 }), (m2 = B.PRINT);
        else if (v < 0.42) Object.assign(pt, { t: 1, s: 22, c: con, a: 0.8 });
        else if (v < 0.68) pt.k = 1;
        else if (v < 0.82) Object.assign(pt, { b: 1, n: 0 });
      } else if (s.m & S) {
        if (v < 0.16) Object.assign(pt, { t: 1, s: 17, c: 0xe0e0e0, a: 0.8 }), (m2 = B.STRIPES);
        else if (v < 0.3) Object.assign(pt, { t: 5, s: 0.715, c: con, a: 0.9 });
        else if (v < 0.5) Object.assign(pt, { b: 1, n: 0 });
      } else {
        if (v < 0.3) Object.assign(pt, { t: 2, s: 14, c: con, a: 0.6, b: 1, n: 0 }), (m2 = B.PLAID);
        else if (v < 0.48) Object.assign(pt, { t: 3, s: 48, c: con, a: 0.6, b: 1, n: 0 });
        else if (v < 0.72) Object.assign(pt, { b: 1, n: 0 });
        else pt.k = 1;
      }
    } else if (kid && v < 0.4) Object.assign(pt, { t: 1, s: 20, c: con, a: 0.85 });
    d[3] = s.m | m2 | (d[3] & B.PHONE);
  };

  // api: scene, CROWD, isTouch, busy(v?) — נעילה משותפת לטעינת דמויות, ready() — אפשר לטעון, ver
  G.makePeople = function (api) {
    const { scene, CROWD, isTouch } = api, MAX = isTouch ? 4 : 12, R_IN = isTouch ? 13 : 24, R_OUT = R_IN + 4;
    const actors = [], look = { x: 0, y: 1.6, z: 0 }, st = {}, HL = [0, 0, 0], HR = [0, 0, 0], HW = [0, 0, 0, 0, 0, 0, 0], HT = [0, 0, 0, 0, 0, 0, 0], hands = [null, null];
    const GT = { arm: 1, sway: 0, lean: 0 }, s0 = (p) => p.woman;
    let N = MAX, tick = 0, loading = 0, wt = 0;
    const phG = new T.BoxGeometry(0.074, 0.155, 0.01), phM = new T.MeshLambertMaterial({ color: 0x15171b, emissive: 0x27405f });
    const free = (a) => { if (a.p) { a.p.act = null; a.p = null; } a.g.visible = false; };
    const drop = (a) => { free(a); scene.remove(a.g); a.rc.dispose(); actors.splice(actors.indexOf(a), 1); };
    function wear(a, p) {
      const d = p.d, s = p.sh;
      a.rc.tint({ top: s.orig ? undefined : num(d, 0), bottom: s.orig ? undefined : num(d, 4), jeans: p.jeans, skin: num(d, 12), hair: num(d, 8) });
      a.rc.person(p.skin, p.face);
      a.rc.pattern(p.pat || {});
      a.p = p;
      p.act = a;
      a.fresh = true;
      a.g.scale.setScalar(a.s.kid ? G.clamp(p.scale / 0.715, 0.88, 1.12) : 1);
    }
    function load(p) {
      const s = p.sh;
      loading = 1;
      api.busy(true);
      const o = Object.assign({ height: s.h, head: s.kid || 1, slim: !!s.kid, free: !s.orig, noBeard: !(s.m & B.BEARD), hair: num(p.d, 8) }, s.o);
      if (s.m & B.BEARD) o.beard = o.hair;
      G.loadNPCChar(api.ver, s.k, o, (rc) => {
        loading = 0;
        api.busy(false);
        const g = new T.Group();
        g.visible = false;
        g.add(rc.group);
        scene.add(g);
        actors.push({ s, rc, g, p: null, dt: 0, id: actors.length, ok: false });
      }, () => {
        api.busy(false);
        setTimeout(() => (loading = 0), 20000);
      });
    }
    const can = (p) => p.on && p.sh && !(p.y > 0.6) && !p.roll && (p.d[27] === 0 || p.prop === 'stroller' || p.att !== undefined) && !(p.rider || p.ride);
    const cand = [];
    function assign(cam, fx, fz) {
      cand.length = 0;
      const add = (p) => {
        if (p.flat || !can(p)) return;
        const dx = p.x - cam.x, dz = p.z - cam.z, d = Math.hypot(dx, dz);
        if (d > R_OUT) return;
        const back = d > 5 && dx * fx + dz * fz < -1;
        p.near = d * (back ? 2.2 : 1) - (p.act ? 2.5 : 0);
        if (p.near < R_IN || p.act) cand.push(p);
      };
      for (const p of CROWD.ppl) add(p);
      for (const p of CROWD.extras) add(p);
      cand.sort((a, b) => a.near - b.near);
      if (cand.length > N) cand.length = N;
      for (const a of actors) if (a.p && (a.p.act !== a || !cand.includes(a.p) || a.p.sh !== a.s)) free(a);
      let want = null;
      for (const p of cand) {
        if (p.act) continue;
        const a = actors.find((q) => !q.p && q.s === p.sh);
        if (a) wear(a, p);
        else if (!want) want = p;
      }
      if (want && !loading && !api.busy() && api.ready()) {
        // מקום לדגם חדש: מוותרים על דמות פנויה מדגם אחר
        if (actors.length >= MAX + (isTouch ? 1 : 4)) {
          const a = actors.find((q) => !q.p);
          if (!a) return;
          drop(a);
        }
        load(want);
      }
    }
    return {
      actors,
      setScale(k) { N = Math.max(isTouch ? 2 : 4, Math.round(MAX * Math.min(1, k + (isTouch ? 0.3 : 0)))); },
      update(dt, cam, fx, fz, on) {
        if (!on) { for (const a of actors) if (a.p) free(a); return; }
        wt += dt;
        if (tick++ % 6 === 0) assign(cam, fx, fz);
        for (const a of actors) {
          const p = a.p;
          if (!p) continue;
          if (!p.on || p.sh !== a.s) { free(a); continue; }
          const g = a.g, d = p.d;
          if (a.fresh) a.rc.teleport();
          g.position.set(p.x, 0.02 + (p.y || 0), p.z);
          g.rotation.y = p.h;
          a.dt += dt;
          const dist = Math.hypot(p.x - cam.x, p.z - cam.z), every = dist < 11 ? 1 : dist < 18 ? 2 : 3;
          if (!a.fresh && (tick + a.id) % every) continue;
          const sit = d[15] > 0.5, w = p.h + d[22];
          st.moving = !sit && (p.v === undefined ? d[11] > 0.05 : p.v > 0.04);
          st.sit = sit;
          st.talk = d[20] > 0.3;
          st.phoneUp = p.phone && !sit;
          st.listen = !!p.listen;
          // אופי ההליכה קבוע לכל אדם: תנופת ידיים, נענוע ונטיית הגוף
          const q = d[19];
          GT.arm = 0.55 + 0.6 * ((q * 7.31) % 1);
          GT.sway = (s0(p) ? 0.05 : 0.02) + 0.035 * ((q * 5.3) % 1);
          GT.lean = -0.03 + 0.1 * ((q * 3.7) % 1);
          st.gait = GT;
          look.x = p.x + Math.sin(w) * 4;
          look.z = p.z + Math.cos(w) * 4;
          look.y = 1.62 + d[23] * 4;
          st.look = look;
          // ידיים: על ידית העגלה, או אוחזות במטרייה
          st.hands = null;
          if (p.prop === 'stroller') {
            HL[0] = 0.2; HR[0] = -0.2; HL[1] = HR[1] = 1.0; HL[2] = HR[2] = 0.42;
            hands[0] = HL; hands[1] = HR; st.hands = hands;
          } else if (p.open) {
            HR[0] = p.woman ? -0.13 : -0.15; HR[1] = 1.34; HR[2] = 0.27;
            hands[0] = null; hands[1] = HR; st.hands = hands;
          } else if (p.wave > 0.15) {
            // נפנוף שלום
            HW[0] = -0.3 + Math.sin(wt * 10) * 0.07; HW[1] = p.woman ? 1.55 : 1.66; HW[2] = 0.2; HW[3] = 0.05; HW[4] = Math.sin(wt * 10) * 0.3; HW[5] = 1; HW[6] = 0.08;
            hands[0] = null; hands[1] = HW; st.hands = hands;
          } else if (p.text && !sit) {
            HT[0] = -0.07; HT[1] = p.woman ? 1.13 : 1.2; HT[2] = 0.3; HT[3] = 0.6; HT[4] = 0.3; HT[5] = 0.55; HT[6] = 0.75;
            hands[0] = null; hands[1] = HT; st.hands = hands;
          }
          if (p.text && !a.ph) { a.ph = new T.Mesh(phG, phM); a.g.add(a.ph); }
          if (a.ph) { a.ph.visible = !!p.text && st.hands === hands && hands[1] === HT; a.ph.position.set(HT[0] + 0.012, HT[1] + 0.05, HT[2] + 0.035); a.ph.rotation.set(-0.75, 0, 0.1); }
          a.rc.update(Math.min(0.2, a.dt), st);
          a.dt = 0;
          a.fresh = false;
          g.visible = true;
        }
        // דמות חדשה: עד שכרטיס המסך מכין את כל החלקים שלה, הגוף הקל נשאר מצויר במקומה
        for (const a of actors) if (!a.ok && a.g.visible) a.ok = a.rc.ready();
      },
    };
  };
})();
