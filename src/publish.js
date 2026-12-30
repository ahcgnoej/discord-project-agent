import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';

const run = promisify(execFile);
const git = async (cwd, args) => (await run('git', ['-C', cwd, ...args], { maxBuffer: 20 * 1024 * 1024 })).stdout.trim();

export function githubRepository(remote) {
  const match = remote.match(/^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/);
  if (!match) throw new Error('GitHub origin 저장소가 필요합니다.');
  return match[1];
}

// 임시 인덱스 없이 추적·미추적 파일의 현재 내용을 검수합니다.
export async function reviewSnapshot(directory) {
  const status = await git(directory, ['status', '--porcelain=v1', '--untracked-files=all']);
  const diff = await git(directory, ['diff', '--binary', 'HEAD']);
  const { stdout } = await run('git', ['-C', directory, 'ls-files', '--others', '--exclude-standard', '-z']);
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const hash = createHash('sha256').update(status).update(diff);
  for (const file of stdout.split('\0').filter(Boolean).sort()) {
    const full = path.join(directory, file);
    const stat = await fs.lstat(full);
    hash.update(file).update(stat.isSymbolicLink() ? await fs.readlink(full) : await fs.readFile(full));
  }
  return { status, fingerprint: hash.digest('hex') };
}

export async function publishDraft({ directory, title, body, requestId, fingerprint }) {
  if (!/^[a-f0-9-]{36}$/.test(requestId)) throw new Error('작업 ID 오류');
  const snapshot = await reviewSnapshot(directory);
  if (!snapshot.status || snapshot.fingerprint !== fingerprint) throw new Error('검수 이후 변경이 발견됐습니다. 다시 검수해 주세요.');
  const repo = githubRepository(await git(directory, ['remote', 'get-url', 'origin']));
  const base = await git(directory, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
  if (!base.startsWith('origin/')) throw new Error('기본 브랜치를 확인할 수 없습니다.');
  const branch = 'discord-agent/' + requestId;
  await git(directory, ['switch', '-c', branch]);
  await git(directory, ['add', '-A']);
  await git(directory, ['commit', '-m', title]);
  await git(directory, ['push', '-u', 'origin', branch]);
  const issue = (await run('gh', ['issue', 'create', '--repo', repo, '--title', title, '--body', body])).stdout.trim();
  const pr = (await run('gh', ['pr', 'create', '--repo', repo, '--base', base.slice(7),
    '--head', branch, '--draft', '--title', title, '--body', body + '\n\n관련 이슈 ' + issue])).stdout.trim();
  return { issue, pr, branch };
}
