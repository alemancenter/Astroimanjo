import { subjectForGrade } from './tests-page-seo';

/** Title, description and heading for a subject page; the subject name alone repeats in every grade. */
export function buildSubjectPageSeo(input: { countryCode: string; subjectName: string; gradeName?: string | null }) {
	const heading = subjectForGrade(input);
	return {
		heading,
		title: `${heading} - خطط وأوراق عمل واختبارات`,
		description: `تصفح ملفات ${heading} حسب الفصل الدراسي: الخطط، أوراق العمل، الاختبارات، المقررات والسجلات.`,
	};
}
