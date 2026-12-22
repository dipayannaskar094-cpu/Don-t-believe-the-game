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
import kotlin.math.cos
import kotlin.math.sin

// Pre-allocated static geometry & colors to eliminate per-frame GC allocations
private val EyeSpots = arrayOf(Offset(170f, 118f), Offset(510f, 92f), Offset(830f, 130f))
private val EyeSideOffsets = floatArrayOf(-10f, 10f)
private val BossEyeOffsets = floatArrayOf(-68f, 68f)
private val DeadEyeOffsets = floatArrayOf(-6f, 6f)

private val SafeZoneFill = Color(0xFF194B3E)
private val SafeZoneCap = Color(0xFF1DD1A1)
private val DisappearFill = Color(0xFF3B2B54)
private val DisappearCap = Color(0xFFA55EEA)
private val MemoryFill = Color(0xFF1D4942)
private val FallingCap = Color(0xFFFECA57)
private val GravityColor = Color(0xFFA55EEA)
private val GravityTextColor = Color(0xFFD6B4FC)
private val TeleportColor = Color(0xFF00D2D3)
private val CloneColor = Color(0xFFFF6B9D)
private val SignLieBg = Color(0xFF3E242B)
private val SignOkBg = Color(0xFF23322D)
private val SignText = Color(0xFFFFF5E4)
private val PoleColor = Color(0xFFDAD3E8)
private val DarkInk = Color(0xFF16111F)
private val DoorFrame = Color(0xFF15111E)
private val WallBody = Color(0xFF2B1318)
private val SweatColor = Color(0xFF48DBFB)

private val StrokeThin = Stroke(width = 2f)
private val StrokeMed = Stroke(width = 2.5f)
private val StrokeHeavy = Stroke(width = 3f)
private val CornerSmall = CornerRadius(5f, 5f)
private val CornerMed = CornerRadius(6f, 6f)
private val CornerPlayer = CornerRadius(7f, 7f)
private val CornerDoorInner = CornerRadius(10f, 10f)
private val CornerDoorOuter = CornerRadius(14f, 14f)
private val CornerBossEye = CornerRadius(12f, 12f)

@Composable
fun GameCanvas(
  engine: GameEngine,
  frameTickProvider: () -> Int,
  modifier: Modifier = Modifier,
) {
  val labelPaint = remember {
    Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textAlign = Paint.Align.CENTER
      typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
    }
  }
  val scratchPath = remember { Path() }
  val gridPath = remember {
    Path().apply {
      val step = 50f
      var gx = step
      while (gx < ARENA_WIDTH) {
        moveTo(gx, 0f)
        lineTo(gx, ARENA_HEIGHT)
        gx += step
      }
      var gy = step
      while (gy < ARENA_HEIGHT) {
        moveTo(0f, gy)
        lineTo(ARENA_WIDTH, gy)
        gy += step
      }
    }
  }
  // Cache vertical background brushes per world ID (max 10)
  val bgBrushes = remember {
    LevelWorlds.all.associate { w ->
      w.id to Brush.verticalGradient(listOf(w.palette.bgTop, w.palette.bgBottom))
    }
  }
  val doorBrushes = remember {
    LevelWorlds.all.associate { w ->
      w.id to Brush.verticalGradient(listOf(w.palette.doorGlow, w.palette.doorGlow.copy(alpha = 0.45f)))
    }
  }

  Canvas(modifier = modifier) {
    // Deferred state read triggers GPU redraw ONLY (zero Composition/Layout work!)
    @Suppress("UNUSED_EXPRESSION")
    frameTickProvider()

    val world = engine.world
    val palette = world.palette
    val sx = size.width / ARENA_WIDTH
    val sy = size.height / ARENA_HEIGHT
    val uniformScale = minOf(sx, sy)
    val offsetX = (size.width - ARENA_WIDTH * uniformScale) * 0.5f
    val offsetY = (size.height - ARENA_HEIGHT * uniformScale) * 0.5f

    // Single full-screen gradient pass (eliminates redundant inner gradient overdraw)
    val bgBrush = bgBrushes[world.id] ?: Brush.verticalGradient(listOf(palette.bgTop, palette.bgBottom))
    drawRect(brush = bgBrush, size = size)

    // Deterministic fast shake math (zero Random allocations)
    val shakeX = if (engine.shakeTimer > 0f) sin(engine.time * 97f) * engine.shakeIntensity * uniformScale else 0f
    val shakeY = if (engine.shakeTimer > 0f) cos(engine.time * 83f) * engine.shakeIntensity * uniformScale else 0f

    withTransform({
      translate(left = offsetX + shakeX, top = offsetY + shakeY)
      scale(scaleX = uniformScale, scaleY = uniformScale, pivot = Offset.Zero)
    }) {
      drawArenaBackdrop(engine, palette, gridPath, labelPaint)
      drawTriggers(engine, labelPaint)
      drawSigns(engine, palette, labelPaint)
      drawPlatforms(engine, palette, scratchPath, labelPaint)
      drawCheckpoints(engine, palette, scratchPath, labelPaint)
      drawDoors(engine, palette, doorBrushes[world.id])
      drawSpikes(engine, palette, scratchPath)
      drawMovingWall(engine, palette)
      drawGhostClone(engine)
      drawPlayer(engine, palette)
      drawParticles(engine)
      drawCallouts(engine, labelPaint)

      if (engine.glitchTimer > 0f || engine.controlsCurrentlyInverted) {
        val scanAlpha = if (engine.glitchTimer > 0f) 0.24f else 0.08f
        val scanColor = palette.danger.copy(alpha = scanAlpha)
        for (i in 0 until 10) {
          val y = (i * 54f + engine.time * 220f) % ARENA_HEIGHT
          drawRect(color = scanColor, topLeft = Offset(0f, y), size = Size(ARENA_WIDTH, 4f))
        }
      }

      if (engine.flashAlpha > 0f) {
        drawRect(
          color = engine.flashColor.copy(alpha = engine.flashAlpha),
          topLeft = Offset.Zero,
          size = Size(ARENA_WIDTH, ARENA_HEIGHT),
        )
      }

      drawRect(
        color = palette.accent.copy(alpha = 0.28f),
        topLeft = Offset.Zero,
        size = Size(ARENA_WIDTH, ARENA_HEIGHT),
        style = StrokeHeavy,
      )
    }
  }
}

