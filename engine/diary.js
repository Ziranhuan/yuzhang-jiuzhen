// 酒镇 demo2 · 夜间日记（签名式开头 + 六载体 + 命签回响 + 困惑埋设/发酵/搁置/落幕）
// 设计原则：
// 1. 日记每天写，文风即人设——六个角色六种载体，一眼认出是谁写的
// 2. **签名式开头**：每篇日记第一句必须是角色的标志性句式——
//    分发端（短视频/小红书图文）排版会归零，但开头一句让人一秒认出是谁（防稀释）
// 3. 命签回响：前一天递的签，今晚日记里"灵光一现"——但怎么消化全看角色性格；
//    本命签（共鸣）有专属剧情行；与前一日的签成组合对时触发组合事件
// 4. 困惑按状态机写进日记：埋下 / 发酵 / 落幕 / **搁置（没有答案）**
// 5. 日记即长期记忆的固化仪式：写进日记的版本替代原始流水账

import { rngFrom, pick } from './rng.js';
import { signById, RESONANCE, comboLine } from './signs.js';

// ---------- 签名式开头（分发签名制度：第一句 = 标志性句式） ----------
const SIGNATURES = {
  chen: ['卯时二刻，酿坊潮气重', '辰时，曲香正紧', '酉时收工，酒未入口'],
  su: ['家人们，今日份小满复盘——', '数据播报开始：', '镇子今天有点东西，逐条说——'],
  luo: ['今日应收三笔，赊一笔', '开门见喜，账上先记三笔', '客官里边请，账我先记着'],
  gu: ['记录人：顾一夜。观测开始。', '样本编号 Gu-今日，变量已知。', '今日观测，如下——'],
  bai: ['今天（划掉）又是重要的一天', '今天的事，得从早上的雾说起', '老师讲的没记住，镇上的事记了一整页'],
  you: ['致某位房客：今晚的酒镇替你把灯留着', '致某位房客：灯还亮着，饭还温着', '致某位房客：镇上今日无事，除了想给你写这封信'],
};

export function signatureLine(residentId, rng) {
  return pick(SIGNATURES[residentId] || SIGNATURES.you, rng);
}

