// 通用组件：伪3D卡牌 / 头像回退 / 场景渲染 / toast
import { toast } from './app.js';

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 头像：<img> 加载失败自动换成首字色块；有 avatarParams（工坊捏的形象）则直接渲染像素小人
export function avatarBox(r, cls = '') {
  const fbStyle = r.color ? `--cc:${esc(r.color)}` : '';
  if (r.avatarParams?.type === 'atlas' && r.avatarParams.image) {
    return `<span class="avatar-box ${cls} atlas-avatar-box"><img src="${esc(r.avatarParams.image)}" alt="${esc(r.name)}" /></span>`;
  }
  const px = r.avatarParams ? `<span class="px-avatar">${pixelWalkerSVG(r, r.avatarParams, 1.5)}</span>` : '';
  if (px) return `<span class="avatar-box ${cls}">${px}</span>`;
  return `<span class="avatar-box ${cls}">
    <img src="${esc(r.avatar || '')}" alt="${esc(r.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" />
    <span class="fb" style="${fbStyle};display:none">${esc((r.name || '?').slice(0, 1))}</span>
  </span>`;
}

// ---------- 像素小人（AI Town 风俯视 chibi） ----------
function darken(hex, f = 0.65) {
  const m = String(hex || '#8a3b2c').replace('#', '');
  const n = parseInt(m.length === 3 ? m.split('').map((c) => c + c).join('') : m, 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

// 像素小人 SVG：参数化（肤色/发型/服色/道具）—— 形象工坊捏的就是它
// params: { skin, hair(0-4), cloth, prop('none'|'lantern'|'jar'|'book'|'phone'|'abacus') , scale }
export function pixelWalkerSVG(r, params, scale = 1) {
  const p = params || r?.avatarParams || {};
  const cloth = p.cloth || (r && r.color) || '#8a3b2c';
  const clothDark = darken(cloth, 0.7);
  const hairBase = p.skin ? darken(cloth, 0.45) : darken(cloth, 0.45);
  const skin = p.skin || '#f2c9a0';
  const stroke = '#241d1a';
  const hairStyle = Number.isFinite(p.hair) ? p.hair : 0;
  const prop = p.prop || 'none';
  const W = 22 * scale, H = 36 * scale;

  // 发型（覆盖头顶的五种轮廓）
  const HAIRS = [
    /* 0 短发 */ `M3 9 q 0 -8 8 -8 q 8 0 8 8 l 0 3 l -3.5 0 l 0 -3 q -4.5 -3.5 -9 0 l 0 3 l -3.5 0 Z`,
    /* 1 丸子头 */ `M3 10 q 0 -9 8 -9 q 8 0 8 9 l 0 2 l -16 0 Z M11 -3 a 3.2 3.2 0 1 1 0 6.4 a 3.2 3.2 0 1 1 0 -6.4 Z`,
    /* 2 中分 */ `M3 10 q 0 -9 8 -9 q 8 0 8 9 l 0 3 q -1.5 -6 -7 -6.5 q -5.5 0.5 -7 6.5 Z`,
    /* 3 马尾 */ `M3 9 q 0 -8 8 -8 q 8 0 8 8 l 0 3 l -16 0 Z M20 6 q 4 4 2 10 l -3 -1 q 2 -4 1 -8 Z`,
    /* 4 毛寸 */ `M3 8 q 0 -7 8 -7 q 8 0 8 7 l 0 2.5 l -16 0 Z`,
  ];
  // 道具（挂在身侧的 IP 记忆点）
  const PROPS = {
    lantern: `<line x1="1.5" y1="26" x2="1.5" y2="29" stroke="${stroke}" stroke-width="1"/><rect x="-1.5" y="29" width="6" height="6" rx="1" fill="#b5813a" stroke="${stroke}" stroke-width="0.8"/><rect x="0.2" y="30" width="2.6" height="4" fill="#f5d98a"/>`,
    jar: `<ellipse cx="19.5" cy="32" rx="3" ry="2" fill="#a3805a" stroke="${stroke}" stroke-width="0.8"/><rect x="17.3" y="28.6" width="4.4" height="3.4" rx="1.2" fill="#b58a62" stroke="${stroke}" stroke-width="0.8"/>`,
    book: `<rect x="17.6" y="26" width="4.6" height="6" rx="0.8" fill="#e8dcc2" stroke="${stroke}" stroke-width="0.8"/><line x1="19.9" y1="26" x2="19.9" y2="32" stroke="${stroke}" stroke-width="0.7"/>`,
    phone: `<rect x="18" y="26.5" width="3.4" height="5.6" rx="0.8" fill="#2b2320"/><rect x="18.6" y="27.3" width="2.2" height="3.6" fill="#7ec8e3"/>`,
    abacus: `<rect x="16.8" y="27" width="5.4" height="5" rx="0.8" fill="#8a6a48" stroke="${stroke}" stroke-width="0.8"/><line x1="16.8" y1="29.5" x2="22.2" y2="29.5" stroke="${stroke}" stroke-width="0.6"/><circle cx="18" cy="28.3" r="0.7" fill="#e6cf9a"/><circle cx="21" cy="30.7" r="0.7" fill="#e6cf9a"/>`,
  };

  return `<svg viewBox="0 0 22 36" width="${W}" height="${H}" shape-rendering="crispEdges" aria-hidden="true">
    <ellipse cx="11" cy="34.5" rx="8" ry="2.5" fill="rgba(20,25,15,0.35)"/>
    <rect x="6" y="27" width="4" height="7" fill="${stroke}"/>
    <rect x="12" y="27" width="4" height="7" fill="${stroke}"/>
    <rect x="4" y="16" width="14" height="13" rx="3" fill="${cloth}" stroke="${stroke}" stroke-width="1.2"/>
    <rect x="4" y="21" width="14" height="2" fill="${clothDark}"/>
    <rect x="1.5" y="17" width="3.5" height="9" rx="1.5" fill="${clothDark}" stroke="${stroke}" stroke-width="1"/>
    <rect x="17" y="17" width="3.5" height="9" rx="1.5" fill="${clothDark}" stroke="${stroke}" stroke-width="1"/>
    <rect x="3" y="1" width="16" height="16" rx="6" fill="${skin}" stroke="${stroke}" stroke-width="1.2"/>
    <path d="${HAIRS[hairStyle] || HAIRS[0]}" fill="${hairBase}"/>
    <rect x="7" y="10.5" width="2" height="2.6" fill="${stroke}"/>
    <rect x="13" y="10.5" width="2" height="2.6" fill="${stroke}"/>
    <rect x="5" y="13.5" width="2.5" height="1.6" fill="#e8a087" opacity="0.8"/>
    <rect x="14.5" y="13.5" width="2.5" height="1.6" fill="#e8a087" opacity="0.8"/>
    ${PROPS[prop] || ''}
  </svg>`;
}

export function card3dHTML(r, { rarity = 'SSR', isYou = false, frontNote = '', residents = [] } = {}) {
  const nameOf = (id) => residents.find((x) => x.id === id)?.name || (id === 'town' ? '全镇' : id);
  const fbStyle = `--cc:${esc(r.color || '#8a3b2c')}`;
  return `
  <div class="p3d card-wrap">
    <div class="card3d" tabindex="0">
      ${isYou ? '<span class="you-badge">你 · 新居民</span>' : ''}
      <div class="cface front">
        <div class="glare"></div>
        <span class="rarity">${esc(rarity)}</span>
        ${r.avatarParams?.type === 'atlas' && r.avatarParams.image
          ? `<img class="art art-atlas" src="${esc(r.avatarParams.image)}" alt="${esc(r.name)}" />`
          : r.avatarParams
            ? `<div class="art art-px">${pixelWalkerSVG(r, r.avatarParams, 9)}</div>`
            : `<img class="art" src="${esc(r.avatar || '')}" alt="${esc(r.name)}"
                onerror="this.style.display='none';this.nextElementSibling.style.display='grid';" />
              <div class="art-fallback" style="${fbStyle};display:none">${esc((r.name || '?').slice(0, 1))}</div>`}        <div class="cname"><b>${esc(r.name)}</b><span style="font-size:11px;color:var(--ink-soft)">${esc(r.age ? r.age + ' 岁' : '')}</span></div>
        <div class="cjob">${esc(r.job || '')}${frontNote ? ' · ' + esc(frontNote) : ''}</div>
      </div>
      <div class="cface back">
        <div class="glare"></div>
        <h4>${esc(r.name)} · 角色内核</h4>
        <div class="kv"><b>目标</b>${esc(r.goal)}</div>
        <div class="kv"><b>缺陷</b>${esc(r.flaw)}</div>
        <div class="kv"><b>底线</b>${esc(r.bottom)}</div>
        <div class="kv"><b>秘密</b>${esc(r.secret)}</div>
        <div class="kv"><b>语言指纹</b>${esc(r.voice)}</div>
        ${(r.relations || []).map((x) => `<div class="kv"><b>↔ ${esc(nameOf(x.with))}</b>${esc(x.desc)}</div>`).join('')}
        <div class="foot">点击翻回正面</div>
      </div>
    </div>
  </div>`;
}

// 卡牌交互：鼠标透视 + 流光跟随 + 点击/回车翻面
export function wireCard3d(root) {
  root.querySelectorAll('.card3d').forEach((card) => {
    const wrap = card.parentElement;
    const setGlare = (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      card.style.setProperty('--gx', `${px * 100}%`);
      card.style.setProperty('--gy', `${py * 100}%`);
      if (!card.classList.contains('flipped')) {
        card.style.transform = `rotateY(${(px - 0.5) * 14}deg) rotateX(${(0.5 - py) * 10}deg)`;
      }
    };
    wrap.addEventListener('mousemove', setGlare);
    wrap.addEventListener('mouseleave', () => { if (!card.classList.contains('flipped')) card.style.transform = ''; });
    card.addEventListener('click', (e) => { e.stopPropagation(); card.style.transform = ''; card.classList.toggle('flipped'); });
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.classList.toggle('flipped'); } });
  });
}

