import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  codeChallengeFor,
  exchangeGoogleCode,
  googleAuthorizeUrl,
  GoogleTokenError,
  readGoogleIdToken,
} from './google-oauth';

const config = {
  clientId: 'client-123.apps.googleusercontent.com',
  clientSecret: 'secret',
  redirectUri: 'http://localhost:3000/api/auth/google/callback',
};

/** A JWT-shaped string: only the middle part (the claims) is read. */
const idToken = (claims: object) =>
  `header.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;

const good = {
  iss: 'https://accounts.google.com',
  aud: config.clientId,
  exp: Date.UTC(2026, 11, 15, 13, 0) / 1000,
  sub: '1098765',
  email: 'arjun@example.com',
  email_verified: true,
};
const now = new Date(Date.UTC(2026, 11, 15, 12, 0));

describe('codeChallengeFor', () => {
  it('matches the PKCE example in RFC 7636 (appendix B)', () => {
    expect(codeChallengeFor('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });
});

describe('googleAuthorizeUrl', () => {
  it('asks for an S256 PKCE code with our client, callback, state and scopes', () => {
    const url = googleAuthorizeUrl(config, {
      state: 'st',
      codeVerifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      scopes: ['openid', 'email'],
    });
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      scope: 'openid email',
      state: 'st',
      code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
  });
});

describe('readGoogleIdToken', () => {
  it('returns who signed in', () => {
    expect(readGoogleIdToken(idToken(good), config.clientId, now)).toEqual({
      sub: '1098765',
      email: 'arjun@example.com',
      email_verified: true,
    });
  });

  it("refuses tokens that aren't Google's, aren't ours, or have expired", () => {
    expect(() =>
      readGoogleIdToken(idToken({ ...good, iss: 'https://evil.example' }), config.clientId, now),
    ).toThrow(/not from Google/);
    expect(() =>
      readGoogleIdToken(idToken({ ...good, aud: 'other-app' }), config.clientId, now),
    ).toThrow(/another app/);
    expect(() =>
      readGoogleIdToken(idToken({ ...good, exp: good.exp - 7200 }), config.clientId, now),
    ).toThrow(/expired/);
    expect(() => readGoogleIdToken('not-a-jwt', config.clientId, now)).toThrow();
  });
});

describe('exchangeGoogleCode', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts the code, verifier and client to Google and returns the ID token', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ id_token: 'the-id-token' }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(exchangeGoogleCode(config, 'the-code', 'the-verifier')).resolves.toBe(
      'the-id-token',
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://oauth2.googleapis.com/token');
    expect(init.method).toBe('POST');
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
      grant_type: 'authorization_code',
      code: 'the-code',
      code_verifier: 'the-verifier',
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    });
  });

  it('turns a refusal or an unreachable Google into GoogleTokenError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(Response.json({ error: 'invalid_grant' }, { status: 400 })),
    );
    await expect(exchangeGoogleCode(config, 'used', 'v')).rejects.toBeInstanceOf(GoogleTokenError);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(exchangeGoogleCode(config, 'c', 'v')).rejects.toBeInstanceOf(GoogleTokenError);
  });
});
