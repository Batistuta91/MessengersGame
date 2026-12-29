// גשר בין קוד המשחק (שנכתב ל־three r149) לבין המנוע החדש: three r188 עם WebGPURenderer.
// נטען מיד אחרי lib/three-webgpu.min.js. במחשב בלי WebGPU המנוע עובר לבד ל־WebGL2 עם אותם חומרים.
(function () {
  'use strict';
  const T = THREE, G = (window.G = window.G || {});
  // הצבעים במשחק נבחרו בלי ניהול צבע — נשארים כך
  T.ColorManagement.enabled = false;
  T.WebGLRenderTarget = T.RenderTarget;
  // r149 הכפיל כל אור ב־PI לפני החומר; המנוע החדש לא
  const scaled = (C) => {
    if (!C) return;
    const up = C.prototype.update;
    C.prototype.update = function (f) {
      up.call(this, f);
      if (this.color && this.color.multiplyScalar) this.color.multiplyScalar(Math.PI);
      if (this.groundColorNode) this.groundColorNode.value.multiplyScalar(Math.PI);
    };
  };
  scaled(T.AnalyticLightNode);
  // מופעים (InstancedMesh): במנוע הישן לא סוננו לפי שדה הראייה אלא אם ביקשו; הכדור החוסם מחושב פעם אחת בלבד
  const IM = T.InstancedMesh;
  T.InstancedMesh = class InstancedMesh extends IM {
    constructor(g, m, n) {
      super(g, m, n);
      this.frustumCulled = false;
    }
  };
  // יעד בלי אלפא (rg11b10): השיידר עדיין מחזיר ארבעה ערכים, כי הערבוב השקוף קורא את האלפא
  const got = T.NodeBuilder.prototype.getOutputType;
  T.NodeBuilder.prototype.getOutputType = function (i) {
    const t = got.call(this, i);
    return t === 'vec3' ? 'vec4' : t;
  };
  if (!T.ShaderChunk) T.ShaderChunk = new Proxy({}, { get: (o, k) => (k in o ? o[k] : ''), set: (o, k, v) => ((o[k] = v), true) });
  if (!T.ShaderLib) T.ShaderLib = {};
  // כרטיס המסך מכין את השיידרים ברקע: מה שעוד לא מוכן פשוט לא מצויר, והמשחק לא נתקע
  function background(r) {
    const b = r.backend, make = b.createRenderPipeline;
    r.pending = 0;
    r.warming = null; // רשימה: שלב של עיבוד תמונה שמכינים מראש ברקע (warm ב־js/game.js), גם אם הוא מסומן syncPipe
    b.createRenderPipeline = function (ro, promises) {
      if (promises || (ro.material.syncPipe && !r.warming)) return make.call(this, ro, promises);
      const bag = [];
      make.call(this, ro, bag);
      const d = this.get(ro.pipeline);
      if (!bag.length || d.pipeline) return;
      d.error = true; // המנוע מדלג על ציור כל עוד הדגל דלוק
      r.pending++;
      const ob = ro.object;
      ob._wait = (ob._wait || 0) + 1; // החלק הזה עוד לא מצויר (js/realchar.js, ready)
      bag[0].then(() => {
        r.pending--;
        ob._wait--;
        if (d.pipeline) d.error = false;
      });
      if (r.warming) r.warming.push(bag[0]);
    };
    // שיידר משותף לכמה חלקים נספר ב־_wait רק אצל הראשון. _skip: החלק הזה לא צויר בפעם האחרונה, כי השיידר שלו עוד לא מוכן
    const P = r._pipelines, ready = P && P.isReady;
    if (ready) P.isReady = function (ro) {
      const ok = ready.call(this, ro) && !b.get(ro.pipeline).error;
      if (!ro.material.isShadowPassMaterial) ro.object._skip = !ok;
      return ok;
    };
  }
  // לא שולחים לכרטיס המסך יותר משתי תמונות מראש. בלי זה, כשהכרטיס איטי מהמעבד, התור מתארך עד שליש שנייה:
  // ההיגוי מגיב באיחור, ופעם בשנייה־שתיים הדפדפן עוצר הכול כדי לרוקן אותו. js/game.js מדלג על פריים כש־gpuBusy.
  function pace(r) {
    const Q = r.backend.device.queue, wait = [];
    r.gpuBusy = () => {
      // תשובה שלא הגיעה אחרי שנייה (לשונית רדומה, התקן שאבד) לא תוקעת את המשחק
      while (wait.length && performance.now() - wait[0].t > 1000) wait.shift();
      return wait.length >= 2;
    };
    r.gpuMark = () => {
      const w = { t: performance.now() }, done = () => { const i = wait.indexOf(w); if (i >= 0) wait.splice(i, 1); };
      wait.push(w);
      Q.onSubmittedWorkDone().then(done, done);
    };
  }
  // אותם שיידרים לכל המצלמות. המנוע בונה סט נפרד למבט המלמעלה (מסך הפתיחה) ולמבט הרגיל, וכך כל העיר
  // נבנתה פעמיים והמשחק קפא בלחיצה על ״שחקו״. אצלנו ההבדל ביניהן ממילא נבדק בזמן ריצה (isOrtho ב־js/glsl.js).
  const persp = new T.PerspectiveCamera();
  function shareCameras(r) {
    const C = r._renderContexts, D = r._nodes;
    if (!C || !D || !D._createNodeBuilder) return;
    const get = C.get;
    C.get = function (...a) {
      const c = get.apply(this, a);
      if (c && typeof c.buildKey === 'string') c.buildKey = c.buildKey.replace('-orthographic', '-perspective');
      return c;
    };
    const mk = D._createNodeBuilder;
    D._createNodeBuilder = function (...a) {
      const b = mk.apply(this, a);
      if (b.camera && b.camera.isOrthographicCamera) b.camera = persp;
      const build = b.build;
      b.build = function (...q) {
        const t = performance.now(), v = build.apply(this, q);
        r.buildSpent += performance.now() - t;
        return v;
      };
      return b;
    };
    // תוך כדי משחק בונים שיידרים רק בתקציב קטן לכל פריים; מה שלא נכנס מחכה לפריים הבא, במקום קפיצה של חצי שנייה
    // כשנטענת דמות חדשה. js/game.js מאפס את buildSpent בכל פריים וקובע את buildLimit.
    r.buildSpent = 0;
    r.buildLimit = Infinity;
    // וגם העלאת צורות חדשות לכרטיס המסך בתקציב: בכניסה למשחק נחשף רחוב שלם בבת אחת, ומאות חוצצים בפריים אחד הם קפיצה
    r.geoSpent = 0;
    const sent = new WeakSet();
    const draw = r._renderObjectDirect, keys = [], keysO = [];
    const isNew = (o, m, ln, pass) => {
      const src = r._currentSourceMaterial, k = src ? keysO : keys;
      k[0] = o;
      k[1] = m;
      k[2] = r._currentRenderContext;
      k[3] = ln;
      if (src) k[4] = src;
      return r._objects.getChainMap(pass).get(k) === undefined;
    };
    const slow = function (o, m, s, c, ln, gr, cc, pass) {
      if (r.buildSpent > r.buildLimit && !m.syncPipe && !m.isShadowPassMaterial && !m.isNodeMaterial && isNew(o, m, ln, pass)) return;
      if (!sent.has(o.geometry)) {
        // (צל לא מדלגים: מפת הצל הרחוקה נשמרת, וצל חסר היה נשאר חסר)
        if (r.geoSpent >= 12 && r.buildLimit !== Infinity && !m.syncPipe && !m.isShadowPassMaterial && !m.isNodeMaterial) return;
        sent.add(o.geometry);
        r.geoSpent++;
      }
      draw.call(r, o, m, s, c, ln, gr, cc, pass);
      if (!m.isShadowPassMaterial) o._drawn = true;
    };
    if (r._handleObjectFunction === draw) r._handleObjectFunction = slow;
    r._renderObjectDirect = slow;
  }
  // המנוע בודק לכל עצם, בכל ציור, כארבעים שדות של החומר. חומר משותף למאות עצמים, אז בודקים אותו פעם אחת בתמונה,
  // ולכל עצם רק משווים מספר גרסה. (חומר הצל מוחלף מעצם לעצם — נשאר בבדיקה המלאה)
  const FIELDS = ['transparent', 'blending', 'premultipliedAlpha', 'blendSrc', 'blendDst', 'blendEquation', 'blendSrcAlpha', 'blendDstAlpha', 'blendEquationAlpha', 'colorWrite', 'depthWrite', 'depthTest', 'depthFunc', 'stencilWrite', 'stencilFunc', 'stencilFail', 'stencilZFail', 'stencilZPass', 'stencilFuncMask', 'stencilWriteMask', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'alphaToCoverage', 'wireframe'];
  function stateOnce(r) {
    const b = r.backend, full = b.needsRenderUpdate, marks = new WeakMap(), seen = new WeakMap();
    if (!full) return;
    b.needsRenderUpdate = function (ro) {
      const m = ro.material;
      if (m.isShadowPassMaterial || m.isNodeMaterial) return full.call(this, ro);
      const f = r._nodes.nodeFrame.frameId;
      let k = marks.get(m);
      if (!k) marks.set(m, (k = { f: -1, n: 0, v: FIELDS.map(() => undefined) }));
      if (k.f !== f || k.ver !== m.version) {
        k.f = f;
        let ch = k.ver !== m.version;
        k.ver = m.version;
        for (let i = 0; i < FIELDS.length; i++) if (k.v[i] !== m[FIELDS[i]]) {
          k.v[i] = m[FIELDS[i]];
          ch = true;
        }
        if (ch) k.n++;
      }
      let q = seen.get(ro);
      if (q && q.m === m && q.n === k.n && q.s === m.side && q.g === ro.geometryVersion && q.c === ro.clippingContextCacheKey) return false;
      if (!q) seen.set(ro, (q = {}));
      q.m = m;
      q.n = k.n;
      q.s = m.side;
      q.g = ro.geometryVersion;
      q.c = ro.clippingContextCacheKey;
      return full.call(this, ro);
    };
  }
  // קבוצה שלמה (אריח עיר) מחוץ לשדה הראייה נפסלת בבדיקה אחת. userData.cull: כדור שמקיף את הכול (js/city.js, cullGroup)
  function groupCull(r) {
    const D = r.drawingPipeline;
    if (!D || !D.project || !D._frustum) return;
    const base = D.project;
    D.project = function (o, a, b, c, d) {
      const q = o.isGroup && o.userData.cull;
      if (q && o.userData.cullN === o.children.length && !D._frustum.intersectsSphere(q)) return;
      return base.call(this, o, a, b, c, d);
    };
  }
  // עדכון מטריצות פעם אחת בתמונה: מדלגים על מה שמוסתר, ולא מחשבים מחדש עצם שלא זז.
  // עצם שחוזר להיראות מעודכן במלואו עם כל הילדים שלו
  const baseUMW = T.Object3D.prototype.updateMatrixWorld;
  function walk(o, force) {
    if (!o.visible) {
      o._hid = true;
      return;
    }
    if (o._hid) {
      o._hid = false;
      force = true;
    }
    if (o.updateMatrixWorld !== baseUMW) return o.updateMatrixWorld(force);
    if (o.matrixAutoUpdate) {
      if (o._par !== o.parent) {
        o._par = o.parent;
        force = true;
      }
      const p = o.position, q = o.quaternion, s = o.scale, m = o._was;
      if (!m) {
        o._was = new Float64Array([p.x, p.y, p.z, q._x, q._y, q._z, q._w, s.x, s.y, s.z]);
        o.updateMatrix();
      } else if (m[0] !== p.x || m[1] !== p.y || m[2] !== p.z || m[3] !== q._x || m[4] !== q._y || m[5] !== q._z || m[6] !== q._w || m[7] !== s.x || m[8] !== s.y || m[9] !== s.z) {
        m[0] = p.x; m[1] = p.y; m[2] = p.z; m[3] = q._x; m[4] = q._y; m[5] = q._z; m[6] = q._w; m[7] = s.x; m[8] = s.y; m[9] = s.z;
        o.updateMatrix();
      }
    }
    if (o.matrixWorldNeedsUpdate || force) {
      if (o.matrixWorldAutoUpdate) {
        if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
        else o.matrixWorld.copy(o.matrix);
      }
      o.matrixWorldNeedsUpdate = false;
      force = true;
    }
    const C = o.children;
    for (let i = 0, n = C.length; i < n; i++) walk(C[i], force);
  }
  // js/game.js קורא לזה בתחילת כל תמונה, והמנוע לא עובר שוב על כל הסצנה בכל ציור (מראות, מסך)
  G.updateScene = (scene) => {
    scene.matrixWorldAutoUpdate = false;
    walk(scene, false);
  };
  G.makeRenderer = function (canvas) {
    const r = new T.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: /[?&]gl=1/.test(location.search) });
    r.outputColorSpace = T.LinearSRGBColorSpace;
    r.toneMapping = T.NoToneMapping;
    r.ready = false;
    r.initP = r.init().then(() => {
      r.ready = true;
      r.isGPU = !!r.backend.isWebGPUBackend;
      if (r.isGPU) background(r);
      shareCameras(r);
      if (r.isGPU) pace(r);
      groupCull(r);
      if (r.isGPU) stateOnce(r);
      const lost = r.onDeviceLost;
      r.onDeviceLost = function (i) {
        lost.call(r, i);
        window.dispatchEvent(new ErrorEvent('error', { message: 'Graphics device lost (graphics memory) - reload the page (F5)' }));
      };
    });
    return r;
  };
})();
