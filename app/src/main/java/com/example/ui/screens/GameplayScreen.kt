package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.scaleIn
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.game.GameCanvas
import com.example.game.GamePhase
import com.example.game.GameUiState
import com.example.game.GameViewModel
import com.example.game.LevelWorlds
import com.example.ui.components.ArcadeButton
import com.example.ui.components.ArcadeCard
import com.example.ui.theme.AmberPop
import com.example.ui.theme.CoralTrap
import com.example.ui.theme.CreamText
import com.example.ui.theme.GoldCrown
import com.example.ui.theme.HardShadow
import com.example.ui.theme.MintSafe
import com.example.ui.theme.MutedLilac
import com.example.ui.theme.SurfacePlum
import com.example.ui.theme.VoidPlum

@Composable
fun GameplayScreen(
  uiState: GameUiState,
  viewModel: GameViewModel,
  onExitToMenu: () -> Unit,
  onOpenLevels: () -> Unit,
) {
  BackHandler {
    if (uiState.phase == GamePhase.PLAYING) {
      viewModel.togglePause()
    } else {
      onOpenLevels()
    }
  }

  val world = LevelWorlds.forLevel(uiState.currentLevelNumber)
  val level = viewModel.engine.level
  val focusRequester = remember { FocusRequester() }

  LaunchedEffect(uiState.phase) {
    focusRequester.requestFocus()
    if (uiState.phase != GamePhase.PLAYING && uiState.phase != GamePhase.DEAD) return@LaunchedEffect
    var lastNanos = 0L
    while (true) {
      withFrameNanos { nanos ->
        if (lastNanos != 0L) {
          val dt = (nanos - lastNanos) / 1_000_000_000f
          viewModel.tick(dt)
        }
        lastNanos = nanos
      }
    }
  }

  BoxWithConstraints(
    modifier = Modifier
      .fillMaxSize()
      .background(world.palette.bgBottom)
      .focusRequester(focusRequester)
      .focusable()
      .onKeyEvent { keyEvent ->
        val down = keyEvent.type == KeyEventType.KeyDown
        val up = keyEvent.type == KeyEventType.KeyUp
        if (!down && !up) return@onKeyEvent false
        when (keyEvent.key) {
          Key.DirectionLeft, Key.A -> {
            viewModel.setLeft(down)
            true
          }
          Key.DirectionRight, Key.D -> {
            viewModel.setRight(down)
            true
          }
          Key.Spacebar, Key.W, Key.DirectionUp -> {
            if (down && uiState.phase == GamePhase.DEAD) {
              viewModel.respawnAfterDeath()
            } else {
              viewModel.setJump(down)
            }
            true
          }
          Key.Enter -> {
            if (down && uiState.phase == GamePhase.DEAD) {
              viewModel.respawnAfterDeath()
              true
            } else if (down && (uiState.phase == GamePhase.VICTORY || uiState.phase == GamePhase.BOSS_VICTORY) && uiState.currentLevelNumber < 100) {
              viewModel.nextLevel()
              true
            } else false
          }
          Key.R -> {
            if (down) viewModel.restartLevel()
            true
          }
          Key.P, Key.Escape -> {
            if (down) viewModel.togglePause()
            true
          }
          else -> false
        }
      }
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    val isLandscape = maxWidth > maxHeight
    val padSize = if (uiState.saveData.settings.largeControls) 82.dp else 72.dp

    if (isLandscape) {
      // Full-bleed horizontal gaming layout (FFM / CODM ergonomics!)
      Box(modifier = Modifier.fillMaxSize()) {
        GameCanvas(
          engine = viewModel.engine,
          frameTickProvider = { viewModel.renderTick.intValue },
          modifier = Modifier.fillMaxSize(),
        )
        GameplayHudBar(
          worldName = world.name,
          levelNumber = uiState.currentLevelNumber,
          levelTitle = level.title,
          deaths = uiState.saveData.deathsPerLevel[uiState.currentLevelNumber] ?: 0,
          accent = world.palette.accent,
          controlsInverted = uiState.controlsInverted,
          bossProgress = if (level.bossSurvivalSec > 0f) uiState.bossProgress else null,
          onRestart = { viewModel.restartLevel() },
          onPause = { viewModel.togglePause() },
          modifier = Modifier
            .align(Alignment.TopCenter)
            .widthIn(max = 680.dp)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        )
        TouchControlsRow(
          padSize = padSize + 4.dp,
          accent = world.palette.accent,
          onLeft = viewModel::setLeft,
          onRight = viewModel::setRight,
          onJump = viewModel::setJump,
          alpha = 0.62f,
          modifier = Modifier
            .align(Alignment.BottomCenter)
            .fillMaxWidth()
            .padding(horizontal = 24.dp, vertical = 18.dp),
        )
      }
    } else {
      // Crisp portrait handheld layout: HUD -> 1.85:1 Arena -> Subtitle/Troll strip -> Thumb Zone
      Column(modifier = Modifier.fillMaxSize()) {
        GameplayHudBar(
          worldName = world.name,
          levelNumber = uiState.currentLevelNumber,
          levelTitle = level.title,
          deaths = uiState.saveData.deathsPerLevel[uiState.currentLevelNumber] ?: 0,
          accent = world.palette.accent,
          controlsInverted = uiState.controlsInverted,
          bossProgress = if (level.bossSurvivalSec > 0f) uiState.bossProgress else null,
          onRestart = { viewModel.restartLevel() },
          onPause = { viewModel.togglePause() },
          modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
        )

        Spacer(Modifier.height(6.dp))

        // Arena viewport framed cleanly
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 6.dp)
            .clip(RoundedCornerShape(14.dp))
            .border(2.5.dp, world.palette.accent.copy(alpha = 0.65f), RoundedCornerShape(14.dp))
            .aspectRatio(1000f / 540f)
        ) {
          GameCanvas(
            engine = viewModel.engine,
            frameTickProvider = { viewModel.renderTick.intValue },
            modifier = Modifier.fillMaxSize(),
          )
        }

        Spacer(Modifier.height(10.dp))

        // Cheeky live level subtitle / adaptive indicator
        Column(
          modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
          horizontalAlignment = Alignment.CenterHorizontally,
        ) {
          Text(
            text = level.subtitle,
            style = MaterialTheme.typography.bodyLarge,
            color = MutedLilac,
            textAlign = TextAlign.Center,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
          )
          if (uiState.controlsInverted) {
            Spacer(Modifier.height(6.dp))
            Row(
              modifier = Modifier
                .clip(RoundedCornerShape(8.dp))
                .background(CoralTrap.copy(alpha = 0.2f))
                .border(1.5.dp, CoralTrap, RoundedCornerShape(8.dp))
                .padding(horizontal = 10.dp, vertical = 4.dp),
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Icon(Icons.Rounded.Warning, contentDescription = null, tint = CoralTrap, modifier = Modifier.size(16.dp))
              Spacer(Modifier.width(6.dp))
              Text("CONTROLS INVERTED!", style = MaterialTheme.typography.labelMedium, color = CoralTrap)
            }
          }
          Spacer(Modifier.height(8.dp))
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            TinyPill("GAME IQ ${uiState.saveData.adaptiveProfile.gameIqPercent}%", world.palette.accent)
            Spacer(Modifier.width(8.dp))
            TinyPill("TOTAL DEATHS ${uiState.saveData.totalDeaths}", CoralTrap)
          }
        }

        Spacer(Modifier.weight(1f))

        // Ergonomic thumb controls zone
        Box(
          modifier = Modifier
            .fillMaxWidth()
            .background(world.palette.bgTop.copy(alpha = 0.55f))
            .border(1.dp, world.palette.grid)
            .padding(horizontal = 18.dp, vertical = 22.dp)
        ) {
          TouchControlsRow(
            padSize = padSize,
            accent = world.palette.accent,
            onLeft = viewModel::setLeft,
            onRight = viewModel::setRight,
            onJump = viewModel::setJump,
            alpha = 1f,
            modifier = Modifier.fillMaxWidth(),
          )
        }
      }
    }

    // Overlays: Death Troll / Pause / Victory
    when (uiState.phase) {
      GamePhase.DEAD -> DeathTrollOverlay(
        uiState = uiState,
        onRetry = { viewModel.respawnAfterDeath() },
        onRestartFull = { viewModel.restartLevel() },
      )
      GamePhase.PAUSED -> PauseOverlay(
        uiState = uiState,
        onResume = { viewModel.togglePause() },
        onRestart = { viewModel.restartLevel() },
        onLevels = onOpenLevels,
        onMenu = onExitToMenu,
      )
      GamePhase.VICTORY, GamePhase.BOSS_VICTORY -> VictoryOverlay(
        isBoss = uiState.phase == GamePhase.BOSS_VICTORY,
        levelNumber = uiState.currentLevelNumber,
        runDeaths = uiState.levelRunDeaths,
        bestDeaths = uiState.saveData.bestDeathsPerLevel[uiState.currentLevelNumber] ?: uiState.levelRunDeaths,
        onNext = { viewModel.nextLevel() },
        onReplay = { viewModel.restartLevel() },
        onLevels = onOpenLevels,
      )
      GamePhase.PLAYING -> Unit
    }
  }
}

