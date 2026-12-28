// Every mech and weapon in Z-blaster. +x is forward, y is up, units match the game world.
import * as THREE from 'three';
import { Build, makeMaterial, mesh } from './kit.js';
import { PAINTS } from '../../shared/defs.js';

// Team colours cover much more of the mech than paint does, so that both sides are easy to tell apart.
const TEAM = { ours: { a: '#3f6f9e', b: '#1f6fe0' }, theirs: { a: '#9e4436', b: '#e02a1a' } };
const PI = Math.PI, trim = id => TEAM[id]?.b || (PAINTS.find(p => p.id === id) || PAINTS[0]).b;
const around = (b, n, fn, p = [0, 0, 0]) => { for (let i = 0; i < n; i++) b.at(p, [i * PI * 2 / n, 0, 0], 1, () => fn(i)); };

/* ---------- weapons: origin at the mount, barrel along +x ---------- */
export const WEAPONS = {
  saw(b) { b.box(14, 8, 7, 'gun', [0, 0, 0]).box(12, 3, 8, 'B', [-1, 4, 0]).box(14, 3.4, 3, 'steel', [11, 0, -2.6], null, .6).box(14, 3.4, 3, 'steel', [11, 0, 2.6], null, .6).cyl(3, 3, 8, 'dark', [18, 0, 0], [PI / 2, 0, 0], 16); b.at([18, 0, 0], null, 1, () => { b.cyl(10.4, 10.4, 1.3, 'chrome', [0, 0, 0], [PI / 2, 0, 0], 40, .3); for (let i = 0; i < 18; i++) b.at([0, 0, 0], [0, 0, i * PI / 9], 1, () => b.plate([[-1.6, 9.8], [1.8, 9.8], [2.6, 13.4]], 1.4, 'steel', [0, 0, 0], null, { bevel: .2 })); }); b.plate([[2, 11.5], [18, 12.5], [18, 14.5], [0, 14]], 4, 'hazard', [6, -1, 0], null, { bevel: .5 }); },
  gun(b) { b.box(15, 8, 7, 'gun', [1, 0, 0]).box(10, 3, 8, 'B', [0, 4.2, 0]).cyl(5.2, 5.2, 6, 'brass', [-2, -4.6, 0], [PI / 2, 0, 0], 20); for (let i = 0; i < 8; i++) b.box(1, 1.2, 6.6, 'dark', [-2 + Math.cos(i * PI / 4) * 5.2, -4.6 + Math.sin(i * PI / 4) * 5.2, 0], [0, 0, i * PI / 4], .2);
    for (const z of [-2, 2]) { b.rod(1.35, 18, 'steel', [15, 1, z]).rod(2, 9, 'dark', [11, 1, z]); for (let i = 0; i < 4; i++) b.ring(2.1, .35, 'gun', [8 + i * 2, 1, z], [0, PI / 2, 0], 14); } b.box(3.4, 5, 8.4, 'dark', [23, 1, 0], null, .7); },
  cannon(b) { b.box(16, 11, 10, 'gun', [-2, 0, 0], null, 1.2).box(12, 3, 11, 'B', [-3, 5.6, 0]).cyl(8.4, 8.4, 9, 'dark', [9, -1.4, 0], [0, 0, PI / 2], 24, 1); for (let i = 0; i < 6; i++) b.cyl(2.1, 2.1, 9.8, 'olive', [9, -1.4 + Math.sin(i * PI / 3) * 5.2, Math.cos(i * PI / 3) * 5.2], [0, 0, PI / 2], 12, .3); b.cyl(4.8, 4.8, 15, 'gun', [21, 1, 0], [0, 0, PI / 2], 20, .8).cyl(5.6, 5.6, 4, 'steel', [28, 1, 0], [0, 0, PI / 2], 20, .8).cyl(3.6, 3.6, 4.4, 'dark', [28.2, 1, 0], [0, 0, PI / 2], 18, .1); },
  mine(b) { b.box(14, 10, 10, 'gun', [0, 0, 0], null, 1).cyl(7.4, 7.4, 9, 'dark', [8, -2, 0], [PI / 2, 0, 0], 26, .8); for (let i = 0; i < 5; i++) b.cyl(2.1, 2.1, 10, 'hazard', [8 + Math.cos(i * PI * .4) * 4.6, -2 + Math.sin(i * PI * .4) * 4.6, 0], [PI / 2, 0, 0], 14); b.box(10, 3, 11, 'B', [-1, 5.4, 0]).box(2, 2, 2, 'hot', [14, 3, 0], null, .3); },
  flame(b) { b.box(10, 8, 7, 'gun', [-1, 0, 0]).cyl(4.2, 4.2, 14, 'copper', [-2, 5.6, 0], [0, 0, PI / 2], 20, 1.6).ring(4.3, .5, 'dark', [2, 5.6, 0], [0, PI / 2, 0]).ring(4.3, .5, 'dark', [-6, 5.6, 0], [0, PI / 2, 0]); b.rod(2.2, 14, 'steel', [10, 0, 0]); for (let i = 0; i < 5; i++) b.ring(3, .7, 'copper', [6 + i * 2, 0, 0], [0, PI / 2, 0], 18); b.lathe([[2.2, 0], [3, 1], [5.4, 6], [5.8, 7], [4.8, 7], [2, 1.5]], 'dark', [16, 0, 0], [0, 0, -PI / 2], 20).ball(2, 'hot', [18, 0, 0]).tube([[3, 6, 0], [7, 6, 2], [9, 2.4, 2]], .8, 'brass').cyl(1.6, 1.6, .8, 'bone', [-1, 6, 4.4], [PI / 2, 0, 0], 14); },
  shock(b) { b.box(12, 10, 10, 'gun', [-1, 0, 0], null, 1).lathe([[0, 0], [5, 0], [9, 5], [10.4, 10], [9.4, 11], [7, 6], [0, 4]], 'steel', [5, 0, 0], [0, 0, -PI / 2], 30).ring(8, 1.1, 'volt', [13.6, 0, 0], [0, PI / 2, 0]).ring(5, .8, 'volt', [11.6, 0, 0], [0, PI / 2, 0]).ball(2.4, 'volt', [10, 0, 0]).box(9, 3, 11, 'B', [-2, 5.6, 0]); around(b, 6, () => b.box(7, 1.6, 2.4, 'dark', [8, 7.6, 0], [0, 0, .7], .3)); },
  rocket(b) { b.box(22, 15, 15, 'gun', [4, 1, 0], null, 1.4).box(16, 3, 16, 'B', [2, 8.6, 0], null, .8).box(2, 13, 13, 'dark', [15.2, 1, 0], null, .4); for (const y of [-2.8, 4.4]) for (const z of [-3.7, 3.7]) b.cyl(2.9, 2.9, 3, 'steel', [15.6, y, z], [0, 0, PI / 2], 16).ball(2, 'red', [17, y, z], [1.4, 1, 1], 14); b.box(6, 4, 16, 'dark', [-8, -2, 0], null, .6); },
  shotgun(b) { b.box(14, 9, 10, 'gun', [-1, 0, 0], null, 1).box(10, 3, 11, 'B', [-2, 4.8, 0]); for (const z of [-3, 3]) b.rod(3, 17, 'steel', [13, .6, z]).rod(3.8, 4, 'dark', [21, .6, z]); b.rod(1.4, 14, 'gun', [12, -3.6, 0]).box(6, 4, 9, 'dark', [11, -2.6, 0], null, .8); for (let i = 0; i < 4; i++) b.rod(1.2, 3, 'red', [-5 + i * 2.8, 1, 5.6], 'z', 10); },
  laser(b) { b.box(18, 8, 7, 'gun', [0, 0, 0], null, 1).box(14, 2.6, 8, 'B', [-1, 4.4, 0]).rod(2.6, 18, 'dark', [16, 0, 0]); for (let i = 0; i < 4; i++) b.ring(3.4, .8, 'steel', [10 + i * 3.6, 0, 0], [0, PI / 2, 0], 20); b.cyl(4, 3, 4, 'steel', [25, 0, 0], [0, 0, -PI / 2], 20).ball(2.4, 'beam', [26.6, 0, 0]).box(10, 1.2, 7.6, 'beam', [0, 0, 0], null, .2); },
  arc(b) { b.box(11, 9, 8, 'gun', [-1, 0, 0]).rod(1.8, 18, 'dark', [11, 0, 0]); for (let i = 0; i < 6; i++) b.ring(4.6 - i * .35, 1, 'copper', [5 + i * 2.2, 0, 0], [0, PI / 2, 0], 22); for (let i = 0; i < 3; i++) b.at([18, 0, 0], [i * PI * 2 / 3, 0, 0], 1, () => b.tube([[0, 3, 0], [4, 5, 0], [9, 2.6, 0]], .7, 'chrome', 10)); b.ball(2.7, 'volt', [21, 0, 0]).box(7, 3, 5, 'A', [-2, 5, 0]).tube([[-6, 0, 3], [-10, -3, 4], [-10, -8, 2]], .8, 'rubber').box(1.6, 6, 8.6, 'glow', [-3, 0, 0], null, .2); },
  rail(b) { b.box(18, 9, 8, 'gun', [-2, 0, 0], null, 1).box(13, 3, 9, 'B', [-3, 5, 0]).box(34, 2.6, 5, 'steel', [20, 3, 0], null, .6).box(34, 2.6, 5, 'steel', [20, -3, 0], null, .6).box(30, 1.6, 1.4, 'volt', [19, 0, 0], null, .2); for (let i = 0; i < 4; i++) b.box(2.4, 10, 7, 'dark', [9 + i * 8, 0, 0], null, .5); b.cyl(3.6, 3.6, 9, 'copper', [-6, -5.6, 0], [PI / 2, 0, 0], 18); },
  gatling(b) { b.box(13, 9, 9, 'gun', [0, 0, 0]).box(8, 4, 10, 'A', [-1, 3.6, 0]); b.rod(2, 13, 'steel', [12, 0, 0]); for (let i = 0; i < 6; i++) b.rod(1.75, 13, 'steel', [12, Math.sin(i * PI / 3) * 3.9, Math.cos(i * PI / 3) * 3.9]); b.cyl(6.6, 6.6, 3, 'dark', [9, 0, 0], [0, 0, PI / 2], 12).cyl(7, 7, 2.6, 'B', [17.4, 0, 0], [0, 0, PI / 2], 12); for (let i = 0; i < 5; i++) b.rod(1.1, 5, 'red', [-4 + i * 2.4, -5.4, 0], 'z', 10); b.box(2, 1.4, 9.4, 'glow', [4, 2, 0], null, .2); },
  plasma(b) { b.box(14, 11, 11, 'gun', [-2, 0, 0], null, 1.2).ball(6.6, 'plasma', [9, 0, 0]); around(b, 4, () => b.tube([[2, 6, 0], [9, 8.6, 0], [17, 5, 0]], 1.3, 'steel', 12)); b.cyl(5.6, 6.6, 7, 'dark', [19, 0, 0], [0, 0, -PI / 2], 22, 1).cyl(4, 4, 1, 'plasma', [22.6, 0, 0], [0, 0, PI / 2], 18, .2).box(10, 3, 12, 'B', [-3, 6, 0]); }
};
export const MINE = b => { b.cyl(9, 11, 3, 'dark', [0, 1.5, 0], null, 28, .6).cyl(8, 9, 3, 'gun', [0, 4, 0], null, 28, .8).cyl(3, 3, 2, 'glow', [0, 6, 0], null, 16, .4); for (let i = 0; i < 6; i++) b.at([0, 0, 0], [0, i * PI / 3, 0], 1, () => b.box(4, 2, 2.4, 'hazard', [8, 4.4, 0], [0, 0, -.3], .3)); };
export const MISSILE = b => { b.lathe([[0, 12], [2, 10], [3.2, 6], [3.2, -8], [2, -10], [0, -10]], 'bone', [0, 0, 0], [0, 0, -PI / 2], 18).ball(2.1, 'red', [9.6, 0, 0], [1.5, 1, 1], 14).ball(1.8, 'hot', [-10, 0, 0]); around(b, 4, () => b.plate([[-3, 3], [-9, 7], [-10, 7], [-9, 3]], .9, 'gun', [0, 0, 0], null, { bevel: .2 })); };

