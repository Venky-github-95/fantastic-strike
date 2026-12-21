package com.fantasticstrike.vision

import com.fantasticstrike.model.DetectedMarker
import com.fantasticstrike.model.GameMode
import com.fantasticstrike.model.MarkerClassification
import com.fantasticstrike.model.PlayerInfo
import com.fantasticstrike.model.TargetLockState
import kotlin.math.abs

/**
 * Computes strict target lock state.
 * Rules:
 * - FIRE is ONLY enabled when a registered ENEMY is actively tracked inside the aim zone.
 * - Teammates, self, unknown markers, wrong-room markers, suspicious reflections,
 *   and lost tracks immediately disable FIRE.
 */
class TargetLockController(
    private val identityMapper: PlayerIdentityMapper = PlayerIdentityMapper(),
    private val teamMapper: TeamIdentityMapper = TeamIdentityMapper(),
    private val lostTrackTimeoutMs: Long = 520L
) {

    fun evaluate(
        detected: DetectedMarker?,
        nowMs: Long,
        roomCode: String,
        mode: GameMode,
        localPlayer: PlayerInfo?,
        registeredPlayers: List<PlayerInfo>,
        aimingMode: Boolean,
        occlusionBlocked: Boolean
    ): TargetLockState {
        // Lost track timeout drops lock immediately
        if (detected == null || nowMs - detected.timestampMs > lostTrackTimeoutMs) {
            return TargetLockState(
                classification = MarkerClassification.NONE,
                statusText = "NO TARGET",
                canFire = false
            )
        }

        // Reflection / inverted orientation safeguard
        if (detected.isSuspiciousReflection) {
            return TargetLockState(
                classification = MarkerClassification.SUSPICIOUS_ORIENTATION,
                marker = detected,
                statusText = "INVALID ORIENTATION",
                canFire = false
            )
        }

        // Aim box tolerance (tighter when AIM mode is held)
        val aimToleranceX = if (aimingMode) 0.24f else 0.34f
        val aimToleranceY = if (aimingMode) 0.26f else 0.36f
        val dx = abs(detected.centerXNorm - 0.5f)
        val dy = abs(detected.centerYNorm - 0.5f)

        val parsed = MarkerCodec.parseAndVerify(detected.rawText)
        if (!parsed.valid) {
            return TargetLockState(
                classification = MarkerClassification.UNKNOWN_MARKER,
                marker = detected,
                parsedMarker = parsed,
                statusText = "UNKNOWN / NON-PLAYER",
                canFire = false
            )
        }

        if (parsed.roomCode != roomCode.uppercase()) {
            return TargetLockState(
                classification = MarkerClassification.WRONG_ROOM,
                marker = detected,
                parsedMarker = parsed,
                statusText = "WRONG ROOM MARKER",
                canFire = false
            )
        }

        val matched = identityMapper.resolvePlayer(parsed, roomCode, registeredPlayers)
        if (matched == null) {
            return TargetLockState(
                classification = MarkerClassification.UNKNOWN_MARKER,
                marker = detected,
                parsedMarker = parsed,
                statusText = "UNREGISTERED MARKER",
                canFire = false
            )
        }

        val classification = teamMapper.classify(mode, localPlayer, matched)
        if (classification == MarkerClassification.TEAMMATE) {
            return TargetLockState(
                classification = classification,
                matchedPlayer = matched,
                marker = detected,
                parsedMarker = parsed,
                statusText = "TEAMMATE: ${matched.name.uppercase()}",
                canFire = false
            )
        }

        if (classification == MarkerClassification.SELF) {
            return TargetLockState(
                classification = classification,
                matchedPlayer = matched,
                marker = detected,
                parsedMarker = parsed,
                statusText = "SELF MARKER",
                canFire = false
            )
        }

        if (occlusionBlocked) {
            return TargetLockState(
                classification = MarkerClassification.OCCLUDED,
                matchedPlayer = matched,
                marker = detected,
                parsedMarker = parsed,
                statusText = "OBSTACLE BLOCKING",
                canFire = false
            )
        }

        val inCrosshair = dx <= aimToleranceX && dy <= aimToleranceY
        val targetReady = matched.alive && !matched.shielded && matched.connected
        val label = when {
            !matched.alive -> "ENEMY DOWN: ${matched.name.uppercase()}"
            matched.shielded -> "SHIELDED: ${matched.name.uppercase()}"
            !inCrosshair -> "ALIGN CROSSHAIR: ${matched.name.uppercase()}"
            else -> "LOCKED: ${matched.name.uppercase()}"
        }

        return TargetLockState(
            classification = MarkerClassification.ENEMY,
            matchedPlayer = matched,
            marker = detected,
            parsedMarker = parsed,
            statusText = label,
            canFire = inCrosshair && targetReady
        )
    }
}
