/*
 * body.js — API «Body»: скелеты игроков для подвижных игр.
 *
 * Источники скелетов (один интерфейс, игры о них не знают):
 *   - CameraSource — камера браузера + MediaPipe Pose Landmarker (Apache-2.0), до 2 человек;
 *   - BridgeSource — приставка: мост Android KidsWall.poses() (PoseLab, задание №1 для Codex);
 *   - Sim          — боты для тестов и демо без камеры.
 *
 * Координаты точек — доли кадра 0..1, отзеркалено (игрок видит себя как в зеркале).
 * Имена точек — анатомические (leftWrist — левая рука игрока; на экране она слева).
 * Видео никуда не отправляется: кадры живут только в <video> на этом устройстве.
 */
(function (global) {
  'use strict';

  const NAMES = ['nose', 'leftEye', 'rightEye', 'leftEar', 'rightEar', 'leftShoulder', 'rightShoulder',
    'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist', 'leftHip', 'rightHip', 'leftKnee', 'rightKnee',
    'leftAnkle', 'rightAnkle'];
  // номера тех же точек в 33-точечной модели MediaPipe
  const MP17 = [0, 2, 5, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
  const BONES = [['leftShoulder', 'rightShoulder'], ['leftHip', 'rightHip'], ['leftShoulder', 'leftHip'],
    ['rightShoulder', 'rightHip'], ['leftShoulder', 'leftElbow'], ['leftElbow', 'leftWrist'],
    ['rightShoulder', 'rightElbow'], ['rightElbow', 'rightWrist'], ['leftHip', 'leftKnee'],
    ['leftKnee', 'leftAnkle'], ['rightHip', 'rightKnee'], ['rightKnee', 'rightAnkle']];
  const COLORS = ['#2f8cff', '#ff8a1f'];
  const MP_VER = '1.2.3';
  const MP_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@' + MP_VER;
  const MODELS = {
    lite: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'
  };

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let aspect = 16 / 9; // ширина/высота кадра камеры

  // ---------- геометрия (в «единицах высоты кадра», чтобы x и y были в одном масштабе) ----------
  const dist = (a, b) => Math.hypot((b.x - a.x) * aspect, b.y - a.y);
  const angle = (a, b) => Math.atan2(b.y - a.y, (b.x - a.x) * aspect) * 180 / Math.PI; // 0 — вправо, 90 — вниз
  const angDiff = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, c: Math.min(a.c, b.c) });
  function jointAngle(a, b, c) { // угол в точке b, градусы (180 — прямая нога)
    const d = Math.abs(angle(b, a) - angle(b, c)) % 360;
    return d > 180 ? 360 - d : d;
  }

  // ---------- фильтр One Euro: гладко, когда стоишь, и без задержки, когда машешь ----------
  function OneEuro(minCut, beta) { this.mc = minCut; this.b = beta; this.x = null; this.dx = 0; this.t = 0; }
  OneEuro.prototype.f = function (x, t) {
    if (this.x === null || t - this.t > 0.5 || t <= this.t) { this.x = x; this.dx = 0; this.t = t; return x; }
    const dt = t - this.t; this.t = t;
    const a = fc => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    this.dx += a(1) * ((x - this.x) / dt - this.dx);
    this.x += a(this.mc + this.b * Math.abs(this.dx)) * (x - this.x);
    return this.x;
  };

  // ---------- игрок ----------
  function Player(slot) {
    this.slot = slot; this.color = COLORS[slot]; this.present = false; this.seen = 0; this.since = 0;
    this.kp = {}; this.f = {};
    NAMES.forEach(n => { this.kp[n] = { x: 0.5, y: 0.5, c: 0 }; this.f[n] = [new OneEuro(1.5, 8), new OneEuro(1.5, 8)]; });
    this.reset();
  }
  Player.prototype.reset = function () {
    this.ev = []; this.torso = 0; this.standY = null; this.inAir = false; this.squatting = false;
    this.handsUp = false; this.steps = 0; this.lastStep = 0; this.cadence = 0; this.lifted = [false, false];
    this.thighBase = [0, 0]; this.lastT = 0; this.hipV = 0; this.prevHip = null; this.rel = 0;
    this.jumps = 0; this.squats = 0; this.full = false; this.hands = [{ x: 0, y: 0, c: 0 }, { x: 0, y: 0, c: 0 }];
  };

  Player.prototype.update = function (kp, t) {
    for (let i = 0; i < 17; i++) {
      const n = NAMES[i], k = this.kp[n], v = kp[i], c = v[2] == null ? 1 : v[2];
      if (c >= 0.2 || k.c === 0) { k.x = this.f[n][0].f(v[0], t); k.y = this.f[n][1].f(v[1], t); }
      k.c = c;
    }
    this.derive(t);
  };

  Player.prototype.derive = function (t) {
    const K = this.kp, dt = this.lastT ? clamp(t - this.lastT, 0.001, 0.2) : 1 / 30; this.lastT = t;
    const sh = mid(K.leftShoulder, K.rightShoulder), hip = mid(K.leftHip, K.rightHip);
    this.center = mid(sh, hip);
    // длина корпуса — линейка для всех порогов; при плохо видных бёдрах — от ширины плеч
    let torso = hip.c > 0.3 ? dist(sh, hip) : dist(K.leftShoulder, K.rightShoulder) * 1.5;
    torso = Math.max(torso, 0.02);
    this.torso = this.torso ? this.torso + (torso - this.torso) * Math.min(1, dt / 0.3) : torso;
    const T = this.torso;
    // ладонь — чуть дальше запястья по линии предплечья
    [['leftElbow', 'leftWrist'], ['rightElbow', 'rightWrist']].forEach((e, i) => {
      const el = K[e[0]], wr = K[e[1]], h = this.hands[i];
      h.x = wr.x + (wr.x - el.x) * 0.35; h.y = wr.y + (wr.y - el.y) * 0.35; h.c = Math.min(wr.c, el.c);
    });
    this.full = K.nose.c > 0.5 && K.leftAnkle.c > 0.5 && K.rightAnkle.c > 0.5 &&
      K.leftAnkle.y < 0.995 && K.rightAnkle.y < 0.995 && K.nose.y > 0.01;

    // --- прыжок и присед: высота бёдер относительно «стою спокойно» ---
    const hy = hip.y;
    this.hipV = this.prevHip == null ? 0 : (hy - this.prevHip) / dt / T; this.prevHip = hy;
    if (this.standY == null) this.standY = hy;
    const kneeL = jointAngle(K.leftHip, K.leftKnee, K.leftAnkle), kneeR = jointAngle(K.rightHip, K.rightKnee, K.rightAnkle);
    const legsSeen = K.leftKnee.c > 0.4 && K.rightKnee.c > 0.4 && K.leftAnkle.c > 0.3 && K.rightAnkle.c > 0.3;
    const straight = legsSeen && kneeL > 155 && kneeR > 155, bent = legsSeen && Math.min(kneeL, kneeR) < 140;
    this.rel = (hy - this.standY) / T; // >0 — ниже обычного, <0 — выше
    if (!this.inAir && this.rel < -0.16 && !bent) { this.inAir = true; this.jumps++; this.fire('jump', t); }
    else if (this.inAir && this.rel > -0.07) { this.inAir = false; this.fire('land', t); }
    const squatNow = this.rel > 0.3 && (!legsSeen || bent);
    if (!this.squatting && squatNow) { this.squatting = true; this.squats++; this.fire('squat', t); }
    else if (this.squatting && (this.rel < 0.15 || straight)) { this.squatting = false; this.fire('stand', t); }
    // «стою» подстраивается медленно, когда человек спокоен (подошёл ближе, отошёл и т.п.)
    if (!this.inAir && !this.squatting && Math.abs(this.hipV) < 0.6) {
      const k = straight ? dt / 0.5 : dt / 2;
      this.standY += (hy - this.standY) * Math.min(1, k);
    }
    if (straight && this.rel > 0.3) this.standY = hy; // ноги прямые, значит это и есть «стою»

    // --- бег на месте: колено поднимается к бедру ---
    [['leftHip', 'leftKnee', 'leftAnkle'], ['rightHip', 'rightKnee', 'rightAnkle']].forEach((L, i) => {
      const h = K[L[0]], kn = K[L[1]], an = K[L[2]];
      let lift = null;
      if (kn.c > 0.4) lift = (kn.y - h.y) / T;
      if (lift == null) return;
      if (!this.lifted[i] && !this.inAir && !this.squatting && lift > this.thighBase[i]) {
        this.thighBase[i] += (lift - this.thighBase[i]) * Math.min(1, dt / 0.4);
      } else if (!this.lifted[i] && !this.squatting) {
        this.thighBase[i] += (lift - this.thighBase[i]) * Math.min(1, dt / 6);
      }
      const base = this.thighBase[i] || 0.8;
      if (!this.lifted[i] && lift < base * 0.7 && !this.squatting && !this.inAir && an.c > 0.2) {
        this.lifted[i] = true;
        if (t - this.lastStep > 0.12) {
          const gap = this.lastStep ? t - this.lastStep : 1;
          this.cadence = this.cadence * 0.6 + (1 / Math.max(gap, 0.15)) * 0.4;
          this.steps++; this.lastStep = t; this.fire('step', t);
        }
      } else if (this.lifted[i] && lift > base * 0.85) this.lifted[i] = false;
    });
    if (t - this.lastStep > 1.2) this.cadence *= Math.max(0, 1 - dt * 2);

    // --- руки вверх ---
    const top = K.nose.c > 0.4 ? K.nose.y - 0.1 * T : sh.y - 0.6 * T;
    const up = K.leftWrist.c > 0.4 && K.rightWrist.c > 0.4 && K.leftWrist.y < top && K.rightWrist.y < top;
    const down = !(K.leftWrist.y < sh.y && K.rightWrist.y < sh.y);
    if (!this.handsUp && up) { this.handsUp = true; this.fire('handsUp', t); }
    else if (this.handsUp && down) this.handsUp = false;
  };

  Player.prototype.fire = function (name, t) { this.ev.push(name); Body.emit(name, this, t); };
  Player.prototype.has = function (name) { return this.ev.indexOf(name) >= 0; };

  // ---------- позы для игры «Повтори позу» (углы — на экране, как в зеркале) ----------
  // arms: [левое плечо→локоть, левый локоть→кисть, правое плечо→локоть, правый локоть→кисть]
  // 0° — вправо, 90° — вниз, -90° — вверх, 180° — влево. legs — условие для ног.
  const POSES = {
    handsUp: { arms: [-100, -95, -80, -85], legs: 'stand' },
    plane: { arms: [180, 180, 0, 0], legs: 'stand' },
    star: { arms: [-140, -140, -40, -40], legs: 'wide' },
    strong: { arms: [180, -90, 0, -90], legs: 'stand' },
    heron: { arms: [180, 180, 0, 0], legs: 'knee' },
    rocket: { arms: [-100, -95, -80, -85], legs: 'squat' },
    hello: { arms: [100, 95, -75, -80], legs: 'stand' }
  };
  const ARM_SEGS = [['leftShoulder', 'leftElbow'], ['leftElbow', 'leftWrist'], ['rightShoulder', 'rightElbow'], ['rightElbow', 'rightWrist']];

  function legsOk(p, kind) {
    const K = p.kp, T = p.torso;
    const kneeUp = i => p.thighBase[i] && ((i ? K.rightKnee : K.leftKnee).y - (i ? K.rightHip : K.leftHip).y) / T < p.thighBase[i] * 0.72;
    if (kind === 'squat') return p.squatting || p.rel > 0.3;
    if (kind === 'knee') return (kneeUp(0) || kneeUp(1)) && !p.squatting;
    if (kind === 'wide') {
      const spread = Math.abs(K.leftAnkle.x - K.rightAnkle.x) * aspect, hips = Math.abs(K.leftHip.x - K.rightHip.x) * aspect;
      return K.leftAnkle.c > 0.3 && K.rightAnkle.c > 0.3 ? spread > Math.max(hips * 2.2, T * 0.7) : true;
    }
    if (kind === 'stand') return !p.squatting && !p.inAir;
    return true;
  }

  // насколько игрок похож на позу: 0..1 и по частям (для подсветки)
  function match(p, poseId) {
    const P = POSES[poseId], K = p.kp, parts = [];
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const a = K[ARM_SEGS[i][0]], b = K[ARM_SEGS[i][1]];
      const ok = a.c > 0.3 && b.c > 0.3;
      const s = ok ? clamp(1 - (angDiff(angle(a, b), P.arms[i]) - 20) / 45, 0, 1) : 0;
      parts.push(s); sum += s;
    }
    const legs = legsOk(p, P.legs);
    const score = sum / 4 * (legs ? 1 : 0.45);
    return { score, arms: [Math.min(parts[0], parts[1]), Math.min(parts[2], parts[3])], legs };
  }

  // ---------- скелет по параметрам (для ботов и для картинки-образца позы) ----------
  // h — рост от пяток до макушки (доля высоты кадра), cx — центр, foot — уровень пола
  function skeleton(o) {
    const h = o.h || 0.7, cx = o.cx == null ? 0.5 : o.cx, foot = o.foot == null ? 0.93 : o.foot, lift = o.lift || 0;
    const A = o.arms || [100, 95, 80, 85], L = o.legs || [95, 90, 85, 90], LL = o.legLen || [1, 1, 1, 1];
    const torso = 0.3 * h * (o.bend || 1), thigh = 0.24 * h, shin = 0.24 * h;
    const vec = (len, deg) => ({ x: Math.cos(deg * Math.PI / 180) * len / aspect, y: Math.sin(deg * Math.PI / 180) * len });
    const legDrop = (ti, si) => vec(thigh * LL[ti], L[ti]).y + vec(shin * LL[si], L[si]).y;
    const hipY = foot - 0.03 * h - lift - Math.max(legDrop(0, 1), legDrop(2, 3));
    const hw = 0.075 * h / aspect, sw = 0.11 * h / aspect;
    const lh = { x: cx - hw, y: hipY }, rh = { x: cx + hw, y: hipY };
    const shY = hipY - torso, lean = (o.lean || 0) / aspect;
    const ls = { x: cx - sw + lean, y: shY }, rs = { x: cx + sw + lean, y: shY };
    const add = (p, v) => ({ x: p.x + v.x, y: p.y + v.y });
    const le = add(ls, vec(0.17 * h, A[0])), lw = add(le, vec(0.15 * h, A[1]));
    const re = add(rs, vec(0.17 * h, A[2])), rw = add(re, vec(0.15 * h, A[3]));
    const lk = add(lh, vec(thigh * LL[0], L[0])), la = add(lk, vec(shin * LL[1], L[1]));
    const rk = add(rh, vec(thigh * LL[2], L[2])), ra = add(rk, vec(shin * LL[3], L[3]));
    const nose = { x: cx + lean, y: shY - 0.12 * h };
    const eye = d => ({ x: nose.x + d * 0.025 * h / aspect, y: nose.y - 0.02 * h });
    const ear = d => ({ x: nose.x + d * 0.05 * h / aspect, y: nose.y - 0.01 * h });
    const pts = [nose, eye(-1), eye(1), ear(-1), ear(1), ls, rs, le, re, lw, rw, lh, rh, lk, rk, la, ra];
    return pts.map(p => [p.x, p.y, 0.95]);
  }
  const POSE_SKEL = {
    stand: {}, handsUp: { arms: POSES.handsUp.arms }, plane: { arms: POSES.plane.arms },
    star: { arms: POSES.star.arms, legs: [118, 118, 62, 62] }, strong: { arms: POSES.strong.arms },
    heron: { arms: POSES.heron.arms, legs: [80, 100, 85, 90], legLen: [0.35, 1, 1, 1] },
    rocket: { arms: POSES.rocket.arms, legs: [145, 45, 35, 135] }, hello: { arms: POSES.hello.arms },
    squat: { legs: [145, 45, 35, 135] }
  };

  // ---------- источники ----------
  function CameraSource(video, opts) { this.video = video; this.opts = opts || {}; this.name = 'camera'; }
  CameraSource.prototype.start = async function (status) {
    const o = this.opts;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocamera');
    status('model');
    const vision = await import(o.cdn || (MP_CDN + '/vision_bundle.mjs'));
    const files = await vision.FilesetResolver.forVisionTasks(o.wasm || (MP_CDN + '/wasm'));
    const make = delegate => vision.PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: o.model || MODELS[o.size || 'lite'], delegate },
      runningMode: 'VIDEO', numPoses: 2,
      minPoseDetectionConfidence: o.minDet || 0.5, minPosePresenceConfidence: o.minDet || 0.5, minTrackingConfidence: 0.5
    });
    try { this.lm = await make(o.delegate || 'GPU'); this.delegate = o.delegate || 'GPU'; }
    catch (e) { this.lm = await make('CPU'); this.delegate = 'CPU'; }
    status('camera');
    await this.open(o.facing || 'user');
  };
  CameraSource.prototype.open = async function (facing) {
    this.close();
    this.facing = facing;
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
    });
    const v = this.video;
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = this.stream;
    await v.play();
  };
  CameraSource.prototype.close = function () {
    if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    this.stream = null;
  };
  CameraSource.prototype.stop = function () { this.close(); if (this.lm) { try { this.lm.close(); } catch (e) {} this.lm = null; } };
  CameraSource.prototype.poll = function (now) {
    const v = this.video;
    if (!this.lm || v.readyState < 2 || !v.videoWidth) return null;
    if (v.currentTime === this.vt) return null;
    this.vt = v.currentTime;
    if (now <= this.lastTs) now = this.lastTs + 1;
    this.lastTs = now;
    const t0 = performance.now(), res = this.lm.detectForVideo(v, now);
    Body.ms = Body.ms * 0.9 + (performance.now() - t0) * 0.1;
    return {
      t: now, aspect: v.videoWidth / v.videoHeight,
      poses: (res.landmarks || []).map(l => {
        const kp = MP17.map(i => [l[i].x, l[i].y, l[i].visibility == null ? 1 : l[i].visibility]);
        return { score: kp.reduce((s, k) => s + k[2], 0) / 17, kp };
      })
    };
  };

  // приставка: PoseLab отдаёт {"t":мс,"w":1280,"h":720,"poses":[{"id":1,"score":0.9,"kp":[[x,y,c]×17 COCO]}]}
  function BridgeSource(bridge) { this.b = bridge; this.name = 'bridge'; }
  BridgeSource.prototype.start = async function (status) { status('camera'); if (this.b.posesStart) this.b.posesStart(); };
  BridgeSource.prototype.stop = function () { if (this.b.posesStop) this.b.posesStop(); };
  BridgeSource.prototype.poll = function () {
    let d; try { d = JSON.parse(this.b.poses() || 'null'); } catch (e) { return null; }
    if (!d || d.t === this.lt) return null;
    this.lt = d.t;
    return { t: d.t, aspect: d.w && d.h ? d.w / d.h : 16 / 9, poses: d.poses || [] };
  };

  // боты: Body.sim.add({cx:0.3}).act('run')
  const Sim = {
    name: 'sim', bots: [], aspect: 16 / 9,
    start: async function () {}, stop: function () {},
    add: function (o) {
      const b = Object.assign({ cx: 0.5, h: 0.72, foot: 0.94, on: true, a: 'idle', arg: null, t0: 0 }, o || {});
      b.act = (a, arg) => { b.a = a; b.arg = arg || null; b.t0 = Sim.now || 0; return b; };
      this.bots.push(b); return b;
    },
    clear: function () { this.bots = []; },
    poll: function (now) {
      const t = now / 1000, dt = this.now ? Math.min(0.1, t - this.now / 1000) : 0; this.now = now;
      return { t: now, aspect: this.aspect, mirrored: true, poses: this.bots.filter(b => b.on).map(b => ({ score: 0.95, kp: botPose(b, t, dt) })) };
    }
  };
  function botPose(b, t, dt) {
    const s = t - b.t0 / 1000, o = { cx: b.cx, h: b.h, foot: b.foot };
    const sway = Math.sin(t * 1.3 + b.cx * 7) * 3;
    o.arms = [100 + sway, 95 + sway, 80 - sway, 85 - sway];
    const a = b.a;
    if (a === 'jump') { const ph = (s % 1); o.lift = ph < 0.5 ? Math.sin(ph / 0.5 * Math.PI) * 0.12 * b.h : 0; if (b.arg && b.arg.once && s > 0.5) o.lift = 0; }
    else if (a === 'squat') Object.assign(o, POSE_SKEL.squat);
    else if (a === 'run') {
      const ph = (s * 2.4) % 1, up = ph < 0.5 ? 0 : 2, sw = Math.sin(s * 2.4 * Math.PI * 2) * 25;
      o.legs = [95, 90, 85, 90]; o.legLen = [1, 1, 1, 1];
      o.legs[up] = up ? 95 : 85; o.legLen[up] = 0.3; o.legs[up + 1] = 90;
      o.arms = [110 + sw, 60 + sw, 70 - sw, 120 - sw];
    } else if (a === 'handsUp') o.arms = POSES.handsUp.arms.slice();
    else if (a === 'wave') { const w = Math.sin(s * 9) * 25; o.arms = [100, 95, -60 + w, -90 + w]; }
    else if (a === 'pose') Object.assign(o, POSE_SKEL[b.arg] || {});
    else if (a === 'walk' || a === 'reach') {
      const tx = b.arg && b.arg.x != null ? b.arg.x : b.cx;
      const step = 0.6 * dt, gap = tx - b.cx;
      if (Math.abs(gap) > (a === 'reach' ? 0.12 : 0.005)) b.cx += Math.sign(gap) * Math.min(Math.abs(gap), step);
      o.cx = b.cx;
      if (a === 'reach') {
        const sk = skeleton(o), right = tx > b.cx, sh = right ? sk[6] : sk[5];
        let ang = Math.atan2(b.arg.y - sh[1], (tx - sh[0]) * Sim.aspect) * 180 / Math.PI;
        const want = Math.hypot((tx - sh[0]) * Sim.aspect, b.arg.y - sh[1]);
        if (right) { o.arms[2] = ang; o.arms[3] = ang; } else { o.arms[0] = ang; o.arms[1] = ang; }
        if (want < 0.32 * b.h * 1.1) { // цель близко — сгибаем локоть
          const bendA = Math.acos(clamp(want / (0.37 * b.h), -1, 1)) * 180 / Math.PI;
          if (right) { o.arms[2] = ang - bendA; o.arms[3] = ang + bendA * 0.9; } else { o.arms[0] = ang + bendA; o.arms[1] = ang - bendA * 0.9; }
        }
      }
    }
    const saved = aspect; aspect = Sim.aspect;
    const kp = skeleton(o); aspect = saved;
    return kp;
  }

  // ---------- сам Body ----------
  const handlers = {};
  const Body = {
    NAMES, BONES, COLORS, POSES, MODELS, MP_VER,
    players: [new Player(0), new Player(1)], max: 2, mirror: true,
    source: null, status: 'idle', error: null, fps: 0, ms: 0, frames: 0,
    sim: Sim, dist, angle, jointAngle, match, skeleton, POSE_SKEL,
    get aspect() { return aspect; },
    view: { W: 1, H: 1, ox: 0, oy: 0, dw: 1, dh: 1 },

    on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); return () => Body.off(ev, fn); },
    off(ev, fn) { const a = handlers[ev]; if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
    emit(ev, p, x) { (handlers[ev] || []).slice().forEach(fn => { try { fn(p, x); } catch (e) { console.error(e); } }); },

    // запустить источник: 'camera' | 'bridge' | 'sim'
    async start(kind, opts) {
      if (this.source) this.stop();
      opts = opts || {};
      let src;
      if (kind === 'sim') src = Sim;
      else if (kind === 'bridge') src = new BridgeSource(opts.bridge || global.KidsWall);
      else src = new CameraSource(opts.video, opts);
      this.source = src; this.error = null;
      const st = s => { this.status = s; this.emit('status', null, s); };
      try { await src.start(st); st('running'); }
      catch (e) { this.error = e; st('error'); throw e; }
    },
    stop() { if (this.source) this.source.stop(); this.source = null; this.status = 'idle'; this.players.forEach(p => { p.present = false; p.reset(); }); },
    // есть ли у приставки свой распознаватель
    hasBridge() { return !!(global.KidsWall && typeof global.KidsWall.poses === 'function'); },

    // один шаг: забрать позы из источника, обновить игроков. Вызывать в начале каждого кадра игры.
    tick(now) {
      now = now == null ? performance.now() : now;
      const t = now / 1000;
      this.players.forEach(p => { p.ev = []; });
      const f = this.source && this.status === 'running' ? this.source.poll(now) : null;
      if (f) {
        this.frames++;
        if (this.lastF) this.fps = this.fps * 0.9 + 1000 / Math.max(1, now - this.lastF) * 0.1;
        this.lastF = now;
        if (f.aspect && Math.abs(f.aspect - aspect) > 0.01) { aspect = f.aspect; this.fit(this.view.W, this.view.H); }
        this.ingest(f, t);
      }
      this.players.forEach(p => {
        if (p.present && t - p.seen > 0.7) { p.present = false; p.reset(); this.emit('leave', p, t); }
      });
    },

    ingest(f, t) {
      const flip = this.mirror && !f.mirrored;
      const cands = [];
      f.poses.forEach(q => {
        const kp = q.kp.map(k => [flip ? 1 - k[0] : k[0], k[1], k[2] == null ? 1 : k[2]]);
        const ls = kp[5], rs = kp[6];
        if (ls[2] < 0.35 || rs[2] < 0.35) return;
        const pts = [kp[5], kp[6], kp[11], kp[12]].filter(k => k[2] > 0.3);
        const cx = pts.reduce((s, k) => s + k[0], 0) / pts.length, cy = pts.reduce((s, k) => s + k[1], 0) / pts.length;
        const size = Math.abs(ls[0] - rs[0]) * aspect + 0.01;
        cands.push({ kp, cx, cy, w: (q.score || 0.5) * size });
      });
      cands.sort((a, b) => b.w - a.w);
      cands.length = Math.min(cands.length, this.max);
      const free = this.players.filter(p => !p.present || t - p.seen > 0.3);
      const used = new Set();
      // сначала — тем, кто уже играет, по ближайшему центру
      const live = this.players.filter(p => p.present);
      const pairs = [];
      live.forEach(p => cands.forEach((c, i) => pairs.push({ p, i, d: Math.hypot((c.cx - p.center.x) * aspect, c.cy - p.center.y) })));
      pairs.sort((a, b) => a.d - b.d);
      const done = new Set();
      pairs.forEach(m => {
        if (done.has(m.p) || used.has(m.i) || m.d > 0.45) return;
        done.add(m.p); used.add(m.i);
        m.p.update(cands[m.i].kp, t); m.p.seen = t;
      });
      // новые люди — в свободные места; два новых сразу — левый становится первым
      const fresh = cands.map((c, i) => ({ c, i })).filter(x => !used.has(x.i)).sort((a, b) => a.c.cx - b.c.cx);
      fresh.forEach(x => {
        const slot = free.find(p => !done.has(p) && !p.present);
        if (!slot) return;
        done.add(slot); slot.reset(); slot.present = true; slot.since = t; slot.seen = t;
        NAMES.forEach(n => { slot.f[n][0].x = null; slot.f[n][1].x = null; slot.kp[n].c = 0; });
        slot.update(x.c.kp, t);
        this.emit('join', slot, t);
      });
    },

    // кто сейчас в кадре
    active() { return this.players.filter(p => p.present); },

    // перевод точки кадра в пиксели экрана (кадр растянут «с обрезкой», как object-fit: cover)
    fit(W, H) {
      let dw, dh;
      if (W / H > aspect) { dw = W; dh = W / aspect; } else { dh = H; dw = H * aspect; }
      this.view = { W, H, dw, dh, ox: (W - dw) / 2, oy: (H - dh) / 2 };
    },
    px(pt) { const v = this.view; return { x: v.ox + pt.x * v.dw, y: v.oy + pt.y * v.dh }; },
    len(units) { return units * this.view.dh; }, // длина в единицах высоты кадра → пиксели

    // рука (или нога, голова) коснулась круга (x, y, r в пикселях экрана)?
    touch(x, y, r, opts) {
      opts = opts || {};
      let best = null;
      this.active().forEach(p => {
        const parts = [['leftHand', p.hands[0]], ['rightHand', p.hands[1]]];
        if (opts.feet) parts.push(['leftFoot', p.kp.leftAnkle], ['rightFoot', p.kp.rightAnkle]);
        if (opts.head) parts.push(['head', p.kp.nose]);
        const pr = this.len(p.torso) * (opts.reach || 0.22);
        parts.forEach(pp => {
          if (pp[1].c < 0.3) return;
          const q = this.px(pp[1]), d = Math.hypot(q.x - x, q.y - y);
          if (d < r + pr && (!best || d < best.d)) best = { player: p, part: pp[0], d, x: q.x, y: q.y };
        });
      });
      return best;
    },

    // нарисовать игрока «человечком» поверх игры
    draw(ctx, p, o) {
      o = o || {};
      const K = p.kp, col = o.color || p.color, T = this.len(p.torso);
      const P = n => this.px(K[n]);
      ctx.save();
      ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const w = Math.max(6, T * (o.width || 0.16));
      const seg = (a, b, c) => {
        if (K[a].c < 0.3 || K[b].c < 0.3) return;
        const A = P(a), B = P(b);
        ctx.strokeStyle = c || col; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
      };
      // корпус — заливкой
      const q = ['leftShoulder', 'rightShoulder', 'rightHip', 'leftHip'].map(P);
      if (K.leftHip.c > 0.3 && K.rightHip.c > 0.3) {
        ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = w;
        ctx.beginPath(); q.forEach((v, i) => i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      const segCol = o.segColors || {};
      BONES.slice(4).forEach(b => seg(b[0], b[1], segCol[b[0]] || segCol[b[1]]));
      seg('leftShoulder', 'rightShoulder');
      // голова
      if (K.nose.c > 0.3) {
        const n = P('nose'), sh = this.px(mid(K.leftShoulder, K.rightShoulder));
        const hr = Math.max(10, T * 0.32);
        const hx = n.x, hy = Math.min(n.y, sh.y - hr * 1.1);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
        if (o.face !== false) {
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(hx - hr * 0.35, hy - hr * 0.1, hr * 0.2, 0, 7); ctx.arc(hx + hr * 0.35, hy - hr * 0.1, hr * 0.2, 0, 7); ctx.fill();
          ctx.fillStyle = '#1b1b2f';
          ctx.beginPath(); ctx.arc(hx - hr * 0.33, hy - hr * 0.08, hr * 0.1, 0, 7); ctx.arc(hx + hr * 0.37, hy - hr * 0.08, hr * 0.1, 0, 7); ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, hr * 0.12);
          ctx.beginPath(); ctx.arc(hx, hy + hr * 0.2, hr * 0.35, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        }
      }
      // ладони — светящиеся круги
      if (o.hands !== false) p.hands.forEach(h => {
        if (h.c < 0.3) return;
        const v = this.px(h), r = Math.max(10, T * 0.2);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(3, r * 0.3); ctx.stroke();
      });
      ctx.restore();
    },

    // нарисовать кадр камеры (зеркально), если он есть
    drawVideo(ctx, alpha) {
      const s = this.source, v = s && s.video;
      if (!v || v.readyState < 2) return false;
      const V = this.view;
      ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
      if (this.mirror) { ctx.translate(V.W, 0); ctx.scale(-1, 1); }
      ctx.drawImage(v, this.mirror ? V.W - V.ox - V.dw : V.ox, V.oy, V.dw, V.dh);
      ctx.restore();
      return true;
    }
  };

  global.Body = Body;
})(typeof window !== 'undefined' ? window : globalThis);
