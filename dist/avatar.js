import { suits, suitFor, puzzleInventory } from './avatar/puzzles.js';
import { DECKS, CARDS_BY_DECK, inventory as cards, normalizeCollection } from './cards.js';
import { species, inventory as fossils, count, parts } from './dino/collection.js';

import {
  slots,
  look,
  pins,
  sheets,
  groups,
  themes,
  itemFor,
  basket,
  adjustments,
  canDye,
  swatch,
  cut,
  sets,
  dressSet,
  wardrobeParts,
} from './avatar/catalog.js';

export function rewards(collection, history) {
  const owned = cards(normalizeCollection(collection));
  const { masks } = fossils(history);
  return {
    puzzles: puzzleInventory(history).counts,
    pin: pins.map((id) => {
      const deck = CARDS_BY_DECK[id];
      return { id, name: DECKS[id].name, have: deck.filter((card) => owned[card.id]).length, total: deck.length };
    }),
    charm: species.map(([name], id) => ({ id, name, have: count(masks[id]), total: parts.length })),
  };
}

export function unlockedAvatar(value, items) {
  const avatar = look(value);
  if (avatar.suit && items.puzzles?.[avatar.suit] !== 9) delete avatar.suit;
  for (const slot of ['pin', 'charm']) {
    const item = items[slot].find((item) => item.id === value?.[slot]);
    if (item && item.have === item.total) avatar[slot] = item.id;
  }
  return avatar;
}

function snapshot(value) {
  if (!Number.isInteger(value?.hair)) return;
  const result = look(value);
  if (pins.includes(value.pin)) result.pin = value.pin;
  if (Number.isInteger(value.charm) && species[value.charm]) result.charm = value.charm;
  return result;
}
export function avatarArt(value) {
  const clean = snapshot(value);
  if (!clean) return '';
  const label = [slots.hair.options[clean.hair]];
  if (clean.suit) label.push(suitFor(clean.suit).name);
  if (clean.pin) label.push(DECKS[clean.pin].name + '徽章');
  if (clean.charm != null) label.push(species[clean.charm][0] + '挂件');
  return `<island-avatar class="avatar-art" role="img" aria-label="${label.join('，')}" data-look="${encodeURIComponent(JSON.stringify(clean))}"></island-avatar>`;
}
export async function reportAvatar(value) {
  const clean = snapshot(value);
  if (clean) return (await import('./avatar/studio.js')).portrait(clean);
}
if (globalThis.customElements) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries)
        if (isIntersecting) {
          observer.unobserve(target);
          reportAvatar(JSON.parse(decodeURIComponent(target.dataset.look)))
            .then((img) => {
              if (target.isConnected && img) target.replaceChildren(img.cloneNode());
            })
            .catch(console.error);
        }
    },
    { rootMargin: '120px' },
  );
  customElements.define(
    'island-avatar',
    class extends HTMLElement {
      connectedCallback() {
        observer.observe(this);
      }
      disconnectedCallback() {
        observer.unobserve(this);
      }
    },
  );
}

function prizes(items, key, current) {
  const pin = key === 'pin',
    { cols, src } = sheets[key];
  return `<p>${pin ? '集齐一套卡牌，解锁对应徽章' : '装好一整只恐龙，解锁对应挂件'}<a href="#/${pin ? 'cards' : 'museum'}">${pin ? '去收集' : '去考古'} →</a></p><div class="avatar-prizes">${items[
    key
  ]
    .map(({ name, id, have, total }, i) => {
      const active = current === id,
        locked = have < total;
      return `<button data-prize="${i}" aria-pressed="${active}" ${locked ? 'disabled' : ''}>
  <span style="background-image:url(${src});background-size:${cols * 100}% 200%;background-position:${((i % cols) * 100) / (cols - 1)}% ${Math.floor(i / cols) * 100}%"></span>${name}<small>${locked ? have + ' / ' + total : active ? '取下' : '佩戴'}</small></button>`;
    })
    .join('')}</div>`;
}

