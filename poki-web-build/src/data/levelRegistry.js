(function (root) {
  'use strict';

  const worldsMod =
    typeof module !== 'undefined' && module.exports
      ? require('./worlds.js')
      : root.DTTG;
  const w12Mod =
    typeof module !== 'undefined' && module.exports
      ? require('./levelsWorld1And2.js')
      : root.DTTG.LevelsWorld1And2;

  const { LevelWorlds } = worldsMod;
  const { plat, spike, door, checkpoint, trigger, sign, lvl } = w12Mod.helpers;

  // Deterministic seeded PRNG (Mulberry32)
  function createRng(seed) {
    let a = seed >>> 0;
    return {
      nextInt(max) {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        return Math.floor(r * max);
      },
    };
  }

  const META_BY_WORLD = {
    3: [
      ['Ghost Bridge', 'Feel the path before you sprint.'],
      ['Thin Air', 'Walk high. Trust nothing below.'],
      ['Peekaboo Spike', 'The floor stays. The spikes hide.'],
      ['Trust Your Feet', 'Two paths. One is made of lies.'],
      ['Invisible Wall', 'Bonk first, jump second.'],
      ['Blink Step', 'Alternating ghosts across the abyss.'],
      ['Blind Leap', 'Small ledges, wide nerves.'],
      ['Mirage Hall', 'Pick the real door through the fog.'],
      ['Phantom Floor', 'Vanishing tiles meet invisible steel.'],
      ['BOSS 3: INVISIBLE KING', 'The crown hides. The spikes do not.'],
    ],
    4: [
      ['Upside Down', 'One flip to the sky, one flip back.'],
      ['Ceiling Walk', 'Start on the roof. Land on your feet.'],
      ['Anti-Drop', 'A sky bridge over hidden teeth.'],
      ['Flip Switch', 'Double zigzag between floor and roof.'],
      ['Sky Floor', 'Upside down with moving trouble.'],
      ['Newton Cries', 'Pop spikes love ceiling tourists.'],
      ['Double Flip', 'Three flips, zero time to hesitate.'],
      ['Orbit Gap', 'Break in the middle of gravity.'],
      ['Head Rush', 'A rapid gauntlet of flip gates.'],
      ['BOSS 4: GRAVITY MASTER', 'Up is down. Down is also rude.'],
    ],
    5: [
      ['Flash Path', 'Take a mental screenshot now.'],
      ['Short Memory', 'Stairs that forget they exist.'],
      ['Blink & Leap', 'High-low rhythm before lights out.'],
      ["Don't Forget", 'Two doors remember. One lies.'],
      ['Pop Quiz', 'Memory tiles plus sneaky teeth.'],
      ['Memory Lane', 'Wide jumps across fading islands.'],
      ['Disappearing Ink', 'Faster flash, sharper leaps.'],
      ['Mental Map', 'Mid-air checkpoints save your brain.'],
      ['Final Exam', 'Every tile flickers faster now.'],
      ['BOSS 5: THE MEMORY', 'Blink once and lose the floor.'],
    ],
    6: [
      ["Liar's Flag", 'Not every banner is your friend.'],
      ['Safe-ish', 'The green sign definitely lied.'],
      ['False Hope', 'A checkpoint right above a trap.'],
      ['Respawn Roulette', 'Skip the middle flag. Keep running.'],
      ['Trap Banner', 'High road beats the smiling flag.'],
      ['Trust Issues', 'Two fake flags guard one real flag.'],
      ['Bait & Switch', 'Runaway exit meets lying flag.'],
      ['Checkmate', 'Falling floor behind a false promise.'],
      ['Red Flag', 'Every instinct says touch it. Do not.'],
      ['BOSS 6: THE CHECKPOINT', 'Who saves the saver? Not this flag.'],
    ],
    7: [
      ['Echo Step', 'Run! Your past self is waking up.'],
      ['Deja Vu', 'Take the upper route to outrun you.'],
      ['Past Mistakes', 'Your echo repeats every bad jump.'],
      ['Twin Trouble', 'Sliding spikes force you to stay fast.'],
      ['Shadow Tag', 'Zigzag ledges break the echo line.'],
      ['Mirror Sprint', 'Continuous floor. Zero places to hide.'],
      ['Copycat', 'Watch the decoy door slow you down.'],
      ['Late Self', 'Elevators make echoes deadly.'],
      ['Paradox', 'Teleport traps meet your angry twin.'],
      ['BOSS 7: THE CLONE', 'Beat your own shadow to the door.'],
    ],
    8: [
      ['Tilted Floor', 'Keep moving before the wall arrives.'],
      ['Closing In', 'No coffee breaks in a shrinking room.'],
      ['Breathing Walls', 'Moving steps pulse against the timer.'],
      ['Shift Arena', 'Every ledge refuses to sit still.'],
      ['Alive & Angry', 'Double seesaws over a rising void.'],
      ['Slide Escape', 'Ride the elevator, dodge the wall.'],
      ['Squeeze Play', 'Low ceiling, fast wall, tiny ledges.'],
      ['Quake Run', 'Falling slabs race the closing edge.'],
      ['Living Maze', 'Upper shortcut saves precious seconds.'],
      ['BOSS 8: THE WORLD', 'The whole stage wants you gone.'],
    ],
    9: [
      ['Combo Meal', 'Invisible meets crumbling. Bon appetit.'],
      ['Zero Mercy', 'A fake flag beside a sliding blade.'],
      ['Fake Everything', 'Floors, doors, and signs all lied.'],
      ['Gravity Clone', 'Your shadow runs faster than gravity.'],
      ['Panic Sprint', 'Memory tiles while chased by your twin.'],
      ['Invisible Flip', 'Ghost ledges over shifting teeth.'],
      ['Trap Orchestra', 'Every trick plays in one beat.'],
      ['No Chill', 'Wall behind, spikes ahead, door runs.'],
      ['Chaos Theory', 'Three decoys, one shrinking escape.'],
      ['BOSS 9: TROLL MASTER', 'The final warm-up before betrayal.'],
    ],
    10: [
      ['Backwards Day', 'Left is right past the glowing sign.'],
      ['Mirror Brain', 'Jump first, invert mid-flight.'],
      ['Glitch Zone', 'Invisible stepping stones reversed.'],
      ['Wrong Way Right', 'Run backwards away from the wall.'],
      ['Borrowed Controls', 'Memory tiles scramble your thumbs.'],
      ['Reverse Panic', 'Your clone loves flipped steering.'],
      ['Fourth Wall', 'Fake doors dare you to turn left.'],
      ['Input Betrayal', 'Tilting bridge with backwards jumps.'],
      ['Final Warning', 'Almost out. Every rule breaks now.'],
      ['BOSS 10: THE GAME ITSELF', 'It knows your controls. Outsmart it.'],
    ],
  };

  function addMovingWallSafeStart(platforms, startW) {
    platforms.push(plat('s', 0, 440, startW || 175, 100));
  }

  /**
   * Generates a unique, handcrafted-feeling level for every number 21..100.
   * All vertical steps stay <= 82px (easily cleared by standard -548 jump -> 104.3px apex)
   * and horizontal gaps stay <= 125px so every level is 100% fair and beat-able.
   */
  function buildWorld3(idx, rng, P, S, D, CP, T, SG) {
    // World 3: Invisible World — 10 completely distinct layouts
    switch (idx) {
      case 0: // Ghost Bridge: straight invisible bridge with 1 spike reveal
        P.push(plat('s', 0, 440, 175, 100));
        P.push(plat('i1', 235, 420, 110, 26, { kind: 'INVISIBLE' }));
        P.push(plat('i2', 405, 405, 115, 26, { kind: 'INVISIBLE' }));
        P.push(plat('i3', 580, 405, 110, 26, { kind: 'INVISIBLE' }));
        P.push(plat('i4', 735, 390, 90, 26, { kind: 'SOLID' }));
        P.push(plat('e', 860, 385, 140, 155));
        S.push(spike('s1', 445, 381, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 918, 319, { kind: 'REAL' }));
        SG.push(sign(105, 396, 'GHOST BRIDGE →', false));
        break;
      case 1: // Thin Air: ascending invisible staircase
        P.push(plat('s', 0, 440, 150, 100));
        P.push(plat('i1', 210, 390, 105, 24, { kind: 'INVISIBLE' }));
        P.push(plat('i2', 365, 330, 105, 24, { kind: 'SOLID' }));
        P.push(plat('i3', 525, 275, 110, 24, { kind: 'INVISIBLE' }));
        P.push(plat('i4', 690, 320, 105, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 840, 360, 160, 180));
        S.push(spike('s1', 400, 306, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s2', 560, 251, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 908, 294, { kind: 'REAL' }));
        SG.push(sign(85, 396, 'CLIMB UP ↑', false));
        break;
      case 2: // Peekaboo Spike: full solid floor, all hidden pop/near spikes + fake low decoy
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('p1', 310, 370, 120, 24, { kind: 'INVISIBLE' }));
        P.push(plat('p2', 575, 355, 130, 24, { kind: 'SOLID' }));
        S.push(spike('s1', 225, 416, 40, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s2', 365, 416, 42, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 330, triggerRadius: 80, startsHidden: true }));
        S.push(spike('s3', 495, 416, 40, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s4', 665, 416, 44, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 90, speed: 190 }));
        D.push(door('d', 900, 374, { kind: 'REAL' }));
        SG.push(sign(110, 396, 'FLOOR IS SAFE?', true));
        break;
      case 3: // Trust Your Feet: split upper invisible path vs lower collapsing fake floor
        P.push(plat('s', 0, 440, 180, 100));
        P.push(plat('f1', 220, 440, 170, 32, { kind: 'FAKE_GROUND', delaySec: 0.3 }));
        P.push(plat('f2', 440, 440, 170, 32, { kind: 'FAKE_GROUND', delaySec: 0.3 }));
        P.push(plat('f3', 660, 440, 150, 32, { kind: 'FAKE_SAFE_ZONE', delaySec: 0.28, safeLabel: 'SAFE?' }));
        P.push(plat('hi1', 245, 370, 110, 24, { kind: 'INVISIBLE' }));
        P.push(plat('hi2', 445, 345, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('hi3', 645, 370, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 835, 390, 165, 150));
        CP.push(checkpoint('cp', 140, 440, 'REAL'));
        D.push(door('d', 905, 324, { kind: 'REAL' }));
        SG.push(sign(90, 396, 'TAKE HIGH AIR ↑', false));
        break;
      case 4: // Invisible Wall: solid floor with invisible blocker barriers you jump over
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('w1', 280, 365, 34, 75, { kind: 'INVISIBLE' }));
        P.push(plat('w2', 520, 355, 36, 85, { kind: 'INVISIBLE' }));
        P.push(plat('w3', 745, 365, 34, 75, { kind: 'INVISIBLE' }));
        P.push(plat('step1', 195, 385, 70, 20));
        P.push(plat('step2', 625, 360, 95, 22, { kind: 'INVISIBLE' }));
        S.push(spike('s1', 395, 416, 40, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s2', 645, 416, 44, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 600, triggerRadius: 85, startsHidden: true }));
        D.push(door('d', 900, 374, { kind: 'REAL' }));
        SG.push(sign(95, 396, 'BONK & HOP', false));
        break;
      case 5: // Blink Step: alternating cyclic disappearing & invisible stepping stones
        P.push(plat('s', 0, 440, 165, 100));
        P.push(plat('c1', 225, 405, 105, 24, { kind: 'DISAPPEARING', disappearsCyclic: true, speed: 1.5 }));
        P.push(plat('i1', 385, 355, 105, 24, { kind: 'INVISIBLE' }));
        P.push(plat('c2', 545, 395, 105, 24, { kind: 'DISAPPEARING', disappearsCyclic: true, speed: 1.7 }));
        P.push(plat('i2', 705, 345, 105, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 855, 370, 145, 170));
        S.push(spike('s1', 735, 321, 34, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 912, 304, { kind: 'REAL' }));
        break;
      case 6: // Blind Leap: narrow invisible islands with falling mid rest
        P.push(plat('s', 0, 440, 150, 100));
        P.push(plat('i1', 220, 415, 86, 24, { kind: 'INVISIBLE' }));
        P.push(plat('f1', 380, 385, 92, 24, { kind: 'FALLING', delaySec: 0.36 }));
        P.push(plat('i2', 545, 355, 86, 24, { kind: 'INVISIBLE' }));
        P.push(plat('i3', 705, 395, 86, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 855, 385, 145, 155));
        S.push(spike('s1', 570, 331, 34, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 910, 319, { kind: 'REAL' }));
        break;
      case 7: // Mirage Hall: 3 doors (2 fake decoys + 1 real behind invisible ledge)
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('h1', 240, 365, 120, 24, { kind: 'INVISIBLE' }));
        P.push(plat('h2', 460, 315, 130, 24, { kind: 'INVISIBLE' }));
        P.push(plat('h3', 680, 365, 120, 24, { kind: 'SOLID' }));
        S.push(spike('s1', 390, 416, 40, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s2', 610, 416, 40, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('fk1', 278, 299, { kind: 'FAKE_LAUGH' }));
        D.push(door('fk2', 880, 374, { kind: 'FAKE_SPIKE' }));
        D.push(door('real', 504, 249, { kind: 'REAL' }));
        SG.push(sign(875, 336, 'REAL EXIT →', true));
        break;
      case 8: // Phantom Floor: moving elevator + invisible sky route + teleport prank
        P.push(plat('s', 0, 440, 165, 100));
        P.push(plat('mv', 225, 420, 105, 24, { kind: 'MOVING', moveDy: -95, speed: 1.7 }));
        P.push(plat('i1', 385, 315, 125, 24, { kind: 'INVISIBLE' }));
        P.push(plat('i2', 575, 355, 120, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 755, 375, 245, 165));
        T.push(trigger('tp', 430, 260, 40, 55, 'TELEPORT_TRAP', { targetX: 60, targetY: 390, label: 'NOPE!' }));
        S.push(spike('s1', 805, 351, 38, 24, { direction: 'UP', invisibleUntilNear: true }));
        CP.push(checkpoint('cp', 120, 440, 'REAL'));
        D.push(door('d', 905, 309, { kind: 'REAL' }));
        break;
      default: // BOSS 3: INVISIBLE KING
        P.push(plat('s', 0, 440, 180, 100));
        P.push(plat('i1', 235, 390, 110, 24, { kind: 'INVISIBLE' }));
        P.push(plat('mv', 405, 345, 115, 24, { kind: 'MOVING', moveDy: -60, speed: 2.0 }));
        P.push(plat('i2', 575, 300, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 745, 365, 255, 175));
        S.push(spike('s1', 270, 366, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s2', 610, 276, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        // Guard the middle of e without touching initial door (900) or runaway target (765)
        S.push(spike('s3', 820, 341, 36, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 32, speed: 210 }));
        D.push(door('fk', 435, 280, { kind: 'FAKE_SPIKE' }));
        D.push(door('d', 900, 299, { kind: 'FAKE_RUNAWAY', runawayTargetX: 765, runawayTargetY: 299 }));
        break;
    }
    return { startsInverted: false, enableClone: false, memoryPeriod: 0, wallSpeed: 0, invertControlsX: null };
  }

  function buildWorld4(idx, rng, P, S, D, CP, T, SG) {
    // World 4: Gravity Is Broken — 10 distinct flip-gate puzzles (always normal gravity at exit!)
    let startsInverted = false;
    P.push(plat('floor', 0, 440, 1000, 100));
    P.push(plat('ceil', 0, 0, 1000, 52));

    switch (idx) {
      case 0: // Upside Down: simple 2-flip intro
        T.push(trigger('g1', 240, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 590, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        S.push(spike('s1', 395, 52, 52, 24, { direction: 'DOWN' }));
        S.push(spike('s2', 415, 416, 60, 24, { direction: 'UP' }));
        S.push(spike('s3', 760, 416, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 720, triggerRadius: 80, startsHidden: true }));
        SG.push(sign(110, 396, 'FLIP ZONE →', false));
        break;
      case 1: // Ceiling Walk: start inverted, 1 flip to floor late
        startsInverted = true;
        T.push(trigger('g1', 640, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        P.push(plat('cstep', 310, 128, 120, 22));
        S.push(spike('s1', 210, 52, 44, 24, { direction: 'DOWN' }));
        S.push(spike('s2', 485, 52, 48, 24, { direction: 'DOWN', kind: 'SLIDE_SPIKE', moveDx: 90, speed: 170 }));
        S.push(spike('s3', 775, 416, 40, 24, { direction: 'UP' }));
        SG.push(sign(110, 118, 'ROOF WALK →', false));
        break;
      case 2: // Anti-Drop: sky bridge between flip gates
        T.push(trigger('g1', 210, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        P.push(plat('sky1', 340, 130, 135, 22));
        P.push(plat('sky2', 525, 195, 120, 22, { kind: 'INVISIBLE' }));
        T.push(trigger('g2', 690, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        S.push(spike('s1', 390, 52, 48, 24, { direction: 'DOWN' }));
        S.push(spike('s2', 555, 52, 48, 24, { direction: 'DOWN' }));
        S.push(spike('s3', 805, 416, 38, 24, { direction: 'UP', invisibleUntilNear: true }));
        break;
      case 3: // Flip Switch: 4 rapid flips floor-roof-floor-roof-floor
        T.push(trigger('g1', 190, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 360, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g3', 530, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g4', 700, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        S.push(spike('s1', 270, 52, 42, 24, { direction: 'DOWN' }));
        S.push(spike('s2', 440, 416, 42, 24, { direction: 'UP' }));
        S.push(spike('s3', 610, 52, 42, 24, { direction: 'DOWN' }));
        break;
      case 4: // Sky Floor: starts inverted + moving mid blocker
        startsInverted = true;
        T.push(trigger('g1', 280, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 500, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g3', 725, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        P.push(plat('mv', 360, 260, 115, 22, { kind: 'MOVING', moveDy: -90, speed: 1.8 }));
        S.push(spike('s1', 390, 416, 44, 24, { direction: 'UP' }));
        S.push(spike('s2', 610, 52, 44, 24, { direction: 'DOWN' }));
        break;
      case 5: // Newton Cries: falling decoy + ceiling pop spikes
        T.push(trigger('g1', 235, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 625, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        P.push(plat('flk', 385, 130, 130, 22, { kind: 'FAKE_GROUND', delaySec: 0.32 }));
        S.push(spike('s1', 310, 52, 40, 24, { direction: 'DOWN', kind: 'DELAYED_SPIKE', triggerX: 295, triggerRadius: 80, moveDy: 85, speed: 290, delaySec: 0.18 }));
        S.push(spike('s2', 500, 52, 40, 24, { direction: 'DOWN', kind: 'DELAYED_SPIKE', triggerX: 485, triggerRadius: 80, moveDy: 85, speed: 300, delaySec: 0.18 }));
        S.push(spike('s3', 765, 416, 44, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 730, triggerRadius: 80, startsHidden: true }));
        break;
      case 6: // Double Flip: mid checkpoint + decoy door
        T.push(trigger('g1', 200, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 410, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        CP.push(checkpoint('cpBad', 490, 440, 'FAKE_NOPE'));
        T.push(trigger('g3', 560, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g4', 735, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        D.push(door('fk', 300, 52, { kind: 'FAKE_LAUGH' }));
        S.push(spike('s1', 645, 52, 42, 24, { direction: 'DOWN' }));
        break;
      case 7: // Orbit Gap: pit in the middle of the floor — must flip across!
        P.length = 0;
        P.push(plat('flL', 0, 440, 270, 100));
        P.push(plat('flR', 680, 440, 320, 100));
        P.push(plat('ceil', 0, 0, 1000, 52));
        T.push(trigger('g1', 210, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 700, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        S.push(spike('s1', 390, 52, 44, 24, { direction: 'DOWN' }));
        S.push(spike('s2', 560, 52, 44, 24, { direction: 'DOWN', kind: 'SLIDE_SPIKE', moveDx: -80, speed: 185 }));
        S.push(spike('s3', 805, 416, 38, 24, { direction: 'UP', invisibleUntilNear: true }));
        SG.push(sign(110, 396, 'USE THE ROOF ↑', false));
        break;
      case 8: // Head Rush: inverted start + ceiling pit + floor slide spike
        startsInverted = true;
        P.length = 0;
        P.push(plat('ceilL', 0, 0, 310, 52));
        P.push(plat('ceilR', 640, 0, 360, 52));
        P.push(plat('floor', 0, 440, 1000, 100));
        T.push(trigger('g1', 240, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 580, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g3', 725, 52, 46, 388, 'GRAVITY_SWITCH', { once: true }));
        S.push(spike('s1', 415, 416, 48, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 90, speed: 205 }));
        S.push(spike('s2', 665, 52, 42, 24, { direction: 'DOWN' }));
        break;
      default: // BOSS 4: GRAVITY MASTER
        startsInverted = true;
        P.length = 0;
        P.push(plat('floorL', 0, 440, 320, 100));
        P.push(plat('floorR', 590, 440, 410, 100));
        P.push(plat('ceil', 0, 0, 1000, 52));
        P.push(plat('mid', 410, 235, 110, 22, { kind: 'MOVING', moveDy: 40, speed: 2.1 }));
        T.push(trigger('g1', 185, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g2', 355, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g3', 530, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g4', 705, 52, 44, 388, 'GRAVITY_SWITCH', { once: true }));
        T.push(trigger('g5', 810, 52, 40, 388, 'GRAVITY_SWITCH', { once: true }));
        S.push(spike('s1', 260, 416, 42, 24, { direction: 'UP' }));
        S.push(spike('s2', 610, 52, 46, 24, { direction: 'DOWN', kind: 'SLIDE_SPIKE', moveDx: 70, speed: 220 }));
        break;
    }

    D.push(door('d', 900, 374, { kind: 'REAL' }));
    return { startsInverted, enableClone: false, memoryPeriod: 0, wallSpeed: 0, invertControlsX: null };
  }

  function buildWorld5(idx, rng, P, S, D, CP, T, SG) {
    // World 5: Memory Maze — 10 distinct flash-path levels
    const memoryPeriod = Math.max(2.0, 3.5 - idx * 0.14);
    P.push(plat('s', 0, 440, 165, 100));

    switch (idx) {
      case 0: // Flash Path: straight line of 4 memory tiles
        [230, 380, 530, 680].forEach((x, i) => P.push(plat(`m${i}`, x, 420, 108, 26, { kind: 'MEMORY_TILE' })));
        P.push(plat('e', 840, 410, 160, 130));
        SG.push(sign(95, 396, 'MEMORIZE!', false));
        break;
      case 1: // Short Memory: climbing stairs
        [
          [225, 415],
          [375, 360],
          [525, 305],
          [680, 355],
        ].forEach(([x, y], i) => P.push(plat(`m${i}`, x, y, 105, 24, { kind: 'MEMORY_TILE' })));
        P.push(plat('e', 835, 385, 165, 155));
        break;
      case 2: // Blink & Leap: high-low wave
        [
          [220, 410],
          [365, 335],
          [515, 410],
          [665, 335],
        ].forEach(([x, y], i) => P.push(plat(`m${i}`, x, y, 106, 24, { kind: 'MEMORY_TILE' })));
        P.push(plat('e', 830, 380, 170, 160));
        S.push(spike('s1', 550, 386, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        break;
      case 3: // Don't Forget: memory tiles + fake upper door
        P.push(plat('m1', 225, 390, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m2', 395, 330, 125, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m3', 575, 380, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m4', 735, 335, 95, 24, { kind: 'SOLID' }));
        P.push(plat('e', 860, 385, 140, 155));
        D.push(door('fk', 435, 264, { kind: 'FAKE_LAUGH' }));
        break;
      case 4: // Pop Quiz: pop spikes hidden on memory tiles
        P.push(plat('m1', 220, 410, 120, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m2', 395, 385, 125, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m3', 575, 360, 120, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 760, 375, 240, 165));
        S.push(spike('s1', 440, 361, 36, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 400, triggerRadius: 80, startsHidden: true }));
        S.push(spike('s2', 805, 351, 38, 24, { direction: 'UP', invisibleUntilNear: true }));
        break;
      case 5: // Memory Lane: 5 tighter islands alternating memory & falling
        P.push(plat('m1', 215, 410, 90, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('f1', 355, 380, 90, 24, { kind: 'FALLING', delaySec: 0.34 }));
        P.push(plat('m2', 495, 350, 90, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('f2', 635, 385, 90, 24, { kind: 'FALLING', delaySec: 0.34 }));
        P.push(plat('m3', 765, 355, 80, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 875, 385, 125, 155));
        break;
      case 6: // Disappearing Ink: moving center + memory wings
        P.push(plat('m1', 225, 395, 108, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('mv', 390, 365, 120, 24, { kind: 'MOVING', moveDy: -55, speed: 1.9 }));
        P.push(plat('m2', 575, 320, 108, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m3', 735, 365, 92, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 855, 385, 145, 155));
        S.push(spike('s1', 610, 296, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        break;
      case 7: // Mental Map: checkpoint halfway across twin deck
        P.push(plat('m1', 225, 405, 110, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('mid', 390, 375, 140, 28, { kind: 'SOLID' }));
        CP.push(checkpoint('cp', 455, 375, 'REAL'));
        P.push(plat('m2', 585, 345, 105, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m3', 735, 305, 105, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 865, 355, 135, 185));
        T.push(trigger('tp', 620, 290, 38, 55, 'TELEPORT_TRAP', { targetX: 430, targetY: 330, label: 'RETRY!' }));
        break;
      case 8: // Final Exam: 4 fast memory tiles + invisible mid wall
        P.push(plat('m1', 215, 415, 100, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m2', 360, 365, 105, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('inv', 515, 325, 100, 24, { kind: 'INVISIBLE' }));
        P.push(plat('m3', 665, 365, 100, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 820, 385, 180, 155));
        S.push(spike('s1', 860, 361, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 815, triggerRadius: 85, startsHidden: true }));
        break;
      default: // BOSS 5: THE MEMORY
        P.push(plat('m1', 220, 405, 105, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m2', 375, 355, 105, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('mv', 530, 315, 110, 24, { kind: 'MOVING', moveDx: 55, speed: 2.0 }));
        P.push(plat('m3', 690, 355, 105, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 840, 370, 160, 170));
        S.push(spike('s1', 410, 331, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s2', 725, 331, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('fk', 395, 289, { kind: 'FAKE_SPIKE' }));
        D.push(door('d', 908, 304, { kind: 'REAL' }));
        return { startsInverted: false, enableClone: false, memoryPeriod: 1.95, wallSpeed: 0, invertControlsX: null };
    }

    const last = P[P.length - 1];
    D.push(door('d', Math.min(925, last.x + last.w - 75), last.y - 66, { kind: 'REAL' }));
    return { startsInverted: false, enableClone: false, memoryPeriod, wallSpeed: 0, invertControlsX: null };
  }

  function buildWorld6(idx, rng, P, S, D, CP, T, SG) {
    // World 6: Checkpoint Nightmare — 10 distinct fake-flag mindgames
    switch (idx) {
      case 0: // Liar's Flag
        P.push(plat('s', 0, 440, 260, 100));
        P.push(plat('m', 345, 410, 260, 130));
        P.push(plat('e', 690, 385, 310, 155));
        CP.push(checkpoint('cpGood', 195, 440, 'REAL'));
        CP.push(checkpoint('cpBad', 465, 410, 'FAKE_NOPE'));
        S.push(spike('s1', 780, 361, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 730, triggerRadius: 90, startsHidden: true }));
        D.push(door('d', 900, 319, { kind: 'REAL' }));
        break;
      case 1: // Safe-ish: fake safe zone beneath a real high platform
        P.push(plat('s', 0, 440, 220, 100));
        P.push(plat('sf', 285, 440, 170, 32, { kind: 'FAKE_SAFE_ZONE', delaySec: 0.25, safeLabel: 'SAFE?' }));
        P.push(plat('hi', 315, 365, 130, 24));
        P.push(plat('m', 515, 395, 170, 145));
        P.push(plat('e', 750, 375, 250, 165));
        CP.push(checkpoint('cpBad', 585, 395, 'FAKE_SPIKE'));
        D.push(door('d', 895, 309, { kind: 'REAL' }));
        break;
      case 2: // False Hope: full floor with spike trap right behind fake flag
        P.push(plat('fl', 0, 440, 1000, 100));
        CP.push(checkpoint('cp1', 300, 440, 'FAKE_SPIKE'));
        P.push(plat('hi', 255, 360, 110, 22));
        CP.push(checkpoint('cp2', 560, 440, 'REAL'));
        S.push(spike('s1', 395, 416, 48, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 95, speed: 210 }));
        S.push(spike('s2', 745, 416, 42, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 895, 374, { kind: 'REAL' }));
        break;
      case 3: // Respawn Roulette: 3 flags on staggered islands
        P.push(plat('s', 0, 440, 200, 100));
        P.push(plat('m1', 265, 390, 145, 26));
        P.push(plat('m2', 480, 345, 145, 26));
        P.push(plat('m3', 695, 385, 305, 155));
        CP.push(checkpoint('c1', 325, 390, 'FAKE_NOPE'));
        CP.push(checkpoint('c2', 540, 345, 'FAKE_SPIKE'));
        CP.push(checkpoint('c3', 760, 385, 'REAL'));
        S.push(spike('s1', 835, 361, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 790, triggerRadius: 80, startsHidden: true }));
        D.push(door('d', 912, 319, { kind: 'REAL' }));
        break;
      case 4: // Trap Banner: high road skips the smiling trap banner
        P.push(plat('s', 0, 440, 180, 100));
        P.push(plat('lo', 235, 440, 470, 32, { kind: 'FAKE_GROUND', delaySec: 0.3 }));
        CP.push(checkpoint('cp', 450, 440, 'FAKE_SPIKE'));
        P.push(plat('u1', 230, 365, 115, 24));
        P.push(plat('u2', 415, 315, 120, 24));
        P.push(plat('u3', 605, 355, 115, 24, { kind: 'FALLING', delaySec: 0.35 }));
        P.push(plat('e', 775, 385, 225, 155));
        D.push(door('d', 900, 319, { kind: 'REAL' }));
        SG.push(sign(435, 392, 'FREE CHECKPOINT', true));
        break;
      case 5: // Trust Issues: teleport trap + fake flag + invisible bridge
        P.push(plat('s', 0, 440, 210, 100));
        P.push(plat('m', 285, 395, 160, 26));
        P.push(plat('inv', 520, 355, 130, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 725, 375, 275, 165));
        CP.push(checkpoint('c1', 165, 440, 'REAL'));
        CP.push(checkpoint('c2', 355, 395, 'FAKE_NOPE'));
        T.push(trigger('tp', 405, 340, 36, 55, 'TELEPORT_TRAP', { targetX: 60, targetY: 390, label: 'SIKE!' }));
        D.push(door('d', 900, 309, { kind: 'REAL' }));
        break;
      case 6: // Bait & Switch: runaway door + decoy checkpoint
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('u1', 350, 360, 150, 24));
        P.push(plat('u2', 600, 315, 145, 24));
        CP.push(checkpoint('c1', 500, 440, 'FAKE_SPIKE'));
        S.push(spike('s1', 260, 416, 42, 24, { direction: 'UP' }));
        S.push(spike('s2', 690, 416, 42, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 640, triggerRadius: 80, startsHidden: true }));
        D.push(door('d', 880, 374, { kind: 'FAKE_RUNAWAY', runawayTargetX: 650, runawayTargetY: 249 }));
        break;
      case 7: // Checkmate: falling steps between real & fake flags
        P.push(plat('s', 0, 440, 195, 100));
        CP.push(checkpoint('c1', 145, 440, 'REAL'));
        P.push(plat('f1', 255, 410, 105, 24, { kind: 'FALLING', delaySec: 0.34 }));
        P.push(plat('m', 420, 385, 150, 26));
        CP.push(checkpoint('c2', 490, 385, 'FAKE_NOPE'));
        P.push(plat('f2', 630, 355, 105, 24, { kind: 'FALLING', delaySec: 0.34 }));
        P.push(plat('e', 795, 375, 205, 165));
        S.push(spike('s1', 835, 351, 38, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 908, 309, { kind: 'REAL' }));
        break;
      case 8: // Red Flag: 2 fake flags + fake door + moving platform
        P.push(plat('s', 0, 440, 200, 100));
        P.push(plat('mv', 265, 410, 115, 24, { kind: 'MOVING', moveDy: -70, speed: 1.8 }));
        P.push(plat('m', 445, 330, 160, 26));
        P.push(plat('e', 690, 380, 310, 160));
        CP.push(checkpoint('c1', 515, 330, 'FAKE_SPIKE'));
        CP.push(checkpoint('c2', 755, 380, 'FAKE_NOPE'));
        D.push(door('fk', 555, 264, { kind: 'FAKE_LAUGH' }));
        D.push(door('d', 905, 314, { kind: 'REAL' }));
        break;
      default: // BOSS 6: THE CHECKPOINT
        P.push(plat('s', 0, 440, 190, 100));
        P.push(plat('m1', 250, 395, 140, 26, { kind: 'FAKE_SAFE_ZONE', delaySec: 0.45, safeLabel: 'SAVE?' }));
        P.push(plat('hi', 295, 340, 130, 24, { kind: 'SOLID' }));
        P.push(plat('m2', 525, 370, 145, 26));
        P.push(plat('e', 735, 365, 265, 175));
        CP.push(checkpoint('cp1', 310, 395, 'FAKE_NOPE'));
        CP.push(checkpoint('cp2', 595, 370, 'FAKE_SPIKE'));
        CP.push(checkpoint('cpReal', 355, 340, 'REAL'));
        S.push(spike('s1', 795, 341, 44, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 65, speed: 220 }));
        D.push(door('d', 905, 299, { kind: 'FAKE_RUNAWAY', runawayTargetX: 575, runawayTargetY: 304 }));
        break;
    }
    return { startsInverted: false, enableClone: false, memoryPeriod: 0, wallSpeed: 0, invertControlsX: null };
  }

  function buildWorld7(idx, rng, P, S, D, CP, T, SG) {
    // World 7: Your Clone Is Your Enemy — 10 distinct echo-chase arenas
    switch (idx) {
      case 0: // Echo Step
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('h1', 240, 360, 130, 24));
        P.push(plat('h2', 490, 325, 130, 24));
        S.push(spike('s1', 395, 416, 42, 24, { direction: 'UP' }));
        S.push(spike('s2', 660, 416, 42, 24, { direction: 'UP' }));
        D.push(door('d', 895, 374, { kind: 'REAL' }));
        SG.push(sign(100, 396, "DON'T STOP", false));
        break;
      case 1: // Deja Vu: high safe route while clone copies floor
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('h1', 220, 365, 120, 24));
        P.push(plat('h2', 400, 305, 130, 24));
        P.push(plat('h3', 600, 305, 130, 24));
        S.push(spike('s1', 505, 416, 46, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 100, speed: 190 }));
        D.push(door('d', 885, 374, { kind: 'REAL' }));
        break;
      case 2: // Past Mistakes: staggered disappearing ledges
        P.push(plat('s', 0, 440, 190, 100));
        P.push(plat('d1', 250, 410, 115, 24, { kind: 'DISAPPEARING', disappearsOnTouch: true, delaySec: 0.48 }));
        P.push(plat('d2', 430, 375, 115, 24, { kind: 'FALLING', delaySec: 0.42 }));
        P.push(plat('d3', 610, 345, 115, 24, { kind: 'DISAPPEARING', disappearsOnTouch: true, delaySec: 0.48 }));
        P.push(plat('e', 790, 370, 210, 170));
        D.push(door('d', 905, 304, { kind: 'REAL' }));
        break;
      case 3: // Twin Trouble: twin sliding spikes on floor
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('m', 420, 360, 150, 24, { kind: 'MOVING', moveDx: 80, speed: 1.7 }));
        S.push(spike('s1', 260, 416, 40, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 130, speed: 210 }));
        S.push(spike('s2', 560, 416, 40, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 130, speed: 220 }));
        D.push(door('d', 900, 374, { kind: 'REAL' }));
        break;
      case 4: // Shadow Tag: zigzag platforms up & down
        P.push(plat('s', 0, 440, 175, 100));
        P.push(plat('z1', 235, 370, 125, 24));
        P.push(plat('z2', 430, 420, 125, 24));
        P.push(plat('z3', 625, 355, 125, 24));
        P.push(plat('e', 810, 385, 190, 155));
        S.push(spike('s1', 475, 396, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 905, 319, { kind: 'REAL' }));
        break;
      case 5: // Mirror Sprint: flat fast sprint with pop spikes & optional overhead hop
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('hop', 435, 360, 120, 22, { kind: 'FALLING', delaySec: 0.35 }));
        S.push(spike('s1', 290, 416, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 250, triggerRadius: 80, startsHidden: true }));
        S.push(spike('s2', 490, 416, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 450, triggerRadius: 80, startsHidden: true }));
        S.push(spike('s3', 690, 416, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 650, triggerRadius: 80, startsHidden: true }));
        D.push(door('d', 905, 374, { kind: 'REAL' }));
        SG.push(sign(110, 396, 'SPRINT! →', false));
        break;
      case 6: // Copycat: fake door trap wastes time if you hesitate
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('u1', 300, 360, 130, 24));
        P.push(plat('u2', 555, 315, 130, 24));
        D.push(door('fk', 340, 294, { kind: 'FAKE_LAUGH' }));
        D.push(door('fk2', 880, 374, { kind: 'FAKE_SPIKE' }));
        D.push(door('d', 598, 249, { kind: 'REAL' }));
        S.push(spike('s1', 465, 416, 42, 24, { direction: 'UP' }));
        break;
      case 7: // Late Self: moving elevator + invisible bridge
        P.push(plat('s', 0, 440, 175, 100));
        P.push(plat('mv', 235, 420, 110, 24, { kind: 'MOVING', moveDy: -85, speed: 1.9 }));
        P.push(plat('inv', 415, 325, 125, 24, { kind: 'INVISIBLE' }));
        P.push(plat('p3', 610, 355, 120, 24, { kind: 'SOLID' }));
        P.push(plat('e', 790, 375, 210, 165));
        D.push(door('d', 905, 309, { kind: 'REAL' }));
        break;
      case 8: // Paradox: teleport trap right behind the middle ledge
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('m', 340, 360, 145, 24));
        P.push(plat('m2', 585, 320, 135, 24));
        T.push(trigger('tp', 475, 380, 40, 60, 'TELEPORT_TRAP', { targetX: 60, targetY: 390, label: 'LOOP!' }));
        S.push(spike('s1', 745, 416, 42, 24, { direction: 'UP' }));
        D.push(door('d', 895, 374, { kind: 'REAL' }));
        break;
      default: // BOSS 7: THE CLONE
        P.push(plat('s', 0, 440, 185, 100));
        P.push(plat('m1', 240, 385, 115, 24, { kind: 'MOVING', moveDy: -45, speed: 2.1 }));
        P.push(plat('m2', 415, 330, 120, 24, { kind: 'FALLING', delaySec: 0.45 }));
        P.push(plat('m3', 595, 290, 120, 24, { kind: 'SOLID' }));
        P.push(plat('e', 775, 365, 225, 175));
        // Place s1 on left edge of m3 away from runaway target (630,224), and s2 cleanly between x=790..855
        S.push(spike('s1', 595, 266, 28, 24, { direction: 'UP', invisibleUntilNear: true }));
        S.push(spike('s2', 790, 341, 36, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 62, speed: 230 }));
        D.push(door('d', 905, 299, { kind: 'FAKE_RUNAWAY', runawayTargetX: 630, runawayTargetY: 224 }));
        break;
    }
    return { startsInverted: false, enableClone: true, memoryPeriod: 0, wallSpeed: 0, invertControlsX: null };
  }

  function buildWorld8(idx, rng, P, S, D, CP, T, SG) {
    // World 8: The World Is Alive — 10 distinct closing-wall & kinetic stages
    const wallSpeed = 48 + idx * 3.8;
    P.push(plat('s', 0, 440, 195, 100));

    switch (idx) {
      case 0: // Tilted Floor
        P.push(plat('r1', 255, 410, 145, 26, { kind: 'ROTATING', speed: 2.0, rotateAmpDeg: 18 }));
        P.push(plat('r2', 460, 385, 145, 26, { kind: 'ROTATING', speed: 2.2, rotateAmpDeg: 20 }));
        P.push(plat('r3', 665, 365, 125, 26, { kind: 'SOLID' }));
        P.push(plat('e', 845, 385, 155, 155));
        break;
      case 1: // Closing In: low stepping run
        P.push(plat('c1', 245, 415, 130, 26, { kind: 'CHANGING_GEOMETRY', moveDx: 26, moveDy: -18 }));
        P.push(plat('c2', 435, 395, 130, 26, { kind: 'CHANGING_GEOMETRY', moveDx: -22, moveDy: 16 }));
        P.push(plat('c3', 625, 375, 130, 26, { kind: 'CHANGING_GEOMETRY', moveDx: 24, moveDy: -22 }));
        P.push(plat('e', 815, 385, 185, 155));
        break;
      case 2: // Breathing Walls: alternating elevators
        P.push(plat('m1', 255, 410, 120, 24, { kind: 'MOVING', moveDy: -60, speed: 2.0 }));
        P.push(plat('m2', 435, 355, 120, 24, { kind: 'MOVING', moveDy: 50, speed: 2.0 }));
        P.push(plat('m3', 615, 390, 125, 24, { kind: 'MOVING', moveDy: -55, speed: 2.2 }));
        P.push(plat('e', 805, 370, 195, 170));
        break;
      case 3: // Shift Arena: horizontal sliders
        P.push(plat('h1', 250, 405, 120, 24, { kind: 'MOVING', moveDx: 45, speed: 1.9 }));
        P.push(plat('h2', 465, 360, 120, 24, { kind: 'MOVING', moveDx: -45, speed: 2.1 }));
        P.push(plat('f1', 665, 340, 110, 24, { kind: 'FALLING', delaySec: 0.35 }));
        P.push(plat('e', 825, 375, 175, 165));
        break;
      case 4: // Alive & Angry: twin rotating seesaws + spike finale
        P.push(plat('r1', 260, 400, 165, 26, { kind: 'ROTATING', speed: 2.3, rotateAmpDeg: 22 }));
        P.push(plat('sMid', 490, 385, 95, 24));
        P.push(plat('r2', 640, 365, 150, 26, { kind: 'ROTATING', speed: 2.4, rotateAmpDeg: 20 }));
        P.push(plat('e', 840, 385, 160, 155));
        S.push(spike('s1', 520, 361, 36, 24, { direction: 'UP', invisibleUntilNear: true }));
        break;
      case 5: // Slide Escape: falling floor + fast elevator
        P.push(plat('f1', 245, 420, 110, 24, { kind: 'FALLING', delaySec: 0.32 }));
        P.push(plat('mv', 415, 400, 115, 24, { kind: 'MOVING', moveDy: -85, speed: 2.2 }));
        P.push(plat('ch', 590, 325, 125, 24, { kind: 'CHANGING_GEOMETRY', moveDx: 28, moveDy: 24 }));
        P.push(plat('e', 780, 365, 220, 175));
        break;
      case 6: // Squeeze Play: low ceiling tunnel over kinetic floor
        P.push(plat('ceil', 260, 200, 440, 36));
        P.push(plat('p1', 250, 410, 130, 26, { kind: 'MOVING', moveDx: 35, speed: 1.8 }));
        P.push(plat('p2', 445, 395, 130, 26, { kind: 'ROTATING', speed: 1.9, rotateAmpDeg: 14 }));
        P.push(plat('p3', 635, 390, 130, 26, { kind: 'FALLING', delaySec: 0.38 }));
        P.push(plat('e', 815, 385, 185, 155));
        S.push(spike('sp1', 350, 236, 40, 24, { direction: 'DOWN', kind: 'DELAYED_SPIKE', triggerX: 330, triggerRadius: 80, moveDy: 95, speed: 320, delaySec: 0.16 }));
        S.push(spike('sp2', 560, 236, 40, 24, { direction: 'DOWN', kind: 'DELAYED_SPIKE', triggerX: 540, triggerRadius: 80, moveDy: 95, speed: 320, delaySec: 0.16 }));
        break;
      case 7: // Quake Run: all rapid falling slabs
        [
          [240, 415],
          [375, 390],
          [510, 365],
          [645, 395],
        ].forEach(([x, y], i) => P.push(plat(`q${i}`, x, y, 96, 24, { kind: 'FALLING', delaySec: 0.3 })));
        P.push(plat('e', 795, 385, 205, 155));
        S.push(spike('s1', 835, 361, 38, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 790, triggerRadius: 85, startsHidden: true }));
        break;
      case 8: // Living Maze: upper kinetic shortcut vs lower trap floor
        P.push(plat('lo', 240, 440, 480, 30, { kind: 'FAKE_GROUND', delaySec: 0.25 }));
        P.push(plat('u1', 245, 365, 115, 24, { kind: 'ROTATING', speed: 2.0, rotateAmpDeg: 16 }));
        P.push(plat('u2', 425, 320, 120, 24, { kind: 'MOVING', moveDx: 35, speed: 2.1 }));
        P.push(plat('u3', 610, 355, 120, 24, { kind: 'CHANGING_GEOMETRY', moveDx: 20, moveDy: -20 }));
        P.push(plat('e', 785, 375, 215, 165));
        break;
      default: // BOSS 8: THE WORLD
        P.push(plat('r1', 240, 405, 125, 24, { kind: 'ROTATING', speed: 2.4, rotateAmpDeg: 20 }));
        P.push(plat('m1', 420, 360, 120, 24, { kind: 'MOVING', moveDy: -55, speed: 2.3 }));
        P.push(plat('c1', 595, 330, 125, 24, { kind: 'CHANGING_GEOMETRY', moveDx: 26, moveDy: -26 }));
        P.push(plat('e', 775, 365, 225, 175));
        // Guard the gap between target door (785) and initial door (915) without overlapping either
        S.push(spike('s1', 838, 341, 34, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 32, speed: 225 }));
        break;
    }

    const last = P[P.length - 1];
    D.push(door('d', Math.min(915, last.x + last.w - 75), last.y - 66, { kind: idx === 9 ? 'FAKE_RUNAWAY' : 'REAL', runawayTargetX: 785, runawayTargetY: last.y - 66 }));
    return { startsInverted: false, enableClone: false, memoryPeriod: 0, wallSpeed, invertControlsX: null };
  }

  function buildWorld9(idx, rng, P, S, D, CP, T, SG) {
    // World 9: Ultimate Troll — 10 distinct multi-mechanic mashups
    let enableClone = false;
    let memoryPeriod = 0;
    let wallSpeed = 0;

    switch (idx) {
      case 0: // Combo Meal: fake ground + invisible + cyclic
        P.push(plat('s', 0, 440, 185, 100));
        P.push(plat('f1', 245, 410, 115, 24, { kind: 'FAKE_GROUND', delaySec: 0.34 }));
        P.push(plat('c1', 420, 365, 115, 24, { kind: 'DISAPPEARING', disappearsCyclic: true, speed: 1.7 }));
        P.push(plat('i1', 595, 335, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 770, 375, 230, 165));
        CP.push(checkpoint('cp', 145, 440, 'REAL'));
        D.push(door('fk', 455, 299, { kind: 'FAKE_LAUGH' }));
        D.push(door('d', 905, 309, { kind: 'REAL' }));
        break;
      case 1: // Zero Mercy: sliding blades + fake flag + fake safe zone
        P.push(plat('s', 0, 440, 195, 100));
        P.push(plat('sf', 255, 415, 165, 28, { kind: 'FAKE_SAFE_ZONE', delaySec: 0.28, safeLabel: 'SAFE' }));
        P.push(plat('hi', 280, 360, 130, 24));
        P.push(plat('m', 515, 385, 150, 26));
        P.push(plat('e', 755, 370, 245, 170));
        CP.push(checkpoint('cpBad', 585, 385, 'FAKE_SPIKE'));
        // Guard approach to real door (905) without sweeping into door hitbox
        S.push(spike('s1', 785, 346, 36, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 72, speed: 230 }));
        D.push(door('d', 905, 304, { kind: 'REAL' }));
        break;
      case 2: // Fake Everything: 3 fake doors + real hidden top exit
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('u1', 260, 365, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('u2', 450, 300, 120, 24));
        P.push(plat('u3', 645, 340, 115, 24, { kind: 'FALLING', delaySec: 0.35 }));
        D.push(door('f1', 290, 374, { kind: 'FAKE_LAUGH' }));
        D.push(door('f2', 575, 374, { kind: 'FAKE_SPIKE' }));
        D.push(door('f3', 880, 374, { kind: 'FAKE_TELEPORT', teleportX: 60, teleportY: 390 }));
        D.push(door('d', 490, 234, { kind: 'REAL' }));
        SG.push(sign(875, 336, 'REAL EXIT!', true));
        break;
      case 3: // Gravity Clone: clone + memory floor
        enableClone = true;
        memoryPeriod = 3.0;
        P.push(plat('s', 0, 440, 175, 100));
        P.push(plat('m1', 235, 405, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m2', 410, 360, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m3', 585, 325, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 765, 375, 235, 165));
        D.push(door('d', 900, 309, { kind: 'REAL' }));
        break;
      case 4: // Panic Sprint: clone + closing wall + flat spikes
        enableClone = true;
        wallSpeed = 48;
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('u1', 350, 365, 120, 24));
        S.push(spike('s1', 265, 416, 40, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 230, triggerRadius: 80, startsHidden: true }));
        S.push(spike('s2', 525, 416, 42, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 95, speed: 220 }));
        S.push(spike('s3', 745, 416, 40, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 900, 374, { kind: 'REAL' }));
        break;
      case 5: // Invisible Flip: invisible bridge + rotating center
        enableClone = true;
        P.push(plat('s', 0, 440, 175, 100));
        P.push(plat('i1', 235, 400, 110, 24, { kind: 'INVISIBLE' }));
        P.push(plat('r1', 410, 360, 145, 26, { kind: 'ROTATING', speed: 2.2, rotateAmpDeg: 20 }));
        P.push(plat('i2', 615, 330, 110, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 785, 375, 215, 165));
        D.push(door('d', 900, 309, { kind: 'REAL' }));
        break;
      case 6: // Trap Orchestra: elevator + teleport + fake checkpoint + memory
        memoryPeriod = 2.8;
        P.push(plat('s', 0, 440, 180, 100));
        P.push(plat('mv', 240, 415, 110, 24, { kind: 'MOVING', moveDy: -75, speed: 1.9 }));
        P.push(plat('m1', 410, 330, 120, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('p2', 595, 370, 130, 26));
        P.push(plat('e', 785, 375, 215, 165));
        CP.push(checkpoint('cpBad', 655, 370, 'FAKE_NOPE'));
        T.push(trigger('tp', 450, 275, 36, 55, 'TELEPORT_TRAP', { targetX: 60, targetY: 390, label: 'ENCORE!' }));
        D.push(door('d', 905, 309, { kind: 'REAL' }));
        break;
      case 7: // No Chill: wall + falling steps + runaway door
        wallSpeed = 52;
        P.push(plat('s', 0, 440, 180, 100));
        P.push(plat('f1', 245, 410, 110, 24, { kind: 'FALLING', delaySec: 0.34 }));
        P.push(plat('f2', 415, 365, 115, 24, { kind: 'FALLING', delaySec: 0.34 }));
        P.push(plat('f3', 590, 325, 115, 24, { kind: 'SOLID' }));
        P.push(plat('e', 770, 370, 230, 170));
        D.push(door('d', 900, 304, { kind: 'FAKE_RUNAWAY', runawayTargetX: 630, runawayTargetY: 259 }));
        break;
      case 8: // Chaos Theory: rotating + invisible + memory + clone
        enableClone = true;
        memoryPeriod = 2.6;
        P.push(plat('s', 0, 440, 175, 100));
        P.push(plat('m1', 235, 400, 105, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('r1', 395, 365, 130, 26, { kind: 'ROTATING', speed: 2.3, rotateAmpDeg: 20 }));
        P.push(plat('inv', 585, 330, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 760, 365, 240, 175));
        S.push(spike('s1', 805, 341, 40, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 765, triggerRadius: 85, startsHidden: true }));
        D.push(door('d', 900, 299, { kind: 'REAL' }));
        break;
      default: // BOSS 9: TROLL MASTER
        enableClone = true;
        wallSpeed = 42;
        memoryPeriod = 2.5;
        P.push(plat('s', 0, 440, 185, 100));
        P.push(plat('m1', 240, 400, 110, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('r1', 405, 355, 130, 24, { kind: 'ROTATING', speed: 2.4, rotateAmpDeg: 20 }));
        P.push(plat('inv', 595, 315, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 770, 365, 230, 175));
        CP.push(checkpoint('cpBad', 805, 365, 'FAKE_SPIKE'));
        D.push(door('fk', 630, 249, { kind: 'FAKE_LAUGH' }));
        D.push(door('d', 905, 299, { kind: 'FAKE_RUNAWAY', runawayTargetX: 775, runawayTargetY: 299 }));
        break;
    }
    return { startsInverted: false, enableClone, memoryPeriod, wallSpeed, invertControlsX: null };
  }

  function buildWorld10(idx, rng, P, S, D, CP, T, SG) {
    // World 10: The Game Controls You — 10 distinct control-betrayal finales
    const invertControlsX = Math.max(220, 385 - idx * 16);
    let enableClone = false;
    let memoryPeriod = 0;
    let wallSpeed = 0;

    switch (idx) {
      case 0: // Backwards Day
        P.push(plat('s', 0, 440, 270, 100));
        P.push(plat('f1', 330, 420, 130, 26, { kind: 'FALLING', delaySec: 0.48 }));
        P.push(plat('m1', 520, 390, 145, 26));
        P.push(plat('m2', 725, 365, 275, 175));
        S.push(spike('s1', 570, 366, 38, 24, { direction: 'UP' }));
        D.push(door('d', 905, 299, { kind: 'REAL' }));
        break;
      case 1: // Mirror Brain: full floor flipped pop-spike run
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('u1', 420, 365, 130, 24));
        S.push(spike('s1', 395, 416, 40, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 350, triggerRadius: 85, startsHidden: true }));
        S.push(spike('s2', 590, 416, 42, 24, { direction: 'UP', kind: 'SLIDE_SPIKE', moveDx: 90, speed: 200 }));
        S.push(spike('s3', 770, 416, 38, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 900, 374, { kind: 'REAL' }));
        break;
      case 2: // Glitch Zone: invisible stepping stones under flipped controls
        P.push(plat('s', 0, 440, 250, 100));
        P.push(plat('i1', 310, 405, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('i2', 490, 365, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('i3', 670, 340, 110, 24, { kind: 'SOLID' }));
        P.push(plat('e', 835, 375, 165, 165));
        D.push(door('d', 908, 309, { kind: 'REAL' }));
        break;
      case 3: // Wrong Way Right: flipped controls + closing wall
        wallSpeed = 44;
        P.push(plat('s', 0, 440, 245, 100));
        P.push(plat('p1', 305, 405, 125, 24, { kind: 'FALLING', delaySec: 0.45 }));
        P.push(plat('p2', 490, 370, 125, 24));
        P.push(plat('p3', 675, 355, 115, 24, { kind: 'MOVING', moveDy: -45, speed: 1.8 }));
        P.push(plat('e', 835, 375, 165, 165));
        D.push(door('d', 905, 309, { kind: 'REAL' }));
        break;
      case 4: // Borrowed Controls: memory tiles + flipped steering
        memoryPeriod = 2.8;
        P.push(plat('s', 0, 440, 250, 100));
        P.push(plat('m1', 310, 405, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m2', 490, 365, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('m3', 670, 340, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('e', 840, 375, 160, 165));
        D.push(door('d', 908, 309, { kind: 'REAL' }));
        break;
      case 5: // Reverse Panic: clone + flipped controls
        enableClone = true;
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('u1', 340, 360, 130, 24));
        P.push(plat('u2', 580, 325, 130, 24));
        S.push(spike('s1', 495, 416, 42, 24, { direction: 'UP' }));
        S.push(spike('s2', 745, 416, 42, 24, { direction: 'UP', kind: 'POP_SPIKE', triggerX: 700, triggerRadius: 85, startsHidden: true }));
        D.push(door('d', 900, 374, { kind: 'REAL' }));
        break;
      case 6: // Fourth Wall: fake doors & teleport dare you to go back
        P.push(plat('fl', 0, 440, 1000, 100));
        P.push(plat('u1', 320, 365, 130, 24));
        P.push(plat('u2', 570, 315, 130, 24));
        D.push(door('fk1', 360, 299, { kind: 'FAKE_SPIKE' }));
        D.push(door('fk2', 880, 374, { kind: 'FAKE_LAUGH' }));
        D.push(door('d', 612, 249, { kind: 'REAL' }));
        T.push(trigger('tp', 740, 380, 40, 60, 'TELEPORT_TRAP', { targetX: 60, targetY: 390, label: 'WRONG!' }));
        break;
      case 7: // Input Betrayal: rotating bridge + flipped controls
        P.push(plat('s', 0, 440, 225, 100));
        P.push(plat('r1', 290, 405, 145, 26, { kind: 'ROTATING', speed: 2.2, rotateAmpDeg: 18 }));
        P.push(plat('r2', 495, 370, 145, 26, { kind: 'ROTATING', speed: 2.4, rotateAmpDeg: 20 }));
        P.push(plat('e', 705, 365, 295, 175));
        CP.push(checkpoint('cpBad', 765, 365, 'FAKE_NOPE'));
        D.push(door('d', 905, 299, { kind: 'REAL' }));
        break;
      case 8: // Final Warning: clone + invisible + memory + flipped
        enableClone = true;
        memoryPeriod = 2.6;
        P.push(plat('s', 0, 440, 215, 100));
        P.push(plat('m1', 275, 405, 115, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('i1', 450, 360, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('mv', 625, 345, 115, 24, { kind: 'MOVING', moveDy: -45, speed: 2.1 }));
        P.push(plat('e', 795, 365, 205, 175));
        S.push(spike('s1', 835, 341, 40, 24, { direction: 'UP', invisibleUntilNear: true }));
        D.push(door('d', 905, 299, { kind: 'REAL' }));
        break;
      default: // BOSS 10: THE GAME ITSELF
        enableClone = true;
        memoryPeriod = 2.4;
        wallSpeed = 38;
        P.push(plat('s', 0, 440, 205, 100));
        P.push(plat('m1', 265, 400, 110, 24, { kind: 'MEMORY_TILE' }));
        P.push(plat('r1', 435, 355, 130, 26, { kind: 'ROTATING', speed: 2.5, rotateAmpDeg: 20 }));
        P.push(plat('i1', 625, 315, 115, 24, { kind: 'INVISIBLE' }));
        P.push(plat('e', 795, 365, 205, 175));
        CP.push(checkpoint('cpBad', 820, 365, 'FAKE_SPIKE'));
        D.push(door('fk', 655, 249, { kind: 'FAKE_SPIKE' }));
        D.push(door('d', 905, 299, { kind: 'FAKE_RUNAWAY', runawayTargetX: 798, runawayTargetY: 299 }));
        break;
    }

    SG.push(sign(invertControlsX, 370, '← IS →', false));
    return { startsInverted: false, enableClone, memoryPeriod, wallSpeed, invertControlsX };
  }

  function generateWorldLevel(number) {
    const worldId = Math.floor((number - 1) / 10) + 1;
    const indexInWorld = (number - 1) % 10; // 0..9
    const isBoss = indexInWorld === 9;
    const world = LevelWorlds.forId(worldId);
    const rng = createRng(number * 7919 + worldId * 313);
    const meta = (META_BY_WORLD[worldId] && META_BY_WORLD[worldId][indexInWorld]) || [
      `Level ${number}`,
      world.subtitle,
    ];
    const title = meta[0];
    const subtitle = meta[1];

    const platforms = [];
    const spikes = [];
    const doors = [];
    const checkpoints = [];
    const triggers = [];
    const signs = [];

    let flags;
    switch (worldId) {
      case 3:
        flags = buildWorld3(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
      case 4:
        flags = buildWorld4(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
      case 5:
        flags = buildWorld5(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
      case 6:
        flags = buildWorld6(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
      case 7:
        flags = buildWorld7(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
      case 8:
        flags = buildWorld8(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
      case 9:
        flags = buildWorld9(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
      default:
        flags = buildWorld10(indexInWorld, rng, platforms, spikes, doors, checkpoints, triggers, signs);
        break;
    }

    return lvl({
      number,
      worldId,
      title,
      subtitle,
      spawnX: 56,
      spawnY: flags.startsInverted ? 72 : 400,
      platforms,
      spikes,
      doors,
      checkpoints,
      triggers,
      signs,
      startsInvertedGravity: flags.startsInverted,
      enableClone: flags.enableClone,
      memoryFlashPeriodSec: flags.memoryPeriod,
      movingWallSpeed: flags.wallSpeed,
      bossKind: isBoss ? world.bossKind : 'NONE',
      bossSurvivalSec: isBoss ? 11 : 0,
      bossTaunt: isBoss ? `YOU THOUGHT ${world.bossName} WAS FAIR?` : null,
      controlsInvertedZoneStartX: flags.invertControlsX,
    });
  }

  /**
   * Escalates every level progressively past earlier worlds/bosses so players
   * never hit an "easy dip" after beating a boss (e.g. Level 31+ feels harder than 30,
   * 33 > 32 > 31, 51+ harder than 50, 91+ harder than 90), while keeping every level fair.
   */
  function applyProgressiveEscalation(def) {
    const n = def.number;
    // Leave intro Levels 1-5 untouched so new players learn the controls smoothly
    if (n <= 5) return def;

    const spikes = def.spikes.slice();
    const hasFloor = def.platforms.some((p) => p.y === 440 && p.x <= 260 && p.x + p.w >= 760);

    // Add gentle-to-intense closing wall pressure on Levels 21..100 (World 4 gravity levels stay gentle so flips work)
    let wallSpeed = def.movingWallSpeed || 0;
    if (n >= 21) {
      const isGravWorld = n >= 31 && n <= 40;
      const baseWall = isGravWorld ? 18 + (n - 31) * 1.6 : 22 + (n - 21) * 0.42;
      wallSpeed = Math.max(wallSpeed, Math.min(68, Math.round(baseWall * 10) / 10));
    }

    // Layer in escalating clone echo & memory pressure after mid-game bosses
    let enableClone = Boolean(def.enableClone);
    if (n >= 51 && n <= 60 && (n - 51) % 2 === 1) enableClone = true; // alternates in W6
    if (n >= 61) enableClone = true; // active W7..W10

    let memoryPeriod = def.memoryFlashPeriodSec || 0;
    if (n >= 41 && memoryPeriod > 0) {
      memoryPeriod = Math.max(1.85, Math.min(memoryPeriod, 3.4 - (n - 41) * 0.025));
    } else if (n >= 71 && n % 2 === 0 && memoryPeriod === 0) {
      memoryPeriod = Math.max(2.1, 3.3 - (n - 71) * 0.03);
    }

    // Add extra fair, non-blocking pop/slide spikes on continuous-floor levels when trap count dips below curve
    const targetMinSpikes =
      n < 11 ? 1 :
      n < 21 ? 2 :
      n < 31 ? 2 :
      n < 41 ? 3 :
      n < 51 ? 3 :
      n < 61 ? 3 :
      n < 81 ? 4 : 4;

    // Candidate safe floor X positions (avoiding spawn x<160, real doors, and Level 11 jump lane x=330..610)
    const avoidRanges = [[0, 175]];
    def.doors.forEach((d) => {
      if (d.kind === 'REAL' || d.kind === 'FAKE_RUNAWAY') {
        avoidRanges.push([d.x - 40, d.x + 80]);
      }
    });
    if (n === 11) avoidRanges.push([310, 625]);

    const isSafeX = (candX) => {
      if (avoidRanges.some(([a, b]) => candX >= a && candX <= b)) return false;
      return !spikes.some((sp) => Math.abs(sp.x - candX) < 75);
    };

    if (hasFloor && spikes.length < targetMinSpikes) {
      const candidates = [235, 330, 440, 560, 675, 765, 815];
      let added = 0;
      for (let i = 0; i < candidates.length && spikes.length < targetMinSpikes; i++) {
        const cx = candidates[(i + n) % candidates.length];
        if (!isSafeX(cx)) continue;
        const isPop = (n + added) % 2 === 0;
        spikes.push(
          spike(`esc_${n}_${added}`, cx, 416, 36, 24, {
            direction: 'UP',
            kind: isPop ? 'POP_SPIKE' : 'SLIDE_SPIKE',
            triggerX: isPop ? cx - 42 : null,
            triggerRadius: isPop ? 78 : 0,
            startsHidden: isPop,
            moveDx: isPop ? 0 : 72,
            speed: Math.min(260, 175 + n * 0.8),
          })
        );
        added++;
      }
    }

    // Add a cheeky bonus decoy spike on platforms in Worlds 4..10 where floor isn't continuous
    if (!hasFloor && n >= 31 && spikes.length < Math.min(3, targetMinSpikes)) {
      const wideSolid = def.platforms.find(
        (p) => p.y >= 150 && p.kind === 'SOLID' && p.x >= 200 && p.w >= 150 &&
          !def.doors.some((d) => Math.abs(d.x - (p.x + p.w * 0.5)) < 65) &&
          !spikes.some((sp) => Math.abs(sp.x - (p.x + p.w * 0.5)) < 65)
      );
      if (wideSolid) {
        const sx = Math.round(wideSolid.x + wideSolid.w * 0.42);
        spikes.push(
          spike(`esc_plat_${n}`, sx, wideSolid.y - 24, 34, 24, {
            direction: 'UP',
            invisibleUntilNear: true,
          })
        );
      }
    }

    return Object.assign({}, def, {
      spikes,
      movingWallSpeed: wallSpeed,
      enableClone,
      memoryFlashPeriodSec: memoryPeriod,
    });
  }

  const cache = new Map();
  const LevelRegistry = {
    getLevel(number) {
      const safeNum = Math.max(1, Math.min(100, Math.floor(number)));
      if (!cache.has(safeNum)) {
        const handcrafted = w12Mod.levels.find((l) => l.number === safeNum);
        const raw = handcrafted || generateWorldLevel(safeNum);
        cache.set(safeNum, applyProgressiveEscalation(raw));
      }
      return cache.get(safeNum);
    },
    getAllLevels() {
      const all = [];
      for (let i = 1; i <= 100; i++) {
        all.push(this.getLevel(i));
      }
      return all;
    },
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LevelRegistry;
  }
  root.DTTG = root.DTTG || {};
  root.DTTG.LevelRegistry = LevelRegistry;
})(typeof window !== 'undefined' ? window : globalThis);