private fun DrawScope.drawArenaBackdrop(
  engine: GameEngine,
  palette: WorldPalette,
  gridPath: Path,
  labelPaint: Paint,
) {
  // Single GPU path draw for the entire grid
  drawPath(path = gridPath, color = palette.grid.copy(alpha = 0.42f), style = StrokeThin)

  val px = engine.player.x + engine.player.w * 0.5f
  val py = engine.player.y + engine.player.h * 0.5f
  val eyeWhite = palette.accent.copy(alpha = 0.16f)

  for (idx in EyeSpots.indices) {
    val spot = EyeSpots[idx]
    val blink = sin(engine.time * 1.1f + idx * 2.4f) > 0.96f
    if (!blink) {
      val dx = ((px - spot.x) / ARENA_WIDTH) * 4.5f
      val dy = ((py - spot.y) / ARENA_HEIGHT) * 3.5f
      for (side in EyeSideOffsets) {
        drawOval(color = eyeWhite, topLeft = Offset(spot.x + side - 6f, spot.y - 4f), size = Size(12f, 8f))
        drawCircle(color = palette.bgBottom, radius = 2.6f, center = Offset(spot.x + side + dx, spot.y + dy))
      }
    }
  }

  if (engine.level.bossKind != BossKind.NONE) {
    val bx = ARENA_WIDTH * 0.5f
    val by = 165f + sin(engine.time * 2.2f) * 8f
    val dx = ((px - bx) / ARENA_WIDTH) * 18f
    val dy = ((py - by) / ARENA_HEIGHT) * 12f
    val bossSocket = palette.danger.copy(alpha = 0.22f)
    val bossPupil = palette.danger.copy(alpha = 0.72f)
    for (side in BossEyeOffsets) {
      drawRoundRect(
        color = bossSocket,
        topLeft = Offset(bx + side - 34f, by - 20f),
        size = Size(68f, 38f),
        cornerRadius = CornerBossEye,
      )
      drawCircle(color = bossPupil, radius = 10f, center = Offset(bx + side + dx, by + dy))
    }
    labelPaint.color = palette.danger.copy(alpha = 0.35f).toArgb()
    labelPaint.textSize = 22f
    drawContext.canvas.nativeCanvas.drawText(engine.world.bossName, bx, by + 62f, labelPaint)
  }

  val moteColor = palette.accent.copy(alpha = 0.14f)
  for (i in 0 until 10) {
    val mx = (i * 107f + engine.time * (12f + (i and 3) * 4f)) % ARENA_WIDTH
    val my = (i * 59f + sin(engine.time * 0.7f + i) * 26f + ARENA_HEIGHT) % ARENA_HEIGHT
    drawRect(color = moteColor, topLeft = Offset(mx, my), size = Size(4f, 4f))
  }
}

