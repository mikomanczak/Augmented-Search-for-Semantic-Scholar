import fs from 'fs';
import axios from 'axios';
import * as fastcsv from 'fast-csv';
import { paperSearchUrl } from '../shared/paper-search';

interface Author {
  name: string;
}

interface Paper {
  paperId: string;
  title: string;
}

interface PaperDetails {
  year: number;
  authors: Author[];
  externalIds: { DOI?: string };
}

const alreadySavedPapers = new Set<string>();

const authHeaders = (apiKey?: string) => apiKey ? { 'x-api-key': apiKey } : undefined;

async function getPaperDetails(paperID: string, apiKey?: string): Promise<PaperDetails> {
  console.log(`fetching paper details from https://api.semanticscholar.org/graph/v1/paper/${paperID}`);
  const paperDetails = await axios.get(`https://api.semanticscholar.org/graph/v1/paper/${paperID}?fields=year,authors,externalIds`, { headers: authHeaders(apiKey) });
  return paperDetails.data;
}

function getAuthorsNames(listOfAuthors: Author[]): string {
  return listOfAuthors.map(a => a.name).join(', ');
}

async function searchForPaper(keyword: string, csvStream: fastcsv.CsvFormatterStream<fastcsv.FormatterRow, fastcsv.FormatterRow>, apiKey?: string): Promise<void> {
  console.log('searching for keyword: ' + keyword + '...');
  const limit = 10;
  const url = paperSearchUrl(keyword, new URLSearchParams({ limit: String(limit) }));
  const response = await axios.get(url, { headers: authHeaders(apiKey) });
  const listOfPapers: Paper[] = response.data.data.slice(0, limit);
  for (const paper of listOfPapers) {
    if (alreadySavedPapers.has(paper.paperId)) { continue; }
    csvStream.write([paper.paperId]);
    csvStream.write([paper.title]);
    const paperDetails = await getPaperDetails(paper.paperId, apiKey);
    csvStream.write([paperDetails.year]);
    csvStream.write([getAuthorsNames(paperDetails.authors)]);
    csvStream.write([paperDetails.externalIds.DOI]);
    alreadySavedPapers.add(paper.paperId);
  }
}

export async function runSearch(keywords: string[], apiKey?: string, outputCsvFilePath = 'output.csv'): Promise<void> {
  const writeStream = fs.createWriteStream(outputCsvFilePath, { flags: 'a' });
  const csvStream = fastcsv.format({ headers: true });
  csvStream.pipe(writeStream);

  try {
    for (const keyword of keywords) {
      await searchForPaper(keyword, csvStream, apiKey);
    }
  } finally {
    csvStream.end();
  }
}
