package com.fantasticstrike.vision

import com.fantasticstrike.model.GameMode
import com.fantasticstrike.model.MarkerClassification
import com.fantasticstrike.model.PlayerInfo

/**
 * Classifies a matched player relative to the local shooter.
 * Strictly protects teammates, self, and unregistered players.
 */
class TeamIdentityMapper {

    fun classify(
        mode: GameMode,
        localPlayer: PlayerInfo?,
        targetPlayer: PlayerInfo?
    ): MarkerClassification {
        if (targetPlayer == null) return MarkerClassification.UNKNOWN_MARKER
        if (localPlayer != null && targetPlayer.id == localPlayer.id) {
            return MarkerClassification.SELF
        }
        if (mode == GameMode.TEAMS && localPlayer != null && targetPlayer.teamId == localPlayer.teamId) {
            return MarkerClassification.TEAMMATE
        }
        return MarkerClassification.ENEMY
    }
}
