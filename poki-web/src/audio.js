(function (root) {
  'use strict';

  const MELODY = [
    330, 392, 440, 392, 330, 294, 330, 0,
    392, 440, 523, 494, 440, 392, 330, 0,
  ];

  /**
   * Procedural 8-bit chiptune Web Audio synthesizer matching Android SoundEngine.kt.
   * Requires zero external audio files and auto-unlocks on the first user gesture.
   */
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.sfxEnabled = true;
      this.musicEnabled = true;
      this.mutedForAd = false;
      this._musicTimer = null;
      this._musicStep = 0;
    }

    unlock() {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.mutedForAd ? 0 : 1;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMutedForAd(muted) {
      this.mutedForAd = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setValueAtTime(this.mutedForAd ? 0 : 1, this.ctx.currentTime);
      }
    }

    startMusicLoop() {
      if (this._musicTimer) return;
      this._musicTimer = setInterval(() => {
        if (!this.musicEnabled || this.mutedForAd || !this.ctx || this.ctx.state !== 'running') {
          return;
        }
        const freq = MELODY[this._musicStep % MELODY.length];
        this._musicStep++;
        if (freq > 0) {
          this._playTone(freq * 0.5, 0.105, 0.042, 'square', 0);
        }
      }, 220);
    }

    stopMusicLoop() {
      if (this._musicTimer) {
        clearInterval(this._musicTimer);
        this._musicTimer = null;
      }
    }

    _readySfx() {
      if (!this.sfxEnabled || this.mutedForAd) return false;
      if (!this.ctx) this.unlock();
      return Boolean(this.ctx && this.ctx.state === 'running');
    }

    _playTone(freq, durationSec, volume, type, delaySec) {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + (delaySec || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume * 0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.01);
    }

    _playSweep(startFreq, endFreq, durationSec, volume, type, delaySec) {
      if (!this.ctx || !this.masterGain) return;
      const now = this.ctx.currentTime + (delaySec || 0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.linearRampToValueAtTime(endFreq, now + durationSec);
      gain.gain.setValueAtTime(volume * 0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.01);
    }

    playJump() {
      if (!this._readySfx()) return;
      this._playSweep(260, 620, 0.1, 0.14, 'square', 0);
    }

    playLand() {
      if (!this._readySfx()) return;
      this._playSweep(140, 75, 0.05, 0.1, 'sine', 0);
    }

    playTrapActivate() {
      if (!this._readySfx()) return;
      this._playSweep(220, 540, 0.075, 0.11, 'square', 0);
    }

    playClick() {
      if (!this._readySfx()) return;
      this._playTone(560, 0.036, 0.08, 'square', 0);
    }

    playTeleport() {
      if (!this._readySfx()) return;
      this._playSweep(300, 1120, 0.13, 0.12, 'sine', 0);
    }

    playGravityFlip() {
      if (!this._readySfx()) return;
      this._playSweep(620, 180, 0.14, 0.13, 'sine', 0);
    }

    playDeath() {
      if (!this._readySfx()) return;
      this._playSweep(420, 95, 0.2, 0.18, 'square', 0);
      this._playTone(110, 0.11, 0.16, 'square', 0.085);
    }

    playCheckpoint() {
      if (!this._readySfx()) return;
      this._playTone(523, 0.065, 0.12, 'square', 0);
      this._playTone(659, 0.085, 0.13, 'square', 0.055);
    }

    playFakeCheckpoint() {
      if (!this._readySfx()) return;
      this._playTone(440, 0.065, 0.12, 'square', 0);
      this._playTone(233, 0.15, 0.14, 'square', 0.055);
    }

    playFakeDoor() {
      if (!this._readySfx()) return;
      this._playTone(587, 0.06, 0.12, 'square', 0);
      this._playTone(494, 0.06, 0.12, 'square', 0.058);
      this._playTone(392, 0.11, 0.13, 'square', 0.116);
    }

    playBossTaunt() {
      if (!this._readySfx()) return;
      this._playTone(160, 0.11, 0.16, 'square', 0);
      this._playTone(130, 0.16, 0.16, 'square', 0.09);
    }

    playVictory() {
      if (!this._readySfx()) return;
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, idx) => {
        this._playTone(n, 0.095, 0.13, 'square', idx * 0.078);
      });
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SoundEngine;
  }
  root.DTTG = root.DTTG || {};
  root.DTTG.SoundEngine = SoundEngine;
})(typeof window !== 'undefined' ? window : globalThis);
