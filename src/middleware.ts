import { isAllowedMutation } from "./lib/request-security";
import { defineMiddleware } from 'astro:middleware';
import type { APIContext, MiddlewareNext } from 'astro';
import { DEFAULT_COUNTRY_ID, getCountryByCode, getCountryById, isValidCountryId, isValidCountryCode } from './lib/countries';
import { apiFetch } from './lib/api';
import { getCurrentUser, isAdmin } from './lib/auth';
import { runWithRequestContext } from './lib/request-context';
import { visitorIp } from './lib/client-ip';
import { staleSessionCookieHeaders } from './lib/session-policy';

const COUNTRY_COOKIE = 'country_id';
const COUNTRY_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

// Must stay reachable even while maintenance_mode is on: /login and /api/auth so an admin
// whose session lapsed can still get back in, /dashboard and /api/dashboard so they can reach
// the toggle to turn it back off, /maintenance itself to avoid rewriting to itself forever, and
// /_astro for the maintenance page's own CSS/JS.
const MAINTENANCE_EXEMPT_PREFIXES = ['/dashboard', '/api/dashboard', '/api/auth', '/login', '/maintenance', '/_astro'];

function isMaintenanceExempt(pathname: string): boolean {
	return MAINTENANCE_EXEMPT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

// CSP is Report-Only, not enforced: this site loads Google Ads/Funding Choices, GA4, and Meta
// Pixel (see Layout.astro), and Google injects additional ad-serving/iframe domains at runtime
// that aren't fully enumerable in advance. Getting a strict *enforced* CSP right for AdSense is
// notoriously easy to get wrong in a way that silently kills ad revenue with no visible error —
// Report-Only logs violations to the browser console without blocking anything, so it can be
// tightened and flipped to enforced only after watching real traffic for false positives.
const CONTENT_SECURITY_POLICY_REPORT_ONLY = [
	"default-src 'self'",
	"base-uri 'self'",
	"object-src 'none'",
	"frame-ancestors 'self'",
	"script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://fundingchoicesmessages.google.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://www.googleadservices.com https://connect.facebook.net https://*.google.com https://*.adtrafficquality.google",
	"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
	"font-src 'self' https://fonts.gstatic.com data:",
	"img-src 'self' data: https:",
	"connect-src 'self' https://www.google-analytics.com https://*.google.com https://*.doubleclick.net https://*.googlesyndication.com https://connect.facebook.net https://*.adtrafficquality.google",
	"frame-src 'self' https://*.googlesyndication.com https://*.doubleclick.net https://fundingchoicesmessages.google.com https://www.google.com https://*.adtrafficquality.google",
].join('; ');

function applySecurityHeaders(response: Response): Response {
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'SAMEORIGIN');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Content-Security-Policy-Report-Only', CONTENT_SECURITY_POLICY_REPORT_ONLY);
	return response;
}

// The "وضع الصيانة" dashboard toggle set maintenance_mode in the DB, but nothing in the
// frontend ever read it — an admin could switch it on and the public site would keep serving
// normally with no visible change at all. Also had to add maintenance_mode to the Go backend's
// publicSettingKeys allowlist (setting_service.go) since /front/settings silently dropped it
// before this, same failure shape as require_login_for_download's fix earlier this project.
async function checkMaintenanceMode(context: APIContext): Promise<Response | null> {
	const settingsResult = await apiFetch<Record<string, string>>('/front/settings', {
		countryId: context.locals.countryId,
	});
	if (!settingsResult.ok || settingsResult.data?.maintenance_mode !== 'true') return null;

	// Logged-in admins can still preview the live site while it's down for everyone else —
	// otherwise there's no way to verify a fix before flipping the toggle back off.
	const user = await getCurrentUser(context);
	if (isAdmin(user)) return null;

	const maintenance = await context.rewrite('/maintenance');
	return new Response(maintenance.body, { status: 503, headers: maintenance.headers });
}

export const onRequest = defineMiddleware(async (context, next) => {
	// clientAddress throws outright on prerendered routes, and Astro.request.headers logs a
	// build-time warning there too (no real per-visitor request exists during static
	// generation) — same guard shape as the cookie read below.
	const clientIp = context.isPrerendered ? '' : visitorIp(context.request.headers, context.clientAddress);
	const userAgent = context.isPrerendered ? '' : (context.request.headers.get('user-agent') ?? '');
	const referer = context.isPrerendered ? '' : (context.request.headers.get('referer') ?? '');
	const page = context.isPrerendered ? '' : context.url.pathname;
	const response = await runWithRequestContext({ clientIp, userAgent, referer, page }, () => handleRequest(context, next));
	if (!context.isPrerendered) {
		for (const header of staleSessionCookieHeaders(context.cookies.headers(), import.meta.env.PUBLIC_SITE_URL ?? '')) {
			response.headers.append('Set-Cookie', header);
		}
	}
	// Applied here, around every return path out of handleRequest (the CSRF 403, the
	// maintenance 503, redirects, the normal page render), so no response can accidentally skip it.
	return applySecurityHeaders(response);
});