/* ---------- legs ---------- */
function legParts(kind, P) { const up = new Build(P), lo = new Build(P), ft = new Build(P), L = LEGS[kind]; L.make(up, lo, ft, L); return [up.bake(), lo.bake(), ft.bake()]; }
const LEGS = {
  sprint: { l1: 17, l2: 21, ankle: 4, make(u, l, f, { l1, l2 }) {
    u.cyl(5, 5, 7, 'dark', [0, 0, 0], [PI / 2, 0, 0], 20).plate([[-5, 3], [5, 4], [4.6, -8], [2.4, -l1 + 1], [-2.6, -l1 + 1], [-4.6, -7]], 7, 'A', [0, 0, 0]).plate([[-2, 1], [2.4, 1], [1, -l1 + 3], [-1, -l1 + 3]], 8.4, 'B', [0, 0, 0], null, { bevel: .5 }).cyl(3.6, 3.6, 8, 'steel', [0, -l1, 0], [PI / 2, 0, 0], 18);
    l.plate([[-3.4, -1], [3, -1], [2.6, -9], [1.6, -l2 + 1], [-1.6, -l2 + 1], [-2.4, -9]], 5.4, 'gun').plate([[1.4, -3], [4.4, -4], [3.6, -12], [1.8, -15]], 6.4, 'A', [0, 0, 0], null, { bevel: .6 }).rod(.9, 13, 'chrome', [-3.4, -8, 0], 'y', 10).cyl(2.6, 2.6, 6.4, 'steel', [0, -l2, 0], [PI / 2, 0, 0], 16);
    for (const a of [-.42, .42]) f.at([0, 0, 0], [0, a, 0], 1, () => f.plate([[-1, 2.6], [4, 2], [12, -2], [12.6, -4], [-1, -4]], 4.2, 'A', [0, 0, 0])); f.plate([[1, 2], [-6, -1], [-8, -4], [1, -4]], 5, 'gun').box(6, 1.4, 9, 'rubber', [3, -3.6, 0], null, .3); } },
  strut: { l1: 20, l2: 24, ankle: 4, make(u, l, f, { l1, l2 }) {
    u.cyl(5.6, 5.6, 8, 'dark', [0, 0, 0], [PI / 2, 0, 0], 20).plate([[-5, 4], [5, 4], [4.4, -l1 + 3], [2, -l1], [-3, -l1], [-5, -8]], 8, 'A', [0, 0, 0], null, { bevel: 1 }).box(4, l1 - 6, 9.6, 'gun', [-1, -l1 / 2, 0], null, .8).cyl(4.2, 4.2, 9.6, 'steel', [0, -l1, 0], [PI / 2, 0, 0], 18);
    l.plate([[-4, 0], [4, 0], [2.4, -l2], [-2, -l2]], 6, 'gun').plate([[1, 4], [6.4, 2], [5, -12], [2.4, -17]], 8.4, 'A', [0, 0, 0], null, { bevel: .9 }).plate([[2, 2.4], [7, .6], [6, -6], [3, -7]], 5, 'B', [0, 0, 0], null, { bevel: .6 }); for (const z of [-3.6, 3.6]) l.rod(.9, 15, 'chrome', [-4, -9, z], 'y', 10); l.cyl(3.2, 3.2, 8, 'steel', [0, -l2, 0], [PI / 2, 0, 0], 16);
    f.plate([[-8, -4], [-7, 0], [-1, 3], [5, 2.4], [13, -2], [13.6, -4]], 10, 'A', [0, 0, 0], null, { bevel: 1 }).box(20, 1.6, 11, 'rubber', [2.6, -3.8, 0], null, .4); for (const z of [-3.4, 3.4]) f.box(7, 2.6, 3, 'gun', [10, -1.6, z], [0, 0, -.35], .5); } },
  heavy: { l1: 15, l2: 17, ankle: 5, make(u, l, f, { l1, l2 }) {
    u.cyl(7.4, 7.4, 10, 'dark', [0, 0, 0], [PI / 2, 0, 0], 22).plate([[-7, 6], [7, 6], [7, -l1 + 3], [4, -l1], [-4, -l1], [-7, -l1 + 4]], 11, 'A', [0, 0, 0], null, { bevel: 1.4 }).plate([[-4, 3], [4, 3], [4, -7], [-4, -7]], 13, 'B', [0, 0, 0], null, { bevel: .8 }).cyl(5.2, 5.2, 13, 'steel', [0, -l1, 0], [PI / 2, 0, 0], 20);
    l.plate([[-6, 1], [6, 1], [7, -l2 + 3], [-7, -l2 + 3]], 10, 'gun', [0, 0, 0], null, { bevel: 1.2 }).plate([[3, 5], [9.6, 2], [9.6, -11], [5, -13]], 13, 'A', [0, 0, 0], null, { bevel: 1.5 }).box(2, 9, 9, 'B', [9.6, -4, 0], null, .6); for (const z of [-4.6, 4.6]) l.rod(1.5, 13, 'chrome', [-7, -7, z], 'y', 12);
    f.plate([[-11, -5], [-10, 1], [-4, 4], [5, 4], [13, 0], [15, -5]], 16, 'A', [0, 0, 0], null, { bevel: 1.6 }).box(26, 2, 17, 'rubber', [2, -4.6, 0], null, .5).box(5, 3.4, 16.8, 'gun', [11, -1.4, 0], [0, 0, -.4], .6); } }
};

