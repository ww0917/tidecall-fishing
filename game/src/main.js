// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, play, shop, paused and day over.
//
// ?seed=N fixes the day's fish. ?shot=cast|bite|catch|shop (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
// window.__tidecall exposes the live state for play-testing.
import { BEST_KEY, SHOP_LAYOUT, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BITE, EVENT_CAUGHT, EVENT_DAYOVER, EVENT_LOST, EVENT_NIBBLE, EVENT_SPLASH, PHASE_BITE, PHASE_HOOKED, PHASE_IDLE } from './world.js';
import { ACTION_BAIT1, ACTION_BAIT2, ACTION_BAIT3, ACTION_CONFIRM, ACTION_PAUSE, ACTION_REELIN, ACTION_RESTART, ACTION_SHOP, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SHOP, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { audio, unlock } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A handle for play-testing: the live state, the world, and the screen in force.
window.__tidecall = { state: world.state, world, screen: SCREEN_TITLE };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__tidecall.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let reelTickT = 0;
  // A confirm edge (Space / Enter) waiting for the next world step; consumed once.
  let confirmEdge = false;
  // An R edge (reel the line back in) waiting for the next world step; consumed once.
  let reelinEdge = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each catch.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    window.__tidecall.screen = screen;
    announce('Playing. Cast a line with a click on the water.');
  }

  function endDay() {
    screen = SCREEN_OVER;
    window.__tidecall.screen = screen;
    if (world.state.totalValue > best) {
      best = world.state.totalValue;
      saveBest(best);
    }
    audio.dayOver();
    announce(`The day is done. ${world.state.catchCount} fish, ${world.state.totalValue} coins. Best ${best}.`);
  }

  function shopRowAt(x, y) {
    const L = SHOP_LAYOUT;
    if (x < L.x + 24 || x > L.x + L.w - 24) return -1;
    for (let i = 0; i < 4; i += 1) {
      const ry = L.rowY + i * (L.rowH + L.rowGap);
      if (y >= ry && y <= ry + L.rowH) return i;
    }
    return -1;
  }

  // One-shot presses and clicks, by screen. Clicks on the play screen are left for step(),
  // which reads them as cast / hook actions.
  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_BAIT1) world.setBait('worm');
    if (actions & ACTION_BAIT2) world.setBait('grub');
    if (actions & ACTION_BAIT3) world.setBait('shiny');
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_CONFIRM) confirmEdge = true;
      if (actions & ACTION_REELIN) reelinEdge = true;
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        window.__tidecall.screen = screen;
        announce('Paused.');
      } else if (actions & ACTION_SHOP) {
        screen = SCREEN_SHOP;
        window.__tidecall.screen = screen;
        audio.click();
        announce('Dockside shop.');
      }
      return;
    }
    const clicks = input.takeClicks();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM || clicks.length > 0) {
        unlock();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & (ACTION_RESTART | ACTION_CONFIRM) || clicks.length > 0) {
        unlock();
        startGame();
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM) || clicks.length > 0) {
        screen = SCREEN_PLAY;
        window.__tidecall.screen = screen;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_SHOP) {
      if (actions & (ACTION_SHOP | ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        window.__tidecall.screen = screen;
        return;
      }
      for (const c of clicks) {
        const row = shopRowAt(c.x, c.y);
        if (row >= 0) {
          const itemId = ['rod', 'line', 'lure', 'charm'][row];
          if (world.buy(itemId)) {
            audio.coin();
            announce(`Bought ${itemId}.`);
          } else {
            audio.click();
          }
        }
      }
    }
  }

  function playSounds(events) {
    if (events & EVENT_NIBBLE) audio.nibble();
    if (events & EVENT_BITE) audio.bite();
    if (events & EVENT_SPLASH) audio.splash();
    if (events & EVENT_CAUGHT) {
      audio.caught();
      audio.coin();
    }
    if (events & EVENT_LOST) {
      const lost = world.state.banner.text.startsWith('Snap');
      if (lost) audio.snap();
      else audio.lost();
    }
    if (events & EVENT_DAYOVER) endDay();
  }

  function step() {
    const mouse = input.mouse();
    const clicks = input.takeClicks();
    const confirm = confirmEdge;
    confirmEdge = false;
    const reelin = reelinEdge;
    reelinEdge = false;
    // A click's meaning depends on the phase: cast on idle water, hook on a bite.
    const act = {
      castX: mouse.x >= 0 ? mouse.x : 760,
      cast: false,
      hook: false,
      reel: input.reel(),
      reelin,
      bait: null,
      mouseX: mouse.x,
    };
    const phase = world.state.phase;
    for (const c of clicks) {
      if (phase === PHASE_IDLE && c.y > 250 && !world.state.dayOver) {
        act.cast = true;
        act.castX = c.x;
        audio.cast();
      } else if (phase === PHASE_BITE) {
        act.hook = true;
      }
    }
    if (confirm && !act.cast && !act.hook) {
      if (phase === PHASE_IDLE && !world.state.dayOver) {
        act.cast = true;
        audio.cast();
      } else if (phase === PHASE_BITE) {
        act.hook = true;
      }
    }
    const events = world.step(STEP, act, screen === SCREEN_TITLE);
    playSounds(events);
    if (events & EVENT_CAUGHT) {
      const c = world.state.catches[0];
      if (c) announce(`Caught a ${c.name}, ${c.weight.toFixed(1)} kilograms, ${c.value} coins.`);
    }
    // Reel ticks while the line is being hauled in.
    if (world.state.phase === PHASE_HOOKED && input.reel()) {
      reelTickT -= STEP;
      if (reelTickT <= 0) {
        audio.reelTick();
        reelTickT = 0.09;
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      window.__tidecall.screen = screen;
      announce('Paused.');
    }
  });
  // First gesture unlocks audio.
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });

  announce('Tidecall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
