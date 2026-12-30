import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { projectPrompt, readLocalRules } from './config.js';
import { describeCommand } from './progress.js';

const run = promisify(execFile);
export async function askCodex(project, request, context, mode = 'investigate', cwd = project.repository, progress = () => {}) {
  const rules = await readLocalRules(project);
  const prompt = projectPrompt(project, request, context, mode, rules);
  return new Promise((resolve, reject) => {
    const child = spawn('codex', ['exec', '--json', '--sandbox', mode === 'investigate' ? 'read-only' : 'workspace-write', '-'], {
      cwd, stdio: ['pipe', 'pipe', 'pipe'], timeout: 600000,
    });
    let buffer = '', answer = '', errors = '', last = 0;
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (data) => {
      buffer += data;
      const lines = buffer.split('\n'); buffer = lines.pop();
      for (const line of lines) {
        try {
          const event = JSON.parse(line);
          if (event.type === 'item.completed' && event.item?.type === 'agent_message') answer = event.item.text;
          if (event.type === 'item.started' && event.item?.type === 'command_execution' && Date.now() - last > 2500) {
            last = Date.now(); progress(describeCommand(event.item.command));
          }
        } catch { /* JSON 이벤트가 아닌 줄은 무시합니다. */ }
      }
    });
    child.stderr.on('data', (data) => { errors = (errors + data).slice(-2000); });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve(answer || 'Codex가 최종 답변을 반환하지 않았습니다.') :
      reject(new Error('Codex 실행 실패 (' + code + '): ' + errors)));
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
