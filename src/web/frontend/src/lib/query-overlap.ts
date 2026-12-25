import type { Paper } from '../context/SearchContext';
import type { PaperBatch } from '../../../../shared/paper-search';

export type QueryResult = PaperBatch<Paper> & { query: string };
export type QuerySelection =
  | { kind: 'matrix'; row: number; column: number }
  | { kind: 'region'; mask: number };

// Only Venn diagrams use bit masks. A matrix cell includes every region
// containing both queries, including the three-way intersection.
export function includesRegion(selection: QuerySelection, mask: number) {
  if (selection.kind === 'region') return mask === selection.mask;
  const required = (1 << selection.row) | (1 << selection.column);
  return (mask & required) === required;
}

export function getQueryOverlap(queries: QueryResult[]) {
  const memberships = new Map<string, { paper: Paper; indices: Set<number> }>();
  queries.forEach(({ papers }, index) => {
    for (const paper of papers) {
      const entry = memberships.get(paper.paperId);
      if (entry) entry.indices.add(index);
      else memberships.set(paper.paperId, { paper, indices: new Set([index]) });
    }
  });

  // Only Venn diagrams need exact regions. Matrix indices can exceed the width of a bit mask.
  const canDrawVenn = queries.length === 2 || queries.length === 3;
  const regions = Array.from({ length: canDrawVenn ? 2 ** queries.length - 1 : 0 }, (_, index) => ({
    mask: index + 1,
    papers: [] as Paper[],
  }));
  const matrix = queries.map(() => queries.map(() => 0));
  let shared = 0;
  for (const { paper, indices } of memberships.values()) {
    if (indices.size > 1) shared++;
    for (const row of indices) {
      for (const column of indices) matrix[row][column]++;
    }
    if (canDrawVenn) {
      let mask = 0;
      for (const index of indices) mask |= 1 << index;
      regions[mask - 1].papers.push(paper);
    }
  }

  function getMatrixPapers(row: number, column: number) {
    const papers: Paper[] = [];
    for (const entry of memberships.values()) {
      if (entry.indices.has(row) && entry.indices.has(column)) papers.push(entry.paper);
    }
    return papers;
  }

  return { regions, matrix, total: memberships.size, shared, getMatrixPapers };
}

export type Overlap = ReturnType<typeof getQueryOverlap>;
