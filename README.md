[![Run three queries, open Download and export all 149 unique papers as BibTeX.](docs/images/walkthrough.gif)](docs/images/walkthrough.gif)

## Context

[Semantic Scholar](https://www.semanticscholar.org/) is an open-access academic search engine developed by the Allen Institute for AI. 
It helps researchers discover relevant papers and explore citations.

## Problem

Exploratory research (or constructing a RAG) often requires performing multiple searches for multiple phrases. Doing this can be time consuming and also results in overlapping results (duplicates).

## Solution

This tool automates the process by:
- providing an IDE-like UI to enter all queries at once
- combining and deduplicating results
- [optional] automated PDF retrieval for open-access articles

[![Three bulk searches return nine matches. Papers A, B and C each appear twice. Export the six unique papers as CSV, JSON or BibTeX and optionally download available open-access PDFs as a ZIP.](docs/images/bulk.gif)](https://mikomanczak.github.io/Augmented-Search-for-Semantic-Scholar/)

## Limitations

Limitation 1: The hosted website uses Semantic Scholar without an API key. Semantic Scholar limits unauthenticated users to a shared rate limit of 1,000 requests per second, so searches performed through this website often fail.

Limitation 2: Downloading open-access articles on the server and serving them to the browser would require a significant bandwith which would make hosting very expensive. Current backend limitation is set to 5GB per month.

Both limitation can be solved by running Augmented-Search-for-Semantic-Scholar locally:

1. [Request an API key](https://www.semanticscholar.org/product/api#api-key)
2. Clone this repository
3. Put your API key in `src/web/.env`
4. Make sure you have Node.js installed
5. Start the project with follwing command: 

## Guides

| I want to… | Guide |
| --- | --- |
| Refine a search or see why a query hit its limit | [Query syntax, filters and results](docs/search.md) |
| Search from a saved list of terms | [Command line and CSV or JSON input](docs/cli.md) |
| Save available full texts and check missing files | [Open-access PDFs and download reports](docs/pdfs.md) |
| Use my own API key or run the web app locally | [Setup, testing and deployment](docs/setup.md) |

## Research

An early version of this tool was used in [*Methodology for AI-Based Search Strategy of Scientific Papers: Exemplary Search for Hybrid and Battery Electric Vehicles in the Semantic Scholar Database*](https://www.mdpi.com/2304-6775/12/4/49). I sincerely thank the authors for their voluntary acknowledgment.
