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
    b.createRenderPipeline = function (ro, promises) {
      if (promises || ro.material.syncPipe) return make.call(this, ro, promises);
      const bag = [];
      make.call(this, ro, bag);
      const d = this.get(ro.pipeline);
      if (!bag.length || d.pipeline) return;
      d.error = true; // המנוע מדלג על ציור כל עוד הדגל דלוק
      r.pending++;
      bag[0].then(() => {
        r.pending--;
        if (d.pipeline) d.error = false;
      });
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
      draw.call(r, o, m, s, c, ln, gr, cc, pass);
    };
    if (r._handleObjectFunction === draw) r._handleObjectFunction = slow;
    r._renderObjectDirect = slow;
  }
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
      const lost = r.onDeviceLost;
      r.onDeviceLost = function (i) {
        lost.call(r, i);
        window.dispatchEvent(new ErrorEvent('error', { message: 'Graphics device lost (graphics memory) - reload the page (F5)' }));
      };
    });
    return r;
  };
})();
