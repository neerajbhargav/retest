// Seals a program with sandbox-exec, which is part of macOS. Inside the seal it can only reach this machine, can't
// read or write your real home folder, and can't open the Keychain.

import os from 'node:os';

if (process.platform !== 'darwin') {
  console.error('Retest runs on macOS only for now, because it seals every run with sandbox-exec.');
  process.exit(1);
}

export function sealed(command, { readable }) {
  const home = os.homedir();
  const rules = `
    (version 1)
    (allow default)

    (deny network*)
    (allow network* (remote ip "localhost:*"))
    (allow network* (local ip "localhost:*"))

    (deny file-write* (subpath "${home}"))
    (deny file-read-data (subpath "${home}"))
    (allow file-read-data ${readable.map((folder) => `(subpath "${folder}")`).join(' ')})

    (deny process-exec (literal "/usr/bin/security"))
    (deny mach-lookup (global-name "com.apple.SecurityServer"))`;
  return ['/usr/bin/sandbox-exec', '-p', rules, ...command];
}
