package com.fantasticstrike.vision

import android.util.Log
import com.fantasticstrike.model.DetectedMarker
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.MultiFormatReader
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.Result
import com.google.zxing.ResultPoint
import com.google.zxing.common.GlobalHistogramBinarizer
import com.google.zxing.common.HybridBinarizer
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.max
import kotlin.math.min

/**
 * Modular marker detector interface.
 * Prototype v1 uses ZxingQrMarkerDetector (100% offline, zero video uploads).
 * Multi-pass binarization handles backlit LCD monitors, dim rooms, and angled reads.
 */
interface MarkerDetector {
    fun detect(
        yPlane: ByteArray,
        width: Int,
        height: Int,
        rowStride: Int,
        rotationDegrees: Int,
        timestampMs: Long
    ): DetectedMarker?
}

class ZxingQrMarkerDetector : MarkerDetector {

    private val reader = MultiFormatReader().apply {
        setHints(
            mapOf(
                DecodeHintType.POSSIBLE_FORMATS to listOf(BarcodeFormat.QR_CODE),
                DecodeHintType.TRY_HARDER to true,
                DecodeHintType.CHARACTER_SET to "UTF-8"
            )
        )
    }

    private var loggedFrameInfo = false

    override fun detect(
        yPlane: ByteArray,
        width: Int,
        height: Int,
        rowStride: Int,
        rotationDegrees: Int,
        timestampMs: Long
    ): DetectedMarker? {
        if (!loggedFrameInfo) {
            loggedFrameInfo = true
            Log.d("FS_VISION", "Frame ${width}x${height} rowStride=$rowStride rot=$rotationDegrees bytes=${yPlane.size}")
        }

        // Pack tight luminance buffer (handles device rowStride padding cleanly)
        val compact = ByteArray(width * height)
        for (row in 0 until height) {
            val srcOffset = row * rowStride
            val dstOffset = row * width
            val copyLen = min(width, max(0, yPlane.size - srcOffset))
            if (copyLen > 0) {
                System.arraycopy(yPlane, srcOffset, compact, dstOffset, copyLen)
            }
        }

        // Rotate luminance buffer to match portrait display orientation
        val rotatedW: Int
        val rotatedH: Int
        val rotatedBytes: ByteArray

        when (rotationDegrees) {
            90 -> {
                rotatedW = height
                rotatedH = width
                rotatedBytes = rotate90(compact, width, height)
            }
            180 -> {
                rotatedW = width
                rotatedH = height
                rotatedBytes = rotate180(compact, width, height)
            }
            270 -> {
                rotatedW = height
                rotatedH = width
                rotatedBytes = rotate270(compact, width, height)
            }
            else -> {
                rotatedW = width
                rotatedH = height
                rotatedBytes = compact
            }
        }

        val fullSource = PlanarYUVLuminanceSource(
            rotatedBytes,
            rotatedW,
            rotatedH,
            0,
            0,
            rotatedW,
            rotatedH,
            false
        )

        // Pass 1: HybridBinarizer on full portrait frame (great for natural paper markers)
        var result: Result? = tryDecode(BinaryBitmap(HybridBinarizer(fullSource)))

        // Pass 2: GlobalHistogramBinarizer on full frame (much better for backlit LCD monitors!)
        if (result == null) {
            result = tryDecode(BinaryBitmap(GlobalHistogramBinarizer(fullSource)))
        }

        // Pass 3: Center ROI crop (handles smaller/farther QR + glare at frame edges)
        if (result == null && rotatedW > 200 && rotatedH > 200) {
            val cropW = (rotatedW * 0.72f).toInt()
            val cropH = (rotatedH * 0.56f).toInt()
            val left = (rotatedW - cropW) / 2
            val top = (rotatedH - cropH) / 2
            val cropSource = PlanarYUVLuminanceSource(
                rotatedBytes,
                rotatedW,
                rotatedH,
                left,
                top,
                cropW,
                cropH,
                false
            )
            result = tryDecode(BinaryBitmap(GlobalHistogramBinarizer(cropSource)))
                ?: tryDecode(BinaryBitmap(HybridBinarizer(cropSource)))

            if (result != null) {
                val geometry = analyzeGeometry(
                    result.resultPoints ?: emptyArray(),
                    rotatedW.toFloat(),
                    rotatedH.toFloat(),
                    offsetX = left.toFloat(),
                    offsetY = top.toFloat()
                )
                Log.d("FS_VISION", "DECODED(crop): '${result.text}' tilt=${geometry.tiltDeg} susp=${geometry.suspicious}")
                return DetectedMarker(
                    rawText = result.text ?: "",
                    centerXNorm = geometry.cx,
                    centerYNorm = geometry.cy,
                    widthNorm = geometry.w,
                    heightNorm = geometry.h,
                    tiltDegrees = geometry.tiltDeg,
                    isSuspiciousReflection = geometry.suspicious,
                    timestampMs = timestampMs
                )
            }
        }

        // Pass 4: Contrast-boosted luminance on center ROI for washed-out blue monitor glare
        if (result == null) {
            val stretched = contrastStretch(rotatedBytes)
            val stretchedSource = PlanarYUVLuminanceSource(
                stretched,
                rotatedW,
                rotatedH,
                0,
                0,
                rotatedW,
                rotatedH,
                false
            )
            result = tryDecode(BinaryBitmap(GlobalHistogramBinarizer(stretchedSource)))
        }

        if (result == null) return null

        val geometry = analyzeGeometry(
            result.resultPoints ?: emptyArray(),
            rotatedW.toFloat(),
            rotatedH.toFloat(),
            offsetX = 0f,
            offsetY = 0f
        )
        Log.d("FS_VISION", "DECODED: '${result.text}' tilt=${geometry.tiltDeg} susp=${geometry.suspicious}")

        return DetectedMarker(
            rawText = result.text ?: "",
            centerXNorm = geometry.cx,
            centerYNorm = geometry.cy,
            widthNorm = geometry.w,
            heightNorm = geometry.h,
            tiltDegrees = geometry.tiltDeg,
            isSuspiciousReflection = geometry.suspicious,
            timestampMs = timestampMs
        )
    }

