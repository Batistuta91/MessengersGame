// דמויות מציאותיות: מודלים של MakeHuman (CC0) עם אנימציות Quaternius (CC0), ארוזים ב-data/ ונטענים רק כשצריך.
// הקליפים ״נאפים״ פעם אחת לסיבובי עצמות משותפים לכולם; כל דמות רק מערבבת אותם ומוסיפה תנועה מחושבת:
// עמידה טבעית, נשימה, מבט, מצמוץ, תנועת לסת, ידיים על כידון ורגליים על דוושות. בלי עצמות של three בזמן ריצה.
(function () {
  'use strict';
  const G = window.G, T = THREE;

  // ================= קוורטרניונים וקטורים על מערכים (בלי הקצאות זיכרון) =================
  const qmul = (o, i, a, j, b, k) => {
    const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
    o[i] = aw * bx + ax * bw + ay * bz - az * by;
    o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
    o[i + 2] = aw * bz + ax * by - ay * bx + az * bw;
    o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
  };
  // o = pos + סיבוב q[j] של הווקטור v[k]
  const vrot = (o, i, q, j, v, k, p, m) => {
    const x = v[k], y = v[k + 1], z = v[k + 2], qx = q[j], qy = q[j + 1], qz = q[j + 2], qw = q[j + 3];
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    const rx = x + qw * tx + qy * tz - qz * ty, ry = y + qw * ty + qz * tx - qx * tz, rz = z + qw * tz + qx * ty - qy * tx;
    o[i] = rx + (p ? p[m] : 0);
    o[i + 1] = ry + (p ? p[m + 1] : 0);
    o[i + 2] = rz + (p ? p[m + 2] : 0);
  };
  const qnorm = (o, i) => {
    const l = 1 / (Math.sqrt(o[i] * o[i] + o[i + 1] * o[i + 1] + o[i + 2] * o[i + 2] + o[i + 3] * o[i + 3]) || 1);
    o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l;
  };
  // ערבוב קצר (nlerp) של b לתוך o במשקל w
  const qmix = (o, i, b, k, w) => {
    const s = o[i] * b[k] + o[i + 1] * b[k + 1] + o[i + 2] * b[k + 2] + o[i + 3] * b[k + 3] < 0 ? -w : w, v = 1 - w;
    o[i] = o[i] * v + b[k] * s;
    o[i + 1] = o[i + 1] * v + b[k + 1] * s;
    o[i + 2] = o[i + 2] * v + b[k + 2] * s;
    o[i + 3] = o[i + 3] * v + b[k + 3] * s;
    qnorm(o, i);
  };
  // סיבוב קטן סביב צירי הדמות (x שמאלה, y למעלה, z קדימה), מוכפל משמאל
  const E4 = new Float32Array(4), E5 = new Float32Array(4);
  const qeuler = (x, y, z) => {
    const a = Math.sin(x / 2), b = Math.cos(x / 2), c = Math.sin(y / 2), d = Math.cos(y / 2), e = Math.sin(z / 2), f = Math.cos(z / 2);
    E4[0] = a * d * f + b * c * e; E4[1] = b * c * f - a * d * e; E4[2] = b * d * e + a * c * f; E4[3] = b * d * f - a * c * e;
    return E4;
  };
  const turnL = (o, i, x, y, z) => { qeuler(x, y, z); E5.set(E4); qmul(o, i, E5, 0, o, i); };
  // סיבוב קצר ביותר מכיוון a לכיוון b (וקטורי יחידה), מוכפל משמאל ל-o
  const arcL = (o, i, ax, ay, az, bx, by, bz) => {
    let w = 1 + ax * bx + ay * by + az * bz;
    if (w < 1e-4) w = 1e-4;
    E5[0] = ay * bz - az * by; E5[1] = az * bx - ax * bz; E5[2] = ax * by - ay * bx; E5[3] = w;
    qnorm(E5, 0);
    qmul(o, i, E5, 0, o, i);
  };
  // בסיס מכיוון ראשי d וכיוון עזר p -> קוורטרניון
  const basisQ = (o, i, dx, dy, dz, px, py, pz) => {
    let l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
    const k = px * dx + py * dy + pz * dz; px -= k * dx; py -= k * dy; pz -= k * dz;
    l = 1 / (Math.hypot(px, py, pz) || 1); px *= l; py *= l; pz *= l;
    const sx = py * dz - pz * dy, sy = pz * dx - px * dz, sz = px * dy - py * dx; // side = p × d
    // עמודות: side, p, d
    const tr = sx + py + dz;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; o[i + 3] = s / 4; o[i] = (pz - dy) / s; o[i + 1] = (dx - sz) / s; o[i + 2] = (sy - px) / s; }
    else if (sx > py && sx > dz) { const s = Math.sqrt(1 + sx - py - dz) * 2; o[i + 3] = (pz - dy) / s; o[i] = s / 4; o[i + 1] = (px + sy) / s; o[i + 2] = (dx + sz) / s; }
    else if (py > dz) { const s = Math.sqrt(1 + py - sx - dz) * 2; o[i + 3] = (dx - sz) / s; o[i] = (px + sy) / s; o[i + 1] = s / 4; o[i + 2] = (dy + pz) / s; }
    else { const s = Math.sqrt(1 + dz - sx - py) * 2; o[i + 3] = (sy - px) / s; o[i] = (dx + sz) / s; o[i + 1] = (dy + pz) / s; o[i + 2] = s / 4; }
  };
  const conj = (o, i) => { o[i] = -o[i]; o[i + 1] = -o[i + 1]; o[i + 2] = -o[i + 2]; };
  const ease = (r, dt) => 1 - Math.exp(-r * dt);
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ================= טעינה =================
  // נותנים לדפדפן לצייר בין שלב לשלב — כך סיום טעינה של דמות לא תוקע את המשחק
  const pause = () => new Promise((r) => setTimeout(r, 0));
  // עוצרים רק אם כבר עבדנו יותר מכמה אלפיות שנייה ברצף
  let sliceT = 0;
  const breathe = async (force) => { if (force || performance.now() - sliceT > 6) { await pause(); sliceT = performance.now(); } };
  // מחכים לתמונה הבאה (או 60 אלפיות שנייה, כשהלשונית ברקע)
  const nextFrame = () => new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); });
  // מפתח מספרי אחד לנקודה (17 סיביות לציר) — מהיר בהרבה ממחרוזת
  const pkey = (p, i, k) => ((Math.round(p.getX(i) * k) + 65536) * 131072 + Math.round(p.getY(i) * k) + 65536) * 131072 + Math.round(p.getZ(i) * k) + 65536;
  async function b64(s) {
    const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0, u = new Uint8Array((s.length / 4) * 3 - pad), N = 262144;
    for (let i = 0, o = 0; i < s.length; i += N) {
      const bin = atob(s.substr(i, N));
      for (let k = 0; k < bin.length; k++) u[o++] = bin.charCodeAt(k);
      await breathe();
    }
    return u.buffer;
  }
  const parse = (buf) => new Promise((res, rej) => new T.GLTFLoader().parse(buf, '', res, rej));
  const scripts = {};
  const loadScript = (src) =>
    scripts[src] ||
    (scripts[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      // כשל רשת לא נשמר — הניסיון הבא טוען מחדש
      s.onerror = () => {
        delete scripts[src];
        s.remove();
        rej(new Error(src));
      };
      document.head.appendChild(s);
    }));

  // ================= אפיית הקליפים =================
  // לכל עצם: הסיבוב יחסית לאב, במערכת הצירים של הדמות ומול תנוחת המנוחה. הערכים לא תלויים בדמות
  let NAMES = null, PAR = null, IX = null, SREST = null, REST_DIR = null, CLIPS = null, SK = 1;
  const FPS = 30;
  async function bake(an) {
    const src = {}, root = an.scene;
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (o !== root && !/leaf|^root$|^armature/i.test(o.name) && (o.isBone || /_|^head$|^pelvis$/i.test(o.name))) src[o.name.toLowerCase()] = o; });
    NAMES = [];
    (function walk(o) { if (src[o.name.toLowerCase()] === o) NAMES.push(o.name.toLowerCase()); o.children.forEach(walk); })(root);
    IX = {};
    NAMES.forEach((n, i) => (IX[n] = i));
    PAR = NAMES.map((n) => (src[n].parent && IX[src[n].parent.name.toLowerCase()] !== undefined ? IX[src[n].parent.name.toLowerCase()] : -1));
    const N = NAMES.length, wp = (n) => src[n].getWorldPosition(new T.Vector3()), q = new T.Quaternion(), pos = new T.Vector3(), scl = new T.Vector3();
    SREST = {};
    REST_DIR = {};
    for (const n of NAMES) SREST[n] = wp(n);
    for (const n of NAMES) { const k = NAMES.find((m, i) => PAR[i] === IX[n]); if (k) REST_DIR[n] = [k, SREST[k].clone().sub(SREST[n]).normalize()]; }
    const inv = NAMES.map((n) => { src[n].matrixWorld.decompose(pos, q, scl); return q.clone().invert(); });
    SK = SREST.pelvis.y;
    CLIPS = {};
    const mixer = new T.AnimationMixer(root), D = new Float32Array(N * 4), t4 = new Float32Array(4);
    for (const c of an.animations) {
      const name = c.name.replace(/_Armature$/, ''), F = Math.max(2, Math.round(c.duration * FPS)), rot = new Float32Array(F * N * 4), pel = new Float32Array(F * 3), foot = [];
      const act = mixer.clipAction(c);
      act.play();
      for (let f = 0; f < F; f++) {
        act.time = (f / F) * c.duration;
        mixer.update(0);
        root.updateMatrixWorld(true);
        for (let i = 0; i < N; i++) {
          src[NAMES[i]].matrixWorld.decompose(pos, q, scl);
          q.multiply(inv[i]);
          D[i * 4] = q.x; D[i * 4 + 1] = q.y; D[i * 4 + 2] = q.z; D[i * 4 + 3] = q.w;
          const o = (f * N + i) * 4;
          if (PAR[i] < 0) rot.set([q.x, q.y, q.z, q.w], o);
          else { const p = PAR[i] * 4; t4[0] = -D[p]; t4[1] = -D[p + 1]; t4[2] = -D[p + 2]; t4[3] = D[p + 3]; qmul(rot, o, t4, 0, D, i * 4); }
          if (NAMES[i] === 'pelvis') pel.set([pos.x - SREST.pelvis.x, pos.y - SREST.pelvis.y, pos.z - SREST.pelvis.z], f * 3);
        }
        await breathe();
        foot.push([wp('ball_l').z, wp('ball_l').y, wp('ball_r').z, wp('ball_r').y]);
      }
      act.stop();
      // קליפ הליכה: מהירות הקרקע לפי כרית כף הרגל בזמן שהיא על הקרקע (כדי שלא תחליק), ורגע הנחת רגל שמאל
      const vs = [];
      let ph = 0, best = -1e9;
      for (const k of [0, 2]) {
        const mn = Math.min(...foot.map((e) => e[k + 1]));
        for (let f = 0; f < F; f++) { const a = foot[f], b = foot[(f + 1) % F]; if (a[k + 1] < mn + 0.012 && b[k + 1] < mn + 0.012) vs.push(((a[k] - b[k]) * F) / c.duration); }
      }
      vs.sort((a, b) => a - b);
      for (let f = 0; f < F; f++) if (foot[f][0] - foot[f][2] > best) { best = foot[f][0] - foot[f][2]; ph = f / F; }
      CLIPS[name] = { F, dur: c.duration, rot, pel, v0: vs.length ? vs[vs.length >> 1] / SK : 0, ph };
      await breathe(true);
    }
    mixer.stopAllAction();
  }
  const dataV = (name, ver) => (window.DATA_V && window.DATA_V[name]) || ver;
  let animsP = null;
  const anims = (ver) =>
    animsP ||
    (animsP = loadScript('data/shaliach.js?v=' + dataV('shaliach', ver))
      .then(() => b64(window.SHALIACH_ANIMS))
      .then((buf) => { window.SHALIACH_ANIMS = null; return parse(buf); })
      .then(bake)
      .catch((e) => {
        animsP = null;
        throw e;
      }));

  // מודל שנטען פעם אחת משמש את כל הדמויות שלובשות אותו; מרקמים זהים בין קבצים (עיניים, גבות, נעליים) נשמרים פעם אחת
  const models = {}, texPool = new Map();
  function shareTextures(gltf, buf) {
    const js = gltf.parser.json, dv = new Uint8Array(buf), jl = new DataView(buf).getUint32(12, true), off = 20 + jl + 8;
    const key = (t) => {
      const a = gltf.parser.associations.get(t);
      if (!a || a.textures === undefined) return null;
      const td = js.textures[a.textures], im = js.images[td.source !== undefined ? td.source : td.extensions.EXT_texture_webp.source], v = js.bufferViews[im.bufferView], o = off + (v.byteOffset || 0);
      let h = v.byteLength;
      for (let i = 0; i < v.byteLength; i += 97) h = (Math.imul(h, 31) + dv[o + i]) | 0;
      return v.byteLength + ':' + h;
    };
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      for (const s of ['map', 'normalMap']) {
        const t = o.material[s], k = t && key(t);
        if (!k) continue;
        if (!texPool.has(k)) texPool.set(k, t);
        else if (texPool.get(k) !== t) { t.dispose(); o.material[s] = texPool.get(k); }
      }
    });
  }
  function model(key, take) {
    return (
      models[key] ||
      (models[key] = (async () => {
        const buf = await b64(take());
        await breathe(true);
        const g = await parse(buf);
        shareTextures(g, buf);
        await breathe(true);
        return prepare(g, key);
      })().catch((e) => {
        delete models[key];
        throw e;
      }))
    );
  }

  // ================= עור, קפלים וצורות פנים (data/peopletex.js, נבנה ב־tools/peopletex.py) =================
  // בלי הקובץ הכול עובד כמו קודם: PT נשאר null והחומרים מקבלים מרקמים ניטרליים
  let PT = null, ptP = null;
  const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches), flatFab = new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  flatFab.needsUpdate = true;
  const uFab = { value: flatFab };
  async function picture(s, w) {
    const b = new Blob([await b64(s)], { type: 'image/webp' });
    if (!w && window.createImageBitmap) try { return await createImageBitmap(b); } catch (e) {}
    const im = new Image(), u = URL.createObjectURL(b);
    await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = u; });
    URL.revokeObjectURL(u);
    if (!w) return im;
    const c = document.createElement('canvas');
    c.width = c.height = w;
    c.getContext('2d', { willReadFrequently: true }).drawImage(im, 0, 0, w, w);
    return c;
  }
  const setup = (t) => { t.colorSpace = T.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
  const bytes = async (s) => new Uint8Array(await b64(s));
  const peopleTex = (ver) =>
    ptP ||
    (ptP = loadScript('data/peopletex.js?v=' + dataV('peopletex', ver)).then(async () => {
      const Q = window.PEOPLETEX, W = TOUCH ? 256 : 512, mix = new Uint8Array(W * W * 4).fill(255);
      for (let c = 0; c < 3; c++) {
        const d = (await picture(Q.cloth[c], W)).getContext('2d').getImageData(0, 0, W, W).data;
        for (let i = 0; i < mix.length; i += 4) mix[i + c] = d[i];
        await breathe(true);
      }
      uFab.value = setup(new T.DataTexture(mix, W, W, T.RGBAFormat));
      const nm = {}, skin = {};
      for (const k of ['02', '03', '04', '06']) { const d = Q['n' + k]; let t = null; nm[k] = () => t || (t = picture(d, TOUCH ? 512 : 0).then((im) => setup(new T.Texture(im)))); }
      // צורות פנים: לכל קואורדינטת uv — מקום בטבלת התזוזות
      const F = Q.face, uv = new Uint16Array((await bytes(F.uv)).buffer), at = new Map();
      for (let i = 0; i < F.n; i++) at.set(uv[i * 2] * 32768 + uv[i * 2 + 1], i);
      PT = { nm, ao: Q.ao, hair: Q.hair, raw: Q.skin, skin, face: { k: F.k, s: F.s, d: new Int8Array((await bytes(F.d)).buffer), at } };
      window.PEOPLETEX = null;
    }).catch((e) => { console.warn('peopletex', e); }));
  const hairT = {};
  // המרקם הקטן שהוחלף: התמונה המפוענחת שלו לא נחוצה יותר
  const gone = (t) => { if (t && t.image && t.image.close) t.image.close(); };
  // מרקם עור לפי שם (m1..m7, f1..f7): נטען בפעם הראשונה שמישהו צריך אותו
  const skinTex = (id) => {
    const r = PT && PT.raw[id];
    if (!r) return Promise.resolve(null);
    return PT.skin[id] || (PT.skin[id] = picture(r.d, TOUCH ? 512 : 0).then(async (im) => {
      const t = setup(new T.Texture(im));
      t.userData_up = true;
      if (G.renderer) { G.renderer.initTexture(t); await nextFrame(); }
      r.d = null;
      return (r.tex = t);
    }));
  };
  const skinKey = (n) => (/young.*female/.test(n) ? 'f1' : /old_?.*female/.test(n) && !/middle/.test(n) ? 'f6' : /female/.test(n) ? 'f4' : /middle/.test(n) ? 'm4' : /old/.test(n) ? 'm6' : /diffuse2/.test(n) ? 'm2' : 'm1');
  // גובה תזוזת הפנים לכל נקודה. w: משקל לכל צורה (‎-1..1)
  function faceRows(m) {
    return once(m, 'rows', () => {
      const F = PT.face, body = m.parts.find((p) => p.kind === 'body').geo, uv = body.attributes.uv, q = body.attributes.position, rows = new Map(), idx = [];
      const r0 = new Int32Array(uv.count).fill(-1);
      for (let i = 0; i < uv.count; i++) {
        const a = Math.round(uv.getX(i) * 16384), b = Math.round(uv.getY(i) * 16384);
        let k;
        for (let x = -1; x < 2 && k === undefined; x++) for (let y = -1; y < 2 && k === undefined; y++) k = F.at.get((a + x) * 32768 + b + y);
        if (k !== undefined) { r0[i] = k; idx.push(i); }
      }
      rows.set(body, r0);
      // זקן, שפם וגבות זזים עם הנקודה הקרובה ביותר בפנים
      for (const p of m.parts) {
        if (!/beard|mous|brow/.test(p.kind)) continue;
        const g = p.geo.attributes.position, r = new Int32Array(g.count).fill(-1);
        for (let i = 0; i < g.count; i++) {
          const x = g.getX(i), y = g.getY(i), z = g.getZ(i);
          let bd = 0.0016;
          for (const j of idx) { const dx = q.getX(j) - x, dy = q.getY(j) - y, dz = q.getZ(j) - z, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; r[i] = r0[j]; } }
        }
        rows.set(p.geo, r);
      }
      return rows;
    });
  }
  function faceWrite(m, geo, out, w) {
    const r = faceRows(m).get(geo), F = PT.face, n = F.k.length;
    out.fill(0);
    if (w) for (let i = 0; i < r.length; i++) {
      if (r[i] < 0) continue;
      let x = 0, y = 0, z = 0;
      for (let k = 0, o = r[i] * n * 3; k < n; k++, o += 3) { const a = (w[k] * F.s[k]) / 127; x += F.d[o] * a; y += F.d[o + 1] * a; z += F.d[o + 2] * a; }
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
    }
  }
  // לכל נקודה בבגד: aCl — המקום כשהזרועות תלויות לאורך הגוף (כדי שפסים וקפלים ילכו עם השרוול) וכמה הבד מתקפל שם;
  // aDet — צל פינות, ומרחק מהשפה הפתוחה (מכפלת, שרוול, צווארון)
  async function detail(m, key, bind, order) {
    const A = (PT && PT.ao[key]) || {}, v = new T.Vector3();
    for (const p of m.parts) {
      if (!/body|cloth|top|bottom|shoes|hair/.test(p.kind)) continue;
      await breathe(true);
      const q = p.geo.attributes.position, n = q.count, det = new Float32Array(n * 2).fill(1), s = A[p.name.split('.').pop()], a = s ? await bytes(s) : null;
      if (a && a.length === n) for (let i = 0; i < n; i++) det[i * 2] = a[i] / 255;
      // הגוף שמתחת לבגד נצבע בצבע הבגד — בלי צל, כדי שלא ייראה כפתח כהה
      if (p.kind === 'body') { const yn = m.RP[IX.neck_01 * 3 + 1] - (m.woman ? 0 : 0.07); for (let i = 0; i < n; i++) if (q.getY(i) < yn && Math.abs(q.getX(i)) < 0.2) det[i * 2] = 1; }
      if (/cloth|top|bottom/.test(p.kind)) {
        // שפה פתוחה: צלע ששייכת למשולש אחד בלבד
        const ix = p.geo.index.array, id = new Map(), rep = new Int32Array(n), edge = new Map(), pts = [];
        for (let i = 0; i < n; i++) { const k = pkey(q, i, 2e4); if (!id.has(k)) id.set(k, i); rep[i] = id.get(k); }
        for (let i = 0; i < ix.length; i += 3) for (let j = 0; j < 3; j++) { const x = rep[ix[i + j]], y = rep[ix[i + ((j + 1) % 3)]], k = x < y ? x * 65536 + y : y * 65536 + x; edge.set(k, (edge.get(k) || 0) + 1); }
        for (const [k, c] of edge) if (c === 1) { const x = Math.floor(k / 65536), y = k % 65536; for (let t = 0; t < 3; t++) pts.push(G.lerp(q.getX(x), q.getX(y), t / 3), G.lerp(q.getY(x), q.getY(y), t / 3), G.lerp(q.getZ(x), q.getZ(y), t / 3)); }
        // חולצות הנשים: רק צוואר, שרוולים ומכפלת. בחזית אין תפרים ואין צל פינות שמדגישים את הגוף
        if (m.woman && p.kind === 'top') {
          const u = (y) => (y - m.sole) / m.H;
          for (let j = pts.length - 3; j >= 0; j -= 3) if (Math.abs(pts[j]) < 0.2 && u(pts[j + 1]) > 0.6 && u(pts[j + 1]) < 0.815) pts.splice(j, 3);
          for (let i = 0; i < n; i++) if (Math.abs(q.getX(i)) < 0.2) det[i * 2] = Math.max(det[i * 2], 0.93);
        }
        if (/cloth/.test(p.kind) && !m.woman) {
          p.neck = pts.slice();
          // פתח הכפתורים של חולצה אמיתית אינו מכפלת
          for (let j = pts.length - 3; j >= 0; j -= 3) { const u = (pts[j + 1] - m.sole) / m.H; if (Math.abs(pts[j]) < 0.06 && pts[j + 2] > 0.02 && u > 0.57 && u < 0.81) pts.splice(j, 3); }
        }
        await breathe(true);
        for (let i = 0; i < n; i++) { let b = 0.04; const x = q.getX(i), y = q.getY(i), z = q.getZ(i); for (let j = 0; j < pts.length; j += 3) { const dx = pts[j] - x, dy = pts[j + 1] - y, dz = pts[j + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < b) b = d; } det[i * 2 + 1] = Math.sqrt(b); if (i % 400 === 0) await breathe(); }
        const cl = new Float32Array(n * 4), si = p.geo.attributes.skinIndex, sw = p.geo.attributes.skinWeight, H = m.H, g1 = (d, w) => Math.exp(-(d * d) / (w * w));
        const real = /suit0[2346]$/.test(p.name) && /cloth/.test(p.kind); // למכנסיים האלה יש מפת קפלים משלהם
        for (let i = 0; i < n; i++) {
          v.fromBufferAttribute(q, i);
          let w = 0;
          for (let c = 0; c < 4; c++) if (/^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/.test(order[si.getComponent(i, c)] || '')) w += sw.getComponent(i, c);
          const B = bind[v.x > 0 ? 'l' : 'r'], y0 = v.y, ax = v.x;
          let f;
          if (w > 0.01) {
            const e = v.distanceTo(B.el), sh = v.distanceTo(B.up), t = v.clone().sub(B.up).applyQuaternion(B.q).add(B.up);
            v.lerp(t, Math.min(1, w));
            f = G.lerp(0.35, 0.42 + 0.6 * g1(e, 0.085) + 0.35 * g1(sh - 0.06, 0.07) + 0.3 * g1(v.distanceTo(B.up) - B.len * 0.92, 0.06), Math.min(1, w));
          } else {
            const u = (y0 - m.sole) / H;
            f = p.kind === 'bottom' && m.woman ? 0.1 + 0.1 * (1 - u * 2) : u > 0.55 ? 0.26 + 0.5 * g1(u - 0.59, 0.05) + 0.35 * sm(0.09, 0.17, Math.abs(ax)) : 0.35 + 0.45 * g1(u - 0.285, 0.05) + 0.7 * g1(u - 0.05, 0.06) + 0.3 * g1(u - 0.46, 0.05);
            if (real && u < 0.55) f *= 0.35;
            if (m.woman && p.kind === 'top') f = 0.12 + 0.35 * g1(u - 0.6, 0.03);
          }
          if (/elegantsuit/.test(p.name)) f *= 0.34;
          cl[i * 4] = v.x; cl[i * 4 + 1] = v.y; cl[i * 4 + 2] = v.z; cl[i * 4 + 3] = f;
        }
        p.geo.setAttribute('aCl', new T.BufferAttribute(cl, 4));
        const nk = PT && /casualsuit(0[2346])$/.exec(p.name);
        if (nk && p.normalMap) { const t = await PT.nm[nk[1]](); gone(p.normalMap); p.normalMap = t; }
      }
      p.geo.setAttribute('aDet', new T.BufferAttribute(det, 2));
    }
    for (const p of m.parts) {
      const k = PT && p.kind === 'hair' && p.name.split('.').pop();
      if (!k || !PT.hair[k]) continue;
      const t = await (hairT[k] || (hairT[k] = picture(PT.hair[k], TOUCH ? 512 : 0).then((im) => setup(new T.Texture(im)))));
      t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
      gone(p.map);
      p.map = t;
      p.rel = true;
    }
    for (const p of m.parts) if (p.kind === 'body' && PT) { p.sk = skinKey((p.map && p.map.name) || ''); const t = await skinTex(p.sk); if (t) { gone(p.map); p.map = t; } }
  }

  // ================= הכנת מודל =================
  const kindOf = (n) =>
    /eyebrow/i.test(n) ? 'brow' : /eyelash/i.test(n) ? 'lash' : /moustache/i.test(n) ? 'mous' : /beard/i.test(n) ? 'beard' : /low-poly/i.test(n) ? 'eye'
      : /short0|bob0|ponytail|long0/i.test(n) ? 'hair' : /shoes/i.test(n) ? 'shoes' : /_top$/i.test(n) ? 'top' : /_bottom$/i.test(n) ? 'bottom' : /body$/i.test(n) ? 'body' : 'cloth';
  // בחולצות הנשים נשארו פיסות בד מנותקות על החזה — משאירים רק את הבגד עצמו (הגוף שמתחת נצבע בצבע החולצה)
  function mainPieces(geo) {
    const p = geo.attributes.position, ix = geo.index.array, id = new Map(), up = [], rep = new Int32Array(p.count);
    const find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    for (let i = 0; i < p.count; i++) {
      const k = pkey(p, i, 2e4);
      if (!id.has(k)) { id.set(k, up.length); up.push(up.length); }
      rep[i] = id.get(k);
    }
    for (let i = 0; i < ix.length; i += 3) { const a = find(rep[ix[i]]); up[find(rep[ix[i + 1]])] = a; up[find(rep[ix[i + 2]])] = a; }
    const n = new Map();
    for (let i = 0; i < ix.length; i += 3) { const r = find(rep[ix[i]]); n.set(r, (n.get(r) || 0) + 1); }
    const min = Math.max(...n.values()) * 0.12, out = [];
    for (let i = 0; i < ix.length; i += 3) if (n.get(find(rep[ix[i]])) >= min) out.push(ix[i], ix[i + 1], ix[i + 2]);
    geo.setIndex(out);
  }
  // נורמלים חלקים גם לאורך תפרי המרקם (קודקודים כפולים באותו מקום)
  function smoothNormals(geo) {
    geo.computeVertexNormals();
    const p = geo.attributes.position, n = geo.attributes.normal, m = new Map();
    const at = new Array(p.count);
    for (let i = 0; i < p.count; i++) { const k = pkey(p, i, 1e4); let a = m.get(k); if (!a) m.set(k, (a = [0, 0, 0])); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); at[i] = a; }
    for (let i = 0; i < p.count; i++) { const a = at[i], l = Math.hypot(a[0], a[1], a[2]) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  }
  function relaxNormals(geo, times, weight) {
    const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index.array, id = new Map(), rep = new Int32Array(p.count), P = [], M = [], nb = [];
    for (let i = 0; i < p.count; i++) { const k = pkey(p, i, 1e4); if (!id.has(k)) { id.set(k, P.length); P.push([p.getX(i), p.getY(i), p.getZ(i)]); M.push([n.getX(i), n.getY(i), n.getZ(i)]); nb.push(new Set()); } rep[i] = id.get(k); }
    for (let i = 0; i < ix.length; i += 3) for (let j = 0; j < 3; j++) { const a = rep[ix[i + j]], b = rep[ix[i + ((j + 1) % 3)]]; if (a !== b) { nb[a].add(b); nb[b].add(a); } }
    const w = P.map((v) => weight(v[0], v[1], v[2]));
    for (let k = 0; k < times; k++) for (let i = 0; i < M.length; i++) {
      if (w[i] < 0.01) continue;
      let x = 0, y = 0, z = 0;
      for (const j of nb[i]) { x += M[j][0]; y += M[j][1]; z += M[j][2]; }
      const c = nb[i].size || 1, q = w[i] * 0.8, a = M[i], l0 = a[0] + (x / c - a[0]) * q, l1 = a[1] + (y / c - a[1]) * q, l2 = a[2] + (z / c - a[2]) * q, l = Math.hypot(l0, l1, l2) || 1;
      M[i] = [l0 / l, l1 / l, l2 / l];
    }
    for (let i = 0; i < p.count; i++) if (w[rep[i]] >= 0.01) n.setXYZ(i, ...M[rep[i]]);
  }
  async function prepare(g, key) {
    await breathe(true);
    const root = g.scene, bones = {}, parts = [];
    let sk = null;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o.isBone) bones[o.name.toLowerCase()] = o;
      if (o.isSkinnedMesh) { sk = sk || o.skeleton; parts.push({ kind: kindOf(o.material.name), name: o.material.name, geo: o.geometry, map: o.material.map, normalMap: o.material.normalMap, color: o.material.color.clone() }); }
    });
    const N = NAMES.length, V = () => new T.Vector3(), wp = (n) => bones[n].getWorldPosition(V());
    const ankleBind = wp('foot_l').y, bind = {};
    // הזרוע כפי שהיא שמורה ברשת, והסיבוב שמוריד אותה לצד הגוף
    for (const s of ['l', 'r']) { const up = wp('upperarm_' + s), h = wp('hand_' + s), d = h.clone().sub(up), len = d.length(); bind[s] = { up, el: wp('lowerarm_' + s), len, q: new T.Quaternion().setFromUnitVectors(d.divideScalar(len), V().set(s === 'l' ? 0.08 : -0.08, -1, 0).normalize()) }; }
    // יישור הגפיים לתנוחת המנוחה של האנימציות (עמוד השדרה, הראש וכפות הרגליים נשארים ביציבה של הדמות)
    for (const n of NAMES) {
      if (/^(pelvis|spine_|neck|head|foot|ball)/.test(n) || !REST_DIR[n]) continue;
      const d = bones[n], kid = /^hand/.test(n) ? 'middle_01' + n.slice(-2) : REST_DIR[n][0];
      if (!bones[kid]) continue;
      const to = /^hand/.test(n) ? SREST[kid].clone().sub(SREST[n]).normalize() : REST_DIR[n][1];
      const w = d.getWorldQuaternion(new T.Quaternion()).premultiply(new T.Quaternion().setFromUnitVectors(wp(kid).sub(wp(n)).normalize(), to));
      d.quaternion.copy(d.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(w));
      d.updateMatrixWorld(true);
    }
    for (const s of ['l', 'r']) {
      // כף הרגל שטוחה כמו במודל, אחרי שהשוק הסתובב
      const f = bones['foot_' + s], inv = sk.boneInverses[sk.bones.indexOf(f)].clone().invert(), q = new T.Quaternion(), a = V(), b = V();
      inv.decompose(a, q, b);
      f.quaternion.copy(f.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q));
      f.updateMatrixWorld(true);
    }
    const RP = new Float32Array(N * 3), OFF = new Float32Array(N * 3), order = sk.bones.map((b) => IX[b.name.toLowerCase()]);
    NAMES.forEach((n, i) => { const p = wp(n); RP.set([p.x, p.y, p.z], i * 3); });
    for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) OFF[i * 3 + c] = RP[i * 3 + c] - (PAR[i] < 0 ? 0 : RP[PAR[i] * 3 + c]);
    // C: מצב הצמדה -> מנוחה סביב העצם. עצמות שאין להן אנימציה (שורש) נצמדות לאגן
    const C = sk.bones.map((b, i) => {
      const o = order[i] === undefined ? 0 : order[i];
      return new T.Matrix4().makeTranslation(-RP[o * 3], -RP[o * 3 + 1], -RP[o * 3 + 2]).multiply(b.matrixWorld).multiply(sk.boneInverses[i]).elements.slice();
    });
    const by = (k) => parts.filter((p) => p.kind === k), body = by('body')[0].geo, eyeG = by('eye')[0].geo.attributes.position, bp = body.attributes.position, uv = body.attributes.uv;
    await breathe(true);
    // ---------- פנים: עיניים, פה וציר הלסת, לפי הרשת עצמה ----------
    const eb = new T.Box3();
    for (let i = 0; i < eyeG.count; i++) if (eyeG.getX(i) > 0) eb.expandByPoint(V().fromBufferAttribute(eyeG, i));
    const eye = eb.getCenter(V()), R = (eb.max.y - eb.min.y) / 2;
    eye.z = eb.max.z - R;
    let mu = null, ml = null, du = 1e9, dl = 1e9;
    for (let i = 0; i < bp.count; i++) {
      const u = uv.getX(i), v = uv.getY(i) - 0.5168, a = Math.hypot(u - 0.9066, v), b = Math.hypot(u - 0.9116, v);
      if (a < du) { du = a; mu = V().fromBufferAttribute(bp, i); }
      if (b < dl) { dl = b; ml = V().fromBufferAttribute(bp, i); }
    }
    const mouthY = (mu.y + ml.y) / 2, mouthZ = (mu.z + ml.z) / 2, hingeY = eye.y - 0.028, hingeZ = eye.z - 0.075, faceH = eye.y - mouthY;
    for (const p of parts) {
      if (!/body|beard|mous|lash/.test(p.kind)) continue;
      await breathe();
      const q = p.geo.attributes.position, f = new Float32Array(q.count * 3), u = p.geo.attributes.uv;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i), y = q.getY(i), z = q.getZ(i), ax = Math.abs(x);
        if (y < mouthY - 0.14 || z < hingeZ - 0.01 || ax > 0.1) continue;
        // לסת: מתחת לקו השפתיים, דועכת אל האוזן ואל הצוואר
        const below = mouthY - y, front = sm(hingeZ, hingeZ + 0.055, z);
        let j = 0;
        if (p.kind === 'body') {
          const lower = Math.abs(u.getY(i) - 0.5168) < 0.045 && ax < 0.034 && Math.abs(below) < 0.012 ? (u.getX(i) > 0.9086 ? 1 : 0) : sm(-0.002, 0.004, below);
          j = lower * front * (1 - sm(0.045, 0.085, below)) * Math.max(1 - sm(0.012, 0.032, ax), sm(0.004, 0.026, below));
        } else if (p.kind === 'beard') j = sm(0.0, 0.012, below) * front * Math.max(1 - sm(0.012, 0.032, ax), sm(0.004, 0.026, below));
        f[i * 3] = j;
        if (p.kind === 'body' && ax < 0.034 && u.getY(i) > 0.89 && Math.abs(below) < 0.05 && z < mouthZ) f[i * 3 + 2] = 1;
        // עפעף עליון: זווית סביב מרכז גלגל העין
        const dx = ax - eye.x, dy = y - eye.y, dz = z - eye.z, r = Math.hypot(dx, dy, dz), th = Math.atan2(dy, dz);
        if (p.kind === 'lash') f[i * 3 + 1] = dy > -0.001 ? 1 : 0;
        else if (p.kind === 'body' && r < R * 1.55 && dz > 0 && th > 0) f[i * 3 + 1] = (1 - sm(0.75, 1.35, th)) * (1 - sm(1.2, 1.5, r / R));
      }
      p.geo.setAttribute('aFace', new T.BufferAttribute(f, 3));
    }
    // גבות: הקצה הפנימי עולה מעט — מבט נינוח במקום כועס
    for (const p of by('brow')) {
      const q = p.geo.attributes.position;
      let mx = 0;
      for (let i = 0; i < q.count; i++) mx = Math.max(mx, Math.abs(q.getX(i)));
      for (let i = 0; i < q.count; i++) { const t = Math.abs(q.getX(i)) / mx; q.setY(i, q.getY(i) + 0.0026 * (1 - t) * (1 - t) - 0.0012 * t); }
    }
    let belt = 0;
    const woman = by('top').length && by('bottom').length && /^(w_|maya)/.test(by('top')[0].name);
    if (woman) {
      await breathe(true);
      mainPieces(by('top')[0].geo);
      await breathe(true);
      // לבוש צנוע ורפוי: חזית החולצה ישרה מעצם הבריח עד המותן, בלי הדגשה של הגוף
      const tg = by('top')[0].geo, tp = tg.attributes.position, yn = RP[IX.neck_01 * 3 + 1] - 0.03, yw = RP[IX.spine_01 * 3 + 1] + 0.01;
      let zn = -1, zw = -1;
      for (let i = 0; i < tp.count; i++) {
        const y = tp.getY(i), ax = Math.abs(tp.getX(i));
        if (ax < 0.05 && Math.abs(y - yn + 0.035) < 0.02) zn = Math.max(zn, tp.getZ(i));
        if (ax < 0.05 && Math.abs(y - yw) < 0.025) zw = Math.max(zw, tp.getZ(i));
      }
      const flat = (q, body) => {
        for (let i = 0; i < q.count; i++) {
          const x = q.getX(i), y = q.getY(i), z = q.getZ(i), ax = Math.abs(x), t = (yn - y) / (yn - yw);
          if (t < 0 || t > 1.35 || ax > 0.2) continue;
          const c = Math.min(1, t), lim = G.lerp(zn, zw, c) + 0.030 * Math.sin(c * Math.PI) - Math.max(0, ax - 0.05) * 0.34, side = (1 - sm(0.125, 0.195, ax)) * sm(0.0, 0.05, z) * (1 - sm(1.1, 1.35, t));
          // משטח חלק אחד מהצוואר למותן: גם הבליטה וגם השקע שמתחתיה נעלמים
          if (body) { if (z > 0) q.setZ(i, Math.min(z - 0.026 * side, G.lerp(z, lim - 0.032, side))); }
          else q.setZ(i, G.lerp(z, lim, side));
          // רפוי במותן
          if (!body) { const k = 1 + 0.13 * Math.exp(-Math.pow((t - 0.95) / 0.3, 2)); q.setX(i, q.getX(i) * k); q.setZ(i, 0.03 + (q.getZ(i) - 0.03) * k); }
        }
      };
      flat(tp, false);
      flat(bp, true);
      await breathe(true);
      smoothNormals(tg);
      // ההצללה בחזית חלקה: כל נורמל הוא ממוצע של שכניו, בלי קפלים שמדגישים את הגוף
      relaxNormals(tg, 16, (x, y, z) => { const t = (yn - y) / (yn - yw); return sm(0.0, 0.14, t) * (1 - sm(1.05, 1.35, t)) * (1 - sm(0.17, 0.23, Math.abs(x))) * sm(-0.02, 0.03, z); });
      await breathe(true);
      // החצאית: המותן נצמד לחולצה, והגזרה ישרה יותר
      const q = by('bottom')[0].geo.attributes.position;
      let top = -1e9, bot = 1e9;
      for (let i = 0; i < q.count; i++) { top = Math.max(top, q.getY(i)); bot = Math.min(bot, q.getY(i)); }
      for (let i = 0; i < q.count; i++) {
        const t = (top - q.getY(i)) / (top - bot), k = t < 0.12 ? G.lerp(0.98, 0.95, t / 0.12) : G.lerp(0.95, 0.78, sm(0.12, 0.45, t)) + 0.06 * sm(0.6, 1, t);
        q.setX(i, q.getX(i) * k);
        q.setZ(i, 0.02 + (q.getZ(i) - 0.02) * (k + 0.04));
      }
      smoothNormals(by('bottom')[0].geo);
      belt = top - 0.002;
    }
    await breathe(true);
    // סוליה: גובה הקרסול מעל הקרקע
    let sole = 1e9, toe = -1e9, heel = 1e9;
    for (const p of by('shoes')) { const q = p.geo.attributes.position; for (let i = 0; i < q.count; i++) { sole = Math.min(sole, q.getY(i)); toe = Math.max(toe, q.getZ(i)); heel = Math.min(heel, q.getZ(i)); } }
    await breathe(true);
    // נקודות הראש (גולגולת ושיער) — לכובע, לכיפה ולמשקפיים
    const headPts = [], skull = [];
    for (const p of parts) if (p.kind === 'body' || p.kind === 'hair') { const q = p.geo.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > eye.y - 0.03) { const v = V().fromBufferAttribute(q, i); headPts.push(v); if (p.kind === 'body') skull.push(v); } }
    const sphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.75);
    for (const p of parts) p.geo.boundingSphere = sphere;
    const M = { parts, RP, OFF, C, order, eye, R, mouthY, mouthZ, hingeY, hingeZ, faceH, ankle: ankleBind - sole, toe, heel, headPts, skull, woman, belt, H: Math.max(...headPts.map((p) => p.y)) - sole, sole };
    await detail(M, key, bind, sk.bones.map((b) => b.name.toLowerCase()));
    return M;
  }

  // ================= חומרים =================
  // למברט עם תוספות: עור רך ומעט מבריק, בד עם ברק עדין בשוליים (חליפה שחורה לא ״נבלעת״), שיער ולבד.
  const SU = G.STREET ? G.STREET.U : { uHor: { value: new T.Color(0xd8ecf8) }, uTop: { value: new T.Color(0x5fa8e0) }, uSunV: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color(0xffffff) } };
  const VERT = `
    #ifdef HAS_FACE
    attribute vec3 aFace;
    #endif
    #ifdef HAS_CL
    attribute vec4 aCl;
    #endif
    #ifdef HAS_DET
    attribute vec2 aDet;
    #endif
    #ifdef HAS_MO
    attribute vec3 aMo;
    #endif
    varying float vIn; varying vec4 vCl; varying vec2 vDt; varying vec3 vBn;
    uniform vec4 uEye, uJaw, uFace; uniform vec3 uSunV; varying vec3 vB;
    vec2 rotYZ(vec2 p, float a) { float s = sin(a), c = cos(a); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
  `;
  const VBODY = `
    vB = position; vIn = 0.0; vCl = vec4(position, 0.2); vDt = vec2(1.0, 0.2); vBn = normal;
    #ifdef HAS_CL
    vCl = aCl;
    #endif
    #ifdef HAS_DET
    vDt = aDet;
    #endif
    #ifdef HAS_MO
    transformed += aMo;
    #endif
    #ifdef HAS_FACE
    vIn = aFace.z;
    if (aFace.x > 0.0) transformed.yz = uJaw.xy + rotYZ(transformed.yz - uJaw.xy, uFace.x * aFace.x);
    if (aFace.y > 0.0) {
      vec3 c = vec3(position.x > 0.0 ? uEye.x : -uEye.x, uEye.y, uEye.z), d = transformed - c;
      d.yz = rotYZ(d.yz, uFace.y * aFace.y);
      float l = length(d); d *= max(l, uEye.w * mix(1.0, 1.06, smoothstep(0.1, 0.5, uFace.y))) / l;
      transformed = c + d;
    }
    #endif
    #ifdef IS_BROW
    transformed.y += uJaw.z;
    #endif
    #ifdef IS_EYE
    { vec3 c = vec3(position.x > 0.0 ? uEye.x : -uEye.x, uEye.y, uEye.z), d = transformed - c;
      d.yz = rotYZ(d.yz, uFace.w); float s = sin(uFace.z), k = cos(uFace.z); d.xz = vec2(d.x * k + d.z * s, d.z * k - d.x * s); transformed = c + d; }
    #endif
  `;
  const FHEAD = `
    uniform vec3 uHor, uSunV, uSunC, uTone, uDecA, uDecB; uniform vec4 uCut, uDec, uEye; varying vec3 vB; varying float vIn; varying vec4 vCl; varying vec2 vDt; varying vec3 vBn;
    uniform sampler2D uFab; uniform vec4 uPat, uSty; uniform vec3 uPatC; uniform vec2 uHt;
    float hh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float nn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
  `;
  // בד: קפלים אמיתיים (גובה), סריגה וארג, דוגמה, מכפלות, כפתורים וצווארון. uPat: סוג, צפיפות, עוצמה, סריגה; uSty: כפתורים, שולי צוואר, חוזק הקפלים, היסט
  const FABFN = `
    vec2 fabW(vec3 n) { vec2 w = pow(abs(n.xz), vec2(3.0)) + 1e-4; return w / (w.x + w.y); }
    float fabH(vec3 p, vec2 w) { vec2 o = vec2(uSty.w, uSty.w * 1.7); return texture2D(uFab, p.zy * 1.3 + o).x * w.x + texture2D(uFab, p.xy * 1.3 + o).x * w.y; }
    float aaStep(float e, float x) { float f = fwidth(x) * 0.7 + 1e-5; return smoothstep(e - f, e + f, x); }
  `;
  const FABC = `
    if (uPat.x < -1.0) discard;
    vec2 fbW = fabW(vBn); float fbU = (vCl.y - uHt.x) / uHt.y, fbA = vCl.w * uSty.z;
    { vec2 q = vec2(fbW.x > 0.5 ? vCl.z + 0.31 : vCl.x, vCl.y); float pt = 0.0; vec3 pc = uPatC;
      if (uPat.x > 0.5 && uPat.x < 1.5) { float a = abs(fract(q.y * uPat.y) - 0.5); pt = 1.0 - aaStep(0.25, a); }
      else if (uPat.x > 1.5 && uPat.x < 2.5) { vec2 a = abs(fract(q * uPat.y) - 0.5); float u = 1.0 - aaStep(0.24, a.x), v = 1.0 - aaStep(0.24, a.y); pt = 0.5 * u + 0.5 * v; pt = mix(pt, 1.0, (1.0 - aaStep(0.025, abs(a.x - 0.37))) * 0.35 + (1.0 - aaStep(0.025, abs(a.y - 0.37))) * 0.35); }
      else if (uPat.x > 2.5 && uPat.x < 3.5) { float a = abs(fract(q.x * uPat.y) - 0.5); pt = 1.0 - aaStep(0.09, a); }
      else if (uPat.x > 3.5 && uPat.x < 4.5) {
        vec2 g = q * uPat.y; g.x += 0.5 * floor(mod(g.y, 2.0)); vec2 i = floor(g), f = fract(g) - 0.5; f -= (vec2(hh(i), hh(i + 7.3)) - 0.5) * 0.4;
        float r = length(f), an = atan(f.y, f.x), sz = 0.20 + 0.14 * hh(i + 3.1), pe = sz * (0.72 + 0.28 * cos(an * 5.0 + 6.0 * hh(i)));
        pt = 1.0 - aaStep(0.0, r - pe); pc = mix(pc, pc * vec3(1.15, 0.72, 0.62) + 0.04, step(0.5, hh(i + 1.7))); pc = mix(vec3(0.93, 0.82, 0.45), pc, aaStep(sz * 0.26, r));
      } else if (uPat.x > 4.5) pt = aaStep(uPat.y, fbU);
      diffuseColor.rgb = mix(diffuseColor.rgb, pc, pt * uPat.z); }
    { // סריגה או ארג מצולמים, ועומק הקפלים
      vec2 kx = fbW.x > 0.5 ? vCl.zy : vCl.xy; float kn = texture2D(uFab, kx * 3.1).y, wv = texture2D(uFab, kx * 2.3).z, fh = fabH(vCl.xyz, fbW);
      diffuseColor.rgb *= mix(1.0 + 0.30 * (wv - 0.5), 0.62 + 0.76 * kn, uPat.w);
      diffuseColor.rgb *= 1.0 + 0.30 * fbA * (fh - 0.55);
      // תפר כפול ליד השפה, ושפה מוצללת
      float e = vDt.y; diffuseColor.rgb *= 1.0 - 0.16 * smoothstep(0.0022, 0.0006, abs(e - 0.0095)) - 0.28 * smoothstep(0.005, 0.0, e);
      // שולי צוואר סרוגים
      float nk = uSty.y * smoothstep(0.0125, 0.011, e) * step(0.76, fbU) * smoothstep(0.17, 0.13, abs(vCl.x));
      diffuseColor.rgb *= 1.0 - nk * (0.10 + 0.10 * sin(atan(vCl.x, vCl.z - 0.02) * 150.0) * (1.0 - smoothstep(0.02, 0.06, fwidth(vCl.x) * 20.0)));
      if (uSty.x > 0.5) { float fr = step(0.0, vCl.z) * step(0.5, fbW.y), a = abs(vCl.x - 0.002);
        diffuseColor.rgb *= 1.0 - fr * (0.30 * smoothstep(0.0022, 0.0008, abs(a - 0.016)) - 0.05 * step(a, 0.016));
        float by = (fract(fbU * 21.0) - 0.5) / 21.0 * uHt.y, bd = length(vec2(vCl.x - 0.002, by));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.89, 0.85) * (0.75 + 0.25 * smoothstep(0.001, 0.003, bd)), fr * smoothstep(0.0062, 0.0052, bd));
        diffuseColor.rgb *= 1.0 - 0.3 * fr * smoothstep(0.0022, 0.0, abs(bd - 0.0068)); } }
  `;
  // תבליט לפי הפרש גובה בין נקודות שכנות על המסך — עובד גם כשהבד מתכופף עם הגוף
  // בטלפון: קפלים בלבד, בלי תבליט לכל עין בסריגה
  const BUMP = (TOUCH ? '' : '#define KNIT_BUMP\n') + `
    { vec3 dx = dFdx(vCl.xyz), dy = dFdy(vCl.xyz), sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1), h0 = fabH(vCl.xyz, fbW), am = 0.036 * fbA;
      float hx = (fabH(vCl.xyz + dx, fbW) - h0) * am, hy = (fabH(vCl.xyz + dy, fbW) - h0) * am;
      #ifdef KNIT_BUMP
      vec2 kd = fbW.x > 0.5 ? vCl.zy : vCl.xy, kex = fbW.x > 0.5 ? dx.zy : dx.xy, key = fbW.x > 0.5 ? dy.zy : dy.xy; float k0 = texture2D(uFab, kd * 3.1).y, ak = 0.0022 * uPat.w;
      hx += (texture2D(uFab, (kd + kex) * 3.1).y - k0) * ak; hy += (texture2D(uFab, (kd + key) * 3.1).y - k0) * ak;
      #endif
      normal = normalize(abs(dt) * normal - (dt < 0.0 ? -1.0 : 1.0) * (hx * r1 + hy * r2)); }
  `;
  const COL = {
    skin: `
      { float f = smoothstep(uEye.y - 0.16, uEye.y - 0.12, vB.y), l = dot(diffuseColor.rgb, vec3(0.33));
        // לחיים, אף ואוזניים חמים מעט
        vec2 ck = vec2(abs(vB.x) - 0.04, vB.y - uEye.y + 0.04);
        diffuseColor.rgb *= 1.0 + f * (vec3(0.05, -0.035, -0.03) * (1.0 - smoothstep(0.2, 1.0, length(ck / vec2(0.03, 0.028)))) + vec3(0.05, -0.04, -0.03) * smoothstep(0.066, 0.078, abs(vB.x)));
        // מתחת למטפחת: הרקות מכוסות (כיסוי פנימי בגוון כהה של המטפחת)
        if (uCut.w < 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, uTone * 0.8, smoothstep(0.0, 0.004, vB.y - uEye.y - 0.004 + 0.55 * min(0.0, vB.z - uEye.z + 0.045)) * smoothstep(-0.040, -0.044, vB.z - uEye.z + 0.25 * max(0.0, vB.y - uEye.y - 0.02)) * smoothstep(0.0765, 0.0745, abs(vB.x)));
        // פנים הפה חשוך
        diffuseColor.rgb *= mix(1.0, 0.28, smoothstep(0.3, 1.0, vIn));
        // בגד מתחת לפתח הצוואר וגרביונים: שום עור לא נראה מתחת לבגדים
        if (uDec.x > 0.0 && abs(vB.x) < 0.24 * uDec.y) { float a = smoothstep(uDec.x + 0.002, uDec.x - 0.002, vB.y); diffuseColor.rgb = mix(diffuseColor.rgb, vB.y < uDec.x * 0.62 ? uDecB : uDecA, a); } }`,
    cloth: `
      { float l = dot(diffuseColor.rgb, vec3(0.33));
        // מבפנים (צווארון פתוח, גוף ראשון) הבד מוצל
        if (!gl_FrontFacing) diffuseColor.rgb *= 0.45;
        vec2 w = vB.xy * 1500.0 + vB.zz * 1100.0; float fw = fwidth(w.x) + fwidth(w.y);
        float weave = (sin(w.x + w.y) * sin(w.x - w.y)) * (1.0 - smoothstep(0.8, 2.6, fw));
        diffuseColor.rgb *= 1.0 + 0.06 * weave;
        diffuseColor.rgb *= 0.95 + 0.10 * nn(vB.xy * 9.0 + vB.z * 7.0);
        // שחור אמיתי של בד אינו אפס
        diffuseColor.rgb += (1.0 - smoothstep(0.02, 0.22, l)) * vec3(0.036, 0.038, 0.045);
        // שאריות העניבה שהוסרה מהדגם — חלק מצווארון החולצה
        if (uDec.x < -0.5) { float k = smoothstep(0.045, 0.036, abs(vB.x)) * step(0.0, vB.z) * smoothstep(uJaw0 - 0.115, uJaw0 - 0.10, vB.y) * smoothstep(0.35, 0.2, l); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.93, 0.92), k); }
        // שולי החולצה נבלעים בחצאית — קו מותן ישר
        if (uDec.x > 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, uDecA + 0.02, smoothstep(uDec.y + 0.001, uDec.y - 0.001, vB.y));
        // סינר ורצועות תיק מצוירים על הבגד עצמו — לא חודרים את הגוף
        if (uDec.x > 0.5 && uDec.x < 1.5) { float fr = smoothstep(0.0, 0.03, vB.z), y = (vB.y - uCut.z) / uDec.y;
          float hw = mix(0.155, 0.085, smoothstep(0.66, 0.74, y)) * uDec.z, e = 0.004;
          float ap = smoothstep(hw + e, hw - e, abs(vB.x)) * smoothstep(0.36, 0.365, y) * smoothstep(0.80, 0.795, y) * fr;
          float st = smoothstep(0.012, 0.009, abs(abs(vB.x) - mix(0.085, 0.06, smoothstep(0.8, 0.86, y)) * uDec.z)) * step(0.79, y) * fr;
          float ed = smoothstep(hw - 0.012, hw - 0.009, abs(vB.x)) * 0.25 + smoothstep(0.004, 0.0, abs(abs(vB.x) - 0.05) ) * smoothstep(0.012, 0.0, abs(y - 0.55)) * 0.3;
          diffuseColor.rgb = mix(diffuseColor.rgb, uDecA * (0.94 + 0.08 * weave) * (1.0 - ed), max(ap, st)); }
        if (uDec.w > 0.5) { float y = (vB.y - uCut.z) / uDec.y, st = smoothstep(0.021, 0.018, abs(abs(vB.x) - 0.105 * uDec.z - 1.1 * max(0.0, 0.73 - y) * step(0.0, vB.z))) * smoothstep(0.60, 0.61, y) * step(y, 0.9);
          diffuseColor.rgb = mix(diffuseColor.rgb, uDecB * 0.8 * (1.0 + 0.2 * weave), st); } }`,
    skirt: `
      { float a = atan(vB.x, vB.z - 0.02), t = smoothstep(1.05, 0.5, (vB.y - uCut.z) / uDec.y * 1.8);
        float pl = sin(a * 15.0 + 1.2 * sin(a * 4.0)); diffuseColor.rgb *= 1.0 + 0.13 * pl * t;
        vec2 w = vec2(a * 260.0, vB.y * 520.0); float fw = fwidth(w.x) + fwidth(w.y);
        diffuseColor.rgb *= 1.0 + 0.08 * sin(w.x) * sin(w.y) * (1.0 - smoothstep(0.6, 2.2, fw));
        diffuseColor.rgb += (1.0 - smoothstep(0.02, 0.2, dot(diffuseColor.rgb, vec3(0.33)))) * vec3(0.022, 0.024, 0.03); }`,
    hair: `
      #ifdef HAIR_REL
      { float l = diffuseColor.g / max(diffuse.g, 0.02); diffuseColor.rgb = diffuse * exp2((l - 0.5) * 3.4) * 1.02 + 0.010 + 0.05 * max(l - 0.55, 0.0); }
      #else
      { float l = dot(diffuseColor.rgb / max(diffuse, vec3(0.02)), vec3(0.33)); diffuseColor.rgb = diffuse * mix(0.62, 1.35, smoothstep(0.02, 0.55, l)) + 0.012; }
      #endif
      `,
    eye: `
      { vec2 d = vec2(abs(vB.x) - uEye.x, vB.y - uEye.y) / uEye.w; float r = length(d);
        diffuseColor.rgb = mix(diffuseColor.rgb, uTone, (1.0 - smoothstep(0.40, 0.44, r)) * smoothstep(0.17, 0.21, r) * 0.7);
        diffuseColor.rgb *= vec3(0.92, 0.90, 0.88) * (1.0 - 0.45 * smoothstep(0.05, 0.62, d.y)); }`,
    acc: '',
  };
  const TAIL = {
    skin: `
      { float nl = dot(wN, uSunV);
        // האור חודר מעט לעור: שוליים אדמדמים במעבר לצל, וברק עדין
        gl_FragColor.rgb += diffuseColor.rgb * vec3(0.09, 0.026, 0.014) * smoothstep(-0.45, 0.05, nl) * (1.0 - smoothstep(0.05, 0.55, nl)) * uSunC;
        vec3 hv = normalize(uSunV + wV); gl_FragColor.rgb += uSunC * 0.05 * pow(max(dot(wN, hv), 0.0), 22.0) * smoothstep(0.0, 0.3, nl);
        gl_FragColor.rgb += diffuseColor.rgb * uHor * 0.16 * pow(1.0 - nv, 2.5); }`,
    cloth: `
      { float up = 0.45 + 0.55 * wN.y; gl_FragColor.rgb += uHor * (0.055 * up + 0.012) * pow(1.0 - nv, 2.2);
        gl_FragColor.rgb += diffuseColor.rgb * 0.05 + vec3(0.010, 0.011, 0.015) * (0.35 + pow(1.0 - nv, 2.0) * 1.6);
        gl_FragColor.rgb += (uHor * 0.10 + uSunC * 0.10 * max(dot(wN, uSunV), 0.0)) * diffuseColor.rgb * pow(1.0 - nv, 1.5); }`,
    hair: `
      { vec3 t = normalize(vec3(0.0, 1.0, 0.0) - wN * wN.y + 1e-4), hv = normalize(uSunV + wV); float th = dot(t, hv);
        gl_FragColor.rgb += (uSunC * 0.35 * pow(max(1.0 - th * th, 0.0), 24.0) * max(dot(wN, uSunV) + 0.2, 0.0) + uHor * 0.10 * pow(1.0 - nv, 2.0)) * (diffuseColor.rgb + 0.05); }`,
    eye: `
      { vec3 rf = reflect(-wV, wN); float hl = smoothstep(0.955, 0.985, dot(rf, normalize(vec3(uSunV.x * 0.5, 0.75, uSunV.z * 0.5) + wV * 0.9)));
        gl_FragColor.rgb += (uHor * 0.5 + 0.12) * hl; }`,
    acc: `gl_FragColor.rgb += (uHor * 0.05 * (0.5 + 0.5 * wN.y) + 0.02) * pow(1.0 - nv, 2.4) + 0.004;`,
  };
  COL.shoes = '{ float l = dot(diffuseColor.rgb, vec3(0.4, 0.4, 0.2)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l * 1.15, l * 1.02, l * 0.95), uDec.x) + 0.012; }';
  TAIL.skirt = TAIL.shoes = TAIL.cloth;
  const white1 = (() => { const t = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })();
  // ערכי ברירת מחדל: בלי דוגמה, קפלים רגילים
  const PAT0 = () => ({ uPat: { value: new T.Vector4(0, 1, 0, 0) }, uSty: { value: new T.Vector4(0, 0, 1, 0) }, uPatC: { value: new T.Color(0xe0e0e0) } });
  function mat(kind, U, o) {
    const m = new T.MeshLambertMaterial({ color: o.color !== undefined ? o.color : 0xffffff, map: o.map === undefined ? white1 : o.map, normalMap: o.normalMap || null, side: o.side || T.FrontSide, vertexColors: !!o.vc, alphaTest: o.alpha || 0 });
    const uni = Object.assign({ uTone: { value: new T.Color(o.tone || 0x6b4a2c) }, uDec: { value: o.dec || new T.Vector4() }, uDecA: { value: new T.Color(o.decA || 0) }, uDecB: { value: new T.Color(o.decB || 0) } }, PAT0(), U);
    const fab = kind === 'cloth' || kind === 'skirt';
    m.userData.uni = uni;
    m.userData.kind = kind;
    m.userData.brow = !!o.brow;
    m.userData.lash = kind === 'hair' && o.color === 0x17110d;
    const cut = o.cut || 'none', def = (o.face ? '#define HAS_FACE\n' : '') + (kind === 'eye' ? '#define IS_EYE\n' : '') + (o.brow ? '#define IS_BROW\n' : '') + (o.cl ? '#define HAS_CL\n' : '') + (o.det ? '#define HAS_DET\n' : '') + (o.mo ? '#define HAS_MO\n' : '') + (o.rel ? '#define HAIR_REL\n' : '');
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni, { uHor: SU.uHor, uSunV: SU.uSunV, uSunC: SU.uSunC, uFab });
      sh.vertexShader = def + VERT + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VBODY)
        // הצל שנופל על הדמות נדגם מעט לכיוון השמש: מוצלת כשעומדים בצל בית, בלי כתמים של הצל העצמי
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition.xyz += uSunV * 2.1;\n#endif');
      // uCut: x — מה מעל הצוואר מוסתר (גוף ראשון), y — הכול מוסתר (הצל נשאר), w — קו השיער מתחת לכובע
      const hide = o.head || /^(hair|eye)$/.test(kind) ? 'if (uCut.x > 0.5) discard;\n' : 'if (uCut.y > 0.5 || (uCut.x > 0.5 && vB.y > uJaw0 - 0.10 && abs(vB.x) < 0.13)) discard;\n';
      const slv = kind === 'cloth' && !o.head ? 'if (uSlvP.w > 0.0) { vec3 sv = vB - uSlvP.xyz; float sl = dot(sv, uSlvD.xyz); if (sl > 0.0 && length(sv - uSlvD.xyz * sl) < uSlvP.w + sl * 0.12) discard; }\n' : '';
      const trim = cut === 'hat' ? 'if (vB.y > uCut.w + (uEye.z - 0.05 - vB.z) * -0.12) discard;\n' : cut === 'neat' || cut === 'crop' ? 'if ((vB.z > uEye.z - 0.05 && abs(vB.x) < 0.078 && vB.y < uEye.y + ' + (cut === 'crop' ? '0.050' : '0.036') + ' + 0.006 * sin(vB.x * 190.0) + 0.004 * sin(vB.x * 470.0)) || (vB.y < uEye.y - ' + (cut === 'crop' ? '0.004' : '0.034') + ' - 0.004 * sin(vB.z * 300.0) && vB.z < uEye.z - 0.05)) discard;\n' : cut === 'fringe' ? 'if (vB.z > uEye.z - 0.05 && abs(vB.x) < 0.078 && vB.y < uEye.y + 0.032 + 0.005 * nn(vec2(vB.x * 420.0, 0.0)) - 1.1 * max(abs(vB.x) - 0.05, 0.0)) discard;\n' : cut === 'bob' ? 'if (vB.z > uEye.z - 0.02 && abs(vB.x) < 0.052 && vB.y < uEye.y + 0.032 + 0.005 * nn(vec2(vB.x * 420.0, 0.0)) + 0.5 * max(abs(vB.x) - 0.042, 0.0)) discard;\n' : '';
      sh.fragmentShader = def + FHEAD + (fab ? FABFN : '') + (slv ? 'uniform vec4 uSlvP, uSlvD;\n' : '') + 'uniform float uJaw0;\n' + sh.fragmentShader
        .replace('void main() {', 'void main() {\n' + hide + slv + trim)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (fab ? FABC : '') + COL[kind] + '\ndiffuseColor.rgb *= mix(0.40, 1.0, vDt.x);\n')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (fab ? BUMP : ''))
        .replace('#include <fog_fragment>', '{ vec3 wV = normalize((vec4(normalize(vViewPosition), 0.0) * viewMatrix).xyz), wN = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float nv = clamp(dot(wV, wN), 0.0, 1.0);\n' + TAIL[kind] + '}\n#include <fog_fragment>');
      if (o.soft) sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'if (diffuseColor.a < mix(0.10, 0.62, fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))))) discard;');
    };
    m.customProgramCacheKey = () => 'rc' + kind + cut + def + (o.head ? 'h' : '') + (o.soft ? 's' : '');
    return m;
  }

  // ================= אביזרים =================
  const M4 = new T.Matrix4(), Q1 = new T.Quaternion(), EU = new T.Euler();
  // כמה צורות -> רשת אחת עם צבעי קודקודים: [גאומטריה, צבע, x, y, z, rx, ry, rz, sx, sy, sz]
  function fuse(list) {
    const P = [], N = [], C = [], c = new T.Color();
    for (const [g0, col, x, y, z, rx, ry, rz, sx, sy, sz] of list) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone();
      g.applyMatrix4(M4.compose(new T.Vector3(x || 0, y || 0, z || 0), Q1.setFromEuler(EU.set(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1)));
      c.set(col);
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { P.push(p[i]); N.push(n[i]); }
      for (let i = 0; i < p.length; i += 3) C.push(c.r, c.g, c.b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    return g;
  }
  // משטח מטבעות של נקודות: rows[r][k] = [x, y, z]
  function sheet(rows, closed) {
    const P = [], I = [], K = rows[0].length;
    for (const r of rows) for (const p of r) P.push(p[0], p[1], p[2]);
    for (let r = 0; r < rows.length - 1; r++) for (let k = 0; k < (closed ? K : K - 1); k++) { const a = r * K + k, b = r * K + ((k + 1) % K), c = a + K, d = b + K; I.push(a, b, c, b, d, c); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  const rbox = (w, h, d, r) => {
    const g = new T.BoxGeometry(w, h, d, 6, 6, 6), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(G.clamp(v.x, r - w / 2, w / 2 - r), G.clamp(v.y, r - h / 2, h / 2 - r), G.clamp(v.z, r - d / 2, d / 2 - r));
      v.sub(c);
      if (v.lengthSq() < 1e-9) v.fromBufferAttribute(n, i);
      v.normalize();
      n.setXYZ(i, v.x, v.y, v.z);
      p.setXYZ(i, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r);
    }
    return g;
  };
  // המרחק ממרכז הראש אל פני הראש (כולל השיער) בכל כיוון — כיפה ומטפחת נצמדות לצורה האמיתית
  function headField(m, pts) {
    const c = new T.Vector3(0, m.eye.y + 0.035, m.eye.z - 0.075), L = pts.map((p) => { const d = p.clone().sub(c), l = d.length(); return [d.x / l, d.y / l, d.z / l, l]; });
    return { c, r(x, y, z) { let a = 0, w = 0; for (const e of L) { const d = e[0] * x + e[1] * y + e[2] * z - 0.972; if (d > 0) { const k = d * d * (e[3] > 0.07 ? 1 : 0.05); a += e[3] * k; w += k; } } return w ? a / w : 0.1; } };
  }
  function headRing(m) {
    let top = -1e9;
    for (const p of m.headPts) if (p.y > top) top = p.y;
    const b = new T.Box3();
    for (const p of m.headPts) if (p.y > top - 0.085 && p.y < top - 0.055) b.expandByPoint(p);
    return { top, cx: (b.min.x + b.max.x) / 2, cz: (b.min.z + b.max.z) / 2, rx: (b.max.x - b.min.x) / 2, rz: (b.max.z - b.min.z) / 2 };
  }
  // כובע חב״די: לבד שחור, כתר מעוגל עם שקע לאורך וצביטות מלפנים, שוליים רחבים שיורדים מעט מלפנים, וסרט.
  // homburg — כתר נמוך ומעוגל, שוליים צרים ומקופלים (חרדי אחר)
  function hatGeo(m, style) {
    const h = headRing(m), hb = style === 'homburg', K = 40, rx = h.rx + 0.007, rz = h.rz + 0.008, CH = hb ? 0.104 : 0.122, BR = hb ? 0.047 : 0.066, felt = 0x17181b;
    const ring = (sc, y, top) => {
      const o = [];
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), fr = Math.max(0, c), v = Math.min(1, Math.max(0, y / CH));
        let x = s * rx * sc, z = c * rz * sc, yy = y;
        if (!hb) {
          x *= 1 - 0.34 * fr * fr * Math.pow(v, 1.6); // צביטה
          yy += (0.013 * c - 0.006) * v * v;
        }
        if (top) { const u = Math.min(1, Math.abs(x) / (rx * 0.62)), dz = z / rz; yy -= (hb ? 0.014 : 0.036) * (1 - u * u) * (1 - 0.6 * Math.max(0, -dz)) * (1 - 0.45 * dz * dz); }
        o.push([x, yy, z]);
      }
      return o;
    };
    const crown = sheet([ring(1, 0.002), ring(0.985, CH * 0.3), ring(hb ? 0.965 : 0.94, CH * 0.6), ring(hb ? 0.93 : 0.885, CH * 0.82), ring(hb ? 0.87 : 0.83, CH * 0.95), ring(hb ? 0.77 : 0.755, CH * 1.0, 1), ring(0.55, CH * 1.0, 1), ring(0.28, CH * 1.0, 1), ring(0.02, CH * 1.0, 1)], true);
    const brim = (t, off) => {
      const o = [];
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), e = t * BR;
        const lift = hb ? 0.032 * t * t : t * t * (0.016 - 0.036 * Math.max(0, c) + 0.004 * Math.max(0, -c));
        o.push([s * (rx - 0.002 + e), lift + off, c * (rz - 0.002 + e)]);
      }
      return o;
    };
    const T0 = [0, 0.25, 0.5, 0.75, 0.93, 1];
    const band = sheet([ring(1.012, 0.002), ring(1.012, 0.018), ring(1.008, 0.031), ring(0.985, 0.033)], true);
    const g = fuse([[crown, felt], [sheet(T0.map((t) => brim(t, 0.0035 * (1 - t * 0.4))).concat(T0.slice().reverse().map((t) => brim(t, -0.001))), true), felt], [band, 0x050506], [rbox(0.007, 0.021, 0.03, 0.003), 0x050506, rx * 1.012, 0.0165, 0.006]]);
    // הכובע יושב מעל הגבות, נטוי מעט לאחור
    g.applyMatrix4(M4.compose(new T.Vector3(h.cx, h.top - 0.068, h.cz), Q1.setFromEuler(EU.set(-0.045, 0, 0)), new T.Vector3(1, 1, 1)));
    return { geo: g, line: h.top - 0.050 };
  }
  // כיפה: קליפה שנצמדת לראש בחלק האחורי־עליון. סרוגה — טבעות ופס בהיר בשוליים
  function kippahGeo(m, col, plain, size) {
    const f = headField(m, m.headPts), R = 0.052 * (size || 1) * (plain ? 1.12 : 1), rows = [], K = 28, base = new T.Color(col), P = [], tilt = -0.42;
    const ax = new T.Vector3(0, Math.cos(tilt), Math.sin(tilt)), bx = new T.Vector3(1, 0, 0), bz = new T.Vector3().crossVectors(bx, ax), v = new T.Vector3();
    const L = plain ? 7 : 9;
    for (let r = 0; r <= L; r++) {
      const an = (Math.min(1, r / (L - 1)) * R) / 0.098, row = [];
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2;
        v.copy(ax).multiplyScalar(Math.cos(an)).addScaledVector(bx, Math.sin(an) * Math.cos(a)).addScaledVector(bz, Math.sin(an) * Math.sin(a));
        let d = 0;
        for (const [ox, oz] of [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]]) { const l = Math.hypot(v.x + ox, v.y, v.z + oz); d += f.r((v.x + ox) / l, v.y / l, (v.z + oz) / l); }
        d = Math.max(d / 5, f.r(v.x, v.y, v.z)) + (r === L ? -0.004 : r === L - 1 ? 0.002 : 0.0045);
        row.push([f.c.x + v.x * d, f.c.y + v.y * d, f.c.z + v.z * d]);
      }
      rows.push(row);
    }
    const g = sheet(rows, true), n = g.attributes.normal, p = g.attributes.position, C = [], c = new T.Color(), lt = new T.Color(0xf0ece0);
    for (let i = 0; i < p.count; i++) {
      const r = (i / K) | 0;
      if (n.getX(i) * (p.getX(i) - f.c.x) + n.getY(i) * (p.getY(i) - f.c.y) + n.getZ(i) * (p.getZ(i) - f.c.z) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      c.copy(base);
      if (!plain) { if (r === L - 2 || r === L - 4) c.lerp(lt, r === L - 2 ? 0.85 : i % 2 ? 0.6 : 0); else c.multiplyScalar(r % 2 ? 0.9 : 1.08); }
      else c.multiplyScalar(((i % K) % 7 === 0 ? 0.8 : 1));
      C.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(p.count * 2), 2));
    return g;
  }
  // מטפחת (טיכל): מכסה את כל השיער, נפח וקשר מאחור, קפלים רכים; הפנים, האוזניים והצוואר גלויים
  function tichelGeo(m, col) {
    const f = headField(m, m.skull.filter((p) => Math.abs(p.x) < 0.074)), K = 40, rows = [], v = new T.Vector3(), ax = new T.Vector3(0, Math.cos(-0.5), Math.sin(-0.5)), bx = new T.Vector3(1, 0, 0), bz = new T.Vector3().crossVectors(bx, ax);
    for (let r = 0; r <= 12; r++) {
      const row = [];
      for (let k = 0; k < K; k++) {
        const a = (k / K) * Math.PI * 2, front = Math.max(0, -Math.sin(a) * (bz.z < 0 ? 1 : -1)), back = Math.max(0, Math.sin(a) * (bz.z < 0 ? 1 : -1));
        const lim = 1.60 + 0.20 * front * front + 0.26 * back * back + 0.21 * Math.abs(Math.cos(a)), an = Math.min(1, r / 11) * lim;
        v.copy(ax).multiplyScalar(Math.cos(an)).addScaledVector(bx, Math.sin(an) * Math.cos(a)).addScaledVector(bz, Math.sin(an) * Math.sin(a));
        const bk = Math.max(0, -v.z - 0.15), fold = Math.sin(a * 9 + an * 5) * 0.0018 + Math.sin(a * 5 - an * 9) * 0.0016;
        const d = f.r(v.x, v.y, v.z) + (r === 12 ? 0.001 : 0.009) + 0.030 * bk * bk * Math.sin(Math.min(Math.PI, an * 1.7)) + fold * Math.min(1, r / 3);
        row.push([f.c.x + v.x * d, f.c.y + v.y * d, f.c.z + v.z * d]);
      }
      rows.push(row);
    }
    const nz = f.c.z - f.r(0, -0.35, -0.93) * 0.95 - 0.008, ny = f.c.y - 0.05, c2 = new T.Color(col).multiplyScalar(0.86).getHex();
    return fuse([[sheet(rows, true), col], [new T.SphereGeometry(0.021, 12, 8), c2, 0, ny, nz, 0, 0, 0, 1.2, 0.9, 0.8], [rbox(0.036, 0.15, 0.008, 0.0035), col, 0.016, ny - 0.085, nz + 0.012, -0.1, 0, 0.12], [rbox(0.034, 0.13, 0.008, 0.0035), c2, -0.017, ny - 0.075, nz + 0.008, -0.1, 0, -0.14]]);
  }
  function capGeo(m, col) {
    const h = headRing(m), K = 32, rx = h.rx + 0.007, rz = h.rz + 0.007, H = 0.092, rows = [], y0 = h.top - 0.085;
    for (const [s, y] of [[1, 0], [1.005, 0.25], [0.97, 0.5], [0.87, 0.74], [0.68, 0.9], [0.4, 0.985], [0.03, 1]]) { const o = []; for (let k = 0; k < K; k++) { const a = (k / K) * Math.PI * 2; o.push([h.cx + Math.sin(a) * rx * s, y0 + y * H + Math.max(0, -Math.cos(a)) * -0.006 * (1 - y), h.cz + Math.cos(a) * rz * s]); } rows.push(o); }
    // מצחייה מקומרת
    const vis = [], c2 = new T.Color(col).multiplyScalar(0.82).getHex();
    for (const off of [0.002, -0.0025]) { const L = off > 0 ? [0, 0.3, 0.6, 0.85, 1] : [1, 0.85, 0.6, 0.3, 0]; for (const t of L) { const o = []; for (let k = 0; k <= 16; k++) { const a = (k / 16 - 0.5) * 2.05, u = k / 8 - 1, len = 0.08 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 3.2))); o.push([h.cx + Math.sin(a) * (rx - 0.002 + t * len * 0.35), y0 + 0.004 + off - 0.018 * u * u * t - 0.014 * t, h.cz + Math.cos(a) * (rz - 0.002) + t * len]); } vis.push(o); } }
    return { geo: fuse([[sheet(rows, true), col], [sheet(vis, false), c2], [new T.SphereGeometry(0.006, 8, 6), c2, h.cx, y0 + H + 0.001, h.cz, 0, 0, 0, 1, 0.6, 1]]), line: y0 + 0.012 };
  }
  function glassesGeo(m) {
    const e = m.eye, R = 0.0205, X = e.x + 0.001, z = e.z + m.R + 0.013, TH = 0.0013, c = 0x23242a, L = [];
    let wide = 0.066;
    for (const p of m.skull) if (Math.abs(p.y - e.y) < 0.01 && p.z < e.z - 0.02 && p.z > e.z - 0.07) wide = Math.max(wide, Math.abs(p.x));
    wide = Math.min(wide, 0.082);
    for (const s of [-1, 1]) {
      L.push([new T.TorusGeometry(R, TH, 6, 28), c, s * X, e.y - 0.002, z - 0.001, 0, s * 0.1, 0, 1.08, 0.86, 1]);
      const x0 = s * (X + R * 1.06), x1 = s * (wide + 0.002), z1 = e.z - 0.078, len = Math.hypot(x1 - x0, z - z1);
      L.push([new T.BoxGeometry(TH * 1.6, TH * 2, len), c, (x0 + x1) / 2, e.y + 0.004, (z + z1) / 2 - 0.002, 0, Math.atan2(x0 - x1, z - z1), 0]);
    }
    L.push([new T.TorusGeometry(0.0115, TH, 5, 12, Math.PI), c, 0, e.y + 0.0005, z, 0, 0, 0, 1, 0.55, 1]);
    return fuse(L);
  }
  // משקפי שמש: אותה מסגרת, עבה יותר, עם עדשות כהות
  function sunGeo(m) {
    const e = m.eye, R = 0.0225, X = e.x + 0.001, z = e.z + m.R + 0.013, L = [[glassesGeo(m), 0x17181b]];
    for (const s of [-1, 1]) L.push([new T.CylinderGeometry(R, R, 0.0022, 26), 0x14161a, s * X, e.y - 0.003, z - 0.001, Math.PI / 2, 0, -s * 0.1, 1.1, 1, 0.9]);
    L.push([new T.BoxGeometry(X * 2 + R * 2, 0.005, 0.004), 0x17181b, 0, e.y + 0.0165, z]);
    return fuse(L);
  }
  // פאות מסולסלות: סליל שמתחיל מעל האוזן ויורד לצד הלחי
  function payotGeo(m, col, len) {
    const h = headRing(m), e = m.eye, L = [];
    let w = 0.066;
    for (const p of m.skull) if (Math.abs(p.y - e.y) < 0.012 && p.z < e.z - 0.045 && p.z > e.z - 0.08) w = Math.max(w, Math.abs(p.x));
    w = Math.min(w, 0.084);
    for (const s of [-1, 1]) {
      const P = [], N = 46, turns = len * 42;
      for (let i = 0; i <= N; i++) { const t = i / N, a = t * turns, r = 0.0062 * Math.min(1, t * 5) * (1 - 0.35 * t); P.push(new T.Vector3(h.cx + s * (w + 0.004) + Math.cos(a) * r, e.y + 0.012 - t * len, e.z - 0.062 + Math.sin(a) * r + t * 0.006)); }
      L.push([new T.TubeGeometry(new T.CatmullRomCurve3(P), 90, 0.0036, 6), col]);
    }
    return fuse(L);
  }
  // תספורת: שיער קרוב יותר לראש או מלא יותר
  function hairFit(m, geo, k) {
    const g = geo.clone(), p = g.attributes.position, h = headRing(m), y0 = m.eye.y;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, h.cx + (p.getX(i) - h.cx) * k, y0 + (p.getY(i) - y0) * (1 + (k - 1) * 1.15), h.cz + (p.getZ(i) - h.cz) * (p.getZ(i) > h.cz ? 1 + (k - 1) * 0.6 : k));
    return g;
  }
  function headphonesGeo(m) {
    const h = headRing(m), r = h.rx + 0.016, y = m.eye.y - 0.012, H = h.top - y + 0.008, L = [[new T.TorusGeometry(1, 0.075, 8, 28, Math.PI), 0x26272b, h.cx, y, h.cz - 0.005, 0, 0, 0, r, H, 0.11]];
    for (const s of [-1, 1]) L.push([new T.CylinderGeometry(0.036, 0.040, 0.026, 20), 0xc8402f, h.cx + s * (r + 0.004), y, h.cz - 0.005, 0, 0, (-s * Math.PI) / 2], [new T.CylinderGeometry(0.041, 0.041, 0.016, 20), 0x1b1c1f, h.cx + s * (r - 0.012), y, h.cz - 0.005, 0, 0, Math.PI / 2]);
    return fuse(L);
  }
  // ציציות: ארבע פינות, שמונה חוטים וקשרים בכל אחת. aT = מרחק מנקודת התלייה (לנפנוף בשיידר)
  function tzitzitGeo(band, y, len) {
    const list = [], cx = (band.min.x + band.max.x) / 2, cz = (band.min.z + band.max.z) / 2, hx = (band.max.x - band.min.x) / 2 + 0.004, dz = (band.max.z - band.min.z) * 0.24;
    const st = new T.CylinderGeometry(0.0021, 0.0017, 1, 4, 5);
    st.translate(0, -0.5, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = cx + sx * hx, z = cz + sz * dz;
      for (let k = 0; k < 8; k++) list.push([st, k % 3 ? 0xf3f1e8 : 0xe6e2d4, x + ((k % 2) - 0.5) * 0.006, y - 0.05, z + ((k >> 1) - 1.5) * 0.0055, ((k >> 1) - 1.5) * 0.026, 0, ((k % 2) - 0.5) * 0.03, 1, len * (0.82 + ((k * 37) % 10) / 55), 1]);
      for (let k = 0; k < 5; k++) list.push([new T.SphereGeometry(0.0062, 7, 5), 0xf6f4ec, x, y - 0.006 - k * 0.0105, z, 0, 0, 0, 1, 0.85, 1.1]);
    }
    const g = fuse(list), p = g.attributes.position, t = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) t[i] = Math.max(0, y - p.getY(i));
    g.setAttribute('aT', new T.BufferAttribute(t, 1));
    return g;
  }
  // צווארון חולצה: עומד סביב שפת הצוואר ומתקפל החוצה, עם שני חודים מלפנים. null אם שפת הצוואר לא נמצאה
  function collarGeo(m, geo, pts) {
    const nk = m.RP[IX.neck_01 * 3 + 1], L = [], K = 44, c = { x: 0, z: 0 };
    for (let i = 0; i < pts.length; i += 3) if (Math.abs(pts[i]) < 0.13 && pts[i + 1] > nk - 0.075 && pts[i + 1] < nk + 0.09) L.push([pts[i], pts[i + 1], pts[i + 2]]);
    if (L.length < 24) return null;
    for (const p of L) c.z += p[2] / L.length;
    for (const p of L) { p[3] = Math.atan2(p[0], p[2] - c.z); p[4] = Math.hypot(p[0], p[2] - c.z); }
    const P = [], I = [], SI = [], SW = [], q = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, R = 6, gap = 0.1;
    for (let k = 0; k <= K; k++) {
      const a = gap + (k / K) * (Math.PI * 2 - gap * 2), b = Math.atan2(Math.sin(a), Math.cos(a));
      let y = 0, r = 0, w = 0;
      for (const p of L) { const d = Math.abs(Math.atan2(Math.sin(p[3] - a), Math.cos(p[3] - a))), t = Math.exp(-(d * d) / 0.03); y += p[1] * t; r += p[4] * t; w += t; }
      if (w < 0.05) return null;
      y /= w; r /= w;
      const fr = Math.exp(-(b * b) / 0.22), up = 0.030 - 0.012 * fr, dn = 0.016 + 0.040 * fr, s = Math.sin(a), co = Math.cos(a);
      // [תוספת לרדיוס, גובה מעל השפה]: פס עומד, קפל, ולשון שיורדת על החולצה
      for (const [dr, dy] of [[-0.001, -0.006], [-0.003, up * 0.6], [-0.002, up], [0.006, up + 0.002], [0.014 + 0.004 * fr, up * 0.35], [0.024 + 0.012 * fr, up * 0.35 - dn * 0.75]]) {
        // החודים נפתחים מעט לצדדים
        const sp = dy < 0 && dr > 0.01 ? (b > 0 ? 1 : -1) * 0.012 * fr : 0;
        P.push(s * (r + dr) + sp, y + dy, c.z + co * (r + dr));
      }
      let bi = 0, bd = 1e9;
      for (let i = 0; i < q.count; i++) { const e = (q.getX(i) - s * r) ** 2 + (q.getY(i) - y) ** 2 + (q.getZ(i) - c.z - co * r) ** 2; if (e < bd) { bd = e; bi = i; } }
      for (let j = 0; j < R; j++) { SI.push(si.getX(bi), si.getY(bi), si.getZ(bi), si.getW(bi)); SW.push(sw.getX(bi), sw.getY(bi), sw.getZ(bi), sw.getW(bi)); }
      if (k) for (let j = 0; j < R - 1; j++) { const e = (k - 1) * R + j, f = e + R; I.push(e, e + 1, f, e + 1, f + 1, f); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4));
    g.setIndex(I);
    g.computeVertexNormals();
    g.boundingSphere = geo.boundingSphere;
    return g;
  }
  // נקודות הבגד ששייכות לגוף ולירכיים (בלי שרוולים) בטווח גובה
  function bandOf(m, geo, y0, y1, re) {
    const p = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, v = new T.Vector3(), b = new T.Box3();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < y0 || y > y1) continue;
      let bi = si.getX(i), bw = sw.getX(i);
      if (sw.getY(i) > bw) { bi = si.getY(i); bw = sw.getY(i); }
      if (sw.getZ(i) > bw) { bi = si.getZ(i); bw = sw.getZ(i); }
      if (sw.getW(i) > bw) bi = si.getW(i);
      if (re.test(NAMES[m.order[bi]] || '')) b.expandByPoint(v.fromBufferAttribute(p, i));
    }
    return b;
  }
  // חזית חולצה לבנה: בדגם הוסרה העניבה ונשאר פתח בחזה. משטח מקומר עם פס כפתורים, מוצמד לעצמות של דש החליפה
  async function shirtFront(m, suit) {
    const p = suit.attributes.position, si = suit.attributes.skinIndex, sw = suit.attributes.skinWeight, nk = m.RP[IX.neck_01 * 3 + 1], y1 = nk + 0.022, y0 = nk - 0.31, NX = 12, NY = 18, P = [], C = [], SI = [], SW = [], I = [];
    const F = [];
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.02 && Math.abs(p.getX(i)) < 0.14 && p.getY(i) < y1 + 0.05 && p.getY(i) > y0 - 0.05) F.push(i);
    const front = (x, y) => { let z = -1; for (const i of F) if (Math.abs(p.getX(i) - x) < 0.014 && Math.abs(p.getY(i) - y) < 0.016) z = Math.max(z, p.getZ(i)); return z; };
    for (let r = 0; r <= NY; r++) {
      await breathe();
      const t = r / NY, y = y0 + (y1 - y0) * t, w = 0.012 + 0.053 * sm(0, 0.85, t);
      let zl = -1;
      for (const x of [w, -w, w + 0.012, -w - 0.012]) zl = Math.max(zl, front(x, y));
      if (zl < 0) zl = P.length ? P[P.length - 1] - 0.004 : 0.1;
      for (let k = 0; k <= NX; k++) {
        const u = (k / NX) * 2 - 1, x = u * w;
        P.push(x, y, zl - 0.006 + 0.005 * (1 - u * u) - 0.016 * u * u * u * u);
        const d = Math.abs(x), btn = (t * 6.2) % 1;
        const s = d < 0.0035 && btn > 0.42 && btn < 0.62 ? 0.62 : Math.abs(d - 0.016) < 0.003 ? 0.86 : 0.95;
        C.push(s, s, s * 0.985);
        let bi = 0, bd = 1e9;
        for (const i of F) { const e = (p.getX(i) - x) ** 2 + (p.getY(i) - y) ** 2; if (e < bd) { bd = e; bi = i; } }
        SI.push(si.getX(bi), si.getY(bi), si.getZ(bi), si.getW(bi));
        SW.push(sw.getX(bi), sw.getY(bi), sw.getZ(bi), sw.getW(bi));
        if (r && k) { const a = (r - 1) * (NX + 1) + k - 1; I.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(SI, 4));
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(SW, 4));
    g.setIndex(I);
    g.computeVertexNormals();
    g.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.75);
    return g;
  }

  // ================= תפילין =================
  // נבנות על הגוף עצמו: רדיוס הזרוע, כף היד והראש נמדד מהרשת של כל דמות, והרצועות נצמדות אליו.
  // בגב כל חלק: העצם שאליה הוא צמוד. wraps — שבע הכריכות, כל אחת באותו מספר משולשים, כדי לגלות אותן אחת אחת
  const STRAP = 0x17181d, BOX = 0x1c1d22;
  function limbOf(m, bone, kid) {
    const b = IX[bone] * 3, k = IX[kid] * 3, R = m.RP, ax = new T.Vector3(R[k] - R[b], R[k + 1] - R[b + 1], R[k + 2] - R[b + 2]), L = ax.length();
    ax.divideScalar(L);
    const f = new T.Vector3(0, 0, 1).addScaledVector(ax, -ax.z).normalize(), u = new T.Vector3().crossVectors(f, ax).normalize(), o = new T.Vector3(R[b], R[b + 1], R[b + 2]);
    if (u.y < 0) u.negate();
    // נקודות העור או הבגד סביב העצם: [לאורך, זווית (0 — לפנים, רבע סיבוב — למעלה), רדיוס]
    const pts = (kind) => {
      const out = [], v = new T.Vector3();
      for (const p of m.parts) {
        if (!kind.test(p.kind)) continue;
        const q = p.geo.attributes.position, si = p.geo.attributes.skinIndex, sw = p.geo.attributes.skinWeight;
        for (let i = 0; i < q.count; i++) {
          let bi = si.getX(i), w = sw.getX(i);
          if (sw.getY(i) > w) { bi = si.getY(i); w = sw.getY(i); }
          if (sw.getZ(i) > w) { bi = si.getZ(i); w = sw.getZ(i); }
          if (sw.getW(i) > w) bi = si.getW(i);
          if (m.order[bi] !== IX[bone]) continue;
          const C = m.C[bi], x = q.getX(i), y = q.getY(i), z = q.getZ(i);
          v.set(C[0] * x + C[4] * y + C[8] * z + C[12], C[1] * x + C[5] * y + C[9] * z + C[13], C[2] * x + C[6] * y + C[10] * z + C[14]);
          const a = v.dot(f), e = v.dot(u);
          out.push([v.dot(ax) / L, Math.atan2(e, a), Math.hypot(a, e), bi]);
        }
      }
      return out;
    };
    return { o, ax, f, u, L, pts, at: (t, a, r) => o.clone().addScaledVector(ax, t * L).addScaledVector(f, Math.cos(a) * r).addScaledVector(u, Math.sin(a) * r), out: (a) => f.clone().multiplyScalar(Math.cos(a)).addScaledVector(u, Math.sin(a)) };
  }
  // רדיוס המעטפת: הגדול ביותר בסביבה, מוחלק
  const hull = (P, win, def, tight) => (t, a) => {
    let s = 0, n = 0;
    for (const da of tight ? [-0.16, 0, 0.16] : [-0.35, 0, 0.35]) {
      let r = 0;
      for (const p of P) if (Math.abs(p[0] - t) < win && Math.cos(p[1] - a - da) > (tight || 0.9) && p[2] > r) r = p[2];
      if (r) { s += r * (da ? 1 : 2); n += da ? 1 : 2; }
    }
    return n ? s / n : def;
  };
  // רצועת עור: נתיב של [נקודה, כיוון החוצה], רוחב ועובי. הקצוות מעוגלים מעט כדי שהאור יתפוס אותם
  function strap(path, w, acc) {
    const P = acc.p, C = acc.c, h = 0.0017, k = new T.Color(STRAP), n = path.length, rows = [], s = new T.Vector3(), t = new T.Vector3();
    for (let i = 0; i < n; i++) {
      t.subVectors(path[Math.min(n - 1, i + 1)][0], path[Math.max(0, i - 1)][0]);
      s.crossVectors(path[i][1], t).normalize();
      rows.push([[-0.5, -0.0012, 0.75], [-0.42, h, 1.5], [0.42, h, 1.5], [0.5, -0.0012, 0.75]].map(([x, y, b]) => [path[i][0].clone().addScaledVector(s, x * w).addScaledVector(path[i][1], y), b]));
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < 3; j++) for (const q of [rows[i][j], rows[i][j + 1], rows[i + 1][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]]) { P.push(q[0].x, q[0].y, q[0].z); C.push(k.r * q[1], k.g * q[1], k.b * q[1]); }
  }
  const strapGeo = (acc) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(acc.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(acc.c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((acc.p.length / 3) * 2), 2));
    g.computeVertexNormals();
    return g;
  };
  // הבית: תיתורא רחבה, קובייה, מעברתא שבה עוברת הרצועה, ובשל ראש גם שי״ן בולטת משני הצדדים (של שלושה ושל ארבעה ראשים)
  function bayit(head) {
    const s = head ? 0.038 : 0.036, b = s + 0.014, L = [[rbox(b, 0.011, b, 0.0015), BOX, 0, 0.0055, 0], [rbox(s, s, s, 0.0015), 0x202228, 0, 0.011 + s / 2, 0], [rbox(b * 0.8, 0.011, 0.014, 0.003), BOX, 0, 0.0055, -b / 2 - 0.005], [new T.BoxGeometry(b + 0.0006, 0.0008, b + 0.0006), 0x55585f, 0, 0.0055, 0]];
    if (head) for (const e of [1, -1]) {
      const n = e > 0 ? 4 : 3, x = e * (s / 2 + 0.0006), y0 = 0.011 + s * 0.2, c = 0x4a4d55;
      L.push([new T.BoxGeometry(0.002, 0.003, s * 0.5), c, x, y0, 0]);
      for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * 2, zt = u * s * 0.36, zb = u * s * 0.2, len = s * 0.52; L.push([new T.BoxGeometry(0.002, len, 0.0026), c, x, y0 + len / 2, (zt + zb) / 2, Math.atan2(zt - zb, len)]); L.push([new T.BoxGeometry(0.0022, 0.0042, 0.0058), c, x, y0 + len, zt]); }
    }
    return fuse(L);
  }
  function tefGeos(m) {
    const G0 = {}, U = limbOf(m, 'upperarm_l', 'lowerarm_l'), F = limbOf(m, 'lowerarm_l', 'hand_l'), H = limbOf(m, 'hand_l', 'middle_01_l'), W = 0.0115, V3 = T.Vector3, acc = () => ({ p: [], c: [] });
    const pf = F.pts(/^body$/), long = F.pts(/^(cloth|top)$/).length > 20, k = F.L / 0.25;
    // שרוול ארוך: בדגם אין עור מתחתיו, לכן הזרוע נבנית כאן לפי פרופיל של זרוע
    const prof = (P) => (t) => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const a = P[i], b = P[i + 1]; return G.lerp(a[1], b[1], sm(a[0], b[0], t)) * k; };
    const pu = prof([[0.4, 0.05], [0.68, 0.047], [1.0, 0.04]]), pw = prof([[0, 0.041], [0.2, 0.044], [0.5, 0.037], [0.8, 0.0285], [1, 0.027]]);
    const ru = long ? pu : hull(U.pts(/^body$/), 0.09, 0.046 * k), rf = long ? (t, a) => Math.max(pw(t), t > 0.72 ? hull(pf, 0.06, 0)(t, a) : 0) : hull(pf, 0.07, 0.03 * k);
    const SM = 2.7, ring = (L, r, t0, slope, a0, K, lift) => { const o = []; for (let i = 0; i <= K; i++) { const a = a0 + (i / K) * Math.PI * 2, t = t0 + (slope * i) / K; o.push([L.at(t, a, r(t, a) + lift), L.out(a)]); } return o; };
    // של יד: הבית על שריר הזרוע, נוטה אל הלב
    const A0 = 0.3, tb = 0.7, up = acc();
    strap(ring(U, ru, tb - 0.02, 0.03, SM, 30, 0.0012), W, up);
    strap(ring(U, ru, tb + 0.1, 0.05, SM, 30, 0.0012), W, up);
    strap([0.86, 0.92, 0.98, 1.03].map((t) => [U.at(t, A0 + 0.45, ru(Math.min(1, t), A0) + 0.002), U.out(A0 + 0.45)]), W, up);
    const bg = bayit(false), n = U.out(A0), z = U.ax.clone(), x = new V3().crossVectors(n, z).normalize();
    bg.applyMatrix4(new T.Matrix4().makeBasis(x, n, z).setPosition(U.at(tb, A0, ru(tb, A0) - 0.001)));
    G0.box = bg; G0.up = strapGeo(up);
    // שבע הכריכות
    const w7 = acc();
    for (let i = 0; i < 7; i++) strap(ring(F, rf, 0.13 + i * 0.096, 0.096, SM, 34, 0.0012), W, w7);
    G0.wraps = strapGeo(w7); G0.per = w7.p.length / 21;
    // כף היד: שתי כריכות סביבה, ורצועה מהאמה אליה
    const rh = hull(H.pts(/^body$/).filter((p) => p[2] < 0.056), 0.1, 0.02, 0.975), ha = acc();
    strap(ring(H, rh, 0.52, 0.16, 0.6, 30, 0.0014), W * 0.95, ha);
    strap(ring(H, rh, 0.86, -0.2, 0.9, 30, 0.0026), W * 0.95, ha);
    G0.hand = strapGeo(ha);
    const wr = acc(); strap([0.8, 0.88, 0.95, 1.02].map((t, i) => { const a = SM + i * 0.5; return [F.at(t, a, rf(t, a) + 0.002), F.out(a)]; }), W, wr); G0.wrist = strapGeo(wr);
    // שלוש כריכות על האצבע האמצעית: שתיים בפרק התחתון ואחת באמצעי
    for (const [nm, bone, kid, ts] of [['f1', 'middle_01_l', 'middle_02_l', [0.42, 0.72]], ['f2', 'middle_02_l', 'middle_03_l', [0.5]]]) { const Q = limbOf(m, bone, kid), r = hull(Q.pts(/^body$/), 0.3, 0.009), c = acc(); for (const t of ts) strap(ring(Q, r, t, 0.06, 0, 18, 0.0008), 0.0085, c); G0[nm] = strapGeo(c); }
    // של ראש: רצועה מקו השיער אל העורף, הבית מעל המצח ובאמצע, והקשר מאחור
    const c0 = new V3(0, m.eye.y + 0.035, m.eye.z - 0.075), HP = m.headPts.map((p) => { const d = p.clone().sub(c0), l = d.length(); return [d.x / l, d.y / l, d.z / l, l]; });
    const far = (d) => { const L = []; for (const e of HP) if (e[0] * d.x + e[1] * d.y + e[2] * d.z > 0.988) L.push(e[3]); if (!L.length) return 0.1; L.sort((p, q) => q - p); return L[Math.min(L.length - 1, (L.length * 0.12) | 0)]; };
    const yf = 0.062, yb = -0.055, hp = (a) => { const y = (yf + yb) / 2 + ((yf - yb) / 2) * Math.cos(a), d = new V3(); let h = 0.09, r = 0.1; for (let i = 0; i < 5; i++) { d.set(Math.sin(a) * h, y, Math.cos(a) * h).normalize(); r = far(d); h = Math.sqrt(Math.max(0.0025, r * r - y * y)); } return [c0.clone().addScaledVector(d, r + 0.0022), d.clone()]; };
    const K = 56, raw = []; for (let i = 0; i < K; i++) raw.push(hp((i / K) * Math.PI * 2));
    const hb = []; for (let i = 0; i <= K; i++) { const p = new V3(); let w = 0; for (let j = -3; j <= 3; j++) { const q = 4 - Math.abs(j); p.addScaledVector(raw[(i + j + K) % K][0], q); w += q; } p.divideScalar(w); const d = raw[i % K][1].clone(); d.y *= 0.35; hb.push([p.addScaledVector(raw[i % K][1], 0.002), d.normalize()]); }
    const hs = acc(); strap(hb, W * 1.05, hs);
    const nd = new V3(0, 0.62, 0.78).normalize(), nr = far(nd), hg = bayit(true), zz = new V3(0, 0.78, -0.62), base = c0.clone().addScaledVector(nd, nr + 0.001);
    // המעברתא פונה לאחור (אל הקדקוד), והשי״ן לצדדים
    hg.applyMatrix4(new T.Matrix4().makeBasis(new V3(1, 0, 0), nd, zz.clone().negate()).setPosition(base));
    G0.hbox = hg;
    const kn = hb[K / 2][0], kg = fuse([[rbox(0.026, 0.022, 0.009, 0.003), STRAP, kn.x, kn.y - 0.002, kn.z - 0.003], [rbox(0.012, 0.024, 0.011, 0.003), 0x24262c, kn.x + 0.005, kn.y - 0.004, kn.z - 0.004]]);
    G0.knot = kg; G0.band = strapGeo(hs);
    // שני קצות הרצועה: מהעורף, על הכתפיים, ותלויים על החזה
    const T0 = [], nk = m.RP[IX.neck_01 * 3 + 1], v = new V3();
    for (const p of m.parts) if (/^(body|cloth|top)$/.test(p.kind)) { const q = p.geo.attributes.position; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); if (Math.abs(v.x) < 0.14 && v.y < nk + 0.05 && v.y > nk - 0.5) T0.push(v.clone()); } }
    const topY = (x, z) => { let y = -9; for (const p of T0) if (Math.abs(p.x - x) < 0.013 && Math.abs(p.z - z) < 0.022 && p.y > y) y = p.y; return y; }, frontZ = (x, y) => { let q = -9; for (const p of T0) if (Math.abs(p.x - x) < 0.022 && Math.abs(p.y - y) < 0.022 && p.z > q) q = p.z; return q; };
    const tl = acc();
    for (const s of [1, -1]) {
      const pts = [[kn.x + s * 0.008, kn.y - 0.012, kn.z - 0.002], [s * 0.036, kn.y - 0.05, kn.z + 0.006], [s * 0.064, Math.min(kn.y - 0.08, nk + 0.045), kn.z + 0.022]];
      for (const zc of [-0.045, -0.015, 0.015, 0.04]) { const y = topY(s * 0.088, zc); if (y > 0) pts.push([s * 0.084, y + 0.007, zc]); }
      let last = pts[pts.length - 1];
      for (let i = 1; i <= 11; i++) { const y = last[1] - 0.012 - i * 0.032, xx = s * (0.083 - i * 0.0014), f = frontZ(xx, y); if (f > -1 && y < last[1] - 0.02) pts.push([xx, y, Math.max(f + 0.006, i > 1 ? pts[pts.length - 1][2] - 0.012 : -1)]); }
      const cv = new T.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'centripetal'), path = [], cc = new V3(0, 0, 0);
      for (let i = 0; i <= 44; i++) { const p = cv.getPointAt(i / 44), tg = cv.getTangentAt(i / 44); cc.set(p.x * 0.5, 0, p.z + (p.y > nk - 0.02 ? 0 : 0.1)); if (p.y > nk - 0.01) cc.set(0.3 * p.x, 1, p.z * 2); cc.addScaledVector(tg, -cc.dot(tg)).normalize(); path.push([p, cc.clone()]); }
      strap(path, W, tl);
    }
    G0.tails = strapGeo(tl);
    if (long) {
      // הזרוע החשופה, המרפק והשרוול המקופל
      const tube = (L, r, a, b, n1) => { const R = []; for (let i = 0; i <= n1; i++) { const t = a + ((b - a) * i) / n1, w = []; for (let j = 0; j < 22; j++) { const an = (j / 22) * Math.PI * 2; w.push(L.at(t, an, (r(t, an) - 0.0012) * (1 + 0.05 * Math.cos(an - 0.3) * (1 - t))).toArray()); } R.push(w); } return sheet(R, true); };
      const white = (g) => { const n2 = g.attributes.position.count; g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(n2 * 3).fill(1), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(n2 * 2), 2)); return g; };
      G0.armU = white(tube(U, pu, 0.4, 1.0, 9)); G0.armF = white(tube(F, (t) => pw(t), 0, 0.84, 14));
      G0.elbow = white(new T.SphereGeometry(0.0405 * k, 18, 12).translate(F.o.x, F.o.y, F.o.z));
      const cu = []; const cr = hull(U.pts(/^(cloth|top)$/), 0.09, 0.06); for (const [t, d] of [[0.36, 0.001], [0.385, 0.009], [0.43, 0.011], [0.455, 0.005], [0.475, 0.011], [0.52, 0.01], [0.545, 0.003], [0.54, -0.012]]) { const w = []; for (let j = 0; j < 24; j++) { const an = (j / 24) * Math.PI * 2; w.push(U.at(t, an, (t < 0.37 ? cr(0.34, an) - 0.004 : Math.min(0.074, cr(0.42, an))) + d + 0.0012 * Math.sin(an * 5 + t * 40)).toArray()); } cu.push(w); }
      G0.cuff = white(sheet(cu, true));
      // הנקודה והכיוון שמהם והלאה השרוול של הבגד לא מצויר, בתנוחה שבה הרשת שמורה
      const up2 = U.pts(/^(cloth|top)$/), bi = up2.length ? up2[0][3] : 0, inv = new T.Matrix4().fromArray(m.C[bi]).invert(), fp = F.pts(/^(cloth|top)$/), a = U.ax.clone().multiplyScalar(0.44 * U.L).applyMatrix4(inv), b = F.ax.clone().multiplyScalar(F.L).applyMatrix4(new T.Matrix4().fromArray(m.C[fp[0][3]]).invert());
      G0.cutP = new T.Vector4(a.x, a.y, a.z, 0.13); b.sub(a).normalize(); G0.cutD = new T.Vector4(b.x, b.y, b.z, 0);
    }
    return G0;
  }
  // סידור פתוח
  const siddurGeo = () => {
    const L = [[rbox(0.235, 0.006, 0.165, 0.002), 0x1d2c4c, 0, 0, 0]];
    for (const s of [1, -1]) { for (let i = 0; i < 5; i++) L.push([rbox(0.108 - i * 0.002, 0.004, 0.152, 0.001), i % 2 ? 0xe9e2cf : 0xf7f2e4, s * (0.056 - i * 0.0006), 0.005 + i * 0.0035, 0, 0, 0, s * (0.05 + i * 0.012)]); for (let r = 0; r < 11; r++) L.push([new T.BoxGeometry(0.082 - ((r * 7) % 4) * 0.006, 0.0006, 0.0035), 0x5b5648, s * 0.056, 0.0232, -0.058 + r * 0.0115, 0, 0, s * 0.098]); }
    return fuse(L);
  };

  // ================= דמות =================
  const once = (m, k, f) => (m.memo || (m.memo = {}))[k] || (m.memo[k] = f());
  // מאגרי עבודה משותפים (כל דמות מחושבת לבד, אחת אחרי השנייה)
  let N = 0, LR, D, PO;
  const TMP = new Float32Array(4), VA = new Float32Array(3), VB = new Float32Array(3), VC = new Float32Array(3), BQ = new Float32Array(4), WQ = new Float32Array(4);
  const LOCO = ['Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop'];

  // הבגד של הדגמים הרגילים הוא רשת אחת: החלק שמגיע לכתפיים הוא החולצה
  function splitCloth(geo, H) {
    const p = geo.attributes.position, ix = geo.index.array, id = new Map(), up = [], rep = new Int32Array(p.count), top = new Map(), out = [[], []];
    const find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    for (let i = 0; i < p.count; i++) { const k = pkey(p, i, 2e4); if (!id.has(k)) { id.set(k, up.length); up.push(up.length); } rep[i] = id.get(k); }
    for (let i = 0; i < ix.length; i += 3) { const a = find(rep[ix[i]]); up[find(rep[ix[i + 1]])] = a; up[find(rep[ix[i + 2]])] = a; }
    for (let i = 0; i < p.count; i++) { const r = find(rep[i]); top.set(r, Math.max(top.get(r) || -9, p.getY(i))); }
    for (let i = 0; i < ix.length; i += 3) out[top.get(find(rep[ix[i]])) > H * 0.7 ? 0 : 1].push(ix[i], ix[i + 1], ix[i + 2]);
    return out.map((q) => { const g = new T.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(q); g.boundingSphere = geo.boundingSphere; return g; });
  }
  const _brow = new T.Color(0x3a2a20);
  async function buildChar(m, opts) {
    N = NAMES.length;
    if (!LR) { LR = new Float32Array(N * 4); D = new Float32Array(N * 4); PO = new Float32Array(N * 3); }
    // height: גובה הדמות במטרים (הדגמים עצמם שונים זה מזה)
    const SCALE = opts.height ? opts.height / m.H : opts.scale || 1.08, group = new T.Group(), root = new T.Group();
    root.scale.setScalar(SCALE);
    root.position.y = 0.012; // סוליה מעל פני הריצוף (שכבות הקרקע מונחות מילימטרים מעל 0)
    group.add(root);
    const U = {
      uEye: { value: new T.Vector4(m.eye.x, m.eye.y, m.eye.z, m.R) }, uJaw: { value: new T.Vector4(m.hingeY, m.hingeZ, 0, 0) }, uFace: { value: new T.Vector4() },
      uCut: { value: new T.Vector4(0, 0, m.sole, 9) }, uJaw0: { value: m.RP[IX.neck_01 * 3 + 1] + 0.005 }, uSwing: { value: new T.Vector2() }, uHt: { value: new T.Vector2(m.sole, m.H) },
      uSlvP: { value: new T.Vector4(0, 0, 0, 0) }, uSlvD: { value: new T.Vector4(0, 0, 0, 0) }, // שרוול שמאל שמקופל לתפילין
    };
    const bones = m.order.map(() => new T.Bone()), sk = new T.Skeleton(bones, bones.map(() => new T.Matrix4()));
    sk.computeBoneTexture();
    const BM = sk.boneMatrices;
    sk.update = () => {}; // המטריצות נכתבות כאן ישירות
    // השיידר צריך לדעת אילו נתונים יש לרשת (bits), והפנים של כל דמות הן מאגר משלה
    const faces = [], bits = (g) => ({ cl: !!g.attributes.aCl, det: !!g.attributes.aDet }), own = (geo) => {
      if (!PT) return geo;
      // רשת של פנים שדמות אחרת כבר שחררה
      const pool = once(m, 'pool', () => new Map()), old = (pool.get(geo) || []).pop();
      if (old) { old.attributes.aMo.array.fill(0); old.attributes.aMo.needsUpdate = true; faces.push([geo, old.attributes.aMo, old]); return old; }
      const g = new T.BufferGeometry(), a = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3);
      for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
      g.setIndex(geo.index); g.boundingSphere = geo.boundingSphere;
      g.setAttribute('aMo', a);
      faces.push([geo, a, g]);
      return g;
    };
    const meshes = [], add = (geo, mt, shadow) => {
      const o = new T.SkinnedMesh(geo, mt);
      o.bindMode = 'detached';
      o.bind(sk, new T.Matrix4());
      o.matrixAutoUpdate = false;
      o.castShadow = !!shadow && !/^rc(hair|eye)/.test(mt.customProgramCacheKey());
      o.receiveShadow = true;
      root.add(o);
      const kd = mt.userData.kind;
      o.userData.role = kd === 'hair' && mt.userData.brow ? 'brow' : kd === 'hair' && mt.userData.lash ? 'lash' : kd;
      meshes.push(o);
      return o;
    };
    // ---------- צבעים ----------
    const has = (k) => opts[k] !== undefined && opts[k] !== null;
    const hairC = has('hair') ? opts.hair : has('beard') ? opts.beard : 0x4a3323, beardC = has('beard') ? opts.beard : hairC, covered = opts.hat || has('cap');
    // גוון עור: היעד חלקי הצבע הממוצע של המרקם, כדי שעור כהה ייצא חום ולא כתום
    const skinOf = (h) => { const k = new T.Color(0xffffff); if (h !== undefined && h !== null) { const c = new T.Color(h), l = (c.r + c.g + c.b) / 3; c.lerp(new T.Color(l, l * 0.97, l * 0.93), 0.12); k.setRGB(Math.min(1.08, c.r / 0.91), Math.min(1.08, c.g / 0.735), Math.min(1.08, c.b / 0.60)); } return k; }, skinC = skinOf(opts.skin);
    let hatLine = 9, headGeo = null, extra = [];
    if (opts.hat) { const h = once(m, 'hat' + opts.hat, () => hatGeo(m, opts.hat)); headGeo = h.geo; hatLine = h.line; }
    else if (has('cap')) { const h = once(m, 'cap' + opts.cap, () => capGeo(m, opts.cap)); headGeo = h.geo; hatLine = h.line; }
    else if (has('tichel')) headGeo = once(m, 'ti' + opts.tichel, () => tichelGeo(m, opts.tichel));
    else if (has('kippah')) headGeo = once(m, 'kp' + [opts.kippah, opts.kippahPlain, opts.kippahSize], () => kippahGeo(m, opts.kippah, opts.kippahPlain, opts.kippahSize));
    U.uCut.value.w = has('tichel') ? -1 : hatLine;
    if (opts.glasses === 'sun') extra.push(once(m, 'sg', () => sunGeo(m)));
    else if (opts.glasses) extra.push(once(m, 'gl', () => glassesGeo(m)));
    if (opts.payot) extra.push(once(m, 'py' + opts.payot + '_' + hairC, () => payotGeo(m, hairC, opts.payot)));
    if (opts.headphones) extra.push(once(m, 'hp', () => headphonesGeo(m)));
    const topPart = m.parts.find((p) => p.kind === 'top'), botPart = m.parts.find((p) => p.kind === 'bottom');
    const topC = topPart ? new T.Color(has('top') ? opts.top : topPart.color) : null, botC = botPart ? new T.Color(has('bottom') ? opts.bottom : botPart.color) : null;
    const soft = (c, k) => { const l = (c.r + c.g + c.b) / 3; return c.lerp(new T.Color(l, l, l), k); };
    if (topC) soft(topC, m.woman ? 0.18 : 0.32);
    if (botC) soft(botC, 0.12);
    // בד כהה חלק: לא יורד לשחור מוחלט
    for (const c of [topC, botC]) if (c) c.setRGB(Math.max(c.r, 0.095), Math.max(c.g, 0.098), Math.max(c.b, 0.11));
    const wide = m.H / 1.75, apron = has('apron'), pack = has('backpack');
    const dec = new T.Vector4(apron ? 1 : opts.shirtFront ? -1 : 0, m.H, wide, pack ? 1 : 0);
    const cover = m.woman ? m.RP[IX.neck_01 * 3 + 1] - 0.004 : topC ? m.RP[IX.neck_01 * 3 + 1] - 0.075 : 0;
    let cloth = null;
    const roles = { top: [], bottom: [], jeans: null };
    for (const p of m.parts) {
      const tex = { map: p.map || null, normalMap: p.normalMap };
      if (p.map) p.map.colorSpace = T.NoColorSpace;
      if (p.map) p.map.anisotropy = 4;
      if (p.kind === 'body') add(own(p.geo), mat('skin', U, { ...tex, ...bits(p.geo), mo: !!PT, tone: has('tichel') ? opts.tichel : 0, color: skinC, face: 1, dec: new T.Vector4(cover, wide, m.mouthY, m.mouthZ), decA: topC || 0, decB: botC ? botC.clone().multiplyScalar(0.93) : 0 }), true);
      else if (p.kind === 'brow') add(own(p.geo), mat('hair', U, { mo: !!PT, map: p.map, color: new T.Color(hairC).lerp(new T.Color(0x3a2a20), 0.25), soft: 1, side: T.DoubleSide, brow: 1 }));
      else if (p.kind === 'lash') add(p.geo, mat('hair', U, { map: p.map, color: 0x17110d, alpha: 0.5, side: T.DoubleSide, face: 1 }));
      else if (p.kind === 'eye') add(p.geo, mat('eye', U, { map: p.map, tone: opts.eyes || [0x5b3a20, 0x4a3420, 0x6a5232, 0x55663f, 0x4a6478][(hairC >> 3) % 5] }));
      else if (p.kind === 'beard' || p.kind === 'mous') { if (!opts.noBeard) add(own(p.geo), mat('hair', U, { mo: !!PT, map: p.map, color: beardC, side: T.DoubleSide, face: 1, soft: 1 }), p.kind === 'beard'); }
      else if (p.kind === 'hair') { if (!has('tichel')) add(opts.hairFit ? once(m, 'hf' + opts.hairFit + p.name, () => hairFit(m, p.geo, opts.hairFit)) : p.geo, mat('hair', U, { rel: p.rel, det: !opts.hairFit && !!p.geo.attributes.aDet, map: p.map, color: hairC, alpha: 0.45, side: T.DoubleSide, cut: covered ? 'hat' : opts.hairCut ? opts.hairCut : /short03/i.test(p.name) ? 'fringe' : /bob0/i.test(p.name) ? 'bob' : 'none' }), true); }
      else if (p.kind === 'shoes') { const lt = has('shoes'); add(p.geo, mat('shoes', U, { ...bits(p.geo), map: lt ? null : p.map, normalMap: p.normalMap, dec: new T.Vector4(/shoes06/.test(p.name) ? 1 : 0, 0, 0, 0), color: lt ? opts.shoes : /shoes06/.test(p.name) ? 0x5a5656 : /shoes03/.test(p.name) ? 0xbcbcbc : 0x8a8a8a }), true); }
      else if (p.kind === 'bottom' && m.woman) add(p.geo, mat('skirt', U, { ...bits(p.geo), map: null, color: botC, side: T.DoubleSide, dec: new T.Vector4(0, m.H, 0, 0) }), true).userData.role = 'bottom';
      else if (opts.free && p.kind === 'cloth' && !m.woman) {
        // חולצה ומכנס כשתי רשתות, כדי שלכל אדם יהיו צבעים משלו (tint)
        const [g1, g2] = once(m, 'split' + p.name, () => splitCloth(p.geo, m.H));
        roles.top.push(add(g1, mat('cloth', U, { ...bits(g1), normalMap: p.normalMap, color: 0xffffff, dec, decA: apron ? opts.apron : 0, decB: pack ? opts.backpack : 0, side: T.DoubleSide }), true).material);
        const lo = add(g2, mat('cloth', U, { ...bits(g2), ...tex, color: 0xffffff, dec, side: T.DoubleSide }), true).material;
        roles.bottom.push(lo);
        const cg = PT && p.neck && /suit0[246]$/.test(p.name) ? once(m, 'collar', () => collarGeo(m, p.geo, p.neck)) : null;
        if (cg) { const c = add(cg, mat('cloth', U, { color: 0xffffff, side: T.DoubleSide }), true); roles.top.push(c.material); roles.collar = c; c.material.userData.uni.uPat.value.x = -9; }
        roles.jeans = p.map;
        cloth = p.geo;
      } else {
        const c = p.kind === 'top' ? topC : p.kind === 'bottom' ? botC : /suit0/.test(p.name) && opts.suitTone ? new T.Color(opts.suitTone) : new T.Color(0xffffff);
        // חליפה כהה עם גוון (למשל כחול): המרקם שחור, לכן מכפילים בגוון בהיר
        const dye = opts.suitC && /suit0/.test(p.name) && p.kind === 'cloth'; // חליפה מהמכבסה: בלי המרקם השחור, בצבע שנבחר
        add(p.geo, mat('cloth', U, { ...bits(p.geo), ...tex, ...(dye ? { map: null } : {}), color: dye ? new T.Color(opts.suitC) : c, dec: m.woman ? new T.Vector4(2, m.belt, 0, 0) : dec, decA: m.woman ? botC : apron ? opts.apron : 0, decB: pack ? opts.backpack : 0, side: T.DoubleSide }), true);
        if (p.kind === 'top' || p.kind === 'bottom') meshes[meshes.length - 1].userData.role = p.kind;
        if (p.kind !== 'bottom') cloth = p.geo;
      }
    }
    await breathe(true);
    const suit = m.parts.find((p) => /elegantsuit01/.test(p.name) && p.kind === 'cloth');
    if (opts.shirtFront && suit) add(await once(m, 'shirt', () => shirtFront(m, suit.geo)), mat('cloth', U, { color: 0xffffff, vc: true, side: T.DoubleSide }));
    await breathe(true);
    // ---------- חלקים שצמודים לעצם אחת ----------
    const hooks = [], HEADK = opts.head || 1, HK3 = new T.Vector3(HEADK, HEADK, HEADK); // head: ראש גדול יחסית לגוף (ילדים)
    const hook = (bone, geo, kind, o, shadow) => {
      const mt = mat(kind, U, Object.assign({ vc: true, side: T.DoubleSide }, o)), me = new T.Mesh(geo, mt);
      geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0.9, 0), 1.75);
      me.matrixAutoUpdate = false;
      me.castShadow = !!shadow;
      me.receiveShadow = true;
      root.add(me);
      hooks.push([IX[bone], me]);
      return me;
    };
    const isKip = !opts.hat && !has('cap');
    const headMe = headGeo ? hook('head', headGeo, isKip ? 'cloth' : 'acc', { head: 1 }, true) : null, extraMe = [];
    for (const g of extra) extraMe.push(hook('head', g, 'acc', { head: 1 }));
    if (pack) {
      const y = m.RP[IX.spine_03 * 3 + 1] - 0.02, b = bandOf(m, cloth, y - 0.12, y + 0.12, /^spine_0/), c = opts.backpack, c2 = new T.Color(c).multiplyScalar(0.72).getHex();
      const z = b.min.z - 0.062;
      hook('spine_03', once(m, 'bag' + c, () => fuse([[rbox(0.29, 0.41, 0.15, 0.055), c, 0, y - 0.03, z], [rbox(0.23, 0.19, 0.055, 0.026), c2, 0, y - 0.11, z - 0.078], [rbox(0.21, 0.008, 0.008, 0.003), 0xc9c5ba, 0, y - 0.022, z - 0.098], [new T.TorusGeometry(0.028, 0.006, 6, 12, Math.PI), c2, 0, y + 0.17, z + 0.03]])), 'cloth', {}, true);
    }
    if (opts.phone) {
      const h = IX.hand_r * 3, k = IX.middle_01_r * 3, i1 = IX.index_01_r * 3, i4 = IX.pinky_01_r * 3, R = m.RP;
      const f = new T.Vector3(R[k] - R[h], R[k + 1] - R[h + 1], R[k + 2] - R[h + 2]).normalize(), s = new T.Vector3(R[i1] - R[i4], R[i1 + 1] - R[i4 + 1], R[i1 + 2] - R[i4 + 2]).normalize(), n = new T.Vector3().crossVectors(s, f).normalize();
      const g = fuse([[rbox(0.072, 0.15, 0.009, 0.004), 0x101114], [rbox(0.066, 0.138, 0.002, 0.0009), 0x2a3444, 0, 0, 0.005]]);
      s.crossVectors(f, n).normalize();
      g.applyMatrix4(new T.Matrix4().makeBasis(s, f, n).setPosition(R[k] + n.x * 0.03, R[k + 1] + n.y * 0.03, R[k + 2] + n.z * 0.03));
      hook('hand_r', g, 'acc', {});
    }
    let tz = null;
    if (opts.tzitzit) {
      const src = cloth || m.parts.find((p) => p.kind === 'body').geo, y = m.sole + m.H * (suit ? 0.475 : 0.53), re = /^(pelvis|spine_0[12]|thigh_)/;
      let b = bandOf(m, src, y - 0.02, y + 0.06, re);
      if (botPart) b.union(bandOf(m, botPart.geo, y - 0.02, y + 0.06, re));
      if (b.isEmpty()) b.set(new T.Vector3(-0.17, 0, -0.1), new T.Vector3(0.17, 0, 0.1));
      tz = hook('pelvis', once(m, 'tz', () => tzitzitGeo(b, y, m.H * 0.2)), 'acc', {});
      const base = tz.material.onBeforeCompile;
      tz.material.onBeforeCompile = (sh) => { base(sh); sh.uniforms.uSwing = U.uSwing; sh.vertexShader = 'attribute float aT; uniform vec2 uSwing;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz += uSwing * aT; transformed.y += aT * (1.0 - 1.0 / sqrt(1.0 + dot(uSwing, uSwing)));'); };
      tz.material.customProgramCacheKey = () => 'rcTz';
    }
    await breathe(true);

    // ================= תנועה =================
    const RP = m.RP, OFF = m.OFF, KP = RP[1 + IX.pelvis * 3] / SK, BASE = -(RP[IX.foot_l * 3 + 1] - m.ankle);
    const len = (a, b) => Math.hypot(RP[a * 3] - RP[b * 3], RP[a * 3 + 1] - RP[b * 3 + 1], RP[a * 3 + 2] - RP[b * 3 + 2]);
    const LEG = ['l', 'r'].map((s) => ({ a: IX['thigh_' + s], b: IX['calf_' + s], c: IX['foot_' + s], ball: IX['ball_' + s] })), ARM = ['l', 'r'].map((s) => ({ a: IX['upperarm_' + s], b: IX['lowerarm_' + s], c: IX['hand_' + s], mid: IX['middle_01_' + s], idx: IX['index_01_' + s], pin: IX['pinky_01_' + s], cl: IX['clavicle_' + s] }));
    for (const L of LEG.concat(ARM)) {
      L.l1 = len(L.a, L.b);
      L.l2 = len(L.b, L.c);
      const arm = L.mid !== undefined, q = (a, b) => { const o = new Float32Array(4), pz = arm ? -1 : 1; basisQ(o, 0, RP[b * 3] - RP[a * 3], RP[b * 3 + 1] - RP[a * 3 + 1], RP[b * 3 + 2] - RP[a * 3 + 2], 0, arm ? -0.25 : 0, pz); conj(o, 0); return o; };
      L.q1 = q(L.a, L.b);
      L.q2 = q(L.b, L.c);
      if (arm) {
        // כיוון האצבעות, כיוון האגודל ומרכז האחיזה בכף היד
        const h = L.c * 3, f = [0, 1, 2].map((c) => RP[L.mid * 3 + c] - RP[h + c]), t = [0, 1, 2].map((c) => RP[L.idx * 3 + c] - RP[L.pin * 3 + c]);
        L.qh = new Float32Array(4);
        basisQ(L.qh, 0, f[0], f[1], f[2], t[0], t[1], t[2]);
        conj(L.qh, 0);
        L.hl = Math.hypot(...f);
      }
    }
    // IK לשני מקטעים: קובע את D של שני העצמות כך שהשלישית תגיע ל-(x,y,z); (px,py,pz) = לאן פונה הברך/המרפק
    function limb(L, x, y, z, px, py, pz) {
      const a = L.a * 3;
      let dx = x - PO[a], dy = y - PO[a + 1], dz = z - PO[a + 2], d = Math.hypot(dx, dy, dz) || 1e-4;
      const mx = (L.l1 + L.l2) * 0.9995;
      dx /= d; dy /= d; dz /= d;
      d = Math.min(mx, Math.max(Math.abs(L.l1 - L.l2) + 0.01, d));
      const c = (L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c));
      let k = px * dx + py * dy + pz * dz;
      px -= k * dx; py -= k * dy; pz -= k * dz;
      k = 1 / (Math.hypot(px, py, pz) || 1);
      px *= k; py *= k; pz *= k;
      const ux = dx * c + px * s, uy = dy * c + py * s, uz = dz * c + pz * s, b = L.b * 3, e = L.c * 3;
      basisQ(D, L.a * 4, ux, uy, uz, px, py, pz);
      qmul(D, L.a * 4, D, L.a * 4, L.q1, 0);
      PO[b] = PO[a] + ux * L.l1; PO[b + 1] = PO[a + 1] + uy * L.l1; PO[b + 2] = PO[a + 2] + uz * L.l1;
      const vx = PO[a] + dx * d - PO[b], vy = PO[a + 1] + dy * d - PO[b + 1], vz = PO[a + 2] + dz * d - PO[b + 2];
      basisQ(D, L.b * 4, vx, vy, vz, px, py, pz);
      qmul(D, L.b * 4, D, L.b * 4, L.q2, 0);
      const l = L.l2 / (Math.hypot(vx, vy, vz) || 1);
      PO[e] = PO[b] + vx * l; PO[e + 1] = PO[b + 1] + vy * l; PO[e + 2] = PO[b + 2] + vz * l;
    }
    await breathe(true);
    // תנוחת עמידה: גוף ישר, ידיים תלויות לצד הגוף עם כיפוף קל, אצבעות רפויות
    const STAND = new Float32Array(N * 4), GRIP = CLIPS.Driving_Loop, IDLE = CLIPS.Idle_Loop;
    for (let i = 0; i < N; i++) STAND[i * 4 + 3] = 1;
    ARM.forEach((L, k) => {
      const s = k ? -1 : 1, fat = Math.max(0, bandOf(m, cloth || m.parts.find((p) => p.kind === 'body').geo, m.sole + m.H * 0.5, m.sole + m.H * 0.62, /^(pelvis|spine_)/).max.x - 0.15);
      const n3 = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }, dir = (a, b) => n3(RP[b * 3] - RP[a * 3], RP[b * 3 + 1] - RP[a * 3 + 1], RP[b * 3 + 2] - RP[a * 3 + 2]);
      const du = new Float32Array([0, 0, 0, 1]), dl = new Float32Array(4), dh = new Float32Array(4), t = new Float32Array(4), v = new Float32Array(3), r1 = dir(L.a, L.b), r2 = dir(L.b, L.c), r3 = dir(L.c, L.mid);
      const w1 = n3(s * ((m.woman ? 0.10 : 0.13) + fat * 0.9), -0.98, m.woman ? 0.09 : -0.02), w2 = n3(s * (0.02 + fat * 0.4), -0.97, 0.22), w3 = n3(-s * 0.02, -0.985, 0.13);
      arcL(du, 0, ...r1, ...w1);
      dl.set(du);
      vrot(v, 0, du, 0, r2, 0);
      arcL(dl, 0, v[0], v[1], v[2], ...w2);
      dh.set(dl);
      vrot(v, 0, dl, 0, r3, 0);
      arcL(dh, 0, v[0], v[1], v[2], ...w3);
      STAND.set(du, L.a * 4);
      t.set(du); conj(t, 0); qmul(STAND, L.b * 4, t, 0, dl, 0);
      t.set(dl); conj(t, 0); qmul(STAND, L.c * 4, t, 0, dh, 0);
      const side = k ? '_r' : '_l';
      NAMES.forEach((nm, i) => { if (/^(index|middle|ring|pinky|thumb)/.test(nm) && nm.endsWith(side)) qmix(STAND, i * 4, IDLE.rot, i * 4, /^index/.test(nm) ? 0.22 : /^thumb/.test(nm) ? 0.3 : 0.32); });
    });
    const FING = NAMES.map((n) => /^(index|middle|ring|pinky|thumb)/.test(n)), LEGB = NAMES.map((n) => /^(pelvis|thigh|calf|foot|ball)/.test(n)), ARMB = NAMES.map((n) => /^(clavicle|upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)/.test(n));
    const sd = Math.random() * 100, w = { tef: 0, tefS: 0, tefR: 0, loco: 0, sit: 0, ride: 0, air: 0, talk: 0, phone: 0, walk: 1, jog: 0, run: 0 };
    let tef = null, tefM = null;
    const ZERO4 = new T.Vector4(0, 0, 0, 0);
    let ph = Math.random(), v = 0, tt = sd, lx = 0, lz = 0, lr = 0, first = true, yawR = 0, look = [0, 0], eyes = [0, 0], sac = [0, 0], sacT = 0, blinkT = 1 + Math.random() * 3, blink = 0, jaw = 0, jawT = 0, swing = [0, 0], shuffle = 0, brow = 0, clipT = Math.random() * 3;

    function sample(c, t, k, sel) {
      const R0 = c.rot, f = (((t % 1) + 1) % 1) * c.F, a = Math.floor(f) % c.F, b = (a + 1) % c.F, u = f - Math.floor(f);
      for (let i = 0; i < N; i++) {
        if (sel && !sel[i]) continue;
        const o = i * 4;
        // ממוצע שתי תמונות סמוכות וערבוב לתוך התנוחה, בלי הקצאות
        const j = (a * N + i) * 4, l = (b * N + i) * 4, z = R0[j] * R0[l] + R0[j + 1] * R0[l + 1] + R0[j + 2] * R0[l + 2] + R0[j + 3] * R0[l + 3] < 0 ? -u : u, y = 1 - u;
        const qx = R0[j] * y + R0[l] * z, qy = R0[j + 1] * y + R0[l + 1] * z, qz = R0[j + 2] * y + R0[l + 2] * z, qw = R0[j + 3] * y + R0[l + 3] * z;
        const g = LR[o] * qx + LR[o + 1] * qy + LR[o + 2] * qz + LR[o + 3] * qw < 0 ? -k : k, h = 1 - k;
        LR[o] = LR[o] * h + qx * g; LR[o + 1] = LR[o + 1] * h + qy * g; LR[o + 2] = LR[o + 2] * h + qz * g; LR[o + 3] = LR[o + 3] * h + qw * g;
        qnorm(LR, o);
      }
      VA[0] = c.pel[a * 3]; VA[1] = c.pel[a * 3 + 1]; VA[2] = c.pel[a * 3 + 2];
      return VA;
    }
    // FK מעצם אחת והלאה (הסדר: אב לפני בן)
    function fk(from, only) {
      for (let i = from; i < N; i++) {
        const p = PAR[i];
        if (only && !only(i)) continue;
        if (p < 0) { D[0] = LR[0]; D[1] = LR[1]; D[2] = LR[2]; D[3] = LR[3]; continue; }
        qmul(D, i * 4, D, p * 4, LR, i * 4);
        vrot(PO, i * 3, D, p * 4, OFF, i * 3, PO, p * 3);
      }
    }
    const inHand = NAMES.map((n) => (/^(index|middle|ring|pinky|thumb)/.test(n) ? (n.endsWith('_l') ? 1 : 2) : 0));
    const LX = new T.Vector3();

    // st: { moving, spd, jy, sit, seat, ride, talk, look: {x,y,z}|null, eyeOnly, bop, phoneUp }
    function update(dt, st) {
      const g = group.parent || group, gx = g.position.x, gz = g.position.z, yaw = g.rotation.y;
      tt += dt;
      if (first) { lx = gx; lz = gz; lr = yaw; }
      // מהירות אמיתית לפי הדרך שנעשתה: כף הרגל לא מחליקה גם ליד קיר או בקצב תמונות נמוך
      const mv = Math.hypot(gx - lx, gz - lz);
      if (dt > 1e-3) {
        const vn = mv / dt > 16 ? v : mv / dt, dy = G.wrapAngle(yaw - lr);
        v += (vn - v) * ease(st.moving === false ? 16 : 9, dt);
        yawR += (Math.min(6, Math.abs(dy) / dt) - yawR) * ease(10, dt);
        lx = gx; lz = gz; lr = yaw;
      }
      const to = (k, x, r) => (w[k] = first ? x : w[k] + (x - w[k]) * ease(r, dt));
      const ride = !!st.ride, sit = !ride && !!st.sit, air = !ride && !sit && st.jy > 0.05, go = !ride && !sit && v > 0.15;
      shuffle += ((!go && !ride && !sit && yawR > 0.7 ? 1 : 0) - shuffle) * ease(8, dt);
      to('ride', ride ? 1 : 0, 9);
      to('sit', sit ? 1 : 0, 6);
      to('air', air ? 1 : 0, 12);
      to('loco', go ? 1 : 0, 9);
      to('talk', st.talk && !go && !ride ? 1 : 0, 4);
      to('phone', st.phoneUp ? 1 : 0, 5);
      const TP = tef && tef.on && !ride && !go ? tef.pose : null;
      to('tef', TP ? 1 : 0, 4.5);
      to('tefS', TP === 'shema' ? 1 : 0, 4);
      to('tefR', TP === 'read' ? 1 : 0, 4);
      const vs = v / SCALE / KP / SK, CW = CLIPS.Walk_Loop, CJ = CLIPS.Jog_Fwd_Loop, CS = CLIPS.Sprint_Loop; // מהירות ביחידות אורך רגל
      const wj = sm(2.0, 3.3, v), wr = sm(6.8, 9, v);
      to('walk', 1 - wj, 8);
      to('jog', wj * (1 - wr), 8);
      to('run', wj * wr, 8);
      first = false;
      const amp = G.clamp(v / 1.15, 0.45, 1), str = (w.walk * CW.v0 * CW.dur * amp + w.jog * CJ.v0 * CJ.dur + w.run * CS.v0 * CS.dur) || 1;
      ph = (ph + (vs * dt) / str + shuffle * dt * 0.95) % 1;

      // ---------- ערבוב הקליפים ----------
      LR.set(STAND);
      let py = 0, px = 0, pz = 0;
      const wl = Math.max(w.loco * (1 - w.ride) * (1 - w.sit), 0), wm = wl + shuffle * 0.32 * (1 - wl);
      if (wm > 0.01) {
        let acc = 0;
        const ws = [w.walk, w.jog, w.run];
        for (let i = 0; i < 3; i++) {
          if (ws[i] < 0.02) continue;
          acc += ws[i];
          const c = CLIPS[LOCO[i]], q = sample(c, ph + c.ph, wl > 0.02 && acc > ws[i] ? ws[i] / acc : 1);
          px = acc > ws[i] ? G.lerp(px, q[0], ws[i] / acc) : q[0]; py = acc > ws[i] ? G.lerp(py, q[1], ws[i] / acc) : q[1]; pz = acc > ws[i] ? G.lerp(pz, q[2], ws[i] / acc) : q[2];
        }
        // הליכה איטית = צעד קצר יותר; אצבעות רפויות במקום אגרוף
        const k = wm * (w.walk > 0.5 ? amp : 1);
        for (let i = 0; i < N; i++) { const kk = FING[i] ? k * 0.35 : k; if (kk < 0.999) qmix(LR, i * 4, STAND, i * 4, 1 - kk); }
        px *= k; py *= k; pz *= k;
        // הליכה אישית: פחות או יותר תנופת ידיים, נענוע אגן ונטיית גוף
        const g1 = st.gait;
        if (g1 && w.walk > 0.5) {
          if (g1.arm < 1) for (let i = 0; i < N; i++) if (ARMB[i] && !FING[i]) qmix(LR, i * 4, STAND, i * 4, (1 - g1.arm) * 0.8 * wm);
          const sn = Math.sin(ph * 6.2832) * g1.sway * wm;
          turnL(LR, IX.pelvis * 4, 0, 0, sn);
          turnL(LR, IX.spine_02 * 4, g1.lean * 0.6 * wm, 0, -sn * 1.1);
        }
      }
      clipT += dt;
      if (w.air > 0.02) { const c = CLIPS.Jump_Loop, q = sample(c, clipT / c.dur, w.air); py = G.lerp(py, q[1], w.air); }
      if (w.sit > 0.02) { const c = CLIPS.Sitting_Idle_Loop; sample(c, clipT / c.dur, w.sit); }
      if (w.talk > 0.02) { const c = CLIPS.Idle_Talking_Loop; sample(c, clipT / c.dur, w.talk * 0.85, ARMB); }
      if (w.ride > 0.02) { for (let i = 0; i < N; i++) qmix(LR, i * 4, FING[i] ? GRIP.rot : STAND, i * 4, w.ride); }

      // ---------- נשימה, העברת משקל ונטיות ----------
      const still = (1 - wl) * (1 - w.ride), br = Math.sin(tt * (1.55 + wl)) , sh = Math.sin(tt * 0.37 + sd) * 0.6 + Math.sin(tt * 0.21 + sd * 2) * 0.4, sw = G.clamp(sh * 1.7, -1, 1) * still * (1 - w.sit);
      const I0 = IX.pelvis * 4, S1 = IX.spine_01 * 4, S2 = IX.spine_02 * 4, S3 = IX.spine_03 * 4;
      turnL(LR, I0, 0, sw * 0.05, sw * 0.035);
      turnL(LR, S1, 0, -sw * 0.03, -sw * 0.03);
      turnL(LR, S2, -0.010 * br - 0.01 * still, 0, -sw * 0.02);
      turnL(LR, S3, -0.012 * br, Math.sin(tt * 0.31 + sd) * 0.03 * still, 0);
      turnL(LR, IX.clavicle_l * 4, 0, 0, 0.012 * br);
      turnL(LR, IX.clavicle_r * 4, 0, 0, -0.012 * br);
      let R = ride ? st.ride : null, lean = R ? R.lean || 0 : 0;
      if (w.ride > 0.02) {
        const b = (R && R.bend) || 0.12, k = w.ride;
        turnL(LR, I0, -0.10 * k, 0, 0);
        turnL(LR, S1, (b * 0.6 + 0.05) * k, 0, -lean * 0.12 * k);
        turnL(LR, S2, b * 0.5 * k, 0, -lean * 0.12 * k);
        turnL(LR, S3, b * 0.3 * k, 0, 0);
      }
      // גוף נוטה קדימה מעל שולחן עבודה
      if (st.lean) { turnL(LR, S1, st.lean * 0.45, 0, 0); turnL(LR, S2, st.lean * 0.35, 0, 0); turnL(LR, S3, st.lean * 0.2, 0, 0); }
      if (st.talk) { turnL(LR, S3, 0.02 * Math.sin(tt * 2.1), 0.05 * Math.sin(tt * 0.9), 0); }

      // ---------- מבט ----------
      let ty = 0, tp = 0;
      if (st.look) {
        const s = Math.sin(yaw), c = Math.cos(yaw), dx = st.look.x - gx, dz = st.look.z - gz, hy = (RP[IX.head * 3 + 1] + 0.1) * SCALE, d = Math.hypot(dx, dz) || 1;
        ty = Math.atan2(dx * c - dz * s, dx * s + dz * c);
        tp = -Math.atan2((st.look.y || 1.65) - hy, d);
        if (Math.abs(ty) > 1.9) ty = tp = 0; // מאחורי הגב — לא מסובבים את הראש
      }
      if ((sacT -= dt) < 0) { sacT = 0.7 + Math.random() * 2.4; const k = st.look ? 0.05 : 0.22; sac[0] = (Math.random() - 0.5) * k * 2; sac[1] = (Math.random() - 0.5) * k; }
      if (!st.look && still > 0.5 && !st.talk) { ty = Math.sin(tt * 0.23 + sd * 3) * 0.35 * Math.max(0, Math.sin(tt * 0.11 + sd)); tp = 0.04 * Math.sin(tt * 0.31); }
      if (w.tef > 0.02) { ty *= 1 - w.tef; tp = G.lerp(tp, TP === 'arm' ? 0.3 : TP === 'read' ? 0.4 : TP === 'shema' ? 0.16 : 0.02, w.tef); if (TP === 'arm') ty += 0.18 * w.tef; }
      const hyw = G.clamp(ty, -1.05, 1.05), hp = G.clamp(tp, -0.4, 0.45);
      look[0] += (hyw - look[0]) * ease(5, dt);
      look[1] += (hp - look[1]) * ease(5, dt);
      eyes[0] += (G.clamp(ty - look[0], -0.4, 0.4) + sac[0] - eyes[0]) * ease(22, dt);
      eyes[1] += (G.clamp(tp - look[1], -0.2, 0.2) + sac[1] - eyes[1]) * ease(22, dt);

      // ---------- FK של הגוף ----------
      const base = BASE + py * KP, hipX = px * KP + sw * 0.022, hipZ = pz * KP;
      let hy = RP[1] + base - 0.006 * (1 - wl), hx = RP[0] + hipX, hz = RP[2] + hipZ;
      if (w.sit > 0.02) hy = G.lerp(hy, (st.seat || 0.57) / SCALE, w.sit);
      if (w.ride > 0.02 && R) { hx = G.lerp(hx, 0, w.ride); hy = G.lerp(hy, (R.seat[1] - root.position.y) / SCALE, w.ride); hz = G.lerp(hz, R.seat[2] / SCALE, w.ride); }
      PO[0] = hx; PO[1] = hy; PO[2] = hz;
      fk(0);
      // הראש פונה ליעד: שליש בצוואר ושני שלישים בראש, מתוקן לנטיית הגו
      const NK = IX.neck_01, HD = IX.head;
      let hr = -lean * 0.55 * w.ride + (st.bop ? Math.sin(tt * 7) * 0.12 : 0), nod = 0;
      if (st.bop) nod = Math.abs(Math.sin(tt * 7)) * 0.08;
      if (st.talk) { nod += Math.sin(tt * 3.3 + sd) * 0.045 + Math.sin(tt * 5.1) * 0.02; hr += Math.sin(tt * 1.7) * 0.03; }
      else if (st.listen) nod += Math.max(0, Math.sin(tt * 1.1 + sd)) * Math.sin(tt * 6.5) * 0.05;
      // כמה הגו נוטה קדימה (ריצה, רכיבה) — הראש מתיישר
      const s3 = IX.spine_03 * 4, tilt = Math.asin(G.clamp(2 * (D[s3 + 3] * D[s3] + D[s3 + 1] * D[s3 + 2]), -1, 1));
      const fixN = G.clamp(tilt, -0.6, 0.9) * 0.4, sy = Math.atan2(2 * (D[s3 + 3] * D[s3 + 1] + D[s3] * D[s3 + 2]), 1 - 2 * (D[s3] * D[s3] + D[s3 + 1] * D[s3 + 1]));
      const wantY = look[0] - sy * (w.loco > 0.5 ? 0.8 : 0.5);
      turnL(D, NK * 4, -fixN + look[1] * 0.35 + nod * 0.4, wantY * 0.38, hr * 0.4);
      vrot(PO, HD * 3, D, NK * 4, OFF, HD * 3, PO, NK * 3);
      qmul(D, HD * 4, D, NK * 4, LR, HD * 4);
      turnL(D, HD * 4, -fixN * 0.9 + look[1] * 0.65 + nod, wantY * 0.62, hr * 0.6);

      // ---------- רגליים ----------
      if (w.ride > 0.02 && R) {
        const kr = w.ride;
        for (let s = 0; s < 2; s++) {
          const L = LEG[s], F = R.foot[s], f = L.c * 3, sg = s ? -1 : 1, pit = F[3] || 0;
          // F = הנקודה מתחת לכרית כף הרגל; הקרסול נגזר מזווית כף הרגל
          qeuler(pit, sg * 0.10, 0); WQ.set(E4);
          VB[0] = RP[f] - RP[L.ball * 3]; VB[1] = RP[f + 1] - (RP[f + 1] - m.ankle); VB[2] = RP[f + 2] - RP[L.ball * 3 + 2];
          vrot(VA, 0, WQ, 0, VB, 0);
          limb(L, G.lerp(PO[f], F[0] / SCALE + VA[0], kr), G.lerp(PO[f + 1], (F[1] - root.position.y) / SCALE + VA[1], kr), G.lerp(PO[f + 2], F[2] / SCALE + VA[2], kr), sg * (R.knee || 0.12), 0.5, 1);
          qmix(D, L.c * 4, WQ, 0, kr);
          D.set(D.subarray(L.c * 4, L.c * 4 + 4), L.ball * 4);
          vrot(PO, L.ball * 3, D, L.c * 4, OFF, L.ball * 3, PO, f);
        }
      } else if (w.sit > 0.02) {
        for (let s = 0; s < 2; s++) {
          const L = LEG[s], f = L.c * 3, sg = s ? -1 : 1;
          limb(L, G.lerp(PO[f], sg * 0.10 + (s ? 0 : 0.012), w.sit), G.lerp(PO[f + 1], m.ankle, w.sit), G.lerp(PO[f + 2], hz + 0.43 * KP * SK + (s ? 0.05 : -0.02), w.sit), sg * 0.12, 0.5, 1);
          qeuler(0, sg * 0.14, 0); qmix(D, L.c * 4, E4, 0, w.sit);
          D.set(D.subarray(L.c * 4, L.c * 4 + 4), L.ball * 4);
          vrot(PO, L.ball * 3, D, L.c * 4, OFF, L.ball * 3, PO, f);
        }
      } else if (w.air < 0.5) {
        const plant = (1 - wm) * (1 - w.air);
        if (plant > 0.01) for (let s = 0; s < 2; s++) {
          // עמידה: כפות הרגליים נטועות מתחת לירכיים, אחת מעט קדימה, בהונות מעט החוצה
          const L = LEG[s], f = L.c * 3, sg = s ? -1 : 1, fx = sg * (m.woman ? 0.075 : 0.098), fz = RP[f + 2] + (s ? -0.012 : 0.028) * (sd % 2 > 1 ? 1 : -1);
          const free = Math.max(0, -sg * sw) * 0.35; // הרגל הנחה מכופפת מעט
          limb(L, G.lerp(PO[f], fx, plant), G.lerp(PO[f + 1], m.ankle + free * 0.012, plant), G.lerp(PO[f + 2], fz + free * 0.03, plant), sg * 0.16, 0, 1);
          qeuler(free * 0.16, sg * 0.15, 0); qmix(D, L.c * 4, E4, 0, plant);
          D.set(D.subarray(L.c * 4, L.c * 4 + 4), L.ball * 4);
          vrot(PO, L.ball * 3, D, L.c * 4, OFF, L.ball * 3, PO, f);
        }
        if (wm > 0.01) {
          // הנמוכה מבין העקב והבהונות של שתי הרגליים נוגעת בקרקע (בריצה יש שלב באוויר — רק לא שוקעים)
          let lo = 9;
          for (const L of LEG) {
            const f = L.c * 3, b = L.ball * 3;
            VB[0] = 0; VB[1] = -m.ankle; VB[2] = m.heel + 0.02 - RP[f + 2];
            vrot(VA, 0, D, L.c * 4, VB, 0, PO, f);
            lo = Math.min(lo, VA[1]);
            VB[1] = -(RP[b + 1] - (RP[f + 1] - m.ankle)); VB[2] = Math.max(0.03, m.toe - RP[b + 2] - 0.03);
            vrot(VA, 0, D, L.ball * 4, VB, 0, PO, b);
            lo = Math.min(lo, VA[1]);
          }
          const fix = lo < 0 ? -lo : -lo * w.walk * wm;
          for (let i = 0; i < N; i++) PO[i * 3 + 1] += fix;
        }
      }

      // ---------- ידיים ----------
      if (w.ride > 0.02 && R && R.grip) {
        for (let s = 0; s < 2; s++) {
          const L = ARM[s], H = R.grip[s], sg = s ? -1 : 1, a = R.steer || 0, h = L.c * 3, ca = Math.cos(a), sa = Math.sin(a);
          // האצבעות קדימה ולמטה מעל הידית, האגודל פונה פנימה לאורך הציר
          basisQ(BQ, 0, sa * 0.9 - sg * ca * 0.10, -0.42, ca * 0.9 + sg * sa * 0.10, -sg * ca, 0.10, sg * sa);
          qmul(WQ, 0, BQ, 0, L.qh, 0);
          VB[0] = 0; VB[1] = 0; VB[2] = 0;
          for (let c = 0; c < 3; c++) VB[c] = -(RP[L.mid * 3 + c] - RP[h + c]) * 0.62;
          vrot(VA, 0, WQ, 0, VB, 0);
          limb(L, G.lerp(PO[h], H[0] / SCALE + VA[0], w.ride), G.lerp(PO[h + 1], (H[1] - root.position.y + 0.032) / SCALE + VA[1], w.ride), G.lerp(PO[h + 2], H[2] / SCALE + VA[2], w.ride), sg * 0.62, -0.75, -0.35);
          qmix(D, L.c * 4, WQ, 0, w.ride);
          fk(0, (i) => inHand[i] === s + 1);
        }
      } else if (st.hands) {
        // ידיים אל נקודות נתונות: [x, y, z, כמה האצבעות סגורות, כיוון האצבעות x, y, z] במטרים, יחסית לדמות
        for (let s = 0; s < 2; s++) {
          const H = st.hands[s];
          if (!H) continue;
          const L = ARM[s], sg = s ? -1 : 1, h = L.c * 3, curl = H[3] === undefined ? 0.9 : H[3];
          for (let i = 0; i < N; i++) if (inHand[i] === s + 1) qmix(LR, i * 4, GRIP.rot, i * 4, curl);
          if (H.length > 4) basisQ(BQ, 0, H[4], H[5], H[6], -sg, 0.1, 0.12); else basisQ(BQ, 0, -sg * 0.18, -0.35, 0.92, -sg, 0.1, 0);
          qmul(WQ, 0, BQ, 0, L.qh, 0);
          for (let c = 0; c < 3; c++) VB[c] = -(RP[L.mid * 3 + c] - RP[h + c]) * 0.62;
          vrot(VA, 0, WQ, 0, VB, 0);
          limb(L, H[0] / SCALE + VA[0], (H[1] - root.position.y + 0.03) / SCALE + VA[1], H[2] / SCALE + VA[2], sg * 0.75, -0.7, -0.4);
          D.set(WQ, L.c * 4);
          fk(0, (i) => inHand[i] === s + 1);
        }
      } else if (w.tef > 0.02) {
        // שמאל לפנים ומעט כלפי מעלה בזמן הכריכה; ימין על העיניים ב״שמע ישראל״; שתיהן מחזיקות סידור בתפילה
        const q = w.tefR, e = w.tefS, sit2 = w.sit > 0.5 ? 0.42 : 0;
        const go2 = (s, x, y, z, f, th, k, curl) => {
          const L = ARM[s], h = L.c * 3;
          for (let i = 0; i < N; i++) if (inHand[i] === s + 1) qmix(LR, i * 4, GRIP.rot, i * 4, curl);
          basisQ(BQ, 0, f[0], f[1], f[2], th[0], th[1], th[2]);
          qmul(WQ, 0, BQ, 0, L.qh, 0);
          for (let c = 0; c < 3; c++) VB[c] = -(RP[L.mid * 3 + c] - RP[h + c]) * 0.62;
          vrot(VA, 0, WQ, 0, VB, 0);
          const X = x + VA[0], Y = y + VA[1], Z = z + VA[2], sg = s ? -1 : 1;
          limb(L, G.lerp(PO[h], X, k), G.lerp(PO[h + 1], Y, k), G.lerp(PO[h + 2], Z, k), sg * 0.55, -0.85, -0.3);
          qmix(D, L.c * 4, WQ, 0, k);
          fk(0, (i) => inHand[i] === s + 1);
        };
        const hs = m.H, y0 = m.sole;
        go2(0, G.lerp(0.13, 0.095, q), y0 + hs * G.lerp(G.lerp(0.665, 0.60, e), 0.665, q) - sit2, G.lerp(G.lerp(0.40, 0.34, e), 0.335, q), [-0.3 - 0.2 * q, G.lerp(G.lerp(-0.12, -0.42, e), 0.2, q), 0.93], [0.55, 0.8, 0.1], w.tef, 0.35 + 0.2 * q);
        if (e > 0.02 || q > 0.02) {
          VB[0] = -0.012; VB[1] = m.eye.y - 0.006 - RP[HD * 3 + 1]; VB[2] = m.eye.z + 0.034 - RP[HD * 3 + 2];
          vrot(VA, 0, D, HD * 4, VB, 0, PO, HD * 3);
          const a = e / Math.max(0.001, e + q), ex = VA[0], ey = VA[1], ez = VA[2];
          go2(1, G.lerp(-0.095, ex, a), G.lerp(y0 + hs * 0.665 - sit2, ey, a), G.lerp(0.335, ez, a), [G.lerp(0.53, 0.93, a), G.lerp(0.26, 0.34, a), G.lerp(0.8, -0.02, a)], [G.lerp(-0.55, -0.3, a), G.lerp(0.8, 0.94, a), 0.05], Math.max(e, q), G.lerp(0.55, 0.12, a));
        }
      } else if (w.phone > 0.02) {
        // טלפון לאוזן: מרפק למטה ולצד, המכשיר מקביל ללחי
        const L = ARM[1], h = L.c * 3;
        VB[0] = -0.105; VB[1] = m.eye.y - 0.055 - RP[HD * 3 + 1]; VB[2] = 0.03;
        vrot(VA, 0, D, HD * 4, VB, 0, PO, HD * 3);
        limb(L, G.lerp(PO[h], VA[0] - 0.005, w.phone), G.lerp(PO[h + 1], VA[1] - 0.125, w.phone), G.lerp(PO[h + 2], VA[2] + 0.02, w.phone), -0.55, -0.8, 0.25);
        basisQ(BQ, 0, 0.10, 0.93, -0.28, -0.05, 0.28, 0.95);
        qmul(WQ, 0, BQ, 0, L.qh, 0);
        qmix(D, L.c * 4, WQ, 0, w.phone);
        fk(0, (i) => inHand[i] === 2);
      }

      // ---------- מטריצות העצמות ----------
      for (let i = 0; i < m.order.length; i++) {
        const o = m.order[i] === undefined ? 0 : m.order[i], hk = o === IX.head ? HEADK : 1, q = o * 4, C = m.C[i], k = i * 16, x = D[q], y = D[q + 1], z = D[q + 2], u = D[q + 3];
        const a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * u), c = 2 * (x * z + y * u), d = 2 * (x * y + z * u), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - x * u), g1 = 2 * (x * z - y * u), h = 2 * (y * z + x * u), j = 1 - 2 * (x * x + y * y);
        for (let n = 0; n < 16; n += 4) {
          const X = C[n] * hk, Y = C[n + 1] * hk, Z = C[n + 2] * hk;
          BM[k + n] = a * X + b * Y + c * Z;
          BM[k + n + 1] = d * X + e * Y + f * Z;
          BM[k + n + 2] = g1 * X + h * Y + j * Z;
          BM[k + n + 3] = 0;
        }
        BM[k + 12] += PO[o * 3]; BM[k + 13] += PO[o * 3 + 1]; BM[k + 14] += PO[o * 3 + 2]; BM[k + 15] = 1;
      }
      sk.boneTexture.needsUpdate = true;
      for (const [i, me] of hooks) {
        Q1.set(D[i * 4], D[i * 4 + 1], D[i * 4 + 2], D[i * 4 + 3]);
        me.matrix.makeRotationFromQuaternion(Q1);
        VB[0] = -RP[i * 3]; VB[1] = -RP[i * 3 + 1]; VB[2] = -RP[i * 3 + 2];
        if (HEADK !== 1 && i === IX.head) { me.matrix.scale(HK3); VB[0] *= HEADK; VB[1] *= HEADK; VB[2] *= HEADK; }
        vrot(VA, 0, D, i * 4, VB, 0, PO, i * 3);
        me.matrix.elements[12] = VA[0]; me.matrix.elements[13] = VA[1]; me.matrix.elements[14] = VA[2];
        // בישיבה וברכיבה הציציות עולות אל צד הירך
        if (me === tz) { const k = Math.max(w.sit, w.ride); me.matrix.elements[13] += 0.115 * k; me.matrix.elements[14] += 0.03 * k; for (let c = 0; c < 3; c++) me.matrix.elements[c] *= 1 + 0.28 * k; }
        if (me.userData.tef && tefM.warm) for (let c = 0; c < 11; c++) me.matrix.elements[c] *= 1e-4;
        me.matrixWorldNeedsUpdate = true;
      }
      // השרוול נעלם רק כשהזרוע שמתחתיו מוכנה לציור
      if (tefM && tefM.g.cutP && tef && tef.on && tef.box && !U.uSlvP.value.w && tefM.bare.every((q) => q._drawn && !q._wait && !q._skip)) U.uSlvP.value.copy(tefM.g.cutP);
      if (tz) {
        // החוטים תלויים כלפי מטה גם כשהאגן נוטה, ומתנדנדים עם הצעד
        E5[0] = -D[0]; E5[1] = -D[1]; E5[2] = -D[2]; E5[3] = D[3];
        VB[0] = -lean * w.ride; VB[1] = -1; VB[2] = 0;
        vrot(VA, 0, E5, 0, VB, 0);
        const k = 1 / Math.max(0.35, -VA[1]), sx = VA[0] * k + Math.sin(ph * 12.566) * 0.03 * wl, sz = VA[2] * k - Math.min(0.55, v * 0.05) * wl + Math.sin(ph * 12.566 + 1) * 0.10 * wl;
        swing[0] += (sx - swing[0]) * ease(9, dt);
        swing[1] += (sz - swing[1]) * ease(9, dt);
        U.uSwing.value.set(swing[0], swing[1]);
      }
      // ---------- פנים: מצמוץ, עיניים, גבות ולסת ----------
      if ((blinkT -= dt) < 0) { blinkT = Math.random() < 0.15 ? 0.25 : 2 + Math.random() * 4; blink = 1; }
      if (blink > 0) blink = Math.max(0, blink - dt / 0.17);
      const cl = blink > 0 ? Math.sin(blink * Math.PI) : 0;
      if (st.talk) {
        // הברות: פתיחה וסגירה לא סדירות, וקצת חיזוק בתחילת כל מילה (voice.js)
        if ((jawT -= dt) < 0) { jawT = 0.07 + Math.random() * 0.09; jaw = jaw > 0.45 ? 0.08 + Math.random() * 0.2 : 0.55 + Math.random() * 0.45; }
      } else jaw = 0;
      const F = U.uFace.value;
      F.x += (jaw * 0.13 - F.x) * ease(24, dt);
      F.y = Math.max(cl * 0.92, 0.05 + G.clamp(eyes[1], -0.05, 0.2) * 0.5);
      F.z = eyes[0];
      F.w = eyes[1];
      brow += ((st.talk ? 0.0012 + 0.0016 * Math.max(0, Math.sin(tt * 1.3 + sd)) : 0) - brow) * ease(6, dt);
      U.uJaw.value.z = brow - cl * 0.0008;
    }
    // ---------- תפילין ----------
    // o: { box — של יד, wraps — כמה כריכות, head — של ראש, hand — כף היד והאצבע, pose: 'arm' | 'head' | 'shema' | 'read' }; null מסיר הכול
    function setTef(o) {
      if (!o) { if (tef) tef.on = false; if (tefM) dressTef({}); return; }
      if (!tefM) {
        const g = once(m, 'tef', () => tefGeos(m)), K = (b, q, kind, x) => { const me = hook(b, q, kind || 'acc', x || {}, false); me.visible = false; me.userData.tef = 1; return me; };
        tefM = { arm: [K('upperarm_l', g.box), K('upperarm_l', g.up)], wraps: [K('lowerarm_l', g.wraps.clone())], hand: [K('hand_l', g.hand), K('lowerarm_l', g.wrist), K('middle_01_l', g.f1), K('middle_02_l', g.f2)], head: [K('head', g.hbox, 'acc', { head: 1 }), K('head', g.band, 'acc', { head: 1 }), K('head', g.knot, 'acc', { head: 1 }), K('spine_03', g.tails)], bare: [], g };
        if (g.armU) {
          const sc = new T.Color(skinC.r * 0.84, skinC.g * 0.62, skinC.b * 0.49), tc = roles.top[0] ? roles.top[0].color.clone() : topC ? topC.clone() : new T.Color(0xf1f0ea);
          tefM.bare = [K('upperarm_l', g.armU, 'acc', { color: sc }), K('lowerarm_l', g.armF, 'acc', { color: sc }), K('lowerarm_l', g.elbow, 'acc', { color: sc }), K('upperarm_l', g.cuff, 'acc', { color: tc })];
        }
        if (isKip && !headMe) tefM.kip = K('head', once(m, 'kpTef', () => kippahGeo(m, 0x23262e, true, 1)), 'cloth', { head: 1 });
        else if (has('cap')) tefM.kip = K('head', once(m, 'kpTef', () => kippahGeo(m, 0x23262e, true, 1)), 'cloth', { head: 1 });
        tefM.book = new T.Mesh(once(m, 'siddur', siddurGeo), mat('acc', U, { vc: true }));
        tefM.book.visible = false; root.add(tefM.book);
      }
      tef = o; tef.on = true;
      dressTef(o);
    }
    function dressTef(o) {
      const v = (L, on) => { for (const q of L) q.visible = !!on; };
      // לפני הלחיצה הראשונה כל החלקים כבר מצוירים בגודל אפס, כדי שכרטיס המסך יכין אותם מראש
      tefM.warm = o.pose === 'arm' && !o.box;
      if (tefM.warm) { v(tefM.arm, 1); v(tefM.bare, 1); v(tefM.wraps, 1); v(tefM.hand, 1); v(tefM.head, 1); if (tefM.kip) tefM.kip.visible = true; tefM.wraps[0].geometry.setDrawRange(0, Infinity); U.uSlvP.value.copy(ZERO4); return; }
      v(tefM.arm, o.box); v(tefM.bare, o.box); v(tefM.wraps, o.wraps > 0); v(tefM.hand, o.hand); v(tefM.head, o.head);
      tefM.wraps[0].geometry.setDrawRange(0, Math.round((o.wraps || 0) * tefM.g.per));
      if (!o.box) U.uSlvP.value.copy(ZERO4); if (tefM.g.cutD) U.uSlvD.value.copy(tefM.g.cutD);
      // כובע מצחייה ואוזניות יורדים לפני של ראש, וכיפה במקומם
      if (tefM.kip) { tefM.kip.visible = !!o.box; if (has('cap')) { if (headMe) headMe.visible = !o.box; U.uCut.value.w = o.box ? 9 : hatLine; } }
      if (opts.headphones) extraMe[extraMe.length - 1].visible = !o.box;
      tefM.book.visible = o.pose === 'read';
      tefM.book.position.set(0, m.sole + m.H * 0.682, 0.375); tefM.book.rotation.set(0.42, 0, 0);
    }
    update(0, {});
    first = true;
    let fp = null, done = false, asked = false;
    // החלפת צבעים בדמות קיימת: אותו דגם עובר מאדם לאדם
    function tint(o) {
      const fit = (c, k) => { soft(c, k); return c.setRGB(Math.max(c.r, 0.095), Math.max(c.g, 0.098), Math.max(c.b, 0.11)); };
      const tc = o.top !== undefined ? fit(new T.Color(o.top), m.woman ? 0.12 : 0.08) : null, bc = o.bottom !== undefined ? fit(new T.Color(o.bottom), 0.08) : null;
      const hc = new T.Color(o.hair);
      for (const me of meshes) {
        const mt = me.material, r = me.userData.role, un = mt.userData.uni;
        if (r === 'skin') { skinTone = o.skin; skinTint(); if (tc && topPart) un.uDecA.value.copy(tc); if (bc && botPart) un.uDecB.value.copy(bc).multiplyScalar(0.93); }
        else if (r === 'hair') mt.color.copy(hc);
        else if (r === 'brow') mt.color.copy(hc).lerp(_brow, 0.25);
        else if (r === 'top' && tc) { mt.color.copy(tc); if (m.woman && bc) un.uDecA.value.copy(bc); }
        else if (r === 'bottom' && bc) mt.color.copy(bc);
      }
      if (tc) for (const mt of roles.top) mt.color.copy(tc);
      if (bc) for (const mt of roles.bottom) {
        const j = o.jeans ? roles.jeans : null, w = j || white1;
        if (mt.map !== w) mt.map = w;
        // ג׳ינס: המרקם כבר כחול, הצבע רק מבהיר או מכהה אותו
        if (j) mt.color.setScalar(0.62 + bc.b * 0.7);
        else mt.color.copy(bc);
      }
    }
    // עור ופנים: id — מרקם (m1..m7, f1..f7), w — משקל לכל צורת פנים
    const skinMe = meshes.find((o) => o.userData.role === 'skin'), sk0 = (m.parts.find((p) => p.kind === 'body') || {}).sk;
    let dressed = false, skinWant = sk0, skinTone = opts.skin;
    function skinTint() {
      const k = skinOf(skinTone), id = skinMe.userData.sk || sk0, a = PT && id && PT.raw[id].avg, b = PT && PT.raw.m1.avg;
      if (a && dressed) {
        // רק חלק מהגוון מגיע מהיעד: לכל מרקם יש גוון עור טבעי משלו
        const q = [(k.r * b[0] * 0.87) / a[0], (k.g * b[1] * 0.87) / a[1], (k.b * b[2] * 0.87) / a[2]], g = (q[0] + q[1] + q[2]) / 3;
        const c = q.map((x) => Math.min(2, G.lerp(g, x, 0.45))), l = (c[0] * a[0] + c[1] * a[1] + c[2] * a[2]) / 3, cap = Math.min(1, 0.46 / l); // עור בהיר לא נשרף בשמש
        k.setRGB(c[0] * cap, c[1] * cap, c[2] * cap);
      }
      skinMe.material.color.copy(k);
    }
    function person(id, w) {
      if (!PT) return;
      for (const [g, a] of faces) { faceWrite(m, g, a.array, w); a.needsUpdate = true; }
      dressed = !!id;
      skinWant = id || sk0;
      skinTex(skinWant).then((t) => { if (t && skinWant === (id || sk0)) { skinMe.material.map = t; skinMe.userData.sk = skinWant; skinTint(); } }).catch(() => {});
    }
    // pat: { t סוג, s צפיפות, a עוצמה, k סריגה, c צבע, b כפתורים, n צווארון סרוג, f חוזק הקפלים, o היסט }
    function pattern(q) {
      for (const me of meshes) {
        const un = me.material.userData.uni, r = me.userData.role;
        if (!un.uPat || (r !== 'cloth' && r !== 'top' && r !== 'skirt' && r !== 'bottom')) continue;
        const top = r === 'top' || roles.top.includes(me.material);
        un.uPat.value.set(top ? q.t || 0 : 0, q.s || 1, q.a === undefined ? 1 : q.a, top ? q.k || 0 : 0);
        un.uSty.value.set(top ? q.b || 0 : 0, top ? q.n || 0 : 0, (q.f || 1) * (r === 'bottom' && m.woman ? 0.8 : 1), (q.o || 0) + (top ? 0 : 0.4));
        if (q.c !== undefined) un.uPatC.value.set(q.c);
      }
      if (roles.collar) { const un = roles.collar.material.userData.uni; un.uSty.value.x = 0; un.uSty.value.y = 0; if (!q.b) un.uPat.value.x = -9; }
    }
    return {
      group, update, tint, person, pattern, tefillin: setTef, height: m.H * SCALE,
      teleport() { first = true; },
      // כל החלקים כבר צוירו פעם אחת באמת (js/engine.js בונה ברקע, חלק אחרי חלק)
ready() {
        if (done) return true;
        const all = meshes.concat(hooks.map((h) => h[1]));
        // עד שהכול מוכן מציירים גם חלקים שמחוץ למסך (נעליים), אחרת הבדיקה לא תסתיים כשעומדים קרוב
        if (!asked) { asked = true; for (const o of all) { o._cull = o.frustumCulled; o.frustumCulled = false; } }
        if (!all.every((o) => o._drawn && !o._wait && !o._skip)) return false;
        for (const o of all) o.frustumCulled = o._cull;
        return (done = true);
      },
      // איפה אנחנו במחזור ההליכה (0..1) — לתזמון קול הצעדים
      gait: () => ph,
      get speed() { return v; },
      // גוף ראשון: 'head' — הראש והכובע מוסתרים, 'all' — הכול מוסתר אבל הצל נשאר על הקרקע
      firstPerson(m1) {
        if (fp === m1) return;
        fp = m1;
        U.uCut.value.x = m1 ? 1 : 0;
        U.uCut.value.y = m1 === 'all' ? 1 : 0;
        for (const [, me] of hooks) me.visible = m1 !== 'all' || me.castShadow;
      },
      textures: () => { const s = new Set(); for (const o of meshes) for (const k of ['map', 'normalMap']) if (o.material[k]) s.add(o.material[k]); return [...s]; },
      dispose() { for (const [geo, , g] of faces) { const pool = once(m, 'pool', () => new Map()); if (!pool.has(geo)) pool.set(geo, []); pool.get(geo).push(g); } faces.length = 0; sk.boneTexture.dispose(); for (const o of meshes) o.material.dispose(); for (const [, me] of hooks) me.material.dispose(); },
      debug: { U, sk, w, m, NAMES },
    };
  }

  // השליח (השחקן)
  // look: מה שהשחקן בחר בחנויות — כובע או כיפה, משקפיים, תספורת ופאות (js/shopin.js)
  G.loadRealChar = function (ver, onReady, onFail, look) {
    Promise.all([anims(ver), peopleTex(ver)])
      .then(() => model('shaliach', () => window.SHALIACH_GLB))
      .then((m) => {
        window.SHALIACH_GLB = null;
        return buildChar(m, Object.assign({ hat: 'chabad', tzitzit: true, shirtFront: true, hair: 0x3f2c1e, beard: 0x38271b }, look));
      })
      .then(warm)
      .then(onReady)
      .catch((e) => {
        console.error('realchar', e);
        if (onFail) onFail(e);
      });
  };
  // דמות ברחוב: key = moshe | haredi | suit | worker | dati | striped | secular1 | secular2 (קובץ data/npc_<key>.js)
  G.loadNPCChar = function (ver, key, opts, onReady, onFail) {
    Promise.all([anims(ver), peopleTex(ver), models[key] ? 0 : loadScript('data/npc_' + key + '.js?v=' + dataV('npc_' + key, ver))])
      .then(() => model(key, () => window.NPC_GLB[key]))
      .then((m) => {
        if (window.NPC_GLB) window.NPC_GLB[key] = null;
        return buildChar(m, opts);
      })
      .then(warm)
      .then(onReady)
      .catch((e) => {
        console.error('npcchar', key, e);
        if (onFail) onFail(e);
      });
  };
  // המרקמים עולים לכרטיס המסך אחד־אחד לפני שהדמות מופיעה, ולא כולם באותה תמונה
  async function warm(rc) {
    if (G.renderer) for (const t of rc.textures()) {
      if (t.userData_up) continue;
      t.userData_up = true;
      G.renderer.initTexture(t);
      await nextFrame();
    }
    return rc;
  }
})();
