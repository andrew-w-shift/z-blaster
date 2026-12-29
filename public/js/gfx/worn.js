// What a mech carries on its hull in a Salvage Run: every one of these parts shows an upgrade you have picked.
const PI = Math.PI;
// Where things fit. S: shoulder, F: front, B: back, R and M: the two places on the roof, k: how big
const SPOT = {
  scout: { S: [-1, 17, 18], F: [23, 6, 0], B: [-16, 11, 0], R: [-8, 24, -8], M: [-8, 24, 8], k: .78 },
  hunter: { S: [0, 21, 20], F: [18, 8, 0], B: [-20, 13, 0], R: [-15, 29, -11], M: [-18, 28, 9], k: .92 },
  tank: { S: [-1, 29, 25], F: [25, 8, 0], B: [-24, 15, 0], R: [-3, 37, -14], M: [-3, 37, 13], k: 1.12 }
};
// Every part is drawn around the place it is bolted to. n: how many steps you have
const PART = {
  armor: ['S', 1, (b, n) => { for (let i = 0; i < Math.ceil(n / 2); i++) b.plate([[13 - i * 2, -6], [10 - i * 2, 5 + i], [-9 + i, 6 + i], [-13 + i * 2, -5], [-6, -11], [7, -11]], 2.6, i % 2 ? 'hazard' : 'steel', [0, -3, 8.5 + i * 3.1], null, { bevel: .9 }); for (const [x, y] of [[9, -5], [6, 1], [-6, 2], [-9, -5]]) b.ball(1.1, 'dark', [x, y, 8.7 + Math.ceil(n / 2) * 3.1 - 2], [1, 1, .6], 8); if (n > 3) b.plate([[11, 0], [7, 5], [-8, 5], [-12, 0]], 15, 'gun', [0, 3, 2], null, { bevel: 1.1 }); }],
  ram: ['F', 0, (b, n) => { b.plate([[0, -9], [5, -10], [7, -2], [4, 6], [0, 6]], 28 + n, 'steel', [0, 0, 0], null, { bevel: 1.2 }); for (const z of [-10, 0, 10]) b.box(1.4, 11, 3, 'hazard', [6.8, -3, z], [0, 0, -.16], .3); }],
  thorn: ['S', 1, (b, n) => { for (let i = 0; i < 2 + n; i++) { const a = (i / (1 + n) - .5) * 2; b.at([a * 8, 3, 6], [.9 - Math.abs(a) * .2, 0, -a * .6], 1, () => b.cyl(2.4, 2.8, 2, 'dark', [0, 0, 0], null, 12, .3).lathe([[2.1, 0], [1.2, 6], [.1, 13]], 'steel', [0, 1, 0], null, 12)); } }],
  porcupine: ['S', 1, b => { for (let i = 0; i < 7; i++) b.at([-9 + i * 3, 1 - Math.abs(i - 3) * .6, 9], [1.35 + (i % 2) * .4, 0, (i - 3) * -.2], 1, () => b.lathe([[1.4, 0], [.8, 8], [.1, 17]], i % 2 ? 'hot' : 'brass', [0, 0, 0], null, 10)); }],
  rack: ['R', 0, (b, n) => { b.box(17, 5 + 4.4 * Math.ceil(n / 2), 13, 'olive', [0, 2.6 * Math.ceil(n / 2) + 1, 0], [0, 0, .12], 1.1).box(15, 3, 9, 'gun', [0, 0, 0], null, .7); for (let i = 0; i < n * 2; i++) b.at([8.6, 3 + Math.floor(i / 4) * 4.8, -4.7 + i % 4 * 3.1], [0, 0, .12], 1, () => b.ball(1.5, 'red', [0, 0, 0], [1.6, 1, 1], 12)); }],
  mortar: ['M', 0, (b, n) => { b.cyl(6, 7, 4, 'gun', [0, 1, 0], null, 24, .8); for (let i = 0; i < Math.min(3, n); i++) b.at([0, 3, (i - (Math.min(3, n) - 1) / 2) * 7.4], [0, 0, .95], 1, () => b.rod(3.4, 17, 'olive', [5, 0, 0], 'x', 22).rod(4.2, 3, 'gun', [13, 0, 0], 'x', 22).rod(2.6, 1.2, 'dark', [14.6, 0, 0], 'x', 18).ring(3.7, .7, 'hazard', [6, 0, 0], [0, PI / 2, 0], 22)); }],
  static: ['B', 0, (b, n) => { b.rod(1.8, 19 + n * 3, 'gun', [-3, 9 + n, 0], 'y', 14).box(6, 6, 9, 'rubber', [-1, 0, 0], null, .8); for (let i = 0; i < 1 + n; i++) b.ring(5.4 - i * .7, 1, i % 2 ? 'volt' : 'copper', [-3, 6 + i * 4, 0], [PI / 2, 0, 0], 26); b.ball(3.4, 'volt', [-3, 20 + n * 2.6, 0], null, 18); }],
  power: ['B', 1, (b, n) => { const l = 9 + n * 1.6; b.at([-1, 2, 7], [0, 0, .5], 1, () => b.rod(2.5, l, 'steel', [0, l / 2, 0], 'y', 16).rod(3.1, 2.4, 'dark', [0, l, 0], 'y', 16).ball(1.9, 'hot', [0, l + 1, 0], [1, .4, 1], 12)); if (n > 4) b.at([-2, 0, 11.4], [.12, 0, .7], 1, () => b.rod(2, l * .8, 'steel', [0, l * .4, 0], 'y', 14).ball(1.6, 'hot', [0, l * .8 + .6, 0], [1, .4, 1], 10)); }],
  burn: ['B', 0, (b, n) => b.at([-4, -1, 5], null, .8 + n * .12, () => b.cyl(3.8, 3.8, 13, 'red', [0, 0, 0], null, 20, 1.4).ring(3.9, .5, 'hazard', [0, 0, 0], [PI / 2, 0, 0], 20).cyl(1.2, 1.2, 3, 'brass', [0, 8, 0], null, 12, .3))],
  cold: ['B', 0, (b, n) => b.at([-4, -1, -5], null, .8 + n * .16, () => b.cyl(3.8, 3.8, 13, 'chrome', [0, 0, 0], null, 20, 1.4).ring(3.9, .6, 'volt', [0, 2, 0], [PI / 2, 0, 0], 20).cyl(1.2, 1.2, 3, 'brass', [0, 8, 0], null, 12, .3))],
  shield: ['F', 1, (b, n) => b.at([-9, 9, 11], null, .7 + n * .08, () => b.cyl(3.4, 4, 3, 'gun', [0, 0, 0], null, 18, .6).ball(2.5, 'volt', [0, 2.6, 0], null, 16).ring(3.6, .5, 'steel', [0, 2.8, 0], [PI / 2, 0, 0], 22))],
  apex: ['B', 0, (b, n) => { b.at([-7, 15, 0], [0, PI / 2, 0], 1, () => { b.ring(15, 1.9, 'brass', [0, 0, 0], null, 44).ring(10.6, .8, 'copper', [0, 0, 0], null, 36).cyl(3, 3, 3, 'brass', [0, 0, 0], [PI / 2, 0, 0], 20, .6); for (let i = 0; i < 8; i++) b.at([0, 0, 0], [0, 0, i * PI / 4], 1, () => { b.box(1.4, 12, 1.4, 'brass', [0, 8, 0], null, .3).lathe([[2.4, 0], [1.3, 5], [.1, 10]], i % 2 ? 'hot' : 'brass', [0, 16, 0], null, 12); }); if (n > 1) b.ring(26, 1.2, 'brass', [0, 0, 0], null, 52); }); b.rod(1.8, 13, 'gun', [-4, 6, 0], 'y', 12); }]
};
// Which of them belong on this mech. Returns [name, how to build it] for each
export function dress(mech, up) {
  const A = SPOT[mech === 'rival' ? 'hunter' : mech], x = up?.x; if (!A || !x) return []; const put = (id, n) => { const [at, both, fn] = PART[id], [px, py, pz] = A[at]; return [mech + id + n, b => { const f = () => b.at([px, py, pz], null, A.k, () => fn(b, n)); both ? b.mirror(f) : f(); }]; }, L = [], top = Object.keys(x).filter(q => /^(top|alt)_/.test(q) && x[q]).length;
  if (x.armor) L.push(put('armor', x.armor)); if (x.armor > 3 || x.bull) L.push(put('ram', x.armor || 1)); if (x.porcupine) L.push(put('porcupine', 1)); else if (x.thorn) L.push(put('thorn', x.thorn)); for (const id of ['rack', 'mortar', 'power', 'burn', 'cold', 'shield']) if (x[id]) L.push(put(id, x[id])); if (x.static) L.push(put('static', x.static + (x.dynamo ? 2 : 0))); if (top) L.push(put('apex', top)); return L;
}
