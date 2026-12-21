package com.fantasticstrike.ui

import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import com.fantasticstrike.model.SoloDrone
import com.fantasticstrike.model.WeaponId
import kotlin.math.cos
import kotlin.math.sin

/**
 * Custom vector renderer for original tactical sci-fi blasters,
 * floating combat drones, tactical corner brackets, and plasma VFX.
 */
object BlasterCanvas {

    fun DrawScope.drawCornerBracket(
        left: Float,
        top: Float,
        width: Float,
        height: Float,
        color: Color,
        strokeWidth: Float = 5f
    ) {
        val seg = minOf(width, height) * 0.24f
        val r = left + width
        val b = top + height

        // Top-left
        drawLine(color, Offset(left, top), Offset(left + seg, top), strokeWidth)
        drawLine(color, Offset(left, top), Offset(left, top + seg), strokeWidth)
        // Top-right
        drawLine(color, Offset(r, top), Offset(r - seg, top), strokeWidth)
        drawLine(color, Offset(r, top), Offset(r, top + seg), strokeWidth)
        // Bottom-left
        drawLine(color, Offset(left, b), Offset(left + seg, b), strokeWidth)
        drawLine(color, Offset(left, b), Offset(left, b - seg), strokeWidth)
        // Bottom-right
        drawLine(color, Offset(r, b), Offset(r - seg, b), strokeWidth)
        drawLine(color, Offset(r, b), Offset(r, b - seg), strokeWidth)
    }

