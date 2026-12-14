// Leviathan Ledger — every fish you release grows the next one.
// 96 species · 8 waters · 40 baits · 24 rods & reels · 18 legends.
// Scene rendering, input and the cast -> bite -> fight -> ledger loop.
import { makeRng, clamp, lerp, fmt, fmtKg } from './rng.js';
import { SPECIES, LEGENDS, speciesById } from './species.js';
import { WATERS, BAITS, RODS, REELS, LINES, UPGRADES, waterById } from './waters-gear.js';
import { drawFish, splashParticles, tensionColor } from './art.js';
import { paintSkyAndShore, paintWater, paintForeground } from './scene-art.js';
import { sfx, setMuted, isMuted } from './audio.js';
import {
  newGame, recordCatch, keepFish, releaseFish, claimContracts, advanceTime,
  endDay, water, rod, reel, bait, collectionCount, clockLabel,
} from './state.js';
import { decideFish, newWait, stepWait, newFight, stepFight, BEHAVIOURS } from './fishing.js';
import {
  renderHud, renderLog, renderShop, renderWaters, renderCatchCard,
  hideCatchCard, renderSummary, renderHelp,
} from './ui.js';

const params = new URLSearchParams(location.search);
const rng = makeRng(parseInt(params.get('seed') || '7', 10));
const s = newGame(rng);
const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');
let W = 1280, H = 800;
function resize() {
  W = canvas.width = innerWidth; H = canvas.height = innerHeight;
}
addEventListener('resize', resize); resize();

const view = {
  t: 0, mouseX: 0.72, charging: false, charge: 0, castAnim: 0,
  bobber: null, wait: null, fish: null, fight: null, lure: null,
  particles: [], shadows: [], shake: 0, bannerT: 0, shopTab: 'rods',
  summary: null, held: false, reelClickT: 0,
};
for (let i = 0; i < 9; i++) {
  view.shadows.push({
    x: rng.next(), y: rng.range(0.12, 0.8), sp: rng.pick(SPECIES),
    dir: rng.chance(0.5) ? 1 : -1, speed: rng.range(0.008, 0.03), size: rng.range(46, 130),
  });
}

function banner(text, sub = '', secs = 1.6) {
  const b = document.getElementById('banner');
  b.innerHTML = text + (sub ? `<small>${sub}</small>` : '');
  b.classList.add('show'); view.bannerT = secs;
}
function say(text) { s.message = text; s.messageT = 4; }
function refresh() { renderHud(s); }

// ---------- flow ----------
function startCast() {
  if (s.phase !== 'idle' && s.phase !== 'title') return;
  s.phase = 'aim'; view.charging = true; view.charge = 0;
}
function releaseCast() {
  if (s.phase !== 'aim') return;
  const power = 0.25 + view.charge * 0.75;
  const distM = Math.round(rod(s).cast * power * (0.7 + view.mouseX * 0.55));
  const w = water(s);
  const depthM = clamp(w.depth[0] + (w.depth[1] - w.depth[0]) * power * rng.range(0.7, 1.1),
    w.depth[0], w.depth[1]);
  s.phase = 'cast'; view.castAnim = 0; view.charging = false;
  view.pending = { distM, depthM };
  sfx.cast();
}
function lureLands() {
  const { distM, depthM } = view.pending;
  view.fish = decideFish(s, rng, depthM + bait(s).depthBias);
  view.wait = newWait(s, rng, view.fish);
  view.bobber = { x: 0.3 + clamp(distM / 90, 0, 0.62), dip: 0, distM, depthM };
  s.phase = 'wait';
  splashParticles(view.particles, view.bobber.x * W, horizonY() + 26, 22);
  sfx.plip();
  say(`Cast ${distM} m · lure at ${depthM.toFixed(1)} m · ${water(s).structure}`);
}
function strike() {
  if (s.phase !== 'wait' || !view.wait) return;
  if (view.wait.state === 'bite') {
    s.phase = 'fight';
    view.fight = newFight(s, view.fish, view.bobber.distM);
    view.fight.behaviour = view.fish.legend || view.fish.markedTag ? 'run' : 'cruise';
    sfx.hook(); sfx.splash();
    view.shake = 7;
    splashParticles(view.particles, view.bobber.x * W, horizonY() + 30, 46);
    banner(view.fish.legend ? `★ ${view.fish.legend.name}` : 'HOOKED!',
      view.fish.markedTag ? 'a marked fish returns — gold tag, old scar' : 'read the fight: give line on the run', 1.8);
    if (view.fish.legend) sfx.legend();
  } else {
    s.phase = 'idle'; view.wait = null; view.bobber = null; view.fish = null;
    sfx.error();
    banner('SPOOKED!', 'that was a nibble — wait for the hard plunge', 1.5);
    afterCast();
  }
  refresh();
}
function afterCast() {
  if (advanceTime(s, rng.range(0.22, 0.4), rng)) showSummary();
  refresh();
}
function showSummary() {
  view.summary = endDay(s, rng);
  s.phase = 'panel'; s.panel = 'summary';
  renderSummary(s, view.summary);
  document.getElementById('panel').classList.remove('hidden');
}
function landFish() {
  const fish = view.fight.fish;
  const { isNew } = recordCatch(s, fish);
  s.phase = 'catch';
  document.getElementById('fightbar').classList.remove('show');
  renderCatchCard(s, fish, isNew);
  sfx.splash(); if (fish.legend) sfx.legend();
  view.shake = 5;
  splashParticles(view.particles, W * 0.42, horizonY() + 34, 60);
  refresh();
}
function loseFish(kind) {
  s.phase = 'idle';
  document.getElementById('fightbar').classList.remove('show');
  view.fight = null; view.bobber = null; view.fish = null;
  if (kind === 'snapped') { s.totals.snapped++; sfx.snap(); banner('LINE SNAPPED!', 'tension past the drag ceiling parts the line', 1.9); }
  else if (kind === 'thrown') banner('HOOK THROWN!', 'too much slack — keep tension in the gold zone', 1.9);
  else banner('SPOOLED!', 'it took every metre of line', 1.9);
  afterCast();
}
function resolveCatch(keep) {
  if (s.phase !== 'catch' || !view.fight) return;
  const fish = view.fight.fish;
  hideCatchCard();
  if (keep) {
    const value = keepFish(s, fish);
    sfx.coin();
    banner(`◉ +${fmt(value)}`, `${fish.species.name} sold · day earnings ◉${fmt(s.today.earned)}`, 1.7);
  } else {
    const { marked, grew } = releaseFish(s, fish);
    sfx.release();
    banner(grew ? `§ STAGE ${marked.stage} — IT GROWS AGAIN` : `§ ENTERED IN THE LEDGER §${marked.tag}`,
      `${fish.species.name} returns ~${(1.35 + marked.stage * 0.3).toFixed(1)}× bigger · ${s.ledger.length} marked fish growing`, 2.1);
  }
  for (const c of claimContracts(s)) say(`Contract paid: ${c.title} ◉+${fmt(c.reward)}`);
  view.fight = null; view.bobber = null; view.fish = null;
  s.phase = 'idle';
  afterCast();
}

