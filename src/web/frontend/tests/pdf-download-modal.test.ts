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

test('shows in-progress files above completed files in a single ZIP tree', async t => {
  const render = await setupModal(t);
  const batch = {
    filename: 'query-2-open-access-pdfs.zip', total: 15, failed: 1, packaging: false,
    activeFilenames: ['014-Still fetching.pdf', '015-Next paper.pdf'],
  };
  const starting = render({ ...batch, total: 3, completed: 1, downloaded: 0, filenames: [] });
  assert.equal(starting.match(/class="results-export__downloading"/g)?.length, 2);
  assert.match(starting, /aria-label="Downloading 014-Still fetching.pdf"/);
  assert.doesNotMatch(starting, /No PDFs available|Waiting for PDFs/);

  const filenames = [
    '013-2025-Sample study.pdf', '012-Another study.pdf', '011-Earlier study.pdf',
    ...Array.from({ length: 9 }, (_, i) => `00${9 - i}-Study.pdf`),
  ];
  const large = render({ ...batch, completed: 13, downloaded: 12, filenames });
  assert.match(large, /query-2-open-access-pdfs.zip/);
  assert.match(large, /title="013-2025-Sample study.pdf"/);
  assert.match(large, /title="012-Another study.pdf"/);
  assert.match(large, /title="001-Study.pdf"/);
  assert.equal(large.match(/class="results-export__pdf-name"/g)?.length, 14);
  assert.doesNotMatch(large, /… .* more|paper1.pdf/);
  assert.equal(large.match(/<ul/g)?.length, 1);
  assert.equal(large.match(/class="results-export__downloading"/g)?.length, 2);
  assert.ok(large.indexOf('015-Next paper.pdf') < large.indexOf('013-2025-Sample study.pdf'));
});

test('offers Download ZIP only after the archive is ready', async t => {
  const render = await setupModal(t);
  const summary = { filename: 'papers.zip', downloaded: 2, failed: 1, filenames: ['003-B.pdf', '001-A.pdf'] };
  const packaging = render({ ...summary, completed: 3, total: 3, packaging: true, activeFilenames: [] });
  assert.match(packaging, /003-B.pdf/);
  assert.match(packaging, /Preparing ZIP/);
  assert.match(packaging, /<button[^>]*aria-label="Cancel download"[^>]*><svg/);
  assert.match(packaging, /role="progressbar"/);
  assert.doesNotMatch(packaging, /Download ZIP|>Cancel download<|download-report.json/);

  const archive = { ...summary, blob: new Blob([new Uint8Array(14_200)]) };
  const ready = render(archive);
  assert.match(ready, /ZIP ready/);
  assert.match(ready, /003-B.pdf/);
  assert.match(ready, /2 of 3 PDFs included. See the report for the missing paper/);
  assert.match(ready, /download-report\.json/);
  assert.match(ready, /3 files · 14.2 KB/);
  assert.match(ready, />Download ZIP<\/button>/);
  assert.match(ready, /<button[^>]*aria-label="Close"[^>]*><svg/);
  assert.doesNotMatch(ready, /Cancel download|results-export__downloading|progressbar|100%/);

  const success = render({ ...archive, failed: 0 });
  assert.match(success, /2 PDFs included/);
  assert.doesNotMatch(success, /missing|failed|progressbar/);

  const report = render({ ...archive, downloaded: 0, failed: 3, filenames: [], blob: new Blob(['{}']) });
  assert.match(report, /Report ready/);
  assert.match(report, /download-report\.json/);
  assert.match(report, /1 file · 2 B/);
  assert.match(report, /only the download report/);
  assert.doesNotMatch(report, /results-export__pdf-name|No PDFs available|progressbar/);
  assert.match(report, />Download ZIP<\/button>/);
});
