package com.example.game

import androidx.compose.ui.graphics.Color
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.random.Random

class GameEngine(private val onEvent: (GameEvent) -> Unit) {
  var level: LevelDef = LevelRegistry.getLevel(1)
    private set
  var world: WorldInfo = LevelWorlds.forLevel(1)
    private set

  val player = PlayerState()
  var platforms: MutableList<RuntimePlatform> = mutableListOf()
    private set
  var spikes: MutableList<RuntimeSpike> = mutableListOf()
    private set
  var doors: MutableList<RuntimeDoor> = mutableListOf()
    private set
  var checkpoints: MutableList<RuntimeCheckpoint> = mutableListOf()
    private set
  var triggers: MutableList<RuntimeTrigger> = mutableListOf()
    private set
  var particles: MutableList<Particle> = mutableListOf()
    private set
  var callouts: MutableList<FloatingCallout> = mutableListOf()
    private set

  var ghostHistory: ArrayDeque<GhostFrame> = ArrayDeque()
    private set
  var ghostPos: GhostFrame? = null
    private set
  var ghostActive: Boolean = false
    private set

  var respawnX: Float = 64f
    private set
  var respawnY: Float = 410f
    private set

  var time: Float = 0f
    private set
  var shakeTimer: Float = 0f
    private set
  var shakeIntensity: Float = 0f
    private set
  var flashAlpha: Float = 0f
    private set
  var flashColor: Color = Color.White
    private set
  var glitchTimer: Float = 0f
    private set
  var movingWallX: Float = -60f
    private set
  var bossProgress: Float = 0f
    private set
  var bossBannerText: String? = null
    private set
  var controlsCurrentlyInverted: Boolean = false
    private set

  private var idleTimer: Float = 0f
  private var idleNudgeDone: Boolean = false
  private var lastJumpHeld: Boolean = false
  private var jumpCountThisLevel: Int = 0
  private var runTimeThisLevel: Float = 0f
  private var waitTimeThisLevel: Float = 0f
  private var bossEventTimer: Float = 0f
  private var bossTauntShown: Boolean = false
  private var adaptiveProfile: AdaptiveProfile = AdaptiveProfile()
  private var adaptiveEnabled: Boolean = true
  private var deathCause: String = "Trap"

  var frameTick: Int = 0
    private set

  fun loadLevel(
    levelDef: LevelDef,
    profile: AdaptiveProfile = adaptiveProfile,
    enableAdaptive: Boolean = adaptiveEnabled,
    keepCheckpoint: Boolean = false,
  ) {
    level = levelDef
    world = LevelWorlds.forLevel(levelDef.number)
    adaptiveProfile = profile
    adaptiveEnabled = enableAdaptive

    if (!keepCheckpoint) {
      respawnX = levelDef.spawnX
      respawnY = levelDef.spawnY
      bossTauntShown = false
    }

    platforms = levelDef.platforms.map { RuntimePlatform(it) }.toMutableList()
    spikes = levelDef.spikes.map { RuntimeSpike(it) }.toMutableList()
    doors = levelDef.doors.map { RuntimeDoor(it) }.toMutableList()
    if (!keepCheckpoint) {
      checkpoints = levelDef.checkpoints.map { RuntimeCheckpoint(it) }.toMutableList()
    }
    triggers = levelDef.triggers.map { RuntimeTrigger(it) }.toMutableList()
    particles.clear()
    callouts.clear()
    ghostHistory.clear()
    ghostPos = null
    ghostActive = false

    player.apply {
      x = respawnX
      y = respawnY
      vx = 0f
      vy = 0f
      onGround = false
      facingRight = true
      gravityInverted = levelDef.startsInvertedGravity
      coyoteTimer = 0f
      jumpBufferTimer = 0f
      runCycle = 0f
      scaleX = 1f
      scaleY = 1f
      alive = true
      deathTimer = 0f
      deathRotation = 0f
      won = false
      winTimer = 0f
      isPanicking = false
    }

    time = 0f
    idleTimer = 0f
    idleNudgeDone = false
    shakeTimer = 0f
    shakeIntensity = 0f
    flashAlpha = 0f
    glitchTimer = 0f
    movingWallX = -60f
    bossProgress = 0f
    bossEventTimer = 0f
    controlsCurrentlyInverted = false
    bossBannerText = if (levelDef.bossKind != BossKind.NONE) world.bossName else null
    jumpCountThisLevel = 0
    runTimeThisLevel = 0f
    waitTimeThisLevel = 0f
    lastJumpHeld = false
    frameTick++

    if (levelDef.bossKind != BossKind.NONE && !bossTauntShown && levelDef.bossTaunt != null) {
      bossTauntShown = true
      spawnCallout(ARENA_WIDTH * 0.5f, 125f, levelDef.bossTaunt, world.palette.danger)
      onEvent(GameEvent.BossTaunt)
    }
  }

