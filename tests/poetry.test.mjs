import test from 'node:test';
import assert from 'node:assert/strict';
import {
  library,
  generatePoetry,
  poetryPool,
  mixOptions,
  labels,
  linesOf,
  joinOrder,
  orderLines,
  moveLine,
  questionText,
  gradePoetry,
  questionKey,
  poetryMistakes,
  validPoetryQuestion,
} from '../dist/poetry.js';
import { validHistoryRecord, validPoetrySession } from '../dist/storage.js';
import { gradeQuestions, generateQuestions } from '../dist/math.js';
import { createBackup, parseBackup, backupSummary } from '../dist/backup.js';
import { gameRewards } from '../dist/game-wallet.js';
import { coinRewards } from '../dist/habitat.js';
import { growthFromHistory } from '../dist/companions.js';
import { pendingTickets } from '../dist/cards.js';
import { inventory, rewardPanel, update } from '../dist/dino/collection.js';

const chars = (s) => s.replace(/[，。！？]/g, '');
test('75 篇编号、建议年级、节选、注释及逐字拼音', () => {
  assert.deepEqual(
    [...library.keys()],
    Array.from({ length: 75 }, (_, i) => i + 1),
  );
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6].map((g) => [...library.values()].filter((p) => p.grade === g).length),
    [11, 11, 14, 12, 12, 15],
  );
  assert.deepEqual(
    [...library.values()].filter((p) => p.excerpt).map((p) => p.id),
    [18, 37],
  );
  for (const p of library.values()) {
    for (const [text, py] of [
      [p.text, p.py],
      [p.title, p.titlePy],
      [p.author, p.authorPy],
    ]) {
      assert.equal(chars(text).length, py.split(' ').length, p.title);
      assert.ok(
        py
          .split(' ')
          .every((s) => /^[a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+$/u.test(s) && /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/u.test(s)),
        p.title,
      );
    }
    assert.equal(chars(linesOf(p).join('')), chars(p.text));
    assert.equal(new Set(p.choices).size, 3);
    assert.ok(p.note && p.translation && p.question);
    for (const [a, b] of p.typos) {
      assert.ok(p.text.includes(a));
      assert.ok(!p.text.includes(b));
    }
  }
});
test('多音字、专名、教材异文和同名篇目', () => {
  for (const [id, phrase, expected] of [
    [2, '朝露', 'zhāo lù'],
    [3, '见牛羊', 'xiàn niú yáng'],
    [4, '曲项', 'qū xiàng'],
    [7, '少小', 'shào xiǎo'],
    [12, '人未还', 'rén wèi huán'],
    [12, '飞将', 'fēi jiàng'],
    [14, '返景', 'fǎn jǐng'],
    [15, '客舍', 'kè shè'],
    [16, '为异客', 'wéi yì kè'],
    [22, '万重山', 'wàn chóng shān'],
    [25, '一行', 'yī háng'],
    [31, '鳜鱼', 'guì yú'],
    [32, '单于', 'chán yú'],
    [32, '欲将轻骑逐', 'yù jiāng qīng qí zhú'],
    [33, '密密缝', 'mì mì féng'],
    [34, '皇都', 'huáng dū'],
    [36, '风簸', 'fēng bǒ'],
    [42, '春种', 'chūn zhòng'],
    [51, '数重山', 'shù chóng shān'],
    [57, '为鬼雄', 'wéi guǐ xióng'],
    [61, '供耕织', 'gòng gēng zhī'],
    [69, '才了', 'cái liǎo'],
    [72, '坚劲', 'jiān jìng'],
    [74, '重抖擞', 'chóng dǒu sǒu'],
  ]) {
    const p = library.get(id),
      offset = chars(p.text).indexOf(phrase);
    assert.ok(offset >= 0);
    assert.equal(
      p.py
        .split(' ')
        .slice(offset, offset + phrase.length)
        .join(' '),
      expected,
      phrase,
    );
  }
  assert.equal(library.get(14).titlePy, 'lù zhài');
  assert.equal(library.get(58).authorPy, 'zēng jī');
  assert.equal(library.get(61).titlePy, 'sì shí tián yuán zá xìng');
  for (const [id, words] of [
    [35, '山水翠'],
    [45, '白云生处'],
    [59, '死去元知'],
    [63, '树阴'],
    [71, '粉骨碎身浑不怕'],
    [74, '降人材'],
  ])
    assert.ok(library.get(id).text.includes(words));
  for (const [a, b] of [
    [8, 11],
    [25, 27],
    [41, 42],
    [61, 62],
  ]) {
    assert.equal(library.get(a).title, library.get(b).title);
    assert.notEqual(library.get(a).text, library.get(b).text);
  }
});

