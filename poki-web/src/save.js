(function (root) {
  'use strict';

  const STORAGE_KEY = 'dont_trust_the_game_poki_save_v1';

  function defaultSaveData() {
    return {
      unlockedLevel: 1,
      lastPlayedLevel: 1,
      completedLevels: [],
      deathsPerLevel: {},
      bestDeathsPerLevel: {},
      bossesDefeated: [],
      seenTrollMessageIds: [],
      rareMessagesFound: [],
      totalDeaths: 0,
      coins: 10,
      unlockedHintLevels: [],
      adaptiveProfile: {
        totalJumps: 0,
        totalWaitSeconds: 0,
        totalRunSeconds: 0,
        rushDeaths: 0,
        hesitationDeaths: 0,
        jumpDeaths: 0,
        adaptationEnabled: true,
      },
      settings: {
        sfxEnabled: true,
        musicEnabled: true,
        hapticsEnabled: true,
        adaptiveTrollEnabled: true,
        largeControls: false,
        unlockAllLevels: false,
        controlsMode: 'visible', // 'visible' | 'invisible' | 'hidden'
        controlsOpacity: 0.85,
        controlsScale: 1.0,
        controlsLayout: {
          left: { xPct: 7, yPct: 86 },
          right: { xPct: 18, yPct: 86 },
          jump: { xPct: 90, yPct: 84 },
        },
      },
    };
  }

  function defaultControlsLayout() {
    return {
      left: { xPct: 7, yPct: 86 },
      right: { xPct: 18, yPct: 86 },
      jump: { xPct: 90, yPct: 84 },
    };
  }

  function clampPct(v, fallback, minV, maxV) {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(minV, Math.min(maxV, n));
  }

  function sanitizePoint(pt, fallback) {
    const src = pt && typeof pt === 'object' ? pt : {};
    return {
      xPct: clampPct(src.xPct, fallback.xPct, 4, 96),
      yPct: clampPct(src.yPct, fallback.yPct, 12, 95),
    };
  }

  function computeDominantHabit(ap) {
    if (!ap) return 'Analyzing...';
    if (ap.totalWaitSeconds > ap.totalRunSeconds * 0.65 && ap.totalWaitSeconds > 6) {
      return 'Cautious Waiter';
    }
    if (ap.totalJumps > 18 && ap.jumpDeaths >= ap.rushDeaths) {
      return 'Bunny Hopper';
    }
    if (ap.totalRunSeconds > 10) {
      return 'Speed Rusher';
    }
    return 'Analyzing...';
  }

  function computeGameIqPercent(ap) {
    if (!ap) return 15;
    const raw =
      15 +
      Math.floor(ap.totalJumps * 2) +
      Math.floor(ap.totalRunSeconds * 1.4) +
      Math.floor(ap.totalWaitSeconds * 2);
    return Math.max(15, Math.min(99, raw));
  }

  function clampLevel(n) {
    const parsed = parseInt(n, 10);
    if (!Number.isFinite(parsed)) return 1;
    return Math.max(1, Math.min(100, parsed));
  }

  function sanitizeSaveData(rawObj) {
    const fresh = defaultSaveData();
    if (!rawObj || typeof rawObj !== 'object') return fresh;

    const completed = Array.isArray(rawObj.completedLevels)
      ? Array.from(new Set(rawObj.completedLevels.map(clampLevel)))
      : [];
    const bosses = Array.isArray(rawObj.bossesDefeated)
      ? Array.from(
          new Set(
            rawObj.bossesDefeated
              .map((v) => parseInt(v, 10))
              .filter((v) => Number.isFinite(v) && v >= 1 && v <= 10)
          )
        )
      : [];
    const seen = Array.isArray(rawObj.seenTrollMessageIds)
      ? Array.from(new Set(rawObj.seenTrollMessageIds.map(String)))
      : [];
    const rare = Array.isArray(rawObj.rareMessagesFound)
      ? Array.from(new Set(rawObj.rareMessagesFound.map(String)))
      : [];

    const deathsPerLevel = {};
    if (rawObj.deathsPerLevel && typeof rawObj.deathsPerLevel === 'object') {
      Object.keys(rawObj.deathsPerLevel).forEach((k) => {
        const lvl = clampLevel(k);
        const val = parseInt(rawObj.deathsPerLevel[k], 10);
        if (Number.isFinite(val) && val >= 0) deathsPerLevel[lvl] = val;
      });
    }

    const bestDeathsPerLevel = {};
    if (rawObj.bestDeathsPerLevel && typeof rawObj.bestDeathsPerLevel === 'object') {
      Object.keys(rawObj.bestDeathsPerLevel).forEach((k) => {
        const lvl = clampLevel(k);
        const val = parseInt(rawObj.bestDeathsPerLevel[k], 10);
        if (Number.isFinite(val) && val >= 0) bestDeathsPerLevel[lvl] = val;
      });
    }

    const ap = rawObj.adaptiveProfile || {};
    const st = rawObj.settings || {};

    return {
      unlockedLevel: clampLevel(rawObj.unlockedLevel),
      lastPlayedLevel: clampLevel(rawObj.lastPlayedLevel),
      completedLevels: completed,
      deathsPerLevel,
      bestDeathsPerLevel,
      bossesDefeated: bosses,
      seenTrollMessageIds: seen,
      rareMessagesFound: rare,
      totalDeaths: Math.max(0, parseInt(rawObj.totalDeaths, 10) || 0),
      coins:
        rawObj.coins !== undefined && rawObj.coins !== null && Number.isFinite(parseInt(rawObj.coins, 10))
          ? Math.max(0, parseInt(rawObj.coins, 10))
          : 10,
      unlockedHintLevels: Array.isArray(rawObj.unlockedHintLevels)
        ? Array.from(new Set(rawObj.unlockedHintLevels.map(clampLevel)))
        : [],
      adaptiveProfile: {
        totalJumps: Math.max(0, parseInt(ap.totalJumps, 10) || 0),
        totalWaitSeconds: Math.max(0, Number(ap.totalWaitSeconds) || 0),
        totalRunSeconds: Math.max(0, Number(ap.totalRunSeconds) || 0),
        rushDeaths: Math.max(0, parseInt(ap.rushDeaths, 10) || 0),
        hesitationDeaths: Math.max(0, parseInt(ap.hesitationDeaths, 10) || 0),
        jumpDeaths: Math.max(0, parseInt(ap.jumpDeaths, 10) || 0),
        adaptationEnabled: ap.adaptationEnabled !== undefined ? Boolean(ap.adaptationEnabled) : true,
      },
      settings: {
        sfxEnabled: st.sfxEnabled !== undefined ? Boolean(st.sfxEnabled) : true,
        musicEnabled: st.musicEnabled !== undefined ? Boolean(st.musicEnabled) : true,
        hapticsEnabled: st.hapticsEnabled !== undefined ? Boolean(st.hapticsEnabled) : true,
        adaptiveTrollEnabled:
          st.adaptiveTrollEnabled !== undefined ? Boolean(st.adaptiveTrollEnabled) : true,
        largeControls: Boolean(st.largeControls),
        unlockAllLevels: Boolean(st.unlockAllLevels),
        controlsMode: ['visible', 'invisible', 'hidden'].includes(st.controlsMode)
          ? st.controlsMode
          : 'visible',
        controlsOpacity: clampPct(st.controlsOpacity, 0.85, 0.0, 1.0),
        controlsScale: clampPct(
          st.controlsScale,
          st.largeControls ? 1.2 : 1.0,
          0.7,
          1.5
        ),
        controlsLayout: {
          left: sanitizePoint(st.controlsLayout && st.controlsLayout.left, { xPct: 7, yPct: 86 }),
          right: sanitizePoint(st.controlsLayout && st.controlsLayout.right, { xPct: 18, yPct: 86 }),
          jump: sanitizePoint(st.controlsLayout && st.controlsLayout.jump, { xPct: 90, yPct: 84 }),
        },
      },
    };
  }

  class SaveRepository {
    constructor(storage) {
      this._storage = storage || null;
      this._memoryFallback = null;
      if (!this._storage && typeof window !== 'undefined') {
        try {
          this._storage = window.localStorage;
        } catch (_err) {
          this._storage = null;
        }
      }
    }

    load() {
      try {
        const raw = this._storage ? this._storage.getItem(STORAGE_KEY) : this._memoryFallback;
        if (!raw) return defaultSaveData();
        return sanitizeSaveData(JSON.parse(raw));
      } catch (_err) {
        return defaultSaveData();
      }
    }

    save(data) {
      const clean = sanitizeSaveData(data);
      const encoded = JSON.stringify(clean);
      try {
        if (this._storage) this._storage.setItem(STORAGE_KEY, encoded);
        else this._memoryFallback = encoded;
      } catch (_err) {
        this._memoryFallback = encoded;
      }
      return clean;
    }

    reset() {
      const fresh = defaultSaveData();
      this._memoryFallback = null;
      try {
        if (this._storage) this._storage.removeItem(STORAGE_KEY);
      } catch (_err) {
        // Ignore restricted storage errors.
      }
      return fresh;
    }
  }

  const exported = {
    STORAGE_KEY,
    SaveRepository,
    defaultSaveData,
    defaultControlsLayout,
    sanitizeSaveData,
    computeDominantHabit,
    computeGameIqPercent,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exported;
  }
  root.DTTG = root.DTTG || {};
  Object.assign(root.DTTG, exported);
})(typeof window !== 'undefined' ? window : globalThis);
