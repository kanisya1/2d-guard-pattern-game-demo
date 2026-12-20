# Guard Pattern: Stealth G0329

A 2D tactical stealth browser game built with vanilla HTML5 Canvas, CSS, and JavaScript. No build step or external dependencies required.

## Features

- **6 Progressive Sectors** with escalating patrol patterns, security mechanics, and distinct themes:
  1. **Sector 01 — Entry Corridor**: Waypoint patrol basics, cover zones, and intel extraction.
  2. **Sector 02 — Vault Complex**: Pushable crates, stealth lockers, moving barriers, and hackable consoles.
  3. **Sector 03 — Core Citadel**: Timed laser security grids, linked switches, and key-gated doors.
  4. **Sector 04 — Omega Sanctum**: Multi-wing infiltration combining keys, lasers, switches, and moving barriers.
  5. **Sector 05 — Apex Core**: Advanced radio-linked guard AI, 5 moving obstacles, and 5 bonus objectives.
  6. **Sector 06 — Citadel Nexus**: 8-room final facility (`1440×800`) with a custom obsidian-crimson atmosphere, 6 advanced guards, 4 locked doors, 4 switch-linked laser barriers, 4 moving barriers/drones, 8 hiding locations, and helipad extraction.
- **Advanced Guard AI**: Occluded vision cones, suspicion/investigation states, obstacle & guard avoidance, patrol-pause sweeping, and tactical radio alerts in Sectors 05–06.
- **Scoring, Rewards & Final Victory Screen**: Score breakdown (Intel & Hacks, Bonus Objectives Reward, Escape Clear Bonus, Speed Time Bonus, Ghost Stealth Bonus), **Rank S/A/B/C**, 5 unlockable achievements, and `localStorage` persistence for high score, cleared sectors, unlocked levels, claimed bonuses, and achievements.
- **Responsive & Accessible**: Scales cleanly for desktop and mobile with optional on-screen touch controls (`AUTO` / `ALWAYS ON` / `OFF`).
- **Procedural Web Audio**: Toggleable background music with volume slider and sound effects (`BGM` / `SFX`).

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | `WASD` / `Arrow Keys` | D-Pad |
| Crouch / Sneak | `Shift` / `C` | `CROUCH` |
| Interact (Lockers, Terminals, Switches) | `E` | `INTERACT` |
| Pause / Resume | `P` / `Space` | `PAUSE` |
| Restart Sector | `R` | HUD `RESET` |
| Toggle Music | `B` | HUD `BGM` |
| Toggle SFX | `M` | HUD `SFX` |
| Main Menu | `Esc` | HUD `MENU` |

## Running Locally

Open `index.html` directly in any modern web browser, or serve the folder over HTTP:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.
