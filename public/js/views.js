// 四个页面视图：首页 / 创建居民 / 一日模拟 / 今日成果 + 形象工坊 + demo2(命签/记录/日记)
import { esc, card3dHTML, wireCard3d, sceneHTML, railHTML, avatarBox, pixelWalkerSVG } from './components.js';
import { fetchDay, fetchReplay, generateBio, interviewHint, gameState, gameDraw, gameDeliver, gameRecords, gameAdvance, gameDiaries, gameRelations, gameSignPool, gameCompare } from './api.js';
import { toast, state, ownerName, persist, go, refreshBadges, isAdminUser, hasBoundResident, ensureGame } from './app.js';
import { buildChoiceDay, PHASES } from './story-choices.js';
import { mountExploration } from './exploration-view.js';
import { EXPLORE_PLACES, SLOTS, emptyExploration, syncLearningProgress, withdrawn } from './story-exploration.js';
import { currentLearning } from './learning.js';
import { mapCamera } from './map-camera.js';

// 与 engine/bio.js 同步的访谈问题树（前端展示用）
export const BIO_FIELDS = [
  { key: 'birth', label: '出生', ask: '哪一年、什么地方、什么样的家庭？', hint: '例：1996 年，南昌进贤，家里三代做酒曲，爷爷是十里八乡有名的曲匠。', required: true },
  { key: 'childhood', label: '少年', ask: '7 到 18 岁，家和学校都发生了什么？', hint: '例：爸妈去广东打工，我跟着爷爷长大，放学第一件事是闻酿坊的味。', required: false },
  { key: 'youth', label: '青年', ask: '18 岁到现在，读的书、干的活？', hint: '例：大专学电商，在城里做了 5 年直播运营，账号做到过 50 万粉。', required: false },
  { key: 'turning', label: '转折点', ask: '哪件事改变了你的人生走向？', hint: '例：去年冬天爷爷走了，留了一间还没学完手艺的酿坊和一把木饭铲。', required: true },
  { key: 'low', label: '低谷', ask: '最难的时候是什么样子？', hint: '例：裁员那晚在出租屋吃泡面，翻到手机里爷爷酿的最后一坛酒的照片。', required: false },
  { key: 'secret', label: '没人知道的事', ask: '有一件从没说出口的事？', hint: '例：其实爷爷走的前一晚给我打过电话，我没接。', required: true },
  { key: 'reason', label: '为什么来酒镇', ask: '为什么来这里？', hint: '例：想学会那间酿坊的脾气，把没出师的那坛酒酿完。', required: true },
];

// 形象工坊选项
export const STUDIO = {
  skins: ['#f6dfc8', '#f2c9a0', '#dfa878', '#b97f52'],
  hairs: [
    { id: 0, name: '短发' }, { id: 1, name: '丸子头' }, { id: 2, name: '中分' },
    { id: 3, name: '马尾' }, { id: 4, name: '毛寸' },
  ],
  cloths: ['#b5402f', '#35524a', '#4a7a8c', '#6b5b95', '#b5813a', '#5d7a4a', '#8a3b5c', '#2f4a6e'],
  props: [
    { id: 'none', name: '空手' }, { id: 'lantern', name: '马灯' }, { id: 'jar', name: '酒坛' },
    { id: 'book', name: '书卷' }, { id: 'phone', name: '手机' }, { id: 'abacus', name: '算盘' },
  ],
};
const HAIR_NAME = Object.fromEntries(STUDIO.hairs.map((h) => [h.id, h.name]));
const PROP_NAME = Object.fromEntries(STUDIO.props.map((p) => [p.id, p.name]));

export const TAGS = [
  { id: 'social', label: '社交达人', emoji: '📣' },
  { id: 'craft', label: '手艺人', emoji: '🪵' },
  { id: 'biz', label: '生意人', emoji: '🧮' },
  { id: 'recorder', label: '记录者', emoji: '📷' },
  { id: 'drinker', label: '爱酒之人', emoji: '🍶' },
  { id: 'scholar', label: '读书人', emoji: '📜' },
  { id: 'outsider', label: '外乡客', emoji: '🧳' },
];

const imgOr = (src, cls, fbText, fbStyle = '') =>
  `<img class="${cls}" src="${esc(src)}" alt="${esc(fbText)}"
     onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" />
   <div class="${cls}-fallback" style="${fbStyle};display:none">${esc(fbText)}</div>`;

/* ================= 首页 ================= */
const HOME_CHARACTERS = {
  shen: { name: '沈来客', role: '返乡青年 / 客栈主理人', quote: '守的是一盏客栈的灯，想做的却是一件祖辈从没做过的事。', action: '和他一起走访', mark: '灯', image: 'shen-laike-clean' },
  chen: { name: '陈守酿', role: '陈家米酒作坊的酿造师', quote: '守了三十年的米酒作坊，最近第一次开始怀疑：老规矩真的不能改吗？', action: '去酒坊找他', mark: '酿', image: 'chen-shoujiao-clean' },
  su: { name: '苏小满', role: '返乡直播主 / 酒镇小满', quote: '她把老酒卖到镇外，也把镇上不肯说的事讲给了所有人。', action: '听听她怎么说', mark: '满', image: 'su-xiaoman-clean' },
  luo: { name: '罗三两', role: '老街酒馆老板 / 三两居掌柜', quote: '三两酒能听完一桩心事，可他今晚偏偏不肯开口。', action: '去三两居坐坐', mark: '酒', image: 'luo-sanliang-clean' },
  gu: { name: '顾一夜', role: '外来技术顾问 / 作坊评估顾问', quote: '合作邀请上的数字很漂亮，只有他看见了缺掉的那一行。', action: '看看他的草图', mark: '数', image: 'gu-yiye-clean' },
  bai: { name: '白露', role: '镇上姑娘 / 发酵工程学生', quote: '她在祖传方法旁写下新配方，纸还没来得及藏好。', action: '问问她的选择', mark: '露', image: 'bai-lu-clean' },
};

function openHomeCharacter(key, trigger) {
  const r = HOME_CHARACTERS[key];
  if (!r) return;
  document.getElementById('home-character-dialog')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
    <div class="home-character-dialog" id="home-character-dialog" role="dialog" aria-modal="true" aria-labelledby="home-character-name">
      <div class="home-character-sheet">
        <button class="home-character-close" type="button" aria-label="关闭人物介绍">×</button>
        <span class="home-character-seal" aria-hidden="true">${esc(r.mark)}</span>
        <p class="home-character-role">${esc(r.role)}</p>
        <h2 id="home-character-name">${esc(r.name)}</h2>
        <blockquote>“${esc(r.quote)}”</blockquote>
        <a class="home-character-link" href="#/sim">${esc(r.action)} <span aria-hidden="true">→</span></a>
      </div>
    </div>`);
  const dialog = document.getElementById('home-character-dialog');
  const inertTargets = ['topbar', 'app', 'footer'].map((id) => document.getElementById(id)).filter(Boolean);
  inertTargets.forEach((el) => el.setAttribute('inert', ''));
  const release = () => inertTargets.forEach((el) => el.removeAttribute('inert'));
  const close = () => { release(); dialog.remove(); document.removeEventListener('keydown', onKey); trigger?.focus(); };
  const onKey = (e) => {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('button, a[href]')].filter((el) => !el.disabled);
    const first = focusable[0];
    const last = focusable.at(-1);
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('.home-character-close')) close();
  });
  dialog.querySelector('.home-character-link')?.addEventListener('click', () => {
    state.visitPerson = key;
    release();
    dialog.remove();
    document.removeEventListener('keydown', onKey);
  });
  document.addEventListener('keydown', onKey);
  dialog.querySelector('.home-character-close')?.focus();
}

export function viewHome() {
  const d = state.data;
  const isAdmin = isAdminUser();
  const hasResident = hasBoundResident();
  const userName = state.currentUser?.roleName || state.currentUser?.username || '访客';

  // 根据登录角色状态生成不同的 CTA 按钮区域（权限隔离）
  let ctaSection = '';
  if (isAdmin) {
    // 管理员：可以切换查看所有居民，显示切换器
    ctaSection = `
      <div class="admin-panel" style="background:rgba(212,175,55,0.08);border:1px solid rgba(212,175,55,0.2);border-radius:8px;padding:14px;margin-bottom:16px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
          <div>
            <span style="color:#d4af37;font-weight:600">👑 管理员模式</span>
            <span style="color:var(--ink-soft);font-size:12px;margin-left:8px">可查看全部居民数据</span>
          </div>
          <select id="admin-resident-switch" style="background:var(--bg);color:var(--ink);border:1px solid var(--border);padding:6px 12px;border-radius:6px;cursor:pointer">
            <option value="">-- 全部居民 --</option>
            ${(d?.residents || []).map(r => `<option value="${r.id}">${esc(r.name)} (${r.id})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="cta-row">
        <a class="btn btn-primary" href="#/create">创建新居民</a>
        <a class="btn btn-ghost" href="#/sim">走访酒镇</a>
      </div>`;
  } else if (hasResident) {
    // 已绑定居民的普通用户：直接进入自己的小镇视角
    ctaSection = `
      <div class="resident-info" style="background:rgba(107,91,149,0.08);border:1px solid rgba(107,91,149,0.2);border-radius:8px;padding:14px;margin-bottom:16px">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="width:48px;height:48px;background:linear-gradient(135deg,#6b5b95,#9b7bb5);border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-weight:700;font-size:18px">
            ${userName.charAt(0).toUpperCase()}
          </div>
          <div>
            <div style="font-weight:600;color:var(--ink)">${esc(userName)}</div>
            <div style="font-size:12px;color:var(--ink-soft)">您的居民身份 · 数据已隔离保护</div>
          </div>
        </div>
      </div>
      <div class="cta-row">
        <a class="btn btn-primary" href="#/sim">🏘️ 进入我的小镇</a>
        <a class="btn btn-ghost" href="#/result">📊 查看今日成果</a>
      </div>`;
  } else {
    // 访客：沿用首页故事化入口
    ctaSection = `
      <div class="cta-row">
        <a class="btn btn-primary" href="#/create">推开镇门 <span aria-hidden="true">→</span></a>
        <a class="btn btn-ghost" href="#/sim">去镇上走访</a>
      </div>`;
  }

  const eventTitle = d?.choiceStory?.outcome?.title || '周二，长案归谁？';
  const eventCause = d?.choiceStory?.outcome ? '听证散场了。回到祠堂，看看最后是谁签了字。' : '下周二十点，师徒要上课，游客也要签到。白露把签到簿递给你，长案上却没有地方了。';
  return {
    html: `
    <!--
      THESIS: 首页是一场可被推门进入的开坛节前夜，拒绝项目说明书、商品陈列和文化展板。
      OWN-WORLD: 赣鄱小镇夜色、陶土深墨、灯火暖金与酒红印记；界面来自来信、门牌、酒局与人物低语。
      STORY: 访客先撞见一封改变祖法的镇外来信，再认识六名各有立场的居民，理解传承来自人、技艺与选择，最后亲自站队。
      FIRST VIEWPORT: 左上电影式开场，六人分别占据酒坊、街心、石阶、客栈与远处灯下；来信在道路中央发光，镇门行动紧随悬念。
      FORM: 用户指定的散点街巷群像，采用构图 B 的生活场景与构图 C 的纵向文化章节；无随机 seed。
      FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, and DESIGN.md
    -->
    <div class="home-page">
    <section class="hero story-prologue" aria-labelledby="home-hero-title">
      <picture class="hero-picture">
        <source srcset="assets/img/hero-town-v3.webp" type="image/webp" />
        <img class="hero-img" src="assets/img/hero-town-v3.png" alt="薄雾与灯火中的南昌米酒主题的虚构小镇" />
      </picture>
      <div class="hero-veil" aria-hidden="true"></div>
      <div class="town-smoke town-smoke-a" aria-hidden="true"></div>
      <div class="town-smoke town-smoke-b" aria-hidden="true"></div>
      <div class="hero-body">
        <h1 id="home-hero-title">今晚，<br/>豫章酒镇又有故事发生。</h1>
        <p class="hero-opening">这里住着六位从南昌米酒香里醒来的居民。<br/>他们守着不同的酒坊、技艺和往事，也正在决定什么应该被留下。</p>
        <div class="hero-hook">
          <b>开坛节前夜，一封镇外来信进了镇。</b>
          <span>开放日要借师徒的长案，还想让白露带队。能不能借，今晚听证会上见。</span>
        </div>
        <p class="hero-witness">而今晚，你将成为新的见证者。</p>
        ${ctaSection}
        <a class="text-link" href="#/learn" style="color:#ead6b9">走进米酒学堂：看动画，学工艺，闯问答 →</a>
      </div>
      <a class="hero-clue" href="#/sim" aria-label="打开今晚的镇外来信">
        <span aria-hidden="true">镇外来信</span>
        <b>${esc(eventTitle)}</b>
        <small>${esc(eventCause)}</small>
        <i>拆开看看 →</i>
      </a>
      <div class="hero-character-map" aria-label="豫章酒镇六位居民">
        ${Object.entries(HOME_CHARACTERS).map(([key, r]) => `
          <button class="hero-character hero-character-${key}" type="button" data-home-character="${key}" aria-label="查看${esc(r.name)}的人物介绍">
            <picture>
              <source srcset="assets/img/home-npcs/${esc(r.image)}.webp" type="image/webp" />
              <img src="assets/img/home-npcs/${esc(r.image)}.png" alt="" loading="eager" decoding="async" />
            </picture>
            <span class="hero-character-tip" aria-hidden="true">
              <b>${esc(r.name)}</b><small>${esc(r.role)}</small><q>${esc(r.quote)}</q><i>${esc(r.action)} →</i>
            </span>
          </button>`).join('')}
      </div>
      <div class="hero-choice-ribbon" aria-label="今晚可能的三种选择">
        <span>今晚，没有唯一正确的答案</span>
        <b>守住传统</b><b>打开市场</b><b>寻找折中</b>
      </div>
    </section>
    <nav class="mobile-character-list" aria-label="豫章酒镇居民故事入口">
      ${Object.entries(HOME_CHARACTERS).map(([key, r]) => `
        <button type="button" data-home-character="${key}">
          <span aria-hidden="true">${esc(r.mark)}</span><b>${esc(r.name)}</b><small>${esc(r.role)}</small>
        </button>`).join('')}
    </nav>

    <section class="home-learn-entry" aria-labelledby="home-learn-title"><div><h2 id="home-learn-title">让故事里的手艺，看得懂、记得住。</h2><p>认识南昌米酒与江西酒文化，跟着八道工序看动画，再用排序与问答试试身手。</p></div><a class="learn-btn primary" href="#/learn">进入米酒学堂 →</a></section>
    <section class="home-section world-section reveal" aria-labelledby="world-title">
      <div class="section-copy">
        <h2 id="world-title">从一粒米，认识一座豫章酒镇。</h2>
        <p>因为镇上的酒从来没有独自活着。每一种香气背后，都站着一个做酒的人；每一道工序里，都藏着一段没有写进配方的往事。</p>
        <p>在这里，酒醒成了人。你先认识他们，再慢慢闻见他们身后的酒。</p>
        <a href="#/sim" class="text-link">沿着酒香认识这座镇 →</a>
      </div>
      <div class="world-threads" aria-label="豫章酒镇的三条故事线">
        <article><span>人</span><div><h3>六位居民，六种想留下来的东西</h3><p>有人守坊，有人开店，有人带着新配方回来。</p></div></article>
        <article><span>艺</span><div><h3>酒不是设定，是他们赖以生活的手艺</h3><p>浸米、蒸米、拌曲与发酵，都在人物的选择里发生。</p></div></article>
        <article><span>事</span><div><h3>每一次争执，都会留下新的酒香</h3><p>关系改变，镇子的方向也会跟着改变。</p></div></article>
      </div>
    </section>

    <section class="home-section heritage-section reveal" aria-labelledby="heritage-title">
      <div class="heritage-copy">
        <h2 id="heritage-title">一坛酒，为什么值得传下去？</h2>
        <p class="heritage-lead">因为留下来的，从来不只是酒。</p>
        <p>是一间老酒坊，是一门手艺，是一家人的名字，也是赣鄱乡间一代又一代人的选择。</p>
        <p>豫章酒镇做的事情，就是让这些故事重新被人记住。</p>
      </div>
      <div class="heritage-lines">
        <article><span>酿</span><h3>一间酿坊</h3><p>时间留下的味道</p></article>
        <article><span>艺</span><h3>一门技艺</h3><p>师傅没有写进书里的经验</p></article>
        <article><span>人</span><h3>一个人</h3><p>决定这门手艺还能不能继续的人</p></article>
      </div>
    </section>

    <section class="home-section tonight-section reveal" aria-labelledby="tonight-title">
      <div class="tonight-heading">
        <h2 id="tonight-title">今晚，镇上出了件事。</h2>
        <p>师徒的课表和游客的行程，撞在了同一个周二。</p>
      </div>
      <div class="tonight-letter">
        <span aria-hidden="true">迁建听证</span>
        <p>县里要建“酒旅融合示范带”，开发方愿意出资，却要把陈家米酒作坊迁进游客中心做“活态展示”。新址有没有传习空间、师傅和学徒还能不能一起做事，镇上已经吵成了两派。</p>
        <div class="voice-pair">
          <blockquote><b>沈来客</b>“老酒也得有人喝。”</blockquote>
          <blockquote><b>陈守酿</b>“有些东西不是价格的问题。”</blockquote>
        </div>
        <strong>今晚，全镇会做出选择。</strong>
        <a href="#/sim" class="btn btn-primary">去看看他们怎么吵 <span aria-hidden="true">→</span></a>
      </div>
    </section>

    <section class="home-section choice-section reveal" aria-labelledby="choice-title">
      <div class="choice-copy">
        <h2 id="choice-title">在豫章酒镇，没有唯一正确的答案。</h2>
        <p>选个立场，决定从哪儿起步。晚上听完两轮质询，再定提案。</p>
      </div>
      <div class="stance-list" aria-label="选择你的立场">
        <a href="#/sim" data-stance="守住传统"><b>守住传统</b><span>让祖法继续完整地活下去</span></a>
        <a href="#/sim" data-stance="打开市场"><b>打开市场</b><span>让镇外的人也喝到这坛酒</span></a>
        <a href="#/sim" data-stance="寻找折中"><b>寻找折中</b><span>在旧规矩里找一条新路</span></a>
      </div>
      <a href="#/sim" class="text-link choice-link">不表态，先去听听他们怎么说 →</a>
    </section>

    <section class="home-finale reveal" aria-labelledby="finale-title">
      <h2 id="finale-title">故事已经开始了。</h2>
      <p>灯还亮着，酒还温着，镇上的人正在等一个见证者。</p>
      <a class="btn btn-primary" href="#/create">推开镇门 <span aria-hidden="true">→</span></a>
    </section>
    </div>`,
    mount(root) {
      // 管理员切换器事件绑定（权限隔离）
      const switcher = root.querySelector('#admin-resident-switch');
      if (switcher) {
        switcher.addEventListener('change', (e) => {
          const selectedId = e.target.value;
          if (selectedId) {
            toast(`已切换到居民: ${e.target.options[e.target.selectedIndex].text}`);
          }
        });
      }
      root.querySelectorAll('[data-home-character]').forEach((el) => {
        el.addEventListener('click', () => openHomeCharacter(el.dataset.homeCharacter, el));
      });
      root.querySelectorAll('[data-stance]').forEach((el) => {
        el.addEventListener('click', () => { state.stance = el.dataset.stance; });
      });
      const reveals = [...root.querySelectorAll('.reveal')];
      if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        root.classList.add('motion-ready');
        const observer = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
          });
        }, { threshold: 0.12 });
        reveals.forEach((el) => observer.observe(el));
      }
    },
  };
}

