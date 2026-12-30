import 'dotenv/config';
import { Client, GatewayIntentBits, REST, Routes, ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { loadProjects } from './config.js';
import { askCodex, createWorktree } from './agent.js';
import { requireWorktreeInstructions } from './preflight.js';
import { createStore } from './state.js';
import { publishDraft, reviewSnapshot } from './publish.js';
import { reusableWorktree } from './workspaces.js';
import { createProgressLog } from './progress.js';
import { parseMentionRequest, projectCommandOptions, resolveProjectName } from './discord-input.js';

for (const key of ['DISCORD_TOKEN', 'DISCORD_GUILD_ID', 'DISCORD_USER_ID']) {
  if (!process.env[key]) throw new Error(key + ' 설정이 필요합니다.');
}
const projects = await loadProjects(process.env.PROJECTS_FILE || 'projects.local.json');
const names = Object.keys(projects);
if (!names.length || names.length > 25) throw new Error('프로젝트는 1~25개로 설정합니다.');
const messageContentEnabled = process.env.DISCORD_MESSAGE_CONTENT === 'true';
const client = new Client({ intents: [GatewayIntentBits.Guilds, ...(messageContentEnabled ? [GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent] : [])] });
const pending = new Map();
const busy = new Set();
const store = createStore(path.resolve('.state'));
const button = (id, label, style = ButtonStyle.Primary) => new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const row = (...buttons) => new ActionRowBuilder().addComponents(...buttons);
const safe = { parse: [] };
async function sendResult(i, text, components = []) {
  const parts = String(text || '응답이 없습니다.').match(/[\s\S]{1,1700}/g) || ['응답이 없습니다.'];
  await i.editReply({ content: parts[0], components: parts.length === 1 ? components : [], allowedMentions: safe });
  for (let n = 1; n < parts.length; n++) {
    await i.followUp({ content: parts[n], components: n === parts.length - 1 ? components : [], allowedMentions: safe });
  }
}
function remember(key, value) {
  for (const [id, p] of pending) if (p.expires < Date.now()) pending.delete(id);
  const id = randomUUID();
  pending.set(id, { ...value, key, expires: Date.now() + 900000 });
  return id;
}
client.once('clientReady', async () => {
  try {
    await new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN).post(
      Routes.applicationGuildCommands(client.user.id, process.env.DISCORD_GUILD_ID),
      { body: { name: 'project', description: '프로젝트에 질문하거나 수정안을 요청합니다', options: projectCommandOptions(names) } });
    console.log('Discord 연결 완료');
  } catch (e) { console.error('명령 등록 실패:', e.message); }
});
client.on('interactionCreate', async i => {
  if (i.guildId !== process.env.DISCORD_GUILD_ID || i.user.id !== process.env.DISCORD_USER_ID) return;
  const key = [i.guildId, i.channelId, i.user.id].join(':');
  let locked = false;
  try {
    if (busy.has(key)) { await i.reply({ content: '이 대화의 작업이 진행 중입니다.', ephemeral: true }); return; }
    if (i.isButton() && i.customId.startsWith('project:')) {
      const [, action, id] = i.customId.split(':');
      const p = pending.get(id);
      if (!p || p.key !== key || p.expires < Date.now()) {
        await i.reply({ content: '요청이 만료되었습니다.', ephemeral: true }); return;
      }
      if (!['change', 'publish', 'cancel'].includes(action)) return;
      pending.delete(id);
      if (action === 'cancel') { await i.update({ content: '취소했습니다.', components: [] }); return; }
      busy.add(key); locked = true;
      await i.update({ content: action === 'change' ? '수정안을 준비합니다.' : '승인한 변경을 GitHub에 게시합니다.', components: [] });
      if (action === 'publish') {
        const result = await publishDraft({ directory: p.directory, title: p.title, body: p.body, requestId: id, fingerprint: p.fingerprint });
        const saved = await store.load(p.stateKey);
        await store.save(p.stateKey, { ...saved, worktree: null });
        await sendResult(i, '이슈 ' + result.issue + '\n초안 PR ' + result.pr);
        return;
      }
      await requireWorktreeInstructions(p.project);
      const parent = path.resolve('.worktrees');
      const saved = await store.load(p.stateKey);
      const directory = await reusableWorktree(saved.worktree, parent, p.project.repository) ||
        await createWorktree(p.project.repository, parent);
      const progressLog = createProgressLog();
      let lastProgress = 0;
      const progress = (message) => {
        const entries = progressLog.add(message);
        if (Date.now() - lastProgress > 2500) {
          lastProgress = Date.now();
          i.editReply({ content: progressLog.format(), components: [] }).catch(() => {});
        }
        return entries;
      };
      const result = await askCodex(p.project, p.request, p.context, 'change', directory, progress);
      const { status, fingerprint } = await reviewSnapshot(directory);
      const state = await store.load(p.stateKey);
      await store.save(p.stateKey, { ...state, turns: [...state.turns, { request: p.request, result }], worktree: directory });
      if (!status) { await sendResult(i, progressLog.format() + '\n\n' + result + '\n변경 파일이 없습니다.'); return; }
      if (!p.project.publishEnabled) {
        await sendResult(i, progressLog.format() + '\n\n' + result + '\n변경 파일\n' + status + '\n작업 폴더: ' + directory + '\n이 프로젝트의 GitHub 게시는 비활성화되어 있습니다.');
        return;
      }
      const title = p.request.replace(/[\r\n]/g, ' ').slice(0, 100);
      const body = '## 요청\n' + p.request + '\n\n## 변경 및 검수\n' + result.slice(0, 12000);
      const publishId = remember(key, { directory, title, body, fingerprint, project: p.project, stateKey: p.stateKey });
      await sendResult(i, progressLog.format() + '\n\n' + result + '\n변경 파일\n' + status + '\n작업 폴더: ' + directory +
        '\n게시 승인 시 커밋·푸시 후 이슈와 초안 PR을 생성합니다.', [
        row(button('project:publish:' + publishId, '이슈·초안 PR 생성'), button('project:cancel:' + publishId, '게시 안 함', ButtonStyle.Secondary))
      ]);
      return;
    }
    if (!i.isChatInputCommand() || i.commandName !== 'project') return;
    const name = resolveProjectName(i.options.getString('name'), names);
    const request = i.options.getString('request', true);
    if (!name) { await i.reply({ content: '프로젝트를 선택해 주세요.', ephemeral: true }); return; }
    const project = projects[name];
    if (!project) return;
    const state = await store.load(key + ':' + name);
    const context = state.turns.map(t => '요청: ' + t.request + '\n응답: ' + t.result).slice(-12);
    if (i.options.getString('mode') === 'change') {
      const id = remember(key, { project, request, context });
      // 수정 결과도 프로젝트별 대화에 저장합니다.
      pending.get(id).stateKey = key + ':' + name;
      await i.reply({ content: name + ' 프로젝트 수정안을 준비합니다.\n' + request, allowedMentions: safe,
        components: [row(button('project:change:' + id, '수정안 준비'), button('project:cancel:' + id, '취소', ButtonStyle.Secondary))] });
      return;
    }
    busy.add(key); locked = true;
    await i.deferReply();
    await i.editReply('관련 자료를 확인합니다.');
    const progressLog = createProgressLog();
    let last = 0;
    const progress = (message) => {
      progressLog.add(message);
      if (Date.now() - last > 2500) {
        last = Date.now();
        i.editReply(progressLog.format()).catch(() => {});
      }
    };
    const cwd = await reusableWorktree(state.worktree, path.resolve('.worktrees'), project.repository) || project.repository;
    const result = await askCodex(project, request, context, 'investigate', cwd, progress);
    await store.save(key + ':' + name, { ...state, turns: [...state.turns, { request, result: result.slice(0, 12000) }] });
    await sendResult(i, progressLog.format() + (progressLog.format() ? '\n\n' : '') + result);
  } catch (e) {
    console.error('작업 실패:', e.message);
    const message = '작업을 완료하지 못했습니다. 실행 컴퓨터의 로그를 확인해 주세요. 게시 중 실패했다면 GitHub의 브랜치·이슈·PR을 먼저 확인해 주세요.';
    if (i.replied || i.deferred) await i.editReply({ content: message, components: [] }).catch(() => {});
    else await i.reply({ content: message, ephemeral: true }).catch(() => {});
  } finally { if (locked) busy.delete(key); }
});
await client.login(process.env.DISCORD_TOKEN);


