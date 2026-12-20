import { EXPLORE_PLACES, EXPLORE_ACTIONS, INFERENCE_RULES, IRON_RULES, SLOTS,
  collectedClues, hearingMaterials, canAct, exploreAction, advancePhase, toggleInferenceClue,
  submitInference, currentChallenge, chooseProposal, availableHearingMaterials, respondToHearing, withdrawn } from './story-exploration.js';
import { PHASES, PROPOSALS, GROUPS, VERDICTS } from './story-choices.js';
import { esc } from './components.js';

const opportunity = { bench:'长案', chen:'旧课表', 'trace-cool':'看竹匾', blueprint:'排班', ledger:'看账',
  'watch-vat':'看缸', 'ask-shift':'问交班', 'settle-luo-ledger':'核账', bai:'借教室', gu:'约验案',
  luo:'排班次', su:'约来客', schedule:'对日程', redact:'还底联', 'read-notice':'抄公示', 'ask-luo-private-floor':'问报价' };
const nextLabel = { morning:'进入午后', noon:'进入黄昏', dusk:'去祠堂准备', briefing:'入席听证' };
const sceneHooks = {
  morning:'周二十点，游客要借甲案签到。问问师徒，那张案子平时做什么用？',
  noon:'缸房值守和三两居核账各要两点。今天只够细查一头。',
  dusk:'趁还没打烊，把承诺落到纸上。借教室和约验新址各要两点。',
  briefing:'祠堂已经点灯。还有时间翻簿、推理，或去学堂查一道工序。',
};
const places = new Map(EXPLORE_PLACES.map(p => [p.id,p]));
const clues = new Map(EXPLORE_ACTIONS.map(a => [a.clue.id,a]));
const action = id => EXPLORE_ACTIONS.find(a => a.id === id);
const kind = { clue:'现场记录', inference:'推理结论', 'craft-evidence':'工艺铁证' };
const order = { 'craft-evidence':0, inference:1, clue:2 };
const byKind = (a,b) => order[a.kind] - order[b.kind];
const fmt = n => n > 0 ? '+' + n : String(n);
const deltaText = delta => Object.entries(delta).filter(([,n]) => n).map(([k,n]) => GROUPS[k] + ' ' + fmt(n)).join(' · ') || '支持不变';
const back = '<button class="explore-return" data-back>返回现场</button>';
const heading = (title,extra = '') => `<div class="explore-panel-head"><h2>${title}</h2>${extra}</div>`;
const note = text => `<p class="case-note">${text}</p>`;
const pending = (s, id) => withdrawn(s) && ['host','trial-plan'].includes(id);
const learningLink = '<a class="case-link" href="#/learn" data-visit-school>去米酒学堂查工序 ↗</a>';

function actionHint(s,a) {
  const missing = a.needs.filter(id => !s.actions.includes(clues.get(id).id));
  if (missing.length) return '先取得' + missing.map(id => '「' + clues.get(id).clue.title + '」').join('、');
  const rule = INFERENCE_RULES.find(r => a.requires?.includes(r.id) && !s.inferences.includes(r.id));
  if (rule) return '先在线索簿推理「' + rule.title + '」';
  if (a.requiresTrust?.luo > s.relations.luo.trust) return '信任要到 2，试着还底联或让他选班次。';
  return canAct(s,a.id) || '';
}

function scales(s) {
  const entries = Object.entries(s.support.groups);
  const total = entries.reduce((sum,[,n]) => sum+n,0);
  return `<div class="case-scales" aria-label="镇民支持度" aria-live="polite">
    <strong>净支持 <b>${fmt(total)}</b></strong>
    ${entries.map(([k,n]) => `<div class="case-vote"><span>${GROUPS[k]} <b>${fmt(n)}</b></span><i><em style="left:${50+Math.min(0,n)*10}%;width:${Math.abs(n)*10}%" class="${n<0?'negative':''}"></em></i></div>`).join('')}
  </div>`;
}