// 场景 → HTML（按类型分样式：天道/行动对白/关系/状态/悬念）
export function sceneHTML(scene, residents, places) {
  const byId = Object.fromEntries(residents.map((r) => [r.id, r]));
  const placeName = places && scene.place ? places[scene.place]?.name || scene.place : '';
  const who = scene.who ? byId[scene.who] : null;

  const typeCls = `t-${scene.type}`;
  const typeTag = {
    event: '<span class="tag tag-heaven">天道</span>',
    relation: '<span class="tag tag-relation">关系变化</span>',
    status: '<span class="tag tag-status">状态变化</span>',
    cliff: '<span class="tag tag-heaven" style="background:var(--red)">第二天悬念</span>',
  }[scene.type] || '';
  const whoChip = who
    ? `<span class="who-chip">${avatarBox(who)}<b>${esc(who.name)}</b>${who.id === 'you' ? '<span class="tag tag-you">你</span>' : ''}</span>`
    : '';

  const linesHTML = (scene.lines || [])
    .map((l) => {
      const spk = byId[l.who] || { name: l.who, color: '#6b5b95' };
      const youCls = spk.id === 'you' || l.who === 'you' ? ' you' : '';
      return `<div class="bubble${youCls}">
        ${avatarBox(spk)}
        <div><div class="b-name">${esc(spk.name)}${spk.id === 'you' ? '（你）' : ''}</div><div class="b-body">${esc(l.line)}</div></div>
      </div>`;
    })
    .join('');

  const changesHTML = (scene.changes || [])
    .map((c) => {
      if (c.kind === 'relation') {
        const w1 = byId[c.who] || { name: c.who };
        const w2 = byId[c.target] || { name: c.target === 'town' ? '全镇' : c.target };
        return `<div class="change-item"><b>${esc(w1.name)} ↔ ${esc(w2.name)}</b><br/>
          ${esc(c.from || '')}<span class="arrow">→</span>${esc(c.to || '')}<br/>${esc(c.text || '')}</div>`;
      }
      const w1 = byId[c.who] || { name: c.who === 'town' ? '全镇' : c.who };
      return `<div class="change-item"><b>${esc(w1.name)} · 状态</b><br/>${esc(c.text || '')}</div>`;
    })
    .join('');

  return `
  <div class="scene ${typeCls}" data-scene="${esc(scene.id)}">
    <div class="s-meta">
      ${typeTag}${whoChip}
      ${placeName ? `<span class="s-place">${esc(placeName)}</span>` : ''}
      ${scene.title ? `<span class="s-title">${esc(scene.title)}</span>` : ''}
      ${scene.mood ? `<span class="s-mood">◈ ${esc(scene.mood)}</span>` : ''}
    </div>
    ${scene.text ? `<div class="s-text">${esc(scene.text)}</div>` : ''}
    ${linesHTML ? `<div class="bubbles">${linesHTML}</div>` : ''}
    ${changesHTML ? `<div class="change-list">${changesHTML}</div>` : ''}
    ${scene.type === 'cliff' && scene.hint ? `<div class="hint">→ ${esc(scene.hint)}</div>` : ''}
  </div>`;
}

