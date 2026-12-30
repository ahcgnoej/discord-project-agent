# Discord Project Agent

Discord에서 로컬 Codex에 프로젝트 관련 질문을 보내고, 승인 후 별도 작업 폴더에 수정안을 준비하는 실험용 도구입니다.

## 현재 지원 범위

- `/project`에서 프로젝트를 선택해 조사하거나 수정안을 준비합니다.
- 대화는 사용자·채널·프로젝트별로 로컬에 저장되며 재시작 후 이어집니다.
- Codex가 파일 경로 검색, 파일 읽기, Git 확인, 테스트 실행을 시작하면 Discord에 단계별 진행 기록을 표시합니다. 수정은 별도 Git worktree에서 진행합니다.
- 프로젝트에서 게시를 허용하면 검수 후 승인 버튼으로 GitHub 이슈와 초안 PR을 생성합니다.
- 프로젝트별 지침과 로컬 지침 파일을 설정할 수 있습니다.
- 각 팀원은 자신의 컴퓨터와 Discord 앱, Codex 계정을 사용합니다. 공용 봇의 요청자별 자동 분배, Claude 실행, 운영 배포는 지원하지 않습니다.
- 일반 응답은 채널에 표시됩니다. 채널을 볼 수 있는 사람은 답변을 읽을 수 있습니다.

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

## 팀원별 실행

[팀원별 설치 안내](docs/TEAM_SETUP.md)를 참고합니다.

## 프로젝트별 설정

[설정 안내](docs/PROJECT_SETUP.md)를 참고합니다. 프로젝트 내부 자료는 공개 예제에 포함하지 않습니다.

## 개발

```bash
npm test
```

테스트는 설정과 지침 사전 검사를 확인합니다. 예시 Git 저장소에서 Codex 조사와 별도 작업 폴더 수정, Discord 봇 로그인과 명령 등록을 로컬에서 확인했습니다. Discord에서 사용자가 명령과 승인 버튼을 누르는 전체 과정 및 다른 컴퓨터 설치는 추가 검증이 필요합니다.

[공개 준비 및 소개 방법](docs/LAUNCH.md)을 참고합니다. 이 저장소의 이름과 라이선스는 공개 전 확정할 수 있습니다.
