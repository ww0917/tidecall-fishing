// Everything the eye sees, and nothing else: the dawn sky, the lake, the dock and the angler,
// the swimming fish, the line and bobber, the HUD, the catch log, the tension gauge, the
// shop, and the title / pause / day-end screens. It reads world state and draws it; it never
// changes a rule. The logical field is 1280x800 and the renderer scales it to the window.
import { ANGLER, BAITS, FIELD, FONT, PALETTE, ROD_TIP, SHOP_ITEMS, SHOP_LAYOUT, SPECIES } from './config.js';
import { PHASE_BITE, PHASE_CAUGHT, PHASE_HOOKED, PHASE_IDLE, PHASE_LOST, PHASE_WAITING } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SHOP = 'shop';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(w / FIELD.width, h / FIELD.height);
    const ox = (w - FIELD.width * scale) / 2;
    const oy = (h - FIELD.height * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    return { scale, ox, oy };
  }

  function drawSky(state) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.waterY);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.waterY + 2);
    // Low sun with a soft glow, clear of the catch-log panel.
    const sunX = 880;
    const sunY = 168;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    glow.addColorStop(0, 'rgba(255, 217, 138, 0.85)');
    glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 214, 190, 0.5)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((i * 340 + 120 + state.anim * (6 + i * 2)) % 1400) - 60;
      const cy = 52 + i * 26;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 74, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 5, 52, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Far hills, nearer treeline.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.waterY);
    ctx.quadraticCurveTo(320, 148, 640, 205);
    ctx.quadraticCurveTo(980, 248, 1280, 178);
    ctx.lineTo(1280, FIELD.waterY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.waterY);
    ctx.quadraticCurveTo(260, 196, 560, 222);
    ctx.quadraticCurveTo(900, 246, 1280, 208);
    ctx.lineTo(1280, FIELD.waterY);
    ctx.closePath();
    ctx.fill();
    // Pine silhouettes along the far shore.
    ctx.fillStyle = PALETTE.tree;
    for (let i = 0; i < 26; i += 1) {
      const tx = 330 + i * 38 + (i % 3) * 9;
      const th = 22 + ((i * 37) % 18);
      const ty = 226 - ((i * 53) % 14);
      ctx.beginPath();
      ctx.moveTo(tx, ty - th);
      ctx.lineTo(tx - 9, ty);
      ctx.lineTo(tx + 9, ty);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawWater(state) {
    const g = ctx.createLinearGradient(0, FIELD.waterY, 0, FIELD.height);
    g.addColorStop(0, PALETTE.waterTop);
    g.addColorStop(1, PALETTE.waterDeep);
    ctx.fillStyle = g;
    ctx.fillRect(0, FIELD.waterY, FIELD.width, FIELD.height - FIELD.waterY);
    // Sun glitter on the surface.
    ctx.fillStyle = 'rgba(255, 217, 138, 0.22)';
    for (let i = 0; i < 26; i += 1) {
      const gx = 770 + ((i * 97) % 280);
      const gy = FIELD.waterY + 6 + ((i * 61) % 46);
      const w = 26 + ((i * 13) % 30) * (0.7 + 0.3 * Math.sin(state.anim * 2 + i));
      ctx.fillRect(gx - w / 2, gy, w, 2);
    }
    // Slow travelling wave lines, brighter near the surface.
    ctx.strokeStyle = 'rgba(127, 196, 216, 0.35)';
    ctx.lineWidth = 1.5;
    for (let row = 0; row < 7; row += 1) {
      const y = FIELD.waterY + 26 + row * 74;
      ctx.globalAlpha = 0.5 - row * 0.05;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.width; x += 16) {
        const yy = y + Math.sin(x * 0.012 + state.anim * 1.1 + row * 1.7) * 4;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawDock(state) {
    // Posts.
    ctx.fillStyle = PALETTE.dockDark;
    for (const px of [40, 150, 260, 310]) {
      ctx.fillRect(px - 7, FIELD.waterY + 8, 14, 90);
    }
    // Deck planks.
    ctx.fillStyle = PALETTE.dockWood;
    ctx.fillRect(0, FIELD.waterY - 10, FIELD.dockEnd, 16);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 9; i += 1) {
      const x = 12 + i * 36;
      ctx.beginPath();
      ctx.moveTo(x, FIELD.waterY - 10);
      ctx.lineTo(x, FIELD.waterY + 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 18, FIELD.waterY - 2, 1.6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fill();
    }
    // A tackle box and a bucket on the dock.
    ctx.fillStyle = '#5a7d5a';
    ctx.fillRect(52, FIELD.waterY - 30, 46, 20);
    ctx.fillStyle = '#476347';
    ctx.fillRect(52, FIELD.waterY - 34, 46, 6);
    ctx.fillStyle = '#7a8a99';
    ctx.beginPath();
    ctx.moveTo(116, FIELD.waterY - 26);
    ctx.lineTo(148, FIELD.waterY - 26);
    ctx.lineTo(144, FIELD.waterY - 6);
    ctx.lineTo(120, FIELD.waterY - 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawAngler(state) {
    const x = ANGLER.x;
    const y = ANGLER.y;
    const casting = state.phase === 'casting';
    const swing = casting ? Math.sin((state.castT / state.castDur) * Math.PI) * 0.35 : 0;
    // Legs.
    ctx.strokeStyle = '#3d2f24';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 52);
    ctx.lineTo(x - 12, y);
    ctx.moveTo(x + 4, y - 52);
    ctx.lineTo(x + 12, y);
    ctx.stroke();
    // Body: a warm flannel shirt.
    ctx.fillStyle = '#a34a3a';
    ctx.beginPath();
    ctx.moveTo(x - 16, y - 52);
    ctx.quadraticCurveTo(x, y - 66, x + 16, y - 52);
    ctx.lineTo(x + 12, y - 96);
    ctx.quadraticCurveTo(x, y - 104, x - 12, y - 96);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 72);
    ctx.lineTo(x + 14, y - 72);
    ctx.moveTo(x - 15, y - 86);
    ctx.lineTo(x + 15, y - 86);
    ctx.stroke();
    // Head and a wide-brim hat.
    ctx.fillStyle = '#e8b98d';
    ctx.beginPath();
    ctx.arc(x + 2, y - 112, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4f33';
    ctx.beginPath();
    ctx.ellipse(x + 2, y - 120, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 8, y - 132, 20, 12);
    // Arms holding the rod, angled up toward the rod tip.
    ctx.strokeStyle = '#a34a3a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 92);
    ctx.quadraticCurveTo(x + 48, y - 96 - swing * 40, ROD_TIP.x - 62, ROD_TIP.y + 26);
    ctx.stroke();
    // The rod.
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 58, y - 74 - swing * 30);
    ctx.lineTo(ROD_TIP.x, ROD_TIP.y);
    ctx.stroke();
    ctx.strokeStyle = '#8a6b45';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 58, y - 74 - swing * 30);
    ctx.lineTo(ROD_TIP.x, ROD_TIP.y);
    ctx.stroke();
  }

  function drawFishShape(f, sp, alpha) {
    const len = 30 + f.size * 26;
    const h = len * 0.42;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir, 1);
    ctx.globalAlpha = alpha;
    // Tail.
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.moveTo(-len / 2 + 4, 0);
    ctx.lineTo(-len / 2 - 12, -h * 0.55);
    ctx.lineTo(-len / 2 - 12, h * 0.55);
    ctx.closePath();
    ctx.fill();
    // Body.
    const body = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    body.addColorStop(0, sp.color);
    body.addColorStop(1, sp.belly);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, len / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dorsal fin.
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.moveTo(-len * 0.1, -h * 0.42);
    ctx.quadraticCurveTo(0, -h * 0.85, len * 0.18, -h * 0.4);
    ctx.closePath();
    ctx.fill();
    // Stripes for the perch, spots for the trout, whiskers for the catfish.
    if (sp.id === 'perch') {
      ctx.strokeStyle = 'rgba(60,40,0,0.5)';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * len * 0.16, -h * 0.4);
        ctx.lineTo(i * len * 0.16, h * 0.4);
        ctx.stroke();
      }
    } else if (sp.id === 'trout') {
      ctx.fillStyle = 'rgba(120,30,60,0.55)';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(-len * 0.25 + i * len * 0.12, -h * 0.1 + (i % 2) * h * 0.2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sp.id === 'catfish') {
      ctx.strokeStyle = 'rgba(20,16,30,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(len / 2 - 2, -3);
      ctx.lineTo(len / 2 + 10, -8);
      ctx.moveTo(len / 2 - 2, 3);
      ctx.lineTo(len / 2 + 10, 8);
      ctx.stroke();
    }
    // Eye.
    ctx.fillStyle = '#10141c';
    ctx.beginPath();
    ctx.arc(len * 0.32, -h * 0.12, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(len * 0.32 + 0.8, -h * 0.12 - 0.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFish(state, fish) {
    for (const f of fish) {
      if (!f.active) continue;
      const sp = SPECIES[f.sp];
      // Deeper fish are dimmer, as if seen through the water.
      const depthAlpha = f.y < 420 ? 0.95 : f.y < 580 ? 0.75 : 0.55;
      drawFishShape(f, sp, depthAlpha);
    }
  }

  function drawLineAndBobber(state) {
    const bob = state.bobber;
    const hooked = state.phase === PHASE_HOOKED;
    const endX = bob.x;
    const endY = bob.y;
    if (state.phase === PHASE_IDLE && !bob.active) {
      // Rod at rest: a short line hangs from the tip.
      ctx.strokeStyle = PALETTE.line;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
      ctx.quadraticCurveTo(ROD_TIP.x + 14, ROD_TIP.y + 34, ROD_TIP.x + 8, ROD_TIP.y + 52);
      ctx.stroke();
      return;
    }
    // The line, sagging when slack, taut when a fish is on.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = hooked ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
    if (hooked) {
      ctx.quadraticCurveTo((ROD_TIP.x + endX) / 2, (ROD_TIP.y + endY) / 2 - 6, endX, endY);
    } else {
      const midX = (ROD_TIP.x + endX) / 2;
      const midY = Math.max(ROD_TIP.y, endY) + 26 + Math.sin(state.anim * 1.4) * 3;
      ctx.quadraticCurveTo(midX, midY, endX, endY);
    }
    ctx.stroke();
    // Ripple rings where the bobber sits.
    if (bob.active) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 2; i += 1) {
        const r = 10 + ((state.anim * 22 + i * 14) % 28);
        ctx.globalAlpha = 0.55 - (r - 10) / 28 * 0.5;
        ctx.beginPath();
        ctx.ellipse(bob.x, FIELD.waterY + 4, r, r * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // The bobber, dipping when a fish nibbles.
      const dip = bob.dip * 7;
      ctx.fillStyle = PALETTE.bobberWhite;
      ctx.beginPath();
      ctx.arc(bob.x, FIELD.waterY + 2 + dip, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.bobberRed;
      ctx.beginPath();
      ctx.arc(bob.x, FIELD.waterY - 1 + dip, 8, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bob.x, FIELD.waterY + 2 + dip, 8, 0, Math.PI * 2);
      ctx.stroke();
      // Bite flash: the bobber plunges and the water erupts.
      if (state.phase === PHASE_BITE) {
        ctx.strokeStyle = 'rgba(255, 233, 168, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bob.x, FIELD.waterY + 2, 16 + Math.sin(state.anim * 20) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawParticles(state, particles) {
    for (const p of particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawCastTarget(state) {
    if (state.phase !== PHASE_IDLE || state.mouseX < 0 || state.dayOver) return;
    const x = Math.min(1240, Math.max(360, state.mouseX));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, FIELD.waterY + 4, 18, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, FIELD.waterY - 12);
    ctx.lineTo(x, FIELD.waterY + 16);
    ctx.stroke();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHUD(state) {
    panel(16, 12, 760, 56);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 22px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DAY  ${fmtClock(state.dayLeft)}`, 34, 42);
    ctx.font = '600 18px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`Coins  ${state.coins}`, 190, 42);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Caught  ${state.catchCount}`, 330, 42);
    ctx.fillStyle = PALETTE.green;
    ctx.fillText(`Day value  ${state.totalValue}`, 452, 42);
    // Bait buttons.
    const baitIds = Object.keys(BAITS);
    baitIds.forEach((id, i) => {
      const bx = 800 + i * 118;
      const active = state.bait === id;
      ctx.fillStyle = active ? PALETTE.gold : 'rgba(255,255,255,0.12)';
      roundRect(ctx, bx, 12, 108, 56, 10);
      ctx.fill();
      ctx.fillStyle = active ? '#241a10' : PALETTE.text;
      ctx.font = '700 15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(`${BAITS[id].key}  ${BAITS[id].name}`, bx + 54, 34);
      ctx.font = '500 11px ' + FONT;
      ctx.fillStyle = active ? '#4a3a20' : PALETTE.muted;
      ctx.fillText(active ? 'selected' : 'bait', bx + 54, 54);
    });
    // Shop button.
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(ctx, 1160, 12, 104, 56, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('Shop  [B]', 1212, 42);
  }

  function drawLog(state) {
    panel(980, 88, 284, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CATCH LOG', 1000, 112);
    ctx.font = '500 13px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('what the day is worth', 1000, 132);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(1000, 146);
    ctx.lineTo(1244, 146);
    ctx.stroke();
    if (state.catches.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '500 14px ' + FONT;
      ctx.fillText('No catches yet.', 1000, 176);
      ctx.fillText('Cast a line and watch', 1000, 200);
      ctx.fillText('the bobber.', 1000, 224);
    } else {
      state.catches.slice(0, 6).forEach((c, i) => {
        const y = 168 + i * 34;
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.arc(1008, y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.text;
        ctx.font = '600 14px ' + FONT;
        ctx.fillText(c.name, 1022, y);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '500 12px ' + FONT;
        ctx.fillText(c.rarity, 1022, y + 13);
        ctx.fillStyle = PALETTE.gold;
        ctx.font = '700 14px ' + FONT;
        ctx.textAlign = 'right';
        ctx.fillText(`+${c.value}`, 1244, y);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = '500 12px ' + FONT;
        ctx.fillText(`${c.weight.toFixed(1)} kg`, 1244, y + 13);
        ctx.textAlign = 'left';
      });
    }
    // The day's worth, summed at the bottom.
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(1000, 356);
    ctx.lineTo(1244, 356);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 15px ' + FONT;
    ctx.fillText('Day total', 1000, 374);
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(`${state.totalValue} coins`, 1244, 374);
    ctx.textAlign = 'left';
  }

  function drawGauge(state, world) {
    const h = state.hooked;
    const f = world.fish[h.fish];
    const def = f ? SPECIES[f.sp] : SPECIES[0];
    const zone = world.safeZone();
    panel(1120, 400, 144, 290);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(def.name, 1192, 424);
    ctx.font = '500 12px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(h.running ? 'It is running!' : 'Hold to reel in', 1192, 444);
    // Tension bar: vertical, green safe band, red danger top.
    const bx = 1152;
    const by = 460;
    const bh = 130;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    roundRect(ctx, bx, by, 22, bh, 6);
    ctx.fill();
    const safeY = by + bh * (1 - zone.high);
    const safeH = bh * (zone.high - zone.low);
    ctx.fillStyle = PALETTE.green;
    ctx.fillRect(bx, safeY, 22, safeH);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(bx, by, 22, bh * (1 - 0.92));
    // Marker.
    const my = by + bh * (1 - h.tension);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(bx - 6, my);
    ctx.lineTo(bx + 28, my);
    ctx.lineTo(bx + 28, my + 8);
    ctx.lineTo(bx - 6, my + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 12px ' + FONT;
    ctx.fillText('TENSION', 1192, by + bh + 16);
    // Distance and stamina bars.
    ctx.font = '600 11px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Line out  ${h.dist.toFixed(0)} m`, 1136, 622);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(1136, 628, 112, 6);
    ctx.fillStyle = '#7fc4d8';
    ctx.fillRect(1136, 628, 112 * (1 - h.dist / 60), 6);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Fish strength', 1136, 648);
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(h.stamina * 100)}%`, 1248, 648);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(1136, 654, 112, 6);
    ctx.fillStyle = PALETTE.red;
    ctx.fillRect(1136, 654, 112 * Math.max(0, h.stamina / 1.7), 6);
    if (h.tension >= 0.92) {
      ctx.fillStyle = PALETTE.red;
      ctx.font = '700 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('TOO TIGHT — LET GO!', 1192, 684);
    } else if (h.tension <= 0.1) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('TOO SLACK — REEL!', 1192, 684);
    }
    ctx.textAlign = 'left';
  }

  function drawBanner(state) {
    if (state.banner.t <= 0 || !state.banner.text) return;
    const alpha = Math.min(1, state.banner.t / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    panel(440, 300, 400, 96);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 24px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, 640, 332);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 16px ' + FONT;
    ctx.fillText(state.banner.sub, 640, 364);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawHint(state) {
    let hint = '';
    if (state.dayOver) hint = 'The day is done — press R to fish again.';
    else if (state.phase === PHASE_IDLE) hint = 'Click the water to cast  ·  1 / 2 / 3 choose bait  ·  B shop  ·  P pause';
    else if (state.phase === 'casting') hint = 'Casting…';
    else if (state.phase === PHASE_WAITING) hint = 'Waiting… a nibble is not a bite — wait for the plunge!  ·  R reel in';
    else if (state.phase === PHASE_BITE) hint = 'BITE! Click or press SPACE now!';
    else if (state.phase === PHASE_HOOKED) hint = 'Hold SPACE or the mouse to reel — keep the tension in the green!';
    else if (state.phase === PHASE_CAUGHT || state.phase === PHASE_LOST) hint = 'Cast again when you are ready.';
    panel(300, 736, 680, 40);
    ctx.fillStyle = state.phase === PHASE_BITE ? PALETTE.gold : PALETTE.text;
    ctx.font = state.phase === PHASE_BITE ? '700 17px ' + FONT : '600 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(hint, 640, 757);
    ctx.textAlign = 'left';
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10, 16, 30, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 150, 600, 470);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '800 64px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('TIDECALL', 640, 236);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 20px ' + FONT;
    ctx.fillText('A dawn fishing game on a quiet lake', 640, 276);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(420, 300);
    ctx.lineTo(860, 300);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '500 17px ' + FONT;
    ctx.fillText('Click the water to cast. When the bobber plunges,', 640, 336);
    ctx.fillText('click or press Space to hook the fish.', 640, 362);
    ctx.fillText('Hold Space or the mouse to reel — keep the tension', 640, 388);
    ctx.fillText('in the green. Too tight snaps the line, too slack', 640, 414);
    ctx.fillText('lets the fish go. You have until dusk: 5:00.', 640, 440);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 15px ' + FONT;
    ctx.fillText('1 / 2 / 3 bait  ·  B dockside shop  ·  P pause', 640, 486);
    if (best > 0) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '700 16px ' + FONT;
      ctx.fillText(`Best day so far: ${best} coins`, 640, 522);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '700 20px ' + FONT;
    ctx.fillText('Click or press Space to begin', 640, 580);
    ctx.textAlign = 'left';
  }

  function drawShop(state) {
    ctx.fillStyle = 'rgba(8, 12, 22, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const L = SHOP_LAYOUT;
    panel(L.x, L.y, L.w, L.h);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 28px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('DOCKSIDE SHOP', L.x + 32, L.y + 48);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 18px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(`Your coins: ${state.coins}`, L.x + L.w - 32, L.y + 48);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 14px ' + FONT;
    ctx.fillText('Click an item to buy it. Upgrades last for the rest of the day.', L.x + 32, L.y + 76);
    SHOP_ITEMS.forEach((item, i) => {
      const y = L.rowY + i * (L.rowH + L.rowGap);
      const owned = state.upgrades[item.id];
      const afford = state.coins >= item.price;
      ctx.fillStyle = owned ? 'rgba(94, 201, 138, 0.16)' : afford ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.04)';
      roundRect(ctx, L.x + 24, y, L.w - 48, L.rowH, 10);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = '700 19px ' + FONT;
      ctx.fillText(item.name, L.x + 44, y + 30);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '500 14px ' + FONT;
      ctx.fillText(item.desc, L.x + 44, y + 58);
      ctx.font = '700 18px ' + FONT;
      ctx.textAlign = 'right';
      if (owned) {
        ctx.fillStyle = PALETTE.green;
        ctx.fillText('OWNED', L.x + L.w - 44, y + 44);
      } else {
        ctx.fillStyle = afford ? PALETTE.gold : PALETTE.muted;
        ctx.fillText(`${item.price} coins`, L.x + L.w - 44, y + 44);
      }
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '500 15px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('B or Esc to close — the fish will wait.', 640, L.y + L.h - 24);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 12, 22, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '800 44px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 380);
    ctx.font = '600 18px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or click to keep fishing', 640, 420);
    ctx.textAlign = 'left';
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(8, 12, 22, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(390, 130, 500, 500);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '800 34px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('THE DAY IS DONE', 640, 196);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 18px ' + FONT;
    ctx.fillText('Dusk settles over the lake.', 640, 232);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(450, 256);
    ctx.lineTo(830, 256);
    ctx.stroke();
    const rows = [
      ['Fish caught', `${state.catchCount}`],
      ['Day’s value', `${state.totalValue} coins`],
      ['Biggest catch', state.biggest ? `${state.biggest.name} — ${state.biggest.weight.toFixed(1)} kg` : '—'],
      ['Best day', `${best} coins`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 300 + i * 44;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '500 17px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(label, 450, y);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '700 17px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(value, 830, y);
    });
    ctx.textAlign = 'left';
    if (state.catches.length > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '500 15px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(`Best of the day: ${state.catches[0].name} (+${state.catches[0].value})`, 640, 500);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '700 19px ' + FONT;
    ctx.fillText('Press R to fish another day', 640, 560);
    ctx.textAlign = 'left';
  }

  /** Paint the world under `screen`, with `best` the best day's total. */
  function draw(world, screen, best) {
    const state = world.state;
    fit();
    ctx.fillStyle = '#0a1420';
    ctx.fillRect(-40, -40, FIELD.width + 80, FIELD.height + 80);
    drawSky(state);
    drawWater(state);
    drawFish(state, world.fish);
    drawDock(state);
    drawAngler(state);
    drawLineAndBobber(state);
    drawParticles(state, world.particles);
    drawCastTarget(state);
    if (screen !== SCREEN_TITLE) {
      drawHUD(state);
      drawLog(state);
      if (state.phase === PHASE_HOOKED) drawGauge(state, world);
      drawBanner(state);
      drawHint(state);
    }
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_SHOP) drawShop(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, best);
  }

  /** Convert a client (CSS-pixel) point on the canvas to logical field coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
  }

  return { draw, toLogical };
}
