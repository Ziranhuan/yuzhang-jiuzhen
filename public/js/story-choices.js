// 从已发生的行动生成回看、成果和手记。公开内容只读听证纪要。
import { EXPLORE_ACTIONS, SLOTS, currentChallenge, respondToHearing, hearingMaterials,
  publicHearingRecord, storyOutcome, withdrawn } from './story-exploration.js';

export const PHASES = { morning:'上午', noon:'午后', dusk:'黄昏', briefing:'入席前', hearing:'祠堂听证', done:'散会' };
export const PROPOSALS = {
  keep: { name:'原址修缮', ask:'修缮期间，给师徒找一间照常上课的屋子。',
    title:'后院开课，老作坊可以动工了', next:'白露开门，师傅把周二、周四的课表贴上后院的墙。',
    hint:'上午问师傅要课表，再把它跟草图摆在一起。黄昏去找白露借钥匙。' },
  renew: { name:'有条件迁建', ask:'先到新址摆案，验过工位再定搬期。',
    title:'先摆长案，再定搬期', next:'明早，师徒和顾一夜一起到新址摆案，三个人都要签字。',
    hint:'把长案记录和迁建草图放在一起推理。黄昏给顾一夜留两点行动力。' },
  trial: { name:'错峰试点', ask:'先试一周，把上课和接待错开。',
    title:'周三下午，老街迎来第一拨客人', next:'首周开放后，商户和师徒一起核账，看看课有没有耽误。',
    hint:'让商户挑班次，再找苏小满确认来访时间。把两人的约定拼成首周安排。' },
};
export const VERDICTS = { break:'对方让步', hold:'部分认可', counter:'遭到反驳', pass:'会后再议' };
export const GROUPS = { craft:'师徒', merchant:'商户', public:'街坊' };
const byAction = new Map(EXPLORE_ACTIONS.map(a => [a.id, a]));
export function proposalResult(s) {
  const out = storyOutcome(s);
  if (!out) return null;
  const plan = PROPOSALS[s.hearing.proposal], ready = !out.missing.length;
  const next = ready ? plan.next : s.hearing.rounds[2].result === 'break'
    ? '末轮已有承诺。再听听另一方的顾虑，把甲案和白露的排班查清楚。'
    : s.hearing.proposal === 'trial' && withdrawn(s)
      ? '接待人撤回了承诺。下次可匿名请经办人核对报价，保住周三的班次。' : plan.hint;
  return { ...out, ready, next, title:ready ? plan.title : plan.name + '，留待复核',
    text:ready ? plan.next : '仍待解决的事项有' + out.missing.join('、') + '。' };
}

// 重新生成每轮的发难和回话，不给存档另存一份可失真的对白。
export function hearingLog(s) {
  let before = { ...s, phase:'hearing', hearing:{ proposal:null, rounds:[] }, support:{ groups:{ craft:0, merchant:0, public:0 } } };
  const materials = hearingMaterials(s);
  return s.hearing.rounds.map((row, index) => {
    if (index === 2) before = { ...before, hearing:{ ...before.hearing, proposal:s.hearing.proposal } };
    const q = currentChallenge(before), result = respondToHearing(before, row);
    before = result.state;
    const title = materials.find(m => m.id === row.materialId)?.title;
    const shown = row.disclosure === 'anonymous' ? '匿名请求复核补贴' : row.disclosure === 'named' ? '点名出示私下报价' : title || '请记待补';
    return { id:'hearing-' + q.id, type:'dialog', who:q.who, place:'citang', title:`第${index + 1}轮 · ${VERDICTS[row.result]}`,
      question:q.question, shown, text:result.reply, lines:[{who:q.who,line:q.question},{who:'you',line:shown},{who:q.who,line:result.reply}] };
  });
}

function publish(s, out) {
  const cols = publicHearingRecord(s), plan = PROPOSALS[s.hearing.proposal];
  const summary = out.ready ? plan.next : '本次提案留待复核。' + out.text;
  const townPaper = { issue:'开坛节前一日 · 祠堂听证特刊', headline:out.title,
    sub:`${plan.name} · 三轮质询 · 净支持 ${out.total}`, cols,
    editorNote:'南台米酒要先蒸米，出甑摊凉，再拌曲。给来客留个位置，也得给做酒的人留一张案。', tomorrow:summary };
  const social = {
    xiaohongshu:{ title:out.title, body:[...cols.map(c => c.body), summary].join('\n'), comments:[] },
    video:{ title:out.title, hook:'一张长案，周二十点到底归谁？', endCard:summary,
      shots:cols.map((c,i) => ({ t:`${i*5}–${i*5+5} 秒`, visual:['甲案旁的签到簿','摊开的值班表','祠堂门口的公示栏'][i], vo:c.body })) },
    moments:cols.map(c => ({ who:'听证记录', text:c.body, scene:c.title })),
  };
  return { townPaper, social };
}

const voices = {
  chen:'收工时，我把两张小凳又挪到案子两边。少一张，白露就得站着记一上午。',
  bai:'我在课表上描了一圈周二。谁要借案子，先来看这一圈。',
  luo:'算盘搁回抽屉了。开门做生意，最怕一句“顺手帮个忙”。',
  gu:'我把草图翻到背面，把会上还没说准的地方空出来。',
  su:'邀请还留在草稿箱里。先把哪天能来、谁来接人写准了再发。',
  you:'散会时，祠堂只剩一盏灯。我把今天听到的几句话重新抄了一遍。',
};
function diariesFor(residents, s, outcome) {
  return residents.map(r => {
    const entries = [voices[r.id] || voices.you];
    for (const id of s.actions) {
      const a = byAction.get(id);
      if (r.id === 'you' || a.who === r.id) entries.push(`「${a.clue.title}」${a.clue.text}`);
    }
    if (r.id === 'you') entries.push(...hearingMaterials(s).filter(m => m.kind !== 'clue').map(m => `「${m.title}」${m.text}`));
    if (r.id === 'luo' || r.id === 'you') {
      if (withdrawn(s)) entries.push(r.id === 'luo' ? '答应过不点名的。周三这班，我不接了。' : '我说出了名字。罗三两把接待签条抽走了。');
      else if (s.hearing.rounds[1].disclosure === 'anonymous') entries.push('那笔补贴只记了疑点。会上守住了不点名的约定。');
    }
    entries.push(outcome.title + '。' + outcome.text);
    return { residentId:r.id, format:'shouji', title:r.name + ' · 听证之夜', styleNote:'谷雨 · 私人手记', entries };
  });
}

export function buildChoiceDay(base, exploration) {
  const d = structuredClone(base), s = exploration, outcome = proposalResult(s);
  const log = hearingLog(s);
  d.phases = SLOTS.map(id => ({ id, label:PHASES[id], scenes:s.actionLog.filter(e => e.phase === id).map(e => {
    const a = byAction.get(e.actionId);
    return { id:a.id, place:a.place, type:'dialog', who:a.who, title:a.label, text:a.reply,
      lines:[{who:'you', line:a.label}, {who:a.who, line:a.reply}] };
  }) }));
  d.phases.push({ id:'night', label:PHASES.hearing, scenes:log });
  d.choiceStory = { version:5, exploration:s, outcome };
  d.cliffhanger = { text:outcome?.text || '周二，长案归谁？', hint:outcome?.next || '把两份排班摊开，看看哪里撞了时间。' };
  d.townPaper = null; d.social = null; d.diaries = [];
  if (outcome) {
    Object.assign(d, publish(s, outcome));
    d.diaries = diariesFor(d.residents, s, outcome);
  }
  return d;
}
