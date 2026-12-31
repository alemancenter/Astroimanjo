import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { POST_KIND_TEXT, postEditPath, postKind, postPath } from '../src/lib/post-kind.ts';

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
		assert.equal(resolveNotificationTarget('/dashboard/news/5/edit', 'jo', 'https://imanjo.com'), '/jo/news/5');
	} finally {
		await server.close();
	}
});

test('news and posts have separate addresses', () => {
	assert.equal(postPath('jo', { id: 5, kind: 'news' }), '/jo/news/5');
	assert.equal(postPath('jo', { id: 5, kind: 'post' }), '/jo/posts/5');
	assert.equal(postPath('sa', { id: 5 }), '/sa/posts/5');
	assert.equal(postEditPath({ id: 5, kind: 'news' }), '/dashboard/news/5/edit');
	assert.equal(postEditPath({ id: 5 }), '/dashboard/posts/5/edit');
});
