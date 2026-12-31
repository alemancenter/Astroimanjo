/**
 * Search title, description and heading for a subject's tests listing
 * (/lesson/subjects/:subject/articles/:semester/tests).
 *
 * People search for "نموذج امتحان رياضيات للصف السادس الفصل الأول". The generic category title
 * ("اختبارات - الرياضيات") named neither the grade nor the semester, so the same subject had
 * one identical title across every grade.
 */

interface TestsPageInput {
	countryCode: string;
	subjectName: string;
	semesterName: string;
	gradeName?: string | null;
	articleTitles: string[];
}

/** Hamza forms and ta marbuta vary between uploads; compare titles without them. */
const normalize = (value: string) =>
	value.replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

// Only kinds that really appear in the listed titles are mentioned, so the description never
// promises a file the page does not have.
const KINDS: Array<[label: string, pattern: RegExp]> = [
	['الشهر الأول', /(شهر|الشهر) (اول|الاول)/],
	['الشهر الثاني', /(شهر|الشهر) (ثاني|الثاني)/],
	['منتصف الفصل', /منتصف|نصفي/],
	['النهائي', /نهائي/],
	['التشخيصي', /تشخيصي/],
	['جدول المواصفات', /(جدول|جداول) (ال)?مواصفات/],
];

const joinArabic = (items: string[]) =>
	items.length < 2 ? items.join('') : `${items.slice(0, -1).join('، ')} و${items[items.length - 1]}`;

/** "الصف السابع" → "للصف السابع"; a name without the article is appended after a dash. */
const forGrade = (gradeName: string) =>
	gradeName.startsWith('ال') ? ` لل${gradeName.slice(2)}` : ` - ${gradeName}`;

/** "الرياضيات للصف السادس" */
export function subjectForGrade({ countryCode, subjectName, gradeName }: Pick<TestsPageInput, 'countryCode' | 'subjectName' | 'gradeName'>) {
	let grade = (gradeName || '').trim();
	// Jordan numbers grades 1–10 in one sequence, so "الابتدائي" adds length without meaning.
	// Elsewhere it separates e.g. first primary from first secondary and must stay.
	if (countryCode === 'jo') grade = grade.replace(/ الابتدائي$/, '');
	return `${subjectName.trim()}${grade ? forGrade(grade) : ''}`;
}

export function buildTestsPageSeo({ countryCode, subjectName, semesterName, gradeName, articleTitles }: TestsPageInput) {
	const semester = semesterName.trim().replace(/^الفصل الدراسي /, 'الفصل ');
	const topic = subjectForGrade({ countryCode, subjectName, gradeName });

	const heading = `نماذج امتحانات ${topic} - ${semester}`;
	const titles = articleTitles.map(normalize);
	const kinds = KINDS.filter(([, pattern]) => titles.some((title) => pattern.test(title))).map(([label]) => label);
	const description = `اختبارات ${topic}، ${semester}${kinds.length ? `: ${joinArabic(kinds)}` : ''}. ملفات للتحميل والمراجعة قبل الامتحان.`;

	return { heading, description };
}
