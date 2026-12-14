// The Ledger's bestiary: 12 families x 8 named variants = 96 species,
// plus 18 legendary individuals. Every species is real data the game
// rolls, prices, draws and logs — the counters on screen count these.
import { clamp } from './rng.js';

export const RARITIES = [
  { id: 'common', label: 'Common', color: '#b8c7c9', priceMul: 1, weight: 100 },
  { id: 'uncommon', label: 'Uncommon', color: '#7fd08a', priceMul: 2.2, weight: 46 },
  { id: 'rare', label: 'Rare', color: '#5fb6e8', priceMul: 5, weight: 20 },
  { id: 'epic', label: 'Epic', color: '#c792ea', priceMul: 8, weight: 7.5 },
  { id: 'mythic', label: 'Mythic', color: '#ffb02e', priceMul: 16, weight: 2.2 },
];

// body: silhouette parameters the artist draws from (length, depth, tail, fin, snout)
// fight: how the family behaves on the line; depth: metres it prefers.
export const FAMILIES = [
  { id: 'carp', noun: 'Carp', body: { len: 1.0, depth: 0.42, tail: 0.5, fin: 0.5, snout: 0.3, whisker: 0.4 },
    colors: ['#c9a24b', '#8a6d2f', '#e8d28a'], pattern: 'scales', sizeKg: [0.4, 14], priceKg: 9,
    depth: [1, 6], fight: { power: 0.55, stamina: 0.8, jump: 0.05, dive: 0.5, run: 0.4, shake: 0.3 },
    waters: ['millpond', 'reedmere', 'emberlake', 'quarry'], bait: 'corn', hours: [5, 21] },
  { id: 'trout', noun: 'Trout', body: { len: 1.05, depth: 0.3, tail: 0.55, fin: 0.45, snout: 0.45, whisker: 0 },
    colors: ['#7fa8a0', '#4a6b66', '#e8b4a0'], pattern: 'spots', sizeKg: [0.2, 6], priceKg: 22,
    depth: [0.5, 4], fight: { power: 0.6, stamina: 0.55, jump: 0.55, dive: 0.2, run: 0.6, shake: 0.5 },
    waters: ['stonefall', 'glacier', 'reedmere'], bait: 'fly', hours: [5, 11] },
  { id: 'bass', noun: 'Bass', body: { len: 0.95, depth: 0.44, tail: 0.5, fin: 0.7, snout: 0.55, whisker: 0 },
    colors: ['#6f9e57', '#3f612e', '#d8e6b0'], pattern: 'stripe', sizeKg: [0.3, 7], priceKg: 18,
    depth: [0.5, 5], fight: { power: 0.7, stamina: 0.6, jump: 0.7, dive: 0.25, run: 0.5, shake: 0.75 },
    waters: ['millpond', 'reedmere', 'emberlake', 'quarry'], bait: 'spinner', hours: [6, 20] },
  { id: 'pike', noun: 'Pike', body: { len: 1.45, depth: 0.24, tail: 0.45, fin: 0.35, snout: 0.95, whisker: 0 },
    colors: ['#5d7a4a', '#33482a', '#cfe0a8'], pattern: 'bars', sizeKg: [0.8, 16], priceKg: 16,
    depth: [1, 7], fight: { power: 0.85, stamina: 0.6, jump: 0.35, dive: 0.4, run: 0.85, shake: 0.6 },
    waters: ['reedmere', 'stonefall', 'emberlake', 'glacier'], bait: 'spoon', hours: [6, 19] },
  { id: 'catfish', noun: 'Catfish', body: { len: 1.25, depth: 0.36, tail: 0.55, fin: 0.4, snout: 0.6, whisker: 1 },
    colors: ['#5a5f7a', '#33364a', '#aab0c8'], pattern: 'plain', sizeKg: [1, 42], priceKg: 12,
    depth: [3, 14], fight: { power: 0.95, stamina: 1.0, jump: 0.02, dive: 0.9, run: 0.55, shake: 0.35 },
    waters: ['millpond', 'emberlake', 'quarry', 'abyss'], bait: 'livebait', hours: [17, 24] },
  { id: 'perch', noun: 'Perch', body: { len: 0.8, depth: 0.46, tail: 0.45, fin: 0.85, snout: 0.35, whisker: 0 },
    colors: ['#d08a3e', '#8a5420', '#f2d8a0'], pattern: 'bars', sizeKg: [0.1, 2.4], priceKg: 14,
    depth: [0.5, 6], fight: { power: 0.4, stamina: 0.4, jump: 0.25, dive: 0.3, run: 0.35, shake: 0.8 },
    waters: ['millpond', 'reedmere', 'stonefall', 'quarry'], bait: 'worm', hours: [6, 18] },
  { id: 'salmon', noun: 'Salmon', body: { len: 1.2, depth: 0.32, tail: 0.6, fin: 0.4, snout: 0.6, whisker: 0 },
    colors: ['#c96a5a', '#7a3a34', '#f0c8b8'], pattern: 'spots', sizeKg: [1, 18], priceKg: 34,
    depth: [1, 8], fight: { power: 0.9, stamina: 0.85, jump: 0.65, dive: 0.3, run: 0.95, shake: 0.45 },
    waters: ['stonefall', 'glacier', 'mistral'], bait: 'spoon', hours: [5, 12] },
  { id: 'eel', noun: 'Eel', body: { len: 1.8, depth: 0.16, tail: 0.3, fin: 0.2, snout: 0.5, whisker: 0.2 },
    colors: ['#4a6b5a', '#27382e', '#9fc8ae'], pattern: 'plain', sizeKg: [0.3, 9], priceKg: 26,
    depth: [2, 18], fight: { power: 0.65, stamina: 0.9, jump: 0.1, dive: 0.85, run: 0.45, shake: 1.0 },
    waters: ['reedmere', 'mistral', 'quarry', 'abyss'], bait: 'worm', hours: [18, 24] },
  { id: 'sturgeon', noun: 'Sturgeon', body: { len: 1.5, depth: 0.3, tail: 0.7, fin: 0.3, snout: 0.8, whisker: 0.5 },
    colors: ['#8a8f96', '#565b61', '#d8dce0'], pattern: 'plates', sizeKg: [4, 90], priceKg: 48,
    depth: [6, 30], fight: { power: 1.15, stamina: 1.2, jump: 0.3, dive: 0.95, run: 0.8, shake: 0.3 },
    waters: ['emberlake', 'mistral', 'abyss'], bait: 'livebait', hours: [4, 22] },
  { id: 'koi', noun: 'Koi', body: { len: 0.95, depth: 0.44, tail: 0.85, fin: 0.8, snout: 0.3, whisker: 0.6 },
    colors: ['#e8e2d4', '#c94f3d', '#f2b04a'], pattern: 'patches', sizeKg: [0.4, 12], priceKg: 55,
    depth: [0.5, 4], fight: { power: 0.5, stamina: 0.7, jump: 0.4, dive: 0.35, run: 0.4, shake: 0.4 },
    waters: ['millpond', 'reedmere', 'emberlake'], bait: 'corn', hours: [7, 19] },
  { id: 'ray', noun: 'Ray', body: { len: 1.1, depth: 0.14, tail: 1.1, fin: 1.0, snout: 0.4, whisker: 0 },
    colors: ['#7a6a8a', '#4a3f57', '#c8b8d8'], pattern: 'spots', sizeKg: [2, 65], priceKg: 30,
    depth: [4, 26], fight: { power: 1.05, stamina: 1.1, jump: 0.15, dive: 1.0, run: 0.6, shake: 0.25 },
    waters: ['mistral', 'abyss'], bait: 'jig', hours: [6, 22] },
  { id: 'shark', noun: 'Shark', body: { len: 1.55, depth: 0.34, tail: 0.85, fin: 0.9, snout: 0.7, whisker: 0 },
    colors: ['#6a7f8f', '#3d4c59', '#e8eef2'], pattern: 'plain', sizeKg: [5, 220], priceKg: 42,
    depth: [5, 40], fight: { power: 1.35, stamina: 1.15, jump: 0.5, dive: 0.8, run: 1.0, shake: 0.7 },
    waters: ['mistral', 'abyss'], bait: 'crankbait', hours: [5, 23] },
];

