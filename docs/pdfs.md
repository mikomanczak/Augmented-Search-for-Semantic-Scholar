# Download open-access PDFs

[Back to the README](../README.md) · [Search guide](search.md) · [Run the PDF service](setup.md#start-the-pdf-service)

1. Select **Download** on the results screen.
2. Under **Full-text PDFs**, choose **All queries** or one query. This choice is independent of the metadata export.
3. Select **Download PDFs**. Open the ZIP and check `download-report.json` for any missing papers.

## Why are there fewer PDFs than papers?

Only papers with an open-access link enter the download queue. Duplicate IDs
and PDF URLs count once. The service may encounter a broken link, a publisher
login, a blocked request or a page without a usable PDF. Even if every attempt
fails, the ZIP still contains the report.

The report includes identifiers, final source URLs for successful downloads and
attempted URLs with failure reasons when available. Repository copies may be
preprints or accepted manuscripts. Check the source if you need a specific version.

The browser downloads three files at a time with a 20 MB limit and a 30-second
timeout per file. There is no fixed batch-size cutoff. Select **×** in the top-right
corner or press **Esc** to cancel the batch without saving a ZIP. If a batch is
too large, try one query at a time.

## How the service finds a PDF

### Publisher and repository links

The service follows up to five redirects, validates PDF bytes,
blocks private/reserved network destinations on every hop, pins DNS results to each
connection, and caps active article downloads at six. It parses article HTML to find
PDF metadata, repository download buttons, embedded PDF objects/iframes, and PDF.js
or Google viewer file URLs. It also recognizes OJS article download,
DSpace bitstream, Digital Commons, Figshare, and journal PDF routes even when they
do not end in `.pdf`. Relative links respect the page's base URL. Literal button
data URLs and GET download forms are supported. Page scripts and POST forms are
never executed. Article PDF metadata and direct files take priority over generic
download links. Links labelled as citations, supplements, or datasets are skipped.
At most four candidates per page and six source URLs per article are tried, with
one retry for temporary HTTP 202/429/502/503/504 responses.
`Retry-After` waits longer than two seconds are surfaced instead of retried within
the batch. Source requests share the existing 25-second server deadline.
Metadata responses are limited to 2 MB. The service cannot bypass
publisher authentication or anti-bot restrictions, or discover PDFs from every page.

Figshare article pages also use the public Figshare file API to discover PDF
files when the webpage does not expose a working download link. Embargoed records
and files marked as external links are skipped.

### arXiv and PubMed Central

Fresh Semantic Scholar searches request `externalIds` (DOI, arXiv, and PubMed
Central) alongside the PDF link. If the original source fails, the backend tries
a matching arXiv PDF and then a matching PMC article from NLM's public Cloud
Service. When only a DOI is available, PMC's ID Converter can find the matching
PMCID first. Repository lookups run only after the original source fails, share
the same 25-second deadline, and require no extra API key or Unpaywall setup.
The six-source limit reserves attempts for repositories when identifiers are
available. PMC metadata lookups have a five-second limit and inspect at most two
article versions. If an old result lacks identifiers, rerun the search.

The backend uses the versioned NLM PubMed Central Article Datasets and article
metadata. See the [PMC Cloud Service documentation](https://pmc.ncbi.nlm.nih.gov/tools/pmcaws/).

### OpenAlex

After the original source, arXiv, and PMC fail, the backend looks up the exact DOI
in OpenAlex and tries its explicitly open-access locations. Direct PDF URLs are
tried before landing pages, with duplicate URLs skipped. The existing six-source
limit applies to publisher/repository sources. OpenAlex metadata has a five-second timeout.
Successful lookups are cached for one hour (up to 256 DOIs), and requests are spaced
at least 200 ms apart. Basic lookups need no API key. API quota failures appear in
the download report. This uses OpenAlex's locations API, without calling Unpaywall.

To enable OpenAlex's cached PDFs as a final fallback, put an activated key in
`src/web/backend/.env.local` as `OPENALEX_API_KEY=your-key`, then restart the backend.
`npm start` loads this ignored file. Hosted deployments can set the environment
variable directly. The key stays on the server and is excluded from download
reports and source headers. Cached downloads require an exact DOI match and the
matching OpenAlex work's advertised content URL. One cached-file request is allowed
after the six source attempts. All requests still share the 25-second deadline.
Content requests consume the OpenAlex key's daily allowance. Without a key, cached
files are skipped and the other fallbacks continue to work.

## Experiments

These optional tools run separately from normal downloads. Install the
[backend dependencies](setup.md#start-the-pdf-service) first.

### Headless browser downloads

To retry failed papers with Playwright, install Chromium and run the experiment
against an extracted ZIP download report or a comparison report.

```sh
cd src/web/backend
npx playwright install chromium
npm run test:browser
npm run experiment:browser -- /path/to/download-report.json /tmp/pdf-browser-experiment
```

The experiment retries failed papers sequentially in fresh browser profiles. It
can execute article-page JavaScript, follow rendered PDF links, click PDF download
buttons, and capture PDF responses or downloads. It does not use the user's browser
profile, log in, solve CAPTCHAs, or print webpages to PDF. Validated PDFs and an
incrementally saved `browser-fallback-report.json` are written to the output directory.

Each job has a 20-second deadline, up to three navigations, a 20 MB PDF limit, and a
50 MB browser transfer budget. The default rendering wait is two seconds per page.
Set `BROWSER_RENDER_WAIT_MS=8000` to allow up to eight seconds for slower pages.
`PLAYWRIGHT_BROWSERS_PATH` can select a custom Chromium installation directory.
An authenticated local proxy checks every HTTP destination and HTTPS tunnel,
rejects private/reserved destinations, and pins checked DNS addresses. Browser
jobs block POSTs, WebSockets and service workers and disable non-proxied WebRTC.

### Reproduce the OpenAlex location experiment

From `src/web/backend`, run the experiment with a saved OpenAlex `/works`
response and a report that lists previously failed papers.

```sh
npm run experiment:openalex -- download-report.json openalex-response.json /tmp/pdf-openalex-experiment
```

The experiment matches exact DOIs, keeps only locations with `is_oa: true`
and skips URLs attempted in the baseline report. It saves recovered PDFs and
updates `openalex-download-report.json` with the source version and license.
