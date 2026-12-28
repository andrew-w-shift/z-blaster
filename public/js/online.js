// Finding other people's servers, and connecting to them directly without any router setup.
// Your page announces the server on this PC through public relays. When someone joins, both browsers set up a direct
// WebRTC connection, and this page passes the messages on to the server running on this PC.
import { VERSION, DIVISIONS } from '../shared/defs.js';
import { clean } from '../shared/profile.js';
import { Key, Pool, RELAYS, KIND, random } from './nostr.js';

const TOPIC = 'tidewreck-' + VERSION, ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], MAX_GUESTS = 32, HEX = /^[0-9a-f]{64}$/;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), EC = { name: 'ECDH', namedCurve: 'P-256' }, parse = s => { try { return JSON.parse(s); } catch { return null; } };
export const supported = () => !!(globalThis.crypto?.subtle && globalThis.RTCPeerConnection);

// Connection details contain IP addresses, so they are encrypted for the one player they are meant for.
const pub = async k => b64(await crypto.subtle.exportKey('raw', k.publicKey)), shared = async (priv, theirs) => { const p = await crypto.subtle.importKey('raw', un64(theirs), EC, false, []), s = await crypto.subtle.deriveBits({ name: 'ECDH', public: p }, priv, 256); return crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', s), 'AES-GCM', false, ['encrypt', 'decrypt']); };
const seal = async (key, o) => { const iv = random(12); return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(o)))); }, open = async (key, s) => { const [iv, c] = s.split('.').map(un64); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, c))); };
const gathered = pc => new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 2000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });

// Deathmatch lobbies as somebody else announced them: [id, name, players, places, playing]
const lobbies = m => Array.isArray(m) ? m.slice(0, 6).filter(l => Array.isArray(l) && l.length === 5 && [0, 2, 3, 4].every(i => Number.isSafeInteger(l[i]) && l[i] >= 0) && l[3] <= 8).map(l => [l[0], clean(l[1], 16) || 'Player', l[2], l[3], l[4]]) : [];
export async function newKeys() { const k = await crypto.subtle.generateKey(EC, true, ['deriveBits']); return { sk: new Key().secret, ec: await crypto.subtle.exportKey('jwk', k.privateKey) }; }

export class Online {
  // info(): what to announce about this PC's server, or null. change(): called when the list may look different.
  constructor({ info, change, relays = RELAYS, local }) { this.info = info; this.change = change; this.local = local; this.relays = relays; this.list = new Map(); this.guests = new Set(); this.calls = new Map(); this.me = new Key(); this.said = 0; this.offers = []; this.bad = new Map(); }
  start() { if (this.pool) return; this.pool = new Pool(this.relays, e => this.event(e).catch(() => {}), () => this.change()); this.listen(); }
  get up() { return this.pool?.up || 0; }
  listen() { this.pool?.listen([{ kinds: [KIND], '#t': [TOPIC] }, { kinds: [KIND], '#p': [this.me.pub, ...(this.host ? [this.host.pub] : [])] }]); }
  async post(key, tags, o) { this.start(); this.pool.send(await key.event(tags, JSON.stringify(o))); }

  /* ---------- the list ---------- */
  look(now) { this.start(); const n = Date.now(); for (const [k, s] of this.list) if (n - s.t > 40000) this.list.delete(k); if (n - (this.asked || 0) < (now ? 1000 : 8000)) return; this.asked = n; this.post(this.me, [['t', TOPIC]], { q: now ? 2 : 1 }); } // now: somebody pressed Play and needs the numbers of this moment
  async announce() { if (!this.host) return; this.said = Date.now(); const i = await this.info(); if (!this.host || !i) return; await this.post(this.host, [['t', TOPIC]], { n: i.name, d: i.div, k: this.hostPub, s: this.since, l: i.lock ? 1 : 0, m: i.dm?.slice(0, 6), x: i.codes?.slice(0, 6) }); }
  soon(now) { if (!this.host) return; const n = Date.now(), at = Math.max(n + Math.random() * 250, this.said + (now ? 1000 : 4000)); if (this.due) { if (at >= this.dueAt) return; clearTimeout(this.due); } this.dueAt = at; this.due = setTimeout(() => { this.due = null; this.announce(); }, at - n); } // many people may ask at once: answer them together
  async event(e) {
    const o = parse(e.content); if (!o || e.pubkey === this.me.pub) return; const mine = this.host && e.pubkey === this.host.pub, to = e.tags.find(t => t[0] === 'p')?.[1];
    if (to) { if (typeof o.c !== 'string') return; if (to === this.me.pub) return this.calls.get(e.pubkey)?.(o.c); if (this.host && to === this.host.pub && typeof o.k === 'string') return this.guest(e.pubkey, o); return; }
    if (o.q) return this.soon(o.q === 2); if (mine) return; if (o.bye) { if (this.list.delete(e.pubkey)) this.change(); return; }
    const name = clean(o.n, 28); if (!name || typeof o.k !== 'string' || o.k.length > 120 || !Array.isArray(o.d) || o.d.length !== DIVISIONS.length || !o.d.every(q => Array.isArray(q) && q.length === 2 && q.every(v => Number.isInteger(v) && v >= 0 && v < 1000))) return;
    if (!this.list.has(e.pubkey) && this.list.size >= 200) return; this.list.set(e.pubkey, { name, div: o.d, players: o.d.reduce((s, q) => s + q[0], 0), lock: !!o.l, since: Number.isSafeInteger(o.s) ? o.s : Infinity, dm: lobbies(o.m), codes: Array.isArray(o.x) ? o.x.slice(0, 6).filter(s => /^[0-9a-f]{32}$/.test(s)) : [], key: o.k, t: Date.now() }); this.change();
  }