    private fun tryDecode(bitmap: BinaryBitmap): Result? {
        return try {
            reader.decodeWithState(bitmap)
        } catch (_: Exception) {
            null
        } finally {
            reader.reset()
        }
    }

    /**
     * Stretches luminance min..max across 0..255 so bright backlit LCD screens regain crisp black/white contrast.
     */
    private fun contrastStretch(src: ByteArray): ByteArray {
        var minV = 255
        var maxV = 0
        val step = 16 // Fast sampling
        var i = 0
        while (i < src.size) {
            val v = src[i].toInt() and 0xFF
            if (v < minV) minV = v
            if (v > maxV) maxV = v
            i += step
        }
        val range = max(1, maxV - minV)
        if (range > 210) return src
        val dst = ByteArray(src.size)
        for (idx in src.indices) {
            val v = src[idx].toInt() and 0xFF
            dst[idx] = (((v - minV) * 255) / range).coerceIn(0, 255).toByte()
        }
        return dst
    }

    private data class Geometry(
        val cx: Float,
        val cy: Float,
        val w: Float,
        val h: Float,
        val tiltDeg: Float,
        val suspicious: Boolean
    )

    private fun analyzeGeometry(
        points: Array<ResultPoint>,
        w: Float,
        h: Float,
        offsetX: Float,
        offsetY: Float
    ): Geometry {
        if (points.size < 3) {
            return Geometry(0.5f, 0.5f, 0.25f, 0.25f, 0f, false)
        }
        var minX = Float.MAX_VALUE
        var maxX = Float.MIN_VALUE
        var minY = Float.MAX_VALUE
        var maxY = Float.MIN_VALUE
        for (p in points) {
            val px = p.x + offsetX
            val py = p.y + offsetY
            minX = min(minX, px)
            maxX = max(maxX, px)
            minY = min(minY, py)
            maxY = max(maxY, py)
        }

        // ZXing order: [0]=bottomLeft, [1]=topLeft, [2]=topRight
        val bl = points[0]
        val tl = points[1]
        val tr = points[2]

        val vx1 = tr.x - tl.x
        val vy1 = tr.y - tl.y
        val vx2 = bl.x - tl.x
        val vy2 = bl.y - tl.y

        // In screen coordinates (Y down), normal upright QR has positive cross product
        val cross = (vx1 * vy2) - (vy1 * vx2)
        val angleRad = atan2(vy1.toDouble(), vx1.toDouble())
        val angleDeg = Math.toDegrees(angleRad).toFloat()

        // In screen coordinates (Y down), a real (non-mirrored) QR has positive cross product at ANY tilt angle.
        // Removing overly strict angle cutoff lets players hold their blaster upright or sideways naturally,
        // while still rejecting mirrored/flipped winding.
        val suspicious = cross <= 0f

        // Expand slightly beyond the 3 finder-pattern centers so the HUD lock box frames the full QR card
        val pad = 1.32f
        return Geometry(
            cx = ((minX + maxX) * 0.5f / w).coerceIn(0f, 1f),
            cy = ((minY + maxY) * 0.5f / h).coerceIn(0f, 1f),
            w = (((maxX - minX) / w) * pad).coerceIn(0.10f, 1f),
            h = (((maxY - minY) / h) * pad).coerceIn(0.10f, 1f),
            tiltDeg = angleDeg,
            suspicious = suspicious
        )
    }

    private fun rotate90(src: ByteArray, w: Int, h: Int): ByteArray {
        val dst = ByteArray(w * h)
        for (y in 0 until h) {
            for (x in 0 until w) {
                dst[x * h + (h - 1 - y)] = src[y * w + x]
            }
        }
        return dst
    }

    private fun rotate180(src: ByteArray, w: Int, h: Int): ByteArray {
        val dst = ByteArray(w * h)
        val last = w * h - 1
        for (i in src.indices) dst[last - i] = src[i]
        return dst
    }

    private fun rotate270(src: ByteArray, w: Int, h: Int): ByteArray {
        val dst = ByteArray(w * h)
        for (y in 0 until h) {
            for (x in 0 until w) {
                dst[(w - 1 - x) * h + y] = src[y * w + x]
            }
        }
        return dst
    }
}