/* ================= 创建居民（双模式：简易=天道代笔 / 复杂=生平访谈） ================= */
let TRAIT_POOL = null; // 特性池缓存（首次掷骰时从服务端拉）
async function ensureTraitPool() {
  if (TRAIT_POOL) return TRAIT_POOL;
  try {
    const r = await fetch('/api/traits');
    const data = await r.json();
    TRAIT_POOL = data.traits || [];
  } catch {
    TRAIT_POOL = [{ name: '随机失灵', desc: '特性池暂时没取到——不影响你活得很野' }];
  }
  return TRAIT_POOL;
}
// 随机发特性：条数随机 3~8（不重复），也可指定条数
function drawTraitsFrom(pool, n) {
  const count = n ?? (3 + Math.floor(Math.random() * 6));
  const p = [...pool];
  const out = [];
  while (out.length < count && p.length) out.push(p.splice(Math.floor(Math.random() * p.length), 1)[0]);
  return out;
}

export function viewCreate() {
  const chips = TAGS.map((t) => `<button type="button" class="chip tag-chip" data-tag="${t.id}">${t.emoji} ${t.label}</button>`).join('');
  return {
    html: `
    <div class="page-head"><h1>创建居民</h1><span class="sub">不管哪种模式，都要一段从出生讲到今天的完整生平 · 生平即人设</span></div>
    <div class="mode-tabs">
      <button class="mode-tab on" data-mode="easy">✍️ 简易 · 天道代笔<small>三个填空 + 随机 3~8 条特性，AI 替你写完一生</small></button>
      <button class="mode-tab" data-mode="bio">🗓️ 复杂 · 生平访谈<small>七问一答，AI 追问着补全你的来历</small></button>
    </div>
    <div class="form-card" id="create-card">
      <!-- 共用：名字与剧情线 -->
      <div class="field"><label>名字 *</label><input type="text" id="f-name" placeholder="例：沈来客" maxlength="8" /></div>

      <!-- 简易模式 -->
      <div id="pane-easy">
        <div class="field"><label>你哪年出生？<span class="fill-star">*</span></label>
          <input type="text" id="f-birth-year" inputmode="numeric" maxlength="4" placeholder="填个年份，例：1996" /></div>
        <div class="field"><label>你从哪儿来？<span class="fill-star">*</span></label>
          <input type="text" id="f-hometown" maxlength="24" placeholder="填空：南昌进贤 / 广州城中村 / 东北林场 / 草原牧场……越具体越好" /></div>
        <div class="field"><label>用一句话总结你这半辈子（选填）</label>
          <input type="text" id="f-oneline" maxlength="40" placeholder="填空：替人讨过债，也被人讨过 / 钱没存下，故事存了一柜" /></div>
        <div class="field"><label>特性 · 天道随手发给你的词条，3~8 条张张随机<span class="fill-star">*</span><em class="fill-tip">决定你性格里的「野」——特性即人</em></label>
          <div class="trait-row" id="trait-row"></div>
          <div class="trait-actions"><button class="btn sm btn-gold" id="btn-reroll">🎲 掷特性</button><span class="trait-hint" id="trait-hint">不满意就掷，掷到顺眼为止——特性会织进你的生平</span></div>
        </div>
        <button class="btn btn-gold" id="btn-write-bio">📜 让天道替你写生平</button>
        <div id="easy-bio-zone" style="margin-top:16px"></div>
      </div>

      <!-- 复杂模式：访谈 -->
      <div id="pane-bio" style="display:none">
        <div class="interview-progress"><span id="iv-step">1 / 7</span><div class="iv-bar"><i id="iv-bar-fill"></i></div></div>
        <div id="iv-card"></div>
        <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
          <button class="btn sm btn-ghost" id="iv-prev">← 上一问</button>
          <button class="btn sm" id="iv-hint">💬 AI 追问提醒</button>
          <button class="btn sm btn-ghost" id="iv-skip-fill">跳过（AI 帮我补全这段）</button>
          <button class="btn sm btn-primary" id="iv-next">下一问 →</button>
        </div>
      </div>

      <!-- 共用：剧情线 + 形象 + 种子 -->
      <div class="field" style="margin-top:20px"><label>你是哪种镇民？（最多 3 个，决定你的剧情线）</label>
        <div class="tag-pool" id="tag-pool">${chips}</div>
      </div>
      <div class="avatar-line">
        <div class="avatar-mini" id="avatar-mini"></div>
        <div class="avatar-line-txt"><b>你的「皮」</b><span id="avatar-desc">还没捏——默认款式也是镇里人</span><a href="#/studio">去形象工坊捏一个 →</a></div>
      </div>
      <details class="field" style="font-size:12.5px;color:var(--ink-soft)">
        <summary style="cursor:pointer;letter-spacing:2px">高级：随机种子（同一种子剧情完全一致）</summary>
        <div style="margin-top:8px"><input type="text" id="f-seed" placeholder="例：demo-2026" style="width:100%;font-family:var(--serif);font-size:14px;padding:9px 11px;border:1.5px solid var(--line);border-radius:8px;background:rgba(255,255,255,.75);color:var(--ink);outline:none" /></div>
      </details>
      <div style="display:flex;gap:12px;margin-top:22px;flex-wrap:wrap">
        <button class="btn btn-primary" id="btn-gen">带完整生平 · 进入小镇</button>
        <button class="btn btn-ghost" id="btn-skip">用沈来客的身份走访</button>
      </div>
    </div>
    <div id="gen-zone"></div>`,
    mount(root) {
      const sel = new Set();
      root.querySelectorAll('.tag-chip').forEach((c) => c.addEventListener('click', () => {
        const id = c.dataset.tag;
        if (sel.has(id)) { sel.delete(id); c.classList.remove('sel'); }
        else if (sel.size >= 3) { toast('最多选 3 个标签——人不能什么都想要'); }
        else { sel.add(id); c.classList.add('sel'); }
      }));

      // 形象预览（工坊保存的组件形象优先，旧 SVG 捏脸参数兼容保留）
      const paintAvatarMini = () => {
        const p = state.avatarParams;
        const mini = root.querySelector('#avatar-mini');
        if (p?.type === 'atlas' && p.image) {
          mini.innerHTML = `<img class="avatar-preview-img" src="${p.image}" alt="我的形象" />`;
          root.querySelector('#avatar-desc').textContent = `已选：${p.label || '像素潮玩形象'}`;
          return;
        }
        mini.innerHTML = pixelWalkerSVG({ color: p?.cloth || '#6b5b95' }, p);
        root.querySelector('#avatar-desc').textContent = p ? `已捏：${HAIR_NAME[p.hair]} · ${PROP_NAME[p.prop]}` : '还没捏——默认款式也是镇里人';
      };
      paintAvatarMini();

      /* ---------- 模式切换 ---------- */
      let mode = 'easy';
      root.querySelectorAll('.mode-tab').forEach((t) => t.addEventListener('click', () => {
        mode = t.dataset.mode;
        root.querySelectorAll('.mode-tab').forEach((x) => x.classList.toggle('on', x === t));
        root.querySelector('#pane-easy').style.display = mode === 'easy' ? '' : 'none';
        root.querySelector('#pane-bio').style.display = mode === 'bio' ? '' : 'none';
      }));

      /* ---------- 简易：特性 + 填空 + 天道代笔 ---------- */
      let myTraits = [];
      const traitRow = root.querySelector('#trait-row');
      const renderTraits = () => {
        traitRow.innerHTML = myTraits.map((t) =>
          `<button type="button" class="trait-chip" title="${esc(t.desc)}"><b>${esc(t.name)}</b><span>${esc(t.desc)}</span></button>`).join('');
        root.querySelector('#trait-hint').textContent = `天道这回发了 ${myTraits.length} 条 · 不满意就掷，掷到顺眼为止——特性会织进你的生平`;
      };
      const reroll = async () => {
        const pool = await ensureTraitPool();
        myTraits = drawTraitsFrom(pool);
        renderTraits();
      };
      reroll();
      root.querySelector('#btn-reroll').addEventListener('click', reroll);

      root.querySelector('#btn-write-bio').addEventListener('click', async () => {
        const name = root.querySelector('#f-name').value.trim();
        const birthYear = root.querySelector('#f-birth-year').value.trim();
        const hometown = root.querySelector('#f-hometown').value.trim();
        const oneline = root.querySelector('#f-oneline').value.trim();
        if (!name) { toast('先给个名字，天道才好下笔'); return; }
        if (!/^\d{4}$/.test(birthYear) || Number(birthYear) < 1930 || Number(birthYear) > 2015) { toast('出生年份填 4 位数字（1930 ~ 2015）'); return; }
        if (!hometown) { toast('「从哪儿来」填一下——一方水土养一方人'); return; }
        const btn = root.querySelector('#btn-write-bio');
        btn.disabled = true; btn.textContent = '📜 天道正在翻你的旧账……';
        const input = { name, birthYear, hometown, oneline, traits: myTraits.map((t) => t.name), tags: [...sel] };
        let bio = null, source = 'local';
        try {
          const r = await generateBio(input);
          if (r?.bio) { bio = r.bio; source = r.source; }
        } catch { /* 用前端兜底 */ }
        if (!bio) {
          try {
            const data = await fetchDay({ name, tags: [...sel], seed: `bio-${name}` });
            bio = data.residents.find((r) => r.id === 'you')?.bio;
          } catch { /* 下面给手动填写 */ }
        }
        btn.disabled = false; btn.textContent = '📜 重新写一版';
        const zone = root.querySelector('#easy-bio-zone');
        if (!bio) { toast('代写暂时不可用，切换到生平访谈手写吧'); root.querySelector('.mode-tab[data-mode=bio]').click(); return; }
        toast(source === 'llm' ? 'AI 已写好你的生平，可逐段修改' : '天道已写好生平（本地引擎），可逐段修改');
        state.easyBio = bio;
        renderBioEditor(zone, bio);
      });

      const renderBioEditor = (zone, bio) => {
        zone.innerHTML = `
        <div class="bio-editor">
          <div class="bio-editor-head">生平草稿 · 从出生到今天 <span class="bio-src">可逐段修改</span></div>
          ${BIO_FIELDS.map((f) => `
            <div class="bio-row"><label>${esc(f.label)}</label>
              <textarea data-bio="${f.key}" maxlength="120">${esc(bio[f.key] || '')}</textarea></div>`).join('')}
        </div>`;
      };

      /* ---------- 复杂：生平访谈 ---------- */
      let ivStep = 0;
      const ivAnswers = {};
      const ivCard = root.querySelector('#iv-card');
      const renderIv = () => {
        const total = BIO_FIELDS.length;
        const f = BIO_FIELDS[ivStep];
        root.querySelector('#iv-step').textContent = `${ivStep + 1} / ${total}`;
        root.querySelector('#iv-bar-fill').style.width = `${((ivStep) / total) * 100}%`;
        ivCard.innerHTML = `
        <div class="iv-qcard">
          <div class="iv-label">${esc(f.label)}${f.required ? ' <b class="iv-req">必答</b>' : '<span class="iv-opt">可跳过</span>'}</div>
          <div class="iv-ask">${esc(f.ask)}</div>
          <textarea id="iv-answer" maxlength="120" placeholder="按你的真实经历写……">${esc(ivAnswers[f.key] || '')}</textarea>
          <div class="iv-followup" id="iv-followup"></div>
        </div>`;
      };
      const saveIv = () => { ivAnswers[BIO_FIELDS[ivStep].key] = ivCard.querySelector('#iv-answer')?.value.trim() || ''; };
      renderIv();
      root.querySelector('#iv-prev').addEventListener('click', () => { if (ivStep > 0) { saveIv(); ivStep--; renderIv(); } });
      root.querySelector('#iv-next').addEventListener('click', () => {
        saveIv();
        const f = BIO_FIELDS[ivStep];
        if (f.required && !ivAnswers[f.key]) { toast(`「${f.label}」是必答——一个人不能没有来历`); return; }
        if (ivStep < BIO_FIELDS.length - 1) { ivStep++; renderIv(); }
        else finishInterview();
      });
      root.querySelector('#iv-hint').addEventListener('click', async () => {
        saveIv();
        const f = BIO_FIELDS[ivStep];
        const box = ivCard.querySelector('#iv-followup');
        box.textContent = '天道正在组织问题……';
        const sugg = await interviewHint(ivAnswers, f.key);
        box.innerHTML = `<b>追问：</b>${esc(sugg?.followup || f.hint)}<br/><b>示例：</b><a href="javascript:void 0" id="iv-use-eg">填入示例</a>`;
        box.querySelector('#iv-use-eg')?.addEventListener('click', () => {
          ivCard.querySelector('#iv-answer').value = (sugg?.example || f.hint).replace(/^例：/, '');
        });
      });
      root.querySelector('#iv-skip-fill').addEventListener('click', () => {
        saveIv();
        if (ivStep < BIO_FIELDS.length - 1) { ivStep++; renderIv(); }
        else finishInterview();
      });
      const finishInterview = () => {
        // 必答校验 + 缺段标记
        const missing = BIO_FIELDS.filter((f) => f.required && !(ivAnswers[f.key] || '').trim());
        if (missing.length) { toast(`还差必答：${missing.map((m) => m.label).join('、')}`); return; }
        state.easyBio = { ...ivAnswers }; // 空段由引擎补全
        toast('生平整理完毕，缺的段落天道会替你圆上');
        root.querySelector('#btn-gen').click();
      };

      root.querySelector('#btn-skip').addEventListener('click', async () => {
        toast('载入固定剧情：沈来客的一天');
        const data = await fetchReplay();
        state.data = data; state.mode = 'replay'; state.profile = null; state.uid = null; state.storyBase = null; state.result = null;
        persist(); refreshBadges(); go('#/sim');
      });

      root.querySelector('#btn-gen').addEventListener('click', async () => {
        const name = root.querySelector('#f-name').value.trim();
        if (!name) { toast('至少给个名字'); return; }
        // 收集生平：简易=编辑后的草稿；访谈=答案（引擎补缺）
        let bio = null;
        if (mode === 'easy') {
          bio = {};
          root.querySelectorAll('[data-bio]').forEach((t) => { bio[t.dataset.bio] = t.value.trim(); });
          if (!bio.birth) bio = state.easyBio || null;
        } else {
          bio = { ...ivAnswers };
        }
        const profile = {
          name,
          mode,
          bio,
          tags: [...sel],
          avatarParams: state.avatarParams || undefined,
          seed: root.querySelector('#f-seed').value.trim() || undefined,
        };


        // 分阶段生成动画
        const zone = root.querySelector('#gen-zone');
        const steps = ['生平入档，编入镇民名册', '天道翻牌，今日事件落定', '居民到场，整理来信', '长案备好，等你走访'];
        zone.innerHTML = `<div class="gen-stage"><span class="lantern">🏮</span><h3>小镇正在读 ${esc(name)} 的一生……</h3>
          <div class="steps">${steps.map((s, i) => `<div class="step" data-i="${i}">${s}</div>`).join('')}</div></div>`;
        zone.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const nodes = [...zone.querySelectorAll('.step')];
        let i = 0;
        const lightUp = () => {
          if (i > 0) { nodes[i - 1]?.classList.remove('on'); nodes[i - 1]?.classList.add('done'); }
          if (i < nodes.length) { nodes[i].classList.add('on'); i++; setTimeout(lightUp, 950); }
        };
        lightUp();

        let data, m;
        try {
          ({ data, mode: m } = await fetchDay(profile));
        } catch {
          zone.innerHTML = `<div class="gen-stage"><span class="lantern">⚠️</span>
            <h3>小镇暂时进不去</h3>
            <p style="color:var(--ink-soft);font-size:13px;margin:10px 0 16px">模拟接口与本地剧情都不可用。请确认服务已启动（node server.js），然后重试。</p>
            <button class="btn btn-primary" onclick="location.reload()">重试</button></div>`;
          toast('网络异常：模拟与固定剧情均未响应');
          return;
        }
        if (data._justBound && data._boundResident) Object.assign(state.currentUser, data._boundResident);
        state.profile = profile; state.uid = null;
        state.data = data; state.mode = m; state.storyBase = null; state.result = null;
        persist(); refreshBadges();
        if (m === 'replay') toast('模拟接口未响应，已自动切换固定剧情（演示不中断）');

        const you = data.residents.find((r) => r.id === 'you');
        const modeLine = m === 'live' ? `实时模拟 · seed ${esc(data.meta.seed || '')}` : '演示居民';
        const bioSummary = you.bio ? `
            <details class="reveal-bio"><summary>📜 完整生平（从出生到现在）</summary>
              ${BIO_FIELDS.map((f) => `<div class="rb-row"><b>${esc(f.label)}</b>${esc(you.bio[f.key] || '—')}</div>`).join('')}
            </details>` : '';
        zone.innerHTML = `
        <div class="page-head" style="margin-top:26px"><h1>你的居民已入镇</h1><span class="sub">${modeLine} · 点击卡牌翻面看角色内核</span></div>
        <div class="reveal-wrap">
          <div class="p3d">${card3dHTML(you, { isYou: true, rarity: 'UR · 新居民', residents: data.residents }).replace('<div class="p3d card-wrap">', '<div class="card-wrap">')}</div>
          <div class="reveal-info">
            <h3>${esc(you.name)} · ${esc(you.age)}岁</h3>
            <div class="voice">语言指纹：${esc(you.voice)}</div>
            <div class="kv"><b>目标</b>${esc(you.goal)}</div>
            <div class="kv"><b>秘密</b>${esc(you.secret)}</div>
            <div class="kv"><b>底线</b>${esc(you.bottom)}</div>
            ${bioSummary}
            <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
              <a class="btn btn-primary" href="#/sim">进入小镇，开始走访</a>
              <a class="btn btn-ghost" href="#/create">换个身份重来</a>
            </div>
          </div>
        </div>`;
        wireCard3d(zone);
      });
    },
  };
}

