package com.example.game

import android.graphics.Paint
import android.graphics.Typeface
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import kotlin.math.abs
import kotlin.math.sin
import kotlin.random.Random

@Composable
fun GameCanvas(
  engine: GameEngine,
  frameTick: Int,
  modifier: Modifier = Modifier,
) {
  val labelPaint = remember {
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textAlign = Paint.Align.CENTER
      typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
    }
  }

  Canvas(modifier = modifier) {
    // Reading frameTick guarantees Compose redraws every simulation tick
    @Suppress("UNUSED_EXPRESSION")
    frameTick

    val world = engine.world
    val palette = world.palette
    val sx = size.width / ARENA_WIDTH
    val sy = size.height / ARENA_HEIGHT
    val uniformScale = minOf(sx, sy)
    val offsetX = (size.width - ARENA_WIDTH * uniformScale) * 0.5f
    val offsetY = (size.height - ARENA_HEIGHT * uniformScale) * 0.5f

    // Full background fill outside letterbox
    drawRect(
      brush = Brush.verticalGradient(listOf(palette.bgTop, palette.bgBottom)),
      size = size,
    )

    val shakeX = if (engine.shakeTimer > 0f) {
      (Random.nextFloat() * 2f - 1f) * engine.shakeIntensity * uniformScale
    } else 0f
    val shakeY = if (engine.shakeTimer > 0f) {
      (Random.nextFloat() * 2f - 1f) * engine.shakeIntensity * uniformScale
    } else 0f

    withTransform({
      translate(left = offsetX + shakeX, top = offsetY + shakeY)
      scale(scaleX = uniformScale, scaleY = uniformScale, pivot = Offset.Zero)
    }) {
      drawArenaBackdrop(engine, palette, labelPaint)
      drawTriggers(engine, palette, labelPaint)
      drawSigns(engine, palette, labelPaint)
      drawPlatforms(engine, palette, labelPaint)
      drawCheckpoints(engine, palette, labelPaint)
      drawDoors(engine, palette)
      drawSpikes(engine, palette)
      drawMovingWall(engine, palette)
      drawGhostClone(engine)
      drawPlayer(engine, palette)
      drawParticles(engine)
      drawCallouts(engine, labelPaint)

      // Subtle glitch scanlines on troll/glitch events
      if (engine.glitchTimer > 0f || engine.controlsCurrentlyInverted) {
        val scanAlpha = if (engine.glitchTimer > 0f) 0.24f else 0.08f
        for (i in 0 until 14) {
          val y = ((i * 41f + engine.time * 220f) % ARENA_HEIGHT)
          drawRect(
            color = palette.danger.copy(alpha = scanAlpha),
            topLeft = Offset(0f, y),
            size = Size(ARENA_WIDTH, 4f),
          )
        }
      }

      // Flash tint overlay
      if (engine.flashAlpha > 0f) {
        drawRect(
          color = engine.flashColor.copy(alpha = engine.flashAlpha),
          topLeft = Offset.Zero,
          size = Size(ARENA_WIDTH, ARENA_HEIGHT),
        )
      }

      // Crisp arena border frame
      drawRect(
        color = palette.accent.copy(alpha = 0.28f),
        topLeft = Offset.Zero,
        size = Size(ARENA_WIDTH, ARENA_HEIGHT),
        style = Stroke(width = 3f),
      )
    }
  }
}

