import { input, select } from '@inquirer/prompts';
import { getApiKey } from './getApiKey';
import { getKeywords } from './getKeywords';
import { runSearch } from './search';
import { MAX_RESULTS_PER_QUERY, RELEVANCE_LIMIT, validResultLimit } from '../shared/paper-search';

async function getResultLimit(): Promise<number> {
  const value = await input({
    message: `Results per query (plain text up to ${RELEVANCE_LIMIT}, bulk up to ${MAX_RESULTS_PER_QUERY}):`,
    default: '10',
    validate: value => validResultLimit(value) || `Enter an integer from 1 to ${MAX_RESULTS_PER_QUERY}.`,
  });
  return Number(value);
}

async function main(): Promise<void> {
  let apiKey: string | undefined = await getApiKey();
  let keywords: string[] = await getKeywords();
  let limit = await getResultLimit();

  while (true) {
    try {
      await runSearch(keywords, apiKey, 'output.csv', limit);
      return;
    } catch (error) {
      console.error('Search failed:', (error as Error).message);
      const next = await select({
        message: 'What would you like to do?',
        choices: [
          { name: 'Retry with the same API key and keywords', value: 'retry' },
          { name: 'Start over (re-enter API key and keywords)', value: 'restart' },
          { name: 'Quit', value: 'quit' },
        ],
      });
      if (next === 'quit') return;
      if (next === 'restart') {
        apiKey = await getApiKey();
        keywords = await getKeywords();
        limit = await getResultLimit();
      }
    }
  }
}

main();
