// particles.js — the juice: wood chips, stone shards, pickup sparkles,
// campfire embers, rain. Small, cheap, and everywhere a hit should read.

export class Particles {
  constructor() {
    this.list = [];
    this.drops = [];
  }

  burst(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * (speed || 120);
      this.list.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 40,
        life: 0.45 + Math.random() * 0.35,
        max: 0.8,
        size: 2 + Math.random() * 3.5,
        color,
        grav: 320,
      });
    }
    if (this.list.length > 420) this.list.splice(0, this.list.length - 420);
  }

  // Rain: streaks fall across the screen while it rains.
  // Drops live in screen space (the camera never pans the weather).
  rain(cam, dt) {
    for (let i = 0; i < 3; i++) {
      this.drops.push({
        x: Math.random() * 1280,
        y: -20,
        vx: -60,
        vy: 620 + Math.random() * 160,
        life: 1.4,
      });
    }
  }

  update(dt) {
    for (const p of this.list) {
      p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
    for (const d of this.drops) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;
    }
    this.drops = this.drops.filter((d) => d.life > 0);
    if (this.drops.length > 500) this.drops.splice(0, this.drops.length - 500);
  }

  draw(ctx, cam) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawRain(ctx) {
    ctx.strokeStyle = "rgba(180, 205, 255, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of this.drops) {
      const x = d.x, y = d.y;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 16);
    }
    ctx.stroke();
  }
}
