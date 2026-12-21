# IMPLEMENTATION PLAN — FANTASTIC STRIKE (Native Android Camera Laser Tag)

**Current Stage:** Building native Android debug APK (Stages A–E implemented, backend verified, physical Vivo Y72 5G testing pending)

| Stage | Scope | Status |
| --- | --- | --- |
| **Phase 0** | Research *Light Wars AR* public info & write `docs/REFERENCE-GAME-ANALYSIS.md` | ✅ Done |
| **Stage A** | Windows dev environment audit (`docs/ENVIRONMENT-REPORT.md`) | ✅ Done |
| **Stage B** | Non-destructive archive of old 3D web client (`archive/`), adapt Node.js + Socket.IO backend for FFA (2–4) & Teams (3v3 / max 6), signed non-biometric markers, friendly-fire rejection, ammo/cooldown/duplicate/stale-shot rejection (`npm run test:backend` — 18/18 passed!) | ✅ Done |
| **Stage C** | Native Android Kotlin + Jetpack Compose project (`android/`) with Safety Gate, Camera/Sensor permissions, CameraX rear preview, lifecycle handling, and runtime ARCore/Depth check | ✅ Implemented (building APK) |
| **Stage D** | Modular `MarkerDetector` interface + offline `ZxingQrMarkerDetector` (with orientation & mirror sanity checks), `MarkerCodec`, `PlayerIdentityMapper`, `TeamIdentityMapper`, `TargetLockController`, and Test Marker Studio | ✅ Implemented (awaiting Vivo Y72 5G test) |
| **Stage E** | Lightweight 2D Camera Gameplay HUD & fictional 2D blaster overlay (`AIM`, `FIRE` lock-gated, `RELOAD`, `STOP`, ammo, health, timer, SFX, haptics) | ✅ Implemented |
| **Stage F** | Runtime ARCore & Depth API check with honest `OCCLUSION CHECK UNAVAILABLE` fallback | ✅ Implemented (runtime probe) |
| **Stage G** | Native Socket.IO client wired to backend (Room Create/Join, Team switch, Ready, Lobby, My QR Card, Live Shots/Hits/Score, Reconnect, Results) | ✅ Implemented (needs 2-phone live test) |
| **Physical Test #1** | Install `app-debug.apk` on **Vivo Y72 5G** and fill `docs/DEVICE-TEST-REPORT.md` | ⏳ Pending Physical Device |
| **Future Range Upgrade** | Optional AprilTag / ArUco detector behind `MarkerDetector` if QR range is limited on Vivo Y72 5G | ⏳ Pending Benchmark |
| **Future Phase 2** | MongoDB Atlas integration (accounts/history/leaderboards via `databaseInterface.js` — ask user for credentials when ready) | ⏳ Deferred |
