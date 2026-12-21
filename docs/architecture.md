# FANTASTIC STRIKE — Architecture & Expansion Notes

## 1. Shared Engine Design
Both Windows Desktop and Android Mobile browsers execute the exact same Three.js engine (`client/src/game/gameEngine.js`) and the exact same server-authoritative math (`shared/physics/arenaMath.js`).
Only the input layer differs:
- `desktopControls.js` (WASD + Mouse Pointer Lock + Click + R + Space/E + V + ESC)
- `mobileControls.js` (Multi-touch Pointer Events virtual joystick + look pad + Fire + Reload + Dash + Sprint + Camera toggle)

Both mutate a single `InputState` (`client/src/controls/inputAbstraction.js`).

## 2. Single Source of Truth for Collisions & Hitboxes
`shared/constants/gameConstants.js` defines `ARENA_CONFIG`, `ARENA_OBSTACLES`, `SPAWN_POINTS`, and `WEAPON_CONFIG`.
- The client builds 3D meshes directly from `ARENA_OBSTACLES`.
- The server validates movement bounds, wall sliding, and laser raycasts against the exact same `ARENA_OBSTACLES`.
- Hit detection runs exclusively on the server using ray-vs-AABB world occlusion + ray-vs-player-cylinder hit validation.

## 3. Phase 2: MongoDB Atlas Integration (Not Active Yet)
`server/src/repositories/databaseInterface.js` exposes a clean repository stub:
- `isConnected()`
- `saveMatchResult(matchSummary)`
- `getLeaderboard(limit)`
- `getPlayerProfile(playerId)`

When MongoDB Atlas is enabled later:
- Store **only** player accounts, profiles, match results, match history, leaderboards, and aggregate statistics.
- **Never** write per-frame movement, aiming, or individual laser shots to MongoDB.
- **Never** expose `MONGODB_URI` in frontend code or `VITE_` variables.

## 4. Phase 3: Camera / AR Readiness
`client/src/utils/arReadiness.js` isolates future camera/gyroscope features from normal 3D arena gameplay.
- Normal 3D arena mode never requests camera permissions.
- Camera frames are never uploaded to the server.
- No real-world human recognition is implemented in Phase 1.
- Browser camera access (`getUserMedia`) requires HTTPS or `localhost`.
- True world-scale AR tracking requires native ARCore/ARKit (e.g. via Capacitor Android plugin).

## 5. Future Capacitor Android APK Packaging
Because the frontend builds cleanly into `client/dist/` with relative PWA assets, wrapping with Capacitor later requires:
1. Installing `@capacitor/core`, `@capacitor/cli`, and `@capacitor/android`.
2. Setting `webDir: "client/dist"` in `capacitor.config.json`.
3. Configuring `VITE_BACKEND_URL` to your deployed Render HTTPS URL when building the native shell.

## 6. Horizontal Scaling Limitation (Important)
Phase 1 stores active rooms in Node.js process memory (`RoomManager`) for simplicity and free-tier Render deployment.
- Rooms do not survive server restarts or Render Free sleep cycles.
- To scale horizontally across multiple instances later, introduce shared room state and the `@socket.io/redis-adapter`.
