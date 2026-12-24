// איכות שמתאימה את עצמה: מודדים את זמן התמונה האמיתי, ומורידים או מעלים רמה בהדרגה.
// csm: כל כמה תמונות לרענן את מפת הצל הרחוקה (0 = מפה אחת), ao: צל פינות מלא, wet: השתקפויות בכביש רטוב, rain: כמות טיפות.
// הרמות משנות רק דברים שעולים בכרטיס המסך (רזולוציה, זוהר, מראות, צללים, דשא, קהל ואופק).
(function () {
  'use strict';
  const G = window.G;
  G.PERF_LEVELS = [
    { name: 'גבוהה', scale: 1, fx: 1, mirrors: 1, shadowEvery: 1, grass: 1, crowd: 1, csm: 2, ao: 1, wet: 1, rain: 1, far: 850 },
    { name: 'גבוהה פחות', scale: 0.86, fx: 1, mirrors: 0, shadowEvery: 1, grass: 1, crowd: 1, csm: 3, ao: 1, wet: 1, rain: 0.8, far: 850 },
    { name: 'בינונית', scale: 0.72, fx: 1, mirrors: 0, shadowEvery: 2, grass: 1, crowd: 0.7, csm: 4, ao: 0, wet: 0, rain: 0.6, far: 650 },
    { name: 'חסכונית', scale: 0.62, fx: 0, mirrors: 0, shadowEvery: 3, grass: 0, crowd: 0.5, csm: 0, ao: 0, wet: 0, rain: 0.4, far: 480 },
    { name: 'מינימלית', scale: 0.5, fx: 0, mirrors: 0, shadowEvery: 4, grass: 0, crowd: 0.3, csm: 0, ao: 0, wet: 0, rain: 0.25, far: 360 },
  ];
  // רמת התחלה לפי כרטיס המסך: כרטיס מובנה מתחיל בבינונית, כדי שהדקה הראשונה לא תגמגם
  G.gpuStartLevel = function (gl) {
    try {
      const e = gl.getExtension('WEBGL_debug_renderer_info'), n = e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
      if (/NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Apple M\d/i.test(n)) return 0;
      if (/Intel|UHD|Iris|Mali|Adreno|PowerVR|Vega|Radeon/i.test(n)) return 2;
    } catch (e) {}
    return 0;
  };
  const MODES = { high: 0, mid: 2, low: 3 };
  // apply(level) נקרא בכל שינוי רמה; mode: auto / high / mid / low
  G.makePerf = function (apply, startLevel) {
    const N = 80;
    let mode = 'auto', level = startLevel || 0, buf = [], ms = 16.7, bad = 0, good = 0, hold = 3, before = 0, drops = 0;
    const set = (l) => {
      level = G.clamp(l, 0, G.PERF_LEVELS.length - 1);
      buf = [];
      bad = good = 0;
      apply(G.PERF_LEVELS[level], level);
    };
    return {
      get level() { return level; },
      get ms() { return ms; },
      get mode() { return mode; },
      init() { set(level); },
      setMode(m) {
        mode = m in MODES ? m : 'auto';
        drops = 0;
        hold = 2;
        set(mode === 'auto' ? startLevel || 0 : MODES[mode]);
      },
      // dtMs: הזמן מהתמונה הקודמת; active: רק בזמן משחק ממש
      frame(dtMs, active) {
        // לשונית ברקע, טעינה או תפריט — לא מודדים
        if (!active || dtMs > 250) {
          buf = [];
          hold = Math.max(hold, 1);
          return;
        }
        if (hold > 0) {
          hold -= dtMs / 1000;
          return;
        }
        buf.push(dtMs);
        if (buf.length < N) return;
        buf.sort((a, b) => a - b);
        ms = buf[N >> 1];
        const slow = buf[(N * 0.8) | 0];
        buf = [];
        if (mode !== 'auto') return;
        // ככל שהרמה נמוכה יותר מוותרים פחות על חדות: 40 תמונות בשנייה חדות עדיפות על 60 מטושטשות
        const lim = level < 2 ? 21 : level < 3 ? 27 : 36;
        if (ms > lim || slow > lim * 1.6) {
          good = 0;
          if (++bad < 2) return;
          // ירדנו פעמיים וזה לא עזר — הבעיה אינה בכרטיס המסך (או שהמסך מוגבל), חוזרים ונשארים
          if (drops >= 2 && ms > before * 0.92) {
            const back = level - drops;
            drops = 0;
            hold = 600;
            set(back);
            return;
          }
          if (!drops) before = ms;
          if (level < G.PERF_LEVELS.length - 1) {
            drops++;
            hold = 1.5;
            set(level + 1);
          } else bad = 0;
        } else {
          bad = 0;
          drops = 0;
          // יציב הרבה זמן: מנסים רמה אחת למעלה. אם זה ייכשל — ההמתנה הבאה ארוכה יותר
          if (ms < 18 && slow < 21 && level > 0 && ++good > 18 * (1 + tries)) {
            tries++;
            set(level - 1);
            hold = 1.5;
          }
        }
      },
    };
  };
  let tries = 0;
})();
