// מתרגם GLSL ← TSL: השיידרים של המשחק כתובים ב־GLSL (onBeforeCompile ו־ShaderMaterial).
// המנוע החדש לא מריץ GLSL, אז הקובץ מנתח אותם ובונה מהם צמתים של three (TSL) — אותו קוד עובד ב־WebGPU וגם ב־WebGL2.
(function () {
  'use strict';
  const G = (window.G = window.G || {}), T = THREE, N = T.TSL;

  // ================= קדם־מעבד =================
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '');
  function pre(src, defs) {
    const out = [], stack = [], mac = new Map(), D = Object.assign({}, defs);
    const cond = (e) => {
      const js = e.replace(/defined\s*\(?\s*(\w+)\s*\)?/g, (m, k) => (k in D ? '1' : '0')).replace(/\b[A-Za-z_]\w*\b/g, (k) => (k in D ? D[k] || '1' : '0'));
      return !!Function('return (' + js + ')')();
    };
    const live = () => stack.every((s) => s.on);
    const expand = (l) => {
      for (const [k, m] of mac) {
        if (!l.includes(k)) continue;
        if (!m.a) l = l.replace(new RegExp('\\b' + k + '\\b', 'g'), m.b);
        else l = l.replace(new RegExp('\\b' + k + '\\(([^()]*)\\)', 'g'), (x, v) => { const p = v.split(','); let b = m.b; m.a.forEach((n, i) => (b = b.replace(new RegExp('\\b' + n + '\\b', 'g'), p[i].trim()))); return b; });
      }
      return l;
    };
    for (const line of strip(src).split('\n')) {
      const m = line.match(/^\s*#\s*(\w+)\s*(.*)$/);
      if (!m) { if (live()) out.push(expand(line)); continue; }
      const [, d, r] = m;
      if (d === 'ifdef') { const on = r.trim() in D; stack.push({ on, was: on }); }
      else if (d === 'ifndef') { const on = !(r.trim() in D); stack.push({ on, was: on }); }
      else if (d === 'if') { const on = live() && cond(r); stack.push({ on, was: on }); }
      else if (d === 'elif') { const s = stack[stack.length - 1]; s.on = !s.was && cond(r); s.was = s.was || s.on; }
      else if (d === 'else') { const s = stack[stack.length - 1]; s.on = !s.was; s.was = true; }
      else if (d === 'endif') stack.pop();
      else if (!live()) continue;
      else if (d === 'include') out.push('__inc_' + r.replace(/[<>\s]/g, '') + ';');
      else if (d === 'define') {
        const q = r.match(/^(\w+)(\(([^)]*)\))?\s*(.*)$/);
        if (q[1] === 'cameraPosition') continue; // תיקון ל־r149 שכבר לא נחוץ
        if (q[4].trim() || q[2]) mac.set(q[1], { a: q[2] ? q[3].split(',').map((x) => x.trim()) : null, b: q[4].trim() });
        D[q[1]] = q[4].trim() || '1';
      }
    }
    return out.join('\n');
  }

  // ================= מנתח =================
  const TYPES = new Set(['void', 'float', 'int', 'bool', 'vec2', 'vec3', 'vec4', 'ivec2', 'ivec3', 'ivec4', 'mat2', 'mat3', 'mat4', 'sampler2D']);
  const RE = /\s*(?:(\d+\.\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+)|(\d+)|([A-Za-z_]\w*)|(<<|>>|<=|>=|==|!=|&&|\|\||\+\+|--|\+=|-=|\*=|\/=|[-+*\/%<>=!&|^~?:;,.(){}\[\]]))/y;
  function lex(s) {
    const t = [];
    RE.lastIndex = 0;
    let at = 0;
    while (at < s.length) {
      RE.lastIndex = at;
      const m = RE.exec(s);
      if (!m) { if (/^\s*$/.test(s.slice(at))) break; throw new Error('GLSL lex: ' + s.slice(at, at + 40)); }
      at = RE.lastIndex;
      t.push(m[1] !== undefined ? { k: 'f', v: +m[1] } : m[2] !== undefined ? { k: 'i', v: +m[2] } : m[3] !== undefined ? { k: 'id', v: m[3] } : { k: 'p', v: m[4] });
    }
    return t;
  }
  const BIN = [['||'], ['&&'], ['|'], ['^'], ['&'], ['==', '!='], ['<', '>', '<=', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
  function parse(src) {
    const t = lex(src);
    let i = 0;
    const is = (v, o) => { const q = t[i + (o || 0)]; return !!q && q.k !== 'f' && q.k !== 'i' && q.v === v; };
    const eat = (v) => { if (!is(v)) throw new Error('GLSL: expected ' + v + ' near ' + t.slice(Math.max(0, i - 8), i + 6).map((q) => q.v).join(' ')); i++; };
    const opt = (v) => is(v) && (i++, true);
    const id = () => t[i++].v;
    const expr = () => { let e = asg(); while (opt(',')) e = ['seq', e, asg()]; return e; };
    const asg = () => {
      const l = tern();
      for (const o of ['=', '+=', '-=', '*=', '/=']) if (is(o)) { i++; return ['set', o, l, asg()]; }
      return l;
    };
    const tern = () => { const c = bin(0); if (!opt('?')) return c; const a = asg(); eat(':'); return ['sel', c, a, asg()]; };
    const bin = (l) => {
      if (l === BIN.length) return un();
      let a = bin(l + 1);
      for (;;) { const o = BIN[l].find((v) => is(v)); if (!o) return a; i++; a = ['bin', o, a, bin(l + 1)]; }
    };
    const un = () => { for (const o of ['-', '!', '+', '~']) if (is(o)) { i++; return ['un', o, un()]; } if (is('++') || is('--')) { const o = id(); return ['set', o === '++' ? '+=' : '-=', un(), ['int', 1]]; } return post(prim()); };
    const post = (e) => {
      for (;;) {
        if (opt('.')) e = ['mem', e, id()];
        else if (opt('[')) { e = ['idx', e, expr()]; eat(']'); }
        else if (is('++') || is('--')) e = ['set', id() === '++' ? '+=' : '-=', e, ['int', 1]];
        else return e;
      }
    };
    const prim = () => {
      const q = t[i++];
      if (!q) throw new Error('GLSL: unexpected end');
      if (q.k === 'f') return ['num', q.v];
      if (q.k === 'i') return ['int', q.v];
      if (q.v === '(') { const e = expr(); eat(')'); return e; }
      if (q.k !== 'id') throw new Error('GLSL: unexpected ' + q.v + ' near ' + t.slice(Math.max(0, i - 8), i + 6).map((z) => z.v).join(' '));
      if (q.v === 'true' || q.v === 'false') return ['bool', q.v === 'true'];
      if (opt('(')) { const a = []; if (!is(')')) do a.push(asg()); while (opt(',')); eat(')'); return ['call', q.v, a]; }
      return ['id', q.v];
    };
    const decl = (type) => { const v = []; do { const n = id(); let arr = null; if (opt('[')) { arr = expr(); eat(']'); } v.push([n, opt('=') ? asg() : null, arr]); } while (opt(',')); return ['decl', type, v]; };
    const block = () => { if (!opt('{')) return [stmt()]; const b = []; while (!opt('}')) b.push(stmt()); return b; };
    const stmt = () => {
      if (is('{')) return ['block', block()];
      if (opt(';')) return ['nop'];
      if (opt('if')) { eat('('); const c = expr(); eat(')'); const a = block(); return ['if', c, a, opt('else') ? block() : null]; }
      if (opt('for')) { eat('('); const a = stmt(), c = expr(); eat(';'); const s = expr(); eat(')'); return ['for', a, c, s, block()]; }
      if (opt('return')) { const e = is(';') ? null : expr(); eat(';'); return ['ret', e]; }
      if (opt('discard')) { eat(';'); return ['discard']; }
      if (opt('break')) { eat(';'); return ['break']; }
      if (opt('continue')) { eat(';'); return ['continue']; }
      opt('const');
      if (t[i].k === 'id' && t[i].v.startsWith('__inc_')) { const n = id().slice(6); eat(';'); return ['inc', n]; }
      if (t[i].k === 'id' && TYPES.has(t[i].v) && t[i + 1] && t[i + 1].k === 'id') { const d = decl(id()); eat(';'); return d; }
      const e = expr();
      eat(';');
      return ['ex', e];
    };
    const P = { fn: {}, uni: {}, att: {}, vary: {}, glob: [] };
    while (i < t.length) {
      if (opt(';')) continue;
      const flat = opt('flat');
      if (is('uniform') || is('attribute') || is('varying')) {
        const q = id(), type = id();
        for (const [n, , arr] of decl(type)[2]) (q === 'uniform' ? P.uni : q === 'attribute' ? P.att : P.vary)[n] = { type, arr, flat };
        eat(';');
        continue;
      }
      if (is('const')) { P.glob.push(stmt()); continue; }
      const type = id(), name = id();
      eat('(');
      const args = [];
      if (!is(')')) do { let m = 'in'; if (is('in') || is('out') || is('inout')) m = id(); const ty = id(); args.push([m, ty, id()]); } while (opt(','));
      eat(')');
      P.fn[name] = { type, args, body: block() };
    }
    return P;
  }

  // ================= ערכים משותפים (uniforms) =================
  // כל { value } מקבל צומת אחד. הערך נקרא מחדש פעם אחת לכל ציור מסך, גם אם הוחלף האובייקט עצמו
  let hid = 0;
  const ids = new WeakMap(), nodes = new WeakMap();
  const idOf = (h) => ids.get(h) || (ids.set(h, ++hid), hid);
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;
  const fresh = { float: () => 0, int: () => 0, vec2: () => new T.Vector2(), vec3: () => new T.Vector3(), vec4: () => new T.Vector4(), mat3: () => new T.Matrix3(), mat4: () => new T.Matrix4() };
  const copy = (dst, v) => {
    if (typeof v === 'number') return v;
    if (v.isColor) return dst.set(v.r, v.g, v.b);
    if (v.length !== undefined && !v.isVector2 && !v.isVector3 && !v.isVector4) return dst.fromArray(v);
    return dst.copy(v);
  };
  function uniNode(h, type) {
    let q = nodes.get(h);
    if (q) return q;
    if (type === 'sampler2D') {
      q = N.texture(h.value || blank);
      q.holder = h;
    } else {
      const v = fresh[type]();
      q = N.uniform(copy(v, h.value), type === 'int' ? 'int' : undefined).setGroup(N.renderGroup).onRenderUpdate((f, self) => { const w = copy(self.value, h.value); if (typeof w === 'number') self.value = w; });
    }
    nodes.set(h, q);
    return q;
  }
  // טקסטורה שהוחלפה אחרי שהחומר כבר נבנה
  const swap = (h) => { const q = nodes.get(h); if (q && h.value && q.value !== h.value) q.value = h.value; };
  const arrNode = (h, type) => { let q = nodes.get(h); if (!q) nodes.set(h, (q = N.uniformArray(h.value, type))); return q; };

  // ================= מפרש: בונה צמתים =================
  const f1 = (v) => N.float(v);
  const invDir = (d, m) => N.normalize(N.vec4(d, 0).mul(m).xyz);
  class FlatVarying extends T.PropertyNode {
    static get type() { return 'GFlatVarying'; }
    constructor(t, n) { super(t, n, true); }
    generate(b) { b.getVaryingFromNode(this, this.name, this.getNodeType(b), 'flat', 'either'); return super.generate(b); }
  }
  // טקסטורה שצוירה על ידי המשחק (RenderTarget): השורה הראשונה היא העליונה
  const isRT = (t) => t && (t.isRenderTargetTexture || t.isDepthTexture);
  // רעש חלק: דגימה אחת מטקסטורת מספרים אקראיים, במקום ארבעה חישובי סינוס לכל שכבה
  const NZ = 256, nz = new Uint8Array(NZ * NZ);
  { let q = 12345; for (let i = 0; i < nz.length; i++) nz[i] = (q = (q * 1103515245 + 12345) & 0x7fffffff) >> 16; }
  const nzTex = new T.DataTexture(nz, NZ, NZ, T.RedFormat);
  nzTex.wrapS = nzTex.wrapT = T.RepeatWrapping;
  nzTex.magFilter = nzTex.minFilter = T.LinearFilter;
  nzTex.needsUpdate = true;
  const FN = {
    vn: (p) => { const q = p.toVar(), i = q.floor().toVar(), f = q.sub(i).toVar(); return N.texture(nzTex, i.add(f.mul(f).mul(N.float(3).sub(f.mul(2)))).add(0.5).div(NZ)).level(0).x; },
    texture2D: (t, uv) => N.texture(t, isRT(t.value) || t.holder && t.holder.rt ? N.vec2(uv.x, uv.y.oneMinus()) : uv),
    texture2DGradEXT: (t, uv, dx, dy) => N.texture(t, uv).grad(dx, dy),
    inverseTransformDirection: invDir,
    atan: (a, b) => (b ? N.atan(a, b) : N.atan(a)),
    mat2: (...a) => (a.length === 1 ? N.mat2(a[0], 0, 0, a[0]) : N.mat2(...a)),
    inversesqrt: (a) => N.inverseSqrt(a),
  };
  const OPS = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '%': 'mod', '<': 'lessThan', '>': 'greaterThan', '<=': 'lessThanEqual', '>=': 'greaterThanEqual', '==': 'equal', '!=': 'notEqual', '&&': 'and', '||': 'or', '&': 'bitAnd', '|': 'bitOr', '^': 'bitXor', '<<': 'shiftLeft', '>>': 'shiftRight' };
  const hasRet = (s) => !!s && (s[0] === 'ret' || (s[0] === 'if' && (s[2].some(hasRet) || (s[3] || []).some(hasRet))) || (s[0] === 'block' && s[1].some(hasRet)));
  const ends = (b) => b.some((s) => s[0] === 'ret' || (s[0] === 'block' && ends(s[1])) || (s[0] === 'if' && s[3] && ends(s[2]) && ends(s[3])));
  // x: { prog, look(name) → צומת חיצוני, inc(name, env), holders }
  function runner(x) {
    const P = x.prog, scope = (p) => ({ v: Object.create(p ? p.v : null), p });
    const root = scope(null);
    const get = (n, e) => {
      if (n in e.v) return e.v[n];
      const q = x.look(n);
      if (q === undefined) throw new Error('GLSL: unknown ' + n);
      return (root.v[n] = q);
    };
    const ev = (a, e) => {
      switch (a[0]) {
        case 'num': return f1(a[1]);
        case 'int': return N.int(a[1]);
        case 'bool': return N.bool(a[1]);
        case 'id': return get(a[1], e);
        case 'mem': return ev(a[1], e)[a[2]];
        case 'idx': return ev(a[1], e).element(a[2][0] === 'int' ? a[2][1] : ev(a[2], e));
        case 'un': { const v = ev(a[2], e); return a[1] === '-' ? v.negate() : a[1] === '!' ? v.not() : a[1] === '~' ? v.bitNot() : v; }
        case 'bin': return ev(a[2], e)[OPS[a[1]]](ev(a[3], e));
        case 'sel': return N.select(ev(a[1], e), ev(a[2], e), ev(a[3], e));
        case 'seq': ev(a[1], e); return ev(a[2], e);
        case 'set': {
          const r = ev(a[3], e), l = ev(a[2], e);
          l.assign(a[1] === '=' ? r : l[OPS[a[1][0]]](r));
          return l;
        }
        case 'call': return call(a[1], a[2], e);
      }
      throw new Error('GLSL: expr ' + a[0]);
    };
    const call = (n, args, e) => {
      const f = P.fn[n];
      if (!f) {
        const g = FN[n] || N[n];
        if (!g) throw new Error('GLSL: unknown function ' + n);
        return g(...args.map((q) => ev(q, e)));
      }
      const s = scope(root);
      f.args.forEach(([m, ty, nm], i) => { const v = ev(args[i], e); s.v[nm] = m === 'in' && ty !== 'sampler2D' ? N[ty](v).toVar() : v; });
      const b = f.body, last = b[b.length - 1];
      if (last && last[0] === 'ret' && !b.slice(0, -1).some(hasRet)) {
        run(b.slice(0, -1), s, {});
        const q = last[1] ? ev(last[1], s) : null;
        return q && q.toVar();
      }
      const c = { ret: f.type === 'void' ? null : N[f.type](f.type.startsWith('mat') ? undefined : 0).toVar() };
      run(b, s, c);
      return c.ret;
    };
    const run = (list, e, c) => {
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        switch (s[0]) {
          case 'decl':
            for (const [n, init] of s[2]) e.v[n] = (init ? N[s[1]](ev(init, e)) : N[s[1]](s[1] === 'bool' ? false : s[1] === 'mat2' ? undefined : 0)).toVar();
            break;
          case 'ex': ev(s[1], e); break;
          case 'inc': x.inc(s[1], e.v, root.v); break;
          case 'block': if (hasRet(s)) { run(s[1].concat(list.slice(i + 1)), scope(e), c); return; } run(s[1], scope(e), c); break;
          case 'ret': if (s[1] && c.ret) c.ret.assign(ev(s[1], e)); return;
          case 'discard': N.Discard(); break;
          case 'break': N.Break(); break;
          case 'continue': N.Continue(); break;
          case 'if': {
            const rest = hasRet(s) ? list.slice(i + 1) : null, tail = (b) => (rest && !ends(b) ? b.concat(rest) : b);
            const no = rest ? tail(s[3] || []) : s[3], st = N.If(ev(s[1], e), () => { run(tail(s[2]), scope(e), c); });
            if (no && no.length) st.Else(() => { run(no, scope(e), c); });
            if (rest) return;
            break;
          }
          case 'for': {
            // רק לולאות פשוטות: for (int i = a; i < b; i++)
            const [n, init] = s[1][2][0], op = s[2][1];
            N.Loop({ start: ev(init, e), end: ev(s[2][3], e), type: 'int', condition: op }, (q) => { const k = scope(e); k.v[n] = q.i; run(s[4], k, c); });
            break;
          }
        }
      }
    };
    run(P.glob, root, {});
    return { root, run, scope, main: () => call('main', [], root) };
  }

  // ================= שמות משותפים =================
  const isOrtho = () => N.cameraProjectionMatrix.element(2).w.equal(0);
  const common = {
    viewMatrix: () => N.cameraViewMatrix, projectionMatrix: () => N.cameraProjectionMatrix, cameraPosition: () => N.cameraPosition, isOrthographic: isOrtho,
    modelMatrix: () => N.modelWorldMatrix, modelViewMatrix: () => N.cameraViewMatrix.mul(N.modelWorldMatrix),
    screenSize: () => N.screenSize, gl_FragCoord: () => N.vec4(N.screenCoordinate, 0, 1), gl_FrontFacing: () => N.frontFacing,
  };
  const cachedParse = new Map();
  const progOf = (src, defs) => { const s = pre(src, defs); let p = cachedParse.get(s); if (!p) cachedParse.set(s, (p = parse(s))); return p; };
  const vary = (o, n) => o[n] && (o[n].flat ? N.nodeObject(new FlatVarying(o[n].type, 'g_' + n)) : N.varyingProperty(o[n].type, 'g_' + n));
  const report = (e, what, src) => { console.error('shader ' + what + ': ' + e.message); if (G.debug) (G.shErr = G.shErr || []).push([what, e.message, src]); };

  // ================= חומר מובנה עם onBeforeCompile =================
  const VERT = 'void main() {\n#include <color_vertex>\n#include <beginnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\n#include <worldpos_vertex>\n}';
  const FRAG = 'void main() {\nvec4 diffuseColor = vec4(diffuse, opacity);\nvec3 totalEmissiveRadiance = emissive;\n#include <map_fragment>\n#include <color_fragment>\n#include <alphatest_fragment>\n#include <normal_fragment_begin>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n__SPLIT__\n#include <fog_fragment>\n}';
  function build(mat, object) {
    const sh = { vertexShader: VERT, fragmentShader: FRAG, uniforms: {} };
    mat._obc.call(mat, sh);
    const defs = { USE_FOG: '1', USE_SHADOWMAP: '1' };
    if (mat.map) defs.USE_MAP = '1';
    if (mat.emissiveMap) defs.USE_EMISSIVEMAP = '1';
    if (mat.vertexColors) defs.USE_COLOR = '1';
    if (object.isInstancedMesh) defs.USE_INSTANCING = '1';
    if (object.instanceColor) defs.USE_INSTANCING_COLOR = '1';
    // הקוד שלפני התאורה והקוד שאחריה רצים בשני שלבים, באותו מרחב שמות
    const [a, b] = sh.fragmentShader.split('__SPLIT__');
    const k = a.search(/void\s+main\s*\(/);
    return { defs, uniforms: sh.uniforms, V: progOf(sh.vertexShader, defs), F: progOf(a + '}', defs), F2: progOf(a.slice(0, k) + 'void main() {' + b, defs) };
  }
  const perObj = (type, read) => N.uniform(fresh[type]()).onObjectUpdate((f, self) => { const v = read(f.material, f.object); if (typeof v === 'number') self.value = v; else copy(self.value, v); });
  const emi = new T.Color();
  const matU = {
    diffuse: perObj('vec3', (m) => m.color), opacity: perObj('float', (m) => m.opacity),
    emissive: perObj('vec3', (m) => (m.emissive ? emi.copy(m.emissive).multiplyScalar(m.emissiveIntensity) : emi.setRGB(0, 0, 0))),
  };
  const uniLook = (p, B, n) => {
    const d = p.uni[n];
    if (!d) return undefined;
    const h = B.uniforms[n];
    if (!h) throw new Error('missing uniform ' + n);
    return d.arr ? arrNode(h, d.type) : uniNode(h, d.type);
  };
  const vColorOf = () => N.varyingProperty('vec3', 'g_vColor');
  const packed = (g) => new Set(Object.values(g.attributes).map((q) => q.data || q)).size;
  // כמה מאפיינים בחוצץ אחד: ל־WebGPU מותרים רק שמונה חוצצי קודקודים
  function pack(g, names) {
    names = names.filter((n) => g.attributes[n]);
    const cnt = g.attributes.position.count, w = names.reduce((t, n) => t + g.attributes[n].itemSize, 0), ib = new T.InterleavedBuffer(new Float32Array(cnt * w), w);
    let at = 0;
    for (const n of names) {
      const q = g.attributes[n], k = q.itemSize, o = new T.InterleavedBufferAttribute(ib, k, at);
      for (let i = 0; i < cnt; i++) for (let j = 0; j < k; j++) ib.array[i * w + at + j] = q.getComponent(i, j);
      at += k;
      g.setAttribute(n, o);
    }
    return g;
  }
  function instMat(builder) {
    const o = builder.object;
    if (Object.keys(o.geometry.attributes).length + 1 + (o.instanceColor ? 1 : 0) <= 8 || packed(o.geometry) + 1 + (o.instanceColor ? 1 : 0) <= 8) return [N.referenceAttribute('instanceMatrix', 'mat4'), () => N.referenceAttribute('instanceColor', 'vec3')];
    builder.objectSpecific = true;
    const n = Math.max(1, o.instanceMatrix.count);
    return [N.buffer(o.instanceMatrix.array, 'mat4', n).element(N.instanceIndex), () => N.vec3(N.instancedDynamicBufferAttribute(o.instanceColor))];
  }
  // שלב הקודקודים: transformed ו־objectNormal, ואז שלד (skinning) ומופעים, כמו הסדר ב־r149
  function vertex(mat, builder) {
    const o = builder.object, shadow = !!builder.material.isShadowPassMaterial, B = build(mat, o), P = B.V;
    const im = o.isInstancedMesh ? instMat(builder) : null, imv = im && im[0].toVar();
    let env = null;
    const X = {
      prog: P,
      look(n) {
        if (P.att[n]) return N.attribute(n, P.att[n].type);
        if (P.vary[n]) return shadow ? N[P.vary[n].type](0).toVar() : vary(P.vary, n);
        if (P.uni[n]) return uniLook(P, B, n);
        if (common[n]) return common[n]();
        switch (n) {
          case 'position': return N.positionGeometry;
          case 'normal': return N.normalGeometry;
          case 'uv': return N.attribute('uv', 'vec2');
          case 'color': return N.vec3(N.attribute('color', o.geometry.attributes.color.itemSize === 4 ? 'vec4' : 'vec3').xyz);
          case 'instanceMatrix': return imv;
          case 'instanceColor': return im[1]();
          case 'vColor': return shadow ? N.vec3(1).toVar() : vColorOf();
          case 'worldPosition': return (env.wp = N.vec4(0).toVar());
        }
      },
      inc(n, e, root) {
        env = root;
        if (n === 'color_vertex') {
          if (shadow || !(B.defs.USE_COLOR || B.defs.USE_INSTANCING_COLOR)) return;
          let c = B.defs.USE_COLOR ? X.look('color') : N.vec3(1);
          if (B.defs.USE_INSTANCING_COLOR) c = c.mul(im[1]());
          vColorOf().assign(c);
        } else if (n === 'beginnormal_vertex') root.objectNormal = N.vec3(N.normalGeometry).toVar();
        else if (n === 'begin_vertex') root.transformed = N.vec3(N.positionGeometry).toVar();
        else if (n === 'project_vertex') {
          const tr = e.transformed || root.transformed, nr = e.objectNormal || root.objectNormal;
          N.positionLocal.assign(tr);
          if (nr && o.geometry.attributes.normal) N.normalLocal.assign(nr);
          if (o.isSkinnedMesh) { N.skinning(o); tr.assign(N.positionLocal); }
          if (imv) {
            N.positionLocal.assign(imv.mul(N.vec4(N.positionLocal, 1)).xyz);
            if (o.geometry.attributes.normal) N.normalLocal.assign(N.transformNormal ? N.transformNormal(N.normalLocal, imv) : N.mat3(imv).mul(N.normalLocal));
          }
        }
      },
    };
    runner(X).main();
    builder._gShadowOff = env && env.wp;
  }
  // שלב הצבע: רץ עד לפני התאורה, ומחזיר המשך לשלב שאחריה
  function fragment(self, builder) {
    const mat = self, o = builder.object, B = build(mat, o), st = {};
    const mapUV = () => {
      const uv = N.attribute('uv', 'vec2').toVarying(), m = mat.map;
      return m && (m.repeat.x !== 1 || m.repeat.y !== 1 || m.offset.x || m.offset.y) ? uv.mul(N.vec2(m.repeat.x, m.repeat.y)).add(N.vec2(m.offset.x, m.offset.y)) : uv;
    };
    const faced = () => { const n = N.normalViewGeometry; return mat.side === T.DoubleSide ? n.mul(N.faceDirection) : mat.side === T.BackSide ? n.negate() : n; };
    const mk = (P) => ({
      prog: P,
      look(n) {
        if (st[n]) return st[n];
        if (P.vary[n]) return vary(P.vary, n);
        if (P.uni[n]) return uniLook(P, B, n);
        if (common[n]) return common[n]();
        if (matU[n]) return matU[n];
        switch (n) {
          case 'map': return N.texture(mat.map);
          case 'emissiveMap': return N.texture(mat.emissiveMap);
          case 'vUv': return mapUV();
          case 'vNormal': return mat.side === T.BackSide ? N.normalViewGeometry.negate() : N.normalViewGeometry;
          case 'vViewPosition': return N.positionView.negate();
          case 'vColor': return vColorOf();
        }
      },
      inc(n, e, root) {
        const d = e.diffuseColor;
        if (n === 'map_fragment') { if (mat.map) { e.sampledDiffuseColor = N.texture(mat.map, mapUV()).toVar(); d.assign(d.mul(e.sampledDiffuseColor)); } }
        else if (n === 'color_fragment') { if (B.defs.USE_COLOR || B.defs.USE_INSTANCING_COLOR) d.xyz.assign(d.xyz.mul(vColorOf())); }
        else if (n === 'alphatest_fragment') { if (mat.alphaTest > 0) N.If(d.w.lessThan(mat.alphaTest), () => { N.Discard(); }); }
        else if (n === 'normal_fragment_begin') e.normal = N.vec3(faced()).toVar();
        else if (n === 'normal_fragment_maps') { if (mat.normalMap) e.normal.assign(N.normalMap(N.texture(mat.normalMap, N.attribute('uv', 'vec2').toVarying()), N.vec2(mat.normalScale.x, mat.normalScale.y))); }
        else if (n === 'emissivemap_fragment') { if (mat.emissiveMap) e.totalEmissiveRadiance.assign(e.totalEmissiveRadiance.mul(N.texture(mat.emissiveMap, mapUV()).xyz)); }
      },
    });
    // main רץ במרחב משלו; המשתנים שנשארו ממנו נחוצים לשלב השני
    const R = runner(mk(B.F)), s = R.scope(R.root);
    R.run(B.F.fn.main.body, s, {});
    for (const k in R.root.v) st[k] = R.root.v[k];
    for (const k in s.v) st[k] = s.v[k];
    return {
      st,
      tail(out) {
        st.gl_FragColor = N.vec4(out).toVar();
        const Q = runner(mk(B.F2)), s2 = Q.scope(Q.root);
        Q.run(B.F2.fn.main.body, s2, {});
        return st.gl_FragColor;
      },
    };
  }

  // ---------- חיבור למנוע ----------
  const NM = T.NodeMaterial.prototype, ownOBC = (m) => !!(m && m._obc);
  Object.defineProperty(T.Material.prototype, 'onBeforeCompile', {
    configurable: true, enumerable: false,
    get() { return this._obc || (() => {}); },
    set(f) {
      this._obc = f;
      // סימון למנוע שיש שלב קודקודים משלנו (גם במפת הצל)
      if (f && !this._gk) {
        this._gk = 1;
        let key = null;
        const self = this;
        Object.defineProperty(this, 'customProgramCacheKey', {
          configurable: true, enumerable: true,
          get() { return () => (key ? key() : 'm' + self.uuid) + G.GLSL.holderKey(self); },
          set(k) { key = k; },
        });
      }
    },
  });
  const uniKeys = new WeakMap();
  const holderKey = (m) => {
    let q = uniKeys.get(m);
    if (q && q.f === m._obc) return q.k;
    const sh = { vertexShader: VERT, fragmentShader: FRAG, uniforms: {} };
    m._obc.call(m, sh);
    const k = '|' + Object.keys(sh.uniforms).map((n) => idOf(sh.uniforms[n])).join('.') + '|' + (m.map ? m.map.id : '') + '|' + (m.normalMap ? m.normalMap.id : '');
    uniKeys.set(m, { f: m._obc, k });
    return k;
  };
  const wrap = (name, fn) => { const base = NM[name]; NM[name] = function (b, ...r) { return fn.call(this, base, b, ...r); }; };
  // גם בציור מפת הצל: שלב הקודקודים של החומר המקורי, ולא של חומר הצל
  wrap('setupPosition', function (base, b) {
    const o = b.object, src = this.isShadowPassMaterial ? o && !Array.isArray(o.material) && (o.customDepthMaterial || o.material) : this;
    if (!ownOBC(src)) return base.call(this, b);
    try {
      vertex(src, b);
    } catch (e) {
      report(e, 'vertex', src);
      return base.call(this, b);
    }
    return N.positionLocal;
  });
  wrap('setupDiffuseColor', function (base, b) {
    this._g = null;
    if (!ownOBC(this) || this.isShadowPassMaterial) return base.call(this, b);
    try {
      const g = fragment(this, b);
      this._g = g;
      N.diffuseColor.assign(g.st.diffuseColor);
      if (this.transparent !== true) N.diffuseColor.a.assign(1);
      this.emissiveNode = g.st.totalEmissiveRadiance;
      if (b._gShadowOff) this.receivedShadowPositionNode = N.positionWorld.add(N.varying(b._gShadowOff.xyz));
    } catch (e) {
      report(e, 'fragment', this);
      this._g = null;
      return base.call(this, b);
    }
  });
  wrap('setupNormal', function (base, b) { return this._g ? this._g.st.normal : base.call(this, b); });
  wrap('setupOutput', function (base, b, out) {
    if (this._g) {
      try {
        out = this._g.tail(out);
      } catch (e) {
        report(e, 'tail', this);
      }
    }
    return base.call(this, b, out);
  });

  // ================= ShaderMaterial =================
  T.ShaderMaterial = class ShaderMaterial extends T.NodeMaterial {
    static get type() { return 'GShaderMaterial'; }
    constructor(p) {
      super();
      const { uniforms, vertexShader, fragmentShader, ...rest } = p || {};
      this.lights = false;
      this.fog = false;
      for (const k in rest) if (k in this) this[k] = rest[k];
      this.uniforms = uniforms || {};
      const defs = this.defines || (this.defines = (p && p.defines) || {});
      this._vs = vertexShader;
      this._fs = fragmentShader;
      // עיבוד התמונה חייב להיות מוכן מיד, אחרת המסך שחור לרגע
      this.syncPipe = this.depthTest === false;
      const me = this;
      const X = (P, extra) => ({
        prog: P, inc() {},
        look(n) {
          if (n in extra) return extra[n]();
          if (P.att[n]) return N.attribute(n, P.att[n].type);
          if (P.vary[n]) return vary(P.vary, n);
          if (P.uni[n]) return uniLook(P, me, n);
          return common[n] && common[n]();
        },
      });
      const go = (src, extra, out, type) => N.Fn(() => {
        const v = N[type](0).toVar();
        extra[out] = () => v;
        try { runner(X(progOf(src, defs), extra)).main(); } catch (e) { report(e, 'ShaderMaterial', src); }
        return v;
      })();
      this.vertexNode = go(vertexShader, { position: () => N.positionGeometry, normal: () => N.normalGeometry, uv: () => N.attribute('uv', 'vec2') }, 'gl_Position', 'vec4');
      this.fragmentNode = go(fragmentShader, {}, 'gl_FragColor', 'vec4');
    }
    // טקסטורות שמתחלפות בין ציורים (עיבוד התמונה)
    sync() { for (const k in this.uniforms) if (this.uniforms[k].rt) swap(this.uniforms[k]); }
  };
  // קודקודים זהים מאוחדים (אינדקס): פחות חישובי קודקוד לכל עץ, רכב ואביזר
  const weld = (g) => {
    if (g.index || !g.attributes.position || g.userData.weld) return g;
    const m = T.BufferGeometryUtils.mergeVertices(g, 1e-5);
    m.boundingSphere = g.boundingSphere;
    m.userData.weld = 1;
    return m;
  };
  // רשת שבנויה ממרובעים (שני משולשים, שישה קודקודים): ארבעה קודקודים ואינדקס. מהיר — מתאים לבניית אריח בזמן משחק
  const quads = (g) => {
    if (g.index) return g;
    const P = g.attributes.position.array, n = P.length / 3, keep = new Uint32Array(n), idx = new Uint32Array(n);
    const same = (a, b) => P[a * 3] === P[b * 3] && P[a * 3 + 1] === P[b * 3 + 1] && P[a * 3 + 2] === P[b * 3 + 2];
    const A = Object.values(g.attributes).filter((q) => q.itemSize < 4 && q !== g.attributes.position);
    const eq = (a, b) => same(a, b) && A.every((q) => { const s = q.itemSize, z = q.array; for (let c = 0; c < s; c++) if (z[a * s + c] !== z[b * s + c]) return false; return true; });
    let k = 0;
    for (let i = 0; i < n; i += 3) {
      const second = i % 6 === 3;
      for (let j = i; j < i + 3; j++) {
        let hit = -1;
        if (second) for (let q = i - 3; q < i && hit < 0; q++) if (eq(q, j)) hit = idx[q];
        if (hit < 0) { keep[k] = j; hit = k++; }
        idx[j] = hit;
      }
    }
    if (k > n * 0.9) return g;
    const out = new T.BufferGeometry();
    for (const name in g.attributes) {
      const q = g.attributes[name], s = q.itemSize, z = q.array, o = new z.constructor(k * s);
      for (let i = 0; i < k; i++) for (let c = 0; c < s; c++) o[i * s + c] = z[keep[i] * s + c];
      out.setAttribute(name, new T.BufferAttribute(o, s, q.normalized));
    }
    out.setIndex(new T.BufferAttribute(k < 65536 ? new Uint16Array(idx) : idx, 1));
    out.boundingSphere = g.boundingSphere;
    return out;
  };
  const once = new WeakMap(), shared = (g) => { let w = once.get(g); if (!w) once.set(g, (w = weld(g))); return w; };
  G.GLSL = { weld, shared, quads, pack, swap, uniNode, holderKey, pre, parse, isOrtho, idOf };
})();
