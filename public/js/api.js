// 数据获取层：实时模拟优先，失败自动降级固定剧情（任务书阶段5-4）
const SIM_TIMEOUT = 20000;

async function withTimeout(url, opts = {}, ms = SIM_TIMEOUT) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opts, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchDay(profile) {
  try {
    const resp = await withTimeout('/api/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile || {}),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();

    // 检查是否首次绑定居民（后端返回 _justBound 标记）
    if (data._justBound && data._boundResident) {
      // 更新本地存储的用户角色信息
      localStorage.setItem('jiuzhen_user', JSON.stringify({
        ...(JSON.parse(localStorage.getItem('jiuzhen_user') || '{}')),
        ...data._boundResident,
      }));
      // 更新全局状态
      if (typeof state !== 'undefined') {
        state.currentUser = { ...state.currentUser, ...data._boundResident };
      }
      console.log('[酒镇] 已自动绑定居民:', data._boundResident.roleName);
    }

    if (!data || !Array.isArray(data.phases)) throw new Error('bad payload');
    return { data, mode: 'live' };
  } catch (err) {
    const fallback = await fetchReplay();
    return { data: fallback, mode: 'replay' };
  }
}

export async function fetchReplay() {
  const resp = await withTimeout('/demo/replay.json', {}, 10000);
  if (!resp.ok) throw new Error('replay 不可用');
  return resp.json();
}

// 获取当前用户绑定的居民信息
export async function fetchMyResident() {
  try {
    const resp = await withTimeout('/api/my-resident', {}, 5000);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return await resp.json();
  } catch {
    return null;
  }
}

// 获取当前用户信息（从 /api/me）
export async function fetchCurrentUser() {
  try {
    const resp = await withTimeout('/api/me', {}, 5000);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    // 更新本地存储
    if (data.user) {
      localStorage.setItem('jiuzhen_user', JSON.stringify(data.user));
      if (typeof state !== 'undefined') {
        state.currentUser = data.user;
      }
    }
    return data.user;
  } catch {
    return null;
  }
}

// 角色投票：获取热度排行榜（含当前用户投票状态）
export async function getVoteRank() {
  try {
    const resp = await withTimeout('/api/vote/rank', {}, 10000);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return await resp.json();
  } catch {
    return null;
  }
}

// 角色投票：提交投票（一人一票，后端校验）
export async function submitVote(characterId) {
  try {
    const resp = await withTimeout('/api/vote/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ characterId }),
    }, 10000);
    return await resp.json();
  } catch {
    return { ok: false, error: '网络错误，请稍后重试' };
  }
}

// 简易模式：AI 代写完整生平（服务端 LLM 优先，回退本地拼装；失败也返回本地结果）
export async function generateBio(input) {
  try {
    const resp = await withTimeout('/api/bio-generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input || {}),
    }, 160000);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return await resp.json();
  } catch {
    return { bio: null, source: 'offline' }; // 前端用种子提示让用户手填
  }
}

// 复杂模式：当前问题的个性化追问
export async function interviewHint(answers, field) {
  try {
    const resp = await withTimeout('/api/interview-hint', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ answers, field }),
    }, 160000);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return await resp.json();
  } catch {
    return null;
  }
}

/* ================= 跨日游戏循环（demo2） ================= */

// 开局/续玩：以角色名定 uid，同名续档
export async function gameStart(profile) {
  try {
    const resp = await withTimeout('/api/game/start', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: profile || null }),
    });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return await resp.json();
  } catch {
    return { uid: 'guest', state: null };
  }
}

export async function gameState(uid) {
  const resp = await withTimeout(`/api/game/state?uid=${encodeURIComponent(uid || 'guest')}`);
  return resp.ok ? resp.json() : null;
}

// 每日抽签：一天一张
export async function gameDraw(uid) {
  const resp = await withTimeout('/api/game/draw', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid }),
  });
  return resp.ok ? resp.json() : null;
}

// 递签：只能递给自己的角色，每日限一次
export async function gameDeliver(uid, signId) {
  const resp = await withTimeout('/api/game/deliver', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid, signId }),
  });
  const data = resp.ok ? await resp.json() : null;
  return data || { error: '递签失败，稍后再试。' };
}

// 今日记录：受限视角（亲历 / 传闻 / 未知）
export async function gameRecords(uid) {
  const resp = await withTimeout(`/api/game/records?uid=${encodeURIComponent(uid || 'guest')}`, {}, 25000);
  return resp.ok ? resp.json() : null;
}

// 入夜：跑夜间管线，跨入下一天
export async function gameAdvance(uid) {
  const resp = await withTimeout('/api/game/advance', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid }),
  }, 30000);
  return resp.ok ? resp.json() : null;
}

// 日记本：跨日连续日记（resident 缺省=主角；可指定官方角色）
export async function gameDiaries(uid, resident) {
  const q = `uid=${encodeURIComponent(uid || 'guest')}` + (resident ? `&resident=${encodeURIComponent(resident)}` : '');
  const resp = await withTimeout(`/api/game/diaries?${q}`);
  return resp.ok ? resp.json() : null;
}

// 关系暖度网
export async function gameRelations(uid) {
  const resp = await withTimeout(`/api/game/relations?uid=${encodeURIComponent(uid || 'guest')}`);
  return resp.ok ? resp.json() : null;
}

// 镇报对照：客观事实 vs 角色受限视角
export async function gameCompare(uid) {
  const resp = await withTimeout(`/api/game/compare?uid=${encodeURIComponent(uid || 'guest')}`, {}, 25000);
  return resp.ok ? resp.json() : null;
}

// 命签图鉴（前端渲染卡片用）
export async function gameSignPool() {
  try {
    const resp = await withTimeout('/api/game/sign-pool');
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    return await resp.json();
  } catch {
    return null;
  }
}
