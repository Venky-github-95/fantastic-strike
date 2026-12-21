# FANTASTIC STRIKE

**Real-World Camera-Based Multiplayer Laser Tag** — Native **Android (Kotlin + Jetpack Compose + CameraX)** app with an authoritative **Node.js + Express + Socket.IO** backend.

> **Important Concept Difference:**  
> This is **NOT** a virtual 3D arena shooter, **NOT** a PUBG-style map, and has **NO** 3D walking avatars.  
> The **live Android rear camera feed** is the main gameplay screen. Players hold their phones like virtual laser blasters in a private physical room, aim at registered opponents wearing non-biometric player markers, and press **FIRE** to send server-validated laser-tag hits.

---

- **Live Production Backend (Render.com Free, Singapore):** `https://fantastic-strike-server.onrender.com` (`/health` verified)
- **GitHub Repository:** `https://github.com/Venky-github-95/fantastic-strike`

---

## Documentation Index

- [docs/REFERENCE-GAME-ANALYSIS.md](docs/REFERENCE-GAME-ANALYSIS.md) — Phase 0 public reference analysis & architecture
- [docs/ENVIRONMENT-REPORT.md](docs/ENVIRONMENT-REPORT.md) — Windows dev environment & SDK audit
- [docs/IMPLEMENTATION-PLAN.md](docs/IMPLEMENTATION-PLAN.md) — Staged rollout status
- [docs/DEVICE-TEST-REPORT.md](docs/DEVICE-TEST-REPORT.md) — Vivo Y72 5G physical-device validation log

---

## Architecture Overview

```text
Fantastic -Strike/
  android/                  # Native Android Kotlin + Jetpack Compose app
    app/src/main/java/com/fantasticstrike/
      MainActivity.kt       # Lifecycle, permissions, screen flow, PoC + online state
      camera/               # CameraX rear Preview + throttled YUV ImageAnalysis (100% local!)
      vision/               # MarkerCodec, MarkerDetector (ZXing QR), PlayerIdentityMapper,
                            #   TeamIdentityMapper, TargetLockController
      sensors/              # SensorManager (rotation/gyro) + runtime ARCore/Depth probe
      audio/                # Procedural AudioTrack SFX + Vibrator haptics
      multiplayer/          # Socket.IO client (JSON events only — ZERO video/images!)
      ui/                   # Safety gate, Menu, Marker Studio, Lobby, Live Camera HUD, Results
  server/                   # Authoritative Node.js + Express + Socket.IO backend
    src/
      config/               # Environment variables (PORT, HOST=0.0.0.0, CORS_ORIGIN)
      game/                 # MatchEngine (friendly-fire, ammo, reload, cooldown, stale/dup shot checks)
      middleware/           # Per-socket event rate limiter
      players/              # Player state & signed non-biometric marker generator
      repositories/         # Future MongoDB Atlas interface stub (NOT connected yet)
      rooms/                # In-memory FFA (2–4) & Team Mode (3v3 / max 6) rooms
      socket/               # Validated Socket.IO event handlers
      index.js              # Express + HTTP + Socket.IO entrypoint (/health, /api/info)
    tests/
      verifyBackend.mjs     # Automated 18-check multiplayer & anti-cheat test suite
  shared/                   # Shared constants, Socket.IO event contract, marker codec & validators
  archive/                  # Non-destructive archive of earlier legacy 3D web prototype
  render.yaml               # Render.com single Web Service Blueprint
  .env.example              # Environment variable placeholders only
```

---

## Player Identity & Team Mapping (Option A — Non-Biometric Markers)

- **Zero facial recognition, zero biometrics, zero video uploads.**
- Each registered player in a match receives a unique signed marker payload:
  ```text
  FS1|<ROOM_CODE>|<MARKER_ID>|<TEAM_CODE>|<CHECKSUM4>
  ```
- **Target Classification Rules (enforced on-device AND on server):**
  1. **Registered Enemy:** Shows `ENEMY` / `LOCKED` reticle → `FIRE` enabled only when aligned, alive, unshielded, and tracked.
  2. **Registered Teammate:** Shows `TEAMMATE` → `FIRE` strictly disabled & server rejects `friendly_fire`.
  3. **Unknown / Random / Tampered / Wrong-Room Marker:** Shows `UNKNOWN / NON-PLAYER` or `WRONG ROOM MARKER` → `FIRE` disabled.
  4. **Unregistered Person (no marker):** Never targetable.
  5. **Lost Tracking (~0.5s timeout) or Suspicious Orientation / Reflection:** Immediately drops lock & disables `FIRE`.
- **Modular Swappability:** `MarkerDetector` is an interface (`ZxingQrMarkerDetector` for offline Prototype v1). If physical range benchmarking on **Vivo Y72 5G** shows longer range is needed, an AprilTag/ArUco detector can be plugged in cleanly.

---

## Depth & Occlusion Limitations

