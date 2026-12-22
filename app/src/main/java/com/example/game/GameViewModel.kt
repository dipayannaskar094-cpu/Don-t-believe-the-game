package com.example.game

import android.app.Application
import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.compose.runtime.mutableIntStateOf
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlin.math.abs

data class GameUiState(
  val screen: AppScreen = AppScreen.MENU,
  val selectedWorldId: Int = 1,
  val currentLevelNumber: Int = 1,
  val phase: GamePhase = GamePhase.PLAYING,
  val currentDeathMessage: TrollMessage? = null,
  val currentDeathCause: String = "",
  val levelRunDeaths: Int = 0,
  val bossProgress: Float = 0f,
  val controlsInverted: Boolean = false,
  val saveData: SaveData = SaveData(),
  val showResetConfirm: Boolean = false,
)

class GameViewModel(application: Application) : AndroidViewModel(application) {
  private val saveRepo = SaveRepository(application)
  val soundEngine = SoundEngine()
  private val vibrator = application.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator

  private val _uiState = MutableStateFlow(GameUiState())
  val uiState: StateFlow<GameUiState> = _uiState.asStateFlow()

  // Decoupled 60fps render tick — read ONLY inside Canvas draw phase to guarantee zero UI recompositions!
  val renderTick = mutableIntStateOf(0)

  val engine = GameEngine(::handleGameEvent)

  private var leftHeld = false
  private var rightHeld = false
  private var jumpHeld = false
  private var jumpJustPressed = false
  private var lastReportedBossProgress = -1f
  private var lastReportedInverted = false

  init {
    val loaded = saveRepo.load()
    soundEngine.sfxEnabled = loaded.settings.sfxEnabled
    soundEngine.musicEnabled = loaded.settings.musicEnabled
    soundEngine.startMusicLoop()
    _uiState.update {
      it.copy(
        saveData = loaded,
        currentLevelNumber = loaded.lastPlayedLevel,
        selectedWorldId = LevelWorlds.forLevel(loaded.lastPlayedLevel).id,
      )
    }
    engine.loadLevel(
      LevelRegistry.getLevel(loaded.lastPlayedLevel),
      loaded.adaptiveProfile,
      loaded.settings.adaptiveTrollEnabled,
    )
    renderTick.intValue = engine.frameTick
  }

  override fun onCleared() {
    soundEngine.stopMusicLoop()
    super.onCleared()
  }

  fun navigateTo(screen: AppScreen) {
    soundEngine.playClick()
    clearInput()
    flushAdaptiveDelta()
    _uiState.update { it.copy(screen = screen, showResetConfirm = false) }
  }

  fun openWorldLevels(worldId: Int) {
    soundEngine.playClick()
    _uiState.update { it.copy(selectedWorldId = worldId, screen = AppScreen.LEVEL_SELECT) }
  }

  fun startLevel(levelNumber: Int, keepCheckpoint: Boolean = false) {
    soundEngine.playClick()
    clearInput()
    val safeLevel = levelNumber.coerceIn(1, 100)
    val save = _uiState.value.saveData
    val levelDef = LevelRegistry.getLevel(safeLevel)
    engine.loadLevel(levelDef, save.adaptiveProfile, save.settings.adaptiveTrollEnabled, keepCheckpoint = keepCheckpoint)
    lastReportedBossProgress = 0f
    lastReportedInverted = false

    val updatedSave = save.copy(lastPlayedLevel = safeLevel)
    saveRepo.save(updatedSave)

    renderTick.intValue = engine.frameTick
    _uiState.update {
      it.copy(
        screen = AppScreen.GAMEPLAY,
        currentLevelNumber = safeLevel,
        selectedWorldId = levelDef.worldId,
        phase = GamePhase.PLAYING,
        currentDeathMessage = if (keepCheckpoint) it.currentDeathMessage else null,
        levelRunDeaths = if (keepCheckpoint) it.levelRunDeaths else 0,
        bossProgress = 0f,
        controlsInverted = false,
        saveData = updatedSave,
      )
    }
  }

  fun continueGame() {
    startLevel(_uiState.value.saveData.lastPlayedLevel)
  }

  fun restartLevel() {
    startLevel(_uiState.value.currentLevelNumber, keepCheckpoint = false)
  }

  fun respawnAfterDeath() {
    startLevel(_uiState.value.currentLevelNumber, keepCheckpoint = true)
  }

