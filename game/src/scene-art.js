// Painted scenery, all in code: a dusk sky with shaded clouds and birds,
// layered ridges (a smoking volcano at Ember Lake, ice at Glacier Run,
// black cliffs at the Trench), three depths of pine forest, then water
// with a broken sun path, light rays, caustics, drowned timber, weed
// beds, rocks and bubbles. The mood changes with the hour and weather,
// so dawn, rain and storm each look like themselves.

const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function pine(ctx, x, base, h, color, detail) {
  ctx.fillStyle = color;
  ctx.fillRect(x - h * 0.022, base - h * 0.16, h * 0.044, h * 0.16);
  const tiers = detail ? 5 : 3;
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers;
    const w = h * (0.34 - f * 0.2), y = base - h * (0.1 + f * 0.78), th = h * 0.3;
    ctx.beginPath();
    ctx.moveTo(x, y - th);
    // scalloped boughs instead of a plain triangle
    for (let s = 0; s <= 4; s++) ctx.lineTo(x + w * (s / 4), y - th + (y - (y - th)) * (s / 4) + (s % 2 ? h * 0.035 : 0));
    for (let s = 4; s >= 0; s--) ctx.lineTo(x - w * (s / 4), y + (s % 2 ? h * 0.035 : 0) - th * (1 - s / 4) * 0 + (s === 0 ? -th : 0));
    ctx.closePath(); ctx.fill();
  }
  if (detail) { // amber rim-light on the sun side
    ctx.strokeStyle = 'rgba(255,178,92,.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x + 2, base - h); ctx.lineTo(x + h * 0.3, base - h * 0.08); ctx.stroke();
  }
}

function ridge(ctx, W, hz, seed, height, color, jag) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(-30, hz + 2);
  const pts = [];
  for (let x = -30; x <= W + 30; x += W / 46) {
    const n = hash(seed + x * 0.013) * 0.62 + Math.abs(Math.sin(x * 0.0042 + seed)) * 0.55
      + Math.abs(Math.sin(x * 0.0016 + seed * 2)) * 0.5;
    const y = hz - height * (0.25 + n * 0.62) + (hash(seed * 3 + x) - 0.5) * jag;
    pts.push([x, y]); ctx.lineTo(x, y);
  }
  ctx.lineTo(W + 30, hz + 2); ctx.closePath(); ctx.fill();
  return pts;
}

