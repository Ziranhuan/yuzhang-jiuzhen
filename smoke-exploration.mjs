// 在项目目录运行 node smoke-exploration.mjs 。加 --json 可导出所有受检快照。
import assert from 'node:assert/strict';
import * as g from './public/js/story-exploration.js';
import {emptyProgress} from './public/js/learning-core.js';
const snapshots=[], endings=new Set(), summary=[];
const fresh=()=>g.emptyExploration('visitor');
const has=(s,id)=>g.hearingMaterials(s).some(m=>m.id===id);
function check(s){
  const copy=JSON.parse(JSON.stringify(s));
  assert.deepEqual(g.normalizeExploration(copy),s);
  assert.deepEqual(s.actionLog.map(x=>x.actionId),s.actions);
  for(const phase of g.SLOTS) assert.ok(s.actionLog.filter(x=>x.phase===phase).reduce((t,e)=>t+e.cost,0)<=3);
  snapshots.push(copy);return s;
}
const take=r=>{assert.ok(r.ok,r.message);return check(r.state)};
const act=(s,id)=>take(g.exploreAction(s,id,'turnover-120'));
const next=s=>take(g.advancePhase(s,s.phase));
const deduce=(s,id)=>{
  for(const c of g.INFERENCE_RULES.find(x=>x.id===id).clues)s=take(g.toggleInferenceClue(s,c));
  return take(g.submitInference(s,id));
};
function day(...slots){
  let s=check(fresh());
  for(const slot of slots){
    for(const action of slot.split(' ').filter(Boolean)) s=action.startsWith('+')?deduce(s,action.slice(1)):act(s,action);
    s=next(s);
  }
  return s.phase==='briefing'?next(s):s;
}
const answer=(s,materialId,disclosure=null)=>take(g.respondToHearing(s,{challengeId:g.currentChallenge(s).id,materialId,disclosure}));
function end(s,proposal,card,expected,groups){
  s=take(g.chooseProposal(s,proposal));s=answer(s,card);
  const out=g.storyOutcome(s);assert.equal(out.id,proposal+'-'+expected);
  if(groups) assert.deepEqual(Object.values(s.support.groups),groups);
  endings.add(out.id);summary.push([out.id,s.hearing.rounds.map(r=>r.result).join('/'),Object.values(s.support.groups),out.total]);
  assert.equal(g.exploreAction(s,'read-notice').ok,false);assert.equal(g.advancePhase(s,'done').ok,false);
  assert.equal(g.respondToHearing(s,s.hearing.rounds.at(-1)).ok,false);return s;
}
let s=act(fresh(),'bench');assert.equal(g.exploreAction(s,'bench').ok,false);
assert.equal(g.advancePhase(s,'noon').ok,false);assert.equal(g.chooseProposal(s,'keep').ok,false);
assert.equal(g.exploreAction(next(s),'trace-cool').ok,false);
const studied={...emptyProgress(),seen:['cool','ferment']};
assert.equal(has(g.syncLearningProgress(fresh(),'visitor',studied),'iron-cooling-space'),false);
s=act(s,'blueprint');assert.equal(has(s,'iron-cooling-space'),false);
assert.equal(g.syncLearningProgress(s,'other',studied),s);
assert.equal(g.syncLearningProgress(s,'visitor',{...studied,version:'old'}),s);
assert.throws(()=>g.normalizeExploration(s,'other'));
for(const p of [studied,{...emptyProgress(),read:['nantai']},{...emptyProgress(),craftCompleted:true}]){
  const learned=check(g.syncLearningProgress(s,'visitor',p));assert.ok(has(learned,'iron-cooling-space'));
  assert.deepEqual(g.syncLearningProgress(learned,'visitor',p),learned);
}
const workshop=day('bench trace-cool blueprint +space-terms','watch-vat ask-shift','gu read-notice');
assert.ok(has(workshop,'iron-cooling-space')&&has(workshop,'iron-watch'));
assert.equal(g.respondToHearing(workshop,{challengeId:'shift',materialId:null}).ok,false);
s=answer(workshop,'iron-cooling-space');assert.ok(g.currentChallenge(s).strong.includes('host'));
assert.equal(g.respondToHearing(s,{challengeId:'shift',materialId:'iron-cooling-space'}).ok,false);
const wins=answer(s,'iron-watch');end(wins,'renew','checklist','ready',[2,3,3]);
end(wins,'renew','plan','review',[2,3,2]);
const later=day('bench chen blueprint +teaching-continuity','watch-vat','bai');
assert.equal(has(later,'iron-watch'),false);
const changed=check(g.syncLearningProgress(later,'visitor',studied));assert.ok(has(changed,'iron-watch'));
end(answer(answer(changed,'iron-cooling-space'),'iron-watch'),'keep','continuity','ready',[5,3,0]);
end(answer(answer(later,'space'),'vat-log'),'keep','continuity','ready',[3,1,0]);
const branch=day('bench chen blueprint','ledger settle-luo-ledger','luo su ask-luo-private-floor +trial-plan');
assert.equal(branch.relations.luo.trust,2);
s=answer(branch,'space');assert.equal(g.respondToHearing(s,{challengeId:'shift',materialId:'private-floor'}).ok,false);
const anon=answer(s,'private-floor','anonymous'), named=answer(s,'private-floor','named');
assert.equal(named.relations.luo.trust,0);assert.equal(anon.relations.luo.trust,2);
assert.equal(g.availableHearingMaterials(named).some(x=>x.id==='trial-plan'),false);
const kept=end(anon,'trial','trial-plan','ready',[1,3,0]);
const broken=end(named,'trial','visitors','review',[1,4,-1]);
assert.doesNotMatch(JSON.stringify(g.publicHearingRecord(kept)),/罗三两|别点我的名|一百二/);
assert.match(JSON.stringify(g.publicHearingRecord(broken)),/罗三两转述/);
assert.doesNotMatch(JSON.stringify(g.publicHearingRecord(branch)),/报价|一百二/);
const alt=day('bench chen ledger +shared-hours','blueprint luo','schedule');
end(answer(answer(alt,'space'),'hours'),'trial','shared','ready',[1,3,0]);
const wrong=answer(workshop,'vat-log');assert.equal(wrong.hearing.rounds[0].result,'counter');
end(answer(wrong,null),'renew','checklist','review',[0,0,1]);
for(const proposal of ['keep','renew','trial']) end(answer(answer(day('','',''),null),null),proposal,null,'review',[0,0,0]);
assert.equal(endings.size,6);
const low=day('ledger','settle-luo-ledger');assert.equal(g.exploreAction(low,'ask-luo-private-floor').ok,false);
assert.ok(has(act(act(low,'redact'),'ask-luo-private-floor'),'private-floor'));
const noLedger=day('ledger redact blueprint','luo');assert.equal(noLedger.relations.luo.trust,2);
assert.equal(g.exploreAction(noLedger,'ask-luo-private-floor').ok,false);
const noon=day('ledger');const badMath=g.exploreAction(noon,'settle-luo-ledger','profit-120');assert.ok(!badMath.ok);assert.deepEqual(badMath.state,noon);
assert.equal(g.exploreAction(act(noon,'watch-vat'),'settle-luo-ledger','turnover-120').ok,false);
assert.equal(g.exploreAction(act(noon,'settle-luo-ledger'),'watch-vat').ok,false);
const dusk=day('bench chen blueprint +space-terms +teaching-continuity','');
assert.equal(g.exploreAction(act(dusk,'gu'),'bai').ok,false);
assert.equal(g.exploreAction(act(dusk,'bai'),'gu').ok,false);
assert.equal(new Set(snapshots.flatMap(x=>x.actions)).size,g.EXPLORE_ACTIONS.length);
export {snapshots};
if(process.argv.includes('--json')) console.log(JSON.stringify(snapshots));
else { for(const row of summary) console.log(row.join('  ')); console.log(endings.size+' endings, '+snapshots.length+' snapshot round trips passed.'); }
