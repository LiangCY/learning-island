import { suitFor, puzzleInventory } from './avatar/puzzles.js';
import { validPark } from './park/state.js';
import { PREFIX, validHistoryRecord, validSession, validPoetrySession, validThinkingSession } from './storage.js';
import { normalize24, rewardHistory } from './twenty-four/state.js';
import { isPiece } from './dino/collection.js';
import { validDraw } from './cards.js';
import { GAME_SAVE_VERSION } from './game-platform.js';
import { normalizeWallet } from './game-wallet.js';

export const BACKUP_APP = 'learning-island';
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 20 * 1024 * 1024;
export const SAVE_KEYS = [
  'history',
  'session',
  'prefs',
  'appearance',
  'habitat',
  'cards',
  'games',
  'game-editor',
  'poetry-session',
  'thinking-session',
];
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const own = (value, key) => Object.prototype.hasOwnProperty.call(value, key);

function validateHistory(rounds) {
  if (!Array.isArray(rounds) || !rounds.every(validHistoryRecord))
    throw Error('存档中的练习记录不完整，无法导入。');
  const ids = new Set();
  for (const r of rounds) {
    if (!r.id || ids.has(r.id)) throw Error('练习编号缺失或重复，无法导入。');
    ids.add(r.id);
    if (own(r, 'puzzle') && r.puzzle !== '' && !suitFor(r.puzzle)) throw Error('无法识别拼图套装。');
    if (own(r, 'fossil') && (r.fossilTicket !== true || !isPiece(r.fossil)))
      throw Error('存档中的恐龙化石记录不完整，无法导入。');
  }
}

function validateGames(games) {
  // Earlier saves used a single coloring studio without a shared wallet.
  if (!games || !own(games, 'version')) return;
  if (!Number.isInteger(games.version) || games.version < 1) throw Error('游戏存档版本无效。');
  if (games.version > GAME_SAVE_VERSION) throw Error('这份游戏存档来自更新的版本，请更新应用后重试。');
  if (games.version !== GAME_SAVE_VERSION) return;
  if (
    !object(games.modules) ||
    !Array.isArray(games.wallet?.purchases) ||
    normalizeWallet(games.wallet).purchases.length !== games.wallet.purchases.length
  )
    throw Error('存档中的游戏或钱包记录不完整，无法导入。');
  if (own(games.modules, 'park') && !validPark(games.modules.park)) throw Error('游乐园地块或设施记录不完整，无法导入。');
  if (own(games.modules, 'twentyfour')) {
    const state = games.modules.twentyfour;
    if (!object(state)) throw Error('24 点存档无效。');
    const clean = normalize24(state);
    if (clean.gifts.length !== state.gifts?.length || clean.scores.length !== state.scores?.length ||
        clean.progress !== state.progress || clean.revision !== state.revision ||
        !object(state.free) || Object.keys(clean.free).length !== Object.keys(state.free).length ||
        clean.gifts.some(g => Number(g.id.slice(3)) > state.revision ||
          (own(g,'puzzle') && (g.choice !== 'puzzle' || !suitFor(g.puzzle))) ||
          (own(g,'fossil') && (g.choice !== 'fossil' || !isPiece(g.fossil)))))
      throw Error('24 点存档或礼物记录不完整，无法导入。');
  }
}

