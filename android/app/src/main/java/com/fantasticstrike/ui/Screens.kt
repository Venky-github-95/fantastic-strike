package com.fantasticstrike.ui

import android.graphics.Bitmap
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.fantasticstrike.model.*
import com.fantasticstrike.ui.BlasterCanvas.drawCornerBracket
import com.fantasticstrike.ui.BlasterCanvas.drawDrone
import com.fantasticstrike.ui.BlasterCanvas.drawLaserShot
import com.fantasticstrike.ui.BlasterCanvas.drawWeaponBlaster
import com.fantasticstrike.vision.MarkerCodec

@Composable
fun SafetyGateScreen(
    hasCameraPermission: Boolean,
    capabilities: DeviceCapabilities,
    onGrantCamera: () -> Unit,
    onContinue: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(FsColors.Void, Color(0xFF0E1726))))
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(22.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Column {
            Spacer(Modifier.height(12.dp))
            Text(
                "FANTASTIC",
                fontSize = 34.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 3.sp,
                color = FsColors.TextMain,
                lineHeight = 34.sp
            )
            Text(
                "STRIKE",
                fontSize = 46.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 6.sp,
                color = FsColors.Cyan,
                lineHeight = 46.sp
            )
            Spacer(Modifier.height(6.dp))
            Box(
                modifier = Modifier
                    .background(FsColors.Flare, FsShapes.PlateSmall)
                    .padding(horizontal = 10.dp, vertical = 3.dp)
            ) {
                Text(
                    "REAL-WORLD AR LASER TAG",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 1.5.sp,
                    color = Color.White
                )
            }
        }

        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(FsColors.Carbon, FsShapes.Plate)
                    .border(1.dp, FsColors.Steel, FsShapes.Plate)
                    .padding(16.dp)
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("FIELD SAFETY BRIEF", fontSize = 12.sp, fontWeight = FontWeight.Black, color = FsColors.Amber, letterSpacing = 1.4.sp)
                    SafetyLine("Play ONLY in a private, clear indoor or enclosed yard area.")
                    SafetyLine("Stay STATIONARY during rounds — pivot in place to aim.")
                    SafetyLine("NEVER play on roads, stairs, crowds, or near glass.")
                    SafetyLine("100% LOCAL camera processing. Zero video uploaded. Zero biometrics.")
                }
            }

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(FsColors.Carbon, FsShapes.PlateSmall)
                    .border(1.dp, FsColors.Steel, FsShapes.PlateSmall)
                    .padding(14.dp)
            ) {
                Column {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        StatusChip("CAM", if (capabilities.hasCamera) "OK" else "NO", capabilities.hasCamera)
                        StatusChip("GYRO", if (capabilities.hasGyroscope) "OK" else "NO", capabilities.hasGyroscope)
                        StatusChip("DEPTH", if (capabilities.depthSupported) "ON" else "OFF", capabilities.depthSupported)
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "ARCore: ${capabilities.arCoreStatus}  •  Optical fallback ready",
                        fontSize = 10.sp,
                        color = FsColors.TextMuted
                    )
                }
            }
        }

        Column {
            Button(
                onClick = if (hasCameraPermission) onContinue else onGrantCamera,
                shape = FsShapes.Plate,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(58.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = if (hasCameraPermission) FsColors.Lime else FsColors.Cyan
                )
            ) {
                Text(
                    if (hasCameraPermission) "ENGAGE ARENA" else "ALLOW CAMERA ACCESS",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 1.5.sp,
                    color = FsColors.Void
                )
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}

@Composable
private fun SafetyLine(text: String) {
    Row(verticalAlignment = Alignment.Top) {
        Text("▸ ", color = FsColors.Cyan, fontSize = 12.sp, fontWeight = FontWeight.Black)
        Text(text, color = FsColors.TextMain, fontSize = 12.sp, lineHeight = 17.sp)
    }
}

@Composable
private fun StatusChip(label: String, state: String, ok: Boolean) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(
            Modifier
                .size(7.dp)
                .clip(CircleShape)
                .background(if (ok) FsColors.Lime else FsColors.Amber)
        )
        Spacer(Modifier.width(5.dp))
        Text("$label: $state", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = FsColors.TextMain)
    }
}

/**
 * Live Rear-Camera Main Menu — looks like a real AR party shooter the instant it opens!
 */
