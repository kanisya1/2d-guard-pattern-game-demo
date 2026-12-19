/**
 * GUARD PATTERN: STEALTH G0329
 * Phase 1: Core Architecture & Reusable Game Systems
 *
 * Systems included:
 * - AssetManager: Preloads SVG sprites with procedural canvas fallback
 * - AudioSystem: Web Audio API tactical sound synthesizer (no external files needed)
 * - InputSystem: Unified keyboard + responsive touch D-pad input
 * - CollisionSystem: Circle-AABB resolution, circle-circle checks, and raycast LOS occlusion
 * - Player: Operative movement, sneak mode, noise radius, and rendering
 * - Guard: Waypoint patrol patterns, vision cones with wall occlusion, suspicion/alert states
 * - LevelSystem: Structured multi-sector level loader, objectives, walls, and extraction zones
 * - ScoreSystem: Scoring, bonuses, and safe localStorage high-score persistence
 * - TimerSystem: Elapsed sector timer with pause/resume and par-time tracking
 * - GameEngine: Fixed-clamped rAF game loop, state machine, HiDPI canvas, and HUD bindings
 */

"use strict";

const GAME_CONFIG = Object.freeze({
  WORLD_WIDTH: 960,
  WORLD_HEIGHT: 540,
  WALL_THICKNESS: 16,
  GRID_SIZE: 40,
  HIGH_SCORE_KEY: "guard_pattern_g0329_high_score",
  MAX_DT: 0.05
});

const GAME_STATES = Object.freeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  CAUGHT: "CAUGHT",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  VICTORY: "VICTORY"
});

const GUARD_STATES = Object.freeze({
  PATROL: "PATROL",
  SUSPICIOUS: "SUSPICIOUS",
  ALERT: "ALERT"
});

/**
 * Loads connected SVG assets from ./assets/ with graceful fallback rendering.
 */
class AssetManager {
  constructor() {
    this.images = {};
    this.ready = {};
  }

  loadAll(manifest) {
    for (const [key, src] of Object.entries(manifest)) {
      const img = new Image();
      this.ready[key] = false;
      img.onload = () => {
        this.ready[key] = true;
      };
      img.onerror = () => {
        this.ready[key] = false;
      };
      img.src = src;
      this.images[key] = img;
    }
  }

  get(key) {
    return this.ready[key] ? this.images[key] : null;
  }
}

/**
 * Synthesizes subtle tactical feedback using the Web Audio API.
 */
class AudioSystem {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  playTone(frequency, duration, type = "sine", volume = 0.06, slideTo = null) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playPickup() {
    this.playTone(580, 0.11, "triangle", 0.07, 880);
  }

  playCaution() {
    this.playTone(420, 0.14, "sawtooth", 0.04, 340);
  }

  playAlert() {
    this.playTone(620, 0.28, "sawtooth", 0.08, 220);
  }

  playClear() {
    this.playTone(520, 0.12, "triangle", 0.07, 780);
    setTimeout(() => this.playTone(780, 0.18, "triangle", 0.07, 1040), 110);
  }
}

/**
 * Handles keyboard and mobile touch D-pad input uniformly.
 */
class InputSystem {
  constructor() {
    this.keys = new Set();
    this.touchDirs = new Set();
    this.touchSneak = false;
    this.listeners = new Map();
  }

  bind(touchContainer, sneakBtn) {
    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
        e.preventDefault();
      }
      const wasDown = this.keys.has(code);
      this.keys.add(code);
      if (!wasDown) {
        this.emit("keydown", code);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
      this.keys.clear();
      this.touchDirs.clear();
    });

    if (touchContainer) {
      const dirButtons = touchContainer.querySelectorAll("[data-dir]");
      dirButtons.forEach((btn) => {
        const dir = btn.dataset.dir;
        const activate = (e) => {
          e.preventDefault();
          this.touchDirs.add(dir);
          btn.classList.add("is-active");
        };
        const deactivate = (e) => {
          e.preventDefault();
          this.touchDirs.delete(dir);
          btn.classList.remove("is-active");
        };
        btn.addEventListener("pointerdown", activate);
        btn.addEventListener("pointerup", deactivate);
        btn.addEventListener("pointercancel", deactivate);
        btn.addEventListener("pointerleave", deactivate);
      });
    }

    if (sneakBtn) {
      sneakBtn.addEventListener("click", () => {
        this.touchSneak = !this.touchSneak;
        sneakBtn.setAttribute("aria-pressed", String(this.touchSneak));
      });
    }
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(handler);
  }

  emit(event, payload) {
    const handlers = this.listeners.get(event);
    if (!handlers) return;
    for (const fn of handlers) {
      fn(payload);
    }
  }

  getMovementVector() {
    let x = 0;
    let y = 0;

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp") || this.touchDirs.has("up")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown") || this.touchDirs.has("down")) y += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft") || this.touchDirs.has("left")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight") || this.touchDirs.has("right")) x += 1;

    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }

    const sneaking =
      this.touchSneak || this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");

    return { x, y, sneaking };
  }
}

/**
 * Reusable geometry, collision resolution, and line-of-sight raycasting utilities.
 */
