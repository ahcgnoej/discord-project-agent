import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);
async function commonDirectory(directory) {
  const { stdout } = await run('git', ['-C', directory, 'rev-parse', '--path-format=absolute', '--git-common-dir']);
  return fs.realpath(stdout.trim());
}

export async function reusableWorktree(candidate, parent, repository) {
  if (!candidate) return null;
  try {
    const root = await fs.realpath(parent);
    const actual = await fs.realpath(candidate);
    if (path.dirname(actual) !== root || !/^[a-f0-9-]{36}$/.test(path.basename(actual))) return null;
    if (await commonDirectory(actual) !== await commonDirectory(repository)) return null;
    const { stdout } = await run('git', ['-C', actual, 'rev-parse', '--show-toplevel']);
    return await fs.realpath(stdout.trim()) === actual ? actual : null;
  } catch { return null; }
}
