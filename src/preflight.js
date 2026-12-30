import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

export async function checkProject(project) {
  const issues = [];
  try {
    await run('git', ['-C', project.repository, 'rev-parse', '--verify', 'HEAD']);
  } catch {
    return ['Git 저장소와 HEAD 커밋을 확인해 주세요.'];
  }
  for (const instruction of project.instructions) {
    try {
      await fs.access(path.join(project.repository, instruction));
    } catch {
      issues.push(instruction + ' 파일이 로컬에 없습니다.');
      continue;
    }
    try {
      await run('git', ['-C', project.repository, 'cat-file', '-e', 'HEAD:' + instruction]);
    } catch {
      issues.push(instruction + ' 항목이 HEAD에 없어 새 작업 폴더에 포함되지 않습니다.');
      continue;
    }
    try {
      await run('git', ['-C', project.repository, 'diff', '--quiet', 'HEAD', '--', instruction]);
    } catch {
      issues.push(instruction + ' 항목이 HEAD와 다릅니다. 새 작업 폴더는 기존 버전을 사용합니다.');
    }
  }
  return issues;
}

export async function requireWorktreeInstructions(project) {
  if (project.useLocalInstructions) {
    const { readLocalRules } = await import('./config.js');
    await readLocalRules(project);
    return;
  }
  const issues = await checkProject(project);
  if (issues.length) throw new Error(issues.join('\n'));
}