const CollisionSystem = {
  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  normalizeAngle(angle) {
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
  },

  resolveCircleRect(circle, rect) {
    const closestX = this.clamp(circle.x, rect.x, rect.x + rect.w);
    const closestY = this.clamp(circle.y, rect.y, rect.y + rect.h);
    const dx = circle.x - closestX;
    const dy = circle.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= circle.radius * circle.radius) return false;

    const dist = Math.sqrt(distSq);
    if (dist > 0.0001) {
      const overlap = circle.radius - dist;
      circle.x += (dx / dist) * overlap;
      circle.y += (dy / dist) * overlap;
    } else {
      // Circle center is inside rect: push out along nearest edge.
      const left = circle.x - rect.x;
      const right = rect.x + rect.w - circle.x;
      const top = circle.y - rect.y;
      const bottom = rect.y + rect.h - circle.y;
      const minEdge = Math.min(left, right, top, bottom);
      if (minEdge === left) circle.x = rect.x - circle.radius;
      else if (minEdge === right) circle.x = rect.x + rect.w + circle.radius;
      else if (minEdge === top) circle.y = rect.y - circle.radius;
      else circle.y = rect.y + rect.h + circle.radius;
    }
    return true;
  },

  circleIntersectsCircle(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const rSum = a.radius + b.radius;
    return dx * dx + dy * dy <= rSum * rSum;
  },

  circleCenterInRect(circle, rect) {
    return (
      circle.x >= rect.x &&
      circle.x <= rect.x + rect.w &&
      circle.y >= rect.y &&
      circle.y <= rect.y + rect.h
    );
  },

  /**
   * Liang-Barsky line segment vs AABB intersection test.
   * Returns hit distance fraction t in [0, 1] or null if no hit.
   */
  segmentRectHitFraction(x1, y1, x2, y2, rect) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    let t0 = 0;
    let t1 = 1;

    const checks = [
      [-dx, x1 - rect.x],
      [dx, rect.x + rect.w - x1],
      [-dy, y1 - rect.y],
      [dy, rect.y + rect.h - y1]
    ];

    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-8) {
        if (q < 0) return null;
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) return null;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return null;
          if (r < t1) t1 = r;
        }
      }
    }
    return t0 <= t1 ? t0 : null;
  },

  hasLineOfSight(x1, y1, x2, y2, walls) {
    for (const wall of walls) {
      const hit = this.segmentRectHitFraction(x1, y1, x2, y2, wall);
      if (hit !== null && hit > 0 && hit < 1) {
        return false;
      }
    }
    return true;
  },

  castVisionRay(x1, y1, angle, maxRange, walls) {
    const x2 = x1 + Math.cos(angle) * maxRange;
    const y2 = y1 + Math.sin(angle) * maxRange;
    let bestT = 1;

    for (const wall of walls) {
      const hit = this.segmentRectHitFraction(x1, y1, x2, y2, wall);
      if (hit !== null && hit < bestT) {
        bestT = hit;
      }
    }
    return {
      x: x1 + Math.cos(angle) * maxRange * bestT,
      y: y1 + Math.sin(angle) * maxRange * bestT,
      distance: maxRange * bestT
    };
  },

  isPointInVisionCone(originX, originY, facingAngle, fov, range, targetX, targetY, walls) {
    const dx = targetX - originX;
    const dy = targetY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > range) return { visible: false, distance: dist };

    const angleToTarget = Math.atan2(dy, dx);
    const angleDiff = Math.abs(this.normalizeAngle(angleToTarget - facingAngle));
    if (angleDiff > fov * 0.5) return { visible: false, distance: dist };

    const clearLos = this.hasLineOfSight(originX, originY, targetX, targetY, walls);
    return { visible: clearLos, distance: dist };
  }
};

/**
 * Reusable Stealth Operative entity.
 */
class Player {
  constructor(spawn) {
    this.radius = 15;
    this.baseSpeed = 205;
    this.sneakSpeed = 118;
    this.reset(spawn);
  }

  reset(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.isSneaking = false;
    this.isMoving = false;
    this.noiseRadius = 0;
    this.pulsePhase = 0;
  }

  update(dt, input, walls, bounds) {
    const move = input.getMovementVector();
    this.isSneaking = move.sneaking;
    this.isMoving = move.x !== 0 || move.y !== 0;

    const speed = this.isSneaking ? this.sneakSpeed : this.baseSpeed;
    this.vx = move.x * speed;
    this.vy = move.y * speed;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Resolve collisions against inner walls and world borders.
    for (const wall of walls) {
      CollisionSystem.resolveCircleRect(this, wall);
    }
    const pad = GAME_CONFIG.WALL_THICKNESS + this.radius;
    this.x = CollisionSystem.clamp(this.x, pad, bounds.width - pad);
    this.y = CollisionSystem.clamp(this.y, pad, bounds.height - pad);

    if (this.isMoving) {
      const targetAngle = Math.atan2(move.y, move.x);
      const diff = CollisionSystem.normalizeAngle(targetAngle - this.angle);
      this.angle = CollisionSystem.normalizeAngle(this.angle + diff * Math.min(1, dt * 14));
      this.pulsePhase += dt * (this.isSneaking ? 4 : 8);
      this.noiseRadius = this.isSneaking ? 34 : 78;
    } else {
      this.noiseRadius = Math.max(0, this.noiseRadius - dt * 180);
    }
  }

