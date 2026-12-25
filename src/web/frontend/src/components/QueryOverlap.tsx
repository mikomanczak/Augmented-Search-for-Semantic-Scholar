import { useId, useMemo, useState, type MouseEvent } from 'react';
import { includesRegion, type Overlap, type QueryResult, type QuerySelection } from '../lib/query-overlap';
import type { Paper } from '../context/SearchContext';

type Props = { queries: QueryResult[]; overlap: Overlap };
type SelectionProps = Props & { selection: QuerySelection; onSelect: (selection: QuerySelection) => void };

function initialSelection(overlap: Overlap): QuerySelection {
  const populated = overlap.regions.filter(region => region.papers.length > 0);
  const intersection = populated.find(({ mask }) => (mask & (mask - 1)) !== 0);
  if (intersection) return { kind: 'region', mask: intersection.mask };
  if (populated.length) return { kind: 'region', mask: populated[0].mask };
  for (const [row, counts] of overlap.matrix.entries()) {
    const column = counts.findIndex((count, i) => i > row && count > 0);
    if (column !== -1) return { kind: 'matrix', row, column };
  }
  const first = overlap.matrix.findIndex((counts, i) => counts[i] > 0);
  return { kind: 'matrix', row: first, column: first };
}

function selectionLabel(queries: QueryResult[], selection: QuerySelection) {
  if (selection.kind === 'region') {
    const names = queries.filter((_, i) => selection.mask & (1 << i)).map(({ query }) => query);
    return names.join(' + ') + (names.length < queries.length ? ' only' : '');
  }
  const { row, column } = selection;
  return row === column ? queries[row].query : queries[row].query + ' + ' + queries[column].query;
}

function isCellSelected(overlap: Overlap, selection: QuerySelection, row: number, column: number) {
  if (selection.kind === 'matrix') {
    return (selection.row === row && selection.column === column)
      || (selection.row === column && selection.column === row);
  }
  // An exact region can represent a matrix cell only if no extra papers are included.
  const mask = (1 << row) | (1 << column);
  return selection.mask === mask && overlap.regions[mask - 1].papers.length === overlap.matrix[row][column];
}

const positions: Record<number, [number, number]> = {
  1: [96, 106], 2: [304, 106], 3: [200, 86],
  4: [200, 264], 5: [139, 184], 6: [261, 184], 7: [200, 149],
};
const circleRadius = 108;
const vennCircles = [
  { cx: 138, cy: 117, labelX: 108, labelY: 56 },
  { cx: 262, cy: 117, labelX: 292, labelY: 56 },
  { cx: 200, cy: 223, labelX: 200, labelY: 307 },
];

