import { useSearch } from '../context/SearchContext';
import { usesBulkSearch } from '../../../../shared/paper-search.ts';
import { Fragment, useMemo, useRef, useState } from 'react';
import Export from './Export';
import QueryOverlap from './QueryOverlap';

const PAGE_SIZE = 50;

type SortOrder = 'relevance' | 'newest' | 'oldest' | 'most-cited' | 'least-cited';

export default function Results() {
  const { keywords, queryResults, results, isMockResultsEnabled } = useSearch();
  const queryCount = queryResults.length || keywords.length;
  const [page, setPage] = useState(0);
  const papersRef = useRef<HTMLElement>(null);
  const pageCount = Math.ceil(results.length / PAGE_SIZE);
  const start = page * PAGE_SIZE;
  const [sortOrder, setSortOrder] = useState<SortOrder>('relevance');
  const [view, setView] = useState<'full' | 'compact'>('full');
  const sortedResults = useMemo(() => {
    if (sortOrder === 'relevance') return results;
    return results
      .map((paper, index) => ({ paper, index }))
      .sort((a, b) => {
        const byDate = sortOrder === 'newest' || sortOrder === 'oldest';
        const aValue = byDate ? a.paper.year : a.paper.citationCount;
        const bValue = byDate ? b.paper.year : b.paper.citationCount;
        if (aValue == null && bValue == null) return a.index - b.index;
        if (aValue == null) return 1;
        if (bValue == null) return -1;
        const descending = sortOrder === 'newest' || sortOrder === 'most-cited';
        return (descending ? bValue - aValue : aValue - bValue) || a.index - b.index;
      })
      .map(({ paper }) => paper);
  }, [results, sortOrder]);

  function changePage(next: number) {
    setPage(next);
    papersRef.current?.focus({ preventScroll: true });
    papersRef.current?.scrollIntoView({ block: 'start' });
  }

  const pagination = pageCount > 1 && (
    <nav className="results-pagination" aria-label="Paper pages">
      <button type="button" className="secondary-button" disabled={page === 0}
        onClick={() => changePage(page - 1)}>Previous</button>
      <span aria-live="polite">
        {start + 1}–{Math.min(start + PAGE_SIZE, results.length)} of {results.length}
      </span>
      <button type="button" className="secondary-button" disabled={page + 1 === pageCount}
        onClick={() => changePage(page + 1)}>Next</button>
    </nav>
  );

  return (
    <section className="results-view">
      <div className="results-overview">
        <header className="results-header">
          <div className="results-header__summary">
            <h1>{results.length.toLocaleString()} unique {results.length === 1 ? 'paper' : 'papers'}</h1>
            <span>from {queryCount} {queryCount === 1 ? 'query' : 'queries'}</span>
            {isMockResultsEnabled && <span className="mock-results-badge">Local mock data</span>}
          </div>
        </header>
        <div className="results-overview__body">
          <section className="search-coverage">
            <h2 id="coverage-heading">Results per query</h2>
            <table aria-labelledby="coverage-heading">
              <thead>
                <tr>
                  <th scope="col">Query</th>
                  <th scope="col">Retrieved</th>
                  <th scope="col">Matches</th>
                </tr>
              </thead>
              <tbody>
                {queryResults.map(({ query, papers, total, truncated }, index) => (
                  <tr key={index}>
                    <th scope="row">
                      {query}
                      {truncated && <span className="search-coverage__limit">Limit reached</span>}
                    </th>
                    <td>{papers.length.toLocaleString()}</td>
                    <td>{total === undefined ? '—' : `${usesBulkSearch(query) ? '≈ ' : ''}${total.toLocaleString()}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <Export papers={results} />
        </div>
        {results.length > 0 && (
          <section className="results-explore" aria-labelledby="results-explore-heading">
            <h2 id="results-explore-heading">Results insights</h2>
            {queryResults.length === 3 ? (
              <QueryOverlap queries={queryResults} />
            ) : (
              <p className="results-explore__hint">Run exactly three queries to see which papers they share.</p>
            )}
          </section>
        )}
      </div>
      <section className="results-papers" aria-label="Papers" ref={papersRef} tabIndex={-1}>
        {results.length === 0 && (
          <p className="results-message">No papers found. Try changing your query or filters.</p>
        )}
        {results.length > 0 && (
          <div className="results-toolbar" role="group" aria-label="Search result controls">
            <div className="results-toolbar__controls">
              <div className="results-view-switch" role="group" aria-label="Results view">
                <button type="button" aria-pressed={view === 'full'} onClick={() => setView('full')}>Full view</button>
                <button type="button" aria-pressed={view === 'compact'} onClick={() => setView('compact')}>Compact view</button>
              </div>
              <label className="sort-control">
                <select
                  aria-label="Sort by"
                  value={sortOrder}
                  onChange={event => { setSortOrder(event.target.value as SortOrder); setPage(0); }}
                >
                  <option value="relevance">Sort: {queryResults.some(({ query }) => usesBulkSearch(query)) ? 'Query order' : 'Relevance'}</option>
                  <option value="newest">Sort: Publication date (newest)</option>
                  <option value="oldest">Sort: Publication date (oldest)</option>
                  <option value="most-cited">Sort: Citation count (highest)</option>
                  <option value="least-cited">Sort: Citation count (lowest)</option>
                </select>
              </label>
            </div>
          </div>
        )}
        <div className="paper-list">
          {sortedResults.slice(start, start + PAGE_SIZE).map(paper => (
            <article className="paper-card" key={paper.paperId}>
              <div className="paper-heading">
                <h3>{paper.url ? <a href={paper.url} target="_blank" rel="noreferrer">{paper.title}</a> : paper.title}</h3>
                <div className="paper-badges">
                  {paper.year != null && <span className="paper-badge paper-badge--year" aria-label={`Published in ${paper.year}`}>{paper.year}</span>}
                  {paper.citationCount != null && (
                    <span
                      className="paper-badge paper-badge--citations"
                      aria-label={`${paper.citationCount.toLocaleString()} ${paper.citationCount === 1 ? 'citation' : 'citations'}`}
                      title={`${paper.citationCount.toLocaleString()} ${paper.citationCount === 1 ? 'citation' : 'citations'}`}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                        <path d="M10 11H4V7h6v7a5 5 0 0 1-5 5M20 11h-6V7h6v7a5 5 0 0 1-5 5" />
                      </svg>
                      {paper.citationCount.toLocaleString()}
                    </span>
                  )}
                  {paper.openAccessPdf?.url && (
                    <a className="paper-badge paper-badge--pdf" href={paper.openAccessPdf.url} target="_blank" rel="noreferrer">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                        <path d="M14 2v6h6M8 13h8M8 17h5" />
                      </svg>
                      PDF
                    </a>
                  )}
                </div>
              </div>
              {(paper.venue || !!paper.authors?.length) && (
                <p className="paper-meta">
                  {paper.venue}
                  {paper.venue && !!paper.authors?.length && ' · '}
                  {paper.authors?.map((author, index) => (
                    <Fragment key={`${author.authorId ?? author.name}-${index}`}>
                      {index > 0 && ', '}
                      {author.authorId ? (
                        <a href={`https://www.semanticscholar.org/author/${encodeURIComponent(author.authorId)}`} target="_blank" rel="noreferrer">
                          {author.name}
                        </a>
                      ) : author.name}
                    </Fragment>
                  ))}
                </p>
              )}
              {view === 'full' && paper.abstract && <p className="paper-abstract">{paper.abstract}</p>}
            </article>
          ))}
        </div>
        {pagination}
      </section>
    </section>
  );
}