// ---------- panels & shop actions ----------
function openPanel(name) {
  if (s.phase === 'fight' || s.phase === 'catch') return;
  s.panel = name; s.phase = 'panel';
  const p = document.getElementById('panel');
  p.classList.remove('hidden');
  if (name === 'log') renderLog(s);
  else if (name === 'shop') renderShop(s, view.shopTab);
  else if (name === 'waters') renderWaters(s);
  else if (name === 'help') renderHelp();
  else if (name === 'summary' && view.summary) renderSummary(s, view.summary);
}
function closePanel() {
  document.getElementById('panel').classList.add('hidden');
  s.panel = null;
  if (s.phase === 'panel') s.phase = 'idle';
  refresh();
}
function buy(kind, id) {
  const catalog = { rod: RODS, reel: REELS, bait: BAITS, line: LINES, upgrade: UPGRADES }[kind];
  const item = catalog.find((i) => i.id === id);
  const owned = s.owned.has(id) || s.upgrades.has(id);
  if (!owned) {
    if (s.coins < item.price) { sfx.error(); say(`Not enough coins for ${item.name}`); return; }
    s.coins -= item.price;
    if (kind === 'upgrade') s.upgrades.add(id); else s.owned.add(id);
    sfx.buy(); say(`Bought ${item.name}`);
  }
  if (kind === 'rod') s.rodId = id;
  if (kind === 'reel') s.reelId = id;
  if (kind === 'line') s.lineId = id;
  if (kind === 'bait') s.baitId = id;
  renderShop(s, view.shopTab); refresh();
}
function travel(id) {
  const w = waterById(id);
  if (!s.unlockedWaters.includes(id)) {
    if (s.coins < w.unlock) { sfx.error(); say(`${w.name} unlocks for ◉${fmt(w.unlock)}`); return; }
    s.coins -= w.unlock; s.unlockedWaters.push(id); sfx.buy();
  }
  s.waterId = id; advanceTime(s, 0.5, rng);
  banner(w.name.toUpperCase(), w.note, 2);
  closePanel();
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === 'close') closePanel();
  else if (act === 'log') openPanel('log');
  else if (act === 'shop') openPanel('shop');
  else if (act === 'waters') openPanel('waters');
  else if (act === 'help') openPanel('help');
  else if (act === 'tab') { view.shopTab = btn.dataset.tab; renderShop(s, view.shopTab); }
  else if (act === 'buy') buy(btn.dataset.kind, btn.dataset.id);
  else if (act === 'water') travel(btn.dataset.id);
  else if (act === 'keep') resolveCatch(true);
  else if (act === 'release') resolveCatch(false);
  else if (act === 'mute') { setMuted(!isMuted()); btn.textContent = isMuted() ? '🔇 [N]' : '🔊 [N]'; }
  else if (act === 'cast') { if (s.phase === 'wait') strike(); else if (s.phase === 'idle' || s.phase === 'title') { startCast(); setTimeout(releaseCast, 450); } }
});