// 居民侧栏（紧凑条目 + 点开大卡弹窗）
export function railHTML(residents) {
  const you = residents.find((r) => r.id === 'you');
  const others = residents.filter((r) => r.id !== 'you');
  const item = (r) => `
    <div class="rail-item" data-resident="${esc(r.id)}">
      ${avatarBox(r, 'lg')}
      <div class="ri-main">
        <b>${esc(r.name)}${r.id === 'you' ? ' <span class="tag tag-you">你</span>' : ''}</b>
        <span>${esc(r.job || '')}</span>
        <span class="ri-goal">${esc(r.goal || '')}</span>
      </div>
      <span class="ri-more">卡</span>
    </div>`;
  return `
    ${you ? item(you) : ''}
    ${others.map(item).join('')}`;
}

export function modalHTML(r, residents = []) {
  return `
  <div class="modal-veil" id="card-modal">
    <div class="modal-body">
      <div class="modal-card-zone">${card3dHTML(r, { isYou: r.id === 'you', rarity: r.id === 'you' ? 'UR · 新居民' : 'SSR · 镇民', residents })}</div>
      <button class="btn btn-ghost sm modal-close">关闭</button>
    </div>
  </div>`;
}

export function openCardModal(r, mountRoot = document.body, residents = []) {
  const existed = document.getElementById('card-modal');
  if (existed) existed.remove();
  mountRoot.insertAdjacentHTML('beforeend', modalHTML(r, residents));
  const veil = document.getElementById('card-modal');
  wireCard3d(veil);
  veil.addEventListener('click', (e) => {
    if (e.target === veil || e.target.closest('.modal-close')) veil.remove();
  });
}


