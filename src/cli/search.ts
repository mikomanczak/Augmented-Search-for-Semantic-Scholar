import fs from 'node:fs/promises';
import axios from 'axios';
import { writeToString } from 'fast-csv';
import { fetchPaperPages } from '../shared/paper-search';
import { retryOn429 } from '../shared/retry';

interface Paper {
  paperId: string;
  title: string;
  year?: number | null;
  authors?: { name: string }[] | null;
  externalIds?: { DOI?: string } | null;
}

export async function runSearch(keywords: string[], apiKey?: string, outputCsvFilePath = 'output.csv', limit = 10): Promise<void> {
  const papers = new Map<string, Paper>();
  const filters = new URLSearchParams({ limit: String(limit), fields: 'paperId,title,year,authors,externalIds' });
  for (const keyword of keywords) {
    const batch = await fetchPaperPages<Paper>(keyword, filters, async url => {
      const response = await retryOn429(
        () => axios.get(url, {
          headers: apiKey ? { 'x-api-key': apiKey } : undefined,
          validateStatus: status => status === 200 || status === 429,
        }),
        response => response.headers['retry-after'] ?? null,
      );
      if (response.status === 429) throw new Error('Semantic Scholar rate limit reached.');
      return response.data;
    });
    for (const paper of batch.papers) papers.set(paper.paperId, paper);
    const total = batch.total === undefined ? '' : ` of ~${batch.total} matches`;
    console.log(`${keyword}: ${batch.papers.length} retrieved${total}${batch.truncated ? ' (limit reached)' : ''}`);
  }

  // Write only after all pages succeed so retrying a failed search cannot append partial rows.
  if (!papers.size) return;
  const rows = [...papers.values()].map(paper => ({
    paperId: paper.paperId,
    title: paper.title,
    year: paper.year ?? '',
    authors: paper.authors?.map(author => author.name).join(', ') ?? '',
    DOI: paper.externalIds?.DOI ?? '',
  }));
  const size = await fs.stat(outputCsvFilePath).then(stat => stat.size, error => {
    if (error.code === 'ENOENT') return 0;
    throw error;
  });
  const csv = await writeToString(rows, { headers: size === 0, includeEndRowDelimiter: true });
  await fs.appendFile(outputCsvFilePath, csv);
}