function check(q) {
  assert.ok(validPoetryQuestion(q));
  const p = library.get(q.poemId),
    ls = linesOf(p).map(chars);
  switch (q.type) {
    case 'fill': {
      const i = q.expression.indexOf('□');
      assert.deepEqual(
        ls.filter((s) => s.length === q.expression.length && q.expression.replace('□', s[i]) === s),
        [q.expression.replace('□', q.answer)],
      );
      break;
    }
    case 'pair':
      assert.equal(q.answer, ls[ls.indexOf(q.expression) + 1]);
      break;
    case 'meaning':
      assert.equal(q.answer, p.choices[0]);
      break;
    case 'typo': {
      const pair = p.typos.find(([a, b]) => b === q.answer);
      assert.equal(q.expression, q.options.join(''));
      assert.ok(ls.includes(q.expression.replace(q.answer, pair[0])));
      break;
    }
    case 'order':
      assert.ok(joinOrder(ls).includes(q.answer));
      assert.notEqual(joinOrder(q.options), q.answer);
      break;
    default:
      assert.fail('未知题型');
  }
  if (q.type !== 'order') assert.equal(q.options.filter((s) => s === q.answer).length, 1);
}
test('每一首的所有候选题都能还原原文，包括错题重练后的字序', () => {
  for (const p of library.values())
    for (const q of Object.values(poetryPool(p)).flat()) {
      check(mixOptions(q));
      check(mixOptions(mixOptions(q)));
    }
});
test('逐篇检查单篇三档题量、五种题型唯一解、重排及整轮批改', () => {
  for (const p of library.values())
    for (const n of [5, 10, 20]) {
      const qs = generatePoetry([p.id], n);
      assert.equal(qs.length, n);
      assert.equal(new Set(qs.map(questionKey)).size, n);
      assert.equal(new Set(qs.map((q) => q.type)).size, Object.keys(labels).length);
      qs.forEach(check);
      assert.equal(
        gradePoetry(
          qs,
          qs.map((q) => q.answer),
        ).accuracy,
        100,
      );
    }
});
test('拖动按插入位置移动，保留旧版已点选的句子，重新作答可消除旧错题', () => {
  const q = poetryPool(library.get(9)).order[0];
  const [a, b, c, d] = q.options;
  const shuffled = [d, b, c, a];
  const legacy = { ...q, options: shuffled, expression: '按原诗顺序点选第1至4句' };
  assert.equal(questionText(legacy), q.expression);
  assert.deepEqual(orderLines(shuffled, ''), shuffled);
  assert.deepEqual(orderLines(shuffled, joinOrder([a, b])), [a, b, d, c]);
  const moved = moveLine(shuffled, 3, 0);
  assert.deepEqual(moved, [a, d, b, c]);
  assert.deepEqual(shuffled, [d, b, c, a]);
  assert.deepEqual(orderLines(shuffled, joinOrder(moved)), moved);
  const fixed = moveLine(moved, 1, 3);
  const wrong = { mode: 'poetry', ...gradePoetry([legacy], [joinOrder(moved)]) };
  const right = { mode: 'poetry', ...gradePoetry([q], [joinOrder(fixed)]) };
  assert.equal(poetryMistakes([wrong]).length, 1);
  assert.equal(right.correct, 1);
  assert.deepEqual(poetryMistakes([right, wrong]), []);
});
test('多篇覆盖、错题重练、奖励、口算隔离和备份往返', () => {
  const qs = generatePoetry([9, 19, 40], 10);
  assert.equal(new Set(qs.map((q) => q.poemId)).size, 3);
  qs.forEach(check);
  const answers = qs.map((q) => q.answer);
  answers[0] = qs[0].options.find((x) => x !== qs[0].answer);
  const base = { name: '试练', grade: 2, id: 'p1', date: '2026-01-01T08:00:00Z', elapsed: 1000, petId: 'fox' };
  const record = { ...base, mode: 'poetry', cardTicket: true, fossilTicket: true, puzzle: '', ...gradePoetry(qs, answers) };
  assert.ok(validHistoryRecord(record));
  const math = {
    ...base,
    id: 'm1',
    mode: 'mixed',
    ...gradeQuestions(generateQuestions({ grade: 2, count: 5 }), []),
  };
  assert.ok(validHistoryRecord(math));
  const h = [record, math];
  assert.equal(poetryMistakes(h).length, 1);
  assert.equal(poetryMistakes([{ ...record, ...gradePoetry([qs[0]], [qs[0].answer]) }, ...h]).length, 0);
  assert.equal(growthFromHistory(h).fox.points, 9);
  assert.equal(gameRewards(h).find((r) => r.id === 'p1').total, 20);
  assert.equal(coinRewards(h).find((r) => r.id === 'p1').total, 10);
  assert.equal(pendingTickets(h, { draws: [] }).length, 1);
  assert.deepEqual(inventory(h).unused, ['p1']);
  const opened = update(h, { type: 'open', id: 'p1' });
  assert.match(rewardPanel(opened[0]), /继续拼装/);
  const installed = update(opened, { type: 'install', id: 'p1' });
  assert.ok(validHistoryRecord(installed[0]));
  assert.match(rewardPanel(installed[0]), /查看标本/);
  assert.equal(pendingTickets(installed, { draws: [] }).length, 1);
  const draft = { ...base, id: 'p2', index: 2, questions: qs, answers };
  assert.ok(validPoetrySession(draft));
  const backup = createBackup({ getItem: () => null });
  backup.data.history = installed;
  assert.deepEqual(inventory(parseBackup(JSON.stringify(backup)).data.history), inventory(installed));
  backup.data['poetry-session'] = draft;
  assert.deepEqual(backupSummary(parseBackup(JSON.stringify(backup))), {
    rounds: 2,
    fossils: 1,
    pieces: 1,
    math: null,
    thinking: null,
    poetry: { current: 3, total: 10 },
  });
  draft.index = -1;
  assert.throws(() => parseBackup(JSON.stringify(backup)), /诗词/);
  delete backup.data['poetry-session'];
  assert.equal(parseBackup(JSON.stringify(backup)).data['poetry-session'], null);
});