if (messageContentEnabled) {
  client.on('messageCreate', async (message) => {
    if (!message.guildId || message.author.bot || !message.mentions.users.has(client.user.id)) return;
    if (message.guildId !== process.env.DISCORD_GUILD_ID || message.author.id !== process.env.DISCORD_USER_ID) return;
    const parsed = parseMentionRequest(message.content, client.user.id, names, process.env.DEFAULT_PROJECT || '');
    if (!parsed) {
      await message.reply({ content: '프로젝트가 여러 개입니다. `/project`에서 고르거나 `@봇이름 프로젝트명: 요청` 형식으로 보내 주세요.', allowedMentions: { parse: [], repliedUser: false } });
      return;
    }
    let response;
    const adapter = {
      guildId: message.guildId, channelId: message.channelId, user: message.author,
      commandName: 'project', replied: false, deferred: false,
      isButton: () => false, isChatInputCommand: () => true,
      options: { getString: (key, required = false) => {
        const values = { name: parsed.name, request: parsed.request, mode: 'investigate' };
        if (required && !values[key]) throw new Error('요청 내용이 비어 있습니다.');
        return values[key] ?? null;
      } },
      async reply(payload) {
        response = await message.reply({ ...payload, allowedMentions: { parse: [], repliedUser: false } });
        this.replied = true;
      },
      async deferReply() {
        response = await message.reply({ content: '요청을 확인했습니다.', allowedMentions: { parse: [], repliedUser: false } });
        this.replied = true; this.deferred = true;
      },
      async editReply(payload) { return response.edit(typeof payload === 'string' ? { content: payload } : payload); },
      async followUp(payload) { return message.channel.send({ ...payload, allowedMentions: { parse: [] } }); },
    };
    client.emit('interactionCreate', adapter);
  });
}
