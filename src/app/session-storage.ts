import {OAuthStorage} from 'angular-oauth2-oidc';

/** Only redirect correlation survives navigation; tokens and claims stay in memory. */
export class PortalSessionStorage implements OAuthStorage {
  private readonly values = new Map<string, string>();
  private readonly redirect = new Set(['nonce', 'PKCE_verifier', 'requested_route']);
  private readonly prefix = 'mtc.portal.redirect.';
  getItem(key: string): string | null {
    return this.redirect.has(key) ? sessionStorage.getItem(this.prefix + key) : this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.redirect.has(key)) sessionStorage.setItem(this.prefix + key, value);
    else this.values.set(key, value);
  }
  removeItem(key: string): void {
    if (this.redirect.has(key)) sessionStorage.removeItem(this.prefix + key);
    this.values.delete(key);
  }
  clear(): void {
    this.values.clear();
    for (const key of this.redirect) this.removeItem(key);
  }
}

/** Untrusted claims only limit local lifetime; Provider validates signature and roles. */
export function labExpiry(token: string, now = Date.now()): number {
  if (token.length > 16384 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw new Error('Token LAB inválido');
  const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  if (payload.iss !== 'http://127.0.0.1:18090' || payload.client_id !== 'mtc-lab-portal' ||
      payload.token_use !== 'access' || payload.scope !== 'mtc-wallet-provider/wallet.portal' ||
      !Array.isArray(payload.aud) || payload.aud.length !== 1 || payload.aud[0] !== 'mtc-lab-admin' ||
      !Number.isSafeInteger(payload.exp) || payload.exp * 1000 <= now || payload.exp * 1000 > now + 300000)
    throw new Error('Token LAB inválido o vencido');
  return payload.exp * 1000;
}
