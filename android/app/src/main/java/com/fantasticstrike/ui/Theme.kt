package com.fantasticstrike.ui

import androidx.compose.foundation.shape.CutCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

object FsColors {
    val Void = Color(0xFF06090F)
    val Carbon = Color(0xFF0E141E)
    val CarbonGlass = Color(0xB80A101A)
    val CarbonHeavy = Color(0xE00A101A)
    val Cyan = Color(0xFF00F5FF)
    val Flare = Color(0xFFFF4D2D)
    val Lime = Color(0xFFB8FF00)
    val Amber = Color(0xFFFFB800)
    val Steel = Color(0xFF283448)
    val TextMain = Color(0xFFF3F7FC)
    val TextMuted = Color(0xFF8394AB)
}

object FsShapes {
    val Plate = CutCornerShape(topStart = 12.dp, bottomEnd = 12.dp)
    val PlateSmall = CutCornerShape(topStart = 8.dp, bottomEnd = 8.dp)
    val PlateLarge = CutCornerShape(topStart = 18.dp, bottomEnd = 18.dp)
}

private val FsColorScheme = darkColorScheme(
    primary = FsColors.Cyan,
    secondary = FsColors.Flare,
    tertiary = FsColors.Lime,
    background = FsColors.Void,
    surface = FsColors.Carbon,
    onPrimary = Color(0xFF06090F),
    onSecondary = Color.White,
    onBackground = FsColors.TextMain,
    onSurface = FsColors.TextMain,
    error = FsColors.Flare
)

@Composable
fun FantasticStrikeTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = FsColorScheme,
        content = content
    )
}