  // Waits until there has been time for the servers that are online to answer.
  async heard() { this.start(); const from = Date.now(); let t = 0; while (Date.now() - from < 5000) { if (this.up) { if (!t) { this.look(true); t = Date.now(); } const n = Date.now() - t, all = this.list.size && [...this.list.values()].every(s => s.t >= t); if (n > 2200 || all && n > 700) return; } await new Promise(r => setTimeout(r, 50)); } }
  // Which servers to try, best first: the one with the most players, and if nobody is playing yet, the one that opened first. Everyone sorts them the same way, so everyone ends up together.
  best(mine) {
    const n = Date.now(), L = [...this.list].filter(([k, s]) => !s.lock && s.players < MAX_GUESTS && n - s.t < 40000 && !(this.bad.get(k) > n)).map(([k, s]) => ({ id: k, u: 'p2p:' + k, players: s.players, since: s.since })); if (mine) L.push(mine);
    return L.sort((a, b) => b.players - a.players || (a.since === b.since ? 0 : a.since - b.since) || (a.id < b.id ? -1 : 1));
  }

  /* ---------- your server ---------- */
  async open(keys) { this.since ||= Date.now(); this.host = new Key(keys.sk); this.priv = await crypto.subtle.importKey('jwk', keys.ec, EC, true, ['deriveBits']); const { d, key_ops, ...p } = keys.ec; this.hostPub = await pub({ publicKey: await crypto.subtle.importKey('jwk', p, EC, true, []) }); this.start(); this.listen(); this.announce(); this.change(); }
  hide() { if (!this.host) return; const h = this.host; this.host = null; clearTimeout(this.due); this.due = null; this.post(h, [['t', TOPIC]], { bye: 1 }); this.listen(); for (const g of [...this.guests]) g.end(); this.change(); }
  async guest(from, o) {
    const n = Date.now(); this.offers = this.offers.filter(t => n - t < 10000); if (this.offers.length >= 20) return; this.offers.push(n); const key = await shared(this.priv, o.k), m = await open(key, o.c), host = this.host, reply = async r => this.post(host, [['p', from]], { c: await seal(key, r) });
    if (typeof m.o !== 'string') return; if (this.guests.size >= MAX_GUESTS) return reply({ full: 1 }); const pc = new RTCPeerConnection({ iceServers: ICE }), g = { end: () => { if (!this.guests.delete(g)) return; clearTimeout(t); pc.close(); g.ws?.close(); } }, t = setTimeout(() => { if (!g.ws) g.end(); }, 25000); this.guests.add(g);
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) g.end(); };
    pc.ondatachannel = ({ channel: dc }) => { if (g.ws) return dc.close(); const ws = g.ws = new WebSocket(this.local), early = []; ws.onopen = () => { for (const s of early) ws.send(s); early.length = 0; }; ws.onmessage = e => { if (dc.readyState === 'open' && dc.bufferedAmount < 1 << 20) dc.send(e.data); }; dc.onmessage = e => { if (typeof e.data !== 'string' || e.data.length > 8000) return; if (ws.readyState === 1) ws.send(e.data); else if (early.length < 20) early.push(e.data); }; ws.onclose = dc.onclose = () => g.end(); };
    try { await pc.setRemoteDescription({ type: 'offer', sdp: m.o }); await pc.setLocalDescription(); await gathered(pc); await reply({ a: pc.localDescription.sdp }); } catch { g.end(); }
  }

  /* ---------- someone else's server: returns something that behaves like a WebSocket ---------- */
  dial(id, ms = 20000) {
    const s = { readyState: 0, onopen: null, onmessage: null, onclose: null, send(d) { if (dc.readyState === 'open') dc.send(d); }, close() { end(); } }, pc = new RTCPeerConnection({ iceServers: ICE }), dc = pc.createDataChannel('game'), end = why => { if (s.readyState === 3) return; s.readyState = 3; clearTimeout(t); if (this.calls.get(id) === take) this.calls.delete(id); pc.close(); s.onclose?.({ reason: why }); }, t = setTimeout(() => end('timeout'), ms); let key;
    const take = async c => { const m = await open(key, c); if (m.full) return end('full'); if (typeof m.a === 'string' && pc.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: m.a }); };
    dc.onopen = () => { clearTimeout(t); s.readyState = 1; s.onopen?.(); }; dc.onmessage = e => s.onmessage?.(e); dc.onclose = () => end('closed'); pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) end('failed'); };
    (async () => { const S = this.list.get(id); if (!S || !HEX.test(id)) throw 0; const k = await crypto.subtle.generateKey(EC, false, ['deriveBits']); key = await shared(k.privateKey, S.key); this.calls.set(id, take); await pc.setLocalDescription(); await gathered(pc); await this.post(this.me, [['p', id]], { k: await pub(k), c: await seal(key, { o: pc.localDescription.sdp }) }); })().catch(() => end('failed')); return s;
  }
}
