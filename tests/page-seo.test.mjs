import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const load = async (path, run) => {
	const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
	try {
		await run(await server.ssrLoadModule(path));
	} finally {
		await server.close();
	}
};

test('a description that only names the site gives way to the page text', () => load('/src/lib/page-description.ts', ({ pageDescription, meaningful }) => {
	const site = 'المنهاج الاردني موقع الايمان التعليمي';
	assert.equal(meaningful(site), undefined);
	assert.equal(meaningful('المنهاج الأردني - موقع الإيمان التعليمي'), undefined);
	assert.equal(pageDescription([null, site], 'خطة فصلية للصف الرابع.'), 'خطة فصلية للصف الرابع.');
	assert.equal(pageDescription([site, 'وصف كتبه المحرر'], 'النص'), 'وصف كتبه المحرر');
	// Mentioning the site beside real information is a real description.
	const real = 'دوسية اللغة الانجليزية للصف الثالث موقع الايمان التعليمي';
	assert.equal(pageDescription([real], 'النص'), real);
	assert.equal(pageDescription([site], ''), undefined);
}));

test('excerpts end on a whole word and decode entities', () => load('/src/lib/page-description.ts', ({ pageDescription }) => {
	assert.equal(pageDescription([], 'قراءة &amp; كتابة &laquo;نص&raquo; &#1587;'), 'قراءة & كتابة «نص» س');
	const long = pageDescription([], 'كلمة، '.repeat(60));
	assert.ok(long.length <= 171 && long.endsWith('كلمة…'), long);
}));

test('subject pages name the grade', () => load('/src/lib/subject-page-seo.ts', ({ buildSubjectPageSeo }) => {
	const build = (gradeName, countryCode = 'jo') => buildSubjectPageSeo({ countryCode, subjectName: 'اللغة العربية', gradeName });
	assert.equal(build('الصف السابع').title, 'اللغة العربية للصف السابع - خطط وأوراق عمل واختبارات');
	assert.notEqual(build('الصف الأول الابتدائي').title, build('الصف الأول الثانوي').title);
	assert.equal(build(null).heading, 'اللغة العربية');
}));
