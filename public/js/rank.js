// The six rank symbols, drawn on a 16 by 16 grid: one to three chevrons, a star, a star over a chevron, and a crown.
import { DIVISIONS } from '../shared/defs.js';
const chevron = y => `M2 ${y + 4}L8 ${y}L14 ${y + 4}V${y + 7}L8 ${y + 3}L2 ${y + 7}Z`;
const star = (x, y, r) => 'M' + Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .42 : r; return (x + Math.cos(a) * q).toFixed(2) + ' ' + (y + Math.sin(a) * q).toFixed(2); }).join('L') + 'Z';
const BRONZE = '#e09a5a', SILVER = '#dfe6ea', GOLD = '#ffcf3f';
const RANKS = [[chevron(5), BRONZE], [chevron(2.2) + chevron(7.6), BRONZE], [chevron(0) + chevron(4.5) + chevron(9), SILVER], [star(8, 8.6, 8), SILVER], [star(8, 5.6, 5.6) + chevron(9), GOLD], ['M1.4 12.4L.4 3.6L4.6 7.2L8 1L11.4 7.2L15.6 3.6L14.6 12.4ZM1.4 13.6H14.6V15.8H1.4Z', GOLD]];
const paths = RANKS.map(([d]) => new Path2D(d));

export function drawRank(c, rank, x, y, size) { // top left corner at x, y
  c.save(); c.translate(x, y); c.scale(size / 16, size / 16); c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = 'rgba(0,0,0,.8)'; c.stroke(paths[rank]); c.fillStyle = RANKS[rank][1]; c.fill(paths[rank]); c.restore();
}
export function rankIcon(rank) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '-1 -1 18 18'); s.setAttribute('class', 'rank'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', DIVISIONS[rank]); p.setAttribute('d', RANKS[rank][0]); p.setAttribute('fill', RANKS[rank][1]); s.append(p); return s;
}
