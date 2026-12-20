// 酒镇 demo2 · 天道引擎 v2（种子事件只注入一个角色，传播自然发生）
// 设计（情人节派对模式）：
// 1. 每天从事件库确定性轮转抽取一帧（uid 洗牌环 → 相邻两天必不同，不同用户顺序不同）
// 2. 种子（一个念头）只注入宿主一人：天道不下指令给全镇，只往一个人心里塞一件事
// 3. 三节拍：起念（宿主独有）→ 传播（宿主找一位关系角色，话说一半）→ 发酵（议论公开化，结局不给）
// 4. 天道约束（策划书 §2.2）：每帧带发生原因 / 受影响的人 / 不处理的代价；openResult 天道不定结局
// 5. 其余全部交给现有机制涌现：受限视角过滤 / 传闻失真 / 镇报加一版 / 对照页第四条 / 隔天日记

import { rngFrom } from './rng.js';

// ---------- 事件帧库（每帧：念头 + 三节拍 + 镇报一版 + 因果代价） ----------
export const TAO_EVENTS = [
  {
    id: 'thank-feast',
    title: '谢坊宴之议',
    cat: 'wine',
    prefer: ['luo', 'su'],
    spreadCands: ['su', 'bai', 'luo', 'chen'],
    because: '三年前全镇凑钱救三两居的情分，一直没正经还过',
    cost: '没人张罗，这个开坛节就冷清过去了；欠着的人情，越欠越不敢提',
    beats: [
      { phase: 'morning', place: 'sanliang', type: 'act',
        text: '{hostName}在三两居后院翻出一挂积灰的红灯笼，拍了拍灰。心里那件事定了形状——开坛节前夜，办一场全镇的谢坊宴：谢坊，也谢人' },
      { phase: 'afternoon', spread: true, place: 'street', type: 'dialog',
        text: '{hostName}在老街拦住了{spreadName}，把想法说了一半，又咽回去一半',
        lines: [
          { who: 'host', line: '有个事……你先别声张。开坛节前夜，我想把全镇请到一起吃顿饭——账，我先认。' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'dusk', place: 'street', type: 'event',
        text: '话还是传开了。老街上三三两两都在问：谢坊宴，真办？谁掌勺？钱从哪出？问的人多，应的人也多，就是没人拍板' },
    ],
    paper: { title: '谢坊宴之议', body: '镇上有闻，开坛节前夜或设谢坊宴一场，{hostName}有意张罗。宴席未定，人情先行——本报名为「镇事」，持续跟进。' },
    spreadReactions: ['……好事啊。算我一个，钱按人头摊', '行是行，可你别把账全揽自己身上', '这话你可算说出口了——我等它半年了'],
  },
  {
    id: 'lost-notes',
    title: '少了一页笔记',
    cat: 'item',
    prefer: ['gu', 'chen'],
    spreadCands: ['gu', 'chen', 'bai'],
    because: '顾一夜的检测笔记连月来被多人翻过，酿坊钥匙也一直在条凳上轮着挂',
    cost: '若查不清，工艺记录的公信力存疑——听证会那套数字，从此没人敢信',
    beats: [
      { phase: 'morning', place: 'library', type: 'act',
        text: '{hostName}翻检笔记时停住了：工序复查那页，齐着装订线被撕走了。撕口很新' },
      { phase: 'afternoon', spread: true, place: 'jiaofang', type: 'dialog',
        text: '{hostName}捏着笔记本去酿坊，找{spreadName}问了一句——问得很轻',
        lines: [
          { who: 'host', line: '昨晚锁门，是谁最后走的？我少了一页东西。不追，我只是想知道它去了哪。' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'night', place: 'street', type: 'event',
        text: '「笔记本少了一页」这话在天井里过了三道嘴，版本已经变成「检测报告被人换了」。真相没动静，猜测先跑了起来' },
    ],
    paper: { title: '一页笔记的下落', body: '有人反映米酒作坊检测笔记缺页一页，去向待查。镇报提醒：数据之事，以原件为准——传闻不足为凭。' },
    spreadReactions: ['……我没有拿。但我知道那页写了什么，你要听吗', '撕笔记这种事，这镇上我做不出来——但咱们都想想，谁最怕那页'],
  },
  {
    id: 'old-well',
    title: '老井的水位',
    cat: 'pheno',
    prefer: ['chen', 'bai'],
    spreadCands: ['chen', 'bai', 'luo'],
    because: '入夏以来酿坊冷却用水翻倍，没人算过井的账',
    cost: '井若真见底，老街半条街的吃水都要改道——这不是玄学，是账',
    beats: [
      { phase: 'dawn', place: 'street', type: 'act',
        text: '{hostName}打水时多看了井绳一眼：湿痕比上个月浅了三指。往上数了数井砖，心里咯噔一下' },
      { phase: 'noon', spread: true, place: 'sanliang', type: 'dialog',
        text: '{hostName}把{spreadName}拉到井边，只让看，不让说',
        lines: [
          { who: 'host', line: '你看这水位。别声张，先记着——是不是酿坊抽的，得有人去问，也得有人去算。' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'afternoon', place: 'street', type: 'event',
        text: '井边打水的人开始互相打听各家的水缸。有人说是天旱，有人说是酿坊——两种说法都还没人证实' },
    ],
    paper: { title: '老井水位之问', body: '老街水井水位较往期偏低，原因待核（天旱或用水增量）。镇酒厂表示愿配合核算用水。井账也是人情账。' },
    spreadReactions: ['……我昨天就发现了，没敢说', '要真是酿坊抽的，也得先把账摆出来，别猜'],
  },
  {
    id: 'jar-buyer',
    title: '收坛子的外乡人',
    cat: 'item',
    prefer: ['luo', 'su'],
    spreadCands: ['luo', 'su', 'chen'],
    because: '城里复古风正盛，老酒坛在收藏市场成了俏货',
    cost: '坛子散出去容易，老街酒镇的家底散一件少一件；可拒绝现钱，谁替过日子的人着想',
    beats: [
      { phase: 'morning', place: 'street', type: 'act',
        text: '一个操外地口音的贩子挨家看老酒坛，出的价一家比一家高。{hostName}站在自家门槛上，没让那人进门，也没赶人走' },
      { phase: 'afternoon', spread: true, place: 'sanliang', type: 'dialog',
        text: '{hostName}跟{spreadName}咬耳朵：那人出的价，够白露两年学费',
        lines: [
          { who: 'host', line: '坛子是他家的旧物，可价钱是真诱人。卖不卖，各家自己定——我就问一句：这镇上还剩几口老坛？' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'dusk', place: 'street', type: 'event',
        text: '天黑前，贩子的三轮车上空着走了。也有人追出去问了价——谁家动了心，没人承认，也没人否认' },
    ],
    paper: { title: '收坛人过镇', body: '今日有外地商贩在老街收购旧酒坛，出价较高，暂无成交。老坛之价在人心，不在行情——本报仅记录，不作主张。' },
    spreadReactions: ['多少钱？……我就随便问问', '坛在，魂就在。这话我说给能听懂的人'],
  },
  {
    id: 'night-class',
    title: '条凳夜课',
    cat: 'proverb',
    prefer: ['bai', 'gu'],
    spreadCands: ['bai', 'gu', 'su'],
    because: '镇上娃的暑假作业没人管，白露自己也是刚考完的人',
    cost: '这个夏天过去，课就补不回来了；错过了的人，冬天还要再错一遍',
    beats: [
      { phase: 'morning', place: 'library', type: 'act',
        text: '{hostName}在图书室黑板上写了一行小字：「条凳夜课，晚饭后，带作业来」。写完自己盯了半天，没擦' },
      { phase: 'afternoon', spread: true, place: 'street', type: 'dialog',
        text: '{hostName}拉住{spreadName}，把粉笔灰的手在衣角擦了又擦',
        lines: [
          { who: 'host', line: '我想着……晚上把条凳摆到院里，娃们的作业我带着写。你要是肯来，我教得了算术，教不了的可就是你那儿了。' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'night', place: 'citang', type: 'event',
        text: '头一晚，祠堂天井里来了五个娃两条狗。条凳不够，有人从家里又搬了两条——夜课就这么开张了，连个名分都没有' },
    ],
    paper: { title: '天井里的夜课', body: '近晚，祠堂天井有自发课业辅导，镇上孩童可携作业参加。发起者未留名——本报送粉笔两盒，聊表心意。' },
    spreadReactions: ['算术你来，语文我来——这有什么不好意思的', '我去！……我都多少年没碰过课本了'],
  },
  {
    id: 'city-invite',
    title: '城里的邀请函',
    cat: 'sky',
    prefer: ['su'],
    spreadCands: ['su', 'luo', 'bai'],
    because: '「酒镇小满」破圈之后，平台第一次主动递来橄榄枝',
    cost: '去，镜头一开，镇子就成了背景板；不去，流量窗口未必等第二次',
    beats: [
      { phase: 'dawn', place: 'minsu', type: 'act',
        text: '{hostName}收到平台线下活动的邀请函：城里直播间，专场，酬劳可观。函很厚，字很少。她捏着它从清晨坐到日头升高' },
      { phase: 'noon', spread: true, place: 'sanliang', type: 'dialog',
        text: '{hostName}把邀请函推到{spreadName}面前，自己先开了口',
        lines: [
          { who: 'host', line: '他们说：带上你的小镇来。可我想的是——镇子又不是我的行李。你说，这算好事吗？' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'dusk', place: 'live', type: 'event',
        text: '直播没开。邀请函压在补光灯底下。有粉丝在评论区问今天的视频呢——她回了一句：「镇上有事，过两天」' },
    ],
    paper: { title: '一封未拆的邀请', body: '闻「酒镇小满」获平台线下直播邀约，行止未定。镇报立场仅一句：镜头是她自己的，镇子不是她的行李。' },
    spreadReactions: ['去！让城里人看看什么叫真货', '别去。他们今天请你，明天就教你怎么把镇子剪成三十秒'],
  },
  {
    id: 'field-movie',
    title: '冬水田放映会',
    cat: 'sky',
    prefer: ['luo', 'bai'],
    spreadCands: ['luo', 'bai', 'su'],
    because: '县文化站淘汰下来一台旧放映机，三两居仓房里躺了半年',
    cost: '机器再放一次要换灯泡、约片源；这阵热闹错过了，仓房里就又躺一年',
    beats: [
      { phase: 'afternoon', place: 'sanliang', type: 'act',
        text: '{hostName}把仓房里那台旧放映机搬出来吹了一下午灰，片单就压在镜头上：《庐山恋》，县文化站的拷贝' },
      { phase: 'dusk', spread: true, place: 'street', type: 'dialog',
        text: '{hostName}在老街喊了一嗓子，又回头问{spreadName}一句',
        lines: [
          { who: 'host', line: '明晚，冬水田埂上，放《庐山恋》。白布我来挂，板凳你们自己带——老人先坐前排！' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'night', place: 'street', type: 'event',
        text: '放映机试了机，白布上打出雪花。田埂上已经有人搬着板凳占位子了——今晚没放成，明晚大概也坐不下' },
    ],
    paper: { title: '田埂上的白布', body: '明晚冬水田有露天放映之约（影片待定），自备板凳。文化站拷贝已借出——三十年前放过的那部，再看还是热的。' },
    spreadReactions: ['《庐山恋》？！我妈结婚放的就是这个', '我带投影白布！我家有，干净的'],
  },
  {
    id: 'qu-contest',
    title: '开坛比曲',
    cat: 'wine',
    prefer: ['chen', 'gu'],
    spreadCands: ['chen', 'gu', 'luo'],
    because: '开坛节要立个新彩头，镇酒厂放了话：比曲，评「头曲」',
    cost: '比试若办砸了就是伤了和气；可不比，年轻人的手艺没有台面，老规矩也传不下去',
    beats: [
      { phase: 'noon', place: 'jiaofang', type: 'act',
        text: '{hostName}把一张红纸贴上酿坊外墙：开坛节「比曲」擂台，坊坊可报，师徒同台，各凭手上功夫。落款处留了三行空位' },
      { phase: 'afternoon', spread: true, place: 'citang', type: 'dialog',
        text: '{spreadName}在红纸前站了很久，{hostName}走过去把笔递了过去',
        lines: [
          { who: 'host', line: '手艺在纸上看不出来，得到台上见。报名不收钱，收一样东西——你那缸曲，敢端出来就敢写。' },
          { who: 'spread', line: '{spreadReaction}' },
        ] },
      { phase: 'dusk', place: 'street', type: 'event',
        text: '红纸上多了两个名字，第三个位置空着。老街人路过都要念一遍名字——有人说这擂台办得糙，有人说，糙的才像酒镇' },
    ],
    paper: { title: '比曲红纸', body: '酿坊外墙见「比曲」擂台告示，开坛节举行，师徒同台。报名未满，围观已热。手艺有没有传下去，这场见分晓。' },
    spreadReactions: ['我报名！……替我师父报的，他自己不好意思', '比就比，曲是好曲，就是怕台下坐的都是自己人，手下留情'],
  },
];

// ---------- 抽取：确定性轮转（uid 洗牌环，相邻两天必不同；支持冷却顺延） ----------
export function pickTaoEvent(uidSeed, day, cooldown = {}) {
  const rng = rngFrom(`${uidSeed}-tao-ring`);
  const ring = [...TAO_EVENTS];
  for (let i = ring.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ring[i], ring[j]] = [ring[j], ring[i]];
  }
  const start = (Math.max(1, day) - 1) % ring.length;
  for (let k = 0; k < ring.length; k++) {
    const ev = ring[(start + k) % ring.length];
    if (!cooldown[ev.id] || cooldown[ev.id] <= day) return ev; // 冷却中的顺延到下一个
  }
  return ring[start];
}

// ================= 天道 v2.1 · 事件生命周期（官方日记 = 传播媒介） =================
// brewing（种子已注入）→ spreading（传遍老街）→ climax（成/黄）→ done（冷却 3 天后新事件入环）
// 推进力 momentum 由官方角色的"立场"逐夜聚合：立场 = 人设偏好(角色×类别) + 波动

// 人设偏好：角色 × 事件类别（-2 反感 ~ +2 热衷）
export const STANCE_BIAS = {
  chen: { wine: 2, pheno: 1, sky: 0, proverb: 0, item: -1 },
  su:   { wine: 1, sky: 2, proverb: 0, item: 0, pheno: 0 },
  luo:  { proverb: 1, item: 1, wine: 1, sky: 0, pheno: 0 },
  gu:   { item: 1, pheno: 1, wine: 0, proverb: -1, sky: -1 },
  bai:  { pheno: 2, sky: 1, item: 1, wine: 1, proverb: 0 },
};

// 立场五档 → 日记附记短语（文风由载体渲染自动带出，这里只管内容）
const STANCE_PHRASE = {
  2: '打心底里赞成，想搭把手',
  1: '觉得是好事，愿意看它成',
  0: '不站队，先看看再说',
  [-1]: '心里打了个问号',
  [-2]: '不看好，总觉得这事要砸',
};

function stanceOf(residentId, cat, rng) {
  const bias = (STANCE_BIAS[residentId] || {})[cat] || 0;
  let s = bias + (rng() < 0.3 ? 1 : 0) - (rng() < 0.2 ? 1 : 0);
  return Math.max(-2, Math.min(2, s));
}

function phraseOf(stance) {
  return STANCE_PHRASE[stance] || STANCE_PHRASE[0];
}

// 夜间传播：推进阶段 + 为每个角色生成"事件附记"（一条素材行，注入日记）
// 返回 { ctx: { rid → { role, line, stance, resonant } }, closed }  —— closed 表示本夜事件收束
export function taoNight(state, day, residents) {
  const t = state.taoState;
  if (!t || t.stage === 'done') return null;
  const rng = rngFrom(`${state.uid}-taon-${day}`);
  const elapsed = day - t.startedDay;

  // 心事×事件共振（日记反哺推进力）：角色未解心事与事件同类 → TA 比平时更往心里去，
  // 立场幅度加倍计入 momentum——心事线咬合事件线，一篇日记就能提前引爆阶段
  const resonantOf = (rid) =>
    (state.confusions || []).some((c) => c.residentId === rid
      && (c.status === 'dormant' || c.status === 'active')
      && c.cat === t.cat);

  // 阶段推进（用上一夜累计的 momentum，或超时兜底）
  if (t.stage === 'brewing' && (t.momentum >= 5 || elapsed >= 2)) t.stage = 'spreading';
  if (t.stage === 'spreading' && (Math.abs(t.momentum) >= 12 || elapsed >= 3)) {
    t.stage = 'climax';
    t.outcome = t.momentum >= 0 ? 'good' : 'bad';
  }

  const hostName = t.hostName;
  const ctx = {};
  for (const r of residents) {
    const rid = r.id;
    if (rid === t.host) {
      // 宿主：按阶段表达推进决心
      const line = t.stage === 'brewing'
        ? `念头落了地——日子、场地、人头，${hostName}开始一样一样盘算`
        : t.stage === 'spreading'
          ? `全镇都在议论，${hostName}索性把日子定了下来`
          : t.outcome === 'good'
            ? `${t.title}落定——成了`
            : `${t.title}黄了，${hostName}把红纸揭了下来`;
      ctx[rid] = { role: 'host', line, stance: null, resonant: resonantOf(rid) };
      continue;
    }
    // 知情判定：brewing 阶段只有被低语的人知道；spreading 起全镇都听得见
    const knows = t.stage !== 'brewing' || rid === t.spreadId;
    if (!knows) { ctx[rid] = { role: 'none', line: null, stance: null, resonant: false }; continue; }
    const stance = stanceOf(rid, t.cat, rng);
    const resonant = resonantOf(rid);
    // 共振时记账立场幅度加倍（momentum 用）；短语仍按原立场，附记尾部带心事共振句
    const effStance = Math.max(-4, Math.min(4, resonant ? stance * 2 : stance));
    const lead = t.stage === 'brewing'
      ? `听${hostName}提过一嘴「${t.title}」——`
      : `「${t.title}」传遍了老街——`;
    const resTail = resonant ? '这事，正戳着我一件没想明白的心事。' : '';
    ctx[rid] = {
      role: rid === t.spreadId && t.stage === 'brewing' ? 'witness' : 'hearsay',
      line: `${lead}${phraseOf(stance)}。${resTail}`,
      stance: effStance,
      resonant,
    };
  }

  // 本夜官方立场聚合 → momentum（供下一夜推进判定）
  let sum = 0;
  for (const rid of Object.keys(ctx)) {
    if (rid !== t.host && PRESET_SET.has(rid)) sum += ctx[rid].stance || 0;
  }
  t.momentum += sum;

  // 收束：climax 之夜结束时写后续报道 + 冷却 + done
  let closed = null;
  if (t.stage === 'climax') {
    const good = t.outcome === 'good';
    state.pendingPaper = {
      forDay: day + 1,
      title: `${t.title} · 后续`,
      body: good
        ? `有始有终：${t.title}落定，老街人的板凳又要搬出来了。全镇推进力 ${t.momentum}——这镇子的事，从来是议论出来的。`
        : `此事告吹：${t.title}没能成行。镇上人提起来只说一句「再看看吧」——酒镇的日子里，黄了的事也是日子。`,
      outcome: t.outcome,
    };
    state.taoCooldown = { ...(state.taoCooldown || {}), [t.eventId]: day + 3 };
    t.stage = 'done';
    closed = { eventId: t.eventId, outcome: t.outcome };
  }
  return { ctx, closed };
}

const PRESET_SET = new Set(['chen', 'su', 'luo', 'gu', 'bai']);

// 事件日注入新事件时创建生命周期（night 调用）
export function ensureTaoState(state, dayData, day) {
  if (dayData.tao && (!state.taoState || state.taoState.eventId !== dayData.tao.id || state.taoState.stage === 'done')) {
    state.taoState = {
      eventId: dayData.tao.id,
      title: dayData.tao.title,
      cat: dayData.tao.cat,
      host: dayData.tao.host,
      hostName: dayData.tao.hostName,
      spreadId: dayData.tao.spread,
      stage: 'brewing',
      momentum: 0,
      startedDay: day,
      outcome: null,
    };
  }
  return state.taoState;
}

// ---------- 注入：三节拍 + 镇报一版（修改 dayData，天然进入受限视角/传闻/对照/日记） ----------
export function applyTaoEvent(dayData, event, uidSeed, day, hostOverride = null) {
  const rng = rngFrom(`${uidSeed}-tao-apply-${day}`);
  const residents = dayData.residents || [];
  const byId = Object.fromEntries(residents.map((r) => [r.id, r]));
  const nameOf = (id) => byId[id]?.name || (id === 'town' ? '全镇' : id || '有人');

  // 宿主：30% 轮到你的角色；否则按事件偏好，兜底随机镇民
  const youExists = !!byId.you;
  let host = null;
  if (hostOverride && byId[hostOverride]) host = hostOverride;
  else if (youExists && rng() < 0.3) host = 'you';
  else {
    const cands = (event.prefer || []).filter((id) => byId[id]);
    const pool = cands.length ? cands : residents.filter((r) => r.id !== 'you').map((r) => r.id);
    host = pool.length ? pool[Math.floor(rng() * pool.length)] : 'chen';
  }
  const hostName = nameOf(host);

  // 传播对象：候选里排除宿主，随机一位
  const spreadCands = (event.spreadCands || []).filter((id) => byId[id] && id !== host);
  const spread = spreadCands.length
    ? spreadCands[Math.floor(rng() * spreadCands.length)]
    : residents.find((r) => r.id !== host && r.id !== 'you')?.id || 'chen';
  const spreadName = nameOf(spread);

  const reactions = event.spreadReactions || [];
  const reaction = String(reactions.length ? reactions[Math.floor(rng() * reactions.length)] : reactionOf(spread, spreadName)).replace('{spreadName}', spreadName);

  const beatSceneIds = [];
  event.beats.forEach((beat, i) => {
    const sid = `tao-${event.id}-b${i + 1}`;
    beatSceneIds.push(sid);
    const scene = {
      id: sid,
      type: beat.type || 'event',
      place: beat.place,
      who: beat.spread ? host : (i === 2 ? spread : host),
      title: `${event.title} · ${i === 0 ? '起念' : i === 1 ? '低语' : '发酵'}`,
      present: [host, spread],
    };
    if (beat.type === 'dialog') {
      scene.lines = (beat.lines || []).map((l) => ({
        who: l.who === 'host' ? host : l.who === 'spread' ? spread : l.who,
        line: String(l.line || '').replaceAll('{spreadReaction}', reaction).replaceAll('{spreadName}', spreadName).replaceAll('{hostName}', hostName),
      }));
    } else {
      scene.text = String(beat.text || '').replaceAll('{hostName}', hostName).replaceAll('{spreadName}', spreadName);
    }
    const phase = (dayData.phases || []).find((p) => p.id === beat.phase) || dayData.phases[0];
    phase.scenes.push(scene);
  });

  // 镇报加一版（客观口径，事件被公众知晓的部分）
  const paperBody = String(event.paper.body).replaceAll('{hostName}', hostName);
  dayData.townPaper.cols.push({ title: event.paper.title, body: paperBody });

  dayData.tao = {
    id: event.id,
    title: event.title,
    cat: event.cat,
    host,
    hostName,
    spread,
    spreadName,
    because: event.because,
    cost: event.cost,
    beatSceneIds,
    official: `${event.paper.title}：${paperBody}`,
  };
  dayData.meta = { ...(dayData.meta || {}), taoEvent: event.id, taoHost: host };
  return dayData;
}

// 传播对象的反应兜底（按人设，若事件未写 reactions）
function reactionOf(spreadId, spreadName) {
  const FALLBACK = {
    chen: '……宴可以办，曲不能将就。要办，就按老规矩办',
    su: '这必须有我！镜头我来出，家人们也我来喊',
    luo: '好事！掌勺的事你别争——我三两居要是推了这单，招牌就白挂了',
    gu: '从数据看……算了，这种事不归数据管。我出一百，别问为什么',
    bai: '我、我能帮忙写字吗？红纸那种我写得可好了',
    you: '算我一个。替我把名字也写上',
  };
  return FALLBACK[spreadId] || '……这事我记下了。到时候算我一个';
}
