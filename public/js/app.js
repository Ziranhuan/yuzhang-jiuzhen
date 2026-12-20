// 酒镇 Demo · 应用入口：路由 / 状态 / 会话保持 / 徽标与提示
import { viewHome, viewCreate, viewSim, viewResult, viewStudio, viewSigns, viewRecords, viewDiary, viewCompare } from './views.js';
import { viewLearn } from './learning.js';
import { fetchReplay, fetchMyResident, fetchCurrentUser, gameStart } from './api.js';

import { normalizeExploration } from './story-exploration.js';
import { buildChoiceDay } from './story-choices.js';

// 旧档没有账号和行动费用，留在原键，避免误认成当前用户的走访记录。
export const ownerName = () => state.currentUser?.username || 'visitor';
const sessionKey = () => 'jiuzhen-nanchang-v5:' + ownerName();
const USER_KEY = 'jiuzhen_user';

export const state = {
  profile: null,      // 用户填写的角色（含生平/模式）
  data: null,         // 当天完整剧情（live 或 replay）
  mode: 'idle',       // 'live' | 'replay' | 'idle'
  visitPerson: null,  // 从首页人物介绍进入
  stance: null,       // 首页立场只影响起点
  learningCache: null, // 浏览器存储不可写时，仍可在当前页面带回学堂进度
  storyBase: null,    // 本次互动的原始日程
  result: null,       // 成果页状态
  avatarParams: null, // 形象工坊捏的「皮」
  studio: null,       // 工坊临时配置
  candidates: null,   // 3D 盲盒原型入库（演示）
  easyBio: null,      // 简易模式生平草稿
  uid: null,          // 跨日存档 id（demo2）
  cleanup: null,      // 路由离开时的清理函数
  currentUser: null,  // 当前登录用户角色信息 { username, roleId, roleName, roleType }
  residentInfo: null, // 当前绑定的居民详细信息（从 /api/my-resident 获取）
};

// 初始化当前用户信息（从 localStorage 读取登录时存储的角色数据）
try {
  const userStr = localStorage.getItem(USER_KEY);
  if (userStr) {
    state.currentUser = JSON.parse(userStr);
  }
} catch { /* 忽略 */ }

// 获取当前用户角色类型
export function getUserRoleType() {
  return state.currentUser?.roleType || 'visitor';
}

// 判断是否为管理员
export function isAdminUser() {
  return state.currentUser?.roleType === 'admin';
}

// 判断是否已绑定居民
export function hasBoundResident() {
  return !!(state.currentUser?.roleId && state.currentUser?.roleType === 'resident');
}

// 判断是否可以切换居民（仅admin）
export function canSwitchResident() {
  return isAdminUser();
}

// 同步最新用户信息（从服务端拉取）
export async function syncUserInfo() {
  try {
    const user = await fetchCurrentUser();
    if (user) {
      state.currentUser = user;
    }
    // 同时获取居民信息
    const resInfo = await fetchMyResident();
    if (resInfo) {
      state.residentInfo = resInfo;
    }
  } catch { /* 忽略 */ }
}

try {
  const saved = JSON.parse(sessionStorage.getItem(sessionKey()) || 'null');
  if (saved && saved.owner === ownerName()) {
    if (saved.data?.choiceStory) {
      const story = saved.data.choiceStory;
      if (story.version !== 5 || !story.exploration || !saved.storyBase) throw new Error('旧版进度');
      saved.data = buildChoiceDay(saved.storyBase, normalizeExploration(story.exploration, ownerName()));
    }
    state.profile = saved.profile || null;
    state.data = saved.data || null;
    state.mode = saved.mode || 'idle';
    state.avatarParams = saved.avatarParams || null;
    state.studio = saved.studio || null;
    state.candidates = saved.candidates || null;
    state.uid = saved.uid || null;
    state.storyBase = saved.storyBase || null;
    state.stance = saved.stance || null;
  }
} catch {
  try {
    const raw = sessionStorage.getItem(sessionKey());
    if (raw) sessionStorage.setItem(sessionKey() + ':backup:' + Date.now(), raw);
  } catch { /* 浏览器存储不可用 */ }
  toast('这份进度无法恢复，已另开一日。');
}

let warned = false;
export function persist() {
  try {
    sessionStorage.setItem(sessionKey(), JSON.stringify({
      owner: ownerName(),
      profile: state.profile, data: state.data, mode: state.mode,
      avatarParams: state.avatarParams, studio: state.studio, candidates: state.candidates, uid: state.uid,
      storyBase: state.storyBase, stance: state.stance,
    }));
  } catch {
    if (!warned) toast('浏览器无法保存进度，刷新前请先完成这一局。');
    warned = true;
  }
}

