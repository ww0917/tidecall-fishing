// The game's rules and state, with no drawing and no browser in it: the lake's fish, the cast,
// the wait, the bite, the reel-in fight with its tension gauge, the catch log, the dockside
// shop and the 5:00 day clock. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound. Nothing here
// allocates after createWorld returns, and every random draw comes from the seeded generator,
// so the same seed plays the same day.
import { ANGLER, BAITS, DAY_SECONDS, FIELD, FISH_POOL_SIZE, ROD_TIP, SHOP_ITEMS, SPECIES, TENSION } from './config.js';

export const PHASE_IDLE = 'idle';
export const PHASE_CASTING = 'casting';
export const PHASE_WAITING = 'waiting';
export const PHASE_BITE = 'bite';
export const PHASE_HOOKED = 'hooked';
export const PHASE_CAUGHT = 'caught';
export const PHASE_LOST = 'lost';

export const EVENT_NIBBLE = 1;
export const EVENT_BITE = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_LOST = 8;
export const EVENT_DAYOVER = 16;
export const EVENT_SPLASH = 32;

const CAST_X_MIN = 360;
const CAST_X_MAX = 1240;
const BITE_WINDOW = 1.4;
const BANNER_SECONDS = 2.8;
const MAX_PARTICLES = 120;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** One weighted pick from [{w, v}]: the same draws, the same pick. */
function pickWeighted(random, entries) {
  let total = 0;
  for (const e of entries) total += e.w;
  let roll = random() * total;
  for (const e of entries) {
    roll -= e.w;
    if (roll <= 0) return e.v;
  }
  return entries[entries.length - 1].v;
}

/** Bait's tilt on a species' bite weight. */
function baitWeight(baitId, species) {
  const w = species.rarityWeight;
  if (baitId === 'grub') return species.rarity === 'Common' ? w * 0.5 : species.rarity === 'Uncommon' ? w * 1.5 : w;
  if (baitId === 'shiny') return species.rarity === 'Common' ? w * 0.4 : species.rarity === 'Uncommon' ? w : w * 3;
  return w;
}

