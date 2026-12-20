// 酒镇 demo2 · 受限视角（你只能看到你的角色所见、所听、所说）
// 三层信息模型：
//   亲历 live   —— 角色在场（原话，带现场细节）
//   传闻 rumor —— 别人转述给角色听的（带来源，会失真）
//   未知 unseen —— 角色没接触过的（完全不可见，只报数量）
// 镇报 vs 受限记录对不上的地方，就是信息差戏剧。

import { hashSeed, mulberry32 } from './rng.js';

// 判定一场场景里"谁在场"：
// 场景主语 + 所有对白说话人 + 关系/状态变化的当事人 + 显式 present 字段
export function presentOf(scene) {
  const set = new Set();
  if (scene.present) (Array.isArray(scene.present) ? scene.present : [scene.present]).forEach((p) => set.add(p));
  if (scene.who) set.add(scene.who);
  for (const l of scene.lines || []) if (l.who) set.add(l.who);
  for (const c of scene.changes || []) {
    if (c.who) set.add(c.who);
    if (c.target) set.add(c.target);
  }
  set.delete('town'); // 全镇不算具体在场者
  return [...set];
}

// 转述失真度：来源角色的性格决定 TA 转述时怎么变形
// luo 添油加醋 / su 数据夸大网感 / gu 精确但冷 / chen 酒谚化短句 / bai 含糊犹豫 / 其他 平实
const DISTORT_STYLES = {
  luo: { label: '添油加醋', num: 'inflate' },
  su: { label: '数据夸大', num: 'inflate2' },
  gu: { label: '精确转述', num: 'keep' },
  chen: { label: '酒谚化短句', num: 'keep' },
  bai: { label: '含糊其辞', num: 'round' },
  you: { label: '平实转述', num: 'keep' },
};

function transformNum(text, mode) {
  return text.replace(/\d+/g, (d) => {
    const n = Number(d);
    if (mode === 'keep' || n === 0) return d;
    if (mode === 'inflate') return String(Math.round(n * 1.5));
    if (mode === 'inflate2') return String(Math.round(n * 2));
    if (mode === 'round') return String(Math.round(n / 10) * 10 || n);
    return d;
  });
}

// 转述模板：来源角色用自己的说话方式复述一件事
const RETELL = {
  luo: (t, r) => `我在三两居听人摆的——${t}。信不信由你，反正${r ? r.name : '那人'}亲口说的。真是 MSG，这话要掺水，我就把招牌倒挂起。`,
  su: (t) => `家人们谁懂啊！！刚听说的：${t}。信息量自己品，我先说一句：这瓜保熟。`,
  gu: (t) => `根据现场了解：${t}。以上是转述，细节容我核实——但来源是可靠的。`,
  chen: (t) => `听说了。${t}。酒香不香，闻一下就知道；事真不真，搁两天就知道。`,
  bai: (t) => `那个……好像是${t}？我也不太确定，我也是听别的同学说的。大概，应该，是这样。`,
  you: (t) => `听说：${t}。`,
};

// 生成一条传闻：scene 由 fromResident 转述给"你"
export function makeRumor(scene, fromResident, rng, residents = []) {
  const style = DISTORT_STYLES[fromResident?.id] || DISTORT_STYLES.you;
  const raw = scene.text
    || (scene.lines || []).map((l) => `${nameOf(l.who, residents)}说：${l.line}`).join(' ')
    || `老街那边有动静（${scene.id}）`;
  const transformed = transformNum(raw, style.num);
  const retell = (RETELL[fromResident?.id] || RETELL.you)(transformed, fromResident);
  return {
    refScene: scene.id,
    phase: scene._phase || scene.phase || '',
    from: fromResident?.id || 'someone',
    fromName: fromResident?.name || '镇上人',
    distortion: style.label,
    text: retell,
  };
}

function nameOf(id, residents) {
  if (id === 'you') return '你';
  return residents.find((r) => r.id === id)?.name || (id === 'town' ? '全镇' : id || '有人');
}

// 为一场你没在场的场景挑转述人：
// 优先选在场者里与你角色有关系的人，否则选在场者里的老熟人，兜底随机
function pickRelayer(scene, residents, meRels, rng) {
  const present = presentOf(scene).filter((p) => p !== 'you' && residents.some((r) => r.id === p));
  if (!present.length) return null;
  const related = present.filter((p) => meRels.some((x) => x.with === p));
  const pool = related.length ? related : present;
  return residents.find((r) => r.id === pool[Math.floor(rng() * pool.length)]) || null;
}

// 主入口：把一天的场景切成 亲历 / 传闻 / 未知
// scenes: 当日全部场景；meId 固定 'you'
export function splitByPerspective(scenes, residents, { meId = 'you', daySeed = '' } = {}) {
  const me = residents.find((r) => r.id === meId) || { id: meId, name: '你', relations: [] };
  const meRels = me.relations || [];
  const rng = mulberry32(hashSeed(daySeed));
  const live = [];
  const rumor = [];
  let unseen = 0;

  for (const scene of scenes) {
    const present = presentOf(scene);
    if (present.includes(meId)) {
      live.push({ ...scene, witness: 'live' });
      continue;
    }
    const relayer = pickRelayer(scene, residents, meRels, rng);
    if (relayer) {
      rumor.push(makeRumor(scene, relayer, rng, residents));
    } else {
      unseen += 1;
    }
  }
  return { live, rumor, unseen, total: scenes.length };
}

// 一天结束时未曝光信息的"回放摘要"标题（隔天可用）
export function digestHeadline(unseen, total) {
  if (!total) return '';
  if (unseen === 0) return '这一天，镇上的事没躲过你的眼睛。';
  return `这一天有 ${unseen} 场动静，发生在你不在场的地方——TA 们的事，TA 们自己知道。`;
}