private fun DrawScope.drawArenaBackdrop(
  engine: GameEngine,
  palette: WorldPalette,
  labelPaint: Paint,
) {
  drawRect(
    brush = Brush.verticalGradient(listOf(palette.bgTop, palette.bgBottom)),
    topLeft = Offset.Zero,
    size = Size(ARENA_WIDTH, ARENA_HEIGHT),
  )

  // Architectural grid
  val step = 50f
  var gx = step
  while (gx < ARENA_WIDTH) {
    drawLine(palette.grid.copy(alpha = 0.45f), Offset(gx, 0f), Offset(gx, ARENA_HEIGHT), strokeWidth = 1.2f)
    gx += step
  }
  var gy = step
  while (gy < ARENA_HEIGHT) {
    drawLine(palette.grid.copy(alpha = 0.45f), Offset(0f, gy), Offset(ARENA_WIDTH, gy), strokeWidth = 1.2f)
    gy += step
  }

  // Sneaky background watching eyes (tracks the player!)
  val px = engine.player.x + engine.player.w * 0.5f
  val py = engine.player.y + engine.player.h * 0.5f
  val eyeSpots = listOf(Offset(170f, 118f), Offset(510f, 92f), Offset(830f, 130f))
  eyeSpots.forEachIndexed { idx, spot ->
    val blink = sin(engine.time * 1.1f + idx * 2.4f) > 0.96f
    if (!blink) {
      val dx = ((px - spot.x) / ARENA_WIDTH) * 4.5f
      val dy = ((py - spot.y) / ARENA_HEIGHT) * 3.5f
      for (side in listOf(-10f, 10f)) {
        drawOval(
          color = palette.accent.copy(alpha = 0.16f),
          topLeft = Offset(spot.x + side - 6f, spot.y - 4f),
          size = Size(12f, 8f),
        )
        drawCircle(
          color = palette.bgBottom,
          radius = 2.6f,
          center = Offset(spot.x + side + dx, spot.y + dy),
        )
      }
    }
  }

  // Boss huge ominous eyes in the background
  if (engine.level.bossKind != BossKind.NONE) {
    val bx = ARENA_WIDTH * 0.5f
    val by = 165f + sin(engine.time * 2.2f) * 8f
    val dx = ((px - bx) / ARENA_WIDTH) * 18f
    val dy = ((py - by) / ARENA_HEIGHT) * 12f
    for (side in listOf(-68f, 68f)) {
      drawRoundRect(
        color = palette.danger.copy(alpha = 0.22f),
        topLeft = Offset(bx + side - 34f, by - 20f),
        size = Size(68f, 38f),
        cornerRadius = CornerRadius(12f, 12f),
      )
      drawCircle(
        color = palette.danger.copy(alpha = 0.72f),
        radius = 10f,
        center = Offset(bx + side + dx, by + dy),
      )
    }
    labelPaint.color = palette.danger.copy(alpha = 0.35f).toArgb()
    labelPaint.textSize = 22f
    drawContext.canvas.nativeCanvas.drawText(engine.world.bossName, bx, by + 62f, labelPaint)
  }

  // Subtle floating dust motes
  for (i in 0 until 14) {
    val mx = ((i * 83f + engine.time * (10f + (i % 4) * 4f)) % ARENA_WIDTH)
    val my = ((i * 47f + sin(engine.time * 0.7f + i) * 28f + ARENA_HEIGHT) % ARENA_HEIGHT)
    drawCircle(
      color = palette.accent.copy(alpha = 0.14f),
      radius = if (i % 3 == 0) 3f else 2f,
      center = Offset(mx, my),
    )
  }
}

private fun DrawScope.drawTriggers(
  engine: GameEngine,
  palette: WorldPalette,
  labelPaint: Paint,
) {
  for (tr in engine.triggers) {
    val d = tr.def
    when (d.kind) {
      TrapKind.GRAVITY_SWITCH -> {
        val pulse = 0.45f + abs(sin(engine.time * 4f)) * 0.35f
        drawRect(
          color = Color(0xFFA55EEA).copy(alpha = pulse * 0.22f),
          topLeft = Offset(d.x, d.y),
          size = Size(d.w, d.h),
        )
        drawRect(
          color = Color(0xFFA55EEA).copy(alpha = pulse * 0.6f),
          topLeft = Offset(d.x, d.y),
          size = Size(d.w, d.h),
          style = Stroke(width = 2f),
        )
        labelPaint.color = Color(0xFFD6B4FC).copy(alpha = 0.85f).toArgb()
        labelPaint.textSize = 20f
        drawContext.canvas.nativeCanvas.drawText("⇅", d.x + d.w / 2f, d.y + d.h * 0.5f, labelPaint)
      }
      TrapKind.TELEPORT_TRAP -> {
        val cx = d.x + d.w / 2f
        val cy = d.y + d.h / 2f
        val r = 20f + sin(engine.time * 6f) * 3f
        drawCircle(color = Color(0xFF00D2D3).copy(alpha = 0.22f), radius = r, center = Offset(cx, cy))
        drawCircle(color = Color(0xFF00D2D3), radius = r * 0.68f, center = Offset(cx, cy), style = Stroke(3f))
      }
      else -> Unit
    }
  }
}