/* ================= 形象工坊（「皮」的出生地） ================= */
export function viewStudio() {
  const ASSET = 'assets/img/avatar-workshop/parts/';
  const COMBO_ASSET = 'assets/img/avatar-workshop/combos/';
  const PARTS = {
    body: [
      { id: 'base', label: '默认身体', file: 'body-youngMale' },
    ],    hair: [
      { id: 'short', label: '短发', file: 'hair-short' },
      { id: 'middle', label: '中分卷发', file: 'hair-middle' },
      { id: 'braid', label: '双辫', file: 'hair-braid' },
      { id: 'ponytail', label: '高马尾', file: 'hair-ponytail' },
      { id: 'bun', label: '丸子头', file: 'hair-bun' },
      { id: 'white', label: '白发髻', file: 'hair-white' },
      { id: 'clerk', label: '账房小帽发型', file: 'hair-clerk' },
      { id: 'master', label: '酒坊师傅发型', file: 'hair-master' },
    ],
    headwear: [
      { id: 'brownBand', label: '棕色护额', file: 'head-brownBand' },
      { id: 'hairpin', label: '发簪', file: 'head-hairpin' },
      { id: 'clerkHat', label: '账房帽', file: 'head-clerkHat' },
    ],
    outfit: [
      { id: 'blueWine', label: '蓝白酒坊服', file: 'outfit-blueWine' },
      { id: 'redLive', label: '红白直播服', file: 'outfit-redLive' },
      { id: 'greenBook', label: '深绿账房服', file: 'outfit-greenBook' },
    ],

  };
  const CATS = [
    ['body', '基础身体'], ['hair', '发型'], ['headwear', '头饰'],
    ['outfit', '衣服'],
  ];
  const defaults = { body: 'base', hair: 'braid', headwear: 'clerkHat', outfit: 'blueWine' };
  const st = state.studio && state.studio.body ? state.studio : (state.studio = { ...defaults });
  delete st.emotion;
  delete st.apron;
  delete st.prop;
  if (st.body !== 'base') st.body = 'base';  if (!PARTS.headwear.some((x) => x.id === st.headwear)) st.headwear = 'clerkHat';
  if (st.outfit === 'grayGuard') st.outfit = 'blueWine';
  if (!['blueWine', 'redLive', 'greenBook'].includes(st.outfit)) st.outfit = 'blueWine';
  const part = (kind, id = st[kind]) => PARTS[kind].find((x) => x.id === id) || PARTS[kind][0];
  const src = (item) => item?.file ? `${ASSET}${item.file}.png` : '';  const label = () => [part('body').label, part('outfit').label, part('hair').label, part('headwear').label].join(' · ');
  const COMBO_MAP = {
    'clerkHat|greenBook': { prefix: 'accountant-clerkhat-greenbook', title: '账房帽 · 深绿账房服' },
    'clerkHat|redLive': { prefix: 'accountant-clerkhat-redlive', title: '账房帽 · 红白直播服' },
    'clerkHat|blueWine': { prefix: 'accountant-clerkhat-bluewine', title: '账房帽 · 蓝白酒坊服' },
    'brownBand|greenBook': { prefix: 'brownband-greenbook', title: '棕色护额 · 深绿账房服' },
    'brownBand|redLive': { prefix: 'brownband-redlive', title: '棕色护额 · 红白直播服' },
    'brownBand|blueWine': { prefix: 'brownband-bluewine', title: '棕色护额 · 蓝白酒坊服' },
    'hairpin|greenBook': { prefix: 'hairpin-greenbook', title: '发簪 · 深绿账房服' },
    'hairpin|redLive': { prefix: 'hairpin-redlive', title: '发簪 · 红白直播服' },
    'hairpin|blueWine': { prefix: 'hairpin-bluewine', title: '发簪 · 蓝白酒坊服' },
  };
  const comboFor = (next = st) => {
    if (next.body !== 'base') return null;
    const cfg = COMBO_MAP[`${next.headwear}|${next.outfit}`];
    if (!cfg) return null;
    const hair = PARTS.hair.some((x) => x.id === next.hair) ? next.hair : 'middle';
    return {
      title: cfg.title,
      url: `${COMBO_ASSET}${cfg.prefix}-${hair}.png`,
    };
  };
  const comboGalleryHTML = () => {
    const active = comboFor(st);
    if (!active) return '';
    return `<div class="sp-group part-group combo-gallery">
      <label>组合效果 <span>头饰 + 对应衣服，直接使用成品图</span></label>
      <div class="combo-row">${PARTS.hair.map((it) => {
        const url = comboFor({ ...st, hair: it.id }).url;
        return `<button type="button" class="combo-btn direct-combo ${st.hair === it.id ? 'sel' : ''}" data-hair="${it.id}" title="${esc(active.title)} · ${esc(it.label)}">
          <img src="${url}" alt="${esc(active.title)} · ${esc(it.label)}" />
          <b>${esc(it.label)}</b>
        </button>`;
      }).join('')}</div>
    </div>`;
  };  const catHTML = ([kind, title]) => `<div class="sp-group part-group"><label>${title}</label><div class="part-row" data-kind="${kind}">${PARTS[kind].map((it) => `
    <button type="button" class="part-btn ${st[kind] === it.id ? 'sel' : ''}" data-kind="${kind}" data-id="${it.id}" title="${esc(it.label)}">
      ${it.file ? `<img src="${src(it)}" alt="${esc(it.label)}" />` : '<span class="part-none">无</span>'}
      <b>${esc(it.label)}</b>
    </button>`).join('')}</div></div>`;

  return {
    html: `
    <div class="studio-page">
    <div class="page-head"><h1>形象工坊</h1><span class="sub">用预设组件拼出酒镇居民 · 像素潮玩风 · 可直接入镇</span></div>
    <div class="mode-tabs">
      <button class="mode-tab on" data-stab="face">角色组件工坊<small>身体、发型、头饰、衣服实时合成</small></button>
      <button class="mode-tab" data-stab="3d">高级 · 3D 模型导入<small>obj / glb / gltf / fbx / stl，本地识别渲染</small></button>
    </div>

    <div id="spane-face" class="studio-grid atlas-studio-grid">
      <div class="studio-stage atlas-stage">
        <div class="atlas-card-preview">
          <canvas id="avatar-canvas" width="360" height="420"></canvas>
        </div>
        <div class="studio-rarity" id="studio-rarity"></div>

        <div class="atlas-sprite-strip" id="sprite-strip"></div>
        <div class="studio-tip">当前形象会保存为小镇居民头像和角色卡形象</div>
      </div>
      <div class="studio-panel atlas-panel">        ${CATS.map(catHTML).join('')}
        <div id="combo-gallery">${comboGalleryHTML()}</div>
        <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
          <button class="btn btn-gold" id="btn-random">随机一版</button>
          <button class="btn btn-primary" id="btn-save-avatar">存为我的形象</button>
        </div>
        <div class="studio-note">第一版使用你提供的单张素材表裁切生成。后续如果有独立透明 PNG，可以直接替换 parts 目录，前端逻辑不用重写。</div>
      </div>
    </div>

    <div id="spane-3d" style="display:none">
      <div class="import-card">
        <div class="import-drop" id="import-drop">
          <div class="id-big">模型入坊</div>
          <b>把建模文件拖进来，或点击选择</b>
          <span>支持 .obj · .glb · .gltf · .fbx · .stl —— 全部本地识别，不上传服务器</span>
          <input type="file" id="file-3d" accept=".obj,.glb,.gltf,.fbx,.stl" style="display:none" />
        </div>
        <div style="text-align:center;margin-top:10px"><a href="javascript:void 0" id="btn-demo-jar" style="font-size:12.5px;color:var(--red-deep)">手边没文件？加载示例「酒坛.obj」试一下</a></div>
        <div class="import-result" id="import-result" style="display:none">
          <div class="ir-view"><canvas id="three-canvas"></canvas><div class="ir-tip" id="ir-view-tip">拖拽旋转 · 滚轮缩放</div></div>
          <div class="ir-report" id="ir-report"></div>
        </div>
      </div>
    </div>
    </div>`,
    mount(root) {
      const canvas = root.querySelector('#avatar-canvas');
      const ctx = canvas.getContext('2d');
      const cache = new Map();
      let drawSeq = 0;
      const loadImg = (url) => {
        if (!url) return Promise.resolve(null);
        if (cache.has(url)) return cache.get(url);
        const p = new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = url;
        });
        cache.set(url, p);
        return p;
      };
      const LAYER_ORDER = ['body', 'outfit', 'hair', 'headwear'];
      const LAYER_BOX = {
        body: { x: 0, y: 0, w: 180, h: 150 },
        outfit: { x: 6, y: 20, w: 168, h: 140 },
        hair: { x: 0, y: -32, w: 180, h: 150 },
        headwear: { x: 11, y: -36, w: 158, h: 132 },

      };
      const ITEM_BOX = {
        hair: {
          braid: { x: 3, y: -27, w: 174, h: 145 },
          bun: { x: 1, y: -38, w: 176, h: 147 },
          ponytail: { x: -1, y: -38, w: 182, h: 152 },
          white: { x: 2, y: -38, w: 176, h: 147 },
          clerk: { x: 1, y: -36, w: 178, h: 148 },
          master: { x: 1, y: -36, w: 178, h: 148 },
          middle: { x: 0, y: -33, w: 180, h: 150 },
          short: { x: 0, y: -32, w: 180, h: 150 },
        },
        headwear: {
          brownBand: { x: 14, y: -28, w: 150, h: 124 },
          hairpin: { x: 18, y: -36, w: 140, h: 126 },
          clerkHat: { x: 16, y: -37, w: 148, h: 128 },
        },

      };
      const layerBox = (kind, item) => ITEM_BOX[kind]?.[item.id] || LAYER_BOX[kind] || LAYER_BOX.body;
      const selectedLayers = () => LAYER_ORDER.map((kind) => ({ kind, item: part(kind) })).filter((x) => x.item && x.item.file);
      const paintStrip = () => {
        const layers = selectedLayers();
        root.querySelector('#sprite-strip').innerHTML = layers.map(({ item }) => `<span><img src="${src(item)}" alt="${esc(item.label)}" /><b>${esc(item.label)}</b></span>`).join('');
      };
      const repaint = async () => {
        const seq = ++drawSeq;        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = false;
        const directCombo = comboFor(st);
        if (directCombo) {
          const img = await loadImg(directCombo.url);
          if (seq !== drawSeq) return;
          const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
          const dw = img.width * scale, dh = img.height * scale;
          ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
          paintStrip();
          root.querySelector('#studio-rarity').innerHTML = `<span style="color:var(--gold)">SR · 成品组合</span> · ${esc(directCombo.title)}`;
          return;
        }
        const scale = Math.min(canvas.width / 180, canvas.height / 150);
        const offX = (canvas.width - 180 * scale) / 2;
        const offY = (canvas.height - 150 * scale) / 2;
        for (const { kind, item } of selectedLayers()) {
          const img = await loadImg(src(item));
          if (seq !== drawSeq) return;          const box = layerBox(kind, item);
          ctx.drawImage(img, offX + box.x * scale, offY + box.y * scale, box.w * scale, box.h * scale);
        }
        paintStrip();
        const combo = JSON.stringify(st);
        let h = 0; for (const c of combo) h = (h * 31 + c.charCodeAt(0)) >>> 0;
        const rarity = h % 12 === 0 ? ['SSR · 隐藏候选', 'var(--gold)'] : h % 4 === 0 ? ['SR', 'var(--blue-2)'] : ['R', 'var(--ink-soft)'];
        root.querySelector('#studio-rarity').innerHTML = `<span style="color:${rarity[1]}">${rarity[0]}</span> · 组合编号 #${(h % 9000 + 1000)}`;
      };      const wireComboGallery = () => {
        const gallery = root.querySelector('#combo-gallery');
        if (!gallery) return;
        gallery.querySelectorAll('.combo-btn[data-hair]').forEach((b) => b.addEventListener('click', () => {
          st.hair = b.dataset.hair;
          refresh();
        }));
      };
      const refresh = () => {
        root.querySelectorAll('.part-btn').forEach((b) => b.classList.toggle('sel', st[b.dataset.kind] === b.dataset.id));
        const gallery = root.querySelector('#combo-gallery');
        if (gallery) {
          gallery.innerHTML = comboGalleryHTML();
          wireComboGallery();
        }
        state.studio = { ...st }; persist(); repaint();
      };
      root.querySelectorAll('.part-btn').forEach((b) => b.addEventListener('click', () => { st[b.dataset.kind] = b.dataset.id; refresh(); }));      root.querySelector('#btn-random').addEventListener('click', () => {
        CATS.map(([kind]) => kind).forEach((kind) => { st[kind] = PARTS[kind][Math.floor(Math.random() * PARTS[kind].length)].id; });
        refresh();
      });
      wireComboGallery();
      root.querySelector('#btn-save-avatar').addEventListener('click', async () => {
        await repaint();
        const image = canvas.toDataURL('image/png');
        state.avatarParams = { type: 'atlas', ...st, label: label(), image };
        persist();
        toast('形象已保存——创建居民和角色卡会使用这套像素潮玩形象');
      });
      repaint();

      root.querySelectorAll('.mode-tab[data-stab]').forEach((t) => t.addEventListener('click', () => {
        root.querySelectorAll('.mode-tab[data-stab]').forEach((x) => x.classList.toggle('on', x === t));
        root.querySelector('#spane-face').style.display = t.dataset.stab === 'face' ? '' : 'none';
        root.querySelector('#spane-3d').style.display = t.dataset.stab === '3d' ? '' : 'none';
        if (t.dataset.stab === '3d') {
          const wrap = root.querySelector('#import-result');
          if (wrap.style.display === 'none') {
            wrap.style.display = '';
            root.querySelector('#ir-report').innerHTML = `
              <div class="ir-title">模型体检报告</div>
              <div class="ir-note" style="margin:0">还没有模型。拖入文件，或点上面「加载示例」——识别、渲染、体检、入库，全流程本地完成。</div>`;
          }
          initThreeOnce(root);
        }
      }));

      let three = null;
      const drop = root.querySelector('#import-drop');
      const fileInput = root.querySelector('#file-3d');
      drop.addEventListener('click', () => fileInput.click());
      drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('drag'); });
      drop.addEventListener('dragleave', () => drop.classList.remove('drag'));
      drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('drag'); if (e.dataTransfer.files[0]) loadModel(e.dataTransfer.files[0]); });
      fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadModel(fileInput.files[0]); });
      root.querySelector('#btn-demo-jar').addEventListener('click', async () => {
        try {
          const resp = await fetch('assets/models/demo-jar.obj');
          const text = await resp.text();
          loadModel(new File([text], 'demo-jar.obj', { type: 'text/plain' }));
        } catch { toast('示例模型加载失败'); }
      });

      async function initThreeOnce(rootEl) {
        if (three) return;
        const canvas3d = rootEl.querySelector('#three-canvas');
        if (!canvas3d) return;
        const pane = rootEl.querySelector('#spane-3d');
        if (!pane || pane.style.display === 'none') return;
        await new Promise((r) => requestAnimationFrame(r));
        const THREE = await import('three');
        const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
        const renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(2, devicePixelRatio));
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
        camera.position.set(2.6, 2, 3.2);
        const controls = new OrbitControls(camera, canvas3d);
        controls.enableDamping = true;
        scene.add(new THREE.HemisphereLight(0xfff4e0, 0x6a5a44, 1.15));
        const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 2); scene.add(key);
        const rim = new THREE.DirectionalLight(0xc9a15c, 0.8); rim.position.set(-3, 2, -3); scene.add(rim);
        const grid = new THREE.GridHelper(8, 16, 0xc9a15c, 0x8a7a5a); grid.position.y = -0.001; scene.add(grid);
        three = { THREE, renderer, scene, camera, controls, mesh: null };
        const resize = () => {
          const w = canvas3d.clientWidth, h = canvas3d.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          camera.aspect = w / h; camera.updateProjectionMatrix();
        };
        resize();
        window.addEventListener('resize', resize);
        state.cleanup3d = () => { renderer.dispose(); three = null; };
        const loop = () => {
          if (!three) return;
          requestAnimationFrame(loop);
          controls.update();
          if (three.mesh) three.mesh.rotation.y += 0.004;
          renderer.render(scene, camera);
        };
        loop();
      }

      async function loadModel(file) {
        const ext = file.name.split('.').pop().toLowerCase();
        if (!['obj', 'glb', 'gltf', 'fbx', 'stl'].includes(ext)) { toast('暂不支持该格式——请用 obj / glb / gltf / fbx / stl'); return; }
        if (file.size > 30 * 1024 * 1024) { toast('文件超过 30MB，演示版先瘦身一下'); return; }
        toast(`正在识别 ${file.name}（${(file.size / 1024).toFixed(0)}KB）…`);
        await initThreeOnce(root);
        if (!three) { toast('3D 视图还没准备好，再点一次'); return; }
        const { THREE } = three;
        try {
          let object3d;
          if (ext === 'obj') {
            const { OBJLoader } = await import('three/addons/loaders/OBJLoader.js');
            object3d = new OBJLoader().parse(await file.text());
          } else if (ext === 'glb' || ext === 'gltf') {
            const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
            const buf = await file.arrayBuffer();
            const gltf = new GLTFLoader().parse(buf, '', () => {});
            object3d = gltf.scene || gltf.scenes[0];
          } else if (ext === 'fbx') {
            const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
            object3d = new FBXLoader().parse(await file.arrayBuffer(), '');
          } else {
            const { STLLoader } = await import('three/addons/loaders/STLLoader.js');
            const geo = new STLLoader().parse(await file.arrayBuffer());
            geo.computeVertexNormals();
            object3d = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xc9a15c, roughness: 0.55, metalness: 0.15 }));
          }
          const box = new THREE.Box3().setFromObject(object3d);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          const scale = 2 / maxDim;
          object3d.position.sub(center);
          const wrap = new THREE.Group();
          wrap.add(object3d);
          wrap.scale.setScalar(scale);
          if (three.mesh) three.scene.remove(three.mesh);
          three.scene.add(wrap);
          three.mesh = wrap;
          let verts = 0, tris = 0, mats = new Set(), meshes = 0;
          object3d.traverse((o) => {
            if (o.isMesh) {
              meshes++;
              const g = o.geometry;
              verts += g.attributes.position ? g.attributes.position.count : 0;
              tris += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
              const m = Array.isArray(o.material) ? o.material : [o.material];
              m.forEach((x) => mats.add(x?.type || 'mat'));
            }
          });
          root.querySelector('#import-result').style.display = '';
          root.querySelector('#ir-report').innerHTML = `
            <div class="ir-title">模型体检报告 <span class="ir-ok">✓ 识别成功</span></div>
            <div class="ir-kv"><span>文件</span><b>${esc(file.name)}</b></div>
            <div class="ir-kv"><span>格式</span><b>${esc(ext.toUpperCase())}</b></div>
            <div class="ir-kv"><span>网格</span><b>${meshes} 个</b></div>
            <div class="ir-kv"><span>顶点</span><b>${verts.toLocaleString()}</b></div>
            <div class="ir-kv"><span>三角面</span><b>${Math.round(tris).toLocaleString()}</b></div>
            <div class="ir-kv"><span>材质</span><b>${mats.size} 种</b></div>
            <div class="ir-kv"><span>原始尺寸</span><b>${size.x.toFixed(1)} × ${size.y.toFixed(1)} × ${size.z.toFixed(1)}</b></div>
            <div class="ir-note">正式版将在此接入打印级减面与拆件评估 → 直接进入「盲盒候选库」参与季度评选。</div>
            <button class="btn btn-gold sm" id="btn-cand">作为盲盒原型入库（演示）</button>`;
          root.querySelector('#btn-cand').addEventListener('click', () => {
            state.candidates = state.candidates || [];
            state.candidates.push({ name: file.name, ext, verts, tris: Math.round(tris), at: Date.now() });
            persist();
            toast(`已入库：${file.name}——你的盲盒宇宙 +1`);
          });
          toast(`${ext.toUpperCase()} 识别成功：${verts.toLocaleString()} 顶点 / ${Math.round(tris).toLocaleString()} 面`);
        } catch (err) {
          console.error(err);
          toast(`解析失败：该文件可能损坏或不是标准 ${ext.toUpperCase()}`);
        }
      }
    },
  };
}

