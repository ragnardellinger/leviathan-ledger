// DOM interface: HUD counters, collection log (96), shop grids, waters,
// contracts, catch card and the day summary — "what the day was worth".
import { SPECIES, LEGENDS, RARITIES } from './species.js';
import { WATERS, BAITS, RODS, REELS, LINES, UPGRADES } from './waters-gear.js';
import { fishSvg } from './art.js';
import {
  collectionCount, clockLabel, dayPhase, water, weatherOf, rod, reel, bait,
} from './state.js';
import { fmt, fmtKg } from './rng.js';

const el = (id) => document.getElementById(id);

// 12 ledger honours, earned from the real state — never granted, only read.
export const HONOURS = [
  ['First Entry', (s) => s.totals.caught >= 1],
  ['Century Net', (s) => s.totals.caught >= 100],
  ['Five Hundred Fish', (s) => s.totals.caught >= 500],
  ['The Releaser', (s) => s.totals.released >= 50],
  ['Two Hundred Returned', (s) => s.totals.released >= 200],
  ['Half the Ledger', (s) => collectionCount(s) >= 48],
  ['Ninety-Six Complete', (s) => collectionCount(s) >= 96],
  ['Legend Touched', (s) => s.legendsCaught.size >= 1],
  ['Five Legends', (s) => s.legendsCaught.size >= 5],
  ['All Eighteen', (s) => s.legendsCaught.size >= 18],
  ['Rich Water', (s) => s.totals.earned >= 50000],
  ['Leviathan Keeper', (s) => s.ledger.some((f) => f.stage >= 4)],
];
export const honoursEarned = (s) => HONOURS.filter(([, test]) => test(s));

export function renderHud(s) {
  const w = water(s), wx = weatherOf(s);
  el('hud').innerHTML = `
    <div class="hud-brand">LEVIATHAN LEDGER<span>every fish you release grows the next one</span></div>
    <div class="hud-stats">
      <div class="stat gold"><b>◉ ${fmt(s.coins)}</b><i>coins</i></div>
      <div class="stat"><b>Day ${s.day} · ${clockLabel(s.hour)}</b><i>${dayPhase(s.hour)} · ${wx.icon} ${wx.label}</i></div>
      <div class="stat"><b>${w.name}</b><i>${w.structure}</i></div>
      <div class="stat"><b>🎣 ${s.today.caught} caught</b><i>today · earned ◉${fmt(s.today.earned)}</i></div>
      <div class="stat"><b>📖 ${collectionCount(s)}/96</b><i>species logged</i></div>
      <div class="stat"><b>§ ${s.ledger.length} marked</b><i>${s.totals.released} released · growing</i></div>
      <div class="stat"><b>★ ${s.legendsCaught.size}/18</b><i>legends landed</i></div>
    </div>`;
  el('gearline').innerHTML =
    `Rod <b>${rod(s).name}</b> · Reel <b>${reel(s).name}</b> · Bait <b>${bait(s).name}</b>` +
    ` <span class="keys">[1] Jig [2] Twitch [3] Retrieve · Hold SPACE / mouse: cast &amp; reel · L log · B shop · M waters</span>`;
}