// 8 variants per family: name, rarity tier, colour shift, size/price twist.
const VARIANTS = [
  { adj: 'Common', rarity: 0, hue: 0, size: 0.8, note: 'the everyday fish of its water' },
  { adj: 'Speckled', rarity: 0, hue: 18, size: 0.95, note: 'freckled along the flank' },
  { adj: 'Mossback', rarity: 1, hue: -24, size: 1.1, note: 'wears the weedbed like a coat' },
  { adj: 'Amber', rarity: 1, hue: 32, size: 1.05, note: 'glows honey-gold at dusk' },
  { adj: 'Glass', rarity: 2, hue: 140, size: 0.9, note: 'nearly transparent in clear water' },
  { adj: 'Ember', rarity: 2, hue: -38, size: 1.2, note: 'fins edged like banked coals' },
  { adj: 'Moonlit', rarity: 3, hue: 210, size: 1.3, note: 'only feeds under a bright sky' },
  { adj: 'Leviathan', rarity: 4, hue: 48, size: 1.9, note: 'the giant the Ledger was written for' },
];

function shiftHue(hex, deg) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; const l = (mx + mn) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  h = (h + deg + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x]
    : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + rgb.map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}

export const SPECIES = [];
for (const fam of FAMILIES) {
  VARIANTS.forEach((v, vi) => {
    const rarity = RARITIES[v.rarity];
    SPECIES.push({
      id: `${fam.id}-${vi}`,
      name: `${v.adj} ${fam.noun}`,
      family: fam.id, familyName: fam.noun, variant: v.adj,
      rarity: v.rarity, rarityLabel: rarity.label, rarityColor: rarity.color,
      body: fam.body, pattern: fam.pattern,
      colors: fam.colors.map((c) => shiftHue(c, v.hue)),
      sizeKg: [fam.sizeKg[0] * v.size, fam.sizeKg[1] * v.size],
      priceKg: fam.priceKg * rarity.priceMul,
      depth: fam.depth, fight: fam.fight, waters: fam.waters,
      bait: fam.bait, hours: fam.hours, note: v.note,
    });
  });
}
export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// 18 legendary individuals. Each is a named fish with a condition; meeting
// it puts it on the line instead of an ordinary member of its species.
export const LEGENDS = [
  ['Old Mother Brine', 'sturgeon-7', 'abyss', 'Release 5 sturgeon, then fish the Abyssal Trench at dawn', 5, 8],
  ['The Gilded Toll', 'koi-7', 'millpond', 'Release 3 koi in the Millpond; she collects the debt', 3, 6],
  ['Widowmaker', 'shark-7', 'mistral', 'Storm weather on the Mistral Coast, crankbait only', 0, 10],
  ['Father of Eels', 'eel-7', 'abyss', 'Night, deep jig, a ledger of 10 releases', 10, 7],
  ['The Ember Saint', 'carp-5', 'emberlake', 'Sunset on Ember Lake with corn on the hook', 0, 5],
  ['Glass Cathedral', 'ray-4', 'mistral', 'Clear morning, jig worked slow over sand', 0, 6],
  ['King Under Stone', 'catfish-7', 'quarry', 'Release 4 catfish in the Sunken Quarry', 4, 8],
  ['The Ninth Salmon', 'salmon-6', 'glacier', 'First light on Glacier Run, spoon flashing', 0, 6],
  ['Mossback Matriarch', 'pike-2', 'reedmere', 'Weed edge at noon; she has taken 40 lures', 0, 4],
  ['The Pale Accountant', 'bass-6', 'quarry', 'Moonlit hours; every release is entered twice', 2, 5],
  ['Grandmother Perch', 'perch-7', 'millpond', 'A worm, patience, and 15 fish in the Ledger', 15, 4],
  ['The Drowned Bell', 'sturgeon-6', 'emberlake', 'Fog on Ember Lake; listen for the bell', 0, 7],
  ['Sister Tempest', 'shark-6', 'abyss', 'Rain over the Trench, livebait deep', 0, 9],
  ['The Velvet Ray', 'ray-7', 'abyss', 'Release 3 rays; she returns wearing gold', 3, 9],
  ['Ironjaw', 'pike-7', 'glacier', 'Cold water, big spoon, stronger line', 0, 7],
  ['The Candlefish', 'trout-5', 'stonefall', 'Dusk rise on Stonefall River, dry fly', 0, 5],
  ['Ledgerkeeper', 'koi-6', 'reedmere', '20 releases recorded; the keeper audits you', 20, 8],
  ['The Last Leviathan', 'shark-7', 'abyss', 'A marked fish released 3 times grows into it', 3, 14],
].map(([name, speciesId, water, condition, releasesNeeded, priceMul], i) => ({
  id: `legend-${i}`, name, speciesId, water, condition, releasesNeeded, priceMul,
}));

