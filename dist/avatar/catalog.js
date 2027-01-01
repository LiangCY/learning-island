import { suitFor } from './puzzles.js';

// Indices are saved with each round. Append new choices rather than reordering them.
export const palettes = {
  skin: 'ffddc4 ffd0a5 f5ba8b e7a478 d98f62 c17a55 a76240 874a34 683728 49281f',
  hair: '30232b 533127 703b26 9e572e c67f3f e3ad66 f2d299 903e38 572c45 352c59 254866 367a74 a05f91 e193ad a089c4 e3d8cb',
  iris: '432820 783e24 b46b22 46663c 257870 28587a 423c84 744898 376288 36343b',
  fabric:
    'fff6de ffb51d e88828 de583a c73d51 ef809e f3adcb b88cdf 7358a8 464170 36576a 438ad0 93cff1 2aa8b3 336858 9bbb39 596735 a87650 724637 3a313b',
  lips: 'a43d25 bb5545 d86467 e88d78 b34b65 953b49 c17250 6c3333',
};
for (const key in palettes) palettes[key] = palettes[key].split(' ').map((value) => '#' + value);

export const groups = {
  捏脸: ['face', 'eyes', 'brows', 'nose', 'mouth', 'cheek', 'ears', 'body'],
  头发: ['hair', 'bang', 'clip'],
  穿搭: ['top', 'coat', 'bottom', 'socks', 'shoes'],
  配饰: ['hat', 'glasses', 'neck', 'earring', 'bag', 'hand'],
  收集: ['pin', 'charm'],
};
export const slots = {};
function slot(id, title, names, start = 0, tint = 0, palette = 'fabric', free = Infinity) {
  slots[id] = { id, title, options: names.split(' '), start, tint, colors: palettes[palette], free };
}
slot(
  'face',
  '脸型',
  '苹果脸 鹅蛋脸 小圆脸 瓜子脸 肉肉脸 方圆脸 小梨脸 长圆脸 心形脸 小包子 菱角脸 水滴脸',
  0,
  1,
  'skin',
);
slot(
  'eyes',
  '眼睛',
  '星光眼 杏仁眼 小鹿眼 月牙笑 圆豆眼 眯眯眼 亮晶晶 小猫眼 水滴眼 弯弯眼 好奇眼 困困眼 俏皮眨眼 惊喜眼 葡萄眼 飞燕眼 卧蚕眼 泪光眼 爱心眼 自信眨眼',
  0,
  1,
  'iris',
);
slot(
  'brows',
  '眉毛',
  '小弯眉 平直眉 上扬眉 八字眉 弯月眉 浓眉 眉尾挑 短豆眉 疑问眉 英气眉 柔柳眉 山峰眉 软八眉 元气眉',
  0,
  1,
  'hair',
);
slot('nose', '鼻子', '小纽扣 圆鼻头 小翘鼻 软三角 小巧鼻 蒜头鼻 秀气鼻 小熊鼻 直鼻 小圆翘鼻', 0, 0, null);
slot(
  'mouth',
  '嘴巴',
  '浅浅笑 开怀笑 小酒窝 抿嘴笑 惊叹 淘气笑 小猫嘴 咧嘴笑 吹口哨 小虎牙 嘟嘟嘴 小梨涡 露齿笑 小得意 认真脸 轻轻笑 小兔牙 惊喜笑',
  0,
  0,
  'lips',
);
slot(
  'cheek',
  '脸饰',
  '无 小雀斑 晚霞 红脸蛋 星星 贴心花 小胡须 运动条 小爱心 小月亮 晴天点点 小闪电 小彩虹 小雏菊 桃花瓣 星座',
  1,
  18,
);
slot('ears', '耳朵', '小圆耳 招风耳 精灵耳 贴耳 小福耳', 0, 0, null);
slot('body', '身形', '标准 小不点 高个子 圆滚滚', 0, 0, null);
slot(
  'hair',
  '发型',
  '蓬松短发 圆圆波波 齐肩发 长直发 双马尾 高马尾 双丸子 花苞头 卷卷头 短寸头 侧马尾 麻花辫 双卷发 爆炸头 低双辫 狼尾发 精灵短发 半扎发 双团子 高双辫 长卷发 鸡冠头 低丸子 光头',
  1,
  2,
  'hair',
);
slot('bang', '刘海', '露额 侧分碎发 齐刘海 弯月 中分 小卷毛 空气感 斜刘海 锯齿刘海 桃心刘海', 1, 0, null);
slot('clip', '发饰', '无 新芽 发夹 小花 蝴蝶结 双星 太阳 樱桃 小雏菊 爱心 彩珠 云朵', 1, 15, 'fabric', 6);
slot(
  'top',
  '上衣',
  '素色短袖 海魂衫 背心 拼色袖 学院衫 运动背心 水手衫 小熊短袖 爱心上衣 星星球衣 棋盘格 太阳花 笑脸衫 山峰 波点衫 彩虹条纹 闪电 荷包衫 吊带裤上衣 领结衬衣',
  1,
  14,
  'fabric',
  12,
);
slot(
  'coat',
  '外套',
  '无 花朵开衫 小狐雨衣 棒球服 连帽衫 牛仔夹克 牛角扣 羊羔绒 风衣 运动夹克 熊耳披风 棒针毛衣 学院西装 轻羽绒 口袋工装 兔耳外套',
  2,
  1,
  'fabric',
  5,
);
slot(
  'bottom',
  '下装',
  '卷边短裤 牛仔长裤 百褶裙 背带短裤 泡泡裤 运动短裤 小花裙 短裙 工装长裤 灯笼裤 层层裙 阔腿裤 星星裙 长裙 短裤裙 侧条长裤',
  0,
  10,
  'fabric',
  9,
);
slot('socks', '袜子', '短袜 罗纹袜 条纹袜 中筒袜 长筒袜 双色袜 撞色边 泡泡袜 运动袜 蝴蝶结袜', 1, 0, 'fabric', 6);
slot(
  'shoes',
  '鞋子',
  '帆布鞋 运动鞋 小皮鞋 短靴 雨靴 毛绒鞋 绑带鞋 高帮鞋 小熊鞋 厚底鞋 蝴蝶结鞋 星星鞋',
  1,
  0,
  'fabric',
  6,
);
slot(
  'hat',
  '帽子',
  '无 棒球帽 贝雷帽 渔夫帽 毛线帽 猫耳 兔耳 花环 小熊帽 侦探帽 草帽 王冠 小鹿角 巫师帽 小厨师 恐龙帽 蘑菇圆帽 圣诞帽 护目镜 水手帽',
  0,
  14,
  'fabric',
  5,
);
slot(
  'glasses',
  '眼镜',
  '无 圆眼镜 方框镜 椭圆镜 墨镜 大圆框 半框镜 猫眼镜 双梁镜 爱心镜 星星镜 运动镜',
  0,
  8,
  'fabric',
  5,
);
slot(
  'neck',
  '颈饰',
  '无 蝴蝶结 小方巾 针织围巾 耳机 水手领 铃铛 星项链 爱心链 领带 花环 小披肩',
  0,
  3,
  'fabric',
  5,
);
slot('earring', '耳饰', '无 珍珠 星坠 小花 双珠 爱心 金环 水滴', 0, 1, 'fabric', 4);
slot(
  'bag',
  '背包',
  '无 书包 旅行包 小熊包 兔子包 探险包 双翼 蝴蝶翅膀 火箭背囊 小挎包 星星包 小蜜蜂',
  0,
  2,
  'fabric',
  4,
);
slot(
  'hand',
  '手持',
  '无 气球 小花 星星棒 爱心棒 风车 小熊玩偶 雨伞 棒棒糖 魔法杖 冰淇淋 小旗帜',
  0,
  5,
  'fabric',
  4,
);