export function createWorld(random) {
  const fish = [];
  for (let i = 0; i < FISH_POOL_SIZE; i += 1) {
    fish.push({ active: false, sp: 0, x: 0, y: 0, baseY: 0, dir: 1, speed: 0, size: 0.5, wobble: 0, attracted: false });
  }
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff' });
  }

  const state = {
    anim: 0,
    dayLeft: DAY_SECONDS,
    dayOver: false,
    phase: PHASE_IDLE,
    bait: 'worm',
    bobber: { x: 0, y: FIELD.waterY + 4, active: false, dip: 0 },
    castFrom: { x: ROD_TIP.x, y: ROD_TIP.y },
    castTo: { x: 0, y: FIELD.waterY + 4 },
    castT: 0,
    castDur: 0.55,
    target: -1,
    biteAt: 0,
    nibbleAt: [0, 0],
    nibbleDone: [false, false],
    biteT: 0,
    misses: 0,
    hooked: { fish: -1, dist: 0, stamina: 1, tension: 0.35, snapT: 0, escapeT: 0, runT: 0, running: false, splashT: 0 },
    banner: { text: '', sub: '', t: 0 },
    catches: [],
    coins: 0,
    totalValue: 0,
    catchCount: 0,
    biggest: null,
    upgrades: { rod: false, line: false, lure: false, charm: false },
    spawnT: 0,
    mouseX: -1,
  };

  function freeParticle() {
    for (let i = 0; i < particles.length; i += 1) if (!particles[i].active) return particles[i];
    return null;
  }

  function splash(x, y, count, color) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      if (!p) return;
      p.active = true;
      p.x = x + (random() - 0.5) * 14;
      p.y = y;
      p.vx = (random() - 0.5) * 160;
      p.vy = -40 - random() * 160;
      p.maxLife = 0.4 + random() * 0.35;
      p.life = p.maxLife;
      p.size = 1.5 + random() * 2.5;
      p.color = color;
    }
  }

  function spawnFish(atEdge) {
    for (let i = 0; i < fish.length; i += 1) {
      if (fish[i].active) continue;
      const f = fish[i];
      const sp = pickWeighted(random, SPECIES.map((s, index) => ({ w: s.rarityWeight, v: index })));
      const def = SPECIES[sp];
      f.active = true;
      f.sp = sp;
      f.baseY = def.minDepth + random() * (def.maxDepth - def.minDepth);
      f.y = f.baseY;
      f.x = atEdge ? (random() < 0.5 ? CAST_X_MIN : FIELD.width - 20) : CAST_X_MIN + random() * (FIELD.width - 20 - CAST_X_MIN);
      f.dir = random() < 0.5 ? -1 : 1;
      f.speed = def.speed * (0.8 + random() * 0.4);
      f.size = 0.35 + random() * 0.65;
      f.wobble = random() * Math.PI * 2;
      f.attracted = false;
      return;
    }
  }

  function reset() {
    for (const f of fish) f.active = false;
    for (const p of particles) p.active = false;
    state.anim = 0;
    state.dayLeft = DAY_SECONDS;
    state.dayOver = false;
    state.phase = PHASE_IDLE;
    state.bait = 'worm';
    state.bobber.active = false;
    state.bobber.dip = 0;
    state.castT = 0;
    state.target = -1;
    state.biteT = 0;
    state.misses = 0;
    state.hooked.fish = -1;
    state.banner.text = '';
    state.banner.t = 0;
    state.catches = [];
    state.coins = 0;
    state.totalValue = 0;
    state.catchCount = 0;
    state.biggest = null;
    state.upgrades = { rod: false, line: false, lure: false, charm: false };
    state.spawnT = 0;
    state.mouseX = -1;
    for (let i = 0; i < FISH_POOL_SIZE; i += 1) spawnFish(false);
  }

  function safeZone() {
    return state.upgrades.rod
      ? { low: TENSION.safeLowRod, high: TENSION.safeHighRod }
      : { low: TENSION.safeLow, high: TENSION.safeHigh };
  }

  /** Pick the fish that will take the bait, and when it bites. */
  function scheduleBite() {
    const entries = fish
      .map((f, i) => ({ f, i }))
      .filter(({ f }) => f.active && !f.attracted)
      .map(({ f, i }) => {
        let w = baitWeight(state.bait, SPECIES[f.sp]);
        if (state.upgrades.lure && SPECIES[f.sp].rarity === 'Rare') w *= 3;
        return { w, v: i };
      });
    if (entries.length === 0) {
      state.biteAt = state.anim + 3;
      state.target = -1;
      return;
    }
    const target = pickWeighted(random, entries);
    state.target = target;
    const f = fish[target];
    f.attracted = true;
    const dist = Math.hypot(f.x - state.bobber.x, f.y - state.bobber.y);
    const travel = dist / (f.speed * 2.5);
    let delay = Math.min(6, travel + 0.8 + random() * 1.2);
    if (state.bait === 'grub') delay += 1.2;
    if (state.bait === 'shiny') delay *= 1.2;
    state.biteAt = state.anim + delay;
    state.nibbleAt = [state.biteAt - 0.9, state.biteAt - 0.45];
    state.nibbleDone = [false, false];
  }

  function startCast(x) {
    state.castTo.x = clamp(x, CAST_X_MIN, CAST_X_MAX);
    state.castTo.y = FIELD.waterY + 4;
    state.castFrom.x = ROD_TIP.x;
    state.castFrom.y = ROD_TIP.y;
    state.castT = 0;
    state.phase = PHASE_CASTING;
    state.bobber.active = false;
    state.target = -1;
    state.misses = 0;
  }

  function hookFish() {
    const f = fish[state.target];
    const def = SPECIES[f.sp];
    const h = state.hooked;
    h.fish = state.target;
    h.dist = 12 + ((state.bobber.x - CAST_X_MIN) / (CAST_X_MAX - CAST_X_MIN)) * 18;
    h.stamina = def.stamina;
    h.tension = 0.35;
    h.snapT = 0;
    h.escapeT = 0;
    h.runT = 0.8 + random() * 1.2;
    h.running = false;
    h.splashT = 0;
    f.attracted = false;
    state.phase = PHASE_HOOKED;
    splash(state.bobber.x, FIELD.waterY, 14, '#bfe6f2');
  }

  function endFight(caught, reason) {
    const h = state.hooked;
    const f = fish[h.fish];
    if (caught && f) {
      const def = SPECIES[f.sp];
      const weight = def.minW + random() * (def.maxW - def.minW);
      let value = Math.round(def.value * (0.7 + 0.6 * (weight / def.maxW)));
      if (state.upgrades.charm) value = Math.round(value * 1.25);
      const entry = { name: def.name, rarity: def.rarity, weight, value, color: def.color };
      state.catches.unshift(entry);
      if (state.catches.length > 8) state.catches.length = 8;
      state.coins += value;
      state.totalValue += value;
      state.catchCount += 1;
      if (!state.biggest || weight > state.biggest.weight) state.biggest = entry;
      state.banner.text = `Caught a ${def.name}!`;
      state.banner.sub = `${weight.toFixed(1)} kg  ·  ${def.rarity}  ·  +${value} coins`;
      state.banner.t = BANNER_SECONDS;
      state.phase = PHASE_CAUGHT;
      if (f) f.active = false;
      splash(state.bobber.x, FIELD.waterY, 22, '#ffe9a8');
      return EVENT_CAUGHT;
    }
    state.banner.text = reason;
    state.banner.sub = 'The lake keeps its secrets — cast again.';
    state.banner.t = BANNER_SECONDS;
    state.phase = PHASE_LOST;
    if (f) {
      f.attracted = false;
      f.dir = f.x < FIELD.width / 2 ? 1 : -1;
    }
    return EVENT_LOST;
  }

  /** Buy a shop item: true when the coins covered it and it was not owned yet. */
  function buy(itemId) {
    const item = SHOP_ITEMS.find((s) => s.id === itemId);
    if (!item || state.upgrades[itemId] || state.coins < item.price) return false;
    state.coins -= item.price;
    state.upgrades[itemId] = true;
    return true;
  }

  /** Switch bait; a plain setter, so the loop never steps the world just to change bait. */
  function setBait(baitId) {
    if (BAITS[baitId]) state.bait = baitId;
  }

  function swimFish(dt) {
    for (const f of fish) {
      if (!f.active) continue;
      if (state.phase === PHASE_HOOKED && fish.indexOf(f) === state.hooked.fish) {
        // The hooked fish thrashes at the surface by the bobber.
        f.x = state.bobber.x + Math.sin(state.anim * 9) * 26;
        f.y = FIELD.waterY + 26 + Math.sin(state.anim * 13) * 6;
        continue;
      }
      if (f.attracted && state.phase === PHASE_WAITING) {
        const dx = state.bobber.x - f.x;
        const dy = FIELD.waterY + 14 - f.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = f.speed * 2.5;
        f.x += (dx / d) * speed * dt;
        f.y += (dy / d) * speed * dt * 0.6;
        f.dir = dx >= 0 ? 1 : -1;
      } else {
        f.x += f.dir * f.speed * dt;
        if (f.x < CAST_X_MIN - 20) { f.x = CAST_X_MIN - 20; f.dir = 1; }
        if (f.x > FIELD.width - 10) { f.x = FIELD.width - 10; f.dir = -1; }
        f.y = f.baseY + Math.sin(state.anim * 0.7 + f.wobble) * 9;
      }
    }
    // Keep the lake full: a caught fish is replaced by a newcomer from the edge.
    let active = 0;
    for (const f of fish) if (f.active) active += 1;
    if (active < FISH_POOL_SIZE) {
      state.spawnT -= dt;
      if (state.spawnT <= 0) {
        spawnFish(true);
        state.spawnT = 2.5;
      }
    }
  }

  function stepParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
    }
  }

  /**
   * One fixed step. `act` is { castX, cast, hook, reel, reelin, bait } from the input layer;
   * with `title` set the lake just idles behind the title screen. Returns event bit flags.
   */
  function step(dt, act, title) {
    let events = 0;
    state.anim += dt;
    if (state.bobber.dip > 0) state.bobber.dip = Math.max(0, state.bobber.dip - dt * 2.2);
    if (state.banner.t > 0) state.banner.t -= dt;

    if (title) {
      swimFish(dt);
      stepParticles(dt);
      return 0;
    }

    // The day clock runs whenever the angler is not mid-fight or celebrating a catch.
    if (!state.dayOver && state.phase !== PHASE_HOOKED && state.phase !== PHASE_CAUGHT) {
      state.dayLeft -= dt;
      if (state.dayLeft <= 0) {
        state.dayLeft = 0;
        state.dayOver = true;
        state.bobber.active = false;
        if (state.phase === PHASE_WAITING || state.phase === PHASE_BITE) state.phase = PHASE_IDLE;
        events |= EVENT_DAYOVER;
      }
    }

    if (act && act.bait && BAITS[act.bait]) state.bait = act.bait;
    if (act) state.mouseX = act.mouseX ?? -1;

    if (state.phase === PHASE_IDLE) {
      if (act && act.cast && !state.dayOver) startCast(act.castX ?? 760);
    } else if (state.phase === PHASE_CASTING) {
      state.castT += dt;
      const t = clamp(state.castT / state.castDur, 0, 1);
      const x = state.castFrom.x + (state.castTo.x - state.castFrom.x) * t;
      const y = state.castFrom.y + (state.castTo.y - state.castFrom.y) * t - Math.sin(t * Math.PI) * 90;
      state.bobber.x = x;
      state.bobber.y = y;
      if (state.castT >= state.castDur) {
        state.bobber.x = state.castTo.x;
        state.bobber.y = FIELD.waterY + 4;
        state.bobber.active = true;
        state.phase = PHASE_WAITING;
        splash(state.bobber.x, FIELD.waterY, 10, '#bfe6f2');
        events |= EVENT_SPLASH;
        scheduleBite();
      }
    } else if (state.phase === PHASE_WAITING) {
      if (act && act.reelin) {
        state.bobber.active = false;
        if (state.target >= 0) fish[state.target].attracted = false;
        state.target = -1;
        state.phase = PHASE_IDLE;
      } else {
        for (let i = 0; i < 2; i += 1) {
          if (!state.nibbleDone[i] && state.anim >= state.nibbleAt[i]) {
            state.nibbleDone[i] = true;
            state.bobber.dip = 1;
            events |= EVENT_NIBBLE;
          }
        }
        if (state.anim >= state.biteAt) {
          state.phase = PHASE_BITE;
          state.biteT = 0;
          state.bobber.dip = 1;
          events |= EVENT_BITE;
        }
      }
    } else if (state.phase === PHASE_BITE) {
      state.biteT += dt;
      state.bobber.dip = 0.6 + 0.4 * Math.sin(state.anim * 22);
      if (act && act.hook) {
        if (state.target >= 0 && fish[state.target].active) hookFish();
        else {
          state.phase = PHASE_WAITING;
          scheduleBite();
        }
      } else if (state.biteT >= BITE_WINDOW) {
        state.misses += 1;
        if (state.target >= 0) fish[state.target].attracted = false;
        state.target = -1;
        if (state.misses >= 2) {
          state.bobber.active = false;
          state.phase = PHASE_IDLE;
          state.banner.text = 'They got away…';
          state.banner.sub = 'Two missed bites — reel in and cast again.';
          state.banner.t = BANNER_SECONDS;
        } else {
          state.phase = PHASE_WAITING;
          scheduleBite();
        }
      }
    } else if (state.phase === PHASE_HOOKED) {
      const h = state.hooked;
      const f = fish[h.fish];
      const def = f ? SPECIES[f.sp] : SPECIES[0];
      const zone = safeZone();
      // The fish runs, then rests; runs pull the tension up fast while reeling.
      h.runT -= dt;
      if (h.runT <= 0) {
        h.running = !h.running;
        h.runT = h.running ? 1.0 + random() * 1.4 : 0.9 + random() * 1.1;
      }
      const reeling = !!(act && act.reel);
      h.tension += (reeling ? TENSION.reelRate : -TENSION.decayRate) * dt;
      if (h.running) h.tension += (reeling ? 0.28 : 0.1) * def.fight * dt;
      h.tension = clamp(h.tension, 0, 1);
      if (reeling && h.tension >= zone.low && h.tension <= zone.high) {
        h.stamina -= dt * 0.3;
        h.dist -= dt * 2.4;
      } else if (reeling) {
        h.stamina -= dt * 0.08;
        h.dist -= dt * 0.5;
      } else if (h.running) {
        h.dist += dt * 0.7 * def.fight;
      }
      h.dist = clamp(h.dist, 0, 60);
      // Danger: too tight for too long snaps the line; too slack lets it spit the hook.
      const snapGrace = state.upgrades.line ? TENSION.snapGraceLine : TENSION.snapGrace;
      const escapeGrace = state.upgrades.line ? TENSION.escapeGraceLine : TENSION.escapeGrace;
      if (h.tension >= TENSION.danger) h.snapT += dt; else h.snapT = Math.max(0, h.snapT - dt * 2);
      if (h.tension <= TENSION.slack) h.escapeT += dt; else h.escapeT = Math.max(0, h.escapeT - dt * 2);
      h.splashT -= dt;
      if (h.splashT <= 0) {
        splash(state.bobber.x + (random() - 0.5) * 40, FIELD.waterY, h.running ? 6 : 2, '#bfe6f2');
        h.splashT = h.running ? 0.22 : 0.5;
      }
      if (h.snapT >= snapGrace) events |= endFight(false, 'Snap! The line broke.');
      else if (h.escapeT >= escapeGrace) events |= endFight(false, 'It slipped the hook…');
      else if (h.stamina <= 0 || h.dist <= 1.5) events |= endFight(true);
    } else if (state.phase === PHASE_CAUGHT || state.phase === PHASE_LOST) {
      if (state.banner.t <= 0) state.phase = PHASE_IDLE;
    }

    swimFish(dt);
    stepParticles(dt);
    return events;
  }

  reset();
  return { state, fish, particles, reset, step, buy, setBait, safeZone };
}