/* ---------- bodies: bare gunmetal, with painted trim ---------- */
const BODY = {
  scout: { metal: '#74777a', hip: 28, legs: 'sprint', at: [[-1, 9, 1, 11], [-1, -9, 1, -11]], pole: [-1, 0, 0], mounts: [[3, 5, 20.5], [3, 5, -20.5]], ws: .84, lean: 1.3,
    hips(b) { b.box(12, 7, 12, 'dark', [0, 0, 0], null, 1.2).cyl(6.5, 5.5, 5, 'gun', [0, 5, 0], null, 24).box(8, 5, 14, 'A', [-1, 0, 0], null, 1); },
    torso(b) {
      b.plate([[21, 1], [23, 5], [13, 15], [-6, 17], [-15, 11], [-15, 1], [-6, -3], [10, -3]], 19, 'A', [0, 5, 0], null, { bevel: 1.8 }).box(2, 10, 14.6, 'glass', [17.6, 15.6, 0], [0, 0, .76], .7).box(1.2, 1.4, 12, 'glow', [22.6, 9.4, 0], null, .3).box(3, 11.6, 2, 'gun', [17.8, 15.6, 0], [0, 0, .76], .4).plate([[4, 0], [2, 4], [-12, 5], [-14, 0]], 12, 'B', [0, 21.4, 0], null, { bevel: 1 }).box(9, 2.4, 13, 'dark', [-13.5, 10, 0], null, .7);
      b.mirror(() => { b.plate([[10, 0], [6, 9], [-9, 9], [-13, 2], [-6, -3]], 4, 'B', [0, 6, 10.4], null, { bevel: .9 }).rod(3.6, 9, 'dark', [0, 11, 14], 'z', 18).box(12, 12, 6, 'A', [0, 9, 18.6], null, 1.4).box(9, 3, 6.6, 'B', [0, 15, 18.6], null, .7).cyl(3, 3.8, 6, 'dark', [-15, 16, 5], [0, 0, PI / 2 + .3], 18).ball(1.3, 'hot', [-18, 17, 5], [.5, 1, 1]); }); b.rod(.35, 15, 'steel', [-9, 33, 4], 'y', 6).decal(1, 7, 7, [-5, 26.6, 0], [-PI / 2, 0, -PI / 2]); } },
  hunter: { metal: '#6b6a63', hip: 33, legs: 'strut', at: [[0, 10, 2, 13], [0, -10, 2, -13]], pole: [-1, 0, 0], mounts: [[5, 5, 23], [5, 5, -23]], ws: .94, lean: .9,
    hips(b) { b.box(15, 8, 13, 'dark', [0, 0, 0], null, 1.4).cyl(8, 7, 6, 'gun', [0, 6, 0], null, 26).plate([[8, 4], [10, -2], [5, -8], [-6, -7], [-9, 3]], 8, 'A', [0, 0, 0], null, { bevel: 1 }); },
    torso(b) {
      b.plate([[14, 0], [18, 7], [15, 14], [4, 20], [-12, 20], [-19, 12], [-17, 0], [-6, -3]], 22, 'A', [0, 5, 0], null, { bevel: 2 }).plate([[12, 0], [15, 5], [10, 11], [-4, 12], [-7, 0]], 13, 'gun', [12, 12, 0], null, { bevel: 1.4 }).box(1.8, 5.4, 11, 'glass', [25, 19.6, 0], [0, 0, .7], .6).box(1.4, 1.6, 9, 'glow', [26.6, 16, 0], null, .3).box(16, 3, 17, 'B', [-6, 25.4, 0], null, .9);
      b.mirror(() => { b.rod(4.4, 10, 'dark', [0, 12, 15], 'z', 20).plate([[9, -3], [10, 6], [5, 12], [-8, 12], [-12, 4], [-9, -4]], 8, 'A', [0, 8, 20.6], null, { bevel: 1.5 }).box(10, 7, 2, 'B', [-1, 13, 25], null, .6).cyl(3, 3, 9, 'dark', [-18, 18, 6], null, 16, .6); });
      b.box(20, 13, 12, 'gun', [-3, 34, 13], null, 1.2).box(14, 2.4, 13, 'B', [-4, 41, 13], null, .6).box(1.6, 11, 10, 'dark', [7.4, 34, 13], null, .4); for (const y of [31.2, 36.8]) for (const z of [10.4, 15.6]) b.ball(1.9, 'red', [8, y, z], [1.4, 1, 1], 12); b.cyl(4.4, 4.4, 15, 'gun', [0, 32, -12], [0, 0, PI / 2], 22, 1).ball(3.6, 'glow', [7, 32, -12], [.4, 1, 1]).box(6, 7, 5, 'dark', [-3, 28, -12], null, .7).rod(.4, 18, 'steel', [-14, 36, -5], 'y', 6).decal(2, 8, 8, [-8, 27.2, -2], [-PI / 2, 0, -PI / 2]); } },
  tank: { metal: '#63676a', hip: 29, legs: 'heavy', at: [[0, 14, 1, 17], [0, -14, 1, -17]], pole: [1, 0, 0], mounts: [[7, 6, 29], [7, 6, -29]], ws: 1.1, lean: .5,
    hips(b) { b.box(20, 10, 20, 'dark', [0, 0, 0], null, 1.8).cyl(11, 10, 6, 'gun', [0, 7, 0], null, 28).box(15, 8, 24, 'A', [0, 0, 0], null, 1.6).decal(0, 16, 4, [7.7, 0, 0], [0, PI / 2, 0]); },
    torso(b) {
      b.plate([[20, 0], [24, 8], [17, 19], [-12, 22], [-22, 15], [-22, 1], [-10, -3], [12, -3]], 32, 'A', [0, 7, 0], null, { bevel: 2.6 }).box(2.4, 7, 20, 'glass', [21.8, 21, 0], [0, 0, .68], .8).box(1.6, 1.8, 18, 'glow', [24.6, 15.4, 0], null, .3).box(4, 6, 24, 'gun', [23, 9, 0], null, 1).plate([[10, 0], [6, 6], [-10, 7], [-15, 0]], 18, 'B', [-2, 28, 0], null, { bevel: 1.6 });
      b.mirror(() => { b.rod(6, 10, 'dark', [2, 13, 19], 'z', 22).plate([[15, -2], [14, 11], [6, 18], [-10, 18], [-17, 9], [-13, -4]], 10, 'A', [0, 10, 25], null, { bevel: 2.2 }).plate([[9, 2], [8, 9], [3, 13], [-7, 13], [-11, 7], [-9, 1]], 2.4, 'B', [0, 10, 31], null, { bevel: .7 }).cyl(3.4, 3.8, 15, 'dark', [-19, 28, 9], null, 18).ball(2.4, 'hot', [-19, 35.6, 9], [1, .4, 1]).box(9, 3, 7, 'dark', [-4, 36, 6], null, .7); for (let i = 0; i < 3; i++) b.box(1.4, 1.4, 8, 'steel', [-7 + i * 2.8, 37.6, 6], null, .2); }); b.decal(7, 8, 8, [6, 35.4, 0], [-PI / 2, 0, -PI / 2]); } }
};