  fun consumeBehaviorDelta(): Triple<Int, Float, Float> {
    val result = Triple(jumpCountThisLevel, runTimeThisLevel, waitTimeThisLevel)
    jumpCountThisLevel = 0
    runTimeThisLevel = 0f
    waitTimeThisLevel = 0f
    return result
  }

  fun step(dtRaw: Float, rawInput: InputState) {
    val dt = dtRaw.coerceIn(0.001f, 0.033f)
    time += dt
    frameTick++

    if (shakeTimer > 0f) shakeTimer = max(0f, shakeTimer - dt)
    if (flashAlpha > 0f) flashAlpha = max(0f, flashAlpha - dt * 2.4f)
    if (glitchTimer > 0f) glitchTimer = max(0f, glitchTimer - dt)

    updateParticles(dt)
    updateCallouts(dt)

    if (!player.alive) {
      player.deathTimer += dt
      player.deathRotation += 420f * dt
      player.y += player.vy * dt
      player.vy += 1200f * dt
      return
    }

    if (player.won) {
      player.winTimer += dt
      player.scaleX = 1f + sin(time * 18f) * 0.08f
      player.scaleY = 1f - sin(time * 18f) * 0.08f
      return
    }

    // Check control inversion zone (World 10 & Final Boss)
    val invertZoneX = level.controlsInvertedZoneStartX
    val shouldInvert = invertZoneX != null && player.x >= invertZoneX
    if (shouldInvert != controlsCurrentlyInverted) {
      controlsCurrentlyInverted = shouldInvert
      if (shouldInvert) {
        glitchTimer = 0.55f
        spawnCallout(player.x, player.y - 38f, "CONTROLS FLIPPED!", world.palette.danger)
        onEvent(GameEvent.TrapTrigger("FLIPPED!"))
      }
    }

    val input = if (controlsCurrentlyInverted) {
      rawInput.copy(left = rawInput.right, right = rawInput.left)
    } else {
      rawInput
    }

    val jumpJustPressed = input.jumpJustPressed || (input.jumpHeld && !lastJumpHeld)
    val jumpJustReleased = !input.jumpHeld && lastJumpHeld
    lastJumpHeld = input.jumpHeld

    // Track player behavior for Adaptive Troll System
    if (abs(input.let { (if (it.right) 1 else 0) - (if (it.left) 1 else 0) }) > 0) {
      runTimeThisLevel += dt
      idleTimer = 0f
    } else {
      waitTimeThisLevel += dt
      idleTimer += dt
    }

    // Adaptive cheeky surprise for players who stand still too long
    if (adaptiveEnabled && idleTimer > 3.6f && !idleNudgeDone && level.number >= 2) {
      idleNudgeDone = true
      spawnCallout(player.x, player.y - 42f, "STOP STARING, RUN!", world.palette.accent)
      triggerShake(0.18f, 6f)
      onEvent(GameEvent.TrapTrigger("WAIT"))
      if (level.movingWallSpeed <= 0f) {
        movingWallX = max(movingWallX, -15f)
      }
    }

    updateBossMechanics(dt)
    updatePlatforms(dt)
    updateSpikes(dt)
    updatePlayerPhysics(dt, input, jumpJustPressed, jumpJustReleased)
    updateCheckpoints(dt)
    updateTriggers(dt)
    updateDoors(dt)
    updateClone(dt)
    updateMovingWall(dt)
    updatePanicAndBlink(dt)

    // Out-of-bounds death check
    if (player.y > ARENA_HEIGHT + 90f || player.y < -120f) {
      killPlayer("Fell into the abyss", DeathAnimStyle.FACEPALM_DROP)
    }
  }