  fun nextLevel() {
    val next = (_uiState.value.currentLevelNumber + 1).coerceAtMost(100)
    startLevel(next)
  }

  fun togglePause() {
    soundEngine.playClick()
    clearInput()
    flushAdaptiveDelta()
    _uiState.update {
      val nextPhase = when (it.phase) {
        GamePhase.PLAYING -> GamePhase.PAUSED
        GamePhase.PAUSED -> GamePhase.PLAYING
        else -> it.phase
      }
      it.copy(phase = nextPhase)
    }
  }

  fun setLeft(pressed: Boolean) {
    leftHeld = pressed
  }

  fun setRight(pressed: Boolean) {
    rightHeld = pressed
  }

  fun setJump(pressed: Boolean) {
    if (pressed && !jumpHeld) jumpJustPressed = true
    jumpHeld = pressed
  }

  private fun clearInput() {
    leftHeld = false
    rightHeld = false
    jumpHeld = false
    jumpJustPressed = false
  }

  fun tick(dt: Float) {
    val state = _uiState.value
    if (state.screen != AppScreen.GAMEPLAY || state.phase == GamePhase.PAUSED) return

    val input = InputState(
      left = leftHeld,
      right = rightHeld,
      jumpHeld = jumpHeld,
      jumpJustPressed = jumpJustPressed,
    )
    jumpJustPressed = false

    engine.step(dt, input)

    // Only notify Canvas draw phase — zero Compose layout/recomposition overhead!
    renderTick.intValue = engine.frameTick

    // Flush adaptive stats sparsely (~every 1.5s) instead of every frame
    if (engine.frameTick % 90 == 0) {
      flushAdaptiveDelta()
    }

    // Only emit StateFlow when HUD values actually change meaningfully
    val bossChanged = abs(engine.bossProgress - lastReportedBossProgress) >= 0.015f
    val invertChanged = engine.controlsCurrentlyInverted != lastReportedInverted
    if (bossChanged || invertChanged) {
      lastReportedBossProgress = engine.bossProgress
      lastReportedInverted = engine.controlsCurrentlyInverted
      _uiState.update {
        it.copy(
          bossProgress = engine.bossProgress,
          controlsInverted = engine.controlsCurrentlyInverted,
        )
      }
    }
  }

  private fun flushAdaptiveDelta() {
    val (jumps, runSec, waitSec) = engine.consumeBehaviorDelta()
    if (jumps == 0 && runSec == 0f && waitSec == 0f) return
    val current = _uiState.value.saveData
    val ap = current.adaptiveProfile
    val updated = current.copy(
      adaptiveProfile = ap.copy(
        totalJumps = ap.totalJumps + jumps,
        totalRunSeconds = ap.totalRunSeconds + runSec,
        totalWaitSeconds = ap.totalWaitSeconds + waitSec,
      )
    )
    _uiState.update { it.copy(saveData = updated) }
  }

