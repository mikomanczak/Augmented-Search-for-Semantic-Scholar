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

test('keeps all successful filenames in the scrollable ZIP tree', async t => {
  const render = await setupModal(t);
  const batch = {
    filename: 'query-2-open-access-pdfs.zip', total: 15, failed: 1, packaging: false,
    activePapers: [{ paperId: 'active', title: 'Still fetching' }],
  };
  const empty = render({ ...batch, completed: 1, downloaded: 0, filenames: [] });
  assert.match(empty, /Waiting for PDFs/);
  assert.doesNotMatch(empty, /results-export__pdf-name/);

  const filenames = [
    '013-2025-Sample study.pdf', '012-Another study.pdf', '011-Earlier study.pdf',
    ...Array.from({ length: 9 }, (_, i) => `00${9 - i}-Study.pdf`),
  ];
  const large = render({ ...batch, completed: 13, downloaded: 12, filenames });
  assert.match(large, /query-2-open-access-pdfs.zip/);
  assert.match(large, /title="013-2025-Sample study.pdf"/);
  assert.match(large, /title="012-Another study.pdf"/);
  assert.match(large, /title="001-Study.pdf"/);
  assert.equal(large.match(/class="results-export__pdf-name"/g)?.length, 12);
  assert.doesNotMatch(large, /… .* more|paper1.pdf/);
  assert.match(large, /Still fetching/);
});

test('offers Download ZIP only after the archive is ready', async t => {
  const render = await setupModal(t);
  const summary = { filename: 'papers.zip', downloaded: 2, failed: 1, filenames: ['003-B.pdf', '001-A.pdf'] };
  const packaging = render({ ...summary, completed: 3, total: 3, packaging: true, activePapers: [] });
  assert.match(packaging, /003-B.pdf/);
  assert.match(packaging, /Preparing ZIP/);
  assert.doesNotMatch(packaging, /Download ZIP/);

  const archive = { ...summary, blob: new Blob() };
  const ready = render(archive);
  assert.match(ready, /ZIP ready/);
  assert.match(ready, /003-B.pdf/);
  assert.match(ready, /2 PDFs in the ZIP · 1 failed/);
  assert.match(ready, />Download ZIP<\/button>/);
  assert.match(ready, />Close<\/button>/);
  assert.doesNotMatch(ready, /Cancel download/);

  const report = render({ ...archive, downloaded: 0, failed: 3, filenames: [] });
  assert.match(report, /only the download report/);
  assert.doesNotMatch(report, /results-export__pdf-name|Waiting for PDFs/);
  assert.match(report, />Download ZIP<\/button>/);
});
