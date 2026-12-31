import {items, archivedItems} from './thinking-bank.js';

export const topics = {
  pattern: '找规律', logic: '逻辑推理', shape: '图形与间隔',
  number: '巧算数谜', match: '排列与计数', life: '生活应用',
};
function indexPuzzles(rows) {
  const entries = new Map();
  for (const [paper, no, topic, difficulty, expression, choices, [hint, ...steps], figure, variant] of rows) {
    const id = [paper, no, variant].filter(Boolean).join(':');
    const options = choices.map(String);
    entries.set(id, {id, topic, difficulty, expression, options, answer: options[0], hint, steps, figure});
  }
  return entries;
}

export const puzzles = indexPuzzles(items);
const archive = indexPuzzles(archivedItems);
export const lookupPuzzle = id => puzzles.get(id) ?? archive.get(id);

// Single whole numbers also work as free responses.
const canFill = p => /^\d+$/.test(p.answer);

export function validThinkingAnswer(q, value) {
  return q.type === 'fill' ? typeof value === 'string' && /^(0|[1-9]\d{0,3})$/.test(value)
    : q.options.includes(value);
}

export function validThinkingQuestion(q) {
  const p = lookupPuzzle(q?.id);
  if (!p || q.answer !== p.answer) return false;
  if (q.type === 'fill') return canFill(p) && q.options === undefined;
  // Older drafts and records contain shuffled choices without a type.
  return q.type === undefined && Array.isArray(q.options) &&
    q.options.length === p.options.length && p.options.every(s => q.options.includes(s));
}

export function shufflePuzzle({id, type}, rng = Math.random) {
  const {answer, options} = lookupPuzzle(id);
  if (type === 'fill') return {id, answer, type};
  const mixed = [...options];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return {id, answer, options: mixed};
}

// History is newest first. Keep only the last attempt at each puzzle.
export function thinkingProgress(history) {
  const latest = new Map();
  for (const r of history) if (r.mode === 'thinking') {
    for (const q of r.details) if (puzzles.has(q.id) && !latest.has(q.id)) latest.set(q.id, q);
  }
  return latest;
}

export function generateThinking(progress, topic = 'all', rng = Math.random) {
  if (topic !== 'all' && !Object.hasOwn(topics, topic)) throw Error('请选择思维专题');
  const pool = [...puzzles.values()].filter(p => topic === 'all' || p.topic === topic);
  const used = new Set(), questions = [];
  // Leave at least one numeric puzzle for each later single-topic round.
  const unseen = pool.filter(p => !progress.has(p.id));
  const reserve = topic === 'all' ? 0 : Math.max(0, Math.ceil(unseen.length / 5) - 1);
  // Prefer unseen puzzles, then mistakes, then solved puzzles. Spread mixed rounds across topics.
  const priority = p => !progress.has(p.id) ? 0 : progress.get(p.id).correct ? 2 : 1;
  while (questions.length < 5) {
    const rank = Math.min(...pool.map(priority));
    const candidates = pool.filter(p => priority(p) === rank);
    const fresh = candidates.filter(p => !used.has(p.topic));
    let choices = fresh.length ? fresh : candidates;
    if (topic === 'all' && rank === 0) {
      // Spend the largest remaining pools first so the final rounds still have variety.
      const remaining = new Map();
      for (const p of choices) remaining.set(p.topic, (remaining.get(p.topic) || 0) + 1);
      const largest = Math.max(...remaining.values());
      choices = choices.filter(p => remaining.get(p.topic) === largest);
    }
    if (questions.length === 4 && !questions.some(canFill)) {
      const numeric = choices.filter(canFill);
      if (numeric.length) choices = numeric;
    } else if (rank === 0 && reserve && questions.some(canFill) && choices.filter(canFill).length <= reserve) {
      const other = choices.filter(p => !canFill(p));
      if (other.length) choices = other;
    }
    const p = choices[Math.floor(rng() * choices.length)];
    used.add(p.topic);
    pool.splice(pool.indexOf(p), 1);
    questions.push(p);
  }
  // Keep two choices when possible. Vary which numeric questions become blanks.
  const numeric = questions.filter(canFill);
  const blanks = new Set();
  while (numeric.length && blanks.size < 3) {
    const [p] = numeric.splice(Math.floor(rng() * numeric.length), 1);
    blanks.add(p.id);
  }
  return questions.map(p => shufflePuzzle(blanks.has(p.id) ? {id:p.id, type:'fill'} : p, rng));
}
