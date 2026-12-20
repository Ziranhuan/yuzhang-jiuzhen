// 酒镇 demo2 · 夜间管线（22:00 后批量跑，白天零 LLM 调用）
// runNight：当天数据汇总 → 推进困惑状态机 → 全镇六角色日记（you + 五官方角色）
//   + 官方观测素材（socialPost）+ 关系暖度积累 + 天数 +1、重置每日抽签
// 纪律：全本地池可跑通；LLM 增强后续接入，失败静默回退

import { generateNightDiary } from './diary.js';
import { tickConfusions, seedTonight, maybeReactivate } from './confusion.js';
import { signById } from './signs.js';
import { initRelations, updateRelations } from './relations.js';
import { ensureTaoState, taoNight } from './tao.js';

const PRESET_IDS = ['chen', 'su', 'luo', 'gu', 'bai'];

// state 由 store/state.js 提供：
// { uid, profile, gameDay, signs:{drawn,delivered}, confusions:[], diaries:{}, townDiaries:{day→{rid→diary}},
//   relations:{}, taoState, pendingPaper, taoCooldown, catchupLog }
export async function runNight(state, dayData) {
  const day = state.gameDay;
  state.townDiaries = state.townDiaries || {}; // 手工构造的精简 state 兜底

  // 0) 天道生命周期：事件日创建状态；跨天推进阶段 + 生成各角色"事件附记"（传播媒介）
  ensureTaoState(state, dayData, day);
  const taoRes = taoNight(state, day, dayData.residents || []); // { ctx: rid→{role,line,stance}, closed } | null
  const taoCtx = taoRes?.ctx || null;
  const taoClosed = taoRes?.closed || null;

  // 1) 当天递的签 → 今晚日记回响（白天递，夜里消化）
  const delivered = (state.signs?.delivered || []).find((d) => d.day === day);
  const deliveredSignCat = delivered ? signById(delivered.signId)?.cat || null : null;
  const prevSign = (state.signs?.drawn || []).filter((d) => d.day === day - 1).pop(); // 组合签对

  // 2) 推进困惑状态机（全镇：主角 + 官方角色低概率播种）
  const notes = tickConfusions(state.confusions, day, {
    deliveredSignDay: delivered ? delivered.day : null,
    deliveredSignCat,
    seed: state.uid,
  });
  const noteByRes = {};
  for (const n of notes) if (!noteByRes[n.residentId]) noteByRes[n.residentId] = n;
  const townSeeds = {};
  for (const rid of PRESET_IDS) {
    const seededR = seedTonight(state.confusions, rid, day, { seed: state.uid, chance: 0.15 });
    if (seededR) { townSeeds[rid] = seededR; noteByRes[rid] = noteByRes[rid] || { op: 'seed', text: seededR.text, line: null, path: null }; }
  }
  const youNote = noteByRes.you || null;

  // 3) 主角日记（tao：若你是宿主/知情者，日记带事件附记——传播媒介含用户角色）
  const you = dayData.residents.find((r) => r.id === 'you') || { id: 'you', name: state.profile?.name || '你' };
  const diary = generateNightDiary({
    resident: you, day, dayData,
    confusionNote: youNote, signId: delivered?.signId || null,
    prevSignId: prevSign?.signId || null,
    tao: taoCtx?.[you.id] || null,
    seed: state.uid,
  });
  state.diaries[day] = diary;

  // 4) 全镇日记：五官方角色各写一篇 + 观测素材包（官方人员挑选后可发社媒）
  const townDiaries = {};
  for (const rid of PRESET_IDS) {
    const resident = dayData.residents.find((r) => r.id === rid);
    if (!resident) continue;
    townDiaries[rid] = generateNightDiary({
      resident, day, dayData,
      confusionNote: noteByRes[rid] || null, signId: null,
      tao: taoCtx?.[rid] || null,
      seed: state.uid,
    });
  }
  state.townDiaries[day] = townDiaries;

  // 5) 关系暖度积累（同场互动 + 剧变跳变）
  if (!state.relations || !Object.keys(state.relations).length) {
    state.relations = initRelations(dayData.residents);
  }
  const relChanges = updateRelations(state.relations, dayData, day, state.uid);

  // 6) 播明天的困惑种 + 小概率把搁置的心事翻回来（下一季挖坑）
  const seeded = seedTonight(state.confusions, 'you', day, { seed: state.uid });
  const reopened = maybeReactivate(state.confusions, day, { seed: state.uid });

  // 7) 跨日：天数 +1，重置每日抽签/递签
  state.gameDay = day + 1;
  state.lastNight = {
    closedDay: day,
    confusionNotes: notes.length,
    newConfusion: seeded ? { text: seeded.text, suspenseDays: seeded.suspenseDays } : null,
    reopened: reopened || null,
    signEcho: !!delivered,
    relChanged: relChanges.length,
    taoStage: state.taoState?.stage || null,
    taoClosed: taoClosed, // 本夜收束时 { eventId, outcome }（前端回归横幅用）
  };
  return { diary, townDiaries, notes, seeded, reopened, relChanges, taoClosed };
}
