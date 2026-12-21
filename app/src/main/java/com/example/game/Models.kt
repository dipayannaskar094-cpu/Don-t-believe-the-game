package com.example.game

import androidx.compose.ui.graphics.Color

const val ARENA_WIDTH = 1000f
const val ARENA_HEIGHT = 540f
const val PLAYER_WIDTH = 28f
const val PLAYER_HEIGHT = 32f

enum class PlatformKind {
  SOLID,
  FAKE_GROUND,
  DISAPPEARING,
  FALLING,
  INVISIBLE,
  MOVING,
  ROTATING,
  FAKE_SAFE_ZONE,
  CHANGING_GEOMETRY,
  MEMORY_TILE,
}

enum class TrapKind {
  POP_SPIKE,
  SLIDE_SPIKE,
  MOVING_WALL,
  TELEPORT_TRAP,
  GRAVITY_SWITCH,
  DELAYED_SPIKE,
  CLONE_SPAWNER,
  INVISIBLE_BUMPER,
}

enum class DoorKind {
  REAL,
  FAKE_SPIKE,
  FAKE_RUNAWAY,
  FAKE_LAUGH,
  FAKE_TELEPORT,
}

enum class CheckpointKind {
  REAL,
  FAKE_NOPE,
  FAKE_SPIKE,
}

enum class BossKind {
  NONE,
  THE_FLOOR,
  THE_DOOR,
  THE_INVISIBLE_KING,
  GRAVITY_MASTER,
  THE_MEMORY,
  THE_CHECKPOINT,
  THE_CLONE,
  THE_WORLD,
  THE_TROLL_MASTER,
  THE_GAME_ITSELF,
}

enum class DeathAnimStyle {
  BONK_SPIN,
  SPLAT_SQUISH,
  GLITCH_SHATTER,
  DRAMATIC_ZOOM,
  CONFETTI_SHAME,
  FACEPALM_DROP,
}

enum class SpikeDirection { UP, DOWN, LEFT, RIGHT }

data class WorldPalette(
  val bgTop: Color,
  val bgBottom: Color,
  val grid: Color,
  val platformFill: Color,
  val platformTop: Color,
  val platformEdge: Color,
  val accent: Color,
  val danger: Color,
  val player: Color,
  val doorGlow: Color,
)

data class WorldInfo(
  val id: Int, // 1..10
  val name: String,
  val subtitle: String,
  val bossName: String,
  val bossKind: BossKind,
  val startLevel: Int,
  val endLevel: Int,
  val palette: WorldPalette,
)

data class PlatformDef(
  val id: String,
  val x: Float,
  val y: Float,
  val w: Float,
  val h: Float,
  val kind: PlatformKind = PlatformKind.SOLID,
  val triggerX: Float? = null,
  val triggerY: Float? = null,
  val triggerRadius: Float = 85f,
  val moveDx: Float = 0f,
  val moveDy: Float = 0f,
  val speed: Float = 1.6f,
  val delaySec: Float = 0.35f,
  val safeLabel: String? = null,
  val rotateAmpDeg: Float = 22f,
  val disappearsOnTouch: Boolean = false,
  val disappearsCyclic: Boolean = false,
)

data class SpikeDef(
  val id: String,
  val x: Float,
  val y: Float,
  val w: Float = 36f,
  val h: Float = 24f,
  val direction: SpikeDirection = SpikeDirection.UP,
  val kind: TrapKind? = null,
  val triggerX: Float? = null,
  val triggerRadius: Float = 95f,
  val moveDx: Float = 0f,
  val moveDy: Float = 0f,
  val speed: Float = 360f,
  val delaySec: Float = 0f,
  val invisibleUntilNear: Boolean = false,
  val startsHidden: Boolean = false,
)

data class DoorDef(
  val id: String,
  val x: Float,
  val y: Float,
  val w: Float = 44f,
  val h: Float = 66f,
  val kind: DoorKind = DoorKind.REAL,
  val runawayTargetX: Float? = null,
  val runawayTargetY: Float? = null,
  val teleportX: Float = 80f,
  val teleportY: Float = 380f,
)

