// demo2 HTTP 冒烟测试（自编排版）：本脚本自己启动 server 子进程，测完全部接口后收尾
// 结果写入 smoke-http-result.txt（控制台输出可能被终端吞掉，以文件为准）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'smoke-http-result.txt');
const PORT = process.argv[2] || '8095';
const base = `http://localhost:${PORT}`;
const lines = [];
let pass = 0, fail = 0;
const flush = () => fs.writeFileSync(OUT, lines.join('\n'));
const ok = (c, name, extra = '') => { if (c) { pass++; lines.push(`ok ${name}${extra ? ' | ' + extra : ''}`); } else { fail++; lines.push(`FAIL ${name} ${extra}`); } flush(); };
let COOKIE = '';
const post = async (p, body) => { const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(COOKIE ? { Cookie: COOKIE } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); return r.json(); };
const get = async (p) => { const r = await fetch(base + p, { headers: (COOKIE ? { Cookie: COOKIE } : {}), signal: AbortSignal.timeout(20000) }); return r.json(); };

// 起服务子进程（继承 node）
const server = spawn(process.execPath, [path.join(HERE, 'server.js')], {
  env: { ...process.env, PORT },
  stdio: 'ignore',
});
lines.push(`server pid=${server.pid} port=${PORT} started`); flush();

// 等服务就绪（最多 10 秒）
let ready = false;
for (let i = 0; i < 20; i++) {
  try { await get('/api/health'); ready = true; break; } catch { await new Promise((r) => setTimeout(r, 500)); }
}
ok(ready, '服务就绪');

