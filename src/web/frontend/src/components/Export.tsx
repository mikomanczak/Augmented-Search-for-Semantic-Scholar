import { Paper, useSearch } from '../context/SearchContext';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { downloadPdfs, getPdfCandidates, type DownloadProgress } from '../lib/pdf-download';
import { toBibtex } from '../lib/bibtex';
import PdfFolder from './PdfFolder';
import './SearchProgressModal.css';
import './SearchProgress.css';

const CSV_COLUMNS = [
  'paperId',
  'title',
  'abstract',
  'year',
  'authors',
  'venue',
  'publicationTypes',
  'citationCount',
  'url',
  'openAccessPdfUrl',
] as const;

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function downloadFile(content: string, type: string, filename: string) {
  saveBlob(new Blob([content], { type }), filename);
}

function escapeCsvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(papers: Paper[]): string {
  const rows = papers.map(paper => [
    paper.paperId,
    paper.title,
    paper.abstract,
    paper.year,
    paper.authors?.map(author => author.name).join('; '),
    paper.venue,
    paper.publicationTypes?.join('; '),
    paper.citationCount,
    paper.url,
    paper.openAccessPdf?.url,
  ]);

  // The BOM helps spreadsheet apps recognize UTF-8 text such as author names.
  return `\uFEFF${[
    CSV_COLUMNS.join(','),
    ...rows.map(row => row.map(escapeCsvCell).join(',')),
  ].join('\r\n')}`;
}