private fun DrawScope.drawSigns(
  engine: GameEngine,
  palette: WorldPalette,
  labelPaint: Paint,
) {
  for (s in engine.level.signs) {
    // Wooden post
    drawRect(
      color = palette.platformFill.copy(alpha = 0.9f),
      topLeft = Offset(s.x - 3f, s.y + 18f),
      size = Size(6f, 26f),
    )
    // Sign board
    drawRoundRect(
      color = if (s.isLie) Color(0xFF3E242B) else Color(0xFF23322D),
      topLeft = Offset(s.x - 56f, s.y - 6f),
      size = Size(112f, 26f),
      cornerRadius = CornerRadius(6f, 6f),
    )
    drawRoundRect(
      color = (if (s.isLie) palette.accent else palette.doorGlow).copy(alpha = 0.65f),
      topLeft = Offset(s.x - 56f, s.y - 6f),
      size = Size(112f, 26f),
      cornerRadius = CornerRadius(6f, 6f),
      style = Stroke(2f),
    )
    labelPaint.color = Color(0xFFFFF5E4).toArgb()
    labelPaint.textSize = 11.5f
    drawContext.canvas.nativeCanvas.drawText(s.text, s.x, s.y + 11f, labelPaint)
  }
}

private fun DrawScope.drawPlatforms(
  engine: GameEngine,
  palette: WorldPalette,
  labelPaint: Paint,
) {
  for (p in engine.platforms) {
    if (p.alpha <= 0.03f) continue
    val isRotating = p.def.kind == PlatformKind.ROTATING
    val cx = p.x + p.w * 0.5f + p.shakeOffset
    val cy = p.y + p.h * 0.5f

    withTransform({
      if (isRotating) rotate(degrees = p.angleDeg, pivot = Offset(cx, cy))
    }) {
      val left = p.x + p.shakeOffset
      val top = p.y

      val baseFill = when (p.def.kind) {
        PlatformKind.FAKE_SAFE_ZONE -> Color(0xFF194B3E)
        PlatformKind.DISAPPEARING -> Color(0xFF3B2B54)
        PlatformKind.MEMORY_TILE -> Color(0xFF1D4942)
        else -> palette.platformFill
      }
      val capColor = when (p.def.kind) {
        PlatformKind.FAKE_SAFE_ZONE -> Color(0xFF1DD1A1)
        PlatformKind.INVISIBLE -> palette.accent.copy(alpha = 0.6f)
        PlatformKind.FALLING -> Color(0xFFFECA57)
        PlatformKind.DISAPPEARING -> Color(0xFFA55EEA)
        PlatformKind.MEMORY_TILE -> Color(0xFF1DD1A1)
        else -> palette.platformTop
      }

      // Drop shadow
      drawRoundRect(
        color = Color.Black.copy(alpha = 0.28f * p.alpha),
        topLeft = Offset(left + 4f, top + 5f),
        size = Size(p.w, p.h),
        cornerRadius = CornerRadius(6f, 6f),
      )

      // Body
      drawRoundRect(
        color = baseFill.copy(alpha = p.alpha),
        topLeft = Offset(left, top),
        size = Size(p.w, p.h),
        cornerRadius = CornerRadius(6f, 6f),
      )

      // Top highlight cap
      drawRoundRect(
        color = capColor.copy(alpha = p.alpha),
        topLeft = Offset(left, top),
        size = Size(p.w, minOf(9f, p.h)),
        cornerRadius = CornerRadius(5f, 5f),
      )

      // Crisp border
      drawRoundRect(
        color = palette.platformEdge.copy(alpha = p.alpha),
        topLeft = Offset(left, top),
        size = Size(p.w, p.h),
        cornerRadius = CornerRadius(6f, 6f),
        style = Stroke(width = 2.5f),
      )

      // Cracks on triggered fake/falling ground
      if (p.triggered && (p.def.kind == PlatformKind.FAKE_GROUND || p.def.kind == PlatformKind.FALLING || p.def.kind == PlatformKind.FAKE_SAFE_ZONE)) {
        val crackPath = Path().apply {
          moveTo(left + p.w * 0.28f, top)
          lineTo(left + p.w * 0.36f, top + p.h * 0.48f)
          lineTo(left + p.w * 0.26f, top + p.h)
          moveTo(left + p.w * 0.68f, top)
          lineTo(left + p.w * 0.60f, top + p.h * 0.56f)
          lineTo(left + p.w * 0.72f, top + p.h)
        }
        drawPath(crackPath, color = palette.danger.copy(alpha = p.alpha), style = Stroke(width = 2.5f))
      }

      // SAFE sign label on Fake Safe Zone
      p.def.safeLabel?.let { lbl ->
        labelPaint.color = Color.White.copy(alpha = p.alpha).toArgb()
        labelPaint.textSize = 13f
        drawContext.canvas.nativeCanvas.drawText(lbl, left + p.w * 0.5f, top + p.h * 0.66f, labelPaint)
      }
    }
  }
}

