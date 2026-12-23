# Don't Trust The Game — HTML5 / Poki Web Edition

A complete browser-playable **Phaser 3 + HTML5 + CSS3 + Web Audio API** conversion of the Android game **Don't Trust The Game**, prepared for **Poki** submission.

> Your existing Android project and APK remain completely untouched in the parent workspace.

## Features Included

- **100 Playable Levels** across **10 Unique Worlds** (Levels 1–20 handcrafted, Levels 21–100 faithfully ported from the Android generator)
- **10 Boss Encounters** (`THE FLOOR`, `THE DOOR`, `THE INVISIBLE KING`, `GRAVITY MASTER`, `THE MEMORY`, `THE CHECKPOINT`, `THE CLONE`, `THE WORLD`, `THE TROLL MASTER`, `THE GAME ITSELF`)
- **All Traps & Mechanics**: Fake ground, disappearing & cyclic platforms, falling platforms, invisible ledges, moving & rotating platforms, fake safe zones, shrinking/shifting geometry, memory flash tiles, pop/slide/delayed spikes, closing hazard wall, teleport traps, gravity flip zones (with World 4 exit gravity fix), clone echo enemy, runaway/spike/laugh/teleport fake doors, real & fake checkpoints, and control inversion zones
- **Death Troll System & Troll Log**: Milestones, random roast pool, rare secret messages, unlock gallery
- **Hints & Coin System**: Starts with **10 coins**; each level hint costs **1 coin** (re-reading unlocked hints is free), and watching a rewarded ad grants **+5 coins** when coins run low
- **Customizable Touch Controls**: Accessible directly from the **Main Menu (`CUSTOMIZE`)**, **Gameplay HUD (`⚙`)**, **Settings**, and **Pause** menu — drag `◀`, `▶`, and `JUMP` anywhere, adjust **Size (70%–150%)** and **Opacity (0%–100%)**, and switch between **Visible**, **Invisible (Touch Active)**, and **Off (Hide)**
- **Adaptive Troll AI**: Tracks player habits (`Cautious Waiter`, `Bunny Hopper`, `Speed Rusher`) and `GAME IQ %`
- **Procedural 8-bit Web Audio**: Zero external audio files — synthesized SFX + looping chiptune melody, auto-unlocked on first gesture and muted automatically during Poki ad breaks
- **Persistent Saves**: Automatic `localStorage` save/progress system with reset & unlock-all toggles
- **Official Poki SDK v2 Wrapper** (`src/poki.js`): `init`, `gameLoadingFinished`, `gameplayStart`, `gameplayStop`, `commercialBreak`, `rewardedBreak` with safe offline/adblock fallback
- **Controls**:
  - **Desktop**: `Arrow Keys` / `WASD` to move, `Space` / `W` / `Up` to jump, `H` hint, `R` restart, `P` / `Esc` pause, `Enter` / `Space` retry or continue
  - **Mobile Browser**: Responsive, freely customizable multi-touch Left, Right, and Jump buttons
- **Self-Contained Engine**: Phaser 3.80.1 is bundled locally inside `vendor/phaser.min.js`, plus local fonts (`silkscreen.ttf`, `space_grotesk.ttf`) and backdrop/victory artwork.

## Project Structure

```
poki-web/
├── index.html
├── css/style.css
├── vendor/phaser.min.js
├── assets/
│   ├── fonts/ (silkscreen.ttf, space_grotesk.ttf)
│   └── images/ (ic_troll_icon_src.jpg, img_menu_backdrop.jpg, img_victory_banner.jpg)
├── src/
│   ├── poki.js
│   ├── audio.js
│   ├── save.js
│   ├── simulation.js
│   ├── gameScene.js
│   ├── main.js
│   └── data/
│       ├── worlds.js
│       ├── levelsWorld1And2.js
│       ├── levelRegistry.js
│       ├── hints.js
│       └── trollSystem.js
├── tests/test_game.js
└── README.md
```

## 1. Run Locally

Serve the folder over HTTP (do not open via `file://` if testing Poki SDK or fonts strictly):

```bash
# Option A: Python
cd poki-web
python3 -m http.server 8080

# Option B: Node
npx serve poki-web
```

Then open `http://localhost:8080` in Chrome, Firefox, Edge, or Safari.

## 2. Run Automated Tests

```bash
node poki-web/tests/test_game.js
```

## 3. Host Online

Upload the contents of `poki-web-build/` (the clean production folder without `tests/` or `README.md`) to any static host:
- **itch.io**: Create a new HTML5 project, upload a ZIP of `poki-web-build/` with `index.html` at the root, check "This file will be played in the browser", set viewport to `1000 × 540` (or fullscreen).
- **Netlify / Cloudflare Pages**: Drag & drop `poki-web-build/`.
- **GitHub Pages**: Push `poki-web-build/` contents to a dedicated branch/folder and enable Pages.

## 4. Submit to Poki

1. Use the clean upload folder `poki-web-build/` (contains `index.html`, `css/`, `src/`, `vendor/`, `assets/` — zero test files).
2. Zip the **contents** of `poki-web-build/` so `index.html` sits at the root of the ZIP.
3. Log in to **Poki for Developers** (`https://developers.poki.com/`), upload your build, and run the **Poki Inspector / QA Tool** to verify:
   - `PokiSDK.init()` resolves cleanly
   - `PokiSDK.gameLoadingFinished()` fires when the menu renders
   - `PokiSDK.gameplayStart()` / `gameplayStop()` toggle properly on start, pause, death, victory, and menu return
   - Audio mutes cleanly during `commercialBreak()` and `rewardedBreak()`
   - Mobile portrait/landscape touch controls and desktop keyboard inputs work cleanly
4. Replace or remove any optional test flags before publishing live.

## Note on External Script

`index.html` includes the official Poki SDK v2 URL (`https://game-cdn.poki.com/scripts/v2/poki-sdk.js`). When testing offline or with an ad blocker, `src/poki.js` automatically falls back to safe no-op promises so the game stays 100% playable.