  private fun updatePlayerPhysics(
    dt: Float,
    input: InputState,
    jumpJustPressed: Boolean,
    jumpJustReleased: Boolean,
  ) {
    val maxSpeed = 278f
    val accel = if (player.onGround) 2150f else 1550f
    val friction = if (player.onGround) 1950f else 520f
    val dir = (if (input.right) 1f else 0f) - (if (input.left) 1f else 0f)

    if (dir != 0f) {
      player.vx = (player.vx + dir * accel * dt).coerceIn(-maxSpeed, maxSpeed)
      player.facingRight = dir > 0f
    } else {
      val decel = friction * dt
      player.vx = when {
        abs(player.vx) <= decel -> 0f
        player.vx > 0f -> player.vx - decel
        else -> player.vx + decel
      }
    }

    if (player.onGround) {
      player.coyoteTimer = 0.11f
    } else {
      player.coyoteTimer = max(0f, player.coyoteTimer - dt)
    }

    if (jumpJustPressed) {
      player.jumpBufferTimer = 0.12f
    } else {
      player.jumpBufferTimer = max(0f, player.jumpBufferTimer - dt)
    }

    val gravSign = if (player.gravityInverted) -1f else 1f
    val jumpVel = -548f * gravSign

    if (player.jumpBufferTimer > 0f && player.coyoteTimer > 0f) {
      player.vy = jumpVel
      player.onGround = false
      player.coyoteTimer = 0f
      player.jumpBufferTimer = 0f
      player.scaleX = 0.78f
      player.scaleY = 1.24f
      jumpCountThisLevel++
      spawnDustBurst(player.x + player.w / 2f, if (player.gravityInverted) player.y else player.y + player.h, 6, world.palette.platformTop)
      onEvent(GameEvent.Jump)
    }

    // Variable jump height cut when releasing jump early
    if (jumpJustReleased && player.vy * gravSign < -190f) {
      player.vy *= 0.56f
    }

    // Snappy gravity (stronger on fall)
    val baseGravity = if (player.vy * gravSign > 0f) 1780f else 1380f
    player.vy = (player.vy + baseGravity * gravSign * dt).coerceIn(-860f, 860f)

    val wasOnGround = player.onGround
    player.onGround = false

    // Horizontal move & collide
    player.x += player.vx * dt
    player.x = player.x.coerceIn(0f, ARENA_WIDTH - player.w)
    for (p in platforms) {
      if (!p.solid) continue
      if (rectsOverlap(player.x, player.y, player.w, player.h, p.x, p.y, p.w, p.h)) {
        if (player.vx > 0f) {
          player.x = p.x - player.w
        } else if (player.vx < 0f) {
          player.x = p.x + p.w
        }
        player.vx = 0f
        if (p.def.kind == PlatformKind.INVISIBLE) {
          p.alpha = 0.9f
          spawnCallout(p.x + p.w / 2f, p.y - 14f, "BONK!", world.palette.accent)
        }
      }
    }

    // Vertical move & collide
    player.y += player.vy * dt
    for (p in platforms) {
      if (!p.solid) continue
      if (rectsOverlap(player.x, player.y, player.w, player.h, p.x, p.y, p.w, p.h)) {
        if (player.vy > 0f) {
          player.y = p.y - player.h
          if (!player.gravityInverted) {
            player.onGround = true
            onLandedPlatform(p)
          }
        } else if (player.vy < 0f) {
          player.y = p.y + p.h
          if (player.gravityInverted) {
            player.onGround = true
            onLandedPlatform(p)
          }
        }
        player.vy = 0f
      }
    }

    // Land juice
    if (player.onGround && !wasOnGround) {
      player.scaleX = 1.24f
      player.scaleY = 0.76f
      spawnDustBurst(player.x + player.w / 2f, if (player.gravityInverted) player.y else player.y + player.h, 5, Color.White.copy(alpha = 0.7f))
      onEvent(GameEvent.Land)
    }

    // Squash & stretch recovery
    player.scaleX += (1f - player.scaleX) * min(1f, dt * 14f)
    player.scaleY += (1f - player.scaleY) * min(1f, dt * 14f)

    if (player.onGround && abs(player.vx) > 25f) {
      player.runCycle += dt * (abs(player.vx) / 22f)
    } else {
      player.runCycle = 0f
    }
  }

  private fun onLandedPlatform(p: RuntimePlatform) {
    when (p.def.kind) {
      PlatformKind.FAKE_GROUND, PlatformKind.FALLING -> {
        if (!p.triggered) {
          p.triggered = true
          p.timer = 0f
          triggerShake(0.1f, 3f)
          onEvent(GameEvent.TrapTrigger("CRACK!"))
        }
      }
      PlatformKind.DISAPPEARING -> {
        if (!p.triggered && p.def.disappearsOnTouch) {
          p.triggered = true
          p.timer = 0f
          onEvent(GameEvent.TrapTrigger("POOF!"))
        }
      }
      PlatformKind.INVISIBLE -> {
        p.alpha = 0.92f
      }
      PlatformKind.FAKE_SAFE_ZONE -> {
        if (!p.triggered) {
          p.triggered = true
          p.timer = 0f
          spawnCallout(p.x + p.w / 2f, p.y - 24f, "NOT SAFE!", world.palette.danger)
          triggerShake(0.16f, 5f)
          onEvent(GameEvent.TrapTrigger("NOT SAFE"))
        }
      }
      PlatformKind.CHANGING_GEOMETRY -> {
        if (!p.triggered) {
          p.triggered = true
          p.timer = 0f
          spawnCallout(p.x + p.w / 2f, p.y - 18f, "BYE!", world.palette.accent)
          onEvent(GameEvent.TrapTrigger("SHIFT"))
        }
      }
      else -> Unit
    }
  }

