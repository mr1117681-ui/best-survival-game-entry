// world.js — Ember Isle itself: terrain, trees, rocks, berry bushes,
// campfires and walls, and everything the island draws.
// Own code, drawn with canvas paths only.
import { VIEW_W, VIEW_H } from "./main.js";

function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export class Tree {
  constructor(x, y, kind) {
    this.x = x; this.y = y; this.kind = kind; // "pine" | "oak"
    this.hp = 3;
    this.shake = 0;
    this.r = kind === "pine" ? 26 : 30;
    this.hue = rand(-8, 8);
  }
}
export class Rock {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.hp = 3;
    this.shake = 0;
    this.r = rand(20, 28);
  }
}
export class Bush {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.berries = 3;
    this.regrow = 0;
    this.r = 24;
  }
}

export function createWorld() {
  const w = new World(2400, 1800);
  w.scatter();
  return w;
}

export class World {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.trees = [];
    this.rocks = [];
    this.bushes = [];
    this.fires = []; // {x, y, t}
    this.walls = []; // {x, y, hp, maxHp}
    this.flowers = [];
    this.grassTufts = [];
    this.clouds = [];
    this.fireflies = [];
    this.spawnX = w / 2;
    this.spawnY = h / 2;
    this.time = 0;
    for (let i = 0; i < 7; i++) {
      this.clouds.push({ x: rand(0, w), y: rand(0, h), s: rand(90, 190), v: rand(6, 14) });
    }
    for (let i = 0; i < 26; i++) {
      this.fireflies.push({ x: rand(0, w), y: rand(0, h), ph: rand(0, 6.28), s: rand(0.6, 1.4) });
    }
  }

  scatter() {
    // Keep the spawn clearing open so the first screen reads cleanly.
    const clear = (x, y) => Math.hypot(x - this.spawnX, y - this.spawnY) < 190;
    for (let i = 0; i < 90; i++) {
      const x = rand(140, this.w - 140), y = rand(140, this.h - 140);
      if (clear(x, y) || this.nearWater(x, y, 90)) continue;
      this.trees.push(new Tree(x, y, Math.random() < 0.55 ? "pine" : "oak"));
    }
    for (let i = 0; i < 42; i++) {
      const x = rand(120, this.w - 120), y = rand(120, this.h - 120);
      if (clear(x, y) || this.nearWater(x, y, 70)) continue;
      this.rocks.push(new Rock(x, y));
    }
    for (let i = 0; i < 26; i++) {
      const x = rand(120, this.w - 120), y = rand(120, this.h - 120);
      if (clear(x, y) || this.nearWater(x, y, 70)) continue;
      this.bushes.push(new Bush(x, y));
    }
    for (let i = 0; i < 160; i++) {
      const x = rand(90, this.w - 90), y = rand(90, this.h - 90);
      if (this.nearWater(x, y, 60)) continue;
      this.flowers.push({ x, y, c: pick(["#e86a8a", "#f2d06b", "#c9a7e8", "#f5f0dc"]), ph: rand(0, 6.28) });
    }
    for (let i = 0; i < 420; i++) {
      const x = rand(80, this.w - 80), y = rand(80, this.h - 80);
      if (this.nearWater(x, y, 55)) continue;
      this.grassTufts.push({ x, y, a: rand(0, 6.28), l: rand(6, 13) });
    }
  }

  // The island is a rounded blob; outside it is deep water.
  nearWater(x, y, margin) {
    const cx = this.w / 2, cy = this.h / 2;
    const nx = (x - cx) / (this.w / 2), ny = (y - cy) / (this.h / 2);
    return Math.hypot(nx, ny) > 1 - margin / 700;
  }
  inWater(x, y) { return this.nearWater(x, y, 26); }

  // Walls and water block movement; fires do not.
  blockedAt(x, y, r) {
    if (this.inWater(x, y)) return true;
    for (const wl of this.walls) {
      if (Math.abs(x - wl.x) < 34 + r && Math.abs(y - wl.y) < 14 + r) return true;
    }
    return false;
  }

  // Nearest gatherable within reach of a swing toward (tx, ty).
  gatherableNear(x, y, tx, ty, range) {
    let best = null, bestD = range;
    const consider = (o, kind) => {
      const d = Math.hypot(o.x - x, o.y - y);
      if (d > bestD) return;
      const ang = Math.atan2(ty - y, tx - x);
      const to = Math.atan2(o.y - y, o.x - x);
      let diff = Math.abs(ang - to);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff < 1.1) { best = { obj: o, kind }; bestD = d; }
    };
    for (const t of this.trees) consider(t, "tree");
    for (const r of this.rocks) consider(r, "rock");
    for (const b of this.bushes) if (b.berries > 0) consider(b, "bush");
    return best;
  }

  update(dt, game) {
    this.time += dt;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x - c.s > this.w) c.x = -c.s;
    }
    for (const t of this.trees) if (t.shake > 0) t.shake = Math.max(0, t.shake - dt * 6);
    for (const r of this.rocks) if (r.shake > 0) r.shake = Math.max(0, r.shake - dt * 6);
    for (const b of this.bushes) {
      if (b.berries < 3) {
        b.regrow += dt;
        if (b.regrow > 45) { b.berries = 3; b.regrow = 0; }
      }
    }
    for (const f of this.fires) f.t += dt;
  }

  draw(ctx, cam, game) {
    const x0 = Math.max(0, cam.x - 80), y0 = Math.max(0, cam.y - 80);
    const x1 = Math.min(this.w, cam.x + VIEW_W + 80), y1 = Math.min(this.h, cam.y + VIEW_H + 80);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    // Deep water everywhere, then the island on top.
    ctx.fillStyle = "#2e6d8a";
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    // Animated wave rings around the shore.
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const p = (this.time * 0.05 + i / 5) % 1;
      ctx.beginPath();
      ctx.ellipse(this.w / 2, this.h / 2, this.w / 2 - 40 + p * 46, this.h / 2 - 40 + p * 46, 0, 0, Math.PI * 2);
      ctx.globalAlpha = 0.35 * (1 - p);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Island ground: sand rim, then grass.
    ctx.fillStyle = "#d9c27a";
    ctx.beginPath(); ctx.ellipse(this.w / 2, this.h / 2, this.w / 2 - 10, this.h / 2 - 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#79a94e";
    ctx.beginPath(); ctx.ellipse(this.w / 2, this.h / 2, this.w / 2 - 78, this.h / 2 - 78, 0, 0, Math.PI * 2); ctx.fill();
    // Mottled grass patches for texture.
    ctx.fillStyle = "rgba(90, 140, 60, 0.35)";
    for (let i = 0; i < 60; i++) {
      const gx = ((i * 379) % this.w), gy = ((i * 613) % this.h);
      ctx.beginPath(); ctx.ellipse(gx, gy, 60 + (i % 5) * 14, 40 + (i % 3) * 12, (i % 7) * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    // Grass tufts and flowers.
    ctx.strokeStyle = "rgba(52, 96, 34, 0.8)";
    ctx.lineWidth = 2;
    for (const g of this.grassTufts) {
      if (g.x < x0 || g.x > x1 || g.y < y0 || g.y > y1) continue;
      // Three blades fanning up from one root, so tufts read as grass.
      ctx.beginPath();
      ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - 4, g.y - g.l);
      ctx.moveTo(g.x, g.y); ctx.lineTo(g.x, g.y - g.l - 2);
      ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + 4, g.y - g.l);
      ctx.stroke();
    }
    for (const f of this.flowers) {
      if (f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) continue;
      ctx.fillStyle = f.c;
      ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff3c4";
      ctx.beginPath(); ctx.arc(f.x, f.y, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    // Soft cloud shadows drifting over the grass.
    ctx.fillStyle = "rgba(20, 40, 20, 0.10)";
    for (const c of this.clouds) {
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.s, c.s * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Berry bushes.
    for (const b of this.bushes) {
      if (b.x < x0 || b.x > x1 || b.y < y0 || b.y > y1) continue;
      ctx.fillStyle = "#3e7a2e";
      ctx.beginPath(); ctx.arc(b.x - 10, b.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x + 10, b.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y - 10, 15, 0, Math.PI * 2); ctx.fill();
      if (b.berries > 0) {
        ctx.fillStyle = "#d93a4e";
        for (let i = 0; i < b.berries; i++) {
          ctx.beginPath(); ctx.arc(b.x - 12 + i * 12, b.y - 4 + (i % 2) * 8, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // Rocks.
    for (const r of this.rocks) {
      if (r.x < x0 || r.x > x1 || r.y < y0 || r.y > y1) continue;
      const s = r.shake > 0 ? Math.sin(this.time * 40) * r.shake * 2 : 0;
      ctx.fillStyle = "#8d9299";
      ctx.beginPath();
      ctx.moveTo(r.x - r.r + s, r.y + r.r * 0.5);
      ctx.lineTo(r.x - r.r * 0.5 + s, r.y - r.r * 0.8);
      ctx.lineTo(r.x + r.r * 0.6 + s, r.y - r.r * 0.7);
      ctx.lineTo(r.x + r.r + s, r.y + r.r * 0.4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.beginPath(); ctx.moveTo(r.x - r.r * 0.5 + s, r.y - r.r * 0.8); ctx.lineTo(r.x + r.r * 0.2 + s, r.y - r.r * 0.75); ctx.lineTo(r.x - r.r * 0.1 + s, r.y - r.r * 0.2); ctx.closePath(); ctx.fill();
      // Cracks show how many hits are left.
      ctx.strokeStyle = "rgba(40,40,44,0.7)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 3 - r.hp; i++) {
        ctx.beginPath(); ctx.moveTo(r.x - 8 + i * 8, r.y - 4); ctx.lineTo(r.x - 4 + i * 8, r.y + 6); ctx.stroke();
      }
    }
    // Trees (trunk + canopy, pine triangles or oak blobs).
    for (const t of this.trees) {
      if (t.x < x0 || t.x > x1 || t.y < y0 || t.y > y1) continue;
      const s = t.shake > 0 ? Math.sin(this.time * 40) * t.shake * 2.5 : 0;
      ctx.fillStyle = "#6b4a2b";
      ctx.fillRect(t.x - 5 + s, t.y - 6, 10, 22);
      if (t.kind === "pine") {
        ctx.fillStyle = "rgb(34," + (96 + t.hue) + ",52)";
        for (let i = 0; i < 3; i++) {
          const wdt = 44 - i * 11, yy = t.y - 8 - i * 20;
          ctx.beginPath();
          ctx.moveTo(t.x - wdt / 2 + s, yy); ctx.lineTo(t.x + s, yy - 30); ctx.lineTo(t.x + wdt / 2 + s, yy);
          ctx.closePath(); ctx.fill();
        }
      } else {
        ctx.fillStyle = "rgb(74," + (128 + t.hue) + ",52)";
        ctx.beginPath(); ctx.arc(t.x - 16 + s, t.y - 18, 20, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(t.x + 16 + s, t.y - 18, 20, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(t.x + s, t.y - 34, 24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.14)";
        ctx.beginPath(); ctx.arc(t.x - 8 + s, t.y - 40, 12, 0, Math.PI * 2); ctx.fill();
      }
      // Chop marks show hits left.
      ctx.strokeStyle = "rgba(40,26,12,0.8)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 3 - t.hp; i++) {
        ctx.beginPath(); ctx.moveTo(t.x - 5 + s, t.y + 2 + i * 5); ctx.lineTo(t.x + 5 + s, t.y + 5 + i * 5); ctx.stroke();
      }
    }
    // Wooden walls.
    for (const wl of this.walls) {
      ctx.fillStyle = "#8a6a3d";
      ctx.fillRect(wl.x - 34, wl.y - 13, 68, 26);
      ctx.fillStyle = "#a37c46";
      for (let i = 0; i < 4; i++) ctx.fillRect(wl.x - 30 + i * 17, wl.y - 13, 3, 26);
      ctx.fillStyle = "#6b4a2b";
      ctx.fillRect(wl.x - 36, wl.y - 15, 6, 30);
      ctx.fillRect(wl.x + 30, wl.y - 15, 6, 30);
      if (wl.hp < wl.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.fillRect(wl.x - 30, wl.y - 22, 60, 5);
        ctx.fillStyle = "#e8b23a";
        ctx.fillRect(wl.x - 30, wl.y - 22, 60 * (wl.hp / wl.maxHp), 5);
      }
    }
    // Campfires: stone ring, logs, flame.
    for (const f of this.fires) {
      const fl = 1 + Math.sin(f.t * 9 + f.x) * 0.18;
      ctx.fillStyle = "#8d9299";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 22, f.y + Math.sin(a) * 12, 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = "#6b4a2b"; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(f.x - 12, f.y + 4); ctx.lineTo(f.x + 12, f.y - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(f.x - 12, f.y - 2); ctx.lineTo(f.x + 12, f.y + 4); ctx.stroke();
      ctx.fillStyle = "#ff9d2e";
      ctx.beginPath();
      ctx.moveTo(f.x - 10 * fl, f.y + 4);
      ctx.quadraticCurveTo(f.x - 6 * fl, f.y - 20 * fl, f.x, f.y - 26 * fl);
      ctx.quadraticCurveTo(f.x + 6 * fl, f.y - 20 * fl, f.x + 10 * fl, f.y + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffe08a";
      ctx.beginPath();
      ctx.moveTo(f.x - 5 * fl, f.y + 4);
      ctx.quadraticCurveTo(f.x, f.y - 12 * fl, f.x + 5 * fl, f.y + 4);
      ctx.closePath(); ctx.fill();
    }
    // Fireflies at night.
    const dark = 1 - game.light;
    if (dark > 0.25) {
      for (const ff of this.fireflies) {
        if (ff.x < x0 || ff.x > x1 || ff.y < y0 || ff.y > y1) continue;
        const tw = 0.5 + 0.5 * Math.sin(this.time * 2.4 + ff.ph);
        ctx.fillStyle = "rgba(190, 255, 120," + (tw * dark * 0.9).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(ff.x + Math.sin(this.time * 0.7 + ff.ph) * 12, ff.y + Math.cos(this.time * 0.5 + ff.ph) * 8, 2.4 * ff.s, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // Warm light pools, drawn over the night tint (screen blend feel).
  drawFireLights(ctx, cam) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const f of this.fires) {
      const px = f.x - cam.x, py = f.y - cam.y;
      const fl = 1 + Math.sin(f.t * 9 + f.x) * 0.12;
      const g = ctx.createRadialGradient(px, py, 10, px, py, 190 * fl);
      g.addColorStop(0, "rgba(255, 176, 66, 0.55)");
      g.addColorStop(0.55, "rgba(255, 140, 40, 0.20)");
      g.addColorStop(1, "rgba(255, 140, 40, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(px - 200, py - 200, 400, 400);
    }
    ctx.restore();
  }
}
