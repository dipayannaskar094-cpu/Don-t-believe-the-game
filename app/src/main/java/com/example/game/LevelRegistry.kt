package com.example.game

import kotlin.random.Random

object LevelRegistry {
  private val cache = mutableMapOf<Int, LevelDef>()

  private val titlesByWorld = mapOf(
    3 to listOf("Ghost Bridge", "Thin Air", "Peekaboo Spike", "Trust Your Feet", "Invisible Wall", "Blink Step", "Blind Leap", "Mirage Hall", "Phantom Floor", "BOSS 3: INVISIBLE KING"),
    4 to listOf("Upside Down", "Ceiling Walk", "Anti-Drop", "Flip Switch", "Sky Floor", "Newton Cries", "Double Flip", "Orbit Gap", "Head Rush", "BOSS 4: GRAVITY MASTER"),
    5 to listOf("Flash Path", "Short Memory", "Blink & Leap", "Don't Forget", "Pop Quiz", "Memory Lane", "Disappearing Ink", "Mental Map", "Final Exam", "BOSS 5: THE MEMORY"),
    6 to listOf("Liar's Flag", "Safe-ish", "False Hope", "Respawn Roulette", "Trap Banner", "Trust Issues", "Bait & Switch", "Checkmate", "Red Flag", "BOSS 6: THE CHECKPOINT"),
    7 to listOf("Echo Step", "Deja Vu", "Past Mistakes", "Twin Trouble", "Shadow Tag", "Mirror Sprint", "Copycat", "Late Self", "Paradox", "BOSS 7: THE CLONE"),
    8 to listOf("Tilted Floor", "Closing In", "Breathing Walls", "Shift Arena", "Alive & Angry", "Slide Escape", "Squeeze Play", "Quake Run", "Living Maze", "BOSS 8: THE WORLD"),
    9 to listOf("Combo Meal", "Zero Mercy", "Fake Everything", "Gravity Clone", "Panic Sprint", "Invisible Flip", "Trap Orchestra", "No Chill", "Chaos Theory", "BOSS 9: TROLL MASTER"),
    10 to listOf("Backwards Day", "Mirror Brain", "Glitch Zone", "Wrong Way Right", "Borrowed Controls", "Reverse Panic", "Fourth Wall", "Input Betrayal", "Final Warning", "BOSS 10: THE GAME ITSELF"),
  )

  fun getLevel(number: Int): LevelDef {
    val safeNum = number.coerceIn(1, 100)
    return cache.getOrPut(safeNum) {
      LevelsWorld1And2.levels.firstOrNull { it.number == safeNum }
        ?: generateWorldLevel(safeNum)
    }
  }

