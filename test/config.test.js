import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { loadProjects, projectPrompt } from '../src/config.js';

test('프로젝트별 지침을 읽고 요청에 전달합니다', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'project-config-'));
  try {
    const file = path.join(dir, 'projects.json');
    await fs.writeFile(file, JSON.stringify({ projects: {
      demo: { repository: dir, instructions: ['AGENTS.md', 'docs/WORKFLOW.md'] }
    }}));
    const projects = await loadProjects(file);
    assert.equal(projects.demo.repository, await fs.realpath(dir));
    assert.match(projectPrompt(projects.demo, '화면 설명', []), /docs\/WORKFLOW.md/);
    assert.match(projectPrompt(projects.demo, '수정', [], 'change'), /커밋, 푸시, 배포는 하지 않습니다/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('저장소 밖 지침 경로를 거부합니다', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'project-config-'));
  try {
    const file = path.join(dir, 'projects.json');
    await fs.writeFile(file, JSON.stringify({ projects: {
      demo: { repository: dir, instructions: ['../private.md'] }
    }}));
    await assert.rejects(loadProjects(file), /상대 경로/);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