// ---------- 六种日记载体 ----------
const CARRIERS = {
  chen: {
    note: '毛笔手记 · 按时辰 · 无标点',
    render(ctx) {
      const rows = [ctx.signature, ...ctx.fragments.map((f) => `${f.time} ${f.text}`)];
      if (ctx.tao) rows.push(`亥时 镇上有事 ${ctx.tao.line}`);
      if (ctx.signEcho) rows.push(ctx.signEcho.resonantLine ? `戌时 ${ctx.signEcho.resonantLine}` : `戌时 心里有句旧话 「${ctx.signEcho.name}」 由它去`);
      if (ctx.combo) rows.push(`亥时 ${ctx.combo}`);
      if (ctx.confusion) {
        if (ctx.confusion.op === 'seed') rows.push('亥时 有一事未明 先记下');
        if (ctx.confusion.op === 'ferment') rows.push('亥时 那事仍未明');
        if (ctx.confusion.op === 'shelve') rows.push('亥时 那事 不提了');
        if (ctx.confusion.op === 'resolve') rows.push(`亥时 事明 ${ctx.confusion.line}`);
      }
      rows.push('酒未入口');
      return rows.join('\n');
    },
  },
  su: {
    note: '手机备忘录 · 数据括号',
    render(ctx) {
      const rows = [ctx.signature, ...ctx.fragments.map((f) => `${f.text}(详版明天发)`)];
      if (ctx.tao) rows.push(`${ctx.tao.line}(镇上大事件 先记一笔)`);
      if (ctx.signEcho) rows.push(ctx.signEcho.resonantLine || `今日份玄学:「${ctx.signEcho.name}」——${ctx.signEcho.hook}(这签有点东西)`);
      if (ctx.combo) rows.push(`联动彩蛋!:${ctx.combo}`);
      if (ctx.confusion) {
        if (ctx.confusion.op === 'seed') rows.push(`有一件事想不明白:「${ctx.confusion.text}」(不想了 明天再说)`);
        if (ctx.confusion.op === 'ferment') rows.push('还在想那件事(想到一半困了)');
        if (ctx.confusion.op === 'shelve') rows.push('那件事就算了吧(不是忘了 是搁下了)');
        if (ctx.confusion.op === 'resolve') rows.push(`那件事想通了！${ctx.confusion.line}(开心值+100)`);
      }
      rows.push('今日小满结论: 留在镇上的日子，都是好日子🥲');
      return rows.join('\n');
    },
  },
  luo: {
    note: '账本 · 借贷四栏',
    render(ctx) {
      const rows = [ctx.signature, '【今日流水】', ...ctx.fragments.map((f) => `进项：${f.text}`)];
      if (ctx.tao) rows.push(`浮记：${ctx.tao.line}此事计入人情账。`);
      if (ctx.signEcho) rows.push(ctx.signEcho.resonantLine || `浮记：心里冒出一句「${ctx.signEcho.name}」——${ctx.signEcho.hook}。此句不记账，记心里。`);
      if (ctx.combo) rows.push(`并注：${ctx.combo}`);
      if (ctx.confusion) {
        if (ctx.confusion.op === 'seed') rows.push(`呆账：${ctx.confusion.text}（何时收回本，未知）`);
        if (ctx.confusion.op === 'ferment') rows.push('呆账依旧：那事还没想明白（利息一天天涨）');
        if (ctx.confusion.op === 'shelve') rows.push('呆账转表外：那事不挂账了（偶尔还是会想起）');
        if (ctx.confusion.op === 'resolve') rows.push(`销账：${ctx.confusion.line}`);
      }
      rows.push('结余：作坊还在，账就还是活账。');
      return rows.join('\n');
    },
  },
  gu: {
    note: '实验记录 · 时间戳',
    render(ctx) {
      const rows = [ctx.signature, ...ctx.fragments.map((f) => `[${f.time}] 观测：${f.text}`)];
      if (ctx.tao) rows.push(`[23:20] 事件变量：${ctx.tao.line}纳入观测。`);
      if (ctx.signEcho) rows.push(ctx.signEcho.resonantLine || `[22:14] 非受控变量：脑内出现「${ctx.signEcho.name}」(${ctx.signEcho.hook})。归因：待验证。`);
      if (ctx.combo) rows.push(`[22:40] 交叉变量：${ctx.combo}`);
      if (ctx.confusion) {
        if (ctx.confusion.op === 'seed') rows.push(`[23:00] 异常项：「${ctx.confusion.text}」。暂无法归因，列为开放问题。`);
        if (ctx.confusion.op === 'ferment') rows.push('[23:40] 开放问题仍未闭合。样本量不足，继续观测。');
        if (ctx.confusion.op === 'shelve') rows.push('[23:50] 该问题标记为：不予闭合。样本如此。');
        if (ctx.confusion.op === 'resolve') rows.push(`[23:55] 闭合。${ctx.confusion.line}`);
      }
      rows.push('[00:00] 今日结论：数据会撒谎，记录不会。');
      return rows.join('\n');
    },
  },
  bai: {
    note: '作业本 · 划掉重写',
    render(ctx) {
      const rows = [ctx.signature, ...ctx.fragments.map((f) => `今天${f.text}（划掉，重来）今天${f.text.slice(0, Math.max(4, f.text.length - 6))}，反正挺重要。`)];
      if (ctx.tao) rows.push(`镇上的大事：${ctx.tao.line}（这条我要抄给同桌）。`);
      if (ctx.signEcho) rows.push(ctx.signEcho.resonantLine || `老师说不能迷信，可是「${ctx.signEcho.name}」这一签（划掉）写都写了：${ctx.signEcho.hook}。`);
      if (ctx.combo) rows.push(`还有一件事：${ctx.combo}`);
      if (ctx.confusion) {
        if (ctx.confusion.op === 'seed') rows.push(`有个事不知道该跟谁说：「${ctx.confusion.text}」（划掉）算了写了又写。`);
        if (ctx.confusion.op === 'ferment') rows.push('那个问题还是没想通（划掉）其实是不敢想通。');
        if (ctx.confusion.op === 'shelve') rows.push('那件事（划掉）（划掉）（这一行没有再写）');
        if (ctx.confusion.op === 'resolve') rows.push(`想通了！！${ctx.confusion.line}（这句没有划掉）`);
      }
      rows.push('作坊留下了。我也想留下来学酿。这句是写给自己的。');
      return rows.join('\n');
    },
  },
  you: {
    note: '房客留言卡',
    render(ctx) {
      const rows = [ctx.signature, ...ctx.fragments.map((f) => `· ${f.text}`)];
      if (ctx.tao) rows.push(`· 镇上有桩事：${ctx.tao.line}`);
      if (ctx.signEcho) rows.push(ctx.signEcho.resonantLine || `· 你留的那张签「${ctx.signEcho.name}」，我揣了一整天——${ctx.signEcho.hook}。是不是这个意思？我按我的意思懂了。`);
      if (ctx.combo) rows.push(`· 还有桩巧事：${ctx.combo}`);
      if (ctx.confusion) {
        if (ctx.confusion.op === 'seed') rows.push(`· 有件事想不明白：「${ctx.confusion.text}」。先搁着，不急。`);
        if (ctx.confusion.op === 'ferment') rows.push('· 那件事还搁着。镇子越热闹，它越清楚。');
        if (ctx.confusion.op === 'shelve') rows.push('· 那件事，后来也没个结果。不是忘了，是搁下了。');
        if (ctx.confusion.op === 'resolve') rows.push(`· 那件事有下文了。${ctx.confusion.line}`);
      }
      rows.push('—— 明天见。');
      return rows.join('\n');
    },
  },
};

