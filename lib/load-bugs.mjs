// Loads every test in bugs/. A file holds one test, or a list when the same report needs more than one.

import fs from 'node:fs';

const folder = new URL('../bugs/', import.meta.url);
const kinds = ['claimed-fixed', 'answer-key', 'open', 'model-or-client'];

export const bugs = [];
for (const kind of kinds) {
  for (const file of fs.readdirSync(new URL(`${kind}/`, folder)).filter((name) => name.endsWith('.mjs'))) {
    const { default: tests } = await import(new URL(`${kind}/${file}`, folder));
    for (const test of [tests].flat()) bugs.push({ kind, ...test });
  }
}
bugs.sort((a, b) => parseInt(a.id) - parseInt(b.id) || a.id.localeCompare(b.id));

/** "117229" finds that test. "114451" finds 114451-added and 114451-removed. */
export function findBugs(id) {
  const exact = bugs.filter((bug) => bug.id === id);
  const found = exact.length ? exact : bugs.filter((bug) => bug.id.startsWith(`${id}-`));
  if (!found.length) throw new Error(`No test for "${id}". Run: node retest.mjs list`);
  return found;
}
