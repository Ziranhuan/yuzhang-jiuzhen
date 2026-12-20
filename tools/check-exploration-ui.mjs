import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

// Optional browser check; install Playwright or point PLAYWRIGHT_PATH at a local copy.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const out = path.join(root, '.impeccable', 'review');
await fs.mkdir(out, { recursive: true });
const port = Number(process.env.REVIEW_PORT || 18136), base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['server.js'], { cwd: process.env.STORY_TEST_ROOT || root, env: { ...process.env, PORT: String(port), LLM_API_KEY: '', LLM_API_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
let serverLog = '';
server.stdout.on('data', b => serverLog += b); server.stderr.on('data', b => serverLog += b);
let browser;
const errors = [], results = [];
const report = (name, data = {}) => { results.push({ name, ...data }); console.log(JSON.stringify({ name, ...data })); };
async function openSim(page) {
  page.setDefaultTimeout(5500);
  page.on('pageerror', e => { errors.push(e.message); console.log(e.message); });
  await page.goto(`${base}/login.html`);
  await page.locator('#username').fill('admin'); await page.locator('#password').fill('123456');
  await Promise.all([page.waitForURL(`${base}/`), page.locator('#submitBtn').click()]);
  await page.goto(`${base}/#/sim`);
  await page.locator('#explore-panel:not([hidden])').waitFor();
}
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(serverLog);
    try { const response = await fetch(`${base}/login.html`); if (response.ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'review server ready');
  browser = await chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  const shot = async (p, name) => {
    await p.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    await p.locator('.world-map').evaluate(img => img.decode());
    await p.screenshot({path:path.join(out,name+'.jpg'),quality:78,animations:'disabled'});
    const stats = await p.evaluate(() => ({ width:innerWidth, scrollWidth:document.documentElement.scrollWidth,
      panel:document.querySelector('#explore-panel')?.clientWidth, clipped: [...document.querySelectorAll('.explore-panel, .case-clock, .explore-destinations, .case-scales')].filter(el => el.scrollWidth > el.clientWidth+2).map(el => el.className) }));
    report(name,stats); assert.ok(stats.scrollWidth <= stats.width + 1); assert.deepEqual(stats.clipped,[]);
  };
  const snap = p => p.evaluate(() => JSON.parse(sessionStorage.getItem('jiuzhen-nanchang-v5:admin')).data.choiceStory);
  function driver(p) {
    const click = q => p.locator(q).first().click();
    const place = id => click(`#explore-nav [data-explore-place="${id}"]`);
    const act = id => click(`[data-explore-action="${id}"]`);
    const reload = async () => { await p.reload(); await p.locator('#explore-nav').waitFor(); };
    const advance = async () => { await click('[data-advance]'); if (await p.locator('[data-confirm-phase]').count()) await click('[data-confirm-phase]'); };
    const answer = async (id,disclosure) => {
      await click(id?`[data-hearing-answer="${id}"]`:'[data-hearing-pass]');
      await click(disclosure?`[data-disclosure="${disclosure}"]`:'[data-submit]');
    };
    const infer = async (a,b,id) => {
      await click('#explore-nav [data-explore-book]');
      for (const c of [a,b]) await click(`[data-inference-clue="${c}"]`);
      await click(`[data-inference-guess="${id}"]`);
      assert.match(await p.locator('.explore-notice').innerText(), /判断成立/);
      await click('#explore-panel [data-back]');
    };
    const reset = async () => { await click('[data-restart]'); await click('[data-confirm-restart]'); };
    return { click, place, act, reload, advance, answer, infer, reset };
  }
  const page = await browser.newPage({ viewport:{width:1280,height:900}, reducedMotion:'reduce' });
  await openSim(page);
  const {click,place,act,reload,advance,answer,infer,reset} = driver(page);
  await shot(page,'v5-morning');
  await click('[data-history]'); await click('#explore-panel [data-back]');
  await click('#explore-pins [data-explore-place="library"]');
  await click('.rail-item[data-resident="bai"]');
  assert.equal((await snap(page)).exploration.ap,3);
  await click('[data-advance]'); assert.match(await page.locator('.case-missed').innerText(),/长案/);
  await click('#explore-panel [data-back]');
  const idle = await browser.newPage({ viewport:{width:390,height:844} });
  await openSim(idle);
  const initial = await snap(idle), started = Date.now();
  await shot(idle,'v5-phone');
  await act('bench'); await act('trace-cool'); await place('library'); await act('blueprint');
  await infer('space','plan','space-terms'); await advance(); await place('jiaofang');
  await act('watch-vat'); await act('ask-shift'); await advance(); await place('library');
  await act('gu'); await act('read-notice'); await advance(); await advance();
  await click('[data-press]'); await shot(page,'v5-hearing');
  await click('#explore-nav [data-explore-book]');
  await answer('iron-cooling-space'); await reload(); await answer('iron-watch'); await click('[data-proposal="renew"]');
  await reload(); await answer('checklist');
  assert.equal((await snap(page)).outcome.id,'renew-ready');
  assert.deepEqual((await snap(page)).exploration.support.groups,{craft:2,merchant:3,public:3});
  await shot(page,'v5-result'); await click('#explore-panel a[href="#/result"]');
  for(const tab of ['diary','xhs','video','quote','paper']) await click(`button[data-tab="${tab}"]`);
  await click('.tabs a[href="#/sim"]'); await reset();
  await act('bench'); await act('chen'); await place('library'); await act('blueprint');
  await infer('lessons','plan','teaching-continuity'); await advance(); await place('jiaofang');
  await act('watch-vat'); await advance(); await act('bai'); await advance(); await advance();
  await answer('space'); assert.equal(await page.locator('[data-hearing-answer="iron-watch"]').count(),0);
  await click('.case-tools [data-visit-school]'); await click('[data-tab="craft"]'); await click('button[data-step="4"]');
  assert.match(await page.locator('#learn-case').innerText(), /白露的两个三点/);
  await click('[data-return-story]'); await page.locator('[data-hearing-answer="iron-watch"]').waitFor();
  assert.equal((await snap(page)).exploration.hearing.rounds.length,1);
  await answer('iron-watch'); await click('[data-proposal="keep"]'); await answer('continuity');
  assert.equal((await snap(page)).outcome.id,'keep-ready'); report('school-return');
  await reset(); assert.ok((await snap(page)).exploration.learning.seen.includes('ferment'));
  for(let i=0;i<4;i++) await advance();
  await answer(null); await answer(null); await click('[data-proposal="trial"]'); await answer(null);
  assert.equal((await snap(page)).outcome.id,'trial-review'); report('empty-book');
  if (process.env.CHECK_IDLE) {
    await new Promise(r => setTimeout(r,Math.max(0,60000-(Date.now()-started))));
    assert.deepEqual(await snap(idle),initial); report('idle', {ms:Date.now()-started});
  }
  const m = driver(idle);
  for (const how of ['anonymous','named']) {
    if (how==='named') await m.reset();
    await m.act('bench'); await m.act('chen'); await m.place('library'); await m.act('blueprint');
    await m.advance(); await m.place('sanliang'); await m.act('ledger'); await m.act('settle-luo-ledger');
    await m.click('[data-ledger-answer="profit-120"]'); assert.equal((await snap(idle)).exploration.ap,2);
    await m.click('[data-ledger-answer="turnover-120"]'); await m.advance();
    assert.ok(await idle.locator('[data-explore-action="ask-luo-private-floor"]').isDisabled());
    await m.act('luo'); await m.act('su'); await m.act('ask-luo-private-floor');
    await m.infer('host','visitors','trial-plan'); await m.advance(); await m.advance();
    await m.answer('space'); await m.answer('private-floor',how); await m.reload();
    await m.click('[data-proposal="trial"]'); const anon = how==='anonymous';
    assert.equal(await idle.locator('[data-hearing-answer="trial-plan"]').count(),anon?1:0);
    await shot(idle,'v5-phone-'+how); await m.answer(anon?'trial-plan':'visitors');
    const end = await snap(idle);
    assert.equal(end.outcome.total,4); assert.equal(end.outcome.id,anon?'trial-ready':'trial-review');
    await m.click('#explore-panel a[href="#/result"]'); await idle.locator('.newspaper').waitFor();
    const paper = await idle.locator('.newspaper').innerText();
    if(anon) assert.doesNotMatch(paper,/罗三两|一百二|别点名/); else assert.match(paper,/罗三两转述/);
    await m.click('.tabs a[href="#/sim"]'); await idle.locator('#explore-nav').waitFor(); report(how,{ending:end.outcome.id});
  }
  await page.evaluate(() => {
    const key = 'jiuzhen-nanchang-v5:admin', saved = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.setItem('jiuzhen-nanchang-v1','old-save');
    saved.data.choiceStory.exploration.owner='someone-else';
    sessionStorage.setItem(key,JSON.stringify(saved));
  });
  await reload(); assert.equal((await snap(page)).exploration.phase,'morning');
  assert.equal(await page.evaluate(()=> sessionStorage.getItem('jiuzhen-nanchang-v1')),'old-save');
  await act('bench'); await page.goto(base+'/login.html');
  await page.locator('#username').fill('chenshoujiao'); await page.locator('#password').fill('123456');
  await Promise.all([page.waitForURL(base+'/'), page.locator('#submitBtn').click()]);
  await page.goto(base+'/#/sim'); await page.locator('#explore-panel').waitFor();
  const other = await page.evaluate(()=>JSON.parse(sessionStorage.getItem('jiuzhen-nanchang-v5:chenshoujiao')).data.choiceStory.exploration);
  assert.equal(other.owner,'chenshoujiao'); assert.deepEqual(other.actions,[]); assert.deepEqual(other.learning.seen,[]);
  assert.deepEqual((await snap(page)).exploration.actions,['bench']); report('account-isolation');
  assert.deepEqual(errors,[]); report('browser-errors',{errors});
} finally {
  await browser?.close();
  if (server.exitCode === null) { server.kill(); await once(server, 'exit'); }
  await fs.writeFile(path.join(out, 'browser-checks.json'), JSON.stringify({ results, errors }, null, 2));
}
