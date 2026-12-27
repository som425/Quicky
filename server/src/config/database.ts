import net from 'net';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error', 'warn'],
  });

globalForPrisma.prisma = prisma;

// Cached TCP reachability check with in-flight deduplication so concurrent requests
// never open redundant sockets or stall every route every few seconds.
let cachedDbReady: boolean | null = null;
let lastCheckedAt = 0;
let inFlightProbe: Promise<boolean> | null = null;
const DB_HEALTHY_TTL_MS = 60_000;
const DB_UNHEALTHY_TTL_MS = 5_000;

export function markDbHealthy() {
  cachedDbReady = true;
  lastCheckedAt = Date.now();
}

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

export async function ensureDbReady(force = false): Promise<boolean> {
  const now = Date.now();
  const ttl = cachedDbReady === false ? DB_UNHEALTHY_TTL_MS : DB_HEALTHY_TTL_MS;
  if (!force && cachedDbReady !== null && now - lastCheckedAt < ttl) {
    return cachedDbReady;
  }

  if (inFlightProbe) {
    return inFlightProbe;
  }

  const { host, port } = parseDbHostPort();
  const isLocal = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const probeTimeoutMs = isLocal ? 350 : 3000;

  inFlightProbe = new Promise<boolean>((resolve) => {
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
  }).then((reachable) => {
    cachedDbReady = reachable;
    lastCheckedAt = Date.now();
    inFlightProbe = null;
    return reachable;
  });

  return inFlightProbe;
}

export default prisma;