function evidenceHints(materials) {
  if (!materials.length) return '';
  const missing = IRON_RULES.filter(r => !materials.some(m => m.id === r.id));
  return missing.map(r => {
    const lack = r.clues.filter(id => !materials.some(m => m.id === id));
    const what = lack.length ? '还缺' + lack.map(id => '「' + clues.get(id).clue.title + '」').join('、')
      : '材料已齐。' + (r.step === 'cool' ? '看学堂的起锅摊凉，或上午跟白露看竹匾。' : '看学堂的搭锅发酵，或午后问白露怎么交班。');
    return note(`${r.step === 'cool'?'摊凉用案':'发酵值守'} · ${what}`);
  }).join('');
}

export function mountExploration({ root, nameOf, residents, newDay, learn, initialPerson, getDay, onChange, onReply }) {
  const nav = root.querySelector('#explore-nav'), panel = root.querySelector('#explore-panel');
  const pins = root.querySelector('#explore-pins');
  const state = () => getDay().choiceStory.exploration;
  const portrait = who => `<img src="${esc(residents.find(r => r.id === who)?.avatar || '')}" alt="">`;
  let mode = 'main', notice = '', preview = null, person = initialPerson || null;
  const seenQuestions = new Set();
  const costWarnings = {
    'watch-vat':'这趟回来，今天就赶不上帮罗三两核账了。',
    'settle-luo-ledger':'算完这笔账，今天就赶不上缸房跟班了。',
    bai:'借了教室，黄昏就来不及再约验新址。',
    gu:'约了验案，黄昏就来不及再借教室。',
  };
  const slot = s => SLOTS.includes(s.phase);
  const current = id => mode === 'main' && state().place === id ? 'aria-current="location"' : '';
  function navigation(s, materials) {
    const isDay = slot(s), step = isDay ? SLOTS.indexOf(s.phase) : 3;
    const affordable = isDay && EXPLORE_ACTIONS.some(a => !canAct(s,a.id));
    const header = `<div class="case-clock"><ol aria-label="一日进度">${[...SLOTS,'hearing'].map((id,i) =>
      `<li ${step===i?'aria-current="step"':''} class="${i<step?'past':''}">${i===3?'听证':PHASES[id]}</li>`).join('')}</ol>
      ${isDay ? `<div class="case-ap" role="status">行动力 <b>${s.ap} / 3</b><span aria-hidden="true">${[0,1,2].map(i => `<i class="${i<s.ap?'lit':''}"></i>`).join('')}</span></div>`
        : `<b>${s.phase==='hearing'?'已答 ' + s.hearing.rounds.length + ' / 3 轮':PHASES[s.phase]}</b>`}
      ${isDay ? `<button class="btn ${affordable?'':'btn-primary'} sm" data-advance="${s.phase}">${nextLabel[s.phase]} →</button>` : ''}</div>`;
    const doors = EXPLORE_PLACES.map(p => {
      const can = EXPLORE_ACTIONS.filter(a => a.place===p.id && !canAct(s,a.id));
      const first = can.sort((a,b) => b.cost-a.cost)[0];
      const hint = first ? `${opportunity[first.id]} · ${first.cost} 点` : !s.ap ? '可回看' : '查看条件';
      return `<button data-explore-place="${p.id}" ${current(p.id)}><strong>${p.name}</strong><span>${hint}</span></button>`;
    }).join('');
    const desk = `<button data-back ${mode==='main'?'aria-current="page"':''}><strong>${PHASES[s.phase]}</strong><span>${s.hearing.proposal?PROPOSALS[s.hearing.proposal].name:'师徒、商户与街坊'}</span></button>`;
    nav.innerHTML = header + (isDay || s.phase==='briefing' ? `<p class="case-hook">${sceneHooks[s.phase]}</p>` : scales(s)) +
      `<div class="explore-destinations">${isDay?doors:desk}<button class="explore-notebook" data-explore-book ${mode==='book'?'aria-current="page"':''}><strong>线索簿 · ${materials.length}</strong><span>${materials.filter(m => m.kind==='craft-evidence').length} 条铁证 · 推理</span></button></div>`;
    pins.innerHTML = !isDay ? '' : EXPLORE_PLACES.map(p => `<button class="explore-pin ${current(p.id)?'is-current':''}" data-explore-place="${p.id}" style="left:${p.x+(p.id==='library'?-58:28)}px;top:${p.y-88}px" aria-label="走访${p.name}">${p.name}</button>`).join('');
  }
  function field(s) {
    const p = places.get(s.place), here = EXPLORE_ACTIONS.filter(a => a.place === s.place);
    const inTime = here.filter(a => a.slots.includes(s.phase) && !s.actions.includes(a.id));
    const last = [...s.actionLog].reverse().find(e => e.phase===s.phase && action(e.actionId).place===p.id);
    const a = last && action(last.actionId);
    const later = here.filter(a => !s.actions.includes(a.id) && !inTime.includes(a));
    const people = p.people.map(id => `<button data-person="${id}" aria-pressed="${person===id}">${portrait(id)}<span>${esc(nameOf(id))}${id==='luo'?' · 信任 '+s.relations.luo.trust+'/3':''}</span></button>`).join('');
    const introduction = a ? `<div class="explore-response"><strong>${esc(nameOf(a.who))} · ${a.clue.title}</strong><p>${a.reply}</p><span class="explore-found">已记入线索簿 · 花费 ${a.cost} 点${a.trustDelta?' · 罗三两信任 +1':''}</span></div>`
      : note(p.intro);
    const rows = inTime.sort((a,b) => Number(b.who===person)-Number(a.who===person) || Number(!!canAct(s,a.id))-Number(!!canAct(s,b.id))).map(a => {
      const why = actionHint(s,a);
      return `<div class="explore-action"><button data-explore-action="${a.id}" ${why?'disabled':''}>
        <span>${esc(nameOf(a.who))} · ${a.slots.length===1?'仅'+PHASES[s.phase]:a.kind}</span>
        <strong>${a.label}</strong><b>${a.cost} 点</b></button>${why || costWarnings[a.id]?`<p>${why || costWarnings[a.id]}</p>`:''}</div>`;
    }).join('');
    return heading(p.name, '<small>换地点不花行动力</small>') + `<div class="explore-people">${people}</div>` + introduction +
      (!s.ap ? `<div class="case-end">本段行动力已用完。<button class="btn btn-primary sm" data-advance="${s.phase}">${nextLabel[s.phase]} →</button></div>` : '') +
      (rows || (s.ap ? note('这里暂时问完了。换个地点，或打开线索簿整理记录。') : '')) +
      (later.length ? `<details class="case-later"><summary>其他时段的安排</summary>${later.map(a => note(a.slots.map(id => PHASES[id]).join('、') + ' · ' + a.label + '　' + a.cost + ' 点')).join('')}</details>` : '');
  }
  function book(s, materials) {
    const records = collectedClues(s), draft = s.inferenceDraft, done = s.phase==='done';
    const options = INFERENCE_RULES.filter(r => !s.inferences.includes(r.id) && !pending(s,r.id));
    const combining = draft.length===2 ? `<div class="case-pair">${draft.map(id => `<p>${clues.get(id).clue.text}</p>`).join('')}</div>` : '';
    const board = done || !options.length || records.length<2 ? '' : `<section class="inference-board"><h3>组合推理　${draft.length} / 2</h3>
      <p>取两条现场记录，再选它们能支持的判断。可随时调整，不耗行动力。</p>
      <div class="inference-clues">${records.map(c => `<button data-inference-clue="${c.id}" aria-pressed="${draft.includes(c.id)}" ${pending(s,c.id)?'disabled':''}>${c.title}</button>`).join('')}</div>
      ${draft.length===2 ? `${combining}<p class="inference-question">这两条记录放在一起，能说明什么？</p><div class="inference-options">${options.map(r => `<button data-inference-guess="${r.id}">${r.title}</button>`).join('')}</div>`:''}</section>`;
    const canPresent = new Set(currentChallenge(s) ? availableHearingMaterials(s).map(m => m.id) : []);
    return heading('线索簿',back) + (materials.length ? '' : note('先在镇上做一次调查。现场记录、推理和工艺铁证都会放在这里。')) +
      (done?'':`<div class="craft-path">${learningLink}${evidenceHints(materials)}</div>`) + board +
      `<ol class="explore-clues">${materials.sort(byKind).map(m => {
        const used = s.hearing.rounds.findIndex(r => r.materialId === m.id), a = clues.get(m.id);
        const source = a ? places.get(a.place).name + ' · ' + esc(nameOf(a.who)) : m.clues.map(id => clues.get(id).clue.title).join(' ＋ ');
        const status = pending(s,m.id) ? ' · 已撤回' : used>=0 ? ' · 第'+(used+1)+'轮已出示' : a?.private?' · 私下证言':'';
        return `<li data-material="${m.id}" class="${pending(s,m.id)?'revoked':''}"><span class="clue-source">${kind[m.kind]} · ${source}${status}</span><h3>${m.title}</h3><p>${m.text}</p>
          ${canPresent.has(m.id)?`<button class="explore-return" data-hearing-answer="${m.id}">用这条回应本轮 →</button>`:''}</li>`;
      }).join('')}</ol>`;
  }

  function history() {
    const rows = getDay().phases.flatMap(p => p.scenes.map(x => `<li><span class="clue-source">${p.label} · ${esc(nameOf(x.who))}</span><h3>${x.title}</h3>${x.question?note(x.question)+'<b>你的回应 · '+x.shown+'</b>':''}<p>${x.text}</p></li>`));
    return heading('今日记录',back) + (rows.length ? `<ol class="explore-clues">${rows.join('')}</ol>` : note('刚进镇，等你问出第一句话。'));
  }
  function lastReply(s) {
    const row = s.hearing.rounds.at(-1);
    if (!row) return '';
    const log = getDay().phases.at(-1).scenes.at(-1);
    const bonus = s.hearing.rounds.at(-2)?.result === 'break' && ['hold','break'].includes(row.result);
    const reason = row.disclosure === 'named' ? '点名失约，街坊扣 1 点。' : row.result === 'counter' ? '材料没答到问题，街坊扣 1 点。' : '';
    const effect = reason + (bonus ? '上一轮的让步让这次回应多得 1 点。' : '');
    return `<div class="explore-response case-reply" role="status"><strong>${VERDICTS[row.result]} · ${deltaText(row.supportDelta)}</strong><p>${log.text}</p>${effect?`<p class="case-reason">${effect}</p>`:''}
      ${row.result==='break' && s.phase!=='done'?'<span class="explore-found">下一轮若答到要点，对应一方额外支持 +1。</span>':''}</div>`;
  }
  const explains = {
    table:['甲案一角','签到簿得摊开，还要有人站在案前写名字。'],
    shift:['三点','这班从街口领队，缸房在另一头。商户补贴按一场来算。'],
    keep:['上哪儿上课','有课表还不够。师徒得拿到能进门的钥匙。'],
    renew:['谁去验','把验收写进草图，还要有人约好日子、到场签字。'],
    trial:['谁在街口','答应来访和答应接待是两件事，这两头要合到同一天。'],
  };
  function hearing(s) {
    const q = currentChallenge(s), previous = lastReply(s);
    const revoke = withdrawn(s) ? '<p class="explore-notice">罗三两信任归零，接待承诺和依赖它的试点安排已作废。</p>' : '';
    if (!q) return previous + revoke + heading('第三轮，你提哪一案？') + note('听完两方再决定。选定后，提案将锁定。') +
      `<div class="hearing-responses">${Object.entries(PROPOSALS).map(([id,p]) => `<button class="hearing-response" data-proposal="${id}"><strong>${p.name}</strong><span>${p.ask}</span></button>`).join('')}</div>`;
    const [phrase, explanation] = explains[q.id];
    const question = q.question.replace(phrase, `<button class="case-press" data-press="${q.id}" aria-expanded="${seenQuestions.has(q.id)}">${phrase}</button>`);
    const ask = `<div class="case-question">${portrait(q.who)}<div><small>第 ${s.hearing.rounds.length+1} 轮 · ${esc(nameOf(q.who))}发问${s.hearing.proposal?' · '+PROPOSALS[s.hearing.proposal].name:''}</small><h2>${question}</h2></div></div>` + (seenQuestions.has(q.id)?note(explanation):'');
    const pool = availableHearingMaterials(s).sort(byKind);
    if (preview !== null) {
      const m = pool.find(m => m.id === preview);
      const disclose = m?.id === 'private-floor';
      const comparison = s.actions.includes('read-notice') || s.actions.includes('blueprint');
      const buttons = disclose ? `${note(comparison?'已持有八十元公示，可当场对照。':'手上没有公示，无法当场对照报价。')}
        <button class="hearing-response" data-submit="${q.id}" data-disclosure="anonymous"><strong>匿名 · 请经办人复核</strong><span>“有商户听到不同报价，请核对公示。” 保留信任与接待承诺。</span></button>
        <button class="hearing-response" data-submit="${q.id}" data-disclosure="named"><strong>点名 · 出示具体报价</strong><span>“罗三两转述，一场可以谈到一百二十元。” 失去信任，接待承诺随即撤回。</span></button>`
        : `<button class="btn btn-primary" data-submit="${q.id}">${m?'确认出示':'确认待补'}</button>`;
      return ask + heading(m?.title || '本项请记待补', '<button class="explore-return" data-back>重新选择</button>') + note(m?.text || '这一轮不计分，交由会后再议。') + `<div class="hearing-responses">${buttons}</div>`;
    }
    return previous + revoke + ask + note('点划线处可追问。选一份材料，读过再出示，每份只能用一次。') +
      `<div class="hearing-responses">${pool.map(m => `<button class="hearing-response" data-hearing-answer="${m.id}"><strong>${m.title}</strong><span>${m.id==='private-floor'?'私下证言 · 可匿名或点名':kind[m.kind]}　${m.text}</span></button>`).join('') || note('暂无可出示的材料，仍可口头暂缓。')}</div>
      <button class="hearing-more" data-hearing-pass>这一项，请记待补</button>`;
  }
  function main(s, materials) {
    if (slot(s)) return field(s);
    if (s.phase==='briefing') return heading('入席前，再翻一遍线索簿') +
      note(`你有 ${s.actions.length} 条记录、${s.inferences.length} 项判断和 ${materials.filter(m=>m.kind==='craft-evidence').length} 条工艺铁证。`) +
      note('先谈甲案归谁，再核白露的班次与商户的账。问完这两轮，你来提案，最后一轮要有人当场承诺。') +
      note('对方让步得 2 点，部分认可得 1 点。答非所问会失去 1 点街坊支持。也可以留到会后再议。') +
      note('要落实提案，末轮须获让步，净支持至少 4 点，且有两方支持为正。') +
      '<div class="case-actions"><button class="btn btn-primary" data-advance="briefing">入席听证 →</button><button class="explore-return" data-explore-book>整理线索簿</button></div>';
    if (s.phase==='hearing') return hearing(s);
    const out = getDay().choiceStory.outcome;
    return lastReply(s) + `<p class="case-kicker">${PROPOSALS[s.hearing.proposal].name}　·　${out.ready?'提案落实':'留待复核'}</p>` +
      heading(out.title) + note(out.text) + (out.ready?'':note(out.next)) +
      '<div class="case-actions"><a class="btn btn-primary" href="#/result">读镇报与日记 →</a><button class="explore-return" data-restart>换条路再走一日</button></div>';
  }
  function render(focus = true, restore = '') {
    const s = state(), materials = hearingMaterials(s);
    const scroll = panel.scrollTop;
    navigation(s, materials);
    let body;
    const closing = mode === 'finish' ? EXPLORE_ACTIONS.filter(a => !canAct(s,a.id) && a.slots.at(-1)===s.phase) : [];
    switch (mode) {
      case 'book': body = book(s, materials); break;
      case 'history': body = history(); break;
      case 'math': body = heading('账上少了多少？',back) + note('平时二十六单，接团时十四单，平均每单十元。罗三两递过算盘，等你落笔。') +
        `<div class="hearing-responses">${[['profit-120','少赚 120 元利润'],['turnover-120','少收 120 元流水'],['turnover-140','少收 140 元流水']].map(([id,label])=>`<button class="hearing-response" data-ledger-answer="${id}">${label}</button>`).join('')}</div>` + note('算对才花 2 点，算错可以重算。'); break;
      case 'finish': body = heading('就到这里？',back) + note(`还剩 ${s.ap} 点行动力，进入下一段后不会保留。`) + (closing.length ? note('现在离开，今天就来不及做这些事了。') + '<ul class="case-missed">' + closing.map(a=>`<li>${places.get(a.place).name} · ${a.label}</li>`).join('') + '</ul>' : '') + `<button class="btn btn-primary" data-confirm-phase="${s.phase}">确定${nextLabel[s.phase]}</button>`; break;
      case 'restart': body = heading('重新走这一日？',back) + note('本局记录、承诺和听证结果将清空。学堂里学过的工序会保留。') + '<button class="btn btn-primary" data-confirm-restart>确定重开</button>'; break;
      default: body = main(s, materials);
    }
    panel.innerHTML = (notice?`<p class="explore-notice" role="status">${esc(notice)}</p>`:'') + body;
    panel.scrollTop = restore ? scroll : 0;
    if (!focus) return;
    const target = restore && panel.querySelector(restore);
    (target || panel).focus({preventScroll:true});
    if (!target && (panel.getBoundingClientRect().top < 110 || panel.getBoundingClientRect().top > window.innerHeight*.6)) {
      const destination = matchMedia('(max-width:760px)').matches && (mode !== 'main' || preview !== null) ? panel : nav;
      destination.scrollIntoView({block:'start', behavior:'instant'});
    }
  }
  function openPlace(id, who = null) {
    if (!slot(state()) || !places.has(id)) return;
    if (state().place!==id) onChange({...state(),place:id});
    mode = 'main'; person = who; notice = ''; preview = null; render();
  }
  function openBook() {
    const next = learn(state());
    if (next !== state()) onChange(next);
    mode = 'book'; notice = ''; preview = null; render();
  }
  function openPerson(id) {
    const p = EXPLORE_PLACES.find(p => p.people.includes(id));
    if (!p) return openBook();
    if (slot(state())) return openPlace(p.id,id);
    mode='history'; notice=''; preview=null; render();
  }
  function commit(result, next = 'main', message = '', restore = '') {
    if (!result.ok) { notice = result.message; render(); return; }
    const before = hearingMaterials(state());
    onChange(result.state);
    const newIron = hearingMaterials(state()).filter(m => m.kind==='craft-evidence' && !before.some(x => x.id===m.id));
    notice = newIron.length ? '解锁工艺铁证 · ' + newIron.map(m=>m.title).join('、') : message;
    mode = next; preview = null; person = null;
    if (result.action) onReply(result.action.who, result.action.reply);
    if (result.row) onReply(getDay().phases.at(-1).scenes.at(-1).who, result.reply);
    render(true, restore);
  }
  function click(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled || !root.contains(b)) return;
    const d = b.dataset, s = state();
    if (d.explorePlace) return openPlace(d.explorePlace);
    if (d.person) return openPerson(d.person);
    if ('exploreBook' in d) return openBook();
    if (d.exploreAction && d.exploreAction!=='settle-luo-ledger') return commit(exploreAction(s,d.exploreAction));
    if (d.ledgerAnswer) return commit(exploreAction(s,'settle-luo-ledger',d.ledgerAnswer));
    if (d.inferenceClue) return commit(toggleInferenceClue(s,d.inferenceClue),'book','',`[data-inference-clue="${d.inferenceClue}"]`);
    if (d.inferenceGuess) return commit(submitInference(s,d.inferenceGuess),'book','判断成立 · '+INFERENCE_RULES.find(r=>r.id===d.inferenceGuess).title);
    if (d.confirmPhase || (d.advance && !s.ap)) return commit(advancePhase(s,d.confirmPhase || d.advance));
    if (d.proposal) return commit(chooseProposal(s,d.proposal));
    if (d.submit && preview!==null) return commit(respondToHearing(s,{challengeId:d.submit,materialId:preview || null,disclosure:d.disclosure || null}));
    if (d.press) { seenQuestions.add(d.press); render(true,'[data-press]'); return; }
    if ('confirmRestart' in d) { seenQuestions.clear(); return commit({ok:true,state:newDay()}); }
    if (d.hearingAnswer || 'hearingPass' in d) { mode='main'; preview = d.hearingAnswer || ''; notice=''; render(); return; }
    if ('restart' in d) mode = 'restart';
    else if ('history' in d) mode = 'history';
    else if ('back' in d) mode = 'main';
    else if (d.exploreAction==='settle-luo-ledger') mode = 'math';
    else if (d.advance===s.phase) mode = 'finish';
    else return;
    preview = null; notice = ''; render();
  }
  root.addEventListener('click', click);
  render(false);
  return { openPerson, destroy:() => root.removeEventListener('click', click) };
}
