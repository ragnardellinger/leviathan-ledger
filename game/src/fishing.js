// The fishing itself: cast, lure action, bobber tells, hook timing and
// the reel fight. Pure logic over plain objects so it can be simulated
// headlessly; main.js renders it and feeds it input.
import { biteTable, rollFish, speciesById, LEGENDS } from './species.js';
import { rod, reel, line, bait, biteMultiplier, ledgerBoost } from './state.js';
import { clamp } from './rng.js';

// Decide what is down there when the lure lands. A marked Ledger fish in
// this water may return — bigger, gold-tagged, worth far more. A legend
// whose condition is met may take the bait instead.
export function decideFish(s, rng, castDepthM) {
  const markedHere = s.ledger.filter((f) => f.waterId === s.waterId);
  if (markedHere.length && rng.chance(clamp(0.1 + markedHere.length * 0.035, 0, 0.42))) {
    const marked = rng.weighted(markedHere.map((f) => ({ f, w: 1 + f.stage }))).f;
    const sp = speciesById(marked.speciesId);
    const kg = marked.kg * (1.35 + marked.stage * 0.3) * rng.range(0.95, 1.12);
    return {
      species: sp, kg, markedTag: marked.tag, growthStage: marked.stage,
      price: Math.round(Math.min(26000, kg * sp.priceKg * (1.6 + marked.stage * 0.7))),
      trophy: marked.stage >= 2, legend: null,
    };
  }
  const legend = LEGENDS.find((l) =>
    l.water === s.waterId && !s.legendsCaught.has(l.id) &&
    s.totals.released >= l.releasesNeeded && rng.chance(0.05));
  if (legend) {
    const sp = speciesById(legend.speciesId);
    const kg = sp.sizeKg[1] * rng.range(0.95, 1.25);
    return {
      species: sp, kg, legend, growthStage: 3, markedTag: null, trophy: true,
      price: Math.round(Math.min(42000, kg * sp.priceKg * legend.priceMul)),
    };
  }
  const table = biteTable({
    waterId: s.waterId, hour: s.hour, weather: s.weather,
    baitType: bait(s).kind, depthM: castDepthM,
    ledgerBoost: ledgerBoost(s, s.waterId),
  });
  return { ...rollFish(rng, table, 0), legend: null, markedTag: null };
}

// Waiting for a bite: nibbles are tells. A real bite gives a window that
// rod finesse widens; striking on a nibble spooks the fish.
export function newWait(s, rng, fish) {
  const eagerness = biteMultiplier(s) * (fish.species.bait === bait(s).kind ? 1.5 : 0.8);
  return {
    t: 0, biteAt: rng.range(2.2, 7.5) / eagerness,
    nibbles: [rng.range(0.6, 1.6), rng.range(1.8, 3.2)].filter((n) => n < 6),
    nibbleFired: 0, state: 'waiting', window: 0,
    windowSize: 0.85 + rod(s).finesse * 0.35,
  };
}
export function stepWait(wait, dt, lureAction) {
  wait.t += dt;
  // Working the lure (jig/twitch) hurries the bite; dead-sticking slows it.
  if (lureAction) wait.biteAt -= dt * 0.55;
  const events = [];
  while (wait.nibbleFired < wait.nibbles.length && wait.t >= wait.nibbles[wait.nibbleFired]) {
    wait.nibbleFired++; events.push('nibble');
  }
  if (wait.state === 'waiting' && wait.t >= wait.biteAt) {
    wait.state = 'bite'; wait.window = wait.windowSize; events.push('bite');
  } else if (wait.state === 'bite') {
    wait.window -= dt;
    if (wait.window <= 0) { wait.state = 'gone'; events.push('escaped'); }
  }
  return events;
}

// The fight. The fish cycles behaviours you must READ:
//  run       — it bolts; reeling now spikes tension. Give line.
//  jump      — it leaps; keep tension mid or it throws the hook.
//  dive      — it sounds deep; steady pressure or it rests and recovers.
//  headshake — violent shakes; short pumps only.
//  rest      — it tires; reel hard, this is your window.
// Tension over the drag ceiling strains the line; over 100 it snaps.
// Slack for too long and the hook falls out.
export const BEHAVIOURS = {
  run: { label: 'RUN!', hint: 'Give line — do not reel!', color: '#ff5347' },
  jump: { label: 'JUMP!', hint: 'Keep tension in the gold zone', color: '#ffb02e' },
  dive: { label: 'DIVE', hint: 'Steady pressure, rod low', color: '#5fb6e8' },
  headshake: { label: 'HEAD-SHAKE', hint: 'Short pumps only', color: '#c792ea' },
  rest: { label: 'TIRED', hint: 'Reel now — gain line!', color: '#7fd08a' },
  cruise: { label: 'CRUISING', hint: 'Reel steady', color: '#b8c7c9' },
};

