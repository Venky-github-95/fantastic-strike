package com.fantasticstrike.vision

import com.fantasticstrike.model.DetectedMarker
import com.fantasticstrike.model.DetectedPerson
import com.fantasticstrike.model.GameMode
import com.fantasticstrike.model.MarkerClassification
import com.fantasticstrike.model.PlayerInfo
import com.fantasticstrike.model.TargetLockState
import kotlin.math.abs
import kotlin.math.hypot

/**
 * Dual-mode target lock controller:
 * 1) DIRECT_PERSON (No-QR): locks real-world human body/head directly from ML Kit Pose!
 * 2) QR_MARKER: strict signed FS1 marker verification for Team Mode accuracy.
 */
class TargetLockController(
    private val identityMapper: PlayerIdentityMapper = PlayerIdentityMapper(),
    private val teamMapper: TeamIdentityMapper = TeamIdentityMapper(),
    private val lostTrackTimeoutMs: Long = 520L
) {

    fun evaluateDirectPerson(
        person: DetectedPerson?,
        nowMs: Long,
        aimingMode: Boolean
    ): TargetLockState {
        if (person == null || nowMs - person.timestampMs > lostTrackTimeoutMs) {
            return TargetLockState(
                classification = MarkerClassification.NONE,
                statusText = "SCANNING",
                canFire = false
            )
        }

        // Check head critical hit zone first
        val headDist = hypot(0.5f - person.headXNorm, 0.5f - person.headYNorm)
        val headTol = person.headRadiusNorm * (if (aimingMode) 1.35f else 1.55f)
        val inHead = headDist <= headTol

        // Body torso lock box check
        val halfW = person.widthNorm * (if (aimingMode) 0.55f else 0.68f)
        val halfH = person.heightNorm * (if (aimingMode) 0.52f else 0.62f)
        val inBody = abs(0.5f - person.centerXNorm) <= halfW && abs(0.5f - person.centerYNorm) <= halfH

        val hitZone = if (inHead) "head" else "body"
        val locked = inHead || inBody
        val distLabel = "%.1fm".format(person.estDistanceMeters)
        val status = when {
            inHead -> "CRIT LOCK • $distLabel"
            inBody -> "TARGET LOCK • $distLabel"
            else -> "TRACKING • $distLabel"
        }

        return TargetLockState(
            classification = MarkerClassification.ENEMY,
            person = person,
            hitZone = hitZone,
            estDistanceMeters = person.estDistanceMeters,
            statusText = status,
            canFire = locked
        )
    }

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
        if (detected == null || nowMs - detected.timestampMs > lostTrackTimeoutMs) {
            return TargetLockState(
                classification = MarkerClassification.NONE,
                statusText = "SCANNING",
                canFire = false
            )
        }

        if (detected.isSuspiciousReflection) {
            return TargetLockState(
                classification = MarkerClassification.SUSPICIOUS_ORIENTATION,
                marker = detected,
                statusText = "INVALID ORIENTATION",
                canFire = false
            )
        }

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
                statusText = "WRONG ROOM",
                canFire = false
            )
        }

        val matched = identityMapper.resolvePlayer(parsed, roomCode, registeredPlayers)
            ?: return TargetLockState(
                classification = MarkerClassification.UNKNOWN_MARKER,
                marker = detected,
                parsedMarker = parsed,
                statusText = "UNREGISTERED",
                canFire = false
            )

        val classification = teamMapper.classify(mode, localPlayer, matched)
        if (classification == MarkerClassification.TEAMMATE) {
            return TargetLockState(
                classification = classification,
                matchedPlayer = matched,
                marker = detected,
                parsedMarker = parsed,
                statusText = "ALLY • ${matched.name.uppercase()}",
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
                statusText = "BLOCKED",
                canFire = false
            )
        }

        val inCrosshair = dx <= aimToleranceX && dy <= aimToleranceY
        val targetReady = matched.alive && !matched.shielded && matched.connected
        val label = when {
            !matched.alive -> "DOWN • ${matched.name.uppercase()}"
            matched.shielded -> "SHIELD • ${matched.name.uppercase()}"
            !inCrosshair -> "ALIGN • ${matched.name.uppercase()}"
            else -> "LOCKED • ${matched.name.uppercase()}"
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
