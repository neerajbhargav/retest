// Every published release of Claude Code, and a way to get any of them.
//
// Old releases stay on the public npm registry, so any one can be downloaded again. They're kept in releases/.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE = '@anthropic-ai/claude-code';
// Recent releases are one compiled program, published in a separate package for each kind of machine.
const COMPILED_PACKAGE = `${PACKAGE}-darwin-${process.arch}`;
// Older ones are a script that needs Node, and the oldest of those crash on a current Node.
const OLD_NODE = `https://nodejs.org/dist/v20.19.5/node-v20.19.5-darwin-${process.arch}.tar.gz`;

const folder = fileURLToPath(new URL('../releases/', import.meta.url));
fs.mkdirSync(folder, { recursive: true });
export const releasesFolder = fs.realpathSync(folder);

const { main, compiled } = await loadIndex();

export const versions = Object.keys(main)
  .filter((version) => /^\d+\.\d+\.\d+$/.test(version))
  .sort(compareVersions);
export const latest = versions.at(-1);
export const publishedOn = (version) => main[version].publishedAt.slice(0, 10);

export function compareVersions(a, b) {
  const [left, right] = [a, b].map((version) => version.split('.').map(Number));
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

/** Downloads a release if it isn't here yet. Returns the command that starts it. */
export async function getRelease(version) {
  if (!main[version]) throw new Error(`Claude Code ${version} was never published. The newest release is ${latest}.`);
  const target = path.join(releasesFolder, version);

  const isCompiled = compiled[version]?.size > 10_000_000; // the first few of these packages were empty
  if (isCompiled) {
    await download(compiled[version], target);
    const program = ['claude', 'bin/claude', 'claude.exe', 'bin/claude.exe']
      .map((name) => path.join(target, name))
      .find((file) => fs.existsSync(file));
    return { version, program, command: [program] };
  }

  await download(main[version], target);
  await download({ url: OLD_NODE }, path.join(releasesFolder, '_node20'));
  const program = path.join(target, 'cli.js');
  return { version, program, command: [path.join(releasesFolder, '_node20/bin/node'), program] };
}

const downloads = new Map();

function download(archive, target) {
  if (!downloads.has(target)) downloads.set(target, downloadOnce(archive, target));
  return downloads.get(target);
}

async function downloadOnce({ url, integrity }, target) {
  const finished = path.join(target, '.ok');
  if (fs.existsSync(finished)) return;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  const archive = Buffer.from(await response.arrayBuffer());
  if (integrity && integrity !== `sha512-${createHash('sha512').update(archive).digest('base64')}`) {
    throw new Error(`The checksum doesn't match: ${url}`);
  }
  fs.mkdirSync(target, { recursive: true });
  execFileSync('tar', ['xz', '-C', target, '--strip-components', '1'], { input: archive });
  fs.writeFileSync(finished, '');
}

/** The list of releases, fetched from npm at most once an hour. */
async function loadIndex() {
  const file = path.join(releasesFolder, '_versions.json');
  const isFresh = fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < 60 * 60 * 1000;
  if (!isFresh) {
    const index = { main: await fetchVersions(PACKAGE), compiled: await fetchVersions(COMPILED_PACKAGE) };
    fs.writeFileSync(file, JSON.stringify(index));
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

async function fetchVersions(name) {
  const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}`);
  if (!response.ok) throw new Error(`The npm registry answered ${response.status} for ${name}.`);
  const { versions, time } = await response.json();
  const details = ([version, { dist }]) => [
    version,
    { url: dist.tarball, size: dist.unpackedSize, integrity: dist.integrity, publishedAt: time[version] },
  ];
  return Object.fromEntries(Object.entries(versions).map(details));
}