- The app probes **ARCore** and **Depth API** strictly at runtime (`android:value="optional"` in manifest — never crashes on non-ARCore phones).
- If unsupported or unavailable, the HUD honestly displays **`OCCLUSION CHECK UNAVAILABLE`**.
- Software Depth-from-Motion degrades when players stay stationary, so we do **not** claim full obstacle detection on unsupported devices.
- Physical **opaque walls/furniture naturally block the camera from seeing markers**, preventing target locks behind real cover.

---

## Development Environment (Windows PowerShell)

### Backend Setup & Testing
```powershell
cd "D:\Fantastic -Strike"
npm install
npm start                # Starts backend on http://0.0.0.0:3001
npm run test:backend     # Runs 18 automated multiplayer & security checks
```

### Build Native Android Debug APK (No Android Studio GUI Required)
Verified installed on this PC: `D:\AndroidTools\jdk-21` (OpenJDK 21), `C:\Users\admin\AppData\Local\Android\Sdk` (API 35), `D:\AndroidTools\gradle-8.11.1`.

```powershell
& "D:\AndroidTools\gradle-8.11.1\bin\gradle.bat" -p "D:\Fantastic -Strike\android" assembleDebug --no-daemon
```
Output APK:
```text
D:\Fantastic -Strike\android\app\build\outputs\apk\debug\app-debug.apk
```

### Install APK on Android Phone (USB Debugging)
```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r "D:\Fantastic -Strike\android\app\build\outputs\apk\debug\app-debug.apk"
```
*(Or copy `app-debug.apk` directly onto the phone and install it manually with "Install unknown apps" allowed for your file manager.)*

---

## First Testing Steps (Vivo Y72 5G)

1. Open **FANTASTIC STRIKE** on the phone → review **Safety Notice** → grant **Camera Permission**.
2. Check the **Device Check** section (camera, gyro, rotation sensor, ARCore, Depth API).
3. On a 2nd phone (or printed paper), tap **TEST MARKERS** to display the signed `FS1` QR cards (`ENEMY`, `TEAMMATE`, `WRONG ROOM`, `UNREGISTERED`, `RANDOM QR`).
4. On **Vivo Y72 5G**, tap **CAMERA POC** and point at each card to confirm:
   - Live rear camera preview works.
   - `ENEMY` unlocks `FIRE`.
   - `TEAMMATE`, `WRONG ROOM`, `UNREGISTERED`, and `RANDOM QR` keep `FIRE` locked.
   - Removing the marker immediately clears lock.
5. Record all findings in [docs/DEVICE-TEST-REPORT.md](docs/DEVICE-TEST-REPORT.md).

---

## Two-Device Multiplayer Testing

1. Run backend on PC (`npm start`) **or** deploy to Render.com (recommended so any Wi-Fi / 4G / 5G works!).
2. On both Android phones, enter the **Server URL** (e.g., `https://your-app.onrender.com` or PC hotspot IP `http://192.168.137.1:3001`) and tap **LINK**.
3. Phone 1 creates **FREE FOR ALL (2–4)** or **TEAM MODE (3v3)** room → shares 6-char code.
4. Phone 2 joins with the room code, picks team (in Team Mode), displays **SHOW MY QR MARKER CARD** on a spare screen/printout (or swap during tests), marks **READY UP**.
5. Host taps **START MATCH**.

---

## Render.com Deployment (Backend Only)

1. Push repo to GitHub.
2. In Render Dashboard → **New + → Web Service** (or **Blueprint** using `render.yaml`):
   - **Runtime:** `Node`
   - **Build Command:** `npm install --omit=dev`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
   - **Env Vars:** `NODE_ENV=production`, `HOST=0.0.0.0`, `CORS_ORIGIN=` (empty)
3. Note: Free Render services sleep when idle; in-memory rooms reset on restarts.

---

## Privacy & Safety Rules

- Play **ONLY** in a private, clear, enclosed space with permission.
- Players stay **STATIONARY** during rounds and only turn in place to aim.
- **NEVER** use in public roads, crowds, or near stairs/obstacles.
- Camera frames are processed **100% locally** — **16 KB payload limit** on the backend explicitly blocks media uploads.
- Always-visible **STOP** button releases the camera immediately.

---

## Future MongoDB Integration (Phase 2 — Not Connected)

`server/src/repositories/databaseInterface.js` holds the clean repository stub for future player profiles, match history, scores, and leaderboards. **Do NOT store camera frames, tracking data, or per-frame events in MongoDB.**

---

## Known Limitations & Honest Status

- **Backend (`npm run test:backend`):** 18/18 automated tests passed (FFA 4-player cap, Teams 3v3, friendly-fire rejection, cooldown, duplicate/stale shot rejection, wrong-room/unregistered/tampered marker rejection, media upload block, occlusion flag, reload, reconnect).
- **Physical Android tests:** **Pending** — not yet verified on **Vivo Y72 5G** or a 2nd physical phone.
- **QR detection range:** Needs real-world lighting/distance benchmarking; AprilTag/ArUco upgrade path is ready via `MarkerDetector`.
- **Occlusion:** Depends on device ARCore Depth API support and camera motion; displays `OCCLUSION CHECK UNAVAILABLE` when unsupported.
- **No horizontal scaling yet:** Active rooms live in server memory; Redis adapter needed for multi-instance scaling.
