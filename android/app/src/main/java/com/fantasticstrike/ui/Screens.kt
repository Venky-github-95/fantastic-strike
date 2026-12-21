package com.fantasticstrike.ui

import android.graphics.Bitmap
import androidx.camera.view.PreviewView
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.fantasticstrike.model.*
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
            .background(Brush.verticalGradient(listOf(Color(0xFF040714), Color(0xFF0D1733))))
            .padding(20.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(
            "FANTASTIC STRIKE",
            fontSize = 30.sp,
            fontWeight = FontWeight.Black,
            color = FsColors.Cyan,
            letterSpacing = 2.sp
        )
        Text(
            "REAL-WORLD CAMERA LASER TAG",
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            color = FsColors.TextMuted,
            letterSpacing = 2.sp
        )
        Spacer(Modifier.height(20.dp))

        Card(
            colors = CardDefaults.cardColors(containerColor = FsColors.PanelSolid),
            shape = RoundedCornerShape(18.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, FsColors.Amber.copy(alpha = 0.6f), RoundedCornerShape(18.dp))
        ) {
            Column(Modifier.padding(18.dp)) {
                Text("SAFETY & PRIVACY NOTICE", fontWeight = FontWeight.Black, color = FsColors.Amber, fontSize = 14.sp)
                Spacer(Modifier.height(10.dp))
                Text(
                    "• Play ONLY in a private, clear, enclosed indoor or yard space with permission.\n" +
                        "• Remain STATIONARY during rounds and only turn in place to aim.\n" +
                        "• NEVER use on public roads, near traffic, stairs, or crowds.\n" +
                        "• Only registered players wearing valid markers can be targeted.\n" +
                        "• Camera frames are processed 100% LOCALLY — ZERO video is uploaded.\n" +
                        "• No facial recognition or biometric tracking is used.\n" +
                        "• Tap STOP at any time to immediately release the camera.",
                    color = FsColors.TextMain,
                    fontSize = 13.sp,
                    lineHeight = 20.sp
                )
            }
        }

        Spacer(Modifier.height(14.dp))

        Card(
            colors = CardDefaults.cardColors(containerColor = FsColors.PanelSolid),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(Modifier.padding(16.dp)) {
                Text("DEVICE CHECK", fontWeight = FontWeight.Bold, color = FsColors.Cyan, fontSize = 12.sp)
                Spacer(Modifier.height(6.dp))
                CapRow("Camera", if (capabilities.hasCamera) "Available" else "Missing")
                CapRow("Rotation Sensor", if (capabilities.hasRotationVector) "Available" else "Unavailable")
                CapRow("Gyroscope", if (capabilities.hasGyroscope) "Available" else "Unavailable")
                CapRow("ARCore", capabilities.arCoreStatus)
                CapRow("Depth Occlusion", if (capabilities.depthSupported) "Supported" else "Unavailable")
            }
        }

        Spacer(Modifier.height(20.dp))

        if (!hasCameraPermission) {
            Button(
                onClick = onGrantCamera,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = FsColors.Cyan)
            ) {
                Text("GRANT CAMERA PERMISSION", fontWeight = FontWeight.Black, color = Color(0xFF040714))
            }
        } else {
            Button(
                onClick = onContinue,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp),
                shape = RoundedCornerShape(14.dp),
                colors = ButtonDefaults.buttonColors(containerColor = FsColors.Mint)
            ) {
                Text("I AGREE — ENTER MENU", fontWeight = FontWeight.Black, color = Color(0xFF040714))
            }
        }
    }
}

