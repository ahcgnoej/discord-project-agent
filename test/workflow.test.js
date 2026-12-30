import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createStore } from '../src/state.js';
import { loadProjects, readLocalRules, projectPrompt } from '../src/config.js';
import { createWorktree } from '../src/agent.js';
import { reusableWorktree } from '../src/workspaces.js';
import { githubRepository, reviewSnapshot, publishDraft } from '../src/publish.js';
import { requireWorktreeInstructions } from '../src/preflight.js';

const run = promisify(execFile);
async function fixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'agent-workflow-'));
  const repo = path.join(root, 'repo');
  await fs.mkdir(repo);
  const git = (...args) => run('git', ['-C', repo, ...args]);
  await git('init', '-q');
  await fs.writeFile(path.join(repo, 'AGENTS.md'), '기존 규칙');
  await git('add', '.');
  await git('-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', 'commit', '-qm', 'initial');
  return { root, repo };
}

test('대화는 프로젝트별로 저장하고 재시작 후 복원합니다', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'agent-state-'));
  try {
    const a = createStore(root);
    await a.save('1:2:3:assu', { turns: [{ request: '질문', result: '답변' }], worktree: null });
    const b = createStore(root);
    assert.equal((await b.load('1:2:3:assu')).turns[0].result, '답변');
    assert.equal((await b.load('1:2:3:other')).turns.length, 0);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('미커밋 로컬 지침을 작업 폴더에 복사하지 않고 전달합니다', async () => {
  const { root, repo } = await fixture();
  try {
    await fs.writeFile(path.join(repo, 'AGENTS.md'), '최신 규칙');
    await fs.writeFile(path.join(repo, 'WORKFLOW.md'), '추가 규칙');
    const file = path.join(root, 'projects.json');
    await fs.writeFile(file, JSON.stringify({ projects: { demo: {
      repository: repo, instructions: ['AGENTS.md'], localInstructionFiles: ['WORKFLOW.md'], useLocalInstructions: true
    } } }));
    const project = (await loadProjects(file)).demo;
    await requireWorktreeInstructions(project);
    const rules = await readLocalRules(project);
    assert.match(rules, /최신 규칙/);
    assert.match(projectPrompt(project, '설명', [], 'investigate', rules), /추가 규칙/);
    const parent = path.join(root, 'worktrees');
    const dir = await createWorktree(repo, parent);
    assert.equal(await fs.readFile(path.join(dir, 'AGENTS.md'), 'utf8'), '기존 규칙');
    assert.equal(await reusableWorktree(dir, parent, repo), await fs.realpath(dir));
    await assert.rejects(fs.access(path.join(dir, 'WORKFLOW.md')));
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('검수 후 변경된 파일은 게시 전에 중단합니다', async () => {
  const { root, repo } = await fixture();
  try {
    await fs.writeFile(path.join(repo, 'new.txt'), '첫 내용');
    const snapshot = await reviewSnapshot(repo);
    await fs.writeFile(path.join(repo, 'new.txt'), '다음 내용');
    await assert.rejects(publishDraft({ directory: repo, title: 'test', body: 'test',
      requestId: '12345678-1234-1234-1234-123456789abc', fingerprint: snapshot.fingerprint }), /다시 검수/);
    assert.equal(githubRepository('https://github.com/example/demo.git'), 'example/demo');
    assert.equal(githubRepository('git@github.com:example/demo.git'), 'example/demo');
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('승인된 변경을 로컬 원격과 모의 GitHub에 게시합니다', async () => {
  const { root, repo } = await fixture();
  const oldPath = process.env.PATH;
  try {
    const bare = path.join(root, 'remote.git');
    await run('git', ['init', '--bare', '-q', bare]);
    const git = (...args) => run('git', ['-C', repo, ...args]);
    await git('remote', 'add', 'origin', 'https://github.com/example/demo.git');
    await git('remote', 'set-url', '--push', 'origin', bare);
    await git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    await git('symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
    await git('config', 'user.name', 'Test');
    await git('config', 'user.email', 'test@example.invalid');
    const bin = path.join(root, 'bin');
    await fs.mkdir(bin);
    await fs.writeFile(path.join(bin, 'gh'), '#!/bin/sh\nif [ "$1" = issue ]; then echo https://github.com/example/demo/issues/1; else echo https://github.com/example/demo/pull/2; fi\n', { mode: 0o755 });
    process.env.PATH = bin + path.delimiter + oldPath;
    await fs.writeFile(path.join(repo, 'new.txt'), '변경');
    const snapshot = await reviewSnapshot(repo);
    const result = await publishDraft({ directory: repo, title: 'Test', body: 'Review',
      requestId: '12345678-1234-1234-1234-123456789abc', fingerprint: snapshot.fingerprint });
    assert.match(result.issue, /issues\/1/);
    assert.match(result.pr, /pull\/2/);
    assert.match((await run('git', ['--git-dir', bare, 'show-ref'])).stdout, /discord-agent/);
  } finally {
    process.env.PATH = oldPath;
    await fs.rm(root, { recursive: true, force: true });
  }
});
