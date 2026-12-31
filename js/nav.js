// עזרי מסלול למפה: אורך ומרחק בעברית. ההכוונה עצמה היא רק הקו שעל המפה (gps.route ב־game.js) — בלי קול ובלי סימנים בדרך
(function () {
  const G = (window.G = window.G || {});

  // המרחק בעברית: 340 מ׳, 1.2 ק״מ
  const dist = (m) => (m >= 950 ? (m / 1000).toFixed(1) + ' ק״מ' : Math.max(10, Math.round(m / 10) * 10) + ' מ׳');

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

  G.NAV = { walker, dist };
})();