export function paintSkyAndShore(ctx, o) {
  const { W, H, hz, t, water: w, sky, sunX, sunY, weather } = o;
  // Sky: deep crown, warm belly, pale horizon seam
  const g = ctx.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, sky.warm > 0.35 ? '#3d3565' : sky.top);
  g.addColorStop(0.42, sky.top);
  g.addColorStop(0.78, sky.bottom);
  g.addColorStop(1, sky.warm > 0.35 ? '#ffd9a0' : sky.bottom);
  ctx.fillStyle = g; ctx.fillRect(-30, -30, W + 60, hz + 32);

  // Sun with halo, core and a thin cloud crossing it
  const sunG = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.34);
  sunG.addColorStop(0, 'rgba(255,226,160,.95)');
  sunG.addColorStop(0.18, 'rgba(255,183,92,.62)');
  sunG.addColorStop(0.55, 'rgba(240,140,90,.18)');
  sunG.addColorStop(1, 'rgba(240,140,90,0)');
  ctx.fillStyle = sunG; ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.34, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff0c4'; ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,205,120,.9)'; ctx.beginPath(); ctx.arc(sunX, sunY, 24, 0, 7); ctx.fill();

  // Shaded clouds: violet bellies, lit crowns
  for (let i = 0; i < 7; i++) {
    const cx = (((i * 0.167 + t * 0.0035 * (1 + (i % 3) * 0.6)) % 1.24) - 0.12) * W;
    const cy = H * (0.045 + (i % 3) * 0.05) + hash(i * 7) * 12;
    const sc = 0.5 + hash(i * 13) * 0.55;
    const puffs = [[0, 0, 46], [48, 8, 34], [-50, 10, 32], [16, -16, 32], [-18, -10, 28], [82, 16, 22]];
    ctx.fillStyle = weather === 'storm' ? 'rgba(64,62,88,.88)' : 'rgba(122,96,128,.55)';
    for (const [dx, dy, r] of puffs) { ctx.beginPath(); ctx.ellipse(cx + dx * sc, cy + (dy + 9) * sc, r * sc, r * 0.52 * sc, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = weather === 'storm' ? 'rgba(96,94,122,.92)' : 'rgba(255,224,196,.92)';
    for (const [dx, dy, r] of puffs) { ctx.beginPath(); ctx.ellipse(cx + dx * sc, cy + dy * sc, r * sc, r * 0.54 * sc, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,246,228,.95)';
    for (const [dx, dy, r] of puffs.slice(0, 4)) { ctx.beginPath(); ctx.ellipse(cx + dx * sc - 6, cy + (dy - 8) * sc, r * 0.72 * sc, r * 0.36 * sc, 0, 0, 7); ctx.fill(); }
  }
  // Birds going home
  ctx.strokeStyle = 'rgba(38,30,58,.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = (((i * 0.11 + 0.22 + t * 0.006) % 1.1) - 0.05) * W;
    const by = H * (0.1 + hash(i * 31) * 0.12) + Math.sin(t * 1.4 + i) * 4;
    const flap = Math.sin(t * 7 + i * 2.1) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 9, by + flap); ctx.stroke();
  }

  // Far ridges in aerial perspective
  const icy = w.id === 'glacier';
  ridge(ctx, W, hz, 4.7, H * 0.2, icy ? 'rgba(190,214,232,.8)' : 'rgba(107,86,130,.62)', 8);
  ridge(ctx, W, hz, 9.2, H * 0.145, icy ? 'rgba(150,182,205,.9)' : 'rgba(78,62,102,.82)', 12);

  if (w.id === 'emberlake') {
    // The volcano that warms the springs, smoke drifting off its crater
    const vx = W * 0.68, vw = W * 0.18, vh = H * 0.22;
    const vg = ctx.createLinearGradient(vx - vw, 0, vx + vw, 0);
    vg.addColorStop(0, '#4a3654'); vg.addColorStop(0.55, '#5d4158'); vg.addColorStop(1, '#33263e');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.moveTo(vx - vw, hz + 2);
    ctx.quadraticCurveTo(vx - vw * 0.42, hz - vh * 0.72, vx - vw * 0.13, hz - vh);
    ctx.lineTo(vx + vw * 0.13, hz - vh);
    ctx.quadraticCurveTo(vx + vw * 0.46, hz - vh * 0.66, vx + vw, hz + 2);
    ctx.closePath(); ctx.fill();
    // lava seams + crater glow
    ctx.strokeStyle = 'rgba(255,120,52,.85)'; ctx.lineWidth = 2.4;
    for (const [dx, len] of [[-0.05, 0.5], [0.03, 0.72], [0.09, 0.38]]) {
      ctx.beginPath(); ctx.moveTo(vx + vw * dx, hz - vh + 4);
      ctx.quadraticCurveTo(vx + vw * (dx + 0.08), hz - vh * (1 - len * 0.5), vx + vw * (dx + 0.16), hz - vh * (1 - len));
      ctx.stroke();
    }
    const cg = ctx.createRadialGradient(vx, hz - vh, 2, vx, hz - vh, 66);
    cg.addColorStop(0, 'rgba(255,170,80,.9)'); cg.addColorStop(1, 'rgba(255,120,52,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(vx, hz - vh, 66, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(226,205,205,.5)';
    for (let i = 0; i < 9; i++) {
      const p = (i / 9 + t * 0.02) % 1;
      ctx.beginPath();
      ctx.ellipse(vx + p * W * 0.09 + Math.sin(p * 9) * 8, hz - vh - 12 - p * H * 0.1,
        12 + p * 38, 6 + p * 12, 0, 0, 7); ctx.fill();
    }
  }

  // Three depths of forest; the near shore keeps the dock clear
  const layers = [
    { n: 64, h: H * 0.055, color: 'rgba(58,70,96,.75)', base: hz - 2, detail: false },
    { n: 40, h: H * 0.085, color: 'rgba(32,58,64,.92)', base: hz + 1, detail: false },
    { n: 22, h: H * 0.135, color: '#122e2c', base: hz + 5, detail: true },
  ];
  layers.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const x = ((i + hash(li * 91 + i) * 0.8) / L.n) * W * 1.04 - W * 0.02;
      if (li === 2 && x > W * 0.13 && x < W * 0.35) continue;
      pine(ctx, x, L.base, L.h * (0.72 + hash(li * 57 + i * 3) * 0.62), L.color, L.detail);
    }
  });
  // Mist lying on the far water
  const mg = ctx.createLinearGradient(0, hz - 26, 0, hz + 18);
  mg.addColorStop(0, 'rgba(255,232,205,0)'); mg.addColorStop(0.6, 'rgba(255,232,205,.34)'); mg.addColorStop(1, 'rgba(255,232,205,0)');
  ctx.fillStyle = mg; ctx.fillRect(-30, hz - 26, W + 60, 44);
}

