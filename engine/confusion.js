// 酒镇 demo2 · 困惑状态机
// 设计原则（与用户对齐）：
// 1. 困惑是"心事"，不是任务栏——日记里若有若无埋一句
// 2. 犹豫期随机 1-30 天；悬置期内不天天提，隔几天冒头
// 3. 五条结局（系统不指定，但命签递得巧会催化）：
//    self 自己想通 / event 事件撞上 / other 他人点拨 / sign 命签催化 / shelved 搁置（没有答案）
//    —— 有些心事就是没有答案。到期不解的，角色不再提它，日记只留一句"后来也没个结果"。
//       未完成感比大团圆更耐读；搁置的心事还会被重新激活（下一季挖坑的入口）
// 4. 递错签不惩罚——角色把签的意象织进困惑，反而更乱（这也是故事）
// 5. 心事带类别亲和（cat）：与所递命签同类别时，催化概率大幅提升——"这张签正好说中"

import { rngFrom, pick } from './rng.js';

// 困惑素材：意象式，不给选项，不给动词指令。cat = 与命签五类的亲和（用于化学反应）
export const CONFUSION_POOL = [
  { cat: 'sky', text: '今天路过车站，站了很久' },
  { cat: 'wine', text: '酿坊的味道跟记忆里不太一样了，说不上哪里不对' },
  { cat: 'item', text: '有人喊我的全名，忽然觉得好久没人这么喊过' },
  { cat: 'proverb', text: '那句话在嘴里含了一整天，还是咽了回去' },
  { cat: 'sky', text: '半夜醒来，一时忘了自己在哪个镇上' },
  { cat: 'item', text: '想给一个人写封信，写完又撕了' },
  { cat: 'pheno', text: '镇上的狗见了我都不叫了，说不清是好事还是坏事' },
  { cat: 'item', text: '翻出一张旧照片，人脸看不清了' },
  { cat: 'proverb', text: '饭桌上大家都在说话，我插不上嘴' },
  { cat: 'wine', text: '算了一夜的账，最后算的其实是另一件事' },
  { cat: 'sky', text: '路过祠堂，忽然有点怕那道门槛' },
  { cat: 'proverb', text: '听见有人笑，总觉得是在笑我' },
  { cat: 'pheno', text: '河边那块石头少了一块，是我数过的' },
  { cat: 'sky', text: '想不起昨天中午吃了什么' },
  { cat: 'item', text: '给窗台的植物浇水，才想起来当初为什么买它' },
  { cat: 'wine', text: '梦里有人递给我一样东西，醒来忘了是什么' },
  { cat: 'proverb', text: '今天所有事都顺，顺利得让人不踏实' },
  { cat: 'sky', text: '有人在背后喊了一声，回头没有人' },
  { cat: 'item', text: '写日记的时候，笔停了很久' },
  { cat: 'pheno', text: '老地方还在，去的心思没了' },
  { cat: 'wine', text: '新鞋磨脚，可走的还是老那条路' },
  { cat: 'pheno', text: '秤比记忆里的沉，东西没变，手变了' },
];

// 悬置期里"发酵"的措辞（隔几天冒头一次）
const FERMENT_LINES = [
  '那件事还在心里搁着',
  '又想起那件没想明白的事',
  '白天没敢细想的事，晚上又找上门来',
  '心事像受潮的柴，点不着也扔不得',
  '想不通的事又冒头了，比昨天重一点',
];

// 四条收束路径的落幕句
export const RESOLUTION_LINES = {
  self: '那天想不通的事，今天忽然就不想了——不算想通，只是不重要了。',
  event: '后来镇上出了那件事，之前的结自己就散了。',
  other: '有人一句话，把我憋了很久的东西说破了。是谁说的，先不说。',
  sign: '那张签上的话，像是替我把窗户纸捅破了。',
};

// 第五条：搁置——没有答案，放下不是解决
export const SHELVED_NOTE = '那天的事，后来也没个结果。不是忘了，是搁下了——镇上的日子照旧。';

export function newConfusion(residentId, day, rng) {
  const entry = pick(CONFUSION_POOL, rng); // 文本与类别天然相合（化学反应用 cat）
  return {
    id: `c-${residentId}-${day}-${Math.floor(rng() * 9999)}`,
    residentId,
    text: entry.text,
    cat: entry.cat,
    seededDay: day,
    suspenseDays: 1 + Math.floor(rng() * 30), // 1-30 天犹豫期
    status: 'dormant', // dormant 悬置 / active 发酵 / resolved 落幕 / shelved 搁置（未完成）
    resolution: null, // { path, day, note }
    lastMentionDay: day,
  };
}

