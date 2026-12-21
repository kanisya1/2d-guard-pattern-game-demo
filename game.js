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
  SETTINGS_KEY: "guard_pattern_g0329_settings",
  CLEARED_SECTORS_KEY: "guard_pattern_g0329_cleared_sectors",
  UNLOCKED_LEVEL_KEY: "guard_pattern_g0329_unlocked_level",
  OBJECTIVE_PROGRESS_KEY: "guard_pattern_g0329_sector_progress",
  CLAIMED_BONUSES_KEY: "guard_pattern_g0329_claimed_bonuses",
  ACHIEVEMENTS_KEY: "guard_pattern_g0329_achievements",
  CAMPAIGN_COMPLETE_KEY: "guard_pattern_g0329_campaign_complete",
  ECONOMY_KEY: "guard_pattern_g0329_economy",
  MAX_DT: 0.05
});

const DAILY_REWARDS_SCHEDULE = Object.freeze([
  { day: 1, coins: 100, label: "100 COINS", bonus: "+1 Speed Boost", gadget: { id: "speed", qty: 1 } },
  { day: 2, coins: 140, label: "140 COINS", bonus: "+1 Radar Pulse", gadget: { id: "radar", qty: 1 } },
  { day: 3, coins: 180, label: "180 COINS", bonus: "+1 Cloak", gadget: { id: "cloak", qty: 1 } },
  { day: 4, coins: 220, label: "220 COINS", bonus: "+1 Speed Boost", gadget: { id: "speed", qty: 1 } },
  { day: 5, coins: 260, label: "260 COINS", bonus: "+1 Radar Pulse", gadget: { id: "radar", qty: 1 } },
  { day: 6, coins: 320, label: "320 COINS", bonus: "+2 Gadgets", gadget: { id: "cloak", qty: 1 }, gadget2: { id: "speed", qty: 1 } },
  {
    day: 7,
    coins: 600,
    label: "600 COINS",
    bonus: "SPECIAL: Golden Ranger + 1 Life + 2 Cloak + 2 Speed!",
    special: true,
    unlockOutfit: "outfit_gold",
    extraLives: 1,
    gadget: { id: "cloak", qty: 2 },
    gadget2: { id: "speed", qty: 2 }
  }
]);

const SHOP_CATALOG = Object.freeze({
  characters: [
    { id: "char_default", name: "Alex (Operative)", desc: "Classic stealth operative", price: 0, icon: "🧑", swatch: "#e8be9e", apply: { skin: "#e8be9e", skinShade: "#c99672" } },
    { id: "char_maya", name: "Maya (Scout)", desc: "Forest scout complexion", price: 120, icon: "👩", swatch: "#c68e68", apply: { skin: "#c68e68", skinShade: "#9d6846" } },
    { id: "char_kai", name: "Kai (Ranger)", desc: "Warm sunlit ranger tone", price: 150, icon: "🧔", swatch: "#f0c8a8", apply: { skin: "#f0c8a8", skinShade: "#cf9e7a" } },
    { id: "char_zara", name: "Zara (Shadow)", desc: "Night-ops specialist", price: 180, icon: "🥷", swatch: "#8d5b3c", apply: { skin: "#8d5b3c", skinShade: "#633c24" } }
  ],
  outfits: [
    { id: "outfit_default", name: "Teal Stealth Suit", desc: "Standard tactical suit", price: 0, icon: "🦺", swatch: "#134e5e", apply: { outfitPrimary: "#134e5e", outfitSecondary: "#0c2b36", outfitAccent: "#22d3ee", scarfColor: "#0e7490" } },
    { id: "outfit_emerald", name: "Forest Ranger", desc: "Blends into emerald woods", price: 140, icon: "🌲", swatch: "#2f5233", apply: { outfitPrimary: "#2f5233", outfitSecondary: "#1f3822", outfitAccent: "#86efac", scarfColor: "#3f6212" } },
    { id: "outfit_crimson", name: "Autumn Ember", desc: "Bold crimson-amber cloak", price: 200, icon: "🍁", swatch: "#7c2d12", apply: { outfitPrimary: "#7c2d12", outfitSecondary: "#451a03", outfitAccent: "#fb923c", scarfColor: "#b45309" } },
    { id: "outfit_obsidian", name: "Night Obsidian", desc: "Elite midnight stealth gear", price: 260, icon: "🌑", swatch: "#1e293b", apply: { outfitPrimary: "#1e293b", outfitSecondary: "#0f172a", outfitAccent: "#a78bfa", scarfColor: "#475569" } },
    { id: "outfit_gold", name: "Golden Ranger ★", desc: "Special Day 7 royal armor", price: 450, icon: "👑", swatch: "#b45309", apply: { outfitPrimary: "#b45309", outfitSecondary: "#78350f", outfitAccent: "#fde047", scarfColor: "#f59e0b" } }
  ],
  hairstyles: [
    { id: "hair_ponytail", name: "Ponytail (Dark)", desc: "Sleek operative ponytail", price: 0, icon: "💇", swatch: "#1e2430", apply: { hairStyle: "ponytail", hair: "#1e2430", hairHighlight: "#3b4860" } },
    { id: "hair_short", name: "Short Crop (Chestnut)", desc: "Clean forest ranger cut", price: 90, icon: "✂️", swatch: "#4a3222", apply: { hairStyle: "short", hair: "#4a3222", hairHighlight: "#6b4a33" } },
    { id: "hair_braid", name: "Hunter Braid (Auburn)", desc: "Tied back for agile stealth", price: 110, icon: "🎀", swatch: "#7c2d12", apply: { hairStyle: "braid", hair: "#7c2d12", hairHighlight: "#b45309" } },
    { id: "hair_sidepart", name: "Side Part (Silver)", desc: "Veteran silver fox style", price: 140, icon: "✨", swatch: "#94a3b8", apply: { hairStyle: "sidepart", hair: "#94a3b8", hairHighlight: "#e2e8f0" } }
  ],
  accessories: [
    { id: "acc_none", name: "Standard Pack", desc: "Minimal stealth pack", price: 0, icon: "🎒", swatch: "#334155", apply: { hatStyle: "none", packType: "stealth_pack" } },
    { id: "acc_ranger", name: "Ranger Hat & Pack", desc: "Classic wide-brim forest hat", price: 130, icon: "🤠", swatch: "#3f6212", apply: { hatStyle: "ranger_hat", packType: "ranger_pack" } },
    { id: "acc_hood", name: "Shadow Hood & Quiver", desc: "Hooded forest stalker gear", price: 160, icon: "🧥", swatch: "#292524", apply: { hatStyle: "hood", packType: "quiver" } },
    { id: "acc_cap", name: "Tactical Cap & Radio", desc: "Recon cap with radio rig", price: 150, icon: "🧢", swatch: "#0f172a", apply: { hatStyle: "cap", packType: "radio_rig" } }
  ],
  gadgets: [
    { id: "cloak", name: "Invisibility Cloak", desc: "Key 1: Invisible to guards for 6s", price: 120, icon: "👻", swatch: "#7c3aed", consumable: true },
    { id: "speed", name: "Speed Boost", desc: "Key 2: +55% sprint speed for 7s", price: 90, icon: "⚡", swatch: "#0284c7", consumable: true },
    { id: "radar", name: "Detection Warning", desc: "Key 3: Radar pulse & -40% detection for 10s", price: 100, icon: "📡", swatch: "#059669", consumable: true },
    { id: "life", name: "Extra Life (+1 ♥)", desc: "Auto-revives you when out of lives!", price: 150, icon: "❤️", swatch: "#be123c", consumable: true }
  ]
});

class EconomySystem {
  constructor() {
    this.data = this.load();
  }

  getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  getDefaultData() {
    return {
      coins: 150,
      owned: ["char_default", "outfit_default", "hair_ponytail", "acc_none"],
      equipped: {
        characters: "char_default",
        outfits: "outfit_default",
        hairstyles: "hair_ponytail",
        accessories: "acc_none"
      },
      gadgets: {
        cloak: 1,
        speed: 1,
        radar: 1,
        life: 0
      },
      dailyStreak: 0,
      lastClaimDate: ""
    };
  }

  load() {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.ECONOMY_KEY);
      if (!raw) return this.getDefaultData();
      const parsed = JSON.parse(raw);
      const def = this.getDefaultData();
      return {
        coins: typeof parsed.coins === "number" ? Math.max(0, Math.floor(parsed.coins)) : def.coins,
        owned: Array.isArray(parsed.owned) ? Array.from(new Set([...def.owned, ...parsed.owned])) : def.owned,
        equipped: { ...def.equipped, ...(parsed.equipped || {}) },
        gadgets: {
          cloak: Math.max(0, parseInt(parsed.gadgets?.cloak ?? def.gadgets.cloak, 10) || 0),
          speed: Math.max(0, parseInt(parsed.gadgets?.speed ?? def.gadgets.speed, 10) || 0),
          radar: Math.max(0, parseInt(parsed.gadgets?.radar ?? def.gadgets.radar, 10) || 0),
          life: Math.max(0, parseInt(parsed.gadgets?.life ?? def.gadgets.life, 10) || 0)
        },
        dailyStreak: Math.max(0, parseInt(parsed.dailyStreak, 10) || 0),
        lastClaimDate: typeof parsed.lastClaimDate === "string" ? parsed.lastClaimDate : ""
      };
    } catch {
      return this.getDefaultData();
    }
  }

  save() {
    try {
      localStorage.setItem(GAME_CONFIG.ECONOMY_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage errors
    }
  }

  addCoins(amount) {
    if (!amount || amount <= 0) return;
    this.data.coins += Math.floor(amount);
    this.save();
  }

  canClaimDaily() {
    return this.data.lastClaimDate !== this.getTodayKey();
  }

  getNextDailyDay() {
    if (!this.canClaimDaily()) {
      return Math.min(7, Math.max(1, ((this.data.dailyStreak - 1) % 7) + 1));
    }
    return (this.data.dailyStreak % 7) + 1;
  }

  claimDailyReward() {
    if (!this.canClaimDaily()) {
      return { ok: false, message: "Already claimed today! Come back tomorrow for your next reward." };
    }
    const day = (this.data.dailyStreak % 7) + 1;
    const reward = DAILY_REWARDS_SCHEDULE[day - 1];
    this.data.dailyStreak = day;
    this.data.lastClaimDate = this.getTodayKey();
    this.data.coins += reward.coins;
    if (reward.gadget) {
      this.data.gadgets[reward.gadget.id] = (this.data.gadgets[reward.gadget.id] || 0) + reward.gadget.qty;
    }
    if (reward.gadget2) {
      this.data.gadgets[reward.gadget2.id] = (this.data.gadgets[reward.gadget2.id] || 0) + reward.gadget2.qty;
    }
    if (reward.extraLives) {
      this.data.gadgets.life = (this.data.gadgets.life || 0) + reward.extraLives;
    }
    if (reward.unlockOutfit && !this.data.owned.includes(reward.unlockOutfit)) {
      this.data.owned.push(reward.unlockOutfit);
    }
    this.save();
    return {
      ok: true,
      day,
      reward,
      message: reward.special
        ? `DAY 7 SPECIAL CLAIMED! +${reward.coins} Coins, Golden Ranger Outfit & Gadgets!`
        : `Day ${day} claimed! +${reward.coins} Coins (${reward.bonus}).`
    };
  }

  buyOrEquip(category, itemId) {
    const list = SHOP_CATALOG[category];
    if (!list) return { ok: false, message: "Unknown category." };
    const item = list.find((i) => i.id === itemId);
    if (!item) return { ok: false, message: "Item not found." };

    if (item.consumable) {
      if (this.data.coins < item.price) {
        return { ok: false, message: `Need ${item.price} coins (you have ${this.data.coins}).` };
      }
      this.data.coins -= item.price;
      this.data.gadgets[item.id] = (this.data.gadgets[item.id] || 0) + 1;
      this.save();
      return { ok: true, message: `Purchased ${item.name}! Stock: ${this.data.gadgets[item.id]}` };
    }

    const owned = this.data.owned.includes(item.id);
    if (!owned) {
      if (this.data.coins < item.price) {
        return { ok: false, message: `Need ${item.price} coins (you have ${this.data.coins}).` };
      }
      this.data.coins -= item.price;
      this.data.owned.push(item.id);
    }
    this.data.equipped[category] = item.id;
    this.save();
    return {
      ok: true,
      message: owned ? `Equipped ${item.name}!` : `Unlocked & equipped ${item.name}!`
    };
  }

  useGadget(gadgetId) {
    if ((this.data.gadgets[gadgetId] || 0) <= 0) return false;
    this.data.gadgets[gadgetId] -= 1;
    this.save();
    return true;
  }

  getEquippedProfile() {
    const overrides = {};
    for (const cat of ["characters", "outfits", "hairstyles", "accessories"]) {
      const id = this.data.equipped[cat];
      const item = (SHOP_CATALOG[cat] || []).find((i) => i.id === id);
      if (item && item.apply) Object.assign(overrides, item.apply);
    }
    return HumanCharacterRenderer.buildProfile("player", overrides);
  }
}

const GAME_STATES = Object.freeze({
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  ESCAPING: "ESCAPING",
  CAUGHT: "CAUGHT",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  VICTORY: "VICTORY"
});

const GUARD_STATES = Object.freeze({
  PATROL: "PATROL",
  SUSPICIOUS: "SUSPICIOUS",
  ALERT: "ALERT"
});

const PLAYER_STANCES = Object.freeze({
  STANDING: "STANDING",
  WALKING: "WALKING",
  RUNNING: "RUNNING",
  CROUCHING: "CROUCHING",
  HIDING: "HIDING"
});

/**
 * Procedural top-down articulated human character renderer.
 * Draws unique human operatives, forest guards, hunters, and patrol officers
 * facing +X with smooth idle, walk, run, crouch, and hide animations.
 */
const HUMAN_APPEARANCE_PRESETS = Object.freeze({
  player: {
    role: "player",
    skin: "#e8be9e",
    skinShade: "#c99672",
    hair: "#1e2430",
    hairHighlight: "#3b4860",
    hairStyle: "ponytail",
    outfitPrimary: "#134e5e",
    outfitSecondary: "#0c2b36",
    outfitAccent: "#22d3ee",
    vestColor: "#1f2937",
    scarfColor: "#0e7490",
    bootColor: "#111827",
    gloveColor: "#1e293b",
    packType: "stealth_pack",
    hatStyle: "none",
    heldItem: "scanner",
    shoulderWidth: 11.5,
    headRadius: 7.4
  },
  forest_guard: {
    role: "forest_guard",
    skin: "#dfb08c",
    skinShade: "#b8825c",
    hair: "#4a3222",
    hairHighlight: "#6b4a33",
    hairStyle: "short",
    outfitPrimary: "#2f5233",
    outfitSecondary: "#1f3822",
    outfitAccent: "#a3e635",
    vestColor: "#4b382a",
    scarfColor: "#3f6212",
    bootColor: "#2c1e16",
    gloveColor: "#3b2a1e",
    packType: "ranger_pack",
    hatStyle: "ranger_hat",
    heldItem: "flashlight",
    shoulderWidth: 12.6,
    headRadius: 7.5
  },
  hunter: {
    role: "hunter",
    skin: "#c68e68",
    skinShade: "#9d6846",
    hair: "#2d1f18",
    hairHighlight: "#543a2c",
    hairStyle: "braid",
    outfitPrimary: "#5c3424",
    outfitSecondary: "#381f15",
    outfitAccent: "#f59e0b",
    vestColor: "#292524",
    scarfColor: "#92400e",
    bootColor: "#1c1917",
    gloveColor: "#3f2e21",
    packType: "quiver",
    hatStyle: "hood",
    heldItem: "bow",
    shoulderWidth: 12.0,
    headRadius: 7.4
  },
  patrol: {
    role: "patrol",
    skin: "#f0c8a8",
    skinShade: "#cf9e7a",
    hair: "#2c221e",
    hairHighlight: "#4f3e36",
    hairStyle: "sidepart",
    outfitPrimary: "#334155",
    outfitSecondary: "#1e293b",
    outfitAccent: "#fb7185",
    vestColor: "#0f172a",
    scarfColor: "#475569",
    bootColor: "#0f172a",
    gloveColor: "#1e293b",
    packType: "radio_rig",
    hatStyle: "cap",
    heldItem: "flashlight",
    shoulderWidth: 12.4,
    headRadius: 7.4
  }
});

class HumanCharacterRenderer {
  static buildProfile(presetKey = "patrol", overrides = {}) {
    const base = HUMAN_APPEARANCE_PRESETS[presetKey] || HUMAN_APPEARANCE_PRESETS.patrol;
    return { ...base, ...overrides };
  }

  static draw(ctx, profile, anim = {}) {
    const {
      walkPhase = 0,
      idlePhase = 0,
      isMoving = false,
      runBlend = 0,
      crouchBlend = 0,
      isHiding = false,
      isSneaking = false,
      alertState = null,
      accentOverride = null,
      scale = 1,
      alpha = 1
    } = anim;

    const accent = accentOverride || profile.outfitAccent;
    const isAlert = alertState === GUARD_STATES.ALERT;
    const isSuspicious = alertState === GUARD_STATES.SUSPICIOUS;
    const motionAmp = isMoving ? 0.65 + runBlend * 0.55 - crouchBlend * 0.35 : 0;
    const stride = isMoving ? Math.sin(walkPhase) : 0;
    const counterStride = -stride;
    const bob = isMoving
      ? Math.abs(Math.sin(walkPhase)) * (0.025 + runBlend * 0.045)
      : Math.sin(idlePhase) * 0.022;
    const shoulderTwist = stride * (0.08 + runBlend * 0.09) * (1 - crouchBlend * 0.45);
    const forwardLean = runBlend * 2.4 + crouchBlend * 1.4;
    const bodyScaleX = scale * (1 - crouchBlend * 0.1 + bob);
    const bodyScaleY = scale * (1 - crouchBlend * 0.16 - bob * 0.35);

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.scale(bodyScaleX, bodyScaleY);

    // 1. Boots / legs animated along facing axis (+X)
    const footStrideRange = (isSneaking ? 3.8 : 5.4) + runBlend * 3.4;
    const footY = 6.2 - crouchBlend * 0.8;
    const drawBoot = (x, y, angle) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = profile.bootColor;
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(1.2, 0, 4.9, 2.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Boot toe highlight
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.beginPath();
      ctx.ellipse(2.9, -0.5, 1.8, 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawBoot(stride * footStrideRange * (isMoving ? 1 : 0.15) - 0.8, -footY, stride * 0.08);
    drawBoot(counterStride * footStrideRange * (isMoving ? 1 : 0.15) - 0.8, footY, counterStride * 0.08);

    // 2. Flowing scarf / cloak tail / hair braid behind torso
    const sway = isMoving ? Math.cos(walkPhase) * (1.8 + runBlend * 2.1) : Math.sin(idlePhase * 1.4) * 1.1;
    const tailLen = (profile.role === "player" ? 11.5 : profile.role === "hunter" ? 10 : 7) + runBlend * 4.5 - crouchBlend * 2.5;
    if (profile.role === "player" || profile.role === "hunter" || profile.role === "forest_guard") {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-4, -5.5);
      ctx.quadraticCurveTo(-tailLen * 0.8, -2 + sway * 0.8, -tailLen - 3, 1.5 + sway);
      ctx.quadraticCurveTo(-tailLen * 0.75, 4.8 + sway * 0.5, -4, 5.5);
      ctx.closePath();
      ctx.fillStyle = profile.role === "player" ? (isHiding ? "#064e3b" : profile.scarfColor) : profile.outfitSecondary;
      ctx.fill();
      ctx.strokeStyle = profile.role === "player" ? "rgba(103, 232, 249, 0.4)" : "rgba(0,0,0,0.45)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Secondary scarf ribbon for the player operative
      if (profile.role === "player") {
        ctx.beginPath();
        ctx.moveTo(-3, 2);
        ctx.quadraticCurveTo(-tailLen * 0.7, 5.5 + sway * 0.9, -tailLen - 1, 7.5 + sway * 1.15);
        ctx.strokeStyle = isSneaking || isHiding ? "#34d399" : "#22d3ee";
        ctx.lineWidth = 2.1;
        ctx.lineCap = "round";
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Upper body group (shoulder twist + subtle forward lean when running/crouching)
    ctx.save();
    ctx.translate(forwardLean * 0.6, 0);
    ctx.rotate(shoulderTwist);

    const sw = profile.shoulderWidth;

    // Back equipment (backpack / quiver / ranger pack / radio rig)
    if (profile.packType === "stealth_pack") {
      ctx.fillStyle = "#111827";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-12.2, -6.4, 7.2, 12.8, 2.5);
      ctx.fill();
      ctx.stroke();
      // Small pack indicator pip
      ctx.fillStyle = isHiding || isSneaking ? "#34d399" : "#22d3ee";
      ctx.beginPath();
      ctx.arc(-9.2, 0, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (profile.packType === "ranger_pack") {
      ctx.fillStyle = "#5c4028";
      ctx.strokeStyle = "#2b1d12";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-12.4, -7.2, 7.4, 14.4, 2.8);
      ctx.fill();
      ctx.stroke();
      // Rolled bedroll on top of pack
      ctx.fillStyle = "#657d47";
      ctx.beginPath();
      ctx.roundRect(-11.2, -8.2, 4.2, 16.4, 2);
      ctx.fill();
      ctx.stroke();
    } else if (profile.packType === "quiver") {
      // Leather quiver slung diagonally across back
      ctx.save();
      ctx.rotate(-0.35);
      ctx.fillStyle = "#3f2618";
      ctx.strokeStyle = "#1f120b";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-10.8, -6.8, 5.2, 12.6, 2);
      ctx.fill();
      ctx.stroke();
      // Arrow fletchings poking out
      for (let i = -3; i <= 3; i += 3) {
        ctx.fillStyle = i === 0 ? "#f59e0b" : "#e7e5e4";
        ctx.beginPath();
        ctx.arc(-11.2, i - 0.5, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (profile.packType === "radio_rig") {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-10.6, -5.8, 5.2, 11.6, 2);
      ctx.fill();
      ctx.stroke();
      // Radio antenna
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-8.5, -5.4);
      ctx.lineTo(-12.5, -10.2);
      ctx.stroke();
      ctx.fillStyle = isAlert ? "#ef4444" : isSuspicious ? "#fbbf24" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(-12.5, -10.2, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    // Articulated arms & hands (swing opposite feet)
    const armSwing = stride * (3.2 + runBlend * 3.6) * motionAmp;
    const drawArm = (side, swingOffset, holdsItem) => {
      const sy = side * (sw - 1.2);
      const handX = (holdsItem ? 8.8 : 6.4) + swingOffset - crouchBlend * 1.4;
      const handY = side * (sw - (crouchBlend * 2.2) - (holdsItem ? 1.8 : 0.4));

      // Upper sleeve
      ctx.strokeStyle = profile.outfitSecondary;
      ctx.lineWidth = 5.4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-1, sy);
      ctx.quadraticCurveTo(3.2 + swingOffset * 0.4, sy + side * 0.9, handX, handY);
      ctx.stroke();

      // Sleeve highlight / cuff trim
      ctx.strokeStyle = profile.outfitPrimary;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-0.5, sy);
      ctx.quadraticCurveTo(3.0 + swingOffset * 0.4, sy + side * 0.8, handX - 0.8, handY);
      ctx.stroke();

      // Hand / glove
      ctx.fillStyle = profile.gloveColor;
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(handX, handY, 2.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Role-specific held gear
      if (holdsItem && profile.heldItem === "flashlight") {
        ctx.save();
        ctx.translate(handX + 1.8, handY);
        ctx.fillStyle = "#334155";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.roundRect(0, -1.7, 6.2, 3.4, 1);
        ctx.fill();
        ctx.stroke();
        // Glowing warm lens tip
        ctx.fillStyle = isAlert ? "#fca5a5" : isSuspicious ? "#fde047" : "#fef08a";
        ctx.beginPath();
        ctx.arc(6.1, 0, 1.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (holdsItem && profile.heldItem === "bow") {
        ctx.save();
        ctx.translate(handX + 3.2, handY);
        ctx.strokeStyle = "#78350f";
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(-5, 0, 9.2, -0.78, 0.78);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.45)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-5 + Math.cos(-0.78) * 9.2, Math.sin(-0.78) * 9.2);
        ctx.lineTo(-5 + Math.cos(0.78) * 9.2, Math.sin(0.78) * 9.2);
        ctx.stroke();
        ctx.restore();
      } else if (holdsItem && profile.heldItem === "scanner" && !isHiding) {
        ctx.save();
        ctx.translate(handX + 1.2, handY);
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, -1.4, 3.2, 2.8);
        ctx.fillStyle = isSneaking ? "#34d399" : "#67e8f9";
        ctx.fillRect(1.6, -0.9, 1.4, 1.8);
        ctx.restore();
      }
    };

    // Left arm & right arm
    drawArm(-1, -armSwing, false);
    drawArm(1, profile.heldItem === "flashlight" || profile.heldItem === "bow" ? armSwing * 0.35 : armSwing, true);

    // Torso / jacket shoulders
    ctx.fillStyle = profile.outfitPrimary;
    ctx.strokeStyle = profile.outfitSecondary;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-0.5, 0, 8.6, sw, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tactical vest / leather harness across torso
    ctx.fillStyle = profile.vestColor;
    ctx.beginPath();
    ctx.ellipse(0.3, 0, 5.8, sw * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shoulder straps / epaulettes for clear human silhouette
    ctx.fillStyle = profile.role === "patrol" ? accent : profile.outfitSecondary;
    ctx.beginPath();
    ctx.roundRect(-2.6, -sw + 0.6, 5.2, 3.2, 1.3);
    ctx.roundRect(-2.6, sw - 3.8, 5.2, 3.2, 1.3);
    ctx.fill();

    // Jacket collar / scarf ring around neck
    ctx.fillStyle = profile.scarfColor;
    ctx.beginPath();
    ctx.ellipse(1.2, 0, 6.2, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle accent trim on chest/collar
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.arc(1.2, 0, 6.4, -0.75, 0.75);
    ctx.stroke();

    // 4. Human head (ears, face, nose, eyes, hair, headwear)
    const headX = 2.6 + runBlend * 0.7;
    const hr = profile.headRadius;

    // Ears
    ctx.fillStyle = profile.skinShade;
    ctx.beginPath();
    ctx.ellipse(headX - 0.8, -hr + 0.2, 1.6, 1.25, 0, 0, Math.PI * 2);
    ctx.ellipse(headX - 0.8, hr - 0.2, 1.6, 1.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Face / head base
    ctx.fillStyle = profile.skin;
    ctx.strokeStyle = profile.skinShade;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(headX, 0, hr * 1.04, hr * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Nose bridge for clear forward human direction
    ctx.fillStyle = profile.skinShade;
    ctx.beginPath();
    ctx.ellipse(headX + hr * 0.92, 0, 1.9, 1.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Natural human eyes & subtle brows (no robotic visor!)
    const eyeX = headX + hr * 0.56;
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(eyeX, -2.5, 0.95, 0, Math.PI * 2);
    ctx.arc(eyeX, 2.5, 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Beard / stubble option for rugged guards & hunters
    if (profile.facialHair) {
      ctx.save();
      ctx.fillStyle = profile.hair;
      ctx.beginPath();
      ctx.arc(headX + 1.2, 0, hr * 0.82, -0.78, 0.78);
      ctx.arc(headX + 0.2, 0, hr * 0.72, 0.78, -0.78, true);
      ctx.closePath();
      ctx.globalAlpha *= 0.65;
      ctx.fill();
      ctx.restore();
    }

    // 5. Hairstyles (drawn naturally over top/back of skull)
    HumanCharacterRenderer.drawHair(ctx, headX, hr, profile, sway, runBlend);

    // 6. Optional headwear (ranger hat, hood, patrol cap)
    HumanCharacterRenderer.drawHeadwear(ctx, headX, hr, profile, accent, isAlert, isSuspicious);

    ctx.restore();
    ctx.restore();
  }

  static drawHair(ctx, headX, hr, profile, sway, runBlend) {
    ctx.save();
    ctx.fillStyle = profile.hair;

    switch (profile.hairStyle) {
      case "ponytail": {
        // Full swept hair crown
        ctx.beginPath();
        ctx.arc(headX - 0.8, 0, hr * 1.02, Math.PI * 0.34, Math.PI * 1.66);
        ctx.quadraticCurveTo(headX + 2.8, -hr * 0.3, headX + 1.8, -hr * 0.9);
        ctx.closePath();
        ctx.fill();
        // Flowing bangs on right/left
        ctx.beginPath();
        ctx.ellipse(headX + 1.2, -hr * 0.68, 4.4, 2.1, 0.28, 0, Math.PI * 2);
        ctx.ellipse(headX + 0.8, hr * 0.68, 4.0, 1.9, -0.22, 0, Math.PI * 2);
        ctx.fill();
        // Animated ponytail behind head
        ctx.beginPath();
        ctx.moveTo(headX - hr * 0.85, -1.8);
        ctx.quadraticCurveTo(headX - hr - 4.5, sway * 0.7, headX - hr - 8.2 - runBlend * 2.5, 0.8 + sway * 1.1);
        ctx.quadraticCurveTo(headX - hr - 4.2, 2.8 + sway * 0.5, headX - hr * 0.85, 1.8);
        ctx.closePath();
        ctx.fill();
        // Hair tie
        ctx.fillStyle = profile.outfitAccent;
        ctx.beginPath();
        ctx.ellipse(headX - hr * 0.95, 0, 1.4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Gloss highlight
        ctx.strokeStyle = profile.hairHighlight;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(headX - 0.5, 0, hr * 0.68, Math.PI * 0.8, Math.PI * 1.35);
        ctx.stroke();
        break;
      }
      case "bun": {
        ctx.beginPath();
        ctx.arc(headX - 0.8, 0, hr * 1.0, Math.PI * 0.38, Math.PI * 1.62);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(headX - hr * 0.96, 0, 3.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = profile.hairHighlight;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(headX - hr * 0.96, 0, 2.1, Math.PI * 0.7, Math.PI * 1.5);
        ctx.stroke();
        break;
      }
      case "braid": {
        ctx.beginPath();
        ctx.arc(headX - 0.6, 0, hr * 1.02, Math.PI * 0.32, Math.PI * 1.68);
        ctx.closePath();
        ctx.fill();
        // Braided tail segments
        for (let i = 0; i < 3; i++) {
          const bx = headX - hr - 1.8 - i * 2.5;
          const by = sway * (0.28 + i * 0.2);
          ctx.beginPath();
          ctx.ellipse(bx, by, 2.0, 1.5, 0.2 * (i % 2 ? 1 : -1), 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case "messy": {
        ctx.beginPath();
        ctx.arc(headX - 0.7, 0, hr * 1.04, Math.PI * 0.32, Math.PI * 1.68);
        ctx.closePath();
        ctx.fill();
        for (const a of [2.1, 2.6, 3.1, 3.65, 4.2]) {
          ctx.beginPath();
          ctx.ellipse(
            headX - 0.4 + Math.cos(a) * hr * 0.85,
            Math.sin(a) * hr * 0.85,
            2.6,
            1.6,
            a,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.strokeStyle = profile.hairHighlight;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(headX - 0.4, 0, hr * 0.62, Math.PI * 0.75, Math.PI * 1.3);
        ctx.stroke();
        break;
      }
      case "sidepart": {
        ctx.beginPath();
        ctx.arc(headX - 0.7, 0, hr * 1.0, Math.PI * 0.35, Math.PI * 1.65);
        ctx.closePath();
        ctx.fill();
        // Parted highlight line
        ctx.strokeStyle = profile.hairHighlight;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(headX - 5.2, -2.1);
        ctx.lineTo(headX + 2.4, -3.1);
        ctx.stroke();
        break;
      }
      case "short":
      default: {
        ctx.beginPath();
        ctx.arc(headX - 0.9, 0, hr * 0.98, Math.PI * 0.42, Math.PI * 1.58);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = profile.hairHighlight;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(headX - 0.9, 0, hr * 0.65, Math.PI * 0.85, Math.PI * 1.4);
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  static drawHeadwear(ctx, headX, hr, profile, accent, isAlert, isSuspicious) {
    if (!profile.hatStyle || profile.hatStyle === "none") return;
    ctx.save();

    if (profile.hatStyle === "ranger_hat") {
      // Wide-brimmed forest ranger hat
      ctx.fillStyle = "#4d5d33";
      ctx.strokeStyle = "#263018";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(headX - 0.3, 0, hr * 1.32, hr * 1.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hat crown & band
      ctx.fillStyle = "#3b4826";
      ctx.beginPath();
      ctx.ellipse(headX - 0.5, 0, hr * 0.84, hr * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#854d0e";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(headX - 0.5, 0, hr * 0.86, hr * 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Small brass pin
      ctx.fillStyle = isAlert ? "#ef4444" : isSuspicious ? "#fbbf24" : "#facc15";
      ctx.beginPath();
      ctx.arc(headX + hr * 0.82, 0, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (profile.hatStyle === "hood") {
      // Rugged hunter hood pulled forward over crown
      ctx.fillStyle = profile.outfitSecondary;
      ctx.strokeStyle = "#1c1917";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(headX - 0.6, 0, hr * 1.18, Math.PI * 0.34, Math.PI * 1.66);
      ctx.quadraticCurveTo(headX + hr * 0.85, -hr * 0.72, headX + hr * 0.52, 0);
      ctx.quadraticCurveTo(headX + hr * 0.85, hr * 0.72, headX + Math.cos(Math.PI * 0.34) * hr * 1.18, Math.sin(Math.PI * 0.34) * hr * 1.18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Fur / accent trim along hood rim
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(headX - 0.2, 0, hr * 0.95, Math.PI * 0.45, Math.PI * 1.55, true);
      ctx.stroke();
    } else if (profile.hatStyle === "cap") {
      // Tactical patrol officer cap with forward visor brim
      ctx.fillStyle = profile.outfitSecondary;
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(headX - 0.4, 0, hr * 1.02, hr * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Visor brim projecting forward (+X)
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.ellipse(headX + hr * 0.76, 0, 3.6, hr * 0.78, 0, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();
      // Small officer emblem on crown front
      ctx.fillStyle = isAlert ? "#ef4444" : isSuspicious ? "#fbbf24" : accent;
      ctx.beginPath();
      ctx.arc(headX + hr * 0.46, 0, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

/**
 * Distinct natural forest biome palettes & landscape features for all 6 levels.
 */
const FOREST_BIOMES = Object.freeze({
  1: {
    name: "Sunlit Whispering Woods",
    groundBase: "#1e3a23",
    groundAlt: "#26492b",
    groundGlow: "rgba(134, 239, 172, 0.08)",
    trailFill: "rgba(112, 82, 52, 0.56)",
    trailEdge: "rgba(74, 53, 33, 0.45)",
    waterDeep: "#155e75",
    waterShallow: "#22a6b3",
    waterFoam: "rgba(224, 242, 254, 0.65)",
    treeDark: "#14532d",
    treeMid: "#1f6f3b",
    treeLight: "#4d9e4d",
    bushColor: "#1a4e28",
    wallTop: "#4a3321",
    wallEdge: "#2d1d12",
    wallAccent: "#65a30d",
    rockBase: "#64748b",
    rockLight: "#94a3b8",
    flowerColors: ["#fef08a", "#fde047", "#f8fafc", "#fbcfe8"],
    ambientVeil: "rgba(10, 26, 16, 0.24)",
    fireflyColor: "253, 224, 71",
    hasWaterfall: true,
    riverSeed: 1,
    campPos: { x: 118, y: 468 },
    waterfallPos: { x: 740, y: 18 }
  },
  2: {
    name: "Mossy River Valley",
    groundBase: "#18362a",
    groundAlt: "#214636",
    groundGlow: "rgba(110, 231, 183, 0.09)",
    trailFill: "rgba(92, 84, 68, 0.54)",
    trailEdge: "rgba(56, 52, 42, 0.46)",
    waterDeep: "#0e4f66",
    waterShallow: "#0ea5a4",
    waterFoam: "rgba(207, 250, 254, 0.7)",
    treeDark: "#0f3d2e",
    treeMid: "#19634b",
    treeLight: "#34a87e",
    bushColor: "#14523a",
    wallTop: "#3d4638",
    wallEdge: "#232a20",
    wallAccent: "#4ade80",
    rockBase: "#576574",
    rockLight: "#8395a7",
    flowerColors: ["#a7f3d0", "#e0f2fe", "#fde68a"],
    ambientVeil: "rgba(7, 24, 22, 0.28)",
    fireflyColor: "110, 231, 183",
    hasWaterfall: true,
    riverSeed: 2,
    campPos: { x: 120, y: 115 },
    waterfallPos: { x: 560, y: 18 }
  },
  3: {
    name: "Ancient Stone Ruins",
    groundBase: "#203326",
    groundAlt: "#2a4130",
    groundGlow: "rgba(167, 243, 208, 0.07)",
    trailFill: "rgba(104, 102, 92, 0.54)",
    trailEdge: "rgba(62, 62, 54, 0.5)",
    waterDeep: "#164e63",
    waterShallow: "#2dd4bf",
    waterFoam: "rgba(204, 251, 241, 0.65)",
    treeDark: "#1c3829",
    treeMid: "#29543c",
    treeLight: "#5b8e5e",
    bushColor: "#1f4731",
    wallTop: "#4b5563",
    wallEdge: "#1f2937",
    wallAccent: "#86efac",
    rockBase: "#6b7280",
    rockLight: "#9ca3af",
    flowerColors: ["#d1fae5", "#fef3c7", "#c4b5fd"],
    ambientVeil: "rgba(8, 22, 18, 0.3)",
    fireflyColor: "167, 243, 208",
    hasWaterfall: true,
    riverSeed: 3,
    campPos: { x: 116, y: 615 },
    waterfallPos: { x: 760, y: 18 }
  },
  4: {
    name: "Autumn Ember Gorge",
    groundBase: "#3b301c",
    groundAlt: "#4b3b21",
    groundGlow: "rgba(251, 191, 36, 0.1)",
    trailFill: "rgba(128, 86, 48, 0.58)",
    trailEdge: "rgba(78, 48, 26, 0.48)",
    waterDeep: "#1e4e6e",
    waterShallow: "#38bdf8",
    waterFoam: "rgba(240, 249, 255, 0.68)",
    treeDark: "#7c2d12",
    treeMid: "#b45309",
    treeLight: "#f59e0b",
    bushColor: "#6c3416",
    wallTop: "#5a3420",
    wallEdge: "#311b10",
    wallAccent: "#fb923c",
    rockBase: "#6e5c4f",
    rockLight: "#9c8574",
    flowerColors: ["#fdba74", "#fef08a", "#fca5a5"],
    ambientVeil: "rgba(28, 16, 8, 0.28)",
    fireflyColor: "251, 191, 36",
    hasWaterfall: true,
    riverSeed: 4,
    campPos: { x: 118, y: 615 },
    waterfallPos: { x: 890, y: 18 }
  },
  5: {
    name: "Misty Pine Sanctuary",
    groundBase: "#152b2a",
    groundAlt: "#1e3a38",
    groundGlow: "rgba(94, 234, 212, 0.08)",
    trailFill: "rgba(78, 72, 66, 0.54)",
    trailEdge: "rgba(44, 41, 38, 0.48)",
    waterDeep: "#113f59",
    waterShallow: "#0d9488",
    waterFoam: "rgba(204, 251, 241, 0.72)",
    treeDark: "#0f2e2b",
    treeMid: "#195249",
    treeLight: "#2d8a7e",
    bushColor: "#143d36",
    wallTop: "#2f3d47",
    wallEdge: "#182228",
    wallAccent: "#5eead4",
    rockBase: "#4f6270",
    rockLight: "#7c94a6",
    flowerColors: ["#99f6e4", "#e0f2fe", "#c4b5fd"],
    ambientVeil: "rgba(6, 18, 22, 0.34)",
    fireflyColor: "94, 234, 212",
    hasWaterfall: true,
    riverSeed: 5,
    campPos: { x: 132, y: 622 },
    waterfallPos: { x: 740, y: 18 }
  },
  6: {
    name: "Twilight Obsidian Grove",
    groundBase: "#14201f",
    groundAlt: "#1d2d2a",
    groundGlow: "rgba(251, 146, 60, 0.08)",
    trailFill: "rgba(62, 48, 44, 0.58)",
    trailEdge: "rgba(32, 24, 24, 0.52)",
    waterDeep: "#172554",
    waterShallow: "#2563eb",
    waterFoam: "rgba(191, 219, 254, 0.65)",
    treeDark: "#142921",
    treeMid: "#1f4232",
    treeLight: "#476e4a",
    bushColor: "#1a2f26",
    wallTop: "#362228",
    wallEdge: "#1c1014",
    wallAccent: "#fb923c",
    rockBase: "#44403c",
    rockLight: "#78716c",
    flowerColors: ["#fde68a", "#fca5a5", "#93c5fd"],
    ambientVeil: "rgba(8, 10, 18, 0.38)",
    fireflyColor: "251, 146, 60",
    hasWaterfall: true,
    riverSeed: 6,
    campPos: { x: 140, y: 685 },
    waterfallPos: { x: 760, y: 18 }
  }
});

class ForestEnvRenderer {
  static getBiome(levelId) {
    return FOREST_BIOMES[levelId] || FOREST_BIOMES[1];
  }

  // Deterministic pseudo-random helper so terrain never flickers
  static hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  static drawTree(ctx, x, y, radius, biome, variant = 0) {
    ctx.save();
    ctx.translate(x, y);

    // Soft cast canopy shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.beginPath();
    ctx.ellipse(radius * 0.25, radius * 0.32, radius * 0.95, radius * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base dark foliage ring
    ctx.fillStyle = biome.treeDark;
    const lobes = variant % 2 === 0 ? 7 : 6;
    ctx.beginPath();
    for (let i = 0; i < lobes * 2; i++) {
      const a = (i / (lobes * 2)) * Math.PI * 2 + variant * 0.4;
      const r = i % 2 === 0 ? radius : radius * 0.78;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Mid foliage crown
    ctx.fillStyle = biome.treeMid;
    ctx.beginPath();
    ctx.arc(-radius * 0.1, -radius * 0.12, radius * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit highlight canopy cluster
    ctx.fillStyle = biome.treeLight;
    ctx.beginPath();
    ctx.arc(-radius * 0.22, -radius * 0.24, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  static drawRock(ctx, x, y, rx, ry, biome, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
    ctx.beginPath();
    ctx.ellipse(2, 3, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = biome.rockBase;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = biome.rockLight;
    ctx.beginPath();
    ctx.ellipse(-rx * 0.22, -ry * 0.22, rx * 0.55, ry * 0.48, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  static drawRiverPath(ctx, W, H, seed) {
    const cx = seed % 2 === 0 ? W * 0.52 : W * 0.64;
    const amp = 46 + (seed % 3) * 14;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(0) * amp, -10);
    for (let y = 0; y <= H + 20; y += 28) {
      const wave = Math.sin((y / H) * Math.PI * 2.1 + seed * 0.9) * amp;
      ctx.lineTo(cx + wave, y);
    }
  }

  static drawWoodenBridge(ctx, x, y, w, h) {
    ctx.save();
    // Bridge shadow over water
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fillRect(x + 3, y + 5, w, h);

    // Timber base planks
    ctx.fillStyle = "#6d4827";
    ctx.fillRect(x, y, w, h);

    // Individual horizontal planks
    ctx.strokeStyle = "#3e2612";
    ctx.lineWidth = 1.4;
    if (w >= h) {
      const plankStep = 10;
      for (let px = x + plankStep; px < x + w; px += plankStep) {
        ctx.beginPath();
        ctx.moveTo(px, y);
        ctx.lineTo(px, y + h);
        ctx.stroke();
      }
      // Side rope/timber railings
      ctx.fillStyle = "#8a5a32";
      ctx.fillRect(x, y, w, 4);
      ctx.fillRect(x, y + h - 4, w, 4);
      // Posts
      ctx.fillStyle = "#4a2c15";
      for (let px = x + 6; px <= x + w - 6; px += 28) {
        ctx.fillRect(px - 2.5, y - 1.5, 5, 7);
        ctx.fillRect(px - 2.5, y + h - 5.5, 5, 7);
      }
    } else {
      const plankStep = 10;
      for (let py = y + plankStep; py < y + h; py += plankStep) {
        ctx.beginPath();
        ctx.moveTo(x, py);
        ctx.lineTo(x + w, py);
        ctx.stroke();
      }
      ctx.fillStyle = "#8a5a32";
      ctx.fillRect(x, y, 4, h);
      ctx.fillRect(x + w - 4, y, 4, h);
    }
    ctx.restore();
  }

  static drawCanvasTent(ctx, x, y, angle = 0, tint = "#d6c3a3") {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.roundRect(-18, -12, 40, 30, 3);
    ctx.fill();

    // Canvas roof left & right slopes
    ctx.fillStyle = tint;
    ctx.strokeStyle = "#5c4a32";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-20, -14, 40, 28, 3);
    ctx.fill();
    ctx.stroke();

    // Shaded side slope for 3D ridge look
    ctx.fillStyle = "rgba(62, 46, 26, 0.22)";
    ctx.fillRect(-20, 0, 40, 14);

    // Ridge pole & guy ropes
    ctx.strokeStyle = "#4a331d";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();

    ctx.restore();
  }

  static drawCampfire(ctx, x, y, pulse) {
    ctx.save();
    ctx.translate(x, y);

    // Warm ground glow
    const glowR = 30 + Math.sin(pulse * 5) * 4;
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, glowR);
    grad.addColorStop(0, "rgba(251, 146, 60, 0.42)");
    grad.addColorStop(0.5, "rgba(245, 158, 11, 0.16)");
    grad.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Ring of stones
    ctx.fillStyle = "#57534e";
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 10, Math.sin(a) * 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crossed logs
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(7, 5);
    ctx.moveTo(7, -5);
    ctx.lineTo(-7, 5);
    ctx.stroke();

    // Flickering flames
    const flicker = Math.sin(pulse * 8) * 1.4;
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5 + flicker * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(flicker * 0.3, -flicker * 0.25, 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  static drawDynamicWaterAndAmbient(ctx, levels, pulse) {
    const biome = ForestEnvRenderer.getBiome(levels.current ? levels.current.id : 1);
    const W = levels.worldWidth;
    const H = levels.worldHeight;

    ctx.save();
    // 1. Subtle animated river shimmer ripples
    const cxBase = biome.riverSeed % 2 === 0 ? W * 0.52 : W * 0.64;
    const amp = 46 + (biome.riverSeed % 3) * 14;
    ctx.strokeStyle = biome.waterFoam;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    for (let i = 0; i < 14; i++) {
      const y = ((i * (H / 12) + pulse * 36) % (H + 20)) - 10;
      const wave = Math.sin((y / H) * Math.PI * 2.1 + biome.riverSeed * 0.9) * amp;
      const rx = cxBase + wave + (ForestEnvRenderer.hash(i * 19 + biome.riverSeed) - 0.5) * 32;
      ctx.globalAlpha = 0.28 + 0.16 * Math.sin(pulse * 3 + i);
      ctx.beginPath();
      ctx.moveTo(rx - 4, y);
      ctx.lineTo(rx - 4, y + 11);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 2. Animated waterfall crest & foam pool near top edge
    if (biome.hasWaterfall) {
      const wx = cxBase + Math.sin(biome.riverSeed * 0.9) * amp;
      const wy = 22;
      const wfGrad = ctx.createRadialGradient(wx, wy + 18, 4, wx, wy + 18, 36);
      wfGrad.addColorStop(0, "rgba(224, 242, 254, 0.55)");
      wfGrad.addColorStop(0.55, "rgba(186, 230, 253, 0.2)");
      wfGrad.addColorStop(1, "rgba(186, 230, 253, 0)");
      ctx.fillStyle = wfGrad;
      ctx.beginPath();
      ctx.arc(wx, wy + 18, 36, 0, Math.PI * 2);
      ctx.fill();

      // Falling water streaks
      ctx.strokeStyle = "rgba(240, 249, 255, 0.72)";
      ctx.lineWidth = 2.2;
      for (let s = -2; s <= 2; s++) {
        const offset = (pulse * 52 + (s + 3) * 9) % 24;
        ctx.beginPath();
        ctx.moveTo(wx + s * 7.5, wy - 8 + offset * 0.35);
        ctx.lineTo(wx + s * 7.5, wy + 10 + offset * 0.65);
        ctx.stroke();
      }
    }

    // 3. Flickering forest campfires
    if (biome.campPos) {
      ForestEnvRenderer.drawCampfire(ctx, biome.campPos.x, biome.campPos.y, pulse);
    }

    // 4. Gently drifting fireflies / sunlit pollen
    for (let i = 0; i < 18; i++) {
      const fx = (ForestEnvRenderer.hash(i * 31 + biome.riverSeed * 7) * W + Math.sin(pulse * 0.6 + i) * 28 + W) % W;
      const fy = (ForestEnvRenderer.hash(i * 47 + biome.riverSeed * 11) * H + Math.cos(pulse * 0.5 + i * 1.3) * 22 + H) % H;
      const glow = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(pulse * 2.2 + i * 1.7));
      ctx.fillStyle = `rgba(${biome.fireflyColor}, ${glow})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8 + (i % 2) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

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
 * Manages persisted user settings (music, SFX, patrol visibility, touch controls).
 */
const DIFFICULTY_PROFILES = Object.freeze({
  easy: {
    label: "EASY",
    guardSpeedScale: 0.72,
    visionScale: 0.78,
    detectionScale: 0.58,
    suspicionDecayScale: 1.35,
    timeLimitScale: 1.5,
    laserOnScale: 0.7,
    laserOffScale: 1.35,
    barrierSpeedScale: 0.7
  },
  normal: {
    label: "NORMAL",
    guardSpeedScale: 1.0,
    visionScale: 1.0,
    detectionScale: 1.0,
    suspicionDecayScale: 1.0,
    timeLimitScale: 1.0,
    laserOnScale: 1.0,
    laserOffScale: 1.0,
    barrierSpeedScale: 1.0
  },
  hard: {
    label: "HARD",
    guardSpeedScale: 1.12,
    visionScale: 1.08,
    detectionScale: 1.22,
    suspicionDecayScale: 0.85,
    timeLimitScale: 0.9,
    laserOnScale: 1.15,
    laserOffScale: 0.85,
    barrierSpeedScale: 1.15
  }
});

class SettingsSystem {
  constructor() {
    this.defaults = {
      musicEnabled: true,
      musicVolume: 0.55,
      sfxEnabled: true,
      showPatrolPaths: true,
      dynamicLighting: true,
      touchMode: "auto",
      difficulty: "easy"
    };
    this.data = this.load();
  }

  getDifficultyProfile() {
    return DIFFICULTY_PROFILES[this.data.difficulty] || DIFFICULTY_PROFILES.easy;
  }

  load() {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.SETTINGS_KEY);
      if (!raw) return { ...this.defaults };
      const parsed = JSON.parse(raw);
      return {
        musicEnabled: typeof parsed.musicEnabled === "boolean" ? parsed.musicEnabled : this.defaults.musicEnabled,
        musicVolume: typeof parsed.musicVolume === "number" ? Math.max(0, Math.min(1, parsed.musicVolume)) : this.defaults.musicVolume,
        sfxEnabled: typeof parsed.sfxEnabled === "boolean" ? parsed.sfxEnabled : this.defaults.sfxEnabled,
        showPatrolPaths: typeof parsed.showPatrolPaths === "boolean" ? parsed.showPatrolPaths : this.defaults.showPatrolPaths,
        dynamicLighting: typeof parsed.dynamicLighting === "boolean" ? parsed.dynamicLighting : this.defaults.dynamicLighting,
        touchMode: ["auto", "on", "off"].includes(parsed.touchMode) ? parsed.touchMode : this.defaults.touchMode,
        difficulty: ["easy", "normal", "hard"].includes(parsed.difficulty) ? parsed.difficulty : this.defaults.difficulty
      };
    } catch {
      return { ...this.defaults };
    }
  }

  save() {
    try {
      localStorage.setItem(GAME_CONFIG.SETTINGS_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
}

/**
 * Synthesizes subtle tactical feedback and ambient stealth music via Web Audio API.
 */
class AudioSystem {
  constructor(settings) {
    this.settings = settings;
    this.enabled = settings ? settings.data.sfxEnabled : true;
    this.musicEnabled = settings ? settings.data.musicEnabled : true;
    this.musicVolume = settings ? settings.data.musicVolume : 0.55;
    this.ctx = null;
    this.musicGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  unlock() {
    if (!this.enabled && !this.musicEnabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicEnabled ? this.musicVolume * 0.22 : 0;
        this.musicGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().then(() => {
        if (this.musicEnabled) this.startMusic();
      }).catch(() => {});
    } else if (this.ctx && this.ctx.state === "running" && this.musicEnabled) {
      this.startMusic();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.settings) {
      this.settings.data.sfxEnabled = this.enabled;
      this.settings.save();
    }
    return this.enabled;
  }

  setSfxEnabled(val) {
    this.enabled = Boolean(val);
    if (this.settings) {
      this.settings.data.sfxEnabled = this.enabled;
      this.settings.save();
    }
  }

  setMusicEnabled(val) {
    this.musicEnabled = Boolean(val);
    if (this.settings) {
      this.settings.data.musicEnabled = this.musicEnabled;
      this.settings.save();
    }
    if (this.musicEnabled) {
      this.unlock();
      this.startMusic();
    } else {
      this.stopMusic();
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicEnabled ? this.musicVolume * 0.22 : 0,
        this.ctx.currentTime,
        0.05
      );
    }
    return this.musicEnabled;
  }

  notifyIntelCollected() {
    if (this.economy) {
      this.economy.addCoins(25);
      this.syncEconomyUI();
    }
    const done = this.levels.collectedCount();
    const total = this.levels.objectives.length;
    const left = total - done;
    if (left > 0) {
      this.renderer.showIntelToast(
        `INTEL COLLECTED (${done}/${total})`,
        `${left} remaining — follow the glowing yellow arrow & minimap dots!`,
        "#fde047",
        3.2
      );
    } else if (this.levels.allObjectivesCollected()) {
      this.renderer.showIntelToast(
        `ALL INTEL COLLECTED (${done}/${total})`,
        "Proceed to the green EXIT to complete this level!",
        "#34d399",
        3.8
      );
    } else {
      const missing = this.levels.getMissingExitRequirements().join(" · ");
      this.renderer.showIntelToast(
        `ALL INTEL COLLECTED (${done}/${total})`,
        `Still needed: ${missing} — then head to the green EXIT!`,
        "#38bdf8",
        3.8
      );
    }
  }

  toggleMusic() {
    return this.setMusicEnabled(!this.musicEnabled);
  }

  setMusicVolume(vol) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.settings) {
      this.settings.data.musicVolume = this.musicVolume;
      this.settings.save();
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(
        this.musicEnabled ? this.musicVolume * 0.22 : 0,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  startMusic() {
    if (!this.musicEnabled || !this.ctx || this.musicTimer !== null) return;
    const bassNotes = [73.42, 73.42, 87.31, 82.41, 73.42, 73.42, 98.0, 92.5];
    const arpNotes = [293.66, 349.23, 440.0, 349.23, 293.66, 329.63, 392.0, 440.0];

    const triggerStep = () => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== "running") return;
      const now = this.ctx.currentTime;
      const step = this.musicStep % bassNotes.length;
      this.musicStep += 1;

      // Low stealth sub-pulse
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassEnv = this.ctx.createGain();
      bassOsc.type = "triangle";
      bassOsc.frequency.setValueAtTime(bassNotes[step], now);
      bassFilter.type = "lowpass";
      bassFilter.frequency.setValueAtTime(240, now);

      bassEnv.gain.setValueAtTime(0.001, now);
      bassEnv.gain.linearRampToValueAtTime(0.32, now + 0.04);
      bassEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      bassOsc.connect(bassFilter);
      bassFilter.connect(bassEnv);
      bassEnv.connect(this.musicGain);
      bassOsc.start(now);
      bassOsc.stop(now + 0.44);

      // Subtle tactical synth ping on alternating steps
      if (step % 2 === 0) {
        const arpOsc = this.ctx.createOscillator();
        const arpFilter = this.ctx.createBiquadFilter();
        const arpEnv = this.ctx.createGain();
        arpOsc.type = "sine";
        arpOsc.frequency.setValueAtTime(arpNotes[step], now);
        arpFilter.type = "lowpass";
        arpFilter.frequency.setValueAtTime(900, now);

        arpEnv.gain.setValueAtTime(0.001, now);
        arpEnv.gain.linearRampToValueAtTime(0.14, now + 0.03);
        arpEnv.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

        arpOsc.connect(arpFilter);
        arpFilter.connect(arpEnv);
        arpEnv.connect(this.musicGain);
        arpOsc.start(now);
        arpOsc.stop(now + 0.38);
      }
    };

    triggerStep();
    this.musicTimer = setInterval(triggerStep, 460);
  }

  stopMusic() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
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

  playMenuMove() {
    this.playTone(460, 0.045, "sine", 0.025, 520);
  }

  playMenuClick() {
    this.playTone(540, 0.075, "triangle", 0.05, 760);
  }

  playPickup() {
    this.playTone(580, 0.11, "triangle", 0.07, 880);
  }

  playCaution(level = 0.5) {
    const freq = 380 + Math.max(0, Math.min(1, level)) * 240;
    this.playTone(freq, 0.12, "triangle", 0.05, freq + 70);
  }

  playEvaded() {
    this.playTone(440, 0.1, "sine", 0.035, 330);
  }

  playAlert() {
    this.playTone(740, 0.16, "sawtooth", 0.08, 420);
    setTimeout(() => this.playTone(560, 0.28, "sawtooth", 0.08, 190), 140);
  }

  playClear() {
    this.playTone(520, 0.12, "triangle", 0.07, 780);
    setTimeout(() => this.playTone(780, 0.18, "triangle", 0.07, 1040), 110);
  }
}

/**
 * Renders the animated stealth operative preview inside the Main Menu hero panel.
 */
class MenuCharacterPreview {
  constructor(canvas, assets) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.assets = assets;
    this.time = 0;
  }

  updateAndRender(dt) {
    if (!this.ctx || !this.canvas) return;
    this.time += dt;

    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, w, h);

    // Tactical radar concentric rings
    ctx.save();
    for (let r = 34; r <= 88; r += 26) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(34, 211, 238, 0.16)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Crosshairs
    ctx.beginPath();
    ctx.moveTo(cx - 94, cy);
    ctx.lineTo(cx + 94, cy);
    ctx.moveTo(cx, cy - 94);
    ctx.lineTo(cx, cy + 94);
    ctx.strokeStyle = "rgba(34, 211, 238, 0.1)";
    ctx.stroke();

    // Sweeping stealth scanner arc
    const sweepAngle = this.time * 1.35;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 88, sweepAngle, sweepAngle + 0.55);
    ctx.closePath();
    ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
    ctx.fill();

    // Expanding acoustic stealth pulse
    const ripple = (this.time * 0.7) % 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 24 + ripple * 56, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - ripple) * 0.42})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated breathing + patrol look sweep for the operative character
    const bobY = Math.sin(this.time * 2.6) * 3.5;
    const lookAngle = Math.sin(this.time * 1.1) * 0.55 - Math.PI / 6;

    ctx.translate(cx, cy + bobY);
    ctx.rotate(lookAngle);

    // Subtle operative tactical flashlight/visor cone
    const coneGrad = ctx.createRadialGradient(8, 0, 4, 8, 0, 62);
    coneGrad.addColorStop(0, "rgba(34, 211, 238, 0.24)");
    coneGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 62, -0.34, 0.34);
    ctx.closePath();
    ctx.fillStyle = coneGrad;
    ctx.fill();

    const sprite = this.assets.get("player");
    const previewProfile = this.profile || HumanCharacterRenderer.buildProfile("player");
    HumanCharacterRenderer.draw(ctx, previewProfile, {
      walkPhase: this.time * 3.1,
      idlePhase: this.time * 2.6,
      isMoving: false,
      runBlend: 0,
      crouchBlend: 0,
      scale: 2.05
    });
    void sprite;

    ctx.restore();
  }
}

/**
 * Handles keyboard and mobile touch D-pad input uniformly.
 */
class InputSystem {
  constructor() {
    this.keys = new Set();
    this.pointerDirs = new Map();
    this.dirButtons = new Map();
    this.touchSneak = false;
    this.crouchToggled = false;
    this.sneakBtn = null;
    this.interactBtn = null;
    this.listeners = new Map();
  }

  isFormTarget(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  syncDpadVisuals() {
    const activeDirs = new Set(this.pointerDirs.values());
    for (const [dir, btn] of this.dirButtons.entries()) {
      btn.classList.toggle("is-active", activeDirs.has(dir));
    }
  }

  clearMovementInputs() {
    this.keys.clear();
    this.pointerDirs.clear();
    this.syncDpadVisuals();
  }

  bind(touchContainer, sneakBtn, interactBtn, canvasEl) {
    this.sneakBtn = sneakBtn || null;
    this.interactBtn = interactBtn || null;

    window.addEventListener("keydown", (e) => {
      const code = e.code;
      const inForm = this.isFormTarget(e.target);

      if (!inForm && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter", "NumpadEnter"].includes(code)) {
        e.preventDefault();
      }
      if (inForm) return;

      const wasDown = this.keys.has(code);
      this.keys.add(code);
      if (!wasDown) {
        if (code === "KeyC") {
          this.toggleCrouch();
        } else if (code === "KeyE" || code === "KeyF" || code === "Enter" || code === "NumpadEnter") {
          this.emit("interact", code);
        }
        this.emit("keydown", code);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener("blur", () => this.clearMovementInputs());
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.clearMovementInputs();
    });

    if (canvasEl) {
      canvasEl.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    if (touchContainer) {
      touchContainer.addEventListener("contextmenu", (e) => e.preventDefault());
      const dpad = touchContainer.querySelector(".dpad");
      const dirButtons = touchContainer.querySelectorAll("[data-dir]");
      dirButtons.forEach((btn) => {
        this.dirButtons.set(btn.dataset.dir, btn);
      });

      const resolveDirAtPoint = (clientX, clientY) => {
        const el = document.elementFromPoint(clientX, clientY);
        const dirBtn = el ? el.closest("[data-dir]") : null;
        return dirBtn ? dirBtn.dataset.dir : null;
      };

      const dpadTarget = dpad || touchContainer;
      dpadTarget.addEventListener("pointerdown", (e) => {
        const dir = resolveDirAtPoint(e.clientX, e.clientY);
        if (!dir) return;
        e.preventDefault();
        this.pointerDirs.set(e.pointerId, dir);
        this.syncDpadVisuals();
      });

      window.addEventListener("pointermove", (e) => {
        if (!this.pointerDirs.has(e.pointerId)) return;
        const dir = resolveDirAtPoint(e.clientX, e.clientY);
        if (dir) {
          this.pointerDirs.set(e.pointerId, dir);
        } else {
          this.pointerDirs.delete(e.pointerId);
        }
        this.syncDpadVisuals();
      });

      const releasePointer = (e) => {
        if (!this.pointerDirs.has(e.pointerId)) return;
        this.pointerDirs.delete(e.pointerId);
        this.syncDpadVisuals();
      };
      window.addEventListener("pointerup", releasePointer);
      window.addEventListener("pointercancel", releasePointer);
    }

    if (sneakBtn) {
      sneakBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.toggleCrouch();
      });
      // Fallback for keyboard Enter/Space activation on focused button
      sneakBtn.addEventListener("keydown", (e) => {
        if (e.code === "Enter" || e.code === "Space") {
          e.preventDefault();
          this.toggleCrouch();
        }
      });
    }

    if (interactBtn) {
      let lastInteractAt = 0;
      const triggerInteract = (source) => {
        const now = performance.now();
        if (now - lastInteractAt < 220) return;
        lastInteractAt = now;
        this.emit("interact", source);
      };
      interactBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        interactBtn.classList.add("is-active");
        triggerInteract("touch");
      });
      interactBtn.addEventListener("click", (e) => {
        e.preventDefault();
        triggerInteract("touch-click");
      });
      const clearInteractActive = () => interactBtn.classList.remove("is-active");
      interactBtn.addEventListener("pointerup", clearInteractActive);
      interactBtn.addEventListener("pointercancel", clearInteractActive);
      interactBtn.addEventListener("pointerleave", clearInteractActive);
      interactBtn.addEventListener("keydown", (e) => {
        if (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "Space") {
          e.preventDefault();
          triggerInteract("touch-key");
        }
      });
    }
  }

  toggleCrouch() {
    this.touchSneak = !(this.touchSneak || this.crouchToggled);
    this.crouchToggled = false;
    if (this.sneakBtn) {
      this.sneakBtn.setAttribute("aria-pressed", String(this.touchSneak));
    }
  }

  resetToggles() {
    this.touchSneak = false;
    this.crouchToggled = false;
    if (this.sneakBtn) {
      this.sneakBtn.setAttribute("aria-pressed", "false");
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
    const activeTouchDirs = new Set(this.pointerDirs.values());

    if (this.keys.has("KeyW") || this.keys.has("ArrowUp") || activeTouchDirs.has("up")) y -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown") || activeTouchDirs.has("down")) y += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft") || activeTouchDirs.has("left")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight") || activeTouchDirs.has("right")) x += 1;

    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }

    const sneaking =
      this.touchSneak ||
      this.crouchToggled ||
      this.keys.has("ShiftLeft") ||
      this.keys.has("ShiftRight");

    return { x, y, sneaking, hasMoveInput: length > 0 };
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

  resolveCircleCircle(a, b, minGap = 0) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const minDist = a.radius + b.radius + minGap;
    const distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist) return false;

    const dist = Math.sqrt(distSq);
    const nx = dist > 0.0001 ? dx / dist : 1;
    const ny = dist > 0.0001 ? dy / dist : 0;
    const push = (minDist - dist) * 0.5;
    a.x -= nx * push;
    a.y -= ny * push;
    b.x += nx * push;
    b.y += ny * push;
    return true;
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
    if (dist > range) {
      return { visible: false, inCone: false, blockedByObstacle: false, distance: dist, hitPoint: null };
    }

    const angleToTarget = Math.atan2(dy, dx);
    const angleDiff = Math.abs(this.normalizeAngle(angleToTarget - facingAngle));
    if (angleDiff > fov * 0.5) {
      return { visible: false, inCone: false, blockedByObstacle: false, distance: dist, hitPoint: null };
    }

    const rayHit = this.castVisionRay(originX, originY, angleToTarget, dist, walls);
    const clearLos = rayHit.distance >= dist - 1.5;
    return {
      visible: clearLos,
      inCone: true,
      blockedByObstacle: !clearLos,
      distance: dist,
      hitPoint: { x: rayHit.x, y: rayHit.y }
    };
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
    this.hideSpeed = 84;
    this.reset(spawn);
  }

  reset(spawn) {
    this.x = spawn.x;
    this.y = spawn.y;
    this.renderX = spawn.x;
    this.renderY = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.isSneaking = false;
    this.isMoving = false;
    this.isInCover = false;
    this.isHiding = false;
    this.hiddenLocker = null;
    this.escapeProgress = 0;
    this.stance = PLAYER_STANCES.STANDING;
    this.crouchBlend = 0;
    this.runBlend = 0;
    this.walkPhase = 0;
    this.idlePhase = 0;
    this.profile = HumanCharacterRenderer.buildProfile("player");
    this.noiseRadius = 0;
    this.pulsePhase = 0;
    this.trailTimer = 0;
    this.trail = [];
    this.cloakTimer = 0;
    this.speedBoostTimer = 0;
    this.radarTimer = 0;
  }

  isInvisible() {
    return Boolean(this.hiddenLocker) || this.cloakTimer > 0;
  }

  enterLocker(locker) {
    this.hiddenLocker = locker;
    this.vx = 0;
    this.vy = 0;
    this.isMoving = false;
    this.isSneaking = true;
    this.isHiding = true;
    this.noiseRadius = 0;
    this.stance = PLAYER_STANCES.HIDING;
    this.x = locker.x + locker.w / 2;
    this.y = locker.y + locker.h / 2;
  }

  exitLocker(colliders, bounds) {
    if (!this.hiddenLocker) return;
    const locker = this.hiddenLocker;
    this.hiddenLocker = null;
    // Step slightly outside the locker toward open floor
    const exitX = locker.x + locker.w / 2 + Math.cos(this.angle) * 10;
    const exitY = locker.y + locker.h / 2 + Math.sin(this.angle) * 10;
    this.x = exitX;
    this.y = exitY;
    for (let pass = 0; pass < 2; pass++) {
      for (const blocker of colliders) {
        CollisionSystem.resolveCircleRect(this, blocker);
      }
    }
    const pad = GAME_CONFIG.WALL_THICKNESS + this.radius;
    this.x = CollisionSystem.clamp(this.x, pad, bounds.width - pad);
    this.y = CollisionSystem.clamp(this.y, pad, bounds.height - pad);
  }

  update(dt, input, colliders, bounds, hideZones = [], obstacles = []) {
    this.cloakTimer = Math.max(0, (this.cloakTimer || 0) - dt);
    this.speedBoostTimer = Math.max(0, (this.speedBoostTimer || 0) - dt);
    this.radarTimer = Math.max(0, (this.radarTimer || 0) - dt);

    // Locked safely inside a stealth locker until player interacts to exit
    if (this.hiddenLocker) {
      this.vx = 0;
      this.vy = 0;
      this.isMoving = false;
      this.isSneaking = true;
      this.isInCover = true;
      this.isHiding = true;
      this.noiseRadius = 0;
      this.stance = PLAYER_STANCES.HIDING;
      this.x = this.hiddenLocker.x + this.hiddenLocker.w / 2;
      this.y = this.hiddenLocker.y + this.hiddenLocker.h / 2;
      const lerp = Math.min(1, dt * 24);
      this.renderX += (this.x - this.renderX) * lerp;
      this.renderY += (this.y - this.renderY) * lerp;
      this.crouchBlend += (1 - this.crouchBlend) * Math.min(1, dt * 12);
      this.idlePhase += dt * 3.2;
      return;
    }

    const move = input.getMovementVector();
    this.isSneaking = move.sneaking;
    const hasInput = move.x !== 0 || move.y !== 0;

    // Determine cover & hiding state before computing target speed
    this.isInCover = hideZones.some(
      (zone) => zone.kind !== "locker" && CollisionSystem.circleCenterInRect(this, zone)
    );
    this.isHiding = this.isSneaking && this.isInCover;

    const speedMult = this.speedBoostTimer > 0 ? 1.55 : 1;
    const maxSpeed = (this.isHiding
      ? this.hideSpeed
      : this.isSneaking
        ? this.sneakSpeed
        : this.baseSpeed) * speedMult;

    const targetVx = move.x * maxSpeed;
    const targetVy = move.y * maxSpeed;
    const accelRate = hasInput ? 18 : 20;
    const blend = Math.min(1, dt * accelRate);

    this.vx += (targetVx - this.vx) * blend;
    this.vy += (targetVy - this.vy) * blend;

    if (!hasInput && Math.hypot(this.vx, this.vy) < 4) {
      this.vx = 0;
      this.vy = 0;
    }

    const currentSpeed = Math.hypot(this.vx, this.vy);
    this.isMoving = currentSpeed > 8;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Pushable obstacles react smoothly to player contact while remaining bounded by walls & map edges
    if (hasInput && obstacles.length > 0) {
      for (const obs of obstacles) {
        if (!obs.pushable) continue;
        const closestX = CollisionSystem.clamp(this.x, obs.x, obs.x + obs.w);
        const closestY = CollisionSystem.clamp(this.y, obs.y, obs.y + obs.h);
        const dx = this.x - closestX;
        const dy = this.y - closestY;
        const dist = Math.hypot(dx, dy);
        if (dist < this.radius + 1.5) {
          const pushSpeed = 68 * dt;
          const pushX = move.x * pushSpeed;
          const pushY = move.y * pushSpeed;
          obs.x += pushX;
          obs.y += pushY;

          // Keep pushed obstacle inside map walls and out of other static colliders
          const wt = GAME_CONFIG.WALL_THICKNESS;
          obs.x = CollisionSystem.clamp(obs.x, wt, bounds.width - wt - obs.w);
          obs.y = CollisionSystem.clamp(obs.y, wt, bounds.height - wt - obs.h);
          for (const blocker of colliders) {
            if (blocker === obs) continue;
            if (
              obs.x < blocker.x + blocker.w &&
              obs.x + obs.w > blocker.x &&
              obs.y < blocker.y + blocker.h &&
              obs.y + obs.h > blocker.y
            ) {
              obs.x -= pushX;
              obs.y -= pushY;
              break;
            }
          }
        }
      }
    }

    // Two-pass collision resolution prevents snagging on wall/obstacle corners
    for (let pass = 0; pass < 2; pass++) {
      for (const blocker of colliders) {
        CollisionSystem.resolveCircleRect(this, blocker);
      }
    }

    // Enforce explicit playfield movement boundaries inside perimeter walls
    const pad = GAME_CONFIG.WALL_THICKNESS + this.radius;
    this.x = CollisionSystem.clamp(this.x, pad, bounds.width - pad);
    this.y = CollisionSystem.clamp(this.y, pad, bounds.height - pad);

    // Re-evaluate cover after boundary/collision clamping
    this.isInCover = hideZones.some(
      (zone) => zone.kind !== "locker" && CollisionSystem.circleCenterInRect(this, zone)
    );
    this.isHiding = this.isSneaking && this.isInCover;

    if (this.isHiding) {
      this.stance = PLAYER_STANCES.HIDING;
    } else if (this.isSneaking) {
      this.stance = PLAYER_STANCES.CROUCHING;
    } else if (this.isMoving && currentSpeed >= 182) {
      this.stance = PLAYER_STANCES.RUNNING;
    } else if (this.isMoving) {
      this.stance = PLAYER_STANCES.WALKING;
    } else {
      this.stance = PLAYER_STANCES.STANDING;
    }

    // Smooth visual interpolation & stance animations
    const lerp = Math.min(1, dt * 28);
    this.renderX += (this.x - this.renderX) * lerp;
    this.renderY += (this.y - this.renderY) * lerp;

    const targetCrouch = this.isSneaking ? 1 : 0;
    this.crouchBlend += (targetCrouch - this.crouchBlend) * Math.min(1, dt * 12);
    const targetRun = this.isMoving && !this.isSneaking && !this.isHiding
      ? CollisionSystem.clamp((currentSpeed - 115) / (this.baseSpeed - 115), 0, 1)
      : 0;
    this.runBlend += (targetRun - this.runBlend) * Math.min(1, dt * 10);
    this.idlePhase += dt * 3.2;

    if (this.isMoving) {
      const moveAngle = hasInput ? Math.atan2(move.y, move.x) : Math.atan2(this.vy, this.vx);
      const diff = CollisionSystem.normalizeAngle(moveAngle - this.angle);
      this.angle = CollisionSystem.normalizeAngle(this.angle + diff * Math.min(1, dt * 15));
      this.walkPhase += dt * (currentSpeed * (0.072 + this.runBlend * 0.028));
      this.pulsePhase += dt * (this.isSneaking ? 4 : 8 + this.runBlend * 2.5);
      this.noiseRadius = this.isHiding ? 0 : this.isSneaking ? 34 : 78;
    } else {
      this.noiseRadius = Math.max(0, this.noiseRadius - dt * 180);
    }

    // Update stealth motion trail
    this.trailTimer += dt;
    if (this.isMoving && !this.isHiding && this.trailTimer >= (this.isSneaking ? 0.095 : 0.05)) {
      this.trailTimer = 0;
      this.trail.push({
        x: this.renderX,
        y: this.renderY,
        life: 0.34,
        maxLife: 0.34,
        sneak: this.isSneaking
      });
      if (this.trail.length > 10) this.trail.shift();
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life -= dt;
      if (this.trail[i].life <= 0) {
        this.trail.splice(i, 1);
      }
    }
  }

  render(ctx, assets) {
    // When concealed inside a closed locker, draw only a subtle stealth presence indicator
    if (this.hiddenLocker) {
      ctx.save();
      const pulse = 0.5 + 0.35 * Math.sin(this.idlePhase * 2);
      ctx.beginPath();
      ctx.arc(this.renderX, this.renderY, 10, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(52, 211, 153, ${pulse})`;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Render fading movement trail under operative
    for (const node of this.trail) {
      const alpha = (node.life / node.maxLife) * (node.sneak ? 0.14 : 0.24);
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.sneak ? 3.5 : 5, 0, Math.PI * 2);
      ctx.fillStyle = node.sneak
        ? `rgba(16, 185, 129, ${alpha})`
        : `rgba(34, 211, 238, ${alpha})`;
      ctx.fill();
    }

    ctx.save();
    ctx.translate(this.renderX, this.renderY);

    // Ground contact shadow shrinks slightly when crouched/hidden
    const shadowScale = 1 - this.crouchBlend * 0.12;
    ctx.beginPath();
    ctx.ellipse(2, 4, this.radius * 0.95 * shadowScale, this.radius * 0.8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
    ctx.fill();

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

    // Protective shadow-cover / gadget aura rings
    if (this.cloakTimer > 0) {
      const p = 0.55 + 0.35 * Math.sin(this.idlePhase * 4.0);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 9, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(167, 139, 250, ${p})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (this.speedBoostTimer > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 12, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (this.radarTimer > 0) {
      const rp = (this.idlePhase * 0.45) % 1;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 10 + rp * 44, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${(1 - rp) * 0.65})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    if (this.isHiding) {
      const shieldPulse = 0.55 + 0.35 * Math.sin(this.idlePhase * 2.2);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(16, 185, 129, ${shieldPulse})`;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(this.angle);

    // Suppressed forward visor beam when hidden, bright tactical beam otherwise
    if (!this.isHiding) {
      const beamLen = 58 - this.crouchBlend * 12;
      const visorGrad = ctx.createRadialGradient(6, 0, 2, 6, 0, beamLen);
      visorGrad.addColorStop(
        0,
        this.isSneaking ? "rgba(16, 185, 129, 0.25)" : "rgba(34, 211, 238, 0.24)"
      );
      visorGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, beamLen, -0.36, 0.36);
      ctx.closePath();
      ctx.fillStyle = visorGrad;
      ctx.fill();
    }

    // Directional animation offsets & human character rendering
    const breathe = this.isMoving ? 0 : Math.sin(this.idlePhase) * 0.025;
    const scale = 1.08 - this.crouchBlend * 0.1 + breathe;

    ctx.save();
    if (this.escapeProgress > 0) {
      ctx.globalAlpha = Math.max(0, 1 - this.escapeProgress * 0.9);
      const lift = -this.escapeProgress * 18;
      ctx.translate(lift * Math.cos(-this.angle), lift * Math.sin(-this.angle));
    } else if (this.cloakTimer > 0) {
      ctx.globalAlpha = 0.32;
    } else if (this.isHiding) {
      ctx.globalAlpha = 0.64;
    }

    HumanCharacterRenderer.draw(ctx, this.profile || HumanCharacterRenderer.buildProfile("player"), {
      walkPhase: this.walkPhase,
      idlePhase: this.idlePhase,
      isMoving: this.isMoving,
      runBlend: this.runBlend,
      crouchBlend: this.crouchBlend,
      isHiding: this.isHiding,
      isSneaking: this.isSneaking,
      accentOverride: this.isHiding ? "#34d399" : this.isSneaking ? "#10b981" : "#22d3ee",
      scale
    });
    void assets;

    // Subtle crisp forward directional indicator chevron
    ctx.beginPath();
    ctx.moveTo(this.radius + 5, 0);
    ctx.lineTo(this.radius, -3.5);
    ctx.lineTo(this.radius, 3.5);
    ctx.closePath();
    ctx.fillStyle = this.isSneaking ? "#34d399" : "#22d3ee";
    ctx.fill();

    ctx.restore();
    ctx.restore();

    // Floating micro-label when hidden in cover
    if (this.isHiding) {
      ctx.save();
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#34d399";
      ctx.fillText("HIDDEN", this.renderX, this.renderY - 23);
      ctx.restore();
    }
  }
}

/**
 * Reusable Patrol Guard entity with waypoint patterns and occluded vision cones.
 */
const HUMAN_GUARD_ROSTER = Object.freeze([
  // 0: Forest Guard (Ranger Hat, olive coat, beard)
  {
    preset: "forest_guard",
    label: "FOREST GUARD",
    overrides: { skin: "#dfb08c", skinShade: "#b8825c", hair: "#4a3222", hairHighlight: "#6b4a33", hairStyle: "short", hatStyle: "ranger_hat", outfitPrimary: "#2f5233", outfitSecondary: "#1f3822", outfitAccent: "#a3e635", facialHair: true }
  },
  // 1: Hunter (Hooded russet cloak, quiver & bow, dark braid)
  {
    preset: "hunter",
    label: "HUNTER",
    overrides: { skin: "#c68e68", skinShade: "#9d6846", hair: "#261a14", hairHighlight: "#4a3327", hairStyle: "braid", hatStyle: "hood", outfitPrimary: "#6b3724", outfitSecondary: "#3e1e13", outfitAccent: "#f59e0b", scarfColor: "#b45309" }
  },
  // 2: Patrol Officer (Navy tactical uniform, patrol cap, sidepart)
  {
    preset: "patrol",
    label: "PATROL",
    overrides: { skin: "#f0c8a8", skinShade: "#cf9e7a", hair: "#2c221e", hairHighlight: "#544139", hairStyle: "sidepart", hatStyle: "cap", outfitPrimary: "#334155", outfitSecondary: "#1e293b", outfitAccent: "#fb7185" }
  },
  // 3: Female Forest Guard (No hat, messy auburn hair, moss vest)
  {
    preset: "forest_guard",
    label: "FOREST GUARD",
    overrides: { skin: "#e8be9e", skinShade: "#c4926c", hair: "#7c2d12", hairHighlight: "#b45309", hairStyle: "bun", hatStyle: "none", outfitPrimary: "#365314", outfitSecondary: "#1a2e05", outfitAccent: "#84cc16", scarfColor: "#65a30d" }
  },
  // 4: Stalker Hunter (Dark charcoal cloak, hood off, messy black hair)
  {
    preset: "hunter",
    label: "HUNTER",
    overrides: { skin: "#9e6b4b", skinShade: "#754b32", hair: "#171717", hairHighlight: "#404040", hairStyle: "messy", hatStyle: "none", outfitPrimary: "#44403c", outfitSecondary: "#292524", outfitAccent: "#fb923c", scarfColor: "#7c2d12", facialHair: true }
  },
  // 5: Citadel Patrol (Crimson-slate officer uniform, blonde ponytail, cap)
  {
    preset: "patrol",
    label: "PATROL",
    overrides: { skin: "#f2d2b6", skinShade: "#d4a882", hair: "#b0894c", hairHighlight: "#d6b57a", hairStyle: "ponytail", hatStyle: "cap", outfitPrimary: "#4c1d24", outfitSecondary: "#2c1115", outfitAccent: "#f43f5e", scarfColor: "#7f1d1d" }
  },
  // 6: Veteran Forest Guard (Dark skin, ranger hat, grey-brown beard)
  {
    preset: "forest_guard",
    label: "FOREST GUARD",
    overrides: { skin: "#8a5a3c", skinShade: "#633c24", hair: "#3f3f46", hairHighlight: "#71717a", hairStyle: "short", hatStyle: "ranger_hat", outfitPrimary: "#3f4f38", outfitSecondary: "#232e1e", outfitAccent: "#bef264", facialHair: true }
  },
  // 7: Crimson Hunter (Deep pine-crimson cloak, hood, silver hair fringe)
  {
    preset: "hunter",
    label: "HUNTER",
    overrides: { skin: "#e0b695", skinShade: "#b88a68", hair: "#52525b", hairHighlight: "#a1a1aa", hairStyle: "sidepart", hatStyle: "hood", outfitPrimary: "#1f4037", outfitSecondary: "#10241f", outfitAccent: "#f97316", scarfColor: "#9a3412" }
  }
]);

class Guard {
  constructor(config, worldBounds = null, meta = {}) {
    this.config = config;
    this.worldBounds = worldBounds || {
      width: GAME_CONFIG.WORLD_WIDTH,
      height: GAME_CONFIG.WORLD_HEIGHT
    };
    const roleHint = (config.characterType || "").toLowerCase();
    const idHint = (config.id || "").toLowerCase();
    const levelOffset = ((meta.levelId || 1) - 1) * 2;
    const guardIdx = meta.guardIndex || 0;
    let rosterEntry = HUMAN_GUARD_ROSTER[(levelOffset + guardIdx) % HUMAN_GUARD_ROSTER.length];
    if (roleHint === "hunter" || idHint.includes("hunter") || idHint.includes("stalker") || idHint.includes("interceptor")) {
      const hunterPool = HUMAN_GUARD_ROSTER.filter((r) => r.preset === "hunter");
      rosterEntry = hunterPool[guardIdx % hunterPool.length];
    } else if (roleHint === "forest_guard" || idHint.includes("watch") || idHint.includes("warden")) {
      const forestPool = HUMAN_GUARD_ROSTER.filter((r) => r.preset === "forest_guard");
      rosterEntry = forestPool[guardIdx % forestPool.length];
    } else if (roleHint === "patrol" || idHint.includes("patrol") || idHint.includes("sweep") || idHint.includes("sentinel")) {
      const patrolPool = HUMAN_GUARD_ROSTER.filter((r) => r.preset === "patrol");
      rosterEntry = patrolPool[guardIdx % patrolPool.length];
    }
    this.characterRole = rosterEntry.preset;
    this.characterLabel = rosterEntry.label;
    this.profile = HumanCharacterRenderer.buildProfile(rosterEntry.preset, {
      ...rosterEntry.overrides,
      ...(config.appearance || {})
    });
    this.radius = 16;
    this.baseSpeed = config.speed || 95;
    this.speed = this.baseSpeed;
    this.fov = config.fov || Math.PI / 3;
    this.visionRange = config.visionRange || 175;
    this.baseDetectionRate = config.detectionRate ?? 1.45;
    this.detectionRate = this.baseDetectionRate;
    this.baseSuspicionDecay = config.suspicionDecay ?? 0.65;
    this.suspicionDecay = this.baseSuspicionDecay;
    this.pauseDuration = config.pauseDuration ?? 0.55;
    this.aiProfile = config.aiProfile || "standard";
    const isAdvanced = this.aiProfile === "advanced";
    this.radioRadius = config.radioRadius ?? (isAdvanced ? 260 : 0);
    this.investigateDuration = config.investigateDuration ?? (isAdvanced ? 3.2 : 2.2);
    this.scanSweep = config.scanSweep ?? (isAdvanced ? 0.58 : 0.24);
    this.investigateSpeedFactor = config.investigateSpeedFactor ?? (isAdvanced ? 1.08 : 0.72);
    this.patrolPattern = config.patrolPattern || (config.patrolMode === "pingpong" ? "waypoint-pingpong" : "waypoint-loop");
    this.patrolMode =
      config.patrolMode ||
      (this.patrolPattern === "waypoint-loop" ? "loop" : "pingpong");
    this.turnSpeed = config.turnSpeed || 4.8;
    const minMapX = GAME_CONFIG.WALL_THICKNESS + this.radius;
    const maxMapX = this.worldBounds.width - GAME_CONFIG.WALL_THICKNESS - this.radius;
    const minMapY = GAME_CONFIG.WALL_THICKNESS + this.radius;
    const maxMapY = this.worldBounds.height - GAME_CONFIG.WALL_THICKNESS - this.radius;
    this.waypoints = config.waypoints.map((wp) => ({
      x: CollisionSystem.clamp(wp.x, minMapX, maxMapX),
      y: CollisionSystem.clamp(wp.y, minMapY, maxMapY)
    }));
    this.patrolBounds = config.patrolBounds
      ? this.clampBoundsToMap(config.patrolBounds)
      : this.computeDefaultPatrolBounds();
    this.reset();
  }

  clampBoundsToMap(bounds) {
    const wt = GAME_CONFIG.WALL_THICKNESS;
    const x = CollisionSystem.clamp(bounds.x, wt, this.worldBounds.width - wt - 32);
    const y = CollisionSystem.clamp(bounds.y, wt, this.worldBounds.height - wt - 32);
    const maxW = this.worldBounds.width - wt - x;
    const maxH = this.worldBounds.height - wt - y;
    return {
      x,
      y,
      w: CollisionSystem.clamp(bounds.w, 32, maxW),
      h: CollisionSystem.clamp(bounds.h, 32, maxH)
    };
  }

  computeDefaultPatrolBounds() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const wp of this.waypoints) {
      if (wp.x < minX) minX = wp.x;
      if (wp.y < minY) minY = wp.y;
      if (wp.x > maxX) maxX = wp.x;
      if (wp.y > maxY) maxY = wp.y;
    }
    const pad = 48;
    const minLimit = GAME_CONFIG.WALL_THICKNESS + this.radius;
    return {
      x: Math.max(minLimit, minX - pad),
      y: Math.max(minLimit, minY - pad),
      w: Math.min(this.worldBounds.width - minLimit, maxX + pad) - Math.max(minLimit, minX - pad),
      h: Math.min(this.worldBounds.height - minLimit, maxY + pad) - Math.max(minLimit, minY - pad)
    };
  }

  reset() {
    const start = this.waypoints[0];
    const next = this.waypoints[1] || start;
    this.x = start.x;
    this.y = start.y;
    this.renderX = start.x;
    this.renderY = start.y;
    this.vx = 0;
    this.vy = 0;
    this.waypointIndex = this.waypoints.length > 1 ? 1 : 0;
    this.direction = 1;
    this.pauseTimer = 0;
    this.moveRamp = 1;
    this.angle = Math.atan2(next.y - start.y, next.x - start.x);
    this.walkPhase = 0;
    this.idlePhase = 0;
    this.runBlend = 0;
    this.isMoving = false;
    this.obstacleDetected = false;
    this.stuckTimer = 0;
    this.recoveryTimer = 0;
    this.recoveryAngle = 0;
    this.stuckRetries = 0;
    this.lastProgressX = start.x;
    this.lastProgressY = start.y;
    this.activeVisionRange = this.visionRange;
    this.detectionInfo = {
      visible: false,
      inCone: false,
      blockedByObstacle: false,
      distance: Infinity,
      hitPoint: null
    };
    this.state = GUARD_STATES.PATROL;
    this.suspicion = 0;
    this.lastSeenX = null;
    this.lastSeenY = null;
    this.investigateTimer = 0;
    this.searchScanTimer = 0;
    this.radioCooldown = 0;
    this.visionPolygon = [];
  }

  /**
   * Receives a tactical radio ping from a nearby guard who spotted the operative.
   * Transitions the guard into cautious investigation without causing instant capture.
   */
  receiveRadioAlert(x, y, suspicionLevel = 0.45) {
    if (this.state === GUARD_STATES.ALERT) return;
    if (this.suspicion < suspicionLevel) {
      this.suspicion = Math.min(0.82, suspicionLevel);
    }
    this.state = GUARD_STATES.SUSPICIOUS;
    this.lastSeenX = x;
    this.lastSeenY = y;
    this.investigateTimer = Math.max(this.investigateTimer, this.investigateDuration);
    this.pauseTimer = 0;
  }

  peekNextWaypointIndex() {
    if (this.waypoints.length <= 1) return 0;
    if (this.patrolMode === "pingpong") {
      let nextDir = this.direction;
      if (
        this.waypointIndex + nextDir >= this.waypoints.length ||
        this.waypointIndex + nextDir < 0
      ) {
        nextDir *= -1;
      }
      return this.waypointIndex + nextDir;
    }
    return (this.waypointIndex + 1) % this.waypoints.length;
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

  /**
   * Casts short feeler rays ahead and to the sides to detect nearby walls/obstacles
   * and compute a smooth steering avoidance vector.
   */
  computeObstacleAvoidance(desiredAngle, colliders) {
    const feelerDist = this.radius + 28;
    const offsets = [0, -0.52, 0.52, -0.95, 0.95];
    let avoidX = 0;
    let avoidY = 0;
    let hitCount = 0;

    for (const offset of offsets) {
      const rayAngle = desiredAngle + offset;
      const hit = CollisionSystem.castVisionRay(this.x, this.y, rayAngle, feelerDist, colliders);
      if (hit.distance < feelerDist - 1) {
        const urgency = (feelerDist - hit.distance) / feelerDist;
        // Push perpendicular/away from blocked feeler
        const pushAngle = offset === 0 ? rayAngle + Math.PI * 0.65 : rayAngle + Math.PI;
        avoidX += Math.cos(pushAngle) * urgency;
        avoidY += Math.sin(pushAngle) * urgency;
        hitCount += 1;
      }
    }

    this.obstacleDetected = hitCount > 0;
    return { x: avoidX, y: avoidY };
  }

  /**
   * Computes smooth separation and lateral passing steering away from nearby guards
   * so multiple guards never overlap or deadlock head-on.
   */
  computeGuardAvoidance(desiredAngle, otherGuards) {
    if (!otherGuards || otherGuards.length === 0) return { x: 0, y: 0 };
    let avoidX = 0;
    let avoidY = 0;

    for (const other of otherGuards) {
      if (other === this) continue;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const dist = Math.hypot(dx, dy);
      const personalSpace = this.radius + other.radius + 26;
      if (dist >= personalSpace) continue;

      const nx = dist > 0.001 ? dx / dist : Math.cos(desiredAngle + Math.PI * 0.5);
      const ny = dist > 0.001 ? dy / dist : Math.sin(desiredAngle + Math.PI * 0.5);
      const urgency = (personalSpace - dist) / personalSpace;

      // Radial repulsion + slight right-hand lateral passing bias to prevent head-on deadlock
      const tangentX = -ny;
      const tangentY = nx;
      avoidX += (nx * 1.2 + tangentX * 0.65) * urgency;
      avoidY += (ny * 1.2 + tangentY * 0.65) * urgency;
    }

    return { x: avoidX, y: avoidY };
  }

  clampToPatrolArea() {
    const minX = Math.max(GAME_CONFIG.WALL_THICKNESS + this.radius, this.patrolBounds.x + this.radius);
    const maxX = Math.min(
      this.worldBounds.width - GAME_CONFIG.WALL_THICKNESS - this.radius,
      this.patrolBounds.x + this.patrolBounds.w - this.radius
    );
    const minY = Math.max(GAME_CONFIG.WALL_THICKNESS + this.radius, this.patrolBounds.y + this.radius);
    const maxY = Math.min(
      this.worldBounds.height - GAME_CONFIG.WALL_THICKNESS - this.radius,
      this.patrolBounds.y + this.patrolBounds.h - this.radius
    );
    this.x = CollisionSystem.clamp(this.x, minX, Math.max(minX, maxX));
    this.y = CollisionSystem.clamp(this.y, minY, Math.max(minY, maxY));
  }

  update(dt, player, walls, visionScale = 1, otherGuards = []) {
    const target = this.waypoints[this.waypointIndex];
    this.idlePhase += dt * 2.4;
    this.radioCooldown = Math.max(0, this.radioCooldown - dt);

    // Check vision cone and physical contact against player (closed lockers conceal completely)
    const activeMaxRange = this.visionRange * visionScale;
    this.activeVisionRange = activeMaxRange;
    const effectiveRange = player.isHiding
      ? activeMaxRange * 0.42
      : player.isSneaking
        ? activeMaxRange * 0.84
        : activeMaxRange;
    this.effectiveVisionRange = effectiveRange;
    const coneCheck = (player.hiddenLocker || (player.cloakTimer && player.cloakTimer > 0))
      ? { visible: false, inCone: false, blockedByObstacle: false, distance: Infinity, hitPoint: null }
      : CollisionSystem.isPointInVisionCone(
          this.x,
          this.y,
          this.angle,
          this.fov,
          effectiveRange,
          player.x,
          player.y,
          walls
        );
    this.detectionInfo = coneCheck;
    const touching = !player.hiddenLocker && !(player.cloakTimer && player.cloakTimer > 0) && CollisionSystem.circleIntersectsCircle(this, player);

    if (touching) {
      this.suspicion = 1;
      this.state = GUARD_STATES.ALERT;
      this.lastSeenX = player.x;
      this.lastSeenY = player.y;
    } else if (coneCheck.visible) {
      const proximityFactor = 1.45 - coneCheck.distance / effectiveRange;
      const sneakMitigation = player.isHiding ? 0.45 : player.isSneaking ? 0.65 : 1.05;
      const radarMitigation = player.radarTimer && player.radarTimer > 0 ? 0.6 : 1.0;
      this.suspicion = Math.min(1, this.suspicion + dt * this.detectionRate * proximityFactor * sneakMitigation * radarMitigation);
      this.state = this.suspicion >= 1 ? GUARD_STATES.ALERT : GUARD_STATES.SUSPICIOUS;
      this.lastSeenX = player.x;
      this.lastSeenY = player.y;
      this.investigateTimer = this.investigateDuration;
      this.searchScanTimer = 0;

      // Advanced guards broadcast cautious radio alerts to nearby teammates
      if (this.radioRadius > 0 && this.suspicion >= 0.42 && this.radioCooldown <= 0 && otherGuards.length > 0) {
        this.radioCooldown = 1.6;
        for (const other of otherGuards) {
          if (other === this || other.aiProfile !== "advanced") continue;
          const mateDist = Math.hypot(other.x - this.x, other.y - this.y);
          if (mateDist <= this.radioRadius) {
            other.receiveRadioAlert(player.x, player.y, Math.min(0.55, this.suspicion * 0.72));
          }
        }
      }

      // Smoothly turn toward spotted operative
      const lookAngle = Math.atan2(player.y - this.y, player.x - this.x);
      const diff = CollisionSystem.normalizeAngle(lookAngle - this.angle);
      this.angle = CollisionSystem.normalizeAngle(
        this.angle + diff * Math.min(1, dt * (this.turnSpeed + 2))
      );
    } else {
      this.suspicion = Math.max(0, this.suspicion - dt * this.suspicionDecay);
      this.state = this.suspicion > 0.12 ? GUARD_STATES.SUSPICIOUS : GUARD_STATES.PATROL;
      if (this.investigateTimer > 0) {
        this.investigateTimer = Math.max(0, this.investigateTimer - dt);
        if (this.investigateTimer === 0) {
          this.lastSeenX = null;
          this.lastSeenY = null;
        }
      }
    }

    // Intelligent waypoint patrol with natural turning, obstacle avoidance, and patrol bounds
    let targetVx = 0;
    let targetVy = 0;
    let investigating = false;
    let navTarget = target;

    if (this.state !== GUARD_STATES.ALERT && this.waypoints.length > 1) {
      investigating =
        this.state === GUARD_STATES.SUSPICIOUS &&
        !coneCheck.visible &&
        this.lastSeenX !== null &&
        this.lastSeenY !== null &&
        this.investigateTimer > 0;
      navTarget = investigating ? { x: this.lastSeenX, y: this.lastSeenY } : target;

      if (this.pauseTimer > 0 && !investigating) {
        this.pauseTimer -= dt;
        this.moveRamp = 0;
        this.obstacleDetected = false;
        // Naturally scan & rotate toward the upcoming waypoint before moving
        if (!coneCheck.visible) {
          const nextPt = this.waypoints[this.waypointIndex];
          const baseNextAngle = Math.atan2(nextPt.y - this.y, nextPt.x - this.x);
          const scanFreq = this.searchScanTimer > 0 ? 6.2 : 4.5;
          const scanAmp = this.searchScanTimer > 0 ? Math.max(this.scanSweep, 0.75) : this.scanSweep;
          if (this.searchScanTimer > 0) {
            this.searchScanTimer = Math.max(0, this.searchScanTimer - dt);
          }
          const scanSweep = Math.sin(this.pauseTimer * scanFreq) * scanAmp;
          const desiredLook = CollisionSystem.normalizeAngle(baseNextAngle + scanSweep);
          const diff = CollisionSystem.normalizeAngle(desiredLook - this.angle);
          this.angle = CollisionSystem.normalizeAngle(
            this.angle + diff * Math.min(1, dt * this.turnSpeed)
          );
        }
      } else {
        const dx = navTarget.x - this.x;
        const dy = navTarget.y - this.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 6) {
          if (investigating) {
            this.investigateTimer = 0;
            this.lastSeenX = null;
            this.lastSeenY = null;
            if (this.aiProfile === "advanced") {
              this.pauseTimer = 0.85;
              this.searchScanTimer = 0.85;
            } else {
              this.pauseTimer = 0.35;
            }
          } else {
            this.x = target.x;
            this.y = target.y;
            this.pauseTimer = this.pauseDuration;
            this.stuckTimer = 0;
            this.stuckRetries = 0;
            this.recoveryTimer = 0;
            this.lastProgressX = this.x;
            this.lastProgressY = this.y;
            this.advanceWaypoint();
          }
        } else {
          let desiredAngle = Math.atan2(dy, dx);
          if (this.recoveryTimer > 0) {
            this.recoveryTimer -= dt;
            desiredAngle = this.recoveryAngle;
          }
          const avoid = this.computeObstacleAvoidance(desiredAngle, walls);
          const guardAvoid = this.computeGuardAvoidance(desiredAngle, otherGuards);

          let steerX = Math.cos(desiredAngle) + avoid.x * 1.15 + guardAvoid.x * 1.35;
          let steerY = Math.sin(desiredAngle) + avoid.y * 1.15 + guardAvoid.y * 1.35;
          const steerLen = Math.hypot(steerX, steerY);
          if (steerLen > 0.001) {
            steerX /= steerLen;
            steerY /= steerLen;
          } else {
            steerX = dx / dist;
            steerY = dy / dist;
          }

          const steerAngle = Math.atan2(steerY, steerX);
          if (!coneCheck.visible) {
            const diff = CollisionSystem.normalizeAngle(steerAngle - this.angle);
            this.angle = CollisionSystem.normalizeAngle(
              this.angle + diff * Math.min(1, dt * this.turnSpeed)
            );
          }

          // Ease speed down when turning sharply or approaching a waypoint, and ramp up smoothly after pauses
          this.moveRamp = Math.min(1, this.moveRamp + dt * 4.2);
          const accelFactor = 0.35 + 0.65 * this.moveRamp;
          const alignFactor = 0.55 + 0.45 * Math.max(0, Math.cos(CollisionSystem.normalizeAngle(steerAngle - this.angle)));
          const arrivalFactor = dist < 30 ? Math.max(0.38, dist / 30) : 1;
          const paceMultiplier = this.state === GUARD_STATES.SUSPICIOUS ? this.investigateSpeedFactor : 1;
          const desiredSpeed = this.speed * accelFactor * alignFactor * arrivalFactor * paceMultiplier;

          targetVx = steerX * desiredSpeed;
          targetVy = steerY * desiredSpeed;
        }
      }
    }

    // Smooth velocity blending, collision resolution, and patrol boundary clamping
    const velBlend = Math.min(1, dt * 10);
    this.vx += (targetVx - this.vx) * velBlend;
    this.vy += (targetVy - this.vy) * velBlend;
    if (Math.hypot(this.vx, this.vy) < 2 && targetVx === 0 && targetVy === 0) {
      this.vx = 0;
      this.vy = 0;
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    for (let pass = 0; pass < 2; pass++) {
      for (const blocker of walls) {
        CollisionSystem.resolveCircleRect(this, blocker);
      }
    }
    this.clampToPatrolArea();

    const actualSpeed = Math.hypot(this.vx, this.vy);
    this.isMoving = actualSpeed > 6;
    const targetRun = this.isMoving && (this.state === GUARD_STATES.ALERT || this.state === GUARD_STATES.SUSPICIOUS)
      ? CollisionSystem.clamp((actualSpeed - this.speed * 0.72) / (this.speed * 0.45), 0, 1)
      : CollisionSystem.clamp((actualSpeed - this.speed * 0.92) / (this.speed * 0.35), 0, 0.35);
    this.runBlend += (targetRun - this.runBlend) * Math.min(1, dt * 8);
    if (this.isMoving) {
      this.walkPhase += dt * (actualSpeed * (0.08 + this.runBlend * 0.025));
    }

    // Stuck detection & recovery when actively patrolling
    if (this.state !== GUARD_STATES.ALERT && this.pauseTimer <= 0 && this.waypoints.length > 1) {
      const movedSinceCheck = Math.hypot(this.x - this.lastProgressX, this.y - this.lastProgressY);
      if (movedSinceCheck >= 8) {
        this.lastProgressX = this.x;
        this.lastProgressY = this.y;
        this.stuckTimer = 0;
      } else {
        this.stuckTimer += dt;
        if (this.stuckTimer >= 0.75) {
          this.stuckTimer = 0;
          this.stuckRetries += 1;
          if (this.stuckRetries >= 2) {
            this.stuckRetries = 0;
            if (investigating) {
              this.investigateTimer = 0;
              this.lastSeenX = null;
              this.lastSeenY = null;
            } else {
              this.advanceWaypoint();
            }
          } else {
            const toTarget = Math.atan2(navTarget.y - this.y, navTarget.x - this.x);
            this.recoveryAngle = CollisionSystem.normalizeAngle(
              toTarget + (this.stuckRetries % 2 === 0 ? Math.PI * 0.5 : -Math.PI * 0.5)
            );
            this.recoveryTimer = 0.55;
          }
        }
      }
    }

    const renderLerp = Math.min(1, dt * 26);
    this.renderX += (this.x - this.renderX) * renderLerp;
    this.renderY += (this.y - this.renderY) * renderLerp;

    // Compute wall-occluded vision cone rays for crisp rendering
    this.computeVisionPolygon(walls, activeMaxRange);
  }

  computeVisionPolygon(walls, maxRange = this.visionRange) {
    const rayCount = 24;
    const startAngle = this.angle - this.fov * 0.5;
    const points = [{ x: this.renderX, y: this.renderY }];

    for (let i = 0; i <= rayCount; i++) {
      const a = startAngle + (this.fov * i) / rayCount;
      const hit = CollisionSystem.castVisionRay(this.renderX, this.renderY, a, maxRange, walls);
      points.push({ x: hit.x, y: hit.y });
    }
    this.visionPolygon = points;
  }

  renderPatrolPath(ctx) {
    if (this.waypoints.length < 2) return;
    ctx.save();
    // Subtle patrol area boundary box
    ctx.strokeStyle = "rgba(244, 63, 94, 0.1)";
    ctx.lineWidth = 1;
    ctx.strokeRect(
      this.patrolBounds.x,
      this.patrolBounds.y,
      this.patrolBounds.w,
      this.patrolBounds.h
    );

    ctx.beginPath();
    ctx.moveTo(this.waypoints[0].x, this.waypoints[0].y);
    for (let i = 1; i < this.waypoints.length; i++) {
      ctx.lineTo(this.waypoints[i].x, this.waypoints[i].y);
    }
    if (this.patrolMode === "loop") {
      ctx.closePath();
    }
    ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const wp of this.waypoints) {
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(244, 63, 94, 0.35)";
      ctx.fill();
    }

    // Subtle directional chevron indicating current patrol heading
    if (this.waypoints[this.waypointIndex]) {
      const target = this.waypoints[this.waypointIndex];
      const segAngle = Math.atan2(target.y - this.renderY, target.x - this.renderX);
      const midX = this.renderX + Math.cos(segAngle) * 24;
      const midY = this.renderY + Math.sin(segAngle) * 24;
      ctx.translate(midX, midY);
      ctx.rotate(segAngle);
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-3, -3);
      ctx.lineTo(-3, 3);
      ctx.closePath();
      ctx.fillStyle = "rgba(244, 63, 94, 0.45)";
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
      this.renderX,
      this.renderY,
      8,
      this.renderX,
      this.renderY,
      this.activeVisionRange
    );

    if (this.state === GUARD_STATES.ALERT) {
      gradient.addColorStop(0, "rgba(239, 68, 68, 0.5)");
      gradient.addColorStop(1, "rgba(239, 68, 68, 0.1)");
      ctx.strokeStyle = "rgba(248, 113, 113, 0.8)";
    } else if (this.state === GUARD_STATES.SUSPICIOUS) {
      gradient.addColorStop(0, "rgba(245, 158, 11, 0.42)");
      gradient.addColorStop(1, "rgba(245, 158, 11, 0.08)");
      ctx.strokeStyle = "rgba(251, 191, 36, 0.68)";
    } else {
      gradient.addColorStop(0, "rgba(244, 63, 94, 0.25)");
      gradient.addColorStop(1, "rgba(244, 63, 94, 0.04)");
      ctx.strokeStyle = "rgba(244, 63, 94, 0.34)";
    }

    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.lineWidth = 1.15;
    ctx.stroke();

    // Visible outer detection range arc & mid-range high-alert zone arc
    ctx.beginPath();
    ctx.arc(
      this.renderX,
      this.renderY,
      this.activeVisionRange,
      this.angle - this.fov * 0.5,
      this.angle + this.fov * 0.5
    );
    ctx.strokeStyle =
      this.state === GUARD_STATES.ALERT
        ? "rgba(248, 113, 113, 0.5)"
        : this.state === GUARD_STATES.SUSPICIOUS
          ? "rgba(251, 191, 36, 0.4)"
          : "rgba(244, 63, 94, 0.28)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 5]);
    ctx.stroke();

    // Inner rapid-detection zone arc (55% range)
    ctx.beginPath();
    ctx.arc(
      this.renderX,
      this.renderY,
      this.activeVisionRange * 0.55,
      this.angle - this.fov * 0.5,
      this.angle + this.fov * 0.5
    );
    ctx.strokeStyle =
      this.state === GUARD_STATES.ALERT
        ? "rgba(248, 113, 113, 0.42)"
        : this.state === GUARD_STATES.SUSPICIOUS
          ? "rgba(251, 191, 36, 0.35)"
          : "rgba(244, 63, 94, 0.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);

    // Close-proximity instant-alert ring around guard
    ctx.beginPath();
    ctx.arc(this.renderX, this.renderY, this.radius + 12, 0, Math.PI * 2);
    ctx.strokeStyle =
      this.state === GUARD_STATES.ALERT
        ? "rgba(239, 68, 68, 0.5)"
        : "rgba(244, 63, 94, 0.2)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Line-of-sight feedback ray when player enters detection range
    if (this.detectionInfo && this.detectionInfo.inCone && this.detectionInfo.hitPoint) {
      ctx.beginPath();
      ctx.moveTo(this.renderX, this.renderY);
      ctx.lineTo(this.detectionInfo.hitPoint.x, this.detectionInfo.hitPoint.y);
      ctx.strokeStyle = this.detectionInfo.visible
        ? this.state === GUARD_STATES.ALERT
          ? "rgba(239, 68, 68, 0.88)"
          : "rgba(251, 191, 36, 0.8)"
        : "rgba(16, 185, 129, 0.52)";
      ctx.lineWidth = this.detectionInfo.visible ? 1.8 : 1.3;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Show obstacle occlusion marker where sightline is blocked
      if (this.detectionInfo.blockedByObstacle) {
        ctx.beginPath();
        ctx.arc(this.detectionInfo.hitPoint.x, this.detectionInfo.hitPoint.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = "#10b981";
        ctx.fill();
      }
    }

    ctx.restore();
  }

  renderBody(ctx, assets) {
    const breathe = this.isMoving ? 0 : Math.sin(this.idlePhase) * 0.025;
    const dirColor =
      this.state === GUARD_STATES.ALERT
        ? "#ef4444"
        : this.state === GUARD_STATES.SUSPICIOUS
          ? "#fbbf24"
          : this.profile.outfitAccent || "#fb7185";

    ctx.save();
    ctx.translate(this.renderX, this.renderY);

    // Contact shadow
    ctx.beginPath();
    ctx.ellipse(2, 4, this.radius * 0.96, this.radius * 0.82, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
    ctx.fill();

    ctx.rotate(this.angle);

    // Detailed human guard / hunter / patrol officer
    HumanCharacterRenderer.draw(ctx, this.profile, {
      walkPhase: this.walkPhase,
      idlePhase: this.idlePhase,
      isMoving: this.isMoving,
      runBlend: this.runBlend,
      crouchBlend: 0,
      isHiding: false,
      isSneaking: false,
      alertState: this.state,
      accentOverride: dirColor,
      scale: 1.06 + breathe
    });
    void assets;

    // Subtle forward sightline tick & directional indicator
    ctx.beginPath();
    ctx.moveTo(this.radius + 4, 0);
    ctx.lineTo(this.radius + 14, 0);
    ctx.strokeStyle = dirColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(this.radius + 7, 0);
    ctx.lineTo(this.radius - 1, -4);
    ctx.lineTo(this.radius - 1, 4);
    ctx.closePath();
    ctx.fillStyle = dirColor;
    ctx.fill();

    ctx.restore();

    // Alert ring & suspicion progress bar above guard
    if (this.state === GUARD_STATES.ALERT) {
      const pulseR = this.radius + 7 + Math.sin(this.idlePhase * 4) * 3;
      ctx.save();
      ctx.beginPath();
      ctx.arc(this.renderX, this.renderY, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    if (this.suspicion > 0.05) {
      ctx.save();
      const barW = 32;
      const barH = 5;
      const bx = this.renderX - barW / 2;
      const by = this.renderY - 26;

      ctx.fillStyle = "rgba(6, 10, 16, 0.9)";
      ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.fillStyle = this.state === GUARD_STATES.ALERT ? "#ef4444" : "#f59e0b";
      ctx.fillRect(bx, by, barW * Math.min(1, this.suspicion), barH);

      const pct = Math.min(100, Math.round(this.suspicion * 100));
      ctx.font = "bold 12px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = this.state === GUARD_STATES.ALERT ? "#fca5a5" : "#fde047";
      ctx.fillText(
        this.state === GUARD_STATES.ALERT ? "! ALERT !" : `? ${pct}%`,
        this.renderX,
        by - 4
      );
      ctx.restore();
    }

    // Last-seen investigation marker when guard is checking player's last visible position
    if (
      this.state === GUARD_STATES.SUSPICIOUS &&
      this.lastSeenX !== null &&
      this.lastSeenY !== null &&
      this.investigateTimer > 0
    ) {
      ctx.save();
      const r = 8 + Math.sin(this.idlePhase * 4) * 2.5;
      ctx.beginPath();
      ctx.arc(this.lastSeenX, this.lastSeenY, r, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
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
    name: "FOREST ESCAPE",
    difficultyLabel: "VERY EASY",
    instruction: "Simple Forest Escape: collect 2 glowing forest relics and follow the sunlit trail to the green EXIT.",
    hint: "Use WASD/Arrows to move, Shift to sneak, and avoid the ranger vision cones!",
    parTime: 60,
    timeLimit: 150,
    playerSpawn: { x: 82, y: 458 },
    exitZone: { x: 856, y: 44, w: 68, h: 68 },
    checkpoints: [
      { id: "cp-1a", x: 450, y: 345, label: "CHECKPOINT 1" }
    ],
    corridors: [
      { x: 34, y: 44, w: 100, h: 460 },
      { x: 134, y: 44, w: 790, h: 68 },
      { x: 194, y: 168, w: 166, h: 336 },
      { x: 414, y: 112, w: 296, h: 266 },
      { x: 774, y: 112, w: 150, h: 392 }
    ],
    walls: [
      { x: 150, y: 310, w: 34, h: 214 },
      { x: 150, y: 120, w: 220, h: 32 },
      { x: 370, y: 240, w: 34, h: 190 },
      { x: 520, y: 95, w: 34, h: 215 },
      { x: 520, y: 390, w: 240, h: 32 },
      { x: 730, y: 160, w: 34, h: 150 }
    ],
    obstacles: [
      { x: 56, y: 220, w: 52, h: 48, kind: "console" },
      { x: 296, y: 325, w: 42, h: 46, kind: "crate" },
      { x: 568, y: 215, w: 38, h: 42, kind: "crate" },
      { x: 580, y: 458, w: 60, h: 36, kind: "console" },
      { x: 642, y: 60, w: 44, h: 44, kind: "pillar" }
    ],
    hideZones: [
      { x: 46, y: 150, w: 62, h: 48, kind: "locker", label: "TENT A1" },
      { x: 296, y: 255, w: 56, h: 54, kind: "cover", label: "BUSH" },
      { x: 420, y: 385, w: 62, h: 48, kind: "locker", label: "TENT B2" },
      { x: 650, y: 446, w: 66, h: 56, kind: "cover", label: "BUSH" }
    ],
    lights: [
      { x: 82, y: 458, radius: 145, color: "34, 211, 238", intensity: 0.22 },
      { x: 255, y: 74, radius: 150, color: "16, 185, 129", intensity: 0.18 },
      { x: 450, y: 260, radius: 170, color: "56, 189, 248", intensity: 0.16 },
      { x: 645, y: 230, radius: 150, color: "16, 185, 129", intensity: 0.18 },
      { x: 890, y: 78, radius: 165, color: "16, 185, 129", intensity: 0.24 }
    ],
    objectives: [
      { id: "intel-1", x: 255, y: 70 },
      { id: "intel-2", x: 645, y: 230 }
    ],
    guards: [
      {
        waypoints: [{ x: 255, y: 215 }, { x: 255, y: 458 }],
        patrolBounds: { x: 190, y: 165, w: 170, h: 345 },
        patrolMode: "pingpong",
        speed: 62,
        turnSpeed: 3.6,
        fov: Math.PI / 3.7,
        visionRange: 132,
        detectionRate: 0.92,
        suspicionDecay: 0.95,
        pauseDuration: 1.25
      },
      {
        waypoints: [{ x: 830, y: 170 }, { x: 830, y: 458 }],
        patrolBounds: { x: 770, y: 120, w: 165, h: 390 },
        patrolMode: "pingpong",
        speed: 66,
        turnSpeed: 3.6,
        fov: Math.PI / 3.6,
        visionRange: 136,
        detectionRate: 0.95,
        suspicionDecay: 0.95,
        pauseDuration: 1.2
      }
    ]
  },
  {
    id: 2,
    code: "SECTOR 02",
    name: "RIVER CROSSING",
    difficultyLabel: "VERY EASY",
    instruction: "River Crossing: open Bridge Gates A & B (E / Enter / INTERACT) or hack their consoles, collect 3 intel cores, and reach the EXIT.",
    hint: "Walk up to Gate A or B and press E, Enter, or tap INTERACT to open it — no keys needed!",
    parTime: 90,
    timeLimit: 200,
    worldWidth: 1280,
    worldHeight: 720,
    playerSpawn: { x: 80, y: 80 },
    exitZone: { x: 1170, y: 608, w: 70, h: 70 },
    checkpoints: [
      { id: "cp-2a", x: 565, y: 360, label: "CHECKPOINT 1" }
    ],
    bridges: [
      { x: 486, y: 290, w: 100, h: 100 },
      { x: 846, y: 300, w: 100, h: 100 },
      { x: 616, y: 40, w: 104, h: 66 },
      { x: 616, y: 556, w: 104, h: 86 }
    ],
    corridors: [
      { x: 34, y: 34, w: 132, h: 652 },
      { x: 224, y: 34, w: 280, h: 142 },
      { x: 224, y: 234, w: 280, h: 232 },
      { x: 224, y: 526, w: 280, h: 160 },
      { x: 564, y: 34, w: 586, h: 142 },
      { x: 564, y: 234, w: 300, h: 232 },
      { x: 924, y: 284, w: 320, h: 202 },
      { x: 564, y: 526, w: 680, h: 160 }
    ],
    walls: [
      { x: 180, y: 16, w: 32, h: 250 },
      { x: 180, y: 360, w: 32, h: 344 },
      { x: 212, y: 190, w: 230, h: 32 },
      { x: 212, y: 480, w: 230, h: 32 },
      { x: 520, y: 110, w: 32, h: 180 },
      { x: 520, y: 390, w: 32, h: 210 },
      { x: 552, y: 190, w: 250, h: 32 },
      { x: 552, y: 480, w: 250, h: 32 },
      { x: 880, y: 110, w: 32, h: 190 },
      { x: 880, y: 400, w: 32, h: 200 },
      { x: 912, y: 240, w: 220, h: 32 },
      { x: 912, y: 500, w: 220, h: 32 }
    ],
    lockedGates: [
      { id: "gate-a", x: 520, y: 290, w: 32, h: 100, label: "GATE A" },
      { id: "gate-b", x: 880, y: 300, w: 32, h: 100, label: "GATE B" }
    ],
    movingBarriers: [],
    obstacles: [
      { x: 68, y: 420, w: 48, h: 48, kind: "crate", pushable: true },
      { x: 340, y: 280, w: 46, h: 46, kind: "pillar" },
      { x: 335, y: 580, w: 54, h: 42, kind: "console", unlocksGate: "gate-a" },
      { x: 670, y: 325, w: 52, h: 48, kind: "crate", pushable: true },
      { x: 685, y: 112, w: 54, h: 42, kind: "console", unlocksGate: "gate-b" },
      { x: 1020, y: 115, w: 46, h: 46, kind: "pillar" },
      { x: 760, y: 585, w: 48, h: 44, kind: "crate" }
    ],
    hideZones: [
      { x: 46, y: 220, w: 62, h: 48, kind: "locker", label: "LOCKER 2A" },
      { x: 240, y: 120, w: 60, h: 52, kind: "cover", label: "COVER" },
      { x: 455, y: 120, w: 54, h: 48, kind: "cover", label: "COVER" },
      { x: 432, y: 400, w: 62, h: 48, kind: "locker", label: "LOCKER 2B" },
      { x: 575, y: 242, w: 60, h: 54, kind: "cover", label: "COVER" },
      { x: 795, y: 408, w: 62, h: 48, kind: "locker", label: "LOCKER 2C" },
      { x: 564, y: 580, w: 62, h: 48, kind: "locker", label: "LOCKER 2E" },
      { x: 936, y: 560, w: 64, h: 54, kind: "cover", label: "COVER" },
      { x: 1080, y: 425, w: 60, h: 52, kind: "cover", label: "COVER" },
      { x: 1168, y: 310, w: 62, h: 48, kind: "locker", label: "LOCKER 2D" }
    ],
    lights: [
      { x: 80, y: 80, radius: 145, color: "34, 211, 238", intensity: 0.22 },
      { x: 365, y: 110, radius: 155, color: "16, 185, 129", intensity: 0.18 },
      { x: 365, y: 380, radius: 165, color: "56, 189, 248", intensity: 0.16 },
      { x: 700, y: 345, radius: 185, color: "56, 189, 248", intensity: 0.18 },
      { x: 1090, y: 120, radius: 160, color: "16, 185, 129", intensity: 0.18 },
      { x: 1205, y: 642, radius: 175, color: "16, 185, 129", intensity: 0.24 }
    ],
    objectives: [
      { id: "intel-1", x: 100, y: 630 },
      { id: "intel-2", x: 700, y: 420 },
      { id: "intel-3", x: 970, y: 645 }
    ],
    guards: [
      {
        id: "s2-west-entry",
        patrolPattern: "vertical",
        waypoints: [{ x: 142, y: 205 }, { x: 142, y: 560 }],
        patrolBounds: { x: 40, y: 150, w: 135, h: 485 },
        patrolMode: "pingpong",
        speed: 72,
        turnSpeed: 3.9,
        fov: Math.PI / 3.5,
        visionRange: 140,
        detectionRate: 1.0,
        suspicionDecay: 0.9,
        pauseDuration: 1.1
      },
      {
        id: "s2-east-vault",
        patrolPattern: "waypoint-pingpong",
        waypoints: [
          { x: 965, y: 325 },
          { x: 1175, y: 325 },
          { x: 1175, y: 520 },
          { x: 965, y: 520 }
        ],
        patrolBounds: { x: 916, y: 274, w: 344, h: 320 },
        patrolMode: "pingpong",
        speed: 74,
        turnSpeed: 4.0,
        fov: Math.PI / 3.5,
        visionRange: 145,
        detectionRate: 1.0,
        suspicionDecay: 0.9,
        pauseDuration: 1.1
      }
    ]
  },
  {
    id: 3,
    code: "SECTOR 03",
    name: "RUINS TREASURE",
    difficultyLabel: "VERY EASY",
    instruction: "Ancient Ruins: collect 3 treasure relics + bonus gems, open Gates A & B (E / Enter / INTERACT), and reach the EXIT.",
    hint: "Press E, Enter, or INTERACT right at any ruin gate or console! Switches disable the gentle blinking lasers.",
    parTime: 100,
    timeLimit: 220,
    requireAllSwitches: false,
    worldWidth: 1280,
    worldHeight: 720,
    playerSpawn: { x: 80, y: 360 },
    exitZone: { x: 1170, y: 325, w: 70, h: 70 },
    checkpoints: [
      { id: "cp-3a", x: 735, y: 360, label: "CHECKPOINT 1" }
    ],
    corridors: [
      { x: 34, y: 34, w: 140, h: 652 },
      { x: 234, y: 34, w: 420, h: 170 },
      { x: 234, y: 264, w: 420, h: 192 },
      { x: 234, y: 516, w: 420, h: 170 },
      { x: 714, y: 34, w: 530, h: 200 },
      { x: 714, y: 294, w: 530, h: 132 },
      { x: 714, y: 486, w: 530, h: 200 }
    ],
    walls: [
      { x: 190, y: 16, w: 32, h: 240 },
      { x: 190, y: 464, w: 32, h: 240 },
      { x: 222, y: 220, w: 360, h: 32 },
      { x: 222, y: 468, w: 360, h: 32 },
      { x: 670, y: 16, w: 32, h: 170 },
      { x: 670, y: 280, w: 32, h: 160 },
      { x: 670, y: 534, w: 32, h: 170 },
      { x: 702, y: 246, w: 340, h: 32 },
      { x: 702, y: 442, w: 340, h: 32 }
    ],
    lockedGates: [
      { id: "gate-3a", x: 670, y: 186, w: 32, h: 94, label: "CORE GATE A" },
      { id: "gate-3b", x: 670, y: 440, w: 32, h: 94, label: "CORE GATE B" }
    ],
    movingBarriers: [],
    obstacles: [
      { x: 72, y: 190, w: 46, h: 46, kind: "crate", pushable: true },
      { x: 380, y: 105, w: 54, h: 42, kind: "console", unlocksGate: "gate-3a" },
      { x: 390, y: 335, w: 48, h: 48, kind: "pillar" },
      { x: 380, y: 575, w: 54, h: 42, kind: "console", unlocksGate: "gate-3b" },
      { x: 850, y: 120, w: 48, h: 48, kind: "crate", pushable: true }
    ],
    hideZones: [
      { x: 46, y: 520, w: 62, h: 48, kind: "locker", label: "LOCKER 3A" },
      { x: 260, y: 140, w: 60, h: 52, kind: "cover", label: "COVER" },
      { x: 540, y: 330, w: 62, h: 48, kind: "locker", label: "LOCKER 3B" },
      { x: 760, y: 335, w: 60, h: 52, kind: "cover", label: "COVER" },
      { x: 1080, y: 120, w: 62, h: 48, kind: "locker", label: "LOCKER 3C" },
      { x: 1080, y: 550, w: 60, h: 52, kind: "cover", label: "COVER" }
    ],
    lights: [
      { x: 80, y: 360, radius: 165, color: "34, 211, 238", intensity: 0.22 },
      { x: 410, y: 120, radius: 170, color: "16, 185, 129", intensity: 0.18 },
      { x: 410, y: 360, radius: 175, color: "56, 189, 248", intensity: 0.18 },
      { x: 410, y: 600, radius: 170, color: "16, 185, 129", intensity: 0.18 },
      { x: 960, y: 360, radius: 185, color: "56, 189, 248", intensity: 0.2 },
      { x: 1205, y: 360, radius: 175, color: "16, 185, 129", intensity: 0.24 }
    ],
    objectives: [
      { id: "intel-1", x: 100, y: 80 },
      { id: "intel-2", x: 520, y: 110 },
      { id: "intel-3", x: 960, y: 110 }
    ],
    bonusItems: [
      { id: "bonus-3a", x: 100, y: 635, points: 100, label: "GOLD" },
      { id: "bonus-3b", x: 520, y: 600, points: 125, label: "RUBY" },
      { id: "bonus-3c", x: 960, y: 600, points: 150, label: "CROWN" }
    ],
    laserZones: [
      { id: "laser-center", x: 920, y: 294, w: 18, h: 132, orientation: "vertical", active: true, onDuration: 1.3, offDuration: 3.8, phaseOffset: 1.2, switchId: "sw-center", label: "LASER C2" },
      { id: "laser-east", x: 1050, y: 294, w: 18, h: 132, orientation: "vertical", active: true, onDuration: 1.3, offDuration: 3.8, phaseOffset: 2.0, switchId: "sw-east", label: "LASER E4" }
    ],
    switches: [
      { id: "sw-center", x: 760, y: 300, w: 26, h: 26, targetLaserId: "laser-center", activated: false, label: "LASER SW-C" },
      { id: "sw-east", x: 990, y: 300, w: 26, h: 26, targetLaserId: "laser-east", activated: false, label: "LASER SW-E" }
    ],
    guards: [
      {
        id: "s3-west-sentinel",
        patrolPattern: "vertical",
        waypoints: [{ x: 145, y: 130 }, { x: 145, y: 590 }],
        patrolBounds: { x: 40, y: 80, w: 138, h: 560 },
        patrolMode: "pingpong",
        speed: 74,
        turnSpeed: 4.1,
        fov: Math.PI / 3.4,
        visionRange: 145,
        detectionRate: 1.05,
        suspicionDecay: 0.85,
        pauseDuration: 1.0
      },
      {
        id: "s3-north-sweep",
        patrolPattern: "horizontal",
        waypoints: [{ x: 265, y: 68 }, { x: 615, y: 68 }],
        patrolBounds: { x: 230, y: 24, w: 425, h: 180 },
        patrolMode: "pingpong",
        speed: 78,
        turnSpeed: 4.2,
        fov: Math.PI / 3.4,
        visionRange: 148,
        detectionRate: 1.08,
        suspicionDecay: 0.85,
        pauseDuration: 0.95
      },
      {
        id: "s3-east-lower",
        patrolPattern: "waypoint-pingpong",
        waypoints: [
          { x: 750, y: 640 },
          { x: 1185, y: 640 },
          { x: 1185, y: 505 },
          { x: 960, y: 505 }
        ],
        patrolBounds: { x: 710, y: 480, w: 535, h: 215 },
        patrolMode: "pingpong",
        speed: 76,
        turnSpeed: 4.2,
        fov: Math.PI / 3.4,
        visionRange: 148,
        detectionRate: 1.05,
        suspicionDecay: 0.85,
        pauseDuration: 1.0
      }
    ]
  },
  {
    id: 4,
    code: "SECTOR 04",
    name: "OMEGA SANCTUM",
    difficultyLabel: "MEDIUM",
    instruction: "Find Keys A, B & C to unlock the Omega Doors, collect 6 intel cores, and reach the EXIT.",
    hint: "Key A is in the north-west room (enter from the open middle doorway). Press E on switches to shut down lasers.",
    parTime: 105,
    timeLimit: 210,
    requireAllKeys: true,
    requireAllSwitches: false,
    worldWidth: 1280,
    worldHeight: 720,
    playerSpawn: { x: 80, y: 640 },
    exitZone: { x: 1170, y: 50, w: 70, h: 70 },
    checkpoints: [
      { id: "cp-4a", x: 620, y: 360, label: "CHECKPOINT 1" }
    ],
    corridors: [
      { x: 34, y: 34, w: 140, h: 652 },
      { x: 234, y: 34, w: 280, h: 170 },
      { x: 234, y: 264, w: 280, h: 200 },
      { x: 234, y: 524, w: 560, h: 162 },
      { x: 574, y: 34, w: 240, h: 430 },
      { x: 874, y: 34, w: 370, h: 170 },
      { x: 874, y: 264, w: 370, h: 190 },
      { x: 874, y: 514, w: 370, h: 172 }
    ],
    walls: [
      { x: 190, y: 16, w: 32, h: 250 },
      { x: 190, y: 360, w: 32, h: 210 },
      { x: 222, y: 218, w: 120, h: 32 },
      { x: 430, y: 218, w: 90, h: 32 },
      { x: 222, y: 480, w: 298, h: 32 },
      { x: 520, y: 16, w: 32, h: 154 },
      { x: 520, y: 270, w: 32, h: 242 },
      { x: 820, y: 16, w: 32, h: 294 },
      { x: 820, y: 410, w: 32, h: 170 },
      { x: 852, y: 218, w: 228, h: 32 },
      { x: 852, y: 470, w: 290, h: 32 },
      { x: 1080, y: 16, w: 32, h: 144 }
    ],
    lockedGates: [
      { id: "gate-4a", x: 520, y: 170, w: 32, h: 100, label: "OMEGA DOOR A" },
      { id: "gate-4b", x: 820, y: 310, w: 32, h: 100, label: "OMEGA DOOR B" },
      { id: "gate-4c", x: 1080, y: 160, w: 32, h: 90, label: "VAULT DOOR C" }
    ],
    keys: [
      { id: "key-4a", x: 375, y: 110, unlocksGate: "gate-4a", label: "KEY A", color: "#fbbf24" },
      { id: "key-4b", x: 430, y: 615, unlocksGate: "gate-4b", label: "KEY B", color: "#38bdf8" },
      { id: "key-4c", x: 960, y: 610, unlocksGate: "gate-4c", label: "KEY C", color: "#a78bfa" }
    ],
    movingBarriers: [
      { id: "barrier-4a", x: 194, y: 268, w: 24, h: 42, axis: "y", range: 48, speed: 1.05, phase: 0.2, label: "BARRIER O1" }
    ],
    obstacles: [
      { x: 72, y: 420, w: 46, h: 46, kind: "crate", pushable: true },
      { x: 360, y: 340, w: 48, h: 48, kind: "pillar" },
      { x: 670, y: 220, w: 48, h: 48, kind: "crate", pushable: true },
      { x: 660, y: 580, w: 54, h: 42, kind: "console", disablesBarrier: "barrier-4a" },
      { x: 950, y: 340, w: 48, h: 48, kind: "pillar" }
    ],
    hideZones: [
      { x: 46, y: 120, w: 62, h: 48, kind: "locker", label: "LOCKER 4A" },
      { x: 248, y: 140, w: 58, h: 50, kind: "cover", label: "COVER" },
      { x: 440, y: 390, w: 62, h: 48, kind: "locker", label: "LOCKER 4B" },
      { x: 580, y: 590, w: 58, h: 50, kind: "cover", label: "COVER" },
      { x: 736, y: 90, w: 62, h: 48, kind: "locker", label: "LOCKER 4C" },
      { x: 900, y: 270, w: 58, h: 50, kind: "cover", label: "COVER" },
      { x: 1168, y: 310, w: 62, h: 48, kind: "locker", label: "LOCKER 4D" }
    ],
    lights: [
      { x: 80, y: 640, radius: 165, color: "34, 211, 238", intensity: 0.22 },
      { x: 375, y: 110, radius: 170, color: "245, 158, 11", intensity: 0.18 },
      { x: 375, y: 360, radius: 175, color: "56, 189, 248", intensity: 0.18 },
      { x: 690, y: 240, radius: 185, color: "56, 189, 248", intensity: 0.2 },
      { x: 960, y: 610, radius: 170, color: "139, 92, 246", intensity: 0.2 },
      { x: 1205, y: 85, radius: 175, color: "16, 185, 129", intensity: 0.24 }
    ],
    objectives: [
      { id: "intel-1", x: 100, y: 80 },
      { id: "intel-2", x: 280, y: 310 },
      { id: "intel-3", x: 690, y: 400 },
      { id: "intel-4", x: 690, y: 90 },
      { id: "intel-5", x: 940, y: 110 },
      { id: "intel-6", x: 1180, y: 620 }
    ],
    laserZones: [
      { id: "laser-4c", x: 675, y: 160, w: 18, h: 110, orientation: "vertical", active: true, onDuration: 2.0, offDuration: 2.6, phaseOffset: 0.4, switchId: "sw-4c", label: "LASER C1" },
      { id: "laser-4e", x: 980, y: 264, w: 18, h: 150, orientation: "vertical", active: true, onDuration: 2.0, offDuration: 2.6, phaseOffset: 1.2, switchId: "sw-4e", label: "LASER E2" }
    ],
    switches: [
      { id: "sw-4c", x: 584, y: 180, w: 26, h: 26, targetLaserId: "laser-4c", activated: false, label: "LASER SW-C" },
      { id: "sw-4e", x: 884, y: 390, w: 26, h: 26, targetLaserId: "laser-4e", activated: false, label: "LASER SW-E" }
    ],
    guards: [
      {
        id: "s4-west-patrol",
        patrolPattern: "vertical",
        waypoints: [{ x: 142, y: 90 }, { x: 142, y: 550 }],
        patrolBounds: { x: 40, y: 50, w: 138, h: 550 },
        patrolMode: "pingpong",
        speed: 82,
        turnSpeed: 4.5,
        fov: Math.PI / 3.2,
        visionRange: 158,
        detectionRate: 1.2,
        suspicionDecay: 0.78,
        pauseDuration: 0.8
      },
      {
        id: "s4-nw-watch",
        patrolPattern: "horizontal",
        waypoints: [{ x: 260, y: 82 }, { x: 475, y: 82 }],
        patrolBounds: { x: 230, y: 40, w: 280, h: 150 },
        patrolMode: "pingpong",
        speed: 84,
        turnSpeed: 4.5,
        fov: Math.PI / 3.2,
        visionRange: 155,
        detectionRate: 1.2,
        suspicionDecay: 0.78,
        pauseDuration: 0.8
      },
      {
        id: "s4-south-central",
        patrolPattern: "horizontal",
        waypoints: [{ x: 260, y: 648 }, { x: 760, y: 648 }],
        patrolBounds: { x: 226, y: 520, w: 575, h: 170 },
        patrolMode: "pingpong",
        speed: 90,
        turnSpeed: 4.7,
        fov: Math.PI / 3.2,
        visionRange: 170,
        detectionRate: 1.28,
        suspicionDecay: 0.75,
        pauseDuration: 0.7
      },
      {
        id: "s4-east-command",
        patrolPattern: "waypoint-loop",
        waypoints: [
          { x: 1030, y: 280 },
          { x: 1200, y: 280 },
          { x: 1200, y: 425 },
          { x: 1030, y: 425 }
        ],
        patrolBounds: { x: 1005, y: 254, w: 235, h: 205 },
        patrolMode: "loop",
        speed: 96,
        turnSpeed: 4.8,
        fov: Math.PI / 3.2,
        visionRange: 175,
        detectionRate: 1.32,
        suspicionDecay: 0.72,
        pauseDuration: 0.65
      }
    ]
  },
  {
    id: 5,
    code: "SECTOR 05",
    name: "APEX CORE",
    difficultyLabel: "MEDIUM",
    instruction: "Collect Keys A, B & C, secure all 6 intel cores, and extract through the green EXIT.",
    hint: "Use the open middle doorways to enter North Lab & South Vault for Keys A & B. Checkpoints save your progress!",
    theme: "apex",
    parTime: 110,
    timeLimit: 220,
    requireAllKeys: true,
    requireAllSwitches: false,
    worldWidth: 1280,
    worldHeight: 720,
    playerSpawn: { x: 80, y: 360 },
    exitZone: { x: 1170, y: 325, w: 70, h: 70 },
    checkpoints: [
      { id: "cp-5a", x: 650, y: 360, label: "CHECKPOINT 1" },
      { id: "cp-5b", x: 960, y: 360, label: "CHECKPOINT 2" }
    ],
    zoneLabels: [
      { text: "ZONE A // AIRLOCK", x: 104, y: 52 },
      { text: "ZONE B // NORTH LAB", x: 394, y: 52 },
      { text: "ZONE C // MID CORRIDOR", x: 394, y: 282 },
      { text: "ZONE D // SOUTH VAULT", x: 394, y: 534 },
      { text: "ZONE E // REACTOR CORE", x: 744, y: 52 },
      { text: "ZONE F // LASER WING N", x: 1089, y: 52 },
      { text: "ZONE G // EXTRACTION", x: 1089, y: 312 },
      { text: "ZONE H // LASER WING S", x: 1089, y: 504 }
    ],
    corridors: [
      { x: 34, y: 34, w: 140, h: 652 },
      { x: 234, y: 34, w: 320, h: 170 },
      { x: 234, y: 264, w: 320, h: 192 },
      { x: 234, y: 516, w: 320, h: 170 },
      { x: 614, y: 34, w: 260, h: 652 },
      { x: 934, y: 34, w: 310, h: 200 },
      { x: 934, y: 294, w: 310, h: 132 },
      { x: 934, y: 486, w: 310, h: 200 }
    ],
    walls: [
      { x: 190, y: 16, w: 32, h: 240 },
      { x: 190, y: 464, w: 32, h: 240 },
      { x: 222, y: 220, w: 112, h: 32 },
      { x: 448, y: 220, w: 112, h: 32 },
      { x: 222, y: 468, w: 112, h: 32 },
      { x: 448, y: 468, w: 112, h: 32 },
      { x: 560, y: 16, w: 32, h: 170 },
      { x: 560, y: 290, w: 32, h: 140 },
      { x: 560, y: 534, w: 32, h: 170 },
      { x: 890, y: 16, w: 32, h: 274 },
      { x: 890, y: 430, w: 32, h: 274 }
    ],
    lockedGates: [
      { id: "gate-5a", x: 560, y: 186, w: 32, h: 104, label: "APEX DOOR A" },
      { id: "gate-5b", x: 560, y: 430, w: 32, h: 104, label: "APEX DOOR B" },
      { id: "gate-5c", x: 890, y: 290, w: 32, h: 140, label: "CORE VAULT" }
    ],
    keys: [
      { id: "key-5a", x: 390, y: 110, unlocksGate: "gate-5a", label: "KEY A", color: "#fbbf24" },
      { id: "key-5b", x: 390, y: 605, unlocksGate: "gate-5b", label: "KEY B", color: "#38bdf8" },
      { id: "key-5c", x: 740, y: 110, unlocksGate: "gate-5c", label: "KEY C", color: "#a78bfa" }
    ],
    movingBarriers: [
      { id: "barrier-5a", x: 194, y: 268, w: 24, h: 42, axis: "y", pattern: "pulse", range: 52, speed: 1.05, phase: 0.3, label: "BARRIER X1" },
      { id: "barrier-5b", x: 710, y: 470, w: 42, h: 24, axis: "x", pattern: "pingpong", range: 58, speed: 1.15, phase: 1.2, label: "BARRIER X2" }
    ],
    obstacles: [
      { x: 72, y: 180, w: 46, h: 46, kind: "crate", pushable: true },
      { x: 72, y: 494, w: 46, h: 46, kind: "crate", pushable: true },
      { x: 260, y: 74, w: 46, h: 42, kind: "console", disablesBarrier: "barrier-5a" },
      { x: 360, y: 335, w: 48, h: 48, kind: "pillar" },
      { x: 472, y: 575, w: 46, h: 46, kind: "crate", pushable: true },
      { x: 715, y: 335, w: 48, h: 48, kind: "pillar" },
      { x: 710, y: 580, w: 54, h: 42, kind: "console", disablesBarrier: "barrier-5b" },
      { x: 1010, y: 92, w: 46, h: 46, kind: "pillar" },
      { x: 1010, y: 572, w: 46, h: 46, kind: "pillar" }
    ],
    hideZones: [
      { x: 46, y: 540, w: 62, h: 48, kind: "locker", label: "LOCKER 5A" },
      { x: 256, y: 135, w: 58, h: 50, kind: "cover", label: "COVER" },
      { x: 480, y: 335, w: 62, h: 48, kind: "locker", label: "LOCKER 5B" },
      { x: 256, y: 540, w: 58, h: 50, kind: "cover", label: "COVER" },
      { x: 635, y: 250, w: 58, h: 50, kind: "cover", label: "COVER" },
      { x: 790, y: 250, w: 62, h: 48, kind: "locker", label: "LOCKER 5D" },
      { x: 960, y: 120, w: 62, h: 48, kind: "locker", label: "LOCKER 5C" },
      { x: 960, y: 540, w: 58, h: 50, kind: "cover", label: "COVER" }
    ],
    lights: [
      { x: 80, y: 360, radius: 165, color: "34, 211, 238", intensity: 0.22 },
      { x: 390, y: 110, radius: 175, color: "245, 158, 11", intensity: 0.2 },
      { x: 390, y: 605, radius: 165, color: "56, 189, 248", intensity: 0.18 },
      { x: 740, y: 360, radius: 220, color: "167, 139, 250", intensity: 0.24 },
      { x: 1100, y: 120, radius: 170, color: "244, 63, 94", intensity: 0.16 },
      { x: 1100, y: 600, radius: 170, color: "192, 132, 252", intensity: 0.18 },
      { x: 1205, y: 360, radius: 185, color: "16, 185, 129", intensity: 0.26 }
    ],
    objectives: [
      { id: "intel-1", x: 100, y: 80 },
      { id: "intel-2", x: 100, y: 640 },
      { id: "intel-3", x: 390, y: 290 },
      { id: "intel-4", x: 740, y: 220 },
      { id: "intel-5", x: 1100, y: 110 },
      { id: "intel-6", x: 1100, y: 600 }
    ],
    bonusItems: [
      { id: "bonus-5a", x: 64, y: 290, points: 100, label: "CHIP" },
      { id: "bonus-5b", x: 315, y: 185, points: 125, label: "CELL" },
      { id: "bonus-5c", x: 315, y: 430, points: 125, label: "CIPHER" },
      { id: "bonus-5d", x: 830, y: 635, points: 150, label: "RELIC" },
      { id: "bonus-5e", x: 1185, y: 155, points: 200, label: "APEX" }
    ],
    laserZones: [
      { id: "laser-5n", x: 940, y: 140, w: 18, h: 90, orientation: "vertical", active: true, onDuration: 2.1, offDuration: 2.5, phaseOffset: 0.4, switchId: "sw-5n", label: "LASER A1" },
      { id: "laser-5s", x: 940, y: 490, w: 18, h: 90, orientation: "vertical", active: true, onDuration: 2.1, offDuration: 2.5, phaseOffset: 1.1, switchId: "sw-5s", label: "LASER A2" }
    ],
    switches: [
      { id: "sw-5n", x: 825, y: 180, w: 26, h: 26, targetLaserId: "laser-5n", activated: false, label: "LASER SW-N" },
      { id: "sw-5s", x: 825, y: 510, w: 26, h: 26, targetLaserId: "laser-5s", activated: false, label: "LASER SW-S" }
    ],
    guards: [
      {
        id: "s5-west-sentinel",
        aiProfile: "standard",
        radioRadius: 150,
        investigateDuration: 2.4,
        scanSweep: 0.42,
        patrolPattern: "vertical",
        waypoints: [{ x: 142, y: 110 }, { x: 142, y: 600 }],
        patrolBounds: { x: 40, y: 60, w: 138, h: 590 },
        patrolMode: "pingpong",
        speed: 86,
        turnSpeed: 4.6,
        fov: Math.PI / 3.2,
        visionRange: 160,
        detectionRate: 1.2,
        suspicionDecay: 0.78,
        pauseDuration: 0.75
      },
      {
        id: "s5-south-interceptor",
        aiProfile: "standard",
        radioRadius: 150,
        investigateDuration: 2.4,
        scanSweep: 0.44,
        patrolPattern: "horizontal",
        waypoints: [{ x: 260, y: 642 }, { x: 515, y: 642 }],
        patrolBounds: { x: 234, y: 520, w: 320, h: 162 },
        patrolMode: "pingpong",
        speed: 90,
        turnSpeed: 4.7,
        fov: Math.PI / 3.2,
        visionRange: 164,
        detectionRate: 1.25,
        suspicionDecay: 0.76,
        pauseDuration: 0.7
      },
      {
        id: "s5-mid-vertical",
        aiProfile: "advanced",
        radioRadius: 170,
        investigateDuration: 2.6,
        scanSweep: 0.46,
        patrolPattern: "vertical",
        waypoints: [{ x: 645, y: 90 }, { x: 645, y: 630 }],
        patrolBounds: { x: 610, y: 50, w: 120, h: 610 },
        patrolMode: "pingpong",
        speed: 94,
        turnSpeed: 4.8,
        fov: Math.PI / 3.2,
        visionRange: 172,
        detectionRate: 1.3,
        suspicionDecay: 0.72,
        pauseDuration: 0.68
      },
      {
        id: "s5-east-loop",
        aiProfile: "advanced",
        radioRadius: 170,
        investigateDuration: 2.6,
        scanSweep: 0.48,
        patrolPattern: "waypoint-loop",
        waypoints: [
          { x: 1015, y: 315 },
          { x: 1125, y: 315 },
          { x: 1125, y: 405 },
          { x: 1015, y: 405 }
        ],
        patrolBounds: { x: 980, y: 290, w: 175, h: 140 },
        patrolMode: "loop",
        speed: 100,
        turnSpeed: 4.9,
        fov: Math.PI / 3.2,
        visionRange: 180,
        detectionRate: 1.35,
        suspicionDecay: 0.7,
        pauseDuration: 0.6
      }
    ]
  },
  {
    id: 6,
    code: "SECTOR 06",
    name: "CITADEL NEXUS",
    difficultyLabel: "MODERATE",
    instruction: "Combine stealth, keys, switches & barriers: collect all 4 keys and 6 intel cores to unlock the Helipad EXIT.",
    hint: "Two checkpoints protect your progress! Flip laser switches (E) for safe routes and watch patrol timing.",
    theme: "citadel",
    parTime: 130,
    timeLimit: 260,
    requireAllKeys: true,
    requireAllSwitches: false,
    worldWidth: 1440,
    worldHeight: 800,
    playerSpawn: { x: 84, y: 400 },
    exitZone: { x: 1330, y: 365, w: 70, h: 70 },
    checkpoints: [
      { id: "cp-6a", x: 650, y: 400, label: "CHECKPOINT 1" },
      { id: "cp-6b", x: 1150, y: 340, label: "CHECKPOINT 2" }
    ],
    zoneLabels: [
      { text: "ROOM A // ENTRY AIRLOCK", x: 106, y: 52 },
      { text: "ROOM B // BIOMETRIC LAB", x: 394, y: 52 },
      { text: "ROOM D // OVERWATCH HALL", x: 394, y: 312 },
      { text: "ROOM C // HOLDING ARCHIVE", x: 394, y: 584 },
      { text: "ROOM E // MAINFRAME ATRIUM", x: 760, y: 52 },
      { text: "ROOM F // CRYPT SECURITY N", x: 1102, y: 52 },
      { text: "ROOM G // ARMORY VAULT S", x: 1102, y: 448 },
      { text: "ROOM H // HELIPAD EXIT", x: 1358, y: 52 }
    ],
    corridors: [
      { x: 32, y: 32, w: 148, h: 736 },
      { x: 244, y: 32, w: 300, h: 200 },
      { x: 244, y: 296, w: 300, h: 208 },
      { x: 244, y: 568, w: 300, h: 200 },
      { x: 608, y: 32, w: 304, h: 736 },
      { x: 976, y: 32, w: 252, h: 336 },
      { x: 976, y: 432, w: 252, h: 336 },
      { x: 1292, y: 32, w: 116, h: 736 }
    ],
    walls: [
      // Vertical Divider 1 (x: 196..228) - center opening y: 270..530
      { x: 196, y: 16, w: 32, h: 254 },
      { x: 196, y: 530, w: 32, h: 254 },
      // Horizontal Dividers between B/D and D/C (x: 228..560) with center doorways x: 356..464
      { x: 228, y: 248, w: 128, h: 32 },
      { x: 464, y: 248, w: 96, h: 32 },
      { x: 228, y: 520, w: 128, h: 32 },
      { x: 464, y: 520, w: 96, h: 32 },
      // Vertical Divider 2 (x: 560..592) - gates at 140..248 and 552..660, open center 330..470
      { x: 560, y: 16, w: 32, h: 124 },
      { x: 560, y: 248, w: 32, h: 82 },
      { x: 560, y: 470, w: 32, h: 82 },
      { x: 560, y: 660, w: 32, h: 124 },
      // Vertical Divider 3 (x: 928..960) - gate-6c at 160..272, open south pathway 528..640
      { x: 928, y: 16, w: 32, h: 144 },
      { x: 928, y: 272, w: 32, h: 256 },
      { x: 928, y: 640, w: 32, h: 144 },
      // Horizontal Divider between Crypt N (F) & Armory S (G), leaving foyer x: 1124..1244 open
      { x: 960, y: 384, w: 164, h: 32 },
      // Vertical Divider 4 (x: 1244..1276) - final Citadel gate at 328..472
      { x: 1244, y: 16, w: 32, h: 312 },
      { x: 1244, y: 472, w: 32, h: 312 }
    ],
    lockedGates: [
      { id: "gate-6a", x: 560, y: 140, w: 32, h: 108, label: "APEX SEAL A" },
      { id: "gate-6b", x: 560, y: 552, w: 32, h: 108, label: "APEX SEAL B" },
      { id: "gate-6c", x: 928, y: 160, w: 32, h: 112, label: "CRYPT DOOR" },
      { id: "gate-6d", x: 1244, y: 328, w: 32, h: 144, label: "CITADEL VAULT" }
    ],
    keys: [
      { id: "key-6a", x: 320, y: 120, unlocksGate: "gate-6a", label: "KEY A", color: "#fbbf24" },
      { id: "key-6b", x: 320, y: 680, unlocksGate: "gate-6b", label: "KEY B", color: "#38bdf8" },
      { id: "key-6c", x: 760, y: 125, unlocksGate: "gate-6c", label: "KEY C", color: "#a78bfa" },
      { id: "key-6d", x: 1065, y: 695, unlocksGate: "gate-6d", label: "CITADEL KEY", color: "#f43f5e" }
    ],
    movingBarriers: [
      { id: "barrier-6a", x: 200, y: 286, w: 24, h: 48, axis: "y", pattern: "pingpong", range: 170, speed: 1.05, phase: 0.1, label: "SEAL BARRIER" },
      { id: "barrier-6c", x: 1030, y: 130, w: 28, h: 28, pattern: "patrol-rect", rangeX: 110, rangeY: 110, speed: 0.78, phase: 0.4, label: "CRYPT DRONE" }
    ],
    obstacles: [
      { x: 64, y: 180, w: 46, h: 46, kind: "crate", pushable: true },
      { x: 64, y: 575, w: 46, h: 46, kind: "crate", pushable: true },
      { x: 280, y: 376, w: 48, h: 48, kind: "crate", pushable: true },
      { x: 465, y: 376, w: 54, h: 42, kind: "console", disablesBarrier: "barrier-6a" },
      { x: 736, y: 376, w: 48, h: 48, kind: "pillar" },
      { x: 733, y: 632, w: 54, h: 42, kind: "console", disablesBarrier: "barrier-6b" },
      { x: 1165, y: 270, w: 44, h: 44, kind: "pillar" },
      { x: 1165, y: 495, w: 44, h: 44, kind: "pillar" }
    ],
    hideZones: [
      { x: 46, y: 685, w: 62, h: 48, kind: "locker", label: "LOCKER 6A" },
      { x: 256, y: 162, w: 58, h: 50, kind: "cover", label: "LAB COVER" },
      { x: 478, y: 162, w: 62, h: 48, kind: "locker", label: "LOCKER 6B" },
      { x: 478, y: 582, w: 62, h: 48, kind: "locker", label: "LOCKER 6C" },
      { x: 624, y: 255, w: 58, h: 50, kind: "cover", label: "ATRIUM COVER" },
      { x: 836, y: 255, w: 62, h: 48, kind: "locker", label: "LOCKER 6D" },
      { x: 990, y: 290, w: 62, h: 48, kind: "locker", label: "LOCKER 6E" },
      { x: 990, y: 615, w: 58, h: 50, kind: "cover", label: "VAULT COVER" }
    ],
    lights: [
      { x: 84, y: 400, radius: 185, color: "251, 191, 36", intensity: 0.2 },
      { x: 394, y: 130, radius: 185, color: "244, 63, 94", intensity: 0.16 },
      { x: 394, y: 670, radius: 185, color: "56, 189, 248", intensity: 0.16 },
      { x: 760, y: 400, radius: 265, color: "244, 63, 94", intensity: 0.22 },
      { x: 760, y: 125, radius: 170, color: "167, 139, 250", intensity: 0.18 },
      { x: 1102, y: 190, radius: 195, color: "244, 63, 94", intensity: 0.18 },
      { x: 1102, y: 610, radius: 195, color: "251, 191, 36", intensity: 0.18 },
      { x: 1365, y: 400, radius: 225, color: "16, 185, 129", intensity: 0.3 }
    ],
    objectives: [
      { id: "intel-1", x: 106, y: 92 },
      { id: "intel-2", x: 106, y: 705 },
      { id: "intel-3", x: 488, y: 112 },
      { id: "intel-4", x: 760, y: 245 },
      { id: "intel-5", x: 1185, y: 112 },
      { id: "intel-6", x: 1185, y: 690 }
    ],
    bonusItems: [
      { id: "bonus-6a", x: 488, y: 690, points: 150, label: "CIPHER" },
      { id: "bonus-6b", x: 266, y: 465, points: 150, label: "TOKEN" },
      { id: "bonus-6c", x: 870, y: 705, points: 175, label: "CORE" },
      { id: "bonus-6d", x: 1005, y: 115, points: 200, label: "RELIC" },
      { id: "bonus-6e", x: 1358, y: 120, points: 250, label: "CROWN" }
    ],
    laserZones: [
      { id: "laser-6w", x: 567, y: 334, w: 18, h: 132, orientation: "vertical", active: true, onDuration: 2.0, offDuration: 2.8, phaseOffset: 0.0, switchId: "sw-6w", label: "LASER W1" },
      { id: "laser-6n", x: 642, y: 196, w: 236, h: 16, orientation: "horizontal", active: true, onDuration: 2.0, offDuration: 2.8, phaseOffset: 1.1, switchId: "sw-6n", label: "LASER N2" },
      { id: "laser-6s", x: 935, y: 532, w: 18, h: 104, orientation: "vertical", active: true, onDuration: 2.0, offDuration: 2.8, phaseOffset: 2.1, switchId: "sw-6s", label: "LASER S3" },
      { id: "laser-6v", x: 1298, y: 260, w: 106, h: 16, orientation: "horizontal", active: true, onDuration: 1.9, offDuration: 2.9, phaseOffset: 0.6, switchId: "sw-6v", label: "HELIPAD V" }
    ],
    switches: [
      { id: "sw-6w", x: 265, y: 315, w: 26, h: 26, targetLaserId: "laser-6w", activated: false, label: "SW-WEST" },
      { id: "sw-6n", x: 862, y: 92, w: 26, h: 26, targetLaserId: "laser-6n", activated: false, label: "SW-NORTH" },
      { id: "sw-6s", x: 862, y: 575, w: 26, h: 26, targetLaserId: "laser-6s", activated: false, label: "SW-SOUTH" },
      { id: "sw-6v", x: 1185, y: 382, w: 26, h: 26, targetLaserId: "laser-6v", activated: false, label: "SW-VAULT" }
    ],
    guards: [
      {
        id: "s6-airlock-watch",
        aiProfile: "standard",
        radioRadius: 180,
        investigateDuration: 2.5,
        scanSweep: 0.44,
        patrolPattern: "vertical",
        waypoints: [{ x: 146, y: 110 }, { x: 146, y: 690 }],
        patrolBounds: { x: 40, y: 60, w: 142, h: 660 },
        patrolMode: "pingpong",
        speed: 96,
        turnSpeed: 4.8,
        fov: Math.PI / 3.2,
        visionRange: 170,
        detectionRate: 1.32,
        suspicionDecay: 0.72,
        pauseDuration: 0.7
      },
      {
        id: "s6-archive-stalker",
        aiProfile: "standard",
        radioRadius: 180,
        investigateDuration: 2.6,
        scanSweep: 0.46,
        patrolPattern: "horizontal",
        waypoints: [{ x: 275, y: 668 }, { x: 520, y: 668 }],
        patrolBounds: { x: 244, y: 568, w: 300, h: 190 },
        patrolMode: "pingpong",
        speed: 98,
        turnSpeed: 4.9,
        fov: Math.PI / 3.2,
        visionRange: 172,
        detectionRate: 1.35,
        suspicionDecay: 0.7,
        pauseDuration: 0.65
      },
      {
        id: "s6-atrium-sentinel",
        aiProfile: "advanced",
        radioRadius: 190,
        investigateDuration: 2.8,
        scanSweep: 0.48,
        patrolPattern: "vertical",
        waypoints: [{ x: 648, y: 88 }, { x: 648, y: 710 }],
        patrolBounds: { x: 610, y: 50, w: 116, h: 695 },
        patrolMode: "pingpong",
        speed: 102,
        turnSpeed: 5.0,
        fov: Math.PI / 3.15,
        visionRange: 182,
        detectionRate: 1.4,
        suspicionDecay: 0.68,
        pauseDuration: 0.62
      },
      {
        id: "s6-crypt-hunter",
        aiProfile: "advanced",
        radioRadius: 195,
        investigateDuration: 2.8,
        scanSweep: 0.5,
        patrolPattern: "waypoint-loop",
        waypoints: [
          { x: 1005, y: 88 },
          { x: 1190, y: 88 },
          { x: 1190, y: 215 },
          { x: 1005, y: 215 }
        ],
        patrolBounds: { x: 978, y: 52, w: 245, h: 205 },
        patrolMode: "loop",
        speed: 106,
        turnSpeed: 5.1,
        fov: Math.PI / 3.15,
        visionRange: 188,
        detectionRate: 1.45,
        suspicionDecay: 0.66,
        pauseDuration: 0.58
      },
      {
        id: "s6-vault-warden",
        aiProfile: "advanced",
        radioRadius: 200,
        investigateDuration: 2.9,
        scanSweep: 0.5,
        patrolPattern: "horizontal",
        waypoints: [{ x: 1005, y: 575 }, { x: 1195, y: 575 }],
        patrolBounds: { x: 978, y: 520, w: 248, h: 120 },
        patrolMode: "pingpong",
        speed: 110,
        turnSpeed: 5.1,
        fov: Math.PI / 3.15,
        visionRange: 190,
        detectionRate: 1.48,
        suspicionDecay: 0.65,
        pauseDuration: 0.56
      }
    ]
  }
];

/**
 * Manages level loading, walls, corridors, obstacles, objectives, guards, and extraction state.
 */
class LevelSystem {
  constructor(definitions) {
    this.definitions = definitions;
    this.currentIndex = 0;
    this.current = null;
    this.worldWidth = GAME_CONFIG.WORLD_WIDTH;
    this.worldHeight = GAME_CONFIG.WORLD_HEIGHT;
    this.corridors = [];
    this.walls = [];
    this.obstacles = [];
    this.lockedGates = [];
    this.movingBarriers = [];
    this.laserZones = [];
    this.switches = [];
    this.keys = [];
    this.bonusItems = [];
    this.hideZones = [];
    this.colliders = [];
    this.lights = [];
    this.objectives = [];
    this.checkpoints = [];
    this.activeCheckpoint = null;
    this.guards = [];
    this.pulse = 0;
    this.doorOpenProgress = 0;
  }

  get totalLevels() {
    return this.definitions.length;
  }

  rebuildColliders() {
    const activeGates = this.lockedGates.filter((g) => !g.unlocked);
    const activeBarriers = this.movingBarriers.filter((b) => !b.disabled);
    this.colliders = [...this.walls, ...this.obstacles, ...activeGates, ...activeBarriers];
  }

  unlockGate(gateId) {
    const gate = this.lockedGates.find((g) => g.id === gateId && !g.unlocked);
    if (!gate) return null;
    gate.unlocked = true;
    this.rebuildColliders();
    return gate;
  }

  disableBarrier(barrierId) {
    const barrier = this.movingBarriers.find((b) => b.id === barrierId && !b.disabled);
    if (!barrier) return null;
    barrier.disabled = true;
    this.rebuildColliders();
    return barrier;
  }

  toggleSwitch(sw) {
    if (!sw) return null;
    sw.activated = !sw.activated;
    const laser = this.laserZones.find((lz) => lz.id === sw.targetLaserId);
    if (laser) {
      laser.switchDisabled = sw.activated;
      laser.active = !sw.activated;
      if (laser.switchDisabled) {
        laser.warning = false;
      }
    }
    return laser || null;
  }

  loadLevel(index) {
    this.currentIndex = CollisionSystem.clamp(index, 0, this.definitions.length - 1);
    const def = this.definitions[this.currentIndex];
    this.current = def;

    const wt = GAME_CONFIG.WALL_THICKNESS;
    this.worldWidth = def.worldWidth || GAME_CONFIG.WORLD_WIDTH;
    this.worldHeight = def.worldHeight || GAME_CONFIG.WORLD_HEIGHT;
    const W = this.worldWidth;
    const H = this.worldHeight;

    const borderWalls = [
      { x: 0, y: 0, w: W, h: wt },
      { x: 0, y: H - wt, w: W, h: wt },
      { x: 0, y: 0, w: wt, h: H },
      { x: W - wt, y: 0, w: wt, h: H }
    ];

    this.corridors = (def.corridors || []).map((c) => ({ ...c }));
    this.walls = [...borderWalls, ...def.walls.map((w) => ({ ...w }))];
    this.obstacles = (def.obstacles || []).map((o) => ({
      ...o,
      hacked: false
    }));
    this.lockedGates = (def.lockedGates || []).map((g) => ({
      ...g,
      unlocked: false,
      openProgress: 0
    }));
    this.movingBarriers = (def.movingBarriers || []).map((b) => ({
      ...b,
      baseX: b.x,
      baseY: b.y,
      baseSpeed: b.speed || 1,
      phase: b.phase || 0,
      disabled: false
    }));
    this.laserZones = (def.laserZones || []).map((lz) => ({
      ...lz,
      baseOnDuration: lz.onDuration || 0,
      baseOffDuration: lz.offDuration || 0,
      active: lz.active !== false,
      switchDisabled: false,
      warning: false,
      cycleTimer: lz.phaseOffset || 0
    }));
    this.switches = (def.switches || []).map((sw) => ({
      ...sw,
      activated: Boolean(sw.activated),
      rewardClaimed: false
    }));
    this.keys = (def.keys || []).map((k) => ({
      ...k,
      radius: 16,
      collected: false
    }));
    this.bonusItems = (def.bonusItems || []).map((b) => ({
      ...b,
      radius: 13,
      points: b.points || 125,
      collected: false,
      alreadyClaimed: false
    }));
    this.hideZones = (def.hideZones || []).map((z) => ({ ...z }));
    this.rebuildColliders();
    this.lights = (def.lights || []).map((l) => ({ ...l }));
    this.objectives = def.objectives.map((o) => ({
      ...o,
      radius: 13,
      collected: false
    }));
    this.checkpoints = (def.checkpoints || []).map((cp) => ({
      ...cp,
      radius: 22,
      activated: false
    }));
    this.activeCheckpoint = null;
    const worldBounds = { width: W, height: H };
    this.guards = def.guards.map((g, idx) => new Guard(g, worldBounds, { levelId: def.id, guardIndex: idx }));
    this.doorOpenProgress = 0;
    return this.current;
  }

  applyDifficultyProfile(profile) {
    if (!profile) return;
    for (const guard of this.guards) {
      guard.speed = guard.baseSpeed * profile.guardSpeedScale;
      guard.detectionRate = guard.baseDetectionRate * profile.detectionScale;
      guard.suspicionDecay = guard.baseSuspicionDecay * profile.suspicionDecayScale;
    }
    for (const b of this.movingBarriers) {
      b.speed = b.baseSpeed * profile.barrierSpeedScale;
    }
    for (const lz of this.laserZones) {
      if (lz.baseOnDuration > 0 && lz.baseOffDuration > 0) {
        lz.onDuration = lz.baseOnDuration * profile.laserOnScale;
        lz.offDuration = lz.baseOffDuration * profile.laserOffScale;
        lz.cycleTimer = lz.cycleTimer % (lz.onDuration + lz.offDuration);
      }
    }
  }

  collectedCount() {
    return this.objectives.filter((o) => o.collected).length;
  }

  collectedKeyCount() {
    return this.keys.filter((k) => k.collected).length;
  }

  collectedBonusCount() {
    return this.bonusItems.filter((b) => b.collected || b.alreadyClaimed).length;
  }

  activatedSwitchCount() {
    return this.switches.filter((sw) => sw.activated).length;
  }

  allObjectivesCollected() {
    const intelDone = this.objectives.every((o) => o.collected);
    if (!intelDone) return false;
    if (this.current && this.current.requireAllKeys && this.keys.length > 0) {
      if (!this.keys.every((k) => k.collected)) return false;
    }
    if (this.current && this.current.requireAllSwitches && this.switches.length > 0) {
      return this.switches.every((sw) => sw.activated);
    }
    return true;
  }

  getMissingExitRequirements() {
    const missing = [];
    const intelLeft = this.objectives.length - this.collectedCount();
    if (intelLeft > 0) missing.push(`INTEL ${intelLeft}`);
    if (this.current && this.current.requireAllKeys && this.keys.length > 0) {
      const keysLeft = this.keys.length - this.collectedKeyCount();
      if (keysLeft > 0) missing.push(`KEY ${keysLeft}`);
    }
    if (this.current && this.current.requireAllSwitches && this.switches.length > 0) {
      const swLeft = this.switches.length - this.activatedSwitchCount();
      if (swLeft > 0) missing.push(`SW ${swLeft}`);
    }
    return missing;
  }

  findInteractTarget(player) {
    // 0. If currently inside a stealth locker, allow exiting immediately via Interact
    if (player.hiddenLocker) {
      const l = player.hiddenLocker;
      return {
        type: "locker-exit",
        target: l,
        x: l.x + l.w / 2,
        y: l.y - 14,
        label: "EXIT LOCKER"
      };
    }

    // 1. Nearby interactive stealth locker
    for (const zone of this.hideZones) {
      if (zone.kind !== "locker") continue;
      const cx = CollisionSystem.clamp(player.x, zone.x, zone.x + zone.w);
      const cy = CollisionSystem.clamp(player.y, zone.y, zone.y + zone.h);
      const dist = Math.hypot(player.x - cx, player.y - cy);
      if (dist <= player.radius + 20) {
        return {
          type: "locker-enter",
          target: zone,
          x: zone.x + zone.w / 2,
          y: zone.y - 14,
          label: "ENTER LOCKER"
        };
      }
    }

    // 1.5 Nearby locked gate (key-gated doors in Levels 4-6, console/direct gates in Levels 2-3)
    for (const gate of this.lockedGates) {
      if (gate.unlocked) continue;
      const requiredKey = this.keys.find((k) => k.unlocksGate === gate.id);
      const linkedConsole = this.obstacles.find(
        (obs) => obs.kind === "console" && obs.unlocksGate === gate.id
      );
      const cx = CollisionSystem.clamp(player.x, gate.x, gate.x + gate.w);
      const cy = CollisionSystem.clamp(player.y, gate.y, gate.y + gate.h);
      const dist = Math.hypot(player.x - cx, player.y - cy);
      if (dist <= player.radius + 36) {
        if (requiredKey) {
          return {
            type: requiredKey.collected ? "gate-unlock" : "gate-locked",
            target: gate,
            x: gate.x + gate.w / 2,
            y: gate.y - 14,
            label: requiredKey.collected
              ? `OPEN ${gate.label} (${requiredKey.label}) [E / ENTER]`
              : `LOCKED // REQUIRES ${requiredKey.label}`
          };
        }
        return {
          type: "gate-unlock",
          target: gate,
          linkedConsole: linkedConsole || null,
          x: gate.x + gate.w / 2,
          y: gate.y - 14,
          label: `OPEN ${gate.label} [E / ENTER]`
        };
      }
    }

    // 1.6 Nearby laser control switch
    for (const sw of this.switches) {
      const cx = CollisionSystem.clamp(player.x, sw.x, sw.x + sw.w);
      const cy = CollisionSystem.clamp(player.y, sw.y, sw.y + sw.h);
      const dist = Math.hypot(player.x - cx, player.y - cy);
      if (dist <= player.radius + 32) {
        const linkedLaser = this.laserZones.find((lz) => lz.id === sw.targetLaserId);
        const laserState = linkedLaser
          ? linkedLaser.active
            ? "ON"
            : linkedLaser.warning
              ? "WARN"
              : "OFF"
          : "OFF";
        const bonusTag = !sw.activated && !sw.rewardClaimed ? " (+75)" : "";
        return {
          type: "switch",
          target: sw,
          x: sw.x + sw.w / 2,
          y: sw.y - 14,
          label: sw.activated
            ? `RESET ${sw.label} // LASER: ${laserState}`
            : `ACTIVATE ${sw.label} // LASER: ${laserState}${bonusTag}`
        };
      }
    }

    // 2. Prioritize nearby unhacked security console terminals
    for (const obs of this.obstacles) {
      if (obs.kind !== "console" || obs.hacked) continue;
      const cx = CollisionSystem.clamp(player.x, obs.x, obs.x + obs.w);
      const cy = CollisionSystem.clamp(player.y, obs.y, obs.y + obs.h);
      const dist = Math.hypot(player.x - cx, player.y - cy);
      if (dist <= player.radius + 36) {
        const linkedGate = obs.unlocksGate
          ? this.lockedGates.find((g) => g.id === obs.unlocksGate)
          : null;
        const linkedBarrier = obs.disablesBarrier
          ? this.movingBarriers.find((b) => b.id === obs.disablesBarrier)
          : null;
        const label = linkedGate
          ? `HACK TERMINAL // UNLOCK ${linkedGate.label} (+150)`
          : linkedBarrier
            ? `HACK TERMINAL // DISABLE ${linkedBarrier.label} (+150)`
            : "HACK TERMINAL (+150)";
        return {
          type: "terminal",
          target: obs,
          x: obs.x + obs.w / 2,
          y: obs.y - 14,
          label
        };
      }
    }

    // 3. Adjacent intel pickup within extended interact reach
    for (const obj of this.objectives) {
      if (obj.collected) continue;
      const dist = Math.hypot(player.x - obj.x, player.y - obj.y);
      if (dist <= player.radius + obj.radius + 14) {
        return {
          type: "intel",
          target: obj,
          x: obj.x,
          y: obj.y - 22,
          label: "COLLECT INTEL"
        };
      }
    }

    // 4. Cover area quick-toggle when standing inside or beside
    for (const zone of this.hideZones) {
      if (zone.kind === "locker") continue;
      if (CollisionSystem.circleCenterInRect(player, zone)) {
        return {
          type: "cover",
          target: zone,
          x: zone.x + zone.w / 2,
          y: zone.y - 12,
          label: player.isHiding ? "EXIT COVER" : "HIDE IN COVER"
        };
      }
    }

    return null;
  }

  update(dt) {
    this.pulse += dt * 3;
    const targetOpen = this.allObjectivesCollected() ? 1 : 0;
    this.doorOpenProgress += (targetOpen - this.doorOpenProgress) * Math.min(1, dt * 4.5);
    for (const gate of this.lockedGates) {
      const targetGateOpen = gate.unlocked ? 1 : 0;
      gate.openProgress += (targetGateOpen - gate.openProgress) * Math.min(1, dt * 5);
    }
    if (this.movingBarriers.length > 0) {
      let moved = false;
      for (const b of this.movingBarriers) {
        if (b.disabled) continue;
        b.phase += dt * b.speed;
        const pattern = b.pattern || "sine";
        b.inSafePause = false;

        if (pattern === "patrol-rect") {
          const rx = b.rangeX || 48;
          const ry = b.rangeY || 48;
          const t = ((b.phase % 4) + 4) % 4;
          if (t < 1) {
            b.x = b.baseX + rx * t;
            b.y = b.baseY;
          } else if (t < 2) {
            b.x = b.baseX + rx;
            b.y = b.baseY + ry * (t - 1);
          } else if (t < 3) {
            b.x = b.baseX + rx * (3 - t);
            b.y = b.baseY + ry;
          } else {
            b.x = b.baseX;
            b.y = b.baseY + ry * (4 - t);
          }
        } else if (pattern === "pulse") {
          // Hold safely at each endpoint before sweeping smoothly across
          const cycle = ((b.phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const norm = cycle / (Math.PI * 2);
          let frac = 0;
          if (norm < 0.25) {
            frac = 0;
            b.inSafePause = true;
          } else if (norm < 0.5) {
            frac = (norm - 0.25) / 0.25;
          } else if (norm < 0.75) {
            frac = 1;
            b.inSafePause = true;
          } else {
            frac = 1 - (norm - 0.75) / 0.25;
          }
          const offset = frac * b.range;
          if (b.axis === "x") {
            b.x = b.baseX + offset;
          } else {
            b.y = b.baseY + offset;
          }
        } else if (pattern === "pingpong") {
          // Constant-speed predictable linear oscillation
          const cyc = ((b.phase / Math.PI) % 2 + 2) % 2;
          const frac = cyc <= 1 ? cyc : 2 - cyc;
          const offset = frac * b.range;
          if (b.axis === "x") {
            b.x = b.baseX + offset;
          } else {
            b.y = b.baseY + offset;
          }
        } else {
          // Smooth sinusoidal sweep (default for Levels 2-4)
          const offset = (Math.sin(b.phase) * 0.5 + 0.5) * b.range;
          if (b.axis === "x") {
            b.x = b.baseX + offset;
          } else {
            b.y = b.baseY + offset;
          }
        }
        moved = true;
      }
      if (moved) {
        this.rebuildColliders();
      }
    }
    for (const lz of this.laserZones) {
      if (lz.switchDisabled) {
        lz.active = false;
        lz.warning = false;
        continue;
      }
      if (lz.onDuration > 0 && lz.offDuration > 0) {
        const period = lz.onDuration + lz.offDuration;
        lz.cycleTimer = (lz.cycleTimer + dt) % period;
        lz.active = lz.cycleTimer < lz.onDuration;
        lz.warning = !lz.active && lz.cycleTimer >= period - 0.6;
      }
    }
  }

  renderFloor(ctx) {
    const W = this.worldWidth;
    const H = this.worldHeight;
    const levelId = this.current ? this.current.id : 1;
    const biome = ForestEnvRenderer.getBiome(levelId);

    // 1. Rich forest ground base with soft canopy gradient
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    bgGrad.addColorStop(0, biome.groundAlt);
    bgGrad.addColorStop(1, biome.groundBase);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Dappled organic grass / moss patches
    for (let i = 0; i < 42; i++) {
      const px = ForestEnvRenderer.hash(i * 13 + levelId * 97) * W;
      const py = ForestEnvRenderer.hash(i * 29 + levelId * 53) * H;
      const rx = 28 + ForestEnvRenderer.hash(i * 7 + levelId) * 58;
      const ry = 18 + ForestEnvRenderer.hash(i * 11 + levelId) * 38;
      ctx.fillStyle = i % 2 === 0 ? biome.groundGlow : "rgba(0, 0, 0, 0.11)";
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, ForestEnvRenderer.hash(i * 5) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Winding forest river with mossy pebble banks & deep channel
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Muddy/sandy riverbank
    ForestEnvRenderer.drawRiverPath(ctx, W, H, biome.riverSeed);
    ctx.strokeStyle = biome.trailEdge;
    ctx.lineWidth = 74;
    ctx.stroke();
    // Shallow turquoise edge
    ForestEnvRenderer.drawRiverPath(ctx, W, H, biome.riverSeed);
    ctx.strokeStyle = biome.waterShallow;
    ctx.lineWidth = 56;
    ctx.stroke();
    // Deeper center current
    ForestEnvRenderer.drawRiverPath(ctx, W, H, biome.riverSeed);
    ctx.strokeStyle = biome.waterDeep;
    ctx.lineWidth = 34;
    ctx.stroke();
    ctx.restore();

    // Riverbank rocks along the water's edge
    const riverBaseX = biome.riverSeed % 2 === 0 ? W * 0.52 : W * 0.64;
    const riverAmp = 46 + (biome.riverSeed % 3) * 14;
    for (let i = 0; i < 14; i++) {
      const ry = 40 + (i / 14) * (H - 80);
      const wave = Math.sin((ry / H) * Math.PI * 2.1 + biome.riverSeed * 0.9) * riverAmp;
      const side = i % 2 === 0 ? -1 : 1;
      const rx = riverBaseX + wave + side * (32 + ForestEnvRenderer.hash(i * 23 + levelId) * 8);
      ForestEnvRenderer.drawRock(ctx, rx, ry, 7 + (i % 3) * 2.5, 5 + (i % 2) * 2, biome, i * 0.7);
    }

    // 4. Dirt forest trails along corridor rectangles
    for (const cor of this.corridors) {
      ctx.fillStyle = biome.trailEdge;
      ctx.beginPath();
      ctx.roundRect(cor.x - 2, cor.y - 2, cor.w + 4, cor.h + 4, 8);
      ctx.fill();

      ctx.fillStyle = biome.trailFill;
      ctx.beginPath();
      ctx.roundRect(cor.x + 2, cor.y + 2, Math.max(4, cor.w - 4), Math.max(4, cor.h - 4), 6);
      ctx.fill();

      // Subtle stepping stones inside trails
      const count = Math.min(8, Math.max(2, Math.floor((cor.w + cor.h) / 140)));
      ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
      for (let s = 0; s < count; s++) {
        const sx = cor.x + 18 + ForestEnvRenderer.hash(s * 17 + cor.x + levelId) * Math.max(10, cor.w - 36);
        const sy = cor.y + 18 + ForestEnvRenderer.hash(s * 31 + cor.y + levelId) * Math.max(10, cor.h - 36);
        ctx.beginPath();
        ctx.ellipse(sx, sy, 6, 4, s * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Wooden bridges automatically spanning wherever horizontal corridors cross the river
    for (const cor of this.corridors) {
      if (cor.w < 120 || cor.h > 140) continue;
      const midY = cor.y + cor.h * 0.5;
      const wave = Math.sin((midY / H) * Math.PI * 2.1 + biome.riverSeed * 0.9) * riverAmp;
      const riverX = riverBaseX + wave;
      if (cor.x < riverX - 24 && cor.x + cor.w > riverX + 24) {
        const bridgeW = 86;
        ForestEnvRenderer.drawWoodenBridge(ctx, riverX - bridgeW * 0.5, cor.y + 3, bridgeW, Math.max(24, cor.h - 6));
      }
    }
    // Explicit wooden bridges defined on the level (e.g. Level 2 River Crossing)
    if (this.current && Array.isArray(this.current.bridges)) {
      for (const br of this.current.bridges) {
        ForestEnvRenderer.drawWoodenBridge(ctx, br.x, br.y, br.w, br.h);
      }
    }
    // Always ensure at least two scenic wooden crossing bridges on every map
    for (const fracY of [0.3, 0.72]) {
      const by = H * fracY - 26;
      const wave = Math.sin(fracY * Math.PI * 2.1 + biome.riverSeed * 0.9) * riverAmp;
      const riverX = riverBaseX + wave;
      ForestEnvRenderer.drawWoodenBridge(ctx, riverX - 42, by, 84, 52);
    }

    // 6. Grass blade tufts & tiny forest wildflowers
    for (let i = 0; i < 64; i++) {
      const gx = 28 + ForestEnvRenderer.hash(i * 41 + levelId * 19) * (W - 56);
      const gy = 28 + ForestEnvRenderer.hash(i * 59 + levelId * 37) * (H - 56);
      ctx.strokeStyle = biome.treeLight;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx - 3, gy - 6);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 3, gy - 5);
      ctx.stroke();

      if (i % 4 === 0 && biome.flowerColors.length > 0) {
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = biome.flowerColors[i % biome.flowerColors.length];
        ctx.beginPath();
        ctx.arc(gx + 4, gy - 2, 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 7. Scenic forest camp canvas tent near campPos
    if (biome.campPos) {
      ForestEnvRenderer.drawCanvasTent(ctx, biome.campPos.x - 36, biome.campPos.y - 26, -0.32, levelId === 4 ? "#e7d0b0" : "#d6c3a3");
    }

    // Extraction wooden deck clearing ring for final level
    if (levelId === 6 && this.current && this.current.exitZone) {
      const ex = this.current.exitZone;
      const cx = ex.x + ex.w / 2;
      const cy = ex.y + ex.h / 2;
      ctx.save();
      ctx.strokeStyle = "rgba(52, 211, 153, 0.3)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.25)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  renderHideZones(ctx, player) {
    const levelId = this.current ? this.current.id : 1;
    const biome = ForestEnvRenderer.getBiome(levelId);
    ctx.save();
    for (const zone of this.hideZones) {
      const cx = zone.x + zone.w / 2;
      const cy = zone.y + zone.h / 2;

      if (zone.kind === "locker") {
        const occupied = player && player.hiddenLocker === zone;

        // Forest ranger canvas hideout tent / hollow shelter
        ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
        ctx.beginPath();
        ctx.roundRect(zone.x + 3, zone.y + 4, zone.w, zone.h, 4);
        ctx.fill();

        ctx.fillStyle = occupied ? "#14532d" : "#8b7355";
        ctx.strokeStyle = occupied ? "#34d399" : "#4a331d";
        ctx.lineWidth = occupied ? 2.1 : 1.5;
        ctx.beginPath();
        ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 4);
        ctx.fill();
        ctx.stroke();

        // Canvas tent ridge & flap lines
        ctx.strokeStyle = occupied ? "rgba(110, 231, 183, 0.65)" : "rgba(62, 46, 26, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(zone.x + 4, cy);
        ctx.lineTo(zone.x + zone.w - 4, cy);
        ctx.stroke();

        // Small hanging lantern status dot
        ctx.beginPath();
        ctx.arc(zone.x + zone.w - 8, zone.y + 9, 3, 0, Math.PI * 2);
        ctx.fillStyle = occupied ? "#34d399" : "#fde047";
        ctx.fill();

        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = occupied ? "#a7f3d0" : "#fef3c7";
        ctx.fillText(occupied ? "HIDDEN" : "TENT", cx, zone.y + zone.h - 10);
      } else {
        const occupied = player && CollisionSystem.circleCenterInRect(player, zone);
        const active = occupied && player.isHiding;

        // Lush layered fern & bush cover patch
        ctx.fillStyle = active ? "rgba(16, 185, 129, 0.24)" : "rgba(8, 28, 16, 0.42)";
        ctx.beginPath();
        ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 10);
        ctx.fill();

        const bushCount = Math.max(3, Math.floor((zone.w * zone.h) / 900));
        for (let i = 0; i < bushCount; i++) {
          const bx = zone.x + 12 + ForestEnvRenderer.hash(i * 13 + zone.x) * Math.max(8, zone.w - 24);
          const by = zone.y + 12 + ForestEnvRenderer.hash(i * 23 + zone.y) * Math.max(8, zone.h - 24);
          const br = 9 + (i % 3) * 3.5;
          ctx.fillStyle = active ? "#15803d" : biome.bushColor;
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = active ? "#4ade80" : biome.treeLight;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.arc(bx - br * 0.22, by - br * 0.22, br * 0.48, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        ctx.strokeStyle = active
          ? "rgba(52, 211, 153, 0.85)"
          : "rgba(134, 239, 172, 0.35)";
        ctx.lineWidth = active ? 1.85 : 1.15;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.roundRect(zone.x + 0.5, zone.y + 0.5, zone.w - 1, zone.h - 1, 10);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = "bold 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = active ? "#bbf7d0" : "rgba(220, 252, 231, 0.72)";
        ctx.fillText(active ? "HIDDEN" : "BUSH", cx, cy);
      }
    }
    ctx.restore();
  }

  renderSpawnZone(ctx) {
    const sp = this.current.playerSpawn;
    const size = 48;
    const x = sp.x - size / 2;
    const y = sp.y - size / 2;
    ctx.save();
    ctx.fillStyle = "rgba(254, 240, 138, 0.1)";
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, size * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(134, 239, 172, 0.5)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "bold 9px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(220, 252, 231, 0.85)";
    ctx.fillText("CAMP START", sp.x, y + size + 12);
    ctx.restore();
  }

  renderExitZone(ctx) {
    const exit = this.current.exitZone;
    const unlocked = this.allObjectivesCollected();
    const glow = 0.55 + 0.25 * Math.sin(this.pulse * 1.5);
    const cx = exit.x + exit.w / 2;
    const cy = exit.y + exit.h / 2;
    const openFrac = CollisionSystem.clamp(this.doorOpenProgress, 0, 1);

    ctx.save();
    // Wooden extraction threshold deck
    ctx.fillStyle = unlocked
      ? `rgba(16, 185, 129, ${0.24 + 0.08 * Math.sin(this.pulse)})`
      : "#4a3321";
    ctx.fillRect(exit.x, exit.y, exit.w, exit.h);

    // Timber double gate leaves sliding open outward when objective complete
    const halfW = exit.w / 2;
    const slideOffset = openFrac * (halfW - 6);
    const panelW = Math.max(4, halfW - slideOffset);
    ctx.fillStyle = unlocked ? "rgba(21, 128, 61, 0.48)" : "#5c3d24";
    ctx.fillRect(exit.x + 1, exit.y + 1, panelW, exit.h - 2);
    ctx.fillRect(exit.x + exit.w - panelW - 1, exit.y + 1, panelW, exit.h - 2);

    ctx.strokeStyle = unlocked
      ? `rgba(52, 211, 153, ${glow})`
      : "rgba(217, 119, 6, 0.65)";
    ctx.lineWidth = 2.2;
    ctx.strokeRect(exit.x, exit.y, exit.w, exit.h);

    // Spirit beacon ring inside open timber archway
    const ringRadius = 18 + Math.sin(this.pulse * 1.6) * 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
    ctx.strokeStyle = unlocked ? "rgba(110, 231, 183, 0.85)" : "rgba(251, 191, 36, 0.35)";
    ctx.lineWidth = 1.75;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Corner wooden gate posts
    ctx.fillStyle = "#3b2614";
    for (const [px, py] of [
      [exit.x - 3, exit.y - 3],
      [exit.x + exit.w - 5, exit.y - 3],
      [exit.x - 3, exit.y + exit.h - 5],
      [exit.x + exit.w - 5, exit.y + exit.h - 5]
    ]) {
      ctx.fillRect(px, py, 8, 8);
    }

    ctx.font = "bold 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = unlocked ? "#a7f3d0" : "#fde68a";
    ctx.fillText(unlocked ? "GATE OPEN" : "GATE LOCKED", cx, cy);
    ctx.restore();
  }

  renderLockedGates(ctx) {
    if (!this.lockedGates.length) return;
    ctx.save();
    for (const gate of this.lockedGates) {
      const cx = gate.x + gate.w / 2;
      const cy = gate.y + gate.h / 2;
      const openFrac = CollisionSystem.clamp(gate.openProgress, 0, 1);

      // Floor threshold
      ctx.fillStyle = gate.unlocked ? "rgba(16, 185, 129, 0.12)" : "rgba(245, 158, 11, 0.12)";
      ctx.fillRect(gate.x, gate.y, gate.w, gate.h);

      // Heavy timber palisade sliding gate panels
      const isVertical = gate.h >= gate.w;
      if (isVertical) {
        const halfH = gate.h / 2;
        const slide = openFrac * (halfH - 6);
        const panelH = Math.max(4, halfH - slide);
        ctx.fillStyle = gate.unlocked ? "rgba(21, 128, 61, 0.42)" : "#5c3b22";
        ctx.fillRect(gate.x + 2, gate.y + 1, gate.w - 4, panelH);
        ctx.fillRect(gate.x + 2, gate.y + gate.h - panelH - 1, gate.w - 4, panelH);
      } else {
        const halfW = gate.w / 2;
        const slide = openFrac * (halfW - 6);
        const panelW = Math.max(4, halfW - slide);
        ctx.fillStyle = gate.unlocked ? "rgba(21, 128, 61, 0.42)" : "#5c3b22";
        ctx.fillRect(gate.x + 1, gate.y + 2, panelW, gate.h - 4);
        ctx.fillRect(gate.x + gate.w - panelW - 1, gate.y + 2, panelW, gate.h - 4);
      }

      // Laser barrier beams when locked
      if (!gate.unlocked) {
        const beamAlpha = 0.55 + 0.35 * Math.sin(this.pulse * 2.2);
        ctx.strokeStyle = `rgba(245, 158, 11, ${beamAlpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (isVertical) {
          for (let offset = -6; offset <= 6; offset += 6) {
            ctx.moveTo(cx + offset, gate.y + 4);
            ctx.lineTo(cx + offset, gate.y + gate.h - 4);
          }
        } else {
          for (let offset = -6; offset <= 6; offset += 6) {
            ctx.moveTo(gate.x + 4, cy + offset);
            ctx.lineTo(gate.x + gate.w - 4, cy + offset);
          }
        }
        ctx.stroke();
      }

      ctx.strokeStyle = gate.unlocked ? "rgba(52, 211, 153, 0.7)" : "rgba(245, 158, 11, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gate.x + 0.5, gate.y + 0.5, gate.w - 1, gate.h - 1);

      // Gate status tag
      const requiredKey = this.keys.find((k) => k.unlocksGate === gate.id);
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const tagText = gate.unlocked
        ? `${gate.label} OPEN`
        : requiredKey
          ? requiredKey.collected
            ? `${gate.label} [E / ENTER]`
            : `${gate.label} LOCKED [${requiredKey.label}]`
          : `${gate.label} [E / ENTER]`;
      const tagW = ctx.measureText(tagText).width + 10;
      ctx.fillStyle = "rgba(6, 11, 18, 0.88)";
      ctx.fillRect(cx - tagW / 2, gate.y - 16, tagW, 14);
      ctx.fillStyle = gate.unlocked ? "#6ee7b7" : "#fbbf24";
      ctx.fillText(tagText, cx, gate.y - 9);
    }
    ctx.restore();
  }

  renderCheckpoints(ctx) {
    if (!this.checkpoints || this.checkpoints.length === 0) return;
    const pulse = 0.5 + 0.5 * Math.sin(this.pulse * 1.6);
    ctx.save();
    for (const cp of this.checkpoints) {
      const r = cp.radius + pulse * 4;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, r, 0, Math.PI * 2);
      ctx.fillStyle = cp.activated
        ? `rgba(16, 185, 129, ${0.18 + pulse * 0.12})`
        : `rgba(56, 189, 248, ${0.12 + pulse * 0.1})`;
      ctx.fill();
      ctx.strokeStyle = cp.activated ? "rgba(52, 211, 153, 0.9)" : "rgba(56, 189, 248, 0.7)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Inner diamond emblem
      ctx.beginPath();
      ctx.moveTo(cp.x, cp.y - 8);
      ctx.lineTo(cp.x + 8, cp.y);
      ctx.lineTo(cp.x, cp.y + 8);
      ctx.lineTo(cp.x - 8, cp.y);
      ctx.closePath();
      ctx.fillStyle = cp.activated ? "#10b981" : "#38bdf8";
      ctx.fill();

      // Label tag
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const tag = cp.activated ? "CP SAVED" : "CHECKPOINT";
      const tw = ctx.measureText(tag).width + 10;
      ctx.fillStyle = "rgba(6, 11, 18, 0.85)";
      ctx.fillRect(cp.x - tw / 2, cp.y - 26, tw, 13);
      ctx.fillStyle = cp.activated ? "#6ee7b7" : "#7dd3fc";
      ctx.fillText(tag, cp.x, cp.y - 19.5);
    }
    ctx.restore();
  }

  renderExitIndicator(ctx, player, camera = { x: 0, y: 0 }) {
    const exit = this.current.exitZone;
    const ex = exit.x + exit.w / 2;
    const ey = exit.y + exit.h / 2;
    const unlocked = this.allObjectivesCollected();
    const collected = this.collectedCount();
    const total = this.objectives.length;

    // Top-center objective / exit door status beacon
    ctx.save();
    const swDone = this.activatedSwitchCount();
    const swTotal = this.switches.length;
    const keysDone = this.collectedKeyCount();
    const keysTotal = this.keys.length;
    let label = `EXIT LOCKED // COLLECT INTEL (${collected}/${total})`;
    if (unlocked) {
      label = "EXIT DOOR OPEN // PROCEED TO EXIT";
    } else if (this.current) {
      const parts = [`INTEL (${collected}/${total})`];
      if (this.current.requireAllKeys && keysTotal > 0) {
        parts.push(`KEYS (${keysDone}/${keysTotal})`);
      }
      if (this.current.requireAllSwitches && swTotal > 0) {
        parts.push(`SWITCHES (${swDone}/${swTotal})`);
      }
      label = `EXIT LOCKED // ${parts.join(" Â· ")}`;
    }
    ctx.font = "bold 11px Consolas, monospace";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 28;
    const pillH = 22;
    const px = (GAME_CONFIG.WORLD_WIDTH - pillW) / 2;
    const py = 22;

    ctx.fillStyle = "rgba(6, 11, 18, 0.86)";
    ctx.strokeStyle = unlocked ? "rgba(16, 185, 129, 0.85)" : "rgba(245, 158, 11, 0.55)";
    ctx.lineWidth = 1.25;
    ctx.fillRect(px, py, pillW, pillH);
    ctx.strokeRect(px, py, pillW, pillH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = unlocked ? "#6ee7b7" : "#fde047";
    ctx.fillText(label, GAME_CONFIG.WORLD_WIDTH / 2, py + pillH / 2 + 0.5);

    // Directional compass arrow around player pointing toward the open exit door
    if (unlocked && player) {
      const dx = ex - player.renderX;
      const dy = ey - player.renderY;
      const dist = Math.hypot(dx, dy);
      if (dist > 55) {
        const dirAngle = Math.atan2(dy, dx);
        const orbitR = 30;
        const ax = player.renderX - Math.round(camera.x) + Math.cos(dirAngle) * orbitR;
        const ay = player.renderY - Math.round(camera.y) + Math.sin(dirAngle) * orbitR;
        ctx.translate(ax, ay);
        ctx.rotate(dirAngle);
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-2, 0);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fillStyle = `rgba(52, 211, 153, ${0.65 + 0.3 * Math.sin(this.pulse * 2)})`;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  renderWalls(ctx) {
    const levelId = this.current ? this.current.id : 1;
    const biome = ForestEnvRenderer.getBiome(levelId);
    ctx.save();

    if (this.current && Array.isArray(this.current.zoneLabels)) {
      ctx.font = "bold 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(254, 243, 199, 0.52)";
      for (const zl of this.current.zoneLabels) {
        ctx.fillText(zl.text, zl.x, zl.y);
      }
    }

    // Cast shadows beneath timber palisades & forest ridges
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    for (const wall of this.walls) {
      ctx.fillRect(wall.x + 5, wall.y + 6, wall.w, wall.h);
    }

    for (const wall of this.walls) {
      // Timber/stone ridge wall fill
      const grad = ctx.createLinearGradient(wall.x, wall.y, wall.x, wall.y + wall.h);
      grad.addColorStop(0, biome.wallTop);
      grad.addColorStop(1, biome.wallEdge);
      ctx.fillStyle = grad;
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

      // Bark/stone grain lines
      ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
      ctx.lineWidth = 1;
      if (wall.w >= wall.h) {
        for (let px = wall.x + 14; px < wall.x + wall.w - 6; px += 16) {
          ctx.beginPath();
          ctx.moveTo(px, wall.y + 2);
          ctx.lineTo(px, wall.y + wall.h - 2);
          ctx.stroke();
        }
      } else {
        for (let py = wall.y + 14; py < wall.y + wall.h - 6; py += 16) {
          ctx.beginPath();
          ctx.moveTo(wall.x + 2, py);
          ctx.lineTo(wall.x + wall.w - 2, py);
          ctx.stroke();
        }
      }

      // Mossy outline
      ctx.strokeStyle = biome.wallAccent;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(wall.x + 0.5, wall.y + 0.5, wall.w - 1, wall.h - 1);
      ctx.globalAlpha = 1;

      // Lush tree canopies perched along thick forest walls & perimeter ridges
      if (wall.w >= 26 && wall.h >= 26) {
        const area = wall.w * wall.h;
        const treeCount = Math.min(7, Math.max(1, Math.floor(area / 3200)));
        for (let t = 0; t < treeCount; t++) {
          const tx = wall.x + 14 + ForestEnvRenderer.hash(t * 19 + wall.x + levelId) * Math.max(4, wall.w - 28);
          const ty = wall.y + 14 + ForestEnvRenderer.hash(t * 29 + wall.y + levelId) * Math.max(4, wall.h - 28);
          const tr = Math.min(20, Math.max(11, Math.min(wall.w, wall.h) * 0.46));
          ForestEnvRenderer.drawTree(ctx, tx, ty, tr, biome, t + levelId);
        }
      } else {
        // Smaller hedge tufts along narrow timber walls
        const horiz = wall.w >= wall.h;
        const len = horiz ? wall.w : wall.h;
        const step = 62;
        for (let off = 22; off < len - 18; off += step) {
          const tx = horiz ? wall.x + off : wall.x + wall.w * 0.5;
          const ty = horiz ? wall.y + wall.h * 0.5 : wall.y + off;
          if (ForestEnvRenderer.hash(tx * 0.7 + ty * 1.1 + levelId) > 0.35) {
            ForestEnvRenderer.drawTree(ctx, tx, ty, 12.5, biome, Math.floor(off) + levelId);
          }
        }
      }
    }
    ctx.restore();
  }

  renderObstacles(ctx, { staticOnly = false } = {}) {
    ctx.save();
    for (const obs of this.obstacles) {
      if (staticOnly && obs.pushable) continue;
      this.renderSingleObstacle(ctx, obs);
    }
    ctx.restore();
  }

  renderDynamicObstacles(ctx) {
    if (!this.obstacles.some((o) => o.pushable)) return;
    ctx.save();
    for (const obs of this.obstacles) {
      if (!obs.pushable) continue;
      this.renderSingleObstacle(ctx, obs);
    }
    ctx.restore();
  }

  renderSingleObstacle(ctx, obs) {
    // Cast shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
    ctx.beginPath();
    ctx.roundRect(obs.x + 4, obs.y + 5, obs.w, obs.h, 4);
    ctx.fill();

    if (obs.kind === "console") {
      // Forest ranger signal map stand with glowing lantern
      ctx.fillStyle = obs.hacked ? "#14532d" : "#5c3d24";
      ctx.strokeStyle = obs.hacked ? "#4ade80" : "#2e1c0e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 3);
      ctx.fill();
      ctx.stroke();
      // Parchment map / signal panel
      ctx.fillStyle = obs.hacked ? "#86efac" : "#fef3c7";
      ctx.fillRect(obs.x + 5, obs.y + 5, Math.max(6, obs.w - 10), Math.max(6, obs.h * 0.48));
      // Glowing indicator lantern
      ctx.fillStyle = obs.hacked ? "#34d399" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(obs.x + obs.w - 8, obs.y + obs.h - 8, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.kind === "pillar") {
      // Elevated wooden forest watchtower base
      ctx.fillStyle = "#5c3d24";
      ctx.strokeStyle = "#2b1a0c";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 4);
      ctx.fill();
      ctx.stroke();

      // Deck planks & cross-bracing
      ctx.strokeStyle = "#3e2612";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(obs.x + 4, obs.y + 4);
      ctx.lineTo(obs.x + obs.w - 4, obs.y + obs.h - 4);
      ctx.moveTo(obs.x + obs.w - 4, obs.y + 4);
      ctx.lineTo(obs.x + 4, obs.y + obs.h - 4);
      ctx.stroke();

      // Watchtower railing platform
      if (obs.w > 22 && obs.h > 22) {
        ctx.fillStyle = "#7c5230";
        ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
        ctx.strokeStyle = "#a37043";
        ctx.lineWidth = 1.3;
        ctx.strokeRect(obs.x + 6.5, obs.y + 6.5, obs.w - 13, obs.h - 13);
      }

      // Corner timber posts + warm lookout lantern
      ctx.fillStyle = "#2b1a0c";
      ctx.fillRect(obs.x + 1, obs.y + 1, 6, 6);
      ctx.fillRect(obs.x + obs.w - 7, obs.y + 1, 6, 6);
      ctx.fillRect(obs.x + 1, obs.y + obs.h - 7, 6, 6);
      ctx.fillRect(obs.x + obs.w - 7, obs.y + obs.h - 7, 6, 6);
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(obs.x + obs.w * 0.5, obs.y + obs.h * 0.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (obs.pushable) {
      // Pushable wooden supply crate (highlighted with bright cyan-emerald edge for clarity)
      ctx.fillStyle = "#78502d";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(obs.x + 5, obs.y + 5);
      ctx.lineTo(obs.x + obs.w - 5, obs.y + obs.h - 5);
      ctx.moveTo(obs.x + obs.w - 5, obs.y + 5);
      ctx.lineTo(obs.x + 5, obs.y + obs.h - 5);
      ctx.stroke();
    } else {
      // Static timber barricade / stacked firewood logs
      ctx.fillStyle = "#5c3b22";
      ctx.strokeStyle = "#2f1d10";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#8a5a32";
      ctx.lineWidth = 2;
      const horiz = obs.w >= obs.h;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        if (horiz) {
          const ly = obs.y + (obs.h * i) / 3;
          ctx.moveTo(obs.x + 4, ly);
          ctx.lineTo(obs.x + obs.w - 4, ly);
        } else {
          const lx = obs.x + (obs.w * i) / 3;
          ctx.moveTo(lx, obs.y + 4);
          ctx.lineTo(lx, obs.y + obs.h - 4);
        }
        ctx.stroke();
      }
    }
  }

  renderMovingBarriers(ctx) {
    if (this.movingBarriers.length === 0) return;
    ctx.save();
    for (const b of this.movingBarriers) {
      // Draw track rail showing full sweep range
      ctx.strokeStyle = b.disabled
        ? "rgba(16, 185, 129, 0.22)"
        : b.inSafePause
          ? "rgba(52, 211, 153, 0.4)"
          : "rgba(244, 63, 94, 0.28)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      if (b.pattern === "patrol-rect") {
        const rx = b.rangeX || 48;
        const ry = b.rangeY || 48;
        ctx.strokeRect(
          b.baseX + b.w * 0.5,
          b.baseY + b.h * 0.5,
          rx,
          ry
        );
      } else {
        ctx.beginPath();
        if (b.axis === "x") {
          const cy = b.baseY + b.h * 0.5;
          ctx.moveTo(b.baseX + b.w * 0.5, cy);
          ctx.lineTo(b.baseX + b.range + b.w * 0.5, cy);
        } else {
          const cx = b.baseX + b.w * 0.5;
          ctx.moveTo(cx, b.baseY + b.h * 0.5);
          ctx.lineTo(cx, b.baseY + b.range + b.h * 0.5);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      if (b.disabled) continue;

      // Cast shadow & forest rolling log barrier / trap cart
      ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
      ctx.beginPath();
      ctx.roundRect(b.x + 3, b.y + 4, b.w, b.h, 5);
      ctx.fill();

      ctx.fillStyle = b.inSafePause ? "#3f6212" : "#5c341d";
      ctx.strokeStyle = b.inSafePause
        ? "rgba(110, 231, 183, 0.9)"
        : "rgba(248, 113, 113, 0.9)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 5);
      ctx.fill();
      ctx.stroke();

      // Iron warning band & glowing lantern strip
      ctx.fillStyle = b.inSafePause
        ? "rgba(134, 239, 172, 0.85)"
        : "rgba(251, 146, 60, 0.9)";
      if (b.w >= b.h) {
        ctx.fillRect(b.x + 5, b.y + b.h * 0.5 - 2, b.w - 10, 4);
      } else {
        ctx.fillRect(b.x + b.w * 0.5 - 2, b.y + 5, 4, b.h - 10);
      }
    }
    ctx.restore();
  }

  renderLaserZones(ctx, player = null) {
    if (this.laserZones.length === 0) return;
    ctx.save();
    for (const lz of this.laserZones) {
      const pulse = 0.55 + Math.sin(this.pulse * 2.2) * 0.25;
      let playerNear = false;
      if (player && !player.hiddenLocker && (lz.active || lz.warning)) {
        const cx = CollisionSystem.clamp(player.x, lz.x, lz.x + lz.w);
        const cy = CollisionSystem.clamp(player.y, lz.y, lz.y + lz.h);
        playerNear = Math.hypot(player.x - cx, player.y - cy) < player.radius + 42;
      }
      // Floor security strip (crimson active, amber warning, emerald safe/inactive)
      ctx.fillStyle = lz.active
        ? `rgba(244, 63, 94, ${0.18 * pulse})`
        : lz.warning
          ? `rgba(245, 158, 11, ${0.16 * pulse})`
          : "rgba(16, 185, 129, 0.08)";
      ctx.fillRect(lz.x, lz.y, lz.w, lz.h);

      // Wooden stake / totem nodes anchoring the forest tripwire trap
      const emitterColor = lz.active ? "#ef4444" : lz.warning ? "#f59e0b" : "#4ade80";
      ctx.fillStyle = "#4a3321";
      ctx.strokeStyle = emitterColor;
      ctx.lineWidth = 1.6;
      if (lz.orientation === "horizontal") {
        ctx.beginPath();
        ctx.roundRect(lz.x - 5, lz.y + lz.h * 0.5 - 6, 10, 12, 2);
        ctx.roundRect(lz.x + lz.w - 5, lz.y + lz.h * 0.5 - 6, 10, 12, 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.roundRect(lz.x + lz.w * 0.5 - 6, lz.y - 5, 12, 10, 2);
        ctx.roundRect(lz.x + lz.w * 0.5 - 6, lz.y + lz.h - 5, 12, 10, 2);
        ctx.fill();
        ctx.stroke();
      }

      // Compact laser state badge (always visible: ON, WARN, SAFE, or OFF)
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = lz.active ? "#fda4af" : lz.warning ? "#fde047" : "#6ee7b7";
      const statusText = lz.switchDisabled
        ? `${lz.label}: OFF`
        : lz.active
          ? `${lz.label}: ON`
          : lz.warning
            ? `${lz.label}: WARN`
            : `${lz.label}: SAFE`;
      ctx.fillText(statusText, lz.x + lz.w * 0.5, lz.y - 8);

      if (playerNear) {
        const warnLabel = lz.active ? "! DANGER: ACTIVE LASER !" : "! LASER ACTIVATING !";
        ctx.fillStyle = lz.active ? "#fecdd3" : "#fde047";
        ctx.fillText(warnLabel, lz.x + lz.w * 0.5, lz.y - 20);
      }

      if (!lz.active) {
        // Show warning preview beam before reactivation, or safe crossing indicator when inactive
        if (lz.warning) {
          ctx.beginPath();
          if (lz.orientation === "horizontal") {
            ctx.moveTo(lz.x, lz.y + lz.h * 0.5);
            ctx.lineTo(lz.x + lz.w, lz.y + lz.h * 0.5);
          } else {
            ctx.moveTo(lz.x + lz.w * 0.5, lz.y);
            ctx.lineTo(lz.x + lz.w * 0.5, lz.y + lz.h);
          }
          ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + pulse * 0.35})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        continue;
      }

      // Multi-beam futuristic laser grid (outer glow + crisp inner core)
      const beamCount = 3;
      for (let i = 0; i < beamCount; i++) {
        const t = (i + 1) / (beamCount + 1);
        ctx.beginPath();
        if (lz.orientation === "horizontal") {
          const by = lz.y + lz.h * t;
          ctx.moveTo(lz.x, by);
          ctx.lineTo(lz.x + lz.w, by);
        } else {
          const bx = lz.x + lz.w * t;
          ctx.moveTo(bx, lz.y);
          ctx.lineTo(bx, lz.y + lz.h);
        }
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.72 + pulse * 0.25})`;
        ctx.lineWidth = i === 1 ? 3.2 : 2;
        ctx.stroke();

        if (i === 1) {
          ctx.strokeStyle = "rgba(255, 228, 230, 0.85)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  renderSwitches(ctx) {
    if (this.switches.length === 0) return;
    ctx.save();
    for (const sw of this.switches) {
      const linkedLaser = this.laserZones.find((lz) => lz.id === sw.targetLaserId);

      // Power conduit link line connecting switch to its controlled laser barrier
      if (linkedLaser) {
        ctx.beginPath();
        ctx.moveTo(sw.x + sw.w * 0.5, sw.y + sw.h * 0.5);
        ctx.lineTo(linkedLaser.x + linkedLaser.w * 0.5, linkedLaser.y + linkedLaser.h * 0.5);
        ctx.strokeStyle = sw.activated
          ? "rgba(16, 185, 129, 0.28)"
          : "rgba(56, 189, 248, 0.24)";
        ctx.lineWidth = 1.25;
        ctx.setLineDash([4, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Wooden camp lever post
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.roundRect(sw.x + 2, sw.y + 3, sw.w, sw.h, 4);
      ctx.fill();

      ctx.fillStyle = sw.activated ? "#14532d" : "#5c3d24";
      ctx.strokeStyle = sw.activated ? "#4ade80" : "#f59e0b";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.roundRect(sw.x, sw.y, sw.w, sw.h, 4);
      ctx.fill();
      ctx.stroke();

      // Lever knob indicator
      ctx.beginPath();
      ctx.arc(sw.x + sw.w * 0.5, sw.y + sw.h * 0.5, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = sw.activated ? "#34d399" : "#f87171";
      ctx.fill();

      // Switch status & linked laser status label
      const swText = sw.activated ? "SW:ON" : "SW:OFF";
      const lzText = linkedLaser
        ? linkedLaser.active
          ? "LZ:ON"
          : linkedLaser.warning
            ? "LZ:WARN"
            : "LZ:OFF"
        : "";
      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = sw.activated ? "#6ee7b7" : "#7dd3fc";
      ctx.fillText(lzText ? `${swText} | ${lzText}` : swText, sw.x + sw.w * 0.5, sw.y + sw.h + 11);
    }
    ctx.restore();
  }

  renderKeys(ctx) {
    if (this.keys.length === 0) return;
    ctx.save();
    for (const key of this.keys) {
      if (key.collected) continue;
      const bob = Math.sin(this.pulse * 1.2 + key.x * 0.02) * 2.5;
      const color = key.color || "#fbbf24";

      ctx.save();
      ctx.translate(key.x, key.y + bob);

      // Pulsing keycard halo
      ctx.beginPath();
      ctx.arc(0, 0, key.radius + 4 + Math.sin(this.pulse * 1.5) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.38;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Keycard badge
      ctx.fillStyle = "#111827";
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-10, -7, 20, 14);
      ctx.strokeRect(-10, -7, 20, 14);

      // Key teeth / chip accent
      ctx.fillStyle = color;
      ctx.fillRect(-7, -3, 6, 6);
      ctx.fillRect(1, -1, 6, 2);

      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = color;
      ctx.fillText(key.label || "KEY", 0, -13);
      ctx.restore();
    }
    ctx.restore();
  }

  renderBonusItems(ctx) {
    if (this.bonusItems.length === 0) return;
    ctx.save();
    for (const item of this.bonusItems) {
      if (item.collected) continue;
      const claimed = Boolean(item.alreadyClaimed);
      const bob = Math.sin(this.pulse * 1.4 + item.x * 0.03) * 2.5;

      ctx.save();
      ctx.translate(item.x, item.y + bob);

      // Outer shimmer ring
      ctx.beginPath();
      ctx.arc(0, 0, item.radius + 3 + Math.sin(this.pulse * 2) * 1.8, 0, Math.PI * 2);
      ctx.strokeStyle = claimed ? "rgba(148, 163, 184, 0.25)" : "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Diamond bonus relic icon
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fillStyle = claimed ? "rgba(30, 41, 59, 0.65)" : "#1e1b4b";
      ctx.fill();
      ctx.strokeStyle = claimed ? "rgba(148, 163, 184, 0.55)" : "#fbbf24";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = claimed ? "#94a3b8" : "#fde047";
      ctx.fill();

      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = claimed ? "#94a3b8" : "#fde047";
      ctx.fillText(
        claimed ? `${item.label} (CLAIMED)` : `${item.label} +${item.points}`,
        0,
        -15
      );
      ctx.restore();
    }
    ctx.restore();
  }

  renderObjectives(ctx, assets) {
    const sprite = assets.get("objective");
    for (const obj of this.objectives) {
      if (obj.collected) continue;
      const bob = Math.sin(this.pulse + obj.x * 0.02) * 3;
      const pulseWave = (this.pulse * 0.55 + obj.x * 0.005) % 1;
      const glowPulse = 0.72 + 0.28 * Math.sin(this.pulse * 2.2 + obj.y * 0.03);
      ctx.save();
      ctx.translate(obj.x, obj.y + bob);

      // 1. Bright radial glow aura so intel pops on every forest biome
      const auraR = obj.radius + 20 + glowPulse * 6;
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, auraR);
      aura.addColorStop(0, "rgba(253, 224, 71, 0.55)");
      aura.addColorStop(0.42, "rgba(16, 185, 129, 0.42)");
      aura.addColorStop(1, "rgba(16, 185, 129, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Expanding sonar beacon ring
      const sonarR = obj.radius + 6 + pulseWave * 24;
      ctx.beginPath();
      ctx.arc(0, 0, sonarR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - pulseWave) * 0.85})`;
      ctx.lineWidth = 2;
      ctx.stroke();

      // 3. Steady inner golden ring
      ctx.beginPath();
      ctx.arc(0, 0, obj.radius + 4, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 * glowPulse})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // 4. Objective sprite or fallback gem
      if (sprite) {
        const size = obj.radius * 2.35;
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, obj.radius, 0, Math.PI * 2);
        ctx.fillStyle = "#065f46";
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = "#fde047";
        ctx.stroke();
      }

      // 5. Bobbing downward indicator arrow + crisp INTEL pill above item
      const arrowY = -obj.radius - 13 - Math.abs(Math.sin(this.pulse * 2.4)) * 4;
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(0, arrowY + 7);
      ctx.lineTo(-6, arrowY);
      ctx.lineTo(6, arrowY);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(6, 11, 18, 0.85)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = "INTEL";
      const tw = ctx.measureText(label).width + 10;
      const ly = arrowY - 10;
      ctx.fillStyle = "rgba(6, 11, 18, 0.9)";
      ctx.fillRect(-tw / 2, ly - 7, tw, 13);
      ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
      ctx.lineWidth = 1;
      ctx.strokeRect(-tw / 2, ly - 7, tw, 13);
      ctx.fillStyle = "#6ee7b7";
      ctx.fillText(label, 0, ly);
      ctx.restore();
    }
  }
}

/**
 * Phase 3: High-performance 2D Stealth Rendering System with offscreen environment
 * caching (floors, corridors, walls, obstacles) and dynamic half-res lighting.
 */
class RenderSystem {
  constructor(assets) {
    this.assets = assets;
    this.staticEnvCanvas = document.createElement("canvas");
    this.staticEnvCanvas.width = GAME_CONFIG.WORLD_WIDTH;
    this.staticEnvCanvas.height = GAME_CONFIG.WORLD_HEIGHT;
    this.staticCtx = this.staticEnvCanvas.getContext("2d");

    // Half-resolution offscreen lighting canvas for smooth 60fps mobile/desktop compositing
    this.lightScale = 0.5;
    this.lightingCanvas = document.createElement("canvas");
    this.lightingCanvas.width = Math.round(GAME_CONFIG.WORLD_WIDTH * this.lightScale);
    this.lightingCanvas.height = Math.round(GAME_CONFIG.WORLD_HEIGHT * this.lightScale);
    this.lightCtx = this.lightingCanvas.getContext("2d");

    this.cachedLevelId = null;
    this.pulses = [];
    this.camera = { x: 0, y: 0 };
    this.intelToast = null;
  }

  showIntelToast(text, subtext = "", color = "#34d399", duration = 3.2) {
    this.intelToast = { text, subtext, color, life: duration, maxLife: duration };
  }

  updateCamera(player, levels, dt = 0, snap = false) {
    const maxX = Math.max(0, levels.worldWidth - GAME_CONFIG.WORLD_WIDTH);
    const maxY = Math.max(0, levels.worldHeight - GAME_CONFIG.WORLD_HEIGHT);
    const targetX = CollisionSystem.clamp(
      player.renderX - GAME_CONFIG.WORLD_WIDTH / 2,
      0,
      maxX
    );
    const targetY = CollisionSystem.clamp(
      player.renderY - GAME_CONFIG.WORLD_HEIGHT / 2,
      0,
      maxY
    );
    if (snap || dt <= 0) {
      this.camera.x = targetX;
      this.camera.y = targetY;
      return;
    }
    const factor = Math.min(1, dt * 8.5);
    this.camera.x += (targetX - this.camera.x) * factor;
    this.camera.y += (targetY - this.camera.y) * factor;
  }

  invalidateCache() {
    this.cachedLevelId = null;
  }

  triggerPulse(x, y, color = "34, 211, 238") {
    this.pulses.push({ x, y, life: 0.55, maxLife: 0.55, color });
  }

  updateEffects(dt) {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      this.pulses[i].life -= dt;
      if (this.pulses[i].life <= 0) {
        this.pulses.splice(i, 1);
      }
    }
    if (this.intelToast) {
      this.intelToast.life -= dt;
      if (this.intelToast.life <= 0) {
        this.intelToast = null;
      }
    }
  }

  ensureStaticEnvironment(levels) {
    if (!levels.current || this.cachedLevelId === levels.current.id) return;
    this.cachedLevelId = levels.current.id;

    if (
      this.staticEnvCanvas.width !== levels.worldWidth ||
      this.staticEnvCanvas.height !== levels.worldHeight
    ) {
      this.staticEnvCanvas.width = levels.worldWidth;
      this.staticEnvCanvas.height = levels.worldHeight;
      this.lightingCanvas.width = Math.round(levels.worldWidth * this.lightScale);
      this.lightingCanvas.height = Math.round(levels.worldHeight * this.lightScale);
    }

    const sctx = this.staticCtx;
    sctx.clearRect(0, 0, levels.worldWidth, levels.worldHeight);
    levels.renderFloor(sctx);
    levels.renderWalls(sctx);
    levels.renderObstacles(sctx, { staticOnly: true });
  }

  renderLighting(ctx, levels, player) {
    const lw = this.lightingCanvas.width;
    const lh = this.lightingCanvas.height;
    const scale = this.lightScale;
    const lctx = this.lightCtx;

    // 1. Fill biome-specific natural forest lighting veil
    const biome = ForestEnvRenderer.getBiome(levels.current ? levels.current.id : 1);
    lctx.save();
    lctx.globalCompositeOperation = "source-over";
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = biome.ambientVeil || "rgba(8, 22, 16, 0.34)";
    lctx.fillRect(0, 0, lw, lh);

    // 2. Carve radial light pools (destination-out)
    lctx.globalCompositeOperation = "destination-out";

    const carveLight = (x, y, radius, strength = 1) => {
      const sx = x * scale;
      const sy = y * scale;
      const sr = radius * scale;
      const g = lctx.createRadialGradient(sx, sy, sr * 0.12, sx, sy, sr);
      g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, sr, 0, Math.PI * 2);
      lctx.fill();
    };

    // Operative ambient visibility radius + forward headlamp look pool (dimmed when hiding)
    const playerLightR = player.isHiding ? 92 : player.isSneaking ? 130 : 165;
    carveLight(player.renderX, player.renderY, playerLightR, player.isHiding ? 0.76 : 0.96);
    if (!player.isHiding) {
      carveLight(
        player.renderX + Math.cos(player.angle) * 44,
        player.renderY + Math.sin(player.angle) * 44,
        95,
        0.75
      );
    }

    // Corridor / room overhead lamps & forest campfire warm pool
    for (const light of levels.lights) {
      carveLight(light.x, light.y, light.radius, 0.78);
    }
    if (biome.campPos) {
      carveLight(biome.campPos.x, biome.campPos.y, 130, 0.92);
    }

    // Active intel cores & extraction zone (never hidden in shadow)
    for (const obj of levels.objectives) {
      if (!obj.collected) carveLight(obj.x, obj.y, 112, 1.0);
    }
    const exit = levels.current.exitZone;
    carveLight(exit.x + exit.w / 2, exit.y + exit.h / 2, 130, 0.95);

    lctx.restore();

    // Composite darkness mask over world
    ctx.save();
    ctx.drawImage(
      this.lightingCanvas,
      0,
      0,
      levels.worldWidth,
      levels.worldHeight
    );

    // 3. Soft additive atmospheric bloom for overhead security lights
    ctx.globalCompositeOperation = "lighter";
    for (const light of levels.lights) {
      const bloom = ctx.createRadialGradient(light.x, light.y, 2, light.x, light.y, light.radius * 0.72);
      bloom.addColorStop(0, `rgba(${light.color}, ${light.intensity})`);
      bloom.addColorStop(1, `rgba(${light.color}, 0)`);
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(light.x, light.y, light.radius * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderInteractPrompt(ctx, interactTarget, levels) {
    if (!interactTarget) return;
    const text = `[E] / TAP: ${interactTarget.label}`;
    ctx.save();
    ctx.font = "bold 11px Consolas, monospace";
    const textW = ctx.measureText(text).width;
    const boxW = textW + 18;
    const boxH = 22;
    const bx = CollisionSystem.clamp(interactTarget.x - boxW / 2, 22, levels.worldWidth - boxW - 22);
    const by = CollisionSystem.clamp(interactTarget.y - boxH / 2, 22, levels.worldHeight - boxH - 22);

    ctx.fillStyle = "rgba(6, 12, 20, 0.9)";
    ctx.strokeStyle = "rgba(16, 185, 129, 0.85)";
    ctx.lineWidth = 1.25;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#6ee7b7";
    ctx.fillText(text, bx + boxW / 2, by + boxH / 2 + 0.5);
    ctx.restore();
  }

  renderAlertEffects(ctx, levels) {
    let maxSuspicion = 0;
    let anyAlert = false;
    for (const guard of levels.guards) {
      if (guard.suspicion > maxSuspicion) maxSuspicion = guard.suspicion;
      if (guard.state === GUARD_STATES.ALERT) anyAlert = true;
    }
    if (maxSuspicion <= 0.08 && !anyAlert) return;

    const W = GAME_CONFIG.WORLD_WIDTH;
    const H = GAME_CONFIG.WORLD_HEIGHT;
    const pulse = 0.72 + 0.28 * Math.sin(levels.pulse * 3);
    const alpha = anyAlert ? 0.36 * pulse : Math.min(0.24, maxSuspicion * 0.25) * pulse;
    const rgb = anyAlert ? "239, 68, 68" : "245, 158, 11";

    ctx.save();
    const grad = ctx.createRadialGradient(W / 2, H / 2, W * 0.28, W / 2, H / 2, W * 0.62);
    grad.addColorStop(0, `rgba(${rgb}, 0)`);
    grad.addColorStop(1, `rgba(${rgb}, ${alpha})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  renderEscapeWorldEffects(ctx, levels, player) {
    if (!player || player.escapeProgress <= 0) return;
    const p = Math.min(1, player.escapeProgress);
    const exit = levels.current.exitZone;
    const cx = exit.x + exit.w / 2;
    const cy = exit.y + exit.h / 2;

    ctx.save();
    // Vertical emerald extraction beam
    const beamW = (1 - p * 0.45) * 46;
    const beamGrad = ctx.createLinearGradient(cx, cy - 160, cx, cy + 25);
    beamGrad.addColorStop(0, "rgba(16, 185, 129, 0)");
    beamGrad.addColorStop(0.5, `rgba(52, 211, 153, ${0.42 * (1 - p * 0.5)})`);
    beamGrad.addColorStop(1, `rgba(16, 185, 129, ${0.65 * (1 - p * 0.6)})`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(cx - beamW / 2, cy - 160, beamW, 185);

    // Expanding extraction rings
    for (let i = 0; i < 2; i++) {
      const ringP = (p + i * 0.35) % 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 14 + ringP * 54, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(110, 231, 183, ${(1 - ringP) * 0.85})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  renderEscapeBanner(ctx, player) {
    if (!player || player.escapeProgress <= 0) return;
    ctx.save();
    ctx.font = "bold 14px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(6, 12, 20, 0.85)";
    ctx.fillRect(GAME_CONFIG.WORLD_WIDTH / 2 - 120, GAME_CONFIG.WORLD_HEIGHT / 2 - 18, 240, 36);
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(GAME_CONFIG.WORLD_WIDTH / 2 - 120, GAME_CONFIG.WORLD_HEIGHT / 2 - 18, 240, 36);
    ctx.fillStyle = "#6ee7b7";
    ctx.fillText("ESCAPE SUCCESSFUL!", GAME_CONFIG.WORLD_WIDTH / 2, GAME_CONFIG.WORLD_HEIGHT / 2 + 1);
    ctx.restore();
  }

  renderMinimap(ctx, levels, player) {
    const mapW = levels.worldWidth <= GAME_CONFIG.WORLD_WIDTH ? 132 : 160;
    const mapH = Math.round(mapW * (levels.worldHeight / levels.worldWidth));
    const pad = 14;
    const mx = GAME_CONFIG.WORLD_WIDTH - mapW - pad;
    const my = GAME_CONFIG.WORLD_HEIGHT - mapH - pad;
    const sx = mapW / levels.worldWidth;
    const sy = mapH / levels.worldHeight;

    ctx.save();
    ctx.fillStyle = "rgba(6, 11, 19, 0.86)";
    ctx.fillRect(mx, my, mapW, mapH);
    ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(mx + 0.5, my + 0.5, mapW - 1, mapH - 1);

    // Walls
    ctx.fillStyle = "rgba(100, 116, 139, 0.55)";
    for (const w of levels.walls) {
      ctx.fillRect(mx + w.x * sx, my + w.y * sy, Math.max(1, w.w * sx), Math.max(1, w.h * sy));
    }

    // Locked gates
    for (const gate of levels.lockedGates) {
      ctx.fillStyle = gate.unlocked ? "rgba(16, 185, 129, 0.7)" : "rgba(245, 158, 11, 0.9)";
      ctx.fillRect(mx + gate.x * sx, my + gate.y * sy, Math.max(2, gate.w * sx), Math.max(2, gate.h * sy));
    }

    // Exit zone
    const exit = levels.current.exitZone;
    ctx.fillStyle = levels.allObjectivesCollected() ? "#34d399" : "rgba(245, 158, 11, 0.75)";
    ctx.fillRect(mx + exit.x * sx, my + exit.y * sy, Math.max(4, exit.w * sx), Math.max(4, exit.h * sy));

    // Uncollected intel — bright pulsing glowing beacon indicators on minimap
    const intelPulse = 0.5 + 0.5 * Math.sin(levels.pulse * 2.5);
    for (const obj of levels.objectives) {
      if (obj.collected) continue;
      const ix = mx + obj.x * sx;
      const iy = my + obj.y * sy;
      ctx.beginPath();
      ctx.arc(ix, iy, 3.6 + intelPulse * 3.0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 + 0.45 * (1 - intelPulse)})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(ix, iy, 3.1, 0, Math.PI * 2);
      ctx.fillStyle = "#fde047";
      ctx.fill();
      ctx.strokeStyle = "#10b981";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Guards
    for (const guard of levels.guards) {
      ctx.fillStyle =
        guard.state === GUARD_STATES.ALERT
          ? "#ef4444"
          : guard.state === GUARD_STATES.SUSPICIOUS
            ? "#f59e0b"
            : "#fb7185";
      ctx.beginPath();
      ctx.arc(mx + guard.renderX * sx, my + guard.renderY * sy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.arc(mx + player.renderX * sx, my + player.renderY * sy, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Camera viewport box
    ctx.strokeStyle = "rgba(34, 211, 238, 0.55)";
    ctx.lineWidth = 1;
    ctx.strokeRect(
      mx + this.camera.x * sx,
      my + this.camera.y * sy,
      GAME_CONFIG.WORLD_WIDTH * sx,
      GAME_CONFIG.WORLD_HEIGHT * sy
    );
    ctx.restore();
  }

  renderScene(ctx, levels, player, settings, interactTarget = null, showExitIndicator = false) {
    this.ensureStaticEnvironment(levels);

    const camX = Math.round(this.camera.x);
    const camY = Math.round(this.camera.y);

    ctx.clearRect(0, 0, GAME_CONFIG.WORLD_WIDTH, GAME_CONFIG.WORLD_HEIGHT);
    ctx.save();
    ctx.translate(-camX, -camY);

      // Blit cached forest terrain, river, bridges, walls, and obstacles in a single draw call
    ctx.drawImage(
      this.staticEnvCanvas,
      0,
      0,
      levels.worldWidth,
      levels.worldHeight
    );

    // Animate flowing water ripples, waterfalls, campfires & fireflies
    ForestEnvRenderer.drawDynamicWaterAndAmbient(ctx, levels, levels.pulse);

    levels.renderSpawnZone(ctx);
    levels.renderCheckpoints(ctx);
    levels.renderHideZones(ctx, player);
    levels.renderLockedGates(ctx);
    levels.renderMovingBarriers(ctx);
    levels.renderLaserZones(ctx, player);
    levels.renderSwitches(ctx);
    levels.renderKeys(ctx);
    levels.renderBonusItems(ctx);
    levels.renderDynamicObstacles(ctx);
    levels.renderExitZone(ctx);

    if (settings.showPatrolPaths) {
      for (const guard of levels.guards) {
        guard.renderPatrolPath(ctx);
      }
    }
    for (const guard of levels.guards) {
      guard.renderVisionCone(ctx);
    }

    levels.renderObjectives(ctx, this.assets);
    player.render(ctx, this.assets);

    for (const guard of levels.guards) {
      guard.renderBody(ctx, this.assets);
    }

    // Expanding interaction / alert / EMP rings
    for (const p of this.pulses) {
      const progress = 1 - p.life / p.maxLife;
      const radius = 14 + progress * 95;
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${p.color}, ${(1 - progress) * 0.75})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    if (settings.dynamicLighting) {
      this.renderLighting(ctx, levels, player);
    }

    this.renderEscapeWorldEffects(ctx, levels, player);

    if (interactTarget) {
      this.renderInteractPrompt(ctx, interactTarget, levels);
    }

    ctx.restore();

    this.renderAlertEffects(ctx, levels);
    this.renderEscapeBanner(ctx, player);

    if (showExitIndicator) {
      this.renderIntelGuideArrow(ctx, levels, player, this.camera);
      levels.renderExitIndicator(ctx, player, this.camera);
      this.renderIntelToast(ctx);
      this.renderMissionHintBar(ctx, levels);
    }

    this.renderMinimap(ctx, levels, player);
  }

  renderIntelGuideArrow(ctx, levels, player, camera) {
    const remaining = levels.objectives.filter((o) => !o.collected);
    if (remaining.length === 0) return;

    // Pick nearest remaining intel
    let nearest = remaining[0];
    let bestDist = Infinity;
    for (const obj of remaining) {
      const d = Math.hypot(obj.x - player.renderX, obj.y - player.renderY);
      if (d < bestDist) {
        bestDist = d;
        nearest = obj;
      }
    }
    if (bestDist < 52) return;

    const angle = Math.atan2(nearest.y - player.renderY, nearest.x - player.renderX);
    const orbitR = 38 + Math.sin(levels.pulse * 2.2) * 3;
    const screenPx = player.renderX - camera.x + Math.cos(angle) * orbitR;
    const screenPy = player.renderY - camera.y + Math.sin(angle) * orbitR;

    ctx.save();
    ctx.translate(screenPx, screenPy);
    ctx.rotate(angle);
    ctx.fillStyle = "#fde047";
    ctx.strokeStyle = "rgba(6, 11, 18, 0.9)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // If nearest intel is off-screen, also draw a glowing screen-edge beacon pointing to it
    const sx = nearest.x - camera.x;
    const sy = nearest.y - camera.y;
    const margin = 36;
    const onScreen =
      sx >= margin &&
      sx <= GAME_CONFIG.WORLD_WIDTH - margin &&
      sy >= margin + 30 &&
      sy <= GAME_CONFIG.WORLD_HEIGHT - margin - 20;
    if (!onScreen) {
      const ex = CollisionSystem.clamp(sx, margin, GAME_CONFIG.WORLD_WIDTH - margin);
      const ey = CollisionSystem.clamp(sy, margin + 34, GAME_CONFIG.WORLD_HEIGHT - margin - 28);
      const edgeAngle = Math.atan2(sy - ey, sx - ex);
      const distM = Math.max(1, Math.round(bestDist / 10));
      ctx.save();
      ctx.translate(ex, ey);
      ctx.fillStyle = "rgba(6, 11, 18, 0.88)";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.rotate(edgeAngle);
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.font = "bold 9px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde047";
      ctx.fillText(`INTEL ${distM}m`, 0, 24);
      ctx.restore();
    }
  }

  renderIntelToast(ctx) {
    const t = this.intelToast;
    if (!t || t.life <= 0) return;
    const alpha = Math.min(1, t.life / 0.5, (t.maxLife - t.life + 0.01) / 0.2);
    const cx = GAME_CONFIG.WORLD_WIDTH / 2;
    const y = 70;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = "bold 12px Consolas, monospace";
    const mainW = ctx.measureText(t.text).width;
    ctx.font = "11px Consolas, monospace";
    const subW = t.subtext ? ctx.measureText(t.subtext).width : 0;
    const boxW = Math.max(260, Math.max(mainW, subW) + 34);
    const boxH = t.subtext ? 44 : 28;
    ctx.fillStyle = "rgba(6, 12, 20, 0.9)";
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(cx - boxW / 2, y, boxW, boxH, 7) : ctx.rect(cx - boxW / 2, y, boxW, boxH);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 12px Consolas, monospace";
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, cx, y + (t.subtext ? 15 : 14));
    if (t.subtext) {
      ctx.font = "11px Consolas, monospace";
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(t.subtext, cx, y + 31);
    }
    ctx.restore();
  }

  renderMissionHintBar(ctx, levels) {
    const def = levels.current;
    if (!def || (!def.instruction && !def.hint)) return;
    const text = def.hint || def.instruction;
    const diff = def.difficultyLabel || "NORMAL";
    const fullLabel = `[${diff}]  ${text}`;
    ctx.save();
    ctx.font = "bold 11px Consolas, monospace";
    const padX = 12;
    const maxW = GAME_CONFIG.WORLD_WIDTH - 220;
    const measured = Math.min(maxW, ctx.measureText(fullLabel).width + padX * 2);
    const x = 14;
    const y = GAME_CONFIG.WORLD_HEIGHT - 34;
    const h = 24;
    ctx.fillStyle = "rgba(6, 11, 18, 0.78)";
    ctx.strokeStyle =
      diff === "VERY EASY"
        ? "rgba(52, 211, 153, 0.55)"
        : diff === "MEDIUM"
          ? "rgba(251, 191, 36, 0.55)"
          : "rgba(244, 63, 94, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, measured, h, 5) : ctx.rect(x, y, measured, h);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = diff === "VERY EASY" ? "#6ee7b7" : diff === "MEDIUM" ? "#fde68a" : "#fda4af";
    ctx.fillText(fullLabel, x + padX, y + h / 2 + 0.5, maxW - padX * 2);
    ctx.restore();
  }
}

/**
 * Tracks mission score, bonuses, and persistent high score.
 */
class ScoreSystem {
  constructor() {
    this.score = 0;
    this.sectorStartScore = 0;
    this.highScore = this.loadHighScore();
    this.clearedSectors = this.loadClearedSectors();
    this.unlockedLevel = this.loadUnlockedLevel();
    this.achievements = this.loadAchievements();
    this.campaignCompleted = this.loadCampaignCompleted();
    this.wasDetectedThisSector = false;
    this.sectorActionScore = 0;
    this.lastBreakdown = {
      intelScore: 0,
      bonusReward: 0,
      clearBonus: 0,
      timeBonus: 0,
      stealthBonus: 0,
      totalSectorScore: 0,
      rank: "C",
      unlockedLevelId: null
    };
  }

  loadHighScore() {
    try {
      const saved = localStorage.getItem(GAME_CONFIG.HIGH_SCORE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  loadClearedSectors() {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.CLEARED_SECTORS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  loadUnlockedLevel() {
    try {
      const saved = localStorage.getItem(GAME_CONFIG.UNLOCKED_LEVEL_KEY);
      const parsed = saved ? parseInt(saved, 10) : 1;
      const clearedMax = this.clearedSectors.length ? Math.max(...this.clearedSectors) + 1 : 1;
      return Math.max(1, isNaN(parsed) ? 1 : parsed, clearedMax);
    } catch {
      return 1;
    }
  }

  isSectorUnlocked(sectorId) {
    return sectorId <= this.unlockedLevel || this.clearedSectors.includes(sectorId);
  }

  unlockSector(sectorId) {
    const clampedId = Math.min(sectorId, LEVEL_DEFINITIONS.length);
    if (clampedId > this.unlockedLevel) {
      this.unlockedLevel = clampedId;
      try {
        localStorage.setItem(GAME_CONFIG.UNLOCKED_LEVEL_KEY, String(this.unlockedLevel));
      } catch {
        // Ignore storage errors
      }
      return true;
    }
    return false;
  }

  markSectorCleared(sectorId) {
    if (!this.clearedSectors.includes(sectorId)) {
      this.clearedSectors.push(sectorId);
      try {
        localStorage.setItem(GAME_CONFIG.CLEARED_SECTORS_KEY, JSON.stringify(this.clearedSectors));
      } catch {
        // Ignore storage errors
      }
    }
  }

  loadClaimedBonuses() {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.CLAIMED_BONUSES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  loadAchievements() {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.ACHIEVEMENTS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  unlockAchievement(id) {
    if (!this.achievements) {
      this.achievements = this.loadAchievements();
    }
    if (this.achievements.includes(id)) return false;
    this.achievements.push(id);
    try {
      localStorage.setItem(GAME_CONFIG.ACHIEVEMENTS_KEY, JSON.stringify(this.achievements));
    } catch {
      // Ignore storage errors
    }
    return true;
  }

  hasAchievement(id) {
    return Array.isArray(this.achievements) && this.achievements.includes(id);
  }

  loadCampaignCompleted() {
    try {
      return localStorage.getItem(GAME_CONFIG.CAMPAIGN_COMPLETE_KEY) === "true";
    } catch {
      return false;
    }
  }

  markCampaignCompleted() {
    this.campaignCompleted = true;
    try {
      localStorage.setItem(GAME_CONFIG.CAMPAIGN_COMPLETE_KEY, "true");
    } catch {
      // Ignore storage errors
    }
  }

  evaluateVictoryAchievements({ totalLevels, elapsedSeconds, parTime, bonusStats, rank }) {
    const definitions = [
      {
        id: "ghost-operative",
        title: "GHOST OPERATIVE",
        desc: "Cleared unseen",
        met: !this.wasDetectedThisSector
      },
      {
        id: "speed-runner",
        title: "SPEED RUNNER",
        desc: "Beat par time",
        met: elapsedSeconds <= parTime
      },
      {
        id: "treasure-hunter",
        title: "TREASURE HUNTER",
        desc: "All bonus items",
        met: Boolean(bonusStats && bonusStats.total > 0 && bonusStats.collected >= bonusStats.total)
      },
      {
        id: "citadel-master",
        title: "CITADEL MASTER",
        desc: "Earned RANK S",
        met: rank === "S"
      },
      {
        id: "full-clear",
        title: "FULL CLEAR",
        desc: `All ${totalLevels} sectors`,
        met: this.clearedSectors.length >= totalLevels
      }
    ];
    for (const def of definitions) {
      if (def.met) {
        this.unlockAchievement(def.id);
      }
    }
    return definitions.map((def) => ({
      ...def,
      unlocked: this.hasAchievement(def.id) || def.met
    }));
  }

  isBonusClaimed(bonusId) {
    if (!this.claimedBonuses) {
      this.claimedBonuses = this.loadClaimedBonuses();
    }
    return this.claimedBonuses.includes(bonusId);
  }

  claimBonus(bonusId, points = 125) {
    if (!this.claimedBonuses) {
      this.claimedBonuses = this.loadClaimedBonuses();
    }
    if (this.claimedBonuses.includes(bonusId)) {
      return false;
    }
    this.claimedBonuses.push(bonusId);
    try {
      localStorage.setItem(GAME_CONFIG.CLAIMED_BONUSES_KEY, JSON.stringify(this.claimedBonuses));
    } catch {
      // Ignore storage errors
    }
    this.addBonus(points);
    return true;
  }

  resetAllProgress() {
    this.score = 0;
    this.highScore = 0;
    this.clearedSectors = [];
    this.claimedBonuses = [];
    this.achievements = [];
    this.campaignCompleted = false;
    this.unlockedLevel = 1;
    this.wasDetectedThisSector = false;
    this.sectorActionScore = 0;
    this.lastBreakdown = {
      intelScore: 0,
      bonusReward: 0,
      clearBonus: 0,
      timeBonus: 0,
      stealthBonus: 0,
      totalSectorScore: 0,
      rank: "C",
      unlockedLevelId: null
    };
    try {
      localStorage.removeItem(GAME_CONFIG.HIGH_SCORE_KEY);
      localStorage.removeItem(GAME_CONFIG.CLEARED_SECTORS_KEY);
      localStorage.removeItem(GAME_CONFIG.UNLOCKED_LEVEL_KEY);
      localStorage.removeItem(GAME_CONFIG.CLAIMED_BONUSES_KEY);
      localStorage.removeItem(GAME_CONFIG.ACHIEVEMENTS_KEY);
      localStorage.removeItem(GAME_CONFIG.CAMPAIGN_COMPLETE_KEY);
    } catch {
      // Ignore storage errors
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
    this.sectorStartScore = 0;
    this.wasDetectedThisSector = false;
    this.sectorActionScore = 0;
  }

  commitSectorStart() {
    this.sectorStartScore = this.score;
  }

  resetSectorFlags(restoreScore = false) {
    if (restoreScore) {
      this.score = this.sectorStartScore;
    }
    this.wasDetectedThisSector = false;
    this.sectorActionScore = 0;
  }

  addIntelScore() {
    this.score += 250;
    this.sectorActionScore += 250;
    this.saveHighScore();
  }

  addBonus(points) {
    this.score += points;
    this.sectorActionScore += points;
    this.saveHighScore();
  }

  awardSectorClear(elapsedSeconds, parTime, sectorId = null, bonusStats = null) {
    const clearBonus = sectorId && sectorId >= 2 ? 500 + (sectorId - 1) * 250 : 500;
    const timeDiff = Math.max(0, Math.round(parTime - elapsedSeconds));
    const timeBonus = timeDiff * 15;
    const stealthBonus = this.wasDetectedThisSector ? 0 : 300;
    const hasBonusSet = Boolean(bonusStats && bonusStats.total > 0);
    const allBonusesCollected = hasBonusSet && bonusStats.collected >= bonusStats.total;
    const bonusReward = allBonusesCollected
      ? 350
      : hasBonusSet && bonusStats.collected > 0
        ? bonusStats.collected * 50
        : 0;
    const actionScore = this.sectorActionScore;
    this.score += clearBonus + timeBonus + stealthBonus + bonusReward;
    const totalSectorScore = actionScore + clearBonus + timeBonus + stealthBonus + bonusReward;

    const bonusMastered = !hasBonusSet || allBonusesCollected;
    let rank = "C";
    if (!this.wasDetectedThisSector && bonusMastered && elapsedSeconds <= parTime) {
      rank = "S";
    } else if (totalSectorScore >= 2400 || (!this.wasDetectedThisSector && elapsedSeconds <= parTime * 1.15)) {
      rank = "A";
    } else if (totalSectorScore >= 1600) {
      rank = "B";
    }

    let unlockedLevelId = null;
    if (sectorId !== null) {
      this.markSectorCleared(sectorId);
      if (this.unlockSector(sectorId + 1)) {
        unlockedLevelId = sectorId + 1;
      }
    }
    this.saveHighScore();
    this.lastBreakdown = {
      intelScore: actionScore,
      bonusReward,
      clearBonus,
      timeBonus,
      stealthBonus,
      totalSectorScore,
      rank,
      unlockedLevelId
    };
    return this.lastBreakdown;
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
    this.limit = null;
    this.running = false;
  }

  setLimit(seconds = null) {
    this.limit = typeof seconds === "number" && seconds > 0 ? seconds : null;
  }

  isCountdown() {
    return this.limit !== null;
  }

  get remaining() {
    if (!this.isCountdown()) return 0;
    return Math.max(0, this.limit - this.elapsed);
  }

  get isExpired() {
    return this.isCountdown() && this.remaining <= 0;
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
    const clamped = Math.max(0, seconds);
    const mins = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    const tenths = Math.floor((clamped * 10) % 10);
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
  }

  formatDisplayTime() {
    return this.formatTime(this.isCountdown() ? this.remaining : this.elapsed);
  }
}

/**
 * Main Game Engine coordinating state machine, loop, rendering, and HUD updates.
 */
class GameEngine {
  constructor() {
    this.appShell = document.querySelector(".app-shell");
    this.canvasFrame = document.getElementById("canvasFrame");
    this.canvas = document.getElementById("gameCanvas");
    this.ctx = this.canvas.getContext("2d");

    this.dom = {
      hudLevel: document.getElementById("hudLevel"),
      hudIntel: document.getElementById("hudIntel"),
      hudKeysPill: document.getElementById("hudKeysPill"),
      hudKeys: document.getElementById("hudKeys"),
      hudBonusPill: document.getElementById("hudBonusPill"),
      hudBonus: document.getElementById("hudBonus"),
      hudScore: document.getElementById("hudScore"),
      hudCoins: document.getElementById("hudCoins"),
      hudLives: document.getElementById("hudLives"),
      hudLivesPill: document.getElementById("hudLivesPill"),
      menuCoins: document.getElementById("menuCoins"),
      shopCoins: document.getElementById("shopCoins"),
      hudTimerPill: document.getElementById("hudTimerPill"),
      hudTimerLabel: document.getElementById("hudTimerLabel"),
      hudTimer: document.getElementById("hudTimer"),
      hudStatus: document.getElementById("hudStatus"),
      btnMenu: document.getElementById("btnMenu"),
      btnPause: document.getElementById("btnPause"),
      btnRestart: document.getElementById("btnRestart"),
      btnMusic: document.getElementById("btnMusic"),
      btnAudio: document.getElementById("btnAudio"),
      mainMenuOverlay: document.getElementById("mainMenuOverlay"),
      menuCharacterCanvas: document.getElementById("menuCharacterCanvas"),
      menuHighScore: document.getElementById("menuHighScore"),
      menuViewHome: document.getElementById("menuViewHome"),
      menuViewLevels: document.getElementById("menuViewLevels"),
      menuViewDaily: document.getElementById("menuViewDaily"),
      menuViewShop: document.getElementById("menuViewShop"),
      menuViewSettings: document.getElementById("menuViewSettings"),
      menuViewExit: document.getElementById("menuViewExit"),
      btnMenuMusic: document.getElementById("btnMenuMusic"),
      menuMusicVolume: document.getElementById("menuMusicVolume"),
      btnMenuPlay: document.getElementById("btnMenuPlay"),
      btnMenuLevels: document.getElementById("btnMenuLevels"),
      btnMenuDaily: document.getElementById("btnMenuDaily"),
      btnMenuShop: document.getElementById("btnMenuShop"),
      dailyReadyBadge: document.getElementById("dailyReadyBadge"),
      btnDailyBack: document.getElementById("btnDailyBack"),
      btnClaimDaily: document.getElementById("btnClaimDaily"),
      btnDailyOpenShop: document.getElementById("btnDailyOpenShop"),
      dailyRewardGrid: document.getElementById("dailyRewardGrid"),
      dailyStatusText: document.getElementById("dailyStatusText"),
      btnShopBack: document.getElementById("btnShopBack"),
      shopTabs: document.getElementById("shopTabs"),
      shopItemGrid: document.getElementById("shopItemGrid"),
      shopFeedback: document.getElementById("shopFeedback"),
      btnGadgetCloak: document.getElementById("btnGadgetCloak"),
      btnGadgetSpeed: document.getElementById("btnGadgetSpeed"),
      btnGadgetRadar: document.getElementById("btnGadgetRadar"),
      gadgetCloakCount: document.getElementById("gadgetCloakCount"),
      gadgetSpeedCount: document.getElementById("gadgetSpeedCount"),
      gadgetRadarCount: document.getElementById("gadgetRadarCount"),
      btnMenuSettings: document.getElementById("btnMenuSettings"),
      btnMenuExit: document.getElementById("btnMenuExit"),
      btnLevelsBack: document.getElementById("btnLevelsBack"),
      levelSelectGrid: document.getElementById("levelSelectGrid"),
      btnSettingsBack: document.getElementById("btnSettingsBack"),
      settingMusicToggle: document.getElementById("settingMusicToggle"),
      settingMusicVolume: document.getElementById("settingMusicVolume"),
      settingMusicVolumeVal: document.getElementById("settingMusicVolumeVal"),
      settingSfxToggle: document.getElementById("settingSfxToggle"),
      settingPatrolToggle: document.getElementById("settingPatrolToggle"),
      settingLightingToggle: document.getElementById("settingLightingToggle"),
      settingDifficultyToggle: document.getElementById("settingDifficultyToggle"),
      settingTouchMode: document.getElementById("settingTouchMode"),
      settingResetData: document.getElementById("settingResetData"),
      btnExitReconnect: document.getElementById("btnExitReconnect"),
      overlay: document.getElementById("gameOverlay"),
      overlayCard: document.getElementById("overlayCard"),
      overlayEyebrow: document.getElementById("overlayEyebrow"),
      overlayTitle: document.getElementById("overlayTitle"),
      overlayMessage: document.getElementById("overlayMessage"),
      overlayUnlockBanner: document.getElementById("overlayUnlockBanner"),
      overlayStats: document.getElementById("overlayStats"),
      overlayScore: document.getElementById("overlayScore"),
      overlayTime: document.getElementById("overlayTime"),
      overlayBest: document.getElementById("overlayBest"),
      overlayBreakdown: document.getElementById("overlayBreakdown"),
      breakIntel: document.getElementById("breakIntel"),
      breakBonusRow: document.getElementById("breakBonusRow"),
      breakBonus: document.getElementById("breakBonus"),
      breakClear: document.getElementById("breakClear"),
      breakTime: document.getElementById("breakTime"),
      breakStealth: document.getElementById("breakStealth"),
      breakTotal: document.getElementById("breakTotal"),
      breakRank: document.getElementById("breakRank"),
      overlayAchievements: document.getElementById("overlayAchievements"),
      btnPrimaryAction: document.getElementById("btnPrimaryAction"),
      btnSecondaryAction: document.getElementById("btnSecondaryAction"),
      btnOverlayFinish: document.getElementById("btnOverlayFinish"),
      btnOverlayMenu: document.getElementById("btnOverlayMenu"),
      touchControls: document.getElementById("touchControls"),
      btnTouchInteract: document.getElementById("btnTouchInteract"),
      btnTouchSneak: document.getElementById("btnTouchSneak"),
      btnTouchPause: document.getElementById("btnTouchPause"),
      indMove: document.getElementById("indMove"),
      indCrouch: document.getElementById("indCrouch"),
      indInteract: document.getElementById("indInteract")
    };

    this.settings = new SettingsSystem();
    this.assets = new AssetManager();
    this.audio = new AudioSystem(this.settings);
    this.input = new InputSystem();
    this.levels = new LevelSystem(LEVEL_DEFINITIONS);
    this.renderer = new RenderSystem(this.assets);
    this.scoreSystem = new ScoreSystem();
    this.economy = new EconomySystem();
    this.activeShopCategory = "characters";
    this.timer = new TimerSystem();
    this.menuPreview = new MenuCharacterPreview(this.dom.menuCharacterCanvas, this.assets);

    const firstLevel = this.levels.loadLevel(0);
    this.player = new Player(firstLevel.playerSpawn);
    this.applyEquippedAppearance();

    this.state = GAME_STATES.MENU;
    this.menuView = "home";
    this.lastFrameTime = 0;
    this.cautionToneCooldown = 0;
    this.sensorScrambleTimer = 0;
    this.lastMaxGuardState = GUARD_STATES.PATROL;
    this.maxSuspicion = 0;
    this.escapeTimer = 0;
    this.activeInteractTarget = null;
    this.confirmResetArmed = false;
    this.maxLives = 3;
    this.lives = this.maxLives;
    this.respawnGraceTimer = 0;
  }

  init() {
    this.assets.loadAll({
      player: "assets/sprites/player.svg",
      guard: "assets/sprites/guard.svg",
      objective: "assets/sprites/objective.svg"
    });

    this.configureCanvasResolution();
    window.addEventListener("resize", () => this.configureCanvasResolution());
    if (typeof ResizeObserver === "function" && this.canvasFrame) {
      this.resizeObserver = new ResizeObserver(() => this.configureCanvasResolution());
      this.resizeObserver.observe(this.canvasFrame);
    }

    this.input.bind(
      this.dom.touchControls,
      this.dom.btnTouchSneak,
      this.dom.btnTouchInteract,
      this.canvas
    );
    this.input.on("interact", () => this.handleInteract());
    this.bindUIEvents();
    this.applySettingsToUI();
    this.renderLevelSelectCards();
    this.loadSector(0);

    this.openMainMenu("home");
    requestAnimationFrame((ts) => this.loop(ts));
  }

  configureCanvasResolution() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(GAME_CONFIG.WORLD_WIDTH * dpr);
    const targetH = Math.round(GAME_CONFIG.WORLD_HEIGHT * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  bindUIEvents() {
    // First user pointer gesture unlocks Web Audio and starts BGM if enabled
    const unlockOnce = () => {
      this.audio.unlock();
      window.removeEventListener("pointerdown", unlockOnce);
    };
    window.addEventListener("pointerdown", unlockOnce, { passive: true });

    // HUD buttons
    this.dom.btnMenu.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playMenuClick();
      this.openMainMenu("home");
    });
    this.dom.btnPause.addEventListener("click", () => this.togglePause());
    this.dom.btnTouchPause.addEventListener("click", () => this.togglePause());
    this.dom.btnRestart.addEventListener("click", () => this.restartSector());
    this.dom.btnMusic.addEventListener("click", () => this.toggleMusic());
    this.dom.btnAudio.addEventListener("click", () => this.toggleAudio());

    // Gameplay overlay buttons
    this.dom.btnPrimaryAction.addEventListener("click", () => this.handlePrimaryAction());
    this.dom.btnSecondaryAction.addEventListener("click", () => this.restartSector());
    if (this.dom.btnOverlayFinish) {
      this.dom.btnOverlayFinish.addEventListener("click", () => {
        this.audio.playMenuClick();
        this.scoreSystem.markCampaignCompleted();
        this.renderLevelSelectCards();
        this.openMainMenu("levels");
      });
    }
    this.dom.btnOverlayMenu.addEventListener("click", () => {
      this.audio.playMenuClick();
      this.openMainMenu("home");
    });

    // Main Menu buttons & hover feedback
    const menuButtons = [
      this.dom.btnMenuPlay,
      this.dom.btnMenuLevels,
      this.dom.btnMenuSettings,
      this.dom.btnMenuExit
    ];
    for (const btn of menuButtons) {
      btn.addEventListener("mouseenter", () => this.audio.playMenuMove());
    }

    this.dom.btnMenuPlay.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playMenuClick();
      this.startNewCampaign();
    });

    this.dom.btnMenuLevels.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playMenuClick();
      this.renderLevelSelectCards();
      this.setMenuView("levels");
    });

    if (this.dom.btnMenuDaily) {
      this.dom.btnMenuDaily.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playMenuClick();
        this.renderDailyRewardsUI();
        this.setMenuView("daily");
      });
    }
    if (this.dom.btnDailyBack) {
      this.dom.btnDailyBack.addEventListener("click", () => {
        this.audio.playMenuClick();
        this.setMenuView("home");
      });
    }
    if (this.dom.btnDailyOpenShop) {
      this.dom.btnDailyOpenShop.addEventListener("click", () => {
        this.audio.playMenuClick();
        this.renderShopUI();
        this.setMenuView("shop");
      });
    }
    if (this.dom.btnClaimDaily) {
      this.dom.btnClaimDaily.addEventListener("click", () => {
        this.audio.unlock();
        const res = this.economy.claimDailyReward();
        if (res.ok) {
          this.audio.playClear();
          this.applyEquippedAppearance();
        } else {
          this.audio.playCaution();
        }
        this.renderDailyRewardsUI(res.message, !res.ok);
        this.syncEconomyUI();
      });
    }
    if (this.dom.btnMenuShop) {
      this.dom.btnMenuShop.addEventListener("click", () => {
        this.audio.unlock();
        this.audio.playMenuClick();
        this.renderShopUI();
        this.setMenuView("shop");
      });
    }
    if (this.dom.btnShopBack) {
      this.dom.btnShopBack.addEventListener("click", () => {
        this.audio.playMenuClick();
        this.setMenuView("home");
      });
    }
    if (this.dom.shopTabs) {
      this.dom.shopTabs.querySelectorAll("[data-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          this.audio.unlock();
          this.audio.playMenuClick();
          this.activeShopCategory = btn.dataset.cat;
          this.renderShopUI();
        });
      });
    }
    if (this.dom.btnGadgetCloak) {
      this.dom.btnGadgetCloak.addEventListener("click", () => this.activateGadget("cloak"));
    }
    if (this.dom.btnGadgetSpeed) {
      this.dom.btnGadgetSpeed.addEventListener("click", () => this.activateGadget("speed"));
    }
    if (this.dom.btnGadgetRadar) {
      this.dom.btnGadgetRadar.addEventListener("click", () => this.activateGadget("radar"));
    }

    this.dom.btnMenuSettings.addEventListener("click", () => {
      this.audio.unlock();
      this.audio.playMenuClick();
      this.confirmResetArmed = false;
      this.applySettingsToUI();
      this.setMenuView("settings");
    });

    this.dom.btnMenuExit.addEventListener("click", () => {
      this.audio.playMenuClick();
      this.exitGameSession();
    });

    this.dom.btnLevelsBack.addEventListener("click", () => {
      this.audio.playMenuClick();
      this.setMenuView("home");
    });

    this.dom.btnSettingsBack.addEventListener("click", () => {
      this.audio.playMenuClick();
      this.confirmResetArmed = false;
      this.setMenuView("home");
    });

    this.dom.btnExitReconnect.addEventListener("click", () => {
      this.audio.unlock();
      if (this.settings.data.musicEnabled) {
        this.audio.setMusicEnabled(true);
      }
      this.audio.playMenuClick();
      this.applySettingsToUI();
      this.setMenuView("home");
    });

    // Music & Settings controls
    this.dom.btnMenuMusic.addEventListener("click", () => this.toggleMusic());
    this.dom.settingMusicToggle.addEventListener("click", () => this.toggleMusic());

    const handleVolumeInput = (e) => {
      this.audio.unlock();
      const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
      this.audio.setMusicVolume(pct / 100);
      this.applySettingsToUI();
    };
    this.dom.menuMusicVolume.addEventListener("input", handleVolumeInput);
    this.dom.settingMusicVolume.addEventListener("input", handleVolumeInput);

    this.dom.settingSfxToggle.addEventListener("click", () => {
      this.toggleAudio();
      this.audio.playMenuClick();
    });

    this.dom.settingPatrolToggle.addEventListener("click", () => {
      this.audio.unlock();
      this.settings.data.showPatrolPaths = !this.settings.data.showPatrolPaths;
      this.settings.save();
      this.audio.playMenuClick();
      this.applySettingsToUI();
    });

    this.dom.settingLightingToggle.addEventListener("click", () => {
      this.audio.unlock();
      this.settings.data.dynamicLighting = !this.settings.data.dynamicLighting;
      this.settings.save();
      this.audio.playMenuClick();
      this.applySettingsToUI();
    });

    if (this.dom.settingDifficultyToggle) {
      this.dom.settingDifficultyToggle.addEventListener("click", () => {
        this.audio.unlock();
        const order = ["easy", "normal", "hard"];
        const next = order[(order.indexOf(this.settings.data.difficulty) + 1) % order.length];
        this.settings.data.difficulty = next;
        this.settings.save();
        const profile = this.settings.getDifficultyProfile();
        this.levels.applyDifficultyProfile(profile);
        if (this.levels.current && this.levels.current.timeLimit) {
          this.timer.setLimit(Math.round(this.levels.current.timeLimit * profile.timeLimitScale));
        }
        this.audio.playMenuClick();
        this.applySettingsToUI();
        this.syncHUD();
      });
    }

    this.dom.settingTouchMode.addEventListener("click", () => {
      this.audio.unlock();
      const order = ["auto", "on", "off"];
      const next = order[(order.indexOf(this.settings.data.touchMode) + 1) % order.length];
      this.settings.data.touchMode = next;
      this.settings.save();
      this.audio.playMenuClick();
      this.applySettingsToUI();
    });

    this.dom.settingResetData.addEventListener("click", () => {
      this.audio.unlock();
      if (!this.confirmResetArmed) {
        this.confirmResetArmed = true;
        this.dom.settingResetData.textContent = "CONFIRM RESET";
        this.audio.playCaution();
        return;
      }
      this.confirmResetArmed = false;
      this.scoreSystem.resetAllProgress();
      this.renderLevelSelectCards();
      this.applySettingsToUI();
      this.syncHUD();
      this.audio.playMenuClick();
    });

    // Keyboard shortcuts
    this.input.on("keydown", (code) => {
      this.audio.unlock();
      if (code === "Escape") {
        if (this.state === GAME_STATES.MENU && this.menuView !== "home" && this.menuView !== "exit") {
          this.setMenuView("home");
        } else if (this.state !== GAME_STATES.MENU) {
          this.openMainMenu("home");
        }
      } else if (code === "KeyP" || code === "Space") {
        if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
          this.togglePause();
        } else if (
          this.state !== GAME_STATES.PLAYING &&
          this.state !== GAME_STATES.MENU &&
          this.state !== GAME_STATES.ESCAPING
        ) {
          this.handlePrimaryAction();
        }
      } else if (
        code === "Enter" &&
        this.state !== GAME_STATES.PLAYING &&
        this.state !== GAME_STATES.MENU &&
        this.state !== GAME_STATES.ESCAPING
      ) {
        this.handlePrimaryAction();
      } else if (code === "KeyR" && this.state !== GAME_STATES.MENU) {
        this.restartSector();
      } else if (code === "KeyM") {
        this.toggleAudio();
      } else if (code === "KeyB") {
        this.toggleMusic();
      } else if (code === "Digit1" && this.state === GAME_STATES.PLAYING) {
        this.activateGadget("cloak");
      } else if (code === "Digit2" && this.state === GAME_STATES.PLAYING) {
        this.activateGadget("speed");
      } else if (code === "Digit3" && this.state === GAME_STATES.PLAYING) {
        this.activateGadget("radar");
      }
    });
  }

  applySettingsToUI() {
    const s = this.settings.data;
    const volPct = Math.round(s.musicVolume * 100);

    // Music controls
    this.dom.btnMusic.textContent = s.musicEnabled ? "BGM: ON" : "BGM: OFF";
    this.dom.btnMusic.setAttribute("aria-pressed", String(s.musicEnabled));
    this.dom.btnMenuMusic.textContent = s.musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
    this.dom.btnMenuMusic.setAttribute("aria-pressed", String(s.musicEnabled));
    this.dom.settingMusicToggle.textContent = s.musicEnabled ? "ON" : "OFF";
    this.dom.settingMusicToggle.setAttribute("aria-pressed", String(s.musicEnabled));

    this.dom.menuMusicVolume.value = String(volPct);
    this.dom.settingMusicVolume.value = String(volPct);
    this.dom.settingMusicVolumeVal.textContent = `${volPct}%`;

    // SFX controls
    this.dom.btnAudio.textContent = s.sfxEnabled ? "SFX: ON" : "SFX: OFF";
    this.dom.btnAudio.setAttribute("aria-pressed", String(s.sfxEnabled));
    this.dom.settingSfxToggle.textContent = s.sfxEnabled ? "ON" : "OFF";
    this.dom.settingSfxToggle.setAttribute("aria-pressed", String(s.sfxEnabled));

    // Patrol path & lighting visibility
    this.dom.settingPatrolToggle.textContent = s.showPatrolPaths ? "VISIBLE" : "HIDDEN";
    this.dom.settingPatrolToggle.setAttribute("aria-pressed", String(s.showPatrolPaths));
    this.dom.settingLightingToggle.textContent = s.dynamicLighting ? "DYNAMIC" : "STANDARD";
    this.dom.settingLightingToggle.setAttribute("aria-pressed", String(s.dynamicLighting));

    // Difficulty toggle
    if (this.dom.settingDifficultyToggle) {
      const diffProfile = this.settings.getDifficultyProfile();
      this.dom.settingDifficultyToggle.textContent = diffProfile.label;
      this.dom.settingDifficultyToggle.setAttribute("aria-pressed", String(s.difficulty === "easy"));
    }

    // Touch controls mode
    this.appShell.classList.remove("touch-force-on", "touch-force-off");
    if (s.touchMode === "on") {
      this.appShell.classList.add("touch-force-on");
      this.dom.settingTouchMode.textContent = "ALWAYS ON";
    } else if (s.touchMode === "off") {
      this.appShell.classList.add("touch-force-off");
      this.dom.settingTouchMode.textContent = "OFF";
    } else {
      this.dom.settingTouchMode.textContent = "AUTO";
    }

    if (!this.confirmResetArmed) {
      this.dom.settingResetData.textContent = "RESET DATA";
    }
    this.dom.menuHighScore.textContent = this.scoreSystem.formatScore(this.scoreSystem.highScore);
  }

  renderLevelSelectCards() {
    const grid = this.dom.levelSelectGrid;
    if (!grid) return;
    grid.innerHTML = "";

    this.levels.definitions.forEach((def, idx) => {
      const cleared = this.scoreSystem.clearedSectors.includes(def.id);
      const unlocked = this.scoreSystem.isSectorUnlocked(def.id);
      const card = document.createElement("button");
      card.type = "button";
      card.className = `level-card${unlocked ? "" : " is-locked"}`;
      card.disabled = !unlocked;
      const statusText = !unlocked ? "LOCKED" : cleared ? "CLEARED · REPLAY" : "READY";
      const diffTag = def.difficultyLabel ? ` · ${def.difficultyLabel}` : "";
      card.innerHTML = `
        <div class="level-card-top">
          <span>${def.code}${diffTag}</span>
          <span class="level-status-tag${unlocked ? "" : " is-locked"}">${statusText}</span>
        </div>
        <div class="level-card-title">${def.name}</div>
        <div class="level-card-meta">
          <span>INTEL: ${def.objectives.length}</span>
          <span>GUARDS: ${def.guards.length}</span>
          <span>PAR: ${def.parTime}s</span>
        </div>
      `;
      if (unlocked) {
        card.addEventListener("mouseenter", () => this.audio.playMenuMove());
        card.addEventListener("click", () => {
          this.audio.unlock();
          this.audio.playMenuClick();
          this.startSectorAt(idx);
        });
      }
      grid.appendChild(card);
    });
  }

  setMenuView(viewName) {
    this.menuView = viewName;
    this.dom.menuViewHome.hidden = viewName !== "home";
    this.dom.menuViewLevels.hidden = viewName !== "levels";
    if (this.dom.menuViewDaily) this.dom.menuViewDaily.hidden = viewName !== "daily";
    if (this.dom.menuViewShop) this.dom.menuViewShop.hidden = viewName !== "shop";
    this.dom.menuViewSettings.hidden = viewName !== "settings";
    this.dom.menuViewExit.hidden = viewName !== "exit";
    this.syncEconomyUI();
  }

  applyEquippedAppearance() {
    if (!this.economy) return;
    const profile = this.economy.getEquippedProfile();
    if (this.player) this.player.profile = profile;
    if (this.menuPreview) this.menuPreview.profile = profile;
  }

  syncEconomyUI() {
    if (!this.economy) return;
    const coins = String(this.economy.data.coins);
    if (this.dom.hudCoins) this.dom.hudCoins.textContent = coins;
    if (this.dom.menuCoins) this.dom.menuCoins.textContent = coins;
    if (this.dom.shopCoins) this.dom.shopCoins.textContent = coins;
    if (this.dom.dailyReadyBadge) {
      this.dom.dailyReadyBadge.hidden = !this.economy.canClaimDaily();
    }
    const g = this.economy.data.gadgets;
    if (this.dom.hudLives) {
      const hearts = "♥".repeat(Math.max(0, this.lives)) + "♡".repeat(Math.max(0, this.maxLives - this.lives));
      const extraTag = (g.life || 0) > 0 ? ` +${g.life}` : "";
      this.dom.hudLives.textContent = `${hearts}${extraTag}`;
    }
    if (this.dom.gadgetCloakCount) this.dom.gadgetCloakCount.textContent = String(g.cloak || 0);
    if (this.dom.gadgetSpeedCount) this.dom.gadgetSpeedCount.textContent = String(g.speed || 0);
    if (this.dom.gadgetRadarCount) this.dom.gadgetRadarCount.textContent = String(g.radar || 0);
    if (this.dom.btnGadgetCloak) this.dom.btnGadgetCloak.classList.toggle("is-active", (this.player?.cloakTimer || 0) > 0);
    if (this.dom.btnGadgetSpeed) this.dom.btnGadgetSpeed.classList.toggle("is-active", (this.player?.speedBoostTimer || 0) > 0);
    if (this.dom.btnGadgetRadar) this.dom.btnGadgetRadar.classList.toggle("is-active", (this.player?.radarTimer || 0) > 0);
  }

  activateGadget(gadgetId) {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.audio.unlock();
    if (!this.economy.useGadget(gadgetId)) {
      this.audio.playCaution();
      this.renderer.showIntelToast("NO GADGET LEFT", "Buy more in the Shop & Gadgets menu!", "#fb7185", 2.2);
      return;
    }
    if (gadgetId === "cloak") {
      this.player.cloakTimer = 6.0;
      this.renderer.triggerPulse(this.player.renderX, this.player.renderY, "167, 139, 250");
      this.renderer.showIntelToast("INVISIBILITY CLOAK ACTIVE", "Hidden from guard vision for 6 seconds!", "#c4b5fd", 2.5);
    } else if (gadgetId === "speed") {
      this.player.speedBoostTimer = 7.0;
      this.renderer.triggerPulse(this.player.renderX, this.player.renderY, "56, 189, 248");
      this.renderer.showIntelToast("SPEED BOOST ACTIVE", "+55% sprint speed for 7 seconds!", "#7dd3fc", 2.5);
    } else if (gadgetId === "radar") {
      this.player.radarTimer = 10.0;
      this.renderer.triggerPulse(this.player.renderX, this.player.renderY, "16, 185, 129");
      this.renderer.showIntelToast("DETECTION WARNING ACTIVE", "Guard detection slowed by 40% for 10 seconds!", "#6ee7b7", 2.5);
    }
    this.audio.playClear();
    this.syncEconomyUI();
  }

  renderDailyRewardsUI(feedback = "", isError = false) {
    const grid = this.dom.dailyRewardGrid;
    if (!grid || !this.economy) return;
    grid.innerHTML = "";
    const canClaim = this.economy.canClaimDaily();
    const activeDay = this.economy.getNextDailyDay();
    const streak = this.economy.data.dailyStreak % 7;

    DAILY_REWARDS_SCHEDULE.forEach((r) => {
      const card = document.createElement("div");
      const isClaimed = canClaim ? r.day <= streak : r.day <= (this.economy.data.dailyStreak % 7 === 0 && this.economy.data.dailyStreak > 0 ? 7 : streak);
      const isToday = canClaim && r.day === activeDay;
      card.className = `daily-card${r.special ? " is-day7" : ""}${isClaimed ? " is-claimed" : ""}${isToday ? " is-today" : ""}`;
      const tag = isClaimed ? "CLAIMED" : isToday ? "CLAIM NOW" : `DAY ${r.day}`;
      card.innerHTML = `
        <span class="daily-day-label">${r.special ? "★ SPECIAL DAY 7 ★" : `DAY ${r.day}`}</span>
        <span class="daily-coin-val">+${r.coins}</span>
        <span class="daily-bonus-note">${r.bonus}</span>
        <span class="daily-state-tag">${tag}</span>
      `;
      grid.appendChild(card);
    });

    if (this.dom.btnClaimDaily) {
      this.dom.btnClaimDaily.disabled = !canClaim;
      this.dom.btnClaimDaily.textContent = canClaim
        ? `CLAIM DAY ${activeDay} REWARD`
        : "CLAIMED FOR TODAY";
    }
    if (this.dom.dailyStatusText) {
      this.dom.dailyStatusText.textContent =
        feedback ||
        (canClaim
          ? `Day ${activeDay} reward is ready! Claim bonus coins and gadgets now.`
          : "Today's reward is claimed! Come back tomorrow for the next bonus.");
      this.dom.dailyStatusText.style.color = isError ? "#fca5a5" : "#cbd5e1";
    }
  }

  renderShopUI(feedback = "", isError = false) {
    const grid = this.dom.shopItemGrid;
    if (!grid || !this.economy) return;
    if (this.dom.shopTabs) {
      this.dom.shopTabs.querySelectorAll("[data-cat]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.cat === this.activeShopCategory);
      });
    }
    if (this.dom.shopFeedback) {
      this.dom.shopFeedback.hidden = !feedback;
      this.dom.shopFeedback.textContent = feedback;
      this.dom.shopFeedback.classList.toggle("is-error", isError);
    }

    const items = SHOP_CATALOG[this.activeShopCategory] || [];
    grid.innerHTML = "";
    items.forEach((item) => {
      const owned = item.consumable ? false : this.economy.data.owned.includes(item.id);
      const equipped = !item.consumable && this.economy.data.equipped[this.activeShopCategory] === item.id;
      const stock = item.consumable ? (this.economy.data.gadgets[item.id] || 0) : 0;

      const card = document.createElement("div");
      card.className = `shop-card${equipped ? " is-equipped" : ""}`;
      const btnText = item.consumable
        ? "BUY +1"
        : equipped
          ? "EQUIPPED"
          : owned
            ? "EQUIP"
            : "BUY";
      const btnClass = `shop-action-btn${equipped ? " is-equipped" : owned ? " is-equip" : ""}`;
      card.innerHTML = `
        <div>
          <div class="shop-card-head">
            <span class="shop-swatch" style="background:${item.swatch}">${item.icon}</span>
            <span class="shop-card-title">${item.name}</span>
          </div>
          <p class="shop-card-desc">${item.desc}${item.consumable ? ` (Owned: ${stock})` : ""}</p>
        </div>
        <div class="shop-card-foot">
          <span class="shop-price">${item.price === 0 ? "FREE" : `${item.price} COINS`}</span>
          <button type="button" class="${btnClass}"${equipped ? " disabled" : ""}>${btnText}</button>
        </div>
      `;
      const actionBtn = card.querySelector("button");
      if (actionBtn && !equipped) {
        actionBtn.addEventListener("click", () => {
          this.audio.unlock();
          const res = this.economy.buyOrEquip(this.activeShopCategory, item.id);
          if (res.ok) {
            this.audio.playPickup();
            this.applyEquippedAppearance();
          } else {
            this.audio.playCaution();
          }
          this.syncEconomyUI();
          this.renderShopUI(res.message, !res.ok);
        });
      }
      grid.appendChild(card);
    });
    this.syncEconomyUI();
  }

  openMainMenu(view = "home") {
    this.state = GAME_STATES.MENU;
    this.timer.pause();
    this.input.clearMovementInputs();
    this.activeInteractTarget = null;
    this.hideOverlay();
    this.dom.mainMenuOverlay.hidden = false;
    this.canvasFrame.classList.add("menu-open");
    this.renderLevelSelectCards();
    this.applySettingsToUI();
    this.setMenuView(view);
    this.syncHUD();
  }

  closeMainMenu() {
    this.dom.mainMenuOverlay.hidden = true;
    this.canvasFrame.classList.remove("menu-open");
  }

  exitGameSession() {
    this.timer.pause();
    this.audio.stopMusic();
    this.setMenuView("exit");
    // Attempt closing if script-opened; browsers block this on normal tabs so the standby view remains active.
    try {
      window.close();
    } catch {
      // Standby view stays visible for clean return
    }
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
        if (this.levels.activeCheckpoint && !this.timeoutGameOver) {
          this.respawnAtCheckpoint();
        } else {
          this.restartSector();
        }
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
    this.startSectorAt(0);
  }

  startSectorAt(index) {
    const targetDef = this.levels.definitions[index];
    if (targetDef && !this.scoreSystem.isSectorUnlocked(targetDef.id)) {
      return;
    }
    this.scoreSystem.resetRun();
    this.loadSector(index);
    if (targetDef) {
      if (this.scoreSystem.clearedSectors.includes(targetDef.id)) {
        this.clearObjectiveProgress();
      } else {
        this.restoreObjectiveProgress(targetDef.id);
      }
    }
    this.state = GAME_STATES.PLAYING;
    this.closeMainMenu();
    this.hideOverlay();
    this.timer.start();
    this.syncHUD();
  }

  saveObjectiveProgress() {
    if (!this.levels.current) return;
    try {
      const payload = {
        sectorId: this.levels.current.id,
        intelIds: this.levels.objectives.filter((o) => o.collected).map((o) => o.id),
        keyIds: this.levels.keys.filter((k) => k.collected).map((k) => k.id),
        switchIds: this.levels.switches.filter((s) => s.activated).map((s) => s.id),
        hackedConsoleIndices: this.levels.obstacles
          .map((obs, idx) => (obs.kind === "console" && obs.hacked ? idx : -1))
          .filter((idx) => idx >= 0),
        unlockedGateIds: this.levels.lockedGates.filter((g) => g.unlocked).map((g) => g.id),
        disabledBarrierIds: this.levels.movingBarriers.filter((b) => b.disabled).map((b) => b.id),
        score: this.scoreSystem.score,
        sectorActionScore: this.scoreSystem.sectorActionScore
      };
      localStorage.setItem(GAME_CONFIG.OBJECTIVE_PROGRESS_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }

  restoreObjectiveProgress(sectorId) {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.OBJECTIVE_PROGRESS_KEY);
      if (!raw) return false;
      const saved = JSON.parse(raw);
      if (!saved || saved.sectorId !== sectorId) return false;

      const intelSet = new Set(saved.intelIds || []);
      for (const obj of this.levels.objectives) {
        if (intelSet.has(obj.id)) obj.collected = true;
      }

      const keySet = new Set(saved.keyIds || []);
      for (const key of this.levels.keys) {
        if (keySet.has(key.id)) key.collected = true;
      }

      const swSet = new Set(saved.switchIds || []);
      for (const sw of this.levels.switches) {
        if (swSet.has(sw.id)) {
          sw.activated = true;
          sw.rewardClaimed = true;
          const laser = this.levels.laserZones.find((lz) => lz.id === sw.targetLaserId);
          if (laser) {
            laser.switchDisabled = true;
            laser.active = false;
            laser.warning = false;
          }
        }
      }

      for (const idx of saved.hackedConsoleIndices || []) {
        if (this.levels.obstacles[idx]) {
          this.levels.obstacles[idx].hacked = true;
        }
      }
      for (const gid of saved.unlockedGateIds || []) {
        this.levels.unlockGate(gid);
      }
      for (const bid of saved.disabledBarrierIds || []) {
        this.levels.disableBarrier(bid);
      }
      if (typeof saved.score === "number") {
        this.scoreSystem.score = Math.max(this.scoreSystem.score, saved.score);
      }
      if (typeof saved.sectorActionScore === "number") {
        this.scoreSystem.sectorActionScore = saved.sectorActionScore;
      }
      for (const guard of this.levels.guards) {
        guard.computeVisionPolygon(this.levels.colliders);
      }
      this.renderer.invalidateCache();
      return true;
    } catch {
      return false;
    }
  }

  clearObjectiveProgress() {
    try {
      localStorage.removeItem(GAME_CONFIG.OBJECTIVE_PROGRESS_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  loadSector(index, preserveRunScore = true) {
    const levelDef = this.levels.loadLevel(index);
    const diffProfile = this.settings.getDifficultyProfile();
    this.levels.applyDifficultyProfile(diffProfile);
    for (const item of this.levels.bonusItems) {
      item.alreadyClaimed = this.scoreSystem.isBonusClaimed(item.id);
    }
    this.renderer.invalidateCache();
    this.input.clearMovementInputs();
    this.input.resetToggles();
    this.player.reset(levelDef.playerSpawn);
    this.applyEquippedAppearance();
    this.renderer.updateCamera(this.player, this.levels, 0, true);
    for (const guard of this.levels.guards) {
      guard.computeVisionPolygon(this.levels.colliders);
    }
    this.scoreSystem.resetSectorFlags(!preserveRunScore);
    if (preserveRunScore) {
      this.scoreSystem.commitSectorStart();
    }
    this.timer.reset();
    this.timer.setLimit(
      levelDef.timeLimit ? Math.round(levelDef.timeLimit * diffProfile.timeLimitScale) : null
    );
    this.timeoutGameOver = false;
    this.laserTripGameOver = false;
    this.nearbyDangerLaser = null;
    this.atLockedExit = false;
    this.cautionToneCooldown = 0;
    this.sensorScrambleTimer = 0;
    this.lastMaxGuardState = GUARD_STATES.PATROL;
    this.maxSuspicion = 0;
    this.escapeTimer = 0;
    this.activeInteractTarget = null;
    this.checkpointFlashTimer = 0;
    this.lives = this.maxLives;
    this.respawnGraceTimer = 0;
  }

  handleLoseLife(reason = "guard", sourceEntity = null) {
    if (this.respawnGraceTimer > 0) return;

    // Decrement 1 life
    this.lives = Math.max(0, this.lives - 1);
    let usedExtra = false;
    if (this.lives === 0 && this.economy && this.economy.useGadget("life")) {
      this.lives = 1;
      usedExtra = true;
    }

    if (sourceEntity) {
      this.renderer.triggerPulse(sourceEntity.renderX, sourceEntity.renderY, "239, 68, 68");
    } else {
      this.renderer.triggerPulse(this.player.renderX, this.player.renderY, "239, 68, 68");
    }
    this.audio.playAlert();

    if (this.lives > 0) {
      // Respawn safely at checkpoint or level spawn with brief grace invulnerability
      const targetPos = this.levels.activeCheckpoint
        ? { x: this.levels.activeCheckpoint.x, y: this.levels.activeCheckpoint.y }
        : { x: this.levels.current.playerSpawn.x, y: this.levels.current.playerSpawn.y };
      this.input.clearMovementInputs();
      this.player.reset(targetPos);
      this.applyEquippedAppearance();
      for (const guard of this.levels.guards) {
        guard.reset();
        guard.computeVisionPolygon(this.levels.colliders);
      }
      this.renderer.updateCamera(this.player, this.levels, 0, true);
      this.respawnGraceTimer = 2.2;
      this.lastMaxGuardState = GUARD_STATES.PATROL;
      this.maxSuspicion = 0;
      const msg = usedExtra
        ? "EXTRA LIFE USED! ♥"
        : reason === "laser"
          ? "LASER HIT! -1 LIFE"
          : "CAUGHT! -1 LIFE";
      this.renderer.showIntelToast(
        msg,
        `${this.lives} ${this.lives === 1 ? "life" : "lives"} remaining — watch the timer!`,
        usedExtra ? "#34d399" : "#fb7185",
        2.8
      );
      this.saveObjectiveProgress();
      this.syncEconomyUI();
      this.syncHUD(GUARD_STATES.PATROL);
      return;
    }

    // All lives lost -> Game Over overlay
    this.laserTripGameOver = reason === "laser";
    this.timeoutGameOver = false;
    this.state = GAME_STATES.CAUGHT;
    this.timer.pause();
    this.input.clearMovementInputs();
    this.activeInteractTarget = null;
    this.showOverlay(GAME_STATES.CAUGHT);
    this.syncEconomyUI();
    this.syncHUD(GUARD_STATES.ALERT);
  }

  respawnAtCheckpoint() {
    const cp = this.levels.activeCheckpoint;
    if (!cp) {
      this.restartSector();
      return;
    }
    this.audio.unlock();
    this.input.clearMovementInputs();
    this.input.resetToggles();
    this.player.reset({ x: cp.x, y: cp.y });
    for (const guard of this.levels.guards) {
      guard.reset();
      guard.computeVisionPolygon(this.levels.colliders);
    }
    this.renderer.updateCamera(this.player, this.levels, 0, true);
    this.timeoutGameOver = false;
    this.laserTripGameOver = false;
    this.nearbyDangerLaser = null;
    this.atLockedExit = false;
    this.cautionToneCooldown = 0;
    this.lastMaxGuardState = GUARD_STATES.PATROL;
    this.maxSuspicion = 0;
    this.activeInteractTarget = null;
    this.state = GAME_STATES.PLAYING;
    this.hideOverlay();
    this.timer.start();
    this.renderer.triggerPulse(cp.x, cp.y, "16, 185, 129");
    this.syncHUD();
  }

  restartSector() {
    this.audio.unlock();
    this.clearObjectiveProgress();
    if (this.state === GAME_STATES.MENU) {
      this.startNewCampaign();
      return;
    }
    this.loadSector(this.levels.currentIndex, false);
    this.state = GAME_STATES.PLAYING;
    this.closeMainMenu();
    this.hideOverlay();
    this.timer.start();
    this.syncHUD();
  }

  advanceToNextSector() {
    const nextIndex = this.levels.currentIndex + 1;
    if (nextIndex < this.levels.totalLevels) {
      const nextDef = this.levels.definitions[nextIndex];
      this.scoreSystem.unlockSector(nextDef.id);
      this.renderLevelSelectCards();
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
      this.input.clearMovementInputs();
      this.showOverlay(GAME_STATES.PAUSED);
    } else if (this.state === GAME_STATES.PAUSED) {
      this.state = GAME_STATES.PLAYING;
      this.timer.start();
      this.hideOverlay();
    }
    this.syncHUD();
  }

  handleInteract() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.audio.unlock();
    const action = this.levels.findInteractTarget(this.player);
    if (!action) return;

    if (action.type === "locker-enter") {
      this.player.enterLocker(action.target);
      this.renderer.triggerPulse(
        action.target.x + action.target.w / 2,
        action.target.y + action.target.h / 2,
        "16, 185, 129"
      );
      this.audio.playMenuClick();
    } else if (action.type === "locker-exit") {
      const bounds = {
        width: this.levels.worldWidth,
        height: this.levels.worldHeight
      };
      this.player.exitLocker(this.levels.colliders, bounds);
      this.audio.playMenuClick();
    } else if (action.type === "gate-unlock") {
      const unlockedGate = this.levels.unlockGate(action.target.id);
      if (unlockedGate) {
        if (action.linkedConsole && !action.linkedConsole.hacked) {
          action.linkedConsole.hacked = true;
          this.renderer.invalidateCache();
        }
        this.renderer.triggerPulse(
          unlockedGate.x + unlockedGate.w / 2,
          unlockedGate.y + unlockedGate.h / 2,
          "16, 185, 129"
        );
        for (const guard of this.levels.guards) {
          guard.computeVisionPolygon(this.levels.colliders);
        }
        this.audio.playClear();
        this.saveObjectiveProgress();
      }
    } else if (action.type === "gate-locked") {
      this.audio.playMenuClick();
    } else if (action.type === "switch") {
      const toggledLaser = this.levels.toggleSwitch(action.target);
      if (action.target.activated && !action.target.rewardClaimed) {
        action.target.rewardClaimed = true;
        this.scoreSystem.addBonus(75);
      }
      this.renderer.triggerPulse(
        action.target.x + action.target.w / 2,
        action.target.y + action.target.h / 2,
        action.target.activated ? "16, 185, 129" : "244, 63, 94"
      );
      if (toggledLaser) {
        this.renderer.triggerPulse(
          toggledLaser.x + toggledLaser.w / 2,
          toggledLaser.y + toggledLaser.h / 2,
          toggledLaser.active ? "244, 63, 94" : "16, 185, 129"
        );
      }
      this.audio.playMenuClick();
      this.saveObjectiveProgress();
    } else if (action.type === "terminal") {
      action.target.hacked = true;
      if (action.target.unlocksGate) {
        const unlockedGate = this.levels.unlockGate(action.target.unlocksGate);
        if (unlockedGate) {
          this.renderer.triggerPulse(
            unlockedGate.x + unlockedGate.w / 2,
            unlockedGate.y + unlockedGate.h / 2,
            "16, 185, 129"
          );
          for (const guard of this.levels.guards) {
            guard.computeVisionPolygon(this.levels.colliders);
          }
        }
      }
      if (action.target.disablesBarrier) {
        const disabledBarrier = this.levels.disableBarrier(action.target.disablesBarrier);
        if (disabledBarrier) {
          this.renderer.triggerPulse(
            disabledBarrier.x + disabledBarrier.w / 2,
            disabledBarrier.y + disabledBarrier.h / 2,
            "16, 185, 129"
          );
          for (const guard of this.levels.guards) {
            guard.computeVisionPolygon(this.levels.colliders);
          }
        }
      }
      this.renderer.invalidateCache();
      this.renderer.triggerPulse(
        action.target.x + action.target.w / 2,
        action.target.y + action.target.h / 2,
        "16, 185, 129"
      );
      this.sensorScrambleTimer = 6.0;
      this.scoreSystem.addBonus(150);
      this.audio.playClear();
      this.saveObjectiveProgress();
    } else if (action.type === "intel") {
      action.target.collected = true;
      this.renderer.triggerPulse(action.target.x, action.target.y, "16, 185, 129");
      this.scoreSystem.addIntelScore();
      this.notifyIntelCollected();
      this.audio.playPickup();
      this.saveObjectiveProgress();
    } else if (action.type === "cover") {
      this.input.toggleCrouch();
      this.audio.playMenuClick();
    }
    this.activeInteractTarget = this.levels.findInteractTarget(this.player);
    this.syncControlIndicators();
    this.syncHUD();
  }

  notifyIntelCollected() {
    if (this.economy) {
      this.economy.addCoins(25);
      this.syncEconomyUI();
    }
    const done = this.levels.collectedCount();
    const total = this.levels.objectives.length;
    const left = total - done;
    if (left > 0) {
      this.renderer.showIntelToast(
        `INTEL COLLECTED (${done}/${total})`,
        `${left} remaining — follow the glowing yellow arrow & minimap dots!`,
        "#fde047",
        3.2
      );
    } else if (this.levels.allObjectivesCollected()) {
      this.renderer.showIntelToast(
        `ALL INTEL COLLECTED (${done}/${total})`,
        "Proceed to the green EXIT to complete this level!",
        "#34d399",
        3.8
      );
    } else {
      const missing = this.levels.getMissingExitRequirements().join(" · ");
      this.renderer.showIntelToast(
        `ALL INTEL COLLECTED (${done}/${total})`,
        `Still needed: ${missing} — then head to the green EXIT!`,
        "#38bdf8",
        3.8
      );
    }
  }

  toggleMusic() {
    this.audio.toggleMusic();
    this.applySettingsToUI();
  }

  toggleAudio() {
    const enabled = this.audio.toggle();
    if (enabled) this.audio.unlock();
    this.applySettingsToUI();
  }

  resolveGuardOverlaps() {
    const guards = this.levels.guards;
    if (guards.length < 2) return;
    const walls = this.levels.colliders;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < guards.length; i++) {
        for (let j = i + 1; j < guards.length; j++) {
          if (CollisionSystem.resolveCircleCircle(guards[i], guards[j], 4)) {
            for (const blocker of walls) {
              CollisionSystem.resolveCircleRect(guards[i], blocker);
              CollisionSystem.resolveCircleRect(guards[j], blocker);
            }
            guards[i].clampToPatrolArea();
            guards[j].clampToPatrolArea();
          }
        }
      }
    }
  }

  update(dt) {
    this.levels.update(dt);
    this.renderer.updateEffects(dt);
    if (this.state === GAME_STATES.MENU && this.menuView === "home") {
      this.menuPreview.updateAndRender(dt);
    }

    // Play smooth escape sequence before showing level-complete / victory overlay
    if (this.state === GAME_STATES.ESCAPING) {
      this.escapeTimer += dt;
      const duration = 1.1;
      const progress = Math.min(1, this.escapeTimer / duration);
      this.player.escapeProgress = progress;
      const exit = this.levels.current.exitZone;
      const ex = exit.x + exit.w / 2;
      const ey = exit.y + exit.h / 2;
      this.player.renderX += (ex - this.player.renderX) * Math.min(1, dt * 10);
      this.player.renderY += (ey - this.player.renderY) * Math.min(1, dt * 10);
      this.renderer.updateCamera(this.player, this.levels, dt);

      if (this.escapeTimer >= duration) {
        const isFinalSector = this.levels.currentIndex >= this.levels.totalLevels - 1;
        this.state = isFinalSector ? GAME_STATES.VICTORY : GAME_STATES.LEVEL_COMPLETE;
        this.showOverlay(this.state);
        this.syncHUD();
      }
      return;
    }

    if (this.state !== GAME_STATES.PLAYING) {
      this.activeInteractTarget = null;
      this.syncControlIndicators();
      return;
    }

    this.timer.update(dt);
    if (this.timer.isExpired) {
      this.timeoutGameOver = true;
      this.state = GAME_STATES.CAUGHT;
      this.timer.pause();
      this.input.clearMovementInputs();
      this.activeInteractTarget = null;
      this.audio.playAlert();
      this.showOverlay(GAME_STATES.CAUGHT);
      this.syncHUD(GUARD_STATES.ALERT);
      return;
    }
    this.cautionToneCooldown = Math.max(0, this.cautionToneCooldown - dt);
    this.sensorScrambleTimer = Math.max(0, this.sensorScrambleTimer - dt);
    this.respawnGraceTimer = Math.max(0, (this.respawnGraceTimer || 0) - dt);

    const bounds = {
      width: this.levels.worldWidth,
      height: this.levels.worldHeight
    };
    this.player.update(
      dt,
      this.input,
      this.levels.colliders,
      bounds,
      this.levels.hideZones,
      this.levels.obstacles
    );
    this.renderer.updateCamera(this.player, this.levels, dt);

    // Check active & approaching laser security zones with solid barrier prevention
    this.nearbyDangerLaser = null;
    this.atLockedExit = false;
    if (!this.player.hiddenLocker) {
      for (const lz of this.levels.laserZones) {
        const closestX = CollisionSystem.clamp(this.player.x, lz.x, lz.x + lz.w);
        const closestY = CollisionSystem.clamp(this.player.y, lz.y, lz.y + lz.h);
        const dist = Math.hypot(this.player.x - closestX, this.player.y - closestY);

        if (!lz.active) {
          if (lz.warning && dist < this.player.radius + 42) {
            this.nearbyDangerLaser = lz;
          }
          continue;
        }

        if (dist < this.player.radius + 42) {
          this.nearbyDangerLaser = lz;
        }

        if (dist < this.player.radius) {
          // Physically prevent passing through active laser barrier
          CollisionSystem.resolveCircleRect(this.player, lz);
          this.player.renderX = this.player.x;
          this.player.renderY = this.player.y;
          if (this.respawnGraceTimer <= 0) {
            this.handleLoseLife("laser", null);
            return;
          }
        }
      }
    }

    // Check collectible keys (collected on approach; unlock matching door when brought to it)
    for (const key of this.levels.keys) {
      if (!key.collected && CollisionSystem.circleIntersectsCircle(this.player, key)) {
        key.collected = true;
        this.renderer.triggerPulse(key.x, key.y, "251, 191, 36");
        this.scoreSystem.addBonus(100);
        this.audio.playPickup();
        this.saveObjectiveProgress();
      }
    }

    // Unlock locked doors on approach when player holds the matching key
    for (const gate of this.levels.lockedGates) {
      if (gate.unlocked) continue;
      const requiredKey = this.levels.keys.find((k) => k.unlocksGate === gate.id);
      if (!requiredKey || !requiredKey.collected) continue;
      const cx = CollisionSystem.clamp(this.player.x, gate.x, gate.x + gate.w);
      const cy = CollisionSystem.clamp(this.player.y, gate.y, gate.y + gate.h);
      const dist = Math.hypot(this.player.x - cx, this.player.y - cy);
      if (dist <= this.player.radius + 24) {
        const unlockedGate = this.levels.unlockGate(gate.id);
        if (unlockedGate) {
          this.renderer.triggerPulse(
            unlockedGate.x + unlockedGate.w / 2,
            unlockedGate.y + unlockedGate.h / 2,
            "16, 185, 129"
          );
          for (const guard of this.levels.guards) {
            guard.computeVisionPolygon(this.levels.colliders);
          }
          this.audio.playClear();
          this.saveObjectiveProgress();
        }
      }
    }

    // Check collectible bonus items (prevents duplicate rewards across replays)
    for (const item of this.levels.bonusItems) {
      if (item.collected || !CollisionSystem.circleIntersectsCircle(this.player, item)) continue;
      item.collected = true;
      const rewarded = this.scoreSystem.claimBonus(item.id, item.points);
      if (rewarded) {
        item.alreadyClaimed = true;
        if (this.economy) this.economy.addCoins(35);
        this.renderer.triggerPulse(item.x, item.y, "251, 191, 36");
        this.audio.playPickup();
      } else {
        this.renderer.triggerPulse(item.x, item.y, "148, 163, 184");
        this.audio.playMenuClick();
      }
      this.saveObjectiveProgress();
    }

    // Check checkpoint beacons (saves safe respawn point mid-level)
    for (const cp of this.levels.checkpoints) {
      if (!cp.activated && CollisionSystem.circleIntersectsCircle(this.player, cp)) {
        cp.activated = true;
        this.levels.activeCheckpoint = cp;
        this.checkpointFlashTimer = 2.0;
        this.renderer.triggerPulse(cp.x, cp.y, "16, 185, 129");
        this.audio.playPickup();
        this.saveObjectiveProgress();
      }
    }
    this.checkpointFlashTimer = Math.max(0, (this.checkpointFlashTimer || 0) - dt);

    // Check intel objective pickups
    for (const obj of this.levels.objectives) {
      if (!obj.collected && CollisionSystem.circleIntersectsCircle(this.player, obj)) {
        obj.collected = true;
        this.renderer.triggerPulse(obj.x, obj.y, "16, 185, 129");
        this.scoreSystem.addIntelScore();
        this.notifyIntelCollected();
        this.audio.playPickup();
        this.saveObjectiveProgress();
      }
    }

    // Update guards & evaluate stealth alert level
    const diffProfile = this.settings.getDifficultyProfile();
    const visionScale = (this.sensorScrambleTimer > 0 ? 0.78 : 1) * diffProfile.visionScale;
    let maxGuardState = GUARD_STATES.PATROL;
    let maxSuspicion = 0;
    let alertGuard = null;

    for (const guard of this.levels.guards) {
      guard.update(dt, this.player, this.levels.colliders, visionScale, this.levels.guards);
      if (guard.suspicion > maxSuspicion) {
        maxSuspicion = guard.suspicion;
      }
      if (guard.state === GUARD_STATES.ALERT) {
        maxGuardState = GUARD_STATES.ALERT;
        alertGuard = guard;
      } else if (
        guard.state === GUARD_STATES.SUSPICIOUS &&
        maxGuardState !== GUARD_STATES.ALERT
      ) {
        maxGuardState = GUARD_STATES.SUSPICIOUS;
      }
    }
    this.resolveGuardOverlaps();
    this.maxSuspicion = maxSuspicion;

    if (
      this.lastMaxGuardState === GUARD_STATES.SUSPICIOUS &&
      maxGuardState === GUARD_STATES.PATROL
    ) {
      this.audio.playEvaded();
    }
    this.lastMaxGuardState = maxGuardState;

    if (maxGuardState === GUARD_STATES.SUSPICIOUS && this.cautionToneCooldown <= 0) {
      this.scoreSystem.wasDetectedThisSector = true;
      this.audio.playCaution(maxSuspicion);
      this.cautionToneCooldown = Math.max(0.45, 1.05 - maxSuspicion * 0.55);
    }

    if (maxGuardState === GUARD_STATES.ALERT) {
      if (this.respawnGraceTimer <= 0) {
        this.handleLoseLife("guard", alertGuard);
        return;
      }
    }

    // Check extraction completion (triggers escape animation before overlay)
    const inExitZone = CollisionSystem.circleCenterInRect(this.player, this.levels.current.exitZone);
    this.atLockedExit = inExitZone && !this.levels.allObjectivesCollected();
    if (this.levels.allObjectivesCollected() && inExitZone) {
      this.timer.pause();
      this.input.clearMovementInputs();
      this.activeInteractTarget = null;
      this.scoreSystem.awardSectorClear(
        this.timer.elapsed,
        this.levels.current.parTime,
        this.levels.current.id,
        {
          collected: this.levels.collectedBonusCount(),
          total: this.levels.bonusItems.length
        }
      );
      if (this.economy) {
        this.economy.addCoins(75 + this.levels.current.id * 25);
        this.syncEconomyUI();
      }
      this.clearObjectiveProgress();
      const exit = this.levels.current.exitZone;
      this.renderer.triggerPulse(exit.x + exit.w / 2, exit.y + exit.h / 2, "16, 185, 129");
      this.audio.playClear();
      this.escapeTimer = 0;
      this.player.escapeProgress = 0.01;
      this.state = GAME_STATES.ESCAPING;
      this.syncControlIndicators();
      this.syncHUD(GUARD_STATES.PATROL);
      return;
    }

    this.activeInteractTarget =
      this.state === GAME_STATES.PLAYING ? this.levels.findInteractTarget(this.player) : null;
    this.syncControlIndicators();
    this.syncHUD(maxGuardState);
  }

  syncControlIndicators() {
    const move = this.input.getMovementVector();
    const isPlaying = this.state === GAME_STATES.PLAYING;
    const hasInteract = isPlaying && Boolean(this.activeInteractTarget);

    if (this.dom.indMove) {
      this.dom.indMove.classList.toggle("is-active", isPlaying && move.hasMoveInput);
    }
    if (this.dom.indCrouch) {
      this.dom.indCrouch.classList.toggle("is-active", isPlaying && move.sneaking);
    }
    if (this.dom.indInteract) {
      this.dom.indInteract.classList.toggle("is-ready", hasInteract);
    }
    if (this.dom.btnTouchInteract) {
      this.dom.btnTouchInteract.classList.toggle("is-ready", hasInteract);
    }
  }

  render() {
    const showExitIndicator =
      this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.ESCAPING;
    this.renderer.renderScene(
      this.ctx,
      this.levels,
      this.player,
      this.settings.data,
      this.activeInteractTarget,
      showExitIndicator
    );
  }

  syncHUD(guardState = GUARD_STATES.PATROL) {
    const lvlNum = String(this.levels.currentIndex + 1).padStart(2, "0");
    const totalNum = String(this.levels.totalLevels).padStart(2, "0");
    this.dom.hudLevel.textContent = `${lvlNum} / ${totalNum}`;

    if (this.levels.current && this.levels.current.requireAllSwitches && this.levels.switches.length > 0) {
      this.dom.hudIntel.textContent = `${this.levels.collectedCount()}/${this.levels.objectives.length} · SW ${this.levels.activatedSwitchCount()}/${this.levels.switches.length}`;
    } else {
      this.dom.hudIntel.textContent = `${this.levels.collectedCount()} / ${this.levels.objectives.length}`;
    }
    if (this.dom.hudKeysPill && this.dom.hudKeys) {
      const totalKeys = this.levels.keys.length;
      this.dom.hudKeysPill.hidden = totalKeys === 0;
      if (totalKeys > 0) {
        this.dom.hudKeys.textContent = `${this.levels.collectedKeyCount()} / ${totalKeys}`;
      }
    }
    if (this.dom.hudBonusPill && this.dom.hudBonus) {
      const totalBonus = this.levels.bonusItems.length;
      this.dom.hudBonusPill.hidden = totalBonus === 0;
      if (totalBonus > 0) {
        this.dom.hudBonus.textContent = `${this.levels.collectedBonusCount()} / ${totalBonus}`;
      }
    }
    this.dom.hudScore.textContent = this.scoreSystem.formatScore();
    this.syncEconomyUI();
    this.dom.hudTimer.textContent = this.timer.formatDisplayTime();
    if (this.dom.hudTimerLabel) {
      this.dom.hudTimerLabel.textContent = this.timer.isCountdown() ? "TIME LEFT" : "TIME";
    }
    if (this.dom.hudTimerPill) {
      this.dom.hudTimerPill.classList.remove("is-warning", "is-critical");
      if (this.timer.isCountdown() && this.state === GAME_STATES.PLAYING) {
        if (this.timer.remaining <= 10) {
          this.dom.hudTimerPill.classList.add("is-critical");
        } else if (this.timer.remaining <= 20) {
          this.dom.hudTimerPill.classList.add("is-warning");
        }
      }
    }

    this.dom.btnPause.textContent = this.state === GAME_STATES.PAUSED ? "RESUME" : "PAUSE";
    this.dom.btnPause.disabled = this.state === GAME_STATES.MENU;

    this.canvasFrame.classList.remove("state-caution", "state-alert");
    const badge = this.dom.hudStatus;
    badge.className = "status-badge";
    if (this.state === GAME_STATES.MENU) {
      badge.textContent = "STANDBY";
      badge.classList.add("status-hidden");
    } else if (this.state === GAME_STATES.ESCAPING) {
      badge.textContent = "ESCAPING";
      badge.classList.add("status-hidden");
    } else if (guardState === GUARD_STATES.ALERT || this.state === GAME_STATES.CAUGHT) {
      badge.textContent = "ALERT!";
      badge.classList.add("status-alert");
      this.canvasFrame.classList.add("state-alert");
    } else if (guardState === GUARD_STATES.SUSPICIOUS) {
      const pct = Math.min(99, Math.round(this.maxSuspicion * 100));
      badge.textContent = `CAUTION ${pct}%`;
      badge.classList.add("status-caution");
      this.canvasFrame.classList.add("state-caution");
    } else if (this.checkpointFlashTimer > 0) {
      badge.textContent = "CHECKPOINT SAVED";
      badge.classList.add("status-hidden");
    } else if (this.nearbyDangerLaser) {
      badge.textContent = this.nearbyDangerLaser.active ? "LASER DANGER" : "LASER WARNING";
      badge.classList.add("status-caution");
      this.canvasFrame.classList.add("state-caution");
    } else if (this.atLockedExit) {
      const missing = this.levels.getMissingExitRequirements();
      badge.textContent = missing.length > 0 ? `EXIT LOCKED: ${missing.join(" · ")}` : "EXIT LOCKED";
      badge.classList.add("status-caution");
      this.canvasFrame.classList.add("state-caution");
    } else if (this.state === GAME_STATES.PLAYING && this.levels.allObjectivesCollected()) {
      badge.textContent = "EXIT UNLOCKED";
      badge.classList.add("status-hidden");
    } else {
      badge.textContent = this.player.stance;
      badge.classList.add("status-hidden");
    }
  }

  showOverlay(state) {
    const d = this.dom;
    d.overlay.hidden = false;
    d.overlayStats.hidden = true;
    d.overlayBreakdown.hidden = true;
    d.overlayUnlockBanner.hidden = true;
    if (d.overlayAchievements) {
      d.overlayAchievements.hidden = true;
    }
    d.btnSecondaryAction.hidden = true;
    if (d.btnOverlayFinish) {
      d.btnOverlayFinish.hidden = true;
    }
    d.btnOverlayMenu.hidden = false;
    d.overlayCard.classList.remove("is-alert", "is-success", "is-victory");

    const sectorLabel = `${this.levels.current.code}: ${this.levels.current.name}`;
    const b = this.scoreSystem.lastBreakdown;

    if (state === GAME_STATES.PAUSED) {
      d.overlayEyebrow.textContent = `${sectorLabel} // STANDBY`;
      d.overlayTitle.textContent = "MISSION PAUSED";
      d.overlayMessage.textContent = "Resume infiltration, restart the sector, or return to main menu.";
      d.btnPrimaryAction.textContent = "RESUME";
      d.btnSecondaryAction.hidden = false;
      d.btnSecondaryAction.textContent = "RESTART";
    } else if (state === GAME_STATES.CAUGHT) {
      d.overlayCard.classList.add("is-alert");
      if (this.timeoutGameOver) {
        d.overlayEyebrow.textContent = `TIME EXPIRED // ${sectorLabel}`;
        d.overlayTitle.textContent = "GAME OVER — TIME UP";
        d.overlayMessage.textContent =
          "Extraction window closed before all intel was secured. Use shortcuts and disable barriers to save time.";
      } else if (this.laserTripGameOver) {
        d.overlayEyebrow.textContent = `ALL LIVES LOST // ${sectorLabel}`;
        d.overlayTitle.textContent = "GAME OVER — OUT OF LIVES";
        d.overlayMessage.textContent =
          "An active laser took your last life. Restart the level, or buy Extra Lives in the Shop with coins!";
      } else {
        d.overlayEyebrow.textContent = `ALL LIVES LOST // ${sectorLabel}`;
        d.overlayTitle.textContent = "GAME OVER — OUT OF LIVES";
        d.overlayMessage.textContent =
          "Guards took all 3 lives. Restart to try again, or earn Extra Lives from Daily Rewards & the Shop!";
      }
      d.overlayStats.hidden = false;
      d.overlayScore.textContent = this.scoreSystem.formatScore();
      d.overlayTime.textContent = this.timer.formatTime();
      d.overlayBest.textContent = this.scoreSystem.formatScore(this.scoreSystem.highScore);
      d.btnPrimaryAction.textContent = "RESTART LEVEL";
    } else if (state === GAME_STATES.LEVEL_COMPLETE) {
      d.overlayCard.classList.add("is-success");
      d.overlayEyebrow.textContent = `${sectorLabel} // ESCAPE COMPLETE`;
      d.overlayTitle.textContent = "LEVEL COMPLETE";
      d.overlayMessage.textContent =
        "All intel secured and extraction confirmed through the exit door.";
      const nextDef = this.levels.definitions[this.levels.currentIndex + 1];
      if (nextDef) {
        d.overlayUnlockBanner.textContent = `LEVEL ${nextDef.id} UNLOCKED: ${nextDef.code} — ${nextDef.name}`;
        d.overlayUnlockBanner.hidden = false;
      }
      d.overlayStats.hidden = false;
      d.overlayScore.textContent = this.scoreSystem.formatScore();
      d.overlayTime.textContent = this.timer.formatTime();
      d.overlayBest.textContent = this.scoreSystem.formatScore(this.scoreSystem.highScore);
      d.overlayBreakdown.hidden = false;
      d.breakIntel.textContent = `+${b.intelScore}`;
      if (d.breakBonusRow && d.breakBonus) {
        const showBonus = this.levels.bonusItems.length > 0 || b.bonusReward > 0;
        d.breakBonusRow.hidden = !showBonus;
        d.breakBonus.textContent = `+${b.bonusReward}`;
      }
      d.breakClear.textContent = `+${b.clearBonus}`;
      d.breakTime.textContent = `+${b.timeBonus}`;
      d.breakStealth.textContent = `+${b.stealthBonus}`;
      if (d.breakTotal) {
        d.breakTotal.textContent = `+${b.totalSectorScore ?? (b.intelScore + b.bonusReward + b.clearBonus + b.timeBonus + b.stealthBonus)}`;
      }
      if (d.breakRank) {
        d.breakRank.textContent = `RANK ${b.rank || "C"}`;
      }
      d.btnPrimaryAction.textContent = "NEXT LEVEL";
      d.btnSecondaryAction.hidden = false;
      d.btnSecondaryAction.textContent = "RESTART";
    } else if (state === GAME_STATES.VICTORY) {
      d.overlayCard.classList.add("is-success", "is-victory");
      this.scoreSystem.markCampaignCompleted();
      this.scoreSystem.saveHighScore();
      d.overlayEyebrow.textContent = `${sectorLabel} // FINAL MISSION COMPLETE`;
      d.overlayTitle.textContent = "OPERATION COMPLETE — VICTORY";
      d.overlayMessage.textContent =
        "All final objectives secured and extraction confirmed. Your score, unlocked levels, and achievements have been saved.";
      d.overlayUnlockBanner.textContent = `CAMPAIGN COMPLETE — ALL ${this.levels.totalLevels} SECTORS UNLOCKED & SAVED`;
      d.overlayUnlockBanner.hidden = false;
      d.overlayStats.hidden = false;
      d.overlayScore.textContent = this.scoreSystem.formatScore();
      d.overlayTime.textContent = this.timer.formatTime();
      d.overlayBest.textContent = this.scoreSystem.formatScore(this.scoreSystem.highScore);
      d.overlayBreakdown.hidden = false;
      d.breakIntel.textContent = `+${b.intelScore}`;
      if (d.breakBonusRow && d.breakBonus) {
        const showBonus = this.levels.bonusItems.length > 0 || b.bonusReward > 0;
        d.breakBonusRow.hidden = !showBonus;
        d.breakBonus.textContent = `+${b.bonusReward}`;
      }
      d.breakClear.textContent = `+${b.clearBonus}`;
      d.breakTime.textContent = `+${b.timeBonus}`;
      d.breakStealth.textContent = `+${b.stealthBonus}`;
      if (d.breakTotal) {
        d.breakTotal.textContent = `+${b.totalSectorScore ?? (b.intelScore + b.bonusReward + b.clearBonus + b.timeBonus + b.stealthBonus)}`;
      }
      if (d.breakRank) {
        d.breakRank.textContent = `RANK ${b.rank || "C"}`;
      }
      if (d.overlayAchievements) {
        const achievements = this.scoreSystem.evaluateVictoryAchievements({
          totalLevels: this.levels.totalLevels,
          elapsedSeconds: this.timer.elapsed,
          parTime: this.levels.current.parTime,
          bonusStats: {
            collected: this.levels.collectedBonusCount(),
            total: this.levels.bonusItems.length
          },
          rank: b.rank || "C"
        });
        d.overlayAchievements.innerHTML = achievements
          .map(
            (a) =>
              `<div class="achievement-chip${a.unlocked ? " is-unlocked" : ""}">` +
              `<span class="achievement-chip-title">${a.unlocked ? "★ " : ""}${a.title}</span>` +
              `<span class="achievement-chip-desc">${a.desc}</span>` +
              `</div>`
          )
          .join("");
        d.overlayAchievements.hidden = false;
      }
      d.btnPrimaryAction.textContent = "PLAY AGAIN";
      d.btnSecondaryAction.hidden = false;
      d.btnSecondaryAction.textContent = "REPLAY LEVEL 6";
      if (d.btnOverlayFinish) {
        d.btnOverlayFinish.hidden = false;
      }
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
