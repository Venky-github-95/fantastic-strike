package com.fantasticstrike.vision

import android.util.Log
import androidx.annotation.OptIn
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageProxy
import com.fantasticstrike.model.DetectedPerson
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.pose.PoseDetection
import com.google.mlkit.vision.pose.PoseLandmark
import com.google.mlkit.vision.pose.defaults.PoseDetectorOptions
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * Bundled 100% offline ML Kit Pose Person Detector.
 * Enables NO-QR direct real-world person targeting straight on the rear camera!
 *
 * Privacy guarantee:
 * - Zero video/images uploaded to any server.
 * - Zero facial recognition / biometric identity storage.
 * - Detects only generic upper-body / torso / head geometry for arcade laser-tag hitboxes.
 */
class MlKitPosePersonDetector {

    private val options = PoseDetectorOptions.Builder()
        .setDetectorMode(PoseDetectorOptions.STREAM_MODE)
        .build()

    private val detector = PoseDetection.getClient(options)

    @OptIn(ExperimentalGetImage::class)
    fun detectAsync(
        imageProxy: ImageProxy,
        viewWidth: Int,
        viewHeight: Int,
        timestampMs: Long,
        onResult: (DetectedPerson?) -> Unit,
        onComplete: () -> Unit
    ) {
        val mediaImage = imageProxy.image
        if (mediaImage == null) {
            onComplete()
            return
        }

        val rot = imageProxy.imageInfo.rotationDegrees
        val imgW = (if (rot == 90 || rot == 270) imageProxy.height else imageProxy.width).toFloat()
        val imgH = (if (rot == 90 || rot == 270) imageProxy.width else imageProxy.height).toFloat()
        val vW = if (viewWidth > 0) viewWidth.toFloat() else imgW
        val vH = if (viewHeight > 0) viewHeight.toFloat() else imgH

        val inputImage = InputImage.fromMediaImage(mediaImage, rot)

        detector.process(inputImage)
            .addOnSuccessListener { pose ->
                val lShoulder = pose.getPoseLandmark(PoseLandmark.LEFT_SHOULDER)
                val rShoulder = pose.getPoseLandmark(PoseLandmark.RIGHT_SHOULDER)
                val nose = pose.getPoseLandmark(PoseLandmark.NOSE)
                val lHip = pose.getPoseLandmark(PoseLandmark.LEFT_HIP)
                val rHip = pose.getPoseLandmark(PoseLandmark.RIGHT_HIP)

                // Require at least both shoulders clearly visible to avoid false room-object triggers
                if (lShoulder == null || rShoulder == null ||
                    lShoulder.inFrameLikelihood < 0.55f ||
                    rShoulder.inFrameLikelihood < 0.55f
                ) {
                    onResult(null)
                    return@addOnSuccessListener
                }

                val scale = max(vW / imgW, vH / imgH)
                val offsetX = (vW - imgW * scale) * 0.5f
                val offsetY = (vH - imgH * scale) * 0.5f

                fun mapX(x: Float) = ((x * scale + offsetX) / vW).coerceIn(0f, 1f)
                fun mapY(y: Float) = ((y * scale + offsetY) / vH).coerceIn(0f, 1f)

                val lsx = mapX(lShoulder.position.x)
                val lsy = mapY(lShoulder.position.y)
                val rsx = mapX(rShoulder.position.x)
                val rsy = mapY(rShoulder.position.y)

                val shoulderWidthNorm = max(0.08f, abs(lsx - rsx))
                val torsoCenterX = (lsx + rsx) * 0.5f
                val shoulderMidY = (lsy + rsy) * 0.5f

                val hipMidY = if (lHip != null && rHip != null &&
                    lHip.inFrameLikelihood > 0.4f && rHip.inFrameLikelihood > 0.4f
                ) {
                    (mapY(lHip.position.y) + mapY(rHip.position.y)) * 0.5f
                } else {
                    (shoulderMidY + shoulderWidthNorm * 1.45f).coerceAtMost(0.98f)
                }

                val headX = if (nose != null && nose.inFrameLikelihood > 0.45f) {
                    mapX(nose.position.x)
                } else {
                    torsoCenterX
                }
                val headY = if (nose != null && nose.inFrameLikelihood > 0.45f) {
                    mapY(nose.position.y)
                } else {
                    (shoulderMidY - shoulderWidthNorm * 0.42f).coerceAtLeast(0.04f)
                }

                val headRadius = (shoulderWidthNorm * 0.28f).coerceIn(0.04f, 0.16f)
                val boxTop = (headY - headRadius * 1.2f).coerceAtLeast(0.02f)
                val boxBottom = min(0.98f, hipMidY + shoulderWidthNorm * 0.12f)
                val boxW = (shoulderWidthNorm * 1.45f).coerceIn(0.14f, 0.88f)
                val boxH = max(0.18f, boxBottom - boxTop)

                // Approximate indoor range from average adult shoulder width (~0.42m)
                val estMeters = (0.38f / max(0.05f, shoulderWidthNorm)).coerceIn(0.7f, 12.0f)
                val avgConf = (lShoulder.inFrameLikelihood + rShoulder.inFrameLikelihood) * 0.5f

                Log.d("FS_POSE", "Person conf=${"%.2f".format(avgConf)} dist=${"%.1f".format(estMeters)}m cx=${"%.2f".format(torsoCenterX)}")

                onResult(
                    DetectedPerson(
                        centerXNorm = torsoCenterX,
                        centerYNorm = (boxTop + boxBottom) * 0.5f,
                        widthNorm = boxW,
                        heightNorm = boxH,
                        headXNorm = headX,
                        headYNorm = headY,
                        headRadiusNorm = headRadius,
                        estDistanceMeters = estMeters,
                        confidence = avgConf,
                        timestampMs = timestampMs
                    )
                )
            }
            .addOnFailureListener {
                onResult(null)
            }
            .addOnCompleteListener {
                onComplete()
            }
    }

    fun close() {
        try {
            detector.close()
        } catch (_: Exception) {
        }
    }
}
