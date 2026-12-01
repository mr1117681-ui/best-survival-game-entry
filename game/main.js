// main.js — Ember Isle bootstrap: game loop, input, camera, day/night clock.
// Own code. No network, no libraries; every system lives in its own file.
import { createWorld } from "./world.js";
import { Player } from "./player.js";
import { WolfPack } from "./enemies.js";
import { tryBuildFire, tryBuildWall, cookNearFire, fireGlowAt } from "./crafting.js";
import { drawHUD, drawTitle, drawPaused, drawGameOver } from "./hud.js";
import { Sfx } from "./audio.js";
import { Particles } from "./particles.js";

export const VIEW_W = 1280;
export const VIEW_H = 720;

// One full day lasts 150 seconds; night is the dark half of the clock.
export const DAY_LENGTH = 150;
export const NIGHT_START = 0.55; // fraction of the day when dusk turns to night
export const NIGHT_END = 0.97;   // fraction when dawn breaks again

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Staging hook for screenshots / testing: ?shot=day|dusk|night|rain|title
// sets time of day, hands the player supplies, and pre-builds a camp.
// It only reads the page's own URL; the game plays identically without it.
const params = new URLSearchParams(location.search);
const shot = params.get("shot") || "";

class Game {
  constructor() {
    this.state = "title"; // title | playing | paused | over
    this.world = createWorld();
    this.player = new Player(this.world.spawnX, this.world.spawnY);
    this.wolves = new WolfPack(this.world);
    this.particles = new Particles();
    this.sfx = new Sfx();
    this.day = 1;
    this.dayTime = 0.12; // 0..1 around the clock; 0 = dawn, 0.25 = noon
    this.elapsed = 0;
    this.wolvesDefeated = 0;
    this.rain = 0; // seconds of rain remaining
    this.nextRainIn = 40 + Math.random() * 40;
    this.cam = { x: 0, y: 0 };
    this.shake = 0;
    this.flash = 0; // red damage flash 0..1
    this.hint = "";
    this.hintT = 0;
    this.bestDays = 0;
    try {
      this.bestDays = Number(localStorage.getItem("ember-isle-best") || 0) || 0;
    } catch (e) { /* storage may be unavailable; the game plays on */ }
    this.keys = {};
    this.mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false };
    this.applyShotStaging();
    this.bindInput();
  }

  // Daylight 0..1: 0 at dawn, 1 near midday, 0 at dusk, a moonlit floor at night.
  get light() {
    const t = this.dayTime;
    if (t >= 0.02 && t <= 0.55) return Math.sin(Math.PI * (t - 0.02) / 0.53);
    if (t > 0.97) return 0.15 * (t - 0.97) / 0.03;
    if (t < 0.02) return 0.15 * (1 - t / 0.02);
    return 0.06; // moonlit night floor
  }
  get isNight() { return this.dayTime > NIGHT_START && this.dayTime < NIGHT_END; }
  get isDusk() { return !this.isNight && this.dayTime > 0.48; }

  applyShotStaging() {
    if (!shot) return;
    this.state = "playing";
    this.player.inv.wood = 14;
    this.player.inv.stone = 9;
    this.player.inv.berries = 6;
    this.player.inv.meat = 2;
    if (shot === "day") {
      this.dayTime = 0.22;
      this.player.x = this.world.spawnX; this.player.y = this.world.spawnY;
      tryBuildFire(this.player, this.world, this.particles, true);
    } else if (shot === "dusk") {
      this.dayTime = 0.47;
      tryBuildFire(this.player, this.world, this.particles, true);
      tryBuildWall(this.player, this.world, this.player.x + 90, this.player.y - 40, this.particles, true);
      tryBuildWall(this.player, this.world, this.player.x + 90, this.player.y + 40, this.particles, true);
    } else if (shot === "night") {
      this.dayTime = 0.78;
      this.player.inv.meat = 1;
      tryBuildFire(this.player, this.world, this.particles, true);
      tryBuildWall(this.player, this.world, this.player.x - 70, this.player.y - 50, this.particles, true);
      this.wolves.spawnBurst(this.player, 3, this.day);
      // Pull the pack in close so the threat is on screen at once.
      this.wolves.list.forEach((w, i) => {
        const a = -0.6 + i * 0.9;
        w.x = this.player.x + Math.cos(a) * 380;
        w.y = this.player.y + Math.sin(a) * 300;
      });
    } else if (shot === "rain") {
      this.dayTime = 0.4;
      this.rain = 999;
      tryBuildFire(this.player, this.world, this.particles, true);
      this.wolves.spawnBurst(this.player, 1, this.day);
      this.wolves.list.forEach((w) => {
        w.x = this.player.x + 360;
        w.y = this.player.y - 180;
      });
    } else if (shot === "title") {
      this.state = "title";
      this.dayTime = 0.2;
    }
  }

  bindInput() {
    addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
      this.keys[e.key.toLowerCase()] = true;
      this.sfx.ensure();
      if (e.key === "p" || e.key === "P" || e.key === "Escape") {
        if (this.state === "playing") this.state = "paused";
        else if (this.state === "paused") this.state = "playing";
      }
      if (e.key === "m" || e.key === "M") this.sfx.toggleMute();
      if ((e.key === "r" || e.key === "R") && this.state === "over") this.restart();
      if (e.key === "e" || e.key === "E") this.player.eat(this);
      if (e.key === "f" || e.key === "F") this.tryFire();
      if (e.key === "v" || e.key === "V") this.tryWall();
      if (e.key === " " && this.state === "playing") this.player.swing(this);
      if (e.key === "Enter" && this.state === "title") this.state = "playing";
    });
    addEventListener("keyup", (e) => { this.keys[e.key.toLowerCase()] = false; });
    canvas.addEventListener("mousemove", (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (VIEW_W / r.width);
      this.mouse.y = (e.clientY - r.top) * (VIEW_H / r.height);
    });
    canvas.addEventListener("mousedown", (e) => {
      this.sfx.ensure();
      if (this.state === "title") { this.state = "playing"; return; }
      if (this.state === "over") { this.restart(); return; }
      if (this.state !== "playing") return;
      this.mouse.down = true;
      this.player.useToward(this, this.mouseWorldX(), this.mouseWorldY());
    });
    addEventListener("mouseup", () => { this.mouse.down = false; });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  mouseWorldX() { return this.mouse.x + this.cam.x; }
  mouseWorldY() { return this.mouse.y + this.cam.y; }

  tryFire() {
    if (this.state !== "playing") return;
    if (tryBuildFire(this.player, this.world, this.particles, false)) {
      this.sfx.build();
      this.setHint("Campfire lit — its light keeps the wolves back.");
    } else {
      this.setHint("Need 3 wood + 2 stone for a campfire.");
    }
  }
  tryWall() {
    if (this.state !== "playing") return;
    if (tryBuildWall(this.player, this.world, this.mouseWorldX(), this.mouseWorldY(), this.particles, false)) {
      this.sfx.build();
      this.setHint("Wooden wall raised — wolves cannot pass it.");
    } else {
      this.setHint("Need 2 wood, and a clear grassy spot nearby.");
    }
  }
  setHint(text) { this.hint = text; this.hintT = 4; }

  restart() {
    this.world = createWorld();
    this.player = new Player(this.world.spawnX, this.world.spawnY);
    this.wolves = new WolfPack(this.world);
    this.day = 1;
    this.dayTime = 0.12;
    this.elapsed = 0;
    this.wolvesDefeated = 0;
    this.rain = 0;
    this.flash = 0;
    this.state = "playing";
    this.sfx.jingle();
  }

  update(dt) {
    if (this.state !== "playing") return;
    this.elapsed += dt;
    const prevTime = this.dayTime;
    this.dayTime += dt / DAY_LENGTH;
    if (this.dayTime >= 1) {
      this.dayTime -= 1;
      this.day += 1;
      this.sfx.jingle();
      this.setHint("Day " + this.day + " — the isle wakes. Gather while the sun is up.");
    }
    // Dawn howl warning as night approaches.
    if (prevTime < NIGHT_START && this.dayTime >= NIGHT_START) {
      this.setHint("Night falls — shadow wolves are coming. Stay near the fire!");
      this.sfx.howl();
    }
    // Weather: rain comes and goes.
    if (this.rain > 0) {
      this.rain -= dt;
      this.particles.rain(this.cam, dt);
    } else {
      this.nextRainIn -= dt;
      if (this.nextRainIn <= 0) {
        this.rain = 10 + Math.random() * 8;
        this.nextRainIn = 45 + Math.random() * 45;
      }
    }
    const input = {
      up: this.keys["w"] || this.keys["arrowup"],
      down: this.keys["s"] || this.keys["arrowdown"],
      left: this.keys["a"] || this.keys["arrowleft"],
      right: this.keys["d"] || this.keys["arrowright"],
    };
    this.player.update(dt, input, this.world, this);
    this.world.update(dt, this);
    this.wolves.update(dt, this);
    cookNearFire(dt, this.player, this.world, this.particles);
    this.particles.update(dt);
    if (this.hintT > 0) this.hintT -= dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    // Hunger drains; an empty belly eats your health.
    this.player.hunger -= dt * 0.32;
    if (this.player.hunger <= 0) {
      this.player.hunger = 0;
      this.player.hp -= dt * 2.5;
      if (Math.random() < dt * 0.5) this.setHint("Starving! Eat berries (E) or roast meat.");
    }
    // Warmth near a fire slowly mends the forager.
    if (fireGlowAt(this.player.x, this.player.y, this.world) > 0) {
      this.player.hp = Math.min(100, this.player.hp + dt * 1.6);
    } else if (this.player.hunger > 50) {
      this.player.hp = Math.min(100, this.player.hp + dt * 0.4);
    }
    if (this.player.hp <= 0) {
      this.player.hp = 0;
      this.state = "over";
      if (this.day > this.bestDays) {
        this.bestDays = this.day;
        try { localStorage.setItem("ember-isle-best", String(this.bestDays)); } catch (e) { /* ignore */ }
      }
      this.sfx.howl();
    }
    // Camera follows the player, clamped to the island.
    const tx = Math.max(0, Math.min(this.world.w - VIEW_W, this.player.x - VIEW_W / 2));
    const ty = Math.max(0, Math.min(this.world.h - VIEW_H, this.player.y - VIEW_H / 2));
    this.cam.x += (tx - this.cam.x) * Math.min(1, dt * 6);
    this.cam.y += (ty - this.cam.y) * Math.min(1, dt * 6);
  }

  draw() {
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    this.world.draw(ctx, this.cam, this);
    this.wolves.draw(ctx, this.cam, this.light);
    this.player.draw(ctx, this.cam, this);
    this.particles.draw(ctx, this.cam);
    // Night tint + firelight: darkness first, then warm pools of light.
    const dark = 1 - this.light;
    if (dark > 0.02) {
      ctx.fillStyle = "rgba(8, 14, 42," + (dark * 0.55).toFixed(3) + ")";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      this.world.drawFireLights(ctx, this.cam);
      // The player carries a faint lantern glow so they are never lost.
      const px = this.player.x - this.cam.x, py = this.player.y - this.cam.y;
      const g = ctx.createRadialGradient(px, py, 8, px, py, 90);
      g.addColorStop(0, "rgba(255, 214, 130, 0.20)");
      g.addColorStop(1, "rgba(255, 214, 130, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(px - 90, py - 90, 180, 180);
    }
    // Rain streaks over everything.
    if (this.rain > 0) this.particles.drawRain(ctx);
    // Damage flash.
    if (this.flash > 0) {
      ctx.fillStyle = "rgba(190, 30, 20," + (this.flash * 0.28).toFixed(3) + ")";
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    ctx.restore();
    if (this.state === "title") drawTitle(ctx, this);
    else if (this.state === "paused") { drawHUD(ctx, this); drawPaused(ctx, this); }
    else if (this.state === "over") { drawHUD(ctx, this); drawGameOver(ctx, this); }
    else drawHUD(ctx, this);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - (this._last || now)) / 1000);
    this._last = now;
    this.update(dt);
    this.draw();
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    this.sfx.jingle();
    requestAnimationFrame((t) => this.frame(t));
  }
}

const game = new Game();
// Expose a tiny handle for automated checks (movement, gathering, combat).
window.__emberIsle = game;
game.start();