@Composable
fun MainMenuScreen(
    previewViewFactory: (PreviewView) -> Unit,
    connected: Boolean,
    connectionLabel: String,
    playerName: String,
    weapon: WeaponId,
    trackingMode: TrackingMode,
    onStartSoloDrones: () -> Unit,
    onStartFreeForAll: () -> Unit,
    onStartTeamBattle: () -> Unit,
    onOpenLoadout: () -> Unit,
    onOpenJoin: () -> Unit,
    onOpenSettings: () -> Unit
) {
    Box(modifier = Modifier.fillMaxSize()) {
        // Real room camera preview live behind the tactical menu
        AndroidView(
            factory = { ctx ->
                PreviewView(ctx).apply {
                    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                    scaleType = PreviewView.ScaleType.FILL_CENTER
                    previewViewFactory(this)
                }
            },
            modifier = Modifier.fillMaxSize()
        )

        // Subtle optical dark gradient scrim so typography pops razor-sharp
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color(0xB806090F),
                            Color(0x6606090F),
                            Color(0xD906090F)
                        )
                    )
                )
        )

        // Subtle viewfinder corner ticks
        Canvas(modifier = Modifier.fillMaxSize().padding(18.dp)) {
            drawCornerBracket(0f, 40f, size.width, size.height - 80f, FsColors.Cyan.copy(alpha = 0.25f), 3f)
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top tactical strip
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier
                        .background(FsColors.CarbonGlass, FsShapes.PlateSmall)
                        .border(1.dp, if (connected) FsColors.Lime else FsColors.Amber, FsShapes.PlateSmall)
                        .padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        Modifier
                            .size(8.dp)
                            .clip(CircleShape)
                            .background(if (connected) FsColors.Lime else FsColors.Amber)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(
                        connectionLabel,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Black,
                        color = if (connected) FsColors.Lime else FsColors.Amber,
                        letterSpacing = 1.sp
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(
                        modifier = Modifier
                            .background(FsColors.CarbonGlass, FsShapes.PlateSmall)
                            .border(1.dp, FsColors.Cyan.copy(alpha = 0.5f), FsShapes.PlateSmall)
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    ) {
                        Text(
                            trackingMode.shortLabel,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Black,
                            color = FsColors.Cyan
                        )
                    }
                    Box(
                        modifier = Modifier
                            .background(FsColors.CarbonGlass, FsShapes.PlateSmall)
                            .border(1.dp, FsColors.Steel, FsShapes.PlateSmall)
                            .padding(horizontal = 10.dp, vertical = 6.dp)
                    ) {
                        Text(
                            playerName.uppercase(),
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Black,
                            color = FsColors.TextMain
                        )
                    }
                }
            }

            // Hero wordmark centered over live camera
            Column(horizontalAlignment = Alignment.Start) {
                Text(
                    "FANTASTIC",
                    fontSize = 36.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 3.sp,
                    color = Color.White,
                    lineHeight = 36.sp
                )
                Text(
                    "STRIKE",
                    fontSize = 52.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 6.sp,
                    color = FsColors.Cyan,
                    lineHeight = 48.sp
                )
                Text(
                    "ARMED: ${weapon.displayName}  •  ${weapon.roleLabel}",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(weapon.boltColorHex),
                    letterSpacing = 1.2.sp
                )
            }

            // Tactical mode selector stack
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                ModePlate(
                    title = "SOLO DRONES",
                    subtitle = "1 PHONE • 360° ROOM INVASION",
                    badge = "PLAY NOW",
                    accent = FsColors.Lime,
                    onClick = onStartSoloDrones
                )

                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    CompactModePlate(
                        modifier = Modifier.weight(1f),
                        title = "FREE FOR ALL",
                        subtitle = "2–4 PLAYERS",
                        accent = FsColors.Cyan,
                        onClick = onStartFreeForAll
                    )
                    CompactModePlate(
                        modifier = Modifier.weight(1f),
                        title = "TEAM BATTLE",
                        subtitle = "3v3 SQUADS",
                        accent = FsColors.Flare,
                        onClick = onStartTeamBattle
                    )
                }

                Spacer(Modifier.height(2.dp))

                // Bottom utility bar
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    UtilityBtn("LOADOUT", Modifier.weight(1f), FsColors.Cyan, onOpenLoadout)
                    UtilityBtn("JOIN CODE", Modifier.weight(1f), FsColors.Lime, onOpenJoin)
                    UtilityBtn("SETTINGS", Modifier.weight(1f), FsColors.TextMain, onOpenSettings)
                }
            }
        }
    }
}

@Composable
private fun ModePlate(
    title: String,
    subtitle: String,
    badge: String,
    accent: Color,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(FsShapes.PlateLarge)
            .background(FsColors.CarbonHeavy)
            .border(2.dp, accent, FsShapes.PlateLarge)
            .clickable(onClick = onClick)
            .padding(horizontal = 20.dp, vertical = 18.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column {
            Text(title, fontSize = 22.sp, fontWeight = FontWeight.Black, color = Color.White, letterSpacing = 1.5.sp)
            Text(subtitle, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = FsColors.TextMuted, letterSpacing = 1.sp)
        }
        Box(
            modifier = Modifier
                .background(accent, FsShapes.PlateSmall)
                .padding(horizontal = 12.dp, vertical = 6.dp)
        ) {
            Text(badge, fontSize = 11.sp, fontWeight = FontWeight.Black, color = FsColors.Void)
        }
    }
}

@Composable
private fun CompactModePlate(
    modifier: Modifier = Modifier,
    title: String,
    subtitle: String,
    accent: Color,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .clip(FsShapes.Plate)
            .background(FsColors.CarbonHeavy)
            .border(1.5.dp, accent, FsShapes.Plate)
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 16.dp)
    ) {
        Text(title, fontSize = 15.sp, fontWeight = FontWeight.Black, color = Color.White, letterSpacing = 0.8.sp)
        Spacer(Modifier.height(2.dp))
        Text(subtitle, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = accent, letterSpacing = 1.sp)
    }
}

