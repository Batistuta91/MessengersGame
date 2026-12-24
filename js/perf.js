// איכות שמתאימה את עצמה: מודדים את זמן התמונה האמיתי, ומורידים או מעלים רמה בהדרגה.
// csm: כל כמה תמונות לרענן את מפת הצל הרחוקה (0 = מפה אחת), ao: צל פינות מלא, wet: השתקפויות בכביש רטוב, rain: כמות טיפות.
// הרמות משנות רק דברים שעולים בכרטיס המסך (רזולוציה, זוהר, מראות, צללים, דשא, קהל ואופק).
(function () {
  'use strict';
  const G = window.G;
  G.PERF_LEVELS = [
    { name: 'גבוהה', scale: 1, fx: 1, mirrors: 1, shadowEvery: 1, grass: 1, crowd: 1, csm: 2, ao: 1, wet: 1, rain: 1, far: 850 },
    { name: 'גבוהה פחות', scale: 0.86, fx: 1, mirrors: 0, shadowEvery: 1, grass: 1, crowd: 1, csm: 3, ao: 1, wet: 1, rain: 0.8, far: 850 },
    { name: 'בינונית', scale: 0.7, fx: 1, mirrors: 0, shadowEvery: 2, grass: 1, crowd: 0.7, csm: 4, ao: 0, wet: 0, rain: 0.6, far: 650 },
    { name: 'חסכונית', scale: 0.62, fx: 0, mirrors: 0, shadowEvery: 3, grass: 0, crowd: 0.5, csm: 0, ao: 0, wet: 0, rain: 0.4, far: 480 },
    { name: 'מינימלית', scale: 0.5, fx: 0, mirrors: 0, shadowEvery: 4, grass: 0, crowd: 0.3, csm: 0, ao: 0, wet: 0, rain: 0.25, far: 360 },
  ];
  // טלפון, מראה חלק: כמה פיקסלים אמיתיים לכל פיקסל CSS בכל רמה (המסך עצמו צפוף פי 2.5–3)
  G.PERF_LEVELS.forEach((q, i) => (q.touch = [1.75, 1.6, 1.4, 1.2, 0.95][i]));
  // רמת התחלה לפי כרטיס המסך: כרטיס מובנה מתחיל בבינונית, כדי שהדקה הראשונה לא תגמגם
  // טלפון חזק (אייפון, Adreno 7xx/8xx, Mali מהדור החדש) מתחיל רמה אחת מעל
  G.gpuStartLevel = function (gl, touch) {
    try {
      const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
      if (touch) return /Apple|Adreno[^\d]*[78]\d\d|Immortalis|Mali-G7[1-9]\d|Xclipse/i.test(n) ? 1 : 2;
      if (/NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Apple M\d/i.test(n)) return 0;
      if (/Intel|UHD|Iris|Mali|Adreno|PowerVR|Vega|Radeon/i.test(n)) return 2;
    } catch (e) {}
    return touch ? 2 : 0;
  };
  const MODES = { high: 0, mid: 2, low: 3 };
  // apply(level) נקרא בכל שינוי רמה; mode: auto / high / mid / low
  // מודדים בחלונות של כשנייה (ולא לפי מספר תמונות: דווקא כשאיטי צריך להגיב מהר).
  // עלייה היא ניסיון: אם נכשלה חוזרים מיד, והניסיון הבא מחכה פי שלושה — כך האיכות לא קופצת הלוך ושוב
  G.makePerf = function (apply, startLevel) {
    const WIN = 900, MIN = 16, WAIT0 = 12, TRIAL = 20;
    let mode = 'auto', level = startLevel || 0, buf = [], sum = 0, ms = 16.7, bad = 0, good = 0, hold = 2, before = 0, from = -1, wait = WAIT0, trial = 0;
    const set = (l) => {
      level = G.clamp(l, 0, G.PERF_LEVELS.length - 1);
      buf = [];
      sum = bad = good = 0;
      apply(G.PERF_LEVELS[level], level);
    };
    return {
      get level() { return level; },
      get ms() { return ms; },
      get mode() { return mode; },
      init() { set(level); },
      setMode(m) {
        mode = m in MODES ? m : 'auto';
        from = -1;
        trial = 0;
        wait = WAIT0;
        hold = 2;
        set(mode === 'auto' ? startLevel || 0 : MODES[mode]);
      },
      // dtMs: הזמן מהתמונה הקודמת; active: רק בזמן משחק ממש
      frame(dtMs, active) {
        // לשונית ברקע, טעינה או תפריט — לא מודדים
        if (!active || dtMs > 250) {
          buf = [];
          sum = 0;
          hold = Math.max(hold, 0.5);
          return;
        }
        if (hold > 0) {
          hold -= dtMs / 1000;
          return;
        }
        buf.push(dtMs);
        sum += dtMs;
        if (sum < WIN || buf.length < MIN) return;
        buf.sort((a, b) => a - b);
        const n = buf.length, slow = buf[(n * 0.8) | 0], sec = sum / 1000;
        ms = buf[n >> 1];
        buf = [];
        sum = 0;
        if (mode !== 'auto') return;
        if (trial > 0) trial -= sec;
        // ככל שהרמה נמוכה יותר מוותרים פחות על חדות: 40 תמונות בשנייה חדות עדיפות על 60 מטושטשות
        const lim = level < 2 ? 21 : level < 3 ? 27 : 36, k = ms / lim;
        if (k > 1 || slow > lim * 1.6) {
          good = 0;
          // איטי מאוד — מגיבים אחרי חלון אחד; רק קפיצות (טעינה) — אחרי שלושה
          if (++bad < (k > 1.6 ? 1 : k > 1 ? 2 : 3)) return;
          if (trial > 0) {
            trial = 0;
            wait = Math.min(600, wait * 3);
            hold = 1;
            set(level + 1);
            return;
          }
          // ירדנו פעמיים וזה לא עזר — הבעיה אינה בכרטיס המסך (או שהמסך מוגבל), חוזרים ונשארים
          if (from >= 0 && level - from >= 2 && ms > before * 0.92) {
            const back = from;
            from = -1;
            hold = 600;
            set(back);
            return;
          }
          if (from < 0) {
            from = level;
            before = ms;
          }
          if (level < G.PERF_LEVELS.length - 1) {
            hold = 1;
            set(level + 1);
          } else bad = 0;
        } else {
          bad = 0;
          from = -1;
          // יציב הרבה זמן: מנסים רמה אחת למעלה
          if (ms < 18 && slow < 21 && level > 0) {
            if ((good += sec) > wait) {
              trial = TRIAL;
              hold = 1;
              set(level - 1);
            }
          } else good = 0;
        }
      },
    };
  };
})();
