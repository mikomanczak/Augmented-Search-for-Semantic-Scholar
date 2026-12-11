const SEARCH_URL = 'https://api.semanticscholar.org/graph/v1/paper/search';

export function usesBulkSearch(query: string): boolean {
  // A hyphen inside an ordinary word is not a negation operator.
  return /[+|"*()~]|(?:^|\s)-\S/.test(query);
}

export function paperSearchUrl(query: string, filters: URLSearchParams): string {
  const params = new URLSearchParams(filters);
  params.set('query', query);
  if (params.has('openAccessPdf')) params.set('openAccessPdf', '');

  if (usesBulkSearch(query)) {
    // Bulk search uses continuation tokens and has no page-size parameter.
    params.delete('limit');
    params.delete('offset');
    return `${SEARCH_URL}/bulk?${params}`;
  }
  return `${SEARCH_URL}?${params}`;
}