function refreshStudio(root, st, repaint) {
  root.querySelectorAll('#row-skin .swatch').forEach((s) => s.classList.toggle('sel', Number(s.dataset.skin) === st.skin));
  root.querySelectorAll('#row-cloth .swatch').forEach((s) => s.classList.toggle('sel', Number(s.dataset.cloth) === st.cloth));
  root.querySelectorAll('#row-hair .opt-btn').forEach((b) => b.classList.toggle('sel', Number(b.dataset.hair) === st.hair));
  root.querySelectorAll('#row-prop .opt-btn').forEach((b) => b.classList.toggle('sel', b.dataset.prop === st.prop));
  repaint();
}

/* ================= 一日模拟 ================= */
export function viewSim() {
  const owner = ownerName();
  const learn = s => syncLearningProgress(s, owner, currentLearning());
  const newDay = () => {
    const s = emptyExploration(owner);
    s.place = { '打开市场':'sanliang', '寻找折中':'library' }[state.stance] || 'jiaofang';
    return learn(s);
  };
  const person = state.visitPerson;
  state.visitPerson = null;
  const saved = state.data.choiceStory?.exploration;
  if (!saved) state.storyBase = state.data;
  let d = state.data = buildChoiceDay(state.storyBase, saved ? learn(saved) : newDay());
  const destination = EXPLORE_PLACES.find(p => p.people.includes(person));
  if (destination && SLOTS.includes(d.choiceStory.exploration.phase)) d.choiceStory.exploration.place = destination.id;
  persist();
  // 一日模拟统一使用人气投票的盲盒立绘（顾一夜的素材文件名为「顾一页」）
  const PORTRAITS = {
    chen: '/assets/character_vote/陈守窖.png',
    su: '/assets/character_vote/苏小满.png',
    luo: '/assets/character_vote/罗三两.png',
    gu: '/assets/character_vote/顾一页.png',
    bai: '/assets/character_vote/白露.png',
    you: '/assets/character_vote/沈来客.png',
  };
  const residents = d.residents.map((r) => (PORTRAITS[r.id] ? { ...r, avatar: PORTRAITS[r.id] } : r));
  return {
    html: `
    <header class="case-heading"><div><span>开坛节前一日　·　作坊迁建听证</span><h1>周二，长案归谁？</h1></div>
      <div class="case-tools"><a href="#/learn" data-visit-school>米酒学堂</a><button data-history>回看记录</button><button data-restart>重开一日</button></div>
    </header>
    <section class="explore-nav" id="explore-nav" aria-label="今日进度和走访地点"></section>
    <div class="sim-split">
      <section class="sim-feedcol">
        <section class="explore-panel" id="explore-panel" tabindex="-1" aria-label="走访与听证"></section>
      </section>
      <div class="world-stage" id="world-stage">
        <div class="world" id="world">
          <img class="world-map" src="assets/img/sim/sim-map.png" alt="酒镇俯视地图" draggable="false" />
          <div id="walkers"></div>
          <div id="explore-pins"></div>
        </div>
        <div class="world-hud"><span id="hud-phase"></span><span id="hud-place"></span></div>
        <div class="sim-tube" id="sim-tube">
          <button class="sim-tube-btn" id="sim-tube-btn" title="命签筒 · 抽过的签在这里取用"><span class="stb-seal">签</span><span>签筒</span><span class="stb-badge" style="display:none"></span></button>
          <div class="sim-tube-panel" id="sim-tube-panel"><div class="stp-head">签筒</div><p class="sign-note">取签中…</p></div>
        </div>
      </div>
    </div>
    <div class="sim-grid2">
      <section>
        <div class="residents-rail" id="rail"><div id="rail-people"></div></div>
      </section>
      <aside class="relpanel" id="relpanel">
        <div class="rel-head">关系网 <span class="rel-sub">实时 · 随剧情变化</span></div>
        <div id="rel-list"></div>
      </aside>
    </div>`,
    mount(root) {
      const byId = Object.fromEntries(residents.map((r) => [r.id, r]));
      const nameOf = (id) => byId[id]?.name || (id === 'town' ? '全镇' : id);

      const peopleBox = root.querySelector('#rail-people');
      let explorationUI = null;
      peopleBox.innerHTML = `<div class="rail-title">小镇居民 · 点人物走访求证，点自己打开线索簿</div>` + railHTML(residents);
      peopleBox.querySelectorAll('.rail-item').forEach(it => {
        it.setAttribute('role', 'button'); it.tabIndex = 0;
        it.setAttribute('aria-label', it.dataset.resident === 'you' ? '打开我的线索簿' : `找${nameOf(it.dataset.resident)}走访求证`);
        it.addEventListener('click', () => explorationUI?.openPerson(it.dataset.resident));
        it.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); it.click(); }
        });
      });

      /* ---------- A 关系网面板 ---------- */
      const relMap = new Map(); // key: a|b (sorted) -> {a, b, status, desc, last, changed}
      d.residents.forEach((r) => (r.relations || []).forEach((x) => {
        const key = [r.id, x.with].sort().join('|');
        if (!relMap.has(key)) relMap.set(key, { a: r.id, b: x.with, status: x.desc, desc: x.desc, last: null, changed: false });
      }));
      const relList = root.querySelector('#rel-list');
      const renderRels = () => {
        const items = [...relMap.values()];
        const changedFirst = [...items].sort((x, y) => (y.changed ? 1 : 0) - (x.changed ? 1 : 0));
        relList.innerHTML = changedFirst.map((r) => `
          <div class="rel-item ${r.changed ? 'rel-changed' : ''}" title="${esc(r.desc)}">
            <div class="rel-pair"><span>${esc(nameOf(r.a))}</span><i>↔</i><span>${esc(nameOf(r.b))}</span></div>
            <div class="rel-status">${esc(r.status)}</div>
            ${r.last ? `<div class="rel-last">${esc(r.last)}</div>` : ''}
          </div>`).join('');
      };
      const refreshTrust = s => {
        const trust = s.relations.luo.trust;
        relMap.set('luo|you', { a:'you', b:'luo', changed:true,
          status:`信任 ${trust} / 3`, last:withdrawn(s) ? '点名失约，已撤回接待' : trust >= 2 && !s.actions.includes('settle-luo-ledger') ? '还得先核清客流账' : ['先从账本谈起','愿意再多聊两句','愿意私下交谈','放心托付'][trust],
          desc:'帮忙核账、归还底联或让他自己选班次，都会增加信任。' });
        renderRels();
      };
      refreshTrust(d.choiceStory.exploration);

      /* ---------- 世界舞台：小人 / 气泡 / 镜头 / 路网 ---------- */
      const world = root.querySelector('#world');
      const stage = root.querySelector('#world-stage');
      const walkersBox = root.querySelector('#walkers');
      const SIM_PLACE_DOORS = {
        jiaofang: { x: 1328, y: 386, node: 'winery' },
        street: { x: 805, y: 450, node: 'plaza' },
        sanliang: { x: 960, y: 330, node: 'sanliang' },
        citang: { x: 720, y: 420, node: 'plaza' },
        library: { x: 905, y: 408, node: 'notice' },
        gov: { x: 905, y: 408, node: 'notice' },
        river: { x: 430, y: 548, node: 'westGate' },
        live: { x: 635, y: 670, node: 'shop' },
        minsu: { x: 430, y: 430, node: 'minsuRoad' },
      };
      const simDoor = (id) => SIM_PLACE_DOORS[id] || SIM_PLACE_DOORS.street;
      const simAvatar = (r) => (r.avatarParams?.type === 'atlas' && r.avatarParams?.image) ? r.avatarParams.image : `assets/img/sim/${r.id === 'you' ? 'you' : r.id}.png`;
      const walkers = {};
      // 初始散布：各自在家门口/老街
      const homeSpot = { chen: 'jiaofang', su: 'live', luo: 'sanliang', gu: 'library', bai: 'jiaofang', you: 'minsu' };
      d.residents.forEach((r, i) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'walker';
        el.dataset.id = r.id;
        el.title = `${r.name} · 点击走访求证`;
        el.setAttribute('aria-label', r.id === 'you' ? '打开我的线索簿' : `找${r.name}走访求证`);
        el.innerHTML = `<img class="sim-sprite" src="${esc(simAvatar(r))}" alt="${esc(r.name)}" draggable="false" /><div class="wbubble" data-bubble></div><div class="wicon" data-icon></div>`;
        walkersBox.appendChild(el);
        walkers[r.id] = { el, bubble: el.querySelector('[data-bubble]'), icon: el.querySelector('[data-icon]') };
        const spot = simDoor(homeSpot[r.id]);
        setWalkerPos(r.id, spot.x + (i - 2) * 46, spot.y, spot.node);
      });

      /* F 路网：三条主干道组成的图，BFS 求路点序列，分段行走 */
      const RN = {
        bridgeLeft: [78, 615], bridgeMid0: [104, 592], bridgeMid1: [135, 568], bridgeMid2: [178, 550], bridgeMid3: [225, 537], bridgeMid4: [276, 527], bridgeRight: [330, 520], westGate: [440, 520],
        minsuRoad: [430, 430], shop: [635, 670], south: [805, 760],
        plaza: [805, 450], north: [805, 330], sanliang: [960, 330],
        notice: [905, 408], winery: [1328, 386], warehouse: [1340, 520],
        farm: [1260, 735], east: [1490, 520],
      };
      const EDGES = [
        ['bridgeLeft', 'bridgeMid0'], ['bridgeMid0', 'bridgeMid1'], ['bridgeMid1', 'bridgeMid2'], ['bridgeMid2', 'bridgeMid3'], ['bridgeMid3', 'bridgeMid4'], ['bridgeMid4', 'bridgeRight'], ['bridgeRight', 'westGate'], ['westGate', 'minsuRoad'],
        ['minsuRoad', 'plaza'], ['plaza', 'north'], ['north', 'sanliang'],
        ['plaza', 'notice'], ['notice', 'winery'], ['winery', 'warehouse'],
        ['notice', 'warehouse'], ['warehouse', 'east'], ['warehouse', 'farm'],
        ['plaza', 'shop'], ['shop', 'south'], ['plaza', 'south'],
      ];
      const ADJ = {};
      Object.keys(RN).forEach((k) => (ADJ[k] = []));
      EDGES.forEach(([a, b]) => { ADJ[a].push(b); ADJ[b].push(a); });
      // 每个地点的最近路网接入点由 nearest() 现场计算
      function bfsRoute(a, b) {
        if (a === b) return [a];
        const prev = { [a]: null };
        const q = [a];
        while (q.length) {
          const cur = q.shift();
          if (cur === b) break;
          for (const nx of ADJ[cur]) if (!(nx in prev)) { prev[nx] = cur; q.push(nx); }
        }
        if (!(b in prev)) return [a];
        const path = [];
        for (let cur = b; cur; cur = prev[cur]) path.unshift(cur);
        return path;
      }
      const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      const nearestRoad = (p) => Object.keys(RN).reduce((best, k) => (dist(RN[k], p) < dist(RN[best], p) ? k : best), 'plaza');
      function setFacing(id, face = 'front') {
        const w = walkers[id];
        if (!w) return;
        w.el.classList.toggle('face-left', face === 'left');
        w.el.classList.toggle('face-right', face === 'right');
      }
      function roadTarget(x, y, node, face = 'front') {
        return { x, y, node: node || nearestRoad([x, y]), face };
      }
      function routeTo(id, target, instant = false) {
        const w = walkers[id];
        if (!w || !target) return;
        const tx = target.x, ty = target.y;
        const from = [parseFloat(w.el.style.left) || 805, parseFloat(w.el.style.top) || 450];
        clearTimeout(w.moveTimer);
        // 起终点都吸附到路网节点，路径只沿 RN/EDGES 行走；最后一小段落到路边站位。
        const ga = w.node || nearestRoad(from);
        const gb = target.node || nearestRoad([tx, ty]);
        const nodePath = bfsRoute(ga, gb).map((k) => RN[k]);
        const pts = [[...from], ...nodePath, [tx, ty]];
        const clean = pts.filter((p, i) => i === 0 || dist(p, pts[i - 1]) > 6);
        if (instant) {
          setWalkerPos(id, tx, ty, gb);
          setFacing(id, target.face || 'front');
          return;
        }
        let seg = 0;
        w.el.classList.remove('talking');
        w.el.classList.add('moving');
        const walkSeg = () => {
          if (seg >= clean.length - 1) {
            w.el.classList.remove('moving');
            setWalkerPos(id, tx, ty, gb);
            setFacing(id, target.face || 'front');
            return;
          }
          const [x1, y1] = clean[seg], [x2, y2] = clean[seg + 1];
          if (Math.abs(x2 - x1) > 2) setFacing(id, x2 < x1 ? 'left' : 'right');
          const d2 = Math.hypot(x2 - x1, y2 - y1);
          const dur = Math.min(760, Math.max(220, d2 * 0.86));
          w.el.style.transitionDuration = `${dur}ms`;
          setWalkerPos(id, x2, y2, seg >= clean.length - 2 ? gb : nearestRoad([x2, y2]));
          seg++;
          w.moveTimer = setTimeout(walkSeg, dur + 30);
        };
        walkSeg();
      }

      function setWalkerPos(id, x, y, node = null) {
        const w = walkers[id];
        if (!w) return;
        w.el.style.left = `${x}px`;
        w.el.style.top = `${y}px`;
        w.el.style.zIndex = Math.round(y);
        if (node) w.node = node;
      }

      let bubbleTimer = null;
      function showBubble(id, text) {
        const w = walkers[id];
        if (!w) return;
        Object.values(walkers).forEach((x) => x.bubble.classList.remove('show'));
        w.bubble.textContent = text.length > 22 ? text.slice(0, 22) + '…' : text;
        w.bubble.classList.add('show');
        clearTimeout(bubbleTimer);
        bubbleTimer = setTimeout(() => w.bubble.classList.remove('show'), 6500);
      }

      /* B 小人头顶状态图标 */
      function popIcon(id, ch) {
        const w = walkers[id];
        if (!w) return;
        w.icon.textContent = ch;
        w.icon.classList.remove('pop');
        void w.icon.offsetWidth;
        w.icon.classList.add('pop');
        clearTimeout(w.iconTimer);
        w.iconTimer = setTimeout(() => w.icon.classList.remove('pop'), 2600);
      }

      /* ---------- 命签筒挂件：抽过的签在这里取用（点开 → 递出） ---------- */
      const tubeBtn = root.querySelector('#sim-tube-btn');
      if (tubeBtn) {
        tubeBtn.addEventListener('click', () => root.querySelector('#sim-tube').classList.toggle('open'));
        mountSimTube(root, popIcon);
      }

      let cameraFocus = {x:805,y:420};
      function camTo(x, y) {
        cameraFocus = {x,y};
        const {scale,tx,ty} = mapCamera(stage.clientWidth,stage.clientHeight,x,y);
        world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      }

      const mapResize = new ResizeObserver(() => {
        world.classList.add('no-anim');
        camTo(cameraFocus.x, cameraFocus.y);
        void world.offsetWidth;
        world.classList.remove('no-anim');
      });
      mapResize.observe(stage);
      const position = (s, instant = false) => {
        const visiting = SLOTS.includes(s.phase);
        clearTimeout(bubbleTimer);
        Object.values(walkers).forEach(w => w.bubble.classList.remove('show'));
        peopleBox.querySelector('.rail-title').textContent = visiting ? '小镇居民 · 点人物走访，点自己翻线索簿' : '听证在场人 · 点人物回看记录，点自己翻线索簿';
        const place = EXPLORE_PLACES.find(p => p.id === s.place);
        const door = simDoor(visiting ? place.id : 'citang');
        root.querySelector('#hud-phase').textContent = PHASES[s.phase];
        root.querySelector('#hud-place').textContent = visiting ? place.name : s.phase === 'hearing' ? '' : '祠堂';
        camTo(door.x, door.y - 30);
        routeTo('you', roadTarget(door.x - 48, door.y + 45, door.node, 'right'), instant || matchMedia('(prefers-reduced-motion: reduce)').matches);
        if (visiting) {
          for (const p of EXPLORE_PLACES) {
            const home = simDoor(p.id);
            p.people.forEach((id, i) => routeTo(id, roadTarget(home.x + 10 + i*55, home.y, home.node, 'left'), true));
          }
        } else {
          ['chen','bai','gu','su','luo'].forEach((id,i) => routeTo(id, roadTarget(door.x + (i-2)*65, door.y - 23, door.node), true));
        }
      };
      position(d.choiceStory.exploration, true);
      explorationUI = mountExploration({
        root, nameOf, residents, newDay, learn, initialPerson:person, getDay:() => d,
        onChange(s) {
          const prev = d.choiceStory.exploration;
          d = state.data = buildChoiceDay(state.storyBase, s);
          if (s.phase !== prev.phase || s.place !== prev.place) position(s);
          if (s.phase === 'morning') state.result = null;
          refreshTrust(s); persist(); refreshBadges();
        },
        onReply(id, reply) { showBubble(id, reply); popIcon(id, '记'); },
      });
      for (const [id, w] of Object.entries(walkers)) w.el.addEventListener('click', () => explorationUI.openPerson(id));
      state.cleanup = () => {
        clearTimeout(bubbleTimer);
        Object.values(walkers).forEach(w => { clearTimeout(w.moveTimer); clearTimeout(w.iconTimer); });
        explorationUI.destroy(); mapResize.disconnect();
      };
    },
  };
}

