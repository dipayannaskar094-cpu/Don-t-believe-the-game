(function (root) {
  'use strict';

  // Helper constructors matching Kotlin default parameters in Models.kt
  function plat(id, x, y, w, h, opts) {
    return Object.assign(
      {
        id,
        x,
        y,
        w,
        h,
        kind: 'SOLID',
        triggerX: null,
        triggerY: null,
        triggerRadius: 85,
        moveDx: 0,
        moveDy: 0,
        speed: 1.6,
        delaySec: 0.35,
        safeLabel: null,
        rotateAmpDeg: 22,
        disappearsOnTouch: false,
        disappearsCyclic: false,
      },
      opts || {}
    );
  }

  function spike(id, x, y, w, h, opts) {
    return Object.assign(
      {
        id,
        x,
        y,
        w: w !== undefined ? w : 36,
        h: h !== undefined ? h : 24,
        direction: 'UP',
        kind: null,
        triggerX: null,
        triggerRadius: 95,
        moveDx: 0,
        moveDy: 0,
        speed: 360,
        delaySec: 0,
        invisibleUntilNear: false,
        startsHidden: false,
      },
      opts || {}
    );
  }

  function door(id, x, y, opts) {
    return Object.assign(
      {
        id,
        x,
        y,
        w: 44,
        h: 66,
        kind: 'REAL',
        runawayTargetX: null,
        runawayTargetY: null,
        teleportX: 80,
        teleportY: 380,
      },
      opts || {}
    );
  }

  function checkpoint(id, x, y, kind) {
    return { id, x, y, kind: kind || 'REAL' };
  }

  function trigger(id, x, y, w, h, kind, opts) {
    return Object.assign(
      {
        id,
        x,
        y,
        w,
        h,
        kind,
        targetX: 80,
        targetY: 380,
        once: false,
        label: null,
      },
      opts || {}
    );
  }

  function sign(x, y, text, isLie) {
    return { x, y, text, isLie: Boolean(isLie) };
  }

  function lvl(def) {
    return Object.assign(
      {
        spawnX: 64,
        spawnY: 410,
        platforms: [],
        spikes: [],
        doors: [],
        checkpoints: [],
        triggers: [],
        signs: [],
        startsInvertedGravity: false,
        enableClone: false,
        cloneDelaySec: 1.65,
        memoryFlashPeriodSec: 0,
        movingWallSpeed: 0,
        bossKind: 'NONE',
        bossSurvivalSec: 0,
        bossTaunt: null,
        controlsInvertedZoneStartX: null,
      },
      def
    );
  }

  const LevelsWorld1And2 = {
    helpers: { plat, spike, door, checkpoint, trigger, sign, lvl },
    levels: [
      // ===== WORLD 1: THE BEGINNING IS A LIE =====
      lvl({
        number: 1,
        worldId: 1,
        title: 'Easy Start',
        subtitle: 'Just walk right. Totally safe.',
        spawnX: 64,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 340, 100),
          plat('fake1', 340, 440, 120, 100, {
            kind: 'FAKE_GROUND',
            triggerX: 345,
            triggerRadius: 56,
            delaySec: 0.24,
          }),
          plat('p2', 460, 440, 540, 100),
        ],
        signs: [sign(180, 398, 'JUST WALK →', true)],
        doors: [door('d1', 865, 374, { kind: 'REAL' })],
      }),
      lvl({
        number: 2,
        worldId: 1,
        title: 'Watch Your Step',
        subtitle: 'One small jump. Maybe.',
        spawnX: 60,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 290, 100),
          plat('p2', 390, 415, 190, 125),
          plat('p3', 685, 390, 315, 150),
        ],
        spikes: [
          spike('s1', 465, 391, 38, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 435,
            triggerRadius: 85,
            startsHidden: true,
          }),
          spike('s2', 770, 366, 36, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 720,
            triggerRadius: 70,
            startsHidden: true,
          }),
        ],
        doors: [door('d1', 890, 324, { kind: 'REAL' })],
      }),
      lvl({
        number: 3,
        worldId: 1,
        title: 'Crumbling Trust',
        subtitle: 'Stand still and admire the view.',
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 190, 100),
          plat('d1', 255, 420, 110, 26, {
            kind: 'DISAPPEARING',
            disappearsOnTouch: true,
            delaySec: 0.42,
          }),
          plat('d2', 425, 390, 110, 26, { kind: 'FALLING', delaySec: 0.28 }),
          plat('d3', 595, 365, 110, 26, {
            kind: 'DISAPPEARING',
            disappearsOnTouch: true,
            delaySec: 0.35,
          }),
          plat('p2', 765, 380, 235, 160),
        ],
        spikes: [spike('s1', 820, 356, 36, 24, { direction: 'UP' })],
        signs: [sign(465, 348, 'REST HERE', true)],
        doors: [door('d1', 910, 314, { kind: 'REAL' })],
      }),
      lvl({
        number: 4,
        worldId: 1,
        title: 'Sneaky Spike',
        subtitle: 'That floor looks delicious.',
        spawnX: 60,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('step1', 340, 365, 95, 24),
          plat('step2', 520, 315, 95, 24, {
            kind: 'FAKE_GROUND',
            triggerX: 560,
            triggerRadius: 48,
            delaySec: 0.36,
          }),
        ],
        spikes: [
          spike('sl1', 240, 416, 42, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            triggerX: 180,
            triggerRadius: 80,
            moveDx: 190,
            speed: 330,
          }),
          spike('s2', 440, 416, 70, 24, { direction: 'UP' }),
          spike('s3', 680, 416, 40, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 640,
            triggerRadius: 80,
            startsHidden: true,
          }),
        ],
        doors: [door('d1', 875, 374, { kind: 'REAL' })],
      }),
      lvl({
        number: 5,
        worldId: 1,
        title: 'Safe Zone',
        subtitle: 'Relax. It literally says SAFE.',
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 240, 100),
          plat('safe', 340, 440, 180, 34, {
            kind: 'FAKE_SAFE_ZONE',
            delaySec: 0.28,
            safeLabel: 'SAFE',
          }),
          plat('p2', 620, 420, 380, 120),
          plat('top', 385, 340, 120, 22),
        ],
        spikes: [
          spike('s1', 720, 396, 38, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 110,
            speed: 170,
          }),
        ],
        checkpoints: [checkpoint('cp1', 195, 440, 'REAL')],
        doors: [door('d1', 900, 354, { kind: 'REAL' })],
      }),
      lvl({
        number: 6,
        worldId: 1,
        title: 'Ceiling Surprise',
        subtitle: "Don't jump too high... actually do.",
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('ceil1', 210, 210, 490, 42),
          plat('mid', 420, 380, 120, 22, {
            kind: 'DISAPPEARING',
            disappearsCyclic: true,
            speed: 1.6,
          }),
        ],
        spikes: [
          spike('d1', 260, 252, 46, 24, {
            direction: 'DOWN',
            kind: 'DELAYED_SPIKE',
            triggerX: 240,
            triggerRadius: 90,
            moveDy: 160,
            speed: 420,
            delaySec: 0.2,
          }),
          spike('d2', 580, 252, 46, 24, {
            direction: 'DOWN',
            kind: 'DELAYED_SPIKE',
            triggerX: 555,
            triggerRadius: 90,
            moveDy: 160,
            speed: 430,
            delaySec: 0.16,
          }),
          spike('s1', 335, 416, 48, 24, { direction: 'UP' }),
          spike('s2', 735, 416, 48, 24, { direction: 'UP' }),
        ],
        doors: [door('d1', 885, 374, { kind: 'REAL' })],
      }),
      lvl({
        number: 7,
        worldId: 1,
        title: 'The Shrinking Bridge',
        subtitle: 'Fast feet win prizes.',
        spawnX: 52,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 180, 100),
          plat('b1', 220, 420, 150, 28, {
            kind: 'CHANGING_GEOMETRY',
            moveDx: -50,
            moveDy: 10,
          }),
          plat('b2', 425, 390, 150, 28, {
            kind: 'CHANGING_GEOMETRY',
            moveDx: 0,
            moveDy: 24,
          }),
          plat('b3', 630, 375, 140, 28, { kind: 'FALLING', delaySec: 0.3 }),
          plat('p2', 825, 380, 175, 160),
        ],
        spikes: [
          spike('s1', 830, 356, 34, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 760,
            triggerRadius: 85,
            startsHidden: true,
          }),
        ],
        doors: [door('d1', 912, 314, { kind: 'REAL' })],
      }),
      lvl({
        number: 8,
        worldId: 1,
        title: 'Elevator Pitch',
        subtitle: 'Up, down, oops.',
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 220, 100),
          plat('mv1', 280, 410, 115, 26, {
            kind: 'MOVING',
            moveDy: -135,
            speed: 1.9,
          }),
          plat('mid', 455, 290, 150, 26),
          plat('fake', 650, 290, 105, 26, {
            kind: 'FAKE_GROUND',
            triggerX: 665,
            triggerRadius: 50,
            delaySec: 0.22,
          }),
          plat('p2', 785, 350, 215, 190),
        ],
        spikes: [spike('s1', 512, 266, 38, 24, { direction: 'UP' })],
        checkpoints: [checkpoint('cp1', 495, 290, 'REAL')],
        doors: [door('d1', 900, 284, { kind: 'REAL' })],
      }),
      lvl({
        number: 9,
        worldId: 1,
        title: 'Almost There!',
        subtitle: "Don't celebrate early.",
        spawnX: 50,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 230, 100),
          plat('f1', 275, 410, 105, 26, { kind: 'FALLING', delaySec: 0.3 }),
          plat('m1', 435, 380, 130, 26, {
            kind: 'DISAPPEARING',
            disappearsCyclic: true,
            speed: 1.5,
          }),
          plat('f2', 620, 360, 110, 26, { kind: 'FAKE_GROUND', delaySec: 0.25 }),
          plat('p2', 780, 360, 220, 180),
        ],
        spikes: [
          spike('s1', 790, 336, 38, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 760,
            triggerRadius: 70,
            startsHidden: true,
          }),
          spike('s2', 860, 336, 38, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            triggerX: 820,
            triggerRadius: 90,
            moveDx: -90,
            speed: 260,
          }),
        ],
        signs: [sign(145, 396, 'SO CLOSE!', false)],
        doors: [door('d1', 915, 294, { kind: 'REAL' })],
      }),
      lvl({
        number: 10,
        worldId: 1,
        title: 'BOSS 1: THE FLOOR',
        subtitle: 'The ground itself hates you.',
        spawnX: 56,
        spawnY: 395,
        bossKind: 'THE_FLOOR',
        bossSurvivalSec: 10,
        bossTaunt: 'OH, YOU LIKE STANDING?',
        platforms: [
          plat('start', 0, 440, 170, 100),
          plat('f1', 170, 440, 100, 34, { kind: 'FAKE_GROUND', delaySec: 0.55 }),
          plat('f2', 270, 440, 100, 34, { kind: 'FAKE_GROUND', delaySec: 0.55 }),
          plat('f3', 370, 440, 100, 34, { kind: 'FAKE_GROUND', delaySec: 0.55 }),
          plat('f4', 470, 440, 100, 34, { kind: 'FAKE_GROUND', delaySec: 0.55 }),
          plat('f5', 570, 440, 100, 34, { kind: 'FAKE_GROUND', delaySec: 0.55 }),
          plat('f6', 670, 440, 100, 34, { kind: 'FAKE_GROUND', delaySec: 0.55 }),
          plat('safe1', 290, 330, 95, 22, { kind: 'FALLING', delaySec: 0.45 }),
          plat('safe2', 520, 305, 95, 22, { kind: 'FALLING', delaySec: 0.45 }),
          plat('end', 770, 410, 230, 130),
        ],
        spikes: [
          spike('sp1', 815, 386, 38, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 770,
            triggerRadius: 80,
            startsHidden: true,
          }),
        ],
        doors: [door('d1', 905, 344, { kind: 'REAL' })],
      }),

      // ===== WORLD 2: TRUST NOTHING =====
      lvl({
        number: 11,
        worldId: 2,
        title: 'Wrong Door',
        subtitle: "Harder than Boss 1. Pick carefully.",
        spawnX: 64,
        spawnY: 400,
        platforms: [plat('p1', 0, 440, 1000, 100), plat('up', 430, 320, 180, 26)],
        spikes: [
          spike('s1', 210, 416, 40, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 165,
            triggerRadius: 85,
            startsHidden: true,
          }),
          spike('s2', 665, 416, 42, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 85,
            speed: 215,
          }),
        ],
        signs: [sign(770, 396, 'REAL EXIT ↑', true)],
        doors: [
          door('fake1', 760, 374, { kind: 'FAKE_SPIKE' }),
          door('real1', 498, 254, { kind: 'REAL' }),
        ],
      }),
      lvl({
        number: 12,
        worldId: 2,
        title: 'Shy Exit',
        subtitle: "It doesn't want to be touched.",
        spawnX: 60,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('up1', 320, 345, 150, 24),
          plat('up2', 560, 305, 150, 24),
        ],
        spikes: [
          spike('s1', 470, 416, 44, 24, { direction: 'UP' }),
          spike('s2', 240, 416, 40, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 95,
            speed: 225,
          }),
          spike('s3', 735, 416, 38, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 695,
            triggerRadius: 85,
            startsHidden: true,
          }),
        ],
        doors: [
          door('run1', 865, 374, {
            kind: 'FAKE_RUNAWAY',
            runawayTargetX: 612,
            runawayTargetY: 239,
          }),
        ],
      }),
      lvl({
        number: 13,
        worldId: 2,
        title: 'Three Choices',
        subtitle: 'Two of these lied on their resume.',
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('hi', 230, 330, 130, 24),
          plat('hi2', 520, 285, 130, 24),
          plat('hi3', 790, 325, 130, 24),
        ],
        spikes: [
          spike('s1', 385, 416, 42, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 105,
            speed: 235,
          }),
          spike('s2', 680, 416, 40, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 640,
            triggerRadius: 90,
            startsHidden: true,
          }),
          spike('s3', 165, 416, 36, 24, { direction: 'UP', invisibleUntilNear: true }),
        ],
        doors: [
          door('d1', 274, 264, { kind: 'FAKE_LAUGH' }),
          door('d2', 564, 219, {
            kind: 'FAKE_TELEPORT',
            teleportX: 72,
            teleportY: 390,
          }),
          door('d3', 834, 259, { kind: 'REAL' }),
        ],
      }),
      lvl({
        number: 14,
        worldId: 2,
        title: 'Door Bait',
        subtitle: 'Look behind the sparkle.',
        spawnX: 60,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 260, 100),
          plat('mid', 350, 405, 150, 28, { kind: 'FALLING', delaySec: 0.36 }),
          plat('p2', 590, 385, 410, 155),
        ],
        spikes: [
          spike('s1', 675, 361, 38, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 640,
            triggerRadius: 80,
            startsHidden: true,
          }),
          spike('s2', 790, 361, 38, 24, { direction: 'UP' }),
        ],
        doors: [
          door('dFake', 900, 319, { kind: 'FAKE_SPIKE' }),
          door('dReal', 610, 319, { kind: 'REAL' }),
        ],
        signs: [sign(880, 280, 'DEFINITELY ME', true)],
      }),
      lvl({
        number: 15,
        worldId: 2,
        title: 'Portal Prank',
        subtitle: 'Shortcuts are rarely short.',
        spawnX: 64,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 320, 100),
          plat('p2', 420, 390, 220, 150),
          plat('p3', 730, 350, 270, 190),
          plat('sky', 470, 255, 140, 24),
        ],
        triggers: [
          trigger('tp1', 590, 330, 44, 60, 'TELEPORT_TRAP', {
            targetX: 80,
            targetY: 390,
            label: 'BACK TO START!',
          }),
        ],
        doors: [
          door('dReal', 880, 284, { kind: 'REAL' }),
          door('dFake', 520, 189, { kind: 'FAKE_LAUGH' }),
        ],
      }),
      lvl({
        number: 16,
        worldId: 2,
        title: 'Slippery Spikes',
        subtitle: 'They have wheels now.',
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('sA', 300, 355, 110, 24, {
            kind: 'MOVING',
            moveDx: 120,
            speed: 2.0,
          }),
          plat('sB', 590, 315, 110, 24, {
            kind: 'DISAPPEARING',
            disappearsCyclic: true,
            speed: 1.6,
          }),
        ],
        spikes: [
          spike('sp1', 220, 416, 42, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 240,
            speed: 210,
          }),
          spike('sp2', 520, 416, 42, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 220,
            speed: 240,
          }),
        ],
        doors: [door('d1', 890, 374, { kind: 'REAL' })],
      }),
      lvl({
        number: 17,
        worldId: 2,
        title: 'Flag of Lies',
        subtitle: 'That checkpoint looks sketchy.',
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 310, 100),
          plat('p2', 410, 415, 210, 125),
          plat('p3', 715, 375, 285, 165),
        ],
        checkpoints: [checkpoint('cpFake', 500, 415, 'FAKE_NOPE')],
        spikes: [
          spike('s1', 445, 391, 36, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 80,
            speed: 220,
          }),
          spike('s2', 760, 351, 38, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 720,
            triggerRadius: 90,
            startsHidden: true,
          }),
          spike('s3', 835, 351, 36, 24, { direction: 'UP', invisibleUntilNear: true }),
        ],
        doors: [door('d1', 895, 309, { kind: 'REAL' })],
      }),
      lvl({
        number: 18,
        worldId: 2,
        title: 'Double Fake',
        subtitle: 'The exit went for a jog.',
        spawnX: 60,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('l1', 220, 345, 130, 24, { kind: 'FALLING', delaySec: 0.42 }),
          plat('l2', 460, 295, 130, 24),
          plat('l3', 700, 345, 130, 24, {
            kind: 'DISAPPEARING',
            disappearsOnTouch: true,
            delaySec: 0.42,
          }),
        ],
        spikes: [
          spike('s1', 390, 416, 46, 24, { direction: 'UP' }),
          spike('s2', 620, 416, 46, 24, { direction: 'UP' }),
        ],
        doors: [
          door('run1', 890, 374, {
            kind: 'FAKE_RUNAWAY',
            runawayTargetX: 502,
            runawayTargetY: 229,
          }),
        ],
      }),
      lvl({
        number: 19,
        worldId: 2,
        title: 'Decoy Gala',
        subtitle: 'Spot the real one fast.',
        spawnX: 56,
        spawnY: 400,
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('a', 210, 345, 120, 24),
          plat('b', 440, 345, 120, 24, { kind: 'FAKE_GROUND', delaySec: 0.35 }),
          plat('c', 670, 345, 120, 24),
        ],
        spikes: [
          spike('s1', 340, 416, 40, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 95,
            speed: 220,
          }),
          spike('s2', 575, 416, 40, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 95,
            speed: 250,
          }),
        ],
        doors: [
          door('f1', 248, 279, {
            kind: 'FAKE_TELEPORT',
            teleportX: 60,
            teleportY: 390,
          }),
          door('f2', 478, 279, { kind: 'FAKE_SPIKE' }),
          door('f3', 708, 279, { kind: 'FAKE_LAUGH' }),
          door('real', 900, 374, { kind: 'REAL' }),
        ],
      }),
      lvl({
        number: 20,
        worldId: 2,
        title: 'BOSS 2: THE DOOR',
        subtitle: 'Catch the exit before it escapes!',
        spawnX: 60,
        spawnY: 400,
        bossKind: 'THE_DOOR',
        bossSurvivalSec: 10,
        bossTaunt: 'COME GET ME, SLOWPOKE!',
        platforms: [
          plat('p1', 0, 440, 1000, 100),
          plat('m1', 210, 340, 125, 24, {
            kind: 'MOVING',
            moveDy: -55,
            speed: 1.6,
          }),
          plat('m2', 440, 336, 125, 24),
          plat('m3', 680, 256, 125, 24),
        ],
        spikes: [
          spike('s1', 360, 416, 42, 24, {
            direction: 'UP',
            kind: 'SLIDE_SPIKE',
            moveDx: 120,
            speed: 210,
          }),
          spike('s2', 620, 416, 42, 24, {
            direction: 'UP',
            kind: 'POP_SPIKE',
            triggerX: 600,
            triggerRadius: 90,
            startsHidden: true,
          }),
        ],
        doors: [
          door('bossDoor', 830, 374, {
            kind: 'FAKE_RUNAWAY',
            runawayTargetX: 480,
            runawayTargetY: 270,
          }),
          door('decoy', 240, 270, { kind: 'FAKE_LAUGH' }),
        ],
      }),
    ],
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LevelsWorld1And2;
  }
  root.DTTG = root.DTTG || {};
  root.DTTG.LevelsWorld1And2 = LevelsWorld1And2;
})(typeof window !== 'undefined' ? window : globalThis);
