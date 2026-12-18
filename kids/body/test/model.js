// Проверка настоящей модели: поддельная камера Chromium показывает видео (y4m) с людьми,
// MediaPipe Pose Landmarker должен найти скелеты, а Body — игроков.
// Запуск: node kids/body/test/model.js <видео.y4m> <папка пакета @mediapipe/tasks-vision> <модель .task> [скриншот.png]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [y4m, mpDir, model, shotPath] = process.argv.slice(2);
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm' };
const srv = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); s.end(d); });
}).listen(0);
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + y4m] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.grantPermissions(['camera']);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.stack));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  // CDN и модель — из локальных файлов (тот же пакет, что грузит страница)
  await page.route(/cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@[^/]+\/(.*)/, r => {
    const rel = r.request().url().replace(/.*tasks-vision@[^/]+\//, '');
    const f = path.join(mpDir, rel);
    r.fulfill({ status: 200, contentType: types[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f), headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.route(/storage\.googleapis\.com\/mediapipe-models\/.*/, r => r.fulfill({ status: 200, contentType: 'application/octet-stream', body: fs.readFileSync(model), headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html?test=1&delegate=CPU`);
  const t0 = Date.now();
  await page.click('#go');
  await page.waitForFunction(() => window.Body.status === 'running' || window.Body.status === 'error', null, { timeout: 120000 });
  const loadS = ((Date.now() - t0) / 1000).toFixed(1);
  await page.waitForTimeout(4000);
  const r = await page.evaluate(() => ({
    status: Body.status, err: Body.error && String(Body.error), delegate: Body.source && Body.source.delegate,
    frames: Body.frames, fps: +Body.fps.toFixed(1), ms: +Body.ms.toFixed(1), aspect: +Body.aspect.toFixed(3),
    players: Body.active().map(p => ({ slot: p.slot, full: p.full, torso: +p.torso.toFixed(3),
      visible: Body.NAMES.filter(n => p.kp[n].c > 0.5).length,
      nose: [+p.kp.nose.x.toFixed(2), +p.kp.nose.y.toFixed(2)], lw: [+p.kp.leftWrist.x.toFixed(2), +p.kp.leftWrist.y.toFixed(2)],
      plane: +Body.match(p, 'plane').score.toFixed(2), handsUp: +Body.match(p, 'handsUp').score.toFixed(2) })),
    scene: window.__G.scene
  }));
  if (shotPath) await page.screenshot({ path: shotPath });
  console.log('загрузка модели и камеры:', loadS, 'с');
  console.log(JSON.stringify(r, null, 1));
  if (errors.length) console.log('ERRORS:\n' + errors.join('\n'));
  await browser.close(); srv.close();
  process.exit(r.status === 'running' && r.players.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