@Composable
private fun GameplayHudBar(
  worldName: String,
  levelNumber: Int,
  levelTitle: String,
  deaths: Int,
  accent: Color,
  controlsInverted: Boolean,
  bossProgress: Float?,
  onRestart: () -> Unit,
  onPause: () -> Unit,
  modifier: Modifier = Modifier,
) {
  Column(modifier = modifier.fillMaxWidth()) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .clip(RoundedCornerShape(12.dp))
        .background(VoidPlum.copy(alpha = 0.85f))
        .border(1.5.dp, accent.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
        .padding(horizontal = 6.dp, vertical = 4.dp),
      verticalAlignment = Alignment.CenterVertically,
    ) {
      IconButton(onClick = onPause, modifier = Modifier.testTag("pause_button")) {
        Icon(Icons.Rounded.Pause, contentDescription = stringResource(R.string.action_pause), tint = CreamText)
      }
      Column(modifier = Modifier.weight(1f)) {
        Text(
          text = "LV $levelNumber  •  $levelTitle",
          style = MaterialTheme.typography.labelLarge,
          color = accent,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
        Text(
          text = if (controlsInverted) "CONTROLS FLIPPED!" else worldName,
          style = MaterialTheme.typography.labelSmall,
          color = if (controlsInverted) CoralTrap else MutedLilac,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
      Box(
        modifier = Modifier
          .clip(RoundedCornerShape(8.dp))
          .background(CoralTrap.copy(alpha = 0.22f))
          .border(1.dp, CoralTrap, RoundedCornerShape(8.dp))
          .padding(horizontal = 8.dp, vertical = 4.dp)
      ) {
        Text("✕ $deaths", style = MaterialTheme.typography.labelMedium, color = CoralTrap)
      }
      IconButton(onClick = onRestart, modifier = Modifier.testTag("restart_button")) {
        Icon(Icons.Rounded.Refresh, contentDescription = stringResource(R.string.action_restart), tint = CreamText)
      }
    }
    if (bossProgress != null) {
      Spacer(Modifier.height(4.dp))
      LinearProgressIndicator(
        progress = { bossProgress },
        color = CoralTrap,
        trackColor = SurfacePlum,
        modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(3.dp)),
      )
    }
  }
}

@Composable
private fun TouchControlsRow(
  padSize: Dp,
  accent: Color,
  onLeft: (Boolean) -> Unit,
  onRight: (Boolean) -> Unit,
  onJump: (Boolean) -> Unit,
  alpha: Float,
  modifier: Modifier = Modifier,
) {
  Row(
    modifier = modifier,
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
      ArcadePadButton(
        icon = Icons.AutoMirrored.Rounded.ArrowBack,
        contentDescription = stringResource(R.string.desc_left),
        size = padSize,
        color = SurfacePlum.copy(alpha = alpha),
        borderColor = accent,
        testTag = "control_left",
        onPressChange = onLeft,
      )
      ArcadePadButton(
        icon = Icons.AutoMirrored.Rounded.ArrowForward,
        contentDescription = stringResource(R.string.desc_right),
        size = padSize,
        color = SurfacePlum.copy(alpha = alpha),
        borderColor = accent,
        testTag = "control_right",
        onPressChange = onRight,
      )
    }
    ArcadePadButton(
      icon = Icons.Rounded.ArrowUpward,
      contentDescription = stringResource(R.string.desc_jump),
      size = padSize + 10.dp,
      color = accent.copy(alpha = alpha),
      iconTint = VoidPlum,
      borderColor = HardShadow,
      testTag = "control_jump",
      isRound = true,
      onPressChange = onJump,
    )
  }
}

