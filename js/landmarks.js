// נקודות ציון אמיתיות בכל עיר, במקום ובקו המתאר שלהן במפה (OpenStreetMap):
//   הוד השרון   — המזרקה בכיכר הבנים, בריכות המים והעירייה בגבעת הכיבוש, בתי הכיפה בבת חן, בריכת המים שבגבעה
//   פתח תקווה  — גשר המיתרים, בית הכנסת הגדול, העירייה, המזרקה בגן יד לבנים
//   ראש העין    — מגדל אפק (מגדל צדק), היכל התרבות, העירייה
// המיקום, הצורה בקרקע והפרטים שכתובים ליד כל מקום ידועים; שאר המראה הוא גרסה סבירה של מקום כזה, לא העתק מדויק.
// הכול יושב על החומרים המשותפים של העיר (קיר, פרטים, רעפים, הילות לילה) — שתיים עד ארבע קריאות ציור לכל מקום.
(function () {
  'use strict';
  const G = window.G, T = THREE, BL = G.BLDG;
  if (!BL) return;
  const { R, FL, FR, bx, qd, rgb, mul, fa, need, wq, rowsOf, bitsOf } = BL;
  const BLK = R.BLANK * 273, TAU = Math.PI * 2;
  const V2 = (x, y) => new T.Vector2(x, y);
  // סוגי חיפוי של חומר הקיר
  const PLASTER = 0, ASHLAR = 1, METAL = 3, PANEL = 4, CONC = 5, ROUGH = 6;
  const WHITE = rgb('#f4f3ee'), STEEL = rgb('#a5abae'), DARK = rgb('#3a3f44'), STONE = rgb('#d9ccb2'), WOOD = rgb('#7a5233');

  // בניינים שהמודל כאן מחליף: [עיר, x, z, מפתח]. js/city.js לא מצייר אותם (ההתנגשות וקו המתאר נשארים)
  const REPLACE = {
    hod: [[590.4, -347.7, 'poolA'], [565.8, -343.3, 'poolB'], [-221.1, -278.7, 'domeA'], [-234.8, -283.1, 'domeB'], [-509, 15, 'tank'], [1060, 2405, 'mall']],
    pt: [[-402.2, -438.1, 'great'], [-389.8, -446, 'apse'], [-1995, -225, 'schG'], [-1990, -318, 'schS'], [-2308, -2091, 'stW'], [-2188, -2126, 'stE'], [-657, -600, 'market']],
    rh: [[-120.5, 1520.2, 'afek'], [-1110, -306, 'hall'], [-1797.1, -171.3, 'cine'], [-1571.4, -147.4, 'council']],
  };
  const CIVIC = { hod: [525.5, -314.9], pt: [-58, -245], rh: [-193, 135] };
  // בניינים שחסרים בנתוני המפה של המשחק (קו מתאר עם חצר פנימית נפל בהמרה): נקרא מ־OpenStreetMap. fix — בלי צריכת אקראיות
  const EXTRA = {
    // דרך רמתיים: שלושה מגדלים בקצה הצפוני ובניין חדש ליד בניין העירייה — מתצלום אוויר; מספר הקומות בערך
    hod: [
      { p: [405.4, -831.3, 419.2, -849.7, 452.8, -828.6, 439.8, -806.4], l: 12, h: null, k: 'apartments', n: null, a: null, fix: 1 },
      { p: [408.9, -793.3, 439.3, -796.6, 452.8, -787.4, 451.7, -767.6, 431.2, -767.6, 410.0, -774.9], l: 15, h: null, k: 'apartments', n: null, a: null, fix: 1 },
      { p: [426.3, -745.9, 446.1, -752.2, 461.5, -741.9, 461.0, -714.8, 448.8, -716.9, 427.4, -725.6], l: 17, h: null, k: 'apartments', n: null, a: null, fix: 1 },
      { p: [450.2, -212.4, 477.9, -212.4, 477.9, -180.9, 450.2, -180.9], l: 9, h: null, k: 'apartments', n: null, a: null, fix: 1 },
    ],
    pt: [{ p: [-2013.7, -361, -1996.3, -358.7, -1995.8, -362.1, -1977.2, -359.6, -1977.5, -356.5, -1951.5, -353.2, -1961, -274.6, -1986.5, -277.8, -1987.1, -273.6, -2007, -276.1, -2006.4, -279.7, -2026.3, -282.5, -2032.8, -289.3, -2028.3, -326.8, -2024.4, -353.4], l: 5, h: null, k: 'hospital', n: 'שניידר — בניין האבן', a: null, fix: 1 }],
  };
  // דרך רמתיים, החזיתות: גוון, חומר, מרפסות ומספר קומות לכל בניין — לפי צילומי רחוב (2018–2019). [x, z, מראה]
  // lv — קומות; הגג, החלונות והמרפסות הם של js/buildings.js. שמות החנויות מומצאים; רק הסוגים והצבעים מזכירים את הרחוב
  const TAN = '#d9c19a', CREAM = '#eadfc6', SAND = '#cdb48c', OLDW = '#e9e4d8';
  const LOOKS = {
    hod: [
      // צד מערב, מצפון לדרום
      [383, -613, { t: '#cfc6b0', a: '#3f9c98' }], [378, -595, { fam: 'ind', t: '#c9ced0', k: 3, gk: 3 }], [378, -561, { fam: 'house', t: '#eee3c8', k: 0, gk: 0 }],
      [383, -524, { fam: 'slab', lv: 2, gb: 0, t: CREAM, a: '#b9a98a', m: 'RES', al: 'LOGGIA', shut: 1, mA: 0x6db, pat: 0, bal: null }], [381, -498, { fam: 'slab', lv: 3, t: '#dcd7cc', a: '#a9a08e', al: 'LOGGIA', shut: 1, mA: 0x5b6, pat: 0, k: 0, gk: 0, corn: 0 }],
      [390, -440, { fam: 'slab', t: CREAM, a: '#7d3a30', m: 'RES', al: 'RES', pat: 8, k: 0, gk: 0, corn: 1, bal: null }],
      [375, -415, { fam: 'slab', lv: 5, t: TAN, a: '#a4583f', al: 'LOGGIA', shut: 1, mA: 0x666, pat: 2, bal: null, k: 0, gk: 0 }], [378, -387, { fam: 'slab', lv: 4, t: '#d6c39f', a: '#7d9a86', al: 'LOGGIA', shut: 1, mA: 0xdb6, pat: 2, bal: null, k: 0, gk: 0 }],
      [393, -351, { fam: 'slab', lv: 2, t: SAND, a: '#b79a70', al: 'WIDE', mA: 0x492, pat: 0, bal: null, k: 0, gk: 0, corn: 1 }], [395, -304, { fam: 'house', t: '#33594a', k: 0, gk: 0 }],
      [396, -267, { fam: 'slab', lv: 1, t: '#d2552f', pat: 0, k: 0, gk: 0, corn: 1, bal: null }], [398, -249, { fam: 'house', lv: 2, gb: 1, t: '#efe2c4', k: 0, gk: 0, bal: null }],
      [398, -228, { fam: 'slab', lv: 1, t: '#ddd3bd', pat: 0, k: 0, gk: 0, corn: 1 }], [396, -211, { fam: 'slab', lv: 1, t: '#e6dcc4', pat: 0, k: 0, gk: 0, corn: 1 }],
      [403, -191, { fam: 'slab', lv: 3, t: '#d3bd95', a: '#b99f78', al: 'LOGGIA', shut: 1, mA: 0x249, pat: 0, bal: null, k: 0, gk: 0 }],
      [399, -165, { fam: 'slab', lv: 4, t: TAN, a: '#6b5a48', al: 'LOGGIA', shut: 1, mA: 0x555, pat: 1, bal: 'bars', k: 0, gk: 0, fins: 1, stair: 0 }], [397, -137, { fam: 'slab', lv: 4, t: '#dccaa6', a: '#9c8462', al: 'LOGGIA', shut: 1, mA: 0x6db, pat: 2, bal: null, k: 0, gk: 0 }],
      [408, -75, { fam: 'house', gb: 1, t: '#ece2cd', k: 0, gk: 0, bal: null }], [392, -60, { fam: 'slab', lv: 4, t: '#d8c49c', a: '#b79d74', al: 'LOGGIA', shut: 1, mA: 0x6b5, pat: 0, bal: null, k: 0, gk: 0 }],
      [408, -59, { fam: 'slab', lv: 1, t: '#e2d9c6', pat: 0, k: 0, gk: 0, corn: 1 }], [410, -43, { fam: 'slab', lv: 1, t: '#d8d0c0', pat: 0, k: 0, gk: 0, corn: 1 }], [411, -26, { fam: 'slab', lv: 2, t: '#e8dcc0', a: '#c9b48f', pat: 0, al: 'LOGGIA', shut: 1, mA: 0x249, k: 0, gk: 0, corn: 1, bal: null }],
      [404, -9, { fam: 'slab', lv: 5, t: '#e4d6b8', a: '#3d3a36', al: 'LOGGIA', shut: 1, mA: 0x7bd, pat: 2, bal: null, k: 0, gk: 0, stair: 0 }], [404, 116, { fam: 'slab', lv: 5, t: TAN, a: '#c2a878', al: 'LOGGIA', shut: 1, mA: 0xb6d, pat: 2, bal: null, k: 0, gk: 0 }],
      // צד מזרח
      [442, -583, { fam: 'office', t: '#e0d5bd', a: '#3c4750', m: 'WIDE', al: 'CURTAIN', mA: 0x492, pat: 0, k: 1, gk: 1, cw: 4.4, fins: 0 }], [448, -542, { fam: 'slab', t: '#dedad0', a: '#9aa3a6', al: 'LOGGIA', shut: 1, mA: 0x6db, pat: 0, bal: 'old', k: 0, gk: 0 }],
      [429, -493, { fam: 'slab', lv: 4, t: '#dfd3b8', a: '#efece4', al: 'LOGGIA', shut: 1, mA: 0xfff, pat: 0, bal: 'old', k: 0, gk: 0, stair: 0 }], [433, -444, { fam: 'slab', t: '#f3f1ea', a: '#8d8f8c', m: 'WIDE', al: 'WIDE', mA: 0, pat: 0, k: 0, gk: 0, corn: 1, par: 0.2 }],
      [433, -423, { fam: 'house', lv: 1, gb: 1, t: '#f4f2ec', k: 0, gk: 0 }], [446, -286, { fam: 'slab', lv: 3, t: '#a89273', a: '#8d785b', m: 'SMALL', al: 'LOGGIA', shut: 1, mA: 0x924, pat: 0, bal: null, k: 0, gk: 0, par: 0.4 }],
      [450, -163, { fam: 'slab', t: '#e4dcc8', a: '#b5a98f', al: 'LOGGIA', shut: 1, mA: 0x492, pat: 0, k: 0, gk: 0 }], [457, -140, { fam: 'slab', lv: 1, gb: 0, t: '#4a4038', pat: 0, k: 0, gk: 0, corn: 1, bal: null }],
      [456, -68, { fam: 'slab', lv: 4, t: '#e6dfd0', a: '#f2f0ea', al: 'LOGGIA', shut: 1, mA: 0xfff, pat: 0, bal: 'old', k: 0, gk: 0, stair: 0 }], [456, -38, { fam: 'slab', lv: 4, t: OLDW, a: '#f2f0ea', al: 'LOGGIA', shut: 1, mA: 0xfff, pat: 0, bal: 'old', k: 0, gk: 0, stair: 0 }],
      [464, -8, { fam: 'slab', lv: 5, t: '#d9bd8d', a: '#c4a878', m: 'RES', al: 'DOOR', mA: 0x36d, pat: 0, bal: 'box', k: 0, gk: 0, fins: 1 }], [465, 50, { fam: 'slab', lv: 5, t: '#d8b98a', a: '#c0a06f', al: 'LOGGIA', shut: 1, mA: 0x2d6, pat: 2, bal: null, k: 0, gk: 0, fins: 1 }],
      [484, 89, { fam: 'slab', t: '#d6b27c', a: '#e9e4d6', al: 'LOGGIA', shut: 1, mA: 0x6db, pat: 0, bal: 'old', k: 0, gk: 0 }], [474, 124, { fam: 'slab', t: '#dcc7a0', a: '#b99b72', al: 'LOGGIA', shut: 1, mA: 0x5b6, pat: 2, bal: null, k: 0, gk: 0 }],
      // המשך הרחוב דרומה, מערב: בניין החנויות, בניין הבנק עם שדרת הקשתות, המגדל האפור, הבניין הבהיר שבפינה
      [408, 203, { fam: 'slab', lv: 7, t: '#cdb48a', a: '#b89d74', al: 'DOOR', mA: 0x5b6, pat: 0, bal: 'bars', k: 0, gk: 0, stair: 0 }], [412, 244, { fam: 'slab', lv: 7, t: '#d2b684', a: '#a9a296', al: 'DOOR', mA: 0x6db, pat: 0, bal: 'bars', k: 0, gk: 0, corn: 1 }],
      [407, 273, { fam: 'tower', t: '#8b8d8e', a: '#6d7072', k: 4, gk: 4 }], [403, 313, { fam: 'slab', lv: 7, t: '#ddd9cc', a: '#c8c2b1', m: 'RES', al: 'LOGGIA', shut: 1, mA: 0x492, pat: 0, bal: null, k: 0, gk: 0, corn: 1 }],
      [404, 333, { fam: 'slab', lv: 4, t: '#d6bf98', a: '#efece4', al: 'LOGGIA', shut: 1, mA: 0x5b6, pat: 0, bal: null, k: 0, gk: 0 }], [404, 360, { fam: 'slab', lv: 5, t: '#c9b18b', a: '#7a5a40', al: 'LOGGIA', shut: 1, mA: 0x249, pat: 1, bal: null, k: 0, gk: 0 }],
      [399, 398, { fam: 'slab', lv: 8, t: '#c8ae84', a: '#b0946c', al: 'LOGGIA', shut: 1, mA: 0x666, pat: 0, bal: 'bars', k: 0, gk: 0 }], [400, 428, { fam: 'tower', t: '#d3c19f', a: '#9aa3a6', k: 1, gk: 1 }],
      [402, 494, { fam: 'slab', lv: 6, t: '#c9a977', a: '#e6ddc9', al: 'DOOR', mA: 0x6db, pat: 0, bal: 'box', k: 0, gk: 0 }], [396, 528, { fam: 'slab', lv: 5, t: '#cbb083', a: '#e6ddc9', al: 'DOOR', mA: 0x5b6, pat: 0, bal: 'box', k: 0, gk: 0 }],
      // מזרח: בתי המושבה עם גגות הרעפים, המגדל עם מרפסות הזכוכית ושני בנייני החנויות
      [472, 160, { fam: 'house', lv: 1, gb: 1, t: '#efe6d2', k: 0, gk: 0 }], [472, 253, { fam: 'house', lv: 1, gb: 1, t: '#7a5640', k: 0, gk: 0 }], [469, 273, { fam: 'house', lv: 1, gb: 1, t: '#ede3cc', k: 0, gk: 0 }], [473, 295, { fam: 'house', lv: 1, gb: 1, t: '#e9dfc8', k: 0, gk: 0 }],
      [491, 398, { fam: 'tower', lv: 10, t: '#d9c3a8', a: '#e9e2d4', k: 1, gk: 1 }], [481, 436, { fam: 'slab', lv: 7, t: '#d5cbb8', a: '#c08a72', al: 'DOOR', mA: 0x6b5, pat: 0, bal: 'box', k: 0, gk: 0, corn: 1 }],
      [483, 471, { fam: 'slab', lv: 7, t: '#d8cfbe', a: '#c4b7a0', al: 'DOOR', mA: 0x5b6, pat: 0, bal: 'box', k: 0, gk: 0, corn: 1 }], [475, 522, { fam: 'house', lv: 1, gb: 1, t: '#efe9da', k: 0, gk: 0 }], [466, 561, { fam: 'house', lv: 1, gb: 1, t: '#f1ece0', k: 0, gk: 0 }], [472, 602, { fam: 'house', lv: 1, gb: 1, t: '#ece2cc', k: 0, gk: 0 }],
      // המרכז הגריאטרי, ומגדלי הזכוכית של פארק המשרדים מול שרונים
      [477, 1896, { fam: 'slab', lv: 4, t: '#e2dccd', a: '#b9ad95', al: 'WIDE', mA: 0x555, pat: 0, bal: null, k: 0, gk: 0 }],
      ...[[656, 2391], [713, 2395], [773, 2397]].map(([x, z]) => [x, z, { fam: 'office', lv: 11, t: '#d8d2c4', a: '#5f7d92', m: 'CURTAIN', al: 'CURTAIN', mA: 0xfff, pat: 0, k: 4, gk: 4, cw: 3.6, fins: 0 }]),
      // בית חב״ד, הבנים 10 פינת ישורון: שתי קומות בטיח בז׳ (צילום רחוב 2018)
      [304, -106, { fam: 'slab', lv: 2, gb: 0, t: '#eadbb9', a: '#d8c69e', al: 'LOGGIA', shut: 1, mA: 0x492, pat: 0, bal: null, k: 0, gk: 0, stair: 0 }],
    ],
    // בתי חב״ד: רוטשילד 88 פינת דוד פרנקפורטר — בניין שיכון בן שלוש קומות; יהודה הלוי 41 — בית קטן בטיח בהיר
    pt: [[-674, -92, { fam: 'slab', lv: 3, gb: 0, t: '#c9aa83', a: '#e6dfd0', al: 'LOGGIA', shut: 1, mA: 0x5b6, pat: 0, bal: null, k: 0, gk: 0, stair: 0 }]],
    rh: [[-318, -322, { fam: 'house', lv: 2, gb: 0, t: '#f2e6c9', k: 0, gk: 0, bal: null }]],
  };
  function looks(id, B, pip, canGable) {
    for (const [x, z, q] of LOOKS[id] || []) {
      const b = B.filter((o) => !o.land && Math.hypot(o.cx - x, o.cz - z) < 4).sort((p, o) => o.area - p.area)[0];
      if (!b) continue;
      b.look = q;
      if (q.gb !== undefined) b.gable = !!q.gb && !!canGable(b);
      if (q.lv) { b.levels = b.lv = q.lv; b.h = q.lv * 3.2; }
    }
  }
  // שלטים: [z, צד (1 מערב, ‎-1 מזרח), סוג לפי js/shops.js (12 — כללי), שם, צבע, צבע אותיות, שורה שנייה, תוספות]
  const SIGNS = [
    [-613, 1, 9, 'משק הדרך', '#2f7f78', '#ffffff', 'ירקות מהשדה'], [-595, 1, 12, 'פחחות וצבע הצומת', '#c9ced0', '#23303a'], [-578, 1, 12, 'גדרות ושערים', '#4b5a4a', '#ffffff'], [-561, 1, 3, 'קפה הפרדס', '#3d4a3c', '#f4e7c8', 'ארוחות בוקר כל היום'],
    [-528, 1, 12, 'מוסך הפינה', '#a8241c', '#ffffff', 'חשמל · מיזוג · צמיגים', { aw: true }], [-521, 1, 12, 'תריסי הוד', '#f2c81e', '#1b3a8a', 'תיקון תריסים ורשתות'], [-503, 1, 12, 'משרד', '#22262a', '#e8e2d2'], [-497, 1, 12, 'חשמל ואינסטלציה', '#2a5da8', '#ffffff', null, { e: '#d99a2c' }],
    [-423, 1, 12, 'פיס ומזל', '#1f58b0', '#ffffff', null, { e: '#f0a21c' }], [-417, 1, 11, 'כריך הבשר', '#17181a', '#e23b2c', 'על הגריל · כשר'], [-410, 1, 2, 'קיוסק הפינה', '#c8201c', '#ffffff', 'שתייה קרה', { aw: true }],
    [-395, 1, 12, 'נעלי השדרה', '#2a2522', '#f1e7d2'], [-388, 1, 4, 'ספרים ועיתונים', '#1f6fb5', '#ffffff'], [-382, 1, 12, 'בית התכשיט', '#33261f', '#e9c97c'],
    [-368, 1, 12, 'צבעים וחומרי בניין', '#1f8048', '#ffffff', null, { e: '#d2322a' }], [-360, 1, 12, 'כלי עבודה', '#d2322a', '#ffffff', null, { e: '#1f58b0' }], [-351, 1, 12, 'נעליים נוחות', '#f4f1f6', '#6d3a90'], [-343, 1, 10, 'אופטיקה הפינה', '#efece4', '#1d6b8a'], [-335, 1, 3, 'קפה בצל הפיקוס', '#4a3426', '#f6e6c6', null, { aw: true }],
    [-271, 1, 12, 'מיצים טבעיים', '#e8542a', '#fff3c8'], [-265, 1, 1, 'פלאפל אדום', '#d8401f', '#ffffff'], [-255, 1, 12, 'קוסמטיקה', '#2d73b8', '#ffffff'], [-249, 1, 7, 'מאפה הבית', '#f3efe2', '#a44a1c', null, { aw: true }], [-243, 1, 6, 'מספרת רמתיים', '#2458a0', '#ffffff'],
    [-231, 1, 9, 'ירקן השכונה', '#3a7f34', '#ffffff', 'טרי כל בוקר', { aw: true }], [-225, 1, 2, 'מכולת הדקל', '#2b62ac', '#ffffff', null, { aw: true }], [-213, 1, 12, 'מכבסה', '#b9322a', '#ffffff', 'ניקוי יבש · גיהוץ'], [-207, 1, 12, 'תיקון מכשירים', '#a8241c', '#ffe6a8'],
    [-196, 1, 12, 'רהיטי העץ', '#5a4330', '#f3e3c2'], [-188, 1, 7, 'בורקס השדרה', '#c25412', '#fff3d6'], [-168, 1, 12, 'יינות הכרם', '#7c1f2c', '#f6e4c6'], [-160, 1, 12, 'הכול לשיער', '#c2201e', '#ffffff', null, { e: '#17181a' }],
    [-141, 1, 0, 'פיצה באבן', '#17181a', '#ffffff', 'מהטאבון'], [-135, 1, 9, 'פירות וירקות הגן', '#2f7f33', '#ffe23f', null, { aw: true, aw2: '#d9b92a' }],
    [-82, 1, 2, 'מינימרקט הצומת', '#c8201c', '#ffffff', 'שתייה · חטיפים'], [-79, 1, 12, 'פיס ומזל', '#1f58b0', '#ffffff', null, { e: '#f0a21c' }], [-73, 1, 7, 'טאבון חם', '#8a4a22', '#ffe9b8'], [-63, 1, 7, 'לחם הארץ', '#1b1b1c', '#efe2c4', 'מאפייה'], [-56, 1, 1, 'פלאפל רמתיים', '#d9731a', '#fffbe8', null, { aw: true }],
    [-47, 1, 11, 'שווארמה הצומת', '#9c2f1c', '#ffe9b8'], [-40, 1, 12, 'בייסיק לבית', '#d21f26', '#ffffff'], [-29, 1, 12, 'הכול לבית', '#1f4fa0', '#ffffff', null, { e: '#d21f26' }], [-23, 1, 12, 'מתנות וצעצועים', '#d23a2a', '#ffe23f'], [-13, 1, 11, 'הגריל של רמתיים', '#17181a', '#f04a36', null, { aw: true }], [-6, 1, 3, 'קפה התקווה', '#2f5a48', '#ffffff'],
    [105, 1, 8, 'מתנות ויודאיקה', '#1b3a8a', '#ffe08a'], [113, 1, 5, 'פרחי הדרך', '#7a3a94', '#ffffff'], [121, 1, 4, 'ספרים ומחברות', '#26384c', '#f3e6c8'], [129, 1, 10, 'משקפי השדרה', '#128672', '#ffffff'],
    [-590, -1, 12, 'פארם השדרה', '#f1efe8', '#1f4fa8', 'בריאות · טיפוח · תינוקות'], [-582, -1, 12, 'פארם השדרה', '#f1efe8', '#1f4fa8', null, { e: '#c8202c' }], [-574, -1, 12, 'מרפאות הצפון', '#d9d2c0', '#33414c'],
    [-543, -1, 12, 'אופני הדרך', '#6f7a80', '#ffffff'], [-538, -1, 12, 'גלגלים ותיקונים', '#59646a', '#ffffff'], [-479, -1, 12, 'מפתחות ושלטים', '#1d1d20', '#ff7a26', 'שכפול לרכב ולבית'], [-472, -1, 12, 'גלידת השדרה', '#1f5fae', '#ffffff', null, { e: '#e23b6a' }],
    [-444, -1, 12, 'מרכז הצעירים', '#e9ebe8', '#2f7f5e'], [-423, -1, 12, 'גן ילדים', '#f6f0d8', '#c25a2c'], [-292, -1, 12, 'טיפוח ויופי', '#26262a', '#e8d9c0', null, { aw: true, aw2: '#9aa0a4' }], [-285, -1, 12, 'ביטוח ופיננסים', '#e6d9b4', '#2b2520'], [-279, -1, 12, 'יועצי הדרך', '#d8ccb0', '#3a332b'],
    [-268, -1, 3, 'מסעדת הגן', '#7a2a22', '#ffe9c8', null, { aw: true }], [-208, -1, 12, 'קופת הבריאות', '#eef2f4', '#1f6fb5'], [-200, -1, 2, 'מרכול הכיכר', '#1f8a4c', '#ffffff', null, { aw: true, aw2: '#2f8a56' }], [-193, -1, 7, 'קונדיטוריה', '#c9385a', '#fff1e0'], [-185, -1, 12, 'חיות וחברים', '#3f8f4a', '#ffffff'],
    [-166, -1, 12, 'צמיגי הצומת', '#22262a', '#f2c81e'], [-159, -1, 12, 'שטיפת רכב', '#2a7fb8', '#ffffff'], [-140, -1, 11, 'המבורגר הדרך', '#2b2320', '#e8442c', null, { aw: true, aw2: '#e0a82c' }], [-124, -1, 10, 'אופטיקה 63', '#f1efe8', '#1d6b8a'], [-88, -1, 12, 'נדל״ן רמתיים', '#1f3f78', '#ffffff'],
    [-78, -1, 3, 'קפה הטיילת', '#a8241c', '#ffffff', null, { aw: true }], [-68, -1, 11, 'מסעדת הכיכר', '#a8201c', '#ffffff', null, { aw: true }], [-58, -1, 2, 'פינת המשקה', '#8f1f1c', '#ffffff'], [-47, -1, 9, 'ירקות הכיכר', '#24302c', '#ffffff', 'הטרי של היום', { aw: true, aw2: '#2f4a44' }], [-37, -1, 12, 'קלייה ופיצוחים', '#b5202a', '#ffffff', 'גרעינים · פירות יבשים', { aw: true }],
    [-6, -1, 12, 'בנק השדרה', '#c9cccd', '#1f4fa8', 'סניף הוד השרון', { e: '#d2262c' }], [50, -1, 12, 'חיות מחמד', '#f0eee0', '#2f8a4a', 'מזון · מספרה · משלוחים', { aw: true, aw2: '#2a6aa8' }], [75, -1, 2, 'מרקט הדרך', '#5cb52e', '#ffffff'], [86, -1, 2, 'מרקט השכונה', '#4aa82a', '#ffffff', null, { aw: false }], [98, -1, 6, 'מספרת הדרך', '#1f6ea8', '#ffffff'],
    [113, -1, 0, 'פיצה רמתיים', '#b3271e', '#fff6e0'], [124, -1, 12, 'חדר כושר', '#1f2326', '#e8e23a'], [134, -1, 8, 'אור הדרך', '#1b3a8a', '#ffe08a'],
    [196, 1, 12, 'מחסן החשמל', '#1d1f22', '#f2e23a', 'מקררים · כביסה · מזגנים'], [203, 1, 12, 'מיטות וכריות', '#1b2c4a', '#ffffff', 'ישנים טוב'], [210, 1, 12, 'נורות וכבלים', '#23262b', '#ffd23f'],
    [237, 1, 12, 'בנק הדרך', '#3a3a3c', '#ff9a3c', 'סניף רמתיים'], [250, 1, 12, 'משרד רמתיים', '#e9e4d8', '#33414c'],
    [425, -1, 12, 'פארם הדקלים', '#f1efe8', '#c8202c', 'בריאות · טיפוח'], [433, -1, 2, 'מינימרקט הדקלים', '#b3271e', '#ffffff'], [440, -1, 3, 'קפה הפיקוס', '#3d4a3c', '#f4e7c8'], [448, -1, 6, 'מספרת הדקלים', '#24302c', '#ffffff'], [464, -1, 7, 'מאפיית הדקלים', '#8a4a22', '#ffe9b8'], [471, -1, 11, 'גריל הדקלים', '#17181a', '#f2c12e'], [479, -1, 5, 'פרחי הדקלים', '#7a3a94', '#ffffff'],
  ].map(([z, e2, k, n, c, f, s, q]) => Object.assign({ z, e2, k, n, c, f, s, x: e2 > 0 ? 400 : 440 }, q));
  const at = {};
  function mark(B, id, pip) {
    for (const k in at) delete at[k];
    const find = (x, z) => {
      let best = null, bd = 400;
      for (const b of B) {
        if (x < b.minx - 3 || x > b.maxx + 3 || z < b.minz - 3 || z > b.maxz + 3) continue;
        // שני בניינים יכולים לחפוף: לוקחים את זה שהנקודה בתוכו ומרכזו הקרוב ביותר
        const d = Math.hypot(b.cx - x, b.cz - z) + (pip(x, z, b.p) ? 0 : 30);
        if (d < bd) { bd = d; best = b; }
      }
      return best;
    };
    for (const [x, z, k] of REPLACE[id] || []) {
      const b = find(x, z);
      if (b) { b.land = k; b.round = /pool|dome|tank/.test(k); at[k] = b; }
    }
    if (CIVIC[id]) {
      const b = (at.civic = find(CIVIC[id][0], CIVIC[id][1]));
      // בניין ציבורי: סגנון משרדים (בהוד השרון — בית הספר הישן), ובלי חצר של בית פרטי
      if (b) { if (b.kind === 'yes') b.kind = id === 'hod' ? 'school' : 'public'; b.yard = null; }
    }
  }

  // ================= עזרי גאומטריה =================
  const DB = () => ({ p: fa(4096), n: fa(4096), c: fa(4096) });
  // גאומטריה כלשהי אל חומר הקיר, עם מרקם אבן/טיח לפי מיקום בעולם. o.cyl: רדיוס — פריסת המרקם סביב ציר המסגרת
  function solid(w, geo, f, x, y, z, c, kind, o) {
    o = o || {};
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, ix = geo.index && geo.index.array, cnt = ix ? ix.length : P.length / 3, s0 = w.p.n / 3, Bq = [bitsOf(kind, 0, 0), o.seed || 7, 0, 0];
    need(w.p, cnt * 3); need(w.n, cnt * 3); need(w.c, cnt * 3); need(w.f, cnt * 2); need(w.A, cnt * 4); need(w.B, cnt * 4); need(w.i, cnt);
    const X = [0, 0, 0, 0, 0, 0, 0, 0, 0], wp = w.p.a, wn = w.n.a, wc = w.c.a, wf = w.f.a, wA = w.A.a, wB = w.B.a, wi = w.i.a, B0 = Bq[0], B1 = Bq[1], ux = f.ux, uz = f.uz, nx = f.nx, nz = f.nz;
    let ip = w.p.n, iF = w.f.n, iA = w.A.n, ii = w.i.n;
    for (let i = 0; i < cnt; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = (ix ? ix[i + k] : i + k) * 3, lx = P[v] + x, lz = P[v + 2] + z, j = ip + k * 3;
        X[k * 3] = wp[j] = f.x + ux * lx + nx * lz; X[k * 3 + 1] = wp[j + 1] = P[v + 1] + y; X[k * 3 + 2] = wp[j + 2] = f.z + uz * lx + nz * lz;
        wn[j] = ux * N[v] + nx * N[v + 2]; wn[j + 1] = N[v + 1]; wn[j + 2] = uz * N[v] + nz * N[v + 2];
      }
      const ax = X[3] - X[0], ay = X[4] - X[1], az = X[5] - X[2], bx1 = X[6] - X[0], by = X[7] - X[1], bz = X[8] - X[2], qx = ay * bz - az * by, qy = az * bx1 - ax * bz, qz = ax * by - ay * bx1;
      const flat = Math.abs(qy) > 0.75 * Math.sqrt(qx * qx + qy * qy + qz * qz), h = Math.sqrt(qx * qx + qz * qz) || 1, tx = qz / h, tz = -qx / h;
      let a0 = 0;
      for (let k = 0; k < 3; k++) {
        const px = X[k * 3], py = X[k * 3 + 1], pz = X[k * 3 + 2];
        let u;
        if (o.cyl) {
          let a = Math.atan2(px - f.x, pz - f.z);
          if (!k) a0 = a;
          while (a - a0 > Math.PI) a -= TAU;
          while (a - a0 < -Math.PI) a += TAU;
          u = (a * o.cyl) / 4;
        } else u = flat ? px / 4 : (px * tx + pz * tz) / 4;
        // הצללה עדינה בתחתית הקירות, כמו בשאר העיר
        const sh = o.noAO || flat || y > 3 ? 1 : 0.72 + 0.28 * Math.min(1, Math.max(0, py) / 3.2);
        wc[ip] = c[0] * sh; wc[ip + 1] = c[1] * sh; wc[ip + 2] = c[2] * sh;
        wf[iF++] = u; wf[iF++] = flat && !o.cyl ? pz / FL + 400 : py / FL;
        wA[iA] = 4; wA[iA + 1] = BLK; wA[iA + 2] = 0; wA[iA + 3] = 0;
        wB[iA] = B0; wB[iA + 1] = B1; wB[iA + 2] = 0; wB[iA + 3] = 0;
        iA += 4; ip += 3; wi[ii++] = s0 + i + k;
      }
    }
    w.p.n = w.n.n = w.c.n = ip; w.f.n = iF; w.A.n = w.B.n = iA; w.i.n = ii;
  }
  // אותו דבר לחומר הפרטים (צבע חלק)
  function plain(d, geo, f, x, y, z, c) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, ix = geo.index && geo.index.array, cnt = ix ? ix.length : P.length / 3;
    need(d.p, cnt * 3); need(d.n, cnt * 3); need(d.c, cnt * 3);
    const dp = d.p.a, dn = d.n.a, dc = d.c.a;
    let j = d.p.n;
    for (let i = 0; i < cnt; i++, j += 3) {
      const v = (ix ? ix[i] : i) * 3, lx = P[v] + x, lz = P[v + 2] + z;
      dp[j] = f.x + f.ux * lx + f.nx * lz; dp[j + 1] = P[v + 1] + y; dp[j + 2] = f.z + f.uz * lx + f.nz * lz;
      dn[j] = f.ux * N[v] + f.nx * N[v + 2]; dn[j + 1] = N[v + 1]; dn[j + 2] = f.uz * N[v] + f.nz * N[v + 2];
      dc[j] = c[0]; dc[j + 1] = c[1]; dc[j + 2] = c[2];
    }
    d.p.n = d.n.n = d.c.n = j;
  }
  // מוט בין שתי נקודות בעולם
  function rod(d, a, b, r, c, seg) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L, (b[2] - a[2]) / L], n = seg || 6;
    const s = Math.abs(u[1]) > 0.95 ? [1, 0, 0] : [u[2] / Math.hypot(u[0], u[2]), 0, -u[0] / Math.hypot(u[0], u[2])], t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
    need(d.p, n * 18); need(d.n, n * 18); need(d.c, n * 18);
    const K = [];
    for (let i = 0; i <= n; i++) { const q = (i / n) * TAU, x = Math.cos(q), y = Math.sin(q); K.push([s[0] * x + t[0] * y, s[1] * x + t[1] * y, s[2] * x + t[2] * y]); }
    for (let i = 0; i < n; i++) {
      const p = K[i], q = K[i + 1];
      for (const [e, m] of [[a, p], [b, q], [a, q], [a, p], [b, p], [b, q]]) {
        const j = d.p.n;
        d.p.a[j] = e[0] + m[0] * r; d.p.a[j + 1] = e[1] + m[1] * r; d.p.a[j + 2] = e[2] + m[2] * r;
        d.n.a[j] = m[0]; d.n.a[j + 1] = m[1]; d.n.a[j + 2] = m[2];
        d.c.a[j] = c[0]; d.c.a[j + 1] = c[1]; d.c.a[j + 2] = c[2];
        d.p.n = d.n.n = d.c.n = j + 3;
      }
    }
  }
  const lathe = (pts, seg) => new T.LatheGeometry(pts.map((p) => V2(p[0], p[1])), seg || 24);
  // קיר תאים (חלונות מהאטלס) במסגרת מקומית: x0..x1 לאורך, y0..y1 לגובה
  function cells(w, f, x0, x1, z, y0, y1, o) {
    const P = (x, y) => [f.x + f.ux * x + f.nx * z, y, f.z + f.uz * x + f.nz * z], n = o.n || Math.max(1, Math.round((x1 - x0) / (o.cw || 3.6))), fh = o.fh || FL, c = o.c, v0 = (y0 - (o.b || 0)) / fh, v1 = (y1 - (o.b || 0)) / fh;
    wq(w, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], [f.nx, 0, f.nz], y0 < 0.1 ? mul(c, 0.72) : c, c, [[0, v0], [n, v0], [n, v1], [0, v1]], [(x1 - x0) / n, o.r === undefined ? BLK : o.r, o.m || 0, (o.top === undefined ? 40 : o.top) + (o.lit || 0.5)], [bitsOf(o.k || 0, o.pat || 0, o.flg || 0), o.seed || 11, o.acc || 0, 0]);
  }
  // חלון או דלת בודדים: רק הפתח עצמו מתוך תא באטלס
  const CROP = { [R.RES]: [1, 0.8, 3, 2.4], [R.TALL]: [1.15, 0.5, 2.85, 2.95], [R.SMALL]: [1.45, 0.8, 2.55, 1.75], [R.LOBBY]: [0.08, 0.3, 3.92, 3.2], [R.ARCH]: [1.25, 0.55, 2.75, 2.75] };
  function pane(w, f, x, y, z, wd, h, row, seed, lit) {
    const q = CROP[row], u0 = q[0] / 4 + 0.003, u1 = q[2] / 4 - 0.003, v0 = 1 - q[3] / FL + 0.003, v1 = 1 - q[1] / FL - 0.003, P = (a, b) => [f.x + f.ux * a + f.nx * z, b, f.z + f.uz * a + f.nz * z];
    wq(w, [P(x - wd / 2, y), P(x + wd / 2, y), P(x + wd / 2, y + h), P(x - wd / 2, y + h)], [f.nx, 0, f.nz], WHITE, WHITE, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [wd / (u1 - u0), row * 273, 0, 9 + (lit || 0.99)], [0, seed || 3, 0, 0]);
  }
  // גג שטוח לפי משולשים מוכנים
  function cap(w, p, tris, y, c, kind) {
    const g = new T.BufferGeometry(), pos = [], nor = [];
    for (const i of tris) { pos.push(p[i * 2], 0, p[i * 2 + 1]); nor.push(0, 1, 0); }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    solid(w, g, FR(0, 0, 0, 1), 0, y, 0, c, kind);
  }
  // קיר אמיתי בעובי: קו עליון חופשי ופתחי קשת שעוברים דרכו. top = [[s, h]...] משמאל לימין
  // הקו העליון לא חותך פתח: מעל כל קשת נשארת לפחות שורת אבן אחת
  const over = (top, ops) => { for (let i = 0; i < top.length - 1; i++) for (const o of ops) if (top[i + 1][0] > o.x - o.w / 2 - 0.25 && top[i][0] < o.x + o.w / 2 + 0.25) for (const q of [top[i], top[i + 1]]) q[1] = Math.max(q[1], o.y + o.h + 0.38); return top; };
  function archWall(w, f, x0, top, ops, thick, z, c, kind, seed) {
    over(top, ops);
    const S = new T.Shape(), L = top[top.length - 1][0];
    S.moveTo(top[0][0], 0); S.lineTo(L, 0);
    for (let i = top.length - 1; i >= 0; i--) S.lineTo(top[i][0], top[i][1]);
    for (const o of ops) {
      const h = new T.Path(), r = o.w / 2, y0 = Math.max(0.02, o.y), ys = o.y + o.h - (o.flat ? 0 : r), N = o.w > 2 ? 12 : 8;
      h.moveTo(o.x - r, y0); h.lineTo(o.x - r, ys);
      if (!o.flat) for (let k = 1; k < N; k++) { const a = Math.PI - (k / N) * Math.PI; h.lineTo(o.x + Math.cos(a) * r, ys + Math.sin(a) * r); }
      h.lineTo(o.x + r, ys); h.lineTo(o.x + r, y0);
      S.holes.push(h);
    }
    solid(w, new T.ExtrudeGeometry(S, { depth: thick, bevelEnabled: false, curveSegments: 1 }), f, x0, 0, z - thick, c, kind, { seed });
  }
  // מגן דוד שטוח במסגרת מקומית
  function star(d, f, x, y, z, s, c) {
    for (const g of [0, Math.PI]) for (let k = 0; k < 3; k++) {
      const a0 = Math.PI / 2 + g + (k * TAU) / 3, a1 = a0 + TAU / 3, P = (a, q) => [x + Math.cos(a) * s * q, y + Math.sin(a) * s * q, z];
      qd(d, f, [P(a0, 0.8), P(a0, 1), P(a1, 1), P(a1, 0.8)], c, true);
    }
  }
  function flagpole(d, x, z, H, ph) {
    const f = FR(x, z, Math.sin(ph), Math.cos(ph)), B = rgb('#2f5fb5'), y = H - 0.85, wv = (u) => 0.13 * Math.sin(u * 3.4 + ph * 5);
    plain(d, new T.CylinderGeometry(0.045, 0.07, H, 8), f, 0, H / 2, 0, STEEL);
    plain(d, new T.SphereGeometry(0.09, 8, 6), f, 0, H + 0.06, 0, rgb('#d9b85a'));
    bx(d, f, 0, 0.12, 0, 0.6, 0.24, 0.6, STONE, 47);
    for (let i = 0; i < 6; i++) {
      const a = 0.06 + i * 0.32, b = a + 0.32, za = wv(a), zb = wv(b), D = (u) => -0.05 * u * u;
      qd(d, f, [[a, y - 0.6 + D(a), za], [b, y - 0.6 + D(b), zb], [b, y + 0.6 + D(b), zb], [a, y + 0.6 + D(a), za]], WHITE, true);
      for (const s of [-0.4, 0.4]) for (const q of [-0.015, 0.015]) qd(d, f, [[a, y + s - 0.09 + D(a), za + q], [b, y + s - 0.09 + D(b), zb + q], [b, y + s + 0.09 + D(b), zb + q], [a, y + s + 0.09 + D(a), za + q]], B, true);
    }
    for (const q of [-0.13, 0.13]) star(d, f, 1.0, y - 0.05, q, 0.2, B);
  }

  // ================= מים =================
  const W1 = rgb('#3d8aa3'), W2 = rgb('#8cc4d2'), JET = rgb('#e6f6fb');
  // קשת מים: צינור דק ושקוף לאורך המסלול, וטיפות שנעות עליו (drops)
  function jet(o, x, y, z, vx, vy, vz, drops, r) {
    const g = 9.8, y1 = o.level, t1 = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, y - y1))) / g, n = 7, P = (t) => [x + vx * t, y + vy * t - (g / 2) * t * t, z + vz * t];
    for (let i = 0; i < n; i++) rod(o.wat, P((t1 * i) / n), P((t1 * (i + 1)) / n), (r || 0.035) * (1 + 0.5 * (i / n)), JET, 5);
    o.jets.push([x, y, z, vx, vy, vz, t1, drops]);
  }

  // ================= המקומות =================
  // כל מקום: [מפתח, x, z, רדיוס, בנייה(o)]. o: w קירות, d פרטים, wat מים, bulbs, glow, sign
  const SITES = { hod: [], pt: [], rh: [] };
  const site = (id, key, x, z, r, fn, clear) => SITES[id].push({ key, x, z, r, fn, clear });
  const tint = { warm: [1, 0.8, 0.5], cool: [0.55, 0.85, 1], white: [0.95, 0.95, 1] };

  // הוד השרון: המזרקה במרכז הכיכר ברחוב הבנים (נקודת fountain במפה). המראה — מזרקה עגולה כללית
  site('hod', 'fountain', 153.9, -82.5, 8, (o) => {
    const f = FR(o.x, o.z, 0, 1), c = rgb('#e2d6bd');
    solid(o.w, lathe([[3.3, 0], [3.3, 0.52], [3.42, 0.55], [3.42, 0.68], [2.86, 0.68], [2.86, 0.3], [0, 0.3]], 32), f, 0, 0, 0, c, ASHLAR, { cyl: 3.3, seed: 5, noAO: 1 });
    solid(o.w, lathe([[0.62, 0.2], [0.5, 0.7], [0.3, 0.95], [0.26, 1.35], [0.5, 1.5], [1.34, 1.82], [1.38, 1.94], [1.24, 1.94], [0.4, 1.76], [0, 1.76]], 24), f, 0, 0, 0, c, PLASTER, { cyl: 1, seed: 6, noAO: 1 });
    solid(o.w, lathe([[0.17, 1.7], [0.13, 2.3], [0.2, 2.42], [0.56, 2.58], [0.58, 2.66], [0.1, 2.62], [0, 2.62]], 18), f, 0, 0, 0, c, PLASTER, { cyl: 1, seed: 6, noAO: 1 });
    plain(o.wat, new T.CircleGeometry(2.88, 32).rotateX(-Math.PI / 2), f, 0, 0.5, 0, W1);
    plain(o.wat, new T.RingGeometry(1.5, 1.95, 28).rotateX(-Math.PI / 2), f, 0, 0.512, 0, W2);
    plain(o.wat, new T.CircleGeometry(1.26, 24).rotateX(-Math.PI / 2), f, 0, 1.9, 0, W2);
    // וילון המים מהקערה העליונה
    plain(o.wat, lathe([[1.62, 0.5], [1.56, 1.1], [1.46, 1.6], [1.37, 1.95]], 28), f, 0, 0, 0, JET);
    o.level = 0.5;
    jet(o, o.x, 2.62, o.z, 0, 5.4, 0, 10, 0.05);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; jet(o, o.x + Math.sin(a) * 2.7, 0.52, o.z + Math.cos(a) * 2.7, -Math.sin(a) * 1.55, 4.3, -Math.cos(a) * 1.55, 5); }
    // ערוגת פרחים סביב, ואבן שפה
    const F = [rgb('#e8567c'), rgb('#f6c445'), rgb('#f4f1ea'), rgb('#b45cc0')], g1 = new T.IcosahedronGeometry(0.25, 1).scale(1, 0.8, 1), g2 = new T.IcosahedronGeometry(0.075, 0);
    plain(o.d, lathe([[4.72, 0], [4.72, 0.2], [4.52, 0.2], [4.52, 0.12], [3.32, 0.14]], 32), f, 0, 0, 0, rgb('#b9ab92'));
    plain(o.d, new T.RingGeometry(3.32, 4.5, 32).rotateX(-Math.PI / 2), f, 0, 0.15, 0, rgb('#5a432e'));
    for (let k = 0; k < 46; k++) {
      const a = (k / 46) * TAU, r = 3.72 + 0.42 * (k % 2);
      plain(o.d, g1, f, Math.sin(a) * r, 0.24, Math.cos(a) * r, rgb(k % 3 ? '#4f8a3b' : '#3f7a33'));
      for (let j = 0; j < 5; j++) plain(o.d, g2, f, Math.sin(a) * r + Math.sin(j * 1.257 + k) * 0.15 * (j ? 1 : 0), 0.44 - (j ? 0.035 : 0), Math.cos(a) * r + Math.cos(j * 1.257 + k) * 0.15 * (j ? 1 : 0), F[(k >> 2) % 4]);
    }
    o.solid(3.45); o.pave(f, 0, 4.4, -4.4, 4.4);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; o.bulbs.push([o.x + Math.sin(a) * 2.6, 0.46, o.z + Math.cos(a) * 2.6, 0.35]); }
    o.glow.push([o.x, 0.56, o.z, 0.62, tint.cool], [o.x, 0.2, o.z, 1.15, tint.cool]);
  }, 5.2);

  // בריכת מים עגולה מבטון. win: הוסבה למבנה ציבורי עם חלונות ודלת
  function drum(o, b, H, win, col) {
    const n = b.p.length / 2;
    let x = 0, z = 0, r = 0;
    for (let i = 0; i < n; i++) { x += b.p[i * 2] / n; z += b.p[i * 2 + 1] / n; }
    for (let i = 0; i < n; i++) r += Math.hypot(b.p[i * 2] - x, b.p[i * 2 + 1] - z) / n;
    const rd = o.C.nearestRoad(x, z, 120, (q) => q.cls !== 'path') || { x: x + 1, z }, a0 = Math.atan2(rd.x - x, rd.z - z), f = FR(x, z, Math.sin(a0), Math.cos(a0)), c = rgb(col), N = Math.max(18, Math.round((r * TAU) / 2.4));
    for (let k = 0; k < N; k++) {
      const a = a0 + (k / N) * TAU, h = Math.PI / N, q = FR(x + Math.sin(a) * r * Math.cos(h), z + Math.cos(a) * r * Math.cos(h), Math.sin(a), Math.cos(a)), hw = r * Math.sin(h);
      cells(o.w, q, -hw, hw, 0, 0, H, { n: 1, c, k: win ? PLASTER : CONC, seed: 31 });
      if (win && k && k % 2 === 0) { bx(o.d, q, 0, H * 0.54, 0.02, 1.02, H * 0.56, 0.08, mul(c, 0.86), 15); pane(o.w, q, 0, H * 0.29, 0.07, 0.84, H * 0.5, R.TALL, 40 + k, 0.8); }
      // צלעות חיזוק על המעטפת
      const e = FR(x + Math.sin(a + h) * r, z + Math.cos(a + h) * r, Math.sin(a + h), Math.cos(a + h));
      bx(o.d, e, 0, H / 2, 0.02, 0.3, H, 0.26, mul(c, 0.93), 15);
    }
    solid(o.w, lathe([[r + 0.02, H - 0.42], [r + 0.34, H - 0.36], [r + 0.34, H + 0.08], [r * 0.5, H + 0.42], [0, H + 0.6]], N), f, 0, 0, 0, mul(c, 0.72), PLASTER, { cyl: r, seed: 8, noAO: 1 });
    solid(o.w, lathe([[r + 0.24, 0], [r + 0.24, 0.42], [r, 0.5]], N), f, 0, 0, 0, mul(c, 0.72), CONC, { cyl: r, seed: 8, noAO: 1 });
    return { x, z, r, f, c };
  }
  function portal(o, f, r, w, h, text) {
    const c = rgb('#c9b48f');
    bx(o.d, f, 0, h / 2, r + 0.15, w + 0.9, h, 0.9, c, 47);
    pane(o.w, f, 0, 0.12, r + 0.62, w, h - 0.55, R.LOBBY, 5, 0.99);
    bx(o.d, f, 0, h + 0.06, r + 0.85, w + 1.7, 0.16, 2.3, WHITE, 63);
    bx(o.d, f, 0, 0.07, r + 1.1, w + 1.6, 0.14, 1.6, rgb('#cfc6b4'), 15);
    o.pave(f, 0, w / 2 + 1, r, r + 2.2);
    if (text) { bx(o.d, f, 0, h + 0.62, r + 0.5, w + 1.5, 0.86, 0.1, rgb('#1b3a8a'), 47); o.sign(text, w + 1.4, 0.74, f, 0, h + 0.62, r + 0.57, { lit: true }); }
    o.glow.push([f.x + f.nx * (r + 2.2), 0.09, f.z + f.nz * (r + 2.2), 0.42, tint.warm]);
  }
  // בריכות המים של גבעת הכיבוש: שני מבנים עגולים ששופצו והוסבו למבני ציבור (עלון המסלולים של העירייה)
  site('hod', 'pools', 580, -346, 26, (o) => {
    if (at.poolA) {
      const q = drum(o, at.poolA, 5.4, true, '#efe6d3'), f = q.f;
      portal(o, f, q.r, 3.2, 3.1, 'בריכת המים · גבעת הכיבוש');
      // פנס זכוכית עליון
      for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU, e = FR(q.x + Math.sin(a) * 3.1, q.z + Math.cos(a) * 3.1, Math.sin(a), Math.cos(a)); pane(o.w, e, 0, 5.75, 0, 1.42, 1.0, R.RES, 60, 0.99); }
      solid(o.w, lathe([[3.1, 6.7], [3.5, 6.76], [3.5, 6.94], [0, 7.7]], 14), f, 0, 0, 0, mul(q.c, 0.8), PLASTER, { cyl: 3, noAO: 1 });
    }
    if (at.poolB) { const q = drum(o, at.poolB, 4.4, true, '#f3efe4'); portal(o, q.f, q.r, 2.2, 2.8); }
  });
  // בתי הכיפה ברחוב בת חן: כיפות טיח שיושבות על הקרקע, עם פתחים מרובעים (עלון המסלולים של העירייה)
  site('hod', 'domes', -228, -281, 14, (o) => {
    for (const k of ['domeA', 'domeB']) {
      const b = at[k];
      if (!b) continue;
      const x = b.cx, z = b.cz, r = Math.sqrt(b.area / Math.PI) + 0.1, hh = r * 0.98, c = rgb(k === 'domeA' ? '#f5f1e6' : '#efe3cc'), a0 = Math.atan2(-203 - x, -292 - z), P = [];
      for (let i = 0; i <= 12; i++) { const t = (i / 12) * Math.PI * 0.5; P.push([Math.cos(t) * r, Math.sin(t) * hh]); }
      solid(o.w, lathe(P, 36), FR(x, z, Math.sin(a0), Math.cos(a0)), 0, 0, 0, c, PLASTER, { cyl: r, seed: b.idx % 50 });
      // מסגרת מרובעת בולטת מהכיפה; הראשונה דלת
      for (let i = 0; i < 5; i++) {
        const a = a0 + (i / 5) * TAU, f = FR(x, z, Math.sin(a), Math.cos(a)), door = !i, w = door ? 1.5 : 1.35, y0 = door ? 0 : 0.95, h = door ? 2.35 : 1.35, zz = r * 0.975;
        bx(o.d, f, 0, y0 + h / 2 + 0.05, zz - 0.75, w + 0.42, h + 0.3, 1.7, mul(c, 0.97), door ? 15 : 31);
        if (door) {
          bx(o.d, f, 0, 1.15, zz + 0.12, 1.16, 2.26, 0.06, rgb(k === 'domeA' ? '#2f6f8f' : '#7a4a2c'), 15);
          bx(o.d, f, 0, 1.72, zz + 0.16, 0.5, 0.5, 0.02, rgb('#9dc2d2'), 1); bx(o.d, f, 0.42, 1.08, zz + 0.18, 0.05, 0.22, 0.05, STEEL, 47);
          bx(o.d, f, 0, 0.05, zz + 0.9, 1.7, 0.1, 1.5, rgb('#c8bda8'), 15); o.pave(f, 0, 0.9, zz, zz + 1.7);
          o.bulbs.push([f.x + f.nx * (zz + 0.2), 2.52, f.z + f.nz * (zz + 0.2), 0.5]);
          o.glow.push([f.x + f.nx * (zz + 1.4), 0.09, f.z + f.nz * (zz + 1.4), 0.34, tint.warm]);
        } else pane(o.w, f, 0, y0 + 0.06, zz + 0.115, w, h, R.RES, b.idx + i, 0.75);
      }
      // פתח אוורור בקודקוד
      solid(o.w, lathe([[0.5, hh - 0.12], [0.5, hh + 0.3], [0.66, hh + 0.34], [0, hh + 0.62]], 14), FR(x, z, 0, 1), 0, 0, 0, mul(c, 0.94), PLASTER, { cyl: 1, noAO: 1 });
    }
  });
  // בריכת המים שעל הגבעה, ליד בית הספר הדמוקרטי (במפה: מכל מים עגול)
  site('hod', 'tank', -509, 15, 12, (o) => {
    if (!at.tank) return;
    const q = drum(o, at.tank, 5.2, false, '#cfc9bb'), { x, z, r, f } = q, P = (a, rr, y) => [x + Math.sin(a) * rr, y, z + Math.cos(a) * rr];
    for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU, b = ((k + 1) / 20) * TAU; rod(o.d, P(a, r + 0.12, 5.2), P(a, r + 0.12, 6.3), 0.03, STEEL, 4); for (const y of [5.8, 6.3]) rod(o.d, P(a, r + 0.12, y), P(b, r + 0.12, y), 0.025, STEEL, 4); }
    const L = (lx, y, lz) => [f.x + f.ux * lx + f.nx * lz, y, f.z + f.uz * lx + f.nz * lz];
    for (const s of [2.2, 2.7]) rod(o.d, L(s, 0.2, r + 0.35), L(s, 6.4, r + 0.35), 0.035, STEEL, 5);
    for (let y = 0.5; y < 6; y += 0.36) rod(o.d, L(2.2, y, r + 0.35), L(2.7, y, r + 0.35), 0.022, STEEL, 4);
    // צינורות ומגופים
    const BP = rgb('#2f6fa8');
    rod(o.d, L(-2.4, 0.55, r - 0.1), L(-2.4, 0.55, r + 1.3), 0.17, BP, 10); rod(o.d, L(-2.4, 0.55, r + 1.2), L(-2.4, 0, r + 1.2), 0.17, BP, 10); rod(o.d, L(-2.4, 4.6, r + 0.3), L(-2.4, 0.5, r + 0.3), 0.11, BP, 8);
    plain(o.d, new T.TorusGeometry(0.24, 0.035, 6, 14), f, -2.4, 1.0, r + 0.8, rgb('#c0392b')); rod(o.d, L(-2.4, 0.6, r + 0.8), L(-2.4, 1.0, r + 0.8), 0.04, DARK, 6);
    bx(o.d, f, 0, 2.5, r + 0.1, 3.5, 0.9, 0.08, rgb('#1b3a8a'), 47);
    o.sign('בריכת המים', 3.4, 0.8, f, 0, 2.5, r + 0.15, {});
  });

  // כניסה ייצוגית לעירייה: גגון על עמודים, שלט, ודגלים. הבניין עצמו נשאר (קו המתאר ומספר הקומות מהמפה)
  function civic(o, text, half, door) {
    const b = at.civic, S = b && BL.style(b);
    if (!b || !(door || S.door)) return;
    const f = door ? FR(...door) : FR(S.door.x, S.door.z, S.front.nx, S.front.nz), P = (x, z) => [f.x + f.ux * x + f.nx * z, f.z + f.uz * x + f.nz * z], rd = o.C.nearestRoad(f.x, f.z, 60), lim = rd ? rd.d - rd.seg.w / 2 - 3.1 : 6, D = Math.min(3.4, Math.max(1.5, lim)), w = half || 3.4, c = rgb('#eee9dd'), y = 3.42;
    bx(o.d, f, 0, y, D / 2 + 0.02, w * 2, 0.26, D, c, 63);
    bx(o.d, f, 0, y + 0.2, D - 0.06, w * 2, 0.16, 0.14, rgb('#1b3a8a'), 47);
    for (const x of [-w + 0.35, w - 0.35]) { const [X, Z] = P(x, D - 0.4); if (!o.C.free(X, Z, 0.3)) continue; plain(o.d, new T.CylinderGeometry(0.17, 0.17, y, 12), f, x, y / 2, D - 0.4, c); o.circle(X, Z, 0.2); }
    bx(o.d, f, 0, 0.05, D / 2 + 0.1, w * 2 + 0.4, 0.1, D + 0.2, rgb('#c9c0ae'), 15);
    bx(o.d, f, 0, y + 0.86, D - 0.16, w * 2 - 0.6, 1.06, 0.12, rgb('#1b3a8a'), 47);
    o.sign(text, w * 2 - 0.7, 0.96, f, 0, y + 0.86, D - 0.08, { lit: true });
    for (const x of [-1.6, 0, 1.6]) o.bulbs.push([...P(x, D * 0.55), y - 0.16].map((v, i, a) => (i === 0 ? a[0] : i === 1 ? a[2] : a[1])).concat(0.5));
    o.glow.push([...((q) => [q[0], 0.11, q[1]])(P(0, D * 0.6)), 0.55, tint.warm]);
    o.pave(f, 0, w + 0.5, 0, D + 0.4);
    let k = 0;
    for (const x of [w + 1.6, w + 3.4, w + 5.2, -w - 1.6, -w - 3.4, -w - 5.2]) {
      const [X, Z] = P(x, Math.min(2.2, D));
      if (k >= 3 || !o.C.free(X, Z, 0.7) || lim < 1.2) continue;
      flagpole(o.d, X, Z, 7.6, Math.atan2(f.nx, f.nz) + 0.5);
      o.circle(X, Z, 0.25);
      k++;
    }
  }
  site('hod', 'city', 521, -316, 26, (o) => civic(o, 'עיריית הוד השרון'));
  site('pt', 'city', -58, -245, 62, (o) => civic(o, 'עיריית פתח תקווה', 4.6, [-62.4, -231.26, 0.268, 0.9634]));
  site('rh', 'city', -193, 135, 16, (o) => civic(o, 'עיריית ראש העין', 3));

  // ================= פתח תקווה: גשר המיתרים =================
  // גשר הולכי רגל תלוי מעל ז׳בוטינסקי, בצורת Y (קווי הגשר מהמפה): מפתח ראשי של כ־50 מ׳, שתי זרועות של כ־40,
  // עמוד פלדה נטוי בגובה 29 מ׳, 13 כבלים ראשיים וארבעה נגדיים — לפי דף הפרויקט של המתכנן. הפרטים מפושטים
  const HUB = [-2121, -733], SOUTH = [-2127, -680.6], ARMS = [[HUB, [-2126, -742], [-2131, -750], [-2147, -767]], [HUB, [-2115.2, -739.8], [-2109, -745], [-2090, -758]]], PY = [-2119, -744.3], DY = 6.7;
  function deck(o, pts, w) {
    const d = o.d, off = [], c = WHITE, fl = rgb('#a6c8c0'), n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      off.push([-(b[1] - a[1]) / L, (b[0] - a[0]) / L]);
    }
    const E = (i, s, y) => [pts[i][0] + off[i][0] * s, y, pts[i][1] + off[i][1] * s], W0 = FR(0, 0, 0, 1);
    for (let i = 0; i < n - 1; i++) {
      const h = w / 2;
      qd(d, W0, [E(i, -h, DY), E(i, h, DY), E(i + 1, h, DY), E(i + 1, -h, DY)], fl);
      qd(d, W0, [E(i, h, DY - 0.16), E(i, -h, DY - 0.16), E(i + 1, -h, DY - 0.16), E(i + 1, h, DY - 0.16)], mul(c, 0.8));
      for (const s of [-h, h]) { qd(d, W0, [E(i, s, DY - 0.16), E(i + 1, s, DY - 0.16), E(i + 1, s, DY + 0.05), E(i, s, DY + 0.05)], c, true); rod(d, E(i, s, DY - 0.2), E(i + 1, s, DY - 0.2), 0.13, c, 8); rod(d, E(i, s * 0.98, DY + 1.12), E(i + 1, s * 0.98, DY + 1.12), 0.035, STEEL, 5); for (const y of [0.22, 0.4, 0.58, 0.76, 0.94]) rod(d, E(i, s * 0.98, DY + y), E(i + 1, s * 0.98, DY + y), 0.016, c, 3); }
      rod(d, E(i, 0, DY - 1.0), E(i + 1, 0, DY - 1.0), 0.17, c, 8);
      // מסבך ועמודי מעקה
      const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), k = Math.max(1, Math.round(L / 2.6)), M = (t, s, y) => { const a = E(i, s, y), b = E(i + 1, s, y); return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]; };
      for (let j = 0; j < k; j++) for (const s of [-h, h]) {
        rod(d, M(j / k, s, DY - 0.2), M((j + 0.5) / k, 0, DY - 1.0), 0.055, c, 5);
        rod(d, M((j + 0.5) / k, 0, DY - 1.0), M((j + 1) / k, s, DY - 0.2), 0.055, c, 5);
        rod(d, M(j / k, s * 0.98, DY), M(j / k, s * 0.98, DY + 1.12), 0.045, c, 4);
        if (j % 2 === 0) o.bulbs.push([...M(j / k, s * 0.98, DY + 0.16), 0.2]);
      }
    }
  }
  // קצה הגשר: משטח על עמודי בטון ומדרגות יורדות בכיוון (dx, dz)
  function stairs(o, x, z, dx, dz, w) {
    const f = FR(x, z, dx, dz), N = 30, run = 0.36, c = rgb('#cfcabd'), L = N * run;
    bx(o.d, f, 0, DY - 0.17, 0.9, w + 0.3, 0.3, 2.6, c, 63);
    for (const s of [-1, 1]) { bx(o.d, f, s * (w / 2 - 0.3), (DY - 0.3) / 2, 0.6, 0.55, DY - 0.3, 0.8, mul(c, 0.95), 15); }
    for (let i = 0; i < N; i++) { const y = DY - ((i + 1) * DY) / (N + 1); bx(o.d, f, 0, y - 0.12, 2.2 + (i + 0.5) * run, w, 0.24, run + 0.06, i % 2 ? c : mul(c, 0.95), 63); }
    const Q = (lx, y, lz) => [f.x + f.ux * lx + f.nx * lz, y, f.z + f.uz * lx + f.nz * lz];
    for (const s of [-w / 2, w / 2]) {
      qd(o.d, f, [[s, DY - 0.75, 2.1], [s, -0.35, 2.2 + L], [s, 0.1, 2.2 + L], [s, DY - 0.1, 2.1]], WHITE, true);
      rod(o.d, Q(s, DY + 1.1, 2.1), Q(s, 1.1, 2.2 + L), 0.035, STEEL, 5);
      rod(o.d, Q(s, DY + 1.12, -0.4), Q(s, DY + 1.12, 2.1), 0.035, STEEL, 5);
      for (let i = 0; i <= 6; i++) { const t = i / 6, y = DY * (1 - t); rod(o.d, Q(s, y, 2.1 + L * t), Q(s, y + 1.1, 2.1 + L * t), 0.03, STEEL, 4); }
    }
    o.box(f, 0, w / 2 + 0.2, 0.1, 2.2 + L * 0.72); o.pave(f, 0, w / 2 + 0.4, -0.6, 2.6 + L);
    o.glow.push([...((q) => [q[0], 0.09, q[2]])(Q(0, 0, L + 2.4)), 0.5, tint.white]);
    return f;
  }
  site('pt', 'bridge', -2121, -725, 70, (o) => {
    const d = o.d, dx = HUB[0] - SOUTH[0], dz = HUB[1] - SOUTH[1], L = Math.hypot(dx, dz), u = [dx / L, dz / L], p = [-u[1], u[0]];
    deck(o, [SOUTH, HUB], 3.8);
    for (const a of ARMS) deck(o, a, 2.7);
    // קורת הרוחב שמחברת את הזרועות לעמוד
    rod(d, [ARMS[0][1][0], DY - 0.55, ARMS[0][1][1]], [PY[0], DY - 0.75, PY[1]], 0.24, WHITE, 8); rod(d, [ARMS[1][1][0], DY - 0.55, ARMS[1][1][1]], [PY[0], DY - 0.75, PY[1]], 0.24, WHITE, 8);
    rod(d, [HUB[0], DY - 1.0, HUB[1]], [PY[0], DY - 0.75, PY[1]], 0.24, WHITE, 8);
    // העמוד: חתך טרפזי מתחדד, נוטה לאחור מהמפתח הראשי
    const LEAN = 8.2, HT = 29, at3 = (t) => [PY[0] + u[0] * LEAN * t, HT * t, PY[1] + u[1] * LEAN * t], W0 = FR(0, 0, 0, 1);
    const sec = (t) => { const q = at3(t), a = 1.0 - 0.72 * t + 0.35 * Math.sin(t * Math.PI), b = 1.15 - 0.85 * t + 0.5 * Math.sin(t * Math.PI); return [[-a, -b], [a, -b], [a * 0.55, b], [-a * 0.55, b]].map(([i, j]) => [q[0] + p[0] * i + u[0] * j, q[1], q[2] + p[1] * i + u[1] * j]); };
    for (let k = 0; k < 10; k++) { const A = sec(k / 10), B = sec((k + 1) / 10); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; qd(d, W0, [A[j], A[i], B[i], B[j]], i % 2 ? mul(WHITE, 0.96) : WHITE); } }
    { const A = sec(1); qd(d, W0, [A[3], A[2], A[1], A[0]], WHITE, true); }
    const head = (t) => at3(1 - t);
    for (let k = 0; k < 13; k++) { const t = 0.05 + k * 0.066, s = k % 2 ? 1.75 : -1.75; rod(d, head(0.02 + 0.012 * k), [HUB[0] - u[0] * L * t + p[0] * s, DY + 0.05, HUB[1] - u[1] * L * t + p[1] * s], 0.045, rgb('#e9ecee'), 5); }
    // זרוע נגדית וארבעה כבלים אל היסוד
    const m = at3(0.26), tip = [PY[0] + u[0] * 6.6, 10.6, PY[1] + u[1] * 6.6], fnd = [PY[0] + u[0] * 5.2, 0.5, PY[1] + u[1] * 5.2];
    for (const s of [-0.5, 0.5]) { rod(d, [m[0] + p[0] * s, m[1], m[2] + p[1] * s], [tip[0] + p[0] * s * 0.5, tip[1], tip[2] + p[1] * s * 0.5], 0.2, WHITE, 8); rod(d, head(0.03), [tip[0] + p[0] * s, tip[1], tip[2] + p[1] * s], 0.06, rgb('#e9ecee'), 5); rod(d, [tip[0] + p[0] * s, tip[1], tip[2] + p[1] * s], [fnd[0] + p[0] * s, fnd[1], fnd[2] + p[1] * s], 0.06, rgb('#e9ecee'), 5); }
    const fp = FR(PY[0], PY[1], u[0], u[1]);
    solid(o.w, new T.CylinderGeometry(1.5, 1.65, 0.7, 20), fp, 0, 0.35, 0, rgb('#c9c4b7'), CONC); solid(o.w, new T.BoxGeometry(1.7, 0.8, 1.1), fp, 0, 0.4, 5.2, rgb('#c9c4b7'), CONC);
    o.pave(fp, 0, 1.8, -1.7, 6); o.circle(PY[0], PY[1], 1.6); o.circle(fnd[0], fnd[2], 0.5);
    // קצה דרומי: מדרגות ומגדל מעלית
    const g = stairs(o, SOUTH[0], SOUTH[1] + 0.4, -0.12, 0.993, 3.2), e = FR(g.x + 3.3, g.z + 2.1, 0, -1), GL = rgb('#8fb2c2');
    bx(d, e, 0, 5.2, 0, 2.3, 10.4, 2.3, GL, 47); for (const sx of [-1.15, 1.15]) for (const sz of [-1.15, 1.15]) bx(d, e, sx, 5.25, sz, 0.18, 10.5, 0.18, WHITE, 47); for (let y = 0; y < 11; y += 2.6) bx(d, e, 0, y + 0.1, 0, 2.42, 0.16, 2.42, WHITE, 63); bx(d, e, 0, 10.6, 0, 2.7, 0.2, 2.7, WHITE, 63);
    bx(d, e, 1.75, DY - 0.15, 0, 1.5, 0.28, 2.0, rgb('#cfcabd'), 63);
    o.box(e, 0, 1.3, -1.3, 1.3);
    o.sign('גשר המיתרים', 2.1, 0.6, e, 0, 9.4, 1.27, { lit: true });
    stairs(o, -2147, -767, -0.686, -0.728, 2.7); stairs(o, -2090, -758, 0.825, -0.565, 2.7);
    // תאורת לילה: העמוד מואר מלמטה
    for (const t of [0.18, 0.42, 0.66]) { const q = at3(t); o.glow.push([q[0] - u[0] * 1.9, q[1], q[2] - u[1] * 1.9, 0.62, tint.white, -u[0], -u[1]]); }
    o.glow.push([PY[0], 0.12, PY[1], 0.6, tint.white]);
  });

  // ================= פתח תקווה: בית הכנסת הגדול =================
  // לפי צילומים (ויקישיתוף, 2018): טיח צהוב, אומנות ופסים בצבע שמנת, גג דו־שיפועי. החזית היא הצד הצר, מול האפסיס:
  // גמלון עם שעון עגול ושלוש דלתות ירוקות; בצד הרחוב שש חלונות בכל קומה. הדלת בצד הרחוב נוספה בשביל המשחק
  site('pt', 'great', -402, -438, 20, (o) => {
    const b = at.great, GS = o.C.W.spots.greatFrame;
    if (!b) return;
    const Y = rgb('#edc862'), CR = rgb('#e9e2d0'), GRN = rgb('#23422f'), H = 8.5, B1 = 4.35, B2 = 7.0, RH = 3.9, d = o.d;
    const E = b.edges.filter((e) => GS && Math.hypot(e.mx - GS.x, e.mz - GS.z) < 0.6)[0] || b.edges.reduce((a, e) => (e.L > a.L ? e : a)), f = FR(b.cx, b.cz, E.nx, E.nz);
    let hx = 0, hz = 0;
    for (let i = 0; i < b.p.length; i += 2) { const x = b.p[i] - f.x, z = b.p[i + 1] - f.z; hx = Math.max(hx, Math.abs(x * f.ux + z * f.uz)); hz = Math.max(hz, Math.abs(x * f.nx + z * f.nz)); }
    const ap = at.apse, sg = ap && (ap.cx - f.x) * f.ux + (ap.cz - f.z) * f.uz > 0 ? -1 : 1;
    const wallF = (nx, nz, off) => FR(f.x + nx * off, f.z + nz * off, nx, nz);
    const S1 = wallF(f.nx, f.nz, hz), S2 = wallF(-f.nx, -f.nz, hz), F1 = wallF(f.ux * sg, f.uz * sg, hx), F2 = wallF(-f.ux * sg, -f.uz * sg, hx);
    const ext = (sh, dep, fr, x, y, z, c, seg) => plain(d, new T.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false, curveSegments: seg || 8 }), fr, x, y, z, c);
    // פתח בעל קשת נמוכה: w רוחב, h גובה הצלעות, r גובה הקשת
    const seg = (w, h, r) => { const q = new T.Shape(); q.moveTo(-w / 2, 0); q.lineTo(w / 2, 0); q.lineTo(w / 2, h); for (let k = 1; k < 9; k++) { const t = 1 - k / 4.5; q.lineTo((t * w) / 2, h + r * (1 - t * t)); } q.lineTo(-w / 2, h); return q; };
    const hood = (fr, x, y, w, r, c) => { const q = new T.Shape(), W2 = w / 2 + 0.2; q.moveTo(-W2, -0.14); for (let k = 0; k <= 10; k++) { const t = -1 + k / 5; q.lineTo(t * W2, 0.12 + (r + 0.1) * (1 - t * t)); } q.lineTo(W2, -0.14); for (let k = 0; k <= 10; k++) { const t = 1 - k / 5; q.lineTo((t * w) / 2, -0.14 + (r + 0.02) * (1 - t * t)); } ext(q, 0.13, fr, x, y, 0, c); };
    const win = (fr, x, y, h, sd) => {
      const w = 1.12;
      ext(seg(w + 0.1, h, 0.26), 0.02, fr, x, y, 0.012, rgb('#56636b'));
      pane(o.w, fr, x, y + 0.04, 0.045, w, h - 0.06, R.TALL, sd, 0.72);
      for (const q of [-w / 2, 0, w / 2]) bx(d, fr, x + q, y + h / 2, 0.07, 0.075, h, 0.06, WHITE, 15);
      for (const t of [0, 0.36, 0.7, 1]) bx(d, fr, x, y + h * t, 0.07, w + 0.07, 0.065, 0.06, WHITE, 15);
      bx(d, fr, x, y - 0.1, 0.07, w + 0.36, 0.13, 0.2, CR, 63);
      hood(fr, x, y + h, w, 0.26, WHITE);
    };
    const door = (fr, x, w, h) => {
      ext(seg(w + 0.42, h + 0.08, w * 0.3), 0.06, fr, x, 0, 0, CR);
      ext(seg(w, h, w * 0.28), 0.05, fr, x, 0.05, 0.05, GRN);
      bx(d, fr, x, h / 2, 0.105, 0.04, h, 0.03, mul(GRN, 0.5), 15); bx(d, fr, x, h, 0.105, w, 0.07, 0.04, mul(GRN, 1.5), 15);
      for (const q of [-0.25, 0.25]) for (const t of [0.24, 0.66]) bx(d, fr, x + q * w, h * t, 0.105, w * 0.34, h * 0.3, 0.025, mul(GRN, 1.35), 15);
    };
    const band = (fr, x0, x1, y) => { if (x1 - x0 > 0.05) bx(d, fr, (x0 + x1) / 2, y, 0.05, x1 - x0, 0.2, 0.12, WHITE, 63); };
    const pil = (fr, x, w, h) => bx(d, fr, x, h / 2, 0.035, w, h, 0.09, CR, 15);
    // קירות
    for (const [fr, L] of [[S1, hx], [S2, hx], [F1, hz], [F2, hz]]) {
      cells(o.w, fr, -L, L, 0, 0, H, { k: PLASTER, c: Y, cw: 4 });
      bx(d, fr, 0, 0.32, 0.04, L * 2 + 0.1, 0.64, 0.1, mul(CR, 0.86), 15);
    }
    // צד הרחוב והצד השני: שלושה שדות, זוג חלונות בכל אחד
    const third = (hx * 2) / 3;
    for (const [fr, sd] of [[S1, 50], [S2, 90]]) {
      const street = fr === S1 && GS, dx = street ? (GS.x - fr.x) * fr.ux + (GS.z - fr.z) * fr.uz : 99, X = [];
      for (let k = -1; k <= 1; k++) for (const q of [-1, 1]) X.push(k * third + q * third * 0.235);
      X.forEach((x, i) => { win(fr, x, 4.95, 1.95, sd + i); if (Math.abs(x - dx) > 1.7) win(fr, x, 1.15, 2.05, sd + 10 + i); });
      for (const x of [-hx + 0.5, -third / 2, third / 2, hx - 0.5]) if (Math.abs(x - dx) > 1.2) pil(fr, x, 0.9, H);
      band(fr, -hx, hx, B1);
      let x0 = -hx; for (const x of X) { band(fr, x0, x - 0.76, B2 - 0.06); x0 = x + 0.76; } band(fr, x0, hx, B2 - 0.06);
      if (street) door(fr, dx, 1.7, 2.6);
      for (const x of [-hx + 1.2, 0.2, hx - 1.2]) rod(d, [fr.x + fr.ux * x + fr.nx * 0.14, 0.2, fr.z + fr.uz * x + fr.nz * 0.14], [fr.x + fr.ux * x + fr.nx * 0.14, H - 0.1, fr.z + fr.uz * x + fr.nz * 0.14], 0.055, rgb('#8c9196'), 6);
    }
    // גמלונים
    const roofY = (z) => H + RH * (1 - Math.abs(z) / hz);
    for (const fr of [F1, F2]) { const q = new T.Shape(); q.moveTo(-hz, 0); q.lineTo(hz, 0); q.lineTo(0, RH); solid(o.w, new T.ExtrudeGeometry(q, { depth: 0.3, bevelEnabled: false }), fr, 0, H, -0.3, Y, PLASTER, { seed: 11, noAO: 1 }); }
    // החזית
    const g = F1, P1 = 2.35;
    for (const x of [-hz + 0.55, hz - 0.55]) pil(g, x, 1.1, roofY(hz - 0.1));
    for (const x of [-P1, P1]) pil(g, x, 0.85, roofY(P1) - 0.15);
    const FX = [3.95, 6.45];
    for (const s of [-1, 1]) {
      FX.forEach((x, i) => win(g, s * x, 4.95, 1.95, 70 + i + s));
      win(g, s * 3.95, 1.15, 2.05, 80 + s); door(g, s * 6.3, 1.25, 2.6);
      const q = [P1 + 0.42, ...FX.flatMap((x) => [x - 0.76, x + 0.76]), hz];
      for (let i = 0; i < q.length; i += 2) band(g, ...(s > 0 ? [q[i], q[i + 1]] : [-q[i + 1], -q[i]]), B2 - 0.06);
    }
    band(g, -hz, hz, B1); door(g, 0, 1.95, 3.0);
    bx(d, g, 8.05, 2.7, 0.08, 1.15, 2.5, 0.07, rgb('#d5d6d6'), 63); for (let k = 0; k < 13; k++) bx(d, g, 8.05, 1.7 + k * 0.165, 0.12, 0.92, 0.035, 0.01, rgb('#8b8f92'), 1);
    // השעון, ושנת הבנייה מתחתיו כמו במקור
    const cy = 7.9, dial = (rr, z, cc) => plain(d, new T.CircleGeometry(rr, 32), g, 0, cy, z, cc);
    plain(d, new T.CylinderGeometry(1.12, 1.16, 0.16, 32).rotateX(Math.PI / 2), g, 0, cy, 0.06, WHITE); dial(0.84, 0.145, rgb('#7f98a4')); dial(0.6, 0.15, rgb('#8da6b1'));
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, X = Math.sin(a), V = Math.cos(a), t = k % 3 ? 0.02 : 0.035; qd(d, g, [[X * 0.64 - V * t, cy + V * 0.64 + X * t, 0.16], [X * 0.64 + V * t, cy + V * 0.64 - X * t, 0.16], [X * 0.79 + V * t, cy + V * 0.79 - X * t, 0.16], [X * 0.79 - V * t, cy + V * 0.79 + X * t, 0.16]], WHITE, true); }
    for (const [a, l, w] of [[-1.05, 0.4, 0.045], [1.05, 0.6, 0.032]]) { const X = Math.sin(a), V = Math.cos(a); qd(d, g, [[-V * w, cy + X * w, 0.17], [V * w, cy - X * w, 0.17], [X * l + V * w * 0.5, cy + V * l - X * w * 0.5, 0.17], [X * l - V * w * 0.5, cy + V * l + X * w * 0.5, 0.17]], WHITE, true); }
    o.sign('ניסן תרנ״ח', 1.5, 0.36, g, 0, 6.15, 0.03, { bg: '#edc862', fg: '#3c3222', border: '#edc862' });
    // גג רעפים דו־שיפועי, קורות מתחת לשוליים, וחנוכייה בראש הגמלון
    const V = (x, y, z) => [f.x + f.ux * x + f.nx * z, y, f.z + f.uz * x + f.nz * z], ov = 0.55, gx = hx + 0.35, ye = H - (RH / hz) * ov + 0.12, yr = H + RH + 0.12, BR = rgb('#4e3429');
    for (const s of [1, -1]) {
      o.tile([V(-gx * s, ye, (hz + ov) * s), V(gx * s, ye, (hz + ov) * s), V(gx * s, yr, 0), V(-gx * s, yr, 0)]);
      qd(d, FR(0, 0, 0, 1), [V(-gx * s, ye - 0.1, (hz + ov) * s), V(-gx * s, yr - 0.1, 0), V(gx * s, yr - 0.1, 0), V(gx * s, ye - 0.1, (hz + ov) * s)], mul(BR, 0.8), true);
      for (const e of [-gx, gx]) rod(d, V(e, ye - 0.04, (hz + ov) * s), V(e, yr - 0.04, 0), 0.11, BR, 6);
      rod(d, V(-gx, ye - 0.05, (hz + ov) * s), V(gx, ye - 0.05, (hz + ov) * s), 0.1, BR, 6);
      for (let x = -hx + 0.5; x < hx; x += 0.95) { const q = V(x, ye - 0.1, (hz + 0.28) * s); bx(d, FR(q[0], q[2], f.nx * s, f.nz * s), 0, q[1], 0, 0.12, 0.16, 0.5, BR, 63); }
    }
    rod(d, V(-gx, yr + 0.02, 0), V(gx, yr + 0.02, 0), 0.13, mul(BR, 1.5), 6);
    const T0 = (x, y) => [g.x + g.ux * x - g.nx * 0.5, yr + y, g.z + g.uz * x - g.nz * 0.5], IR = rgb('#6c7278');
    rod(d, T0(0, 0), T0(0, 1.75), 0.04, IR, 5); rod(d, T0(-0.8, 0.75), T0(0.8, 0.75), 0.03, IR, 4); for (let k = -4; k <= 4; k++) if (k) { rod(d, T0(k * 0.2, 0.75), T0(k * 0.2, 1.45), 0.025, IR, 4); o.bulbs.push([...T0(k * 0.2, 1.5), 0.2]); } o.bulbs.push([...T0(0, 1.82), 0.24]);
    // האפסיס: קיר נמוך וכיפה רחבה מקשקשי מתכת אפורים
    if (ap) {
      const t = (ap.cx - F2.x) * F2.ux + (ap.cz - F2.z) * F2.uz, cx = F2.x + F2.ux * t, cz = F2.z + F2.uz * t, rr = 4.05, a0 = Math.atan2(F2.nx, F2.nz), DH = 3.5, GY = rgb('#8f9291');
      for (let k = -4; k < 4; k++) { const a = a0 + ((k + 0.5) / 8) * Math.PI, h = Math.PI / 16, q = FR(cx + Math.sin(a) * rr * Math.cos(h), cz + Math.cos(a) * rr * Math.cos(h), Math.sin(a), Math.cos(a)); cells(o.w, q, -rr * Math.sin(h), rr * Math.sin(h), 0, 0, DH, { k: PLASTER, c: Y, n: 1 }); }
      const q = FR(cx, cz, 0, 1);
      solid(o.w, lathe([[rr, DH - 0.2], [rr + 0.22, DH - 0.12], [rr + 0.22, DH + 0.12], [rr - 0.05, DH + 0.16]], 28), q, 0, 0, 0, CR, PLASTER, { cyl: rr, noAO: 1 });
      // שורות קשקשים חופפות
      const N = 13, A = (i) => (i / N) * Math.PI * 0.5;
      for (let i = 0; i < N; i++) {
        const y0 = DH + 0.12 + Math.sin(A(i)) * 3.5, y1 = DH + 0.12 + Math.sin(A(i + 1)) * 3.5, r0 = Math.cos(A(i)) * rr + 0.05, r1 = Math.cos(A(i + 1)) * rr;
        plain(d, lathe([[r0, y0], [Math.max(0, r1), y1]], 32), q, 0, 0, 0, mul(GY, i % 2 ? 0.9 : 1.04));
        const m = Math.max(6, Math.round((r0 * TAU) / 0.62)); for (let k = 0; k < m; k++) { const a = ((k + (i % 2) * 0.5) / m) * TAU; if (Math.cos(a - a0) < -0.12) continue; const e = FR(cx + Math.sin(a) * (r0 + 0.012), cz + Math.cos(a) * (r0 + 0.012), Math.sin(a), Math.cos(a)), dz = r1 - r0; qd(d, e, [[-0.016, y0, 0.004], [0.016, y0, 0.004], [0.012, y1, dz + 0.004], [-0.012, y1, dz + 0.004]], mul(GY, 0.6), true); }
      }
    }
    for (const x of [-6.3, 0, 6.3]) o.glow.push([g.x + g.ux * x + g.nx * 0.24, 2.9, g.z + g.uz * x + g.nz * 0.24, 0.55, tint.warm, g.nx, g.nz]);
    for (const x of [-8, 0, 8]) o.glow.push([S1.x + S1.ux * x + S1.nx * 0.24, 3, S1.z + S1.uz * x + S1.nz * 0.24, 0.6, tint.warm, S1.nx, S1.nz]);
  });

  // ================= פתח תקווה: המזרקה בגן יד לבנים =================
  // מזרקה מלבנית גדולה (קו המתאר המדויק מהמפה), עם שורות סילונים
  site('pt', 'yad', -1507.5, -162.7, 14, (o) => {
    const P = [[-1519, -164], [-1510, -152], [-1496, -161], [-1505, -174]], dx = P[2][0] - P[1][0], dz = P[2][1] - P[1][1], L = Math.hypot(dx, dz), dp = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), f = FR(o.x, o.z, -dz / L, dx / L), hx = L / 2, hz = dp / 2, c = rgb('#d8cdb8'), Q = (x, z) => [f.x + f.ux * x + f.nx * z, f.z + f.uz * x + f.nz * z];
    bx(o.d, f, 0, 0.05, 0, L + 4.4, 0.12, dp + 4.4, rgb('#a2937a'), 15); bx(o.d, f, 0, 0.055, 0, L + 3.7, 0.13, dp + 3.7, rgb('#bcae95'), 8);
    for (const [x, z, w, d] of [[0, hz - 0.3, L, 0.6], [0, -hz + 0.3, L, 0.6], [hx - 0.3, 0, 0.6, dp - 1.2], [-hx + 0.3, 0, 0.6, dp - 1.2]]) solid(o.w, new T.BoxGeometry(w, 0.56, d), f, x, 0.28, z, c, ASHLAR, { noAO: 1 });
    bx(o.d, f, 0, 0.1, 0, L - 1.2, 0.08, dp - 1.2, rgb('#2a6478'), 8);
    plain(o.wat, new T.PlaneGeometry(L - 1.2, dp - 1.2, 1, 1).rotateX(-Math.PI / 2), f, 0, 0.42, 0, W1);
    o.level = 0.42;
    for (const [hh, r] of [[0, 1]]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const [X, Z] = Q((i - 1.5) * 3.3 * r + hh, (j - 1) * 3.6), v = j === 1 && (i === 1 || i === 2) ? 7.4 : 5.4; bx(o.d, FR(X, Z, 0, 1), 0, 0.42, 0, 0.3, 0.14, 0.3, STEEL, 47); plain(o.wat, new T.RingGeometry(0.35, 0.62, 16).rotateX(-Math.PI / 2), FR(X, Z, 0, 1), 0, 0.435, 0, W2); jet(o, X, 0.5, Z, 0, v, 0, 6, 0.075); o.bulbs.push([X, 0.5, Z, 0.4]); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const [X, Z] = Q((i - 2.5) * 2.5, s * (hz - 0.75)); jet(o, X, 0.5, Z, -s * f.nx * 1.7, 3.6, -s * f.nz * 1.7, 4); }
    // עציצי אבן בפינות
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = sx * (hx + 1.0), z = sz * (hz + 1.0); solid(o.w, new T.CylinderGeometry(0.62, 0.46, 0.7, 14), f, x, 0.4, z, c, ASHLAR, { noAO: 1 }); for (let k = 0; k < 6; k++) plain(o.d, new T.IcosahedronGeometry(0.3, 1), f, x + Math.sin(k) * 0.28, 0.88, z + Math.cos(k * 1.9) * 0.28, rgb(k % 2 ? '#4f8a3b' : '#d8577f')); o.circle(...Q(x, z), 0.65); }
    o.box(f, 0, hx, -hz, hz); o.pave(f, 0, hx + 2.4, -hz - 2.4, hz + 2.4);
    for (const s of [-1, 1]) o.glow.push([...((q) => [q[0], 0.5, q[1]])(Q(s * 3.6, 0)), 1.05, tint.cool]);
  }, 10.5);

  // ================= פתח תקווה: מרכז שניידר לרפואת ילדים =================
  // לפי צילומים (ויקישיתוף) וקווי המתאר במפה. שני בניינים: ״בניין האבן״ — אבן בהירה, שני מגדלי זכוכית עגולים, כניסה מקושתת
  // וחלונות עגולים; ו״בניין הזכוכית״ — תיבת זכוכית לרחוב, גוף אפור מאחור ופסים צבעוניים בחצר. במקום הסמל — שמש מצוירת
  const edgesOf = (P) => { let A = 0; const n = P.length, out = []; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), s = A > 0 ? 1 : -1, nx = ((b[1] - a[1]) / L) * s, nz = (-(b[0] - a[0]) / L) * s, f = FR(a[0], a[1], nx, nz), r = f.ux * (b[0] - a[0]) + f.uz * (b[1] - a[1]) > 0; out.push({ f: r ? f : FR(b[0], b[1], nx, nz), L, i }); } return out; };
  const flat = (w, P, y, c, kind) => { const v = P.map((q) => V2(...q)), t = []; for (const k of T.ShapeUtils.triangulateShape(v, [])) t.push(...(T.ShapeUtils.area(k.map((i) => v[i])) < 0 ? k : [k[0], k[2], k[1]])); cap(w, P.flat(), t, y, c, kind); };
  const ptsOf = (b) => { const P = []; for (let i = 0; i < b.p.length; i += 2) P.push([b.p[i], b.p[i + 1]]); return P; };
  // מגדל זכוכית עגול שבולט מהקיר: פאות זכוכית ורשת לבנה
  function bow(o, f, x, r, y0, y1, seed, solidTo) {
    const N = 8, W1 = rgb('#eef0ee'), X = (a, q) => [f.x + f.ux * (x + Math.sin(a) * q) + f.nx * Math.cos(a) * q, f.z + f.uz * (x + Math.sin(a) * q) + f.nz * Math.cos(a) * q], A = (k) => -Math.PI / 2 + (k / N) * Math.PI;
    for (let k = 0; k < N; k++) {
      const a = (A(k) + A(k + 1)) / 2, h = (Math.PI / N) / 2, q = X(a, r * Math.cos(h)), nx = f.nx * Math.cos(a) + f.ux * Math.sin(a), nz = f.nz * Math.cos(a) + f.uz * Math.sin(a), e = FR(q[0], q[1], nx, nz), w = r * Math.sin(h);
      cells(o.w, e, -w, w, 0, y0, y1, { n: 0.25, r: rowsOf(R.CURTAIN), b: y0, k: PANEL, c: WHITE, seed: seed + (k >> 1), lit: 0.6, acc: BL.packC('#a9c3c9') });
      for (let y = y0; y <= y1 + 0.01; y += 0.8) bx(o.d, e, 0, y, 0.03, w * 2 + 0.02, 0.055, 0.05, W1, 15);
      bx(o.d, e, w, (y0 + y1) / 2, 0.03, 0.06, y1 - y0, 0.06, W1, 15);
      if (solidTo) { cells(o.w, e, -w - 0.02, w + 0.02, 0.06, y1, solidTo, { n: 1, k: ASHLAR, c: mul(rgb('#f6ecd8'), 1.1) }); bx(o.d, e, 0, solidTo - 0.3, 0.09, w * 2 + 0.05, 0.16, 0.06, rgb('#4b3730'), 15); cells(o.w, e, -w - 0.02, w + 0.02, 0.06, 0, y0, { n: 1, k: ASHLAR, c: rgb('#f0e6d2') }); }
    }
    const top = solidTo || y1; flat(o.w, Array.from({ length: N + 1 }, (_, k) => X(A(k), r + 0.06)), top, rgb('#cfc8ba'), CONC);
  }
  // רחבה מרוצפת לאורך חזית, ודקלים אמיתיים מהמנוע (עם התנגשות)
  const plaza = (o, f, x0, x1, D) => { flat(o.w, [[x0, 0], [x1, 0], [x1, D], [x0, D]].map(([x, z]) => [f.x + f.ux * x + f.nx * z, f.z + f.uz * x + f.nz * z]), 0.06, mul(rgb('#cbbfa8'), 0.62), CONC); };
  const palm = (o, f, x, z) => { const X = f.x + f.ux * x + f.nx * z, Z = f.z + f.uz * x + f.nz * z; if (o.palm && o.C.free(X, Z, 0.5)) { o.palm(X, Z); o.circle(X, Z, 0.3); } };
  site('pt', 'schS', -1990, -318, 62, (o) => {
    const b = at.schS;
    if (!b) return;
    const P = ptsOf(b), E = edgesOf(P), c = mul(rgb('#f6ecd8'), 1.12), WB = rgb('#f1efe8'), BR = rgb('#4b3730'), H1 = 4.2, H2 = 7.8, H = 18, HP = 19.2;
    const main = E.reduce((a, e) => (e.L > a.L ? e : a)), back = E.filter((e) => e.f.nx < -0.7).reduce((a, e) => (e.L > a.L ? e : a)), mid = main.L / 2, TX = 26.5;
    const face = (f, x0, x1, row, sd) => {
      if (x1 - x0 < 0.3) return;
      cells(o.w, f, x0, x1, 0, H1, H2, { k: ASHLAR, c, cw: 3.7, r: rowsOf(row), b: H1 + 0.1, fh: 3.4, seed: sd, lit: 0.6 });
      cells(o.w, f, x0, x1, 0, H2, H, { k: ASHLAR, c, cw: 3.7, r: rowsOf(row), b: H2 + 0.15, fh: 3.4, seed: sd + 3, lit: 0.62 });
    };
    E.forEach((e, i) => o.step(() => {
      const f = e.f, L = e.L, m = L / 2;
      if (e === main) {
        const G4 = [[0, mid - TX - 4.6], [mid - TX + 4.6, mid - 8.6], [mid + 8.6, mid + TX - 4.6], [mid + TX + 4.6, L]];
        for (const [a, q] of G4) face(f, a, q, R.RES, 21 + a);
        for (const [a, q] of [[mid - TX - 4.6, mid - TX + 4.6], [mid - 8.6, mid + 8.6], [mid + TX - 4.6, mid + TX + 4.6]]) face(f, a, q, R.BLANK, 5);
        cells(o.w, f, 0, L, 0, 0, H1, { k: ASHLAR, c: mul(c, 0.97), cw: 4 });
      } else if (e === back) {
        face(f, 0, m - 6.2, R.ARCH, 61); face(f, m + 6.2, L, R.RES, 71); face(f, m - 6.2, m + 6.2, R.BLANK, 5);
        cells(o.w, f, 0, L, 0, 0, H1, { k: ASHLAR, c: mul(c, 0.95), cw: 3.7, r: rowsOf(R.SMALL) });
      } else { face(f, 0, L, L > 5 ? R.RES : R.BLANK, 31 + i); cells(o.w, f, 0, L, 0, 0, H1, { k: ASHLAR, c: mul(c, 0.95), cw: 3.7, r: L > 5 ? rowsOf(R.SMALL) : BLK }); }
      cells(o.w, f, 0, L, 0, H, HP, { k: PLASTER, c: WB, cw: 4 });
      if (L < 1.5) return;
      bx(o.d, f, m, H1, 0.05, L, 0.42, 0.12, WB, 63); bx(o.d, f, m, H2, 0.05, L, 0.5, 0.12, WB, 63); bx(o.d, f, m, H2 + 0.32, 0.06, L, 0.13, 0.12, BR, 15); bx(o.d, f, m, H + 0.02, 0.06, L, 0.13, 0.12, BR, 15); bx(o.d, f, m, HP, -0.1, L, 0.14, 0.42, WB, 63);
      for (let x = 4.6; x < L - 2; x += 11.1) { bx(o.d, f, x, H + 0.62, 0.05, 0.62, 0.62, 0.06, BR, 15); bx(o.d, f, x, H2 - 0.02, 0.08, 0.5, 0.5, 0.08, BR, 15); }
    }));
    // חזית: מגדלי הזכוכית, חלונות עגולים, מרפסות מעוגלות ואגף הכניסה
    const f = main.f, disc = (x, y) => { plain(o.d, new T.CircleGeometry(0.78, 22), f, x, y, 0.03, rgb('#33485c')); plain(o.d, new T.RingGeometry(0.74, 0.92, 22), f, x, y, 0.045, WB); bx(o.d, f, x, y, 0.045, 0.05, 1.5, 0.03, WB, 1); };
    o.step(() => {
      for (const s of [-1, 1]) { bow(o, f, mid + s * TX, 2.5, 1.2, 17, 41 + s, 18.6); for (const y of [9.6, 13, 16.4]) for (const q of [-3.6, 3.6]) disc(mid + s * TX + q, y); }
      for (const y of [13, 16.4]) for (const q of [-3.9, 3.9]) disc(mid + q, y);
      for (const y0 of [11.4, 14.8]) {
        const S = new T.Shape(); S.moveTo(-1.7, 0); S.lineTo(1.7, 0); S.lineTo(1.7, 2.1); for (let k = 1; k < 9; k++) { const t = 1 - k / 4.5; S.lineTo(1.7 * t, 2.1 + 0.5 * (1 - t * t)); } S.lineTo(-1.7, 2.1);
        plain(o.d, new T.ShapeGeometry(S), f, mid, y0 + 0.1, 0.03, rgb('#3a4b5a')); bx(o.d, f, mid, y0 + 1.2, 0.05, 0.07, 2.4, 0.05, WB, 15);
        const hc = new T.CylinderGeometry(1.95, 1.95, 0.75, 18, 1, false, -Math.PI / 2, Math.PI); hc.scale(1, 1, 0.62); solid(o.w, hc, f, mid, y0 - 0.1, 0, c, ASHLAR, { noAO: 1 });
        for (let k = 0; k <= 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI, X = Math.sin(a) * 1.88, Z = Math.cos(a) * 1.16; bx(o.d, f, mid + X, y0 + 0.72, Z, 0.05, 0.9, 0.05, WB, 47); if (k < 10) { const a2 = a + Math.PI / 10, w = (x, z, y) => [f.x + f.ux * (mid + x) + f.nx * z, y, f.z + f.uz * (mid + x) + f.nz * z]; for (const y of [0.55, 1.18]) rod(o.d, w(X, Z, y0 + y), w(Math.sin(a2) * 1.88, Math.cos(a2) * 1.16, y0 + y), 0.035, WB, 5); } }
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) bx(o.d, f, mid + s * 2.15, y0 + 0.35 + k * 0.72, 0.03, 0.4, 0.38, 0.06, BR, 15);
      }
    });
    // מה שחוסם נרשם מיד (השלבים שאחרי זה הם רק ציור)
    const FL2 = [-12.5, 12.5, 16];
    o.box(f, mid, 8.5, 0, 1.1);
    for (const s of [-1, 1]) o.circle(f.x + f.ux * (mid + s * TX), f.z + f.uz * (mid + s * TX), 2.45);
    for (const x of FL2) o.circle(f.x + f.ux * (mid + x) + f.nx * 2.7, f.z + f.uz * (mid + x) + f.nz * 2.7, 0.25);
    o.pave(f, mid, mid - 0.4, 0, 3.3);
    for (const x of [6, 19, main.L - 19, main.L - 6]) palm(o, f, x, 2.1);
    for (let x = 5; x < main.L; x += 11) if (Math.abs(x - mid) > 7) palm(o, f, x, 11.4);
    o.step(() => {
      // אגף הכניסה: מסגרת לבנה, לוח אבן, קשת רחבה ודלתות זכוכית
      const D = 1.1, S = new T.Shape(), hw = 8.5, top = 9.9; S.moveTo(-hw, 0); S.lineTo(-4.9, 0); S.lineTo(-4.9, 3.1); for (let k = 1; k < 12; k++) { const t = -1 + k / 6; S.lineTo(4.9 * t, 3.1 + 0.85 * (1 - t * t)); } S.lineTo(4.9, 3.1); S.lineTo(4.9, 0); S.lineTo(hw, 0); S.lineTo(hw, top - 0.7); for (let k = 0; k <= 10; k++) { const t = 1 - k / 5; S.lineTo(hw * t, top - 0.7 + 0.7 * (1 - t * t)); }
      solid(o.w, new T.ExtrudeGeometry(S, { depth: D, bevelEnabled: false }), f, mid, 0, 0, WB, PLASTER, { seed: 4 });
      for (const s of [-1, 1]) { solid(o.w, new T.BoxGeometry(2.5, 3.6, 0.12), f, mid + s * 6.7, 7, D, c, ASHLAR, { noAO: 1 }); bx(o.d, f, mid + s * 6.7, 3.0, D + 0.02, 3.5, 0.34, 0.14, BR, 63); bx(o.d, f, mid + s * 6.7, 0.18, D + 0.02, 3.5, 0.36, 0.1, BR, 63); }
      solid(o.w, new T.BoxGeometry(10.4, 3.6, 0.12), f, mid, 7, D, c, ASHLAR, { noAO: 1 }); bx(o.d, f, mid, 8.95, D + 0.03, 17, 0.12, 0.1, BR, 63);
      for (const x of [-3.6, -1.2, 1.2, 3.6]) pane(o.w, f, mid + x, 0.05, 0.05, 2.35, 3.0, R.LOBBY, 8 + x, 0.95);
      // שמש ילדים: לוח תכלת, עיגול צהוב וקרניים צבעוניות
      const z = D + 0.1, y = 7.15; bx(o.d, f, mid, y, z, 2.7, 2.7, 0.1, rgb('#5bb6e0'), 63);
      const RAY = ['#f2663c', '#f6c02d', '#ec5f8f', '#6bbf59'].map(rgb); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, p = (q, d) => [mid + Math.sin(a + d) * q, y + Math.cos(a + d) * q, z + 0.06]; qd(o.d, f, [p(0.72, -0.13), p(0.72, 0.13), p(1.2, 0.05), p(1.2, -0.05)], RAY[k % 4], true); }
      plain(o.d, new T.CircleGeometry(0.62, 26), f, mid, y, z + 0.065, rgb('#ffd84a')); for (const s of [-1, 1]) plain(o.d, new T.CircleGeometry(0.07, 10), f, mid + s * 0.2, y + 0.13, z + 0.075, DARK); for (let k = -3; k < 3; k++) { const q = (t) => [mid + Math.sin(t * 0.33) * 0.36, y + 0.06 - Math.cos(t * 0.33) * 0.36], a = q(k), e = q(k + 1); qd(o.d, f, [[a[0], a[1] - 0.03, z + 0.075], [e[0], e[1] - 0.03, z + 0.075], [e[0], e[1] + 0.03, z + 0.075], [a[0], a[1] + 0.03, z + 0.075]], DARK, true); }
      o.sign('מרכז שניידר לרפואת ילדים בישראל', 9.2, 0.72, f, mid, 4.65, D + 0.02, { bg: '#f1efe8', fg: '#1c3f8f', border: '#f1efe8', lit: true });
      // קשתות נמוכות משני צדי הכניסה, ומעליהן אדניות
      for (const s of [-1, 1]) { const x = mid + s * 15.6, Q = new T.Shape(); Q.moveTo(-6.3, 0.2); Q.lineTo(6.3, 0.2); Q.lineTo(6.3, 2.75); for (let k = 1; k < 12; k++) { const t = 1 - k / 6; Q.lineTo(6.3 * t, 2.75 + 0.75 * (1 - t * t)); } Q.lineTo(-6.3, 2.75); plain(o.d, new T.ShapeGeometry(Q), f, x, 0, 0.03, rgb('#2c3338')); for (let k = -2; k <= 2; k++) pane(o.w, f, x + k * 2.45, 0.75, 0.05, 2.3, 2.0, R.LOBBY, 14 + k, 0.7); bx(o.d, f, x, 1.05, 0.12, 12.6, 0.06, 0.06, WB, 63); bx(o.d, f, x, 0.35, 0.3, 12.4, 0.62, 0.5, mul(c, 0.94), 47); for (let k = 0; k < 9; k++) plain(o.d, new T.IcosahedronGeometry(0.4, 1).scale(1, 0.8, 0.7), f, x - 5.6 + k * 1.4, 0.82, 0.32, rgb(k % 2 ? '#4f8a3b' : '#3f7a33')); }
      for (const x of [-15, -6.7, 0, 6.7, 15]) o.glow.push([f.x + f.ux * (mid + x) + f.nx * (x ? 0.4 : D + 0.2), 2.4, f.z + f.uz * (mid + x) + f.nz * (x ? 0.4 : D + 0.2), 0.75, tint.warm, f.nx, f.nz]);
      o.glow.push([f.x + f.ux * mid + f.nx * (D + 0.25), 7.1, f.z + f.uz * mid + f.nz * (D + 0.25), 0.6, tint.white, f.nx, f.nz]);
      plaza(o, f, 0.4, main.L - 0.4, 3.3);
      for (const x of FL2) flagpole(o.d, f.x + f.ux * (mid + x) + f.nx * 2.7, f.z + f.uz * (mid + x) + f.nz * 2.7, 8.5, Math.atan2(f.nx, f.nz) + 0.4);
    });
    // הצד המערבי: מגדל מדרגות עם זכוכית מעוגלת ושלט גדול בראש
    o.step(() => {
      const g = back.f, m = back.L / 2, tw = 6, TH = 22.4;
      solid(o.w, new T.BoxGeometry(tw * 2, TH, 1.2), g, m, TH / 2, 0, c, ASHLAR, { seed: 9 }); bx(o.d, g, m, TH - 0.6, 0.62, tw * 2, 1.5, 0.12, WB, 63); bx(o.d, g, m, 18.6, 0.62, tw * 2, 0.13, 0.06, BR, 15); bx(o.d, g, m, H2 + 0.32, 0.62, tw * 2, 0.13, 0.06, BR, 15);
      const g2 = FR(g.x + g.nx * 0.6, g.z + g.nz * 0.6, g.nx, g.nz); for (let k = 0; k < 4; k++) bow(o, g2, m, 2.3, 4.7 + k * 3.4, 7.3 + k * 3.4, 80 + k); solid(o.w, new T.CylinderGeometry(2.28, 2.28, 14.6, 16, 1, false, -Math.PI / 2, Math.PI), g2, m, 10.9, 0, WB, PLASTER, { noAO: 1 });
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) pane(o.w, g2, m + s * 4, 5.2 + k * 3.4, 0.04, 1.5, 1.5, R.RES, 90 + k, 0.7);
      o.sign('מרכז שניידר לרפואת ילדים בישראל', 11.4, 1.1, g2, m, TH - 0.6, 0.14, { bg: '#f1efe8', fg: '#1c3f8f', border: '#f1efe8', lit: true });
    });
    // גג, שלושת פתחי האור מזכוכית, מתקנים וחנוכייה
    o.step(() => {
      flat(o.w, P, H + 0.15, mul(rgb('#cfcac0'), 0.55), CONC);
      const GL = rgb('#9cc3d2'), sk = [[-1971.9, -336.3], [-1973.6, -314.7], [-1977.2, -292.6]];
      for (const [X, Z] of sk) { const q = FR(X, Z, f.ux, f.uz), y = H + 0.2; bx(o.d, q, 0, y + 0.35, 0, 6.2, 0.7, 14.4, WB, 47); for (const s of [-1, 1]) { qd(o.d, q, [[s * 3, y + 0.7, -7.1], [s * 3, y + 0.7, 7.1], [0, y + 2, 7.1], [0, y + 2, -7.1]], GL, true); for (let k = -4; k <= 4; k++) { const w = (x, yy, z) => [q.x + q.ux * x + q.nx * z, yy, q.z + q.uz * x + q.nz * z]; rod(o.d, w(s * 3, y + 0.72, k * 1.75), w(0, y + 2.03, k * 1.75), 0.05, WB, 4); } } }
      for (const [dx, dz, w, h, d] of [[-14, 22, 9, 2.6, 6], [-18, -18, 12, 2.2, 7], [-24, 4, 6, 3, 8]]) bx(o.d, FR(b.cx + dx + 6, b.cz + dz, f.nx, f.nz), 0, H + h / 2, 0, w, h, d, rgb('#d6d4cd'), 47);
      const T0 = (x, y) => [f.x + f.ux * (mid + x) - f.nx * 0.6, HP + y, f.z + f.uz * (mid + x) - f.nz * 0.6], IR = rgb('#c9ccce'); rod(o.d, T0(0, 0), T0(0, 2.3), 0.05, IR, 5); rod(o.d, T0(-1.1, 1), T0(1.1, 1), 0.035, IR, 4); for (let k = -4; k <= 4; k++) if (k) { rod(o.d, T0(k * 0.27, 1), T0(k * 0.27, 1.9), 0.03, IR, 4); o.bulbs.push([...T0(k * 0.27, 1.96), 0.28]); } o.bulbs.push([...T0(0, 2.38), 0.32]);
    });
  });

  site('pt', 'schG', -2012, -225, 66, (o) => {
    const b = at.schG;
    if (!b || b.p.length !== 34) return;
    const P = ptsOf(b), M = [P[0], P[1], P[2], ...P.slice(5)], BX = [P[2], P[3], P[4], P[5]], GR = rgb('#7d8388'), GD = rgb('#5b6167'), CRM = rgb('#e6dfcf'), H = 27, HB = 22.6, rn = G.rng(4711), TEAL = rgb('#b9dcd8');
    const E = edgesOf(M), yard = E.filter((e) => e.f.nx < -0.7).reduce((a, e) => (e.L > a.L ? e : a));
    E.forEach((e, i) => o.step(() => {
      const f = e.f, L = e.L, m = L / 2, inBox = i === 2;
      if (e === yard) {
        // חזית החצר: זכוכית כהה עם קווי קומה לבנים ופסים אדומים וצהובים
        cells(o.w, f, 0, L, 0, 0, H, { k: PANEL, c: WHITE, cw: 3.6, r: rowsOf(R.CURTAIN), fh: 3.6, lit: 0.5, seed: 17, acc: BL.packC('#8398ad') });
        for (let y = 5.4; y < H; y += 1.8) bx(o.d, f, m, y, 0.08, L, 0.14, 0.12, rgb('#dfe5e8'), 63);
        const C2 = [rgb('#e5502f'), rgb('#f2bd1d')]; for (let k = 0; k < 34; k++) { const w = 3 + rn() * 7, x = w / 2 + rn() * (L - w), y = 5.4 + Math.floor(rn() * 12) * 1.8; bx(o.d, f, x, y + 0.2, 0.09, w, 0.32, 0.1, C2[k % 2], 63); if (k % 3 === 0) bx(o.d, f, x + w * 0.3, y + 0.42, 0.09, w * 0.4, 0.3, 0.1, C2[k % 2], 63); }
        bx(o.d, f, m, 4.9, 0.12, L, 0.7, 0.3, CRM, 63); bx(o.d, f, m, H - 0.2, 0.12, L, 0.8, 0.3, CRM, 63);
      } else {
        cells(o.w, f, 0, L, 0, inBox ? HB - 0.6 : 0, H, { k: PANEL, c: GR, cw: 3.8, r: L > 6 && !inBox ? rowsOf(R.RIBBON) : BLK, fh: 3.6, lit: 0.4, seed: 23 + i, acc: BL.packC('#7f8f9c') });
        if (L > 6 && !inBox) for (const x of [1.6, L - 1.6]) bx(o.d, f, x, H / 2, 0.05, 3.2, H, 0.1, GD, 15);
      }
      // גריל מתכת סביב מתקני הגג
      if (L > 3) { for (let k = 0; k < 7; k++) bx(o.d, f, m, H + 0.35 + k * 0.36, -0.5, L - 0.6, 0.14, 0.06, rgb('#a9aeb2'), 63); for (let x = 0.6; x < L; x += 3) bx(o.d, f, x, H + 1.35, -0.56, 0.09, 2.7, 0.09, GD, 47); bx(o.d, f, m, H + 0.06, -0.08, L, 0.2, 0.3, CRM, 63); }
    }));
    o.step(() => { flat(o.w, M, H, mul(rgb('#c9c6bf'), 0.55), CONC); for (const [x, z, w, h, d] of [[-2004, -222, 16, 2.6, 22], [-2042, -192, 26, 2.4, 9], [-2036, -258, 24, 2.4, 9]]) bx(o.d, FR(x, z, 0.99, 0.13), 0, H + h / 2, 0, w, h, d, rgb('#bfc2c3'), 47); });
    // תיבת הזכוכית לרחוב
    edgesOf(BX).forEach((e, i) => { if (i === 3) return; if (i === 1) { o.pave(e.f, e.L / 2, e.L / 2 - 0.4, 0, 3.3); for (let x = 6; x < e.L; x += 12) if (Math.abs(x - e.L / 2) > 5) palm(o, e.f, x, 11.4); } o.step(() => {
      const f = e.f, L = e.L, m = L / 2;
      cells(o.w, f, 0, L, 0, 0, HB, { k: PANEL, c: WHITE, cw: 3.75, r: rowsOf(R.CURTAIN), fh: 3.75, lit: 0.72, seed: 37 + i, acc: BL.packC('#8fc0b6') });
      for (let y = 0.4; y < HB; y += 0.94) bx(o.d, f, m, y, 0.16, L + 0.3, 0.12, 0.26, TEAL, 63);
      for (let x = 0; x <= L + 0.01; x += L / Math.round(L / 3.75)) bx(o.d, f, x, HB / 2, 0.05, 0.08, HB, 0.1, rgb('#8fb3b1'), 15);
      bx(o.d, f, m, HB + 0.1, 0.1, L + 0.5, 0.7, 0.6, CRM, 63);
      if (i === 1) { plaza(o, f, 0.4, L - 0.4, 3.3); for (const x of [m - 22, m - 9, m + 9, m + 22]) o.glow.push([f.x + f.ux * x + f.nx * 0.5, 3, f.z + f.uz * x + f.nz * 0.5, 0.95, tint.warm, f.nx, f.nz]); }
    }); });
    o.step(() => flat(o.w, BX, HB + 0.3, mul(CRM, 0.7), CONC));
  });

  // ================= פתח תקווה: רחוב קפלן מול שניידר =================
  // רחוב לדוגמה: מדרכות מרוצפות, רחבת כניסה, גדר חיה, ערוגות, אי תנועה נטוע, מעברי חציה, תחנות וחנייה.
  // הקווים לפי המפה (צפון ← דרום): KW קפלן דרומה, KE קפלן צפונה, SL כביש השירות, YM יהודה מטות
  const KW = [[-1914.4, -352.8], [-1921.7, -302], [-1936.6, -190.1]], KE = [[-1904.2, -351.5], [-1911.3, -300.6], [-1915.7, -272.1], [-1923.8, -216.5], [-1936.3, -136.4]], SL = [[-1928.5, -335.8], [-1946.9, -201.1]], YM = [[-1943.1, -365.2], [-1969.4, -179.6]];
  const KN = [-0.991, -0.133], xAt = (L, z) => { let i = 0; while (i < L.length - 2 && z > L[i + 1][1]) i++; const [a, b] = [L[i], L[i + 1]]; return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]); };
  // נקודה במרחק off מערבה מקו הכביש
  const kp = (L, z, off) => [xAt(L, z) + KN[0] * off, z + KN[1] * off], line = (L, off, z0, z1) => { const q = []; for (let z = z0; z < z1; z += 22) q.push(kp(L, z, off)); q.push(kp(L, z1, off)); return q; };
  // שני שבילי הכניסה: מהחזית אל קפלן. n — מרחק מהחזית
  const GATE = [FR(-1956.3, -313.9, 0.9927, 0.1206), FR(-1970, -217.3, 0.991, 0.1332)], gp = (g, x, n) => [g.x + g.ux * x + g.nx * n, g.z + g.uz * x + g.nz * n];
  const PAVE = {
    pt: [
      { w: 4.3, pts: line(SL, 4.4, -333, -203) }, { w: 2.4, pts: line(SL, -3.4, -329, -207) }, { w: 1.8, pts: line(YM, -3.1, -352, -190) },
      { w: 9.5, pts: [gp(GATE[0], 0, 1), gp(GATE[0], 0, 33)] }, { w: 6.5, pts: [gp(GATE[1], 0, 1), gp(GATE[1], 0, 28)] },
    ],
  };
  // סימון לבן על הכביש (שכבת קרקע ב־js/city.js): מעברי חציה בכל כביש שהשביל חוצה, וקווי חנייה
  const MARK = { pt: [] };
  {
    const zOn = (g, L) => { let n = 20; for (let i = 0; i < 6; i++) n += (xAt(L, gp(g, 0, n)[1]) - gp(g, 0, n)[0]) / g.nx; return gp(g, 0, n)[1]; };
    const cross = (L, z, half, wid) => { for (let n = -half + 0.45; n < half - 0.2; n += 1) MARK.pt.push({ w: 0.5, pts: [kp(L, z - wid / 2, n), kp(L, z + wid / 2, n)] }); };
    for (const [L, h] of [[YM, 2.25], [SL, 2.25], [KW, 4.5], [KE, 4.5]]) cross(L, zOn(GATE[0], L), h, 4);
    for (const L of [YM, SL]) cross(L, zOn(GATE[1], L), 2.25, 3.2);
    for (const z of [-299.2, -292.8, -286.4, -280, -273.6, -267.2, -260.8, -254.2, -247.8, -241.4, -235]) MARK.pt.push({ w: 0.12, pts: [kp(SL, z, 2.3), kp(SL, z, 4.35)] });
  }
  site('pt', 'kap', -1938, -270, 90, (o) => {
    const C = o.C, W = C.W, st = rgb('#b9b4aa'), wh = rgb('#e9e8e2'), bl = rgb('#2f62ad'), soil = rgb('#5b4130'), r = G.rng(9907), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const pz = GATE.map((g) => gp(g, 0, 20)[1]), away = (z, a, b) => Math.abs(z - pz[0]) > a && Math.abs(z - pz[1]) > b;
    const fr = (L, z, off) => { const p = kp(L, z, off); return FR(p[0], p[1], -KN[0], -KN[1]); };
    const dry = !!o.palm, bedW = (z) => G.clamp((xAt(KE, z) - xAt(KW, z)) / 2 - 4.5 - 0.3, 0.1, 0.55); // חצי רוחב הערוגה באי התנועה
    // ---------- מה שנרשם באריחים ובהתנגשויות, פעם אחת בטעינה ----------
    if (dry) {
      const bush = (x, z, k, s, y) => { const t = C.tileAt(x, z); (t.xb || (t.xb = [])).push([k, x, z, r() * 6.28, s, y || 0]); };
      const fx = (k, x, z, a, v, q) => { const t = C.tileAt(x, z); (t.fx || (t.fx = [])).push(Object.assign({ k, x, z, a, v: v || 0 }, q)); };
      const step = few ? 1.75 : 1.15, east = Math.atan2(-KN[0], -KN[1]);
      for (let z = -331; z < -205; z += step) {
        if (away(z, 6.2, 4.6)) bush(...kp(SL, z, 7.3), 0, 0.95 + r() * 0.2);
        if (away(z, 6.6, 4.8)) bush(...kp(YM, z - 1, -4.7), 0, 0.85 + r() * 0.2);
      }
      for (let k = 0; k < 6; k++) bush(...kp(SL, -334 - (k % 2) * 0.5, 2.6 + k * 0.85), k % 3 ? 0 : 1, 0.9);
      // אי התנועה: ערוגה מוגבהת, קבוצות של ירוק, ורוד וצהוב, ודקל כל 22 מטר
      const mid = (z) => { const a = xAt(KW, z) + 4.5, b = xAt(KE, z) - 4.5; return [(a + b) / 2, z]; };
      for (let z = -343, i = 0; z < -222; z += few ? 1.6 : 1.05, i++) if (Math.abs(z - pz[0]) > 5) bush(...mid(z), [0, 1, 0, 2][((i / 6) | 0) % 4], Math.min(1, 0.45 + bedW(z)) * (0.62 + r() * 0.16), 0.16);
      for (const z of [-338, -324, -294, -272, -250, -228]) { const p = mid(z); C.tree(p[0], p[1], 0.95, true); o.circle(p[0], p[1], 0.3); }
      // הולכי רגל לא הולכים בתוך הערוגה
      for (let i = W.paths.length - 1; i >= 0; i--) if (W.paths[i].pts.some((p) => p[1] > -345 && p[1] < -180 && Math.abs(p[0] - mid(p[1])[0]) < 1.7)) W.paths.splice(i, 1);
      // עצי צל בדשא, ערוגות פרחים עגולות משני צדי הרחבה
      for (let z = -334; z < -205; z += 13) if (away(z, 12, 8)) { const p = kp(SL, z, 10.6 + r()); if (C.free(p[0], p[1], 1.2)) { C.tree(p[0], p[1], 1.15 + r() * 0.35, false); o.circle(p[0], p[1], 0.42); } }
      for (const s of [-1, 1]) for (const [n, q] of [[11.2, 1], [17.2, 2]]) { const p = gp(GATE[0], s * 8.3, n); for (let k = 0; k < 9; k++) { const a = k * 0.698; bush(p[0] + Math.cos(a) * 1.15, p[1] + Math.sin(a) * 1.15, k % 3 ? q : 0, 0.55, 0.1); } o.circle(p[0], p[1], 1.6); }
      // פנסים לאורך השביל ובאי, עם הזרוע אל הכביש
      const lamp = (x, z, a) => { const L = [x, z, a]; C.tileAt(x, z).lamps.push(L); W.lamps.push(L); o.circle(x, z, 0.2); };
      for (const z of [-326, -302, -276, -250, -227, -207]) lamp(...kp(SL, z, 6.35), east);
      // ספסלים, פחים, אופניים ותחנות
      const seat = (g, x, n, side) => { const p = gp(g, x, n); C.tileAt(p[0], p[1]).bench.push([p[0], p[1], Math.atan2(-side * g.ux, -side * g.uz)]); o.circle(p[0], p[1], 0.5); };
      for (const s of [-1, 1]) { seat(GATE[0], s * 4.1, 12.4, s); seat(GATE[0], s * 4.1, 17.2, s); seat(GATE[1], s * 2.7, 12, s); }
      for (const p of [gp(GATE[0], 4.2, 14.8), gp(GATE[1], 2.8, 14)]) { C.tileAt(p[0], p[1]).bin.push([p[0], p[1], 0]); o.circle(p[0], p[1], 0.3); }
      for (let k = 0; k < 6; k++) { const p = kp(SL, -297 + k * 0.8, -3.5); fx('bike', p[0], p[1], east, k); o.circle(p[0], p[1], 0.36); }
      const stop = (L, z, w, name) => { const p = kp(L, z, w), a = w > 0 ? east : east + Math.PI, f = FR(p[0], p[1], Math.sin(a), Math.cos(a)), at = (x, n) => [f.x + f.ux * x + f.nx * n, f.z + f.uz * x + f.nz * n], q = at(-2.75, 2.35); W.busStops.push([p[0], p[1], 1]); fx('stop', p[0], p[1], a, W.busStops.length, { px: q[0], pz: q[1], name }); for (const x of [-1.7, -0.6, 0.5, 1.6]) o.circle(...at(x, -0.42), 0.42); o.circle(...at(2, 0.1), 0.4); o.circle(...q, 0.1); };
      stop(KW, -290, 7.45, 'בית חולים שניידר');
      stop(KE, -337, -7.45, 'מסוף שניידר');
      // חנייה בכביש השירות
      for (const [i, z] of [-296, -289.6, -283.2, -270.4, -264, -251, -244.6, -238.2].entries()) { const p = kp(SL, z, 3.25), t = C.tileAt(p[0], p[1]), c = []; for (const s of [1.6, -1.6]) c.push(W.addCircle(p[0] - 0.133 * s, p[1] + 0.991 * s, 1)); t.cars.push([p[0], p[1], Math.atan2(-0.135, 0.991), (i * 5 + 1) % 11, c[0], c[1], 0, 0]); }
      for (const [g, h, zz] of [[GATE[0], 4.75, [9.2, 19.4]], [GATE[1], 3.25, [8.9, 16.8]]]) o.pave(g, 0, h, 1, zz[1] + 9);
      for (const P of PAVE.pt.slice(0, 3)) { const a = P.pts[0], b = P.pts[P.pts.length - 1], q = P.w / 2; C.hard([a[0] - q, a[1], a[0] + q, a[1], b[0] + q, b[1], b[0] - q, b[1]]); }
    }
    // כדורי בטון צבעוניים חוסמים כניסת רכב לרחבות
    const BALL = ['#e2574c', '#f2b632', '#4f9fd8', '#6bb66a'].map(rgb), balls = [];
    for (const [g, h, zz] of [[GATE[0], 4.2, [9.2, 19.4]], [GATE[1], 2.8, [9, 16.6]]]) for (const n of zz) for (let x = -h; x <= h + 0.01; x += 1.4) { const p = gp(g, x, n); balls.push([p, g]); o.circle(p[0], p[1], 0.24); }
    o.step(() => {
      balls.forEach(([p, g], i) => plain(o.d, new T.IcosahedronGeometry(0.27, 2), FR(p[0], p[1], g.nx, g.nz), 0, 0.24, 0, BALL[i % 4]));
      // ערוגות עגולות בשפת אבן, ועציצי בטון גדולים
      for (const s of [-1, 1]) for (const n of [11.2, 17.2]) { const p = gp(GATE[0], s * 8.3, n), f = FR(p[0], p[1], 0, 1); plain(o.d, new T.CylinderGeometry(1.7, 1.74, 0.22, 22, 1, true), f, 0, 0.11, 0, st); plain(o.d, new T.RingGeometry(1.5, 1.7, 22).rotateX(-Math.PI / 2), f, 0, 0.22, 0, wh); plain(o.d, new T.CircleGeometry(1.5, 22).rotateX(-Math.PI / 2), f, 0, 0.16, 0, soil); }
    });
    // אבני שפה: כחול־לבן ליד החנייה, אפור בשאר
    const curb = (L, off, z0, z1, paint, skip) => { for (let z = z0, i = 0; z < z1; z += 1.5, i++) if (!skip || skip(z)) bx(o.d, fr(L, z + 0.75, off), 0, 0.07, 0, 1.47, 0.14, 0.2, paint && i % 2 ? bl : paint ? wh : st, 31); };
    o.step(() => { curb(SL, 4.42, -300, -234, true); curb(SL, 2.35, -331, -300, true, (z) => away(z, 5.8, 4.2)); curb(SL, 2.35, -234, -205, true, (z) => away(z, 5.8, 4.2)); curb(SL, -2.35, -329, -207, false, (z) => away(z, 5.2, 3.8)); });
    o.step(() => { curb(YM, -2.35, -350, -192, false, (z) => away(z, 5.8, 4.2)); curb(YM, 2.35, -350, -192, false, (z) => away(z, 5.8, 4.2)); });
    o.step(() => {
      // שפת הערוגה באי התנועה
      for (let z = -344; z < -222; z += 2) {
        if (Math.abs(z + 1 - pz[0]) < 4.4) continue;
        const a = xAt(KW, z + 1) + 4.5, b = xAt(KE, z + 1) - 4.5, f = FR((a + b) / 2, z + 1, -KN[0], -KN[1]);
        const h = bedW(z + 1); for (const s of [-1, 1]) bx(o.d, f, 0, 0.12, s * h, 2.03, 0.24, 0.12, st, 31);
        bx(o.d, f, 0, 0.16, 0, 2.03, 0.04, h * 2, soil, 8);
      }
    });
    // עמוד שילוט בכניסה, משני הצדדים
    o.step(() => {
      const g = GATE[0], p = gp(g, -7, 27.1), f = FR(p[0], p[1], 0, -1), q = FR(p[0], p[1], 0, 1), nv = rgb('#1c3f8f');
      bx(o.d, f, 0, 1.7, 0, 1.7, 3.1, 0.24, nv, 63); bx(o.d, f, 0, 0.08, 0, 2, 0.16, 0.5, st, 63); bx(o.d, f, 0, 3.28, 0, 1.7, 0.1, 0.26, rgb('#f2b632'), 63);
      for (const e of [f, q]) { const S = { bg: '#1c3f8f', fg: '#ffffff', border: '#1c3f8f', lit: true }; o.sign('מרכז שניידר', 1.6, 0.42, e, 0, 2.85, 0.13, S); o.sign('לרפואת ילדים', 1.6, 0.36, e, 0, 2.4, 0.13, S); o.sign('בניין האבן', 1.5, 0.3, e, 0, 1.75, 0.13, S); o.sign('בניין הזכוכית', 1.5, 0.3, e, 0, 1.35, 0.13, S); }
    });
    { const p = gp(GATE[0], -7, 27.1); o.circle(p[0], p[1], 0.85); }
  });

  // ================= הוד השרון: דרך רמתיים =================
  // המבנה נקרא מתצלום אוויר ומ־OpenStreetMap: רוחב האי והמסלולים, מעברי החציה, מקום כל תמר ועצי השדרה.
  // עד צומת הנשיאים — אי צר עם תמרים בין שני טורי פיקוסים; דרומה ממנו — שלושה נתיבים, נת״צ, אי מרוצף וערוגות, מדרכות רחבות ועצים צעירים.
  // המראה (פנסים ירוקים, אבן שפה שחור־לבן, גן הגיבורים) לפי צילומים מהרחוב (ויקישיתוף, Geagea, 2015).
  // RW — המסלול דרומה (מערבי), RE — צפונה (מזרחי). הנקודות מהמפה.
  const RW = [[381, -863], [387, -756], [393, -646], [401, -477], [402, -464], [416, -281], [423, -179], [428, -90], [437, 68], [440, 117], [441, 222], [440, 294], [438, 441], [434, 546], [434.4, 653], [433.2, 689.8], [431.2, 753.2], [428.9, 870.7], [428.6, 897.5], [429.5, 950.1], [429.9, 1004.9], [419.1, 1217.9], [418.4, 1267.3], [417.9, 1347.4], [415, 1540.9], [424.8, 1613.4], [432.2, 1649.3], [444.2, 1689.6], [463.9, 1738.1], [496, 1796.6], [561.7, 1901.5], [695.6, 2111.5], [715.1, 2144.6], [726.7, 2163.6], [882.7, 2406.2], [923.5, 2471], [1046.7, 2652.6], [1097.2, 2727.1]];
  const RE = [[393, -863], [400, -742], [407, -606], [412, -521], [414, -477], [415, -463], [422, -336], [427, -258], [431, -177], [436, -116], [439, -61], [442, -21], [452, 112], [452, 186], [451, 296], [450, 377], [448, 503], [446, 546], [443, 719.4], [440.1, 875], [439.6, 976.7], [437.9, 1086.3], [432.8, 1243.7], [429.9, 1424.5], [429.4, 1475.9], [430.3, 1528.5], [434, 1563.7], [447.9, 1640.4], [452, 1657.8], [464.8, 1689.9], [483.4, 1735.7], [513.1, 1790.9], [563.3, 1877.4], [586.4, 1914], [667.2, 2038.9], [719, 2119.1], [785.2, 2221.6], [866.2, 2346.9], [887.6, 2377.7], [936.7, 2447.6], [984, 2522.4], [1015.9, 2571.2], [1089.8, 2681.6]];
  const onL = (L, z) => { let i = 0; while (i < L.length - 2 && z > L[i + 1][1]) i++; const [a, b] = [L[i], L[i + 1]], t = (z - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * t; };
  // חצי רוחב האי, ורוחב כל מסלול (e: ‎-1 מערב, 1 מזרח) — מהתצלום
  const ISL = [[1.35, -863], [1.35, -480], [1.3, -90], [1.3, 620], [1.5, 720], [1.6, 860], [2.3, 960], [2.4, 1150], [3, 1225], [1.7, 1262], [1.9, 1400], [2.6, 1550], [2.3, 1780], [3.1, 1850], [2.6, 1905], [4, 1970], [4.2, 2100], [2.5, 2165], [1.9, 2300], [1.9, 2440]];
  const rIsl = (z) => { const q = G.clamp(z, -863, 2440); return onL(ISL, q); };
  const RCUT = { '-1': [-90, 689.8], 1: [-116, 186] }, rWd = (z, e) => (z < RCUT[e][0] ? 7.6 : z < RCUT[e][1] ? 8.4 : 9.8);
  const RS0 = (z) => { const f = (q) => (onL(RW, q) + onL(RE, q)) / 2, q = (f(z + 3) - f(z - 3)) / 6, c = 1 / Math.hypot(1, q); return { x: f(z), z, c, dx: q * c, dz: c, hw: ((onL(RE, z) - onL(RW, z)) / 2) * c }; };
  const rOff = (m, e) => { const t = G.clamp((m.z - 2470) / 110, 0, 1), o = rIsl(m.z) + rWd(m.z, e) / 2; return o + (Math.max(o, m.hw) - o) * t; };
  // m — חתך הרחוב: c כמה z בכל מטר לאורך; h חצי האי; w/e — מרכז כל מסלול; wo/eo — אבן השפה החיצונית
  const RS = (z) => { const m = RS0(z); m.w = rOff(m, -1); m.e = rOff(m, 1); m.wo = m.w + rWd(z, -1) / 2; m.eo = m.e + rWd(z, 1) / 2; m.h = Math.min(m.w - rWd(z, -1) / 2, m.e - rWd(z, 1) / 2); return m; };
  const rp = (m, off, along) => [m.x + m.dz * off + m.dx * (along || 0), m.z - m.dx * off + m.dz * (along || 0)];
  // js/city.js: מזיז את נקודות שני המסלולים לחתך האמיתי, וחותך אותם היכן שהרוחב משתנה
  const ramMove = (x, z, e) => { const a = RS0(z), m = RS0(z + a.dx * e * a.hw); return rp(m, e * rOff(m, e)); };
  const ramCut = (raw, pts, e) => { const out = []; let cur = [pts[0]], w = null; for (let i = 1; i < pts.length; i++) { const q = rWd((raw[i - 1][1] + raw[i][1]) / 2, e); if (w !== null && q !== w) { out.push([cur, w]); cur = [pts[i - 1]]; } w = q; cur.push(pts[i]); } out.push([cur, w]); return out; };
  // מעברי חציה אמיתיים
  const CROSS = [-478, -74, 487, 562, 711.7, 735, 866, 891.6, 1229, 1253, 1787, 1809, 1893.7, 1910.8, 2122.7, 2147, 2426.5];
  const RAMZ = []; // [x, z, כיוון נסיעה dx, dz] — לקווי העצירה של התנועה
  MARK.hod = [];
  for (const z of CROSS) {
    const m = RS(z);
    for (const e of [-1, 1]) {
      const o = e * (e < 0 ? m.w : m.e), hw = rWd(z, e) / 2, u = -e; // מערב נוסע דרומה (z גדל)
      for (let n = -hw + 0.5; n < hw - 0.2; n += 1) MARK.hod.push({ w: 0.5, pts: [rp(m, o + n, -1.9), rp(m, o + n, 1.9)] });
      MARK.hod.push({ w: 0.42, pts: [rp(m, o - hw + 0.35, -u * 3.1), rp(m, o + hw - 0.35, -u * 3.1)] });
      const c = rp(m, o); RAMZ.push([c[0], c[1], m.dx * u, m.dz * u]);
      // חצים בנתיבים לפני המעבר
      const k = hw > 4.25 || (e > 0 && hw > 4) ? 3 : 2;
      for (let i = 0; i < k; i++) { const l = o + (hw * 2 * (i + 0.5)) / k - hw, at = (d, s) => rp(m, l + (s || 0), -u * d); MARK.hod.push({ w: 0.16, pts: [at(12.4), at(9.4)] }, { w: 0.18, pts: [at(9.9, -0.45), at(8.9)] }, { w: 0.18, pts: [at(9.9, 0.45), at(8.9)] }); }
    }
  }
  // תחנות האוטובוס האמיתיות: [z, צד]
  const RSTOP = [[-557.6, 1], [-397.7, -1], [43.8, -1], [79.2, 1], [419.9, 1], [642.7, -1], [823.3, -1], [855, 1], [1179.5, 1], [1326, -1], [1840, 1], [1958, -1], [2081, 1], [2224, -1]];
  const GARDEN = [-404, -360];
  const ramX = (z) => { const m = RS(z); return m.x + m.eo / m.c; };
  // התמרים שבאי, אחד אחד (z), והפיקוסים הגדולים של שתי המדרכות [z, גודל]
  const PALMS = [-639, -630, -611, -594, -424, -407, -393, -376, -364, -349, -336, -317, -301, -285, -270, -247, -237, -221, -191, -175, -131, ...((L) => { for (const [a, b, s] of [[139, 700, 23], [772, 1000, 21], [1010, 1215, 19], [1270, 1770, 22], [1930, 2110, 21], [2160, 2415, 14]]) for (let z = a, i = 0; z < b; z += s, i++) L.push(z + (i % 3) * 1.7); return L; })([])];
  const FIC = { '-1': [[-630, 2], [-617, 2.1], [-605, 1.8], [-579, 1.9], [-549, 2], [-536, 1.7], [-385, 1.9], [-367, 1.9], [-349, 1.8], [-332, 1.7], [-299, 2.1], [-286, 1.8], [-228, 1.9], [-207, 2], [-196, 1.8], [-186, 1.8], [-168, 1.2], [-160, 1.2]], 1: [[-624, 2], [-612, 1.7], [-598, 1.2], [-578, 1.2], [-549, 1.2], [-517, 1.6], [-488, 1.2], [-455, 1.7], [-433, 1.9], [-346, 1.7], [-327, 1.6], [-307, 1.8], [-289, 1.6], [-271, 2.2], [-256, 1.8], [-238, 1.7], [-213, 2.1], [-198, 2]] };
  // שורת התמרים של נווה נאמן, מזרחית לכביש
  const EPALM = [[489, 1751], [501, 1765], [508, 1778], [518, 1795], [526, 1806], [639, 1934], [655, 1964], [666, 1977], [675, 1990], [690, 2013], [694, 2024], [703, 2034], [732, 2058], [753, 2116], [760, 2130], [772, 2150], [785, 2184], [789, 2193], [798, 2206], [810, 2235], [831, 2254], [841, 2271]];
  const planted = new Set(); // עצים שבאמת נשתלו: רק להם יש אגן במדרכה
  const ramS = (z0, z1) => site('hod', 'ram' + z0, RS((z0 + z1) / 2).x, (z0 + z1) / 2, 75, (o) => {
    const C = o.C, W = C.W, dry = !!o.palm, r = G.rng(6100 + z0), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const GREEN = rgb('#2c6a55'), SOIL = rgb('#5b4130'), GREY = rgb('#6f767b'), BRICK = rgb('#93614c'), SLAB = rgb('#b5aa95'), MULCH = rgb('#5a4433'), PEB = rgb('#a39c8f'), TUFF = rgb('#7d4b3a'), gaps = CROSS.map((z) => [z, 2.5]);
    for (const q of W.roadList) {
      if (q.split || q.cls === 'path') continue;
      for (let i = 1; i < q.pts.length; i++) {
        const [ax, az] = q.pts[i - 1], [bx, bz] = q.pts[i];
        if (Math.max(az, bz) < z0 - 30 || Math.min(az, bz) > z1 + 30) continue;
        const sa = ax - RS0(az).x, sb = bx - RS0(bz).x;
        if (sa * sb <= 0 && sa !== sb) gaps.push([az + ((bz - az) * sa) / (sa - sb), q.w / 2 + 5.5]);
        else for (const p of [q.pts[i - 1], q.pts[i]]) if (p[1] > z0 - 30 && p[1] < z1 + 30) { const m = RS(p[1]); if (Math.abs(p[0] - m.x) * m.c < m.h + 0.6) gaps.push([p[1], q.w / 2 + 2]); }
      }
    }
    const open = (z, k) => gaps.some((g) => Math.abs(z - g[0]) < g[1] + (k || 0));
    const NORTH = (z) => z < -100, inR = (z) => z >= z0 && z < z1, palms = PALMS.filter(inR).filter((z) => !open(z, 1)).map(RS), posts = [];
    // פנסים באי: בצפון בין התמרים, בדרום במרווח קבוע
    for (let z = z0 + 14; z < z1; z += NORTH(z) ? 34 : 32) if (!open(z, 1.2) && !PALMS.some((p) => Math.abs(p - z) < 3.5)) posts.push(RS(z)); else if (!open(z + 5, 1.2) && inR(z + 5)) posts.push(RS(z + 5));
    // רצועות האי: [z, אורך, סוג] 0 צמחייה נמוכה · 1 ריצוף אדום · 2 ערוגה · 3 משטח בטון
    const cells = [];
    for (let z = z0, k = Math.round(z0 / 16); z < z1 - 0.1; k++) { const L = Math.min(z1 - z, 16); if (z > 940) { cells.push([z, Math.min(L, 13.2), 2]); if (L > 13.2) cells.push([z + 13.2, L - 13.2, 3]); } else cells.push([z, L, NORTH(z) ? 0 : z >= 128 ? 4 : 1]); z += L; }
    const runs = [];
    for (const [z, L, k] of cells) { let a = null; for (let q = z; q <= z + L + 0.01; q += 0.4) { const ok = q <= z + L - 0.2 && !open(q, 0.3); if (ok && a === null) a = q; if (!ok && a !== null) { if (q - a > 0.8) runs.push([a, Math.min(q, z + L), k]); a = null; } } if (a !== null) runs.push([a, z + L, k]); }
    if (dry) {
      const bush = (p, k, sc, y) => { const t = C.tileAt(p[0], p[1]); (t.xb || (t.xb = [])).push([k, p[0], p[1], r() * 6.28, sc, y || 0]); };
      // פעם אחת לכל הרחוב, לפני השתילה: שום עץ ישן לא נשאר על הכביש או על האי
      if (z0 === -640) for (let z = -636; z < 2560; z += 3) { const m = RS(z); C.clearZone(m.x, m.z, m.h + 1, true); for (const e of [-1, 1]) { const p = rp(m, e * (e < 0 ? m.w : m.e)); C.clearZone(p[0], p[1], rWd(z, e) / 2 + 0.2, true); } }
      const st = few ? 1.8 : 0.75;
      for (const [a, b, k] of runs) {
        if (k === 0) for (let z = a + 0.6; z < b - 0.4; z += st) { if (r() < 0.12) continue; const m = RS(z); const np = PALMS.reduce((q, p) => Math.min(q, Math.abs(p - z)), 99); if (np < 1.1) continue; bush(rp(m, (r() - 0.5) * 0.5), np < 4.5 ? (r() < 0.45 ? 2 : 1) : r() < 0.2 ? 1 : 0, np < 4.5 ? 0.34 + r() * 0.1 : 0.5 + r() * 0.16, 0.1); }
        if (k === 4) for (let z = a + 1.2; z < b - 0.8; z += st * 2.2) { const m = RS(z); if (palms.some((p) => Math.abs(p.z - z) < 1.3) || r() < 0.3) continue; bush(rp(m, (r() - 0.5) * 0.8), r() < 0.6 ? 1 : 0, 0.42 + r() * 0.2, 0.08); }
        if (k === 2) for (let z = a + 0.8; z < b - 0.6; z += st * 1.5) { const m = RS(z), n = Math.max(1, Math.round((m.h * 2 - 0.9) / 1.3)); for (let i = 0; i < n; i++) if (r() < 0.8) bush(rp(m, (((i + 0.5) / n) * 2 - 1) * (m.h - 0.6), (r() - 0.5) * 0.8), r() < 0.22 ? 1 : r() < 0.18 ? 2 : 0, 0.52 + r() * 0.26, 0.08); }
        for (let z = a + 1; z < b; z += 4) { const m = RS(z), p = rp(m, 0); C.hard([rp(m, -m.h, -2), rp(m, m.h, -2), rp(m, m.h, 2), rp(m, -m.h, 2)].flat()); void p; }
      }
      for (const m of palms) { C.tree(m.x, m.z, (m.z > 128 ? 1.62 : 1.4) + r() * 0.25, true); o.circle(m.x, m.z, 0.35); }
      // עמוד כפול: אור אמיתי בקצה של כל זרוע [x, z, כיוון, אורך זרוע, גובה]
      for (const m of posts) { const nh = NORTH(m.z) || m.z > 128; for (const s of [-1, 1]) { const p = rp(m, s); W.lamps.push([m.x, m.z, Math.atan2(p[0] - m.x, p[1] - m.z), nh ? 2.8 : 2.5, nh ? 8.2 : 10]); } o.circle(m.x, m.z, 0.16); }
      // עצי השדרה
      const atStop = (p) => (W.busStops || []).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 4.6);
      for (const e of [-1, 1]) {
        for (const [z, s] of FIC[e]) if (inR(z)) { const m = RS(z), p = rp(m, e * ((e < 0 ? m.wo : m.eo) + 1.15)); C.clearZone(p[0], p[1], 5.5, true); if (!C.free(p[0], p[1], 0.5) || atStop(p)) continue; C.tree(p[0], p[1], s, false); planted.add(e + ':' + z); o.circle(p[0], p[1], 0.42); }
      }
      // דרומה: טור עצים צעירים על המדרכה הרחבה, צפוף במערב ודליל במזרח
      for (let z = z0 + 4; z < z1; z += few ? 14 : 9.5) for (const e of [-1, 1]) {
        if (z < (e < 0 ? 640 : 140) || z > 2440 || (e > 0 && Math.round(z / 9.5) % 3)) continue;
        const m = RS(z), p = rp(m, e * ((e < 0 ? m.wo : m.eo) + 1.2));
        if (!C.free(p[0], p[1], 0.7) || atStop(p) || W.nearestRoad(p[0], p[1], 20, (q) => !q.rd.split && q.rd.cls !== 'path' && true)?.d < 8) continue;
        C.clearZone(p[0], p[1], 3, true); C.tree(p[0], p[1], 0.62 + r() * 0.16, false); o.circle(p[0], p[1], 0.18);
      }
      for (const [x, z] of EPALM) if (inR(z) && C.free(x, z, 0.8)) { C.clearZone(x, z, 3.5, true); C.tree(x, z, 1.3 + r() * 0.3, true); o.circle(x, z, 0.35); }
      return;
    }
    const F = FR(0, 0, 0, 1);
    o.step(() => {
      // משטח האי
      for (const [a, b, k] of runs) {
        const st = k === 1 ? 2 : k === 3 ? 1.4 : 3.3, y = k === 0 || k === 2 || k === 4 ? 0.115 : 0.15;
        for (let z = a, i = 0; z < b - 0.05; z += st, i++) {
          const m = RS(z), n = RS(Math.min(b, z + st)), cut = 0.22;
          const A = rp(m, -m.h + cut), B = rp(m, m.h - cut), D = rp(n, n.h - cut), E = rp(n, -n.h + cut);
          // ריצוף משתלב אדמדם, משטחי בטון או אדמת ערוגה — עם מרקם אמיתי
          flat(o.w, [A, B, D, E], y, k === 1 ? mul(BRICK, 0.94 + 0.08 * (i % 2)) : k === 3 ? SLAB : k === 4 ? (((z * 7) | 0) % 5 ? PEB : TUFF) : MULCH, k === 1 ? ASHLAR : k === 3 ? CONC : ROUGH);
          if (k === 1 && i % 4 === 0) { const f = FR((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, m.dx, m.dz); bx(o.d, f, 0, y + 0.005, 0, m.h * 2 - cut * 2, 0.03, 0.22, SLAB, 63); }
        }
      }
      for (const m of palms) {
        // חלוקי נחל בהירים סביב כל דקל, כמו בצילומים
        plain(o.d, new T.CylinderGeometry(1.02, 1.06, 0.1, 16), FR(m.x, m.z, 0, 1), 0, 0.12, 0, rgb('#bdb7aa'));
        const peb = new T.IcosahedronGeometry(0.1, 0).scale(1.2, 0.6, 1);
        for (let i = 0; i < (few ? 14 : 46); i++) { const a = r() * TAU, q = 0.36 + r() * 0.62, t = 0.78 + r() * 0.2; plain(o.d, peb, FR(m.x + Math.sin(a) * q, m.z + Math.cos(a) * q, Math.sin(a * 3), Math.cos(a * 3)), 0, 0.18, 0, [t, t * 0.98, t * 0.93]); }
      }
      // אגני עצים במדרכה
      if (!few) for (const e of [-1, 1]) for (const [z, s] of FIC[e]) if (inR(z) && s > 1.3 && planted.has(e + ':' + z)) { const m = RS(z), p = rp(m, e * ((e < 0 ? m.wo : m.eo) + 1.15)), f = FR(p[0], p[1], m.dz, -m.dx); bx(o.d, f, 0, 0.1, 0, 1.5, 0.05, 1.5, SOIL, 8); for (const q of [-0.78, 0.78]) { bx(o.d, f, q, 0.11, 0, 0.1, 0.08, 1.66, SLAB, 63); bx(o.d, f, 0, 0.11, q, 1.66, 0.08, 0.1, SLAB, 63); } }
    });
    o.step(() => {
      const arm = new T.TubeGeometry(new T.CubicBezierCurve3(new T.Vector3(0, 0, 0), new T.Vector3(0.5, -0.35, 0), new T.Vector3(1.2, 0.35, 0), new T.Vector3(2.5, 0.25, 0)), 10, 0.055, 6), arm2 = arm.clone().rotateY(Math.PI);
      for (const m of posts) {
        const f = FR(m.x, m.z, m.dx, m.dz), north = NORTH(m.z) || m.z > 128, H = north ? 8.4 : 10, col = north ? GREEN : GREY, R0 = north ? 2.8 : 2.5;
        plain(o.d, new T.CylinderGeometry(0.07, 0.11, H, 10), f, 0, H / 2, 0, col); plain(o.d, new T.CylinderGeometry(0.2, north ? 0.3 : 0.24, north ? 0.7 : 0.35, 10), f, 0, north ? 0.4 : 0.25, 0, col);
        if (north) { plain(o.d, arm, f, 0, 8, 0, col); plain(o.d, arm2, f, 0, 8, 0, col); } else for (const s of [-1, 1]) rod(o.d, [m.x, H - 0.25, m.z], [rp(m, s * 2.2)[0], H + 0.1, rp(m, s * 2.2)[1]], 0.05, col, 6);
        for (const s of [-1, 1]) { const p = rp(m, s * R0), g = rp(m, s * 3.4), y = north ? 8.27 : H + 0.12; bx(o.d, f, s * R0, y, 0, 0.85, 0.12, 0.3, col, 63); o.bulbs.push([p[0], y - 0.1, p[1], 0.8]); o.glow.push([g[0], 0.13, g[1], north ? 0.95 : 1.15, tint.warm]); }
      }
    });
    o.step(() => {
      // גדר בטיחות ירוקה בשפת המדרכה משני צדי מעבר חציה
      const pole = new T.CylinderGeometry(0.045, 0.045, 1.05, 7);
      for (const c of CROSS) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) {
        const m = RS(c + s * (3.2 + (k + 0.5) * 2.05) * RS(c).c);
        if (!inR(m.z)) continue;
        if (open(m.z, 1)) break;
        for (const e of [-1, 1]) {
          const p = rp(m, e * ((e < 0 ? m.wo : m.eo) + 0.42)), f = FR(p[0], p[1], m.dz * e, -m.dx * e);
          if (W.roadList.some((q) => !q.split && q.cls !== 'path' && q.pts.some((v, j) => { if (!j) return false; const u = q.pts[j - 1], ex = v[0] - u[0], ez = v[1] - u[1], t = G.clamp(((p[0] - u[0]) * ex + (p[1] - u[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1); return Math.hypot(p[0] - u[0] - ex * t, p[1] - u[1] - ez * t) < q.w / 2 + 2.5; }))) continue;
          plain(o.d, pole, f, -0.98, 0.55, 0, GREEN); plain(o.d, pole, f, 0.98, 0.55, 0, GREEN);
          for (const y of [0.98, 0.42]) bx(o.d, f, 0, y, 0, 1.8, 0.045, 0.045, GREEN, 63);
          for (const q of [-1, 1]) bx(o.d, f, q * 0.88, 0.7, 0, 0.045, 0.56, 0.045, GREEN, 63);
        }
      }
    });
  });
  const RAMK = [];
  for (let z = -640; z < 2640; z += 80) { ramS(z, z + 80); RAMK.push('ram' + z); }
  // ---------- פרטים מצילומי הרחוב: עמודי חשמל וחוטים במערב, פנסי כדור טורקיז ואבני חסימה במזרח, דוכן פיס וביתן מוניות ----------
  const POLE = {}, poleZ = [];
  for (let z = -618; z < -100; z += 37) poleZ.push(z);
  for (let z = 139; z < 700; z += 37) poleZ.push(z);
  const RDET = [];
  for (let z0 = -640; z0 < 720; z0 += 80) {
    RDET.push('rdet' + z0);
    site('hod', 'rdet' + z0, RS(z0 + 40).x, z0 + 40, 75, (o) => {
      const C = o.C, W = C.W, dry = !!o.palm, inR = (z) => z >= z0 && z < z0 + 80, few = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      const TEAL = rgb('#4f9c96'), IRON = rgb('#7d8486'), CON = rgb('#a39e94'), ROCK = rgb('#c2b8a6'), key = 'k' + z0;
      if (dry) {
        const clearOf = (x, z, r, d) => C.free(x, z, r) && !(W.busStops || []).some((q) => Math.hypot(q[0] - x, q[1] - z) < 4) && !(W.shops || []).some((q) => Math.hypot(q.x - x, q.z - z) < 1.6) && !((q) => q && q.d < q.seg.w / 2 + (d || 1.3))(W.nearestRoad(x, z, 24, (q) => q.cls !== 'path'));
        const spot = (z, e, off, r, span) => { for (let k = 0; k < span; k++) { const q = z + (k & 1 ? 1 : -1) * ((k + 1) >> 1), m = RS(q), p = rp(m, e * ((e < 0 ? m.wo : m.eo) + off)); if (clearOf(p[0], p[1], r, Math.min(1.3, off - 0.25))) { o.circle(p[0], p[1], r); return [p[0], p[1], m]; } } return null; };
        const S = (POLE[key] = { poles: [], teal: [], rock: [], lotto: null, taxi: null });
        for (const z of poleZ) if (inR(z)) { const p = spot(z, -1, 3.1, 0.45, 17); if (p) S.poles.push([p[0], p[1], poleZ.indexOf(z)]); }
        for (let z = -92; z < 135; z += 23) if (inR(z)) { const p = spot(z, 1, 1.1, 0.18, 9); if (p) S.teal.push(p); }
        for (const [a, b] of [[-62, -22], [-86, -74], [92, 104]]) for (let z = a; z < b; z += 2.3) if (inR(z)) { const m = RS(z), p = rp(m, m.eo + 0.75); if (clearOf(p[0], p[1], 0.24, 0.5)) { o.circle(p[0], p[1], 0.24); S.rock.push(p); } }
        if (inR(-228)) S.lotto = spot(-228, 1, 7.2, 1.25, 11);
        if (inR(14)) S.taxi = spot(18, 1, 4.6, 1.5, 15);
        return;
      }
      const S = POLE[key];
      if (!S) return;
      const top = (p) => [p[0], p[2] % 2 ? 9.3 : 10.2, p[1]];
      o.step(() => {
        for (const p of S.poles) {
          const [x, z, i] = p, m = RS(z), f = FR(x, z, m.dx, m.dz), H = i % 2 ? 9.6 : 10.6;
          if (i % 2) { plain(o.d, new T.CylinderGeometry(0.1, 0.17, H, 8), f, 0, H / 2, 0, CON); bx(o.d, f, 0, 0.12, 0, 0.6, 0.24, 0.6, CON, 31); }
          else {
            // עמוד סורג מפלדה, עם שנאי באחדים
            const w0 = 0.42, w1 = 0.16, at2 = (sx, sz, y) => { const w = w0 + (w1 - w0) * (y / H); return [x + f.ux * sx * w + f.nx * sz * w, y, z + f.uz * sx * w + f.nz * sz * w]; }, C4 = [[1, 1], [1, -1], [-1, -1], [-1, 1]], n = few ? 6 : 10;
            for (const c of C4) rod(o.d, at2(...c, 0), at2(...c, H), 0.04, IRON, 4);
            for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) rod(o.d, at2(...C4[(j + k) % 2 ? j : (j + 1) % 4], (k * H) / n), at2(...C4[(j + k) % 2 ? (j + 1) % 4 : j], ((k + 1) * H) / n), 0.02, IRON, 3);
            bx(o.d, f, 0, 0.1, 0, 1.15, 0.2, 1.15, CON, 31);
            if (i % 4 === 0) { bx(o.d, f, 0, 6.4, 0.75, 1.3, 1.15, 0.8, rgb('#8d9698'), 63); for (const q of [-0.4, 0, 0.4]) plain(o.d, new T.CylinderGeometry(0.06, 0.09, 0.34, 7), f, q, 7.14, 0.75, rgb('#6a4a35')); bx(o.d, f, 0, 5.75, 0.45, 1.6, 0.12, 1.5, IRON, 63); }
          }
          bx(o.d, f, 0, H - 0.35, 0, 1.9, 0.1, 0.12, IRON, 63);
          for (const q of [-0.85, -0.3, 0.3, 0.85]) plain(o.d, new T.CylinderGeometry(0.035, 0.055, 0.2, 6), f, q, H - 0.2, 0, rgb('#5b3d2c'));
        }
      });
      o.step(() => {
        // ארבעה חוטים מתוחים אל העמוד הבא
        for (const p of S.poles) {
          const nx = Object.values(POLE).flatMap((q) => q.poles).find((q) => q[2] === p[2] + 1);
          if (!nx || Math.abs(nx[1] - p[1]) > 75) continue;
          const m = RS(p[1]), n = few ? 5 : 9, A = top(p), B = top(nx), WR = rgb('#2b2d30');
          for (const q of [-0.85, -0.3, 0.3, 0.85]) {
            const P = (t) => [A[0] + (B[0] - A[0]) * t + m.dz * q, A[1] + (B[1] - A[1]) * t - Math.sin(Math.PI * t) * 0.75, A[2] + (B[2] - A[2]) * t - m.dx * q];
            for (let i = 0; i < n; i++) rod(o.d, P(i / n), P((i + 1) / n), 0.014, WR, 3);
          }
        }
        for (const [x, z] of S.teal) {
          const m = RS(z), f = FR(x, z, m.dx, m.dz);
          plain(o.d, new T.CylinderGeometry(0.055, 0.085, 3.9, 9), f, 0, 1.95, 0, TEAL); plain(o.d, new T.CylinderGeometry(0.13, 0.17, 0.5, 9), f, 0, 0.3, 0, TEAL); plain(o.d, new T.CylinderGeometry(0.1, 0.1, 0.1, 9), f, 0, 1.25, 0, TEAL); bx(o.d, f, 0, 3.82, 0, 0.9, 0.07, 0.07, TEAL, 63);
          for (const s of [-1, 1]) { plain(o.d, new T.SphereGeometry(0.27, 10, 6, 0, TAU, 0, Math.PI / 2), f, s * 0.48, 3.78, 0, TEAL); plain(o.d, new T.SphereGeometry(0.255, 10, 6, 0, TAU, Math.PI / 2, Math.PI / 2), f, s * 0.48, 3.78, 0, rgb('#e6dcc0')); o.bulbs.push([f.x + f.ux * s * 0.48, 3.62, f.z + f.uz * s * 0.48, 0.8]); }
          o.glow.push([x, 0.13, z, 0.6, tint.warm]);
        }
        const rock = new T.SphereGeometry(0.24, 9, 7).scale(1, 1.5, 1);
        for (const [x, z] of S.rock) plain(o.d, rock, FR(x, z, 0, 1), 0, 0.26, 0, ROCK);
      });
      o.step(() => {
        if (S.lotto) {
          // דוכן הפיס המשושה שברחבה, כתום־כחול
          const [x, z, m] = S.lotto, f = FR(x, z, -m.dz, m.dx), OR = rgb('#e2662a'), BL2 = rgb('#23479a');
          plain(o.d, new T.CylinderGeometry(1.12, 1.02, 1.0, 6), f, 0, 0.55, 0, OR); plain(o.d, new T.CylinderGeometry(1.14, 1.14, 0.08, 6), f, 0, 1.08, 0, rgb('#d9dcdd')); plain(o.d, new T.CylinderGeometry(1.05, 1.05, 1.1, 6), f, 0, 1.65, 0, rgb('#33424f'));
          plain(o.d, new T.CylinderGeometry(1.45, 1.6, 0.26, 6), f, 0, 2.3, 0, BL2); plain(o.d, new T.CylinderGeometry(1.0, 1.1, 0.62, 6), f, 0, 2.72, 0, rgb('#f2f2ee'));
          for (const s of [1, -1]) o.sign('פיס', 0.95, 0.44, FR(x, z, f.nx * s, f.nz * s), 0, 2.72, 1.0, { bg: '#f4f4f0', fg: '#23479a', border: '#e2662a', lit: true });
          [['#f2c12e', -0.5], ['#4a3a86', 0], ['#23479a', 0.5]].forEach(([c, q]) => plain(o.d, new T.SphereGeometry(0.27, 10, 8), f, q, 3.24, 0, rgb(c)));
        }
        if (S.taxi) {
          // ביתן תחנת המוניות
          const [x, z, m] = S.taxi, f = FR(x, z, -m.dz, m.dx), WH = rgb('#efeee8');
          bx(o.d, f, 0, 1.25, 0, 2.3, 2.5, 1.9, WH, 63); bx(o.d, f, 0, 2.56, 0, 2.7, 0.14, 2.3, rgb('#cfcdc6'), 63); bx(o.d, f, 0, 0.08, 0, 2.5, 0.16, 2.1, rgb('#a9a49a'), 63);
          bx(o.d, f, 0.05, 1.5, 0.97, 1.5, 1.0, 0.05, rgb('#2d3a44'), 63); for (let k = -4; k < 5; k++) bx(o.d, f, 0.05 + k * 0.17, 1.5, 1.01, 0.03, 1.0, 0.03, rgb('#b9bdbf'), 15);
          bx(o.d, f, 0, 3.05, 0.2, 2.36, 0.86, 0.16, rgb('#1d3f8a'), 63);
          for (const s of [1, -1]) o.sign('מוניות רמתיים', 2.3, 0.78, FR(x + f.nx * 0.2, z + f.nz * 0.2, f.nx * s, f.nz * s), 0, 3.05, 0.09, { bg: '#1d3f8a', fg: '#ffe04a', border: '#ffe04a', lit: true });
        }
      });
    });
  }
  // ---------- דרומה עד שרונים: גדרות, חומות אבן, ברושים, שדרות קשתות, שילוט — לפי צילומי רחוב (2018–2019) ----------
  // קטעים: [מ־z, עד z, צד (‎-1 מערב, 1 מזרח), גובה חומת האבן, מה מעליה, מרחק מאבן השפה]
  const WALLS = [
    [143, 180, 1, 1.45, 'wood', 4.6], [184, 246, 1, 1.2, null, 4.6], [262, 312, 1, 0.45, 'panel', 4.6], [496, 548, 1, 0.5, 'hedge', 4.6], [548, 592, 1, 0.6, 'picket', 4.4], [612, 700, 1, 1.05, 'post', 4.4], [748, 850, 1, 0.9, 'post', 4.4], [872, 1066, 1, 0, 'wire', 4.6], [1286, 1440, 1, 0, 'wire', 4.6], [1448, 1552, 1, 0.8, 'mesh', 4.6],
    [128, 188, -1, 0.7, null, 4.4], [412, 470, -1, 0.55, 'hedge', 4.4], [474, 484, -1, 0.7, 'picket', 4.4], [534, 552, -1, 0.7, 'picket', 4.4], [572, 700, -1, 1.35, null, 4.4], [760, 860, -1, 0, 'wire', 4.8], [1290, 1420, -1, 0, 'wire', 5], [1862, 1892, -1, 0, 'wire', 7],
  ];
  // ברושים: [מ־z, עד z, צד, מרווח, מרחק מאבן השפה, גובה]
  const CYP = [[470, 496, 1, 2.6, 7.6, 9], [642, 676, -1, 5.5, 7, 13], [1076, 1222, 1, 4.6, 6.6, 11], [1000, 1060, -1, 11, 8.4, 7]];
  const TOTEM = { 214: 'שבת שלום', 330: 'רחוב נקי מתחיל בנו', 610: 'נוסעים בזהירות', 962: 'ברוכים הבאים', 1330: 'שבוע הספר', 1662: 'חוג ילדים והורים', 2190: 'שוק איכרים', 2330: 'שבת שלום' };
  // שדרת קשתות לפני חנויות: [x, z של הבניין, צד, גובה, צבע, שלטים [שם, רקע, אותיות]]
  const ARCADE = [
    [412, 244, 1, 4.9, '#e6e1d5', [['בנק הדרך', '#2f3033', '#ff9a3c'], ['בנק הדרך', '#2f3033', '#ff9a3c'], ['משרד רמתיים', '#e9e4d8', '#33414c']]],
    [403, 313, 1, 4.9, '#dcd7ca', [['נדל״ן הפינה', '#2a2a2c', '#e8d9a8'], ['עורכי דין', '#4a463e', '#f1e7d2']]],
    [481, 436, -1, 4.9, '#dfd6c4', [['פארם הדקלים', '#f1efe8', '#c8202c'], ['מינימרקט הדקלים', '#b3271e', '#ffffff'], ['קפה הפיקוס', '#3d4a3c', '#f4e7c8'], ['מספרת הדקלים', '#24302c', '#ffffff']]],
    [483, 471, -1, 4.9, '#e1d9c8', [['מאפיית הדקלים', '#8a4a22', '#ffe9b8'], ['גריל הדקלים', '#17181a', '#f2c12e'], ['פרחי הדקלים', '#7a3a94', '#ffffff']]],
  ];
  const SOUTHK = [], SW = {};
  for (let z0 = 120; z0 < 2440; z0 += 80) {
    SOUTHK.push('south' + z0);
    site('hod', 'south' + z0, RS(z0 + 40).x, z0 + 40, 80, (o) => {
      const C = o.C, W = C.W, dry = !!o.palm, few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, r = G.rng(8800 + z0), inR = (z) => z >= z0 && z < z0 + 80;
      const side = (z, e, off) => { const m = RS(z); return rp(m, e * ((e < 0 ? m.wo : m.eo) + off)); };
      if (dry) {
        const S = (SW[z0] = { wall: [], cyp: [], arc: [], tot: [] }), stop = (p, d) => (W.busStops || []).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < d);
        const clear = (p, k) => { const q = W.nearestRoad(p[0], p[1], 26, (n) => n.cls !== 'path'), w = W.nearestRoad(p[0], p[1], 8, (n) => n.cls === 'path'); return C.free(p[0], p[1], 0.2) && !(q && q.d < q.seg.w / 2 + k) && !(w && w.d < 1.5) && !stop(p, 3.6) && !(W.shops || []).some((n) => Math.hypot(n.x - p[0], n.z - p[1]) < 10) && !(W.shopDoors || []).some((n) => Math.hypot(n.x - p[0], n.z - p[1]) < 11); };
        WALLS.forEach(([a, b, e, h, top, off], wi) => {
          for (let z = a; z < b - 0.1; z += 2.5) {
            if (!inR(z)) continue;
            const A = side(z, e, off), B = side(Math.min(b, z + 2.5), e, off), M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
            C.clearZone(M[0], M[1], 2.2, true);
            if (!clear(A, 2.6) || !clear(B, 2.6) || !clear(M, 2.6)) continue;
            S.wall.push([A, B, h, top, e, wi]);
            if (top === 'hedge') for (let k = 0; k < (few ? 2 : 3); k++) { const t = (k + 0.5) / (few ? 2 : 3), m = RS(z), X = A[0] + (B[0] - A[0]) * t + m.dz * e * 0.7, Z = A[1] + (B[1] - A[1]) * t - m.dx * e * 0.7, T1 = C.tileAt(X, Z); (T1.xb || (T1.xb = [])).push([0, X, Z, r() * 6.28, 1.15 + r() * 0.25, 0.25]); }
          }
        });
        S.wall = S.wall.filter((q) => S.wall.some((n) => n !== q && (Math.hypot(n[0][0] - q[1][0], n[0][1] - q[1][1]) < 0.3 || Math.hypot(n[1][0] - q[0][0], n[1][1] - q[0][1]) < 0.3)));
        for (const q of S.wall) C.addSeg(q[0][0], q[0][1], q[1][0], q[1][1]);
        for (const [a, b, e, st, off, h] of CYP) for (let z = a; z < b; z += st) if (inR(z)) { const p = side(z + r(), e, off + (r() - 0.5)); if (!clear(p, 3)) continue; C.clearZone(p[0], p[1], 2.4, true); o.circle(p[0], p[1], 0.5); S.cyp.push([p[0], p[1], h * (0.82 + r() * 0.36), r() * 6.28]); }
        for (const k in TOTEM) if (inR(+k)) { for (let q = 0; q < 14; q++) { const z = +k + (q & 1 ? 1 : -1) * ((q + 1) >> 1) * 1.5; if (PALMS.some((p) => Math.abs(p - z) < 2.6)) continue; const m = RS(z); if (!C.free(m.x, m.z, 0.5) || CROSS.some((c) => Math.abs(c - z) < 9)) continue; o.circle(m.x, m.z, 0.35); S.tot.push([m.x, m.z, TOTEM[k]]); break; } }
        for (const [x, z, e, h, c, L] of ARCADE) if (inR(z)) {
          const b = W.B.filter((q) => Math.hypot(q.cx - x, q.cz - z) < 4).sort((p, q) => q.area - p.area)[0];
          if (!b) continue;
          const f = edgesOf(ptsOf(b)).filter((q) => q.f.nx * e > 0.7).sort((p, q) => q.L - p.L)[0];
          if (!f || f.L < 9) continue;
          const n = Math.floor((f.L - 0.8) / 3.7), D = 2.7, x0 = (f.L - n * 3.7) / 2;
          for (let i = 0; i <= n; i++) o.circle(f.f.x + f.f.ux * (x0 + i * 3.7) + f.f.nx * D, f.f.z + f.f.uz * (x0 + i * 3.7) + f.f.nz * D, 0.3);
          S.arc.push([f.f, f.L, n, x0, D, h, rgb(c), L]);
        }
        return;
      }
      const S = SW[z0];
      if (!S) return;
      const ROCK = [rgb('#b9a17f'), rgb('#ab9270'), rgb('#c4ae8c')], CAP = rgb('#cbbfa6'), WOOD2 = rgb('#7b5134'), WH = rgb('#eeeee8'), GAL = rgb('#8d9499'), GMESH = rgb('#3c7a55');
      const by = [[], []]; S.wall.forEach((q, i) => by[i & 1].push(q));
      for (const L of by) o.step(() => {
        for (const [A, B, h, top, e, wi] of L) {
          const w = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (-(B[1] - A[1]) / w) * -e, nz = ((B[0] - A[0]) / w) * -e, f = FR((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, nx, nz), P = (x, y, z, a, b, c, col, m) => bx(o.d, f, x, y, z, a, b, c, col, m || 63);
          if (h) { solid(o.w, new T.BoxGeometry(w + 0.03, h, 0.42), f, 0, h / 2, 0, ROCK[wi % 3], ROUGH, { seed: 40 + wi }); if (top !== 'hedge') P(0, h + 0.03, 0, w + 0.03, 0.07, 0.46, CAP); }
          if (top === 'wood') { for (let k = 0; k < 3; k++) P(0, h + 0.2 + k * 0.19, 0.05, w + 0.02, 0.15, 0.04, WOOD2); P(w / 2, h + 0.34, 0, 0.08, 0.62, 0.08, mul(WOOD2, 0.8)); }
          else if (top === 'panel') { P(0, h + 0.55, 0, w - 0.1, 0.95, 0.05, rgb('#8f9aa2')); P(w / 2, h + 0.55, 0, 0.12, 1.1, 0.12, rgb('#6b4c38')); }
          else if (top === 'picket') { const n = few ? 9 : 14; for (let k = 0; k < n; k++) P(-w / 2 + ((k + 0.5) * w) / n, h + 0.5, 0, (w / n) * 0.78, 0.86 + 0.05 * Math.sin(k * 1.7), 0.035, WH); P(0, h + 0.3, -0.04, w, 0.07, 0.04, WH); }
          else if (top === 'mesh') { P(0, h + 0.75, 0, w + 0.02, 1.4, 0.03, GMESH); P(w / 2, h + 0.75, 0, 0.06, 1.5, 0.06, GAL); }
          else if (top === 'post' || top === 'wire') { P(w / 2, h + (h ? 0.45 : 0.7), 0, 0.07, h ? 0.9 : 1.4, 0.07, top === 'wire' ? rgb('#b8b2a2') : GAL); for (const y of h ? [0.35, 0.75] : [0.45, 0.85, 1.25]) P(0, h + y, 0, w, 0.014, 0.014, GAL); }
        }
      });
      if (S.cyp.length) o.step(() => {
        // ברוש: שלוש צללית חופפות בירוק כהה, עם שפה לא חלקה
        for (const [x, z, h, a] of S.cyp) {
          const f = FR(x, z, Math.sin(a), Math.cos(a));
          plain(o.d, new T.CylinderGeometry(0.11, 0.17, 1.1, 6), f, 0, 0.5, 0, rgb('#5a4635'));
          [['#3b5b36', 1, 0, 0], ['#4a6e40', 0.88, 0.22, 0.12], ['#304e2e', 0.84, -0.2, -0.16]].forEach(([c, k, dx, dz], i) => {
            const n = few ? 7 : 11, sg = few ? 7 : 10, g = lathe(Array.from({ length: n + 1 }, (_, j) => { const t = j / n, R1 = h * 0.105 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)), 0.75); return [j === n ? 0 : Math.max(0.03, R1 * k * (1 + 0.13 * Math.sin(j * 2.6 + i * 2 + a))), 0.45 + t * h * (1 - i * 0.05)]; }), sg);
            const q = g.attributes.position.array; for (let j = 0; j < q.length; j += 3) { const w = 1 + 0.12 * Math.sin(q[j + 1] * 5.1 + Math.atan2(q[j], q[j + 2]) * 4 + a * 3); q[j] *= w; q[j + 2] *= w; } g.computeVertexNormals();
            plain(o.d, g, f, dx, 0, dz, rgb(c));
          });
        }
      });
      for (const [f, L, n, x0, D, h, c, names] of S.arc) o.step(() => {
        // שדרת קשתות: קיר חזית עם קשתות, תקרה, מעקה עליון ושלטי החנויות מעל הקשתות
        const f2 = FR(f.x + f.nx * D, f.z + f.nz * D, f.nx, f.nz);
        archWall(o.w, f2, 0, [[0, h], [L, h]], Array.from({ length: n }, (_, i) => ({ x: x0 + (i + 0.5) * 3.7, y: 0, w: 3.1, h: 3.5 })), 0.34, 0.17, c, PLASTER, 71);
        for (const x of [0.16, L - 0.16]) bx(o.d, f, x, h - 0.55, D / 2, 0.3, 1.1, D, c, 63);
        bx(o.d, f, L / 2, h - 0.12, D / 2, L, 0.24, D, mul(c, 0.94), 63); bx(o.d, f, L / 2, h + 0.12, D + 0.1, L + 0.2, 0.28, 0.5, mul(c, 1.04), 63);
        names.forEach(([t, bg, fg], i) => o.sign(t, 3.3, 0.62, f, (L * ((f.uz > 0 ? i : names.length - 1 - i) + 0.5)) / names.length, 4.18, D + 0.21, { bg, fg, border: bg, lit: true }));
        for (let i = 0; i < n; i++) o.glow.push([f.x + f.ux * (x0 + (i + 0.5) * 3.7) + f.nx * 1.4, 0.13, f.z + f.uz * (x0 + (i + 0.5) * 3.7) + f.nz * 1.4, 0.3, tint.warm]);
      });
      if (S.tot.length) o.step(() => {
        // עמוד מודעות מואר באי התנועה
        for (const [x, z, t] of S.tot) {
          const m = RS(z), TE = rgb('#2f6f66'), f = FR(x, z, m.dx, m.dz);
          bx(o.d, f, 0, 0.35, 0, 0.55, 0.7, 0.55, TE, 63); bx(o.d, f, 0, 1.4, 0, 0.16, 1.6, 0.16, TE, 63); bx(o.d, f, 0, 3.1, 0, 1.36, 1.95, 0.3, rgb('#30363a'), 63); bx(o.d, f, 0, 4.12, 0, 1.44, 0.12, 0.36, TE, 63);
          for (const s of [1, -1]) o.sign(t, 1.22, 1.78, FR(x, z, m.dx * s, m.dz * s), 0, 3.1, 0.165, { bg: ['#1f6f9c', '#2f7d5a', '#8a3f6a', '#b5651d'][Math.abs(z | 0) % 4], fg: '#ffffff', border: '#f4f1e6', lit: true });
        }
      });
      if (inR(1880)) o.step(() => { const p = side(1884, -1, 7.4), m = RS(1884); for (const s of [-1]) { const f = FR(p[0], p[1], -m.dx * 0.8 + m.dz * 0.6, -m.dz * 0.8 - m.dx * 0.6); for (const x of [-2.2, 2.2]) bx(o.d, f, x, 1.2, -0.08, 0.1, 2.4, 0.1, GAL, 63); o.sign('מרכז גריאטרי', 5, 1.1, f, 0, 2.2, 0, { bg: '#e9eef0', fg: '#1f4f8a', border: '#9fb3c0' }); void s; } });
    });
  }
  // הפרדסים שמזרחית לכביש: שורות עצי הדר [פינה x, z, כיוון השורות, אורך, רוחב]
  for (const [k, x, z, a, L, Wd] of [['orchA', 462, 1064, 0.18, 66, 50], ['orchB', 500, 1640, -0.72, 74, 84], ['orchC', 452, 1552, 1.5, 78, 34]]) site('hod', k, x + 30, z + 30, 70, (o) => {
    if (!o.palm) return;
    const r = G.rng(7700 + x), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, u = [Math.cos(a), Math.sin(a)], n = [-Math.sin(a), Math.cos(a)];
    for (let i = 0; i < Wd; i += 5) for (let q = 0; q < L; q += few ? 3.6 : 2.4) {
      const X = x + u[0] * q + n[0] * i, Z = z + u[1] * q + n[1] * i, m = RS(Z);
      if (r() < 0.05 || (X - m.x) * m.c < m.eo + 7 || !o.C.free(X, Z, 1)) continue;
      const t = o.C.tileAt(X, Z); (t.xb || (t.xb = [])).push([0, X, Z, r() * 6.28, 1.9 + r() * 0.5, 0]);
    }
  });
  // ---------- גן הגיבורים ----------
  site('hod', 'garden', 440, -382, 45, (o) => {
    const C = o.C, W = C.W, dry = !!o.palm, r = G.rng(5100), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, z0 = -480, z1 = -400;
    const TEAL = rgb('#4f9c96'), SOIL = rgb('#5b4130'), CAP = rgb('#c9c0ae'), ROCK = rgb('#b9a17f'), BLUE = rgb('#2f6fc4'), WHT = rgb('#f3f4f2');
    const gaps = [];
    for (const q of W.roadList) { if (q.split || q.cls === 'path') continue; for (const p of q.pts) if (Math.abs(p[1] + 382) < 40 && Math.abs(p[0] - ramX(p[1])) < 9) gaps.push([p[1], q.w / 2 + 3]); }
    const open = (z, k) => gaps.some((g) => Math.abs(z - g[0]) < g[1] + (k || 0));
    if (dry) {
      const bush = (x, z, k, sc, y) => { const t = C.tileAt(x, z); (t.xb || (t.xb = [])).push([k, x, z, r() * 6.28, sc, y || 0]); };
      if (z0 <= GARDEN[0] && z1 > GARDEN[0]) {
        const x = ramX, st = few ? 1.5 : 0.95;
        for (let z = GARDEN[0] + 1; z < GARDEN[1]; z += st) if (!open(z)) bush(x(z) + 0.62, z, r() < 0.2 ? 1 : r() < 0.12 ? 2 : 0, 0.5 + r() * 0.16, 0.12);
        for (let z = GARDEN[0] + 5; z < GARDEN[1] - 2; z += 7.5) { const p = [x(z) + 3.55, z]; C.tileAt(p[0], p[1]).bench.push([p[0], p[1], -Math.PI / 2]); o.circle(p[0], p[1], 0.5); }
        for (const [dx, z, s] of [[9, -397, 2.1], [12, -386, 2.35], [17, -399, 1.9], [21, -389, 2.2], [10.5, -372, 2.2], [19, -367, 2]]) { const px = x(z) + dx; if (C.free && !C.free(px, z, 0.8)) continue; C.tree(px, z, s, false); o.circle(px, z, 0.7); }
        for (let z = GARDEN[0] + 3; z < GARDEN[1] - 2; z += few ? 1.1 : 0.7) { bush(x(z) + 6.4, z, 1, 0.4); if (!few) bush(x(z) + 7.1, z + 0.3, r() < 0.7 ? 1 : 2, 0.38); }
        for (let z = GARDEN[0] + 1; z < GARDEN[1] - 1; z += 4) if (!open(z, 1)) C.addSeg(x(z) + 4.35, z, x(z + 3) + 4.35, z + 3);
      }
    }
    if (z0 <= GARDEN[0] && z1 > GARDEN[0]) {
      o.step(() => {
        const x = ramX;
        for (let z = GARDEN[0]; z < GARDEN[1]; z += 2) {
          if (open(z + 1, 0.6)) continue;
          const at2 = (off) => { const a = x(z) + off, b = x(z + 2) + off, L = Math.hypot(b - a, 2); return [FR((a + b) / 2, z + 1, 2 / L, -(b - a) / L), L]; };
          // קיר אבן עם נדבך עליון, וערוגה נמוכה בין המדרכה לכביש
          const [f, L] = at2(4.35), hh = 0.62;
          solid(o.w, new T.BoxGeometry(L + 0.04, hh, 0.42), f, 0, hh / 2, 0, ROCK, ROUGH, { seed: 41 });
          bx(o.d, f, 0, hh + 0.05, 0, L + 0.04, 0.1, 0.5, CAP, 63);
          const [g] = at2(0.62);
          bx(o.d, g, 0, 0.1, 0, L + 0.02, 0.14, 0.62, SOIL, 63);
          const [e] = at2(1.02);
          bx(o.d, e, 0, 0.16, 0, L + 0.04, 0.32, 0.2, CAP, 63);
        }
      });
      o.step(() => {
        // שלט הגן, פנסי כדור בצבע טורקיז לאורך המדרכה
        const x = ramX, p = [x(-380) + 4.9, -380];
        for (const nz of [-1, 1]) o.sign('גן הגיבורים', 1.9, 0.5, FR(p[0], p[1], 0, nz), 0, 2.5, 0.05, { bg: '#f4f6f4', fg: '#1d6b57', border: '#1d6b57', lit: true });
        for (const s of [-0.98, 0.98]) plain(o.d, new T.CylinderGeometry(0.035, 0.035, 2.75, 8), FR(p[0], p[1], 0, 1), s, 1.37, 0, rgb('#8d9396'));
        for (let z = GARDEN[0] + 9; z < GARDEN[1]; z += 14) {
          if (open(z, 1)) continue;
          const f = FR(x(z) + 0.62, z, 0, 1);
          plain(o.d, new T.CylinderGeometry(0.05, 0.08, 3.4, 9), f, 0, 1.7, 0, TEAL); bx(o.d, f, 0, 3.3, 0, 0.95, 0.06, 0.06, TEAL, 63);
          for (const s of [-1, 1]) { plain(o.d, new T.CylinderGeometry(0.1, 0.17, 0.12, 10), f, s * 0.45, 3.55, 0, TEAL); o.bulbs.push([f.x + s * 0.45, 3.38, z, 0.9]); }
        }
      });
      // שרשראות דגלונים כחול־לבן מעל הרחוב, מהצילומים
      o.step(() => {
        for (const z of [-398, -384, -370]) {
          const a = RS(z).x - RS(z).wo - 0.62, b = ramX(z + 7) + 0.62, n = 34, P = (t) => [a + (b - a) * t, 7.2 - Math.sin(Math.PI * t) * 1.1, z + 7 * t];
          for (const [x, zz] of [[a, z], [b, z + 7]]) plain(o.d, new T.CylinderGeometry(0.05, 0.07, 7.3, 8), FR(x, zz, 0, 1), 0, 3.65, 0, rgb('#a9aeb0'));
          for (let k = 0; k < n; k++) {
            const [x, y, q] = P((k + 0.5) / n), f = FR(x, q, 0.28, -0.96);
            bx(o.d, f, 0, y - 0.17, 0, 0.26, 0.34, 0.012, k & 1 ? BLUE : WHT, 63); bx(o.d, f, 0, y + 0.01, 0, (b - a) / n + 0.08, 0.02, 0.02, rgb('#d5d7d6'), 63);
          }
        }
      });
    }
  });


  // ================= קניון שרונים =================
  // קו המתאר, המיקום והכיכר מהמפה. המראה לפי צילומים (ויקישיתוף, Geagea, 2015): לוחות אפור בהיר עם פסים אדומים ולבנים,
  // קיר זכוכית גדול וכהה מעל הכניסה במסגרת מתכת בהירה, שפת גג משופעת באפור כהה, בסיס גרניט, ותמרים לאורך החזית. חלוקת הפנים — בערך
  // האולם שנכנסים אליו: ישר מהכניסה הראשית אל החניון שבחצר. x לרוחב, z לעומק. רוחב 24, ולאורך — עד הקיר שממול
  let MALL = null;
  const MSH = [ // חנויות הקניון (שמות מומצאים): [צד, מספר, שם, סוג פנים, תת־סוג, רקע, אותיות, סוג תצוגה]
    [-1, 0, 'פארם שרונים', 21, 'pharm', '#f1efe8', '#c8202c', 'shelf'], [-1, 1, 'אופנת שרונים', 8, null, '#17181a', '#ffffff', 'wear'], [-1, 2, 'צעד קדימה נעליים', 14, null, '#7a2f2a', '#ffffff', 'shelf'], [-1, 3, 'עולם הסלולר', 13, 'fix', '#1b2c4a', '#7fd4ff', 'tech'], [-1, 4, 'משקפי שרונים', 10, null, '#e9e4d8', '#33414c', 'tech'], [-1, 5, 'פיצה שרונים', 0, null, '#b3271e', '#ffe9b8', 'food'],
    [1, 0, 'קפה שרונים', 3, null, '#3d4a3c', '#f4e7c8', 'food'], [1, 1, 'ספרי שרונים', 4, null, '#24476b', '#ffffff', 'shelf'], [1, 2, 'הבית היפה', 16, 'home', '#e9e4d8', '#7a4a2a', 'shelf'], [1, 3, 'קוסמטיקה שרונים', 21, 'care', '#d2557c', '#ffffff', 'shelf'], [1, 4, 'גלידת שרונים', 18, 'ice', '#f6d3df', '#8a2f55', 'food'], [1, 5, 'פלאפל שרונים', 1, null, '#2f6b35', '#ffffff', 'food'],
  ];
  function mallF(b) {
    if (MALL || b.p.length !== 40) return MALL;
    const E = edgesOf(ptsOf(b)), pick = (x, z) => E.reduce((a, e) => { const f = e.f, d = Math.hypot(f.x + (f.ux * e.L) / 2 - x, f.z + (f.uz * e.L) / 2 - z); return !a || d < a.d ? { e, d } : a; }, null).e;
    const main = pick(1058, 2370), back = pick(1099, 2408), f = main.f, m = main.L / 2, M = [f.x + f.ux * m, f.z + f.uz * m], I = FR(M[0], M[1], -f.nx, -f.nz), g = back.f;
    const lz = (x) => { const a = M[0] + I.ux * x, c = M[1] + I.uz * x; return ((g.x - a) * g.nx + (g.z - c) * g.nz) / (I.nx * g.nx + I.nz * g.nz); };
    // הדלת האחורית: בתוך הקיר הפנימי, מוסטת מעט ממרכז האולם
    const c0 = (g.x + (g.ux * back.L) / 2 - M[0]) * I.ux + (g.z + (g.uz * back.L) / 2 - M[1]) * I.uz, X = 2.6 * Math.sign(c0), bz = lz(X), bw = [M[0] + I.ux * X + I.nx * bz, M[1] + I.uz * X + I.nz * bz], bx0 = (bw[0] - g.x) * g.ux + (bw[1] - g.z) * g.uz;
    const wld = (x, z) => [M[0] + I.ux * x + I.nx * z, M[1] + I.uz * x + I.nz * z], loc = (x, z) => [(x - M[0]) * I.ux + (z - M[1]) * I.uz, (x - M[0]) * I.nx + (z - M[1]) * I.nz];
    MALL = { I, main, back, bx0, X, L: Math.min(lz(-12), lz(12)), lz, wld, loc, inside: (x, z) => { const q = loc(x, z); return Math.abs(q[0]) < 12.6 && q[1] > -1.6 && q[1] < MALL.L + 1.4; }, gates: [{ x: M[0], z: M[1], w: 23 }, { x: bw[0], z: bw[1], w: 11.4 }] };
    return MALL;
  }
  // ---------- בתוך הקניון ----------
  // ---------- החומרים של פנים הקניון ----------
  // לפי צילום שדודו שלח: ריצוף שמנת־אפרפר מבריק באריחים גדולים עם פסים חומים, עמודי נירוסטה, חיפוי עץ אלון, קירות לבנים ומעקות זכוכית.
  // התאורה כאן משלה (לא תלויה בשמש שבחוץ), וההשתקפויות מחושבות מצורת האולם: תקרה, ספוטים וחנויות מוארות.
  // K: ‏0 צבע רגיל, 1 ריצוף, 2 נירוסטה, 3 עץ, 4 זכוכית
  const HU = { M: { value: new T.Vector2() }, I: { value: new T.Vector2(0, 1) }, len: { value: 53 }, day: { value: 1 } };
  const HALL_VS = 'varying vec3 vP, vN, vE, vC; uniform vec2 M, I; vec3 lo(vec3 p) { vec2 d = p.xz; return vec3(d.x * I.y - d.y * I.x, p.y, d.x * I.x + d.y * I.y); } void main() { vec3 m = vec3(M.x, 0.0, M.y); vP = lo(position - m); vE = lo(cameraPosition - m); vN = lo(normal); vC = color; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  const HALL_FS = `uniform float K, len, day; varying vec3 vP, vN, vE, vC;
    float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float dotl(float d, float r) { return 1.0 - smoothstep(r * 0.4, r, d); }
    // מה רואים מהנקודה p בכיוון d בתוך האולם; b — כמה מטושטש
    vec3 room(vec3 p, vec3 d, float b) {
      vec3 e = d + vec3(0.0001), wall = vec3(0.80, 0.78, 0.74); float low = step(8.15, abs(p.x)) * step(p.y, 4.0), top = low > 0.5 ? 4.1 : 10.8;
      float tx = ((e.x > 0.0 ? 12.0 : -12.0) - p.x) / e.x, ty = ((e.y > 0.0 ? top : 0.12) - p.y) / e.y, tz = ((e.z > 0.0 ? len : -1.0) - p.z) / e.z, t = min(tx, min(ty, tz)); vec3 q = p + e * max(t, 0.0);
      if (t == ty) {
        if (e.y < 0.0) return vec3(0.60, 0.56, 0.50);
        float gx = low > 0.5 ? abs(abs(q.x) - 10.0) : abs(abs(q.x) - 5.6), gz = abs(fract((q.z - 4.0) / 4.4 + 0.5) - 0.5) * 4.4, s = dotl(length(vec2(gx, gz)), 0.34 + b * 1.1) / (1.0 + b * 5.0);
        vec3 c = vec3(0.74, 0.73, 0.70) + vec3(2.6, 2.3, 1.8) * s;
        if (low < 0.5) { float z = abs(fract((q.z - 7.0) / 6.4 + 0.5) - 0.5) * 6.4; c += vec3(0.75, 0.82, 0.90) * (0.35 + 0.65 * day) * (1.0 - smoothstep(2.4 - b, 2.7 + b, abs(q.x))) * (1.0 - smoothstep(2.0 - b, 2.3 + b, z)) * step(3.8, q.z) * step(q.z, len - 12.0); }
        return c;
      }
      if (t == tz) return mix(vec3(0.10, 0.11, 0.15), vec3(0.85, 0.95, 1.05), day) * (q.y < 6.5 ? 1.0 : 0.7);
      float bay = floor((q.z - 4.5) * 6.0 / (len - 7.0)), hb = h2(vec2(bay, sign(q.x) + 3.0)), y = q.y > 4.5 ? q.y - 4.3 : q.y;
      vec3 shop = mix(vec3(0.95, 0.80, 0.58), vec3(0.88, 0.86, 0.82), hb), sg = mix(vec3(0.10, 0.10, 0.11), vec3(0.30, 0.20, 0.17), step(0.6, hb));
      vec3 c = mix(shop, sg, smoothstep(2.9 - b, 3.1 + b, y)); c = mix(c, vec3(0.42, 0.30, 0.18), smoothstep(7.9 - b * 2.0, 7.9 + b * 2.0, q.y)); c = mix(c, wall, smoothstep(9.5 - b * 2.0, 9.5 + b * 2.0, q.y)); c = mix(c, wall, 1.0 - smoothstep(0.35, 0.40 + b, abs(q.y - 4.32)));
      return c;
    }
    void main() {
      vec3 V = normalize(vE - vP), N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
      float nv = max(dot(N, V), 0.0), F = pow(1.0 - nv, 5.0), dist = length(vE - vP), a = 1.0; vec3 R = reflect(-V, N), c = vC;
      // עמעום ליד עמודים, קירות ומתחת ליציע
      float cz = abs(fract((vP.z - 6.0) / 8.8 + 0.5) - 0.5) * 8.8, cd = length(vec2(abs(vP.x) - 8.0, cz)), un = smoothstep(7.6, 9.0, abs(vP.x)) * step(vP.y, 4.2);
      float ao = (1.0 - 0.38 * (1.0 - smoothstep(0.36, 1.1, cd)) * (1.0 - smoothstep(0.1, 1.2, vP.y))) * (1.0 - 0.10 * un);
      if (K < 0.5) {
        float sh = N.y > 0.5 ? 1.0 : N.y < -0.5 ? 0.90 : 0.80 + 0.12 * abs(N.x) + 0.05 * smoothstep(0.0, 3.0, vP.y);
        c *= sh * ao * vec3(0.93, 0.915, 0.89);
      } else if (K < 1.5) {
        // אריחי פורצלן 1.1 מ׳, פוגה אפורה דקה, הבדל גוון קל בין אריחים
        vec2 u = vP.xz / 1.1, id = floor(u), f = fract(u), w = fwidth(u) * 0.8 + 0.0001, g2 = min(f, 1.0 - f); float r = h2(id);
        float gr = max(1.0 - smoothstep(0.0025, 0.0025 + w.x, g2.x), 1.0 - smoothstep(0.0025, 0.0025 + w.y, g2.y)) * min(1.0, 0.012 / max(w.x, w.y) + 0.25);
        float ve = vn(vP.xz * 1.7 + r * 30.0) * 0.6 + vn(vP.xz * 6.3 + r * 9.0) * 0.4;
        c = vec3(0.625, 0.590, 0.535) * (0.95 + 0.07 * r + 0.07 * ve);
        // פסי עץ־חום קצרים בקצה אריח, פזורים כמו בצילום
        float br = step(0.90, h2(id * vec2(1.0, 0.5) + 17.0)) * step(f.y, 0.13) * step(0.02, f.x) * step(f.x, 0.98);
        c = mix(c, vec3(0.20, 0.135, 0.085), br);
        // רחבת אבן מנומרת במרכז
        float sd = length((vP.xz - vec2(0.0, 19.0)) * vec2(1.0, 0.8)), st = (1.0 - smoothstep(4.55, 4.6, sd)) * step(vP.y, 1.0), sp = vn(vP.xz * 24.0) * 0.45 + vn(vP.xz * 57.0) * 0.55;
        sp = mix(sp, 0.5, smoothstep(8.0, 26.0, dist));
        c = mix(c, vec3(0.40, 0.35, 0.295) * (0.62 + 0.76 * sp), st); c = mix(c, vec3(0.38, 0.355, 0.32), gr * 0.85 * (1.0 - st));
        N.xz += (vec2(vn(vP.xz * 0.9 + r * 5.0), vn(vP.zx * 0.9 + r * 11.0)) - 0.5) * 0.012 + (vec2(r, h2(id + 5.0)) - 0.5) * 0.006; R = reflect(-V, normalize(N));
        c = c * ao * 1.02 + room(vP, R, 0.16) * (0.085 + 0.55 * F) * (1.0 - 0.75 * st) * (1.0 - 0.6 * gr) * ao;
      } else if (K < 2.5) {
        // נירוסטה מבריקה: פסים כהים ובהירים לאורך העמוד
        float an = atan(R.x, R.z); vec3 e = mix(room(vP, R, 0.35), room(vP, normalize(R + vec3(0.0, 0.35, 0.0)), 0.5), 0.45);
        c = e * vec3(0.80, 0.80, 0.81) * (0.62 + 0.38 * smoothstep(0.25, 0.6, vn(vec2(an * 2.6, vP.y * 0.12)))) + 0.05;
        c *= 0.75 + 0.25 * smoothstep(0.0, 1.4, vP.y);
      } else if (K < 3.5) {
        // לוחות אלון: סיבים, גוון שונה לכל לוח, חריץ דק ביניהם
        float al = abs(N.x) > 0.6 ? vP.z : vP.x, pn = floor(al / 0.62), pf = fract(al / 0.62), hp = h2(vec2(pn, floor(vP.y / 1.5)));
        float fb = vn(vec2(al * 16.0 + hp * 40.0, vP.y * 0.9 + hp * 7.0)) * 0.6 + vn(vec2(al * 52.0, vP.y * 2.4 + hp * 3.0)) * 0.4; fb = mix(fb, 0.5, smoothstep(12.0, 34.0, dist));
        c = mix(vec3(0.34, 0.215, 0.115), vec3(0.55, 0.375, 0.215), 0.15 + 0.55 * fb + 0.3 * hp) * (1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.02 + dist * 0.001, min(pf, 1.0 - pf))));
        c = c * 0.98 + room(vP, R, 0.5) * (0.025 + 0.25 * F);
      } else { c = vec3(0.62, 0.74, 0.72) * 0.35 + room(vP, R, 0.03) * 0.75; a = 0.13 + 0.65 * F; }
      gl_FragColor = vec4(c * mix(0.76, 0.86, day), a);
    }`;
  let hallM = null;
  const hallMats = () => hallM || (hallM = [0, 1, 2, 3, 4].map((k) => new T.ShaderMaterial({ uniforms: Object.assign({ K: { value: k } }, HU), vertexShader: HALL_VS.replace('varying', 'attribute vec3 color; varying'), fragmentShader: HALL_FS, side: T.DoubleSide, transparent: k === 4, depthWrite: k < 4 })));
  function mallHall(o, K) {
    const { I, L, X } = K, few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, Z0 = 4.5, BW = (L - 7) / 6, B = (c, k) => mul(rgb(c), G.clamp((k || 1.5) / 1.5, 0.72, 1.8)), WT = B('#ffffff'), ST = B('#b9bdc0', 1.35), CH = B('#8f969b', 1.2), GAL = 4.5, [d, FL, CR, WD, GLS] = o.hall, BRASS = B('#a8824e'), WAL = B('#f3f1ec');
    o.hallK = K;
    const sf = (s, z) => { const p = K.wld(s * 12, z); return FR(p[0], p[1], -s * I.ux, -s * I.uz); };
    if (o.dry) {
      const seg = (a, b, c, e) => o.C.addSeg(...K.wld(a, b), ...K.wld(c, e));
      for (const s of [-1, 1]) { seg(s * 12, -0.3, s * 12, K.lz(s * 12) + 0.3); for (let z = 6; z < L - 2; z += 8.8) o.circle(...K.wld(s * 8, z), 0.42); }
      const box = (x, z, a, b) => o.box(I, x, a, z - b, z + b);
      box(0, 11.5, 2.1, 1.5); box(0, 29.5, 2.2, 5.4); o.circle(...K.wld(0, 19), 1.35);
      for (const [x, z] of MTAB) o.circle(...K.wld(x, L - z), 0.75);
      const D = o.C.W.shopDoors || (o.C.W.shopDoors = []);
      for (const [s, i, name, k, sub, bg] of MSH) { const p = K.wld(s * 11.1, Z0 + (i + 0.5) * BW); D.push({ x: p[0], z: p[1], k, m: sub || undefined, v: 0, name, kind: name, c: bg, mall: true }); }
      return;
    }
    const Pb = (x, y, z, a, b, c, col) => bx(d, I, x, y, z, a, b, c, col, 63), slab = (x0, x1, z0, z1, y, col, to) => qd(to || d, I, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], col, true);
    o.step(() => {
      // רצפת אריחים בהירה ומבריקה (הציור שלה ב־HALL_FS), תקרה לבנה, פתחי אור ועמודי נירוסטה מבריקים
      slab(-14.4, 14.4, 0.05, L - 0.1, 0.12, WT, FL); slab(-11.9, 11.9, -2, 0.05, 0.12, WT, FL); slab(X - 6.3, X + 6.3, L - 0.1, L + 2, 0.12, WT, FL);
      slab(-12.2, 12.2, -1.6, L - 0.05, 10.85, B('#f7f6f2'));
      for (let z = 5; z < L - 14; z += 6.4) { Pb(0, 10.78, z + 2, 5.2, 0.1, 4.4, B('#ffffff', 2.6)); for (const x of [-2.75, 2.75]) Pb(x, 10.66, z + 2, 0.3, 0.34, 4.9, B('#dcdad4')); for (const e of [-2.35, 2.35]) Pb(0, 10.66, z + 2 + e, 5.6, 0.34, 0.3, B('#dcdad4')); }
      for (let z = 4; z < L - 2; z += 4.4) for (const x of [-10, -5.6, 5.6, 10]) Pb(x, x * x > 80 ? GAL - 0.42 : 10.8, z, 0.34, 0.06, 0.34, B('#fff4d8', 2.8));
      for (let z = 6; z < L - 2; z += 8.8) for (const s of [-1, 1]) { plain(CR, new T.CylinderGeometry(0.36, 0.36, 10.8, few ? 16 : 28), I, s * 8, 5.4, z, WT); for (const y of [0.2, 10.7]) plain(CR, new T.CylinderGeometry(0.43, 0.43, 0.16, few ? 16 : 28), I, s * 8, y, z, WT); }
    });
    // היציע: רצפה, חיפוי עץ מתחת, ומעקה זכוכית עם מאחז בגוון פליז־עץ, כמו בצילום
    const rail = (x0, z0, x1, z1) => { const w = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(w / 1.5)), al = Math.abs(x1 - x0) < 0.01; for (let k = 0; k <= n; k++) Pb(x0 + ((x1 - x0) * k) / n, GAL + 0.6, z0 + ((z1 - z0) * k) / n, 0.06, 1.1, 0.06, BRASS); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; Pb(cx, GAL + 1.18, cz, al ? 0.1 : w, 0.07, al ? w : 0.1, BRASS); qd(GLS, I, [[x0, GAL + 0.2, z0], [x1, GAL + 0.2, z1], [x1, GAL + 1.12, z1], [x0, GAL + 1.12, z0]], WT, true); };
    o.step(() => {
      for (const s of [-1, 1]) {
        Pb(s * 10.1, GAL - 0.15, L / 2 + 1, 3.9, 0.5, L - 5, WAL); slab(s * 8.2, s * 12, 3.6, L - 1.6, GAL - 0.405, B('#f7f6f2')); slab(s * 8.2, s * 12, 3.6, L - 1.6, GAL + 0.115, WT, FL);
        rail(s * 8.15, 3.6, s * 8.15, 25.4); rail(s * 8.15, 28.6, s * 8.15, L - 2);
      }
      // גשר בין היציעים, ומדרגות נעות (סגורות: בינתיים הולכים רק בקומת הקרקע)
      Pb(0, GAL - 0.2, 27, 16.3, 0.62, 3, B('#17191c')); slab(-8.1, 8.1, 25.5, 28.5, GAL + 0.115, WT, FL); rail(-8.1, 25.5, 8.1, 25.5); rail(-8.1, 28.5, -2.3, 28.5); rail(2.3, 28.5, 8.1, 28.5);
      for (const s of [-1, 1]) {
        const x = s * 1.05, n = 17, a = Math.atan2(GAL, 6.4); for (let k = 0; k < n; k++) Pb(x, 0.15 + (k / n) * GAL, 34.9 - ((k + 0.5) / n) * 6.4, 1.0, 0.27, 0.42, k & 1 ? B('#4c5257', 1.2) : B('#5b6268', 1.2));
        for (const e of [-0.6, 0.6]) { qd(GLS, I, [[x + e, 0.12, 35.4], [x + e, GAL + 0.1, 28.5], [x + e, GAL + 1.1, 28.5], [x + e, 1.15, 35.4]], B('#aebfc6', 1.3), true); const g = new T.BoxGeometry(0.11, 0.1, Math.hypot(6.9, GAL)); g.rotateX(a); plain(d, g, I, x + e, GAL / 2 + 1.12, 31.95, B('#23272a')); }
      }
      Pb(0, 0.75, 35.9, 3.4, 0.06, 0.06, B('#c4282d')); for (const x of [-1.7, 1.7]) Pb(x, 0.55, 35.9, 0.09, 0.9, 0.09, ST);
    });
    // חנויות: גומחה מוארת עם סחורה, שלט, ומעליה חנות של הקומה העליונה
    const UP = ['אופנת הדקל', 'ג׳ינס סטריט', 'בגדי ילדים', 'תכשיטי הזהב', 'ספורט הכיכר', 'כלי בית', 'עולם הצעצוע', 'בית התיקים', 'שעוני הזמן', 'הלבשה תחתונה וגרביים', 'אופנת שבת', 'מתנות ושי'], CL = ['#b8434a', '#2f5f8f', '#e6c14a', '#3f7a55', '#7a4f8c', '#d98a4a', '#e8e4da', '#33383d', '#c77f9b', '#5fa3b0'].map((c) => B(c, 1.35));
    for (const [s, i, name, , , bg, fg, kind] of MSH) o.step(() => {
      const f = sf(s, Z0 + (i + 0.5) * BW), W2 = BW / 2, rn = G.rng(5000 + i * 7 + s), q = (x, y, z, a, b, c, col) => bx(d, f, x, y, z, a, b, c, col, 63), wall = B(['#ecd3a6', '#e9dcc4', '#f0dcb4'][i % 3], 1.6);
      qd(d, f, [[-W2, 0, -2.3], [W2, 0, -2.3], [W2, 3.9, -2.3], [-W2, 3.9, -2.3]], wall, true); for (const e of [-1, 1]) { q(e * (W2 - 0.12), 2, -1.12, 0.24, 4, 2.36, WAL); bx(WD, f, e * (W2 - 0.15), 1.6, 0.03, 0.3, 3.1, 0.1, WT, 63); }
      qd(d, f, [[-W2, 3.1, -2.3], [W2, 3.1, -2.3], [W2, 3.1, 0], [-W2, 3.1, 0]], B('#ffffff', 2.1), true); q(0, 3.5, 0, BW, 0.86, 0.3, B(bg, 1.25)); o.sign(name, Math.min(BW - 0.8, 1 + name.length * 0.33), 0.62, f, 0, 3.5, 0.17, { bg, fg, border: bg, lit: true });
      q(0, 4.02, -1.1, BW, 0.24, 2.44, WAL); // סוגר את הרווח שבין השלט ליציע
      const goods = (x0, x1) => {
        if (kind === 'wear') { for (const y of [1.55]) { q((x0 + x1) / 2, y + 0.42, -1.5, x1 - x0, 0.04, 0.04, ST); for (let x = x0 + 0.15; x < x1 - 0.1; x += few ? 0.3 : 0.2) q(x, y - 0.1, -1.5, 0.1, 0.95 + rn() * 0.2, 0.5, CL[(rn() * 10) | 0]); } }
        else for (const y of [0.35, 0.95, 1.55, 2.15]) { q((x0 + x1) / 2, y, -1.95, x1 - x0, 0.05, 0.6, B('#d8cbb4', 1.5)); for (let x = x0 + 0.15; x < x1 - 0.12; x += kind === 'tech' ? 0.55 : few ? 0.42 : 0.3) { const h = kind === 'tech' ? 0.3 : 0.18 + rn() * 0.26; q(x, y + 0.03 + h / 2, -1.9, kind === 'tech' ? 0.4 : 0.22, h, 0.24, kind === 'tech' ? B('#1d2b38', 1.6) : CL[(rn() * 10) | 0]); } }
      };
      if (kind === 'food') { q(0, 0.55, -0.75, BW - 1.4, 1.1, 0.8, B(bg, 1.1)); q(0, 1.13, -0.72, BW - 1.2, 0.07, 1, B('#e9e2d2', 1.4)); for (let x = -W2 + 1.2; x < W2 - 1; x += 0.7) q(x, 1.27, -0.75, 0.42, 0.2, 0.4, CL[(rn() * 6) | 0]); for (const x of [-1.6, 0, 1.6]) { q(x, 2.4, -2.2, 1.4, 0.8, 0.06, B('#20262b', 1.5)); for (let k = 0; k < 4; k++) q(x - 0.1, 2.65 - k * 0.16, -2.16, 0.9 - (k % 2) * 0.25, 0.05, 0.02, B('#f4e7c8', 1.8)); } }
      else { goods(-W2 + 0.4, -0.9); goods(0.9, W2 - 0.4); for (const x of [-W2 + 1, W2 - 1]) if (kind === 'wear') { const c = CL[(rn() * 10) | 0]; plain(d, new T.CylinderGeometry(0.16, 0.24, 0.95, 10), f, x, 1.2, -0.5, c); plain(d, new T.CylinderGeometry(0.05, 0.05, 0.75, 6), f, x, 0.38, -0.5, ST); plain(d, new T.CylinderGeometry(0.2, 0.22, 0.05, 12), f, x, 0.14, -0.5, CH); plain(d, new T.SphereGeometry(0.11, 10, 8), f, x, 1.82, -0.5, B('#efe4d6', 1.5)); } }
      // הקומה העליונה
      const u = UP[(i * 2 + (s > 0 ? 1 : 0)) % 12], ub = ['#1f2326', '#7a2f2a', '#24476b', '#3d4a3c', '#5b3a6b', '#e9e4d8'][(i + (s > 0 ? 3 : 0)) % 6];
      qd(d, f, [[-W2, GAL, -1.2], [W2, GAL, -1.2], [W2, 8, -1.2], [-W2, 8, -1.2]], B(['#ecd3a6', '#e8dcc6'][i & 1], 1.6), true); for (const e of [-1, 1]) { q(e * (W2 - 0.12), GAL + 1.8, -0.62, 0.24, 3.6, 1.26, WAL); bx(WD, f, e * (W2 - 0.18), GAL + 1.4, 0.03, 0.36, 2.8, 0.1, WT, 63); } q(0, 7.6, 0, BW, 0.8, 0.3, B(ub, 1.25)); o.sign(u, Math.min(BW - 0.8, 1 + u.length * 0.3), 0.56, f, 0, 7.6, 0.17, { bg: ub, fg: ub === '#e9e4d8' ? '#7a2f2a' : '#ffffff', border: ub, lit: true });
      for (let x = -W2 + 0.6; x < W2 - 0.4; x += few ? 0.7 : 0.45) q(x, GAL + 1.35, -1, 0.3, 1.1 + rn() * 0.3, 0.2, CL[(rn() * 10) | 0]);
      bx(WD, f, 0, 8.75, -0.02, BW, 1.5, 0.2, WT, 63); q(0, 10.2, -0.02, BW, 1.4, 0.24, WAL);
    });
    o.step(() => {
      // קצוות הקירות, והקיר שמעל הדלת לחניון
      for (const s of [-1, 1]) { const f = sf(s, 0); for (const [z0, z1] of [[-2, Z0], [Z0 + 6 * BW, L - 0.05]]) { const c = (z0 + z1) / 2, p = K.wld(s * 12.1, c), g = FR(p[0], p[1], f.nx, f.nz); bx(d, g, 0, 5.4, 0, z1 - z0, 10.8, 0.24, WAL, 63); } }
      for (const [x0, x1, y0, y1] of [[-12, X - 6.4, 0, 10.8], [X + 6.4, 12, 0, 10.8], [X - 6.4, X + 6.4, 10.2, 10.8]]) if (x1 > x0) Pb((x0 + x1) / 2, (y0 + y1) / 2, L - 0.25, x1 - x0, y1 - y0, 0.3, WAL);
      // דוכן קפה, דוב לבן שהילדים אוהבים, עציצים וספסלים
      Pb(0, 0.62, 11.5, 4, 1.1, 2.8, B('#6b4a33', 1.3)); Pb(0, 1.2, 11.5, 4.2, 0.08, 3, B('#efe9dc', 1.5)); for (const x of [-1.9, 1.9]) for (const z of [-1.3, 1.3]) Pb(x, 1.8, 11.5 + z, 0.08, 1.3, 0.08, ST); Pb(0, 2.7, 11.5, 4.4, 0.55, 3.2, B('#3d4a3c', 1.3)); for (let k = 0; k < 9; k++) Pb(-1.6 + k * 0.4, 1.38, 10.4, 0.22, 0.26, 0.22, CL[k]);
      for (const s of [-1, 1]) o.sign('עגלת הקפה', 3, 0.44, FR(...K.wld(0, 11.5), I.nx * s, I.nz * s), 0, 2.7, 1.62, { bg: '#3d4a3c', fg: '#f4e7c8', border: '#3d4a3c', lit: true });
      const BR = B('#f6f4ee', 1.55), ball = (x, y, z, a, b, c, col) => { const g = new T.SphereGeometry(1, few ? 12 : 18, few ? 8 : 12); g.scale(a, b, c); plain(d, g, I, x, y, 19 + z, col || BR); };
      plain(d, new T.CylinderGeometry(1.35, 1.35, 0.2, 28), I, 0, 0.2, 19, B('#c9c4b8', 1.4));
      ball(0, 1.15, 0.1, 0.82, 0.95, 0.72); ball(0, 2.3, -0.05, 0.5, 0.46, 0.48); ball(0, 2.2, -0.5, 0.24, 0.2, 0.26); ball(0, 2.27, -0.74, 0.08, 0.06, 0.05, B('#22201e'));
      for (const s of [-1, 1]) { ball(s * 0.36, 2.68, 0, 0.15, 0.15, 0.1); ball(s * 0.19, 2.42, -0.46, 0.045, 0.045, 0.045, B('#22201e')); ball(s * 0.74, 1.3, -0.3, 0.24, 0.55, 0.28); ball(s * 0.48, 0.5, -0.75, 0.32, 0.3, 0.62); ball(s * 0.48, 0.5, -1.32, 0.24, 0.26, 0.08, B('#4a4440')); }
      for (const [x, z] of [[-6, 3.2], [6, 3.2], [-3.4, 23], [3.4, 23], [-5.5, L - 3], [8.8, L - 3]]) { plain(d, new T.CylinderGeometry(0.46, 0.36, 0.7, 14), I, x, 0.47, z, B('#3a3f43', 1.3)); for (let k = 0; k < 5; k++) { const g = new T.IcosahedronGeometry(0.4, 1); g.scale(1, 1.25, 1); plain(d, g, I, x + Math.sin(k * 2.4) * 0.26, 1.15 + (k % 3) * 0.3, z + Math.cos(k * 2.4) * 0.26, B(k & 1 ? '#6aa457' : '#4f8c46', 1.5)); } }
      // רחבת האוכל: טבעות אור צבעוניות בתקרה ושולחנות
      for (const [r, c] of [[4.6, '#b45cff'], [3.5, '#5f7dff'], [2.4, '#35c8ff']]) { const g = new T.TorusGeometry(r, 0.09, 6, few ? 36 : 56); g.rotateX(Math.PI / 2); plain(d, g, I, 0, 10.2 - (4.6 - r) * 0.14, L - 8.5, B(c, 2.4)); const h = new T.CylinderGeometry(r + 0.35, r + 0.35, 0.16, few ? 36 : 56); plain(d, h, I, 0, 10.4 - (4.6 - r) * 0.14, L - 8.5, B('#f4f2ec', 1.5)); }
      for (const [x, z] of MTAB) { plain(d, new T.CylinderGeometry(0.52, 0.52, 0.05, 18), I, x, 0.86, L - z, B('#efeae0', 1.5)); plain(d, new T.CylinderGeometry(0.05, 0.05, 0.75, 6), I, x, 0.48, L - z, CH); for (const s of [-1, 1]) { Pb(x + s * 0.72, 0.56, L - z, 0.4, 0.05, 0.4, B(s > 0 ? '#c4452d' : '#e6b23a', 1.4)); Pb(x + s * 0.92, 0.85, L - z, 0.05, 0.55, 0.4, B(s > 0 ? '#c4452d' : '#e6b23a', 1.4)); for (const a of [-0.16, 0.16]) for (const c of [-0.16, 0.16]) Pb(x + s * 0.72 + a, 0.32, L - z + c, 0.035, 0.45, 0.035, CH); } }
      // שלטי הכוונה תלויים מהתקרה, על כבלים
      const hang = (t, x, y, z, w, dir, t2) => { Pb(x, y, z, w, 0.62, 0.1, B('#2a3036', 1.2)); for (const e of [-w / 2 + 0.2, w / 2 - 0.2]) Pb(x + e, (y + 0.3 + 10.8) / 2, z, 0.025, 10.5 - y, 0.025, CH); const p = K.wld(x, z); o.sign(t, w - 0.1, 0.52, FR(p[0], p[1], I.nx * dir, I.nz * dir), 0, y, 0.07, { bg: '#2a3036', fg: '#ffffff', border: '#2a3036', lit: true }); if (t2) o.sign(t2, w - 0.1, 0.52, FR(p[0], p[1], -I.nx * dir, -I.nz * dir), 0, y, 0.07, { bg: '#2a3036', fg: '#ffffff', border: '#2a3036', lit: true }); };
      hang('רחבת האוכל · יציאה לחניון ↑', 0, 5.9, 6.5, 6.6, -1, 'יציאה לכיכר ↑'); hang('יציאה לכיכר ↑', 0, 5.9, L - 14.5, 5, 1, 'רחבת האוכל · חניון ↑'); hang('חניון', X, 4.2, L - 1.2, 2.6, -1);
      o.sign('קומה 1 · ייפתח בקרוב', 2.9, 0.4, FR(...K.wld(0, 35.9), I.nx, I.nz), 0, 0.98, 0.06, { bg: '#c4282d', fg: '#ffffff', border: '#c4282d', lit: true });
    });
  }
  const MTAB = [[-2.4, 5], [0.6, 6.3], [-2.8, 8.4], [1.9, 9.4], [-0.6, 11.4]]; // שולחנות רחבת האוכל: [x, מרחק מהקצה]

  // ---------- החניון: שער מהכביש, שילוט, עמודי תאורה עם קוביות צבעוניות, וחזית הכניסה שמול הרכבים ----------
  function mallPark(o, K, ADS) {
    const C = o.C, W = C.W, d = o.d, ST = rgb('#5d6468'), WH = rgb('#eef0f0'), BL2 = '#1c5fa8', f = FR(PARK_IN[0], PARK_IN[1], 0, -1), G0 = 4.4;
    // הדרך פנימה: [x, z]
    const way = [[979.4, 2408], [982, 2411], [986, 2417], [987, 2423]], S = K.pk || (K.pk = { pole: [] });
    if (o.dry) {
      for (const [x, z] of [...way, [986, 2430], [984, 2436], [978, 2440], [977, 2445], [981, 2451], [992, 2467]]) C.clearZone(x, z, 6, true);
      for (const s of [-1, 1]) o.circle(f.x + f.ux * s * G0, f.z + f.uz * s * G0, 0.35);
      for (const z of [4, 9, 14, 20, 26]) C.clearZone(...K.wld(K.X, K.L + z), 5.5, true); // מבט פתוח מהחניון אל הדלת
      C.clearZone(971.5, 2416, 3, true); o.circle(971.5, 2416, 0.6);
      for (const [x, z] of [[1050, 2478], [1072, 2492], [1092, 2470], [1112, 2452], [1100, 2502], [1040, 2510], [1064, 2525], [1126, 2478]]) { let b = null; for (let r = 0; r < 9 && !b; r += 1.2) for (let k = 0; k < 10 && !b; k++) { const a = k * 0.628, p = [x + Math.sin(a) * r, z + Math.cos(a) * r], q = W.nearestRoad(p[0], p[1], 20); if (C.free(p[0], p[1], 0.5) && !(q && q.d < q.seg.w / 2 + 0.6)) b = p; } if (b) { o.circle(b[0], b[1], 0.35); S.pole.push(b); } }
      return;
    }
    const lit = (t, w, h, g, x, y, z, bg, fg) => o.sign(t, w, h, g, x, y, z, { bg, fg: fg || '#ffffff', border: bg, lit: true });
    o.step(() => {
      // ירידה מהמדרכה: אספלט רצוף מהכביש אל השער
      const F0 = FR(0, 0, 0, 1), AS = rgb('#4b4d50'), w = 3.3, L = way.map((p, i) => { const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; return [[p[0] + n[0] * (w + (i ? 0 : 2)), p[1] + n[1] * (w + (i ? 0 : 2))], [p[0] - n[0] * (w + (i ? 0 : 2)), p[1] - n[1] * (w + (i ? 0 : 2))]]; });
      for (let i = 1; i < L.length; i++) { const y0 = i === 1 ? 0.12 : 0.19, y1 = 0.19; qd(d, F0, [[L[i - 1][0][0], y0, L[i - 1][0][1]], [L[i][0][0], y1, L[i][0][1]], [L[i][1][0], y1, L[i][1][1]], [L[i - 1][1][0], y0, L[i - 1][1][1]]], AS, true); }
      // שער עם שלט גדול, מחסומים מורמים ועמדת כרטיסים
      for (const s of [-1, 1]) { bx(d, f, s * G0, 2.7, 0, 0.42, 5.4, 0.42, ST, 63); bx(d, f, s * G0, 0.4, 0, 0.6, 0.8, 0.6, rgb('#e6c21f'), 63); }
      bx(d, f, 0, 5, 0, G0 * 2 + 0.9, 1.3, 0.36, rgb(BL2), 63); lit('P  חניון שרונים', 7.4, 1.05, f, 0, 5, 0.2, BL2); lit('יציאה  ·  להתראות', 6, 0.9, FR(f.x, f.z, 0, 1), 0, 5, 0.2, BL2);
      bx(d, f, 0, 4.16, 0, 3.6, 0.3, 0.12, rgb('#e6c21f'), 63); lit('גובה עד 4 מ׳', 2.6, 0.26, f, 0, 4.16, 0.07, '#e6c21f', '#20242a');
      for (const s of [-1, 1]) { bx(d, f, s * 3.7, 0.55, -1.6, 0.34, 1.1, 0.34, rgb('#e2572b'), 63); const g = new T.BoxGeometry(0.1, 3.2, 0.06); plain(d, g, f, s * 3.7, 2.6, -1.6, WH); for (let k = 0; k < 4; k++) bx(d, f, s * 3.7, 1.5 + k * 0.8, -1.6, 0.11, 0.34, 0.075, rgb('#c4282d'), 63); }
      // עמוד שילוט גדול ליד הכביש
      const g = FR(971.5, 2416, 0.5, -0.866); for (const s of [1, -1]) { const q = FR(971.5, 2416, 0.5 * s, -0.866 * s); lit('קניון שרונים', 2.9, 0.8, q, 0, 7.3, 0.3, '#c4282d'); lit(s > 0 ? 'P  חניון ←' : 'P  חניון →', 2.9, 0.75, q, 0, 6.35, 0.3, BL2); ['אופנה · נעליים', 'סלולר · אופטיקה', 'קפה · גלידה', 'ספרים · לבית', 'פארם · טיפוח'].forEach((t, i) => lit(t, 2.9, 0.62, q, 0, 5.5 - i * 0.76, 0.3, ['#2f7d5a', '#e0a526', '#7a5aa6', '#2f7fb8', '#d2557c'][i])); }
      bx(d, g, 0, 4.1, 0, 3.2, 7.8, 0.52, rgb('#3a4046'), 63); bx(d, g, 0, 0.2, 0, 3.8, 0.4, 1, rgb('#8f8a80'), 63);
    });
    o.step(() => {
      S.pole.forEach(([x, z], i) => {
        const g = FR(x, z, 0.55, 0.835); bx(d, g, 0, 4.6, 0, 0.18, 9.2, 0.18, WH, 63); bx(d, g, 0, 9, 0, 3.4, 0.12, 0.12, WH, 63); bx(d, g, 0, 0.3, 0, 0.5, 0.6, 0.5, rgb('#e6c21f'), 63);
        [-1.5, -0.55, 0.55, 1.5].forEach((q, k) => bx(d, g, q, 9.05 + (k % 2) * 0.35, 0, 0.6, 0.6, 0.6, ADS[(i + k * 2) % 6], 63)); o.glow.push([x, 0.14, z, 0.6, tint.warm]);
        for (const s of [-1, 1]) { const q = FR(x, z, 0.55 * s, 0.835 * s); lit('P ' + 'אבגדהוזח'[i], 0.95, 0.95, q, 0, 3.4, 0.12, ['#2f7fb8', '#5a9e4b', '#d2557c', '#c77a1e'][i % 4]); lit(i & 1 ? 'לכניסה לקניון' : 'יציאה', 1.7, 0.36, q, 0, 2.65, 0.12, '#2a3036'); }
      });
      // מעל הכניסה מהחניון: מסך גדול, שני שלטים עגולים וקוביית זכוכית על הגג
      const e = K.back.f, b = FR(e.x + e.ux * K.bx0, e.z + e.uz * K.bx0, e.nx, e.nz);
      bx(d, b, 0, 8, 2.5, 8.4, 3, 0.2, rgb('#15181b'), 63); lit('ברוכים הבאים לשרונים!', 8, 2.6, b, 0, 8, 2.62, '#3a2f8f', '#ffe08a');
      const y0 = 13.2, h = 5.6, c = FR(b.x - b.nx * 6, b.z - b.nz * 6, Math.sin(0.5), Math.cos(0.5)), LG = rgb('#8fc7bb');
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const a = (i / 4 - 0.5) * h, q = (j / 4 - 0.5) * h, ed = i % 4 === 0 || j % 4 === 0; if (ed) { bx(d, c, a, y0 + h / 2 + 0.3, q, 0.1, h, 0.1, LG, 63); } for (const s of [-1, 1]) { bx(d, c, a, y0 + 0.3 + (j / 4) * h, (s * h) / 2, 0.09, 0.09, 0.09, LG, 63); if (i === 0) { bx(d, c, 0, y0 + 0.3 + (j / 4) * h, (s * h) / 2, h, 0.09, 0.09, LG, 63); bx(d, c, (s * h) / 2, y0 + 0.3 + (j / 4) * h, 0, 0.09, 0.09, h, LG, 63); } } }
      for (let k = 0; k < 4; k++) bx(d, c, (k % 2 - 0.5) * 1.7, y0 + 1.6 + k * 0.9, ((k >> 1) - 0.5) * 1.5, 1.3, 1.3, 1.3, ADS[k], 63); bx(d, c, 0, y0 + 0.1, 0, h + 0.6, 0.5, h + 0.6, ST, 63);
      // שילוט חנויות על החזית שפונה לכיכר ועל הצד של רמתיים
      const M = K.main; for (const [x, t, bg, fg] of [[4.4, 'אופנת שרונים', '#17181a', '#ffffff'], [M.L - 4.6, 'סופר הרקון', '#c4282d', '#ffffff']]) lit(t, 5.4, 1.1, M.f, x, 6.9, 0.12, bg, fg);
    });
  }

  const PARK_IN = [986.8, 2424.5];
  site('hod', 'mall', 1115, 2465, 125, (o) => {
    const b = at.mall;
    if (!b || b.p.length !== 40) return;
    const P = ptsOf(b), E = edgesOf(P), H = 12.6, GR = rgb('#e9ecec'), RED = rgb('#c4282d'), WB = rgb('#f3f4f3'), MID = rgb('#9aa1a5'), RF = rgb('#565c61'), GRAN = rgb('#7c7068'), AL = rgb('#c5cbce'), few = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const pickE = (x, z) => E.reduce((a, e) => { const f = e.f, d = Math.hypot(f.x + (f.ux * e.L) / 2 - x, f.z + (f.uz * e.L) / 2 - z); return !a || d < a.d ? { e, d } : a; }, null).e;
    const main = pickE(1058, 2370), side = pickE(1017, 2408), west = pickE(1003, 2442), ADS = ['#e0a526', '#2f7fb8', '#5a9e4b', '#d2557c', '#7a5aa6', '#e2703a'].map(rgb);
    // כניסה: פתח זכוכית גבוה, מסגרת, גגון ודלתות
    const K = mallF(b), back = E.find((e) => Math.hypot(e.f.x - K.back.f.x, e.f.z - K.back.f.z) < 0.1);
    const gate = (e, w, title, m, open, small) => {
      const f = e.f, D = 2.2, T0 = H + 2.4, W2 = w / 2;
      o.box(f, m - w / 2 - 0.6, 0.7, 0, D); o.box(f, m + w / 2 + 0.6, 0.7, 0, D);
      if (o.dry && open) for (const s of [-1, 1]) { const P = (x) => [f.x + f.ux * x + f.nx * 1.9, f.z + f.uz * x + f.nz * 1.9]; o.C.addSeg(...P(m + s * 4.05), ...P(m + s * W2)); }
      o.step(() => {
        const g = FR(f.x + f.nx * D, f.z + f.nz * D, f.nx, f.nz);
        cells(o.w, g, m - w / 2, m + w / 2, -0.35, 4.1, T0 - 1, { k: PANEL, c: rgb('#39434b'), cw: 2.6, r: rowsOf(R.CURTAIN), fh: 2.6, lit: 0.88, seed: 61, acc: BL.packC('#1f2a31') });
        for (let x = m - w / 2; x <= m + w / 2 + 0.01; x += w / Math.round(w / 2.6)) bx(o.d, g, x, (4.1 + T0 - 1) / 2, -0.28, 0.1, T0 - 5.1, 0.16, AL, 15);
        for (let y = 4.1; y < T0 - 1; y += 2.6) bx(o.d, g, m, y, -0.28, w, 0.12, 0.18, AL, 63);
        for (const s of [-1, 1]) { solid(o.w, new T.BoxGeometry(1.3, T0, D + 0.5), f, m + s * (w / 2 + 0.6), T0 / 2, D / 2 + 0.1, GR, PANEL, { seed: 3 }); bx(o.d, f, m + s * (w / 2 + 0.6), T0 / 2 + 1, D + 0.37, 0.42, T0 - 3, 0.06, RED, 15); }
        solid(o.w, new T.BoxGeometry(w + 2.6, 1.7, D + 0.5), f, m, T0 - 0.2, D / 2 + 0.1, GR, PANEL, { seed: 3 }); bx(o.d, f, m, T0 + 0.75, D / 2 + 0.15, w + 3.1, 0.22, D + 0.9, RF, 63);
        // גגון ודלתות
        bx(o.d, f, m, 3.85, D + 0.9, w - 0.4, 0.34, 2.6, AL, 63); bx(o.d, f, m, 3.64, D + 0.9, w - 1, 0.06, 2.2, WB, 63);
        for (let k = -2; k <= 2; k++) if (!open || Math.abs(k) > 1) pane(o.w, g, m + k * 2.7, 0.06, -0.3, 2.6, 3.3, R.LOBBY, 30 + k, 0.97);
        if (open) { bx(o.d, g, m, 3.46, -0.3, 8.3, 0.14, 0.2, AL, 63); for (const x of [-4.05, 4.05]) bx(o.d, g, m + x, 1.7, -0.3, 0.12, 3.4, 0.2, AL, 63); }
        for (const s of [-1, 1]) if (w / 2 - 6.9 > 1) { const q = w / 2 - 6.9; cells(o.w, g, m + (s < 0 ? -w / 2 : 6.9), m + (s < 0 ? -6.9 : w / 2), -0.32, 0, 3.7, { k: PANEL, c: rgb('#6a7780'), cw: q, r: rowsOf(R.CURTAIN), fh: 3.7, lit: 0.8, seed: 66 }); }
        o.sign(open || 'לכניסה: הדלת שמול הכיכר', open ? 2.6 : 4.6, 0.5, f, m, 4.35, D + 2.22, { bg: '#c4282d', fg: '#ffffff', border: '#c4282d', lit: true });
        o.sign(title, 7.8, 1.5, f, m, T0 - 0.22, D + 0.4, { bg: '#d3d6d7', fg: '#b01f28', border: '#d3d6d7', lit: true });
        for (const x of [-w / 3, 0, w / 3]) o.glow.push([f.x + f.ux * (m + x) + f.nx * (D + 1), 3, f.z + f.uz * (m + x) + f.nz * (D + 1), 1, tint.warm, f.nx, f.nz]);
      });
      o.pave(f, m, w / 2 + (small ? 1 : 5), 0, small ? 3 : 9);
      o.step(() => plaza(o, f, m - w / 2 - (small ? 1 : 5), m + w / 2 + (small ? 1 : 5), small ? 3 : 9));
    };
    gate(main, 24, 'קניון שרונים', main.L / 2, 'כניסה'); gate(side, 15, 'קניון שרונים', side.L / 2); gate(back, 13, 'קניון שרונים', K.bx0, 'כניסה מהחניון', true);
    const HOLE = (e) => (e === main ? [main.L / 2 - 11.9, main.L / 2 + 11.9] : e === back ? [K.bx0 - 6.4, K.bx0 + 6.4] : null);
    E.forEach((e, i) => o.step(() => {
      const f = e.f, L = e.L, m = L / 2, rn = G.rng(900 + i);
      const hole = HOLE(e), near = (x, k) => (e === main && Math.abs(x - m) < 14 + k) || (e === side && Math.abs(x - m) < 9 + k) || (e === back && Math.abs(x - K.bx0) < 8 + k);
      for (const [a, c] of hole ? [[0, hole[0]], [hole[1], L]] : [[0, L]]) if (c - a > 0.1) { cells(o.w, f, a, c, 0, 0, H, { k: PANEL, c: GR, cw: 2.4, fh: 1.26, seed: 12 + i }); bx(o.d, f, (a + c) / 2, 0.5, 0.06, c - a, 1, 0.12, GRAN, 63); }
      if (hole) cells(o.w, f, hole[0], hole[1], 0, 10.9, H, { k: PANEL, c: GR, cw: 2.4, fh: 1.26, seed: 12 + i });
      // פסים אדומים קצרים, מפוזרים בגבהים שונים על הלוחות — כמו בצילומים מהרחוב
      if (L > 7) for (let x = 1.5, k = 0; x < L - 4; k++) { const w = Math.min(L - x - 1, 3.6 + rn() * 4.2), y = [10.6, 4.1, 8.1, 5.9, 11.3, 3.2][(k + i) % 6]; if (!near(x + w / 2, 1 + w / 2)) bx(o.d, f, x + w / 2, y, 0.05, w, 0.52, 0.07, RED, 63); x += w * 0.55 + rn() * 3.4; }
      if (L < 12) return;
      // חלונות ראווה ושלטי בד צבעוניים בין הלוחות
      for (let x = 5; x < L - 4; x += 8.5) {
        if (near(x, 3)) continue;
        pane(o.w, f, x, 1.05, 0.05, 3.3, 2.7, R.LOBBY, 40 + x, 0.85); bx(o.d, f, x, 3.85, 0.3, 3.7, 0.14, 0.7, RF, 63);
      }
    }));
    // בלי עצים עגולים שמסתירים את החזיתות: שם עומדים התמרים
    if (o.palm) for (const e of [main, side, west]) for (let x = 0; x <= e.L; x += 5) o.C.clearZone(e.f.x + e.f.ux * x + e.f.nx * 5, e.f.z + e.f.uz * x + e.f.nz * 5, 5.5, true);
    // הגדר בצד רמתיים מתחילה רק אחרי הכניסה לחניון
    const WF = (x) => Math.hypot(west.f.x + west.f.ux * x + west.f.nx * 7 - 986.5, west.f.z + west.f.uz * x + west.f.nz * 7 - 2429) > 9.5;
    const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
    // תמרים לאורך החזיתות, וגדר עם ריבועים צבעוניים בצד רמתיים
    for (const e of [main, side, west]) for (let x = 3; x < e.L; x += 6) if (Math.abs(x - e.L / 2) > (e === main ? 14 : e === side ? 10 : 0)) { const X = e.f.x + e.f.ux * x + e.f.nx * 3.6, Z = e.f.z + e.f.uz * x + e.f.nz * 3.6; if (o.palm && o.C.free(X, Z, 0.5)) { o.C.tree(X, Z, 1.42 + ((x * 7) % 5) * 0.05, true); o.circle(X, Z, 0.32); } }
    if (o.palm) for (const [e, w] of [[main, 24], [side, 15]]) for (const s of [-1, 1]) { const f = e.f; for (let k = 0; k < 4; k++) { const x = e.L / 2 + s * (w / 2 + 2 + k * 1.1), X = f.x + f.ux * x + f.nx * 3.4, Z = f.z + f.uz * x + f.nz * 3.4, t = o.C.tileAt(X, Z); (t.xb || (t.xb = [])).push([k & 1, X, Z, k, 0.6, 0]); } }
    o.step(() => {
      // גג כהה שבולט החוצה ועולה כמו מצחייה: טבעת אחת רצופה סביב כל הבניין, עם פינות סגורות
      const n = E.length, V = (k) => E[(k + n) % n], ring = (d) => E.map((e, k) => { const a = V(k - 1).f, c = e.f, det = a.nx * c.nz - a.nz * c.nx, [x, z] = P[k]; if (Math.abs(det) < 0.05) return [x + c.nx * d, z + c.nz * d]; return [x + (d * (c.nz - a.nz)) / det, z + (d * (a.nx - c.nx)) / det]; });
      const F0 = FR(0, 0, 0, 1), A0 = ring(0.06), A1 = ring(2), A2 = ring(-1.6), P3 = (q, y) => [q[0], y, q[1]];
      for (let k = 0; k < n; k++) { const j = (k + 1) % n; qd(o.d, F0, [P3(A0[k], H - 0.05), P3(A0[j], H - 0.05), P3(A1[j], H + 1.1), P3(A1[k], H + 1.1)], mul(RF, 0.8), true); qd(o.d, F0, [P3(A1[k], H + 1.1), P3(A1[j], H + 1.1), P3(A1[j], H + 1.4), P3(A1[k], H + 1.4)], RF, true); qd(o.d, F0, [P3(A1[k], H + 1.4), P3(A1[j], H + 1.4), P3(A2[j], H + 1.8), P3(A2[k], H + 1.8)], RF, true); qd(o.d, F0, [P3(A2[k], H + 1.8), P3(A2[j], H + 1.8), P3(A2[j], H + 0.3), P3(A2[k], H + 0.3)], mul(RF, 0.9), true); }
      flat(o.w, P, H + 0.4, mul(rgb('#c6c4bd'), 0.6), CONC);
      // מתקני גג ופתח אור
      const f = main.f, q = (a, d) => FR(f.x + f.ux * a - f.nx * d, f.z + f.uz * a - f.nz * d, f.nx, f.nz);
      for (const [a, d, w, h, l] of [[-8, 18, 8, 2.4, 6], [58, 22, 8, 2.6, 7], [-20, 34, 7, 2.2, 6], [82, 30, 9, 2.6, 7], [108, 60, 10, 2.4, 7], [130, 96, 9, 2.6, 7]]) if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([s, t]) => { const g = q(a + s * (w / 2 + 2), d + t * (l / 2 + 2)); return inPoly(P, g.x, g.z); })) bx(o.d, q(a, d), 0, H + 0.4 + h / 2, 0, w, h, l, rgb('#cfd2d2'), 47);
      const g = q(26, 24), GL = rgb('#8fb4c2'), y = H + 0.4; bx(o.d, g, 0, y + 0.4, 0, 8.4, 0.8, 18, WB, 47); for (const s of [-1, 1]) qd(o.d, g, [[s * 4, y + 0.8, -8.8], [s * 4, y + 0.8, 8.8], [0, y + 2.7, 8.8], [0, y + 2.7, -8.8]], GL, true);
    });
    o.step(() => {
      const f = west.f, L = west.L;
      for (let x = 1; x < L - 1; x += 2.1) if (WF(x + 1)) { bx(o.d, f, x + 1, 0.45, 7, 2.1, 0.9, 0.22, rgb('#d9d2c2'), 63); for (let k = 0; k < 3; k++) if ((((x * 10) | 0) + k) % 4) bx(o.d, f, x + 0.35 + k * 0.68, 1.2 + (k % 2) * 0.1, 7, 0.6, 0.55, 0.06, ADS[(((x * 7) | 0) + k) % 6], 63); }
    });
    if (o.dry) for (let x = 1; x < west.L - 1; x += 2.1) if (WF(x + 1)) o.C.addSeg(west.f.x + west.f.ux * x + west.f.nx * 7, west.f.z + west.f.uz * x + west.f.nz * 7, west.f.x + west.f.ux * (x + 2.1) + west.f.nx * 7, west.f.z + west.f.uz * (x + 2.1) + west.f.nz * 7);
    mallHall(o, K); mallPark(o, K, ADS);
    // גדר האריחים הצבעוניים שלפני החזית, על קיר גרניט נמוך
    for (const e of E) {
      const f = e.f, gw = e === main ? 18.5 : e === side ? 14 : 0, at2 = (x, z) => [f.x + f.ux * x + f.nx * z, f.z + f.uz * x + f.nz * z], c0 = at2(e.L / 2, 0);
      if (e === west || e.L < 9 || Math.hypot(c0[0] - 1030, c0[1] - 2385) > 85) continue;
      for (let k = 0; k < Math.floor(e.L / 2.1); k++) {
        const x = (e.L % 2.1) / 2 + (k + 0.5) * 2.1, p = at2(x, 5.8), q = o.C.W.nearestRoad(p[0], p[1], 20, (r) => r.cls !== 'path');
        if ((gw && Math.abs(x - e.L / 2) < gw) || (q && q.d < q.seg.w / 2 + 2.4)) continue;
        if (E.some((n) => { const u = (p[0] - n.f.x) * n.f.ux + (p[1] - n.f.z) * n.f.uz, v = (p[0] - n.f.x) * n.f.nx + (p[1] - n.f.z) * n.f.nz; return n !== e && u > -2 && u < n.L + 2 && Math.abs(v) < 5; })) continue;
        if (o.palm) { const u = at2(x - 1.05, 5.8), v = at2(x + 1.05, 5.8); o.C.clearZone(p[0], p[1], 1.1, true); o.C.addSeg(u[0], u[1], v[0], v[1]); continue; }
        bx(o.d, f, x, 0.36, 5.8, 2.1, 0.72, 0.34, GRAN, 63); bx(o.d, f, x, 1.5, 5.8, 2.1, 0.06, 0.06, RF, 63); bx(o.d, f, x - 1.05, 1.1, 5.8, 0.07, 0.8, 0.07, RF, 63);
        for (let j = 0; j < 3; j++) { const c = ADS[(k * 3 + j * 5) % 6]; bx(o.d, f, x - 0.68 + j * 0.68, 1.1, 5.8, 0.5, 0.5, 0.05, mul(c, 0.55), 63); const g = new T.CylinderGeometry(0.17, 0.17, 0.09, 12); g.rotateX(Math.PI / 2); plain(o.d, g, f, x - 0.68 + j * 0.68, 1.1, 5.8, c); }
      }
    }
  });

  // הכיכר מול הקניון: עצי סוככית, שיחים עגולים, כדי חרס, פריחה ודגל — מהצילומים
  site('hod', 'mallRing', 1016, 2378.8, 10, (o) => {
    const C = o.C, f = FR(o.x, o.z, 0, 1), CLAY = rgb('#b9683f'), R0 = 7.6;
    if (o.palm) {
      C.clearZone(1017, 2359, 9.5, true); // מבט פתוח אל הקניון
      const bush = (a, d, k, s) => { const x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d, t = C.tileAt(x, z); (t.xb || (t.xb = [])).push([k, x, z, a, s, 0.1]); };
      for (const a of [0.5, 2.6, 4.7]) { const x = o.x + Math.sin(a) * 4.4, z = o.z + Math.cos(a) * 4.4; C.tree(x, z, 0.85, false); o.circle(x, z, 0.4); }
      for (let k = 0; k < 26; k++) bush((k / 26) * TAU, R0 - 0.8, k % 3 ? 1 : 2, 0.45);
      for (let k = 0; k < 9; k++) bush((k / 9) * TAU + 0.2, 5.6, 0, 0.75);
      o.circle(o.x, o.z, 1.2);
    }
    plain(o.d, lathe([[R0, 0], [R0, 0.32], [R0 - 0.26, 0.32], [R0 - 0.26, 0.1]], 40), f, 0, 0, 0, rgb('#c9c0ae'));
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU, x = Math.sin(a) * 2.9, z = Math.cos(a) * 2.9; plain(o.d, lathe([[0, 0], [0.26, 0], [0.46, 0.4], [0.4, 0.8], [0.27, 0.95], [0.34, 1.04], [0, 1.0]], 14), f, x, 0.08, z, CLAY); }
    solid(o.w, lathe([[1.3, 0], [1.3, 0.5], [1.1, 0.6], [0, 0.6]], 20), f, 0, 0, 0, rgb('#cbb892'), ASHLAR, { cyl: 1.3, seed: 8 });
    flagpole(o.d, o.x, o.z, 9.5, 0.7);
  }, 8);

  // ================= ראש העין: מגדל אפק (מגדל צדק) =================
  // לפי צילומים (ויקישיתוף, 2017): מבנה אבן בהיר וסגור סביב חצר, גגות שטוחים עם כיפות נמוכות, מעט פתחים לא סדירים,
  // אגף גבוה בפינה, על גבעה יבשה. קו המתאר והשביל לשער מהמפה; המקום המדויק של כל פתח — בערך
  site('rh', 'afek', -121, 1520, 32, (o) => {
    const b = at.afek;
    if (!b) return;
    const p = b.p, rn = G.rng(1191), C1 = rgb('#e6dbc1'), C2 = rgb('#d6c8a6'), pt = (i) => [p[i * 2], p[i * 2 + 1]];
    // ארבעת הקווים הראשיים: צפון, מזרח, דרום, מערב
    const LN = [[pt(0), pt(1)], [pt(3), pt(4)], [pt(4), pt(5)], [pt(5), pt(0)]], mid = [b.cx, b.cz];
    const frame = (A, B) => { const L = Math.hypot(B[0] - A[0], B[1] - A[1]); let nx = -(B[1] - A[1]) / L, nz = (B[0] - A[0]) / L; const out = nx * (A[0] - mid[0]) + nz * (A[1] - mid[1]) > 0; if (!out) { nx = -nx; nz = -nz; } const f = FR(A[0], A[1], nx, nz), dir = f.ux * (B[0] - A[0]) + f.uz * (B[1] - A[1]) > 0; return dir ? [f, L] : [FR(B[0], B[1], nx, nz), L]; };
    // קו עליון שבור: שקעים רחבים במקומות שהקיר קרס, ונדבכים לא אחידים. hold — הקצוות נשארים בגובה המלא
    const ruin = (L, h, amp, hold) => {
      const T1 = [], ph = rn() * 9, dip = (q) => { const v = 0.5 + 0.3 * Math.sin(q * 0.42 + ph) + 0.2 * Math.sin(q * 1.13 + ph * 2.7); return v * v; };
      for (let q = 0; q < L - 0.01;) { const e = Math.min(L, q + 0.45 + rn() * 1.25), m = (q + e) / 2, k = hold ? Math.min(1, m / hold, (L - m) / hold) : 1, v = Math.round((h - amp * dip(m) * k - rn() * 0.22 * k) / 0.14) * 0.14, sl = rn() < 0.4 ? 0.16 : 0; T1.push([q, v + sl * k], [e, v]); q = e; }
      return T1;
    };
    const row = (L, y, w, h, step, skip) => { const out = [], n = Math.max(1, Math.floor((L - 3) / step)); for (let i = 0; i < n; i++) { const x = L / 2 + (i - (n - 1) / 2) * step; if (!(skip && skip(x))) out.push({ x, y, w, h }); } return out; };
    // פתחים מעטים ולא סדירים: חלון קטן, קשת שבורה, או פתח גדול בקומת הקרקע
    const few = (L, y, skip) => { const out = []; for (let x = 2.6 + rn() * 1.6; x < L - 2.4; x += 3 + rn() * 2.6) { const q = rn(); if (q < 0.5) out.push({ x, y: y + rn() * 0.5, w: 0.62, h: 1.05, flat: true }, ...(q < 0.18 ? [{ x: x + 1.0, y: y + 0.2, w: 0.55, h: 1.05, flat: true }] : [])); else if (q < 0.68) out.push({ x, y: y - 0.7, w: 1.5, h: 2.5 }); else if (q < 0.84 && !(skip && skip(x))) out.push({ x, y: 0, w: 2.2, h: 3.1 }); } return out; };
    const [fN, lN] = frame(...LN[0]), gx = (-127.6 - fN.x) * fN.ux + (1506.6 - fN.z) * fN.uz, gate = (x) => Math.abs(x - gx) < 4.2, TH = 1.15;
    o.step(() => archWall(o.w, fN, 0, ruin(lN, 9.8, 0.9), [{ x: gx, y: 0, w: 3.4, h: 4.7 }, ...few(lN, 6.1, gate)], TH, 0, C1, ROUGH, 21));
    const wall = (A, B, h, amp, ops) => o.step(() => { const [f, L] = frame(A, B); archWall(o.w, f, 0, ruin(L, h, amp), ops(L), TH, 0, C1, ROUGH, 25); });
    wall(pt(1), pt(2), 9.4, 0.8, () => []); wall(pt(2), pt(3), 8.6, 0.8, (L) => few(L, 5.4));
    wall(...LN[1], 8.0, 1.3, (L) => few(L, 4.9)); wall(...LN[2], 8.5, 1.0, (L) => few(L, 5.2)); wall(...LN[3], 9.6, 0.8, (L) => few(L, 6));
    // אבני גזית סביב השער, וסבכת ברזל שסוגרת אותו
    for (let k = 0; k <= 10; k++) { const a = Math.PI * (k / 10), g = new T.BoxGeometry(0.62, 0.66, 0.24); g.rotateZ(a - Math.PI / 2); solid(o.w, g, fN, gx + Math.cos(a) * 2.02, 3.0 + Math.sin(a) * 2.02, 0.05, mul(C1, k % 2 ? 1.1 : 0.98), ASHLAR, { noAO: 1 }); }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) solid(o.w, new T.BoxGeometry(k % 2 ? 0.6 : 0.8, 0.58, 0.24), fN, gx + s * (k % 2 ? 2.0 : 2.1), 0.32 + k * 0.6, 0.05, mul(C1, k % 2 ? 1.08 : 0.96), ASHLAR, { noAO: 1 });
    for (let x = -1.6; x <= 1.61; x += 0.2) bx(o.d, fN, gx + x, Math.min(4.5, 3.0 + Math.sqrt(Math.max(0, 2.89 - x * x))) / 2, -0.55, 0.045, Math.min(4.5, 3.0 + Math.sqrt(Math.max(0, 2.89 - x * x))), 0.045, DARK, 47); for (const y of [0.25, 1.6, 3.0]) bx(o.d, fN, gx, y, -0.55, 3.4, 0.08, 0.06, DARK, 63);
    // קירות פנימיים עם קשתות אל החצר, 6.6 מ׳ מהקיר החיצוני
    const IN = 6.6, off = LN.map(([A, B]) => { const [f, L] = frame(A, B); return { a: [f.x - f.nx * IN, f.z - f.nz * IN], u: [f.ux, f.uz], f }; });
    const X = (i, j) => { const a = off[i], q = off[j], dt = a.u[0] * q.u[1] - a.u[1] * q.u[0], t = ((q.a[0] - a.a[0]) * q.u[1] - (q.a[1] - a.a[1]) * q.u[0]) / dt; return [a.a[0] + a.u[0] * t, a.a[1] + a.u[1] * t]; };
    const I = [X(3, 0), X(0, 1), X(1, 2), X(2, 3)], O = [pt(0), X2(0, 1), pt(4), pt(5)];
    function X2(i, j) { const a = frame(...LN[i])[0], q = frame(...LN[j])[0], dt = a.ux * q.uz - a.uz * q.ux, t = ((q.x - a.x) * q.uz - (q.z - a.z) * q.ux) / dt; return [a.x + a.ux * t, a.z + a.uz * t]; }
    const inner = (A, B, h, amp, two) => o.step(() => { const [f0, L] = frame(A, B), f = FR(f0.x + f0.ux * L, f0.z + f0.uz * L, -f0.nx, -f0.nz); archWall(o.w, f, 0, ruin(L, h, amp), [...row(L, 0, 2.7, 3.5, 4.0), ...(two ? row(L, 5.0, 1.7, 2.6, 4.0) : [])], 0.85, 0, C2, ROUGH, 28); });
    inner(I[0], I[1], 9.3, 0.6, true); inner(I[1], I[2], 7.4, 0.5); inner(I[2], I[3], 7.9, 0.6); inner(I[3], I[0], 9.1, 0.6, true);
    // רצפות הקומה השנייה וגגות. באגף הדרומי הגג קרס בחלקו
    const slab = (A, B, D, E, y, c) => cap(o.w, [...A, ...B, ...D, ...E], T.ShapeUtils.area([V2(...A), V2(...B), V2(...D)]) < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], y, c, CONC), mixP = (A, B, t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], sand = mul(rgb('#b8a682'), 0.62);
    slab(O[0], O[1], I[1], I[0], 4.55, sand); slab(O[3], O[0], I[0], I[3], 4.55, sand); slab(O[1], O[2], I[2], I[1], 4.4, sand); slab(O[2], mixP(O[2], O[3], 0.45), mixP(I[2], I[3], 0.42), I[2], 4.4, sand);
    // גגות שטוחים מטויחים, כל אגף בגובה אחר, וכיפות נמוכות מעל החדרים
    const roofC = rgb('#d3c8b0'), poly = (P, y, c) => { const v = P.map((q) => V2(...q)), t = []; for (const k of T.ShapeUtils.triangulateShape(v, [])) { const u = k.map((i) => v[i]); t.push(...(T.ShapeUtils.area(u) < 0 ? k : [k[0], k[2], k[1]])); } cap(o.w, P.flat(), t, y, c, CONC); };
    o.step(() => {
      poly([O[0], pt(1), pt(2), I[1], I[0]], 8.75, roofC); poly([pt(2), pt(3), O[2], I[2], I[1]], 6.95, mul(roofC, 0.96)); poly([O[2], O[3], I[3], I[2]], 7.45, mul(roofC, 1.03)); poly([O[3], O[0], I[0], I[3]], 8.55, roofC);
      const dome = (A, B, t, y, rr) => { const q = mixP(A, B, t), D = [[rr + 0.35, 0], [rr + 0.35, 0.3], [rr, 0.34]]; for (let i = 1; i <= 7; i++) { const e = (i / 7) * Math.PI * 0.5; D.push([Math.max(0, Math.cos(e) * rr), 0.34 + Math.sin(e) * rr * 0.5]); } solid(o.w, lathe(D, 20), FR(q[0], q[1], 0, 1), 0, y, 0, mul(roofC, 1.02), PLASTER, { cyl: rr, noAO: 1 }); }, c2 = (i) => mixP(O[i], I[i], 0.5);
      dome(c2(0), c2(1), 0.45, 8.75, 2.3); dome(c2(0), c2(1), 0.66, 8.75, 1.9); dome(c2(1), c2(2), 0.4, 6.95, 2.4); dome(c2(1), c2(2), 0.72, 6.95, 1.8); dome(c2(2), c2(3), 0.22, 7.45, 2.4); dome(c2(2), c2(3), 0.5, 7.45, 2.0); dome(c2(3), c2(0), 0.3, 8.55, 2.4);
      // גבעה יבשה סביב
      const e0 = [], n = 40, r0 = G.rng(77); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; let far = 0; for (let i = 0; i < p.length; i += 2) far = Math.max(far, (p[i] - b.cx) * Math.sin(a) + (p[i + 1] - b.cz) * Math.cos(a)); const q = far + 5 + r0() * 3; e0.push([b.cx + Math.sin(a) * q, b.cz + Math.cos(a) * q]); }
      poly(e0, 0.035, rgb('#94865f'));
    });
    const [fW] = frame(...LN[3]);
    // קרקע החצר והחדרים, מעל הדשא
    cap(o.w, O.flat(), T.ShapeUtils.area(O.map((q) => V2(...q))) < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], 0.1, mul(sand, 0.98), CONC);
    // המגדל בפינה הצפון־מערבית
    const tw = 10.5, ft = FR(O[0][0] - fN.nx * 0.12 - fW.nx * 0.12, O[0][1] - fN.nz * 0.12 - fW.nz * 0.12, fN.nx, fN.nz), s = (I[0][0] - O[0][0]) * ft.ux + (I[0][1] - O[0][1]) * ft.uz > 0 ? 1 : -1;
    for (const [nx, nz, x, z] of [[ft.nx, ft.nz, 0, 0], [-ft.nx, -ft.nz, 0, -tw], [ft.ux * s, ft.uz * s, s * tw, 0], [-ft.ux * s, -ft.uz * s, 0, 0]]) o.step(() => {
      const q = FR(0, 0, nx, nz), cxl = s * tw * 0.5, C0 = [ft.x + ft.ux * cxl - (ft.nx * tw) / 2, ft.z + ft.uz * cxl - (ft.nz * tw) / 2], fq = FR(C0[0] + nx * (tw / 2) - q.ux * (tw / 2), C0[1] + nz * (tw / 2) - q.uz * (tw / 2), nx, nz);
      const geo = over(ruin(tw, 12.8, 0.9, 2.2), [2.4, 6.1].map((x) => ({ x, w: 1.2, y: 9.3, h: 2 })));
      const Sh = new T.Shape(); Sh.moveTo(0, 8.2); Sh.lineTo(tw, 8.2); for (let i = geo.length - 1; i >= 0; i--) Sh.lineTo(...geo[i]);
      for (const wx of [2.4, 6.1]) { const h = new T.Path(), r = 0.6; h.moveTo(wx - r, 9.3); h.lineTo(wx - r, 10.7); for (let k = 1; k < 8; k++) { const a = Math.PI - (k / 8) * Math.PI; h.lineTo(wx + Math.cos(a) * r, 10.7 + Math.sin(a) * r); } h.lineTo(wx + r, 10.7); h.lineTo(wx + r, 9.3); Sh.holes.push(h); }
      solid(o.w, new T.ExtrudeGeometry(Sh, { depth: 0.8, bevelEnabled: false, curveSegments: 1 }), fq, 0, 0, -0.8, mul(C1, 0.98), ROUGH, { seed: 33, noAO: 1 });
    });
    { const q = (a, c) => [ft.x + ft.ux * s * a - ft.nx * c, ft.z + ft.uz * s * a - ft.nz * c], e = 0.3; o.step(() => poly([q(e, e), q(tw - e, e), q(tw - e, tw - e), q(e, tw - e)], 11.7, mul(roofC, 1.02))); }
    // פינות מאבני גזית גדולות, ושיחי בר על הקירות ולמרגלותיהם
    for (const [q, f1, f2, top] of [[O[0], fN, fW, 12.2], [O[1], fN, frame(...LN[1])[0], 0]]) for (let y = 0.3; y < top; y += 0.6) { const k = Math.round(y / 0.6) % 2, a = k ? f1 : f2, o2 = k ? f2 : f1; solid(o.w, new T.BoxGeometry(1.1, 0.56, 0.12), FR(q[0] - o2.nx * 0.5, q[1] - o2.nz * 0.5, a.nx, a.nz), 0, y, 0.02, mul(C1, 1.06), ASHLAR, { noAO: 1 }); }
    const GR = ['#6f7d3f', '#58702f', '#8a8a4a', '#4f6a30'].map(rgb), shrub = (x, y, z, r) => { for (let k = 0; k < 3; k++) { const g = new T.IcosahedronGeometry(r * (0.55 + rn() * 0.5), 1); g.scale(1, 0.75, 1); plain(o.d, g, FR(x, z, 0, 1), (rn() - 0.5) * r * 1.5, y + rn() * r * 0.5, (rn() - 0.5) * r * 1.5, GR[(rn() * 4) | 0]); } };
    o.step(() => { for (const [i, x, y] of [[0, 25, 8.6], [0, 36.5, 7.8], [2, 10, 7.4], [2, 33, 7.2], [1, 12, 6.4], [3, 20, 8.8]]) { const [f, L] = frame(...LN[i]); if (x < L) shrub(f.x + f.ux * x - f.nx * 0.6, y, f.z + f.uz * x - f.nz * 0.6, 0.42); } });
    o.step(() => { for (let k = 0; k < 12; k++) { const e = b.edges[(rn() * b.edges.length) | 0], t = 0.05 + rn() * 0.9, x = e.ax + (e.bx - e.ax) * t + e.nx * 0.7, z = e.az + (e.bz - e.az) * t + e.nz * 0.7; if (Math.hypot(x + 127.6, z - 1506) > 7) shrub(x, 0.2, z, 0.5 + rn() * 0.3); } });
    // אבנים שנפלו למרגלות הקירות (לא ליד השער והשביל)
    o.step(() => { for (let k = 0; k < 46; k++) {
      const e = b.edges[(rn() * b.edges.length) | 0], t = rn(), dd = 0.4 + rn() * 1.5, x = e.ax + (e.bx - e.ax) * t + e.nx * dd, z = e.az + (e.bz - e.az) * t + e.nz * dd;
      if (Math.hypot(x + 127.6, z - 1506) < 6 || Math.hypot(x + 90, z - 1523) < 5 || Math.hypot(x + 96, z - 1536) < 6) continue;
      const g = new T.DodecahedronGeometry(0.16 + rn() * 0.3, 0); g.rotateY(rn() * 6); g.scale(1.3, 0.8, 1);
      solid(o.w, g, FR(x, z, 0, 1), 0, 0.12, 0, mul(C1, 0.8 + rn() * 0.25), ROUGH, { noAO: 1 });
    } });
    // שלט הגן ותאורת לילה
    const sx = gx + 5.0, sq = FR(fN.x + fN.ux * sx + fN.nx * 1.6, fN.z + fN.uz * sx + fN.nz * 1.6, fN.nx, fN.nz);
    for (const q of [-1.2, 1.2]) bx(o.d, sq, q, 0.95, 0, 0.12, 1.9, 0.12, WOOD, 47); bx(o.d, sq, 0, 1.55, 0, 2.8, 0.95, 0.09, rgb('#5a3d22'), 63);
    o.sign('מגדל אפק · מגדל צדק', 2.7, 0.85, sq, 0, 1.55, 0.06, { bg: '#6b4a2a', fg: '#fff3d6', border: '#f2d9a0' });
    for (const x of [6, 14, gx, 27, 36]) o.glow.push([fN.x + fN.ux * x + fN.nx * 0.3, 2.4, fN.z + fN.uz * x + fN.nz * 0.3, 0.8, tint.warm, fN.nx, fN.nz]);
    for (const x of [5, 13, 21]) o.glow.push([fW.x + fW.ux * x + fW.nx * 0.3, 2.4, fW.z + fW.uz * x + fW.nz * 0.3, 0.8, tint.warm, fW.nx, fW.nz]);
    o.glow.push([b.cx, 0.2, b.cz, 1.5, tint.warm]);
  });

  // ================= ראש העין: היכל התרבות =================
  // קו המתאר מהמפה; חזית הזכוכית, הגגון ומגדל הבמה — גרסה כללית של אולם מופעים
  site('rh', 'hall', -1110, -306, 32, (o) => {
    const b = at.hall;
    if (!b) return;
    const c = rgb('#ebe4d4'), H = 8.2, TC = rgb('#b4664a');
    b.edges.forEach((e, i) => {
      const [x0, z0] = BL.ends(e), f = FR(x0, z0, e.nx, e.nz), south = e.nz > 0.8 && e.mz > -296;
      if (south && e.L > 3) { cells(o.w, f, 0, e.L, 0, 0, 6.4, { r: R.CURTAIN * 273, c, cw: 3.4, lit: 0.85, k: PANEL, acc: BL.packC('#8fb0b8'), seed: 9 }); cells(o.w, f, 0, e.L, 0, 6.4, H + 0.9, { c, k: PANEL, cw: 3.4 }); }
      else cells(o.w, f, 0, e.L, 0, 0, H + 0.9, { c: i % 3 ? c : mul(c, 0.96), k: PANEL, cw: 3.4, r: e.L > 9 ? rowsOf(R.BLANK, R.TALL) : BLK, m: 0x492, top: 1, lit: 0.6, seed: 9 + i });
      if (e.L > 0.6) { bx(o.d, f, e.L / 2, H + 0.95, -0.12, e.L + 0.1, 0.12, 0.36, mul(c, 0.9), 63); bx(o.d, f, e.L / 2, H + 0.45, -0.24, e.L, 0.9, 0.03, mul(c, 0.8), 32); }
    });
    cap(o.w, b.p, BL.trisOf(b), H, [0.74, 0.73, 0.7], CONC);
    // מגדל הבמה והאולם
    const m = FR(b.cx, b.cz, 0.02, 1), box = (x, z, w, d, y0, y1, cc, k) => { for (const [nx, nz, L, q] of [[m.nx, m.nz, w, d], [-m.nx, -m.nz, w, d], [m.ux, m.uz, d, w], [-m.ux, -m.uz, d, w]]) { const g0 = FR(0, 0, nx, nz), X = m.x + m.ux * x + m.nx * z + (nx * q) / 2, Z = m.z + m.uz * x + m.nz * z + (nz * q) / 2; cells(o.w, FR(X - g0.ux * L / 2, Z - g0.uz * L / 2, nx, nz), 0, L, 0, y0, y1, { c: cc, k, cw: 4 }); } solid(o.w, new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, y1, z, [0.7, 0.69, 0.66], CONC); };
    box(0, -6.5, 20, 11, H, 14.6, TC, METAL); box(0, 4.2, 26, 10, H, 10.6, mul(c, 0.97), PANEL);
    // רחבה, גגון ועמודים לאורך החזית
    const f = FR(-1109.6, -290.5, 0.017, 1), CD = 4.4;
    bx(o.d, f, 0, 0.05, 3.2, 29, 0.1, 7.6, rgb('#c3b69f'), 15); bx(o.d, f, 0, 0.055, 3.2, 28, 0.1, 6.8, rgb('#d2c7b2'), 8);
    bx(o.d, f, 0, 5.4, CD / 2 - 0.6, 28.4, 0.34, CD + 3, WHITE, 63); bx(o.d, f, 0, 5.4, CD + 0.92, 28.5, 0.5, 0.1, TC, 47);
    for (let k = 0; k < 7; k++) { const x = (k - 3) * 4.5; plain(o.d, new T.CylinderGeometry(0.2, 0.2, 5.3, 12), f, x, 2.65, CD, WHITE); o.circle(f.x + f.ux * x + f.nx * CD, f.z + f.uz * x + f.nz * CD, 0.25); if (k < 6) o.bulbs.push([f.x + f.ux * (x + 2.25) + f.nx * (CD - 1.6), 5.18, f.z + f.uz * (x + 2.25) + f.nz * (CD - 1.6), 0.7]); }
    bx(o.d, f, 0, 6.32, CD + 0.5, 9.4, 1.36, 0.14, rgb('#1b3a8a'), 47);
    o.sign('היכל התרבות', 9.2, 1.2, f, 0, 6.32, CD + 0.58, { lit: true });
    o.pave(f, 0, 14.6, -0.8, 7.1);
    // שלטי בד צבעוניים בין החלונות
    for (const [x, cc] of [[-11.25, '#c8452f'], [-6.75, '#e0a52c'], [6.75, '#2f7f8f'], [11.25, '#7a4f9a']]) bx(o.d, f, x, 3.3, CD + 0.02, 0.9, 2.6, 0.05, rgb(cc), 47);
    for (const x of [-11, -4, 4, 11]) o.glow.push([f.x + f.ux * x + f.nx * 3.5, 0.13, f.z + f.uz * x + f.nz * 3.5, 0.8, tint.warm]);
  }, null);

  // שמות למפה הגדולה ולכותרת המיקום. מה שכבר נקרא בשם ב־js/city.js לא חוזר כאן
  const LATE = new Set(['mall', ...RAMK, ...RDET, ...SOUTHK, 'park', 'hill', 'lake', 'towerA', 'towerB', 'cine', 'council', 'harp']);
  const SOLO = new Set(['tank', 'great', 'afek']);
  // ================= פתח תקווה: אצטדיון המושבה =================
  // קווי המתאר של שני היציעים והמגרש מהמפה. המראה לפי צילומים (ויקישיתוף): מעטפת פח אפורה שמתעקלת מהרחוב אל מעל היציע,
  // סבכות פלדה לבנות מתחתיה, עמודי בטון עגולים, אבן בהירה ופח אפור בקצוות, מושבים תכולים וחומת בטון נמוכה מאחורי השערים
  const SHELL = [[-2.6, 6.4], [-4.6, 9.2], [-5.2, 12.2], [-4.3, 15.4], [-1.9, 18.2], [2.4, 20.5], [8, 22], [15, 22.9], [24, 23.1], [32.5, 22.3]];
  function stand(o, b, first, sgn) {
    const p = b.p, a = [p[first * 2], p[first * 2 + 1]], q = [p[((first + 1) % 4) * 2], p[((first + 1) % 4) * 2 + 1]], L = Math.hypot(q[0] - a[0], q[1] - a[1]), ux = (q[0] - a[0]) / L, uz = (q[1] - a[1]) / L, f = FR(a[0], a[1], -uz, ux);
    const few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, w = o.w, d = o.d, Zf = (x) => -x;
    const ALU = mul(rgb('#d3dade'), 1.12), ALU2 = mul(rgb('#c2cad0'), 1.1), TR = rgb('#eef0ee'), GR = rgb('#7d858b'), LT = rgb('#a9b0b4'), ST = rgb('#d8cdb6'), CN = rgb('#a9a69f'), SEAT = [rgb('#5b93cf'), rgb('#6aa0d8'), rgb('#4f86c4')], NAVY = rgb('#27408a'), GL = rgb('#33404a'), EB = 11.5, D = 31.5;
    const P = (x, dd, y) => [f.x + f.ux * x - f.nx * dd, y, f.z + f.uz * x - f.nz * dd];
    o.pave(f, L / 2, L / 2, -5, 7);
    // מעטפת הפח: פסים לאורך כל הבניין, בגוונים מתחלפים כמו תפרי פח
    o.step(() => {
      const st = few ? 3.2 : 1.6, n = Math.round((L - 3) / st);
      for (let i = 0; i < n; i++) {
        const x0 = 1.5 + ((L - 3) * i) / n, x1 = 1.5 + ((L - 3) * (i + 1)) / n, c = i & 1 ? ALU : ALU2;
        for (let k = 0; k < SHELL.length - 1; k++) { const [d0, y0] = SHELL[k], [d1, y1] = SHELL[k + 1]; qd(d, f, [[x0, y0, Zf(d0)], [x1, y0, Zf(d0)], [x1, y1, Zf(d1)], [x0, y1, Zf(d1)]], c); }
      }
      for (let k = 0; k < SHELL.length - 1; k++) { const [d0, y0] = SHELL[k], [d1, y1] = SHELL[k + 1]; qd(d, f, [[L - 1.5, y0 - 0.02, Zf(d0)], [1.5, y0 - 0.02, Zf(d0)], [1.5, y1 - 0.02, Zf(d1)], [L - 1.5, y1 - 0.02, Zf(d1)]], mul(rgb('#a3abb0'), 1.7)); }
      bx(d, f, L / 2, 22.2, Zf(32.6), L - 3, 0.5, 0.35, TR, 63);
      bx(d, f, L / 2, 6.35, Zf(-2.6), L - 3, 0.3, 0.3, TR, 63);
    });
    // סבכות: חגורה פנימית במרחק 1.7 מ׳ מהמעטפת, זיגזג ביניהן, ורגליים אלכסוניות אל היציע
    const IN = SHELL.map(([x, y], i) => { const A = SHELL[Math.max(0, i - 1)], B = SHELL[Math.min(SHELL.length - 1, i + 1)], l = Math.hypot(B[0] - A[0], B[1] - A[1]), k = i === 0 || i === SHELL.length - 1 ? 0.35 : 1.8; return [x + ((B[1] - A[1]) / l) * k, y - ((B[0] - A[0]) / l) * k]; });
    const nT = Math.round((L - 4) / (few ? 11 : 8.4));
    for (let t = 0; t <= nT; t += 6) o.step(() => {
      for (let j = t; j < Math.min(nT + 1, t + 6); j++) {
        const x = 2 + ((L - 4) * j) / nT;
        for (let k = 0; k < SHELL.length - 1; k++) {
          rod(d, P(x, IN[k][0], IN[k][1]), P(x, IN[k + 1][0], IN[k + 1][1]), 0.13, TR, 5);
          rod(d, P(x, SHELL[k][0], SHELL[k][1] - 0.12), P(x, IN[k + 1][0], IN[k + 1][1]), 0.08, TR, 4);
          rod(d, P(x, SHELL[k + 1][0], SHELL[k + 1][1] - 0.12), P(x, IN[k + 1][0], IN[k + 1][1]), 0.07, TR, 4);
          rod(d, P(x, SHELL[k][0], SHELL[k][1] - 0.12), P(x, SHELL[k + 1][0], SHELL[k + 1][1] - 0.12), 0.1, TR, 4);
        }
        for (const s of [-1.5, 1.5]) if (x + s > 1 && x + s < L - 1) rod(d, P(x, 10.5, 11), P(x + s, 21, 21.1), 0.17, TR, 5);
        // עמוד עגול ושתי זרועות אל שפת המעטפת
        if (x > EB && x < L - EB) {
          solid(w, new T.CylinderGeometry(0.55, 0.55, 9.4, 12), f, x, 4.7, Zf(1), CN, CONC, { cyl: 0.55 });
          for (const s of [-1.6, 1.6]) rod(d, P(x, 1, 7.4), P(x + s, -2.5, 6.4), 0.1, TR, 4);
        }
      }
    });
    // החזית לרחוב: דלתות זכוכית, מעקה כהה, וקומת זכוכית מוארת
    o.step(() => {
      const g = FR(f.x - f.nx * 5, f.z - f.nz * 5, f.nx, f.nz), x0 = EB, x1 = L - EB, m = L / 2, W = x1 - x0;
      cells(w, g, x0, x1, 0, 0, 3.6, { k: PANEL, c: rgb('#8d7f6a'), cw: 4.4, r: rowsOf(R.LOBBY), fh: 3.6, lit: 0.95, seed: 21 });
      bx(d, g, m, 3.85, 1.2, W, 0.5, 2.6, rgb('#c9a878'), 63);
      bx(d, g, m, 4.75, 2.4, W, 1.3, 0.12, rgb('#3f464c'), 63);
      cells(w, g, x0, x1, 0.1, 4.1, 7.6, { k: PANEL, c: rgb('#5d6c78'), cw: 2.9, r: rowsOf(R.CURTAIN), fh: 3.5, lit: 0.85, seed: 33 });
      cells(w, g, x0, x1, 0.05, 7.6, 11, { k: METAL, c: GR, cw: 4, seed: 8 });
      qd(d, f, [[x0, 9.3, Zf(5)], [x0, 9.3, Zf(-1.6)], [x1, 9.3, Zf(-1.6)], [x1, 9.3, Zf(5)]], rgb('#b98f5c'), true);
      for (let x = x0 + 8; x < x1; x += 17) { o.glow.push([...P(x, -1, 0.1).slice(0, 1), 0.12, P(x, -1, 0)[2], 1.1, tint.warm]); o.bulbs.push([...P(x, 1.5, 9), 0.9, ...[]]); }
      flat(w, [P(0, -7, 0), P(L, -7, 0), P(L, 5, 0), P(0, 5, 0)].map((v) => [v[0], v[2]]), 0.06, mul(rgb('#c6bba6'), 0.62), CONC);
    });
    // גושי הקצה: אבן בהירה למטה, פח אפור עם פסים בהירים למעלה, והשם
    o.step(() => {
      for (const s of [0, 1]) {
        const cx = s ? L - EB / 2 : EB / 2, dep = 19;
        solid(w, new T.BoxGeometry(EB, 6.2, dep), f, cx, 3.1, -dep / 2, ST, ASHLAR, { seed: 5 });
        solid(w, new T.BoxGeometry(EB - 0.3, 10.8, dep - 0.3), f, cx, 11.6, -dep / 2, GR, METAL, { seed: 9 });
        for (const y of [9.2, 13]) bx(d, f, cx, y, -dep / 2, EB - 0.14, 0.75, dep - 0.14, LT, 47);
        bx(d, f, cx, 1.6, 0.05, 3.4, 3, 0.12, GL, 15); bx(d, f, cx, 3.3, 0.4, 4, 0.18, 1.1, rgb('#4b5358'), 63);
        const e = FR(f.x + f.ux * (s ? L : 0), f.z + f.uz * (s ? L : 0), s ? f.ux : -f.ux, s ? f.uz : -f.uz), mid = s ? dep / 2 : -dep / 2;
        o.sign('אצטדיון המושבה', 11, 2.3, e, mid, 15, 0.1, { bg: '#7d858b', fg: '#1f57c8', border: '#7d858b', lit: true });
      }
    });
    // המושבים: שורות שעולות מהמגרש, מדרגות כל 12 מ׳, ושורה לבנה באמצע כמו במקור
    const ROWS = few ? 13 : 22, DEPTH = 17, d0 = 30.6, rd = DEPTH / ROWS, ry = 8.6 / ROWS, blk = few ? 4 : 2;
    for (let r0 = 0; r0 < ROWS; r0 += 4) o.step(() => {
      for (let r = r0; r < Math.min(ROWS, r0 + 4); r++) {
        const y = 1.25 + r * ry, z = Zf(d0 - r * rd), rn = G.rng(70 + r);
        qd(d, f, [[L - 1, y, z], [1, y, z], [1, y, z + rd], [L - 1, y, z + rd]].map((v) => v), rgb('#98958e'), true);
        qd(d, f, [[L - 1, y, z + rd], [1, y, z + rd], [1, y + ry, z + rd], [L - 1, y + ry, z + rd]], rgb('#8b8881'), true);
        for (let x = 2.4; x < L - 3; x += 12) {
          const x1 = Math.min(L - 2, x + 10.6), n = Math.max(1, Math.round((x1 - x) / blk));
          for (let k = 0; k < n; k++) {
            const a0 = x + ((x1 - x) * k) / n + 0.06, a1 = x + ((x1 - x) * (k + 1)) / n - 0.06, mid = Math.abs((a0 + a1) / 2 - L / 2) < 8, c = mid && r > ROWS * 0.7 ? rgb('#e9ecef') : SEAT[(rn() * 3) | 0], zb = z + rd * 0.78;
            qd(d, f, [[a1, y + 0.4, zb - 0.02], [a0, y + 0.4, zb - 0.02], [a0, y + 0.86, zb + 0.08], [a1, y + 0.86, zb + 0.08]], c, true);
            qd(d, f, [[a1, y + 0.4, zb - 0.42], [a0, y + 0.4, zb - 0.42], [a0, y + 0.4, zb], [a1, y + 0.4, zb]], c, true);
          }
          // המעבר: מדרגה צהובה
          qd(d, f, [[x1 + 1.2, y + 0.02, z], [x1 + 0.2, y + 0.02, z], [x1 + 0.2, y + 0.02, z + 0.16], [x1 + 1.2, y + 0.02, z + 0.16]], rgb('#e6c437'), true);
        }
      }
    });
    o.step(() => {
      // קיר קדמי למגרש, פתח השחקנים, תא הכבוד והקיר מאחורי היציע
      bx(d, f, L / 2, 0.65, Zf(31.2), L - 1, 1.3, 0.3, CN, 63);
      bx(d, f, L / 2, 0.9, Zf(31.4), 6, 1.7, 0.2, rgb('#2c3035'), 63);
      const back = Zf(d0 - DEPTH) + 0.2;
      bx(d, f, L / 2, 10.9, back, L - 2 * EB, 2.2, 0.4, rgb('#8f969b'), 63);
      bx(d, f, L / 2, 13.6, back + 1.2, 46, 3, 3, NAVY, 63);
      bx(d, f, L / 2, 13.5, back - 0.36, 42, 1.3, 0.1, rgb('#20262c'), 63);
      bx(d, f, L / 2, 15.3, back + 4.5, L - 2 * EB, 8.4, 0.3, rgb('#8b9499'), 63);
      for (let x = 6; x < L - 4; x += few ? 13 : 6.5) { const q2 = P(x, 31, 21.5); o.bulbs.push([q2[0], q2[1], q2[2], 1.5]); }
      for (let x = 14; x < L - 8; x += 21) for (const e of [44, 62]) { const q2 = P(x, e, 0.14); o.glow.push([q2[0], q2[1], q2[2], 3.1, [0.3, 0.42, 0.34]]); }
    });
    return f;
  }
  site('pt', 'stadium', -2247, -2108, 108, (o) => {
    const a = at.stW, b = at.stE;
    if (!a || !b || a.p.length !== 8 || b.p.length !== 8) return;
    stand(o, a, 0); stand(o, b, 2);
    // חומות הבטון מאחורי השערים, עם חריצים, ופתח באמצע שנכנסים בו למגרש
    const V = (q, i) => [q.p[i * 2], q.p[i * 2 + 1]];
    for (const [A, B] of [[V(a, 3), V(b, 0)], [V(b, 1), V(a, 2)]]) {
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L, f = FR(A[0], A[1], -uz, ux), G0 = L / 2 - 5, G1 = L / 2 + 5, C1 = rgb('#b9b6ae');
      for (const [x0, x1] of [[0, G0], [G1, L]]) {
        o.box(f, (x0 + x1) / 2, (x1 - x0) / 2, -0.25, 0.25);
        o.step(() => {
          solid(o.w, new T.BoxGeometry(x1 - x0, 5.4, 0.5), f, (x0 + x1) / 2, 2.7, 0, C1, CONC, { seed: 4 });
          for (let x = x0 + 2; x < x1 - 1; x += 2.6) bx(o.d, f, x, 3.9, 0, 0.35, 0.9, 0.54, rgb('#3c4044'), 33);
        });
      }
      o.step(() => {
        for (const x of [G0, G1]) bx(o.d, f, x, 3, 0, 0.7, 6, 0.9, rgb('#8d8a83'), 47);
        for (const s of [1, -1]) o.sign('אצטדיון המושבה', 9.4, 1.1, s > 0 ? f : FR(f.x, f.z, -f.nx, -f.nz), s > 0 ? L / 2 : -L / 2, 5.4, 0.2, { bg: '#27408a', fg: '#ffffff', border: '#27408a', lit: true });
      });
    }
  });

  // ================= שוק פתח תקווה: אולם שנכנסים אליו =================
  // קו המתאר מהמפה. הפנים לפי צילומים (ויקישיתוף, PikiWiki): תקרת פח קשתית על קשתות פלדה מחוררות, פתחי אור לבנים ביניהן,
  // מעבר צבוע ירוק, צינורות אוויר לאורך האולם, ודוכני פירות וירקות משני הצדדים. החזיתות מבחוץ — גרסה סבירה
  const MKT = { A: [-653.9, -648.2], B: [-661.2, -510.5], R: 7.6, H: 5.3 };
  MKT.L = Math.hypot(MKT.B[0] - MKT.A[0], MKT.B[1] - MKT.A[1]);
  MKT.f = FR(MKT.A[0], MKT.A[1], (MKT.B[0] - MKT.A[0]) / MKT.L, (MKT.B[1] - MKT.A[1]) / MKT.L);
  const clip = (P, a, k) => { const out = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = (p[0] - a) * k, v = (q[0] - a) * k; if (u >= 0) out.push(p); if ((u > 0 && v < 0) || (u < 0 && v > 0)) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return out; };
  const GATES = { market: [{ x: MKT.A[0], z: MKT.A[1], w: 8 }, { x: MKT.B[0], z: MKT.B[1], w: 9 }] };
  site('pt', 'market', -657, -580, 78, (o) => {
    const b = at.market;
    if (!b) return;
    const { f, L, R: W0, H } = MKT, w = o.w, d = o.d, few = 'ontouchstart' in window || navigator.maxTouchPoints > 0, loc = ([x, z]) => [(x - f.x) * f.ux + (z - f.z) * f.uz, (x - f.x) * f.nx + (z - f.z) * f.nz], wld = ([x, z]) => [f.x + f.ux * x + f.nx * z, f.z + f.uz * x + f.nz * z];
    const PL = ptsOf(b), LP = PL.map(loc), Z0 = 7, Z1 = L - 4.5, RISE = 3.2, CR = rgb('#d9cdb4'), WHT = rgb('#e8eaea'), MET = rgb('#aeb5b9'), SKY = mul(rgb('#ffffff'), 2.6), DK = rgb('#30363b');
    const arc = (k, n, r) => { const s = -1 + (2 * k) / n; return [s * W0, H - 0.1 + (RISE + (r || 0)) * Math.sqrt(Math.max(0, 1 - s * s * 0.86)) - RISE * 0.374 + 0.1]; };
    // בפנים אין שמש: הצבעים מוארים יותר, כדי שהאולם יהיה בהיר כמו בצילומים
    const lit = (k, fn) => o.step(() => { const a = d.c.n, e = w.c.n; fn(); for (let i = a; i < d.c.n; i++) d.c.a[i] *= k; for (let i = e; i < w.c.n; i++) w.c.a[i] *= k; });
    // קו החזית בכל קצה (החזיתות אלכסוניות): z מקומי לפי x
    const edgeZ = (g) => { const [gx, gz] = loc([g.x, g.z]); let best = null; for (let i = 0; i < LP.length; i++) { const a = LP[i], q = LP[(i + 1) % LP.length], t = (gx - a[0]) / (q[0] - a[0] || 1e-9), zz = a[1] + (q[1] - a[1]) * t; if (t >= 0 && t <= 1 && (!best || Math.abs(zz - gz) < best.e)) best = { e: Math.abs(zz - gz), a, k: (q[1] - a[1]) / (q[0] - a[0]) }; } return (x) => best.a[1] + (x - best.a[0]) * best.k; };
    const zA = edgeZ(GATES.market[0]), zB = edgeZ(GATES.market[1]), strip = (h, y, c) => flat(w, [[-h, Math.max(zA(-h), 0.4 - h)], [h, zA(h)], [h, zB(h)], [-h, zB(-h)]].map(wld), y, c, CONC);
    // דלפקים משני צדי המעבר: חוסמים; בין דוכן לדוכן אין מעבר
    const CX = 3.7, S0 = 10, S1 = L - 9, PIT = 5.6, NS = Math.floor((S1 - S0) / PIT);
    for (const s of [-1, 1]) o.box(f, s * (CX + 2), 2, S0, S0 + NS * PIT);
    // צירים של קירות האולם מעבר לדוכנים
    for (const s of [-1, 1]) { const a = wld([s * W0, 1]), q = wld([s * W0, L - 2]); if (o.dry) o.C.addSeg(a[0], a[1], q[0], q[1]); }
    // הקירות מבחוץ: טיח, פס עליון, תריסי גלילה; ושער פתוח בשני הקצוות
    edgesOf(PL).forEach((e, i) => o.step(() => {
      const g = e.f, G0 = GATES.market.find((q) => Math.abs((q.x - g.x) * g.nx + (q.z - g.z) * g.nz) < 1.2 && (q.x - g.x) * g.ux + (q.z - g.z) * g.uz > 0 && (q.x - g.x) * g.ux + (q.z - g.z) * g.uz < e.L), c = i & 1 ? CR : rgb('#cfc4ad');
      const part = (x0, x1) => {
        if (x1 - x0 < 0.2) return;
        cells(w, g, x0, x1, 0, 0, H + 0.9, { k: PLASTER, c, cw: 4, seed: 40 + i });
        cells(w, FR(g.x, g.z, -g.nx, -g.nz), -x1, -x0, 0.12, 0, H + 0.9, { k: PLASTER, c: mul(c, 0.8), cw: 4, seed: 40 + i });
        for (let x = x0 + 2.6; x < x1 - 1.6; x += 4.4) { bx(d, g, x, 1.5, 0.04, 3, 3, 0.1, i % 3 ? rgb('#8f979c') : rgb('#5c7f9a'), 15); for (let y = 0.4; y < 3; y += 0.4) bx(d, g, x, y, 0.1, 3, 0.04, 0.03, rgb('#6f777c'), 9); }
      };
      bx(d, g, e.L / 2, H + 0.95, 0, e.L + 0.2, 0.22, 0.4, rgb('#8c9296'), 63);
      if (!G0) { part(0, e.L); return; }
      const x = (G0.x - g.x) * g.ux + (G0.z - g.z) * g.uz, h = G0.w / 2;
      part(0, x - h); part(x + h, e.L);
      // מעל השער: לוח אדום וגגון
      solid(w, new T.BoxGeometry(G0.w, H + 0.9 - 3.9, 0.3), g, x, (H + 0.9 + 3.9) / 2, 0, rgb('#b5451b'), METAL, { seed: 2 });
      for (const s of [-1, 1]) bx(d, g, x + s * h, 2.4, 0, 0.5, 4.8, 0.6, rgb('#7a3517'), 47);
      o.sign('שוק פתח תקווה', G0.w - 1, 1.25, g, x, 4.9, 0.2, { bg: '#b5451b', fg: '#ffffff', border: '#ffd23f', lit: true });
      o.sign('יוצאים? שבת שלום ולהתראות', G0.w - 2, 0.8, FR(g.x, g.z, -g.nx, -g.nz), -x, 4.8, 0.2, { bg: '#2e7d4f', fg: '#ffffff', border: '#2e7d4f', lit: true });
    }));
    // גג שטוח משני צדי האולם, ורצפה
    o.step(() => {
      for (const s of [-1, 1]) { const q = clip(LP, s * W0, s); if (q.length > 2) { flat(w, q.map(wld), H + 0.6, mul(rgb('#c6c4bd'), 0.62), CONC); } }
      // התקרה הנמוכה בכניסות
      qd(d, f, [[-W0, H + 0.6, zA(-W0) + 6], [-W0, H + 0.6, Z0], [W0, H + 0.6, Z0], [W0, H + 0.6, zA(W0)]], mul(MET, 1.4), true);
      qd(d, f, [[-W0, H + 0.6, Z1], [-W0, H + 0.6, zB(-W0)], [W0, H + 0.6, zB(W0)], [W0, H + 0.6, Z1]], mul(MET, 1.4), true);
    });
    lit(1.75, () => { strip(W0 - 0.1, 0.1, mul(rgb('#a7a49c'), 0.8)); strip(2.35, 0.13, mul(rgb('#4fae74'), 0.85)); });
    // קמרון: מפתחי פח ומפתחי אור לסירוגין, וקשתות מחוררות
    const NB = Math.round((Z1 - Z0) / 5.6), AN = 12, bay = (Z1 - Z0) / NB;
    for (let i0 = 0; i0 <= NB; i0 += 5) lit(1.8, () => {
      for (let i = i0; i < Math.min(NB + 1, i0 + 5); i++) {
        const z = Z0 + i * bay;
        if (i < NB) for (let k = 0; k < AN; k++) {
          const [xa, ya] = arc(k, AN), [xb, yb] = arc(k + 1, AN), light = i % 3 === 1 && k > 1 && k < AN - 2;
          if (light || few) qd(d, f, [[xa, ya, z + bay], [xb, yb, z + bay], [xb, yb, z], [xa, ya, z]], light ? SKY : MET, true);
          else for (let m = 0; m < 4; m++) qd(d, f, [[xa, ya, z + (bay * (m + 1)) / 4], [xb, yb, z + (bay * (m + 1)) / 4], [xb, yb, z + (bay * m) / 4], [xa, ya, z + (bay * m) / 4]], m & 1 ? MET : mul(MET, 0.86), true);
        }
        // קשת פלדה: פס עמוק עם חורים עגולים
        for (let k = 0; k < AN; k++) {
          const [xa, ya] = arc(k, AN), [xb, yb] = arc(k + 1, AN);
          qd(d, f, [[xa, ya - 0.62, z], [xb, yb - 0.62, z], [xb, yb, z], [xa, ya, z]], rgb('#c3c9cb'), true);
          qd(d, f, [[xa, ya - 0.62, z - 0.16], [xb, yb - 0.62, z - 0.16], [xb, yb - 0.62, z + 0.16], [xa, ya - 0.62, z + 0.16]], rgb('#dfe3e4'), true);
          if (few && k & 1) continue;
          const cx = (xa + xb) / 2, cy = (ya + yb) / 2 - 0.31;
          for (const s of [-1, 1]) for (let h = 0; h < 2; h++) { const q = [0, 1, 2, 3].map((j) => { const t = ((h * 3 + j) / 6) * TAU; return [cx + Math.cos(t) * 0.19 * s, cy + Math.sin(t) * 0.19, z + s * 0.02]; }); qd(d, f, q, i % 3 === 1 ? SKY : rgb('#5b6266'), false); }
        }
        for (const s of [-1, 1]) bx(d, f, s * (W0 - 0.1), H / 2 + 0.2, z, 0.35, H + 0.4, 0.35, rgb('#b9bfc2'), 15);
      }
      // מילוי מעל הקיר בשני קצות הקמרון
      if (!i0) for (const z of [Z0, Z1]) for (let k = 0; k < AN; k++) { const [xa, ya] = arc(k, AN), [xb, yb] = arc(k + 1, AN); if (Math.max(ya, yb) > H + 0.6) qd(d, f, [[xa, H + 0.55, z], [xb, H + 0.55, z], [xb, Math.max(yb, H + 0.55), z], [xa, Math.max(ya, H + 0.55), z]], mul(rgb('#dfe8ea'), 1.1), true); }
    });
    // קירות האולם מאחורי הדוכנים, קורות, צינורות אוויר ותאורה
    lit(1.7, () => {
      for (const s of [-1, 1]) {
        const g = FR(f.x + f.ux * s * W0, f.z + f.uz * s * W0, -s * f.ux, -s * f.uz), sg = s > 0 ? 1 : -1, xx = (z) => (g.ux * f.nx + g.uz * f.nz) * z, a = xx(2), q = xx(L - 3);
        cells(w, g, Math.min(a, q), Math.max(a, q), 0, 0, H + 0.6, { k: PLASTER, c: rgb('#c9c3b4'), cw: 4, seed: 71 });
        bx(d, f, s * 6.1, H - 0.1, L / 2, 0.3, 0.5, L - 9, rgb('#c3c9cb'), 63);
        solid(w, new T.CylinderGeometry(0.42, 0.42, L - 22, few ? 8 : 12, 1, true).rotateX(Math.PI / 2), f, s * 5.1, H - 0.35, L / 2, rgb('#7d858a'), METAL, { seed: 6 });
        // תאורת ניאון מעל הדלפקים
        bx(d, f, s * 4.4, 3.55, L / 2, 0.16, 0.08, L - 22, mul(rgb('#ffffff'), 1.5), 63);
        bx(d, f, s * 5.6, 3.7, L / 2, 3.2, 0.1, L - 20, rgb('#6f787d'), 63);
      }
      rod(d, [...wld([2.2, 9])].reduce((a, v, i) => (i ? [a[0], H + 0.9, v] : [v]), []), [...wld([2.2, L - 9])].reduce((a, v, i) => (i ? [a[0], H + 0.9, v] : [v]), []), 0.07, rgb('#b7322c'), 6);
      for (let z = 12; z < L - 8; z += 11) { const q = wld([0, z]); o.bulbs.push([q[0], H + 1.2, q[1], 1.1]); o.glow.push([q[0], 0.12, q[1], 0.9, tint.white]); }
    });
    // הדוכנים
    const FR1 = [['#d63a2f', '#f0b429', '#7cb342'], ['#f08a24', '#f6d13c', '#e2562a'], ['#5d9b3a', '#cfe08a', '#3f7d33'], ['#7a2f6b', '#b3273c', '#5c1f3f'], ['#e9d9a8', '#c98f4e', '#8a5a34'], ['#e8473f', '#59a14f', '#f4f0e0']].map((q) => q.map(rgb));
    const NAMES1 = ['פירות העונה', 'ירקות טריים', 'תבלינים', 'מלך האבטיח', 'זיתים וחמוצים', 'פיצוחי השוק', 'דגים', 'הכול לשבת'];
    const fruit = few ? new T.OctahedronGeometry(0.12, 0) : new T.IcosahedronGeometry(0.105, 0), CRT = ['#d9622b', '#2c5fb0', '#3b8f52', '#2b2f33'].map(rgb);
    for (let i0 = 0; i0 < NS; i0 += 3) lit(1.75, () => {
      for (let i = i0; i < Math.min(NS, i0 + 3); i++) for (const s of [-1, 1]) {
        const z = S0 + (i + 0.5) * PIT, rn = G.rng(300 + i * 2 + (s > 0 ? 1 : 0)), pal = FR1[(rn() * 6) | 0], base = rgb(['#8f9a8c', '#c9a46a', '#7c8f9a', '#b8b1a2'][(rn() * 4) | 0]), LZ = PIT - 0.5;
        bx(d, f, s * (CX + 0.75), 0.42, z, 1.4, 0.84, LZ, base, 47);
        // משטח משופע אל הקונה, עם מחיצות ותוצרת בערימות
        qd(d, f, [[s * CX, 0.86, z - LZ / 2], [s * CX, 0.86, z + LZ / 2], [s * (CX + 1.5), 1.32, z + LZ / 2], [s * (CX + 1.5), 1.32, z - LZ / 2]], rgb('#3f6b45'), true);
        const nb = 4;
        for (let k = 0; k < nb; k++) {
          const zz = z - LZ / 2 + ((k + 0.5) * LZ) / nb, c = pal[(rn() * 3) | 0], cw = LZ / nb;
          bx(d, f, s * (CX + 0.75), 1.12, zz + cw / 2, 1.5, 0.1, 0.05, rgb('#e6e2d6'), 47);
          for (const [u, h, ww] of [[0.38, 1.02, 0.6], [1.05, 1.24, 0.66]]) bx(d, f, s * (CX + u), h, zz, ww, 0.18, cw * 0.84, mul(c, 0.8), 15);
          for (let a = 0; a < 3; a++) for (let e = 0; e < (few ? 3 : 5); e++) plain(d, fruit, f, s * (CX + 0.2 + a * 0.5), 1.02 + a * 0.15 + rn() * 0.05, zz - cw * 0.34 + (e * cw * 0.68) / (few ? 2 : 4), mul(c, 0.85 + rn() * 0.35));
          if (rn() < 0.55) bx(d, f, s * (CX + 0.1), 1.3, zz, 0.03, 0.24, 0.32, WHT, 63);
        }
        // ארגזים, שקיות תלויות ומדף אחורי
        if (rn() < 0.6) for (let k = 0; k < 4; k++) bx(d, f, s * (CX - 0.05 + 0.3), 0.16 + k * 0.3, z + LZ / 2 + 0.25, 0.62, 0.27, 0.44, CRT[(rn() * 4) | 0], 47);
        if (rn() < 0.7) bx(d, f, s * (CX + 0.9), 2.5, z - 1.4, 0.26, 0.5, 0.2, rgb('#e8412c'), 63);
        for (const y of [1.1, 1.8, 2.5]) { bx(d, f, s * (W0 - 0.35), y, z, 0.6, 0.05, LZ, rgb('#a58d68'), 63); for (let k = 0; k < (few ? 4 : 8); k++) bx(d, f, s * (W0 - 0.35), y + 0.2, z - LZ / 2 + 0.4 + (k * (LZ - 0.6)) / (few ? 4 : 8), 0.35, 0.34, few ? 0.8 : 0.42, pal[(rn() * 3) | 0], 15); }
        const g = FR(f.x + f.ux * s * (CX + 0.1), f.z + f.uz * s * (CX + 0.1), -s * f.ux, -s * f.uz), zl = (g.ux * f.nx + g.uz * f.nz) * z, col = rn() < 0.5 ? ['#f2c230', '#8f1f1a'] : ['#b3231d', '#ffe27a'];
        bx(d, g, zl, 3.95, -0.05, LZ, 0.72, 0.08, rgb(col[0]), 63);
        if ((i + (s > 0 ? 1 : 0)) % 3 === 0) o.sign(NAMES1[((i * 2 + (s > 0 ? 1 : 0)) * 5) % 8], LZ - 0.4, 0.62, g, zl, 3.95, 0.02, { bg: col[0], fg: col[1], border: col[0], lit: true });
      }
    });
  });

  // ================= אגמים, גבעות ומגדלי שמירה (הוד השרון וראש העין) =================
  // קווי המתאר של האגמים, הגשרים והסיפונים נלקחו מ־OpenStreetMap; המראה לפי צילומים (ויקישיתוף)
  const FEW = 'ontouchstart' in window || navigator.maxTouchPoints > 0, F0 = FR(0, 0, 0, 1), TIMBER = 2;
  const PLANK = [rgb('#8a6442'), rgb('#7d5a3b'), rgb('#94704c')], REED = ['#8f9a4a', '#6f8a3c', '#b3a566', '#57773a'].map(rgb), ROCK = ['#c9bda2', '#b5a88c', '#d6ccb6'].map(rgb), GAL = rgb('#8d9499');
  const inP = (x, z, P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) r = !r; } return r; };
  const distP = (x, z, P) => { let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], dx = P[i][0] - a[0], dz = P[i][1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z)); } return m; };
  const chaikin = (P) => P.flatMap((a, i) => { const b = P[(i + 1) % P.length]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; });
  const LY = 0.24; // גובה הסיפונים מעל הקרקע
  // קטע סיפון ישר ברוחב w; מחזיר מצולע
  const lane = (a, b, w, ext) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, e = ext || 0, A = [a[0] - ux * e, a[1] - uz * e], B = [b[0] + ux * e, b[1] + uz * e], h = w / 2; return [[A[0] - uz * h, A[1] + ux * h], [B[0] - uz * h, B[1] + ux * h], [B[0] + uz * h, B[1] - ux * h], [A[0] + uz * h, A[1] - ux * h]]; };
  const strip = (pts, w) => pts.slice(1).map((b, i) => lane(pts[i], b, w, 0.25));
  // קרשי רצפה לרוחב המלבן (פאה 0-1 היא האורך)
  function planks(o, q) {
    const L = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), n = Math.max(2, Math.round(L / (FEW ? 1.2 : 0.5))), mx = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    for (let i = 0; i < n; i++) { const a = mx(q[0], q[1], i / n), b = mx(q[0], q[1], (i + 0.96) / n), c = mx(q[3], q[2], (i + 0.96) / n), d = mx(q[3], q[2], i / n); qd(o.d, F0, [[a[0], LY, a[1]], [b[0], LY, b[1]], [c[0], LY, c[1]], [d[0], LY, d[1]]], PLANK[(i * 7) % 3], true); }
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; qd(o.d, F0, [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], LY - 0.01, b[1]], [a[0], LY - 0.01, a[1]]], mul(PLANK[1], 0.6), true); }
  }
  // אגם: מים, גדה, קני סוף, קירות התנגשות רק היכן שאין סיפון, ומעקות
  function lake(o, out, lanes, opt) {
    const P = chaikin(out), W = o.C.W, rn = G.rng(opt.seed), runs = [];
    const add = (a, b, keep, rail) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.5)), p = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; let s = -1; for (let i = 0; i <= n; i++) { const k = i < n && keep(...p((i + 0.5) / n)); if (k && s < 0) s = i; if (!k && s >= 0) { runs.push([p(s / n), p(i / n), rail]); s = -1; } } };
    P.forEach((a, i) => add(a, P[(i + 1) % P.length], (x, z) => !lanes.some((q) => inP(x, z, q)), false));
    lanes.forEach((q, i) => q.forEach((a, k) => add(a, q[(k + 1) % q.length], (x, z) => inP(x, z, P) && !lanes.some((r, j) => j !== i && inP(x, z, r)), true)));
    const X = P.map((p) => p[0]), Z = P.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z);
    o.floors.push([(x, z) => (lanes.some((q) => inP(x, z, q)) ? LY : 0)]);
    if (o.dry) {
      const v = P.map((p) => V2(...p));
      for (const t of T.ShapeUtils.triangulateShape(v, [])) { const q = [...t, t[2]].flatMap((i) => P[i]); o.C.hard(q); }
      for (const q of lanes) if (q.length === 4) o.C.hard(q.flat());
      for (const [a, b] of runs) o.C.addSeg(a[0], a[1], b[0], b[1]);
      for (let x = x0; x < x1; x += 4) for (let z = z0; z < z1; z += 4) if (inP(x, z, P)) { o.C.clearZone(x, z, 4.4); if (distP(x, z, P) > 2.4 && !lanes.some((q) => inP(x, z, q) || distP(x, z, q) < 2.6)) o.circle(x, z, 2); }
      (W.lakes || (W.lakes = [])).push(P);
      return;
    }
    o.water.push(P);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, edge = runs.filter((r) => !r[2]);
    void cx; void cz;
    o.step(() => {
      for (const [a, b] of edge) {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
        if (inP((a[0] + b[0]) / 2 + nx * 0.3, (a[1] + b[1]) / 2 + nz * 0.3, P)) { nx = -nx; nz = -nz; }
        const off = (p, d, y) => [p[0] + nx * d, y, p[1] + nz * d], c = mul(opt.bank, 0.72 + rn() * 0.1);
        const ex = (p, d, y, e) => { const v = off(p, d, y); return [v[0] + ((b[0] - a[0]) / L) * e, y, v[2] + ((b[1] - a[1]) / L) * e]; };
        qd(o.d, F0, [ex(a, 1.9, 0.03, -0.4), ex(b, 1.9, 0.03, 0.4), ex(b, 0.4, 0.3, 0.1), ex(a, 0.4, 0.3, -0.1)], c, true);
        qd(o.d, F0, [off(a, 0.4, 0.3), off(b, 0.4, 0.3), off(b, -0.7, 0.02), off(a, -0.7, 0.02)], mul(c, 0.72), true);
        for (let s = rn() * 1.2; s < L; s += FEW ? 1.3 : 0.55) {
          const t = s / L, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, w = 0.5 + 0.5 * Math.sin(x * 0.07 + z * 0.045 + opt.seed), q = rn();
          if (w > opt.open && q < 0.9) {
            const h0 = 1.1 + w * opt.tall, n = FEW ? 6 : 12;
            for (let k = 0; k < n; k++) { const e = rn() * TAU, r = rn() * 0.8, X = x + nx * (0.2 - rn()) + Math.sin(e) * r, Z = z + nz * (0.2 - rn()) + Math.cos(e) * r, h = h0 * (0.7 + rn() * 0.5), lx = (rn() - 0.5) * 0.9, lz = (rn() - 0.5) * 0.9, wx = Math.cos(e) * (FEW ? 0.05 : 0.028), wz = -Math.sin(e) * (FEW ? 0.05 : 0.028); qd(o.d, F0, [[X - wx, 0, Z - wz], [X + wx, 0, Z + wz], [X + lx + wx * 0.25, h, Z + lz + wz * 0.25], [X + lx - wx * 0.25, h, Z + lz - wz * 0.25]], mul(REED[(rn() * 4) | 0], 1.05 + rn() * 0.5), true); }
          } else if (q < opt.rocks) { const g = new T.DodecahedronGeometry(0.22 + rn() * opt.big, 0); g.scale(1.25, 0.8, 1); g.rotateY(rn() * 6); plain(o.d, g, F0, x + nx * (rn() * 1.6 - 0.4), 0.2, z + nz * (rn() * 1.6 - 0.4), mul(ROCK[(rn() * 3) | 0], 0.85 + rn() * 0.2)); }
        }
      }
    });
    o.step(() => { for (const q of lanes) if (q.length === 4) planks(o, q); });
    o.step(() => {
      for (const [a, b, r] of runs) if (r) {
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.9));
        for (let i = 0; i <= n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; rod(o.d, [x, 0, z], [x, LY + 1.05, z], 0.035, opt.post, 4); }
        rod(o.d, [a[0], LY + 1.08, a[1]], [b[0], LY + 1.08, b[1]], 0.055, opt.rail, 5);
        for (const y of FEW ? [0.55] : [0.3, 0.55, 0.8]) rod(o.d, [a[0], LY + y, a[1]], [b[0], LY + y, b[1]], 0.014, opt.post, 3);
      }
    });
    if (opt.ducks) o.ducks.push(...opt.ducks);
  }
  function islet(o, x, z, r, seed) {
    if (o.dry) { o.circle(x, z, r); return; }
    const rn = G.rng(seed), f = FR(x, z, 0, 1), g = new T.CylinderGeometry(r * 0.55, r, 0.75, 14, 2);
    plain(o.d, g, f, 0, 0.2, 0, rgb('#8a6a45'));
    for (let k = 0; k < (FEW ? 9 : 18); k++) { const a = (k / (FEW ? 9 : 18)) * TAU, q = new T.DodecahedronGeometry(0.3 + rn() * 0.3, 0); plain(o.d, q, f, Math.sin(a) * r, 0.12, Math.cos(a) * r, ROCK[k % 3]); }
    for (let k = 0; k < 7; k++) { const a = rn() * TAU, d = rn() * r * 0.6, q = new T.IcosahedronGeometry(0.6 + rn() * 0.7, 1); q.scale(1, 0.8, 1); plain(o.d, q, f, Math.sin(a) * d, 0.9 + rn() * 0.3, Math.cos(a) * d, REED[[1, 3, 3, 0][k % 4]]); }
    for (let k = 0; k < (FEW ? 26 : 60); k++) { const a = rn() * TAU, d = r * (0.4 + rn() * 0.5), X = Math.sin(a) * d, Z = Math.cos(a) * d, h = 1 + rn() * 1.1, l = rn() * 0.7; qd(o.d, f, [[X - 0.05, 0.3, Z], [X + 0.05, 0.3, Z], [X + Math.sin(a) * l, 0.3 + h, Z + Math.cos(a) * l], [X + Math.sin(a) * l - 0.02, 0.3 + h, Z + Math.cos(a) * l]], REED[(rn() * 4) | 0], true); }
  }
  // סככת עץ על עמודי פלדה נטויים, כמו בשבילי הפארק. a→b האורך, w הרוחב
  function pergola(o, a, b, w, y0) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, f = FR((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -uz, ux), H = 3 + y0, n = Math.max(2, Math.round(L / 4)), W3 = (x, y, z) => [f.x + f.ux * x + f.nx * z, y, f.z + f.uz * x + f.nz * z];
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const x = -L / 2 + 0.4 + ((L - 0.8) * i) / n, B = W3(x + 0.35 * s, 0, s * (w / 2 - 0.2)); if (o.dry) { o.circle(B[0], B[2], 0.16); continue; } rod(o.d, B, W3(x, H, s * (w / 2 - 0.05)), 0.085, GAL, 7); if (s > 0) bx(o.d, f, x, H, 0, 0.12, 0.2, w + 0.3, GAL, 63); }
    if (o.dry) return;
    for (const s of [-1, 1]) bx(o.d, f, 0, H + 0.02, s * (w / 2), L + 0.3, 0.24, 0.12, GAL, 63);
    const m = Math.round(w / (FEW ? 0.5 : 0.26)); for (let i = 0; i < m; i++) bx(o.d, f, 0, H + 0.17, -w / 2 + ((i + 0.5) * w) / m, L + 0.5, 0.07, (w / m) * 0.72, PLANK[(i * 5) % 3], 63);
    for (let x = -L / 2 + 2; x < L / 2; x += 4) { const p = W3(x, H - 0.16, 0); o.bulbs.push([p[0], p[1], p[2], 0.55]); o.glow.push([p[0], y0 + 0.08, p[2], 0.42, tint.warm]); }
  }
  // ביתן הסיפון: מסגרת לבנה פתוחה וקיר עץ בצד אחד
  function deckBox(o, x, z, nx, nz, w, d) {
    const f = FR(x, z, nx, nz), H = 3.1, W3 = (a, c) => [f.x + f.ux * a + f.nx * c, f.z + f.uz * a + f.nz * c];
    if (o.dry) { const a = W3(w / 2, -d / 2), b = W3(w / 2, d / 2); o.C.addSeg(...a, ...b); const c = W3(-w / 2, -d / 2); o.circle(...c, 0.2); o.circle(...W3(-w / 2, d / 2), 0.2); return; }
    bx(o.d, f, 0, LY + H, 0, w + 0.3, 0.28, d + 0.3, WHITE, 63); for (const s of [-1, 1]) bx(o.d, f, -w / 2, LY + H / 2, s * (d / 2 - 0.12), 0.26, H, 0.26, WHITE, 47);
    bx(o.d, f, w / 2, LY + H / 2, 0, 0.12, H, d, mul(PLANK[1], 0.8), 63); for (let i = 0; i < 14; i++) for (const s of [-1, 1]) bx(o.d, f, w / 2 + s * 0.08, LY + 0.18 + i * 0.21, 0, 0.05, 0.15, d, PLANK[i % 3], 63);
    bx(o.d, f, 0, LY + 0.45, -d / 2 + 0.5, w * 0.6, 0.12, 0.5, PLANK[2], 63); for (const s of [-1, 1]) bx(o.d, f, s * w * 0.25, LY + 0.2, -d / 2 + 0.5, 0.1, 0.4, 0.4, GAL, 47);
    const p = W3(0, 0); o.bulbs.push([p[0], LY + H - 0.25, p[1], 0.8]); o.glow.push([p[0], LY + 0.05, p[1], 0.55, tint.warm]);
  }

  // ---------- פארק הוד השרון ----------
  const HL = [[70.4, 2369], [88.8, 2365.3], [119.1, 2366.2], [127.9, 2372.6], [140.7, 2397.9], [139.8, 2420.8], [135.2, 2448.4], [139.4, 2481.5], [148.5, 2496.7], [186.7, 2533.4], [192.6, 2554.1], [194.9, 2571.1], [187.6, 2581.7], [178.4, 2586.3], [162.3, 2587.2], [147.6, 2581.7], [130.2, 2567.4], [101.7, 2544], [74.1, 2522], [61.3, 2505], [48.9, 2487.5], [38.3, 2468.2], [31.4, 2452.1], [32.8, 2432.4], [36, 2414], [43.4, 2402.5], [48.4, 2387.3], [57.1, 2376.3]];
  site('hod', 'park', 113, 2476, 125, (o) => {
    const bridge = [[60, 2509], [69, 2503], [84, 2497], [106, 2489], [117, 2485], [144, 2481]], D1 = lane([99, 2394], [111, 2411], 10.5), D2 = lane([123.5, 2533.5], [139.5, 2547.5], 10.5);
    lake(o, HL, [...strip(bridge, 3), lane([92, 2494.5], [108, 2488.5], 8), lane([136, 2381.5], [106, 2402], 2.6), D1, lane([113, 2560], [131, 2541], 2.6), D2], { seed: 311, bank: rgb('#a5825a'), open: 0.1, tall: 1.3, rocks: 0.35, big: 0.25, post: GAL, rail: PLANK[1], ducks: [[70, 2430, 9], [112, 2452, 8], [62, 2470, 7], [150, 2540, 9], [104, 2520, 7], [172, 2566, 8]] });
    islet(o, 96.7, 2450, 5.5, 41);
    deckBox(o, 104, 2401, -0.816, 0.577, 9, 6.4); deckBox(o, 132.5, 2541.5, 0.658, -0.752, 9, 6.4);
    pergola(o, [92.6, 2494.3], [107.4, 2488.7], 6.6, LY); pergola(o, [143.5, 2447], [143.5, 2470], 4.4, 0); pergola(o, [46.5, 2494], [55.5, 2508], 5, 0);
    // ״אוהבים את הוד השרון״ — שלט הלב ליד הגשר
    const f = FR(63.5, 2528.5, -0.7, 0.714);
    if (o.dry) { for (const s of [-2.6, 0, 2.6]) o.circle(f.x + f.ux * s, f.z + f.uz * s, 0.5); o.box(FR(165, 2484, -1, 0), 0, 2.4, -1.5, 1.5); return; }
    bx(o.d, f, 0, 0.25, 0, 6.6, 0.5, 0.7, rgb('#cfc6b2'), 63); bx(o.d, f, 0, 1.25, 0, 6.2, 1.5, 0.14, WHITE, 63);
    o.sign('♥ הוד השרון', 6, 1.36, f, 0, 1.25, 0.09, { bg: '#ffffff', fg: '#d1283c', border: '#ffffff' });
    // בית הקפה הקטן ליד החניה
    const k = FR(165, 2484, -1, 0), c = rgb('#e9e2d2');
    for (const [nx, nz, L, q] of [[-1, 0, 4.8, 1.5], [1, 0, 4.8, 1.5], [0, 1, 3, 2.4], [0, -1, 3, 2.4]]) cells(o.w, FR(165 + nx * q, 2484 + nz * q, nx, nz), -L / 2, L / 2, 0, 0, 2.9, { c, k: TIMBER, seed: 5 });
    bx(o.d, k, 0, 3, 0.4, 5.6, 0.2, 4.6, WHITE, 63); bx(o.d, k, 0, 1.75, 1.52, 3.6, 1.3, 0.06, DARK, 47); bx(o.d, k, 0, 1.06, 1.75, 4, 0.08, 0.6, PLANK[2], 63); o.sign('קפה באגם', 3.4, 0.6, k, 0, 2.62, 1.56, { bg: '#2f5a4a', fg: '#fff3d6', border: '#f2d9a0', lit: true });
    o.glow.push([163, 0.12, 2484, 0.7, tint.warm]);
  });
  // ---------- הר הזבל שהפך לגבעת תצפית: 30 מ׳, אפשר לטפס ברגל ----------
  const HILL = { x: -168, z: 2490, R: 86, H: 30 }, hillY = (x, z) => { const a = Math.atan2(x - HILL.x, z - HILL.z), d = Math.hypot(x - HILL.x, z - HILL.z) / (HILL.R * (0.965 + 0.025 * Math.sin(a * 3 + 1) + 0.01 * Math.sin(a * 7))); if (d >= 1) return 0; const t = Math.min(1, (1 - d) / 0.78); return HILL.H * t * t * (3 - 2 * t); };
  site('hod', 'hill', HILL.x, HILL.z, 90, (o) => {
    o.floors.push([hillY]);
    // שביל לולייני אל הפסגה: מתחיל בצד הפארק
    const at0 = 1.25, turns = 1.15, sp = (t) => { const a = at0 - t * turns * TAU, r = HILL.R * (1.02 - 0.85 * t); return [HILL.x + Math.sin(a) * r, HILL.z + Math.cos(a) * r]; }, rn = G.rng(907);
    if (o.dry) {
      for (let x = -90; x <= 90; x += 30) for (let z = -90; z <= 90; z += 30) if (Math.hypot(x, z) < 100) o.C.clearZone(HILL.x + x, HILL.z + z, 22);
      // סלעים סביב הבסיס: הולכי רגל עוברים ביניהם, כלי רכב לא
      const n = Math.floor((TAU * (HILL.R + 0.6)) / 2.35); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; o.circle(HILL.x + Math.sin(a) * (HILL.R + 0.6), HILL.z + Math.cos(a) * (HILL.R + 0.6), 0.6); }
      for (let k = 0; k < 9; k++) { const a = 2.5 + k * 0.36; o.circle(HILL.x + Math.sin(a) * 16, HILL.z + Math.cos(a) * 16, 0.75); }
      return;
    }
    const NA = FEW ? 60 : 110, NR = FEW ? 16 : 30, DRY = rgb('#9c8a55'), GRN = rgb('#5f7a36'), DIRT = rgb('#9b7a52');
    const V = (i, j) => { const a = (i / NA) * TAU, r = (j / NR) * (HILL.R + 1), x = HILL.x + Math.sin(a) * r, z = HILL.z + Math.cos(a) * r; return [x, hillY(x, z) + (j === NR ? -0.05 : 0.02), z]; };
    const nrm = (p) => { const e = 1.2, dx = hillY(p[0] + e, p[2]) - hillY(p[0] - e, p[2]), dz = hillY(p[0], p[2] + e) - hillY(p[0], p[2] - e), l = Math.hypot(dx, 2 * e, dz); return [-dx / l, (2 * e) / l, -dz / l]; };
    const tone = (p) => { const s = 0.5 + 0.25 * Math.sin(p[0] * 0.11 + Math.sin(p[2] * 0.07) * 2) + 0.25 * Math.sin(p[2] * 0.17 + p[0] * 0.05), g = Math.max(0.12, 1.25 - p[1] / 22) * s * 0.9, k = 0.88 + 0.2 * Math.sin(p[0] * 1.3) * Math.sin(p[2] * 1.1); return [0, 1, 2].map((q) => (DRY[q] + (GRN[q] - DRY[q]) * g) * k * (p[1] > 29 ? 0.85 : 1)); };
    // המשטח כולו עם נורמלים חלקים
    for (let part = 0; part < 4; part++) o.step(() => {
      const d = o.d, tri = [];
      for (let i = (NA * part) / 4; i < (NA * (part + 1)) / 4; i++) for (let j = 0; j < NR; j++) { const a = V(i, j), b = V(i, j + 1), c = V(i + 1, j + 1), e = V(i + 1, j); tri.push(a, b, c); tri.push(a, c, e); }
      need(d.p, tri.length * 3); need(d.n, tri.length * 3); need(d.c, tri.length * 3);
      for (const p of tri) { const n = nrm(p), c = tone(p), j = d.p.n; for (let k = 0; k < 3; k++) { d.p.a[j + k] = p[k]; d.n.a[j + k] = n[k]; d.c.a[j + k] = c[k]; } d.p.n = d.n.n = d.c.n = j + 3; }
    });
    // השביל, ולצידו סלעי גיר לבנים
    o.step(() => {
      const n = FEW ? 110 : 220; let pv = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = sp(t), q = sp(t + 0.002), l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, cs = [-1.5, 0, 1.5].map((w) => { const x = p[0] + nx * w, z = p[1] + nz * w; return [x, hillY(x, z) + 0.13, z]; });
        if (pv) for (const k of [0, 1]) qd(o.d, F0, [pv[k], pv[k + 1], cs[k + 1], cs[k]], mul(DIRT, 1 + 0.08 * Math.sin(i * 1.7)), true);
        pv = cs;
        if (i % (FEW ? 3 : 2) === 0) for (const s of [-2, 2]) { if (rn() < 0.35) continue; const x = p[0] + nx * s, z = p[1] + nz * s, g = new T.DodecahedronGeometry(0.28 + rn() * 0.2, 0); g.scale(1.3, 0.8, 1); g.rotateY(rn() * 6); plain(o.d, g, F0, x, hillY(x, z) + 0.12, z, rgb('#ddd5c4')); }
      }
    });
    // סלעי הבסיס, קוצים ושיחים
    o.step(() => {
      const n = Math.floor((TAU * (HILL.R + 0.6)) / 2.35);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, g = new T.DodecahedronGeometry(0.62, 0); g.scale(1, 0.85 + rn() * 0.3, 1); g.rotateY(rn() * 6); plain(o.d, g, F0, HILL.x + Math.sin(a) * (HILL.R + 0.6), 0.25, HILL.z + Math.cos(a) * (HILL.R + 0.6), mul(ROCK[i % 3], 0.95 + rn() * 0.1)); }
      for (let i = 0; i < (FEW ? 300 : 1100); i++) { const a = rn() * TAU, r = HILL.R * Math.sqrt(rn()) * 0.97, x = HILL.x + Math.sin(a) * r, z = HILL.z + Math.cos(a) * r, y = hillY(x, z), n = FEW ? 3 : 5; for (let k = 0; k < n; k++) { const e = rn() * TAU, h = 0.3 + rn() * 0.45, lx = Math.sin(e) * 0.28, lz = Math.cos(e) * 0.28, X = x + lx * 0.4, Z = z + lz * 0.4, wx = Math.cos(e) * 0.035, wz = -Math.sin(e) * 0.035; qd(o.d, F0, [[X - wx, y - 0.05, Z - wz], [X + wx, y - 0.05, Z + wz], [X + lx + wx * 0.2, y + h, Z + lz + wz * 0.2], [X + lx - wx * 0.2, y + h, Z + lz - wz * 0.2]], mul(y > 12 ? rgb('#cdb877') : rgb('#a9a45c'), 1 + rn() * 0.4), true); } }
      for (let i = 0; i < (FEW ? 60 : 170); i++) { const a = rn() * TAU, r = HILL.R * (0.35 + 0.6 * Math.sqrt(rn())), x = HILL.x + Math.sin(a) * r, z = HILL.z + Math.cos(a) * r, y = hillY(x, z), s = 0.5 + rn() * 0.8; for (let k = 0; k < 2; k++) { const g = new T.IcosahedronGeometry(s * (0.7 + rn() * 0.4), 1); g.scale(1.15, 0.7, 1); plain(o.d, g, F0, x + (rn() - 0.5) * s, y + s * 0.4, z + (rn() - 0.5) * s, mul(REED[k % 2 ? 1 : 3], 0.8)); } }
    });
    // הפסגה: מכלי מים לבנים בכלובי ברזל, ספסלים ושלט
    o.step(() => {
      const Y = HILL.H;
      for (let k = 0; k < 9; k++) { const a = 2.5 + k * 0.36, f = FR(HILL.x + Math.sin(a) * 16, HILL.z + Math.cos(a) * 16, Math.sin(a), Math.cos(a)); bx(o.d, f, 0, Y + 0.55, 0, 1.1, 1.1, 1.1, rgb('#eef0ec'), 63); for (const s of [-0.58, 0.58]) { for (const q of [-0.36, 0, 0.36]) { bx(o.d, f, q, Y + 0.55, s, 0.03, 1.14, 0.03, GAL, 47); bx(o.d, f, s, Y + 0.55, q, 0.03, 1.14, 0.03, GAL, 47); } for (const y of [0.1, 0.55, 1.05]) { bx(o.d, f, 0, Y + y, s, 1.18, 0.03, 0.03, GAL, 63); bx(o.d, f, s, Y + y, 0, 0.03, 0.03, 1.18, GAL, 63); } } }
      for (const a of [0.9, 1.5, 2.1]) { const f = FR(HILL.x + Math.sin(a) * 13, HILL.z + Math.cos(a) * 13, Math.sin(a), Math.cos(a)); bx(o.d, f, 0, Y + 0.42, 0, 1.9, 0.1, 0.5, PLANK[2], 63); for (const s of [-0.7, 0.7]) bx(o.d, f, s, Y + 0.2, 0, 0.14, 0.4, 0.4, ROCK[0], 47); }
      const f = FR(HILL.x + Math.sin(0.35) * 12, HILL.z + Math.cos(0.35) * 12, -Math.sin(0.35), -Math.cos(0.35)); for (const s of [-1.1, 1.1]) bx(o.d, f, s, Y + 0.8, 0, 0.1, 1.6, 0.1, WOOD, 47); bx(o.d, f, 0, Y + 1.4, 0, 2.6, 0.8, 0.08, WOOD, 63); o.sign('גבעת הקיימות · תצפית', 2.5, 0.7, f, 0, Y + 1.4, 0.05, { bg: '#6b4a2a', fg: '#fff3d6', border: '#f2d9a0' });
      const e = sp(0), g = FR(e[0] + 3, e[1] + 4, 0.95, 0.31); for (const s of [-1, 1]) bx(o.d, g, s, 0.9, 0, 0.1, 1.8, 0.1, WOOD, 47); bx(o.d, g, 0, 1.45, 0, 2.5, 0.75, 0.08, WOOD, 63); o.sign('▲ לתצפית', 2.3, 0.65, g, 0, 1.45, 0.05, { bg: '#6b4a2a', fg: '#fff3d6', border: '#f2d9a0' });
    });
  });

  // ---------- ראש העין: אגם הצלילים ----------
  const TL = [[500.7, -661.7], [509.9, -670.9], [529.7, -693], [559.5, -708.6], [580.2, -714.5], [614.7, -721.4], [628.5, -719.1], [632.6, -711.3], [617, -698.5], [594, -682.4], [577, -667.2], [564.1, -648.9], [549, -630.5], [533.4, -624.5], [511.3, -642.4], [504.4, -652.5]];
  const hex = (x, z, r) => Array.from({ length: 6 }, (_, i) => [x + Math.sin((i / 6) * TAU) * r, z + Math.cos((i / 6) * TAU) * r]);
  site('rh', 'lake', 560, -672, 75, (o) => {
    const GZ = [553, -685], st = [523.5, -637], u = [0.783, 0.622], S = lane([st[0] - u[0] * 8, st[1] - u[1] * 8], [st[0] + u[0] * 8, st[1] + u[1] * 8], 10);
    lake(o, TL, [...strip([[506, -678.5], [534, -680], [550, -684]], 2.6), hex(...GZ, 4.6), S], { seed: 523, bank: rgb('#9c8258'), open: 0.62, tall: 1, rocks: 0.75, big: 0.45, post: WOOD, rail: PLANK[0], ducks: [[540, -655, 8], [575, -693, 8], [528, -664, 6], [600, -707, 6], [558, -664, 6]] });
    islet(o, 582, -684, 3.4, 71); islet(o, 545, -644, 2.8, 72);
    const f = FR(...GZ, 0, 1);
    if (o.dry) { for (const [x, z] of hex(...GZ, 4)) o.circle(x, z, 0.2); return; }
    // הביתן המשושה: עמודי עץ כהים וגג רעפי עץ
    const H = hex(0, 0, 4), DK = rgb('#4b3322'), RF = rgb('#6d5a48');
    { const q = hex(0, 0, 4.6); for (let i = 0; i < 6; i++) { const a = q[i], b = q[(i + 1) % 6]; qd(o.d, f, [[0, LY + 0.01, 0], [a[0], LY + 0.01, a[1]], [b[0], LY + 0.01, b[1]], [0, LY + 0.01, 0]], PLANK[i % 3], true); qd(o.d, f, [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], LY, b[1]], [a[0], LY, a[1]]], DK, true); } }
    for (let i = 0; i < 6; i++) {
      const a = H[i], b = H[(i + 1) % 6], A = [f.x + a[0], LY, f.z + a[1]], B = [f.x + b[0], LY, f.z + b[1]]; rod(o.d, A, [A[0], LY + 2.7, A[2]], 0.12, DK, 8); rod(o.d, [A[0], LY + 2.65, A[2]], [B[0], LY + 2.65, B[2]], 0.1, DK, 6);
      for (let k = 0; k < 7; k++) { const s0 = 1.32 - k * 0.19, s1 = 1.32 - (k + 1) * 0.19 + 0.03, y0 = LY + 2.55 + k * 0.29, y1 = y0 + 0.29, c = mul(RF, 0.88 + 0.1 * ((k * 3 + i) % 3)); qd(o.d, f, [[a[0] * s0, y0 + 0.05, a[1] * s0], [b[0] * s0, y0 + 0.05, b[1] * s0], [b[0] * Math.max(0, s1), y1, b[1] * Math.max(0, s1)], [a[0] * Math.max(0, s1), y1, a[1] * Math.max(0, s1)]], c, true); }
    }
    plain(o.d, new T.ConeGeometry(0.2, 0.7, 6), f, 0, LY + 4.85, 0, DK); o.bulbs.push([GZ[0], LY + 2.4, GZ[1], 1]); o.glow.push([GZ[0], LY + 0.06, GZ[1], 0.7, tint.warm]);
    // הבמה: ספסלי עץ ועמודי תאורה בפינות
    const g = FR(...st, 0.622, -0.783); for (const x of [-5, 0, 5]) { bx(o.d, g, x, LY + 0.44, -2.6, 3, 0.1, 0.5, PLANK[2], 63); for (const s of [-1.1, 1.1]) bx(o.d, g, x + s, LY + 0.2, -2.6, 0.14, 0.4, 0.4, DK, 47); }
    for (const s of [-7.4, 7.4]) { const x = g.x + g.ux * s + g.nx * 4.4, z = g.z + g.uz * s + g.nz * 4.4; rod(o.d, [x, LY, z], [x, LY + 3.6, z], 0.06, DARK, 6); o.bulbs.push([x, LY + 3.7, z, 1.1]); o.glow.push([x, LY + 0.06, z, 0.6, tint.warm]); }
    const n = FR(500, -640, -0.9, 0.43); for (const s of [-1.1, 1.1]) bx(o.d, n, s, 0.8, 0, 0.1, 1.6, 0.1, WOOD, 47); bx(o.d, n, 0, 1.4, 0, 2.6, 0.75, 0.08, WOOD, 63); o.sign('אגם הצלילים', 2.4, 0.65, n, 0, 1.4, 0.05, { bg: '#6b4a2a', fg: '#fff3d6', border: '#f2d9a0' });
  });
  // ---------- מגדלי השמירה הבריטיים: ארבע פינות מטויחות, תקרות בטון ומעקה אטום למעלה ----------
  const tower = (x, z, nx, nz) => (o) => {
    const f = FR(x, z, nx, nz), S = 1.75, W3 = (a, c) => [f.x + f.ux * a + f.nx * c, f.z + f.uz * a + f.nz * c], C1 = rgb('#e8d9a6'), CB = rgb('#c9c2b2'), L = [3.1, 6, 8.9], few = FEW;
    if (o.dry) { o.C.clearZone(x, z, 5.5); for (const a of [-S, S]) for (const c of [-S, S]) o.circle(...W3(a, c), 0.45); o.pave(f, 0, 3.6, -3.6, 3.6); return; }
    bx(o.d, f, 0, 0.04, 0, 7.2, 0.1, 7.2, rgb('#dcd6c8'), 63);
    const box = (a, y, c, w, h, d, col, k) => solid(o.w, new T.BoxGeometry(w, h, d), f, a, y, c, col, k, { seed: 3 });
    for (const a of [-S, S]) for (const c of [-S, S]) { box(a, 4.6, c, 0.78, 9.2, 0.78, C1, PLASTER); if (!few) for (let y = 0.35; y < 9; y += 0.34) bx(o.d, f, a, y, c, 0.8, 0.025, 0.8, mul(C1, 0.8), 47); }
    for (const y of L) { box(0, y, 0, 4.75, 0.26, 4.75, CB, CONC); for (const s of [-1, 1]) { box(0, y - 0.32, s * S, 4.3, 0.4, 0.34, C1, PLASTER); box(s * S, y - 0.32, 0, 0.34, 0.4, 4.3, C1, PLASTER); } }
    for (const s of [-1, 1]) { box(0, 9.7, s * 2.1, 4.5, 1.35, 0.3, C1, PLASTER); box(s * 2.1, 9.7, 0, 0.3, 1.35, 4.2, C1, PLASTER); for (const y of [L[0], L[1]]) { bx(o.d, f, 0, y + 1, s * S, 2.8, 0.06, 0.06, DARK, 63); bx(o.d, f, 0, y + 0.6, s * S, 2.8, 0.04, 0.04, DARK, 63); } }
    for (const a of [-1.8, 1.8]) for (const c of [-1.8, 1.8]) rod(o.d, [W3(a, c)[0], 10.2, W3(a, c)[1]], [W3(a, c)[0], 12.1, W3(a, c)[1]], 0.045, GAL, 5);
    for (let i = 0; i < 12; i++) bx(o.d, f, -2.2 + i * 0.4, 12.15 + (i % 2) * 0.05, 0, 0.42, 0.06, 4.6, mul(GAL, 0.9 + 0.12 * (i % 2)), 63);
    for (const s of [-0.24, 0.24]) rod(o.d, [W3(s - 0.7, 0.9)[0], 0, W3(s, 0.9)[1]], [W3(s - 0.7, 0.4)[0], 9, W3(s, 0.4)[1]], 0.03, DARK, 4);
    for (let y = 0.4; y < 9; y += 0.4) bx(o.d, f, -0.7, y, 0.9 - (y / 9) * 0.5, 0.5, 0.035, 0.035, DARK, 63);
    const g = W3(3, 3.2), q = FR(g[0], g[1], nx, nz); bx(o.d, q, 0, 0.55, 0, 0.1, 1.1, 0.1, DARK, 47); bx(o.d, q, 0, 1.25, 0, 1.7, 0.6, 0.06, WOOD, 63); o.sign('מגדל שמירה בריטי', 1.6, 0.5, q, 0, 1.25, 0.04, { bg: '#6b4a2a', fg: '#fff3d6', border: '#f2d9a0' });
    for (const s of [-1, 1]) { const p = W3(s * 2.6, 2.6); o.glow.push([p[0], 1.6, p[1], 0.5, tint.warm, nx, nz]); }
  };
  site('rh', 'towerA', -1420.6, -127, 8, tower(-1420.6, -127, -0.836, 0.549));
  site('rh', 'towerB', -1647.4, -1386.4, 8, tower(-1647.4, -1386.4, -0.78, 0.62));
  // ---------- הקולנוע הראשון (אבן גבירול 46): אולם ארוך, גג פח מקומר, גגון בטון על ארבעה עמודים ----------
  site('rh', 'cine', -1797.1, -171.3, 26, (o) => {
    const b = at.cine; if (!b) return;
    const e = b.edges.filter((q) => q.L < 20).sort((p, q) => p.mz - q.mz)[0], [x0, z0] = BL.ends(e), f = FR(x0, z0, e.nx, e.nz), w = e.L, LN = Math.max(...b.edges.map((q) => q.L)), cx = w / 2, P = 5.4;
    if (o.dry) { for (const x of [0.8, w - 0.8]) o.circle(f.x + f.ux * x + f.nx * P, f.z + f.uz * x + f.nz * P, 0.2); for (const x of [w * 0.35, w * 0.65]) o.circle(f.x + f.ux * x + f.nx * P, f.z + f.uz * x + f.nz * P, 0.2); o.C.clearZone(f.x + f.ux * cx + f.nx * 4, f.z + f.uz * cx + f.nz * 4, 7.5); o.pave(f, cx, w / 2, 0, 6.4); return; }
    const c = rgb('#d9b99a'), RED = rgb('#a8604a'), H = 4.6;
    b.edges.forEach((q, i) => { const [a, d] = BL.ends(q), g = FR(a, d, q.nx, q.nz); cells(o.w, g, 0, q.L, 0, 0, H, { c, k: ASHLAR, cw: 3.6, r: q.L > 20 ? rowsOf(R.SMALL, R.BLANK) : BLK, seed: 31 + i }); if (q.L > 20) for (let s = 1.8; s < q.L; s += 3.6) bx(o.d, g, s, H / 2, 0.12, 0.4, H, 0.24, mul(c, 0.88), 47); });
    // הגג המקומר
    const N = 14, arc = (k) => [Math.cos(Math.PI - (k / N) * Math.PI) * (w / 2 + 0.35), Math.sin((k / N) * Math.PI) * 2.7], st = FEW ? 1.4 : 0.7, m = Math.round(LN / st);
    for (let i = 0; i < m; i++) for (let k = 0; k < N; k++) { const [a, ya] = arc(k), [d, yd] = arc(k + 1), z1 = 0.4 - (i * (LN + 0.8)) / m, z2 = 0.4 - ((i + 1) * (LN + 0.8)) / m; qd(o.d, f, [[cx + a, H + ya, z1], [cx + d, H + yd, z1], [cx + d, H + yd, z2], [cx + a, H + ya, z2]], mul(RED, i % 2 ? 1.06 : 0.9), true); }
    for (const z of [0.02, -LN - 0.02]) for (let k = 0; k < N; k++) { const [a, ya] = arc(k), [d, yd] = arc(k + 1), s = (w / 2) / (w / 2 + 0.35); qd(o.d, f, [[cx + a * s, H, z], [cx + d * s, H, z], [cx + d * s, H + yd * 0.97, z], [cx + a * s, H + ya * 0.97, z]], mul(c, 0.95), true); }
    // רחבה מוגבהת, גגון בטון ועמודים דקים, קופה ומעקה
    bx(o.d, f, cx, 0.06, 3, w, 0.12, 6, rgb('#bdb5a5'), 63); bx(o.d, f, cx, 4.35, 3, w + 1, 0.32, 6.6, rgb('#d3cdbf'), 63);
    for (const x of [0.8, w * 0.35, w * 0.65, w - 0.8]) bx(o.d, f, x, 2.15, P, 0.26, 4.3, 0.26, rgb('#d8d2c4'), 47);
    for (const x of [w * 0.32, w * 0.68]) { pane(o.w, f, x, 0.12, 0.05, 2.2, 2.6, R.LOBBY, 5, 0.8); } bx(o.d, f, cx, 1.2, 0.5, 1.9, 2.4, 1, rgb('#8f3a30'), 15); bx(o.d, f, cx, 1.6, 1.02, 1.1, 0.8, 0.04, DARK, 47); o.sign('קופה', 0.9, 0.34, f, cx, 2.2, 1.04, { bg: '#f2d9a0', fg: '#5a2018', border: '#5a2018' });
    bx(o.d, f, cx, 5.05, 6.05, 7.6, 1.1, 0.16, rgb('#8f1f1a'), 63); o.sign('הקולנוע הראשון', 7.4, 1, f, cx, 5.05, 6.15, { bg: '#8f1f1a', fg: '#ffe27a', border: '#ffd23f', lit: true });
    for (let x = 1.6; x < w; x += 2.2) { const p = [f.x + f.ux * x + f.nx * 6.15, f.z + f.uz * x + f.nz * 6.15]; o.bulbs.push([p[0], 4.12, p[1], 0.7]); } o.glow.push([f.x + f.ux * cx + f.nx * 3.4, 0.14, f.z + f.uz * cx + f.nz * 3.4, 1.1, tint.warm]);
  });
  // ---------- בית המועצה הישן (רחוב יבניאלי): שתי קומות סימטריות עם חזית בולטת ----------
  site('rh', 'council', -1571.4, -147.4, 20, (o) => {
    const b = at.council; if (!b) return;
    const e = b.edges.filter((q) => q.nz > 0.7).sort((p, q) => q.L - p.L)[0], [x0, z0] = BL.ends(e), f = FR(x0, z0, e.nx, e.nz), w = e.L, cx = w / 2;
    if (o.dry) { o.box(f, cx, 3.6, 0, 1.7); return; }
    const c = rgb('#e7d6b0'), H = 7.2;
    b.edges.forEach((q, i) => { const [a, d] = BL.ends(q), g = FR(a, d, q.nx, q.nz); cells(o.w, g, 0, q.L, 0, 0, H, { c, k: PLASTER, cw: 3.4, r: rowsOf(R.SMALL, R.SMALL), top: 1, lit: 0.4, seed: 60 + i }); for (const y of [0.35, 3.45, H + 0.05]) bx(o.d, g, q.L / 2, y, 0.04, q.L + 0.1, y > 7 ? 0.35 : 0.22, 0.16, mul(c, y > 7 ? 1.05 : 0.86), 63); });
    cap(o.w, b.p, BL.trisOf(b), H, [0.74, 0.72, 0.68], CONC);
    for (const [g, L] of [[FR(f.x + f.ux * (cx - 3.6) + f.nx * 1.7, f.z + f.uz * (cx - 3.6) + f.nz * 1.7, f.nx, f.nz), 7.2]]) { cells(o.w, g, 0, L, 0, 0, H + 0.7, { c, k: PLASTER, n: 2, r: rowsOf(R.BLANK, R.SMALL), top: 1, seed: 71 }); pane(o.w, g, L / 2, 0.15, 0.04, 2.6, 2.6, R.LOBBY, 5, 0.8); bx(o.d, g, L / 2, 2.95, 0.7, 3.4, 0.16, 1.4, WHITE, 63); }
    for (const s of [-3.6, 3.6]) bx(o.d, f, cx + s, (H + 0.7) / 2, 0.85, 0.12, H + 0.7, 1.7, c, 63); bx(o.d, f, cx, H + 0.75, 0.8, 7.5, 0.16, 2, mul(c, 1.05), 63);
    ['בית המועצה הישן', 'ראש העין', 'מורשת היישוב'].forEach((t, i) => { bx(o.d, f, cx + (i - 1) * 2.3, 3.5, 1.75, 2.1, 0.5, 0.05, WHITE, 47); o.sign(t, 2, 0.44, f, cx + (i - 1) * 2.3, 3.5, 1.79, { bg: '#ffffff', fg: '#1b3a8a', border: '#ffffff' }); });
    for (let x = 2; x < w - 1; x += 5.1) if (Math.abs(x - cx) > 4.4) { bx(o.d, f, x + 1.4, 5.1, 0.28, 0.95, 0.65, 0.42, rgb('#e4e4de'), 63); bx(o.d, f, x + 1.4, 5.1, 0.5, 0.5, 0.5, 0.02, DARK, 32); }
    // צופרים על הגג
    const p = [f.x + f.ux * cx - f.nx * 4, f.z + f.uz * cx - f.nz * 4]; rod(o.d, [p[0], H, p[1]], [p[0], H + 3.4, p[1]], 0.07, GAL, 6); for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4 + 0.5, g = new T.CylinderGeometry(0.42, 0.1, 0.7, 10, 1, true); g.rotateX(Math.PI / 2); for (const q of [1, -1]) { const h = g.clone(); if (q < 0) { const ix = h.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } } plain(o.d, h, FR(p[0], p[1], Math.sin(a), Math.cos(a)), 0, H + 3.2, 0.45, rgb('#d9d6cc')); } }
    // גדר אבן נמוכה עם פתח ופנסי כדור
    for (const s of [-1, 1]) { const L = w / 2 - 2.6; solid(o.w, new T.BoxGeometry(L, 0.75, 0.4), f, cx + s * (2.6 + L / 2), 0.37, 4.2, rgb('#c9b48e'), ROUGH, { seed: 9 }); const q = [f.x + f.ux * (cx + s * 3) + f.nx * 4.2, f.z + f.uz * (cx + s * 3) + f.nz * 4.2]; rod(o.d, [q[0], 0.7, q[1]], [q[0], 2.5, q[1]], 0.05, DARK, 6); o.bulbs.push([q[0], 2.65, q[1], 1.3]); o.glow.push([q[0], 0.1, q[1], 0.6, tint.warm]); }
  });
  // ---------- כיכר שבזי: ציקסים, טבעת פרחים ונבל מוזהב ----------
  site('rh', 'harp', -1430.4, -274.2, 11, (o) => {
    const f = FR(o.x, o.z, 0.55, 0.835), R0 = 8, GOLD = rgb('#d9a52c');
    if (o.dry) { o.circle(o.x, o.z, 1.5); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3; o.circle(o.x + Math.sin(a) * 4.6, o.z + Math.cos(a) * 4.6, 0.4); } return; }
    const rn = G.rng(88), GR = rgb('#5f8a3a'), DG = rgb('#2f5a2c');
    plain(o.d, lathe([[R0, 0], [R0, 0.3], [R0 - 0.3, 0.3], [R0 - 0.3, 0.16]], 44), f, 0, 0, 0, rgb('#cfc6b4')); plain(o.d, new T.CircleGeometry(R0 - 0.3, 40).rotateX(-Math.PI / 2), f, 0, 0.17, 0, GR);
    for (const [r, n, cs] of [[R0 - 0.9, FEW ? 60 : 110, ['#e23b4e', '#f0598a']], [R0 - 1.5, FEW ? 50 : 95, ['#f7c531', '#ffffff']]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU, g = new T.IcosahedronGeometry(0.15 + rn() * 0.07, 0); plain(o.d, g, f, Math.sin(a) * (r + (rn() - 0.5) * 0.3), 0.32, Math.cos(a) * (r + (rn() - 0.5) * 0.3), rgb(cs[(rn() * 2) | 0])); }
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3, x = o.x + Math.sin(a) * 4.6, z = o.z + Math.cos(a) * 4.6, g = FR(x, z, 0, 1); plain(o.d, new T.CylinderGeometry(0.2, 0.28, 0.9, 8), g, 0, 0.6, 0, rgb('#6b5138')); const n = FEW ? 12 : 20; for (let i = 0; i < n; i++) { const e = (i / n) * TAU + k, up = 0.5 + 0.5 * (i % 3), dx = Math.sin(e), dz = Math.cos(e), S = [[0.05, 1], [0.7, 1.15 + up * 0.35], [1.35, 1 + up * 0.2]]; for (let s = 0; s < 2; s++) { const [r0, y0] = S[s], [r1, y1] = S[s + 1], w0 = s ? 0.16 : 0.05, w1 = s ? 0.03 : 0.16; qd(o.d, g, [[dx * r0 - dz * w0, y0, dz * r0 + dx * w0], [dx * r0 + dz * w0, y0, dz * r0 - dx * w0], [dx * r1 + dz * w1, y1, dz * r1 - dx * w1], [dx * r1 - dz * w1, y1, dz * r1 + dx * w1]], mul(DG, 0.9 + 0.3 * (i % 2)), true); } } }
    solid(o.w, lathe([[1.4, 0], [1.4, 0.55], [1.15, 0.7], [0, 0.7]], 24), f, 0, 0.1, 0, rgb('#d8cbb0'), ASHLAR, { cyl: 1.4, seed: 8 });
    const cur = new T.CatmullRomCurve3([[-1.15, 0.8], [-1.35, 2.4], [-1.1, 4.4], [-0.6, 5], [0, 4.55], [0.6, 4.1], [1.25, 4.35], [1.35, 3.8], [0.7, 2.4], [-0.3, 1.2], [-1.1, 0.8]].map(([x, y]) => new T.Vector3(x, y, 0)));
    plain(o.d, new T.TubeGeometry(cur, 60, 0.13, 8), f, 0, 0, 0, GOLD);
    for (let i = 0; i < 9; i++) { const t = i / 8, x = -0.95 + t * 1.9, y1 = 4.6 - 0.45 * Math.sin(t * 2.6), y0 = 1.25 + t * 1.95; rod(o.d, [f.x + f.ux * x, y0, f.z + f.uz * x], [f.x + f.ux * x, y1, f.z + f.uz * x], 0.018, mul(GOLD, 1.2), 4); }
    for (const s of [-1, 1]) o.glow.push([f.x + f.nx * s * 1.7, 0.3, f.z + f.nz * s * 1.7, 0.6, tint.warm]);
  }, 9);

  const NAMES = {
    hod: [['פארק הוד השרון', 'Hod HaSharon Park', 113, 2476, 95], ['גבעת הקיימות · תצפית', 'Sustainability Hill', HILL.x, HILL.z, 84], ['כיכר המזרקה', 'Fountain Roundabout', 153.9, -82.5, 14], ['בריכות המים · גבעת הכיבוש', 'Historic Water Pools', 582, -350, 16], ['עיריית הוד השרון', 'City Hall', 519, -316, 14], ['בתי הכיפה', 'The Dome Houses', -228, -281, 14], ['קניון שרונים', 'Sharonim Mall', 1050, 2364, 22]],
    pt: [['גשר המיתרים', 'String Bridge', -2121, -728, 34], ['עיריית פתח תקווה', 'City Hall', -58, -238, 30], ['גן יד לבנים', 'Yad LaBanim Park', -1507.5, -162.7, 24], ['אצטדיון המושבה', 'HaMoshava Stadium', -2247, -2108, 100]],
    rh: [['אגם הצלילים', 'Tzlilim Lake', 560, -672, 70], ['מגדל שמירה בריטי', 'British Watchtower', -1420.6, -127, 13], ['מגדל שמירה בריטי', 'British Watchtower', -1647.4, -1386.4, 13], ['הקולנוע הראשון', 'The First Cinema', -1797.1, -171.3, 24], ['בית המועצה הישן', 'Old Council House', -1571.4, -145, 17], ['כיכר שבזי', 'Shabazi Square', -1430.4, -274.2, 15]],
  };

  // ================= חיבור לעיר =================
  function build(C) {
    const { W, scene } = C, id = W.cityId, L = SITES[id] || [], M4 = new T.Matrix4(), Q4 = new T.Quaternion(), P3 = new T.Vector3(), S3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0), N3 = new T.Vector3(), col = new T.Color();
    for (const [he, en, x, z, r] of NAMES[id] || []) W.places.push({ he, en, x, z, r });
    const wMat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.74, depthWrite: false, emissive: 0x4aa6c6, emissiveIntensity: 0.16 });
    // גובה הרצפה במקום שבו השחקן הולך: 0 ברחוב, יותר על גשרים וגבעות
    const floors = [];
    W.groundY = (x, z) => { let y = 0; for (const [X, Z, r, fs] of floors) if (Math.abs(x - X) < r && Math.abs(z - Z) < r) for (const fn of fs) y = Math.max(y, fn(x, z)); return y; };
    // מי אגם: כחול עמוק עם גלים קטנים שזזים וברק שמש
    let lakeMat = null, duckGeo = null;
    const lakes = [];
    const lakeM = () => {
      if (lakeMat) return lakeMat;
      const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
      const g = c.getContext('2d'), im = g.createImageData(N, N), h = (x, y) => { const u = (x / N) * TAU, v = (y / N) * TAU; return Math.sin(3 * u + 2 * v + Math.sin(2 * v)) + 0.7 * Math.sin(-4 * u + 5 * v + 1.3 * Math.sin(u)) + 0.5 * Math.sin(9 * u + 4 * v + Math.sin(3 * v)) + 0.4 * Math.sin(-7 * u + 11 * v + 2 * Math.sin(2 * u)) + 0.22 * Math.sin(17 * u - 13 * v) + 0.2 * Math.sin(5 * u + 21 * v); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const dx = (h(x + 1, y) - h(x - 1, y)) * 1.1, dy = (h(x, y + 1) - h(x, y - 1)) * 1.1, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4; im.data[i] = 127 - (dx / l) * 127; im.data[i + 1] = 127 + (dy / l) * 127; im.data[i + 2] = 127 + (1 / l) * 127; im.data[i + 3] = 255; }
      g.putImageData(im, 0, 0);
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping;
      return (lakeMat = new T.MeshPhongMaterial({ color: 0x2a4a55, specular: 0x4a5a62, shininess: 160, normalMap: t, normalScale: new T.Vector2(0.3, 0.3) }));
    };
    const ducksG = () => {
      if (duckGeo) return duckGeo;
      const d = DB(), f = FR(0, 0, 0, 1), el = (x, y, z, a, b, c, col) => { const g = new T.SphereGeometry(1, 8, 6); g.scale(a, b, c); plain(d, g, f, x, y, z, rgb(col)); };
      el(0, 0.1, 0, 0.15, 0.13, 0.27, '#a89a86'); el(0, 0.15, -0.24, 0.07, 0.06, 0.12, '#4a4038'); el(0, 0.13, 0.17, 0.1, 0.1, 0.1, '#6b4632'); el(0, 0.26, 0.23, 0.05, 0.12, 0.05, '#f0eee6'); el(0, 0.38, 0.26, 0.075, 0.075, 0.09, '#1f5b46'); el(0, 0.365, 0.36, 0.035, 0.018, 0.06, '#e0a52c');
      return (duckGeo = geoD(d));
    };
    const ballGeo = new T.SphereGeometry(0.2, 8, 6), glowGeo = new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), dropGeo = new T.IcosahedronGeometry(1, 0);
    // התנגשויות נרשמות פעם אחת, לכל העיר, לפני שממקמים דמויות ורכבים — לכן הבנייה הראשונה "על יבש" כאן
    const geoD = (b) => { const g = new T.BufferGeometry(); for (const [n, q] of [['position', b.p], ['normal', b.n], ['color', b.c]]) g.setAttribute(n, new T.BufferAttribute(q.a.slice(0, q.n), 3)); g.computeBoundingSphere(); return g; };
    function make(s, dry) {
      const o = { C, x: s.x, z: s.z, w: BL.WB(), d: DB(), wat: DB(), hall: [DB(), DB(), DB(), DB(), DB()], tiles: [], signs: [], bulbs: [], glow: [], jets: [], water: [], ducks: [], floors: [], level: 0.4, q: [], dry };
      o.step = (fn) => o.q.push(fn); // חלק כבד: בזמן משחק נבנה שלב אחד בכל קריאה, בלי קפיצה בתמונה
      o.circle = (x, z, r) => { if (dry) W.addCircle(x, z, r); };
      o.palm = dry && C.tree ? (x, z) => C.tree(x, z, 1.1, true) : null;
      o.solid = (r) => o.circle(s.x, s.z, r);
      // מלבן מסובב: ארבעה קווי קיר, ועיגולים בפנים כדי שלא ייתקעו באמצע
      o.box = (f, x, hx, z0, z1) => { if (!dry) return; const q = [[x - hx, z0], [x + hx, z0], [x + hx, z1], [x - hx, z1]].map(([a, b]) => [f.x + f.ux * a + f.nx * b, f.z + f.uz * a + f.nz * b]); for (let i = 0; i < 4; i++) C.addSeg(...q[i], ...q[(i + 1) % 4]); const st = Math.max(0.6, Math.min(hx, (z1 - z0) / 2)); for (let a = -hx + st; a <= hx - st + 0.01; a += st * 1.4) for (let b = z0 + st; b <= z1 - st + 0.01; b += st * 1.4) W.addCircle(f.x + f.ux * (x + a) + f.nx * b, f.z + f.uz * (x + a) + f.nz * b, st - 0.05); };
      o.pave = (f, x, hx, z0, z1) => { if (dry) C.hard([[x - hx, z0], [x + hx, z0], [x + hx, z1], [x - hx, z1]].flatMap(([a, b]) => [f.x + f.ux * a + f.nx * b, f.z + f.uz * a + f.nz * b])); };
      o.sign = (text, w, h, f, x, y, z, q) => o.signs.push([text, w, h, f, x, y, z, q]);
      o.tile = (P) => o.tiles.push(P);
      s.fn(o);
      if (dry && o.floors.length) floors.push([s.x, s.z, s.r + 10, o.floors.map((q) => q[0])]);
      return o;
    }
    for (const s of L) {
      if (s.clear) C.clearZone(s.x, s.z, s.clear);
      if (s.key === 'bridge') for (const [x, z, r] of [[-2127, -679, 5], [-2128.5, -671, 5], [-2123, -677, 4], [-2151, -771.5, 6], [-2156, -777, 5], [-2085, -761, 6], [-2080, -764.5, 5], [PY[0], PY[1], 4.5], [-2118.5, -749.6, 3], [-2126, -742, 3], [-2131, -750, 3], [-2139, -758.5, 3.4], [-2115, -740, 3], [-2109, -745, 3], [-2100, -751.5, 3.4], [-2095, -755, 3.4]]) C.clearZone(x, z, r, x > -2147 && z < -741 && r < 3.5);
      if (s.key === 'bridge') for (let t = 0; t <= 1; t += 0.08) C.clearZone(HUB[0] + (SOUTH[0] - HUB[0]) * t, HUB[1] + (SOUTH[1] - HUB[1]) * t, 4, true);
      if (s.key === 'hall') for (let x = -1122; x <= -1097; x += 5) C.clearZone(x, -286.5, 4.5);
      if (s.key === 'afek') C.clearZone(-125, 1503, 6);
      if (s.key === 'stadium') for (const k of [-46, -23, 0, 23, 46]) C.clearZone(-2247 + 0.287 * k, -2108 + 0.958 * k, 39, true); // בלי עצים על המגרש
      // רק מקומות עם מכשולים משלהם נבנים כבר עכשיו; בניין שלם מתנגש לפי קו המתאר שלו
      if (!SOLO.has(s.key)) s.o = make(s, true);
      if (LATE.has(s.key)) s.o = null; // התנגשויות עכשיו, ציור רק כשמתקרבים
    }
    function raise(s) {
      const o = s.o, g = (s.g = new T.Group());
      s.o = null;
      const add = (geo, mat, cast) => { const m = new T.Mesh(geo, mat); m.receiveShadow = true; m.userData = { wall: mat, roof: mat, mats: [], fade: 1, tr: false, hit: false }; g.add(m); if (cast) s.cast.push(m); return m; };
      s.cast = [];
      if (o.w.p.n) s.wall = add(BL.wallGeo(o.w), BL.material(), true);
      if (o.d.p.n) add(G.GLSL.quads(geoD(o.d)), C.dMat, true);
      if (o.hallK) {
        const I = o.hallK.I;
        HU.M.value.set(I.x, I.z); HU.I.value.set(I.nx, I.nz); HU.len.value = o.hallK.L;
        o.hall.forEach((q, i) => { if (!q.p.n) return; const m = add(geoD(q), hallMats()[i], i === 0); if (i === 4) m.renderOrder = 6; });
      }
      if (o.tiles.length) {
        const p = [], n = [], u = [], c = [];
        for (const P of o.tiles) {
          const A = new T.Vector3(...P[0]), B = new T.Vector3(...P[1]).sub(A), D = new T.Vector3(...P[P.length - 1]).sub(A), N = B.clone().cross(D).normalize(), ux = B.clone().normalize(), vy = N.clone().cross(ux);
          for (const t of P.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) for (const k of t) { const q = new T.Vector3(...P[k]), r = q.clone().sub(A); p.push(...P[k]); n.push(N.x, N.y, N.z); u.push(r.dot(ux) / 4, r.dot(vy) / 3.2); c.push(1, 1, 1); }
        }
        const q = new T.BufferGeometry();
        q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); q.setAttribute('color', new T.Float32BufferAttribute(c, 3));
        q.computeBoundingSphere();
        add(q, C.gableMat, true);
      }
      if (o.wat.p.n) { s.wat = add(geoD(o.wat), wMat); s.wat.renderOrder = 6; }
      for (const [text, w, h, f, x, y, z, q] of o.signs) {
        const k = 256, hh = Math.max(24, Math.round((k * h) / w)), m = C.sign(text, w, h, f.x + f.ux * x + f.nx * z, y, f.z + f.uz * x + f.nz * z, Object.assign({ w: k, h: hh, size: Math.min(Math.round(hh * 0.62), Math.floor((k * 1.72) / text.length)), bg: '#1b3a8a', fg: '#ffffff', border: '#ffd23f' }, q), g);
        m.rotation.y = Math.atan2(f.nx, f.nz);
      }
      if (o.bulbs.length) C.inst(g, ballGeo, C.bulbMat, o.bulbs.length, (im, i) => { const b = o.bulbs[i]; im.setMatrixAt(i, M4.makeScale(b[3], b[3], b[3]).setPosition(b[0], b[1], b[2])); im.setColorAt(i, col.setRGB(1, 0.92, 0.74)); }, false);
      if (o.glow.length) C.inst(g, glowGeo, C.glowMat, o.glow.length, (im, i) => { const [x, y, z, k, c, nx, nz] = o.glow[i]; if (nx === undefined) Q4.identity(); else Q4.setFromUnitVectors(UP, N3.set(nx, 0, nz)); im.setMatrixAt(i, M4.compose(P3.set(x, y, z), Q4, S3.set(k, 1, k))); im.setColorAt(i, col.setRGB(c[0], c[1], c[2])); }, false);
      s.jets = o.jets;
      for (const P of o.water) {
        const v = P.map((q) => V2(...q)), p = [], n = [], u = [];
        for (const k of T.ShapeUtils.triangulateShape(v, [])) { const q = k.map((i) => v[i]); for (const i of T.ShapeUtils.area(q) < 0 ? k : [k[0], k[2], k[1]]) { p.push(P[i][0], 0.1, P[i][1]); n.push(0, 1, 0); u.push(P[i][0] / 13 + 0.12 * Math.sin(P[i][1] / 30), P[i][1] / 11); } }
        const q = new T.BufferGeometry();
        q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); q.computeBoundingSphere();
        add(q, lakeM(), false).renderOrder = 5;
      }
      let dk = null;
      if (o.ducks.length) { const L = o.ducks.flatMap((q, i) => (i % 2 ? [[...q, 0], [...q, 0.22], [...q, 0.4]] : [[...q, 0]])); dk = new T.InstancedMesh(ducksG(), new T.MeshLambertMaterial({ vertexColors: true }), L.length); dk.frustumCulled = false; dk.userData.L = L; }
      if (o.water.length) lakes.push(s);
      s.dk = dk;
      g.traverse((m) => { m.updateMatrix(); m.matrixAutoUpdate = false; });
      if (dk) { g.add(dk); dk.updateMatrix(); }
      scene.add(g);
    }
    // טיפות: אוסף אחד לכל העיר, על המזרקה הקרובה
    const ND = 150, drops = L.some((s) => s.o && s.o.jets.length) ? new T.InstancedMesh(dropGeo, wMat, ND) : null;
    if (drops) { drops.frustumCulled = false; drops.instanceMatrix.setUsage(T.DynamicDrawUsage); drops.visible = false; drops.renderOrder = 7; scene.add(drops); }
    function rain(s, t) {
      let k = 0;
      for (const [x, y, z, vx, vy, vz, T1, n] of s.jets) for (let i = 0; i < n && k < ND; i++, k++) {
        const u = ((t * (0.94 + 0.05 * (i % 3)) + (i / n) * T1 + k * 0.013) % T1 + T1) % T1, w = 0.026 + 0.02 * ((k * 7) % 5) / 4;
        drops.setMatrixAt(k, M4.makeScale(w, w * (1.2 + 0.4 * Math.abs(vy - 9.8 * u)), w).setPosition(x + vx * u + Math.sin(k * 2.4) * 0.05 * u, y + vy * u - 4.9 * u * u, z + vz * u + Math.cos(k * 1.7) * 0.05 * u));
      }
      for (; k < ND && k < drops.userData.n; k++) drops.setMatrixAt(k, M4.makeScale(0, 0, 0));
      drops.userData.n = ND;
      drops.instanceMatrix.needsUpdate = true;
    }
    let f = 0, wet = null;
    const api = {
      sites: L,
      night(n) { HU.day.value = 1 - n; wMat.emissiveIntensity = 0.16 + n * 0.46; },
      stream(x, z, all) {
        wet = null;
        for (const s of L) {
          const d = Math.hypot(s.x - x, s.z - z) - s.r;
          if (!s.g) { 
            if (d > W.R_FAR || (!all && f)) continue;
            f = 1;
            if (!s.o) { s.o = make(s, false); if (!all) continue; }
            if (all) while (s.o.q.length) s.o.q.shift()();
            else if (s.o.q.length) { s.o.q.shift()(); continue; }
            raise(s);
          }
          s.g.visible = d < W.R_FAR + 60;
          const near = d < 300;
          if (near !== s.near) {
            s.near = near;
            for (const m of s.cast) { m.castShadow = near; m.layers.mask = near ? 5 : 1; }
            if (s.wall) { const i = W.buildings.indexOf(s.wall); if (near && i < 0) W.buildings.push(s.wall); else if (!near && i >= 0) W.buildings.splice(i, 1); }
          }
          if (s.jets.length && d < 110) wet = s;
        }
        f = 0;
        if (drops) drops.visible = !!wet;
      },
      update(t) {
        if (wet) rain(wet, t);
        for (const s of lakes) if (s.near && s.g.visible) {
          lakeMat.normalMap.offset.set(t * 0.012, t * 0.007);
          if (s.dk) { s.dk.userData.L.forEach(([x, z, r, lag], i) => { const a = (t * 0.32) / r * 2 * (i % 2 ? 1 : -1) + i * 1.9 - lag * (i % 2 ? 1 : -1) * 0.55, q = r * (0.75 + 0.25 * Math.sin(a * 3 + x)); s.dk.setMatrixAt(i, M4.makeRotationY(a + (i % 2 ? Math.PI / 2 : -Math.PI / 2)).setPosition(x + Math.sin(a) * q, 0.09 + 0.012 * Math.sin(t * 2 + i), z + Math.cos(a) * q)); }); s.dk.instanceMatrix.needsUpdate = true; }
        }
      },
    };
    return api;
  }
  G.LANDMARKS = { looks, POLE, SW, shopSigns: () => (((window.CITY_DATA && window.CITY_DATA.id) || 'hod') === 'hod' ? SIGNS : []), gates: (b) => (b.land === 'mall' && mallF(b) ? MALL.gates : GATES[b.land]) || null, get mall() { return MALL; }, market: MKT, hall: (id, x, z) => { const f = MKT.f, u = (x - f.x) * f.ux + (z - f.z) * f.uz, v = (x - f.x) * f.nx + (z - f.z) * f.nz; return id === 'pt' && Math.abs(u) < MKT.R && v > 0 && v < MKT.L; }, mark, build, ramMove, ramCut, ramZ: RAMZ, ramStops: RSTOP, extra: (id) => EXTRA[id] || [], paths: (id) => PAVE[id] || [], marks: (id) => MARK[id] || [], skipRoad: (r) => r.n === 'גשר המיתרים' };
})();