// 各角色消化命签的方式（性格决定：揣着 / 说出去 / 验证 / 行动）
const DIGEST_HINT = {
  chen: '陈守酿没说破，只是当晚多看了一眼酿坊。',
  su: '苏小满把它发进了直播间预告。',
  luo: '罗三两念叨了一路，逢人就问吉不吉。',
  gu: '顾一夜抄进了笔记本，页码折了角。',
  bai: '白露把这几个字写在作业本最背面。',
};

// ---------- 官方观测素材包（社媒可直接发布的格式） ----------
// 官方角色由官方人员观测：日记是素材源，socialPost 是"复制即发"的成品——
// 签名式开头锁定身份 + 当日关键词提炼 + 专属话题 + AIGC 合规标识（策划书 §2.3）
const SOCIAL_TAGS = {
  chen: ['#米酒酿造师手记', '#酒镇日常'],
  su: ['#酒镇小满', '#小镇生活图鉴'],
  luo: ['#三两居账本', '#酒镇故事会'],
  gu: ['#酿坊观测日志', '#数据会撒谎记录不会'],
  bai: ['#白露的作业本', '#酒镇的娃'],
};

function buildSocial({ resident, fragments, signEcho, confusion, tao, signature, day }) {
  // 事件钩子优先级：本命签回响 > 天道事件附记（官方日记=传播媒介，事件标题就是钩子） > 心事 > 流水
  const quote = signEcho
    ? `「${signEcho.name}」——${signEcho.hook}`
    : tao?.line
      ? tao.line
      : confusion
        ? `「${confusion.text}」`
        : fragments[0]?.text || '';
  const body = `${signature} ${fragments.map((f) => f.text).join('；')}。${quote ? `今日一词：${quote}` : ''}`.slice(0, 150);
  return {
    text: body,
    quote,
    hashtags: [...(SOCIAL_TAGS[resident.id] || []), '#酒镇日记'],
    day,
    note: '官方镇民观测素材 · AIGC 辅助生成，发布前需人工校订',
  };
}

