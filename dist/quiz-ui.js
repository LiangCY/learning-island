import { storage, loadHistory, loadRewardHistory } from './storage.js';
import { GRADES, formatTime, gradeChoices } from './math.js';
import { avatarArt } from './avatar.js';
import { PETS, roundGrowth } from './companions.js';
import { gameRewards } from './game-wallet.js';
import { coinRewards } from './habitat.js';
import { puzzleReward } from './puzzle-ui.js';
import { rewardPanel, withHistoryLock } from './dino/collection.js';

export function subjectTabs(view, project = 'math') {
  const subject = project === 'thinking' ? 'math' : project;
  const url = (key, page) => page === 'home' ? '#/' + (key === 'math' ? 'home' : key)
    : '#/' + page + (key === 'math' ? '' : '?subject=' + key);
  const link = (key, title, active) =>
    `<a href="${url(key, view)}" ${key === active ? 'aria-current="page"' : ''}>${title}</a>`;
  const records = view === 'home' ? '' : `<nav class="subject-tabs record-tabs" aria-label="记录分类">
    <a href="${url(project, 'history')}" ${view === 'history' ? 'aria-current="page"' : ''}>练习</a>
    <a href="${url(project, 'mistakes')}" ${view === 'mistakes' ? 'aria-current="page"' : ''}>错题</a>
  </nav>`;
  const items = subject === 'math' ? link('math','口算',project) + link('thinking','思维',project)
    : subject === 'poetry' ? link('poetry','诗词',project) : '';
  return `${records}<div class="practice-tabs">
    <div class="subject-tabs" role="group" aria-label="选择学科">
      ${link('math','数学',subject)}${link('poetry','语文',subject)}${link('english','英语',subject)}
    </div>
    ${items ? `<div class="project-tabs" role="group" aria-label="选择项目">${items}</div>` : ''}
  </div>`;
}

// Poetry and thinking share draft handling, submission and rewards, but render different activities.
export function createQuiz({go, confirmDialog, getName, getPet, getAvatar, toast, chime, confetti, cardUI},
                           {mode, title, load, renderQuestion}) {
  const key = mode + '-session';
  let session, started;

  function resume(round) {
    if (!round) return false;
    const saved = load();
    if (saved?.id !== round) return false;
    session = saved;
    started = performance.now();
    renderQuestion(session);
    return true;
  }

  function start(questions, grade) {
    const begin = () => {
      const id = crypto.randomUUID();
      const draft = {id, grade, petId: getPet(), name: getName(), questions,
        answers: questions.map(() => ''), index: 0, elapsed: 0};
      if (storage.write(key, draft)) go(mode, {round:id});
    };
    if (load()) confirmDialog(`重新开始${title}练习？`, `这会替换尚未完成的${title}练习。`, '重新开始', begin);
    else begin();
  }

  function save() {
    if (!session) return;
    const now = performance.now();
    session.elapsed += now - started;
    started = now;
    if (load()?.id === session.id) storage.write(key, session);
  }
  function leave({saveDraft = true} = {}) {
    if (saveDraft) save();
    session = null;
  }
  window.addEventListener('pagehide', save);

  async function submit(button) {
    const current = session;
    button.disabled = true;
    try {
      await withHistoryLock(() => {
        if (!session || current !== session) return;
        save();
        const history = loadHistory();
        if (!history.some(r => r.id === current.id)) {
          const graded = gradeChoices(current.questions, current.answers);
          const growth = roundGrowth(loadRewardHistory(), current.petId, graded.correct);
          const record = {
            id: current.id, mode, grade: current.grade, name: current.name, petId: current.petId, avatar: getAvatar(),
            elapsed: Math.round(current.elapsed), date: new Date().toISOString(), growth,
            cardTicket: true, fossilTicket: true, puzzle: '', ...graded,
          };
          if (!storage.write('history', [record, ...history])) throw Error('存储空间不足，请稍后再交卷。');
        }
        if (load()?.id === current.id) storage.remove(key);
        session = null;
        go('result', {id: current.id});
        chime(true);
        confetti();
      });
    } catch (error) {
      toast(error.message);
      if (session) renderQuestion(session);
    }
  }

  function score(r, back) {
    const allRounds = loadHistory(), miss = r.total - r.correct;
    const leaves = coinRewards(allRounds).find(x => x.id === r.id)?.total || 0;
    const coins = gameRewards(allRounds).find(x => x.id === r.id)?.total || 0;
    return `<section class="pv-sheet">${avatarArt(r.avatar)}
      <span class="pv-tag">${title} · ${GRADES[r.grade-1]}年级</span>
      <h1>答对 ${r.correct} / ${r.total} 题</h1>
      <p>${r.accuracy}% 正确率　·　用时 ${formatTime(r.elapsed)}</p>
      <div class="pv-earn"><a href="#/pets">${PETS[r.petId]?.name || '伙伴'} +${r.correct} 成长积分</a><a href="#/pets">+${leaves} 叶子币</a><a href="#/games">+${coins} 游戏币</a></div>
      <div class="pv-buttons"><button class="secondary" id="pv-back">${back}</button>${miss ? `<button class="primary" id="pv-retry">重练错题 · ${miss}</button>` : ''}</div>
      </section>${cardUI.ticketPanel(r)}${rewardPanel(r)}${puzzleReward(r)}`;
  }
  return {start, resume, save, leave, submit, score};
}