@Composable
private fun ArcadePadButton(
  icon: ImageVector,
  contentDescription: String,
  size: Dp,
  color: Color,
  borderColor: Color,
  testTag: String,
  iconTint: Color = CreamText,
  isRound: Boolean = false,
  onPressChange: (Boolean) -> Unit,
) {
  var pressed by remember { mutableStateOf(false) }
  val shape = if (isRound) CircleShape else RoundedCornerShape(18.dp)

  Box(
    modifier = Modifier
      .size(size)
      .clip(shape)
      .background(if (pressed) borderColor.copy(alpha = 0.85f) else color)
      .border(3.dp, if (pressed) CreamText else borderColor, shape)
      .testTag(testTag)
      .pointerInput(Unit) {
        awaitEachGesture {
          awaitFirstDown(requireUnconsumed = false)
          pressed = true
          onPressChange(true)
          waitForUpOrCancellation()
          pressed = false
          onPressChange(false)
        }
      },
    contentAlignment = Alignment.Center,
  ) {
    Icon(
      imageVector = icon,
      contentDescription = contentDescription,
      tint = if (pressed) VoidPlum else iconTint,
      modifier = Modifier.size(32.dp),
    )
  }
}

@Composable
private fun DeathTrollOverlay(
  uiState: GameUiState,
  onRetry: () -> Unit,
  onRestartFull: () -> Unit,
) {
  val msg = uiState.currentDeathMessage
  val isRare = msg?.isRare == true
  val badgeColor = if (isRare) GoldCrown else CoralTrap

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(VoidPlum.copy(alpha = 0.72f))
      .padding(22.dp),
    contentAlignment = Alignment.Center,
  ) {
    AnimatedVisibility(visible = true, enter = fadeIn() + scaleIn(initialScale = 0.88f)) {
      ArcadeCard(
        containerColor = if (isRare) Color(0xFF2B2212) else Color(0xFF271722),
        borderColor = badgeColor,
        modifier = Modifier.widthIn(max = 380.dp),
      ) {
        Column(
          modifier = Modifier
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
          horizontalAlignment = Alignment.CenterHorizontally,
        ) {
          Box(
            modifier = Modifier
              .clip(RoundedCornerShape(8.dp))
              .background(badgeColor.copy(alpha = 0.22f))
              .border(1.5.dp, badgeColor, RoundedCornerShape(8.dp))
              .padding(horizontal = 10.dp, vertical = 4.dp)
          ) {
            Text(msg?.tag ?: "OOF", style = MaterialTheme.typography.labelMedium, color = badgeColor)
          }
          Spacer(Modifier.height(14.dp))
          Text(
            text = msg?.text ?: "Oops! That wasn't supposed to happen!",
            style = MaterialTheme.typography.headlineMedium,
            color = CreamText,
            textAlign = TextAlign.Center,
          )
          Spacer(Modifier.height(8.dp))
          Text(
            text = uiState.currentDeathCause,
            style = MaterialTheme.typography.bodyMedium,
            color = MutedLilac,
            textAlign = TextAlign.Center,
          )
          Spacer(Modifier.height(20.dp))
          ArcadeButton(
            text = stringResource(R.string.action_retry),
            onClick = onRetry,
            containerColor = if (isRare) GoldCrown else AmberPop,
            contentColor = VoidPlum,
            icon = Icons.Rounded.Refresh,
            tag = "retry_button",
            modifier = Modifier.fillMaxWidth(),
          )
          Spacer(Modifier.height(10.dp))
          ArcadeButton(
            text = "FULL RESET",
            onClick = onRestartFull,
            containerColor = SurfacePlum,
            contentColor = CreamText,
            tag = "full_reset_button",
            modifier = Modifier.fillMaxWidth(),
          )
        }
      }
    }
  }
}

