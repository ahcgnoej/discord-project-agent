import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { checkProject, requireWorktreeInstructions } from '../src/preflight.js';

test('Git HEAD가 없는 프로젝트는 수정안 준비를 중단합니다', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'project-preflight-'));
  try {
    const project = { repository: dir, instructions: ['AGENTS.md'] };
    assert.equal((await checkProject(project)).length, 1);
    await assert.rejects(requireWorktreeInstructions(project), /HEAD/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
