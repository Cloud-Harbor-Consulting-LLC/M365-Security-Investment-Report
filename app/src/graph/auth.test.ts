// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Which tenant a sign-in reads. MSAL is faked with an account already in its cache, which
 * is the state "Start over" leaves behind. The report must come from the tenant asked for
 * now, never from the one that was read last.
 */

const demo = { username: 'admin@demo.example', tenantId: 'demo-tenant' };
const production = { username: 'admin@production.example', tenantId: 'production-tenant' };

const calls: string[] = [];
const authorities: string[] = [];
let cached: (typeof demo)[] = [];

vi.mock('@azure/msal-browser', () => {
  class InteractionRequiredAuthError extends Error {}
  class PublicClientApplication {
    constructor(config: { auth: { authority: string } }) {
      authorities.push(config.auth.authority);
    }
    async initialize() {}
    async handleRedirectPromise() {
      return null;
    }
    getAllAccounts() {
      return cached;
    }
    getActiveAccount() {
      return null;
    }
    setActiveAccount() {}
    async clearCache() {
      calls.push('clearCache');
      cached = [];
    }
    async acquireTokenSilent({ account }: { account: typeof demo }) {
      calls.push('silent');
      return { account, accessToken: 'demo-token', scopes: [] };
    }
    async loginPopup({ prompt }: { prompt: string }) {
      calls.push(`popup:${prompt}`);
      return { account: production, accessToken: 'production-token', scopes: [] };
    }
  }
  return { PublicClientApplication, InteractionRequiredAuthError };
});

const clientId = '00000000-0000-0000-0000-000000000000';

beforeEach(() => {
  vi.resetModules();
  sessionStorage.clear();
  calls.length = 0;
  authorities.length = 0;
  cached = [demo];
});

describe('signing in with an account left over from the last tenant', () => {
  it('reads the tenant that was typed, not the cached one', async () => {
    const { signIn } = await import('./auth');
    const context = await signIn({ clientId, tenantId: 'production.example' });
    expect(context.tenantId).toBe('production-tenant');
    expect(context.accessToken).toBe('production-token');
    expect(authorities.at(-1)).toBe('https://login.microsoftonline.com/production.example');
  });

  it('asks which account to use when no tenant was typed', async () => {
    const { signIn } = await import('./auth');
    const context = await signIn({ clientId, tenantId: 'organizations' });
    expect(context.tenantId).toBe('production-tenant');
    expect(calls).toContain('popup:select_account');
  });

  it('drops the last tenant’s tokens before opening the sign-in window', async () => {
    const { signIn } = await import('./auth');
    await signIn({ clientId, tenantId: 'production.example' });
    expect(calls).toEqual(['clearCache', 'popup:select_account']);
  });
});

describe('starting over', () => {
  it('forgets the tenant, and keeps the app registration', async () => {
    const { forgetTenant, recallConfig, rememberConfig } = await import('./session');
    rememberConfig({ clientId, tenantId: 'demo.example' });
    forgetTenant();
    expect(recallConfig()).toEqual({ clientId, tenantId: undefined });
  });
});
