// The hangar, plus the rendered pictures of weapons used on panels and in the arena display.
import * as THREE from 'three';
import { STUDIO } from './stage.js';
import { Mech, gunMesh } from './models.js';
import { Build, makeMaterial, mesh } from './kit.js';
import { groundOf, crateMesh, BITS } from './arena.js';
import { canvas, tex } from './textures.js';
import { Fx } from './fx.js';

const PI = Math.PI;
function person(b, x, z, r, coat = ['#d8d6cf', 0, .8, 0]) { b.at([x, 0, z], [0, r, 0], 1, () => { for (const s of [-1, 1]) b.cyl(.9, 1, 6, ['#33363c', 0, .8, 0], [0, 3, s * 1.1], null, 10, .2).rod(.7, 5.4, coat, [.4, 8.6, s * 2.5], 'y', 8); b.cyl(2.2, 1.7, 6.4, coat, [0, 8.4, 0], null, 14, .6).ball(1.35, ['#c99a78', 0, .7, 0], [0, 13, 0], null, 12).ball(1.6, ['#d8b021', 0, .5, 0], [0, 13.6, 0], [1, .75, 1], 12).cyl(1.9, 1.9, .3, ['#d8b021', 0, .5, 0], [.4, 13.4, 0], null, 14, .1); }); }
export class Hangar {
  constructor(stage) {
    this.g = stage; const s = this.s = new THREE.Scene(); s.background = new THREE.Color('#8f928f'); s.fog = new THREE.Fog('#8f928f', 420, 1100); stage.light(s, { sky: ['#b8bfc4', '#ece8de', '#77726a'], sun: ['#fff4e2', 3.1, [-.42, .86, .5]], hemi: ['#dfe4e6', '#8a8378', 1.25] }, 300); s.environmentIntensity = .7;
    // pale tiled floor with red lettering
    const c = canvas(1024), g = c.getContext('2d'), G = groundOf('stone'); g.fillStyle = '#cfcdc6'; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 196 + ((x * 7 + y * 13 + x * y) % 9) * 3; g.fillStyle = `rgb(${v},${v - 2},${v - 9})`; g.fillRect(x * 64, y * 64, 64, 64); g.strokeStyle = 'rgba(70,66,58,.5)'; g.lineWidth = 2; g.strokeRect(x * 64, y * 64, 64, 64); }
    g.strokeStyle = 'rgba(168,38,26,.75)'; g.lineWidth = 7; g.strokeRect(330, 380, 364, 300); g.fillStyle = 'rgba(168,38,26,.78)'; g.font = '46px Michroma, sans-serif'; g.textAlign = 'center'; g.fillText('BAY 4', 512, 740); for (let i = 0; i < 60; i++) { const x = (i * 353) % 1024, y = (i * 197) % 1024, r = 20 + (i * 37) % 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(50,44,36,.2)'); q.addColorStop(1, 'rgba(50,44,36,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshStandardMaterial({ map: tex(c, { srgb: true, repeat: false }), roughnessMap: G.rough, roughness: .6, metalness: .05 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; s.add(fl);
    const b = new Build({ a: '#a9a79f', b: '#8a8880' }), mat = this.mat = makeMaterial('#fff0d0', 1.4), white = ['#cdcbc4', .1, .6, 0], red = ['#a83324', .1, .55, 0];
    for (let i = -4; i <= 4; i++) { if (Math.abs(i) > 1) b.box(74, 190, 20, white, [i * 78, 95, -215], null, 2).box(60, 40, 4, 'B', [i * 78, 40, -203], null, 1.4).box(74, 6, 26, 'gun', [i * 78, 84, -212], null, 1); b.box(9, 200, 30, 'A', [i * 78 - 39, 100, -210], null, 2); }
    for (let i = 0; i < 11; i++) b.box(236, 15.4, 10, i % 2 ? white : red, [0, 8 + i * 15.6, -214], null, 1); b.box(262, 16, 34, 'hazard', [0, 182, -208], null, 2).box(14, 180, 34, 'gun', [-124, 90, -206], null, 2).box(14, 180, 34, 'gun', [124, 90, -206], null, 2);
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) { b.box(16, 190, 74, white, [sx * 330, 95, -170 + i * 78], null, 2).box(24, 6, 74, 'gun', [sx * 324, 84, -170 + i * 78], null, 1).box(26, 200, 9, 'A', [sx * 326, 100, -131 + i * 78], null, 2).box(3, 5, 40, 'lamp', [sx * 320, 130, -170 + i * 78], null, .8); }
    for (const [x, z, r] of [[-232, -150, .2], [-196, -166, -.1], [214, -150, .1]]) b.at([x, 0, z], [0, r, 0], 1, () => b.box(46, 34, 34, 'olive', [0, 17, 0], null, 1.6).box(48, 4, 36, 'gun', [0, 17, 0], null, .8).box(10, 5, 36, 'steel', [0, 27, 0], null, .8)); b.box(40, 28, 30, 'olive', [-214, 48, -156], [0, .4, 0], 1.6);
    for (const x of [-170, 168]) { b.box(56, 3, 26, 'gun', [x, 24, -60], null, .8); for (const q of [-24, 24]) for (const w of [-10, 10]) b.rod(1.2, 24, 'steel', [x + q, 12, -60 + w], 'y', 8); b.box(14, 10, 10, 'red', [x - 14, 30, -60], null, 1).box(16, 2, 9, 'steel', [x + 10, 26.6, -58], [0, .4, 0], .5); }
    b.tube([[-150, 1, -190], [-110, 1, -110], [-70, 1, -90], [-52, 1, -44], [-22, 1, -40], [4, 1, -90], [40, 1, -205]], 1.5, 'rubber', 70).tube([[190, 1, -190], [120, 1, -120], [70, 1, -70], [96, 1, -30], [168, 1, -52]], 1.5, ['#8b2a1c', 0, .7, 0], 50); person(b, -58, 34, .5); person(b, -128, -40, -.6, ['#c9812f', 0, .8, 0]); person(b, 74, -26, 2.6); person(b, 128, -48, 2.2, ['#c9812f', 0, .8, 0]); person(b, 134, -40, 3.6); s.add(mesh(b.bake(1 / 90), mat)); for (const [x, z, r] of [[-250, -60, .3], [-222, -70, .1], [246, -84, -.3]]) { const m = crateMesh(mat); m.position.set(x, 0, z); m.rotation.y = r; s.add(m); }
    this.fx = new Fx(s, '#c9c8c2'); this.list = []; this.t = 0; this.last = 0; this.shift = 0;
  }
  // show: [{ mech, paint, weapon }], one or three machines standing side by side
  set(show, shift) { this.shift = shift; const k = JSON.stringify(show); if (k === this.k) return; this.k = k; for (const m of this.list) m.dispose(); this.list = show.map((o, i) => { const m = new Mech(o); m.px = (i - (show.length - 1) / 2) * 118; m.root.scale.setScalar(show.length > 1 ? .92 : 1.12); this.s.add(m.root); return m; }); }
  start() { if (this.on) return; this.on = true; this.g.use(this.s, .2); this.last = performance.now(); const f = t => { if (!this.on) return; requestAnimationFrame(f); this.frame(t); }; requestAnimationFrame(f); }
  stop() { this.on = false; }
  frame(t) {
    const raw = Math.max(0, (t - this.last) / 1000), dt = Math.min(.05, raw); this.last = t; this.t += dt; this.g.watch(raw); const one = this.list.length === 1, c = this.g.cam;
    this.list.forEach((m, i) => { const a = 1.12 + Math.sin(this.t * .22 + i) * (one ? .34 : .16); m.update(dt, m.px, one ? 14 : 0, a, a + Math.sin(this.t * .5 + i * 2) * .16, 0, 0); });
    c.fov = 30; c.setViewOffset(this.g.w, this.g.h, this.shift, 0, this.g.w, this.g.h); c.position.set(0, one ? 92 : 96, one ? 272 : 400); c.lookAt(0, one ? 40 : 34, 0); c.updateMatrixWorld(); if (Math.random() < dt * .8) this.fx.smoke(-100 + Math.random() * 200, 2, -190, 1, 34, 3, .14, '#ffffff', 16); this.fx.step(dt, 0, 0); this.fx.flush(); this.g.render();
  }
}

export class Art {
  constructor(stage) { this.g = stage; this.c = new Map(); }
  // Pictures of a brass slug and four kinds of scrap, each turning once in 16 steps. They fly across the screen when you are paid.
  bits() {
    const G = this.g, old = { sun: G.sun, dir: G.dir, span: G.span }, r = G.r, N = 16, P = 64, w = N * P, h = BITS.length * P, s = new THREE.Scene(), mat = makeMaterial('#ffffff', 1); G.light(s, STUDIO, 200); s.environmentIntensity = 1.15; const rim = new THREE.DirectionalLight('#fff0d8', 2.2); rim.position.set(-60, 40, 80); s.add(rim);
    BITS.forEach((f, y) => { const b = new Build(); f(b); const g = b.bake(1 / 30), k = 9 / g.boundingSphere.radius; for (let x = 0; x < N; x++) { const m = mesh(g, mat, false), a = x / N * PI * 2; m.position.set((x - N / 2 + .5) * 22, ((BITS.length - 1) / 2 - y) * 22, 0); m.quaternion.setFromEuler(new THREE.Euler(y ? .5 : 1.15, 0, .35)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, .35, .2).normalize(), a)); m.scale.setScalar(k); s.add(m); } });
    const cam = new THREE.OrthographicCamera(-N * 11, N * 11, BITS.length * 11, -BITS.length * 11, 1, 400); cam.position.set(0, 0, 200); cam.lookAt(0, 0, 0); r.setRenderTarget(null); r.setPixelRatio(1); r.setSize(w * 2, h * 2, false); r.setClearColor(0, 0); r.render(s, cam);
    const c = canvas(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 5; g.shadowOffsetY = 2; g.drawImage(r.domElement, 0, 0, w, h); Object.assign(G, old); G.build(); return c;
  }
  // A picture of an enemy from a Salvage Run.
  foe(id) {
    const key = 'foe ' + id; if (this.c.has(key)) return this.c.get(key); const G = this.g, old = { sun: G.sun, dir: G.dir, span: G.span }, r = G.r, w = 150, h = 120, m = new Mech({ mech: id, weapon: id === 'rival' ? 'gatling' : 'none', glow: '#ff3a20' }), o = m.root, s = new THREE.Scene(); for (let i = 0; i < 12; i++) m.update(.05, 0, 0, 0, 0, 0, 0); G.light(s, STUDIO, 160); s.environmentIntensity = 1; const rim = new THREE.DirectionalLight('#cfe0ff', 2); rim.position.set(60, 60, -80); s.add(rim, o); o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(20, w / h, 1, 3000), D = new THREE.Vector3(.8, .5, .62).normalize(), v = new THREE.Vector3(); let d = 400; for (let i = 0; i < 5; i++) { cam.position.copy(c).addScaledVector(D, d); cam.lookAt(c); cam.updateMatrixWorld(); let x = 0, y = 0; for (let k = 0; k < 8; k++) { v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(cam); x = Math.max(x, Math.abs(v.x)); y = Math.max(y, Math.abs(v.y)); } d *= Math.max(x, y) * .94; } cam.position.copy(c).addScaledVector(D, d); cam.lookAt(c);
    r.setRenderTarget(null); r.setPixelRatio(1); r.setSize(w * 2, h * 2, false); r.setClearColor(0, 0); r.render(s, cam); const A = canvas(w, h), g = A.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(r.domElement, 0, 0, w, h); m.dispose(); const out = A.toDataURL(); this.c.set(key, out); Object.assign(G, old); G.build(); return out;
  }
  // Renders a weapon on its own, in full colour and as a green silhouette for the arena display.
  gun(id) {
    if (this.c.has(id)) return this.c.get(id); const G = this.g, old = { sun: G.sun, dir: G.dir, span: G.span }, r = G.r, w = 180, h = 104, o = gunMesh(id), s = new THREE.Scene(); G.light(s, STUDIO, 120); s.environmentIntensity = 1; const rim = new THREE.DirectionalLight('#cfe0ff', 2.4); rim.position.set(60, 60, -80); s.add(rim, o); o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(20, w / h, 1, 3000), D = new THREE.Vector3(.36, .3, .88).normalize(), v = new THREE.Vector3(); let d = 300; for (let i = 0; i < 5; i++) { cam.position.copy(c).addScaledVector(D, d); cam.lookAt(c); cam.updateMatrixWorld(); let x = 0, y = 0; for (let k = 0; k < 8; k++) { v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).project(cam); x = Math.max(x, Math.abs(v.x)); y = Math.max(y, Math.abs(v.y)); } d *= Math.max(x, y) * 1.02; } cam.position.copy(c).addScaledVector(D, d); cam.lookAt(c);
    r.setRenderTarget(null); r.setPixelRatio(1); r.setSize(w * 2, h * 2, false); r.setClearColor(0, 0); r.render(s, cam); const A = canvas(w, h), g = A.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(r.domElement, 0, 0, w, h);
    const B = canvas(w, h), q = B.getContext('2d'), im = g.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { const l = Math.min(1, (im.data[i] + im.data[i + 1] + im.data[i + 2]) / 420 + .22); im.data[i] = 120 * l; im.data[i + 1] = 255 * l; im.data[i + 2] = 140 * l; } q.putImageData(im, 0, 0); const out = [A.toDataURL(), B.toDataURL()]; this.c.set(id, out); Object.assign(G, old); G.build(); return out;
  }
}