// Each theme has its own sculpt. Each garment uses a separate attachment and silhouette.
export const themes = {
  动物: '奶猫 柯基 小兔 熊猫 小狐 小虎 小鹿 考拉 小鸡 青蛙 小猪 企鹅',
  自然: '雏菊 向日葵 樱花 四叶草 郁金香 仙人掌 松树 蘑菇 云朵 彩虹 雪花 太阳',
  美食: '苹果 草莓 蜜桃 樱桃 西瓜 柠檬 牛油果 胡萝卜 甜甜圈 荷包蛋 糖果 蛋糕',
  探险: '火箭 土星 飞碟 星月 小船 鲸鱼 章鱼 小鱼 蝴蝶 蜜蜂 瓢虫 风筝',
  海洋: '海豚 海龟 水母 螃蟹 贝壳 海马 海星 河豚 鲨鱼鳍 海豹 珊瑚 小丑鱼',
  乐园: '足球 篮球 网球 球拍 相机 画板 小汽车 积木 铅笔 小鼓 音符 木马',
  童话: '城堡 宝石 王冠 魔法帽 幽灵 骑士 小龙 魔药 信封 宝箱 独角兽 魔法书',
};
const cuts = {
  coat: [3, 1, 5, 4, 8, 9, 6, 11, 13, 12, 14, 7],
  neck: [6],
  earring: [1],
  hand: [3],
  clip: [0],
  top: [0, 3, 4, 17, 6, 2, 1, 0, 19, 3, 5, 4],
  bottom: [7, 2, 13, 14, 10],
  hat: [2, 1, 3, 4, 10, 19],
  bag: [1, 2, 5, 9],
  shoes: [0, 1, 3, 7, 2],
};
export function cut(key, id) {
  const i = id - slots[key].base;
  return i >= 0 ? cuts[key][i % cuts[key].length] : id;
}