// ---------- input ----------
canvas.addEventListener('mousemove', (e) => { view.mouseX = e.clientX / W; });
canvas.addEventListener('mousedown', () => {
  view.held = true;
  if (s.phase === 'idle' || s.phase === 'title') startCast();
  else if (s.phase === 'wait') strike();
});
addEventListener('mouseup', () => { view.held = false; if (s.phase === 'aim') releaseCast(); });
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'spacebar') {
    e.preventDefault();
    if (!e.repeat) {
      view.held = true;
      if (s.phase === 'idle' || s.phase === 'title') startCast();
      else if (s.phase === 'wait') strike();
    }
  }
  else if (k === '1' || k === '2' || k === '3') {
    view.lure = ['jig', 'twitch', 'retrieve'][+k - 1]; view.lureT = 0.9;
    if (s.phase === 'wait') say(`Working the lure: ${view.lure}`);
  }
  else if (k === 'k') resolveCatch(true);
  else if (k === 'r') resolveCatch(false);
  else if (k === 'l') s.panel === 'log' ? closePanel() : openPanel('log');
  else if (k === 'b') s.panel === 'shop' ? closePanel() : openPanel('shop');
  else if (k === 'm') s.panel === 'waters' ? closePanel() : openPanel('waters');
  else if (k === 'h') s.panel === 'help' ? closePanel() : openPanel('help');
  else if (k === 'n') setMuted(!isMuted());
  else if (k === 'escape') closePanel();
});
addEventListener('keyup', (e) => {
  if (e.key === ' ') { view.held = false; if (s.phase === 'aim') releaseCast(); }
});