const pictograms = {
  back: '<path d="M17 4l-8 8 8 8"/>',
  undo: '<path d="M9 5L4 9l5 4M4 9h9a6 6 0 010 12H9"/>',
  reset: '<path d="M20 10A8 8 0 104 15M20 4v6h-6"/>',
  save: '<path d="M4 13l5 5L20 6"/>',
  zoom: '<circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6M7 10h6"/>',
  plus: '<circle cx="10" cy="10" r="6.8"/><path d="M15 15l6 6M7 10h6M10 7v6"/>',
  die: '<path d="M12 2L3 7v10l9 5 9-5V7z"/><path d="M12 7h.1M8 11h.1M8 15h.1M16 12h.1M16 16h.1"/>',
  face: '<path d="M2 13C2 1 20 0 22 13M2 13Q7 13 9 9Q12 13 16 8Q19 13 22 13C21 25 3 25 2 13ZM9 14h.1m6 0h.1M10 17q2 2 4 0M12 4l-2-2m2 2 2-2"/>',
  hook: '<path d="M9 6a3 3 0 116 0c0 2-3 2-3 5L2 18q-1 2 1 2h18q2 0 1-2L12 11"/>',
  fit: '<path d="M3 7h4m5 0h9M3 17h10m5 0h3"/><circle cx="9" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>',
  turn: '<path d="M21 18Q10 17 4 7M3 13l1-7 8 1"/>',
};
const svg = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k === 'face' ? 1.7 : 2.6}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pictograms[k]}</svg>`;
const art = (n) =>
  `<i aria-hidden="true" class="dress-art" style="background-position:${((n % 4) * 100) / 3}% ${(Math.floor(n / 4) * 100) / 3}%"></i>`;
const categories = [
  [
    ['脸型', 0, 'face', 'ears', 'body'],
    ['发型', 1, 'hair', 'bang', 'clip'],
    ['眉毛', 2, 'brows'],
    ['眼睛', 3, 'eyes'],
    ['鼻子', 4, 'nose'],
    ['嘴巴', 5, 'mouth'],
    ['脸饰', 6, 'cheek'],
  ],
  [
    ['上衣', 8, 'top'],
    ['外套', 9, 'coat'],
    ['下装', 10, 'bottom'],
    ['鞋袜', 11, 'shoes', 'socks'],
    ['配饰', 12, 'hat', 'glasses', 'neck', 'earring', 'hand'],
    ['背包', 13, 'bag'],
    ['收集', 14, 'pin', 'charm'],
  ],
];
const categoryFor = (k) => categories.flat().find((row) => row.includes(k));

export function renderAvatar(app, { avatar, items, balance, owned, save, toast, confirmDialog }, start, suit) {
  const unlocked = suits.filter((s) => items.puzzles?.[s.id] === 9);
  const requested = unlocked.find((s) => s.id === suit);
  const outfits = [...unlocked.map((s) => [s.name, { suit: s.id }]), ...sets];
  function tryOn(current, parts) {
    if (!parts.suit) return dressSet(current, parts);
    const next = { ...current, suit: parts.suit };
    // Keep the saved everyday outfit underneath. Never charge for hidden trial items.
    for (const k of [...wardrobeParts, 'clip']) {
      next[k] = avatar[k];
      next[k + 'Color'] = avatar[k + 'Color'];
    }
    return next;
  }
  const labels = { pin: '卡牌徽章', charm: '恐龙挂件' };
  let draft = requested ? { ...avatar, suit: requested.id } : { ...avatar },
    key =
      requested || (!start && avatar.suit) ? 'sets' : ['pin', 'charm', 'sets'].includes(start) ? start : 'eyes',
    page = 0,
    angle = -0.045,
    zoom = key === 'eyes',
    studio,
    frame,
    revision = 0,
    missingArt = false,
    onlyMine = false,
    fit = false;
  const undo = [],
    tried = new Map();
  const mine = (id, i) => {
    const item = itemFor(id, i);
    return !item || owned.has(item.id);
  };
  const cost = (a) => basket(a, owned).reduce((n, i) => n + i.price, 0);
  const portrait = () => categories[0].includes(categoryFor(key)) && key !== 'body';
  const selectedTint = (i) =>
    slots[key].free === Infinity || i === draft[key]
      ? draft[key + 'Color']
      : (tried.get(key + i) ?? slots[key].tint);
  const theme = () => (categories[0].includes(categoryFor(key)) ? 0 : 1);
  app.innerHTML = `<section class="avatar-picker">
   <header class="dress-title">
    <div><a href="#/home" class="round" aria-label="回到探险">${svg('back')}</a><h1>我的形象</h1><a href="#/pets" class="pet-link">伙伴 ›</a></div>
    <div class="dress-groups"><button data-part="eyes">${svg('face')}捏脸</button><button data-part="coat">${svg('hook')}装扮</button></div>
    <div>${art(7)}<strong></strong><button class="round" data-undo aria-label="撤销上一步">${svg('undo')}</button></div>
   </header>
   <div class="avatar-preview">
    <canvas tabindex="0" aria-label="拖动或用左右方向键转动形象" width="800" height="1100"></canvas>
    <div class="dress-looks"><button data-part="sets">${svg('hook')}套装</button><button data-uncover hidden></button><button data-reset>还原</button></div>
    <button class="round" data-random aria-label="随机搭配" title="随机搭配">${svg('die')}</button>
    <div class="turn"><button data-turn="-1" aria-label="向左转">${svg('turn')}</button><button data-turn="1" aria-label="向右转">${svg('turn')}</button></div>
    <button class="round" data-zoom></button>
   </div>
   <div class="avatar-controls">
    <div class="dress-parts"></div>
    <div class="dress-menu"></div>
    <div class="dress-content"></div>
    <div class="dress-fit"></div><div class="dress-colors"></div>
    <div class="dress-actions"><div class="dress-note" role="status"></div><button data-save>保存形象</button></div>
   </div>
  </section>`;
  const $ = (s) => app.querySelector(s),
    box = $('.avatar-picker'),
    canvas = $('.avatar-preview canvas');
  function redraw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!studio || !box.isConnected) return;
      const close = zoom && portrait() && !['ears', 'clip'].includes(key);
      const view = close ? { ...draft, coat: 0, neck: 0, hand: 0, bag: 0 } : draft;
      const foot = studio.draw(canvas, view, angle, zoom, close ? 'portrait' : key);
      if (foot) canvas.parentElement.style.setProperty('--foot', foot);
    });
  }
  const wearing = (parts) =>
    parts.suit || draft.suit
      ? !!parts.suit && parts.suit === draft.suit
      : wardrobeParts.every(
          (k) => draft[k] === (parts[k] ?? 0) && draft[k + 'Color'] === (parts[k + 'Color'] ?? slots[k].tint),
        );
  function preview() {
    const v = ++revision;
    if (studio)
      studio
        .prepare(draft)
        .then((visible) => {
          if (v !== revision) return;
          if (visible !== draft && !missingArt) toast('部分配饰暂时无法显示，已保留佩戴记录');
          missingArt = visible !== draft;
          redraw();
        })
        .catch(() => toast('配饰暂时无法读取，请重试'));
    const pending = basket(draft, owned),
      price = cost(draft);
    const dirty = JSON.stringify(draft) !== JSON.stringify(avatar);
    box.dataset.dirty = String(dirty);
    box.dataset.close = String(zoom);
    $('[data-undo]').disabled = !undo.length;
    $('[data-reset]').hidden = !dirty;
    $('[data-save]').disabled = price > balance || !studio;
    $('[data-save]').innerHTML = price ? art(7) + price + ' 购买' : svg('save') + '保存形象';
    $('.dress-title strong').textContent = balance + ' 叶子币';
    const magnify = $('[data-zoom]');
    magnify.innerHTML = svg(zoom ? 'zoom' : 'plus');
    magnify.setAttribute('aria-label', zoom ? '看全身' : '放大细节');
    const name = slots[key]?.options[draft[key]];
    const cover =
      key === 'top' || key === 'bottom'
        ? 'coat'
        : ['hair', 'bang', 'clip'].includes(key)
          ? 'hat'
          : ['eyes', 'brows'].includes(key)
            ? 'glasses'
            : null;
    const remove = $('[data-uncover]');
    remove.hidden = !draft.suit && (!cover || !draft[cover]);
    if (draft.suit) {
      remove.dataset.uncover = 'suit';
      remove.textContent = '脱下套装';
    } else if (!remove.hidden) {
      remove.dataset.uncover = cover;
      remove.textContent = (cover === 'coat' ? '脱下' : '摘下') + slots[cover].title;
    }
    const label =
      name === '无'
        ? '不佩戴'
        : name || labels[key] || outfits.find(([, parts]) => wearing(parts))?.[0] || '整套试穿';
    const trial =
      key === 'sets' || (itemFor(key, draft[key]) && !mine(key, draft[key]))
        ? label
        : pending.length + ' 件待购买';
    $('.dress-note').innerHTML = price
      ? `<strong>${trial}</strong><small>${price > balance ? '还差 ' + (price - balance) + ' 币' : trial === label ? pending.length + ' 件试穿中' : '试穿中'} <button data-free>取下试穿</button></small>`
      : `<strong>${art(7)}${portrait() ? '免费搭配' : label}</strong>`;
    for (const el of box.querySelectorAll('[data-option-id]'))
      el.setAttribute('aria-pressed', Number(el.dataset.optionId) === draft[key]);
    for (const el of box.querySelectorAll('[data-tint]'))
      el.setAttribute('aria-pressed', Number(el.dataset.tint) === draft[key + 'Color']);
    for (const el of box.querySelectorAll('[data-set]'))
      el.setAttribute('aria-pressed', wearing(outfits[el.dataset.set][1]));
  }
  function thumb() {
    const copy = { ...draft };
    delete copy.suit;
    if (key === 'top') Object.assign(copy, { coat: 0, neck: 0, pin: null, bag: 0, bottom: 0 });
    if (key === 'bottom') Object.assign(copy, { coat: 0, bag: 0, charm: null });
    if (key === 'socks' || key === 'shoes')
      Object.assign(copy, { bottom: 0, ...(key === 'socks' ? { shoes: 1 } : {}) });
    if (['hair', 'bang', 'clip', 'eyes', 'brows'].includes(key)) copy.hat = 0;
    if (['eyes', 'brows', 'face', 'nose'].includes(key)) copy.glasses = 0;
    if (['ears', 'earring'].includes(key)) copy.hair = 9;
    if (['hair', 'eyes', 'brows'].includes(key)) copy.clip = 0;
    if (['eyes', 'brows'].includes(key)) copy.bang = 0;
    if ((key === 'clip' || key === 'bang') && copy.hair === 23) copy.hair = 1;
    if (key === 'bag') copy.hair = 0;
    return copy;
  }
  let batch = 0;
  async function thumbnails(currentOnly = false) {
    const run = currentOnly ? batch : ++batch;
    if (!studio) return;
    const sample = thumb(),
      options = [...$('.dress-content').querySelectorAll(currentOnly ? '[aria-pressed=true] canvas' : 'canvas')];
    await studio.prepare(sample);
    for (const el of options) {
      if (!el.isConnected || run !== batch) return;
      const i = Number(el.parentNode.dataset.optionId);
      const outfit = key === 'sets';
      const next = outfit ? tryOn(draft, outfits[el.parentNode.dataset.set][1]) : { ...sample, [key]: i };
      if (slots[key]?.colors) next[key + 'Color'] = selectedTint(i);
      studio.draw(el, next, 0, !outfit, key, true);
      await new Promise(requestAnimationFrame);
    }
  }
  const pill = (type, id, label, active) =>
    `<button data-${type}="${id}" aria-pressed="${active}">${label}</button>`;
  function menu() {
    const group = theme(),
      s = slots[key],
      face = portrait();
    box.dataset.slot = key;
    box.dataset.face = String(face);
    $('.dress-groups [data-part=eyes]').setAttribute('aria-pressed', !group);
    $('.dress-groups [data-part=coat]').setAttribute('aria-pressed', !!group);
    $('.dress-looks [data-part]').setAttribute('aria-pressed', key === 'sets');
    $('.dress-parts').innerHTML = categories[group]
      .map(([name, icon, k]) => pill('part', k, art(icon) + name, categoryFor(k) === categoryFor(key)))
      .join('');
    const parts = categoryFor(key)?.slice(2) || [];
    const sub =
      parts.length > 1 ? parts.map((k) => pill('part', k, slots[k]?.title || labels[k], k === key)).join('') : '';
    const pages = s?.base ? ['基础', ...Object.keys(themes)] : [];
    const tabs = pages.map((name, i) => pill('page', i, name, i === page)).join('');
    $('.dress-menu').innerHTML =
      (sub ? '<div>' + sub + '</div>' : '') +
      (tabs || s?.free < Infinity || key === 'sets'
        ? '<div>' + tabs + pill('mine', 0, '只看已有', onlyMine) + '</div>'
        : '');
    $('.dress-colors').innerHTML = $('.dress-fit').innerHTML = '';
    if (labels[key]) {
      $('.dress-content').innerHTML = prizes(items, key, draft[key]);
      preview();
      return;
    }
    const priceTag = (price) => (price ? '<small>' + art(7) + price + '</small>' : '<small>已有</small>');
    let choices;
    if (key === 'sets') {
      $('.dress-menu').insertAdjacentHTML(
        'afterbegin',
        '<a class="puzzle-link" href="#/puzzles">拼图套装 ' + unlocked.length + ' / ' + suits.length + ' ›</a>',
      );
      choices = outfits.map(([name, parts], i) => {
        const price = cost(tryOn(draft, parts));
        if (onlyMine && price) return '';
        return `<button data-set="${i}"><canvas width="190" height="236"></canvas><span>${name}</span>${parts.suit ? '<small>拼图奖励</small>' : priceTag(price)}</button>`;
      });
    } else {
      const from = page ? s.base + (page - 1) * 12 : 0,
        end = page ? from + 12 : s.base || s.options.length;
      const indices = s.options.map((_, i) => i);
      if (key === 'coat' && !page) indices.splice(0, s.base, 5, 1, 2, 6, 3, 15, 9, 7, 12, 14, 10, 13, 4, 8, 11, 0);
      choices = indices.map((i) => {
        if (i < from || i >= end || (onlyMine && !mine(key, i))) return '';
        const price = mine(key, i) ? 0 : itemFor(key, i).price,
          name = s.options[i];
        const tile =
          name === '无'
            ? '<span class="nothing">取下</span>'
            : `<canvas width="${face ? 276 : 218}" height="${face ? 188 : 192}"></canvas>`;
        return `<button data-option-id="${i}" title="${name}" aria-label="${name}${price ? '，' + price + ' 叶子币' : ''}">${tile}${s.free === Infinity ? '' : priceTag(price)}</button>`;
      });
    }
    $('.dress-content').innerHTML = '<div class="avatar-options">' + choices.join('') + '</div>';
    colors();
    preview();
    thumbnails();
  }
  function colors() {
    const s = slots[key];
    $('.dress-colors').innerHTML = '';
    if (s && canDye(key, draft[key])) {
      const title = { face: '肤色', eyes: '瞳色', hair: '发色', brows: '眉色', mouth: '唇色' }[key] || '配色';
      const order = s.colors.map((_, i) => i);
      if (s.free < Infinity || key === 'eyes') order.push(...order.splice(0, s.tint));
      $('.dress-colors').innerHTML = `<strong>${title}</strong><div>${order
        .map((i, j) => {
          const { main, contrast } = swatch(key, draft[key], i);
          return `<button data-tint="${i}" aria-label="${title} ${j + 1}" style="--swatch:${main};--trim:${contrast || main}"></button>`;
        })
        .join('')}</div><button data-more aria-label="查看更多颜色">${svg('back')}</button>`;
    }
    if (adjustments[key]) {
      $('.dress-colors').insertAdjacentHTML('beforeend', pill('tune', 0, svg('fit') + '微调', fit));
      if (fit)
        $('.dress-fit').innerHTML = Object.entries(adjustments[key])
          .map(
            ([id, name]) =>
              `<label>${name}<input type="range" data-fit="${id}" min="-5" max="5" value="${draft[id]}"></label>`,
          )
          .join('');
    }
    const more = $('[data-more]');
    if (more) {
      const list = more.previousElementSibling;
      more.hidden = list.scrollWidth <= list.clientWidth;
      const selected = list.querySelector('[data-tint="' + draft[key + 'Color'] + '"]');
      list.scrollLeft = Math.max(0, selected.offsetLeft - list.clientWidth + selected.offsetWidth + 8);
    }
  }
  function setPart(k) {
    key = k;
    page = slots[k]?.base && draft[k] >= slots[k].base ? 1 + Math.floor((draft[k] - slots[k].base) / 12) : 0;
    fit = false;
    zoom = portrait();
    angle = key === 'bag' && cut('bag', draft.bag) !== 9 ? 2.857 : -0.045;
    menu();
  }
  function remember() {
    undo.push({ ...draft });
    if (undo.length > 36) undo.shift();
  }
  function change(next) {
    if (wardrobeParts.includes(key) || key === 'clip' || next.suit === 0) delete next.suit;
    if (JSON.stringify(next) === JSON.stringify(draft)) return;
    remember();
    const previous = draft;
    if (slots[key]?.free < Infinity) tried.set(key + draft[key], draft[key + 'Color']);
    draft = next;
    if (key === 'hair' && draft.hair === 23) {
      draft.bang = 0;
      draft.clip = 0;
    }
    if (['clip', 'bang'].includes(key) && draft[key] && draft.hair === 23) draft.hair = 1;
    const s = slots[key];
    if (key === 'hair' && (previous.hair === 23 || draft.hair === 23)) thumbnails();
    if (key === 'bag') angle = zoom ? 0 : cut('bag', draft.bag) === 9 ? -0.17 : 2.702;

    if (labels[key]) {
      menu();
      return;
    }
    if (
      s &&
      draft[key] !== previous[key] &&
      (s.free < Infinity || canDye(key, draft[key]) !== canDye(key, previous[key]))
    )
      colors();
    preview();
  }
  function commit() {
    const pending = basket(draft, owned),
      total = pending.reduce((n, i) => n + i.price, 0);
    const next = unlockedAvatar(draft, items);
    async function write() {
      try {
        const saved = await save(next, total);
        if (!saved) return;
        for (const item of pending) owned.add(item.id);
        balance = saved.balance;
        avatar = saved.avatar;
        draft = { ...avatar };
        undo.length = 0;
        if (box.isConnected) {
          menu();
          $('.dress-note').innerHTML = '<a href="#/home">回首页看看 →</a>';
          toast('形象已保存');
        }
      } catch (e) {
        toast(e.message);
      }
    }
    if (total)
      confirmDialog(
        '买下这套搭配？',
        pending.map((i) => i.name).join('、') +
          '<br>共 ' +
          total +
          ' 叶子币，买后还剩 ' +
          (balance - total) +
          ' 币。每款只需购买一次，换色免费。',
        '确认购买',
        write,
      );
    else write();
  }
  box.onclick = (event) => {
    const btn = event.target.closest('button');
    if (!btn) return;
    const d = btn.dataset;
    if ('part' in d) setPart(d.part);
    else if ('uncover' in d) change({ ...draft, [d.uncover]: 0 });
    else if ('more' in d) {
      const list = btn.previousElementSibling;
      list.scrollLeft =
        list.scrollLeft + list.clientWidth >= list.scrollWidth - 2 ? 0 : list.scrollLeft + list.clientWidth * 0.85;
    } else if ('tune' in d) {
      fit = !fit;
      menu();
    } else if ('set' in d) change(tryOn(draft, outfits[d.set][1]));
    else if ('page' in d) {
      page = Number(d.page);
      menu();
    } else if ('mine' in d) {
      onlyMine = !onlyMine;
      menu();
    } else if ('optionId' in d) {
      const i = Number(d.optionId);
      const next = { ...draft, [key]: i };
      if (slots[key].free < Infinity) next[key + 'Color'] = selectedTint(i);
      change(next);
    } else if ('tint' in d) {
      change({ ...draft, [key + 'Color']: Number(d.tint) });
      thumbnails(slots[key].free < Infinity);
    } else if ('prize' in d) {
      const next = { ...draft },
        id = items[key][d.prize].id;
      if (next[key] === id) delete next[key];
      else next[key] = id;
      change(next);
    } else if ('turn' in d) {
      angle += (Number(d.turn) * Math.PI) / 4;
      redraw();
    } else if ('zoom' in d) {
      zoom = !zoom;
      angle = zoom ? 0 : key === 'bag' && cut('bag', draft.bag) !== 9 ? 2.702 : -0.14;
      preview();
    } else if ('save' in d) commit();
    else if ('undo' in d) {
      draft = undo.pop();
      setPart(key);
    } else if ('reset' in d) {
      remember();
      draft = { ...avatar };
      setPart(key);
    } else if ('free' in d) {
      remember();
      for (const k in slots)
        if (!mine(k, draft[k])) {
          draft[k] = avatar[k];
          draft[k + 'Color'] = avatar[k + 'Color'];
        }
      setPart(key);
    } else if ('random' in d) {
      remember();
      delete draft.suit;
      for (const k of [
        'face',
        'eyes',
        'nose',
        'mouth',
        'hair',
        'bang',
        'top',
        'coat',
        'bottom',
        'shoes',
        'hat',
        'clip',
      ]) {
        const choices = slots[k].options.map((_, i) => i).filter((i) => mine(k, i));
        draft[k] = choices[Math.floor(Math.random() * choices.length)];
      }
      if (draft.hair === 23) draft.bang = draft.clip = 0;
      if (draft.hat) draft.clip = 0;
      draft.hairColor = Math.floor(Math.random() * slots.hair.colors.length);
      for (const k of wardrobeParts) if (mine(k, draft[k])) draft[k + 'Color'] = slots[k].tint;
      setPart(key);
    }
  };
  box.oninput = (e) => {
    const id = e.target.dataset.fit;
    if (!id) return;
    remember();
    draft[id] = Number(e.target.value);
    preview();
  };
  let drag;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = e.clientX;
  };
  canvas.onpointermove = (e) => {
    if (drag != null) {
      angle += (e.clientX - drag) * 0.015;
      drag = e.clientX;
      redraw();
    }
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onkeydown = (e) => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      angle += e.key === 'ArrowLeft' ? -0.35 : 0.35;
      redraw();
    }
  };
  menu();
  import('./avatar/studio.js')
    .then((mod) => {
      if (box.isConnected) {
        studio = mod;
        preview();
        thumbnails();
      }
    })
    .catch(() => toast('形象加载失败，请刷新重试'));
}
