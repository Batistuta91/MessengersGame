// נסיעה באוטובוס: מחכים בתחנה, עולים, בוחרים לאן, וירדים בתחנה.
// האוטובוס הוא רכב רגיל מהתנועה (js/traffic.js): נוסע ברחובות, עוצר ברמזורים ובתחנות. כאן — התחנות, הנהג, השילוט ופנים האוטובוס.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  const EYE = [-0.8, 1.6, 2.0]; // המושב של השחקן: ליד החלון, בצד המדרכה (צד הדלתות = x שלילי)
  const DOORS = [[4.05, 5.35], [-0.65, 0.95], [-5.0, -3.85]];

  // ================= פנים האוטובוס =================
  function interior(isTouch) {
    const K = G.RIDE_KIT, { box, cyl, sph, rod } = K, P = [], add = (...a) => P.push(a), r = G.rng(4711);
    const WALL = '#d9dcdb', DARK = '#2a2d31', POLE = '#f2b81c', SEAT = '#2c5f9e', SEAT2 = '#234b7e';
    // רצפה, תקרה ותעלת מיזוג
    add(box(2.4, 0.06, 11.7), '#5a5e63', 0, 0.36, 0);
    add(box(0.62, 0.012, 11.2), '#74797e', 0, 0.397, 0);
    add(box(2.4, 0.06, 11.7), '#eceeec', 0, 2.9, 0);
    for (const s of [-1, 1]) {
      add(box(0.34, 0.24, 11.4), '#e2e5e3', s * 1.02, 2.74, 0, 0, 0, s * 0.5);
      add(box(0.12, 0.03, 10.6), '#ffffff', s * 0.62, 2.86, 0);
    }
    // דפנות: לוח תחתון, מסגרת חלון ועמודים — רק היכן שאין דלת
    const wall = (s, a, b) => {
      const L = b - a, m = (a + b) / 2;
      add(box(0.06, 0.86, L), WALL, s * 1.19, 0.79, m);
      add(box(0.1, 0.05, L), DARK, s * 1.17, 1.225, m);
      add(box(0.06, 0.34, L), WALL, s * 1.19, 2.62, m);
      const n = Math.max(1, Math.round(L / 1.5));
      for (let i = 0; i <= n; i++) add(box(0.06, 1.26, 0.075), DARK, s * 1.19, 1.85, a + (L * i) / n);
    };
    wall(1, -5.8, 5.75);
    let at = -5.8;
    for (const [a, b] of DOORS.slice().reverse()) {
      wall(-1, at, a);
      at = b;
      // דלת כפולה: מסגרות דקות, משקוף ומאחז
      for (const z of [a + 0.03, (a + b) / 2, b - 0.03]) add(box(0.05, 2.1, 0.06), DARK, -1.19, 1.43, z);
      add(box(0.07, 0.4, b - a), '#c9cdcc', -1.18, 2.66, (a + b) / 2);
      add(box(0.05, 0.12, b - a), DARK, -1.19, 0.46, (a + b) / 2);
      for (const z of [a - 0.12, b + 0.12]) if (z < 5.6) P.push(rod([-0.98, 0.4, z], [-0.98, 2.75, z], 0.018, POLE));
      add(box(0.05, 0.09, 0.07), '#c8322a', -0.98, 1.5, b + 0.12 < 5.6 ? b + 0.09 : a - 0.09);
    }
    wall(-1, at, 5.75);
    // קיר אחורי
    add(box(2.4, 1.1, 0.06), WALL, 0, 0.9, -5.85);
    add(box(2.4, 0.4, 0.06), WALL, 0, 2.68, -5.85);
    // חזית: דשבורד, שמשה ותא הנהג
    add(box(2.36, 0.62, 0.3), DARK, 0, 0.72, 5.72);
    add(box(2.3, 0.06, 0.46), '#1c1e21', 0, 1.05, 5.62, 0.12);
    add(box(2.4, 0.42, 0.1), DARK, 0, 2.68, 5.72);
    for (const s of [-1, 1]) add(box(0.08, 1.6, 0.1), DARK, s * 1.16, 1.8, 5.78);
    add(box(0.9, 0.2, 0.3), '#1c1e21', 0.62, 1.12, 5.5, -0.3);
    add(new T.TorusGeometry(0.24, 0.018, 8, 26), '#0f1012', 0.62, 1.2, 5.22, -1.0);
    P.push(rod([0.62, 0.95, 5.45], [0.62, 1.19, 5.23], 0.025, '#0f1012'));
    add(box(0.05, 1.0, 1.0), '#c3c8c9', 0.1, 0.9, 4.5);
    add(box(1.05, 1.0, 0.05), '#c3c8c9', 0.64, 0.9, 3.95);
    P.push(rod([0.1, 0.4, 3.95], [0.1, 2.85, 3.95], 0.02, POLE), rod([0.1, 1.5, 3.95], [1.16, 1.5, 3.95], 0.014, POLE));
    // מכונת התיקוף
    add(box(0.16, 0.26, 0.09), '#1f6fb5', 0.1, 1.42, 3.86);
    add(box(0.11, 0.09, 0.02), '#bfe9ff', 0.1, 1.48, 3.81);
    // מאחזים צהובים ורצועות
    for (const s of [-1, 1]) {
      P.push(rod([s * 0.42, 2.42, -5.4], [s * 0.42, 2.42, 3.8], 0.017, POLE));
      for (let z = -4.8; z < 3.6; z += 1.7) P.push(rod([s * 0.42, 2.42, z], [s * 0.42, 2.86, z], 0.012, POLE));
      for (let z = -4.4; z < 3.6; z += 0.85) { add(box(0.025, 0.2, 0.012), '#3a3d41', s * 0.42, 2.31, z); add(new T.TorusGeometry(0.05, 0.01, 6, 14), '#e9e9e6', s * 0.42, 2.17, z, 0, Math.PI / 2); }
    }
    for (const z of [1.15, -0.85, -3.6]) P.push(rod([0.34, 0.4, z], [0.34, 2.86, z], 0.018, POLE));
    // מושבים
    const seats = [];
    const seat = (x, z) => {
      add(box(0.45, 0.09, 0.44), SEAT, x, 0.84, z);
      add(box(0.45, 0.62, 0.07), SEAT, x, 1.17, z - 0.24, -0.12);
      add(box(0.38, 0.5, 0.02), SEAT2, x, 1.17, z - 0.2, -0.12);
      add(box(0.47, 0.64, 0.03), '#3d4146', x, 1.17, z - 0.285, -0.12);
      add(box(0.3, 0.42, 0.3), '#3d4146', x, 0.6, z);
      P.push(rod([x - 0.17, 1.49, z - 0.29], [x + 0.17, 1.49, z - 0.29], 0.016, POLE));
      seats.push([x, z]);
    };
    for (let z = 3.1; z > -5.6; z -= 0.86) { seat(0.92, z); seat(0.46 + 0.0, z); }
    for (const z of [3.1, 2.24, 1.4, -1.35, -2.2, -3.05]) { seat(-0.92, z); if (z !== 2.24) seat(-0.47, z); }
    // הנהג
    add(box(0.52, 0.12, 0.5), '#24272b', 0.62, 0.92, 4.62);
    add(box(0.52, 0.86, 0.1), '#24272b', 0.62, 1.35, 4.34, -0.1);
    const mesh = new T.Mesh(K.fuse(P), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // שלט ״התחנה הבאה״ מעל הנהג
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 112;
    const tex = new T.CanvasTexture(c), sign = new T.Mesh(new T.PlaneGeometry(1.75, 0.19), new T.MeshBasicMaterial({ map: tex }));
    sign.position.set(-0.05, 2.62, 5.6);
    sign.rotation.y = Math.PI;
    const g = new T.Group();
    g.add(mesh, sign);
    let was = '';
    return {
      group: g,
      write(s) {
        if (s === was) return;
        was = s;
        const q = c.getContext('2d');
        q.fillStyle = '#0d0a05';
        q.fillRect(0, 0, 1024, 112);
        q.fillStyle = '#ffb52a';
        q.font = 'bold 66px Rubik, Arial, sans-serif';
        q.textAlign = 'center';
        q.textBaseline = 'middle';
        q.direction = 'rtl';
        q.fillText(s, 512, 60, 990);
        tex.needsUpdate = true;
      },
    };
  }

  // api: scene, W, A, TR, player, S, M, isTouch, toast, addJoy, save, target(), talk(npc), setDrv(v), getDrv(), stand(x, z), noVehicles(), clock(sec), view()
  G.makeBusRide = function (api) {
    const { scene, W, A, TR, player, isTouch, toast } = api, B = TR.bus;
    if (!B) return null;
    // רק תחנות בתוך העיר: הכבישים והסככות ממשיכים גם מעבר לגבול
    const inCity = (s) => !W.out || W.out(s.x, s.z) < -25, STOPS = B.stops.filter(inCity);
    if (!STOPS.length) return null;
    const el = document.createElement('div');
    el.id = 'bus-bar';
    el.className = 'hidden';
    el.innerHTML = '<div class="bb-t"><b></b><small></small></div><div class="bb-b"></div>';
    document.getElementById('hud').appendChild(el);
    const fade = document.createElement('div');
    fade.id = 'bus-fade';
    document.body.appendChild(fade);
    const tEl = el.querySelector('b'), sEl = el.querySelector('small'), bEl = el.querySelector('.bb-b');
    let sig = '';
    function bar(t, s, btns) {
      el.classList.toggle('hidden', !t);
      if (!t) { sig = ''; return; }
      if (tEl.textContent !== t) tEl.textContent = t;
      if (sEl.textContent !== s) sEl.textContent = s;
      const k = btns.map((b) => b[0]).join('|');
      if (k === sig) return;
      sig = k;
      bEl.textContent = '';
      for (const [label, fn, key, hot] of btns) {
        const b = document.createElement('button');
        b.className = 'bb' + (hot ? ' hot' : '');
        b.textContent = label;
        if (!isTouch && key) { const q = document.createElement('kbd'); q.textContent = key; b.appendChild(q); }
        b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); fn(); });
        bEl.appendChild(b);
      }
    }

    // ---------- שמות התחנות: הרחוב והרחוב החוצה, או מקום מוכר לידו ----------
    const cut = (s) => s.replace(/^(רחוב|שדרות|שד׳|דרך) /, '');
    function nameOf(s) {
      if (s.name) return s.name;
      const he = (o) => o.rd.name && /[א-ת]/.test(o.rd.name), n = W.nearestRoad(s.x, s.z, 30, he), main = n ? n.seg.rd.name : '';
      let place = null, pd = 120;
      for (const p of W.places) if (p.he && p.r >= 8) { const d = Math.hypot(p.x - s.x, p.z - s.z) - p.r; if (d < pd && p.he !== main) { pd = d; place = p.he; } }
      const q = W.nearestRoad(s.x, s.z, 140, (o) => he(o) && o.rd.name !== main && o.rd.cls !== 'path');
      const b = place || (q && q.seg.rd.name) || '';
      return (s.name = (main ? cut(main) : W.cityName) + (b ? (place ? ' · ' : ' / ') + cut(b) : ''));
    }
    const reachable = (s) => s.to || (s.to = (inCity(s) ? B.from(s, 5200).filter((o) => o[1] > 180 && inCity(o[0])) : []));
    const line = (c) => (G.VEH && G.VEH.line && c.route !== undefined ? G.VEH.line(c.route) : ['1', W.cityName]);
    const near = () => {
      let b = null, bd = 6.5;
      for (const s of ALL) { const d = Math.hypot(s.x - player.x, s.z - player.z); if (d < bd) { bd = d; b = s; } }
      return b;
    };
    // סככות שאף קו לא מגיע אליהן (למשל בצד הלא נכון של רחוב חד־סטרי)
    const ALL = STOPS.concat((W.busStops || []).filter((q) => !STOPS.some((s) => s.x === q[0] && s.z === q[1])).map((q) => ({ x: q[0], z: q[1], to: [] })));
    function elsewhere(s) {
      let b = null, bd = 1e9;
      for (const o of STOPS) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < bd && reachable(o).length > 2) { bd = d; b = o; } }
      if (!b) return toast('🚏 אין כאן קווים היום');
      toast('🚏 מכאן אין קו. התחנה הפעילה הקרובה: ' + nameOf(b) + ', ' + km(bd) + ' — סימנתי במפה', 'gold');
      api.mark(b.x, b.z);
    }
    const door = (c, z, o) => [c.x - c.dz * (c.hw + o) + c.dx * z, c.z + c.dx * (c.hw + o) + c.dz * z];
    const km = (d) => (d > 950 ? (d / 1000).toFixed(1) + ' ק״מ' : Math.max(10, Math.round(d / 10) * 10) + ' מ׳');

    // ---------- הנוסע ----------
    const drv = {
      id: 'bus', type: 'bus', bus: true, x: 0, z: 0, h: 0, v: 0, lean: 0, turn: 0, slip: 0, hornCd: 0, inside: true, eye: EYE,
      auto: () => ({}), canExit: true,
      P: { hide: true, len: 12, r: 1.3, max: 16, acc: 1, cam: 13, camH: 3.3, offs: [0], name: 'אוטובוס', icon: '🚌', seat: 1 },
      m: { group: new T.Group(), body: new T.Group() },
    };
    // הנוסעים והנהג: אנשים מהקהל של הרחוב (js/crowd.js), יושבים. [x, z, סוג, טלפון ביד]
    const SIT = [[0.62, 4.62, 'man'], [0.92, 2.24, 'dati'], [0.46, 1.38, 'modest'], [-0.92, 3.1, 'haredi', 1], [0.92, 0.52, 'man', 1], [-0.47, 3.1, 'woman'], [0.46, -1.2, 'modest'], [-0.92, -2.2, 'dati', 1], [0.92, -3.78, 'woman']];
    let folk = null;
    function seatFolk(on) {
      if (!api.CROWD) return;
      if (!folk && on) folk = SIT.map(([x, z, k, ph]) => { const p = api.CROWD.dress(api.CROWD.extra({ solid: false, flat: true }), k); p.sx = x; p.sz = z; p.ph = ph; p.scale = 1; p.seed = p.d[7] * 9; api.CROWD.sit(p, !!ph); return p; });
      if (!folk) return;
      const fx = Math.sin(bus ? bus.h : 0), fz = Math.cos(bus ? bus.h : 0);
      for (const p of folk) {
        p.on = !!(on && bus);
        if (!p.on) continue;
        p.x = bus.x + fz * p.sx + fx * (p.sz - 0.06);
        p.z = bus.z - fx * p.sx + fz * (p.sz - 0.06);
        p.y = 0.4;
        p.h = bus.h;
      }
    }
    let bus = null, dest = null, inner = null, wait = null, ring = false, skipping = false, last = null, chatted = null;
    const riding = () => api.getDrv() === drv;

    function waitFor(s) {
      wait = { s, c: null, t: 0, n: 0 };
      order();
      A.click();
    }
    function order() {
      const f = api.view();
      const c = B.call(wait.s, { px: player.x, pz: player.z, vx: f.x, vz: f.z });
      wait.c = c;
      wait.retry = c ? 55 : 2;
      wait.n++;
      if (!c && wait.n > 3) {
        // אין מאיפה לשלוח: האוטובוס פשוט מגיע
        const o = TR.cars.find((q) => q.bus && !q.goal);
        if (o) { wait.c = o; wait.t = 0; wait.retry = 55; hop(o, wait.s, () => {}); o.goal = wait.s; }
      }
    }
    function cancelWait() {
      if (!wait) return;
      if (wait.c) B.free(wait.c);
      wait = null;
      bar();
    }
    // אוטובוס שעומד עכשיו בתחנה שלידי
    const goes = (s) => (s.ok === undefined ? (s.ok = reachable(s).length > 0 && options(s).length > 0) : s.ok);
    function atStop() {
      for (const c of TR.cars) {
        if (!c.bus || !c.e || !c.at || c.v > 0.05 || !(c.dwell > 0) || !goes(c.at)) continue;
        const d = door(c, c.len / 2 - 1.3, 0.8);
        if (Math.hypot(player.x - d[0], player.z - d[1]) < 3.2 || Math.hypot(player.x - c.at.x, player.z - c.at.z) < 6) return c;
      }
      // אוטובוס שעומד בפקק או ברמזור: אם עומדים ממש ליד אחת הדלתות, הנהג פותח
      for (const c of TR.cars) {
        if (!c.bus || !c.e || !c.e.link || c.v > 0.05 || !(c.idle > 0.6) || c.x === 1e5 || Math.abs(c.x - player.x) + Math.abs(c.z - player.z) > 14) continue;
        for (const z of [c.len / 2 - 1.3, 0.15, -4.4]) { const d = door(c, z, 0.8); if (Math.hypot(player.x - d[0], player.z - d[1]) < 1.9) return c; }
      }
      return null;
    }

    // ---------- בחירת יעד אצל הנהג ----------
    function options(s) {
      const all = reachable(s), out = [], used = new Set([nameOf(s)]);
      const put = (o, tag) => { const n = nameOf(o[0]); if (used.has(n)) return false; used.add(n); out.push({ s: o[0], t: (tag ? tag + ' ' : '') + n + ' · ' + km(o[1]) }); return true; };
      const best = (p, tag) => {
        if (!p) return;
        const here = Math.hypot(p.x - s.x, p.z - s.z);
        let b = null, bd = here - 120;
        for (const o of all) { const d = Math.hypot(p.x - o[0].x, p.z - o[0].z); if (d < bd) { bd = d; b = o; } }
        if (b) put(b, tag);
      };
      best(api.target(), '⭐ ליעד שלכם:');
      best(W.places.chabadDoor, '🏠 לבית חב״ד:');
      // השאר: מפוזרים בעיר — כל פעם התחנה הרחוקה ביותר ממה שכבר ברשימה
      const pool = all.slice();
      while (pool.length && out.length < 11) {
        let k = 0, kd = -1;
        for (let i = 0; i < pool.length; i++) { let d = Math.hypot(pool[i][0].x - s.x, pool[i][0].z - s.z); for (const o of out) d = Math.min(d, Math.hypot(pool[i][0].x - o.s.x, pool[i][0].z - o.s.z)); if (d > kd) { kd = d; k = i; } }
        put(pool.splice(k, 1)[0]);
      }
      return out;
    }
    const HELLO = ['עלה, עלה, שליח! לאן נוסעים?', 'בוקר אור! תחזיקו חזק. לאן צריך?', 'שלום לך! הרב־קו בסדר. באיזו תחנה יורדים?', 'אהלן שליח! מזמן לא ראיתי אותך בקו. לאן?'];
    function board(c) {
      const no = api.noVehicles();
      if (no) return toast(no);
      const s = c.at || { e: c.e, t: c.t, x: player.x, z: player.z }, opt = options(s);
      if (!opt.length) return toast('🚌 מהתחנה הזו הקו לא ממשיך הלאה');
      const L = line(c), pick = (o) => ({ t: o.t, fx: () => start(c, s, o.s) });
      const nodes = {}, per = 4;
      const pages = Math.ceil(opt.length / per);
      for (let i = 0; i < pages; i++)
        nodes[i ? 'p' + i : 'a'] = {
          s: 'npc', t: i ? 'יש גם את אלה בדרך. לאן?' : HELLO[(Math.random() * HELLO.length) | 0],
          c: opt.slice(i * per, i * per + per).map(pick).concat(i < pages - 1 ? [{ t: 'עוד תחנות…', go: 'p' + (i + 1) }] : [], [{ t: 'לא משנה, אני יורד', fx: () => { c.keep = false; } }]),
        };
      c.keep = true;
      api.talk({ phone: true, id: 'driver', def: { id: 'driver', name: 'הנהג', role: 'קו ' + L[0] }, x: c.x, z: c.z, nodes });
    }

    function start(c, from, to) {
      if (wait && wait.c && wait.c !== c) B.free(wait.c);
      wait = null;
      bus = c;
      last = from;
      ring = false;
      c.rider = true;
      c.keep = false;
      c.stay = 1.2;
      dest = to;
      if (from.rev) {
        // תחנה אחרונה: האוטובוס מסתובב
        skipping = true;
        fade.classList.add('on');
        B.turn(c, from);
        setTimeout(() => { skipping = false; fade.classList.remove('on'); }, 700);
      }
      if (!B.send(c, to)) { B.free(c); bus = null; return toast('🚌 הדרך לשם חסומה עכשיו'); }
      if (!inner) { inner = interior(isTouch); scene.add(inner.group); }
      drv.inside = true;
      drv.feel = null;
      sync(0);
      api.setDrv(drv, -0.2);
      A.door('bus');
      toast(api.pay(8) ? '💳 רב־קו: 8 ₪ · נסיעה טובה!' : '🚌 אין יתרה ברב־קו — הנהג: ״עלה, צדיק. פעם הבאה״');
      if (!api.S.flags.busTip) {
        api.S.flags.busTip = true;
        toast(isTouch ? '🚌 גררו כדי להביט מהחלון. הכפתורים למטה: עצירה, מבט מבחוץ ודילוג' : '🚌 העכבר מביט מהחלון · E עצירה וירידה · V מבט מבחוץ · N דילוג ליעד', 'gold');
      }
    }

    // ---------- ירידה ----------
    function off() {
      const c = bus, S = [];
      // מהדלת האמצעית אל המדרכה, ואם תפוס — לאורך האוטובוס
      for (const o of [1.3, 1.8, 2.4, 0.95]) for (const z of [0.15, 1.6, -1.4, 4.6, 3, -3, -4.4]) S.push(door(c, z, o));
      for (const [ox, oz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6], [2.6, 0], [-2.6, 0], [0, 2.6], [0, -2.6]]) if (c.at) S.push([c.at.x + ox, c.at.z + oz]);
      const p = S.find((q) => api.stand(q[0], q[1])) || S[0];
      const name = c.at ? nameOf(c.at) : '';
      bus = dest = null;
      B.free(c);
      c.stay = Math.max(c.stay, 3);
      player.x = p[0];
      player.z = p[1];
      player.rot = Math.atan2(p[0] - c.x, p[1] - c.z);
      bar();
      api.setDrv(null);
      if (inner) inner.group.visible = false;
      seatFolk(false);
      A.door('bus');
      if (name) toast('🚏 ירדתם בתחנת ' + name, 'gold');
      api.save();
    }
    const stopped = () => bus && bus.at && bus.dwell > 0 && bus.v < 0.05;
    function act() {
      if (skipping) return;
      if (stopped()) return off();
      ring = !ring;
      A.bell();
      toast(ring ? '🔔 עוצרים בתחנה הבאה' : 'ממשיכים בנסיעה');
    }
    function skip() {
      if (skipping || !bus) return;
      if (api.timed()) return toast('⏱ באמצע משימה עם שעון — ממשיכים בנסיעה רגילה');
      skipping = true;
      const A1 = B.ahead(bus), rest = A1.length ? A1[A1.length - 1][1] : 0;
      fade.classList.add('on');
      setTimeout(() => {
        if (bus && dest) {
          B.jump(bus, dest);
          bus.keep = bus.rider = true; // הדלתות פתוחות עד שהמסך חוזר
          sync(0);
          api.clock(rest / 7);
        }
        let n = 0;
        const done = () => { if (++n < 40 && (n < 8 || (W.tileBusy && W.tileBusy()))) return setTimeout(done, 100); skipping = false; if (bus) bus.keep = false; fade.classList.remove('on'); };
        done();
      }, 420);
    }
    // מסך שחור קצר, ובינתיים האוטובוס עובר לתחנה s (מוצא מפקק שלא נפתר)
    function hop(c, s, then) {
      skipping = true;
      fade.classList.add('on');
      setTimeout(() => {
        B.jump(c, s);
        c.keep = true;
        then(c);
        setTimeout(() => { skipping = false; c.keep = false; fade.classList.remove('on'); }, 900);
      }, 420);
    }
    function view() {
      drv.inside = !drv.inside;
      sig = '';
    }

    // ---------- כל תמונה ----------
    function sync(dt) {
      drv.x = player.x = bus.x;
      drv.z = player.z = bus.z;
      if (dt > 0) drv.turn = G.clamp(G.wrapAngle(bus.h - drv.h) / dt / 1.4, -1, 1);
      drv.h = player.rot = bus.h;
      drv.v = bus.v;
      player.moving = false;
      if (dt > 0) G.FEEL.step(drv, dt, W, true);
    }
    let hud = 0, called = '';
    const jam = { x: 0, z: 0, t: 0 };
    function ride(dt) {
      if (!bus) return;
      const c = bus, L = B.ahead(c), n = L[0], end = L[L.length - 1];
      // המסלול אבד (הרכב הוצב מחדש): יורדים בתחנה האחרונה שעברנו
      if (!c.goal || !c.e || c.x === 1e5) {
        if (!B.send(c, dest)) { B.jump(c, dest); c.rider = true; }
        c.rider = true;
        return;
      }
      if (c.at && c.at !== last) { last = c.at; A.door('bus'); }
      if (stopped() && !skipping) {
        if (c.at === dest) { api.addJoy(1); return off(); }
        if (ring) return off();
      }
      // תקועים בפקק: אחרי דקה הנהג לוקח דרך עוקפת אל התחנה הבאה
      if (Math.hypot(c.x - jam.x, c.z - jam.z) > 25 || stopped()) { jam.x = c.x; jam.z = c.z; jam.t = 0; }
      else if ((jam.t += dt) > 60 && !skipping) {
        jam.t = 0;
        toast('🚧 פקק! הנהג לוקח דרך עוקפת');
        return hop(c, n ? n[0] : dest, () => { c.rider = true; if (n && n[0] !== dest) B.send(c, dest); if (bus === c) sync(0); });
      }
      if ((hud -= dt) > 0) return;
      hud = 0.2;
      const nx = stopped() ? c.at : n && n[0], nm = nx ? nameOf(nx) : nameOf(dest);
      const t = stopped() ? 'תחנת ' + nm : 'התחנה הבאה: ' + nm;
      inner.write(ring && !stopped() ? '● עוצר ●  ' + nm : t);
      if (!stopped() && nx && called !== nm && n[1] < 140) { called = nm; if (nx === dest) toast('🚌 מתקרבים ליעד: ' + nm, 'gold'); }
      bar(t, 'קו ' + line(c)[0] + ' ליעד: ' + nameOf(dest) + (end ? ' · עוד ' + km(end[1]) : ''), [
        [stopped() ? '🚏 לרדת כאן' : ring ? '🔔 עוצרים בתחנה הבאה' : '🔔 עצור', act, 'E', stopped() || ring],
        [drv.inside ? '🚌 מבחוץ' : '💺 מבפנים', view, 'V'],
        ['⏩ דילוג', skip, 'N'],
      ]);
    }
    function idle(dt) {
      if (!wait) return;
      const { s, c } = wait, d = Math.hypot(player.x - s.x, player.z - s.z);
      if (d > 28) { toast('🚏 התרחקתם מהתחנה — האוטובוס ימשיך בלעדיכם'); return cancelWait(); }
      wait.t += dt;
      wait.retry -= dt;
      if (skipping) return;
      const lost = !c || c.goal !== s, here = !lost && c.at === s && c.v < 0.05 && c.dwell > 0;
      // עומד כאן אוטובוס (גם אם זה לא זה שהוזמן): אפשר לעלות
      const any = here ? c : atStop();
      if (any && !here) return bar('🚌 קו ' + line(any)[0] + ' כאן!', isTouch ? 'לחצו ״פעולה״ או ״לעלות״' : 'לחצו E או ״לעלות״', [['לעלות', () => board(any), 'E', true]]);
      // לא הגיע גם אחרי יותר מדקה: מחכים עוד רגע והוא כאן
      if (!here && !lost && wait.t > 70 && !skipping) { wait.t = 0; return hop(c, s, () => {}); }
      if (here) {
        wait.here = (wait.here || 0) + dt;
        c.keep = wait.here < 40;
        if (!c.keep) { toast('🚌 האוטובוס יצא'); return cancelWait(); }
        const L = line(c);
        return bar('🚌 קו ' + L[0] + ' הגיע!', isTouch ? 'לחצו ״פעולה״ או ״לעלות״' : 'לחצו E או ״לעלות״', [['לעלות', () => board(c), 'E', true]]);
      }
      // הלך לאיבוד בדרך או נתקע רחוק: שולחים אחר
      const L0 = lost ? null : B.ahead(c);
      if (L0 && L0.length && L0[L0.length - 1][1] < 70 && wait.retry < 5) wait.retry = 5;
      if (lost ? wait.retry < 0 || c : wait.retry < 0) { if (c && !lost) B.free(c); return order(); }
      const L = L0, left = L && L.length ? L[L.length - 1][1] : 200;
      bar('🚏 ' + nameOf(s), lost ? 'האוטובוס בדרך…' : 'קו ' + line(c)[0] + ' ל' + line(c)[1] + ' · יגיע בעוד ' + (left < 45 ? 'רגע' : 'כ־' + Math.max(10, Math.round(left / 7 / 5) * 5) + ' שניות'), [['לא לחכות', cancelWait]]);
    }
    return {
      drv, ride, idle, act, skip, view, nameOf, stops: STOPS,
      get bus() { return bus; }, get dest() { return dest; }, get wait() { return wait; }, get inner() { return inner; },
      // המיקום לשמירה בזמן נסיעה: התחנה האחרונה, לא אמצע הכביש
      savePos: () => (last ? { x: last.x, z: last.z } : null),
      after(dt) {
        if (!riding() || !bus) return;
        sync(dt);
        const v = drv.inside && api.first();
        inner.group.visible = v;
        if (v) { inner.group.position.set(bus.x, 0, bus.z); inner.group.rotation.y = bus.h; }
        seatFolk(v);
      },
      interactable() {
        const c = atStop();
        if (c) { const d = door(c, c.len / 2 - 1.3, 0.8); return { label: 'לעלות לקו ' + line(c)[0], run: () => board(c), x: d[0], z: d[1], prio: true }; }
        const s = !wait && near();
        if (!s) return null;
        if (!goes(s)) return { label: 'לבדוק בלוח התחנה 🚏', run: () => elsewhere(s), x: s.x, z: s.z };
        return { label: 'לחכות לאוטובוס 🚌', run: () => { const no = api.noVehicles(); if (no) toast(no); else waitFor(s); }, x: s.x, z: s.z };
      },
      board, start, waitFor,
    };
  };
})();
