# Searching Semantic Scholar

[Open the web app](https://mikomanczak.github.io/Augmented-Search-for-Semantic-Scholar/) · [Back to the README](../README.md)

## Write one query per line

Use separate lines when you want to compare what each search finds. Use operators
on the same line when you want one search to combine terms. Blank lines are ignored.

| Query | What it asks for |
| --- | --- |
| `electric cars` | A plain-text search ranked by relevance |
| `"electric vehicle"` | An exact phrase |
| `battery + recycling` | Both terms |
| `battery \| cell` | Either term |
| `battery -lithium` | Battery without lithium |
| `(battery \| cell) + recycl*` | Either term plus a word starting with “recycl” |
| `battery~1` | A word within one edit of “battery” |
| `"electric vehicle"~3` | The phrase with up to three words between its terms |

Under **Search settings**, narrow all lines by field of study, publication year,
minimum citation count or publication type. Enable **Open Access Only** to request
papers with an open-access PDF link. A link can still fail when you try to
[download the file](pdfs.md).

## How many papers will I get?

**Results per query** limits distinct paper IDs *per line*, before merging.
The web app starts at 50 and remembers your settings in this browser.
The [CLI](cli.md) starts at 10.

| Type of line | Retrieval order | Maximum per line |
| --- | --- | ---: |
| Plain text | Relevance | 1,000 |
| Bulk search with operators, including quoted phrases | Paper ID | 10,000 |

For example, with a limit of 1,500, `electric cars` can return up to 1,000 papers
and `"electric cars"` up to 1,500. The final count can be smaller if the searches
overlap. Two records with different IDs remain separate even if their titles match.

The app follows [Semantic Scholar pagination](https://api.semanticscholar.org/api-docs/graphs)
automatically using offsets for relevance searches and continuation tokens for bulk
searches. Larger requests may take longer. Expand **Results per query** on the
results screen to see retrieved counts, reported matches when available and which
lines reached a limit. Bulk totals are estimates.

## Compare three queries

Run exactly three queries and open **Show insights → Compare queries**.
The [animated example](../README.md#what-did-each-query-add) shows how a new
search term can uncover papers that the other two missed.

- In the **Venn diagram**, select a number to preview up to three titles in that exact region. The outer regions show papers found by just one query. A two-way overlap excludes papers found by all three. The center shows papers found by all three.
- In the **Overlap matrix**, select a diagonal cell to see the total for one query. Select a pair of different queries to see everything they share, including papers found by the third query.

Both views count all retrieved papers, including those on other pages. If a
query reached its limit, increasing it may change how much overlap you see.

## Inspect and export results

- **Previous** and **Next** move through 50 papers at a time. Sorting by date or citation count applies to the whole retrieved list.
- **Show insights → Similar papers** maps up to the first 500 papers in query order. Select a dot to explore its closest matches.
- **Download → Paper metadata** exports all retrieved pages for **All queries** or a single query. Choose CSV for spreadsheets, JSON for processing or BibTeX for a reference manager. The merged files are named `search-results.csv`, `search-results.json` or `search-results.bib`. Single-query filenames start with the query number, such as `query-2-`.
- **Download → Full-text PDFs** has its own query selector. See [PDF downloads](pdfs.md) for the ZIP contents and failure report.

## Repeated searches and rate limits

The browser caches successful query results for up to 24 hours in IndexedDB.
Changing a query, filter or limit changes the cache key. The cache holds up to
100 entries and 20,000 papers. If browser storage is unavailable, the app can
still reuse results in memory.

The hosted app shares public API capacity with other users. For HTTP 429 responses,
the web app and CLI retry up to 60 times, normally one second apart. A valid
`Retry-After` delay or date overrides that interval. A wait longer than 60 seconds
ends the request immediately. The web app shows the retry count and countdown.
It also retries browser network and CORS errors that can hide an HTTP status.

If a search keeps failing, try fewer lines or a lower limit. You can also use
your own key in the [CLI](cli.md) or a [local web app](setup.md).
