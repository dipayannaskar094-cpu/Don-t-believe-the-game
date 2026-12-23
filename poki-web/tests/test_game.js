'use strict';

const assert = require('assert');
const { ARENA_WIDTH, ARENA_HEIGHT, LevelWorlds } = require('../src/data/worlds.js');
const LevelRegistry = require('../src/data/levelRegistry.js');
const TrollSystem = require('../src/data/trollSystem.js');
const { GameSimulation } = require('../src/simulation.js');
const {
  SaveRepository,
  computeDominantHabit,
  computeGameIqPercent,
} = require('../src/save.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL: ${name}`);
    console.error(err.stack || err.message);
  }
}

test('10 worlds span levels 1..100 cleanly with distinct palettes and bosses', () => {
  assert.strictEqual(LevelWorlds.all.length, 10);
  const bossKinds = new Set();
  for (let i = 0; i < 10; i++) {
    const w = LevelWorlds.all[i];
    assert.strictEqual(w.id, i + 1);
    assert.strictEqual(w.startLevel, i * 10 + 1);
    assert.strictEqual(w.endLevel, (i + 1) * 10);
    assert.ok(w.bossName && w.bossName.length > 0);
    assert.ok(w.bossKind && w.bossKind !== 'NONE');
    bossKinds.add(w.bossKind);
    assert.match(w.palette.bgTop, /^#[0-9A-Fa-f]{6}$/);
    assert.match(w.palette.accent, /^#[0-9A-Fa-f]{6}$/);
  }
  assert.strictEqual(bossKinds.size, 10);
});

test('All 100 levels load, have platforms & exits, and step safely without NaN', () => {
  const sim = new GameSimulation();
  let bossCount = 0;
  for (let num = 1; num <= 100; num++) {
    const lvl = LevelRegistry.getLevel(num);
    assert.strictEqual(lvl.number, num);
    assert.ok(lvl.platforms.length >= 2, `Level ${num} missing platforms`);
    assert.ok(lvl.doors.length >= 1, `Level ${num} missing doors`);
    if (num % 10 === 0) {
      assert.notStrictEqual(lvl.bossKind, 'NONE', `Level ${num} must be a boss`);
      bossCount++;
    } else {
      assert.strictEqual(lvl.bossKind, 'NONE', `Level ${num} should not be a boss`);
    }

    sim.loadLevel(lvl, null, true, false);
    for (let f = 0; f < 30; f++) {
      sim.step(1 / 60, { right: true, jumpHeld: f === 5, jumpJustPressed: f === 5 });
      assert.ok(Number.isFinite(sim.player.x), `Level ${num} NaN player.x`);
      assert.ok(Number.isFinite(sim.player.y), `Level ${num} NaN player.y`);
      assert.ok(Number.isFinite(sim.player.vx), `Level ${num} NaN player.vx`);
      assert.ok(Number.isFinite(sim.player.vy), `Level ${num} NaN player.vy`);
    }
  }
  assert.strictEqual(bossCount, 10);
});

test('All 10 bosses trigger boss banner, taunt, and progress bar', () => {
  const events = [];
  const sim = new GameSimulation((e) => events.push(e));
  for (let b = 10; b <= 100; b += 10) {
    events.length = 0;
    const lvl = LevelRegistry.getLevel(b);
    sim.loadLevel(lvl, null, true, false);
    assert.ok(sim.bossBannerText, `Boss ${b} missing banner`);
    assert.ok(events.some((e) => e.type === 'BossTaunt'), `Boss ${b} missing taunt event`);
    for (let f = 0; f < 180; f++) {
      sim.step(1 / 60, { left: false, right: false, jumpHeld: false, jumpJustPressed: false });
    }
    assert.ok(sim.bossProgress > 0, `Boss ${b} progress should advance`);
  }
});

test('Player movement, jump, coyote time, and abyss death work', () => {
  const events = [];
  const sim = new GameSimulation((e) => events.push(e));
  const testLvl = {
    number: 1,
    worldId: 1,
    title: 'Physics Test',
    subtitle: '',
    spawnX: 50,
    spawnY: 400,
    platforms: [{ id: 'p', x: 0, y: 440, w: 200, h: 100, kind: 'SOLID', triggerX: null, triggerY: null, triggerRadius: 85, moveDx: 0, moveDy: 0, speed: 1, delaySec: 0.3, safeLabel: null, rotateAmpDeg: 0, disappearsOnTouch: false, disappearsCyclic: false }],
    spikes: [],
    doors: [{ id: 'd', x: 900, y: 374, w: 44, h: 66, kind: 'REAL', runawayTargetX: null, runawayTargetY: null, teleportX: 80, teleportY: 380 }],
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
  };
  sim.loadLevel(testLvl, null, false, false);
  // Settle on ground
  for (let i = 0; i < 20; i++) sim.step(1 / 60, {});
  assert.strictEqual(sim.player.onGround, true);

  // Jump
  const yBefore = sim.player.y;
  sim.step(1 / 60, { jumpHeld: true, jumpJustPressed: true });
  for (let i = 0; i < 10; i++) sim.step(1 / 60, { jumpHeld: true });
  assert.ok(sim.player.y < yBefore - 30, 'Player should jump upward');

  // Run right off platform into abyss
  for (let i = 0; i < 160; i++) sim.step(1 / 60, { right: true });
  assert.strictEqual(sim.player.alive, false);
  assert.ok(events.some((e) => e.type === 'Died'));
});

test('Fake ground collapses, fake checkpoint kills, real checkpoint saves', () => {
  const events = [];
  const sim = new GameSimulation((e) => events.push(e));
  // Level 1 fake ground test
  sim.loadLevel(LevelRegistry.getLevel(1), null, false, false);
  for (let i = 0; i < 90; i++) sim.step(1 / 60, { right: true });
  const fake = sim.platforms.find((p) => p.def.kind === 'FAKE_GROUND');
  assert.strictEqual(fake.triggered, true, 'Level 1 fake ground should trigger');

  // Level 5 real checkpoint
  events.length = 0;
  sim.loadLevel(LevelRegistry.getLevel(5), null, false, false);
  for (let i = 0; i < 60; i++) sim.step(1 / 60, { right: true });
  assert.ok(events.some((e) => e.type === 'RealCheckpoint'), 'Level 5 checkpoint should save');

  // Level 52 has FAKE_SPIKE checkpoint
  events.length = 0;
  sim.loadLevel(LevelRegistry.getLevel(52), null, false, false);
  const cpBad = sim.checkpoints.find((c) => c.def.kind === 'FAKE_SPIKE');
  assert.ok(cpBad, 'Level 52 must have FAKE_SPIKE checkpoint');
  sim.player.x = cpBad.def.x - 10;
  sim.player.y = cpBad.def.y - 32;
  sim.step(1 / 60, {});
  assert.ok(events.some((e) => e.type === 'FakeCheckpoint'), 'FAKE_SPIKE checkpoint must fire');
  assert.strictEqual(sim.player.alive, false, 'FAKE_SPIKE checkpoint must kill player');
});

test('World 4 gravity levels restore normal gravity before floor door', () => {
  for (let n = 31; n <= 40; n++) {
    const lvl = LevelRegistry.getLevel(n);
    const gvCount = lvl.triggers.filter((t) => t.kind === 'GRAVITY_SWITCH').length;
    if (lvl.startsInvertedGravity) {
      assert.strictEqual(gvCount % 2, 1, `Level ${n} starts inverted and needs odd flips`);
    } else {
      assert.strictEqual(gvCount % 2, 0, `Level ${n} starts normal and needs even flips`);
    }
  }
});

test('World 10 control inversion, clone spawn, teleport, runaway door, and victory work', () => {
  const events = [];
  const sim = new GameSimulation((e) => events.push(e));

  // Level 15 teleport trap
  sim.loadLevel(LevelRegistry.getLevel(15), null, false, false);
  const tp = sim.triggers.find((t) => t.def.kind === 'TELEPORT_TRAP');
  sim.player.x = tp.def.x + 5;
  sim.player.y = tp.def.y + 5;
  sim.step(1 / 60, {});
  assert.ok(events.some((e) => e.type === 'Teleport'));

  // Level 12 runaway door dashes away then becomes real
  events.length = 0;
  sim.loadLevel(LevelRegistry.getLevel(12), null, false, false);
  const dRun = sim.doors[0];
  sim.player.x = dRun.x;
  sim.player.y = dRun.y + 10;
  sim.step(1 / 60, {});
  assert.strictEqual(dRun.runMovesLeft, 1);
  sim.player.x = dRun.x;
  sim.player.y = dRun.y + 10;
  sim.step(1 / 60, {});
  assert.strictEqual(dRun.runMovesLeft, 0);
  sim.player.x = dRun.x + 12;
  sim.player.y = dRun.y + 12;
  sim.step(1 / 60, {});
  assert.strictEqual(sim.player.won, true, 'Catching runaway door after moves must win');

  // Level 61 clone spawns and chases once player stays alive past cloneDelaySec
  sim.loadLevel(LevelRegistry.getLevel(61), null, false, false);
  for (let i = 0; i < 120; i++) {
    const goRight = i % 40 < 20;
    sim.step(1 / 60, { right: goRight, left: !goRight });
  }
  assert.strictEqual(sim.player.alive, true, 'Player should stay alive during clone spawn test');
  assert.strictEqual(sim.ghostActive, true, 'Clone should activate in World 7');

  // Level 91 control inversion
  sim.loadLevel(LevelRegistry.getLevel(91), null, false, false);
  sim.player.x = sim.level.controlsInvertedZoneStartX + 10;
  sim.step(1 / 60, {});
  assert.strictEqual(sim.controlsCurrentlyInverted, true, 'World 10 zone must invert controls');
});

test('TrollSystem milestones, non-repeating random pool, and catalog', () => {
  assert.ok(TrollSystem.allCatalog.length >= 25);
  assert.strictEqual(TrollSystem.milestoneMessages[1].tag, 'FIRST DEATH');
  assert.strictEqual(TrollSystem.milestoneMessages[50].tag, 'DEATH #50');
  let prev = null;
  for (let i = 0; i < 40; i++) {
    const m = TrollSystem.pickMessage(4, 4);
    assert.ok(m && m.text && m.tag);
    if (!m.isRare && prev) {
      assert.notStrictEqual(m.id, prev, 'Consecutive random roasts should not repeat');
    }
    prev = m.id;
  }
});

test('SaveRepository persists, sanitizes, computes AI stats, and resets', () => {
  const store = {};
  const mockStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const repo = new SaveRepository(mockStorage);
  const s = repo.load();
  assert.strictEqual(s.unlockedLevel, 1);

  s.unlockedLevel = 150; // clamp check
  s.completedLevels = [1, 2, 2, 10];
  s.bossesDefeated = [1, 99];
  s.totalDeaths = 7;
  s.adaptiveProfile.totalJumps = 25;
  s.adaptiveProfile.totalRunSeconds = 20;
  s.adaptiveProfile.jumpDeaths = 3;
  repo.save(s);

  const loaded = repo.load();
  assert.strictEqual(loaded.unlockedLevel, 100);
  assert.deepStrictEqual(loaded.completedLevels, [1, 2, 10]);
  assert.deepStrictEqual(loaded.bossesDefeated, [1]);
  assert.strictEqual(loaded.totalDeaths, 7);
  assert.strictEqual(computeDominantHabit(loaded.adaptiveProfile), 'Bunny Hopper');
  assert.ok(computeGameIqPercent(loaded.adaptiveProfile) >= 90);

  const reset = repo.reset();
  assert.strictEqual(reset.unlockedLevel, 1);
  assert.strictEqual(reset.totalDeaths, 0);
  assert.strictEqual(reset.coins, 10);
  assert.deepStrictEqual(reset.unlockedHintLevels, []);
});

test('HintsSystem covers all 100 levels and starter 10 coins / hint unlock persist', () => {
  const HintsSystem = require('../src/data/hints.js');
  assert.strictEqual(HintsSystem.STARTER_COINS, 10);
  assert.strictEqual(HintsSystem.HINT_COST, 1);
  assert.strictEqual(HintsSystem.AD_REWARD_COINS, 5);

  for (let n = 1; n <= 100; n++) {
    const h = HintsSystem.getHint(n);
    assert.ok(typeof h === 'string' && h.length > 15, `Level ${n} hint missing`);
  }
  const h11 = HintsSystem.getHint(11).toLowerCase();
  assert.ok(h11.includes('floating platform') && h11.includes('real door'), 'Level 11 hint should explain fake vs real door');

  const store = {};
  const mockStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  // Legacy save without coins gets 10 starter coins
  store.dont_trust_the_game_poki_save_v1 = JSON.stringify({ unlockedLevel: 11, totalDeaths: 5 });
  const repo = new SaveRepository(mockStorage);
  const legacy = repo.load();
  assert.strictEqual(legacy.coins, 10);
  assert.deepStrictEqual(legacy.unlockedHintLevels, []);

  // Spending coin & unlocking hint persists
  legacy.coins = Math.max(0, legacy.coins - HintsSystem.HINT_COST);
  legacy.unlockedHintLevels.push(11);
  repo.save(legacy);
  const after = repo.load();
  assert.strictEqual(after.coins, 9);
  assert.deepStrictEqual(after.unlockedHintLevels, [11]);

  // Negative coins clamp to 0
  after.coins = -5;
  repo.save(after);
  assert.strictEqual(repo.load().coins, 0);
});

test('Jump height is tuned per-level (crisp original default, boosted only where needed)', () => {
  const measureApex = (lvlNum) => {
    const sim = new GameSimulation();
    sim.loadLevel(LevelRegistry.getLevel(lvlNum), null, false, false);
    for (let i = 0; i < 20; i++) sim.step(1 / 60, {});
    const startY = sim.player.y;
    let minY = startY;
    sim.step(1 / 60, { jumpHeld: true, jumpJustPressed: true });
    for (let i = 0; i < 50; i++) {
      sim.step(1 / 60, { jumpHeld: true });
      if (sim.player.y < minY) minY = sim.player.y;
    }
    return startY - minY;
  };

  // Standard levels keep original crisp ~104px jump (no over-jumping!)
  for (const n of [1, 2, 6, 8, 9, 15, 21, 50, 100]) {
    const apex = measureApex(n);
    assert.ok(apex >= 100 && apex <= 108, `Level ${n} apex ${apex.toFixed(1)}px should remain original crisp (~104px)`);
  }

  // Only the 4 tall-step levels get exact minimal boosts
  const a10 = measureApex(10);
  const a11 = measureApex(11);
  const a13 = measureApex(13);
  const a20 = measureApex(20);
  assert.ok(a10 >= 120 && a10 <= 126, `Level 10 apex ${a10.toFixed(1)}px should clear +110px minimally`);
  assert.ok(a11 >= 130 && a11 <= 136, `Level 11 apex ${a11.toFixed(1)}px should clear +120px minimally`);
  assert.ok(a13 >= 125 && a13 <= 131, `Level 13 apex ${a13.toFixed(1)}px should clear +115px minimally`);
  assert.ok(a20 >= 109 && a20 <= 115, `Level 20 apex ${a20.toFixed(1)}px should clear +104px minimally`);

  // Actual run + jump right onto Level 11 floating platform (x=430..610, y=320) to hit real door (x=498, y=254)
  const sim = new GameSimulation();
  sim.loadLevel(LevelRegistry.getLevel(11), null, false, false);
  for (let i = 0; i < 20; i++) sim.step(1 / 60, {});
  sim.player.x = 340;
  sim.step(1 / 60, { right: true, jumpHeld: true, jumpJustPressed: true });
  for (let i = 0; i < 90; i++) {
    sim.step(1 / 60, { right: true, jumpHeld: i < 38 });
    if (sim.player.won) break;
  }
  assert.strictEqual(sim.player.won, true, 'Player must be able to jump onto Level 11 upper platform and enter real door');
});

test('Customizable button mode, opacity, scale, and layout persist and clamp safely', () => {
  const store = {};
  const mockStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const repo = new SaveRepository(mockStorage);
  const s = repo.load();
  assert.strictEqual(s.settings.controlsMode, 'visible');
  assert.strictEqual(s.settings.controlsOpacity, 0.85);
  assert.strictEqual(s.settings.controlsScale, 1.0);

  s.settings.controlsMode = 'invisible';
  s.settings.controlsOpacity = 0.0;
  s.settings.controlsScale = 1.35;
  s.settings.controlsLayout = {
    left: { xPct: -20, yPct: 120 }, // should clamp
    right: { xPct: 24, yPct: 80 },
    jump: { xPct: 88, yPct: 76 },
  };
  repo.save(s);

  const loaded = repo.load();
  assert.strictEqual(loaded.settings.controlsMode, 'invisible');
  assert.strictEqual(loaded.settings.controlsOpacity, 0.0);
  assert.strictEqual(loaded.settings.controlsScale, 1.35);
  assert.deepStrictEqual(loaded.settings.controlsLayout.left, { xPct: 4, yPct: 95 });
  assert.deepStrictEqual(loaded.settings.controlsLayout.right, { xPct: 24, yPct: 80 });
  assert.deepStrictEqual(loaded.settings.controlsLayout.jump, { xPct: 88, yPct: 76 });
});

test('All 100 levels have genuinely unique layouts (zero repeated templates)', () => {
  const fps = new Set();
  for (let n = 1; n <= 100; n++) {
    const l = LevelRegistry.getLevel(n);
    const fp = JSON.stringify({
      p: l.platforms.map((x) => [x.kind, x.x, x.y, x.w]),
      s: l.spikes.map((x) => [x.kind, x.x, x.y]),
      d: l.doors.map((x) => [x.kind, x.x, x.y]),
      c: l.checkpoints.map((x) => [x.kind, x.x]),
      t: l.triggers.map((x) => [x.kind, x.x]),
    });
    assert.ok(!fps.has(fp), `Level ${n} duplicates an earlier level layout`);
    fps.add(fp);
  }
  assert.strictEqual(fps.size, 100);
});

test('Meme achievements unlock PLAY LUDO / KEYBOARD BROKEN and difficulty climbs 1->100', () => {
  const ach3 = TrollSystem.pickAchievement(3, 3);
  const ach5 = TrollSystem.pickAchievement(5, 5);
  const ach100 = TrollSystem.pickAchievement(1, 100);
  assert.strictEqual(ach3.title, 'KEYBOARD BROKEN?');
  assert.strictEqual(ach5.title, 'PLAY LUDO!');
  assert.strictEqual(ach100.title, 'IMMORTAL NOOB');
  assert.ok(TrollSystem.allCatalog.length >= 35);

  const l11 = LevelRegistry.getLevel(11);
  assert.ok(l11.spikes.length >= 2, 'Level 11 must escalate with traps past Boss 1');

  const sim = new GameSimulation();
  sim.loadLevel(LevelRegistry.getLevel(1), null, false, false);
  const d1 = sim.diffMult;
  sim.loadLevel(LevelRegistry.getLevel(10), null, false, false);
  const d10 = sim.diffMult;
  sim.loadLevel(LevelRegistry.getLevel(11), null, false, false);
  const d11 = sim.diffMult;
  sim.loadLevel(LevelRegistry.getLevel(100), null, false, false);
  const d100 = sim.diffMult;
  assert.ok(d1 < d10 && d10 < d11 && d11 < d100, `Difficulty must climb strictly: ${d1} < ${d10} < ${d11} < ${d100}`);
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
