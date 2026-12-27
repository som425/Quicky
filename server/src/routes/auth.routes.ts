import { Router, Request, Response } from 'express';
import passport from 'passport';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import prisma, { ensureDbReady } from '../config/database';
import { ApiResponse } from '../utils/apiResponse';
import { generateToken } from '../utils/jwt';
import { generateOtp, hashOtp, verifyOtpHash, getOtpExpiry } from '../utils/otp';
import { notifyUser } from '../services/notification.service';
import { sendOtpEmail, isSmtpConfigured } from '../utils/email';
import { validate } from '../middleware/validate';
import { authenticate, primeAuthCache } from '../middleware/auth';
import { env } from '../config/env';
import { isGoogleOAuthConfigured } from '../config/passport';

const router = Router();

// Strict Rate Limiting on Authentication Endpoints (strict in production, relaxed for local dev testing)
const isDev = env.nodeEnv === 'development';

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isDev ? 100 : 20,
  message: { success: false, message: 'Too many authentication attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const otpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: isDev ? 30 : 5,
  message: { success: false, message: 'Too many OTP requests. Please wait before requesting another code.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// In-memory fallback user & OTP store if database is pending connection or degraded
interface MemoryUser {
  id: string;
  email: string;
  name?: string | null;
  phone?: string | null;
  college?: string | null;
  branch?: string | null;
  academicYear?: string | null;
  avatar?: string | null;
  password?: string | null;
  role: 'STUDENT' | 'ADMIN';
  provider: 'EMAIL' | 'GOOGLE';
  isVerified: boolean;
}

interface MemoryOtp {
  id: string;
  userId: string;
  codeHash: string;
  type: string;
  expiresAt: Date;
  used: boolean;
}

const memoryUsers: Map<string, MemoryUser> = new Map();
const memoryOtps: MemoryOtp[] = [];

// Seed default administrator securely in PostgreSQL (when reachable) and memory fallback
const initAdmin = async () => {
  const defaultAdmins = [
    {
      id: 'admin-primary-01',
      email: (process.env.ADMIN_EMAIL || 'admin@gmail.com').toLowerCase().trim(),
      password: process.env.ADMIN_PASSWORD || 'Admin@123',
      name: 'System Administrator',
    },
    {
      id: 'admin-secondary-02',
      email: (process.env.ADMIN2_EMAIL || 'som@gmail.com').toLowerCase().trim(),
      password: process.env.ADMIN2_PASSWORD || 'Som@2005',
      name: 'Som Administrator',
    },
  ];

  for (const admin of defaultAdmins) {
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(admin.password, salt);

    if (!memoryUsers.has(admin.email)) {
      memoryUsers.set(admin.email, {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        phone: '+91 9999999999',
        college: 'Quicky Admin HQ',
        branch: 'Administration',
        academicYear: 'Staff',
        password: passwordHash,
        role: 'ADMIN',
        provider: 'EMAIL',
        isVerified: true,
      });
    }

    // Initialize in PostgreSQL if database is connected
    if (await ensureDbReady()) {
      try {
        const existing = await prisma.user.findUnique({ where: { email: admin.email } });
        if (!existing) {
          await prisma.user.create({
            data: {
              email: admin.email,
              name: admin.name,
              password: passwordHash,
              role: 'ADMIN',
              provider: 'EMAIL',
              isVerified: true,
            },
          });
        } else if (existing.role !== 'ADMIN') {
          await prisma.user.update({
            where: { id: existing.id },
            data: { role: 'ADMIN', isVerified: true },
          });
        }
      } catch {
        // Memory fallback remains active
      }
    }
  }
};
let adminInitialized = false;
const ensureAdminInit = async () => {
  if (adminInitialized) return;
  adminInitialized = true;
  await initAdmin().catch(() => {
    adminInitialized = false;
  });
};

// Validation Schemas
const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Please provide a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().optional(),
  college: z.string().optional(),
  branch: z.string().optional(),
  academicYear: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const sendOtpSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
  type: z.enum(['VERIFICATION', 'PASSWORD_RESET']).optional().default('VERIFICATION'),
});

const verifyOtpLoginSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

const resetPasswordSchema = z.object({
  email: z.string().email('Please provide a valid email address'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

// Helper: Format returned safe user
const formatSafeUser = (u: any) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  phone: u.phone,
  college: u.college,
  branch: u.branch,
  academicYear: u.academicYear,
  avatar: u.avatar,
  role: u.role,
  isVerified: u.isVerified,
});

// Helper: Return dev OTP only in development when SMTP is not configured
const getDevOtpPayload = (rawOtp: string) =>
  env.nodeEnv === 'development' && !isSmtpConfigured ? { devOtp: rawOtp } : {};

// ==========================================
// 1. STUDENT REGISTRATION
// ==========================================
router.post('/register', authRateLimiter, validate(registerSchema), async (req: Request, res: Response) => {
  try {
    const { name, email, password, phone, college, branch, academicYear } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    // Securely hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // CRITICAL: Public signup must ALWAYS create a STUDENT account
    const role = 'STUDENT' as const;

    if (await ensureDbReady()) {
      // Check existing user in database
      const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existing) {
        return ApiResponse.badRequest(res, 'An account with this email address already exists. Please log in.');
      }

      const newUser = await prisma.user.create({
        data: {
          email: normalizedEmail,
          name: name.trim(),
          password: hashedPassword,
          phone: phone?.trim() || null,
          college: college?.trim() || null,
          branch: branch?.trim() || null,
          academicYear: academicYear || null,
          role,
          provider: 'EMAIL',
          isVerified: false,
        },
      });

      // Generate & hash OTP for verification
      const rawOtp = generateOtp();
      const codeHash = await hashOtp(rawOtp);
      await prisma.otp.create({
        data: {
          userId: newUser.id,
          codeHash,
          type: 'VERIFICATION',
          expiresAt: getOtpExpiry(15),
        },
      });

      await sendOtpEmail(normalizedEmail, rawOtp);

      await notifyUser({
        userId: newUser.id,
        type: 'REGISTRATION',
        title: 'Welcome to Quicky LMS',
        message: 'Your account has been created. Complete OTP verification and explore available internships.',
        link: '/student',
        dedupeKey: `registration:${newUser.id}`,
        sendEmail: false, // OTP email already sent immediately above
      });

      return ApiResponse.created(res, {
        user: formatSafeUser(newUser),
        requiresVerification: true,
        ...getDevOtpPayload(rawOtp),
      }, 'Account registered successfully. Please enter the 6-digit OTP sent to your email to verify your account.');
    }

    // Memory fallback only if DB is unreachable
    if (memoryUsers.has(normalizedEmail)) {
      return ApiResponse.badRequest(res, 'An account with this email address already exists. Please log in.');
    }

    const memUser: MemoryUser = {
      id: `user-${Date.now()}`,
      email: normalizedEmail,
      name: name.trim(),
      password: hashedPassword,
      phone: phone?.trim() || null,
      college: college?.trim() || null,
      branch: branch?.trim() || null,
      academicYear: academicYear || null,
      role: 'STUDENT',
      provider: 'EMAIL',
      isVerified: false,
    };
    memoryUsers.set(normalizedEmail, memUser);

    const rawOtp = generateOtp();
    const codeHash = await hashOtp(rawOtp);
    memoryOtps.push({
      id: `otp-${Date.now()}`,
      userId: memUser.id,
      codeHash,
      type: 'VERIFICATION',
      expiresAt: getOtpExpiry(15),
      used: false,
    });

    await sendOtpEmail(normalizedEmail, rawOtp);

    return ApiResponse.created(res, {
      user: formatSafeUser(memUser),
      requiresVerification: true,
      ...getDevOtpPayload(rawOtp),
    }, 'Account registered successfully. Please enter the 6-digit OTP sent to your email to verify your account.');
  } catch (error) {
    return ApiResponse.error(res, 'Registration failed. Please try again.', 500, error);
  }
});