  private fun updatePlatforms(dt: Float) {
    val px = player.x + player.w / 2f
    val py = player.y + player.h / 2f
    val memoryVisible = if (level.memoryFlashPeriodSec > 0f) {
      val cycle = time % level.memoryFlashPeriodSec
      cycle < 1.35f || cycle > level.memoryFlashPeriodSec - 0.35f
    } else true

    for (p in platforms) {
      val d = p.def
      // Proximity triggers for fake ground / disappearing / geometry shifts
      if (!p.triggered && d.triggerX != null) {
        val ty = d.triggerY ?: (d.y + d.h * 0.5f)
        val dx = px - d.triggerX
        val dy = py - ty
        if (dx * dx + dy * dy < d.triggerRadius * d.triggerRadius) {
          p.triggered = true
          p.timer = 0f
          onEvent(GameEvent.TrapTrigger(d.kind.name))
          if (d.kind == PlatformKind.FAKE_GROUND) {
            spawnCallout(d.x + d.w * 0.5f, d.y - 14f, "WHOOPS!", world.palette.danger)
          }
        }
      }

      when (d.kind) {
        PlatformKind.FAKE_GROUND -> {
          if (p.triggered) {
            p.timer += dt
            val delayAdj = if (adaptiveEnabled && adaptiveProfile.totalRunSeconds > 18f) d.delaySec * 0.78f else d.delaySec
            if (p.timer < delayAdj) {
              p.shakeOffset = sin(time * 75f) * 3.5f
            } else {
              p.solid = false
              p.vy += 980f * dt
              p.y += p.vy * dt
              p.alpha = max(0f, p.alpha - dt * 1.8f)
            }
          }
        }
        PlatformKind.FALLING, PlatformKind.FAKE_SAFE_ZONE -> {
          if (p.triggered) {
            p.timer += dt
            if (p.timer < d.delaySec) {
              p.shakeOffset = sin(time * 80f) * 4f
            } else {
              p.vy += 1100f * dt
              p.y += p.vy * dt
              p.solid = p.y < ARENA_HEIGHT + 10f
              p.alpha = max(0f, p.alpha - dt * 0.9f)
            }
          }
        }
        PlatformKind.DISAPPEARING -> {
          if (d.disappearsCyclic) {
            val cycle = (time * d.speed + d.x * 0.01f) % 4f
            p.solid = cycle < 2.2f
            p.alpha = when {
              cycle < 1.7f -> 1f
              cycle < 2.2f -> 0.35f + abs(sin(time * 28f)) * 0.5f
              else -> 0.1f
            }
          } else if (p.triggered) {
            p.timer += dt
            if (p.timer < d.delaySec) {
              p.alpha = 0.4f + abs(sin(time * 36f)) * 0.6f
            } else {
              p.solid = false
              p.alpha = max(0f, p.alpha - dt * 3.5f)
            }
          }
        }
        PlatformKind.INVISIBLE -> {
          val dx = px - (p.x + p.w * 0.5f)
          val dy = py - (p.y + p.h * 0.5f)
          val targetAlpha = if (p.alpha > 0.7f) 0.75f else if (dx * dx + dy * dy < 6084f) 0.34f else 0.05f
          p.alpha += (targetAlpha - p.alpha) * min(1f, dt * 6f)
        }
        PlatformKind.MEMORY_TILE -> {
          p.solid = true
          val target = if (memoryVisible) 1f else 0.06f
          p.alpha += (target - p.alpha) * min(1f, dt * 8f)
        }
        PlatformKind.MOVING -> {
          val prevX = p.x
          val prevY = p.y
          p.phase += dt * d.speed
          val t = (sin(p.phase) + 1f) * 0.5f
          p.x = d.x + d.moveDx * t
          p.y = d.y + d.moveDy * t
          // Carry player smoothly
          if (player.onGround && rectsOverlap(player.x, player.y + 3f, player.w, player.h, prevX, prevY, p.w, p.h)) {
            player.x += (p.x - prevX)
            player.y += (p.y - prevY)
          }
        }
        PlatformKind.ROTATING -> {
          p.angleDeg = sin(time * d.speed) * d.rotateAmpDeg
          val push = sin(p.angleDeg * PI.toFloat() / 180f) * 145f
          if (player.onGround && rectsOverlap(player.x, player.y + 2f, player.w, player.h, p.x, p.y, p.w, p.h)) {
            player.vx += push * dt
          }
        }
        PlatformKind.CHANGING_GEOMETRY -> {
          if (p.triggered) {
            p.timer += dt
            val prevX = p.x
            val t = min(1f, p.timer * 2.1f)
            p.x = d.x + d.moveDx * t
            p.y = d.y + d.moveDy * t
            if (d.w > 40f && abs(d.moveDx) < 5f && abs(d.moveDy) < 5f) {
              p.w = max(22f, d.w * (1f - t * 0.72f))
            }
            if (player.onGround && rectsOverlap(player.x, player.y + 3f, player.w, player.h, prevX, p.y, p.w, p.h)) {
              player.x += (p.x - prevX) * 0.35f
            }
          }
        }
        else -> Unit
      }
    }
  }