// ---------- 主入口：为一名角色生成当晚日记 ----------
// ctx: { resident, day, dayData, confusionNote, signId, prevSignId, tao, seed }
// tao: 天道事件附记 { role: host/witness/hearsay, line, stance } —— 角色对当日事件的"在场证词"
export function generateNightDiary({ resident, day, dayData, confusionNote = null, signId = null, prevSignId = null, tao = null, seed = '' }) {
  const rng = rngFrom(`${seed}-diary-${resident.id}-${day}`);
  const carrier = CARRIERS[resident.id] || CARRIERS.you;

  // 1) 签名式开头（分发签名制度：第一句锁定身份）
  const signature = signatureLine(resident.id, rng);

  // 2) 当日流水：挑该角色在场的 1~2 场，转成一句带时辰的短素材
  const scenes = (dayData?.phases || []).flatMap((p) => p.scenes.map((s) => ({ ...s, _phase: p.id })));
  const PHASE_TIME = { dawn: '卯时', morning: '辰时', noon: '午时', afternoon: '未时', dusk: '酉时', night: '戌时' };
  const mine = scenes.filter((s) => presentIds(s).includes(resident.id));
  const fragments = mine.slice(0, 2).map((s) => ({
    time: PHASE_TIME[s._phase] || '巳时',
    place: dayData?.places?.[s.place]?.name || '',
    text: shortLine(s, resident, rng),
  }));
  if (!fragments.length) {
    fragments.push({ time: '酉时', place: '老街', text: '寻常一日，走了一遍老街，闻了一路酒香' });
  }

  // 3) 命签回响（灵光一现）：本命签有专属剧情行；只织入意象，不安排行为
  let signEcho = null;
  if (signId) {
    const sign = signById(signId);
    if (sign) {
      const res = RESONANCE[resident.id] || {};
      const resonantLine = res.lines?.[sign.id] || null;
      const resonant = !!resonantLine || (res.cats || []).includes(sign.cat);
      signEcho = { id: sign.id, name: sign.name, hook: sign.hook, cat: sign.cat, tier: sign.tier, resonant, resonantLine };
    }
  }

  // 4) 组合事件：今日递的签 × 前一日抽的签 成对时触发
  const combo = comboLine(signId, prevSignId);

  // 5) 困惑注记（状态机算好的 op：seed / ferment / shelve / resolve）
  const confusion = confusionNote
    ? { op: confusionNote.op, text: confusionNote.text, line: confusionNote.line, path: confusionNote.path }
    : null;

  const text = carrier.render({ signature, fragments, signEcho, combo, confusion, tao });

  const diary = {
    day,
    residentId: resident.id,
    carrier: carrier.note,
    signature,
    text,
    signEcho,
    combo: combo || null,
    confusion,
    tao: tao?.line ? { role: tao.role || null, line: tao.line, stance: tao.stance ?? null, resonant: tao.resonant ?? null } : null,
    digestHint: signEcho
      ? (signEcho.resonant
        ? `这张签是 TA 的本命签——TA 比平时更往心里去了。`
        : (DIGEST_HINT[resident.id] || 'TA 把这句话揣进了心里，至于什么时候用——看 TA 自己。'))
      : null,
    createdAt: new Date().toISOString(),
  };
  if (resident.id !== 'you') {
    diary.socialPost = buildSocial({ resident, fragments, signEcho, confusion, tao, signature, day });
  }
  return diary;
}

function presentIds(scene) {
  const set = new Set();
  if (scene.who) set.add(scene.who);
  for (const l of scene.lines || []) if (l.who) set.add(l.who);
  for (const c of scene.changes || []) { if (c.who) set.add(c.who); if (c.target) set.add(c.target); }
  set.delete('town');
  return [...set];
}

// 把一场场景压成该角色视角的一句短素材（带一点角色滤镜）
function shortLine(scene, resident, rng) {
  const base = scene.text || (scene.lines || []).map((l) => l.line).join('；') || scene.title || '出了一桩事';
  const trimmed = String(base).replace(/[。！？」』]$/, '').slice(0, 24);
  const FILTERS = {
    chen: [`${trimmed}，人心都在酒里`, `${trimmed}，看的人多懂的人少`, `${trimmed}，火候还差着`],
    su: [`${trimmed}——这条必须记下来`, `${trimmed}，素材感爆棚`, `${trimmed}，评论区要炸`],
    luo: [`${trimmed}，这笔能记人情账`, `${trimmed}，热闹就是生意`, `${trimmed}，白看的热闹也是钱`],
    gu: [`${trimmed}（样本 1，待复核）`, `${trimmed}，变量太多先记录`, `${trimmed}，与我的报告相关`],
    bai: [`${trimmed}，我看了好久`, `${trimmed}，手心出了汗`, `${trimmed}，原来大人的事是这样的`],
    you: [`${trimmed}，替你看了`, `${trimmed}，走不开眼`, `${trimmed}，镇上的日子真快`],
  };
  return pick(FILTERS[resident.id] || FILTERS.you, rng);
}
