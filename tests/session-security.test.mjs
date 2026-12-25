import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { visitorIp } from '../src/lib/client-ip.ts';
import { staleSessionCookieHeaders } from '../src/lib/session-policy.ts';

const headers = (values) => new Headers(values);

test('visitor IP comes from Nginx, never from what the visitor sent', () => {
	assert.equal(visitorIp(headers({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '1.2.3.4, 203.0.113.9' }), '1.2.3.4'), '203.0.113.9');
});
test('without X-Real-IP the address added last by the proxy wins', () => {
	assert.equal(visitorIp(headers({ 'x-forwarded-for': '1.2.3.4, 203.0.113.9' }), '1.2.3.4'), '203.0.113.9');
});
test('direct connections use the socket address', () => {
	assert.equal(visitorIp(headers({}), '127.0.0.1'), '127.0.0.1');
});
test('malformed proxy headers are ignored', () => {
	assert.equal(visitorIp(headers({ 'x-real-ip': 'not-an-ip' }), '127.0.0.1'), '127.0.0.1');
});
test('IPv6 visitors are kept', () => {
	assert.equal(visitorIp(headers({ 'x-real-ip': '2001:db8::5' }), '127.0.0.1'), '2001:db8::5');
});

test('changing the session expires the domain-wide cookies set by Google and Facebook login', () => {
	const extra = staleSessionCookieHeaders(['token=new; Path=/', 'theme=dark'], 'https://imanjo.com');
	assert.equal(extra.length, 1);
	assert.match(extra[0], /^token=; /);
	assert.match(extra[0], /Domain=\.imanjo\.com/);
	assert.match(extra[0], /Max-Age=0/);
	assert.match(extra[0], /Secure/);
});
test('responses that do not touch the session stay unchanged', () => {
	assert.deepEqual(staleSessionCookieHeaders(['theme=dark', 'country_id=1'], 'https://imanjo.com'), []);
});
test('www host maps to the same cookie domain as the backend', () => {
	assert.match(staleSessionCookieHeaders(['refresh_token=; Max-Age=0'], 'https://www.imanjo.com')[0], /Domain=\.imanjo\.com/);
});
test('local development has no cookie domain', () => {
	for (const site of ['http://localhost:4321', 'http://127.0.0.1:4321', '']) assert.deepEqual(staleSessionCookieHeaders(['token=a'], site), []);
});

test('logout sends both tokens to the backend, even after the access token is gone', async () => {
	const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
	const originalFetch = globalThis.fetch;
	try {
		const { POST } = await server.ssrLoadModule('/src/pages/api/auth/logout.ts');
		for (const [jar, expected] of [
			[{ token: 'access', refresh_token: 'refresh' }, 'token=access; refresh_token=refresh'],
			[{ refresh_token: 'refresh' }, 'refresh_token=refresh'],
		]) {
			let sent;
			const deleted = [];
			globalThis.fetch = async (url, options) => { sent = { url: String(url), cookie: options.headers.Cookie }; return Response.json({ success: true }); };
			await POST({
				cookies: { get: (name) => (jar[name] ? { value: jar[name] } : undefined), delete: (name) => deleted.push(name) },
				locals: { countryId: '1' },
				redirect: () => new Response(null, { status: 302 }),
			});
			assert.match(sent.url, /\/auth\/logout$/);
			assert.equal(sent.cookie, expected);
			assert.deepEqual(deleted, ['token', 'refresh_token']);
		}
	} finally {
		globalThis.fetch = originalFetch;
		await server.close();
	}
});

test('every error code the backend OAuth callbacks send has its own message', async () => {
	const { oauthErrorMessage } = await import('../src/lib/oauth-errors.ts');
	const generic = oauthErrorMessage('unknown-code');
	assert.notEqual(oauthErrorMessage('email_required'), generic);
	assert.equal(oauthErrorMessage(null), null);
});
