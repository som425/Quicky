import net from 'net';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error', 'warn'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
} else {
  globalForPrisma.prisma = prisma;
}

// Fast TCP circuit-breaker cache so offline DB doesn't stall every request for 4-8 seconds
let cachedDbReady: boolean | null = null;
let lastCheckedAt = 0;
const DB_CHECK_TTL_MS = 10_000;

function parseDbHostPort(): { host: string; port: number } {
  try {
    const raw = process.env.DATABASE_URL || '';
    const u = new URL(raw);
    return {
      host: u.hostname || 'localhost',
      port: u.port ? parseInt(u.port, 10) : 5432,
    };
  } catch {
    return { host: 'localhost', port: 5432 };
  }
}

/**
 * Checks whether PostgreSQL is reachable via a 350ms TCP probe (cached for 10s).
 * Prevents Prisma from hanging 4+ seconds per query when DB is down,
 * while automatically recovering as soon as PostgreSQL comes online.
 */
export async function ensureDbReady(force = false): Promise<boolean> {
  const now = Date.now();
  if (!force && cachedDbReady !== null && now - lastCheckedAt < DB_CHECK_TTL_MS) {
    return cachedDbReady;
  }

  const { host, port } = parseDbHostPort();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const probeTimeoutMs = isLocal ? 350 : 4000;

  const reachable = await new Promise<boolean>((resolve) => {
    const socket = net.createConnection({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, probeTimeoutMs);

    socket.once('connect', () => {
      clearTimeout(timer);
      socket.end();
      resolve(true);
    });

    socket.once('error', () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(false);
    });
  });

  cachedDbReady = reachable;
  lastCheckedAt = now;
  return reachable;
}

export default prisma;