export function renderLog(s) {
  const caught = collectionCount(s);
  const cells = SPECIES.map((sp) => {
    const e = s.collection[sp.id];
    return `<div class="log-cell ${e ? 'got' : 'miss'}" style="--rc:${sp.rarityColor}" title="${sp.name} — ${sp.note}">
      ${fishSvg(sp, { caught: !!e, tag: !!(e && e.released) })}
      <b>${e ? sp.name : '??? ' + sp.familyName}</b>
      <i>${e ? `×${e.count} · ${fmtKg(e.bestKg)}${e.released ? ` · §${e.released}` : ''}` : sp.rarityLabel}</i>
    </div>`;
  }).join('');
  const legends = LEGENDS.map((l) => {
    const got = s.legendsCaught.has(l.id);
    return `<div class="legend-row ${got ? 'got' : ''}" title="${l.condition}"><b>${got ? '★' : '☆'} ${l.name}</b><span>${l.condition}</span></div>`;
  }).join('');
  const contracts = s.contracts.map((c) => `
    <div class="contract ${c.done ? 'done' : ''}"><b>${c.title}</b><span>${c.text}</span>
    <i>${c.done ? 'PAID' : `${Math.min(c.progress, c.target)}/${c.target}`} · ◉${fmt(c.reward)}</i></div>`).join('');
  const honours = honoursEarned(s);
  el('panel').innerHTML = `
    <div class="panel-head"><h2>📖 The Ledger — ${caught}/96 species · § ${s.ledger.length} marked &amp; growing · ★ ${s.legendsCaught.size}/18 legends</h2>
    <button data-act="close">✕ Close [Esc]</button></div>
    <div class="records">
      <span><b>${fmt(s.totals.caught)}</b> fish caught</span>
      <span><b>${fmt(s.totals.released)}</b> released to grow</span>
      <span><b>◉ ${fmt(s.totals.earned)}</b> lifetime earnings</span>
      <span><b>${s.today.caught} today</b> · ◉ ${fmt(s.today.earned)} earned</span>
      <span><b>${s.today.bestName || '—'} ${s.today.bestKg ? fmtKg(s.today.bestKg) : ''}</b> best today</span>
      <span><b>🏆 ${honours.length}/12</b> ledger honours</span>
    </div>
    <div class="log-layout">
      <div class="log-grid">${cells}</div>
      <aside class="log-side">
        <h3>★ 18 Legends — hover for the condition</h3><div class="legend-list">${legends}</div>
        <h3>Contracts today</h3>${contracts}
        <h3>🏆 Honours ${honours.length}/12</h3>
        <div class="honours">${HONOURS.map(([name, test]) =>
          `<span class="${test(s) ? 'got' : ''}">${test(s) ? '✦' : '·'} ${name}</span>`).join('')}</div>
      </aside>
    </div>`;
}

function shopCard(s, item, kind, stats) {
  const owned = s.owned.has(item.id) || s.upgrades.has(item.id);
  const equipped = s.rodId === item.id || s.reelId === item.id || s.lineId === item.id || s.baitId === item.id;
  const afford = s.coins >= item.price;
  const power = item.attraction ? item.attraction / 1.9
    : item.power ? item.power / 2.5 : item.drag ? item.drag / 121
    : item.strength ? item.strength / 40 : 0.72;
  const grade = item.price >= 1400 ? '◆◆◆◆◆' : item.price >= 480 ? '◆◆◆◆◇'
    : item.price >= 180 ? '◆◆◆◇◇' : item.price > 0 ? '◆◆◇◇◇' : '◆◇◇◇◇';
  return `<button class="shop-card ${equipped ? 'equipped' : ''} ${!owned && !afford ? 'cant' : ''}"
    data-act="buy" data-kind="${kind}" data-id="${item.id}">
    <b>${item.name}</b><span>${stats}</span>
    <span class="powerbar"><span style="width:${Math.round(Math.min(1, power) * 100)}%"></span></span>
    <i>${grade} · ${equipped ? 'EQUIPPED' : owned ? 'OWNED — equip' : `◉ ${fmt(item.price)}`}</i></button>`;
}