  private fun updateSpikes(dt: Float) {
    val px = player.x + player.w / 2f
    val py = player.y + player.h / 2f

    for (s in spikes) {
      val d = s.def
      if (d.invisibleUntilNear) {
        val dx = px - (s.x + d.w * 0.5f)
        val dy = py - (s.y + d.h * 0.5f)
        val target = if (dx * dx + dy * dy < 12100f) 1f else 0.08f
        s.alpha += (target - s.alpha) * min(1f, dt * 8f)
      }

      if (!s.triggered && d.triggerX != null) {
        val dist = abs(px - d.triggerX)
        if (dist < d.triggerRadius) {
          s.triggered = true
          s.timer = 0f
          if (d.kind == TrapKind.POP_SPIKE || d.kind == TrapKind.DELAYED_SPIKE) {
            onEvent(GameEvent.TrapTrigger("SPIKE!"))
          }
        }
      }

      if (s.triggered) {
        s.timer += dt
        val delay = if (adaptiveEnabled && adaptiveProfile.totalJumps > 24 && d.kind == TrapKind.DELAYED_SPIKE) {
          max(0.08f, d.delaySec * 0.85f)
        } else d.delaySec

        if (s.timer >= delay) {
          if (d.startsHidden && !s.active) {
            s.active = true
            s.alpha = 1f
            triggerShake(0.12f, 4f)
            spawnDustBurst(s.x + d.w * 0.5f, s.y + d.h * 0.5f, 6, world.palette.danger)
            if (d.kind == TrapKind.POP_SPIKE) {
              spawnCallout(s.x + d.w * 0.5f, s.y - 16f, "SURPRISE!", world.palette.danger)
            }
          }
          s.progress = min(1f, s.progress + dt * 7f)
          if (d.moveDx != 0f || d.moveDy != 0f) {
            val dist = sqrt(d.moveDx * d.moveDx + d.moveDy * d.moveDy)
            val travelTime = max(0.1f, dist / max(60f, d.speed))
            val frac = min(1f, (s.timer - delay) / travelTime)
            s.x = d.x + d.moveDx * frac
            s.y = d.y + d.moveDy * frac
          }
        }
      } else if (d.kind == TrapKind.SLIDE_SPIKE && d.triggerX == null) {
        // Patrol smoothly
        val t = (sin(time * (d.speed / 120f)) + 1f) * 0.5f
        s.x = d.x + d.moveDx * t
        s.y = d.y + d.moveDy * t
      }

      // Fair forgiving hitbox inset (80% of spike visual)
      if (s.active && s.progress > 0.45f) {
        val insetX = d.w * 0.16f
        val insetY = d.h * 0.18f
        if (rectsOverlap(
            player.x + 3f, player.y + 3f, player.w - 6f, player.h - 6f,
            s.x + insetX, s.y + insetY, d.w - insetX * 2f, d.h - insetY * 2f
          )
        ) {
          val style = if (d.startsHidden) DeathAnimStyle.GLITCH_SHATTER else DeathAnimStyle.BONK_SPIN
          killPlayer(if (d.startsHidden) "Surprise spike!" else "Sharp pointy things", style)
          return
        }
      }
    }
  }

  private fun updateCheckpoints(dt: Float) {
    for (cp in checkpoints) {
      cp.timer += dt
      if (!cp.activated && rectsOverlap(player.x, player.y, player.w, player.h, cp.def.x - 14f, cp.def.y - 48f, 28f, 52f)) {
        cp.activated = true
        when (cp.def.kind) {
          CheckpointKind.REAL -> {
            respawnX = cp.def.x - player.w / 2f
            respawnY = cp.def.y - player.h - 4f
            spawnCallout(cp.def.x, cp.def.y - 62f, "SAVED!", world.palette.doorGlow)
            spawnDustBurst(cp.def.x, cp.def.y - 32f, 10, world.palette.doorGlow)
            onEvent(GameEvent.RealCheckpoint)
          }
          CheckpointKind.FAKE_NOPE -> {
            cp.trolled = true
            spawnCallout(cp.def.x, cp.def.y - 62f, "NOPE! FAKE!", world.palette.danger)
            triggerShake(0.18f, 5f)
            onEvent(GameEvent.FakeCheckpoint)
          }
          CheckpointKind.FAKE_SPIKE -> {
            cp.trolled = true
            spawnCallout(cp.def.x, cp.def.y - 62f, "GOTCHA!", world.palette.danger)
            onEvent(GameEvent.FakeCheckpoint)
            killPlayer("Fake checkpoint betrayal!", DeathAnimStyle.CONFETTI_SHAME)
            return
          }
        }
      }
    }
  }

