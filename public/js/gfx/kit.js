// Modelling kit: bevelled plates and lathed parts baked into single meshes with per-vertex paint, metalness, roughness and glow.
import * as THREE from 'three';
import { armorMaps, decalSheet } from './textures.js';

export const MAT = { // colour, metalness, roughness, glow
  A: ['A', .25, .42, 0], B: ['B', .3, .5, 0], dark: ['#23262b', .75, .5, 0], gun: ['#3a3f46', .9, .36, 0], steel: ['#8d949b', 1, .3, 0], chrome: ['#b9c0c6', 1, .3, 0],
  rubber: ['#17181a', 0, .85, 0], brass: ['#8d7644', 1, .4, 0], copper: ['#8a5a40', 1, .42, 0], olive: ['#5d5c39', .3, .55, 0], wood: ['#8a6a44', 0, .8, 0], conc: ['#8f8f8a', 0, .85, 0], glass: ['#0b1218', .6, .06, 0], hazard: ['#c08e1c', .2, .5, 0], red: ['#b32d1c', .2, .45, 0], bone: ['#d9d3c4', .1, .55, 0], rust: ['#6e3a22', .5, .8, 0],
  glow: ['#ffffff', 0, .4, 1], hot: ['#ff8a2a', 0, .4, 2], toxic: ['#4f9a12', 0, .2, 2], volt: ['#3f9fd8', 0, .3, 2], heal: ['#1fa862', 0, .3, 2], lamp: ['#ffd98a', 0, .3, 2], beam: ['#40ff68', 0, .3, 2], plasma: ['#48d860', 0, .3, 2]
};
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class Build {
  constructor(paint) { this.paint = paint || { a: '#888888', b: '#333333' }; this.g = []; this.dec = []; this.stack = [new THREE.Matrix4()]; }
  get m() { return this.stack[this.stack.length - 1]; }
  at(p, r, s, fn) { const q = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), typeof s === 'number' ? V(s, s, s) : s ? V(...s) : V(1, 1, 1)); this.stack.push(this.m.clone().multiply(q)); fn(); this.stack.pop(); return this; }
  mirror(fn) { fn(1); this.at([0, 0, 0], null, [1, 1, -1], () => fn(-1)); return this; }
  put(geo, mat, p = [0, 0, 0], r, s, edge = 0) { this.at(p, r, s, () => this.g.push({ geo: geo.index ? geo.toNonIndexed() : geo, mat, m: this.m.clone(), edge })); return this; }
  // 2D outline extruded along an axis with a bevel. axis z: outline in x,y. axis y: outline in x,z. axis x: outline in z,y.
  plate(pts, depth, mat, p, r, { axis = 'z', bevel = .9, hole } = {}) {
    const S = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1]))); if (hole) S.holes.push(new THREE.Path(hole.map(q => new THREE.Vector2(q[0], q[1]))));
    const d = Math.max(.05, depth - bevel * 2), g = new THREE.ExtrudeGeometry(S, { depth: d, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 10 }); g.translate(0, 0, -d / 2);
    const n = g.attributes.normal, w = new Float32Array(n.count); for (let i = 0; i < n.count; i++) { const z = Math.abs(n.getZ(i)); w[i] = z > .15 && z < .97 ? 1 : 0; } g.setAttribute('wear', new THREE.BufferAttribute(w, 1));
    if (axis === 'y') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateY(Math.PI / 2); return this.put(g, mat, p, r);
  }
  box(w, h, d, mat, p, r, bevel = .8) { const c = Math.min(bevel * 1.2, w * .3, h * .3), x = w / 2, y = h / 2; return this.plate([[-x + c, -y], [x - c, -y], [x, -y + c], [x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c]], d, mat, p, r, { bevel: Math.min(bevel, d * .3) }); }
  // Turned part around Y. profile: [radius, height] pairs.
  lathe(prof, mat, p, r, seg = 24, s) { if (prof[0][1] > prof[prof.length - 1][1]) prof = [...prof].reverse(); const g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(Math.max(q[0], .001), q[1])), seg); return this.put(g, mat, p, r, s, .5); }
  cyl(r0, r1, h, mat, p, r, seg = 20, b = .5) { b = Math.min(b, r0 * .4 + .01, h * .3); const c = Math.min(b, r1 * .5); const g = new THREE.LatheGeometry([[0, -h / 2], [r0 - b, -h / 2], [r0 - b, -h / 2], [r0, -h / 2 + b], [r0, -h / 2 + b], [r1, h / 2 - c], [r1, h / 2 - c], [r1 - c, h / 2], [r1 - c, h / 2], [0, h / 2]].map(q => new THREE.Vector2(Math.max(q[0], .001), q[1])), seg); g.computeVertexNormals(); return this.put(g.toNonIndexed(), mat, p, r, null, .6); }
  rod(r, len, mat, p, dir = 'x', seg = 16, r2) { return this.cyl(r, r2 ?? r, len, mat, p, dir === 'x' ? [0, 0, -Math.PI / 2] : dir === 'z' ? [Math.PI / 2, 0, 0] : null, seg, .35); }
  ball(r, mat, p, s, seg = 24) { return this.put(new THREE.SphereGeometry(r, seg, seg * .7 | 0), mat, p, null, s); }
  ring(R, t, mat, p, r, seg = 28) { return this.put(new THREE.TorusGeometry(R, t, 10, seg), mat, p, r); }
  tube(pts, r, mat, seg = 20) { return this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q))), seg, r, 8), mat); }
  decal(cell, w, h, p, r) { this.at(p, r, null, () => { const g = new THREE.PlaneGeometry(w, h).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, ((cell & 3) + .02 + u.getX(i) * .96) / 4, 1 - ((cell >> 2) + .02 + (1 - u.getY(i)) * .96) / 4); g.applyMatrix4(this.m); this.dec.push(g); }); return this; }

  bake(uvScale = 1 / 62) {
    let n = 0; for (const q of this.g) n += q.geo.attributes.position.count; const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3), M = new Float32Array(n * 3), v = V(), k = V(), nm = new THREE.Matrix3(), col = new THREE.Color(); let o = 0;
    this.g.forEach((q, gi) => {
      const p = q.geo.attributes.position, nn = q.geo.attributes.normal, w = q.geo.attributes.wear, flip = q.m.determinant() < 0; let mat = typeof q.mat === 'string' ? MAT[q.mat] : q.mat; nm.getNormalMatrix(q.m);
      const cs = mat[0] === 'A' ? this.paint.a : mat[0] === 'B' ? this.paint.b : mat[0]; const ox = (gi * .37) % 1, oy = (gi * .61) % 1;
      for (let i = 0; i < p.count; i++) {
        const j = flip ? i - i % 3 + [0, 2, 1][i % 3] : i, t = o + i; v.fromBufferAttribute(p, j).applyMatrix4(q.m); k.fromBufferAttribute(nn, j).applyMatrix3(nm).normalize();
        P[t * 3] = v.x; P[t * 3 + 1] = v.y; P[t * 3 + 2] = v.z; N[t * 3] = k.x; N[t * 3 + 1] = k.y; N[t * 3 + 2] = k.z;
        const ax = Math.abs(k.x), ay = Math.abs(k.y), az = Math.abs(k.z); let a, b; if (ay >= ax && ay >= az) { a = v.x; b = v.z; } else if (ax >= az) { a = v.z; b = v.y; } else { a = v.x; b = v.y; } U[t * 2] = a * uvScale + ox; U[t * 2 + 1] = b * uvScale + oy;
        const e = w ? w.getX(j) : 0, glow = mat[3]; col.set(cs); let f = glow ? 1 : (k.y < -.3 ? .55 : .86 + k.y * .14);
        if (e && !glow) { const z = mat[0] === 'A' || mat[0] === 'B' ? .5 : .3; col.lerp(EDGE, z); f *= 1.25; }
        C[t * 3] = col.r * f; C[t * 3 + 1] = col.g * f; C[t * 3 + 2] = col.b * f; M[t * 3] = e && !glow ? Math.max(mat[1], .65) : mat[1]; M[t * 3 + 1] = e ? mat[2] * .75 : mat[2]; M[t * 3 + 2] = glow;
      } o += p.count;
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 3)); g.computeBoundingSphere();
    if (this.dec.length) { const cnt = this.dec.reduce((s, d) => s + d.attributes.position.count, 0), d = new THREE.BufferGeometry(); for (const [name, sz] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new Float32Array(cnt * sz); let q = 0; for (const x of this.dec) { A.set(x.attributes[name].array, q); q += x.attributes[name].array.length; } d.setAttribute(name, new THREE.BufferAttribute(A, sz)); } g.userData.decal = d; }
    return g;
  }
}
const EDGE = new THREE.Color('#b9b4a8');

