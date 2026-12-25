import { useId, useMemo, useState, type MouseEvent } from 'react';
import { getQueryOverlap, type QueryResult } from '../lib/query-overlap';

const positions: Record<number, [number, number]> = {
  1: [116, 106], 2: [284, 106], 3: [200, 99],
  4: [200, 260], 5: [146, 188], 6: [254, 188], 7: [200, 166],
};
const circleRadius = 100;
const vennCircles = [
  { cx: 152, cy: 132, name: 'a' },
  { cx: 248, cy: 132, name: 'b' },
  { cx: 200, cy: 216, name: 'c' },
];

export default function QueryOverlap({ queries }: { queries: QueryResult[] }) {
  const diagramId = useId();
  const overlap = useMemo(() => getQueryOverlap(queries), [queries]);
  const canDrawVenn = overlap.regions.length > 0;
  const [view, setView] = useState<'venn' | 'matrix'>(canDrawVenn ? 'venn' : 'matrix');
  const [selectedMask, setSelectedMask] = useState(() => {
    const populated = overlap.regions.filter(region => region.papers.length > 0);
    return populated.find(({ mask }) => (mask & (mask - 1)) !== 0)?.mask ?? populated[0]?.mask ?? 1;
  });
  const [[row, column], setCell] = useState(() => {
    for (const [i, counts] of overlap.matrix.entries()) {
      const j = counts.findIndex((count, index) => index > i && count > 0);
      if (j !== -1) return [i, j];
    }
    const first = overlap.matrix.findIndex((counts, i) => counts[i] > 0);
    return [first, first];
  });
  if (overlap.total === 0) return null;

  const showVenn = canDrawVenn && view === 'venn';
  const circles = vennCircles.slice(0, queries.length);
  const maxCount = overlap.matrix.reduce((max, counts, i) => Math.max(max, counts[i]), 1);
  const label = (mask: number) => queries.filter((_, index) => mask & (1 << index)).map(query => query.query).join(' + ');
  const selectedPapers = showVenn
    ? overlap.regions[selectedMask - 1].papers
    : overlap.getMatrixPapers(row, column);
  const selectionLabel = showVenn ? label(selectedMask)
    : row === column ? queries[row].query : `${queries[row].query} + ${queries[column].query}`;

  function selectRegion(event: MouseEvent<SVGGraphicsElement>) {
    const svg = event.currentTarget.ownerSVGElement;
    const transform = svg?.getScreenCTM();
    if (!svg || !transform) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const { x, y } = point.matrixTransform(transform.inverse());
    // An intersection belongs to every circle containing the point, regardless of paint order.
    let mask = 0;
    circles.forEach(({ cx, cy }, index) => {
      if (Math.hypot(x - cx, y - cy) <= circleRadius) mask |= 1 << index;
    });
    if (mask) setSelectedMask(mask);
  }

  return (
    <section className="query-overlap" aria-label="Query result overlap">
      {canDrawVenn && (
        <div className="query-overlap__header">
          <div className="results-view-switch" role="group" aria-label="Query overlap view">
            <button type="button" aria-pressed={showVenn} onClick={() => setView('venn')}>Venn diagram</button>
            <button type="button" aria-pressed={!showVenn} onClick={() => setView('matrix')}>Matrix</button>
          </div>
        </div>
      )}
      <div className="query-overlap__body" data-query-count={queries.length}>
        {showVenn ? (
          <figure className="query-overlap__figure">
            <svg viewBox={queries.length === 2 ? '0 12 400 240' : '0 0 400 330'} role="group" aria-label="Venn diagram of exact paper counts. Select a region to explore it.">
              <defs>
                {circles.map(({ cx, cy, name }) => (
                  <clipPath key={name} id={`${diagramId}-${name}`} clipPathUnits="userSpaceOnUse">
                    <circle cx={cx} cy={cy} r={circleRadius} />
                  </clipPath>
                ))}
                <mask id={`${diagramId}-selection`} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="330">
                  <rect width="400" height="330" fill="white" />
                  {circles.map(({ cx, cy, name }, index) => (
                    !(selectedMask & (1 << index)) && <circle key={name} cx={cx} cy={cy} r={circleRadius} fill="black" />
                  ))}
                </mask>
              </defs>
              {circles.map(({ cx, cy, name }) => (
                <circle key={name} className={`query-overlap__circle query-overlap__circle--${name}`}
                  cx={cx} cy={cy} r={circleRadius} onClick={selectRegion} />
              ))}
              <g mask={`url(#${diagramId}-selection)`} aria-hidden="true" pointerEvents="none">
                {circles.reduce((region, { name }, index) => (
                  selectedMask & (1 << index)
                    ? <g clipPath={`url(#${diagramId}-${name})`}>{region}</g>
                    : region
                ), <rect className="query-overlap__selection" width="400" height="330" />)}
              </g>
              {queries.map(({ query }, index) => {
                const [x, y] = [[112, 58], [288, 58], [200, 292]][index];
                return (
                  <text key={query} className={`query-overlap__label query-overlap__label--${index}`} x={x} y={y} onClick={selectRegion}>
                    <title>{`${query}: ${overlap.matrix[index][index]} total papers`}</title>
                    <tspan x={x}>{query}</tspan>
                  </text>
                );
              })}
              {overlap.regions.map(({ mask, papers }) => {
                const [x, y] = positions[mask];
                const centerY = queries.length === 2 ? 132 : y;
                return (
                  <g key={mask} className="query-overlap__region" role="button" tabIndex={0}
                    aria-label={`${label(mask)} only: ${papers.length} ${papers.length === 1 ? 'paper' : 'papers'}`}
                    aria-pressed={selectedMask === mask}
                    aria-controls="query-overlap-detail"
                    onClick={() => setSelectedMask(mask)}
                    onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedMask(mask); } }}>
                    <title>{`${label(mask)} only: ${papers.length} papers`}</title>
                    <rect x={x - 21} y={centerY - 21} width="42" height="42" rx="21" />
                    <text x={x} y={centerY} dominantBaseline="central">{papers.length}</text>
                  </g>
                );
              })}
            </svg>
          </figure>
        ) : (
          <div className="query-overlap__matrix">
            <table aria-label="Overlap matrix" style={{ minWidth: `${(queries.length + 1) * 80}px` }}>
              <thead>
                <tr><td />{queries.map(({ query }) => <th scope="col" key={query}>{query}</th>)}</tr>
              </thead>
              <tbody>
                {overlap.matrix.map((counts, rowIndex) => (
                  <tr key={queries[rowIndex].query}>
                    <th scope="row">{queries[rowIndex].query}</th>
                    {counts.map((count, columnIndex) => (
                      <td key={columnIndex}
                        className={`query-overlap__cell${rowIndex === columnIndex ? ' query-overlap__cell--total' : ''}`}
                        style={{ backgroundColor: `rgb(88 166 255 / ${count === 0 ? 0 : 0.08 + (count / maxCount) * 0.32})` }}
                        title={rowIndex === columnIndex
                          ? `${queries[rowIndex].query}: ${count} total papers`
                          : `${queries[rowIndex].query} + ${queries[columnIndex].query}: ${count} shared papers`}>
                        <button className="query-overlap__cell-button" type="button"
                          aria-label={rowIndex === columnIndex
                            ? `${queries[rowIndex].query}: ${count} total papers`
                            : `${queries[rowIndex].query} + ${queries[columnIndex].query}: ${count} shared papers`}
                          aria-pressed={(row === rowIndex && column === columnIndex) || (row === columnIndex && column === rowIndex)}
                          aria-controls="query-overlap-detail"
                          onClick={() => setCell([rowIndex, columnIndex])}>
                          {count}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="query-overlap__detail" id="query-overlap-detail" aria-live="polite">
          <div className="query-overlap__preview" key={showVenn ? selectedMask : `${row}-${column}`} tabIndex={0}>
            <h3>{selectionLabel}</h3>
            <p>{selectedPapers.length} {selectedPapers.length === 1 ? 'paper' : 'papers'} {showVenn
              ? 'in this region only'
              : row === column ? 'matching this query' : 'shared by these queries'}</p>
            {selectedPapers.length > 0 && (
              <ul>
                {selectedPapers.map(paper => <li key={paper.paperId}>{paper.title}</li>)}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