private fun DrawScope.drawTriggers(engine: GameEngine, labelPaint: Paint) {
  val list = engine.triggers
  for (i in 0 until list.size) {
    val d = list[i].def
    when (d.kind) {
      TrapKind.GRAVITY_SWITCH -> {
        val pulse = 0.45f + abs(sin(engine.time * 4f)) * 0.35f
        drawRect(color = GravityColor.copy(alpha = pulse * 0.22f), topLeft = Offset(d.x, d.y), size = Size(d.w, d.h))
        drawRect(color = GravityColor.copy(alpha = pulse * 0.6f), topLeft = Offset(d.x, d.y), size = Size(d.w, d.h), style = StrokeThin)
        labelPaint.color = GravityTextColor.copy(alpha = 0.85f).toArgb()
        labelPaint.textSize = 20f
        drawContext.canvas.nativeCanvas.drawText("⇅", d.x + d.w * 0.5f, d.y + d.h * 0.5f, labelPaint)
      }
      TrapKind.TELEPORT_TRAP -> {
        val cx = d.x + d.w * 0.5f
        val cy = d.y + d.h * 0.5f
        val r = 20f + sin(engine.time * 6f) * 3f
        drawCircle(color = TeleportColor.copy(alpha = 0.22f), radius = r, center = Offset(cx, cy))
        drawCircle(color = TeleportColor, radius = r * 0.68f, center = Offset(cx, cy), style = StrokeHeavy)
      }
      else -> Unit
    }
  }
}

private fun DrawScope.drawSigns(engine: GameEngine, palette: WorldPalette, labelPaint: Paint) {
  val signs = engine.level.signs
  if (signs.isEmpty()) return
  val textArgb = SignText.toArgb()
  labelPaint.textSize = 11.5f
  labelPaint.color = textArgb
  for (i in 0 until signs.size) {
    val s = signs[i]
    drawRect(color = palette.platformFill.copy(alpha = 0.9f), topLeft = Offset(s.x - 3f, s.y + 18f), size = Size(6f, 26f))
    drawRoundRect(
      color = if (s.isLie) SignLieBg else SignOkBg,
      topLeft = Offset(s.x - 56f, s.y - 6f),
      size = Size(112f, 26f),
      cornerRadius = CornerMed,
    )
    drawRoundRect(
      color = (if (s.isLie) palette.accent else palette.doorGlow).copy(alpha = 0.65f),
      topLeft = Offset(s.x - 56f, s.y - 6f),
      size = Size(112f, 26f),
      cornerRadius = CornerMed,
      style = StrokeThin,
    )
    drawContext.canvas.nativeCanvas.drawText(s.text, s.x, s.y + 11f, labelPaint)
  }
}