@Composable
private fun UtilityBtn(label: String, modifier: Modifier, color: Color, onClick: () -> Unit) {
    Box(
        modifier = modifier
            .clip(FsShapes.PlateSmall)
            .background(FsColors.CarbonGlass)
            .border(1.dp, FsColors.Steel, FsShapes.PlateSmall)
            .clickable(onClick = onClick)
            .padding(vertical = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Black, color = color, letterSpacing = 1.sp)
    }
}

@Composable
fun LoadoutScreen(
    selectedWeapon: WeaponId,
    onSelect: (WeaponId) -> Unit,
    onBack: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.Void)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(20.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("ARMORY", fontSize = 26.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan, letterSpacing = 3.sp)
            UtilityBtn("BACK", Modifier.width(84.dp), FsColors.TextMain, onBack)
        }

        // Live preview canvas of selected blaster
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(170.dp)
                .background(FsColors.Carbon, FsShapes.PlateLarge)
                .border(1.5.dp, Color(selectedWeapon.boltColorHex), FsShapes.PlateLarge)
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                drawWeaponBlaster(selectedWeapon, recoilPx = -24f, heatRatio = 0.35f, isLocked = false)
            }
            Text(
                selectedWeapon.displayName,
                fontSize = 14.sp,
                fontWeight = FontWeight.Black,
                color = Color(selectedWeapon.boltColorHex),
                modifier = Modifier.align(Alignment.TopStart).padding(14.dp)
            )
        }

        WeaponId.entries.forEach { w ->
            val accent = Color(w.boltColorHex)
            val isSel = w == selectedWeapon
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(FsShapes.Plate)
                    .background(if (isSel) Color(0xFF132033) else FsColors.Carbon)
                    .border(if (isSel) 2.dp else 1.dp, if (isSel) accent else FsColors.Steel, FsShapes.Plate)
                    .clickable { onSelect(w) }
                    .padding(14.dp)
            ) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(w.displayName, fontWeight = FontWeight.Black, fontSize = 18.sp, color = Color.White)
                    Text(
                        if (isSel) "EQUIPPED" else "EQUIP",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Black,
                        color = accent
                    )
                }
                Text(w.roleLabel, fontSize = 11.sp, color = FsColors.TextMuted)
                Spacer(Modifier.height(8.dp))
                StatBar("DMG", w.damage / 60f, accent)
                StatBar("ROF", (700f - w.fireRateMs) / 600f, accent)
                StatBar("CELL", w.maxAmmo / 24f, accent)
            }
        }
    }
}

@Composable
private fun StatBar(label: String, ratio: Float, color: Color) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(label, fontSize = 10.sp, fontWeight = FontWeight.Black, color = FsColors.TextMuted, modifier = Modifier.width(42.dp))
        Box(
            modifier = Modifier
                .weight(1f)
                .height(6.dp)
                .background(Color(0xFF1D2636))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(ratio.coerceIn(0.1f, 1f))
                    .fillMaxHeight()
                    .background(color)
            )
        }
    }
}

@Composable
fun SettingsScreen(
    playerName: String,
    serverUrl: String,
    connected: Boolean,
    trackingMode: TrackingMode,
    soundEnabled: Boolean,
    hapticsEnabled: Boolean,
    capabilities: DeviceCapabilities,
    onNameChange: (String) -> Unit,
    onServerUrlChange: (String) -> Unit,
    onConnect: () -> Unit,
    onTrackingModeChange: (TrackingMode) -> Unit,
    onSoundToggle: (Boolean) -> Unit,
    onHapticsToggle: (Boolean) -> Unit,
    onOpenTestMarkers: () -> Unit,
    onBack: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.Void)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(20.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("SYSTEM", fontSize = 26.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan, letterSpacing = 3.sp)
            UtilityBtn("DONE", Modifier.width(84.dp), FsColors.Lime, onBack)
        }

        OutlinedTextField(
            value = playerName,
            onValueChange = { if (it.length <= 16) onNameChange(it) },
            label = { Text("CALLSIGN") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )

        // Tracking mode selector
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(FsColors.Carbon, FsShapes.Plate)
                .border(1.dp, FsColors.Steel, FsShapes.Plate)
                .padding(14.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("TARGET DETECTION MODE", fontSize = 11.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan)
                TrackingMode.entries.forEach { tm ->
                    val sel = tm == trackingMode
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(FsShapes.PlateSmall)
                            .background(if (sel) Color(0xFF132538) else Color.Transparent)
                            .border(1.dp, if (sel) FsColors.Cyan else FsColors.Steel, FsShapes.PlateSmall)
                            .clickable { onTrackingModeChange(tm) }
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(tm.label, fontSize = 12.sp, fontWeight = FontWeight.Black, color = Color.White)
                            Text(
                                if (tm == TrackingMode.DIRECT_PERSON)
                                    "Aim straight at a friend in your room — no paper needed!"
                                else
                                    "Strict signed QR cards for 3v3 team-protected matches.",
                                fontSize = 10.sp,
                                color = FsColors.TextMuted
                            )
                        }
                        if (sel) Text("ACTIVE", fontSize = 10.sp, fontWeight = FontWeight.Black, color = FsColors.Lime)
                    }
                }
            }
        }

        // Audio / Haptics
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("AUDIO EFFECTS", fontWeight = FontWeight.Bold, color = Color.White)
            Switch(checked = soundEnabled, onCheckedChange = onSoundToggle)
        }
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("HAPTIC FEEDBACK", fontWeight = FontWeight.Bold, color = Color.White)
            Switch(checked = hapticsEnabled, onCheckedChange = onHapticsToggle)
        }

        // Server config
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = serverUrl,
                onValueChange = onServerUrlChange,
                label = { Text("SERVER URL") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = onConnect,
                shape = FsShapes.PlateSmall,
                colors = ButtonDefaults.buttonColors(containerColor = if (connected) FsColors.Lime else FsColors.Cyan),
                modifier = Modifier.height(54.dp)
            ) {
                Text(if (connected) "OK" else "LINK", fontWeight = FontWeight.Black, color = FsColors.Void)
            }
        }

        OutlinedButton(onClick = onOpenTestMarkers, modifier = Modifier.fillMaxWidth()) {
            Text("OPTIONAL: TEST QR MARKER CARDS", color = FsColors.TextMuted, fontSize = 12.sp)
        }

        Text(
            "Device: ARCore=${capabilities.arCoreStatus} • Depth=${if (capabilities.depthSupported) "YES" else "NO"} • Gyro=${if (capabilities.hasGyroscope) "YES" else "NO"}",
            fontSize = 10.sp,
            color = FsColors.TextMuted
        )
    }
}