  private fun handleGameEvent(event: GameEvent) {
    when (event) {
      is GameEvent.Jump -> soundEngine.playJump()
      is GameEvent.Land -> soundEngine.playLand()
      is GameEvent.TrapTrigger -> {
        soundEngine.playTrapActivate()
        haptic(20L)
      }
      is GameEvent.FakeDoor -> {
        soundEngine.playFakeDoor()
        haptic(45L)
      }
      is GameEvent.FakeCheckpoint -> {
        soundEngine.playFakeCheckpoint()
        haptic(50L)
      }
      is GameEvent.RealCheckpoint -> {
        soundEngine.playCheckpoint()
        haptic(25L)
      }
      is GameEvent.Teleport -> {
        soundEngine.playTeleport()
        haptic(35L)
      }
      is GameEvent.GravityFlip -> {
        soundEngine.playGravityFlip()
        haptic(30L)
      }
      is GameEvent.BossTaunt -> {
        soundEngine.playBossTaunt()
        haptic(40L)
      }
      is GameEvent.Died -> {
        soundEngine.playDeath()
        haptic(95L)
        flushAdaptiveDelta()
        val state = _uiState.value
        val lvl = state.currentLevelNumber
        val oldSave = state.saveData
        val lvlDeaths = (oldSave.deathsPerLevel[lvl] ?: 0) + 1
        val totalDeaths = oldSave.totalDeaths + 1
        val trollMsg = TrollSystem.pickMessage(lvlDeaths, totalDeaths)

        val updatedDeaths = oldSave.deathsPerLevel.toMutableMap().apply { put(lvl, lvlDeaths) }
        val updatedSeen = oldSave.seenTrollMessageIds + trollMsg.id
        val updatedRare = if (trollMsg.isRare) oldSave.rareMessagesFound + trollMsg.id else oldSave.rareMessagesFound
        val ap = oldSave.adaptiveProfile
        val updatedAp = ap.copy(
          rushDeaths = if (event.cause.contains("wall", true)) ap.rushDeaths + 1 else ap.rushDeaths,
          jumpDeaths = if (event.cause.contains("spike", true)) ap.jumpDeaths + 1 else ap.jumpDeaths,
          hesitationDeaths = if (event.cause.contains("floor", true) || event.cause.contains("abyss", true)) ap.hesitationDeaths + 1 else ap.hesitationDeaths,
        )
        val newSave = oldSave.copy(
          deathsPerLevel = updatedDeaths,
          totalDeaths = totalDeaths,
          seenTrollMessageIds = updatedSeen,
          rareMessagesFound = updatedRare,
          adaptiveProfile = updatedAp,
        )
        saveRepo.save(newSave)

        _uiState.update {
          it.copy(
            phase = GamePhase.DEAD,
            currentDeathMessage = trollMsg,
            currentDeathCause = event.cause,
            levelRunDeaths = it.levelRunDeaths + 1,
            saveData = newSave,
          )
        }
      }
      is GameEvent.Won -> {
        soundEngine.playVictory()
        haptic(60L)
        flushAdaptiveDelta()
        val state = _uiState.value
        val lvl = state.currentLevelNumber
        val oldSave = state.saveData
        val prevBest = oldSave.bestDeathsPerLevel[lvl]
        val newBest = if (prevBest == null || state.levelRunDeaths < prevBest) state.levelRunDeaths else prevBest
        val newBestMap = oldSave.bestDeathsPerLevel.toMutableMap().apply { put(lvl, newBest) }
        val newBosses = if (event.isBoss) oldSave.bossesDefeated + LevelWorlds.forLevel(lvl).id else oldSave.bossesDefeated
        val newSave = oldSave.copy(
          completedLevels = oldSave.completedLevels + lvl,
          unlockedLevel = maxOf(oldSave.unlockedLevel, (lvl + 1).coerceAtMost(100)),
          lastPlayedLevel = (lvl + 1).coerceAtMost(100),
          bestDeathsPerLevel = newBestMap,
          bossesDefeated = newBosses,
        )
        saveRepo.save(newSave)

        _uiState.update {
          it.copy(
            phase = if (event.isBoss) GamePhase.BOSS_VICTORY else GamePhase.VICTORY,
            saveData = newSave,
          )
        }
      }
    }
  }

  fun updateSettings(transform: (SettingsData) -> SettingsData) {
    soundEngine.playClick()
    val oldSave = _uiState.value.saveData
    val newSettings = transform(oldSave.settings)
    soundEngine.sfxEnabled = newSettings.sfxEnabled
    soundEngine.musicEnabled = newSettings.musicEnabled
    val newSave = oldSave.copy(
      settings = newSettings,
      adaptiveProfile = oldSave.adaptiveProfile.copy(adaptationEnabled = newSettings.adaptiveTrollEnabled),
    )
    saveRepo.save(newSave)
    _uiState.update { it.copy(saveData = newSave) }
  }

  fun requestResetConfirm(show: Boolean) {
    soundEngine.playClick()
    _uiState.update { it.copy(showResetConfirm = show) }
  }

  fun confirmResetProgress() {
    soundEngine.playClick()
    viewModelScope.launch {
      val fresh = saveRepo.reset()
      _uiState.update {
        it.copy(
          saveData = fresh,
          currentLevelNumber = 1,
          selectedWorldId = 1,
          showResetConfirm = false,
        )
      }
    }
  }

  private fun haptic(ms: Long) {
    if (!_uiState.value.saveData.settings.hapticsEnabled) return
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        vibrator?.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
      } else {
        @Suppress("DEPRECATION")
        vibrator?.vibrate(ms)
      }
    } catch (_: Throwable) {
    }
  }
}
