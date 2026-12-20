"""Export original artwork with a searchable usage index and source references."""
from collections import Counter
from datetime import datetime, timezone, timedelta
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import shutil
from string import Template
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
STAMP = datetime.now(timezone(timedelta(hours=8))).strftime('%Y%m%d')
OUT = ROOT.parent / f'豫章酒镇-美术素材包-{STAMP}'
ARCHIVE = OUT.with_suffix('.zip')
ASSETS = sorted(p for p in (ROOT / 'public/assets').rglob('*') if p.is_file())
REFERENCES = [
    'public/js/views.js', 'public/js/components.js', 'public/js/learning.js',
    'public/js/learning-core.js', 'public/js/knowledge.js', 'public/js/app.js',
    'public/css/style.css', 'public/css/learning.css',
    'public/login.html', 'public/vote.html', 'server.js',
    'demo/replay.json', 'engine/engine.js',
    'tools/extract_sim_assets.py', 'tools/extract_combos.py',
]
TEXT = {p: (ROOT / p).read_text(encoding='utf-8').splitlines() for p in REFERENCES}


def ref(path, needle):
    for i, line in enumerate(TEXT[path], 1):
        if needle in line:
            return {'file': path, 'line': i}
    raise ValueError(f'Missing source reference: {path}: {needle}')


VIEWS = 'public/js/views.js'
COMP = 'public/js/components.js'
STYLE = 'public/css/style.css'
CHARACTERS = {
    'chen': ('陈守酿', 'chen-shoujiao-clean', '陈守窖'),
    'su': ('苏小满', 'su-xiaoman-clean', '苏小满'),
    'luo': ('罗三两', 'luo-sanliang-clean', '罗三两'),
    'gu': ('顾一夜', 'gu-yiye-clean', '顾一页'),
    'bai': ('白露', 'bai-lu-clean', '白露'),
    'you': ('沈来客／玩家默认形象', 'shen-laike-clean', '沈来客'),
}
HAIRS = {'short': '短发', 'middle': '中分卷发', 'braid': '双辫', 'ponytail': '高马尾',
         'bun': '丸子头', 'white': '白发髻', 'clerk': '账房小帽发型', 'master': '酒坊师傅发型'}
OUTFITS = {'bluewine': '蓝白酒坊服', 'redlive': '红白直播服', 'greenbook': '深绿账房服'}
HEADS = {'accountant-clerkhat': '账房帽', 'brownband': '棕色护额', 'hairpin': '发簪'}
view_text = '\n'.join(TEXT[VIEWS])
part_block = view_text.split('const PARTS = {', 1)[1].split('const CATS =', 1)[0]
PARTS = {file: label for label, file in re.findall(r"label: '([^']+)', file: '([^']+)'", part_block)}
RECORDS = []


