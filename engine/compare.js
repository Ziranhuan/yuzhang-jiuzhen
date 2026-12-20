import { cultureForDay } from './culture.js';
// 酒镇 demo2 · 镇报对照（客观事实 vs 角色受限视角）
// 设计原则：
// 1. 镇报是全镇的客观版本，TA 的记录是受限视角——对照着读，对不上的地方就是故事
// 2. 双向信息差：
//    · 镇报有 / TA 不知道（未在场也没听说）→ TA 的盲区
//    · TA 有 / 镇报不写（亲历的日常与私房话）→ 镇报的盲区
// 3. 传闻条目天然与镇报口径冲突（转述失真改数字）——用户自己发现，不替用户下结论

// 主题表：把镇报段落关联到当日场景（关键词匹配，通用不绑死场景 id）
const TOPICS = [
  { key: 'hearing', label: '头条 · 老酒坊去留', useHeadline: true, col: 0, kws: ['表决', '票', '听证', '坊'] },
  { key: 'bai', label: '版面 · 一封录取通知', col: 1, kws: ['录取', '学费', '通知书', '发酵工程'] },
  { key: 'viral', label: '版面 · 镇子破圈了', col: 2, kws: ['直播', '涨粉', '限流', '转发', '私信'] },
];

const cut = (s, n = 72) => {
  const t = String(s || '').trim();
  return t.length > n ? t.slice(0, n) + '……' : t;
};

// 天道事件生命周期 → 对照页阶段标注（brewing→spreading→climax→done，见 tao.js）
const TAO_STAGE_LABEL = { brewing: '起念中', spreading: '传遍老街', climax: '将见分晓' };

function sceneTextOf(scene) {
  return [scene.text, ...(scene.lines || []).map((l) => l.line)].filter(Boolean).join(' ');
}

export function buildCompare(dayData, view, { gameDay, diary = null, taoState = null } = {}) {
  const scenes = dayData.phases.flatMap((p) => p.scenes.map((s) => ({ ...s, _phase: p.id })));
  const liveIds = new Set(view.live.map((s) => s.id));
  const rumorByRef = new Map(view.rumor.map((r) => [r.refScene, r]));
  const cols = dayData.townPaper?.cols || [];

  const matchedSceneIds = new Set();
  const items = TOPICS.map((t) => {
    const official = t.useHeadline
      ? (dayData.townPaper?.headline || '')
      : cut(cols[t.col] ? `${cols[t.col].title}：${cols[t.col].body}` : '', 90);
    const related = scenes.filter((s) => t.kws.some((k) => sceneTextOf(s).includes(k)));
    related.forEach((s) => matchedSceneIds.add(s.id));

    const witnessed = related.find((s) => liveIds.has(s.id));
    const heard = related.map((s) => rumorByRef.get(s.id)).find(Boolean);

    const mine = witnessed
      ? { type: 'witnessed', text: cut(sceneTextOf(witnessed)), phase: witnessed._phase }
      : heard
        ? { type: 'heard', text: cut(heard.text, 90), from: heard.fromName, distortion: heard.distortion }
        : { type: 'unknown' };
    return { key: t.key, label: t.label, official, mine, status: witnessed ? 'witnessed' : heard ? 'heard' : 'unknown' };
  });

  // 第四条：今日天道事件（种子注入的那件镇上事；生命周期进行中带阶段标注）
  if (dayData.tao) {
    const t = dayData.tao;
    const rel = scenes.filter((s) => t.beatSceneIds.includes(s.id));
    const witnessed = rel.find((s) => liveIds.has(s.id));
    const heard = rel.map((s) => rumorByRef.get(s.id)).find(Boolean);
    const mine = witnessed
      ? { type: 'witnessed', text: cut(sceneTextOf(witnessed)), phase: witnessed._phase }
      : heard
        ? { type: 'heard', text: cut(heard.text, 90), from: heard.fromName, distortion: heard.distortion }
        : { type: 'unknown' };
    // 阶段标注只挂在"当日注入的这件事"上（收束后次日注入的是新事件，不带旧阶段）
    const stageTxt = taoState && taoState.eventId === t.id && taoState.stage !== 'done'
      ? TAO_STAGE_LABEL[taoState.stage] || null
      : null;
    items.push({
      key: 'tao',
      label: `版面 · ${t.title}${stageTxt ? `（${stageTxt}）` : ''}`,
      official: t.official,
      mine,
      status: witnessed ? 'witnessed' : heard ? 'heard' : 'unknown',
    });
  }

  // 镇报的盲区：TA 亲历、但不被任何镇报主题覆盖的事（天道事件已由第四条覆盖，排除）
  if (dayData.tao) dayData.tao.beatSceneIds.forEach((id) => matchedSceneIds.add(id));
  const privateScene = view.live
    .filter((s) => !matchedSceneIds.has(s.id) && sceneTextOf(s).length > 12)
    .sort((a, b) => sceneTextOf(b).length - sceneTextOf(a).length)[0] || null;

  return {
    gameDay,
    culture: cultureForDay(gameDay),
    characterName: dayData.residents.find((r) => r.id === 'you')?.name || '来客',
    items,
    private: privateScene
      ? { text: cut(sceneTextOf(privateScene), 80), phase: privateScene._phase, place: dayData.places?.[privateScene.place]?.name || '' }
      : null,
    unseen: view.unseen,
    heardCount: view.rumor.length,
    diary: diary ? { carrier: diary.carrier, text: cut(diary.text, 110), signEcho: diary.signEcho?.name || null, confusion: diary.confusion || null } : null,
  };
}
