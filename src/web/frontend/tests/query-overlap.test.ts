import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getQueryOverlap, includesRegion, type QuerySelection } from '../src/lib/query-overlap.ts';

const paper = (paperId: string) => ({ paperId, title: paperId });

test('partitions all seven exact intersections and deduplicates within each query', () => {
  const result = getQueryOverlap([
    { query: 'A', papers: ['a', 'a', 'ab', 'ac', 'abc'].map(paper) },
    { query: 'B', papers: ['b', 'ab', 'bc', 'abc'].map(paper) },
    { query: 'C', papers: ['c', 'ac', 'bc', 'abc'].map(paper) },
  ]);
  assert.equal(result.total, 7);
  assert.equal(result.shared, 4);
  assert.deepEqual(result.matrix, [[4, 2, 2], [2, 4, 2], [2, 2, 4]]);
  assert.deepEqual(result.regions.map(region => region.papers.map(paper => paper.paperId)), [
    ['a'], ['b'], ['ab'], ['c'], ['ac'], ['bc'], ['abc'],
  ]);
  assert.deepEqual(result.getMatrixPapers(0, 1).map(paper => paper.paperId), ['ab', 'abc']);
  assert.equal(result.getMatrixPapers(0, 0).length, result.matrix[0][0]);
  result.matrix.forEach((row, i) => row.forEach((count, j) => {
    assert.equal(result.getMatrixPapers(i, j).length, count);
  }));
});

test('keeps empty regions for disjoint and empty query results', () => {
  const result = getQueryOverlap([
    { query: 'A', papers: [paper('a')] },
    { query: 'B', papers: [paper('b')] },
    { query: 'C', papers: [] },
  ]);
  assert.equal(result.total, 2);
  assert.equal(result.shared, 0);
  assert.deepEqual(result.matrix, [[1, 0, 0], [0, 1, 0], [0, 0, 0]]);
  assert.deepEqual(result.regions.map(region => region.papers.length), [1, 1, 0, 0, 0, 0, 0]);
  assert.deepEqual(result.getMatrixPapers(0, 1), []);
});

test('two queries have three exact regions and inclusive matrix totals', () => {
  const result = getQueryOverlap([
    { query: 'A', papers: ['a', 'ab'].map(paper) },
    { query: 'B', papers: ['ab', 'ab'].map(paper) },
  ]);
  assert.equal(result.shared, 1);
  assert.deepEqual(result.regions, [
    { mask: 1, papers: [paper('a')] },
    { mask: 2, papers: [] },
    { mask: 3, papers: [paper('ab')] },
  ]);
  assert.deepEqual(result.matrix, [[2, 1], [1, 1]]);
});

test('larger searches use only the matrix and count papers shared by several queries once', () => {
  const result = getQueryOverlap([
    { query: 'A', papers: ['ad', 'abcd'].map(paper) },
    { query: 'B', papers: [paper('abcd')] },
    { query: 'C', papers: [paper('abcd')] },
    { query: 'D', papers: ['d', 'abcd', 'ad', 'ad'].map(paper) },
  ]);
  assert.deepEqual(result.regions, []);
  assert.equal(result.shared, 2);
  assert.deepEqual(result.matrix, [[2, 1, 1, 2], [1, 1, 1, 1], [1, 1, 1, 1], [2, 1, 1, 3]]);
  assert.deepEqual(result.getMatrixPapers(3, 0), ['ad', 'abcd'].map(paper));
  assert.equal(result.getMatrixPapers(3, 3).length, 3);
});

test('matrix entries beyond 32 queries remain distinct', () => {
  const result = getQueryOverlap(Array.from({ length: 33 }, (_, index) => ({
    query: String(index), papers: [paper(String(index))],
  })));
  assert.equal(result.shared, 0);
  assert.equal(result.matrix[0][32], 0);
  assert.deepEqual(result.getMatrixPapers(32, 32), [paper('32')]);
});

test('Venn highlights match the matrix preview, including totals and three-way intersections', () => {
  const overlap = getQueryOverlap([1, 2, 4].map(bit => ({
    query: String(bit),
    papers: [1, 2, 3, 4, 5, 6, 7].filter(mask => bit & mask).map(mask => paper(String(mask))),
  })));
  overlap.matrix.forEach((counts, row) => counts.forEach((_, column) => {
    const selection: QuerySelection = { kind: 'matrix', row, column };
    const highlighted = overlap.regions.filter(({ mask }) => includesRegion(selection, mask)).flatMap(r => r.papers);
    assert.deepEqual(new Set(highlighted), new Set(overlap.getMatrixPapers(row, column)));
  }));
  const exact: QuerySelection = { kind: 'region', mask: 3 };
  assert.equal(includesRegion(exact, 3), true);
  assert.equal(includesRegion(exact, 7), false);
});
