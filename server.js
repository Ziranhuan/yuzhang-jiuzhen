import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { simulate } from './engine/engine.js';
import { BIO_FIELDS, genBiographyLocal, fillBiographyGaps, TRAIT_POOL } from './engine/bio.js';
import { generateBiographyLLM, suggestFollowupLLM } from './engine/llm.js';
import { drawSignBySeed, drawSignWeighted, signById, SIGN_POOL, RESONANCE } from './engine/signs.js';
import { splitByPerspective, digestHeadline } from './engine/perspective.js';
import { buildCompare } from './engine/compare.js';
import { runNight } from './engine/night.js';
import { pickTaoEvent } from './engine/tao.js';
import { syncTime, DAY_MS } from './engine/clock.js';
import { getGame, saveGame, uidFor, dayDataFor } from './store/state.js';
import { rngFrom } from './engine/rng.js';

// 读取项目根目录 .env（LLM_API_URL / LLM_API_KEY / LLM_MODEL），环境变量优先
const envPath = path.join(fileURLToPath(new URL('.', import.meta.url)), '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

// 可复现随机（与引擎同款）
function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PORT = Number(process.env.PORT || 8080);
const HERE = fileURLToPath(new URL('.', import.meta.url)); // 项目根目录
const PUBLIC = path.join(HERE, 'public');
const REPLAY = path.join(HERE, 'demo', 'replay.json');

// ========== 登录鉴权模块 + 角色系统 ==========
// 用户表：username -> { password, roleId, roleName, roleType }
// roleType: admin(管理员/全量数据) | resident(居民/自身数据) | npc(NPC/自身数据) | visitor(访客/只读)
const USERS = {
  admin: { password: '123456', roleId: 'admin-001', roleName: '系统管理员', roleType: 'admin' },
  chenshoujiao: { password: '123456', roleId: 'resident-001', roleName: '陈守酿', roleType: 'resident' },
  suman: { password: '123456', roleId: 'npc-001', roleName: '苏小满', roleType: 'npc' },
};
// 内存session存储: sessionId -> { user, roleInfo, createdAt, lastActive }
const sessions = new Map();
const SESSION_TTL = 3600 * 1000; // 1小时过期

// 获取用户完整信息（含角色）
function getUser(username) {
  return USERS[username] || null;
}

// 判断是否为管理员
function isAdmin(sess) {
  return sess?.roleInfo?.roleType === 'admin';
}

// 根据角色过滤数据（数据隔离核心 - 源头过滤，响应体不包含其他玩家数据）
// 关键区分：
// - playerResident: true → 玩家创建的居民，归属某个账号，其他玩家不可见
// - playerResident: false/undefined → 系统内置NPC，所有玩家可见
function filterDataByRole(data, sess) {
  if (!sess || !data) return data;
  // 管理员可以看到全部数据
  if (isAdmin(sess)) return data;

  const roleId = sess.roleInfo?.roleId;
  const roleName = sess.roleInfo?.roleName;
  const roleType = sess.roleInfo?.roleType;

  // 未绑定角色的普通用户：返回提示信息 + 系统NPC（保证地图有角色可交互）
  if (!roleId && roleType !== 'admin') {
    // 即使未绑定，也返回系统NPC，让用户能看到小镇世界
    const npcsOnly = (data.residents || []).filter(r => !r.playerResident);
    return {
      _roleWarning: '当前账户未绑定居民，请先创建您的居民角色',
      residents: npcsOnly,
      _npcCount: npcsOnly.length,
      _playerCount: 0,
      phases: [],  // 未绑定时不返回剧情场景
      diaries: [],
      meta: data.meta || {},
    };
  }

  const result = { ...data };

  // ========== 1. 过滤 residents 数组（核心：自己绑定的玩家居民 + 全部系统NPC）==========
  if (Array.isArray(result.residents)) {
    // 标记 replay.json 中的 'you' 为玩家居民（replay 是静态数据，没有 playerResident 字段）
    const markedResidents = result.residents.map(r => ({
      ...r,
      // id='you' 在模拟结果中代表当前用户创建的玩家居民
      playerResident: r.playerResident === true || r.id === 'you',
    }));

    // 查找当前用户绑定的玩家居民（优先匹配 id='you'，再按 roleId 精确匹配）
    const myPlayerResident = markedResidents.find(r => r.id === 'you') ||
                              markedResidents.find(r => r.id === roleId) ||
                              markedResidents.find(r => r.name === roleName && r.playerResident === true);
    // 系统NPC：playerResident 不为 true 的都是系统NPC
    const systemNPCs = markedResidents.filter(r => r.playerResident !== true);

    // 合并：自己的玩家居民（如果有）+ 全部系统NPC
    const filteredResidents = [];
    // 先添加自己的玩家居民（放最前面）
    if (myPlayerResident) {
      filteredResidents.push(myPlayerResident);
    }
    // 再添加所有系统NPC
    filteredResidents.push(...systemNPCs);

    result.residents = filteredResidents;
    result._residentIsolated = true;
    result._playerCount = myPlayerResident ? 1 : 0;
    result._npcCount = systemNPCs.length;
  }

  // ========== 2. 过滤 phases 中的 scenes（保留自己+系统NPC相关的场景）==========
  if (Array.isArray(result.phases)) {
    // 获取系统NPC的ID列表，用于场景匹配
    const npcIds = (result.residents || [])
      .filter(r => r.playerResident !== true)
      .map(r => r.id);
    const npcNames = (result.residents || [])
      .filter(r => r.playerResident !== true)
      .map(r => r.name);

    result.phases = result.phases.map(phase => ({
      ...phase,
      scenes: (phase.scenes || []).filter(scene => {
        const sceneStr = JSON.stringify(scene);
        // 保留条件：
        // - 当前用户自己的场景 (who='you' 或包含自己的名字)
        // - 系统NPC参与的场景（who是NPC id/name，或scene包含NPC信息）
        // - 公共场景
        const isMyScene = scene.who === 'you' || sceneStr.includes(roleName);
        const isNPCScene = npcIds.some(id => scene.who === id || sceneStr.includes(id)) ||
                           npcNames.some(name => sceneStr.includes(name));
        return isMyScene || isNPCScene || scene.public === true;
      }),
    })).filter(phase => phase.scenes && phase.scenes.length > 0);
    result._filteredFor = roleName;
  }

  // ========== 3. 过滤 diaries 数组（只返回自己的日记，NPC日记也保留供阅读）==========
  if (Array.isArray(result.diaries)) {
    const npcIds = (result.residents || [])
      .filter(r => r.playerResident !== true)
      .map(r => r.id);
    result.diaries = result.diaries.filter(d =>
      d.residentId === 'you' ||
      d.residentId === roleId ||
      npcIds.includes(d.residentId)  // 保留NPC日记，让玩家了解小镇故事
    );
  }

  // ========== 4. 镇报等公共信息保留（属于全镇公共内容）==========

  return result;
}

// 从模拟结果中提取用户创建的居民信息，用于自动绑定
function extractUserResident(simulateResult) {
  if (!simulateResult || !Array.isArray(simulateResult.residents)) return null;
  return simulateResult.residents.find(r => r.id === 'you') || null;
}

// 自动绑定居民到用户账号
function bindResidentToUser(username, resident) {
  if (!USERS[username] || !resident) return false;

  const residentId = `resident-${username}-${Date.now()}`;
  const residentName = resident.name || '未命名居民';

  // 更新用户表
  USERS[username].roleId = residentId;
  USERS[username].roleName = residentName;
  USERS[username].roleType = 'resident';

  // 更新所有在线 session
  for (const [sid, sess] of sessions) {
    if (sess.user === username) {
      sess.roleInfo = {
        roleId: residentId,
        roleName: residentName,
        roleType: 'resident',
      };
    }
  }

  console.log(`[酒镇] 用户 ${username} 已绑定居民: ${residentName} (${residentId})`);
  return true;
}

// 生成随机sessionId
function generateSessionId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 32; i++) {
    id += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return id;
}