// ---------- scene ----------
const horizonY = () => H * 0.46;
function skyColors() {
  const w = water(s);
  const dusk = clamp((s.hour - 16.5) / 4, 0, 1);
  const dawn = clamp((8 - s.hour) / 2, 0, 1);
  return { top: w.sky[0], bottom: w.sky[1], warm: Math.max(dusk, dawn * 0.8) };
}
function drawScene() {
  const w = water(s), hz = horizonY(), t = view.t;
  ctx.save();
  if (view.shake > 0.2) ctx.translate((Math.random() - 0.5) * view.shake, (Math.random() - 0.5) * view.shake);
  const sky = skyColors();
  const sunT = clamp((s.hour - 5.5) / 15, 0, 1);
  const sunX = W * (0.08 + sunT * 0.84), sunY = hz - Math.sin(sunT * Math.PI) * H * 0.3 - 30;
  const scene = { W, H, hz, t, water: w, sky, sunX, sunY, weather: s.weather };
  paintSkyAndShore(ctx, scene);
  paintWater(ctx, scene);
  // Underwater fish shadows (sonar makes them honest)
  const sonar = s.upgrades.has('sonar-2') ? 2 : s.upgrades.has('sonar-1') ? 1 : 0;
  for (const sh of view.shadows) {
    sh.x += sh.dir * sh.speed * 0.016;
    if (sh.x > 1.08) sh.x = -0.08; if (sh.x < -0.08) sh.x = 1.08;
    const y = hz + 46 + sh.y * (H - hz - 110);
    const bob = Math.sin(t * 1.7 + sh.x * 20) * 5;
    drawFish(ctx, sh.sp, sh.x * W, y + bob, sh.size, {
      flip: sh.dir < 0, alpha: sonar ? 0.5 : 0.3, silhouette: !sonar,
      bend: Math.sin(t * 3 + sh.x * 24) * 0.07,
    });
    if (sonar === 2 && sh.sp.rarity >= 3) {
      ctx.strokeStyle = 'rgba(255,217,77,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sh.x * W, y + bob, sh.size * 0.42, 0, 7); ctx.stroke();
    }
  }
  drawDockAndAngler(hz);
  drawLineAndFish(hz);
  paintForeground(ctx, scene);
  // Particles
  for (const p of view.particles) {
    ctx.fillStyle = p.color + clamp(p.life, 0, 1) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  // Title / aim / message overlays
  if (s.phase === 'title') drawTitle();
  if (s.phase === 'aim') drawAim(hz);
  if (s.messageT > 0) {
    ctx.font = `italic 600 ${clamp(W * 0.014, 13, 19)}px Georgia, serif`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(s.message).width + 34;
    ctx.fillStyle = 'rgba(6,26,38,.82)';
    ctx.beginPath(); ctx.roundRect(W / 2 - tw / 2, H - 118, tw, 34, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillText(s.message, W / 2, H - 96);
  }
  ctx.restore();
}

function drawTitle() {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,18,28,.38)'; ctx.fillRect(0, H * 0.2, W, H * 0.42);
  ctx.fillStyle = '#ffd94d';
  ctx.font = `900 ${clamp(W * 0.058, 40, 84)}px Georgia, serif`;
  ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  ctx.fillText('LEVIATHAN LEDGER', W / 2, H * 0.36);
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#eaf6ee';
  ctx.font = `italic 600 ${clamp(W * 0.021, 17, 29)}px Georgia, serif`;
  ctx.fillText('every fish you release grows the next one', W / 2, H * 0.425);
  ctx.font = `700 ${clamp(W * 0.016, 14, 22)}px Georgia, serif`;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('96 species · 8 waters · 40 baits · 24 rods & reels · 18 legends', W / 2, H * 0.475);
  ctx.fillStyle = '#fff';
  ctx.font = `600 ${clamp(W * 0.0145, 13, 20)}px Georgia, serif`;
  ctx.fillText('Hold SPACE to cast — keep for coins, release to grow a Leviathan', W / 2, H * 0.53);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

function rodTip(hz) {
  const bend = s.phase === 'fight' && view.fight ? clamp(view.fight.tension / 100, 0, 1.15) : 0.12;
  const baseX = W * 0.255, baseY = hz - H * 0.145;
  return {
    baseX, baseY,
    tipX: baseX + W * 0.16 - bend * W * 0.045,
    tipY: baseY - H * 0.21 + bend * H * 0.13,
    bend,
  };
}
function drawDockAndAngler(hz) {
  const dx = W * 0.1, dy = hz + 26;
  // Dock planks + posts
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(dx - W * 0.09, dy, W * 0.24, 13);
  ctx.fillStyle = '#46301f';
  for (let i = 0; i < 7; i++) ctx.fillRect(dx - W * 0.09 + i * W * 0.035, dy, 3, 13);
  for (const px of [dx - W * 0.07, dx + W * 0.05, dx + W * 0.13]) ctx.fillRect(px, dy + 10, 10, 52);
  // Boat if owned
  if (s.upgrades.has('boat-1') || s.upgrades.has('boat-2')) {
    ctx.fillStyle = '#7a4a2a';
    ctx.beginPath();
    ctx.moveTo(dx + W * 0.16, dy + 16); ctx.lineTo(dx + W * 0.3, dy + 16);
    ctx.lineTo(dx + W * 0.27, dy + 40); ctx.lineTo(dx + W * 0.19, dy + 40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d'; ctx.font = '900 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('§', dx + W * 0.23, dy + 34);
  }
  // Weathered planks, rope coils, a lit lantern and its water reflection
  ctx.strokeStyle = 'rgba(30,18,10,.7)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.moveTo(dx - W * 0.09 + i * W * 0.015, dy + 1);
    ctx.lineTo(dx - W * 0.09 + i * W * 0.015, dy + 12); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,196,110,.35)'; ctx.fillRect(dx - W * 0.09, dy, W * 0.24, 2.4);
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2.4;
  for (let r = 0; r < 3; r++) {
    ctx.beginPath(); ctx.ellipse(dx + W * 0.028, dy - 3 - r * 3, 17 - r * 3, 5, 0, 0, 7); ctx.stroke();
  }
  const lx = dx - W * 0.078, ly = dy - H * 0.105;
  ctx.strokeStyle = '#2c1c10'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(lx, dy); ctx.lineTo(lx, ly - 14);
  ctx.quadraticCurveTo(lx, ly - 26, lx + 20, ly - 24); ctx.stroke();
  const lamp = ctx.createRadialGradient(lx + 20, ly, 2, lx + 20, ly, 86);
  lamp.addColorStop(0, 'rgba(255,224,150,.95)'); lamp.addColorStop(0.25, 'rgba(255,180,80,.42)');
  lamp.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(lx + 20, ly, 86, 0, 7); ctx.fill();
  ctx.fillStyle = '#241610'; ctx.fillRect(lx + 10, ly - 16, 20, 30);
  ctx.fillStyle = '#ffe2a0'; ctx.fillRect(lx + 14, ly - 11, 12, 19);
  ctx.fillStyle = '#ffb02e'; ctx.beginPath(); ctx.ellipse(lx + 20, ly - 1, 4, 8, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 22; i++) {
    const y = dy + 24 + i * 7, len = 7 + Math.sin(i * 7.3 + view.t * 3) * 5 + i * 0.5;
    ctx.fillStyle = `rgba(255,190,100,${0.55 - i * 0.02})`;
    ctx.beginPath(); ctx.ellipse(lx + 20 + Math.sin(i * 3.1 + view.t * 2.4) * 7, y, len, 1.8, 0, 0, 7); ctx.fill();
  }
  // Bucket of bait + landing net leaning on a post
  ctx.fillStyle = '#31566b';
  ctx.beginPath(); ctx.moveTo(dx + W * 0.1, dy - 22); ctx.lineTo(dx + W * 0.1 + 28, dy - 22);
  ctx.lineTo(dx + W * 0.1 + 24, dy); ctx.lineTo(dx + W * 0.1 + 4, dy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9fd8e8'; ctx.beginPath(); ctx.ellipse(dx + W * 0.1 + 14, dy - 22, 14, 4, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(dx - W * 0.028, dy); ctx.lineTo(dx - W * 0.008, dy - H * 0.085); ctx.stroke();
  ctx.strokeStyle = 'rgba(210,230,235,.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(dx - W * 0.004, dy - H * 0.105, 17, 24, 0.25, 0, 7); ctx.stroke();
  ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(210,230,235,.45)';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(dx - W * 0.004 + i * 7, dy - H * 0.13); ctx.lineTo(dx - W * 0.004 + i * 7, dy - H * 0.082); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dx - W * 0.004 - 15, dy - H * 0.105 + i * 9); ctx.lineTo(dx - W * 0.004 + 15, dy - H * 0.105 + i * 9); ctx.stroke();
  }
  // Angler silhouette with hat
  const ax = W * 0.245, ay = dy;
  ctx.strokeStyle = '#1d2f3a'; ctx.lineWidth = H * 0.02; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - H * 0.008, ay - H * 0.07); ctx.lineTo(ax - H * 0.02, ay); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + H * 0.012, ay - H * 0.07); ctx.lineTo(ax + H * 0.026, ay); ctx.stroke();
  ctx.fillStyle = '#b8860b'; // waders
  ctx.fillRect(ax - H * 0.032, ay - H * 0.026, H * 0.026, H * 0.026);
  ctx.fillRect(ax + H * 0.012, ay - H * 0.026, H * 0.026, H * 0.026);
  ctx.fillStyle = '#274b5e'; // coat
  ctx.beginPath();
  ctx.moveTo(ax - H * 0.034, ay - H * 0.055); ctx.lineTo(ax - H * 0.02, ay - H * 0.135);
  ctx.lineTo(ax + H * 0.028, ay - H * 0.135); ctx.lineTo(ax + H * 0.04, ay - H * 0.055);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,110,.5)'; // dusk rim-light down the coat
  ctx.beginPath();
  ctx.moveTo(ax + H * 0.02, ay - H * 0.135); ctx.lineTo(ax + H * 0.04, ay - H * 0.055);
  ctx.lineTo(ax + H * 0.03, ay - H * 0.055); ctx.lineTo(ax + H * 0.013, ay - H * 0.135);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17303f'; ctx.fillRect(ax - H * 0.03, ay - H * 0.082, H * 0.066, H * 0.012); // belt
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(ax + H * 0.002, ay - H * 0.082, H * 0.012, H * 0.012);
  ctx.fillStyle = '#e8b13c'; ctx.fillRect(ax - H * 0.02, ay - H * 0.135, H * 0.048, H * 0.014); // scarf
  ctx.strokeStyle = '#e8b13c'; ctx.lineWidth = H * 0.011; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - H * 0.018, ay - H * 0.128); // scarf tail in the rain wind
  ctx.quadraticCurveTo(ax - H * 0.07, ay - H * 0.14 + Math.sin(view.t * 3.2) * 4,
    ax - H * 0.105, ay - H * 0.112 + Math.sin(view.t * 3.2 + 1) * 6); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(ax + H * 0.004, ay - H * 0.158, H * 0.024, 0, 7); ctx.fill(); // head
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(ax - H * 0.042, ay - H * 0.174, H * 0.092, H * 0.011);          // hat brim
  ctx.fillRect(ax - H * 0.024, ay - H * 0.202, H * 0.052, H * 0.03);           // hat top
  ctx.strokeStyle = '#274b5e'; ctx.lineWidth = H * 0.017; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax + H * 0.02, ay - H * 0.12); // arm to rod grip
  ctx.quadraticCurveTo(ax + H * 0.055, ay - H * 0.1, W * 0.262, hz - H * 0.138); ctx.stroke();
  ctx.fillStyle = '#e8b48c'; ctx.beginPath(); ctx.arc(W * 0.262, hz - H * 0.138, H * 0.011, 0, 7); ctx.fill();
  // Keepnet + tackle box on the dock
  ctx.fillStyle = '#2a5a48'; ctx.fillRect(dx - W * 0.055, dy - 20, 30, 20);
  ctx.fillStyle = '#8a5a2a'; ctx.fillRect(dx + W * 0.075, dy - 17, 34, 17);
  ctx.fillStyle = '#ffd94d'; ctx.font = '900 12px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('§', dx + W * 0.075 + 17, dy - 4);
  // Rod, bent by tension
  const { baseX, baseY, tipX, tipY, bend } = rodTip(hz);
  ctx.strokeStyle = '#2c1c10'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(baseX - 16, baseY + 12);
  ctx.quadraticCurveTo(baseX + W * 0.09, baseY - H * 0.17, tipX, tipY); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,217,77,.65)'; ctx.lineWidth = 1.6;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const x = lerp(baseX, tipX, t), y = lerp(baseY, tipY, t) - Math.sin(t * Math.PI) * H * 0.03 * (1 - bend);
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, 7); ctx.stroke();
  }
}
function drawAim(hz) {
  const power = view.charge;
  const tx = W * (0.36 + power * 0.52 * (0.7 + view.mouseX * 0.55));
  const ty = hz + 30 + power * 30;
  ctx.strokeStyle = 'rgba(255,217,77,.85)'; ctx.setLineDash([7, 8]); ctx.lineWidth = 2.4;
  ctx.beginPath();
  const { tipX, tipY } = rodTip(hz);
  ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + tx) / 2, Math.min(tipY, ty) - H * 0.16, tx, ty);
  ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(tx, ty, 26 + Math.sin(view.t * 6) * 4, 8, 0, 0, 7); ctx.stroke();
  // Power bar
  const bw = W * 0.34, bx = W / 2 - bw / 2, by = H - 168;
  ctx.fillStyle = 'rgba(6,26,38,.85)';
  ctx.beginPath(); ctx.roundRect(bx - 8, by - 30, bw + 16, 58, 12); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.font = '900 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(`CAST POWER — ${Math.round(rod(s).cast * (0.25 + power * 0.75))} m reach`, W / 2, by - 9);
  ctx.fillStyle = '#0a2432'; ctx.fillRect(bx, by, bw, 16);
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#7fd08a'); grad.addColorStop(0.7, '#ffb02e'); grad.addColorStop(1, '#ff5347');
  ctx.fillStyle = grad; ctx.fillRect(bx, by, bw * power, 16);
}
function drawLineAndFish(hz) {
  const { tipX, tipY } = rodTip(hz);
  const t = view.t;
  if (s.phase === 'cast') {
    const p = view.castAnim;
    const tx = W * (0.3 + clamp(view.pending.distM / 90, 0, 0.62));
    const ty = hz + 26;
    const x = lerp(tipX, tx, p), y = lerp(tipY, ty, p) - Math.sin(p * Math.PI) * H * 0.2;
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + x) / 2, y - 40, x, y); ctx.stroke();
    ctx.fillStyle = '#ff5347'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
    return;
  }
  if (!view.bobber) return;
  const bx = view.bobber.x * W;
  let by = hz + 26 + Math.sin(t * 2.4) * 3;
  if (s.phase === 'wait' && view.wait) {
    if (view.wait.state === 'bite') by += 17 + Math.sin(t * 26) * 4;
    else by += view.bobber.dip;
  }
  let fishX = bx, fishY = by + 46;
  if (s.phase === 'fight' && view.fight) {
    const f = view.fight;
    const distT = clamp(f.distance / (f.maxDistance + 10), 0.06, 1);
    fishX = W * (0.36 + distT * 0.42);
    const b = f.behaviour;
    fishY = hz + 60 + clamp(f.distance, 0, 40) * 2.1;
    if (b === 'dive') fishY += 74;
    if (b === 'jump') fishY = hz + 18 - Math.abs(Math.sin(t * 3.4)) * H * 0.17;
    if (b === 'run') fishX += Math.sin(t * 9) * 9;
    if (b === 'headshake') fishX += Math.sin(t * 30) * 7;
    const size = clamp(126 + f.fish.kg * 4.6, 140, 380);
    const mouthX = fishX + size * 0.44, mouthY = fishY + 4;
    // Foam crown and pressure rings where the fish is tearing the surface
    ctx.strokeStyle = 'rgba(235,250,255,.8)';
    for (let i = 0; i < 5; i++) {
      ctx.lineWidth = 2.6 - i * 0.4; ctx.globalAlpha = 0.85 - i * 0.15;
      ctx.beginPath();
      ctx.ellipse(fishX, hz + 30, size * (0.24 + i * 0.13) + Math.sin(t * 5 + i) * 5, 7 + i * 4.5, 0, 0, 7);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(240,252,255,.95)';
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI, reach = size * (0.16 + ((i * 37) % 50) / 130);
      const px = fishX + Math.cos(a + 0.3) * reach * 1.5;
      const py = hz + 30 - Math.abs(Math.sin(a)) * (22 + ((i * 53) % 58)) + Math.sin(t * 9 + i) * 3;
      ctx.beginPath(); ctx.arc(px, py, 1.4 + ((i * 29) % 34) / 10, 0, 7); ctx.fill();
    }
    // Shadow under the fish, then the fish itself, running away to the right
    ctx.fillStyle = 'rgba(5,10,26,.45)';
    ctx.beginPath(); ctx.ellipse(fishX + 8, fishY + size * 0.2, size * 0.48, size * 0.07, 0, 0, 7); ctx.fill();
    drawFish(ctx, f.fish.species, fishX, fishY, size, {
      tag: !!f.fish.markedTag, scar: !!f.fish.markedTag,
      bend: Math.sin(t * (f.behaviour === 'headshake' ? 26 : 7)) * 0.13,
      alpha: f.behaviour === 'dive' ? 0.78 : 1,
    });
    // Line: rod tip straight to the hook in its mouth, coloured by tension,
    // with a pale core so the strain reads against any water
    const sag = clamp(46 - f.tension * 0.5, 0, 46);
    for (const [style, width] of [[tensionColor(f.tension), 3.4], ['rgba(255,252,240,.95)', 1.4]]) {
      ctx.strokeStyle = style; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo((tipX + mouthX) / 2, Math.max(tipY, mouthY) + sag * 0.4, mouthX, mouthY);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(mouthX, mouthY + 6, 7, -0.4, 2.6); ctx.stroke(); // the hook
    if (f.behaviour === 'jump' || f.behaviour === 'run') {
      if (Math.random() < 0.5) splashParticles(view.particles, fishX, hz + 30, 3);
    }
    // Distance + depth readout on the water
    ctx.font = '900 16px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,26,38,.8)';
    const label = `◎ sonar ${f.distance.toFixed(0)} m out · ${(view.bobber.depthM || 8).toFixed(0)} m deep · ${fmtKg(f.fish.kg)} ${f.fish.species.name}`;
    const tw = ctx.measureText(label).width + 26;
    ctx.beginPath(); ctx.roundRect(fishX - tw / 2, hz + 44, tw, 28, 9); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillText(label, fishX, hz + 64);
    return;
  }
  // Waiting: line to bobber, lure below, shadow of the interested fish
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(tipX, tipY);
  ctx.quadraticCurveTo((tipX + bx) / 2, Math.max(tipY, by) + 26, bx, by); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.sin(t * 1.8) * 8, by + 52); ctx.stroke();
  if (view.fish) {
    const near = view.wait && view.wait.state === 'bite' ? 0.85 : 0.4;
    drawFish(ctx, view.fish.species, bx - 30 + Math.sin(t * 0.9) * 26, by + 74,
      clamp(90 + view.fish.kg * 5, 95, 260),
      { alpha: near, silhouette: !(s.upgrades.has('sonar-1') || s.upgrades.has('sonar-2')),
        tag: !!view.fish.markedTag, bend: Math.sin(t * 4) * 0.1 });
  }
  // Bobber: red/white, dips are the tell
  ctx.fillStyle = '#f4f4f4'; ctx.beginPath(); ctx.arc(bx, by, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff5347'; ctx.beginPath(); ctx.arc(bx, by - 2, 8, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(bx, by + 7, 20 + Math.sin(t * 3) * 4, 5.5, 0, 0, 7); ctx.stroke();
  if (view.wait && view.wait.state === 'bite') {
    ctx.font = '900 30px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d'; ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 8;
    ctx.fillText('STRIKE!', bx, by - 44); ctx.shadowBlur = 0;
  }
}

