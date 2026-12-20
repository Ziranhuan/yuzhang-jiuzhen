import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROFILES, TAGS, USER_SCENES, USER_DIARIES, VARIANTS } from './pools.js';
import { BIO_FIELDS, genBiographyLocal, fillBiographyGaps, bioToCharacter } from './bio.js';
import { enrichWithLLM, generateBiographyLLM } from './llm.js';

const HERE = fileURLToPath(new URL('.', import.meta.url)); // …/engine/
const REPLAY_PATH = path.join(HERE, '..', 'demo', 'replay.json');

// ---------- 可复现随机 ----------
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

// ---------- 工具 ----------
const deepClone = (o) => JSON.parse(JSON.stringify(o));
function fill(str, user) {
  return String(str).replaceAll('{name}', user.name);
}
function deepFill(obj, user) {
  const s = JSON.stringify(obj, (k, v) => (typeof v === 'string' ? fill(v, user) : v));
  return JSON.parse(s);
}
// 全局数字口径替换，保证种子变体下各处文案一致
function alignNumbers(obj, v) {
  const cnGap = { 5800: '五千八', 6800: '六千八', 7800: '七千八' }[v.tuitionGap] || '六千八';
  let s = JSON.stringify(obj);
  s = s.replaceAll('91 比 11', `${v.agreeVotes} 比 ${v.againstVotes}`);
  s = s.replaceAll('91 票', `${v.agreeVotes} 票`);
  s = s.replaceAll('六千八', cnGap);
  return JSON.parse(s);
}

function resolveTag(input) {
  const tags = Array.isArray(input.tags) ? input.tags : [];
  for (const t of tags) {
    const hit = TAGS.find((x) => x.id === t || x.label === t);
    if (hit) return hit.id;
  }
  return 'recorder';
}

// ---------- 角色补全（任务书阶段4-1）：一句话/标签原型 或 生平驱动 ----------
export function completeCharacter(input, profile, rng) {
  const user = {
    id: 'you',
    name: (input.name || '').trim() || '来客',
    age: Number(input.age) > 0 ? Number(input.age) : 26,
    job: (input.job || '').trim() || profile.job,
    color: input.avatarParams?.cloth || '#6b5b95',
    avatar: 'assets/img/c-you.svg',
    avatarParams: input.avatarParams || null,
    goal: profile.goal,
    flaw: profile.flaw,
    bottom: profile.bottom,
    secret: profile.secret,
    voice: profile.voice,
    relations: [
      { with: 'su', desc: '镇里第一个跟我说话的人' },
      { with: 'bai', desc: '老在酿坊门口蹲着的小孩' }
    ],
    tags: ['新镇民'],
    playerResident: true,  // 标记为玩家创建的居民（区别于系统NPC）
  };

  // 生平管线：简易(AI代写) / 复杂(访谈补全) → 结构化7段生平 → 内核
  const easy = input.mode !== 'bio';
  let bio = null;
  if (easy) {
    bio = input.bio?.birth ? { ...input.bio } : null; // 前端已生成好的生平（可能经用户编辑）
    if (!bio && input.bio && Object.keys(input.bio).length) bio = fillBiographyGaps(input.bio, input, rng);
  } else {
    bio = fillBiographyGaps(input.bio || {}, input, rng);
  }
  user.bio = bio;
  if (bio) {
    const core = bioToCharacter(bio, profile);
    user.goal = core.goal;
    user.secret = core.secret;
    user.flaw = core.flaw;
    user.bottom = core.bottom;
    user.voice = core.voice;
  }
  return user;
}

// 生平 → 额外剧情：入镇自述场景（注入清晨阶段）
function bioIntroScene(user) {
  const bio = user.bio;
  if (!bio) return null;
  const turningShort = String(bio.turning || '').replace(/。$/, '');
  return {
    id: 'u0',
    type: 'dialog',
    place: 'street',
    who: 'you',
    title: '新居民 · 入镇自述',
    text: `${user.name} 在老街茶摊前坐下，行李箱立在脚边。按镇上的老规矩，新居民要跟街坊讲一段自己的来历。`,
    lines: [
      { who: '茶摊老板', line: '新来的？先喝口茶。讲讲呗，从哪儿来，为什么来？' },
      { who: 'you', line: `我叫${user.name}，${String(bio.birth || '').slice(0, 30)}。${turningShort.slice(0, 50)}——所以，我来了酒镇。` },
    ],
    changes: [
      { kind: 'status', who: 'you', text: '带着一段完整的人生入镇——镇民们记住了这个名字。' },
    ],
  };
}