export function paintWater(ctx, o) {
  const { W, H, hz, t, water: w, sunX, weather } = o;
  const wg = ctx.createLinearGradient(0, hz, 0, H);
  wg.addColorStop(0, w.water[0]);
  wg.addColorStop(0.16, w.water[0]);
  wg.addColorStop(0.55, w.water[1]);
  wg.addColorStop(1, '#0a1226');
  ctx.fillStyle = wg; ctx.fillRect(-30, hz, W + 60, H - hz + 30);

  // Drowned timber: the structure the big fish hold on
  ctx.strokeStyle = 'rgba(22,24,46,.42)'; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const x = W * (0.06 + hash(i * 41) * 0.9);
    if (x > W * 0.3 && x < W * 0.42) continue;
    const top = hz + 26 + hash(i * 17) * 60, bot = H - 26 - hash(i * 23) * 70;
    ctx.lineWidth = 3.4 + hash(i * 7) * 3.4;
    ctx.beginPath(); ctx.moveTo(x, bot);
    ctx.quadraticCurveTo(x + Math.sin(i * 5) * 18, (top + bot) / 2, x + Math.sin(i * 9) * 26, top); ctx.stroke();
    ctx.lineWidth = 2.6;
    for (let b = 0; b < 4; b++) {
      const y = top + (bot - top) * (0.12 + b * 0.2), dir = b % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(x + Math.sin(i * 9) * 10, y);
      ctx.quadraticCurveTo(x + dir * 34, y - 16, x + dir * (52 + hash(i + b) * 30), y - 40); ctx.stroke();
    }
  }
  // Light rays slanting down from the sun path
  ctx.fillStyle = 'rgba(255,214,150,.07)';
  for (let i = 0; i < 6; i++) {
    const x = sunX - 190 + i * 74 + Math.sin(t * 0.5 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(x, hz + 4); ctx.lineTo(x + 30, hz + 4);
    ctx.lineTo(x + 128, H); ctx.lineTo(x + 40, H);
    ctx.closePath(); ctx.fill();
  }
  // Weed beds swaying, rocks, and the lake floor
  ctx.fillStyle = 'rgba(8,14,28,.92)';
  ctx.beginPath(); ctx.moveTo(-30, H + 30);
  for (let x = -30; x <= W + 30; x += 42) ctx.lineTo(x, H - 14 - hash(x * 0.7) * 34 - Math.abs(Math.sin(x * 0.004)) * 16);
  ctx.lineTo(W + 30, H + 30); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = hash(i * 67) * W, base = H - 8 - hash(i * 31) * 26;
    const rw = 22 + hash(i * 13) * 58, rh = 10 + hash(i * 19) * 22;
    ctx.fillStyle = i % 3 ? 'rgba(24,30,52,.95)' : 'rgba(38,42,70,.95)';
    ctx.beginPath(); ctx.ellipse(x, base, rw, rh, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(150,190,220,.28)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(x, base, rw, rh, 0, Math.PI * 1.08, Math.PI * 1.62); ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 83) * W, base = H - 6 - hash(i * 29) * 40;
    const h = 34 + hash(i * 37) * 110, sway = Math.sin(t * 1.1 + i * 1.7) * 12;
    ctx.strokeStyle = i % 4 ? 'rgba(26,96,86,.72)' : 'rgba(44,130,104,.8)';
    ctx.lineWidth = 2.4 + hash(i) * 2;
    ctx.beginPath(); ctx.moveTo(x, base);
    ctx.bezierCurveTo(x + sway * 0.3, base - h * 0.4, x - sway * 0.5, base - h * 0.75, x + sway, base - h);
    ctx.stroke();
    if (i % 6 === 0) { // seed head
      ctx.fillStyle = 'rgba(120,190,150,.8)';
      ctx.beginPath(); ctx.ellipse(x + sway, base - h, 4, 9, sway * 0.02, 0, 7); ctx.fill();
    }
  }
  // Caustic lace on the floor + rising bubbles
  ctx.strokeStyle = 'rgba(160,225,235,.16)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 46; i++) {
    const x = hash(i * 97) * W + Math.sin(t * 0.8 + i) * 9;
    const y = H - 20 - hash(i * 43) * H * 0.16;
    ctx.beginPath(); ctx.ellipse(x, y, 16 + hash(i * 11) * 34, 4 + hash(i * 5) * 5, 0, 0, 7); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,245,255,.55)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 34; i++) {
    const x = hash(i * 53) * W + Math.sin(t * 2 + i * 3) * 6;
    const y = H - (((t * (14 + hash(i) * 22) + hash(i * 71) * 600) % (H - hz - 30)));
    ctx.beginPath(); ctx.arc(x, y, 1.4 + hash(i * 3) * 2.6, 0, 7); ctx.stroke();
  }

  // Surface: shore reflection, broken sun path, shimmer, rain rings
  ctx.fillStyle = 'rgba(20,34,52,.4)'; ctx.fillRect(-30, hz, W + 60, 22);
  for (let i = 0; i < 130; i++) {
    const y = hz + 6 + Math.pow(hash(i * 61), 1.6) * (H - hz) * 0.62;
    const spread = 16 + (y - hz) * 0.34;
    const x = sunX + (hash(i * 23) - 0.5) * 2 * spread + Math.sin(t * 2.4 + i * 4.7) * 9;
    const len = 8 + hash(i * 7) * (14 + (y - hz) * 0.14);
    ctx.fillStyle = i % 5 ? 'rgba(255,205,128,.5)' : 'rgba(255,240,200,.85)';
    ctx.beginPath(); ctx.ellipse(x, y, len, 1.7 + (y - hz) * 0.006, 0, 0, 7); ctx.fill();
  }
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 110; i++) {
    const y = hz + 10 + Math.pow(hash(i * 47), 1.35) * (H - hz - 40);
    const x = (hash(i * 89) * 1.08 - 0.04) * W + Math.sin(t * 1.6 + i * 2.9) * 13;
    const len = 12 + hash(i * 13) * 46 + (y - hz) * 0.1;
    ctx.strokeStyle = `rgba(205,238,250,${0.1 + hash(i * 3) * 0.3})`;
    ctx.beginPath(); ctx.moveTo(x - len / 2, y);
    ctx.quadraticCurveTo(x, y - 3.4, x + len / 2, y); ctx.stroke();
  }
  if (weather === 'rain' || weather === 'storm') {
    ctx.strokeStyle = 'rgba(225,246,255,.6)'; ctx.lineWidth = 1.4;
    for (let i = 0; i < 42; i++) {
      const p = (t * 0.9 + hash(i * 37)) % 1;
      const x = hash(i * 73) * W, y = hz + 8 + hash(i * 19) * 90;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath(); ctx.ellipse(x, y, 3 + p * 17, 1 + p * 4.4, 0, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(215,238,255,.42)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 97 + t * 560) % (W + 80)) - 40, y = (i * 61 + t * 840) % (hz + 30);
      ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 19);
    }
    ctx.stroke();
  }
  // Bright surface seam
  ctx.strokeStyle = 'rgba(255,236,200,.75)'; ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = -30; x <= W + 30; x += 26) {
    const y = hz + 2 + Math.sin(x * 0.02 + t * 2.2) * 2.2;
    x === -30 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
}