// One shader for every solid object. uGlow tints team lights, uFlash whitens on hits, uFade ghosts spawn protection.
export function makeMaterial(glow = '#ffffff', power = 3.2) {
  const T = armorMaps(), m = new THREE.MeshStandardMaterial({ vertexColors: true, map: T.map, normalMap: T.normal, roughnessMap: T.rough, metalness: 1, roughness: 1, normalScale: new THREE.Vector2(.75, .75), envMapIntensity: 1 });
  m.userData.u = { uGlow: { value: new THREE.Color(glow) }, uPower: { value: power }, uFlash: { value: 0 }, uHeat: { value: 0 }, uFade: { value: 1 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMat; varying vec3 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = aMat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMat; uniform vec3 uGlow; uniform float uPower, uFlash, uHeat, uFade;')
      .replace('#include <color_fragment>', '#ifdef USE_COLOR\nif (vMat.z > .5) diffuseColor.rgb = vec3(.02); else diffuseColor.rgb *= vColor.rgb;\n#endif\nif (uFade < .99) { vec2 q = mod(floor(gl_FragCoord.xy), 2.); if (q.x + q.y * 2. > uFade * 4.) discard; }')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(vMat.y * roughnessFactor * 1.7, .04, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (vMat.z > 1.5) totalEmissiveRadiance += vColor.rgb * uPower; else if (vMat.z > .5) totalEmissiveRadiance += uGlow * uPower;\ntotalEmissiveRadiance += vec3(1., .86, .7) * uFlash + vec3(1., .3, .05) * uHeat;');
  }; m.customProgramCacheKey = () => 'plate'; return m;
}
let decMat; export const decalMaterial = () => decMat ||= new THREE.MeshStandardMaterial({ map: decalSheet(), transparent: true, metalness: .1, roughness: .6, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
export function mesh(geo, mat, shadow = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; if (geo.userData.decal) { const d = new THREE.Mesh(geo.userData.decal, decalMaterial()); d.receiveShadow = true; m.add(d); } return m; }