@Composable
private fun CapRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(label, color = FsColors.TextMuted, fontSize = 12.sp)
        Text(value, color = FsColors.TextMain, fontSize = 12.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
fun MainMenuScreen(
    playerName: String,
    serverUrl: String,
    connected: Boolean,
    connectionLabel: String,
    capabilities: DeviceCapabilities,
    onNameChange: (String) -> Unit,
    onServerUrlChange: (String) -> Unit,
    onConnect: () -> Unit,
    onStartPocCamera: () -> Unit,
    onOpenMarkerStudio: () -> Unit,
    onCreateFfaRoom: () -> Unit,
    onCreateTeamRoom: () -> Unit,
    onOpenJoinRoom: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(Color(0xFF040714), Color(0xFF10193B))))
            .padding(18.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(FsColors.PanelSolid)
                    .border(
                        1.dp,
                        if (connected) FsColors.Mint else FsColors.Amber,
                        RoundedCornerShape(50)
                    )
                    .padding(horizontal = 12.dp, vertical = 6.dp)
            ) {
                Text(
                    connectionLabel,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    color = if (connected) FsColors.Mint else FsColors.Amber
                )
            }
            Text(
                if (capabilities.depthSupported) "DEPTH READY" else "NO DEPTH API",
                fontSize = 10.sp,
                color = FsColors.TextMuted,
                fontWeight = FontWeight.Bold
            )
        }

        Spacer(Modifier.height(14.dp))
        Text("FANTASTIC", fontSize = 32.sp, fontWeight = FontWeight.Black, color = Color.White, letterSpacing = 3.sp)
        Text("STRIKE", fontSize = 36.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan, letterSpacing = 5.sp)
        Text(
            "CAMERA-BASED MULTIPLAYER LASER TAG",
            fontSize = 11.sp,
            color = FsColors.TextMuted,
            letterSpacing = 1.5.sp
        )

        Spacer(Modifier.height(16.dp))

        // Offline Marker PoC Card
        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0F2042)),
            shape = RoundedCornerShape(16.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, FsColors.Cyan.copy(alpha = 0.6f), RoundedCornerShape(16.dp))
        ) {
            Column(Modifier.padding(14.dp)) {
                Text("STEP 1 — VIVO Y72 5G CAMERA POC", fontSize = 11.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan)
                Spacer(Modifier.height(4.dp))
                Text(
                    "Test rear camera preview, QR marker detection, ENEMY/TEAMMATE/UNKNOWN rules & FIRE lock offline.",
                    fontSize = 12.sp,
                    color = FsColors.TextMuted
                )
                Spacer(Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = onStartPocCamera,
                        modifier = Modifier.weight(1f),
                        colors = ButtonDefaults.buttonColors(containerColor = FsColors.Cyan)
                    ) {
                        Text("CAMERA POC", color = Color(0xFF040714), fontWeight = FontWeight.Black, fontSize = 12.sp)
                    }
                    OutlinedButton(
                        onClick = onOpenMarkerStudio,
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("TEST MARKERS", color = FsColors.TextMain, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                }
            }
        }

        Spacer(Modifier.height(14.dp))

        OutlinedTextField(
            value = playerName,
            onValueChange = { if (it.length <= 16) onNameChange(it) },
            label = { Text("CALLSIGN") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(8.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            OutlinedTextField(
                value = serverUrl,
                onValueChange = onServerUrlChange,
                label = { Text("SERVER URL (Wi-Fi / Render)") },
                singleLine = true,
                modifier = Modifier.weight(1f)
            )
            Button(
                onClick = onConnect,
                colors = ButtonDefaults.buttonColors(containerColor = FsColors.Purple),
                modifier = Modifier.height(54.dp)
            ) {
                Text("LINK", fontWeight = FontWeight.Black, fontSize = 12.sp)
            }
        }

        Spacer(Modifier.height(16.dp))
        Text("MULTIPLAYER ROOMS", fontSize = 12.sp, fontWeight = FontWeight.Black, color = FsColors.Magenta, letterSpacing = 1.5.sp)
        Spacer(Modifier.height(8.dp))

        Button(
            onClick = onCreateFfaRoom,
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FsColors.Cyan)
        ) {
            Text("CREATE FREE FOR ALL (2-4)", fontWeight = FontWeight.Black, color = Color(0xFF040714))
        }
        Spacer(Modifier.height(8.dp))
        Button(
            onClick = onCreateTeamRoom,
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FsColors.Magenta)
        ) {
            Text("CREATE TEAM MODE (3v3)", fontWeight = FontWeight.Black, color = Color.White)
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(
            onClick = onOpenJoinRoom,
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp)
        ) {
            Text("JOIN WITH ROOM CODE", fontWeight = FontWeight.Black, color = FsColors.TextMain)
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
            listOf(
                Triple(customTitle ?: "MY PLAYER MARKER", customPayload, FsColors.Cyan)
            )
        } else {
            listOf(
                Triple("ENEMY (Team Magenta) — Valid Target", MarkerCodec.buildPayload(roomCode, "M2-B202", TeamId.TEAM_B), FsColors.Magenta),
                Triple("TEAMMATE (Team Cyan) — Fire Blocked", MarkerCodec.buildPayload(roomCode, "M3-C303", TeamId.TEAM_A), FsColors.Cyan),
                Triple("WRONG ROOM — Fire Blocked", MarkerCodec.buildPayload("ZZZZZZ", "M4-D404", TeamId.TEAM_B), FsColors.Amber),
                Triple("UNREGISTERED — Fire Blocked", MarkerCodec.buildPayload(roomCode, "M6-FFFF", TeamId.TEAM_B), FsColors.Danger),
                Triple("RANDOM QR (Non-Player) — Blocked", "https://example.com/not-a-player", FsColors.TextMuted)
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(FsColors.BgDeep)
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("MARKER CARDS", fontWeight = FontWeight.Black, fontSize = 20.sp, color = FsColors.Cyan)
            OutlinedButton(onClick = onBack) { Text("BACK") }
        }
        Text(
            "Display on a 2nd phone or print on paper. Non-biometric FS1 signed markers.",
            fontSize = 12.sp,
            color = FsColors.TextMuted,
            modifier = Modifier.padding(vertical = 8.dp)
        )

        samples.forEach { (title, payload, color) ->
            val bitmap: Bitmap = remember(payload) { MarkerCodec.generateQrBitmap(payload, 360) }
            Card(
                colors = CardDefaults.cardColors(containerColor = FsColors.PanelSolid),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 6.dp)
                    .border(1.dp, color.copy(alpha = 0.7f), RoundedCornerShape(14.dp))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(title, fontWeight = FontWeight.Bold, color = color, fontSize = 13.sp, textAlign = TextAlign.Center)
                    Spacer(Modifier.height(8.dp))
                    Image(
                        bitmap = bitmap.asImageBitmap(),
                        contentDescription = title,
                        modifier = Modifier
                            .size(210.dp)
                            .background(Color.White, RoundedCornerShape(8.dp))
                            .padding(6.dp)
                    )
                    Spacer(Modifier.height(6.dp))
                    Text(payload, fontSize = 10.sp, color = FsColors.TextMuted, textAlign = TextAlign.Center)
                }
            }
        }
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
            .background(FsColors.BgDeep)
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("JOIN ROOM", fontSize = 26.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan)
        Spacer(Modifier.height(10.dp))
        OutlinedTextField(
            value = code,
            onValueChange = { code = it.uppercase().filter { ch -> ch.isLetterOrDigit() }.take(6) },
            label = { Text("6-CHARACTER CODE") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth()
        )
        if (!errorText.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(errorText, color = FsColors.Danger, fontSize = 13.sp)
        }
        Spacer(Modifier.height(16.dp))
        Button(
            onClick = { onJoin(code) },
            enabled = code.length == 6,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FsColors.Cyan)
        ) {
            Text("JOIN MATCH", fontWeight = FontWeight.Black, color = Color(0xFF040714))
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(onClick = onBack, modifier = Modifier.fillMaxWidth()) {
            Text("BACK")
        }
    }
}

