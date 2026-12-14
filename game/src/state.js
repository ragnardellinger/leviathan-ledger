// Game state: the angler, the Ledger of released fish, the collection,
// the day's earnings and everything the HUD counts.
import { SPECIES, LEGENDS } from './species.js';
import { WATERS, BAITS, RODS, REELS, LINES, WEATHERS, makeContracts } from './waters-gear.js';
import { clamp } from './rng.js';

export function newGame(rng) {
  return {
    coins: 240, day: 1, hour: 6.2, weather: 'clear',
    waterId: 'millpond', unlockedWaters: ['millpond'],
    rodId: 'rod-0', reelId: 'reel-0', lineId: 'line-0', baitId: 'bait-worm-0',
    owned: new Set(['rod-0', 'reel-0', 'line-0', 'bait-worm-0', 'bait-corn-0']),
    upgrades: new Set(),
    collection: {},        // speciesId -> {count, bestKg, released}
    ledger: [],            // marked fish: {tag, speciesId, stage, kg, waterId, name}
    nextTag: 1,
    legendsCaught: new Set(),
    contracts: makeContracts(rng, 1),
    today: freshDay(),
    totals: { caught: 0, kept: 0, released: 0, earned: 0, snapped: 0, legends: 0 },
    phase: 'title',        // title | idle | aim | cast | wait | bite | fight | catch | panel
    panel: null,           // log | shop | waters | summary | help
    message: '', messageT: 0,
  };
}
export function freshDay() {
  return { caught: 0, kept: 0, released: 0, earned: 0, bestKg: 0, bestName: '', legends: 0, species: new Set() };
}

export const rod = (s) => RODS.find((r) => r.id === s.rodId);
export const reel = (s) => REELS.find((r) => r.id === s.reelId);
export const line = (s) => LINES.find((l) => l.id === s.lineId);
export const bait = (s) => BAITS.find((b) => b.id === s.baitId);
export const water = (s) => WATERS.find((w) => w.id === s.waterId);
export const weatherOf = (s) => WEATHERS.find((w) => w.id === s.weather);

export function biteMultiplier(s) {
  let m = weatherOf(s).biteMul * bait(s).attraction;
  if (s.upgrades.has('boat-2')) m *= 1.6;
  else if (s.upgrades.has('boat-1')) m *= 1.3;
  return m;
}
export function sellMultiplier(s) {
  if (s.upgrades.has('keepnet-2')) return 1.35;
  if (s.upgrades.has('keepnet-1')) return 1.15;
  return 1;
}
export const collectionCount = (s) => Object.keys(s.collection).length;
export const ledgerBoost = (s, waterId) =>
  s.ledger.filter((f) => f.waterId === waterId).reduce((a, f) => a + f.stage, 0);

// Record a landed fish. Returns what the catch card needs to announce.
export function recordCatch(s, fish) {
  const sp = fish.species;
  const prev = s.collection[sp.id];
  const isNew = !prev;
  const entry = prev || { count: 0, bestKg: 0, released: 0 };
  entry.count++; entry.bestKg = Math.max(entry.bestKg, fish.kg);
  s.collection[sp.id] = entry;
  s.today.caught++; s.totals.caught++;
  s.today.species.add(sp.id);
  if (fish.kg > s.today.bestKg) { s.today.bestKg = fish.kg; s.today.bestName = sp.name; }
  if (fish.legend) { s.today.legends++; s.totals.legends++; s.legendsCaught.add(fish.legend.id); }
  for (const c of s.contracts) {
    if (c.done) continue;
    if (c.kind === 'rare' && sp.rarity >= 2) c.progress++;
    if (c.kind === 'big-fish' && fish.kg >= c.target) c.progress = c.target;
    if (c.kind === 'dawn' && s.hour < 9) c.progress++;
    if (c.kind === 'night' && s.hour >= 18) c.progress++;
  }
  return { isNew, entry };
}

export function keepFish(s, fish) {
  const value = Math.round(fish.price * sellMultiplier(s));
  s.coins += value; s.today.kept++; s.totals.kept++;
  s.today.earned += value; s.totals.earned += value;
  for (const c of s.contracts) {
    if (!c.done && c.kind === 'sell-family' && fish.species.familyName === c.fam) c.progress++;
  }
  return value;
}

// THE HOOK: releasing marks the fish in the Ledger. It swims back bigger,
// rarer-weighted and wearing a gold tag; release it again and it grows
// toward Leviathan. Keeping pays now; releasing pays later, larger.
export function releaseFish(s, fish) {
  s.today.released++; s.totals.released++;
  const entry = s.collection[fish.species.id];
  if (entry) entry.released++;
  for (const c of s.contracts) if (!c.done && c.kind === 'release') c.progress++;
  if (fish.markedTag) {
    const marked = s.ledger.find((f) => f.tag === fish.markedTag);
    if (marked) {
      marked.stage = Math.min(4, marked.stage + 1);
      marked.kg = fish.kg;
      return { marked, grew: true };
    }
  }
  const marked = {
    tag: s.nextTag++, speciesId: fish.species.id, stage: 1,
    kg: fish.kg, waterId: s.waterId,
    name: `${fish.species.name} §${s.nextTag - 1}`,
  };
  s.ledger.push(marked);
  return { marked, grew: false };
}

export function claimContracts(s) {
  const paid = [];
  for (const c of s.contracts) {
    if (!c.done && c.progress >= c.target) {
      c.done = true; s.coins += c.reward;
      s.today.earned += c.reward; s.totals.earned += c.reward;
      paid.push(c);
    }
  }
  return paid;
}

export function advanceTime(s, hours, rng) {
  s.hour += hours;
  if (rng.chance(0.16)) s.weather = rng.pick(WEATHERS).id;
  return s.hour >= 20.5;
}
export function endDay(s, rng) {
  const summary = { ...s.today, speciesCount: s.today.species.size, day: s.day };
  s.day++; s.hour = 6.2; s.today = freshDay();
  s.contracts = makeContracts(rng, s.day);
  s.weather = rng.pick(WEATHERS).id;
  return summary;
}
export const clockLabel = (hour) => {
  const h = Math.floor(hour), m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
export const dayPhase = (hour) =>
  hour < 7.5 ? 'Dawn' : hour < 11 ? 'Morning' : hour < 15 ? 'Midday' : hour < 18 ? 'Afternoon' : hour < 20 ? 'Dusk' : 'Night';
export { SPECIES, LEGENDS, clamp };
