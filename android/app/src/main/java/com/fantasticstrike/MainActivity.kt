package com.fantasticstrike

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.view.PreviewView
import androidx.compose.runtime.*
import androidx.core.content.ContextCompat
import com.fantasticstrike.audio.SoundAndHaptics
import com.fantasticstrike.camera.CameraManager
import com.fantasticstrike.model.*
import com.fantasticstrike.multiplayer.MultiplayerClient
import com.fantasticstrike.sensors.MotionAndArHelper
import com.fantasticstrike.ui.*
import com.fantasticstrike.vision.MarkerCodec
import com.fantasticstrike.vision.TargetLockController
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {

    private lateinit var cameraManager: CameraManager
    private lateinit var motionHelper: MotionAndArHelper
    private lateinit var sound: SoundAndHaptics
    private lateinit var mp: MultiplayerClient
    private val lockController = TargetLockController()

    private val hasCameraPermission = mutableStateOf(false)
    private val capabilities = mutableStateOf(DeviceCapabilities())
    private val currentScreen = mutableStateOf(Screen.SAFETY_GATE)

    private val playerName = mutableStateOf("Striker")
    private val serverUrl = mutableStateOf("https://fantastic-strike-server.onrender.com")
    private val isConnected = mutableStateOf(false)
    private val connectionLabel = mutableStateOf("OFFLINE")

    private val roomState = mutableStateOf<RoomState?>(null)
    private val matchResults = mutableStateOf<MatchResults?>(null)
    private val uiError = mutableStateOf<String?>(null)
    private val isPocMode = mutableStateOf(false)
    private val showMyMarkerCard = mutableStateOf(false)

    // Camera & live targeting state
    private val latestMarker = mutableStateOf<DetectedMarker?>(null)
    private val analysisFps = mutableStateOf(0)
    private val aiming = mutableStateOf(false)
    private val countdownSec = mutableStateOf(0)
    private val feedbackBanner = mutableStateOf<String?>(null)

    // Offline PoC local weapon state
    private val pocAmmo = mutableStateOf(10)
    private val pocScore = mutableStateOf(0)
    private val pocReloading = mutableStateOf(false)
    private var activePreviewView: PreviewView? = null

    // VFX ticks
    private val laserFlashTick = mutableStateOf(0L)
    private val hitFlashTick = mutableStateOf(0L)
    private val damagedFlashTick = mutableStateOf(0L)

    // Demo roster for offline Vivo Y72 5G Camera PoC testing (uses valid alphabet without O/0/I/1!)
    private val pocRoomCode = "PC2233"
    private val pocSelf = PlayerInfo(
        id = "poc_self",
        name = "YOU",
        teamId = TeamId.TEAM_A,
        colorHex = "#00E5FF",
        markerId = "M1-A101",
        markerPayload = MarkerCodec.buildPayload("PC2233", "M1-A101", TeamId.TEAM_A),
        isHost = true,
        ready = true,
        connected = true
    )
    private val pocPlayers = listOf(
        pocSelf,
        PlayerInfo(
            id = "poc_enemy",
            name = "TestEnemy",
            teamId = TeamId.TEAM_B,
            colorHex = "#FF3B9A",
            markerId = "M2-B202",
            markerPayload = MarkerCodec.buildPayload("PC2233", "M2-B202", TeamId.TEAM_B),
            isHost = false,
            ready = true,
            connected = true
        ),
        PlayerInfo(
            id = "poc_ally",
            name = "TestMate",
            teamId = TeamId.TEAM_A,
            colorHex = "#00E5FF",
            markerId = "M3-C303",
            markerPayload = MarkerCodec.buildPayload("PC2233", "M3-C303", TeamId.TEAM_A),
            isHost = false,
            ready = true,
            connected = true
        )
    )

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission.value = granted
        if (!granted) {
            Toast.makeText(this, "Camera permission is required for real-world laser tag.", Toast.LENGTH_LONG).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        hasCameraPermission.value = ContextCompat.checkSelfPermission(
            this, Manifest.permission.CAMERA
        ) == PackageManager.PERMISSION_GRANTED

        sound = SoundAndHaptics(this)
        motionHelper = MotionAndArHelper(this)
        capabilities.value = motionHelper.probeCapabilities()

        cameraManager = CameraManager(
            context = this,
            onMarkerUpdate = { detected ->
                if (detected != null) {
                    runOnUiThread { latestMarker.value = detected }
                }
            },
            onAnalysisFps = { fps -> runOnUiThread { analysisFps.value = fps } },
            onError = { err -> runOnUiThread { Toast.makeText(this, err, Toast.LENGTH_LONG).show() } }
        )

        mp = MultiplayerClient(
            onConnectionStatus = { conn, label ->
                runOnUiThread {
                    isConnected.value = conn
                    connectionLabel.value = label
                }
            },
            onRoomState = { state ->
                runOnUiThread {
                    roomState.value = state
                    if (state.state == "countdown" || state.state == "playing") {
                        isPocMode.value = false
                        currentScreen.value = Screen.CAMERA_GAME
                    }
                }
            },
            onCountdown = { sec -> runOnUiThread { countdownSec.value = sec } },
            onMatchStarted = {
                runOnUiThread {
                    countdownSec.value = 0
                    showFeedback("MATCH LIVE!")
                }
            },
            onPlayerHit = { shooter, targetId, _, _ ->
                runOnUiThread {
                    if (targetId == mp.playerId) {
                        damagedFlashTick.value = System.currentTimeMillis()
                        sound.playDamaged()
                        showFeedback("HIT BY $shooter!")
                    }
                }
            },
            onPlayerEliminated = { shooter, target ->
                runOnUiThread { showFeedback("$shooter TAGGED $target!") }
            },
            onReloadComplete = {
                runOnUiThread {
                    sound.playReload()
                    showFeedback("RELOADED")
                }
            },
            onMatchEnded = { results ->
                runOnUiThread {
                    cameraManager.stop()
                    motionHelper.stopListening()
                    matchResults.value = results
                    currentScreen.value = Screen.RESULTS
                }
            },
            onToast = { msg ->
                runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() }
            }
        )

        setContent {
            FantasticStrikeTheme {
                // Re-probe ARCore after short delay if first call returned CHECKING
                LaunchedEffect(capabilities.value.arCoreStatus) {
                    if (capabilities.value.arCoreStatus == "CHECKING") {
                        delay(1200)
                        capabilities.value = motionHelper.probeCapabilities()
                    }
                }

                // Periodic ticker to drop stale lost-track locks cleanly
                var tickerMs by remember { mutableStateOf(System.currentTimeMillis()) }
                LaunchedEffect(currentScreen.value) {
                    if (currentScreen.value == Screen.CAMERA_GAME) {
                        while (true) {
                            tickerMs = System.currentTimeMillis()
                            delay(120)
                        }
                    }
                }

                // Auto-clear laser beam & damage flashes cleanly
                LaunchedEffect(laserFlashTick.value) {
                    if (laserFlashTick.value > 0L) {
                        delay(180)
                        laserFlashTick.value = 0L
                    }
                }
                LaunchedEffect(damagedFlashTick.value) {
                    if (damagedFlashTick.value > 0L) {
                        delay(260)
                        damagedFlashTick.value = 0L
                    }
                }

                // Auto-clear feedback banner
                LaunchedEffect(feedbackBanner.value) {
                    if (feedbackBanner.value != null) {
                        delay(1300)
                        feedbackBanner.value = null
                    }
                }

                // PoC simulated reload completion
                LaunchedEffect(pocReloading.value) {
                    if (pocReloading.value) {
                        delay(1400)
                        pocAmmo.value = 10
                        pocReloading.value = false
                        sound.playReload()
                        showFeedback("RELOADED")
                    }
                }

                val activeRoom = roomState.value
                val me = activeRoom?.players?.firstOrNull { it.id == mp.playerId }

                val lockState = remember(
                    latestMarker.value,
                    tickerMs,
                    activeRoom,
                    isPocMode.value,
                    aiming.value
                ) {
                    if (isPocMode.value) {
                        lockController.evaluate(
                            detected = latestMarker.value,
                            nowMs = tickerMs,
                            roomCode = pocRoomCode,
                            mode = GameMode.TEAMS,
                            localPlayer = pocSelf,
                            registeredPlayers = pocPlayers,
                            aimingMode = aiming.value,
                            occlusionBlocked = false
                        )
                    } else if (activeRoom != null) {
                        lockController.evaluate(
                            detected = latestMarker.value,
                            nowMs = tickerMs,
                            roomCode = activeRoom.code,
                            mode = activeRoom.mode,
                            localPlayer = me,
                            registeredPlayers = activeRoom.players,
                            aimingMode = aiming.value,
                            occlusionBlocked = false
                        )
                    } else {
                        TargetLockState()
                    }
                }

                when (currentScreen.value) {
                    Screen.SAFETY_GATE -> SafetyGateScreen(
                        hasCameraPermission = hasCameraPermission.value,
                        capabilities = capabilities.value,
                        onGrantCamera = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                        onContinue = { currentScreen.value = Screen.MAIN_MENU }
                    )

                    Screen.MAIN_MENU -> MainMenuScreen(
                        playerName = playerName.value,
                        serverUrl = serverUrl.value,
                        connected = isConnected.value,
                        connectionLabel = connectionLabel.value,
                        capabilities = capabilities.value,
                        onNameChange = { playerName.value = it },
                        onServerUrlChange = { serverUrl.value = it },
                        onConnect = { mp.connect(serverUrl.value) },
                        onStartPocCamera = {
                            if (!hasCameraPermission.value) {
                                permissionLauncher.launch(Manifest.permission.CAMERA)
                            } else {
                                isPocMode.value = true
                                pocAmmo.value = 10
                                pocScore.value = 0
                                pocReloading.value = false
                                countdownSec.value = 0
                                currentScreen.value = Screen.CAMERA_GAME
                            }
                        },
                        onOpenMarkerStudio = {
                            showMyMarkerCard.value = false
                            currentScreen.value = Screen.MARKER_STUDIO
                        },
                        onCreateFfaRoom = {
                            mp.connect(serverUrl.value)
                            mp.createRoom(playerName.value.ifBlank { "Striker" }, GameMode.FFA) { ok, err ->
                                runOnUiThread {
                                    if (ok) currentScreen.value = Screen.LOBBY
                                    else Toast.makeText(this@MainActivity, err ?: "Connect to server first", Toast.LENGTH_SHORT).show()
                                }
                            }
                        },
                        onCreateTeamRoom = {
                            mp.connect(serverUrl.value)
                            mp.createRoom(playerName.value.ifBlank { "Striker" }, GameMode.TEAMS) { ok, err ->
                                runOnUiThread {
                                    if (ok) currentScreen.value = Screen.LOBBY
                                    else Toast.makeText(this@MainActivity, err ?: "Connect to server first", Toast.LENGTH_SHORT).show()
                                }
                            }
                        },
                        onOpenJoinRoom = {
                            uiError.value = null
                            mp.connect(serverUrl.value)
                            currentScreen.value = Screen.JOIN_ROOM
                        }
                    )

                    Screen.MARKER_STUDIO -> MarkerStudioScreen(
                        roomCode = if (showMyMarkerCard.value && activeRoom != null) activeRoom.code else pocRoomCode,
                        customPayload = if (showMyMarkerCard.value) me?.markerPayload else null,
                        customTitle = if (showMyMarkerCard.value) "${me?.name ?: "YOU"} • ${me?.teamId?.label ?: ""}" else null,
                        onBack = {
                            currentScreen.value = if (showMyMarkerCard.value && activeRoom != null) {
                                Screen.LOBBY
                            } else {
                                Screen.MAIN_MENU
                            }
                        }
                    )

                    Screen.JOIN_ROOM -> JoinRoomScreen(
                        errorText = uiError.value,
                        onJoin = { code ->
                            mp.joinRoom(code, playerName.value.ifBlank { "Striker" }) { ok, err ->
                                runOnUiThread {
                                    if (ok) currentScreen.value = Screen.LOBBY
                                    else uiError.value = err
                                }
                            }
                        },
                        onBack = { currentScreen.value = Screen.MAIN_MENU }
                    )

                    Screen.LOBBY -> activeRoom?.let { room ->
                        LobbyScreen(
                            room = room,
                            localPlayerId = mp.playerId,
                            errorText = uiError.value,
                            onSelectTeam = { mp.selectTeam(it) },
                            onToggleReady = { mp.setReady(it) },
                            onShowMyMarker = {
                                showMyMarkerCard.value = true
                                currentScreen.value = Screen.MARKER_STUDIO
                            },
                            onStartMatch = {
                                mp.startMatch { ok, err ->
                                    runOnUiThread { if (!ok) uiError.value = err }
                                }
                            },
                            onLeave = {
                                mp.leaveRoom()
                                roomState.value = null
                                currentScreen.value = Screen.MAIN_MENU
                            }
                        )
                    }

                    Screen.CAMERA_GAME -> CameraGameplayScreen(
                        isPocMode = isPocMode.value,
                        previewViewFactory = { previewView: PreviewView ->
                            activePreviewView = previewView
                            motionHelper.startListening { _, _ -> }
                            cameraManager.start(this@MainActivity, previewView)
                        },
                        lockState = lockState,
                        capabilities = capabilities.value,
                        analysisFps = analysisFps.value,
                        ammo = if (isPocMode.value) pocAmmo.value else (me?.ammo ?: 10),
                        maxAmmo = if (isPocMode.value) 10 else (me?.maxAmmo ?: 10),
                        health = if (isPocMode.value) 100 else (me?.health ?: 100),
                        maxHealth = if (isPocMode.value) 100 else (me?.maxHealth ?: 100),
                        score = if (isPocMode.value) pocScore.value else (me?.score ?: 0),
                        timeRemaining = if (isPocMode.value) 0f else (activeRoom?.timeRemaining ?: 0f),
                        reloading = if (isPocMode.value) pocReloading.value else (me?.reloading ?: false),
                        aiming = aiming.value,
                        laserFlashTick = laserFlashTick.value,
                        hitFlashTick = hitFlashTick.value,
                        damagedFlashTick = damagedFlashTick.value,
                        countdownSec = if (isPocMode.value) 0 else countdownSec.value,
                        teamLabel = me?.teamId?.label ?: "PLAYER",
                        feedbackBanner = feedbackBanner.value,
                        onToggleAim = { aiming.value = !aiming.value },
                        onFire = { handleFire(lockState) },
                        onReload = { handleReload() },
                        onStop = {
                            cameraManager.stop()
                            motionHelper.stopListening()
                            latestMarker.value = null
                            if (isPocMode.value) {
                                currentScreen.value = Screen.MAIN_MENU
                            } else {
                                mp.leaveRoom()
                                roomState.value = null
                                currentScreen.value = Screen.MAIN_MENU
                            }
                        }
                    )

                    Screen.RESULTS -> matchResults.value?.let { res ->
                        ResultsScreen(
                            results = res,
                            localPlayerId = mp.playerId,
                            onBackToLobby = { currentScreen.value = Screen.LOBBY },
                            onMainMenu = {
                                mp.leaveRoom()
                                roomState.value = null
                                currentScreen.value = Screen.MAIN_MENU
                            }
                        )
                    }
                }
            }
        }
    }

    private fun handleFire(lockState: TargetLockState) {
        if (!lockState.canFire) {
            sound.playBlocked()
            showFeedback("LOCK VERIFIED ENEMY FIRST")
            return
        }
        val payload = lockState.parsedMarker?.payload ?: return
        laserFlashTick.value = System.currentTimeMillis()
        sound.playLaser()

        if (isPocMode.value) {
            if (pocAmmo.value <= 0) {
                sound.playEmptyClick()
                pocReloading.value = true
                return
            }
            pocAmmo.value -= 1
            pocScore.value += 10
            hitFlashTick.value = System.currentTimeMillis()
            sound.playHit()
            showFeedback("POC HIT: ${lockState.matchedPlayer?.name ?: "ENEMY"} (+10)")
            if (pocAmmo.value <= 0) pocReloading.value = true
            return
        }

        mp.sendShoot(markerPayload = payload, occlusionBlocked = false) { ok, hit, eliminated, reason, _ ->
            runOnUiThread {
                if (hit) {
                    hitFlashTick.value = System.currentTimeMillis()
                    sound.playHit()
                    showFeedback(if (eliminated) "ELIMINATED!" else "HIT CONFIRMED!")
                } else if (!ok && reason.isNotBlank()) {
                    sound.playBlocked()
                    showFeedback("BLOCKED: ${reason.uppercase()}")
                }
            }
        }
    }

    private fun handleReload() {
        if (isPocMode.value) {
            if (!pocReloading.value && pocAmmo.value < 10) {
                pocReloading.value = true
                sound.playReload()
            }
            return
        }
        mp.sendReload()
        sound.playReload()
    }

    private fun showFeedback(msg: String) {
        feedbackBanner.value = msg
    }

    override fun onResume() {
        super.onResume()
        if (currentScreen.value == Screen.CAMERA_GAME && hasCameraPermission.value) {
            activePreviewView?.let { pv ->
                motionHelper.startListening { _, _ -> }
                cameraManager.start(this, pv)
            }
        }
    }

    override fun onPause() {
        super.onPause()
        if (currentScreen.value == Screen.CAMERA_GAME) {
            cameraManager.stop()
            motionHelper.stopListening()
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        cameraManager.release()
        motionHelper.stopListening()
        sound.release()
        mp.disconnect()
    }
}
