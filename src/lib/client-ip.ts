import { isIP } from 'node:net';

/**
 * The visitor's address as reported by our own Nginx.
 *
 * Astro's clientAddress reads the first X-Forwarded-For entry, which the visitor can write
 * themselves whenever Nginx appends to that header. The backend uses this address for login
 * limits, IP blocking and security logs, so it must come from a value the visitor cannot set:
 * X-Real-IP (Nginx overwrites it), or else the entry the proxy added last.
 */
export function visitorIp(headers: Headers, socketAddress: string): string {
	const realIp = headers.get('x-real-ip')?.trim() ?? '';
	if (isIP(realIp)) return realIp;

	const added = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() ?? '';
	if (isIP(added)) return added;

	return socketAddress;
}
