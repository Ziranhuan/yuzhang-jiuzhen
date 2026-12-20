// 酒镇 demo2 · 真实时间同步与隔日自动补跑
// 设计（与用户对齐）：
// 1. 游戏时间 = 现实时间：现实日 = floor((现在 - 开档锚点) / 24h) + 1
//    ——"一天"从开档那一刻起算 24 小时，每晚入夜发生在锚点的 24h 边界
// 2. 任意游戏接口进来先 syncTime：gameDay 落后 realDay → 逐夜自动补跑夜间管线：
//    日照写、心事发酵、天道事件轮转——你不在，镇子照常运转；
//    只是没递签所以无回响（"你没在，TA 自己消化了"）
// 3. 补跑日志 catchupLog 留痕，回归时前端展示"你离开的 N 天，镇子发生了什么"
// 4. 30 天补跑上限：防时钟异常/锚点丢失死循环；触顶即重置锚点从此刻重新计日
// 5. 开发模式：TAO_DAY_MS 环境变量可自定义一天时长（默认 86400000），
//    dev-set-anchor 接口可拨锚点做测试；「入夜」按钮等价手动 advance

import { runNight } from './night.js';

export const DAY_MS = Number(process.env.TAO_DAY_MS || 86400000);
export const MAX_CATCHUP = 30;

export function realDayOf(anchorISO, now = Date.now()) {
  const anchor = new Date(anchorISO).getTime();
  if (!Number.isFinite(anchor)) return 1;
  return Math.max(1, Math.floor((now - anchor) / DAY_MS) + 1);
}

// state 会地修改（gameDay/diaries/confusions/catchupLog/lastSync/anchorISO）
export async function syncTime(state, dayDataFor) {
  const now = Date.now();
  const realDay = realDayOf(state.anchorISO, now);
  const log = [];
  let guard = 0;

  while (state.gameDay < realDay && guard < MAX_CATCHUP) {
    const dayData = await dayDataFor(state); // 当日数据（含天道事件注入）
    const night = await runNight(state, dayData); // 写日记、推心事、gameDay+1
    log.push({
      day: state.lastNight.closedDay,
      event: dayData.tao ? `${dayData.tao.title}（宿主：${dayData.tao.hostName}）` : '平静的一天',
      signEcho: night.diary?.signEcho?.name || null,
      confusionOp: night.diary?.confusion?.op || null,
      reopened: !!night.reopened,
    });
    guard++;
  }

  // 触顶仍未追平（时钟异常/超长离线）：重置锚点，从此刻重新计日
  let capped = false;
  if (state.gameDay < realDay) {
    state.anchorISO = new Date(now).toISOString();
    capped = true;
  }

  if (log.length) {
    state.catchupLog = [...log.reverse(), ...(state.catchupLog || [])].slice(0, 10);
    state.lastSync = { at: new Date(now).toISOString(), advanced: log.length, capped };
  }
  return { advanced: log.length, log, capped };
}
