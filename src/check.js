import 'dotenv/config';
import { loadProjects, readLocalRules } from './config.js';
import { checkProject } from './preflight.js';

const projects = await loadProjects(process.env.PROJECTS_FILE || 'projects.local.json');
for (const [name, project] of Object.entries(projects)) {
  if (project.useLocalInstructions) {
    try {
      await readLocalRules(project);
      console.log(name + ': 로컬 지침 확인 완료');
    } catch (e) {
      console.log(name + ': 지침 확인 필요 - ' + e.message);
      process.exitCode = 1;
    }
    continue;
  }
  const issues = await checkProject(project);
  console.log(name + ': ' + (issues.length ? '확인 필요\n- ' + issues.join('\n- ') : '지침과 HEAD 확인 완료'));
  if (issues.length) process.exitCode = 1;
}