function renderFightBar() {
  const bar = document.getElementById('fightbar');
  if (s.phase !== 'fight' || !view.fight) { bar.classList.remove('show'); return; }
  const f = view.fight, beh = BEHAVIOURS[f.behaviour];
  const stam = clamp(f.stamina / f.maxStamina * 100, 0, 100);
  bar.classList.add('show');
  bar.innerHTML = `
    <h3>${f.fish.legend ? '★ ' + f.fish.legend.name : f.fish.species.name} · ${fmtKg(f.fish.kg)}</h3>
    <div class="sub">${f.fish.species.rarityLabel} · worth ◉${fmt(f.fish.price)}${f.fish.markedTag ? ' · § marked, stage ' + f.fish.growthStage : ''} · ${f.distance.toFixed(0)} m out</div>
    <div class="meter-label"><span>Line tension</span><span>${Math.round(f.tension)} / drag ${reel(s).drag}</span></div>
    <div class="meter"><div class="goldzone"></div>
      <div style="width:${clamp(f.tension, 0, 100)}%;background:${tensionColor(f.tension)}"></div></div>
    <div class="meter-label"><span>Fish stamina</span><span>${Math.round(stam)}%</span></div>
    <div class="meter"><div style="width:${stam}%;background:linear-gradient(90deg,#5fb6e8,#7fd08a)"></div></div>
    <div class="meter-label"><span>Line strain</span><span>${f.strain > 0.55 ? '⚠ ABOUT TO PART' : 'holding'}</span></div>
    <div class="meter"><div style="width:${clamp(f.strain * 100, 0, 100)}%;background:#ff5347"></div></div>
    <div id="behaviour" style="color:${beh.color}">${beh.label}<small>${beh.hint} · hold SPACE/mouse to reel</small></div>`;
}