function VennDiagram({ queries, overlap, selection, onSelect }: SelectionProps) {
  const id = useId();
  const circles = vennCircles.slice(0, queries.length);

  function selectRegion(event: MouseEvent<SVGCircleElement>) {
    const svg = event.currentTarget.ownerSVGElement;
    const transform = svg?.getScreenCTM();
    if (!svg || !transform) return;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    const { x, y } = point.matrixTransform(transform.inverse());
    // Hit-test all circles so paint order never hides an intersection.
    let mask = 0;
    circles.forEach(({ cx, cy }, index) => {
      if (Math.hypot(x - cx, y - cy) <= circleRadius) mask |= 1 << index;
    });
    if (mask) onSelect({ kind: 'region', mask });
  }

  return (
    <figure className="query-overlap__figure">
      <svg viewBox={queries.length === 2 ? '18 0 364 234' : '18 0 364 340'}
        role="group" aria-label="Venn diagram of exact paper counts. Select a region to explore it.">
        <defs>
          {circles.map(({ cx, cy }, i) => (
            <clipPath key={i} id={`${id}-circle-${i}`}>
              <circle cx={cx} cy={cy} r={circleRadius} />
            </clipPath>
          ))}
        </defs>
        {circles.map(({ cx, cy }, i) => (
          <circle key={i} className={`query-overlap__circle query-color--${i}`}
            cx={cx} cy={cy} r={circleRadius} onClick={selectRegion}>
            <title>{queries[i].query}</title>
          </circle>
        ))}
        {overlap.regions.filter(({ mask }) => includesRegion(selection, mask)).map(({ mask }) => (
          <g key={mask} aria-hidden="true" pointerEvents="none">
            <mask id={`${id}-region-${mask}`} maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="340">
              <rect width="400" height="340" fill="white" />
              {circles.map(({ cx, cy }, i) => (
                !(mask & (1 << i)) && <circle key={i} cx={cx} cy={cy} r={circleRadius} fill="black" />
              ))}
            </mask>
            <g mask={`url(#${id}-region-${mask})`}>
              {circles.reduce((region, _, i) => (
                mask & (1 << i) ? <g clipPath={`url(#${id}-circle-${i})`}>{region}</g> : region
              ), <rect className="query-overlap__selection" width="400" height="340" />)}
            </g>
          </g>
        ))}
        {circles.map(({ labelX, labelY }, i) => {
          const { query } = queries[i];
          return (
            <text key={i} className={`query-overlap__label query-color--${i}`} x={labelX} y={labelY}>
              {query.length > 14 ? query.slice(0, 13) + '…' : query}
            </text>
          );
        })}
        {overlap.regions.map(({ mask, papers }) => {
          const [x, y] = positions[mask];
          const centerY = queries.length === 2 ? 117 : y;
          const target = { kind: 'region', mask } as const;
          const label = `${selectionLabel(queries, target)}: ${papers.length} ${papers.length === 1 ? 'paper' : 'papers'}`;
          const width = Math.max(42, String(papers.length).length * 11 + 12);
          return (
            <g key={mask} className="query-overlap__region" role="button" tabIndex={0}
              aria-label={label} aria-pressed={includesRegion(selection, mask)} aria-controls="query-overlap-detail"
              onClick={() => onSelect(target)}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(target); }
              }}>
              <title>{label}</title>
              <rect x={x - width / 2} y={centerY - 21} width={width} height="42" rx="21" />
              <text x={x} y={centerY} dominantBaseline="central">{papers.length}</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function OverlapMatrix({ queries, overlap, selection, onSelect }: SelectionProps) {
  const maxCount = overlap.matrix.reduce((max, counts, i) => Math.max(max, counts[i]), 1);
  return (
    <div className="query-overlap__matrix">
      <table aria-label="Overlap matrix" style={{ minWidth: `${(queries.length + 1) * 72}px` }}>
        <thead>
          <tr><td />{queries.map(({ query }, i) => <th scope="col" key={i}>{query}</th>)}</tr>
        </thead>
        <tbody>
          {overlap.matrix.map((counts, row) => (
            <tr key={row}>
              <th scope="row">{queries[row].query}</th>
              {counts.map((count, column) => {
                const target: QuerySelection = { kind: 'matrix', row, column };
                const label = `${selectionLabel(queries, target)}: ${count} ${row === column ? 'total' : 'shared'} papers`;
                return (
                  <td key={column} className={`query-overlap__cell${row === column ? ' query-overlap__cell--total' : ''}`}
                    style={{ backgroundColor: `rgb(88 166 255 / ${count === 0 ? 0 : 0.08 + (count / maxCount) * 0.32})` }}
                    title={label}>
                    <button className="query-overlap__cell-button" type="button" aria-label={label}
                      aria-pressed={isCellSelected(overlap, selection, row, column)} aria-controls="query-overlap-detail"
                      onClick={() => onSelect(target)}>
                      {count.toLocaleString()}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaperPreview({ label, papers }: { label: string; papers: Paper[] }) {
  const [index, setIndex] = useState(0);
  const paper = papers[index];
  return (
    <div className="query-overlap__detail" id="query-overlap-detail">
      <div aria-live="polite">
        <h3>{label}</h3>
        <p>{papers.length.toLocaleString()} {papers.length === 1 ? 'paper' : 'papers'}</p>
        <div className="query-overlap__preview">
          {paper?.url ? <a href={paper.url} target="_blank" rel="noreferrer">{paper.title}</a>
            : paper?.title ?? 'No papers in this selection.'}
          {paper && <p>{[paper.year, paper.openAccessPdf?.url && 'Open access'].filter(Boolean).join(' · ')}</p>}
        </div>
      </div>
      {papers.length > 1 && (
        <div className="query-overlap__pager">
          <span>{(index + 1).toLocaleString()} of {papers.length.toLocaleString()}</span>
          <button type="button" aria-label="Previous paper" disabled={index === 0} onClick={() => setIndex(index - 1)}>‹</button>
          <button type="button" aria-label="Next paper" disabled={index === papers.length - 1} onClick={() => setIndex(index + 1)}>›</button>
        </div>
      )}
    </div>
  );
}

export default function QueryOverlap({ queries, overlap }: Props) {
  const canDrawVenn = overlap.regions.length > 0;
  const [view, setView] = useState<'venn' | 'matrix'>('venn');
  const [selection, onSelect] = useState(() => initialSelection(overlap));
  const papers = useMemo(() => selection.kind === 'region'
    ? overlap.regions[selection.mask - 1].papers
    : overlap.getMatrixPapers(selection.row, selection.column), [overlap, selection]);
  const props = { queries, overlap, selection, onSelect };
  const showVenn = canDrawVenn && view === 'venn';

  return (
    <section className="query-overlap" aria-label="Query insights">
      <div className="query-overlap__header">
        <h2>Query insights</h2>
        {canDrawVenn && (
          <div className="results-view-switch" role="group" aria-label="Query overlap view">
            <button type="button" aria-pressed={showVenn} onClick={() => setView('venn')}>Venn diagram</button>
            <button type="button" aria-pressed={!showVenn} onClick={() => setView('matrix')}>Matrix</button>
          </div>
        )}
      </div>
      <div className="query-overlap__body" data-query-count={queries.length}>
        {showVenn ? <VennDiagram {...props} /> : <OverlapMatrix {...props} />}
        <PaperPreview key={JSON.stringify(selection)} label={selectionLabel(queries, selection)} papers={papers} />
      </div>
    </section>
  );
}
