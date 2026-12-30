// הכוונה בדרך ליעד: חצים צהובים על הכביש, הוראת הפנייה הבאה למעלה, וקול. המסלול עצמו מחושב ב־game.js (gps.route)
(function () {
  const G = (window.G = window.G || {});
  const T = window.THREE;

  // המרחק בעברית: 340 מ׳, 1.2 ק״מ
  const dist = (m) => (m >= 950 ? (m / 1000).toFixed(1) + ' ק״מ' : Math.max(10, Math.round(m / 10) * 10) + ' מ׳');
  const say = (m) => (m >= 950 ? (m / 1000).toFixed(1) + ' קילומטר' : Math.max(10, Math.round(m / 10) * 10) + ' מטר');

  // נקודה על המסלול במרחק s מההתחלה
  function walker(P) {
    const L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const len = L[L.length - 1];
    let k = 1;
    return {
      len,
      at(s) {
        s = Math.max(0, Math.min(len, s));
        while (k > 1 && L[k - 1] > s) k--;
        while (k < P.length - 1 && L[k] < s) k++;
        const d = L[k] - L[k - 1] || 1, t = (s - L[k - 1]) / d;
        return [P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t];
      },
    };
  }

  // הפנייה הבאה. מודדים כיוון לפני ואחרי על פני כמה מטרים, כך שעיקול בכביש או מעבר ישר בכיכר לא נחשבים פנייה
  // h0: לאן פונים עכשיו (בתחילת המסלול אין עדיין ״לפני״ למדוד ממנו)
  function nextTurn(R, W, h0) {
    const dir = (a, b) => { const p = R.at(a), q = R.at(b); return Math.atan2(q[0] - p[0], q[1] - p[1]); };
    const road = (s) => { const p = R.at(s), q = W.nearestRoad(p[0], p[1], 20); return (q && q.seg.rd.name) || ''; };
    const max = Math.min(R.len - 14, 1500);
    let best = 0, bs = 0;
    for (let s = 8; s < max; s += 4) {
      const a = G.wrapAngle(dir(s + 9, s + 21) - (s < 15 ? (h0 === undefined ? dir(0, 4) : h0) : dir(Math.max(0, s - 21), s - 9)));
      if (Math.abs(a) > 0.72) { if (Math.abs(a) > Math.abs(best)) { best = a; bs = s; } continue; }
      if (!best) continue;
      const to = road(bs + 24), from = road(Math.max(0, bs - 24));
      if (!to || to !== from || Math.abs(best) > 1.2) return { s: bs, a: best, to: to !== from ? to : '' };
      best = 0; // אותו רחוב שמתעקל
    }
    return best ? { s: bs, a: best, to: road(bs + 24) } : null;
  }

  G.makeNav = function (api) {
    const { scene, W, onCancel } = api, N = 14, GAP = 5.5;
    const el = document.getElementById('nav'), q = (s) => el.querySelector(s);
    q('.nv-x').addEventListener('click', (e) => { e.stopPropagation(); onCancel(); });

    // חץ שטוח על הכביש
    const shape = new T.Shape([[0, 1.05], [1.05, -0.05], [1.05, -0.8], [0, 0.3], [-1.05, -0.8], [-1.05, -0.05]].map(([x, y]) => new T.Vector2(x, y)));
    const geo = new T.ShapeGeometry(shape);
    geo.rotateX(Math.PI / 2); // קדימה = ‎+z‎
    const mat = new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.88, depthWrite: false, side: T.DoubleSide });
    const chev = [];
    for (let i = 0; i < N; i++) { const m = new T.Mesh(geo, mat); m.visible = false; m.renderOrder = 4; m.frustumCulled = false; scene.add(m); chev.push(m); }
    const beam = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 14, 24, 1, true), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.26, side: T.DoubleSide, depthWrite: false }));
    beam.visible = false;
    scene.add(beam);

    // שלט חצים גדול שמרחף מעל הצומת שבו פונים — רואים אותו גם מעל הרכב
    const board = new T.Group(), bGeo = new T.ShapeGeometry(shape), plate = new T.Mesh(new T.PlaneGeometry(6.4, 2.5), new T.MeshBasicMaterial({ color: 0x0c4a30, side: T.DoubleSide }));
    board.add(plate);
    for (let i = 0; i < 3; i++) { const m = new T.Mesh(bGeo, new T.MeshBasicMaterial({ color: 0xffd23f, side: T.DoubleSide })); m.rotation.z = -Math.PI / 2; m.position.set((i - 1) * 1.7 - 0.1, 0, 0.05); m.scale.setScalar(0.95); board.add(m); }
    board.visible = false;
    scene.add(board);

    let phase = 0, think = 0, turn = null, len = 0, on = false, told = '', last = null, html = '';
    const off = () => { if (!on) return; on = false; el.classList.add('hidden'); for (const m of chev) m.visible = false; beam.visible = board.visible = false; html = ''; };
    const speak = (key, text) => { if (told === key) return; told = key; if (G.voice && !G.voice.speaking) G.voice.speak(text, 'narr'); };
    const api2 = {
      get turn() { return turn; }, get len() { return len; }, chev, beam, board,
      reset() { told = ''; last = null; think = 0; },
      // o: {on, route, x, z, h, v, drive, end:{x,z}, name}
      update(dt, o) {
        if (!o.on || !o.route || o.route.length < 2) return off();
        if (!on) { on = true; el.classList.remove('hidden'); think = 0; }
        // הקטע הראשון הוא רק מהשחקן אל ציר הכביש: לא מודדים עליו פניות
        const r = o.route, R = walker(r.length > 3 && Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) < 16 ? r.slice(1) : r);
        len = R.len;
        phase = (phase + dt * (o.drive ? 5 : 2.4)) % GAP;
        const k = o.drive ? 1.5 : 0.62, side = o.drive ? 1.5 : 0, gap = o.drive ? GAP : 3.2;
        chev.forEach((m, i) => {
          const s = (o.drive ? 7 : 2.4) + i * gap + (phase / GAP) * gap;
          m.visible = s < R.len - 1;
          if (!m.visible) return;
          const a = R.at(s - 0.6), b = R.at(s + 0.9), h = Math.atan2(b[0] - a[0], b[1] - a[1]);
          // נוסעים בצד ימין
          m.position.set(a[0] - Math.cos(h) * side, 0.19, a[1] + Math.sin(h) * side);
          m.rotation.y = h;
          const f = Math.min(1, (N - i - phase / GAP) / 3, (i + phase / GAP + 0.4) / 1);
          m.scale.set(k * Math.max(0.05, f), 1, k * Math.max(0.05, f));
        });
        beam.visible = true;
        beam.position.set(o.end.x, 7, o.end.z);
        const bt = turn && turn.s < 260 && turn.s > 4 && turn.s < R.len - 18 && Math.abs(turn.a) < 2.5 ? turn : null;
        board.visible = !!bt;
        if (bt) {
          const p = bt.p, z = (o.drive ? 1.35 : 0.6) * G.clamp(Math.hypot(p[0] - o.x, p[1] - o.z) / 55, 0.8, 2), l = bt.a > 0 ? -1 : 1;
          board.position.set(p[0], (o.drive ? 5.6 : 3.4) + z, p[1]);
          board.rotation.y = bt.h + Math.PI;
          board.scale.set(z * l, z, z);
        }
        if ((think -= dt) > 0) return;
        think = 0.25;
        turn = nextTurn(R, W, o.drive ? o.h : undefined);
        if (turn) { turn.p = R.at(turn.s); const a = R.at(Math.max(0, turn.s - 16)), b = R.at(Math.max(1, turn.s - 6)); turn.h = Math.atan2(b[0] - a[0], b[1] - a[1]); }
        // נוסעים בכיוון ההפוך מהמסלול
        const p = R.at(9), back = o.drive && R.len > 25 && Math.abs(G.wrapAngle(Math.atan2(p[0] - o.x, p[1] - o.z) - o.h)) > 2.3;
        let ic, main, rot = 0;
        if (back) { ic = '⮌'; main = 'סובבו לאחור כשאפשר'; speak('back', 'סובבו לאחור כשאפשר'); }
        else if (turn && turn.s < R.len - 18) {
          const L = turn.a > 0, sharp = Math.abs(turn.a) > 2.5, w = sharp ? 'פניית פרסה' : L ? 'פנו שמאלה' : 'פנו ימינה', to = turn.to ? ' ל' + turn.to : '';
          ic = '⬆'; rot = Math.round((-turn.a * 57.3) / 45) * 45;
          main = (turn.s < 18 ? 'עכשיו ' : 'בעוד ' + dist(turn.s) + ' ') + w + to;
          const near = o.drive ? 45 : 14, far = o.drive ? 170 : 0;
          const P = R.at(turn.s), same = last && Math.hypot(P[0] - last[0], P[1] - last[1]) < 14;
          if (!same) { last = P; told = ''; }
          if (turn.s < near) speak('n', w + to); else if (turn.s < far && told !== 'n') speak('f', 'בעוד ' + say(turn.s) + ', ' + w + to);
        } else { ic = '⬆'; main = 'ישר עד היעד'; if (R.len < 60) speak('end', 'היעד לפניכם'); }
        const min = Math.max(1, Math.round(len / (o.drive ? 11 : 4) / 60));
        const H = '<i style="transform:rotate(' + rot + 'deg)">' + ic + '</i><span><b></b><small></small></span>', key = ic + rot + main + dist(len) + min + o.name;
        if (key === html) return;
        html = key;
        q('.nv-in').innerHTML = H;
        q('b').textContent = main;
        q('small').textContent = '📍 ' + o.name + ' · ' + dist(len) + ' · ' + (min === 1 ? 'דקה' : min + ' דק׳');
      },
    };
    return api2;
  };
  G.NAV = { walker, nextTurn, dist };
})();