// ==========================================
// 2. STUDENT EMAIL & PASSWORD LOGIN
// ==========================================
router.post('/login', authRateLimiter, validate(loginSchema), async (req: Request, res: Response) => {
  try {
    await ensureAdminInit();
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    if (await ensureDbReady()) {
      const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (!user || !user.password) {
        return ApiResponse.badRequest(res, 'Invalid email or password.');
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return ApiResponse.badRequest(res, 'Invalid email or password.');
      }

      if (!user.isVerified) {
        await prisma.otp.updateMany({
          where: { userId: user.id, used: false, type: 'VERIFICATION' },
          data: { used: true },
        });
        const rawOtp = generateOtp();
        const codeHash = await hashOtp(rawOtp);
        await prisma.otp.create({
          data: {
            userId: user.id,
            codeHash,
            type: 'VERIFICATION',
            expiresAt: getOtpExpiry(15),
          },
        });
        await sendOtpEmail(normalizedEmail, rawOtp);

        return res.status(403).json({
          success: false,
          message: 'Please verify your email address before signing in. A new 6-digit OTP has been sent to your email.',
          data: {
            requiresVerification: true,
            email: user.email,
            ...getDevOtpPayload(rawOtp),
          },
        });
      }

      primeAuthCache(user);
      const token = generateToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      return ApiResponse.success(res, {
        token,
        user: formatSafeUser(user),
      }, 'Login successful.');
    }

    // Memory fallback only when DB is unreachable
    const user = memoryUsers.get(normalizedEmail);
    if (!user || !user.password) {
      return ApiResponse.badRequest(res, 'Invalid email or password.');
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return ApiResponse.badRequest(res, 'Invalid email or password.');
    }

    if (!user.isVerified) {
      const rawOtp = generateOtp();
      const codeHash = await hashOtp(rawOtp);
      memoryOtps.push({
        id: `otp-${Date.now()}`,
        userId: user.id,
        codeHash,
        type: 'VERIFICATION',
        expiresAt: getOtpExpiry(15),
        used: false,
      });
      await sendOtpEmail(normalizedEmail, rawOtp);

      return res.status(403).json({
        success: false,
        message: 'Please verify your email address before signing in. A new 6-digit OTP has been sent to your email.',
        data: {
          requiresVerification: true,
          email: user.email,
          ...getDevOtpPayload(rawOtp),
        },
      });
    }

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return ApiResponse.success(res, {
      token,
      user: formatSafeUser(user),
    }, 'Login successful.');
  } catch (error) {
    return ApiResponse.error(res, 'Login failed', 500, error);
  }
});

// ==========================================
// 2B. DEDICATED ADMIN LOGIN (STRICT ADMIN ROLE)
// ==========================================
router.post('/admin-login', authRateLimiter, validate(loginSchema), async (req: Request, res: Response) => {
  try {
    await ensureAdminInit();
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    if (await ensureDbReady()) {
      try {
        const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (!user || !user.password) {
          return ApiResponse.badRequest(res, 'Invalid administrator email or password.');
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
          return ApiResponse.badRequest(res, 'Invalid administrator email or password.');
        }

        if (user.role !== 'ADMIN') {
          return ApiResponse.forbidden(res, 'Access denied. Administrator privileges are required.');
        }

        primeAuthCache(user);
        const token = generateToken({
          userId: user.id,
          email: user.email,
          role: user.role,
        });

        return ApiResponse.success(
          res,
          {
            token,
            user: formatSafeUser(user),
          },
          'Administrator login successful.'
        );
      } catch {
        // Fall through to memory fallback
      }
    }

    {
      // Memory fallback
      const user = memoryUsers.get(normalizedEmail);
      if (!user || !user.password) {
        return ApiResponse.badRequest(res, 'Invalid administrator email or password.');
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return ApiResponse.badRequest(res, 'Invalid administrator email or password.');
      }

      if (user.role !== 'ADMIN') {
        return ApiResponse.forbidden(res, 'Access denied. Administrator privileges are required.');
      }

      const token = generateToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      return ApiResponse.success(
        res,
        {
          token,
          user: formatSafeUser(user),
        },
        'Administrator login successful.'
      );
    }
  } catch (error) {
    return ApiResponse.error(res, 'Administrator login failed', 500, error);
  }
});