// Which species can bite here, now, on this bait? Returns weighted rows.
export function biteTable({ waterId, hour, weather, baitType, depthM, ledgerBoost = 0 }) {
  const rows = [];
  for (const sp of SPECIES) {
    if (!sp.waters.includes(waterId)) continue;
    const [h0, h1] = sp.hours;
    const inHours = hour >= h0 && hour <= h1;
    let w = RARITIES[sp.rarity].weight;
    if (!inHours) w *= 0.12;
    if (sp.bait === baitType) w *= 2.6;
    const midDepth = (sp.depth[0] + sp.depth[1]) / 2;
    w *= clamp(1.25 - Math.abs(depthM - midDepth) / 14, 0.25, 1.25);
    if (weather === 'rain' && (sp.family === 'catfish' || sp.family === 'eel')) w *= 1.9;
    if (weather === 'storm' && sp.rarity >= 3) w *= 2.4;
    if (weather === 'fog' && sp.rarity >= 2) w *= 1.6;
    if (weather === 'clear' && sp.variant === 'Moonlit') w *= 1.8;
    // The Ledger at work: waters where you release fish grow rarer fish.
    if (sp.rarity >= 2) w *= 1 + ledgerBoost * 0.06;
    rows.push({ sp, w });
  }
  return rows;
}

// Roll one fish: species, weight, price. growthStage is the release chain.
export function rollFish(rng, table, growthStage = 0) {
  const { sp } = rng.weighted(table);
  const t = Math.pow(rng.next(), 1.6); // most fish modest, few huge
  const growthMul = 1 + growthStage * 0.55;
  const kg = (sp.sizeKg[0] + (sp.sizeKg[1] - sp.sizeKg[0]) * t) * growthMul;
  const trophy = t > 0.92;
  const raw = kg * sp.priceKg * (trophy ? 1.8 : 1) * (1 + growthStage * 0.4);
  const price = Math.round(raw > 6000 ? 6000 + Math.sqrt(raw - 6000) * 55 : raw);
  return { species: sp, kg, price, trophy, growthStage };
}
