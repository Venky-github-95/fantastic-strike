/**
 * Future MongoDB Atlas Repository Interface (Phase 2 - Stub Only)
 *
 * IMPORTANT:
 * - Do NOT connect MongoDB in Phase 1.
 * - Never store real-time movement, aiming, or frame updates in MongoDB.
 * - Store only player accounts/profiles, match results, history, and leaderboards.
 * - When MongoDB Atlas is ready, implement MongoDatabaseRepository and swap it
 *   into server/src/index.js without changing any gameplay logic.
 */

export class DatabaseRepositoryInterface {
  isConnected() {
    return false;
  }

  async saveMatchResult(_matchSummary) {
    // Phase 2: persist final match scoreboard & duration to MongoDB
    return { saved: false, reason: 'database_disabled_phase_1' };
  }

  async getLeaderboard(_limit = 20) {
    return [];
  }

  async getPlayerProfile(_playerId) {
    return null;
  }
}

export const databaseRepository = new DatabaseRepositoryInterface();
