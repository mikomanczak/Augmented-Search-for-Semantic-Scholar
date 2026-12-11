import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import axios from 'axios';
import { runSearch } from './search';

test('CLI paginates both endpoints, deduplicates per run and writes only completed searches', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'paper-search-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'output.csv');
  const original = axios.defaults.adapter;
  t.after(() => { axios.defaults.adapter = original; });
  const calls: string[] = [];
  let fail = false;
  axios.defaults.adapter = async config => {
    const url = new URL(config.url!);
    const params = url.searchParams;
    assert.equal(config.headers['x-api-key'], 'test');
    assert.match(params.get('fields')!, /authors/);
    const bulk = url.pathname.endsWith('/bulk');
    const cursor = params.get(bulk ? 'token' : 'offset');
    calls.push(cursor ?? 'start');
    const first = bulk ? !cursor : cursor === '0';
    if (fail && !first) throw new Error('Second page failed');
    const ids = first ? ['a'] : bulk ? ['c', 'd'] : ['b'];
    const data = ids.map(paperId => ({ paperId, title: 'Paper ' + paperId }));
    const next = bulk ? { token: 'more' } : { next: 1 };
    return { data: { data, ...next }, status: 200, statusText: 'OK', headers: {}, config };
  };

  await runSearch(['plain', 'prefix*'], 'test', file, 2);
  assert.deepEqual(calls, ['0', '1', 'start', 'more']);
  const csv = await readFile(file, 'utf8');
  assert.deepEqual(csv.trim().split('\n'), [
    'paperId,title,year,authors,DOI', 'a,Paper a,,,', 'b,Paper b,,,', 'c,Paper c,,,',
  ]);
  fail = true;
  await assert.rejects(runSearch(['plain'], 'test', file, 2), /Second page failed/);
  assert.equal(await readFile(file, 'utf8'), csv);
});
