// Who destroyed whom today. Destroying the same player again and again pays less each time, unless they get you back.
// Only the difference counts: 3 times you, 2 times them is 1 ahead. It starts again every day, by this PC's clock.
import { repeatPay } from '../public/shared/defs.js';

const today = () => new Date().toLocaleDateString('en-CA');
export class Feuds {
  constructor(saved, save, day = today) { this.save = save; this.now = day; this.day = day(); this.net = new Map(saved?.day === this.day && saved.net && typeof saved.net === 'object' ? Object.entries(saved.net).filter(([, n]) => Number.isInteger(n)) : []); }
  look(by, id) { const d = this.now(); if (d !== this.day) { this.day = d; this.net.clear(); } const first = by < id, key = first ? by + '|' + id : id + '|' + by, s = first ? 1 : -1; return { key, s, ahead: s * (this.net.get(key) || 0) }; }
  share(by, id) { return repeatPay(this.look(by, id).ahead); }        // how much of the reward the next one pays
  record(by, id) { const { key, s, ahead } = this.look(by, id); this.net.set(key, s * (ahead + 1)); this.save?.({ day: this.day, net: Object.fromEntries(this.net) }); return repeatPay(ahead); }
}