export function paintForeground(ctx, o) {
  const { W, H, hz, t } = o;
  // Reeds and cattails framing the near corners
  for (const side of [0, 1]) {
    for (let i = 0; i < 26; i++) {
      const x = side ? W - hash(i * 43 + 9) * W * 0.075 : hash(i * 43) * W * 0.07;
      const base = hz + 66 + hash(i * 17) * 46;
      const h = 66 + hash(i * 29) * 116, sway = Math.sin(t * 1.3 + i * 2.2) * 7;
      ctx.strokeStyle = i % 3 ? 'rgba(14,44,40,.95)' : 'rgba(24,72,60,.95)';
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(x, base);
      ctx.quadraticCurveTo(x + sway * 0.4, base - h * 0.6, x + sway + (side ? -9 : 9), base - h); ctx.stroke();
      if (i % 5 === 0) {
        ctx.fillStyle = '#4a2c18';
        ctx.beginPath(); ctx.ellipse(x + sway + (side ? -9 : 9), base - h + 12, 4.6, 15, sway * 0.01, 0, 7); ctx.fill();
      }
    }
  }
  // Vignette to seat the HUD
  const v = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.42, W / 2, H * 0.52, H * 0.98);
  v.addColorStop(0, 'rgba(4,10,22,0)'); v.addColorStop(1, 'rgba(4,10,22,.42)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}
