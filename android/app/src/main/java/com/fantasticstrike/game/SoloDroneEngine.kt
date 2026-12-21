package com.fantasticstrike.game

import com.fantasticstrike.model.SoloDrone
import com.fantasticstrike.model.SoloResults
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.random.Random

/**
 * Solo Room-Camera AR Drone Wave Engine (inspired by Light Wars AR Solo mode).
 * Anchors flying combat drones in 360° around your real physical room using phone gyro/rotation sensor!
 */
class SoloDroneEngine {
    var wave: Int = 1
        private set
    var score: Int = 0
        private set
    var health: Int = 100
        private set
    val maxHealth: Int = 100
    var dronesDestroyed: Int = 0
        private set
    var shotsFired: Int = 0
        private set
    var hits: Int = 0
        private set
    var combo: Int = 0
        private set
    var bestCombo: Int = 0
        private set
    var drones: List<SoloDrone> = emptyList()
        private set

    private var nextDroneId = 1
    private var lastHitMs = 0L
    private var referenceYawDeg: Float? = null
    private var elapsed = 0f

    // Assumed horizontal/vertical camera FOV in portrait mode
    private val fovXDeg = 52f
    private val fovYDeg = 76f

    fun start() {
        wave = 1
        score = 0
        health = maxHealth
        dronesDestroyed = 0
        shotsFired = 0
        hits = 0
        combo = 0
        bestCombo = 0
        elapsed = 0f
        nextDroneId = 1
        referenceYawDeg = null
        spawnWave(1)
    }

    private fun spawnWave(waveNum: Int) {
        val list = mutableListOf<SoloDrone>()
        val isBossWave = waveNum % 3 == 0
        val scoutCount = (2 + waveNum).coerceAtMost(6)

        for (i in 0 until scoutCount) {
            // Spread drones cleanly within reachable indoor turning arc (-95°..+95°)
            val angle = -85f + (170f * i / (scoutCount - 1).coerceAtLeast(1)) + Random.nextFloat() * 14f - 7f
            val pitch = Random.nextFloat() * 28f - 10f
            val hp = 45 + waveNum * 12
            list.add(
                SoloDrone(
                    id = nextDroneId++,
                    yawDeg = angle,
                    pitchDeg = pitch,
                    distanceMeters = 2.6f + Random.nextFloat() * 2.4f,
                    maxHp = hp,
                    hp = hp,
                    isBoss = false,
                    speedYaw = (if (Random.nextBoolean()) 1f else -1f) * (10f + waveNum * 2.2f),
                    attackCharge = Random.nextFloat() * 0.25f,
                    stunRemaining = 0f,
                    bobPhase = Random.nextFloat() * 6.28f
                )
            )
        }

        if (isBossWave) {
            val bossHp = 220 + waveNum * 45
            list.add(
                SoloDrone(
                    id = nextDroneId++,
                    yawDeg = 0f,
                    pitchDeg = 4f,
                    distanceMeters = 3.2f,
                    maxHp = bossHp,
                    hp = bossHp,
                    isBoss = true,
                    speedYaw = 14f,
                    attackCharge = 0f,
                    stunRemaining = 0f,
                    bobPhase = 0f
                )
            )
        }
        drones = list
    }

    fun relativeYaw(sensorYawDeg: Float): Float {
        if (referenceYawDeg == null) referenceYawDeg = sensorYawDeg
        return wrapAngle(sensorYawDeg - (referenceYawDeg ?: 0f))
    }

    fun update(dt: Float, sensorYawDeg: Float, sensorPitchDeg: Float): Pair<Int, Boolean> {
        elapsed += dt
        var damageTaken = 0
        val nowMs = System.currentTimeMillis()
        if (nowMs - lastHitMs > 3400L) combo = 0

        val updated = mutableListOf<SoloDrone>()
        for (d in drones) {
            if (d.stunRemaining > 0f) {
                updated.add(d.copy(stunRemaining = (d.stunRemaining - dt).coerceAtLeast(0f)))
                continue
            }

            var ny = d.yawDeg + d.speedYaw * dt
            var spd = d.speedYaw
            if (ny > 105f) {
                ny = 105f
                spd = -abs(spd)
            } else if (ny < -105f) {
                ny = -105f
                spd = abs(spd)
            }

            val chargeRate = if (d.isBoss) 0.14f else 0.085f + wave * 0.008f
            var charge = d.attackCharge + chargeRate * dt
            if (charge >= 1f) {
                charge = 0f
                val dmg = if (d.isBoss) 16 else 8
                damageTaken += dmg
                health = (health - dmg).coerceAtLeast(0)
            }

            updated.add(
                d.copy(
                    yawDeg = ny,
                    speedYaw = spd,
                    attackCharge = charge
                )
            )
        }
        drones = updated

        val gameOver = health <= 0
        if (!gameOver && drones.isEmpty()) {
            wave += 1
            // Small shield recovery between waves
            health = (health + 20).coerceAtMost(maxHealth)
            spawnWave(wave)
        }
        return Pair(damageTaken, gameOver)
    }

