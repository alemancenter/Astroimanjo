/**
 * Hundreds of older articles and posts were saved with the site's own name as their meta
 * description ("المنهاج الاردني موقع الايمان التعليمي"). It is not empty, so it used to win over
 * the excerpt fallback and every one of those pages told search engines the same thing.
 */
const SITE_WORDS = new Set(['المنهاج', 'منهاج', 'الاردني', 'الاردن', 'موقع', 'الايمان', 'التعليمي']);

const words = (value: string) =>
	value.replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** True when a description says nothing beyond the site's name. */
export const isSiteNameOnly = (value: string) => words(value).every((word) => SITE_WORDS.has(word));

/** The text itself, or undefined when it is empty or only names the site. */
export const meaningful = (value?: string | null) => {
	const text = value?.trim();
	return text && !isSiteNameOnly(text) ? text : undefined;
};

const ENTITIES: Record<string, string> = {
	amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', laquo: '«', raquo: '»',
	ndash: '–', mdash: '—', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
};

const decodeEntities = (value: string) =>
	value.replace(/&(#\d+|#x[\da-f]+|[a-z]+);/gi, (match, name: string) => {
		if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? match;
		const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1));
		return code > 31 && code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
	});

const LIMIT = 170;

/** First meaningful candidate, otherwise the opening of the page's own text. */
export function pageDescription(candidates: Array<string | null | undefined>, plainContent: string): string | undefined {
	for (const candidate of candidates) {
		const text = meaningful(candidate);
		if (text) return text;
	}
	const text = decodeEntities(plainContent).replace(/\s+/g, ' ').trim();
	if (text.length <= LIMIT) return text || undefined;
	const cut = text.slice(0, LIMIT);
	const space = cut.lastIndexOf(' ');
	return `${cut.slice(0, space > LIMIT / 2 ? space : LIMIT).replace(/[،,:؛\s]+$/, '')}…`;
}
