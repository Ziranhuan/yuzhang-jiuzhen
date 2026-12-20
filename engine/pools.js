// 酒镇 · 用户角色补全与剧情变体池
// 设计原则（总任务书阶段4）：
// 1. 模型输出/池子输出一律结构化，不允许自由文本直接进时间线
// 2. 居民只能使用自己已知的信息——用户场景全部符合信息差设定
// 3. 关键行动必须改变关系/物品/地点/消息/任务至少一项——每场至少带一个 change

export const TAGS = [
  { id: 'social',   label: '社交达人', emoji: '📣' },
  { id: 'craft',    label: '手艺人',   emoji: '🪵' },
  { id: 'biz',      label: '生意人',   emoji: '🧮' },
  { id: 'recorder', label: '记录者',   emoji: '📷' },
  { id: 'drinker',  label: '爱酒之人', emoji: '🍶' },
  { id: 'scholar',  label: '读书人',   emoji: '📜' },
  { id: 'outsider', label: '外乡客',   emoji: '🧳' },
];

const JOBS = {
  social: '镇口小卖部新掌柜，兼任全镇「群主」',
  craft: '返乡木匠，老街修缮队唯一成员',
  biz: '镇上土产行的年轻经纪人',
  recorder: '返乡青年，把祖宅改成民宿「一盏灯」',
  drinker: '镇上酒评人，《酒镇酒谱》民间编纂者',
  scholar: '县志办挂职研究员，驻镇整理老手艺档案',
  outsider: '数字游民，暂住老街民宿的远程工作者',
};

export const PROFILES = {
  social: {
    goal: '认识镇上每一个人，把酒镇变成自己的朋友圈',
    flaw: '自来熟过头，分不清热情和冒犯',
    bottom: '不拿别人的秘密换交情',
    secret: '其实在城里一个朋友都没有，来镇里是想被需要',
    voice: '见人三分熟，开口就是「咱们镇」',
    job: JOBS.social,
  },
  craft: {
    goal: '让老街的房子配得上酒香，手艺要落在镇子上',
    flaw: '话少，脾气直，看不上糊弄事',
    bottom: '不偷工，不减料，不糊弄木头',
    secret: '手上是绝活，账上是亏空，接不到活才回的镇',
    voice: '说事爱拿物件打比方，一句顶十句',
    job: JOBS.craft,
  },
  biz: {
    goal: '开坛节前谈成第一单镇上土产的大生意',
    flaw: '什么都先算账，容易把人心也算成成本',
    bottom: '赚钱不赚镇里的钱',
    secret: '本金是卖掉城里铺面凑的，只能赢不能输',
    voice: '口头禅「这单成了」，三句话不离性价比',
    job: JOBS.biz,
  },
  recorder: {
    goal: '让酒镇被更多人看见，也让自己在这里有盏灯',
    flaw: '外来视角，总觉得镇上的事轮不到自己插嘴',
    bottom: '不占镇里人便宜',
    secret: '积蓄只够撑三个月，她需要镇子火起来',
    voice: '客气，爱观察，说话先笑',
    job: JOBS.recorder,
  },
  drinker: {
    goal: '喝遍酒镇每一口活酒，写完《酒镇酒谱》',
    flaw: '嘴上没有把门的，酒评起来六亲不认',
    bottom: '不喝假酒，不说假话',
    secret: '医生让他戒酒半年，今天刚过复查期',
    voice: '形容什么都用酒：这雨是「头曲的绵」',
    job: JOBS.drinker,
  },
  scholar: {
    goal: '把酒镇的老手艺整理成档案，救一篇被毙三次的论文',
    flaw: '掉书袋，凡事要出处',
    bottom: '不编造史料',
    secret: '这是最后一次田野调查，再不成就要转行了',
    voice: '开口「按县志记载」，闭口「容我核实」',
    job: JOBS.scholar,
  },
  outsider: {
    goal: '找一处能安放自己的地方，酒镇是候选之一',
    flaw: '客气到疏离，不敢跟人交心',
    bottom: '不给镇里添麻烦',
    secret: '辞职跟家里闹翻了，口袋里的返程票还没退',
    voice: '普通话很标准，总被人问「你是哪里来的」',
    job: JOBS.outsider,
  },
};

