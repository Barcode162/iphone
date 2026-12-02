/* =====================================================================
   ICONS: every item is drawn in code, so colour variants just work and
   there are no image files to manage.

   drawIcon(ctx, find, size) draws a find (or a catalogue item) centred
   on (0, 0), fitting in a size x size box.
   ===================================================================== */
import { ITEM_BY_ID } from './items.js';

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Lighten (amt > 0) or darken (amt < 0) a colour. */
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

// ---- small drawing helpers (all in a unit box: -1..1) ----
const TAU = Math.PI * 2;
function ball(c, x, y, r, hex, gloss = 0.5) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, shade(hex, gloss));
  g.addColorStop(0.55, hex);
  g.addColorStop(1, shade(hex, -0.45));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
function disc(c, x, y, r, hex, rim = true) {
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, shade(hex, 0.35));
  g.addColorStop(0.5, hex);
  g.addColorStop(1, shade(hex, -0.35));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  if (rim) { c.strokeStyle = shade(hex, -0.45); c.lineWidth = r * 0.12; c.stroke(); }
}
function metal(c, x0, y0, x1, y1, hex) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, shade(hex, -0.3));
  g.addColorStop(0.35, shade(hex, 0.45));
  g.addColorStop(0.6, hex);
  g.addColorStop(1, shade(hex, -0.4));
  return g;
}
function poly(c, pts, fill, stroke, lw = 0.06) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function rrect(c, x, y, w, h, r, fill, stroke, lw = 0.06) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
function line(c, pts, color, lw) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
function shine(c, x, y, r) {
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.beginPath(); c.ellipse(x, y, r, r * 0.45, -0.6, 0, TAU); c.fill();
}
function gem(c, x, y, r, hex) {
  const pts = [];
  for (let i = 0; i < 8; i++) pts.push([x + Math.cos(i / 8 * TAU + 0.39) * r, y + Math.sin(i / 8 * TAU + 0.39) * r]);
  poly(c, pts, shade(hex, -0.25), shade(hex, -0.6), r * 0.08);
  const inner = pts.map(([px, py]) => [x + (px - x) * 0.55, y + (py - y) * 0.55]);
  poly(c, inner, hex);
  inner.forEach(([px, py], i) => line(c, [[px, py], pts[i]], shade(hex, 0.2), r * 0.04));
  poly(c, [inner[5], inner[6], inner[7], [x, y]], shade(hex, 0.5));
  shine(c, x - r * 0.25, y - r * 0.3, r * 0.22);
}
function coinFace(c, hex, glyph) {
  disc(c, 0, 0, 0.82, hex);
  c.strokeStyle = shade(hex, -0.3); c.lineWidth = 0.05;
  c.beginPath(); c.arc(0, 0, 0.66, 0, TAU); c.stroke();
  c.fillStyle = shade(hex, -0.35);
  c.font = 'bold 0.7px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(glyph, 0, 0.04);
  shine(c, -0.3, -0.38, 0.22);
}