  private fun updateTriggers(dt: Float) {
    for (tr in triggers) {
      if (tr.cooldown > 0f) tr.cooldown = max(0f, tr.cooldown - dt)
      if (tr.used && tr.def.once) continue
      if (tr.cooldown > 0f) continue

      val d = tr.def
      if (rectsOverlap(player.x, player.y, player.w, player.h, d.x, d.y, d.w, d.h)) {
        when (d.kind) {
          TrapKind.TELEPORT_TRAP -> {
            tr.used = true
            tr.cooldown = 0.8f
            spawnDustBurst(player.x + player.w / 2f, player.y + player.h / 2f, 14, Color(0xFF00D2D3))
            player.x = d.targetX
            player.y = d.targetY
            player.vx = 0f
            player.vy = -120f
            flashColor = Color(0xFF00D2D3)
            flashAlpha = 0.45f
            spawnCallout(d.targetX + 16f, d.targetY - 22f, d.label ?: "TELEPORTED!", Color(0xFF00D2D3))
            onEvent(GameEvent.Teleport)
          }
          TrapKind.GRAVITY_SWITCH -> {
            tr.used = true
            tr.cooldown = 0.7f
            player.gravityInverted = !player.gravityInverted
            player.vy = if (player.gravityInverted) -180f else 180f
            player.onGround = false
            flashColor = world.palette.accent
            flashAlpha = 0.35f
            triggerShake(0.14f, 4f)
            spawnCallout(player.x + 12f, player.y - 26f, if (player.gravityInverted) "GRAVITY UP!" else "GRAVITY DOWN!", Color(0xFFA55EEA))
            onEvent(GameEvent.GravityFlip)
          }
          TrapKind.CLONE_SPAWNER -> {
            tr.used = true
            ghostActive = true
            spawnCallout(player.x, player.y - 36f, "MEET YOURSELF!", Color(0xFFFF6B9D))
            onEvent(GameEvent.TrapTrigger("CLONE!"))
          }
          TrapKind.INVISIBLE_BUMPER -> {
            tr.cooldown = 0.35f
            player.vx = -290f
            player.vy = -260f
            spawnCallout(d.x, d.y - 12f, "NOPE!", world.palette.accent)
            triggerShake(0.1f, 3f)
            onEvent(GameEvent.TrapTrigger("BUMP!"))
          }
          else -> Unit
        }
      }
    }
  }

  private fun updateDoors(dt: Float) {
    for (door in doors) {
      if (door.disappeared) continue
      val d = door.def
      if (door.laughTimer > 0f) door.laughTimer = max(0f, door.laughTimer - dt)

      // Fake runaway door dashes away right before you touch it!
      if (d.kind == DoorKind.FAKE_RUNAWAY && door.runMovesLeft > 0) {
        val dx = (player.x + player.w * 0.5f) - (door.x + d.w * 0.5f)
        val dy = (player.y + player.h * 0.5f) - (door.y + d.h * 0.5f)
        if (dx * dx + dy * dy < 11025f) {
          door.runMovesLeft--
          door.laughTimer = 0.8f
          val tx = if (door.runMovesLeft == 1) (d.runawayTargetX ?: (d.x - 240f).coerceAtLeast(180f)) else d.x
          val ty = if (door.runMovesLeft == 1) (d.runawayTargetY ?: d.y) else d.y
          spawnDustBurst(door.x + d.w * 0.5f, door.y + d.h * 0.5f, 10, world.palette.accent)
          door.x = tx
          door.y = ty
          spawnCallout(door.x + d.w * 0.5f, door.y - 18f, "TOO SLOW!", world.palette.danger)
          onEvent(GameEvent.FakeDoor)
        }
      }

      if (rectsOverlap(player.x, player.y, player.w, player.h, door.x + 6f, door.y + 6f, d.w - 12f, d.h - 6f)) {
        when (d.kind) {
          DoorKind.REAL, DoorKind.FAKE_RUNAWAY -> {
            // Once runaway door runs out of tricks, it becomes real!
            if (d.kind == DoorKind.FAKE_RUNAWAY && door.runMovesLeft > 0) continue
            player.won = true
            door.openProgress = 1f
            spawnDustBurst(door.x + d.w / 2f, door.y + d.h / 2f, 24, world.palette.doorGlow)
            spawnCallout(door.x + d.w / 2f, door.y - 24f, "FINALLY!", world.palette.doorGlow)
            onEvent(GameEvent.Won(level.bossKind != BossKind.NONE))
          }
          DoorKind.FAKE_SPIKE -> {
            door.laughTimer = 1.0f
            door.disappeared = true
            spawnCallout(door.x + d.w / 2f, door.y - 20f, "WRONG DOOR!", world.palette.danger)
            onEvent(GameEvent.FakeDoor)
            killPlayer("Trusted the wrong door!", DeathAnimStyle.CONFETTI_SHAME)
            return
          }
          DoorKind.FAKE_LAUGH -> {
            door.laughTimer = 1.0f
            door.disappeared = true
            spawnDustBurst(door.x + d.w / 2f, door.y + d.h / 2f, 14, world.palette.danger)
            spawnCallout(door.x + d.w / 2f, door.y - 22f, "PSYCHE! HAHA!", world.palette.danger)
            triggerShake(0.2f, 5f)
            onEvent(GameEvent.FakeDoor)
          }
          DoorKind.FAKE_TELEPORT -> {
            spawnDustBurst(player.x + player.w / 2f, player.y + player.h / 2f, 14, Color(0xFF00D2D3))
            player.x = d.teleportX
            player.y = d.teleportY
            player.vx = 0f
            player.vy = -120f
            door.disappeared = true
            spawnCallout(d.teleportX + 18f, d.teleportY - 24f, "NICE TRY!", Color(0xFF00D2D3))
            onEvent(GameEvent.Teleport)
          }
        }
      }
    }
  }