// 单条困惑推进一天。返回 diaryNote（当天日记里要提的一句）或 null
function tickOne(c, day, ctx) {
  if (c.status === 'resolved' || c.status === 'shelved') return null;
  const elapsed = day - c.seededDay;

  // 到达犹豫期上限：六成自己放下，四成搁置——没有答案也是一种答案
  if (elapsed >= c.suspenseDays) {
    if (ctx.rng() < 0.4) {
      c.status = 'shelved';
      c.resolution = { path: 'shelved', day, note: SHELVED_NOTE };
      return { op: 'shelve', text: c.text, line: SHELVED_NOTE, path: 'shelved' };
    }
    c.status = 'resolved';
    c.resolution = { path: 'self', day, note: RESOLUTION_LINES.self };
    return { op: 'resolve', text: c.text, line: RESOLUTION_LINES.self, path: 'self' };
  }

  // 命签催化：用户在悬置期内递过签 → 高概率以 sign 路径解开
  // 类别相合（签说中心事）→ 概率大幅提升：化学反应的第三重
  if (ctx.deliveredSignDay != null && day > ctx.deliveredSignDay && elapsed >= Math.min(2, c.suspenseDays)) {
    const p = ctx.deliveredSignCat && ctx.deliveredSignCat === c.cat ? 0.9 : 0.65;
    if (ctx.rng() < p) {
      c.status = 'resolved';
      c.resolution = { path: 'sign', day, note: RESOLUTION_LINES.sign };
      return { op: 'resolve', text: c.text, line: RESOLUTION_LINES.sign, path: 'sign' };
    }
  }

  // 悬置期内的日常：dormant → active → 随机一天以其他路径解开
  if (c.status === 'dormant' && elapsed >= Math.ceil(c.suspenseDays / 3)) c.status = 'active';
  const mentionGap = c.status === 'active' ? 2 : 4; // 发酵期提得更勤
  if (day - c.lastMentionDay >= mentionGap && ctx.rng() < 0.5) {
    // 有一定概率今天直接解开（event / other / self）
    if (ctx.rng() < 0.25) {
      const path = pick(['event', 'other', 'self'], ctx.rng);
      c.status = 'resolved';
      c.resolution = { path, day, note: RESOLUTION_LINES[path] };
      return { op: 'resolve', text: c.text, line: RESOLUTION_LINES[path], path };
    }
    c.lastMentionDay = day;
    return { op: 'ferment', text: c.text, line: pick(FERMENT_LINES, ctx.rng) };
  }
  return null;
}

// 推进全镇困惑一天。confusions 会地修改；返回日记注记列表
export function tickConfusions(confusions, day, { deliveredSignDay = null, deliveredSignCat = null, seed = '' } = {}) {
  const rng = rngFrom(`${seed}-conf-${day}`);
  const notes = [];
  for (const c of confusions) {
    const note = tickOne(c, day, { rng, deliveredSignDay, deliveredSignCat });
    if (note) notes.push({ confusionId: c.id, residentId: c.residentId, ...note });
  }
  return notes;
}

// 夜间播新种：主角有概率生出新困惑（同时最多 2 条未解，避免心事堆积成任务栏）
export function seedTonight(confusions, residentId, day, { seed = '', chance = 0.55 } = {}) {
  const rng = rngFrom(`${seed}-seed-${day}`);
  const open = confusions.filter((c) => c.residentId === residentId && (c.status === 'dormant' || c.status === 'active'));
  if (open.length >= 2) return null;
  if (rng() > chance) return null;
  const c = newConfusion(residentId, day, rng);
  confusions.push(c);
  return { op: 'seed', confusionId: c.id, text: c.text, suspenseDays: c.suspenseDays };
}

// 重新激活：小概率把一件搁置的心事翻回来（犹豫期缩短）——下一季挖坑的入口
export function maybeReactivate(confusions, day, { seed = '', chance = 0.12 } = {}) {
  const shelved = confusions.filter((c) => c.status === 'shelved');
  if (!shelved.length) return null;
  const rng = rngFrom(`${seed}-reopen-${day}`);
  if (rng() > chance) return null;
  const c = shelved[Math.floor(rng() * shelved.length)];
  c.status = 'dormant';
  c.seededDay = day;
  c.suspenseDays = 3 + Math.floor(rng() * 10);
  c.lastMentionDay = day;
  return { op: 'reopen', confusionId: c.id, text: c.text };
}
