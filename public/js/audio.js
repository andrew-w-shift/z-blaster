// Recorded sounds and music from public/sounds (sources in public/sounds/CREDITS.txt).
const CLIPS = { gun: 4, gatling: 4, turret: 3, cannon: 3, shotgun: 3, rail: 2, laser: 2, plasma: 3, arc: 3, shock: 1, flame: 4, saw: 4, rocket: 2, boom: 4, sink: 2, hit: 4, ouch: 3, tink: 4, crack: 3, crash: 2, coin: 4, pick: 2, mine: 1, shift: 2, gate: 1, boost: 1, shield: 1, level: 1, ui: 1, buy: 1, step: 4 }; // name: number of versions
const TRACKS = 3, LOOPS = 2, CALM = 420, OPEN = 17000, MAX = 40;
let ac = null, fx, mus, tone, bed, heat = false, live = 0, track = Math.floor(Math.random() * TRACKS), cur = null; const clips = {}, last = {}, lastAt = {};
const saved = JSON.parse(localStorage.getItem('tidewreck-sound') || '{"fx":0.8,"music":0.32}');
export const volume = saved;
export function setVolume(k, v) { saved[k] = v; localStorage.setItem('tidewreck-sound', JSON.stringify(saved)); if (ac) { fx.gain.value = saved.fx; mus.gain.value = saved.music; if (saved.music > 0 && !cur) music(); } }

const fetchClip = async f => ac.decodeAudioData(await (await fetch('/sounds/' + f)).arrayBuffer());
export function unlock() { // browsers only allow sound after the first click or key press
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ac = new A(); const out = ac.createDynamicsCompressor(); out.threshold.value = -12; out.ratio.value = 5; out.attack.value = .002; out.release.value = .15; out.connect(ac.destination);
  fx = ac.createGain(); fx.gain.value = saved.fx; fx.connect(out);
  mus = ac.createGain(); mus.gain.value = saved.music; mus.connect(out); tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = CALM; tone.Q.value = .4; bed = ac.createGain(); bed.gain.value = .9; tone.connect(bed); bed.connect(mus);
  for (const [name, n] of Object.entries(CLIPS)) { clips[name] = []; for (let i = 1; i <= n; i++) fetchClip(name + i + '.flac').then(b => clips[name].push(b)).catch(e => console.error('Sound ' + name + i + ' did not load.', e)); }
  setHeat(heat, true); if (saved.music > 0) music();
}

const AS = { homing: ['rocket'], sticky: ['mine', 1.35], harpoon: ['cannon', 1.45], tar: ['mine', .8], shell: ['cannon', 1.25], drone: ['gun', 1.5], missile: ['rocket', 1.5], slug: ['rail', .85], lance: ['rail', 1.2], ray: ['laser', .8], fireball: ['flame', .8], spear: ['cannon', 1.45] }; // weapons that borrow another recording, and its pitch
// rate: a fixed pitch. Then the same recording is used every time, so a row of them makes a tune.
export function play(name, vol = 1, pan = 0, rate = 0) {
  if (AS[name]) [name, rate = 0] = AS[name]; const L = clips[name]; if (!ac || ac.state !== 'running' || !L?.length || vol < .02 || live >= MAX) return;
  const t = ac.currentTime; if (t - (lastAt[name + rate] || 0) < .03) return; lastAt[name + rate] = t;
  let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === last[name]) i = (i + 1) % L.length; if (rate) i = 0; last[name] = i; // never the same version twice in a row
  const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = L[i]; s.playbackRate.value = rate || .95 + Math.random() * .1; g.gain.value = vol; p.pan.value = Math.max(-.8, Math.min(.8, pan));
  s.connect(g); g.connect(p); p.connect(fx); live++; s.onended = () => { live--; p.disconnect(); }; s.start();
}

// The music sounds as if it comes from another room until a fight starts.
let dead = false; export function setDead(v) { if (v === dead) return; dead = v; if (!ac) return; if (!v) return setHeat(heat, true); const t = ac.currentTime; tone.frequency.cancelScheduledValues(t); tone.frequency.setTargetAtTime(95, t, .06); bed.gain.setTargetAtTime(.35, t, .06); } // destroyed: the music drops away
export function setHeat(v, now) { if (v === heat && !now) return; heat = v; if (!ac || dead) return; const t = ac.currentTime, k = v ? .25 : 1.6; tone.frequency.cancelScheduledValues(t); tone.frequency.setTargetAtTime(v ? OPEN : CALM, t, k); bed.gain.setTargetAtTime(v ? .75 : .9, t, k); }
async function music() { // each track plays twice, then the next one fades in
  if (cur) return; const me = cur = {}; try { const b = await fetchClip('music' + (track + 1) + '.ogg'); track = (track + 1) % TRACKS; const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + .05, end = t + b.duration * LOOPS; s.buffer = b; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.5); g.gain.setValueAtTime(1, end - 2.5); g.gain.linearRampToValueAtTime(0, end); s.connect(g); g.connect(tone); s.onended = () => { g.disconnect(); if (cur === me) cur = null; if (saved.music > 0) music(); }; s.start(t); s.stop(end); } catch (e) { console.error('The music did not load.', e); cur = null; }
}
window.__snd = { get state() { return { ac: ac?.state, loaded: Object.fromEntries(Object.entries(clips).map(([k, v]) => [k, v.length])), live, playing: !!cur, cutoff: tone?.frequency.value }; }, tap() { const a = ac.createAnalyser(); a.fftSize = 2048; fx.connect(a); const m = ac.createAnalyser(); m.fftSize = 2048; mus.connect(m); return [a, m]; } };
