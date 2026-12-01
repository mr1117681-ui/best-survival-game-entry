// enemies.js — the shadow wolves: they come with the night, chase the
// forager, shy away from campfire light, and cannot pass wooden walls.
// Own code, drawn with canvas paths only.

function rand(a, b) { return a + Math.random() * (b - a); }

class Wolf {
  constructor(x, y, day) {
    this.x = x; this.y = y;
    this.r = 17;
    this.hp = 3;
    this.maxHp = 3;
    this.speed = 132 + Math.min(46, day * 7) + rand(-8, 8);
    this.biteCd = 0;
    this.hurtT = 0;
    this.walkT = rand(0, 6);
    this.howlT = rand(2, 6);
    this.state = "hunt"; // hunt | circle (kept out by firelight) | dying
    this.dieT = 0;
    this.facing = -1;
  }
}

export class WolfPack {
  constructor(world) {
    this.world = world;
    this.list = [];
    this.spawnT = 0;
    this.maxAtOnce = 4;
  }

  // How many wolves the night may hold, growing with each day survived.
  nightCap(day) { return Math.min(2 + Math.floor(day / 2), 7); }

  spawnBurst(player, n, day) {
    for (let i = 0; i < n; i++) this.spawnOne(player, day);
  }

  spawnOne(player, day) {
    // Appear at the island's edge, out of the player's sight if possible.
    const a = rand(0, Math.PI * 2);
    const x = this.world.w / 2 + Math.cos(a) * (this.world.w / 2 - 120);
    const y = this.world.h / 2 + Math.sin(a) * (this.world.h / 2 - 120);
    this.list.push(new Wolf(x, y, day));
  }

  update(dt, game) {
    const player = game.player;
    if (game.isNight && game.state === "playing") {
      this.spawnT -= dt;
      const cap = this.nightCap(game.day);
      if (this.spawnT <= 0 && this.list.length < Math.min(cap, this.maxAtOnce)) {
        this.spawnOne(player, game.day);
        this.spawnT = rand(7, 13);
      }
    }
    for (const w of this.list) {
      if (w.state === "dying") {
        w.dieT -= dt;
        continue;
      }
      w.walkT += dt * 10;
      if (w.biteCd > 0) w.biteCd -= dt;
      if (w.hurtT > 0) w.hurtT -= dt;
      w.howlT -= dt;
      if (w.howlT <= 0) {
        w.howlT = rand(6, 14);
        if (game.isNight && Math.hypot(w.x - player.x, w.y - player.y) < 500) game.sfx.howl();
      }
      const dx = player.x - w.x, dy = player.y - w.y;
      const dist = Math.hypot(dx, dy) || 1;
      w.facing = dx >= 0 ? 1 : -1;
      // Firelight holds them: they circle just outside the glow.
      let fireNear = null;
      for (const f of this.world.fires) {
        if (Math.hypot(f.x - w.x, f.y - w.y) < 150) { fireNear = f; break; }
      }
      let mx = 0, my = 0;
      if (fireNear && dist > 120) {
        // Circle the fire at a wary distance instead of charging in.
        const fx = w.x - fireNear.x, fy = w.y - fireNear.y;
        const fd = Math.hypot(fx, fy) || 1;
        const tang = Math.atan2(fy, fx) + 0.9;
        mx = Math.cos(tang) * 0.8 + (fx / fd) * 0.4;
        my = Math.sin(tang) * 0.8 + (fy / fd) * 0.4;
        w.state = "circle";
      } else if (dist < 200 && fireNear) {
        // Too close to the flames: back off.
        mx = -dx / dist; my = -dy / dist;
        w.state = "circle";
      } else {
        w.state = "hunt";
        mx = dx / dist; my = dy / dist;
      }
      const sp = w.state === "circle" ? w.speed * 0.7 : w.speed;
      const nx = w.x + mx * sp * dt;
      const ny = w.y + my * sp * dt;
      if (!this.world.blockedAt(nx, w.y, w.r)) w.x = nx;
      if (!this.world.blockedAt(w.x, ny, w.r)) w.y = ny;
      // Bite when close.
      if (dist < 34 && w.biteCd <= 0 && player.hurtT <= 0) {
        player.hurt(10, game);
        w.biteCd = 1.1;
      }
      // A wolf that gnaws a wall instead of the player.
      for (const wl of this.world.walls) {
        if (Math.abs(w.x - wl.x) < 40 && Math.abs(w.y - wl.y) < 24 && w.biteCd <= 0) {
          wl.hp -= 6;
          w.biteCd = 1.2;
          game.particles.burst(wl.x, wl.y - 8, 6, "#8a6a3d", 120);
          if (wl.hp <= 0) {
            this.world.walls.splice(this.world.walls.indexOf(wl), 1);
            game.setHint("A wolf smashed through your wall!");
          }
          break;
        }
      }
      // Dawn sends the pack back to the dark treeline.
      if (!game.isNight) {
        w.state = "dying";
        w.dieT = 0.6;
        game.particles.burst(w.x, w.y, 12, "#5a5f7a", 120);
      }
    }
    this.list = this.list.filter((w) => !(w.state === "dying" && w.dieT <= 0));
  }

