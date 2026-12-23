(function (root) {
  'use strict';

  /**
   * Official Poki SDK v2 wrapper matching all 5 documented HTML5 steps:
   * 1. PokiSDK.init().then(...).catch(...)
   * 2. PokiSDK.gameLoadingFinished()
   * 3. PokiSDK.gameplayStart() / PokiSDK.gameplayStop()
   * 4. PokiSDK.commercialBreak(onStart)
   * 5. PokiSDK.rewardedBreak(onStart)
   *
   * Falls back safely when running locally, offline, or with an ad blocker.
   */
  const PokiBridge = {
    initialized: false,
    loadingFinished: false,
    available: false,
    gameplayActive: false,
    adPlaying: false,

    _sdk() {
      return typeof window !== 'undefined' && window.PokiSDK ? window.PokiSDK : null;
    },

    init() {
      if (this.initialized) return Promise.resolve(this.available);
      this.initialized = true;
      const sdk = this._sdk();
      if (!sdk || typeof sdk.init !== 'function') {
        this.available = false;
        return Promise.resolve(false);
      }
      return sdk
        .init()
        .then(() => {
          console.log('Poki SDK successfully initialized');
          this.available = true;
          return true;
        })
        .catch(() => {
          console.log('Initialized, something went wrong, load your game anyway');
          this.available = true;
          return false;
        });
    },

    gameLoadingFinished() {
      if (this.loadingFinished) return;
      this.loadingFinished = true;
      const sdk = this._sdk();
      if (sdk && typeof sdk.gameLoadingFinished === 'function') {
        try {
          sdk.gameLoadingFinished();
        } catch (_err) {
          // Ignore SDK host errors outside Poki.
        }
      }
    },

    gameplayStart() {
      if (this.gameplayActive || this.adPlaying) return;
      this.gameplayActive = true;
      const sdk = this._sdk();
      if (sdk && typeof sdk.gameplayStart === 'function') {
        try {
          sdk.gameplayStart();
        } catch (_err) {
          // Ignore SDK host errors outside Poki.
        }
      }
    },

    gameplayStop() {
      if (!this.gameplayActive) return;
      this.gameplayActive = false;
      const sdk = this._sdk();
      if (sdk && typeof sdk.gameplayStop === 'function') {
        try {
          sdk.gameplayStop();
        } catch (_err) {
          // Ignore SDK host errors outside Poki.
        }
      }
    },

    /**
     * Triggers an official Poki commercialBreak on natural gameplay breaks.
     * Passes the pause-audio callback directly to PokiSDK.commercialBreak(onStart)
     * and always resumes audio afterwards (even if onStart was not invoked).
     */
    commercialBreak(onMute, onResume) {
      if (this.adPlaying) return Promise.resolve();
      const sdk = this._sdk();
      if (!sdk || typeof sdk.commercialBreak !== 'function') {
        return Promise.resolve();
      }
      this.gameplayStop();
      this.adPlaying = true;

      const handleStart = () => {
        if (typeof onMute === 'function') onMute();
      };

      try {
        return Promise.resolve(sdk.commercialBreak(handleStart))
          .then(() => {
            console.log('Commercial break finished, proceeding to game');
          })
          .catch(() => {})
          .finally(() => {
            this.adPlaying = false;
            if (typeof onResume === 'function') onResume();
          });
      } catch (_err) {
        this.adPlaying = false;
        if (typeof onResume === 'function') onResume();
        return Promise.resolve();
      }
    },

    /**
     * Triggers an opt-in official Poki rewardedBreak.
     * Passes the pause-audio callback directly to PokiSDK.rewardedBreak(onStart).
     * Resolves to true only when PokiSDK confirms the reward was earned.
     */
    rewardedBreak(onMute, onResume) {
      if (this.adPlaying) return Promise.resolve(false);
      const sdk = this._sdk();
      if (!sdk || typeof sdk.rewardedBreak !== 'function') {
        return Promise.resolve(false);
      }
      this.gameplayStop();
      this.adPlaying = true;

      const handleStart = () => {
        if (typeof onMute === 'function') onMute();
      };

      try {
        return Promise.resolve(sdk.rewardedBreak(handleStart))
          .then((success) => {
            console.log('Rewarded break finished, proceeding to game');
            return Boolean(success);
          })
          .catch(() => false)
          .finally(() => {
            this.adPlaying = false;
            if (typeof onResume === 'function') onResume();
          });
      } catch (_err) {
        this.adPlaying = false;
        if (typeof onResume === 'function') onResume();
        return Promise.resolve(false);
      }
    },
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = PokiBridge;
  }
  root.DTTG = root.DTTG || {};
  root.DTTG.PokiBridge = PokiBridge;
})(typeof window !== 'undefined' ? window : globalThis);
