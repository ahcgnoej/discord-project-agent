"use strict";

export function projectCommandOptions(names) {
  const projectChoice = names.length > 1 ? [{ name: 'name', description: '프로젝트', type: 3, required: true,
    choices: names.map((name) => ({ name, value: name })) }] : [];
  return [...projectChoice,
    { name: 'request', description: '요청 내용', type: 3, required: true, max_length: 1500 },
    { name: 'mode', description: '작업 방식', type: 3, choices: [
      { name: '조사·설명', value: 'investigate' }, { name: '수정안 준비', value: 'change' }] },
  ];
}

export function resolveProjectName(option, names) {
  if (names.length === 1) return names[0];
  return names.includes(option) ? option : null;
}

export function parseMentionRequest(content, botId, names, defaultProject = '') {
  const text = String(content || '').replace(new RegExp(`<@!?${botId}>`, 'g'), '').trim();
  if (!text) return null;
  if (names.length === 1) return { name: names[0], request: text };
  const match = text.match(/^([a-z0-9_-]+)\s*:\s*([\s\S]+)$/i);
  if (match && names.includes(match[1])) return { name: match[1], request: match[2].trim() };
  if (names.includes(defaultProject)) return { name: defaultProject, request: text };
  return null;
}
