import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { POST_KIND_TEXT, postKind } from '../src/lib/post-kind.ts';

test('anything that is not news is a post', () => {
	assert.equal(postKind('news'), 'news');
	for (const value of [undefined, null, '', 'post', 'all', 'x']) assert.equal(postKind(value), 'post');
	assert.equal(POST_KIND_TEXT.news.path, '/dashboard/news');
	assert.equal(POST_KIND_TEXT.post.path, '/dashboard/posts');
});

test('a notification about the news list opens the public list', async () => {
	const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
	try {
		const { resolveNotificationTarget } = await server.ssrLoadModule('/src/lib/notification-links.ts');
		assert.equal(resolveNotificationTarget('/dashboard/news', 'jo', 'https://imanjo.com'), '/jo/news');
	} finally {
		await server.close();
	}
});
