import { PETS } from '../companions.js';
import { math24 } from './logic.js';

export const dailyGiftLimit = 3;
const giftChoices = ['card','fossil','puzzle'];
export const levels = {
  basic: { name: '基础', description: '发 1～9 的牌。乘除只用个位数，加减在 100 以内。', first: [2,4,5,1], points: 1, leaves: 2, coins: 4 },
  advanced: { name: '进阶', description: '发 1～10 的牌。合出两位数或更大的数，也能继续乘除。', first: [2,2,2,5], points: 2, leaves: 3, coins: 6 }
};
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });
const day = date => calendar.format(new Date(date));
const count = n => Number.isSafeInteger(n) && n >= 0;
const validDate = date => typeof date === 'string' && Number.isFinite(Date.parse(date));

// Save only the deal and the moves. Rebuild numbers and expressions from legal moves.
export function replay({ values, moves }, level) {
  if (!Array.isArray(values) || values.length !== 4 ||
      !values.every(n => Number.isInteger(n) && n > 0 && n <= (level === 'basic' ? 9 : 10)) ||
      !Array.isArray(moves) || moves.length > 3 || !math24.solve(values, level)) return null;
  let board = values.map((n,hue) => ({n,hue}));
  const history = [];
  for (const move of moves) {
    if (!Array.isArray(move) || move.length !== 3) return null;
    const [i, op, j] = move;
    if (!Number.isInteger(i) || !Number.isInteger(j) || !math24.ops.includes(op)) return null;
    const after = math24.merge(board, i, op, j, level);
    if (!after) return null;
    const number = after[i - Number(j < i)].n;
    history.push({board, move, number, text: board[i].n+' '+op+' '+board[j].n+' = '+number});
    board = after;
  }
  return {board, history, won: board.length === 1 && board[0].n === 24};
}

export function normalize24(value = {}) {
  value ??= {};
  const free = {};
  for (const level of Object.keys(levels)) {
    const saved = value.free?.[level];
    if (saved && count(saved.count) && replay(saved, level))
      free[level] = { values: saved.values, moves: saved.moves, count: saved.count,
        ...(Object.hasOwn(PETS,saved.earnedBy) ? {earnedBy:saved.earnedBy} : {}) };
  }
  const scores = (Array.isArray(value.scores) ? value.scores : []).filter(s =>
    validDate(s?.date) && Object.hasOwn(PETS,s.petId) && count(s.basic) && count(s.advanced));
  const ids = new Set();
  const gifts = (Array.isArray(value.gifts) ? value.gifts : []).filter(g => {
    if (!validDate(g?.date) || typeof g.id !== 'string' || !/^tf-\d+$/.test(g.id) ||
        ids.has(g.id) || (g.choice !== null && !giftChoices.includes(g.choice))) return false;
    ids.add(g.id);
    return true;
  });
  return { revision: count(value.revision) ? value.revision : 0,
    level: value.level === 'advanced' ? 'advanced' : 'basic', free, scores, gifts,
    progress: count(value.progress) && value.progress < 5 ? value.progress : 0 };
}

export function giftStatus(state, date = new Date()) {
  const today = day(date);
  return { pending: state.gifts.filter(g => !g.choice),
    full: state.gifts.filter(g => day(g.date) === today).length >= dailyGiftLimit };
}

// Called inside a single platform transaction. A stale tab cannot replay a winning move.
export function saveTurn(state, revision, {level, hand, timed, petId, date}) {
  if (state.revision !== revision) throw Error('另一页已经更新了牌局，已为你同步。');
  if (!Object.hasOwn(levels,level) || !Object.hasOwn(PETS,petId) || !validDate(date))
    throw Error('牌局信息无效，请重新试试。');
  const result = replay(hand, level);
  if (!result) throw Error('无法还原这手牌，请重新试试。');
  if (!timed) {
    const previous = state.free[level];
    const count = previous?.count || 0;
    if (result.won && (previous?.moves.length !== 2 ||
        previous.values.join() !== hand.values.join() ||
        JSON.stringify(previous.moves) !== JSON.stringify(hand.moves.slice(0,2))))
      throw Error('这手牌已经变了，请重新试试。');
    state.level = level;
    state.free[level] = {...hand, count: count + Number(result.won), ...(result.won ? {earnedBy:petId} : {})};
  }
  state.revision++;
  if (!result.won) return state;
  // Aggregate by companion and day, keeping only individual gift IDs for redemption.
  const today = day(date);
  let score = state.scores.find(s => s.petId === petId && day(s.date) === today);
  if (!score) {
    score = { date, petId, basic: 0, advanced: 0 };
    state.scores.unshift(score);
  }
  score.date = date;
  score[level]++;
  if (!giftStatus(state,date).full && ++state.progress === 5) {
    state.progress = 0;
    state.gifts.unshift({id: 'tf-'+state.revision, date, choice: null});
  }
  return state;
}

export function chooseGift(state, id, choice) {
  const gift = state.gifts.find(g => g.id === id);
  if (!gift || gift.choice || !giftChoices.includes(choice)) throw Error('这份礼物已选过啦。');
  gift.choice = choice;
  return state;
}

// Read-only reward view. Never write these rows to practice history.
export function rewardHistory(history, games) {
  const state = games?.modules?.twentyfour;
  if (!state) return history;
  const { scores, gifts } = normalize24({scores:state.scores, gifts:state.gifts});
  const rows = scores.map(({date,petId,basic,advanced}) => {
    const amount = key => basic * levels.basic[key] + advanced * levels.advanced[key];
    return { id: 'tf-'+day(date)+'-'+petId, date, petId, mode: 'twentyfour',
      solved: basic+advanced, points: amount('points'), leaves: amount('leaves'), coins: amount('coins') };
  });
  for (const gift of gifts) {
    if (!gift.choice) continue;
    rows.push({id:gift.id, date:gift.date, mode:'twentyfour',
      ...(gift.choice === 'card' ? {cardTicket:true} :
          gift.choice === 'puzzle' ? {puzzle:gift.puzzle ?? ''} : {fossilTicket:true, fossil:gift.fossil})});
  }
  return [...history,...rows].sort((a,b) => Date.parse(b.date)-Date.parse(a.date));
}
