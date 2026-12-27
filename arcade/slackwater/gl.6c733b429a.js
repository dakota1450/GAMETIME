// Thin WebGL2 helpers. No engine, no dependencies.

export function createGL(canvas, power = 'default') {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: power, preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  // Half-float render targets carry the light accumulation.
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
  gl.getExtension('EXT_float_blend');
  gl.getExtension('OES_texture_float_linear');
  // Metal and Direct3D take a flat value from a triangle's first corner and GL from its last, so the browser rewrites every index buffer to suit. All three corners agree here: tell it not to bother.
  const pv = gl.getExtension('WEBGL_provoking_vertex'); pv?.provokingVertexWEBGL(pv.FIRST_VERTEX_CONVENTION_WEBGL);
  return gl;
}

// Handing the driver a shader takes no time; asking whether it liked it means waiting. So they are all handed over at once, and
// nobody asks until check(), or until one is wanted.
export class Program {
  constructor(gl, name, vs, fs, head = '') {
    this.gl = gl; this.name = name; this.src = [vs, fs]; this.u = null; const p = this.p = gl.createProgram();
    this.s = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((type, i) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\n' + (i ? '' : head) + 'precision highp float;\nprecision highp int;\nprecision highp sampler2D;\n' + this.src[i]); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p);
  }
  check() {
    if (this.u) return this; const { gl, p, name } = this;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      this.s.forEach((s, i) => {
        if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return; const log = gl.getShaderInfoLog(s), lines = this.src[i].split('\n').map((l, j) => `${j + 5}: ${l}`), bad = /0:(\d+)/.exec(log), at = bad ? +bad[1] - 5 : 0;
        throw new Error(`${name} shader: ${log}\n${lines.slice(Math.max(0, at - 3), at + 4).join('\n')}`);
      });
      throw new Error(`${name} link: ${gl.getProgramInfoLog(p)}`);
    }
    this.u = {}; this.src = null; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(p);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i), key = info.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(p, info.name), isTex = info.type === gl.SAMPLER_2D || info.type === gl.UNSIGNED_INT_SAMPLER_2D;
      this.u[key] = { loc, type: info.type, size: info.size, unit: isTex ? unit++ : -1 }; if (isTex) gl.uniform1i(loc, this.u[key].unit);
    }
    return this;
  }
  use(values) {
    const gl = this.gl; if (!this.u) this.check();
    gl.useProgram(this.p);
    if (values) this.set(values);
    return this;
  }
  set(values) {
    const gl = this.gl;
    for (const k in values) {
      const u = this.u[k];
      if (!u) continue;
      const v = values[k];
      if (u.unit >= 0) {
        gl.activeTexture(gl.TEXTURE0 + u.unit);
        gl.bindTexture(gl.TEXTURE_2D, v);
        continue;
      }
      switch (u.type) {
        case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
        case gl.INT_VEC2: gl.uniform2iv(u.loc, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break;
        default: throw new Error('uniform type for ' + k);
      }
    }
    return this;
  }
}

export function texture(gl, w, h, { format = 'rgba8', filter = 'nearest', wrap = 'clamp', data = null } = {}) {
  const F = {
    rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
    rg8: [gl.RG8, gl.RG, gl.UNSIGNED_BYTE],
    r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE],
    rgba16f: [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
    rgba32f: [gl.RGBA32F, gl.RGBA, gl.FLOAT],
    depth: [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT],
  }[format];
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, h, 0, F[1], F[2], data);
  const f = filter === 'linear' ? gl.LINEAR : gl.NEAREST;
  const m = wrap === 'repeat' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, m);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, m);
  t.w = w; t.h = h; t.F = F;
  return t;
}

export function upload(gl, t, data) {
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, t.w, t.h, t.F[1], t.F[2], data);
}

export function target(gl, w, h, colors, depth) {
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  colors.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0));
  if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers(colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (ok !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer incomplete ' + ok);
  return { fbo, w, h, tex: colors, depth, bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); } };
}

export function freeTarget(gl, t) {
  if (!t) return;
  for (const c of t.tex) gl.deleteTexture(c);
  if (t.depth) gl.deleteTexture(t.depth);
  gl.deleteFramebuffer(t.fbo);
}