// ---- the shapes ----
const SHAPES = {
  cap(c, h) {
    const pts = [];
    for (let i = 0; i < 21; i++) { const a = i / 21 * TAU, r = i % 2 ? 0.86 : 0.74; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    poly(c, pts, shade(h, -0.2), shade(h, -0.5));
    disc(c, 0, 0, 0.6, h, false);
    shine(c, -0.2, -0.25, 0.2);
  },
  tab(c, h) {
    c.fillStyle = metal(c, -0.8, -0.5, 0.8, 0.5, h);
    c.beginPath(); c.ellipse(0, -0.2, 0.55, 0.42, 0, 0, TAU); c.ellipse(0, 0.42, 0.32, 0.25, 0, 0, TAU); c.fill('evenodd');
    c.fillStyle = 'rgba(0,0,0,0.0)';
    c.globalCompositeOperation = 'destination-out';
    c.beginPath(); c.ellipse(0, -0.25, 0.3, 0.2, 0, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
  },
  shard(c, h) {
    poly(c, [[-0.7, -0.3], [-0.1, -0.8], [0.75, -0.4], [0.5, 0.45], [-0.2, 0.75], [-0.75, 0.25]], h + 'cc', shade(h, 0.4), 0.05);
    poly(c, [[-0.4, -0.2], [0, -0.55], [0.2, -0.3], [-0.2, 0]], 'rgba(255,255,255,0.35)');
  },
  nail(c, h) {
    rrect(c, -0.08, -0.6, 0.16, 1.4, 0.04, metal(c, -0.1, 0, 0.1, 0, h));
    rrect(c, -0.3, -0.78, 0.6, 0.2, 0.05, metal(c, -0.3, 0, 0.3, 0, h));
    c.fillStyle = 'rgba(120,50,20,0.5)'; c.fillRect(-0.08, 0, 0.16, 0.4);
  },
  hook(c, h) {
    line(c, [[0.15, -0.8], [0.15, 0.35]], h, 0.1);
    c.beginPath(); c.arc(-0.15, 0.35, 0.3, 0, Math.PI); c.strokeStyle = h; c.lineWidth = 0.1; c.stroke();
    line(c, [[-0.45, 0.35], [-0.45, 0.05], [-0.33, 0.18]], h, 0.08);
    c.beginPath(); c.arc(0.15, -0.85, 0.1, 0, TAU); c.stroke();
  },
  sphere(c, h) {
    ball(c, 0, 0, 0.7, h, 0.6);
    c.strokeStyle = shade(h, 0.5); c.lineWidth = 0.07;
    c.beginPath(); c.moveTo(-0.5, 0.2); c.bezierCurveTo(-0.2, -0.5, 0.2, 0.5, 0.5, -0.2); c.stroke();
    shine(c, -0.25, -0.3, 0.16);
  },
  button(c, h) {
    disc(c, 0, 0, 0.72, h);
    c.fillStyle = shade(h, -0.5);
    for (const [x, y] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { c.beginPath(); c.arc(x, y, 0.09, 0, TAU); c.fill(); }
  },
  coin(c, h) { coinFace(c, h, '¢'); },
  token(c, h) { coinFace(c, h, '★'); },
  oldcoin(c, h) {
    disc(c, 0, 0, 0.78, h);
    c.fillStyle = shade(h, -0.35);
    c.beginPath(); c.ellipse(0.05, 0, 0.3, 0.38, 0, 0, TAU); c.fill();
    c.beginPath(); c.arc(-0.05, -0.34, 0.14, 0, TAU); c.fill();
    shine(c, -0.3, -0.38, 0.2);
  },
  firstcoin(c, h) {
    disc(c, 0, 0, 0.82, h);
    c.save(); c.globalAlpha = 0.6; c.fillStyle = '#fff6c0';
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 0.22 : 0.52; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
    c.restore(); shine(c, -0.3, -0.4, 0.22);
  },
  stem(c, h) {
    for (let i = 0; i < 5; i++) rrect(c, -0.6 + i * 0.25, -0.3, 0.22, 0.6, 0.1, shade(h, i % 2 ? -0.1 : 0.05), shade(h, -0.4), 0.04);
    c.fillStyle = shade(h, -0.5); c.beginPath(); c.arc(0.5, 0, 0.07, 0, TAU); c.fill();
  },
  snail(c, h) {
    ball(c, 0, 0, 0.7, h, 0.3);
    c.strokeStyle = shade(h, -0.45); c.lineWidth = 0.08; c.beginPath();
    for (let a = 0; a < 12; a += 0.2) { const r = 0.65 * (1 - a / 13); c.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); }
    c.stroke();
  },
  clam(c, h) {
    c.fillStyle = metal(c, -0.8, -0.6, 0.8, 0.6, h);
    c.beginPath(); c.moveTo(-0.8, 0.3); c.quadraticCurveTo(-0.6, -0.7, 0.1, -0.6); c.quadraticCurveTo(0.85, -0.4, 0.8, 0.3); c.quadraticCurveTo(0, 0.6, -0.8, 0.3); c.fill();
    c.strokeStyle = 'rgba(200,210,230,0.4)'; c.lineWidth = 0.04;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(0, 0.25, 0.25 * i, 0.15 * i, 0, Math.PI, TAU); c.stroke(); }
  },
  sinker(c, h) {
    c.fillStyle = metal(c, -0.5, 0, 0.5, 0, h);
    c.beginPath(); c.moveTo(0, -0.75); c.bezierCurveTo(0.55, -0.2, 0.5, 0.6, 0, 0.7); c.bezierCurveTo(-0.5, 0.6, -0.55, -0.2, 0, -0.75); c.fill();
    c.strokeStyle = shade(h, -0.4); c.lineWidth = 0.06; c.beginPath(); c.arc(0, -0.82, 0.1, 0, TAU); c.stroke();
  },
  washer(c, h) {
    c.fillStyle = metal(c, -0.8, -0.8, 0.8, 0.8, h);
    c.beginPath(); c.arc(0, 0, 0.75, 0, TAU); c.arc(0, 0, 0.32, 0, TAU, true); c.fill();
  },
  key(c, h) {
    c.strokeStyle = metal(c, -0.8, 0, 0.8, 0, h); c.lineWidth = 0.14;
    c.beginPath(); c.arc(-0.45, 0, 0.28, 0, TAU); c.stroke();
    line(c, [[-0.17, 0], [0.8, 0]], h, 0.14);
    line(c, [[0.55, 0], [0.55, 0.25]], h, 0.12); line(c, [[0.75, 0], [0.75, 0.2]], h, 0.12);
  },
  skeletonkey(c, h) {
    c.strokeStyle = metal(c, -0.8, 0, 0.8, 0, h); c.lineWidth = 0.12;
    c.beginPath(); c.arc(-0.55, 0, 0.25, 0, TAU); c.stroke();
    c.beginPath(); c.arc(-0.55, 0, 0.1, 0, TAU); c.stroke();
    line(c, [[-0.3, 0], [0.75, 0]], shade(h, -0.1), 0.1);
    poly(c, [[0.5, 0], [0.8, 0], [0.8, 0.3], [0.65, 0.3], [0.65, 0.18], [0.5, 0.18]], shade(h, -0.15));
  },
  pin(c, h) {
    line(c, [[-0.7, 0.15], [0.55, 0.15]], h, 0.06);
    line(c, [[-0.7, -0.1], [0.5, -0.1]], h, 0.06);
    c.strokeStyle = h; c.lineWidth = 0.06; c.beginPath(); c.arc(-0.7, 0.025, 0.13, Math.PI / 2, Math.PI * 1.5); c.stroke();
    rrect(c, 0.45, -0.2, 0.3, 0.42, 0.08, shade(h, -0.1), shade(h, -0.4), 0.04);
  },
  soldier(c, h) {
    ball(c, 0, -0.55, 0.18, h, 0.3);
    rrect(c, -0.22, -0.4, 0.44, 0.55, 0.1, h, shade(h, -0.4), 0.04);
    rrect(c, -0.2, 0.12, 0.17, 0.6, 0.06, shade(h, -0.1)); rrect(c, 0.03, 0.12, 0.17, 0.6, 0.06, shade(h, -0.1));
    line(c, [[0.25, -0.35], [0.45, -0.75]], shade(h, -0.3), 0.08);
    rrect(c, -0.35, 0.68, 0.7, 0.12, 0.04, shade(h, -0.3));
  },
  dino(c, h) {
    c.fillStyle = h;
    c.beginPath(); c.ellipse(0, 0.05, 0.5, 0.32, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(0.35, -0.05); c.quadraticCurveTo(0.6, -0.6, 0.75, -0.55); c.lineTo(0.78, -0.42); c.quadraticCurveTo(0.6, -0.4, 0.5, 0.1); c.fill();
    c.beginPath(); c.moveTo(-0.45, 0); c.quadraticCurveTo(-0.85, 0.1, -0.9, 0.4); c.quadraticCurveTo(-0.7, 0.2, -0.4, 0.2); c.fill();
    for (const x of [-0.3, -0.05, 0.15, 0.3]) rrect(c, x, 0.25, 0.1, 0.35, 0.04, shade(h, -0.2));
    for (let i = 0; i < 5; i++) poly(c, [[-0.35 + i * 0.15, -0.22], [-0.28 + i * 0.15, -0.42], [-0.2 + i * 0.15, -0.22]], shade(h, -0.3));
    c.fillStyle = '#111'; c.beginPath(); c.arc(0.7, -0.5, 0.03, 0, TAU); c.fill();
  },
  spoon(c, h) {
    c.fillStyle = metal(c, -0.3, -0.8, 0.3, 0.8, h);
    c.beginPath(); c.ellipse(0, -0.45, 0.28, 0.38, 0, 0, TAU); c.fill();
    rrect(c, -0.06, -0.1, 0.12, 0.85, 0.06, metal(c, -0.1, 0, 0.1, 0, h));
    shine(c, -0.08, -0.55, 0.1);
  },
  clip(c, h) {
    rrect(c, -0.75, -0.15, 1.5, 0.3, 0.15, h, shade(h, -0.4));
    for (let i = 0; i < 6; i++) line(c, [[-0.55 + i * 0.22, -0.15], [-0.55 + i * 0.22, 0.15]], shade(h, -0.3), 0.03);
  },
  bead(c, h) {
    ball(c, 0, 0, 0.55, h, 0.4);
    c.fillStyle = shade(h, -0.6); c.beginPath(); c.arc(0, 0, 0.13, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 0.05; c.beginPath(); c.arc(0, 0, 0.36, -2.4, -1.2); c.stroke();
  },
  pearl(c, h) { ball(c, 0, 0, 0.6, h, 0.8); shine(c, -0.2, -0.25, 0.15); },
  bolt(c, h) {
    poly(c, [[-0.75, -0.3], [-0.5, -0.45], [-0.25, -0.3], [-0.25, 0.3], [-0.5, 0.45], [-0.75, 0.3]], metal(c, -0.8, -0.4, -0.2, 0.4, h), shade(h, -0.4), 0.04);
    rrect(c, -0.25, -0.16, 1.0, 0.32, 0.04, metal(c, 0, -0.2, 0, 0.2, h));
    for (let i = 0; i < 8; i++) line(c, [[-0.15 + i * 0.11, -0.16], [-0.1 + i * 0.11, 0.16]], shade(h, -0.35), 0.03);
  },
  zipper(c, h) {
    rrect(c, -0.2, -0.75, 0.4, 0.5, 0.1, metal(c, -0.2, 0, 0.2, 0, h));
    c.strokeStyle = h; c.lineWidth = 0.08; c.beginPath(); c.ellipse(0, 0.25, 0.22, 0.45, 0, 0, TAU); c.stroke();
  },
  pottery(c, h) {
    poly(c, [[-0.75, -0.2], [-0.2, -0.7], [0.6, -0.5], [0.75, 0.2], [0.1, 0.7], [-0.6, 0.45]], '#e8e0cc', shade(h, -0.4), 0.05);
    c.strokeStyle = h; c.lineWidth = 0.08;
    c.beginPath(); c.arc(0, 0, 0.35, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(-0.5, -0.1); c.quadraticCurveTo(0, -0.5, 0.5, -0.1); c.stroke();
  },
  bottle(c, h) {
    c.fillStyle = h + 'dd';
    c.beginPath(); c.moveTo(-0.32, 0.8); c.lineTo(-0.32, -0.15); c.quadraticCurveTo(-0.32, -0.38, -0.12, -0.45); c.lineTo(-0.12, -0.72); c.lineTo(0.12, -0.72); c.lineTo(0.12, -0.45); c.quadraticCurveTo(0.32, -0.38, 0.32, -0.15); c.lineTo(0.32, 0.8); c.closePath(); c.fill();
    c.strokeStyle = shade(h, 0.4); c.lineWidth = 0.04; c.stroke();
    rrect(c, -0.15, -0.85, 0.3, 0.14, 0.03, shade(h, 0.3));
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-0.24, -0.1, 0.08, 0.75);
  },
  perfume(c, h) {
    c.fillStyle = h + 'dd'; c.beginPath(); c.ellipse(0, 0.25, 0.55, 0.5, 0, 0, TAU); c.fill();
    c.strokeStyle = shade(h, 0.4); c.lineWidth = 0.04; c.stroke();
    rrect(c, -0.1, -0.4, 0.2, 0.2, 0.03, '#d4a62a');
    ball(c, 0, -0.6, 0.2, '#e8d8f0', 0.5);
    shine(c, -0.2, 0.05, 0.14);
  },
  bell(c, h) {
    ball(c, 0, 0.05, 0.62, h, 0.5);
    line(c, [[-0.55, 0.1], [0.55, 0.1]], shade(h, -0.5), 0.06);
    c.fillStyle = shade(h, -0.6); c.beginPath(); c.ellipse(0, 0.38, 0.2, 0.06, 0, 0, TAU); c.fill();
    c.strokeStyle = shade(h, -0.3); c.lineWidth = 0.08; c.beginPath(); c.arc(0, -0.65, 0.12, 0, TAU); c.stroke();
  },
  lure(c, h) {
    c.fillStyle = metal(c, -0.7, -0.3, 0.7, 0.3, h);
    c.beginPath(); c.ellipse(0, 0, 0.62, 0.26, 0, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(0.4, -0.05, 0.08, 0, TAU); c.fill();
    c.fillStyle = '#000'; c.beginPath(); c.arc(0.42, -0.05, 0.04, 0, TAU); c.fill();
    line(c, [[-0.15, 0.26], [-0.15, 0.5], [-0.25, 0.45]], '#9aa4ac', 0.04);
    line(c, [[-0.62, 0], [-0.85, 0]], '#9aa4ac', 0.04);
  },
  whistle(c, h) {
    rrect(c, -0.8, -0.13, 1.6, 0.26, 0.12, metal(c, 0, -0.15, 0, 0.15, h));
    for (let i = 0; i < 5; i++) { c.fillStyle = '#333'; c.beginPath(); c.arc(-0.35 + i * 0.22, 0, 0.05, 0, TAU); c.fill(); }
    rrect(c, 0.55, -0.15, 0.3, 0.3, 0.06, shade(h, -0.2));
  },
  die(c, h) {
    rrect(c, -0.62, -0.62, 1.24, 1.24, 0.2, h, shade(h, -0.4));
    c.fillStyle = h === '#f0ece4' || h === '#c8ff9a' || h === '#d8c8a0' ? '#222' : '#fff';
    for (const [x, y] of [[-0.3, -0.3], [0.3, -0.3], [0, 0], [-0.3, 0.3], [0.3, 0.3]]) { c.beginPath(); c.arc(x, y, 0.1, 0, TAU); c.fill(); }
  },
  domino(c, h) {
    rrect(c, -0.4, -0.8, 0.8, 1.6, 0.12, h, shade(h, -0.4));
    line(c, [[-0.3, 0], [0.3, 0]], shade(h, -0.4), 0.05);
    c.fillStyle = h === '#1e1e1e' ? '#fff' : '#222';
    for (const y of [-0.55, -0.25, 0.25, 0.55]) for (const x of [-0.16, 0.16]) { c.beginPath(); c.arc(x, y, 0.07, 0, TAU); c.fill(); }
  },
  thimble(c, h) {
    c.fillStyle = metal(c, -0.5, 0, 0.5, 0, h);
    c.beginPath(); c.moveTo(-0.45, 0.65); c.lineTo(-0.35, -0.45); c.quadraticCurveTo(0, -0.8, 0.35, -0.45); c.lineTo(0.45, 0.65); c.closePath(); c.fill();
    c.fillStyle = shade(h, -0.4);
    for (let y = -0.35; y < 0.5; y += 0.17) for (let x = -0.3; x <= 0.3; x += 0.15) { c.beginPath(); c.arc(x, y, 0.035, 0, TAU); c.fill(); }
  },
  pipe(c, h) {
    rrect(c, -0.85, -0.09, 1.7, 0.18, 0.09, h, shade(h, -0.3));
    c.fillStyle = shade(h, -0.5); c.beginPath(); c.arc(-0.85, 0, 0.04, 0, TAU); c.fill();
  },
  chain(c, h) {
    c.strokeStyle = metal(c, -0.8, 0, 0.8, 0, h); c.lineWidth = 0.1;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(-0.5 + i * 0.5, 0, 0.3, 0.18, i % 2 ? 0 : 0, 0, TAU); c.stroke(); }
  },
  pebble(c, h) {
    c.fillStyle = h + 'e6';
    c.beginPath(); c.ellipse(0, 0, 0.7, 0.5, 0.3, 0, TAU); c.fill();
    c.strokeStyle = shade(h, 0.4); c.lineWidth = 0.05;
    c.beginPath(); c.ellipse(0, 0, 0.45, 0.28, 0.3, 0, TAU); c.stroke();
    shine(c, -0.25, -0.2, 0.16);
  },
  battery(c, h) {
    disc(c, 0, 0, 0.6, h);
    c.fillStyle = shade(h, -0.4); c.font = 'bold 0.5px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('+', 0, 0.02);
  },
  lighter(c, h) {
    rrect(c, -0.35, -0.35, 0.7, 1.05, 0.12, h, shade(h, -0.4));
    rrect(c, -0.3, -0.75, 0.6, 0.42, 0.06, '#c8d0d8', '#7a8288');
    disc(c, 0.08, -0.55, 0.13, '#555');
  },
  pen(c, h) {
    c.save(); c.rotate(-0.6);
    rrect(c, -0.12, -0.8, 0.24, 1.3, 0.1, h, shade(h, -0.4));
    poly(c, [[-0.12, 0.5], [0.12, 0.5], [0, 0.82]], '#d8dde2');
    rrect(c, 0.08, -0.7, 0.07, 0.55, 0.03, shade(h, 0.3));
    c.restore();
  },
  duck(c, h) {
    c.fillStyle = h;
    c.beginPath(); c.ellipse(0, 0.2, 0.65, 0.42, 0, 0, TAU); c.fill();
    ball(c, 0.25, -0.35, 0.33, h, 0.4);
    poly(c, [[0.52, -0.38], [0.85, -0.3], [0.55, -0.22]], '#f08a1a');
    c.fillStyle = '#111'; c.beginPath(); c.arc(0.33, -0.42, 0.05, 0, TAU); c.fill();
    c.fillStyle = shade(h, -0.2); c.beginPath(); c.ellipse(-0.1, 0.18, 0.3, 0.18, -0.3, 0, TAU); c.fill();
  },
  bobber(c, h) {
    c.save(); c.beginPath(); c.arc(0, 0, 0.6, 0, TAU); c.clip();
    c.fillStyle = h; c.fillRect(-0.7, -0.7, 1.4, 0.7);
    c.fillStyle = '#f4f4f4'; c.fillRect(-0.7, 0, 1.4, 0.7); c.restore();
    c.strokeStyle = '#333'; c.lineWidth = 0.05; c.beginPath(); c.arc(0, 0, 0.6, 0, TAU); c.stroke();
    line(c, [[0, -0.6], [0, -0.85]], '#333', 0.06); shine(c, -0.2, -0.3, 0.14);
  },
  arrowhead(c, h) {
    poly(c, [[0, -0.85], [0.42, 0.35], [0.22, 0.42], [0.18, 0.7], [-0.18, 0.7], [-0.22, 0.42], [-0.42, 0.35]], h, shade(h, -0.5), 0.05);
    c.fillStyle = shade(h, 0.25);
    for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse((i % 2 ? 0.1 : -0.1), -0.45 + i * 0.13, 0.1, 0.05, i % 2 ? 0.6 : -0.6, 0, TAU); c.fill(); }
  },
  compass(c, h) {
    disc(c, 0, 0, 0.8, h);
    disc(c, 0, 0, 0.6, '#efe6d0', false);
    poly(c, [[0, -0.5], [0.1, 0], [0, 0.08], [-0.1, 0]], '#c83030');
    poly(c, [[0, 0.5], [0.1, 0], [0, -0.08], [-0.1, 0]], '#333');
    c.fillStyle = '#333'; c.font = 'bold 0.2px sans-serif'; c.textAlign = 'center'; c.fillText('N', 0, -0.55 + 0.25);
  },
  harmonica(c, h) {
    rrect(c, -0.85, -0.3, 1.7, 0.6, 0.06, metal(c, 0, -0.3, 0, 0.3, h), shade(h, -0.4), 0.04);
    rrect(c, -0.8, -0.08, 1.6, 0.16, 0.02, '#3a2a1e');
    for (let i = 0; i < 10; i++) rrect(c, -0.74 + i * 0.15, -0.06, 0.08, 0.12, 0.01, '#111');
  },
  tooth(c, h) {
    poly(c, [[0, -0.8], [0.45, 0.35], [0.6, 0.6], [-0.6, 0.6], [-0.45, 0.35]], h, shade(h, -0.5), 0.04);
    rrect(c, -0.6, 0.45, 1.2, 0.3, 0.1, shade(h, 0.35));
    shine(c, -0.12, -0.2, 0.1);
  },
  insulator(c, h) {
    c.fillStyle = h + 'dd';
    c.beginPath(); c.moveTo(-0.65, 0.6); c.lineTo(-0.55, 0.1); c.quadraticCurveTo(-0.5, -0.75, 0, -0.78); c.quadraticCurveTo(0.5, -0.75, 0.55, 0.1); c.lineTo(0.65, 0.6); c.closePath(); c.fill();
    c.strokeStyle = shade(h, 0.4); c.lineWidth = 0.05; c.stroke();
    line(c, [[-0.55, 0.1], [0.55, 0.1]], shade(h, 0.5), 0.05);
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(-0.35, -0.5, 0.1, 0.9);
  },
  car(c, h) {
    c.fillStyle = h;
    c.beginPath(); c.moveTo(-0.85, 0.2); c.lineTo(-0.8, -0.05); c.lineTo(-0.4, -0.12); c.lineTo(-0.2, -0.42); c.lineTo(0.35, -0.42); c.lineTo(0.55, -0.1); c.lineTo(0.85, -0.02); c.lineTo(0.85, 0.2); c.closePath(); c.fill();
    poly(c, [[-0.12, -0.36], [0.05, -0.36], [0.05, -0.14], [-0.3, -0.14]], '#9ad0f0');
    poly(c, [[0.12, -0.36], [0.32, -0.36], [0.45, -0.14], [0.12, -0.14]], '#9ad0f0');
    for (const x of [-0.5, 0.5]) { disc(c, x, 0.22, 0.2, '#222', false); disc(c, x, 0.22, 0.09, '#bbb', false); }
    shine(c, -0.4, -0.05, 0.12);
  },
  dogtag(c, h) {
    rrect(c, -0.5, -0.7, 1.0, 1.35, 0.3, metal(c, -0.5, -0.7, 0.5, 0.7, h), shade(h, -0.4), 0.04);
    c.fillStyle = '#333'; c.beginPath(); c.arc(0, -0.5, 0.07, 0, TAU); c.fill();
    for (let i = 0; i < 3; i++) line(c, [[-0.3, -0.1 + i * 0.2], [0.3, -0.1 + i * 0.2]], shade(h, -0.35), 0.05);
  },
  mirror(c, h) {
    disc(c, 0, 0, 0.78, h);
    const g = c.createLinearGradient(-0.5, -0.5, 0.5, 0.5);
    g.addColorStop(0, '#f4fbff'); g.addColorStop(0.5, '#9ab0c0'); g.addColorStop(1, '#e0ecf4');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.6, 0, TAU); c.fill();
  },
  horseshoe(c, h) {
    c.strokeStyle = metal(c, -0.8, -0.8, 0.8, 0.8, h); c.lineWidth = 0.28; c.lineCap = 'butt';
    c.beginPath(); c.arc(0, -0.05, 0.55, Math.PI * 0.85, Math.PI * 2.15, false); c.stroke();
    c.fillStyle = '#222';
    for (let i = 0; i < 6; i++) { const a = Math.PI * (0.95 + i * 0.22); c.beginPath(); c.arc(Math.cos(a) * 0.55, -0.05 + Math.sin(a) * 0.55, 0.04, 0, TAU); c.fill(); }
  },
  magnifier(c, h) {
    line(c, [[0.3, 0.3], [0.8, 0.8]], '#5a3a22', 0.2);
    c.strokeStyle = metal(c, -0.6, -0.6, 0.4, 0.4, h); c.lineWidth = 0.12;
    c.beginPath(); c.arc(-0.12, -0.12, 0.5, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(190,230,255,0.45)'; c.beginPath(); c.arc(-0.12, -0.12, 0.44, 0, TAU); c.fill();
    shine(c, -0.3, -0.3, 0.14);
  },
  magnet(c, h) {
    c.strokeStyle = h; c.lineWidth = 0.32; c.lineCap = 'butt';
    c.beginPath(); c.arc(0, -0.1, 0.45, Math.PI, 0); c.lineTo(0.45, 0.55); c.moveTo(-0.45, -0.1); c.lineTo(-0.45, 0.55); c.stroke();
    rrect(c, -0.61, 0.45, 0.32, 0.25, 0.02, '#c8ced4'); rrect(c, 0.29, 0.45, 0.32, 0.25, 0.02, '#c8ced4');
  },
  medal(c, h) {
    poly(c, [[-0.35, -0.85], [0, -0.35], [0.35, -0.85], [0.15, -0.85], [0, -0.55], [-0.15, -0.85]], '#3a5ab8');
    disc(c, 0, 0.15, 0.55, h);
    c.fillStyle = shade(h, -0.35);
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 0.14 : 0.32; c.lineTo(Math.cos(a) * r, 0.15 + Math.sin(a) * r); } c.closePath(); c.fill();
  },
  comb(c, h) {
    rrect(c, -0.8, -0.45, 1.6, 0.3, 0.1, h, shade(h, -0.4), 0.04);
    for (let i = 0; i < 16; i++) if (i !== 5 && i !== 11) rrect(c, -0.76 + i * 0.1, -0.18, 0.06, 0.6, 0.02, h);
  },
  glasses(c, h) {
    c.strokeStyle = h; c.lineWidth = 0.07;
    for (const x of [-0.42, 0.42]) { c.fillStyle = 'rgba(200,230,250,0.3)'; c.beginPath(); c.arc(x, 0, 0.32, 0, TAU); c.fill(); c.stroke(); }
    c.beginPath(); c.arc(0, 0.02, 0.12, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    line(c, [[-0.74, -0.05], [-0.9, -0.25]], h, 0.06); line(c, [[0.74, -0.05], [0.9, -0.25]], h, 0.06);
  },
  brooch(c, h) {
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ball(c, Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.25, h, 0.4); }
    ball(c, 0, 0, 0.3, shade(h, 0.3), 0.5);
  },
  jewelbrooch(c, h) {
    disc(c, 0, 0, 0.78, '#e0b030');
    gem(c, 0, 0, 0.42, h);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ball(c, Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0.08, '#f4f4f8', 0.8); }
  },
  ring(c, h) {
    c.strokeStyle = metal(c, -0.7, -0.7, 0.7, 0.7, h); c.lineWidth = 0.2;
    c.beginPath(); c.ellipse(0, 0.1, 0.55, 0.5, 0, 0, TAU); c.stroke();
    shine(c, -0.35, -0.2, 0.1);
  },
  signet(c, h) {
    c.strokeStyle = metal(c, -0.7, -0.7, 0.7, 0.7, h); c.lineWidth = 0.18;
    c.beginPath(); c.ellipse(0, 0.2, 0.5, 0.45, 0, 0, TAU); c.stroke();
    rrect(c, -0.32, -0.6, 0.64, 0.5, 0.12, metal(c, -0.3, -0.6, 0.3, 0, h), shade(h, -0.4), 0.04);
    c.fillStyle = shade(h, -0.4); c.font = 'bold 0.35px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('R', 0, -0.34);
  },
  watch(c, h) {
    rrect(c, -0.2, -0.9, 0.4, 1.8, 0.08, '#4a3a2a');
    disc(c, 0, 0, 0.45, h);
    disc(c, 0, 0, 0.36, '#f4f0e8', false);
    line(c, [[0, 0], [0, -0.25]], '#222', 0.05); line(c, [[0, 0], [0.18, 0.05]], '#222', 0.05);
  },
  pocketwatch(c, h) {
    c.strokeStyle = h; c.lineWidth = 0.08; c.beginPath(); c.arc(0, -0.78, 0.12, 0, TAU); c.stroke();
    disc(c, 0, 0.1, 0.72, h);
    disc(c, 0, 0.1, 0.58, '#f6f0e0', false);
    c.fillStyle = '#333';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.arc(Math.cos(a) * 0.48, 0.1 + Math.sin(a) * 0.48, 0.03, 0, TAU); c.fill(); }
    line(c, [[0, 0.1], [0, -0.25]], '#222', 0.05); line(c, [[0, 0.1], [0.25, 0.2]], '#222', 0.05);
    shine(c, -0.3, -0.2, 0.16);
  },
  buckle(c, h) {
    c.strokeStyle = metal(c, -0.8, -0.6, 0.8, 0.6, h); c.lineWidth = 0.16;
    c.beginPath(); c.roundRect(-0.7, -0.5, 1.4, 1.0, 0.15); c.stroke();
    line(c, [[0, -0.5], [0, 0.5]], h, 0.1);
  },
  robot(c, h) {
    rrect(c, -0.35, -0.75, 0.7, 0.5, 0.08, metal(c, -0.4, 0, 0.4, 0, h), shade(h, -0.4), 0.04);
    rrect(c, -0.45, -0.2, 0.9, 0.75, 0.08, metal(c, -0.5, 0, 0.5, 0, h), shade(h, -0.4), 0.04);
    for (const x of [-0.15, 0.15]) { c.fillStyle = '#e83a3a'; c.beginPath(); c.arc(x, -0.52, 0.07, 0, TAU); c.fill(); }
    rrect(c, -0.25, 0.0, 0.5, 0.25, 0.04, '#333');
    rrect(c, -0.4, 0.55, 0.25, 0.28, 0.04, shade(h, -0.2)); rrect(c, 0.15, 0.55, 0.25, 0.28, 0.04, shade(h, -0.2));
    line(c, [[0, -0.75], [0, -0.92]], '#888', 0.04);
  },
  thermos(c, h) {
    rrect(c, -0.32, -0.6, 0.64, 1.45, 0.14, h, shade(h, -0.4));
    rrect(c, -0.36, -0.85, 0.72, 0.3, 0.08, '#c8ced4', '#7a8288', 0.04);
    rrect(c, -0.32, -0.1, 0.64, 0.18, 0.02, shade(h, -0.25));
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(-0.22, -0.5, 0.08, 1.2);
  },
  trilobite(c, h) {
    c.fillStyle = h; c.beginPath(); c.ellipse(0, 0.05, 0.5, 0.78, 0, 0, TAU); c.fill();
    c.fillStyle = shade(h, -0.3); c.beginPath(); c.ellipse(0, -0.5, 0.48, 0.25, 0, 0, TAU); c.fill();
    c.strokeStyle = shade(h, -0.45); c.lineWidth = 0.04;
    for (let i = 0; i < 9; i++) { const y = -0.25 + i * 0.11; c.beginPath(); c.moveTo(-0.45 * Math.sqrt(1 - (y / 0.82) ** 2), y); c.lineTo(0.45 * Math.sqrt(1 - (y / 0.82) ** 2), y); c.stroke(); }
    line(c, [[-0.13, -0.3], [-0.13, 0.75]], shade(h, -0.45), 0.04); line(c, [[0.13, -0.3], [0.13, 0.75]], shade(h, -0.45), 0.04);
  },
  ammonite(c, h) {
    disc(c, 0, 0, 0.78, h, false);
    c.strokeStyle = shade(h, -0.45); c.lineWidth = 0.05; c.beginPath();
    for (let a = 0; a < 16; a += 0.15) { const r = 0.75 * Math.exp(-a * 0.15); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.stroke();
    for (let a = 0; a < 10; a += 0.45) { const r = 0.75 * Math.exp(-a * 0.15); line(c, [[Math.cos(a) * r, Math.sin(a) * r], [Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.75]], shade(h, -0.3), 0.03); }
  },
  geode(c, h) {
    c.fillStyle = '#8a7a6a'; c.beginPath(); c.ellipse(0, 0, 0.8, 0.68, 0.2, 0, TAU); c.fill();
    c.fillStyle = '#e8e0d4'; c.beginPath(); c.ellipse(0, 0, 0.62, 0.5, 0.2, 0, TAU); c.fill();
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; const x = Math.cos(a) * 0.35, y = Math.sin(a) * 0.27; poly(c, [[x * 1.5, y * 1.5], [x * 0.5 + 0.05, y * 0.5], [x * 0.5 - 0.05, y * 0.5]], i % 2 ? h : shade(h, 0.3)); }
    c.fillStyle = shade(h, -0.4); c.beginPath(); c.ellipse(0, 0, 0.18, 0.13, 0.2, 0, TAU); c.fill();
  },
  pendant(c, h) {
    line(c, [[-0.4, -0.9], [0, -0.55], [0.4, -0.9]], '#c8a03a', 0.05);
    c.fillStyle = h; c.beginPath(); c.ellipse(0, 0.12, 0.45, 0.62, 0, 0, TAU); c.fill();
    c.strokeStyle = shade(h, 0.35); c.lineWidth = 0.06; c.beginPath(); c.ellipse(0, 0.12, 0.3, 0.45, 0, 0, TAU); c.stroke();
    shine(c, -0.15, -0.15, 0.14);
  },
  gem(c, h) { gem(c, 0, 0, 0.75, h); },
  goggles(c, h) {
    rrect(c, -0.9, -0.12, 1.8, 0.24, 0.1, h);
    for (const x of [-0.42, 0.42]) { c.fillStyle = '#222'; c.beginPath(); c.ellipse(x, 0, 0.36, 0.3, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(140,210,255,0.7)'; c.beginPath(); c.ellipse(x, 0, 0.28, 0.22, 0, 0, TAU); c.fill(); }
    shine(c, -0.52, -0.08, 0.08); shine(c, 0.32, -0.08, 0.08);
  },
  clover(c, h) {
    line(c, [[0, 0.1], [0.15, 0.85]], shade(h, -0.3), 0.08);
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.fillStyle = i % 2 ? h : shade(h, 0.1); c.beginPath(); c.ellipse(0, -0.32, 0.22, 0.3, 0, 0, TAU); c.ellipse(0.12, -0.36, 0.16, 0.24, 0.5, 0, TAU); c.fill(); c.restore(); }
    c.strokeStyle = '#d4a62a'; c.lineWidth = 0.05; c.beginPath(); c.arc(0, 0, 0.85, 0, TAU); c.stroke();
  },
  locket(c, h) {
    line(c, [[-0.4, -0.9], [0, -0.62], [0.4, -0.9]], h, 0.05);
    c.fillStyle = metal(c, -0.5, -0.5, 0.5, 0.6, h);
    c.beginPath(); c.moveTo(0, 0.65); c.bezierCurveTo(-0.9, 0.0, -0.45, -0.75, 0, -0.35); c.bezierCurveTo(0.45, -0.75, 0.9, 0.0, 0, 0.65); c.fill();
    c.strokeStyle = shade(h, -0.4); c.lineWidth = 0.04; c.stroke();
  },
  cameo(c, h) {
    c.fillStyle = metal(c, -0.7, -0.8, 0.7, 0.8, '#d4a62a'); c.beginPath(); c.ellipse(0, 0, 0.66, 0.82, 0, 0, TAU); c.fill();
    c.fillStyle = h; c.beginPath(); c.ellipse(0, 0, 0.52, 0.68, 0, 0, TAU); c.fill();
    c.fillStyle = '#f4ece4';
    c.beginPath(); c.moveTo(0.05, -0.5); c.bezierCurveTo(0.35, -0.45, 0.32, -0.05, 0.18, 0.05); c.lineTo(0.22, 0.15); c.lineTo(0.12, 0.2); c.bezierCurveTo(0.1, 0.4, 0.0, 0.5, -0.2, 0.55); c.bezierCurveTo(-0.3, 0.2, -0.35, -0.3, 0.05, -0.5); c.fill();
  },
  journal(c, h) {
    rrect(c, -0.6, -0.75, 1.2, 1.5, 0.08, h, shade(h, -0.4));
    rrect(c, 0.45, -0.72, 0.12, 1.44, 0.02, '#e8dcc0');
    line(c, [[-0.6, 0.0], [0.6, 0.0]], '#8a2a1a', 0.08);
    c.strokeStyle = shade(h, 0.3); c.lineWidth = 0.04; c.beginPath(); c.roundRect(-0.45, -0.6, 0.8, 0.45, 0.05); c.stroke();
  },
  claw(c, h) {
    c.fillStyle = h;
    c.beginPath(); c.moveTo(-0.5, 0.7); c.bezierCurveTo(-0.5, -0.2, 0.0, -0.8, 0.7, -0.75); c.bezierCurveTo(0.2, -0.5, 0.0, 0.0, 0.15, 0.7); c.closePath(); c.fill();
    c.strokeStyle = shade(h, 0.35); c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.25, 0.5); c.bezierCurveTo(-0.2, -0.1, 0.1, -0.5, 0.55, -0.68); c.stroke();
  },
  nugget(c, h) {
    c.fillStyle = metal(c, -0.7, -0.6, 0.7, 0.6, h);
    c.beginPath();
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 0.58 + 0.18 * Math.sin(i * 2.7) + 0.1 * Math.cos(i * 5.1); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8); }
    c.closePath(); c.fill();
    c.fillStyle = shade(h, -0.35); for (const [x, y] of [[-0.2, 0.1], [0.25, -0.1], [0.05, 0.3]]) { c.beginPath(); c.arc(x, y, 0.07, 0, TAU); c.fill(); }
    shine(c, -0.2, -0.25, 0.16);
  },
  mask(c, h) {
    c.fillStyle = metal(c, -0.7, -0.8, 0.7, 0.8, h);
    c.beginPath(); c.moveTo(0.05, -0.85); c.bezierCurveTo(0.7, -0.8, 0.75, 0.3, 0.3, 0.8); c.lineTo(0.05, 0.85); c.lineTo(-0.1, 0.4); c.lineTo(0.0, 0.0); c.lineTo(-0.15, -0.4); c.closePath(); c.fill();
    c.fillStyle = shade(h, -0.6); c.beginPath(); c.ellipse(0.3, -0.25, 0.15, 0.08, 0, 0, TAU); c.fill();
    line(c, [[0.15, 0.45], [0.45, 0.42]], shade(h, -0.55), 0.06);
  },
  idol(c, h) {
    rrect(c, -0.4, 0.55, 0.8, 0.3, 0.06, metal(c, -0.4, 0, 0.4, 0, h));
    c.fillStyle = metal(c, -0.5, -0.8, 0.5, 0.6, h);
    c.beginPath(); c.ellipse(0, 0.1, 0.38, 0.48, 0, 0, TAU); c.fill();
    c.beginPath(); c.arc(0, -0.5, 0.32, 0, TAU); c.fill();
    c.fillStyle = shade(h, -0.55);
    c.beginPath(); c.arc(-0.12, -0.52, 0.06, 0, TAU); c.arc(0.12, -0.52, 0.06, 0, TAU); c.fill();
    c.fillStyle = '#d0103a'; c.beginPath(); c.arc(0, 0.1, 0.1, 0, TAU); c.fill();
    shine(c, -0.12, -0.65, 0.1);
  },
  mammoth(c, h) {
    rrect(c, -0.75, -0.45, 1.5, 0.9, 0.25, h, shade(h, -0.45), 0.05);
    c.strokeStyle = shade(h, 0.35); c.lineWidth = 0.07;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(-0.55 + i * 0.18, 0, 0.06, 0.35, 0, 0, TAU); c.stroke(); }
  },
  meteorite(c, h) {
    c.fillStyle = metal(c, -0.8, -0.6, 0.8, 0.6, h);
    c.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = 0.65 + 0.12 * Math.sin(i * 3.1); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.82); }
    c.closePath(); c.fill();
    c.fillStyle = shade(h, -0.45); for (const [x, y, r] of [[-0.25, -0.1, 0.13], [0.2, 0.2, 0.1], [0.3, -0.25, 0.08], [-0.1, 0.3, 0.07]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(200,220,240,0.5)'; c.lineWidth = 0.03; for (let i = 0; i < 4; i++) line(c, [[-0.5, -0.4 + i * 0.25], [0.5, -0.1 + i * 0.25]], 'rgba(200,220,240,0.35)', 0.02);
  },
  crown(c, h) {
    c.fillStyle = metal(c, -0.8, -0.6, 0.8, 0.6, h);
    c.beginPath(); c.moveTo(-0.8, 0.55); c.lineTo(-0.8, -0.35); c.lineTo(-0.45, 0.05); c.lineTo(-0.2, -0.6); c.lineTo(0, -0.05); c.lineTo(0.2, -0.6); c.lineTo(0.45, 0.05); c.lineTo(0.8, -0.35); c.lineTo(0.8, 0.55); c.closePath(); c.fill();
    c.strokeStyle = shade(h, -0.45); c.lineWidth = 0.04; c.stroke();
    gem(c, 0, 0.3, 0.14, '#d0103a'); gem(c, -0.5, 0.3, 0.1, '#2a4ad8'); gem(c, 0.5, 0.3, 0.1, '#1aa060');
    for (const x of [-0.8, -0.2, 0.2, 0.8]) ball(c, x, x === -0.8 || x === 0.8 ? -0.38 : -0.62, 0.07, '#f4f4f8', 0.8);
  },
  opal(c, h) {
    c.save(); c.beginPath(); c.ellipse(0, 0, 0.75, 0.6, 0, 0, TAU); c.clip();
    const g = c.createLinearGradient(-0.75, -0.6, 0.75, 0.6);
    ['#ff5ac8', '#5ae0ff', '#7aff8a', '#fff05a', '#ff8a5a', '#a85aff'].forEach((col, i) => g.addColorStop(i / 5, col));
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2);
    for (let i = 0; i < 18; i++) { c.fillStyle = `hsla(${(i * 67) % 360},100%,70%,0.55)`; c.beginPath(); c.arc(Math.cos(i * 2.3) * 0.5, Math.sin(i * 1.7) * 0.4, 0.12, 0, TAU); c.fill(); }
    c.restore();
    c.fillStyle = '#111'; c.beginPath(); c.ellipse(0, 0, 0.08, 0.3, 0, 0, TAU); c.fill();
    shine(c, -0.3, -0.3, 0.16);
  },
  star(c, h) {
    const g = c.createRadialGradient(0, 0, 0.05, 0, 0, 0.95);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, h); g.addColorStop(1, 'rgba(255,240,160,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.95, 0, TAU); c.fill();
    c.fillStyle = '#fffbe0';
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 0.22 : 0.6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill();
  },
  heart(c, h) {
    const g = c.createRadialGradient(-0.15, -0.2, 0.05, 0, 0, 0.9);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, h); g.addColorStop(1, shade(h, -0.5));
    c.fillStyle = g;
    c.beginPath(); c.moveTo(0, 0.75); c.bezierCurveTo(-1.0, 0.0, -0.55, -0.85, 0, -0.4); c.bezierCurveTo(0.55, -0.85, 1.0, 0.0, 0, 0.75); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 0.04;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-0.3 + i * 0.3, -0.35); c.lineTo(0, 0.6); c.stroke(); }
  },
  event(c, h) {
    c.strokeStyle = h; c.lineWidth = 0.08; c.setLineDash([0.12, 0.1]);
    c.beginPath(); c.arc(0, 0, 0.75, 0, TAU); c.stroke(); c.setLineDash([]);
    c.fillStyle = h; c.font = 'bold 0.9px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 0, 0.05);
  },
};

