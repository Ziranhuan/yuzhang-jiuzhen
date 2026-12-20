// 单日规则。只有玩家提交行动、收段或回应质询时才推进。
import { EXPLORE_PLACES, EXPLORE_ACTIONS, INFERENCE_RULES, IRON_RULES, SLOTS } from './story-data.js';
import { CONTENT_VERSION, CRAFT_STEPS, CULTURE_TOPICS } from './knowledge.js';
export { EXPLORE_PLACES, EXPLORE_ACTIONS, INFERENCE_RULES, IRON_RULES, SLOTS };
const stages = [...SLOTS, 'briefing', 'hearing', 'done'];
const indexed = xs => new Map(xs.map(x=>[x.id,x]));
const actions = indexed(EXPLORE_ACTIONS), rules = indexed(INFERENCE_RULES);
const hasAll = (xs,ys=[]) => ys.every(y=>xs.includes(y));
const zero = () => ({craft:0,merchant:0,public:0});
const clamp = (n,min,max)=>Math.min(max,Math.max(min,n));
const fail = (state,message)=>({ok:false,state,message});
const ok = (state,extra={})=>({ok:true,state,...extra});
export function emptyExploration(owner='visitor') {
  return {version:5,owner,phase:SLOTS[0],ap:3,place:'jiaofang',actions:[],actionLog:[],inferences:[],inferenceDraft:[],
    learning:{version:CONTENT_VERSION,read:[],seen:[],craftCompleted:false},relations:{luo:{trust:0}},
    support:{groups:zero()},hearing:{proposal:null,rounds:[]}};
}
export function syncLearningProgress(s,owner,p) {
  if (owner!==s.owner || p?.version!==CONTENT_VERSION || s.phase==='done') return s;
  const merge = (k,pool) => [...new Set([...s.learning[k],...(Array.isArray(p[k])?p[k]:[])])]
    .filter(id=>pool.some(x=>x.id===id));
  return {...s,learning:{version:CONTENT_VERSION,read:merge('read',CULTURE_TOPICS),seen:merge('seen',CRAFT_STEPS),
    craftCompleted:s.learning.craftCompleted || p.craftCompleted===true}};
}
export function collectedClues(s){return s.actions.map(id=>actions.get(id).clue);}
const owned = s=>collectedClues(s).map(c=>c.id);
export function hearingMaterials(s){
  const clues=owned(s), k=s.learning;
  const iron=IRON_RULES.filter(r=>hasAll(clues,r.clues) && (clues.includes(r.field) || k.craftCompleted ||
    k.seen.includes(r.step) || (r.topic && k.read.includes(r.topic))));
  return [...collectedClues(s).map(c=>({...c,kind:'clue'})),...s.inferences.map(id=>({...rules.get(id),kind:'inference'})),
    ...iron.map(c=>({...c,kind:'craft-evidence'}))];
}
export function canAct(s,id){
  const a=actions.get(id);
  if (!a || !a.slots.includes(s.phase)) return '不在走访时段';
  if (s.actions.includes(id)) return '已记录，可免费回看';
  if (!hasAll(owned(s),a.needs)) return '缺现场记录';
  if (!hasAll(s.inferences,a.requires)) return '先把两条记录连成判断';
  if (s.relations.luo.trust < (a.requiresTrust?.luo||0)) return '他还在看你怎么处理这本账';
  return s.ap<a.cost ? '本时段行动力不足' : null;
}
export function exploreAction(s,id,answer){
  const why=canAct(s,id); if(why) return fail(s,why);
  if(id==='settle-luo-ledger' && answer!=='turnover-120') return fail(s,'先算少了多少单。账上记的是流水还是利润？');
  const a=actions.get(id), trust=clamp(s.relations.luo.trust+(a.trustDelta?.luo||0),0,3);
  return ok({...s,place:a.place,ap:s.ap-a.cost,actions:[...s.actions,id],relations:{luo:{trust}},
    actionLog:[...s.actionLog,{actionId:id,phase:s.phase,cost:a.cost}]},{action:a});
}
export function advancePhase(s,expectedPhase){
  if(s.phase!==expectedPhase || ![...SLOTS,'briefing'].includes(s.phase)) return fail(s,'阶段已变更');
  const phase=stages[stages.indexOf(s.phase)+1];
  return ok({...s,phase,ap:SLOTS.includes(phase)?3:0});
}
export function toggleInferenceClue(s,id){
  if(s.phase==='done'||!owned(s).includes(id)||(withdrawn(s)&&id==='host')) return fail(s,'不能放入推理桌');
  const d=s.inferenceDraft;
  if(d.includes(id)) return ok({...s,inferenceDraft:d.filter(x=>x!==id)});
  return d.length<2?ok({...s,inferenceDraft:[...d,id]}):fail(s,'请先移走一条');
}
export function submitInference(s,id){
  const r=rules.get(id);
  if (id==='trial-plan' && withdrawn(s)) return fail(s,'接待人已撤回承诺，试点安排无法成立');
  if(s.phase==='done'||!r||s.inferences.includes(id)||s.inferenceDraft.length!==2||!hasAll(s.inferenceDraft,r.clues))
    return fail(s,'这两条材料尚不能形成新的判断');
  return ok({...s,inferences:[...s.inferences,id],inferenceDraft:[]});
}