private fun DrawScope.drawPlatforms(
  engine: GameEngine,
  palette: WorldPalette,
  crackPath: Path,
  labelPaint: Paint,
) {
  val list = engine.platforms
  for (i in 0 until list.size) {
    val p = list[i]
    if (p.alpha <= 0.03f) continue
    val isRotating = p.def.kind == PlatformKind.ROTATING
    val left = p.x + p.shakeOffset
    val top = p.y

    val drawBody: DrawScope.() -> Unit = {
      val baseFill = when (p.def.kind) {
        PlatformKind.FAKE_SAFE_ZONE -> SafeZoneFill
        PlatformKind.DISAPPEARING -> DisappearFill
        PlatformKind.MEMORY_TILE -> MemoryFill
        else -> palette.platformFill
      }
      val capColor = when (p.def.kind) {
        PlatformKind.FAKE_SAFE_ZONE -> SafeZoneCap
        PlatformKind.INVISIBLE -> palette.accent.copy(alpha = 0.6f)
        PlatformKind.FALLING -> FallingCap
        PlatformKind.DISAPPEARING -> DisappearCap
        PlatformKind.MEMORY_TILE -> SafeZoneCap
        else -> palette.platformTop
      }

      drawRect(color = Color.Black.copy(alpha = 0.26f * p.alpha), topLeft = Offset(left + 4f, top + 5f), size = Size(p.w, p.h))
      drawRoundRect(color = baseFill.copy(alpha = p.alpha), topLeft = Offset(left, top), size = Size(p.w, p.h), cornerRadius = CornerMed)
      drawRoundRect(color = capColor.copy(alpha = p.alpha), topLeft = Offset(left, top), size = Size(p.w, minOf(9f, p.h)), cornerRadius = CornerSmall)
      drawRoundRect(color = palette.platformEdge.copy(alpha = p.alpha), topLeft = Offset(left, top), size = Size(p.w, p.h), cornerRadius = CornerMed, style = StrokeMed)

      if (p.triggered && (p.def.kind == PlatformKind.FAKE_GROUND || p.def.kind == PlatformKind.FALLING || p.def.kind == PlatformKind.FAKE_SAFE_ZONE)) {
        crackPath.reset()
        crackPath.moveTo(left + p.w * 0.28f, top)
        crackPath.lineTo(left + p.w * 0.36f, top + p.h * 0.48f)
        crackPath.lineTo(left + p.w * 0.26f, top + p.h)
        crackPath.moveTo(left + p.w * 0.68f, top)
        crackPath.lineTo(left + p.w * 0.60f, top + p.h * 0.56f)
        crackPath.lineTo(left + p.w * 0.72f, top + p.h)
        drawPath(crackPath, color = palette.danger.copy(alpha = p.alpha), style = StrokeMed)
      }

      p.def.safeLabel?.let { lbl ->
        labelPaint.color = Color.White.copy(alpha = p.alpha).toArgb()
        labelPaint.textSize = 13f
        drawContext.canvas.nativeCanvas.drawText(lbl, left + p.w * 0.5f, top + p.h * 0.66f, labelPaint)
      }
    }

    if (isRotating) {
      withTransform({
        rotate(degrees = p.angleDeg, pivot = Offset(left + p.w * 0.5f, top + p.h * 0.5f))
      }) { drawBody() }
    } else {
      drawBody()
    }
  }
}

private fun DrawScope.drawCheckpoints(
  engine: GameEngine,
  palette: WorldPalette,
  flagPath: Path,
  labelPaint: Paint,
) {
  val list = engine.checkpoints
  for (i in 0 until list.size) {
    val cp = list[i]
    val x = cp.def.x
    val y = cp.def.y
    drawRect(color = PoleColor, topLeft = Offset(x - 3f, y - 52f), size = Size(6f, 52f))
    drawRoundRect(color = palette.platformTop, topLeft = Offset(x - 10f, y - 6f), size = Size(20f, 6f), cornerRadius = CornerSmall)
    val flagColor = when {
      cp.trolled -> palette.danger
      cp.activated -> palette.doorGlow
      else -> FallingCap
    }
    val wave = sin(engine.time * 6f) * 3f
    flagPath.reset()
    flagPath.moveTo(x + 3f, y - 52f)
    flagPath.lineTo(x + 34f, y - 42f + wave)
    flagPath.lineTo(x + 3f, y - 28f)
    flagPath.close()
    drawPath(flagPath, color = flagColor)
    if (cp.trolled) {
      labelPaint.color = palette.danger.toArgb()
      labelPaint.textSize = 12f
      drawContext.canvas.nativeCanvas.drawText("NOPE", x + 10f, y - 60f, labelPaint)
    }
  }
}

