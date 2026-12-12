# Augmented Search for Semantic Scholar

[![Open the app to run bulk searches and download all results as CSV, JSON or BibTeX. Available open-access PDFs are an optional ZIP download.](docs/images/bulk.gif)](https://mikomanczak.github.io/Augmented-Search-for-Semantic-Scholar/)

**Search multiple phrases, see where the results overlap and export one list of unique papers.**

Augmented Search runs each query separately and keeps one result per Semantic Scholar paper ID.
With exactly three queries, an **interactive Venn diagram** shows which papers they share and which ones only a single query found.

Use [bulk queries](docs/search.md#how-many-papers-will-i-get) such as `"electric cars"` or `EV + battery` to retrieve up to 10,000 papers per query.
Download the full results list as **CSV, JSON or BibTeX**. If you also want the full texts, download [available open-access PDFs as a separate ZIP](docs/pdfs.md).

**[Open the web app ↗](https://mikomanczak.github.io/Augmented-Search-for-Semantic-Scholar/)** · [Use the CLI](docs/cli.md) · [Run locally](docs/setup.md)

![Example of three queries returning nine matches. Papers A, B and C each appear twice, leaving six unique papers.](docs/images/merge.gif)

## What did each query add?

In this example, `EV battery` finds three papers. Two also appear under `battery electric vehicle`, but only `EV battery` finds paper F.
In the app, select a number in the [Venn diagram](docs/search.md#compare-three-queries) to preview the papers in that region.

![Animated Venn diagram showing papers A and C shared by two searches, papers D and E unique to electric cars, and paper F unique to EV battery.](docs/images/venn.gif)

## Try a search

Open the web app on a computer. No installation or API key is required.
Use the starter queries or paste your own into **Queries**, one per line.

```text
battery electric vehicle
electric cars
EV battery
```

1. Set **Results per query** to `50`, then select **Start Search**.
2. Open **Show insights → Compare queries**. Select a count outside the overlaps to see what one query added. Select an intersection to preview shared papers.
3. Open **Download**. Under **Paper metadata**, keep **All queries**, choose CSV, JSON or BibTeX, then select **Download metadata**.
4. Optionally, select **Download PDFs** under **Full-text PDFs** to save the available articles in a separate ZIP.

### Full-screen walkthrough

In this run, the three searches returned 150 matches. Two queries found the same paper, leaving **149 unique papers** to export as BibTeX. Live results can vary.

[![Full app window showing query entry, search progress, 149 unique papers, the interactive Venn diagram and the BibTeX download.](docs/images/walkthrough.gif)](docs/images/walkthrough.gif)

[Watch at full size (1280 × 720)](docs/images/walkthrough.gif)

## Guides

| I want to… | Guide |
| --- | --- |
| Refine a search or see why a query hit its limit | [Query syntax, filters and results](docs/search.md) |
| Search from a saved list of terms | [Command line and CSV or JSON input](docs/cli.md) |
| Save available full texts and check missing files | [Open-access PDFs and download reports](docs/pdfs.md) |
| Use my own API key or run the web app locally | [Setup, testing and deployment](docs/setup.md) |

## Research

An early version of this tool was used in [*Methodology for AI-Based Search Strategy of Scientific Papers: Exemplary Search for Hybrid and Battery Electric Vehicles in the Semantic Scholar Database*](https://www.mdpi.com/2304-6775/12/4/49).

[MIT License](LICENSE.md)