// ==========================================
// 3. SEND OTP (For Email Sign-In, Verification & New Student OTP Registration)
// ==========================================
router.post('/send-otp', otpRateLimiter, validate(sendOtpSchema), async (req: Request, res: Response) => {
  try {
    const { email, type } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    const otpType = type || 'VERIFICATION';

    if (await ensureDbReady()) {
      let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (!user) {
        if (otpType === 'PASSWORD_RESET') {
          return ApiResponse.notFound(res, 'No registered account found with this email address. Please sign up first.');
        }
        // Create unverified STUDENT record so OTP can be persisted in PostgreSQL and verified
        user = await prisma.user.create({
          data: {
            email: normalizedEmail,
            name: normalizedEmail.split('@')[0],
            role: 'STUDENT',
            provider: 'EMAIL',
            isVerified: false,
          },
        });
      }

      if (user.role === 'ADMIN') {
        return ApiResponse.forbidden(res, 'Administrator accounts cannot use student OTP flows.');
      }

      // Mark older active OTPs of this type as used
      await prisma.otp.updateMany({
        where: { userId: user.id, used: false, type: otpType },
        data: { used: true },
      });

      const rawOtp = generateOtp();
      const codeHash = await hashOtp(rawOtp);
      await prisma.otp.create({
        data: {
          codeHash,
          type: otpType,
          userId: user.id,
          expiresAt: getOtpExpiry(10),
        },
      });

      await sendOtpEmail(normalizedEmail, rawOtp);
      return ApiResponse.success(
        res,
        getDevOtpPayload(rawOtp),
        'A 6-digit verification code has been dispatched to your email.'
      );
    }

    let user = memoryUsers.get(normalizedEmail);
    if (!user) {
      if (otpType === 'PASSWORD_RESET') {
        return ApiResponse.notFound(res, 'No registered account found with this email address. Please sign up first.');
      }
      user = {
        id: `user-${Date.now()}`,
        email: normalizedEmail,
        name: normalizedEmail.split('@')[0],
        role: 'STUDENT',
        provider: 'EMAIL',
        isVerified: false,
      };
      memoryUsers.set(normalizedEmail, user);
    }
    if (user.role === 'ADMIN') {
      return ApiResponse.forbidden(res, 'Administrator accounts cannot use student OTP flows.');
    }

    memoryOtps.forEach((o) => {
      if (o.userId === user!.id && o.type === otpType && !o.used) o.used = true;
    });

    const rawOtp = generateOtp();
    const codeHash = await hashOtp(rawOtp);
    memoryOtps.push({
      id: `otp-${Date.now()}`,
      userId: user.id,
      codeHash,
      type: otpType,
      expiresAt: getOtpExpiry(10),
      used: false,
    });

    await sendOtpEmail(normalizedEmail, rawOtp);
    return ApiResponse.success(
      res,
      getDevOtpPayload(rawOtp),
      'A 6-digit verification code has been dispatched to your email.'
    );
  } catch (error) {
    return ApiResponse.error(res, 'Failed to send OTP code', 500, error);
  }
});