const motifs = Object.values(themes).flatMap((names) => names.split(' '));
for (const [id, noun] of Object.entries({
  top: '衫',
  clip: '夹',
  bag: '包',
  neck: '链',
  hat: '帽',
  shoes: '鞋',
  hand: '棒',
  bottom: '裙',
  earring: '坠',
  coat: '外套',
})) {
  const s = slots[id];
  s.base = s.options.length;
  s.options.push(
    ...motifs.map((name, i) => {
      const style = cut(id, s.base + i);
      if (id === 'coat') return name + s.options[style];
      if (id === 'bag' && style === 9) return name + '挎包';
      if (id === 'shoes') return name + s.options[style];
      return name + noun;
    }),
  );
}
export const clothing = {};
for (const { id, options, free, title } of Object.values(slots)) {
  options.forEach((name, i) => {
    if (i < free || (slots[id].base && i >= slots[id].base && (i - slots[id].base) % 3 === 0)) return;
    const key = 'avatar-' + id + '-' + i;
    const price = [100, 120, 160, 180, 220, 240, 280, 320][(i - free) % 8];
    clothing[key] = { id: key, name: title + ' · ' + name, price, previousPrice: price, legacyPrice: price };
  });
}
export function canDye(key, i) {
  return !!slots[key]?.colors && slots[key].options[i] !== '无' && !(key === 'hair' && i === 23);
}
export const itemFor = (slot, i) => Number.isInteger(i) && clothing['avatar-' + slot + '-' + i];
export const adjustments = {
  eyes: { eyeSize: '大小', eyeGap: '间距', eyeY: '高低' },
  brows: { browY: '高低' },
  mouth: { mouthSize: '大小', mouthY: '高低' },
  nose: { noseSize: '大小' },
  face: { width: '脸宽' },
};
export function look(value, owned) {
  const result = {};
  for (const { id, options, start, tint, colors } of Object.values(slots)) {
    const i = value?.[id],
      c = value?.[id + 'Color'],
      item = itemFor(id, i);
    result[id] = Number.isInteger(i) && options[i] && (!item || !owned || owned.has(item.id)) ? i : start;
    if (colors) result[id + 'Color'] = Number.isInteger(c) && colors[c] ? c : tint;
  }
  for (const group of Object.values(adjustments))
    for (const k of Object.keys(group)) {
      const n = value?.[k];
      result[k] = Number.isInteger(n) && Math.abs(n) <= 5 ? n : 0;
    }
  if (suitFor(value?.suit)) result.suit = value.suit;
  return result;
}
export function basket(avatar, owned) {
  return Object.keys(slots)
    .map((key) => itemFor(key, avatar[key]))
    .filter((item) => item && !owned.has(item.id));
}

