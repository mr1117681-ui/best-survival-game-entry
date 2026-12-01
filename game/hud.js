// hud.js — everything the player reads: health and hunger bars, the day
// dial, the inventory, hints, and the title / pause / game-over screens.
// Drawn in the same hand-drawn canvas art as the world.

import { VIEW_W, VIEW_H } from "./main.js";

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(16, 28, 16, 0.72)";
  ctx.strokeStyle = "rgba(240, 224, 170, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, Math.max(4, (w - 4) * frac), h - 4, (h - 4) / 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 15px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(icon + " " + label, x + 10, y + h / 2 + 5);
}

export function drawHUD(ctx, game) {
  const p = game.player;
  const lowHp = p.hp < 30;
  const lowFood = p.hunger < 25;
  // Top-left: vitals.
  panel(ctx, 14, 12, 250, 84);
  const pulse = (lowHp || lowFood) ? 0.75 + 0.25 * Math.sin(game.elapsed * 6) : 1;
  ctx.save();
  ctx.globalAlpha = pulse;
  bar(ctx, 26, 22, 226, 26, p.hp / 100, lowHp ? "#e84a3a" : "#d94a4a", Math.ceil(p.hp) + " / 100", "♥");
  bar(ctx, 26, 56, 226, 26, p.hunger / 100, lowFood ? "#e8a33a" : "#e8b23a", Math.ceil(p.hunger) + " / 100", "🍗");
  ctx.restore();
  // Top-center: day counter and the sun/moon dial.
  panel(ctx, VIEW_W / 2 - 130, 12, 260, 84);
  // Dial on the left: a sun that arcs across by day, a moon by night.
  const cx = VIEW_W / 2 - 88, cy = 54;
  ctx.strokeStyle = "rgba(243, 233, 200, 0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 22, Math.PI, 0); ctx.stroke();
  const ang = Math.PI + game.dayTime * Math.PI;
  const ox = cx + Math.cos(ang) * 22, oy = cy + Math.sin(ang) * 22;
  if (game.isNight) {
    ctx.fillStyle = "#f2ead0";
    ctx.beginPath(); ctx.arc(ox, oy, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(16, 28, 16, 0.85)";
    ctx.beginPath(); ctx.arc(ox + 3, oy - 2, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = "#ffd94a";
    ctx.beginPath(); ctx.arc(ox, oy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffd94a";
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * 12, oy + Math.sin(a) * 12);
      ctx.lineTo(ox + Math.cos(a) * 16, oy + Math.sin(a) * 16);
      ctx.stroke();
    }
  }
  ctx.fillStyle = "#f3e9c8";
  ctx.font = "bold 24px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Day " + game.day, VIEW_W / 2 - 52, 46);
  ctx.fillStyle = game.isNight ? "#c9b8ff" : "#ffe9a8";
  ctx.font = "bold 14px Trebuchet MS, sans-serif";
  ctx.fillText(game.isNight ? "☾ Night — wolves hunt" : (game.isDusk ? "Dusk — get to the fire" : "☀ Daytime — gather!"), VIEW_W / 2 - 52, 70);
  // Top-right: inventory — wood, stone, berries, meat, roast.
  const items = [
    { k: "wood", icon: "🪵", n: p.inv.wood },
    { k: "stone", icon: "🪨", n: p.inv.stone },
    { k: "berries", icon: "🫐", n: p.inv.berries },
    { k: "meat", icon: "🍖", n: p.inv.meat },
    { k: "roast", icon: "🍗", n: p.inv.roast },
  ];
  const iw = 58, gap = 8;
  const ix = VIEW_W - 14 - items.length * (iw + gap) + gap;
  items.forEach((it, i) => {
    const x = ix + i * (iw + gap);
    panel(ctx, x, 12, iw, 84);
    ctx.fillStyle = "#fff";
    ctx.font = "26px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(it.icon, x + iw / 2, 46);
    ctx.font = "bold 20px Trebuchet MS, sans-serif";
    ctx.fillText(String(it.n), x + iw / 2, 76);
  });
  // Bottom-center: contextual hint.
  if (game.hintT > 0 && game.hint) {
    ctx.font = "16px Trebuchet MS, sans-serif";
    const w2 = ctx.measureText(game.hint).width + 36;
    ctx.fillStyle = "rgba(16, 28, 16, 0.72)";
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - w2 / 2, VIEW_H - 92, w2, 34, 10);
    ctx.fill();
    ctx.fillStyle = "#f3e9c8";
    ctx.textAlign = "center";
    ctx.fillText(game.hint, VIEW_W / 2, VIEW_H - 70);
  }
  // Bottom-left: controls, small and out of the way.
  ctx.fillStyle = "rgba(243, 233, 200, 0.85)";
  ctx.font = "14px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("WASD move · Click chop / mine / fight · E eat · F campfire (3🪵 2🪨) · V wall (2🪵) · P pause · M sound", 16, VIEW_H - 16);
  // Cooking progress ring when meat is roasting.
  if (p._cookT > 0 && p.inv.meat > 0) {
    const px = p.x - game.cam.x, py = p.y - game.cam.y;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(px, py - 34, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#ffb347";
    ctx.beginPath(); ctx.arc(px, py - 34, 13, -Math.PI / 2, -Math.PI / 2 + (p._cookT / 3) * Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "13px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("🍖", px, py - 29);
  }
  // Rain notice.
  if (game.rain > 0) {
    ctx.fillStyle = "rgba(200, 220, 255, 0.9)";
    ctx.font = "bold 15px Trebuchet MS, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("🌧 Rain — the fire burns lower", VIEW_W - 16, 116);
  }
}

function dim(ctx) {
  ctx.fillStyle = "rgba(8, 18, 10, 0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function bigButton(ctx, label, y) {
  ctx.fillStyle = "#e8b23a";
  ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 150, y, 300, 54, 14); ctx.fill();
  ctx.fillStyle = "#2c1f08";
  ctx.font = "bold 22px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, VIEW_W / 2, y + 36);
}

