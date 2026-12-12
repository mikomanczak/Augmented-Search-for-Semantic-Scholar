# Augmented Search for Semantic Scholar

**Run several searches in one go and get one list of unique papers.**

Searching for `electric cars` and `EV battery` can turn up the same paper twice.
Augmented Search runs each query separately, then keeps one result per Semantic Scholar paper ID.
You can see what each query added without comparing spreadsheets by hand.

**[Open the web app ↗](https://mikomanczak.github.io/Augmented-Search-for-Semantic-Scholar/)** · [Use the CLI](docs/cli.md) · [Run locally](docs/setup.md)

![Example of three queries returning nine matches. Papers A, B and C each appear twice, leaving six unique papers.](docs/images/merge.gif)

## Try a search

Open the web app on a computer. No installation or API key is required.
Use the starter queries or paste your own into **Queries**, one per line.

```text
battery electric vehicle
electric cars
EV battery
```

1. Set **Results per query** to `3` for a quick test, then select **Start Search**.
2. Check the unique paper count. With exactly three queries, open **Show insights → Compare queries** and select a number in the Venn diagram to see which papers overlap.
3. Open **Download**. Under **Paper metadata**, keep **All queries**, choose CSV, JSON or BibTeX, then select **Download metadata**.

![Illustrated walkthrough showing how to run three searches and download the merged list as search-results.bib.](docs/images/walkthrough.gif)

*Both animations use example counts. Live results will vary.*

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
