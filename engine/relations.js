// 酒镇 demo2 · 关系暖度系统（数值化纽带）
// 设计：
// 1. 每对角色一条关系记录：warmth(-100~100) + 等级词 + 最近变化
// 2. 每日积累来源（夜间管线跑）：同场互动（dialog +2 / 其他 +1，每对每日上限 +4）、
//    剧本 relation 剧变（±10~12，负面词检测）
// 3. 暖度是"纽带的数据来源"：官方观测看它选今日看点，用户看到的是关系面板的数值成长
// 4. 初始底色来自角色档案的关系描述（replay residents[].relations）——数值是增量，底色是设定

import { rngFrom } from './rng.js';

const LEVELS = [
  [60, '莫逆'], [30, '熟络'], [10, '相熟'], [-10, '点头之交'], [-30, '有隙'], [-101, '嫌隙'],
];

export function levelOf(warmth) {
  for (const [min, label] of LEVELS) if (warmth >= min) return label;
  return '点头之交';
}

const pairKey = (a, b) => [a, b].sort().join('|');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// 首日初始化：从角色档案的关系描述建底色
export function initRelations(residents) {
  const rels = {};
  const byId = Object.fromEntries(residents.map((r) => [r.id, r]));
  for (const r of residents) {
    for (const x of r.relations || []) {
      const key = pairKey(r.id, x.with);
      if (rels[key] || !byId[r.id] || !byId[x.with]) continue;
      rels[key] = {
        a: [r.id, x.with].sort()[0],
        b: [r.id, x.with].sort()[1],
        aName: byId[[r.id, x.with].sort()[0]]?.name || r.id,
        bName: byId[[r.id, x.with].sort()[1]]?.name || x.with,
        warmth: 0,
        base: x.desc || '',
        level: '点头之交',
        lastChange: null,
        lastChangeDay: null,
      };
    }
  }
  return rels;
}

// 每夜推进：扫描当日场景，同场积累 + 剧变跳变。返回变化摘要（供观测）
export function updateRelations(relations, dayData, day, seed = '') {
  if (!relations || !Object.keys(relations).length) return [];
  const rng = rngFrom(`${seed}-rel-${day}`);
  const scenes = (dayData.phases || []).flatMap((p) => p.scenes.map((s) => ({ ...s, _phase: p.id })));
  const byId = Object.fromEntries((dayData.residents || []).map((r) => [r.id, r]));
  const gains = new Map();
  const changeTexts = new Map();
  const NEG = /翻脸|决裂|交恶|闹掰|撕破/;

  for (const scene of scenes) {
    const present = presentIds(scene).filter((id) => byId[id]);
    for (let i = 0; i < present.length; i++) {
      for (let j = i + 1; j < present.length; j++) {
        const key = pairKey(present[i], present[j]);
        gains.set(key, (gains.get(key) || 0) + (scene.type === 'dialog' ? 2 : 1));
      }
    }
    for (const c of scene.changes || []) {
      if (c.kind !== 'relation' || !c.who || !c.target) continue;
      const key = pairKey(c.who, c.target);
      const text = c.text || `${c.from || ''}→${c.to || ''}`;
      const delta = NEG.test(text) ? -12 : 10;
      gains.set(key, (gains.get(key) || 0) + delta);
      changeTexts.set(key, text);
    }
  }

  const summary = [];
  for (const [key, g] of gains) {
    const rel = relations[key];
    if (!rel) continue;
    const before = rel.warmth;
    rel.warmth = clamp(rel.warmth + Math.min(g, 4), -100, 100); // 每对每日正向上限 +4
    if (rel.warmth === before) continue;
    rel.level = levelOf(rel.warmth);
    rel.lastChangeDay = day;
    rel.lastChange = changeTexts.get(key) || `第 ${day} 天同场，走近了一点`;
    summary.push({ pair: key, a: rel.aName, b: rel.bName, from: before, to: rel.warmth, level: rel.level });
  }
  return summary;
}

function presentIds(scene) {
  const set = new Set();
  if (scene.who) set.add(scene.who);
  if (scene.present) (Array.isArray(scene.present) ? scene.present : [scene.present]).forEach((p) => set.add(p));
  for (const l of scene.lines || []) if (l.who) set.add(l.who);
  for (const c of scene.changes || []) { if (c.who) set.add(c.who); if (c.target) set.add(c.target); }
  set.delete('town');
  return [...set];
}