// 每个标签 6 个阶段的用户场景。{name} 会被替换为用户角色名。
// scene 结构与 replay.json 的场景完全同构。
export const USER_SCENES = {
  social: [
    { phase: 'dawn', scene: { id: 'u1', type: 'dialog', place: 'street', who: 'you', text: '{name} 在小卖部门口支起茶水摊，免费给围观的镇民倒水，顺便把听来的消息一句句对齐。', lines: [ { who: 'you', line: '李叔，桩子打咱米酒作坊上了？——好，我记下了。婶儿，你听到的是几个版本？都跟我说说，咱们对对。' } ] } },
    { phase: 'morning', scene: { id: 'u2', type: 'act', place: 'live', who: 'you', text: '{name} 把限流后的 47 秒视频一口气转进了城里的车友群、钓友群和三个吃货群，配文全是语音，一条比一条急。', changes: [ { kind: 'status', who: 'su', text: '视频转发又多了一层「镇外接力」。' } ] } },
    { phase: 'noon', scene: { id: 'u3', type: 'act', place: 'sanliang', who: 'you', text: '{name} 在三两居张罗拼桌，把生面孔和镇里人按桌混编：「一桌至少一个老镇民，故事管够，饭钱AA。」三张桌子当场拼成。' } },
    { phase: 'afternoon', scene: { id: 'u4', type: 'act', place: 'citang', who: 'you', text: '{name} 挨家挨户敲门通知听证：「祠堂，六点，带凳子！不带凳子我给你搬！」半个老街的条凳都动了起来。' } },
    { phase: 'dusk', scene: { id: 'u5', type: 'dialog', place: 'citang', who: 'you', lines: [ { who: 'you', line: '（直播镜头扫过来时）家人们，我不用介绍我是谁，全镇都认识我——我投老酒坊，留在原址！谁跟我一起？' } ], changes: [ { kind: 'relation', who: 'you', target: 'town', from: '小卖部新掌柜', 'to': '全镇都认识的人', text: '条凳区响起一片应和声。' } ] } },
    { phase: 'night', scene: { id: 'u6', type: 'act', place: 'sanliang', who: 'you', text: '{name} 在三两居门口支起长桌，把白天拼桌认识的生面孔和镇民又凑到一起：「今天的事，明天就是故事，酒钱故事抵一半。」' } },
  ],
  craft: [
    { phase: 'dawn', scene: { id: 'u1', type: 'act', place: 'jiaofang', who: 'you', text: '{name} 蹲在酿坊门槛边量了量，跟围观的人只说了一句：「这门槛踩了一百年，还是平的。你们打的桩，五十天就歪。」' } },
    { phase: 'morning', scene: { id: 'u2', type: 'act', place: 'gov', who: 'you', text: '公告栏的门板被人群挤裂了，{name} 二话不说蹲在边上修，修完顺手把公告四角都加了铜钉：「要贴就贴结实，这种告示，得留证据。」' } },
    { phase: 'noon', scene: { id: 'u3', type: 'act', place: 'sanliang', who: 'you', text: '{name} 替白露修好了掉底的书箱，又新刨了一枚木书签塞进去，木签上烫了个小小的「酿」字。', changes: [ { kind: 'relation', who: 'you', target: 'bai', from: '修东西的木匠', to: '给她「酿」字书签的人', text: '白露把书签夹进了录取通知书那一页。' } ] } },
    { phase: 'afternoon', scene: { id: 'u4', type: 'act', place: 'citang', who: 'you', text: '听证会没有票箱。{name} 连夜刨了一个枣木票箱送到祠堂，箱口削得刚好一张票：「大事要投，就要投得郑重。」', changes: [ { kind: 'status', who: 'town', text: '表决有了第一个像样的票箱。' } ] } },
    { phase: 'dusk', scene: { id: 'u5', type: 'dialog', place: 'citang', who: 'you', lines: [ { who: 'you', line: '（把票投进自己刨的票箱后，对镜头）我不会说话。我就懂一样：酿坊的梁我上个月才加固过，那梁能再撑一百年，就问你们搬不搬得起。' } ] } },
    { phase: 'night', scene: { id: 'u6', type: 'act', place: 'sanliang', who: 'you', text: '散场后，{name} 修好了三两居吱呀了八年的门轴。罗三两要给钱，他摆手：「门好了，人情记我账上——以后我来喝酒，你多切二两牛肉。」' } },
  ],
  biz: [
    { phase: 'dawn', scene: { id: 'u1', type: 'dialog', place: 'street', who: 'you', text: '{name} 早起帮测量队抬仪器，抬了两趟忽然停手，把单子要过来从头看到尾。', lines: [ { who: 'you', line: '等等……迁建？合同里「配合施工」四个字是几个意思？我做的生意里，这四个字叫坑。' } ], changes: [ { kind: 'relation', who: 'you', target: 'chen', from: '帮开发商抬仪器的', to: '当场撂挑子的', text: '老街人看他的眼神从白眼变成了注视。' } ] } },
    { phase: 'morning', scene: { id: 'u2', type: 'dialog', place: 'gov', who: 'you', lines: [ { who: 'you', line: '（拦住川上代表）做项目的我见多了。你们这节奏要坏事——酒镇的事，得按酒镇的来。先过人心，再过流程。' } ] } },
    { phase: 'noon', scene: { id: 'u3', type: 'act', place: 'sanliang', who: 'you', text: '开发商来找 {name} 做「支持迁建示范户」，报价不低。{name} 把茶喝完，起身走人，只留一句：「示范户你们城里找去，我的店要开在酒镇一百年。」', changes: [ { kind: 'status', who: 'you', text: '拒绝「示范户」报价。' } ] } },
    { phase: 'afternoon', scene: { id: 'u4', type: 'act', place: 'citang', who: 'you', text: '{name} 把自家货车开到祠堂门口，车厢板一放：「条凳上车，老人上车！今晚谁家凳子不够，我的车斗就是看台。」音响也是他的。' } },
    { phase: 'dusk', scene: { id: 'u5', type: 'dialog', place: 'citang', who: 'you', lines: [ { who: 'you', line: '（投完票对镜头）我算了笔账：作坊搬走，我的土产生意死；作坊留下，我顶多三年起步。三年换一百年，这单成了。' } ] } },
    { phase: 'night', scene: { id: 'u6', type: 'act', place: 'sanliang', who: 'you', text: '深夜盘账：今天零收入。但囤在仓库的镇上土酒，一晚上收到 27 条询价私信。{name} 在账本「人情」栏记了一笔——今天的听证，是他来镇里做成的最大一单。' } },
  ],
  recorder: [
    { phase: 'dawn', scene: { id: 'u1', type: 'dialog', place: 'street', who: 'you', text: '{name} 在民宿门口支早饭摊，撞见测量队穿过老街，顺手拍了一段视频发进「新镇民互助群」。', lines: [ { who: 'you', line: '请问这是要修路吗？开坛节前动工，游客来了看工地呀？' }, { who: '测量员', line: '好事，大好事，到时候你们镇就发了。' } ] } },
    { phase: 'morning', scene: { id: 'u2', type: 'dialog', place: 'street', who: 'you', text: '{name} 把短视频转进了城里三个「周边游」群，附了一句民宿文案。', lines: [ { who: 'you', line: '（转发语）我住的镇子，106 岁的米酒作坊今晚听证。不管结果如何，这镇子的酒值得专程来一趟。' } ] } },
    { phase: 'noon', scene: { id: 'u3', type: 'dialog', place: 'sanliang', who: 'you', text: '{name} 默默替白露付了那碗牛肉面的钱，转身时被罗三两看见。', lines: [ { who: 'luo', line: '面钱记我账上。新来的，镇里的娃，轮不到外人破费。' }, { who: 'you', line: '那……我算是半个镇里人了吧？' }, { who: 'luo', line: '（愣了一下）晚上祠堂听证，来了就算。' } ], changes: [ { kind: 'relation', who: 'you', target: 'luo', from: '开民宿的外来客', to: '护着镇里娃的自己人', text: '一碗面钱，买到了一句「自己人」。' } ] } },
    { phase: 'afternoon', scene: { id: 'u4', type: 'dialog', place: 'citang', who: 'you', text: '{name} 提前到祠堂帮着摆条凳，顺手在每条凳上放了张手写卡片。', lines: [ { who: 'you', line: '（卡片上写）「我搬来八个月。今晚我第一次觉得，我也是镇里人。」' } ] } },
    { phase: 'dusk', scene: { id: 'u5', type: 'dialog', place: 'citang', who: 'you', lines: [ { who: 'you', line: '（直播镜头扫过来时，对镜头说）我刚搬来八个月。可这间作坊的酒香我闻了八个月。我投老酒坊，留在原址。' } ] } },
    { phase: 'night', scene: { id: 'u6', type: 'act', place: 'street', who: 'you', text: '{name} 把民宿的灯全部点亮，在门口小黑板写：「今晚酒镇的酒，半价谢客。」老街人一桌一桌坐下，没人提白天的狠话，只有碰碗声。' } },
  ],
  drinker: [
    { phase: 'dawn', scene: { id: 'u1', type: 'act', place: 'jiaofang', who: 'you', text: '{name} 晨路过酿坊，鼻子先醒：「不对。今早的下料比平时重了三分，陈师傅手上有火气——出事了。」他循着味道撞见了打桩队。' } },
    { phase: 'morning', scene: { id: 'u2', type: 'act', place: 'live', who: 'you', text: '直播被掐后，{name} 是第一个打赏的人，备注：「补光灯钱我出。酒镇的嗓子不能哑。」', changes: [ { kind: 'relation', who: 'you', target: 'su', from: '只会在直播间刷「上酒」的', to: '第一个给补光灯打钱的人', text: '苏小满对着打赏名单愣了三秒，笑出声。' } ] } },
    { phase: 'noon', scene: { id: 'u3', type: 'dialog', place: 'sanliang', who: 'you', text: '{name} 在三两居替紧张的人预演听证发言，一段一杯茶——他戒着酒，以茶代酒，却把每个人的发言都调出了酒一样的劲儿。', lines: [ { who: 'you', line: '你这段太平，像掺了水。重说。你心里那句话是啥，就说那句。' } ] } },
    { phase: 'afternoon', scene: { id: 'u4', type: 'act', place: 'jiaofang', who: 'you', text: '陈守酿开坛，递碗到 {name} 面前。{name} 双手接过，只闻，不喝，把酒凑近又放下：「好酒。等作坊留下了，我一次喝个够。」陈守酿看他一眼，没问，只把碗里的酒倒了回去。', changes: [ { kind: 'relation', who: 'you', target: 'chen', from: '镇上的酒评人', to: '戒着酒也来护坊的人', text: '有些话不用问出口。' } ] } },
    { phase: 'dusk', scene: { id: 'u5', type: 'dialog', place: 'citang', who: 'you', lines: [ { who: 'you', line: '（举手发言）我不懂工艺，不懂指标。我懂好酒。好酒骗不了舌头——这间作坊的酒，全省独一份，搬了就没了。就这一句。' } ], changes: [ { kind: 'status', who: 'su', text: '这句「好酒骗不了舌头」在直播间被刷了满屏。' } ] } },
    { phase: 'night', scene: { id: 'u6', type: 'act', place: 'sanliang', who: 'you', text: '庆功桌上人人碰碗，{name} 面前是茶。他翻开《酒镇酒谱》，在今天这页写下：「米酒酿造师第七代，91 票。酒未入口，已知其烈。」' } },
  ],
  scholar: [
    { phase: 'dawn', scene: { id: 'u1', type: 'act', place: 'jiaofang', who: 'you', text: '{name} 晨跑撞见打桩，第一反应是凑近看桩号——编号格式是文旅项目立项码。他拍照存档，转身去了县志办调档案。' } },
    { phase: 'morning', scene: { id: 'u2', type: 'act', place: 'gov', who: 'you', text: '{name} 把公告全文一字不落抄进档案本，连落款日期和公章位置都画了示意图：「按县志记载的规矩，涉坊公文要抄三份存三处。今天起，我来做第三处。」' } },
    { phase: 'noon', scene: { id: 'u3', type: 'act', place: 'library', who: 'you', text: '图书室里，{name} 和顾一夜、白露查到了同一本书。三个人的借书卡插在同一页里。谁也没说话，但谁都记住了谁。', changes: [ { kind: 'relation', who: 'you', target: 'gu', from: '查档案的研究员', to: '借同一页书的人', text: '顾一夜把工艺记录的页码折了个角，朝他那边推了推。' } ] } },
    { phase: 'afternoon', scene: { id: 'u4', type: 'act', place: 'citang', who: 'you', text: '{name} 在县志里翻出一页陈家旧作坊的传习记录，连夜抄在宣纸上，装裱框抱去祠堂：「工艺本白纸黑字——每天谁教、谁学，都有记录。新址也应该把传习安排写清楚。」', changes: [ { kind: 'status', who: 'town', text: '听证会多了一份 作坊的传习记录。' } ] } },
    { phase: 'dusk', scene: { id: 'u5', type: 'dialog', place: 'citang', who: 'you', lines: [ { who: 'you', line: '（举起宣纸）这里是师傅留下的传习记录。今天我们讨论去留，也要把以后怎么教、怎么学写清楚。' } ], changes: [ { kind: 'status', who: 'su', text: '「把手艺教下去」成了直播间新刷屏。' } ] } },
    { phase: 'night', scene: { id: 'u6', type: 'act', place: 'library', who: 'you', text: '深夜，{name} 把今天的档案归档，编号「谷雨-001」。他在被毙三次的论文标题下加了一行小字：「田野实录：一个镇子如何守住自己的根。」' } },
  ],
  outsider: [
    { phase: 'dawn', scene: { id: 'u1', type: 'dialog', place: 'street', who: 'you', text: '{name} 第一个凑上去围观拍照，被老街人警惕地看着。', lines: [ { who: '老街人', line: '你哪的？拍啥子？' }, { who: 'you', line: '我……我住民宿的。就是觉得，这么老的池子，打桩可惜了。' } ] } },
    { phase: 'morning', scene: { id: 'u2', type: 'act', place: 'live', who: 'you', text: '直播被掐时白露举灯的手在抖，{name} 默默接过另一侧的反光板，举了四十分钟，胳膊没换过边。', changes: [ { kind: 'relation', who: 'you', target: 'bai', from: '民宿里那个外地的', to: '帮忙举反光板的大哥哥', text: '白露后来在作业本背面记：今天反光板是两个人举的。' } ] } },
    { phase: 'noon', scene: { id: 'u3', type: 'dialog', place: 'sanliang', who: 'you', text: '{name} 替白露付了面钱，被罗三两看见。', lines: [ { who: 'luo', line: '面钱记我账上。外地娃娃，镇里的娃，轮不到你破费。' }, { who: 'you', line: '我在这里住了半个月了……能算半个镇里人吗？' }, { who: 'luo', line: '（打量他一眼）晚上祠堂，来了就算。' } ] } },
    { phase: 'afternoon', scene: { id: 'u4', type: 'act', place: 'citang', who: 'you', text: '{name} 帮着摆条凳，摆完没走，把每条凳都擦了一遍。有人问他为啥擦，他说：「我明天还坐它。」' } },
    { phase: 'dusk', scene: { id: 'u5', type: 'dialog', place: 'citang', who: 'you', lines: [ { who: 'you', line: '（举手，普通话很标准）我是外地来的，住了半个月。我知道我没资格投票——但如果能投，我投老酒坊。这半个月，全镇人没拿我当外人。作坊没了，这份外人变里人的事，就没了。' } ], changes: [ { kind: 'relation', who: 'you', target: 'town', from: '外地娃娃', to: '说了句镇里话的外人', text: '天井里有人喊：「算他一个！」镇民代表当场给了他列席席。' } ] } },
    { phase: 'night', scene: { id: 'u6', type: 'act', place: 'street', who: 'you', text: '散场后，{name} 在民宿门口站了很久，然后从口袋里掏出那张返程票，撕了。票根扔进涌泉河，漂走了。' } },
  ],
};

