// 8 waters, 40 baits, 12 rods + 12 reels, lines, boat, sonar, contracts.
// Every number on the shop screen is one of these rows, with real effects.
export const WATERS = [
  { id: 'millpond', name: 'Millpond', unlock: 0, depth: [0.5, 5], structure: 'lily pads & the old wheel',
    sky: ['#8fd0e8', '#e8f4e0'], water: ['#3d8a8a', '#1d4a52'], hills: '#5a8a6a', note: 'Gentle water. Carp, koi and perch forgive beginners.' },
  { id: 'reedmere', name: 'Reedmere', unlock: 400, depth: [0.5, 7], structure: 'reed walls & weed edges',
    sky: ['#a8d8c8', '#f0f0d0'], water: ['#4a9a7a', '#20503e'], hills: '#4a7a58', note: 'Pike wait in the reeds. Bass patrol the edges.' },
  { id: 'stonefall', name: 'Stonefall River', unlock: 900, depth: [0.5, 6], structure: 'rapids, pools & boulders',
    sky: ['#90c0e8', '#e0ecf8'], water: ['#4a8ab8', '#24486a'], hills: '#5a6a7a', note: 'Fast, cold, honest. Trout and salmon run here.' },
  { id: 'emberlake', name: 'Ember Lake', unlock: 1800, depth: [2, 16], structure: 'drowned pines & warm springs',
    sky: ['#f0b070', '#f8e0b8'], water: ['#7a6a8a', '#38284a'], hills: '#6a4a4a', note: 'Volcanic and strange. The Ember Saint rises at sunset.' },
  { id: 'quarry', name: 'Sunken Quarry', unlock: 3200, depth: [3, 22], structure: 'sheer rock shelves',
    sky: ['#a8b8c8', '#e8ecef'], water: ['#3a6a8a', '#18384a'], hills: '#6a7078', note: 'Deep blue cuts. Catfish own the bottom shelf.' },
  { id: 'glacier', name: 'Glacier Run', unlock: 5500, depth: [1, 10], structure: 'ice shelves & meltwater seams',
    sky: ['#c8e4f4', '#ffffff'], water: ['#6ab8d8', '#2a6a8a'], hills: '#d8e8f0', note: 'Water so clear the fish see you first. Fish dawn.' },
  { id: 'mistral', name: 'Mistral Coast', unlock: 9000, depth: [3, 28], structure: 'kelp forest & surf gutters',
    sky: ['#88b8d8', '#f0e8d8'], water: ['#2a7a9a', '#123c52'], hills: '#7a8a72', note: 'Salt wind, big shadows. Sharks cruise the gutter.' },
  { id: 'abyss', name: 'Abyssal Trench', unlock: 16000, depth: [10, 60], structure: 'the drop-off into black water',
    sky: ['#3a4a7a', '#8a7aa8'], water: ['#1d3a5f', '#060d1f'], hills: '#2a3049', note: 'Where released giants go to become legends.' },
];
export const waterById = (id) => WATERS.find((w) => w.id === id);

export const WEATHERS = [
  { id: 'clear', label: 'Clear', icon: '☀', biteMul: 1.0 },
  { id: 'overcast', label: 'Overcast', icon: '☁', biteMul: 1.15 },
  { id: 'rain', label: 'Rain', icon: '🌧', biteMul: 1.3 },
  { id: 'fog', label: 'Fog', icon: '🌫', biteMul: 1.2 },
  { id: 'storm', label: 'Storm', icon: '⛈', biteMul: 1.45 },
];

// 40 baits: 8 kinds x 5 grades. kind matches species bait preference.
const BAIT_KINDS = [
  ['worm', 'Worm', 'perch & eel'], ['corn', 'Corn', 'carp & koi'],
  ['fly', 'Dry Fly', 'trout'], ['spinner', 'Spinner', 'bass'],
  ['spoon', 'Spoon', 'pike & salmon'], ['jig', 'Jig', 'rays & deep fish'],
  ['crankbait', 'Crankbait', 'sharks'], ['livebait', 'Livebait', 'catfish & sturgeon'],
];
const BAIT_GRADES = [
  ['Garden', 0, 1.0], ['Bright', 60, 1.15], ['Scented', 180, 1.32],
  ['Gilded', 480, 1.55], ['Legendary', 1400, 1.9],
];
export const BAITS = [];
for (const [kind, kindName, target] of BAIT_KINDS) {
  BAIT_GRADES.forEach(([grade, price, attraction], gi) => {
    BAITS.push({
      id: `bait-${kind}-${gi}`, kind, name: `${grade} ${kindName}`, target,
      price, attraction, depthBias: kind === 'jig' || kind === 'livebait' ? 6 : kind === 'fly' ? -2 : 0,
    });
  });
}

