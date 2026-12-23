(function (root) {
  'use strict';

  const worldsMod =
    typeof module !== 'undefined' && module.exports
      ? require('./data/worlds.js')
      : root.DTTG;
  const registryMod =
    typeof module !== 'undefined' && module.exports
      ? require('./data/levelRegistry.js')
      : root.DTTG.LevelRegistry;

  const { ARENA_WIDTH, ARENA_HEIGHT, PLAYER_WIDTH, PLAYER_HEIGHT, LevelWorlds } = worldsMod;

  function clamp(v, minV, maxV) {
    return v < minV ? minV : v > maxV ? maxV : v;
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function defaultAdaptiveProfile() {
    return {
      totalJumps: 0,
      totalWaitSeconds: 0,
      totalRunSeconds: 0,
      rushDeaths: 0,
      hesitationDeaths: 0,
      jumpDeaths: 0,
      adaptationEnabled: true,
    };
  }

  function createRuntimePlatform(def) {
    return {
      def,
      x: def.x,
      y: def.y,
      w: def.w,
      h: def.h,
      triggered: false,
      timer: 0,
      alpha: 1,
      solid: true,
      fallen: false,
      vy: 0,
      shakeOffset: 0,
      angleDeg: 0,
      phase: 0,
    };
  }

  function createRuntimeSpike(def) {
    return {
      def,
      x: def.x,
      y: def.y,
      active: !def.startsHidden,
      triggered: false,
      timer: 0,
      alpha: def.invisibleUntilNear || def.startsHidden ? 0 : 1,
      progress: def.startsHidden ? 0 : 1,
      hiddenAnim: def.startsHidden,
    };
  }

  function createRuntimeDoor(def) {
    return {
      def,
      x: def.x,
      y: def.y,
      triggered: false,
      laughTimer: 0,
      runMovesLeft: def.kind === 'FAKE_RUNAWAY' ? 2 : 0,
      openProgress: 0,
      disappeared: false,
    };
  }

  function createRuntimeCheckpoint(def) {
    return {
      def,
      activated: false,
      trolled: false,
      timer: 0,
    };
  }

  function createRuntimeTrigger(def) {
    return {
      def,
      used: false,
      cooldown: 0,
    };
  }

  class GameSimulation {
    constructor(onEvent) {
      this.onEvent = typeof onEvent === 'function' ? onEvent : function () {};
      this.level = registryMod.getLevel(1);
      this.world = LevelWorlds.forLevel(1);

      this.player = {
        x: 64,
        y: 410,
        vx: 0,
        vy: 0,
        w: PLAYER_WIDTH,
        h: PLAYER_HEIGHT,
        onGround: false,
        facingRight: true,
        gravityInverted: false,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        runCycle: 0,
        scaleX: 1,
        scaleY: 1,
        blinkTimer: 2.1,
        isBlinking: false,
        isPanicking: false,
        alive: true,
        deathTimer: 0,
        deathRotation: 0,
        won: false,
        winTimer: 0,
      };

      this.platforms = [];
      this.spikes = [];
      this.doors = [];
      this.checkpoints = [];
      this.triggers = [];
      this.particles = [];
      this.callouts = [];
      this.ghostHistory = [];
      this.ghostPos = null;
      this.ghostActive = false;

      this.respawnX = 64;
      this.respawnY = 410;

      this.time = 0;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.flashAlpha = 0;
      this.flashColor = '#FFFFFF';
      this.glitchTimer = 0;
      this.movingWallX = -60;
      this.bossProgress = 0;
      this.bossBannerText = null;
      this.controlsCurrentlyInverted = false;

      this.idleTimer = 0;
      this.idleNudgeDone = false;
      this.lastJumpHeld = false;
      this.jumpCountThisLevel = 0;
      this.runTimeThisLevel = 0;
      this.waitTimeThisLevel = 0;
      this.bossEventTimer = 0;
      this.bossTauntShown = false;
      this.adaptiveProfile = defaultAdaptiveProfile();
      this.adaptiveEnabled = true;
      this.deathCause = 'Trap';
      this.frameTick = 0;
    }

    loadLevel(levelDef, profile, enableAdaptive, keepCheckpoint) {
      this.level = levelDef;
      this.world = LevelWorlds.forLevel(levelDef.number);
      // Smooth monotonic difficulty curve: Level 1 (1.0x) -> Level 100 (~1.59x)
      this.diffMult = 1 + (Math.max(1, levelDef.number) - 1) * 0.006;
      if (profile) this.adaptiveProfile = profile;
      if (typeof enableAdaptive === 'boolean') this.adaptiveEnabled = enableAdaptive;

      if (!keepCheckpoint) {
        this.respawnX = levelDef.spawnX;
        this.respawnY = levelDef.spawnY;
        this.bossTauntShown = false;
      }

      this.platforms = levelDef.platforms.map(createRuntimePlatform);
      this.spikes = levelDef.spikes.map(createRuntimeSpike);
      this.doors = levelDef.doors.map(createRuntimeDoor);
      if (!keepCheckpoint) {
        this.checkpoints = levelDef.checkpoints.map(createRuntimeCheckpoint);
      }
      this.triggers = levelDef.triggers.map(createRuntimeTrigger);
      this.particles.length = 0;
      this.callouts.length = 0;
      this.ghostHistory.length = 0;
      this.ghostPos = null;
      this.ghostActive = false;

      const p = this.player;
      p.x = this.respawnX;
      p.y = this.respawnY;
      p.vx = 0;
      p.vy = 0;
      p.w = PLAYER_WIDTH;
      p.h = PLAYER_HEIGHT;
      p.onGround = false;
      p.facingRight = true;
      p.gravityInverted = Boolean(levelDef.startsInvertedGravity);
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.runCycle = 0;
      p.scaleX = 1;
      p.scaleY = 1;
      p.alive = true;
      p.deathTimer = 0;
      p.deathRotation = 0;
      p.won = false;
      p.winTimer = 0;
      p.isPanicking = false;

      this.time = 0;
      this.idleTimer = 0;
      this.idleNudgeDone = false;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.flashAlpha = 0;
      this.glitchTimer = 0;
      this.movingWallX = -60;
      this.bossProgress = 0;
      this.bossEventTimer = 0;
      this.controlsCurrentlyInverted = false;
      this.bossBannerText = levelDef.bossKind !== 'NONE' ? this.world.bossName : null;
      this.jumpCountThisLevel = 0;
      this.runTimeThisLevel = 0;
      this.waitTimeThisLevel = 0;
      this.lastJumpHeld = false;
      this.frameTick++;

      if (levelDef.bossKind !== 'NONE' && !this.bossTauntShown && levelDef.bossTaunt) {
        this.bossTauntShown = true;
        this.spawnCallout(ARENA_WIDTH * 0.5, 125, levelDef.bossTaunt, this.world.palette.danger);
        this.onEvent({ type: 'BossTaunt' });
      }
    }

    consumeBehaviorDelta() {
      const result = {
        jumps: this.jumpCountThisLevel,
        runSec: this.runTimeThisLevel,
        waitSec: this.waitTimeThisLevel,
      };
      this.jumpCountThisLevel = 0;
      this.runTimeThisLevel = 0;
      this.waitTimeThisLevel = 0;
      return result;
    }

    step(dtRaw, rawInput) {
      const dt = clamp(dtRaw, 0.001, 0.033);
      this.time += dt;
      this.frameTick++;

      if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);
      if (this.glitchTimer > 0) this.glitchTimer = Math.max(0, this.glitchTimer - dt);

      this.updateParticles(dt);
      this.updateCallouts(dt);

      const p = this.player;
      if (!p.alive) {
        p.deathTimer += dt;
        p.deathRotation += 420 * dt;
        p.y += p.vy * dt;
        p.vy += 1200 * dt;
        return;
      }

      if (p.won) {
        p.winTimer += dt;
        p.scaleX = 1 + Math.sin(this.time * 18) * 0.08;
        p.scaleY = 1 - Math.sin(this.time * 18) * 0.08;
        return;
      }

      // Check control inversion zone (World 10 & Final Boss)
      const invertZoneX = this.level.controlsInvertedZoneStartX;
      const shouldInvert = invertZoneX !== null && invertZoneX !== undefined && p.x >= invertZoneX;
      if (shouldInvert !== this.controlsCurrentlyInverted) {
        this.controlsCurrentlyInverted = shouldInvert;
        if (shouldInvert) {
          this.glitchTimer = 0.55;
          this.spawnCallout(p.x, p.y - 38, 'CONTROLS FLIPPED!', this.world.palette.danger);
          this.onEvent({ type: 'TrapTrigger', label: 'FLIPPED!' });
        }
      }

      const input = this.controlsCurrentlyInverted
        ? {
            left: Boolean(rawInput.right),
            right: Boolean(rawInput.left),
            jumpHeld: Boolean(rawInput.jumpHeld),
            jumpJustPressed: Boolean(rawInput.jumpJustPressed),
          }
        : {
            left: Boolean(rawInput.left),
            right: Boolean(rawInput.right),
            jumpHeld: Boolean(rawInput.jumpHeld),
            jumpJustPressed: Boolean(rawInput.jumpJustPressed),
          };

      const jumpJustPressed = input.jumpJustPressed || (input.jumpHeld && !this.lastJumpHeld);
      const jumpJustReleased = !input.jumpHeld && this.lastJumpHeld;
      this.lastJumpHeld = input.jumpHeld;

      // Adaptive behavior tracking
      if (Math.abs((input.right ? 1 : 0) - (input.left ? 1 : 0)) > 0) {
        this.runTimeThisLevel += dt;
        this.idleTimer = 0;
      } else {
        this.waitTimeThisLevel += dt;
        this.idleTimer += dt;
      }

      // Adaptive cheeky surprise for players who stand still too long
      if (this.adaptiveEnabled && this.idleTimer > 3.6 && !this.idleNudgeDone && this.level.number >= 2) {
        this.idleNudgeDone = true;
        this.spawnCallout(p.x, p.y - 42, 'STOP STARING, RUN!', this.world.palette.accent);
        this.triggerShake(0.18, 6);
        this.onEvent({ type: 'TrapTrigger', label: 'WAIT' });
        if (this.level.movingWallSpeed <= 0) {
          this.movingWallX = Math.max(this.movingWallX, -15);
        }
      }

      this.updateBossMechanics(dt);
      this.updatePlatforms(dt);
      this.updateSpikes(dt);
      this.updatePlayerPhysics(dt, input, jumpJustPressed, jumpJustReleased);
      this.updateCheckpoints(dt);
      this.updateTriggers(dt);
      this.updateDoors(dt);
      this.updateClone(dt);
      this.updateMovingWall(dt);
      this.updatePanicAndBlink(dt);

      // Out-of-bounds death check
      if (p.y > ARENA_HEIGHT + 90 || p.y < -120) {
        this.killPlayer('Fell into the abyss', 'FACEPALM_DROP');
      }
    }

    updatePlayerPhysics(dt, input, jumpJustPressed, jumpJustReleased) {
      const p = this.player;
      const maxSpeed = 278;
      const accel = p.onGround ? 2150 : 1550;
      const friction = p.onGround ? 1950 : 520;
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

      if (dir !== 0) {
        p.vx = clamp(p.vx + dir * accel * dt, -maxSpeed, maxSpeed);
        p.facingRight = dir > 0;
      } else {
        const decel = friction * dt;
        if (Math.abs(p.vx) <= decel) p.vx = 0;
        else if (p.vx > 0) p.vx -= decel;
        else p.vx += decel;
      }

      if (p.onGround) p.coyoteTimer = 0.11;
      else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

      if (jumpJustPressed) p.jumpBufferTimer = 0.12;
      else p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

      const gravSign = p.gravityInverted ? -1 : 1;
      const lvlNum = this.level ? this.level.number : 1;
      // Original crisp jump (-548 -> ~104.3px apex) everywhere except the 4 levels
      // whose required platforms exceed 100px above the floor (tuned with minimal margin).
      let baseJumpSpeed = 548;
      if (lvlNum === 10) baseJumpSpeed = 592;      // safe1 is +110px -> apex ~122.1px
      else if (lvlNum === 11) baseJumpSpeed = 616; // up/real door is +120px -> apex ~132.4px
      else if (lvlNum === 13) baseJumpSpeed = 605; // hi3/real door is +115px -> apex ~127.6px
      else if (lvlNum === 20) baseJumpSpeed = 566; // m2 boss landing is +104px -> apex ~111.4px
      const jumpVel = -baseJumpSpeed * gravSign;

      if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
        p.vy = jumpVel;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.scaleX = 0.78;
        p.scaleY = 1.24;
        this.jumpCountThisLevel++;
        this.spawnDustBurst(
          p.x + p.w * 0.5,
          p.gravityInverted ? p.y : p.y + p.h,
          6,
          this.world.palette.platformTop
        );
        this.onEvent({ type: 'Jump' });
      }

      if (jumpJustReleased && p.vy * gravSign < -190) {
        p.vy *= 0.56;
      }

      const baseGravity = p.vy * gravSign > 0 ? 1780 : 1380;
      p.vy = clamp(p.vy + baseGravity * gravSign * dt, -860, 860);

      const wasOnGround = p.onGround;
      p.onGround = false;

      // Horizontal move & collide
      p.x = clamp(p.x + p.vx * dt, 0, ARENA_WIDTH - p.w);
      for (let i = 0; i < this.platforms.length; i++) {
        const pl = this.platforms[i];
        if (!pl.solid) continue;
        if (rectsOverlap(p.x, p.y, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
          if (p.vx > 0) p.x = pl.x - p.w;
          else if (p.vx < 0) p.x = pl.x + pl.w;
          p.vx = 0;
          if (pl.def.kind === 'INVISIBLE') {
            pl.alpha = 0.9;
            this.spawnCallout(pl.x + pl.w * 0.5, pl.y - 14, 'BONK!', this.world.palette.accent);
          }
        }
      }

      // Vertical move & collide
      p.y += p.vy * dt;
      for (let i = 0; i < this.platforms.length; i++) {
        const pl = this.platforms[i];
        if (!pl.solid) continue;
        if (rectsOverlap(p.x, p.y, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
          if (p.vy > 0) {
            p.y = pl.y - p.h;
            if (!p.gravityInverted) {
              p.onGround = true;
              this.onLandedPlatform(pl);
            }
          } else if (p.vy < 0) {
            p.y = pl.y + pl.h;
            if (p.gravityInverted) {
              p.onGround = true;
              this.onLandedPlatform(pl);
            }
          }
          p.vy = 0;
        }
      }

      if (p.onGround && !wasOnGround) {
        p.scaleX = 1.24;
        p.scaleY = 0.76;
        this.spawnDustBurst(
          p.x + p.w * 0.5,
          p.gravityInverted ? p.y : p.y + p.h,
          5,
          '#FFFFFF'
        );
        this.onEvent({ type: 'Land' });
      }

      const recover = Math.min(1, dt * 14);
      p.scaleX += (1 - p.scaleX) * recover;
      p.scaleY += (1 - p.scaleY) * recover;

      if (p.onGround && Math.abs(p.vx) > 25) {
        p.runCycle += dt * (Math.abs(p.vx) / 22);
      } else {
        p.runCycle = 0;
      }
    }

    onLandedPlatform(pl) {
      switch (pl.def.kind) {
        case 'FAKE_GROUND':
        case 'FALLING':
          if (!pl.triggered) {
            pl.triggered = true;
            pl.timer = 0;
            this.triggerShake(0.1, 3);
            this.onEvent({ type: 'TrapTrigger', label: 'CRACK!' });
          }
          break;
        case 'DISAPPEARING':
          if (!pl.triggered && pl.def.disappearsOnTouch) {
            pl.triggered = true;
            pl.timer = 0;
            this.onEvent({ type: 'TrapTrigger', label: 'POOF!' });
          }
          break;
        case 'INVISIBLE':
          pl.alpha = 0.92;
          break;
        case 'FAKE_SAFE_ZONE':
          if (!pl.triggered) {
            pl.triggered = true;
            pl.timer = 0;
            this.spawnCallout(pl.x + pl.w * 0.5, pl.y - 24, 'NOT SAFE!', this.world.palette.danger);
            this.triggerShake(0.16, 5);
            this.onEvent({ type: 'TrapTrigger', label: 'NOT SAFE' });
          }
          break;
        case 'CHANGING_GEOMETRY':
          if (!pl.triggered) {
            pl.triggered = true;
            pl.timer = 0;
            this.spawnCallout(pl.x + pl.w * 0.5, pl.y - 18, 'BYE!', this.world.palette.accent);
            this.onEvent({ type: 'TrapTrigger', label: 'SHIFT' });
          }
          break;
        default:
          break;
      }
    }

    updatePlatforms(dt) {
      const p = this.player;
      const px = p.x + p.w * 0.5;
      const py = p.y + p.h * 0.5;
      const memoryPeriod = this.level.memoryFlashPeriodSec;
      const memoryVisible =
        memoryPeriod > 0
          ? this.time % memoryPeriod < 1.35 || this.time % memoryPeriod > memoryPeriod - 0.35
          : true;

      for (let i = 0; i < this.platforms.length; i++) {
        const pl = this.platforms[i];
        const d = pl.def;

        if (!pl.triggered && d.triggerX !== null && d.triggerX !== undefined) {
          const ty = d.triggerY !== null && d.triggerY !== undefined ? d.triggerY : d.y + d.h * 0.5;
          const dx = px - d.triggerX;
          const dy = py - ty;
          if (dx * dx + dy * dy < d.triggerRadius * d.triggerRadius) {
            pl.triggered = true;
            pl.timer = 0;
            this.onEvent({ type: 'TrapTrigger', label: d.kind });
            if (d.kind === 'FAKE_GROUND') {
              this.spawnCallout(d.x + d.w * 0.5, d.y - 14, 'WHOOPS!', this.world.palette.danger);
            }
          }
        }

        const dScale = this.diffMult || 1;
        switch (d.kind) {
          case 'FAKE_GROUND':
            if (pl.triggered) {
              pl.timer += dt;
              const baseDelay = Math.max(0.15, d.delaySec / Math.sqrt(dScale));
              const delayAdj =
                this.adaptiveEnabled && this.adaptiveProfile.totalRunSeconds > 18
                  ? baseDelay * 0.82
                  : baseDelay;
              if (pl.timer < delayAdj) {
                pl.shakeOffset = Math.sin(this.time * 75) * 3.5;
              } else {
                pl.solid = false;
                pl.vy += 980 * dt;
                pl.y += pl.vy * dt;
                pl.alpha = Math.max(0, pl.alpha - dt * 1.8);
              }
            }
            break;
          case 'FALLING':
          case 'FAKE_SAFE_ZONE':
            if (pl.triggered) {
              pl.timer += dt;
              const fallDelay = Math.max(0.15, d.delaySec / Math.sqrt(dScale));
              if (pl.timer < fallDelay) {
                pl.shakeOffset = Math.sin(this.time * 80) * 4;
              } else {
                pl.vy += 1100 * dt;
                pl.y += pl.vy * dt;
                pl.solid = pl.y < ARENA_HEIGHT + 10;
                pl.alpha = Math.max(0, pl.alpha - dt * 0.9);
              }
            }
            break;
          case 'DISAPPEARING':
            if (d.disappearsCyclic) {
              const cycle = (this.time * d.speed * Math.min(1.4, dScale) + d.x * 0.01) % 4;
              pl.solid = cycle < 2.2;
              if (cycle < 1.7) pl.alpha = 1;
              else if (cycle < 2.2) pl.alpha = 0.35 + Math.abs(Math.sin(this.time * 28)) * 0.5;
              else pl.alpha = 0.1;
            } else if (pl.triggered) {
              pl.timer += dt;
              const disDelay = Math.max(0.15, d.delaySec / Math.sqrt(dScale));
              if (pl.timer < disDelay) {
                pl.alpha = 0.4 + Math.abs(Math.sin(this.time * 36)) * 0.6;
              } else {
                pl.solid = false;
                pl.alpha = Math.max(0, pl.alpha - dt * 3.5);
              }
            }
            break;
          case 'INVISIBLE': {
            const dx = px - (pl.x + pl.w * 0.5);
            const dy = py - (pl.y + pl.h * 0.5);
            const targetAlpha = pl.alpha > 0.7 ? 0.75 : dx * dx + dy * dy < 6084 ? 0.34 : 0.05;
            pl.alpha += (targetAlpha - pl.alpha) * Math.min(1, dt * 6);
            break;
          }
          case 'MEMORY_TILE': {
            pl.solid = true;
            const target = memoryVisible ? 1 : 0.06;
            pl.alpha += (target - pl.alpha) * Math.min(1, dt * 8);
            break;
          }
          case 'MOVING': {
            const prevX = pl.x;
            const prevY = pl.y;
            pl.phase += dt * d.speed * Math.min(1.38, dScale);
            const t = (Math.sin(pl.phase) + 1) * 0.5;
            pl.x = d.x + d.moveDx * t;
            pl.y = d.y + d.moveDy * t;
            if (p.onGround && rectsOverlap(p.x, p.y + 3, p.w, p.h, prevX, prevY, pl.w, pl.h)) {
              p.x += pl.x - prevX;
              p.y += pl.y - prevY;
            }
            break;
          }
          case 'ROTATING': {
            pl.angleDeg = Math.sin(this.time * d.speed * Math.min(1.35, dScale)) * d.rotateAmpDeg;
            const push = Math.sin((pl.angleDeg * Math.PI) / 180) * 145 * Math.min(1.35, dScale);
            if (p.onGround && rectsOverlap(p.x, p.y + 2, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
              p.vx += push * dt;
            }
            break;
          }
          case 'CHANGING_GEOMETRY':
            if (pl.triggered) {
              pl.timer += dt;
              const prevX = pl.x;
              const t = Math.min(1, pl.timer * 2.1);
              pl.x = d.x + d.moveDx * t;
              pl.y = d.y + d.moveDy * t;
              if (d.w > 40 && Math.abs(d.moveDx) < 5 && Math.abs(d.moveDy) < 5) {
                pl.w = Math.max(22, d.w * (1 - t * 0.72));
              }
              if (p.onGround && rectsOverlap(p.x, p.y + 3, p.w, p.h, prevX, pl.y, pl.w, pl.h)) {
                p.x += (pl.x - prevX) * 0.35;
              }
            }
            break;
          default:
            break;
        }
      }
    }

    updateSpikes(dt) {
      const p = this.player;
      const px = p.x + p.w * 0.5;
      const py = p.y + p.h * 0.5;

      for (let i = 0; i < this.spikes.length; i++) {
        const s = this.spikes[i];
        const d = s.def;

        if (d.invisibleUntilNear) {
          const dx = px - (s.x + d.w * 0.5);
          const dy = py - (s.y + d.h * 0.5);
          const target = dx * dx + dy * dy < 12100 ? 1 : 0.08;
          s.alpha += (target - s.alpha) * Math.min(1, dt * 8);
        }

        if (!s.triggered && d.triggerX !== null && d.triggerX !== undefined) {
          if (Math.abs(px - d.triggerX) < d.triggerRadius) {
            s.triggered = true;
            s.timer = 0;
            if (d.kind === 'POP_SPIKE' || d.kind === 'DELAYED_SPIKE') {
              this.onEvent({ type: 'TrapTrigger', label: 'SPIKE!' });
            }
          }
        }

        if (s.triggered) {
          s.timer += dt;
          const baseSpikeDelay = Math.max(0.07, d.delaySec / Math.sqrt(this.diffMult || 1));
          const delay =
            this.adaptiveEnabled &&
            this.adaptiveProfile.totalJumps > 24 &&
            d.kind === 'DELAYED_SPIKE'
              ? Math.max(0.07, baseSpikeDelay * 0.85)
              : baseSpikeDelay;

          if (s.timer >= delay) {
            if (d.startsHidden && !s.active) {
              s.active = true;
              s.alpha = 1;
              this.triggerShake(0.12, 4);
              this.spawnDustBurst(s.x + d.w * 0.5, s.y + d.h * 0.5, 6, this.world.palette.danger);
              if (d.kind === 'POP_SPIKE') {
                this.spawnCallout(s.x + d.w * 0.5, s.y - 16, 'SURPRISE!', this.world.palette.danger);
              }
            }
            s.progress = Math.min(1, s.progress + dt * 7);
            if (d.moveDx !== 0 || d.moveDy !== 0) {
              const dist = Math.sqrt(d.moveDx * d.moveDx + d.moveDy * d.moveDy);
              const scaledSpeed = d.speed * Math.min(1.42, this.diffMult || 1);
              const travelTime = Math.max(0.09, dist / Math.max(60, scaledSpeed));
              const frac = Math.min(1, (s.timer - delay) / travelTime);
              s.x = d.x + d.moveDx * frac;
              s.y = d.y + d.moveDy * frac;
            }
          }
        } else if (d.kind === 'SLIDE_SPIKE' && (d.triggerX === null || d.triggerX === undefined)) {
          const scaledSpeed = d.speed * Math.min(1.42, this.diffMult || 1);
          const t = (Math.sin(this.time * (scaledSpeed / 120)) + 1) * 0.5;
          s.x = d.x + d.moveDx * t;
          s.y = d.y + d.moveDy * t;
        }

        // Forgiving hitbox inset (matches Android GameEngine.kt)
        if (s.active && s.progress > 0.45) {
          const insetX = d.w * 0.16;
          const insetY = d.h * 0.18;
          if (
            rectsOverlap(
              p.x + 3,
              p.y + 3,
              p.w - 6,
              p.h - 6,
              s.x + insetX,
              s.y + insetY,
              d.w - insetX * 2,
              d.h - insetY * 2
            )
          ) {
            const style = d.startsHidden ? 'GLITCH_SHATTER' : 'BONK_SPIN';
            this.killPlayer(d.startsHidden ? 'Surprise spike!' : 'Sharp pointy things', style);
            return;
          }
        }
      }
    }

    updateCheckpoints(dt) {
      const p = this.player;
      for (let i = 0; i < this.checkpoints.length; i++) {
        const cp = this.checkpoints[i];
        cp.timer += dt;
        if (
          !cp.activated &&
          rectsOverlap(p.x, p.y, p.w, p.h, cp.def.x - 14, cp.def.y - 48, 28, 52)
        ) {
          cp.activated = true;
          if (cp.def.kind === 'REAL') {
            this.respawnX = cp.def.x - p.w * 0.5;
            this.respawnY = cp.def.y - p.h - 4;
            this.spawnCallout(cp.def.x, cp.def.y - 62, 'SAVED!', this.world.palette.doorGlow);
            this.spawnDustBurst(cp.def.x, cp.def.y - 32, 10, this.world.palette.doorGlow);
            this.onEvent({ type: 'RealCheckpoint' });
          } else if (cp.def.kind === 'FAKE_NOPE') {
            cp.trolled = true;
            this.spawnCallout(cp.def.x, cp.def.y - 62, 'NOPE! FAKE!', this.world.palette.danger);
            this.triggerShake(0.18, 5);
            this.onEvent({ type: 'FakeCheckpoint' });
          } else if (cp.def.kind === 'FAKE_SPIKE') {
            cp.trolled = true;
            this.spawnCallout(cp.def.x, cp.def.y - 62, 'GOTCHA!', this.world.palette.danger);
            this.onEvent({ type: 'FakeCheckpoint' });
            this.killPlayer('Fake checkpoint betrayal!', 'CONFETTI_SHAME');
            return;
          }
        }
      }
    }

    updateTriggers(dt) {
      const p = this.player;
      for (let i = 0; i < this.triggers.length; i++) {
        const tr = this.triggers[i];
        if (tr.cooldown > 0) tr.cooldown = Math.max(0, tr.cooldown - dt);
        if (tr.used && tr.def.once) continue;
        if (tr.cooldown > 0) continue;

        const d = tr.def;
        if (rectsOverlap(p.x, p.y, p.w, p.h, d.x, d.y, d.w, d.h)) {
          if (d.kind === 'TELEPORT_TRAP') {
            tr.used = true;
            tr.cooldown = 0.8;
            this.spawnDustBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 14, '#00D2D3');
            p.x = d.targetX;
            p.y = d.targetY;
            p.vx = 0;
            p.vy = -120;
            this.flashColor = '#00D2D3';
            this.flashAlpha = 0.45;
            this.spawnCallout(d.targetX + 16, d.targetY - 22, d.label || 'TELEPORTED!', '#00D2D3');
            this.onEvent({ type: 'Teleport' });
          } else if (d.kind === 'GRAVITY_SWITCH') {
            tr.used = true;
            tr.cooldown = 0.7;
            p.gravityInverted = !p.gravityInverted;
            p.vy = p.gravityInverted ? -180 : 180;
            p.onGround = false;
            this.flashColor = this.world.palette.accent;
            this.flashAlpha = 0.35;
            this.triggerShake(0.14, 4);
            this.spawnCallout(
              p.x + 12,
              p.y - 26,
              p.gravityInverted ? 'GRAVITY UP!' : 'GRAVITY DOWN!',
              '#A55EEA'
            );
            this.onEvent({ type: 'GravityFlip' });
          } else if (d.kind === 'CLONE_SPAWNER') {
            tr.used = true;
            this.ghostActive = true;
            this.spawnCallout(p.x, p.y - 36, 'MEET YOURSELF!', '#FF6B9D');
            this.onEvent({ type: 'TrapTrigger', label: 'CLONE!' });
          } else if (d.kind === 'INVISIBLE_BUMPER') {
            tr.cooldown = 0.35;
            p.vx = -290;
            p.vy = -260;
            this.spawnCallout(d.x, d.y - 12, 'NOPE!', this.world.palette.accent);
            this.triggerShake(0.1, 3);
            this.onEvent({ type: 'TrapTrigger', label: 'BUMP!' });
          }
        }
      }
    }

    updateDoors(dt) {
      const p = this.player;
      for (let i = 0; i < this.doors.length; i++) {
        const door = this.doors[i];
        if (door.disappeared) continue;
        const d = door.def;
        if (door.laughTimer > 0) door.laughTimer = Math.max(0, door.laughTimer - dt);

        if (d.kind === 'FAKE_RUNAWAY' && door.runMovesLeft > 0) {
          const dx = p.x + p.w * 0.5 - (door.x + d.w * 0.5);
          const dy = p.y + p.h * 0.5 - (door.y + d.h * 0.5);
          if (dx * dx + dy * dy < 11025) {
            door.runMovesLeft--;
            door.laughTimer = 0.8;
            const tx =
              door.runMovesLeft === 1
                ? d.runawayTargetX !== null && d.runawayTargetX !== undefined
                  ? d.runawayTargetX
                  : Math.max(180, d.x - 240)
                : d.x;
            const ty =
              door.runMovesLeft === 1
                ? d.runawayTargetY !== null && d.runawayTargetY !== undefined
                  ? d.runawayTargetY
                  : d.y
                : d.y;
            this.spawnDustBurst(door.x + d.w * 0.5, door.y + d.h * 0.5, 10, this.world.palette.accent);
            door.x = tx;
            door.y = ty;
            this.spawnCallout(door.x + d.w * 0.5, door.y - 18, 'TOO SLOW!', this.world.palette.danger);
            this.onEvent({ type: 'FakeDoor' });
          }
        }

        if (rectsOverlap(p.x, p.y, p.w, p.h, door.x + 6, door.y + 6, d.w - 12, d.h - 6)) {
          if (d.kind === 'REAL' || d.kind === 'FAKE_RUNAWAY') {
            if (d.kind === 'FAKE_RUNAWAY' && door.runMovesLeft > 0) continue;
            p.won = true;
            door.openProgress = 1;
            this.spawnDustBurst(door.x + d.w * 0.5, door.y + d.h * 0.5, 24, this.world.palette.doorGlow);
            this.spawnCallout(door.x + d.w * 0.5, door.y - 24, 'FINALLY!', this.world.palette.doorGlow);
            this.onEvent({ type: 'Won', isBoss: this.level.bossKind !== 'NONE' });
            return;
          } else if (d.kind === 'FAKE_SPIKE') {
            door.laughTimer = 1;
            door.disappeared = true;
            this.spawnCallout(door.x + d.w * 0.5, door.y - 20, 'WRONG DOOR!', this.world.palette.danger);
            this.onEvent({ type: 'FakeDoor' });
            this.killPlayer('Trusted the wrong door!', 'CONFETTI_SHAME');
            return;
          } else if (d.kind === 'FAKE_LAUGH') {
            door.laughTimer = 1;
            door.disappeared = true;
            this.spawnDustBurst(door.x + d.w * 0.5, door.y + d.h * 0.5, 14, this.world.palette.danger);
            this.spawnCallout(door.x + d.w * 0.5, door.y - 22, 'PSYCHE! HAHA!', this.world.palette.danger);
            this.triggerShake(0.2, 5);
            this.onEvent({ type: 'FakeDoor' });
          } else if (d.kind === 'FAKE_TELEPORT') {
            this.spawnDustBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 14, '#00D2D3');
            p.x = d.teleportX;
            p.y = d.teleportY;
            p.vx = 0;
            p.vy = -120;
            door.disappeared = true;
            this.spawnCallout(d.teleportX + 18, d.teleportY - 24, 'NICE TRY!', '#00D2D3');
            this.onEvent({ type: 'Teleport' });
          }
        }
      }
    }

    updateClone() {
      if (!this.level.enableClone && !this.ghostActive) return;
      const p = this.player;
      this.ghostHistory.push({
        x: p.x,
        y: p.y,
        facingRight: p.facingRight,
        inverted: p.gravityInverted,
      });
      const maxFrames = Math.max(35, Math.floor(this.level.cloneDelaySec * 60));
      if (this.ghostHistory.length > maxFrames) {
        const frame = this.ghostHistory.shift();
        this.ghostPos = frame;
        this.ghostActive = true;
        if (
          this.time > this.level.cloneDelaySec + 0.5 &&
          rectsOverlap(p.x + 5, p.y + 5, p.w - 10, p.h - 10, frame.x + 5, frame.y + 5, p.w - 10, p.h - 10)
        ) {
          this.killPlayer('Outsmarted by your own clone!', 'GLITCH_SHATTER');
        }
      }
    }

    updateMovingWall(dt) {
      if (this.level.movingWallSpeed > 0 || this.movingWallX > -55) {
        const spd = this.level.movingWallSpeed > 0 ? this.level.movingWallSpeed : 75;
        this.movingWallX += spd * dt;
        if (this.player.x < this.movingWallX + 36) {
          this.killPlayer('Crushed by the impatient wall!', 'SPLAT_SQUISH');
        }
      }
    }

    updateBossMechanics(dt) {
      const boss = this.level.bossKind;
      if (boss === 'NONE') return;

      this.bossEventTimer += dt;
      const dur = Math.max(6, this.level.bossSurvivalSec);
      this.bossProgress = Math.min(1, this.time / dur);

      if (boss === 'THE_FLOOR') {
        if (this.bossEventTimer > 1.35) {
          this.bossEventTimer = 0;
          const candidates = this.platforms.filter(
            (pl) => pl.def.kind === 'FAKE_GROUND' && !pl.triggered
          );
          if (candidates.length > 0) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            pick.triggered = true;
            pick.timer = 0;
            this.spawnCallout(pick.x + pick.w * 0.5, pick.y - 16, 'BOOP!', this.world.palette.danger);
            this.onEvent({ type: 'TrapTrigger', label: 'FLOOR!' });
          }
        }
      } else if (boss === 'THE_DOOR') {
        if (this.bossEventTimer > 1.9) {
          this.bossEventTimer = 0;
          for (let i = 0; i < this.doors.length; i++) {
            const d = this.doors[i];
            if (d.def.kind === 'FAKE_RUNAWAY' && d.runMovesLeft > 0) {
              const spots = [
                [150, 374],
                [470, 270],
                [820, 374],
                [720, 190],
              ];
              const s = spots[Math.floor(Math.random() * spots.length)];
              d.x = s[0];
              d.y = s[1];
              this.spawnDustBurst(d.x + 22, d.y + 33, 8, this.world.palette.accent);
              break;
            }
          }
        }
      } else if (boss === 'GRAVITY_MASTER') {
        if (this.bossEventTimer > 2.8) {
          this.bossEventTimer = 0;
          this.player.gravityInverted = !this.player.gravityInverted;
          this.flashColor = '#A55EEA';
          this.flashAlpha = 0.28;
          this.triggerShake(0.14, 4);
          this.spawnCallout(
            ARENA_WIDTH * 0.5,
            92,
            this.player.gravityInverted ? 'UPSIDE DOWN!' : 'RIGHT SIDE UP!',
            '#A55EEA'
          );
          this.onEvent({ type: 'GravityFlip' });
        }
      } else if (boss === 'THE_WORLD') {
        if (this.bossEventTimer > 2.2) {
          this.bossEventTimer = 0;
          this.triggerShake(0.24, 6);
          this.spawnCallout(ARENA_WIDTH * 0.5, 110, 'EARTHQUAKE!', this.world.palette.accent);
          this.onEvent({ type: 'TrapTrigger', label: 'QUAKE!' });
        }
      } else if (boss === 'THE_TROLL_MASTER' || boss === 'THE_GAME_ITSELF') {
        if (this.bossEventTimer > 3.1) {
          this.bossEventTimer = 0;
          this.glitchTimer = 0.4;
          if (boss === 'THE_GAME_ITSELF') {
            this.controlsCurrentlyInverted = !this.controlsCurrentlyInverted;
            this.spawnCallout(
              ARENA_WIDTH * 0.5,
              100,
              this.controlsCurrentlyInverted ? 'I CONTROL YOU!' : 'FINE, GO!',
              this.world.palette.danger
            );
          } else {
            this.spawnCallout(ARENA_WIDTH * 0.5, 100, 'NICE TRY!', this.world.palette.accent);
          }
          this.triggerShake(0.2, 5);
          this.onEvent({ type: 'BossTaunt' });
        }
      }
    }

    updatePanicAndBlink(dt) {
      const p = this.player;
      p.blinkTimer -= dt;
      if (p.blinkTimer <= 0) {
        p.isBlinking = !p.isBlinking;
        p.blinkTimer = p.isBlinking ? 0.12 : Math.random() * 2.2 + 1.4;
      }
      const px = p.x + p.w * 0.5;
      const py = p.y + p.h * 0.5;
      let panic = false;
      for (let i = 0; i < this.spikes.length; i++) {
        const s = this.spikes[i];
        if (s.active) {
          const dx = px - (s.x + s.def.w * 0.5);
          const dy = py - (s.y + s.def.h * 0.5);
          if (dx * dx + dy * dy < 5625) {
            panic = true;
            break;
          }
        }
      }
      if (!panic) {
        for (let i = 0; i < this.platforms.length; i++) {
          const pl = this.platforms[i];
          if (
            pl.triggered &&
            pl.def.kind === 'FAKE_GROUND' &&
            Math.abs(px - (pl.x + pl.w * 0.5)) < pl.w * 0.6
          ) {
            panic = true;
            break;
          }
        }
      }
      p.isPanicking = panic;
    }

    killPlayer(cause, style) {
      const p = this.player;
      if (!p.alive) return;
      p.alive = false;
      this.deathCause = cause;
      p.vy = -340;
      p.deathTimer = 0;
      this.triggerShake(0.32, 9);
      this.flashColor = this.world.palette.danger;
      this.flashAlpha = 0.55;
      if (style === 'GLITCH_SHATTER') this.glitchTimer = 0.5;
      this.spawnDustBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 16, this.world.palette.player);
      this.spawnDustBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 10, this.world.palette.danger);
      this.onEvent({ type: 'Died', cause, animStyle: style || 'BONK_SPIN' });
    }

    triggerShake(duration, intensity) {
      this.shakeTimer = Math.max(this.shakeTimer, duration);
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    spawnDustBurst(x, y, count, color) {
      const allowed = Math.min(count, Math.max(0, 48 - this.particles.length));
      for (let i = 0; i < allowed; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 65 + Math.random() * 190;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 4 + Math.random() * 6,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color,
          gravity: 600,
        });
      }
    }

    spawnCallout(x, y, text, color) {
      if (this.callouts.length >= 6) this.callouts.shift();
      this.callouts.push({
        x: clamp(x, 70, ARENA_WIDTH - 70),
        y: clamp(y, 36, ARENA_HEIGHT - 36),
        vy: -55,
        life: 1.0,
        maxLife: 1.0,
        text,
        color,
      });
    }

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          this.particles.splice(i, 1);
        } else {
          pt.vy += pt.gravity * dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
        }
      }
    }

    updateCallouts(dt) {
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life -= dt;
        if (c.life <= 0) {
          this.callouts.splice(i, 1);
        } else {
          c.y += c.vy * dt;
          c.vy *= 0.94;
        }
      }
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { GameSimulation, defaultAdaptiveProfile };
  }
  root.DTTG = root.DTTG || {};
  root.DTTG.GameSimulation = GameSimulation;
  root.DTTG.defaultAdaptiveProfile = defaultAdaptiveProfile;
})(typeof window !== 'undefined' ? window : globalThis);
