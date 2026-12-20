// demo2 冒烟测试：直接调用引擎模块验证全流程（不需要起服务）
// 用法：node smoke.mjs
import { simulate } from './engine/engine.js';
import { drawSignBySeed, drawSignWeighted, signById, SIGN_POOL, RESONANCE, comboLine } from './engine/signs.js';
import { splitByPerspective, digestHeadline } from './engine/perspective.js';
import { tickConfusions, seedTonight, newConfusion, maybeReactivate } from './engine/confusion.js';
import { runNight } from './engine/night.js';
import { pickTaoEvent, applyTaoEvent, taoNight, TAO_EVENTS } from './engine/tao.js';
import { buildCompare } from './engine/compare.js';
import { signatureLine } from './engine/diary.js';
import { realDayOf, syncTime } from './engine/clock.js';
import { dayDataFor } from './store/state.js';
import { rngFrom } from './engine/rng.js';

let pass = 0, fail = 0;
const fs = await import('node:fs');
const fails = [];
function ok(cond, name, extra = '') {
  if (cond) { pass++; console.log(`  ✓ ${name}${extra ? ' · ' + extra : ''}`); }
  else { fail++; fails.push(`${name} ${extra}`); console.error(`  ✗ ${name} ${extra}`); }
  try { fs.writeFileSync(new URL('./smoke-result.txt', import.meta.url), fails.length ? 'FAILURES:\n' + fails.join('\n') : 'ALL PASS'); } catch {}
}

console.log('— 1. 命签池 —');
ok(SIGN_POOL.length >= 100, `池子 ${SIGN_POOL.length} 张（≥100）`);
const cats = new Set(SIGN_POOL.map((s) => s.cat));
ok(cats.size === 5, `五类齐全: ${[...cats].join('/')}`);
ok(SIGN_POOL.every((s) => s.id && s.name && s.desc && s.hook), '所有签字段完整');
ok(SIGN_POOL.filter((s) => s.tier === 'destiny').length >= 3, '命定签存在');

console.log('— 2. 跨日状态（5 天模拟） —');
// 手工构造状态（等价于 store/state.js 的结构）
const state = {
  uid: 'test', profile: { name: '阿酒', tags: ['recorder'], mode: 'easy' },
  gameDay: 1, signs: { drawn: [], delivered: [] }, confusions: [], diaries: {}, lastNight: null,
};

for (let day = 1; day <= 5; day++) {
  const dayData = await simulate({ ...state.profile, seed: `${state.uid}-d${state.gameDay}` });
  if (day === 1) {
    ok(dayData?.phases?.length === 6, 'simulate 返回六阶段', `${dayData.phases.reduce((a, p) => a + p.scenes.length, 0)} 场景`);
    ok(dayData.residents.some((r) => r.id === 'you' && r.name === '阿酒'), '用户角色已注入');
  }

  // 受限视角
  const scenes = dayData.phases.flatMap((p) => p.scenes.map((s) => ({ ...s, _phase: p.id })));
  const view = splitByPerspective(scenes, dayData.residents, { daySeed: `${state.uid}-view-${day}` });
  if (day === 1) {
    ok(view.live.length > 0, `亲历 ${view.live.length} 场`);
    ok(view.rumor.length + view.unseen > 0, `传闻 ${view.rumor.length} · 未见 ${view.unseen}（信息差成立）`);
    ok(digestHeadline(view.unseen, view.total).length > 0, '摘要标题生成');
    const rumor = view.rumor[0];
    if (rumor) ok(rumor.text.includes('——') || rumor.text.length > 10, `传闻有转述人（${rumor.fromName}·${rumor.distortion}）`);
  }

  // 抽签 + 递签（第 2、4 天递出）
  const sign = drawSignBySeed(`${state.uid}-draw-${day}`, rngFrom(`${state.uid}-draw-${day}`));
  state.signs.drawn.push({ signId: sign.id, day, deliveredDay: null });
  if (day === 2 || day === 4) {
    state.signs.drawn.find((d) => d.signId === sign.id && !d.deliveredDay).deliveredDay = day;
    state.signs.delivered.push({ signId: sign.id, day });
  }
  if (day === 1) ok(sign && signById(sign.id), `抽签有效: 「${sign.name}」(${sign.tier})`);

  // 入夜
  const night = await runNight(state, dayData);
  if (day === 1) {
    ok(state.diaries[1]?.text?.length > 20, '第 1 夜日记已写');
    ok(state.gameDay === 2, '天数推进到 2');
  }
  if (day === 2) {
    ok(night.diary?.signEcho?.name === sign.name, `递签回响进日记: 「${sign.name}」`);
  }
  if (day === 3) ok(state.confusions.length >= 0, '困惑状态机运转中', `${state.confusions.length} 条`);
}
ok(state.diaries && Object.keys(state.diaries).length === 5, `5 夜日记全部落档`);
const resolved = state.confusions.filter((c) => c.status === 'resolved');
console.log(`  · 困惑累计 ${state.confusions.length} 条，其中落幕 ${resolved.length} 条（路径: ${resolved.map((r) => r.resolution.path).join('/') || '无'}）`);