  private fun generateWorldLevel(number: Int): LevelDef {
    val worldId = ((number - 1) / 10) + 1
    val indexInWorld = (number - 1) % 10 // 0..9
    val isBoss = indexInWorld == 9
    val world = LevelWorlds.forId(worldId)
    val rng = Random(number * 7919 + worldId * 313)
    val title = titlesByWorld[worldId]?.getOrNull(indexInWorld) ?: "Level $number"

    val platforms = mutableListOf<PlatformDef>()
    val spikes = mutableListOf<SpikeDef>()
    val doors = mutableListOf<DoorDef>()
    val checkpoints = mutableListOf<CheckpointDef>()
    val triggers = mutableListOf<TriggerBoxDef>()
    val signs = mutableListOf<SignHintDef>()

    val subtitle = world.subtitle
    var startsInverted = false
    var enableClone = false
    var memoryPeriod = 0f
    var wallSpeed = 0f
    var invertControlsX: Float? = null

    when (worldId) {
      3 -> { // Invisible World
        platforms += PlatformDef("s", 0f, 440f, 180f, 100f)
        var curX = 250f
        repeat(4) { i ->
          val w = 105f
          val y = 415f - (i % 2) * 55f
          platforms += PlatformDef(
            "inv$i", curX, y, w, 26f,
            kind = if (i % 2 == 0) PlatformKind.INVISIBLE else PlatformKind.SOLID,
          )
          if (i == 1 || i == 3) {
            spikes += SpikeDef("is$i", curX + 34f, y - 24f, 36f, 24f, SpikeDirection.UP, invisibleUntilNear = true)
          }
          curX += 155f
        }
        platforms += PlatformDef("e", 845f, 385f, 155f, 155f)
        doors += DoorDef("d", 910f, 319f, kind = DoorKind.REAL)
        signs += SignHintDef(110f, 396f, "STEP SOFTLY", isLie = false)
      }

      4 -> { // Gravity Is Broken
        startsInverted = indexInWorld % 2 == 1
        platforms += PlatformDef("floor", 0f, 440f, 1000f, 100f)
        platforms += PlatformDef("ceil", 0f, 0f, 1000f, 52f)
        val g1X = 240f + rng.nextInt(40)
        val g2X = 520f + rng.nextInt(40)
        triggers += TriggerBoxDef("gv1", g1X, 52f, 46f, 388f, TrapKind.GRAVITY_SWITCH, once = true)
        triggers += TriggerBoxDef("gv2", g2X, 52f, 46f, 388f, TrapKind.GRAVITY_SWITCH, once = true)
        if (startsInverted) {
          // 3rd flip restores normal gravity cleanly before the floor exit door
          triggers += TriggerBoxDef("gv3", 710f, 52f, 46f, 388f, TrapKind.GRAVITY_SWITCH, once = true)
        }
        spikes += SpikeDef("gs1", g1X + 115f, if (startsInverted) 416f else 52f, 46f, 24f, if (startsInverted) SpikeDirection.UP else SpikeDirection.DOWN)
        spikes += SpikeDef("gs2", g2X + 100f, if (startsInverted) 52f else 416f, 46f, 24f, if (startsInverted) SpikeDirection.DOWN else SpikeDirection.UP)
        spikes += SpikeDef("gs3", 790f, 416f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 760f, triggerRadius = 80f, startsHidden = true)
        doors += DoorDef("d", 895f, 374f, kind = DoorKind.REAL)
        platforms += PlatformDef("step", 380f, 250f + (indexInWorld % 3) * 28f, 95f, 22f)
      }

      5 -> { // Memory Maze
        memoryPeriod = (3.4f - indexInWorld * 0.12f).coerceAtLeast(2.2f)
        platforms += PlatformDef("s", 0f, 440f, 175f, 100f)
        var curX = 240f
        repeat(4) { i ->
          val y = 415f - ((i + indexInWorld) % 3) * 42f
          platforms += PlatformDef("mem$i", curX, y, 108f, 26f, PlatformKind.MEMORY_TILE)
          if (i == 2) {
            spikes += SpikeDef("ms$i", curX + 35f, y - 24f, 36f, 24f, SpikeDirection.UP, invisibleUntilNear = true)
          }
          curX += 155f
        }
        platforms += PlatformDef("e", 845f, 390f, 155f, 150f)
        doors += DoorDef("d", 910f, 324f, kind = DoorKind.REAL)
        signs += SignHintDef(100f, 396f, "MEMORIZE!", isLie = false)
      }

      6 -> { // Checkpoint Nightmare
        platforms += PlatformDef("s", 0f, 440f, 270f, 100f)
        platforms += PlatformDef("m", 355f, 410f, 260f, 130f)
        platforms += PlatformDef("e", 700f, 385f, 300f, 155f)
        val cpKind = if (indexInWorld % 2 == 0) CheckpointKind.FAKE_NOPE else CheckpointKind.FAKE_SPIKE
        checkpoints += CheckpointDef("cpBad", 470f, 410f, cpKind)
        checkpoints += CheckpointDef("cpGood", 210f, 440f, CheckpointKind.REAL)
        platforms += PlatformDef("safe", 560f, 335f, 110f, 24f, PlatformKind.FAKE_SAFE_ZONE, delaySec = 0.28f, safeLabel = "SAFE?")
        spikes += SpikeDef("s1", 790f, 361f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 740f, triggerRadius = 90f, startsHidden = true)
        doors += DoorDef("d", 900f, 319f, kind = DoorKind.REAL)
      }

      7 -> { // Your Clone Is Your Enemy
        enableClone = true
        platforms += PlatformDef("s", 0f, 440f, 1000f, 100f)
        platforms += PlatformDef("hi1", 230f, 355f, 130f, 24f)
        platforms += PlatformDef("hi2", 450f, 300f, 135f, 24f, if (indexInWorld % 2 == 0) PlatformKind.MOVING else PlatformKind.SOLID, moveDy = -35f, speed = 1.6f)
        platforms += PlatformDef("hi3", 675f, 355f, 130f, 24f)
        spikes += SpikeDef("cs1", 375f, 416f, 42f, 24f, SpikeDirection.UP)
        spikes += SpikeDef("cs2", 615f, 416f, 42f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, moveDx = 90f, speed = 180f)
        doors += DoorDef("d", 895f, 374f, kind = DoorKind.REAL)
        signs += SignHintDef(110f, 396f, "DON'T STOP", isLie = false)
      }

      8 -> { // The World Is Alive
        wallSpeed = 48f + indexInWorld * 3.5f
        platforms += PlatformDef("s", 0f, 440f, 220f, 100f)
        platforms += PlatformDef("r1", 265f, 410f, 145f, 26f, PlatformKind.ROTATING, speed = 2.1f, rotateAmpDeg = 18f)
        platforms += PlatformDef("ch1", 460f, 385f, 135f, 26f, PlatformKind.CHANGING_GEOMETRY, moveDx = 24f, moveDy = -24f)
        platforms += PlatformDef("mv1", 640f, 360f, 125f, 26f, PlatformKind.MOVING, moveDy = -55f, speed = 1.9f)
        platforms += PlatformDef("e", 815f, 385f, 185f, 155f)
        doors += DoorDef("d", 905f, 319f, kind = DoorKind.REAL)
      }

      9 -> { // Ultimate Troll
        enableClone = indexInWorld >= 4
        memoryPeriod = if (indexInWorld % 2 == 0) 3.4f else 0f
        platforms += PlatformDef("s", 0f, 440f, 195f, 100f)
        platforms += PlatformDef("f1", 250f, 410f, 115f, 26f, PlatformKind.FAKE_GROUND, delaySec = 0.34f)
        platforms += PlatformDef("m1", 420f, 370f, 115f, 26f, if (memoryPeriod > 0f) PlatformKind.MEMORY_TILE else PlatformKind.DISAPPEARING, disappearsCyclic = true, speed = 1.7f)
        platforms += PlatformDef("in1", 590f, 340f, 115f, 26f, PlatformKind.INVISIBLE)
        platforms += PlatformDef("e", 765f, 375f, 235f, 165f)
        spikes += SpikeDef("u1", 815f, 351f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 770f, triggerRadius = 90f, startsHidden = true)
        checkpoints += CheckpointDef("cp", 160f, 440f, CheckpointKind.REAL)
        doors += DoorDef("fake", 455f, 304f, kind = DoorKind.FAKE_LAUGH)
        doors += DoorDef("d", 900f, 309f, kind = if (indexInWorld == 9) DoorKind.FAKE_RUNAWAY else DoorKind.REAL, runawayTargetX = 630f, runawayTargetY = 274f)
      }

      else -> { // World 10: The Game Controls You
        invertControlsX = (390f - indexInWorld * 14f).coerceAtLeast(240f)
        enableClone = isBoss || indexInWorld >= 6
        platforms += PlatformDef("s", 0f, 440f, 270f, 100f)
        platforms += PlatformDef("f1", 325f, 420f, 130f, 26f, PlatformKind.FALLING, delaySec = 0.45f)
        platforms += PlatformDef("m1", 515f, 390f, 145f, 26f, PlatformKind.SOLID)
        platforms += PlatformDef("m2", 720f, 365f, 280f, 175f)
        spikes += SpikeDef("s1", 565f, 366f, 38f, 24f, SpikeDirection.UP)
        spikes += SpikeDef("s2", 790f, 341f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 745f, triggerRadius = 90f, startsHidden = true)
        doors += DoorDef("d", 905f, 299f, kind = DoorKind.REAL)
        signs += SignHintDef(invertControlsX, 370f, "← IS →", isLie = false)
      }
    }

    return LevelDef(
      number = number,
      worldId = worldId,
      title = title,
      subtitle = subtitle,
      spawnX = 56f,
      spawnY = if (startsInverted) 72f else 400f,
      platforms = platforms,
      spikes = spikes,
      doors = doors,
      checkpoints = checkpoints,
      triggers = triggers,
      signs = signs,
      startsInvertedGravity = startsInverted,
      enableClone = enableClone,
      memoryFlashPeriodSec = memoryPeriod,
      movingWallSpeed = wallSpeed,
      bossKind = if (isBoss) world.bossKind else BossKind.NONE,
      bossSurvivalSec = if (isBoss) 11f else 0f,
      bossTaunt = if (isBoss) "YOU THOUGHT ${world.bossName} WAS FAIR?" else null,
      controlsInvertedZoneStartX = invertControlsX,
    )
  }
}
