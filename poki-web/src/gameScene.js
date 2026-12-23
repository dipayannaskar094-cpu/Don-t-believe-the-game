(function (root) {
  'use strict';

  function hexToInt(hex) {
    return parseInt(String(hex || '#FFFFFF').replace('#', ''), 16);
  }

  const EYE_SPOTS = [
    { x: 170, y: 118 },
    { x: 510, y: 92 },
    { x: 830, y: 130 },
  ];
  const EYE_SIDE_OFFSETS = [-10, 10];
  const BOSS_EYE_OFFSETS = [-68, 68];

  class GameScene extends Phaser.Scene {
    constructor() {
      super({ key: 'GameScene' });
      this.sim = null;
      this.active = false;
      this.paused = false;
      this.gfx = null;
      this.bgGfx = null;
      this.uiLabels = [];
      this.calloutTexts = [];
      this.bossTitleText = null;
      this.keys = null;
      this.touchInput = { left: false, right: false, jumpHeld: false, jumpJustPressed: false };
      this.lastKeyJump = false;
      this.onHudUpdate = null;
      this.onFrameTick = null;
      this._lastLevelKey = null;
    }

    init(data) {
      this.sim = data.sim;
      this.onHudUpdate = data.onHudUpdate || null;
      this.onFrameTick = data.onFrameTick || null;
    }

    create() {
      const { ARENA_WIDTH, ARENA_HEIGHT } = root.DTTG;
      this.bgGfx = this.add.graphics();
      this.gfx = this.add.graphics();

      this.bossTitleText = this.add
        .text(ARENA_WIDTH * 0.5, 227, '', {
          fontFamily: '"Silkscreen", monospace',
          fontSize: '20px',
          color: '#FF5E57',
          align: 'center',
        })
        .setOrigin(0.5)
        .setAlpha(0.38)
        .setVisible(false);

      // Pool 6 floating comic callout text objects
      this.calloutTexts = [];
      for (let i = 0; i < 6; i++) {
        const t = this.add
          .text(0, 0, '', {
            fontFamily: '"Silkscreen", monospace',
            fontSize: '15px',
            color: '#FFFFFF',
            stroke: '#0D0A14',
            strokeThickness: 4,
            align: 'center',
          })
          .setOrigin(0.5)
          .setVisible(false);
        this.calloutTexts.push(t);
      }

      // Keyboard input (do not preventDefault on browser shortcuts when outside gameplay)
      this.keys = this.input.keyboard.addKeys({
        left: Phaser.Input.Keyboard.KeyCodes.LEFT,
        right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        up: Phaser.Input.Keyboard.KeyCodes.UP,
        a: Phaser.Input.Keyboard.KeyCodes.A,
        d: Phaser.Input.Keyboard.KeyCodes.D,
        w: Phaser.Input.Keyboard.KeyCodes.W,
        space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      });

      this._rebuildStaticLabels();
      this.renderFrame();

      this.scale.on('resize', () => {
        if (this.sim) this.renderFrame();
      });

      // Keep camera centered neatly at 1000x540
      this.cameras.main.setViewport(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      this.cameras.main.setBackgroundColor('#120F1A');
    }

    setTouchLeft(pressed) {
      this.touchInput.left = Boolean(pressed);
    }

    setTouchRight(pressed) {
      this.touchInput.right = Boolean(pressed);
    }

    setTouchJump(pressed) {
      if (pressed && !this.touchInput.jumpHeld) {
        this.touchInput.jumpJustPressed = true;
      }
      this.touchInput.jumpHeld = Boolean(pressed);
    }

    clearInput() {
      this.touchInput.left = false;
      this.touchInput.right = false;
      this.touchInput.jumpHeld = false;
      this.touchInput.jumpJustPressed = false;
      this.lastKeyJump = false;
    }

    forceRebuildLabels() {
      if (this.sim && this.add) {
        this._rebuildStaticLabels();
        this.renderFrame();
      }
    }

    setSimulationState(isPlaying, isPaused) {
      this.active = Boolean(isPlaying);
      this.paused = Boolean(isPaused);
      if (!this.active || this.paused) {
        this.clearInput();
      }
      if (this.sim && this.add) {
        if (this._lastLevelRef !== this.sim.level) {
          this._rebuildStaticLabels();
        }
        this.renderFrame();
      }
    }

    _clearStaticLabels() {
      for (let i = 0; i < this.uiLabels.length; i++) {
        this.uiLabels[i].destroy();
      }
      this.uiLabels.length = 0;
    }

    _rebuildStaticLabels() {
      if (!this.sim || !this.add) return;
      const lvl = this.sim.level;
      const key = `${lvl.number}:${this.sim.frameTick === 1 ? 'a' : 'b'}`;
      this._clearStaticLabels();

      // Signs
      for (let i = 0; i < lvl.signs.length; i++) {
        const s = lvl.signs[i];
        const t = this.add
          .text(s.x, s.y + 7, s.text, {
            fontFamily: '"Silkscreen", monospace',
            fontSize: '10px',
            color: '#FFF5E4',
            align: 'center',
          })
          .setOrigin(0.5);
        this.uiLabels.push(t);
      }

      // Gravity switch symbols
      for (let i = 0; i < this.sim.triggers.length; i++) {
        const d = this.sim.triggers[i].def;
        if (d.kind === 'GRAVITY_SWITCH') {
          const t = this.add
            .text(d.x + d.w * 0.5, d.y + d.h * 0.5, '⇅', {
              fontFamily: 'sans-serif',
              fontSize: '20px',
              fontStyle: 'bold',
              color: '#D6B4FC',
              align: 'center',
            })
            .setOrigin(0.5)
            .setAlpha(0.85);
          this.uiLabels.push(t);
        }
      }

      // Platform safe labels & checkpoint troll labels attached dynamically
      this._platformLabelMap = {};
      for (let i = 0; i < this.sim.platforms.length; i++) {
        const pl = this.sim.platforms[i];
        if (pl.def.safeLabel) {
          const t = this.add
            .text(pl.x + pl.w * 0.5, pl.y + pl.h * 0.54, pl.def.safeLabel, {
              fontFamily: '"Silkscreen", monospace',
              fontSize: '11px',
              color: '#FFFFFF',
              align: 'center',
            })
            .setOrigin(0.5);
          this.uiLabels.push(t);
          this._platformLabelMap[pl.def.id] = t;
        }
      }

      this._checkpointLabelMap = {};
      for (let i = 0; i < this.sim.checkpoints.length; i++) {
        const cp = this.sim.checkpoints[i];
        const t = this.add
          .text(cp.def.x + 10, cp.def.y - 60, 'NOPE', {
            fontFamily: '"Silkscreen", monospace',
            fontSize: '11px',
            color: this.sim.world.palette.danger,
            stroke: '#0D0A14',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setVisible(false);
        this.uiLabels.push(t);
        this._checkpointLabelMap[cp.def.id] = t;
      }

      this._lastLevelKey = key;
      this._lastLevelRef = lvl;
      if (this.bossTitleText) {
        const isBoss = lvl.bossKind !== 'NONE';
        this.bossTitleText.setVisible(isBoss);
        if (isBoss) {
          this.bossTitleText.setText(this.sim.world.bossName);
          this.bossTitleText.setColor(this.sim.world.palette.danger);
        }
      }
    }

    update(_time, deltaMs) {
      if (!this.sim) return;

      if (this.active && !this.paused) {
        const k = this.keys;
        const left = Boolean(this.touchInput.left || k.left.isDown || k.a.isDown);
        const right = Boolean(this.touchInput.right || k.right.isDown || k.d.isDown);
        const keyJump = Boolean(k.space.isDown || k.up.isDown || k.w.isDown);
        const jumpHeld = Boolean(this.touchInput.jumpHeld || keyJump);
        const jumpJustPressed = Boolean(
          this.touchInput.jumpJustPressed || (keyJump && !this.lastKeyJump)
        );
        this.touchInput.jumpJustPressed = false;
        this.lastKeyJump = keyJump;

        const dt = Math.min(0.033, Math.max(0.001, (deltaMs || 16.67) / 1000));
        this.sim.step(dt, { left, right, jumpHeld, jumpJustPressed });

        if (this.onFrameTick) this.onFrameTick();
        if (this.onHudUpdate && this.sim.frameTick % 4 === 0) {
          this.onHudUpdate(this.sim.bossProgress, this.sim.controlsCurrentlyInverted);
        }
      }

      this.renderFrame();
    }

    renderFrame() {
      if (!this.sim || !this.gfx || !this.bgGfx) return;
      const { ARENA_WIDTH, ARENA_HEIGHT, PLAYER_WIDTH, PLAYER_HEIGHT } = root.DTTG;
      const sim = this.sim;
      const pal = sim.world.palette;
      const bg = this.bgGfx;
      const g = this.gfx;

      bg.clear();
      g.clear();

      // World vertical gradient backdrop
      const topInt = hexToInt(pal.bgTop);
      const botInt = hexToInt(pal.bgBottom);
      const gridInt = hexToInt(pal.grid);
      const accentInt = hexToInt(pal.accent);
      const dangerInt = hexToInt(pal.danger);
      const fillInt = hexToInt(pal.platformFill);
      const capInt = hexToInt(pal.platformTop);
      const edgeInt = hexToInt(pal.platformEdge);
      const playerInt = hexToInt(pal.player);
      const doorInt = hexToInt(pal.doorGlow);
      const darkInk = 0x16111f;

      bg.fillGradientStyle(topInt, topInt, botInt, botInt, 1);
      bg.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

      // Grid lines (50px)
      bg.lineStyle(2, gridInt, 0.42);
      for (let gx = 50; gx < ARENA_WIDTH; gx += 50) {
        bg.lineBetween(gx, 0, gx, ARENA_HEIGHT);
      }
      for (let gy = 50; gy < ARENA_HEIGHT; gy += 50) {
        bg.lineBetween(0, gy, ARENA_WIDTH, gy);
      }

      // Deterministic screen shake
      const shakeX =
        sim.shakeTimer > 0 ? Math.sin(sim.time * 97) * sim.shakeIntensity : 0;
      const shakeY =
        sim.shakeTimer > 0 ? Math.cos(sim.time * 83) * sim.shakeIntensity : 0;
      this.cameras.main.setScroll(-shakeX, -shakeY);

      const px = sim.player.x + sim.player.w * 0.5;
      const py = sim.player.y + sim.player.h * 0.5;

      // Background watching eyes
      for (let i = 0; i < EYE_SPOTS.length; i++) {
        const spot = EYE_SPOTS[i];
        const blink = Math.sin(sim.time * 1.1 + i * 2.4) > 0.96;
        if (!blink) {
          const dx = ((px - spot.x) / ARENA_WIDTH) * 4.5;
          const dy = ((py - spot.y) / ARENA_HEIGHT) * 3.5;
          for (let s = 0; s < EYE_SIDE_OFFSETS.length; s++) {
            const side = EYE_SIDE_OFFSETS[s];
            bg.fillStyle(accentInt, 0.16);
            bg.fillEllipse(spot.x + side, spot.y, 12, 8);
            bg.fillStyle(botInt, 0.95);
            bg.fillCircle(spot.x + side + dx, spot.y + dy, 2.6);
          }
        }
      }

      // Giant boss eyes
      if (sim.level.bossKind !== 'NONE') {
        const bx = ARENA_WIDTH * 0.5;
        const by = 165 + Math.sin(sim.time * 2.2) * 8;
        const dx = ((px - bx) / ARENA_WIDTH) * 18;
        const dy = ((py - by) / ARENA_HEIGHT) * 12;
        for (let i = 0; i < BOSS_EYE_OFFSETS.length; i++) {
          const side = BOSS_EYE_OFFSETS[i];
          bg.fillStyle(dangerInt, 0.22);
          bg.fillRoundedRect(bx + side - 34, by - 20, 68, 38, 12);
          bg.fillStyle(dangerInt, 0.72);
          bg.fillCircle(bx + side + dx, by + dy, 10);
        }
        if (this.bossTitleText) {
          this.bossTitleText.setPosition(bx, by + 62);
        }
      }

      // Drifting ambient motes
      bg.fillStyle(accentInt, 0.14);
      for (let i = 0; i < 10; i++) {
        const mx = (i * 107 + sim.time * (12 + (i & 3) * 4)) % ARENA_WIDTH;
        const my = (i * 59 + Math.sin(sim.time * 0.7 + i) * 26 + ARENA_HEIGHT) % ARENA_HEIGHT;
        bg.fillRect(mx, my, 4, 4);
      }

      // Triggers
      for (let i = 0; i < sim.triggers.length; i++) {
        const d = sim.triggers[i].def;
        if (d.kind === 'GRAVITY_SWITCH') {
          const pulse = 0.45 + Math.abs(Math.sin(sim.time * 4)) * 0.35;
          g.fillStyle(0xa55eea, pulse * 0.22);
          g.fillRect(d.x, d.y, d.w, d.h);
          g.lineStyle(2, 0xa55eea, pulse * 0.6);
          g.strokeRect(d.x, d.y, d.w, d.h);
        } else if (d.kind === 'TELEPORT_TRAP') {
          const cx = d.x + d.w * 0.5;
          const cy = d.y + d.h * 0.5;
          const r = 20 + Math.sin(sim.time * 6) * 3;
          g.fillStyle(0x00d2d3, 0.22);
          g.fillCircle(cx, cy, r);
          g.lineStyle(3, 0x00d2d3, 0.95);
          g.strokeCircle(cx, cy, r * 0.68);
        }
      }

      // Signs
      for (let i = 0; i < sim.level.signs.length; i++) {
        const s = sim.level.signs[i];
        g.fillStyle(fillInt, 0.9);
        g.fillRect(s.x - 3, s.y + 18, 6, 26);
        g.fillStyle(s.isLie ? 0x3e242b : 0x23322d, 1);
        g.fillRoundedRect(s.x - 56, s.y - 6, 112, 26, 6);
        g.lineStyle(2, s.isLie ? accentInt : doorInt, 0.7);
        g.strokeRoundedRect(s.x - 56, s.y - 6, 112, 26, 6);
      }

      // Platforms
      for (let i = 0; i < sim.platforms.length; i++) {
        const pl = sim.platforms[i];
        if (pl.alpha <= 0.03) {
          if (this._platformLabelMap && this._platformLabelMap[pl.def.id]) {
            this._platformLabelMap[pl.def.id].setVisible(false);
          }
          continue;
        }
        const left = pl.x + pl.shakeOffset;
        const top = pl.y;
        const isRot = pl.def.kind === 'ROTATING' && Math.abs(pl.angleDeg) > 0.2;

        let baseFill = fillInt;
        if (pl.def.kind === 'FAKE_SAFE_ZONE') baseFill = 0x194b3e;
        else if (pl.def.kind === 'DISAPPEARING') baseFill = 0x3b2b54;
        else if (pl.def.kind === 'MEMORY_TILE') baseFill = 0x1d4942;

        let capColor = capInt;
        if (pl.def.kind === 'FAKE_SAFE_ZONE') capColor = 0x1dd1a1;
        else if (pl.def.kind === 'INVISIBLE') capColor = accentInt;
        else if (pl.def.kind === 'FALLING') capColor = 0xfeca57;
        else if (pl.def.kind === 'DISAPPEARING') capColor = 0xa55eea;
        else if (pl.def.kind === 'MEMORY_TILE') capColor = 0x1dd1a1;

        if (isRot) {
          g.save();
          const cx = left + pl.w * 0.5;
          const cy = top + pl.h * 0.5;
          g.translateCanvas(cx, cy);
          g.rotateCanvas((pl.angleDeg * Math.PI) / 180);
          this._drawPlatformBody(g, -pl.w * 0.5, -pl.h * 0.5, pl, baseFill, capColor, edgeInt, dangerInt);
          g.restore();
        } else {
          this._drawPlatformBody(g, left, top, pl, baseFill, capColor, edgeInt, dangerInt);
        }

        if (this._platformLabelMap && this._platformLabelMap[pl.def.id]) {
          const lbl = this._platformLabelMap[pl.def.id];
          lbl.setVisible(true);
          lbl.setAlpha(pl.alpha);
          lbl.setPosition(left + pl.w * 0.5, top + pl.h * 0.58);
        }
      }

      // Checkpoints
      for (let i = 0; i < sim.checkpoints.length; i++) {
        const cp = sim.checkpoints[i];
        const x = cp.def.x;
        const y = cp.def.y;
        g.fillStyle(0xdad3e8, 1);
        g.fillRect(x - 3, y - 52, 6, 52);
        g.fillStyle(capInt, 1);
        g.fillRoundedRect(x - 10, y - 6, 20, 6, 3);
        const flagColor = cp.trolled ? dangerInt : cp.activated ? doorInt : 0xfeca57;
        const wave = Math.sin(sim.time * 6) * 3;
        g.fillStyle(flagColor, 1);
        g.fillTriangle(x + 3, y - 52, x + 34, y - 42 + wave, x + 3, y - 28);
        if (this._checkpointLabelMap && this._checkpointLabelMap[cp.def.id]) {
          this._checkpointLabelMap[cp.def.id].setVisible(cp.trolled);
        }
      }

      // Doors
      const glowAlpha = 0.24 + Math.abs(Math.sin(sim.time * 3)) * 0.16;
      for (let i = 0; i < sim.doors.length; i++) {
        const door = sim.doors[i];
        if (door.disappeared) continue;
        const d = door.def;
        const wiggle = door.laughTimer > 0 ? Math.sin(sim.time * 42) * 5 : 0;
        const x = door.x + wiggle;
        const y = door.y;

        g.fillStyle(doorInt, glowAlpha);
        g.fillEllipse(x + d.w * 0.5, y + d.h * 0.5, d.w + 24, d.h + 18);
        g.fillStyle(0x15111e, 1);
        g.fillRoundedRect(x - 4, y - 4, d.w + 8, d.h + 4, 14);
        if (door.openProgress > 0) {
          g.fillStyle(0xffffff, 1);
        } else {
          g.fillStyle(doorInt, 0.92);
        }
        g.fillRoundedRect(x + 2, y + 3, d.w - 4, d.h - 3, 10);
        g.fillStyle(darkInk, 1);
        g.fillCircle(x + d.w - 11, y + d.h * 0.56, 4);

        if (d.kind === 'FAKE_RUNAWAY' && door.laughTimer > 0) {
          g.lineStyle(4, 0xfff5e4, 1);
          g.lineBetween(x + 12, y + d.h, x + 6, y + d.h + 12);
          g.lineBetween(x + d.w - 12, y + d.h, x + d.w - 6, y + d.h + 12);
        }
      }

      // Spikes
      for (let i = 0; i < sim.spikes.length; i++) {
        const s = sim.spikes[i];
        if (s.alpha <= 0.04 || s.progress <= 0.05) continue;
        const d = s.def;
        const count = Math.max(1, Math.floor(d.w / 18));
        const toothW = d.w / count;
        const toothH = d.h * s.progress;
        g.fillStyle(dangerInt, s.alpha);
        g.lineStyle(2, darkInk, s.alpha);
        for (let t = 0; t < count; t++) {
          const sx = s.x + t * toothW;
          let x1, y1, x2, y2, x3, y3;
          if (d.direction === 'UP') {
            x1 = sx; y1 = s.y + d.h;
            x2 = sx + toothW * 0.5; y2 = s.y + d.h - toothH;
            x3 = sx + toothW; y3 = s.y + d.h;
          } else if (d.direction === 'DOWN') {
            x1 = sx; y1 = s.y;
            x2 = sx + toothW * 0.5; y2 = s.y + toothH;
            x3 = sx + toothW; y3 = s.y;
          } else if (d.direction === 'LEFT') {
            x1 = sx + d.w; y1 = s.y;
            x2 = sx + d.w - toothH; y2 = s.y + d.h * 0.5;
            x3 = sx + d.w; y3 = s.y + d.h;
          } else {
            x1 = sx; y1 = s.y;
            x2 = sx + toothH; y2 = s.y + d.h * 0.5;
            x3 = sx; y3 = s.y + d.h;
          }
          g.fillTriangle(x1, y1, x2, y2, x3, y3);
          g.strokeTriangle(x1, y1, x2, y2, x3, y3);
        }
      }

      // Moving hazard wall
      if (sim.movingWallX > -55) {
        const wx = sim.movingWallX;
        g.fillStyle(0x2b1318, 1);
        g.fillRect(wx - 24, 0, 60, ARENA_HEIGHT);
        g.lineStyle(7, dangerInt, 1);
        for (let wy = -20; wy < ARENA_HEIGHT + 20; wy += 34) {
          g.lineBetween(wx + 4, wy, wx + 36, wy + 22);
        }
        g.lineStyle(4, dangerInt, 1);
        g.lineBetween(wx + 36, 0, wx + 36, ARENA_HEIGHT);
      }

      // Ghost clone
      if (sim.ghostPos && sim.ghostActive) {
        const gp = sim.ghostPos;
        g.fillStyle(0xff6b9d, 0.52);
        g.fillRoundedRect(gp.x, gp.y, PLAYER_WIDTH, PLAYER_HEIGHT, 7);
        g.lineStyle(2, 0xff6b9d, 1);
        g.strokeRoundedRect(gp.x, gp.y, PLAYER_WIDTH, PLAYER_HEIGHT, 7);
        const eyeOff = gp.facingRight ? 4 : -4;
        g.fillStyle(0xffffff, 1);
        g.fillCircle(gp.x + 9 + eyeOff, gp.y + 12, 3.2);
        g.fillCircle(gp.x + 19 + eyeOff, gp.y + 12, 3.2);
      }

      // Player ("Pip")
      this._drawPlayer(g, sim.player, playerInt, darkInk);

      // Particles
      for (let i = 0; i < sim.particles.length; i++) {
        const pt = sim.particles[i];
        const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        g.fillStyle(hexToInt(pt.color), alpha);
        g.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }

      // Floating callout text pool
      for (let i = 0; i < this.calloutTexts.length; i++) {
        const txtObj = this.calloutTexts[i];
        if (i < sim.callouts.length) {
          const c = sim.callouts[i];
          const alpha = Math.max(0, Math.min(1, c.life / c.maxLife));
          txtObj.setText(c.text);
          txtObj.setColor(c.color);
          txtObj.setPosition(c.x, c.y);
          txtObj.setAlpha(alpha);
          txtObj.setVisible(true);
        } else {
          txtObj.setVisible(false);
        }
      }

      // Glitch scanlines
      if (sim.glitchTimer > 0 || sim.controlsCurrentlyInverted) {
        const scanAlpha = sim.glitchTimer > 0 ? 0.24 : 0.08;
        g.fillStyle(dangerInt, scanAlpha);
        for (let i = 0; i < 10; i++) {
          const y = (i * 54 + sim.time * 220) % ARENA_HEIGHT;
          g.fillRect(0, y, ARENA_WIDTH, 4);
        }
      }

      // Full-arena flash
      if (sim.flashAlpha > 0) {
        g.fillStyle(hexToInt(sim.flashColor), sim.flashAlpha);
        g.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
      }

      // Crisp arena border
      g.lineStyle(3, accentInt, 0.28);
      g.strokeRect(1.5, 1.5, ARENA_WIDTH - 3, ARENA_HEIGHT - 3);
    }

    _drawPlatformBody(g, left, top, pl, baseFill, capColor, edgeInt, dangerInt) {
      const a = pl.alpha;
      g.fillStyle(0x000000, 0.26 * a);
      g.fillRect(left + 4, top + 5, pl.w, pl.h);
      g.fillStyle(baseFill, a);
      g.fillRoundedRect(left, top, pl.w, pl.h, 6);
      g.fillStyle(capColor, pl.def.kind === 'INVISIBLE' ? a * 0.65 : a);
      g.fillRoundedRect(left, top, pl.w, Math.min(9, pl.h), 5);
      g.lineStyle(2.5, edgeInt, a);
      g.strokeRoundedRect(left, top, pl.w, pl.h, 6);

      if (
        pl.triggered &&
        (pl.def.kind === 'FAKE_GROUND' ||
          pl.def.kind === 'FALLING' ||
          pl.def.kind === 'FAKE_SAFE_ZONE')
      ) {
        g.lineStyle(2.5, dangerInt, a);
        g.beginPath();
        g.moveTo(left + pl.w * 0.28, top);
        g.lineTo(left + pl.w * 0.36, top + pl.h * 0.48);
        g.lineTo(left + pl.w * 0.26, top + pl.h);
        g.moveTo(left + pl.w * 0.68, top);
        g.lineTo(left + pl.w * 0.6, top + pl.h * 0.56);
        g.lineTo(left + pl.w * 0.72, top + pl.h);
        g.strokePath();
      }
    }

    _drawPlayer(g, p, playerInt, darkInk) {
      const cx = p.x + p.w * 0.5;
      const cy = p.y + p.h * 0.5;
      const hw = p.w * 0.5;
      const hh = p.h * 0.5;

      g.save();
      g.translateCanvas(cx, cy);
      if (!p.alive) {
        g.rotateCanvas((p.deathRotation * Math.PI) / 180);
      } else {
        g.scaleCanvas(p.scaleX, p.gravityInverted ? -p.scaleY : p.scaleY);
      }

      if (p.alive && Math.abs(p.vx) > 20) {
        const legSwing = Math.sin(p.runCycle) * 5;
        g.fillStyle(darkInk, 1);
        g.fillRoundedRect(-hw + 3, hh - 4 + legSwing * 0.5, 7, 7, 3);
        g.fillRoundedRect(hw - 10, hh - 4 - legSwing * 0.5, 7, 7, 3);
      }

      // Body
      g.fillStyle(playerInt, 1);
      g.fillRoundedRect(-hw, -hh, p.w, p.h, 7);
      // Top glossy highlight
      g.fillStyle(0xffffff, 0.24);
      g.fillRect(-hw + 4, -hh + 3, p.w - 8, 6);
      // Thick comic outline
      g.lineStyle(2.5, darkInk, 1);
      g.strokeRoundedRect(-hw, -hh, p.w, p.h, 7);

      const lookX = p.facingRight ? 3.5 : -3.5;
      const eyeY = -3;

      if (!p.alive) {
        g.lineStyle(2.5, darkInk, 1);
        const xs = [-6, 6];
        for (let i = 0; i < xs.length; i++) {
          const ex = xs[i];
          g.lineBetween(ex - 3, eyeY - 3, ex + 3, eyeY + 3);
          g.lineBetween(ex + 3, eyeY - 3, ex - 3, eyeY + 3);
        }
      } else if (p.isBlinking) {
        g.lineStyle(2.4, darkInk, 1);
        g.lineBetween(-9 + lookX, eyeY, -3 + lookX, eyeY);
        g.lineBetween(3 + lookX, eyeY, 9 + lookX, eyeY);
      } else {
        const eyeR = p.isPanicking ? 4.6 : 3.8;
        const pupilR = p.isPanicking ? 1.6 : 2.0;
        g.fillStyle(0xffffff, 1);
        g.fillCircle(-5.5 + lookX, eyeY, eyeR);
        g.fillCircle(5.5 + lookX, eyeY, eyeR);
        g.fillStyle(darkInk, 1);
        g.fillCircle(-5.0 + lookX * 1.15, eyeY, pupilR);
        g.fillCircle(6.0 + lookX * 1.15, eyeY, pupilR);
      }

      if (p.alive) {
        if (p.isPanicking) {
          g.fillStyle(darkInk, 1);
          g.fillEllipse(lookX, 8, 7, 6);
          g.fillStyle(0x48dbfb, 1);
          g.fillEllipse(hw - 0.5, -hh + 5, 5, 8);
        } else {
          g.lineStyle(2.3, darkInk, 1);
          g.lineBetween(-4 + lookX, 7, 4 + lookX, 7);
        }
      }

      g.restore();
    }
  }

  root.DTTG = root.DTTG || {};
  root.DTTG.GameScene = GameScene;
})(typeof window !== 'undefined' ? window : globalThis);
