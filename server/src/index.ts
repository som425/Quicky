import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import passport from 'passport';
import { env } from './config/env';
import { configurePassport } from './config/passport';
import { errorHandler } from './middleware/errorHandler';
import routes from './routes';

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = Array.from(
  new Set([
    ...env.clientUrl.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean),
    'https://quicky-com.vercel.app',
    'https://frontend-quicky.vercel.app',
    'https://quicky-gilt.vercel.app',
    ...(env.nodeEnv === 'development' ? ['http://localhost:5173'] : []),
  ])
);

const allowedOriginRegex =
  /^https:\/\/(?:(?:quicky-com|frontend-quicky|quicky-gilt)(?:-[a-z0-9-]+)?\.vercel\.app|(?:[a-z0-9-]+\.)*quicky[a-z0-9-]*\.(?:com|in|org|net|co|io|xyz))$/;

// Security
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors({
  origin: (origin, callback) => {
    const clean = origin?.replace(/\/+$/, '');
    if (!clean || allowedOrigins.includes(clean) || allowedOriginRegex.test(clean)) {
      callback(null, true);
    } else {
      callback(null, false);
    }
  },
  credentials: true,
}));

// Rate limiting (higher threshold in local development; strict in production)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.nodeEnv === 'development' ? 2000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health',
  message: { success: false, message: 'Too many requests, please try again later' },
});
app.use('/api/', limiter);

// Parsing
app.use(express.json({
  limit: '10mb',
  verify: (req: any, _res, buf) => {
    req.rawBody = buf;
  },
}));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Passport
configurePassport();
app.use(passport.initialize());

// Routes
app.use('/api', routes);

// Error handler
app.use(errorHandler);

// Start server only in non-serverless environments (local dev / persistent Node host)
if (!process.env.VERCEL) {
  app.listen(env.port, () => {
    console.log(`\n🚀 Quicky LMS Server running on http://localhost:${env.port}`);
    console.log(`📋 Environment: ${env.nodeEnv}`);
    console.log(`🔗 Health check: http://localhost:${env.port}/api/health\n`);
  });
}

export default app;
