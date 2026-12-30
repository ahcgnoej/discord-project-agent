import fs from 'node:fs/promises';
import path from 'node:path';

export function createStore(directory) {
  const file = (key) => {
    if (!/^[a-zA-Z0-9_:-]{1,180}$/.test(key)) throw new Error('대화 키 형식 오류');
    return path.join(directory, Buffer.from(key).toString('hex') + '.json');
  };
  return {
    async load(key) {
      try { return JSON.parse(await fs.readFile(file(key), 'utf8')); }
      catch (e) { if (e.code === 'ENOENT') return { turns: [], worktree: null }; throw e; }
    },
    async save(key, state) {
      await fs.mkdir(directory, { recursive: true, mode: 0o700 });
      const target = file(key);
      await fs.writeFile(target + '.tmp', JSON.stringify({ ...state, turns: state.turns.slice(-20) }), { mode: 0o600 });
      await fs.rename(target + '.tmp', target);
    },
  };
}