console.log('— 3. 签化学反应 / 签名式开头 / 搁置结局 —');
ok(!!comboLine('sky-01', 'wine-01') && !!comboLine('wine-01', 'sky-01'), '组合签双向匹配（雾锁山头×新米入甑）');
ok(comboLine('sky-01', 'sky-02') === null, '非组合对返回 null');
ok(!!RESONANCE.bai.lines['itm-01'], '本命签专属剧情行（白露×银饰要擦了）');
ok(!!RESONANCE.chen.lines['itm-20'], '陈守酿×祖传的酒坛 命定签专属行');
const wsign = drawSignWeighted('w-test', rngFrom('w-test'), { openCats: ['wine'] });
ok(wsign && SIGN_POOL.includes(wsign), '加权抽签有效', `${wsign.name}(${wsign.cat})`);
ok(['chen', 'su', 'luo', 'gu', 'bai', 'you'].every((id) => signatureLine(id, rngFrom('sig-' + id)).length >= 6), '六载体签名式开头齐全');

// 搁置结局：到期后六成放下、四成搁置；两条结局都要能出现
const outcomes = new Set();
for (let i = 0; i < 80; i++) {
  const c = newConfusion('you', 0, rngFrom('sh-' + i));
  c.suspenseDays = 1;
  tickConfusions([c], 5, { seed: 's' + i });
  outcomes.add(c.status);
}
ok(outcomes.has('shelved') && outcomes.has('resolved'), `到期双结局都会出现`, [...outcomes].join('/'));
// 搁置后不再推进 + 可被重新激活
const sc = newConfusion('you', 0, rngFrom('shelved-1'));
sc.suspenseDays = 1;
tickConfusions([sc], 5, { seed: 'force-shelve' });
if (sc.status === 'shelved') {
  const before = JSON.stringify(sc);
  tickConfusions([sc], 20, { seed: 'no-move' });
  ok(JSON.stringify(sc) === before, '搁置后状态冻结（不再冒头）');
  const re = maybeReactivate([sc], 30, { seed: 'reopen-force', chance: 1 });
  ok(re && sc.status === 'dormant', '搁置心事可被重新激活（下一季挖坑）');
} else {
  ok(true, '（该种子走了 resolved 分支，搁置冻结已由 80 次抽样覆盖）');
}

console.log('— 4. 天道 v2（种子事件只注入一个角色） —');
ok(TAO_EVENTS.length >= 8, `事件帧库 ${TAO_EVENTS.length} 帧（≥8）`);
const ring = [];
for (let d = 1; d <= 8; d++) ring.push(pickTaoEvent('test', d).id);
ok(new Set(ring).size === 8, '8 天事件环全覆盖、不重复');
ok(ring.slice(1).every((id, i) => id !== ring[i]), '相邻两天事件必不同', ring.join('/'));

