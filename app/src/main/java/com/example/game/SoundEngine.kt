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
import java.util.concurrent.Semaphore
import kotlin.math.PI
import kotlin.math.sin

class SoundEngine {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val sampleRate = 16000 // Crisp retro chiptune & 28% smaller PCM buffers = lower latency & memory
  private val audioPermits = Semaphore(4)

  private val audioAttrs = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_GAME)
    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
    .build()

  private val audioFormat = AudioFormat.Builder()
    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
    .setSampleRate(sampleRate)
    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
    .build()

  private val minBufferSize = try {
    AudioTrack.getMinBufferSize(sampleRate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT)
  } catch (_: Throwable) {
    2048
  }.coerceAtLeast(1024)

  // Pre-rendered hot-path waveforms (zero trig math during gameplay!)
  private val jumpWave = buildSweep(260f, 620f, 100, 0.14f, square = true)
  private val landWave = buildSweep(140f, 75f, 50, 0.08f, square = false)
  private val trapWave = buildSweep(220f, 540f, 75, 0.11f, square = true)
  private val clickWave = buildTone(560f, 36, 0.08f, square = true)
  private val teleportWave = buildSweep(300f, 1120f, 130, 0.12f, square = false)
  private val gravityWave = buildSweep(620f, 180f, 140, 0.13f, square = false)

  var sfxEnabled: Boolean = true
  var musicEnabled: Boolean = true

  private var musicJob: Job? = null

  private val musicWaves: Array<ShortArray?> by lazy {
    val melody = floatArrayOf(
      330f, 392f, 440f, 392f, 330f, 294f, 330f, 0f,
      392f, 440f, 523f, 494f, 440f, 392f, 330f, 0f,
    )
    Array(melody.size) { i ->
      val f = melody[i]
      if (f > 0f) buildTone(f * 0.5f, 105, 0.042f, square = true) else null
    }
  }

  fun startMusicLoop() {
    if (musicJob?.isActive == true) return
    musicJob = scope.launch {
      var step = 0
      while (isActive) {
        if (musicEnabled) {
          val wave = musicWaves[step % musicWaves.size]
          if (wave != null) playBufferAsync(wave)
          step++
          delay(220)
        } else {
          delay(450)
        }
      }
    }
  }

  fun stopMusicLoop() {
    musicJob?.cancel()
    musicJob = null
  }

  fun playJump() = playCached(jumpWave)
  fun playLand() = playCached(landWave)
  fun playTrapActivate() = playCached(trapWave)
  fun playClick() = playCached(clickWave)
  fun playTeleport() = playCached(teleportWave)
  fun playGravityFlip() = playCached(gravityWave)

  fun playDeath() = playSfx {
    playBufferAsync(buildSweep(420f, 95f, 200, 0.18f, square = true))
    delay(85)
    playBufferAsync(buildTone(110f, 110, 0.16f, square = true))
  }

  fun playCheckpoint() = playSfx {
    playBufferAsync(buildTone(523f, 65, 0.12f, square = true))
    delay(55)
    playBufferAsync(buildTone(659f, 85, 0.13f, square = true))
  }

  fun playFakeCheckpoint() = playSfx {
    playBufferAsync(buildTone(440f, 65, 0.12f, square = true))
    delay(55)
    playBufferAsync(buildTone(233f, 150, 0.14f, square = true))
  }

  fun playFakeDoor() = playSfx {
    playBufferAsync(buildTone(587f, 60, 0.12f, square = true))
    delay(58)
    playBufferAsync(buildTone(494f, 60, 0.12f, square = true))
    delay(58)
    playBufferAsync(buildTone(392f, 110, 0.13f, square = true))
  }

  fun playBossTaunt() = playSfx {
    playBufferAsync(buildTone(160f, 110, 0.16f, square = true))
    delay(90)
    playBufferAsync(buildTone(130f, 160, 0.16f, square = true))
  }

  fun playVictory() = playSfx {
    val notes = floatArrayOf(523f, 659f, 784f, 1046f)
    for (n in notes) {
      playBufferAsync(buildTone(n, 95, 0.13f, square = true))
      delay(78)
    }
  }

  private fun playCached(buffer: ShortArray) {
    if (!sfxEnabled) return
    scope.launch { playBufferAsync(buffer) }
  }

  private fun playSfx(block: suspend () -> Unit) {
    if (!sfxEnabled) return
    scope.launch {
      try {
        block()
      } catch (_: Throwable) {
      }
    }
  }

  private fun buildTone(freq: Float, durationMs: Int, volume: Float, square: Boolean): ShortArray {
    val samples = (sampleRate * durationMs / 1000).coerceAtLeast(1)
    val buffer = ShortArray(samples)
    for (i in 0 until samples) {
      val env = (1f - i.toFloat() / samples).coerceIn(0f, 1f)
      val wave = sin(2.0 * PI * freq * i / sampleRate).toFloat()
      val shaped = if (square) (if (wave >= 0f) 0.7f else -0.7f) else wave
      buffer[i] = (shaped * env * volume * Short.MAX_VALUE).toInt().toShort()
    }
    return buffer
  }

  private fun buildSweep(startFreq: Float, endFreq: Float, durationMs: Int, volume: Float, square: Boolean): ShortArray {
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
    return buffer
  }

  private suspend fun playBufferAsync(buffer: ShortArray) {
    if (!audioPermits.tryAcquire()) return
    var track: AudioTrack? = null
    try {
      val bufSize = (buffer.size * 2).coerceAtLeast(minBufferSize)
      track = AudioTrack.Builder()
        .setAudioAttributes(audioAttrs)
        .setAudioFormat(audioFormat)
        .setBufferSizeInBytes(bufSize)
        .setTransferMode(AudioTrack.MODE_STATIC)
        .build()
      track.write(buffer, 0, buffer.size)
      track.play()
      delay((buffer.size * 1000L / sampleRate) + 18L)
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