// 前两问不预设立场，第三问依提案切换。按出牌时的状态确定让步和追问。
export const HEARING_CHALLENGES = {
  table:{who:'gu',group:'craft',question:'按送审稿，周二十点只借甲案一角签个到。哪一步会被挤掉？',
    strong:['iron-cooling-space'],valid:['space','plan','space-terms','lessons','cool-note'],
    concede:'顾一夜把签到的红圈从甲案挪到街口。“好，这张案子完整留给师徒。”',
    counter:'“你说的这一页，哪一行写着甲案怎么用？”'},
  shift:{who:'luo',group:'merchant',question:'下午三点让白露顺路带队，店家八十元包干。人和账，哪一头排不下？',
    strong:['iron-watch','shared'],valid:['hours','balance','host','shared-hours','vat-log','notice','watch-note','visitors'],
    concede:'“周二这班先划掉，另排一班。”',counter:'“案子归谁我听明白了。现在问的是谁能离店，谁来领队。”'},
  keep:{who:'chen',group:'craft',question:'原址动工，周二十点我带白露上哪儿上课？',
    strong:['continuity'],valid:['lessons','teaching-continuity','space'],
    concede:'“后院的钥匙在白露那儿。课照上，我来贴新课表。”',counter:'“你手上这张纸，借得来一间屋吗？”'},
  renew:{who:'bai',group:'public',question:'新址要是还挤着一张案子，谁去验？什么时候验？',
    strong:['checklist'],valid:['plan','space-terms','iron-cooling-space','iron-watch'],
    concede:'“明早我和师傅跟顾一夜去摆案。三个人都签了字，再排搬的日子。”',counter:'“我明早跟谁去量？这张纸上找不到人。”'},
  trial:{who:'luo',group:'merchant',question:'先开一周也行。哪天不占课，谁在街口接第一拨人？',
    strong:['trial-plan'],valid:['host','shared','visitors','shared-hours'],
    concede:'“周三下午，街口我来守。等这拨人走了，再算这周的账。”',counter:'“请帖发得出去，街口有人等吗？”'}
};
export function currentChallenge(s){
  if(s.phase!=='hearing') return null;
  const {rounds,proposal}=s.hearing, id=['table','shift',proposal][rounds.length];
  if(!id) return null;
  const q={id,...HEARING_CHALLENGES[id]};
  if(id==='shift' && rounds[0].result==='break'){
    q.question='签到搬到街口了。白露三点来带队，商户拿八十元。换哪一班有人接，或者哪笔账不合？';
    q.strong=[...q.strong,'host'];
  }
  if(rounds.length===2){
    const intro={break:'“刚才那一条记下了。”',hold:'“你说的那一半，先记着。”',counter:'“上一笔账还没说清。”',pass:'“上一项先留白。”'};
    q.question=intro[rounds[1].result]+q.question;
    if(id==='trial' && hasAll(owned(s),['shared','host']) && !withdrawn(s)) q.strong=[...q.strong,'shared','host'];
  }
  return q;
}
export function chooseProposal(s,proposal){
  if(s.phase!=='hearing'||s.hearing.rounds.length!==2||s.hearing.proposal!==null||!['keep','renew','trial'].includes(proposal))
    return fail(s,'须先完成两轮公共质询，提案一经确认即锁定');
  return ok({...s,hearing:{...s.hearing,proposal}});
}
export const withdrawn = s=>s.hearing.rounds.some(r=>r.disclosure==='named');
export function availableHearingMaterials(s){
  return hearingMaterials(s).filter(c=>!s.hearing.rounds.some(r=>r.materialId===c.id) &&
    !(withdrawn(s)&&['host','trial-plan'].includes(c.id)) && (c.id!=='private-floor'||currentChallenge(s)?.id==='shift'));
}
export function respondToHearing(s,{challengeId,materialId,disclosure=null}){
  const q=currentChallenge(s);
  if(!q||q.id!==challengeId) return fail(s,'请核对当前质询');
  if(materialId!==null&&!availableHearingMaterials(s).some(c=>c.id===materialId)) return fail(s,'材料未取得、已出示或已撤回');
  const quote=materialId==='private-floor', named=disclosure==='named';
  if(quote?!['named','anonymous'].includes(disclosure):disclosure!==null) return fail(s,'核对证言公开方式');
  const comparison=owned(s).some(id=>['plan','notice'].includes(id));
  const result=materialId===null?'pass':quote?(comparison?(named?'break':'hold'):'counter'):
    q.strong.includes(materialId)?'break':q.valid.includes(materialId)?'hold':'counter';
  const delta=zero(), groups={...s.support.groups};
  if(['hold','break'].includes(result)) delta[q.group]=(result==='break'?2:1)+(s.hearing.rounds.at(-1)?.result==='break'?1:0);
  if(result==='counter'||named) delta.public=-1;
  for(const k of Object.keys(delta)){
    groups[k]=clamp(groups[k]+delta[k],-5,5);delta[k]=groups[k]-s.support.groups[k];
  }
  const reply=quote ? (comparison ? (named?'顾一夜把两份报价列入公开复核。罗三两沉下脸。“我说过别点名。周三另请人吧。”':'“两份说法，先不记店名。请经办人把公示的数再核一次。”'):'“你说有人另开过价，公示的数在哪儿？”')+(named&&!comparison?'罗三两不再答应接待。':'') :
    result==='break'? q.concede : result==='counter'? q.counter : result==='pass'?'“这一栏先空着，散会后补。”':
    ({table:'“这能看出挤。你说还缺哪道工序的地方？”',shift:'“算一条依据。排班和补贴还得再核。”',keep:'“有了上课的日子，临时教室呢？”',renew:'“看见缺项了。谁签字验收？”',trial:'“把没填的班次或接待人补上，再发请帖。”'})[q.id];
  const row={challengeId,materialId,disclosure,result,supportDelta:delta};
  const rounds=[...s.hearing.rounds,row];
  return ok({...s,phase:rounds.length===3?'done':'hearing',support:{groups},
    inferenceDraft:named?s.inferenceDraft.filter(id=>id!=='host'):s.inferenceDraft,
    relations:named?{luo:{trust:0}}:s.relations,hearing:{...s.hearing,rounds}},{row,reply});
}
export function storyOutcome(s){
  if(s.phase!=='done') return null;
  const scores=Object.values(s.support.groups), total=scores.reduce((a,b)=>a+b,0);
  const missing=[];
  if(s.hearing.rounds[2].result!=='break') missing.push({keep:'临时教室与课表',renew:'验案人和复核日期',trial:'首周接待人与错峰时段'}[s.hearing.proposal]);
  if(total<4) missing.push('净支持未到 4');
  if(scores.filter(n=>n>0).length<2) missing.push('支持群体不足两方');
  return {id:s.hearing.proposal+(missing.length?'-review':'-ready'),total,missing};
}