def classify(p):
    rel = p.relative_to(ROOT).as_posix()
    name = p.name
    record = {'path': rel, 'name': name, 'status': '已使用', 'group': '', 'title': '',
              'where': '', 'notes': '', 'references': []}
    def assign(group, title, where, refs, notes='', status='已使用'):
        record.update(group=group, title=title, where=where, references=refs, notes=notes, status=status)
    if '/character_vote/' in rel:
        cid, character = next((cid, c) for cid, c in CHARACTERS.items() if c[2] == p.stem)
        assign('人物投票立绘', character[0], '人气排行 /vote.html；一日模拟 #/sim 的人物卡和头像',
               [ref(VIEWS, f"{cid}: '/assets/character_vote/"), ref('server.js', f'character_vote/{name}'),
                ref('public/vote.html', '<img src="${esc(c.img)}"')],
               '保留原素材命名；陈守窖对应陈守酿，顾一页对应顾一夜。')
    elif '/home-npcs/' in rel:
        character = next(c for c in CHARACTERS.values() if c[1] == p.stem)
        assign('首页人物立绘', character[0], '首页 #/ 的六位居民介绍',
               [ref(VIEWS, f"image: '{p.stem}'"), ref(VIEWS, 'home-npcs/${esc(r.image)}.' + p.suffix[1:])],
               'WebP 为优先显示图；同名 PNG 用作 picture 兼容回退，替换时建议两份同步。',
               '兼容回退' if p.suffix == '.png' else '已使用')
    elif '/img/sim/' in rel:
        if name == 'sim-map.png':
            assign('模拟地图与小人', '酒镇俯视地图', '一日模拟 #/sim 的地图底图',
                   [ref(VIEWS, 'src="assets/img/sim/sim-map.png"')],
                   '路网、入口和小人坐标与地图布局对应；更换构图时需同步调整 viewSim 中的坐标。')
        else:
            assign('模拟地图与小人', CHARACTERS[p.stem][0], '一日模拟 #/sim 的行走小人',
                   [ref(VIEWS, 'const simAvatar =')],
                   '由居民 ID 动态拼接路径；保存过工坊形象的居民优先显示自定义图片。')
    elif '/avatar-workshop/combos/' in rel:
        prefix, outfit, hair = p.stem.rsplit('-', 2)
        assign('工坊成品组合', f'{HEADS[prefix]} · {OUTFITS[outfit]} · {HAIRS[hair]}',
               '形象工坊 #/studio：组合预览、组合图库、保存为居民形象',
               [ref(VIEWS, f"prefix: '{prefix}-{outfit}'"), ref(VIEWS, 'url: `${COMBO_ASSET}'),
                ref(VIEWS, 'const directCombo = comboFor(st)')],
               '3 种头饰 × 3 套服装 × 8 种发型，共 72 张。当前合法选项优先使用成品图。')
    elif '/avatar-workshop/parts/' in rel:
        if p.stem in PARTS:
            assign('工坊部件', PARTS[p.stem], '形象工坊 #/studio：选项缩略图、部件条；组合不可用时的分层绘制路径',
                   [ref(VIEWS, f"file: '{p.stem}'"), ref(VIEWS, 'const selectedLayers =')],
                   '当前可选的 15 个部件。更换单个部件后，成品组合图不会自动变化，需同步制作对应组合。')
        else:
            assign('工坊部件', p.stem, '备用部件；当前形象工坊选项表未接入', [],
                   '未列入 viewStudio 的 PARTS。表情、围裙、道具及其他身体／头饰／服装保留供后续扩展。', '备用未接入')
    elif '/avatar-workshop/' in rel:
        source_titles = {
            'atlas.png': '部件总图', '_compose-grid.png': '组合排版检查图',
            '_compose-grid-facepatch.png': '面部补丁组合检查图',
            '_accountant_ref_small.png': '账房形象小参考图',
            'accountant-male-hair-reference.png': '账房男性发型参考图',
            'accountant-male-redlive-hair-combos.png': '账房帽红白服发型组合参考图',
        }
        assign('制作与参考图', source_titles[name], '制作参考与中间检查图；当前页面未直接加载', [],
               '随包保留原图，实际运行使用 parts 和 combos 目录中的切图。', '制作参考')
    elif re.fullmatch(r'c-\w+\.svg', name):
        cid = p.stem[2:]
        refs = [ref('demo/replay.json', f'assets/img/{name}'), ref(COMP, 'export function avatarBox'),
                ref(COMP, 'export function card3dHTML')]
        if cid == 'you':
            refs.append(ref('engine/engine.js', "avatar: 'assets/img/c-you.svg'"))
        assign('默认矢量角色', CHARACTERS[cid][0], '居民数据默认头像；通用人物卡、对话头像、记录和日记等入口', refs,
               '一日模拟会以投票立绘覆盖；居民保存工坊形象后会以自定义图覆盖。')
    elif name.startswith('hero-town-v3.'):
        assign('背景与标志', '夜色酒镇主背景', '首页主视觉、传习介绍、结尾；功能页氛围背景、工坊舞台背景',
               [ref(VIEWS, f'assets/img/{name}')] +
               ([ref(STYLE, "url('../assets/img/hero-town-v3.webp')"),
                 ref(STYLE, "body[data-route='home'] #town-atmosphere")] if p.suffix == '.webp' else []),
               'WebP 供页面与 CSS 使用；PNG 为首页 picture 的兼容回退。两者构图与尺寸一致。',
               '兼容回退' if p.suffix == '.png' else '已使用')
    elif name == 'jiulingzhen-logo.png':
        assign('旧版备用图', '原酒灵镇 Logo', '旧版登录标志；当前登录页改用豫章酒镇文字标题',
               [ref('server.js', "pathname === '/assets/img/jiulingzhen-logo.png'")],
               '原图保留，当前登录页未加载；服务端保留此素材路径。', '备用未接入')
    elif name == 'xhs-hero.png':
        assign('背景与标志', '酒镇分享配图', '今日成果 #/result 的手机样式分享预览',
               [ref(VIEWS, "imgOr('assets/img/xhs-hero.png'")])
    elif name == 'demo-jar.obj':
        assign('三维模型', '示例酒坛模型', '形象工坊 #/studio → 导入 3D → 加载示例酒坛',
               [ref(VIEWS, "fetch('assets/models/demo-jar.obj')")],
               'OBJ 几何文件；目录内没有配套 MTL 或贴图。材质与预览由 Three.js 代码处理。')
    elif name in ('bottle.svg', 'hero.svg', 'town-map.svg', 'town-world.svg'):
        assign('旧版备用图', {'bottle.svg':'酒瓶', 'hero.svg':'旧版首页主视觉',
                           'town-map.svg':'旧版地图', 'town-world.svg':'旧版世界场景'}[name],
               '当前 HTML、CSS、JS 和剧情数据中未发现使用', [],
               '原文件保留；当前首页使用 hero-town-v3，模拟地图使用 sim/sim-map.png。', '备用未接入')
    else:
        raise ValueError(f'Unclassified asset: {rel}')
    return record


