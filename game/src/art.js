// Every fish is drawn in code from its family silhouette parameters:
// body depth, tail, dorsal fin, snout, whiskers, pattern and colours.
// A released-and-returned fish wears a gold tag and a pale scar.
import { clamp } from './rng.js';

function bodyPath(ctx, L, D, snout) {
  // Fish facing right, centred on origin. L = half-length, D = half-depth.
  ctx.beginPath();
  ctx.moveTo(L, 0);
  ctx.bezierCurveTo(L * (0.55 + snout * 0.2), -D * 1.05, -L * 0.25, -D * 1.12, -L * 0.82, -D * 0.32);
  ctx.lineTo(-L * 0.82, D * 0.32);
  ctx.bezierCurveTo(-L * 0.25, D * 1.12, L * 0.55, D * 1.05, L, 0);
  ctx.closePath();
}

export function drawFish(ctx, sp, x, y, size, opts = {}) {
  const { flip = false, alpha = 1, tag = false, scar = false, silhouette = false, bend = 0 } = opts;
  const b = sp.body;
  const L = size * 0.5 * b.len, D = size * 0.5 * b.depth;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.rotate(bend);
  ctx.globalAlpha = alpha;
  const [cMain, cDark, cLight] = silhouette ? ['#12303c', '#0a2029', '#1d4250'] : sp.colors;

  // Tail fin
  ctx.fillStyle = cDark;
  ctx.beginPath();
  const tw = L * 0.42 * b.tail + 4, th = D * (1.1 + b.tail * 0.9);
  ctx.moveTo(-L * 0.8, 0);
  ctx.lineTo(-L * 0.8 - tw, -th);
  ctx.quadraticCurveTo(-L * 0.8 - tw * 0.55, 0, -L * 0.8 - tw, th);
  ctx.closePath(); ctx.fill();

  // Dorsal fin
  ctx.beginPath();
  ctx.moveTo(-L * 0.45, -D * 0.92);
  ctx.quadraticCurveTo(-L * 0.05, -D * (1.25 + b.fin * 0.85), L * 0.38, -D * 0.88);
  ctx.quadraticCurveTo(0, -D * 0.7, -L * 0.45, -D * 0.92);
  ctx.fill();

  // Body with vertical gradient
  const grad = ctx.createLinearGradient(0, -D, 0, D);
  grad.addColorStop(0, cDark); grad.addColorStop(0.45, cMain); grad.addColorStop(1, cLight);
  bodyPath(ctx, L, D, b.snout);
  ctx.fillStyle = grad; ctx.fill();

  // Pattern, clipped to the body
  if (!silhouette) {
    ctx.save(); bodyPath(ctx, L, D, b.snout); ctx.clip();
    ctx.globalAlpha = alpha * 0.5;
    if (sp.pattern === 'spots') {
      ctx.fillStyle = cDark;
      for (let i = 0; i < 26; i++) {
        const px = -L * 0.75 + ((i * 37) % 100) / 100 * L * 1.6;
        const py = -D * 0.8 + ((i * 53) % 100) / 100 * D * 1.5;
        ctx.beginPath(); ctx.arc(px, py, size * 0.022 + (i % 3), 0, 7); ctx.fill();
      }
    } else if (sp.pattern === 'bars') {
      ctx.fillStyle = cDark;
      for (let i = 0; i < 6; i++) ctx.fillRect(-L * 0.7 + i * L * 0.26, -D * 1.1, L * 0.1, D * 2.2);
    } else if (sp.pattern === 'stripe') {
      ctx.fillStyle = cDark; ctx.fillRect(-L * 0.85, -D * 0.16, L * 1.85, D * 0.32);
    } else if (sp.pattern === 'scales') {
      ctx.strokeStyle = cDark; ctx.lineWidth = 1.4;
      for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.arc(-L * 0.7 + i * L * 0.2 + (r % 2) * L * 0.1, -D * 0.6 + r * D * 0.4, L * 0.11, 0.2, 2.9);
        ctx.stroke();
      }
    } else if (sp.pattern === 'patches') {
      ctx.fillStyle = cDark;
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse(-L * 0.6 + ((i * 41) % 100) / 100 * L * 1.5, -D * 0.5 + ((i * 67) % 100) / 100 * D,
          size * 0.07, size * 0.045, i, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = cLight;
      ctx.beginPath(); ctx.ellipse(L * 0.2, D * 0.3, size * 0.09, size * 0.05, 0.4, 0, 7); ctx.fill();
    } else if (sp.pattern === 'plates') {
      ctx.fillStyle = cLight;
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        ctx.moveTo(-L * 0.75 + i * L * 0.19, -D * 0.25);
        ctx.lineTo(-L * 0.68 + i * L * 0.19, -D * 0.62);
        ctx.lineTo(-L * 0.6 + i * L * 0.19, -D * 0.25);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    ctx.globalAlpha = alpha;
  }

  // Painted detail: wet highlight, lateral line, scale lace, amber rim
  if (!silhouette) {
    ctx.save(); bodyPath(ctx, L, D, b.snout); ctx.clip();
    const sheen = ctx.createLinearGradient(0, -D * 1.1, 0, D * 0.4);
    sheen.addColorStop(0, 'rgba(255,226,175,.75)');
    sheen.addColorStop(0.32, 'rgba(255,226,175,.16)');
    sheen.addColorStop(1, 'rgba(10,18,38,.28)');
    ctx.fillStyle = sheen; ctx.fillRect(-L, -D * 1.2, L * 2.1, D * 2.4);
    ctx.strokeStyle = 'rgba(255,244,214,.34)'; ctx.lineWidth = 1.2;
    for (let r = 0; r < 5; r++) for (let i = 0; i < 13; i++) {
      ctx.beginPath();
      ctx.arc(-L * 0.78 + i * L * 0.13 + (r % 2) * L * 0.06, -D * 0.72 + r * D * 0.34, L * 0.075, 0.3, 2.8);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(20,26,40,.55)'; ctx.lineWidth = Math.max(1.4, size * 0.008);
    ctx.beginPath(); ctx.moveTo(-L * 0.82, D * 0.02);
    ctx.quadraticCurveTo(0, -D * 0.14, L * 0.72, -D * 0.05); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,200,.8)'; ctx.lineWidth = 1.1;
    for (let i = 0; i < 18; i++) {
      const x = -L * 0.78 + i * L * 0.085;
      ctx.beginPath(); ctx.moveTo(x, -D * 0.08); ctx.lineTo(x + 3, D * 0.04); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,196,110,.9)'; ctx.lineWidth = Math.max(1.6, size * 0.009);
    ctx.beginPath();
    ctx.moveTo(L * 0.98, -D * 0.08);
    ctx.bezierCurveTo(L * 0.55, -D * 1.08, -L * 0.25, -D * 1.14, -L * 0.8, -D * 0.34);
    ctx.stroke();
    // Fin rays in the tail
    ctx.strokeStyle = 'rgba(255,230,190,.45)'; ctx.lineWidth = 1.2;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(-L * 0.8, 0);
      ctx.lineTo(-L * 0.8 - (L * 0.42 * b.tail + 4) * 0.92, i * D * 0.24 * (1 + b.tail * 0.5)); ctx.stroke();
    }
  }

  // Pectoral fin
  ctx.fillStyle = cDark;
  ctx.beginPath();
  ctx.ellipse(L * 0.32, D * 0.42, L * 0.2, D * 0.34, 0.7, 0, 7);
  ctx.fill();

  // Gill curve + eye + mouth
  ctx.strokeStyle = silhouette ? cDark : 'rgba(0,0,0,.35)';
  ctx.lineWidth = Math.max(1.5, size * 0.012);
  ctx.beginPath(); ctx.arc(L * 0.52, 0, D * 0.78, -1.1, 1.1); ctx.stroke();
  if (!silhouette) {
    ctx.fillStyle = '#10181d';
    ctx.beginPath(); ctx.arc(L * 0.74, -D * 0.28, Math.min(7, Math.max(2, size * 0.02)), 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(L * 0.75, -D * 0.34, Math.max(1, size * 0.01), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.5)';
    ctx.beginPath(); ctx.moveTo(L * 0.99, D * 0.05); ctx.quadraticCurveTo(L * 0.86, D * 0.22, L * 0.74, D * 0.14); ctx.stroke();
  }
  // Whiskers (catfish, koi, sturgeon)
  if (b.whisker > 0 && !silhouette) {
    ctx.strokeStyle = cDark; ctx.lineWidth = Math.max(1.2, size * 0.01);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.92, D * 0.12 * s);
      ctx.quadraticCurveTo(L * 1.18, D * 0.5 * s, L * (1.05 + b.whisker * 0.25), D * (0.75 + b.whisker * 0.4) * s);
      ctx.stroke();
    }
  }
  // The Ledger's marks: gold tag + release scar
  if (tag) {
    ctx.fillStyle = '#ffd94d'; ctx.strokeStyle = '#a87a10'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-L * 0.55, -D * 0.55, Math.min(15, size * 0.045), 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a5808'; ctx.font = `900 ${Math.min(19, size * 0.06)}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('§', -L * 0.55, -D * 0.55);
  }
  if (scar) {
    ctx.strokeStyle = 'rgba(255,240,220,.65)'; ctx.lineWidth = Math.max(1.6, size * 0.007);
    ctx.beginPath();
    ctx.moveTo(L * 0.05, -D * 0.55); ctx.lineTo(L * 0.16, -D * 0.1); ctx.lineTo(L * 0.06, D * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

// Inline SVG of a species for DOM cards and the collection grid.
export function fishSvg(sp, { caught = true, tag = false } = {}) {
  const b = sp.body;
  const L = 46 * b.len, D = 46 * b.depth;
  const [cMain, cDark, cLight] = caught ? sp.colors : ['#33424c', '#22303a', '#43555f'];
  const tw = L * 0.42 * b.tail + 3, th = D * (1.1 + b.tail * 0.9);
  const id = `g${sp.id.replace(/[^a-z0-9]/g, '')}${caught ? '' : 'u'}`;
  let pattern = '';
  if (caught && sp.pattern === 'spots') {
    for (let i = 0; i < 14; i++) {
      pattern += `<circle cx="${(-L * 0.7 + ((i * 37) % 100) / 100 * L * 1.5).toFixed(1)}" cy="${(-D * 0.7 + ((i * 53) % 100) / 100 * D * 1.3).toFixed(1)}" r="2.2" fill="${cDark}" opacity=".55"/>`;
    }
  } else if (caught && sp.pattern === 'bars') {
    for (let i = 0; i < 6; i++) pattern += `<rect x="${(-L * 0.7 + i * L * 0.26).toFixed(1)}" y="${-D}" width="${(L * 0.1).toFixed(1)}" height="${2 * D}" fill="${cDark}" opacity=".5"/>`;
  } else if (caught && sp.pattern === 'stripe') {
    pattern = `<rect x="${-L * 0.85}" y="${-D * 0.16}" width="${L * 1.85}" height="${D * 0.32}" fill="${cDark}" opacity=".55"/>`;
  } else if (caught && sp.pattern === 'plates') {
    for (let i = 0; i < 9; i++) pattern += `<path d="M ${(-L * 0.75 + i * L * 0.19).toFixed(1)} ${-D * 0.25} L ${(-L * 0.68 + i * L * 0.19).toFixed(1)} ${-D * 0.62} L ${(-L * 0.6 + i * L * 0.19).toFixed(1)} ${-D * 0.25} Z" fill="${cLight}" opacity=".85"/>`;
  } else if (caught && sp.pattern === 'scales') {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++)
      pattern += `<circle cx="${(-L * 0.65 + i * L * 0.2 + (r % 2) * L * 0.1).toFixed(1)}" cy="${(-D * 0.5 + r * D * 0.45).toFixed(1)}" r="${(L * 0.1).toFixed(1)}" fill="none" stroke="${cDark}" stroke-width="1.3" opacity=".55"/>`;
  } else if (caught && sp.pattern === 'patches') {
    for (let i = 0; i < 5; i++) {
      pattern += `<ellipse cx="${(-L * 0.55 + ((i * 41) % 100) / 100 * L * 1.4).toFixed(1)}" cy="${(-D * 0.4 + ((i * 67) % 100) / 100 * D * 0.8).toFixed(1)}" rx="7" ry="4.5" fill="${cDark}" opacity=".7"/>`;
    }
  }
  return `<svg viewBox="-78 -34 156 68" class="fish-svg" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${cDark}"/><stop offset=".5" stop-color="${cMain}"/><stop offset="1" stop-color="${cLight}"/>
    </linearGradient><clipPath id="${id}c"><path d="M ${L} 0 C ${L * 0.6} ${-D * 1.05}, ${-L * 0.25} ${-D * 1.12}, ${-L * 0.82} ${-D * 0.32} L ${-L * 0.82} ${D * 0.32} C ${-L * 0.25} ${D * 1.12}, ${L * 0.55} ${D * 1.05}, ${L} 0 Z"/></clipPath></defs>
    <path d="M ${-L * 0.8} 0 L ${-L * 0.8 - tw} ${-th} Q ${-L * 0.8 - tw * 0.55} 0 ${-L * 0.8 - tw} ${th} Z" fill="${cDark}"/>
    <path d="M ${-L * 0.45} ${-D * 0.92} Q ${-L * 0.05} ${-D * (1.25 + b.fin * 0.85)} ${L * 0.38} ${-D * 0.88} Q 0 ${-D * 0.7} ${-L * 0.45} ${-D * 0.92} Z" fill="${cDark}"/>
    <path d="M ${L} 0 C ${L * 0.6} ${-D * 1.05}, ${-L * 0.25} ${-D * 1.12}, ${-L * 0.82} ${-D * 0.32} L ${-L * 0.82} ${D * 0.32} C ${-L * 0.25} ${D * 1.12}, ${L * 0.55} ${D * 1.05}, ${L} 0 Z" fill="url(#${id})"/>
    <g clip-path="url(#${id}c)">${pattern}<ellipse cx="0" cy="${-D * 0.72}" rx="${L * 0.92}" ry="${D * 0.42}" fill="rgba(255,230,180,.5)"/><path d="M ${-L * 0.82} ${D * 0.02} Q 0 ${-D * 0.16} ${L * 0.72} ${-D * 0.05}" fill="none" stroke="rgba(20,26,40,.55)" stroke-width="1.6"/></g>
    <ellipse cx="${L * 0.32}" cy="${D * 0.42}" rx="${L * 0.2}" ry="${D * 0.34}" fill="${cDark}" transform="rotate(40 ${L * 0.32} ${D * 0.42})"/>
    ${caught ? `<circle cx="${L * 0.74}" cy="${-D * 0.28}" r="3" fill="#10181d"/><circle cx="${L * 0.75}" cy="${-D * 0.36}" r="1.1" fill="#fff"/>` : ''}
    ${tag ? `<circle cx="${-L * 0.55}" cy="${-D * 0.55}" r="6" fill="#ffd94d" stroke="#a87a10"/><text x="${-L * 0.55}" y="${-D * 0.55 + 3}" font-size="8" font-weight="900" text-anchor="middle" fill="#7a5808">§</text>` : ''}
  </svg>`;
}

export function splashParticles(list, x, y, n, color = 'rgba(230,248,255,') {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI - Math.PI / 2 - 0.4;
    const sp = 40 + Math.random() * 190;
    list.push({
      x, y, vx: Math.cos(a) * sp * (Math.random() < 0.5 ? -1 : 1) * 0.7,
      vy: -Math.abs(Math.sin(a)) * sp - 60, r: 1.5 + Math.random() * 3.4,
      life: 0.7 + Math.random() * 0.5, color,
    });
  }
}
export const tensionColor = (t) => (t > 85 ? '#ff5347' : t > 62 ? '#ffb02e' : t > 35 ? '#ffe066' : '#7fd08a');
export { clamp };