  // The axe swing: anything in the arc in front of the player takes a hit.
  tryHit(px, py, ang, game) {
    let hitAny = false;
    for (const w of this.list) {
      if (w.state === "dying") continue;
      const d = Math.hypot(w.x - px, w.y - py);
      if (d > 78) continue;
      let diff = Math.abs(Math.atan2(w.y - py, w.x - px) - ang);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff > 1.0) continue;
      hitAny = true;
      w.hp -= 1;
      w.hurtT = 0.35;
      const kb = 26;
      w.x += Math.cos(ang) * kb;
      w.y += Math.sin(ang) * kb;
      game.particles.burst(w.x, w.y - 8, 10, "#ffd23e", 190);
      game.shake = Math.max(game.shake, 4);
      if (w.hp <= 0) {
        w.state = "dying";
        w.dieT = 0.5;
        game.wolvesDefeated += 1;
        game.player.inv.meat += 1;
        game.sfx.wolfDie();
        game.particles.burst(w.x, w.y, 18, "#8a8fa8", 200);
        game.setHint("Wolf down! +1 meat — cook it by the fire.");
      } else {
        game.sfx.hit();
      }
    }
    return hitAny;
  }

  draw(ctx, cam, light) {
    for (const w of this.list) {
      const px = w.x - cam.x, py = w.y - cam.y;
      const onScreen = px > -60 && px < 1280 + 60 && py > -60 && py < 720 + 60;
      // Off-screen wolves get a red warning tick at the screen edge,
      // so the camera shows danger before it arrives.
      if (!onScreen) {
        const cx = Math.max(24, Math.min(1280 - 24, px));
        const cy = Math.max(24, Math.min(720 - 24, py));
        const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 180);
        ctx.fillStyle = "rgba(220, 50, 40," + pulse.toFixed(2) + ")";
        ctx.beginPath();
        ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 8, cy + 6); ctx.lineTo(cx - 8, cy + 6);
        ctx.closePath(); ctx.fill();
        ctx.font = "bold 15px Trebuchet MS, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("!", cx, cy + 4);
        continue;
      }
      const bob = Math.sin(w.walkT) * 2;
      const fading = w.state === "dying";
      ctx.save();
      ctx.globalAlpha = fading ? Math.max(0, w.dieT / 0.6) : 1;
      ctx.translate(px, py);
      // Shadow.
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.beginPath(); ctx.ellipse(0, 12, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
      const body = w.hurtT > 0 ? "#c9cede" : "#3a3f52";
      const darkFur = w.hurtT > 0 ? "#aab0c4" : "#2b2f40";
      // Tail.
      ctx.strokeStyle = darkFur;
      ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-w.facing * 18, -2);
      ctx.quadraticCurveTo(-w.facing * 30, -8 + bob, -w.facing * 26, -16 + bob);
      ctx.stroke();
      // Body.
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.ellipse(0, -2 + bob * 0.4, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
      // Legs.
      ctx.strokeStyle = darkFur;
      ctx.lineWidth = 5;
      const lp = Math.sin(w.walkT) * 4;
      ctx.beginPath(); ctx.moveTo(-10, 6); ctx.lineTo(-10 + lp, 14); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(10 - lp, 14); ctx.stroke();
      // Head with snout and ears.
      const hx = w.facing * 22;
      ctx.fillStyle = body;
      ctx.beginPath(); ctx.arc(hx, -10 + bob * 0.4, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = darkFur;
      ctx.beginPath(); ctx.moveTo(hx - 6, -18 + bob * 0.4); ctx.lineTo(hx - 9, -28 + bob * 0.4); ctx.lineTo(hx - 1, -20 + bob * 0.4); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(hx + 4, -19 + bob * 0.4); ctx.lineTo(hx + 8, -28 + bob * 0.4); ctx.lineTo(hx + 10, -18 + bob * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = darkFur;
      ctx.beginPath(); ctx.ellipse(hx + w.facing * 10, -8 + bob * 0.4, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
      // Glowing eyes — the thing you see first in the dark.
      const eyeGlow = 0.75 + 0.25 * Math.sin(Date.now() / 150 + w.x);
      ctx.fillStyle = "rgba(255, 214, 90," + eyeGlow.toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(hx + w.facing * 3, -12 + bob * 0.4, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + w.facing * 3, -6 + bob * 0.4, 2.0, 0, Math.PI * 2); ctx.fill();
      // Health pips above a hurt wolf.
      if (w.hp < w.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,0.5)";
        ctx.fillRect(-14, -38, 28, 5);
        ctx.fillStyle = "#e84a3a";
        ctx.fillRect(-14, -38, 28 * (w.hp / w.maxHp), 5);
      }
      ctx.restore();
    }
  }
}
