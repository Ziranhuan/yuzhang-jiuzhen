// 酒镇 demo2 · 命签系统
// 设计原则（与用户对齐）：
// 1. 每天只能抽 1 张；命签池共 100+ 张，五类：天象 / 老话 / 酒事 / 物候 / 物件（江西风土）
// 2. 命签只作"提醒"——递给自己的角色后，AI 有"灵光一现"的感觉；
//    干不干、什么时候干、怎么干，完全按角色自己的设定来
// 3. 签要抽象（意象，不给动词）——一张签，全镇人心里各有各的回声
// 4. 递签每日限 1 次；签可以攒（库存），递出去是稀缺动作

// tier: common 普通签（消耗快） / rare 稀有签（应验事件） / destiny 命定签（长线情感线）
export const SIGN_CATS = { sky: '天象', proverb: '老话', wine: '酒事', pheno: '物候', item: '物件' };
export const TIER_INFO = {
  common: { label: '常签', weight: 0.72, cls: 't-common' },
  rare: { label: '稀签', weight: 0.24, cls: 't-rare' },
  destiny: { label: '命定签', weight: 0.04, cls: 't-destiny' },
};

export const SIGN_POOL = [
  // —— 天象（22）——
  { id: 'sky-01', name: '雾锁山头', cat: 'sky', tier: 'common', desc: '事未明，看不清就先走慢些', hook: '雾散之前，谁也别说看透了' },
  { id: 'sky-02', name: '久雨初晴', cat: 'sky', tier: 'common', desc: '转机近了，东西该拿出来晒晒', hook: '晒晒受潮的心事' },
  { id: 'sky-03', name: '雷在远处响', cat: 'sky', tier: 'common', desc: '与你有关，但还不到动的时候', hook: '响的是别人的雷，湿的是自己的天' },
  { id: 'sky-04', name: '云往东边走', cat: 'sky', tier: 'common', desc: '风向要变', hook: '云都走了，人还坐着做什么' },
  { id: 'sky-05', name: '晚霞烧山', cat: 'sky', tier: 'common', desc: '有热闹要来', hook: '天都烧起来了，镇上能安静吗' },
  { id: 'sky-06', name: '虹饮溪水', cat: 'sky', tier: 'common', desc: '雨停了，路通了', hook: '桥那头的路，能走了' },
  { id: 'sky-07', name: '星子密', cat: 'sky', tier: 'common', desc: '明日晴，心里的事也该亮一亮', hook: '星星都出来了，你的事呢' },
  { id: 'sky-08', name: '逆风', cat: 'sky', tier: 'rare', desc: '顺风顺久了，该顶一回风', hook: '顶风走一程，才知道自己几斤几两' },
  { id: 'sky-09', name: '月晕', cat: 'sky', tier: 'common', desc: '圆的东西外面总有一圈看不清的', hook: '看得见的圆，圈着看不见的' },
  { id: 'sky-10', name: '回南天', cat: 'sky', tier: 'rare', desc: '墙壁出汗，旧事返潮', hook: '以为干透了的事，又潮了' },
  { id: 'sky-11', name: '凌晨有雾', cat: 'sky', tier: 'common', desc: '天亮前最看不清', hook: '最黑那阵，别做决定' },
  { id: 'sky-12', name: '一线天', cat: 'sky', tier: 'rare', desc: '山缝里也能看见天', hook: '再窄的缝，也漏光' },
  { id: 'sky-13', name: '偏斗雨', cat: 'sky', tier: 'common', desc: '只淋到一半人', hook: '淋着的别笑干着的，说不好明天换人' },
  { id: 'sky-14', name: '霜降早', cat: 'sky', tier: 'rare', desc: '没准备的事提前来了', hook: '节令不等人，霜自己会来' },
  { id: 'sky-15', name: '太阳打伞', cat: 'sky', tier: 'common', desc: '日头里有影，好里有坏', hook: '越亮的地方影子越实' },
  { id: 'sky-16', name: '有星无月', cat: 'sky', tier: 'common', desc: '黑得干净，适合想事', hook: '今晚的镇子适合把一件事想到底' },
  { id: 'sky-17', name: '风转了向', cat: 'sky', tier: 'common', desc: '昨天的理，今天不一定顺', hook: '旗子都换了方向，人别犟' },
  { id: 'sky-18', name: '云缝漏光', cat: 'sky', tier: 'rare', desc: '事情裂开一道口子', hook: '那一道光落在哪里，就该往哪里走' },
  { id: 'sky-19', name: '咸蛋黄落山', cat: 'sky', tier: 'common', desc: '太阳落得不慌不忙', hook: '收工的时辰到了，急也无用' },
  { id: 'sky-20', name: '山顶戴帽', cat: 'sky', tier: 'rare', desc: '大事临头，山先知道', hook: '山都戴上帽子了，人还不去问问' },
  { id: 'sky-21', name: '雨打芭蕉', cat: 'sky', tier: 'common', desc: '急事偏赶慢时候', hook: '越急，叶子越响' },
  { id: 'sky-22', name: '双彩虹', cat: 'sky', tier: 'destiny', desc: '罕见的事，两回都让你赶上', hook: '一道虹是运气，两道是命' },

  // —— 老话（22）——
  { id: 'prv-01', name: '天无三日晴', cat: 'proverb', tier: 'common', desc: '日子本来就是雨一阵晴一阵', hook: '晴天是歇的，不是常的' },
  { id: 'prv-02', name: '山不转水转', cat: 'proverb', tier: 'common', desc: '总有再见的时候', hook: '绕过这道弯，又是一滩水' },
  { id: 'prv-03', name: '饭要一口口吃', cat: 'proverb', tier: 'common', desc: '急事也要慢嚼', hook: '烫的饭咽得快，伤的也是自己' },
  { id: 'prv-04', name: '树挪死人挪活', cat: 'proverb', tier: 'common', desc: '换个地方不是逃', hook: '挪窝不是坏事，根在心里不在土里' },
  { id: 'prv-05', name: '灯不拨不亮', cat: 'proverb', tier: 'common', desc: '话不说透就还黑着', hook: '有些话，就差一拨' },
  { id: 'prv-06', name: '水满则溢', cat: 'proverb', tier: 'common', desc: '到顶的事要留一分', hook: '留一分，才端得稳' },
  { id: 'prv-07', name: '慢工出细活', cat: 'proverb', tier: 'common', desc: '快是快了，就是糙', hook: '糙的东西，自己都看不过去' },
  { id: 'prv-08', name: '借米还糠', cat: 'proverb', tier: 'common', desc: '账不能记混', hook: '混账事，都是从混账开始的' },
  { id: 'prv-09', name: '看菜吃饭', cat: 'proverb', tier: 'common', desc: '有多少本钱办多少事', hook: '碗里有几样菜，心里要有数' },
  { id: 'prv-10', name: '隔山金子不如到手铜', cat: 'proverb', tier: 'common', desc: '实在最重要', hook: '山那边的金光，不如手心这点沉' },
  { id: 'prv-11', name: '落雨莫赶路', cat: 'proverb', tier: 'common', desc: '天不给走的时候，歇歇不是输', hook: '檐下站一站，不丢人' },
  { id: 'prv-12', name: '火要空心人要实心', cat: 'proverb', tier: 'common', desc: '心实了火才旺', hook: '空心的火烧一阵就灭' },
  { id: 'prv-13', name: '独木不成林', cat: 'proverb', tier: 'common', desc: '一个人的算盘打不响全镇', hook: '再粗的树，也遮不了整条街' },
  { id: 'prv-14', name: '老树根深', cat: 'proverb', tier: 'rare', desc: '扎下去的年月不会白费', hook: '地上的枝叶是地下的根换来的' },
  { id: 'prv-15', name: '人哄地皮地哄肚皮', cat: 'proverb', tier: 'common', desc: '糊弄的事最后糊弄自己', hook: '地不说话，但地记账' },
  { id: 'prv-16', name: '井水不犯河水', cat: 'proverb', tier: 'common', desc: '边界清楚，日子清净', hook: '各管各的水，各喝各的甜' },
  { id: 'prv-17', name: '磨刀不误砍柴工', cat: 'proverb', tier: 'common', desc: '准备不是耽误', hook: '刀钝的时候，柴越砍越气' },
  { id: 'prv-18', name: '好马不吃回头草', cat: 'proverb', tier: 'rare', desc: '回头草里也有嫩芽，看马自己', hook: '那丛草，其实一直留着' },
  { id: 'prv-19', name: '强扭的瓜不甜', cat: 'proverb', tier: 'common', desc: '硬来的事都酸', hook: '瓜熟不熟，瓜蒂知道' },
  { id: 'prv-20', name: '一口吃不成胖子', cat: 'proverb', tier: 'common', desc: '但一口一口总能', hook: '今天这一口，也算数' },
  { id: 'prv-21', name: '人心齐泰山移', cat: 'proverb', tier: 'rare', desc: '一票一票就是这么来的', hook: '一个人喊是声音，一群人喊是雷' },
  { id: 'prv-22', name: '路遥知马力', cat: 'proverb', tier: 'common', desc: '日子长了才知道谁靠得住', hook: '跑远路之前，先看马掌' },

  // —— 酒事（20）——
  { id: 'wine-01', name: '新米入甑', cat: 'wine', tier: 'rare', desc: '到了该动手的时节', hook: '粮都备好了，就差一个日子' },
  { id: 'wine-02', name: '米饭摊凉再拌曲', cat: 'wine', tier: 'common', desc: '急不得，欠一日都差口气', hook: '先后有序，心里有数' },
  { id: 'wine-03', name: '封坛的日子近了', cat: 'wine', tier: 'rare', desc: '该给这事一个交代', hook: '泥一封，就是十年之约' },
  { id: 'wine-04', name: '新酒冲', cat: 'wine', tier: 'common', desc: '火气大，放一放再喝', hook: '刚出锅的话也一样' },
  { id: 'wine-05', name: '浸米之后上甑蒸', cat: 'wine', tier: 'common', desc: '一步一步来', hook: '每一步都有它的位置' },
  { id: 'wine-06', name: '酒要慢慢醒', cat: 'wine', tier: 'common', desc: '人也一样', hook: '闷着的酒，开了口才活' },
  { id: 'wine-07', name: '好酒不怕巷子深', cat: 'wine', tier: 'common', desc: '香味自己会走路', hook: '是金子是糟糠，鼻子闻得出' },
  { id: 'wine-08', name: '开坛先敬天地', cat: 'wine', tier: 'rare', desc: '大事之前有个仪式心里才稳', hook: '敬完了，才轮得到自己' },
  { id: 'wine-09', name: '手艺越学越熟', cat: 'wine', tier: 'common', desc: '年月是本钱', hook: '别嫌自己起步晚，手艺是在练习里长出来的' },
  { id: 'wine-10', name: '酒满敬人茶满欺人', cat: 'wine', tier: 'common', desc: '分寸都在满与不满之间', hook: '满不满，看的是给谁' },
  { id: 'wine-11', name: '掺水的酒', cat: 'wine', tier: 'rare', desc: '骗得了舌头一时', hook: '水一掺，老主顾就知道了' },
  { id: 'wine-12', name: '酒后吐真言', cat: 'wine', tier: 'common', desc: '有些话白天说不出口', hook: '那句没说的，在酒里泡着' },
  { id: 'wine-13', name: '温酒', cat: 'wine', tier: 'rare', desc: '凉了的情分还能再热', hook: '隔水温一温，还是那口酒' },
  { id: 'wine-14', name: '一坛老酒', cat: 'wine', tier: 'destiny', desc: '埋下去的时候没人记得，起出来的时候正好', hook: '有些东西埋着埋着，就成了念想' },
  { id: 'wine-15', name: '酒杯碰碗', cat: 'wine', tier: 'common', desc: '高低就一下，响声是一样的', hook: '碰的时候，谁也别嫌谁的杯' },
  { id: 'wine-16', name: '醒酒汤', cat: 'wine', tier: 'common', desc: '上头的事总要有人递一碗', hook: '递汤的人，比劝酒的实在' },
  { id: 'wine-17', name: '酒香也怕巷子深', cat: 'wine', tier: 'rare', desc: '等着被看见不是办法', hook: '香也要自己飘出去一点' },
  { id: 'wine-18', name: '酒曲认人', cat: 'wine', tier: 'rare', desc: '同一缸粮，不同人的手出不同的酒', hook: '手上的记性，教不会也偷不走' },
  { id: 'wine-19', name: '空杯', cat: 'wine', tier: 'common', desc: '喝完了才看得见杯底', hook: '杯底写着两个字：再来' },
  { id: 'wine-20', name: '醉相斯文', cat: 'wine', tier: 'common', desc: '千杯不醉也是醉', hook: '不醉的人，只是没遇到那杯' },

  // —— 物候（20）——
  { id: 'phn-01', name: '稻子低头了', cat: 'pheno', tier: 'common', desc: '越饱满越弯腰', hook: '抬得最高的，往往是空穗子' },
  { id: 'phn-02', name: '辣椒红了', cat: 'pheno', tier: 'common', desc: '该出手的事熟了', hook: '再不摘，就要烂在枝上' },
  { id: 'phn-03', name: '燕子回来晚', cat: 'pheno', tier: 'common', desc: '等的人还在路上', hook: '巢空着，但没塌' },
  { id: 'phn-04', name: '溪水涨了', cat: 'pheno', tier: 'common', desc: '上游有事发生', hook: '水面的事，水底知道' },
  { id: 'phn-05', name: '竹子拔节', cat: 'pheno', tier: 'rare', desc: '夜里长得最快，响声在白天听见', hook: '夜里那声脆响，是自己在长' },
  { id: 'phn-06', name: '桐子落', cat: 'pheno', tier: 'common', desc: '一叶知事', hook: '第一颗落下来的时候，就该收手了' },
  { id: 'phn-07', name: '稻田返青', cat: 'pheno', tier: 'rare', desc: '死过一回的东西又活了', hook: '黄透的秧，灌一轮水又绿了' },
  { id: 'phn-08', name: '蚂蚁搬家', cat: 'pheno', tier: 'common', desc: '小事聚起来就是要变天', hook: '别小看排队的小东西' },
  { id: 'phn-09', name: '枇杷黄了', cat: 'pheno', tier: 'common', desc: '甜是攒出来的', hook: '酸了多少天，就甜这一口' },
  { id: 'phn-10', name: '苞谷抽穗', cat: 'pheno', tier: 'common', desc: '中间那一截最要劲', hook: '如今正是抽穗的时候，别断水' },
  { id: 'phn-11', name: '藤缠树', cat: 'pheno', tier: 'common', desc: '分不清是谁扶着谁', hook: '缠久了，就是一家人' },
  { id: 'phn-12', name: '老屋生青苔', cat: 'pheno', tier: 'common', desc: '没人注意的地方也在长东西', hook: '墙角那点绿，是谁都没看见的功夫' },
  { id: 'phn-13', name: '蝉鸣忽然停了', cat: 'pheno', tier: 'common', desc: '安静下来才知道先前多吵', hook: '停了的那一瞬，才听得见自己' },
  { id: 'phn-14', name: '桂花开二度', cat: 'pheno', tier: 'rare', desc: '不合时令的事也有', hook: '该秋天的事，秋天没做完' },
  { id: 'phn-15', name: '冬水田照天', cat: 'pheno', tier: 'common', desc: '水静下来才照得见天', hook: '心里那块田，也该静一静' },
  { id: 'phn-16', name: '岩缝生树', cat: 'pheno', tier: 'rare', desc: '没人浇灌的活得最硬', hook: '石头的缝里，也能长出主心骨' },
  { id: 'phn-17', name: '候鸟过境', cat: 'pheno', tier: 'common', desc: '借路的人也要歇脚', hook: '留不住的，陪一程也是缘' },
  { id: 'phn-18', name: '落叶归根', cat: 'pheno', tier: 'common', desc: '绕一圈的事最后都回原地', hook: '飘多远的叶子，认得树根' },
  { id: 'phn-19', name: '春寒', cat: 'pheno', tier: 'rare', desc: '冻一冻，根反而扎得深', hook: '这几天的冷，是给根用的' },
  { id: 'phn-20', name: '石头开花', cat: 'pheno', tier: 'destiny', desc: '不可能的事成了', hook: '所有人都说不可能，花不管这些' },

  // —— 物件（20）——
  { id: 'itm-01', name: '银饰要擦了', cat: 'item', tier: 'common', desc: '该见人了', hook: '擦亮的不只是银，还有见人的心思' },
  { id: 'itm-02', name: '旧伞骨子还硬', cat: 'item', tier: 'common', desc: '老东西还能撑', hook: '别急着扔，开一次试试' },
  { id: 'itm-03', name: '酸汤要酸够了才香', cat: 'item', tier: 'common', desc: '等待本身就是工艺', hook: '掀盖太早，一锅都是生的' },
  { id: 'itm-04', name: '马灯亮了一夜', cat: 'item', tier: 'rare', desc: '总有东西替你守着', hook: '天亮才发现，灯一直没灭' },
  { id: 'itm-05', name: '算盘珠子', cat: 'item', tier: 'common', desc: '拨到哪颗算哪颗', hook: '账是死的，拨珠子的手是活的' },
  { id: 'itm-06', name: '蓑衣挂在墙上', cat: 'item', tier: 'common', desc: '雨停了也有雨停的用处', hook: '留着，下一场雨还用它' },
  { id: 'itm-07', name: '半截铅笔', cat: 'item', tier: 'common', desc: '短到捏不住，字还写得清', hook: '写到最后一个字，才知道它撑了多久' },
  { id: 'itm-08', name: '布鞋底', cat: 'item', tier: 'common', desc: '一针一线走的路都在里面', hook: '针脚密的路，走不偏' },
  { id: 'itm-09', name: '老花镜', cat: 'item', tier: 'common', desc: '看远的清楚了，近的模糊', hook: '戴上它，有些近事反而看不清了' },
  { id: 'itm-10', name: '扁担两头', cat: 'item', tier: 'common', desc: '这头沉了那头翘', hook: '两头都在肩上，哪头也不能撂' },
  { id: 'itm-11', name: '竹篓漏底', cat: 'item', tier: 'common', desc: '该扔的要扔，该补的要补', hook: '漏的东西，装越多丢越多' },
  { id: 'itm-12', name: '铜锁没了钥匙', cat: 'item', tier: 'rare', desc: '锁得住箱子锁不住事', hook: '钥匙丢了，开箱的心思倒是醒了' },
  { id: 'itm-13', name: '井绳', cat: 'item', tier: 'common', desc: '井还在，绳子别断', hook: '磨得起毛的绳子，才是常用的绳子' },
  { id: 'itm-14', name: '补丁', cat: 'item', tier: 'rare', desc: '破过的地方最结实', hook: '三层布压着一层线，比原先还硬' },
  { id: 'itm-15', name: '桥头石板', cat: 'item', tier: 'common', desc: '被踩了百年的东西最知道人情', hook: '石板不说话，石板都记得' },
  { id: 'itm-16', name: '锔过的瓷碗', cat: 'item', tier: 'rare', desc: '锔过的碗舍不得摔', hook: '三道铜锔子，比新碗金贵' },
  { id: 'itm-17', name: '烟杆不通了', cat: 'item', tier: 'common', desc: '传下来的东西要常通', hook: '堵了就通一通，别等它彻底死了' },
  { id: 'itm-18', name: '火塘的灰', cat: 'item', tier: 'rare', desc: '看着冷，扒开还有火种', hook: '灰是骗人的，火种认得手' },
  { id: 'itm-19', name: '一枚顶针', cat: 'item', tier: 'rare', desc: '顶住针的，从来是它', hook: '不出名的那个，扛着最疼的活' },
  { id: 'itm-20', name: '祖传的酒坛', cat: 'item', tier: 'destiny', desc: '裂过缝，装过三代人的酒', hook: '裂缝用桐油石灰补过——补它的手，一双换过一双' },
];

