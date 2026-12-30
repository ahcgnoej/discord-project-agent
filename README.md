# Discord Project Agent

Discord에서 로컬 Codex에 프로젝트 관련 질문을 보내고, 승인 후 별도 작업 폴더에 수정안을 준비하는 실험용 도구입니다.

## 현재 지원 범위

- `/project`에서 프로젝트와 조사 또는 수정안 준비를 선택합니다.
- 프로젝트별 저장소 경로와 지침 파일을 설정합니다.
- 수정안은 Git worktree에 준비하며 기존 작업 폴더를 직접 수정하지 않습니다.
- 현재 실행 컴퓨터에 로그인된 Codex 계정을 사용합니다. 요청자별 AI 계정 자동 연결은 지원하지 않습니다.
- 대화는 프로세스 메모리에만 유지됩니다. 일반 채널 기록·이미지 수집, Claude, PR 생성, 배포는 아직 지원하지 않습니다.

## 시작하기

Node.js 20 이상, Git, 로그인된 Codex CLI와 Discord 앱이 필요합니다. Codex 실행에 사용하는 계정의 사용량과 비용을 확인합니다.

1. Discord Developer Portal에서 앱과 봇을 만들고 서버에 봇과 application.commands 권한으로 추가합니다.
2. 아래 명령으로 설정 파일을 준비합니다.

```bash
npm ci
cp .env.example .env
cp projects.example.json projects.local.json
```

3. `.env`에 봇 토큰, 서버 ID, 실행을 허용할 사용자 ID를 입력합니다. 토큰은 공유하지 않습니다.
4. `projects.local.json`의 저장소 절대 경로를 실제 경로로 바꾸고 지침 목록을 설정합니다. 저장소는 Git 저장소여야 하며 HEAD가 있어야 합니다.
5. `codex login status`로 로그인을 확인하고 `npm start`를 실행합니다.
6. Discord에서 `/project`를 선택하고 프로젝트와 요청을 입력합니다. 수정안은 버튼 승인 후 생성합니다.

## 프로젝트별 설정

[설정 안내](docs/PROJECT_SETUP.md)를 참고합니다. 프로젝트 내부 자료는 공개 예제에 포함하지 않습니다.

## 개발

```bash
npm test
```

테스트는 설정과 지침 사전 검사를 확인합니다. 예시 Git 저장소에서 Codex 조사와 별도 작업 폴더 수정, Discord 봇 로그인과 명령 등록을 로컬에서 확인했습니다. Discord에서 사용자가 명령과 승인 버튼을 누르는 전체 과정 및 다른 컴퓨터 설치는 추가 검증이 필요합니다.

[공개 준비 및 소개 방법](docs/LAUNCH.md)을 참고합니다. 이 저장소의 이름과 라이선스는 공개 전 확정할 수 있습니다.
