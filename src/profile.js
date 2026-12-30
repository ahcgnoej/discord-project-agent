import dotenv from 'dotenv';
import path from 'node:path';

// 각 실행기는 별도의 로컬 환경 파일을 사용합니다.
const profile = process.argv[2];
if (!profile || !/^[a-z0-9_-]+$/.test(profile)) {
  throw new Error('사용법: npm run profile -- 이름');
}
const file = path.resolve('profiles', profile + '.env');
const result = dotenv.config({ path: file, override: false });
if (result.error) throw new Error('프로필 파일을 읽지 못했습니다: ' + file);
await import('./bot.js');
