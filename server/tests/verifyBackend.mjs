import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { buildMarkerPayload, parseAndVerifyMarkerPayload } from '../../shared/validation/validators.js';

const BASE = process.env.TEST_SERVER_URL || 'http://127.0.0.1:3001';

function connect() {
  return new Promise((resolve, reject) => {
    const s = io(BASE, { transports: ['websocket'], reconnection: false });
    const t = setTimeout(() => reject(new Error('Socket connect timeout')), 5000);
    s.on('connect', () => { clearTimeout(t); resolve(s); });
    s.on('connect_error', (e) => { clearTimeout(t); reject(e); });
  });
}

function emitAck(socket, event, payload = {}) {
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit(event, payload, (err, res) => {
      if (err) reject(err);
      else resolve(res);
    });
  });
}

function waitFor(socket, event, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (d) => { clearTimeout(t); resolve(d); });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  // 1. HTTP Health & Info
  const health = await (await fetch(`${BASE}/health`)).json();
  assert.equal(health.status, 'ok');
  assert.equal(health.mediaUploadsAllowed, false);
  assert.equal(health.databaseConnected, false);
  console.log('[PASS] /health ok (mediaUploadsAllowed=false, db=false)');

  const info = await (await fetch(`${BASE}/api/info`)).json();
  assert.equal(info.ffaMaxPlayers, 4);
  assert.equal(info.teamsMaxPlayers, 6);
  assert.equal(info.maxPerTeam, 3);
  console.log('[PASS] /api/info ok (FFA max 4, Teams max 6 / 3v3)');

  // 2. Shared Marker Codec unit check
  const goodMarker = buildMarkerPayload({ roomCode: 'AB23CD', markerId: 'M1-1A2B', teamId: 'team_a' });
  const parsedGood = parseAndVerifyMarkerPayload(goodMarker);
  assert.equal(parsedGood.valid, true);
  assert.equal(parsedGood.teamId, 'team_a');
  const tampered = goodMarker.slice(0, -1) + (goodMarker.endsWith('0') ? '1' : '0');
  assert.equal(parseAndVerifyMarkerPayload(tampered).valid, false);
  assert.equal(parseAndVerifyMarkerPayload('https://random-qr.example.com').valid, false);
  console.log('[PASS] Marker codec integrity check & tamper rejection');

  // 3. Team Mode full authoritative validation (3 players: P1+P3 Team A vs P2 Team B)
  const s1 = await connect();
  const s2 = await connect();
  const s3 = await connect();

  const p1 = await emitAck(s1, 'room:create', { playerName: 'Alpha1', mode: 'teams' });
  assert.equal(p1.ok, true);
  assert.equal(p1.teamId, 'team_a');
  const code = p1.roomCode;

  const p2 = await emitAck(s2, 'room:join', { roomCode: code, playerName: 'Bravo1' });
  assert.equal(p2.ok, true);
  assert.equal(p2.teamId, 'team_b');

  const p3 = await emitAck(s3, 'room:join', { roomCode: code, playerName: 'Alpha2' });
  assert.equal(p3.ok, true);
  assert.equal(p3.teamId, 'team_a');

  // Team switch test + marker payload regeneration
  const oldP3Marker = p3.markerPayload;
  const swB = await emitAck(s3, 'player:selectTeam', { teamId: 'team_b' });
  assert.equal(swB.ok, true);
  assert.notEqual(swB.markerPayload, oldP3Marker);
  const swA = await emitAck(s3, 'player:selectTeam', { teamId: 'team_a' });
  assert.equal(swA.ok, true);
  const p3Marker = swA.markerPayload;
  console.log('[PASS] Team switching regenerates signed marker payload');

  // Start blocked until all ready
  const early = await emitAck(s1, 'match:start');
  assert.equal(early.ok, false);

  await emitAck(s2, 'player:ready', { ready: true });
  await emitAck(s3, 'player:ready', { ready: true });

  const startedPromise = waitFor(s1, 'match:started', 7000);
  const startedAck = await emitAck(s1, 'match:start');
  assert.equal(startedAck.ok, true);
  await startedPromise;
  console.log('[PASS] Team Mode match started after countdown');

  // Wait for spawn protection (2.0s) to expire
  await sleep(2200);

  // Reject media upload attempt
  const mediaRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_media_1',
    clientTimestamp: Date.now(),
    markerPayload: p2.markerPayload,
    frame: 'base64_video_data'
  });
  assert.equal(mediaRes.ok, false);
  assert.equal(mediaRes.error, 'media_upload_prohibited');
  console.log('[PASS] Rejected prohibited media/frame upload');

  // Reject friendly fire (P1 Team A shooting P3 Team A)
  const ffRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_ff_1',
    clientTimestamp: Date.now(),
    markerPayload: p3Marker
  });
  assert.equal(ffRes.ok, false);
  assert.equal(ffRes.reason, 'friendly_fire');
  console.log('[PASS] Friendly fire rejected (Team A -> Team A)');

  // Cooldown rejection immediately after
  const cdRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_cd_1',
    clientTimestamp: Date.now(),
    markerPayload: p2.markerPayload
  });
  assert.equal(cdRes.ok, false);
  assert.equal(cdRes.reason, 'cooldown_active');
  console.log('[PASS] Fire cooldown violation rejected');

  await sleep(500);

  // Duplicate shotId rejection (reusing shot_ff_1)
  const dupRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_ff_1',
    clientTimestamp: Date.now(),
    markerPayload: p2.markerPayload
  });
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.reason, 'duplicate_shot');
  console.log('[PASS] Duplicate shotId rejected');

  // Stale shot rejection
  const staleRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_stale_1',
    clientTimestamp: Date.now() - 25000,
    markerPayload: p2.markerPayload
  });
  assert.equal(staleRes.ok, false);
  assert.equal(staleRes.reason, 'stale_shot');
  console.log('[PASS] Stale shot timestamp rejected');

  // Wrong room marker rejection
  const wrongRoomMarker = buildMarkerPayload({ roomCode: 'ZZZZZZ', markerId: 'M2-ABCD', teamId: 'team_b' });
  const wrRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_wrong_room',
    clientTimestamp: Date.now(),
    markerPayload: wrongRoomMarker
  });
  assert.equal(wrRes.ok, false);
  assert.equal(wrRes.reason, 'wrong_room_marker');
  console.log('[PASS] Wrong-room marker rejected');

  await sleep(500);

  // Unregistered marker ID in same room
  const unregMarker = buildMarkerPayload({ roomCode: code, markerId: 'M6-FFFF', teamId: 'team_b' });
  const unregRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_unreg',
    clientTimestamp: Date.now(),
    markerPayload: unregMarker
  });
  assert.equal(unregRes.ok, false);
  assert.equal(unregRes.reason, 'unregistered_target');
  console.log('[PASS] Unregistered marker rejected');

  await sleep(500);

  // Occlusion-blocked shot rejection
  const occRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_occ',
    clientTimestamp: Date.now(),
    markerPayload: p2.markerPayload,
    occlusionBlocked: true
  });
  assert.equal(occRes.ok, false);
  assert.equal(occRes.reason, 'occlusion_blocked');
  console.log('[PASS] Occlusion-blocked shot rejected');

  await sleep(500);

  // VALID ENEMY HIT (P1 Team A -> P2 Team B)
  const hitEventPromise = waitFor(s2, 'game:playerHit', 3000);
  const hitRes = await emitAck(s1, 'game:shoot', {
    shotId: 'shot_valid_1',
    clientTimestamp: Date.now(),
    markerPayload: p2.markerPayload,
    occlusionBlocked: false
  });
  assert.equal(hitRes.ok, true);
  assert.equal(hitRes.hit, true);
  assert.equal(hitRes.damage, 25);
  assert.equal(hitRes.targetHealth, 75);
  await hitEventPromise;
  console.log('[PASS] Valid enemy hit confirmed (HP 100 -> 75)');

  // Reload check
  const rldRes = await emitAck(s1, 'game:reload');
  assert.equal(rldRes.ok, true);
  console.log('[PASS] Reload validated');

  // Disconnect & reconnect check
  s2.disconnect();
  await waitFor(s1, 'player:disconnected', 3000);
  const s2New = await connect();
  const reconn = await emitAck(s2New, 'room:reconnect', {
    roomCode: code,
    reconnectToken: p2.reconnectToken
  });
  assert.equal(reconn.ok, true);
  assert.equal(reconn.playerId, p2.playerId);
  console.log('[PASS] Disconnect & reconnect into active match succeeded');

  await emitAck(s1, 'room:leave');
  await emitAck(s2New, 'room:leave');
  await emitAck(s3, 'room:leave');
  s1.disconnect(); s2New.disconnect(); s3.disconnect();

  // 4. FFA max 4 player cap test
  const ffaSockets = await Promise.all([connect(), connect(), connect(), connect(), connect()]);
  const ffaHost = await emitAck(ffaSockets[0], 'room:create', { playerName: 'F1', mode: 'ffa' });
  for (let i = 1; i <= 3; i++) {
    const j = await emitAck(ffaSockets[i], 'room:join', { roomCode: ffaHost.roomCode, playerName: `F${i + 1}` });
    assert.equal(j.ok, true);
  }
  const fifth = await emitAck(ffaSockets[4], 'room:join', { roomCode: ffaHost.roomCode, playerName: 'F5' });
  assert.equal(fifth.ok, false);
  console.log('[PASS] FFA 4-player cap enforced cleanly:', fifth.error);

  for (const s of ffaSockets) {
    await emitAck(s, 'room:leave');
    s.disconnect();
  }

  const endHealth = await (await fetch(`${BASE}/health`)).json();
  assert.equal(endHealth.activeRooms, 0);
  console.log('[PASS] All rooms cleaned up (activeRooms=0)');
  console.log('\nALL STAGE B CAMERA LASER-TAG BACKEND CHECKS PASSED!');
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