export const pins = [
  'digimon',
  'luo',
  'bluey',
  'peppa',
  'pokemon',
  'pony',
  'superwings',
  'bangbang',
  'teenieping',
  'myths',
];
export const sheets = {
  pin: { src: './assets/pins.webp', cols: 5 },
  charm: { src: './assets/dino/portraits.webp', cols: 4 },
};

// A swatch is a coordinated outfit (shell, contrasting panels, trim). The
// index in a save is local to the design. Denim, knitwear and outdoor gear
// each have their own set of dyes and matching finishes.
const dyes = {
  denim:
    '547ba3 334f69 81a4c1 26394b b3cccf e5d5b8 796855 6c7d72 44444c 9499a4 2f657b 56655e 685e72 b3af97 836455 b2775d 67799a 315096 868e91 2b333a',
  trail:
    'ffb51d 237570 f07863 b79bc7 e8d5b3 777f42 d74d32 345479 97c7da 713b3d 546043 7b5637 1d5963 c68b40 253642 85ada1 e09796 8b799d b24d6e f7e9d2',
  knit: 'e9938d f1d7b3 9aa965 975446 92b9bd c7abc9 ae7651 714466 ecbd5a 506f65 f3eee4 9a8b7b c95357 abbdcd 364663 8d948f f2b7c9 565040 a797ca 5f2c32',
  varsity:
    '253b5c 9c293c 135b43 df7a31 443a69 274d9c efc55b f3e3d2 2d3436 539fb4 86434a d45b37 7f90a8 883f2d 7ba498 9c6293 405b69 c67992 79704d b8936a',
  garden:
    'fff1d6 efb6c2 a7c9dd 8eaf7e fac476 c1a3dd e6846c 659991 47745e a63249 d9b887 a990a3 c39160 f2d69b 9c5370 5878a1 eda78a 94c9bf 775345 3f4466',
  leather:
    'a4592d 5d3123 353033 773132 c58946 254445 38475c 7c7453 834f37 dbbc91 e7dbc8 735c51 a34134 ba8876 434b40 835965 697378 5a3a53 774321 373024',
  sport:
    'e8563e 1e7299 f6c344 12917a ff9060 363856 569ccd 7b79ba 30999d e8e1d2 cb4275 698732 212632 d9a3d0 647c8b 80bad5 4a3967 547d4f 832e4a 255f73',
  sea: '336858 243960 b43a34 236088 376577 53364e 1d8c91 435647 363438 e57b5e 6980b4 61866a b88e50 7f5036 8b9cb6 d58c97 ccb598 4e6f91 b6a9cc 983548',
  candy:
    'a3b633 f39899 f5c447 3a9b95 8f78be 83bddf ec6549 895640 b8a2cd f8e4bc f392be 85be87 32608a c49853 913f66 a36071 37445e ec823a 87559b c53939',
};
for (const k in dyes) dyes[k] = dyes[k].split(' ').map((c) => '#' + c);
const schemes = {
  coat: [
    '',
    'knit0',
    'trail0',
    'varsity0',
    'sport6',
    'denim0',
    'trail5',
    'knita',
    'trail4',
    'sport0',
    'garden9',
    'knit4',
    'varsity4',
    'denim2',
    'traila',
    'garden5',
  ],
  top: [
    'garden0',
    'sea0',
    'sport3',
    'varsity7',
    'garden2',
    'sport1',
    'sea1',
    'knit1',
    'garden1',
    'varsity1',
    'sea8',
    'garden3',
    'sport2',
    'trail7',
    'garden6',
    'garden0',
    'sport5',
    'denim5',
    'denim0',
    'garden2',
  ],
  bottom: [
    'denim1',
    'denim0',
    'varsity0',
    'denim2',
    'garden4',
    'sport0',
    'garden1',
    'knit5',
    'trail5',
    'knit6',
    'garden5',
    'denim5',
    'varsity4',
    'garden8',
    'garden6',
    'sport1',
  ],
  hat: [
    '',
    'varsity1',
    'knit3',
    'trail0',
    'knit4',
    'leather1',
    'garden0',
    'garden1',
    'leather0',
    'denim1',
    'knit1',
    'candy2',
    'leather4',
    'varsity4',
    'knita',
    'sport3',
    'sport0',
    'varsity1',
    'sport5',
    'sea1',
  ],
  socks: ['garden0', 'knita', 'sea1', 'garden2', 'varsity0', 'garden3', 'sport0', 'knit5', 'sport9', 'garden1'],
  shoes: [
    'varsity1',
    'garden0',
    'leather1',
    'leather0',
    'trail0',
    'knit1',
    'garden5',
    'varsity0',
    'leather4',
    'sport8',
    'garden1',
    'sport6',
  ],
  bag: [
    '',
    'leather0',
    'trail5',
    'leather4',
    'garden1',
    'trail0',
    'garden0',
    'garden5',
    'sport6',
    'leather3',
    'varsity4',
    'candy2',
  ],
  neck: [
    '',
    'varsity1',
    'garden3',
    'knit0',
    'sport1',
    'sea1',
    'candy2',
    'candy4',
    'garden9',
    'varsity0',
    'garden1',
    'knit3',
  ],
};
const motifSets = [
  'garden2',
  'trail0',
  'garden1',
  'varsity0',
  'trail5',
  'sport1',
  'knit6',
  'garden5',
  'sea0',
  'knit1',
  'garden7',
  'denim2',
  'garden8',
  'varsity0',
  'garden1',
  'trail4',
  'garden2',
  'knit0',
  'knit1',
  'garden3',
  'sport6',
  'garden0',
  'sea1',
  'trail8',
  'garden0',
  'garden3',
  'knit4',
  'garden1',
  'garden2',
  'sea0',
  'knit1',
  'trail7',
  'garden5',
  'sport2',
  'garden7',
  'knit3',
  'varsity0',
  'garden5',
  'sport3',
  'varsity4',
  'sea2',
  'knit1',
  'sea1',
  'sport6',
  'garden1',
  'trail5',
  'garden3',
  'sport2',
  'sea1',
  'trail3',
  'garden5',
  'sport9',
  'garden1',
  'sea3',
  'sea6',
  'denim2',
  'sport8',
  'knit4',
  'sea4',
  'varsity0',
  'varsity2',
  'varsity0',
  'sport3',
  'sport2',
  'garden4',
  'garden0',
  'sport6',
  'knit3',
  'trail5',
  'varsity1',
  'knit7',
  'denim0',
  'garden2',
  'sea5',
  'varsity1',
  'knit5',
  'sport7',
  'varsity6',
  'trail4',
  'garden8',
  'denim5',
  'sea1',
  'garden1',
  'knit9',
];
const families = { clip: 'candy', earring: 'garden', glasses: 'leather', hand: 'candy' };
const ivory = '#fff1d7',
  navy = '#263754',
  russet = '#a7482e',
  honey = '#f6bc46';