/* ================= 今日成果 ================= */
export function viewResult() {
  const d = state.data;
  if (!d.choiceStory?.outcome) return {
    html:`<div class="page-head"><h1>你的一天还在继续</h1></div><section class="story-result-pending"><h2>参加三轮听证，再读今天的镇报</h2><p>去镇上走访、整理线索。听证结束后，公开发言会写进镇报。</p><a class="btn btn-primary" href="#/sim">继续我的故事</a></section>`,
  };
  const tabs = [
    ['paper', '今日镇报'], ['diary', '居民日记'], ['xhs', '小红书图文'], ['video', '短视频脚本'], ['quote', '名场面金句'],
  ];
  const cur = state.result = state.result || { tab: 'paper', diaryId: 'chen', compare: false, compareId: 'gu' };

  const paperHTML = () => {
    const np = d.townPaper;
    // 正文自动识别换行分段（仅展示层排版，内容全部来自后端动态文本）
    const paras = (t) => esc(t).split(/\n+/).filter((s) => s.trim()).map((s) => `<p>${s}</p>`).join('');
    return `<div class="newspaper">
      <div class="np-mast">
        <div class="np-mast-tag">豫 章 酒 镇 · 今 日 镇 报</div>
        <h2>酒镇日报</h2>
        <div class="np-issue">${esc(np.issue)}</div>
      </div>
      <div class="np-rule"><i></i><span>◆</span><i></i></div>
      ${np.imageUrl ? `<div class="np-photo"><img src="${esc(np.imageUrl)}" alt="今日配图" onerror="this.parentElement.style.display='none'" /></div>` : ''}
      <div class="np-headline">${esc(np.headline)}</div>
      <div class="np-sub">${esc(np.sub)}</div>
      <div class="np-cols">${np.cols.map((c) => `<div class="np-col"><h4>${esc(c.title)}</h4>${paras(c.body)}</div>`).join('')}</div>
      <div class="np-note"><a href="#/learn">米酒学堂</a> · <b>编者按</b>　${esc(np.editorNote.replace(/^编者按[：:]/, ''))}</div>
      <div class="np-tomorrow">明日看点 → ${esc(np.tomorrow.replace(/^明日看点[：:]?/, ''))}</div>
    </div>`;
  };

  /* E 日记：按人设载体渲染（手记/手机/账本/实验记录/作业本/留言卡） */
  const diaryHTML = (id) => {
    const dr = d.diaries.find((x) => x.residentId === id);
    if (!dr) return '';
    const head = `<div class="diary-head"><h3>${esc(dr.title)}</h3><div class="style-note">${esc(dr.styleNote)}</div></div>`;
    const fmt = dr.format || 'shouji';

    if (fmt === 'zhangben') {
      const rows = dr.entries.map((e) => `
        <div class="zb-row">
          <span class="zb-type ${e.type === '支' ? 'is-out' : 'is-in'}">${esc(e.type)}</span>
          <span class="zb-item">${esc(e.item)}</span>
          <span class="zb-amount">${esc(e.amount)}</span>
          <span class="zb-note">${esc(e.note)}</span>
        </div>`).join('');
      return `<div class="diary-paper f-zhangben">${head}
        <div class="zb-table">
          <div class="zb-row zb-head-row"><span>借/贷</span><span>事项</span><span>金额</span><span>备注（人情栏）</span></div>
          ${rows}
          <div class="zb-row zb-sum"><span colspan="4">今日净余：无价（全镇的碰碗声 41 声，已入「人情」栏）</span></div>
        </div></div>`;
    }
    if (fmt === 'lab') {
      return `<div class="diary-paper f-lab">${head}
        <div class="lab-list">${dr.entries.map((e) => `
          <div class="lab-row"><span class="lab-time">${esc(e.time)}</span><p>${esc(e.text)}</p></div>`).join('')}
        </div>
        <div class="lab-foot">—— 记录人：顾一夜 · 本记录未提交</div></div>`;
    }
    if (fmt === 'screen') {
      return `<div class="diary-paper f-screen">${head}
        <div class="scr-list">${dr.entries.map((e, i) => `
          <div class="scr-item"><span class="scr-dot">●</span><p>${esc(e)}</p><span class="scr-t">23:0${i + 1}</span></div>`).join('')}
        </div>
        <div class="scr-foot">📱 备忘录 · 酒镇小满 · 4 条</div></div>`;
    }
    if (fmt === 'card') {
      return `<div class="diary-paper f-card">${head}
        <div class="card-stamp">一盏灯 · 谷雨</div>
        ${dr.entries.map((e) => `<p class="card-line">${esc(e)}</p>`).join('')}
        <div class="card-sign">房客亲笔</div></div>`;
    }
    // shouji / zuoye：文本条目（zuoye 支持 ~~内容~~ 划掉标记）
    return `<div class="diary-paper f-${esc(fmt)}">${head}${dr.entries.map((e) => {
      const html = esc(String(e)).replace(/~~(.+?)~~/g, '<del>$1</del>');
      return `<p>${html}</p>`;
    }).join('')}</div>`;
  };

  const diaryPanel = () => {
    const items = d.diaries.map((x) => {
      const r = d.residents.find((y) => y.id === x.residentId);
      return { r, x };
    });
    const sel = cur.diaryId;
    const secondSel = cur.compareId;
    return `<div class="diary-layout">
      <div class="diary-nav">
        ${items.map(({ r, x }) => `<div class="d-item ${x.residentId === sel ? 'on' : ''}" data-diary="${x.residentId}">${avatarBox(r)}<b>${esc(r.name)}</b></div>`).join('')}
        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--ink-soft);padding:6px 4px;cursor:pointer">
          <input type="checkbox" id="cb-compare" ${cur.compare ? 'checked' : ''} /> 对照视角（看立场差异）
        </label>
        ${cur.compare ? `<select id="sel-compare" style="font-family:var(--serif);padding:7px 9px;border-radius:8px;border:1.5px solid var(--line);background:#fff">
          ${items.filter(i => i.x.residentId !== sel).map(({ r, x }) => `<option value="${x.residentId}" ${x.residentId === secondSel ? 'selected' : ''}>对照：${esc(r.name)}</option>`).join('')}
        </select>` : ''}
      </div>
      <div>${cur.compare
        ? `<div class="compare-grid">${diaryHTML(sel)}${diaryHTML(secondSel)}</div>`
        : diaryHTML(sel)}
      </div>
    </div>`;
  };

  const xhsPanel = () => {
    const x = d.social.xiaohongshu;
    return `<div class="xhs-wrap"><div class="phone">
      <div class="p-status"><span>9:41</span><span>酒镇 · 谷雨</span><span>100%</span></div>
      <div class="p-appbar"><span class="back">‹</span><b>小红书</b><span style="margin-left:auto;font-size:11px;color:#9b8b86">AIGC 辅助生成</span></div>
      <div class="p-body">
        <div class="p-user"><span class="u-avatar">镇</span><div><b>酒镇小满</b><div class="u-sub">今天 23:47 · 来自酒镇老街</div></div></div>
        <div class="p-title">${esc(x.title)}</div>
        <div class="p-img">${imgOr('assets/img/xhs-hero.png', 'xhs-img', '酒镇 · 谷雨')}<span style="position:absolute">酒镇 · 谷雨</span></div>
        <div class="p-text">${esc(x.body)}</div>
        <div class="p-counts"><span>❤ 10.2 万</span><span>⭐ 8,431</span><span>💬 3,209</span></div>
      </div>
      <div class="p-comments"><h5>热评</h5>
        ${x.comments.map((c) => `<div class="cmt"><span class="c-avatar">${esc(c.user.slice(0, 1))}</span><div class="c-body"><b>${esc(c.user)}</b>${esc(c.text)}</div></div>`).join('')}
      </div>
    </div></div>`;
  };

  const videoPanel = () => {
    const v = d.social.video;
    return `<div class="video-script">
      <h3>${esc(v.title)}</h3>
      <div class="hook">开头钩子：${esc(v.hook)}</div>
      ${v.shots.map((s) => `<div class="shot">
        <div class="s-t">${esc(s.t)}</div>
        <div class="s-v">画面：${esc(s.visual)}</div>
        <div class="s-vo">旁白：${esc(s.vo || '—')}${s.line ? `<span class="line">台词：${esc(s.line)}</span>` : ''}</div>
      </div>`).join('')}
      <div class="endcard">${esc(v.endCard)}</div>
    </div>`;
  };

  const quotePanel = () => d.social.moments.map((m, i) => {
    const r = d.residents.find((x) => x.id === m.who);
    return `<div class="qcard"><span class="q-mark">“</span>
      <div class="q-text">${esc(m.text)}</div>
      <div class="q-who"><span>${esc(r?.name || m.who)}</span><button class="q-copy" data-quote="${esc(m.text)}">复制</button></div>
      <div class="q-scene">◈ ${esc(m.scene)}</div>
    </div>`;
  }).join('');

  const panels = { paper: paperHTML, diary: diaryPanel, xhs: xhsPanel, video: videoPanel, quote: quotePanel };

  return {
    html: `
    <div class="page-head"><h1>今日成果</h1><span class="sub">祠堂听证特刊　·　公开纪要与私人手记</span></div>
    <div class="tabs"><a class="tab" href="#/sim">回看听证</a>${tabs.map(([id, label]) => `<button class="tab ${cur.tab === id ? 'on' : ''}" data-tab="${id}">${label}</button>`).join('')}</div>
    <div id="panel"></div>`,
    mount(root) {
      const panel = root.querySelector('#panel');
      const renderPanel = () => {
        panel.innerHTML = panels[cur.tab]();
        if (cur.tab === 'diary') {
          panel.querySelectorAll('.d-item').forEach((it) => it.addEventListener('click', () => {
            cur.diaryId = it.dataset.diary; renderPanel();
          }));
          const cb = panel.querySelector('#cb-compare');
          cb?.addEventListener('change', () => { cur.compare = cb.checked; renderPanel(); });
          panel.querySelector('#sel-compare')?.addEventListener('change', (e) => { cur.compareId = e.target.value; renderPanel(); });
        }
        if (cur.tab === 'quote') {
          panel.querySelectorAll('.q-copy').forEach((b) => b.addEventListener('click', async () => {
            try { await navigator.clipboard.writeText(`「${b.dataset.quote}」—— 酒镇·今日名场面`); toast('金句已复制，去发朋友圈吧'); }
            catch { toast(b.dataset.quote); }
          }));
        }
      };
      root.querySelectorAll('button.tab').forEach((t) => t.addEventListener('click', () => {
        cur.tab = t.dataset.tab;
        root.querySelectorAll('button.tab').forEach((x) => x.classList.toggle('on', x === t));
        renderPanel();
      }));
      renderPanel();
    },
  };
}

