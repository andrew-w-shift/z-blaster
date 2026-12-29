// Effects: two sprite batches (lit smoke and additive light), bouncing debris, scorch marks and a few flash lights.
import * as THREE from 'three';
import { fxSheet } from './textures.js';
import { Build, makeMaterial } from './kit.js';

export const SMOKE = 0, STREAK = 4, GLOW = 5, RING = 6, FLASH = 7, FLAME = 8, CHIP = 10, SCORCH = 11, TRACK = 12, DISC = 13;
const MAX = 5000, rand = (a, b) => a + Math.random() * (b - a), C = {}; const col = h => C[h] ||= new THREE.Color(h);
class Batch {
  constructor(scene, add, order) {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = {}; for (const [n, s] of [['iPos', 3], ['iSh', 4], ['iCol', 4], ['iDir', 3]]) { const b = this.a[n] = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); }
    const m = new THREE.ShaderMaterial({ uniforms: { t: { value: fxSheet() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false,
      vertexShader: `attribute vec3 iPos, iDir; attribute vec4 iSh, iCol; varying vec2 vU; varying vec4 vC; void main() { vec2 p = position.xy; float c = iSh.z; vU = (vec2(mod(c, 4.), 3. - floor(c / 4.)) + .01 + (p * .5 + .5) * .98) / 4.; vC = iCol; float s = sin(iSh.y), k = cos(iSh.y); vec2 q = vec2(p.x * k - p.y * s, p.x * s + p.y * k) * iSh.x; vec4 v;
        if (iSh.w < .5) { v = modelViewMatrix * vec4(iPos, 1.); v.xy += q; v.z += iSh.x * .35; } else if (iSh.w < 1.5) { vec3 w = iPos + iDir * p.x; vec3 side = normalize(cross(normalize(iDir), cameraPosition - iPos)); v = modelViewMatrix * vec4(w + side * p.y * iSh.x, 1.); } else v = modelViewMatrix * vec4(iPos.x + q.x, iPos.y, iPos.z + q.y, 1.); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `uniform sampler2D t; varying vec2 vU; varying vec4 vC; void main() { vec4 x = texture2D(t, vU); gl_FragColor = vec4(x.rgb * vC.rgb, x.a * vC.a); if (gl_FragColor.a < .004) discard; }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; scene.add(this.mesh); this.n = 0;
  }
  push(x, y, z, size, rot, cell, c, k, a, mode, dx = 0, dy = 0, dz = 0) { const i = this.n; if (i >= MAX) return; this.n++; const A = this.a, p = i * 3, q = i * 4; A.iPos.array[p] = x; A.iPos.array[p + 1] = y; A.iPos.array[p + 2] = z; A.iSh.array[q] = size; A.iSh.array[q + 1] = rot; A.iSh.array[q + 2] = cell; A.iSh.array[q + 3] = mode; A.iCol.array[q] = c.r * k; A.iCol.array[q + 1] = c.g * k; A.iCol.array[q + 2] = c.b * k; A.iCol.array[q + 3] = a; A.iDir.array[p] = dx; A.iDir.array[p + 1] = dy; A.iDir.array[p + 2] = dz; }
  flush() { this.g.instanceCount = this.n; for (const b of Object.values(this.a)) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * b.itemSize); b.needsUpdate = true; } this.n = 0; }
}
export class Fx {
  constructor(scene, smoke = '#b9aea4') {
    this.floor = new Batch(scene, false, 1); this.lit = new Batch(scene, false, 3); this.add = new Batch(scene, true, 4); this.p = []; this.marks = []; this.smokeCol = smoke; this.scene = scene;
    this.lights = Array.from({ length: 4 }, () => { const l = new THREE.PointLight('#fff', 0, 460, 1.6); l.position.y = -999; scene.add(l); return { l, t: 0, d: 1, k: 0 }; }); this.li = 0;
    const g = new Build({ a: '#777', b: '#333' }).box(7, 3, 5, { 0: '#6b6257', 1: .5, 2: .6, 3: 0 }).bake(); this.deb = new THREE.InstancedMesh(g, makeMaterial(), 160); this.deb.castShadow = true; this.deb.frustumCulled = false; this.d = Array.from({ length: 160 }, () => ({ t: 0 })); this.di = 0; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 160; i++) { this.deb.setMatrixAt(i, z); this.deb.setColorAt(i, col('#ffffff')); } scene.add(this.deb);
  }
  emit(o) { if (this.p.length < 3600) this.p.push(Object.assign({ vx: 0, vy: 0, vz: 0, t: 0, s0: 6, s1: 6, rot: rand(0, 6.3), vr: 0, cell: SMOKE + (Math.random() * 4 | 0), c: this.smokeCol, k: 1, a: 1, add: 0, drag: 0, grav: 0, len: 0, fade: 1 }, o)); }
  flash(x, y, z, c, k, d = .12) { const q = this.lights[this.li = (this.li + 1) % 4]; q.l.color.set(c); q.l.position.set(x, y, z); q.t = q.d = d; q.k = k; }
  mark(cell, x, z, s, rot, a, c = '#1a1512', life = 30) { if (cell === SCORCH) { let n = 0; for (const m of this.marks) if (m.cell === SCORCH && m.t > 4 && Math.abs(m.x - x) < 46 && Math.abs(m.z - z) < 46) n++; if (n > 5) return; a *= 1 / (1 + n * .55); } this.marks.push({ cell, x, z, s, rot, a, c, t: life }); if (this.marks.length > 240) this.marks.shift(); }
  sparks(x, y, z, n, c = '#ffb45a', v = 260, k = 5) { for (let i = 0; i < n; i++) { const a = rand(0, 6.3), e = rand(.1, 1.2), q = v * rand(.35, 1); this.emit({ x, y, z, vx: Math.cos(a) * Math.cos(e) * q, vz: Math.sin(a) * Math.cos(e) * q, vy: Math.sin(e) * q, d: rand(.2, .5), s0: 1.5, s1: .4, cell: STREAK, c, k, add: 1, drag: 1.6, grav: 620, len: .045 }); } }
  smoke(x, y, z, n, r, d, a = .55, c = this.smokeCol, up = 34) { for (let i = 0; i < n; i++) { const q = rand(0, 6.3), v = rand(.1, 1) * r * 2; this.emit({ x: x + Math.cos(q) * r * .25, y: y + rand(0, 10), z: z + Math.sin(q) * r * .25, vx: Math.cos(q) * v, vz: Math.sin(q) * v, vy: rand(.5, 1.4) * up, d: d * rand(.6, 1.2), s0: r * .35, s1: r * rand(.8, 1.3), vr: rand(-.8, .8), a, c, drag: 2.6 }); } }
  debris(x, y, z, n, c, v = 240) { for (let i = 0; i < n; i++) { const o = this.d[this.di], a = rand(0, 6.3); Object.assign(o, { x, y, z, vx: Math.cos(a) * v * rand(.2, 1), vz: Math.sin(a) * v * rand(.2, 1), vy: rand(120, 340), rx: rand(0, 6), ry: rand(0, 6), wx: rand(-14, 14), wy: rand(-14, 14), s: rand(.5, 1.7), t: rand(1.6, 3) }); this.deb.setColorAt(this.di, col(c)); this.deb.instanceColor.needsUpdate = true; this.di = (this.di + 1) % 160; } }
  explode(x, z, r, big) {
    const y = 14; this.flash(x, 46, z, '#ffb066', big ? 15000 : 8000, big ? .5 : .32); for (let i = 0; i < (big ? 3 : 2); i++) this.emit({ x, y: y + 12, z, d: .13, s0: r * .35, s1: r * .85, cell: FLASH, c: '#ffd9a0', k: 2.6, add: 1 });
    this.emit({ x, y: 3, z, d: .45, s0: r * .2, s1: r * 1.15, cell: RING, c: '#ffc890', k: 2.4, add: 1, flat: 1 }); for (let i = 0; i < (big ? 26 : 13); i++) { const a = rand(0, 6.3), v = rand(.2, 1) * r * 2.6; this.emit({ x, y: y + rand(0, 16), z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(20, 150), d: rand(.28, .62), s0: r * .2, s1: r * rand(.32, .55), cell: FLAME + (i & 1), c: '#ff8a34', k: 2.1, add: 1, drag: 5, vr: rand(-3, 3) }); }
    this.smoke(x, y, z, big ? 20 : 9, r * .72, big ? 2.2 : 1.4, .62, '#3f3a38', 58); this.sparks(x, y, z, big ? 40 : 20, '#ffc070', big ? 520 : 400, 6); this.debris(x, 14, z, big ? 18 : 5, big ? '#8a8078' : '#5b544c', big ? 300 : 220); this.mark(SCORCH, x, z, r * .85, rand(0, 6), .8);
  }
  step(dt, cx, cz) {
    let n = 0; for (const o of this.p) { if ((o.t += dt) >= o.d) continue; this.p[n++] = o; const f = Math.exp(-o.drag * dt); o.vx *= f; o.vz *= f; o.vy = o.vy * f - o.grav * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 1) { o.y = 1; o.vy *= -.35; } o.rot += o.vr * dt; if (Math.abs(o.x - cx) > 900 || Math.abs(o.z - cz) > 800) continue;
      const k = o.t / o.d, s = o.s0 + (o.s1 - o.s0) * (o.add && !o.len ? 1 - (1 - k) ** 2 : k), a = o.a * (o.add ? 1 - k : Math.min(1, k * 7) * (1 - k) ** 1.2), B = o.add ? this.add : this.lit; if (o.len) B.push(o.x, o.y, o.z, s, 0, o.cell, col(o.c), o.k, a, 1, o.vx * o.len, o.vy * o.len, o.vz * o.len); else B.push(o.x, o.y, o.z, s, o.rot, o.cell, col(o.c), o.k, a, o.flat ? 2 : 0); } this.p.length = n;
    for (const m of this.marks) { m.t -= dt; if (m.t > 0) this.floor.push(m.x, .5, m.z, m.s, m.rot, m.cell, col(m.c), 1, m.a * Math.min(1, m.t / 5), 2); }
    for (const q of this.lights) { q.t = Math.max(0, q.t - dt); q.l.intensity = q.k * (q.t / q.d) ** 1.4; }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(); let any = false; this.d.forEach((o, i) => { if (o.t <= 0 && !o.on) return; any = true; o.t -= dt; o.on = o.t > 0; o.vy -= 760 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < 2) { o.y = 2; o.vy = Math.abs(o.vy) * .34; o.vx *= .55; o.vz *= .55; o.wx *= .5; o.wy *= .5; } o.rx += o.wx * dt; o.ry += o.wy * dt; const s = Math.max(0, o.s * Math.min(1, o.t * 2)); this.deb.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.rx, o.ry, 0)), S.set(s, s, s))); }); if (any) this.deb.instanceMatrix.needsUpdate = true;
  }
  flush() { this.floor.flush(); this.lit.flush(); this.add.flush(); }
}