// 解析Cookie头，返回key-value对象
function parseCookies(cookieHeader) {
  if (!cookieHeader) return {};
  return Object.fromEntries(
    cookieHeader.split(';').map(c => {
      const [k, ...v] = c.trim().split('=');
      return [k, v.join('=')];
    })
  );
}

// 从请求中获取有效session
function getSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies.sid;
  if (!sid) return null;
  const sess = sessions.get(sid);
  if (!sess) return null;
  // 检查过期
  if (Date.now() - sess.lastActive > SESSION_TTL) {
    sessions.delete(sid);
    return null;
  }
  // 更新最后活跃时间
  sess.lastActive = Date.now();
  return sess;
}

// 创建session并设置cookie（含角色信息）
function createSession(res, username) {
  const sid = generateSessionId();
  const userInfo = getUser(username);
  sessions.set(sid, {
    user: username,
    roleInfo: userInfo ? {
      roleId: userInfo.roleId || '',
      roleName: userInfo.roleName || '',
      roleType: userInfo.roleType || 'visitor',
    } : { roleId: '', roleName: '', roleType: 'visitor' },
    createdAt: Date.now(),
    lastActive: Date.now(),
  });
  res.setHeader('Set-Cookie', `sid=${sid}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL / 1000}`);
  return sid;
}