// ---------- update loop ----------
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  view.t += dt;
  if (view.bannerT > 0) {
    view.bannerT -= dt;
    if (view.bannerT <= 0) document.getElementById('banner').classList.remove('show');
  }
  if (s.messageT > 0) s.messageT -= dt;
  view.shake *= Math.pow(0.02, dt);
  for (const p of view.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt; p.life -= dt;
  }
  view.particles = view.particles.filter((p) => p.life > 0);

  if (s.phase === 'aim' && view.charging) view.charge = clamp(view.charge + dt * 0.85, 0, 1);
  else if (s.phase === 'cast') {
    view.castAnim += dt * 1.5;
    if (view.castAnim >= 1) lureLands();
  } else if (s.phase === 'wait' && view.wait) {
    if (view.lureT > 0) view.lureT -= dt; else view.lure = null;
    view.bobber.dip = Math.max(0, view.bobber.dip - dt * 26);
    for (const ev of stepWait(view.wait, dt, !!view.lure)) {
      if (ev === 'nibble') { view.bobber.dip = 9; sfx.nibble(); say('…a nibble. Not yet.'); }
      if (ev === 'bite') { sfx.bite(); view.shake = 3; }
      if (ev === 'escaped') {
        banner('IT LET GO', 'strike on the hard plunge, not the nibble', 1.6);
        s.phase = 'idle'; view.wait = null; view.bobber = null; view.fish = null;
        afterCast();
      }
    }
  } else if (s.phase === 'fight' && view.fight && !view.frozen) {
    const reeling = view.held;
    if (reeling) {
      view.reelClickT -= dt;
      if (view.reelClickT <= 0) { sfx.reel(); view.reelClickT = 0.09; }
    }
    for (const ev of stepFight(s, view.fight, dt, reeling, rng)) {
      if (ev === 'landed') landFish();
      else if (ev === 'snapped' || ev === 'thrown' || ev === 'spooled') loseFish(ev);
    }
  }
  drawScene();
  renderFightBar();
  requestAnimationFrame(frame);
}