private fun DrawScope.drawDoors(engine: GameEngine, palette: WorldPalette, doorBrush: Brush?) {
  val list = engine.doors
  val glowAlpha = 0.24f + abs(sin(engine.time * 3f)) * 0.16f
  val auraColor = palette.doorGlow.copy(alpha = glowAlpha)
  for (i in 0 until list.size) {
    val door = list[i]
    if (door.disappeared) continue
    val x = door.x
    val y = door.y
    val w = door.def.w
    val h = door.def.h
    val wiggle = if (door.laughTimer > 0f) sin(engine.time * 42f) * 5f else 0f

    drawOval(color = auraColor, topLeft = Offset(x - 12f + wiggle, y - 10f), size = Size(w + 24f, h + 18f))
    drawRoundRect(color = DoorFrame, topLeft = Offset(x - 4f + wiggle, y - 4f), size = Size(w + 8f, h + 4f), cornerRadius = CornerDoorOuter)
    if (door.openProgress > 0f || doorBrush == null) {
      drawRoundRect(color = Color.White, topLeft = Offset(x + 2f + wiggle, y + 3f), size = Size(w - 4f, h - 3f), cornerRadius = CornerDoorInner)
    } else {
      drawRoundRect(brush = doorBrush, topLeft = Offset(x + 2f + wiggle, y + 3f), size = Size(w - 4f, h - 3f), cornerRadius = CornerDoorInner)
    }
    drawCircle(color = DarkInk, radius = 4f, center = Offset(x + w - 11f + wiggle, y + h * 0.56f))
    if (door.def.kind == DoorKind.FAKE_RUNAWAY && door.laughTimer > 0f) {
      drawLine(SignText, Offset(x + 12f, y + h), Offset(x + 6f, y + h + 12f), strokeWidth = 4f)
      drawLine(SignText, Offset(x + w - 12f, y + h), Offset(x + w - 6f, y + h + 12f), strokeWidth = 4f)
    }
  }
}

private fun DrawScope.drawSpikes(engine: GameEngine, palette: WorldPalette, path: Path) {
  val list = engine.spikes
  for (i in 0 until list.size) {
    val s = list[i]
    if (s.alpha <= 0.04f || s.progress <= 0.05f) continue
    val count = (s.def.w / 18f).toInt().coerceAtLeast(1)
    val toothW = s.def.w / count
    val toothH = s.def.h * s.progress
    val fill = palette.danger.copy(alpha = s.alpha)
    val outline = DarkInk.copy(alpha = s.alpha)

    path.reset()
    for (t in 0 until count) {
      val sx = s.x + t * toothW
      when (s.def.direction) {
        SpikeDirection.UP -> {
          path.moveTo(sx, s.y + s.def.h)
          path.lineTo(sx + toothW * 0.5f, s.y + s.def.h - toothH)
          path.lineTo(sx + toothW, s.y + s.def.h)
        }
        SpikeDirection.DOWN -> {
          path.moveTo(sx, s.y)
          path.lineTo(sx + toothW * 0.5f, s.y + toothH)
          path.lineTo(sx + toothW, s.y)
        }
        SpikeDirection.LEFT -> {
          path.moveTo(sx + s.def.w, s.y)
          path.lineTo(sx + s.def.w - toothH, s.y + s.def.h * 0.5f)
          path.lineTo(sx + s.def.w, s.y + s.def.h)
        }
        SpikeDirection.RIGHT -> {
          path.moveTo(sx, s.y)
          path.lineTo(sx + toothH, s.y + s.def.h * 0.5f)
          path.lineTo(sx, s.y + s.def.h)
        }
      }
      path.close()
    }
    drawPath(path, color = fill)
    drawPath(path, color = outline, style = StrokeThin)
  }
}

private fun DrawScope.drawMovingWall(engine: GameEngine, palette: WorldPalette) {
  if (engine.movingWallX <= -55f) return
  val wx = engine.movingWallX
  drawRect(color = WallBody, topLeft = Offset(wx - 24f, 0f), size = Size(60f, ARENA_HEIGHT))
  var y = -20f
  while (y < ARENA_HEIGHT + 20f) {
    drawLine(color = palette.danger, start = Offset(wx + 4f, y), end = Offset(wx + 36f, y + 22f), strokeWidth = 7f)
    y += 34f
  }
  drawLine(palette.danger, Offset(wx + 36f, 0f), Offset(wx + 36f, ARENA_HEIGHT), strokeWidth = 4f)
}

