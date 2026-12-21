package com.fantasticstrike.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object FsColors {
    val BgDeep = Color(0xFF040714)
    val Panel = Color(0xCC0A1228)
    val PanelSolid = Color(0xFF0D1733)
    val Cyan = Color(0xFF00E5FF)
    val Magenta = Color(0xFFFF3B9A)
    val Purple = Color(0xFFB84DFF)
    val Mint = Color(0xFF28FFA8)
    val Amber = Color(0xFFFFC845)
    val Danger = Color(0xFFFF3B6B)
    val TextMain = Color(0xFFF4F8FF)
    val TextMuted = Color(0xFF8EA6CC)
}

private val FsColorScheme = darkColorScheme(
    primary = FsColors.Cyan,
    secondary = FsColors.Magenta,
    tertiary = FsColors.Mint,
    background = FsColors.BgDeep,
    surface = FsColors.PanelSolid,
    onPrimary = Color(0xFF040714),
    onSecondary = Color.White,
    onBackground = FsColors.TextMain,
    onSurface = FsColors.TextMain,
    error = FsColors.Danger
)

@Composable
fun FantasticStrikeTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = FsColorScheme,
        content = content
    )
}
