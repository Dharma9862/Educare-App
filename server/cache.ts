import { createClient, type RedisClientType } from 'redis';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const KEY_PREFIX = 'educare:';
const MAX_MEMORY_ENTRIES = 1000;

class RedisCacheManager {
  private client: RedisClientType | null = null;
  private isRedisConnected = false;
  private memoryStore = new Map<string, MemoryEntry>();
  private hits = 0;
  private misses = 0;
  private cleanerTimer: NodeJS.Timeout | null = null;
  private lastCleanedAt: string | null = null;
  private totalCleanedEntries = 0;

  async init(): Promise<void> {
    const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
    try {
      const client = createClient({
        url: redisUrl,
        socket: {
          connectTimeout: 2000,
          reconnectStrategy: (retries) => (retries >= 2 ? false : Math.min(retries * 250, 1000))
        }
      });

      client.on('ready', () => {
        this.isRedisConnected = true;
      });
      client.on('end', () => {
        this.isRedisConnected = false;
      });
      client.on('error', () => {
        this.isRedisConnected = false;
      });

      this.client = client as RedisClientType;
      await client.connect();
      this.isRedisConnected = true;
      console.log(`Redis cache connected (${redisUrl})`);
    } catch {
      this.isRedisConnected = false;
      if (this.client) {
        try {
          await this.client.disconnect();
        } catch {
          // ignore
        }
        this.client = null;
      }
      console.log('Redis server not reachable; using in-memory TTL cache fallback');
    }
  }

  private fullKey(key: string): string {
    return `${KEY_PREFIX}${key}`;
  }

  async getJson<T>(key: string): Promise<T | null> {
    const fk = this.fullKey(key);

    if (this.isRedisConnected && this.client) {
      try {
        const raw = await this.client.get(fk);
        if (raw !== null) {
          this.hits++;
          return JSON.parse(raw) as T;
        }
        this.misses++;
        return null;
      } catch {
        // Fall through to memory fallback
      }
    }

    const entry = this.memoryStore.get(fk);
    if (!entry) {
      this.misses++;
      return null;
    }
    if (Date.now() > entry.expiresAt) {
      this.memoryStore.delete(fk);
      this.misses++;
      return null;
    }
    this.hits++;
    return JSON.parse(entry.value) as T;
  }

  async setJson(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
    const fk = this.fullKey(key);
    const serialized = JSON.stringify(value);

    if (this.isRedisConnected && this.client) {
      try {
        await this.client.set(fk, serialized, { EX: ttlSeconds });
        return;
      } catch {
        // Fall through to memory fallback
      }
    }

    if (this.memoryStore.size >= MAX_MEMORY_ENTRIES) {
      const oldestKey = this.memoryStore.keys().next().value;
      if (oldestKey) this.memoryStore.delete(oldestKey);
    }
    this.memoryStore.set(fk, {
      value: serialized,
      expiresAt: Date.now() + ttlSeconds * 1000
    });
  }

  async del(...keys: string[]): Promise<void> {
    const fullKeys = keys.map((k) => this.fullKey(k));
    fullKeys.forEach((fk) => this.memoryStore.delete(fk));

    if (this.isRedisConnected && this.client && fullKeys.length > 0) {
      try {
        await this.client.del(fullKeys);
      } catch {
        // ignore
      }
    }
  }

  async invalidatePrefix(prefix: string): Promise<void> {
    const fullPrefix = this.fullKey(prefix);
    for (const k of this.memoryStore.keys()) {
      if (k.startsWith(fullPrefix)) {
        this.memoryStore.delete(k);
      }
    }

    if (this.isRedisConnected && this.client) {
      try {
        let cursor = '0';
        do {
          const reply = await this.client.scan(cursor, {
            MATCH: `${fullPrefix}*`,
            COUNT: 100
          });
          cursor = String(reply.cursor);
          if (reply.keys.length > 0) {
            await this.client.del(reply.keys);
          }
        } while (cursor !== '0');
      } catch {
        // ignore
      }
    }
  }

  cleanExpired(): number {
    const now = Date.now();
    let removed = 0;
    for (const [k, entry] of this.memoryStore.entries()) {
      if (now > entry.expiresAt) {
        this.memoryStore.delete(k);
        removed++;
      }
    }
    this.totalCleanedEntries += removed;
    this.lastCleanedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return removed;
  }

  startAutoCleaner(intervalMs = 60_000): void {
    if (this.cleanerTimer) return;
    this.cleanerTimer = setInterval(() => {
      this.cleanExpired();
    }, intervalMs);
    this.cleanerTimer.unref?.();
  }

  async flushAll(): Promise<void> {
    const cleared = this.memoryStore.size;
    this.memoryStore.clear();
    await this.invalidatePrefix('');
    this.totalCleanedEntries += cleared;
    this.lastCleanedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  getStats() {
    return {
      backend: this.isRedisConnected ? 'redis' : 'memory-fallback',
      connected: this.isRedisConnected,
      hits: this.hits,
      misses: this.misses,
      memoryKeys: this.memoryStore.size,
      lastCleanedAt: this.lastCleanedAt,
      totalCleanedEntries: this.totalCleanedEntries
    };
  }
}

export const cacheManager = new RedisCacheManager();
