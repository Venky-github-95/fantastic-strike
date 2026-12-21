package com.fantasticstrike.multiplayer

import com.fantasticstrike.model.GameMode
import com.fantasticstrike.model.MatchResults
import com.fantasticstrike.model.PlayerInfo
import com.fantasticstrike.model.RankingRow
import com.fantasticstrike.model.RoomState
import com.fantasticstrike.model.TeamId
import io.socket.client.Ack
import io.socket.client.IO
import io.socket.client.Socket
import org.json.JSONArray
import org.json.JSONObject
import java.net.URI
import java.util.UUID

/**
 * Native Android Socket.IO Client for FANTASTIC STRIKE.
 * Sends ONLY lightweight JSON match events — NEVER camera frames, images, or video.
 */
class MultiplayerClient(
    private val onConnectionStatus: (connected: Boolean, label: String) -> Unit,
    private val onRoomState: (RoomState) -> Unit,
    private val onCountdown: (Int) -> Unit,
    private val onMatchStarted: () -> Unit,
    private val onPlayerHit: (shooterName: String, targetId: String, targetName: String, damage: Int) -> Unit,
    private val onPlayerEliminated: (shooterName: String, targetName: String) -> Unit,
    private val onReloadComplete: (ammo: Int) -> Unit,
    private val onMatchEnded: (MatchResults) -> Unit,
    private val onToast: (String) -> Unit
) {
    private var socket: Socket? = null
    private var currentUrl: String = ""
    var playerId: String? = null
        private set
    var roomCode: String? = null
        private set
    private var reconnectToken: String? = null

    fun connect(serverUrl: String) {
        val clean = serverUrl.trim().trimEnd('/')
        if (clean.isEmpty()) {
            onConnectionStatus(false, "ENTER SERVER URL")
            return
        }
        if (socket != null && currentUrl == clean && socket?.connected() == true) {
            return
        }
        disconnect()
        currentUrl = clean
        onConnectionStatus(false, "CONNECTING...")

        try {
            val opts = IO.Options().apply {
                transports = arrayOf("websocket", "polling")
                reconnection = true
                reconnectionDelay = 1000
                timeout = 12000
            }
            val s = IO.socket(URI.create(clean), opts)
            socket = s

            s.on(Socket.EVENT_CONNECT) {
                onConnectionStatus(true, "ONLINE")
                // Auto-reconnect into active room if dropped
                if (roomCode != null && reconnectToken != null) {
                    val payload = JSONObject()
                        .put("roomCode", roomCode)
                        .put("reconnectToken", reconnectToken)
                    s.emit("room:reconnect", payload, Ack { args ->
                        val res = args.firstOrNull() as? JSONObject
                        if (res?.optBoolean("ok") == true) {
                            res.optJSONObject("room")?.let { onRoomState(parseRoom(it)) }
                            onToast("Reconnected to room $roomCode")
                        }
                    })
                }
            }

            s.on(Socket.EVENT_DISCONNECT) {
                onConnectionStatus(false, "RECONNECTING...")
            }

            s.on(Socket.EVENT_CONNECT_ERROR) {
                onConnectionStatus(false, "OFFLINE / UNREACHABLE")
            }

            s.on("room:state") { args ->
                (args.firstOrNull() as? JSONObject)?.let { onRoomState(parseRoom(it)) }
            }

            s.on("match:state") { args ->
                (args.firstOrNull() as? JSONObject)?.let { onRoomState(parseRoom(it)) }
            }

            s.on("match:countdown") { args ->
                val obj = args.firstOrNull() as? JSONObject
                if (obj != null) onCountdown(obj.optInt("seconds", 0))
            }

            s.on("match:started") {
                onMatchStarted()
            }

            s.on("game:playerHit") { args ->
                val obj = args.firstOrNull() as? JSONObject ?: return@on
                onPlayerHit(
                    obj.optString("shooterName", "Enemy"),
                    obj.optString("targetId", ""),
                    obj.optString("targetName", "Player"),
                    obj.optInt("damage", 25)
                )
            }

            s.on("game:playerEliminated") { args ->
                val obj = args.firstOrNull() as? JSONObject ?: return@on
                onPlayerEliminated(
                    obj.optString("shooterName", "Enemy"),
                    obj.optString("targetName", "Player")
                )
            }

            s.on("game:reloadComplete") { args ->
                val obj = args.firstOrNull() as? JSONObject ?: return@on
                onReloadComplete(obj.optInt("ammo", 10))
            }

            s.on("match:ended") { args ->
                (args.firstOrNull() as? JSONObject)?.let { onMatchEnded(parseResults(it)) }
            }

            s.on("server:error") { args ->
                val msg = (args.firstOrNull() as? JSONObject)?.optString("message")
                if (!msg.isNullOrBlank()) onToast(msg)
            }

            s.connect()
        } catch (e: Exception) {
            onConnectionStatus(false, "INVALID URL")
            onToast("Connection error: ${e.message}")
        }
    }

    fun isConnected(): Boolean = socket?.connected() == true

    fun createRoom(playerName: String, mode: GameMode, onResult: (ok: Boolean, error: String?) -> Unit) {
        val s = socket ?: return onResult(false, "Not connected")
        if (!s.connected()) return onResult(false, "Connect to server first")

        val payload = JSONObject()
            .put("playerName", playerName)
            .put("mode", mode.wireValue)

        s.emit("room:create", payload, Ack { args ->
            val res = args.firstOrNull() as? JSONObject
            if (res?.optBoolean("ok") == true) {
                playerId = res.optString("playerId")
                roomCode = res.optString("roomCode")
                reconnectToken = res.optString("reconnectToken")
                res.optJSONObject("room")?.let { onRoomState(parseRoom(it)) }
                onResult(true, null)
            } else {
                onResult(false, res?.optString("error") ?: "Failed to create room")
            }
        })
    }

    fun joinRoom(code: String, playerName: String, onResult: (ok: Boolean, error: String?) -> Unit) {
        val s = socket ?: return onResult(false, "Not connected")
        if (!s.connected()) return onResult(false, "Connect to server first")

        val payload = JSONObject()
            .put("roomCode", code.uppercase())
            .put("playerName", playerName)

        s.emit("room:join", payload, Ack { args ->
            val res = args.firstOrNull() as? JSONObject
            if (res?.optBoolean("ok") == true) {
                playerId = res.optString("playerId")
                roomCode = res.optString("roomCode")
                reconnectToken = res.optString("reconnectToken")
                res.optJSONObject("room")?.let { onRoomState(parseRoom(it)) }
                onResult(true, null)
            } else {
                onResult(false, res?.optString("error") ?: "Failed to join room")
            }
        })
    }

    fun selectTeam(teamId: TeamId) {
        socket?.emit("player:selectTeam", JSONObject().put("teamId", teamId.wireValue))
    }

    fun setReady(ready: Boolean) {
        socket?.emit("player:ready", JSONObject().put("ready", ready))
    }

    fun startMatch(onResult: (ok: Boolean, error: String?) -> Unit) {
        val s = socket ?: return onResult(false, "Not connected")
        s.emit("match:start", JSONObject(), Ack { args ->
            val res = args.firstOrNull() as? JSONObject
            if (res?.optBoolean("ok") == true) onResult(true, null)
            else onResult(false, res?.optString("error") ?: "Cannot start match")
        })
    }

    fun sendShoot(
        markerPayload: String,
        occlusionBlocked: Boolean,
        onResult: (ok: Boolean, hit: Boolean, eliminated: Boolean, reason: String, ammo: Int?) -> Unit
    ) {
        val s = socket ?: return onResult(false, false, false, "offline", null)
        val shotId = "s_${UUID.randomUUID().toString().take(12)}"
        val payload = JSONObject()
            .put("shotId", shotId)
            .put("clientTimestamp", System.currentTimeMillis())
            .put("markerPayload", markerPayload)
            .put("occlusionBlocked", occlusionBlocked)

        s.emit("game:shoot", payload, Ack { args ->
            val res = args.firstOrNull() as? JSONObject
            if (res == null) {
                onResult(false, false, false, "timeout", null)
            } else {
                val ammoVal = if (res.has("ammo")) res.optInt("ammo") else null
                onResult(
                    res.optBoolean("ok", false),
                    res.optBoolean("hit", false),
                    res.optBoolean("eliminated", false),
                    res.optString("reason", res.optString("error", "")),
                    ammoVal
                )
            }
        })
    }

    fun sendReload() {
        socket?.emit("game:reload", JSONObject())
    }

    fun leaveRoom() {
        socket?.emit("room:leave", JSONObject())
        roomCode = null
        playerId = null
        reconnectToken = null
    }

    fun disconnect() {
        socket?.disconnect()
        socket?.off()
        socket = null
    }

    private fun parseRoom(obj: JSONObject): RoomState {
        val playersArr = obj.optJSONArray("players") ?: JSONArray()
        val players = mutableListOf<PlayerInfo>()
        for (i in 0 until playersArr.length()) {
            val p = playersArr.getJSONObject(i)
            players.add(
                PlayerInfo(
                    id = p.optString("id"),
                    name = p.optString("name", "Striker"),
                    teamId = TeamId.fromWire(p.optString("teamId")),
                    colorHex = p.optString("colorHex", "#00E5FF"),
                    markerId = p.optString("markerId"),
                    markerPayload = p.optString("markerPayload"),
                    isHost = p.optBoolean("isHost"),
                    ready = p.optBoolean("ready"),
                    connected = p.optBoolean("connected", true),
                    health = p.optInt("health", 100),
                    maxHealth = p.optInt("maxHealth", 100),
                    alive = p.optBoolean("alive", true),
                    shielded = p.optBoolean("shielded", false),
                    respawnInSeconds = p.optDouble("respawnInSeconds", 0.0).toFloat(),
                    ammo = p.optInt("ammo", 10),
                    maxAmmo = p.optInt("maxAmmo", 10),
                    reloading = p.optBoolean("reloading", false),
                    score = p.optInt("score", 0),
                    eliminations = p.optInt("eliminations", 0),
                    deaths = p.optInt("deaths", 0),
                    hits = p.optInt("hits", 0),
                    shotsFired = p.optInt("shotsFired", 0)
                )
            )
        }
        val teamScores = obj.optJSONObject("teamScores")
        return RoomState(
            code = obj.optString("code"),
            mode = GameMode.fromWire(obj.optString("mode")),
            state = obj.optString("state", "lobby"),
            hostId = obj.optString("hostId"),
            minPlayers = obj.optInt("minPlayers", 2),
            maxPlayers = obj.optInt("maxPlayers", 4),
            maxPerTeam = obj.optInt("maxPerTeam", 3),
            scoreLimit = obj.optInt("scoreLimit", 10),
            timeRemaining = obj.optDouble("timeRemaining", 0.0).toFloat(),
            teamAScore = teamScores?.optInt("team_a", 0) ?: 0,
            teamBScore = teamScores?.optInt("team_b", 0) ?: 0,
            players = players
        )
    }

    private fun parseResults(obj: JSONObject): MatchResults {
        val arr = obj.optJSONArray("rankings") ?: JSONArray()
        val rows = mutableListOf<RankingRow>()
        for (i in 0 until arr.length()) {
            val r = arr.getJSONObject(i)
            rows.add(
                RankingRow(
                    rank = r.optInt("rank", i + 1),
                    id = r.optString("id"),
                    name = r.optString("name", "Striker"),
                    teamId = TeamId.fromWire(r.optString("teamId")),
                    colorHex = r.optString("colorHex", "#00E5FF"),
                    score = r.optInt("score", 0),
                    eliminations = r.optInt("eliminations", 0),
                    deaths = r.optInt("deaths", 0),
                    accuracy = r.optInt("accuracy", 0)
                )
            )
        }
        val ts = obj.optJSONObject("teamScores")
        val wt = obj.optString("winningTeamId", "").ifBlank { null }
        return MatchResults(
            mode = GameMode.fromWire(obj.optString("mode")),
            isDraw = obj.optBoolean("isDraw"),
            winnerName = obj.optString("winnerName", "DRAW"),
            winnerId = obj.optString("winnerId", "").ifBlank { null },
            winningTeamId = wt?.let { TeamId.fromWire(it) },
            teamAScore = ts?.optInt("team_a", 0) ?: 0,
            teamBScore = ts?.optInt("team_b", 0) ?: 0,
            durationSeconds = obj.optInt("durationSeconds", 0),
            reason = obj.optString("reason", "time_limit"),
            rankings = rows
        )
    }
}
