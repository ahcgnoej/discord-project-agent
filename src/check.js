import 'dotenv/config';
import { loadProjects } from './config.js';
import { checkProject } from './preflight.js';

const projects = await loadProjects(process.env.PROJECTS_FILE || 'projects.local.json');
for (const [name, project] of Object.entries(projects)) {
  const issues = await checkProject(project);
  console.log(name + ': ' + (issues.length ? '확인 필요\n- ' + issues.join('\n- ') : '지침과 HEAD 확인 완료'));
  if (issues.length) process.exitCode = 1;
}
