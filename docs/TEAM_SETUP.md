# 팀원별 실행

현재 방식은 팀원마다 자신의 컴퓨터에서 봇을 실행하고 자신의 Codex 로그인과 GitHub 권한을 사용하는 구성입니다. Discord 앱도 각자 만듭니다. 한 공용 봇이 요청자를 여러 컴퓨터에 자동 배정하는 기능은 없습니다.

## 처음 한 번

1. Node.js 20 이상, Git, Codex CLI를 설치하고 본인 계정으로 로그인합니다. PR을 사용할 경우 GitHub CLI도 본인 계정으로 로그인합니다.
2. 사용할 저장소를 본인 컴퓨터에 복제하고 접근 권한을 확인합니다.
3. [Discord Developer Portal](https://discord.com/developers/applications)에서 본인용 앱과 봇을 만들고 대상 서버에 초대합니다. 앱 명령 사용 권한을 부여합니다.
4. 이 도구를 설치하고 README에 따라 .env와 projects.local.json을 작성합니다. DISCORD_USER_ID에는 본인 Discord ID를 넣습니다.
5. npm run check와 npm test를 실행한 뒤 npm start로 봇을 실행합니다.

각자의 봇이 같은 서버에 있으면 /project 명령의 앱 이름을 확인합니다. 바로 문장을 보내려면 Discord Developer Portal에서 Bot 설정의 Message Content Intent를 켜고 DISCORD_MESSAGE_CONTENT=true로 둡니다. 멘션 요청은 조사 모드로 실행됩니다. 수정안은 /project에서 요청합니다. 봇은 설정한 사용자 한 명의 요청만 처리합니다. 서버에서 답변을 볼 수 있는 사람은 일반 응답을 볼 수 있습니다. 대화 기록은 사용자·채널·프로젝트별로 로컬 .state에 저장합니다.

## 게시 권한

프로젝트 설정에 publishEnabled를 true로 지정한 경우에만 수정안 검수 후 이슈·초안 PR 생성 버튼을 표시합니다. 기본값은 false입니다. GitHub origin, 기본 브랜치, Git 커밋 작성자, gh 로그인과 저장소 쓰기 권한이 필요합니다. 게시 버튼을 누르면 브랜치와 커밋을 만들고 푸시한 뒤 이슈와 초안 PR을 생성합니다. 중간에 실패하면 이미 생성된 항목을 확인하고 재시도합니다. 자동 병합과 배포는 하지 않습니다.

## 로컬 지침

useLocalInstructions를 true로 지정하면 로컬 지침을 읽어 Codex에 전달합니다. 추가 파일은 localInstructionFiles에 저장소 상대 경로로 지정합니다. 지침 파일을 작업 폴더에 복사하지 않습니다. 지침은 AI에 전달되는 내용이므로 외부 AI에 전송해도 되는 자료만 지정합니다.


## 같은 컴퓨터에서 프로필별 실행

한 컴퓨터에서 서로 다른 Discord 앱을 실험할 때는 profiles/이름.env 파일을 만듭니다. 예시 파일을 복사해 각 앱과 사용자 ID를 지정합니다. 기존 .env에 같은 환경변수가 설정되어 있으면 그 값이 우선하므로 비워 두거나 별도 실행 폴더를 사용합니다.

```bash
cp profiles/example.env.example profiles/me.env
npm run profile -- me
```

각 프로필은 독립 Discord 앱과 해당 컴퓨터의 Codex 로그인으로 실행됩니다. 서로 다른 팀원의 AI 계정을 한 컴퓨터에서 자동 전환하지 않습니다. 각자 컴퓨터에서 본인 계정으로 실행하는 구성을 권장합니다.
