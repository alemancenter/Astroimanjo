export function sessionMaxAge(token: string, fallback: number, now = Date.now()): number {
 try {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  if (typeof payload.exp === 'number' && Number.isFinite(payload.exp)) return Math.max(0, Math.floor(payload.exp - now / 1000));
 } catch { /* Opaque legacy tokens keep the fallback. */ }
 return fallback;
}
export function hasSessionCredential(token?: string, refresh?: string): boolean { return Boolean(token || refresh); }

/**
 * The backend's Google/Facebook callback sets the session on the whole domain (.imanjo.com),
 * while this app uses cookies for its own host only. Browsers treat those as two separate
 * cookies, so deleting or replacing ours left the other one signed in. Whenever a response
 * changes the session, these headers expire the domain-wide copy too.
 *
 * Mirrors cookieDomain() in the backend's auth handler.
 */
export function staleSessionCookieHeaders(setCookieHeaders: Iterable<string>, siteUrl: string): string[] {
 const names = new Set<string>();
 for (const header of setCookieHeaders) {
  const name = header.slice(0, header.indexOf('='));
  if (name === 'token' || name === 'refresh_token') names.add(name);
 }
 if (names.size === 0) return [];
 let site: URL;
 try { site = new URL(siteUrl); } catch { return []; }
 const labels = site.hostname.split('.');
 if (labels.length < 2 || /^[\d.]+$/.test(site.hostname)) return [];
 const domain = `.${labels.slice(-2).join('.')}`;
 const secure = site.protocol === 'https:' ? '; Secure' : '';
 return [...names].map((name) => `${name}=; Domain=${domain}; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}`);
}
