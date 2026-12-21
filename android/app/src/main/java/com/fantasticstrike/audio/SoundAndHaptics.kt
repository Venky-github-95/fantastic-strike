package com.fantasticstrike.audio

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.fantasticstrike.model.WeaponId
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.sin
import kotlin.random.Random

/**
 * Distinct procedural laser-tag sound effects per weapon + power-ups + explosions + haptics.
 * Zero external audio assets required.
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
    var hapticsEnabled: Boolean = true

    fun playWeaponFire(weapon: WeaponId) {
        when (weapon) {
            WeaponId.PULSE_9 -> {
                vibrate(24L, 175)
                playSweep(1180.0, 190.0, 110, 0.28)
            }
            WeaponId.VOLT_X -> {
                vibrate(14L, 140)
                playSweep(1480.0, 420.0, 70, 0.24)
            }
            WeaponId.RAIL_7 -> {
                vibrate(65L, 255)
                playSweep(920.0, 80.0, 220, 0.36, addNoise = true)
            }
        }
    }

    fun playHit(crit: Boolean = false) {
        vibrate(if (crit) 55L else 34L, if (crit) 245 else 195)
        if (crit) {
            playSweep(1320.0, 2150.0, 110, 0.34)
        } else {
            playSweep(900.0, 1480.0, 85, 0.28)
        }
    }

    fun playExplosion() {
        vibrate(95L, 255)
        playSweep(280.0, 48.0, 260, 0.38, addNoise = true)
    }

    fun playDamaged() {
        vibrate(135L, 255)
        playSweep(210.0, 68.0, 180, 0.34)
    }

    fun playReload() {
        vibrate(20L, 120)
        playSweep(420.0, 920.0, 130, 0.22)
    }

    fun playCoolant() {
        vibrate(35L, 160)
        playSweep(600.0, 1650.0, 180, 0.26)
    }

    fun playFlash() {
        vibrate(80L, 240)
        playSweep(1800.0, 320.0, 240, 0.30, addNoise = true)
    }

    fun playEmptyClick() {
        vibrate(18L, 100)
        playSweep(290.0, 175.0, 45, 0.2)
    }

    fun playBlocked() {
        vibrate(28L, 90)
        playSweep(240.0, 220.0, 70, 0.18)
    }

    private fun vibrate(durationMs: Long, amplitude: Int) {
        if (!hapticsEnabled) return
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

    private fun playSweep(
        startHz: Double,
        endHz: Double,
        durationMs: Int,
        volume: Double,
        addNoise: Boolean = false
    ) {
        if (!soundEnabled) return
        executor.execute {
            try {
                val count = (sampleRate * durationMs) / 1000
                val buffer = ShortArray(count)
                var phase = 0.0
                for (i in 0 until count) {
                    val t = i.toDouble() / count
                    val freq = startHz + (endHz - startHz) * t
                    val env = (1.0 - t) * (1.0 - t * 0.25)
                    phase += 2.0 * PI * freq / sampleRate
                    var sample = sin(phase)
                    if (addNoise) {
                        sample = sample * 0.65 + (Random.nextDouble() * 2.0 - 1.0) * 0.35
                    }
                    buffer[i] = (sample * env * volume * Short.MAX_VALUE).toInt().toShort()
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
                Thread.sleep(durationMs.toLong() + 45L)
                track.release()
            } catch (_: Exception) {
            }
        }
    }

    fun release() {
        executor.shutdownNow()
    }
}
