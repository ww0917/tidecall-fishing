// The screenshot scenes behind ?shot=cast|bite|catch|shop. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (cast to a fixed spot, hook the
// moment the bobber plunges, reel when the tension is low and let go when it climbs), so the
// frame is what a short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { PHASE_BITE, PHASE_CAUGHT, PHASE_HOOKED, PHASE_IDLE, PHASE_WAITING } from './world.js';
import { SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';

const CAST_X = 760;
const MAX_WAIT_SECONDS = 40;
const MAX_FIGHT_SECONDS = 120;
const MAX_DAY_SECONDS = 600;

/** One autopilot step: what the player would do in this phase, as a world action. */
function autopilot(state) {
  const act = { castX: CAST_X, cast: false, hook: false, reel: false, reelin: false, bait: null, mouseX: CAST_X };
  if (state.phase === PHASE_IDLE) act.cast = true;
  else if (state.phase === PHASE_BITE) act.hook = true;
  else if (state.phase === PHASE_HOOKED) act.reel = state.hooked.tension < 0.62;
  return act;
}

/** Step the world with the autopilot until `done(state)` or the second cap, whichever first. */
function playUntil(world, done, capSeconds) {
  const limit = Math.floor(capSeconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    world.step(STEP, autopilot(world.state), false);
    if (done(world.state)) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (cast, bite, catch or shop; any other name is the title
 * backdrop) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'cast') {
    // Cast and let the line settle: bobber on the water, fish below, the dawn lake at rest.
    playUntil(world, (s) => s.phase === PHASE_WAITING, 5);
    for (let i = 0; i < 2 / STEP; i += 1) world.step(STEP, { castX: CAST_X, mouseX: CAST_X }, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'bite') {
    // Cast, wait for the plunge, hook it, and hold the fish for a moment: the line is taut,
    // the fish thrashes at the surface and the tension gauge is live.
    playUntil(world, (s) => s.phase === PHASE_BITE, MAX_WAIT_SECONDS);
    world.step(STEP, autopilot(world.state), false);
    for (let i = 0; i < 0.9 / STEP; i += 1) {
      world.step(STEP, { castX: CAST_X, reel: world.state.hooked.tension < 0.62, mouseX: CAST_X }, false);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'catch') {
    // Play a whole catch through: the banner and the first log entry are on screen.
    playUntil(world, (s) => s.phase === PHASE_CAUGHT, MAX_WAIT_SECONDS + MAX_FIGHT_SECONDS);
    for (let i = 0; i < 0.8 / STEP; i += 1) world.step(STEP, { castX: CAST_X, mouseX: CAST_X }, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'shop') {
    // Fish the day until three catches are logged, let the last catch banner fade, then open
    // the dockside shop over the lake.
    let caught = 0;
    let lastCount = 0;
    playUntil(
      world,
      (s) => {
        if (s.catchCount > lastCount) {
          lastCount = s.catchCount;
          caught = s.catchCount;
        }
        return caught >= 3;
      },
      MAX_DAY_SECONDS,
    );
    for (let i = 0; i < 3 / STEP; i += 1) world.step(STEP, { castX: CAST_X, mouseX: CAST_X }, false);
    return { screen: SCREEN_SHOP, best: 0 };
  }
  for (let i = 0; i < 4 / STEP; i += 1) world.step(STEP, { castX: CAST_X, mouseX: CAST_X }, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
