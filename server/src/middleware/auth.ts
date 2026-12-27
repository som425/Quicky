import { Response, NextFunction } from 'express';
import { User } from '@prisma/client';
import { AuthRequest } from '../types';
import { verifyToken } from '../utils/jwt';
import prisma, { ensureDbReady, markDbHealthy } from '../config/database';
import { ApiResponse } from '../utils/apiResponse';

// Short-lived in-memory user cache (120s) + in-flight deduplication to avoid
// redundant DB round-trips during parallel dashboard API fetches.
const userCache = new Map<string, { user: User; expiresAt: number }>();
const inFlightUserLookups = new Map<string, Promise<User | null>>();
const USER_CACHE_TTL_MS = 120_000;

export function primeAuthCache(user: User) {
  if (!user?.id) return;
  userCache.set(user.id, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
}

export function invalidateAuthCache(userId: string) {
  userCache.delete(userId);
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      ApiResponse.unauthorized(res, 'No token provided');
      return;
    }

    const decoded = verifyToken(token);

    const cached = userCache.get(decoded.userId);
    if (cached && cached.expiresAt > Date.now()) {
      req.user = cached.user;
      return next();
    }

    if (await ensureDbReady()) {
      try {
        let lookup = inFlightUserLookups.get(decoded.userId);
        if (!lookup) {
          lookup = prisma.user
            .findUnique({ where: { id: decoded.userId } })
            .finally(() => {
              inFlightUserLookups.delete(decoded.userId);
            });
          inFlightUserLookups.set(decoded.userId, lookup);
        }

        const user = await lookup;
        markDbHealthy();

        if (!user) {
          userCache.delete(decoded.userId);
          ApiResponse.unauthorized(res, 'Session invalid. Please sign in again.');
          return;
        }

        primeAuthCache(user);
        req.user = user;
        return next();
      } catch {
        // Fallback to verified JWT payload below only if DB query throws
      }
    }

    // Attach verified user from JWT payload
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role as any,
      name: decoded.email.split('@')[0],
      phone: null,
      college: null,
      branch: null,
      academicYear: null,
      avatar: null,
      password: null,
      provider: 'EMAIL',
      providerId: null,
      isVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    next();
  } catch {
    ApiResponse.unauthorized(res, 'Invalid or expired token');
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      ApiResponse.unauthorized(res);
      return;
    }

    if (!roles.includes(req.user.role)) {
      ApiResponse.forbidden(res, 'Insufficient permissions');
      return;
    }

    next();
  };
};
