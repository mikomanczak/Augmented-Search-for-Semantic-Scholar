import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('initial search form', async t => {
  // Use React's production renderer for this static snapshot (no hydration).
  const previousMode = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  t.after(() => {
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
  });
  // Load the real TSX without opening a listening socket or making API requests.
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    esbuild: { jsx: 'automatic' },
  });
  t.after(() => vite.close());

  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { default: App } = await vite.ssrLoadModule('/src/App.tsx');
  const render = () => renderToStaticMarkup(createElement(App));

  await t.test('three valid examples enable search and query comparison across all years', () => {
    const html = render();
    assert.match(html, /aria-invalid="false"/);
    assert.match(html, />3 queries</);
    assert.match(html, /Try these examples/);
    assert.match(html, /id="result-limit"[^>]*value="50"/);
    const submit = html.match(/<button [^>]*type="submit"[^>]*>/)?.[0];
    assert.ok(submit);
    assert.doesNotMatch(submit, /disabled/);
    assert.match(html, /aria-label="Start year"[^>]*value=""/);
    assert.match(html, /aria-label="End year"[^>]*value=""/);
  });

  await t.test('returning users keep their queries and year limits', t => {
    const saved = { keywordText: 'graph theory', startYear: '2010', endYear: '2024', resultLimit: '350' };
    const localStorage = { getItem: (key: string) => key === 'augmented-search:state:v1' ? JSON.stringify(saved) : null };
    Object.assign(globalThis, { window: { localStorage, location: { hostname: 'example.com' } } });
    t.after(() => { Reflect.deleteProperty(globalThis, 'window'); });

    const html = render();
    assert.match(html, /graph theory<\/textarea>/);
    assert.doesNotMatch(html, /Try these examples/);
    assert.match(html, /id="result-limit"[^>]*value="350"/);
    assert.match(html, /aria-label="Start year"[^>]*value="2010"/);
    assert.match(html, /aria-label="End year"[^>]*value="2024"/);
  });
});
