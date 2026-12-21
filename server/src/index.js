import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as SocketIOServer } from 'socket.io';

import { env } from './config/env.js';
import {
  GAME_MODES,
  GAME_TITLE,
  GAME_VERSION,
  MARKER_CONFIG,
  ROOM_CONFIG
} from '../../shared/constants/gameConstants.js';
import { SocketRateLimiter } from './middleware/rateLimiter.js';
import { RoomManager } from './rooms/roomManager.js';
import { MatchEngine } from './game/matchEngine.js';
import { databaseRepository } from './repositories/databaseInterface.js';
import { registerSocketHandlers } from './socket/registerHandlers.js';

const app = express();
const server = http.createServer(app);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
  })
);

const isOriginAllowed = (origin) => {
  if (!origin) return true; // Native Android apps & curl send no browser Origin
  if (env.CORS_ORIGINS.length === 0) return true;
  return env.CORS_ORIGINS.includes(origin);
};

app.use(
  cors({
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true
  })
);

// Small payload ceiling — no camera frames, images, or video ever accepted
app.use(express.json({ limit: '16kb' }));

const roomManager = new RoomManager();
const rateLimiter = new SocketRateLimiter();

const io = new SocketIOServer(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) return callback(null, true);
      return callback(new Error('Socket origin not allowed'));
    },
    methods: ['GET', 'POST'],
    credentials: true
  },
  maxHttpBufferSize: 16 * 1024, // 16 KB max per message (blocks media uploads!)
  transports: ['websocket', 'polling'],
  pingInterval: 15000,
  pingTimeout: 20000
});

const matchEngine = new MatchEngine(io, roomManager, databaseRepository);
matchEngine.start();

io.on('connection', (socket) => {
  registerSocketHandlers(io, socket, roomManager, matchEngine, rateLimiter);
});

app.get('/health', (_req, res) => {
  const stats = roomManager.getStats();
  res.status(200).json({
    status: 'ok',
    service: GAME_TITLE,
    version: GAME_VERSION,
    mode: 'camera_laser_tag_backend',
    mediaUploadsAllowed: false,
    uptimeSeconds: Math.floor(process.uptime()),
    environment: env.NODE_ENV,
    databaseConnected: databaseRepository.isConnected(),
    ...stats
  });
});

app.get('/api/info', (_req, res) => {
  const stats = roomManager.getStats();
  res.status(200).json({
    name: GAME_TITLE,
    version: GAME_VERSION,
    modes: [GAME_MODES.FFA, GAME_MODES.TEAMS],
    ffaMaxPlayers: ROOM_CONFIG.FFA_MAX_PLAYERS,
    teamsMaxPlayers: ROOM_CONFIG.TEAMS_MAX_PLAYERS,
    maxPerTeam: ROOM_CONFIG.MAX_PER_TEAM,
    markerProtocol: MARKER_CONFIG.PROTOCOL,
    mediaUploadsAllowed: false,
    ...stats
  });
});

app.get('/', (_req, res) => {
  res.status(200).json({
    service: GAME_TITLE,
    version: GAME_VERSION,
    message: 'Real-world camera-based multiplayer laser-tag backend is running. Connect via the native Android app.',
    health: '/health',
    info: '/api/info'
  });
});

server.listen(env.PORT, env.HOST, () => {
  console.log(`[FANTASTIC STRIKE] Camera-Tag Server listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
});

const shutdown = () => {
  console.log('[FANTASTIC STRIKE] Shutting down server...');
  matchEngine.stop();
  io.close(() => {
    server.close(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 5000).unref();
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
