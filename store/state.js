// 酒镇 demo2 · 跨日状态存储（零依赖：JSON 文件 + 内存缓存）
// 设计：
// 1. 每个用户一个 uid（由角色名散列；游客用 guest），状态文件 store/{uid}.json
// 2. 接口抽象保持干净：将来换 SQLite 只动这个文件
// 3. 当日剧情数据不入盘——由 seed 复现（`${uid}-d${gameDay}`），服务重启零成本重建

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simulate } from '../engine/engine.js';
import { hashSeed } from '../engine/rng.js';
import { pickTaoEvent, applyTaoEvent } from '../engine/tao.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.join(HERE, 'nanchang');
fs.mkdirSync(DIR, { recursive: true });

export function uidFor(profile) {
  const name = String(profile?.name || '').trim();
  return name ? `u-${hashSeed(name).toString(36)}` : 'guest';
}

export function defaultState(uid) {
  return {
    uid,
    profile: null,          // 创建居民时的完整输入（含生平）
    gameDay: 1,             // 逻辑日，从 1 起
    anchorISO: new Date().toISOString(), // 现实时间锚点（用于现实同步）
    signs: { drawn: [], delivered: [] }, // drawn: [{signId, day, deliveredDay|null}]
    confusions: [],         // 困惑队列（状态机管理，含官方角色）
    diaries: {},            // day → 主角（you）夜间日记
    townDiaries: {},        // day → { rid → 官方角色日记（含观测素材 socialPost）}
    relations: {},          // 关系暖度网（pairKey → {warmth, level, base, lastChange}）
    taoState: null,         // 天道事件生命周期（brewing→spreading→climax→done）
    pendingPaper: null,     // 事件后续报道（climax 次日镇报消费）
    taoCooldown: {},        // 事件冷却表（eventId → 解禁日）
    lastNight: null,
    catchupLog: [],         // 离线补跑日志（回归横幅素材）
    lastSync: null,         // 最近一次时间同步
  };
}

export function getGame(uid) {
  const file = path.join(DIR, `${uid}.json`);
  try {
    const st = JSON.parse(fs.readFileSync(file, 'utf8'));
    return { ...defaultState(uid), ...st };
  } catch {
    return defaultState(uid);
  }
}

export function saveGame(state) {
  const file = path.join(DIR, `${state.uid}.json`);
  fs.writeFileSync(file, JSON.stringify(state, null, 1));
  return state;
}

// ---------- 当日剧情数据（内存缓存，seed 复现） ----------
const dayCache = new Map(); // `${uid}|${day}` → Promise<dayData>

export function dayDataFor(state) {
  const key = `${state.uid}|${state.gameDay}`;
  if (!dayCache.has(key)) {
    // skipLLM：当日剧情走本地池（seed 复现），跨日循环永不阻塞在 LLM 上
    const input = { ...(state.profile || {}), seed: `${state.uid}-d${state.gameDay}`, skipLLM: true };
    const day = state.gameDay;
    // 天道注入：活跃事件期内不注入新事件；事件冷却中的顺延取环中下一个
    dayCache.set(key, simulate(input).then((data) => {
      const t = state.taoState;
      // 活跃判定按生命周期 stage：未 done 就不注入新事件（生命周期 4 夜内必收束，
      // 若按固定天数窗口会在第 4 天提前注入，旧事件永远走不到 climax）
      const active = !!(t && t.stage !== 'done');
      if (!active) {
        const event = pickTaoEvent(state.uid, day, state.taoCooldown || {});
        applyTaoEvent(data, event, state.uid, day);
      }
      // 事件后续报道：climax 次日的镇报加一版
      if (state.pendingPaper && state.pendingPaper.forDay === day) {
        data.townPaper.cols.push({ title: state.pendingPaper.title, body: state.pendingPaper.body });
        data.taoFollowup = state.pendingPaper;
        state.pendingPaper = null;
      }
      return data;
    }));
  }
  return dayCache.get(key);
}