  private fun updateClone(dt: Float) {
    if (!level.enableClone && !ghostActive) return
    ghostHistory.addLast(GhostFrame(player.x, player.y, player.facingRight, player.gravityInverted))
    val maxFrames = (level.cloneDelaySec * 60f).toInt().coerceAtLeast(35)
    if (ghostHistory.size > maxFrames) {
      val frame = ghostHistory.removeFirst()
      ghostPos = frame
      ghostActive = true
      if (time > level.cloneDelaySec + 0.5f &&
        rectsOverlap(player.x + 5f, player.y + 5f, player.w - 10f, player.h - 10f, frame.x + 5f, frame.y + 5f, player.w - 10f, player.h - 10f)
      ) {
        killPlayer("Outsmarted by your own clone!", DeathAnimStyle.GLITCH_SHATTER)
      }
    }
  }

  private fun updateMovingWall(dt: Float) {
    if (level.movingWallSpeed > 0f || movingWallX > -55f) {
      val spd = if (level.movingWallSpeed > 0f) level.movingWallSpeed else 75f
      movingWallX += spd * dt
      if (player.x < movingWallX + 36f) {
        killPlayer("Crushed by the impatient wall!", DeathAnimStyle.SPLAT_SQUISH)
      }
    }
  }

  private fun updateBossMechanics(dt: Float) {
    val boss = level.bossKind
    if (boss == BossKind.NONE) return

    bossEventTimer += dt
    val dur = max(6f, level.bossSurvivalSec)
    bossProgress = min(1f, time / dur)

    when (boss) {
      BossKind.THE_FLOOR -> {
        if (bossEventTimer > 1.35f) {
          bossEventTimer = 0f
          var count = 0
          for (i in 0 until platforms.size) {
            val p = platforms[i]
            if (p.def.kind == PlatformKind.FAKE_GROUND && !p.triggered) count++
          }
          if (count > 0) {
            var pick = Random.nextInt(count)
            for (i in 0 until platforms.size) {
              val p = platforms[i]
              if (p.def.kind == PlatformKind.FAKE_GROUND && !p.triggered) {
                if (pick == 0) {
                  p.triggered = true
                  p.timer = 0f
                  spawnCallout(p.x + p.w * 0.5f, p.y - 16f, "BOOP!", world.palette.danger)
                  onEvent(GameEvent.TrapTrigger("FLOOR!"))
                  break
                }
                pick--
              }
            }
          }
        }
      }
      BossKind.THE_DOOR -> {
        if (bossEventTimer > 1.9f) {
          bossEventTimer = 0f
          for (i in 0 until doors.size) {
            val d = doors[i]
            if (d.def.kind == DoorKind.FAKE_RUNAWAY && d.runMovesLeft > 0) {
              when (Random.nextInt(4)) {
                0 -> { d.x = 150f; d.y = 374f }
                1 -> { d.x = 470f; d.y = 270f }
                2 -> { d.x = 820f; d.y = 374f }
                else -> { d.x = 720f; d.y = 190f }
              }
              spawnDustBurst(d.x + 22f, d.y + 33f, 8, world.palette.accent)
              break
            }
          }
        }
      }
      BossKind.GRAVITY_MASTER -> {
        if (bossEventTimer > 2.8f) {
          bossEventTimer = 0f
          player.gravityInverted = !player.gravityInverted
          flashColor = Color(0xFFA55EEA)
          flashAlpha = 0.28f
          triggerShake(0.14f, 4f)
          spawnCallout(ARENA_WIDTH * 0.5f, 92f, if (player.gravityInverted) "UPSIDE DOWN!" else "RIGHT SIDE UP!", Color(0xFFA55EEA))
          onEvent(GameEvent.GravityFlip)
        }
      }
      BossKind.THE_WORLD -> {
        if (bossEventTimer > 2.2f) {
          bossEventTimer = 0f
          triggerShake(0.24f, 6f)
          spawnCallout(ARENA_WIDTH * 0.5f, 110f, "EARTHQUAKE!", world.palette.accent)
          onEvent(GameEvent.TrapTrigger("QUAKE!"))
        }
      }
      BossKind.THE_TROLL_MASTER, BossKind.THE_GAME_ITSELF -> {
        if (bossEventTimer > 3.1f) {
          bossEventTimer = 0f
          glitchTimer = 0.4f
          if (boss == BossKind.THE_GAME_ITSELF) {
            controlsCurrentlyInverted = !controlsCurrentlyInverted
            spawnCallout(ARENA_WIDTH * 0.5f, 100f, if (controlsCurrentlyInverted) "I CONTROL YOU!" else "FINE, GO!", world.palette.danger)
          } else {
            spawnCallout(ARENA_WIDTH * 0.5f, 100f, "NICE TRY!", world.palette.accent)
          }
          triggerShake(0.2f, 5f)
          onEvent(GameEvent.BossTaunt)
        }
      }
      else -> Unit
    }
  }