const cache = new Map(), once = (k, fn) => { if (!cache.has(k)) cache.set(k, fn()); return cache.get(k); };
const bake = (fn, P, s) => { const b = new Build(P); fn(b); return b.g.length ? b.bake(s) : null; };
export const partGeo = (table, id, paint) => once('p' + id + paint, () => bake(table[id], { a: '#6b6e70', b: trim(paint) }));

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4();
function aim(o, from, to, pole) { _d.subVectors(from, to).normalize(); _x.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); _a.crossVectors(_x, _d); _m.makeBasis(_x, _d, _a); o.quaternion.setFromRotationMatrix(_m); o.position.copy(from); }

export class Mech {
  constructor({ mech, weapon = 'gun', paint = 'steel', glow = '#ffe9c4' }) {
    const D = this.D = BODY[mech], P = { a: TEAM[paint]?.a || D.metal, b: trim(paint) }, k = mech + paint; this.id = mech; this.paint = paint; this.mat = makeMaterial(glow, 1.6); this.u = this.mat.userData.u; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ';
    this.body = new THREE.Group(); this.root.add(this.body); this.hull = new THREE.Group(); this.torso = new THREE.Group(); this.body.add(this.hull, this.torso); this.body.position.y = D.hip;
    this.hull.add(mesh(once('h' + k, () => bake(D.hips, P)), this.mat)); this.torso.add(mesh(once('t' + k, () => bake(D.torso, P)), this.mat));
    this.guns = []; this.arm(weapon);
    const [gu, gl, gf] = once('l' + k, () => legParts(D.legs, P)), L = LEGS[D.legs]; this.L = L;
    this.legs = D.at.map(([hx, hz, fx, fz], i) => { const up = mesh(gu, this.mat), lo = mesh(gl, this.mat), ft = mesh(gf, this.mat); this.root.add(up, lo, ft); return { up, lo, ft, hip: new THREE.Vector3(hx, 0, hz), home: new THREE.Vector3(fx, 0, fz), pole: D.pole ? new THREE.Vector3(...D.pole) : new THREE.Vector3(fx, 14, fz).normalize(), ph: D.at.length === 2 ? i * .5 : D.at.length === 4 ? [0, .5, .5, 0][i] : [0, .5, .5, 0, 0, .5][i] }; });
    this.walk = 0; this.h = 0; this.amt = 0; this.kick = 0; this.mv = 0; this.time = Math.random() * 9; this.pose(0);
  }
  arm(id) { if (id === this.weapon) return; this.weapon = id; for (const g of this.guns) g.removeFromParent(); const W = partGeo(WEAPONS, id, this.paint), D = this.D; this.guns = D.mounts.map(([x, y, z]) => { const g = mesh(W, this.mat); g.position.set(x, y, z); g.scale.set(D.ws, D.ws, D.ws * (z < 0 ? -1 : 1)); g.userData.x = x; this.torso.add(g); return g; }); }
  // h: hull angle, t: turret angle, speed and dir: world movement
  update(dt, x, z, h, t, speed, dir) {
    this.time += dt; this.root.position.set(x, 0, z); this.root.rotation.y = -h; this.walk += speed * dt; this.amt += (Math.min(1, speed / 90) - this.amt) * Math.min(1, dt * 9); if (speed > 8) { const d = dir - h; this.mv += Math.atan2(Math.sin(d - this.mv), Math.cos(d - this.mv)) * Math.min(1, dt * 9); }
    this.torso.rotation.y = h - t; this.kick = Math.max(0, this.kick - dt * 7); for (const g of this.guns) g.position.x = g.userData.x - this.kick * 5;
    this.u.uFlash.value = Math.max(0, this.u.uFlash.value - dt * 7); this.pose(dt);
  }
  pose() {
    const D = this.D, L = this.L, biped = D.at.length === 2, stride = L.l1 + L.l2, cyc = this.walk / (stride * 1.7), s = stride * .42 * this.amt, dx = Math.cos(this.mv), dz = Math.sin(this.mv); let foot = 0;
    const bob = D.glide ? Math.sin(this.time * 24) * .25 * this.amt : Math.abs(Math.sin(cyc * Math.PI * 2)) * 2.4 * this.amt - this.amt * 2 + Math.sin(this.time * 1.8) * .5; this.body.position.y = D.hip + bob; this.body.rotation.z = -this.amt * dx * .07 * D.lean; this.body.rotation.x = this.amt * dz * .07 * D.lean + (biped ? Math.sin(cyc * Math.PI * 2) * .035 * this.amt : 0);
    this.legs.forEach((l, i) => {
      let p = ((cyc + l.ph) % 1 + 1) % 1, off, lift = 0; if (p < .55) off = 1 - 2 * p / .55; else { const q = (p - .55) / .45; off = -Math.cos(q * Math.PI); lift = Math.sin(q * Math.PI); foot |= 1 << i; } if (D.glide) { off = lift = 0; }
      const F = _b.copy(l.home); F.x += off * s * dx; F.z += off * s * dz; F.y = L.ankle + lift * stride * .26 * this.amt; const H = l.hw ||= new THREE.Vector3(); H.copy(l.hip).applyEuler(this.body.rotation).add(this.body.position);
      const dir = _c.subVectors(F, H), full = L.l1 + L.l2 - .2, d0 = dir.length(), d = Math.min(full, d0); dir.divideScalar(d0); if (d0 > full) F.copy(H).addScaledVector(dir, full);
      const a = (L.l1 * L.l1 - L.l2 * L.l2 + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, L.l1 * L.l1 - a * a)), K = l.k ||= new THREE.Vector3(); _x.copy(l.pole).addScaledVector(dir, -l.pole.dot(dir)).normalize(); K.copy(H).addScaledVector(dir, a).addScaledVector(_x, hgt);
      const Fx = F.x, Fy = F.y, Fz = F.z, fwd = l.fw ||= biped || D.glide ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(l.home.x, 0, l.home.z).normalize(); aim(l.up, H, K, fwd); const FF = l.f ||= new THREE.Vector3(); FF.set(Fx, Fy, Fz); aim(l.lo, K, FF, fwd); l.ft.position.copy(FF); l.ft.rotation.set(0, 0, biped ? lift * -.5 * this.amt * dx : 0);
    }); this.stepped = !D.glide && this.amt > .3 && (this.last & ~foot); this.last = foot;
  }
  muzzle(i, out) { const g = this.guns[i % Math.max(1, this.guns.length)]; if (!g) return this.torso.getWorldPosition(out).add(_a.set(0, 8, 0)); return g.localToWorld(out.set(24, 0, 0)); }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); }
}
export const prop = (fn, glow = '#ffffff', key = fn.name) => mesh(once('x' + key, () => bake(fn, { a: '#6b6e70', b: '#6f7376' })), makeMaterial(glow, 2));
export const gunMesh = id => mesh(partGeo(WEAPONS, id, 'red'), makeMaterial('#ffe9c4', 1.6));
