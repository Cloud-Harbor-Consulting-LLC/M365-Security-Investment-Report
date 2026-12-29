/**
 * Session identifiers and error explanation.
 *
 * Deliberately free of any MSAL import so the landing page does not pay for a ~250 KB
 * auth library that most visitors never use. The MSAL-dependent half lives in auth.ts
 * and is loaded on demand when someone actually chooses to connect.
 */

const CLIENT_ID_KEY = 'chsi.clientId';
const TENANT_KEY = 'chsi.tenantId';
const DECLINED_KEY = 'chsi.declinedScopes';

/**
 * The published multi-tenant app registration.
 *
 * Nobody signing in has to create anything: this registration exists once, in the
 * project's own tenant, and Entra creates the enterprise application in the visitor's
 * tenant automatically when an administrator consents. Supplying your own client ID is
 * an option for organisations that will not accept a third-party app in their
 * directory, not a prerequisite.
 *
 * Not a secret. A single-page application cannot hold one, and this value ships in the
 * bundle by design. The security boundary is the redirect URI and the tenant's consent,
 * not the client ID.
 *
 * Forking and self-hosting requires your own registration, because the redirect URI must
 * match the site serving the app. Create one with scripts/New-AppRegistration.ps1 and
 * set VITE_MSAL_CLIENT_ID at build time.
 */
const PUBLISHED_CLIENT_ID = 'ea075feb-b36d-4305-93b5-50768e521196';

export const DEFAULT_CLIENT_ID: string = import.meta.env['VITE_MSAL_CLIENT_ID'] ?? PUBLISHED_CLIENT_ID;

export const hasPublishedApp = DEFAULT_CLIENT_ID.length > 0;

export interface AuthConfig {
  /** Application (client) ID of an app registration with a SPA redirect URI. */
  clientId: string;
  /** Tenant id or domain, or 'organizations' to let the sign-in choose. */
  tenantId: string;
}

/**
 * Clears a stale authorization response out of the URL.
 *
 * An unconsumed response makes MSAL's isInPopup() preflight true, after which every
 * acquireTokenSilent in the session fails with block_nested_popups. MSAL supports a
 * hybrid response format, so both the hash and the query string have to be checked.
 */
