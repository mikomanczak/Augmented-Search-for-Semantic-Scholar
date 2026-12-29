import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { createServer } from 'vite';

async function setupModal(t: TestContext) {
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
  return (progress: object) => renderToStaticMarkup(createElement(PdfDownloadModal, {
    progress, onDismiss: () => {}, onSave: () => assert.fail('Unexpected automatic save'),
  }));
}

test('the folder shows successful PDFs and keeps the stack bounded for large batches', async t => {
  const render = await setupModal(t);
  const batch = { total: 100, failed: 1, packaging: false, activePapers: [null, null, null] };
  const sheets = (html: string) => html.match(/class="pdf-folder__file"/g)?.length ?? 0;

  const empty = render({ ...batch, completed: 1, downloaded: 0 });
  assert.match(empty, />0 PDFs</);
  assert.equal(sheets(empty), 0);

  const first = render({ ...batch, completed: 2, downloaded: 1 });
  assert.match(first, />1 PDF</);
  assert.equal(sheets(first), 1);

  const large = render({ ...batch, completed: 80, downloaded: 79 });
  assert.match(large, />79 PDFs</);
  assert.equal(sheets(large), 5);
});

test('offers Download ZIP only after the archive is ready', async t => {
  const render = await setupModal(t);
  const packaging = render({ completed: 3, total: 3, downloaded: 2, failed: 1, packaging: true, activePapers: [] });
  assert.match(packaging, /Preparing ZIP/);
  assert.doesNotMatch(packaging, /Download ZIP/);

  const archive = { blob: new Blob(), filename: 'papers.zip', downloaded: 2, failed: 1 };
  const ready = render(archive);
  assert.match(ready, /ZIP ready/);
  assert.match(ready, />2 PDFs</);
  assert.match(ready, /2 PDFs in the ZIP · 1 failed/);
  assert.match(ready, />Download ZIP<\/button>/);
  assert.match(ready, />Close<\/button>/);
  assert.doesNotMatch(ready, /Cancel download/);

  const report = render({ ...archive, downloaded: 0, failed: 3 });
  assert.match(report, /only the download report/);
  assert.doesNotMatch(report, /pdf-folder__file/);
  assert.match(report, />Download ZIP<\/button>/);
});
