// Application cap for bulk retrieval. Relevance has a separate API ceiling.
export const MAX_RESULTS_PER_QUERY = 10_000;
export const RELEVANCE_LIMIT = 1_000;
const RELEVANCE_PAGE_SIZE = 100;
const SEARCH_URL = 'https://api.semanticscholar.org/graph/v1/paper/search';

export type SearchMode = 'auto' | 'bulk';

export function usesBulkSearch(query: string, mode: SearchMode = 'auto'): boolean {
  if (mode === 'bulk') return true;
  // A hyphen inside an ordinary word is not a negation operator.
  return /[+|"*()~]|(?:^|\s)-\S/.test(query);
}

export function paperSearchUrl(query: string, filters: URLSearchParams, mode: SearchMode = 'auto'): string {
  const params = new URLSearchParams(filters);
  params.set('query', query);
  if (params.has('openAccessPdf')) params.set('openAccessPdf', '');

  if (usesBulkSearch(query, mode)) {
    // Bulk search uses continuation tokens and has no page-size parameter.
    params.delete('limit');
    params.delete('offset');
    return `${SEARCH_URL}/bulk?${params}`;
  }
  return `${SEARCH_URL}?${params}`;
}

export function validResultLimit(value: string): boolean {
  return /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_RESULTS_PER_QUERY;
}

export type PaperBatch<T> = {
  papers: T[];
  total?: number;
  truncated?: boolean;
};

type SearchPage<T> = { data: T[]; next?: number; token?: string; total?: number };

// Follow server cursors, never the estimated total. Count unique IDs within each
// query so that overlapping pages do not consume the user's remaining allowance.
export async function fetchPaperPages<T extends { paperId: string; title: string }>(
  query: string,
  filters: URLSearchParams,
  loadPage: (url: string) => Promise<unknown>,
  signal?: AbortSignal,
  onPage?: (received: number, limit: number) => void,
  mode: SearchMode = 'auto',
): Promise<PaperBatch<T>> {
  const requested = filters.get('limit') ?? '50';
  if (!validResultLimit(requested)) throw new RangeError(`Results per query must be an integer from 1 to ${MAX_RESULTS_PER_QUERY}.`);
  const bulk = usesBulkSearch(query, mode);
  const limit = bulk ? Number(requested) : Math.min(Number(requested), RELEVANCE_LIMIT);
  const params = new URLSearchParams(filters);
  const papers = new Map<string, T>();
  const tokens = new Set<string>();
  let total: number | undefined;
  let truncated = false;
  let offset = 0;
  params.delete('token');
  params.delete('offset');

  while (papers.size < limit) {
    signal?.throwIfAborted();
    if (!bulk) {
      params.set('offset', String(offset));
      params.set('limit', String(Math.min(RELEVANCE_PAGE_SIZE, limit - papers.size, RELEVANCE_LIMIT - offset)));
    }
    const page = await loadPage(paperSearchUrl(query, params, mode)) as SearchPage<T>;
    signal?.throwIfAborted();
    if (!Array.isArray(page?.data) || !page.data.every(p => typeof p?.paperId === 'string' && p.paperId && typeof p.title === 'string')) {
      throw new Error('Semantic Scholar returned invalid search results. Please try again.');
    }
    if (typeof page.total === 'number' && Number.isSafeInteger(page.total) && page.total >= 0) total ??= page.total;
    if (!page.data.length) break;

    for (const paper of page.data) {
      if (papers.has(paper.paperId)) continue;
      if (papers.size === limit) { truncated = true; break; }
      papers.set(paper.paperId, paper);
    }
    const more = bulk ? page.token != null && page.token !== '' : page.next != null;
    if (papers.size === limit) {
      truncated ||= more || (total !== undefined && total > limit);
      break;
    }
    if (!more) break;
    if (bulk) {
      if (typeof page.token !== 'string' || tokens.has(page.token)) throw new Error('Invalid or repeated search token.');
      tokens.add(page.token);
      params.set('token', page.token);
    } else {
      if (typeof page.next !== 'number' || !Number.isSafeInteger(page.next) || page.next <= offset) {
        throw new Error('Invalid or repeated search offset.');
      }
      if (page.next >= RELEVANCE_LIMIT) { truncated = true; break; }
      offset = page.next;
    }
    onPage?.(papers.size, limit);
  }

  const batch: PaperBatch<T> = { papers: [...papers.values()] };
  if (total !== undefined) batch.total = total;
  if (truncated) batch.truncated = true;
  return batch;
}
