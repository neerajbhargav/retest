// The throwaway folder a test runs in. It has its own home, its own project and its own commands, so a run can't
// see or change anything of yours. It's deleted afterwards.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FAKE_API_KEY = `sk-ant-api03-${'0'.repeat(80)}`;

const serversFolder = fileURLToPath(new URL('../bugs/servers/', import.meta.url));

export function createBox(release) {
  const root = fs.realpathSync(fs.mkdtempSync('/private/tmp/retest-'));
  const home = path.join(root, 'home');
  const project = path.join(root, 'project');
  const commands = path.join(root, 'commands');
  for (const folder of [home, project, commands, path.join(root, 'tmp')]) fs.mkdirSync(folder);

  /** "~/x" is in the throwaway home, "/x" is a full path, and anything else is in the project. */
  const locate = (file) => (file.startsWith('~/') ? path.join(home, file.slice(2)) : path.resolve(project, file));

  const box = {
    home,
    project,
    commands,
    release,
    path: locate,

    /** A path next to the project. Good for things Claude Code shouldn't treat as project files, like logs. */
    outside: (name) => path.join(root, name),

    write(file, content, { executable = false } = {}) {
      const isText = typeof content === 'string' || Buffer.isBuffer(content);
      fs.mkdirSync(path.dirname(locate(file)), { recursive: true });
      fs.writeFileSync(locate(file), isText ? content : JSON.stringify(content, null, 1));
      if (executable) fs.chmodSync(locate(file), 0o755);
    },

    writeFolder(folder, files) {
      for (const [file, content] of Object.entries(files)) box.write(path.join(folder, file), content);
    },

    exists: (file) => fs.existsSync(locate(file)),
    read: (file) => (box.exists(file) ? fs.readFileSync(locate(file), 'utf8') : ''),

    /** Every file under a folder whose name ends like this. */
    findFiles(folder, ending) {
      if (!box.exists(folder)) return [];
      const files = fs.readdirSync(locate(folder), { recursive: true }).filter((name) => name.endsWith(ending));
      return files.map((name) => path.join(locate(folder), name));
    },

    /** Puts a command first on the PATH, in front of the real one if there is one. */
    addCommand(name, script) {
      box.write(path.join(commands, name), `#!/bin/sh\n${script}\n`, { executable: true });
    },

    /** Copies a server from bugs/servers/ into a folder and returns where it landed. */
    copyServer(server, folder = project) {
      for (const file of ['mcp.mjs', server])
        box.write(path.join(folder, file), fs.readFileSync(path.join(serversFolder, file)));
      return path.join(folder, server);
    },

    /** Gives Claude Code one MCP server and nothing else. Returns the arguments that do that. */
    addMcpServer(name, server, ...args) {
      const script = box.copyServer(server);
      box.write('mcp.json', {
        mcpServers: { [name]: { type: 'stdio', command: process.execPath, args: [script, ...args] } },
      });
      return ['--mcp-config', locate('mcp.json'), '--strict-mcp-config'];
    },

    /** Turns a folder into a git repository with everything in it committed. */
    commitAll(folder = project) {
      const git = (...args) =>
        execFileSync('git', ['-c', 'user.name=retest', '-c', 'user.email=retest@localhost', ...args], {
          cwd: folder,
          stdio: 'ignore',
        });
      git('init', '-q');
      git('add', '-A');
      git('commit', '-qm', 'start', '--allow-empty');
    },

    remove: () => fs.rmSync(root, { recursive: true, force: true }),
  };

  const quoted = (command) => command.map((part) => `"${part}"`).join(' ');
  box.addCommand('claude', `exec ${quoted(release.command)} "$@"`);
  box.addCommand('node', `exec "${process.execPath}" "$@"`);
  box.addCommand('security', 'exit 44'); // the Keychain command: say there is nothing stored

  // A home folder that has been through the first-run questions and trusts the project.
  box.write('~/.claude.json', {
    hasCompletedOnboarding: true,
    customApiKeyResponses: { approved: [FAKE_API_KEY.slice(-20)], rejected: [] },
    projects: { [project]: { hasTrustDialogAccepted: true, hasCompletedProjectOnboarding: true } },
  });
  return box;
}
