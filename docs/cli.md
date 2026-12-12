# Search from the command line

[Back to the README](../README.md) · [Query syntax and limits](search.md)

Use the interactive CLI to run a list of queries and append the unique papers
to a CSV file. Start from the repository root with Node.js 22.18+ and npm.

```sh
cd src/cli
npm ci
npm start
```

1. Choose **Public access (no key)** or **Enter my API key**. If you have a [Semantic Scholar key](https://www.semanticscholar.org/product/api#api-key), enter it at the prompt. The CLI does not load it from a `.env` file.
2. Choose **Type them in the terminal** and enter `battery electric vehicle, electric cars, EV battery`. Confirm the list, or use a file as described below.
3. Set **Results per query** or press Enter for 10. The CLI uses the [same pagination and limits](search.md#how-many-papers-will-i-get) as the web app.

## Load a saved search

Choose **Load them from a file**, select a format, then edit the corresponding
file in `src/cli/input/`. Replace the file contents with your queries and press
Enter when the file is ready. The bundled `input.json` contains CSV text, so replace it with valid JSON before you use it.

For [input.csv](../src/cli/input/input.csv), keep the `keyword` header and put
one query on each row.

```csv
keyword
battery electric vehicle
electric cars
EV battery
```

For [input.json](../src/cli/input/input.json), use an array of strings or an
object with a `keywords` array.

```json
{
  "keywords": ["battery electric vehicle", "electric cars", "EV battery"]
}
```

## Find the output

A successful run with matches appends rows to **`src/cli/output.csv`**.
The columns are `paperId`, `title`, `year`, `authors` and `DOI`.
The CLI writes the header when the file is new or empty.

Deduplication applies within each run. Move the previous file aside for a fresh
search or if it uses the older single-column format. A failed search writes no
partial rows. You can retry with the same inputs, start over or quit.