// ==========================================
// 4. VERIFY OTP LOGIN / VERIFICATION
// ==========================================
router.post('/verify-otp', authRateLimiter, validate(verifyOtpLoginSchema), async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    if (await ensureDbReady()) {
      const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (user) {
        const activeOtps = await prisma.otp.findMany({
          where: {
            userId: user.id,
            type: 'VERIFICATION',
            used: false,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: 'desc' },
        });

        let validOtpRecord = null;
        for (const record of activeOtps) {
          const matches = await verifyOtpHash(otp, record.codeHash);
          if (matches) {
            validOtpRecord = record;
            break;
          }
        }

        if (!validOtpRecord) {
          return ApiResponse.badRequest(res, 'Invalid or expired OTP code.');
        }

        await prisma.otp.update({ where: { id: validOtpRecord.id }, data: { used: true } });

        if (!user.isVerified) {
          await prisma.user.update({ where: { id: user.id }, data: { isVerified: true } });
          user.isVerified = true;
        }

        const token = generateToken({
          userId: user.id,
          email: user.email,
          role: user.role,
        });

        return ApiResponse.success(res, {
          token,
          user: formatSafeUser(user),
        }, 'Verification successful.');
      }

      // If not in DB yet, check memory fallback (in case register/send-otp occurred during a transient DB hiccup) and sync to PostgreSQL
      const memUser = memoryUsers.get(normalizedEmail);
      if (!memUser) {
        return ApiResponse.notFound(res, 'Account not found. Please request a new OTP.');
      }

      const memOtps = memoryOtps.filter(
        (o) => o.userId === memUser.id && o.type === 'VERIFICATION' && !o.used && o.expiresAt > new Date()
      );
      let matchedMemOtp = null;
      for (const record of memOtps) {
        if (await verifyOtpHash(otp, record.codeHash)) {
          matchedMemOtp = record;
          break;
        }
      }
      if (!matchedMemOtp) {
        return ApiResponse.badRequest(res, 'Invalid or expired OTP code.');
      }
      matchedMemOtp.used = true;

      const syncedUser = await prisma.user.upsert({
        where: { email: normalizedEmail },
        update: { isVerified: true },
        create: {
          email: normalizedEmail,
          name: memUser.name || normalizedEmail.split('@')[0],
          password: memUser.password || null,
          phone: memUser.phone || null,
          college: memUser.college || null,
          branch: memUser.branch || null,
          academicYear: memUser.academicYear || null,
          role: 'STUDENT',
          provider: 'EMAIL',
          isVerified: true,
        },
      });

      const token = generateToken({
        userId: syncedUser.id,
        email: syncedUser.email,
        role: syncedUser.role,
      });

      return ApiResponse.success(res, {
        token,
        user: formatSafeUser(syncedUser),
      }, 'Verification successful.');
    }

    const user = memoryUsers.get(normalizedEmail);
    if (!user) return ApiResponse.notFound(res, 'Account not found.');

    const userOtps = memoryOtps.filter(
      (o) => o.userId === user.id && o.type === 'VERIFICATION' && !o.used && o.expiresAt > new Date()
    );

    let found = null;
    for (const record of userOtps) {
      const matches = await verifyOtpHash(otp, record.codeHash);
      if (matches) {
        found = record;
        break;
      }
    }

    if (!found) {
      return ApiResponse.badRequest(res, 'Invalid or expired OTP code.');
    }

    found.used = true;
    user.isVerified = true;

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return ApiResponse.success(res, {
      token,
      user: formatSafeUser(user),
    }, 'Verification successful.');
  } catch (error) {
    return ApiResponse.error(res, 'OTP verification failed', 500, error);
  }
});