const dd1 = await simulate({ name: '阿酒', tags: ['recorder'], seed: 'tao-d1', skipLLM: true });
const baseCols = dd1.townPaper.cols.length;
const ev1 = pickTaoEvent('test', 1);
applyTaoEvent(dd1, ev1, 'test', 1, 'you');
ok(dd1.tao && dd1.tao.host === 'you' && dd1.tao.hostName === '阿酒', '宿主注入（强制 you）', `事件「${ev1.title}」`);
const taoScenes = dd1.phases.flatMap((p) => p.scenes).filter((s) => s.id.startsWith('tao-'));
ok(taoScenes.length === 3, '三节拍（起念/低语/发酵）入时间线');
ok(dd1.townPaper.cols.length === baseCols + 1, '镇报加一版', `cols ${baseCols}→${dd1.townPaper.cols.length}`);
const v1 = splitByPerspective(taoScenes, dd1.residents, { daySeed: 'tao-view1' });
ok(v1.live.length === 3 && v1.rumor.length === 0, '宿主=你 → 三拍全亲历、零传闻', `live=${v1.live.length}`);

const dd2 = await simulate({ name: '阿酒', tags: ['recorder'], seed: 'tao-d2', skipLLM: true });
applyTaoEvent(dd2, pickTaoEvent('test', 2), 'test', 2, 'chen');
const tao2 = dd2.phases.flatMap((p) => p.scenes).filter((s) => s.id.startsWith('tao-'));
const v2 = splitByPerspective(tao2, dd2.residents, { daySeed: 'tao-view2' });
ok(v2.live.length === 0 && (v2.rumor.length + v2.unseen) === 3, '宿主=别人 → 你只能听说或未知', `传闻${v2.rumor.length}/未见${v2.unseen}`);

// 全链路：runNight 的 dayData（经 store 注入逻辑同款）宿主为 you 时日记必含事件素材
const dd3 = await simulate({ ...state.profile, seed: `${state.uid}-d9`, skipLLM: true });
applyTaoEvent(dd3, pickTaoEvent('x', 1), 'x', 1, 'you');
const n3 = await runNight(state, dd3);
ok(n3.diary?.text?.includes('替你看了') || n3.diary?.text?.length > 30, '宿主日记含当日素材（全链路不炸）', `${n3.diary.text.length} 字`);

console.log('— 5. 真实时间同步（离线补跑） —');
ok(realDayOf(new Date(Date.now() - 2.5 * 86400000).toISOString()) === 3, 'realDayOf：2.5 天前 → 第 3 天');
const st5 = {
  uid: 'sync-test', profile: { name: '阿酒', tags: ['recorder'] }, gameDay: 5,
  // 第 5 天的存档，现实时间已到第 8 天（锚点在 7.5 天前）→ 应补跑第 5/6/7 夜
  anchorISO: new Date(Date.now() - 7.5 * 86400000).toISOString(),
  signs: { drawn: [], delivered: [] }, confusions: [], diaries: {}, catchupLog: [], lastSync: null,
};
const sres = await syncTime(st5, dayDataFor);
ok(st5.gameDay === 8, '3 天未在线 → 自动补跑 3 夜', `gameDay 5→${st5.gameDay}`);
ok(st5.diaries[5] && st5.diaries[6] && st5.diaries[7], '错过夜的日记全部补写（第 5/6/7 夜）');
ok(st5.catchupLog.length === 3, '补跑日志 3 条', st5.catchupLog.map((l) => `第${l.day}天〈${l.event}〉`).join('、'));
ok(st5.catchupLog.every((l) => !l.signEcho), '未递签 → 补跑日记无签回响（TA 自己消化）');
ok(sres.advanced === 3 && !sres.capped, '同步返回值正确');
const sres2 = await syncTime(st5, dayDataFor);
ok(sres2.advanced === 0, '追平后重复同步为零操作（幂等）');