@Composable
fun LobbyScreen(
    room: RoomState,
    localPlayerId: String?,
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
            .background(FsColors.BgDeep)
            .padding(16.dp)
            .verticalScroll(rememberScrollState()),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text("ROOM CODE", fontSize = 11.sp, color = FsColors.TextMuted, letterSpacing = 2.sp)
        Text(room.code, fontSize = 38.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan, letterSpacing = 6.sp)
        Text(room.mode.label, fontSize = 12.sp, fontWeight = FontWeight.Bold, color = FsColors.Magenta)
        Spacer(Modifier.height(12.dp))

        if (room.mode == GameMode.TEAMS) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = { onSelectTeam(TeamId.TEAM_A) },
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (me?.teamId == TeamId.TEAM_A) FsColors.Cyan else FsColors.PanelSolid
                    )
                ) {
                    Text(
                        "TEAM CYAN",
                        fontWeight = FontWeight.Black,
                        color = if (me?.teamId == TeamId.TEAM_A) Color(0xFF040714) else FsColors.Cyan
                    )
                }
                Button(
                    onClick = { onSelectTeam(TeamId.TEAM_B) },
                    modifier = Modifier.weight(1f),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (me?.teamId == TeamId.TEAM_B) FsColors.Magenta else FsColors.PanelSolid
                    )
                ) {
                    Text("TEAM MAGENTA", fontWeight = FontWeight.Black, color = Color.White)
                }
            }
            Spacer(Modifier.height(10.dp))
        }

        room.players.forEach { p ->
            val teamColor = when (p.teamId) {
                TeamId.TEAM_A -> FsColors.Cyan
                TeamId.TEAM_B -> FsColors.Magenta
                TeamId.FFA -> FsColors.Mint
            }
            Card(
                colors = CardDefaults.cardColors(containerColor = FsColors.PanelSolid),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp)
                    .border(1.dp, teamColor.copy(alpha = 0.55f), RoundedCornerShape(12.dp))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(
                            "${p.name}${if (p.isHost) " (HOST)" else ""}${if (p.id == localPlayerId) " • YOU" else ""}",
                            fontWeight = FontWeight.Bold,
                            color = Color.White
                        )
                        Text("${p.teamId.label} • ID: ${p.markerId}", fontSize = 11.sp, color = teamColor)
                    }
                    Text(
                        if (!p.connected) "OFFLINE" else if (p.isHost || p.ready) "READY" else "WAIT",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Black,
                        color = if (p.isHost || p.ready) FsColors.Mint else FsColors.Amber
                    )
                }
            }
        }

        if (!errorText.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(errorText, color = FsColors.Danger, fontSize = 12.sp)
        }

        Spacer(Modifier.height(14.dp))
        OutlinedButton(onClick = onShowMyMarker, modifier = Modifier.fillMaxWidth()) {
            Text("SHOW MY QR MARKER CARD", fontWeight = FontWeight.Bold, color = FsColors.Cyan)
        }
        Spacer(Modifier.height(8.dp))
        if (isHost) {
            Button(
                onClick = onStartMatch,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = FsColors.Mint)
            ) {
                Text("START MATCH", fontWeight = FontWeight.Black, color = Color(0xFF040714))
            }
        } else {
            Button(
                onClick = { onToggleReady(!(me?.ready ?: false)) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = FsColors.Cyan)
            ) {
                Text(
                    if (me?.ready == true) "CANCEL READY" else "READY UP",
                    fontWeight = FontWeight.Black,
                    color = Color(0xFF040714)
                )
            }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(onClick = onLeave, modifier = Modifier.fillMaxWidth()) {
            Text("LEAVE ROOM", color = FsColors.Danger)
        }
    }
}

