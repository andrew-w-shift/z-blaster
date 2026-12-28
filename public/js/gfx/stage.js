// Renderer, lighting themes and post-processing shared by the hangar, the arenas and the weapon pictures.
import * as THREE from 'three';
import { EffectComposer } from 'jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'jsm/postprocessing/OutputPass.js';

const envs = new Map();
function envFor(renderer, sky, sun) {
  const k = sky.join() + sun.join(); if (envs.has(k)) return envs.get(k); const s = new THREE.Scene(), geo = new THREE.SphereGeometry(100, 48, 24), p = geo.attributes.position, c = new Float32Array(p.count * 3), [a, b, g] = sky.map(q => new THREE.Color(q)), q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 100; y > 0 ? q.copy(b).lerp(a, Math.pow(y, .5)).multiplyScalar(1.1) : q.copy(b).lerp(g, Math.min(1, -y * 5)).multiplyScalar(y < -.1 ? .5 : .8); q.toArray(c, i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const box = (col, k, pos, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m); }; const d = sun[2]; box(sun[0], 22, d.map(v => v * 80), 20, 20); box('#ffffff', 5, [-70, 30, -30], 22, 60); box('#ffffff', 3.4, [60, 45, -50], 60, 12); box('#bcd6ff', 3, [10, 40, 75], 70, 10);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .02).texture; pm.dispose(); envs.set(k, t); return t;
}

export class Stage {
  constructor(cv) {
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', alpha: true }); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = .86; this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.cam = new THREE.PerspectiveCamera(30, 1, 40, 6000);
    this.q = localStorage.getItem('tidewreck-gfx') || 'auto'; this.level = this.q === 'auto' ? 2 : +this.q; this.slow = 0; this.w = 1280; this.h = 728; this.zoom = 1;
  }
  // Size inside the console, in console pixels, and how much the console itself is scaled.
  size(w, h, zoom) { if (w === this.w && h === this.h && zoom === this.zoom) return; Object.assign(this, { w, h, zoom }); this.build(); }
  setQuality(q) { this.q = q; localStorage.setItem('tidewreck-gfx', q); this.level = q === 'auto' ? 2 : +q; this.slow = 0; this.build(); }
  // Automatic quality: step down after a sustained stretch of slow frames.
  watch(dt) { if (this.q !== 'auto' || !this.level || document.hidden || dt > .4) return; this.slow = dt > 1 / 42 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow > 4) { this.level--; this.slow = 0; this.build(); } }
  use(scene, bloom = .3) { this.scene = scene; Object.assign(this, scene.userData.rig); this.bloomK = bloom; this.build(); }
  build() {
    const L = this.level, d = Math.min((devicePixelRatio || 1) * this.zoom, [.8, 1.25, 2][L]); this.r.setPixelRatio(d); this.r.setSize(this.w, this.h, false); this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix(); if (!this.scene) return; this.comp?.dispose();
    const w = Math.round(this.w * d), h = Math.round(this.h * d), rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: [0, 2, 4][L] }); const c = this.comp = new EffectComposer(this.r, rt); c.setPixelRatio(1); c.setSize(w, h); c.addPass(new RenderPass(this.scene, this.cam)); if (L) { this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), this.bloomK, .3, 1.7); c.addPass(this.bloom); } c.addPass(new OutputPass());
    if (this.sun) { const s = [1024, 2048, 3072][L]; if (this.sun.shadow.mapSize.x !== s) { this.sun.shadow.mapSize.set(s, s); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; } }
  }
  light(scene, T, span = 820) {
    scene.environment = envFor(this.r, T.sky, T.sun); scene.environmentIntensity = .62; const [c, i, d] = T.sun, s = this.sun = new THREE.DirectionalLight(c, i); this.dir = new THREE.Vector3(...d).normalize(); s.castShadow = true; const n = [1024, 2048, 3072][this.level]; s.shadow.mapSize.set(n, n); Object.assign(s.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 100, far: 3200 }); s.shadow.bias = -.0004; s.shadow.normalBias = 1.2; s.shadow.radius = 2.5; this.span = span; scene.add(s, s.target, new THREE.HemisphereLight(...T.hemi)); scene.userData.rig = { sun: s, dir: this.dir, span }; this.follow(0, 0);
  }
  follow(x, z) { const k = this.span * 2 / this.sun.shadow.mapSize.x * 8; x = Math.round(x / k) * k; z = Math.round(z / k) * k; this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(this.dir, 1500); this.sun.target.updateMatrixWorld(); }
  render() { this.comp.render(); }
}
// Small neutral studio used for the weapon pictures.
export const STUDIO = { sky: ['#8fa3bd', '#f1e4d2', '#4a4650'], sun: ['#fff1dc', 4.2, [-.5, .75, .6]], hemi: ['#cfe0ff', '#6a5850', 1] };