// 确保跨日存档存在：没 uid 就用当前 profile（或游客）开局
export async function ensureGame() {
  if (state.uid) return state.uid;
  const r = await gameStart(state.profile);
  state.uid = r.uid || 'guest';
  persist();
  return state.uid;
}

export function go(hash) { location.hash = hash; }

export function toast(msg) {
  const wrap = document.getElementById('toast-wrap');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .4s'; }, 3400);
  setTimeout(() => el.remove(), 3900);
  while (wrap.children.length > 4) wrap.firstElementChild.remove();
}

export function refreshBadges() {
  const foot = document.getElementById('footer-meta');
  // 显示当前用户角色信息
  let roleInfo = '';
  if (state.currentUser) {
    roleInfo = ` · ${state.currentUser.roleName || state.currentUser.username}`;
    if (state.currentUser.roleType === 'admin') {
      roleInfo += ' [管理员]';
    } else if (!state.currentUser.roleId) {
      roleInfo += ' [未绑定角色]';
    }
  }
  if (state.data) {
    foot.textContent = `豫章酒镇 · 南昌米酒 · ${state.data.meta.day} · ${state.data.phases.reduce((a, p) => a + p.scenes.length, 0)} 个场景${roleInfo}`;
  } else if (roleInfo) {
    foot.textContent = roleInfo.trim();
  }
}

// 检查并提示未绑定居民
export function checkRoleBinding() {
  if (state.currentUser && !hasBoundResident() && !isAdminUser()) {
    // 未绑定居民的普通用户，提示创建
    toast('当前账户未绑定居民，请先「创建居民」进入小镇');
  }
}

// 路由守卫：未绑定居民的普通用户访问需要数据的页面时，引导到创建页
function guardRoute(path) {
  // 管理员可以访问所有页面
  if (isAdminUser()) return true;
  // 创建页始终可访问
  if (path === '/create' || path === '/learn') return true;
  // 已绑定居民可以访问其他页面
  if (hasBoundResident()) return true;
  // 未绑定居民：只允许访问首页，其他页面引导到创建页
  if (path !== '/') {
    toast('请先创建您的居民角色');
    location.hash = '#/create';
    return false;
  }
  return true;
}

async function ensureData() {
  if (state.data) return true;
  try {
    state.data = await fetchReplay();
    state.mode = 'replay';
    persist(); refreshBadges();
    return true;
  } catch {
    return false;
  }
}

const ROUTES = { '/': viewHome, '/learn': viewLearn, '/create': viewCreate, '/sim': viewSim, '/result': viewResult, '/studio': viewStudio, '/signs': viewSigns, '/records': viewRecords, '/diary': viewDiary, '/compare': viewCompare };

async function route() {
  state.cleanup?.();
  if (state.cleanup3d) { state.cleanup3d(); state.cleanup3d = null; }
  state.cleanup = null;

  const path = (location.hash || '#/').slice(1) || '/';
  const key = ROUTES[path] ? path : '/';

  // 路由守卫：检查是否可以访问该页面
  if (!guardRoute(path)) return;
  const app = document.getElementById('app');
  document.body.dataset.route = key === '/' ? 'home' : key.slice(1);
  app.dataset.route = key === '/' ? 'home' : key.slice(1);

  // 新增四页不需要 replay 数据（自带接口），仅需 create 页跳过
  if (key !== '/create' && !['/signs', '/records', '/diary', '/compare', '/learn'].includes(key)) {
    const ok = await ensureData();
    if (!ok) {
      app.innerHTML = `<div class="gen-stage"><span class="lantern">⚠️</span>
        <h3>剧情数据加载失败</h3>
        <p style="color:var(--ink-soft);font-size:13px;margin:10px 0 18px">请确认服务已启动：<code>node server.js</code>（默认 http://localhost:8080）</p>
        <button class="btn btn-primary" onclick="location.reload()">重试</button></div>`;
      refreshBadges();
      return;
    }
  }

  document.querySelectorAll('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.route === key));

  const view = ROUTES[key]();
  app.innerHTML = view.html;
  view.mount?.(app);
  refreshBadges();
  // 检查角色绑定状态（首次加载时提示）
  if (key !== '/learn') checkRoleBinding();
  // 路由切换应直接回到新场景的入口，避免从上一页的滚动位置掠过半张背景图。
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// 另一个标签页切换账号时，重新按当前用户读取会话与学堂记录。
window.addEventListener('storage', e => {
  if (e.key === USER_KEY || e.key === null) {
    try { if ((JSON.parse(localStorage.getItem(USER_KEY))?.username || 'visitor') !== ownerName()) location.reload(); }
    catch { /* 浏览器拒绝访问存储时继续用本页会话 */ }
  }
});
window.addEventListener('hashchange', route);
route();