async function handleRequest(context: APIContext, next: MiddlewareNext) {
 if (!context.isPrerendered && !isAllowedMutation(context.request, import.meta.env.PROD ? import.meta.env.PUBLIC_SITE_URL : context.url.origin)) {
  return new Response('الطلب صادر من مصدر غير مسموح', {status: 403, headers: {'Cache-Control':'no-store'}});
 }
 // Refresh once before BFF handlers read the cookie jar. Public guest traffic is untouched.
 if (!context.isPrerendered && context.url.pathname.startsWith('/api/') && !context.url.pathname.startsWith('/api/auth/') && context.cookies.get('refresh_token')) {
  await getCurrentUser(context);
 }
        if (!context.isPrerendered && !context.url.pathname.startsWith('/dashboard') && !context.url.pathname.startsWith('/api')) {
                const pageParam = context.url.searchParams.get('page');
                if (pageParam === '1' && !/^\/[a-z]{2}\/posts\/category\/\d+\/?$/.test(context.url.pathname)) {
                        const target = new URL(context.url);
                        target.searchParams.delete('page');
                        return context.redirect(`${target.pathname}${target.search}`, 308);
                }
        }

	// Country-scoped routes (/{countryCode}/lesson/**, /{countryCode}/posts/**) encode the
	// country in the path itself — that's the public, SEO-facing URL shape, so it's the
	// source of truth here and never falls back to the cookie/query mechanism below.
        if (!context.isPrerendered && /^\/[a-z]{2}\/lesson\/subjects\/\d+\/?$/.test(context.url.pathname) && context.url.searchParams.has('id')) {
                const target = new URL(context.url);
                target.searchParams.delete('id');
                return context.redirect(`${target.pathname}${target.search}`, 308);
        }

	const pathCountryCode = context.params.countryCode;
	if (pathCountryCode) {
		if (!isValidCountryCode(pathCountryCode)) {
			const notFound = await context.rewrite('/404');
			return new Response(notFound.body, { status: 404, headers: notFound.headers });
		}
		const country = getCountryByCode(pathCountryCode)!;
		context.locals.countryId = country.id;
		context.locals.countryCode = country.code;
	} else {
		const queryCountry = context.url.searchParams.get('country');
		// Statically prerendered routes (the legal/about pages) are built once with no real visitor
		// request behind them — reading/writing cookies there is meaningless (there's nothing to
		// persist to) and is exactly what Astro's "Astro.request.headers on a prerendered page"
		// build warning is flagging. Skip the cookie round-trip during prerendering and fall
		// through to the default country, which is what this would resolve to anyway.
		const cookieCountry = context.isPrerendered ? undefined : context.cookies.get(COUNTRY_COOKIE)?.value;

		let countryId = DEFAULT_COUNTRY_ID;
		if (isValidCountryId(queryCountry)) {
			countryId = queryCountry;
		} else if (isValidCountryId(cookieCountry)) {
			countryId = cookieCountry;
		}

		// Persist explicit switches (?country=) so subsequent navigation without
		// the query param still resolves to the chosen country.
		if (!context.isPrerendered && isValidCountryId(queryCountry) && queryCountry !== cookieCountry) {
			context.cookies.set(COUNTRY_COOKIE, countryId, {
				path: '/',
				maxAge: COUNTRY_COOKIE_MAX_AGE,
				sameSite: 'lax',
			});
		}

		context.locals.countryId = countryId;
		context.locals.countryCode = getCountryById(countryId).code;
	}

	if (!context.isPrerendered && !isMaintenanceExempt(context.url.pathname)) {
		const maintenanceResponse = await checkMaintenanceMode(context);
		if (maintenanceResponse) return maintenanceResponse;
	}

	const response = await next();
	if (!context.isPrerendered && response.status === 404 && ['GET', 'HEAD'].includes(context.request.method) && shouldTrackSEO404(context.url.pathname)) {
		const resolved = await apiFetch<{ target_url: string; status_code: number }>('/seo/redirect', {
			countryId: context.locals.countryId,
			params: { path: context.url.pathname, query: context.url.searchParams.toString() },
			timeoutMs: 2_000,
		});
		if (resolved.ok && resolved.data?.status_code === 410) {
			return new Response(response.body, { status: 410, headers: response.headers });
		}
		if (resolved.ok && resolved.data?.target_url) {
			const target = new URL(resolved.data.target_url, context.url.origin);
			const location = target.origin === context.url.origin ? `${target.pathname}${target.search}${target.hash}` : target.toString();
			const status = [301, 302, 307, 308].includes(resolved.data.status_code) ? resolved.data.status_code as 301 | 302 | 307 | 308 : 301;
			// URL serialisation percent-encodes Arabic path bytes before they enter the
			// Location header, avoiding Node's ByteString header exception.
			return context.redirect(location, status);
		}
		void apiFetch('/seo/404', {
			method: 'POST', countryId: context.locals.countryId, timeoutMs: 2_000,
			body: { path: context.url.pathname, query: context.url.searchParams.toString(), referrer: context.request.headers.get('referer') || '' },
		}).catch(() => undefined);
	}
	return response;
}

function shouldTrackSEO404(pathname: string): boolean {
	if (['/favicon.ico', '/robots.txt', '/sitemap.xml'].includes(pathname)) return false;
	return !['/api', '/dashboard', '/_astro', '/storage', '/indexnow'].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