// ---------- 主流程 ----------
export async function simulate(input = {}) {
  const seedStr = input.seed != null ? String(input.seed) : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const rng = mulberry32(hashSeed(seedStr));

  const base = deepClone(JSON.parse(fs.readFileSync(REPLAY_PATH, 'utf8')));
  const tagId = resolveTag(input);
  const profile = PROFILES[tagId] || PROFILES.recorder;
  const user = completeCharacter(input, profile, rng);

  // 可选 LLM 增强（简易模式下未提供生平则尝试 LLM 代写；失败回退本地拼装）
  // skipLLM：跨日循环接口（records/advance）走纯本地池，白天零 LLM 调用，永不阻塞
  let usedLLM = false;
  if (!input.skipLLM && user.mode !== 'bio' && !user.bio && input.wantBio !== false) {
    const llmBio = await generateBiographyLLM({ ...input, tags: input.tags }).catch(() => null);
    if (llmBio) { user.bio = llmBio; usedLLM = true; }
    else user.bio = genBiographyLocal(input, rng);
  }
  if (!input.skipLLM) {
    const llmCore = await enrichWithLLM(input).catch(() => null);
    if (llmCore && !user.bio) {
      user.goal = llmCore.goal;
      user.secret = llmCore.secret;
      user.voice = llmCore.voice;
      usedLLM = true;
    }
  }

  // 1) 替换用户居民档案
  base.residents = base.residents.map((r) => (r.id === 'you' ? user : r));

  // 2) 摘掉固定剧情里的默认用户场景，换成按标签挑选的场景（深度填充 {name}）
  const userScenes = USER_SCENES[tagId] || USER_SCENES.recorder;
  const filledScenes = deepFill(userScenes, user);
  const byPhase = new Map();
  for (const item of filledScenes) {
    if (!byPhase.has(item.phase)) byPhase.set(item.phase, []);
    byPhase.get(item.phase).push(item.scene);
  }
  for (const phase of base.phases) {
    const slot = typeof phase.userSlot === 'number' ? phase.userSlot : phase.scenes.length;
    const rest = phase.scenes.filter((s) => s.who !== 'you');
    const inject = byPhase.get(phase.id) || [];
    phase.scenes = [...rest.slice(0, slot), ...inject, ...rest.slice(slot)];
    delete phase.userSlot;
  }

  // 2.5) 生平驱动：清晨开头插入「入镇自述」，让新居民当街讲一遍来历
  const intro = bioIntroScene(user);
  if (intro) {
    const dawn = base.phases.find((p) => p.id === 'dawn');
    dawn.scenes.splice(Math.min(1, dawn.scenes.length), 0, intro);
  }

  // 3) 种子变体：票数 / 涨粉 / 在线 / 私信 / 学费缺口
  const v = {
    agreeVotes: VARIANTS.agreeVotes(rng),
    againstVotes: VARIANTS.againstVotes(rng),
    fansGain: VARIANTS.fansGain(rng),
    onlinePeak: VARIANTS.onlinePeak(rng),
    dmCount: VARIANTS.dmCount(rng),
    tuitionGap: VARIANTS.tuitionGap(rng),
  };
  const fansWan = (v.fansGain / 10000).toFixed(1);
  const onlineWan = (v.onlinePeak / 10000).toFixed(1);
  const gap = String(v.tuitionGap);

  const dusk = base.phases.find((p) => p.id === 'dusk');
  const voteScene = dusk && dusk.scenes.find((s) => s.id === 'k7');
  if (voteScene) {
    voteScene.text = `唱票。白粉笔在祠堂黑板上画「正」字，一笔一笔。天井直播在线人数一路爬升，弹幕全是「留」。最终：赞成留在原址 ${v.agreeVotes} 票，赞成迁建 ${v.againstVotes} 票。老酒坊，留下。陈守酿朝全镇鞠了一躬，腰弯得很低。`;
  }
  const noon = base.phases.find((p) => p.id === 'noon');
  const baiScene = noon && noon.scenes.find((s) => s.id === 'n4');
  if (baiScene) {
    baiScene.text = `白露在三两居角落写作业，邮递员在门口喊她名字。挂号信，省城大学，发酵工程。她当场哭出来，又立刻把信塞回书包——学费还差 ${gap} 元，这话她说不出口。罗三两看在眼里，转身进了后厨，掀开了柜台第三块砖。`;
  }
  const night = base.phases.find((p) => p.id === 'night');
  const suScene = night && night.scenes.find((s) => s.id === 't2');
  if (suScene) {
    suScene.text = `苏小满瘫在民宿门槛上复盘：单日涨粉 ${fansWan} 万，直播间最高在线 ${onlineWan} 万，收到 ${v.dmCount} 条「怎么来酒镇」的私信。她把签名改成：「酒镇，一个把家守住了的地方。」`;
  }
  const luoScene = night && night.scenes.find((s) => s.id === 't1');
  if (luoScene) {
    luoScene.text = `罗三两把红纸袋塞给白露：两万是退回的脏钱添干净的，${gap} 元是封坛钱。「酒镇的娃出息了要封坛，这坛钱我先垫。学费不够的部分，算三两居入股你这个人——学成回来，酒单上第一瓶你酿。」白露捧着纸袋，这次哭出了声。`;
  }

  // 4) 同步镇报与日记的口径
  base.townPaper.headline = `老酒坊去留，全镇做主：陈家米酒作坊听证表决，${v.agreeVotes} 比 ${v.againstVotes} 留在原址`;
  base.townPaper.cols[0].body = `今日 18 时，陈氏祠堂召开陈家米酒作坊迁建听证会，镇民代表 102 人出席。川上文旅代表陈述迁建方案后，评估顾问顾一夜当众公布调研记录：新址方案缺少传习空间和学徒安排，建议先补齐后再讨论迁建。经唱票，赞成留在原址 ${v.agreeVotes} 票，迁建 ${v.againstVotes} 票。镇酒厂表示尊重表决结果。`;
  base.townPaper.cols[2].body = `镇民苏小满账号「酒镇小满」上午直播被平台限流，其 47 秒短视频经镇民接力转发后于中午破圈。晚间听证直播最高在线 ${v.onlinePeak} 人，单日涨粉 ${v.fansGain} 人。苏小满当日拒绝某公司五万元删视频合作。`;

  const suDiary = base.diaries.find((d) => d.residentId === 'su');
  if (suDiary) suDiary.entries[1] = `但是！白露举灯举到手抖都没放下（她居然全看过我的直播？！），全镇帮我转发（包括护士长！），在线破${onlineWan}万（历史新高是今天的10倍）`;
  const luoDiary = base.diaries.find((d) => d.residentId === 'luo');
  if (luoDiary && typeof luoDiary.entries[1] === 'object') {
    luoDiary.entries[1].amount = `${gap} 元 + 400`;
  }
  const baiDiary = base.diaries.find((d) => d.residentId === 'bai');
  if (baiDiary) baiDiary.entries[0] = `通知书到了（写到这里划掉，又写）通知书到了！！发酵工程！！可是学费差${gap}，这行字写了删删了写，跟哪个说嘞。`;

  base.wine.storySource = `来自 18:00 祠堂听证会——${v.agreeVotes} 比 ${v.againstVotes}，全镇替作坊做了一回主。首批瓶身编号对应当日表决票数。`;

  // 5) 用户日记（按标签文案；有生平则首条引用生平，形成「过去→今天」闭环）
  const youDiary = base.diaries.find((d) => d.residentId === 'you');
  if (youDiary) {
    youDiary.title = `${user.name} 的一日手记`;
    youDiary.styleNote = user.voice;
    const entries = deepFill(USER_DIARIES[tagId] || USER_DIARIES.recorder, user);
    if (user.bio) {
      entries.unshift(`睡前把行李箱立好，才想起来这一路：${String(user.bio.birth || '').slice(0, 24)}……${String(user.bio.turning || '').slice(0, 40)}。现在人在酒镇了——上半场的账，下半场接着算。`);
    }
    youDiary.entries = entries;
  }

  // 6) 收口数字口径 + 元信息
  const out = alignNumbers(base, v);
  out.meta = {
    ...out.meta,
    mode: 'live',
    engine: 'local-v1',
    seed: seedStr,
    usedLLM,
    primaryTag: tagId,
    createdAt: new Date().toISOString(),
  };
  return out;
}