// ---------- screenshot states: real rich mid-game states ----------
function seedRichState() {
  s.coins = 12480; s.day = 14; s.hour = 17.6; s.weather = 'rain';
  s.waterId = 'emberlake';
  s.unlockedWaters = WATERS.slice(0, 6).map((w) => w.id);
  s.rodId = 'rod-7'; s.reelId = 'reel-7'; s.lineId = 'line-3'; s.baitId = 'bait-spoon-3';
  for (const r of RODS.slice(0, 8)) s.owned.add(r.id);
  for (const r of REELS.slice(0, 8)) s.owned.add(r.id);
  for (const b of BAITS) if (b.price <= 480) s.owned.add(b.id);
  for (const l of LINES.slice(0, 4)) s.owned.add(l.id);
  s.upgrades = new Set(['boat-1', 'sonar-2', 'keepnet-1']);
  // 63 of 96 species logged, weighted toward the common end
  const order = SPECIES.slice().sort((a, b) => a.rarity - b.rarity || a.id.localeCompare(b.id));
  order.slice(0, 63).forEach((sp, i) => {
    s.collection[sp.id] = {
      count: 1 + ((i * 7) % 23), bestKg: sp.sizeKg[1] * (0.45 + ((i * 13) % 50) / 100),
      released: i % 4 === 0 ? 1 + (i % 5) : 0,
    };
  });
  s.legendsCaught = new Set(LEGENDS.slice(0, 5).map((l) => l.id));
  for (let i = 0; i < 41; i++) {
    const sp = order[(i * 3) % 63];
    s.ledger.push({
      tag: i + 1, speciesId: sp.id, stage: 1 + (i % 4),
      kg: sp.sizeKg[1] * 0.6, waterId: WATERS[i % 6].id, name: `${sp.name} §${i + 1}`,
    });
  }
  s.nextTag = 42;
  s.today = { caught: 17, kept: 9, released: 8, earned: 3840, bestKg: 21.4, bestName: 'Ember Sturgeon', legends: 1, species: new Set(order.slice(0, 11).map((x) => x.id)) };
  s.totals = { caught: 612, kept: 388, released: 224, earned: 98400, snapped: 19, legends: 5 };
  s.contracts.forEach((c, i) => { c.progress = Math.min(c.target, i + 1); });
}
function applyShot(shot) {
  seedRichState();
  if (shot === 'fight') {
    const legend = LEGENDS.find((l) => l.name === 'The Drowned Bell');
    const sp = speciesById(legend.speciesId);
    const fish = { species: sp, kg: 68.4, legend, growthStage: 3, markedTag: 17, trophy: true, price: 18450 };
    s.phase = 'fight';
    view.bobber = { x: 0.78, dip: 0, distM: 34, depthM: 12 };
    view.fight = newFight(s, fish, 34);
    view.frozen = true;
    Object.assign(view.fight, {
      distance: 27, tension: 82, behaviour: 'run', behaviourT: 9,
      stamina: view.fight.maxStamina * 0.46, strain: 0.38,
    });
    banner('★ THE DROWNED BELL', 'a marked legend returns — give line on the run!', 999);
  } else if (shot === 'log') {
    s.phase = 'panel'; s.panel = 'log';
    renderLog(s); document.getElementById('panel').classList.remove('hidden');
  } else if (shot === 'shop') {
    s.phase = 'panel'; s.panel = 'shop'; view.shopTab = 'baits';
    renderShop(s, 'baits'); document.getElementById('panel').classList.remove('hidden');
  } else if (shot === 'catch') {
    const sp = speciesById('sturgeon-5');
    const fish = { species: sp, kg: 21.4, legend: null, growthStage: 2, markedTag: 9, trophy: true, price: 6240 };
    recordCatch(s, fish);
    s.phase = 'catch'; view.fight = { fish };
    renderCatchCard(s, fish, false);
    // the catch card carries the headline; no banner behind it to clip
  } else {
    s.phase = 'idle';
  }
  refresh();
}

const shot = params.get('shot');
if (shot) applyShot(shot);
else { s.phase = 'title'; refresh(); }
requestAnimationFrame(frame);