/* ================= demo2 · 命签页（每日一抽 + 递签） ================= */
const TIER_UI = {
  common: { label: '常签', cls: 't-common' },
  rare: { label: '稀签', cls: 't-rare' },
  destiny: { label: '命定签', cls: 't-destiny' },
};
const CAT_NAME = { sky: '天象', proverb: '老话', wine: '酒事', pheno: '物候', item: '物件' };

export function viewSigns() {
  return {
    html: `
    <div class="page-head"><h1>命签</h1><span class="sub">每天一张 · 攒着也行 · 递出去才是选择</span></div>
    <div class="signs-wrap">
      <div class="gen-stage" id="sign-stage"><span class="lantern">筊</span><h3>正在取签筒…</h3></div>
    </div>`,
    async mount(root) {
      const uid = await ensureGame();
      const stage = root.querySelector('#sign-stage');
      // 命签定义入缓存（一次拉全池）
      const poolResp = await gameSignPool();
      if (poolResp?.pool) for (const s of poolResp.pool) SIGN_CACHE[s.id] = s;
      let gs = await gameState(uid);
      if (!gs) { stage.innerHTML = '<h3>签筒暂时取不到，稍后再来。</h3>'; return; }
      let st = gs.state;

      const signCard = (sign, { big = false, mini = false, day = null, deliveredDay = null } = {}) => {
        const t = TIER_UI[sign.tier] || TIER_UI.common;
        return `
        <div class="sign-card ${t.cls} ${big ? 'big' : ''} ${mini ? 'mini' : ''}">
          <span class="sign-tier">${t.label}</span>
          <span class="sign-cat">${CAT_NAME[sign.cat] || '命签'}</span>
          <h3 class="sign-name">${esc(sign.name)}</h3>
          <p class="sign-desc">${esc(sign.desc)}</p>
          <p class="sign-hook">${esc(sign.hook)}</p>
          ${day != null ? `<span class="sign-day">第 ${day} 天抽得${deliveredDay ? ` · 第 ${deliveredDay} 天已递出` : ''}</span>` : ''}
        </div>`;
      };

      const render = () => {
        const todayDrawn = st.drawn.find((d) => d.day === st.gameDay);
        const canDraw = !todayDrawn;
        const todaySign = todayDrawn ? signByIdCached(todayDrawn.signId) : null;
        const inventory = st.drawn.filter((d) => !d.deliveredDay && d.day !== st.gameDay);
        const collapsed = todayDrawn && tubeHiddenSignId === todayDrawn.signId;
        stage.className = 'gen-stage signs-panel';
        stage.innerHTML = `
          ${st.catchupLog?.length && st.lastSync?.advanced ? `
          <div class="catchup-banner">
            <b>🌙 你离开的 ${st.lastSync.advanced} 天，镇子照常运转——</b>
            ${st.catchupLog.map((l) => `<span class="catchup-line">第 ${l.day} 天：〈${esc(l.event)}〉${l.signEcho ? ` · 「${esc(l.signEcho)}」在你不在时被消化了` : ''}</span>`).join('')}
            <span class="sign-note">TA 的日记都写好了，去「日记」页翻。</span>
          </div>` : ''}
          <div class="signs-layout">
            <section class="sign-main">
              <div class="signs-head">
                <h3>第 ${st.gameDay} 天</h3>
                <span class="sub">${esc(st.characterName)} · 心事 ${st.openConfusions} 件未解 · 已递签 ${st.deliveredCount} 张</span>
              </div>
              <div class="tube-zone">
                <div class="tube-visual" id="tube-visual">
                  <i class="tube-stick s1"></i><i class="tube-stick s2"></i><i class="tube-stick s3"></i><i class="tube-stick s4"></i><i class="tube-stick s5"></i>
                  <div class="tube-body"><span>签</span><span>筒</span></div>
                </div>
                ${canDraw
                  ? `<p class="tube-tip">签筒在灶王爷旁边。摇一摇，今天只出一张。</p>
                     <button class="btn btn-primary" id="btn-draw">摇签 · 抽今日命签</button>`
                  : st.deliveredToday
                    ? `<p class="tube-tip">今日签已递出——这张的记录收在下方「抽签记录」里。</p>`
                    : collapsed
                      ? `<button class="today-strip" id="today-strip">「${esc(todaySign.name)}」已收进签筒 · ${(TIER_UI[todaySign.tier] || TIER_UI.common).label} · 待递 · 点开再看</button>`
                      : `<p class="tube-tip">今天这张已经抽过了——</p>`}
              </div>
              ${!canDraw && !collapsed && !st.deliveredToday ? `
              <div class="today-zone">
                ${signCard(todaySign, { big: true, day: st.gameDay })}
                <div class="today-actions">
                  <button class="btn btn-primary" id="btn-deliver">递给 ${esc(st.characterName)}</button>
                  <button class="btn" id="btn-tube">收入签筒</button>
                </div>
                <p class="sign-note">递签只是提醒：TA 可能揣着，可能用上，也可能左耳进右耳出。每日限递一张。<br>收进签筒的签，随时可在「一日模拟」页取用。</p>
              </div>` : ''}
            </section>
            <aside class="sign-side">
              <div class="signs-head"><h4>签匣 · 攒着 ${inventory.length} 张</h4></div>
              ${inventory.length
                ? `<div class="sign-inv compact">${inventory.map((d) => `<div class="sign-inv-item" data-sign="${esc(d.signId)}">${signCard(signByIdCached(d.signId), { mini: true, day: d.day })}</div>`).join('')}</div>
                   <p class="sign-note">点任意一张，今天递出（同样限一张）。</p>`
                : `<p class="sign-note">空。抽到的签不递，就攒在这里。</p>`}
              <div class="signs-head"><h4>抽签记录 · ${st.drawn.length} 张（含已递出）</h4></div>
              <div class="sign-inv compact">${[...st.drawn].reverse().map((d) => `<div class="sign-inv-item">${signCard(signByIdCached(d.signId), { mini: true, day: d.day, deliveredDay: d.deliveredDay })}</div>`).join('') || '<p class="sign-note">还没有抽过签。</p>'}</div>
              ${st.gameDay > 1 || st.diaryDays.length ? `
              <div class="sign-night">
                <button class="btn" id="btn-night">入夜 · 结束第 ${st.gameDay} 天</button>
                <p class="sign-note">入夜后：TA 写日记、心事发酵、签有回响——第二天开始。</p>
              </div>` : ''}
            </aside>
          </div>`;
      };

      const wire = () => {
        const bDraw = stage.querySelector('#btn-draw');
        if (bDraw) bDraw.addEventListener('click', async () => {
          bDraw.disabled = true; bDraw.textContent = '摇签筒…';
          const tv = stage.querySelector('#tube-visual');
          if (tv) tv.classList.add('shaking');
          const r = await gameDraw(uid);
          if (r?.sign) {
            st = r.state;
            tubeHiddenSignId = null;
            toast(`抽得「${r.sign.name}」· ${(TIER_UI[r.sign.tier] || TIER_UI.common).label}`);
            render(); wire();
            const card = stage.querySelector('.sign-card');
            if (card) { card.classList.add('drawn'); setTimeout(() => card.classList.remove('drawn'), 900); }
          } else {
            if (tv) tv.classList.remove('shaking');
            bDraw.disabled = false; bDraw.textContent = '再试一次';
          }
        });
        const bDeliver = stage.querySelector('#btn-deliver');
        if (bDeliver) bDeliver.addEventListener('click', async () => {
          const todayDrawn = st.drawn.find((d) => d.day === st.gameDay);
          if (!todayDrawn) return;
          bDeliver.disabled = true; bDeliver.textContent = '递出去…';
          const r = await gameDeliver(uid, todayDrawn.signId);
          if (r?.error) { toast(r.error); bDeliver.disabled = false; bDeliver.textContent = '递签'; return; }
          st = r.state;
          toast('递出去了。接不接、怎么接——是 TA 的事。');
          render(); wire();
        });
        const bTube = stage.querySelector('#btn-tube');
        if (bTube) bTube.addEventListener('click', () => {
          const todayDrawn = st.drawn.find((d) => d.day === st.gameDay);
          if (todayDrawn) tubeHiddenSignId = todayDrawn.signId;
          toast('收进签筒了。去「一日模拟」页也能取用。');
          render(); wire();
        });
        const strip = stage.querySelector('#today-strip');
        if (strip) strip.addEventListener('click', () => { tubeHiddenSignId = null; render(); wire(); });
        stage.querySelectorAll('.sign-inv-item[data-sign]').forEach((el) => {
          el.addEventListener('click', async () => {
            if (st.deliveredToday) { toast('今天已经递过一张了。'); return; }
            const r = await gameDeliver(uid, el.dataset.sign);
            if (r?.error) { toast(r.error); return; }
            st = r.state;
            toast('从签匣里递出去了。明晚日记见分晓。');
            render(); wire();
          });
        });
        const bNight = stage.querySelector('#btn-night');
        if (bNight) bNight.addEventListener('click', async () => {
          bNight.disabled = true; bNight.textContent = '夜色落下来…';
          const r = await gameAdvance(uid);
          if (r?.ok) {
            st = r.state;
            const ln = r.lastNight || {};
            toast(ln.signEcho ? '夜里，TA 把那张签想了一遍。' : '夜里安静，日记写好了。');
            render(); wire();
          } else { bNight.disabled = false; bNight.textContent = '入夜'; }
        });
      };

      render(); wire();
    },
  };
}

