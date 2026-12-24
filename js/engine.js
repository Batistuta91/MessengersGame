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
  // שיידר ישן שעוד לא הועבר: לא מצויר (ולא מפיל את המשחק)
  T.ShaderMaterial = class LegacyShaderMaterial extends T.MeshBasicNodeMaterial {
    constructor(p) {
      const { uniforms, vertexShader, fragmentShader, ...rest } = p || {};
      super();
      for (const k in rest) if (k in this) this[k] = rest[k];
      this.uniforms = uniforms || {};
      this.legacy = true;
      this.visible = false;
    }
  };
  if (!T.ShaderChunk) T.ShaderChunk = new Proxy({}, { get: (o, k) => (k in o ? o[k] : ''), set: (o, k, v) => ((o[k] = v), true) });
  if (!T.ShaderLib) T.ShaderLib = {};
  G.makeRenderer = function (canvas) {
    const r = new T.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: /[?&]gl=1/.test(location.search) });
    r.outputColorSpace = T.LinearSRGBColorSpace;
    r.toneMapping = T.NoToneMapping;
    r.ready = false;
    r.initP = r.init().then(() => {
      r.ready = true;
      r.isGPU = !!r.backend.isWebGPUBackend;
    });
    return r;
  };
})();
