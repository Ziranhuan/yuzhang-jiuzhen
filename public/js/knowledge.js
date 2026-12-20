// 江西酒文化公开资料；事实内容与虚构小镇剧情分开维护。
export const CONTENT_VERSION = 'nanchang-2026-11-v1';
export const SOURCES = {
  nanchang: { title: '南昌市政府 · 市级非遗项目简介', url: 'https://www.nc.gov.cn/ncszf/whtya/201911/aa1f950471794a6bb6f4d83962001fe6.shtml', date: '2019-11', checkedAt: '2026-11-29' },
  nantai: { title: '南昌市政府 · 第六批市级非遗名录', url: 'https://www.nc.gov.cn/ncszf/xxgkzcwj/201909/5d136730f97641408eb969e0be372b75.shtml', date: '2019-09', checkedAt: '2026-11-29' },
  dingfang: { title: '南昌市政府 · 非遗代表性传承人名录', url: 'https://www.nc.gov.cn/ncszf/whtya/201812/8be24b6244b1443881901d307103f4a5.shtml', date: '2018-12', checkedAt: '2026-11-29' },
  longnan: { title: '龙南市政府 · 杨村米酒酿造技艺', url: 'https://www.jxln.gov.cn/lnzf/c104705/202208/fb83742c1dd34e598c6b175d2e089f41.shtml', date: '2022-08-10', checkedAt: '2026-11-29' },
  site: { title: '商务部老字号数字博物馆 · 四特', url: 'https://lzhbwg.mofcom.gov.cn/edi_ecms_web_front/thb/detail/346fbf7bc567487cb3be48fabc3380f2', date: '', checkedAt: '2026-11-29' },
};

export const CULTURE_TOPICS = [
  { id: 'nantai', place: '南昌 · 进贤', title: '南台米酒', subtitle: '从一甑糯米，认识一门手艺', seal: '米', sourceIds: ['nantai', 'nanchang'],
    paragraphs: ['南台米酒酿造技艺属于进贤县，列入南昌市第六批市级非物质文化遗产代表性名录。', '南昌市公开资料记载，其原料包括糯米与山泉水，工序涵盖浸泡、蒸熟、摊凉、拌曲、发酵和取酒等环节。接下来的动画以这一地方工艺为例。'],
    takeaway: '记住地点与工序：南昌进贤，先蒸熟、再摊凉、后拌曲。', related: 'craft' },
  { id: 'dingfang', place: '南昌 · 向塘', title: '向塘丁坊酒', subtitle: '一处地名，连着一段酿造记忆', seal: '坊', sourceIds: ['dingfang', 'nanchang'],
    paragraphs: ['向塘丁坊酒制作技艺见于南昌市非遗资料。了解南昌米酒，可以从不同乡镇的名称、器具和酿造记录入手。', '丁坊与南台是两个不同的地方线索。认识一种地方酒时，先确认产地和技艺名称，再读它的历史；不同地方的做法应分别记录。'],
    takeaway: '丁坊与向塘相连，南台与进贤相连。地方名称也是文化线索。' },
  { id: 'lidu', place: '南昌 · 进贤李渡', title: '李渡烧酒', subtitle: '把江西的酒文化看得更完整', seal: '渡', sourceIds: ['nanchang'],
    paragraphs: ['李渡烧酒酿造技艺同样见于南昌市非遗项目介绍。它让我们看到，南昌酒文化包含不同酒种与工艺。', '学堂把李渡烧酒作为延伸阅读。浏览米酒与烧酒时，要分别核对原料和工序，不能把南台米酒的八道工序当成所有酒的统一配方。'],
    takeaway: '江西酒文化具有多样性；酒种、地方和工艺需要一起理解。' },
  { id: 'yangcun', place: '赣州 · 龙南杨村', title: '杨村米酒', subtitle: '走近赣南的客家生活', seal: '客', sourceIds: ['longnan'],
    paragraphs: ['龙南市公开资料将杨村米酒介绍为客家米酒。当地记录中，蒸饭、拌入酒饼、发酵和取酒连接着家庭生活与手艺传授。', '资料还记载了焐酒，当地也称焙酒。这个环节可以帮助我们观察地方工艺的差别，不应直接加进南台米酒的流程。'],
    takeaway: '杨村在龙南；焐酒是这份地方工艺记录中的观察重点。' },
  { id: 'site', place: '宜春 · 樟树', title: '樟树四特酒', subtitle: '同样从粮食出发，各有自己的工艺', seal: '樟', sourceIds: ['site'],
    paragraphs: ['商务部老字号数字博物馆介绍，四特酒企业位于江西樟树，其白酒属于特香型。', '学习江西酒文化，需要把地方米酒与不同类型的白酒放回各自的工艺背景。原料、工序和产品类别一起看，才能避免只凭名字作判断。'],
    takeaway: '樟树四特属于特香型白酒，是本学堂的江西酒文化延伸内容。' },
];

