// The printer's shop: a worker, with a small press of its own. Asking a graphics card for a picture back means waiting until it
// has done everything it was asked before, so the waiting is done in here, where nobody is trying to walk about.
import { createGL, Program, texture, target } from './gl.6c733b429a.js';
import { ICON_VS, ICON_FS } from './shaders.bda32c5419.js';
import { STRIDE } from './mesh.c5277b3ca1.js';

let gl, prog, vao, vb, ib; const boards = {}, board = (k, w, deep) => boards[k + w] ||= target(gl, w, w, [texture(gl, w, w)], deep && texture(gl, w, w, { format: 'depth' }));
function open() {
  const cv = new OffscreenCanvas(1, 1); gl = createGL(cv); if (!gl) throw new Error('no press'); cv.addEventListener('webglcontextlost', () => postMessage({ fail: 1 })); prog = new Program(gl, 'icon', ICON_VS, ICON_FS); vao = gl.createVertexArray(); vb = gl.createBuffer(); ib = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); const at = (i, n, t, norm, o) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, STRIDE, o); }; at(0, 3, gl.FLOAT, false, 0); at(1, 3, gl.BYTE, true, 12); at(2, 4, gl.UNSIGNED_BYTE, true, 16); at(3, 4, gl.UNSIGNED_BYTE, true, 20);
}
// Cut one out of a sheet, and ink round it.
export function cut(px, size, x0, y0, side) {
  const D = new Uint8ClampedArray(size * size * 4), at = (x, y) => ((y0 + size - 1 - y) * side + x0 + x) * 4, on = (x, y) => x >= 0 && y >= 0 && x < size && y < size && px[at(x, y) + 3] > 0;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = (y * size + x) * 4, i = at(x, y); if (px[i + 3]) { D[o] = px[i]; D[o + 1] = px[i + 1]; D[o + 2] = px[i + 2]; D[o + 3] = 255; } else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { D[o] = 14; D[o + 1] = 9; D[o + 2] = 20; D[o + 3] = 255; } }
  return D;
}
async function png(D, size) { const c = new OffscreenCanvas(size, size); c.getContext('2d', { willReadFrequently: true }).putImageData(new ImageData(D, size, size), 0, 0); const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return 'data:image/png;base64,' + btoa(s); }

// A job: { size, on: [{ id, v, i, m, bare }] }, all of one size. Each is drawn by itself in the corner, just as it would be if it were the only one, and moved to its place on the sheet.
async function work({ size, on }) {
  if (!gl) open(); const one = board('one', size > 160 ? 192 : size > 64 ? 160 : 64, 1), side = Math.min(size > 64 ? 1024 : 512, Math.ceil(Math.sqrt(on.length)) * size), across = Math.floor(side / size), per = across * across;
  for (let a = 0; a < on.length; a += per) {
    const some = on.slice(a, a + per), sheet = board('sheet', side); some.forEach((e, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, e.v, gl.STREAM_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, e.i, gl.STREAM_DRAW); one.bind(); gl.viewport(0, 0, size, size); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      prog.use({ uM: e.m }); gl.drawElements(gl.TRIANGLES, e.i.length, gl.UNSIGNED_INT, 0); gl.bindTexture(gl.TEXTURE_2D, sheet.tex[0]); gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, (i % across) * size, Math.floor(i / across) * size, 0, 0, size, size);
    });
    sheet.bind(); const px = new Uint8Array(side * side * 4); gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, px); const out = []; for (let i = 0; i < some.length; i++) { const D = cut(px, size, (i % across) * size, Math.floor(i / across) * size, side); out.push({ id: some[i].id, url: some[i].bare ? '' : await png(D, size), px: D }); } postMessage({ out }, out.map(o => o.px.buffer));
  }
}
let last = Promise.resolve(); if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => { last = last.then(() => work(e.data)).catch(x => postMessage({ fail: String(x?.message || x) })); };