// ==========================================
// 5. RESET PASSWORD WITH OTP
// ==========================================
router.post('/reset-password', authRateLimiter, validate(resetPasswordSchema), async (req: Request, res: Response) => {
  try {
    const { email, otp, newPassword } = req.body;
    const normalizedEmail = email.toLowerCase().trim();

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);

    if (await ensureDbReady()) {
      const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (!user) return ApiResponse.notFound(res, 'Account not found.');

      const activeOtps = await prisma.otp.findMany({
        where: {
          userId: user.id,
          type: 'PASSWORD_RESET',
          used: false,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
      });

      let validOtpRecord = null;
      for (const record of activeOtps) {
        const matches = await verifyOtpHash(otp, record.codeHash);
        if (matches) {
          validOtpRecord = record;
          break;
        }
      }

      if (!validOtpRecord) {
        return ApiResponse.badRequest(res, 'Invalid or expired reset code.');
      }

      await prisma.otp.updateMany({
        where: { userId: user.id, type: 'PASSWORD_RESET', used: false },
        data: { used: true },
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { password: newHash, isVerified: true },
      });

      return ApiResponse.success(res, null, 'Password has been reset successfully. Please sign in with your new password.');
    }

    const user = memoryUsers.get(normalizedEmail);
    if (!user) return ApiResponse.notFound(res, 'Account not found.');

    const userOtps = memoryOtps.filter(
      (o) => o.userId === user.id && o.type === 'PASSWORD_RESET' && !o.used && o.expiresAt > new Date()
    );

    let found = null;
    for (const record of userOtps) {
      const matches = await verifyOtpHash(otp, record.codeHash);
      if (matches) {
        found = record;
        break;
      }
    }

    if (!found) {
      return ApiResponse.badRequest(res, 'Invalid or expired reset code.');
    }

    memoryOtps.forEach((o) => {
      if (o.userId === user.id && o.type === 'PASSWORD_RESET' && !o.used) o.used = true;
    });
    user.password = newHash;
    user.isVerified = true;

    return ApiResponse.success(res, null, 'Password has been reset successfully. Please sign in with your new password.');
  } catch (error) {
    return ApiResponse.error(res, 'Password reset failed', 500, error);
  }
});

// ==========================================
// 6. GOOGLE OAUTH
// ==========================================
router.get('/google', (req: Request, res: Response, next) => {
  if (!isGoogleOAuthConfigured()) {
    return res.redirect(`${env.clientUrl}/login?error=google_not_configured`);
  }
  return passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account',
  })(req, res, next);
});

router.get('/google/callback', (req: Request, res: Response, next) => {
  try {
    if (req.query.error === 'access_denied') {
      return res.redirect(`${env.clientUrl}/login?error=google_cancelled`);
    }
    if (!isGoogleOAuthConfigured()) {
      console.error('[Google OAuth Callback] Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET');
      return res.redirect(`${env.clientUrl}/login?error=google_not_configured`);
    }

    return passport.authenticate('google', { session: false }, (err: any, user: any, info: any) => {
      try {
        if (err) {
          console.error('[Google OAuth Callback Error]', err?.message || 'OAuth strategy error');
          return res.redirect(`${env.clientUrl}/login?error=google_auth_failed`);
        }
        if (!user) {
          const code = info?.message === 'admin_portal_required' ? 'admin_portal_required' : 'google_auth_failed';
          return res.redirect(`${env.clientUrl}/login?error=${code}`);
        }

        primeAuthCache(user);
        const token = generateToken({
          userId: user.id,
          email: user.email,
          role: user.role,
        });
        return res.redirect(`${env.clientUrl}/auth/callback?token=${token}`);
      } catch (cbErr: any) {
        console.error('[Google OAuth JWT/Redirect Error]', cbErr?.message || 'Failed to finalize OAuth session');
        return res.redirect(`${env.clientUrl}/login?error=google_auth_failed`);
      }
    })(req, res, next);
  } catch (outerErr: any) {
    console.error('[Google OAuth Outer Error]', outerErr?.message || 'Unexpected OAuth callback error');
    return res.redirect(`${env.clientUrl}/login?error=google_auth_failed`);
  }
});

// ==========================================
// 7. GET CURRENT AUTHENTICATED USER (ME) & LOGOUT
// ==========================================
router.get('/me', (req, res, next) => authenticate(req as any, res, next), (req: Request, res: Response) => {
  const user = (req as any).user;
  if (!user) {
    return ApiResponse.unauthorized(res);
  }
  return ApiResponse.success(res, formatSafeUser(user));
});

router.post('/logout', (_req: Request, res: Response) => {
  return ApiResponse.success(res, null, 'Logged out successfully.');
});

export default router;
