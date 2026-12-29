import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';

test('offers Download ZIP only after the archive is ready', async t => {
  const previousMode = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  t.after(() => {
    if (previousMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousMode;
  });
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    esbuild: { jsx: 'automatic' },
  });
  t.after(() => vite.close());

  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { PdfDownloadModal } = await vite.ssrLoadModule('/src/components/Export.tsx');
  const render = (progress: object) => renderToStaticMarkup(createElement(PdfDownloadModal, {
    progress, onDismiss: () => {}, onSave: () => assert.fail('Unexpected automatic save'),
  }));

  const packaging = render({ completed: 3, total: 3, downloaded: 2, failed: 1, packaging: true, activePapers: [] });
  assert.match(packaging, /Preparing ZIP/);
  assert.doesNotMatch(packaging, /Download ZIP/);

  const archive = { blob: new Blob(), filename: 'papers.zip', downloaded: 2, failed: 1 };
  const ready = render(archive);
  assert.match(ready, /ZIP ready/);
  assert.match(ready, /2 PDFs in the ZIP · 1 failed/);
  assert.match(ready, />Download ZIP<\/button>/);
  assert.match(ready, />Close<\/button>/);
  assert.doesNotMatch(ready, /Cancel download/);

  const report = render({ ...archive, downloaded: 0, failed: 3 });
  assert.match(report, /only the download report/);
  assert.match(report, />Download ZIP<\/button>/);
});