  private fun updatePanicAndBlink(dt: Float) {
    player.blinkTimer -= dt
    if (player.blinkTimer <= 0f) {
      player.isBlinking = !player.isBlinking
      player.blinkTimer = if (player.isBlinking) 0.12f else Random.nextFloat() * 2.2f + 1.4f
    }
    val px = player.x + player.w * 0.5f
    val py = player.y + player.h * 0.5f
    var panic = false
    for (i in 0 until spikes.size) {
      val s = spikes[i]
      if (s.active) {
        val dx = px - (s.x + s.def.w * 0.5f)
        val dy = py - (s.y + s.def.h * 0.5f)
        if (dx * dx + dy * dy < 5625f) {
          panic = true
          break
        }
      }
    }
    if (!panic) {
      for (i in 0 until platforms.size) {
        val p = platforms[i]
        if (p.triggered && p.def.kind == PlatformKind.FAKE_GROUND && abs(px - (p.x + p.w * 0.5f)) < p.w * 0.6f) {
          panic = true
          break
        }
      }
    }
    player.isPanicking = panic
  }

  private fun killPlayer(cause: String, style: DeathAnimStyle) {
    if (!player.alive) return
    player.alive = false
    deathCause = cause
    player.vy = -340f
    player.deathTimer = 0f
    triggerShake(0.32f, 9f)
    flashColor = world.palette.danger
    flashAlpha = 0.55f
    if (style == DeathAnimStyle.GLITCH_SHATTER) glitchTimer = 0.5f
    spawnDustBurst(player.x + player.w * 0.5f, player.y + player.h * 0.5f, 16, world.palette.player)
    spawnDustBurst(player.x + player.w * 0.5f, player.y + player.h * 0.5f, 10, world.palette.danger)
    onEvent(GameEvent.Died(cause, style))
  }

  fun triggerShake(duration: Float, intensity: Float) {
    shakeTimer = max(shakeTimer, duration)
    shakeIntensity = max(shakeIntensity, intensity)
  }

  private fun spawnDustBurst(x: Float, y: Float, count: Int, color: Color) {
    val allowed = min(count, (48 - particles.size).coerceAtLeast(0))
    for (i in 0 until allowed) {
      val angle = Random.nextFloat() * (PI.toFloat() * 2f)
      val speed = 65f + Random.nextFloat() * 190f
      particles.add(
        Particle(
          x = x,
          y = y,
          vx = cos(angle) * speed,
          vy = sin(angle) * speed - 60f,
          size = 4f + Random.nextFloat() * 6f,
          life = 0.45f + Random.nextFloat() * 0.35f,
          maxLife = 0.8f,
          color = color,
        )
      )
    }
  }

  private fun spawnCallout(x: Float, y: Float, text: String, color: Color) {
    if (callouts.size >= 6) callouts.removeAt(0)
    callouts.add(FloatingCallout(x = x.coerceIn(70f, ARENA_WIDTH - 70f), y = y.coerceIn(36f, ARENA_HEIGHT - 36f), text = text, color = color))
  }

  private fun updateParticles(dt: Float) {
    var i = particles.size - 1
    while (i >= 0) {
      val p = particles[i]
      p.life -= dt
      if (p.life <= 0f) {
        particles.removeAt(i)
      } else {
        p.vy += p.gravity * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
      }
      i--
    }
  }

  private fun updateCallouts(dt: Float) {
    var i = callouts.size - 1
    while (i >= 0) {
      val c = callouts[i]
      c.life -= dt
      if (c.life <= 0f) {
        callouts.removeAt(i)
      } else {
        c.y += c.vy * dt
        c.vy *= 0.94f
      }
      i--
    }
  }

  private fun rectsOverlap(
    ax: Float, ay: Float, aw: Float, ah: Float,
    bx: Float, by: Float, bw: Float, bh: Float,
  ): Boolean = ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by
}