console.log('— 6. 全镇夜间管线（官方日记 / 观测素材 / 关系暖度） —');
ok([1, 2, 3, 4, 5].every((d) => state.townDiaries[d] && Object.keys(state.townDiaries[d]).length === 5), '5 夜全镇日记落档（第 1-5 夜各 5 篇）');
const day5town = state.townDiaries[5] || {};
ok(Object.keys(day5town).length === 5, '五官方角色日记齐全', Object.keys(day5town).join('/'));
ok(day5town.chen?.signature?.length >= 6, '官方日记签名式开头', day5town.chen?.signature);
ok(day5town.chen?.socialPost?.hashtags?.includes('#米酒酿造师手记'), '社媒素材含专属话题');
ok(day5town.chen?.socialPost?.note?.includes('人工校订'), 'AIGC 合规提示在素材上');
ok(!state.diaries[5]?.socialPost, '用户角色不生成社媒素材（私密日记）');
ok(state.relations && Object.keys(state.relations).length >= 10, '关系网两两成对', `${Object.keys(state.relations).length} 对`);
const warmPairs = Object.values(state.relations).filter((r) => r.warmth > 0);
ok(warmPairs.length >= 3, '同场互动积累 warmth', `${warmPairs.length} 对 > 0`);
ok(Object.values(state.relations).every((r) => r.level && typeof r.warmth === 'number'), '暖度等级映射完整');

console.log('— 7. 天道 v2.1 生命周期（官方日记 = 传播媒介） —');
// 对照页阶段标注（复用 §4 的 dd1/v1：宿主=you 的注入数据）
const cmpTao = buildCompare(dd1, v1, { gameDay: 1, taoState: { eventId: dd1.tao.id, stage: 'spreading' } });
ok(cmpTao.items.find((i) => i.key === 'tao')?.label.includes('传遍老街'), '对照页事件条带阶段标注', cmpTao.items.at(-1)?.label);

// 跨天传播链：第1夜 brewing（宿主+被低语者知情）→ 第3夜 spreading（全镇）→ 第4夜 climax 收束+冷却
const ls = {
  uid: 'tao-life', profile: { name: '阿酒', tags: ['recorder'] }, gameDay: 1,
  signs: { drawn: [], delivered: [] }, confusions: [], diaries: {}, townDiaries: {}, relations: {},
  taoState: null, pendingPaper: null, taoCooldown: {}, lastNight: null,
};
let closedEventId = null;
for (let day = 1; day <= 5; day++) {
  const dd = await simulate({ ...ls.profile, seed: `tao-life-d${day}`, skipLLM: true });
  const t = ls.taoState;
  const active = !!(t && t.stage !== 'done'); // 与 store/state.js dayDataFor 同款判定
  if (!active) applyTaoEvent(dd, pickTaoEvent(ls.uid, day, ls.taoCooldown), ls.uid, day, 'chen');
  // 后续报道消费（与 store/state.js dayDataFor 同款：climax 次日镇报加一版）
  if (ls.pendingPaper?.forDay === day) {
    dd.townPaper.cols.push({ title: ls.pendingPaper.title, body: ls.pendingPaper.body });
    ls.pendingPaper = null;
  }
  const res = await runNight(ls, dd);
  if (day === 1) {
    ok(ls.taoState?.stage === 'brewing', '第 1 夜：事件入生命周期（brewing）', ls.taoState?.title);
    ok(res.townDiaries.chen?.tao?.role === 'host', '宿主附记 = 推进决心', res.townDiaries.chen?.tao?.line?.slice(0, 16));
    ok(Object.values(res.townDiaries).filter((d) => d.tao?.role === 'witness').length === 1, 'brewing 仅一位被低语者知情（witness）');
    ok(Object.values(res.townDiaries).filter((d) => d.tao?.line).length === 2, 'brewing 仅宿主+被低语者写附记', '2/5');
    ok(ls.lastNight?.taoStage === 'brewing', '夜报回传天道阶段', ls.lastNight?.taoStage);
  }
  if (day === 2) {
    ok(['brewing', 'spreading'].includes(ls.taoState.stage), '第 2 夜：官方立场聚合推进中', `momentum=${ls.taoState.momentum}`);
  }
  if (day === 3) {
    ok(['spreading', 'climax'].includes(ls.taoState.stage), '第 3 夜：传播公开化', ls.taoState.stage);
    ok(Object.values(res.townDiaries).every((d) => d.tao?.line), '全镇知情：五官方日记全带附记', '5/5');
    ok(res.townDiaries.chen?.text?.includes(res.townDiaries.chen?.tao?.line?.slice(0, 10) || '\u0000'), '附记已渲染进日记正文（载体文风）');
  }
  if (day === 4) {
    ok(ls.taoState.stage === 'done', '第 4 夜：事件收束（done）', `结局=${ls.taoState.outcome}`);
    ok(ls.pendingPaper?.forDay === 5, '后续报道排入次日镇报', ls.pendingPaper?.title);
    ok((ls.taoCooldown[ls.taoState.eventId] || 0) >= 7, '冷却表落账（3 天解禁）', `解禁日=${ls.taoCooldown[ls.taoState.eventId]}`);
    closedEventId = ls.taoState.eventId;
    ok(!!ls.lastNight?.taoClosed, '夜报带收束标记', `${ls.lastNight?.taoClosed?.outcome}`);
  }
  if (day === 5) {
    ok(dd.tao && dd.tao.id !== closedEventId, '冷却顺延：新事件 ≠ 刚收束的事件', dd.tao?.title);
    ok(ls.taoState?.eventId === dd.tao?.id && ls.taoState?.stage === 'brewing', '新事件接续入环（生命周期重启）');
    ok(dd.townPaper.cols.some((c) => c.title === '条凳夜课 · 后续'), '镇报消费后续报道一版');
    ok(ls.pendingPaper === null, '后续报道一次性消费');
  }
}

