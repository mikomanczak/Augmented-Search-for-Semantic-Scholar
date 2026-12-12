# Run the web app locally

[Back to the README](../README.md) · [Search guide](search.md) · [PDF downloads](pdfs.md)

Use Node.js 22.18+ and npm. The frontend alone can search Semantic Scholar,
compare results and export metadata. Start the PDF service as well if you want
to download full texts locally.

## Start the frontend

```sh
git clone https://github.com/mikomanczak/Augmented-Search-for-Semantic-Scholar.git
cd Augmented-Search-for-Semantic-Scholar/src/web/frontend
npm ci
npm run dev
```

Open the URL Vite prints. To try the interface without sending searches to
Semantic Scholar, append `?mock_results` to that URL on localhost. This mode
uses bundled JavaScript, Browser and TypeScript results.

### Use a Semantic Scholar API key

Public searches work without a key. If you run into [rate limits](search.md#repeated-searches-and-rate-limits),
[request a key](https://www.semanticscholar.org/product/api#api-key), add the
following line to `src/web/frontend/.env.local` and restart Vite.

```dotenv
VITE_SEMANTIC_SCHOLAR_API_KEY=your-key
```

Keep this setting for private local use. Vite exposes `VITE_` variables to
the browser. Leave your key out of public builds and commits.

## Start the PDF service

In a second terminal, start from the repository root.

```sh
cd src/web/backend
npm ci
npm start
```

Vite forwards `/api/pdfs` to `http://127.0.0.1:3000`. Check
`http://127.0.0.1:3000/api/health` for `{"ok":true}`. For optional cached
PDFs, see the [OpenAlex settings](pdfs.md#openalex).

## Test and build

Run `npm test` and `npm run build` in both `src/web/frontend` and
`src/web/backend`. The frontend builds with Vite. The backend build compiles
TypeScript. See [PDF experiments](pdfs.md#experiments) for separate browser tests.

## Deploy the PDF service

Production builds default to
`https://augmented-search-for-semantic-scholar.onrender.com/api/pdfs`.
The [Pages workflow](../.github/workflows/static.yml) builds the frontend on pushes to `main`.

| Variable | Where to set it | Purpose |
| --- | --- | --- |
| `VITE_PDF_API_URL` | Frontend build or repository Actions variable | Override the endpoint with a full URL such as `https://your-service.example/api/pdfs`. Use HTTPS for an HTTPS frontend. |
| `PDF_ALLOWED_ORIGINS` | Backend | Comma-separated website origins, for example `https://mikomanczak.github.io`. Localhost origins are allowed for development. |
| `HOST` | Backend | Defaults to `127.0.0.1`. Set `0.0.0.0` if required by the hosting platform. |
| `PORT` | Backend | Defaults to `3000`. If you change it locally, update the [Vite proxy](../src/web/frontend/vite.config.ts) or set the frontend endpoint. |

For a public service, configure access and request-rate limits at your gateway.
CORS alone does not authenticate callers.