// 清除session cookie
function clearSession(res) {
  res.setHeader('Set-Cookie', 'sid=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');
}

// 定期清理过期session（每5分钟）
setInterval(() => {
  const now = Date.now();
  for (const [id, sess] of sessions) {
    if (now - sess.lastActive > SESSION_TTL) {
      sessions.delete(id);
    }
  }
}, 5 * 60 * 1000);

// ========== 角色投票模块（热度排行 & 一人一票） ==========
const VOTE_STORE = path.join(HERE, 'vote_store.json');
// 默认投票数据（vote_store.json 不存在或损坏时初始化）
const DEFAULT_VOTE_DATA = {
  characters: [
    { id: 'bailu', name: '白露', img: 'assets/character_vote/白露.png', voteCount: 0 },
    { id: 'luosliang', name: '罗三两', img: 'assets/character_vote/罗三两.png', voteCount: 0 },
    { id: 'suxiaoman', name: '苏小满', img: 'assets/character_vote/苏小满.png', voteCount: 0 },
    { id: 'guyiye', name: '顾一夜', img: 'assets/character_vote/顾一页.png', voteCount: 0 },
    { id: 'shenlaike', name: '沈来客', img: 'assets/character_vote/沈来客.png', voteCount: 0 },
    { id: 'jiaoshouke', name: '陈守酿', img: 'assets/character_vote/陈守窖.png', voteCount: 0 },
  ],
  userVoted: {}, // key: 登录用户名, value: 已投角色id（一人一票）
};
const VALID_VOTE_IDS = DEFAULT_VOTE_DATA.characters.map(c => c.id);

// 启动时从磁盘加载投票数据到内存（重启不丢失）
let voteData;
try {
  voteData = JSON.parse(fs.readFileSync(VOTE_STORE, 'utf8'));
  if (!Array.isArray(voteData.characters) || typeof voteData.userVoted !== 'object' || voteData.userVoted === null) {
    throw new Error('bad vote store structure');
  }
  console.log('[酒镇] 投票数据已加载: vote_store.json');
} catch {
  voteData = JSON.parse(JSON.stringify(DEFAULT_VOTE_DATA));
  try { fs.writeFileSync(VOTE_STORE, JSON.stringify(voteData, null, 2), 'utf8'); } catch { /* 忽略 */ }
  console.log('[酒镇] vote_store.json 不存在或损坏，已初始化默认投票数据');
}

