import type { APIRoute } from 'astro';
import { apiRawFetch } from '../../../lib/api';
import { clearSessionCookies } from '../../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ cookies, locals, redirect }) => {
	const token = cookies.get('token')?.value;
	const refreshToken = cookies.get('refresh_token')?.value;
	// Both must reach the backend: a refresh token that is not revoked can start a new
	// session for days after logout. It may also be the only one left.
	const cookieHeader = [token && `token=${token}`, refreshToken && `refresh_token=${refreshToken}`].filter(Boolean).join('; ');
	if (cookieHeader) {
		await apiRawFetch('/auth/logout', {
			method: 'POST',
			countryId: locals.countryId,
			cookieHeader,
		}).catch(() => null);
	}
	clearSessionCookies(cookies);
	return redirect('/');
};
