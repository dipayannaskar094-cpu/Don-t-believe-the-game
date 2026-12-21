package com.example.game

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.sin

class SoundEngine {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val sampleRate = 22050
  var sfxEnabled: Boolean = true
  var musicEnabled: Boolean = true

  private var musicJob: Job? = null

  fun startMusicLoop() {
    if (musicJob?.isActive == true) return
    val melody = floatArrayOf(
      330f, 392f, 440f, 392f, 330f, 294f, 330f, 0f,
      392f, 440f, 523f, 494f, 440f, 392f, 330f, 0f,
    )
    musicJob = scope.launch {
      var step = 0
      while (isActive) {
        if (musicEnabled) {
          val freq = melody[step % melody.size]
          if (freq > 0f) {
            playTone(freq * 0.5f, 110, 0.045f, square = true)
          }
          step++
        }
        delay(220)
      }
    }
  }

  fun stopMusicLoop() {
    musicJob?.cancel()
    musicJob = null
  }

  fun playJump() = playSfx { playSweep(260f, 620f, 110, 0.14f, square = true) }
  fun playLand() = playSfx { playSweep(140f, 75f, 55, 0.08f, square = false) }
  fun playDeath() = playSfx {
    playSweep(420f, 95f, 220, 0.18f, square = true)
    delay(90)
    playTone(110f, 120, 0.16f, square = true)
  }
  fun playTrapActivate() = playSfx { playSweep(220f, 540f, 80, 0.11f, square = true) }
  fun playCheckpoint() = playSfx {
    playTone(523f, 70, 0.12f, square = true)
    delay(55)
    playTone(659f, 90, 0.13f, square = true)
  }
  fun playFakeCheckpoint() = playSfx {
    playTone(440f, 70, 0.12f, square = true)
    delay(55)
    playTone(233f, 160, 0.14f, square = true)
  }
  fun playFakeDoor() = playSfx {
    playTone(587f, 65, 0.12f, square = true)
    delay(60)
    playTone(494f, 65, 0.12f, square = true)
    delay(60)
    playTone(392f, 120, 0.13f, square = true)
  }
  fun playTeleport() = playSfx { playSweep(300f, 1120f, 140, 0.12f, square = false) }
  fun playGravityFlip() = playSfx { playSweep(620f, 180f, 150, 0.13f, square = false) }
  fun playBossTaunt() = playSfx {
    playTone(160f, 120, 0.16f, square = true)
    delay(95)
    playTone(130f, 170, 0.16f, square = true)
  }
  fun playVictory() = playSfx {
    val notes = floatArrayOf(523f, 659f, 784f, 1046f)
    for (n in notes) {
      playTone(n, 105, 0.13f, square = true)
      delay(80)
    }
  }
  fun playClick() = playSfx { playTone(560f, 40, 0.08f, square = true) }

  private fun playSfx(block: suspend () -> Unit) {
    if (!sfxEnabled) return
    scope.launch {
      try {
        block()
      } catch (_: Throwable) {
      }
    }
  }

  private fun playTone(freq: Float, durationMs: Int, volume: Float, square: Boolean) {
    val samples = (sampleRate * durationMs / 1000).coerceAtLeast(1)
    val buffer = ShortArray(samples)
    for (i in 0 until samples) {
      val env = (1f - i.toFloat() / samples).coerceIn(0f, 1f)
      val wave = sin(2.0 * PI * freq * i / sampleRate).toFloat()
      val shaped = if (square) (if (wave >= 0f) 0.7f else -0.7f) else wave
      buffer[i] = (shaped * env * volume * Short.MAX_VALUE).toInt().toShort()
    }
    writeBuffer(buffer)
  }

  private fun playSweep(startFreq: Float, endFreq: Float, durationMs: Int, volume: Float, square: Boolean) {
    val samples = (sampleRate * durationMs / 1000).coerceAtLeast(1)
    val buffer = ShortArray(samples)
    var phase = 0.0
    for (i in 0 until samples) {
      val t = i.toFloat() / samples
      val freq = startFreq + (endFreq - startFreq) * t
      phase += 2.0 * PI * freq / sampleRate
      val env = (1f - t).coerceIn(0f, 1f)
      val wave = sin(phase).toFloat()
      val shaped = if (square) (if (wave >= 0f) 0.7f else -0.7f) else wave
      buffer[i] = (shaped * env * volume * Short.MAX_VALUE).toInt().toShort()
    }
    writeBuffer(buffer)
  }

  private val audioPermits = java.util.concurrent.Semaphore(6)

  private fun writeBuffer(buffer: ShortArray) {
    if (!audioPermits.tryAcquire()) return
    var track: AudioTrack? = null
    try {
      val byteCount = buffer.size * 2
      val minBuf = AudioTrack.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT).coerceAtLeast(byteCount)
      track = AudioTrack.Builder()
        .setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_GAME)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        .setAudioFormat(
          AudioFormat.Builder()
            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
            .setSampleRate(sampleRate)
            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
            .build()
        )
        .setBufferSizeInBytes(minBuf)
        .setTransferMode(AudioTrack.MODE_STATIC)
        .build()
      track.write(buffer, 0, buffer.size)
      track.play()
      Thread.sleep((buffer.size * 1000L / sampleRate) + 18L)
    } catch (_: Throwable) {
    } finally {
      try {
        track?.stop()
      } catch (_: Throwable) {
      }
      try {
        track?.release()
      } catch (_: Throwable) {
      }
      audioPermits.release()
    }
  }
}