/**
 * Draw a find (or a catalogue entry: pass { itemId }) centred at (0, 0), fitting a size x size box.
 * Options: silhouette (a dark shape for undiscovered items), dirt (0..1 mud on it).
 */
export function drawIcon(ctx, find, size, { silhouette = false, dirt = 0 } = {}) {
  const item = ITEM_BY_ID[find.itemId];
  if (!item) return;
  const hex = find.hex || item.color || item.colors?.[0]?.hex || '#999999';
  const draw = SHAPES[item.shape] || SHAPES.pebble;
  ctx.save();
  ctx.scale(size / 2, size / 2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (!silhouette) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = size * 0.06;
    ctx.shadowOffsetY = size * 0.03;
  }
  draw(ctx, hex);
  ctx.restore();
  if (silhouette) {
    // a dark shape only (works in every browser, unlike canvas filters)
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgb(18,22,20)';
    ctx.fillRect(-size, -size, size * 2, size * 2);
    ctx.restore();
  }
  if (dirt > 0 && !silhouette) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = `rgba(92,74,52,${Math.min(0.85, dirt)})`;
    ctx.fillRect(-size, -size, size * 2, size * 2);
    ctx.restore();
  }
}

/** Make a small canvas with an item's icon, e.g. for an <img>-like use in the UI. */
export function iconCanvas(find, size, opts) {
  const c = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = c.height = Math.round(size * dpr);
  c.style.width = c.style.height = size + 'px';
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  drawIcon(ctx, find, size * dpr * 0.9, opts);
  return c;
}
