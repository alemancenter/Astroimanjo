/**
 * News is stored in the posts table with `kind: 'news'`, but is separate everywhere a person
 * sees it: its own list, its own address (/{countryCode}/news/{id}) and no sections. Opening
 * an item at the other kind's address redirects to the right one.
 */
export type PostKind = 'post' | 'news';

export const postKind = (value: unknown): PostKind => (value === 'news' ? 'news' : 'post');

/** The dashboard's words and addresses for each kind. */
export const POST_KIND_TEXT = {
	post: {
		path: '/dashboard/posts',
		one: 'منشور',
		the: 'المنشور',
		many: 'المنشورات',
		plural: 'منشورات',
		listIntro: 'راجع المنشورات والإعلانات، ونظّم حالتها وأقسامها من مكان واحد.',
		titleHint: 'مثال: إعلان مهم بخصوص موعد الامتحان',
	},
	news: {
		path: '/dashboard/news',
		one: 'خبر',
		the: 'الخبر',
		many: 'الأخبار',
		plural: 'أخبار',
		listIntro: 'الأخبار التعليمية التي تظهر في صفحة «الأخبار» بالموقع وفي تبويب الأخبار بالتطبيق.',
		titleHint: 'مثال: الوزارة تعلن مواعيد امتحانات الفصل الثاني',
	},
} as const;

/** Public address of a post or a news item. */
export const postPath = (countryCode: string, item: { id: number | string; kind?: unknown }) =>
	`/${countryCode}/${postKind(item.kind) === 'news' ? 'news' : 'posts'}/${item.id}`;

/** Dashboard address for editing it. */
export const postEditPath = (item: { id: number | string; kind?: unknown }) =>
	`${POST_KIND_TEXT[postKind(item.kind)].path}/${item.id}/edit`;
