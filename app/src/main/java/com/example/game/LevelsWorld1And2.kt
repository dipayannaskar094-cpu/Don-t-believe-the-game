package com.example.game

object LevelsWorld1And2 {
  val levels: List<LevelDef> = listOf(
    // ===== WORLD 1: THE BEGINNING IS A LIE =====
    LevelDef(
      number = 1, worldId = 1,
      title = "Easy Start",
      subtitle = "Just walk right. Totally safe.",
      spawnX = 64f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 340f, 100f),
        PlatformDef("fake1", 340f, 440f, 120f, 100f, PlatformKind.FAKE_GROUND, triggerX = 345f, triggerRadius = 56f, delaySec = 0.24f),
        PlatformDef("p2", 460f, 440f, 540f, 100f),
      ),
      signs = listOf(
        SignHintDef(180f, 398f, "JUST WALK →", isLie = true),
      ),
      doors = listOf(DoorDef("d1", 865f, 374f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 2, worldId = 1,
      title = "Watch Your Step",
      subtitle = "One small jump. Maybe.",
      spawnX = 60f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 290f, 100f),
        PlatformDef("p2", 390f, 415f, 190f, 125f),
        PlatformDef("p3", 685f, 390f, 315f, 150f),
      ),
      spikes = listOf(
        SpikeDef("s1", 465f, 391f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 435f, triggerRadius = 85f, startsHidden = true),
        SpikeDef("s2", 770f, 366f, 36f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 720f, triggerRadius = 70f, startsHidden = true),
      ),
      doors = listOf(DoorDef("d1", 890f, 324f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 3, worldId = 1,
      title = "Crumbling Trust",
      subtitle = "Stand still and admire the view.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 190f, 100f),
        PlatformDef("d1", 255f, 420f, 110f, 26f, PlatformKind.DISAPPEARING, disappearsOnTouch = true, delaySec = 0.42f),
        PlatformDef("d2", 425f, 390f, 110f, 26f, PlatformKind.FALLING, delaySec = 0.28f),
        PlatformDef("d3", 595f, 365f, 110f, 26f, PlatformKind.DISAPPEARING, disappearsOnTouch = true, delaySec = 0.35f),
        PlatformDef("p2", 765f, 380f, 235f, 160f),
      ),
      spikes = listOf(
        SpikeDef("s1", 820f, 356f, 36f, 24f, SpikeDirection.UP),
      ),
      signs = listOf(SignHintDef(465f, 348f, "REST HERE", isLie = true)),
      doors = listOf(DoorDef("d1", 910f, 314f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 4, worldId = 1,
      title = "Sneaky Spike",
      subtitle = "That floor looks delicious.",
      spawnX = 60f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("step1", 340f, 365f, 95f, 24f),
        PlatformDef("step2", 520f, 315f, 95f, 24f, PlatformKind.FAKE_GROUND, triggerX = 560f, triggerRadius = 48f, delaySec = 0.36f),
      ),
      spikes = listOf(
        SpikeDef("sl1", 240f, 416f, 42f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, triggerX = 180f, triggerRadius = 80f, moveDx = 190f, speed = 330f),
        SpikeDef("s2", 440f, 416f, 70f, 24f, SpikeDirection.UP),
        SpikeDef("s3", 680f, 416f, 40f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 640f, triggerRadius = 80f, startsHidden = true),
      ),
      doors = listOf(DoorDef("d1", 875f, 374f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 5, worldId = 1,
      title = "Safe Zone",
      subtitle = "Relax. It literally says SAFE.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 240f, 100f),
        PlatformDef("safe", 340f, 440f, 180f, 34f, PlatformKind.FAKE_SAFE_ZONE, delaySec = 0.28f, safeLabel = "SAFE"),
        PlatformDef("p2", 620f, 420f, 380f, 120f),
        PlatformDef("top", 385f, 340f, 120f, 22f),
      ),
      spikes = listOf(
        SpikeDef("s1", 720f, 396f, 38f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, moveDx = 110f, speed = 170f),
      ),
      checkpoints = listOf(CheckpointDef("cp1", 195f, 440f, CheckpointKind.REAL)),
      doors = listOf(DoorDef("d1", 900f, 354f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 6, worldId = 1,
      title = "Ceiling Surprise",
      subtitle = "Don't jump too high... actually do.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("ceil1", 210f, 210f, 490f, 42f),
        PlatformDef("mid", 420f, 380f, 120f, 22f, PlatformKind.DISAPPEARING, disappearsCyclic = true, speed = 1.6f),
      ),
      spikes = listOf(
        SpikeDef("d1", 260f, 252f, 46f, 24f, SpikeDirection.DOWN, TrapKind.DELAYED_SPIKE, triggerX = 240f, triggerRadius = 90f, moveDy = 160f, speed = 420f, delaySec = 0.2f),
        SpikeDef("d2", 580f, 252f, 46f, 24f, SpikeDirection.DOWN, TrapKind.DELAYED_SPIKE, triggerX = 555f, triggerRadius = 90f, moveDy = 160f, speed = 430f, delaySec = 0.16f),
        SpikeDef("s1", 335f, 416f, 48f, 24f, SpikeDirection.UP),
        SpikeDef("s2", 735f, 416f, 48f, 24f, SpikeDirection.UP),
      ),
      doors = listOf(DoorDef("d1", 885f, 374f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 7, worldId = 1,
      title = "The Shrinking Bridge",
      subtitle = "Fast feet win prizes.",
      spawnX = 52f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 180f, 100f),
        PlatformDef("b1", 220f, 420f, 150f, 28f, PlatformKind.CHANGING_GEOMETRY, moveDx = -50f, moveDy = 10f),
        PlatformDef("b2", 425f, 390f, 150f, 28f, PlatformKind.CHANGING_GEOMETRY, moveDx = 0f, moveDy = 24f),
        PlatformDef("b3", 630f, 375f, 140f, 28f, PlatformKind.FALLING, delaySec = 0.30f),
        PlatformDef("p2", 825f, 380f, 175f, 160f),
      ),
      spikes = listOf(
        SpikeDef("s1", 830f, 356f, 34f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 760f, triggerRadius = 85f, startsHidden = true),
      ),
      doors = listOf(DoorDef("d1", 912f, 314f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 8, worldId = 1,
      title = "Elevator Pitch",
      subtitle = "Up, down, oops.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 220f, 100f),
        PlatformDef("mv1", 280f, 410f, 115f, 26f, PlatformKind.MOVING, moveDy = -135f, speed = 1.9f),
        PlatformDef("mid", 455f, 290f, 150f, 26f),
        PlatformDef("fake", 650f, 290f, 105f, 26f, PlatformKind.FAKE_GROUND, triggerX = 665f, triggerRadius = 50f, delaySec = 0.22f),
        PlatformDef("p2", 785f, 350f, 215f, 190f),
      ),
      spikes = listOf(
        SpikeDef("s1", 512f, 266f, 38f, 24f, SpikeDirection.UP),
      ),
      checkpoints = listOf(CheckpointDef("cp1", 495f, 290f, CheckpointKind.REAL)),
      doors = listOf(DoorDef("d1", 900f, 284f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 9, worldId = 1,
      title = "Almost There!",
      subtitle = "Don't celebrate early.",
      spawnX = 50f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 230f, 100f),
        PlatformDef("f1", 275f, 410f, 105f, 26f, PlatformKind.FALLING, delaySec = 0.30f),
        PlatformDef("m1", 435f, 380f, 130f, 26f, PlatformKind.DISAPPEARING, disappearsCyclic = true, speed = 1.5f),
        PlatformDef("f2", 620f, 360f, 110f, 26f, PlatformKind.FAKE_GROUND, delaySec = 0.25f),
        PlatformDef("p2", 780f, 360f, 220f, 180f),
      ),
      spikes = listOf(
        SpikeDef("s1", 790f, 336f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 760f, triggerRadius = 70f, startsHidden = true),
        SpikeDef("s2", 860f, 336f, 38f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, triggerX = 820f, triggerRadius = 90f, moveDx = -90f, speed = 260f),
      ),
      signs = listOf(SignHintDef(145f, 396f, "SO CLOSE!", isLie = false)),
      doors = listOf(DoorDef("d1", 915f, 294f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 10, worldId = 1,
      title = "BOSS 1: THE FLOOR",
      subtitle = "The ground itself hates you.",
      spawnX = 56f, spawnY = 395f,
      bossKind = BossKind.THE_FLOOR,
      bossSurvivalSec = 10f,
      bossTaunt = "OH, YOU LIKE STANDING?",
      platforms = listOf(
        PlatformDef("start", 0f, 440f, 170f, 100f),
        PlatformDef("f1", 170f, 440f, 100f, 34f, PlatformKind.FAKE_GROUND, delaySec = 0.55f),
        PlatformDef("f2", 270f, 440f, 100f, 34f, PlatformKind.FAKE_GROUND, delaySec = 0.55f),
        PlatformDef("f3", 370f, 440f, 100f, 34f, PlatformKind.FAKE_GROUND, delaySec = 0.55f),
        PlatformDef("f4", 470f, 440f, 100f, 34f, PlatformKind.FAKE_GROUND, delaySec = 0.55f),
        PlatformDef("f5", 570f, 440f, 100f, 34f, PlatformKind.FAKE_GROUND, delaySec = 0.55f),
        PlatformDef("f6", 670f, 440f, 100f, 34f, PlatformKind.FAKE_GROUND, delaySec = 0.55f),
        PlatformDef("safe1", 290f, 330f, 95f, 22f, PlatformKind.FALLING, delaySec = 0.45f),
        PlatformDef("safe2", 520f, 305f, 95f, 22f, PlatformKind.FALLING, delaySec = 0.45f),
        PlatformDef("end", 770f, 410f, 230f, 130f),
      ),
      spikes = listOf(
        SpikeDef("sp1", 815f, 386f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 770f, triggerRadius = 80f, startsHidden = true),
      ),
      doors = listOf(DoorDef("d1", 905f, 344f, kind = DoorKind.REAL)),
    ),

    // ===== WORLD 2: TRUST NOTHING =====
    LevelDef(
      number = 11, worldId = 2,
      title = "Wrong Door",
      subtitle = "Pick carefully. Or don't.",
      spawnX = 64f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("up", 430f, 320f, 180f, 26f),
      ),
      signs = listOf(SignHintDef(770f, 396f, "REAL EXIT ↑", isLie = true)),
      doors = listOf(
        DoorDef("fake1", 760f, 374f, kind = DoorKind.FAKE_SPIKE),
        DoorDef("real1", 498f, 254f, kind = DoorKind.REAL),
      ),
    ),
    LevelDef(
      number = 12, worldId = 2,
      title = "Shy Exit",
      subtitle = "It doesn't want to be touched.",
      spawnX = 60f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("up1", 320f, 345f, 150f, 24f),
        PlatformDef("up2", 560f, 305f, 150f, 24f),
      ),
      spikes = listOf(
        SpikeDef("s1", 470f, 416f, 44f, 24f, SpikeDirection.UP),
      ),
      doors = listOf(
        DoorDef("run1", 865f, 374f, kind = DoorKind.FAKE_RUNAWAY, runawayTargetX = 612f, runawayTargetY = 239f),
      ),
    ),
    LevelDef(
      number = 13, worldId = 2,
      title = "Three Choices",
      subtitle = "Two of these lied on their resume.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("hi", 230f, 330f, 130f, 24f),
        PlatformDef("hi2", 520f, 285f, 130f, 24f),
        PlatformDef("hi3", 790f, 325f, 130f, 24f),
      ),
      doors = listOf(
        DoorDef("d1", 274f, 264f, kind = DoorKind.FAKE_LAUGH),
        DoorDef("d2", 564f, 219f, kind = DoorKind.FAKE_TELEPORT, teleportX = 72f, teleportY = 390f),
        DoorDef("d3", 834f, 259f, kind = DoorKind.REAL),
      ),
    ),
    LevelDef(
      number = 14, worldId = 2,
      title = "Door Bait",
      subtitle = "Look behind the sparkle.",
      spawnX = 60f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 260f, 100f),
        PlatformDef("mid", 350f, 405f, 150f, 28f, PlatformKind.FALLING, delaySec = 0.36f),
        PlatformDef("p2", 590f, 385f, 410f, 155f),
      ),
      spikes = listOf(
        SpikeDef("s1", 675f, 361f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 640f, triggerRadius = 80f, startsHidden = true),
        SpikeDef("s2", 790f, 361f, 38f, 24f, SpikeDirection.UP),
      ),
      doors = listOf(
        DoorDef("dFake", 900f, 319f, kind = DoorKind.FAKE_SPIKE),
        DoorDef("dReal", 110f, 374f, kind = DoorKind.REAL).copy(x = 610f, y = 319f),
      ),
      signs = listOf(SignHintDef(880f, 280f, "DEFINITELY ME", isLie = true)),
    ),
    LevelDef(
      number = 15, worldId = 2,
      title = "Portal Prank",
      subtitle = "Shortcuts are rarely short.",
      spawnX = 64f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 320f, 100f),
        PlatformDef("p2", 420f, 390f, 220f, 150f),
        PlatformDef("p3", 730f, 350f, 270f, 190f),
        PlatformDef("sky", 470f, 255f, 140f, 24f),
      ),
      triggers = listOf(
        TriggerBoxDef("tp1", 590f, 330f, 44f, 60f, TrapKind.TELEPORT_TRAP, targetX = 80f, targetY = 390f, label = "BACK TO START!"),
      ),
      doors = listOf(
        DoorDef("dReal", 880f, 284f, kind = DoorKind.REAL),
        DoorDef("dFake", 520f, 189f, kind = DoorKind.FAKE_LAUGH),
      ),
    ),
    LevelDef(
      number = 16, worldId = 2,
      title = "Slippery Spikes",
      subtitle = "They have wheels now.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("sA", 300f, 355f, 110f, 24f, PlatformKind.MOVING, moveDx = 120f, speed = 2.0f),
        PlatformDef("sB", 590f, 315f, 110f, 24f, PlatformKind.DISAPPEARING, disappearsCyclic = true, speed = 1.6f),
      ),
      spikes = listOf(
        SpikeDef("sp1", 220f, 416f, 42f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, moveDx = 240f, speed = 210f),
        SpikeDef("sp2", 520f, 416f, 42f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, moveDx = 220f, speed = 240f),
      ),
      doors = listOf(DoorDef("d1", 890f, 374f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 17, worldId = 2,
      title = "Flag of Lies",
      subtitle = "That checkpoint looks sketchy.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 310f, 100f),
        PlatformDef("p2", 410f, 415f, 210f, 125f),
        PlatformDef("p3", 715f, 375f, 285f, 165f),
      ),
      checkpoints = listOf(
        CheckpointDef("cpFake", 500f, 415f, CheckpointKind.FAKE_NOPE),
      ),
      spikes = listOf(
        SpikeDef("s1", 760f, 351f, 38f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 720f, triggerRadius = 90f, startsHidden = true),
      ),
      doors = listOf(DoorDef("d1", 895f, 309f, kind = DoorKind.REAL)),
    ),
    LevelDef(
      number = 18, worldId = 2,
      title = "Double Fake",
      subtitle = "The exit went for a jog.",
      spawnX = 60f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("l1", 220f, 345f, 130f, 24f, PlatformKind.FALLING, delaySec = 0.42f),
        PlatformDef("l2", 460f, 295f, 130f, 24f),
        PlatformDef("l3", 700f, 345f, 130f, 24f, PlatformKind.DISAPPEARING, disappearsOnTouch = true, delaySec = 0.42f),
      ),
      spikes = listOf(
        SpikeDef("s1", 390f, 416f, 46f, 24f, SpikeDirection.UP),
        SpikeDef("s2", 620f, 416f, 46f, 24f, SpikeDirection.UP),
      ),
      doors = listOf(
        DoorDef("run1", 890f, 374f, kind = DoorKind.FAKE_RUNAWAY, runawayTargetX = 502f, runawayTargetY = 229f),
      ),
    ),
    LevelDef(
      number = 19, worldId = 2,
      title = "Decoy Gala",
      subtitle = "Spot the real one fast.",
      spawnX = 56f, spawnY = 400f,
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("a", 210f, 345f, 120f, 24f),
        PlatformDef("b", 440f, 345f, 120f, 24f, PlatformKind.FAKE_GROUND, delaySec = 0.35f),
        PlatformDef("c", 670f, 345f, 120f, 24f),
      ),
      spikes = listOf(
        SpikeDef("s1", 340f, 416f, 40f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, moveDx = 95f, speed = 220f),
        SpikeDef("s2", 575f, 416f, 40f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, moveDx = 95f, speed = 250f),
      ),
      doors = listOf(
        DoorDef("f1", 248f, 279f, kind = DoorKind.FAKE_TELEPORT, teleportX = 60f, teleportY = 390f),
        DoorDef("f2", 478f, 279f, kind = DoorKind.FAKE_SPIKE),
        DoorDef("f3", 708f, 279f, kind = DoorKind.FAKE_LAUGH),
        DoorDef("real", 900f, 374f, kind = DoorKind.REAL),
      ),
    ),
    LevelDef(
      number = 20, worldId = 2,
      title = "BOSS 2: THE DOOR",
      subtitle = "Catch the exit before it escapes!",
      spawnX = 60f, spawnY = 400f,
      bossKind = BossKind.THE_DOOR,
      bossSurvivalSec = 10f,
      bossTaunt = "COME GET ME, SLOWPOKE!",
      platforms = listOf(
        PlatformDef("p1", 0f, 440f, 1000f, 100f),
        PlatformDef("m1", 210f, 340f, 125f, 24f, PlatformKind.MOVING, moveDy = -55f, speed = 1.6f),
        PlatformDef("m2", 440f, 336f, 125f, 24f),
        PlatformDef("m3", 680f, 256f, 125f, 24f),
      ),
      spikes = listOf(
        SpikeDef("s1", 360f, 416f, 42f, 24f, SpikeDirection.UP, TrapKind.SLIDE_SPIKE, moveDx = 120f, speed = 210f),
        SpikeDef("s2", 620f, 416f, 42f, 24f, SpikeDirection.UP, TrapKind.POP_SPIKE, triggerX = 600f, triggerRadius = 90f, startsHidden = true),
      ),
      doors = listOf(
        DoorDef("bossDoor", 830f, 374f, kind = DoorKind.FAKE_RUNAWAY, runawayTargetX = 480f, runawayTargetY = 270f),
        DoorDef("decoy", 240f, 270f, kind = DoorKind.FAKE_LAUGH),
      ),
    ),
  )
}