data class CheckpointDef(
  val id: String,
  val x: Float,
  val y: Float,
  val kind: CheckpointKind = CheckpointKind.REAL,
)

data class TriggerBoxDef(
  val id: String,
  val x: Float,
  val y: Float,
  val w: Float,
  val h: Float,
  val kind: TrapKind,
  val targetX: Float = 80f,
  val targetY: Float = 380f,
  val once: Boolean = false,
  val label: String? = null,
)

data class SignHintDef(
  val x: Float,
  val y: Float,
  val text: String,
  val isLie: Boolean = false,
)

data class LevelDef(
  val number: Int, // 1..100
  val worldId: Int, // 1..10
  val title: String,
  val subtitle: String,
  val spawnX: Float = 64f,
  val spawnY: Float = 410f,
  val platforms: List<PlatformDef>,
  val spikes: List<SpikeDef> = emptyList(),
  val doors: List<DoorDef>,
  val checkpoints: List<CheckpointDef> = emptyList(),
  val triggers: List<TriggerBoxDef> = emptyList(),
  val signs: List<SignHintDef> = emptyList(),
  val startsInvertedGravity: Boolean = false,
  val enableClone: Boolean = false,
  val cloneDelaySec: Float = 1.65f,
  val memoryFlashPeriodSec: Float = 0f,
  val movingWallSpeed: Float = 0f,
  val bossKind: BossKind = BossKind.NONE,
  val bossSurvivalSec: Float = 0f,
  val bossTaunt: String? = null,
  val controlsInvertedZoneStartX: Float? = null,
)

// Runtime states

data class RuntimePlatform(
  val def: PlatformDef,
  var x: Float = def.x,
  var y: Float = def.y,
  var w: Float = def.w,
  var h: Float = def.h,
  var triggered: Boolean = false,
  var timer: Float = 0f,
  var alpha: Float = 1f,
  var solid: Boolean = true,
  var fallen: Boolean = false,
  var vy: Float = 0f,
  var shakeOffset: Float = 0f,
  var angleDeg: Float = 0f,
  var phase: Float = 0f,
)

data class RuntimeSpike(
  val def: SpikeDef,
  var x: Float = def.x,
  var y: Float = def.y,
  var active: Boolean = !def.startsHidden,
  var triggered: Boolean = false,
  var timer: Float = 0f,
  var alpha: Float = if (def.invisibleUntilNear || def.startsHidden) 0f else 1f,
  var progress: Float = if (def.startsHidden) 0f else 1f,
  var hiddenAnim: Boolean = def.startsHidden,
)

data class RuntimeDoor(
  val def: DoorDef,
  var x: Float = def.x,
  var y: Float = def.y,
  var triggered: Boolean = false,
  var laughTimer: Float = 0f,
  var runMovesLeft: Int = if (def.kind == DoorKind.FAKE_RUNAWAY) 2 else 0,
  var openProgress: Float = 0f,
  var disappeared: Boolean = false,
)

data class RuntimeCheckpoint(
  val def: CheckpointDef,
  var activated: Boolean = false,
  var trolled: Boolean = false,
  var timer: Float = 0f,
)

data class RuntimeTrigger(
  val def: TriggerBoxDef,
  var used: Boolean = false,
  var cooldown: Float = 0f,
)

data class GhostFrame(val x: Float, val y: Float, val facingRight: Boolean, val inverted: Boolean)

data class Particle(
  var x: Float,
  var y: Float,
  var vx: Float,
  var vy: Float,
  var size: Float,
  var life: Float,
  var maxLife: Float,
  val color: Color,
  val gravity: Float = 600f,
  val square: Boolean = true,
)

data class FloatingCallout(
  var x: Float,
  var y: Float,
  var vy: Float = -55f,
  var life: Float = 1.0f,
  val maxLife: Float = 1.0f,
  val text: String,
  val color: Color,
)