private fun DrawScope.drawCheckpoints(
  engine: GameEngine,
  palette: WorldPalette,
  labelPaint: Paint,
) {
  for (cp in engine.checkpoints) {
    val x = cp.def.x
    val y = cp.def.y
    // Pole
    drawRect(
      color = Color(0xFFDAD3E8),
      topLeft = Offset(x - 3f, y - 52f),
      size = Size(6f, 52f),
    )
    // Base
    drawRoundRect(
      color = palette.platformTop,
      topLeft = Offset(x - 10f, y - 6f),
      size = Size(20f, 6f),
      cornerRadius = CornerRadius(3f, 3f),
    )
    val flagColor = when {
      cp.trolled -> palette.danger
      cp.activated -> palette.doorGlow
      else -> Color(0xFFFECA57)
    }
    val wave = sin(engine.time * 6f) * 3f
    val flagPath = Path().apply {
      moveTo(x + 3f, y - 52f)
      lineTo(x + 34f, y - 42f + wave)
      lineTo(x + 3f, y - 28f)
      close()
    }
    drawPath(flagPath, color = flagColor)
    if (cp.trolled) {
      labelPaint.color = palette.danger.toArgb()
      labelPaint.textSize = 12f
      drawContext.canvas.nativeCanvas.drawText("NOPE", x + 10f, y - 60f, labelPaint)
    }
  }
}

private fun DrawScope.drawDoors(
  engine: GameEngine,
  palette: WorldPalette,
) {
  for (door in engine.doors) {
    if (door.disappeared) continue
    val x = door.x
    val y = door.y
    val w = door.def.w
    val h = door.def.h
    val wiggle = if (door.laughTimer > 0f) sin(engine.time * 42f) * 5f else 0f
    val glowAlpha = 0.24f + abs(sin(engine.time * 3f)) * 0.16f

    // Warm exit aura
    drawOval(
      color = palette.doorGlow.copy(alpha = glowAlpha),
      topLeft = Offset(x - 12f + wiggle, y - 10f),
      size = Size(w + 24f, h + 18f),
    )
    // Arch frame
    drawRoundRect(
      color = Color(0xFF15111E),
      topLeft = Offset(x - 4f + wiggle, y - 4f),
      size = Size(w + 8f, h + 4f),
      cornerRadius = CornerRadius(14f, 14f),
    )
    // Glowing inner doorway
    drawRoundRect(
      brush = Brush.verticalGradient(
        listOf(
          if (door.openProgress > 0f) Color.White else palette.doorGlow,
          palette.doorGlow.copy(alpha = 0.45f),
        )
      ),
      topLeft = Offset(x + 2f + wiggle, y + 3f),
      size = Size(w - 4f, h - 3f),
      cornerRadius = CornerRadius(10f, 10f),
    )
    // Door knob / tiny cheeky gleam
    drawCircle(
      color = Color(0xFF1A1625),
      radius = 4f,
      center = Offset(x + w - 11f + wiggle, y + h * 0.56f),
    )
    // Runaway doors show sneaky little legs when laughing!
    if (door.def.kind == DoorKind.FAKE_RUNAWAY && door.laughTimer > 0f) {
      drawLine(Color(0xFFFFF5E4), Offset(x + 12f, y + h), Offset(x + 6f, y + h + 12f), strokeWidth = 4f)
      drawLine(Color(0xFFFFF5E4), Offset(x + w - 12f, y + h), Offset(x + w - 6f, y + h + 12f), strokeWidth = 4f)
    }
  }
}