export function signById(id) {
  return SIGN_POOL.find((s) => s.id === id) || null;
}

export function signName(id) {
  return signById(id)?.name || id;
}

// 抽签：按 tier 权重分层，再在层内等概率。seed 决定当日结果（可复现）
export function drawSignBySeed(seedStr, rng) {
  const r = rng();
  let acc = 0;
  let tier = 'common';
  for (const [t, info] of Object.entries(TIER_INFO)) {
    acc += info.weight;
    if (r < acc) { tier = t; break; }
  }
  const pool = SIGN_POOL.filter((s) => s.tier === tier);
  return pool[Math.floor(rng() * pool.length)];
}

// 困惑与命签的勾连：签的意象句（递签后写进日记的"灵光一现"）
export function signEchoLine(sign, rng) {
  const LEAD = [
    '心里忽然冒出一句',
    '白日里没来由想起',
    '站在酿坊门口，脑子里蹦出',
    '今天一整天，兜里像揣着一句',
    '路过老井的时候想起',
  ];
  const lead = LEAD[Math.floor(rng() * LEAD.length)];
  return `${lead}——「${sign.name}」。${sign.hook}。`;
}

// ================= 签的化学反应（防虚胖：稀缺来自组合，不来自签本身） =================
// 三重组合定价：签 × 角色（本命共鸣） / 签 × 心事（类别相合，"签在找你"） / 签 × 签（组合事件）

