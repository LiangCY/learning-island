import { poems } from './poetry-data.js';
import { summarizeAnswers } from './math.js';

export const library = new Map(poems.map((p) => [p.id, p]));
export const labels = {
  fill: '选字填空',
  pair: '上下句配对',
  order: '诗句排序',
  typo: '找出错字',
  meaning: '读懂诗意',
};
export const linesOf = (p) => p.text.replace('鹅，鹅，鹅，', '鹅鹅鹅，').match(/[^，。！？]+[，。！？]/gu);
const clean = (s) => s.replace(/[，。！？]/g, '');
export const byline = (p) => [p.dynasty, p.author].filter(Boolean).join(' · ');
export const poemName = (p) => p.title + (p.excerpt ? '（节选）' : '');
// Older saves used a different instruction for the same passage.
export const questionKey = (q) => [q.poemId, q.type, q.type === 'order' ? q.answer : q.expression].join(':');
export const questionText = (q) =>
  q.type === 'order' ? q.expression.replace('按原诗顺序点选', '排好') : q.expression;
export const joinOrder = (a) => a.join(' / ');

export function orderLines(options, saved) {
  // The previous click-to-rank UI could leave a partially ordered prefix.
  const prefix = saved ? saved.split(' / ') : [];
  return [...prefix, ...options.filter((line) => !prefix.includes(line))];
}

export function moveLine(lines, from, to) {
  const next = lines.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

function shuffle(values) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function mixOptions(q) {
  if (q.type === 'typo') return { ...q, options: [...q.expression] };
  const options = shuffle(q.options);
  if (q.type === 'order' && joinOrder(options) === q.answer) options.push(options.shift());
  return { ...q, options };
}

// Keep a pool per poem and per activity, so a short round still covers all five.
export function poetryPool(p) {
  const original = linesOf(p),
    lines = original.map(clean);
  const groups = { fill: [], pair: [], order: [], typo: [], meaning: [] };
  function add(type, expression, answer, options, explanation) {
    groups[type].push({ type, poemId: p.id, expression, answer, options, explanation });
  }
  add('meaning', p.question, p.choices[0], p.choices, p.translation);
  for (const [right, wrong] of p.typos) {
    const line = lines.find((l) => l.includes(right)),
      bad = line.replace(right, wrong);
    add('typo', bad, wrong, [...bad], `“${wrong}”应改为“${right}”。原句是“${line}”。`);
  }
  // Avoid common variant readings in the missing character.
  const variants = {
    21: '唯',
    35: '翠',
    45: '生',
    50: '春',
    52: '长',
    54: '妆',
    59: '元',
    62: '惟',
    63: '阴',
    66: '那',
    70: '我朵只',
    71: '凿浑碎骨',
    74: '材',
  };
  for (const [i, line] of lines.entries()) {
    const otherLines = lines.filter((l) => l !== line);
    const target = lines[i + 1];
    if (target) {
      const distractors = shuffle(otherLines.filter((l) => l !== target));
      add('pair', line, target, [target, ...distractors.slice(0, 2)], original[i] + original[i + 1]);
    }
    const letters = [...new Set(otherLines.join(''))].filter((c) => !line.includes(c));
    for (const [pos, c] of [...line].entries()) {
      if (variants[p.id]?.includes(c)) continue;
      const hole = line.slice(0, pos) + '□' + line.slice(pos + 1);
      // “鱼戏莲叶□” has multiple valid completions even if only one is offered.
      if (otherLines.some((other) => other.length === line.length && hole.replace('□', other[pos]) === other))
        continue;
      add('fill', hole, c, [c, ...shuffle(letters).slice(0, 2)], original[i]);
    }
  }
  const width = Math.min(4, lines.length);
  for (let start = 0; start <= lines.length - width; start += 2) {
    const part = lines.slice(start, start + width);
    add(
      'order',
      `排好第${start + 1}至${start + width}句`,
      joinOrder(part),
      part,
      original.slice(start, start + width).join(''),
    );
  }
  return Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, shuffle(v)]));
}

export function generatePoetry(ids, count) {
  const selected = [...new Set(ids)].map((id) => library.get(id));
  if (
    !selected.length ||
    selected.some((p) => !p || p.grade !== selected[0].grade) ||
    ![5, 10, 20].includes(count)
  )
    throw Error('请先选择同一年级的篇目和题量');
  const pools = shuffle(selected).map(poetryPool),
    questions = [];
  let turn = 0;
  while (questions.length < count) {
    let changed = false;
    for (const type of Object.keys(labels)) {
      for (let step = 0; step < pools.length; step++) {
        const n = (turn + step) % pools.length;
        const q = pools[n][type].pop();
        if (!q) continue;
        questions.push(mixOptions(q));
        turn = (n + 1) % pools.length;
        changed = true;
        break;
      }
      if (questions.length === count) break;
    }
    if (!changed) throw Error('可选题目不足');
  }
  return questions;
}

export function validPoetryQuestion(q) {
  return (
    !!q &&
    library.has(q.poemId) &&
    typeof q.type === 'string' &&
    Object.hasOwn(labels, q.type) &&
    typeof q.expression === 'string' &&
    typeof q.explanation === 'string' &&
    typeof q.answer === 'string' &&
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    q.options.length <= 8 &&
    q.options.every((s) => typeof s === 'string' && s.length > 0 && s.length <= 60) &&
    (q.type !== 'typo' || q.options.join('') === q.expression) &&
    (q.type === 'order'
      ? joinOrder([...q.options].sort()) === joinOrder(q.answer.split(' / ').sort())
      : q.options.includes(q.answer))
  );
}

export function gradePoetry(questions, answers) {
  return summarizeAnswers(
    questions.map((q, i) => {
      const userAnswer = answers[i] || '';
      return { ...q, userAnswer, correct: userAnswer === q.answer };
    }),
  );
}
export function poetryMistakes(history) {
  const pending = new Map();
  for (const round of [...history].reverse()) {
    if (round.mode !== 'poetry') continue;
    for (const q of round.details) {
      const key = questionKey(q);
      if (q.correct) pending.delete(key);
      else pending.set(key, q);
    }
  }
  return [...pending.values()].reverse();
}