private fun DrawScope.drawSpikes(
  engine: GameEngine,
  palette: WorldPalette,
) {
  for (s in engine.spikes) {
    if (s.alpha <= 0.04f || s.progress <= 0.05f) continue
    val count = (s.def.w / 18f).toInt().coerceAtLeast(1)
    val toothW = s.def.w / count
    val toothH = s.def.h * s.progress

    for (i in 0 until count) {
      val sx = s.x + i * toothW
      val path = Path().apply {
        when (s.def.direction) {
          SpikeDirection.UP -> {
            moveTo(sx, s.y + s.def.h)
            lineTo(sx + toothW * 0.5f, s.y + s.def.h - toothH)
            lineTo(sx + toothW, s.y + s.def.h)
          }
          SpikeDirection.DOWN -> {
            moveTo(sx, s.y)
            lineTo(sx + toothW * 0.5f, s.y + toothH)
            lineTo(sx + toothW, s.y)
          }
          SpikeDirection.LEFT -> {
            moveTo(sx + s.def.w, s.y)
            lineTo(sx + s.def.w - toothH, s.y + s.def.h * 0.5f)
            lineTo(sx + s.def.w, s.y + s.def.h)
          }
          SpikeDirection.RIGHT -> {
            moveTo(sx, s.y)
            lineTo(sx + toothH, s.y + s.def.h * 0.5f)
            lineTo(sx, s.y + s.def.h)
          }
        }
        close()
      }
      drawPath(path, color = palette.danger.copy(alpha = s.alpha))
      drawPath(path, color = Color(0xFF1A1014).copy(alpha = s.alpha), style = Stroke(width = 2f))
    }
  }
}

private fun DrawScope.drawMovingWall(engine: GameEngine, palette: WorldPalette) {
  if (engine.movingWallX <= -55f) return
  val wx = engine.movingWallX
  drawRect(
    color = Color(0xFF2B1318),
    topLeft = Offset(wx - 24f, 0f),
    size = Size(60f, ARENA_HEIGHT),
  )
  // Warning hazard stripes
  var y = -20f
  while (y < ARENA_HEIGHT + 20f) {
    drawLine(
      color = palette.danger,
      start = Offset(wx + 4f, y),
      end = Offset(wx + 36f, y + 22f),
      strokeWidth = 7f,
    )
    y += 34f
  }
  drawLine(palette.danger, Offset(wx + 36f, 0f), Offset(wx + 36f, ARENA_HEIGHT), strokeWidth = 4f)
}

private fun DrawScope.drawGhostClone(engine: GameEngine) {
  val g = engine.ghostPos ?: return
  if (!engine.ghostActive) return
  val color = Color(0xFFFF6B9D)
  drawRoundRect(
    color = color.copy(alpha = 0.52f),
    topLeft = Offset(g.x, g.y),
    size = Size(PLAYER_WIDTH, PLAYER_HEIGHT),
    cornerRadius = CornerRadius(7f, 7f),
  )
  drawRoundRect(
    color = color,
    topLeft = Offset(g.x, g.y),
    size = Size(PLAYER_WIDTH, PLAYER_HEIGHT),
    cornerRadius = CornerRadius(7f, 7f),
    style = Stroke(2.2f),
  )
  val eyeOffX = if (g.facingRight) 4f else -4f
  drawCircle(Color.White, 3.2f, Offset(g.x + 9f + eyeOffX, g.y + 12f))
  drawCircle(Color.White, 3.2f, Offset(g.x + 19f + eyeOffX, g.y + 12f))
}

