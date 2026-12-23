(function () {
  'use strict';

  const {
    ARENA_WIDTH,
    ARENA_HEIGHT,
    LevelWorlds,
    LevelRegistry,
    HintsSystem,
    TrollSystem,
    GameSimulation,
    SoundEngine,
    SaveRepository,
    defaultControlsLayout,
    computeDominantHabit,
    computeGameIqPercent,
    PokiBridge,
    GameScene,
  } = window.DTTG;

  const saveRepo = new SaveRepository();
  const sound = new SoundEngine();

  let saveData = saveRepo.load();
  sound.sfxEnabled = saveData.settings.sfxEnabled;
  sound.musicEnabled = saveData.settings.musicEnabled;

  let currentScreen = 'MENU'; // MENU | WORLD_SELECT | LEVEL_SELECT | GAMEPLAY | TROLL_LOG | SETTINGS | CREDITS
  let selectedWorldId = LevelWorlds.forLevel(saveData.lastPlayedLevel).id;
  let currentLevelNumber = saveData.lastPlayedLevel;
  let phase = 'PLAYING'; // PLAYING | DEAD | PAUSED | VICTORY | BOSS_VICTORY
  let levelRunDeaths = 0;
  let lastDeathMessage = null;
  let lastDeathAchievement = null;
  let lastDeathCause = '';
  let gameScene = null;
  let phaserGame = null;
  let lastReportedBoss = -1;
  let lastReportedInverted = false;
  let deathsSinceAd = 0;
  let hintOpen = false;
  let phaseBeforeHint = 'PLAYING';
  let controlsEditorOpen = false;
  let screenBeforeEditor = 'SETTINGS';

  function el(id) {
    return document.getElementById(id);
  }

  function unlockAudioOnce() {
    sound.unlock();
    sound.startMusicLoop();
  }

  function vibrate(ms) {
    if (!saveData.settings.hapticsEnabled) return;
    if (navigator && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(ms);
      } catch (_err) {
        // Ignore unsupported browsers.
      }
    }
  }

  function flushAdaptiveDelta() {
    const delta = sim.consumeBehaviorDelta();
    if (delta.jumps === 0 && delta.runSec === 0 && delta.waitSec === 0) return;
    saveData.adaptiveProfile.totalJumps += delta.jumps;
    saveData.adaptiveProfile.totalRunSeconds += delta.runSec;
    saveData.adaptiveProfile.totalWaitSeconds += delta.waitSec;
    saveRepo.save(saveData);
  }

  function handleGameEvent(ev) {
    switch (ev.type) {
      case 'Jump':
        sound.playJump();
        break;
      case 'Land':
        sound.playLand();
        break;
      case 'TrapTrigger':
        sound.playTrapActivate();
        vibrate(20);
        break;
      case 'FakeDoor':
        sound.playFakeDoor();
        vibrate(45);
        break;
      case 'FakeCheckpoint':
        sound.playFakeCheckpoint();
        vibrate(50);
        break;
      case 'RealCheckpoint':
        sound.playCheckpoint();
        vibrate(25);
        break;
      case 'Teleport':
        sound.playTeleport();
        vibrate(35);
        break;
      case 'GravityFlip':
        sound.playGravityFlip();
        vibrate(30);
        break;
      case 'BossTaunt':
        sound.playBossTaunt();
        vibrate(40);
        break;
      case 'Died': {
        sound.playDeath();
        vibrate(95);
        PokiBridge.gameplayStop();
        flushAdaptiveDelta();

        const lvlDeaths = (saveData.deathsPerLevel[currentLevelNumber] || 0) + 1;
        const totalDeaths = saveData.totalDeaths + 1;
        const msg = TrollSystem.pickMessage(lvlDeaths, totalDeaths);

        saveData.deathsPerLevel[currentLevelNumber] = lvlDeaths;
        saveData.totalDeaths = totalDeaths;
        if (!saveData.seenTrollMessageIds.includes(msg.id)) {
          saveData.seenTrollMessageIds.push(msg.id);
        }
        if (msg.isRare && !saveData.rareMessagesFound.includes(msg.id)) {
          saveData.rareMessagesFound.push(msg.id);
        }

        const cause = String(ev.cause || '');
        const lower = cause.toLowerCase();
        if (lower.includes('wall')) saveData.adaptiveProfile.rushDeaths++;
        if (lower.includes('spike')) saveData.adaptiveProfile.jumpDeaths++;
        if (lower.includes('floor') || lower.includes('abyss')) {
          saveData.adaptiveProfile.hesitationDeaths++;
        }
        saveRepo.save(saveData);

        levelRunDeaths++;
        deathsSinceAd++;
        lastDeathMessage = msg;
        lastDeathAchievement = TrollSystem.pickAchievement(lvlDeaths, totalDeaths);
        lastDeathCause = cause;
        phase = 'DEAD';
        syncGameSceneState();
        renderOverlays();
        break;
      }
      case 'Won': {
        sound.playVictory();
        vibrate(60);
        PokiBridge.gameplayStop();
        flushAdaptiveDelta();

        const prevBest = saveData.bestDeathsPerLevel[currentLevelNumber];
        if (prevBest === undefined || levelRunDeaths < prevBest) {
          saveData.bestDeathsPerLevel[currentLevelNumber] = levelRunDeaths;
        }
        if (!saveData.completedLevels.includes(currentLevelNumber)) {
          saveData.completedLevels.push(currentLevelNumber);
        }
        const nextUnlock = Math.min(100, currentLevelNumber + 1);
        saveData.unlockedLevel = Math.max(saveData.unlockedLevel, nextUnlock);
        saveData.lastPlayedLevel = nextUnlock;
        if (ev.isBoss) {
          const wId = LevelWorlds.forLevel(currentLevelNumber).id;
          if (!saveData.bossesDefeated.includes(wId)) {
            saveData.bossesDefeated.push(wId);
          }
        }
        saveRepo.save(saveData);

        phase = ev.isBoss ? 'BOSS_VICTORY' : 'VICTORY';
        syncGameSceneState();
        renderOverlays();
        break;
      }
      default:
        break;
    }
  }

  const sim = new GameSimulation(handleGameEvent);

  function syncGameSceneState() {
    if (!gameScene) return;
    const isPlaying = currentScreen === 'GAMEPLAY' && (phase === 'PLAYING' || phase === 'DEAD' || phase === 'VICTORY' || phase === 'BOSS_VICTORY');
    const isPaused = phase === 'PAUSED' || hintOpen || controlsEditorOpen;
    gameScene.setSimulationState(isPlaying, isPaused);
  }

  function showScreen(name) {
    unlockAudioOnce();
    sound.playClick();
    flushAdaptiveDelta();
    if (name !== 'GAMEPLAY') {
      PokiBridge.gameplayStop();
    }
    currentScreen = name;
    hintOpen = false;
    syncGameSceneState();
    renderScreens();
    renderOverlays();
  }

  function startLevel(levelNum, keepCheckpoint) {
    unlockAudioOnce();
    sound.playClick();
    const safeLvl = Math.max(1, Math.min(100, levelNum));
    const lvlDef = LevelRegistry.getLevel(safeLvl);
    currentLevelNumber = safeLvl;
    selectedWorldId = lvlDef.worldId;
    saveData.lastPlayedLevel = safeLvl;
    saveRepo.save(saveData);

    sim.loadLevel(lvlDef, saveData.adaptiveProfile, saveData.settings.adaptiveTrollEnabled, Boolean(keepCheckpoint));
    lastReportedBoss = -1;
    lastReportedInverted = false;
    if (!keepCheckpoint) {
      levelRunDeaths = 0;
      lastDeathMessage = null;
    }
    phase = 'PLAYING';
    hintOpen = false;
    currentScreen = 'GAMEPLAY';

    if (gameScene) gameScene.forceRebuildLabels();
    syncGameSceneState();
    renderScreens();
    renderHud();
    renderOverlays();
    PokiBridge.gameplayStart();
  }

  function muteForAd() {
    sound.setMutedForAd(true);
  }

  function resumeAfterAd() {
    sound.setMutedForAd(false);
  }

  function retryAfterDeath() {
    // Official Poki recommendation: signal commercialBreak before resuming gameplay.
    // Poki decides automatically when to actually display an ad.
    deathsSinceAd = 0;
    PokiBridge.commercialBreak(muteForAd, resumeAfterAd).then(() => {
      startLevel(currentLevelNumber, true);
    });
  }

  function goToNextLevel() {
    const next = Math.min(100, currentLevelNumber + 1);
    PokiBridge.commercialBreak(muteForAd, resumeAfterAd).then(() => {
      startLevel(next, false);
    });
  }

  function skipLevelWithRewardedAd() {
    const btn = el('btn-death-skip');
    if (btn) btn.disabled = true;
    PokiBridge.rewardedBreak(muteForAd, resumeAfterAd).then((rewarded) => {
      if (btn) btn.disabled = false;
      if (rewarded) {
        const next = Math.min(100, currentLevelNumber + 1);
        saveData.unlockedLevel = Math.max(saveData.unlockedLevel, next);
        saveRepo.save(saveData);
        startLevel(next, false);
      } else {
        const note = el('death-ad-note');
        if (note) {
          note.textContent = 'Ad unavailable right now — try again or hit Retry!';
          note.classList.remove('hidden');
        }
      }
    });
  }

  function openHintModal() {
    if (currentScreen !== 'GAMEPLAY') return;
    unlockAudioOnce();
    sound.playClick();
    if (!hintOpen) {
      phaseBeforeHint = phase;
      hintOpen = true;
      if (phase === 'PLAYING') {
        PokiBridge.gameplayStop();
      }
      syncGameSceneState();
      renderOverlays();
    }
  }

  function closeHintModal() {
    if (!hintOpen) return;
    unlockAudioOnce();
    sound.playClick();
    hintOpen = false;
    phase = phaseBeforeHint;
    if (currentScreen === 'GAMEPLAY' && phase === 'PLAYING') {
      PokiBridge.gameplayStart();
    }
    syncGameSceneState();
    renderHud();
    renderOverlays();
  }

  function unlockCurrentHint() {
    unlockAudioOnce();
    if (saveData.unlockedHintLevels.includes(currentLevelNumber)) {
      renderOverlays();
      return;
    }
    if (saveData.coins < HintsSystem.HINT_COST) {
      const note = el('hint-ad-note');
      if (note) {
        note.textContent = 'No coins left! Watch a short ad to get +5 coins.';
        note.classList.remove('hidden');
      }
      return;
    }
    saveData.coins -= HintsSystem.HINT_COST;
    saveData.unlockedHintLevels.push(currentLevelNumber);
    saveRepo.save(saveData);
    sound.playCheckpoint();
    renderHud();
    renderOverlays();
  }

  function watchAdForCoins() {
    unlockAudioOnce();
    const btn = el('btn-hint-ad');
    const note = el('hint-ad-note');
    if (btn) btn.disabled = true;
    if (note) note.classList.add('hidden');
    PokiBridge.rewardedBreak(muteForAd, resumeAfterAd).then((rewarded) => {
      if (btn) btn.disabled = false;
      if (rewarded) {
        saveData.coins += HintsSystem.AD_REWARD_COINS;
        saveRepo.save(saveData);
        sound.playVictory();
        renderHud();
        renderOverlays();
        if (note) {
          note.textContent = `+${HintsSystem.AD_REWARD_COINS} coins added! Tap Unlock Hint.`;
          note.classList.remove('hidden');
        }
      } else if (note) {
        note.textContent = 'Ad unavailable right now (ad blocker or offline). Try again on Poki!';
        note.classList.remove('hidden');
      }
    });
  }

  function togglePause() {
    if (currentScreen !== 'GAMEPLAY') return;
    if (hintOpen) {
      closeHintModal();
      return;
    }
    unlockAudioOnce();
    sound.playClick();
    if (phase === 'PLAYING') {
      phase = 'PAUSED';
      flushAdaptiveDelta();
      PokiBridge.gameplayStop();
    } else if (phase === 'PAUSED') {
      phase = 'PLAYING';
      PokiBridge.gameplayStart();
    }
    syncGameSceneState();
    renderOverlays();
  }

  function renderScreens() {
    const ids = ['screen-menu', 'screen-worlds', 'screen-levels', 'screen-troll-log', 'screen-settings', 'screen-credits', 'hud-layer', 'touch-controls'];
    ids.forEach((id) => {
      const node = el(id);
      if (node) node.classList.add('hidden');
    });

    if (currentScreen === 'MENU') {
      el('screen-menu').classList.remove('hidden');
      renderMenuStats();
    } else if (currentScreen === 'WORLD_SELECT') {
      el('screen-worlds').classList.remove('hidden');
      renderWorlds();
    } else if (currentScreen === 'LEVEL_SELECT') {
      el('screen-levels').classList.remove('hidden');
      renderLevelSelect();
    } else if (currentScreen === 'TROLL_LOG') {
      el('screen-troll-log').classList.remove('hidden');
      renderTrollLog();
    } else if (currentScreen === 'SETTINGS') {
      el('screen-settings').classList.remove('hidden');
      renderSettings();
    } else if (currentScreen === 'CREDITS') {
      el('screen-credits').classList.remove('hidden');
    } else if (currentScreen === 'GAMEPLAY') {
      el('hud-layer').classList.remove('hidden');
      el('touch-controls').classList.remove('hidden');
      applyTouchControlsSize();
      renderHud();
    }
  }

  function renderMenuStats() {
    el('menu-stat-levels').textContent = `${saveData.completedLevels.length}/100`;
    el('menu-stat-deaths').textContent = `${saveData.totalDeaths}`;
    el('menu-stat-bosses').textContent = `${saveData.bossesDefeated.length}/10`;
    el('menu-stat-roasts').textContent = `${saveData.seenTrollMessageIds.length}/${TrollSystem.allCatalog.length}`;
    el('btn-menu-continue').textContent =
      saveData.lastPlayedLevel > 1 ? `CONTINUE (LVL ${saveData.lastPlayedLevel})` : 'PLAY NOW';
  }

  function renderWorlds() {
    const grid = el('worlds-grid');
    grid.innerHTML = '';
    LevelWorlds.all.forEach((w) => {
      const unlocked = saveData.settings.unlockAllLevels || saveData.unlockedLevel >= w.startLevel;
      const done = saveData.completedLevels.filter((l) => l >= w.startLevel && l <= w.endLevel).length;
      const bossBeat = saveData.bossesDefeated.includes(w.id);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `world-card ${unlocked ? '' : 'locked'}`;
      card.style.borderColor = unlocked ? w.palette.accent : '#3B344E';
      card.innerHTML = `
        <div class="world-card-top">
          <span class="world-badge" style="background:${unlocked ? w.palette.accent : '#463E5C'}">W${w.id}</span>
          <span class="world-progress">${done}/10${bossBeat ? ' ★' : ''}</span>
        </div>
        <div class="world-title">${w.name}</div>
        <div class="world-sub">${unlocked ? w.subtitle : 'Reach level ' + w.startLevel + ' to unlock'}</div>
        <div class="world-boss">BOSS: ${w.bossName}</div>
      `;
      card.disabled = !unlocked;
      card.addEventListener('click', () => {
        selectedWorldId = w.id;
        showScreen('LEVEL_SELECT');
      });
      grid.appendChild(card);
    });
  }

  function renderLevelSelect() {
    const w = LevelWorlds.forId(selectedWorldId);
    el('levels-world-title').textContent = `W${w.id}: ${w.name}`;
    el('levels-world-sub').textContent = w.subtitle;

    const grid = el('levels-grid');
    grid.innerHTML = '';
    for (let num = w.startLevel; num <= w.endLevel; num++) {
      const unlocked = saveData.settings.unlockAllLevels || num <= saveData.unlockedLevel;
      const completed = saveData.completedLevels.includes(num);
      const isBoss = num % 10 === 0;
      const best = saveData.bestDeathsPerLevel[num];
      const def = LevelRegistry.getLevel(num);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-btn ${completed ? 'done' : ''} ${isBoss ? 'boss' : ''} ${unlocked ? '' : 'locked'}`;
      btn.style.borderColor = completed ? '#1DD1A1' : isBoss ? '#FF5E57' : unlocked ? w.palette.accent : '#3B344E';
      btn.innerHTML = `
        <span class="level-num">${isBoss ? '☠ ' : ''}${num}</span>
        <span class="level-name">${def.title.replace(/^BOSS \d+:\s*/, '')}</span>
        <span class="level-meta">${completed ? `BEST: ${best ?? 0}☠` : unlocked ? 'READY' : 'LOCKED'}</span>
      `;
      btn.disabled = !unlocked;
      btn.addEventListener('click', () => startLevel(num, false));
      grid.appendChild(btn);
    }
  }

  function renderTrollLog() {
    el('troll-log-count').textContent = `${saveData.seenTrollMessageIds.length}/${TrollSystem.allCatalog.length} UNLOCKED · ${saveData.rareMessagesFound.length}/${TrollSystem.rareSecrets.length} RARE`;
    const list = el('troll-log-list');
    list.innerHTML = '';
    TrollSystem.allCatalog.forEach((m) => {
      const seen = saveData.seenTrollMessageIds.includes(m.id);
      const card = document.createElement('div');
      card.className = `troll-item ${seen ? 'seen' : 'locked'} ${m.isRare ? 'rare' : ''}`;
      card.innerHTML = `
        <span class="troll-tag">${seen ? m.tag : '???'}</span>
        <span class="troll-text">${seen ? m.text : 'Die more to unlock this roast...'}</span>
      `;
      list.appendChild(card);
    });
  }

  function renderSettings() {
    el('set-sfx').checked = saveData.settings.sfxEnabled;
    el('set-music').checked = saveData.settings.musicEnabled;
    el('set-haptics').checked = saveData.settings.hapticsEnabled;
    el('set-adaptive').checked = saveData.settings.adaptiveTrollEnabled;
    el('set-large-controls').checked = saveData.settings.largeControls;
    el('set-unlock-all').checked = saveData.settings.unlockAllLevels;
    el('settings-reset-confirm').classList.add('hidden');
  }

  function applyTouchControlsSize() {
    const pad = el('touch-controls');
    if (!pad) return;
    const st = saveData.settings;
    const mode = st.controlsMode || 'visible';
    const scale = Number.isFinite(st.controlsScale) ? st.controlsScale : (st.largeControls ? 1.2 : 1.0);
    const opacity = Number.isFinite(st.controlsOpacity) ? st.controlsOpacity : 0.85;
    const layout = st.controlsLayout || defaultControlsLayout();

    pad.classList.remove('invisible-mode', 'hidden-mode');
    if (mode === 'invisible') pad.classList.add('invisible-mode');
    else if (mode === 'hidden') pad.classList.add('hidden-mode');

    const map = [
      ['touch-left', layout.left],
      ['touch-right', layout.right],
      ['touch-jump', layout.jump],
    ];
    map.forEach(([id, pos]) => {
      const btn = el(id);
      if (!btn || !pos) return;
      btn.style.left = `${pos.xPct}%`;
      btn.style.top = `${pos.yPct}%`;
      btn.style.setProperty('--ctrl-scale', String(scale));
      btn.style.opacity = mode === 'invisible' ? '0' : String(opacity);
    });
  }

  function syncEditorPreview() {
    const st = saveData.settings;
    const mode = st.controlsMode || 'visible';
    const scale = Number.isFinite(st.controlsScale) ? st.controlsScale : 1.0;
    const opacity = Number.isFinite(st.controlsOpacity) ? st.controlsOpacity : 0.85;
    const layout = st.controlsLayout || defaultControlsLayout();

    el('btn-mode-visible').classList.toggle('active-mode', mode === 'visible');
    el('btn-mode-invisible').classList.toggle('active-mode', mode === 'invisible');
    el('btn-mode-hidden').classList.toggle('active-mode', mode === 'hidden');

    const hintEl = el('editor-mode-hint');
    if (hintEl) {
      if (mode === 'invisible') {
        hintEl.textContent = 'Buttons are INVISIBLE during play — touch zones stay active! Drag to place.';
      } else if (mode === 'hidden') {
        hintEl.textContent = 'Touch buttons are OFF (hidden) during play — great for keyboard.';
      } else {
        hintEl.textContent = 'Drag ◀, ▶, or JUMP anywhere on screen.';
      }
    }

    el('rng-ctrl-opacity').value = String(Math.round(opacity * 100));
    el('lbl-ctrl-opacity').textContent = `${Math.round(opacity * 100)}%`;
    el('rng-ctrl-scale').value = String(Math.round(scale * 100));
    el('lbl-ctrl-scale').textContent = `${Math.round(scale * 100)}%`;

    const map = [
      ['edit-btn-left', layout.left],
      ['edit-btn-right', layout.right],
      ['edit-btn-jump', layout.jump],
    ];
    map.forEach(([id, pos]) => {
      const btn = el(id);
      if (!btn || !pos) return;
      btn.style.left = `${pos.xPct}%`;
      btn.style.top = `${pos.yPct}%`;
      btn.style.setProperty('--ctrl-scale', String(scale));
      // Keep preview clearly visible in editor even when invisible/hidden so user can still drag it
      const previewAlpha = mode === 'visible' ? Math.max(0.25, opacity) : 0.42;
      btn.style.opacity = String(previewAlpha);
    });

    applyTouchControlsSize();
  }

  function openControlsEditor(fromScreen) {
    unlockAudioOnce();
    sound.playClick();
    screenBeforeEditor = fromScreen || currentScreen;
    controlsEditorOpen = true;
    if (currentScreen === 'GAMEPLAY' && phase === 'PLAYING' && !hintOpen) {
      PokiBridge.gameplayStop();
    }
    el('overlay-controls-editor').classList.remove('hidden');
    syncEditorPreview();
    syncGameSceneState();
    renderOverlays();
  }

  function closeControlsEditor() {
    unlockAudioOnce();
    sound.playClick();
    controlsEditorOpen = false;
    el('overlay-controls-editor').classList.add('hidden');
    saveRepo.save(saveData);
    applyTouchControlsSize();
    if (currentScreen === 'GAMEPLAY' && phase === 'PLAYING' && !hintOpen) {
      PokiBridge.gameplayStart();
    }
    syncGameSceneState();
    renderOverlays();
  }

  function wireEditorDrag(id, key) {
    const btn = el(id);
    if (!btn) return;
    let dragging = false;
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      dragging = true;
      btn.setPointerCapture(ev.pointerId);
    });
    btn.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      ev.preventDefault();
      const stage = el('editor-drag-stage');
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const xPct = Math.max(4, Math.min(96, ((ev.clientX - rect.left) / rect.width) * 100));
      const yPct = Math.max(12, Math.min(95, ((ev.clientY - rect.top) / rect.height) * 100));
      saveData.settings.controlsLayout[key] = {
        xPct: Math.round(xPct * 10) / 10,
        yPct: Math.round(yPct * 10) / 10,
      };
      syncEditorPreview();
    });
    const stop = () => {
      dragging = false;
    };
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
  }

  function renderHud() {
    const lvl = LevelRegistry.getLevel(currentLevelNumber);
    const w = LevelWorlds.forId(lvl.worldId);
    el('hud-level').textContent = `LVL ${lvl.number}`;
    el('hud-title').textContent = lvl.title;
    el('hud-world-dot').style.background = w.palette.accent;
    el('hud-deaths').textContent = `☠ ${saveData.totalDeaths}`;
    const coinChip = el('hud-coins');
    if (coinChip) coinChip.textContent = `🪙 ${saveData.coins}`;
    updateDynamicHud(sim.bossProgress, sim.controlsCurrentlyInverted);
  }

  function updateDynamicHud(bossProgress, inverted) {
    const lvl = sim.level;
    const bossWrap = el('hud-boss-wrap');
    if (lvl.bossKind !== 'NONE') {
      bossWrap.classList.remove('hidden');
      el('hud-boss-name').textContent = `BOSS: ${sim.world.bossName}`;
      el('hud-boss-fill').style.width = `${Math.round(Math.max(0, Math.min(1, bossProgress)) * 100)}%`;
    } else {
      bossWrap.classList.add('hidden');
    }

    const invBadge = el('hud-inverted');
    if (inverted) invBadge.classList.remove('hidden');
    else invBadge.classList.add('hidden');
  }

  function renderOverlays() {
    ['overlay-death', 'overlay-pause', 'overlay-victory', 'overlay-hint'].forEach((id) => {
      const node = el(id);
      if (node) node.classList.add('hidden');
    });

    if (currentScreen !== 'GAMEPLAY' || controlsEditorOpen) return;

    if (hintOpen) {
      el('overlay-hint').classList.remove('hidden');
      const isUnlocked = saveData.unlockedHintLevels.includes(currentLevelNumber);
      el('hint-coin-badge').textContent = `🪙 ${saveData.coins} ${saveData.coins === 1 ? 'COIN' : 'COINS'}`;
      el('hint-heading').textContent = `LEVEL ${currentLevelNumber} HINT`;
      el('hint-ad-note').classList.add('hidden');

      if (isUnlocked) {
        el('hint-locked-box').classList.add('hidden');
        el('hint-unlocked-box').classList.remove('hidden');
        el('hint-text').textContent = HintsSystem.getHint(currentLevelNumber);
        el('btn-hint-unlock').classList.add('hidden');
      } else {
        el('hint-locked-box').classList.remove('hidden');
        el('hint-unlocked-box').classList.add('hidden');
        const unlockBtn = el('btn-hint-unlock');
        if (saveData.coins >= HintsSystem.HINT_COST) {
          unlockBtn.classList.remove('hidden');
          unlockBtn.textContent = `UNLOCK HINT (-${HintsSystem.HINT_COST} COIN)`;
        } else {
          unlockBtn.classList.add('hidden');
        }
      }

      const adBtn = el('btn-hint-ad');
      if (!isUnlocked && saveData.coins < HintsSystem.HINT_COST) {
        adBtn.classList.remove('hidden');
        adBtn.textContent = `WATCH AD (+${HintsSystem.AD_REWARD_COINS} COINS)`;
      } else if (saveData.coins < 3) {
        adBtn.classList.remove('hidden');
        adBtn.textContent = `NEED MORE? WATCH AD (+${HintsSystem.AD_REWARD_COINS})`;
      } else {
        adBtn.classList.add('hidden');
      }
      return;
    }

    if (phase === 'DEAD' && lastDeathMessage) {
      el('overlay-death').classList.remove('hidden');
      el('death-tag').textContent = lastDeathMessage.tag + (lastDeathMessage.isRare ? ' ★' : '');
      el('death-text').textContent = lastDeathMessage.text;
      el('death-cause').textContent = `Cause: ${lastDeathCause}`;
      el('death-run-count').textContent = `Level Deaths: ${saveData.deathsPerLevel[currentLevelNumber] || 0} · Total: ${saveData.totalDeaths}`;
      const achBox = el('death-achievement');
      if (achBox) {
        if (lastDeathAchievement) {
          achBox.classList.remove('hidden');
          el('death-ach-title').textContent = lastDeathAchievement.title;
          el('death-ach-sub').textContent = lastDeathAchievement.sub;
        } else {
          achBox.classList.add('hidden');
        }
      }
      el('death-ad-note').classList.add('hidden');
      const hintBtn = el('btn-death-hint');
      if (hintBtn) {
        const alreadyUnlocked = saveData.unlockedHintLevels.includes(currentLevelNumber);
        hintBtn.textContent = alreadyUnlocked
          ? '? VIEW HINT (FREE)'
          : saveData.coins > 0
            ? `? GET HINT (1 COIN · ${saveData.coins} LEFT)`
            : '? OUT OF COINS — WATCH AD';
      }
      const skipBtn = el('btn-death-skip');
      if (currentLevelNumber < 100) skipBtn.classList.remove('hidden');
      else skipBtn.classList.add('hidden');
    } else if (phase === 'PAUSED') {
      el('overlay-pause').classList.remove('hidden');
      el('pause-level').textContent = `Level ${currentLevelNumber}: ${sim.level.title}`;
      el('pause-habit').textContent = computeDominantHabit(saveData.adaptiveProfile);
      el('pause-iq').textContent = `${computeGameIqPercent(saveData.adaptiveProfile)}%`;
    } else if (phase === 'VICTORY' || phase === 'BOSS_VICTORY') {
      el('overlay-victory').classList.remove('hidden');
      const isFinal = currentLevelNumber === 100;
      const isBoss = phase === 'BOSS_VICTORY';
      el('victory-heading').textContent = isFinal
        ? 'YOU BEAT THE GAME!'
        : isBoss
          ? `BOSS DEFEATED: ${sim.world.bossName}`
          : `LEVEL ${currentLevelNumber} CLEARED!`;
      el('victory-sub').textContent = isFinal
        ? 'Wait... did you actually trust the victory screen? You legend.'
        : isBoss
          ? 'The arena is furious. Next world unlocked!'
          : 'You survived that trap... for now.';
      el('victory-stats').textContent = `Run Deaths: ${levelRunDeaths} · Best: ${saveData.bestDeathsPerLevel[currentLevelNumber] ?? levelRunDeaths} · Total: ${saveData.totalDeaths}`;
      el('btn-victory-next').textContent = isFinal ? 'PLAY AGAIN' : 'NEXT LEVEL';
    }
  }

  function wireTouchButton(id, onChange) {
    const node = el(id);
    if (!node) return;
    const down = (ev) => {
      ev.preventDefault();
      unlockAudioOnce();
      node.classList.add('pressed');
      onChange(true);
    };
    const up = (ev) => {
      ev.preventDefault();
      node.classList.remove('pressed');
      onChange(false);
    };
    node.addEventListener('pointerdown', down);
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
    node.addEventListener('pointerleave', up);
  }

  function wireEvents() {
    // Menu buttons
    el('btn-menu-continue').addEventListener('click', () => startLevel(saveData.lastPlayedLevel, false));
    el('btn-menu-worlds').addEventListener('click', () => showScreen('WORLD_SELECT'));
    el('btn-menu-trolllog').addEventListener('click', () => showScreen('TROLL_LOG'));
    el('btn-menu-customize').addEventListener('click', () => openControlsEditor('MENU'));
    el('btn-menu-settings').addEventListener('click', () => showScreen('SETTINGS'));
    el('btn-menu-credits').addEventListener('click', () => showScreen('CREDITS'));

    // Back buttons
    el('btn-worlds-back').addEventListener('click', () => showScreen('MENU'));
    el('btn-levels-back').addEventListener('click', () => showScreen('WORLD_SELECT'));
    el('btn-trolllog-back').addEventListener('click', () => showScreen('MENU'));
    el('btn-settings-back').addEventListener('click', () => showScreen('MENU'));
    el('btn-credits-back').addEventListener('click', () => showScreen('MENU'));

    // HUD buttons
    el('btn-hud-hint').addEventListener('click', openHintModal);
    el('btn-hud-customize').addEventListener('click', () => openControlsEditor('GAMEPLAY'));
    el('btn-hud-pause').addEventListener('click', togglePause);
    el('btn-hud-restart').addEventListener('click', () => startLevel(currentLevelNumber, false));

    // Death overlay buttons
    el('btn-death-retry').addEventListener('click', retryAfterDeath);
    el('btn-death-hint').addEventListener('click', openHintModal);
    el('btn-death-skip').addEventListener('click', skipLevelWithRewardedAd);
    el('btn-death-menu').addEventListener('click', () => showScreen('MENU'));

    // Hint overlay buttons
    el('btn-hint-unlock').addEventListener('click', unlockCurrentHint);
    el('btn-hint-ad').addEventListener('click', watchAdForCoins);
    el('btn-hint-close').addEventListener('click', closeHintModal);

    // Pause overlay buttons
    el('btn-pause-resume').addEventListener('click', togglePause);
    el('btn-pause-customize-controls').addEventListener('click', () => openControlsEditor('GAMEPLAY'));
    el('btn-pause-restart').addEventListener('click', () => startLevel(currentLevelNumber, false));
    el('btn-pause-levels').addEventListener('click', () => showScreen('LEVEL_SELECT'));
    el('btn-pause-menu').addEventListener('click', () => showScreen('MENU'));

    // Controls customizer overlay buttons & sliders
    el('btn-settings-customize-controls').addEventListener('click', () => openControlsEditor('SETTINGS'));
    el('btn-mode-visible').addEventListener('click', () => {
      saveData.settings.controlsMode = 'visible';
      if (saveData.settings.controlsOpacity < 0.1) saveData.settings.controlsOpacity = 0.85;
      saveRepo.save(saveData);
      syncEditorPreview();
    });
    el('btn-mode-invisible').addEventListener('click', () => {
      saveData.settings.controlsMode = 'invisible';
      saveRepo.save(saveData);
      syncEditorPreview();
    });
    el('btn-mode-hidden').addEventListener('click', () => {
      saveData.settings.controlsMode = 'hidden';
      saveRepo.save(saveData);
      syncEditorPreview();
    });
    el('rng-ctrl-opacity').addEventListener('input', (e) => {
      const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
      saveData.settings.controlsOpacity = val / 100;
      if (val === 0) saveData.settings.controlsMode = 'invisible';
      else if (saveData.settings.controlsMode === 'invisible') saveData.settings.controlsMode = 'visible';
      syncEditorPreview();
    });
    el('rng-ctrl-scale').addEventListener('input', (e) => {
      const val = Math.max(70, Math.min(150, parseInt(e.target.value, 10) || 100));
      saveData.settings.controlsScale = val / 100;
      saveData.settings.largeControls = val >= 115;
      syncEditorPreview();
    });
    el('btn-ctrl-reset').addEventListener('click', () => {
      saveData.settings.controlsMode = 'visible';
      saveData.settings.controlsOpacity = 0.85;
      saveData.settings.controlsScale = 1.0;
      saveData.settings.largeControls = false;
      saveData.settings.controlsLayout = defaultControlsLayout();
      saveRepo.save(saveData);
      syncEditorPreview();
    });
    el('btn-ctrl-done').addEventListener('click', closeControlsEditor);
    wireEditorDrag('edit-btn-left', 'left');
    wireEditorDrag('edit-btn-right', 'right');
    wireEditorDrag('edit-btn-jump', 'jump');

    // Victory overlay buttons
    el('btn-victory-next').addEventListener('click', () => {
      if (currentLevelNumber === 100) startLevel(1, false);
      else goToNextLevel();
    });
    el('btn-victory-replay').addEventListener('click', () => startLevel(currentLevelNumber, false));
    el('btn-victory-menu').addEventListener('click', () => showScreen('MENU'));

    // Settings toggles
    const bindToggle = (id, key) => {
      el(id).addEventListener('change', (e) => {
        unlockAudioOnce();
        sound.playClick();
        saveData.settings[key] = Boolean(e.target.checked);
        if (key === 'sfxEnabled') sound.sfxEnabled = saveData.settings.sfxEnabled;
        if (key === 'musicEnabled') sound.musicEnabled = saveData.settings.musicEnabled;
        if (key === 'largeControls') {
          saveData.settings.controlsScale = saveData.settings.largeControls ? 1.25 : 1.0;
          applyTouchControlsSize();
        }
        if (key === 'adaptiveTrollEnabled') {
          saveData.adaptiveProfile.adaptationEnabled = saveData.settings.adaptiveTrollEnabled;
          sim.adaptiveEnabled = saveData.settings.adaptiveTrollEnabled;
        }
        saveRepo.save(saveData);
      });
    };
    bindToggle('set-sfx', 'sfxEnabled');
    bindToggle('set-music', 'musicEnabled');
    bindToggle('set-haptics', 'hapticsEnabled');
    bindToggle('set-adaptive', 'adaptiveTrollEnabled');
    bindToggle('set-large-controls', 'largeControls');
    bindToggle('set-unlock-all', 'unlockAllLevels');

    el('btn-settings-reset').addEventListener('click', () => {
      el('settings-reset-confirm').classList.remove('hidden');
    });
    el('btn-reset-cancel').addEventListener('click', () => {
      el('settings-reset-confirm').classList.add('hidden');
    });
    el('btn-reset-confirm').addEventListener('click', () => {
      saveData = saveRepo.reset();
      sound.sfxEnabled = saveData.settings.sfxEnabled;
      sound.musicEnabled = saveData.settings.musicEnabled;
      currentLevelNumber = 1;
      selectedWorldId = 1;
      sim.loadLevel(LevelRegistry.getLevel(1), saveData.adaptiveProfile, saveData.settings.adaptiveTrollEnabled, false);
      renderSettings();
      renderMenuStats();
    });

    // Multi-touch controls
    wireTouchButton('touch-left', (p) => gameScene && gameScene.setTouchLeft(p));
    wireTouchButton('touch-right', (p) => gameScene && gameScene.setTouchRight(p));
    wireTouchButton('touch-jump', (p) => gameScene && gameScene.setTouchJump(p));

    // Global keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (currentScreen === 'GAMEPLAY') e.preventDefault();
      }
      unlockAudioOnce();
      if (controlsEditorOpen && e.code === 'Escape') {
        closeControlsEditor();
        return;
      }
      if (currentScreen === 'GAMEPLAY') {
        if (e.code === 'KeyH' && !controlsEditorOpen) {
          if (hintOpen) closeHintModal();
          else openHintModal();
        } else if (e.code === 'KeyP' || e.code === 'Escape') {
          if (hintOpen) closeHintModal();
          else if (!controlsEditorOpen && (phase === 'PLAYING' || phase === 'PAUSED')) togglePause();
        } else if (e.code === 'KeyR' && phase === 'PLAYING' && !hintOpen && !controlsEditorOpen) {
          startLevel(currentLevelNumber, false);
        } else if ((e.code === 'Enter' || e.code === 'Space') && phase === 'DEAD' && !hintOpen && !controlsEditorOpen) {
          retryAfterDeath();
        } else if ((e.code === 'Enter' || e.code === 'Space') && (phase === 'VICTORY' || phase === 'BOSS_VICTORY') && !hintOpen && !controlsEditorOpen) {
          if (currentLevelNumber === 100) startLevel(1, false);
          else goToNextLevel();
        }
      } else if (currentScreen === 'MENU' && e.code === 'Enter' && !controlsEditorOpen) {
        startLevel(saveData.lastPlayedLevel, false);
      }
    });

    // Pause cleanly when browser tab loses visibility
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (currentScreen === 'GAMEPLAY' && phase === 'PLAYING') {
          togglePause();
        }
        sound.setMutedForAd(true);
      } else if (!PokiBridge.adPlaying) {
        sound.setMutedForAd(false);
      }
    });
  }

  function boot() {
    sim.loadLevel(
      LevelRegistry.getLevel(currentLevelNumber),
      saveData.adaptiveProfile,
      saveData.settings.adaptiveTrollEnabled,
      false
    );

    const config = {
      type: Phaser.AUTO,
      parent: 'game-container',
      width: ARENA_WIDTH,
      height: ARENA_HEIGHT,
      backgroundColor: '#120F1A',
      pixelArt: false,
      antialias: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [],
    };

    const sceneData = {
      sim,
      onHudUpdate: (bossProg, inv) => {
        if (Math.abs(bossProg - lastReportedBoss) >= 0.015 || inv !== lastReportedInverted) {
          lastReportedBoss = bossProg;
          lastReportedInverted = inv;
          updateDynamicHud(bossProg, inv);
        }
      },
      onFrameTick: () => {
        if (sim.frameTick % 90 === 0) {
          flushAdaptiveDelta();
        }
      },
    };

    phaserGame = new Phaser.Game(config);
    let phaserReady = false;
    let pokiReady = false;
    let loadingFinishedSent = false;

    const maybeFinishLoading = () => {
      if (loadingFinishedSent || !phaserReady || !pokiReady) return;
      loadingFinishedSent = true;
      PokiBridge.gameLoadingFinished();
    };

    phaserGame.events.once('ready', () => {
      gameScene = phaserGame.scene.add('GameScene', GameScene, true, sceneData);
      syncGameSceneState();
      renderScreens();
      renderOverlays();
      phaserReady = true;
      maybeFinishLoading();
    });

    wireEvents();
    PokiBridge.init().finally(() => {
      pokiReady = true;
      maybeFinishLoading();
    });
  }

  window.addEventListener('DOMContentLoaded', boot);
})();
