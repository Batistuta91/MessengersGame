// השתקפות הרחוב האמיתי: מדי כמה מטרים מצלמים את הסביבה של השחקן לחמש תמונות קטנות (תמונה אחת בכל פריים),
// מאחדים אותן לפנורמה אחת, וכל הרכבים משקפים אותה (envAt ב־js/street.js). המעבר לפנורמה חדשה הדרגתי.
(function () {
  'use strict';
  const G = window.G, T = THREE;
  // o: { renderer, scene, type, format, touch }
  G.makeEnv = function (o) {
    const R = o.renderer, U = G.STREET && G.STREET.U;
    if (!U || !U.uEnv) return null;
    const FS = o.touch ? 128 : 256, PW = o.touch ? 512 : 1024, PH = PW / 4;
    // אותו מבנה כמו יעד הציור הראשי — כך השיידרים של העיר משותפים ולא נבנים שוב
    const face = () => {
      const d = new T.DepthTexture(FS, FS);
      d.type = T.UnsignedIntType;
      return new T.WebGLRenderTarget(FS, FS, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthTexture: d, depthBuffer: true, type: o.type, format: o.format });
    };
    let F = null;
    const pano = new T.WebGLRenderTarget(PW, PH, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, generateMipmaps: true, depthBuffer: false, type: T.HalfFloatType });
    U.uEnv.value = pano.texture;
    U.uEnv.rt = true;
    const cam = new T.PerspectiveCamera(90, 1, 3.2, o.touch ? 160 : 320), un = { k: { value: 1 } };
    for (let i = 0; i < 5; i++) un['t' + i] = { value: null, rt: true };
    const mat = new T.ShaderMaterial({
      uniforms: un, depthTest: false, depthWrite: false, transparent: true,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `uniform sampler2D t0, t1, t2, t3, t4; uniform float k; varying vec2 vUv;
        void main() {
          float az = (vUv.x - 0.5) * 6.2831853, el = mix(-0.35, 1.5707963, vUv.y), ce = cos(el);
          vec3 d = vec3(ce * sin(az), sin(el), ce * cos(az));
          vec2 lo = vec2(0.003), hi = vec2(0.997);
          vec3 a = texture2D(t0, clamp(0.5 + 0.5 * vec2(-d.x, d.y) / max(d.z, 0.001), lo, hi)).rgb;
          vec3 b = texture2D(t1, clamp(0.5 + 0.5 * vec2(d.z, d.y) / max(d.x, 0.001), lo, hi)).rgb;
          vec3 c = texture2D(t2, clamp(0.5 + 0.5 * vec2(d.x, d.y) / max(-d.z, 0.001), lo, hi)).rgb;
          vec3 e = texture2D(t3, clamp(0.5 + 0.5 * vec2(-d.z, d.y) / max(-d.x, 0.001), lo, hi)).rgb;
          vec3 u = texture2D(t4, clamp(0.5 + 0.5 * vec2(d.x, d.z) / max(d.y, 0.001), lo, hi)).rgb;
          vec3 s = abs(d.z) > abs(d.x) ? (d.z > 0.0 ? a : c) : (d.x > 0.0 ? b : e);
          s = d.y > max(abs(d.x), abs(d.z)) ? u : s;
          gl_FragColor = vec4(min(s, vec3(3.0)), k);
        }`,
    });
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat), ps = new T.Scene(), pc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad.frustumCulled = false;
    ps.add(quad);
    const C = new T.Vector3(1e9, 0, 0), C0 = new T.Vector3(), nowC = U.uEnvC.value;
    let step = -1, fade = 0, n = 0, last = -1e9, hour = -99, wait = 0;
    const DIR = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 1, 0]];
    return {
      pano,
      get done() { return nowC.w > 0.5 && step < 0 && !fade; },
      // p: מיקום; h: שעה; dist: כל כמה מטרים מצלמים מחדש; shadows: מפות הצל (לא מתעדכנות בצילום)
      update(p, h, dist, shadows) {
        n++;
        if (step < 0 && !fade) {
          const t = performance.now(), dx = p.x - C.x, dz = p.z - C.z;
          if (dx * dx + dz * dz > dist * dist || Math.abs(h - hour) > 0.25 || t - last > (o.touch ? 30000 : 12000)) {
            if (!F) F = DIR.map(face);
            C.set(p.x, 1.4, p.z);
            hour = h;
            last = t;
            step = 0;
          }
        }
        if (step >= 0) {
          if (o.touch && ++wait % 5) return;
          const d = DIR[step], su = shadows.map((s) => s.needsUpdate);
          cam.up.set(0, d[1] ? 0 : 1, d[1] ? 1 : 0);
          cam.position.copy(C);
          cam.lookAt(C.x + d[0], C.y + d[1], C.z + d[2]);
          cam.updateMatrixWorld();
          shadows.forEach((s) => (s.needsUpdate = false));
          R.setRenderTarget(F[step]);
          R.render(o.scene, cam);
          R.setRenderTarget(null);
          shadows.forEach((s, i) => (s.needsUpdate = su[i]));
          if (++step < 5) return;
          step = -1;
          fade = nowC.w > 0.5 ? 1 : 24;
          C0.copy(nowC);
          for (let i = 0; i < 5; i++) un['t' + i].value = F[i].texture;
          return;
        }
        if (!fade) return;
        // מיזוג הדרגתי: כל פריים מוסיף עוד מהפנורמה החדשה
        const N = 24, k = 1 / (N + 1 - fade), ac = R.autoClear;
        un.k.value = k;
        mat.sync();
        R.autoClear = false;
        R.setRenderTarget(pano);
        R.render(ps, pc);
        R.setRenderTarget(null);
        R.autoClear = ac;
        const m = fade / N;
        if (nowC.w < 0.5) nowC.set(C.x, C.y, C.z, 1);
        else nowC.set(G.lerp(C0.x, C.x, m), C.y, G.lerp(C0.z, C.z, m), 1);
        fade = fade >= N ? 0 : fade + 1;
      },
    };
  };
})();
