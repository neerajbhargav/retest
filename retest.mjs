#!/usr/bin/env node
// Retest: does this Claude Code bug still happen?
//
//   node retest.mjs list                          every bug that has a test
//   node retest.mjs check <bug> [release ...]     run it on these releases (default: the newest)
//   node retest.mjs find <bug> [older] [newer]    search for the release where the answer changed
//   node retest.mjs grid [from] [to] [bug ...]    every bug on every release
//   node retest.mjs selftest                      check the tool against fixes Anthropic has already named
//
// To see how it works, read lib/run.mjs first and then any file in bugs/.

import fs from 'node:fs';
import { bugs, findBugs } from './lib/load-bugs.mjs';
import { compareVersions, latest, publishedOn, versions } from './lib/releases.mjs';
import { runBug } from './lib/run.mjs';

const OLDEST = '2.1.316';
const RUNS_AT_ONCE = 6;

const [command, ...args] = process.argv.slice(2);
const commands = { list, check, find, grid, selftest };

if (!commands[command]) {
  console.log(
    fs
      .readFileSync(new URL(import.meta.url), 'utf8')
      .match(/^\/\/   .*$/gm)
      .map((line) => line.slice(5))
      .join('\n'),
  );
} else {
  try {
    await commands[command](...args);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
process.exit();

function list() {
  for (const bug of bugs) console.log(`${bug.id.padEnd(20)} ${bug.title}`);
}

async function check(id, ...releases) {
  for (const bug of findBugs(id)) {
    for (const version of releases.length ? releases : [latest]) await runAndPrint(bug, version);
  }
}

/** Binary search. Needs the answer to be different at the two ends, and assumes it changed once in between. */
async function find(id, older = OLDEST, newer = latest) {
  let left = versions.indexOf(older);
  let right = versions.indexOf(newer);
  if (left < 0 || right < 0 || left >= right) throw new Error('Give two published releases, the older one first.');

  for (const bug of findBugs(id)) {
    const change = await findChange(bug, left, right);
    if (!change) {
      console.log(`\n#${bug.id}: no change found between ${older} and ${newer}.\n`);
      continue;
    }
    const named = bug.namedFix ? ` Anthropic named ${bug.namedFix}.` : '';
    console.log(
      `\n#${bug.id} is ${change.before} on ${change.last} and ${change.after} from ${change.first} (${publishedOn(change.first)}).${named}\n`,
    );
  }
}

async function findChange(bug, left, right) {
  const test = async (index) => (await runAndPrint(bug, versions[index])).verdict;
  const before = await test(left);
  const after = await test(right);
  if (before === after || before === 'unclear' || after === 'unclear') return null;

  while (right - left > 1) {
    let middle = Math.floor((left + right) / 2);
    let verdict = await test(middle);
    // Some releases can't be tested, for example because the feature didn't exist yet. Try the next one.
    while (verdict === 'unclear' && middle + 1 < right) verdict = await test(++middle);
    if (verdict === 'unclear') break;
    if (verdict === before) left = middle;
    else right = middle;
  }
  return { before, after, last: versions[left], first: versions[right] };
}

async function grid(from = OLDEST, to = latest, ...ids) {
  const releases = versions.filter(
    (version) => compareVersions(version, from) >= 0 && compareVersions(version, to) <= 0,
  );
  const chosen = ids.length ? ids.flatMap(findBugs) : bugs.filter((bug) => !bug.slow);

  const results = Object.fromEntries(chosen.map((bug) => [bug.id, {}]));
  const waiting = chosen.flatMap((bug) => releases.map((version) => ({ bug, version })));
  const worker = async () => {
    for (let job = waiting.shift(); job; job = waiting.shift()) {
      results[job.bug.id][job.version] = (await runUntilSure(job.bug, job.version)).verdict;
    }
  };
  await Promise.all(Array.from({ length: RUNS_AT_ONCE }, worker));

  const mark = { works: '.', broken: 'X', unclear: '?' };
  console.log(`${releases[0]} to ${releases.at(-1)}, one mark per release. X broken, . works, ? unclear\n`);
  for (const bug of chosen)
    console.log(bug.id.padEnd(18), releases.map((version) => mark[results[bug.id][version]]).join(''), bug.title);

  const report = {
    tested: new Date().toISOString().slice(0, 10),
    releases: Object.fromEntries(releases.map((version) => [version, publishedOn(version)])),
    bugs: Object.fromEntries(chosen.map((bug) => [bug.id, { title: bug.title, results: results[bug.id] }])),
  };
  fs.writeFileSync(new URL('./results/last-grid.json', import.meta.url), JSON.stringify(report, null, 1));
}

/**
 * For every fix Anthropic has named: is the bug there on the release before, and gone on that one? If the tool works,
 * the answer is yes nearly every time. A no is either a wrong test or a fix that didn't work.
 */
async function selftest() {
  const named = bugs.filter((bug) => bug.namedFix && !bug.slow);
  const misses = [];
  for (const bug of named) {
    const before = await runAndPrint(bug, versions[versions.indexOf(bug.namedFix) - 1]);
    const after = await runAndPrint(bug, bug.namedFix);
    if (before.verdict !== 'broken' || after.verdict !== 'works') misses.push(`#${bug.id}`);
  }
  console.log(`\n${named.length - misses.length} of ${named.length} fixes start in the release Anthropic named.`);
  if (misses.length) console.log(`Not ${misses.join(', ')}.`);
}

/**
 * Runs a bug once, or twice if the first run was unclear. A bug that comes and goes sets `tries`: one failure is enough
 * to call it broken, but one pass proves nothing.
 */
async function runUntilSure(bug, version) {
  let result;
  for (let tries = bug.tries ?? 1; tries > 0; tries--) {
    result = await runBug(bug, version);
    if (result.verdict === 'unclear') result = await runBug(bug, version);
    if (result.verdict === 'broken') break;
  }
  return result;
}

async function runAndPrint(bug, version) {
  const result = await runUntilSure(bug, version);
  const seconds = `${(result.milliseconds / 1000).toFixed(1)}s`;
  const note = result.note
    .replace(/<system-reminder>[\s\S]*/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
  console.log(`#${bug.id}  ${version.padEnd(8)} ${result.verdict.padEnd(8)} ${seconds.padStart(6)}  ${note}`);
  return result;
}
