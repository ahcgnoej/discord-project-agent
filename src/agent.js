import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { projectPrompt } from './config.js';

const run = promisify(execFile);
export async function askCodex(project, request, context, mode = 'investigate', cwd = project.repository) {
  const prompt = projectPrompt(project, request, context, mode);
  return new Promise((resolve, reject) => {
    const child = spawn('codex', ['exec', '--sandbox', mode === 'investigate' ? 'read-only' : 'workspace-write', '-'], {
      cwd, stdio: ['pipe', 'pipe', 'pipe'], timeout: 600000,
    });
    let output = '', errors = '';
    child.stdout.on('data', (data) => { output = (output + data).slice(-100000); });
    child.stderr.on('data', (data) => { errors = (errors + data).slice(-12000); });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve(output.trim()) :
      reject(new Error('Codex 실행 실패 (' + code + '): ' + errors.slice(-1500))));
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
  });
}

export async function createWorktree(repository, parent) {
  await fs.mkdir(parent, { recursive: true });
  const directory = path.join(parent, randomUUID());
  await run('git', ['-C', repository, 'worktree', 'add', '--detach', directory, 'HEAD']);
  return directory;
}

export async function worktreeStatus(directory) {
  return (await run('git', ['-C', directory, 'status', '--short'])).stdout.trim();
}
