package com.fantasticstrike.model

enum class Screen {
    SAFETY_GATE,
    MAIN_MENU,
    LOADOUT,
    JOIN_ROOM,
    LOBBY,
    MARKER_STUDIO,
    SETTINGS,
    CAMERA_AR_SOLO,
    CAMERA_AR_MULTI,
    RESULTS
}

enum class TrackingMode(val label: String, val shortLabel: String) {
    DIRECT_PERSON("DIRECT PERSON LOCK (NO QR)", "NO-QR"),
    QR_MARKER("SIGNED QR MARKERS (TEAM STRICT)", "QR-ID")
}

enum class WeaponId(
    val displayName: String,
    val roleLabel: String,
    val maxAmmo: Int,
    val fireRateMs: Long,
    val damage: Int,
    val reloadMs: Long,
    val heatPerShot: Float,
    val boltColorHex: Long
) {
    PULSE_9(
        displayName = "PULSE-9",
        roleLabel = "SIDEARM • BALANCED",
        maxAmmo = 12,
        fireRateMs = 260L,
        damage = 25,
        reloadMs = 1300L,
        heatPerShot = 0.11f,
        boltColorHex = 0xFF00F5FF
    ),
    VOLT_X(
        displayName = "VOLT-X",
        roleLabel = "REPEATER • RAPID",
        maxAmmo = 24,
        fireRateMs = 125L,
        damage = 16,
        reloadMs = 1750L,
        heatPerShot = 0.085f,
        boltColorHex = 0xFFB8FF00
    ),
    RAIL_7(
        displayName = "RAIL-7",
        roleLabel = "PRECISION • HEAVY",
        maxAmmo = 6,
        fireRateMs = 680L,
        damage = 55,
        reloadMs = 1950L,
        heatPerShot = 0.28f,
        boltColorHex = 0xFFFF4D2D
    )
}

enum class GameMode(val wireValue: String, val label: String) {
    FFA("ffa", "FREE FOR ALL"),
    TEAMS("teams", "TEAM BATTLE");

    companion object {
        fun fromWire(value: String?): GameMode =
            if (value == "teams") TEAMS else FFA
    }
}

enum class TeamId(val wireValue: String, val code: String, val label: String) {
    FFA("ffa", "F", "FFA"),
    TEAM_A("team_a", "A", "CYAN SQUAD"),
    TEAM_B("team_b", "B", "FLARE SQUAD");

    companion object {
        fun fromWire(value: String?): TeamId = when (value) {
            "team_a" -> TEAM_A
            "team_b" -> TEAM_B
            else -> FFA
        }

        fun fromCode(code: String?): TeamId? = when (code?.uppercase()) {
            "F" -> FFA
            "A" -> TEAM_A
            "B" -> TEAM_B
            else -> null
        }
    }
}

enum class MarkerClassification {
    NONE,
    ENEMY,
    TEAMMATE,
    SELF,
    UNKNOWN_MARKER,
    WRONG_ROOM,
    SUSPICIOUS_ORIENTATION,
    OCCLUDED
}

data class ParsedMarker(
    val valid: Boolean,
    val roomCode: String = "",
    val markerId: String = "",
    val teamId: TeamId? = null,
    val payload: String = "",
    val reason: String = ""
)

data class DetectedMarker(
    val rawText: String,
    val centerXNorm: Float,
    val centerYNorm: Float,
    val widthNorm: Float,
    val heightNorm: Float,
    val tiltDegrees: Float,
    val isSuspiciousReflection: Boolean,
    val timestampMs: Long
)

data class DetectedPerson(
    val centerXNorm: Float,
    val centerYNorm: Float,
    val widthNorm: Float,
    val heightNorm: Float,
    val headXNorm: Float,
    val headYNorm: Float,
    val headRadiusNorm: Float,
    val estDistanceMeters: Float,
    val confidence: Float,
    val timestampMs: Long
)

data class PlayerInfo(
    val id: String,
    val name: String,
    val teamId: TeamId,
    val colorHex: String,
    val markerId: String,
    val markerPayload: String,
    val isHost: Boolean,
    val ready: Boolean,
    val connected: Boolean,
    val health: Int = 100,
    val maxHealth: Int = 100,
    val alive: Boolean = true,
    val shielded: Boolean = false,
    val respawnInSeconds: Float = 0f,
    val ammo: Int = 10,
    val maxAmmo: Int = 10,
    val reloading: Boolean = false,
    val score: Int = 0,
    val eliminations: Int = 0,
    val deaths: Int = 0,
    val hits: Int = 0,
    val shotsFired: Int = 0
)

data class RoomState(
    val code: String,
    val mode: GameMode,
    val state: String,
    val hostId: String,
    val minPlayers: Int,
    val maxPlayers: Int,
    val maxPerTeam: Int,
    val scoreLimit: Int,
    val timeRemaining: Float,
    val teamAScore: Int = 0,
    val teamBScore: Int = 0,
    val players: List<PlayerInfo> = emptyList()
)

data class TargetLockState(
    val classification: MarkerClassification = MarkerClassification.NONE,
    val matchedPlayer: PlayerInfo? = null,
    val marker: DetectedMarker? = null,
    val parsedMarker: ParsedMarker? = null,
    val person: DetectedPerson? = null,
    val hitZone: String = "body", // "head" or "body"
    val estDistanceMeters: Float? = null,
    val statusText: String = "SCANNING",
    val canFire: Boolean = false
)

data class DeviceCapabilities(
    val hasCamera: Boolean = true,
    val hasGyroscope: Boolean = false,
    val hasRotationVector: Boolean = false,
    val arCoreStatus: String = "CHECKING",
    val depthSupported: Boolean = false,
    val occlusionLabel: String = "OPTICAL MODE"
)

data class RankingRow(
    val rank: Int,
    val id: String,
    val name: String,
    val teamId: TeamId,
    val colorHex: String,
    val score: Int,
    val eliminations: Int,
    val deaths: Int,
    val accuracy: Int
)

data class MatchResults(
    val mode: GameMode,
    val isDraw: Boolean,
    val winnerName: String,
    val winnerId: String?,
    val winningTeamId: TeamId?,
    val teamAScore: Int,
    val teamBScore: Int,
    val durationSeconds: Int,
    val reason: String,
    val rankings: List<RankingRow>
)

data class SoloDrone(
    val id: Int,
    val yawDeg: Float,       // World angle relative to room starting heading (-180..180)
    val pitchDeg: Float,     // Vertical angle (-30..35)
    val distanceMeters: Float,
    val maxHp: Int,
    val hp: Int,
    val isBoss: Boolean,
    val speedYaw: Float,
    val attackCharge: Float, // 0..1 -> fires at player when reaches 1
    val stunRemaining: Float,
    val bobPhase: Float
)

data class SoloResults(
    val score: Int,
    val waveReached: Int,
    val dronesDestroyed: Int,
    val shotsFired: Int,
    val hits: Int,
    val bestCombo: Int
)