// 「收入签筒」后收起今日大卡的标记（按 signId 记，换天自动失效）
let tubeHiddenSignId = null;

// 前端命签缓存：由 /api/game/sign-pool 回填
const SIGN_CACHE = {};
function signByIdCached(id) {
  return SIGN_CACHE[id] || { id, name: id, cat: 'sky', tier: 'common', desc: '', hook: '' };
}

/* ---------- 一日模拟页 · 签筒挂件（抽过的签在此取用：点开 → 递出） ---------- */
async function mountSimTube(rootEl, popIconFn) {
  const box = rootEl.querySelector('#sim-tube');
  if (!box) return;
  const panel = box.querySelector('#sim-tube-panel');
  const badge = box.querySelector('.stb-badge');
  try {
    const uid = await ensureGame();
    const gs = await gameState(uid);
    if (!gs) { panel.innerHTML = '<p class="sign-note">签筒暂时取不到。</p>'; return; }
    const st = gs.state;
    const todayDrawn = st.drawn.find((d) => d.day === st.gameDay);
    const todaySign = todayDrawn ? signByIdCached(todayDrawn.signId) : null;
    const inventory = st.drawn.filter((d) => !d.deliveredDay && d.day !== st.gameDay);
    const usable = inventory.length + (todayDrawn && !st.deliveredToday ? 1 : 0);
    if (badge) { badge.textContent = usable; badge.style.display = usable ? '' : 'none'; }
    const mini = (s, foot = '') => `
      <div class="sign-card mini ${s.tier === 'destiny' ? 't-destiny' : s.tier === 'rare' ? 't-rare' : ''}">
        <span class="sign-tier">${(TIER_UI[s.tier] || TIER_UI.common).label}</span>
        <span class="sign-cat">${CAT_NAME[s.cat] || '命签'}</span>
        <h4 class="sign-name">${esc(s.name)}</h4>
        <p class="sign-hook">${esc(s.hook)}</p>
        ${foot}
      </div>`;
    panel.innerHTML = `
      <div class="stp-head">签筒 · 第 ${st.gameDay} 天</div>
      ${todaySign && !st.deliveredToday
        ? `<div class="stp-sec">${mini(todaySign, '<span class="sign-day">今日 · 未递</span>')}</div>`
        : ''}
      ${!todaySign ? '<p class="sign-note">今天还没抽签。<a class="stp-link" href="#/signs">去命签页摇签 →</a></p>' : ''}
      ${inventory.length ? `
        <div class="stp-sec">${inventory.map((d) => `
          <div class="stp-item">${mini(signByIdCached(d.signId))}
            <button class="btn sm stp-deliver" data-sign="${esc(d.signId)}" ${st.deliveredToday ? 'disabled' : ''}>递出</button>
          </div>`).join('')}</div>`
        : (todaySign && !st.deliveredToday ? '<p class="sign-note">签匣是空的——攒一攒，想递的时候才有得选。</p>' : '')}
      ${usable && !st.deliveredToday ? '<p class="sign-note">递出去，签就成了 TA 心里的提醒——明晚日记见分晓。</p>' : ''}
      ${st.deliveredToday ? '<p class="sign-note">今天的签已经递出去了，让 TA 自己消化。</p>' : ''}
    `;
    panel.querySelectorAll('.stp-deliver').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = '递出…';
      const r = await gameDeliver(uid, b.dataset.sign);
      if (r?.error) { toast(r.error); b.disabled = false; b.textContent = '递出'; return; }
      toast('递出去了。镇上的日子会替 TA 接住它。');
      popIconFn?.('you', '💡');
      mountSimTube(rootEl, popIconFn); // 刷新徽标与面板
    }));
  } catch { /* 模拟页未开局等场景静默 */ }
}