export function drawTitle(ctx, game) {
  dim(ctx);
  ctx.textAlign = "center";
  // Ember glow behind the title.
  const g = ctx.createRadialGradient(VIEW_W / 2, 210, 10, VIEW_W / 2, 210, 330);
  g.addColorStop(0, "rgba(255, 157, 46, 0.30)");
  g.addColorStop(1, "rgba(255, 157, 46, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "#ffb347";
  ctx.font = "bold 84px Trebuchet MS, sans-serif";
  ctx.fillText("🔥 EMBER ISLE", VIEW_W / 2, 220);
  ctx.fillStyle = "#f3e9c8";
  ctx.font = "24px Trebuchet MS, sans-serif";
  ctx.fillText("A lone forager. One small island. Nights full of wolves.", VIEW_W / 2, 268);
  ctx.font = "18px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#d8cba0";
  const lines = [
    "Gather wood, stone and berries by day — chop trees, mine rocks, pick bushes.",
    "Build a campfire (F) to hold the wolves back and roast your meat.",
    "Raise wooden walls (V) where the pack circles. Eat (E) before hunger eats you.",
    "Survive the night. See the dawn. How many days can you last?",
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 322 + i * 30));
  ctx.fillStyle = "#f3e9c8";
  ctx.font = "17px Trebuchet MS, sans-serif";
  ctx.fillText("WASD / arrows — move      Click — chop, mine, fight      Space — axe swing", VIEW_W / 2, 480);
  ctx.fillText("E — eat      F — campfire (3 wood + 2 stone)      V — wall (2 wood)      P — pause", VIEW_W / 2, 508);
  bigButton(ctx, "▶  Click to begin", 548);
  if (game.bestDays > 0) {
    ctx.fillStyle = "#ffd94a";
    ctx.font = "bold 18px Trebuchet MS, sans-serif";
    ctx.fillText("Best run: " + game.bestDays + (game.bestDays === 1 ? " day" : " days"), VIEW_W / 2, 640);
  }
}

export function drawPaused(ctx, game) {
  dim(ctx);
  ctx.fillStyle = "#f3e9c8";
  ctx.font = "bold 56px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Paused", VIEW_W / 2, 320);
  ctx.font = "20px Trebuchet MS, sans-serif";
  ctx.fillText("Press P or Esc to keep surviving — Day " + game.day, VIEW_W / 2, 366);
}

export function drawGameOver(ctx, game) {
  dim(ctx);
  ctx.textAlign = "center";
  ctx.fillStyle = "#e84a3a";
  ctx.font = "bold 64px Trebuchet MS, sans-serif";
  ctx.fillText("The isle keeps your story", VIEW_W / 2, 260);
  ctx.fillStyle = "#f3e9c8";
  ctx.font = "26px Trebuchet MS, sans-serif";
  ctx.fillText("You survived " + game.day + (game.day === 1 ? " day" : " days") + " and drove off " + game.wolvesDefeated + (game.wolvesDefeated === 1 ? " wolf." : " wolves."), VIEW_W / 2, 322);
  ctx.font = "19px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#d8cba0";
  ctx.fillText("The wolves feast tonight — but the dawn will come again.", VIEW_W / 2, 362);
  if (game.bestDays > 0) {
    ctx.fillStyle = "#ffd94a";
    ctx.font = "bold 20px Trebuchet MS, sans-serif";
    ctx.fillText("Best run: " + game.bestDays + (game.bestDays === 1 ? " day" : " days"), VIEW_W / 2, 402);
  }
  bigButton(ctx, "↻  Press R to try again", 470);
}