// 1) 角色本命签：同类目全共鸣（抽签加权 + 回响加强），特定签有专属剧情行
export const RESONANCE = {
  chen: {
    cats: ['wine'],
    lines: {
      'wine-01': '新米入甑——他翻出了压箱底的木饭铲，掸了掸灰',
      'wine-03': '封坛的日子近了——他在坊门口站了很久，没锁门',
      'itm-20': '祖传的酒坛——他认得那道裂缝，桐油石灰补过三次',
    },
  },
  su: {
    cats: ['sky'],
    lines: {
      'sky-04': '云往东边走——风向就是流量，她把账号签名改了',
      'sky-17': '风转了向——昨天蹭热度的帖子，她半夜删了',
    },
  },
  luo: {
    cats: ['proverb'],
    lines: {
      'prv-08': '借米还糠——他下意识摸了摸柜台第三块砖',
      'wine-13': '温酒——他给祠堂那桌留了一壶最陈的',
    },
  },
  gu: {
    cats: ['pheno'],
    lines: {
      'phn-13': '蝉鸣忽然停了——她合上了那份报告，指节发白',
      'phn-15': '冬水田照天——水静下来才照得见天，她把结论改了三个字',
    },
  },
  bai: {
    cats: ['item'],
    lines: {
      'itm-01': '银饰要擦了——那是妈妈留下的，擦亮它，就不算忘',
      'itm-14': '补丁——书包带上的补丁是妈妈缝的，破过的地方最结实',
    },
  },
  you: { cats: [], lines: {} },
};

