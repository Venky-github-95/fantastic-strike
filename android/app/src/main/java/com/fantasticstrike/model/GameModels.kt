package com.fantasticstrike.model

enum class Screen {
    SAFETY_GATE,
    MAIN_MENU,
    MARKER_STUDIO,
    JOIN_ROOM,
    LOBBY,
    CAMERA_GAME,
    RESULTS
}

enum class GameMode(val wireValue: String, val label: String) {
    FFA("ffa", "FREE FOR ALL (2-4)"),
    TEAMS("teams", "TEAM MODE (3v3)");

    companion object {
        fun fromWire(value: String?): GameMode =
            if (value == "teams") TEAMS else FFA
    }
}

enum class TeamId(val wireValue: String, val code: String, val label: String) {
    FFA("ffa", "F", "FREE FOR ALL"),
    TEAM_A("team_a", "A", "TEAM CYAN"),
    TEAM_B("team_b", "B", "TEAM MAGENTA");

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
    val centerXNorm: Float,     // 0f..1f in portrait screen space
    val centerYNorm: Float,     // 0f..1f in portrait screen space
    val widthNorm: Float,
    val heightNorm: Float,
    val tiltDegrees: Float,
    val isSuspiciousReflection: Boolean,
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
    val state: String, // lobby, countdown, playing, ended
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
    val statusText: String = "NO TARGET",
    val canFire: Boolean = false
)

data class DeviceCapabilities(
    val hasCamera: Boolean = true,
    val hasGyroscope: Boolean = false,
    val hasRotationVector: Boolean = false,
    val arCoreStatus: String = "CHECKING...",
    val depthSupported: Boolean = false,
    val occlusionLabel: String = "OCCLUSION CHECK UNAVAILABLE"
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