export function hasAuthResponseInUrl(hash: string, search: string): boolean {
  if (new URLSearchParams(hash.replace(/^#/, '')).has('state')) return true;
  return new URLSearchParams(search.replace(/^\?/, '')).has('state');
}

/**
 * The sign-in redirect target.
 *
 * Points at redirect.html, which runs the MSAL redirect bridge. Two things this must not
 * be, both learned the hard way:
 *
 *   * The app itself, because the popup then boots the whole single-page application a second
 *     time, which is wasteful and interferes with the handshake.
 *   * A blank page, because MSAL v5 returns the popup's result over the BroadcastChannel API
 *     rather than by polling the popup's URL, so a page that runs no bridge never
 *     completes the handshake and the caller fails with `timed_out`.
 *
 * Derived from the page rather than hardcoded, so the same build works on the Pages URL,
 * on a custom domain, and on localhost. Each origin needs registering once.
 */
export function redirectUri(): string {
  return new URL(`${import.meta.env.BASE_URL}redirect.html`, window.location.origin).href;
}

/** The app's own address, shown in setup instructions. */
export function appUri(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).href;
}

/** Remembers only the identifiers needed to reconnect. Never a token. */
export function rememberConfig(config: AuthConfig): void {
  try {
    sessionStorage.setItem(CLIENT_ID_KEY, config.clientId);
    sessionStorage.setItem(TENANT_KEY, config.tenantId);
  } catch {
    // Private browsing can refuse storage. Not being able to prefill a field next time
    // is not worth interrupting anyone over.
  }
}

export function recallConfig(): Partial<AuthConfig> {
  try {
    return {
      clientId: sessionStorage.getItem(CLIENT_ID_KEY) ?? undefined,
      tenantId: sessionStorage.getItem(TENANT_KEY) ?? undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Forgets which tenant was read last, so the next sign-in is not sent back to it. The client
 * ID stays: an organisation using its own app registration uses it for every tenant.
 */
export function forgetTenant(): void {
  try {
    sessionStorage.removeItem(TENANT_KEY);
  } catch {
    // Storage refused, so there was nothing remembered to forget.
  }
}

function readDeclined(): Record<string, string[]> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(DECLINED_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function writeDeclined(declined: Record<string, string[]>): void {
  try {
    if (Object.keys(declined).length === 0) localStorage.removeItem(DECLINED_KEY);
    else localStorage.setItem(DECLINED_KEY, JSON.stringify(declined));
  } catch {
    // Storage refused: the prompt simply comes back next time.
  }
}

/**
 * Remembers that an administrator chose to go on without these permissions in this
 * tenant, so the prompt is shown once per browser rather than at every sign-in. Kept in
 * localStorage because it should outlive the tab. It holds a tenant ID and permission
 * names, never a token.
 */
export function rememberDeclined(tenantId: string, scopes: readonly string[]): void {
  const declined = readDeclined();
  const key = tenantId.toLowerCase();
  declined[key] = [...new Set([...(declined[key] ?? []), ...scopes])];
  writeDeclined(declined);
}

/** True when every outstanding permission is one this browser was already told to go on without. */
export function wasDeclined(tenantId: string, missing: readonly string[]): boolean {
  const held = new Set((readDeclined()[tenantId.toLowerCase()] ?? []).map((s) => s.toLowerCase()));
  return missing.length > 0 && missing.every((s) => held.has(s.toLowerCase()));
}

/** Every permission this browser was told to go on without, in any tenant. */
export function declinedAnywhere(): string[] {
  return [...new Set(Object.values(readDeclined()).flat())];
}

/** Forgets a decline once consent is granted, so a later withdrawal is asked about again. */
export function forgetDeclined(tenantId: string): void {
  const declined = readDeclined();
  delete declined[tenantId.toLowerCase()];
  writeDeclined(declined);
}

/**
 * Turns MSAL's failure modes into something a person can act on. The default messages
 * name OAuth concepts rather than what the reader should do next, and every one of these
 * is a real setup mistake someone will make on their first attempt.
 */
export function explainAuthError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  if (/AADSTS650053|invalid_scope/i.test(message)) {
    return 'The app registration does not expose one of the required Microsoft Graph permissions. Add every delegated permission listed on the Connect page to it, then grant admin consent.';
  }
  if (/AADSTS65001|consent_required|interaction_required/i.test(message)) {
    return 'An administrator has not consented to these permissions yet. Someone with Global Administrator, Privileged Role Administrator, Cloud Application Administrator or Application Administrator can grant it.';
  }
  if (/AADSTS50011|redirect_uri/i.test(message)) {
    return `The redirect URI does not match the app registration. Add ${redirectUri()} as a Single-page application redirect URI.`;
  }
  if (/AADSTS700016|unauthorized_client/i.test(message)) {
    return 'That client ID was not found in this tenant. Check the Application (client) ID, and that the registration allows accounts in this directory.';
  }
  if (/AADSTS90094|admin_consent_required|Need admin approval/i.test(message)) {
    return 'This tenant requires an administrator to approve these permissions before anyone can use them. Ask someone holding Global Administrator, Privileged Role Administrator, Cloud Application Administrator or Application Administrator to sign in here once and consent.';
  }
  if (/block_nested_popups/i.test(message)) {
    return 'A previous sign-in left this page in an inconsistent state. Reload the page and try again.';
  }
  if (/popup_window_error|user_cancelled|popup/i.test(message)) {
    return 'The sign-in window was closed or blocked. Allow pop-ups for this site and try again.';
  }
  return message;
}