data class PlayerState(
  var x: Float = 64f,
  var y: Float = 410f,
  var vx: Float = 0f,
  var vy: Float = 0f,
  var w: Float = PLAYER_WIDTH,
  var h: Float = PLAYER_HEIGHT,
  var onGround: Boolean = false,
  var facingRight: Boolean = true,
  var gravityInverted: Boolean = false,
  var coyoteTimer: Float = 0f,
  var jumpBufferTimer: Float = 0f,
  var runCycle: Float = 0f,
  var scaleX: Float = 1f,
  var scaleY: Float = 1f,
  var blinkTimer: Float = 2.1f,
  var isBlinking: Boolean = false,
  var isPanicking: Boolean = false,
  var alive: Boolean = true,
  var deathTimer: Float = 0f,
  var deathRotation: Float = 0f,
  var won: Boolean = false,
  var winTimer: Float = 0f,
)

data class InputState(
  val left: Boolean = false,
  val right: Boolean = false,
  val jumpHeld: Boolean = false,
  val jumpJustPressed: Boolean = false,
)

enum class GamePhase {
  PLAYING,
  DEAD,
  PAUSED,
  VICTORY,
  BOSS_VICTORY,
}

data class TrollMessage(
  val id: String,
  val text: String,
  val tag: String,
  val isRare: Boolean = false,
  val animStyle: DeathAnimStyle = DeathAnimStyle.BONK_SPIN,
)

data class AdaptiveProfile(
  val totalJumps: Int = 0,
  val totalWaitSeconds: Float = 0f,
  val totalRunSeconds: Float = 0f,
  val rushDeaths: Int = 0,
  val hesitationDeaths: Int = 0,
  val jumpDeaths: Int = 0,
  val adaptationEnabled: Boolean = true,
) {
  val dominantHabit: String
    get() = when {
      totalWaitSeconds > totalRunSeconds * 0.65f && totalWaitSeconds > 6f -> "Cautious Waiter"
      totalJumps > 18 && jumpDeaths >= rushDeaths -> "Bunny Hopper"
      totalRunSeconds > 10f -> "Speed Rusher"
      else -> "Analyzing..."
    }

  val gameIqPercent: Int
    get() = (15 + (totalJumps * 2) + (totalRunSeconds * 1.4f).toInt() + (totalWaitSeconds * 2).toInt()).coerceIn(15, 99)
}

data class SettingsData(
  val sfxEnabled: Boolean = true,
  val musicEnabled: Boolean = true,
  val hapticsEnabled: Boolean = true,
  val adaptiveTrollEnabled: Boolean = true,
  val largeControls: Boolean = false,
  val unlockAllLevels: Boolean = false,
)

data class SaveData(
  val unlockedLevel: Int = 1,
  val lastPlayedLevel: Int = 1,
  val completedLevels: Set<Int> = emptySet(),
  val deathsPerLevel: Map<Int, Int> = emptyMap(),
  val bestDeathsPerLevel: Map<Int, Int> = emptyMap(),
  val bossesDefeated: Set<Int> = emptySet(),
  val seenTrollMessageIds: Set<String> = emptySet(),
  val rareMessagesFound: Set<String> = emptySet(),
  val totalDeaths: Int = 0,
  val adaptiveProfile: AdaptiveProfile = AdaptiveProfile(),
  val settings: SettingsData = SettingsData(),
)

enum class AppScreen {
  MENU,
  WORLD_SELECT,
  LEVEL_SELECT,
  GAMEPLAY,
  TROLL_LOG,
  SETTINGS,
  CREDITS,
}

sealed interface GameEvent {
  data object Jump : GameEvent
  data object Land : GameEvent
  data class TrapTrigger(val label: String? = null) : GameEvent
  data object FakeDoor : GameEvent
  data object FakeCheckpoint : GameEvent
  data object RealCheckpoint : GameEvent
  data object Teleport : GameEvent
  data object GravityFlip : GameEvent
  data object BossTaunt : GameEvent
  data class Died(val cause: String, val animStyle: DeathAnimStyle = DeathAnimStyle.BONK_SPIN) : GameEvent
  data class Won(val isBoss: Boolean) : GameEvent
}