@Composable
fun JoinRoomScreen(
    errorText: String?,
    onJoin: (String) -> Unit,
    onBack: () -> Unit
) {
    var code by remember { mutableStateOf("") }
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.Void)
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("ENTER SQUAD CODE", fontSize = 26.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan, letterSpacing = 2.sp)
        Spacer(Modifier.height(14.dp))
        OutlinedTextField(
            value = code,
            onValueChange = { code = it.uppercase().filter { ch -> ch.isLetterOrDigit() }.take(6) },
            label = { Text("6-CHAR CODE") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        if (!errorText.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(errorText, color = FsColors.Flare, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(16.dp))
        Button(
            onClick = { onJoin(code) },
            enabled = code.length == 6,
            shape = FsShapes.Plate,
            modifier = Modifier.fillMaxWidth().height(54.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FsColors.Lime)
        ) {
            Text("JOIN MATCH", fontWeight = FontWeight.Black, color = FsColors.Void)
        }
        Spacer(Modifier.height(10.dp))
        OutlinedButton(onClick = onBack, modifier = Modifier.fillMaxWidth()) { Text("BACK") }
    }
}

@Composable
fun LobbyScreen(
    room: RoomState,
    localPlayerId: String?,
    trackingMode: TrackingMode,
    errorText: String?,
    onSelectTeam: (TeamId) -> Unit,
    onToggleReady: (Boolean) -> Unit,
    onShowMyMarker: () -> Unit,
    onStartMatch: () -> Unit,
    onLeave: () -> Unit
) {
    val me = room.players.firstOrNull { it.id == localPlayerId }
    val isHost = room.hostId == localPlayerId

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.Void)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(20.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("MATCH CODE", fontSize = 11.sp, color = FsColors.TextMuted, letterSpacing = 2.sp)
        Text(room.code, fontSize = 42.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan, letterSpacing = 8.sp)
        Text("${room.mode.label} • ${trackingMode.shortLabel}", fontSize = 11.sp, fontWeight = FontWeight.Black, color = FsColors.Flare)
        Spacer(Modifier.height(14.dp))

        if (room.mode == GameMode.TEAMS) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = { onSelectTeam(TeamId.TEAM_A) },
                    shape = FsShapes.PlateSmall,
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = if (me?.teamId == TeamId.TEAM_A) FsColors.Cyan else FsColors.Carbon)
                ) {
                    Text("CYAN SQUAD", fontWeight = FontWeight.Black, color = if (me?.teamId == TeamId.TEAM_A) FsColors.Void else FsColors.Cyan)
                }
                Button(
                    onClick = { onSelectTeam(TeamId.TEAM_B) },
                    shape = FsShapes.PlateSmall,
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(containerColor = if (me?.teamId == TeamId.TEAM_B) FsColors.Flare else FsColors.Carbon)
                ) {
                    Text("FLARE SQUAD", fontWeight = FontWeight.Black, color = Color.White)
                }
            }
            Spacer(Modifier.height(12.dp))
        }

        room.players.forEach { p ->
            val tc = when (p.teamId) {
                TeamId.TEAM_A -> FsColors.Cyan
                TeamId.TEAM_B -> FsColors.Flare
                TeamId.FFA -> FsColors.Lime
            }
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp)
                    .background(FsColors.Carbon, FsShapes.PlateSmall)
                    .border(1.dp, tc.copy(alpha = 0.65f), FsShapes.PlateSmall)
                    .padding(14.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        "${p.name}${if (p.isHost) " ★" else ""}${if (p.id == localPlayerId) " (YOU)" else ""}",
                        fontWeight = FontWeight.Black,
                        color = Color.White
                    )
                    Text(p.teamId.label, fontSize = 11.sp, color = tc, fontWeight = FontWeight.Bold)
                }
                Text(
                    if (!p.connected) "OFF" else if (p.isHost || p.ready) "READY" else "WAIT",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    color = if (p.isHost || p.ready) FsColors.Lime else FsColors.Amber
                )
            }
        }

        if (!errorText.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(errorText, color = FsColors.Flare, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }

        Spacer(Modifier.height(16.dp))
        if (trackingMode == TrackingMode.QR_MARKER) {
            OutlinedButton(onClick = onShowMyMarker, modifier = Modifier.fillMaxWidth()) {
                Text("SHOW MY QR MARKER", color = FsColors.Cyan, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(8.dp))
        }
        Button(
            onClick = { if (isHost) onStartMatch() else onToggleReady(!(me?.ready ?: false)) },
            shape = FsShapes.Plate,
            modifier = Modifier.fillMaxWidth().height(54.dp),
            colors = ButtonDefaults.buttonColors(containerColor = if (isHost) FsColors.Lime else FsColors.Cyan)
        ) {
            Text(
                if (isHost) "START MATCH" else if (me?.ready == true) "CANCEL READY" else "READY UP",
                fontWeight = FontWeight.Black,
                color = FsColors.Void
            )
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(onClick = onLeave, modifier = Modifier.fillMaxWidth()) {
            Text("LEAVE", color = FsColors.Flare)
        }
    }
}

@Composable
fun MarkerStudioScreen(
    roomCode: String,
    customPayload: String? = null,
    customTitle: String? = null,
    onBack: () -> Unit
) {
    val samples = remember(roomCode, customPayload) {
        if (!customPayload.isNullOrBlank()) {
            listOf(Triple(customTitle ?: "MY MARKER", customPayload, FsColors.Cyan))
        } else {
            listOf(
                Triple("ENEMY CARD (FLARE SQUAD)", MarkerCodec.buildPayload(roomCode, "M2-B202", TeamId.TEAM_B), FsColors.Flare),
                Triple("ALLY CARD (CYAN SQUAD)", MarkerCodec.buildPayload(roomCode, "M3-C303", TeamId.TEAM_A), FsColors.Cyan)
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.Void)
            .statusBarsPadding()
            .padding(18.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("QR MARKERS", fontWeight = FontWeight.Black, fontSize = 20.sp, color = FsColors.Cyan)
            UtilityBtn("BACK", Modifier.width(84.dp), FsColors.TextMain, onBack)
        }
        Spacer(Modifier.height(10.dp))
        samples.forEach { (title, payload, color) ->
            val bitmap: Bitmap = remember(payload) { MarkerCodec.generateQrBitmap(payload, 360) }
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp)
                    .background(FsColors.Carbon, FsShapes.Plate)
                    .border(1.5.dp, color, FsShapes.Plate)
                    .padding(16.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(title, fontWeight = FontWeight.Black, color = color, fontSize = 13.sp)
                Spacer(Modifier.height(8.dp))
                Image(
                    bitmap = bitmap.asImageBitmap(),
                    contentDescription = title,
                    modifier = Modifier.size(210.dp).background(Color.White).padding(8.dp)
                )
            }
        }
    }
}

/**
 * UNIFIED REAL-CAMERA AR COMBAT HUD
 * Powers BOTH:
 * - Solo AR Drone Wave Invasion (360° room-anchored drones via gyro!)
 * - Multiplayer Camera Combat (No-QR Direct Person Lock OR Strict QR Marker Mode!)
 */
@Composable
fun CameraCombatScreen(
    isSoloMode: Boolean,
    trackingMode: TrackingMode,
    previewViewFactory: (PreviewView) -> Unit,
    weapon: WeaponId,
    drones: List<SoloDrone>,
    projectDrone: (SoloDrone) -> Triple<Float, Float, Float>?,
    offscreenDir: Int,
    wave: Int,
    combo: Int,
    timeSec: Float,
    lockState: TargetLockState,
    analysisFps: Int,
    ammo: Int,
    maxAmmo: Int,
    health: Int,
    maxHealth: Int,
    score: Int,
    heatRatio: Float,
    timeRemaining: Float,
    reloading: Boolean,
    aiming: Boolean,
    coolantCdSec: Int,
    flashCdSec: Int,
    laserShotProgress: Float, // -1f = inactive, 0..1 active
    lastShotTargetX: Float,
    lastShotTargetY: Float,
    damagedFlashActive: Boolean,
    empFlashActive: Boolean,
    countdownSec: Int,
    bannerText: String?,
    onToggleAim: () -> Unit,
    onFire: () -> Unit,
    onReload: () -> Unit,
    onCoolant: () -> Unit,
    onFlash: () -> Unit,
    onStop: () -> Unit
) {
    val recoilPx by animateFloatAsState(
        targetValue = if (laserShotProgress in 0f..0.45f) 24f else 0f,
        animationSpec = tween(durationMillis = 70),
        label = "recoil"
    )
    val canFireNow = if (isSoloMode) {
        !reloading && ammo > 0 && heatRatio < 0.99f
    } else if (trackingMode == TrackingMode.DIRECT_PERSON) {
        // Direct No-QR mode: fire anytime weapon ready! (Locks bonus crit when person is in crosshair)
        !reloading && ammo > 0 && heatRatio < 0.99f && countdownSec == 0
    } else {
        lockState.canFire && !reloading && ammo > 0 && countdownSec == 0
    }

    val lockColor = when {
        isSoloMode -> FsColors.Cyan
        lockState.classification == MarkerClassification.ENEMY && lockState.canFire -> FsColors.Flare
        lockState.classification == MarkerClassification.TEAMMATE -> FsColors.Cyan
        lockState.classification == MarkerClassification.UNKNOWN_MARKER -> FsColors.TextMuted
        else -> Color.White.copy(alpha = 0.8f)
    }

    Box(modifier = Modifier.fillMaxSize()) {
        // 1. REAL REAR CAMERA PREVIEW (100% live physical room!)
        AndroidView(
            factory = { ctx ->
                PreviewView(ctx).apply {
                    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                    scaleType = PreviewView.ScaleType.FILL_CENTER
                    previewViewFactory(this)
                }
            },
            modifier = Modifier.fillMaxSize()
        )

        // 2. Tactical AR Canvas Layer (Drones / Person Brackets / QR Brackets / Laser Beam / Blaster)
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val cx = w * 0.5f
            val cy = h * 0.5f

            // Solo floating drones anchored in your real room
            if (isSoloMode) {
                for (d in drones) {
                    val proj = projectDrone(d) ?: continue
                    drawDrone(d, proj.first, proj.second, proj.third, timeSec)
                }
            }

            // Multiplayer person detection bracket (No-QR mode!)
            if (!isSoloMode && trackingMode == TrackingMode.DIRECT_PERSON) {
                lockState.person?.let { p ->
                    val bw = p.widthNorm * w
                    val bh = p.heightNorm * h
                    val left = p.centerXNorm * w - bw * 0.5f
                    val top = p.centerYNorm * h - bh * 0.5f
                    drawCornerBracket(
                        left, top, bw, bh,
                        if (lockState.canFire) FsColors.Flare else FsColors.Cyan,
                        strokeWidth = 6f
                    )
                    // Head critical zone reticle
                    val hx = p.headXNorm * w
                    val hy = p.headYNorm * h
                    drawCircle(
                        color = if (lockState.hitZone == "head") FsColors.Lime else FsColors.Cyan.copy(alpha = 0.5f),
                        radius = p.headRadiusNorm * w,
                        center = Offset(hx, hy),
                        style = Stroke(width = 3f)
                    )
                }
            }

            // Multiplayer QR marker bracket (strict mode)
            if (!isSoloMode && trackingMode == TrackingMode.QR_MARKER) {
                lockState.marker?.let { m ->
                    val bw = (m.widthNorm * w).coerceAtLeast(80f)
                    val bh = (m.heightNorm * h).coerceAtLeast(80f)
                    drawCornerBracket(
                        m.centerXNorm * w - bw * 0.5f,
                        m.centerYNorm * h - bh * 0.5f,
                        bw, bh, lockColor, strokeWidth = 6f
                    )
                }
            }

            // Traveling laser shot + shock ring
            if (laserShotProgress in 0f..1f) {
                drawLaserShot(weapon, lastShotTargetX, lastShotTargetY, laserShotProgress, recoilPx)
            }

            // Center precision crosshair
            val r = if (aiming) 26f else 42f
            val gap = if (aiming) 8f else 15f
            drawLine(lockColor, Offset(cx - r, cy), Offset(cx - gap, cy), strokeWidth = 4f)
            drawLine(lockColor, Offset(cx + gap, cy), Offset(cx + r, cy), strokeWidth = 4f)
            drawLine(lockColor, Offset(cx, cy - r), Offset(cx, cy - gap), strokeWidth = 4f)
            drawLine(lockColor, Offset(cx, cy + gap), Offset(cx, cy + r), strokeWidth = 4f)
            drawCircle(if (lockState.canFire) FsColors.Flare else Color.White, radius = 4f, center = Offset(cx, cy))

            // Sculpted 2D fictional blaster hardware (centered clear of right-hand FIRE button!)
            drawWeaponBlaster(weapon, recoilPx, heatRatio, lockState.canFire)
        }

        // 3. Damage / EMP flash overlays
        if (damagedFlashActive) {
            Box(Modifier.fillMaxSize().border(16.dp, FsColors.Flare.copy(alpha = 0.78f)))
        }
        if (empFlashActive) {
            Box(Modifier.fillMaxSize().background(Color(0xAAFFFFFF)))
        }

        // 4. Top Tactical HUD
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.Top
        ) {
            Column(
                modifier = Modifier
                    .background(FsColors.CarbonGlass, FsShapes.PlateSmall)
                    .border(1.dp, FsColors.Steel, FsShapes.PlateSmall)
                    .padding(horizontal = 12.dp, vertical = 6.dp)
            ) {
                Text(
                    if (isSoloMode) "WAVE $wave • ${drones.size} LEFT" else "${trackingMode.shortLabel} • $analysisFps FPS",
                    fontSize = 10.sp,
                    fontWeight = FontWeight.Black,
                    color = FsColors.Cyan
                )
                Text(
                    "SCORE $score" + if (combo >= 2) "  x$combo" else "",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Black,
                    color = if (combo >= 2) FsColors.Lime else Color.White
                )
                // Compact health bar
                Spacer(Modifier.height(3.dp))
                Box(Modifier.width(110.dp).height(6.dp).background(Color(0xFF1F2838))) {
                    val hpRatio = (health.toFloat() / maxHealth.toFloat()).coerceIn(0f, 1f)
                    Box(
                        Modifier
                            .fillMaxWidth(hpRatio)
                            .fillMaxHeight()
                            .background(if (hpRatio < 0.3f) FsColors.Flare else FsColors.Lime)
                    )
                }
            }

            if (!isSoloMode) {
                val secs = timeRemaining.toInt().coerceAtLeast(0)
                Box(
                    modifier = Modifier
                        .background(FsColors.CarbonGlass, FsShapes.PlateSmall)
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Text("%02d:%02d".format(secs / 60, secs % 60), fontWeight = FontWeight.Black, fontSize = 16.sp, color = Color.White)
                }
            }

            Box(
                modifier = Modifier
                    .clip(FsShapes.PlateSmall)
                    .background(FsColors.Flare)
                    .clickable(onClick = onStop)
                    .padding(horizontal = 14.dp, vertical = 9.dp)
            ) {
                Text("STOP", fontSize = 11.sp, fontWeight = FontWeight.Black, color = Color.White, letterSpacing = 1.sp)
            }
        }

        // Off-screen drone direction arrow (Solo Mode!)
        if (isSoloMode && offscreenDir != 0) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .statusBarsPadding()
                    .padding(top = 78.dp)
                    .background(FsColors.CarbonHeavy, FsShapes.PlateSmall)
                    .border(1.dp, FsColors.Amber, FsShapes.PlateSmall)
                    .padding(horizontal = 14.dp, vertical = 6.dp)
            ) {
                Text(
                    if (offscreenDir < 0) "◄ TURN LEFT FOR DRONE" else "TURN RIGHT FOR DRONE ►",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    color = FsColors.Amber
                )
            }
        } else if (!isSoloMode) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .statusBarsPadding()
                    .padding(top = 78.dp)
                    .background(FsColors.CarbonGlass, FsShapes.PlateSmall)
                    .border(1.dp, lockColor, FsShapes.PlateSmall)
                    .padding(horizontal = 14.dp, vertical = 6.dp)
            ) {
                Text(lockState.statusText, fontSize = 11.sp, fontWeight = FontWeight.Black, color = lockColor)
            }
        }

        if (!bannerText.isNullOrBlank()) {
            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .offset(y = (-72).dp)
                    .background(FsColors.CarbonHeavy, FsShapes.PlateSmall)
                    .border(1.5.dp, FsColors.Lime, FsShapes.PlateSmall)
                    .padding(horizontal = 16.dp, vertical = 6.dp)
            ) {
                Text(bannerText, fontSize = 14.sp, fontWeight = FontWeight.Black, color = FsColors.Lime)
            }
        }

        if (countdownSec > 0) {
            Box(Modifier.fillMaxSize().background(Color(0x6606090F)), contentAlignment = Alignment.Center) {
                Text("$countdownSec", fontSize = 104.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan)
            }
        }

        // 5. Bottom Tactical Control Cluster
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Power-up pills row
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                PowerUpPill(
                    label = if (coolantCdSec > 0) "COOL ${coolantCdSec}s" else "COOLANT",
                    ready = coolantCdSec == 0,
                    color = FsColors.Cyan,
                    onClick = onCoolant
                )
                Box(
                    modifier = Modifier
                        .background(FsColors.CarbonGlass, FsShapes.PlateSmall)
                        .padding(horizontal = 12.dp, vertical = 5.dp)
                ) {
                    Text(
                        if (reloading) "RELOADING" else "${weapon.displayName}  $ammo/$maxAmmo",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Black,
                        color = if (ammo == 0) FsColors.Flare else Color.White
                    )
                }
                PowerUpPill(
                    label = if (flashCdSec > 0) "EMP ${flashCdSec}s" else "EMP FLASH",
                    ready = flashCdSec == 0,
                    color = FsColors.Lime,
                    onClick = onFlash
                )
            }

            Spacer(Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Bottom
            ) {
                // Left thumb: AIM + RELOAD stacked compactly so center blaster stays 100% VISIBLE!
                Column(verticalArrangement = Arrangement.spacedBy(10.dp), horizontalAlignment = Alignment.Start) {
                    Button(
                        onClick = onReload,
                        shape = CircleShape,
                        contentPadding = PaddingValues(0.dp),
                        modifier = Modifier.size(58.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = FsColors.CarbonHeavy)
                    ) {
                        Text("RLD", fontWeight = FontWeight.Black, fontSize = 11.sp, maxLines = 1, color = FsColors.Cyan)
                    }
                    Button(
                        onClick = onToggleAim,
                        shape = CircleShape,
                        contentPadding = PaddingValues(0.dp),
                        modifier = Modifier.size(66.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = if (aiming) FsColors.Cyan else FsColors.CarbonHeavy)
                    ) {
                        Text("AIM", fontWeight = FontWeight.Black, fontSize = 12.sp, maxLines = 1, color = if (aiming) FsColors.Void else Color.White)
                    }
                }

                // Right thumb: Big dedicated FIRE trigger (center blaster unobstructed!)
                Button(
                    onClick = onFire,
                    enabled = canFireNow,
                    shape = CircleShape,
                    contentPadding = PaddingValues(0.dp),
                    modifier = Modifier
                        .size(94.dp)
                        .border(3.dp, if (canFireNow) FsColors.Flare else FsColors.Steel, CircleShape),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = FsColors.Flare,
                        disabledContainerColor = Color(0x88141B26)
                    )
                ) {
                    Text(
                        if (canFireNow) "FIRE" else "LOCK",
                        fontWeight = FontWeight.Black,
                        fontSize = 16.sp,
                        maxLines = 1,
                        color = Color.White
                    )
                }
            }
        }
    }
}

