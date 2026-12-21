package com.fantasticstrike.vision

import android.util.Log
import androidx.annotation.OptIn
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageProxy
import com.fantasticstrike.model.DetectedMarker
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import kotlin.math.atan2

/**
 * Bundled 100% offline ML Kit QR Marker Detector.
 *
 * Advantages over raw ZXing YUV rotation:
 * - Zero video uploaded (bundled model runs strictly on-device).
 * - Native CameraX rotation handling (no manual YUV rotate90 bugs).
 * - Fast, rock-solid detection on backlit LCD monitors, dim rooms, angled cards & longer distances.
 * - Maps image coordinates cleanly to tall portrait PreviewView (FILL_CENTER crop).
 */
class MlKitQrMarkerDetector {

    private val options = BarcodeScannerOptions.Builder()
        .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
        .build()

    private val scanner = BarcodeScanning.getClient(options)

    @OptIn(ExperimentalGetImage::class)
    fun detectAsync(
        imageProxy: ImageProxy,
        viewWidth: Int,
        viewHeight: Int,
        timestampMs: Long,
        onResult: (DetectedMarker?) -> Unit,
        onComplete: () -> Unit
    ) {
        val mediaImage = imageProxy.image
        if (mediaImage == null) {
            onComplete()
            return
        }

        val rot = imageProxy.imageInfo.rotationDegrees
        val imgW = if (rot == 90 || rot == 270) imageProxy.height else imageProxy.width
        val imgH = if (rot == 90 || rot == 270) imageProxy.width else imageProxy.height

        val inputImage = InputImage.fromMediaImage(mediaImage, rot)

        scanner.process(inputImage)
            .addOnSuccessListener { barcodes ->
                val qr = barcodes.firstOrNull { !it.rawValue.isNullOrBlank() }
                if (qr == null) {
                    onResult(null)
                    return@addOnSuccessListener
                }

                val box = qr.boundingBox
                if (box == null || imgW <= 0 || imgH <= 0) {
                    onResult(null)
                    return@addOnSuccessListener
                }

                // Map rotated camera coordinates -> FILL_CENTER PreviewView normalized coordinates
                val mapped = mapBoxToFillCenter(
                    boxLeft = box.left.toFloat(),
                    boxTop = box.top.toFloat(),
                    boxRight = box.right.toFloat(),
                    boxBottom = box.bottom.toFloat(),
                    imgW = imgW.toFloat(),
                    imgH = imgH.toFloat(),
                    viewW = if (viewWidth > 0) viewWidth.toFloat() else imgW.toFloat(),
                    viewH = if (viewHeight > 0) viewHeight.toFloat() else imgH.toFloat()
                )

                // Mirror/reflection winding check from ML Kit clockwise cornerPoints
                var suspicious = false
                var tiltDeg = 0f
                val pts = qr.cornerPoints
                if (pts != null && pts.size >= 4) {
                    val tl = pts[0]
                    val tr = pts[1]
                    val bl = pts[3]
                    val vx1 = (tr.x - tl.x).toFloat()
                    val vy1 = (tr.y - tl.y).toFloat()
                    val vx2 = (bl.x - tl.x).toFloat()
                    val vy2 = (bl.y - tl.y).toFloat()
                    val cross = (vx1 * vy2) - (vy1 * vx2)
                    tiltDeg = Math.toDegrees(atan2(vy1.toDouble(), vx1.toDouble())).toFloat()
                    suspicious = cross <= 0f
                }

                Log.d("FS_VISION", "MLKIT QR: '${qr.rawValue}' center=(${mapped.cx},${mapped.cy}) tilt=$tiltDeg susp=$suspicious")

                onResult(
                    DetectedMarker(
                        rawText = qr.rawValue ?: "",
                        centerXNorm = mapped.cx,
                        centerYNorm = mapped.cy,
                        widthNorm = mapped.w,
                        heightNorm = mapped.h,
                        tiltDegrees = tiltDeg,
                        isSuspiciousReflection = suspicious,
                        timestampMs = timestampMs
                    )
                )
            }
            .addOnFailureListener { err ->
                Log.w("FS_VISION", "MLKIT err: ${err.message}")
                onResult(null)
            }
            .addOnCompleteListener {
                onComplete()
            }
    }

    private data class MappedRect(val cx: Float, val cy: Float, val w: Float, val h: Float)

    private fun mapBoxToFillCenter(
        boxLeft: Float,
        boxTop: Float,
        boxRight: Float,
        boxBottom: Float,
        imgW: Float,
        imgH: Float,
        viewW: Float,
        viewH: Float
    ): MappedRect {
        val scale = maxOf(viewW / imgW, viewH / imgH)
        val scaledW = imgW * scale
        val scaledH = imgH * scale
        val offsetX = (viewW - scaledW) * 0.5f
        val offsetY = (viewH - scaledH) * 0.5f

        val l = (boxLeft * scale + offsetX) / viewW
        val t = (boxTop * scale + offsetY) / viewH
        val r = (boxRight * scale + offsetX) / viewW
        val b = (boxBottom * scale + offsetY) / viewH

        return MappedRect(
            cx = ((l + r) * 0.5f).coerceIn(0f, 1f),
            cy = ((t + b) * 0.5f).coerceIn(0f, 1f),
            w = ((r - l) * 1.12f).coerceIn(0.08f, 1f),
            h = ((b - t) * 1.12f).coerceIn(0.08f, 1f)
        )
    }

    fun close() {
        try {
            scanner.close()
        } catch (_: Exception) {
        }
    }
}