/**
 * CORE GAMEPLAY SCREEN:
 * REAL REAR CAMERA FEED FULL-SCREEN + 2D HUD + LIGHTWEIGHT FICTIONAL 2D LASER BLASTER OVERLAY.
 * Zero 3D arena, zero 3D avatars.
 */
@Composable
fun CameraGameplayScreen(
    isPocMode: Boolean,
    previewViewFactory: (PreviewView) -> Unit,
    lockState: TargetLockState,
    capabilities: DeviceCapabilities,
    analysisFps: Int,
    ammo: Int,
    maxAmmo: Int,
    health: Int,
    maxHealth: Int,
    score: Int,
    timeRemaining: Float,
    reloading: Boolean,
    aiming: Boolean,
    laserFlashTick: Long,
    hitFlashTick: Long,
    damagedFlashTick: Long,
    countdownSec: Int,
    teamLabel: String,
    feedbackBanner: String?,
    onToggleAim: () -> Unit,
    onFire: () -> Unit,
    onReload: () -> Unit,
    onStop: () -> Unit
) {
    val nowTick = remember(laserFlashTick, hitFlashTick, damagedFlashTick) { System.currentTimeMillis() }
    val showLaser = laserFlashTick > 0 && nowTick - laserFlashTick < 220
    val recoilOffset by animateFloatAsState(
        targetValue = if (showLaser) 18f else 0f,
        animationSpec = tween(durationMillis = 80),
        label = "recoil"
    )

    val lockColor = when (lockState.classification) {
        MarkerClassification.ENEMY -> if (lockState.canFire) FsColors.Danger else FsColors.Amber
        MarkerClassification.TEAMMATE, MarkerClassification.SELF -> FsColors.Cyan
        MarkerClassification.UNKNOWN_MARKER, MarkerClassification.WRONG_ROOM -> FsColors.TextMuted
        MarkerClassification.SUSPICIOUS_ORIENTATION, MarkerClassification.OCCLUDED -> FsColors.Amber
        MarkerClassification.NONE -> Color.White.copy(alpha = 0.7f)
    }

    Box(modifier = Modifier.fillMaxSize()) {
        // 1. REAL REAR CAMERA PREVIEW (Main gameplay background!)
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

        // 2. 2D Marker Detection Box, Crosshair, Laser Beam & Fictional 2D Blaster Overlay
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val cx = w * 0.5f
            val cy = h * 0.5f

            // Detected marker bounding box
            lockState.marker?.let { m ->
                val bw = (m.widthNorm * w).coerceAtLeast(80f)
                val bh = (m.heightNorm * h).coerceAtLeast(80f)
                val left = m.centerXNorm * w - bw * 0.5f
                val top = m.centerYNorm * h - bh * 0.5f
                drawRoundRect(
                    color = lockColor,
                    topLeft = Offset(left, top),
                    size = Size(bw, bh),
                    cornerRadius = CornerRadius(14f, 14f),
                    style = Stroke(width = 6f)
                )
            }

            // Laser beam VFX (fictional glowing bolt from blaster muzzle to crosshair)
            if (showLaser) {
                drawLine(
                    color = FsColors.Magenta.copy(alpha = 0.55f),
                    start = Offset(cx, h - 180f + recoilOffset),
                    end = Offset(cx, cy),
                    strokeWidth = 22f
                )
                drawLine(
                    color = Color.White,
                    start = Offset(cx, h - 180f + recoilOffset),
                    end = Offset(cx, cy),
                    strokeWidth = 7f
                )
            }

            // Crosshair
            val chSize = if (aiming) 32f else 48f
            val gap = if (aiming) 8f else 14f
            drawLine(lockColor, Offset(cx - chSize, cy), Offset(cx - gap, cy), strokeWidth = 4f)
            drawLine(lockColor, Offset(cx + gap, cy), Offset(cx + chSize, cy), strokeWidth = 4f)
            drawLine(lockColor, Offset(cx, cy - chSize), Offset(cx, cy - gap), strokeWidth = 4f)
            drawLine(lockColor, Offset(cx, cy + gap), Offset(cx, cy + chSize), strokeWidth = 4f)
            drawCircle(Color.White, radius = 4f, center = Offset(cx, cy))

            // Lightweight stylized fictional 2D laser blaster overlay (bottom center)
            val baseY = h + recoilOffset
            val blasterPath = Path().apply {
                moveTo(cx - 88f, baseY)
                lineTo(cx - 46f, baseY - 190f)
                lineTo(cx - 18f, baseY - 228f)
                lineTo(cx + 18f, baseY - 228f)
                lineTo(cx + 46f, baseY - 190f)
                lineTo(cx + 88f, baseY)
                close()
            }
            drawPath(blasterPath, color = Color(0xCC0A1328))
            drawPath(blasterPath, color = FsColors.Cyan.copy(alpha = 0.85f), style = Stroke(width = 4f))
            // Glowing fictional energy rail
            drawRoundRect(
                color = if (lockState.canFire) FsColors.Magenta else FsColors.Cyan,
                topLeft = Offset(cx - 8f, baseY - 216f),
                size = Size(16f, 118f),
                cornerRadius = CornerRadius(8f, 8f)
            )
        }

        // 3. Damage screen border flash
        if (damagedFlashTick > 0 && System.currentTimeMillis() - damagedFlashTick < 260) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .border(14.dp, FsColors.Danger.copy(alpha = 0.72f))
            )
        }

        // 4. Top HUD Bar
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
                    .clip(RoundedCornerShape(12.dp))
                    .background(FsColors.Panel)
                    .padding(horizontal = 10.dp, vertical = 6.dp)
            ) {
                Text(if (isPocMode) "MARKER POC" else teamLabel, fontSize = 11.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan)
                Text("HP $health/$maxHealth • SCORE $score", fontSize = 11.sp, color = Color.White, fontWeight = FontWeight.Bold)
                Text("${capabilities.occlusionLabel}", fontSize = 9.sp, color = FsColors.Amber)
            }

            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                val secs = timeRemaining.toInt().coerceAtLeast(0)
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(FsColors.Panel)
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Text(
                        if (isPocMode) "$analysisFps CV FPS" else "%02d:%02d".format(secs / 60, secs % 60),
                        fontSize = 16.sp,
                        fontWeight = FontWeight.Black,
                        color = Color.White
                    )
                }
            }

            // Always-visible STOP / PAUSE control
            Button(
                onClick = onStop,
                colors = ButtonDefaults.buttonColors(containerColor = FsColors.Danger),
                contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                shape = RoundedCornerShape(10.dp)
            ) {
                Text("STOP", fontWeight = FontWeight.Black, fontSize = 12.sp, color = Color.White)
            }
        }

        // 5. Target Classification Status Pill (positioned cleanly under top bar so center QR stays unobstructed!)
        Box(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(top = 86.dp)
                .clip(RoundedCornerShape(50))
                .background(FsColors.Panel)
                .border(1.5.dp, lockColor, RoundedCornerShape(50))
                .padding(horizontal = 16.dp, vertical = 7.dp)
        ) {
            Text(
                lockState.statusText,
                fontSize = 12.sp,
                fontWeight = FontWeight.Black,
                color = lockColor
            )
        }

        if (!feedbackBanner.isNullOrBlank()) {
            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .offset(y = 84.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xDD0A1228))
                    .border(1.dp, FsColors.Cyan, RoundedCornerShape(12.dp))
                    .padding(horizontal = 16.dp, vertical = 8.dp)
            ) {
                Text(feedbackBanner, fontSize = 13.sp, fontWeight = FontWeight.Black, color = Color.White)
            }
        }

        if (countdownSec > 0) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0x66040714)),
                contentAlignment = Alignment.Center
            ) {
                Text("$countdownSec", fontSize = 96.sp, fontWeight = FontWeight.Black, color = FsColors.Cyan)
            }
        }

        // 6. Bottom Controls: AIM | FIRE (disabled unless verified ENEMY locked!) | RELOAD
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Ammo strip
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(FsColors.Panel)
                    .padding(horizontal = 14.dp, vertical = 5.dp)
            ) {
                Text(
                    if (reloading) "RELOADING..." else "AMMO: $ammo / $maxAmmo",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Black,
                    color = if (ammo == 0) FsColors.Danger else FsColors.Cyan
                )
            }

            Spacer(Modifier.height(10.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Button(
                    onClick = onToggleAim,
                    shape = CircleShape,
                    modifier = Modifier.size(72.dp),
                    contentPadding = PaddingValues(0.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (aiming) FsColors.Cyan else FsColors.Panel
                    )
                ) {
                    Text(
                        "AIM",
                        fontWeight = FontWeight.Black,
                        fontSize = 13.sp,
                        maxLines = 1,
                        color = if (aiming) Color(0xFF040714) else Color.White
                    )
                }

                // FIRE strictly enabled ONLY when verified ENEMY is locked
                Button(
                    onClick = onFire,
                    enabled = lockState.canFire && !reloading && ammo > 0 && countdownSec == 0,
                    shape = CircleShape,
                    contentPadding = PaddingValues(0.dp),
                    modifier = Modifier
                        .size(96.dp)
                        .border(
                            3.dp,
                            if (lockState.canFire) FsColors.Magenta else Color.White.copy(alpha = 0.25f),
                            CircleShape
                        ),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = FsColors.Magenta,
                        disabledContainerColor = Color(0x66222B40)
                    )
                ) {
                    Text(
                        if (lockState.canFire) "FIRE" else "LOCK",
                        fontWeight = FontWeight.Black,
                        fontSize = 16.sp,
                        maxLines = 1,
                        color = Color.White
                    )
                }

                Button(
                    onClick = onReload,
                    shape = CircleShape,
                    modifier = Modifier.size(72.dp),
                    contentPadding = PaddingValues(0.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = FsColors.Panel)
                ) {
                    Text("RLD", fontWeight = FontWeight.Black, fontSize = 13.sp, maxLines = 1, color = FsColors.Cyan)
                }
            }
        }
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
            .background(FsColors.BgDeep)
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
        Text("Duration: ${results.durationSeconds}s", color = FsColors.TextMuted, fontSize = 13.sp)
        if (results.mode == GameMode.TEAMS) {
            Spacer(Modifier.height(10.dp))
            Text(
                "TEAM CYAN ${results.teamAScore} — ${results.teamBScore} TEAM MAGENTA",
                fontWeight = FontWeight.Black,
                color = FsColors.Magenta
            )
        }
        Spacer(Modifier.height(16.dp))

        results.rankings.forEach { r ->
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = if (r.id == localPlayerId) Color(0xFF15305C) else FsColors.PanelSolid
                ),
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 4.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text("#${r.rank} ${r.name}", fontWeight = FontWeight.Bold, color = Color.White)
                    Text("${r.eliminations}K/${r.deaths}D • ${r.score}pts • ${r.accuracy}%", color = FsColors.Cyan, fontSize = 12.sp)
                }
            }
        }

        Spacer(Modifier.height(20.dp))
        Button(
            onClick = onBackToLobby,
            modifier = Modifier
                .fillMaxWidth()
                .height(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = FsColors.Cyan)
        ) {
            Text("BACK TO LOBBY", fontWeight = FontWeight.Black, color = Color(0xFF040714))
        }
        Spacer(Modifier.height(8.dp))
        OutlinedButton(onClick = onMainMenu, modifier = Modifier.fillMaxWidth()) {
            Text("MAIN MENU")
        }
    }
}
