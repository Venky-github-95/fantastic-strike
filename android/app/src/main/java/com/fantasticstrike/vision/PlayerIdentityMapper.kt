package com.fantasticstrike.vision

import com.fantasticstrike.model.ParsedMarker
import com.fantasticstrike.model.PlayerInfo

/**
 * Resolves a verified marker payload strictly against registered match participants.
 * Never trusts a marker ID alone without confirming active room membership.
 */
class PlayerIdentityMapper {

    fun resolvePlayer(
        parsed: ParsedMarker,
        currentRoomCode: String,
        registeredPlayers: List<PlayerInfo>
    ): PlayerInfo? {
        if (!parsed.valid) return null
        if (parsed.roomCode != currentRoomCode.uppercase()) return null

        return registeredPlayers.firstOrNull { player ->
            player.markerId.equals(parsed.markerId, ignoreCase = true) &&
                player.teamId == parsed.teamId
        }
    }
}
