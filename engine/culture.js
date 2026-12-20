// 南昌米酒与江西酒文化：引擎、镇报和学堂共用同一份有来源的知识。
import { CULTURE_TOPICS, CRAFT_STEPS, SOURCES } from '../public/js/knowledge.js';
import { pick } from './rng.js';
export const FENGWU_CATS = { soil: '地方', history: '记忆', craft: '工艺', custom: '生活' };
export const CRAFT_FACTS = CRAFT_STEPS.map((s, i) => ({
  id: `craft-${String(i + 1).padStart(2, '0')}`, stage: s.name, name: s.name, fact: s.text,
  drama: `白露在作业本上记下“${s.name}”，准备找陈守酿核对先后关系。`,
  roles: ['chen', 'bai', 'gu'], checked: true, sourceIds: s.sourceIds,
}));
// 叙事日程，不宣称为当地固定节庆或统一酿造季节。
export const CRAFT_CALENDAR = [
  { id: 'cal-rice', solar: '小镇开放日', stage: '浸米', name: '米酒作坊开放日', lore: '镇民筹备一次从米到坛的工艺展示。', event: '白露负责工序牌，陈守酿讲器具，苏小满负责记录。', fictional: true },
];
export const FENGWU = CULTURE_TOPICS.map(t => ({
  id: `fw-${t.id}`, cat: t.id === 'nantai' ? 'craft' : 'soil', title: t.title,
  body: t.paragraphs[0], hook: t.takeaway, carriers: ['chen', 'bai', 'gu'],
  signName: '新米入甑', checked: true, sourceIds: t.sourceIds,
}));
export const WINE_CUSTOMS = [
  { id: 'wc-open', name: '作坊相聚', custom: '豫章酒镇的虚构开放日，镇民以茶水和米酒文化故事迎接来客。', seed: '苏小满请大家各带一件老器具来讲故事。', fictional: true, checked: false },
];
export function fengwuByCat(cat) { return FENGWU.filter(f => f.cat === cat); }
export function pickFengwu(rng, cat) { return pick(cat ? fengwuByCat(cat) : FENGWU, rng); }
export function findCalendarBySolar(solar) { return CRAFT_CALENDAR.find(c => c.solar === solar) || null; }
export function findFengwuBySignName(name) { return FENGWU.filter(f => f.signName === name); }
export function checkedFengwu() { return FENGWU.filter(f => f.checked); }
export function cultureForDay(day) {
  const fact = CRAFT_FACTS[(Math.max(1, Number(day) || 1) - 1) % CRAFT_FACTS.length];
  return { title: `米酒学堂 · ${fact.name}`, body: fact.fact, scope: '南台米酒工艺案例', source: SOURCES[fact.sourceIds[0]], href: '#/learn' };
}
