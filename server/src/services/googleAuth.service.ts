import { OAuth2Client } from 'google-auth-library';
import { UnauthorizedError, BadRequestError } from '../errors/appError.js';

export interface VerifiedGoogleProfile {
  googleId: string;
  email: string;
  emailVerified: boolean;
  fullName: string;
}

const oauthClient = new OAuth2Client();

/**
 * Verifies a Google OIDC ID token server-side using Google's public keys.
 * Validates signature, audience (GOOGLE_CLIENT_ID), expiration, and verified email.
 */
export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedGoogleProfile> {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  if (!clientId) {
    throw new BadRequestError(
      'Google Sign-In is not configured on the server (GOOGLE_CLIENT_ID is missing).'
    );
  }

  let ticket;
  try {
    ticket = await oauthClient.verifyIdToken({
      idToken,
      audience: clientId,
    });
  } catch {
    throw new UnauthorizedError('Invalid or expired Google sign-in token.');
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new UnauthorizedError('Google token is missing required identity claims.');
  }

  if (payload.aud !== clientId) {
    throw new UnauthorizedError('Google token audience mismatch.');
  }

  if (payload.email_verified !== true) {
    throw new UnauthorizedError('Your Google account email address must be verified before signing in.');
  }

  return {
    googleId: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    fullName: (payload.name || payload.email.split('@')[0] || 'LifeLink User').trim(),
  };
}