export function renderShop(s, tab = 'rods') {
  const tabs = [['rods', `🎣 Rods (${RODS.length})`], ['reels', `🧵 Reels (${REELS.length})`],
    ['baits', `🪱 Baits (${BAITS.length})`], ['more', '⛵ Boat · Sonar · Lines']];
  let grid = '';
  if (tab === 'rods') grid = RODS.map((r) => shopCard(s, r, 'rod',
    `power ${r.power.toFixed(2)} · finesse ${r.finesse.toFixed(2)} · cast ${r.cast}m`)).join('');
  else if (tab === 'reels') grid = REELS.map((r) => shopCard(s, r, 'reel',
    `drag ceiling ${r.drag} · retrieve ${r.retrieve.toFixed(1)} m/s`)).join('');
  else if (tab === 'baits') grid = BAITS.map((b) => shopCard(s, b, 'bait',
    `for ${b.target} · attraction ×${b.attraction.toFixed(2)}`)).join('');
  else grid = [...LINES.map((l) => shopCard(s, l, 'line', `holds ${l.strength} kg before it parts`)),
    ...UPGRADES.map((u) => shopCard(s, u, 'upgrade', u.note))].join('');
  el('panel').innerHTML = `
    <div class="panel-head"><h2>🛒 Tackle Shop — 24 rods &amp; reels · 40 baits · ◉ ${fmt(s.coins)} coins</h2>
    <button data-act="close">✕ Close [Esc]</button></div>
    <div class="shop-tabs">${tabs.map(([id, label]) =>
      `<button data-act="tab" data-tab="${id}" class="${tab === id ? 'on' : ''}">${label}</button>`).join('')}</div>
    <div class="shop-grid">${grid}</div>
    <p class="dim">Gear is real: rod power loads the line safely, reel drag sets the tension ceiling,
    line strength decides when it parts, bait kind decides who bites.</p>`;
}

export function renderWaters(s) {
  el('panel').innerHTML = `
    <div class="panel-head"><h2>🗺 8 Waters — spots and times matter</h2>
    <button data-act="close">✕ Close [Esc]</button></div>
    <div class="water-grid">${WATERS.map((w) => {
      const unlocked = s.unlockedWaters.includes(w.id);
      const marked = s.ledger.filter((f) => f.waterId === w.id).length;
      const legendsHere = LEGENDS.filter((l) => l.water === w.id).length;
      return `<button class="water-card ${s.waterId === w.id ? 'equipped' : ''} ${!unlocked && s.coins < w.unlock ? 'cant' : ''}"
        data-act="water" data-id="${w.id}" style="--w1:${w.water[0]};--w2:${w.water[1]}">
        <b>${w.name}</b><span>${w.structure} · ${w.depth[0]}–${w.depth[1]} m</span>
        <span>${w.note}</span>
        <i>${s.waterId === w.id ? 'FISHING HERE' : unlocked ? 'Travel' : `Unlock ◉ ${fmt(w.unlock)}`}
        · § ${marked} marked · ★ ${legendsHere} legends</i></button>`;
    }).join('')}</div>`;
}

export function renderCatchCard(s, fish, isNew) {
  const sp = fish.species;
  const title = fish.legend ? `★ LEGEND — ${fish.legend.name}`
    : fish.markedTag ? `§ MARKED FISH RETURNS — stage ${fish.growthStage}`
    : isNew ? '✦ NEW SPECIES LOGGED' : fish.trophy ? '🏆 TROPHY' : 'CAUGHT';
  el('catchcard').innerHTML = `
    <div class="catch-inner" style="--rc:${sp.rarityColor}">
      <div class="catch-title">${title}</div>
      ${fishSvg(sp, { tag: !!fish.markedTag })}
      <h2>${sp.name}</h2>
      <div class="catch-stats">
        <span style="color:${sp.rarityColor}"><b>${sp.rarityLabel}</b></span>
        <span><b>${fmtKg(fish.kg)}</b></span>
        <span>worth <b>◉ ${fmt(fish.price)}</b></span>
        <span>collection <b>${collectionCount(s)}/96</b></span>
      </div>
      <p>${sp.note}. ${fish.markedTag
        ? 'Your gold tag, your scar — it grew exactly as the Ledger promised.'
        : 'Release it and the Ledger marks it: it returns bigger, rarer, gold-tagged.'}</p>
      <div class="growth">
        ${[0, 1, 2, 3, 4].map((stage) => `<span class="${stage <= fish.growthStage ? 'on' : ''}">
          <b>§${stage}</b><i>${stage === 0 ? 'wild' : stage === 4 ? 'LEVIATHAN' : 'growing'}</i></span>`).join('<em>→</em>')}
      </div>
      <div class="dayworth">
        <span><b>${s.today.caught}</b> caught today</span>
        <span><b>◉ ${fmt(s.today.earned)}</b> day so far</span>
        <span><b>${s.today.kept} kept · ${s.today.released} released</b></span>
        <span><b>§ ${s.ledger.length}</b> marked &amp; growing</span>
        <span><b>★ ${s.legendsCaught.size}/18</b> legends</span>
      </div>
      <div class="catch-actions">
        <button data-act="keep" class="keep">💰 KEEP — sell ◉${fmt(fish.price)} [K]</button>
        <button data-act="release" class="release">§ RELEASE — grows ~${(1.35 + (fish.growthStage + 1) * 0.3).toFixed(1)}× [R]</button>
      </div>
    </div>`;
  el('catchcard').classList.add('show');
}
export const hideCatchCard = () => el('catchcard').classList.remove('show');

