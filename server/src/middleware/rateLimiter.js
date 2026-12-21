/**
 * Lightweight per-socket sliding window rate limiter.
 * Prevents spam/flooding on Socket.IO events without external dependencies.
 */

export class SocketRateLimiter {
  constructor() {
    this.buckets = new Map();
  }

  /**
   * Returns true if the event is allowed, false if rate-limited.
   */
  allow(socketId, key, maxEvents, windowMs) {
    const bucketKey = `${socketId}:${key}`;
    const now = Date.now();
    let timestamps = this.buckets.get(bucketKey);

    if (!timestamps) {
      timestamps = [];
      this.buckets.set(bucketKey, timestamps);
    }

    const cutoff = now - windowMs;
    while (timestamps.length > 0 && timestamps[0] <= cutoff) {
      timestamps.shift();
    }

    if (timestamps.length >= maxEvents) {
      return false;
    }

    timestamps.push(now);
    return true;
  }

  clearSocket(socketId) {
    const prefix = `${socketId}:`;
    for (const key of this.buckets.keys()) {
      if (key.startsWith(prefix)) {
        this.buckets.delete(key);
      }
    }
  }
}
