// Автотест: боты сами проходят лобби, меню и все игры. Запуск: node kids/body/test/auto.js [папка для скриншотов]
// Нужен Playwright с Chromium. Проверяет: нет ошибок в консоли, в каждой игре боты набирают очки.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
}).listen(0);
const port = srv.address().port;
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.stack));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(`http://127.0.0.1:${port}/index.html?sim=1&auto=1&test=1&dur=14&goal=24`);
  const seen = [], results = {}; let lastScene = '', shotN = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 400000) {
    const st = await page.evaluate(() => {
      const G = window.__G, o = { scene: G.scene };
      if (G.scene === 'play') { o.game = G.play.g.id; o.phase = G.play.phase; }
      if (G.scene === 'results') { o.game = G.results.g.id; o.r = G.results.r; }
      return o;
    });
    const key = st.scene + (st.game ? ':' + st.game : '') + (st.phase ? ':' + st.phase : '');
    if (key !== lastScene) {
      seen.push(key); lastScene = key;
      if (shots && (st.phase === 'play' || st.scene !== 'play')) {
        await page.waitForTimeout(st.phase === 'play' ? 3500 : 1200);
        await page.screenshot({ path: path.join(shots, String(++shotN).padStart(2, '0') + '-' + key.replace(/:/g, '-') + '.png') });
      }
    }
    if (st.scene === 'results' && !results[st.game]) results[st.game] = st.r;
    if (Object.keys(results).length === 4) break;
    await page.waitForTimeout(150);
  }
  console.log('scenes:', seen.join(' → '));
  let ok = true;
  for (const g of ['balloons', 'pose', 'race', 'jump']) {
    const r = results[g];
    if (!r) { console.log('FAIL', g, 'не дошли до итога'); ok = false; continue; }
    const vals = r.lines.map(l => l.value);
    const good = r.lines.every(l => parseInt(l.value, 10) > 0);
    console.log(good ? 'OK  ' : 'FAIL', g, '|', r.title, '|', JSON.stringify(vals));
    if (!good) ok = false;
  }
  if (errors.length) { ok = false; console.log('ERRORS:\n' + errors.join('\n')); }
  console.log(ok ? 'ALL OK' : 'SOME FAILED');
  await browser.close(); srv.close();
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
