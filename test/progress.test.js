import test from 'node:test';
import assert from 'node:assert/strict';
import { describeCommand, createProgressLog } from '../src/progress.js';

test('실행 명령을 안전한 한국어 진행 문구로 요약합니다', () => {
  assert.equal(describeCommand('/bin/zsh -lc "rg --files src"'), '파일과 관련 경로를 찾는 중');
  assert.equal(describeCommand('cat src/bot.js'), '관련 파일 내용을 읽는 중');
  assert.equal(describeCommand('git status --short'), '저장소 이력과 변경 상태를 확인하는 중');
  assert.equal(describeCommand('npm test'), '프로젝트 검사나 테스트를 실행하는 중');
});

test('진행 기록은 중복을 줄이고 최근 8개를 보관합니다', () => {
  const log = createProgressLog();
  log.add('파일과 관련 경로를 찾는 중');
  log.add('파일과 관련 경로를 찾는 중');
  for (let i = 0; i < 10; i++) log.add('단계 ' + i);
  assert.equal(log.format().includes('단계 0'), false);
  assert.equal(log.format().includes('단계 9'), true);
  assert.equal(log.format().split('\n').length, 9);
});