// 读取通过结构校验的 v5 快照。以日志为准重建 AP、信任和票数，重建过程没有 I/O。
export function normalizeExploration(input, owner='visitor') {
  const seed=emptyExploration(owner);
  if(input===undefined) return seed;
  if(input?.version!==5||input.owner!==owner||input.learning?.version!==CONTENT_VERSION)
    throw new Error('版本或账号不同，请保留原档并另开一日');
  if (!EXPLORE_PLACES.some(p => p.id === input.place) || !Array.isArray(input.actionLog) ||
      !Array.isArray(input.inferences) || new Set(input.inferences).size !== input.inferences.length ||
      !Array.isArray(input.inferenceDraft) || !Array.isArray(input.hearing?.rounds)) throw new Error('存档结构不完整');
  if (input.actionLog.length > 9 || input.inferenceDraft.length > 2 || input.hearing.rounds.length > 3 ||
      new Set(input.inferenceDraft).size !== input.inferenceDraft.length) throw new Error('记录条数异常');
  let s=syncLearningProgress(seed,owner,input.learning);
  const take=r=>{ if(!r.ok) throw new Error(r.message); s=r.state; };
  const goTo=phase=>{
    if(!stages.includes(phase)||stages.indexOf(phase)<stages.indexOf(s.phase)) throw new Error('时段顺序错误');
    while(s.phase!==phase) take(advancePhase(s,s.phase));
  };
  const infer=id=>{
    const r=rules.get(id); if(!r || !input.inferences.includes(id)) throw new Error('推理未完成');
    for(const clue of r.clues) take(toggleInferenceClue(s,clue));
    take(submitInference(s,id));
  };
  for(const entry of input.actionLog){
    goTo(entry.phase);
    const a=actions.get(entry.actionId);
    if(!a||a.cost!==entry.cost) throw new Error('行动费用错误');
    for(const id of a.requires||[]) if(!s.inferences.includes(id)) infer(id);
    take(exploreAction(s,a.id,'turnover-120'));
  }
  for(const id of input.inferences) if(!s.inferences.includes(id)) infer(id);
  s={...s,place:input.place,inferences:[...input.inferences]};
  for(const id of input.inferenceDraft) take(toggleInferenceClue(s,id));
  goTo(input.phase==='done'?'hearing':input.phase);
  for(const round of input.hearing.rounds){
    if(s.hearing.rounds.length===2) take(chooseProposal(s,input.hearing.proposal));
    take(respondToHearing(s,round));
  }
  if(input.hearing.proposal!==null && s.hearing.proposal===null) take(chooseProposal(s,input.hearing.proposal));
  if(s.phase!==input.phase) throw new Error('结算阶段不一致');
  return s;
}