    fun DrawScope.drawDrone(
        drone: SoloDrone,
        sxNorm: Float,
        syNorm: Float,
        sizeNorm: Float,
        timeSec: Float
    ) {
        val cx = sxNorm * size.width
        val cy = syNorm * size.height
        val radius = sizeNorm * size.width * 0.42f
        val mainColor = when {
            drone.stunRemaining > 0f -> FsColors.Cyan
            drone.isBoss -> FsColors.Flare
            else -> FsColors.Amber
        }

        // Telegraph danger ring while charging attack
        if (drone.attackCharge > 0.08f && drone.stunRemaining <= 0f) {
            drawArc(
                color = FsColors.Flare.copy(alpha = 0.4f + drone.attackCharge * 0.55f),
                startAngle = -90f,
                sweepAngle = drone.attackCharge * 360f,
                useCenter = false,
                topLeft = Offset(cx - radius * 1.25f, cy - radius * 1.25f),
                size = Size(radius * 2.5f, radius * 2.5f),
                style = Stroke(width = 7f)
            )
        }

        // Rotating outer stabilizer ring
        val angle = timeSec * (if (drone.isBoss) 1.5f else 2.6f) + drone.bobPhase
        for (i in 0 until 4) {
            val a = angle + i * (Math.PI.toFloat() * 0.5f)
            val wx = cx + cos(a) * radius * 0.96f
            val wy = cy + sin(a) * radius * 0.54f
            drawCircle(Color(0xFF101826), radius = radius * 0.24f, center = Offset(wx, wy))
            drawCircle(mainColor, radius = radius * 0.24f, center = Offset(wx, wy), style = Stroke(3f))
            drawCircle(mainColor.copy(alpha = 0.7f), radius = radius * 0.09f, center = Offset(wx, wy))
        }

        // Armored core body
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFF283448), Color(0xFF0A0F18)),
                center = Offset(cx - radius * 0.15f, cy - radius * 0.15f),
                radius = radius * 0.75f
            ),
            radius = radius * 0.62f,
            center = Offset(cx, cy)
        )
        drawCircle(mainColor, radius = radius * 0.62f, center = Offset(cx, cy), style = Stroke(4f))

        // Glowing central optic eye
        drawCircle(mainColor.copy(alpha = 0.35f), radius = radius * 0.34f, center = Offset(cx, cy))
        drawCircle(Color.White, radius = radius * 0.16f, center = Offset(cx, cy))

        // Compact floating HP bar above drone
        val barW = radius * 1.5f
        val barH = 10f
        val ratio = (drone.hp.toFloat() / drone.maxHp.toFloat()).coerceIn(0f, 1f)
        drawRoundRect(
            color = Color(0xAA06090F),
            topLeft = Offset(cx - barW * 0.5f, cy - radius * 1.05f),
            size = Size(barW, barH),
            cornerRadius = CornerRadius(4f, 4f)
        )
        drawRoundRect(
            color = mainColor,
            topLeft = Offset(cx - barW * 0.5f + 2f, cy - radius * 1.05f + 2f),
            size = Size((barW - 4f) * ratio, barH - 4f),
            cornerRadius = CornerRadius(3f, 3f)
        )
    }

    fun DrawScope.drawWeaponBlaster(
        weapon: WeaponId,
        recoilPx: Float,
        heatRatio: Float,
        isLocked: Boolean
    ) {
        val accent = if (isLocked) FsColors.Flare else Color(weapon.boltColorHex)
        val cx = size.width * 0.5f
        val baseY = size.height + recoilPx

        val bodyBrush = Brush.verticalGradient(
            colors = listOf(Color(0xFF1F2B3E), Color(0xFF0B1018)),
            startY = baseY - 260f,
            endY = baseY
        )

        when (weapon) {
            WeaponId.PULSE_9 -> {
                val frame = Path().apply {
                    moveTo(cx - 86f, baseY)
                    lineTo(cx - 46f, baseY - 178f)
                    lineTo(cx - 24f, baseY - 224f)
                    lineTo(cx + 24f, baseY - 224f)
                    lineTo(cx + 46f, baseY - 178f)
                    lineTo(cx + 86f, baseY)
                    close()
                }
                drawPath(frame, brush = bodyBrush)
                drawPath(frame, color = accent.copy(alpha = 0.85f), style = Stroke(4f))

                // Glowing plasma barrel rail
                drawRoundRect(
                    color = accent,
                    topLeft = Offset(cx - 9f, baseY - 214f),
                    size = Size(18f, 108f),
                    cornerRadius = CornerRadius(6f, 6f)
                )
                drawRoundRect(
                    color = Color.White,
                    topLeft = Offset(cx - 3f, baseY - 208f),
                    size = Size(6f, 96f),
                    cornerRadius = CornerRadius(3f, 3f)
                )
            }

            WeaponId.VOLT_X -> {
                val body = Path().apply {
                    moveTo(cx - 104f, baseY)
                    lineTo(cx - 64f, baseY - 170f)
                    lineTo(cx - 32f, baseY - 216f)
                    lineTo(cx + 32f, baseY - 216f)
                    lineTo(cx + 64f, baseY - 170f)
                    lineTo(cx + 104f, baseY)
                    close()
                }
                drawPath(body, brush = bodyBrush)
                drawPath(body, color = accent.copy(alpha = 0.9f), style = Stroke(4f))

                // Twin rapid-fire arc rails
                drawRoundRect(accent, Offset(cx - 22f, baseY - 208f), Size(10f, 118f), CornerRadius(4f, 4f))
                drawRoundRect(accent, Offset(cx + 12f, baseY - 208f), Size(10f, 118f), CornerRadius(4f, 4f))
                drawRoundRect(Color.White, Offset(cx - 19f, baseY - 202f), Size(4f, 100f), CornerRadius(2f, 2f))
                drawRoundRect(Color.White, Offset(cx + 15f, baseY - 202f), Size(4f, 100f), CornerRadius(2f, 2f))
            }

            WeaponId.RAIL_7 -> {
                val chassis = Path().apply {
                    moveTo(cx - 98f, baseY)
                    lineTo(cx - 52f, baseY - 195f)
                    lineTo(cx - 18f, baseY - 258f)
                    lineTo(cx + 18f, baseY - 258f)
                    lineTo(cx + 52f, baseY - 195f)
                    lineTo(cx + 98f, baseY)
                    close()
                }
                drawPath(chassis, brush = bodyBrush)
                drawPath(chassis, color = accent, style = Stroke(4.5f))

                // Magnetic accelerator coils
                for (i in 0 until 4) {
                    val cy = baseY - 240f + i * 26f
                    drawLine(accent, Offset(cx - 20f - i * 4f, cy), Offset(cx + 20f + i * 4f, cy), strokeWidth = 5f)
                }
                drawCircle(accent, radius = 14f, center = Offset(cx, baseY - 122f), style = Stroke(4f))
                drawCircle(Color.White, radius = 6f, center = Offset(cx, baseY - 122f))
            }
        }

        // Integrated heat strip across weapon collar
        val hBarW = 84f
        val hTop = baseY - 76f
        drawRoundRect(Color(0xAA06090F), Offset(cx - hBarW * 0.5f, hTop), Size(hBarW, 8f), CornerRadius(4f, 4f))
        val hColor = when {
            heatRatio > 0.78f -> FsColors.Flare
            heatRatio > 0.45f -> FsColors.Amber
            else -> accent
        }
        drawRoundRect(
            hColor,
            Offset(cx - hBarW * 0.5f + 1f, hTop + 1f),
            Size((hBarW - 2f) * heatRatio.coerceIn(0f, 1f), 6f),
            CornerRadius(3f, 3f)
        )
    }

    fun DrawScope.drawLaserShot(
        weapon: WeaponId,
        targetXNorm: Float,
        targetYNorm: Float,
        progress: Float, // 0..1
        recoilPx: Float
    ) {
        val color = Color(weapon.boltColorHex)
        val cx = size.width * 0.5f
        val start = Offset(cx, size.height - (if (weapon == WeaponId.RAIL_7) 252f else 216f) + recoilPx)
        val end = Offset(targetXNorm * size.width, targetYNorm * size.height)
        val alpha = (1f - progress).coerceIn(0f, 1f)

        // Outer neon plasma beam
        drawLine(color.copy(alpha = alpha * 0.7f), start, end, strokeWidth = (if (weapon == WeaponId.RAIL_7) 30f else 18f) * alpha + 4f)
        // Bright white core
        drawLine(Color.White.copy(alpha = alpha), start, end, strokeWidth = 7f * alpha + 2f)
        // Muzzle flare burst
        drawCircle(color.copy(alpha = alpha * 0.8f), radius = 44f * (0.4f + progress * 0.8f), center = start)
        drawCircle(Color.White.copy(alpha = alpha), radius = 16f * alpha, center = start)
        // Impact shock ring
        drawCircle(color.copy(alpha = alpha * 0.9f), radius = 20f + progress * 72f, center = end, style = Stroke(width = 6f * alpha + 1f))
    }
}
