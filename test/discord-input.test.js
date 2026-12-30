import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMentionRequest, projectCommandOptions, resolveProjectName } from '../src/discord-input.js';

test('프로젝트가 하나면 슬래시 명령에서 프로젝트 선택을 생략합니다', () => {
  const options = projectCommandOptions(['assu']);
  assert.equal(options[0].name, 'request');
  assert.equal(resolveProjectName(null, ['assu']), 'assu');
});

test('프로젝트가 여러 개면 선택 항목을 유지합니다', () => {
  const options = projectCommandOptions(['assu', 'slidit']);
  assert.equal(options[0].name, 'name');
  assert.equal(resolveProjectName('slidit', ['assu', 'slidit']), 'slidit');
  assert.equal(resolveProjectName(null, ['assu', 'slidit']), null);
});

test('봇을 멘션하고 바로 쓴 문장을 기본 프로젝트 요청으로 파싱합니다', () => {
  assert.deepEqual(parseMentionRequest('<@123> 이 화면 역할을 알려줘', '123', ['assu']),
    { name: 'assu', request: '이 화면 역할을 알려줘' });
});

test('프로젝트 여러 개면 접두 프로젝트 이름 또는 기본 프로젝트를 사용합니다', () => {
  assert.deepEqual(parseMentionRequest('<@123> slidit: 로그인 버그를 조사해줘', '123', ['assu', 'slidit']),
    { name: 'slidit', request: '로그인 버그를 조사해줘' });
  assert.deepEqual(parseMentionRequest('<@123> 안녕', '123', ['assu', 'slidit'], 'assu'),
    { name: 'assu', request: '안녕' });
  assert.equal(parseMentionRequest('<@123> 안녕', '123', ['assu', 'slidit']), null);
});