private fun DrawScope.drawPlayer(engine: GameEngine, palette: WorldPalette) {
  val p = engine.player
  val cx = p.x + p.w * 0.5f
  val cy = p.y + p.h * 0.5f

  withTransform({
    translate(left = cx, top = cy)
    if (!p.alive) {
      rotate(degrees = p.deathRotation, pivot = Offset.Zero)
    } else if (p.gravityInverted) {
      scale(scaleX = p.scaleX, scaleY = -p.scaleY, pivot = Offset.Zero)
    } else {
      scale(scaleX = p.scaleX, scaleY = p.scaleY, pivot = Offset.Zero)
    }
  }) {
    val hw = p.w * 0.5f
    val hh = p.h * 0.5f

    // Running little feet
    if (p.alive && abs(p.vx) > 20f) {
      val legSwing = sin(p.runCycle) * 5f
      drawRoundRect(
        color = Color(0xFF1A1625),
        topLeft = Offset(-hw + 3f, hh - 4f + legSwing * 0.5f),
        size = Size(7f, 7f),
        cornerRadius = CornerRadius(3f, 3f),
      )
      drawRoundRect(
        color = Color(0xFF1A1625),
        topLeft = Offset(hw - 10f, hh - 4f - legSwing * 0.5f),
        size = Size(7f, 7f),
        cornerRadius = CornerRadius(3f, 3f),
      )
    }

    // Body shadow/outline
    drawRoundRect(
      color = palette.player,
      topLeft = Offset(-hw, -hh),
      size = Size(p.w, p.h),
      cornerRadius = CornerRadius(7f, 7f),
    )
    // Inner top sheen
    drawRoundRect(
      color = Color.White.copy(alpha = 0.25f),
      topLeft = Offset(-hw + 3f, -hh + 3f),
      size = Size(p.w - 6f, 7f),
      cornerRadius = CornerRadius(4f, 4f),
    )
    drawRoundRect(
      color = Color(0xFF16111F),
      topLeft = Offset(-hw, -hh),
      size = Size(p.w, p.h),
      cornerRadius = CornerRadius(7f, 7f),
      style = Stroke(width = 2.6f),
    )

    // Expressive eyes
    val lookX = if (p.facingRight) 3.5f else -3.5f
    val eyeY = -3f
    if (!p.alive) {
      // X X dead eyes!
      for (ex in listOf(-6f, 6f)) {
        drawLine(Color(0xFF16111F), Offset(ex - 3f, eyeY - 3f), Offset(ex + 3f, eyeY + 3f), strokeWidth = 2.5f)
        drawLine(Color(0xFF16111F), Offset(ex + 3f, eyeY - 3f), Offset(ex - 3f, eyeY + 3f), strokeWidth = 2.5f)
      }
    } else if (p.isBlinking) {
      drawLine(Color(0xFF16111F), Offset(-9f + lookX, eyeY), Offset(-3f + lookX, eyeY), strokeWidth = 2.4f)
      drawLine(Color(0xFF16111F), Offset(3f + lookX, eyeY), Offset(9f + lookX, eyeY), strokeWidth = 2.4f)
    } else {
      val eyeR = if (p.isPanicking) 4.6f else 3.8f
      drawCircle(Color.White, eyeR, Offset(-5.5f + lookX, eyeY))
      drawCircle(Color.White, eyeR, Offset(5.5f + lookX, eyeY))
      drawCircle(Color(0xFF16111F), if (p.isPanicking) 1.6f else 2.0f, Offset(-5.0f + lookX * 1.15f, eyeY))
      drawCircle(Color(0xFF16111F), if (p.isPanicking) 1.6f else 2.0f, Offset(6.0f + lookX * 1.15f, eyeY))
    }

    // Mouth / smile / panic "O"
    if (p.alive) {
      if (p.isPanicking) {
        drawOval(Color(0xFF16111F), Offset(-3.5f + lookX, 5f), Size(7f, 6f))
        // Sweat drop
        drawOval(Color(0xFF48DBFB), Offset(hw - 3f, -hh + 1f), Size(5f, 8f))
      } else {
        drawLine(
          color = Color(0xFF16111F),
          start = Offset(-4f + lookX, 7f),
          end = Offset(4f + lookX, 7f),
          strokeWidth = 2.3f,
        )
      }
    }
  }
}

private fun DrawScope.drawParticles(engine: GameEngine) {
  for (pt in engine.particles) {
    val alpha = (pt.life / pt.maxLife).coerceIn(0f, 1f)
    drawRect(
      color = pt.color.copy(alpha = alpha),
      topLeft = Offset(pt.x - pt.size * 0.5f, pt.y - pt.size * 0.5f),
      size = Size(pt.size, pt.size),
    )
  }
}

private fun DrawScope.drawCallouts(engine: GameEngine, labelPaint: Paint) {
  for (c in engine.callouts) {
    val alpha = (c.life / c.maxLife).coerceIn(0f, 1f)
    labelPaint.textSize = 18f
    labelPaint.color = Color.Black.copy(alpha = alpha * 0.7f).toArgb()
    drawContext.canvas.nativeCanvas.drawText(c.text, c.x + 2f, c.y + 2f, labelPaint)
    labelPaint.color = c.color.copy(alpha = alpha).toArgb()
    drawContext.canvas.nativeCanvas.drawText(c.text, c.x, c.y, labelPaint)
  }
}
