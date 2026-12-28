// נוף הצלילים: מנועים, גלגלים ורוח, תנועה סביב השחקן, אווירת העיר וצעדים.
// הכול מסונתז בקוד: לולאות קצרות נבנות פעם אחת (מעט בכל פריים), ואחר כך רק משנים גובה, סינון ועוצמה.
(function () {
  'use strict';
  const G = (window.G = window.G || {});
  const SR = 22050, TAU = Math.PI * 2, rand = Math.random;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v));

  // ================= סינתזה =================
  // רעש מהיר: Math.random יקר כשצריך מאות אלפי דגימות
  const seed = new Int32Array([(rand() * 4294967295) | 1]);
  const wn = () => (seed[0] = Math.imul(seed[0], 1664525) + 1013904223) && seed[0] / 2147483648;
  // סינוס מטבלה, הפאזה במחזורים (מהיר פי כמה מ־Math.sin)
  const TAB = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) TAB[i] = Math.sin((TAU * i) / 4096);
  const sn = (p) => TAB[(p * 4096) & 4095];
  // לולאה בלי תפר: סוף הקטע מתערבב לתוך ההתחלה
  function seamless(d, n) {
    const x = d.length - n;
    for (let i = 0; i < x; i++) {
      const k = i / x;
      d[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k);
    }
    return d.subarray(0, n);
  }
  // בלי מתח קבוע, ועוצמה ממוצעת אחידה — כך כל הרמות במיקס ניתנות להשוואה
  function level(d, rms) {
    let m = 0, s = 0;
    for (let i = 0; i < d.length; i++) m += d[i];
    m /= d.length;
    for (let i = 0; i < d.length; i++) s += (d[i] -= m) * d[i];
    const k = rms / (Math.sqrt(s / d.length) || 1);
    for (let i = 0; i < d.length; i++) {
      const v = d[i] * k;
      d[i] = v > 0.6 || v < -0.6 ? Math.sign(v) * (0.6 + 0.38 * Math.tanh((Math.abs(v) - 0.6) / 0.38)) : v;
    }
    return d;
  }
  // צליל בודד: שיא קבוע, וקצוות שמתחילים ונגמרים באפס
  function shotLevel(d, peak) {
    let p = 1e-6;
    for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]));
    const a = 24, r = Math.min(400, d.length >> 2);
    for (let i = 0; i < d.length; i++) d[i] *= (peak / p) * Math.min(1, i / a, (d.length - 1 - i) / r);
    return d;
  }
  function pink(n) {
    const d = new Float32Array(n);
    let a = 0, b = 0, c = 0;
    for (let i = -1500; i < n; i++) {
      const w = wn();
      a = 0.99765 * a + w * 0.099;
      b = 0.963 * b + w * 0.2965;
      c = 0.57 * c + w * 1.0527;
      if (i >= 0) d[i] = a + b + c + w * 0.1848;
    }
    return d;
  }
  // מסננים פשוטים במקום (קוטב אחד)
  function lp(d, f, sr) {
    const k = 1 - Math.exp((-TAU * f) / (sr || SR));
    let y = 0;
    for (let i = 0; i < d.length; i++) d[i] = y += (d[i] - y) * k;
    return d;
  }
  function hp(d, f, sr) {
    const k = 1 - Math.exp((-TAU * f) / (sr || SR));
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      y += (d[i] - y) * k;
      d[i] -= y;
    }
    return d;
  }
  // תהודה על לולאה: סיבוב וחצי, כדי שהזנב ייכנס לתחילת הלולאה
  function resonate(x, out, [f, q, g], sr) {
    const n = x.length, r = Math.exp((-Math.PI * f) / q / sr), a1 = 2 * r * Math.cos((TAU * f) / sr), a2 = -r * r, k = (1 - r) * 2 * Math.sin((TAU * f) / sr) * g;
    let y1 = 0, y2 = 0;
    for (let i = n >> 1; i < n; i++) {
      const y = x[i] * k + a1 * y1 + a2 * y2;
      y2 = y1;
      y1 = y;
    }
    for (let i = 0; i < n; i++) {
      const y = x[i] * k + a1 * y1 + a2 * y2;
      y2 = y1;
      y1 = y;
      out[i] += y;
    }
  }
  // לולאת מנוע: פעימת פליטה לכל בוכנה (לא אחידות — זה ה״רטט״), רעש מכני, ותהודות של האגזוז
  const ESR = 16000;
  // (הלולאות הכבדות בפונקציות רגילות ולא בתוך function* — שם הדפדפן לא מייעל אותן)
  function firing(o) {
    const f0 = o.rpm / 120, cyc = Math.round(o.dur * f0), n = Math.round((cyc * ESR) / f0), per = n / cyc, fire = per / o.cyl;
    const tau = fire * o.pulse, len = Math.min(n - 1, Math.round(tau * 6)), x = new Float32Array(n + len + 8), amp = [], off = [];
    for (let k = 0; k < o.cyl; k++) {
      amp.push(1 + wn() * 0.5 * o.rough);
      off.push((0.5 + 0.5 * wn()) * o.rough * 0.05 * fire);
    }
    const pulse = new Float32Array(len), hiss = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      pulse[i] = (i / tau) * Math.exp(1 - i / tau);
      hiss[i] = 0.5 * (o.noise * pulse[i] + (o.knock || 0) * Math.exp((-i / ESR) * 900));
    }
    for (let c = 0; c < cyc; c++)
      for (let k = 0; k < o.cyl; k++) {
        const s = Math.round(c * per + k * fire + off[k]), a = amp[k] * (1 + wn() * 0.05);
        for (let i = 0; i < len; i++) x[s + i] += a * (pulse[i] + wn() * hiss[i]);
      }
    // הזנב חוזר לתחילת הלולאה
    for (let i = n; i < x.length; i++) x[i - n] += x[i];
    const d = x.subarray(0, n);
    let m = 0;
    for (let i = 0; i < n; i++) m += d[i] / n;
    for (let i = 0; i < n; i++) d[i] -= m;
    return d;
  }
  // הבס של פעימות הפליטה חזק מדי לרמקולים קטנים: מנחיתים אותו (מסנן גבוהים על לולאה, שני סיבובים)
  function tilt(d, f) {
    const k = 1 - Math.exp((-TAU * f) / ESR);
    let y = 0;
    for (let i = 0; i < d.length; i++) y += (d[i] - y) * k;
    for (let i = 0; i < d.length; i++) {
      y += (d[i] - y) * k;
      d[i] -= y;
    }
    return d;
  }
  // רוויה רכה: פחות ״פיקים״, יותר גוף
  function saturate(d) {
    level(d, 0.45);
    for (let i = 0; i < d.length; i++) d[i] /= 1 + Math.abs(d[i]) * 1.5;
    return d;
  }
  function mixIn(d, w, k) {
    for (let i = 0; i < d.length; i++) d[i] += w[i] * k;
    return d;
  }
  function* engine(o) {
    const x = firing(o), out = mixIn(new Float32Array(x.length), tilt(x, o.tilt), o.dry);
    yield;
    for (const q of o.res) resonate(x, out, q, ESR);
    yield;
    return level(saturate(out), 0.2);
  }
  const PETROL = { cyl: 4, rough: 0.5, pulse: 0.12, noise: 0.6, tilt: 260, dry: 0.5, res: [[110, 1.5, 1], [230, 3, 1.6], [520, 3, 2.2], [1150, 3, 2]] };
  const DIESEL = { cyl: 4, rough: 0.6, pulse: 0.1, noise: 0.7, knock: 2, tilt: 240, dry: 0.45, res: [[82, 1.5, 1.2], [180, 2.5, 1.8], [410, 3, 2.2], [950, 3, 2], [1700, 3, 1.4]] };
  const SCOOT = { cyl: 1, rough: 0.2, pulse: 0.045, noise: 0.6, tilt: 320, dry: 0.4, res: [[150, 2, 1.6], [370, 3, 2.4], [900, 3, 2.6], [1900, 3, 1.6]] };
  const eng = (b, rpm, dur) => engine(Object.assign({ rpm, dur }, b));
  // רכב חולף: מנוע + גלגלים בלולאה אחת (הגלגלים מתבהרים עם המהירות דרך המסנן)
  function* passing(e, tyre) {
    e = yield* e;
    const t = hp(pink(e.length + 2500), 350, ESR);
    yield;
    return level(mixIn(e, level(seamless(t, e.length), 0.2), tyre), 0.2);
  }
  const burst = (d, at, len, dec, amp) => {
    const k = Math.exp(-dec / SR);
    for (let i = 0, s = Math.round(at * SR); i < len * SR && s + i < d.length; i++, amp *= k) d[s + i] += wn() * amp;
  };
  // צלצול דועך (סיבוב וקטור במקום sin ו־exp לכל דגימה)
  const ping = (d, at, f, dec, amp, sr) => {
    sr = sr || SR;
    const r = Math.exp(-dec / sr), c = Math.cos((TAU * f) / sr) * r, q = Math.sin((TAU * f) / sr) * r;
    let re = amp, im = 0;
    for (let i = 0, s = Math.round(at * sr), n = Math.min(d.length - s, (6 / dec) * sr); i < n; i++) {
      d[s + i] += i < 20 ? (im * i) / 20 : im;
      const t = re * c - im * q;
      im = re * q + im * c;
      re = t;
    }
  };
  const buf = (sec, sr) => new Float32Array(Math.round(sec * (sr || SR)));
  // נקישת סוליה: עקב ואז קדמת הרגל
  function stepHard() {
    const d = buf(0.2), t = 0.045 + rand() * 0.02;
    burst(d, 0, 0.05, 130, 0.9);
    burst(d, t, 0.09, 55, 0.35);
    lp(d, 2600);
    ping(d, 0, 150 + rand() * 30, 70, 0.35);
    return shotLevel(d, 0.8);
  }
  // דשא: רשרוש רך בלי נקישה
  function stepGrass() {
    const d = buf(0.24);
    for (let i = 0; i < d.length; i++) {
      const t = i / SR;
      d[i] = wn() * (Math.exp(-((t - 0.05) ** 2) / 0.0007) + 0.6 * Math.exp(-((t - 0.13) ** 2) / 0.0012)) * (wn() < -0.3 ? 1.5 : 0.5);
    }
    return shotLevel(hp(lp(lp(d, 3800), 5000), 500), 0.8);
  }
  // ציוץ: רצף צלילים גולשים [התחלה, אורך, מתדר, לתדר, עוצמה]
  function chirps(sec, notes, h2) {
    const d = buf(sec);
    for (const [at, len, f1, f2, a] of notes) {
      const n = len * SR, s = Math.round(at * SR);
      let ph = 0;
      for (let i = 0; i < n && s + i < d.length; i++) {
        const k = i / n;
        const e = sn(k / 2);
        ph += lerp(f1, f2, k) / SR;
        d[s + i] += (sn(ph) + h2 * sn(2 * ph)) * a * e * (0.5 + 0.5 * e);
      }
    }
    // הד קל של רחוב
    for (const [t, g] of [[0.071, 0.22], [0.113, 0.13]]) for (let i = d.length - 1, m = Math.round(t * SR); i >= m; i--) d[i] += d[i - m] * g;
    return shotLevel(d, 0.7);
  }
  // המולה: ״דוברים״ עם תנועות אקראיות בלי עיצורים ובלי מילים, מרוחים בהד
  const VOWELS = [[700, 1150], [480, 1700], [320, 2100], [500, 900], [350, 800]], CSR = 12000;
  function speaker(d, base, g) {
    let ph = 0, a1 = 0, b1 = 0, a2 = 0, b2 = 0, e = 0, et = 0, f = base, ft = base, F = VOWELS[0], F1 = 600, F2 = 1200, left = 0;
    let c1 = 0, c2 = 0;
    const r1 = 0.967, r2 = 0.958;
    for (let i = 0; i < d.length; i++) {
      if (left-- <= 0) {
        left = Math.min(d.length - i, Math.round(CSR * (0.09 + rand() * 0.14)));
        et = 0.35 + rand() * 0.65;
        if (i > d.length - CSR * 0.35) et = 0; // המשפט נגמר בשקט
        F = VOWELS[(rand() * VOWELS.length) | 0];
        ft = base * (0.85 + rand() * 0.35);
      }
      if (!(i & 31)) {
        F1 += (F[0] - F1) * 0.06;
        F2 += (F[1] - F2) * 0.06;
        c1 = 2 * r1 * Math.cos((TAU * F1) / CSR);
        c2 = 2 * r2 * Math.cos((TAU * F2) / CSR);
      }
      e += (et - e) * 0.0033;
      f += (ft - f) * 0.0013;
      ph += f / CSR;
      if (ph > 1) ph -= 1;
      const s = (ph < 0.3 ? ph / 0.3 : 0) - 0.15 + wn() * 0.06;
      const y1 = s + c1 * a1 - r1 * r1 * b1, y2 = s + c2 * a2 - r2 * r2 * b2;
      b1 = a1;
      a1 = y1;
      b2 = a2;
      a2 = y2;
      d[i] += (y1 + y2 * 0.5) * e * e * g;
    }
  }
  function echo(d, sec, g, sr) {
    for (let i = Math.round(sec * sr), m = i; i < d.length; i++) d[i] += d[i - m] * g;
  }
  function* crowd() {
    const n = CSR * 5, d = new Float32Array(n + 3000);
    // כל ״דובר״ אומר כמה משפטים קצרים, עם הפסקות
    for (let v = 0; v < 8; v++) {
      const base = v % 3 ? 100 + rand() * 40 : 175 + rand() * 50, g = 0.5 + rand() * 0.6;
      for (let t = Math.round(rand() * CSR * 0.5); t < d.length - CSR * 0.6; ) {
        const len = Math.min(d.length - t, Math.round(CSR * (0.8 + rand() * 0.7)));
        speaker(d.subarray(t, t + len), base, g);
        t += len + Math.round(CSR * rand() * 0.25);
        yield;
      }
    }
    yield;
    for (const [t, g] of [[0.035, 0.55], [0.061, 0.45], [0.094, 0.35]]) echo(d, t, g, CSR);
    lp(d, 2400, CSR);
    hp(d, 130, CSR);
    return level(seamless(d, n), 0.16);
  }
  // גלים איטיים של עוצמה, במספר מחזורים שלם לאורך הלולאה
  function swell(d, n, waves, base) {
    let g = 0;
    for (let i = 0; i < d.length; i++) {
      if (!(i & 63)) {
        g = base;
        for (const [c, a, ph] of waves) g += a * Math.sin((TAU * c * i) / n + ph);
      }
      d[i] *= g;
    }
  }
  // המרשם: שם ← [תדר דגימה, פונקציה]. הסדר = סדר הבנייה (מה שצריך קודם נבנה קודם)
  const RECIPES = {
    stepA: [SR, stepHard], stepB: [SR, stepHard], grassA: [SR, stepGrass], grassB: [SR, stepGrass],
    noise: [SR, function* () {
      const d = pink(SR * 3 + 3000);
      yield;
      return level(seamless(d, SR * 3), 0.2);
    }],
    scootLo: [ESR, () => eng(SCOOT, 2600, 1.6)], scootHi: [ESR, () => eng(SCOOT, 6600, 1.1)],
    dieselLo: [ESR, () => eng(DIESEL, 1050, 1.7)], dieselHi: [ESR, () => eng(DIESEL, 2500, 1.2)],
    petrolLo: [ESR, () => eng(PETROL, 1300, 1.5)], petrolHi: [ESR, () => eng(PETROL, 3600, 1.1)],
    // מתנע: יללה שמתנודדת בקצב הדחיסות
    starter: [SR, () => {
      const d = buf(0.62);
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / SR, w = 0.55 + 0.45 * sn(11 * t);
        ph += (150 + 45 * w) / SR;
        d[i] = (sn(ph) + 0.6 * sn(ph * 3) + 0.35 * sn(ph * 7) + wn() * 0.45) * (0.35 + 0.65 * w) * Math.min(1, t * 40, (0.62 - t) * 8);
      }
      return shotLevel(lp(d, 1800), 0.7);
    }],
    carPass: [ESR, () => passing(eng(PETROL, 2000, 2.4), 0.8)],
    busPass: [ESR, () => passing(eng(DIESEL, 1300, 2.4), 0.45)],
    hum: [8000, function* () {
      // הקו הרחוק של העיר: רעש נמוך עם גלים איטיים (מכוניות רחוקות)
      const n = 8000 * 9, d = pink(n + 6000);
      yield;
      hp(lp(lp(d, 420, 8000), 700, 8000), 45, 8000);
      yield;
      swell(d, n, [[1, 0.28, 1], [4, 0.22, 4]], 1);
      yield;
      return level(seamless(d, n), 0.2);
    }],
    leaves: [ESR, function* () {
      const n = ESR * 6, d = pink(n + 4000);
      yield;
      lp(hp(d, 1400, ESR), 5200, ESR);
      yield;
      swell(d, n, [[2, 0.16, 0], [5, 0.12, 2]], 0.75);
      return level(seamless(d, n), 0.16);
    }],
    crowd: [CSR, crowd],
    dove: [SR, () => chirps(1.9, [[0.05, 0.16, 610, 640, 0.6], [0.32, 0.18, 640, 700, 0.9], [0.58, 0.2, 690, 650, 1], [0.86, 0.2, 640, 600, 0.9], [1.16, 0.2, 600, 570, 0.6]], 0.08)],
    bulbul: [SR, () => chirps(1.2, [[0.02, 0.09, 1900, 2350, 0.8], [0.14, 0.12, 2300, 1750, 1], [0.32, 0.08, 2000, 2500, 0.7], [0.43, 0.15, 2450, 1700, 0.9]], 0.12)],
    sparrow: [SR, () => chirps(0.9, [0, 1, 2, 3].map((i) => [0.02 + i * 0.17 + rand() * 0.04, 0.055, 3700 + rand() * 300, 2700, 0.6 + rand() * 0.4]), 0.05)],
    crickets: [SR, () => {
      const n = SR * 3, d = new Float32Array(n);
      for (const [f, per, a] of [[4150, 0.75, 1], [3900, 1, 0.6], [4400, 0.6, 0.45]])
        for (let c = 0; c < Math.round(3 / per); c++)
          for (let k = 0; k < 4; k++) {
            const s = Math.round((c * per + k * 0.042 + a * 0.11) * SR), m = Math.round(0.028 * SR);
            for (let i = 0; i < m; i++) d[(s + i) % n] += sn((f * i) / SR) * a * sn(i / m / 2) ** 2;
          }
      return level(d, 0.1);
    }],
    rain: [SR, function* () {
      const n = SR * 2.6, d = pink(n + 2500);
      yield;
      hp(d, 500);
      for (let k = 0; k < 520; k++) ping(d, rand() * 2.65, 1300 + rand() ** 2 * 3600, 260 + rand() * 300, 0.5 + rand() * 1.4);
      yield;
      return level(seamless(d, n), 0.2);
    }],
    // חריקת צמיגים: שני צלילים רועדים עם הרבה רעש, מרוככים
    skid: [SR, () => {
      const n = Math.round(SR * 1.3), d = pink(n + 4000);
      let a = 0, b = 0, w = 0;
      for (let i = 0; i < d.length; i++) {
        w += (wn() * 4.5 - w) * 0.02;
        a += (760 + w * 260) / SR;
        b += (1130 + w * 420) / SR;
        d[i] = d[i] * 0.22 + sn(a) * 0.7 + sn(b) * 0.45;
      }
      return level(seamless(lp(d, 2200), n), 0.2);
    }],
    // גלגל חופשי ושרשרת של אופניים: 20 נקישות בחצי שנייה
    ratchet: [SR, () => {
      const n = SR >> 1, d = new Float32Array(n);
      for (let k = 0; k < 20; k++) {
        const s = Math.round(((k + wn() * 0.09) * n) / 20), a = 0.7 + rand() * 0.3;
        for (let i = 0; i < 150; i++) d[(s + i) % n] += (0.5 * sn((1500 * i) / SR) + 0.6 * wn()) * a * Math.min(1, i / 8) * Math.exp(-i / 22);
      }
      return level(lp(d, 3000), 0.1);
    }],
    thump: [SR, () => {
      const d = buf(0.45);
      burst(d, 0, 0.12, 45, 0.8);
      lp(d, 900);
      ping(d, 0, 74, 16, 0.8);
      ping(d, 0.004, 190, 28, 0.3);
      return shotLevel(d, 0.8);
    }],
    air: [SR, () => {
      const d = buf(0.75);
      for (let i = 0; i < d.length; i++) {
        const t = i / SR;
        d[i] = wn() * Math.min(1, t * 60) * (Math.exp(-t * 7) + 0.12 * Math.exp(-t * 2));
      }
      return shotLevel(lp(hp(d, 1300), 5000), 0.6);
    }],
    // צפירה קצרה ומנומסת, מעומעמת מהמרחק
    toot: [SR, () => {
      const d = buf(0.55);
      for (const [f, a] of [[392, 1], [494, 0.8]])
        for (let i = 0; i < d.length; i++) {
          const p = (f * i) / SR;
          d[i] += (sn(p) + 0.5 * sn(2 * p) + 0.33 * sn(3 * p) + 0.25 * sn(4 * p)) * a;
        }
      for (let i = 0; i < d.length; i++) {
        const t = i / SR;
        d[i] *= Math.min(1, t * 60) * (t < 0.16 ? 1 : Math.exp(-(t - 0.16) * 26));
      }
      for (let i = d.length - 1, m = Math.round(0.09 * SR); i >= m; i--) d[i] += d[i - m] * 0.2;
      return shotLevel(lp(d, 1300), 0.6);
    }],
    // רמזור להולכי רגל: טיק איטי באדום, מהיר בירוק
    tickR: [SR, () => { const d = buf(0.06); ping(d, 0, 880, 95, 1); return shotLevel(d, 0.6); }],
    tickG: [SR, () => { const d = buf(0.98); for (let k = 0; k < 7; k++) ping(d, k * 0.14, 980, 95, 1); return shotLevel(d, 0.6); }],
    thunder: [8000, () => {
      const sr = 8000, d = buf(5.5, sr);
      let y = 0, e = 0, es = 0;
      const hits = [];
      for (let k = 0; k < 9; k++) hits.push([0.15 + rand() * 2.6, 0.3 + rand() * 0.7, 1 + rand() * 2]);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        if (!(i & 31)) {
          e = 0;
          for (const [at, a, k] of hits) if (t > at) e += a * Math.min(1, (t - at) * 9) * Math.exp(-(t - at) * k);
        }
        es += (e - es) * 0.03;
        y += (wn() - y) * 0.06;
        d[i] = y * es;
      }
      return shotLevel(lp(hp(d, 28, sr), 240, sr), 0.85);
    }],
  };

  // ================= כלי הרכב של השחקן =================
  // g: מטר לשנייה לכל 1000 סל״ד בכל הילוך · up: סל״ד להחלפה בגז מלא
  const RIDES = {
    tank: { lo: 'dieselLo', hi: 'dieselHi', rl: 1050, rh: 2500, idle: 780, max: 3500, up: 3150, g: [3, 5.2, 7.6, 10.5], vol: 0.3, bright: 0.8, wind: 0.5, road: 0.9 },
    breslev: { lo: 'dieselLo', hi: 'dieselHi', rl: 1050, rh: 2500, idle: 740, max: 3300, up: 2900, g: [2.8, 5.2], vol: 0.24, bright: 0.7, wind: 0.4, road: 0.8 },
    bus: { lo: 'dieselLo', hi: 'dieselHi', rl: 1050, rh: 2500, idle: 650, max: 2700, up: 2200, g: [3, 5.4, 8.4, 12], vol: 0.2, bright: 0.5, wind: 0.2, road: 0.7 },
    car: { lo: 'petrolLo', hi: 'petrolHi', rl: 1300, rh: 3600, idle: 820, max: 5800, up: 5000, g: [2.5, 4.4, 6.6, 9.8], vol: 0.26, bright: 1, wind: 0.55, road: 0.85 },
    taxi: { lo: 'dieselLo', hi: 'petrolHi', rl: 1050, rh: 3600, idle: 800, max: 5000, up: 4300, g: [2.7, 4.8, 7, 9.6], vol: 0.24, bright: 0.85, wind: 0.5, road: 0.85 },
    scooter: { lo: 'scootLo', hi: 'scootHi', rl: 2600, rh: 6600, idle: 1700, max: 8200, cvt: true, vol: 0.2, bright: 1.1, wind: 1, road: 0.55 },
    bike: { bike: true, vol: 0, wind: 0.8, road: 0.5 },
  };
  // תמהיל לפי מצב המשחק (כל מצב שלא מופיע כאן = שקט)
  const MIX = { play: 1, dialog: 0.5, tefillin: 0.5, panel: 0.4, shop: 0.25, results: 0.35, journal: 0.35, map: 0.35, travel: 0.25 };

  G.makeSoundscape = function (api) {
    const { A, W, player, CROWD, isTouch } = api;
    const NCAR = isTouch ? 4 : 5, NCAR_DRIVE = isTouch ? 3 : 4;
    let ctx = null, amb, traf, engB, engF;
    const B = {}, WET = ['rain', 'thunder'], jobs = Object.keys(RECIPES).filter((k) => !WET.includes(k));
    let job = null, jobName = '', built = 0;

    // בונה את הצלילים בנתחים קצרים: עד ~3 אלפיות שנייה בכל פריים
    function build() {
      const t0 = performance.now();
      do {
        let r;
        if (!job) {
          jobName = jobs.shift();
          r = RECIPES[jobName][1]();
          if (r.next) {
            job = r;
            r = null;
          }
        } else {
          const q = job.next();
          if (q.done) {
            r = q.value;
            job = null;
          }
        }
        if (r) {
          const b = ctx.createBuffer(1, r.length, RECIPES[jobName][0]);
          b.getChannelData(0).set(r);
          B[jobName] = b;
        }
      } while ((jobs.length || job) && performance.now() - t0 < 2);
      built += performance.now() - t0;
    }

    // ---------- כלי עזר לצמתים ----------
    const gainTo = (dest, v) => {
      const g = ctx.createGain();
      g.gain.value = v;
      if (dest) g.connect(dest);
      return g;
    };
    // שינוי חלק של פרמטר; מדלגים כשההבדל זניח
    function set(p, v, tc) {
      const o = p.last;
      if (o !== undefined && Math.abs(v - o) <= Math.abs(o) * 0.008 + 1e-6) return;
      p.last = v;
      p.setTargetAtTime(v, ctx.currentTime, tc);
    }
    // ערוץ מתמשך: לולאה ← (מסנן) ← עוצמה. נדלק רק כשצריך, וכשהוא שקט הצמתים מנותקים
    const beds = {};
    function bed(name, dest, filter) {
      const g = gainTo(null, 0);
      let f = null;
      if (filter) {
        f = ctx.createBiquadFilter();
        f.type = filter;
        f.Q.value = 0.5;
        f.connect(g);
      }
      return (beds[name] = { g, f, dest, src: null, key: '', quiet: 0 });
    }
    function stopBed(b) {
      if (!b.src) return;
      const s = b.src;
      b.src = null;
      s.stop();
      s.disconnect();
      b.g.disconnect();
    }
    function play(b, key, vol, freq, rate, tc) {
      if (vol < 4e-4) vol = 0;
      if (b.src && b.key !== key && vol) {
        // החלפת לולאה: קודם יורדים לשקט, בלי קליק
        vol = 0;
        b.swap = true;
      }
      if (!vol) {
        if (!b.src) return;
        set(b.g.gain, 0, tc && tc < 0.1 ? tc : 0.1);
        b.quiet += STEP;
        if (b.quiet > (b.swap ? 0.6 : 1.2)) {
          stopBed(b);
          b.swap = false;
        }
        return;
      }
      b.quiet = 0;
      b.swap = false;
      if (!b.src) {
        if (!B[key]) return;
        const s = (b.src = ctx.createBufferSource());
        s.buffer = B[key];
        s.loop = true;
        s.playbackRate.value = s.playbackRate.last = rate || 1;
        if (b.f) b.f.frequency.value = b.f.frequency.last = freq;
        s.connect(b.f || b.g);
        b.g.connect(b.dest);
        b.key = key;
        s.start(0, rand() * B[key].duration);
      }
      set(b.g.gain, vol, tc || 0.25);
      if (b.f) set(b.f.frequency, freq, 0.06);
      if (rate) set(b.src.playbackRate, rate, 0.045);
    }
    // צלילים בודדים: מאגר קבוע של ערוצים (עוצמה + כיוון). אין ערוץ פנוי? מוותרים
    const slots = [];
    function shot(key, vol, pan, rate, dest) {
      if (!B[key] || vol < 5e-4) return false;
      const s = slots.find((q) => !q.src);
      if (!s) return false;
      const n = (s.src = ctx.createBufferSource());
      n.buffer = B[key];
      n.playbackRate.value = rate || 1;
      s.g.gain.value = vol;
      if (s.p) s.p.pan.value = clamp(pan || 0, -0.85, 0.85);
      n.connect(s.g);
      s.end.connect(dest || amb);
      n.onended = () => {
        n.disconnect();
        s.end.disconnect();
        s.src = null;
      };
      n.start();
      return true;
    }
    const voices = [];
    function setup() {
      const out = A.sfxOut();
      amb = gainTo(out, 0);
      traf = gainTo(out, 0);
      engB = gainTo(out, 0);
      engF = ctx.createBiquadFilter();
      engF.type = 'lowpass';
      engF.Q.value = 0.4;
      engF.frequency.value = 900;
      engF.connect(engB);
      bed('eLo', engF);
      bed('eHi', engF);
      bed('road', engB, 'lowpass');
      bed('wind', engB, 'bandpass');
      bed('skid', engB);
      bed('ratchet', engB);
      bed('hum', amb);
      bed('leaves', amb);
      bed('crowd', amb);
      bed('crickets', amb);
      bed('rain', amb, 'lowpass');
      const pan = () => (ctx.createStereoPanner ? ctx.createStereoPanner() : null);
      for (let i = 0; i < 8; i++) {
        const g = gainTo(null, 0), p = pan();
        if (p) g.connect(p);
        slots.push({ g, p, end: p || g, src: null });
      }
      for (let i = 0; i < NCAR; i++) {
        const f = ctx.createBiquadFilter(), g = gainTo(null, 0), p = pan();
        f.type = 'lowpass';
        f.Q.value = 0.3;
        f.connect(g);
        if (p) g.connect(p);
        voices.push({ f, g, p, end: p || g, src: null, car: null, out: 0, bv: 0 });
      }
    }

    // ---------- המנוע של השחקן ----------
    const E = { v: null, R: null, on: false, t: 0, rpm: 0, gear: 0, shift: 0, thr: 0, vol: 0, wob: 0, lastV: 0, blk: 0, skid: 0, dec: 0, bumpT: 0 };
    const RIDE_BEDS = ['eLo', 'eHi', 'road', 'wind', 'skid', 'ratchet'];
    function engineTick(drv, mode, rain, listenFirst) {
      const live = mode === 'play';
      // הפסקה: הכול שותק, אבל המנוע ״זוכר״ את מצבו ולא מונע מחדש
      if (!MIX[mode]) {
        for (const b of RIDE_BEDS) play(beds[b], '', 0, 0, 0, 0.06);
        return;
      }
      if (drv && drv !== E.v) {
        E.v = drv;
        E.R = RIDES[drv.type] || RIDES.car;
        E.on = true;
        E.t = drv.auto || E.R.bike ? 1 : 0;
        E.rpm = E.gear = E.shift = E.skid = E.dec = 0;
        E.lastV = drv.v;
        E.blk = drv.blocked || 0;
        if (!E.R.bike && !drv.auto) shot('starter', 0.16, 0, drv.type === 'scooter' ? 1.45 : E.R.lo === 'dieselLo' ? 0.85 : 1.05, engB);
      } else if (!drv && E.v) {
        E.v = null;
        E.on = false;
      }
      const R = E.R;
      if (!R) return;
      E.t += STEP;
      const running = E.on && E.t > 0.42;
      const v = E.on && live ? E.v.v : 0, sp = Math.abs(v), top = E.on ? E.v.P.max : 20;
      // האצה נמדדת מהרכב עצמו, כך שגם נהג אוטומטי נשמע נכון
      const acc = live ? (sp - Math.abs(E.lastV)) / STEP : 0;
      E.lastV = v;
      const pedal = E.on && live ? (E.v.auto ? clamp(acc / 5, 0, 1) : clamp((E.v.thr || 0) * (v < -0.3 ? -1 : 1), 0, 1)) : 0;
      E.thr += (pedal - E.thr) * 0.3;
      // ---------- סל״ד ----------
      let want = 0;
      if (running && !R.bike) {
        if (R.cvt) {
          // וריאטור: הסל״ד קופץ עם הגז ואז מטפס לאט עם המהירות
          const s = sp / top;
          want = sp < 0.4 && pedal < 0.05 ? R.idle : 2500 + s * 4300 + pedal * 1700 * (1 - s * 0.45);
        } else {
          E.shift -= STEP;
          const n = R.g.length - 1, up = lerp(R.up * 0.62, R.up, E.thr);
          let r = (sp / R.g[E.gear]) * 1000;
          if (E.shift <= 0) {
            if (r > up && E.gear < n) {
              E.gear++;
              E.shift = 0.34;
            } else if (E.gear > 0 && (sp / R.g[E.gear - 1]) * 1000 < up * 0.72) {
              E.gear--;
              E.shift = 0.25;
            }
            r = (sp / R.g[E.gear]) * 1000;
          }
          // בהילוך ראשון המצמד מחליק: הסל״ד עולה עם הגז עוד לפני שהרכב זז
          want = Math.max(r, R.idle * (1 + 0.9 * E.thr * smooth(6, 0, sp)));
        }
        if (E.t < 0.75) want = Math.max(want, R.idle * 1.55);
        // מנוע אמיתי לא מחזיק סל״ד מושלם: רעד קטן, כדי שנסיעה ארוכה לא תישמע כמו צליל אחד
        E.wob += (rand() - 0.5 - E.wob) * 0.12;
        want = clamp(want, R.idle, R.max) * (1 + E.wob * 0.05);
      }
      E.rpm += (want - E.rpm) * (want ? (want > E.rpm ? 0.28 : 0.2) : 0.12);
      const n = R.bike ? 0 : E.rpm / R.max;
      let vol = running && !R.bike ? R.vol * (0.42 + 0.3 * n + 0.38 * E.thr) * (E.shift > 0.2 ? 0.72 : 1) : 0;
      E.vol = vol;
      if (!R.bike) {
        // שתי לולאות (סל״ד נמוך וגבוה) שמתחלפות בהדרגה, כדי שהתהודות לא יימתחו
        const x = smooth(R.rl * 1.15, R.rh * 0.85, E.rpm);
        play(beds.eLo, R.lo, vol * Math.cos((x * Math.PI) / 2), 0, clamp(E.rpm / R.rl, 0.3, 2.4), 0.06);
        play(beds.eHi, R.hi, vol * Math.sin((x * Math.PI) / 2), 0, clamp(E.rpm / R.rh, 0.3, 2.4), 0.06);
        set(engF.frequency, (420 + 2100 * n + 1500 * E.thr) * R.bright * (listenFirst && E.on && E.v.P.hide ? 0.6 : 1), 0.06);
      } else {
        play(beds.eLo, '', 0, 0, 0, 0.06);
        play(beds.eHi, '', 0, 0, 0, 0.06);
      }
      // ---------- גלגלים, רוח, בלמים ----------
      const s = clamp(sp / 28, 0, 1.15), grass = CTX.surf === 2, wet = rain;
      play(beds.road, 'noise', R.road * s ** 1.25 * (0.26 + 0.16 * wet + (grass ? 0.12 : 0)), (grass ? 320 : 380) + 900 * s + wet * 2600 * smooth(2, 10, sp), 0.85 + 0.3 * s, 0.1);
      GUST.t -= STEP;
      if (GUST.t < 0) {
        GUST.t = 0.35 + rand() * 0.7;
        GUST.w = 0.75 + rand() * 0.5;
      }
      GUST.v += (GUST.w - GUST.v) * 0.05;
      play(beds.wind, 'noise', R.wind * s * s * 0.5 * GUST.v, 330 + 620 * s, 1, 0.12);
      E.dec += ((live ? Math.max(0, -acc) : 0) - E.dec) * 0.5;
      // חריקה רק בבלימה חזקה ממהירות של ממש, ובפנייה חדה מהירה; בגשם היא כמעט נעלמת
      const br = E.on && !R.bike ? E.v.brkIn : 0;
      const hard = br ? smooth(18, 30, E.dec) * (br > 1 ? smooth(5, 13, sp) : 0.5 * smooth(13, 22, sp)) : 0;
      const side = E.on && !R.bike && live ? smooth(0.72, 0.95, Math.abs(E.v.turn || 0)) * smooth(15, 23, sp) * 0.4 : 0;
      E.skid += (Math.max(hard, side) - E.skid) * 0.3;
      play(beds.skid, 'skid', grass || E.skid < 0.02 ? 0 : E.skid * 0.13 * (1 - 0.75 * wet), 0, (R.cvt ? 1.15 : 0.92) + 0.1 * s, 0.05);
      // אופניים: נקישות הגלגל החופשי כשלא מדוושים, ושרשרת שקטה כשכן
      play(beds.ratchet, 'ratchet', R.bike && E.on && sp > 0.6 ? lerp(0.13, 0.02, E.thr) : 0, 0, clamp(sp / 6, 0.12, 1.5), 0.06);
      // מכה קלה (מכה חזקה מנגנת A.crash)
      E.bumpT -= STEP;
      if (E.on && live) {
        const b = E.v.blocked || 0;
        if (b > 0 && E.blk <= 0 && E.dec > 12 && E.bumpT <= 0) {
          thump(0.35);
        }
        E.blk = b;
      }
    }
    const GUST = { t: 0, w: 1, v: 1 };
    function thump(k) {
      E.bumpT = 0.5;
      if (ctx && A.live()) shot('thump', 0.12 + 0.3 * k, 0, 0.9 + rand() * 0.25, A.sfxOut());
    }

    // ---------- תנועה סביב השחקן ----------
    const L = { x: 0, z: 0, vx: 0, vz: 0, rx: 1, rz: 0, lx: 0, lz: 0 };
    let pickT = 0, hornT = 15;
    const near = [];
    const byD = (a, b) => a.sd - b.sd;
    const RANGE = 70;
    function freeVoice(o) {
      if (o.src) {
        o.src.stop();
        o.src.disconnect();
        o.end.disconnect();
      }
      o.src = o.car = null;
      o.out = o.cut = 0;
    }
    function trafficTick(TR, driving, live) {
      if (!TR || !TR.cars) return;
      const max = driving ? NCAR_DRIVE - (S.rain > 0.3 ? 1 : 0) : NCAR;
      pickT -= STEP;
      if (pickT <= 0) {
        pickT = 0.25;
        near.length = 0;
        if (live)
          for (const c of TR.cars) {
            const dx = c.x - L.x, dz = c.z - L.z;
            c.sd = dx * dx + dz * dz;
            if (c.e && !c.bike && c.sd < (driving ? 2500 : RANGE * RANGE)) near.push(c);
          }
        // מי שכבר נשמע מקבל עדיפות קלה — שלא יתחלפו הלוך ושוב
        for (const o of voices) if (o.car && !o.out) o.car.sd *= 0.6;
        near.sort(byD);
        near.length = Math.min(near.length, max);
        for (const o of voices) if (o.car && !o.out && !near.includes(o.car)) o.out = 0.001;
        for (const c of near) {
          if (voices.some((o) => o.car === c)) continue;
          const o = voices.find((q) => !q.car), key = c.bus || c.len > 5.5 ? 'busPass' : 'carPass';
          if (!o || !B[key]) break;
          o.car = c;
          o.heavy = key === 'busPass';
          o.px = c.x;
          o.pz = c.z;
          o.bv = c.v;
          o.tune = 0.92 + ((c.id * 7) % 11) * 0.016;
          o.src = ctx.createBufferSource();
          o.src.buffer = B[key];
          o.src.loop = true;
          o.src.connect(o.f);
          o.end.connect(traf);
          o.g.gain.cancelScheduledValues(0);
          o.g.gain.value = 0;
          o.g.gain.last = undefined;
          o.src.playbackRate.last = undefined;
          o.fresh = true;
          o.src.start(0, rand() * 2);
        }
      }
      hornT -= STEP;
      for (const o of voices) {
        const c = o.car;
        if (!c) continue;
        const jump = Math.abs(c.x - o.px) + Math.abs(c.z - o.pz) > 15;
        o.px = c.x;
        o.pz = c.z;
        if (jump && !o.out) o.out = o.cut = 0.001; // הרכב הועבר לרחוב אחר
        if (o.out) {
          set(o.g.gain, 0, o.cut ? 0.04 : 0.13);
          if ((o.out += STEP) > (o.cut ? 0.4 : 0.9)) freeVoice(o);
          continue;
        }
        const dx = c.x - L.x, dz = c.z - L.z, d = Math.hypot(dx, dz, 1.5), v = live ? c.v : 0;
        // דופלר עדין: מהירות יחסית לאורך הקו אל השחקן
        const vr = ((c.dx * v - L.vx) * dx + (c.dz * v - L.vz) * dz) / d;
        const dop = clamp(343 / (343 + vr * 1.4), 0.82, 1.22);
        const s = Math.min(1, v / 13), k = o.fresh ? 0.004 : 0.05;
        const vol = (5 / (5 + 1.25 * Math.max(0, d - 4))) * smooth(RANGE, RANGE * 0.6, d) * (0.16 + 0.84 * s) * (o.heavy ? 0.6 : 0.42) * (driving ? 0.6 : 1);
        set(o.src.playbackRate, (0.55 + 0.62 * s) * dop * o.tune, k);
        set(o.f.frequency, (380 + 3400 * s) * (0.3 + 0.7 * smooth(60, 6, d)), k);
        if (o.p) set(o.p.pan, clamp(((dx * L.rx + dz * L.rz) / d) * smooth(0, 6, d) * 0.8, -0.8, 0.8) + 1e-4, k);
        set(o.g.gain, vol, 0.09);
        o.fresh = false;
        // אוטובוס: שחרור אוויר כשנעצר
        if (c.bus && o.bv > 0.5 && v <= 0.5 && live && d < 40) shot('air', (0.16 * 6) / (6 + d), (dx * L.rx + dz * L.rz) / d, 0.95 + rand() * 0.1, traf);
        if (live) o.bv = c.v;
        // צפירה קצרה ונדירה ממי שמחכה הרבה זמן
        if (hornT <= 0 && c.stuck > 3 && d < 45 && live) {
          hornT = 35 + rand() * 50;
          shot('toot', (0.3 * 7) / (7 + d), (dx * L.rx + dz * L.rz) / d, o.heavy ? 0.8 : 0.95 + rand() * 0.15, traf);
        }
      }
    }

    // ---------- מה יש מסביב (פעמיים בשנייה) ----------
    const CTX = { surf: 1, trees: 0, people: 0, sig: null, sigD: 99, t: 0 };
    // 0 כביש · 1 מדרכה ושביל · 2 דשא
    function surface(x, z) {
      if (W.isGrass && W.isGrass(x, z)) return 2;
      const r = W.nearestRoad && W.nearestRoad(x, z, 16);
      return r && r.d < (r.seg && r.seg.w ? r.seg.w / 2 : 3.5) ? 0 : 1;
    }
    function survey(TR, driving) {
      const x = L.x, z = L.z;
      if (driving) CTX.surf = surface(x, z);
      let n = 0;
      if (W.tiles)
        for (const t of W.tiles.values()) {
          if (Math.abs(t.cx - x) > 90 || Math.abs(t.cz - z) > 90) continue;
          for (const q of t.trees) if (Math.abs(q[0] - x) < 32 && Math.abs(q[1] - z) < 32) n++;
        }
      CTX.trees = clamp(n / 14, 0, 1);
      CTX.sig = null;
      CTX.sigD = 16;
      if (TR && TR.signals && !driving)
        for (const s of TR.signals) {
          const d = Math.hypot(s.x - x, s.z - z);
          if (d < CTX.sigD) {
            CTX.sigD = d;
            CTX.sig = s;
          }
        }
    }

    // ---------- אווירה ----------
    let birdT = 1, tickT = 0, thunderT = 9, farHornT = 12, crowdStepT = 0;
    const hourAmt = (h) => {
      // שיא מקהלת הבוקר, מעט באמצע היום, ועוד פעם לפני השקיעה
      const dawn = smooth(4.8, 6, h) * smooth(10.5, 8, h), eve = smooth(16, 17.3, h) * smooth(19, 18.3, h), day = smooth(6, 7, h) * smooth(18.8, 17.8, h);
      return Math.max(dawn, eve * 0.65, day * 0.35);
    };
    function ambience(st, k, TR) {
      const sc = A.scapeNow || {}, h = st.hour, rain = st.rain, drv = st.drv, inside = drv && drv.P.hide;
      const live = st.mode === 'play', sp = drv ? Math.abs(drv.v) : 0;
      // ברכב סגור או במהירות לא שומעים עלים, אנשים וציפורים
      const out = (inside ? 0 : 1) * smooth(13, 4, sp), night = st.night;
      const awake = lerp(0.35, 1, smooth(4.5, 7.5, h) * smooth(24, 20, h));
      play(beds.hum, 'hum', k * awake * (0.05 + 0.03 * (sc.road || 0) + 0.02 * Math.min(1, TR ? TR.nearby / 4 : 0)) * (1 - 0.5 * (sc.park || 0)), 0, 0, 0.6);
      const green = Math.max(CTX.trees, sc.park || 0);
      play(beds.leaves, 'leaves', k * out * green * (0.05 + 0.05 * rain + 0.03 * (GUST.v - 0.75)), 0, 0, 0.5);
      const kids = (sc.kids || 0) * smooth(7, 8, h) * smooth(19, 17.5, h), ppl = CTX.people * (0.55 + 0.45 * (sc.crowd || 0));
      play(beds.crowd, 'crowd', k * out * Math.max(ppl, kids * 0.8) * 0.13 * (1 - 0.5 * rain), 0, kids > ppl ? 1.4 : 1, 0.6);
      play(beds.crickets, 'crickets', k * out * smooth(0.6, 0.95, night) * smooth(0.4, 0.05, rain) * (0.018 + 0.04 * green), 0, 0, 0.8);
      play(beds.rain, 'rain', k * rain * (inside ? 0.2 : 0.17) * (0.5 + 0.5 * rain), inside ? 1500 : 2200 + 4200 * rain, inside ? 0.8 : 1, 0.4);
      if (!live) return;
      GUST.t -= drv ? 0 : STEP;
      if (GUST.t < 0) {
        GUST.t = 0.8 + rand() * 1.5;
        GUST.w = 0.6 + rand() * 0.8;
      }
      if (!drv) GUST.v += (GUST.w - GUST.v) * 0.03;
      // ציפורים
      birdT -= STEP;
      if (birdT <= 0) {
        const a = hourAmt(h) * (0.3 + 0.7 * green) * (1 - rain);
        birdT = (0.7 + rand() * 2.2) / Math.max(0.12, a);
        if (a > 0.05 && out > 0.1) {
          const q = rand();
          shot(q < 0.42 ? 'sparrow' : q < 0.78 ? 'bulbul' : 'dove', out * (0.018 + 0.045 * rand()) * (0.6 + 0.4 * a), rand() * 1.6 - 0.8, 0.9 + rand() * 0.2);
        }
      }
      // צופר רחוק ליד כביש ראשי, לא בלילה
      farHornT -= STEP;
      if (farHornT <= 0) {
        farHornT = 14 + rand() * 25;
        if ((sc.road || 0) > 0.5 && night < 0.7) shot('toot', 0.022 * out, rand() * 1.4 - 0.7, 0.8 + rand() * 0.25);
      }
      // רעם רחוק, רק בגשם חזק
      thunderT -= rain > 0.7 ? STEP : 0;
      if (thunderT <= 0) {
        thunderT = 22 + rand() * 35;
        shot('thunder', 0.16 + rand() * 0.14, rand() - 0.5, 0.8 + rand() * 0.35);
      }
      // רמזור להולכי רגל
      tickT -= STEP;
      if (CTX.sig && tickT <= 0 && !drv) {
        const s = CTX.sig, dx = s.x - L.x, dz = s.z - L.z, d = Math.hypot(dx, dz) || 1;
        const red = TR.pedRed && TR.pedRed(L.x, L.z, dx, dz);
        tickT = 1;
        shot(red ? 'tickR' : 'tickG', 0.12 * smooth(17, 5, d), ((dx * L.rx + dz * L.rz) / d) * 0.6, 1);
      }
    }
    // הולכי הרגל: ספירה להמולה, וצעדים של מי שממש קרוב — בקצב הרגליים שלהם
    function peopleTick(drv, live) {
      if (!CROWD) return;
      let n = 0;
      crowdStepT -= STEP;
      for (const p of CROWD.ppl) {
        if (!p.on) continue;
        const dx = p.x - L.x, dz = p.z - L.z;
        if (dx > 24 || dx < -24 || dz > 24 || dz < -24) continue;
        n++;
        if (drv || !live || dx > 8 || dx < -8 || dz > 8 || dz < -8) continue;
        const half = (p.ph * 2) | 0;
        if (half === p.half) continue;
        p.half = half;
        if (p.v < 0.4 || crowdStepT > 0) continue;
        crowdStepT = 0.09;
        const d = Math.hypot(dx, dz) || 1;
        shot(half ? 'stepA' : 'stepB', 0.05 * (1 - d / 11.5), ((dx * L.rx + dz * L.rz) / d) * 0.7, (p.woman ? 1.2 : 1) + rand() * 0.12);
      }
      CTX.people += (Math.min(1, n / 11) - CTX.people) * 0.03;
    }

    // ---------- הצעדים של השחקן ----------
    let foot = 0;
    function step(run, soft) {
      if (!ctx || !A.live()) return;
      const s = (CTX.surf = surface(player.x, player.z)), g = (run ? 0.17 : 0.12) * (soft ? 0.6 : 1) * (0.85 + rand() * 0.3), r = 0.92 + rand() * 0.16;
      foot ^= 1;
      // כביש: עמום ומחוספס יותר ממדרכה; דשא: רשרוש
      if (s === 2) shot(foot ? 'grassA' : 'grassB', g * 0.9, foot ? 0.08 : -0.08, r);
      else shot(foot ? 'stepA' : 'stepB', g * (s ? 1 : 0.85), foot ? 0.08 : -0.08, r * (s ? 1.06 : 0.86));
      // רטוב: מעט התזה
      if (S.rain > 0.3) shot(foot ? 'grassB' : 'grassA', g * 0.55 * S.rain, 0, 1.5 + rand() * 0.2);
    }
    // רגל נוגעת בקרקע: בדמות המציאותית — שני מגעים בכל מחזור הנפשה; בקלאסית — כשהרגליים בפיסוק מלא
    let lastHalf = 0;
    function walkTick(st) {
      if (!player.moving || st.drv || player.jy > 0 || st.mode !== 'play') return;
      const rc = st.rc, half = rc ? Math.floor(rc.gait() * 2) : Math.floor(player.phase / Math.PI - 0.5);
      if (half === lastHalf) return;
      lastHalf = half;
      step(player.spd > 8);
    }

    // ---------- עדכון ----------
    // st: mode, drv, cam, first, hour, night, rain, radio, phone, rc
    const STEP = 1 / 30;
    let S = { rain: 0 }, acc = 0, surveyT = 0, idle = true;
    function silence() {
      for (const k in beds) stopBed(beds[k]);
      for (const o of voices) freeVoice(o);
    }
    function update(dt, st) {
      S = st;
      if (!A.live()) {
        // מושתק: ההקשר עצמו מושהה (js/audio.js). אחרי שירד לשקט משחררים גם את כל הערוצים
        if (!idle && ctx && ctx.state === 'suspended') {
          silence();
          idle = true;
        }
        return;
      }
      idle = false;
      if (!ctx) {
        ctx = A.context();
        setup();
      }
      // צלילי הגשם נבנים רק כשיורד גשם
      if (st.rain > 0 && WET.length) jobs.push(...WET.splice(0));
      if (jobs.length || job) build();
      walkTick(st);
      acc += dt;
      if (acc < STEP) return;
      // קצב קבוע של 30 בשנייה; בקצב תמונה נמוך לא מנסים להשלים
      acc = Math.min(acc - STEP, STEP);
      const mode = st.mode, k = MIX[mode] || 0, live = mode === 'play', p = st.drv || player;
      const e = st.cam.matrixWorld.elements, fl = Math.hypot(e[8], e[10]) || 1;
      L.rx = e[10] / fl;
      L.rz = -e[8] / fl;
      L.x = p.x;
      L.z = p.z;
      const v = st.drv && live ? st.drv.v : 0;
      L.vx = st.drv ? Math.sin(st.drv.h) * v : 0;
      L.vz = st.drv ? Math.cos(st.drv.h) * v : 0;
      // קולות של דמויות, שיחת טלפון ורדיו — תמיד מעל האווירה
      const talk = st.phone || (G.voice && G.voice.speaking);
      const dk = talk ? 0.4 : 1;
      set(amb.gain, k * dk * (st.radio ? 0.65 : 1), 0.15);
      set(traf.gain, k * dk * (st.radio ? 0.7 : 1), 0.15);
      set(engB.gain, k * (talk ? 0.45 : 1) * (st.radio ? 0.75 : 1), 0.12);
      if (!live && A.setDuck) A.setDuck(talk ? 0.3 : 1);
      if ((surveyT -= STEP) <= 0 && live) {
        surveyT = 0.5;
        survey(st.TR, !!st.drv);
      }
      engineTick(st.drv, mode, st.rain, st.first);
      trafficTick(st.TR, !!st.drv, live);
      peopleTick(st.drv, live);
      ambience(st, k ? 1 : 0, st.TR);
    }
    return {
      update, step, thump, shot, E, L, CTX, beds, voices, slots,
      // לבדיקות: כמה צמתים מחוברים כרגע
      stats() {
        let n = 7; // ערוצים, מסנן המנוע, מאסטר, לימיטר וקיזוז
        for (const k in beds) if (beds[k].src) n += beds[k].f ? 3 : 2;
        for (const o of voices) if (o.src) n += 4;
        for (const o of slots) if (o.src) n += 3;
        return { nodes: ctx ? n : 0, ready: !jobs.length && !job, built: +built.toFixed(1), rpm: Math.round(E.rpm), gear: E.gear };
      },
    };
  };
})();