@Composable
private fun PowerUpPill(label: String, ready: Boolean, color: Color, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .clip(FsShapes.PlateSmall)
            .background(if (ready) FsColors.CarbonHeavy else Color(0x880E141E))
            .border(1.dp, if (ready) color else FsColors.Steel, FsShapes.PlateSmall)
            .clickable(enabled = ready, onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 7.dp)
    ) {
        Text(
            label,
            fontSize = 10.sp,
            fontWeight = FontWeight.Black,
            color = if (ready) color else FsColors.TextMuted
        )
    }
}

@Composable
fun SoloResultsScreen(
    results: SoloResults,
    onRetry: () -> Unit,
    onMainMenu: () -> Unit
) {
    val acc = if (results.shotsFired > 0) (results.hits * 100) / results.shotsFired else 0
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.Void)
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("MISSION OVER", fontSize = 14.sp, fontWeight = FontWeight.Black, color = FsColors.Flare, letterSpacing = 3.sp)
        Text("${results.score}", fontSize = 54.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan)
        Text("WAVE ${results.waveReached} REACHED", fontSize = 13.sp, color = FsColors.TextMuted, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(18.dp))

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            ResultTile("DRONES", "${results.dronesDestroyed}", Modifier.weight(1f))
            ResultTile("ACCURACY", "$acc%", Modifier.weight(1f))
            ResultTile("COMBO", "x${results.bestCombo}", Modifier.weight(1f))
        }
        Spacer(Modifier.height(24.dp))
        Button(
            onClick = onRetry,
            shape = FsShapes.Plate,
            modifier = Modifier.fillMaxWidth().height(54.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FsColors.Lime)
        ) {
            Text("PLAY AGAIN", fontWeight = FontWeight.Black, color = FsColors.Void)
        }
        Spacer(Modifier.height(10.dp))
        OutlinedButton(onClick = onMainMenu, modifier = Modifier.fillMaxWidth()) { Text("MAIN MENU") }
    }
}

