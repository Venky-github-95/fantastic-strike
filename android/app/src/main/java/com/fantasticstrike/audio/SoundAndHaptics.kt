package com.fantasticstrike.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.sin

/**
 * Lightweight zero-asset procedural sound synthesizer + haptic feedback.
 */
class SoundAndHaptics(context: Context) {
    private val sampleRate = 22050
    private val executor = Executors.newSingleThreadExecutor()

    private val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
        vm?.defaultVibrator
    } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

    var soundEnabled: Boolean = true

    fun playLaser() {
        vibrate(25L, 180)
        playSweep(startHz = 1150.0, endHz = 180.0, durationMs = 120, volume = 0.28)
    }

    fun playHit() {
        vibrate(45L, 220)
        playSweep(startHz = 880.0, endHz = 1480.0, durationMs = 95, volume = 0.32)
    }

    fun playDamaged() {
        vibrate(140L, 255)
        playSweep(startHz = 210.0, endHz = 75.0, durationMs = 190, volume = 0.35)
    }

    fun playReload() {
        vibrate(20L, 120)
        playSweep(startHz = 420.0, endHz = 880.0, durationMs = 130, volume = 0.22)
    }

    fun playEmptyClick() {
        vibrate(18L, 100)
        playSweep(startHz = 300.0, endHz = 190.0, durationMs = 45, volume = 0.2)
    }

    fun playBlocked() {
        vibrate(30L, 90)
        playSweep(startHz = 240.0, endHz = 220.0, durationMs = 70, volume = 0.2)
    }

    private fun vibrate(durationMs: Long, amplitude: Int) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator?.vibrate(
                    VibrationEffect.createOneShot(durationMs, amplitude.coerceIn(1, 255))
                )
            } else {
                @Suppress("DEPRECATION")
                vibrator?.vibrate(durationMs)
            }
        } catch (_: Exception) {
        }
    }

    private fun playSweep(startHz: Double, endHz: Double, durationMs: Int, volume: Double) {
        if (!soundEnabled) return
        executor.execute {
            try {
                val count = (sampleRate * durationMs) / 1000
                val buffer = ShortArray(count)
                var phase = 0.0
                for (i in 0 until count) {
                    val t = i.toDouble() / count
                    val freq = startHz + (endHz - startHz) * t
                    val env = 1.0 - t
                    phase += 2.0 * PI * freq / sampleRate
                    buffer[i] = (sin(phase) * env * volume * Short.MAX_VALUE).toInt().toShort()
                }
                val track = AudioTrack.Builder()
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
                    .setBufferSizeInBytes(buffer.size * 2)
                    .setTransferMode(AudioTrack.MODE_STATIC)
                    .build()

                track.write(buffer, 0, buffer.size)
                track.play()
                Thread.sleep(durationMs.toLong() + 40L)
                track.release()
            } catch (_: Exception) {
            }
        }
    }

    fun release() {
        executor.shutdownNow()
    }
}
