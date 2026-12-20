import { CULTURE_TOPICS, CRAFT_STEPS, QUESTIONS, SOURCES } from './knowledge.js';
import { loadProgress, saveProgress, makeQuiz, answerQuiz, nextQuiz, quizResult, commitQuiz, chooseCraftStep } from './learning-core.js';
import { state, ownerName } from './app.js';
import { hearingMaterials, syncLearningProgress } from './story-exploration.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sourcesHTML = ids => `<details class="learn-sources"><summary>查看资料出处</summary><ul>${ids.map(id => {
  const s = SOURCES[id];
  return `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a><small>核对日期 ${s.checkedAt}</small></li>`;
}).join('')}</ul></details>`;

function processDiagram(index, playing) {
  const grains = Array.from({ length: 18 }, (_, i) => `<ellipse class="rice-grain" cx="${128 + (i % 6) * 24}" cy="${196 + Math.floor(i / 6) * 15}" rx="8" ry="3" transform="rotate(-22 ${128 + (i % 6) * 24} ${196 + Math.floor(i / 6) * 15})"/>`).join('');
  return `<figure class="craft-diagram ${playing ? 'is-playing' : ''}" data-step="${index}">
    <svg viewBox="0 0 560 310" role="img" aria-label="${esc(CRAFT_STEPS[index].name)}的工艺示意">
      <line class="bench" x1="52" y1="258" x2="508" y2="258"/>
      <g class="process-vessel"><path class="vessel" d="M98 162 L113 246 Q190 266 267 246 L282 162 Z"/>
      <ellipse class="rim" cx="190" cy="162" rx="92" ry="19"/>
      <path class="water" d="M108 190 Q150 180 190 190 T273 190 L264 242 Q190 260 116 242 Z"/>
      <g class="rice">${grains}</g>
      <g class="steam" fill="none"><path d="M158 137 Q143 115 160 97 T160 61"/><path d="M191 134 Q207 108 191 88 T191 52"/><path d="M225 137 Q208 115 226 93 T226 65"/></g>
      <g class="starter"><circle cx="156" cy="111" r="3"/><circle cx="183" cy="91" r="4"/><circle cx="208" cy="116" r="3"/><circle cx="225" cy="87" r="4"/></g>
      <g class="bubbles"><circle cx="148" cy="215" r="5"/><circle cx="192" cy="226" r="7"/><circle cx="232" cy="205" r="4"/></g>
      <g class="basket"><path d="M150 148 L158 230 Q190 242 222 230 L230 148 Z"/><path d="M164 153 L170 232 M180 151 L184 236 M198 151 L198 236 M216 153 L210 232 M155 175 H225 M157 194 H223 M159 213 H221"/></g>
      <g class="magnifier"><circle cx="252" cy="197" r="36"/><path d="M278 223 L301 248"/></g>
      </g>
      <path class="transfer" d="M291 194 H365"/><path class="arrow" d="M355 186 L365 194 L355 202"/>
      <g class="jar"><path d="M401 140 H449 V163 Q476 181 469 231 Q468 253 425 254 Q382 253 381 231 Q374 181 401 163 Z"/><path d="M400 140 H450 M396 147 H454"/><path class="jar-liquid" d="M388 210 Q425 202 462 210 L462 231 Q460 246 425 246 Q390 246 388 231 Z"/><text x="425" y="207" text-anchor="middle">米</text></g>
      <text class="diagram-label" x="190" y="291" text-anchor="middle">${esc(['清洗与浸泡', '上甑蒸熟', '出甑摊凉', '拌曲入缸', '发酵观察', '竹篓入缸', '观察酒体', '灌装入坛'][index])}</text>
      <text class="diagram-label" x="425" y="291" text-anchor="middle">南台米酒</text>
    </svg>
    <figcaption>工艺示意 · 动画展示先后关系，具体制作以当地技艺规范为准</figcaption>
  </figure>`;
}

export function currentLearning() {
  const key = 'jiulingzhen-learning-v1:' + ownerName();
  if (state.learningCache?.key === key) return state.learningCache.progress;
  try { return loadProgress(window.localStorage, key); } catch { return null; }
}

export function viewLearn() {
  const active = state.data?.choiceStory?.exploration;
  const back = active && active.phase !== 'done'
    ? '<a href="#/sim" class="learn-back" data-return-story>带着笔记回到' + (['hearing','briefing'].includes(active.phase) ? '听证' : '走访') + ' →</a>'
    : '<a href="#/" class="learn-back">回小镇听故事 →</a>';
  return {
    html: `<div class="learning-page"><header class="learn-heading"><div><h1>米酒学堂</h1><p>从南昌的一粒糯米出发，读懂江西的酒与手艺。</p></div>${back}</header>
      <div class="learn-shell"><nav class="learn-tabs" aria-label="学习方式"><button data-tab="culture" aria-current="page">江西酒文化</button><button data-tab="craft">动画酿造坊</button><button data-tab="quiz">知识闯关</button></nav>
      <div class="learn-progress" id="learn-progress"></div><div id="learn-case" role="status" hidden></div><div id="learn-content"></div>
      <p id="learn-storage" class="learn-storage">学习记录保存在此浏览器，按当前账号区分。</p></div></div>`,
    mount(root) {
      let storage;
      try { storage = window.localStorage; } catch { storage = { getItem: () => null, setItem: () => { throw new Error('storage'); } }; }
      const key = `jiulingzhen-learning-v1:${state.currentUser?.username || 'visitor'}`;
      let progress = currentLearning() || loadProgress(storage, key);
      let tab = 'culture', topic = CULTURE_TOPICS[0].id, step = 0, playing = false, timer = null, challenge = false, order = [], craftMessage = '', craftWrong = false, quiz = makeQuiz();
      const content = root.querySelector('#learn-content');
      const motions = new Set();
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const move = (element, frames, options, remove = false) => {
        if (!element || reducedMotion.matches || !element.animate) { if (remove) element?.remove(); return; }
        const animation = element.animate(frames, options);
        motions.add(animation);
        const finish = () => { motions.delete(animation); if (remove) element.remove(); };
        animation.finished.then(finish, finish);
      };
      const animateSort = (source, id, correct) => {
        if (reducedMotion.matches) return;
        if (!correct) {
          move(content.querySelector(`[data-sort="${id}"]`),
            [{ transform:'translateX(0)' }, { transform:'translateX(-5px)' }, { transform:'translateX(4px)' }, { transform:'translateX(0)' }],
            { duration:220, easing:'ease-out' });
          return;
        }
        const slot = content.querySelectorAll('.sort-track li')[order.length - 1];
        const destination = slot.getBoundingClientRect();
        const card = document.createElement('div');
        card.className = 'sort-flight';
        card.setAttribute('aria-hidden', 'true');
        card.textContent = CRAFT_STEPS[order.length - 1].name;
        Object.assign(card.style, { left:`${source.left}px`, top:`${source.top}px`, width:`${source.width}px`, height:`${source.height}px` });
        root.appendChild(card);
        const dx = destination.left + destination.width / 2 - source.left - source.width / 2;
        const dy = destination.top + destination.height / 2 - source.top - source.height / 2;
        move(card, [{ transform:'translate(0, 0)', opacity:1 },
          { transform:`translate(${dx}px, ${dy}px) scale(${destination.width / source.width}, ${destination.height / source.height})`, opacity:0 }],
          { duration:460, easing:'cubic-bezier(.16,1,.3,1)' }, true);
        move(slot, [{ backgroundColor:'#f3e4bd', transform:'scale(.96)' }, { backgroundColor:'#e0e3d1', transform:'scale(1)' }],
          { duration:380, delay:120, easing:'cubic-bezier(.16,1,.3,1)' });
        move(content.querySelector('.sort-meter-fill'), [{ transform:`scaleX(${(order.length - 1) / CRAFT_STEPS.length})` },
          { transform:`scaleX(${order.length / CRAFT_STEPS.length})` }], { duration:400, easing:'ease-out' });
        move(content.querySelector('.sort-complete'), [{ transform:'scale(1.18) rotate(-6deg)', opacity:0 },
          { transform:'scale(1) rotate(0)', opacity:1 }], { duration:460, delay:180, easing:'cubic-bezier(.16,1,.3,1)' });
      };
      const stop = () => { playing = false; if (timer) clearInterval(timer); timer = null; };
      const persist = () => {
        const saved = saveProgress(storage, key, progress);
        state.learningCache = saved ? null : { key, progress };
        root.querySelector('#learn-storage').textContent = saved ? '学习记录保存在此浏览器，按当前账号区分。' : '当前浏览器无法保存记录，本次仍可正常学习。';
        updateProgress();
      };
      function updateProgress() {
        if (active && active.phase !== 'done') {
          const current = syncLearningProgress(active, ownerName(), progress);
          const known = new Set(hearingMaterials(active).map(m => m.id));
          const unlocked = hearingMaterials(current).filter(m => m.kind === 'craft-evidence' && !known.has(m.id));
          const feedback = root.querySelector('#learn-case');
          feedback.hidden = false;
          feedback.innerHTML = unlocked.length
            ? '新铁证 · ' + unlocked.map(m => m.title).join('、') + '　<a href="#/sim">带回线索簿 →</a>'
            : '本案笔记 · 看「起锅摊凉」与「搭锅发酵」，再对照你带回的排班和现场记录。';
        }
        root.querySelector('#learn-progress').textContent = `文化阅读 ${progress.read.length}/${CULTURE_TOPICS.length}　·　工序浏览 ${progress.seen.length}/${CRAFT_STEPS.length}　·　${progress.craftCompleted ? '排序已完成' : '排序待挑战'}　·　${progress.bestScore === null ? '问答待挑战' : `问答最高 ${progress.bestScore}/${QUESTIONS.length}`}`;
      }
      function showCulture() {
        const item = CULTURE_TOPICS.find(x => x.id === topic);
        content.innerHTML = `<div class="culture-layout"><aside class="culture-index" aria-label="地方文化目录"><p>沿着地名认识江西</p>${CULTURE_TOPICS.map(t => `<button data-topic="${t.id}" aria-pressed="${t.id === topic}"><span>${t.place}</span><b>${t.title}</b><small>${progress.read.includes(t.id) ? '已读' : '阅读'}</small></button>`).join('')}<p class="index-note">南昌为起点<br/>赣南、樟树为延伸</p></aside>
        <article class="culture-article"><div class="culture-title"><div><h2 tabindex="-1">${item.title}</h2><p>${item.subtitle}</p></div><span class="culture-seal" aria-hidden="true">${item.seal}</span></div>
        ${item.paragraphs.map(p => `<p class="culture-body">${p}</p>`).join('')}
        <div class="learn-takeaway"><b>带走一个知识点</b><p>${item.takeaway}</p></div>${sourcesHTML(item.sourceIds)}
        <div class="learn-actions"><button class="learn-btn primary" data-action="mark-read">${progress.read.includes(item.id) ? '已读，继续下一篇' : '记住了，继续下一篇'}</button><button class="learn-btn" data-action="to-craft">去看米酒工艺动画 →</button></div>
        <p class="culture-note">知识卡依据公开资料整理；豫章酒镇的居民与故事为虚构创作。</p></article></div>`;
      }
      function markSeen() { if (!progress.seen.includes(CRAFT_STEPS[step].id)) { progress.seen.push(CRAFT_STEPS[step].id); persist(); } }
      function showCraft() {
        const focused = content.contains(document.activeElement) ? document.activeElement : null;
        const focusAttribute = ['data-action', 'data-step', 'data-sort', 'href'].find(name => focused?.hasAttribute(name));
        const wasChallenge = !!content.querySelector('.sort-workshop');
        const sourceWasOpen = focused?.closest('.learn-sources')?.open;
        markSeen();
        const current = CRAFT_STEPS[step];
        content.innerHTML = `<div class="craft-intro"><h2>${challenge ? '给八道工序排排队' : '一粒米，怎样成为一坛酒？'}</h2><p>南昌进贤 · 南台米酒工艺案例</p></div>
        ${challenge ? renderChallenge() : `<div class="craft-layout"><div class="craft-stage">${processDiagram(step, playing)}<div class="craft-controls"><button class="learn-btn" data-action="previous-step" ${step === 0 ? 'disabled' : ''}>上一步</button><button class="learn-btn primary" data-action="play" aria-pressed="${playing}">${playing ? '暂停动画' : step === CRAFT_STEPS.length - 1 ? '重播动画' : '播放动画'}</button><button class="learn-btn" data-action="next-step" ${step === CRAFT_STEPS.length - 1 ? 'disabled' : ''}>下一步</button></div></div>
        <div class="craft-explanation"><span class="step-count">第 ${step + 1} / ${CRAFT_STEPS.length} 步</span><h3>${current.name}</h3><p>${current.text}</p><p class="craft-observation">${current.observation}</p>${sourcesHTML(current.sourceIds)}<button class="learn-btn primary" data-action="start-sort">挑战工序排序 →</button></div></div>
        <ol class="craft-steps">${CRAFT_STEPS.map((s, i) => `<li><button data-step="${i}" aria-current="${i === step ? 'step' : 'false'}"><span>${i + 1}</span>${s.short}</button></li>`).join('')}</ol>`}`;
        if (!focused) return;
        const sources = content.querySelector('.learn-sources');
        if (sources && sourceWasOpen !== undefined) sources.open = sourceWasOpen;
        let target = focusAttribute
          ? content.querySelector(`${focusAttribute === 'href' ? 'a' : 'button'}[${focusAttribute}="${CSS.escape(focused.getAttribute(focusAttribute))}"]`)
          : focused.tagName === 'SUMMARY' ? sources?.querySelector('summary') : null;
        if (focusAttribute === 'data-sort' && target?.disabled) {
          const options = [...content.querySelectorAll('[data-sort]')];
          const index = options.indexOf(target);
          target = [...options.slice(index + 1), ...options.slice(0, index)].find(button => !button.disabled)
            || content.querySelector('[data-action="to-quiz"]');
        } else if (challenge && !wasChallenge) {
          target = content.querySelector('[data-sort]:not(:disabled)');
        }
        if (!target || target.disabled) target = content.querySelector('[data-action="play"], [data-sort]:not(:disabled)');
        target?.focus({ preventScroll: true });
      }
      function renderChallenge() {
        const complete = order.length === CRAFT_STEPS.length;
        // 固定打乱，顺序按钮不会随答题移动，键盘和触摸都可使用。
        const shuffled = [3, 0, 6, 2, 7, 4, 1, 5].map(i => CRAFT_STEPS[i]);
        return `<div class="sort-workshop"><p>${complete ? '八道工序已经连成一条线。' : `已排好 ${order.length} 步。请点选${order.length ? '下一道' : '第一道'}工序。`}</p>
          <div class="sort-progress"><div class="sort-meter" role="progressbar" aria-label="工序排序进度" aria-valuemin="0" aria-valuemax="8" aria-valuenow="${order.length}"><span class="sort-meter-fill" style="transform:scaleX(${order.length / CRAFT_STEPS.length})"></span></div><span class="sort-count">${order.length} / 8</span>${complete ? '<span class="sort-complete">工序已串起</span>' : ''}</div>
          <ol class="sort-track">${CRAFT_STEPS.map((s, i) => `<li class="${i < order.length ? 'filled' : ''}"><span>${i + 1}</span>${i < order.length ? s.name : '待放入'}</li>`).join('')}</ol>
          <div class="sort-options">${shuffled.map(s => `<button class="learn-btn" data-sort="${s.id}" ${order.includes(s.id) ? 'disabled' : ''}>${s.name}</button>`).join('')}</div>
          <div class="learn-feedback ${craftWrong ? 'is-wrong' : 'is-right'}" role="status">${craftMessage || '按先后顺序选择；选错可以继续尝试。'}</div>
          <div class="learn-actions"><button class="learn-btn" data-action="back-animation">返回动画</button><button class="learn-btn" data-action="start-sort">重新排序</button>${complete ? '<button class="learn-btn primary" data-action="to-quiz">去知识闯关 →</button>' : ''}</div></div>`;
      }
      function showQuiz() {
        if (quiz.complete) {
          const result = quizResult(quiz);
          content.innerHTML = `<div class="quiz-result"><div class="result-seal" aria-hidden="true">知</div><h2 tabindex="-1">${result.score === result.total ? '这些知识，你都记住了' : '这一轮，有了新的收获'}</h2><p class="quiz-score">答对 <strong>${result.score}</strong> / ${result.total} 题</p><p>${result.mistakes.length ? '再读一遍解析，把容易混淆的地方记牢。' : '把知识带回小镇，再读一次人物的故事。'}</p>
          <div class="learn-actions"><button class="learn-btn primary" data-action="restart-quiz">再闯一轮</button>${progress.mistakes.length ? `<button class="learn-btn" data-action="review">重练错题（${progress.mistakes.length}）</button>` : ''}<button class="learn-btn" data-action="to-culture">返回文化阅读</button></div>
          ${result.mistakes.map(id => { const q = QUESTIONS.find(q => q.id === id); return `<article class="mistake-note"><h3>${q.question}</h3><p>正确答案：${q.options[q.answer]}</p><p>${q.explanation}</p>${sourcesHTML(q.sourceIds)}</article>`; }).join('')}</div>`;
          return;
        }
        const q = QUESTIONS.find(q => q.id === quiz.ids[quiz.index]);
        const answered = Object.hasOwn(quiz.answers, q.id), selected = quiz.answers[q.id];
        content.innerHTML = `<div class="quiz-layout"><aside class="quiz-guide"><h2>${quiz.review ? '错题重练' : '酒文化知识闯关'}</h2><p>先选答案，再看解析。<br/>每道题都能找到出处。</p><p class="quiz-counter">第 <b>${quiz.index + 1}</b> / ${quiz.ids.length} 题</p><progress value="${quiz.index + (answered ? 1 : 0)}" max="${quiz.ids.length}" aria-label="答题进度"></progress>${!quiz.review && progress.mistakes.length ? `<button class="learn-btn" data-action="review">重练已有错题（${progress.mistakes.length}）</button>` : ''}<button class="learn-btn" data-action="to-culture">查阅文化资料</button></aside>
          <section class="quiz-question" aria-labelledby="quiz-question-title"><h3 id="quiz-question-title" tabindex="-1">${q.question}</h3><div class="quiz-options">${q.options.map((o, i) => `<button data-answer="${i}" ${answered ? 'disabled' : ''} class="${answered && i === q.answer ? 'correct' : answered && i === selected ? 'incorrect' : ''}"><span>${String.fromCharCode(65 + i)}</span><b>${o}</b>${answered && i === q.answer ? '<small>正确答案</small>' : answered && i === selected ? '<small>你的选择</small>' : ''}</button>`).join('')}</div>
          ${answered ? `<div class="learn-feedback ${selected === q.answer ? 'is-right' : 'is-wrong'}" role="status"><b>${selected === q.answer ? '答对了' : `正确答案是 ${String.fromCharCode(65 + q.answer)}`}</b><p>${q.explanation}</p>${sourcesHTML(q.sourceIds)}</div>` : '<p class="quiz-hint">选择最符合资料的一项。</p>'}
          <button class="learn-btn primary" data-action="next-question" ${answered ? '' : 'disabled'}>${quiz.index === quiz.ids.length - 1 ? '查看本轮结果' : '下一题 →'}</button></section></div>`;
      }
      function render() {
        root.querySelectorAll('[data-tab]').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
        updateProgress();
        if (tab === 'culture') showCulture(); else if (tab === 'craft') showCraft(); else showQuiz();
      }
      function switchTab(next) { stop(); tab = next; render(); }
      const focusHeading = () => content.querySelector('h2[tabindex], h3[tabindex]')?.focus({ preventScroll: true });
      const onClick = e => {
        const b = e.target.closest('button');
        if (!b || b.disabled || !root.contains(b)) return;
        if (b.dataset.tab) return switchTab(b.dataset.tab);
        if (b.dataset.topic) { topic = b.dataset.topic; showCulture(); focusHeading(); return; }
        if (b.dataset.step !== undefined) { stop(); step = Number(b.dataset.step); showCraft(); return; }
        if (b.dataset.sort) {
          const source = b.getBoundingClientRect();
          craftWrong = !chooseCraftStep(order, b.dataset.sort);
          craftMessage = craftWrong ? `还没到这一步。想想${order.length ? `“${CRAFT_STEPS[order.length - 1].name}”之后` : '处理糯米时'}应该做什么。可以回到动画找线索。` : order.length === CRAFT_STEPS.length ? '排序完成！你已经串起南台米酒的八道工序。' : `放对了：${CRAFT_STEPS[order.length - 1].name}。继续下一步。`;
          if (order.length === CRAFT_STEPS.length) { progress.craftCompleted = true; persist(); }
          showCraft(); animateSort(source, b.dataset.sort, !craftWrong); return;
        }
        if (b.dataset.answer !== undefined) {
          if (answerQuiz(quiz, Number(b.dataset.answer))) {
            showQuiz();
            content.querySelector('[data-action="next-question"]')?.focus({ preventScroll: true });
          }
          return;
        }
        switch (b.dataset.action) {
          case 'mark-read': {
            if (!progress.read.includes(topic)) progress.read.push(topic);
            persist(); const index = CULTURE_TOPICS.findIndex(x => x.id === topic);
            if (index === CULTURE_TOPICS.length - 1) switchTab('craft'); else { topic = CULTURE_TOPICS[index + 1].id; showCulture(); focusHeading(); }
            break;
          }
          case 'to-craft': switchTab('craft'); break;
          case 'to-quiz': switchTab('quiz'); break;
          case 'to-culture': switchTab('culture'); break;
          case 'previous-step': stop(); step = Math.max(0, step - 1); showCraft(); break;
          case 'next-step': stop(); step = Math.min(CRAFT_STEPS.length - 1, step + 1); showCraft(); break;
          case 'play':
            if (playing) { stop(); showCraft(); break; }
            if (step === CRAFT_STEPS.length - 1) step = 0;
            playing = true; showCraft();
            timer = setInterval(() => {
              if (step < CRAFT_STEPS.length - 1) step++;
              else stop();
              showCraft();
            }, 4600);
            break;
          case 'start-sort': stop(); challenge = true; order = []; craftMessage = ''; craftWrong = false; showCraft(); break;
          case 'back-animation': challenge = false; showCraft(); break;
          case 'next-question':
            if (nextQuiz(quiz)) { if (commitQuiz(progress, quiz)) persist(); showQuiz(); focusHeading(); }
            break;
          case 'restart-quiz': quiz = makeQuiz(); showQuiz(); focusHeading(); break;
          case 'review': if (progress.mistakes.length) { quiz = makeQuiz(progress.mistakes); showQuiz(); focusHeading(); } break;
        }
      };
      root.addEventListener('click', onClick);
      state.cleanup = () => { stop(); motions.forEach(animation => animation.cancel()); root.removeEventListener('click', onClick); };
      render();
    },
  };
}
