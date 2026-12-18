/*
 * games.js — меню и подвижные игры на API Body: «Шарики», «Повтори позу», «Бег на месте», «Прыг-скок».
 * Управление всем телом: выбрать — подержать руку на кнопке. Запасное — мышь, касание, стрелки и OK пульта.
 * Параметры адреса: ?sim=1 — боты вместо камеры, ?auto=1 — боты играют сами, ?lang=kk, ?model=full,
 * ?test=1 — без звука и с короткими заставками, ?dur=N — длительность раунда в секундах.
 */
(function () {
  'use strict';
  const Q = new URLSearchParams(location.search);
  const TEST = Q.has('test');
  const SP = TEST ? 0.15 : 1; // в тестах заставки короче
  const DUR = s => Q.has('dur') ? +Q.get('dur') : s;
  const $ = id => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d'), video = $('v');
  let W = 1, H = 1, K = 1, clock = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
  const store = {
    get(k, d) { try { const v = localStorage.getItem('body.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('body.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const S = { voice: !Q.has('mute') && !TEST, music: Q.get('music') !== '0' && !TEST, video: store.get('video', true) };

  // ---------- тексты: русский и казахский ----------
  const TXT = {
    ru: {
      title: 'Подвижные игры', sub: 'Играем всем телом перед камерой',
      start: 'Начать', demo: 'Демо с ботами', camFront: 'Передняя камера', camBack: 'Задняя камера',
      privacy: 'Видео не записывается и никуда не отправляется: движения распознаются прямо на этом устройстве.',
      tip: 'Поставьте камеру на уровне пояса и отойдите на 2–3 шага, чтобы было видно всё тело. В комнате должно быть светло.',
      loadingModel: 'Загружаю распознавание движений…', loadingCam: 'Включаю камеру…',
      errCam: 'Камера не включилась. Разрешите доступ к камере и нажмите «Начать» ещё раз.',
      errModel: 'Не загрузилось распознавание движений. При первом запуске нужен интернет.',
      standInFront: 'Встань перед камерой', stepBack: 'Отойди подальше, чтобы были видны ноги', raiseHands: 'Подними руки — начинаем!',
      player: n => 'Игрок ' + n, choose: 'Выбери игру: подержи руку на картинке',
      balloons: 'Шарики', balloons_hint: 'Лопай шарики руками и ногами!',
      pose: 'Повтори позу', pose_hint: 'Встань так же, как на картинке!',
      race: 'Бег на месте', race_hint: 'Беги на месте и поднимай колени повыше!',
      jump: 'Прыг-скок', jump_hint: 'Бревно — прыгай! Птица — приседай!',
      doJump: 'Прыгай!', doSquat: 'Присядь!',
      go: 'Начали!', timeUp: 'Время вышло!', finish: 'Финиш!',
      great: ['Молодец!', 'Отлично!', 'Супер!'],
      win: n => 'Победил игрок ' + n + '!', tie: 'Ничья! Молодцы оба!', well: 'Молодец!',
      turtle: 'Черепаха', beatTurtle: 'Обгони черепаху!', youWon: 'Ты обогнал черепаху!', turtleWon: 'Черепаха успела первой. Попробуем ещё раз?',
      again: 'Ещё раз', menu: 'Меню', where: 'Где ты? Встань перед камерой',
      points: 'очки', of: (i, n) => i + ' из ' + n,
      pose_handsUp: 'Руки вверх', pose_plane: 'Самолёт', pose_star: 'Звезда', pose_strong: 'Силач',
      pose_heron: 'Цапля', pose_rocket: 'Ракета', pose_hello: 'Привет',
      say_handsUp: 'Подними обе руки вверх', say_plane: 'Руки в стороны, как крылья', say_star: 'Руки и ноги в стороны',
      say_strong: 'Покажи, какой ты сильный', say_heron: 'Руки в стороны и подними одно колено',
      say_rocket: 'Присядь и подними руки вверх', say_hello: 'Подними одну руку, как на картинке',
      langName: 'Қазақша', video: 'Видео'
    },
    kk: {
      title: 'Қимылды ойындар', sub: 'Камера алдында бүкіл денемен ойнаймыз',
      start: 'Бастау', demo: 'Боттармен демо', camFront: 'Алдыңғы камера', camBack: 'Артқы камера',
      privacy: 'Бейне жазылмайды және ешқайда жіберілмейді: қимылдар осы құрылғының өзінде танылады.',
      tip: 'Камераны бел деңгейіне қойып, бүкіл дене көрінетіндей 2–3 қадам артқа шегініңіз. Бөлме жарық болсын.',
      loadingModel: 'Қимылды тану жүктелуде…', loadingCam: 'Камера қосылуда…',
      errCam: 'Камера қосылмады. Камераға рұқсат беріп, «Бастау» батырмасын қайта басыңыз.',
      errModel: 'Қимылды тану жүктелмеді. Алғаш іске қосқанда интернет керек.',
      standInFront: 'Камераның алдына тұр', stepBack: 'Аяғың көрінетіндей артқа шегін', raiseHands: 'Қолыңды көтер — бастаймыз!',
      player: n => n + '-ойыншы', choose: 'Ойынды таңда: қолыңды суретке апарып ұстап тұр',
      balloons: 'Шарлар', balloons_hint: 'Шарларды қолыңмен де, аяғыңмен де жар!',
      pose: 'Қимылды қайтала', pose_hint: 'Суреттегідей тұр!',
      race: 'Орнында жүгіру', race_hint: 'Орнында жүгір, тізеңді жоғары көтер!',
      jump: 'Секір де отыр', jump_hint: 'Бөрене — секір! Құс — отыр!',
      doJump: 'Секір!', doSquat: 'Отыр!',
      go: 'Бастадық!', timeUp: 'Уақыт бітті!', finish: 'Мәре!',
      great: ['Жарайсың!', 'Керемет!', 'Тамаша!'],
      win: n => n + '-ойыншы жеңді!', tie: 'Тең түсті! Екеуің де жарайсыңдар!', well: 'Жарайсың!',
      turtle: 'Тасбақа', beatTurtle: 'Тасбақаны озып кет!', youWon: 'Сен тасбақаны озып кеттің!', turtleWon: 'Тасбақа бірінші жетті. Тағы байқап көрейік пе?',
      again: 'Тағы да', menu: 'Мәзір', where: 'Қайдасың? Камераның алдына тұр',
      points: 'ұпай', of: (i, n) => i + ' / ' + n,
      pose_handsUp: 'Қолды жоғары', pose_plane: 'Ұшақ', pose_star: 'Жұлдыз', pose_strong: 'Палуан',
      pose_heron: 'Құтан', pose_rocket: 'Зымыран', pose_hello: 'Сәлем',
      say_handsUp: 'Екі қолыңды жоғары көтер', say_plane: 'Қолыңды қанаттай екі жаққа соз', say_star: 'Қолыңды да, аяғыңды да екі жаққа аш',
      say_strong: 'Қандай күшті екеніңді көрсет', say_heron: 'Қолыңды екі жаққа созып, бір тізеңді көтер',
      say_rocket: 'Отырып, қолыңды жоғары көтер', say_hello: 'Суреттегідей бір қолыңды көтер',
      langName: 'Русский', video: 'Бейне'
    }
  };
  let lang = Q.get('lang') || store.get('lang', 'ru');
  if (!TXT[lang]) lang = 'ru';
  const t = (k, a, b) => { let s = TXT[lang][k]; if (s == null) s = TXT.ru[k]; if (s == null) return k; return typeof s === 'function' ? s(a, b) : s; };

  // ---------- голос ----------
  const Voice = {
    v: null, kk: null, last: '', lastT: -9,
    pick() {
      const vs = speechSynthesis.getVoices();
      this.v = vs.find(v => /^ru/i.test(v.lang) && /google/i.test(v.name)) || vs.find(v => /^ru/i.test(v.lang)) || null;
      this.kk = vs.find(v => /^kk/i.test(v.lang)) || null;
    },
    say(s, interrupt) {
      if (!S.voice || !s) return;
      if (s === this.last && clock - this.lastT < 3) return;
      this.last = s; this.lastT = clock;
      const br = window.KidsWall;
      if (br && br.speak && lang === 'ru') { try { if (br.speak(s, 0.95, 1.1, 1, !!interrupt)) return; } catch (e) {} }
      if (!('speechSynthesis' in window)) return;
      const voice = lang === 'kk' ? this.kk : this.v;
      if (lang === 'kk' && !voice) return; // казахского голоса нет — только текст на экране
      try {
        if (interrupt) speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(s);
        u.lang = lang === 'kk' ? 'kk-KZ' : 'ru-RU'; if (voice) u.voice = voice; u.rate = 0.95; u.pitch = 1.1;
        speechSynthesis.speak(u);
      } catch (e) {}
    }
  };
  if ('speechSynthesis' in window) { Voice.pick(); speechSynthesis.onvoiceschanged = () => Voice.pick(); }

  // ---------- звук: всё синтезируется, файлов нет ----------
  const Sfx = {
    a: null,
    init() {
      if (this.a || TEST) return;
      try {
        this.a = new (window.AudioContext || window.webkitAudioContext)();
        this.m = this.a.createGain(); this.m.gain.value = 0.7; this.m.connect(this.a.destination);
      } catch (e) { this.a = null; }
    },
    tone(f, d, type, v, f2, at) {
      const a = this.a; if (!a) return;
      const t0 = at || a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v || 0.3, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(g); g.connect(this.m); o.start(t0); o.stop(t0 + d + 0.05);
    },
    noise(d, v, freq, at) {
      const a = this.a; if (!a) return;
      const t0 = at || a.currentTime;
      if (!this.nb) { this.nb = a.createBuffer(1, a.sampleRate, a.sampleRate); const ch = this.nb.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = this.nb; f.type = 'bandpass'; f.frequency.value = freq || 2000; f.Q.value = 0.8;
      g.gain.setValueAtTime(v || 0.3, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      s.connect(f); f.connect(g); g.connect(this.m); s.start(t0); s.stop(t0 + d + 0.05);
    },
    later(dt) { return this.a ? this.a.currentTime + dt : 0; },
    pop() { this.noise(0.12, 0.6, 1500); this.tone(700, 0.12, 'triangle', 0.25, 180); },
    gold() { [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.25, 0, this.later(i * 0.08))); },
    good() { this.tone(660, 0.12, 'triangle', 0.25); this.tone(990, 0.2, 'triangle', 0.25, 0, this.later(0.09)); },
    bad() { this.tone(240, 0.3, 'sawtooth', 0.12, 110); },
    tick() { this.tone(880, 0.09, 'square', 0.1); },
    go() { this.tone(1320, 0.4, 'square', 0.12); },
    step() { this.tone(200, 0.06, 'sine', 0.25, 90); },
    whoosh() { this.noise(0.3, 0.25, 500); },
    win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.25, 'triangle', 0.25, 0, this.later(i * 0.12))); this.tone(1047, 0.7, 'triangle', 0.2, 0, this.later(0.5)); }
  };
  // весёлый ритм во время игры
  const Music = {
    timer: null,
    start(bpm) {
      this.stop(); if (!Sfx.a || !S.music) return;
      this.bpm = bpm || 120; this.next = Sfx.a.currentTime + 0.1; this.n = 0;
      this.timer = setInterval(() => this.sched(), 50);
    },
    stop() { if (this.timer) clearInterval(this.timer); this.timer = null; },
    sched() {
      const a = Sfx.a, e = 60 / this.bpm / 2;
      while (this.next < a.currentTime + 0.2) {
        const s = this.n % 32, root = [262, 220, 175, 196][Math.floor(s / 8)], at = this.next;
        if (s % 4 === 0) Sfx.tone(140, 0.16, 'sine', 0.35, 45, at);
        if (s % 4 === 2) Sfx.noise(0.04, 0.08, 7000, at);
        if (s % 2 === 0) Sfx.tone(root / 2, e * 1.6, 'triangle', 0.1, 0, at);
        if (Math.random() < 0.45) Sfx.tone(root * pick([1, 1.125, 1.25, 1.5, 1.667, 2]), e * 0.9, 'sine', 0.05, 0, at);
        this.next += e; this.n++;
      }
    }
  };

  // ---------- рисование ----------
  const FONT = "Nunito, 'Trebuchet MS', 'Segoe UI', sans-serif";
  function rr(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  }
  function txt(s, x, y, size, color, align, stroke) {
    ctx.font = '800 ' + Math.round(size) + 'px ' + FONT;
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    if (stroke !== false) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size * 0.16); ctx.strokeStyle = 'rgba(16,18,48,.85)'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y);
  }
  function fitTxt(s, x, y, size, maxW, color, align, stroke) {
    ctx.font = '800 ' + Math.round(size) + 'px ' + FONT;
    const w = ctx.measureText(s).width;
    txt(s, x, y, w > maxW ? size * maxW / w : size, color, align, stroke);
  }
  function wrap(s, maxW, size) {
    ctx.font = '800 ' + Math.round(size) + 'px ' + FONT;
    const words = s.split(' '), lines = []; let cur = '';
    words.forEach(w => { const n = cur ? cur + ' ' + w : w; if (ctx.measureText(n).width > maxW && cur) { lines.push(cur); cur = w; } else cur = n; });
    if (cur) lines.push(cur);
    return lines;
  }
  // плашка с текстом по центру
  function banner(s, y, size, color) {
    size = size || 46 * K;
    const lines = wrap(s, W * 0.86, size), lh = size * 1.2;
    let w = 0; ctx.font = '800 ' + Math.round(size) + 'px ' + FONT; lines.forEach(l => { w = Math.max(w, ctx.measureText(l).width); });
    const bh = lines.length * lh + size * 0.6;
    ctx.fillStyle = 'rgba(16,18,48,.62)'; rr(W / 2 - w / 2 - size * 0.7, y - bh / 2, w + size * 1.4, bh, bh * 0.3); ctx.fill();
    lines.forEach((l, i) => txt(l, W / 2, y - (lines.length - 1) * lh / 2 + i * lh, size, color || '#fff', 'center', false));
  }
  function star(x, y, r, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = r * 0.12; ctx.strokeStyle = 'rgba(16,18,48,.7)'; ctx.stroke();
  }
  function grad(c1, c2) { const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  const clouds = Array.from({ length: 6 }, () => ({ x: Math.random(), y: rnd(0.06, 0.4), s: rnd(0.7, 1.3), v: rnd(0.004, 0.012) }));
  function drawClouds(alpha) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = '#fff';
    clouds.forEach(c => {
      const x = ((c.x + clock * c.v) % 1.2 - 0.1) * W, y = c.y * H, r = 40 * K * c.s;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.arc(x + r, y - r * 0.4, r * 0.9, 0, 7); ctx.arc(x + r * 2, y, r * 0.8, 0, 7); ctx.fill();
    });
    ctx.restore();
  }
  // фигурка-образец (точки из Body.skeleton) в прямоугольнике
  function drawFigure(kp, x, y, w, h, color, glow) {
    const A = Body.aspect, P = kp.map(k => ({ x: k[0] * A, y: k[1] }));
    const N = Body.NAMES, I = n => N.indexOf(n);
    const bodyH = Math.abs(P[I('leftAnkle')].y - P[0].y) || 0.5, hr = bodyH * 0.09;
    let x0 = 1e9, x1 = -1e9, y0 = P[0].y - hr * 2.2, y1 = -1e9;
    P.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
    const s = Math.min(w / (x1 - x0 + hr * 2), h / (y1 - y0 + hr)) * 0.9;
    const ox = x + w / 2 - (x0 + x1) / 2 * s, oy = y + h / 2 - (y0 + y1) / 2 * s;
    const Q2 = i => ({ x: ox + P[i].x * s, y: oy + P[i].y * s });
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const lw = Math.max(4, hr * s * 0.9);
    const stroke = (col, wid) => {
      ctx.strokeStyle = col; ctx.lineWidth = wid;
      Body.BONES.forEach(b => { const a = Q2(I(b[0])), c = Q2(I(b[1])); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); });
      const sh = { x: (Q2(5).x + Q2(6).x) / 2, y: (Q2(5).y + Q2(6).y) / 2 };
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(Q2(0).x, Q2(0).y + hr * s * 0.6); ctx.stroke();
    };
    if (glow) stroke(glow, lw * 1.9);
    stroke(color, lw);
    const n = Q2(0); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(n.x, n.y - hr * s * 0.6, hr * s * 1.6, 0, 7); ctx.fill();
    ctx.restore();
  }
  // бегунок-колобок для гонки и «Прыг-скок»
  function runner(x, ground, r, color, st) {
    st = st || {};
    const air = st.air || 0, duck = st.duck ? 1 : 0, ph = st.phase || 0;
    const y = ground - r * (1.15 - duck * 0.35) - air * r * 2.4 + (st.hurt ? Math.sin(clock * 40) * r * 0.1 : 0);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, ground, r * (0.9 - air * 0.3), r * 0.18, 0, 0, 7); ctx.fill();
    ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.lineWidth = r * 0.26;
    const legs = duck ? 0.2 : 0.75;
    [-1, 1].forEach((d, i) => {
      const sw = air ? 0.2 * d : Math.sin(ph + i * Math.PI) * 0.6;
      ctx.beginPath(); ctx.moveTo(x + d * r * 0.3, y + r * 0.7);
      ctx.lineTo(x + d * r * 0.3 + sw * r * 0.7, y + r * (0.7 + legs * (air ? 0.4 : 1))); ctx.stroke();
    });
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, r * (1 + duck * 0.2), r * (1 - duck * 0.3), 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.35, r * 0.22, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + r * 0.28, y - r * 0.2, r * 0.26, 0, 7); ctx.arc(x + r * 0.72, y - r * 0.2, r * 0.22, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b2f'; ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.18, r * 0.12, 0, 7); ctx.arc(x + r * 0.78, y - r * 0.18, r * 0.1, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = r * 0.08;
    ctx.beginPath(); if (st.hurt) ctx.arc(x + r * 0.5, y + r * 0.35, r * 0.18, Math.PI * 1.1, Math.PI * 1.9); else ctx.arc(x + r * 0.5, y + r * 0.1, r * 0.2, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
  }
  function turtle(x, ground, r, ph) {
    const y = ground - r * 0.55;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x, ground, r * 1.1, r * 0.16, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7bc96f';
    [-0.6, 0.6].forEach((d, i) => { ctx.beginPath(); ctx.ellipse(x + d * r + Math.sin(ph + i * 3) * r * 0.12, ground - r * 0.12, r * 0.22, r * 0.14, 0, 0, 7); ctx.fill(); });
    ctx.beginPath(); ctx.ellipse(x + r * 1.15, y - r * 0.05, r * 0.36, r * 0.3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b2f'; ctx.beginPath(); ctx.arc(x + r * 1.28, y - r * 0.12, r * 0.07, 0, 7); ctx.fill();
    ctx.fillStyle = '#3f8f45'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#66b85c'; ctx.beginPath(); ctx.arc(x, y - r * 0.28, r * 0.22, 0, 7); ctx.arc(x - r * 0.5, y - r * 0.12, r * 0.16, 0, 7); ctx.arc(x + r * 0.5, y - r * 0.12, r * 0.16, 0, 7); ctx.fill();
    ctx.restore();
  }
  function balloon(x, y, r, col, gold) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2 * K;
    ctx.beginPath(); ctx.moveTo(x, y + r * 1.15); ctx.quadraticCurveTo(x - r * 0.25, y + r * 1.6, x + r * 0.1, y + r * 2.1); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, r * 0.88, r * 1.05, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - r * 0.14, y + r * 1.15); ctx.lineTo(x + r * 0.14, y + r * 1.15); ctx.lineTo(x, y + r * 1.0); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(x - r * 0.32, y - r * 0.4, r * 0.2, r * 0.32, -0.4, 0, 7); ctx.fill();
    if (gold) star(x, y + r * 0.05, r * 0.42, '#fff6c2');
    ctx.restore();
  }
  function log(x, ground, s) {
    ctx.save();
    ctx.fillStyle = '#8b5a2b'; rr(x - s * 1.1, ground - s * 0.95, s * 2.2, s * 0.95, s * 0.45); ctx.fill();
    ctx.fillStyle = '#c98b4f'; ctx.beginPath(); ctx.ellipse(x + s * 1.0, ground - s * 0.475, s * 0.28, s * 0.45, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.ellipse(x + s * 1.0, ground - s * 0.475, s * 0.14, s * 0.24, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }
  function bird(x, y, s) {
    const f = Math.sin(clock * 14) * 0.6;
    ctx.save();
    ctx.fillStyle = '#e84a5f'; ctx.beginPath(); ctx.ellipse(x, y, s * 0.8, s * 0.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ff7a8a'; ctx.beginPath(); ctx.moveTo(x - s * 0.1, y); ctx.lineTo(x + s * 0.4, y - s * (0.2 + f)); ctx.lineTo(x + s * 0.6, y); ctx.fill();
    ctx.fillStyle = '#ffb703'; ctx.beginPath(); ctx.moveTo(x - s * 0.75, y - s * 0.05); ctx.lineTo(x - s * 1.15, y + s * 0.08); ctx.lineTo(x - s * 0.75, y + s * 0.18); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x - s * 0.45, y - s * 0.15, s * 0.16, 0, 7); ctx.fill();
    ctx.fillStyle = '#1b1b2f'; ctx.beginPath(); ctx.arc(x - s * 0.5, y - s * 0.15, s * 0.08, 0, 7); ctx.fill();
    ctx.restore();
  }

  // ---------- эффекты: искры, конфетти, всплывающие надписи ----------
  let fx = [];
  function burst(x, y, col, n, speed) {
    for (let i = 0; i < (n || 16); i++) {
      const a = rnd(0, Math.PI * 2), v = rnd(0.3, 1) * (speed || 420) * K;
      fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120 * K, life: rnd(0.5, 0.9), col, r: rnd(5, 11) * K });
    }
  }
  function confetti() {
    const cols = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93', '#ff8a1f'];
    for (let i = 0; i < 90; i++) fx.push({ x: rnd(0, W), y: rnd(-H * 0.3, 0), vx: rnd(-60, 60) * K, vy: rnd(100, 260) * K, life: rnd(2, 3.5), col: pick(cols), r: rnd(6, 12) * K, sq: true, rot: rnd(0, 6) });
  }
  function floatText(s, x, y, col) { fx.push({ x, y, vx: 0, vy: -90 * K, life: 1.1, col, text: s }); }
  function updFx(dt) {
    fx.forEach(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.text) p.vy += (p.sq ? 30 : 600) * K * dt; if (p.rot != null) p.rot += dt * 5; });
    fx = fx.filter(p => p.life > 0);
  }
  function drawFx() {
    fx.forEach(p => {
      ctx.globalAlpha = clamp(p.life * 2, 0, 1);
      if (p.text) txt(p.text, p.x, p.y, 44 * K, p.col);
      else if (p.sq) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.col; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); }
      else { ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
    });
    ctx.globalAlpha = 1;
  }

  // ---------- кнопки, которые нажимаются рукой ----------
  function Btn(o) { return Object.assign({ prog: 0, hot: false, hold: 1.1 }, o); }
  function handOver(b) {
    let who = null;
    Body.active().forEach(p => p.hands.forEach(h => {
      if (h.c < 0.3) return;
      const K2 = p.kp, waist = (K2.leftShoulder.y + K2.rightShoulder.y + K2.leftHip.y + K2.rightHip.y) / 4;
      if (h.y > waist) return; // опущенная рука не нажимает
      const q = Body.px(h), m = Body.len(p.torso) * 0.15;
      if (q.x > b.x - m && q.x < b.x + b.w + m && q.y > b.y - m && q.y < b.y + b.h + m) who = p;
    }));
    return who;
  }
  let enterT = 0, focus = -1;
  function updBtns(btns, dt) {
    if (clock - enterT < 0.9) { btns.forEach(b => { b.prog = 0; b.hot = false; }); return; }
    for (const b of btns) {
      const p = handOver(b);
      b.hot = !!p;
      b.prog = p ? b.prog + dt / b.hold : Math.max(0, b.prog - dt * 2);
      if (b.prog >= 1) { b.prog = 0; Sfx.good(); b.fire(); return; }
    }
  }
  function drawBtn(b, i) {
    const f = focus === i;
    ctx.save();
    ctx.fillStyle = b.bg || '#ffffff'; ctx.globalAlpha = 0.95;
    rr(b.x, b.y, b.w, b.h, Math.min(b.w, b.h) * 0.22); ctx.fill();
    ctx.globalAlpha = 1;
    if (b.prog > 0) { ctx.fillStyle = 'rgba(255,255,255,.45)'; rr(b.x, b.y + b.h * (1 - b.prog), b.w, b.h * b.prog, Math.min(b.w, b.h) * 0.22); ctx.fill(); }
    ctx.lineWidth = (b.hot || f ? 8 : 4) * K; ctx.strokeStyle = b.hot ? '#ffe14d' : f ? '#7cf' : 'rgba(16,18,48,.5)';
    rr(b.x, b.y, b.w, b.h, Math.min(b.w, b.h) * 0.22); ctx.stroke();
    if (b.icon) b.icon(b.x + b.w / 2, b.y + b.h * (b.label ? 0.42 : 0.5), Math.min(b.w, b.h * (b.label ? 0.7 : 1)) * 0.36);
    if (b.label) fitTxt(b.label, b.x + b.w / 2, b.y + b.h * (b.icon ? 0.84 : 0.5), (b.fs || 34) * K, b.w * 0.88, b.fg || '#1d2a5a', 'center', false);
    ctx.restore();
  }
  function homeBtn() {
    const s = 96 * K;
    return Btn({ x: 18 * K, y: 18 * K, w: s, h: s, hold: 1.5, bg: '#fff', fire: () => go(Menu), icon: (x, y, r) => {
      ctx.fillStyle = '#ff8a1f'; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x, y - r); ctx.lineTo(x + r, y); ctx.fill();
      ctx.fillRect(x - r * 0.7, y, r * 1.4, r * 0.85); ctx.fillStyle = '#fff'; ctx.fillRect(x - r * 0.2, y + r * 0.3, r * 0.4, r * 0.55);
    } });
  }
  function drawCursors() {
    Body.active().forEach(p => p.hands.forEach(h => {
      if (h.c < 0.3) return;
      const q = Body.px(h), r = Math.max(14, Body.len(p.torso) * 0.2);
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill();
      ctx.lineWidth = Math.max(4, r * 0.35); ctx.strokeStyle = p.color; ctx.stroke();
    }));
  }
  function drawPlayers(alpha, seg) { Body.active().forEach(p => Body.draw(ctx, p, { alpha: alpha == null ? 0.92 : alpha, segColors: seg ? seg(p) : null })); }
  function chips(slots, score) {
    [...slots].sort().forEach((s, i) => {
      const w = 220 * K, h = 70 * K, x = i === 0 ? 132 * K : W - w - 24 * K, y = 30 * K;
      ctx.fillStyle = Body.COLORS[s]; rr(x, y, w, h, h / 2); ctx.fill();
      txt(t('player', s + 1), x + h * 0.4, y + h / 2, 26 * K, '#fff', 'left', false);
      txt(String(score[s] || 0), x + w - h * 0.45, y + h / 2, 44 * K, '#fff', 'right', false);
    });
  }
  function timerPill(sec) {
    const s = Math.max(0, Math.ceil(sec)), str = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    const w = 150 * K, h = 64 * K;
    ctx.fillStyle = s <= 5 ? '#ff595e' : 'rgba(16,18,48,.6)'; rr(W / 2 - w / 2, 32 * K, w, h, h / 2); ctx.fill();
    txt(str, W / 2, 32 * K + h / 2, 40 * K, '#fff', 'center', false);
  }

  // ---------- сцены ----------
  let scene = null;
  function go(sc, arg) {
    if (scene && scene.exit) scene.exit();
    scene = sc; enterT = clock; focus = -1;
    sc.enter(arg);
  }

  const Lobby = {
    name: 'lobby',
    enter() { this.msg = ''; this.ready = 0; this.stable = 0; this.said = ''; this.btns = []; },
    layout() {
      const w = 340 * K, h = 110 * K;
      this.btns = [Btn({ x: W / 2 - w / 2, y: H - h - 40 * K, w, h, label: t('start'), fs: 44, bg: '#ffca3a', fire: () => go(Menu) })];
    },
    update(dt) {
      if (!this.btns.length) this.layout();
      let msg;
      const ps = Body.active();
      if (Body.status === 'model') msg = 'loadingModel';
      else if (Body.status === 'error') msg = Body.error && /model|fetch|wasm|import|load/i.test(String(Body.error.message || Body.error)) ? 'errModel' : 'errCam';
      else if (Body.status !== 'running') msg = 'loadingCam';
      else if (!ps.length) msg = 'standInFront';
      else {
        msg = ps.some(p => p.full) ? 'raiseHands' : 'stepBack';
        this.ready = ps.some(p => p.handsUp) ? this.ready + dt : 0;
        if (this.ready > 0.35 && clock - enterT > 0.8) { Sfx.good(); go(Menu); return; }
      }
      if (msg !== this.msg) { this.msg = msg; this.stable = 0; }
      this.stable += dt;
      if (Body.status === 'running' && this.stable > 0.8 && this.said !== msg) { this.said = msg; Voice.say(t(msg), true); }
      updBtns(this.btns, dt);
    },
    draw() {
      grad('#24306e', '#4b2a86');
      if (S.video) Body.drawVideo(ctx, 0.55);
      drawPlayers();
      txt(t('title'), W / 2, 70 * K, 64 * K, '#ffe14d');
      banner(t(this.msg || 'loadingCam'), H * 0.2, 46 * K);
      const ps = Body.active();
      ps.forEach(p => {
        const q = Body.px(p.center);
        ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(q.x - 95 * K, q.y - 27 * K, 190 * K, 54 * K, 27 * K); ctx.fill();
        txt(t('player', p.slot + 1), q.x, q.y, 28 * K, p.color, 'center', false);
      });
      this.btns.forEach(drawBtn);
    }
  };

  const GAMES = ['balloons', 'pose', 'race', 'jump'];
  const ICONS = {
    balloons(x, y, r) { balloon(x - r * 0.55, y + r * 0.1, r * 0.42, '#ff595e'); balloon(x + r * 0.5, y - r * 0.05, r * 0.46, '#1982c4'); balloon(x, y - r * 0.35, r * 0.5, '#ffca3a', true); },
    pose(x, y, r) { drawFigure(Body.skeleton(Body.POSE_SKEL.star), x - r, y - r, r * 2, r * 2, '#6a4c93'); },
    race(x, y, r) {
      ctx.strokeStyle = '#1982c4'; ctx.lineWidth = r * 0.08; ctx.lineCap = 'round';
      [0, 1, 2].forEach(i => { ctx.beginPath(); ctx.moveTo(x - r * 1.1, y - r * 0.3 + i * r * 0.3); ctx.lineTo(x - r * 0.6, y - r * 0.3 + i * r * 0.3); ctx.stroke(); });
      runner(x + r * 0.1, y + r * 0.85, r * 0.55, '#2f8cff', { phase: clock * 12 });
    },
    jump(x, y, r) { log(x + r * 0.55, y + r * 0.8, r * 0.35); bird(x + r * 0.6, y - r * 0.55, r * 0.35); runner(x - r * 0.45, y + r * 0.8, r * 0.4, '#ff8a1f', { air: 0.5 + Math.sin(clock * 4) * 0.3 }); }
  };
  const TILE_BG = { balloons: '#ffe9ef', pose: '#efe6ff', race: '#e3f2ff', jump: '#fff1dc' };

  const Menu = {
    name: 'menu',
    enter() { this.layout(); Voice.say(t('choose'), true); },
    layout() {
      const port = H > W, n = GAMES.length, gap = 26 * K;
      const cols = port ? 2 : 4, rows = Math.ceil(n / cols);
      const tw = Math.min((W - gap * (cols + 1)) / cols, port ? W * 0.44 : 330 * K), th = Math.min(tw * 1.05, (H * (port ? 0.4 : 0.34) - gap * (rows - 1)) / rows);
      const x0 = W / 2 - (cols * tw + (cols - 1) * gap) / 2, y0 = H * 0.14;
      this.btns = GAMES.map((id, i) => Btn({
        id, x: x0 + (i % cols) * (tw + gap), y: y0 + Math.floor(i / cols) * (th + gap), w: tw, h: th, bg: TILE_BG[id],
        label: t(id), fs: 32, icon: ICONS[id], fire: () => go(Play, DEFS[id])
      }));
      const lw = 230 * K, lh = 78 * K;
      this.btns.push(Btn({ id: 'lang', x: W - lw - 20 * K, y: 20 * K, w: lw, h: lh, label: t('langName'), fs: 30, bg: '#fff', hold: 1.3, fire: () => setLang(lang === 'ru' ? 'kk' : 'ru') }));
      this.btns.push(Btn({ id: 'video', x: 20 * K, y: 20 * K, w: lw * 0.8, h: lh, label: t('video') + (S.video ? ' ✓' : ' ✗'), fs: 30, bg: '#fff', hold: 1.3, fire: () => { S.video = !S.video; store.set('video', S.video); this.layout(); } }));
    },
    update(dt) { updBtns(this.btns, dt); },
    draw() {
      grad('#1d3b8f', '#5a2a8f');
      if (S.video) Body.drawVideo(ctx, 0.3);
      drawPlayers(0.55);
      const side = this.btns[this.btns.length - 1];
      fitTxt(t('choose'), W / 2, H > W ? side.y + side.h + 40 * K : H * 0.07, 40 * K, H > W ? W * 0.92 : W - 2 * (side.w + 50 * K), '#fff');
      this.btns.forEach(drawBtn);
      drawCursors();
    }
  };

  // общий ход игры: заставка → 3-2-1 → игра → итог
  const Play = {
    name: 'play',
    enter(def) {
      this.def = def; this.g = def.make(); this.phase = 'intro'; this.pt = 0; this.empty = 0; this.paused = false;
      this.btns = [homeBtn()]; fx = [];
      Voice.say(t(def.id) + '. ' + t(def.id + '_hint'), true);
    },
    exit() { Music.stop(); },
    update(dt) {
      const g = this.g;
      this.pt += dt;
      updBtns(this.btns, dt);
      if (scene !== this) return;
      if (this.phase === 'intro' && this.pt > 3.4 * SP) { this.phase = 'count'; this.pt = 0; this.cnt = 4; }
      else if (this.phase === 'count') {
        const n = 3 - Math.floor(this.pt / (0.8 * SP));
        if (n !== this.cnt && n > 0) { this.cnt = n; Sfx.tick(); }
        if (this.pt >= 2.4 * SP) { this.phase = 'play'; this.pt = 0; Sfx.go(); Voice.say(t('go')); if (g.begin) g.begin(); Music.start(this.def.bpm); }
      } else if (this.phase === 'play') {
        this.empty = Body.active().length ? 0 : this.empty + dt;
        const was = this.paused;
        this.paused = this.empty > 1.5;
        if (this.paused && !was) { Music.stop(); Voice.say(t('where'), true); }
        if (!this.paused && was) Music.start(this.def.bpm);
        if (!this.paused) {
          g.update(dt);
          if (g.done) { this.phase = 'end'; this.pt = 0; Music.stop(); Sfx.win(); Voice.say(g.doneText || t('timeUp'), true); }
        }
      } else if (this.phase === 'end' && this.pt > 1.8 * SP) { go(Results, g); return; }
      if (this.phase !== 'play' && g.idle) g.idle(dt);
    },
    draw() {
      const g = this.g;
      g.draw(this.phase);
      if (g.slots && g.score) chips(g.slots, g.score);
      if (g.left != null && this.phase === 'play') timerPill(g.left);
      if (g.hud) g.hud();
      this.btns.forEach(drawBtn);
      if (this.phase === 'intro') {
        ctx.fillStyle = 'rgba(16,18,48,.55)'; ctx.fillRect(0, 0, W, H);
        const s = Math.min(W, H) * 0.22;
        ICONS[this.def.id](W / 2, H * 0.36, s);
        txt(t(this.def.id), W / 2, H * 0.62, 78 * K, '#ffe14d');
        banner(t(this.def.id + '_hint'), H * 0.76, 40 * K);
      } else if (this.phase === 'count') {
        const n = Math.max(1, 3 - Math.floor(this.pt / (0.8 * SP))), f = (this.pt / (0.8 * SP)) % 1;
        txt(String(n), W / 2, H / 2, (200 + 80 * (1 - f)) * K, '#ffe14d');
      } else if (this.phase === 'end') banner(g.doneText || t('timeUp'), H * 0.45, 70 * K, '#ffe14d');
      if (this.paused) banner(t('where'), H * 0.5, 50 * K);
    },
    tap(x, y) { if (this.phase === 'play' && this.g.tap) this.g.tap(x, y); }
  };

  const Results = {
    name: 'results',
    enter(g) {
      this.g = g; this.r = g.result(); this.t = 0;
      confetti(); Voice.say(this.r.say, true);
      const w = 300 * K, h = 120 * K, y = H * 0.19;
      this.btns = [
        Btn({ id: 'again', x: W / 2 - w - 30 * K, y, w, h, label: t('again'), fs: 40, bg: '#8ac926', fg: '#fff', hold: 1.2, fire: () => go(Play, DEFS[g.id]) }),
        Btn({ id: 'menu', x: W / 2 + 30 * K, y, w, h, label: t('menu'), fs: 40, bg: '#1982c4', fg: '#fff', hold: 1.2, fire: () => go(Menu) })
      ];
    },
    update(dt) { this.t += dt; updBtns(this.btns, dt); if (scene === this && this.t > 40) go(Menu); },
    draw() {
      grad('#2b2f7a', '#7a2b6e');
      if (S.video) Body.drawVideo(ctx, 0.25);
      drawPlayers(0.45);
      txt(this.r.title, W / 2, H * 0.09, 60 * K, '#ffe14d');
      const L = this.r.lines, cw = Math.min(380 * K, W * 0.42), ch = H * 0.4, gap = 40 * K;
      const x0 = W / 2 - (L.length * cw + (L.length - 1) * gap) / 2;
      L.forEach((l, i) => {
        const x = x0 + i * (cw + gap), y = H * 0.5;
        ctx.fillStyle = l.color; rr(x, y, cw, ch, 30 * K); ctx.fill();
        txt(l.name, x + cw / 2, y + ch * 0.16, 36 * K, '#fff', 'center', false);
        txt(String(l.value), x + cw / 2, y + ch * 0.47, 100 * K, '#fff');
        if (l.unit) txt(l.unit, x + cw / 2, y + ch * 0.68, 28 * K, '#fff', 'center', false);
        for (let s = 0; s < 3; s++) star(x + cw / 2 + (s - 1) * 62 * K, y + ch * 0.86, 26 * K, s < l.stars ? '#ffe14d' : 'rgba(255,255,255,.3)');
        if (l.crown) { ctx.fillStyle = '#ffe14d'; ctx.beginPath(); const cx = x + cw / 2, cy = y - 10 * K, s = 44 * K; ctx.moveTo(cx - s, cy); ctx.lineTo(cx - s, cy - s * 0.9); ctx.lineTo(cx - s * 0.5, cy - s * 0.4); ctx.lineTo(cx, cy - s * 1.1); ctx.lineTo(cx + s * 0.5, cy - s * 0.4); ctx.lineTo(cx + s, cy - s * 0.9); ctx.lineTo(cx + s, cy); ctx.fill(); }
      });
      this.btns.forEach(drawBtn);
      drawCursors();
    }
  };

  // итог для игр «кто больше набрал»
  function scoreResult(g, unit, starsFor) {
    const slots = [...g.slots].sort();
    if (!slots.length) slots.push(0);
    const best = Math.max(...slots.map(s => g.score[s] || 0));
    const winners = slots.filter(s => (g.score[s] || 0) === best);
    let title = t('well');
    if (slots.length > 1) title = winners.length > 1 ? t('tie') : t('win', winners[0] + 1);
    return {
      title, say: title,
      lines: slots.map(s => ({ name: t('player', s + 1), color: Body.COLORS[s], value: g.score[s] || 0, unit, stars: starsFor(g.score[s] || 0), crown: slots.length > 1 && winners.length === 1 && winners[0] === s }))
    };
  }
  const trackSlots = g => Body.active().forEach(p => g.slots.add(p.slot));

  // ---------- игры ----------
  const BALLOON_COLORS = ['#ff595e', '#ff924c', '#8ac926', '#1982c4', '#6a4c93', '#ff6fb5', '#2ec4b6'];
  const DEFS = {
    balloons: {
      id: 'balloons', bpm: 124,
      make: () => ({
        id: 'balloons', dur: DUR(60), left: DUR(60), score: [0, 0], slots: new Set(), list: [], spawn: 0.3,
        begin() { trackSlots(this); },
        add() {
          const r = 64 * K * rnd(0.9, 1.15), gold = Math.random() < 0.08, k = 1 - this.left / this.dur;
          this.list.push({ x0: rnd(0.1, 0.9) * W, x: 0, y: H + r * 1.3, r, vy: -rnd(120, 175) * K * (1 + k * 0.6), t: rnd(0, 6), wf: rnd(1, 2), wa: rnd(10, 30) * K, col: gold ? '#ffd23f' : pick(BALLOON_COLORS), gold });
        },
        popAt(b, slot) {
          b.dead = true; this.score[slot] += b.gold ? 3 : 1;
          burst(b.x, b.y, b.col, b.gold ? 30 : 16); floatText(b.gold ? '+3' : '+1', b.x, b.y - b.r, Body.COLORS[slot]);
          if (b.gold) Sfx.gold(); else Sfx.pop();
        },
        update(dt) {
          trackSlots(this);
          this.left -= dt; if (this.left <= 0) { this.done = true; return; }
          this.spawn -= dt;
          if (this.spawn <= 0) { this.add(); this.spawn = (0.85 - 0.4 * (1 - this.left / this.dur)) * rnd(0.7, 1.3) / Math.max(1, this.slots.size * 0.8); }
          this.list.forEach(b => {
            b.t += dt; b.y += b.vy * dt; b.x = b.x0 + Math.sin(b.t * b.wf) * b.wa;
            if (b.y < H - b.r * 0.2) { const hit = Body.touch(b.x, b.y, b.r * 0.85, { feet: true }); if (hit) this.popAt(b, hit.player.slot); }
            if (b.y < -b.r * 2.5) b.dead = true;
          });
          this.list = this.list.filter(b => !b.dead);
        },
        tap(x, y) { const b = this.list.find(b => Math.hypot(b.x - x, b.y - y) < b.r * 1.1); if (b) { this.slots.add(0); this.popAt(b, 0); } },
        draw() {
          grad('#7cc6ff', '#d8f0ff'); drawClouds(0.8);
          if (S.video) Body.drawVideo(ctx, 0.38);
          this.list.forEach(b => balloon(b.x, b.y, b.r, b.col, b.gold));
          drawPlayers(0.9); drawFx();
        },
        result() { return scoreResult(this, t('points'), s => s >= 30 ? 3 : s >= 15 ? 2 : 1); }
      })
    },

    pose: {
      id: 'pose', bpm: 100,
      make: () => ({
        id: 'pose', score: [0, 0], slots: new Set(), i: -1, n: 6, ok: [false, false], hold: [0, 0], reveal: 0, tl: 0, limit: 1,
        order: ['handsUp'].concat(shuffle(['plane', 'star', 'strong', 'heron', 'rocket', 'hello']).slice(0, 5)),
        begin() { trackSlots(this); this.next(); },
        next() {
          this.i++;
          if (this.i >= this.n) { this.done = true; this.doneText = pick(t('great')); return; }
          this.cur = this.order[this.i]; this.limit = this.tl = Math.max(4.5, 7 - this.i * 0.4);
          this.hold = [0, 0]; this.ok = [false, false]; this.reveal = 0; this.place();
          Sfx.whoosh(); Voice.say(t('pose_' + this.cur) + '! ' + t('say_' + this.cur), true);
        },
        update(dt) {
          trackSlots(this);
          const ps = Body.active();
          ps.forEach(p => { p._m = Body.match(p, this.cur); });
          if (this.reveal > 0) { this.reveal -= dt; if (this.reveal <= 0) this.next(); return; }
          this.tl -= dt;
          ps.forEach(p => {
            if (this.ok[p.slot]) return;
            if (p._m.score >= 0.72) {
              this.hold[p.slot] += dt;
              if (this.hold[p.slot] >= 0.5) {
                this.ok[p.slot] = true; this.score[p.slot]++;
                const q = Body.px(p.kp.nose); burst(q.x, q.y, '#8ac926', 24); floatText(pick(t('great')), q.x, q.y - 120 * K, '#8ac926'); Sfx.good();
              }
            } else this.hold[p.slot] = Math.max(0, this.hold[p.slot] - dt * 0.5);
          });
          const all = ps.length > 0 && ps.every(p => this.ok[p.slot]);
          if (all || this.tl <= 0) this.reveal = all ? 1.2 : 1.6;
        },
        idle() { Body.active().forEach(p => { p._m = null; }); },
        card() { const cw = Math.min(W * 0.26, H * 0.36), ch = cw * 1.1; return { cw, ch }; },
        place() { // слева, по центру или справа — где меньше всего закрывает голову и руки игроков
          const { cw, ch } = this.card(), y = H * 0.15, m = W * 0.03;
          const opts = [W / 2 - cw / 2, m, W - cw - m];
          const cost = x => Body.active().reduce((s, p) => {
            const a = Body.px(p.kp.nose), T = Body.len(p.torso), x0 = a.x - T * 1.1, x1 = a.x + T * 1.1;
            return s + Math.max(0, Math.min(x + cw, x1) - Math.max(x, x0));
          }, 0);
          let best = opts[0], bc = 1e9;
          opts.forEach(x => { const c = cost(x) + (x === opts[0] ? -1 : 0); if (c < bc) { bc = c; best = x; } });
          this.cx = best; this.cy = y;
        },
        draw(phase) {
          grad('#3a1c71', '#d76d77');
          ctx.fillStyle = 'rgba(255,255,255,.07)';
          for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(W * (0.1 + i * 0.16), 0); ctx.lineTo(W * (0.02 + i * 0.16), H); ctx.lineTo(W * (0.14 + i * 0.16), H); ctx.fill(); }
          if (S.video) Body.drawVideo(ctx, 0.3);
          this.drawPlayersPose();
          if (phase === 'play' && this.cur) {
            const { cw, ch } = this.card(), x = this.cx, y = this.cy;
            ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(x, y, cw, ch, 24 * K); ctx.fill();
            drawFigure(Body.skeleton(Body.POSE_SKEL[this.cur]), x + cw * 0.08, y + cw * 0.04, cw * 0.84, ch * 0.72, '#6a4c93', 'rgba(106,76,147,.18)');
            txt(t('pose_' + this.cur), x + cw / 2, y + ch * 0.86, 40 * K, '#6a4c93', 'center', false);
            const k = clamp(this.tl / this.limit, 0, 1);
            ctx.fillStyle = 'rgba(16,18,48,.3)'; rr(x + 20 * K, y + ch - 16 * K, cw - 40 * K, 10 * K, 5 * K); ctx.fill();
            ctx.fillStyle = k > 0.3 ? '#8ac926' : '#ff595e'; rr(x + 20 * K, y + ch - 16 * K, (cw - 40 * K) * k, 10 * K, 5 * K); ctx.fill();
            txt(t('of', this.i + 1, this.n), W / 2, 64 * K, 34 * K, '#fff');
          }
          drawFx();
        },
        drawPlayersPose() {
          const green = '#8ac926';
          drawPlayers(0.95, p => {
            const m = p._m; if (!m) return null;
            if (this.ok[p.slot]) return { leftShoulder: green, rightShoulder: green, leftHip: green, rightHip: green, leftElbow: green, rightElbow: green, leftWrist: green, rightWrist: green, leftKnee: green, rightKnee: green };
            const c = {};
            if (m.arms[0] > 0.6) c.leftElbow = c.leftWrist = green;
            if (m.arms[1] > 0.6) c.rightElbow = c.rightWrist = green;
            if (m.legs) c.leftKnee = c.rightKnee = c.leftAnkle = c.rightAnkle = green;
            return c;
          });
          Body.active().forEach(p => {
            if (!this.ok[p.slot]) return;
            const q = Body.px(p.kp.nose), s = 46 * K;
            ctx.strokeStyle = '#8ac926'; ctx.lineWidth = 16 * K; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(q.x - s, q.y - 3.2 * s); ctx.lineTo(q.x - s * 0.2, q.y - 2.4 * s); ctx.lineTo(q.x + s * 1.2, q.y - 4 * s); ctx.stroke();
          });
        },
        result() { return scoreResult(this, t('of', '', this.n).trim(), s => s >= 5 ? 3 : s >= 3 ? 2 : 1); }
      })
    },

    race: {
      id: 'race', bpm: 150,
      make: () => ({
        id: 'race', goal: Q.has('goal') ? +Q.get('goal') : 40, pos: [0, 0], base: [0, 0], score: [0, 0], slots: new Set(), turtle: null, el: 0, ph: [0, 0],
        begin() {
          trackSlots(this);
          Body.players.forEach(p => { this.base[p.slot] = p.steps; });
          if (this.slots.size <= 1) { this.turtle = { pos: 0, speed: this.goal / 24 }; Voice.say(t('beatTurtle')); }
        },
        update(dt) {
          this.el += dt;
          Body.active().forEach(p => {
            if (!this.slots.has(p.slot)) { this.slots.add(p.slot); this.base[p.slot] = p.steps; }
            if (p.steps < this.base[p.slot]) this.base[p.slot] = p.steps;
            const n = Math.min(this.goal, this.pos[p.slot] + (p.steps - this.base[p.slot]));
            this.base[p.slot] = p.steps;
            if (n > this.pos[p.slot]) { this.pos[p.slot] = n; Sfx.step(); }
            this.ph[p.slot] += dt * Math.min(18, p.cadence * 4);
          });
          this.score = this.pos.slice();
          if (this.turtle) this.turtle.pos = Math.min(this.goal, this.turtle.pos + this.turtle.speed * dt);
          const fin = [...this.slots].filter(s => this.pos[s] >= this.goal);
          if (fin.length) { this.winner = fin.sort((a, b) => this.pos[b] - this.pos[a])[0]; this.done = true; this.doneText = t('finish'); }
          else if (this.turtle && this.turtle.pos >= this.goal) { this.winner = 'turtle'; this.done = true; this.doneText = t('finish'); }
          else if (this.el > 120) { this.done = true; }
        },
        lanes() {
          const L = [...this.slots].sort().map(s => ({ slot: s }));
          if (!L.length) L.push({ slot: 0 });
          if (this.turtle) L.push({ turtle: true });
          return L;
        },
        draw() {
          grad('#8fd3ff', '#e9f8ff'); drawClouds(0.9);
          ctx.fillStyle = '#9be27a'; ctx.beginPath(); ctx.moveTo(0, H * 0.42);
          for (let x = 0; x <= W; x += W / 8) ctx.quadraticCurveTo(x + W / 16, H * (0.33 + Math.sin(x) * 0.02), x + W / 8, H * 0.42);
          ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
          if (S.video) Body.drawVideo(ctx, 0.2);
          drawPlayers(0.5);
          const L = this.lanes(), top = H * 0.44, lh = (H * 0.54) / L.length, x0 = W * 0.1, x1 = W * 0.86;
          L.forEach((l, i) => {
            const y = top + i * lh;
            ctx.fillStyle = i % 2 ? '#d9534f' : '#e0645c'; ctx.fillRect(0, y, W, lh);
            ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 4 * K; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
            for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? '#fff' : '#1b1b2f'; ctx.fillRect(x1 + 20 * K, y + k * lh / 8, 22 * K, lh / 8); ctx.fillRect(x1 + 42 * K, y + ((k + 1) % 8) * lh / 8, 22 * K, lh / 8); }
            const r = Math.min(lh * 0.28, 70 * K), ground = y + lh * 0.86;
            if (l.turtle) { turtle(x0 + (x1 - x0) * this.turtle.pos / this.goal, ground, r * 1.1, clock * 6); txt(t('turtle'), 20 * K, y + 30 * K, 28 * K, '#fff', 'left'); }
            else {
              const p = Body.players[l.slot];
              runner(x0 + (x1 - x0) * this.pos[l.slot] / this.goal, ground, r, Body.COLORS[l.slot], { phase: this.ph[l.slot], air: p.present && p.cadence > 0.5 ? Math.abs(Math.sin(this.ph[l.slot])) * 0.15 : 0 });
              txt(t('player', l.slot + 1) + ' · ' + this.pos[l.slot] + '/' + this.goal, 20 * K, y + 30 * K, 28 * K, '#fff', 'left');
            }
          });
          drawFx();
        },
        result() {
          const slots = [...this.slots].sort(); if (!slots.length) slots.push(0);
          let title;
          if (this.turtle) title = this.winner === 'turtle' ? t('turtleWon') : this.winner != null ? t('youWon') : t('well');
          else title = this.winner != null ? t('win', this.winner + 1) : t('well');
          return {
            title, say: title,
            lines: slots.map(s => ({ name: t('player', s + 1), color: Body.COLORS[s], value: this.pos[s] + '/' + this.goal, stars: this.winner === s ? 3 : this.pos[s] >= this.goal * 0.6 ? 2 : 1, crown: this.winner === s }))
          };
        }
      })
    },

    jump: {
      id: 'jump', bpm: 132,
      make: () => ({
        id: 'jump', dur: DUR(50), left: DUR(50), score: [0, 0], miss: [0, 0], slots: new Set(), obs: [], spawn: 1.2, n: 0, jt: [-9, -9], st: [-9, -9], hurt: [0, 0], cues: 0,
        begin() { trackSlots(this); },
        speed() { return W * 0.3 * (1 + 0.35 * (1 - this.left / this.dur)); },
        update(dt) {
          trackSlots(this);
          Body.active().forEach(p => { if (p.has('jump')) this.jt[p.slot] = clock; if (p.has('squat')) this.st[p.slot] = clock; });
          this.left -= dt;
          if (this.left <= 0 && !this.obs.length) { this.done = true; return; }
          this.spawn -= dt;
          if (this.spawn <= 0 && this.left > 2.5) {
            const type = this.n < 2 ? 'log' : this.n < 4 ? 'bird' : Math.random() < 0.55 ? 'log' : 'bird';
            this.obs.push({ type, x: W + 80 * K, res: {} }); this.n++;
            this.spawn = Math.max(1.4, 2.6 - 1.1 * (1 - this.left / this.dur)) * rnd(0.85, 1.15);
          }
          const cx = W * 0.22, v = this.speed();
          this.obs.forEach(o => {
            o.x -= v * dt;
            if (!o.cued && o.x - cx < v * 1.1) {
              o.cued = true; this.cues++;
              if (this.cues <= 4 || this.cues % 3 === 0) Voice.say(t(o.type === 'log' ? 'doJump' : 'doSquat'), true); else Sfx.tick();
            }
            [...this.slots].forEach(s => {
              if (o.res[s] || o.x > cx) return;
              const p = Body.players[s];
              if (!p.present) { o.res[s] = 'skip'; return; }
              const ok = o.type === 'log' ? (p.inAir || clock - this.jt[s] < 0.7) : (p.squatting || clock - this.st[s] < 0.6);
              o.res[s] = ok ? 'ok' : 'bad';
              const ly = this.laneY(s);
              if (ok) { this.score[s]++; Sfx.good(); burst(cx, ly - 60 * K, '#ffe14d', 14); floatText('+1', cx, ly - 140 * K, Body.COLORS[s]); }
              else { this.miss[s]++; this.hurt[s] = 0.6; Sfx.bad(); }
            });
          });
          this.obs = this.obs.filter(o => o.x > -120 * K);
          this.hurt = this.hurt.map(h => Math.max(0, h - dt));
        },
        laneList() { const L = [...this.slots].sort(); return L.length ? L : [0]; },
        laneY(s) { const L = this.laneList(), i = Math.max(0, L.indexOf(s)), lh = H * 0.7 / L.length; return H * 0.28 + i * lh + lh * 0.86; },
        draw() {
          grad('#ffb56b', '#ffe8c2');
          ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.arc(W * 0.8, H * 0.18, 70 * K, 0, 7); ctx.fill();
          if (S.video) Body.drawVideo(ctx, 0.22);
          drawPlayers(0.45);
          const L = this.laneList(), lh = H * 0.7 / L.length, cx = W * 0.22;
          L.forEach((s, i) => {
            const top = H * 0.28 + i * lh, ground = top + lh * 0.86, r = Math.min(lh * 0.16, 56 * K);
            ctx.fillStyle = '#7cc46b'; ctx.fillRect(0, ground, W, lh * 0.14 + 2);
            ctx.fillStyle = '#5aa04b'; ctx.fillRect(0, ground, W, 6 * K);
            this.obs.forEach(o => {
              if (o.type === 'log') log(o.x, ground, r * 1.0);
              else bird(o.x, ground - r * 3.1, r * 0.9);
              if (o.x - cx < this.speed() * 1.1 && o.x > cx) {
                const up = o.type === 'log', ax = o.x, ay = up ? ground - r * 2.6 : ground - r * 1.4;
                ctx.fillStyle = up ? '#2f8cff' : '#ff595e'; ctx.beginPath();
                if (up) { ctx.moveTo(ax, ay - r); ctx.lineTo(ax - r * 0.6, ay); ctx.lineTo(ax + r * 0.6, ay); } else { ctx.moveTo(ax, ay + r); ctx.lineTo(ax - r * 0.6, ay); ctx.lineTo(ax + r * 0.6, ay); }
                ctx.fill();
              }
            });
            const p = Body.players[s];
            const air = p.present && p.inAir ? 1 : clamp(1 - (clock - this.jt[s]) / 0.5, 0, 1) * (clock - this.jt[s] < 0.5 ? Math.sin((clock - this.jt[s]) / 0.5 * Math.PI) : 0);
            runner(cx, ground, r, Body.COLORS[s], { phase: clock * 10, air: Math.max(p.inAir ? 0.9 : 0, air), duck: p.present && p.squatting, hurt: this.hurt[s] > 0 });
            txt(t('player', s + 1), 20 * K, top + 36 * K, 28 * K, '#fff', 'left');
          });
          drawFx();
        },
        result() {
          return scoreResult(this, t('points'), s => { const n = Math.max(1, this.n); return s >= n * 0.8 ? 3 : s >= n * 0.5 ? 2 : 1; });
        }
      })
    }
  };

  // ---------- демо и тесты: боты играют сами ----------
  const ONCE = { once: true };
  const Auto = {
    on: Q.has('auto'), k: 0,
    toFrame(x, y) { const v = Body.view; return { x: (x - v.ox) / v.dw, y: (y - v.oy) / v.dh }; },
    reach(b, x, y) {
      const f = this.toFrame(x, y);
      if (Math.abs(b.cx - f.x) > 0.08) { if (b.a !== 'walk' || b.arg.x !== f.x) b.act('walk', { x: f.x }); }
      else if (b.a !== 'reach' || b.arg.x !== f.x || b.arg.y !== f.y) b.act('reach', f);
    },
    tick() {
      if (!this.on || Body.source !== Body.sim) return;
      const bots = Body.sim.bots;
      if (!bots.length) return;
      const set = (b, a, arg) => { if (b.a !== a || (arg && b.arg !== arg)) b.act(a, arg); };
      if (scene === Lobby) bots.forEach(b => set(b, 'handsUp'));
      else if (scene === Menu) {
        const id = GAMES[this.k % GAMES.length], btn = Menu.btns.find(b => b.id === id);
        bots.forEach((b, i) => { if (i === 0) this.reach(b, btn.x + btn.w / 2, btn.y + btn.h / 2); else set(b, 'idle'); });
      } else if (scene === Results) {
        const btn = Results.btns[1];
        bots.forEach((b, i) => { if (i === 0 && Results.t > 1.5) this.reach(b, btn.x + btn.w / 2, btn.y + btn.h / 2); else if (i) set(b, 'idle'); });
        if (!this.moved) { this.moved = true; this.k++; }
      } else if (scene === Play) {
        this.moved = false;
        const g = Play.g, ph = Play.phase;
        if (ph !== 'play') { bots.forEach(b => set(b, 'idle')); return; }
        bots.forEach((b, i) => {
          const p = Body.players.find(q => q.present && Math.abs(q.center.x - b.cx) < 0.15);
          if (g.id === 'balloons') {
            const half = bots.length > 1 ? (i === 0 ? [0, W / 2] : [W / 2, W]) : [0, W];
            const tgt = g.list.filter(x => x.x > half[0] && x.x < half[1] && x.y < H * 0.75 && x.y > H * 0.15).sort((a, c) => a.y - c.y)[0];
            if (tgt) this.reach(b, tgt.x, tgt.y); else set(b, 'idle');
          } else if (g.id === 'pose') {
            if (g.reveal > 0 || !g.cur) set(b, 'idle');
            else if (g.limit - g.tl > 0.8 + i * 0.7) set(b, 'pose', g.cur);
          } else if (g.id === 'race') set(b, 'run');
          else if (g.id === 'jump') {
            const s = p ? p.slot : i, cx = W * 0.22, v = g.speed();
            const o = g.obs.find(o => !o.res[s] && o.x > cx - 10 && (o.x - cx) / v < (o.type === 'log' ? 0.32 : 0.45));
            if (o) set(b, o.type === 'log' ? 'jump' : 'squat', o.type === 'log' ? ONCE : null);
            else if (b.a === 'squat' || (b.a === 'jump' && (Body.sim.now - b.t0) / 1000 > 0.6)) set(b, 'idle');
          }
        });
      }
    }
  };

  // ---------- запуск ----------
  function setLang(l) {
    lang = l; store.set('lang', l);
    document.documentElement.lang = l === 'kk' ? 'kk' : 'ru';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
    if (scene && scene.layout) scene.layout();
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight; K = Math.min(Math.max(W, H) / 1600, Math.min(W, H) / 900);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    Body.fit(W, H);
    if (scene && scene.layout) scene.layout();
  }
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
    Body.tick(now);
    Auto.tick();
    if (scene) scene.update(dt);
    updFx(dt);
    ctx.clearRect(0, 0, W, H);
    if (scene) scene.draw();
    if (Q.has('debug')) txt('fps ' + Body.fps.toFixed(0) + ' · ' + Body.ms.toFixed(0) + ' ms · ' + (Body.source && Body.source.delegate || Body.source && Body.source.name || ''), W - 10, H - 20, 20, '#fff', 'right');
    requestAnimationFrame(frame);
  }

  async function start(kind) {
    Sfx.init();
    $('start').hidden = true;
    const el = document.documentElement;
    if (!TEST && el.requestFullscreen) { try { await el.requestFullscreen(); if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }
    if (!TEST && navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
    go(Lobby);
    try {
      if (kind === 'sim') {
        await Body.start('sim');
        if (!Body.sim.bots.length && !Q.has('nobots')) { Body.sim.add({ cx: 0.3 }); if (Q.get('bots') !== '1') Body.sim.add({ cx: 0.7 }); }
      } else if (kind === 'bridge') await Body.start('bridge');
      else await Body.start('camera', { video, facing: $('cam').value, size: Q.get('model') || 'lite', delegate: Q.get('delegate') || undefined, cdn: Q.get('cdn') || undefined, wasm: Q.get('wasm') || undefined, minDet: Q.has('minDet') ? +Q.get('minDet') : undefined });
    } catch (e) {
      console.error(e);
      setTimeout(() => { $('err').textContent = t(Body.status === 'error' && /model|fetch|wasm|import|load|Failed/i.test(String(e && e.message)) ? 'errModel' : 'errCam'); $('start').hidden = false; scene = null; }, TEST ? 0 : 2500);
    }
  }

  // мышь, касание, пульт
  cv.addEventListener('pointerdown', e => {
    Sfx.init();
    const x = e.clientX, y = e.clientY;
    const b = scene && scene.btns && scene.btns.find(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
    if (b) { Sfx.good(); b.fire(); return; }
    if (scene && scene.tap) scene.tap(x, y);
  });
  window.addEventListener('keydown', e => {
    if (!scene) return;
    const btns = scene.btns || [];
    if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack' || e.key === 'BrowserBack') {
      if (scene !== Menu && scene !== Lobby) { go(Menu); e.preventDefault(); }
      return;
    }
    if (/^Arrow/.test(e.key) && btns.length) { focus = (focus + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : btns.length - 1)) % btns.length; e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && btns[focus]) { Sfx.good(); btns[focus].fire(); e.preventDefault(); }
    else if (e.key === 'Enter' && scene === Lobby) go(Menu);
  });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden) Music.stop(); });

  $('go').addEventListener('click', () => start(Body.hasBridge() ? 'bridge' : 'camera'));
  $('demo').addEventListener('click', () => { Auto.on = true; start('sim'); });
  $('lang').addEventListener('click', () => setLang(lang === 'ru' ? 'kk' : 'ru'));
  if (Body.hasBridge()) $('camRow').hidden = true;

  setLang(lang);
  resize();
  requestAnimationFrame(frame);
  if (Q.has('sim')) start('sim');

  // для автотестов
  window.__G = {
    get scene() { return scene && scene.name; }, get play() { return Play; }, get results() { return Results; },
    get menu() { return Menu; }, go: id => go(id === 'menu' ? Menu : id === 'lobby' ? Lobby : Play, DEFS[id]), Auto, DEFS, setLang,
    get lang() { return lang; }
  };
})();
