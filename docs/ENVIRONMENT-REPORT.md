# WINDOWS DEVELOPMENT ENVIRONMENT AUDIT
## FANTASTIC STRIKE — Native Android + Node.js Backend

**Audit Date:** December 20, 2026  
**Project Directory:** `D:\Fantastic -Strike` *(contains a space before `-Strike`)*  
**Mode:** Read-only inspection (no software installed, no PATH modified, no destructive changes made)

---

## 1. Installed Tools & Versions

| Tool / Component | Status | Exact Location / Version | Notes |
| --- | --- | --- | --- |
| **OS** | ✅ Installed | Windows 10 (`10.0.19045.2846`) | x64 |
| **Java JDK (Temurin)** | ✅ Installed | `D:\AndroidTools\jdk-21` (`OpenJDK 21.0.13.1 LTS`) | `JAVA_HOME` is set; both `java` and `javac` are on PATH |
| **Java JDK 17** | ⚠️ Not separately installed | — | Not required if using AGP `8.7+` + Gradle `8.11.1` targeting `jvmTarget = 17` on JDK 21 |
| **Android Studio** | ⚠️ Not installed | Checked standard `Program Files`, `LocalAppData`, JetBrains Toolbox | **Not a blocker** — command-line Gradle builds work fully without Android Studio GUI |
| **Android SDK (`ANDROID_HOME`)** | ✅ Installed | `C:\Users\admin\AppData\Local\Android\Sdk` | `ANDROID_SDK_ROOT` is empty (fine; AGP uses `ANDROID_HOME` and `local.properties`) |
| **SDK Platforms** | ✅ Installed | `android-35` (Android 15, API 35) | Ready for modern CameraX & Jetpack Compose builds |
| **SDK Build-Tools** | ✅ Installed | `34.0.0`, `35.0.0` | Ready |
| **SDK Command-Line Tools** | ✅ Installed | `cmdline-tools\latest` | Available |
| **SDK Platform-Tools (`adb`)** | ✅ Installed | `platform-tools\adb.exe` (`1.0.41` / `37.0.3-16887417`) | Ready for USB APK install & logcat |
| **Android SDK Licenses** | ✅ Accepted | 8 license files in `Sdk\licenses\` | No interactive license prompt blocker |
| **Gradle** | ✅ Cached & Present | `D:\AndroidTools\gradle-8.11.1` + wrapper cache `gradle-8.11.1-all` | Not on global `PATH`, which is fine when project includes `gradlew.bat` targeting `8.11.1` |
| **Node.js** | ✅ Installed | `v24.18.0` | Backend & tooling ready |
| **npm** | ✅ Installed | `11.16.0` | Backend ready |
| **Git** | ✅ Installed | `2.47.1.windows.2` | Ready (also `gh` CLI present in `D:\AndroidTools\gh`) |
| **Disk Space** | ✅ Plenty | Drive `D:` **112.17 GB free**, Drive `C:` **52.82 GB free** | Sufficient for Android build caches & APK artifacts |
| **Connected Android Device** | ⏳ None attached | `adb devices -l` returned empty list | Attach **Vivo Y72 5G** via USB with Developer Options + USB Debugging when ready to test |

---

## 2. Android Build Readiness

**Status: READY FOR COMMAND-LINE APK BUILDS (no mandatory installs needed).**

- We can scaffold a **Gradle Kotlin DSL** native Android project (`android/`) using:
  - **Gradle:** `8.11.1` (already cached locally!)
  - **JDK:** `OpenJDK 21` (`D:\AndroidTools\jdk-21`) with Java/Kotlin bytecode target `17`
  - **compileSdk / targetSdk:** `35` (already installed!)
  - **minSdk:** `24` (Android 7.0 — broad CameraX compatibility; covers **Vivo Y72 5G**)
- **No system PATH modification** is required.
- Note: **Android Studio** is optional (only helpful if you later want a visual GUI Layout Inspector / Device Emulator).

---

## 3. Existing Project Inspection (`D:\Fantastic -Strike`)

### Current Running Service
- Node.js server (`server/src/index.js`) is currently running in the background on `http://0.0.0.0:3001` (`/health` returns `status: ok`, `databaseConnected: false`).

### Reusable Existing Components (Preserve!)
| File | Reuse Plan |
| --- | --- |
| `server/src/index.js` | **Reuse** — Express + HTTP + Socket.IO server, Helmet, CORS, `/health`, `/api/info`, graceful shutdown |
| `server/src/config/env.js` | **Reuse** — `PORT`, `HOST=0.0.0.0`, `NODE_ENV`, `CORS_ORIGIN` |
| `server/src/middleware/rateLimiter.js` | **Reuse** — Per-socket sliding window event rate limiter |
| `server/src/repositories/databaseInterface.js` | **Reuse** — Phase 2 MongoDB Atlas repository interface stub (unchanged, not connected yet) |
| `server/src/rooms/roomManager.js` | **Adapt** — Keep room codes, lobby, ready state, host migration, reconnect grace window; upgrade to support **FFA (2–4)** & **Team Mode (up to 6: 3v3)** and **marker token registration** |
| `server/src/game/matchEngine.js` | **Adapt** — Remove virtual 3D arena movement/raycast logic; replace with **camera-tag authoritative rules**: friendly-fire rejection, ammo, reload, fire cooldown, duplicate/stale shot rejection, health, score, timer, respawn/elim |
| `server/src/players/playerFactory.js` | **Adapt** — Add `teamId` (`ffa` / `team_a` / `team_b`) and `markerId` (non-biometric unique match token) |
| `server/src/socket/registerHandlers.js` | **Adapt** — Replace 3D movement inputs with camera-tag events (no video/images ever accepted!) |
| `shared/events/socketEvents.js` | **Adapt** — Shared event contract for Android & Server |
| `shared/validation/validators.js` | **Adapt** — Add team/marker/shot-sequence validation; keep name/room code sanitization |
| `render.yaml`, `.env.example`, `.gitignore` | **Reuse & update** — Keep Render Web Service config; add Android build outputs (`android/.gradle`, `android/app/build`, `local.properties`) to `.gitignore` |