function countLabel(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

type MetadataFormat = 'csv' | 'json' | 'bibtex';

function metadataPreview(papers: Paper[], format: MetadataFormat) {
  if (!papers.length) return 'No papers available';
  const sample = papers.slice(0, 3).map(({ title, year }) => ({
    title: title.length > 22 ? title.slice(0, 21).trimEnd() + '…' : title,
    year,
  }));
  if (format === 'json') return JSON.stringify(sample.slice(0, 1), null, 2);
  if (format === 'bibtex') return toBibtex([{ ...sample[0], paperId: 'example' }]);
  return ['title,year', ...sample.map(({ title, year }) => `${escapeCsvCell(title)},${year ?? ''}`)].join('\n');
}

function ZipPreview({ filename, count }: { filename: string; count: number }) {
  const files = count > 3
    ? ['paper1.pdf', 'paper2.pdf', `… ${(count - 2).toLocaleString()} more`]
    : Array.from({ length: count }, (_, index) => `paper${index + 1}.pdf`);

  return (
    <div className="results-export__preview" role="img"
      aria-label={`Example ZIP folder ${filename} with up to ${countLabel(count, 'PDF')}`}>
      <div className="results-export__zip-name">
        <svg className="results-export__file-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none">
          <path d="M2 6V4a1 1 0 0 1 1-1h5l2 3h7a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6Z" />
          <path d="M12 6v2m0 2v2m0 2v3m0-8h2m-2 4h2" />
        </svg>
        {filename}
      </div>
      <ul className="results-export__zip-files">
        {files.map(file => (
          <li key={file}>
            {file.endsWith('.pdf') && (
              <svg className="results-export__file-icon" aria-hidden="true" viewBox="0 0 20 20" fill="none">
                <path d="M11 2H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7l-5-5Z" />
                <path d="M11 2v5h5M7 11h6M7 14h4" />
              </svg>
            )}
            {file}
          </li>
        ))}
        {count === 0 && <li>No PDFs available</li>}
      </ul>
    </div>
  );
}

type PdfArchive = Awaited<ReturnType<typeof downloadPdfs>> & { filename: string };

function archiveSummary({ downloaded, failed }: PdfArchive) {
  if (!downloaded) return 'No PDFs could be fetched. The ZIP contains only the download report.';
  return `${countLabel(downloaded, 'PDF')} in the ZIP${failed ? ` · ${failed} failed` : ''}. A download report is included.`;
}

export function PdfDownloadModal({ progress, onDismiss, onSave }: {
  progress: DownloadProgress | PdfArchive;
  onDismiss: () => void;
  onSave: (archive: PdfArchive) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const saveRef = useRef<HTMLButtonElement>(null);
  const ready = 'blob' in progress;
  const { downloaded, failed } = progress;
  const total = ready ? downloaded + failed : progress.total;
  const completed = ready ? total : progress.completed;
  const percent = completed * 100 / total;

  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  useLayoutEffect(() => {
    if (ready) saveRef.current?.focus();
  }, [ready]);

  return (
    <dialog ref={dialogRef} className="search-progress-modal results-export__progress" aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); onDismiss(); }}>
      <PdfFolder downloaded={downloaded} />
      <div className="search-progress__heading">
        <h2 id={titleId}>{ready ? 'ZIP ready' : progress.packaging ? 'Preparing ZIP…' : 'Downloading PDFs'}</h2>
        <span className="search-progress__percent" aria-hidden="true">{Math.floor(percent)}%</span>
      </div>
      <div className="search-progress__track" role="progressbar" aria-label="PDF download progress"
        aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed}>
        <div className="search-progress__fill" style={{ width: `${percent}%` }} />
      </div>
      <p role="status">
        {ready
          ? archiveSummary(progress)
          : `${completed} of ${total} checked · ${downloaded} downloaded · ${failed} failed`}
      </p>
      {!ready && !progress.packaging && (
        <ul className="results-export__active-papers" aria-label="Papers being downloaded"
          style={{ gridTemplateRows: `repeat(${progress.activePapers.length}, 2.8em)` }}>
          {progress.activePapers.map((paper, slot) => paper && (
            <li key={paper.paperId} style={{ gridRow: slot + 1 }}>
              <span title={paper.title}>{paper.title || paper.paperId}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="results-export__progress-actions">
        <button type="button" onClick={onDismiss}>{ready ? 'Close' : 'Cancel download'}</button>
        {ready && (
          <button type="button" ref={saveRef} className="results-export__download" onClick={() => onSave(progress)}>
            Download ZIP
          </button>
        )}
      </div>
    </dialog>
  );
}

export default function Export({ papers }: { papers?: Paper[] }) {
  const { results, queryResults, isSearching, hasSuccessfulSearch } = useSearch();
  const mergedResults = papers ?? results;
  const [selection, setSelection] = useState('merged');
  const [format, setFormat] = useState<MetadataFormat>('csv');
  const selectionId = useId();
  const selectedQuery = selection === 'merged' ? undefined : queryResults[Number(selection)];
  const exportResults = selection === 'merged' ? mergedResults : selectedQuery?.papers ?? [];
  const filenamePrefix = selection === 'merged' ? '' : `query-${Number(selection) + 1}-`;
  const [pdfSelection, setPdfSelection] = useState('merged');
  const pdfQuery = pdfSelection === 'merged' ? undefined : queryResults[Number(pdfSelection)];
  const pdfResults = pdfSelection === 'merged' ? mergedResults : pdfQuery?.papers ?? [];
  const pdfCandidates = getPdfCandidates(pdfResults);
  const pdfFilename = pdfSelection === 'merged' ? 'open-access-pdfs.zip' : `query-${Number(pdfSelection) + 1}-open-access-pdfs.zip`;
  const downloadController = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<DownloadProgress | PdfArchive | null>(null);
  const [downloadMessage, setDownloadMessage] = useState('');
  const pdfEndpoint = import.meta.env.VITE_PDF_API_URL?.trim() || (import.meta.env.DEV
    ? '/api/pdfs'
    : 'https://augmented-search-for-semantic-scholar.onrender.com/api/pdfs');

  useEffect(() => () => downloadController.current?.abort(), []);

  async function handlePdfDownload() {
    if (progress || downloadController.current || !pdfCandidates.length) return;
    const controller = new AbortController();
    downloadController.current = controller;
    setDownloadMessage('');
    try {
      const result = await downloadPdfs(pdfCandidates, {
        signal: controller.signal,
        endpoint: pdfEndpoint,
        onProgress: setProgress,
      });
      if (controller.signal.aborted) return;
      setProgress({ ...result, filename: pdfFilename });
    } catch (error) {
      setProgress(null);
      setDownloadMessage(controller.signal.aborted
        ? 'Download cancelled. No ZIP was saved.'
        : error instanceof Error ? error.message : 'Could not create the PDF archive.');
    } finally {
      downloadController.current = null;
    }
  }

  function dismissDownload() {
    if (downloadController.current) downloadController.current.abort();
    else setProgress(null);
  }

  function saveArchive(archive: PdfArchive) {
    saveBlob(archive.blob, archive.filename);
    setProgress(null);
    setDownloadMessage(archiveSummary(archive));
  }

  function handleExport() {
    if (format === 'json') {
      downloadFile(JSON.stringify(exportResults, null, 2), 'application/json;charset=utf-8', `${filenamePrefix}search-results.json`);
    } else if (format === 'csv') {
      downloadFile(toCsv(exportResults), 'text/csv;charset=utf-8', `${filenamePrefix}search-results.csv`);
    } else if (format === 'bibtex') {
      downloadFile(toBibtex(exportResults), 'application/x-bibtex;charset=utf-8', `${filenamePrefix}search-results.bib`);
    }
  }

  if (!hasSuccessfulSearch || isSearching || !mergedResults.length) return null;

  return (
    <section className="results-export" aria-label="Downloads">
      <section className="results-export__section" aria-label="Paper metadata">
        <h2>Paper metadata</h2>
        <div className="results-export__selection">
          <select id={selectionId} aria-label="Metadata query" value={selection}
            onChange={event => { setSelection(event.target.value); }}>
            <option value="merged">All queries ({countLabel(mergedResults.length, 'paper')})</option>
            {queryResults.map((result, index) => (
              <option key={index} value={String(index)}>
                {result.query} ({countLabel(result.papers.length, 'paper')})
              </option>
            ))}
          </select>
          <select className="results-export__format" id={`${selectionId}-format`} aria-label="Results export format"
            value={format} disabled={exportResults.length === 0}
            onChange={event => setFormat(event.target.value as MetadataFormat)}>
            <option value="csv">CSV</option>
            <option value="json">JSON</option>
            <option value="bibtex">BibTeX</option>
          </select>
        </div>
        <pre className="results-export__preview" aria-label={`Example ${format.toUpperCase()} metadata`}><code>{metadataPreview(exportResults, format)}</code></pre>
        <button className="results-export__download" type="button" aria-label="Download metadata" disabled={exportResults.length === 0}
          onClick={handleExport}>
          <svg className="results-export__icon" aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <path d="M10 2.75v9.5m0 0 3.5-3.5M10 12.25l-3.5-3.5M3.75 13.25v3h12.5v-3" />
          </svg>
          Download metadata
        </button>
      </section>
      <section className="results-export__section results-export__pdfs" aria-label="Open-access PDFs">
        <h2>Open-access PDFs</h2>
        <div className="results-export__selection">
          <select id={`${selectionId}-pdf-query`} aria-label="PDF queries" value={pdfSelection}
            onChange={event => { setPdfSelection(event.target.value); setDownloadMessage(''); }}>
            <option value="merged">All queries ({countLabel(getPdfCandidates(mergedResults).length, 'paper')})</option>
            {queryResults.map((result, index) => (
              <option key={index} value={String(index)}>{result.query} ({countLabel(getPdfCandidates(result.papers).length, 'paper')})</option>
            ))}
          </select>
        </div>
        <ZipPreview filename={pdfFilename} count={pdfCandidates.length} />
        <button className="results-export__download" aria-haspopup="dialog" aria-label="Download PDFs (.zip) — open access" type="button"
          disabled={pdfCandidates.length === 0} onClick={() => void handlePdfDownload()}>
          <svg className="results-export__icon" aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <path d="M10 2.75v9.5m0 0 3.5-3.5M10 12.25l-3.5-3.5M3.75 13.25v3h12.5v-3" />
          </svg>
          Download PDFs (.zip)
        </button>
        {progress && <PdfDownloadModal progress={progress} onDismiss={dismissDownload} onSave={saveArchive} />}
        {downloadMessage && <p className="results-export__status" role="status">{downloadMessage}</p>}
      </section>
    </section>
  );
}
