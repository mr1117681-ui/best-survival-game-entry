// player.js — the lone forager: movement, the axe swing, gathering,
// eating. The player is drawn in code: teal cloak, straw hat, little axe.
import { VIEW_W, VIEW_H } from "./main.js";

const SPEED = 235;

export class Player {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.r = 16;
    this.hp = 100;
    this.hunger = 100;
    this.inv = { wood: 0, stone: 0, berries: 0, meat: 0, roast: 0 };
    this.faceX = 0; this.faceY = 1; // facing down at the start
    this.moving = false;
    this.walkT = 0;
    this.swingT = 0; // seconds left of the current axe swing
    this.swingCd = 0;
    this.swingAng = 0;
    this.hurtT = 0;
    this.eatT = 0;
  }

  get swingActive() { return this.swingT > 0; }

  update(dt, input, world, game) {
    let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    this.moving = dx !== 0 || dy !== 0;
    if (this.moving) {
      const len = Math.hypot(dx, dy);
      dx /= len; dy /= len;
      this.faceX = dx; this.faceY = dy;
      this.walkT += dt * 11;
      const nx = this.x + dx * SPEED * dt;
      const ny = this.y + dy * SPEED * dt;
      if (!world.blockedAt(nx, this.y, this.r)) this.x = nx;
      if (!world.blockedAt(this.x, ny, this.r)) this.y = ny;
    }
    if (this.swingCd > 0) this.swingCd -= dt;
    if (this.swingT > 0) this.swingT -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.eatT > 0) this.eatT -= dt;
    // Keep the forager on the island.
    this.x = Math.max(70, Math.min(world.w - 70, this.x));
    this.y = Math.max(70, Math.min(world.h - 70, this.y));
  }

  // Mouse click: chop, mine or pick toward the cursor; otherwise swing air.
  useToward(game, tx, ty) {
    if (this.swingCd > 0) return;
    this.swingAng = Math.atan2(ty - this.y, tx - this.x);
    this.faceX = Math.cos(this.swingAng);
    this.faceY = Math.sin(this.swingAng);
    this.swingT = 0.22;
    this.swingCd = 0.32;
    const target = game.world.gatherableNear(this.x, this.y, tx, ty, 96);
    if (target) {
      game.sfx.chop();
      if (target.kind === "tree") this.hitTree(game, target.obj);
      else if (target.kind === "rock") this.hitRock(game, target.obj);
      else this.pickBush(game, target.obj);
    } else {
      game.sfx.swing();
      game.wolves.tryHit(this.x, this.y, this.swingAng, game);
    }
  }

  // Space bar: a plain axe swing for fighting wolves.
  swing(game) {
    if (this.swingCd > 0) return;
    this.swingAng = Math.atan2(this.faceY, this.faceX);
    this.swingT = 0.22;
    this.swingCd = 0.32;
    game.sfx.swing();
    game.wolves.tryHit(this.x, this.y, this.swingAng, game);
  }

  hitTree(game, tree) {
    tree.hp -= 1;
    tree.shake = 1;
    const gx = tree.x + (Math.random() - 0.5) * 30, gy = tree.y - 10;
    game.particles.burst(gx, gy, 10, "#8a6a3d", 150);
    game.particles.burst(gx, gy, 6, "#4a8034", 110);
    game.shake = Math.max(game.shake, 3);
    if (tree.hp <= 0) {
      game.world.trees.splice(game.world.trees.indexOf(tree), 1);
      this.inv.wood += 3;
      game.sfx.pickup();
      game.particles.burst(tree.x, tree.y - 20, 16, "#c9a35c", 190);
      game.setHint("Chopped a tree: +3 wood.");
    }
  }

  hitRock(game, rock) {
    rock.hp -= 1;
    rock.shake = 1;
    game.particles.burst(rock.x, rock.y - 8, 10, "#9aa0a8", 170);
    game.shake = Math.max(game.shake, 3);
    if (rock.hp <= 0) {
      game.world.rocks.splice(game.world.rocks.indexOf(rock), 1);
      this.inv.stone += 3;
      game.sfx.pickup();
      game.particles.burst(rock.x, rock.y - 10, 14, "#c8ccd2", 180);
      game.setHint("Mined a rock: +3 stone.");
    }
  }

  pickBush(game, bush) {
    const got = bush.berries;
    bush.berries = 0;
    bush.regrow = 0;
    this.inv.berries += got;
    game.sfx.pickup();
    game.particles.burst(bush.x, bush.y - 8, 10, "#d93a4e", 130);
    game.setHint("Picked " + got + " berries — press E to eat.");
  }

  eat(game) {
    if (this.hunger >= 100 && this.inv.roast === 0 && this.inv.berries === 0 && this.inv.meat === 0) {
      game.setHint("Nothing to eat — pick berries from a bush.");
      return;
    }
    // Roast first (best food), then berries, then raw meat.
    if (this.inv.roast > 0) {
      this.inv.roast -= 1;
      this.hunger = Math.min(100, this.hunger + 45);
      this.hp = Math.min(100, this.hp + 6);
      game.setHint("Ate roast meat: +45 food, +6 health.");
    } else if (this.inv.berries > 0) {
      this.inv.berries -= 1;
      this.hunger = Math.min(100, this.hunger + 18);
      game.setHint("Ate berries: +18 food.");
    } else if (this.inv.meat > 0) {
      this.inv.meat -= 1;
      this.hunger = Math.min(100, this.hunger + 8);
      game.setHint("Ate raw meat: +8 food. Cook it by a fire for much more.");
    } else {
      game.setHint("Already full.");
      return;
    }
    this.eatT = 0.5;
    game.sfx.eat();
    game.particles.burst(this.x, this.y - 18, 8, "#ff8fb0", 90);
  }

  hurt(amount, game) {
    if (this.hurtT > 0) return;
    this.hp -= amount;
    this.hurtT = 0.8;
    game.flash = 1;
    game.shake = Math.max(game.shake, 7);
    game.sfx.hurt();
    game.particles.burst(this.x, this.y - 10, 10, "#c22a2a", 160);
  }

  draw(ctx, cam, game) {
    const px = this.x - cam.x, py = this.y - cam.y;
    if (px < -60 || px > VIEW_W + 60 || py < -60 || py > VIEW_H + 60) return;
    const bob = this.moving ? Math.sin(this.walkT) * 2.2 : Math.sin(game.elapsed * 2) * 0.8;
    const hurtFlash = this.hurtT > 0 && Math.floor(this.hurtT * 12) % 2 === 0;
    ctx.save();
    ctx.translate(px, py);
    // Soft shadow.
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.ellipse(0, 14, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Cloak body.
    ctx.fillStyle = hurtFlash ? "#e8e8e8" : "#2e7f7a";
    ctx.beginPath();
    ctx.moveTo(-11, 12);
    ctx.quadraticCurveTo(-14, -4, -8, -10);
    ctx.lineTo(8, -10);
    ctx.quadraticCurveTo(14, -4, 11, 12);
    ctx.quadraticCurveTo(0, 16, -11, 12);
    ctx.closePath(); ctx.fill();
    // Belt + satchel.
    ctx.fillStyle = "#5a3d1e";
    ctx.fillRect(-11, 2, 22, 4);
    ctx.fillStyle = "#c9a35c";
    ctx.fillRect(6, 4, 7, 8);
    // Head + straw hat.
    ctx.fillStyle = hurtFlash ? "#ffffff" : "#f2c79b";
    ctx.beginPath(); ctx.arc(0, -16 + bob * 0.3, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e8c96a";
    ctx.beginPath(); ctx.ellipse(0, -20 + bob * 0.3, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -22 + bob * 0.3, 7, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#b08d3e";
    ctx.fillRect(-7, -23 + bob * 0.3, 14, 2.4);
    // Eyes look toward the cursor / facing.
    ctx.fillStyle = "#222";
    ctx.beginPath(); ctx.arc(this.faceX * 3 - 3, -16 + bob * 0.3 + this.faceY * 2, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(this.faceX * 3 + 3, -16 + bob * 0.3 + this.faceY * 2, 1.6, 0, Math.PI * 2); ctx.fill();
    // The axe: rests on the shoulder, sweeps in an arc while swinging.
    const restAng = Math.atan2(this.faceY, this.faceX) + 0.9;
    let axeAng = restAng;
    if (this.swingT > 0) {
      const p = 1 - this.swingT / 0.22; // 0..1 through the swing
      axeAng = this.swingAng - 1.5 + p * 3.0;
    }
    const hx = Math.cos(axeAng) * 20, hy = Math.sin(axeAng) * 20 - 4;
    ctx.strokeStyle = "#6b4a2b";
    ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = "#c8ccd2";
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx + Math.cos(axeAng + 1.2) * 12, hy + Math.sin(axeAng + 1.2) * 12);
    ctx.lineTo(hx + Math.cos(axeAng + 2.4) * 10, hy + Math.sin(axeAng + 2.4) * 10);
    ctx.closePath(); ctx.fill();
    // Swing arc flash so hits read instantly.
    if (this.swingT > 0.12) {
      ctx.strokeStyle = "rgba(255,255,255," + (this.swingT * 2.4).toFixed(2) + ")";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -4, 52, this.swingAng - 1.3, this.swingAng + 0.6); ctx.stroke();
    }
    // Eating hearts.
    if (this.eatT > 0) {
      ctx.fillStyle = "#ff6b8a";
      ctx.font = "bold 16px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("♥", 0, -34 - (0.5 - this.eatT) * 24);
    }
    ctx.restore();
    // Aim tick at the mouse so clicks feel precise.
    const mx = game.mouse.x, my = game.mouse.y;
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 13, my); ctx.lineTo(mx - 6, my);
    ctx.moveTo(mx + 6, my); ctx.lineTo(mx + 13, my);
    ctx.moveTo(mx, my - 13); ctx.lineTo(mx, my - 6);
    ctx.moveTo(mx, my + 6); ctx.lineTo(mx, my + 13);
    ctx.stroke();
  }
}