// 合并版服务启用登录鉴权（权限隔离）：先登录拿 session cookie，后续请求统一携带
if (ready) {
  const lr = await fetch(base + '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: '123456' }) });
  const sc = lr.headers.get('set-cookie') || '';
  COOKIE = sc.split(';')[0];
  ok(!!COOKIE, '登录获取会话', COOKIE ? 'admin' : 'no-cookie');
}

try {
  if (ready) {
  lines.push(`target=${base}`); flush();
  const NAME = `阿酒${Date.now() % 100000}`; // 唯一角色名 → 唯一 uid，跨次运行互不污染
  const r1 = await post('/api/game/start', { profile: { name: NAME, tags: ['recorder'] } });
  ok(r1.uid && r1.state?.gameDay >= 1, 'start', `uid=${r1.uid} day=${r1.state?.gameDay}`);
  const uid = r1.uid;

  const r2 = await post('/api/game/draw', { uid });
  ok(r2.sign?.id, 'draw', `${r2.sign?.name}(${r2.sign?.tier})`);
  const r2b = await post('/api/game/draw', { uid });
  ok(r2b.already && r2b.sign?.id === r2.sign?.id, 'draw 幂等');

  const r3 = await post('/api/game/deliver', { uid, signId: r2.sign.id });
  ok(r3.ok && r3.state?.deliveredToday, 'deliver');
  const r3b = await post('/api/game/deliver', { uid, signId: r2.sign.id });
  ok(!!r3b.error, 'deliver 每日限一次被拒', r3b.error || '');

  lines.push('calling records...'); flush();
  const t0 = Date.now();
  const r4 = await get(`/api/game/records?uid=${uid}`);
  lines.push(`records took ${Date.now() - t0}ms`); flush();
  ok(r4.live?.length > 0 && (r4.rumor?.length + r4.unseen) > 0, 'records 信息差', `亲历${r4.live?.length}/传闻${r4.rumor?.length}/未见${r4.unseen}`);
  ok(r4.characterName === NAME, 'records 角色名', r4.characterName);

  const r5 = await post('/api/game/advance', { uid });
  ok(r5.ok && r5.state?.gameDay === r1.state.gameDay + 1, 'advance 跨日', `新day=${r5.state?.gameDay}`);
  ok(r5.diary?.signEcho?.name === r2.sign.name, '递签回响进当夜日记', `「${r2.sign.name}」`);
  ok((r5.diary?.text || '').length > 30, '日记有正文', `${r5.diary?.text?.length}字 ${r5.diary?.carrier || ''}`);
  ok(r5.lastNight?.taoStage === 'brewing', '夜报回传天道阶段', r5.lastNight?.taoStage);

  const r6 = await get(`/api/game/state?uid=${uid}`);
  ok(r6.state?.diaryDays?.length >= 1, 'state 日记档案', `days=${(r6.state?.diaryDays || []).join(',')}`);
  const r7 = await get(`/api/game/sign-pool`);
  ok(r7.total >= 100 && r7.pool?.length >= 100, 'sign-pool', `${r7.total}张`);
  const r8 = await get(`/api/game/diaries?uid=${uid}`);
  ok(r8.diaries?.length >= 1, 'diaries 接口', `${r8.diaries?.length}篇`);

  for (let i = 0; i < 3; i++) { await post('/api/game/draw', { uid }); await post('/api/game/advance', { uid }); }
  const r9 = await get(`/api/game/diaries?uid=${uid}`);
  ok(r9.diaries?.length === 4, '连续4夜日记', `第${r9.diaries?.map((d) => d.day).join('/')}天`);
  ok((r9.openConfusions?.length || 0) <= 2, '未解心事≤2', `${r9.openConfusions?.length}件`);
  const r10 = await get(`/api/game/compare?uid=${uid}`);
  ok(r10.items?.length >= 3, '镇报对照条目', r10.items?.map((x) => x.status).join('/'));
  ok(['witnessed', 'heard', 'unknown'].includes(r10.items?.[0]?.status), '头条状态合法', r10.items?.[0]?.status);
  ok(!!r10.private?.text, '镇报盲区（TA 的私房见闻）', r10.private?.text?.slice(0, 14));
  ok(!!r10.diary?.text, '昨夜日记引用', r10.diary?.carrier);

  // 真实时间同步：gameDay=5 的存档，锚点拨到 7.5 天前（realDay=8）→ 下一次访问自动补跑 3 夜
  const dayBefore = (await get(`/api/game/state?uid=${uid}`)).state.gameDay;
  await post('/api/game/dev-set-anchor', { uid, daysAgo: dayBefore + 2.5 });
  const rs = await get(`/api/game/state?uid=${uid}`);
  ok(rs.state.gameDay === dayBefore + 3, '离线 3 天自动补跑 3 夜', `day ${dayBefore}→${rs.state.gameDay}`);
  ok((rs.state.catchupLog?.length || 0) >= 3, '补跑日志留痕', rs.state.catchupLog?.map((l) => `第${l.day}天〈${l.event}〉`).join('、'));
  const rd2 = await get(`/api/game/diaries?uid=${uid}`);
  ok(rd2.diaries.length >= dayBefore + 3 - 1, '错过天的日记已补写', `${rd2.diaries.length} 篇`);
  ok(rs.sync?.advanced === 3 && !(await get(`/api/game/state?uid=${uid}`)).sync.advanced, '同步幂等（追平后零操作）');

  // 全镇夜间管线：官方角色日记 + 观测素材 + 关系暖度
  const dc = await get(`/api/game/diaries?uid=${uid}&resident=chen`);
  ok(dc.diaries?.length >= 1 && dc.diaries[0]?.socialPost, '官方角色跨日日记+观测素材', dc.diaries[0]?.carrier);
  ok(dc.diaries[0]?.socialPost?.hashtags?.length >= 2, '社媒话题齐全', dc.diaries[0]?.socialPost?.hashtags?.join(' '));
  ok(!!dc.diaries[0]?.tao?.line, '官方日记带事件附记（生命周期注入）', dc.diaries[0]?.tao?.role || '');
  const rr = await get(`/api/game/relations?uid=${uid}`);
  ok(rr.relations?.length >= 10, '关系暖度网接口', `${rr.relations.length} 对`);
  ok(rr.relations.some((r) => r.warmth > 0), '同场互动已积累暖度');
  } // end if (ready)
  } catch (err) {
  lines.push(`ERROR ${String(err && err.message || err)}`);
}
server.kill();
lines.push(`结果: ${pass} 通过, ${fail} 失败`);
flush();
process.exit(fail ? 1 : 0);