export function newFight(s, fish, castDistanceM) {
  const f = fish.species.fight;
  const heft = clamp(fish.kg / 12, 0.25, 2.6);
  return {
    fish, distance: castDistanceM, maxDistance: castDistanceM + 14,
    stamina: 55 + f.stamina * 55 * heft, maxStamina: 55 + f.stamina * 55 * heft,
    tension: 30, behaviour: 'cruise', behaviourT: 1.6, slackT: 0,
    strain: 0, done: null, jumps: 0, log: [],
  };
}

function nextBehaviour(s, fight, rng) {
  const f = fight.fish.species.fight;
  const tired = fight.stamina / fight.maxStamina;
  const rows = [
    { b: 'run', w: f.run * (0.5 + tired) },
    { b: 'jump', w: f.jump * tired },
    { b: 'dive', w: f.dive },
    { b: 'headshake', w: f.shake * 0.8 },
    { b: 'rest', w: (1 - tired) * 1.5 + 0.12 },
    { b: 'cruise', w: 0.55 },
  ];
  fight.behaviour = rng.weighted(rows).b;
  fight.behaviourT = rng.range(1.3, 2.6);
  if (fight.behaviour === 'jump') fight.jumps++;
}

export function stepFight(s, fight, dt, reeling, rng) {
  if (fight.done) return [];
  const events = [];
  const f = fight.fish.species.fight;
  const heft = clamp(fight.fish.kg / 12, 0.25, 2.6);
  fight.behaviourT -= dt;
  if (fight.behaviourT <= 0) { nextBehaviour(s, fight, rng); events.push('behaviour'); }
  const b = fight.behaviour;
  const drag = reel(s).drag;
  const power = rod(s).power;

  // Fish pulls line out; angler reels it in. Tension is the argument.
  let pull = 0;
  if (b === 'run') pull = (3.2 + f.run * 3.4) * heft;
  else if (b === 'dive') pull = (1.6 + f.dive * 1.8) * heft;
  else if (b === 'headshake') pull = 1.1 * heft + Math.sin(fight.behaviourT * 22) * 0.9;
  else if (b === 'jump') pull = 0.7 * heft;
  else if (b === 'cruise') pull = 0.55 * heft;
  else if (b === 'rest') pull = -0.3;

  const retrieve = reeling ? reel(s).retrieve * (0.75 + power * 0.22) : 0;
  fight.distance += (pull - retrieve) * dt;
  fight.distance = clamp(fight.distance, 0, fight.maxDistance + 18);

  // Tension model: reeling against a pulling fish loads the line.
  const load = reeling
    ? 26 + pull * 13 * heft / power + (b === 'run' ? 26 : b === 'headshake' ? 14 : 0)
    : 8 + pull * 4.5;
  fight.tension += (clamp(load, 2, 135) - fight.tension) * Math.min(1, dt * 3.2);

  // Stamina: fighting the angler costs the fish; resting recovers it.
  if (b === 'rest') fight.stamina = Math.min(fight.maxStamina, fight.stamina + dt * 4.5);
  else fight.stamina -= dt * (2.2 + f.power * 2.4) * (reeling && fight.tension > 45 ? 1.5 : 1);

  // Line strain above the drag ceiling; snap at the limit.
  const lineKg = line(s).strength;
  if (fight.tension > drag) {
    fight.strain += dt * (fight.tension - drag) / (14 + lineKg * 1.6);
    if (fight.strain > 1) { fight.done = 'snapped'; events.push('snapped'); }
  } else fight.strain = Math.max(0, fight.strain - dt * 0.25);

  // Slack throws hooks, especially mid-jump.
  if (fight.tension < 14) {
    fight.slackT += dt * (b === 'jump' ? 2.4 : 1);
    if (fight.slackT > 1.5) { fight.done = 'thrown'; events.push('thrown'); }
  } else fight.slackT = Math.max(0, fight.slackT - dt * 2);

  if (fight.distance >= fight.maxDistance + 17) { fight.done = 'spooled'; events.push('spooled'); }
  if (fight.distance <= 1.6 || (fight.stamina <= 0 && fight.distance < 7)) {
    fight.done = 'landed'; events.push('landed');
  }
  return events;
}