### Legacy Components to Archive (Do NOT Delete Until Approved)
| Path | Reason | Proposed Action |
| --- | --- | --- |
| `client/` (Three.js 3D virtual arena web app) | Prohibited by approved real-world camera concept | Move to `archive/client-3d-prototype/` (non-destructive!) |
| `shared/physics/arenaMath.js` | Virtual 3D arena AABB/cylinder math no longer used | Move to `archive/shared-3d-math/` (non-destructive!) |
| `shared/constants/gameConstants.js` | Contains 3D arena obstacle list | Replace with clean camera-tag constants (`FFA`, `TEAMS`, marker schema, weapon stats); archive old copy |

---

## 4. Missing / Optional Dependencies

| Item | Required? | Purpose | How to Install (Manual — Only If You Want) |
| --- | --- | --- | --- |
| **Android Studio** | Optional | Visual IDE, emulator, profiler | Download from `https://developer.android.com/studio` |
| **JDK 17** | Optional | Only if a specific library demands JDK 17 instead of JDK 21 | Already fine with JDK 21 (`jvmTarget = 17`) |
| **Vivo Y72 5G USB Driver / Debugging** | Needed for Stage D physical test | Install debug APK & view `adb logcat` | Enable *Developer options → USB debugging* on phone, connect USB cable, accept RSA prompt |
| **Gradle Android Dependencies (Maven Central / Google Maven)** | Fetched automatically at build time | Kotlin, Jetpack Compose, CameraX, ZXing/ML Kit QR barcode decoder, Socket.IO Java client, optional ARCore SDK | Downloaded automatically into `%USERPROFILE%\.gradle\caches\` on first `gradlew` build (zero system install) |
| **Network/SSL Note** | Advisory | Earlier `npm install` hit transient `ERR_SSL_DECRYPTION_FAILED_OR_BAD_RECORD_MAC` on parallel downloads | If Gradle hits similar TLS hiccups, use `--max-workers=1` or retry |

---

## 5. Technical Blockers & Honest Risks

1. **No Blocker for Stage B/C/D Build:** JDK 21 + Android SDK 35 + Build-Tools 35 + cached Gradle 8.11.1 + `adb` are all present and ready!
2. **Vivo Y72 5G ARCore / Depth API Unknown:** We will **not** assume ARCore or Depth API support on Vivo Y72 5G — the app must check `ArCoreApk.checkAvailability()` and `Session.isDepthSupported()` at runtime and display `OCCLUSION CHECK UNAVAILABLE` cleanly if unsupported.
3. **Physical Device Not Yet Connected:** `adb devices` is empty. First camera & marker-detection proof-of-concept validation requires connecting the **Vivo Y72 5G** (or installing the built APK via file transfer).
4. **QR vs. AprilTag Trade-off for Prototype v1:**
   - **Standard QR Code (via ML Kit Barcode / ZXing):** Fast, native, reliable payload decoding (`FS1|<room>|<playerId>|<teamId>|<sig>`), built-in Reed-Solomon error correction, **AND** orientation/mirror check. However, QR codes have dense modules at longer distances (>3–4 m indoors).
   - **AprilTag / High-Contrast ArUco-style Marker:** Better detection range & angle tolerance from further away, smaller data payload (simple integer ID mapped via server room table!), **explicitly rejects mirrored reflections** (orientation-sensitive grid!).
   - **Recommendation:** Implement modular `MarkerDetector` interface so we can ship **QR Marker Decoder** first (zero heavy native C++/OpenCV `.so` bloat!) **and** benchmark/swap an **AprilTag/OpenCV detector** if range testing on Vivo Y72 5G shows QR range is too short!
5. **Space in Project Path (`D:\Fantastic -Strike`):** Gradle and PowerShell handle spaces cleanly when paths are quoted; we will keep all scripts properly quoted and test the build end-to-end.

---

## 6. Exact Next Steps (Pending Your Approval)

1. **Archive** `client/` and `shared/physics/arenaMath.js` into `archive/` (non-destructive backup).
2. **Update `.gitignore`** for Android build files + `local.properties`.
3. **Adapt Backend (Stage B):** Update `shared/` and `server/` for FFA (2–4), Teams (up to 6 / 3v3), player marker registration, friendly-fire rejection, ammo/reload/cooldown/duplicate-shot validation — verify with automated multi-client Socket.IO test (zero MongoDB, zero camera frames).
4. **Scaffold Native Android App (Stage C/D — PoC First!):** Create `D:\Fantastic -Strike\android\` with CameraX rear-camera preview, `MarkerDetector` (QR payload + mirror/orientation validation), `PlayerIdentityMapper`, `TeamIdentityMapper`, `TargetLockController`, and a **printable/test marker generator page or PNG set** so you can immediately test on your **Vivo Y72 5G**!
5. **Build Debug APK** via Gradle Wrapper (`gradlew.bat assembleDebug`) and report exact install steps.