/* ================= demo2 · 今日记录（受限视角） ================= */
export function viewRecords() {
  return {
    html: `
    <div class="page-head"><h1>今日记录</h1><span class="sub">你只看得见 TA 所见 · 所听 · 所说</span></div>
    <div class="gen-stage" id="rec-stage"><span class="lantern">见</span><h3>正在翻 TA 的记事本…</h3></div>`,
    async mount(root) {
      const uid = await ensureGame();
      const stage = root.querySelector('#rec-stage');
      const rec = await gameRecords(uid);
      if (!rec) { stage.innerHTML = '<h3>记录还没送来，稍后再翻。</h3>'; return; }
      // 命签定义回填缓存（供 sign 页兜底）
      stage.className = 'records-page';
      stage.innerHTML = `
        <div class="rec-head">
          <h3>第 ${rec.gameDay} 天 · <b>${esc(rec.characterName)}</b> 的记录</h3>
          <span class="sub">${esc(rec.digest)}</span>
        </div>
        <div class="rec-tabs">
          <button class="rec-tab active" data-tab="live">亲历 · ${rec.live.length}</button>
          <button class="rec-tab" data-tab="rumor">传闻 · ${rec.rumor.length}</button>
          <button class="rec-tab" data-tab="unseen">未见过 · ${rec.unseen}</button>
        </div>
        <div class="rec-body" id="rec-body"></div>`;
      const body = stage.querySelector('#rec-body');
      const d = state.data || await fetchReplay(); // residents/places 兜底（未进过其他页也可用）
      const renderTab = (tab) => {
        if (tab === 'live') {
          body.innerHTML = rec.live.length
            ? rec.live.map((s) => sceneHTML(s, d.residents, d.places)).join('')
            : '<p class="rec-empty">今天 TA 哪里都没去成——镇上很静。</p>';
        } else if (tab === 'rumor') {
          body.innerHTML = rec.rumor.length ? rec.rumor.map((r) => `
            <div class="rumor-card">
              <div class="rumor-meta">
                <span class="rumor-from">${esc(r.fromName)} 说</span>
                <span class="rumor-dist">转述风格：${esc(r.distortion)} · 可能失真</span>
              </div>
              <div class="rumor-text">${esc(r.text)}</div>
            </div>`).join('')
            : '<p class="rec-empty">今天没有风把话吹到 TA 耳朵里。</p>';
        } else {
          body.innerHTML = `
            <div class="rec-unseen">
              <h4>${rec.unseen} 场动静，发生在你不在场的地方</h4>
              <p>TA 没看见的，你也不会看见。镇报是唯一比 TA 知道得多的东西——但镇报是全镇的版本，不是 TA 的版本。</p>
              <p class="sign-note">对不上的地方，就是明天的故事。</p>
            </div>`;
        }
      };
      stage.querySelectorAll('.rec-tab').forEach((b) => b.addEventListener('click', () => {
        stage.querySelectorAll('.rec-tab').forEach((x) => x.classList.toggle('active', x === b));
        renderTab(b.dataset.tab);
      }));
      renderTab('live');
    },
  };
}

/* ================= demo2 · 夜间日记（全镇跨日连续 + 官方观测素材 + 关系暖度） ================= */
export function viewDiary() {
  return {
    html: `
    <div class="page-head"><h1>夜间日记</h1><span class="sub">每晚一篇 · 文风即人设 · 官方镇民的日记由观测人员挑去发社媒</span></div>
    <div class="gen-stage" id="dia-stage"><span class="lantern">记</span><h3>正在翻日记本…</h3></div>`,
    async mount(root) {
      const uid = await ensureGame();
      const stage = root.querySelector('#dia-stage');
      const relData = await gameRelations(uid);
      let cur = 'you';
      let residents = [];

      const chipBar = () => `
        <div class="chip-bar">
          ${residents.map((r) => `
            <button class="chip ${cur === r.id ? 'active' : ''}" data-rid="${esc(r.id)}">
              ${avatarBox(r, 'sm')}<span>${esc(r.name)}${r.id === 'you' ? '（你）' : ''}</span>
            </button>`).join('')}
        </div>`;

      const renderRelations = () => {
        if (!relData?.relations?.length) return '';
        const top = relData.relations.slice(0, 8);
        return `
        <div class="rel-panel">
          <div class="rel-panel-head">关系暖度网 <span class="rel-sub">第 ${relData.gameDay} 天 · 同场互动会积累，剧变会跳档</span></div>
          ${top.map((r) => {
            const pct = Math.round(((r.warmth + 100) / 200) * 100);
            return `
            <div class="rel-row">
              <div class="rel-pair"><b>${esc(r.aName)} ↔ ${esc(r.bName)}</b><span class="rel-level">${esc(r.level)}</span></div>
              <div class="warmth-track"><div class="warmth-fill ${r.warmth < 0 ? 'neg' : ''}" style="width:${pct}%"></div></div>
              <div class="rel-meta">${esc(r.base ? '底色：' + r.base + ' · ' : '')}暖度 ${r.warmth}${r.lastChange ? ` · ${esc(r.lastChange)}（第 ${r.lastChangeDay} 天）` : ''}</div>
            </div>`;
          }).join('')}
        </div>`;
      };

      const renderFlow = (gd) => `
        ${gd.openConfusions?.length ? `
        <div class="confusion-open">
          <h4>心里搁着的事 · ${gd.openConfusions.length}</h4>
          ${gd.openConfusions.map((c) => `
            <div class="confusion-item">
              <span class="conf-text">「${esc(c.text)}」</span>
              <span class="conf-meta">第 ${c.seededDay} 天起 · 已悬置 ${Math.max(0, gd.gameDay - 1 - c.seededDay)} 天 · 犹豫期最长 ${c.suspenseDays} 天</span>
            </div>`).join('')}
          <p class="sign-note">不一定非要解决。TA 也有权把一件事晾着。</p>
        </div>` : '<p class="sign-note" style="text-align:center">眼下心里没有搁着的事。</p>'}
        ${gd.shelvedConfusions?.length ? `
        <div class="confusion-open shelved">
          <h4>已搁置的事 · ${gd.shelvedConfusions.length}</h4>
          ${gd.shelvedConfusions.map((c) => `
            <div class="confusion-item">
              <span class="conf-text">「${esc(c.text)}」</span>
              <span class="conf-meta">第 ${c.seededDay} 天起 · 没有答案 · 不催，不问，也许哪天又想起</span>
            </div>`).join('')}
          <p class="sign-note">有些心事就是没有结果——搁下，也是一种结局。</p>
        </div>` : ''}
        ${gd.diaries.length ? gd.diaries.map((d) => `
          <div class="diary-sheet">
            <div class="diary-head">
              <span class="diary-day">第 ${d.day} 天之夜</span>
              <span class="diary-carrier">${esc(d.carrier)}</span>
            </div>
            <pre class="diary-text">${esc(d.text)}</pre>
            ${d.socialPost ? `
              <div class="social-post">
                <div class="sp-head"><b>📮 官方观测素材 · 可发社媒</b><span class="sp-copy">一键复制</span></div>
                <p class="sp-text">${esc(d.socialPost.text)}</p>
                <p class="sp-tags">${d.socialPost.hashtags.map((h) => esc(h)).join(' ')}</p>
                <span class="sp-note">${esc(d.socialPost.note)}</span>
              </div>` : ''}
            ${d.signEcho ? `
              <div class="diary-echo">⚡ 灵光 · 「${esc(d.signEcho.name)}」<br/>
                <span>这张签 TA 记住了——至于干不干、什么时候干，按 TA 自己的来。</span>
              </div>` : ''}
            ${d.confusion?.op === 'resolve' ? `
              <div class="diary-resolve ${d.confusion.path === 'sign' ? 'by-sign' : ''}">✿ 心事落幕（${d.confusion.path === 'sign' ? '你的签起作用了' : d.confusion.path === 'self' ? 'TA 自己想通了' : d.confusion.path === 'event' ? '被一件事撞开了' : '被人一句话点破了'}）</div>` : ''}
          </div>`).join('') : '<p class="rec-empty">TA 还没有日记。入夜后会写下第一篇。</p>'}`;

      async function load() {
        const gd = await gameDiaries(uid, cur);
        if (!gd) { stage.innerHTML = '<h3>日记本暂时翻不开。</h3>'; return; }
        residents = gd.residents || residents;
        stage.className = 'diary-page';
        stage.innerHTML = `
          ${chipBar()}
          <div id="dia-flow">${renderFlow(gd)}</div>
          ${renderRelations()}`;
        stage.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', async () => {
          if (c.dataset.rid === cur) return;
          cur = c.dataset.rid;
          stage.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x.dataset.rid === cur));
          const flow = stage.querySelector('#dia-flow');
          flow.innerHTML = '<p class="rec-empty">翻页中…</p>';
          const gd2 = await gameDiaries(uid, cur);
          flow.innerHTML = gd2 ? renderFlow(gd2) : '<p class="rec-empty">翻不开这一本。</p>';
        }));
        stage.querySelectorAll('.sp-copy').forEach((b) => b.addEventListener('click', () => {
          const text = b.closest('.social-post').querySelector('.sp-text').textContent
            + '\n' + b.closest('.social-post').querySelector('.sp-tags').textContent;
          navigator.clipboard?.writeText(text).then(() => toast('素材已复制，发布前记得人工校订'));
        }));
      }
      await load();
    },
  };
}

/* ================= demo2 · 镇报对照（客观事实 vs 角色视角） ================= */
const CMP_STATUS = {
  witnessed: { tag: '在场', cls: 'st-witnessed', note: 'TA 亲眼看见——细节和情绪，镇报不会写。' },
  heard: { tag: '听说', cls: 'st-heard', note: 'TA 听人转述——注意数字和语气，传闻会变形。' },
  unknown: { tag: '未知', cls: 'st-unknown', note: '这件事，TA 还不知道。镇报知道得比 TA 多。' },
};

export function viewCompare() {
  return {
    html: `
    <div class="page-head"><h1>镇报对照</h1><span class="sub">一份镇报 · 两种读法——客观是骨架，TA 的记录是血肉</span></div>
    <div class="gen-stage" id="cmp-stage"><span class="lantern">报</span><h3>正在取今日镇报…</h3></div>`,
    async mount(root) {
      const uid = await ensureGame();
      const stage = root.querySelector('#cmp-stage');
      const cmp = await gameCompare(uid);
      if (!cmp) { stage.innerHTML = '<h3>镇报还没印出来，稍后再来。</h3>'; return; }
      stage.className = 'cmp-page';
      stage.innerHTML = `
        <div class="rec-head">
          <h3>第 ${cmp.gameDay} 天 · <b>${esc(cmp.characterName)}</b> 的一天，两种版本</h3>
          <span class="sub">左栏是全镇的客观口径，右栏是 TA 的受限视角。对不上的地方，就是明天的故事。</span>
        </div>
        ${cmp.culture ? `<section class="home-learn-entry"><div><h2>${esc(cmp.culture.title)}</h2><p>${esc(cmp.culture.body)}</p><small>${esc(cmp.culture.scope)} · <a href="${esc(cmp.culture.source.url)}" target="_blank" rel="noopener noreferrer">资料出处 ↗</a></small></div><a class="learn-btn primary" href="#/learn">去学堂看看 →</a></section>` : ''}
        ${cmp.items.map((it) => {
          const st = CMP_STATUS[it.mine.type];
          return `
          <div class="cmp-item ${st.cls}">
            <div class="cmp-label">${esc(it.label)}</div>
            <div class="cmp-cols">
              <div class="cmp-official">
                <span class="cmp-src">📰 镇报 · 客观口径</span>
                <p>${esc(it.official)}</p>
              </div>
              <div class="cmp-mine">
                <span class="cmp-src">👁 ${esc(cmp.characterName)} · 受限视角</span>
                ${it.mine.type === 'unknown'
                  ? `<p class="cmp-unknown">（对这件事一无所知）</p>`
                  : `<p>${esc(it.mine.text)}</p>`}
                ${it.mine.type === 'heard' ? `<span class="cmp-meta">来源：${esc(it.mine.from)} · ${esc(it.mine.distortion)} · 数字可能已变形</span>` : ''}
                ${it.mine.type === 'witnessed' ? `<span class="cmp-meta">TA 在场，这是 TA 眼里的版本</span>` : ''}
              </div>
            </div>
            <div class="cmp-note"><span class="cmp-tag">${st.tag}</span>${st.note}</div>
          </div>`;
        }).join('')}
        ${cmp.private ? `
        <div class="cmp-private">
          <div class="cmp-label">📝 镇报不会写的事</div>
          <p>${esc(cmp.private.text)}</p>
          <span class="cmp-meta">${cmp.private.place ? esc(cmp.private.place) + ' · ' : ''}TA 的私房见闻——反向的信息差：TA 有的，镇报没有。</span>
        </div>` : ''}
        ${cmp.diary ? `
        <div class="cmp-diary">
          <div class="cmp-label">🌙 昨夜 · TA 的心里话</div>
          <p>${esc(cmp.diary.text)}</p>
          <span class="cmp-meta">${esc(cmp.diary.carrier)}${cmp.diary.signEcho ? ` · 心里搁着一句「${esc(cmp.diary.signEcho)}」` : ''}</span>
        </div>` : ''}
        <div class="cmp-share">
          <p>同一件事，镇报写事实，TA 记立场，传闻在变形式——<b>把这张对照卡转给朋友，问 TA：你信哪个版本？</b></p>
          <span class="cmp-meta">另有 ${cmp.unseen} 场动静，双方都没记载。</span>
        </div>`;
    },
  };
}
























