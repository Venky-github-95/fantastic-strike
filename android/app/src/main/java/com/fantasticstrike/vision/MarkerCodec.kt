package com.fantasticstrike.vision

import android.graphics.Bitmap
import android.graphics.Color
import com.fantasticstrike.model.ParsedMarker
import com.fantasticstrike.model.TeamId
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel

/**
 * Exact Kotlin mirror of shared/validation/validators.js marker codec.
 * Format: FS1|<ROOM_CODE>|<MARKER_ID>|<TEAM_CODE>|<CHECKSUM4>
 */
object MarkerCodec {
    private const val PROTOCOL = "FS1"
    private val ROOM_CODE_REGEX = Regex("^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$")
    private val MARKER_ID_REGEX = Regex("^M[1-6]-[A-F0-9]{4}$")

    fun computeChecksum(basePayload: String): String {
        var hash = 0x811c9dc5.toInt()
        for (ch in basePayload) {
            hash = hash xor ch.code
            hash *= 0x01000193
        }
        return (hash and 0xFFFF).toString(16).uppercase().padStart(4, '0')
    }

    fun buildPayload(roomCode: String, markerId: String, teamId: TeamId): String {
        val base = "$PROTOCOL|${roomCode.uppercase()}|${markerId.uppercase()}|${teamId.code}"
        val checksum = computeChecksum(base)
        return "$base|$checksum"
    }

    fun parseAndVerify(raw: String?): ParsedMarker {
        if (raw.isNullOrBlank()) return ParsedMarker(false, reason = "empty")
        val trimmed = raw.trim().uppercase()
        val parts = trimmed.split("|")
        if (parts.size != 5) return ParsedMarker(false, reason = "bad_format")

        val protocol = parts[0]
        val roomCode = parts[1]
        val markerId = parts[2]
        val teamCode = parts[3]
        val checksum = parts[4]

        if (protocol != PROTOCOL) return ParsedMarker(false, reason = "bad_protocol")
        if (!ROOM_CODE_REGEX.matches(roomCode)) return ParsedMarker(false, reason = "bad_room_code")
        if (!MARKER_ID_REGEX.matches(markerId)) return ParsedMarker(false, reason = "bad_marker_id")
        val teamId = TeamId.fromCode(teamCode) ?: return ParsedMarker(false, reason = "bad_team_code")

        val base = "$protocol|$roomCode|$markerId|$teamCode"
        val expected = computeChecksum(base)
        if (checksum != expected) return ParsedMarker(false, reason = "bad_checksum")

        return ParsedMarker(
            valid = true,
            roomCode = roomCode,
            markerId = markerId,
            teamId = teamId,
            payload = trimmed
        )
    }

    fun generateQrBitmap(payload: String, sizePx: Int = 512): Bitmap {
        // Level M + margin 4 gives bigger, crisper modules at longer camera distance
        val hints = mapOf(
            EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.M,
            EncodeHintType.MARGIN to 4
        )
        val matrix = QRCodeWriter().encode(payload, BarcodeFormat.QR_CODE, sizePx, sizePx, hints)
        val pixels = IntArray(sizePx * sizePx)
        for (y in 0 until sizePx) {
            val offset = y * sizePx
            for (x in 0 until sizePx) {
                pixels[offset + x] = if (matrix.get(x, y)) Color.BLACK else Color.WHITE
            }
        }
        return Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888).apply {
            setPixels(pixels, 0, sizePx, 0, 0, sizePx, sizePx)
        }
    }
}