// 2) 组合签对：前后两签相遇触发组合事件意象（双向匹配）
export const COMBO_PAIRS = [
  { a: 'sky-01', b: 'wine-01', line: '雾锁山头，又逢新米入甑——酿坊里那件事，到了该动手的时候' },
  { a: 'sky-02', b: 'phn-07', line: '雨停了，秧又绿了——死过一回的事，活了' },
  { a: 'prv-05', b: 'itm-04', line: '灯不拨不亮，马灯亮了一夜——有些话，有人替你守到天明' },
  { a: 'wine-03', b: 'prv-02', line: '封坛的日子近了，山不转水转——该去见的人，躲不掉' },
  { a: 'sky-03', b: 'phn-04', line: '雷在远处响，溪水涨了——上游的事，快到眼前了' },
  { a: 'itm-01', b: 'phn-18', line: '银饰要擦了，落叶归根——有些东西，该回去看看了' },
  { a: 'prv-01', b: 'sky-02', line: '天无三日晴，偏赶上久雨初晴——难得的晴天，别用来赶路' },
  { a: 'wine-12', b: 'sky-16', line: '有星无月的夜，酒后的话比星星还密' },
  { a: 'phn-03', b: 'prv-22', line: '燕子回来晚，路遥知马力——等的人，值得等' },
  { a: 'sky-20', b: 'prv-13', line: '山顶戴帽，独木不成林——大事临头，得喊上人' },
];

export function comboLine(idA, idB) {
  if (!idA || !idB || idA === idB) return null;
  const hit = COMBO_PAIRS.find((p) => (p.a === idA && p.b === idB) || (p.a === idB && p.b === idA));
  return hit ? hit.line : null;
}

// 3) 加权抽签：本命类 2.5×，与未解心事类别相合 1.6×——"签在找你"，不是纯随机
export function drawSignWeighted(seedStr, rng, { residentCats = [], openCats = [] } = {}) {
  const r = rng();
  let acc = 0;
  let tier = 'common';
  for (const [t, info] of Object.entries(TIER_INFO)) {
    acc += info.weight;
    if (r < acc) { tier = t; break; }
  }
  const pool = SIGN_POOL.filter((s) => s.tier === tier);
  const weights = pool.map((s) => {
    let w = 1;
    if (residentCats.includes(s.cat)) w *= 2.5;
    if (openCats.includes(s.cat)) w *= 1.6;
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  for (let i = 0; i < pool.length; i++) {
    x -= weights[i];
    if (x <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}
