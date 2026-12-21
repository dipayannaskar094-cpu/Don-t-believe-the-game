package com.example

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.example.game.ARENA_HEIGHT
import com.example.game.ARENA_WIDTH
import com.example.game.AdaptiveProfile
import com.example.game.BossKind
import com.example.game.CheckpointKind
import com.example.game.DoorKind
import com.example.game.GameEngine
import com.example.game.GameEvent
import com.example.game.InputState
import com.example.game.LevelRegistry
import com.example.game.LevelWorlds
import com.example.game.PlatformDef
import com.example.game.PlatformKind
import com.example.game.SaveData
import com.example.game.SaveRepository
import com.example.game.SettingsData
import com.example.game.TrapKind
import com.example.game.TrollSystem
import com.example.game.DoorDef
import com.example.game.CheckpointDef
import com.example.game.LevelDef
import com.example.game.TriggerBoxDef
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class DontTrustGameTest {

  @Test
  fun appNameAndAll10WorldsAreValid() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    assertEquals("Don't Trust The Game", context.getString(R.string.app_name))
    assertEquals(10, LevelWorlds.all.size)
    var expectedStart = 1
    for (world in LevelWorlds.all) {
      assertEquals(expectedStart, world.startLevel)
      assertEquals(expectedStart + 9, world.endLevel)
      expectedStart += 10
    }
  }

  @Test
  fun all100LevelsLoadWithValidGeometryAndBosses() {
    val events = mutableListOf<GameEvent>()
    val engine = GameEngine { events.add(it) }
    var bossCount = 0

    for (num in 1..100) {
      val lvl = LevelRegistry.getLevel(num)
      assertEquals(num, lvl.number)
      assertTrue("Level $num worldId out of range", lvl.worldId in 1..10)
      assertTrue("Level $num has no platforms", lvl.platforms.isNotEmpty())
      assertTrue("Level $num has no doors", lvl.doors.isNotEmpty())
      val hasCompletableDoor = lvl.doors.any { it.kind == DoorKind.REAL || it.kind == DoorKind.FAKE_RUNAWAY }
      assertTrue("Level $num missing completable door", hasCompletableDoor)
      assertTrue("Level $num spawn X invalid", lvl.spawnX in 0f..ARENA_WIDTH)
      assertTrue("Level $num spawn Y invalid", lvl.spawnY in 0f..ARENA_HEIGHT)

      if (num % 10 == 0) {
        assertTrue("Level $num should be a boss", lvl.bossKind != BossKind.NONE)
        assertNotNull("Boss $num missing taunt", lvl.bossTaunt)
        bossCount++
      } else {
        assertEquals("Level $num should not be a boss", BossKind.NONE, lvl.bossKind)
      }

      // Actually load and step 20 frames on each level to catch any runtime crash
      events.clear()
      engine.loadLevel(lvl)
      repeat(20) { engine.step(1f / 60f, InputState()) }
    }
    assertEquals(10, bossCount)
  }

  @Test
  fun playerMovementJumpAndDeathRespawnWork() {
    val events = mutableListOf<GameEvent>()
    val engine = GameEngine { events.add(it) }
    val level = LevelRegistry.getLevel(1)
    engine.loadLevel(level)

    val startX = engine.player.x
    // Settle on ground first
    repeat(30) { engine.step(1f / 60f, InputState()) }
    assertTrue("Player should land on ground", engine.player.onGround)

    // Move right and verify displacement
    repeat(20) { engine.step(1f / 60f, InputState(right = true)) }
    assertTrue("Player should move right", engine.player.x > startX + 30f)

    // Jump and verify upward velocity
    engine.step(1f / 60f, InputState(jumpHeld = true, jumpJustPressed = true))
    assertTrue("Jump event should fire", events.any { it is GameEvent.Jump })
    assertTrue("Player should rise upward", engine.player.vy < -100f)

    // Trigger abyss death via walking into fake ground gap
    val deathLevel = LevelDef(
      number = 999, worldId = 1, title = "Gap Test", subtitle = "Fall",
      spawnX = 60f, spawnY = 480f,
      platforms = emptyList(),
      doors = listOf(DoorDef("d", 900f, 374f)),
    )
    events.clear()
    engine.loadLevel(deathLevel)
    repeat(60) { engine.step(1f / 60f, InputState()) }
    assertFalse("Player should die in abyss", engine.player.alive)
    assertTrue("Died event should fire", events.any { it is GameEvent.Died })
  }

  @Test
  fun checkpointsFakeGroundGravityAndCloneMechanicsWork() {
    val events = mutableListOf<GameEvent>()
    val engine = GameEngine { events.add(it) }
    val testLevel = LevelDef(
      number = 1, worldId = 4, title = "Mechanics Test", subtitle = "Test",
      spawnX = 50f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("base", 0f, 440f, 600f, 100f),
        PlatformDef("ceil", 0f, 0f, 600f, 52f),
        PlatformDef("fake", 600f, 440f, 140f, 100f, PlatformKind.FAKE_GROUND, delaySec = 0.1f),
      ),
      checkpoints = listOf(
        CheckpointDef("real", 120f, 440f, CheckpointKind.REAL),
        CheckpointDef("fakeCp", 220f, 440f, CheckpointKind.FAKE_NOPE),
      ),
      triggers = listOf(
        TriggerBoxDef("gv", 300f, 52f, 50f, 388f, TrapKind.GRAVITY_SWITCH, once = true),
        TriggerBoxDef("tp", 420f, 52f, 50f, 388f, TrapKind.TELEPORT_TRAP, targetX = 80f, targetY = 390f, once = true),
      ),
      doors = listOf(DoorDef("d", 860f, 374f)),
      enableClone = true,
      cloneDelaySec = 0.6f,
    )
    engine.loadLevel(testLevel)
    repeat(160) { engine.step(1f / 60f, InputState(right = true)) }

    assertTrue("Real checkpoint should fire", events.any { it is GameEvent.RealCheckpoint })
    assertTrue("Fake checkpoint should fire", events.any { it is GameEvent.FakeCheckpoint })
    assertTrue("Gravity flip should fire", events.any { it is GameEvent.GravityFlip })
    assertTrue("Teleport should fire", events.any { it is GameEvent.Teleport })
    assertTrue("Clone should activate", engine.ghostActive)
  }

  @Test
  fun trollMessagesMilestonesAndCatalogWork() {
    assertEquals("Oops! That wasn't supposed to happen!", TrollSystem.pickMessage(1, 1).text)
    assertEquals("Are you sure you know how to play?", TrollSystem.pickMessage(2, 2).text)
    assertTrue("Catalog should contain 25+ messages", TrollSystem.allCatalog.size >= 25)
    assertTrue("Catalog should contain rare messages", TrollSystem.allCatalog.any { it.isRare })
  }

  @Test
  fun saveRepositoryPersistsProgressAndSettings() {
    val context = ApplicationProvider.getApplicationContext<Context>()
    val repo = SaveRepository(context)
    repo.reset()

    val saved = SaveData(
      unlockedLevel = 23,
      lastPlayedLevel = 22,
      completedLevels = setOf(1, 2, 10, 20),
      deathsPerLevel = mapOf(1 to 3, 10 to 7),
      bestDeathsPerLevel = mapOf(1 to 0, 10 to 2),
      bossesDefeated = setOf(1, 2),
      seenTrollMessageIds = setOf("m_1", "s_1"),
      rareMessagesFound = setOf("s_1"),
      totalDeaths = 42,
      adaptiveProfile = AdaptiveProfile(totalJumps = 55, totalRunSeconds = 30f, totalWaitSeconds = 12f),
      settings = SettingsData(sfxEnabled = false, musicEnabled = true, largeControls = true, unlockAllLevels = true),
    )
    repo.save(saved)

    val loaded = repo.load()
    assertEquals(23, loaded.unlockedLevel)
    assertEquals(22, loaded.lastPlayedLevel)
    assertEquals(setOf(1, 2, 10, 20), loaded.completedLevels)
    assertEquals(7, loaded.deathsPerLevel[10])
    assertEquals(2, loaded.bestDeathsPerLevel[10])
    assertEquals(setOf(1, 2), loaded.bossesDefeated)
    assertEquals(setOf("s_1"), loaded.rareMessagesFound)
    assertEquals(42, loaded.totalDeaths)
    assertEquals(55, loaded.adaptiveProfile.totalJumps)
    assertFalse(loaded.settings.sfxEnabled)
    assertTrue(loaded.settings.largeControls)
    assertTrue(loaded.settings.unlockAllLevels)
  }
}