// 只把公开发言交给镇报和分享视图。匿名原话、私聊与未使用的记录不出现在此投影中。
export function publicHearingRecord(s) {
  const book=indexed(hearingMaterials(s));
  // 即使别轮用过带姓名的接待承诺，匿名纪要也不把店名和报价放在同一份报纸上。
  const anonymous = s.hearing.rounds.some(r => r.disclosure === 'anonymous');
  const publicText = {
    'iron-cooling-space':'周二十点，师徒用整张甲案摊凉，签到得另找地方。',
    'iron-watch':'白露三点要在缸房签字，街口也排了她领队，替班栏还空着。',
    space:'甲案只有一张，周二十点师徒要在案上摆满竹匾。',
    plan:'开放日排班把周二十点的签到安排在甲案，下午三点由白露领队。',
    'cool-note':'白露演示时，摊凉用的竹匾铺满了甲案。',
    'vat-log':'下周二三点，缸房值守簿上的签字人是白露。',
    'watch-note':'这间作坊由到场观察发酵的人签下当班记录。',
    'balance':'接团少了十二单。这里算的是流水差额，利润还要扣除成本。',
    receipt:'营业底联已退还，会上只留合计。',
    host:'已有商户同意在首周周三下午接待。',
    'trial-plan':'首周周三由商户接待，另有人负责约客和收反馈。',
    notice:'接待补贴公示每场八十元封顶。',
  };
  return s.hearing.rounds.map((r,i)=>{
    const item = book.get(r.materialId);
    let shown = !item ? ['甲案签到与上课安排待核。','领队班次和补贴尚待核实。','本次提案的执行安排待补。'][i]
      : publicText[item.id] || item.text;
    if (anonymous) shown = shown.replaceAll('罗三两','一位商户');
    if(r.disclosure==='anonymous') shown='有商户提出补贴报价有出入，请经办人复核。';
    if(r.disclosure==='named') shown='罗三两转述曾有每场一百二十元的报价，请经办人核实。';
    if(r.result==='break' && r.challengeId==='trial') shown='首周定在周三下午，由商户到街口接待。';
    const verdict={break:'对方让步',hold:'部分认可',counter:'异议未解',pass:'会后再议'}[r.result];
    return {title:'第'+(i+1)+'轮 · '+verdict,body:shown};
  });
}
