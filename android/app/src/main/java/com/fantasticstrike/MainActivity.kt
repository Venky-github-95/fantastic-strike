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
import com.fantasticstrike.game.SoloDroneEngine
import com.fantasticstrike.model.*
import com.fantasticstrike.multiplayer.MultiplayerClient
import com.fantasticstrike.sensors.MotionAndArHelper
import com.fantasticstrike.ui.*
import com.fantasticstrike.vision.TargetLockController
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {

    private lateinit var cameraManager: CameraManager
    private lateinit var motionHelper: MotionAndArHelper
    private lateinit var sound: SoundAndHaptics
    private lateinit var mp: MultiplayerClient
    private val lockController = TargetLockController()
    private val soloEngine = SoloDroneEngine()

    private val hasCameraPermission = mutableStateOf(false)
    private val capabilities = mutableStateOf(DeviceCapabilities())
    private val currentScreen = mutableStateOf(Screen.SAFETY_GATE)

    // Player & settings
    private val playerName = mutableStateOf("Striker")
    private val serverUrl = mutableStateOf("https://fantastic-strike-server.onrender.com")
    private val selectedWeapon = mutableStateOf(WeaponId.PULSE_9)
    private val trackingMode = mutableStateOf(TrackingMode.DIRECT_PERSON) // NO-QR default!
    private val soundEnabled = mutableStateOf(true)
    private val hapticsEnabled = mutableStateOf(true)

    // Networking state
    private val isConnected = mutableStateOf(false)
    private val connectionLabel = mutableStateOf("LINKING...")
    private val roomState = mutableStateOf<RoomState?>(null)
    private val matchResults = mutableStateOf<MatchResults?>(null)
    private val soloResults = mutableStateOf<SoloResults?>(null)
    private val uiError = mutableStateOf<String?>(null)
    private val showMyMarkerCard = mutableStateOf(false)

    // Camera / sensor / targeting state
    private val latestMarker = mutableStateOf<DetectedMarker?>(null)
    private val latestPerson = mutableStateOf<DetectedPerson?>(null)
    private val analysisFps = mutableStateOf(0)
    private val sensorYawDeg = mutableStateOf(0f)
    private val sensorPitchDeg = mutableStateOf(0f)
    private var activePreviewView: PreviewView? = null

    // Combat HUD state
    private val aiming = mutableStateOf(false)
    private val countdownSec = mutableStateOf(0)
    private val bannerText = mutableStateOf<String?>(null)
    private val localAmmo = mutableStateOf(12)
    private val localHeat = mutableStateOf(0f)
    private val localReloading = mutableStateOf(false)
    private val lastFireMs = mutableStateOf(0L)
    private val coolantReadyAt = mutableStateOf(0L)
    private val flashReadyAt = mutableStateOf(0L)

    // VFX state
    private val laserProgress = mutableStateOf(-1f)
    private val laserTargetX = mutableStateOf(0.5f)
    private val laserTargetY = mutableStateOf(0.5f)
    private val damagedFlashActive = mutableStateOf(false)
    private val empFlashActive = mutableStateOf(false)

    // Solo reactive mirror
    private val soloVersion = mutableStateOf(0L)
    private val soloTimeSec = mutableStateOf(0f)

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission.value = granted
        if (granted) {
            currentScreen.value = Screen.MAIN_MENU
        } else {
            Toast.makeText(this, "Camera permission is required for AR Laser Tag.", Toast.LENGTH_LONG).show()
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
                if (detected != null) runOnUiThread { latestMarker.value = detected }
            },
            onPersonUpdate = { person ->
                if (person != null) runOnUiThread { latestPerson.value = person }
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
                        if (currentScreen.value != Screen.CAMERA_AR_MULTI) {
                            prepareWeaponForCombat()
                            cameraManager.trackingMode = trackingMode.value
                            cameraManager.cvEnabled = true
                            currentScreen.value = Screen.CAMERA_AR_MULTI
                        }
                    }
                }
            },
            onCountdown = { sec -> runOnUiThread { countdownSec.value = sec } },
            onMatchStarted = {
                runOnUiThread {
                    countdownSec.value = 0
                    showBanner("ENGAGE!")
                }
            },
            onPlayerHit = { shooter, targetId, _, _, crit ->
                runOnUiThread {
                    if (targetId == mp.playerId) {
                        triggerDamageFlash()
                        sound.playDamaged()
                        showBanner(if (crit) "CRIT BY $shooter!" else "HIT BY $shooter!")
                    }
                }
            },
            onPlayerEliminated = { shooter, target ->
                runOnUiThread { showBanner("$shooter TAGGED $target!") }
            },
            onPowerupEffect = { type, sourceId, sourceName ->
                runOnUiThread {
                    if (type == "flash" && sourceId != mp.playerId) {
                        sound.playFlash()
                        triggerEmpFlash()
                        showBanner("FLASHED BY $sourceName!")
                    }
                }
            },
            onReloadComplete = { ammo ->
                runOnUiThread {
                    localAmmo.value = ammo
                    localReloading.value = false
                    sound.playReload()
                    showBanner("READY")
                }
            },
            onMatchEnded = { results ->
                runOnUiThread {
                    matchResults.value = results
                    cameraManager.cvEnabled = false
                    currentScreen.value = Screen.RESULTS
                }
            },
            onToast = { msg -> runOnUiThread { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() } }
        )

        // Silently link to live Render backend right away
        mp.connect(serverUrl.value)

        setContent {
            FantasticStrikeTheme {
                // Re-probe ARCore once if initial read says CHECKING
                LaunchedEffect(capabilities.value.arCoreStatus) {
                    if (capabilities.value.arCoreStatus == "CHECKING") {
                        delay(1200)
                        capabilities.value = motionHelper.probeCapabilities()
                    }
                }

                // Clear banner smoothly
                LaunchedEffect(bannerText.value) {
                    if (bannerText.value != null) {
                        delay(1100)
                        bannerText.value = null
                    }
                }

                // Animate active laser beam smoothly
                LaunchedEffect(laserProgress.value) {
                    if (laserProgress.value in 0f..0.99f) {
                        delay(22)
                        val next = laserProgress.value + 0.16f
                        laserProgress.value = if (next >= 1f) -1f else next
                    }
                }

                // Cool weapon heat gradually + tick Solo Drone physics at ~30 Hz
                LaunchedEffect(currentScreen.value) {
                    var lastMs = System.currentTimeMillis()
                    while (currentScreen.value == Screen.CAMERA_AR_SOLO || currentScreen.value == Screen.CAMERA_AR_MULTI) {
                        val now = System.currentTimeMillis()
                        val dt = ((now - lastMs) / 1000f).coerceIn(0.01f, 0.08f)
                        lastMs = now

                        if (localHeat.value > 0f) {
                            localHeat.value = (localHeat.value - dt * 0.28f).coerceAtLeast(0f)
                        }

                        if (currentScreen.value == Screen.CAMERA_AR_SOLO) {
                            soloTimeSec.value += dt
                            val (dmg, over) = soloEngine.update(dt, sensorYawDeg.value, sensorPitchDeg.value)
                            if (dmg > 0) {
                                triggerDamageFlash()
                                sound.playDamaged()
                                showBanner("DRONE HIT -$dmg")
                            }
                            soloVersion.value = now
                            if (over) {
                                soloResults.value = soloEngine.getResults()
                                currentScreen.value = Screen.RESULTS
                                break
                            }
                        }
                        delay(33)
                    }
                }

                // Reload timer
                LaunchedEffect(localReloading.value) {
                    if (localReloading.value) {
                        delay(selectedWeapon.value.reloadMs)
                        localAmmo.value = selectedWeapon.value.maxAmmo
                        localHeat.value = 0f
                        localReloading.value = false
                        sound.playReload()
                        showBanner("RELOADED")
                    }
                }

                val activeRoom = roomState.value
                val me = activeRoom?.players?.firstOrNull { it.id == mp.playerId }
                val nowMs = System.currentTimeMillis()
                val coolantCd = ((coolantReadyAt.value - nowMs) / 1000L).toInt().coerceAtLeast(0)
                val flashCd = ((flashReadyAt.value - nowMs) / 1000L).toInt().coerceAtLeast(0)

                val lockState = if (currentScreen.value == Screen.CAMERA_AR_MULTI) {
                    if (trackingMode.value == TrackingMode.DIRECT_PERSON) {
                        lockController.evaluateDirectPerson(latestPerson.value, nowMs, aiming.value)
                    } else if (activeRoom != null) {
                        lockController.evaluate(
                            detected = latestMarker.value,
                            nowMs = nowMs,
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
                } else {
                    TargetLockState()
                }

                when (currentScreen.value) {
                    Screen.SAFETY_GATE -> SafetyGateScreen(
                        hasCameraPermission = hasCameraPermission.value,
                        capabilities = capabilities.value,
                        onGrantCamera = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                        onContinue = { currentScreen.value = Screen.MAIN_MENU }
                    )

                    Screen.MAIN_MENU -> MainMenuScreen(
                        previewViewFactory = { pv ->
                            activePreviewView = pv
                            cameraManager.cvEnabled = false
                            cameraManager.start(this@MainActivity, pv)
                        },
                        connected = isConnected.value,
                        connectionLabel = connectionLabel.value,
                        playerName = playerName.value,
                        weapon = selectedWeapon.value,
                        trackingMode = trackingMode.value,
                        onStartSoloDrones = {
                            if (!hasCameraPermission.value) {
                                permissionLauncher.launch(Manifest.permission.CAMERA)
                            } else {
                                startSoloDrones()
                            }
                        },
                        onStartFreeForAll = { createMultiplayerRoom(GameMode.FFA) },
                        onStartTeamBattle = { createMultiplayerRoom(GameMode.TEAMS) },
                        onOpenLoadout = { currentScreen.value = Screen.LOADOUT },
                        onOpenJoin = {
                            uiError.value = null
                            mp.connect(serverUrl.value)
                            currentScreen.value = Screen.JOIN_ROOM
                        },
                        onOpenSettings = { currentScreen.value = Screen.SETTINGS }
                    )

                    Screen.LOADOUT -> LoadoutScreen(
                        selectedWeapon = selectedWeapon.value,
                        onSelect = {
                            selectedWeapon.value = it
                            sound.playWeaponFire(it)
                        },
                        onBack = { currentScreen.value = Screen.MAIN_MENU }
                    )

                    Screen.SETTINGS -> SettingsScreen(
                        playerName = playerName.value,
                        serverUrl = serverUrl.value,
                        connected = isConnected.value,
                        trackingMode = trackingMode.value,
                        soundEnabled = soundEnabled.value,
                        hapticsEnabled = hapticsEnabled.value,
                        capabilities = capabilities.value,
                        onNameChange = { playerName.value = it },
                        onServerUrlChange = { serverUrl.value = it },
                        onConnect = { mp.connect(serverUrl.value) },
                        onTrackingModeChange = { trackingMode.value = it },
                        onSoundToggle = {
                            soundEnabled.value = it
                            sound.soundEnabled = it
                        },
                        onHapticsToggle = {
                            hapticsEnabled.value = it
                            sound.hapticsEnabled = it
                        },
                        onOpenTestMarkers = {
                            showMyMarkerCard.value = false
                            currentScreen.value = Screen.MARKER_STUDIO
                        },
                        onBack = { currentScreen.value = Screen.MAIN_MENU }
                    )

                    Screen.MARKER_STUDIO -> MarkerStudioScreen(
                        roomCode = if (showMyMarkerCard.value && activeRoom != null) activeRoom.code else "PC2233",
                        customPayload = if (showMyMarkerCard.value) me?.markerPayload else null,
                        customTitle = if (showMyMarkerCard.value) "${me?.name ?: "YOU"} • ${me?.teamId?.label ?: ""}" else null,
                        onBack = {
                            currentScreen.value = if (showMyMarkerCard.value && activeRoom != null) Screen.LOBBY else Screen.SETTINGS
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
                            trackingMode = trackingMode.value,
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

                    Screen.CAMERA_AR_SOLO -> {
                        val tick = soloVersion.value // triggers redraw
                        @Suppress("UNUSED_EXPRESSION") tick
                        CameraCombatScreen(
                            isSoloMode = true,
                            trackingMode = trackingMode.value,
                            previewViewFactory = { pv ->
                                activePreviewView = pv
                                cameraManager.cvEnabled = false
                                cameraManager.start(this@MainActivity, pv)
                                motionHelper.startListening { yaw, pitch ->
                                    sensorYawDeg.value = yaw
                                    sensorPitchDeg.value = pitch
                                }
                            },
                            weapon = selectedWeapon.value,
                            drones = soloEngine.drones,
                            projectDrone = { d -> soloEngine.projectDrone(d, sensorYawDeg.value, sensorPitchDeg.value) },
                            offscreenDir = soloEngine.getNearestOffscreenDirection(sensorYawDeg.value),
                            wave = soloEngine.wave,
                            combo = soloEngine.combo,
                            timeSec = soloTimeSec.value,
                            lockState = TargetLockState(),
                            analysisFps = 0,
                            ammo = localAmmo.value,
                            maxAmmo = selectedWeapon.value.maxAmmo,
                            health = soloEngine.health,
                            maxHealth = soloEngine.maxHealth,
                            score = soloEngine.score,
                            heatRatio = localHeat.value,
                            timeRemaining = 0f,
                            reloading = localReloading.value,
                            aiming = aiming.value,
                            coolantCdSec = coolantCd,
                            flashCdSec = flashCd,
                            laserShotProgress = laserProgress.value,
                            lastShotTargetX = laserTargetX.value,
                            lastShotTargetY = laserTargetY.value,
                            damagedFlashActive = damagedFlashActive.value,
                            empFlashActive = empFlashActive.value,
                            countdownSec = 0,
                            bannerText = bannerText.value,
                            onToggleAim = { aiming.value = !aiming.value },
                            onFire = { fireSolo() },
                            onReload = { triggerReload(isSolo = true) },
                            onCoolant = { useCoolant(isSolo = true) },
                            onFlash = { useFlash(isSolo = true) },
                            onStop = {
                                motionHelper.stopListening()
                                currentScreen.value = Screen.MAIN_MENU
                            }
                        )
                    }

                    Screen.CAMERA_AR_MULTI -> CameraCombatScreen(
                        isSoloMode = false,
                        trackingMode = trackingMode.value,
                        previewViewFactory = { pv ->
                            activePreviewView = pv
                            cameraManager.trackingMode = trackingMode.value
                            cameraManager.cvEnabled = true
                            cameraManager.start(this@MainActivity, pv)
                            motionHelper.startListening { yaw, pitch ->
                                sensorYawDeg.value = yaw
                                sensorPitchDeg.value = pitch
                            }
                        },
                        weapon = selectedWeapon.value,
                        drones = emptyList(),
                        projectDrone = { null },
                        offscreenDir = 0,
                        wave = 1,
                        combo = 0,
                        timeSec = 0f,
                        lockState = lockState,
                        analysisFps = analysisFps.value,
                        ammo = localAmmo.value,
                        maxAmmo = selectedWeapon.value.maxAmmo,
                        health = me?.health ?: 100,
                        maxHealth = me?.maxHealth ?: 100,
                        score = me?.score ?: 0,
                        heatRatio = localHeat.value,
                        timeRemaining = activeRoom?.timeRemaining ?: 0f,
                        reloading = localReloading.value,
                        aiming = aiming.value,
                        coolantCdSec = coolantCd,
                        flashCdSec = flashCd,
                        laserShotProgress = laserProgress.value,
                        lastShotTargetX = laserTargetX.value,
                        lastShotTargetY = laserTargetY.value,
                        damagedFlashActive = damagedFlashActive.value,
                        empFlashActive = empFlashActive.value,
                        countdownSec = countdownSec.value,
                        bannerText = bannerText.value,
                        onToggleAim = { aiming.value = !aiming.value },
                        onFire = { fireMulti(lockState) },
                        onReload = { triggerReload(isSolo = false) },
                        onCoolant = { useCoolant(isSolo = false) },
                        onFlash = { useFlash(isSolo = false) },
                        onStop = {
                            motionHelper.stopListening()
                            cameraManager.cvEnabled = false
                            mp.leaveRoom()
                            roomState.value = null
                            currentScreen.value = Screen.MAIN_MENU
                        }
                    )

                    Screen.RESULTS -> {
                        val sRes = soloResults.value
                        val mRes = matchResults.value
                        if (sRes != null) {
                            SoloResultsScreen(
                                results = sRes,
                                onRetry = {
                                    soloResults.value = null
                                    startSoloDrones()
                                },
                                onMainMenu = {
                                    soloResults.value = null
                                    currentScreen.value = Screen.MAIN_MENU
                                }
                            )
                        } else if (mRes != null) {
                            ResultsScreen(
                                results = mRes,
                                localPlayerId = mp.playerId,
                                onBackToLobby = {
                                    matchResults.value = null
                                    currentScreen.value = Screen.LOBBY
                                },
                                onMainMenu = {
                                    matchResults.value = null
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
    }

    private fun prepareWeaponForCombat() {
        localAmmo.value = selectedWeapon.value.maxAmmo
        localHeat.value = 0f
        localReloading.value = false
        coolantReadyAt.value = 0L
        flashReadyAt.value = 0L
        latestPerson.value = null
        latestMarker.value = null
    }

    private fun startSoloDrones() {
        prepareWeaponForCombat()
        soloResults.value = null
        matchResults.value = null
        soloEngine.start()
        soloTimeSec.value = 0f
        cameraManager.cvEnabled = false
        motionHelper.startListening { yaw, pitch ->
            sensorYawDeg.value = yaw
            sensorPitchDeg.value = pitch
        }
        currentScreen.value = Screen.CAMERA_AR_SOLO
        showBanner("TURN TO HUNT DRONES!")
    }

    private fun createMultiplayerRoom(mode: GameMode) {
        mp.connect(serverUrl.value)
        mp.createRoom(playerName.value.ifBlank { "Striker" }, mode) { ok, err ->
            runOnUiThread {
                if (ok) {
                    uiError.value = null
                    currentScreen.value = Screen.LOBBY
                } else {
                    Toast.makeText(this@MainActivity, err ?: "Connecting to server...", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun fireSolo() {
        val w = selectedWeapon.value
        val now = System.currentTimeMillis()
        if (localReloading.value || now - lastFireMs.value < w.fireRateMs) return
        if (localAmmo.value <= 0) {
            sound.playEmptyClick()
            triggerReload(isSolo = true)
            return
        }

        lastFireMs.value = now
        localAmmo.value -= 1
        localHeat.value = (localHeat.value + w.heatPerShot).coerceAtMost(1f)
        sound.playWeaponFire(w)

        val outcome = soloEngine.fire(sensorYawDeg.value, sensorPitchDeg.value, w.damage)
        laserTargetX.value = outcome.screenX
        laserTargetY.value = outcome.screenY
        laserProgress.value = 0.01f

        if (outcome.hit) {
            if (outcome.destroyed) {
                sound.playExplosion()
                showBanner(if (outcome.isBoss) "BOSS DESTROYED +${outcome.earnedPoints}" else "DESTROYED +${outcome.earnedPoints}")
            } else {
                sound.playHit(crit = false)
            }
        }
        if (localAmmo.value <= 0) triggerReload(isSolo = true)
    }

    private fun fireMulti(lockState: TargetLockState) {
        val w = selectedWeapon.value
        val now = System.currentTimeMillis()
        if (localReloading.value || now - lastFireMs.value < w.fireRateMs) return
        if (localAmmo.value <= 0) {
            sound.playEmptyClick()
            triggerReload(isSolo = false)
            return
        }

        if (trackingMode.value == TrackingMode.QR_MARKER && !lockState.canFire) {
            sound.playBlocked()
            showBanner("LOCK ENEMY FIRST")
            return
        }

        lastFireMs.value = now
        localAmmo.value -= 1
        localHeat.value = (localHeat.value + w.heatPerShot).coerceAtMost(1f)
        sound.playWeaponFire(w)
        laserTargetX.value = 0.5f
        laserTargetY.value = 0.5f
        laserProgress.value = 0.01f

        // Direct No-QR mode sends hit only when ML Kit Pose locked onto a real person!
        if (trackingMode.value == TrackingMode.DIRECT_PERSON && !lockState.canFire) {
            if (localAmmo.value <= 0) triggerReload(isSolo = false)
            return
        }

        mp.sendShoot(
            targetMode = if (trackingMode.value == TrackingMode.DIRECT_PERSON) "direct" else "marker",
            markerPayload = lockState.parsedMarker?.payload ?: "",
            hitZone = lockState.hitZone,
            occlusionBlocked = false
        ) { ok, hit, crit, eliminated, reason ->
            runOnUiThread {
                if (hit) {
                    sound.playHit(crit)
                    showBanner(
                        when {
                            eliminated -> "ELIMINATED!"
                            crit -> "HEADSHOT CRIT!"
                            else -> "HIT CONFIRMED"
                        }
                    )
                } else if (!ok && reason.isNotBlank() && reason != "cooldown_active") {
                    sound.playBlocked()
                    showBanner(reason.uppercase().replace('_', ' '))
                }
            }
        }
        if (localAmmo.value <= 0) triggerReload(isSolo = false)
    }

    private fun triggerReload(isSolo: Boolean) {
        if (localReloading.value || localAmmo.value >= selectedWeapon.value.maxAmmo) return
        localReloading.value = true
        sound.playReload()
        if (!isSolo) mp.sendReload()
    }

    private fun useCoolant(isSolo: Boolean) {
        val now = System.currentTimeMillis()
        if (now < coolantReadyAt.value) return
        coolantReadyAt.value = now + 12_000L
        localHeat.value = 0f
        localReloading.value = false
        localAmmo.value = selectedWeapon.value.maxAmmo
        sound.playCoolant()
        showBanner("COOLANT BOOST!")
        if (!isSolo) mp.sendPowerup("coolant")
    }

    private fun useFlash(isSolo: Boolean) {
        val now = System.currentTimeMillis()
        if (now < flashReadyAt.value) return
        flashReadyAt.value = now + 15_000L
        sound.playFlash()
        if (isSolo) {
            soloEngine.applyEmpFlash()
            showBanner("DRONES STUNNED!")
        } else {
            mp.sendPowerup("flash")
            showBanner("EMP SENT!")
        }
    }

    private fun triggerDamageFlash() {
        damagedFlashActive.value = true
        window.decorView.postDelayed({ damagedFlashActive.value = false }, 220)
    }

    private fun triggerEmpFlash() {
        empFlashActive.value = true
        window.decorView.postDelayed({ empFlashActive.value = false }, 420)
    }

    private fun showBanner(msg: String) {
        bannerText.value = msg
    }

    override fun onResume() {
        super.onResume()
        if (hasCameraPermission.value && activePreviewView != null) {
            cameraManager.start(this, activePreviewView!!)
        }
    }

    override fun onPause() {
        super.onPause()
        cameraManager.stop()
        motionHelper.stopListening()
    }

    override fun onDestroy() {
        super.onDestroy()
        cameraManager.release()
        motionHelper.stopListening()
        sound.release()
        mp.disconnect()
    }
}
