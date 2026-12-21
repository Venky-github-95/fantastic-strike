# DEVICE TEST REPORT — FANTASTIC STRIKE
## Physical Android Hardware Validation Log

**Test Device #1:** Vivo Y72 5G (`V2060`, Android 13, API 33, `arm64-v8a`)  
**Current Build:** Build #5 (`app-debug.apk`, `com.fantasticstrike`, v`2.0.0-alpha`, bundled offline **ML Kit Barhopper QR**)  
**Test Date:** December 20, 2026  

---

## 1. Confirmed Results on Vivo Y72 5G

| # | Test Case | Status | Device / Notes |
| --- | --- | --- | --- |
| 1 | APK installs cleanly via `adb` | ✅ **PASS** | Clean install across Builds #1–#5 |
| 2 | Safety Notice & Camera Permission flow | ✅ **PASS** | Works cleanly |
| 3 | Rear Camera Preview (`CameraX`) | ✅ **PASS** | Crisp portrait live feed |
| 4 | Rotation Vector & Gyroscope | ✅ **PASS** | Both `Available` |
| 5 | ARCore & Depth API runtime probe | ✅ **PASS (Honest Fallback)** | `ARCore: UNSUPPORTED`, `Depth Occlusion: Unavailable` → displays `OCCLUSION CHECK UNAVAILABLE` |
| 6 | PC Mobile Hotspot Backend (`192.168.137.1:3001`) | ✅ **PASS** | Green `ONLINE` badge verified |
| 7 | Offline ML Kit QR Marker Detection & Lock | ✅ **PASS (Build #5)** | Smooth **~13 CV FPS**, tight exact bounding box, **`PC2233`** fix confirmed working by user (`"work aaguthu"`) |
| 8 | `AIM`, `LOCK`/`FIRE`, `RLD`, `STOP` HUD layout | ✅ **PASS** | Single-line clean buttons; unobstructed center crosshair |
| 9 | Full matrix check (`TEAMMATE`, `WRONG ROOM`, `UNREGISTERED`, `RANDOM QR`, mirror test) | ⏳ Tomorrow | Verify all 5 cards explicitly & record |
| 10 | Distance & lighting benchmark (0.5m / 1m / 2m / 3m, paper printout) | ⏳ Tomorrow | Decide if AprilTag upgrade is needed |
| 11 | Battery & phone heat over 5–10 min session | ⏳ Tomorrow | — |
| 12 | Two-phone live multiplayer (FFA + Teams + friendly-fire rejection) | ⏳ Tomorrow | Deploy backend to Render or connect 2nd phone via PC hotspot |
| 13 | Phase 2 MongoDB Atlas integration | ⏳ Deferred | Will ask user for details when ready |

---

## 2. Key Fixes Completed Today
1. **Build #2:** Added center continuous auto-focus, fixed `AIM` button wrap, moved status pill off center crosshair, added ARCore `CHECKING` auto re-probe.
2. **Build #3:** Allowed natural phone tilt while preserving `cross <= 0f` mirror-reflection winding rejection.
3. **Build #4:** Upgraded detector to **bundled 100% offline Google ML Kit QR (Barhopper)** with `FILL_CENTER` coordinate mapping & `520ms` flicker-free lock smoothing (`13 CV FPS`).
4. **Build #5:** Fixed PoC room code alphabet mismatch (`"POC202"` contained excluded `O`/`0` → changed to valid `"PC2233"`), regenerated all 5 marker PNGs in `docs/markers/`.