@Composable
private fun ResultTile(label: String, value: String, modifier: Modifier) {
    Column(
        modifier = modifier
            .background(FsColors.Carbon, FsShapes.PlateSmall)
            .border(1.dp, FsColors.Steel, FsShapes.PlateSmall)
            .padding(12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(label, fontSize = 10.sp, color = FsColors.TextMuted, fontWeight = FontWeight.Black)
        Text(value, fontSize = 22.sp, color = Color.White, fontWeight = FontWeight.Black)
    }
}

@Composable
fun ResultsScreen(
    results: MatchResults,
    localPlayerId: String?,
    onBackToLobby: () -> Unit,
    onMainMenu: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.Void)
            .statusBarsPadding()
            .padding(20.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            if (results.isDraw) "DRAW" else "${results.winnerName} WINS",
            fontSize = 30.sp,
            fontWeight = FontWeight.Black,
            color = FsColors.Cyan,
            textAlign = TextAlign.Center
        )
        Text("Duration: ${results.durationSeconds}s", color = FsColors.TextMuted, fontSize = 12.sp)
        if (results.mode == GameMode.TEAMS) {
            Spacer(Modifier.height(8.dp))
            Text(
                "CYAN ${results.teamAScore} — ${results.teamBScore} FLARE",
                fontWeight = FontWeight.Black,
                color = FsColors.Flare
            )
        }
        Spacer(Modifier.height(14.dp))
        results.rankings.forEach { r ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp)
                    .background(if (r.id == localPlayerId) Color(0xFF13263C) else FsColors.Carbon, FsShapes.PlateSmall)
                    .padding(12.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("#${r.rank} ${r.name}", fontWeight = FontWeight.Black, color = Color.White)
                Text("${r.eliminations}K/${r.deaths}D • ${r.score}pts • ${r.accuracy}%", color = FsColors.Cyan, fontSize = 12.sp)
            }
        }
        Spacer(Modifier.height(20.dp))
        Button(
            onClick = onBackToLobby,
            shape = FsShapes.Plate,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FsColors.Lime)
        ) {
            Text("BACK TO LOBBY", fontWeight = FontWeight.Black, color = FsColors.Void)
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(onClick = onMainMenu, modifier = Modifier.fillMaxWidth()) { Text("MAIN MENU") }
    }
}