export function renderSummary(s, sum) {
  el('panel').innerHTML = `
    <div class="panel-head"><h2>🌅 Day ${sum.day} — what the day was worth</h2>
    <button data-act="close">Start Day ${s.day} →</button></div>
    <div class="summary-grid">
      <div class="sum-stat"><b>◉ ${fmt(sum.earned)}</b><i>earned today</i></div>
      <div class="sum-stat"><b>${sum.caught}</b><i>fish caught · ${sum.speciesCount} species</i></div>
      <div class="sum-stat"><b>${sum.kept} kept · ${sum.released} released</b><i>§ ${s.ledger.length} marked &amp; growing</i></div>
      <div class="sum-stat"><b>${sum.bestName || '—'} ${sum.bestKg ? fmtKg(sum.bestKg) : ''}</b><i>best fish of the day</i></div>
      <div class="sum-stat"><b>${collectionCount(s)}/96</b><i>species in the Ledger</i></div>
      <div class="sum-stat"><b>★ ${s.legendsCaught.size}/18</b><i>legends landed</i></div>
    </div>
    <p class="dim">Overnight, every marked fish grows. Tomorrow's water is richer than today's —
    that is the whole business model of the Leviathan Ledger.</p>`;
}

export function renderHelp() {
  el('panel').innerHTML = `
    <div class="panel-head"><h2>How to fish the Ledger</h2><button data-act="close">✕ Close [Esc]</button></div>
    <div class="help-cols">
      <p><b>1 · Cast.</b> Move the mouse to aim, hold SPACE / mouse to charge, release to cast.
      Farther casts reach deeper structure; the depth readout tells you who lives there.</p>
      <p><b>2 · Work the lure.</b> [1] Jig, [2] Twitch, [3] Retrieve. Watch the bobber:
      small dips are nibbles — striking then spooks the fish. A hard plunge is the bite: strike!</p>
      <p><b>3 · Read the fight.</b> RUN = give line. JUMP = hold tension in the gold zone.
      DIVE = steady pressure. HEAD-SHAKE = short pumps. TIRED = reel hard.
      Tension past the drag ceiling strains the line until it parts; slack throws the hook.</p>
      <p><b>4 · Keep or release?</b> Keeping sells now. Releasing enters the fish in the Ledger:
      it returns bigger and gold-tagged, and its water grows rarer fish. Release a fish
      three times and you are growing a Leviathan — and one legend is exactly that.</p>
      <p><b>5 · Spend the day.</b> 96 species, 8 waters, 40 baits, 24 rods &amp; reels, 18 legends,
      daily contracts. Dawn, dusk, rain and storms change who bites. Day ends at 20:30.</p>
    </div>`;
}
export { RARITIES };
