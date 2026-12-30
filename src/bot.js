import 'dotenv/config';
import { Client, GatewayIntentBits, REST, Routes, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { loadProjects } from './config.js';
import { askCodex, createWorktree, worktreeStatus } from './agent.js';
import { requireWorktreeInstructions } from './preflight.js';

for (const key of ['DISCORD_TOKEN', 'DISCORD_GUILD_ID', 'DISCORD_USER_ID']) {
  if (!process.env[key]) throw new Error(key + ' 설정이 필요합니다.');
}
const projects = await loadProjects(process.env.PROJECTS_FILE || 'projects.local.json');
const names = Object.keys(projects);
if (!names.length || names.length > 25) throw new Error('프로젝트는 1~25개로 설정합니다.');
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const pending = new Map();
const history = new Map();
const busy = new Set();
function chunks(text) {
  return String(text || '응답이 없습니다.').match(/[\s\S]{1,1700}/g) || [];
}
async function sendResult(interaction, text) {
  const parts = chunks(text);
  await interaction.editReply({ content: parts[0], components: [], allowedMentions: { parse: [] } });
  for (const part of parts.slice(1)) await interaction.followUp({ content: part, allowedMentions: { parse: [] } });
}
client.once('clientReady', async () => {
  await new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN).post(
    Routes.applicationGuildCommands(client.user.id, process.env.DISCORD_GUILD_ID),
    { body: { name: 'project', description: '프로젝트에 질문하거나 수정안을 요청합니다', options: [
      { name: 'name', description: '프로젝트', type: 3, required: true, choices: names.map((n) => ({ name: n, value: n })) },
      { name: 'request', description: '요청 내용', type: 3, required: true, max_length: 1500 },
      { name: 'mode', description: '작업 방식', type: 3, choices: [
        { name: '조사·설명', value: 'investigate' }, { name: '수정안 준비', value: 'change' }] },
    ] } });
  console.log('Discord 연결 완료');
});
client.on('interactionCreate', async (i) => {
  if (i.guildId !== process.env.DISCORD_GUILD_ID || i.user.id !== process.env.DISCORD_USER_ID) return;
  try {
    if (i.isButton() && i.customId.startsWith('project:')) {
      const [, action, id] = i.customId.split(':');
      const item = pending.get(id);
      if (!item || item.user !== i.user.id || item.channel !== i.channelId || item.expires < Date.now()) {
        await i.reply({ content: '요청이 만료되었습니다.', ephemeral: true }); return;
      }
      pending.delete(id);
      if (action === 'cancel') { await i.update({ content: '취소했습니다.', components: [] }); return; }
      if (busy.has(item.key)) { await i.reply({ content: '같은 프로젝트 작업이 진행 중입니다.', ephemeral: true }); return; }
      busy.add(item.key);
      try {
        await i.update({ content: '로컬 수정안을 준비합니다.', components: [] });
        await requireWorktreeInstructions(item.project);
        const dir = await createWorktree(item.project.repository, path.resolve('.worktrees'));
        const result = await askCodex(item.project, item.request, item.context, 'change', dir);
        await sendResult(i, result + '\n작업 폴더: ' + dir + '\n변경 파일\n' + (await worktreeStatus(dir) || '없음'));
        history.set(item.key, [...item.context, '요청: ' + item.request, result.slice(0, 3000)].slice(-12));
      } finally { busy.delete(item.key); }
      return;
    }
    if (!i.isChatInputCommand() || i.commandName !== 'project') return;
    const name = i.options.getString('name', true), request = i.options.getString('request', true);
    const project = projects[name];
    if (!project) return;
    const key = [i.guildId, i.channelId, i.user.id, name].join(':');
    if (busy.has(key)) { await i.reply({ content: '작업이 진행 중입니다.', ephemeral: true }); return; }
    const context = history.get(key) || [];
    if (i.options.getString('mode') === 'change') {
      const id = randomUUID();
      for (const [k, v] of pending) if (v.expires < Date.now()) pending.delete(k);
      pending.set(id, { user: i.user.id, channel: i.channelId, project, request, context, key, expires: Date.now() + 900000 });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('project:approve:' + id).setLabel('로컬 수정안 준비').setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId('project:cancel:' + id).setLabel('취소').setStyle(ButtonStyle.Secondary));
      await i.reply({ content: name + ' 프로젝트에서 수정안을 준비합니다.\n' + request, components: [row], allowedMentions: { parse: [] } });
      return;
    }
    busy.add(key);
    try {
      await i.deferReply();
      const result = await askCodex(project, request, context);
      await sendResult(i, result);
      history.set(key, [...context, '요청: ' + request, result.slice(0, 3000)].slice(-12));
    } finally { busy.delete(key); }
  } catch (error) {
    console.error(error.message);
    const payload = { content: '작업을 완료하지 못했습니다. 설정과 봇 실행 터미널의 로그를 확인해 주세요.', components: [] };
    if (i.deferred || i.replied) await i.editReply(payload).catch(() => {});
    else await i.reply({ ...payload, ephemeral: true }).catch(() => {});
  }
});
await client.login(process.env.DISCORD_TOKEN);
