"use strict";

export function describeCommand(command = "") {
  const value = String(command).toLowerCase();
  if (/\b(rg|find|fd|ls)\b/.test(value)) return "파일과 관련 경로를 찾는 중";
  if (/\b(cat|sed|head|tail|awk|less)\b/.test(value)) return "관련 파일 내용을 읽는 중";
  if (/\bgit\b/.test(value)) return "저장소 이력과 변경 상태를 확인하는 중";
  if (/\b(yarn|npm|pnpm|pytest|jest|vitest|tsc|biome)\b/.test(value)) return "프로젝트 검사나 테스트를 실행하는 중";
  return "명령을 실행하고 결과를 확인하는 중";
}

export function createProgressLog() {
  const entries = [];
  return {
    add(message) {
      if (entries.at(-1) !== message) entries.push(message);
      if (entries.length > 8) entries.shift();
      return entries.slice();
    },
    format() { return entries.length ? "진행 기록\n" + entries.map((entry) => "• " + entry).join("\n") : ""; },
  };
}