private fun DrawScope.drawGhostClone(engine: GameEngine) {
  val g = engine.ghostPos ?: return
  if (!engine.ghostActive) return
  drawRoundRect(color = CloneColor.copy(alpha = 0.52f), topLeft = Offset(g.x, g.y), size = Size(PLAYER_WIDTH, PLAYER_HEIGHT), cornerRadius = CornerPlayer)
  drawRoundRect(color = CloneColor, topLeft = Offset(g.x, g.y), size = Size(PLAYER_WIDTH, PLAYER_HEIGHT), cornerRadius = CornerPlayer, style = StrokeThin)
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

    if (p.alive && abs(p.vx) > 20f) {
      val legSwing = sin(p.runCycle) * 5f
      drawRoundRect(color = DarkInk, topLeft = Offset(-hw + 3f, hh - 4f + legSwing * 0.5f), size = Size(7f, 7f), cornerRadius = CornerSmall)
      drawRoundRect(color = DarkInk, topLeft = Offset(hw - 10f, hh - 4f - legSwing * 0.5f), size = Size(7f, 7f), cornerRadius = CornerSmall)
    }

    drawRoundRect(color = palette.player, topLeft = Offset(-hw, -hh), size = Size(p.w, p.h), cornerRadius = CornerPlayer)
    drawRect(color = Color.White.copy(alpha = 0.24f), topLeft = Offset(-hw + 4f, -hh + 3f), size = Size(p.w - 8f, 6f))
    drawRoundRect(color = DarkInk, topLeft = Offset(-hw, -hh), size = Size(p.w, p.h), cornerRadius = CornerPlayer, style = StrokeMed)

    val lookX = if (p.facingRight) 3.5f else -3.5f
    val eyeY = -3f
    if (!p.alive) {
      for (ex in DeadEyeOffsets) {
        drawLine(DarkInk, Offset(ex - 3f, eyeY - 3f), Offset(ex + 3f, eyeY + 3f), strokeWidth = 2.5f)
        drawLine(DarkInk, Offset(ex + 3f, eyeY - 3f), Offset(ex - 3f, eyeY + 3f), strokeWidth = 2.5f)
      }
    } else if (p.isBlinking) {
      drawLine(DarkInk, Offset(-9f + lookX, eyeY), Offset(-3f + lookX, eyeY), strokeWidth = 2.4f)
      drawLine(DarkInk, Offset(3f + lookX, eyeY), Offset(9f + lookX, eyeY), strokeWidth = 2.4f)
    } else {
      val eyeR = if (p.isPanicking) 4.6f else 3.8f
      drawCircle(Color.White, eyeR, Offset(-5.5f + lookX, eyeY))
      drawCircle(Color.White, eyeR, Offset(5.5f + lookX, eyeY))
      val pupilR = if (p.isPanicking) 1.6f else 2.0f
      drawCircle(DarkInk, pupilR, Offset(-5.0f + lookX * 1.15f, eyeY))
      drawCircle(DarkInk, pupilR, Offset(6.0f + lookX * 1.15f, eyeY))
    }

    if (p.alive) {
      if (p.isPanicking) {
        drawOval(DarkInk, Offset(-3.5f + lookX, 5f), Size(7f, 6f))
        drawOval(SweatColor, Offset(hw - 3f, -hh + 1f), Size(5f, 8f))
      } else {
        drawLine(DarkInk, Offset(-4f + lookX, 7f), Offset(4f + lookX, 7f), strokeWidth = 2.3f)
      }
    }
  }
}

private fun DrawScope.drawParticles(engine: GameEngine) {
  val list = engine.particles
  for (i in 0 until list.size) {
    val pt = list[i]
    val alpha = (pt.life / pt.maxLife).coerceIn(0f, 1f)
    drawRect(
      color = pt.color.copy(alpha = alpha),
      topLeft = Offset(pt.x - pt.size * 0.5f, pt.y - pt.size * 0.5f),
      size = Size(pt.size, pt.size),
    )
  }
}

private fun DrawScope.drawCallouts(engine: GameEngine, labelPaint: Paint) {
  val list = engine.callouts
  if (list.isEmpty()) return
  labelPaint.textSize = 18f
  val canvas = drawContext.canvas.nativeCanvas
  for (i in 0 until list.size) {
    val c = list[i]
    val alpha = (c.life / c.maxLife).coerceIn(0f, 1f)
    labelPaint.color = Color.Black.copy(alpha = alpha * 0.7f).toArgb()
    canvas.drawText(c.text, c.x + 2f, c.y + 2f, labelPaint)
    labelPaint.color = c.color.copy(alpha = alpha).toArgb()
    canvas.drawText(c.text, c.x, c.y, labelPaint)
  }
}