@Composable
private fun PauseOverlay(
  uiState: GameUiState,
  onResume: () -> Unit,
  onRestart: () -> Unit,
  onLevels: () -> Unit,
  onMenu: () -> Unit,
) {
  val ap = uiState.saveData.adaptiveProfile
  Box(
    modifier = Modifier.fillMaxSize().background(VoidPlum.copy(alpha = 0.78f)).padding(22.dp),
    contentAlignment = Alignment.Center,
  ) {
    ArcadeCard(modifier = Modifier.widthIn(max = 360.dp)) {
      Column(
        modifier = Modifier
          .verticalScroll(rememberScrollState())
          .padding(18.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
      ) {
        Text("PAUSED", style = MaterialTheme.typography.displayMedium, color = AmberPop)
        Spacer(Modifier.height(10.dp))
        Row(
          modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(Color(0xFF1D1829))
            .padding(10.dp),
          horizontalArrangement = Arrangement.SpaceBetween,
        ) {
          Column {
            Text("ADAPTIVE AI", style = MaterialTheme.typography.labelSmall, color = MutedLilac)
            Text(ap.dominantHabit, style = MaterialTheme.typography.titleMedium, color = MintSafe)
          }
          Column(horizontalAlignment = Alignment.End) {
            Text("GAME IQ", style = MaterialTheme.typography.labelSmall, color = MutedLilac)
            Text("${ap.gameIqPercent}%", style = MaterialTheme.typography.titleMedium, color = GoldCrown)
          }
        }
        Spacer(Modifier.height(18.dp))
        ArcadeButton(stringResource(R.string.action_resume), onResume, icon = Icons.Rounded.PlayArrow, tag = "resume_button", modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(10.dp))
        ArcadeButton(stringResource(R.string.action_restart), onRestart, containerColor = SurfacePlum, contentColor = CreamText, icon = Icons.Rounded.Refresh, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(10.dp))
        ArcadeButton("LEVEL SELECT", onLevels, containerColor = SurfacePlum, contentColor = CreamText, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(10.dp))
        ArcadeButton(stringResource(R.string.action_menu), onMenu, containerColor = Color(0xFF2B1C28), contentColor = CoralTrap, modifier = Modifier.fillMaxWidth())
      }
    }
  }
}

@Composable
private fun VictoryOverlay(
  isBoss: Boolean,
  levelNumber: Int,
  runDeaths: Int,
  bestDeaths: Int,
  onNext: () -> Unit,
  onReplay: () -> Unit,
  onLevels: () -> Unit,
) {
  Box(
    modifier = Modifier.fillMaxSize().background(VoidPlum.copy(alpha = 0.82f)).padding(22.dp),
    contentAlignment = Alignment.Center,
  ) {
    ArcadeCard(
      containerColor = Color(0xFF1F192E),
      borderColor = if (isBoss) GoldCrown else MintSafe,
      modifier = Modifier.widthIn(max = 400.dp),
    ) {
      Column(
        modifier = Modifier.verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally,
      ) {
        Image(
          painter = painterResource(R.drawable.img_victory_banner),
          contentDescription = stringResource(R.string.desc_victory_banner),
          contentScale = ContentScale.Crop,
          modifier = Modifier.fillMaxWidth().height(104.dp),
        )
        Column(modifier = Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
          Text(
            text = when {
              levelNumber == 100 -> "YOU BEAT THE GAME!"
              isBoss -> "BOSS DEFEATED!"
              else -> "LEVEL $levelNumber CLEARED!"
            },
            style = MaterialTheme.typography.headlineMedium,
            color = if (isBoss || levelNumber == 100) GoldCrown else MintSafe,
            textAlign = TextAlign.Center,
          )
          Spacer(Modifier.height(8.dp))
          Text(
            text = when {
              levelNumber == 100 -> "All 100 levels conquered. Even I'm impressed."
              runDeaths == 0 -> "Flawless! The game is furious."
              runDeaths <= 2 -> "Not bad. Next level is worse."
              else -> "You survived $runDeaths deaths. Respect."
            },
            style = MaterialTheme.typography.bodyLarge,
            color = MutedLilac,
            textAlign = TextAlign.Center,
          )
          Spacer(Modifier.height(14.dp))
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceEvenly,
          ) {
            TinyPill("RUN DEATHS: $runDeaths", CoralTrap)
            TinyPill("BEST: $bestDeaths", MintSafe)
          }
          Spacer(Modifier.height(18.dp))
          if (levelNumber < 100) {
            ArcadeButton(
              text = stringResource(R.string.action_next_level),
              onClick = onNext,
              containerColor = if (isBoss) GoldCrown else MintSafe,
              contentColor = VoidPlum,
              icon = Icons.Rounded.SkipNext,
              tag = "next_level_button",
              modifier = Modifier.fillMaxWidth(),
            )
            Spacer(Modifier.height(10.dp))
          }
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ArcadeButton("REPLAY", onReplay, containerColor = SurfacePlum, contentColor = CreamText, modifier = Modifier.weight(1f))
            ArcadeButton("LEVELS", onLevels, containerColor = SurfacePlum, contentColor = CreamText, modifier = Modifier.weight(1f))
          }
        }
      }
    }
  }
}

@Composable
private fun TinyPill(text: String, color: Color) {
  Box(
    modifier = Modifier
      .clip(RoundedCornerShape(8.dp))
      .background(color.copy(alpha = 0.16f))
      .border(1.dp, color.copy(alpha = 0.6f), RoundedCornerShape(8.dp))
      .padding(horizontal = 8.dp, vertical = 4.dp)
  ) {
    Text(text, style = MaterialTheme.typography.labelSmall, color = color)
  }
}