  render(ctx, assets) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Subtle acoustic stealth signature ring
    if (this.noiseRadius > 4) {
      const ringAlpha = this.isSneaking ? 0.18 : 0.28;
      ctx.beginPath();
      ctx.arc(0, 0, this.noiseRadius * (0.85 + 0.15 * Math.sin(this.pulsePhase)), 0, Math.PI * 2);
      ctx.strokeStyle = this.isSneaking
        ? `rgba(16, 185, 129, ${ringAlpha})`
        : `rgba(34, 211, 238, ${ringAlpha})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(this.angle);

    const sprite = assets.get("player");
    if (sprite) {
      const size = this.radius * 2.25;
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = this.isSneaking ? "#064e3b" : "#0e7490";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#22d3ee";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(this.radius * 0.48, 0, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#10b981";
      ctx.fill();
    }

    ctx.restore();
  }
}

/**
 * Reusable Patrol Guard entity with waypoint patterns and occluded vision cones.
 */
class Guard {
  constructor(config) {
    this.config = config;
    this.radius = 16;
    this.speed = config.speed || 95;
    this.fov = config.fov || Math.PI / 3;
    this.visionRange = config.visionRange || 175;
    this.pauseDuration = config.pauseDuration ?? 0.55;
    this.patrolMode = config.patrolMode || "loop";
    this.waypoints = config.waypoints.map((wp) => ({ x: wp.x, y: wp.y }));
    this.reset();
  }

  reset() {
    const start = this.waypoints[0];
    const next = this.waypoints[1] || start;
    this.x = start.x;
    this.y = start.y;
    this.waypointIndex = this.waypoints.length > 1 ? 1 : 0;
    this.direction = 1;
    this.pauseTimer = 0;
    this.angle = Math.atan2(next.y - start.y, next.x - start.x);
    this.state = GUARD_STATES.PATROL;
    this.suspicion = 0;
    this.visionPolygon = [];
  }

  advanceWaypoint() {
    if (this.waypoints.length <= 1) return;
    if (this.patrolMode === "pingpong") {
      if (this.waypointIndex + this.direction >= this.waypoints.length || this.waypointIndex + this.direction < 0) {
        this.direction *= -1;
      }
      this.waypointIndex += this.direction;
    } else {
      this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
    }
  }

  update(dt, player, walls) {
    const target = this.waypoints[this.waypointIndex];

    // Check vision cone and physical contact against player
    const coneCheck = CollisionSystem.isPointInVisionCone(
      this.x,
      this.y,
      this.angle,
      this.fov,
      this.visionRange,
      player.x,
      player.y,
      walls
    );
    const touching = CollisionSystem.circleIntersectsCircle(this, player);

    if (touching) {
      this.suspicion = 1;
      this.state = GUARD_STATES.ALERT;
    } else if (coneCheck.visible) {
      const proximityFactor = 1.45 - coneCheck.distance / this.visionRange;
      const sneakMitigation = player.isSneaking ? 0.65 : 1.05;
      this.suspicion = Math.min(1, this.suspicion + dt * 1.45 * proximityFactor * sneakMitigation);
      this.state = this.suspicion >= 1 ? GUARD_STATES.ALERT : GUARD_STATES.SUSPICIOUS;

      // Turn slightly toward spotted operative
      const lookAngle = Math.atan2(player.y - this.y, player.x - this.x);
      const diff = CollisionSystem.normalizeAngle(lookAngle - this.angle);
      this.angle = CollisionSystem.normalizeAngle(this.angle + diff * Math.min(1, dt * 6));
    } else {
      this.suspicion = Math.max(0, this.suspicion - dt * 0.65);
      this.state = this.suspicion > 0.12 ? GUARD_STATES.SUSPICIOUS : GUARD_STATES.PATROL;
    }

    // Patrol movement when not fully alerted
    if (this.state !== GUARD_STATES.ALERT && this.waypoints.length > 1) {
      if (this.pauseTimer > 0) {
        this.pauseTimer -= dt;
      } else {
        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 4) {
          this.x = target.x;
          this.y = target.y;
          this.pauseTimer = this.pauseDuration;
          this.advanceWaypoint();
        } else {
          const moveAngle = Math.atan2(dy, dx);
          if (!coneCheck.visible) {
            const diff = CollisionSystem.normalizeAngle(moveAngle - this.angle);
            this.angle = CollisionSystem.normalizeAngle(this.angle + diff * Math.min(1, dt * 8));
          }
          const step = Math.min(dist, this.speed * dt);
          this.x += (dx / dist) * step;
          this.y += (dy / dist) * step;
        }
      }
    }

    // Compute wall-occluded vision cone rays for crisp rendering
    this.computeVisionPolygon(walls);
  }

  computeVisionPolygon(walls) {
    const rayCount = 24;
    const startAngle = this.angle - this.fov * 0.5;
    const points = [{ x: this.x, y: this.y }];

    for (let i = 0; i <= rayCount; i++) {
      const a = startAngle + (this.fov * i) / rayCount;
      const hit = CollisionSystem.castVisionRay(this.x, this.y, a, this.visionRange, walls);
      points.push({ x: hit.x, y: hit.y });
    }
    this.visionPolygon = points;
  }

  renderPatrolPath(ctx) {
    if (this.waypoints.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(this.waypoints[0].x, this.waypoints[0].y);
    for (let i = 1; i < this.waypoints.length; i++) {
      ctx.lineTo(this.waypoints[i].x, this.waypoints[i].y);
    }
    if (this.patrolMode === "loop") {
      ctx.closePath();
    }
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const wp of this.waypoints) {
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 3, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
      ctx.fill();
    }
    ctx.restore();
  }

  renderVisionCone(ctx) {
    if (this.visionPolygon.length < 3) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(this.visionPolygon[0].x, this.visionPolygon[0].y);
    for (let i = 1; i < this.visionPolygon.length; i++) {
      ctx.lineTo(this.visionPolygon[i].x, this.visionPolygon[i].y);
    }
    ctx.closePath();

    const gradient = ctx.createRadialGradient(
      this.x,
      this.y,
      8,
      this.x,
      this.y,
      this.visionRange
    );

    if (this.state === GUARD_STATES.ALERT) {
      gradient.addColorStop(0, "rgba(239, 68, 68, 0.45)");
      gradient.addColorStop(1, "rgba(239, 68, 68, 0.08)");
      ctx.strokeStyle = "rgba(248, 113, 113, 0.7)";
    } else if (this.state === GUARD_STATES.SUSPICIOUS) {
      gradient.addColorStop(0, "rgba(245, 158, 11, 0.40)");
      gradient.addColorStop(1, "rgba(245, 158, 11, 0.06)");
      ctx.strokeStyle = "rgba(251, 191, 36, 0.6)";
    } else {
      gradient.addColorStop(0, "rgba(244, 63, 94, 0.24)");
      gradient.addColorStop(1, "rgba(244, 63, 94, 0.03)");
      ctx.strokeStyle = "rgba(244, 63, 94, 0.26)";
    }

    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  renderBody(ctx, assets) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    const sprite = assets.get("guard");
    if (sprite) {
      const size = this.radius * 2.25;
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = "#4c1d24";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#f43f5e";
      ctx.stroke();
    }
    ctx.restore();

    // Suspicion indicator above guard
    if (this.suspicion > 0.08) {
      ctx.save();
      ctx.font = "bold 12px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = this.state === GUARD_STATES.ALERT ? "#ef4444" : "#f59e0b";
      ctx.fillText(this.state === GUARD_STATES.ALERT ? "!" : "?", this.x, this.y - 24);
      ctx.restore();
    }
  }
}

/**
 * Structured reusable level definitions for Sector 01 and Sector 02.
 */
const LEVEL_DEFINITIONS = [
  {
    id: 1,
    code: "SECTOR 01",
    name: "PERIMETER",
    parTime: 35,
    playerSpawn: { x: 74, y: 465 },
    exitZone: { x: 856, y: 44, w: 68, h: 68 },
    walls: [
      { x: 150, y: 310, w: 34, h: 214 },
      { x: 150, y: 120, w: 220, h: 32 },
      { x: 370, y: 240, w: 34, h: 190 },
      { x: 520, y: 95, w: 34, h: 215 },
      { x: 520, y: 390, w: 240, h: 32 },
      { x: 730, y: 160, w: 34, h: 150 }
    ],
    objectives: [
      { id: "intel-1", x: 255, y: 70 },
      { id: "intel-2", x: 445, y: 465 },
      { id: "intel-3", x: 645, y: 230 }
    ],
    guards: [
      {
        waypoints: [{ x: 255, y: 220 }, { x: 255, y: 455 }],
        patrolMode: "pingpong",
        speed: 90,
        fov: Math.PI / 3,
        visionRange: 175,
        pauseDuration: 0.7
      },
      {
        waypoints: [
          { x: 450, y: 140 },
          { x: 450, y: 350 },
          { x: 640, y: 350 },
          { x: 640, y: 140 }
        ],
        patrolMode: "pingpong",
        speed: 95,
        fov: Math.PI / 3.2,
        visionRange: 180,
        pauseDuration: 0.5
      },
      {
        waypoints: [{ x: 830, y: 170 }, { x: 830, y: 455 }],
        patrolMode: "pingpong",
        speed: 105,
        fov: Math.PI / 3,
        visionRange: 185,
        pauseDuration: 0.6
      }
    ]
  },
  {
    id: 2,
    code: "SECTOR 02",
    name: "VAULT CORRIDOR",
    parTime: 48,
    playerSpawn: { x: 74, y: 74 },
    exitZone: { x: 856, y: 428, w: 68, h: 68 },
    walls: [
      { x: 155, y: 16, w: 32, h: 210 },
      { x: 155, y: 310, w: 210, h: 32 },
      { x: 340, y: 110, w: 32, h: 140 },
      { x: 480, y: 195, w: 180, h: 32 },
      { x: 480, y: 315, w: 32, h: 209 },
      { x: 690, y: 90, w: 32, h: 220 },
      { x: 690, y: 390, w: 140, h: 32 }
    ],
    objectives: [
      { id: "intel-1", x: 260, y: 450 },
      { id: "intel-2", x: 570, y: 120 },
      { id: "intel-3", x: 600, y: 380 },
      { id: "intel-4", x: 840, y: 110 }
    ],
    guards: [
      {
        waypoints: [
          { x: 260, y: 80 },
          { x: 260, y: 265 },
          { x: 95, y: 265 },
          { x: 95, y: 455 }
        ],
        patrolMode: "pingpong",
        speed: 100,
        fov: Math.PI / 3,
        visionRange: 170,
        pauseDuration: 0.45
      },
      {
        waypoints: [{ x: 430, y: 85 }, { x: 430, y: 455 }],
        patrolMode: "pingpong",
        speed: 110,
        fov: Math.PI / 3.2,
        visionRange: 175,
        pauseDuration: 0.5
      },
      {
        waypoints: [
          { x: 590, y: 310 },
          { x: 590, y: 455 },
          { x: 855, y: 455 }
        ],
        patrolMode: "pingpong",
        speed: 98,
        fov: Math.PI / 3,
        visionRange: 165,
        pauseDuration: 0.5
      },
      {
        waypoints: [{ x: 790, y: 75 }, { x: 790, y: 330 }],
        patrolMode: "pingpong",
        speed: 105,
        fov: Math.PI / 3,
        visionRange: 180,
        pauseDuration: 0.55
      }
    ]
  }
];

/**
 * Manages level loading, walls, objectives, guards, and extraction state.
 */
class LevelSystem {
  constructor(definitions) {
    this.definitions = definitions;
    this.currentIndex = 0;
    this.current = null;
    this.walls = [];
    this.objectives = [];
    this.guards = [];
    this.pulse = 0;
  }

  get totalLevels() {
    return this.definitions.length;
  }

  loadLevel(index) {
    this.currentIndex = CollisionSystem.clamp(index, 0, this.definitions.length - 1);
    const def = this.definitions[this.currentIndex];
    this.current = def;

    const wt = GAME_CONFIG.WALL_THICKNESS;
    const W = GAME_CONFIG.WORLD_WIDTH;
    const H = GAME_CONFIG.WORLD_HEIGHT;

    const borderWalls = [
      { x: 0, y: 0, w: W, h: wt },
      { x: 0, y: H - wt, w: W, h: wt },
      { x: 0, y: 0, w: wt, h: H },
      { x: W - wt, y: 0, w: wt, h: H }
    ];

    this.walls = [...borderWalls, ...def.walls.map((w) => ({ ...w }))];
    this.objectives = def.objectives.map((o) => ({
      ...o,
      radius: 13,
      collected: false
    }));
    this.guards = def.guards.map((g) => new Guard(g));
    return this.current;
  }

  collectedCount() {
    return this.objectives.filter((o) => o.collected).length;
  }

  allObjectivesCollected() {
    return this.objectives.every((o) => o.collected);
  }

  update(dt) {
    this.pulse += dt * 3;
  }

  renderFloor(ctx) {
    const W = GAME_CONFIG.WORLD_WIDTH;
    const H = GAME_CONFIG.WORLD_HEIGHT;
    const step = GAME_CONFIG.GRID_SIZE;

    ctx.fillStyle = "#070c14";
    ctx.fillRect(0, 0, W, H);

    // Subtle tactical blueprint grid
    ctx.strokeStyle = "rgba(34, 211, 238, 0.055)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < W; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = step; y < H; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.stroke();
  }

  renderExitZone(ctx) {
    const exit = this.current.exitZone;
    const unlocked = this.allObjectivesCollected();
    const glow = 0.55 + 0.25 * Math.sin(this.pulse * 1.5);

    ctx.save();
    ctx.fillStyle = unlocked
      ? `rgba(16, 185, 129, ${0.14 + 0.08 * Math.sin(this.pulse)})`
      : "rgba(100, 116, 139, 0.08)";
    ctx.strokeStyle = unlocked
      ? `rgba(52, 211, 153, ${glow})`
      : "rgba(148, 163, 184, 0.3)";
    ctx.lineWidth = 2;
    ctx.fillRect(exit.x, exit.y, exit.w, exit.h);
    ctx.strokeRect(exit.x, exit.y, exit.w, exit.h);

    ctx.font = "bold 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = unlocked ? "#6ee7b7" : "#64748b";
    ctx.fillText(unlocked ? "EXTRACT" : "LOCKED", exit.x + exit.w / 2, exit.y + exit.h / 2);
    ctx.restore();
  }

  renderWalls(ctx) {
    ctx.save();
    for (const wall of this.walls) {
      ctx.fillStyle = "#142030";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "rgba(34, 211, 238, 0.28)";
      ctx.lineWidth = 1.25;
      ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, wall.w - 1, wall.h - 1);
    }
    ctx.restore();
  }

  renderObjectives(ctx, assets) {
    const sprite = assets.get("objective");
    for (const obj of this.objectives) {
      if (obj.collected) continue;
      const bob = Math.sin(this.pulse + obj.x * 0.02) * 2.5;
      ctx.save();
      ctx.translate(obj.x, obj.y + bob);

      // Outer pulse halo
      ctx.beginPath();
      ctx.arc(0, 0, obj.radius + 5 + Math.sin(this.pulse * 1.4) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(16, 185, 129, 0.32)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (sprite) {
        const size = obj.radius * 2.2;
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, obj.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#064e3b";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#34d399";
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

/**
 * Tracks mission score, bonuses, and persistent high score.
 */
class ScoreSystem {
  constructor() {
    this.score = 0;
    this.highScore = this.loadHighScore();
    this.wasDetectedThisSector = false;
  }

  loadHighScore() {
    try {
      const saved = localStorage.getItem(GAME_CONFIG.HIGH_SCORE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  saveHighScore() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try {
        localStorage.setItem(GAME_CONFIG.HIGH_SCORE_KEY, String(this.highScore));
      } catch {
        // Ignore storage errors in restricted contexts
      }
    }
  }

  resetRun() {
    this.score = 0;
    this.wasDetectedThisSector = false;
  }

  resetSectorFlags() {
    this.wasDetectedThisSector = false;
  }

  addIntelScore() {
    this.score += 250;
    this.saveHighScore();
  }

  awardSectorClear(elapsedSeconds, parTime) {
    const timeDiff = Math.max(0, Math.round(parTime - elapsedSeconds));
    const timeBonus = timeDiff * 15;
    const stealthBonus = this.wasDetectedThisSector ? 0 : 300;
    this.score += 500 + timeBonus + stealthBonus;
    this.saveHighScore();
    return { timeBonus, stealthBonus };
  }

  formatScore(value = this.score) {
    return String(value).padStart(4, "0");
  }
}

/**
 * Tracks elapsed time for the active sector with pause/resume support.
 */
class TimerSystem {
  constructor() {
    this.elapsed = 0;
    this.running = false;
  }

  reset() {
    this.elapsed = 0;
    this.running = false;
  }

  start() {
    this.running = true;
  }

  pause() {
    this.running = false;
  }

  update(dt) {
    if (this.running) {
      this.elapsed += dt;
    }
  }

  formatTime(seconds = this.elapsed) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const tenths = Math.floor((seconds * 10) % 10);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
  }
}

/**
 * Main Game Engine coordinating state machine, loop, rendering, and HUD updates.
 */
class GameEngine {
  constructor() {
    this.canvas = document.getElementById("gameCanvas");
    this.ctx = this.canvas.getContext("2d");

    this.dom = {
      hudLevel: document.getElementById("hudLevel"),
      hudIntel: document.getElementById("hudIntel"),
      hudScore: document.getElementById("hudScore"),
      hudTimer: document.getElementById("hudTimer"),
      hudStatus: document.getElementById("hudStatus"),
      btnPause: document.getElementById("btnPause"),
      btnRestart: document.getElementById("btnRestart"),
      btnAudio: document.getElementById("btnAudio"),
      overlay: document.getElementById("gameOverlay"),
      overlayEyebrow: document.getElementById("overlayEyebrow"),
      overlayTitle: document.getElementById("overlayTitle"),
      overlayMessage: document.getElementById("overlayMessage"),
      overlayStats: document.getElementById("overlayStats"),
      overlayScore: document.getElementById("overlayScore"),
      overlayTime: document.getElementById("overlayTime"),
      overlayBest: document.getElementById("overlayBest"),
      btnPrimaryAction: document.getElementById("btnPrimaryAction"),
      btnSecondaryAction: document.getElementById("btnSecondaryAction"),
      touchControls: document.getElementById("touchControls"),
      btnTouchSneak: document.getElementById("btnTouchSneak"),
      btnTouchPause: document.getElementById("btnTouchPause")
    };

    this.assets = new AssetManager();
    this.audio = new AudioSystem();
    this.input = new InputSystem();
    this.levels = new LevelSystem(LEVEL_DEFINITIONS);
    this.scoreSystem = new ScoreSystem();
    this.timer = new TimerSystem();

    const firstLevel = this.levels.loadLevel(0);
    this.player = new Player(firstLevel.playerSpawn);

    this.state = GAME_STATES.MENU;
    this.lastFrameTime = 0;
    this.cautionToneCooldown = 0;
  }

  init() {
    this.assets.loadAll({
      player: "assets/sprites/player.svg",
      guard: "assets/sprites/guard.svg",
      objective: "assets/sprites/objective.svg"
    });

    this.configureCanvasResolution();
    window.addEventListener("resize", () => this.configureCanvasResolution());

    this.input.bind(this.dom.touchControls, this.dom.btnTouchSneak);
    this.bindUIEvents();

    this.syncHUD();
    this.showOverlay(GAME_STATES.MENU);
    requestAnimationFrame((ts) => this.loop(ts));
  }

  configureCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = GAME_CONFIG.WORLD_WIDTH * dpr;
    this.canvas.height = GAME_CONFIG.WORLD_HEIGHT * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  bindUIEvents() {
    this.dom.btnPrimaryAction.addEventListener("click", () => this.handlePrimaryAction());
    this.dom.btnSecondaryAction.addEventListener("click", () => this.restartSector());
    this.dom.btnPause.addEventListener("click", () => this.togglePause());
    this.dom.btnTouchPause.addEventListener("click", () => this.togglePause());
    this.dom.btnRestart.addEventListener("click", () => this.restartSector());
    this.dom.btnAudio.addEventListener("click", () => this.toggleAudio());

    this.input.on("keydown", (code) => {
      this.audio.unlock();
      if (code === "KeyP" || code === "Space") {
        if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
          this.togglePause();
        } else if (this.state !== GAME_STATES.PLAYING) {
          this.handlePrimaryAction();
        }
      } else if (code === "Enter" && this.state !== GAME_STATES.PLAYING) {
        this.handlePrimaryAction();
      } else if (code === "KeyR") {
        this.restartSector();
      } else if (code === "KeyM") {
        this.toggleAudio();
      }
    });
  }

  handlePrimaryAction() {
    this.audio.unlock();
    switch (this.state) {
      case GAME_STATES.MENU:
        this.startNewCampaign();
        break;
      case GAME_STATES.PAUSED:
        this.togglePause();
        break;
      case GAME_STATES.CAUGHT:
        this.restartSector();
        break;
      case GAME_STATES.LEVEL_COMPLETE:
        this.advanceToNextSector();
        break;
      case GAME_STATES.VICTORY:
        this.startNewCampaign();
        break;
    }
  }

  startNewCampaign() {
    this.scoreSystem.resetRun();
    this.loadSector(0);
    this.state = GAME_STATES.PLAYING;
    this.timer.start();
    this.hideOverlay();
    this.syncHUD();
  }

  loadSector(index) {
    const levelDef = this.levels.loadLevel(index);
    this.player.reset(levelDef.playerSpawn);
    this.scoreSystem.resetSectorFlags();
    this.timer.reset();
    this.cautionToneCooldown = 0;
  }

  restartSector() {
    this.audio.unlock();
    if (this.state === GAME_STATES.MENU) {
      this.startNewCampaign();
      return;
    }
    this.loadSector(this.levels.currentIndex);
    this.state = GAME_STATES.PLAYING;
    this.timer.start();
    this.hideOverlay();
    this.syncHUD();
  }

  advanceToNextSector() {
    const nextIndex = this.levels.currentIndex + 1;
    if (nextIndex < this.levels.totalLevels) {
      this.loadSector(nextIndex);
      this.state = GAME_STATES.PLAYING;
      this.timer.start();
      this.hideOverlay();
    } else {
      this.state = GAME_STATES.VICTORY;
      this.showOverlay(GAME_STATES.VICTORY);
    }
    this.syncHUD();
  }

  togglePause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.state = GAME_STATES.PAUSED;
      this.timer.pause();
      this.showOverlay(GAME_STATES.PAUSED);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.state = GAME_STATES.PLAYING;
      this.timer.start();
      this.hideOverlay();
    }
    this.syncHUD();
  }

  toggleAudio() {
    const enabled = this.audio.toggle();
    if (enabled) this.audio.unlock();
    this.dom.btnAudio.textContent = enabled ? "SFX: ON" : "SFX: OFF";
    this.dom.btnAudio.setAttribute("aria-pressed", String(enabled));
  }

  update(dt) {
    this.levels.update(dt);
    if (this.state !== GAME_STATES.PLAYING) return;

    this.timer.update(dt);
    this.cautionToneCooldown = Math.max(0, this.cautionToneCooldown - dt);

    const bounds = {
      width: GAME_CONFIG.WORLD_WIDTH,
      height: GAME_CONFIG.WORLD_HEIGHT
    };
    this.player.update(dt, this.input, this.levels.walls, bounds);

    // Check intel objective pickups
    for (const obj of this.levels.objectives) {
      if (!obj.collected && CollisionSystem.circleIntersectsCircle(this.player, obj)) {
        obj.collected = true;
        this.scoreSystem.addIntelScore();
        this.audio.playPickup();
      }
    }

    // Update guards & evaluate stealth alert level
    let maxGuardState = GUARD_STATES.PATROL;
    for (const guard of this.levels.guards) {
      guard.update(dt, this.player, this.levels.walls);
      if (guard.state === GUARD_STATES.ALERT) {
        maxGuardState = GUARD_STATES.ALERT;
      } else if (
        guard.state === GUARD_STATES.SUSPICIOUS &&
        maxGuardState !== GUARD_STATES.ALERT
      ) {
        maxGuardState = GUARD_STATES.SUSPICIOUS;
      }
    }

    if (maxGuardState === GUARD_STATES.SUSPICIOUS && this.cautionToneCooldown <= 0) {
      this.scoreSystem.wasDetectedThisSector = true;
      this.audio.playCaution();
      this.cautionToneCooldown = 1.1;
    }

    if (maxGuardState === GUARD_STATES.ALERT) {
      this.state = GAME_STATES.CAUGHT;
      this.timer.pause();
      this.audio.playAlert();
      this.showOverlay(GAME_STATES.CAUGHT);
      this.syncHUD(GUARD_STATES.ALERT);
      return;
    }

    // Check extraction completion
    if (
      this.levels.allObjectivesCollected() &&
      CollisionSystem.circleCenterInRect(this.player, this.levels.current.exitZone)
    ) {
      this.timer.pause();
      this.scoreSystem.awardSectorClear(this.timer.elapsed, this.levels.current.parTime);
      this.audio.playClear();

      const isFinalSector = this.levels.currentIndex >= this.levels.totalLevels - 1;
      this.state = isFinalSector ? GAME_STATES.VICTORY : GAME_STATES.LEVEL_COMPLETE;
      this.showOverlay(this.state);
    }

    this.syncHUD(maxGuardState);
  }

  render() {
    const ctx = this.ctx;
    this.levels.renderFloor(ctx);
    this.levels.renderExitZone(ctx);

    for (const guard of this.levels.guards) {
      guard.renderPatrolPath(ctx);
    }
    for (const guard of this.levels.guards) {
      guard.renderVisionCone(ctx);
    }

    this.levels.renderWalls(ctx);
    this.levels.renderObjectives(ctx, this.assets);
    this.player.render(ctx, this.assets);

    for (const guard of this.levels.guards) {
      guard.renderBody(ctx, this.assets);
    }
  }

  syncHUD(guardState = GUARD_STATES.PATROL) {
    const lvlNum = String(this.levels.currentIndex + 1).padStart(2, "0");
    const totalNum = String(this.levels.totalLevels).padStart(2, "0");
    this.dom.hudLevel.textContent = `${lvlNum} / ${totalNum}`;

    this.dom.hudIntel.textContent = `${this.levels.collectedCount()} / ${this.levels.objectives.length}`;
    this.dom.hudScore.textContent = this.scoreSystem.formatScore();
    this.dom.hudTimer.textContent = this.timer.formatTime();

    this.dom.btnPause.textContent = this.state === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";

    const badge = this.dom.hudStatus;
    badge.className = "status-badge";
    if (guardState === GUARD_STATES.ALERT || this.state === GAME_STATES.CAUGHT) {
      badge.textContent = "ALERT";
      badge.classList.add("status-alert");
    } else if (guardState === GUARD_STATES.SUSPICIOUS) {
      badge.textContent = "CAUTION";
      badge.classList.add("status-caution");
    } else {
      badge.textContent = this.player.isSneaking ? "STEALTH" : "HIDDEN";
      badge.classList.add("status-hidden");
    }
  }

  showOverlay(state) {
    const d = this.dom;
    d.overlay.hidden = false;
    d.overlayStats.hidden = true;
    d.btnSecondaryAction.hidden = true;

    const sectorLabel = `${this.levels.current.code}: ${this.levels.current.name}`;

    if (state === GAME_STATES.MENU) {
      d.overlayEyebrow.textContent = "OPERATION G0329 // BRIEFING";
      d.overlayTitle.textContent = "GUARD PATTERN: STEALTH";
      d.overlayMessage.textContent =
        "Infiltrate the facility, collect every encrypted intel core, and reach the extraction pad undetected.";
      d.btnPrimaryAction.textContent = "DEPLOY OPERATIVE";
    } else if (state === GAME_STATES.PAUSED) {
      d.overlayEyebrow.textContent = `${sectorLabel} // STANDBY`;
      d.overlayTitle.textContent = "MISSION PAUSED";
      d.overlayMessage.textContent = "Resume infiltration or reset the current sector.";
      d.btnPrimaryAction.textContent = "RESUME";
      d.btnSecondaryAction.hidden = false;
      d.btnSecondaryAction.textContent = "RESTART SECTOR";
    } else if (state === GAME_STATES.CAUGHT) {
      d.overlayEyebrow.textContent = `${sectorLabel} // COMPROMISED`;
      d.overlayTitle.textContent = "OPERATIVE DETECTED";
      d.overlayMessage.textContent =
        "Security patrol locked onto your position. Use walls for cover and hold Shift to sneak.";
      d.btnPrimaryAction.textContent = "RETRY SECTOR";
    } else if (state === GAME_STATES.LEVEL_COMPLETE) {
      d.overlayEyebrow.textContent = `${sectorLabel} // SECURED`;
      d.overlayTitle.textContent = "SECTOR CLEARED";
      d.overlayMessage.textContent =
        "All intel secured and extraction confirmed. Advance to the next security sector.";
      d.overlayStats.hidden = false;
      d.overlayScore.textContent = this.scoreSystem.formatScore();
      d.overlayTime.textContent = this.timer.formatTime();
      d.overlayBest.textContent = this.scoreSystem.formatScore(this.scoreSystem.highScore);
      d.btnPrimaryAction.textContent = "NEXT SECTOR";
      d.btnSecondaryAction.hidden = false;
      d.btnSecondaryAction.textContent = "REPLAY SECTOR";
    } else if (state === GAME_STATES.VICTORY) {
      d.overlayEyebrow.textContent = "OPERATION G0329 // COMPLETE";
      d.overlayTitle.textContent = "INFILTRATION SUCCESSFUL";
      d.overlayMessage.textContent =
        "Every facility sector has been cleared with zero mission failures.";
      d.overlayStats.hidden = false;
      d.overlayScore.textContent = this.scoreSystem.formatScore();
      d.overlayTime.textContent = this.timer.formatTime();
      d.overlayBest.textContent = this.scoreSystem.formatScore(this.scoreSystem.highScore);
      d.btnPrimaryAction.textContent = "PLAY AGAIN";
    }
  }

  hideOverlay() {
    this.dom.overlay.hidden = true;
  }

  loop(timestamp) {
    if (!this.lastFrameTime) this.lastFrameTime = timestamp;
    const rawDt = (timestamp - this.lastFrameTime) / 1000;
    this.lastFrameTime = timestamp;
    const dt = Math.min(rawDt, GAME_CONFIG.MAX_DT);

    this.update(dt);
    this.render();
    requestAnimationFrame((ts) => this.loop(ts));
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const game = new GameEngine();
  game.init();
  window.StealthGame = game;
});
