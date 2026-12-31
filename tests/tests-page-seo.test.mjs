import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const load = async (run) => {
	const server = await createServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' });
	try {
		const { buildTestsPageSeo } = await server.ssrLoadModule('/src/lib/tests-page-seo.ts');
		await run(buildTestsPageSeo);
	} finally {
		await server.close();
	}
};

const base = {
	countryCode: 'jo',
	subjectName: 'الرياضيات',
	semesterName: 'الفصل الدراسي الأول',
	gradeName: 'الصف السادس الابتدائي',
	articleTitles: [],
	page: 1,
};

test('tests listing title names subject, grade and semester', () => load((build) => {
	assert.equal(build(base).title, 'نماذج امتحانات الرياضيات للصف السادس - الفصل الأول');
	assert.equal(build({ ...base, page: 2 }).title, 'نماذج امتحانات الرياضيات للصف السادس - الفصل الأول - صفحة 2');
	assert.equal(build({ ...base, page: 2 }).heading, build(base).heading);
	assert.equal(build({ ...base, countryCode: 'sa' }).title, 'نماذج امتحانات الرياضيات للصف السادس الابتدائي - الفصل الأول');
	assert.equal(build({ ...base, gradeName: null }).title, 'نماذج امتحانات الرياضيات - الفصل الأول');
	assert.equal(build({ ...base, gradeName: 'صف عاشر' }).title, 'نماذج امتحانات الرياضيات - صف عاشر - الفصل الأول');
}));

test('description lists only kinds of test present on the page', () => load((build) => {
	// Titles as published on imanjo.com, including their spelling variants.
	const { description } = build({ ...base, articleTitles: [
		'سلم تقدير وسجل اداء لمادة الرياضيات الصف السادس الفصل الاول',
		'اختبار نهائي رياضيات الصف السادس فصل اول',
		'جدول مواصفات سادس رياضيات فصل اول',
		'اختبار الشهر الثاني رياضيات الصف السادس فصل اول',
		'اختبار شهر اول رياضيات الصف السادس فصل اول',
	] });
	assert.equal(description, 'اختبارات الرياضيات للصف السادس، الفصل الأول: الشهر الأول، الشهر الثاني، النهائي وجدول المواصفات. ملفات للتحميل والمراجعة قبل الامتحان.');
	assert.equal(build(base).description, 'اختبارات الرياضيات للصف السادس، الفصل الأول. ملفات للتحميل والمراجعة قبل الامتحان.');
}));
