/**
 * News are posts with `kind: 'news'` in the backend. They have their own list on the
 * site and in the dashboard, and share the editor, the detail page and the URL
 * (/{countryCode}/posts/{id}) with posts, so each item has one address only.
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