// 用户日记（按标签）
export const USER_DIARIES = {
  social: [
    '今天全镇我都快认齐了。原来李叔年轻时候也守过作坊，婶儿家的酱和酿坊下料用的是同一种曲——这种事，不摆茶水摊你永远打听不到。',
    '晚上三两居的长桌，生面孔和镇民混着坐。我发现我天生会干这个：把人凑到一起。城里八年没学会的事，镇里一天就会了。',
    '明天开坛节，我张罗了三桌客。谁说我没有朋友——我有一整个镇。'
  ],
  craft: [
    '今天修了三样东西：公告栏的门板、白露的书箱、三两居的门轴。木头不会说话，但它记得谁对它好。',
    '枣木票箱交出去的时候，全镇人第一次正眼看我这个手艺人。手艺要落在镇子上，这话我今天算说圆了。',
    '酿坊的梁是我加固的。作坊留下了，我的梁就还有一百年的活干。这一单，值。'
  ],
  biz: [
    '今天零收入。拒绝了两笔快钱：示范户，和五万删视频（那是小满的，我替她拒绝了劝她删的人）。',
    '但仓库那批土酒，一夜 27 条询价。作坊留下了，酒镇的招牌就立住了——招牌立住了，我做的每一单都在牌子上。',
    '三年换一百年，这单成了。'
  ],
  recorder: [
    '来镇八个月，今天第一次觉得自己不是「住在这里的外人」。',
    '早上拍测量队，下午摆条凳，晚上在祠堂说了句话——说的时候腿是软的，说完掌声是硬的（是给全镇的，我蹭上了）。',
    '民宿灯全开着，酒半价，其实没赚。可老街人坐下碰碗那一下，我忽然明白我买的不是房子，是门票。'
  ],
  drinker: [
    '戒酒第一百八十七天，今天最难。开坛的酒香就贴着鼻子走，像老朋友拍你脸。',
    '但我以茶代酒替全镇调了一遍听证发言——调完才发现，我不喝酒，酒味却更浓了：原来我上瘾的不是酒，是这镇子。',
    '《酒镇酒谱》今天添了一条：「米酒酿造师第七代，91 票。酒未入口，已知其烈。」'
  ],
  scholar: [
    '翻到老师傅的工艺本时手在抖。先蒸米，再摊凉，几行字背后是每天手把手的传授。今晚我把这件事讲给大家听。',
    '论文被毙三次都说「缺乏现实意义」。今天全村的掌声告诉我：不缺意义，缺现场。',
    '档案编号谷雨-001。从今天起，酒镇的每一件大事，都有第三份存档。'
  ],
  outsider: [
    '今天举了四十分钟反光板，胳膊到现在还在酸。但白露记住了我——她在本子背面写「反光板是两个人举的」。',
    '罗叔说「来了就算」。全镇人喊「算他一个」。我一个外地人，在离家一千公里的祠堂里，投出了人生第一票。',
    '返程票撕了。票根在涌泉河里漂的时候，我忽然觉得，我哪是外乡客——我只是回来得晚的镇里人。'
  ],
};

// 变体刻度：随种子在合理区间浮动，保证「同一输入可复现，不同输入有惊喜」
export const VARIANTS = {
  agreeVotes: (rng) => 85 + Math.floor(rng() * 12),
  againstVotes: (rng) => 6 + Math.floor(rng() * 8),
  fansGain: (rng) => 16000 + Math.floor(rng() * 12000),
  onlinePeak: (rng) => 24000 + Math.floor(rng() * 12000),
  dmCount: (rng) => 120 + Math.floor(rng() * 80),
  tuitionGap: (rng) => [5800, 6800, 7800][Math.floor(rng() * 3)],
};