export function swatch(key, id, tint) {
  const slot = slots[key];
  if (slot.free === Infinity) return { main: slot.colors[tint] };
  const motif = id - slot.base;
  const code = schemes[key]?.[id] || motifSets[motif];
  const family = code ? code.slice(0, -1) : families[key] || 'candy';
  const start = code ? parseInt(code.at(-1), 20) : key === 'clip' && id === 1 ? 0 : id;
  const index = (start + tint - slot.tint + 20) % 20;
  const main = dyes[family][index];
  const bright =
    parseInt(main.slice(1, 3), 16) + 2 * parseInt(main.slice(3, 5), 16) + parseInt(main.slice(5), 16) > 690;
  let contrast = bright ? navy : ivory,
    accent = honey;
  switch (family) {
    case 'denim':
      contrast = ['#adc5d1', '#8ca4af', '#cfdbd6', '#7b94ad'][index % 4];
      accent = '#d69853';
      break;
    case 'trail':
      contrast = [ivory, '#fdcf72', '#ffdfb1', '#faf0e2', '#935438', '#dec393'][index % 6];
      accent = ['#bc5d25', '#693b2e', navy][index % 3];
      break;
    case 'varsity':
      contrast = bright ? navy : ivory;
      accent = [russet, honey, '#d39857'][index % 3];
      break;
    case 'knit':
      contrast = ['#fce1c2', '#a85a4c', '#e6d2a9', '#edbd74', '#30506a', '#744f85'][index % 6];
      accent = bright ? '#79513e' : '#f3cd91';
      break;
    case 'leather':
      contrast = bright ? '#75442f' : '#e3ae70';
      accent = '#d29a45';
      break;
    case 'sea':
      contrast = ivory;
      accent = russet;
      break;
    case 'garden':
      contrast = ['#ef7824', '#ad425c', '#426992', '#f6d490', '#598879', '#fff0d8'][index % 6];
      accent = bright ? '#735235' : ivory;
      break;
    case 'sport':
      contrast = ['#fbe5b7', '#f38b38', navy, '#fbe072', '#f5f0e8', '#8dd0c5'][index % 6];
      accent = bright ? '#178b89' : ivory;
      break;
  }
  return { main, contrast, accent, family };
}

