import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { searchQueries, SearchQueryCache, SearchError, type SearchProgress } from '../src/lib/search-queries.ts';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

const paper = (paperId: string) => ({ paperId, title: paperId });
const page = (ids: string[], meta = {}) => Response.json({ data: ids.map(paper), ...meta });
const params = (limit: number) => new URLSearchParams({ limit: String(limit), year: '2021-' });
const cached = (query: string, limit: number, cache: SearchQueryCache) =>
  searchQueries([query], params(limit), undefined, undefined, undefined, undefined, undefined, cache);

test('relevance pages use the returned offset, preserve filters and shrink the final request', async () => {
  const calls: string[][] = [];
  const progress: SearchProgress[] = [];
  const filters = params(105);
  globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.searchParams.get('year'), '2021-');
    assert.equal(url.searchParams.get('query'), 'plain');
    assert.equal(url.searchParams.has('token'), false);
    assert.deepEqual(init?.headers, { 'x-api-key': 'key' });
    calls.push([url.searchParams.get('offset')!, url.searchParams.get('limit')!]);
    if (calls.length === 1) return page(Array.from({ length: 100 }, (_, i) => String(i)), { total: 250, next: 101 });
    if (calls.length === 2) return page(['99', '100', '101', '102', '103'], { next: 106 });
    return page(['104'], { next: 107 });
  };
  const result = await searchQueries(['plain'], filters, 'key', undefined, p => progress.push(p));
  assert.deepEqual(calls, [['0', '100'], ['101', '5'], ['106', '1']]);
  assert.deepEqual(filters, params(105));
  assert.equal(result.results.length, 105);
  assert.equal(result.queryResults[0].total, 250);
  assert.equal(result.queryResults[0].truncated, true);
  assert.deepEqual(progress.map(p => p.received), [undefined, 100, 104, undefined]);
  assert.equal(progress.at(-1)?.completed, 1);
});

test('bulk tokens are opaque, estimates do not stop retrieval and complete batches are cached', async () => {
  const tokens: (string | null)[] = [];
  const cache = new SearchQueryCache();
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    const q = url.searchParams;
    assert.equal(url.pathname, '/graph/v1/paper/search/bulk');
    assert.equal(q.has('limit') || q.has('offset'), false);
    assert.equal(q.get('year'), '2021-');
    tokens.push(q.get('token'));
    if (tokens.length === 1) return page(['a', 'b'], { total: 2, token: 'a+b/=&' });
    return page(['b', 'c', 'd']);
  };
  const result = await cached('fish*', 3, cache);
  assert.deepEqual(result.results, ['a', 'b', 'c'].map(paper));
  assert.equal(result.queryResults[0].truncated, true);
  assert.deepEqual(await cached('fish*', 3, cache), result);
  assert.deepEqual(tokens, [null, 'a+b/=&']);
});

test('mixed searches respect the 1,000 relevance ceiling independently of the bulk limit', async () => {
  let calls = 0;
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    const q = url.searchParams;
    calls++;
    const bulk = url.pathname.endsWith('/bulk');
    const start = Number(q.get(bulk ? 'token' : 'offset'));
    const count = bulk ? 1000 : 100;
    assert.ok(start < (bulk ? 2000 : 1000));
    return page(Array.from({ length: count }, (_, i) => String(start + i)), bulk
      ? { token: String(start + count) } : { next: start + count });
  };
  const result = await searchQueries(['plain', 'prefix*'], params(1200));
  assert.equal(calls, 12);
  assert.deepEqual(result.queryResults.map(q => q.papers.length), [1000, 1200]);
  assert.equal(result.results.length, 1200);
});

test('an absent cursor or empty final page ends the query even with an estimated total', async () => {
  let calls = 0;
  globalThis.fetch = async () => ++calls === 1 ? page(['one'], { total: 20 }) : page([], { token: 'unused' });
  const result = await searchQueries(['plain', 'other*'], params(30));
  assert.equal(calls, 2);
  assert.deepEqual(result.results, [paper('one')]);
});