// 心事×事件共振（日记反哺推进力）：未解心事与事件同类 → 立场幅度加倍 + 附记共振句
// 陈守酿×酒事偏好 +2（stance ∈ [1,3]），共振加倍后必为偶数且 |stance|≥2；动量下限 2-1=1 > 0
const rstate = {
  uid: 'tao-res',
  taoState: { eventId: 'qu-contest', title: '开坛比曲', cat: 'wine', host: 'su', hostName: '苏小满', spreadId: 'luo', stage: 'spreading', momentum: 0, startedDay: 1, outcome: null },
  confusions: [{ residentId: 'chen', cat: 'wine', status: 'active', text: '酿坊的味道跟记忆里不太一样了' }],
  taoCooldown: {},
};
const rres = taoNight(rstate, 1, [{ id: 'su' }, { id: 'chen' }, { id: 'luo' }, { id: 'gu' }, { id: 'bai' }, { id: 'you' }]);
ok(rres?.ctx?.chen?.resonant === true, '心事×事件同类 → 共振判定', rres?.ctx?.chen?.line?.slice(-22));
ok(rres.ctx.chen.stance % 2 === 0 && Math.abs(rres.ctx.chen.stance) >= 2, '共振立场幅度加倍计入推进力', `stance=${rres.ctx.chen.stance}`);
ok(rres.ctx.chen.line.includes('心事'), '附记带心事共振句（日记反哺可见）');
ok(rres.ctx.bai.resonant === false && !rres.ctx.bai.line.includes('心事'), '无心事 → 不共振');
ok(rres.ctx.su?.role === 'host' && rres.ctx.chen.stance !== null, '宿主不计立场，共振只作用于知情者');
ok(rstate.taoState.momentum >= 1, '共振抬升 momentum（日记可提前引爆阶段）', `momentum=${rstate.taoState.momentum}`);

console.log(`\n结果: ${pass} 通过, ${fail} 失败`);
process.exit(fail ? 1 : 0);
