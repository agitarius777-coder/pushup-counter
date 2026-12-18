// Обратная проверка: игрок просто стоит — очков в «Повтори позу», «Бег на месте», «Прыг-скок» быть не должно.
// Плюс скриншоты лобби, меню (рус/каз) и меню на телефоне вертикально. Запуск: node kids/body/test/idle.js [папка]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
}).listen(0);
const url = q => `http://127.0.0.1:${srv.address().port}/index.html?${q}`;
const shot = async (page, name) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };
(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const open = async (q, vp) => {
    const page = await browser.newPage({ viewport: vp || { width: 1280, height: 720 } });
    page.on('pageerror', e => errors.push(e.stack));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto(url(q)); return page;
  };
  let ok = true;
  // 1. стартовый экран и лобби
  let page = await open('test=1');
  await page.waitForTimeout(500); await shot(page, 'a-start');
  await page.close();
  page = await open('sim=1&test=1&bots=1&dur=8&goal=10');
  await page.waitForTimeout(1500); await shot(page, 'b-lobby');
  // 2. игрок стоит — очков нет
  for (const id of ['pose', 'race', 'jump']) {
    await page.evaluate(id => window.__G.go(id), id);
    await page.waitForFunction(() => window.__G.scene === 'results', null, { timeout: 90000 });
    const r = await page.evaluate(() => ({ score: window.__G.results.g.score, pos: window.__G.results.g.pos, title: window.__G.results.r.title }));
    const n = (r.pos || r.score)[0];
    const good = n === 0;
    if (!good) ok = false;
    console.log(good ? 'OK  ' : 'FAIL', id, 'стоит на месте → очков', n, '|', r.title);
  }
  // 3. меню по-русски и по-казахски
  await page.evaluate(() => window.__G.go('menu')); await page.waitForTimeout(1200); await shot(page, 'c-menu-ru');
  await page.evaluate(() => window.__G.setLang('kk')); await page.waitForTimeout(600); await shot(page, 'd-menu-kk');
  await page.evaluate(() => window.__G.setLang('ru'));
  await page.close();
  // 4. телефон вертикально
  page = await open('sim=1&test=1&bots=1', { width: 390, height: 844 });
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__G.go('menu')); await page.waitForTimeout(1200); await shot(page, 'e-menu-phone');
  await page.evaluate(() => window.__G.go('balloons')); await page.waitForTimeout(2500); await shot(page, 'f-balloons-phone');
  await page.close();
  if (errors.length) { ok = false; console.log('ERRORS:\n' + errors.join('\n')); }
  console.log(ok ? 'ALL OK' : 'SOME FAILED');
  await browser.close(); srv.close(); process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