export const CRAFT_STEPS = [
  { id: 'soak', name: '清洗浸泡', short: '浸米', action: '让米吸水', text: '糯米经过清洗与浸泡，为接下来的蒸制作准备。', observation: '看一看：米粒进入水中，工序从原料处理开始。' },
  { id: 'steam', name: '上甑蒸熟', short: '蒸米', action: '升起蒸汽', text: '浸泡之后，糯米上甑蒸熟。甑是这里使用的蒸制器具。', observation: '记一记：蒸熟在前，摊凉在后。' },
  { id: 'cool', name: '起锅摊凉', short: '摊凉', action: '摊开米饭', text: '蒸熟的米饭出甑摊凉，然后进入拌曲环节。', observation: '想一想：蒸米之后，下一道并不是直接装坛。' },
  { id: 'starter', name: '拌曲入缸', short: '拌曲', action: '拌入酒曲', text: '摊凉后拌入酒曲，移入发酵用缸。', observation: '认一认：酒曲、米饭和缸，在这一环节相遇。' },
  { id: 'ferment', name: '搭锅发酵', short: '发酵', action: '观察变化', text: '按地方工序进入发酵阶段，手艺人持续观察变化。', observation: '动画压缩了等待过程，展示的是工序关系。' },
  { id: 'basket', name: '竹篓入缸', short: '入篓', action: '放入竹篓', text: '竹篓入缸是公开资料列出的后续工序之一。', observation: '认一认：竹篓也是这门手艺的器具线索。' },
  { id: 'observe', name: '酒体观察', short: '观察', action: '查看酒体', text: '手艺人观察酒体，再进入下一环节。', observation: '想一想：记录与观察，同样属于酿造手艺。' },
  { id: 'jar', name: '灌装入坛', short: '入坛', action: '完成入坛', text: '酒液灌装入坛，这一组工序的学习到此完成。', observation: '把八道工序串起来，再到排序挑战试一试。' },
].map(s => ({ ...s, sourceIds: ['nanchang'] }));

// answer 为零起始下标；问答围绕资料理解，不鼓励饮酒或作功效判断。
export const QUESTIONS = [
  { id: 'q-place', topicId: 'nantai', question: '南台米酒酿造技艺对应南昌的哪个地方？', options: ['进贤', '樟树', '龙南'], answer: 0, explanation: '南昌市第六批市级非遗名录将该项目的申报地区列为进贤县。', sourceIds: ['nantai'] },
  { id: 'q-material', topicId: 'nantai', question: '南台米酒资料中提到的主要粮食原料是什么？', options: ['葡萄', '糯米', '大麦芽'], answer: 1, explanation: '项目简介记载其使用糯米，并介绍了清洗浸泡等后续工序。', sourceIds: ['nanchang'] },
  { id: 'q-cool', topicId: 'nantai', question: '白露刚把米饭蒸熟。按照学堂的工艺顺序，下一步应该是什么？', options: ['灌装入坛', '竹篓入缸', '起锅摊凉'], answer: 2, explanation: '南台米酒流程中，蒸熟后先摊凉，再拌曲入缸。', sourceIds: ['nanchang'] },
  { id: 'q-order', topicId: 'nantai', question: '哪一组先后顺序与南台米酒工艺相符？', options: ['摊凉 → 拌曲 → 发酵', '发酵 → 浸米 → 蒸米', '入坛 → 蒸米 → 拌曲'], answer: 0, explanation: '这三个环节依次连接；理解顺序，比只记住工序名字更有用。', sourceIds: ['nanchang'] },
  { id: 'q-dingfang', topicId: 'dingfang', question: '在南昌地方酒文化中，“丁坊”与哪个地点相连？', options: ['龙南杨村', '向塘', '樟树'], answer: 1, explanation: '南昌市非遗资料使用的项目名称为“向塘丁坊酒制作技艺”。', sourceIds: ['dingfang'] },
  { id: 'q-diversity', topicId: 'lidu', question: '看到“李渡烧酒”时，怎样继续了解更准确？', options: ['直接照搬南台米酒的流程', '只看名字猜工艺', '查阅李渡自己的技艺资料'], answer: 2, explanation: '李渡烧酒有自己的技艺条目，地方酒的工序应分别核对。', sourceIds: ['nanchang'] },
  { id: 'q-yangcun', topicId: 'yangcun', question: '杨村米酒对应江西哪一地的客家文化？', options: ['龙南', '南昌向塘', '樟树'], answer: 0, explanation: '龙南市发布的杨村米酒介绍，记录了当地客家米酒工艺。', sourceIds: ['longnan'] },
  { id: 'q-wu', topicId: 'yangcun', question: '龙南杨村的工艺资料中，“焐酒”在当地也叫什么？', options: ['下沙', '焙酒', '蒸馏'], answer: 1, explanation: '地方资料将焐酒也称作焙酒；它是识别当地工艺的一条线索。', sourceIds: ['longnan'] },
  { id: 'q-site', topicId: 'site', question: '四特酒的地方文化线索指向哪里？', options: ['进贤南台', '龙南杨村', '江西樟树'], answer: 2, explanation: '商务部老字号数字博物馆记载，四特酒企业位于江西樟树。', sourceIds: ['site'] },
  { id: 'q-type', topicId: 'site', question: '四特酒在资料中属于哪一类？', options: ['特香型白酒', '南台米酒', '果酒'], answer: 0, explanation: '其白酒属于特香型。江西酒文化包含不同类别，需要分别认识。', sourceIds: ['site'] },
  { id: 'q-read', topicId: 'dingfang', question: '朋友想认识丁坊酒，你会先推荐哪种阅读方法？', options: ['把小镇人物的话当成史料', '核对产地、技艺名称与资料出处', '只记宣传口号'], answer: 1, explanation: '带着地名和技艺名称查阅公开资料，可以区分文化事实与虚构故事。', sourceIds: ['dingfang'] },
  { id: 'q-scope', topicId: 'nantai', question: '学完八道工序后，哪句话最准确？', options: ['所有江西酒都必须有这八步', '所有米酒工艺都完全相同', '这是南台米酒的一个地方工艺案例'], answer: 2, explanation: '本动画采用南台米酒项目简介的流程，其他地方工艺应另查资料。', sourceIds: ['nanchang'] },
];