export function validateBackup(value) {
  if (
    !object(value) ||
    value.app !== BACKUP_APP ||
    value.version !== BACKUP_VERSION ||
    !object(value.data) ||
    typeof value.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.exportedAt))
  )
    throw Error('这不是受支持的学习探险岛存档。');
  // Older backups predate one or both separate drafts.
  value = {...value, data: {'poetry-session': null, 'thinking-session': null, ...value.data}};
  if (
    Object.keys(value.data).some((key) => !SAVE_KEYS.includes(key)) ||
    SAVE_KEYS.some((key) => !own(value.data, key))
  )
    throw Error('存档内容不完整或来自更新的版本，请更新应用后重试。');
  for (const key of SAVE_KEYS) {
    const data = value.data[key];
    if (data === null) continue;
    if (key === 'history') {
      validateHistory(data);
    } else if (key === 'thinking-session') {
      if (!validThinkingSession(data)) throw Error('思维练习存档不完整。');
    } else if (key === 'poetry-session') {
      if (!validPoetrySession(data)) throw Error('诗词练习存档不完整。');
    } else if (key === 'session') {
      if (!validSession(data)) throw Error('存档中的未完成练习不完整，无法导入。');
    } else if (!object(data)) throw Error('存档中的设置或游戏数据格式不正确。');
  }
  validateGames(value.data.games);
  const rewards = rewardHistory(value.data.history || [], value.data.games);
  if (Object.values(puzzleInventory(rewards).counts).some(n => n > 9)) throw Error('套装碎片超过九块。');
  const cards = value.data.cards;
  if (
    cards &&
    (own(cards, 'draws') || cards.version === 1) &&
    (!Array.isArray(cards.draws) || !cards.draws.every(validDraw))
  )
    throw Error('存档中的抽卡记录不完整，无法导入。');
  return value;
}

export function parseBackup(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BACKUP_BYTES)
    throw Error('存档文件过大，请选择 20 MB 以内的 JSON 文件。');
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw Error('无法读取存档，请选择导出的 JSON 文件。');
  }
  return validateBackup(value);
}

export function createBackup(store = globalThis.localStorage, now = new Date()) {
  const data = Object.fromEntries(
    SAVE_KEYS.map((key) => {
      const raw = store.getItem(PREFIX + key);
      return [key, raw === null ? null : JSON.parse(raw)];
    }),
  );
  return validateBackup({ app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: now.toISOString(), data });
}

// Replace the complete save together, including purchases and their source income.
// Remove old entries first to free quota; restore their exact bytes on failure.
export function restoreBackup(value, store = globalThis.localStorage) {
  const backup = parseBackup(JSON.stringify(value));
  const previous = SAVE_KEYS.map((key) => [PREFIX + key, store.getItem(PREFIX + key)]);
  const next = SAVE_KEYS.map((key) => [
    PREFIX + key,
    backup.data[key] === null ? null : JSON.stringify(backup.data[key]),
  ]);
  try {
    for (const [key] of previous) store.removeItem(key);
    for (const [key, raw] of next) if (raw !== null) store.setItem(key, raw);
  } catch {
    try {
      for (const [key] of previous) store.removeItem(key);
      for (const [key, raw] of previous) if (raw !== null) store.setItem(key, raw);
    } catch {
      throw Error('浏览器无法恢复原记录，请使用导入前下载的备份恢复。');
    }
    throw Error('浏览器空间不足或不允许保存，导入未完成，原记录已恢复。');
  }
}

export function backupSummary(backup) {
  const data = validateBackup(backup).data;
  const rounds = data.history || [],
    math = data.session,
    thinking = data['thinking-session'],
    poetry = data['poetry-session'];
  return {
    rounds: rounds.length,
    pieces: rewardHistory(rounds, data.games).filter(r => r.puzzle !== undefined).length,
    fossils: rounds.filter((r) => r.fossilTicket).length +
      (data.games?.modules?.twentyfour?.gifts?.filter(g => g.choice === 'fossil').length || 0),
    math: math ? { answered: math.answers.filter((a) => a.trim()).length, total: math.questions.length } : null,
    thinking: thinking ? { current: thinking.index + 1, total: thinking.questions.length } : null,
    poetry: poetry ? { current: poetry.index + 1, total: poetry.questions.length } : null,
  };
}

export function downloadBackup(backup) {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob),
    link = document.createElement('a');
  link.href = url;
  link.download = `学习探险岛-存档-${backup.exportedAt.replace(/[:.]/g, '-')}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