// 投票变更立即落盘
function saveVoteStore() {
  try {
    fs.writeFileSync(VOTE_STORE, JSON.stringify(voteData, null, 2), 'utf8');
  } catch (err) {
    console.error('[酒镇] vote_store.json 写入失败:', err.message);
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

function sendJSON(res, status, obj) {
  send(res, status, JSON.stringify(obj));
}

// 跨日状态的对外视图（不含剧情大对象）
function publicState(st) {
  return {
    uid: st.uid,
    gameDay: st.gameDay,
    characterName: st.profile?.name || '来客',
    drawn: st.signs.drawn,
    deliveredCount: st.signs.delivered.length,
    deliveredToday: st.signs.delivered.some((d) => d.day === st.gameDay),
    openConfusions: st.confusions.filter((c) => c.status === 'dormant' || c.status === 'active').length,
    diaryDays: Object.keys(st.diaries).map(Number).sort((a, b) => b - a),
    lastNight: st.lastNight,
    lastSync: st.lastSync || null,
    catchupLog: (st.catchupLog || []).slice(0, 3),
  };
}

// 真实时间同步：读档 → 补跑错过的夜 → 落盘。所有 /api/game/* 路由统一走这里
async function syncGame(uid) {
  const st = getGame(uid);
  const result = await syncTime(st, dayDataFor);
  if (result.advanced > 0 || result.capped) saveGame(st);
  st._sync = result;
  return st;
}

function readBody(req, limit = 1024 * 512) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJSON(req) {
  const raw = await readBody(req, 1024 * 1024 * 8); // 生平/模型元数据上限 8MB
  try { return raw ? JSON.parse(raw) : {}; } catch { return {}; }
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (err, buf) => {
    if (err) return send(res, 404, 'Not Found', 'text/plain; charset=utf-8');
    send(res, 200, buf, MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream');
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  try {
    // ========== 登录接口（无需鉴权）==========
    if (pathname === '/api/login' && req.method === 'POST') {
      const body = await readJSON(req);
      const { username, password } = body;
      if (!username || !password) {
        return sendJSON(res, 400, { error: '用户名和密码不能为空' });
      }
      const userInfo = getUser(username);
      if (userInfo && userInfo.password === password) {
        createSession(res, username);
        return sendJSON(res, 200, {
          ok: true,
          user: {
            username,
            roleId: userInfo.roleId || '',
            roleName: userInfo.roleName || '',
            roleType: userInfo.roleType || 'visitor',
          },
        });
      }
      return sendJSON(res, 401, { error: '用户名或密码错误' });
    }

    // ========== 获取当前用户信息（需鉴权）==========
    if (pathname === '/api/me' && req.method === 'GET') {
      const sess = getSession(req);
      return sendJSON(res, 200, {
        user: {
          username: sess.user,
          ...sess.roleInfo,
        },
      });
    }

    // ========== 管理员接口：绑定角色（仅admin可用）==========
    if (pathname === '/api/bind-role' && req.method === 'POST') {
      const sess = getSession(req);
      if (!isAdmin(sess)) {
        return sendJSON(res, 403, { error: '仅管理员可执行此操作', code: 'FORBIDDEN' });
      }
      const { targetUsername, roleId, roleName, roleType } = await readJSON(req);
      if (!targetUsername || !roleType) {
        return sendJSON(res, 400, { error: '目标用户名和角色类型不能为空' });
      }
      const validTypes = ['admin', 'resident', 'npc', 'visitor'];
      if (!validTypes.includes(roleType)) {
        return sendJSON(res, 400, { error: `无效的角色类型，可选值: ${validTypes.join(', ')}` });
      }
      if (!USERS[targetUsername]) {
        return sendJSON(res, 404, { error: `目标用户 ${targetUsername} 不存在` });
      }
      // 更新用户角色信息
      USERS[targetUsername].roleId = roleId || '';
      USERS[targetUsername].roleName = roleName || '';
      USERS[targetUsername].roleType = roleType;
      // 如果目标用户在线，更新其session中的角色信息
      for (const [sid, s] of sessions) {
        if (s.user === targetUsername) {
          s.roleInfo = { roleId: roleId || '', roleName: roleName || '', roleType };
        }
      }
      return sendJSON(res, 200, {
        ok: true,
        message: `已为用户 ${targetUsername} 绑定角色: ${roleName || roleType}`,
        user: {
          username: targetUsername,
          roleId: roleId || '',
          roleName: roleName || '',
          roleType,
        },
      });
    }

    // ========== API鉴权：除login外所有/api/*都需要有效session ==========
    if (pathname.startsWith('/api/')) {
      const sess = getSession(req);
      if (!sess) {
        return sendJSON(res, 401, { error: '未登录，请先登录', code: 'UNAUTHORIZED' });
      }
    }

    if (pathname === '/api/health') {
      return sendJSON(res, 200, { ok: true, mode: 'local-engine', ts: Date.now() });
    }

    if (pathname === '/api/simulate' && req.method === 'POST') {
      const sess = getSession(req);
      const raw = await readBody(req);
      let input = {};
      try { input = raw ? JSON.parse(raw) : {}; } catch { input = {}; }

      // 非管理员：如果已绑定居民，将角色信息注入输入
      if (!isAdmin(sess) && sess.roleInfo?.roleId) {
        input._boundRoleId = sess.roleInfo.roleId;
        input._boundRoleName = sess.roleInfo.roleName;
      }

      const result = await simulate(input);

      // ========== 自动绑定逻辑：创建居民成功后自动绑定到当前用户 ==========
      if (!isAdmin(sess)) {
        const newResident = extractUserResident(result);
        if (newResident && !sess.roleInfo?.roleId) {
          // 用户尚未绑定居民，自动绑定
          bindResidentToUser(sess.user, newResident);
          // 更新当前 session 的角色信息（立即生效）
          sess.roleInfo = {
            roleId: USERS[sess.user].roleId,
            roleName: USERS[sess.user].roleName,
            roleType: USERS[sess.user].roleType,
          };
        }
      }

      // 数据隔离：根据角色过滤返回结果（源头过滤，响应体不包含其他玩家数据）
      const filteredResult = filterDataByRole(result, sess);

      // 如果是首次绑定，在响应中提示前端刷新用户信息
      if (filteredResult._residentIsolated && !input._boundRoleId) {
        filteredResult._justBound = true;
        filteredResult._boundResident = {
          roleId: sess.roleInfo?.roleId,
          roleName: sess.roleInfo?.roleName,
          roleType: sess.roleInfo?.roleType,
        };
      }

      return sendJSON(res, 200, filteredResult);
    }

    // ========== 获取当前用户绑定的居民信息 ==========
    if (pathname === '/api/my-resident' && req.method === 'GET') {
      const sess = getSession(req);
      if (isAdmin(sess)) {
        // 管理员：返回所有可用居民列表（从 replay.json 读取）
        try {
          const raw = fs.readFileSync(REPLAY, 'utf-8');
          const data = JSON.parse(raw);
          return sendJSON(res, 200, {
            isAdmin: true,
            residents: data.residents || [],
            canSwitch: true,
          });
        } catch {
          return sendJSON(res, 200, { isAdmin: true, residents: [], canSwitch: true });
        }
      }
      // 普通用户：只返回自己绑定的居民
      return sendJSON(res, 200, {
        isAdmin: false,
        resident: sess.roleInfo?.roleId ? {
          id: sess.roleInfo.roleId,
          name: sess.roleInfo.roleName,
          roleType: sess.roleInfo.roleType,
        } : null,
        canSwitch: false,
        hasBound: !!sess.roleInfo?.roleId,
      });
    }

    // ========== 角色投票：热度排行 ==========
    if (pathname === '/api/vote/rank' && req.method === 'GET') {
      const sess = getSession(req);
      // 按票数降序
      const characters = [...voteData.characters].sort((a, b) => b.voteCount - a.voteCount);
      return sendJSON(res, 200, {
        ok: true,
        username: sess.user,
        voted: voteData.userVoted[sess.user] || null, // 当前用户已投角色id（null=未投）
        characters,
      });
    }

    // ========== 角色投票：提交投票（一人一票，admin同样遵守） ==========
    if (pathname === '/api/vote/submit' && req.method === 'POST') {
      const sess = getSession(req);
      const { characterId } = await readJSON(req);
      // 一个账号仅允许投票1次
      if (voteData.userVoted[sess.user]) {
        return sendJSON(res, 400, { ok: false, error: '您已完成投票，每个账号仅可投票一次' });
      }
      // 校验角色ID合法性
      if (!characterId || !VALID_VOTE_IDS.includes(characterId)) {
        return sendJSON(res, 400, { ok: false, error: '非法的角色ID，投票失败' });
      }
      const target = voteData.characters.find(c => c.id === characterId);
      target.voteCount += 1;
      voteData.userVoted[sess.user] = characterId;
      saveVoteStore(); // 立即落盘
      console.log(`[酒镇] 用户 ${sess.user} 投票给: ${target.name} (+1 → ${target.voteCount})`);
      return sendJSON(res, 200, {
        ok: true,
        voted: characterId,
        message: `投票成功，已支持「${target.name}」`,
        characters: [...voteData.characters].sort((a, b) => b.voteCount - a.voteCount),
      });
    }

    // 简易模式：AI 代写完整生平（LLM 优先，失败回退本地拼装；同种子可复现）
    if (pathname === '/api/bio-generate' && req.method === 'POST') {
      const input = await readJSON(req);
      const seed = `${input.name || 'x'}-${input.birthYear || '1990'}-${input.hometown || 'x'}-${input.oneline || 'x'}-${(input.traits || []).join('')}`;
      const rng = mulberry32(hashSeed(seed));
      let bio = await generateBiographyLLM(input).catch(() => null);
      let source = 'llm';
      if (!bio) { bio = genBiographyLocal(input, rng); source = 'local'; }
      return sendJSON(res, 200, { bio, source });
    }

    // 复杂模式：访谈提示（LLM 个性化追问，失败回退字段预置提示）
    if (pathname === '/api/interview-hint' && req.method === 'POST') {
      const { answers, field } = await readJSON(req);
      const sugg = await suggestFollowupLLM(answers, field).catch(() => null);
      if (sugg) return sendJSON(res, 200, { ...sugg, source: 'llm' });
      const f = BIO_FIELDS.find((x) => x.key === field) || BIO_FIELDS[0];
      return sendJSON(res, 200, { followup: f.hint, example: f.hint, source: 'local' });
    }

    if (pathname === '/api/bio-fields') {
      return sendJSON(res, 200, { fields: BIO_FIELDS.map(({ key, label, ask, hint, required }) => ({ key, label, ask, hint, required })) });
    }

    // 特性池（前端掷骰用，参考环世界 trait）
    if (pathname === '/api/traits') {
      return sendJSON(res, 200, { traits: TRAIT_POOL.map(({ name, desc }) => ({ name, desc })) });
    }

    // 固定剧情按总任务书要求暴露在 /demo/replay.json，前端降级时直接读取（带角色过滤）
    if (pathname === '/demo/replay.json') {
      const sess = getSession(req);
      // 如果有有效session且非管理员，读取后过滤数据
      if (sess && !isAdmin(sess)) {
        try {
          const raw = fs.readFileSync(REPLAY, 'utf-8');
          const data = JSON.parse(raw);
          const filtered = filterDataByRole(data, sess);
          return sendJSON(res, 200, filtered);
        } catch {
          // 解析失败则返回原始文件
          return serveFile(res, REPLAY);
        }
      }
      return serveFile(res, REPLAY);
    }

    // ================= 跨日游戏循环（demo2 新增） =================

    // 开局/续玩：以角色名定 uid，同名续档
    if (pathname === '/api/game/start' && req.method === 'POST') {
      const { profile } = await readJSON(req);
      const uid = uidFor(profile);
      const st = await syncGame(uid);
      if (!st.profile && profile) { st.profile = profile; st.anchorISO = new Date().toISOString(); saveGame(st); }
      return sendJSON(res, 200, { uid, state: publicState(st), sync: st._sync });
    }

    if (pathname === '/api/game/state' && req.method === 'GET') {
      const uid = url.searchParams.get('uid') || 'guest';
      const st = await syncGame(uid);
      return sendJSON(res, 200, { uid, state: publicState(st), sync: st._sync });
    }

    // 每日抽签：一天一张，seed 可复现；加权修正——本命类 2.5×、与未解心事相合 1.6×（"签在找你"）
    if (pathname === '/api/game/draw' && req.method === 'POST') {
      const { uid } = await readJSON(req);
      const st = await syncGame(uid || 'guest');
      const today = st.signs.drawn.find((d) => d.day === st.gameDay);
      if (today) return sendJSON(res, 200, { sign: signById(today.signId), already: true, state: publicState(st) });
      const TAG_CAT = { social: 'sky', craft: 'item', biz: 'proverb', recorder: 'pheno', drinker: 'wine', scholar: 'proverb', outsider: 'sky' };
      const youCats = st.profile?.tags?.length ? [TAG_CAT[st.profile.tags[0]]].filter(Boolean) : [];
      const taoCat = [pickTaoEvent(st.uid, st.gameDay).cat]; // 今日天道事件的氛围类也影响抽签
      const openCats = st.confusions.filter((c) => c.status === 'dormant' || c.status === 'active').map((c) => c.cat);
      const sign = drawSignWeighted(`${st.uid}-draw-${st.gameDay}`, rngFrom(`${st.uid}-draw-${st.gameDay}`), {
        residentCats: youCats, openCats: [...openCats, ...taoCat],
      });
      st.signs.drawn.push({ signId: sign.id, day: st.gameDay, deliveredDay: null });
      saveGame(st);
      return sendJSON(res, 200, { sign, already: false, state: publicState(st) });
    }

    // 递签：只能递给自己的角色，每日限一次，隔天生效（夜里日记回响）
    if (pathname === '/api/game/deliver' && req.method === 'POST') {
      const { uid, signId } = await readJSON(req);
      const st = await syncGame(uid || 'guest');
      if (st.signs.delivered.some((d) => d.day === st.gameDay)) {
        return sendJSON(res, 400, { error: '今天已经递过一张签了，让 TA 自己消化消化。' });
      }
      const entry = st.signs.drawn.find((d) => d.signId === signId && !d.deliveredDay);
      if (!entry) return sendJSON(res, 400, { error: '库存里没有这张未递出的签。' });
      entry.deliveredDay = st.gameDay;
      st.signs.delivered.push({ signId, day: st.gameDay });
      saveGame(st);
      return sendJSON(res, 200, { ok: true, sign: signById(signId), state: publicState(st) });
    }

    // 今日记录：受限视角（亲历 / 传闻 / 未知）
    if (pathname === '/api/game/records' && req.method === 'GET') {
      const uid = url.searchParams.get('uid') || 'guest';
      const st = await syncGame(uid);
      const dayData = await dayDataFor(st);
      const view = splitByPerspective(
        dayData.phases.flatMap((p) => p.scenes.map((s) => ({ ...s, _phase: p.id }))),
        dayData.residents,
        { meId: 'you', daySeed: `${st.uid}-view-${st.gameDay}` },
      );
      return sendJSON(res, 200, {
        gameDay: st.gameDay, ...view,
        digest: digestHeadline(view.unseen, view.total),
        characterName: dayData.residents.find((r) => r.id === 'you')?.name || '来客',
      });
    }

    // 镇报对照：客观事实 vs 角色受限视角（双向信息差）
    if (pathname === '/api/game/compare' && req.method === 'GET') {
      const uid = url.searchParams.get('uid') || 'guest';
      const st = await syncGame(uid);
      const dayData = await dayDataFor(st);
      const view = splitByPerspective(
        dayData.phases.flatMap((p) => p.scenes.map((s) => ({ ...s, _phase: p.id }))),
        dayData.residents,
        { meId: 'you', daySeed: `${st.uid}-view-${st.gameDay}` },
      );
      const diary = st.diaries[st.gameDay - 1] || null; // 昨夜日记（TA 的主观加工）
      return sendJSON(res, 200, buildCompare(dayData, view, { gameDay: st.gameDay, diary, taoState: st.taoState }));
    }

    // 入夜（开发模式一键推进 / 生产模式由真实时间触发）：夜间管线 → 跨日
    if (pathname === '/api/game/advance' && req.method === 'POST') {
      const { uid } = await readJSON(req);
      const st = await syncGame(uid || 'guest');
      const dayData = await dayDataFor(st);
      const night = await runNight(st, dayData);
      saveGame(st);
      return sendJSON(res, 200, { ok: true, diary: night.diary, lastNight: st.lastNight, state: publicState(st) });
    }

    // 日记本：跨日连续日记（resident 缺省=主角 you；可指定官方角色）
    if (pathname === '/api/game/diaries' && req.method === 'GET') {
      const uid = url.searchParams.get('uid') || 'guest';
      const rid = url.searchParams.get('resident') || 'you';
      const st = await syncGame(uid);
      let list;
      if (rid === 'you') {
        list = Object.entries(st.diaries).map(([day, d]) => ({ ...d, day: Number(day) })).sort((a, b) => b.day - a.day);
      } else {
        list = Object.entries(st.townDiaries || {})
          .map(([day, m]) => (m[rid] ? { ...m[rid], day: Number(day) } : null))
          .filter(Boolean).sort((a, b) => b.day - a.day);
      }
      const open = st.confusions.filter((c) => c.residentId === rid && (c.status === 'dormant' || c.status === 'active'));
      const shelved = st.confusions.filter((c) => c.residentId === rid && c.status === 'shelved');
      const dayData = await dayDataFor(st);
      const residents = dayData.residents.map((r) => ({ id: r.id, name: r.name, color: r.color, avatar: r.avatar }));
      return sendJSON(res, 200, { diaries: list, openConfusions: open, shelvedConfusions: shelved, gameDay: st.gameDay, residentId: rid, residents });
    }

    // 关系暖度网：官方观测看它选今日看点，用户看数值成长
    if (pathname === '/api/game/relations' && req.method === 'GET') {
      const uid = url.searchParams.get('uid') || 'guest';
      const st = await syncGame(uid);
      const relations = Object.values(st.relations || {})
        .sort((a, b) => Math.abs(b.warmth) - Math.abs(a.warmth));
      return sendJSON(res, 200, { relations, gameDay: st.gameDay });
    }

    // 开发辅助：把现实锚点拨回 N 天前（测试时间同步/补跑用）
    if (pathname === '/api/game/dev-set-anchor' && req.method === 'POST') {
      const { uid, daysAgo = 1 } = await readJSON(req);
      const st = getGame(uid || 'guest');
      st.anchorISO = new Date(Date.now() - Number(daysAgo) * DAY_MS).toISOString();
      saveGame(st);
      return sendJSON(res, 200, { ok: true, anchorISO: st.anchorISO, gameDay: st.gameDay });
    }

    // 命签图鉴
    if (pathname === '/api/game/sign-pool' && req.method === 'GET') {
      return sendJSON(res, 200, { total: SIGN_POOL.length, pool: SIGN_POOL });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return send(res, 405, 'Method Not Allowed', 'text/plain; charset=utf-8');
    }

    // ========== 静态文件鉴权 ==========
    // 登录页面始终允许访问
    if (pathname === '/login.html' || pathname === '/login') {
      return serveFile(res, path.join(PUBLIC, 'login.html'));
    }

    // 投票页面：公开访问（页面内JS检测登录态，未登录自动跳转登录页）
    if (pathname === '/vote.html' || pathname === '/vote') {
      return serveFile(res, path.join(PUBLIC, 'vote.html'));
    }

    // 根路径：未登录返回登录页，已登录返回主SPA
    if (pathname === '/' || pathname === '/index.html') {
      const sess = getSession(req);
      if (!sess) {
        return serveFile(res, path.join(PUBLIC, 'login.html'));
      }
      return serveFile(res, path.join(PUBLIC, 'index.html'));
    }

    // 登录页 Logo 图片：公开访问（未登录时 login.html 需要加载）
    if (pathname === '/assets/img/jiulingzhen-logo.png') {
      return serveFile(res, path.join(PUBLIC, 'assets', 'img', 'jiulingzhen-logo.png'));
    }

    // 其他静态资源（CSS/JS/图片等）：需要鉴权
    if (!pathname.startsWith('/api/') && !pathname.startsWith('/demo/')) {
      const sess = getSession(req);
      if (!sess) {
        return sendJSON(res, 401, { error: '未登录，请先登录', code: 'UNAUTHORIZED' });
      }
    }

    let rel = pathname;
    const target = path.normalize(path.join(PUBLIC, rel));
    if (!target.startsWith(PUBLIC)) return send(res, 403, 'Forbidden', 'text/plain; charset=utf-8');
    serveFile(res, target);
  } catch (err) {
    sendJSON(res, 500, { error: String(err && err.message ? err.message : err) });
  }
});

server.listen(PORT, () => {
  console.log(`[酒镇] Demo 已启动: http://localhost:${PORT}`);
  console.log('[酒镇] 可用账号:');
  for (const [uname, uinfo] of Object.entries(USERS)) {
    console.log(`  - ${uname} / ${uinfo.password}  [${uinfo.roleType}] ${uinfo.roleName || ''}`);
  }
  console.log('[酒镇] 管理员接口: POST /api/bind-role (仅admin可用)');
  console.log('[酒镇] 用户信息接口: GET /api/me');
  console.log('[酒镇] 三种演示模式: 实时模拟(POST /api/simulate) / 固定剧情(/demo/replay.json) / 静态回放');
  console.log('[酒镇] demo2 跨日玩法: /api/game/* (start/draw/deliver/records/advance/diaries)');
});
