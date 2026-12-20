import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { snapshots } from './smoke-exploration.mjs';
import * as g from './public/js/story-exploration.js';
import {buildChoiceDay} from './public/js/story-choices.js';

const base = JSON.parse(readFileSync(new URL('./demo/replay.json',import.meta.url),'utf8'));
const original = structuredClone(base), endings = new Set();
const published = d => JSON.stringify([d.townPaper,d.social]);
for (const s of snapshots) {
  const copy = structuredClone(s);
  const d = buildChoiceDay(base,s), out = d.choiceStory.outcome;
  assert.equal(d.choiceStory.version,5);
  assert.deepEqual(d.phases.flatMap(p=>p.scenes).map(x=>x.id),[...s.actions,...s.hearing.rounds.map(r=>'hearing-'+r.challengeId)]);
  assert.deepEqual(buildChoiceDay(base,g.normalizeExploration(s)),d);
  assert.deepEqual(s,copy);
  if (s.phase !== 'done') {
    assert.equal(out,null); assert.equal(d.townPaper,null); assert.equal(d.social,null); assert.deepEqual(d.diaries,[]);
    continue;
  }
  endings.add(out.id);
  assert.equal(out.id,g.storyOutcome(s).id);
  assert.deepEqual(d.townPaper.cols,g.publicHearingRecord(s));
  assert.equal(d.townPaper.cols.length,3); assert.equal(d.social.video.shots.length,3);
  assert.equal(d.diaries.length,d.residents.length);
  for (const entry of d.diaries) {
    assert.equal(entry.format,'shouji'); assert.ok(entry.entries.every(x=>typeof x==='string'));
    if (!['you','luo'].includes(entry.residentId)) assert.doesNotMatch(entry.entries.join(''),/开发商私下|说好别点我的名/);
  }
  if (s.hearing.rounds[1].disclosure==='anonymous') assert.doesNotMatch(published(d),/罗三两|别点我的名|一百二/);
  if (g.withdrawn(s)) assert.match(published(d),/罗三两转述/);
  if (!s.hearing.rounds[1].disclosure) assert.doesNotMatch(published(d),/报价|别点我的名/);
}
assert.equal(endings.size,6); assert.deepEqual(base,original);
const branch = snapshots.find(s=>s.phase==='hearing' && s.actions.includes('ask-luo-private-floor') && s.inferences.includes('trial-plan') && !s.hearing.rounds.length);
function answer(s,materialId,disclosure=null) {
  const result = g.respondToHearing(s,{challengeId:g.currentChallenge(s).id,materialId,disclosure});
  assert.ok(result.ok,result.message); return result.state;
}
const withHost = answer(branch,'host');
const anon = answer(withHost,'private-floor','anonymous');
const after = answer(g.chooseProposal(anon,'trial').state,'trial-plan');
assert.doesNotMatch(published(buildChoiceDay(base,after)),/罗三两|一百二|别点我的名/);
const draft = g.toggleInferenceClue(withHost,'host').state;
const named = answer(draft,'private-floor','named');
assert.deepEqual(named.inferenceDraft,[]); assert.equal(g.toggleInferenceClue(named,'host').ok,false);
assert.deepEqual(g.normalizeExploration(named),named);
const silent = answer(g.chooseProposal(answer(answer(branch,'space'),'hours'),'keep').state,null);
assert.doesNotMatch(published(buildChoiceDay(base,silent)),/报价|一百二|开发商|别点我的名/);
const fake = structuredClone(after); fake.support.groups.craft=5; fake.relations.luo.trust=3; fake.ap=3;
assert.deepEqual(g.normalizeExploration(fake),after);
assert.throws(()=>g.normalizeExploration({...branch,version:3}));
assert.throws(()=>g.normalizeExploration({...branch,place:'unknown'}));
assert.throws(()=>g.normalizeExploration({...branch,actionLog:[{actionId:'bench',phase:'morning',cost:0}]}));
console.log('PASS · 6 个结局、场景回看、三轮公开纪要、匿名与未公开证言、日记、旧档与数值重算。');