// Only clothing changes with a set. Keep the child's face, hair and earned badges.
export const sets = [
  ['雨天探险', { top: 1, coat: 2, bottom: 0, socks: 1, shoes: 4, bag: 1 }],
  ['海边假日', { top: 1, bottom: 0, hat: 10, shoes: 1, bag: 9 }],
  ['棒球小将', { top: 5, coat: 3, bottom: 5, hat: 1, socks: 8, shoes: 7 }],
  ['花园午茶', { top: 0, coat: 1, bottom: 6, hat: 7, shoes: 10, hand: 2 }],
  ['森林队长', { top: 17, coat: 14, bottom: 8, hat: 3, shoes: 3, bag: 2 }],
  ['星空魔法师', { top: 9, bottom: 12, hat: 13, shoes: 11, hand: 9, neck: 7 }],
  ['冬日滑雪', { top: 3, coat: 13, bottom: 1, hat: 4, neck: 3, shoes: 3 }],
  ['学院时光', { top: 4, coat: 12, bottom: 2, socks: 4, bag: 1, shoes: 2 }],
  ['湖畔写生', { top: 14, coat: 5, bottom: 11, hat: 2, bag: 9, shoes: 0 }],
  ['草莓甜心', { top: 0, coat: 15, bottom: 10, earring: 5, hand: 8, shoes: 10 }],
  ['草地野餐', { top: 7, bottom: 3, hat: 8, shoes: 8, hand: 6 }],
  ['绿野骑行', { top: 16, coat: 9, bottom: 15, hat: 1, shoes: 9, neck: 4 }],
];
export const wardrobeParts = [...groups.穿搭, ...groups.配饰];
export function dressSet(current, styles) {
  const result = { ...current };
  delete result.suit;
  for (const key of wardrobeParts) {
    result[key] = styles[key] ?? 0;
    result[key + 'Color'] = styles[key + 'Color'] ?? slots[key].tint;
  }
  return result;
}