// 12 rods (power = tension control, finesse = bite window) and 12 reels
// (drag = safe tension ceiling, retrieve = line gained per second).
const ROD_NAMES = ['Willow Switch', 'Hazel Wand', 'Reedmere Cane', 'Stonefall Graphite', 'Ember Composite',
  'Quarry Deepcaster', 'Glacier Glass', 'Mistral Surf Rod', 'Trench Winch Rod', 'Ledgerkeeper\'s Rod',
  'Leviathan Spine', 'The Ninth Rod'];
export const RODS = ROD_NAMES.map((name, i) => ({
  id: `rod-${i}`, name, price: i === 0 ? 0 : Math.round(150 * Math.pow(1.85, i)),
  power: 0.7 + i * 0.16, finesse: 0.8 + i * 0.09, cast: 18 + i * 4,
}));
const REEL_NAMES = ['Tin Spool', 'Brass Clicker', 'Reed Runner', 'River Drum', 'Ember Drag',
  'Quarry Winch', 'Glacier Bearing', 'Mistral Salt Reel', 'Trench Capstan', 'Auditor\'s Reel',
  'Leviathan Drag', 'The Final Ledger'];
export const REELS = REEL_NAMES.map((name, i) => ({
  id: `reel-${i}`, name, price: i === 0 ? 0 : Math.round(140 * Math.pow(1.85, i)),
  drag: 55 + i * 6, retrieve: 2.2 + i * 0.45,
}));
export const LINES = [
  { id: 'line-0', name: 'Hemp Line 6kg', price: 0, strength: 6 },
  { id: 'line-1', name: 'Braided Line 12kg', price: 220, strength: 12 },
  { id: 'line-2', name: 'Fluorocarbon 25kg', price: 700, strength: 25 },
  { id: 'line-3', name: 'Trench Cable 60kg', price: 2200, strength: 60 },
  { id: 'line-4', name: 'Ledgerwire 150kg', price: 6500, strength: 150 },
];
export const UPGRADES = [
  { id: 'boat-1', name: 'Rowboat', price: 1200, note: '+30% bite rate, reach deep structure', biteMul: 1.3 },
  { id: 'boat-2', name: 'Ledger Skiff', price: 5200, note: '+60% bite rate, all waters feel close', biteMul: 1.6 },
  { id: 'sonar-1', name: 'Pocket Sonar', price: 900, note: 'Shows fish shadows & depth under the boat', sonar: 1 },
  { id: 'sonar-2', name: 'Ledger Sonar', price: 3800, note: 'Marks rarity of shadows; legends glow gold', sonar: 2 },
  { id: 'keepnet-1', name: 'Woven Keepnet', price: 500, note: 'Kept fish sell +15%', sellMul: 1.15 },
  { id: 'keepnet-2', name: 'Gilded Keepnet', price: 2400, note: 'Kept fish sell +35%', sellMul: 1.35 },
];

// 24 contracts: standing orders from the village, the inn and the Ledger.
const CONTRACT_TEMPLATES = [
  ['The Inn Supper', 'Sell {n} {fam} today', 'sell-family'],
  ['Trophy Wall', 'Land a fish over {n} kg', 'big-fish'],
  ['Ledger Work', 'Release {n} fish (they return bigger)', 'release'],
  ['Rarity Clause', 'Catch {n} Rare-or-better fish', 'rare'],
  ['Dawn Patrol', 'Catch {n} fish before 09:00', 'dawn'],
  ['The Night Audit', 'Catch {n} fish after 18:00', 'night'],
];
export function makeContracts(rng, day) {
  const fams = ['Carp', 'Trout', 'Bass', 'Pike', 'Perch', 'Salmon', 'Catfish', 'Koi'];
  return CONTRACT_TEMPLATES.map(([title, text, kind], i) => {
    const n = kind === 'big-fish' ? rng.int(4, 18) : rng.int(2, 5);
    const fam = rng.pick(fams);
    return {
      id: `contract-${day}-${i}`, title, kind, target: n, progress: 0,
      text: text.replace('{n}', n).replace('{fam}', fam), fam,
      reward: 120 + n * 90 + day * 15, done: false,
    };
  });
}
