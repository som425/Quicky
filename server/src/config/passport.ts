import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { env } from './env';
import prisma from './database';
import { notifyUser } from '../services/notification.service';

export const isGoogleOAuthConfigured = (): boolean =>
  Boolean(
    env.google.clientId &&
      env.google.clientSecret &&
      env.google.clientId !== 'your_google_client_id' &&
      env.google.clientSecret !== 'your_google_client_secret'
  );

export const configurePassport = () => {
  if (!isGoogleOAuthConfigured()) {
    console.warn('⚠ Google OAuth credentials not configured. Google login will be disabled.');
    return;
  }

  passport.use(
    new GoogleStrategy(
      {
        clientID: env.google.clientId,
        clientSecret: env.google.clientSecret,
        callbackURL: env.google.callbackUrl,
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const primaryEmail = profile.emails?.[0];
          const email = primaryEmail?.value?.toLowerCase().trim();
          if (!email) {
            return done(new Error('No verified email address was returned by Google.'));
          }
          if ((primaryEmail as any)?.verified === false) {
            return done(new Error('Your Google account email is not verified.'));
          }

          const googleAvatar = profile.photos?.[0]?.value || null;
          const googleName = profile.displayName?.trim() || email.split('@')[0];

          let user = await prisma.user.findUnique({ where: { email } });

          if (user) {
            // Preserve Admin separation: Google Student Login must not auto-grant or switch into Admin
            if (user.role === 'ADMIN') {
              return done(null, false, { message: 'admin_portal_required' });
            }

            // Update existing student profile with verified Google info without overwriting custom details
            user = await prisma.user.update({
              where: { id: user.id },
              data: {
                name: user.name || googleName,
                avatar: googleAvatar || user.avatar,
                providerId: user.providerId || profile.id,
                isVerified: true,
              },
            });
          } else {
            user = await prisma.user.create({
              data: {
                email,
                name: googleName,
                avatar: googleAvatar,
                role: 'STUDENT',
                provider: 'GOOGLE',
                providerId: profile.id,
                isVerified: true,
              },
            });

            notifyUser({
              userId: user.id,
              type: 'REGISTRATION',
              title: 'Welcome to Quicky LMS',
              message: 'Your student account has been created via Google Sign-In. Explore available internships.',
              link: '/student',
              dedupeKey: `registration:${user.id}`,
              sendEmail: false,
            }).catch(() => {});
          }

          return done(null, user);
        } catch (error) {
          return done(error as Error);
        }
      }
    )
  );

  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await prisma.user.findUnique({ where: { id } });
      done(null, user);
    } catch (error) {
      done(error);
    }
  });
};