    /**
     * Projects a room-anchored drone onto normalized portrait screen coords (0..1, 0..1).
     * Returns null when behind the player.
     */
    fun projectDrone(drone: SoloDrone, sensorYawDeg: Float, sensorPitchDeg: Float): Triple<Float, Float, Float>? {
        val camYaw = relativeYaw(sensorYawDeg)
        val relYaw = wrapAngle(drone.yawDeg - camYaw)
        val bobPitch = sin((elapsed * 2.2f + drone.bobPhase).toDouble()).toFloat() * 3.5f
        val relPitch = (drone.pitchDeg + bobPitch) - sensorPitchDeg

        if (abs(relYaw) > 95f) return null

        val sx = 0.5f + (relYaw / fovXDeg)
        val sy = 0.5f - (relPitch / fovYDeg)
        val sizeNorm = (if (drone.isBoss) 0.34f else 0.21f) * (3.0f / drone.distanceMeters).coerceIn(0.65f, 1.4f)
        return Triple(sx, sy, sizeNorm)
    }

    /**
     * Returns -1 (turn left), +1 (turn right), or 0 (drone on screen) for top compass radar.
     */
    fun getNearestOffscreenDirection(sensorYawDeg: Float): Int {
        val camYaw = relativeYaw(sensorYawDeg)
        var bestDiff = 999f
        for (d in drones) {
            val diff = wrapAngle(d.yawDeg - camYaw)
            if (abs(diff) <= fovXDeg * 0.45f) return 0
            if (abs(diff) < abs(bestDiff)) bestDiff = diff
        }
        return if (bestDiff == 999f) 0 else if (bestDiff < 0) -1 else 1
    }

    fun applyEmpFlash() {
        drones = drones.map { it.copy(stunRemaining = 3.2f, attackCharge = 0f) }
    }

    data class ShotOutcome(
        val hit: Boolean,
        val destroyed: Boolean,
        val isBoss: Boolean,
        val screenX: Float,
        val screenY: Float,
        val earnedPoints: Int
    )

    fun fire(sensorYawDeg: Float, sensorPitchDeg: Float, damage: Int): ShotOutcome {
        shotsFired += 1
        var hitIdx = -1
        var hitX = 0.5f
        var hitY = 0.5f
        var bestDist = Float.MAX_VALUE

        for (i in drones.indices) {
            val d = drones[i]
            val proj = projectDrone(d, sensorYawDeg, sensorPitchDeg) ?: continue
            val (sx, sy, sizeNorm) = proj
            val dist = hypot(sx - 0.5f, sy - 0.5f)
            val hitRadius = sizeNorm * 0.62f
            if (dist <= hitRadius && dist < bestDist) {
                bestDist = dist
                hitIdx = i
                hitX = sx
                hitY = sy
            }
        }

        if (hitIdx < 0) {
            return ShotOutcome(false, false, false, 0.5f, 0.5f, 0)
        }

        val target = drones[hitIdx]
        val newHp = (target.hp - damage).coerceAtLeast(0)
        hits += 1
        combo += 1
        if (combo > bestCombo) bestCombo = combo
        lastHitMs = System.currentTimeMillis()

        val destroyed = newHp <= 0
        val pts = (if (destroyed) (if (target.isBoss) 500 else 150) else 25) *
            (1 + (combo / 4).coerceAtMost(3))
        score += pts

        drones = if (destroyed) {
            dronesDestroyed += 1
            drones.filterIndexed { idx, _ -> idx != hitIdx }
        } else {
            drones.mapIndexed { idx, d -> if (idx == hitIdx) d.copy(hp = newHp) else d }
        }

        return ShotOutcome(true, destroyed, target.isBoss, hitX, hitY, pts)
    }

    fun getResults(): SoloResults = SoloResults(
        score = score,
        waveReached = wave,
        dronesDestroyed = dronesDestroyed,
        shotsFired = shotsFired,
        hits = hits,
        bestCombo = bestCombo
    )

    private fun wrapAngle(deg: Float): Float {
        var a = deg % 360f
        if (a > 180f) a -= 360f
        if (a < -180f) a += 360f
        return a
    }
}
