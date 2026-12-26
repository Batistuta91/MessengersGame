// מאפיית מצות — 18 דקות: משחק מיומנות בבית חב״ד (לישה, רידוד, ניקוב, תנור)
// 18 דקות של המאפייה עוברות בכ-90 שניות אמיתיות
(function () {
  'use strict';
  const G = window.G, T = THREE;

  G.makeMatzah = function (api) {
    const { scene, W, A, isTouch } = api;
    const S = () => api.S;
    const SP = W.spots || {};
    const spot = SP.kitchen || SP.playerStart;
    if (!spot) return null;
    const LIMIT = 90; // שניות אמיתיות = 18 דקות במאפייה
    const KEY = isTouch ? 'הכפתור' : 'רווח';

    // ---------- חזית המאפייה על הקיר, ליד דלת בית חב״ד (נראית רק כשהמאפייה פתוחה) ----------
    const fr = W.chabadFrame;
    let sign = null;
    if (fr) {
      sign = new T.Group();
      sign.position.set(spot.x + Math.cos(fr.ang) * 0.36, 0, spot.z - Math.sin(fr.ang) * 0.36); // לא מסתיר את שלט בית חב״ד
      sign.rotation.y = fr.ang;
      const lit = (tex, k) => new T.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: k });
      const pic = (w, h, m, x, y, z) => {
        const q = new T.Mesh(new T.PlaneGeometry(w, h), m);
        q.position.set(x, y, z);
        q.receiveShadow = true;
        sign.add(q);
        return q;
      };
      // מבט פנימה: תנור לבנים בוער, שולחן ומצות
      pic(1.2, 2.08, lit(G.canvasTex(120, 208, (c) => {
        const bgd = c.createLinearGradient(0, 0, 0, 208);
        bgd.addColorStop(0, '#2c1a0e'); bgd.addColorStop(0.6, '#5e3a20'); bgd.addColorStop(1, '#3b2414');
        c.fillStyle = bgd; c.fillRect(0, 0, 120, 208);
        for (let y = 34; y < 142; y += 9) for (let x = -10 + ((y / 9) % 2) * 9; x < 120; x += 18) { c.fillStyle = 'rgba(' + (150 + ((x * 7 + y * 3) % 40)) + ',84,54,0.9)'; c.fillRect(x + 1, y + 1, 16.4, 7.6); }
        const glow = c.createRadialGradient(60, 106, 4, 60, 100, 74);
        glow.addColorStop(0, 'rgba(255,190,80,0.95)'); glow.addColorStop(0.45, 'rgba(255,120,30,0.42)'); glow.addColorStop(1, 'rgba(255,110,20,0)');
        c.fillStyle = '#1b0a04'; c.beginPath(); c.moveTo(28, 122); c.lineTo(28, 96); c.arc(60, 96, 32, Math.PI, 0); c.lineTo(92, 122); c.fill();
        c.fillStyle = glow; c.fillRect(0, 20, 120, 160);
        for (const [x, h] of [[44, 26], [54, 36], [64, 30], [74, 22]]) { c.fillStyle = '#ffb53a'; c.beginPath(); c.moveTo(x - 7, 121); c.quadraticCurveTo(x - 5, 121 - h * 0.6, x, 121 - h); c.quadraticCurveTo(x + 6, 121 - h * 0.5, x + 7, 121); c.fill(); c.fillStyle = '#fff0b8'; c.beginPath(); c.ellipse(x, 116, 3, h * 0.24, 0, 0, 7); c.fill(); }
        c.fillStyle = '#8f5d30'; c.fillRect(0, 146, 120, 7); c.fillStyle = '#efe6d2'; c.fillRect(0, 143, 120, 4); c.fillStyle = '#4b2d17'; c.fillRect(8, 153, 6, 55); c.fillRect(106, 153, 6, 55);
        for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#e2ad5c' : '#efc27a'; c.beginPath(); c.ellipse(34 + (k % 2), 141 - k * 3, 20, 4, 0, 0, 7); c.fill(); }
        const sh = c.createLinearGradient(0, 0, 0, 40); sh.addColorStop(0, 'rgba(0,0,0,0.75)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(0, 0, 120, 40);
      }, false, true), 0.55), 0, 1.04, 0.05);
      const bd = pic(1.68, 0.42, lit(G.textTex('מאפיית מצות', { w: 120, h: 30, size: 19, bg: '#6b3d1a', fg: '#ffe7b0', border: '#e0b060' }), 0.5), 0, 2.84, 0.16);
      bd.castShadow = false;
      const small = pic(0.5, 0.26, lit(G.textTex('שמורה', { w: 50, h: 26, size: 15, bg: '#f5ead0', fg: '#8c2f1e', border: '#8c2f1e' }), 0.15), 0.83, 1.62, 0.13);
      small.castShadow = false;
      const parts = [
        { w: 0.13, h: 2.24, d: 0.12, x: -0.665, y: 1.12, z: 0.06, c: '#5a3318' }, { w: 0.13, h: 2.24, d: 0.12, x: 0.665, y: 1.12, z: 0.06, c: '#5a3318' }, { w: 1.46, h: 0.15, d: 0.13, x: 0, y: 2.17, z: 0.065, c: '#6d4121' },
        { w: 1.5, h: 0.07, d: 0.34, x: 0, y: 0.035, z: 0.17, c: '#a39a8c' }, { w: 1.8, h: 0.54, d: 0.1, x: 0, y: 2.84, z: 0.08, c: '#4a2911' },
      ];
      // סוכך פסים
      for (let k = 0; k < 9; k++) parts.push({ w: 0.2, h: 0.03, d: 0.78, x: -0.8 + k * 0.2, y: 2.36, z: 0.42, c: k % 2 ? '#f4ead6' : '#b5562c', rx: 0.36 }, { w: 0.2, h: 0.13, d: 0.02, x: -0.8 + k * 0.2, y: 2.165, z: 0.785, c: k % 2 ? '#f4ead6' : '#b5562c' });
      // עצי הסקה מימין, שקי קמח משמאל
      for (let j = 0; j < 4; j++) for (let k = 0; k < 4 - (j % 2); k++) parts.push({ g: 'cyl', r: 0.055, r2: 0.055, h: 0.36, seg: 8, x: 0.8 + k * 0.118 + (j % 2) * 0.059, y: 0.06 + j * 0.102, z: 0.2, c: (j + k) % 3 ? '#7a5230' : '#8d6238', rx: Math.PI / 2 }, { g: 'cyl', r: 0.044, r2: 0.044, h: 0.004, seg: 8, x: 0.8 + k * 0.118 + (j % 2) * 0.059, y: 0.06 + j * 0.102, z: 0.382, c: '#dcb27c', rx: Math.PI / 2 });
      for (const [x, y, z, k] of [[-0.9, 0.25, 0.24, 1], [-1.2, 0.23, 0.22, 0.92]]) parts.push({ g: 'sph', r: 0.21 * k, x, y, z, c: '#e2d3b0', sx: 0.95, sy: 1.2, sz: 0.75 }, { g: 'cyl', r: 0.05, r2: 0.09 * k, h: 0.1, seg: 10, x, y: y + 0.27 * k, z, c: '#d5c49c' }, { g: 'cyl', r: 0.055, r2: 0.055, h: 0.022, seg: 10, x, y: y + 0.24 * k, z, c: '#7a4a20' });
      const body = new T.Mesh(G.mergeParts(parts), new T.MeshLambertMaterial({ vertexColors: true }));
      body.castShadow = body.receiveShadow = true;
      sign.add(body);
      scene.add(sign);
    }

    // ---------- ממשק (נבנה פעם אחת) ----------
    const root = document.createElement('div');
    root.id = 'matzah';
    root.className = 'overlay hidden';
    root.innerHTML =
      '<div class="mz-top"><button id="mz-exit" class="btn ghost" tabindex="-1">✕ יציאה</button><div class="mz-steps" id="mz-steps"></div><div class="mz-info"><span id="mz-count">🫓 0</span><span id="mz-clock">⏱ 0:00 / 18:00</span></div></div>' +
      '<div id="mz-flash" class="mz-flash"></div>' +
      '<div class="mz-low"><div id="mz-tip" class="mz-tip"></div><div id="mz-bar" class="mz-bar"><i class="z"></i><i class="f"></i><i class="n"></i><b></b></div><div id="mz-btns" class="mz-btns"></div></div>' +
      '<div id="mz-end" class="mz-end hidden"></div>';
    document.body.appendChild(root);
    const $ = (id) => document.getElementById(id);
    const bar = $('mz-bar'), barZ = bar.children[0], barF = bar.children[1], barN = bar.children[2], barT = bar.children[3];
    let room = null; // החדר בתלת־ממד (js/bakery.js), נבנה בכניסה הראשונה

    const STAGES = ['knead', 'roll', 'holes', 'oven'];
    const NAMES = { knead: 'לישה', roll: 'רידוד', holes: 'ניקוב', oven: 'תנור' };
    let st = null, raf = 0, last = 0, fresh = false, last3 = 0;
    let warm = 0; // תמונות רצופות שבהן כרטיס המסך כבר לא מכין כלום; 15 = החדר מוכן
    let heatUp = 0; // שניות שעברו בחימום התנור

    function open() {
      heatUp = 0;
      st = { wait: warm < 15 && !!G.renderer && !!G.renderer.isGPU, t: 0, stage: 'knead', prog: 0, side: 0, rows: 0, mark: 0, markDir: 1, heat: 0, made: 0, burnt: 0, raw: 0, missed: 0, best: 0, streak: 0, top: 0, flash: null, flashT: 0, done: false };
      show(root, true);
      $('mz-end').classList.add('hidden');
      root.classList.remove('over');
      if (room) room.reset();
      fresh = true;
      setButtons();
      last = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      A.click && A.click();
      flash('18 דקות — מרגע שהמים פוגשים את הקמח!', true);
    }
    function close() {
      cancelAnimationFrame(raf);
      st = null;
      show(root, false);
      api.onClose && api.onClose();
    }
    // יציאה בכל רגע: אם נכנסו בטעות (עוד אין מצות) — ישר לעיר, אחרת מסך סיכום
    function leave() {
      if (!st) return;
      if (st.done || !st.made) close();
      else finish(true);
    }
    function show(el, on) {
      el.classList.toggle('hidden', !on);
      document.body.classList.toggle('in-bakery', on);
    }

    // ---------- כפתורים לכל תחנה ----------
    function setButtons() {
      const b = $('mz-btns');
      if (!st || st.done) {
        b.innerHTML = '';
        return;
      }
      if (st.stage === 'roll') b.innerHTML = '<button class="btn big" data-k="ArrowLeft">⬅</button><button class="btn big" data-k="ArrowRight">➡</button>';
      else b.innerHTML = '<button class="btn big" data-k="Space">' + { knead: 'ללוש!', holes: 'לנקב!', oven: 'להוציא מהתנור!' }[st.stage] + '</button>';
      b.querySelectorAll('button').forEach((el) => el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        press(el.dataset.k);
      }));
      const tips = {
        knead: 'לישה: לחצו מהר על ' + KEY + ' כדי לערבב את הקמח והמים',
        roll: 'רידוד: ימינה ושמאלה לסירוגין (' + (isTouch ? 'הכפתורים' : 'החיצים') + ') — מצה עגולה ודקה',
        holes: 'ניקוב: לחצו ' + KEY + ' כשהסמן באזור הירוק — 3 שורות חורים',
        oven: 'תנור: הוציאו כשהמצה זהובה! מוקדם מדי — לא אפויה, מאוחר מדי — נשרפת',
      };
      $('mz-tip').textContent = tips[st.stage];
      $('mz-steps').innerHTML = STAGES.map((k, i) => '<span class="' + (k === st.stage ? 'on' : STAGES.indexOf(st.stage) > i ? 'ok' : '') + '">' + NAMES[k] + '</span>').join('');
      bar.className = 'mz-bar ' + st.stage;
    }
    function flash(text, good) {
      st.flash = { text, good };
      st.flashT = 0.9;
      const f = $('mz-flash');
      f.textContent = text;
      f.className = 'mz-flash ' + (good ? 'good' : 'bad');
      void f.offsetWidth;
      f.classList.add('go');
    }
    function nextStage() {
      const i = STAGES.indexOf(st.stage);
      st.stage = STAGES[(i + 1) % STAGES.length];
      st.prog = 0;
      st.rows = 0;
      st.heat = 0;
      st.mark = 0;
      setButtons();
    }
    function press(k) {
      if (!st || st.done || st.wait) return;
      if (st.stage === 'knead' && (k === 'Space' || k === 'KeyE' || k === 'Enter')) {
        st.prog += 1 / 9;
        A.click && A.click();
        if (st.prog >= 1) {
          flash('הבצק מוכן!', true);
          nextStage();
        }
      } else if (st.stage === 'roll' && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'KeyA' || k === 'KeyD')) {
        const side = k === 'ArrowLeft' || k === 'KeyA' ? -1 : 1;
        if (side !== st.side) {
          st.prog += 1 / 8;
          st.side = side;
          A.click && A.click();
        } else st.prog = Math.max(0, st.prog - 0.04);
        if (st.prog >= 1) {
          flash('עגולה ודקה!', true);
          nextStage();
        }
      } else if (st.stage === 'holes' && (k === 'Space' || k === 'KeyE' || k === 'Enter')) {
        const zone = zoneOf();
        if (st.mark >= zone[0] && st.mark <= zone[1]) {
          st.rows++;
          A.click && A.click();
          if (st.rows >= 3) {
            flash('מנוקבת!', true);
            nextStage();
          }
        } else {
          st.missed++;
          st.t += 1.5;
          flash('פספוס! (שנייה וחצי הלכה)', false);
          A.soft && A.soft();
        }
      } else if (st.stage === 'oven' && (k === 'Space' || k === 'KeyE' || k === 'Enter')) {
        if (st.heat < 0.62) {
          st.raw++;
          st.streak = 0;
          flash('לא אפויה — לא כשרה לפסח', false);
          A.soft && A.soft();
        } else if (st.heat <= 0.84) {
          st.made++;
          st.streak++;
          st.top = Math.max(st.top, st.streak);
          // בדיוק באמצע הזהוב: מצה מהודרת
          const fine = st.heat >= 0.69 && st.heat <= 0.78;
          if (fine) st.best++;
          flash(fine ? 'מהודרת! ✨' : st.streak > 2 ? st.streak + ' ברצף! ✓' : 'מצה כשרה! ✓', true);
          A.success && A.success();
        } else {
          st.burnt++;
          st.streak = 0;
          flash('נשרפה...', false);
          A.crash && A.crash(0.3);
        }
        nextStage();
      }
    }
    // אזור הניקוב מצטמצם ככל שמכינים יותר מצות
    function zoneOf() {
      const w = Math.max(0.12, 0.26 - st.made * 0.015);
      return [0.5 - w / 2, 0.5 + w / 2];
    }

    function onKey(e) {
      if (!st || root.classList.contains('hidden')) return;
      if (e.code === 'Escape') {
        e.preventDefault();
        leave();
        return;
      }
      if (st.done) {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          close();
        }
        return;
      }
      if (['Space', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code)) e.preventDefault();
      if (!e.repeat) press(e.code);
    }
    window.addEventListener('keydown', onKey, true);
    $('mz-exit').addEventListener('click', leave);

    function finish(quit) {
      st.done = true;
      const n = st.made;
      const stars = n >= 8 ? 3 : n >= 5 ? 2 : n >= 2 ? 1 : 0;
      const best = Math.max(S().matzahBest || 0, n);
      const isBest = n > (S().matzahBest || 0);
      S().matzahBest = best;
      const joy = Math.min(20, n * 2 + stars * 2);
      if (!quit && joy) api.addJoy(joy);
      if (!quit && n >= 5) api.addCommunity(1);
      api.save();
      // משימת פסח (אם פעילה) מקבלת את תוצאת הסבב
      if (api.onResult) api.onResult(n, quit);
      $('mz-btns').innerHTML = '';
      $('mz-tip').textContent = '';
      root.classList.add('over');
      const e = $('mz-end');
      e.innerHTML =
        '<div class="stars">' + (stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '☆☆☆') + '</div>' +
        '<h2>' + (quit ? 'יצאתם מהמאפייה' : n ? 'עברו 18 דקות — ' + n + ' מצות כשרות!' : 'עברו 18 דקות...') + '</h2>' +
        '<ul class="mz-stats"><li><span>מצות כשרות</span><b>' + n + '</b></li><li><span>מהודרות ✨</span><b>' + st.best + '</b></li><li><span>רצף ארוך</span><b>' + st.top + '</b></li><li><span>נשרפו</span><b>' + st.burnt + '</b></li><li><span>לא נאפו</span><b>' + st.raw + '</b></li><li><span>השיא שלכם</span><b>' + best + (isBest && !quit ? ' 🏆' : '') + '</b></li>' + (!quit && joy ? '<li><span>שמחה</span><b>+' + joy + '</b></li>' : '') + '</ul>' +
        '<p class="mz-note">״ושמרתם את המצות״ — מצה שמורה נשמרת מרגע הקצירה ועד האפייה. ובכל דקה במאפייה — זריזות וזהירות ביחד.</p>' +
        '<div class="btns"><button id="mz-again" class="btn big">עוד סבב</button><button id="mz-out" class="btn ghost">חזרה לעיר</button></div>';
      e.classList.remove('hidden');
      $('mz-again').addEventListener('click', open);
      $('mz-out').addEventListener('click', close);
      if (!quit) {
        if (stars >= 2 && A.cheer) A.cheer();
        else if (A.success) A.success();
      }
    }

    // ---------- ציור ----------
    function loop(now) {
      if (!st) return;
      const dt = G.clamp((now - last) / 1000, 0, 0.05);
      last = now;
      update(dt);
      raf = requestAnimationFrame(loop);
    }
    function update(dt) {
      if (st && st.wait) {
        // כניסה ראשונה: השעון מחכה עד שכל החדר מצויר (לכל היותר 6 שניות)
        heatUp += dt;
        if (heatUp >= 6) warm = 15;
        st.wait = warm < 15;
        $('mz-tip').textContent = 'מחממים את התנור...';
        if (!st.wait) setButtons();
        return;
      }
      if (st && !st.done) {
        st.t += dt;
        if (st.stage === 'holes') {
          st.mark += st.markDir * dt * (0.9 + st.made * 0.06);
          if (st.mark > 1) (st.mark = 1), (st.markDir = -1);
          if (st.mark < 0) (st.mark = 0), (st.markDir = 1);
        }
        if (st.stage === 'oven') {
          st.heat += dt / 2.3;
          if (st.heat >= 1.05) {
            st.burnt++;
            st.streak = 0;
            flash('נשרפה בתנור...', false);
            A.crash && A.crash(0.3);
            nextStage();
          }
        }
        if (st.flashT > 0) st.flashT -= dt;
        if (st.t >= LIMIT) finish(false);
        const mins = (Math.min(st.t, LIMIT) / LIMIT) * 18;
        $('mz-clock').textContent = '⏱ ' + Math.floor(mins) + ':' + String(Math.floor((mins % 1) * 60)).padStart(2, '0') + ' / 18:00';
        $('mz-clock').classList.toggle('low', mins > 15);
        $('mz-count').textContent = '🫓 ' + st.made;
        if (mins >= 15 && !st.warned) {
          st.warned = true;
          flash('עוד שלוש דקות!', false);
        }
        drawBar();
      }
    }
    // ---------- סרגל: התקדמות (לישה, רידוד), תזמון (ניקוב), חום (תנור) ----------
    const pc = (v) => (Math.max(0, Math.min(1, v)) * 100).toFixed(1) + '%';
    function drawBar() {
      const k = st.stage, z = k === 'holes' ? zoneOf() : [0.62, 0.84];
      barZ.style.left = pc(z[0]);
      barZ.style.width = pc(z[1] - z[0]);
      barF.style.width = pc(k === 'oven' ? st.heat : k === 'holes' ? 0 : st.prog);
      barN.style.left = pc(k === 'holes' ? st.mark : st.heat);
      const t = k === 'holes' ? 'שורה ' + (st.rows + 1) + ' מתוך 3' : k === 'oven' ? (st.heat < 0.62 ? '' : st.heat <= 0.84 ? 'עכשיו!' : 'נשרפת!') : '';
      if (barT.textContent !== t) barT.textContent = t;
    }
    // נגיעה בכל מקום על המסך עובדת כמו הכפתור; ברידוד — צד ימין וצד שמאל
    root.addEventListener('pointerdown', (e) => {
      if (!st || st.done || e.target.closest('button')) return;
      e.preventDefault();
      press(st.stage === 'roll' ? (e.clientX < window.innerWidth / 2 ? 'ArrowLeft' : 'ArrowRight') : 'Space');
    });

    // ---------- כניסה מהעיר ----------
    return {
      spot,
      open,
      get active() {
        return !!st;
      },
      // לבדיקות אוטומטיות
      get state() {
        return st;
      },
      zone: () => (st ? zoneOf() : null),
      tick: (dt) => update(dt),
      press,
      // js/game.js מצייר את החדר במקום את העיר כל עוד המאפייה פתוחה
      view() {
        if (!st || !G.makeBakery) return null;
        if (!room) room = G.makeBakery({ isTouch, LIMIT, zone: zoneOf, ver: api.ver });
        if (fresh) {
          fresh = false;
          room.reset();
          last3 = 0;
        }
        const now = performance.now(), dt = last3 ? Math.min(0.05, (now - last3) / 1000) : 0.016;
        last3 = now;
        room.update(st, dt);
        if (warm < 15) warm = (G.renderer && G.renderer.pending) || room.waiting ? 0 : warm + 1;
        return room;
      },
      get room() {
        return room;
      },
      interactable(player) {
        // המאפייה קיימת רק בפתח תקווה, מרגע שמגיע זמן משימת המצות (אחרי הסיבוב עם ברסלב) ועד סוף החלוקה
        const open = !api.isOpen || api.isOpen();
        if (sign) sign.visible = open;
        if (!open || Math.hypot(player.x - spot.x, player.z - spot.z) > 1.9) return null;
        return { label: '🫓 להיכנס למאפיית המצות' + (S().matzahBest ? ' (שיא: ' + S().matzahBest + ')' : ''), x: spot.x, z: spot.z };
      },
    };
  };
})();
