// crafting.js — building and cooking: campfires that hold the night back,
// wooden walls that hold the wolves back, and meat roasting by the fire.
// Gathering feeds crafting; crafting answers the danger.

export const FIRE_COST = { wood: 3, stone: 2 };
export const WALL_COST = { wood: 2 };
export const FIRE_LIGHT_RADIUS = 190;
export const FIRE_SAFE_RADIUS = 150;
export const WALL_MAX_HP = 40;

export function canAfford(inv, cost) {
  for (const k of Object.keys(cost)) if ((inv[k] || 0) < cost[k]) return false;
  return true;
}
function pay(inv, cost) {
  for (const k of Object.keys(cost)) inv[k] -= cost[k];
}

// A campfire needs open grass near the player, not in the water.
export function tryBuildFire(player, world, particles, free) {
  if (!free && !canAfford(player.inv, FIRE_COST)) return false;
  if (world.fires.length >= 4) return false;
  const x = player.x + player.faceX * 64;
  const y = player.y + player.faceY * 64;
  if (world.inWater(x, y)) return false;
  if (world.fires.some((f) => Math.hypot(f.x - x, f.y - y) < 90)) return false;
  if (!free) pay(player.inv, FIRE_COST);
  world.fires.push({ x, y, t: 0 });
  if (particles) {
    particles.burst(x, y - 10, 18, "#ff9d2e", 170);
    particles.burst(x, y - 10, 10, "#ffe08a", 120);
  }
  return true;
}

// A wall goes where the mouse points, if it is close, on grass, and clear.
export function tryBuildWall(player, world, tx, ty, particles, free) {
  if (!free && !canAfford(player.inv, WALL_COST)) return false;
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d > 110 || d < 20) return false;
  const x = player.x + (dx / d) * 72;
  const y = player.y + (dy / d) * 72;
  if (world.inWater(x, y)) return false;
  if (world.walls.some((w) => Math.hypot(w.x - x, w.y - y) < 62)) return false;
  if (world.fires.some((f) => Math.hypot(f.x - x, f.y - y) < 60)) return false;
  if (Math.hypot(x - player.x, y - player.y) < 40) return false;
  if (!free) pay(player.inv, WALL_COST);
  world.walls.push({ x, y, hp: WALL_MAX_HP, maxHp: WALL_MAX_HP });
  if (particles) particles.burst(x, y - 8, 10, "#a37c46", 130);
  return true;
}

// Warmth of the nearest fire at a point: 0 outside the glow, 1 beside it.
export function fireGlowAt(x, y, world) {
  let best = 0;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < FIRE_LIGHT_RADIUS) best = Math.max(best, 1 - d / FIRE_LIGHT_RADIUS);
  }
  return best;
}

// Raw meat left near a lit campfire slowly roasts into a hearty meal.
// One resource (meat from a risk) becomes another (food that saves health).
export function cookNearFire(dt, player, world, particles) {
  if (player.inv.meat <= 0) return;
  let nearFire = null;
  for (const f of world.fires) {
    if (Math.hypot(f.x - player.x, f.y - player.y) < 130) { nearFire = f; break; }
  }
  if (!nearFire) return;
  player._cookT = (player._cookT || 0) + dt;
  if (Math.random() < dt * 6) {
    particles.burst(nearFire.x + (Math.random() - 0.5) * 20, nearFire.y - 14, 1, "#ffb347", 60);
  }
  if (player._cookT >= 3) {
    player._cookT = 0;
    player.inv.meat -= 1;
    player.inv.roast += 1;
    particles.burst(player.x, player.y - 20, 12, "#ffb347", 140);
  }
}
