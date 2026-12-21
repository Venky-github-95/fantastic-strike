package com.fantasticstrike.sensors

import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import com.fantasticstrike.model.DeviceCapabilities
import com.google.ar.core.ArCoreApk
import com.google.ar.core.Config
import com.google.ar.core.Session

/**
 * Handles motion orientation sensors (Gyroscope / Rotation Vector) AND runtime
 * ARCore / Depth API capability probing without assuming device support.
 */
class MotionAndArHelper(private val context: Context) : SensorEventListener {

    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val rotationSensor: Sensor? =
        sensorManager.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
            ?: sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
    private val gyroSensor: Sensor? = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE)

    private var onOrientationUpdate: ((yawDeg: Float, pitchDeg: Float) -> Unit)? = null
    private val rotationMatrix = FloatArray(9)
    private val orientationAngles = FloatArray(3)

    fun probeCapabilities(): DeviceCapabilities {
        val hasCamera = context.packageManager.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY)
        val hasGyro = gyroSensor != null
        val hasRot = rotationSensor != null

        var arStatus = "UNSUPPORTED"
        var depthSupported = false
        var occlusionLabel = "OCCLUSION CHECK UNAVAILABLE"

        try {
            val availability = ArCoreApk.getInstance().checkAvailability(context)
            arStatus = when (availability) {
                ArCoreApk.Availability.SUPPORTED_INSTALLED -> "INSTALLED"
                ArCoreApk.Availability.SUPPORTED_APK_TOO_OLD,
                ArCoreApk.Availability.SUPPORTED_NOT_INSTALLED -> "SUPPORTED (INSTALL AR SERVICES)"
                ArCoreApk.Availability.UNKNOWN_CHECKING -> "CHECKING"
                else -> "UNSUPPORTED"
            }

            if (availability == ArCoreApk.Availability.SUPPORTED_INSTALLED) {
                var session: Session? = null
                try {
                    session = Session(context)
                    depthSupported = session.isDepthModeSupported(Config.DepthMode.AUTOMATIC)
                    occlusionLabel = if (depthSupported) {
                        "DEPTH API AVAILABLE (CHECK CONFIDENCE)"
                    } else {
                        "OCCLUSION CHECK UNAVAILABLE"
                    }
                } catch (_: Exception) {
                    occlusionLabel = "OCCLUSION CHECK UNAVAILABLE"
                } finally {
                    session?.close()
                }
            }
        } catch (_: Exception) {
            arStatus = "UNAVAILABLE"
            depthSupported = false
            occlusionLabel = "OCCLUSION CHECK UNAVAILABLE"
        }

        return DeviceCapabilities(
            hasCamera = hasCamera,
            hasGyroscope = hasGyro,
            hasRotationVector = hasRot,
            arCoreStatus = arStatus,
            depthSupported = depthSupported,
            occlusionLabel = occlusionLabel
        )
    }

    fun startListening(callback: (yawDeg: Float, pitchDeg: Float) -> Unit) {
        onOrientationUpdate = callback
        rotationSensor?.let {
            sensorManager.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME)
        }
    }

    fun stopListening() {
        onOrientationUpdate = null
        sensorManager.unregisterListener(this)
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event == null) return
        if (event.sensor.type == Sensor.TYPE_GAME_ROTATION_VECTOR ||
            event.sensor.type == Sensor.TYPE_ROTATION_VECTOR
        ) {
            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
            SensorManager.getOrientation(rotationMatrix, orientationAngles)
            val yawDeg = Math.toDegrees(orientationAngles[0].toDouble()).toFloat()
            val pitchDeg = Math.toDegrees(orientationAngles[1].toDouble()).toFloat()
            onOrientationUpdate?.invoke(yawDeg, pitchDeg)
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit
}