test('repeated or invalid continuations fail instead of caching an incomplete query', async () => {
  for (const [query, meta] of [['plain', { next: 0 }], ['fish*', { token: 'same' }]] as const) {
    const cache = new SearchQueryCache();
    globalThis.fetch = async () => page(['one'], meta);
    await assert.rejects(cached(query, 200, cache), /Invalid or repeated/);
    assert.equal(await cache.get(query, params(200)), undefined);
  }
});

test('a later page retries the same cursor on HTTP 429', async () => {
  const calls: (string | null)[] = [];
  globalThis.fetch = async input => {
    calls.push(new URL(String(input)).searchParams.get('token'));
    if (calls.length === 1) return page(['one'], { token: 'next' });
    if (calls.length === 2) return new Response('', { status: 429, headers: { 'Retry-After': '0' } });
    return page(['two']);
  };
  const result = await searchQueries(['fish*'], params(10));
  assert.deepEqual(calls, [null, 'next', 'next']);
  assert.deepEqual(result.results, ['one', 'two'].map(paper));
});

test('a failed or cancelled second page never publishes or caches the first page', async () => {
  for (const cancel of [false, true]) {
    const cache = new SearchQueryCache();
    const controller = new AbortController();
    let calls = 0;
    globalThis.fetch = async () => {
      if (++calls === 1) return page(['one'], { next: 1 });
      if (cancel) controller.abort();
      return new Response('', { status: 503 });
    };
    const pending = searchQueries(['plain', 'unreached'], params(10), undefined, undefined, undefined,
      () => assert.fail('partial results'), controller.signal, cache);
    await assert.rejects(pending, cancel ? { name: 'AbortError' } : SearchError);
    assert.equal(calls, 2);
    assert.equal(await cache.get('plain', params(10)), undefined);
  }
});

test('invalid caps are rejected before sending requests', async () => {
  globalThis.fetch = async () => assert.fail('unexpected request');
  for (const limit of [0, -1, 0.1, NaN, 10001]) {
    await assert.rejects(searchQueries(['plain'], params(limit)), RangeError);
  }
});

test('a large cache evicts by paper count and keeps coverage after a reload', async () => {
  let saved: unknown;
  const storage = { load: async () => saved, save: async (entries: unknown) => { saved = structuredClone(entries); } };
  const cache = new SearchQueryCache(60_000, 100, storage);
  const filters = params(10000);
  const papers = Array.from({ length: 10000 }, (_, i) => paper(String(i)));
  await cache.set('old*', filters, { papers });
  await cache.set('recent*', filters, { papers, total: 14000, truncated: true });
  await cache.set('new*', filters, { papers: [paper('extra')] });
  const restored = new SearchQueryCache(60_000, 100, storage);
  assert.equal(await restored.get('old*', filters), undefined);
  const batch = await restored.get('recent*', filters);
  assert.equal(batch?.papers.length, 10000);
  assert.equal(batch?.total, 14000);
  assert.equal(batch?.truncated, true);
});

test('bulk mode paginates keywords by token and keeps relevance cache entries separate', async () => {
  const cache = new SearchQueryCache();
  const calls: string[] = [];
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    calls.push(url.pathname);
    if (url.pathname.endsWith('/bulk')) {
      assert.equal(url.searchParams.has('limit'), false);
      assert.equal(url.searchParams.has('offset'), false);
      return url.searchParams.get('token') === 'next' ? page(['b']) : page(['a'], { token: 'next' });
    }
    return page(['ranked']);
  };
  const search = (mode: 'auto' | 'bulk') =>
    searchQueries(['fish'], params(2), undefined, undefined, undefined, undefined, undefined, cache, mode);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual((await search('auto')).results, [paper('ranked')]);
    assert.deepEqual((await search('bulk')).results, [paper('a'), paper('b')]);
  }
  assert.deepEqual(calls, ['/graph/v1/paper/search', '/graph/v1/paper/search/bulk', '/graph/v1/paper/search/bulk']);
});