def build():
    if OUT.exists() or ARCHIVE.exists():
        raise FileExistsError(f'Export already exists: {OUT}; preserve it or choose a new output name.')
    OUT.mkdir()
    (OUT / 'previews').mkdir()
    for i, p in enumerate(ASSETS, 1):
        r = classify(p)
        r['id'] = f'A{i:03d}'
        r['bytes'] = p.stat().st_size
        r['sha256'] = sha256(p.read_bytes()).hexdigest()
        r['dimensions'] = ''
        r['preview'] = ''
        target = OUT / r['path']
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, target)
        if p.suffix.lower() in ('.png', '.webp', '.jpg', '.jpeg'):
            with Image.open(p) as im:
                r['dimensions'] = f'{im.width} × {im.height}'
                rgba = im.convert('RGBA')
                rgba.thumbnail((320, 220), Image.Resampling.LANCZOS)
                canvas = Image.new('RGB', (340, 240), '#e9e1d3')
                canvas.paste(rgba, ((340-rgba.width)//2, (240-rgba.height)//2), rgba)
                r['preview'] = f'previews/{r["id"]}.jpg'
                canvas.save(OUT / r['preview'], quality=78, optimize=True)
        elif p.suffix == '.svg':
            svg = ET.parse(p).getroot()
            r['dimensions'] = svg.attrib.get('viewBox', '')
            r['preview'] = r['path']
        RECORDS.append(r)
    for source in REFERENCES:
        target = OUT / 'reference-code' / source
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / source, target)
    shutil.copy2(ROOT / 'LICENSE', OUT / 'LICENSE')
    counts = Counter(r['status'] for r in RECORDS)
    total = sum(r['bytes'] for r in RECORDS)
    manifest = {'date': STAMP, 'assetCount': len(RECORDS), 'assetBytes': total,
                'statusCounts': dict(counts), 'assets': RECORDS}
    (OUT / '素材清单.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    rows = ['# 豫章酒镇美术素材明细', '', '每行对应一个原始文件。引用行号对应本包 reference-code 中的代码快照。', '',
            '| 编号 | 素材与文件 | 状态 | 使用位置 | 代码位置 |', '|---|---|---|---|---|']
    for r in RECORDS:
        refs = '；'.join(f'{x["file"]}:{x["line"]}' for x in r['references']) or '当前未接入页面'
        rows.append(f'| {r["id"]} | {r["title"]}<br>[{r["path"]}]({r["path"]}) | {r["status"]} | {r["where"]} | {refs} |')
    (OUT / '素材明细.md').write_text('\n'.join(rows)+'\n', encoding='utf-8')
    guide = f'''# 豫章酒镇美术素材包

本包整理南昌米酒版本的全部 {len(RECORDS)} 个原有美术文件（{total/1024/1024:.2f} MiB），保留原文件名、目录和画质。打开 **素材索引.html**，可按页面、人物、文件名和状态搜索，点击缩略图查看原图。

## 文件入口

- `public/assets/`：完整原素材，可按同路径放回项目。
- `素材索引.html`：离线图文索引，每个文件均标注页面用途和代码位置。
- `素材明细.md`：逐文件对照表。
- `素材清单.json`：尺寸、字节数、SHA-256、使用状态与代码引用。
- `reference-code/`：本次整理时的渲染代码、数据与制作脚本快照，便于定位引用。完整应用从原项目启动。
- `previews/`：索引专用缩略图，原图位于 `public/assets/`。

## 按页面查找

| 页面 | 美术文件 | 用途 |
|---|---|---|
| 登录 `/login.html` | CSS 文字标题 | 当前显示“豫章酒镇”；原 `img/jiulingzhen-logo.png` 保留为旧版标志 |
| 首页 `#/` | `img/hero-town-v3.webp/.png`、`img/home-npcs/` | 夜镇背景、六位人物立绘 |
| 形象工坊 `#/studio` | `img/avatar-workshop/parts/`、`combos/`、`models/demo-jar.obj` | 部件选择、72 套组合形象、3D 酒坛示例 |
| 一日模拟 `#/sim` | `img/sim/`、`character_vote/` | 地图、行走小人、人物卡与头像 |
| 人气排行 `/vote.html` | `character_vote/` | 投票卡片、排名头像 |
| 今日成果 `#/result` | `img/xhs-hero.png` | 手机样式分享预览 |
| 通用人物组件 | `img/c-chen.svg` 等 6 张 SVG | 默认角色卡、对话头像与居民列表 |
| 功能页氛围背景 | `img/hero-town-v3.webp` | `style.css` 的夜镇背景；学堂也沿用站点氛围 |
| 米酒学堂 `#/learn` | 程序绘制的 SVG 与 CSS | 八步工艺示意、水面、蒸汽、酒曲、发酵气泡与灌装动画 |

上表路径以 `public/assets/` 为前缀；程序绘制部分见下文。

## 使用状态

| 状态 | 文件数 | 含义 |
|---|---:|---|
| 已使用 | {counts['已使用']} | 页面、居民数据或动态路径已经接入 |
| 兼容回退 | {counts['兼容回退']} | 首页背景及人物的 PNG；浏览器优先显示同名 WebP |
| 备用未接入 | {counts['备用未接入']} | 33 个未启用工坊部件、4 张旧版 SVG 与 1 张原登录标志 |
| 制作参考 | {counts['制作参考']} | 部件总图、发型参考和组合检查图 |

## 人物与文件名

| 当前显示人物 | 首页文件前缀 | 投票／模拟立绘 | 默认 SVG／地图小人 |
|---|---|---|---|
| 陈守酿 | `chen-shoujiao-clean` | `陈守窖.png` | `c-chen.svg`／`chen.png` |
| 顾一夜 | `gu-yiye-clean` | `顾一页.png` | `c-gu.svg`／`gu.png` |
| 苏小满 | `su-xiaoman-clean` | `苏小满.png` | `c-su.svg`／`su.png` |
| 罗三两 | `luo-sanliang-clean` | `罗三两.png` | `c-luo.svg`／`luo.png` |
| 白露 | `bai-lu-clean` | `白露.png` | `c-bai.svg`／`bai.png` |
| 沈来客／玩家默认形象 | `shen-laike-clean` | `沈来客.png` | `c-you.svg`／`you.png` |

沈来客是首页人物名；模拟里的 `you` 表示玩家角色。使用默认图时复用这组素材，保存工坊形象后使用自定义图。

## 更换素材

保留原路径即可让已有引用继续生效。透明人物图需保留透明通道及角色留白；地图更换构图后应同步调整 `viewSim` 中的路网与地点坐标。首页 WebP 与 PNG 建议同时更新。

工坊提供 1 个身体、8 种发型、3 种头饰和 3 套服装。选项缩略图读取 15 个 `parts` 文件；主体预览优先读取对应 `combos` 成品。修改部件后，需要同步更新对应成品图，才能让预览与保存形象一致。

## 程序绘制与制作来源

米酒学堂的八步动画由 `public/js/learning.js` 的 `processDiagram` 生成内联 SVG，`public/css/learning.css` 控制各工序图层及动画。此部分没有单独的 PNG、GIF 或视频文件；完整源文件在 `reference-code/` 中。通用像素小人由 `public/js/components.js` 的 `pixelWalkerSVG` 生成。

工坊保存后的头像由浏览器 Canvas 导出 PNG data URL，随用户状态保存，不属于固定素材文件。OBJ 酒坛为几何模型，目录内没有独立贴图或 MTL。

`tools/extract_sim_assets.py` 和 `tools/extract_combos.py` 是原有切图工具，源图查找位置设为项目父目录，并依赖特定文件名。本包收录项目目录内的素材与脚本；这些外部源图未随项目提供，重新切图时需按脚本补齐输入。

项目原有 `LICENSE` 随包保留。人物旧文件名按当前代码保留，使用索引中的显示名称对照。
'''
    (OUT / '使用说明.md').write_text(guide, encoding='utf-8')
    cards = []
    for r in RECORDS:
        visual = f'<img src="{escape(r["preview"])}" alt="{escape(r["title"])}" loading="lazy" width="340" height="240">' if r['preview'] else '<div class="model">3D · OBJ<br>示例酒坛</div>'
        references = ''.join(f'<li><a href="reference-code/{escape(x["file"])}">{escape(x["file"])}</a> : {x["line"]}</li>' for x in r['references']) or '<li>当前页面未接入</li>'
        search = escape(' '.join([r['title'], r['path'], r['group'], r['where'], r['status']]), quote=True)
        cards.append(f'''<article data-search="{search}" data-status="{r['status']}">
<a class="picture" href="{escape(r['path'])}">{visual}</a>
<div class="body"><span class="meta">{r['id']} · {escape(r['group'])} · {r['status']}</span>
<h2>{escape(r['title'])}</h2><a class="path" href="{escape(r['path'])}">{escape(r['path'])}</a>
<p>{escape(r['where'])}</p><p class="meta">{escape(r['dimensions'])} · {r['bytes']/1024:.1f} KiB</p>
<details><summary>使用说明与代码位置</summary><p>{escape(r['notes'])}</p><ul>{references}</ul></details></div></article>''')
    template = Template(r'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>豫章酒镇 · 美术素材索引</title>
<style>*{box-sizing:border-box}body{margin:0;background:#f4f0e8;color:#29241e;font:15px/1.7 "Microsoft YaHei",sans-serif}main{max-width:1500px;margin:auto;padding:36px 24px}h1{font-size:32px;margin:0 0 8px}h2{font-size:18px;line-height:1.45;margin:10px 0}a{color:#8b382b}header p{max-width:900px}.filters{display:flex;flex-wrap:wrap;gap:14px;align-items:end;margin:24px 0 12px}label{display:grid;gap:5px}input,select{font:inherit;padding:10px;border:1px solid #b8aa97;border-radius:5px;background:#fff}input{width:min(520px,80vw)}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:18px}article{background:#fff;border:1px solid #d9cdbd;border-radius:8px;overflow:hidden}article[hidden]{display:none}.picture{display:block;background:#e9e1d3}.picture img{display:block;width:100%;height:220px;object-fit:contain}.body{padding:17px}.path{font:12px/1.6 Consolas,monospace;overflow-wrap:anywhere}.meta{font-size:12px;color:#695d4d}summary{cursor:pointer;color:#863e2e}details ul{font:12px/1.8 Consolas,monospace;padding-left:18px;overflow-wrap:anywhere}.model{height:220px;display:grid;place-content:center;text-align:center;font-size:24px}#count{margin-bottom:18px}.note{border-left:3px solid #a75c3b;padding-left:14px}a:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #926622;outline-offset:3px}</style></head>
<body><main><header><div class="meta">南昌米酒版本 · $stamp · 原文件保留</div><h1>豫章酒镇 · 美术素材索引</h1><p>$count 个原始文件，$size MiB。按页面、人物或文件名搜索；点击图片打开原图，展开说明查看对应代码位置。</p><p><a href="使用说明.md">使用说明</a> · <a href="素材明细.md">完整对照表</a> · <a href="素材清单.json">文件清单与校验值</a></p><p class="note">米酒学堂的八步工艺动画由 SVG 与 CSS 绘制：<a href="reference-code/public/js/learning.js">动画图形</a> · <a href="reference-code/public/css/learning.css">动画样式</a>。陈守酿沿用“陈守窖”文件名，顾一夜沿用“顾一页”文件名。</p></header>
<div class="filters"><label>查找素材<input id="query" type="search" placeholder="例如：首页、地图、白露、工坊、陈守酿"></label><label>使用状态<select id="status"><option value="">全部状态</option><option>已使用</option><option>兼容回退</option><option>备用未接入</option><option>制作参考</option></select></label></div><div id="count" role="status" aria-live="polite"></div><section class="grid">$cards</section></main>
<script>const query=document.querySelector('#query'),status=document.querySelector('#status'),cards=[...document.querySelectorAll('article')];function filter(){const words=query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let n=0;for(const card of cards){card.hidden=!!(status.value&&card.dataset.status!==status.value)||!words.every(word=>card.dataset.search.toLowerCase().includes(word));if(!card.hidden)n++}document.querySelector('#count').textContent='显示 '+n+' / '+cards.length+' 个素材'}query.addEventListener('input',filter);status.addEventListener('change',filter);filter();</script></body></html>''')
    (OUT / '素材索引.html').write_text(template.substitute(stamp=STAMP, count=len(RECORDS), size=f'{total/1024/1024:.2f}', cards='\n'.join(cards)), encoding='utf-8')
    checksums = []
    for p in sorted(OUT.rglob('*')):
        if p.is_file():
            checksums.append(f'{sha256(p.read_bytes()).hexdigest()}  {p.relative_to(OUT).as_posix()}')
    (OUT / 'SHA256SUMS.txt').write_text('\n'.join(checksums)+'\n', encoding='utf-8')
    with ZipFile(ARCHIVE, 'w', ZIP_DEFLATED, compresslevel=6) as z:
        for p in sorted(OUT.rglob('*')):
            if p.is_file():
                z.write(p, f'{OUT.name}/{p.relative_to(OUT).as_posix()}')
    with ZipFile(ARCHIVE) as z:
        assert z.testzip() is None, 'ZIP CRC check failed'
        for r in RECORDS:
            assert sha256(z.read(f'{OUT.name}/{r["path"]}')).hexdigest() == r['sha256'], r['path']
    print(json.dumps({'folder': str(OUT), 'zip': str(ARCHIVE), 'assetCount': len(RECORDS),
                      'assetBytes': total, 'zipBytes': ARCHIVE.stat().st_size,
                      'statusCounts': dict(counts), 'verifiedOriginalAssets': len(RECORDS)}, ensure_ascii=False))


if __name__ == '__main__':
    build()
