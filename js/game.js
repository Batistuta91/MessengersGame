// השליחים: אין פה רגע דל — לוגיקת המשחק הראשית
(function () {
  'use strict';
  const G = window.G, T = THREE, A = G.Audio;
  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = 'shluchim-demo-v1';
  const SQ = Math.SQRT1_2;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  // גם במחשב מוצג המסך של הטלפון (js: phoneUI, כיבוי בתפריט ההשהיה). isTouch נשאר רק לביצועים ולטקסטים של מכשיר מגע
  document.body.classList.toggle('touch', isTouch);
  document.body.classList.toggle('desk', !isTouch);
  const ACT = isTouch ? 'כפתור הפעולה' : 'E';

  // ================= רנדרר וסצנה =================
  const canvas = $('game');
  const renderer = G.makeRenderer(canvas);
  // כרטיס המסך איבד את ההקשר (בדרך כלל חוסר זיכרון) — מודיעים במקום מסך שחור
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    window.dispatchEvent(new ErrorEvent('error', { message: 'WebGL context lost (graphics memory) - reload the page (F5)' }));
  });
  renderer.setPixelRatio(1);
  G.renderer = renderer; // js/realchar.js מעלה מרקמים לכרטיס המסך בהדרגה
  if (G.SMOOTH) document.body.classList.add('smooth');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  scene.background = new T.Color(0x8ecae6);
  scene.fog = new T.FogExp2(0x8ecae6, 0.0012);
  // שתי מצלמות: איזומטרית (מבט על) וגוף שלישי (מאחורי הדמות, כמו GTA)
  const camO = new T.OrthographicCamera(-10, 10, 10, -10, 30, 280);
  const camP = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 980);
  let camera = camO;
  let room3 = null; // חדר פנימי שמצויר במקום העיר (מאפיית המצות)
  const tp = { yaw: 0, pitch: 0.22, vanOff: 0, lookT: 0, dist: 4.4 };
  const CAM_OFF = new T.Vector3(70, 70, 70);
  const CAM_DIR = CAM_OFF.clone().normalize();
  const camTarget = new T.Vector3(-12, 0, -4);
  let viewH = 30;

  const hemi = new T.HemisphereLight(0xe8f2ff, 0x6b5a3a, 0.65);
  // השמש ושתי מפות הצל שלה: js/sky.js
  const SKY = G.SKY, sunRig = SKY.makeSun(scene, isTouch), sun = sunRig.sun;
  scene.add(hemi);
  scene.fogNode = SKY.fog(scene);

  // העיר האמיתית (הוד השרון מ-OpenStreetMap) אם הנתונים נטענו; אחרת העיר הישנה
  const W = window.CITY_DATA ? G.buildCity(scene, window.CITY_DATA) : G.buildWorld(scene);
  const SPOT = W.spots || {};

  // ================= עיבוד תמונה: קווי מתאר, גלואו, תיקון צבע וּויניֶט =================
  const post = (function () {
    const ok = true;
    if (!ok) return null;
    const depthTex = new T.DepthTexture(1, 1);
    depthTex.type = T.UnsignedIntType;
    // טווח רחב: קירות בשמש ומנורות לא נחתכים בלבן לפני תיקון הצבע
    const HDR = G.SMOOTH && !isTouch ? T.HalfFloatType : T.UnsignedByteType;
    const flt = G.SMOOTH ? T.LinearFilter : T.NearestFilter;
    // צבע מעל 1 בחצי מהזיכרון: 11 סיביות לערוץ, בלי אלפא
    const slim = HDR === T.HalfFloatType && !/[?&]gl=1/.test(location.search) && !!navigator.gpu;
    const rt = new T.WebGLRenderTarget(1, 1, { minFilter: flt, magFilter: flt, depthTexture: depthTex, depthBuffer: true, type: slim ? T.UnsignedInt101111Type : HDR, format: slim ? T.RGBFormat : T.RGBAFormat });
    const post0 = {
      uniforms: {
        tColor: { value: rt.texture }, tDepth: { value: depthTex }, res: { value: new T.Vector2(1, 1) },
        cnear: { value: 1 }, cfar: { value: 100 }, persp: { value: 0 }, night: { value: 0 }, uSmooth: { value: G.SMOOTH ? 1 : 0 },
        // בטלפון: חצי מהדגימות של הצל הרך
        aoQ: { value: isTouch ? 0 : 1 },
        // זוהר רך וקרני שמש (js/perf.js מכבה אותם ברמות הנמוכות)
        tBloom: { value: null }, tRays: { value: null }, fxOn: { value: 0 }, rayC: { value: new T.Color(0, 0, 0) },
        // צל פינות מלא (חצי רזולוציה), כביש רטוב שמשקף את התמונה, ותיקון צבע
        tAO: { value: null }, aoOn: { value: 0 }, wet: { value: 0 }, pj: { value: new T.Vector2(1, 1) }, camM4: { value: new T.Matrix4() }, knee: { value: HDR === T.HalfFloatType ? 0.6 : 0.8 }, grade: { value: new T.Vector3(1, 1.05, 0.12) }, warm: { value: new T.Color(1, 1, 1) },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 res; uniform float cnear; uniform float cfar; uniform float persp; uniform float night; uniform float uSmooth; uniform float aoQ; uniform sampler2D tBloom, tRays; uniform float fxOn; uniform vec3 rayC;
        uniform sampler2D tAO; uniform float aoOn, wet, knee; uniform vec2 pj; uniform mat4 camM4; uniform vec3 grade, warm;
        varying vec2 vUv;
        float Z(vec2 uv){
          float d = texture2D(tDepth, uv).x;
          return persp > 0.5 ? (cnear * cfar) / (cfar - d * (cfar - cnear)) : cnear + d * (cfar - cnear);
        }
        float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        #ifdef WET
        // כביש רטוב: העיר שטוחה, אז כל פיקסל בגובה הקרקע משקף את מה שכבר צויר על המסך
        vec3 wetRoad(vec3 c, float z){
          vec3 v = vec3((vUv * 2.0 - 1.0) * pj * z, -z), w = (camM4 * vec4(v, 1.0)).xyz;
          if (z > 90.0 || abs(w.y - 0.08) > 0.13) return c;
          vec3 cam = camM4[3].xyz, d = normalize(w - cam);
          float g = 1.0 - max(-d.y, 0.0), pn = vn(w.xz * 0.16) * 0.6 + vn(w.xz * 0.47) * 0.3 + vn(w.xz * 1.7) * 0.1, pud = smoothstep(0.55, 0.66, pn);
          float fr = mix(0.05 + 0.34 * pow(g, 4.0), 0.14 + 0.6 * pow(g, 3.0), pud), j = hh(gl_FragCoord.xy);
          vec3 rd = vec3(d.x, -d.y, d.z) + (vec3(vn(w.xz * 7.0), vn(w.xz * 5.0 + 9.0), vn(w.zx * 7.0 + 3.0)) - 0.5) * mix(vec3(0.05, 0.22, 0.05), vec3(0.012, 0.03, 0.012), pud);
          vec3 rv = (vec4(rd, 0.0) * camM4).xyz;
          float st = 0.35, t = st * (0.4 + j); vec3 hit = vec3(0.0); float ok = 0.0;
          for (int i = 0; i < 18; i++) {
            vec3 q = v + rv * t; if (q.z > -0.2) break;
            vec2 uv = q.xy / (-q.z * pj) * 0.5 + 0.5; if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0) break;
            float dz = -q.z - Z(uv);
            if (dz > 0.0 && dz < st * 1.6 + 0.4) {
              // חידוד הפגיעה: ארבעה חצאים, בלי גרגירים
              float a = t - st / 1.3, b = t;
              for (int k = 0; k < 4; k++) { float m = (a + b) * 0.5; vec3 qm = v + rv * m; vec2 um = qm.xy / (-qm.z * pj) * 0.5 + 0.5; if (-qm.z > Z(um)) { b = m; uv = um; } else a = m; }
              vec2 e = smoothstep(vec2(0.0), vec2(0.06, 0.3), vec2(min(uv.x, 1.0 - uv.x), 1.0 - uv.y));
              hit = min(texture2D(tColor, uv).rgb, vec3(1.6)) * (1.0 + 0.5 * night); ok = e.x * e.y; break;
            }
            t += st; st *= 1.3;
          }
          // דשא רטוב לא משקף
          float gr = max(smoothstep(1.02, 1.25, c.g / (max(c.r, c.b) + 0.004)), 1.0 - smoothstep(-0.008, 0.012, w.y));
          fr = min(fr * (1.0 + 0.9 * night), 0.85);
          return mix(c, hit, ok * fr * wet * (1.0 - 0.9 * gr) * (1.0 - smoothstep(55.0, 90.0, z)));
        }
        #endif
        void main(){
          vec2 px = 1.0 / res;
          vec3 c = texture2D(tColor, vUv).rgb;
          // מראה חלק, מבט מלמעלה: טשטוש ״מיניאטורה״ בחלק העליון והתחתון של המסך
          #ifndef PERSP
          if (uSmooth > 0.5 && persp < 0.5) {
            float tb = smoothstep(0.2, 0.5, abs(vUv.y - 0.5)) * 3.5;
            if (tb > 0.05) {
              vec3 acc = c;
              for (int i = 0; i < 12; i++) {
                float a = float(i) * 2.399;
                acc += texture2D(tColor, vUv + vec2(cos(a), sin(a)) * sqrt(float(i + 1) / 12.0) * tb * px).rgb;
              }
              c = acc / 13.0;
            }
          }
          #endif
          float zc = Z(vUv);
          #ifdef EDGE
          float zn = Z(vUv + vec2(0.0, px.y)), zs = Z(vUv - vec2(0.0, px.y)), ze = Z(vUv + vec2(px.x, 0.0)), zw = Z(vUv - vec2(px.x, 0.0));
          float edge;
          if (persp > 0.5) {
            // בפרספקטיבה 1/z לינארי על משטחים — קו מתאר רק בשפת עצם קרוב
            float wc = 1.0 / zc;
            float lw = (1.0 / zn + 1.0 / zs + 1.0 / ze + 1.0 / zw) - 4.0 * wc;
            edge = smoothstep(0.06, 0.22, -lw / wc) * (1.0 - smoothstep(60.0, 140.0, zc));
          } else {
            edge = smoothstep(0.25, 0.9, zn + zs + ze + zw - 4.0 * zc);
          }
          c *= 1.0 - mix(0.5, 0.12, uSmooth) * edge;
          #endif
          #ifdef WET
          c = wetRoad(c, zc);
          #endif
          // צל רך בפינות (AO): הפיקסל ״עמוק״ יותר מהממוצע של שני שכנים נגדיים = פינה/מגע עם הקרקע.
          // ממוצע הרמוני בפרספקטיבה (1/z לינארי על משטח) — משטח שטוח לא מוחשך
          float ao = 0.0;
          #ifdef AOMAP
          {
            // הגדלה לפי עומק: לוקחים רק דגימות מאותו משטח — בלי הילות בשפות
            vec2 h = res * 0.5, f = vUv * h - 0.5, i0 = floor(f), k = f - i0; float ws = 1e-4;
            for (int i = 0; i < 4; i++) {
              vec2 o = vec2(mod(float(i), 2.0), floor(float(i) / 2.0)), uv = (i0 + o + 0.5) / h;
              vec2 bw = mix(1.0 - k, k, o); float w = (bw.x * bw.y + 0.01) / (0.01 + abs(Z(uv) - zc) / zc);
              ao += texture2D(tAO, uv).r * w; ws += w;
            }
            ao = 1.0 - ao / ws;
          }
          #else
          {
          float rad = persp > 0.5 ? clamp(48.0 / zc, 2.0, 11.0) : 7.0;
          for (int i = 0; i < 4; i++) {
            float a = float(i) * 0.785398 + 0.3;
            for (int k = 1; k <= 2; k++) {
              #ifndef AOFULL
              if (k == 2) break;
              #endif
              // היסט בפיקסלים שלמים — שתי הדגימות סימטריות בדיוק, אחרת גם משטח שטוח מוחשך
              vec2 o = floor(vec2(cos(a), sin(a)) * rad * float(k) * 0.6 + 0.5) * px;
              float za = Z(vUv + o), zb = Z(vUv - o);
              float d = persp > 0.5 ? zc - 2.0 / (1.0 / za + 1.0 / zb) : zc - 0.5 * (za + zb);
              // הפרש גדול = עצם שעומד לפני רקע רחוק, לא פינה — בלי ״הילה״ סביב דמויות
              ao += smoothstep(0.08, 0.5, d) * (1.0 - smoothstep(0.7, 1.4, d));
            }
          }
          #ifdef AOFULL
          ao /= 8.0;
          #else
          ao /= 4.0;
          #endif
          ao *= 0.42;
          if (persp > 0.5) ao *= 1.0 - smoothstep(50.0, 110.0, zc);
          }
          #endif
          // הצל פוגע באור הסביבה, כמעט לא במשטח שהשמש מאירה ישירות
          c *= 1.0 - ao * mix(1.0, 0.55, smoothstep(0.35, 0.95, dot(c, vec3(0.299, 0.587, 0.114))));
          vec3 b = vec3(0.0);
          #ifdef FX
            c += texture2D(tBloom, vUv).rgb * (0.10 + 0.42 * night);
            c += rayC * texture2D(tRays, vUv).r;
          #else
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.7853981;
            vec3 s = texture2D(tColor, vUv + vec2(cos(a), sin(a)) * px * 2.5).rgb;
            b += max(s - vec3(0.72), vec3(0.0));
          }
          #endif
          c += b * (0.05 + 0.16 * night);
          // תיקון צבע: חשיפה ואיזון לפי השעה, כתף רכה לאורות, ומעט ניגודיות — בלי לשנות את הלבן
          c *= grade.x * warm;
          vec3 ov = max(c - knee, vec3(0.0)); c = min(c, vec3(knee)) + (1.0 - knee) * (1.0 - exp(-ov / (1.0 - knee)));
          c = min(c * 0.96 / (knee + (1.0 - knee) * 0.632), vec3(1.0));
          float l = dot(c, vec3(0.299, 0.587, 0.114));
          c = max(mix(vec3(l), c, grade.y), vec3(0.0));
          c = mix(c, c * c * (3.0 - 2.0 * c), grade.z);
          vec2 q = vUv - 0.5;
          c *= 1.0 - dot(q, q) * mix(0.34, 0.5, night);
          gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
        }`,
      depthTest: false, depthWrite: false,
    };
    const rtUni = (m) => { for (const k in m.uniforms) if (/^(t[A-Z]?\w*|d)$/.test(k) && k !== 'th') m.uniforms[k].rt = true; return m; };
    // גרסה נפרדת לכל צירוף של אפקטים: כרטיס המסך מריץ רק את מה שבאמת דולק
    const variants = {}, mat = post0;
    const variant = (o) => {
      const k = Object.keys(o).filter((n) => o[n]).join();
      return variants[k] || (variants[k] = rtUni(new T.ShaderMaterial(Object.assign({}, post0, { defines: k ? Object.fromEntries(k.split(',').map((n) => [n, '1'])) : {} }))));
    };
    const pick = (c) => variant({ PERSP: c.p, FX: c.fx, AOMAP: c.ao, WET: c.p && c.wet, EDGE: !c.p || !G.SMOOTH, AOFULL: !isTouch && (!c.p || c.full) });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    quad.frustumCulled = false;
    const pscene = new T.Scene();
    pscene.add(quad);
    const pcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // ---------- שלבים נוספים במראה החלק: זוהר, קרני שמש והחלקת קצוות ----------
    const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const pass = (uniforms, fs) => rtUni(new T.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false }));
    const small = (type) => new T.WebGLRenderTarget(1, 1, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, type: type || T.UnsignedByteType });
    let F = null;
    const U0 = post0.uniforms;
    function makeFx() {
      const f = { a: small(HDR), b: small(HDR), r: small(), full: small(), ao: small(), ao2: small() };
      // צל סביבה: מיקום ונורמל משוחזרים מהעומק, 10 דגימות בספירלה; סיבוב קבוע של 4×4 שהטשטוש מבטל בדיוק
      const AOH = 'uniform sampler2D d; uniform float cnear, cfar, persp; uniform vec2 pj, res; varying vec2 vUv; float Z(vec2 uv){ float q = texture2D(d, uv).x; return persp > 0.5 ? (cnear * cfar) / (cfar - q * (cfar - cnear)) : cnear + q * (cfar - cnear); }\n';
      const au = { d: { value: depthTex }, cnear: U0.cnear, cfar: U0.cfar, persp: U0.persp, pj: U0.pj, res: U0.res, t: { value: null } };
      f.aoP = pass(au, AOH + `vec3 P(vec2 uv){ uv = (floor(uv * res) + 0.5) / res; float z = Z(uv); return vec3((uv * 2.0 - 1.0) * pj * (persp > 0.5 ? z : 1.0), z); }
        void main(){ vec2 px = 1.0 / res; vec3 p = P(vUv); float fade = persp > 0.5 ? 1.0 - smoothstep(60.0, 120.0, p.z) : 1.0;
          if (fade < 0.01) { gl_FragColor = vec4(1.0); return; }
          vec3 r = P(vUv + vec2(px.x, 0.0)) - p, l = p - P(vUv - vec2(px.x, 0.0)), u = P(vUv + vec2(0.0, px.y)) - p, b = p - P(vUv - vec2(0.0, px.y));
          vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b)); if (dot(n, persp > 0.5 ? p : vec3(0.0, 0.0, 1.0)) > 0.0) n = -n;
          float R = 1.1, rad = clamp(R * res.y / (2.0 * pj.y * (persp > 0.5 ? p.z : 1.0)), 4.0, 90.0), sum = 0.0;
          vec2 g = mod(floor(gl_FragCoord.xy), 4.0); float ph = (mod(g.x * 4.0 + g.y * 7.0 + floor(g.x * 0.5) * 3.0, 16.0) + 0.5) / 16.0;
          for (int i = 0; i < 10; i++) { float k = (float(i) + ph) / 10.0, a = (float(i) * 2.399963 + ph * 6.2831); vec2 uv = vUv + vec2(cos(a), sin(a)) * k * rad * px; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) continue; vec3 q = P(uv) - p;
            float dd = dot(q, q); sum += max(dot(q, n) - 0.012 - 0.0022 * p.z, 0.0) / (dd + 0.02) * sqrt(dd) * max(0.0, 1.0 - dd / (R * R * 1.6)); }
          gl_FragColor = vec4(vec3(mix(1.0, clamp(1.0 - sum * 0.21, 0.25, 1.0), fade)), 1.0); }`);
      f.aoB = pass(au, AOH + `uniform sampler2D t; void main(){ vec2 px = 2.0 / res; float z = Z(vUv), a = 0.0, w = 0.0;
          for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec2 uv = vUv + (vec2(float(x), float(y)) - 1.5) * px; float k = max(0.0, 1.0 - abs(Z(uv) - z) / (0.08 + z * 0.03)); a += texture2D(t, uv).r * k; w += k; }
          gl_FragColor = vec4(vec3(w > 0.01 ? a / w : 1.0), 1.0); }`);
      // אזורים בהירים; באלפא: שמיים גלויים (לקרני השמש)
      f.bright = pass({ t: { value: rt.texture }, d: { value: depthTex }, px: { value: new T.Vector2() }, th: { value: 0.8 } },
        'uniform sampler2D t, d; uniform vec2 px; uniform float th; varying vec2 vUv; void main(){ vec3 c = vec3(0.0); float s = 0.0;' +
        ' for (int i = 0; i < 4; i++) { vec2 o = (vec2(mod(float(i), 2.0), floor(float(i) / 2.0)) * 2.0 - 1.0) * px; vec3 q = texture2D(t, vUv + o).rgb; float k = step(0.99999, texture2D(d, vUv + o).x); float l = max(q.r, max(q.g, q.b)); q = min(q, vec3(3.0)); c += q * smoothstep(th, th + 0.25, l) * (1.0 - 0.85 * k); s += k * min(l, 1.6); }' +
        ' gl_FragColor = vec4(c * 0.25, s * 0.25); }');
      f.blur = pass({ t: { value: null }, o: { value: new T.Vector2() } },
        'uniform sampler2D t; uniform vec2 o; varying vec2 vUv; void main(){ vec4 c = texture2D(t, vUv) * 0.227; c += (texture2D(t, vUv + o * 1.385) + texture2D(t, vUv - o * 1.385)) * 0.316; c += (texture2D(t, vUv + o * 3.231) + texture2D(t, vUv - o * 3.231)) * 0.0703; gl_FragColor = vec4(c.rgb, texture2D(t, vUv).a); }');
      f.rays = pass({ t: { value: null }, s: { value: new T.Vector2(0.5, 0.5) } },
        'uniform sampler2D t; uniform vec2 s; varying vec2 vUv; void main(){ vec2 d = (s - vUv) / 26.0; vec2 p = vUv + d * fract(sin(dot(vUv, vec2(12.99, 78.23))) * 43758.5); float a = 0.0, w = 1.0; for (int i = 0; i < 24; i++) { vec2 q = clamp(p, 0.0, 1.0); a += texture2D(t, q).a * w * exp(-dot(q - s, q - s) * 14.0); w *= 0.95; p += d; } gl_FragColor = vec4(vec3(a / 11.0), 1.0); }');
      f.aa = pass({ t: { value: f.full.texture }, px: { value: new T.Vector2() } },
        // FXAA קצר, ורעש זעיר שמעלים פסים בשמיים
        'uniform sampler2D t; uniform vec2 px; varying vec2 vUv; float L(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); } void main(){ vec3 m = texture2D(t, vUv).rgb; float a = L(texture2D(t, vUv + vec2(-1.0, -1.0) * px).rgb), b = L(texture2D(t, vUv + vec2(1.0, -1.0) * px).rgb), c = L(texture2D(t, vUv + vec2(-1.0, 1.0) * px).rgb), e = L(texture2D(t, vUv + vec2(1.0, 1.0) * px).rgb), l = L(m);' +
        ' float mn = min(l, min(min(a, b), min(c, e))), mx = max(l, max(max(a, b), max(c, e))); vec3 o = m; if (mx - mn > max(0.035, mx * 0.1)) { vec2 d = vec2(-((a + b) - (c + e)), (a + c) - (b + e)); float r = max((a + b + c + e) * 0.03125, 0.0078); d = clamp(d / (min(abs(d.x), abs(d.y)) + r), -8.0, 8.0) * px;' +
        ' vec3 A = 0.5 * (texture2D(t, vUv + d * (1.0 / 3.0 - 0.5)).rgb + texture2D(t, vUv + d * (2.0 / 3.0 - 0.5)).rgb), B = A * 0.5 + 0.25 * (texture2D(t, vUv - d * 0.5).rgb + texture2D(t, vUv + d * 0.5).rgb); float lb = L(B); o = lb < mn || lb > mx ? A : B; }' +
        ' o += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(o, 1.0); }');
      U0.tBloom.value = f.a.texture;
      U0.tRays.value = f.r.texture;
      U0.tAO.value = f.ao2.texture;
      f.blur.uniforms.t.value = f.rays.uniforms.t.value = f.a.texture;
      f.aoB.uniforms.t.value = f.ao.texture;
      return f;
    }
    let W0 = 1, H0 = 1;
    function sizeFx() {
      if (!F) return;
      const w = Math.max(1, W0 >> 2), h = Math.max(1, H0 >> 2);
      F.a.setSize(w, h);
      F.b.setSize(w, h);
      F.r.setSize(w, h);
      const aoOn = cur && cur.ao;
      F.ao.setSize(aoOn ? Math.ceil(W0 / 2) : 1, aoOn ? Math.ceil(H0 / 2) : 1);
      F.ao2.setSize(F.ao.width, F.ao.height);
      F.full.setSize(W0, H0);
      F.bright.uniforms.px.value.set(1 / W0, 1 / H0);
      F.aa.uniforms.px.value.set(1 / W0, 1 / H0);
    }
    const run = (m, target) => {
      quad.material = m;
      m.sync();
      renderer.setRenderTarget(target);
      renderer.render(pscene, pcam);
    };
    // ---------- הכנה מראש ----------
    // שיידר של עיבוד תמונה שנבנה ברגע הצורך עוצר את כרטיס המסך לשליש שנייה (שינוי איכות, שמש, גשם, מעבר מצלמה).
    // לכן בונים אותו ברקע, ועד שהוא מוכן ממשיכים עם הצירוף הקודם. warm מחזיר true כשאפשר להשתמש
    let warms = 0;
    const warm = (m, target) => {
      const k = target ? 't' + target.texture.type : 'c', st = m.userData.warm || (m.userData.warm = {});
      if (st[k] === undefined) {
        if (warms) return false; // אחד לכל תמונה
        warms++;
        st[k] = 1;
        const L = (renderer.warming = []), b0 = renderer.buildSpent;
        run(m, target);
        renderer.warming = null;
        // לא על חשבון התקציב של מה שנכנס עכשיו לתמונה
        renderer.buildSpent = b0;
        if (!L.length) st[k] = 2;
        else Promise.all(L).then(() => { st[k] = 2; }, () => { st[k] = 2; });
      }
      return st[k] === 2;
    };
    const fxPass = () => (F.blur.uniforms.t.value = F.a.texture, [[F.bright, F.a], [F.blur, F.b], [F.aa, null]]), aoPass = () => [[F.aoP, F.ao], [F.aoB, F.ao2]];
    const need = (c) => [[pick(c), c.fx || AAT ? F.full : null]].concat(c.fx ? fxPass() : AAT ? [[F.aa, null]] : [], c.ao ? aoPass() : []);
    const ready = (c) => need(c).every((q) => warm(q[0], q[1]));
    const conf = (q, p, wet) => { const f = q.fx && !isTouch && G.SMOOTH ? 1 : 0; return { p, fx: f, ao: f && q.ao ? 1 : 0, wet: !!(wet && f && p), full: q.scale > 0.8 }; };
    // טלפון, מראה חלק: בלי זוהר וקרניים, אבל עם החלקת קצוות (מעבר אחד זול)
    const AAT = isTouch && G.SMOOTH;
    const keyOf = (c) => [c.p, c.fx, c.ao, c.wet, c.full].join();
    let cur = null, curK = '', prep = null;
    const setCur = (c) => {
      const ao = cur && cur.ao;
      cur = c;
      curK = keyOf(c);
      if (c.ao !== ao) sizeFx();
    };
    const sunP = new T.Vector3();
    return {
      mat, fmt: { type: rt.texture.type, format: rt.texture.format },
      // מכינים ברקע, אחד לכל קריאה, את מה שהמשחק עוד יצטרך. all=false: רק מה שנחוץ לרגע שבו לוחצים ״שחקו״
      // (נקרא לפני הציור עצמו, שמצייר מעל הכול)
      get waiting() { return !prep || (prep.length > 0 && prep[0][1]); },
      prepare(all) {
        warms = 0;
        if (!cur) return;
        if (!prep) {
          const P = G.PERF_LEVELS, at = P.indexOf(Q), near = P.slice().sort((a, b) => Math.abs(P.indexOf(a) - at) - Math.abs(P.indexOf(b) - at));
          const L = [conf(Q, true, false), 'rays'];
          for (const q of near) L.push(conf(q, true, false));
          for (const q of near) L.push(conf(q, false, false));
          if (G.STREET) for (const q of near) if (q.wet) L.push(conf(q, true, true));
          prep = L.map((c, i) => [c, i < 2]);
        }
        while (prep.length && (all || prep[0][1])) {
          const c = prep[0][0];
          if (c !== 'rays' && (c.fx || AAT) && !F) F = makeFx();
          const L = c === 'rays' ? (F && !AAT ? [[F.rays, F.r]] : []) : need(c);
          for (const q of L) {
            warm(q[0], q[1]);
            if (warms) return;
          }
          prep.shift();
        }
      },
      // on: שלבי הזוהר וההחלקה (רק במראה החלק)
      setFx(on, q) {
        if ((on || AAT) && G.SMOOTH && !F) F = makeFx();
        sizeFx();
      },
      setSize(w, h) {
        rt.setSize(w, h);
        mat.uniforms.res.value.set(w, h);
        W0 = w;
        H0 = h;
        sizeFx();
      },
      render() {
        const U = mat.uniforms;
        const wetV = Q.wet && G.STREET && !room3 ? G.STREET.U.uWet.value : 0, want = conf(Q, !!camera.isPerspectiveCamera, wetV > 0.02);
        if ((want.fx || AAT) && !F) {
          F = makeFx();
          sizeFx();
        }
        if (!cur || !renderer.isGPU || (keyOf(want) !== curK && ready(want))) setCur(want);
        const fx = cur.fx, aoOn = cur.ao;
        U.fxOn.value = fx;
        U.aoOn.value = aoOn;
        U.wet.value = fx ? wetV : 0;
        if (camera.isPerspectiveCamera) U.pj.value.set(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect, Math.tan((camera.fov * Math.PI) / 360));
        else U.pj.value.set((camera.right - camera.left) / 2, (camera.top - camera.bottom) / 2);
        U.camM4.value.copy(camera.matrixWorld);
        mat.uniforms.cnear.value = camera.near;
        mat.uniforms.cfar.value = camera.far;
        mat.uniforms.persp.value = camera.isPerspectiveCamera ? 1 : 0;
        renderer.setRenderTarget(rt);
        renderer.render(room3 ? room3.scene : scene, camera);
        if (!fx && AAT) {
          run(pick(cur), F.full);
          run(F.aa, null);
          return;
        }
        if (!fx) {
          quad.material = pick(cur);
          quad.material.sync();
          renderer.setRenderTarget(null);
          renderer.render(pscene, pcam);
          return;
        }
        if (aoOn) {
          run(F.aoP, F.ao);
          F.aoB.uniforms.t.value = F.ao.texture;
          run(F.aoB, F.ao2);
          U.tAO.value = F.ao2.texture;
        }
        F.bright.uniforms.th.value = 0.95 - 0.25 * U.night.value;
        run(F.bright, F.a);
        // קרני שמש: רק כשהשמש לפנינו, ובעיקר כשהיא נמוכה
        let k = 0;
        const sv = SKY.env.sunV;
        if (camera === camP && sv.y > -0.02 && SKY.over() < 0.3) {
          sunP.copy(sv).multiplyScalar(500).add(camP.position).project(camP);
          if (sunP.z < 1 && Math.abs(sunP.x) < 1.7 && Math.abs(sunP.y) < 1.7) k = (0.1 + 0.42 * Math.pow(1 - G.clamp(sv.y, 0, 1), 2)) * (1 - SKY.over() / 0.3) * (1 - G.clamp((Math.max(Math.abs(sunP.x), Math.abs(sunP.y)) - 1) / 0.7, 0, 1));
        }
        if (k > 0.01 && renderer.isGPU && !warm(F.rays, F.r)) k = 0;
        if (k > 0.01) {
          F.rays.uniforms.t.value = F.a.texture;
          F.rays.uniforms.s.value.set(sunP.x * 0.5 + 0.5, sunP.y * 0.5 + 0.5);
          run(F.rays, F.r);
        }
        U.rayC.value.copy(sun.color).multiplyScalar(k);
        for (const s of [1, 2.6]) {
          F.blur.uniforms.t.value = F.a.texture;
          F.blur.uniforms.o.value.set((s * 4) / W0, 0);
          run(F.blur, F.b);
          F.blur.uniforms.t.value = F.b.texture;
          F.blur.uniforms.o.value.set(0, (s * 4) / H0);
          run(F.blur, F.a);
        }
        U.tBloom.value = F.a.texture;
        U.tRays.value = F.r.texture;
        run(pick(cur), F.full);
        run(F.aa, null);
      },
    };
  })();
  // ---------- מראות הקטנוע (גוף ראשון): צילום אמיתי לאחור, בתמונה אחת מכל שתיים ----------
  const camM = new T.PerspectiveCamera(36, 2, 0.3, 260);
  let mirRT = null, frameNo = 0;
  const _fw = new T.Vector3();
  function renderMirrors() {
    const u = drv && drv.m.mirrors;
    if (!u) return;
    const on = Q.mirrors && isFirst() && mode === 'play';
    u.on.value = on && mirRT ? 1 : 0;
    if (!on || (mirRT && frameNo % 2)) return;
    if (!mirRT) mirRT = new T.WebGLRenderTarget(512, 256, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
    const fx = Math.sin(drv.h), fz = Math.cos(drv.h), g = drv.m.group, au = sun.shadow.needsUpdate, af = sunRig.far.shadow.needsUpdate;
    camM.position.set(drv.x - fx * 0.5, 1.5, drv.z - fz * 0.5);
    camM.lookAt(drv.x - fx * 20, 1.0, drv.z - fz * 20);
    // הכלי עצמו לא מופיע במראה, והצללים מהתמונה הקודמת מספיקים
    g.visible = false;
    sun.shadow.needsUpdate = sunRig.far.shadow.needsUpdate = false;
    renderer.setRenderTarget(mirRT);
    renderer.render(scene, camM);
    renderer.setRenderTarget(null);
    sun.shadow.needsUpdate = au;
    sunRig.far.shadow.needsUpdate = af;
    g.visible = true;
    u.map.rt = true;
    u.map.value = mirRT.texture;
    G.GLSL.swap(u.map);
    u.on.value = 1;
  }
  // מציירים מהקרוב לרחוק: מה שמוסתר נפסל לפני השיידרים הכבדים (חזיתות, כבישים).
  // כל אריח בנוי סביב ראשית הצירים, אז המרחק נמדד לפי הכדור החוסם ולא לפי מיקום העצם
  let sortN = 0;
  const sortV = new T.Vector3();
  const depthOf = (it) => {
    const o = it.object;
    if (o.userData.sN === sortN) return o.userData.sZ;
    const g = o.geometry;
    let z = it.z;
    const s = o.userData.bs || (o.isSkinnedMesh ? null : g.boundingSphere);
    if (s) {
      sortV.copy(s.center);
      if (!o.userData.bs) sortV.applyMatrix4(o.matrixWorld);
      z = sortV.distanceTo(camera.position) - s.radius * 0.7;
    }
    o.userData.sN = sortN;
    // מספר שלם (פחות משני סנטימטרים): מיון אלפי זוגות בלי הקצאות זיכרון
    return (o.userData.sZ = (z * 64) | 0);
  };
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || depthOf(a) - depthOf(b) || a.id - b.id);
  // ---------- רמת איכות ----------
  let Q = G.PERF_LEVELS[0];
  const perf = G.makePerf((q) => {
    Q = q;
    if (post) post.setFx(q.fx && !isTouch, q);
    if (W.setQuality) W.setQuality(q);
    if (CROWD) CROWD.setScale(q.crowd);
    if (PPL) PPL.setScale(q.crowd);
    if (LIFE) LIFE.setScale(q.crowd);
    resize();
  }, G.gpuStartLevel(document.createElement('canvas').getContext('webgl'), isTouch));
  // הרחוב שמשתקף ברכבים (js/env.js)
  const ENV = post && G.makeEnv ? G.makeEnv(Object.assign({ renderer, scene, touch: isTouch }, post.fmt)) : null;
  const envP = { x: 0, z: 0 };
  function renderEnv() {
    if (!ENV || !camera.isPerspectiveCamera || mode === 'title' || frameNo < 20) return;
    const l = G.PERF_LEVELS.indexOf(Q), o = drv || player;
    envP.x = o.x;
    envP.z = o.z;
    ENV.update(envP, S.time, (isTouch ? [28, 36, 50, 90, 140] : [7, 10, 18, 40, 80])[l] || 40, [sun.shadow, sunRig.far.shadow]);
  }
  function renderFrame() {
    if (!renderer.ready) return;
    // תמונה חדשה: המנוע מעדכן אורות וצללים פעם אחת בכל תמונה
    renderer._nodes.nodeFrame.update();
    frameNo++;
    sortN = frameNo;
    if (frameNo % Q.shadowEvery === 0 || frameNo < 5) sun.shadow.needsUpdate = true;
    if (post && S.settings.shadows && frameNo > 2) post.prepare(renderer.buildLimit < 1e9 && (mode === 'title' ? frameNo % 4 === 0 : renderer.isGPU && frameNo % 20 === 0));
    room3 = mode === 'matzah' && MZ ? MZ.view() : SHOP && SHOP.active ? SHOP.view() : null;
    if (room3) {
      // בתוך החדר: בלי שמש, לילה וגשם של העיר
      camera = room3.camera;
      G.updateScene(room3.scene);
      const U = post && post.mat.uniforms, n0 = U && U.night.value, w0 = U && U.warm.value.clone();
      if (U) {
        U.night.value = 0.35;
        U.warm.value.setRGB(1.01, 1, 0.98);
      }
      if (post && S.settings.shadows) post.render();
      else renderer.render(room3.scene, camera);
      if (U) {
        U.night.value = n0;
        U.warm.value.copy(w0);
      }
      return;
    }
    G.updateScene(scene);
    if (S.settings.shadows) {
      renderMirrors();
      renderEnv();
    }
    if (post && S.settings.shadows) post.render();
    else renderer.render(scene, camera);
  }

  function updateCam() {
    const a = window.innerWidth / window.innerHeight;
    camO.left = (-viewH * a) / 2;
    camO.right = (viewH * a) / 2;
    camO.top = viewH / 2;
    camO.bottom = -viewH / 2;
    camO.updateProjectionMatrix();
    if (camP.aspect !== a) {
      camP.aspect = a;
      camP.updateProjectionMatrix();
    }
  }
  // הטעינה מתחילה (מוסתרת) במבט של המשחק עצמו, ורק אחריו מסך הפתיחה: מה שהמשחק צריך עולה לכרטיס המסך כבר אז,
  // ולא בלחיצה על ״שחקו״
  let peek = 1;
  renderer.domElement.style.visibility = 'hidden';
  const endPeek = () => {
    peek = -frameNo;
    renderer.domElement.style.visibility = '';
  };
  const isFirst = () => (drv && drv.bus ? drv.inside && S.settings.cam !== 'iso' : S.settings.cam === 'first') && (mode !== 'title' || peek > 0) && !camShot;
  let tfCam = false; // תקריב של הנחת תפילין, גם במבט מלמעלה
  const mallC = new T.Color(0xfff7ec);
  let mallK = 0;
  let inMall = false; // בתוך הקניון יש תקרה: גם מי שמשחק במבט מלמעלה רואה שם מאחורי השליח
  const isThird = () => tfCam || inMall || S.settings.cam !== 'iso' && (mode !== 'title' || peek > 0);
  let lastPixMode = null;
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    lastPixMode = isThird();
    // מראה חלק: רזולוציה מלאה (עד 1080 שורות); פיקסלים: תמונה קטנה שמוגדלת
    const pix = G.SMOOTH && isTouch ? 1 / Math.min(window.devicePixelRatio || 1, Q.touch) : G.SMOOTH ? G.clamp(h / 1080, 1, 2) / Q.scale : G.clamp(h / (lastPixMode ? 620 : 440), 1, 3);
    const rw = Math.ceil(w / pix), rh = Math.ceil(h / pix);
    renderer.setSize(rw, rh, false);
    if (post) post.setSize(rw, rh);
    updateCam();
  }
  window.addEventListener('resize', resize);
  // אותה פריסה כמו בטלפון, באותם יחסים: מסך טלפון הוא 857×386 נקודות, והכול מוגדל ממנו לגודל החלון
  const phoneUI = () => isTouch || S.settings.phoneUI !== false;
  function applyUI() {
    if (isTouch) return;
    const on = phoneUI(), z = on ? G.clamp(Math.min(window.innerWidth / 857, window.innerHeight / 386), 1, 4) : 1;
    document.body.classList.toggle('touch', on);
    document.documentElement.style.setProperty('--z', Math.max(1, z * 0.78).toFixed(3));
    document.documentElement.style.setProperty('--zt', Math.max(0.8, z * 0.56).toFixed(3)); // כפתורי המגע: במחשב לוחצים בעכבר, ולכן קטנים יותר
    show(ui.touch, on && document.body.classList.contains('playing'));
    if (on && document.pointerLockElement) document.exitPointerLock();
  }
  window.addEventListener('resize', applyUI);
  // אחרי לחיצה בעכבר על כפתור במסך, רווח ו־Enter חוזרים להיות של המשחק ולא לוחצים עליו שוב
  document.getElementById('hud').addEventListener('click', (e) => { const q = e.target.closest('button'); if (q) q.blur(); });

  // ---------- שמיים ושמש (נראים במצלמת גוף שלישי) ----------
  // הכיפה, הפנסים והגשם נבנים ב־js/sky.js; כאן רק מחברים את ההשתקפויות (js/street.js) לאותם צבעים
  const sky = SKY.makeDome(scene), skyU = sky.material.uniforms;
  if (G.STREET) {
    const R = G.STREET.U;
    R.uTop.value = SKY.env.top;
    R.uHor.value = SKY.env.hor;
    R.uSunV.value = SKY.env.litV;
  }
  const lampRig = SKY.makeLamps(scene, W, isTouch), rainRig = SKY.makeRain(scene, isTouch);
  const WX = G.WX, glint = WX && WX.make(scene, W, isTouch, lampRig.heads);
  // כמה גשם יורד עכשיו: מהמשימה או ממזג האוויר של היום
  const rainAmt = () => Math.max((M && M.rain) || 0, WX ? WX.rain : 0);
  // ציפורים, אבק מהגלגלים וניצוצות (js/fx.js)
  const FX = G.makeFX ? G.makeFX(scene, isTouch) : null;
  // סימני צמיגים, עשן ורוח (js/skid.js)
  const SKID = G.makeSkid ? G.makeSkid(scene, W, FX, isTouch) : null;
  // יונים וחתולי רחוב (js/critters.js)
  const CR = G.makeCritters ? G.makeCritters({ scene, W, isTouch, sound: (d) => A.flutter(d) }) : null, crO = {};

  // ================= מצב המשחק =================
  const TARGET_IDS = ['yossi', 'cohen', 'daniel', 'roi', 'ido'];
  function freshState() {
    return {
      v: 1, joy: 0, money: 100, community: 0, volunteers: 1, chabadLevel: 1, time: 7.5, radio: 0, inVan: false,
      player: SPOT.playerStart ? { x: SPOT.playerStart.x, z: SPOT.playerStart.z, rot: SPOT.playerStart.rot } : { x: -12, z: -6.6, rot: Math.PI / 4 },
      van: SPOT.vanStart ? { x: SPOT.vanStart.x, z: SPOT.vanStart.z, h: SPOT.vanStart.h } : { x: -12, z: -2, h: -Math.PI / 2 },
      world: W.city ? 'hod-hasharon' : 'grid',
      mission: {
        status: 'idle', timeLeft: 300, elapsed: 0, laterAt: 0, joyGained: 0, communityGained: 0, endReason: null, usedTime: 0,
        targets: { yossi: null, cohen: null, daniel: null, roi: null, ido: null },
      },
      flags: { roiAttention: false, introShown: false, resultsSeen: false, tankTip: false, cohenChallot: false },
      settings: { sound: true, shadows: true, cam: 'third', voice: true },
      greeted: 0,
      quests: {},
    };
  }
  let M = null; // מנהל המשימות הנוספות (js/missions.js)
  let TR = null; // תנועת רכבים (js/traffic.js)
  let EV = null; // אירועים דינמיים ברחוב (js/events.js)
  let BUS = null; // נסיעה באוטובוס (js/busride.js)
  let SHOP = null; // בתוך החנויות (js/shopin.js)
  let FB = null; // כדורגל באצטדיון (js/football.js)
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const d = JSON.parse(raw);
      return d && d.v === 1 ? d : null;
    } catch (e) {
      return null;
    }
  }
  let saved = loadSave();
  // שמירה מהעיר הישנה לא מתאימה למיקומים בעיר האמיתית: שומרים התקדמות, מאפסים מיקום
  if (saved && W.city && saved.world !== 'hod-hasharon') {
    const f = freshState();
    saved.player = f.player;
    saved.van = f.van;
    saved.inVan = false;
    saved.world = f.world;
  }
  let S = freshState();
  if (saved) {
    const f = freshState();
    S = Object.assign(f, saved);
    S.mission = Object.assign(f.mission, saved.mission);
    S.mission.targets = Object.assign(freshState().mission.targets, saved.mission && saved.mission.targets);
    S.flags = Object.assign(freshState().flags, saved.flags);
    S.settings = Object.assign(freshState().settings, saved.settings);
    S.quests = Object.assign({}, saved.quests || {});
    // שמירה מלפני שהיה כסף: מקבלים גם על מה שכבר הושלם
    if (saved.money === undefined) S.money = 100 + 60 * (Object.values(S.quests).filter((q) => q && q.status === 'complete').length + (S.mission.status === 'complete' ? 1 : 0));
  }
  // ---------- העיר הנוכחית: כל עיר זוכרת את המיקומים שלה ----------
  const CITY = W.cityId || 'hod';
  // ---------- הערים והדרכים ביניהן: הוד השרון ↔ פתח תקווה ↔ ראש העין ----------
  const CITY_NAMES = { hod: 'הוד השרון', pt: 'פתח תקווה', rh: 'ראש העין' };
  const CITY_EN = { hod: 'Hod HaSharon', pt: 'Petah Tikva', rh: 'Rosh HaAyin' };
  // מרכזי המפות (קו רוחב/אורך) — לכיוון היציאה מכל עיר לשכנה שלה
  const CITY_LL = { hod: [32.155, 34.89], pt: [32.08512, 34.8889], rh: [32.09459, 34.95836] };
  const NEIGHBORS = { hod: ['pt'], pt: ['hod', 'rh'], rh: ['pt'] };
  // היציאה מהעיר: כביש ראשי בכיוון העיר השכנה (x מזרחה, z דרומה)
  function findExit(to) {
    if (!W.city || !W.nearestRoad) return null;
    const a = CITY_LL[CITY], b = CITY_LL[to];
    let ux = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180), uz = -(b[0] - a[0]);
    const L = Math.hypot(ux, uz) || 1;
    ux /= L;
    uz /= L;
    for (const pred of [(o) => o.cls === 'major', (o) => o.rd.t !== 'service']) {
      // במפה גדולה לא בקצה ממש — שהנסיעה לא תהיה ארוכה מדי.
      // בראש העין 900 מ׳ זה באמצע העיר (על הדרך למגדל אפק) — שם היציאה בקצה המערבי
      for (let d = Math.min(W.HALF - 45, CITY === 'rh' ? 1900 : 900); d > 150; d -= 25) {
        const r = W.nearestRoad(ux * d, uz * d, 128, pred);
        if (!r || Math.max(Math.abs(r.x), Math.abs(r.z)) > W.HALF - 32) continue;
        // כיוון הנסיעה פנימה, לאורך הכביש
        const s = r.dx * -ux + r.dz * -uz < 0 ? -1 : 1;
        return { to, x: r.x, z: r.z, h: Math.atan2(r.dx * s, r.dz * s), nx: -r.dz, nz: r.dx, w: r.seg ? r.seg.w : 8 };
      }
    }
    return null;
  }
  const EXITS = (NEIGHBORS[CITY] || []).map(findExit).filter(Boolean);
  const exitTo = (to) => EXITS.find((e) => e.to === to) || null;
  S.cities = S.cities || {};
  if ((S.posCity || 'hod') !== CITY) {
    const c = S.cities[CITY], f = freshState();
    S.player = c ? c.player : f.player;
    S.van = c ? c.van : f.van;
    S.rides = c ? c.rides : {};
    S.inVan = false;
    S.ride = null;
    // הגעתם בכביש: הטנק נכנס לעיר מהיציאה שמול העיר הקודמת
    const ex = S.flags.roadIn === CITY && exitTo(S.flags.roadFrom);
    if (ex) {
      S.van = { x: ex.x, z: ex.z, h: ex.h };
      S.player = { x: ex.x, z: ex.z, rot: ex.h };
      S.inVan = true;
    }
  }
  // קישור שנפתח ליד מקום מסוים (‎?at=mall): השחקן והטנק מתחילים שם, וכל ההתקדמות נשארת
  const AT = { hod: { mall: [1022, 2360, 1.0, 1009, 2354], ramatayim: [432.6, -278.5, 3.1, 425.6, -270] } }, at0 = (AT[CITY] || {})[(/[?&]at=(\w+)/.exec(location.search) || [])[1]];
  if (at0) {
    S.player = { x: at0[0], z: at0[1], rot: at0[2] };
    S.van = { x: at0[3], z: at0[4], h: at0[2] };
    S.inVan = false;
    S.ride = null;
    if (S.mission.status !== 'active' && (S.time < 8 || S.time > 16.5)) S.time = 13; // באור יום
  }
  // ‎?hour=20 — פותחים בשעה מסוימת (להראות ערב, שקיעה)
  const hr0 = parseFloat((/[?&]hour=([\d.]+)/.exec(location.search) || [])[1]);
  if (hr0 >= 0 && hr0 < 24 && S.mission.status !== 'active') S.time = hr0;
  S.flags.roadIn = S.flags.roadFrom = null;
  S.posCity = CITY;
  S.city = CITY;
  let resetting = false;
  function save() {
    if (resetting) return;
    S.player = { x: player.x, z: player.z, rot: player.rot };
    S.van = { x: van.x, z: van.z, h: van.h };
    S.rides = {};
    for (const v of vehicles) if (v !== van) S.rides[v.id] = { x: v.x, z: v.z, h: v.h };
    S.ride = drv && !drv.bus ? drv.id : null;
    if (drv && drv.bus && BUS && BUS.savePos()) Object.assign(S.player, BUS.savePos());
    S.inVan = drv === van;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(S));
    } catch (e) {}
  }

  // ================= ישויות =================
  const player = {
    x: S.player.x, z: S.player.z, rot: S.player.rot, phase: 0, moving: false, jy: 0, vy: 0,
    p: G.makePerson({ shirt: 0xffffff, jacket: 0x1a1a1a, pants: 0x1a1a1a, skin: 0xf1c9a0, hat: 'fedora', beard: 0x3a2a1a, tzitzit: true }),
  };
  scene.add(player.p.group);
  player.p.group.rotation.order = 'YXZ'; // כמו כלי הרכב: סיבוב, ואז נטייה הצידה
  // דמות מציאותית לשחקן (MakeHuman) — נטענת ברקע; עד אז גוף הקהל המעוגל (js/crowd.js), ואם כובתה בתפריט — הדמות הקלאסית
  let RC = null, rcLoading = false;
  const ASSET_V = (/[?&]v=([^&]+)/.exec((document.querySelector('script[src*="js/game.js"]') || {}).src || '') || [])[1] || '1';
  const rcWalkers = []; // עוברות אורח עם דמות מציאותית
  const realOnSet = () => S.settings.realChar !== false;
  function applyRealChar() {
    const on = realOnSet();
    if (RC) RC.group.visible = on;
    player.p.real = on && RC ? 'near' : null;
    for (const n of npcs.concat(rcWalkers)) {
      if (n.rc) n.rc.group.visible = on && n.p.real === 'near';
      if (!on || !n.rc) n.p.real = null;
      // בלי קהל (עיר בלי מדרכות) אין גוף חלופי — נשארים החלקים הקלאסיים
      if (!CROWD) for (const o of n.p.parts) o.visible = !(n.rc && n.rc.group.visible);
    }
    if (!CROWD) for (const o of player.p.parts) o.visible = !(on && RC);
  }
  function loadRealChar() {
    if (RC || rcLoading || !G.loadRealChar || !realOnSet()) return;
    rcLoading = true;
    G.loadRealChar(
      ASSET_V,
      (rc) => {
        RC = rc;
        rcLoading = false;
        player.p.group.add(rc.group);
        applyRealChar();
      },
      () => (rcLoading = false),
      S.look
    );
  }
  // המראה השתנה בחנות: דמות חדשה נבנית ברקע ומחליפה את הישנה
  function relook(look) {
    if (!RC || !G.loadRealChar) return;
    G.loadRealChar(ASSET_V, (rc) => {
      const old = RC;
      RC = rc;
      player.p.group.add(rc.group);
      player.p.group.remove(old.group);
      old.dispose();
      applyRealChar();
    }, () => {}, look);
  }
  loadRealChar();
  // ---------- כלי רכב: הטנק, מכונית, קטנוע ואופניים ----------
  const VT = {
    tank: { name: 'טנק המבצעים', enter: 'כניסה לטנק המבצעים', max: W.city ? 25 : 21, acc: 13, grip: 1, offs: [-2.1, -0.7, 0.7, 2.1], r: 1.15, len: 6, cam: 10, camH: 2.5, icon: '🚐', hide: true, wheelR: 0.46, pitch: 1 },
    car: { name: 'המכונית של משה', enter: 'לנהוג במכונית של משה', max: 32, acc: 17, grip: 1.1, offs: [-1.25, 1.25], r: 0.95, len: G.VEH ? 4.45 : 3.9, cam: 7, camH: 1.7, icon: '🚗', hide: true, wheelR: G.VEH ? 0.28 : 0.33, pitch: 1.4 },
    scooter: { name: 'קטנוע', enter: 'לעלות על הקטנוע', max: 24, acc: 16, grip: 1.45, offs: [0], r: 0.6, len: 1.6, cam: 4.8, camH: 1.7, icon: '🛵', hide: false, seat: 0.84, wheelR: 0.24, pitch: 2.2 },
    breslev: { name: 'הניידת של ברסלב', enter: 'לעלות לניידת של ברסלב', max: 15, acc: 8, grip: 1, offs: [-1.8, 0, 1.8], r: 1.05, len: 5.4, cam: 10, camH: 2.8, icon: '🚐', hide: true, wheelR: 0.4, pitch: 0.9 },
    taxi: { name: 'מונית', enter: 'לעלות למונית', max: 30, acc: 16, grip: 1.1, offs: [-1.3, 1.3], r: 0.95, len: G.VEH ? 4.6 : 3.9, cam: 7, camH: 1.8, icon: '🚕', hide: true, wheelR: G.VEH ? 0.29 : 0.33, pitch: 1.3 },
    bike: { name: 'אופניים', enter: 'לעלות על האופניים', max: 11, acc: 6, grip: 1.6, offs: [0], r: 0.55, len: 1.5, cam: 4.4, camH: 1.6, icon: '🚲', hide: false, seat: 0.9, wheelR: 0.33, pitch: 0 },
  };
  // שיפורים מהמוסך ומחנות האופניים (js/shopx.js), נשמרים ב־S.own
  const VT0 = {};
  for (const t of ['tank', 'bike', 'scooter']) VT0[t] = { max: VT[t].max, acc: VT[t].acc, grip: VT[t].grip };
  function tuneUp() {
    const o = S.own || {};
    for (const t in VT0) { const e = o[t + '_eng']; VT[t].max = VT0[t].max * (e ? 1.15 : 1); VT[t].acc = VT0[t].acc * (e ? 1.25 : 1); VT[t].grip = VT0[t].grip * (o[t + '_tyre'] ? 1.2 : 1); }
  }
  tuneUp();
  const RIDE_COLS = { scooter: [0xd62828, 0x1b6fd8, 0x2e9d5f, 0xf39c12], bike: [0x2c3e50, 0xc0392b, 0x16a085], car: [0x6b8fb8] };
  const vehicles = [];
  // מונית: מכונית צהובה עם שלט על הגג
  function makeTaxi() {
    const m = G.makeDriveCar(0xf5c518, 'q_taxi');
    const tex = G.textTex('מונית', { w: 64, h: 24, size: 16, bg: '#1a1a1a', fg: '#ffd23f', border: '#ffd23f' });
    const sign = new T.Mesh(new T.BoxGeometry(0.9, 0.3, 0.32), [0, 1, 2, 3, 4, 5].map((i) => new T.MeshLambertMaterial(i === 0 || i === 1 || i === 4 || i === 5 ? { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3 } : { color: 0x1a1a1a })));
    // במודל האמיתי יש כבר שלט קטן על הגג — השלט העברי יושב עליו ומכסה אותו
    sign.position.set(0, m.info ? m.info.H - 0.05 : 1.78, m.info ? -0.1 : -0.2);
    sign.rotation.y = Math.PI / 2;
    m.body.add(sign);
    return m;
  }
  function addVehicle(id, type, x, z, h) {
    const cols = RIDE_COLS[type] || [0xffffff];
    const c = cols[vehicles.length % cols.length];
    const m = type === 'taxi' ? makeTaxi() : type === 'breslev' ? G.makeBreslevVan() : type === 'tank' ? G.makeVan() : type === 'car' ? G.makeDriveCar(c) : type === 'scooter' ? G.makeScooter(c) : G.makeBike(c);
    scene.add(m.group);
    const v = { id, type, P: VT[type], x, z, h, v: 0, lean: 0, hornCd: 0, steer: 0, m };
    vehicles.push(v);
    return v;
  }
  function removeVehicle(v) {
    const i = vehicles.indexOf(v);
    if (i >= 0) vehicles.splice(i, 1);
    if (v.m.dispose) v.m.dispose();
    scene.remove(v.m.group);
  }
  const van = addVehicle('tank', 'tank', S.van.x, S.van.z, S.van.h);
  for (const r of SPOT.rides || []) {
    const sv = S.rides && S.rides[r.id];
    addVehicle(r.id, r.type, sv ? sv.x : r.x, sv ? sv.z : r.z, sv ? sv.h : r.h);
  }
  let drv = S.inVan ? van : S.ride ? vehicles.find((v) => v.id === S.ride) || null : null;

  const NPC_DEFS = [
    { id: 'moshe', name: 'משה', role: 'המתנדב הוותיק', x: -9.4, z: -6.9, rot: Math.PI / 4,
      look: { shirt: 0xffffff, jacket: 0x2b2b33, pants: 0x2b2b33, skin: 0xe8b98f, hat: 'fedora', beard: 0xdddddd } },
    { id: 'yossi', name: 'יוסי', role: 'הסטודנט', x: -16.6, z: 5.2, rot: Math.PI * 0.6,
      look: { shirt: 0x3d7dd8, pants: 0x2f3e5c, skin: 0xf0c8a0, hair: 0x4a2f1b, backpack: 0xd84a3d } },
    { id: 'cohen', name: 'מר כהן', role: 'בעל המכולת', x: 15, z: -6.9, rot: Math.PI / 4,
      look: { shirt: 0xf3efe2, apron: 0x2e7d4f, pants: 0x4b3b2b, skin: 0xe2b088, kippah: 0x1b3a8a, hair: 0x8a8a8a } },
    { id: 'daniel', name: 'דניאל', role: 'איש העסקים', x: 24.5, z: 29.3, rot: Math.PI / 4,
      look: { shirt: 0xf5f5f5, jacket: 0x34495e, pants: 0x34495e, skin: 0xedc49c, hair: 0x222222, phone: true } },
    { id: 'roi', name: 'רועי', role: 'עובד תחנת הדלק', x: 54, z: -48.3, rot: Math.PI / 4,
      look: { shirt: 0xe85d2a, pants: 0x2d3a4a, skin: 0xc98e62, cap: 0x1f3f8f, headphones: true } },
    { id: 'ido', name: 'עידו', role: 'הרץ מהפארק', x: 45, z: 45, rot: 0,
      look: { shirt: 0x1f5fc4, pants: 0x17181c, skin: 0xf2c6a2, hair: 0x2a1c12, shoes: 0xf2f2f2 } },
  ];
  const npcs = [], npcById = {};
  // דמויות מציאותיות לדמויות הקבועות — רשימה מפורשת של הדגם בלבד. כל השאר (אביזרים, שיער, זקן, כיפה, עור)
  // נלקח מ-look המקורי, כדי שהדמות תישאר מי שהיא. לא ברשימה (נשים, ילדים, הרץ עידו) — נשארים קלאסיים
  const REAL_NPC = {
    moshe: 'moshe', yossi: 'secular1', cohen: 'secular2', daniel: 'suit', roi: 'worker', avraham: 'moshe', shimon: 'dati', alon: 'striped', zalman: 'zalman',
    pt_shimshon: 'dati', pt_avi: 'striped', pt_moti: 'secular1', pt_rachamim: 'dati', pt_father: 'secular2', pt_yoel: 'moshe',
    maya: 'maya', ido: 'ido', ev_nachman: 'nachman',
    ev_yaakov: 'dati', ev_haim: 'worker', ev_david: 'secular1', ev_zaken: 'moshe', ev_levi: 'secular2',
  };
  function realOpts(L) {
    const o = { hair: L.hair, beard: L.beard, noBeard: L.beard === undefined, kippah: L.kippah, kippahPlain: L.kippahPlain, kippahSize: L.kippahSize, kippahY: L.kippahY, tichel: L.tichel, shoes: L.shoes, glasses: L.glasses, suitGlow: L.suitGlow, scale: L.scale, tzitzit: L.tzitzit, cap: L.cap, headphones: L.headphones, apron: L.apron, backpack: L.backpack, phone: L.phone, skin: L.skin, top: L.shirt, bottom: L.pants };
    // חליפה כחולה: המרקם של הבד כמעט שחור, לכן הגוון ניתן ככפל בהיר
    if (L.suitGlow !== undefined) o.suitTone = 0xa9bcff;
    if (L.hat) Object.assign(o, { hat: 'homburg', tzitzit: true, hair: L.hair !== undefined ? L.hair : L.beard !== undefined ? L.beard : 0x3a2a1a });
    return o;
  }
  let animDt = 0, rcBusy = false;
  // נטען רק כשמתקרבים, דמות אחת בכל פעם, הקרובה והחשובה ביותר קודם (דמויות משימה לפני עוברי אורח)
  let rcWant = null, rcWantD = 1e9;
  const wantRC = (o, d) => { if (d < rcWantD && !o.rc && !o.rcLoading) { rcWantD = d; rcWant = o; } };
  function loadNextRC() {
    const o = rcWant;
    rcWant = null;
    rcWantD = 1e9;
    // השליח עצמו קודם לכולם
    if (!o || rcBusy || !RC || !realOnSet() || !G.loadNPCChar) return;
    const L = o.def ? o.def.look : o.look, key = o.def ? REAL_NPC[o.id] : o.rcKey, opts = realOpts(L), woman = /^w_|^maya$/.test(key);
    if (key === 'moshe' || key === 'zalman') opts.shirtFront = true;
    if (!o.def) {
      if (woman) opts.scale = 1.02;
      // גווני עור טבעיים ועדינים לעוברי האורח
      else {
        opts.skin = [0xe0b89a, 0xe6bf9c, 0xcf9c76, 0xb87f56][walkers.indexOf(o) % 4];
        opts.height = key === 'haredi' ? 1.8 : 1.72 + ((walkers.indexOf(o) * 7) % 10) * 0.01;
        opts.free = key !== 'haredi' && key !== 'worker';
        if (key === 'dati' && L.beard === undefined) opts.noBeard = walkers.indexOf(o) % 2 > 0;
      }
    }
    o.rcLoading = rcBusy = true;
    G.loadNPCChar(ASSET_V, key, opts, (rc) => {
      rcBusy = false;
      o.rcLoading = false;
      o.rc = rc;
      if (opts.free) rc.tint({ top: L.shirt, bottom: L.pants, jeans: walkers.indexOf(o) % 2 === 0, skin: opts.skin, hair: L.hair !== undefined ? L.hair : 0x3a2616 });
      rc.group.visible = false;
      o.p.group.add(rc.group);
    }, () => {
      // נכשל (רשת חלשה): מנסים שוב בעוד חצי דקה
      rcBusy = false;
      setTimeout(() => (o.rcLoading = false), 30000);
    });
  }
  const RC_SHOW = isTouch ? 30 : 48, lookP = { x: 0, y: 1.7, z: 0 }, camFwd = new T.Vector3();
  let rcFrame = 0, rcSeq = 0;
  // תצוגה ועדכון של דמות מציאותית לפי מרחק: קרוב — כל תמונה, רחוק או מאחורי המצלמה — לעיתים רחוקות, רחוק מאוד — גוף הקהל
  function stepRC(o, d, bonus, st) {
    if (!realOnSet() || !(o.def ? REAL_NPC[o.id] : o.rcKey)) return;
    if (!o.rc) {
      if (d < 85) wantRC(o, d - bonus);
      return;
    }
    if (d > 240) {
      // רחוק מאוד: משחררים זיכרון; הקובץ כבר מפוענח, כך שחזרה מהירה
      o.p.group.remove(o.rc.group);
      o.rc.dispose();
      o.rc = o.p.real = null;
      return;
    }
    const near = d < (o.rc.group.visible ? RC_SHOW + 4 : RC_SHOW);
    // עד שכל חלקי הדמות מוכנים בכרטיס המסך הגוף הקל ממשיך להיות מצויר
    const full = near && (!CROWD || o.rc.ready());
    o.p.real = full ? 'near' : null;
    o.rc.group.visible = near;
    if (!CROWD) for (const q of o.p.parts) q.visible = !near;
    if (!near) return;
    if (o.rcId === undefined) o.rcId = rcSeq++;
    o.rcDt = (o.rcDt || 0) + animDt;
    const g = o.p.group.position, c = camera.position, dx = g.x - c.x, dz = g.z - c.z, back = camera === camP && d > 6 && dx * camFwd.x + dz * camFwd.z < -1;
    if ((rcFrame + o.rcId) % (back ? 12 : d < 14 ? 1 : d < 26 ? 2 : 3)) return;
    o.rc.update(Math.min(0.2, o.rcDt), st);
    o.rcDt = 0;
  }
  // מי מדבר עכשיו בדיאלוג: לפי הקול אם הוא פועל, אחרת לפי הטקסט שנכתב
  function speakerNow() {
    if (!dlg) return null;
    const V = G.voice;
    if (V && V.speaking) return V.who === 'player' ? 'player' : V.who === 'narr' ? null : 'npc';
    return dlg.typing && dlg.cur && dlg.cur.s !== 'narr' ? 'npc' : null;
  }
  function addNPC(d) {
    const p = G.makePerson(d.look);
    scene.add(p.group);
    const icon = G.makeIcon('alert');
    icon.position.y = 3.0;
    icon.visible = false;
    p.group.add(icon);
    const n = { id: d.id, def: d, x: d.x, z: d.z, rot: d.rot || 0, rotT: d.rot || 0, phase: 0, s: 0, p, icon, iconKind: null, hidden: false, ctrl: null };
    p.woman = REAL_NPC[d.id] === 'maya';
    npcs.push(n);
    npcById[d.id] = n;
    return n;
  }
  // בפתח תקווה: במקום משה — ר׳ מנחם, השליח של העיר; דמויות פרק 1 נשארות בהוד השרון
  // מראה שונה לגמרי מהשליח (הדמות הראשית): מבוגר ומלא, זקן מלח ופלפל, כיפה שחורה ומשקפיים, חליפה כחולה כהה
  if (CITY === 'pt') Object.assign(NPC_DEFS[0], { name: 'ר׳ מנחם', role: 'השליח של פתח תקווה', look: { shirt: 0xffffff, jacket: 0x1f2f55, pants: 0x1f2f55, skin: 0xe2b088, kippah: 0x0d0d0d, kippahPlain: true, hair: 0x8a8782, beard: 0x9a9792, glasses: true, tzitzit: true, suitGlow: 0x060b1a, scale: 1.0 } });
  // בראש העין: ר׳ שלום — שליח צעיר ממשפחה תימנית ותיקה בעיר; זקן שחור, כובע, בלי חליפה
  if (CITY === 'rh') Object.assign(NPC_DEFS[0], { name: 'ר׳ שלום', role: 'השליח של ראש העין', look: { shirt: 0xffffff, pants: 0x1a1a1a, skin: 0xc98e62, hat: 'fedora', hair: 0x141414, beard: 0x1a1a1a, tzitzit: true, scale: 0.98 } });
  for (const d of NPC_DEFS) {
    const sp = SPOT[d.id];
    if (sp) Object.assign(d, { x: sp.x, z: sp.z, rot: sp.rot || 0 });
    addNPC(d);
  }
  if (CITY !== 'hod') for (const id of TARGET_IDS) npcById[id].hidden = true;
  // מסך הפתיחה בפרק 3
  if (CITY === 'rh') {
    const tc = document.querySelector('#title .credit'), tl = document.querySelector('#title .tagline'), bd = document.querySelector('#title .badge');
    if (bd) bd.textContent = 'פרק 3 · ראש העין';
    if (tl) tl.textContent = 'עיר אחת, שני חלקים: מזוזות לדירות החדשות, הסיפור של סבא סעדיה, תהלוכת ל״ג בעומר — ועשרת הדברות בשבועות.';
    if (tc) tc.textContent = 'ראש העין · נתוני מפה: © OpenStreetMap contributors (ODbL)';
  }
  // מסך הפתיחה בפרק 2
  if (CITY === 'pt') {
    const tc = document.querySelector('#title .credit'), tl = document.querySelector('#title .tagline'), bd = document.querySelector('#title .badge');
    if (bd) bd.textContent = 'פרק 2 · פתח תקווה';
    if (tl) tl.textContent = 'אם המושבות מחכה: שוק לפני שבת, ביקור חולים בשניידר, שמחה ברחובות — ומצות לכל השכונה לקראת פסח.';
    if (tc) tc.textContent = 'פתח תקווה · נתוני מפה: © OpenStreetMap contributors (ODbL)';
  }

  // ---------- הולכי רגל ----------
  const wr = G.rng(18);
  const SHIRTS = [0xe74c3c, 0x3498db, 0xf1c40f, 0x9b59b6, 0x1abc9c, 0xffffff, 0xe67e22, 0x95a5a6, 0x34495e, 0xff7eb3];
  const SKINS = [0xf1c9a0, 0xe2b088, 0xc98e62, 0x8d5a3b, 0xf5d6b8];
  const HAIRS = [0x222222, 0x4a2f1b, 0x8a6a3a, 0xc9a26b, 0x777777];
  const walkers = [];
  // מסלול כללי: נקודות, אורך מצטבר; סגור (לולאה) או פתוח (הלוך-חזור)
  function mkPath(pts, closed) {
    const P = closed ? pts.concat([pts[0]]) : pts.slice();
    const cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { pts: P, cum, len: cum[cum.length - 1] || 1, closed };
  }
  function pathPoint(P, s) {
    if (P.closed) s = ((s % P.len) + P.len) % P.len;
    else {
      s = ((s % (2 * P.len)) + 2 * P.len) % (2 * P.len);
      if (s > P.len) s = 2 * P.len - s;
    }
    let i = 1;
    while (i < P.cum.length - 1 && P.cum[i] < s) i++;
    const a = P.pts[i - 1], b = P.pts[i], seg = P.cum[i] - P.cum[i - 1] || 1, f = (s - P.cum[i - 1]) / seg;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  const cityPaths = W.paths && W.paths.length ? W.paths.filter((p) => {
    const m = p.pts[(p.pts.length / 2) | 0];
    return Math.hypot(m[0] - (SPOT.playerStart ? SPOT.playerStart.x : 0), m[1] - (SPOT.playerStart ? SPOT.playerStart.z : 0)) < 420;
  }) : null;
  function spawnWalker(woman) {
    const ring = W.rings ? W.rings[(wr() * W.rings.length) | 0] : [0, 0];
    const look = woman ? woman.look : { shirt: SHIRTS[(wr() * SHIRTS.length) | 0], pants: [0x2c3e50, 0x333333, 0x5d4037, 0x1f3f8f][(wr() * 4) | 0], skin: SKINS[(wr() * SKINS.length) | 0] };
    const r = wr();
    if (woman) {}
    else if (r < 0.2) { look.hat = 'fedora'; look.beard = HAIRS[(wr() * 3) | 0]; look.jacket = 0x1a1a1a; look.shirt = 0xffffff; }
    else if (r < 0.4) { look.kippah = [0x1b3a8a, 0xffffff, 0x222222][(wr() * 3) | 0]; look.hair = HAIRS[(wr() * HAIRS.length) | 0]; }
    else if (r < 0.55) look.cap = SHIRTS[(wr() * SHIRTS.length) | 0];
    else look.hair = HAIRS[(wr() * HAIRS.length) | 0];
    const p = G.makePerson(look);
    p.look0 = look;
    p.woman = !!woman;
    scene.add(p.group);
    const icon = G.makeIcon('hey');
    icon.position.y = 2.8;
    icon.visible = false;
    p.group.add(icon);
    const w = { p, icon, iconT: 0, cx: ring[0], cz: ring[1], t: wr() * 4, dir: wr() < 0.5 ? 1 : -1, speed: 1.3 + wr() * 0.9, x: 0, z: 0, rot: 0, ox: 0, oz: 0, wait: 0, greeted: false, phase: wr() * 6 };
    if (cityPaths && cityPaths.length) {
      const cp = cityPaths[(wr() * cityPaths.length) | 0];
      w.path = mkPath(cp.pts, false);
      w.s = wr() * w.path.len * 2;
    }
    if (woman) {
      w.rcKey = woman.key;
      w.look = look;
      rcWalkers.push(w);
    }
    walkers.push(w);
  }
  for (let i = 0; i < (cityPaths ? 26 : 14); i++) spawnWalker();
  // כל עובר אורח רביעי מקבל דמות מציאותית שמתאימה למראה שלו (חרדי, דתי, חילוני)
  walkers.forEach((w, i) => {
    if (isTouch && i % 2) return;
    const L = w.look = w.p.look0;
    w.rcKey = L.hat ? 'haredi' : L.kippah !== undefined ? 'dati' : ['secular1', 'striped', 'secular2', 'dati', 'secular1', 'worker', 'secular2'][i % 7];
    rcWalkers.push(w);
  });
  // עוברות אורח בלבוש צנוע, לפי תמונות הייחוס (נטענות רק כשמתקרבים)
  for (const woman of [
    { key: 'w_hilonit', look: { shirt: 0x9fb8d6, pants: 0xb9ab97, skin: 0xe2b088, hair: 0x1c1410 } },
    { key: 'w_haredit', look: { shirt: 0x28483a, pants: 0x28483a, skin: 0xf1c9a0, hair: 0x2a1c12 } },
    { key: 'w_datia', look: { shirt: 0x1f2d52, pants: 0x6f7278, skin: 0xe8c0a0, tichel: 0x24345e } },
    { key: 'w_hilonit', look: { shirt: 0x7a2f42, pants: 0x2b2d33, skin: 0xe2b088, hair: 0x2a1c12 } },
    { key: 'maya', look: { shirt: 0x3f7f78, pants: 0x4b4e54, skin: 0xf1c9a0, hair: 0x4a2f1b } },
  ]) spawnWalker(woman);
  let extraSpawned = false;
  function spawnExtraWalkers() {
    if (extraSpawned) return;
    extraSpawned = true;
    for (let i = 0; i < 8; i++) spawnWalker();
  }
  const RS = 12.8;
  function ringPoint(cx, cz, t) {
    t = ((t % 4) + 4) % 4;
    const s = Math.floor(t), f = t - s;
    const C = [[cx - RS, cz - RS], [cx + RS, cz - RS], [cx + RS, cz + RS], [cx - RS, cz + RS]];
    const a = C[s], b = C[(s + 1) % 4];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  const PS0 = SPOT.playerStart || { x: 0, z: 0 };
  const JOG = mkPath(W.jogPath || [[PS0.x, PS0.z], [PS0.x + 20, PS0.z], [PS0.x + 20, PS0.z + 20]], true);
  // מסלול הריצה של עידו נגזר מגבול הפארק — אם נקודה בו נוגעת בקיר/עמוד, דוחפים אותה החוצה (שלא ירוץ דרך קירות)
  const jogPoint = (s) => {
    const [x, z] = pathPoint(JOG, s);
    const c = W.collide ? W.collide(x, z, 0.35) : null;
    return c && c.hit ? [c.x, c.z] : [x, z];
  };

  // ---------- סמנים בעולם ----------
  const arrowTex = G.canvasTex(32, 32, (g) => {
    g.fillStyle = '#ffd23f';
    g.strokeStyle = '#13213f';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(16, 2);
    g.lineTo(30, 22);
    g.lineTo(20, 18);
    g.lineTo(20, 30);
    g.lineTo(12, 30);
    g.lineTo(12, 18);
    g.lineTo(2, 22);
    g.closePath();
    g.fill();
    g.stroke();
  });
  const arrow = new T.Group();
  const arrowMesh = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), new T.MeshBasicMaterial({ map: arrowTex, transparent: true, side: T.DoubleSide, depthWrite: false }));
  arrowMesh.rotation.x = Math.PI / 2;
  arrowMesh.position.set(0, 0.15, 2.4);
  arrow.add(arrowMesh);
  arrow.visible = false;
  scene.add(arrow);
  // סמן יעד מרחף — חרוט טורקיז הפוך, נראה מרחוק
  const navMark = new T.Group();
  const navCone = new T.Mesh(new T.ConeGeometry(0.55, 1.3, 4), new T.MeshBasicMaterial({ color: 0x2fd3f5, transparent: true, opacity: 0.9, fog: false }));
  navCone.rotation.x = Math.PI;
  navCone.renderOrder = 5;
  navMark.add(navCone);
  navMark.visible = false;
  scene.add(navMark);
  const ring = new T.Mesh(new T.RingGeometry(0.75, 0.95, 20), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);

  // ================= ממשק =================
  const ui = {
    hud: $('hud'), title: $('title'), dialog: $('dialog'), dName: $('d-name'), dText: $('d-text'), dChoices: $('d-choices'), dNext: $('d-next'),
    prompt: $('prompt'), toasts: $('toasts'), joyFill: $('joy-fill'), joyVal: $('joy-val'), joyLv: $('joy-lv'), joyBox: $('joy'), stats: $('stats'), tracker: $('tracker'),
    clock: $('clock'), keys: $('keys-hint'), radio: $('radio-label'), touch: $('touch'), actBtn: $('t-act'),
  };
  function setText(el, s) {
    if (el._t !== s) {
      el._t = s;
      el.textContent = s;
    }
  }
  function setHTML(el, s) {
    if (el._h !== s) {
      el._h = s;
      el.innerHTML = s;
    }
  }
  function show(el, on) {
    el.classList.toggle('hidden', !on);
  }
  function toast(msg, cls) {
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.textContent = msg;
    ui.toasts.appendChild(el);
    while (ui.toasts.children.length > 3) ui.toasts.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 3600);
    setTimeout(() => el.remove(), 4100);
  }
  let radioLabelT = null;
  function showRadioLabel(text, sub) {
    ui.radio.innerHTML = '';
    const b = document.createElement('b');
    b.textContent = text;
    ui.radio.appendChild(b);
    if (sub) {
      const s = document.createElement('small');
      s.textContent = sub;
      ui.radio.appendChild(s);
    }
    ui.radio.classList.add('on');
    clearTimeout(radioLabelT);
    radioLabelT = setTimeout(() => ui.radio.classList.remove('on'), sub ? 4200 : 2200);
  }
  // ״רדיו קול חב״ד״: נדלק בכל עלייה לרכב, מציג את שם השיר
  function kolCard() {
    showRadioLabel('📻 רדיו קול חב״ד', '♪ ' + (A.currentSong() || ''));
  }
  A.onSongChange((title) => {
    if (drv && S.radio === A.KOL) showRadioLabel('📻 רדיו קול חב״ד', '♪ ' + title);
  });
  const fmtTime = (s) => {
    s = Math.max(0, Math.ceil(s));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };

  // רטט בטלפון (אם המכשיר תומך ולא כובה בהגדרות)
  function buzz(p) {
    if (!isTouch || S.settings.vibrate === false || !navigator.vibrate) return;
    try {
      navigator.vibrate(p);
    } catch (e) {}
  }
  // סטטיסטיקה לכל עיר — לסיכום הפרק. partial: התחלנו לספור כשהפרק כבר היה באמצע
  function cityStats() {
    S.stats = S.stats || {};
    if (!S.stats[CITY]) S.stats[CITY] = { t: 0, joy: 0, comm: 0, acts: 0, partial: CHAPTERS[CITY] ? CHAPTERS[CITY].main.some((id) => mainDone(id)) : false };
    return S.stats[CITY];
  }
  // שמחה בלי תקרה: כל 100 = רמה. הפס מראה את ההתקדמות לרמה הבאה
  const joyLevel = (j) => Math.floor(j / 100) + 1;
  function addJoy(n) {
    const lv0 = joyLevel(S.joy);
    S.joy = Math.max(0, S.joy + n);
    if (S.mission.status === 'active') S.mission.joyGained += n;
    if (M) M.onGain('joy', n);
    if (n > 0) {
      const st = cityStats();
      st.joy += n;
      if (n >= 3) st.acts++;
    }
    ui.joyBox.classList.remove('pulse');
    void ui.joyBox.offsetWidth;
    ui.joyBox.classList.add('pulse');
    if (FX && n >= 3) FX.sparkle(drv ? drv.x : player.x, drv ? drv.z : player.z, 6 + n);
    const lv = joyLevel(S.joy);
    if (lv > lv0) {
      toast('✨ רמת שמחה ' + lv + '! העיר מרגישה את האור', 'gold');
      A.cheer && A.cheer();
      buzz([40, 60, 40, 60, 90]);
      earn(50, 'תרומה לפעילות');
    } else if (n >= 3) buzz(30);
  }
  // ---------- כסף ----------
  function earn(n, why) {
    S.money = (S.money || 0) + n;
    if (A.coin) A.coin();
    toast('💰 +' + n + ' ₪' + (why ? ' · ' + why : ''), 'gold');
    save();
  }
  function pay(n) {
    if ((S.money || 0) < n) return false;
    S.money -= n;
    if (n && A.coin) A.coin();
    save();
    return true;
  }
  function addCommunity(n) {
    if (n > 0) cityStats().comm += n;
    S.community += n;
    if (S.mission.status === 'active') S.mission.communityGained += n;
    if (M) M.onGain('community', n);
  }

  // ================= קלט =================
  const keys = {};
  const joy = { x: 0, y: 0, mag: 0, id: null };
  const touch = { gas: false, brake: false };
  let mode = 'title', prevMode = 'play';

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    initAudioOnce();
    onKey(e);
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    if (mode === 'play') pauseGame();
  });
  // המסך לא מחשיך באמצע משחק (Wake Lock). הדפדפן משחרר את הנעילה כשיוצאים מהאפליקציה — מבקשים שוב כשחוזרים
  let wakeLock = null;
  function keepAwake() {
    if (wakeLock || mode === 'title' || document.hidden || !navigator.wakeLock) return;
    wakeLock = true;
    navigator.wakeLock.request('screen').then((l) => {
      wakeLock = l;
      l.addEventListener('release', () => (wakeLock = null));
    }, () => (wakeLock = null));
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
    else keepAwake();
  });
  // בחלק מהדפדפנים (אייפון) הבקשה עובדת רק אחרי נגיעה
  document.addEventListener('pointerdown', keepAwake);
  window.addEventListener('beforeunload', save);
  document.addEventListener('pointerdown', initAudioOnce);
  let audioReady = false;
  function initAudioOnce() {
    if (audioReady) return;
    audioReady = true;
    A.init();
    A.setEnabled(S.settings.sound);
    // משחק שמור עם ניגון ישן מתחיל ברדיו כבוי
    if ((S.radio === A.KOL && !drv) || (S.radio !== A.KOL && A.hasSongs())) S.radio = 0;
    A.setStation(S.radio);
  }

  function digitOf(code) {
    const m = /^(Digit|Numpad)([1-9])$/.exec(code);
    return m ? +m[2] : 0;
  }
  let shareOpen = false;
  function onKey(e) {
    const c = e.code === 'NumpadEnter' ? 'Enter' : e.code;
    // Enter מטופל כאן בלבד, כדי שלא "ילחץ" שוב על כפתור שנשאר בפוקוס
    if (c === 'Enter' && !e.repeat) e.preventDefault();
    if (c === 'Enter' && e.repeat) return e.preventDefault();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c) && mode !== 'title') e.preventDefault();
    if (mode === 'matzah' || mode === 'ball') return; // למאפייה ולכדורגל מקשים משלהם
    if (mode === 'shop') { if (!e.repeat) SHOP.key(c); return; }
    // חלון השיתוף פתוח (מעל כל מסך): Esc / Enter סוגרים אותו, ושאר המקשים לא נוגעים במשחק
    if (shareOpen) {
      if (c === 'Escape' || c === 'Enter') closeShare();
      return;
    }
    if (mode === 'title') {
      if (c === 'Enter') $('btn-play').click();
      return;
    }
    if (mode === 'journal') {
      if (c === 'Escape' || c === 'Enter' || c === 'KeyP') closeJournal();
      return;
    }
    if (mode === 'map') {
      if (c === 'Escape' || c === 'KeyM' || c === 'Enter') closeBigMap();
      else if (c === 'Equal' || c === 'NumpadAdd') bmZoom(1.3);
      else if (c === 'Minus' || c === 'NumpadSubtract') bmZoom(1 / 1.3);
      return;
    }
    if (c === 'Escape' || c === 'KeyP') {
      if (mode === 'play') pauseGame();
      else if (mode === 'paused') resumeGame();
      else if (mode === 'panel') closePanel();
      else if (mode === 'confirm') closeConfirm();
      return;
    }
    if (mode === 'paused') {
      if (c === 'Enter') resumeGame();
      return;
    }
    if (mode === 'panel') {
      if (c === 'Enter') {
        const up = $('btn-upgrade');
        if (up) up.click();
        else closePanel();
      }
      return;
    }
    if (mode === 'dialog') {
      const d = digitOf(c);
      if (d) dialogChoose(d - 1);
      else if (dlg && dlg.cur.c && !dlg.typing && (c === 'ArrowUp' || c === 'ArrowDown' || c === 'KeyW' || c === 'KeyS')) moveChoice(c === 'ArrowUp' || c === 'KeyW' ? -1 : 1);
      else if (c === 'Enter' && dlg && dlg.cur.c && !dlg.typing) dialogChoose(dlg.sel);
      else if (c === 'KeyE' || c === 'Enter' || c === 'Space') dialogAdvance();
      return;
    }
    if (mode === 'tefillin') {
      if (c === 'KeyE' || c === 'Enter' || c === 'Space') wrapTefillin();
      return;
    }
    if (mode === 'results') {
      if (c === 'Enter') closeResults();
      return;
    }
    if (mode !== 'play') return;
    if ((c === 'KeyE' || c === 'Enter') && call && mode === 'play') endCall(true);
    else if (c === 'KeyE' || c === 'Enter') interact();
    else if (c === 'KeyV') toggleCam();
    else if (c === 'KeyR') radio();
    else if (c === 'KeyN') nextSong();
    else if (c === 'KeyB') setGps('home');
    else if (c === 'KeyT') setGps('tank');
    else if (c === 'KeyG') setHelp();
    else if (c === 'KeyM') openBigMap();
    else if (c === 'KeyH' || c === 'KeyQ') horn();
  }
  function virtualKey(code) {
    initAudioOnce();
    onKey({ code, preventDefault() {} });
  }
  function axis() {
    let x = 0, y = 0;
    if (keys.KeyD || keys.ArrowRight) x += 1;
    if (keys.KeyA || keys.ArrowLeft) x -= 1;
    if (keys.KeyW || keys.ArrowUp) y += 1;
    if (keys.KeyS || keys.ArrowDown) y -= 1;
    return { x, y };
  }

  // ---------- מבט בעכבר (גוף שלישי) ----------
  function toggleCam() {
    if (drv && drv.bus && S.settings.cam !== 'iso') return BUS.view();
    S.settings.cam = { third: 'first', first: 'iso' }[S.settings.cam] || 'third';
    tp.yaw = drv ? drv.h : player.rot;
    if (S.settings.cam === 'iso' && document.pointerLockElement) document.exitPointerLock();
    toast(S.settings.cam === 'iso' ? 'מצלמה: מבט על (איזומטרי)' : S.settings.cam === 'first' ? (drv && drv.P.hide ? 'מצלמה: מתוך הרכב 🚗' + (phoneUI() ? ' — גררו כדי להסתכל לצדדים' : ' — העכבר מביט לצדדים') : 'מצלמה: גוף ראשון — מעל הכידון 🛵') : phoneUI() ? 'מצלמה: גוף שלישי — גררו כדי לסובב את המבט' : 'מצלמה: גוף שלישי — העכבר מסובב את המבט');
    save();
  }
  function look(dx, dy) {
    tp.yaw -= dx * 0.0028;
    tp.pitch = G.clamp(tp.pitch + dy * 0.0022, -0.3, 1.15);
    if (drv) {
      tp.vanOff -= dx * 0.0028;
      tp.lookT = 1.6;
    }
  }
  let dragId = null, dragX = 0, dragY = 0;
  canvas.addEventListener('click', () => {
    if (mode === 'play' && isThird() && !phoneUI() && !document.pointerLockElement && canvas.requestPointerLock) canvas.requestPointerLock();
  });
  document.addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas && mode === 'play') look(e.movementX, e.movementY);
  });
  // במגע: גרירה בחצי הימני של המסך מסובבת את המצלמה
  canvas.addEventListener('pointerdown', (e) => {
    if ((e.pointerType === 'mouse' && !phoneUI()) || dragId !== null) return;
    dragId = e.pointerId;
    if (e.pointerType === 'mouse') canvas.setPointerCapture(dragId);
    dragX = e.clientX;
    dragY = e.clientY;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    look((e.clientX - dragX) * 1.6, (e.clientY - dragY) * 1.6);
    dragX = e.clientX;
    dragY = e.clientY;
  });
  const endDrag = (e) => {
    if (e.pointerId === dragId) dragId = null;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---------- שליטה במגע ----------
  const jEl = $('joystick'), knob = $('knob');
  function moveJoy(e) {
    const r = jEl.getBoundingClientRect(), R = r.width / 2;
    let dx = (e.clientX - (r.left + R)) / R, dy = (e.clientY - (r.top + R)) / R;
    const l = Math.hypot(dx, dy);
    if (l > 1) {
      dx /= l;
      dy /= l;
    }
    joy.x = dx;
    joy.y = -dy;
    joy.mag = Math.min(1, l);
    knob.style.transform = `translate(${dx * 64.8}%, ${dy * 64.8}%)`; // באחוזים: נכון בכל הגדלה
  }
  jEl.addEventListener('pointerdown', (e) => {
    joy.id = e.pointerId;
    jEl.setPointerCapture(e.pointerId);
    moveJoy(e);
  });
  jEl.addEventListener('pointermove', (e) => {
    if (e.pointerId === joy.id) moveJoy(e);
  });
  const endJoy = (e) => {
    if (e.pointerId !== joy.id) return;
    joy.id = null;
    joy.x = joy.y = joy.mag = 0;
    knob.style.transform = '';
  };
  jEl.addEventListener('pointerup', endJoy);
  jEl.addEventListener('pointercancel', endJoy);
  function holdBtn(id, key) {
    const el = $(id);
    const on = (e) => {
      e.preventDefault();
      touch[key] = true;
      el.classList.add('down');
    };
    const off = () => {
      touch[key] = false;
      el.classList.remove('down');
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  }
  holdBtn('t-gas', 'gas');
  holdBtn('t-brake', 'brake');
  for (const [id, code] of [['t-act', 'KeyE'], ['t-horn', 'KeyH'], ['t-radio', 'KeyR'], ['t-next', 'KeyN']]) {
    $(id).addEventListener('pointerdown', (e) => {
      e.preventDefault();
      virtualKey(code);
    });
  }
  $('pause-btn').addEventListener('click', () => virtualKey('Escape'));

  // ================= התנגשויות =================
  function collideCircle(x, z, r, dyn) {
    if (W.collide) return W.collide(x, z, r, dyn);
    let hit = false;
    for (let it = 0; it < 2; it++) {
      for (const b of W.boxes) {
        if (x + r < b.x1 || x - r > b.x2 || z + r < b.z1 || z - r > b.z2) continue;
        const cx = Math.max(b.x1, Math.min(x, b.x2)), cz = Math.max(b.z1, Math.min(z, b.z2));
        const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          x = cx + (dx / d) * r;
          z = cz + (dz / d) * r;
        } else {
          const l = x - b.x1, rr = b.x2 - x, t = z - b.z1, bt = b.z2 - z, m = Math.min(l, rr, t, bt);
          if (m === l) x = b.x1 - r;
          else if (m === rr) x = b.x2 + r;
          else if (m === t) z = b.z1 - r;
          else z = b.z2 + r;
        }
      }
      const pushC = (c) => {
        const dx = x - c.x, dz = z - c.z, R = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 >= R * R || d2 < 1e-8) return;
        const d = Math.sqrt(d2);
        x = c.x + (dx / d) * R;
        z = c.z + (dz / d) * R;
        hit = true;
      };
      for (const c of W.circles) pushC(c);
      if (dyn) for (const c of dyn) pushC(c);
    }
    if (W.keepIn) { const q = W.keepIn(x, z, r); return { x: q[0], z: q[1], hit: hit || q[2] }; }
    const lim = W.HALF - r;
    if (Math.abs(x) > lim || Math.abs(z) > lim) hit = true;
    x = G.clamp(x, -lim, lim);
    z = G.clamp(z, -lim, lim);
    return { x, z, hit };
  }
  // עיגולי התנגשות של כלי רכב (לאורך הציר שלו)
  function vehicleCircles(v, out) {
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    for (const k of v.P.offs) out.push({ x: v.x + fx * k, z: v.z + fz * k, r: v.P.r });
    return out;
  }
  function vanCircles(out, except) {
    for (const v of vehicles) if (v !== except && v !== drv) vehicleCircles(v, out);
    if (TR) TR.obstacles(out);
    return out;
  }
  function npcCircles(out) {
    for (const n of npcs) if (!n.hidden) out.push({ x: n.x, z: n.z, r: 0.42 });
    if (M) M.obstacles(out);
    if (EV) EV.obstacles(out);
    return out;
  }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // ================= שחקן וכלי רכב =================
  // קלט מסך (ימינה/קדימה) → כיוון בעולם, לפי המצלמה הפעילה
  function worldDir(ix, iy) {
    if (isThird()) {
      const fx = Math.sin(tp.yaw), fz = Math.cos(tp.yaw);
      return [fx * iy - fz * ix, fz * iy + fx * ix];
    }
    return [(ix - iy) * SQ, (-ix - iy) * SQ];
  }
  function updatePlayer(dt) {
    const k = axis();
    let ix = k.x + joy.x, iy = k.y + joy.y;
    let len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
      len = 1;
    }
    const sprint = keys.ShiftLeft || keys.ShiftRight || joy.mag > 0.95;
    // בתהלוכה הולכים בקצב של הילדים (M.walkMax)
    const sp = Math.min((sprint ? 9.5 : 6) * (SHOP && SHOP.boost ? 1.25 : 1) * (S.look && S.look.run ? 1.12 : 1) * len, (M && M.walkMax && M.walkMax()) || 99);
    player.spd = sp;
    // קפיצה (רווח)
    if (keys.Space && player.jy <= 0 && player.vy <= 0) {
      player.vy = 5.2;
      A.step(true);
    }
    if (player.jy > 0 || player.vy > 0) {
      player.vy -= 16 * dt;
      player.jy = Math.max(0, player.jy + player.vy * dt);
      if (player.jy === 0) {
        player.vy = 0;
        A.step(false);
      }
    }
    if (len > 0.1) {
      const [wx, wz] = worldDir(ix, iy);
      // בקצב תמונה נמוך הצעד ארוך מהגוף — מחלקים אותו, כדי לא לעבור דרך קירות
      const dynW = npcCircles(vanCircles([])), nw = Math.max(1, Math.ceil((sp * dt) / 0.4));
      const ox = player.x, oz = player.z;
      for (let i = 0; i < nw; i++) {
        const r = collideCircle(player.x + (wx * sp * dt) / nw, player.z + (wz * sp * dt) / nw, 0.45, dynW);
        player.x = r.x;
        player.z = r.z;
      }
      if (W.crossesWall && W.crossesWall(ox, oz, player.x, player.z)) {
        player.x = ox;
        player.z = oz;
      }
      player.rot = G.lerpAngle(player.rot, Math.atan2(wx, wz), 1 - Math.exp(-15 * dt));
      player.phase += dt * sp * 1.6;
      player.moving = true;
    } else player.moving = false;
  }

  let bumpCd = 0, walkerToastCd = 0;
  // רכב לכוד: לוחצים גז או רוורס שתי שניות, והוא חסום גם מלפנים וגם מאחור (נדחק בין שני עצים בכיכר, למשל).
  // כשאין לו לאן לזוז — מחזירים אותו לכביש הקרוב. מי שסתם נדחף לקיר יכול לנסוע אחורה, ולא קורה לו כלום
  function freeTrapped(v, dt, dyn) {
    if (Math.hypot(v.x - v.jx, v.z - v.jz) > 0.5 || v.jx === undefined || !v.blocked) {
      v.jx = v.x;
      v.jz = v.z;
      v.jam = 0;
      return;
    }
    if ((v.jam += dt) < 2 || !W.nearestRoad) return;
    v.jam = 0;
    const free = (x, z, h, list) => v.P.offs.every((k) => !collideCircle(x + Math.sin(h) * k, z + Math.cos(h) * k, v.P.r - 0.05, list).hit);
    // תנועה חולפת לא נחשבת: היא תזוז לבד
    const fixed = [];
    for (const o of vehicles) if (o !== v) vehicleCircles(o, fixed);
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    for (const s of [1, -1]) if (free(v.x + fx * 0.7 * s, v.z + fz * 0.7 * s, v.h, fixed)) return;
    const q = W.nearestRoad(v.x, v.z, 120);
    if (!q) return;
    const s = q.dx * fx + q.dz * fz < 0 ? -1 : 1, h = Math.atan2(q.dx * s, q.dz * s);
    for (const k of [0, 3, -3, 6, -6, 9, -9, 12, -12]) {
      const x = q.x + q.dx * k, z = q.z + q.dz * k;
      if (!free(x, z, h, dyn)) continue;
      v.x = x;
      v.z = z;
      v.h = tp.yaw = h;
      v.v = v.blocked = 0;
      toast('🔧 הרכב נתקע — חזרתם לכביש');
      return;
    }
  }
  const DRIFT_MIN = 8; // מהירות מינימלית להחלקה (מ׳ לשנייה)
  function updateVehicle(v, dt) {
    const P = v.P;
    const k = axis();
    let throttle = k.y, steer = -k.x;
    let brake = !!keys.Space;
    if (brake && v.v < 1) {
      brake = false;
      throttle = -1;
    }
    if (touch.gas) throttle = 1;
    if (touch.brake) throttle = -1;
    if (joy.mag > 0.25) {
      const [wx, wz] = worldDir(joy.x, joy.y);
      const desired = Math.atan2(wx, wz);
      if (v.v < -0.5) steer = G.clamp(-G.wrapAngle(desired + Math.PI - v.h) * 2.2, -1, 1);
      else steer = G.clamp(G.wrapAngle(desired - v.h) * 2.2, -1, 1);
      if (!touch.gas && !touch.brake) throttle = 0.65 * joy.mag;
    }
    // נהג אוטומטי (למשל הניידת של ברסלב): השחקן נוסע כנוסע
    if (v.auto) {
      const c = v.auto(dt, v);
      // נהג אוטומטי ״קינמטי״: הרכב נע לאורך המסלול בלי פיזיקה ובלי התנגשויות — נסיעה חלקה
      if (c.kin) {
        v.x = c.kin.x;
        v.z = c.kin.z;
        v.h = c.kin.h;
        v.v = c.kin.v;
        v.steer = 0;
        v.lean = 0;
        for (const w of v.m.wheels) w.rotation.x += (v.v * dt) / v.P.wheelR;
        player.x = v.x;
        player.z = v.z;
        player.rot = v.h;
        return;
      }
      throttle = c.throttle;
      steer = c.steer;
      brake = !!c.brake;
    }
    // הרגל והידיים לא מגיבות ברגע אחד: הגז נבנה, וההגה מסתובב — לאט יותר במהירות גבוהה
    const press = throttle, quick = G.clamp(Math.abs(v.v) / P.max, 0, 1);
    if (!v.auto) {
      v.gasS = G.moveToward(v.gasS || 0, throttle, (Math.abs(throttle) < Math.abs(v.gasS || 0) || throttle * (v.gasS || 0) < 0 ? 12 : 4.5) * dt);
      if (throttle > 0.05) throttle = Math.max(0.06, v.gasS);
      const back = Math.abs(steer) < Math.abs(v.steerS || 0) || steer * (v.steerS || 0) < 0;
      steer = v.steerS = G.moveToward(v.steerS || 0, steer, (back ? 8.5 : 6.5 - 2.5 * quick) * (P.hide ? 1 : 1.2) * dt);
    }
    const mods = M ? M.driveMods(v) : { max: 1, grip: 1 };
    const MAX = P.max * mods.max, REV = v.type === 'bike' ? -3 : -7, ACC = P.acc * (1.22 - 0.72 * quick * quick); // דחיפה חזקה בהתחלה, שנחלשת לקראת המהירות המרבית
    // בלימה תוך כדי פנייה במהירות: הזנב בורח והרכב מחליק הצידה (בטלפון: כפתור הבלם עם הטיית הג׳ויסטיק)
    const braking = brake || (throttle < -0.05 && v.v > 0.3), dry = 1 - 0.35 * (rainAmt());
    v.drift = !v.auto && braking && v.v > (v.drift ? 5 : DRIFT_MIN) && Math.abs(steer) > (v.drift ? 0.2 : 0.45);
    // הבלם ננעץ בהדרגה (כחמישית שנייה), אחרת העצירה מרגישה כמו קיר
    v.brkS = braking ? Math.min(1, (v.brkS || 0.45) + dt * 3) : 0;
    const bite = (v.drift ? 0.55 : v.brkS) * dry;
    if (brake) v.v = G.moveToward(v.v, 0, 27 * bite * dt);
    else if (throttle > 0.05) v.v += (v.v < 0 ? 26 : ACC) * throttle * dt;
    else if (throttle < -0.05) v.v += (v.v > 0.3 ? -22 * bite : -8) * -throttle * dt;
    else v.v = G.moveToward(v.v, 0, (v.type === 'bike' ? 2.5 : 5) * dt);
    if (v.v > MAX) v.v = G.moveToward(v.v, MAX, 30 * dt);
    else v.v = G.clamp(v.v, REV, MAX * (press > 0 ? Math.max(0.4, press) : 1));
    let sf = G.clamp(Math.abs(v.v) / 4, 0, 1) * (1 - 0.4 * G.clamp(Math.abs(v.v) / Math.max(21, P.max), 0, 1)) * mods.grip * P.grip;
    // תקועים מול קיר ולוחצים גז/רוורס: מאפשרים להסתובב לאט כדי לצאת
    let dir = Math.sign(v.v);
    if (v.blocked > 0 && Math.abs(throttle) > 0.1) {
      sf = Math.max(sf, 0.35);
      if (!dir) dir = Math.sign(throttle);
    }
    const h0 = v.h;
    v.h += steer * 2.2 * sf * dir * dt * (v.drift ? 1.2 : 1);
    // כיוון התנועה מפגר אחרי האף בזמן החלקה, ומתיישר מהר כשמשחררים. slip = הזווית ביניהם
    v.slip = v.auto ? 0 : G.clamp((v.slip || 0) + (v.drift ? G.wrapAngle(v.h - h0) * 0.6 : 0), -0.5, 0.5) * Math.exp(-(v.drift ? 1.3 : 6) * dt);
    if (Math.abs(v.slip) < 1e-3) v.slip = 0;
    if (v.v < -0.5 && !S.flags.revTip) {
      S.flags.revTip = true;
      toast('⬅ רוורס! הבלם הוא גם הילוך אחורי — ממשיכים ללחוץ כשהרכב עומד', 'gold');
    }
    if (phoneUI()) $('t-brake').classList.toggle('rev', v.v < -0.5);
    v.steer = steer;
    v.thr = throttle;
    v.brkIn = brake ? 2 : throttle < -0.05 && v.v > 0.3 ? 1 : 0; // לקול הבלימה: 2 = בלם יד, 1 = בלם רגיל
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    // הנסיעה מחולקת לצעדים קצרים מרוחב הרכב: גם ב־20 תמונות לשנייה לא עוברים דרך קירות
    const nSub = Math.max(1, Math.ceil((Math.abs(v.v) * dt) / (P.r * 0.9)));
    const dyn = npcCircles(vanCircles([], v)), ox = v.x, oz = v.z, ofx = Math.sin(h0), ofz = Math.cos(h0);
    let hit = false, slowed = 0;
    const mx = Math.sin(v.h - v.slip), mz = Math.cos(v.h - v.slip);
    for (let sub = 0; sub < nSub; sub++) {
    v.x += (mx * v.v * dt) / nSub;
    v.z += (mz * v.v * dt) / nSub;
    // גבול העיר: עצירה רכה (בלי התנגשות), כדי שאפשר יהיה להסתובב ולחזור
    const lim = W.HALF - 3, kp = W.keepIn ? W.keepIn(v.x, v.z, 3) : [G.clamp(v.x, -lim, lim), G.clamp(v.z, -lim, lim), Math.abs(v.x) > lim || Math.abs(v.z) > lim];
    if (kp[2]) {
      v.x = kp[0];
      v.z = kp[1];
      v.v *= Math.exp((-2.5 * dt) / nSub);
      v.blocked = 0.5;
    }
    // התנגשות: עיגולים לאורך הרכב, מול העולם, דמויות, רכבים אחרים ותנועה
    for (let it = 0; it < 2; it++) {
      let px = 0, pz = 0;
      for (const k2 of P.offs) {
        const cx = v.x + fx * k2, cz = v.z + fz * k2;
        const r = collideCircle(cx, cz, P.r, dyn);
        if (r.hit) {
          hit = true;
          if (Math.abs(r.x - cx) > Math.abs(px)) px = r.x - cx;
          if (Math.abs(r.z - cz) > Math.abs(pz)) pz = r.z - cz;
        }
      }
      v.x += px;
      v.z += pz;
      if (hit && (px * mx + pz * mz) * Math.sign(v.v) < -0.005) {
        v.slip *= 0.4;
        if (Math.abs(v.v) > 7 && bumpCd <= 0) {
          A.crash(Math.min(1, Math.abs(v.v) / 20));
          buzz(Math.round(40 + Math.min(1, Math.abs(v.v) / 20) * 80));
          bumpCd = 0.6;
          if (TR) TR.bumped(v);
          G.FEEL.kick(v, 0.25, Math.sign(v.v) * 0.05 * Math.min(20, Math.abs(v.v)), (Math.random() - 0.5) * 0.7);
        }
        // לכל היותר שתי האטות בתמונה, בלי קשר למספר הצעדים
        if (slowed++ < 2) v.v *= 0.5;
      }
    }
    }
    // רכב בתנועה שלוחץ אותנו אל קיר לא ידחוף אותנו דרכו אל תוך הבניין
    if (hit && W.crossesWall && P.offs.some((k) => W.crossesWall(ox + ofx * k, oz + ofz * k, v.x + fx * k, v.z + fz * k))) {
      v.x = ox;
      v.z = oz;
      v.h = h0;
      v.v = 0;
    }
    bumpCd -= dt;
    if (hit) v.blocked = 0.5;
    else v.blocked = Math.max(0, (v.blocked || 0) - dt);
    if (Math.abs(throttle) > 0.1) freeTrapped(v, dt, dyn);
    // מכונית נוטה מעט החוצה מהפנייה; קטנוע ואופניים נשכבים לתוך הפנייה, חזק יותר במהירות
    const turn = steer * sf * Math.sign(v.v), fast = G.clamp(Math.abs(v.v) / P.max, 0, 1);
    // הזווית לפי המהירות וחדות הפנייה, כמו רוכב אמיתי שמאזן את הכוח הצדדי
    const need = Math.atan((Math.abs(v.v) * Math.abs(turn) * 2.2) / 9.8) * 0.62;
    // ההטיה על קפיץ: נשכבים מהר לפנייה, וביציאה ממנה הגוף חוזר עם תנופה קלה לצד השני
    if (P.hide) v.lean = v.leanV = 0;
    else {
      const to = -Math.sign(turn) * Math.min(0.56, need + (v.drift ? 0.1 : 0)), n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n;
      for (let i = 0; i < n; i++) {
        v.leanV = (v.leanV || 0) + (72 * (to - v.lean) - 11.5 * (v.leanV || 0)) * d;
        v.lean += v.leanV * d;
      }
      v.lean = G.clamp(v.lean, -0.62, 0.62);
    }
    v.turn = G.lerp(v.turn || 0, turn, 1 - Math.exp(-4 * dt));
    // הכידון (קטנוע ואופניים) מסתובב עם ההיגוי
    if (v.m.bar) v.m.bar.rotation.y = G.lerp(v.m.bar.rotation.y, steer * (0.45 - 0.33 * fast) - v.slip * 0.75, 1 - Math.exp(-10 * dt));
    for (const w of v.m.wheels) w.rotation.x += (v.v * dt) / P.wheelR;
    player.x = v.x;
    player.z = v.z;
    player.rot = v.h;
    // הולכי רגל מתרחקים מכלי הרכב
    for (const w of walkers) {
      const d = Math.hypot(w.x - v.x, w.z - v.z);
      if (d < 2.6 && Math.abs(v.v) > 1) {
        const ax = (w.x - v.x) / (d || 1), az = (w.z - v.z) / (d || 1);
        w.ox += ax * (2.8 - d);
        w.oz += az * (2.8 - d);
        w.icon.visible = true;
        w.iconT = 1.2;
        if (walkerToastCd <= 0) {
          toast('זהירות — הולכי רגל! 🙂');
          walkerToastCd = 8;
        }
      }
    }
    walkerToastCd -= dt;
  }

  function enterVehicle(v) {
    // משימה ברגל (למשל חג): לא עולים על כלי רכב
    const no = M && M.noVehicles && M.noVehicles();
    if (no) return toast(no);
    drv = v;
    S.inVan = v === van;
    S.ride = v.id;
    player.p.group.visible = !v.P.hide;
    G.FEEL.kick(v, -0.32, 0, v.P.hide ? 0.22 : 0);
    v.gasS = v.steerS = v.slip = v.leanV = v.brkS = 0;
    v.drift = false;
    tp.yaw = v.h;
    A.door(v.type);
    if (v.type === 'breslev') {
      // בניידת של ברסלב: רק השיר שלהם (מהרמקול)
      S.radio = 0;
      A.setStation(0);
      A.kol(false);
    } else if (v.type === 'bike') {
      // באופניים אין רדיו
      S.radio = 0;
      A.setStation(0);
      A.kol(false);
    } else if (A.hasSongs()) {
      // הרדיו זוכר אם השחקן כיבה אותו
      S.radio = S.settings.radioOff ? 0 : A.KOL;
      A.setStation(S.radio);
      if (S.radio) setTimeout(kolCard, 150);
    }
    if (!S.flags.tankTip) {
      S.flags.tankTip = true;
      toast(isTouch ? 'ג׳ויסטיק לנהיגה · גז ובלם מימין (הבלם הוא גם רוורס) · צופר וניגון בכפתורים' : 'W גז · S בלם ורוורס · A/D היגוי · רווח בלם (וגם רוורס) · H צופר · R רדיו', 'gold');
    }
    if (v.P.hide && !S.flags.cabTip && S.settings.cam === 'third') {
      S.flags.cabTip = true;
      setTimeout(() => toast('🎥 אפשר לנהוג גם מתוך הרכב — ' + (isTouch ? 'לחצו ״נהיגה מבפנים״ למעלה' : 'לחצו V'), 'gold'), 5000);
    }
    if (v.type !== 'tank' && !S.flags['tip_' + v.type]) {
      S.flags['tip_' + v.type] = true;
      toast(v.type === 'bike' ? 'אופניים: שקט, ירוק ואיטי. H לצלצול בפעמון 🔔' : v.type === 'scooter' ? 'קטנוע: זריז ונכנס לכל סמטה 🛵' : 'המכונית של משה — מהירה, אבל בלי רמקול ובלי מקום למטען', 'gold');
    }
  }
  const enterVan = () => enterVehicle(van);
  function exitVehicle() {
    const v = drv;
    if (!v) return;
    const fx = Math.sin(v.h), fz = Math.cos(v.h);
    const lx = fz, lz = -fx, side = v.P.r + 0.9, back = v.P.len / 2 + 0.9;
    const spots = [[lx * side, lz * side], [-lx * side, -lz * side], [-fx * back, -fz * back], [fx * back, fz * back], [lx * (side + 0.9), lz * (side + 0.9)], [-lx * (side + 0.9), -lz * (side + 0.9)]];
    // צפוף (רכב חונה מצד אחד, עמודון מהצד השני): מחפשים גם לאורך הרכב, צמוד יותר ורחוק יותר
    for (const q of [side, side - 0.3, side + 0.6, side + 1.5]) for (const al of [1.3, -1.3, 2.4, -2.4]) if (Math.abs(al) < back + 0.5) for (const sg of [1, -1]) spots.push([lx * q * sg + fx * al, lz * q * sg + fz * al, 0.33]);
    for (const [ox, oz, rad] of spots) {
      const x = v.x + ox, z = v.z + oz;
      const r = collideCircle(x, z, rad || 0.45, npcCircles(vanCircles([], v)));
      // לא יורדים אל הצד השני של קיר שהרכב צמוד אליו
      if (!r.hit && !(W.crossesWall && W.crossesWall(v.x, v.z, x, z))) {
        drv = null;
        S.inVan = false;
        S.ride = null;
        if (S.radio === A.KOL) {
          S.radio = 0;
          A.setStation(0);
        }
        v.v = 0;
        v.lean = 0;
        v.turn = 0;
        G.FEEL.kick(v, 0.28, 0, v.P.hide ? -0.2 : 0);
        if (v.m.bar) v.m.bar.rotation.y = 0;
        player.x = x;
        player.z = z;
        player.rot = Math.atan2(ox, oz);
        player.p.group.visible = true;
        player.p.group.rotation.z = 0;
        A.door(v.type);
        return;
      }
    }
    toast('אין מקום לרדת כאן — זוזו קצת');
  }
  const exitVan = exitVehicle;

  function horn() {
    if (drv && drv.bus) return toast('הצופר אצל הנהג 🙂');
    if (!drv) {
      toast('צופר יש רק כשנוהגים');
      return;
    }
    if (drv.hornCd > 0) return;
    drv.hornCd = 0.7;
    if (CROWD) CROWD.honk();
    if (drv.type === 'bike') A.bell();
    else if (drv.type === 'scooter') A.beep();
    else A.horn();
    for (const w of walkers)
      if (Math.hypot(w.x - drv.x, w.z - drv.z) < 16) {
        w.icon.visible = true;
        w.iconT = 1.6;
        w.wait = Math.max(w.wait, 1.2);
      }
    if (drv !== van) return;
    const roi = npcById.roi;
    if (!S.flags.roiAttention && Math.hypot(roi.x - van.x, roi.z - van.z) < 22) {
      S.flags.roiAttention = true;
      toast(S.radio ? 'רועי הוריד את האוזניות ומזמזם את הניגון!' : 'רועי הוריד את האוזניות והסתכל לעבר הטנק!', 'gold');
      if (S.radio) addJoy(2);
      save();
    }
  }
  // R: קול חב״ד ← כבוי (בכל כלי רכב); ניגונים מסונתזים רק אם אין שירים
  function radio() {
    if (drv && drv.bus) return toast('באוטובוס הנהג בוחר את המוזיקה 🎵');
    if (!drv) {
      toast('הרדיו עובד כשנוסעים — עלו על כלי רכב');
      return;
    }
    if (drv.type === 'bike') {
      toast('באופניים אין רדיו 🚲 — רק הפעמון (H)');
      return;
    }
    if (drv.type === 'breslev') {
      toast('בניידת של ברסלב יש רק שיר אחד — נח נחמן מאומן! 🎶');
      return;
    }
    const cycle = A.hasSongs() ? [A.KOL, 0] : [1, 2, 3, 0];
    const i = cycle.indexOf(S.radio);
    S.radio = cycle[(i + 1) % cycle.length];
    S.settings.radioOff = !S.radio;
    A.setStation(S.radio);
    if (S.radio === A.KOL) kolCard();
    else showRadioLabel((S.radio ? '♪ ' : '') + A.stationName(S.radio));
  }
  // N: השיר הבא בקול חב״ד
  function nextSong() {
    if (drv && drv.bus) return BUS.skip();
    if (drv && S.radio === A.KOL) A.nextSong();
  }

  // ================= אינטראקציה =================
  let cur = null;
  function computeInteract() {
    cur = null;
    if (drv) {
      if (drv.auto) return;
      if (Math.abs(drv.v) < 2.5) {
        const qa = drv === van && M && M.vanAction();
        cur = qa ? { kind: 'quest', label: qa.label, run: qa.run, x: qa.x, z: qa.z } : { kind: 'exit', label: drv.P.hide ? 'יציאה מה' + (drv === van ? 'טנק' : 'מכונית') : 'לרדת מה' + drv.P.name };
      }
      return;
    }
    let best = 99;
    if (M)
      for (const q of M.interactables()) {
        const d = Math.hypot(player.x - q.x, player.z - q.z) - (q.prio ? 2 : 0);
        if (d < (q.r || 2) && d < best) {
          best = d;
          cur = { kind: 'quest', label: q.label, run: q.run, x: q.x, z: q.z };
        }
      }
    if (EV)
      for (const q of EV.interactables()) {
        const d = Math.hypot(player.x - q.x, player.z - q.z) - (q.prio ? 2 : 0);
        if (d < (q.r || 2) && d < best) {
          best = d;
          cur = { kind: 'quest', label: q.label, run: q.run, x: q.x, z: q.z };
        }
      }
    if (BUS) {
      const q = BUS.interactable();
      if (q) {
        const d = Math.hypot(player.x - q.x, player.z - q.z) * 0.5 + (q.prio ? 0 : 1);
        if (d < best) {
          best = d;
          cur = { kind: 'quest', label: q.label, run: q.run, x: q.x, z: q.z };
        }
      }
    }
    for (const n of npcs) {
      if (n.hidden) continue;
      const d = dist(player, n);
      // פעולת משימה בהישג יד קודמת לסתם שיחה: המתנות של שניידר עומדות צמוד לר׳ מנחם, והוא ״גנב״ את הכפתור
      const lead = cur && cur.kind === 'quest' && [null, 'hint', 'ok', 'wait'].includes(n.iconKind) ? 1 : 0;
      if (d < 2.5 && d + lead < best) {
        best = d;
        cur = { kind: 'npc', ref: n, label: 'לדבר עם ' + n.def.name, x: n.x, z: n.z };
      }
    }
    // אדם שעומד ממש לידך קודם לרכב (טנק גדול שחונה ליד דוכן לא ״גונב״ את השיחה)
    const talkFirst = cur && cur.kind === 'npc' && best < 2.0;
    for (const v of vehicles) {
      if (v.locked || talkFirst) continue;
      const dv = Math.hypot(player.x - v.x, player.z - v.z) - v.P.len / 3.5;
      if (dv < 2.2 && dv < best) {
        best = dv;
        cur = { kind: 'van', ref: v, label: v.P.enter, x: v.x, z: v.z };
      }
    }
    // דלת של חנות: רק אם אין שם משהו אחר לעשות
    if (SHOP && !cur) {
      const q = SHOP.interactable(player);
      if (q) {
        best = q.d;
        cur = { kind: 'quest', label: q.label, run: q.run, x: q.x, z: q.z };
      }
    }
    if (FB && !cur && !drv) {
      const q = FB.interactable();
      if (q) { best = 3; cur = { kind: 'quest', label: q.label, run: q.run, x: q.x, z: q.z }; }
    }
    const door = W.places.chabadDoor, dd = dist(player, door);
    // מאפיית המצות ליד המטבח
    if (MZ) {
      const it = MZ.interactable(player), dz = it ? dist(player, MZ.spot) : 99;
      if (it && dz < best) {
        best = dz;
        cur = { kind: 'matzah', label: it.label, x: it.x, z: it.z };
      }
    }
    // הדלת מנצחת רק אם היא קרובה בבירור יותר מאדם שעומד לידה (משה ליד הדלת)
    if (dd < 1.8 && dd < best - (cur && cur.kind === 'npc' ? 0.4 : 0)) {
      best = dd;
      cur = { kind: 'door', label: 'כניסה לבית חב״ד', x: door.x, z: door.z };
    }
    if (!cur)
      for (const w of walkers) {
        const d = dist(player, w);
        if (d < 1.7 && d < best) {
          best = d;
          cur = { kind: 'walker', ref: w, label: 'לומר שלום', x: w.x, z: w.z };
        }
      }
  }
  const GREETS = ['בוקר טוב!', 'שבוע טוב, רבי!', 'איזה יום יפה היום', 'אה, השליח החדש! ברוך הבא לשכונה', 'תמסור ד״ש למשה!', 'ראיתי את הטנק שלך — אחלה ניגונים', 'שיהיה לך יום מוצלח!', 'שבת שלום מראש!'];
  function interact() {
    if (drv && drv.bus) return BUS.act();
    if (drv && drv.auto && !drv.canExit) {
      toast(drv.autoMsg || 'נוסעים! יורדים בעצירה הבאה');
      return;
    }
    if (drv && drv.auto && drv.canExit) {
      exitVehicle();
      return;
    }
    if (drv) {
      if (Math.abs(drv.v) >= 2.5) toast('האטו כדי לרדת');
      else if (cur && cur.kind === 'quest') cur.run();
      else exitVehicle();
      return;
    }
    if (!cur) return;
    if (cur.kind === 'quest') cur.run();
    else if (cur.kind === 'npc') talkTo(cur.ref);
    else if (cur.kind === 'van') enterVehicle(cur.ref);
    else if (cur.kind === 'matzah') {
      mode = 'matzah';
      MZ.open();
    } else if (cur.kind === 'door') {
      if (SHOP && SHOP.openHouse) SHOP.openHouse();
      else if (CITY !== 'hod') toast('בית חב״ד ' + CITY_NAMES[CITY] + ' — ' + npcById.moshe.def.name + ' מארח אתכם כאן 💙');
      else openPanel();
    }
    else if (cur.kind === 'walker') {
      const w = cur.ref;
      w.wait = 2.5;
      w.rot = Math.atan2(player.x - w.x, player.z - w.z);
      toast('עובר אורח: ״' + GREETS[(Math.random() * GREETS.length) | 0] + '״');
      if (!w.greeted) {
        w.greeted = true;
        S.greeted++;
        addJoy(1);
      }
      A.soft();
    }
  }

  // ================= דיאלוגים =================
  const IDLE = {
    yossi: 'סליחה, אני ממהר לאוטובוס!',
    cohen: 'בוקר טוב! חלב טרי הגיע הבוקר.',
    daniel: '(מדבר בטלפון) ...כן, כן, אני על זה.',
    roi: '(רועי מקשיב למוזיקה באוזניות ולא שם לב אליך)',
    ido: '(מתנשף) בוקר טוב! עוד שלושה סיבובים!',
  };
  const AFTER_OK = {
    yossi: 'עוד לא קיבלתי ציון במבחן... אבל הרגשתי שמישהו איתי שם. תודה!',
    cohen: 'החלות מחכות לשבת. מה שמבטיחים — מקיימים!',
    daniel: 'אם תארגנו פעם אירוע גדול — תתקשר אליי. אני רוצה להיות חלק.',
    roi: 'תשים לי את הניגון ההוא שוב כשאתה עובר פה!',
    ido: 'רצתי היום את הסיבוב הכי מהיר שלי. צירוף מקרים?',
  };
  const AFTER_NO = {
    yossi: 'סליחה על קודם, הייתי בלחץ. אולי מחר?',
    cohen: 'נדבר עוד, נדבר.',
    daniel: 'יום עמוס... בפעם הבאה.',
    roi: 'אחי, אולי בפעם אחרת.',
    ido: 'עוד סיבוב ואני בבית! אולי מחר.',
  };
  const HINTS = {
    yossi: 'יוסי הסטודנט מחכה בתחנת האוטובוס וממהר למבחן. תהיה קצר ולעניין — ותעזור לו, אל תלחץ עליו.',
    cohen: 'מר כהן מהמכולת אוהב להבין דברים לעומק. תענה לו על השאלות בסבלנות.',
    daniel: 'דניאל יושב בבית הקפה במרכז העיר. איש עסוק — אם יבקש שתחזור, תחזור.',
    roi: 'רועי בתחנת הדלק תמיד עם אוזניות. צפירה מהטנק (' + (isTouch ? 'כפתור צופר' : 'H') + ') — והוא כבר יבחין בך.',
    ido: 'עידו רץ בטיילת שבפארק. תצטרך להדביק אותו — ' + (isTouch ? 'דחפו את הג׳ויסטיק עד הסוף כדי לרוץ.' : 'Shift לריצה.'),
  };

  function dlgMoshe() {
    if (CITY !== 'hod') return M.mosheDialog();
    const m = S.mission;
    if (m.status === 'idle')
      return {
        a: { s: 'npc', t: 'בוקר טוב, שליח! אני משה, מתנדב ותיק בשכונה. ברוך הבא לחדר השכור הקטן שלנו — מכאן הכול מתחיל.', go: 'b' },
        b: { s: 'npc', t: 'יש לי בשבילך משימה ראשונה: ״רק חמש דקות״. חמישה אנשים בשכונה מחכים שמישהו יציע להם להניח תפילין. סימנתי אותם במפה.', go: 'c' },
        c: {
          s: 'npc', t: 'יש לך חמש דקות. ברגל זה רחוק — טנק המבצעים חונה פה על הכביש. ניגשים אליו ולוחצים ' + ACT + '.',
          c: [{ t: 'יאללה, מתחילים!', fx: startMission }, { t: 'רגע, קודם אני רוצה להסתובב קצת', go: 'd' }],
        },
        d: { s: 'npc', t: 'בסדר גמור. כשתהיה מוכן — אני כאן ליד הדלת.' },
      };
    if (m.status === 'active') {
      const pending = TARGET_IDS.filter((id) => !m.targets[id] || m.targets[id] === 'later');
      const id = pending[0];
      return {
        a: { s: 'npc', t: id ? HINTS[id] : 'כמעט סיימת!', go: 'b' },
        b: { s: 'npc', t: 'נשארו ' + fmtTime(m.timeLeft) + ' דקות עד השקיעה. אתה עושה עבודה טובה — תמשיך!' },
      };
    }
    if (S.chabadLevel < 2) return { a: { s: 'npc', t: 'איזה בוקר! ראית איך השכונה מגיבה? היכנס לבית חב״ד — הדלת ממש מאחוריי — ונשדרג את המקום. מגיע לנו מטבח אמיתי, ואז נמשיך למשימה הבאה.' } };
    return M.mosheDialog();
  }

  const DLG = {
    yossi: () => ({
      a: {
        s: 'npc', t: 'סליחה, אין לי זמן! האוטובוס מגיע עוד שתי דקות ויש לי מבחן בסטטיסטיקה!',
        c: [
          { t: 'בהצלחה במבחן! תפילין לוקחות פחות זמן מהאוטובוס — אני אחזיק לך את התיק.', go: 'ok' },
          { t: 'אבל אתה חייב! זה ממש חשוב!', go: 'no' },
          { t: 'רוצה שנבקש יחד הצלחה במבחן? חמש דקות, ואתה עולה לאוטובוס.', go: 'ok2' },
        ],
      },
      ok: { s: 'npc', t: '...רגע, באמת? טוב — רק אם זה מהיר. זה המבחן הכי קשה שלי השנה.', end: 'tefillin' },
      ok2: { s: 'npc', t: 'יחד? אתה יודע מה... למה לא. יאללה, מהר!', end: 'tefillin' },
      no: { s: 'npc', t: 'אחי, אני באמת לא יכול עכשיו. אולי פעם אחרת.', fx: () => setOutcome('yossi', 'declined') },
    }),
    cohen: () => ({
      a: {
        s: 'npc', t: 'שלום שלום! תפילין, אה? תגיד לי, תמיד רציתי לשאול... למה דווקא על היד ועל הראש?',
        c: [
          { t: 'היד מול הלב — הרגש והמעשה. הראש — המחשבה. מחברים את הכול יחד.', go: 'b' },
          { t: 'ככה זה. לא צריך להבין הכול.', go: 'a2' },
        ],
      },
      a2: { s: 'npc', t: 'אני דווקא אוהב להבין לפני שאני עושה משהו. תנסה להסביר לי שוב?', go: 'a' },
      b: {
        s: 'npc', t: 'יפה! את זה אהבתי. ומה בעצם יש בתוך הקופסאות השחורות?',
        c: [
          { t: 'קלף, ועליו פרשיות מהתורה — ביניהן ״שמע ישראל״.', go: 'c' },
          { t: 'סוד מסחרי 😉', go: 'b2' },
        ],
      },
      b2: { s: 'npc', t: 'חה! אתה מצחיק. אבל ברצינות?', go: 'b' },
      c: {
        s: 'npc', t: '״שמע ישראל״... אבא שלי היה אומר את זה כל ערב. בוא, תניח לי. ואתה יודע מה? לשבת אני שולח לכם חלות.',
        end: 'tefillin', fx: () => (S.flags.cohenChallot = true),
      },
    }),
    daniel: () => {
      const m = S.mission;
      if (m.targets.daniel === 'later') {
        if (m.elapsed < m.laterAt) return { a: { s: 'npc', t: '(עדיין בטלפון) עוד רגע, אני כמעט מסיים... תן לי ' + Math.ceil(m.laterAt - m.elapsed) + ' שניות.' } };
        return {
          a: {
            s: 'npc', t: 'חזרת! רוב האנשים לא חוזרים, אתה יודע? טוב, הרווחת את זה. מה עושים?',
            c: [{ t: 'מניחים תפילין, אומרים ״שמע ישראל״, ומבקשים משהו טוב לעסקים ולמשפחה.', go: 'b' }],
          },
          b: { s: 'npc', t: 'לבקש משהו? זה בדיוק מה שאני צריך היום.', end: 'tefillin' },
        };
      }
      return {
        a: {
          s: 'npc', t: '(מדבר בטלפון) ...כן, כן, תשלח לי את החוזה. — סליחה, אני באמצע שיחה חשובה. תחזור אליי עוד דקה?',
          c: [
            { t: 'בטח. אני חוזר עוד מעט.', go: 'b', fx: () => setOutcome('daniel', 'later') },
            { t: 'זה ייקח רק חמש דקות, אני מבטיח!', go: 'c' },
          ],
        },
        b: { s: 'npc', t: 'מעולה. אני לא זז מפה.' },
        c: { s: 'npc', t: '(מצביע על הטלפון) באמת, רק דקה. אני לא בורח.', fx: () => setOutcome('daniel', 'later') },
      };
    },
    roi: () => {
      if (!S.flags.roiAttention)
        return { a: { s: 'narr', t: 'רועי מתופף על המשאבה, אוזניות על הראש. הוא לא שומע אותך בכלל. אולי צפירה מהטנק תעזור? (' + (isTouch ? 'כפתור צופר' : 'H') + ')' } };
      return {
        a: {
          s: 'npc', t: 'וואו, מה זה הטנק הזה עם הרמקול? הורדתי אוזניות בשבילך, אז שיהיה שווה!',
          c: [
            { t: 'בא לך להניח תפילין? חמש דקות, ואתה חוזר למוזיקה.', go: 'b' },
            { t: 'זה טנק מבצעים! יש בו ניגונים שאתה לא מכיר.', go: 'c' },
          ],
        },
        c: { s: 'npc', t: 'ניגונים? תכל׳ס, אני בעניין. אבל מה אתה בעצם עושה פה?', c: [{ t: 'מציע לאנשים להניח תפילין. רוצה?', go: 'b' }] },
        b: { s: 'npc', t: 'האמת? לא הנחתי מאז הבר מצווה. אני בכלל זוכר איך?', c: [{ t: 'אני אעזור לך בכל שלב.', go: 'd' }] },
        d: { s: 'npc', t: 'סגור. רק אל תספר לחבר׳ה שהתרגשתי.', end: 'tefillin' },
      };
    },
    ido: () => ({
      a: {
        s: 'npc', t: '(מתנשף) היי! אני באמצע ריצה, אסור לי לעצור — הדופק יורד!',
        c: [
          { t: 'מעולה, הלב כבר פועם חזק — זה בדיוק הזמן לחמש דקות של כוח רוחני!', go: 'b' },
          { t: 'אתה חייב לעצור עכשיו, זה חשוב!', go: 'c' },
          { t: 'ריצה טובה! אני כאן כל בוקר, אם תרצה.', go: 'd' },
        ],
      },
      b: { s: 'npc', t: '(צוחק) טיעון מנצח. יאללה, אבל מהר!', end: 'tefillin' },
      c: { s: 'npc', t: 'לא היום, אחי. אני חייב לסיים את הסיבוב.', fx: () => setOutcome('ido', 'declined') },
      d: { s: 'npc', t: 'תודה שלא לחצת. אולי מחר — באמת.', fx: () => { addCommunity(1); setOutcome('ido', 'declined'); } },
    }),
  };

  function dialogFor(n) {
    if (n.nodes) return n.nodes;
    const q = M && M.npcDialog(n);
    if (q) return q;
    if (n.id === 'moshe') return dlgMoshe();
    const m = S.mission, o = m.targets[n.id];
    if (!(n.id in m.targets)) return { a: { s: 'npc', t: 'שלום, שליח!' } };
    if (m.status === 'idle') return { a: { s: 'npc', t: IDLE[n.id], go: 'b' }, b: { s: 'narr', t: 'כדאי לדבר קודם עם משה, ליד הדלת של בית חב״ד.' } };
    if (o === 'accepted') return { a: { s: 'npc', t: ((S.tef || {})[n.id] === (S.day || 0) ? 'כבר הנחנו תפילין היום, זוכר? ' : '') + AFTER_OK[n.id] } };
    if (o === 'declined') return { a: { s: 'npc', t: AFTER_NO[n.id] } };
    if (m.status === 'complete') return { a: { s: 'npc', t: 'נתראה בשכונה! אולי בפעם הבאה.' } };
    return DLG[n.id]();
  }

  let dlg = null, typeTimer = null, dlgAt = 0;
  // הלחיצה על ״פעולה״ פותחת את השיחה מתחת לאצבע: אותה לחיצה עצמה לא נחשבת כבחירה בתשובה
  let pressAt = 0;
  addEventListener('pointerdown', () => { pressAt = performance.now(); }, true);
  ui.dialog.addEventListener('click', (e) => {
    if (e.detail && pressAt <= dlgAt) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  function talkTo(n) {
    if (!n.phone) {
      n.rot = n.rotT = Math.atan2(player.x - n.x, player.z - n.z);
      if (!drv) player.rot = Math.atan2(n.x - player.x, n.z - player.z);
    }
    dlg = { npc: n, nodes: dialogFor(n), cur: null, typing: false };
    mode = 'dialog';
    dlgAt = performance.now();
    show(ui.dialog, true);
    A.click();
    showNode('a');
  }
  function showNode(id) {
    const n = dlg.nodes[id];
    dlg.cur = n;
    if (n.fx) n.fx();
    const npc = dlg.npc.def;
    ui.dName.textContent = n.s === 'narr' ? '' : npc.name + ' · ' + npc.role;
    ui.dName.classList.toggle('hidden', n.s === 'narr');
    ui.dialog.classList.toggle('narr', n.s === 'narr');
    if (G.voice) {
      const sp = n.s === 'narr' ? 'narr' : dlg.npc.id || dlg.npc.def.id;
      G.voice.speak(n.t, sp, dlg.npc.def.name, { queue: dlg.queueNext });
      dlg.queueNext = false;
    }
    ui.dChoices.innerHTML = '';
    if (n.c)
      n.c.forEach((ch, i) => {
        const b = document.createElement('button');
        b.className = 'choice';
        b.innerHTML = '<span class="num">' + (i + 1) + '</span>';
        b.appendChild(document.createTextNode(ch.t));
        b.tabIndex = -1;
        b.addEventListener('click', () => dialogChoose(i));
        b.addEventListener('mouseenter', () => setChoice(i));
        ui.dChoices.appendChild(b);
      });
    setChoice(0);
    ui.dChoices.classList.add('hidden');
    ui.dNext.classList.add('hidden');
    clearInterval(typeTimer);
    dlg.typing = true;
    let i = 0;
    const full = n.t;
    ui.dText.textContent = '';
    typeTimer = setInterval(() => {
      i += 2;
      ui.dText.textContent = full.slice(0, i);
      if (i >= full.length) finishTyping();
    }, 16);
  }
  function setChoice(i) {
    dlg.sel = i;
    const bs = ui.dChoices.children;
    for (let k = 0; k < bs.length; k++) bs[k].classList.toggle('sel', k === i);
  }
  function moveChoice(dir) {
    const n = dlg.cur.c.length;
    setChoice((dlg.sel + dir + n) % n);
    A.click();
  }
  function finishTyping() {
    clearInterval(typeTimer);
    dlg.typing = false;
    ui.dText.textContent = dlg.cur.t;
    if (dlg.cur.c) ui.dChoices.classList.remove('hidden');
    else ui.dNext.classList.remove('hidden');
  }
  function dialogAdvance() {
    if (!dlg) return;
    if (dlg.typing) return finishTyping();
    const n = dlg.cur;
    if (n.c) return;
    if (n.go) showNode(n.go);
    else closeDialog(n.end);
  }
  function dialogChoose(i) {
    if (!dlg) return;
    const n = dlg.cur;
    if (!n.c || !n.c[i]) return;
    if (dlg.typing) finishTyping();
    const ch = n.c[i];
    A.click();
    // השליח אומר את התשובה שבחר, והדמות עונה אחריו
    if (G.voice) {
      G.voice.speak(ch.t, 'player');
      dlg.queueNext = true;
    }
    if (ch.fx) ch.fx();
    if (!dlg) return;
    if (ch.go) showNode(ch.go);
    else closeDialog(ch.end);
  }
  function closeDialog(end) {
    clearInterval(typeTimer);
    show(ui.dialog, false);
    const npc = dlg && dlg.npc;
    dlg = null;
    mode = 'play';
    if (end === 'tefillin' && npc) startTefillin(npc);
    else if (typeof end === 'function') end();
  }
  ui.dNext.addEventListener('click', dialogAdvance);
  ui.dText.addEventListener('click', dialogAdvance);

  // ================= משימת התפילין =================
  function startMission() {
    const m = S.mission;
    m.status = 'active';
    m.timeLeft = 300;
    m.elapsed = 0;
    // מבצע תפילין רק באור יום: אם כבר מאוחר — מתחילים בבוקר חדש, והמשימה נגמרת בשקיעה
    if (S.time < 7 || S.time > 12) {
      if (S.time > 12) S.day = (S.day || 0) + 1;
      S.time = 8;
      setTimeout(() => toast('☀ בוקר חדש בהוד השרון — יש זמן עד השקיעה'), 1500);
    }
    m.t0 = S.time;
    A.success();
    toast('המשימה התחילה: ״רק חמש דקות״!', 'gold');
    save();
  }
  function setOutcome(id, o) {
    const m = S.mission;
    if (m.status !== 'active') return;
    m.targets[id] = o;
    const name = npcById[id].def.name;
    if (o === 'declined') {
      addJoy(3);
      toast(name + ' — לא הפעם. אבל זרע נזרע. +3 שמחה');
      A.soft();
    } else if (o === 'later') {
      m.laterAt = m.elapsed + 35;
      toast(name + ' ביקש שתחזור אליו עוד מעט');
    }
    save();
    checkMissionDone();
  }

  let tf = null;
  // שלבי ההנחה: מה כתוב, מה על הכפתור, ומה רואים על הדמות (js/realchar.js)
  const TF_STEPS = [['תפילין של יד על שריר הזרוע, מול הלב', 'להניח על הזרוע']];
  for (let i = 1; i <= 7; i++) TF_STEPS.push([i === 1 ? 'מברכים ״להניח תפילין״, ומהדקים בשבע כריכות' : 'שבע כריכות על האמה', 'כריכה ' + i + ' מתוך 7']);
  TF_STEPS.push(['תפילין של ראש: מעל המצח, מול אמצע העיניים, והקשר מאחור', 'להניח על הראש'], ['שלוש כריכות על האצבע האמצעית', 'לכרוך על האצבע']);
  const TF_SHOT = { arm: [[0.7, 1.6, 1.4], [0.08, 1.34, 0.1], 40], head: [[0.55, 1.78, 1.1], [0.02, 1.52, 0.02], 40], shema: [[0.55, 1.55, 1.85], [0.0, 1.32, 0.05], 40] };
  function startTefillin(npc) {
    const rc = npc.rc && (npc.after || (npc.p && npc.p.real === 'near')) ? npc.rc : null;
    tf = { npc, rc, step: 0, wraps: 0, w: 0, done: false, st: { pose: 'arm', wraps: 0 }, shot: null };
    mode = 'tefillin';
    $('tf-title').textContent = 'מניחים תפילין עם ' + npc.def.name;
    const wr2 = $('tf-wraps');
    wr2.innerHTML = '';
    for (let i = 0; i < 7; i++) wr2.appendChild(document.createElement('span'));
    show($('tf-btn'), true);
    show($('tf-shema'), false);
    show($('tefillin'), true);
    $('tefillin').classList.toggle('live', !!rc);
    document.body.classList.toggle('tf-live', !!rc);
    if (rc && !npc.after) {
      // השליח עומד לצידו, והמצלמה מתקרבת
      const s = Math.sin(npc.rot), c = Math.cos(npc.rot), at = (x, z) => [npc.x + x * c + z * s, npc.z - x * s + z * c];
      tf.k = 0.72;
      for (const [x, z] of [[-0.95, 0.25], [-0.9, -0.45]]) { const p = at(x, z); if (!W.collide(p[0], p[1], 0.32).hit) { player.x = p[0]; player.z = p[1]; player.rot = Math.atan2(npc.x - p[0], npc.z - p[1]); player.moving = false; tf.k = 1; break; } }
      const cc = at(TF_SHOT.shema[0][0], TF_SHOT.shema[0][2]);
      if (W.collide(cc[0], cc[1], 0.2).hit) tf.k = 0.72;
    }
    if (rc) { rc.tefillin(tf.st); tfTick(0); }
    tfLabel();
  }
  function tfLabel() {
    const q = TF_STEPS[tf.step];
    $('tf-text').textContent = q[0];
    $('tf-btn').textContent = q[1];
  }
  // המצלמה וההידוק ההדרגתי של כל כריכה
  function tfTick(dt) {
    if (!tf || !tf.rc) return;
    const n = tf.npc, q0 = TF_SHOT[tf.st.pose] || TF_SHOT.arm, asp = window.innerWidth / window.innerHeight;
    // מסך לרוחב: החלונית בצד ימין, והדמות זזה שמאלה; מסך לאורך: החלונית למטה והדמות עולה
    const dx = q0[1][0] - q0[0][0], dz = q0[1][2] - q0[0][2], sh = asp > 1.2 ? Math.min(asp, 2.2) * 0.155 : 0, dn = sh ? 0 : 0.16, hk = tf.rc.height / 1.74, mv = (p) => [(p[0] - dz * sh) * hk, (p[1] - dn) * hk, (p[2] + dx * sh) * hk], q = [mv(q0[0]), mv(q0[1]), asp < 1 ? 52 : q0[2]];
    // אחרי של ראש חוזרים אל היד, ואחרי האצבע — ״שמע ישראל״
    if (tf.next && (tf.nextT -= dt) <= 0) { tf.st.pose = tf.next; tf.next = null; tf.rc.tefillin(tf.st); }
    // סיום: מורידים הכול בסדר הפוך — אצבע, של ראש, פותחים את הכריכות, ולבסוף של יד
    if (tf.off) {
      const st = tf.st, t = (tf.offT += dt);
      if (t < 0.9) { st.hand = 0; st.pose = 'head'; }
      else if (t < 1.5) { st.head = 0; }
      else if (st.wraps > 0) { st.pose = 'arm'; st.wraps = tf.w = Math.max(0, 7 - Math.max(0, t - 2) * 4); }
      else if (!tf.boxT) tf.boxT = t + 0.45;
      else if (t > tf.boxT) return endTefillin();
      tf.rc.tefillin(st);
    } else if (tf.w < tf.wraps) { tf.w = Math.min(tf.wraps, tf.w + dt * 2.4); tf.st.wraps = tf.w; tf.rc.tefillin(tf.st); }
    if (n.after) { if (n.shot) n.shot(q, dt); return; }
    const s = Math.sin(n.rot), c = Math.cos(n.rot), y0 = n.sit ? -0.42 : 0, k = tf.k;
    if (!tf.shot) tf.shot = { pos: new T.Vector3(), look: new T.Vector3(), fov: q[2] };
    const f = dt ? 1 - Math.exp(-3.2 * dt) : 1, o = tf.shot, put = (v, p, e) => v.lerp(relocV.set(n.x + (p[0] * c + p[2] * s) * e, (p[1] + y0) * 1, n.z + (-p[0] * s + p[2] * c) * e), f);
    put(o.pos, q[0], k);
    put(o.look, q[1], 1);
    o.fov = G.lerp(o.fov, k < 1 ? 54 : q[2], f);
    camShot = o;
    tfCam = true;
  }
  function wrapTefillin() {
    if (!tf || tf.done) return;
    A.wrap();
    const i = tf.step++, st = tf.st;
    if (i === 0) st.box = 1;
    else if (i <= 7) {
      tf.wraps = i;
      const spans = $('tf-wraps').children;
      for (let j = 0; j < spans.length; j++) spans[j].classList.toggle('on', j < i);
      if (i === 7) st.pose = 'head';
    } else if (i === 8) { st.head = 1; if (tf.rc) { tf.next = 'arm'; tf.nextT = 1.6; } }
    else st.hand = 1;
    if (tf.rc) tf.rc.tefillin(st);
    if (tf.step < TF_STEPS.length) return tfLabel();
    {
      tf.done = true;
      if (tf.rc) { tf.w = 7; st.wraps = 7; st.pose = 'arm'; tf.next = 'shema'; tf.nextT = 1.2; tf.rc.tefillin(st); }
      $('tf-text').textContent = 'מכסים את העיניים ביד ימין';
      show($('tf-btn'), false);
      show($('tf-shema'), true);
      A.success();
      const me = tf;
      setTimeout(() => {
        if (tf !== me) return;
        if (!tf.rc) return endTefillin();
        tf.next = null;
        tf.off = true;
        tf.offT = 0;
        show($('tf-shema'), false);
        $('tf-text').textContent = 'סיימנו, תזכו למצוות! מורידים את התפילין: קודם של ראש, ואחר כך של יד';
      }, tf.rc ? 5000 : 2200);
    }
  }
  function endTefillin() {
    const { npc, rc, shot } = tf;
    show($('tefillin'), false);
    document.body.classList.remove('tf-live');
    if (rc) rc.tefillin(null);
    if (camShot === shot) camShot = null;
    tfCam = false;
    tf = null;
    mode = npc.after ? 'shop' : 'play';
    if (npc.after) return npc.after();
    (S.tef || (S.tef = {}))[npc.id] = S.day || 0;
    acceptTefillin(npc);
    save();
  }
  $('tf-btn').addEventListener('click', wrapTefillin);

  function acceptTefillin(n) {
    const m = S.mission;
    if (m.status !== 'active') return;
    m.targets[n.id] = 'accepted';
    addJoy(14);
    addCommunity(1);
    if (W.placeLights[n.id]) W.placeLights[n.id].visible = true;
    toast(n.def.name + ' הניח תפילין! +14 שמחה · הפינה שלו נדלקה באורות', 'gold');
    if (n.id === 'cohen' && S.flags.cohenChallot) setTimeout(() => toast('מר כהן ישלח חלות לשבת 🍞'), 900);
    save();
    checkMissionDone();
  }
  function checkMissionDone() {
    const m = S.mission;
    if (m.status !== 'active') return;
    if (TARGET_IDS.every((id) => m.targets[id] === 'accepted' || m.targets[id] === 'declined')) completeMission('done');
  }
  let pendingResults = false;
  function completeMission(reason) {
    const m = S.mission;
    if (m.status !== 'active') return;
    m.status = 'complete';
    m.endReason = reason;
    m.usedTime = 300 - Math.max(0, m.timeLeft);
    addJoy(10);
    spawnExtraWalkers();
    save();
    setTimeout(() => (pendingResults = true), reason === 'time' ? 200 : 1400);
  }
  function showResults() {
    pendingResults = false;
    S.flags.resultsSeen = true;
    mode = 'results';
    const m = S.mission, t = m.targets;
    const acc = TARGET_IDS.filter((id) => t[id] === 'accepted').length;
    const dec = TARGET_IDS.filter((id) => t[id] === 'declined').length;
    const later = TARGET_IDS.filter((id) => t[id] === 'later').length;
    const met = acc + dec + later;
    const stars = acc >= 5 ? 3 : acc >= 3 ? 2 : 1;
    $('res-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    $('res-title').textContent = m.endReason === 'time' ? 'השמש שקעה — אבל השכונה כבר מרגישה אחרת' : 'המשימה הושלמה!';
    const rows = [
      ['פגשתם', met + ' מתוך 5'],
      ['הניחו תפילין', acc],
      ['זמן', fmtTime(m.usedTime)],
      ['שמחה ושליחות', '+' + m.joyGained],
      ['קשרים חדשים', '+' + m.communityGained],
    ];
    const ch = [];
    if (acc) ch.push(acc + ' פינות בעיר נדלקו באורות צבעוניים');
    ch.push('יותר אנשים יוצאים לרחובות');
    ch.push('בית חב״ד מוכן לשדרוג — היכנסו בדלת');
    if (S.flags.cohenChallot && t.cohen === 'accepted') ch.push('מר כהן ישלח חלות לשבת');
    if (t.daniel === 'accepted') ch.push('דניאל רוצה לעזור במימון אירוע עתידי');
    if (t.yossi === 'accepted') ch.push('יוסי הסטודנט שוקל להתנדב');
    showResultsData({ stars, title: $('res-title').textContent, rows, changes: ch });
  }
  // מסך תוצאות כללי — משמש גם את המשימות הנוספות
  let resultsData = null, queuedResults = null;
  function showResultsData(d) {
    // סיום משימה: תרומה לפעילות, לפי הכוכבים
    const gift = 40 + 20 * (d.stars === undefined ? 2 : d.stars);
    d = Object.assign({}, d, { rows: (d.rows || []).concat([['💰 תרומה לפעילות', '+' + gift + ' ₪']]) });
    earn(gift, 'תרומה לפעילות');
    resultsData = d;
    mode = 'results';
    $('res-stars').textContent = d.stars === undefined ? '♥' : '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars);
    $('res-title').textContent = d.title;
    $('res-stats').innerHTML = (d.rows || []).map(([k, v]) => '<li><span>' + k + '</span><b>' + v + '</b></li>').join('');
    $('res-changes').innerHTML = (d.changes || []).map((c) => '<li>' + c + '</li>').join('');
    $('res-ch-h').textContent = d.changesTitle || 'מה השתנה בעיר';
    show($('res-note'), !!d.note);
    $('res-note').textContent = d.note || '';
    show($('results'), true);
    A.success();
    buzz([60, 80, 60]);
  }
  // resultsSoon: מסך תוצאות שכבר נקבע אבל עוד לא הגיע זמנו — כדי שסיכום הפרק לא יקפוץ לפניו
  let resultsSoon = 0;
  function queueResults(d, delay) {
    resultsSoon++;
    setTimeout(() => {
      resultsSoon--;
      queuedResults = d;
    }, delay === undefined ? 1200 : delay);
  }
  function closeResults() {
    show($('results'), false);
    mode = 'play';
    const d = resultsData;
    resultsData = null;
    if (d && d.onClose) d.onClose();
  }
  $('res-continue').addEventListener('click', closeResults);
  $('res-restart').addEventListener('click', () => openConfirm());

  // ================= בית חב״ד =================
  const LEVELS = [
    { name: 'החדר השכור', desc: 'שולחן, כיסאות, ארון ספרים וטנק מבצעים ישן. מכאן מתחילים.' },
    { name: 'בית חב״ד פעיל', desc: 'מטבח, שולחן שבת ושלט מואר. אפשר לארח מתנדבים ולנהל אירועים קטנים.' },
    { name: 'מרכז קהילתי', desc: 'אולם אירועים, בית כנסת, מחסן ציוד ומשרד לשליח נוסף.' },
    { name: 'מרכז השליחות הגדול', desc: 'מבנה מרשים בהשראת 770, אירועים המוניים וצוות גדול.' },
  ];
  function openPanel() {
    mode = 'panel';
    renderPanel();
    show($('panel'), true);
    A.click();
  }
  const canUpgrade = (n) => (n === 2 && S.mission.status === 'complete') || (n === 3 && M.canUpgrade(3)) || (n === 4 && M.canUpgrade(4));
  function renderPanel() {
    const nextLv = S.chabadLevel + 1;
    const canUp = canUpgrade(nextLv);
    const lockText = { 2: 'נפתח אחרי השלמת משימה 1', 3: 'נפתח אחרי משימה 4, ״האור הגדול״', 4: 'נפתח אחרי פרק 2 בפתח תקווה' };
    let h = '<div class="pn-stats"><div><b>' + Math.round(S.joy) + '</b><span>שמחה ושליחות · רמה ' + joyLevel(S.joy) + '</span></div><div><b>' + S.community + '</b><span>קשרים בקהילה</span></div><div><b>' + S.volunteers + '</b><span>מתנדבים</span></div></div><ol class="levels">';
    LEVELS.forEach((L, i) => {
      const n = i + 1;
      let st, cls;
      if (n < S.chabadLevel) { st = '✓ הושלם'; cls = 'done'; }
      else if (n === S.chabadLevel) { st = 'הדרגה הנוכחית'; cls = 'current'; }
      else if (n === nextLv && lockText[n]) { st = canUp ? '' : lockText[n]; cls = canUp ? 'next' : 'locked'; }
      else { st = '🔒 בהמשך'; cls = 'locked'; }
      h += '<li class="' + cls + '"><div class="lv-head"><span class="lv-n">' + n + '</span><b>' + L.name + '</b><em>' + st + '</em></div><p>' + L.desc + '</p>';
      if (n === nextLv && canUp) h += '<button id="btn-upgrade" class="btn big">שדרגו ל' + L.name + '</button>';
      h += '</li>';
    });
    $('panel-body').innerHTML = h + '</ol>';
    const b = $('btn-upgrade');
    if (b) b.addEventListener('click', upgradeChabad);
  }
  function upgradeChabad() {
    if (S.chabadLevel === 3 && M.canUpgrade(4)) {
      S.chabadLevel = 4;
      W.setChabadLevel(4);
      addJoy(15);
      A.success();
      A.cheer && A.cheer();
      toast('🏛 מרכז השליחות הגדול! חזית בהשראת 770 — הבית של כל השלוחים', 'gold');
      save();
      renderPanel();
      return;
    }
    if (S.chabadLevel === 2 && M.canUpgrade(3)) {
      S.chabadLevel = 3;
      W.setChabadLevel(3);
      addJoy(8);
      A.success();
      toast('בית חב״ד הפך למרכז קהילתי! קומה חדשה ואולם לאירועים', 'gold');
      save();
      renderPanel();
      return;
    }
    if (S.chabadLevel !== 1 || S.mission.status !== 'complete') return;
    S.chabadLevel = 2;
    W.setChabadLevel(2);
    addJoy(6);
    A.success();
    toast('בית חב״ד שודרג! יש מטבח, שולחן שבת ושלט מואר', 'gold');
    if (S.mission.targets.yossi === 'accepted') {
      S.volunteers++;
      setTimeout(() => toast('יוסי הסטודנט הצטרף כמתנדב! 🙋', 'gold'), 1200);
    }
    save();
    renderPanel();
  }
  function closePanel() {
    show($('panel'), false);
    mode = 'play';
  }
  $('panel-close').addEventListener('click', closePanel);
  // ================= סיכום פרק =================
  const CHAPTERS = {
    hod: { n: 1, main: ['m1', 'm2', 'm3', 'm4'], secret: 'secret', pages: 12 },
    pt: { n: 2, main: ['pt1', 'pt2', 'ptB', 'pesach'], secret: 'ptS', pages: 18 },
    rh: { n: 3, main: ['rh1', 'rh2', 'rh3', 'rh4'], secret: 'rhS', pages: 18 },
  };
  const mainDone = (id) => (id === 'm1' ? S.mission.status === 'complete' : qDone(id));
  const chapterDone = (c) => !!CHAPTERS[c] && mainDone(CHAPTERS[c].main[CHAPTERS[c].main.length - 1]);
  function fmtLong(s) {
    const m = Math.round(s / 60);
    return m < 60 ? m + ' דקות' : Math.floor(m / 60) + ' שע׳ ו-' + (m % 60) + ' דק׳';
  }
  function chapterSummary(c, onClose) {
    const ch = CHAPTERS[c], st = (S.stats && S.stats[c]) || { partial: true };
    const got = ((S.collect && S.collect[c]) || []).length;
    const sec = qDone(ch.secret), all = got >= ch.pages;
    const done = ch.main.filter(mainDone).length;
    // כוכב על הפרק, כוכב על המשימה הסודית, כוכב על כל דפי התניא
    const stars = 1 + (sec ? 1 : 0) + (all ? 1 : 0);
    const rows = [
      ['משימות', done + ' מתוך ' + ch.main.length],
      ['✦ המשימה הסודית', sec ? '✓ הושלמה' : 'עוד מחכה'],
      ['📜 דפי תניא', got + ' מתוך ' + ch.pages],
    ];
    if (!st.partial) {
      rows.push(['מעשים טובים', st.acts], ['שמחה שהבאתם', '+' + st.joy], ['קשרים חדשים', '+' + st.comm], ['זמן בעיר', fmtLong(st.t)]);
    }
    rows.push(['♥ רמת שמחה', joyLevel(S.joy)]);
    const tips = [];
    if (!sec) tips.push('✦ מישהו בעיר עדיין מחכה לעזרה — המשימה הסודית פתוחה');
    if (!all) tips.push('📜 נשארו ' + (ch.pages - got) + ' דפי תניא נסתרים ב' + CITY_NAMES[c]);
    if (stars === 3) tips.push('🏆 פרק מושלם! כל הכבוד, שליח');
    else tips.push('אפשר לחזור לכאן בכל זמן ולהשלים את הכוכבים');
    showResultsData({ stars, title: '🎉 פרק ' + ch.n + ' הושלם · ' + CITY_NAMES[c], rows, changes: tips, changesTitle: stars === 3 ? 'כל הכבוד' : 'מה עוד אפשר לעשות', onClose });
  }
  // פעם אחת, אחרי מסך התוצאות של המשימה האחרונה בפרק
  function updateChapterEnd() {
    if (mode !== 'play' || !chapterDone(CITY) || S.flags['sum_' + CITY] || queuedResults || resultsSoon || pendingResults || dlg || call) return;
    S.flags['sum_' + CITY] = true;
    save();
    chapterSummary(CITY);
  }

  // ================= יומן השליחות: כל ההתקדמות במקום אחד =================
  const sumBtn = (c) => (chapterDone(c) ? '<li class="jr-sum"><button class="btn" data-sum="' + c + '">📊 סיכום הפרק</button></li>' : '');
  function journalHTML() {
    const Q = S.quests || {};
    const stOf = (id) => (Q[id] && Q[id].status) || 'locked';
    const MARK = { complete: ['✓', 'ok'], active: ['▶ עכשיו', 'later'], failed: ['↺ שוב', 'later'], idle: ['מחכה', ''], calling: ['מחכה', ''], locked: ['🔒', 'no'] };
    const row = (label, s, secret) => {
      const m = MARK[s] || MARK.locked;
      const name = secret && s === 'locked' ? '✦ משימה סודית ???' : label;
      return '<li class="' + m[1] + '"><span>' + name + '</span><em>' + m[0] + '</em></li>';
    };
    const pages = (c, n) => ((S.collect && S.collect[c]) || []).length + '/' + n;
    let h = '<div class="pn-stats"><div><b>' + Math.round(S.joy) + '</b><span>שמחה ושליחות · רמה ' + joyLevel(S.joy) + '</span></div><div><b>' + S.community + '</b><span>קשרים בקהילה</span></div><div><b>' + S.volunteers + '</b><span>מתנדבים</span></div></div>';
    h += '<h3 class="jr-h">פרק 1 · הוד השרון</h3><ul class="jr-list">';
    h += row('משימה 1 · ״רק חמש דקות״', S.mission.status === 'complete' ? 'complete' : S.mission.status === 'active' ? 'active' : 'idle');
    h += row('משימה 2 · ״איפה המניין?״', stOf('m2')) + row('משימה 3 · ״בלי קבלה״', stOf('m3')) + row('משימה 4 · ״האור הגדול״', stOf('m4'));
    h += row('✦ ״השליח שלא מוותר״', stOf('secret'), true);
    h += '<li><span>📜 דפי תניא</span><em>' + pages('hod', 12) + '</em></li>';
    h += '<li><span>🏠 בית חב״ד</span><em>' + LEVELS[Math.min(LEVELS.length, S.chabadLevel) - 1].name + '</em></li>' + sumBtn('hod') + '</ul>';
    h += '<h3 class="jr-h">פרק 2 · פתח תקווה</h3>';
    if (!ptOpen()) h += '<p class="jr-lock">🔒 נפתח אחרי שמסיימים את הוד השרון</p>';
    else {
      h += '<ul class="jr-list">';
      h += row('משימה 1 · ״שוק של ברכות״', stOf('pt1') === 'locked' ? 'idle' : stOf('pt1')) + row('משימה 2 · ״ביקור חולים״', stOf('pt2')) + row('משימה 3 · ״לשמח את העיר״', stOf('ptB')) + row('משימה 4 · ״מצה שמורה לכל השכונה״', stOf('pesach'));
      h += row('✦ ״הנכד של המייסדים״', stOf('ptS'), true);
      h += '<li><span>📜 דפי תניא</span><em>' + pages('pt', 18) + '</em></li>' + sumBtn('pt') + '</ul>';
    }
    h += '<h3 class="jr-h">פרק 3 · ראש העין</h3>';
    if (!cityOpen('rh')) h += '<p class="jr-lock">🔒 נפתח אחרי שמסיימים את פתח תקווה</p>';
    else {
      h += '<ul class="jr-list">';
      h += row('משימה 1 · ״מזוזה לכל דירה״', stOf('rh1') === 'locked' ? 'idle' : stOf('rh1')) + row('משימה 2 · ״סבא סעדיה מספר״', stOf('rh2')) + row('משימה 3 · ״תהלוכת ל״ג בעומר״', stOf('rh3')) + row('משימה 4 · ״עשרת הדברות בשבועות״', stOf('rh4'));
      h += row('✦ ״השומר במגדל אפק״', stOf('rhS'), true);
      h += '<li><span>📜 דפי תניא</span><em>' + pages('rh', 18) + '</em></li>' + sumBtn('rh') + '</ul>';
    }
    return h;
  }
  function openJournal() {
    show($('pause'), false);
    $('journal-body').innerHTML = journalHTML();
    $('journal-body').querySelectorAll('[data-sum]').forEach((b) =>
      b.addEventListener('click', () => {
        show($('journal'), false);
        chapterSummary(b.dataset.sum, openJournal);
      })
    );
    show($('journal'), true);
    mode = 'journal';
    A.click();
  }
  function closeJournal() {
    show($('journal'), false);
    show($('pause'), true);
    mode = 'paused';
  }
  $('p-journal').addEventListener('click', openJournal);
  $('journal-close').addEventListener('click', closeJournal);

  // ================= השהיה, הגדרות, התחלה מחדש =================
  function refreshSettingsLabels() {
    $('p-sound').textContent = 'צליל: ' + (S.settings.sound ? 'פועל' : 'כבוי');
    $('p-shadows').textContent = 'גרפיקה: ' + (S.settings.shadows ? 'מלאה' : 'חסכונית');
    $('p-look').textContent = 'מראה: ' + (G.SMOOTH ? 'חלק (חדש)' : 'פיקסלים');
    $('p-realchar').textContent = 'דמויות: ' + (S.settings.realChar !== false ? 'מציאותיות' : 'קלאסיות');
    $('p-voice').textContent = 'קולות דמויות: ' + (S.settings.voice !== false ? 'פועלים' : 'כבויים');
    $('p-vibrate').textContent = 'רטט: ' + (S.settings.vibrate !== false ? 'פועל' : 'כבוי');
    $('p-quality').textContent = 'איכות: ' + { auto: 'אוטומטית', high: 'גבוהה', mid: 'בינונית', low: 'חסכונית' }[S.settings.quality || 'auto'];
    $('p-weather').textContent = 'מזג אוויר: ' + { auto: 'טבעי', rain: 'גשם', clear: 'תמיד בהיר' }[S.settings.weather || 'auto'];
    $('p-ui').textContent = 'מסך: ' + (phoneUI() ? 'כמו בטלפון' : 'רגיל (מקלדת ועכבר)');
    show($('p-ui'), !isTouch);
    show($('p-vibrate'), isTouch && !!navigator.vibrate);
    if (G.voice) {
      G.voice.enabled = S.settings.voice !== false && S.settings.sound;
      if (!G.voice.enabled) G.voice.stop();
    }
  }
  function pauseGame() {
    if (G.voice) G.voice.stop();
    fillTravelBtns($('p-travels'), '🧭 ניווט ל', (to) => {
      resumeGame();
      goCity(to);
    });
    mode = 'paused';
    refreshSettingsLabels();
    show($('pause'), true);
    A.setRadioVolume(0);
    if (S.radio === A.KOL) A.kol(false);
    save();
  }
  function resumeGame() {
    show($('pause'), false);
    mode = 'play';
    if (drv && S.radio === A.KOL) A.kol(true);
  }
  $('p-resume').addEventListener('click', resumeGame);
  // כדורגל: ישר למגרש מכל מקום בפתח תקווה, וחזרה לאותו מקום בסוף
  function playBall() {
    if (!FB || drv || (M.activeQuest() && M.noVehicles && M.noVehicles())) return toast('⚽ קודם יורדים מהרכב, ואז אפשר לשחק');
    FB.open();
  }
  $('p-ball').addEventListener('click', () => {
    resumeGame();
    if (FB) return playBall();
    if (!S.flags.ptUnlocked) return toast('⚽ האצטדיון בפתח תקווה — מגיעים לשם בפרק 2');
    try { sessionStorage.setItem('ball', '1'); } catch (e) {}
    travel('pt');
  });
  // גיבוי ושחזור של השמירה (קובץ) — גם כדי להעביר התקדמות בין מחשב לטלפון
  $('p-backup').addEventListener('click', () => {
    save();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = 'shluchim-save-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast('💾 קובץ הגיבוי ירד. אפשר לשחזר אותו גם במכשיר אחר', 'gold');
  });
  const restoreIn = document.createElement('input');
  restoreIn.type = 'file';
  restoreIn.accept = '.json,application/json';
  restoreIn.addEventListener('change', () => {
    const file = restoreIn.files && restoreIn.files[0];
    restoreIn.value = '';
    if (!file) return;
    file.text().then((txt) => {
      const d = JSON.parse(txt);
      if (!d || d.v !== 1 || !d.mission) throw new Error('bad save');
      resetting = true;
      localStorage.setItem(SAVE_KEY, JSON.stringify(d));
      toast('📂 השמירה שוחזרה — טוען מחדש...', 'gold');
      setTimeout(() => location.replace(location.pathname + location.hash), 900);
    }).catch(() => toast('הקובץ הזה לא נראה כמו שמירה של המשחק'));
  });
  $('p-restore').addEventListener('click', () => restoreIn.click());
  $('p-unstick').addEventListener('click', () => {
    const ps = SPOT.playerStart || { x: -12, z: -6.6, rot: 0 }, vs = SPOT.vanStart || { x: -12, z: -2, h: 0 };
    if (drv) {
      drv.x = vs.x;
      drv.z = vs.z;
      drv.h = vs.h;
      drv.v = 0;
      drv.blocked = 0;
      tp.yaw = drv.h;
    } else {
      player.x = ps.x;
      player.z = ps.z;
      player.rot = ps.rot || 0;
      tp.yaw = player.rot;
    }
    resumeGame();
    toast('חזרתם לבית חב״ד 🏠', 'gold');
  });
  $('p-sound').addEventListener('click', () => {
    S.settings.sound = !S.settings.sound;
    A.setEnabled(S.settings.sound);
    refreshSettingsLabels();
    save();
  });
  $('p-quality').addEventListener('click', () => {
    S.settings.quality = { auto: 'high', high: 'mid', mid: 'low', low: 'auto' }[S.settings.quality || 'auto'];
    refreshSettingsLabels();
    save();
  });
  $('p-weather').addEventListener('click', () => {
    S.settings.weather = { auto: 'rain', rain: 'clear', clear: 'auto' }[S.settings.weather || 'auto'];
    refreshSettingsLabels();
    save();
  });
  if (WX) WX.say = (t) => toast(t);
  // החלפת מראה: הטקסטורות נבנות בטעינה, אז טוענים מחדש
  $('p-ui').addEventListener('click', () => {
    S.settings.phoneUI = !phoneUI();
    A.click();
    applyUI();
    refreshSettingsLabels();
    save();
  });
  $('p-look').addEventListener('click', () => {
    S.settings.look = G.SMOOTH ? 'pixel' : 'smooth';
    save();
    resetting = true;
    toast('טוען מחדש במראה ' + (G.SMOOTH ? 'פיקסלים' : 'חלק') + '...', 'gold');
    setTimeout(() => location.reload(), 500);
  });
  $('p-voice').addEventListener('click', () => {
    S.settings.voice = S.settings.voice === false;
    refreshSettingsLabels();
    save();
    if (S.settings.voice && G.voice) G.voice.speak('שלום, שליח!', 'moshe');
  });
  $('p-vibrate').addEventListener('click', () => {
    S.settings.vibrate = S.settings.vibrate === false;
    refreshSettingsLabels();
    save();
    buzz(60);
  });
  $('p-realchar').addEventListener('click', () => {
    S.settings.realChar = S.settings.realChar === false;
    if (S.settings.realChar && !RC) {
      toast('טוען את הדמויות המציאותיות...', 'gold');
      loadRealChar();
    }
    applyRealChar();
    refreshSettingsLabels();
    save();
  });
  $('p-shadows').addEventListener('click', () => {
    S.settings.shadows = !S.settings.shadows;
    sunRig.castShadow = S.settings.shadows;
    refreshSettingsLabels();
    save();
  });
  $('p-restart').addEventListener('click', () => openConfirm());

  // ================= שיתוף המשחק: וואטסאפ, טלגרם, פייסבוק, X, מייל, SMS, העתקה ותפריט השיתוף של הטלפון =================
  const SHARE_URL = (document.querySelector('meta[property="og:url"]') || {}).content || location.href.split(/[?#]/)[0];
  const SHARE_BASE = 'בואו לשחק ב״השליחים: אין פה רגע דל״ 🚐 — סיפור שליחות בעיר הגדולה: טנק מבצעים, מצוות ושמחה בהוד השרון, פתח תקווה וראש העין. חינם, בדפדפן ובטלפון 👇';
  let shareText = { text: SHARE_BASE, full: SHARE_BASE + '\n' + SHARE_URL };
  // brag: שורת ״הישג״ שמופיעה לפני ההזמנה (ממסך התוצאות)
  function openShare(brag) {
    const text = (brag ? brag + '\n' : '') + SHARE_BASE;
    const full = text + '\n' + SHARE_URL;
    const E = encodeURIComponent;
    const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const links = {
      'sh-wa': 'https://wa.me/?text=' + E(full),
      'sh-tg': 'https://t.me/share/url?url=' + E(SHARE_URL) + '&text=' + E(text),
      'sh-fb': 'https://www.facebook.com/sharer/sharer.php?u=' + E(SHARE_URL),
      'sh-x': 'https://twitter.com/intent/tweet?text=' + E(text) + '&url=' + E(SHARE_URL),
      'sh-mail': 'mailto:?subject=' + E('משחק בשבילך: השליחים — אין פה רגע דל') + '&body=' + E(full),
      'sh-sms': 'sms:' + (iOS ? '&' : '?') + 'body=' + E(full),
    };
    for (const id in links) $(id).href = links[id];
    show($('sh-sms'), isTouch);
    show($('sh-native'), !!navigator.share && isTouch);
    $('sh-copy').querySelector('b').textContent = 'העתקת קישור';
    $('share-msg').textContent = full;
    shareText = { text, full };
    shareOpen = true;
    show($('share'), true);
  }
  function closeShare() {
    shareOpen = false;
    show($('share'), false);
  }
  $('share-close').addEventListener('click', closeShare);
  $('share').addEventListener('click', (e) => {
    if (e.target === $('share')) closeShare();
  });
  $('sh-copy').addEventListener('click', () => {
    const done = () => ($('sh-copy').querySelector('b').textContent = '✓ הועתק!');
    const fallback = () => {
      const t = document.createElement('textarea');
      t.value = shareText.full;
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand('copy');
        done();
      } catch (e) {}
      t.remove();
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(shareText.full).then(done, fallback);
    else fallback();
  });
  $('sh-native').addEventListener('click', () => {
    navigator.share({ title: document.title, text: shareText.text, url: SHARE_URL }).catch(() => {});
  });
  $('btn-share').addEventListener('click', () => openShare());
  $('p-share').addEventListener('click', () => openShare());
  $('res-share').addEventListener('click', () => {
    const d = resultsData || {};
    const stars = typeof d.stars === 'number' ? ' ' + '⭐'.repeat(d.stars) : '';
    openShare('🏆 ' + (d.title || 'עוד משימה הושלמה!').replace(/^🎉\s*/, '') + stars + ' · רמת שמחה ' + joyLevel(S.joy));
  });
  function openConfirm() {
    prevMode = mode;
    mode = 'confirm';
    show($('confirm'), true);
  }
  function closeConfirm() {
    show($('confirm'), false);
    mode = prevMode;
  }
  $('c-no').addEventListener('click', closeConfirm);
  $('c-yes').addEventListener('click', () => {
    resetting = true;
    try {
      localStorage.removeItem(SAVE_KEY);
      sessionStorage.setItem('shluchim-autoplay', '1');
    } catch (e) {}
    location.reload();
  });

  // ================= מסך פתיחה =================
  // העיר נבנתה — הכפתור (שהציג ״טוען״) מוכן ללחיצה
  // הכפתור נפתח כשכרטיס המסך סיים להכין את מה שנראה (ולכל היותר אחרי 25 שניות)
  let bootMax = 1, bootPct = 0;
  const bootT = performance.now(), bootReady = () => {
    if ((!renderer.ready || frameNo < 3 || renderer.pending > 0 || (post && S.settings.shadows && post.waiting)) && performance.now() - bootT < 25000) {
      // כמה מהשיידרים כבר מוכנים — האחוז רק עולה
      const left = renderer.pending || 0;
      bootMax = Math.max(bootMax, left);
      if (renderer.ready && frameNo > 1 && left) bootPct = Math.max(bootPct, Math.min(99, Math.round(100 * (1 - left / bootMax))));
      $('btn-play').textContent = bootPct ? 'טוען… ' + bootPct + '%' : 'טוען…';
      return setTimeout(bootReady, 120);
    }
    if (peek > 0) endPeek();
    if (mode === 'title' && frameNo < 4 - peek && performance.now() - bootT < 27000) return setTimeout(bootReady, 60);
    renderer.buildLimit = 7; // אלפיות שנייה לפריים (js/engine.js)
    // המפה הקטנה מצוירת כבר במסך הפתיחה, ולא בלחיצה על ״שחקו״
    if (mode === 'title') drawMinimap();
    $('btn-play').disabled = false;
    $('btn-play').textContent = saved ? 'המשך מהשמירה' : 'שחקו';
  };
  bootReady();
  if (saved) show($('btn-new'), true);
  $('btn-play').addEventListener('click', () => {
    initAudioOnce();
    startPlay();
  });
  $('btn-new').addEventListener('click', () => openConfirm());
  // ---------- חילוץ: מי שנמצא בתוך בניין, או סגור מכל הצדדים, עובר לנקודה פתוחה קרובה ----------
  function openSpot(x, z) {
    if (W.inBuilding && W.inBuilding(x, z)) return false;
    if (W.collide(x, z, 0.45).hit) return false;
    // אפשר ללכת מכאן לפחות 9 מטר?
    const st = 0.5, seen = new Set(['0,0']), Q = [[0, 0]];
    while (Q.length && seen.size < 1500) {
      const [i, j] = Q.pop();
      if (Math.hypot(i, j) * st > 9) return true;
      const near4 = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].sort((p, q) => Math.hypot(p[0], p[1]) - Math.hypot(q[0], q[1]));
      for (const [a, b] of near4) {
        const k = a + ',' + b;
        if (seen.has(k) || W.collide(x + a * st, z + b * st, 0.45).hit) continue;
        seen.add(k);
        Q.push([a, b]);
      }
    }
    return false;
  }
  function rescue(full) {
    if (drv || !W.collide || mode !== 'play') return false;
    if (full ? openSpot(player.x, player.z) : !(W.inBuilding && W.inBuilding(player.x, player.z))) return false;
    for (let r = 1; r < 45; r += r < 8 ? 1 : 2)
      for (let k = 0; k < 16; k++) {
        const x = player.x + Math.cos(k * 0.3927) * r, z = player.z + Math.sin(k * 0.3927) * r;
        if (!openSpot(x, z)) continue;
        player.x = x;
        player.z = z;
        return true;
      }
    return false;
  }
  let rescueT = 0;
  function startPlay() {
    mode = 'play';
    if (peek > 0) endPeek();
    rescue(true);
    keepAwake();
    if (S.flags.justTraveled) {
      const to = S.flags.justTraveled;
      S.flags.justTraveled = null;
      setTimeout(() => toast({ pt: '🚐 ברוכים הבאים לפתח תקווה! ר׳ מנחם מחכה ליד בית חב״ד', rh: '🚐 ברוכים הבאים לראש העין! ר׳ שלום מחכה ליד בית חב״ד', hod: '🚐 חזרתם להוד השרון — משה שמח לראות אתכם' }[to], 'gold'), 800);
    }
    show(ui.title, false);
    show(ui.hud, true);
    // קישור ישיר למגרש (‎?play=ball), או מי שהגיע מעיר אחרת בשביל המשחק
    try {
      if (FB && !drv && (/[?&]play=ball/.test(location.search) || sessionStorage.getItem('ball'))) { sessionStorage.removeItem('ball'); setTimeout(() => mode === 'play' && FB.open(), 300); }
    } catch (e) {}
    show(ui.touch, isTouch);
    document.body.classList.add('playing');
    applyUI();
    camTarget.set(player.x, 0, player.z);
    if (isTouch) {
      try {
        const el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
      } catch (e) {}
    }
    if (!S.flags.introShown) {
      S.flags.introShown = true;
      toast('ברוכים הבאים לשכונה! משה, המתנדב הוותיק, מחכה לכם ליד בית חב״ד', 'gold');
      setTimeout(() => toast(isTouch ? 'ג׳ויסטיק משמאל לתנועה · כפתור הפעולה מימין' : 'WASD לתנועה · E או Enter לדבר עם אנשים'), 1500);
    }
  }

  // ================= החלת מצב שמור =================
  sunRig.castShadow = S.settings.shadows;
  W.setChabadLevel(S.chabadLevel);
  for (const id of TARGET_IDS) if (S.mission.targets[id] === 'accepted' && W.placeLights[id]) W.placeLights[id].visible = true;
  if (S.mission.status === 'complete') spawnExtraWalkers();
  if (S.mission.status === 'complete' && !S.flags.resultsSeen && CITY === 'hod') pendingResults = true;
  player.p.group.visible = !drv || !drv.P.hide;
  if (drv) {
    player.x = drv.x;
    player.z = drv.z;
  }
  M = ((CITY === 'pt' && G.makeMissionsPT) || (CITY === 'rh' && G.makeMissionsRH) || G.makeMissions)({
    get S() { return S; },
    get mode() { return mode; },
    scene, W, A, player, van, npcs, npcById, walkers, camTarget, isTouch, ACT,
    addNPC, toast, addJoy, addCommunity, save, fmtTime, spawnExtraWalkers, showRadioLabel,
    say: (n) => talkTo(n),
    results: queueResults,
    travel: (c) => travel(c),
    goCity: (to) => goCity(to),
    events: () => EV,
    get drv() { return drv; },
    setRadio(i) {
      S.radio = i;
      A.setStation(i);
      showRadioLabel((i ? '♪ ' : '') + A.stationName(i));
    },
  });
  TR = G.makeTraffic ? G.makeTraffic({ scene, W, A, player }) : null;
  // קהל ברחוב (js/crowd.js): עשרות עוברי אורח סביב השחקן
  const CROWD = G.makeCrowd ? G.makeCrowd({ scene, W, player, vehicles, npcs, isTouch, TR: () => TR }) : null;
  // חיי רחוב (js/streetlife.js): רוכבים, כלבים ועגלות, בתי קפה, תחנות, ילדים, כביסה ועלים ברוח
  // מי שקרוב מתוך הקהל — בדמות מציאותית
  const PPL = CROWD && G.makePeople && G.loadNPCChar ? G.makePeople({ scene, CROWD, isTouch, ver: ASSET_V, ready: () => !!RC && (!rcWant || rcWantD > 22), busy: (v) => (v === undefined ? rcBusy : (rcBusy = v)) }) : null;
  const LIFE = CROWD && G.makeStreetLife ? G.makeStreetLife({ scene, W, player, vehicles, npcs, isTouch, CROWD, TR: () => TR }) : null, lifeO = {};
  // משימת פסח (רק בפתח תקווה, אחרי הסיבוב עם ברסלב) — מתחברת למנהל המשימות של העיר
  const PS = G.makePesach ? G.makePesach({ scene, W, A, player, van, vehicles, npcById, isTouch, get S() { return S; }, toast, addJoy, addCommunity, save, results: queueResults, say: (n) => talkTo(n), shot: (s) => { camShot = s; } }) : null;
  if (PS) M = G.combineMissions(M, PS);
  EV = G.makeEvents ? G.makeEvents({ get navigating() { return !!gps.dest; }, scene, W, A, player, van, addNPC, toast, addJoy, addCommunity, save, isTouch, addVehicle, removeVehicle, enterVehicle, exitVehicle, get drv() { return drv; }, get S() { return S; }, radioLabel: (t) => showRadioLabel(t), isTouch, say: (n) => talkTo(n), trafficObstacles: () => { const o = []; if (TR) TR.obstacles(o); return o; } }) : null;
  // מאפיית המצות (משחק מיומנות ליד המטבח של בית חב״ד)
  BUS = TR && G.makeBusRide ? G.makeBusRide({
    scene, W, A, TR, CROWD, player, isTouch, toast, addJoy, save, S, pay,
    target: gpsTarget,
    talk: talkTo,
    getDrv: () => drv,
    setDrv(v, look) {
      drv = v;
      S.inVan = false;
      S.ride = null;
      player.p.group.visible = !v;
      tp.vanOff = look || 0;
      tp.yaw = v ? v.h : player.rot;
      tp.pitch = v ? 0.06 : 0.35;
    },
    stand: (x, z) => !collideCircle(x, z, 0.45, npcCircles(vanCircles([]))).hit && !(W.inBuilding && W.inBuilding(x, z)),
    noVehicles: () => M && M.noVehicles && M.noVehicles(),
    mark(x, z) { gps.dest = 'point'; gps.point = { x, z }; gps.t = 0; refreshGpsBtns(); },
    timed() {
      const a = M.activeQuest(), q = a && S.quests && S.quests[a];
      return S.mission.status === 'active' || !!(q && q.timeLeft !== undefined);
    },
    clock: passTime,
    view: () => ({ x: Math.sin(tp.yaw), z: Math.cos(tp.yaw) }),
    first: () => isFirst() && isThird(),
  }) : null;
  const MZ = G.makeMatzah ? G.makeMatzah({ scene, W, A, isTouch, ver: ASSET_V, get S() { return S; }, toast, addJoy, addCommunity, save, onClose: () => { mode = 'play'; }, isOpen: () => !!PS && PS.bakeryOpen(), onResult: (n, quit) => PS && PS.onBake(n, quit) }) : null;
  SHOP = G.makeShopIn ? G.makeShopIn({
    W, A, isTouch, ver: ASSET_V, get S() { return S; }, toast, addJoy, addCommunity, save, city: CITY, relook, pay, earn, scene, tuneUp,
    mark(x, z) { gps.dest = 'point'; gps.point = { x, z }; gps.t = 0; refreshGpsBtns(); },
    unmark(x, z) { if (gps.back && gps.back.dest === 'point' && gps.back.point.x === x && gps.back.point.z === z) gps.back = null; if (gps.dest === 'point' && gps.point && gps.point.x === x && gps.point.z === z) { gps.dest = null; refreshGpsBtns(); } },
    get gps() { return gps.dest; },
    get drv() { return drv; },
    onOpen: () => { mode = 'shop'; player.moving = false; },
    onClose: () => { mode = 'play'; },
    tefillin: startTefillin,
    panel: () => openPanel(),
    canUp: () => canUpgrade(S.chabadLevel + 1),
    closed: () => !!(M && M.noVehicles && M.noVehicles()),
  }) : null;
  FB = G.makeFootball ? G.makeFootball({
    scene, W, A, CROWD, player, isTouch, joy, addJoy, earn, save, get S() { return S; },
    shot: (s) => { camShot = s; },
    onOpen: () => { mode = 'ball'; player.moving = false; if (S.settings.cam === 'iso') { S.settings.cam = 'third'; } },
    onClose: () => { mode = 'play'; tpInit = false; W.stream(player.x, player.z, true); save(); },
  }) : null;
  // דפי תניא נסתרים בעיר
  const CL = G.makeCollectibles ? G.makeCollectibles({ scene, W, A, player, get S() { return S; }, toast, addJoy, addCommunity, save }) : null;
  resize();

  // ================= מיני־מפה =================
  // מפה עגולה שמסתובבת עם המצלמה (כמו במשחקי עולם פתוח); המפה הסטטית בקואורדינטות עולם
  const mm = $('minimap'), mmx = mm.getContext('2d'), MM = mm.width;
  // עיר גדולה: המפה נבנית לאזור של 1.4 ק״מ סביב השחקן (חדה), ומתחדשת כשמתרחקים
  const MEXT = W.mapExtent || 85, BIGMAP = !!W.drawMap && MEXT > 900, RG = 700;
  const MPX = W.drawMap ? (BIGMAP ? 1.2 : Math.min(1.2, 4096 / (2 * MEXT))) : 3;
  let mmCx = 0, mmCz = 0;
  let MVIEW = 52;
  let mmStatic = null, mmJob = null, mmScale = 1;
  function buildMinimapStatic() {
    if (W.drawMap) {
      const c = document.createElement('canvas');
      c.width = c.height = Math.round(2 * (BIGMAP ? RG : MEXT) * MPX);
      const g2 = c.getContext('2d'), cx = drv ? drv.x : player.x, cz = drv ? drv.z : player.z;
      if (BIGMAP) g2.translate(-(cx - RG + MEXT) * MPX, -(cz - RG + MEXT) * MPX);
      W.mapDirty = false;
      mmJob = { c, cx, cz, it: W.mapSteps(g2, MPX, MEXT, BIGMAP ? { x1: cx - RG - 20, z1: cz - RG - 20, x2: cx + RG + 20, z2: cz + RG + 20 } : null) };
      return;
    }
    const c = document.createElement('canvas');
    c.width = c.height = 170 * MPX;
    const g = c.getContext('2d');
    const R = (x1, z1, x2, z2, col) => {
      g.fillStyle = col;
      g.fillRect((x1 + 85) * MPX, (z1 + 85) * MPX, (x2 - x1) * MPX, (z2 - z1) * MPX);
    };
    R(-85, -85, 85, 85, '#5f7d47');
    R(-79, -79, 79, 79, '#b9b3a6');
    for (const b of W.mapBlocks) R(b.cx - 12, b.cz - 12, b.cx + 12, b.cz + 12, b.color);
    for (const r of W.ROADS) {
      R(-78, r - 4, 78, r + 4, '#41454c');
      R(r - 4, -78, r + 4, 78, '#41454c');
    }
    g.strokeStyle = 'rgba(240,210,100,0.55)';
    g.setLineDash([6, 6]);
    g.lineWidth = 1;
    for (const r of W.ROADS) {
      g.beginPath();
      g.moveTo(7 * MPX, (r + 85) * MPX);
      g.lineTo(163 * MPX, (r + 85) * MPX);
      g.moveTo((r + 85) * MPX, 7 * MPX);
      g.lineTo((r + 85) * MPX, 163 * MPX);
      g.stroke();
    }
    g.setLineDash([]);
    for (const r of W.mapRects) {
      R(r.x1, r.z1, r.x2, r.z2, r.color);
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.strokeRect((r.x1 + 85) * MPX, (r.z1 + 85) * MPX, (r.x2 - r.x1) * MPX, (r.z2 - r.z1) * MPX);
    }
    for (const c2 of W.mapCircles) {
      g.fillStyle = c2.color;
      g.beginPath();
      g.arc((c2.x + 85) * MPX, (c2.z + 85) * MPX, c2.r * MPX, 0, Math.PI * 2);
      g.fill();
    }
    mmStatic = c;
    W.mapDirty = false;
  }
  // נקודה על המפה: מיקום בעולם, גודל קבוע בפיקסלים
  function dot(x, z, r, fill, stroke) {
    mmx.beginPath();
    mmx.arc(x, z, r / mmScale, 0, Math.PI * 2);
    mmx.fillStyle = fill;
    mmx.fill();
    if (stroke) {
      mmx.lineWidth = 1.5 / mmScale;
      mmx.strokeStyle = stroke;
      mmx.stroke();
    }
  }
  function drawMinimap() {
    const mx = drv ? drv.x : player.x, mz = drv ? drv.z : player.z, off = BIGMAP && mmStatic ? Math.hypot(mx - mmCx, mz - mmCz) : 0, now = !mmStatic || off > 520;
    if (now && mmJob && Math.hypot(mx - mmJob.cx, mz - mmJob.cz) > 200) mmJob = null;
    if (!mmJob && (!mmStatic || W.mapDirty || off > 330)) buildMinimapStatic();
    if (mmJob) {
      // המפה החדשה מצוירת בצד, כשתי אלפיות שנייה בכל פעם; מיד — רק כשאין מה להציג
      const t = performance.now();
      let end = false;
      while (!end && (now || performance.now() - t < 2)) end = mmJob.it.next().done;
      if (end) {
        mmStatic = mmJob.c;
        mmCx = mmJob.cx;
        mmCz = mmJob.cz;
        mmJob = null;
      }
    }
    const C = MM / 2, R = C - 2;
    if (W.city) MVIEW = G.lerp(MVIEW, drv ? (drv.type === 'bike' ? 110 : 170) : 95, 0.08);
    mmScale = R / MVIEW;
    const ux = isThird() ? Math.sin(tp.yaw) : -SQ, uz = isThird() ? Math.cos(tp.yaw) : -SQ;
    const th = -Math.PI / 2 - Math.atan2(uz, ux);
    const px = drv ? drv.x : player.x, pz = drv ? drv.z : player.z;
    mmx.clearRect(0, 0, MM, MM);
    mmx.save();
    mmx.beginPath();
    mmx.arc(C, C, R, 0, Math.PI * 2);
    mmx.clip();
    mmx.fillStyle = '#5f7d47';
    mmx.fillRect(0, 0, MM, MM);
    mmx.translate(C, C);
    mmx.rotate(th);
    mmx.scale(mmScale, mmScale);
    mmx.translate(-px, -pz);
    mmx.imageSmoothingEnabled = false;
    if (BIGMAP) mmx.drawImage(mmStatic, mmCx - RG, mmCz - RG, 2 * RG, 2 * RG);
    else mmx.drawImage(mmStatic, -MEXT, -MEXT, 2 * MEXT, 2 * MEXT);
    // מסלול ה-GPS: קו צבעוני לאורך הרחובות, עם שוליים כהים כמו ב-GTA
    if (gps.route && gps.route.length > 1) {
      mmx.lineJoin = mmx.lineCap = 'round';
      for (const [w, col] of [[9, 'rgba(10,14,30,0.55)'], [5.5, gps.color]]) {
        mmx.strokeStyle = col;
        mmx.lineWidth = w / mmScale;
        mmx.beginPath();
        mmx.moveTo(gps.route[0][0], gps.route[0][1]);
        for (let i = 1; i < gps.route.length; i++) mmx.lineTo(gps.route[i][0], gps.route[i][1]);
        mmx.stroke();
      }
    }
    M.mapDots(dot);
    if (EV) EV.mapDots(dot);
    for (const n of npcs) {
      const k = n.iconKind;
      if (!k || n.hidden) continue;
      const col = { alert: '#ff8c42', music: '#b07cff', wait: '#9aa3b5', ok: '#3ecf72', mission: '#3b6fd8', hint: '#dfe7f5', star: '#ffd23f' }[k];
      dot(n.x, n.z, k === 'ok' ? 3.5 : 5, col, '#13213f');
    }
    mmx.restore();
    // תחנות אוטובוס קרובות
    if (BUS) for (const s of BUS.stops) {
      const dx = (s.x - px) * mmScale, dz = (s.z - pz) * mmScale;
      if (dx * dx + dz * dz > (R - 9) * (R - 9)) continue;
      const x = C + dx * Math.cos(th) - dz * Math.sin(th), y = C + dx * Math.sin(th) + dz * Math.cos(th);
      mmx.fillStyle = s === BUS.dest ? '#ffd23f' : '#12a05c';
      mmx.strokeStyle = '#ffffff';
      mmx.lineWidth = 1.5;
      mmx.beginPath();
      mmx.rect(x - 4.5, y - 4.5, 9, 9);
      mmx.fill();
      mmx.stroke();
    }
    // סמלים שנשארים על שפת המפה גם כשהם רחוקים: בית חב״ד, הטנק והיעד
    const rim = (x, z, draw) => {
      const dx = (x - px) * mmScale, dz = (z - pz) * mmScale;
      let sx = dx * Math.cos(th) - dz * Math.sin(th), sy = dx * Math.sin(th) + dz * Math.cos(th);
      const d = Math.hypot(sx, sy), lim = R - 13;
      if (d > lim) {
        sx *= lim / d;
        sy *= lim / d;
      }
      draw(C + sx, C + sy, d > lim);
    };
    const badge = (x, y, bg, fg, ch, ring, r) => {
      mmx.beginPath();
      mmx.arc(x, y, r || 10, 0, Math.PI * 2);
      mmx.fillStyle = bg;
      mmx.fill();
      mmx.lineWidth = 2;
      mmx.strokeStyle = ring;
      mmx.stroke();
      mmx.fillStyle = fg;
      mmx.font = 'bold ' + Math.round((r || 10) * 1.2) + 'px Arial, "Segoe UI Emoji", sans-serif';
      mmx.textAlign = 'center';
      mmx.textBaseline = 'middle';
      mmx.fillText(ch, x, y + 1);
    };
    const home = W.places.chabadDoor || { x: -12, z: -7 };
    rim(home.x, home.z, (x, y) => badge(x, y, '#1b3a8a', '#ffd23f', 'ח', '#ffd23f'));
    if (drv !== van) rim(van.x, van.z, (x, y, edge) => badge(x, y, '#ffffff', '#1b3a8a', '🚐', edge ? '#ffd23f' : '#13213f'));
    const help = helpAt(), dest = gpsTarget();
    if (help) rim(help.x, help.z, (x, y) => badge(x, y, '#c084ff', '#13213f', '🙋', '#ffffff', 14));
    if (dest && !(help && help.x === dest.x && help.z === dest.z)) rim(dest.x, dest.z, (x, y, edge) => {
      if (!edge) return;
      badge(x, y, gps.color, '#13213f', '◆', '#ffffff');
    });
    // החץ של השחקן — במרכז, מכוון לפי הכיוון שלו
    const hx = drv ? Math.sin(drv.h) : Math.sin(player.rot), hz = drv ? Math.cos(drv.h) : Math.cos(player.rot);
    const ang = Math.atan2(hz, hx) + th;
    mmx.save();
    mmx.translate(C, C);
    mmx.rotate(ang);
    mmx.beginPath();
    mmx.moveTo(10, 0);
    mmx.lineTo(-7, -7);
    mmx.lineTo(-3, 0);
    mmx.lineTo(-7, 7);
    mmx.closePath();
    mmx.fillStyle = '#ffffff';
    mmx.strokeStyle = '#13213f';
    mmx.lineWidth = 2;
    mmx.fill();
    mmx.stroke();
    mmx.restore();
    // סימן צפון על המסגרת
    const na = th - Math.PI / 2, nx = C + Math.cos(na) * (R - 12), ny = C + Math.sin(na) * (R - 12);
    mmx.beginPath();
    mmx.arc(nx, ny, 9, 0, Math.PI * 2);
    mmx.fillStyle = '#13213f';
    mmx.fill();
    mmx.fillStyle = '#fff';
    mmx.font = 'bold 11px Arial';
    mmx.textAlign = 'center';
    mmx.textBaseline = 'middle';
    mmx.fillText('N', nx, ny + 1);
  }

  // ================= HUD =================
  function iconFor(n) {
    if (n.evIcon !== undefined) return n.evIcon;
    const m = S.mission;
    if (n.id === 'moshe') {
      if (CITY !== 'hod') return M.mosheIcon();
      if (m.status === 'idle') return 'mission';
      if (m.status === 'active') return 'hint';
      return S.chabadLevel < 2 ? 'star' : M.mosheIcon();
    }
    if (m.status !== 'active' || CITY !== 'hod' || !(n.id in m.targets)) return M.iconFor(n);
    const o = m.targets[n.id];
    if (o === 'accepted') return 'ok';
    if (o === 'declined') return null;
    if (o === 'later') return m.elapsed >= m.laterAt ? 'alert' : 'wait';
    if (n.id === 'roi' && !S.flags.roiAttention) return 'music';
    return 'alert';
  }
  function trackerHTML() {
    if (CITY !== 'hod') return M.trackerHTML();
    const m = S.mission;
    let h = '<div class="tr-title">משימה 1 · ״רק חמש דקות״</div>';
    if (m.status === 'idle') return h + '<div class="tr-obj">דברו עם <b>משה</b> ליד בית חב״ד <span class="ic blue">!</span></div>';
    if (m.status === 'active') {
      const tl = Math.max(0, m.timeLeft);
      h += '<div class="tr-timer' + (tl < 60 ? ' low' : '') + '">⏱ ' + fmtTime(tl) + '</div><div class="tr-obj">הציעו לחמישה אנשים להניח תפילין</div><ul class="tr-list">';
      for (const id of TARGET_IDS) {
        const n = npcById[id], o = m.targets[id];
        let st = 'ממתין', cls = '';
        if (o === 'accepted') { st = '✓ הניח'; cls = 'ok'; }
        else if (o === 'declined') { st = 'לא הפעם'; cls = 'no'; }
        else if (o === 'later') { st = m.elapsed >= m.laterAt ? 'אפשר לחזור!' : 'ביקש לחזור · ' + Math.ceil(m.laterAt - m.elapsed); cls = 'later'; }
        else if (id === 'roi' && !S.flags.roiAttention) st = 'עם אוזניות 🎧';
        h += '<li class="' + cls + '"><span>' + n.def.name + ' <small>' + n.def.role + '</small></span><em>' + st + '</em></li>';
      }
      return h + '</ul>';
    }
    if (S.chabadLevel < 2) return '<div class="tr-title done">✓ משימה 1 הושלמה</div><div class="tr-obj">היכנסו לבית חב״ד ושדרגו אותו <span class="ic">★</span></div>';
    return M.trackerHTML();
  }
  // ---------- שלט רחוב (מופיע כשעוברים לרחוב או מקום חדש) ----------
  const ROAD_X = [['רחוב הים', 'HaYam St'], ['רחוב הרצל', 'Herzl St'], ['שדרות רוטשילד', 'Rothschild Blvd'], ['רחוב אלנבי', 'Allenby St'], ['דרך השלום', 'Derech HaShalom']];
  const ROAD_Z = [['רחוב ביאליק', 'Bialik St'], ['רחוב בן יהודה', 'Ben Yehuda St'], ['רחוב שינקין', 'Sheinkin St'], ['רחוב דיזנגוף', 'Dizengoff St'], ['רחוב הרב קוק', 'HaRav Kook St']];
  const PLACES = [
    [-18, -18, 'בית חב״ד', 'Chabad House'], [18, 18, 'כיכר העיר', 'City Square'], [54, 54, 'פארק העיר', 'City Park'],
    [54, -54, 'תחנת הדלק', 'Gas Station'], [-54, 18, 'מעונות הסטודנטים', 'Student Dorms'], [18, -18, 'מכולת כהן', 'Cohen Grocery'],
  ];
  let streetT = 0, streetKey = '', streetShow = 0;
  function locationName() {
    const x = drv ? drv.x : player.x, z = drv ? drv.z : player.z;
    if (W.locationName) return W.locationName(x, z);
    for (const p of PLACES) if (Math.abs(x - p[0]) < 12.5 && Math.abs(z - p[1]) < 12.5) return [p[2], p[3]];
    let best = 1e9, nm = null;
    W.ROADS.forEach((r, i) => {
      if (Math.abs(x - r) < best) { best = Math.abs(x - r); nm = ROAD_X[i]; }
      if (Math.abs(z - r) < best) { best = Math.abs(z - r); nm = ROAD_Z[i]; }
    });
    return nm;
  }
  function updateStreetSign() {
    streetT -= 1 / 60;
    streetShow -= 1 / 60;
    if (streetT <= 0) {
      streetT = 0.4;
      const nm = locationName();
      if (nm && nm[0] !== streetKey) {
        streetKey = nm[0];
        $('st-he').textContent = nm[0];
        $('st-en').textContent = nm[1];
        streetShow = 5;
      }
    }
    $('street-sign').classList.toggle('on', streetShow > 0);
  }
  $('fs-btn').addEventListener('click', () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch (e) {}
  });
  $('cam-btn').addEventListener('click', () => toggleCam());

  function periodName(h) {
    if (h >= 5 && h < 12) return 'בוקר';
    if (h >= 12 && h < 16) return 'צהריים';
    if (h >= 16 && h < 18.5) return 'אחר הצהריים';
    if (h >= 18.5 && h < 21) return 'ערב';
    return 'לילה';
  }
  function updateHUD() {
    ui.joyFill.style.width = (S.joy % 100) + '%';
    setText(ui.joyVal, String(Math.round(S.joy)));
    setText(ui.joyLv, String(joyLevel(S.joy)));
    setHTML(ui.stats, '<span class="st-money">💰 <b>' + Math.round(S.money || 0) + ' ₪</b></span><span>🤝 <b>' + S.community + '</b></span><span>🙋 <b>' + S.volunteers + '</b></span><span>🏠 <b>' + S.chabadLevel + '</b></span>' + (CL ? '<span title="דפי תניא נסתרים">📜 <b>' + CL.found + '/' + CL.total + '</b></span>' : ''));
    setHTML(ui.tracker, trackerHTML() + (SHOP ? SHOP.jobHTML() : ''));
    const hh = Math.floor(S.time), mi = Math.floor((S.time - hh) * 60);
    setHTML(ui.clock, String(hh).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + '<small>' + periodName(S.time) + '</small>');
    setText($('badge-ic'), drv ? drv.P.icon : '🚶');
    document.body.classList.toggle('in-van', !!drv && !drv.bus);
    document.body.classList.toggle('in-bus', !!(drv && drv.bus));
    // ברכב סגור הכפתור אומר מה יקרה בלחיצה הבאה
    const inCar = !!(drv && drv.P.hide && !drv.bus);
    setText($('cam-btn'), !inCar ? 'מצלמה' : S.settings.cam === 'first' ? '🎥 מבט על' : S.settings.cam === 'iso' ? '🎥 מאחורי הרכב' : '🚗 נהיגה מבפנים');
    $('cam-btn').classList.toggle('hot', inCar && S.settings.cam === 'third');
    document.body.classList.toggle('dialog-open', mode !== 'play');
    const third = isThird();
    setText(
      ui.keys,
      drv
        ? drv.bus ? 'עכבר מבט מהחלון' : 'W גז  ·  S / רווח בלם ורוורס  ·  A/D היגוי  ·  V מתוך הרכב  ·  H צופר  ·  R רדיו  ·  N שיר הבא  ·  E יציאה'
        : 'WASD תנועה  ·  ' + (third ? 'עכבר מבט  ·  ' : '') + 'Shift ריצה  ·  רווח קפיצה  ·  E פעולה  ·  B/T ניווט  ·  V מצלמה  ·  Esc השהיה'
    );
    updateStreetSign();
    if (cur && mode === 'play') {
      setText(ui.prompt, (phoneUI() ? '✋ ' : 'E / Enter · ') + cur.label);
      show(ui.prompt, true);
    } else show(ui.prompt, false);
    ui.actBtn.classList.toggle('ready', !!cur);
  }

  // ================= עדכוני עולם =================
  // ישיבה על ספסל: רגליים קדימה, ידיים על השולחן
  function sitPose(p) {
    p.legL.rotation.x = p.legR.rotation.x = -1.4;
    p.armL.rotation.x = p.armR.rotation.x = -0.85;
    p.torso.rotation.y = 0;
    p.group.position.y = -0.44;
  }
  const nst = { talk: false, look: null };
  function updateNPCs(dt, t) {
    const m = S.mission, who = speakerNow();
    rcFrame++;
    camera.getWorldDirection(camFwd);
    for (const n of npcs) {
      n.p.group.visible = !n.hidden;
      if (n.hidden) continue;
      let moving = false;
      // עידו עוצר לרוץ במקום כשמתקרבים אליו ברגל (9 מ׳) — כדי שלא ייראה כאילו הוא בורח מהשחקן
      const nearPlayer = !drv && dist(player, n) < (n.id === 'ido' ? 9 : 5);
      const ctl = n.ctrl ? n.ctrl(dt, n, nearPlayer) : undefined;
      if (ctl !== undefined) moving = ctl;
      else if (n.id === 'ido') {
        if (!nearPlayer && mode === 'play') {
          n.s += 4.0 * dt;
          const [x, z] = jogPoint(n.s);
          if (x !== n.x || z !== n.z) n.rotT = Math.atan2(x - n.x, z - n.z);
          n.x = x;
          n.z = z;
          moving = true;
        } else if (nearPlayer) n.rotT = Math.atan2(player.x - n.x, player.z - n.z);
      } else if (nearPlayer) n.rotT = Math.atan2(player.x - n.x, player.z - n.z);
      else if (n.id === 'roi' && S.flags.roiAttention && dist(van, n) < 25) n.rotT = Math.atan2(van.x - n.x, van.z - n.z);
      else n.rotT = n.def.rot || 0;
      n.rot = G.lerpAngle(n.rot, n.rotT, 1 - Math.exp(-6 * dt));
      if (moving) n.phase += dt * (n.walkSpeed || 9);
      const bob = G.animatePerson(n.p, n.phase, moving ? 1 : 0);
      if (n.id === 'roi' && !S.flags.roiAttention) n.p.head.rotation.z = Math.sin(t * 7) * 0.14;
      if (n.id === 'daniel' && !n.ctrl && m.targets.daniel !== 'accepted' && !(m.targets.daniel === 'later' && m.elapsed >= m.laterAt)) {
        n.p.armR.rotation.x = -2.6;
        n.p.armR.rotation.z = 0.35;
      }
      n.p.group.position.set(n.x, bob, n.z);
      n.p.group.rotation.y = n.rot;
      if (n.sit) sitPose(n.p);
      const nearCam = Math.hypot(n.x - (drv ? drv.x : player.x), n.z - (drv ? drv.z : player.z)), mine = !!(dlg && dlg.npc === n);
      n.p.talking = mine && who === 'npc';
      if (n.p.real === 'near') n.p.group.position.y = 0;
      // בשיחה או כשמתקרבים: המבט על השליח
      nst.moving = moving;
      nst.sit = !!n.sit;
      nst.talk = n.p.talking;
      nst.listen = mine && who === 'player';
      nst.look = mine || (nearCam < 7 && !drv) ? player.p.look3 : null;
      nst.bop = n.id === 'roi' && !S.flags.roiAttention;
      nst.phoneUp = n.id === 'daniel' && !n.ctrl && !mine && m.targets.daniel !== 'accepted' && !(m.targets.daniel === 'later' && m.elapsed >= m.laterAt);
      stepRC(n, nearCam, 40, nst);
      const k = iconFor(n);
      if (k !== n.iconKind) {
        n.iconKind = k;
        n.icon.visible = !!k;
        if (k) n.icon.material = G.iconMat(k);
      }
      if (k) n.icon.position.y = 3 + Math.sin(t * 3 + n.x) * 0.12;
    }
  }
  // בעיר גדולה: הולך רגל שנשאר רחוק עובר למדרכה קרובה לשחקן (מחוץ לטווח הראייה)
  let walkerMoveT = 0;
  const pathsNear = (x, z) => W.pathsNear(x, z);
  const relocV = new T.Vector3();
  function relocateWalkers(dt) {
    if (!W.paths || !W.paths.length || (walkerMoveT -= dt) > 0) return;
    walkerMoveT = 2;
    for (const w of walkers) {
      if (!w.path || Math.hypot(player.x - w.x, player.z - w.z) < 320) continue;
      const cand = pathsNear(player.x, player.z);
      for (let k = 0; k < 30 && cand.length; k++) {
        const cp = cand[(Math.random() * cand.length) | 0];
        const m = cp.pts[(cp.pts.length / 2) | 0], d = Math.hypot(m[0] - player.x, m[1] - player.z);
        if (d < 70 || d > 260) continue;
        const path = mkPath(cp.pts, false), s = Math.random() * path.len * 2;
        const [x, z] = pathPoint(path, s);
        if (Math.hypot(x - player.x, z - player.z) < 70) continue;
        // לא ״מקפיצים״ הולך רגל מול המצלמה — רק במקום שלא רואים כרגע
        relocV.set(x, 1, z).project(camera);
        if (relocV.z < 1 && Math.abs(relocV.x) < 1.15 && Math.abs(relocV.y) < 1.15) continue;
        w.path = path;
        w.s = s;
        w.x = x;
        w.z = z;
        break;
      }
    }
  }
  function updateCrowd(dt) {
    if (!CROWD) return;
    const h = drv ? drv.h : player.rot, g = drv && drv.v < 0 ? -1 : 1;
    CROWD.update(dt, { cam: camera, x: drv ? drv.x : player.x, z: drv ? drv.z : player.z, driving: !!drv, speed: drv ? Math.abs(drv.v) : 0, fx: Math.sin(h) * g, fz: Math.cos(h) * g, hour: mode === 'title' ? 18.9 : S.time, rain: rainAmt() });
  }
  const wst = { talk: false, look: null, sit: false };
  function updateWalkers(dt) {
    if (W.big) relocateWalkers(dt);
    for (const w of walkers) {
      if (dt > 0) {
        const near = !drv && Math.hypot(player.x - w.x, player.z - w.z) < 1.2;
        let moving = false;
        if (w.wait > 0) w.wait -= dt;
        else if (!near) {
          if (w.path) w.s += w.speed * dt;
          else w.t += (w.dir * w.speed * dt) / (2 * RS);
          moving = true;
        }
        const [bx, bz] = w.path ? pathPoint(w.path, w.s) : ringPoint(w.cx, w.cz, w.t);
        const decay = Math.exp(-1.2 * dt);
        w.ox *= decay;
        w.oz *= decay;
        const nx = bx + w.ox, nz = bz + w.oz;
        if (moving && (Math.abs(nx - w.x) + Math.abs(nz - w.z) > 1e-4)) w.rot = G.lerpAngle(w.rot, Math.atan2(nx - w.x, nz - w.z), 1 - Math.exp(-8 * dt));
        else if (w.wait > 0 && !drv) w.rot = G.lerpAngle(w.rot, Math.atan2(player.x - w.x, player.z - w.z), 1 - Math.exp(-8 * dt));
        w.x = nx;
        w.z = nz;
        if (moving) w.phase += dt * w.speed * 4.5;
        const bob = G.animatePerson(w.p, w.phase, moving ? 1 : 0);
        w.p.group.position.set(w.x, bob, w.z);
        w.p.group.rotation.y = w.rot;
        if (w.rcKey) {
          const nearCam = Math.hypot(w.x - (drv ? drv.x : player.x), w.z - (drv ? drv.z : player.z));
          if (w.p.real === 'near') w.p.group.position.y = 0;
          wst.moving = moving;
          wst.look = !drv && (w.wait > 0 || nearCam < 4) ? player.p.look3 : null;
          wst.talk = w.wait > 0 && w.iconT > 0.4;
          stepRC(w, nearCam, 0, wst);
        }
        if (w.iconT > 0) {
          w.iconT -= dt;
          if (w.iconT <= 0) w.icon.visible = false;
        }
      }
    }
  }
  // ================= GPS =================
  // יעד ידני (בית חב״ד / הטנק) גובר על יעד המשימה; המסלול מחושב מחדש כל ~0.7 שנ׳
  // back: היעד שממנו עברנו לעזור למישהו, וחוזרים אליו בסוף
  const gps = { dest: null, back: null, route: null, color: '#b07cff', t: 0, hintT: 40 };
  function gpsTarget() {
    if (gps.dest === 'home') return W.places.chabadDoor;
    if (gps.dest === 'point') return gps.point;
    if (gps.dest === 'tank') return van;
    if (gps.dest === 'exit') return gps.exit;
    if (gps.dest === 'help') return EV && EV.navTarget();
    return nearestPending();
  }
  function refreshGpsBtns() {
    $('gps-home').classList.toggle('on', gps.dest === 'home');
    $('gps-tank').classList.toggle('on', gps.dest === 'tank');
    $('gps-help').classList.toggle('on', gps.dest === 'help');
  }
  function setGps(kind) {
    if (gps.dest === kind) {
      gps.dest = null;
      toast('📍 הניווט בוטל');
    } else {
      gps.dest = kind;
      toast(kind === 'home' ? '📍 המסלול לבית חב״ד מסומן במפה' : '📍 המסלול לטנק המבצעים מסומן במפה', 'gold');
    }
    A.click();
    gps.t = 0;
    refreshGpsBtns();
  }
  // מי שצריך עזרה: לחיצה מעבירה אליו את הקו, לחיצה נוספת (או סוף העזרה) מחזירה ליעד הקודם
  const helpAt = () => (EV && EV.help && EV.navTarget()) || null;
  function setHelp() {
    if (gps.dest === 'help') endHelp('📍 הניווט בוטל');
    else {
      if (!helpAt()) return;
      gps.back = gps.dest ? { dest: gps.dest, point: gps.point, exit: gps.exit } : null;
      gps.dest = 'help';
      toast('🙋 המסלול למי שצריך עזרה מסומן במפה' + (gps.back ? '. אחר כך נחזור ליעד שלכם' : ''), 'gold');
    }
    A.click();
    gps.t = 0;
    refreshGpsBtns();
  }
  function endHelp(msg) {
    const b = gps.back;
    gps.back = null;
    gps.dest = null;
    if (b) Object.assign(gps, b);
    if (b) toast('📍 חוזרים למסלול: ' + navName(), 'gold');
    else if (msg) toast(msg);
    gps.t = 0;
    refreshGpsBtns();
  }
  let helpT = 0;
  function helpTick(dt) {
    if (gps.dest === 'help') { if (!EV || !EV.help) endHelp(); }
    else gps.back = null; // נבחר יעד אחר באמצע
    if ((helpT -= dt) > 0) return;
    helpT = 0.4;
    const t = helpAt(), p = drv || player;
    show($('gps-help'), !!(EV && EV.help));
    if (t && G.NAV) $('gps-help').lastElementChild.textContent = G.NAV.dist(Math.hypot(t.x - p.x, t.z - p.z));
  }
  function updateGps(dt) {
    helpTick(dt);
    const px = drv ? drv.x : player.x, pz = drv ? drv.z : player.z;
    if (gps.dest === 'tank' && drv === van) {
      gps.dest = null;
      refreshGpsBtns();
    }
    const t = gpsTarget();
    // נקודה שנבחרה במפה יכולה להיות בתוך בניין או שדה: מגיעים כשעומדים בכביש הכי קרוב אליה
    const rt = gps.route, atRoad = gps.dest === 'point' && gps.point.map && rt && rt.length > 1 && rt[rt.length - 1][0] === t.x && Math.hypot(rt[rt.length - 2][0] - px, rt[rt.length - 2][1] - pz) < 10;
    if (gps.dest && gps.dest !== 'exit' && gps.dest !== 'help' && t && (atRoad || Math.hypot(t.x - px, t.z - pz) < 9)) {
      toast(gps.dest === 'home' ? 'הגעתם לבית חב״ד 🏠' : gps.dest === 'point' ? 'הגעתם ליעד: ' + (gps.point.name || 'הנקודה שבחרתם') + ' 📍' : 'הנה טנק המבצעים! 🚐', 'gold');
      gps.dest = null;
      refreshGpsBtns();
    }
    gps.color = gps.dest && gps.dest !== 'help' ? '#ffd23f' : '#c084ff';
    // תזכורת: הטנק רחוק
    if (!drv && !gps.dest && Math.hypot(van.x - px, van.z - pz) > 90) {
      gps.hintT -= dt;
      if (gps.hintT <= 0) {
        gps.hintT = 75;
        toast('🚐 טנק המבצעים רחוק — ' + (isTouch ? 'לחצו 🚐 ליד המפה' : 'לחצו T') + ' כדי לנווט אליו');
      }
    }
    if (!t || !W.route) {
      gps.route = null;
      return;
    }
    gps.t -= dt;
    if (gps.t <= 0) {
      gps.t = 0.7;
      // אם לא נמצא מסלול ברחובות — לפחות קו ישר ליעד, כדי שתמיד יהיה כיוון
      gps.route = W.route(px, pz, t.x, t.z, !drv) || [[px, pz], [t.x, t.z]];
    } else if (gps.route) gps.route[0] = [px, pz];
  }
  const navName = () => (gps.dest === 'home' ? 'בית חב״ד' : gps.dest === 'tank' ? 'טנק המבצעים' : gps.dest === 'help' ? 'מי שצריך עזרה' : gps.dest === 'exit' ? 'יציאה ל' + CITY_NAMES[gps.exit.to] : (gps.point && gps.point.name) || 'היעד');
  // ================= מפה גדולה (M): כל העיר, יעדים, ונקודת ציון בלחיצה =================
  const bm = $('bigmap'), bmc = $('bigmap-c'), bmx = bmc.getContext('2d');
  let bmImg = null, bmImgS = 1, bmv = null;
  const bmPos = () => (drv ? { x: drv.x, z: drv.z } : { x: player.x, z: player.z });
  function openBigMap() {
    if (!W.drawMap || (mode !== 'play' && mode !== 'paused')) return;
    if (mode === 'paused') show($('pause'), false);
    mode = 'map';
    $('bm-title').textContent = 'מפת ' + CITY_NAMES[CITY];
    show($('bm-list'), false);
    bmCard();
    fillTravelBtns($('bm-travels'), '🧭 ל', (to) => {
      goCity(to);
      bmCard();
      drawBigMap();
    });
    show(bm, true);
    A.click();
    if (!bmImg) {
      // תמונה של כל העיר לזום רחוק; בזום קרוב מציירים מחדש רק את האזור הנראה
      const size = Math.min(2048, Math.round(2 * MEXT * 1.2));
      bmImgS = size / (2 * MEXT);
      bmImg = document.createElement('canvas');
      bmImg.width = bmImg.height = size;
      W.drawMap(bmImg.getContext('2d'), bmImgS, MEXT);
    }
    const p = bmPos();
    bmv = { cx: p.x, cz: p.z, s: 0, moved: 0 };
    sizeBigMap();
    bmv.s = Math.max(fitScale(), Math.min(1.2, bmc.height / 900));
    drawBigMap();
  }
  function closeBigMap() {
    show(bm, false);
    mode = 'play';
  }
  function fitScale() {
    return Math.min(bmc.width, bmc.height) / (2 * MEXT);
  }
  function sizeBigMap() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bmc.width = Math.round(window.innerWidth * dpr);
    bmc.height = Math.round(window.innerHeight * dpr);
  }
  const w2s = (x, z) => [bmc.width / 2 + (x - bmv.cx) * bmv.s, bmc.height / 2 + (z - bmv.cz) * bmv.s];
  const s2w = (sx, sz) => [bmv.cx + (sx - bmc.width / 2) / bmv.s, bmv.cz + (sz - bmc.height / 2) / bmv.s];
  function bmMarker(x, z, txt, bg, size) {
    const [sx, sz] = w2s(x, z), r = (size || 16) * (bmc.width > 1600 ? 1.4 : 1);
    bmx.beginPath();
    bmx.arc(sx, sz, r, 0, Math.PI * 2);
    bmx.fillStyle = bg;
    bmx.fill();
    bmx.lineWidth = 3;
    bmx.strokeStyle = '#13213f';
    bmx.stroke();
    bmx.font = Math.round(r * 1.1) + 'px sans-serif';
    bmx.textAlign = 'center';
    bmx.textBaseline = 'middle';
    bmx.fillText(txt, sx, sz + 1);
  }
  function drawBigMap() {
    if (!bmv) return;
    const Wd = bmc.width, Hd = bmc.height;
    bmx.setTransform(1, 0, 0, 1, 0, 0);
    bmx.fillStyle = '#7f8c55';
    bmx.fillRect(0, 0, Wd, Hd);
    bmx.save();
    bmx.translate(Wd / 2, Hd / 2);
    bmx.scale(bmv.s, bmv.s);
    bmx.translate(-bmv.cx, -bmv.cz);
    if (bmv.s <= bmImgS * 1.6) {
      bmx.imageSmoothingEnabled = true;
      bmx.drawImage(bmImg, -MEXT, -MEXT, 2 * MEXT, 2 * MEXT);
    } else {
      const hw = Wd / 2 / bmv.s + 20, hh = Hd / 2 / bmv.s + 20;
      bmx.save();
      bmx.translate(-MEXT, -MEXT);
      W.drawMap(bmx, 1, MEXT, { x1: bmv.cx - hw, z1: bmv.cz - hh, x2: bmv.cx + hw, z2: bmv.cz + hh });
      bmx.restore();
    }
    // מסלול ה-GPS
    if (gps.route && gps.route.length > 1) {
      bmx.lineJoin = bmx.lineCap = 'round';
      for (const [w, c] of [[10, 'rgba(10,14,30,0.6)'], [6, gps.color]]) {
        bmx.strokeStyle = c;
        bmx.lineWidth = w / bmv.s;
        bmx.beginPath();
        bmx.moveTo(gps.route[0][0], gps.route[0][1]);
        for (const q of gps.route) bmx.lineTo(q[0], q[1]);
        bmx.stroke();
      }
    }
    bmx.restore();
    // שמות מקומות
    bmx.font = 'bold ' + (Wd > 1600 ? 22 : 15) + 'px Rubik, Arial, sans-serif';
    bmx.textAlign = 'center';
    for (const pl of W.places) {
      if (!pl.he || pl.r < 8) continue;
      const [sx, sz] = w2s(pl.x, pl.z);
      if (sx < -50 || sz < -50 || sx > Wd + 50 || sz > Hd + 50) continue;
      bmx.lineWidth = 4;
      bmx.strokeStyle = 'rgba(19,33,63,0.85)';
      bmx.strokeText(pl.he, sx, sz - 26);
      bmx.fillStyle = '#ffffff';
      bmx.fillText(pl.he, sx, sz - 26);
    }
    // תחנות אוטובוס: ריבוע ירוק, ובתקריב גם סמל
    if (BUS) for (const s of BUS.stops) {
      const [sx, sz] = w2s(s.x, s.z), k = G.clamp(bmv.s * 9, 3.5, 9);
      if (sx < -9 || sz < -9 || sx > Wd + 9 || sz > Hd + 9) continue;
      bmx.fillStyle = s === BUS.dest ? '#ffd23f' : '#12a05c';
      bmx.strokeStyle = '#ffffff';
      bmx.lineWidth = 1.5;
      bmx.beginPath();
      bmx.rect(sx - k, sz - k, k * 2, k * 2);
      bmx.fill();
      bmx.stroke();
      if (k > 7) { bmx.font = '11px Arial, "Segoe UI Emoji", sans-serif'; bmx.textAlign = 'center'; bmx.textBaseline = 'middle'; bmx.fillText('🚌', sx, sz + 1); }
    }
    // סמנים: יעד המשימה, בית חב״ד, הטנק, נקודת ציון, ואתם
    const tgt = nearestPending(), hlp = helpAt();
    if (tgt && !(hlp && hlp.x === tgt.x && hlp.z === tgt.z)) bmMarker(tgt.x, tgt.z, '★', '#b07cff', 15);
    const ch = W.places.chabadDoor;
    if (ch) bmMarker(ch.x, ch.z, '🏠', '#3b6fd8', 16);
    if (drv !== van) bmMarker(van.x, van.z, '🚐', '#ffd23f', 15);
    if (gps.dest === 'point' && gps.point) bmMarker(gps.point.x, gps.point.z, '📍', '#ffffff', 16);
    if (hlp) bmMarker(hlp.x, hlp.z, '🙋', '#c084ff', 18);
    for (const e of openExits()) {
      bmMarker(e.x, e.z, '🚐', '#0d7a3e', 17);
      const [ex, ez] = w2s(e.x, e.z);
      bmx.lineWidth = 4;
      bmx.strokeStyle = 'rgba(19,33,63,0.85)';
      bmx.strokeText('יציאה ל' + CITY_NAMES[e.to], ex, ez - 30);
      bmx.fillStyle = '#ffd23f';
      bmx.fillText('יציאה ל' + CITY_NAMES[e.to], ex, ez - 30);
    }
    const p = bmPos(), [px, pz] = w2s(p.x, p.z);
    const hd = drv ? drv.h : player.rot, R = Wd > 1600 ? 18 : 13;
    bmx.save();
    bmx.translate(px, pz);
    bmx.rotate(-hd + Math.PI);
    bmx.beginPath();
    bmx.moveTo(0, -R);
    bmx.lineTo(R * 0.75, R * 0.8);
    bmx.lineTo(0, R * 0.4);
    bmx.lineTo(-R * 0.75, R * 0.8);
    bmx.closePath();
    bmx.fillStyle = '#ffffff';
    bmx.fill();
    bmx.lineWidth = 3;
    bmx.strokeStyle = '#13213f';
    bmx.stroke();
    bmx.restore();
  }
  function bmZoom(f, sx, sz) {
    const [wx, wz] = s2w(sx === undefined ? bmc.width / 2 : sx, sz === undefined ? bmc.height / 2 : sz);
    bmv.s = G.clamp(bmv.s * f, fitScale() * 0.9, 4);
    const [nx, nz] = s2w(sx === undefined ? bmc.width / 2 : sx, sz === undefined ? bmc.height / 2 : sz);
    bmv.cx += wx - nx;
    bmv.cz += wz - nz;
    drawBigMap();
  }
  // גרירה, צביטה ולחיצה (עכבר ומגע)
  const bmPtr = new Map();
  let bmPinch = 0;
  const dprOf = () => bmc.width / window.innerWidth;
  bmc.addEventListener('pointerdown', (e) => {
    bmc.setPointerCapture(e.pointerId);
    bmPtr.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    bmv.moved = 0;
    if (bmPtr.size === 2) {
      const [a, b] = [...bmPtr.values()];
      bmPinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
  });
  bmc.addEventListener('pointermove', (e) => {
    const p = bmPtr.get(e.pointerId);
    if (!p || !bmv) return;
    const k = dprOf();
    if (bmPtr.size === 1) {
      bmv.cx -= ((e.clientX - p.x) * k) / bmv.s;
      bmv.cz -= ((e.clientY - p.y) * k) / bmv.s;
      bmv.moved += Math.abs(e.clientX - p.x) + Math.abs(e.clientY - p.y);
    }
    p.x = e.clientX;
    p.y = e.clientY;
    if (bmPtr.size === 2) {
      const [a, b] = [...bmPtr.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (bmPinch > 0) bmZoom(d / bmPinch, ((a.x + b.x) / 2) * k, ((a.y + b.y) / 2) * k);
      bmPinch = d;
      bmv.moved += 99;
    }
    drawBigMap();
  });
  const bmUp = (e) => {
    const p = bmPtr.get(e.pointerId);
    bmPtr.delete(e.pointerId);
    if (bmPtr.size < 2) bmPinch = 0;
    if (!p || !bmv || bmv.moved > 8 || bmPtr.size) return;
    // לחיצה: נקודת ציון (לחיצה על הנקודה הקיימת מבטלת אותה)
    const k = dprOf(), [wx, wz] = s2w(e.clientX * k, e.clientY * k);
    if (gps.dest === 'point' && gps.point && Math.hypot(gps.point.x - wx, gps.point.z - wz) * bmv.s < 30) {
      gps.dest = null;
      bmRefresh();
    } else {
      const h = helpAt();
      if (h && Math.hypot(h.x - wx, h.z - wz) * bmv.s < 26) { setHelp(); bmRefresh(); } else bmPick(wx, wz);
    }
  };
  // שם לנקודה שנבחרה: מקום מוכר, חנות, או הרחוב הכי קרוב
  function placeName(x, z) {
    let best = null, bd = 1e9;
    for (const p of W.places) { const d = Math.hypot(p.x - x, p.z - z) - (p.r || 0); if (p.he && d < 22 && d < bd) { bd = d; best = p.he; } }
    if (best) return best;
    for (const p of W.shopDoors || []) { const d = Math.hypot(p.x - x, p.z - z); if (d < 9 && d < bd) { bd = d; best = p.name; } }
    if (best) return best;
    const q = W.nearestRoad && W.nearestRoad(x, z, 90, (o) => o.rd.name);
    return q ? (/^(דרך|שדרות|רחוב|כביש|סמטת|כיכר)/.test(q.seg.rd.name) ? '' : 'רחוב ') + q.seg.rd.name : 'הנקודה שבחרתם';
  }
  function bmPick(x, z, name) {
    gps.dest = 'point';
    gps.point = { x, z, map: true, name: name || placeName(x, z) };
    bmRefresh();
  }
  function bmRefresh() {
    gps.t = 0;
    refreshGpsBtns();
    A.click();
    updateGps(0.01);
    show($('bm-list'), false);
    bmCard();
    drawBigMap();
  }
  // הכרטיס שלמטה: מה נבחר, כמה רחוק, ויוצאים לדרך
  function bmCard() {
    const R = gps.dest && gps.route && G.NAV ? G.NAV.walker(gps.route) : null;
    $('bm-card').classList.toggle('empty', !R);
    if (!R) { $('bm-info').textContent = '👆 לחצו על כל נקודה במפה, או בחרו מ״מקומות״'; return; }
    $('bm-info').innerHTML = '<b></b> · ' + G.NAV.dist(R.len);
    $('bm-info').firstChild.textContent = '📍 ' + navName();
  }
  $('bm-go').addEventListener('click', () => { closeBigMap(); A.click(); toast('🧭 יוצאים! המסלול מסומן בצהוב במפה הקטנה', 'gold'); });
  $('bm-off').addEventListener('click', () => { gps.dest = null; bmRefresh(); });
  $('minimap').addEventListener('click', openBigMap);
  // רשימת המקומות בעיר, מהקרוב לרחוק
  $('bm-places').addEventListener('click', () => {
    const box = $('bm-list'), p = bmPos(), seen = new Set(), L = [], add = (n, x, z, g) => { if (seen.has(n)) return; seen.add(n); L.push([n, x, z, Math.hypot(x - p.x, z - p.z), g || 0]); };
    if (!box.classList.contains('hidden')) return show(box, false);
    const t = nearestPending(), hp = helpAt();
    if (hp) add('🙋 מישהו צריך עזרה', hp.x, hp.z, -1);
    if (t && !(hp && hp.x === t.x && hp.z === t.z)) add('★ יעד המשימה', t.x, t.z);
    for (const q of W.places) if (q.he) add(q.he, q.x, q.z);
    // החנות הקרובה מכל סוג
    const near = {};
    for (const q of W.shopDoors || []) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (!near[q.k] || d < near[q.k][0]) near[q.k] = [d, q]; }
    for (const k in near) add(near[k][1].name, near[k][1].x, near[k][1].z, 1);
    L.sort((a, b) => a[4] - b[4] || a[3] - b[3]);
    box.innerHTML = '';
    let grp = -9;
    for (const [n, x, z, d, g] of L) {
      if (g !== grp) { grp = g; const t2 = document.createElement('b'); t2.textContent = g < 0 ? 'בקשת עזרה' : g ? 'חנויות קרובות' : 'מקומות בעיר'; box.appendChild(t2); }
      const b = document.createElement('button'), s = document.createElement('small');
      b.textContent = n;
      s.textContent = G.NAV ? G.NAV.dist(d) : '';
      b.appendChild(s);
      b.addEventListener('click', () => { if (g < 0) { if (gps.dest !== 'help') setHelp(); bmRefresh(); } else bmPick(x, z, n.replace('★ ', '')); bmv.cx = (x + p.x) / 2; bmv.cz = (z + p.z) / 2; bmv.s = G.clamp(Math.min(bmc.width, bmc.height) / (d * 2.1 + 140), fitScale(), 1.6); drawBigMap(); });
      box.appendChild(b);
    }
    show(box, true);
    A.click();
  });
  bmc.addEventListener('pointerup', bmUp);
  bmc.addEventListener('pointercancel', (e) => bmPtr.delete(e.pointerId));
  bmc.addEventListener('wheel', (e) => {
    e.preventDefault();
    const k = dprOf();
    bmZoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX * k, e.clientY * k);
  }, { passive: false });
  $('bm-zin').addEventListener('click', () => bmZoom(1.4));
  $('bm-zout').addEventListener('click', () => bmZoom(1 / 1.4));
  $('bm-me').addEventListener('click', () => {
    const p = bmPos();
    bmv.cx = p.x;
    bmv.cz = p.z;
    drawBigMap();
  });
  $('bm-close').addEventListener('click', closeBigMap);
  $('gps-map').addEventListener('click', openBigMap);
  window.addEventListener('resize', () => {
    if (mode === 'map') {
      sizeBigMap();
      drawBigMap();
    }
  });

  $('gps-home').addEventListener('click', () => setGps('home'));
  $('gps-tank').addEventListener('click', () => setGps('tank'));
  $('gps-help').addEventListener('click', setHelp);

  function nearestPending() {
    const m = S.mission;
    if (m.status !== 'active') {
      let t = M.navTarget() || (EV && EV.navTarget());
      // סיימתם את הוד השרון ועוד לא הייתם בפתח תקווה: הקו מוביל ליציאה מהעיר
      if (!t && CITY === 'hod' && ptOpen() && !S.flags.ptVisited && !S.cities.pt && !M.activeQuest()) t = exitTo('pt');
      // ואחרי פסח בפתח תקווה — לראש העין
      if (!t && CITY === 'pt' && S.flags.rhUnlocked && !S.flags.rhVisited && !S.cities.rh && !M.activeQuest()) t = exitTo('rh');
      return t && Math.hypot(t.x - player.x, t.z - player.z) > 5 ? t : null;
    }
    let best = null, bd = 1e9;
    for (const n of npcs) {
      if (n.iconKind !== 'alert' && n.iconKind !== 'music') continue;
      const d = dist(player, n);
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    return best && bd > 5 ? best : null;
  }

  // ================= קולות המקום =================
  // פעמיים בשנייה: מה יש סביב השחקן — פארק (ציפורים ועלים), גן משחקים/בית ספר (ילדים), חנויות (המולה), כביש ראשי (צפירות)
  const PARK_K = new Set(['park', 'garden', 'grass', 'village_green', 'meadow', 'dog_park', 'wood', 'orchard']);
  const KIDS_K = new Set(['playground', 'school', 'kindergarten', 'pitch']);
  let scapeT = 0;
  function updateScape(dt) {
    scapeT -= dt;
    if (scapeT > 0 || !W.areaAt) return;
    scapeT = 0.5;
    const p = drv || player;
    let park = 0, kids = 0;
    // חמש נקודות: במקום ובארבעה כיוונים, 22 מ׳ — מתחילים לשמוע לפני שנכנסים
    for (const [ox, oz] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]]) {
      const k = W.areaAt(p.x + ox, p.z + oz);
      if (PARK_K.has(k)) park += 0.2;
      if (KIDS_K.has(k)) kids += 0.2;
    }
    let shops = 0;
    for (const s of W.shops || []) if (Math.abs(s.x - p.x) < 35 && Math.abs(s.z - p.z) < 35) shops++;
    const r = W.nearestRoad && W.nearestRoad(p.x, p.z, 30, (o) => o.cls === 'major');
    A.scape({ park, kids, crowd: Math.min(1, shops / 5), road: r && r.d < 25 ? 1 : 0 });
  }

  // נוף הצלילים (js/soundscape.js): מנוע, תנועה, אווירה וצעדים. אותו אובייקט בכל פריים
  const SND = G.makeSoundscape ? (A.scene = G.makeSoundscape({ A, W, player, CROWD, isTouch })) : null;
  const sndSt = {};
  function updateSound(dt) {
    if (!SND) return;
    sndSt.mode = mode;
    sndSt.drv = drv;
    sndSt.cam = camera;
    sndSt.first = isFirst();
    sndSt.hour = S.time;
    sndSt.night = Math.max(0, lastNight);
    sndSt.rain = rainAmt();
    sndSt.radio = !!(S.radio && drv);
    sndSt.phone = !!call;
    sndSt.TR = TR;
    sndSt.rc = RC && RC.group.visible ? RC : null;
    SND.update(dt, sndSt);
  }

  let saveT = 0;
  // ================= שיחת טלפון ממשה: כשנפתחת משימה חדשה =================
  let call = null, callWait = 0;
  const MOSHE_PHONE = { id: 'moshe', name: 'משה', role: 'בטלפון 📞' };
  function callReason() {
    if ((S.mission.status !== 'complete' && CITY === 'hod') || M.activeQuest()) return null;
    const off = M.callOffer && M.callOffer();
    if (off && !S.flags['call_' + off.id]) return off;
    if (CITY === 'hod' && S.chabadLevel === 1 && !S.flags.call_up) return { id: 'up' };
    return null;
  }
  function updateCall(dt) {
    if (call) {
      // ההצעה כבר לא רלוונטית (התחילה משימה / בית חב״ד כבר שודרג) — השיחה נעלמת בשקט
      if (M.activeQuest() || (call.off.id === 'up' && S.chabadLevel > 1)) {
        call = null;
        show($('call'), false);
        return;
      }
      call.t += dt;
      call.ring -= dt;
      if (call.ring <= 0) {
        call.ring = 1.7;
        A.phone();
        buzz([180, 120, 180]);
      }
      if (call.t > 16) endCall(false);
      return;
    }
    if (mode !== 'play') return;
    const off = callReason();
    callWait = off ? callWait + dt : 0;
    if (callWait > (off && off.id === 'up' ? 25 : 10)) {
      callWait = 0;
      S.flags['call_' + off.id] = true;
      call = { off, t: 0, ring: 0 };
      $('call').querySelector('.call-who b').textContent = (M.caller || MOSHE_PHONE).name;
      show($('call'), true);
      save();
    }
  }
  function endCall(answer) {
    if (!call) return;
    const off = call.off;
    call = null;
    show($('call'), false);
    if (!answer) {
      toast('📞 שיחה שלא נענתה מ' + (M.caller || MOSHE_PHONE).name + ' — אפשר לדבר איתו ליד בית חב״ד');
      return;
    }
    let nodes;
    if (off.id === 'up') {
      nodes = {
        a: { s: 'npc', t: 'שליח! מדבר משה. שמעתי מה עשית הבוקר ברחובות — כל השכונה מדברת על זה!', go: 'b' },
        b: { s: 'npc', t: 'עכשיו תקפוץ לבית חב״ד ותיכנס בדלת — הגיע הזמן לשדרג את המקום. ואחר כך יש לי בשבילך משימה חדשה.', c: [{ t: 'אני בדרך!' }] },
      };
    } else {
      nodes = Object.assign({}, off.nodes);
      nodes.a = Object.assign({}, nodes.a, { t: (M.callerIntro || 'שליח! מדבר משה. ') + nodes.a.t });
    }
    if (drv) drv.v *= 0.3;
    talkTo({ phone: true, id: 'moshe', def: M.caller || MOSHE_PHONE, x: player.x, z: player.z, nodes });
  }

  // ================= נסיעה בין ערים =================
  // פתח תקווה נפתחת כשמסיימים את ״האור הגדול״ — דפי תניא ור׳ זלמן לא חוסמים.
  // ראש העין נפתחת אחרי הסדר המשותף בפתח תקווה (סוף פרק 2)
  const qDone = (id) => !!(S.quests && S.quests[id] && S.quests[id].status === 'complete');
  function cityOpen(c) {
    if (c === CITY || c === 'hod') return true;
    if (c === 'pt') return !!S.flags.ptUnlocked || qDone('m4');
    if (c === 'rh') return !!S.flags.rhUnlocked || qDone('pesach');
    return false;
  }
  const ptOpen = () => cityOpen('pt');
  const openExits = () => EXITS.filter((e) => cityOpen(e.to));
  // משימה סודית (בלי שעון) לא חוסמת נסיעה; היא נשמרת וממשיכה כשחוזרים
  const travelBlocked = () => {
    const aq = M.activeQuest();
    return !!aq && aq !== 'secret' && aq !== 'ptS' && aq !== 'rhS';
  };
  // נוסעים לעיר אחרת בטנק: ה-GPS מסמן את היציאה מהעיר, ושם עוברים
  function goCity(to) {
    if (travelBlocked()) return toast('קודם לסיים את המשימה שבאמצע');
    to = to || (openExits()[0] || {}).to;
    if (!to) return;
    const ex = exitTo(to);
    if (!ex) return travel(to);
    gps.dest = 'exit';
    gps.exit = ex;
    gps.exitQuest = M.activeQuest() || null;
    gps.t = 0;
    refreshGpsBtns();
    updateGps(0.01);
    A.click();
    toast('🚐 ' + (drv === van ? 'סעו' : 'עלו על טנק המבצעים וסעו') + ' ליציאה מהעיר, ל' + CITY_NAMES[to] + ' — המסלול מסומן במפה', 'gold');
  }
  // שלט ירוק וטבעת זוהרת בכל יציאה מהעיר (רק כשהעיר השכנה פתוחה)
  let exitArmed = false, exitTipT = 0;
  for (const ex of EXITS) {
    const mark = new T.Group();
    const ring = new T.Mesh(new T.RingGeometry(5, 6.2, 40), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.75, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(ex.x, 0.08, ex.z);
    mark.add(ring);
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 256;
    const cx = cv.getContext('2d');
    cx.fillStyle = '#0d7a3e';
    cx.fillRect(0, 0, 512, 256);
    cx.strokeStyle = '#fff';
    cx.lineWidth = 10;
    cx.strokeRect(12, 12, 488, 232);
    cx.fillStyle = '#fff';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.font = '900 76px Rubik, Arial, sans-serif';
    cx.fillText(CITY_NAMES[ex.to], 256, 100);
    cx.font = '500 40px Arial, sans-serif';
    cx.fillText(CITY_EN[ex.to], 256, 185);
    const tex = new T.CanvasTexture(cv);
    const off = ex.w / 2 + 2.2, sx = ex.x + ex.nx * off, sz = ex.z + ex.nz * off;
    // שני צדדים, כדי שהכיתוב לא ייראה הפוך מאחור
    for (const back of [0, 1]) {
      const board = new T.Mesh(new T.PlaneGeometry(4.4, 2.2), new T.MeshBasicMaterial({ map: tex }));
      board.position.set(sx, 4.6, sz);
      board.rotation.y = ex.h + (back ? Math.PI : 0);
      mark.add(board);
    }
    for (const s of [-1, 1]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 4.6, 6), new T.MeshLambertMaterial({ color: 0x9aa3ad }));
      post.position.set(sx + Math.cos(ex.h) * s * 1.8, 2.3, sz - Math.sin(ex.h) * s * 1.8);
      mark.add(post);
    }
    mark.visible = false;
    scene.add(mark);
    ex.mark = mark;
    ex.ring = ring;
  }
  function updateExit(dt, t) {
    if (!EXITS.length) return;
    const p = drv || player;
    let near = null, nd = 1e9;
    for (const ex of EXITS) {
      const open = cityOpen(ex.to);
      ex.mark.visible = open;
      if (!open) continue;
      ex.ring.material.opacity = 0.5 + 0.3 * Math.sin(t * 4);
      const d = Math.hypot(p.x - ex.x, p.z - ex.z);
      if (d < nd) {
        nd = d;
        near = ex;
      }
    }
    exitTipT -= dt;
    // נכנסים לטבעת מבחוץ (לא כשמגיעים לעיר בדיוק עליה)
    if (nd > 28) exitArmed = true;
    if (!near || !exitArmed || nd > 7.5 || mode !== 'play' || (drv && drv.bus)) return;
    // באמצע משימה (גם סודית) לא עוברים עיר בטעות — רק אם בחרו בנסיעה במפה/בתפריט
    const aq = M.activeQuest();
    const midQuest = !!aq && !(gps.dest === 'exit' && gps.exit === near && gps.exitQuest === aq);
    if (drv !== van || travelBlocked() || midQuest) {
      if (exitTipT <= 0) {
        exitTipT = 6;
        toast(travelBlocked() || midQuest ? 'באמצע משימה — לא יוצאים מהעיר עכשיו' : '🚐 ל' + CITY_NAMES[near.to] + ' נוסעים עם טנק המבצעים');
      }
      return;
    }
    exitArmed = false;
    // בחרו לנסוע (ניווט ליציאה מהשליח / מהמפה / מהתפריט) — יוצאים מיד
    if (gps.dest === 'exit' && gps.exit === near) return travel(near.to, true);
    // סתם עברו בטבעת (סיבוב בעיר, דפי תניא, אירוע בשכונה) — שואלים לפני שעוברים עיר
    van.v = 0;
    const evNow = EV && EV.current && EV.current.state !== 'done';
    talkTo({
      phone: true, id: 'exit', x: player.x, z: player.z,
      def: { name: '🚐 יציאה מ' + CITY_NAMES[CITY], role: 'שלט ירוק' },
      nodes: {
        a: {
          s: 'npc',
          t: 'הכביש הזה יוצא מהעיר ל' + CITY_NAMES[near.to] + '.' + (evNow ? ' שימו לב: מישהו בשכונה עדיין מחכה לעזרה שלכם.' : '') + ' לנסוע?',
          c: [
            { t: '🚐 כן, נוסעים ל' + CITY_NAMES[near.to], end: () => travel(near.to, true) },
            { t: 'לא, נשארים ב' + CITY_NAMES[CITY], end: () => toast('נשארים ב' + CITY_NAMES[CITY] + ' — מסובבים את הטנק בחזרה לעיר') },
          ],
        },
      },
    });
  }
  function travel(to, byRoad) {
    if (to === CITY) return;
    if (drv && drv.auto) return;
    save();
    S.cities[CITY] = { player: S.player, van: S.van, rides: S.rides };
    if (to === 'pt') S.flags.ptUnlocked = S.flags.ptVisited = true;
    if (to === 'rh') S.flags.rhUnlocked = S.flags.rhVisited = true;
    S.flags.roadIn = byRoad ? to : null;
    S.flags.roadFrom = byRoad ? CITY : null;
    S.flags.justTraveled = to;
    S.city = to;
    S.inVan = false;
    S.ride = null;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(S));
    } catch (e) {}
    resetting = true;
    mode = 'travel';
    $('travel-to').textContent = CITY_NAMES[to];
    show($('travel'), true);
    A.door && A.door('tank');
    setTimeout(() => location.replace(location.pathname + location.hash), 1900);
  }
  // כפתורי ניווט לערים השכנות (בתפריט ההשהיה ובמפה) — כפתור לכל יציאה פתוחה
  function fillTravelBtns(box, label, onPick) {
    box.innerHTML = '';
    for (const ex of openExits()) {
      const b = document.createElement('button');
      b.className = 'btn';
      b.textContent = label + CITY_NAMES[ex.to];
      b.addEventListener('click', () => onPick(ex.to));
      box.appendChild(b);
    }
  }
  $('call-yes').addEventListener('click', () => endCall(true));
  $('call-no').addEventListener('click', () => endCall(false));

  // אזהרה כשמתקרבים לקצה המפה, עם חץ שמצביע חזרה לעיר
  let boundsOn = false;
  function updateBounds() {
    if (!W.city) return;
    const p = drv || player;
    const on = W.out(p.x, p.z) > -22 && !(drv && drv.bus);
    if (on !== boundsOn) {
      boundsOn = on;
      show($('bounds-warn'), on);
      if (on) A.beep && A.beep();
    }
    if (on) {
      // כיוון למרכז העיר ביחס לכיוון המצלמה (0 = קדימה על המסך)
      const toC = Math.atan2(-p.x, -p.z);
      const rel = G.wrapAngle(toC - tp.yaw);
      $('bounds-arrow').style.transform = 'rotate(' + (-90 - (rel * 180) / Math.PI).toFixed(0) + 'deg)';
    }
  }
  const SUNSET = 18.3;
  // השעון, וספירת הימים (S.day): מי שהניח תפילין היום — זוכרים עד הבוקר הבא
  function passTime(sec) {
    S.time += (sec * M.timeRate()) / 60;
    if (S.time >= 24) { S.time %= 24; S.day = (S.day || 0) + 1; }
  }
  function updatePlay(dt, t) {
    const ML = W.indoor && G.LANDMARKS && G.LANDMARKS.mall;
    inMall = !!(ML && !drv && ML.inside(player.x, player.z));
    passTime(dt);
    // במשימת התפילין השעון צמוד לטיימר: הוא מגיע לשקיעה בדיוק כשהזמן נגמר
    if (S.mission.status === 'active') {
      const t0 = S.mission.t0 || 8;
      S.time = t0 + (SUNSET - t0) * G.clamp(S.mission.elapsed / 300, 0, 1);
    }
    M.update(dt);
    if (drv && drv.bus) BUS.ride(dt);
    else if (drv) updateVehicle(drv, dt);
    else updatePlayer(dt);
    if (BUS && !drv) BUS.idle(dt);
    if (SHOP) SHOP.idle(dt, drv || player);
    for (const v of vehicles) v.hornCd -= dt;
    updateGps(dt);
    if (EV) EV.update(dt, S.mission.status === 'active' || !!M.activeQuest() || mode !== 'play');
    if (CL) CL.update(dt, t);
    updateScape(dt);
    const m = S.mission;
    if (m.status === 'active') {
      m.timeLeft -= dt;
      m.elapsed += dt;
      if (m.timeLeft <= 0) {
        m.timeLeft = 0;
        toast('🌇 השמש שקעה — המשימה הסתיימה', 'gold');
        completeMission('time');
      }
    }
    computeInteract();
    updateBounds(dt);
    updateExit(dt, t);
    updateCall(dt);
    // רדיו: נשמע מהרמקול שעל הגג, חלש יותר ככל שמתרחקים
    const vol = S.radio ? (drv ? 1 : G.clamp(1 - Math.hypot(player.x - van.x, player.z - van.z) / 30, 0, 1) * 0.8) : 0;
    // בשיחת טלפון הרדיו שותק; כשמישהו מדבר — הוא נחלש
    const onPhone = !!call || (dlg && dlg.npc.phone);
    const duck = onPhone ? 0 : G.voice && G.voice.speaking ? 0.3 : 1;
    A.setRadioVolume(vol * duck);
    A.setDuck(duck);
    saveT += dt;
    if (saveT > 5) {
      saveT = 0;
      save();
    }
    if (mode === 'play') cityStats().t += dt;
    if (pendingResults && mode === 'play') showResults();
    else if (queuedResults && mode === 'play') {
      const d = queuedResults;
      queuedResults = null;
      showResultsData(d);
    } else updateChapterEnd();
  }

  // ================= יום ולילה =================
  let lastNight = -1;
  // הפנס הקדמי של הרכב
  const headL = new T.SpotLight(0xffefcf, 0, 62, 0.6, 1, 1.5);
  scene.add(headL, headL.target);
  function updateNightLights(dt, night, wet) {
    camera.getWorldDirection(_fw);
    const l = Math.hypot(_fw.x, _fw.z) || 1, k = camera === camP ? 1 / l : 0;
    lampRig.update(dt, camTarget.x, camTarget.z, _fw.x * k, _fw.z * k, night, wet);
    if (glint) glint.update(dt, camTarget.x, camTarget.z, _fw.x * k, _fw.z * k, night, wet, TR, camera.position);
    const v = drv, li = G.clamp((Math.max(night, SKY.over() * 0.6) - 0.3) / 0.7, 0, 1);
    headL.intensity = v && v.type !== 'bike' ? li * 1.15 : v ? li * 0.7 : 0;
    if (v) {
      const fx = Math.sin(v.h), fz = Math.cos(v.h), f = v.P.len / 2 + 0.05;
      headL.position.set(v.x + fx * f, 0.85, v.z + fz * f);
      headL.target.position.set(v.x + fx * (f + 15), 0, v.z + fz * (f + 15));
    }
  }
  function updateEnv(dt) {
    const h = mode === 'title' && !(peek > 0) ? 18.5 : S.time;
    if (WX) {
      WX.mode = S.settings.weather || 'auto';
      WX.update(dt, { hour: h, day: mode === 'title' ? -1 : S.day || 0, city: { hod: 0, pt: 1, rh: 2 }[CITY] || 0, busy: mode === 'title' || !!(M && M.timeRate && M.timeRate() < 1), play: mode === 'play', inside: !!(W.indoor && W.indoor(player.x, player.z)) });
    }
    const wet = SKY.weather(dt, rainAmt(), WX ? WX.cloud : 0), rain = SKY.over();
    const e = SKY.evalEnv(h, rain), night = e.n;
    scene.background.copy(e.hor);
    scene.fog.color.copy(e.hor);
    hemi.color.copy(e.hs);
    hemi.groundColor.copy(e.hg);
    hemi.intensity = e.hi;
    // בתוך הקניון דולק אור חם, ביום ובלילה
    mallK += ((inMall ? 1 : 0) - mallK) * Math.min(1, dt * 3);
    if (mallK > 0.01) { hemi.color.lerp(mallC, mallK * 0.55); hemi.groundColor.lerp(mallC, mallK * 0.3); hemi.intensity += (G.lerp(e.hi * 1.18, 0.85, night) - e.hi) * mallK; }
    if (WX && WX.flash > 0) hemi.intensity += WX.flash * 1.1;
    sun.color.copy(e.sun);
    sun.intensity = e.si;
    if (post) post.mat.uniforms.warm.value.setRGB(1 + 0.05 * e.gold, 1, 1 - 0.07 * e.gold);
    if (G.STREET) {
      G.STREET.U.uWet.value = wet;
      G.STREET.U.uSunC.value.copy(e.sun).multiplyScalar(e.moon ? 0.12 : Math.min(1, e.si));
    }
    if (Math.abs(night - lastNight) > 0.005) {
      lastNight = night;
      W.setNight(night);
      van.m.glowMat.opacity = night * 0.7;
      if (post) post.mat.uniforms.night.value = night;
    }
    W.fx = player.x;
    W.fz = player.z;
    W.update(clock);
    updateNightLights(dt, night, wet);
    SKY.share(rain, wet);
    // מפות הצל: לפני המצלמה, לא סביב השחקן
    const persp = camera === camP;
    sunRig.update({ x: persp ? camP.position.x : camTarget.x, z: persp ? camP.position.z : camTarget.z, fx: _fw.x / (Math.hypot(_fw.x, _fw.z) || 1), fz: _fw.z / (Math.hypot(_fw.x, _fw.z) || 1), iso: !persp, csm: Q.csm });
    rainRig.update(dt, persp ? camP.position : camTarget, W.indoor && W.indoor(player.x, player.z) ? 0 : rainAmt(), night, Q.rain, persp && isFirst() && drv ? (drv.bus ? 5.5 : drv.m.cabin ? drv.m.cabin.dry : 0) : 0);
    if (WX) WX.drive(dt, W.indoor && W.indoor(player.x, player.z) ? 0 : rainAmt(), night, e.hor);
    if (persp) {
      skyU.time.value = clock;
      skyU.cover.value = e.cv;
      skyU.night.value = night;
      skyU.rain.value = rain;
      // קשת: עדיין רטוב, הגשם נחלש והשמש חזרה
      skyU.bow.value = G.clamp(wet * 1.4 - 0.2, 0, 1) * G.clamp(1 - rain * 1.5, 0, 1) * (1 - night) * G.clamp((0.72 - e.sunV.y) * 4, 0, 1) * (e.sunV.y > 0.02 ? 1 : 0);
      skyU.flash.value = WX ? WX.flash : 0;
      skyU.sunC.value.copy(e.sun).multiplyScalar(h > 5 && h < 19.2 ? 1 : 0);
      // ערפל טבעי שמסתיר בדיוק את קצה האופק (W.R_FAR); בגשם סמיך יותר
      scene.fog.density = (W.R_FAR ? 1.95 / W.R_FAR : 0.0085) * (1 + rain * 0.6);
    } else scene.fog.density = 0.0012;
  }

  // ================= מצלמה ושקיפות מבנים =================
  const goal = new T.Vector3();
  const tpTarget = new T.Vector3(), tpWant = new T.Vector3(), tpDir = new T.Vector3(), tpRay = new T.Raycaster();
  let tpInit = false;
  // צילום קבוע לסצנה (למשל הסדר המשותף): המצלמה לא נצמדת לגב השחקן
  let camShot = null;
  // תחושת מהירות: שדה הראייה נפתח עם המהירות, והמצלמה נוטה מעט לתוך הפנייה
  const FOV0 = 62;
  let camRoll = 0, camPull = 0;
  function setFov(f) {
    if (Math.abs(camP.fov - f) < 0.02) return;
    camP.fov = f;
    camP.updateProjectionMatrix();
  }
  function rideFeel(dt) {
    const ride = drv && mode === 'play' && !drv.auto;
    const spd = ride ? G.clamp(Math.abs(drv.v) / 30, 0, 1) : 0;
    setFov(G.lerp(camP.fov, (isFirst() ? 70 : FOV0) + 18 * Math.pow(spd, 1.3), 1 - Math.exp(-3 * dt)));
    camRoll = G.lerp(camRoll, ride ? (drv.turn || 0) * spd * (drv.P.hide ? 0.035 : isFirst() ? 0.3 : 0.12) : 0, 1 - Math.exp(-5 * dt));
    if (Math.abs(camRoll) > 1e-4) camP.rotateZ(camRoll);
    // רעידת דרך עדינה, רק במהירות גבוהה
    // (מהקפיצים האמיתיים: js/feel.js)
    if (ride && !isFirst()) camP.position.y += G.FEEL.get(drv).y * 0.35;
  }
  let headAmp = 0, airWas = false, landT = 0, bobRoll = 0;
  // גוף ראשון: העיניים של הרוכב (או של ההולך); ברכב סגור — מצלמה בחזית
  // תא הנהג (js/cabin.js) נבנה בפעם הראשונה שמביטים מתוך הרכב
  const eyeV = new T.Vector3();
  function cabinOf(v) {
    if (v.m.cabin === undefined) {
      const c = (v.m.cabin = G.makeCabin ? G.makeCabin(v.type) : null);
      if (c) {
        v.m.body.add(c.group);
        v.m.mirrors = c.mirrors;
      }
    }
    return v.m.cabin;
  }
  function followFirst(dt) {
    let x, y, z;
    if (drv) {
      tp.lookT -= dt;
      if (tp.lookT <= 0 && !drv.bus) tp.vanOff = G.lerp(tp.vanOff, 0, 1 - Math.exp(-3 * dt));
      tp.yaw = drv.h + G.clamp(tp.vanOff, -2, 2);
      const fx = Math.sin(drv.h), fz = Math.cos(drv.h), P = drv.P;
      const real = !P.hide && RC && RC.group.visible && drv.m.ride;
      // העיניים של הרוכב, לפי גובה המושב והטיית הגו
      y = P.hide ? P.camH * 0.72 : real ? drv.m.ride.eye[0] : P.seat + 0.74;
      const f = P.hide ? P.len / 2 + 0.05 : real ? drv.m.ride.eye[1] + 0.32 * G.clamp(tp.pitch - 0.25, 0, 0.8) : -0.2, sl = P.hide ? 0 : -Math.sin(drv.lean) * y * 0.75;
      x = drv.x + fx * f + fz * sl;
      z = drv.z + fz * f - fx * sl;
      if (P.hide && !drv.bus && cabinOf(drv)) {
        // בתוך תא הנהג: העיניים זזות עם הרכב עצמו
        const e = eyeV.copy(drv.m.cabin.eye);
        drv.m.body.updateWorldMatrix(true, false);
        e.applyMatrix4(drv.m.body.matrixWorld);
        x = e.x; y = e.y; z = e.z;
      }
      if (drv.bus) {
        // במושב ליד החלון
        const e = drv.eye;
        x = drv.x + fz * e[0] + fx * e[2];
        z = drv.z - fx * e[0] + fz * e[2];
        y = e[1];
        tp.vanOff = G.clamp(tp.vanOff, -2.2, 2.2);
      }
    } else {
      // נדנוד טבעי: שתי ירידות בכל מחזור צעדים והעברת משקל מצד לצד, לפי הצעד האמיתי; שקיעה קלה בנחיתה מקפיצה
      const g = (RC && RC.group.visible ? RC.gait() : player.phase / (Math.PI * 2)) * Math.PI * 2, run = G.clamp((player.spd - 3) / 6, 0, 1);
      headAmp = G.lerp(headAmp, player.moving && player.jy <= 0 ? 1 : 0, 1 - Math.exp(-8 * dt));
      if (airWas && player.jy <= 0) landT = 1;
      airWas = player.jy > 0;
      landT = Math.max(0, landT - dt * 4);
      const side = Math.sin(g) * (0.014 + 0.006 * run) * headAmp;
      bobRoll = Math.sin(g) * 0.0035 * headAmp;
      y = (player.sit ? 1.2 : 1.67) + player.jy + (player.gy || 0) - Math.cos(2 * g) * (0.014 + 0.016 * run) * headAmp - Math.sin(landT * Math.PI) * 0.07;
      x = player.x + Math.sin(tp.yaw) * 0.12 + Math.cos(tp.yaw) * side;
      z = player.z + Math.cos(tp.yaw) * 0.12 - Math.sin(tp.yaw) * side;
    }
    // העיניים זזות עם הרכב: צוללות בבלימה ורועדות עם הכביש
    const fs = drv ? G.FEEL.get(drv) : null;
    const cab = !!(drv && drv.m.cabin);
    if (fs && !cab) y += fs.y * 0.85;
    const pitch = G.clamp(tp.pitch - (cab ? 0.24 : drv ? 0.02 : 0.2) + (fs ? fs.p * 0.55 : 0), -0.9, 1.1);
    camP.position.set(x, y, z);
    camP.lookAt(x + Math.sin(tp.yaw) * Math.cos(pitch), y - Math.sin(pitch), z + Math.cos(tp.yaw) * Math.cos(pitch));
    if (!drv) camP.rotateZ(bobRoll);
    rideFeel(dt);
    camTarget.set(drv ? drv.x : player.x, 0, drv ? drv.z : player.z);
  }
  // גוף ראשון: על קטנוע ואופניים רואים את הגוף האמיתי (בלי הראש) עם הידיים על הכידון; ברגל — רק הצל שלו.
  // בלי דמות מציאותית: הזרועות הפשוטות שעל הכידון
  let fpOn = false;
  function fpBody() {
    const on = isFirst() && isThird() && camMix < 0.5;
    if (on && drv && drv.m.cabin) drv.m.cabin.update(animDt, drv);
    if (!on && !fpOn) return;
    fpOn = on;
    const real = RC && RC.group.visible, ride = !!(drv && !drv.P.hide);
    if (RC) RC.firstPerson(!on ? null : ride ? 'head' : 'all');
    player.p.group.visible = !(drv && drv.P.hide) && (!on || !!real);
    for (const v of vehicles) if (v.m.cabin) v.m.cabin.group.visible = on && v === drv;
    for (const v of vehicles) if (v.m.arms) v.m.arms.visible = on && v === drv && !real;
  }
  // מעבר רך בין מצלמות (גוף ראשון ושלישי, עלייה לרכב וירידה ממנו): מהמקום הקודם אל החדש תוך חצי שנייה
  let camMix = 0, camKey = null;
  const mixP = new T.Vector3(), mixQ = new T.Quaternion(), lastP = new T.Vector3(), lastQ = new T.Quaternion();
  function blendCam(dt) {
    const key = camShot ? 'shot' : (isFirst() ? 'f' : 't') + (drv ? drv.id : '');
    if (key !== camKey) {
      // רק מעבר קרוב; קפיצה למקום אחר או צילום קבוע — חיתוך ישיר
      camMix = camKey && camKey !== 'shot' && key !== 'shot' && lastP.distanceTo(camP.position) < 14 ? 1 : 0;
      camKey = key;
      mixP.copy(lastP);
      mixQ.copy(lastQ);
    }
    if (camMix > 0) {
      camMix = Math.max(0, camMix - dt / 0.45);
      const k = camMix * camMix * (3 - 2 * camMix);
      camP.position.lerp(mixP, k);
      camP.quaternion.slerp(mixQ, k);
    }
    lastP.copy(camP.position);
    lastQ.copy(camP.quaternion);
  }
  function followThird(dt) {
    if (camShot) {
      camP.position.copy(camShot.pos);
      camP.lookAt(camShot.look);
      setFov(camShot.fov || FOV0);
      camTarget.set(camShot.look.x, 0, camShot.look.z);
      return;
    }
    if (!tpInit) {
      tpInit = true;
      tp.yaw = drv ? drv.h : player.rot;
    }
    if (isFirst()) return followFirst(dt);
    let dist, height;
    if (drv) {
      tp.lookT -= dt;
      if (tp.lookT <= 0) tp.vanOff = G.lerp(tp.vanOff, 0, 1 - Math.exp(-2 * dt));
      const back = drv.v < -1 ? Math.PI : 0;
      // camLook: המצלמה פונה לנקודה מעניינת (למשל מעגל הריקודים)
      const yawT = drv.camLook && tp.lookT <= 0 ? Math.atan2(drv.camLook.x - drv.x, drv.camLook.z - drv.z) + (drv.camLook.off || 0) : drv.h - (drv.slip || 0) * 0.7 + back + tp.vanOff;
      tp.yaw = G.lerpAngle(tp.yaw, yawT, 1 - Math.exp(-(tp.lookT > 0 ? 12 : drv.camLook ? 2 : 3.5) * dt));
      // המצלמה ״על קפיץ״: נשארת מעט מאחור בהאצה ומתקרבת בבלימה, ויורדת אל הכביש במהירות
      camPull = G.lerp(camPull, G.clamp(G.FEEL.get(drv).a * 0.055, -0.9, 0.75), 1 - Math.exp(-3.2 * dt));
      dist = drv.P.cam + Math.abs(drv.v) * 0.05 + camPull * (drv.P.cam / 7) + (drv.camLook ? 2.5 : 0);
      height = drv.P.camH * (1 - 0.1 * G.clamp(Math.abs(drv.v) / 22, 0, 1));
      // מסתכלים מעט אל תוך הפנייה
      const side = (drv.turn || 0) * G.clamp(Math.abs(drv.v) / 16, 0, 1) * 0.55;
      tpTarget.set(drv.x + Math.cos(drv.h) * side, height, drv.z - Math.sin(drv.h) * side);
      // מעגל הריקודים במרכז התמונה, ממבט מעל גג הניידת
      if (drv.camLook) tpTarget.set(G.lerp(drv.x, drv.camLook.x, 0.8), 1.1, G.lerp(drv.z, drv.camLook.z, 0.8));
    } else {
      dist = tp.dist;
      height = 1.6 + (player.gy || 0);
      // הכתף: הדמות מעט שמאלה מהמרכז, כמו במשחקי גוף שלישי
      tpTarget.set(player.x - Math.cos(tp.yaw) * 0.35, height, player.z + Math.sin(tp.yaw) * 0.35);
    }
    const pitch = drv ? Math.max(drv.camLook ? 0.5 : 0.12, tp.pitch * 0.8) : tp.pitch;
    tpDir.set(-Math.sin(tp.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(tp.yaw) * Math.cos(pitch));
    // התנגשות מצלמה במבנים
    tpRay.set(tpTarget, tpDir);
    tpRay.far = dist;
    const hits = tpRay.intersectObjects(W.buildings, false);
    for (const v of vehicles) if (v !== drv) hits.push(...tpRay.intersectObject(v.m.group, true));
    let d = dist;
    for (const h of hits) d = Math.min(d, Math.max(0.8, h.distance - 0.35));
    tpWant.copy(tpTarget).addScaledVector(tpDir, d);
    const gCam = 0.4 + (W.groundY ? W.groundY(tpWant.x, tpWant.z) : 0);
    if (tpWant.y < gCam) tpWant.y = gCam;
    camP.position.copy(tpWant);
    camP.lookAt(tpTarget.x, tpTarget.y + (drv ? (drv.camLook ? -0.7 : 0.4) : 0.1), tpTarget.z);
    rideFeel(dt);
    camTarget.set(drv ? drv.x : player.x, 0, drv ? drv.z : player.z);
  }
  function followCam(dt) {
    if (drv) goal.set(drv.x + Math.sin(drv.h) * drv.v * 0.35, 0, drv.z + Math.cos(drv.h) * drv.v * 0.35);
    else if (camShot) goal.set(camShot.look.x, 0, camShot.look.z);
    else goal.set(player.x, 0, player.z);
    camTarget.lerp(goal, 1 - Math.exp(-6 * dt));
    const target = drv ? 36 + Math.abs(drv.v) * 0.25 : 28;
    viewH = G.lerp(viewH, target, 1 - Math.exp(-2.5 * dt));
  }
  let titleT = 0;
  function titleCam(dt) {
    titleT += dt * 0.05;
    const tc = W.chabadFrame || { x: -6, z: -6 };
    camTarget.set(Math.cos(titleT) * 30 + tc.x, 0, Math.sin(titleT) * 30 + tc.z);
    viewH = 40;
  }
  const ray = new T.Raycaster(), rayO = new T.Vector3(), rayD = CAM_DIR.clone().negate();
  function updateFades(dt) {
    for (const b of W.buildings) b.userData.hit = false;
    if (mode !== 'title' && !isThird() && !W.noFade) {
      const fx = drv ? drv.x : player.x, fz = drv ? drv.z : player.z;
      for (const y of [0.6, 1.9]) {
        rayO.set(fx, y, fz).addScaledVector(CAM_DIR, 160);
        ray.set(rayO, rayD);
        ray.far = 159;
        for (const h of ray.intersectObjects(W.buildings, false)) h.object.userData.hit = true;
      }
      for (const p of M.fadePoints())
        for (const y of [0.8, 3.5]) {
          rayO.set(p.x, y, p.z).addScaledVector(CAM_DIR, 160);
          ray.set(rayO, rayD);
          ray.far = 159;
          for (const h of ray.intersectObjects(W.buildings, false)) h.object.userData.hit = true;
        }
    }
    for (const b of W.buildings) {
      const u = b.userData;
      u.fade = G.lerp(u.fade, u.hit ? 0.25 : 1, 1 - Math.exp(-8 * dt));
      const tr = u.fade < 0.98;
      if (tr !== u.tr) {
        u.tr = tr;
        for (const m of u.mats) {
          m.transparent = tr;
          m.depthWrite = !tr;
          m.needsUpdate = true;
        }
        if (!tr) u.fade = 1;
      }
      for (const m of u.mats) m.opacity = u.fade;
    }
  }

  // רוכב על קטנוע או אופניים: יושב על המושב, ידיים על הידיות גם כשהכידון מסתובב, ורגליים על הרצפה או הדוושות
  let pedal = 0, pedalV = 0;
  const rideSt = { seat: [0, 0, 0], foot: [[0, 0, 0, 0], [0, 0, 0, 0]], grip: [[0, 0, 0], [0, 0, 0]], lean: 0, steer: 0, bend: 0.1, knee: 0.1, down: 0 };
  function poseRider(dt) {
    const p = player.p, on = !!(drv && !drv.P.hide);
    p.riding = on;
    if (!on) {
      p.group.rotation.x = 0;
      return;
    }
    const real = RC && RC.group.visible, rd = drv.m.ride, bike = drv.type === 'bike';
    // דיווש לפי יחס העברה אמיתי, ורק כשנותנים כוח; בגלישה הרגליים נחות
    if (bike) {
      pedalV = G.lerp(pedalV, drv.v > 0.3 && (drv.thr === undefined || drv.thr > 0.05 || drv.v < 2) ? drv.v / (0.33 * 3) : 0, 1 - Math.exp(-5 * dt));
      pedal += pedalV * dt;
      if (drv.m.crank) {
        drv.m.crank.rotation.x = pedal;
        for (const q of drv.m.pedals) q.rotation.x = -pedal;
      }
    }
    p.group.rotation.y = drv.h;
    p.group.rotation.order = 'YXZ';
    p.group.rotation.z = drv.lean;
    p.group.rotation.x = drv.m.body.rotation.x;
    if (real && rd) {
      // הדמות באותה מערכת צירים של הכלי: נשכבת יחד איתו
      p.group.position.set(drv.x, drv.m.body.position.y, drv.z);
      const R = rideSt, bar = drv.m.bar, a = bar.rotation.y, c = Math.cos(a), q = Math.sin(a), g = rd.grip;
      R.seat = rd.hip;
      R.bend = rd.bend + (bike ? 0.12 : 0.2) * G.clamp(Math.abs(drv.v) / drv.P.max, 0, 1);
      R.knee = rd.knee;
      R.lean = drv.lean;
      R.steer = a;
      // עומדים: רגל שמאל יורדת לקרקע
      R.down = G.lerp(R.down, Math.abs(drv.v) < 0.4 && !drv.auto ? 1 : 0, 1 - Math.exp(-6 * dt));
      for (let i = 0; i < 2; i++) {
        const sx = i ? -g[0] : g[0], F = R.foot[i], H = R.grip[i], sg = i ? -1 : 1;
        H[0] = bar.position.x + sx * c + g[2] * q;
        H[1] = bar.position.y + g[1];
        H[2] = bar.position.z - sx * q + g[2] * c;
        if (bike) {
          const t = pedal + (i ? Math.PI : 0);
          F[0] = sg * 0.135;
          F[1] = 0.32 - Math.cos(t) * 0.155 + 0.012;
          F[2] = -0.05 - Math.sin(t) * 0.155;
          F[3] = 0.16 - 0.20 * Math.cos(t) + 0.12 * Math.sin(t);
        } else {
          F[0] = sg * rd.floor[0];
          F[1] = rd.floor[1];
          F[2] = rd.floor[2];
          F[3] = 0;
        }
        if (!i && R.down > 0.01) {
          const k = R.down * R.down * (3 - 2 * R.down);
          F[0] = G.lerp(F[0], 0.27, k);
          F[1] = G.lerp(F[1], 0.02, k) + Math.sin(k * Math.PI) * 0.06;
          F[2] = G.lerp(F[2], bike ? -0.02 : 0.06, k);
          F[3] = G.lerp(F[3], bike ? 0.5 : 0.22, k);
        }
      }
      return;
    }
    // הדמות הקלאסית או גוף הקהל: המושב זז הצידה סביב נקודת המגע עם הכביש
    const seatY = realOnSet() && CROWD ? drv.P.seat - 0.49 : drv.P.seat - 0.88, sl = -Math.sin(drv.lean) * seatY;
    p.group.position.set(drv.x + Math.cos(drv.h) * sl - Math.sin(drv.h) * 0.2, Math.cos(drv.lean) * seatY, drv.z - Math.sin(drv.h) * sl - Math.cos(drv.h) * 0.2);
    p.legL.rotation.x = p.legR.rotation.x = -1.35;
    if (bike) {
      p.legL.rotation.x = -1.0 - Math.sin(pedal) * 0.4;
      p.legR.rotation.x = -1.0 + Math.sin(pedal) * 0.4;
    }
    p.armL.rotation.x = p.armR.rotation.x = -1.1;
    p.armL.rotation.z = 0.12;
    p.armR.rotation.z = -0.12;
    p.torso.rotation.y = 0;
  }

  // ================= לולאה =================
  let last = performance.now(), clock = 0, mmT = 0, windT = 0;
  let qMode = null;
  function frame(now) {
    requestAnimationFrame(frame);
    if (renderer.gpuBusy && renderer.gpuBusy()) return; // js/engine.js
    const raw = now - last;
    // ההגדרה יכולה להשתנות מהתפריט או מטעינת שמירה
    if ((S.settings.quality || 'auto') !== qMode) perf.setMode((qMode = S.settings.quality || 'auto'));
    perf.frame(raw, (mode === 'play' || mode === 'ball') && !document.hidden);
    const dt = Math.max(0, Math.min(0.05, raw / 1000));
    last = now;
    tick(dt);
    if (renderer.gpuMark) renderer.gpuMark();
  }
  const pst = {};
  player.p.look3 = { x: 0, y: 1.7, z: 0 };
  function tick(dt) {
    clock += dt;
    renderer.buildSpent = renderer.geoSpent = 0;
    if (mode === 'play') updatePlay(dt, clock);
    else if (mode === 'ball') FB.update(dt);
    if ((rescueT += dt) > 1) {
      rescueT = 0;
      if (rescue(false)) toast('יצאתם החוצה — הייתם בתוך מבנה');
    }
    A.kolTick(dt);
    animDt = dt;
    tfTick(dt);
    updateNPCs(mode === 'play' || mode === 'title' ? dt : 0, clock);
    updateWalkers(mode === 'play' || mode === 'title' ? dt : 0);
    updateCrowd(mode === 'play' || mode === 'title' ? dt : 0);
    if (TR && (mode === 'play' || mode === 'title')) TR.update(dt, { px: drv ? drv.x : player.x, pz: drv ? drv.z : player.z, driving: !!drv, vx: camera === camP ? _fw.x : undefined, vz: _fw.z, vehicles: CROWD ? CROWD.withCrossing(vehicles) : vehicles });
    if (BUS && mode === 'play') BUS.after(dt);
    M.visuals(dt, clock);

    // שחקן וטנק
    const pb = G.animatePerson(player.p, player.phase, player.moving ? 1 : 0);
    // גובה הקרקע מתחת לשחקן (גשרים, גבעת התצפית)
    const gT = W.groundY && !drv ? W.groundY(player.x, player.z) : 0;
    player.gy = Math.abs(gT - (player.gy || 0)) > 3 ? gT : G.lerp(player.gy || 0, gT, 1 - Math.exp(-16 * dt));
    player.p.group.position.set(player.x, pb + player.jy + player.gy, player.z);
    player.p.group.rotation.y = player.rot;
    if (player.sit) sitPose(player.p);
    for (const v of vehicles) {
      v.m.group.position.set(v.x, 0, v.z);
      v.m.group.rotation.y = v.h;
      G.FEEL.step(v, dt, W, v === drv);
      const f = v.feel, B = v.m.body;
      B.rotation.z = v.lean + (f ? f.r : 0);
      B.rotation.x = f ? f.p : 0;
      B.position.y = f ? f.y + (v.P.hide ? 0 : Math.abs(f.p) * 0.3) : 0;
      if (v.m.steerW) for (const w of v.m.steerW) w.rotation.y = v === drv ? (v.steer || 0) * (0.5 - 0.32 * G.clamp(Math.abs(v.v) / v.P.max, 0, 1)) : 0;
      if (v.m.tailMat) v.m.tailMat.color.setHex(v === drv && v.brkIn ? 0xff3a2a : lastNight > 0.3 ? 0xb51d17 : 0x7d1411);
      if (v.m.animate && Math.hypot(v.x - player.x, v.z - player.z) < 90) v.m.animate(dt, v.v, Math.max(0, lastNight));
    }
    poseRider(dt);
    const ph3 = player.p.look3;
    ph3.x = player.x;
    ph3.y = (player.sit ? 1.25 : 1.72 + player.jy) + player.gy;
    ph3.z = player.z;
    if (RC && RC.group.visible) {
      const riding = !!(drv && !drv.P.hide), who = speakerNow();
      if (!riding) player.p.group.position.y = player.jy + player.gy;
      // המבט: אל מי שמדברים איתו, אחרת לכיוון שאליו מסתכלת המצלמה
      const ly = dlg ? null : G.wrapAngle(tp.yaw - (drv ? drv.h : player.rot));
      if (dlg && !dlg.npc.phone) lookP.x = dlg.npc.x, lookP.y = 1.68, lookP.z = dlg.npc.z;
      else lookP.x = player.x + Math.sin(tp.yaw) * 8, lookP.y = 1.72 + player.gy - Math.max(0, tp.pitch - 0.25) * 4, lookP.z = player.z + Math.cos(tp.yaw) * 8;
      pst.moving = player.moving && mode === 'play';
      pst.jy = player.jy;
      pst.sit = !!player.sit;
      pst.ride = riding ? rideSt : null;
      pst.talk = who === 'player' && !drv;
      pst.listen = who === 'npc';
      pst.look = dlg || (isThird() && ly !== null && Math.abs(ly) < 1.7) ? lookP : null;
      if (player.p.group.visible) RC.update(dt, pst);
    }
    if (LIFE && (mode === 'play' || mode === 'title')) {
      lifeO.x = drv ? drv.x : player.x;
      lifeO.z = drv ? drv.z : player.z;
      lifeO.v = drv ? drv.v : 0;
      lifeO.h = drv ? drv.h : player.rot;
      lifeO.driving = !!drv;
      lifeO.hour = mode === 'title' ? 18.9 : S.time;
      lifeO.rain = rainAmt();
      lifeO.cam = camera;
      LIFE.update(dt, clock, lifeO);
    }
    if (PPL) PPL.update(mode === 'play' || mode === 'title' ? dt : 0, isThird() ? camP.position : player, _fw.x, _fw.z, realOnSet() && isThird());
    if (CROWD) CROWD.draw(mode === 'play' || mode === 'title' ? dt : 0, !realOnSet());
    loadNextRC();
    // רוח בעצים (חזקה יותר בגשם), ציפורים ביום, אבק מהגלגלים
    const rainNow = rainAmt();
    windT += dt * (1 + rainNow * 1.5);
    if (G.NAT) G.NAT.wind.value = windT;
    if (CR && (mode === 'play' || mode === 'title')) {
      crO.x = drv ? drv.x : player.x;
      crO.z = drv ? drv.z : player.z;
      crO.v = drv ? drv.v : 0;
      crO.ride = !!drv;
      crO.box = drv && drv.P.hide && isFirst() ? drv.P.len * 0.75 + 0.8 : 0;
      crO.run = !drv && player.moving && player.spd > 3.5;
      crO.day = lastNight < 0.4 && rainNow < 0.3;
      CR.update(dt, clock, crO);
    }
    if (SKID) SKID.update(dt, mode === 'play' ? drv : null, camP, TR, Math.max(0, lastNight), rainNow, (k, side, bus) => {
      A.whoosh(k, bus);
      G.FEEL.kick(drv, 0, 0, side * 0.35 * k * (bus ? 1.6 : 1));
    });
    if (FX) FX.update(dt, clock, { cx: camTarget.x, cz: camTarget.z, day: lastNight < 0.3 && rainNow < 0.3, drv: mode === 'play' ? drv : null, night: Math.max(0, lastNight), wet: G.STREET ? G.STREET.U.uWet.value : 0, cars: TR && TR.cars });

    // סמנים
    const target = mode === 'play' ? gpsTarget() : null;
    navMark.visible = !!target;
    if (target) {
      navMark.position.set(target.x, (target.r ? 7 : 3.9) + Math.sin(clock * 2.5) * 0.25, target.z);
      navCone.rotation.y = clock * 1.5;
      const dd = Math.hypot(target.x - player.x, target.z - player.z);
      navMark.scale.setScalar(isThird() ? G.clamp(dd / 18, 1, 4) : 1.4);
    }
    arrow.visible = !!target && !isThird();
    if (target) {
      const fx = drv ? drv.x : player.x, fz = drv ? drv.z : player.z;
      arrow.position.set(fx, 0, fz);
      arrow.rotation.y = Math.atan2(target.x - fx, target.z - fz);
      arrowMesh.position.z = drv ? 3.6 : 2.2;
    }
    ring.visible = !!(cur && cur.x !== undefined && mode === 'play');
    if (ring.visible) {
      ring.position.set(cur.x, 0.08, cur.z);
      ring.scale.setScalar(1 + Math.sin(clock * 5) * 0.08);
    }

    fpBody();
    if (isThird() !== lastPixMode) resize();
    if (mode !== 'play' && document.pointerLockElement) document.exitPointerLock();
    if (isThird()) {
      camera = camP;
      followThird(dt);
      blendCam(dt);
      updateCam();
    } else {
      camera = camO;
      if (mode === 'title' && !(peek > 0)) titleCam(dt);
      else followCam(dt);
      updateCam();
      camO.position.copy(camTarget).add(CAM_OFF);
      camO.lookAt(camTarget);
    }
    sky.visible = camera === camP;
    updateEnv(dt);
    updateFades(dt);
    updateSound(dt);
    if (mode !== 'title') {
      updateHUD();
      mmT -= dt;
      if (mmT <= 0) {
        mmT = 0.08;
        drawMinimap();
      }
    }
    renderFrame();
  }
  requestAnimationFrame(frame);

  // חיבור לבדיקות אוטומטיות בלבד (מופעל רק כשדף הבדיקה מגדיר G.debug)
  if (G.debug)
    G.dbg = {
      get S() { return S; }, get mode() { return mode; }, get dlg() { return dlg; },
      get M() { return M; }, get cur() { return cur; }, get drv() { return drv; }, tp, W, vehicles, enterVehicle, get TR() { return TR; }, get EV() { return EV; }, get CL() { return CL; }, get FB() { return FB; }, get MZ() { return MZ; }, get BUS() { return BUS; }, get SHOP() { return SHOP; }, get PPL() { return PPL; }, get RC() { return RC; }, CR, CROWD, LIFE, get camera() { return camera; }, npcs, walkers, rcWalkers, get PS() { return PS; },
      player, van, npcById, keys, EXITS, gps, post, perf, get Q() { return Q; }, FX, SKID, sunRig, lampRig, addJoy, tick, interact, addVehicle, enterVan, exitVan, horn, radio, SND, pauseGame, resumeGame, wrapTefillin, startTefillin, dialogChoose, dialogAdvance, startPlay, startMission,
    };

  try {
    if (sessionStorage.getItem('shluchim-autoplay')) {
      sessionStorage.removeItem('shluchim-autoplay');
      startPlay();
    }
  } catch (e) {}
})();
