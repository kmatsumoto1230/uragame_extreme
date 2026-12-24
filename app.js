/* うらがめ 画面・演出・操作 */
(function () {
  'use strict';
  const $ = (q) => document.querySelector(q);
  const LS_SET = 'uragame.settings.v1', LS_REC = 'uragame.records.v1';
  const SIZES = [[5, 4], [6, 5], [8, 6], [9, 7], [10, 8], [12, 9], [14, 10], [16, 12], [20, 16], [24, 18], [40, 30], [60, 40], [100, 60],
    [4, 5], [5, 6], [6, 8], [7, 9], [8, 10], [9, 12], [10, 14], [12, 16], [16, 20], [18, 24], [30, 40]]; // 後半は縦長（スマホの縦画面向け）
  // スマホの縦画面など、縦に長い画面か
  const isPortrait = () => window.innerHeight > window.innerWidth * 1.15;
  const CANVAS_MIN = 400; // マス数がこれを超える盤は canvas で描く（大量のHTML要素を作らない）
  const LEVELS = { weak: 'よわい', normal: 'ふつう', strong: 'つよい', expert: 'もっとつよい', cheat: 'イカサマ（裏が見える）' };
  const TIMERS = { off: 'なし', slow: 'ゆっくり（20秒）', normal: 'ふつう（12秒）', fast: 'はやい（7秒）' };
  const TIMER_SEC = { off: 0, slow: 20, normal: 12, fast: 7 };
  const ANIM = { slow: 1.4, normal: 1, fast: 0.55 };
  const DENS = { low: 0.6, normal: 1, high: 1.6 };

  const allItems = () => Object.fromEntries(Ura.ITEM_KEYS.map((k) => [k, true]));
  const noSpecials = () => Object.fromEntries(Ura.SPECIAL_KEYS.map((k) => [k, k === 'G7']));
  const DEFAULTS = {
    mode: 'cpu', preset: 'stdL', w: 8, h: 6, kinds: 5, markSet: 'slot', movesAuto: false, moves: 7, winsNeeded: 2,
    timer: 'normal', timerSpeedup: false, cpuLevel: 'normal', cpuLevel1: 'strong', p1Name: 'あなた', p2Name: '2P',
    specials: noSpecials(), density: 'normal', respawn: true, items: allItems(), trump: 'NONE', itemsOn: false,
    cascade: false, comboBonus: false, lastTurnDouble: false, catchUp: false, rainbow7: false, daily: false, alternateFirst: false, firstRule: 'alternate', randomFirst: true, relocSmall: false, bookMax: 0,
    theme: 'auto', legend: true, legendOpen: true, showOther: true, hint: false, cpuThoughts: false, commentary: true, fireworks: true, animSpeed: 'normal', volume: 0.6, muted: false, shake: true,
  };
  // 遊び方のおすすめ設定。横長（PC・タブレット）と縦長（スマホ）で、盤の縦横だけが違う
  const SP_STD = ['G7', 'CHEST', 'BOMB', 'RAINBOW'];
  const SP_WAI = SP_STD.concat(['X', 'ROOK', 'BOOK', 'HOURGLASS', 'MAGNET', 'COPY', 'GHOST']);
  const spOf = (list) => Object.fromEntries(Ura.SPECIAL_KEYS.map((k) => [k, list === 'ALL' ? true : list.includes(k)]));
  const RULES_OFF = { cascade: false, comboBonus: false, lastTurnDouble: false, catchUp: false, rainbow7: false };
  const mkPreset = (label, desc, [w, h], kinds, sp, density, trump, extra) => ({ label, desc, apply: (s) => Object.assign(s, { w, h, kinds, movesAuto: true, specials: spOf(sp), itemsOn: true, items: allItems(), trump, density }, RULES_OFF, extra || {}) });
  const PRESET_GROUPS = [
    ['横長（PC・タブレットおすすめ）', ['stdL', 'waiL', 'hachaL']],
    ['縦長（スマホおすすめ）', ['stdP', 'waiP', 'hachaP']],
  ];
  const PRESETS = {
    stdL: mkPreset('スタンダード', '横8×縦6・5種類・うらコマは少なめ（ゴールド7・たからばこ・ばくだん・ばけばけにじ）・切り札なし', [8, 6], 5, SP_STD, 'low', 'NONE'),
    waiL: mkPreset('わいわい', '横10×縦8・6種類・うらコマ11種類・切り札あり（ふたりおそろい）', [10, 8], 6, SP_WAI, 'normal', 'RANDOM_SAME'),
    hachaL: mkPreset('はちゃめちゃ', '横14×縦10・6種類・うらコマ全種類を多めに・切り札あり（ふたりおそろい）・コンボとラスト2倍・レインボー7あり', [14, 10], 6, 'ALL', 'high', 'RANDOM_SAME', { comboBonus: true, lastTurnDouble: true, rainbow7: true }),
    stdP: mkPreset('スタンダード', '横6×縦8・5種類・うらコマは少なめ（ゴールド7・たからばこ・ばくだん・ばけばけにじ）・切り札なし', [6, 8], 5, SP_STD, 'low', 'NONE'),
    waiP: mkPreset('わいわい', '横8×縦10・6種類・うらコマ11種類・切り札あり（ふたりおそろい）', [8, 10], 6, SP_WAI, 'normal', 'RANDOM_SAME'),
    hachaP: mkPreset('はちゃめちゃ', '横10×縦14・6種類・うらコマ全種類を多めに・切り札あり（ふたりおそろい）・コンボとラスト2倍・レインボー7あり', [10, 14], 6, 'ALL', 'high', 'RANDOM_SAME', { comboBonus: true, lastTurnDouble: true, rainbow7: true }),
  };

  let S = loadSettings();
  function loadSettings() {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(LS_SET) || '{}'); } catch (e) { s = {}; }
    const fresh = !Object.keys(s).length;
    const out = Object.assign(JSON.parse(JSON.stringify(DEFAULTS)), s);
    out.specials = Object.assign(noSpecials(), s.specials || {});
    out.items = Object.assign(allItems(), s.items || {});
    if (!LEVELS[out.cpuLevel]) out.cpuLevel = 'normal';
    if (!LEVELS[out.cpuLevel1]) out.cpuLevel1 = 'strong';
    if (fresh) { const k = isPortrait() ? 'stdP' : 'stdL'; out.preset = k; PRESETS[k].apply(out); } // はじめて開いたときは、画面に合わせたスタンダード
    if (Ura.ITEMS[out.trump] && Ura.ITEMS[out.trump].noTrump) out.trump = 'RANDOM'; // 7つのきんのラッパは切り札から外した
    return out;
  }
  function saveSettings() { try { localStorage.setItem(LS_SET, JSON.stringify(S)); } catch (e) { /* 保存できなくても遊べる */ } }
  function loadRecords() { try { return JSON.parse(localStorage.getItem(LS_REC) || '{}'); } catch (e) { return {}; } }
  function saveRecords(r) { try { localStorage.setItem(LS_REC, JSON.stringify(r)); } catch (e) { /* noop */ } }

  const A = () => ANIM[S.animSpeed] || 1;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms * A()));
  const sfx = Sfx.sfx;
  Sfx.setVolume(S.volume); Sfx.setMuted(S.muted);

  // ---------- 状態 ----------
  let M = null;            // 試合
  let cfgUsed = null;      // その試合の設定
  let lastSeed = null;
  let s = 64;              // マスの大きさ(px)
  const els = new Map();
  let busy = true;
  let cursor = { x: 0, y: 0 };
  let targeting = null;    // { slot, need, picks: [] }
  let timer = null;
  let runToken = 0;        // 試合を中断したとき古い処理を止める
  let LOG = null;          // 試合ログ（文字の行）。試合の終わりにクリップボードへコピーできる
  let paused = false;      // メニューを開いて試合を止めているか
  let ovKind = '';
  /*NET{*/let NET = null;     // あいことば対戦の試合中だけ { me: 自分の番号, n: 次の手の番号, … }（net.js が始める）/*}NET*/

  function buildCfg(seed) {
    const items = S.itemsOn ? Object.assign({}, S.items) : Object.fromEntries(Ura.ITEM_KEYS.map((k) => [k, false]));
    const specials = Object.assign({}, S.specials);
    if (!S.itemsOn) specials.CHEST = false;
    return {
      w: S.w, h: S.h, kinds: S.kinds, moves: S.movesAuto ? 0 : S.moves, winsNeeded: S.winsNeeded, shiftCols: true,
      specials, density: DENS[S.density] || 1, respawn: S.respawn, items, trump: S.trump,
      cascade: S.cascade, rainbow7: !!S.rainbow7, comboBonus: S.comboBonus, lastTurnDouble: S.lastTurnDouble, catchUp: S.catchUp, alternateFirst: S.alternateFirst, firstRule: S.firstRule || 'alternate', randomFirst: S.randomFirst, relocSmall: S.relocSmall, bookMax: +S.bookMax || 0, seed,
    };
  }

  // ---------- 盤面の描画 ----------
  const board = $('#board'), fx = $('#fx'), cur = $('#cursor'), frame = $('#boardFrame');
  function H() { return M ? M.state.h : S.h; }
  function W() { return M ? M.state.w : S.w; }
  // ---------- 大きな盤用：canvas 描画 ----------
  let CV = null; // { canvas, ctx, dpr, zoom, showHint }
  const tweens = new Set(); let rafPending = false;
  const easeOut = (k) => 1 - (1 - k) * (1 - k);
  const easeBack = (k) => { const c = 1.4; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  function req() { if (!CV || rafPending) return; rafPending = true; requestAnimationFrame(frameCV); }
  function tween(obj, to, dur, ease) {
    return new Promise((res) => {
      const from = {}; for (const k in to) from[k] = obj[k];
      tweens.add({ obj, from, to, t0: performance.now(), dur: Math.max(1, dur * A()), ease: ease || easeOut, res }); req();
    });
  }
  function frameCV(now) {
    rafPending = false;
    for (const tw of Array.from(tweens)) {
      let k = (now - tw.t0) / tw.dur; if (k > 1) k = 1; if (k < 0) k = 0;
      const e = tw.ease(k);
      for (const p in tw.to) tw.obj[p] = tw.from[p] + (tw.to[p] - tw.from[p]) * e;
      if (k >= 1) { tweens.delete(tw); tw.res(); }
    }
    drawCV();
    if (tweens.size) req();
  }
  class TileV {
    constructor(id) {
      this._id = id; this._x = 0; this._y = 0; this.px = 0; this.py = 0; this.placed = false;
      this.face = ''; this.mini = null; this.miniPeek = false; this.cls = new Set(); this.gc = '#fff';
      this.sx = 1; this.sc = 1; this.alpha = 1; this.rot = 0; this.ox = 0; this.oy = 0; this.hint = ''; this.hot = false;
      const me = this;
      this.classList = {
        add: (...c) => { c.forEach((x) => me.cls.add(x)); req(); },
        remove: (...c) => { c.forEach((x) => me.cls.delete(x)); req(); },
        toggle: (c, on) => { if (on === undefined) on = !me.cls.has(c); if (on) me.cls.add(c); else me.cls.delete(c); req(); },
        contains: (c) => me.cls.has(c),
      };
      this.style = { setProperty: (k, v) => { if (k === '--gc') me.gc = v; }, transform: '' };
    }
    remove() { /* canvas では描かないだけ */ }
  }
  const iconCache = new Map();
  function icon(svg, px) {
    if (!svg) return null;
    const key = px + '|' + svg; let c = iconCache.get(key);
    if (c) return c.ready ? c.cv : null;
    c = { ready: false, cv: document.createElement('canvas') }; iconCache.set(key, c);
    const img = new Image();
    img.onload = () => {
      c.cv.width = c.cv.height = px;
      const g = c.cv.getContext && c.cv.getContext('2d');
      if (g) { g.drawImage(img, 0, 0, px, px); c.ready = true; req(); }
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg width="100" height="100" '));
    return null;
  }
  const GLOW = { glow: null, goldglow: '#ffc107', redflash: '#ff1744', blueflash: '#2979ff', purpleglow: '#ab47bc', sprayglow: '#4dd0e1', rainbowglow: 'rainbow', selA: '#66bb6a', target: '#ffd54f', peekarea: '#fff176' };
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function drawCV() {
    if (!CV || !CV.ctx) return;
    const g = CV.ctx, dpr = CV.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W() * s, H() * s);
    const wrap = $('#boardWrap'); const br = board.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    const vl = wr.left - br.left - s, vt = wr.top - br.top - s, vr = vl + wr.width + 2 * s, vb = vt + wr.height + 2 * s;
    const pad = Math.max(1, s * 0.05), rad = s * 0.12, fs = Math.round(s * 0.78 * dpr), ms = Math.round(s * 0.75 * dpr);
    const t = performance.now();
    for (const el of els.values()) {
      const x = el.px + el.ox, y = el.py + el.oy;
      if (x > vr || y > vb || x + s < vl || y + s < vt) continue;
      g.save();
      g.globalAlpha = Math.max(0, Math.min(1, el.alpha));
      g.translate(x + s / 2, y + s / 2);
      if (el.rot) g.rotate(el.rot);
      g.scale(el.sc * el.sx, el.sc);
      const w = s - 2 * pad, h0 = -s / 2 + pad;
      const back = el.cls.has('showback');
      g.fillStyle = back ? '#8fa1b5' : '#b9ab8e'; rr(g, -w / 2, h0 + 2, w, w, rad); g.fill();
      let gc = null;
      for (const k in GLOW) if (el.cls.has(k)) gc = GLOW[k] || el.gc;
      if (gc === 'rainbow') gc = `hsl(${(t / 3) % 360},90%,60%)`;
      g.fillStyle = el.cls.has('goldglow') || el.cls.has('specialrev') ? '#fff8e1' : back ? '#dfe7f1' : '#fffaf0';
      if (gc) { g.shadowColor = gc; g.shadowBlur = s * 0.35; }
      rr(g, -w / 2, h0, w, w, rad); g.fill();
      g.shadowBlur = 0;
      if (gc) { g.strokeStyle = gc; g.lineWidth = Math.max(2, s * 0.06); g.stroke(); }
      const im = icon(el.face, fs);
      const withMini = el.mini && S.showOther && !el.hideMini && s >= 16;
      // 裏の札を出すときは、表の柄を少し小さくして左上に寄せ、札と重ならないようにする
      if (im) { if (withMini) g.drawImage(im, -s * 0.44, -s * 0.44 - pad / 2, s * 0.62, s * 0.62); else g.drawImage(im, -s * 0.39, -s * 0.39 - pad / 2, s * 0.78, s * 0.78); }
      if (withMini) {
        // 見えた裏の柄：コマの右下の内側に、ふちのはっきりした小さな札で出す
        const mw = w * 0.44, mx = w / 2 - mw - w * 0.04, my = h0 + w - mw - w * 0.04;
        g.fillStyle = el.miniPeek ? '#fff3c4' : '#ffffff'; rr(g, mx, my, mw, mw, mw * 0.22); g.fill();
        g.lineWidth = Math.max(1, s * 0.03); g.strokeStyle = el.miniPeek ? '#f57f17' : '#5d4037'; g.stroke();
        // 札の中の絵は札からはみ出すくらい大きく描き、はみ出た分は札の形で切り取る（小さいと見分けにくいので）
        const mi = icon(el.mini, ms);
        if (mi) { const z = mw * MINI_ZOOM; g.save(); rr(g, mx, my, mw, mw, mw * 0.22); g.clip(); g.drawImage(mi, mx + (mw - z) / 2, my + (mw - z) / 2, z, z); g.restore();
          g.strokeStyle = el.miniPeek ? '#f57f17' : '#5d4037'; rr(g, mx, my, mw, mw, mw * 0.22); g.stroke(); }
      }
      if (el.cls.has('dim')) { g.fillStyle = 'rgba(0,0,0,.5)'; rr(g, -w / 2, h0, w, w, rad); g.fill(); }
      if (CV.showHint && el.hint && s >= 14) {
        g.font = `900 ${Math.max(9, s * 0.2)}px sans-serif`; g.textBaseline = 'top';
        const tw = g.measureText(el.hint).width || s * 0.3;
        g.fillStyle = el.hot ? '#e65100' : 'rgba(0,0,0,.6)'; rr(g, -w / 2 + 1, h0 + 1, tw + 6, s * 0.26, 4); g.fill();
        g.fillStyle = '#fff'; g.fillText(el.hint, -w / 2 + 4, h0 + 2);
      }
      g.restore();
    }
  }
  function cvTileAt(ev) {
    const r = CV.canvas.getBoundingClientRect();
    const x = Math.floor((ev.clientX - r.left) / s), y = H() - 1 - Math.floor((ev.clientY - r.top) / s);
    const t = M && Ura.getT(M.state, x, y);
    return t ? els.get(t.id) : null;
  }
  function setupCanvas() {
    board.innerHTML = '';
    const cv = document.createElement('canvas'); cv.id = 'cv'; board.appendChild(cv);
    let ctx = null; try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
    CV = { canvas: cv, ctx, dpr: Math.min(2, window.devicePixelRatio || 1), zoom: CV ? CV.zoom : 1, showHint: false };
    cv.addEventListener('click', (e) => { const el = cvTileAt(e); if (el) onTileClick(el); });
    cv.addEventListener('mousemove', (e) => { const el = cvTileAt(e); if (el && (el._x !== cursor.x || el._y !== cursor.y)) onTileHover(el); });
    document.body.classList.add('bigboard');
  }
  function zoomBy(f) { if (!CV) return; CV.zoom = f === 0 ? 1 : Math.max(0.25, Math.min(6, CV.zoom * f)); relayoutNow(); }
  let lastWrap = ''; // 盤の大きさを最後に計算したときの、盤を置ける場所の寸法
  const MINI_ZOOM = 1.55; // 裏の札の中の絵の倍率（札の大きさに対して）。はみ出た分は切り取る
  function relayoutNow() { if (!M) return; layoutSize(); for (const el of els.values()) { el.placed = false; setPos(el, el._x, el._y); } placeCursor(cursor.x, cursor.y); req(); }

  function layoutSize() {
    // 盤を置ける場所（上の欄と下のメッセージを除いた残り）の実寸から、マスの大きさを決める
    const wrap = $('#boardWrap');
    let aw = wrap.clientWidth, ah = wrap.clientHeight;
    lastWrap = aw + 'x' + ah; // この寸法で計算したことを覚えておく（あとで寸法が変わったら必ず計算し直す）
    if (!aw || !ah) { // 寸法が取れない環境向けの予備
      aw = window.innerWidth; ah = window.innerHeight - ($('#hud').offsetHeight + ($('#spStrip') ? $('#spStrip').offsetHeight : 0) + $('#top').offsetHeight + $('#msg').offsetHeight);
    }
    aw = Math.min(aw - 36, CV ? 100000 : 1400); ah -= 30; // 盤の枠（余白10px×2）とすき間
    const fit = Math.floor(Math.min(aw / W(), ah / H()));
    if (CV) {
      // 大きな盤：画面に合わせた大きさ×拡大率。小さすぎるときはスクロールで遊ぶ
      const cap = Math.floor(8000 / (Math.max(W(), H()) * CV.dpr));
      s = Math.max(4, Math.min(cap, 96, Math.round(Math.max(fit, 12) * CV.zoom)));
      CV.canvas.width = W() * s * CV.dpr; CV.canvas.height = H() * s * CV.dpr;
      CV.canvas.style.width = W() * s + 'px'; CV.canvas.style.height = H() * s + 'px';
      $('#zoomLbl').textContent = Math.round(s) + 'px';
    } else s = Math.max(18, Math.min(88, fit));
    document.documentElement.style.setProperty('--s', s + 'px');
    board.style.width = W() * s + 'px'; board.style.height = H() * s + 'px';
  }
  function faceHTML(v) { return typeof v === 'string' ? (Icons.special[v] || Icons.item[v]) : Icons.face(S.markSet, v); }
  function colorOf(v) { return typeof v === 'string' ? '#ffd54f' : Icons.color(S.markSet, v); }
  function pxy(x, y) { return [x * s, (H() - 1 - y) * s]; }
  function center(el) { return [el._x * s + s / 2, (H() - 1 - el._y) * s + s / 2]; }
  function setPos(el, x, y) {
    el._x = x; el._y = y; const [px, py] = pxy(x, y);
    if (CV) {
      if (!el.placed) { el.px = px; el.py = py; el.placed = true; req(); } else if (el.px !== px || el.py !== py) tween(el, { px, py }, 280, easeBack);
      return;
    }
    el.style.transform = `translate(${px}px,${py}px)`;
  }
  function makeEl(t) {
    if (CV) { const v = new TileV(t.id); els.set(t.id, v); return v; }
    const el = document.createElement('div');
    el.className = 'tile';
    el.innerHTML = '<div class="card"><div class="face"></div><div class="mini"></div><div class="hintv"></div></div>';
    el._id = t.id;
    el.addEventListener('click', () => onTileClick(el));
    el.addEventListener('mouseenter', () => onTileHover(el));
    board.appendChild(el); els.set(t.id, el);
    return el;
  }
  // 動かされて裏がわからなくなったコマの、右下の小さな絵を消す
  function forgetMini(el) {
    el._peek = false;
    if (CV) { el.mini = null; return; }
    el.classList.remove('showmini'); el._mini = null;
  }
  function updateMini(el, t) {
    let v = null, peeked = false;
    // のぞいた裏は「元の柄を小さく表示」がオフでも右下に残す
    if ((S.showOther || el._peek) && Ura.known(t)) { v = t.seen; peeked = t.showing === 'front'; }
    if (CV) { el.mini = v == null ? null : faceHTML(v); el.miniPeek = peeked; el.hideMini = false; return; }
    const mini = el.querySelector('.mini');
    if (v == null) { el.classList.remove('showmini'); el._mini = null; return; }
    const key = String(v) + (peeked ? 'p' : '');
    if (el._mini !== key) { mini.innerHTML = faceHTML(v); el._mini = key; }
    mini.classList.toggle('peeked', peeked);
    el.classList.add('showmini');
  }
  function render(noPos) {
    const seen = new Set();
    Ura.forEachTile(M.state, (t, x, y) => {
      seen.add(t.id);
      const el = els.get(t.id) || makeEl(t);
      const v = Ura.vis(t);
      if (el._face !== v) { setFace(el, faceHTML(v)); el._face = v; }
      el.classList.toggle('showback', t.showing === 'back');
      el.classList.remove('specialrev', 'glow', 'goldglow', 'redflash', 'blueflash', 'purpleglow', 'sprayglow', 'rainbowglow');
      updateMini(el, t);
      if (!noPos) setPos(el, x, y);
    });
    for (const [id, el] of els) if (!seen.has(id)) { el.remove(); els.delete(id); }
    req();
  }
  function setFace(el, html) { if (CV) { el.face = html; req(); } else el.querySelector('.face').innerHTML = html; }
  function clearBoard() {
    for (const el of els.values()) el.remove(); els.clear(); fx.innerHTML = ''; tweens.clear();
    const big = M && M.state && Ura.tileCount(M.state) > CANVAS_MIN;
    if (big) setupCanvas();
    else { if (CV) { board.innerHTML = ''; CV = null; } document.body.classList.remove('bigboard'); }
  }
  // アニメーションの部品（HTML と canvas の両方）
  async function wiggle(el, ms) {
    if (CV) { for (let i = 0; i < 6; i++) await tween(el, { ox: i % 2 ? 3 : -3, sc: 1 + i * 0.03 }, ms / 6); await tween(el, { ox: 0, sc: 1 }, 40); return; }
    const base = el.style.transform;
    try { await el.animate([0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ transform: base + ` translate(${i % 2 ? 3 : -3}px,0) scale(${1 + i * 0.03})` })), { duration: ms * A() }).finished; } catch (err) { /* noop */ }
  }
  async function spin(el, ms) {
    if (CV) { await tween(el, { rot: Math.PI }, ms); return; }
    const base = el.style.transform;
    try { await el.animate([{ transform: base + ' rotate(0deg)' }, { transform: base + ' rotate(180deg)' }], { duration: ms * A() }).finished; } catch (err) { /* noop */ }
  }
  function pull(el, dx, dy, ms) {
    if (CV) return tween(el, { ox: dx, oy: dy, sc: 0.8 }, ms);
    const base = el.style.transform;
    return el.animate([{ transform: base }, { transform: base + ` translate(${dx}px,${dy}px) scale(.8)` }], { duration: ms * A(), fill: 'forwards', easing: 'ease-in' }).finished.catch(() => {});
  }
  function link(ax, ay, bx, by, color) {
    const len = Math.hypot(bx - ax, by - ay); const ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
    const b = document.createElement('div'); b.className = 'beam link'; b.style.background = `repeating-linear-gradient(90deg, ${color} 0 8px, transparent 8px 14px)`;
    b.style.left = ax + 'px'; b.style.top = (ay - 3) + 'px'; b.style.width = len + 'px'; b.style.height = '6px';
    fx.appendChild(b);
    b.animate([{ transform: `rotate(${ang}deg) scaleX(0)` }, { transform: `rotate(${ang}deg) scaleX(1)` }], { duration: 220 * A(), fill: 'forwards' });
    return b;
  }

  // ---------- 演出の部品 ----------
  async function flipAnim(el, html, mid, dur) {
    if (CV) {
      el.hideMini = true;
      await tween(el, { sx: 0 }, (dur || 200) / 2);
      el.face = html; el._face = '?'; if (mid) mid();
      await tween(el, { sx: 1 }, (dur || 200) / 2);
      return;
    }
    const c = el.querySelector('.card'); const d = (dur || 200) * A();
    el.classList.remove('showmini');
    try { await c.animate([{ transform: 'rotateY(0deg)' }, { transform: 'rotateY(90deg)' }], { duration: d / 2, easing: 'ease-in' }).finished; } catch (e) { /* noop */ }
    el.querySelector('.face').innerHTML = html; el._face = '?';
    if (mid) mid();
    try { await c.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(0deg)' }], { duration: d / 2, easing: 'ease-out' }).finished; } catch (e) { /* noop */ }
  }
  function particles(cx, cy, color, n) {
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div'); p.className = 'pt';
      const sz = 4 + Math.random() * 7; p.style.width = p.style.height = sz + 'px';
      p.style.background = Math.random() < 0.25 ? '#fff' : color;
      fx.appendChild(p);
      const ang = Math.random() * Math.PI * 2, sp = (0.6 + Math.random()) * s * 1.1;
      const dx = Math.cos(ang) * sp, dy = Math.sin(ang) * sp - s * 0.3;
      const an = p.animate([
        { transform: `translate(${cx}px,${cy}px) scale(1)`, opacity: 1 },
        { transform: `translate(${cx + dx}px,${cy + dy + s * 0.6}px) scale(.3)`, opacity: 0 },
      ], { duration: (450 + Math.random() * 300) * A(), easing: 'cubic-bezier(.2,.7,.4,1)' });
      an.onfinish = () => p.remove();
    }
  }
  async function burst(ids, colorFn) {
    const list = ids.map((id) => els.get(id)).filter(Boolean);
    const per = Math.max(2, Math.min(7, Math.floor(90 / Math.max(1, list.length))));
    const every = Math.max(1, Math.ceil(list.length / 45)); // 大量に消えるときは粒を間引く
    if (CV) {
      list.forEach((el, i) => { if (i % every === 0) { const [cx, cy] = center(el); particles(cx, cy, colorFn ? colorFn(el) : '#fff', per); } if (i % 3 === 0 && i < 60) sfx.pop(i); });
      await Promise.all(list.map((el) => tween(el, { sc: 1.22 }, 110).then(() => tween(el, { sc: 0, alpha: 0 }, 210)).then(() => els.delete(el._id))));
      return;
    }
    const anims = list.map((el, i) => {
      const [cx, cy] = center(el);
      if (i % every === 0) particles(cx, cy, colorFn ? colorFn(el) : '#fff', per);
      const base = el.style.transform;
      if (i % 3 === 0) sfx.pop(i);
      const a = el.animate([
        { transform: base + ' scale(1)', opacity: 1 },
        { transform: base + ' scale(1.22)', opacity: 1, offset: 0.35 },
        { transform: base + ' scale(0)', opacity: 0 },
      ], { duration: 320 * A(), easing: 'ease-in', fill: 'forwards' });
      return a.finished.catch(() => {}).then(() => { el.remove(); els.delete(el._id); });
    });
    await Promise.all(anims);
  }
  function popup(text, cx, cy, cls, dur) {
    const p = document.createElement('div'); p.className = 'pop ' + (cls || ''); p.textContent = text;
    p.style.left = cx + 'px'; p.style.top = cy + 'px'; fx.appendChild(p);
    const an = p.animate([
      { transform: 'translate(-50%,-30%) scale(.6)', opacity: 0 },
      { transform: 'translate(-50%,-70%) scale(1.1)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%,-110%) scale(1)', opacity: 1, offset: 0.75 },
      { transform: 'translate(-50%,-150%) scale(1)', opacity: 0 },
    ], { duration: (dur || 1100) * A() });
    an.onfinish = () => p.remove();
  }
  function shake(strength) {
    if (!S.shake) return;
    const k = strength || 6;
    frame.animate([0, 1, 2, 3, 4, 5, 6].map((i) => ({ transform: i === 6 ? 'translate(0,0)' : `translate(${(Math.random() - 0.5) * k * 2}px,${(Math.random() - 0.5) * k * 2}px)` })), { duration: 380 * A() });
  }
  function boardCenter() { return [W() * s / 2, H() * s / 2]; }

  // ---------- イベント再生 ----------
  const HANDLERS = {
    async flip(e) {
      const el = els.get(e.id); if (!el) return;
      sfx.flip();
      if (e.special) {
        await flipAnim(el, Icons.special[e.to], () => el.classList.add('specialrev'), 260);
        sfx.reveal();
        el.classList.add(e.to === 'G7' ? 'goldglow' : 'glow');
        el.style.setProperty('--gc', '#ffd54f');
        const [cx, cy] = center(el);
        popup(Ura.SPECIALS[e.to].name + '！', cx, cy - s * 0.4, e.to === 'G7' ? 'gold' : 'small', 1300);
        await sleep(e.to === 'G7' ? 520 : 380);
      } else {
        await flipAnim(el, faceHTML(e.to), () => el.classList.toggle('showback', e.showing === 'back'));
      }
    },
    async nomatch(e) {
      sfx.pafu();
      const el = els.get(e.id);
      if (el) { const [cx, cy] = center(el); particles(cx, cy - s * 0.2, '#e0e0e0', 5); }
      await sleep(140);
    },
    async match(e) {
      const c = colorOf(e.face);
      e.ids.forEach((id) => { const el = els.get(id); if (el) { el.style.setProperty('--gc', c); el.classList.add('glow'); } });
      sfx.match(e.ids.length);
      await sleep(300);
      await burst(e.ids, () => c);
    },
    async g7(e) {
      // 方向ごとに塊がまるごと一斉に7へ変わる（最大4段）
      for (let w = 1; w < e.waves.length; w++) {
        sfx.convert(w * 4);
        await Promise.all(e.waves[w].map((id) => { const el = els.get(id); return el ? flipAnim(el, Icons.gold7, () => el.classList.add('goldglow'), 220) : null; }));
        await sleep(280);
      }
      await sleep(250);
      sfx.fanfare(); shake(5);
    },
    async rainbow7(e) {
      // レインボー7：ゴールド7が虹色に昇華して、盤の柄の種類で分けた円形ルーレットが回る。止まった柄をぜんぶ消す
      const el = els.get(e.origin);
      if (el) { el.classList.add('rainbowglow'); flipAnim(el, Icons.gold7, () => {}, 200); }
      sfx.rainbow(); shake(6);
      const n = e.faces.length, seg = 360 / n;
      const cols = ['#ff5252', '#ffab40', '#ffee58', '#69f0ae', '#40c4ff', '#7c4dff', '#ff4081', '#b2ff59'];
      const grad = e.faces.map((f, i) => `${cols[i % cols.length]} ${i * seg}deg ${(i + 1) * seg}deg`).join(', ');
      const layer = document.createElement('div'); layer.className = 'r7Layer';
      layer.innerHTML = `<div class="r7Title">レインボー7！</div><div class="r7Box"><div class="r7Pointer"></div><div class="r7Wheel" style="background: conic-gradient(${grad})">${e.faces.map((f, i) => {
        const a = (i + 0.5) * seg * Math.PI / 180; return `<div class="r7Ic" style="left:${50 + 33 * Math.sin(a)}%;top:${50 - 33 * Math.cos(a)}%">${faceHTML(f)}</div>`; }).join('')}<div class="r7Hub">7</div></div></div><div class="r7Sub">止まった柄のコマを、ぜんぶ消す！</div>`;
      document.body.appendChild(layer);
      const wheel = layer.querySelector('.r7Wheel');
      const k = e.faces.indexOf(e.pick);
      const rot = 360 * 6 - (k + 0.5) * seg + (Math.random() - 0.5) * seg * 0.6; // 6回転して、選ばれた柄が真上で止まる
      const dur = 3600 * A();
      let ticking = true; (async () => { let i = 0; while (ticking) { sfx.tick(i++); await sleep(Math.min(260, 50 + i * 6)); } })();
      try { await wheel.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${rot}deg)` }], { duration: dur, easing: 'cubic-bezier(.12,.7,.18,1)', fill: 'forwards' }).finished; } catch (err) { /* noop */ }
      ticking = false;
      sfx.fanfare();
      const hit = layer.querySelectorAll('.r7Ic')[k]; if (hit) hit.classList.add('r7Hit');
      layer.querySelector('.r7Sub').textContent = `${e.ids.length}枚 いっきに消える！`;
      await sleep(1100 * A());
      layer.classList.add('r7Out'); await sleep(250);
      layer.remove();
      e.ids.forEach((id) => { const u = els.get(id); if (u) u.classList.add('rainbowglow'); });
      await sleep(350);
    },
    async xbeam(e) { await beams(e, 'X'); },
    async rook(e) { await beams(e, 'ROOK'); },
    async bomb(e) {
      const el = els.get(e.origin); if (!el) return;
      sfx.fuse();
      await wiggle(el, 520);
      const [cx, cy] = center(el);
      const r = document.createElement('div'); r.className = 'ring'; r.style.left = cx + 'px'; r.style.top = cy + 'px'; fx.appendChild(r);
      r.animate([{ width: '0px', height: '0px', opacity: 1 }, { width: s * 3.6 + 'px', height: s * 3.6 + 'px', opacity: 0 }], { duration: 420 * A() }).onfinish = () => r.remove();
      sfx.boom(); shake(12);
      e.ids.forEach((id) => { const u = els.get(id); if (u) u.classList.add('redflash'); });
      await sleep(160);
    },
    async bigbomb(e) {
      const el = els.get(e.origin); if (!el) return;
      sfx.fuse();
      el.classList.add('redflash');
      await wiggle(el, 700);
      const [cx, cy] = center(el);
      for (const k of [0, 1]) {
        const r = document.createElement('div'); r.className = 'ring big'; r.style.left = cx + 'px'; r.style.top = cy + 'px'; fx.appendChild(r);
        r.animate([{ width: '0px', height: '0px', opacity: 1 }, { width: s * 6 + 'px', height: s * 6 + 'px', opacity: 0 }], { duration: 560 * A(), delay: k * 120 * A() }).onfinish = () => r.remove();
      }
      sfx.bigboom(); shake(22);
      particles(cx, cy, '#ff7043', 30); particles(cx, cy, '#ffd54f', 20);
      e.ids.forEach((id) => { const u = els.get(id); if (u) u.classList.add('redflash'); });
      popup('ドカーン！', cx, cy, 'gold', 900);
      await sleep(260);
    },
    async namazu(e) {
      // ぐらぐらナマズ：ナマズがびちびち跳ねて、盤が大きくゆれる
      const el = els.get(e.origin); if (!el) return;
      const [cx, cy] = center(el); const h = s / 2;
      const f = document.createElement('div'); f.className = 'namazu'; f.innerHTML = Icons.special.NAMAZU; fx.appendChild(f);
      sfx.rumble();
      try { await f.animate([0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ transform: `translate(${cx - h}px,${cy - h - s * 0.3}px) rotate(${i % 2 ? 18 : -18}deg) scale(1.4)` })), { duration: 700 * A(), fill: 'forwards' }).finished; } catch (err) { /* noop */ }
      shake(18); setTimeout(() => shake(12), 200 * A()); setTimeout(() => shake(8), 400 * A());
      popup('ぐらぐら〜！', cx, cy - s * 0.6, 'gold', 1000);
      f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 * A(), delay: 400 * A(), fill: 'forwards' }).onfinish = () => f.remove();
      await sleep(200);
    },
    async fujin(e) {
      // びゅうびゅう風神：風神が右から現れて、盤を横切る突風の線が流れる
      const el = els.get(e.origin); if (!el) return;
      const bw = W() * s, bh = H() * s;
      const f = document.createElement('div'); f.className = 'fujin'; f.innerHTML = Icons.special.FUJIN; fx.appendChild(f);
      sfx.wind();
      f.animate([{ transform: `translate(${bw}px,${bh / 2 - s}px) scale(1.6)`, opacity: 0 }, { transform: `translate(${bw - s * 1.8}px,${bh / 2 - s}px) scale(1.8)`, opacity: 1 }], { duration: 300 * A(), fill: 'forwards' });
      for (let i = 0; i < 9; i++) {
        const w = document.createElement('div'); w.className = 'gustLine';
        const y = (i + 0.5) * bh / 9; w.style.top = y + 'px'; w.style.width = (bw * (0.4 + Math.random() * 0.4)) + 'px'; fx.appendChild(w);
        w.animate([{ transform: `translateX(${bw}px)`, opacity: 0 }, { transform: `translateX(${bw * 0.4}px)`, opacity: 0.9, offset: 0.4 }, { transform: `translateX(${-bw * 0.6}px)`, opacity: 0 }], { duration: (600 + Math.random() * 300) * A(), delay: i * 40 * A() }).onfinish = () => w.remove();
      }
      popup('びゅうびゅう〜！', bw / 2, bh / 2, 'gold', 1000);
      await sleep(500);
      f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 * A(), fill: 'forwards' }).onfinish = () => f.remove();
    },
    async gust(e) {
      e.moved.forEach((id) => { const u = els.get(id); if (u) { u.classList.add('goldglow'); forgetMini(u); } });
      if (e.moved.length) { const [bx, by] = boardCenter(); popup(`${e.moved.length}枚が吹き寄せられた（裏はわからなくなった）`, bx, by, 'small', 1300); }
      await sleep(80);
    },
    async quake(e) {
      e.moved.forEach((id) => { const u = els.get(id); if (u) { u.classList.add('goldglow'); forgetMini(u); } });
      if (e.moved.length) { const [bx, by] = boardCenter(); popup(`${e.moved.length}枚が落ちてきた（裏はわからなくなった）`, bx, by, 'small', 1300); }
      await sleep(80);
    },
    async ghost(e) {
      const el = els.get(e.origin); if (!el) return;
      el.classList.add('purpleglow'); sfx.ghost();
      await sleep(300);
    },
    async haunt(e) {
      // おばけが相手の札まで飛んでいって、とりつく
      const fromEl = $('#pp' + e.from); const toEl = $('#pp' + e.to); if (!toEl) return;
      const a = (fromEl || toEl).getBoundingClientRect(); const b = toEl.getBoundingClientRect();
      const g = document.createElement('div'); g.className = 'ghostFly'; g.innerHTML = Icons.special.GHOST; document.body.appendChild(g);
      const [bx0, by0] = boardCenter(); const br = $('#boardWrap').getBoundingClientRect();
      const sx = br.left + Math.min(bx0, br.width / 2), sy = br.top + Math.min(by0, br.height / 2);
      try { await g.animate([{ transform: `translate(${sx - 30}px,${sy - 30}px) scale(.5)`, opacity: 0 }, { transform: `translate(${sx - 30}px,${sy - 50}px) scale(1.2)`, opacity: 1, offset: 0.3 }, { transform: `translate(${b.left + b.width / 2 - 30}px,${b.top + 4}px) scale(.8)`, opacity: 1 }], { duration: 900 * A(), easing: 'ease-in-out', fill: 'forwards' }).finished; } catch (err) { /* noop */ }
      g.remove(); updateHud();
      if (e.self) {
        // きまぐれ：めくった本人にとりついた
        if (toEl) toEl.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(0)' }], { duration: 500 * A() });
        popup(`おばけのきまぐれ！ ${M.players[e.to].name} 自身にとりついた… 次の番の点は ${M.players[1 - e.to].name} のものに`, ...boardCenter(), 'bad', 2200);
        await sleep(700);
      } else popup(`${M.players[e.to].name} にとりついた…`, ...boardCenter(), 'small', 1200);
      await sleep(200);
    },
    async ghostSteal(e) {
      sfx.ghost();
      const [bx, by] = boardCenter();
      popup(`いたずらおばけが横取り！ +${e.pts} → ${M.players[e.to].name}`, bx, by, 'bad', 1500);
      const pp = $('#pp' + e.to); if (pp) pp.animate([{ transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 400 * A() });
      await sleep(300);
    },
    async meteor(e) {
      const el = els.get(e.origin); if (!el) return;
      const [ox, oy] = center(el); const h = s / 2;
      const rock = document.createElement('div'); rock.className = 'meteorRock'; rock.innerHTML = Icons.special.METEOR;
      const at = (x, y, sc) => `translate(${x - h}px,${y - h}px) scale(${sc})`;
      rock.style.transform = at(ox, oy, 1); fx.appendChild(rock);
      el.classList.add('redflash');
      sfx.whoosh();
      if (CV) tween(el, { sc: 0 }, 120); else el.animate([{ opacity: 1 }, { opacity: 0.1 }], { duration: 120 * A(), fill: 'forwards' });
      let py = oy, i = 0;
      for (const id of e.fall) {
        const u = els.get(id); if (!u) continue;
        const [cx, cy] = center(u);
        try { await rock.animate([{ transform: at(ox, py, 1.2) }, { transform: at(ox, cy, 1.2) }], { duration: 90 * A(), fill: 'forwards', easing: 'ease-in' }).finished; } catch (err) { /* noop */ }
        sfx.crunch(i++); u.classList.add('redflash');
        if (CV) tween(u, { sc: 0 }, 90); else u.animate([{ opacity: 1 }, { opacity: 0.1 }], { duration: 90 * A(), fill: 'forwards' });
        particles(cx, cy, '#ff7043', 4);
        py = cy;
      }
      const ground = Math.max(py, oy);
      sfx.boom(); shake(14);
      const r = document.createElement('div'); r.className = 'ring big'; r.style.left = ox + 'px'; r.style.top = ground + 'px'; fx.appendChild(r);
      r.animate([{ width: '0px', height: '0px', opacity: 1 }, { width: s * 3.6 + 'px', height: s * 3.6 + 'px', opacity: 0 }], { duration: 460 * A() }).onfinish = () => r.remove();
      particles(ox, ground, '#ff7043', 18); particles(ox, ground, '#ffd54f', 12);
      e.blast.forEach((id) => { const u = els.get(id); if (u) u.classList.add('redflash'); });
      rock.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 * A(), fill: 'forwards' }).onfinish = () => rock.remove();
      popup('ズドーン！', ox, ground, 'gold', 900);
      await sleep(240);
    },
    async snake(e) {
      const el = els.get(e.origin); if (!el) return;
      const [ox, oy] = center(el); const h = s / 2;
      const head = document.createElement('div'); head.className = 'snakeHead'; head.innerHTML = Icons.special.SNAKE;
      const at = (x, y, sc, fl) => `translate(${x - h}px,${y - h}px) scale(${sc})${fl ? ' scaleX(-1)' : ''}`;
      head.style.transform = at(ox, oy, 0); fx.appendChild(head);
      head.animate([{ transform: at(ox, oy, 0) }, { transform: at(ox, oy, 1.15) }], { duration: 200 * A(), fill: 'forwards' });
      el.classList.add('glow'); await sleep(220);
      let px = ox, py = oy, i = 0, fl = false;
      for (const id of e.path) {
        const u = els.get(id); if (!u) continue;
        const [cx, cy] = center(u);
        if (cx < px - 1) fl = true; else if (cx > px + 1) fl = false;
        try { await head.animate([{ transform: at(px, py, 1.15, fl) }, { transform: at(cx, cy, 1.15, fl) }], { duration: 150 * A(), fill: 'forwards' }).finished; } catch (err) { /* noop */ }
        sfx.chomp(i++);
        u.classList.add('redflash');
        if (CV) tween(u, { sc: 0 }, 120); else u.animate([{ opacity: 1 }, { opacity: 0.15 }], { duration: 120 * A(), fill: 'forwards' });
        particles(cx, cy, '#8bc34a', 4);
        px = cx; py = cy;
      }
      head.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200 * A(), fill: 'forwards' }).onfinish = () => head.remove();
      popup(`ぱくぱく ${e.path.length}個`, px, py, 'small', 900);
      await sleep(150);
    },
    async kozuchi(e) {
      // うちでのこづちを振ると、小判がこぼれて「もう1回！」
      const el = els.get(e.origin); if (!el) return;
      el.classList.add('goldglow'); sfx.chest();
      const [cx, cy] = center(el); particles(cx, cy, '#ffd54f', 16);
      if (CV) tween(el, { sc: 1.25 }, 160); else el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-25deg)' }, { transform: 'rotate(15deg)' }, { transform: 'rotate(0)' }], { duration: 420 * A() });
      await sleep(380);
    },
    async book(e) {
      // おそろいスプレー：缶が出てきて、シャカシャカ振ってからシューッ
      const el = els.get(e.origin); if (!el) return;
      const [cx, cy] = center(el); const h = s / 2;
      const can = document.createElement('div'); can.className = 'sprayCan'; can.innerHTML = Icons.special.BOOK;
      can.style.transform = `translate(${cx - h}px,${cy - h}px)`; fx.appendChild(can);
      el.classList.add('sprayglow');
      try { await can.animate([0, 1, 2, 3, 4, 5].map((i) => ({ transform: `translate(${cx - h}px,${cy - h - s * 0.3}px) rotate(${i % 2 ? 14 : -14}deg) scale(1.15)` })), { duration: 420 * A(), fill: 'forwards' }).finished; } catch (err) { /* noop */ }
      sfx.spray();
      particles(cx, cy, '#80deea', 10); particles(cx, cy, '#f48fb1', 8);
      can._cx = cx; can._cy = cy; spraying = can;
      await sleep(200);
    },
    async rewrite(e) {
      if (!e.list.length) { if (spraying) { spraying.remove(); spraying = null; } return; }
      const [bx, by] = boardCenter();
      popup(`おそろいに塗りかえ！（${e.list.length}個）`, bx, by, 'small', 1200);
      const [fx0, fy0] = e.from ? pxy(e.from[0], e.from[1]).map((v) => v + s / 2) : [bx, by];
      for (let i = 0; i < e.list.length; i++) {
        const { id, face } = e.list[i];
        const el = els.get(id); if (!el) continue;
        // スプレーのあった場所から近い順に、霧がシューッと吹きつけられて塗りかわる
        const [tx, ty] = center(el); const ln = link(fx0, fy0, tx, ty, colorOf(face));
        ln.classList.add('mist');
        setTimeout(() => ln.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 250 * A() }).onfinish = () => ln.remove(), 300 * A());
        if (spraying) spraying.style.transform = `translate(${spraying._cx - s / 2}px,${spraying._cy - s * 0.8}px) rotate(${Math.atan2(ty - fy0, tx - fx0) * 180 / Math.PI + 90}deg) scale(1.15)`;
        el.classList.add('sprayglow'); sfx.puff(i);
        const [cx, cy] = center(el); particles(cx, cy, colorOf(face), 6);
        flipAnim(el, faceHTML(face), null, 220);
        await sleep(Math.max(3, Math.min(110, 1500 / e.list.length)));
      }
      if (spraying) { const c = spraying; spraying = null; c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250 * A(), fill: 'forwards' }).onfinish = () => c.remove(); }
      await sleep(420);
    },
    async chest(e) {
      const el = els.get(e.origin); if (!el) return;
      await flipAnim(el, Icons.special.CHEST_OPEN, null, 200);
      sfx.chest();
      const [cx, cy] = center(el);
      particles(cx, cy, '#ffd54f', 16);
      if (e.item) popup(Ura.ITEMS[e.item].name + ' をゲット！', cx, cy - s * 0.3, 'gold', 1400);
      await sleep(650);
    },
    async rainbow(e) {
      const el = els.get(e.origin); if (!el) return;
      el.classList.add('rainbowglow'); sfx.rainbow();
      await sleep(420);
      if (e.face != null) {
        await flipAnim(el, faceHTML(e.face), null, 200);
        (e.waves[1] || []).forEach((id) => { const u = els.get(id); if (u) u.classList.add('rainbowglow'); });
        sfx.match((e.waves[1] || []).length + 1);
        await sleep(380);
      }
    },
    async copy(e) {
      // ものまねオウム：オウムが出てきて、まねした柄の色に羽が変わる
      const el = els.get(e.origin); if (!el) return;
      if (e.face == null) return;
      const [cx, cy] = center(el); const h = s / 2;
      const bird = document.createElement('div'); bird.className = 'parrot'; bird.innerHTML = Icons.parrot('#43a047', '#e53935');
      const at = (sc, dy) => `translate(${cx - h}px,${cy - h - (dy || 0)}px) scale(${sc})`;
      bird.style.transform = at(1.2, s * 0.35); fx.appendChild(bird);
      try { await bird.animate([{ transform: at(0, 0) }, { transform: at(1.3, s * 0.35) }, { transform: at(1.2, s * 0.35) }], { duration: 260 * A(), fill: 'forwards' }).finished; } catch (err) { /* noop */ }
      sfx.squawk();
      const col = colorOf(e.face);
      bird.innerHTML = Icons.parrot(col, '#fff59d');
      bird.animate([{ filter: 'brightness(2)' }, { filter: 'brightness(1)' }], { duration: 300 * A() });
      popup('まねっ！', cx, cy - s * 0.8, 'small', 800);
      await flipAnim(el, faceHTML(e.face), () => el.classList.add('blueflash'), 220);
      bird.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 * A(), delay: 250 * A(), fill: 'forwards' }).onfinish = () => bird.remove();
      sfx.swap();
      // 上下左右のコマに柄が写る
      await Promise.all((e.painted || []).map((id, i) => new Promise((res) => setTimeout(async () => {
        const u = els.get(id); if (u) { u.classList.add('blueflash'); sfx.sparkle(i); await flipAnim(u, faceHTML(e.face), null, 200); } res();
      }, i * 80 * A()))));
      (e.ids || []).forEach((id) => { const u = els.get(id); if (u) u.classList.add('blueflash'); });
      sfx.match((e.ids || []).length);
      await sleep(300);
    },
    async magnet(e) {
      const el = els.get(e.origin); if (!el) return;
      sfx.magnet();
      const [ox, oy] = center(el);
      await Promise.all(e.ids.map((id) => {
        const u = els.get(id); if (!u) return null;
        const [cx, cy] = center(u);
        u.classList.add('redflash');
        return pull(u, (ox - cx) * 0.7, (oy - cy) * 0.7, 380);
      }));
    },
    async hourglass(e) {
      const el = els.get(e.origin); if (!el) return;
      sfx.ding();
      await spin(el, 520);
      const [cx, cy] = center(el);
      popup(M.solo ? '1手もどる' : '手数 +1', cx, cy, 'gold');
    },
    async skull(e) {
      const el = els.get(e.origin); if (!el) return;
      sfx.skull(); shake(4);
      el.classList.add('redflash');
      const [cx, cy] = center(el);
      popup(M.solo ? '手数 +2' : '−3点', cx, cy, 'bad', 1300);
      await sleep(500);
    },
    async remove(e) {
      const c = e.face != null ? colorOf(e.face) : '#ffd54f';
      await burst(e.ids, (el) => (el._id === e.origin ? '#fff59d' : c));
    },
    async cascade(e) {
      e.ids.forEach((id) => { const el = els.get(id); if (el) { el.style.setProperty('--gc', '#fff'); el.classList.add('glow'); } });
      sfx.cascade(e.step);
      const [bx, by] = boardCenter();
      popup(`れんさ ×${e.step}  +${e.points}`, bx, by, 'gold');
      await sleep(320);
      await burst(e.ids, () => '#fff');
    },
    async settle(e) {
      for (const [id, x, y] of e.pos) { const el = els.get(id); if (el) setPos(el, x, y); }
      await sleep(300);
    },
    async gpeek(e) {
      // 見つけたゴールド7のコマが金色に光り、右下の札にゴールド7が出る（みんなに見える）
      sfx.peek();
      const el = els.get(e.id); if (!el) return;
      const [cx, cy] = center(el); particles(cx, cy, '#ffd54f', 14);
      await flipAnim(el, Icons.gold7, () => el.classList.add('goldglow'), 260);
      popup('ゴールド7はここ！', cx, cy - s * 0.6, 'gold', 1600);
      await sleep(900 * A());
      el.classList.remove('goldglow');
      await flipAnim(el, faceHTML(Ura.vis(Ura.getT(M.state, e.x, e.y))), () => {}, 200);
    },
    async peek(e) {
      sfx.peek();
      // まわり3×3のコマが少しのあいだ裏返って裏の柄を見せ、また表に戻る。裏の柄は右下の小さな絵に残る
      const list = e.ids.map((id) => els.get(id)).filter(Boolean);
      const faces = new Map(); Ura.forEachTile(M.state, (t) => { if (e.ids.includes(t.id)) faces.set(t.id, [t.seen, Ura.vis(t)]); });
      list.forEach((el) => { el._peek = true; el.classList.add('peekarea'); const [cx, cy] = center(el); particles(cx, cy, '#fff59d', 3); });
      await Promise.all(list.map((el) => flipAnim(el, faceHTML(faces.get(el._id)[0]), () => el.classList.add('goldglow'), 220)));
      const [bx, by] = boardCenter();
      popup('裏はこうなっている！', bx, by, 'small', 1400);
      await sleep(1300);
      await Promise.all(list.map((el) => flipAnim(el, faceHTML(faces.get(el._id)[1]), () => el.classList.remove('goldglow'), 220)));
      list.forEach((el) => el.classList.remove('peekarea'));
      render();
      msg('<b>のぞきめがね</b>：見た裏の柄は、コマの右下に黄色い小さな絵で残ります');
      await sleep(200);
    },
    async swap() { sfx.swap(); render(); await sleep(340); },
    async steal(e) { sfx.item(); const [bx, by] = boardCenter(); popup('どろぼうネコ！ ' + (e.item ? Ura.ITEMS[e.item].name : ''), bx, by, 'gold'); await sleep(500); },
    async itemOn(e) { sfx.item(); const [bx, by] = boardCenter(); popup(Ura.ITEMS[e.item].name + '！', bx, by, 'gold', 900); await sleep(420); },
    async lost(e) {
      // 巻き込まれて消えたうらコマを盤の中央にまとめて見せ、まとめて隠れ直す（場所は見せない）
      if (M.over) return; // そのラウンドの最後の手のあとは、もう隠れ直しを見せない
      const wr = $('#boardWrap').getBoundingClientRect();
      const box = document.createElement('div'); box.className = 'lostBox';
      box.style.left = (wr.left + wr.width / 2) + 'px'; box.style.top = (wr.top + Math.min(wr.height, innerHeight - wr.top) / 2) + 'px';
      const nGone = e.list.filter((it) => it.gone).length; const nHide = e.list.length - nGone;
      box.innerHTML = `<div class="lb-title">${nGone ? 'うらコマも吹き飛んだ！' : 'うらコマが巻き込まれて消えた！'}</div><div class="lb-icons">` +
        e.list.map((it) => `<div class="lb-it${it.gone ? ' gone' : ''}"><div class="lb-ic">${Icons.special[it.sp] || ''}</div><div class="lb-nm">${Ura.SPECIALS[it.sp].name}</div></div>`).join('') + '</div>';
      document.body.appendChild(box);
      sfx.lost();
      box.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], { duration: 220 * A(), easing: 'ease-out' });
      box.querySelectorAll('.lb-it').forEach((el, k) => el.animate([{ transform: 'scale(0) rotate(-90deg)', opacity: 0 }, { transform: 'scale(1.25) rotate(8deg)', opacity: 1, offset: 0.7 }, { transform: 'scale(1) rotate(0)', opacity: 1 }], { duration: 380 * A(), delay: k * 90 * A(), easing: 'ease-out', fill: 'backwards' }));
      await sleep(900 + e.list.length * 90);
      if (!box.isConnected) return;
      // 「隠れ直した…！」に変わって、アイコンがくるっと回りながら消える
      box.querySelector('.lb-title').textContent = !nGone ? 'どこかに隠れ直した…！' : !nHide ? 'こなごなで、もう出てこない！' : (e.list.filter((it) => !it.gone).every((it) => it.sp === 'G7') ? 'ゴールド7だけは隠れ直した…！' : '残りはどこかに隠れ直した…！');
      box.classList.add('hiding');
      if (nHide) sfx.hide(); else sfx.thud();
      box.querySelectorAll('.lb-it').forEach((it) => {
        const ic = it.querySelector('.lb-ic');
        if (it.classList.contains('gone')) ic.animate([{ transform: 'scale(1)', opacity: 1, filter: 'none' }, { transform: 'scale(1.3) rotate(-10deg)', opacity: 0.8, filter: 'grayscale(1)', offset: 0.4 }, { transform: 'scale(.2) rotate(20deg)', opacity: 0, filter: 'grayscale(1)' }], { duration: 520 * A(), easing: 'ease-in', fill: 'forwards' });
        else ic.animate([{ transform: 'scale(1) rotate(0)', opacity: 1 }, { transform: 'scale(0) rotate(540deg)', opacity: 0 }], { duration: 500 * A(), easing: 'ease-in', fill: 'forwards' });
      });
      const pts = [];
      Ura.forEachTile(M.state, (t, x, y) => pts.push([x, y]));
      for (let i = 0; i < (nHide ? Math.min(6 + nHide * 2, pts.length) : 0); i++) {
        const [x, y] = pts[Math.floor(Math.random() * pts.length)];
        const [cx, cy] = pxy(x, y);
        particles(cx + s / 2, cy + s / 2, '#fff59d', 4);
      }
      await sleep(650);
      const fade = box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 * A(), fill: 'forwards' });
      fade.onfinish = () => box.remove();
      await sleep(220);
    },
    async timeout() { sfx.timeout(); const [bx, by] = boardCenter(); popup('時間切れ', bx, by, 'bad'); await sleep(600); },
  };
  async function beams(e, kind) {
    const el = els.get(e.origin); if (!el) return;
    const [cx, cy] = center(el);
    const dirs = kind === 'X' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const len = Math.hypot(W(), H()) * s;
    const rc = kind === 'X' ? '#e53935' : '#1e88e5';
    const col = 'linear-gradient(90deg,rgba(255,255,255,.1),rgba(236,239,241,.85))';
    sfx.rocket();
    // 4方向にロケットが飛んでいき、後ろに煙の線が残る
    const flyMs = Math.max(500, Math.min(1100, 260 + e.waves.length * 30));
    const bs = dirs.map(([dx, dy]) => {
      const b = document.createElement('div'); b.className = 'beam smoke'; b.style.background = col;
      b.style.left = cx + 'px'; b.style.top = (cy - 5) + 'px'; b.style.width = len + 'px';
      const ang = Math.atan2(-dy, dx) * 180 / Math.PI;
      fx.appendChild(b);
      b.animate([{ transform: `rotate(${ang}deg) scaleX(0)`, opacity: 1 }, { transform: `rotate(${ang}deg) scaleX(1)`, opacity: 0.9 }], { duration: flyMs * A(), fill: 'forwards', easing: 'ease-in' });
      const r = document.createElement('div'); r.className = 'rocketFly'; r.innerHTML = Icons.rocket(rc);
      const ex = cx + Math.cos(ang * Math.PI / 180) * len, ey = cy - Math.sin(ang * Math.PI / 180) * len;
      fx.appendChild(r);
      r.animate([{ transform: `translate(${cx - s / 2}px,${cy - s / 2}px) rotate(${-ang}deg) scale(.6)` }, { transform: `translate(${ex - s / 2}px,${ey - s / 2}px) rotate(${-ang}deg) scale(.9)` }], { duration: flyMs * A(), easing: 'ease-in', fill: 'forwards' }).onfinish = () => r.remove();
      return b;
    });
    for (let w = 1; w < e.waves.length; w++) {
      e.waves[w].forEach((id) => { const u = els.get(id); if (u) u.classList.add(kind === 'X' ? 'redflash' : 'blueflash'); });
      await sleep(Math.max(8, Math.min(45, 900 / e.waves.length)));
    }
    await sleep(320);
    bs.forEach((b) => b.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 200 * A() }).onfinish = () => b.remove());
  }
  async function playEvents(evs) {
    const tok = runToken;
    for (const e of evs) {
      if (tok !== runToken) return;
      const h = HANDLERS[e.type];
      if (h) await h(e);
    }
  }

  // ---------- うらコマ・アイテムの説明欄 ----------
  const AORI = {
    G7: 'となり4つのコマと、それにつながる同じ柄が、ぜーんぶ7になって消えるぞ！',
    X: 'ナナメ4方向にロケット発射！ 盤の端までふっとばせ！',
    BOOK: 'シューッ！ 近くのひとりぼっちのコマ最大{n}個を、おとなりとおそろいに塗りかえ！ そのうえもう1回めくれるぞ！',
    CHEST: 'なにが入っているかはお楽しみ！ アイテムをゲットだ！',
    BOMB: 'まわりのコマをまとめてドカーン！',
    ROOK: 'タテヨコ4方向にロケット発射！ 十字にまっすぐぶちぬけ！',
    RAINBOW: 'どんな柄にも化けられる！ いちばん大きなつながりに化けて消えるぞ！',
    HOURGLASS: '時間をまきもどせ！ 手数が1回ふえるぞ！',
    SKULL: 'ひいたら3点うばわれる！ めくるときは気をつけろ！',
    MAGNET: '同じタテの列の同じ柄を、グイッと引きよせて消しちゃうぞ！',
    COPY: 'となりの柄をまねっこ！ まわりもおそろいにして、つながった塊ごとまとめて消しちゃうぞ！',
    BIGBOMB: 'まわり5×5を大爆破！ 巻き込まれたうらコマも二度と出てこないぞ！',
    FUJIN: 'びゅうびゅう！ 右から大突風！ コマがぜんぶ左に吹き寄せられて、盤が縦長になるぞ！',
    NAMAZU: 'ナマズが大あばれ！ 盤がぐらぐらゆれて、高い列のコマがドドッと落ちてきて平らになるぞ！',
    GHOST: 'ヒュ〜ドロ！ 相手にとりついて、次の番に取った点をぜんぶ横取りだ！',
    METEOR: '真下へまっさかさま！ 下のコマを全部つぶして、地面でドカーン！',
    SNAKE: 'くねくね進んでコマを{n}個ぱくぱく！ どっちへ行くかはへびまかせ！',
    KOZUCHI: 'ふればもう1回！ 次で消せたらコンボが3段階アップ！',
  };
  const AORI_ITEM = {
    AGAIN: 'ふたごの手でつまんで、このターンは2回めくれる！ 揃っても揃わなくてもおかわりだ！',
    LUCKY7: '7つのラッパでゴールド7を呼びよせろ！ 次にめくるコマは必ずゴールド7！',
    DOUBLE: 'たべると点がばいばい！ このターンの得点が2倍！',
    PEEK: 'まわり9マスの裏をこっそりのぞき見！',
    GPEEK: 'かくれたゴールド7をひとつ見つけ出す！ ただし相手にもまる見えだ！',
    SWAP: 'ワン・ツー・スリー！ となりのコマとすりかえて、つながりを作れ！',
    STEAL: 'ニャッ！ あいてのストックをこっそりいただきだ！',
    BOMB: '好きな場所にばくだんを投げこめ！ まわり3×3がドカーン！',
  };
  function bookCapNow() { return M ? (M.cfg.bookMax > 0 ? M.cfg.bookMax : Ura.autoBookCap(M.cfg.w * M.cfg.h)) : 0; }
  function legendCollapsedDefault() { return !S.legendOpen || window.innerWidth < 900; }
  function buildLegend() {
    const lg = $('#legend');
    if (!S.legend || !M) { lg.classList.add('off'); applyLegendCover(); return; }
    const st = M.state; const tot = st.specialTotals || {};
    const sp = Ura.SPECIAL_KEYS.filter((k) => (tot[k] || 0) > 0);
    const its = new Set();
    if (M.cfg.specials.CHEST && (tot.CHEST || 0) > 0) Ura.ITEM_KEYS.forEach((k) => { if (M.cfg.items[k] && !(M.solo && (Ura.ITEMS[k].noSolo || Ura.ITEMS[k].needsOpponentStock))) its.add(k); });
    M.players.forEach((p) => { if (p.trump) its.add(p.trump); });
    if (!sp.length && !its.size) { lg.classList.add('off'); applyLegendCover(); return; }
    lg.classList.remove('off');
    lg.innerHTML = `<div class="lghead"><span>うらコマ・アイテム</span><button id="lgTog" title="たたむ／ひらく">${lgTogLabel(lg.classList.contains('collapsed'))}</button></div>
      <div class="lgbody">${sp.length ? '<h4>めくると出るうらコマ</h4>' + sp.map((k) => `<div class="lg"><span class="ic">${Icons.special[k]}</span><b>${Ura.SPECIALS[k].name}<span id="lgc_${k}"></span></b><i>${(AORI[k] || Ura.SPECIALS[k].short).replace('{n}', bookCapNow())}</i></div>`).join('') : ''}
      ${its.size ? '<h4>アイテム</h4>' + Array.from(its).map((k) => `<div class="lg"><span class="ic">${Icons.item[k]}</span><b>${Ura.ITEMS[k].name}</b><i>${AORI_ITEM[k] || Ura.ITEMS[k].short}</i></div>`).join('') : ''}</div>`;
    $('#lgTog').onclick = (e) => { e.stopPropagation(); toggleLegend(); };
    lg.onclick = () => { if (lg.classList.contains('collapsed')) toggleLegend(); };
    applyLegendCover();
    updateLegend();
  }
  const lgTogLabel = (collapsed) => (collapsed ? '▶' : phoneLegendOn() ? '✕ 閉じる' : '◀');
  function toggleLegend() {
    const lg = $('#legend'); const c = !lg.classList.contains('collapsed');
    lg.classList.toggle('collapsed', c); S.legendOpen = !c; saveSettings();
    const b = $('#lgTog'); if (b) b.textContent = lgTogLabel(c);
    applyLegendCover();
  }
  // スマホのような狭い画面で説明欄を開いている間は、盤を隠して持ち時間も止める（閉じたら続きから）
  const narrowScreen = () => window.innerWidth < 720 || isPortrait();
  let legendCovering = false;
  // スマホ（狭い・縦長の画面）では右の説明欄を出さずに盤を広くとり、盤の上の「隠れている」帯を押すと説明を重ねて出す
  const phoneLegendOn = () => !!(M && S.legend && narrowScreen());
  function applyLegendCover() {
    const lg = $('#legend');
    const ph = phoneLegendOn();
    if (ph !== document.body.classList.contains('phoneLegend')) {
      document.body.classList.toggle('phoneLegend', ph);
      const b = $('#lgTog'); if (b) b.textContent = lgTogLabel(lg.classList.contains('collapsed'));
      if (!legendCovering) relayout();
    }
    const on = !!(M && !M.over && S.legend && lg && !lg.classList.contains('off') && !lg.classList.contains('collapsed') && narrowScreen());
    if (on === legendCovering) return;
    legendCovering = on;
    document.body.classList.toggle('legendCover', on);
    if (on) pauseTimer(); else { resumeTimer(); relayout(); }
  }
  async function waitUncovered() { while (legendCovering) await sleep(150); }
  function updateLegend() {
    if (!M || !S.legend) return;
    const hs = Ura.hiddenSpecialCounts(M.state).counts;
    Ura.SPECIAL_KEYS.forEach((k) => { const e = $('#lgc_' + k); if (e) { const n = hs[k] || 0; e.textContent = n ? `のこり ${n}` : 'いまは0'; e.className = n ? '' : 'zero'; } });
  }

  // ---------- HUD ----------
  function buildHud() {
    const hud = $('#hud');
    if (M.solo) {
      hud.innerHTML = `<div class="pp p1 active" id="pp0"><div class="nm">ひとりで全消し</div><div class="sc" id="sc0">0</div><div class="mvtxt" id="mt0"></div><div class="slots" id="sl0"></div></div>
        <div id="center"><div id="round"></div><div id="turnmsg"></div><div id="info2"></div></div>`;
    } else {
      hud.innerHTML = [0, 1].map((i) => `<div class="pp p${i + 1}" id="pp${i}"><div class="nm"><span id="nm${i}"></span><span class="wins" id="wn${i}"></span></div><div class="sc" id="sc${i}">0</div><div class="mv" id="mv${i}"></div><div class="mvtxt" id="mt${i}"></div><div class="slots" id="sl${i}"></div><div class="flagon" id="fl${i}" style="display:none"></div></div>`).join('<div id="center"><div id="round"></div><div id="turnmsg"></div><div id="timer"><div></div></div><div id="info2"></div></div>');
    }
  }
  let spraying = null; // おそろいスプレーの缶（塗りかえの間だけ出す）
  const trumpArriving = new Set(); // 切り札が飛んでくる途中のプレイヤー
  function slotHTML(p, which) {
    const it = which === 'stock' ? p.stock : (trumpArriving.has(p.idx) ? null : p.trump);
    const used = which === 'trump' && p.trumpUsed;
    const mine = M && !M.over && Ura.cur(M) === p && p.type === 'human' && !busy;
    const usable = mine && Ura.canUse(M, which);
    const name = it ? Ura.ITEMS[it].name : '';
    return `<div class="slot ${which === 'trump' ? 'trump' : ''} ${it ? 'has' : ''} ${usable ? 'usable' : ''} ${used ? 'used' : ''}" data-slot="${which}" data-p="${p.idx}" title="${it ? name + '：' + Ura.ITEMS[it].short : (which === 'trump' ? '切り札（1試合に1回）' : 'ストック（たからばこで入る）')}">${it ? Icons.item[it] : ''}<span class="lb">${which === 'trump' ? '切り札' : 'ストック'}</span></div>`;
  }
  function updateHud() {
    if (!M) return;
    const cp = Ura.cur(M);
    M.players.forEach((p, i) => {
      const pp = $('#pp' + i); if (!pp) return;
      pp.classList.toggle('active', !M.over && cp === p);
      if (M.solo) {
        $('#sc0').textContent = M.flips + ' 手';
        $('#mt0').textContent = `残り ${Ura.tileCount(M.state)} / ${M.startTiles} 枚`;
      } else {
        $('#nm' + i).textContent = p.name;
        $('#wn' + i).textContent = '★'.repeat(p.wins) + '☆'.repeat(Math.max(0, M.cfg.winsNeeded - p.wins));
        $('#sc' + i).textContent = p.score;
        const mv = $('#mv' + i); const tot = Math.max(M.movesPerPlayer, p.movesLeft);
        const used = Math.max(0, tot - p.movesLeft);
        mv.innerHTML = tot <= 30 ? Array.from({ length: tot }, (_, k) => `<i class="${k < used ? 'used' : ''}"></i>`).join('') : '';
        $('#mt' + i).textContent = `のこり ${Math.max(0, p.movesLeft)} 手`;
        const fl = $('#fl' + i);
        const flags = [];
        if (cp === p && !M.over) { if (M.flags.double) flags.push('×2'); if (M.flags.lucky7) flags.push('ラッパ'); if (M.flags.again) flags.push('てぶくろ'); if (M.inBonus) flags.push('もう1回！'); }
        if (!M.over && M.cursed && M.cursed[i]) flags.push('おばけ付き');
        else if (!M.over && M.cursedNext && M.cursedNext[i]) flags.push('次の番おばけ付き');
        fl.style.display = flags.length ? '' : 'none'; fl.textContent = flags.join(' ');
      }
      const sl = $('#sl' + i);
      const showSlots = M.cfg.trump !== 'NONE' || Object.values(M.cfg.items).some(Boolean);
      sl.innerHTML = showSlots ? (p.trump || M.cfg.trump !== 'NONE' ? slotHTML(p, 'trump') : '') + (M.cfg.specials.CHEST ? slotHTML(p, 'stock') : '') : '';
      sl.querySelectorAll('.slot').forEach((d) => d.addEventListener('click', (ev) => { ev.stopPropagation(); onSlotClick(d.dataset.slot, +d.dataset.p); }));
    });
    $('#round').textContent = M.solo ? (cfgUsed.daily ? '今日の盤面 ' + todayStr() : `横${M.state.w}×縦${M.state.h}・${M.state.kinds}種類`) : `ラウンド ${M.round}（先に${M.cfg.winsNeeded}勝）`;
    const tm = $('#turnmsg');
    if (M.over) tm.textContent = '';
    else if (M.solo) tm.textContent = 'めくって全部消そう';
    else { tm.textContent = /*NET{*/NET && cp.idx === NET.me ? 'あなたのばん' : /*}NET*/cp.name + ' のばん'; tm.style.color = cp.idx === 0 ? 'var(--p1)' : 'var(--p2)'; }
    updateStrip();
    updateLegend();
    scheduleFitCheck();
  }
  // 盤の上の小さな帯：この盤に出るうらコマを「アイコン×いま隠れている数」で全部並べる（メニューを開かずに残り数がわかる）
  // 盤の大きさの見直し：上の欄や帯の高さが変わって盤がはみ出したり余ったりしたら、次の描画で計算し直す
  // コマの見た目の立て直し：演出のあとに残った「終わったアニメーション」を片づけ、コマの大きさ（--s）と位置を計算どおりに戻す。
  // いんせきなどの演出のあとで、盤の枠は大きいのにコマだけ小さく、押せる範囲も小さくなることがあった
  function healBoard() {
    if (!M) return;
    if (CV) { const want = W() * s + 'px'; if (CV.canvas.style.width !== want) { lastWrap = ''; relayoutNow(); } return; }
    if (board.getAnimations) { try { board.getAnimations({ subtree: true }).forEach((a) => { if (a.playState === 'finished') a.cancel(); }); } catch (e) { /* 古いブラウザ */ } }
    const root = document.documentElement;
    if (root.style.getPropertyValue('--s') !== s + 'px') root.style.setProperty('--s', s + 'px');
    if (board.style.width !== W() * s + 'px') { lastWrap = ''; relayout(); return; }
    for (const el of els.values()) setPos(el, el._x, el._y);
  }
  let fitPending = false;
  function scheduleFitCheck() {
    if (fitPending) return; fitPending = true;
    requestAnimationFrame(() => {
      fitPending = false;
      if (!M || CV || legendCovering) return;
      const w = $('#boardWrap'); if (!w.clientWidth || !w.clientHeight) return;
      if (w.clientWidth + 'x' + w.clientHeight !== lastWrap) { lastWrap = ''; relayout(); }
    });
  }
  let stripKey = '';
  function updateStrip() {
    const el = $('#spStrip'); if (!el) return;
    if (!M) { el.innerHTML = ''; stripKey = ''; return; }
    const tot = M.state.specialTotals || {};
    const hs = Ura.hiddenSpecialCounts(M.state).counts;
    const keys = Ura.SPECIAL_KEYS.filter((k) => (tot[k] || 0) > 0);
    const key = (S.legend ? 'L:' : 'N:') + keys.map((k) => k + (hs[k] || 0)).join(',');
    if (key === stripKey) return;
    const setChanged = stripKey.replace(/\d+/g, '') !== key.replace(/\d+/g, ''); stripKey = key;
    el.innerHTML = (keys.length ? '<span class="stl">隠れている</span>' + keys.map((k) => `<span class="st${hs[k] ? '' : ' zero'}" title="${Ura.SPECIALS[k].name}"><span class="sti">${Icons.special[k]}</span>×${hs[k] || 0}</span>`).join('') : '')
      + (S.legend ? '<span class="sthint">タップしてうらコマとアイテムの効果を表示</span>' : '');
    el.onclick = () => { const lg = $('#legend'); if (phoneLegendOn() && lg.classList.contains('collapsed') && !M.over) toggleLegend(); };
    if (setChanged) requestAnimationFrame(() => relayout());
  }
  function msg(html) { $('#msg').innerHTML = html || ''; }

  // ---------- カーソル ----------
  function setCursorColor(idx) { cur.style.setProperty('--cc', idx === 1 ? 'var(--p2)' : 'var(--p1)'); }
  function placeCursor(x, y) {
    cursor = { x, y }; const [px, py] = pxy(x, y); cur.style.transform = `translate(${10 + px}px,${10 + py}px)`; cur.style.display = 'block';
    if (CV && M && Ura.cur(M).type === 'cpu') { // CPUのカーソルが画面外なら追いかける
      const w = $('#boardWrap'); const fl = frame.offsetLeft + 10 + px, ft = frame.offsetTop + 10 + py;
      if (fl < w.scrollLeft || fl + s > w.scrollLeft + w.clientWidth || ft < w.scrollTop || ft + s > w.scrollTop + w.clientHeight) { w.scrollLeft = Math.max(0, fl - w.clientWidth / 2); w.scrollTop = Math.max(0, ft - w.clientHeight / 2); }
    }
  }
  async function moveCursorTo(x, y, playerIdx) {
    let cx = cursor.x, cy = cursor.y;
    const steps = []; while (cx !== x) { cx += Math.sign(x - cx); steps.push([cx, cy]); } while (cy !== y) { cy += Math.sign(y - cy); steps.push([cx, cy]); }
    const stride = Math.max(1, Math.ceil(steps.length / 10));
    for (let i = stride - 1; i < steps.length; i += stride) { placeCursor(steps[i][0], steps[i][1]); sfx.cursor(playerIdx); await sleep(75); }
    placeCursor(x, y);
    await sleep(160);
  }
  async function pressCursor() { cur.classList.add('press'); await sleep(90); cur.classList.remove('press'); }

  // ---------- ヒント・CPUの読み ----------
  function showEvals(evals, ms) {
    let best = 0; evals.forEach((e) => { if (e.ev > best) best = e.ev; });
    board.classList.add('showhint');
    if (CV) {
      CV.showHint = true;
      evals.forEach((e) => { const t = Ura.getT(M.state, e.x, e.y); const el = t && els.get(t.id); if (!el) return; el.hint = e.ev >= 0.05 ? (Math.round(e.ev * 10) / 10).toString() : ''; el.hot = best > 0 && e.ev >= best - 1e-6; });
      req();
      if (ms) return sleep(ms).then(hideEvals);
      return null;
    }
    evals.forEach((e) => {
      const t = Ura.getT(M.state, e.x, e.y); const el = t && els.get(t.id); if (!el) return;
      const hv = el.querySelector('.hintv');
      hv.textContent = e.ev >= 0.05 ? (Math.round(e.ev * 10) / 10).toString() : '';
      hv.classList.toggle('hot', best > 0 && e.ev >= best - 1e-6);
    });
    if (ms) return sleep(ms).then(hideEvals);
    return null;
  }
  function hideEvals() { board.classList.remove('showhint'); if (CV) { CV.showHint = false; req(); } }

  // ---------- 試合ログ ----------
  // Claude に貼って読んでもらう前提の、短い文字のログ。座標は (列,段)：列は左から1、段は下から1。
  // 盤の1マスは「見えている柄＋隠れている側」の2文字（例 31 = 表に3、裏に1。3G = 裏にゴールド7）。
  const SP_CODE = { G7: 'G', X: 'X', BOOK: 'B', CHEST: 'C', BOMB: 'D', ROOK: 'R', RAINBOW: 'N', HOURGLASS: 'H', SKULL: 'S', MAGNET: 'M', COPY: 'P', BIGBOMB: 'Q', SNAKE: 'K', KOZUCHI: 'U', METEOR: 'E', GHOST: 'O', NAMAZU: 'Z', FUJIN: 'F' };
  const SLOT_NAMES = ['さくらんぼ', 'プルーン', 'ベル', 'カエル', '赤い7', 'スイカ', 'レモン', 'BAR'];
  const code = (v) => (typeof v === 'string' ? (SP_CODE[v] || '?') : String(v + 1));
  const vname = (v) => (typeof v === 'string' ? (Ura.SPECIALS[v] ? Ura.SPECIALS[v].name : Ura.ITEMS[v] ? Ura.ITEMS[v].name : v) : '柄' + (v + 1));
  const at = (x, y) => `(${x + 1},${y + 1})`;
  function scoreStr() { return M.solo ? `${M.flips}手目・残り${Ura.tileCount(M.state)}枚` : `${M.players[0].score}-${M.players[1].score}`; }
  function startLog() {
    const c = cfgUsed; const d = new Date();
    const sp = Ura.SPECIAL_KEYS.filter((k) => c.specials[k]);
    const extra = ['cascade', 'comboBonus', 'lastTurnDouble', 'catchUp', 'relocSmall', 'rainbow7'].filter((k) => c[k]);
    if (!M.solo) extra.push('先手:' + ({ same: '毎回同じ', alternate: '交互', loser: '負けた側' }[c.firstRule] || c.firstRule));
    const L = [];
    L.push('# うらがめ 試合ログ v1');
    L.push(`日時: ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}  種: ${c.seed}`);
    L.push(`モード: ${/*NET{*/NET ? 'あいことば対戦' : /*}NET*/{ solo: 'ひとり', pvp: '2人対戦', watch: 'CPU観戦', cpu: 'CPU対戦' }[S.mode] || S.mode}  盤: 横${c.w}×縦${c.h}  柄: ${c.kinds}種（${S.markSet === 'slot' ? SLOT_NAMES.slice(0, c.kinds).map((n, i) => `${i + 1}=${n}`).join(' ') : '1〜' + c.kinds + 'の番号'}）`);
    if (!M.solo) L.push(`${c.winsNeeded}勝先取  ${M.players.map((p, i) => `${i + 1}P=${p.name}${p.type === 'cpu' ? (p.name.includes(LEVELS[p.level] || '@@') ? '' : '［' + (LEVELS[p.level] || p.level) + '］') : '（人）'}`).join('  ')}`);
    L.push(`うらコマ: ${sp.map((k) => `${Ura.SPECIALS[k].name}=${SP_CODE[k]}`).join(' ') || 'なし'}  量: ${S.density}`);
    L.push(`アイテム: ${Object.keys(c.items).filter((k) => c.items[k]).map((k) => Ura.ITEMS[k].name).join('・') || 'なし'}  切り札: ${c.trump === 'NONE' ? 'なし' : c.trump === 'RANDOM' ? 'ランダム（別々）' : c.trump === 'RANDOM_SAME' ? 'ランダム（おそろい）' : Ura.ITEMS[c.trump].name}${extra.length ? '  追加ルール: ' + extra.join(',') : ''}`);
    L.push('記法: 座標は(列,段)＝左から何列目・下から何段目。盤の各マスは「見えている柄＋隠れている側」の2文字（例 31＝表に3・裏に1、2G＝裏にゴールド7）。');
    LOG = L;
  }
  function logRound() {
    if (!LOG) return;
    const st = M.state; const L = LOG;
    L.push('');
    L.push(`## ラウンド${M.round}${M.solo ? '' : `  先手: ${M.turn + 1}P  手数: 1人${M.movesPerPlayer}手`}${M.players.some((p) => p.trump) ? '  切り札: ' + M.players.map((p, i) => `${i + 1}P=${p.trump ? Ura.ITEMS[p.trump].name : 'なし'}`).join(' ') : ''}`);
    const hs = Ura.hiddenSpecialCounts(st).counts;
    L.push(`隠れているうらコマ: ${Object.keys(hs).map((k) => `${Ura.SPECIALS[k].name}×${hs[k]}`).join(' ') || 'なし'}`);
    const n = Ura.tileCount(st);
    if (n <= 400) {
      const H = Math.max(st.h, ...st.cols.map((c) => c.length));
      L.push('盤（上の行が上の段）:');
      for (let y = H - 1; y >= 0; y--) {
        const row = [];
        for (let x = 0; x < st.cols.length; x++) { const t = Ura.getT(st, x, y); row.push(t ? code(Ura.vis(t)) + code(Ura.hid(t)) : '..'); }
        L.push(`${String(y + 1).padStart(2)}| ${row.join(' ')}`);
      }
    } else {
      L.push(`盤: ${n}マス（大きいので盤の図は省略。隠れているうらコマの場所は手の記録で出たときに書く）`);
    }
    L.push('手:');
  }
  let logNo = 0;
  function logLine(s) { if (LOG) LOG.push(s); }
  function logFlip(pIdx, x, y, before, hiddenBefore, r) {
    if (!LOG) return;
    logNo++;
    const res = r.result; const who = M.solo ? '' : `${pIdx + 1}P `;
    let what;
    if (res.special) {
      what = res.rainbow7 ? `ゴールド7がレインボー7に昇華！ ルーレットで${vname(res.rainbow7.face)}に止まり ${res.removed}枚消し` : `${vname(res.special)}！ ${res.removed}枚消し`;
      const ex = [];
      const rw = res.events.find((e) => e.type === 'rewrite'); if (rw) ex.push(`塗りかえ${rw.list.length}枚`);
      if (res.item) ex.push(`${Ura.ITEMS[res.item].name}を入手`);
      const q = res.events.find((e) => e.type === 'quake' || e.type === 'gust'); if (q) ex.push(`${q.moved.length}枚移動（裏は不明に）`);
      if (res.special === 'GHOST' && !M.solo) ex.push(r.ghostBackfire ? 'きまぐれで自分にとりついた' : `${2 - pIdx}Pにとりついた`);
      if (r.bookBonus || r.againBonus || r.kozuchiBonus) ex.push('もう1回');
      if (ex.length) what += '（' + ex.join('、') + '）';
    } else if (res.matched) {
      what = `→${vname(hiddenBefore)} そろって${res.removed}枚消し`;
    } else {
      what = `→${vname(hiddenBefore)} そろわず`;
    }
    const lost = res.lost && res.lost.length ? `  巻き込み: ${res.lost.map((l) => vname(l.sp) + (l.gone ? '(消滅)' : '(隠れ直し)')).join('・')}` : '';
    const steal = res.events.find((e) => e.type === 'ghostSteal');
    const pts = M.solo ? '' : ` ${r.delta >= 0 ? '+' : ''}${r.delta}${r.notes.length ? '(' + r.notes.join('・') + ')' : ''}${steal ? `→おばけが${steal.to + 1}Pへ横取り` : ''}${r.ghostBackfire ? '  おばけのきまぐれ：自分にとりついた（次の自分の番の点は相手へ）' : ''}`;
    logLine(`${logNo}. ${who}${at(x, y)} ${vname(before)}を裏返し ${what}${pts}${lost}  [${scoreStr()}]`);
  }
  function logItem(pIdx, it, slot, targets, res) {
    if (!LOG) return;
    let s = `   ${M.solo ? '' : (pIdx + 1) + 'P '}アイテム「${Ura.ITEMS[it].name}」（${slot === 'trump' ? '切り札' : 'ストック'}）`;
    if (targets) s += ' ' + (targets.length > 2 ? at(targets[0], targets[1]) + '↔' + at(targets[2], targets[3]) : at(targets[0], targets[1]));
    const pk = res.events.find((e) => e.type === 'peek'); if (pk) s += ` ${pk.ids.length}枚の裏が見えた`;
    const gp = res.events.find((e) => e.type === 'gpeek'); if (gp) s += ` ゴールド7は${at(gp.x, gp.y)}にあると見えた`;
    const st = res.events.find((e) => e.type === 'steal'); if (st) s += ` ${st.item ? Ura.ITEMS[st.item].name : 'なし'}をうばった`;
    if (it === 'BOMB') { const rm = res.events.find((e) => e.type === 'remove'); s += ` ${rm ? rm.ids.length : 0}枚消し +${res.points}`; }
    logLine(s + `  [${scoreStr()}]`);
  }
  function logRoundEnd() {
    if (!LOG) return;
    if (M.solo) { logLine(`結果: 全消し ${M.flips}手`); return; }
    const h = M.history[M.history.length - 1];
    logLine(`結果: ${h.scores[0]}-${h.scores[1]} ${h.winner == null ? '引き分け' : (h.winner + 1) + 'P勝ち'}  残り${Ura.tileCount(M.state)}枚`);
    if (M.matchOver) { LOG.push(''); LOG.push(`## 試合結果: ${M.players.map((p, i) => `${i + 1}P ${p.wins}勝`).join(' / ')}  ${M.history.map((x) => `R${x.round} ${x.scores[0]}-${x.scores[1]}`).join('、')}`); }
  }
  async function copyLog(btn) {
    const text = (LOG || []).join('\n');
    let ok = false;
    try { if (navigator.clipboard && window.isSecureContext !== false) { await navigator.clipboard.writeText(text); ok = true; } } catch (e) { ok = false; }
    if (!ok) {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px'; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
    }
    if (ok) { btn.textContent = 'コピーしました'; setTimeout(() => { btn.textContent = '試合ログをコピー'; }, 1800); }
    else {
      // コピーできない環境では、全文を選んだ状態で見せる
      const box = $('#logBox'); if (box) { box.style.display = ''; box.value = text; box.focus(); box.select(); }
      btn.textContent = '下の枠を選んでコピーしてください';
    }
  }
  function logButtonsHTML() { return `<button class="btn sub" id="oLog">試合ログをコピー</button>`; }
  function logBoxHTML() { return `<textarea id="logBox" class="logBox" readonly style="display:none"></textarea><p class="note">ログは ${(LOG || []).length} 行・約${Math.round((LOG || []).join('\n').length / 100) / 10}千字です</p>`; }
  function wireLog() { const b = $('#oLog'); if (b) b.onclick = () => copyLog(b); }

  // ---------- 大量得点の花火（1手で30点以上） ----------
  // 打ち上げ花火5発。粒は1発28個までにして、非力なパソコンでも重くならないようにする
  async function fireworks(n, unit) {
    const layer = document.createElement('div'); layer.className = 'fwLayer'; document.body.appendChild(layer);
    const W0 = innerWidth, H0 = innerHeight;
    const ban = document.createElement('div'); ban.className = 'fwBanner'; ban.innerHTML = `すごい！ <b>${n}${unit}</b> いっきにゲット！`; layer.appendChild(ban);
    ban.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: 0.6 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 500 * A(), fill: 'forwards' });
    const cols = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ffab40'];
    const shells = [];
    for (let k = 0; k < 5; k++) {
      shells.push(new Promise((res) => setTimeout(async () => {
        const x = W0 * (0.15 + 0.7 * ((k * 0.37 + 0.13) % 1)), y = H0 * (0.18 + 0.22 * ((k * 0.61) % 1));
        const c = cols[k % cols.length], c2 = cols[(k + 2) % cols.length];
        sfx.fwUp();
        const tr = document.createElement('div'); tr.className = 'fwTrail'; tr.style.background = c; layer.appendChild(tr);
        try { await tr.animate([{ transform: `translate(${x}px,${H0}px)`, opacity: 1 }, { transform: `translate(${x}px,${y}px)`, opacity: 1 }], { duration: 520 * A(), easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' }).finished; } catch (err) { /* noop */ }
        tr.remove(); sfx.fwBang(k);
        const N = 28, R = Math.min(W0, H0) * 0.16;
        for (let i = 0; i < N; i++) {
          const p = document.createElement('div'); p.className = 'fwP'; p.style.background = i % 3 ? c : c2; layer.appendChild(p);
          const a = (i / N) * Math.PI * 2, rr = R * (0.75 + 0.25 * ((i * 7) % 5) / 4);
          const dx = Math.cos(a) * rr, dy = Math.sin(a) * rr;
          p.animate([{ transform: `translate(${x}px,${y}px) scale(1.2)`, opacity: 1 }, { transform: `translate(${x + dx}px,${y + dy}px) scale(1)`, opacity: 1, offset: 0.55 }, { transform: `translate(${x + dx * 1.1}px,${y + dy * 1.1 + R * 0.5}px) scale(.4)`, opacity: 0 }], { duration: 1100 * A(), easing: 'ease-out', fill: 'forwards' });
        }
        const fl = document.createElement('div'); fl.className = 'fwFlash'; fl.style.left = x + 'px'; fl.style.top = y + 'px'; fl.style.background = `radial-gradient(circle, ${c}cc, transparent 70%)`; layer.appendChild(fl);
        fl.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 500 * A(), fill: 'forwards' });
        res();
      }, k * 330 * A())));
    }
    await Promise.all(shells);
    await sleep(1200);
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 * A(), fill: 'forwards' }).onfinish = () => layer.remove();
    await sleep(250);
  }

  // ---------- 切り札の紹介（試合の最初） ----------
  async function showTrumps() {
    const list = M.players.filter((p) => p.trump && !p.trumpUsed);
    if (!list.length) return;
    list.forEach((p) => trumpArriving.add(p.idx)); updateHud();
    const box = document.createElement('div'); box.className = 'trumpIntro';
    box.innerHTML = '<div class="ti-title">この試合の切り札</div>' + list.map((p) => `<div class="ti-row" data-p="${p.idx}"><span class="ti-who">${M.solo ? '' : (p.idx + 1) + 'P：'}${escapeHtml(p.name)}</span><span class="ti-ic">${Icons.item[p.trump]}</span><span class="ti-name">${Ura.ITEMS[p.trump].name}</span></div>`).join('') + '<div class="ti-note">1試合に1回だけ使えます</div>' + (M.stealBoost ? '<div class="ti-note">どろぼうネコがあるので、このラウンドはたからばこが多め</div>' : '');
    document.body.appendChild(box);
    sfx.chest();
    box.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 300 * A(), easing: 'ease-out' });
    await sleep(1600);
    for (const row of box.querySelectorAll('.ti-row')) {
      const idx = +row.dataset.p; const ic = row.querySelector('.ti-ic');
      const target = document.querySelector(`#sl${idx} .slot.trump`);
      const a = ic.getBoundingClientRect(); const b = target ? target.getBoundingClientRect() : a;
      const fly = document.createElement('div'); fly.className = 'tiFly'; fly.innerHTML = ic.innerHTML;
      fly.style.left = a.left + 'px'; fly.style.top = a.top + 'px'; fly.style.width = a.width + 'px'; fly.style.height = a.height + 'px';
      document.body.appendChild(fly); ic.style.visibility = 'hidden';
      sfx.swap();
      try {
        await fly.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${a.width ? b.width / a.width : 1})` }], { duration: 650 * A(), easing: 'cubic-bezier(.5,-0.3,.5,1.3)', fill: 'forwards' }).finished;
      } catch (e) { /* noop */ }
      fly.remove(); trumpArriving.delete(idx); updateHud(); sfx.item();
      const t2 = document.querySelector(`#sl${idx} .slot.trump`);
      if (t2) t2.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 350 * A(), easing: 'ease-out' });
      await sleep(150);
    }
    box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 250 * A() }).onfinish = () => box.remove();
    await sleep(250);
  }

  // ---------- 進行 ----------
  function players() {
    const lv = S.cpuLevel;
    if (S.mode === 'solo') return [{ name: 'あなた', type: 'human' }];
    if (S.mode === 'pvp') return [{ name: S.p1Name || '1P', type: 'human' }, { name: S.p2Name || '2P', type: 'human' }];
    if (S.mode === 'watch') return [{ name: 'CPU（' + LEVELS[S.cpuLevel1].replace(/（.*/, '') + '）', type: 'cpu', level: S.cpuLevel1 }, { name: 'CPU（' + LEVELS[lv].replace(/（.*/, '') + '）', type: 'cpu', level: lv }];
    return [{ name: S.p1Name || 'あなた', type: 'human' }, { name: 'CPU（' + LEVELS[lv].replace(/（.*/, '') + '）', type: 'cpu', level: lv }];
  }
  function todayStr() { const d = new Date(); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; }
  function dailySeed() { const d = new Date(); let h = 2166136261; for (const ch of `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${S.w}x${S.h}-${S.kinds}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  async function startMatch(opts) {
    opts = opts || {};
    runToken++; paused = false; stopTimer(); hideOverlay(); hideEvals(); trumpArriving.clear(); document.querySelectorAll('.trumpIntro,.tiFly,.lostBox,.fwLayer').forEach((e) => e.remove());
    Sfx.ensure();
    const solo = S.mode === 'solo';
    let seed = opts.sameSeed && lastSeed != null ? lastSeed : null;
    if (solo && S.daily) seed = dailySeed();
    if (seed == null) seed = (Math.random() * 4294967296) >>> 0;
    lastSeed = seed;
    cfgUsed = buildCfg(seed); cfgUsed.daily = solo && S.daily;
    M = Ura.newMatch(cfgUsed, players(), { solo });
    startLog(); logNo = 0;
    buildHud();
    await startRound();
  }
  async function startRound() {
    const tok = ++runToken;
    Ura.startRound(M);
    logRound();
    clearBoard();
    $('#legend').classList.toggle('collapsed', legendCollapsedDefault());
    buildLegend(); updateHud(); layoutSize();
    busy = true;
    render(true);
    if (CV) {
      // 大きな盤：ふわっと現れる
      Ura.forEachTile(M.state, (t, x, y) => { const el = els.get(t.id); el.placed = false; setPos(el, x, y); el.alpha = 0; tween(el, { alpha: 1 }, 300 + ((x + y) % 10) * 25); });
      updateHud();
      msg(M.solo ? 'コマを選ぶと裏返ります。隣と同じ柄になれば消えます。' : `ラウンド ${M.round} スタート！ 先手は ${M.players[M.turn].name}`);
      sfx.turn();
      await sleep(600);
      if (tok !== runToken) return;
      if (M.round === 1) await showTrumps();
      if (tok !== runToken) return;
      placeCursor(Math.floor(W() / 2), Math.floor(H() / 2));
      nextTurn();
      return;
    }
    // 上から降ってくる登場演出
    const list = [];
    Ura.forEachTile(M.state, (t, x, y) => { const el = els.get(t.id); el._x = x; el._y = y; const [px, py] = pxy(x, y); el.style.transition = 'none'; el.style.transform = `translate(${px}px,${py - s * (H() + 1)}px)`; list.push([el, x, y]); });
    board.offsetWidth; // 反映
    updateHud();
    msg(M.solo ? 'コマを選ぶと裏返ります。隣と同じ柄になれば消えます。' : `ラウンド ${M.round} スタート！ 先手は ${M.players[M.turn].name}`);
    list.forEach(([el, x, y], i) => {
      setTimeout(() => { if (tok !== runToken) return; el.style.transition = ''; setPos(el, x, y); }, (x * 35 + y * 12) * A());
    });
    sfx.turn();
    await sleep(Math.min(900, W() * 35 + H() * 12 + 350));
    if (tok !== runToken) return;
    if (M.round === 1) await showTrumps();
    if (tok !== runToken) return;
    placeCursor(Math.floor(W() / 2), Math.floor(H() / 2));
    nextTurn();
  }
  function nextTurn() {
    if (!M) return;
    if (M.over) { roundEnd(); return; }
    healBoard();
    updateHud();
    const p = Ura.cur(M);
    setCursorColor(p.idx);
    /*NET{*/if (NET) { netNextTurn(p); return; }/*}NET*/
    if (p.type === 'cpu') { busy = true; updateHud(); cpuTurn(runToken); }
    else {
      busy = false; updateHud();
      if (!M.solo) sfx.turn();
      startTimer();
      if (S.hint) showEvals(Ura.allEvals(M.state, false, true));
    }
  }
  async function cpuTurn(tok) {
    await sleep(M.players.every((p) => p.type === 'cpu') ? 350 : 500);
    for (let g = 0; g < 6; g++) {
      await waitUncovered(); // 説明欄で盤が隠れている間は、CPUも待つ
      if (tok !== runToken || M.over) return;
      const d = Ura.cpuDecide(M);
      if (!d) return;
      if (d.kind === 'item') { await doItem(d.slot, d.targets, true); continue; }
      if (S.cpuThoughts) {
        const lv = Ura.cur(M).level;
        await showEvals(Ura.allEvals(M.state, lv === 'cheat', true), 900);
        if (tok !== runToken) return;
      }
      await moveCursorTo(d.x, d.y, Ura.cur(M).idx);
      if (tok !== runToken) return;
      await doFlip(d.x, d.y);
      return;
    }
  }
  async function doFlip(x, y, viaNet) {
    if (!Ura.getT(M.state, x, y)) return;
    const tok = runToken;
    busy = true; stopTimer(); hideEvals(); updateHud();
    sfx.select();
    /*NET{*/if (NET && !viaNet) { const [okW] = await Promise.all([netWrite({ k: 'f', x, y }), pressCursor()]); if (!okW || tok !== runToken) return; } else/*}NET*/ await pressCursor();
    /*NET{*/if (NET) netBegin();/*}NET*/
    const t = Ura.getT(M.state, x, y); const el0 = els.get(t.id);
    const [ocx, ocy] = el0 ? center(el0) : boardCenter();
    const pIdx = Ura.cur(M).idx;
    const before = Ura.vis(t), hiddenBefore = Ura.hid(t);
    const r = Ura.playFlip(M, x, y);
    if (!r) { busy = false; return; }
    logFlip(pIdx, x, y, before, hiddenBefore, r);
    await playEvents(r.events);
    if (tok !== runToken) return;
    if (M.solo) { if (r.result.removed) popup(`${r.result.removed}枚`, ocx, ocy, r.result.removed >= 8 ? 'gold' : ''); }
    else if (r.delta) popup((r.delta > 0 ? '+' : '') + r.delta + (r.notes.length ? ' ' + r.notes.join('・') : ''), ocx, ocy, r.delta < 0 ? 'bad' : (r.delta >= 10 ? 'gold' : ''));
    const big = M.solo ? r.result.removed : r.delta;
    if (S.fireworks && big >= 30) { await fireworks(big, M.solo ? '枚' : '点'); if (tok !== runToken) return; }
    if (S.commentary) msg(comment(r, pIdx) + lostNote(r.result.lost)); else msg('');
    render(); updateHud();
    if (r.kozuchiBonus) { const [bx, by] = boardCenter(); popup('うちでのこづち！ もう1回！', bx, by, 'gold', 1400); sfx.item(); msg(`<b>うちでのこづち</b>：${M.players[pIdx].name} はもう1回めくれる。消せたらコンボが3段階アップ！`); }
    else if (r.bookBonus) { const [bx, by] = boardCenter(); popup('もう1回！', bx, by, 'gold', 1200); sfx.item(); msg(`<b>おそろいスプレーのごほうび</b>：${M.players[pIdx].name} はもう1回めくれる（手数は減らない）`); }
    else if (r.againBonus) { const [bx, by] = boardCenter(); popup('もう1回！', bx, by, 'gold', 1000); sfx.item(); msg(`<b>ふたごのてぶくろ</b>：${M.players[pIdx].name} はもう1回めくれる（手数は減らない）`); }
    if (r.earlyEnd) msg('もう誰も消せる並びがないので、ラウンド終了です');
    if (r.roundOver && Ura.tileCount(M.state) === 0) { const [bx, by] = boardCenter(); popup('全消し！', bx, by, 'gold', 1400); if (!M.solo) sfx.fanfare(); }
    if (r.roundOver) { await sleep(550); if (tok === runToken) roundEnd(); return; }
    nextTurn();
  }
  function lostNote(lost) {
    if (!lost || !lost.length || M.over) return '';
    const g = lost.filter((l) => l.gone), h = lost.filter((l) => !l.gone);
    const nm = (a) => a.map((l) => Ura.SPECIALS[l.sp].name).join('・');
    return (g.length ? `（吹き飛んだ${nm(g)}はもう出てこない）` : '') + (h.length ? `（巻き込まれた${nm(h)}は別の場所に隠れ直した）` : '');
  }
  function comment(r, pIdx) {
    const who = M.players[pIdx].name;
    const sp = r.result.special;
    const n = r.result.removed;
    if (sp === 'G7' && r.result.rainbow7) return `<b>レインボー7！</b> ルーレットで止まった柄を ${who} が ${n} 枚まとめて消した！`;
    if (sp === 'G7') return `<b>ゴールド7！</b> ${who} が ${n} 枚まとめて消した！`;
    if (sp === 'SKULL') return `${who} はドクロを引いてしまった…`;
    if (sp === 'CHEST') return `${who} はたからばこから <b>${r.result.item ? Ura.ITEMS[r.result.item].name : 'なにも'}</b> を手に入れた`;
    if (sp) return `<b>${Ura.SPECIALS[sp].name}</b>！ ${n} 枚消えた`;
    if (n >= 10) return `大きなつながりを取った！ <b>${n}</b> 枚`;
    if (n >= 2) return `${who}：${n} 枚消した`;
    if (r.result.events.some((e) => e.type === 'flip' && e.showing === 'front')) return `${who} は裏を表に戻した`;
    return `${who}：そろわず`;
  }

  // ---------- アイテム ----------
  function onSlotClick(slot, pIdx) {
    if (!M || busy || M.over) return;
    const p = Ura.cur(M);
    if (p.idx !== pIdx || p.type !== 'human') return;
    if (!Ura.canUse(M, slot)) return;
    const it = slot === 'stock' ? p.stock : p.trump;
    const need = Ura.ITEMS[it].target;
    if (need) {
      targeting = { slot, need, picks: [] };
      Array.from(els.values()).forEach((el) => el.classList.add('target'));
      msg(it === 'PEEK' ? '<b>のぞきめがね</b>：のぞきたい場所のまん中のコマを選んでね。まわり3×3の裏が見えます（Escでやめる）' : it === 'BOMB' ? '<b>ばくだん</b>：投げこむ場所のまん中のコマを選んでね。まわり3×3が吹き飛びます（Escでやめる）' : '<b>すりかえ手品</b>：1つ目のコマを選んでください（Escでやめる）');
      const [bx, by] = boardCenter();
      popup(it === 'PEEK' ? 'のぞく場所を選んでね' : it === 'BOMB' ? 'ばくだんを投げる場所を選んでね' : '入れかえるコマを選んでね', bx, by, 'small', 1600);
      if (need === 1) peekPreview(cursor.x, cursor.y);
      return;
    }
    doItem(slot, null, false);
  }
  function cancelTargeting() {
    targeting = null;
    Array.from(els.values()).forEach((el) => el.classList.remove('target', 'selA', 'dim', 'peekarea'));
  }
  async function doItem(slot, targets, isCpu) {
    const p = Ura.cur(M);
    const it = slot === 'stock' ? p.stock : p.trump;
    if (isCpu && targets) {
      await moveCursorTo(targets[0], targets[1], p.idx);
      if (targets.length > 2) { await moveCursorTo(targets[2], targets[3], p.idx); }
    }
    busy = true; stopTimer(); hideEvals();
    /*NET{*/if (NET && !isCpu) { const tk = runToken; if (!(await netWrite({ k: 'i', slot, t: targets || null })) || tk !== runToken) return; }
    if (NET) netBegin();/*}NET*/
    const res = Ura.useItem(M, slot, targets);
    if (!res || res.error) { msg(res && res.error ? res.error : 'いまは使えません'); busy = isCpu; if (!isCpu) startTimer(); /*NET{*/if (NET) netAfterItem(isCpu);/*}NET*/ return; }
    if (res.events) logItem(p.idx, it, slot, targets, res);
    msg(`${p.name} は <b>${Ura.ITEMS[it].name}</b> を使った`);
    const tok = runToken;
    let pc = null;
    if (it === 'BOMB' && targets) { const t = Ura.getT(M.state, targets[0], targets[1]); const el0 = t && els.get(t.id); pc = el0 ? center(el0) : boardCenter(); }
    await playEvents(res.events);
    if (tok !== runToken) return;
    render(); updateHud();
    if (it === 'BOMB' && pc) {
      const n = res.events.find((e) => e.type === 'remove'); const k = n ? n.ids.length : 0;
      popup(M.solo ? `${k}枚` : `+${res.points}`, pc[0], pc[1], res.points >= 8 ? 'gold' : '');
      if (S.commentary) msg(`${p.name} の <b>ばくだん</b>！ ${k} 枚吹き飛んだ` + lostNote(res.events.find((e) => e.type === 'lost') && res.events.find((e) => e.type === 'lost').list));
      if (res.earlyEnd) msg('もう誰も消せる並びがないので、ラウンド終了です');
      if (res.roundOver) {
        if (Ura.tileCount(M.state) === 0) { const [bx, by] = boardCenter(); popup('全消し！', bx, by, 'gold', 1400); if (!M.solo) sfx.fanfare(); }
        busy = true; await sleep(550); if (tok === runToken) roundEnd(); return;
      }
    }
    if (!isCpu) {
      busy = false; updateHud(); startTimer(); if (S.hint/*NET{*/ && !NET/*}NET*/) showEvals(Ura.allEvals(M.state, false, true));
      // アイテムを使っても手番は続く。「もう1回！」と同じように、盤の上に大きく「つづけてどうぞ！」と出す
      if (!M.over) {
        popup('つづけてどうぞ！', ...boardCenter(), 'gold', 1200); sfx.item();
        msg(`まだ <b>${escapeHtml(p.name)}</b> の番です。めくるコマを選んでください`);
      }
    }
    /*NET{*/if (NET && tok === runToken && !M.over) netAfterItem(isCpu);/*}NET*/
  }

  // ---------- 入力 ----------
  function onTileClick(el) {
    if (!M || busy || M.over || legendCovering) return;
    const p = Ura.cur(M); if (p.type !== 'human') return;
    Sfx.ensure();
    const x = el._x, y = el._y;
    if (targeting) {
      if (targeting.need === 1) { const sl = targeting.slot; cancelTargeting(); doItem(sl, [x, y], false); return; }
      if (!targeting.picks.length) {
        targeting.picks.push([x, y]); el.classList.add('selA');
        Array.from(els.values()).forEach((u) => { if (Math.abs(u._x - x) + Math.abs(u._y - y) !== 1 && u !== el) u.classList.add('dim'); });
        msg('<b>すりかえ手品</b>：となりのコマを選んでください');
        return;
      }
      const [ax, ay] = targeting.picks[0];
      if (Math.abs(ax - x) + Math.abs(ay - y) !== 1) { msg('となり合うコマを選んでください'); return; }
      const sl = targeting.slot; cancelTargeting(); doItem(sl, [ax, ay, x, y], false); return;
    }
    placeCursor(x, y);
    doFlip(x, y);
  }
  function onTileHover(el) {
    if (!M || busy || M.over) return;
    if (Ura.cur(M).type !== 'human') return;
    placeCursor(el._x, el._y);
    if (targeting && targeting.need === 1) peekPreview(el._x, el._y);
  }
  // のぞきめがねで選ぶとき、のぞける3×3を光らせて見せる
  function peekPreview(x, y) {
    for (const u of els.values()) u.classList.toggle('peekarea', Math.abs(u._x - x) <= 1 && Math.abs(u._y - y) <= 1);
  }
  document.addEventListener('keydown', (e) => {
    if ($('#overlay').classList.contains('show')) { if (e.key === 'Escape' && ['title', 'settings', 'rules', 'records'].includes(ovKind) && M && !M.over) closeToGame(); return; }
    if (e.key === 'Escape') { if (targeting) { cancelTargeting(); msg(''); } else showTitle(); return; }
    if (!M || busy || M.over || legendCovering || Ura.cur(M).type !== 'human') return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (d) { e.preventDefault(); placeCursor(Math.max(0, Math.min(W() - 1, cursor.x + d[0])), Math.max(0, Math.min(H() - 1, cursor.y + d[1]))); sfx.cursor(Ura.cur(M).idx); if (targeting && targeting.need === 1) peekPreview(cursor.x, cursor.y); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const t = Ura.getT(M.state, cursor.x, cursor.y);
      if (t) onTileClick(els.get(t.id));
      return;
    }
    if (e.key === 'z' || e.key === 'Z') onSlotClick('stock', Ura.cur(M).idx);
    if (e.key === 'x' || e.key === 'X') onSlotClick('trump', Ura.cur(M).idx);
  });

  // ---------- 制限時間 ----------
  function turnSeconds() {
    let sec = TIMER_SEC[/*NET{*/NET ? M.cfg.netTimer : /*}NET*/S.timer] || 0;
    if (!sec || M.solo) return 0;
    if (/*NET{*/NET ? M.cfg.netSpeedup : /*}NET*/S.timerSpeedup) sec = Math.max(4, sec - M.turnsTaken * 0.5);
    return sec;
  }
  let timerLeft = null, timerPaused = null;
  function pauseTimer() { if (timer && timerLeft != null) { timerPaused = timerLeft; stopTimer(); } }
  function resumeTimer() {
    if (timerPaused == null) return;
    const left = timerPaused; timerPaused = null;
    if (M && !M.over && !busy && Ura.cur(M).type === 'human') startTimer(left);
  }
  function startTimer(resumeLeft, watchOnly) { // watchOnly：相手の番の残り時間を見せるだけ（時間切れは相手の端末が決める）
    stopTimer(); timerPaused = null;
    const bar = $('#timer'); if (!bar) return;
    const sec = turnSeconds();
    if (!sec) { bar.style.visibility = 'hidden'; return; }
    bar.style.visibility = 'visible';
    const fill = bar.firstElementChild; const t0 = performance.now() - (resumeLeft != null ? (sec - resumeLeft) * 1000 : 0); let lastTick = 99;
    if (legendCovering/*NET{*/ && !NET/*}NET*/) { timerLeft = resumeLeft != null ? resumeLeft : sec; timerPaused = timerLeft; fill.style.transform = `scaleX(${timerLeft / sec})`; return; }
    const tok = runToken;
    const loop = () => {
      if (tok !== runToken || !timer) return;
      const left = sec - (performance.now() - t0) / 1000; timerLeft = left;
      fill.style.transform = `scaleX(${Math.max(0, left / sec)})`;
      bar.classList.toggle('low', left < 3);
      if (left < 3 && Math.ceil(left) < lastTick && !watchOnly) { lastTick = Math.ceil(left); sfx.tick(); }
      if (left <= 0) { stopTimer(); if (!watchOnly) onTimeout(); return; }
      timer = requestAnimationFrame(loop);
    };
    timer = requestAnimationFrame(loop);
  }
  function stopTimer() { if (timer) cancelAnimationFrame(timer); timer = null; const bar = $('#timer'); if (bar) bar.classList.remove('low'); }
  async function onTimeout() {
    if (!M || M.over || busy) return;
    busy = true; cancelTargeting(); hideEvals();
    /*NET{*/if (NET) { const tk = runToken; if (!(await netWrite({ k: 'p' })) || tk !== runToken) return; }
    await doPass();
  }
  async function doPass() {
    if (NET) netBegin();
    busy = true; stopTimer(); cancelTargeting(); hideEvals();/*}NET*/
    const pp = Ura.cur(M).idx;
    const r = Ura.passTurn(M);
    logLine(`   ${pp + 1}P 時間切れ（めくらずに交代）  [${scoreStr()}]`);
    await playEvents(r.events);
    render(); updateHud();
    if (r.roundOver) { roundEnd(); return; }
    nextTurn();
  }

  // ---------- ラウンド終了 ----------
  function soloKey() {
    const sp = Ura.SPECIAL_KEYS.filter((k) => cfgUsed.specials[k]).join('+');
    return `${cfgUsed.w}x${cfgUsed.h}・${cfgUsed.kinds}種・${sp || 'なし'}${cfgUsed.daily ? '・今日' + todayStr() : ''}`;
  }
  function roundEnd() {
    stopTimer(); busy = true; cur.style.display = 'none'; updateHud();
    applyLegendCover();
    logRoundEnd();
    if (M.solo) {
      const rec = loadRecords(); const key = soloKey();
      const old = rec[key];
      const isNew = !old || M.flips < old.best;
      if (isNew) rec[key] = { best: M.flips, date: new Date().toISOString().slice(0, 10) };
      saveRecords(rec);
      sfx.clear();
      overlay(`<div class="dlg" style="text-align:center"><h2>全消し！</h2><div class="big">${M.flips} 手</div>
        ${isNew ? '<div class="newrec">ベスト記録！</div>' : `<p>ベスト：${old.best} 手（${old.date}）</p>`}
        <p class="note">${key}</p>
        <div class="btns"><button class="btn" id="oSame">同じ盤面でもう一度</button><button class="btn" id="oNew">新しい盤面</button>${logButtonsHTML()}<button class="btn sub" id="oMenu">メニュー</button></div>${logBoxHTML()}</div>`);
      wireLog();
      $('#oSame').onclick = () => startMatch({ sameSeed: true });
      $('#oNew').onclick = () => startMatch();
      $('#oMenu').onclick = showTitle;
      if (cfgUsed.daily) $('#oNew').style.display = 'none';
      return;
    }
    const h = M.history[M.history.length - 1];
    const [a, b] = M.players;
    const humanIdx = M.players.findIndex((p) => p.type === 'human');
    if (h.winner == null) sfx.turn(); else if (humanIdx < 0 || h.winner === humanIdx || S.mode === 'pvp') sfx.roundWin(); else sfx.roundLose();
    const wname = h.winner == null ? '引き分け' : M.players[h.winner].name + ' の勝ち';
    if (M.matchOver) {
      const mw = a.wins > b.wins ? 0 : 1;
      setTimeout(() => sfx.matchWin(), 700);
      overlay(`<div class="dlg" style="text-align:center"><h2>${M.players[mw].name} の優勝！</h2>
        <div class="res"><div>${a.name}<b style="color:var(--p1)">${a.wins}勝</b></div><div>${b.name}<b style="color:var(--p2)">${b.wins}勝</b></div></div>
        <p class="note">${M.history.map((x) => `R${x.round}: ${x.scores[0]} − ${x.scores[1]}`).join('　')}</p>
        <div class="btns"><button class="btn" id="oAgain">もう一度</button>${logButtonsHTML()}<button class="btn sub" id="oMenu">メニュー</button></div>${logBoxHTML()}</div>`);
      wireLog();
      $('#oAgain').onclick = () => startMatch();
      $('#oMenu').onclick = showTitle;
      /*NET{*/if (NET) { $('#oAgain').textContent = 'もう一度（部屋にもどる）'; $('#oAgain').onclick = () => netExit('again'); $('#oMenu').onclick = () => netExit('menu'); NET.done = true; }/*}NET*/
      return;
    }
    overlay(`<div class="dlg" style="text-align:center"><h2>ラウンド ${M.round}：${wname}</h2>
      <div class="res"><div>${a.name}<b style="color:var(--p1)">${a.score}</b></div><div>${b.name}<b style="color:var(--p2)">${b.score}</b></div></div>
      <p>${a.name} ${'★'.repeat(a.wins)}　${b.name} ${'★'.repeat(b.wins)}（先に${M.cfg.winsNeeded}勝）</p>
      <div class="btns"><button class="btn" id="oNext">次のラウンド</button></div></div>`);
    $('#oNext').onclick = () => { hideOverlay(); startRound(); };
    if (S.mode === 'watch') setTimeout(() => { if ($('#oNext')) $('#oNext').click(); }, 2500);
  }

  // ---------- オーバーレイ ----------
  function overlay(html, kind) { ovKind = kind || ''; const o = $('#overlay'); o.innerHTML = html; o.classList.add('show'); }
  function hideOverlay() { $('#overlay').classList.remove('show'); ovKind = ''; }
  function closeToGame() { hideOverlay(); if (paused) { paused = false; nextTurnResume(); } }
  function closeSub() { if (M && !M.over) closeToGame(); else showTitle(); }

  // タイトルに並べるCPUの強さ（ふだんの5段階を先に、ほかはあとに）
  function titleLevelKeys() { const main = ['weak', 'normal', 'strong', 'expert', 'cheat'].filter((k) => LEVELS[k]); return main.concat(Object.keys(LEVELS).filter((k) => !main.includes(k))); }
  // タイトルの盤の大きさの選択肢（縦長の画面なら縦長の盤を先に出して「おすすめ」と書く）
  function titleSizeOptions() {
    const land = SIZES.filter(([w, h]) => w >= h), port = SIZES.filter(([w, h]) => w < h);
    const opt = ([w, h]) => `<option value="${w}x${h}" ${S.w === w && S.h === h ? 'selected' : ''}>横${w}×縦${h}（${w * h}マス）</option>`;
    const cur = SIZES.some(([w, h]) => w === S.w && h === S.h) ? '' : `<option value="${S.w}x${S.h}" selected>横${S.w}×縦${S.h}（いまの設定）</option>`;
    const g1 = `<optgroup label="横長${isPortrait() ? '' : '（この画面におすすめ）'}">${land.map(opt).join('')}</optgroup>`;
    const g2 = `<optgroup label="縦長${isPortrait() ? '（この画面におすすめ）' : '（スマホの縦画面向け）'}">${port.map(opt).join('')}</optgroup>`;
    return cur + (isPortrait() ? g2 + g1 : g1 + g2);
  }
  // 表示の明るさ：自動（端末の設定に合わせる）／ライト／ダーク
  const THEMES = { auto: '自動', light: 'ライト', dark: 'ダーク' };
  const mqLight = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function applyTheme() {
    const t = S.theme === 'light' || S.theme === 'dark' ? S.theme : (mqLight && mqLight.matches ? 'light' : 'dark');
    document.documentElement.dataset.theme = t;
  }
  if (mqLight) { const on = () => { if (!S.theme || S.theme === 'auto') applyTheme(); }; if (mqLight.addEventListener) mqLight.addEventListener('change', on); else if (mqLight.addListener) mqLight.addListener(on); }
  const themeSwitch = () => `<div class="themeSw" role="group" aria-label="表示の明るさ"><span>表示</span>${Object.entries(THEMES).map(([k, v]) => `<button class="thBtn ${(S.theme || 'auto') === k ? 'on' : ''}" data-th="${k}" aria-pressed="${(S.theme || 'auto') === k}">${v}</button>`).join('')}</div>`;
  function showTitle() {
    /*NET{*/if (NET) { if (M && !M.over && !NET.done) { netMenu(); return; } netQuit(); if (window.UraNet) window.UraNet.leave(); }/*}NET*/
    if (M && !M.over && !paused) paused = true;
    runToken++; stopTimer(); busy = true; cancelTargeting();
    const setName = () => Icons.SETS[S.markSet] ? Icons.SETS[S.markSet].name.replace(/（.*）/, '') : S.markSet;
    const titleIcons = () => [0, 1, 2, 3, 4].map((i, k) => `<div style="animation-delay:${k * 0.2}s">${Icons.face(S.markSet, i)}</div>`).join('') + `<div style="animation-delay:1s">${Icons.gold7}</div>`;
    overlay(`<div class="dlg" style="max-width:720px">
      ${themeSwitch()}
      <p class="titlelogo">うらがめ</p><p class="titlesub">めくって、そろえて、ゴールド7。（非公式のファンメイド作品）</p>
      <div class="titleicons" id="tMarks" role="button" tabindex="0" title="押すとコマの柄が切り替わります">${titleIcons()}</div><p class="markTip" id="tMarkName">コマの柄：${setName()}（上のコマを押すと切り替え）</p>
      <div class="presetGroups">${PRESET_GROUPS.map(([g, ks]) => `<div class="pg${(g.includes('縦長') && isPortrait()) || (g.includes('横長') && !isPortrait()) ? ' rec' : ''}"><span class="pgl">${g}</span><span class="presets">${ks.map((k) => `<button class="preset ${S.preset === k ? 'on' : ''}" data-p="${k}" title="${PRESETS[k].desc}">${PRESETS[k].label}</button>`).join('')}</span></div>`).join('')}
        <div class="pg"><span class="pgl">自分で決める</span><span class="presets"><button class="preset ${S.preset === 'custom' ? 'on' : ''}" data-p="custom">カスタム（設定どおり）</button>${PRESETS.classic ? `<button class="preset ${S.preset === 'classic' ? 'on' : ''}" data-p="classic" title="${PRESETS.classic.desc}">${PRESETS.classic.label}</button>` : ''}</span></div></div>
      <p class="note" style="text-align:center" id="tDesc">${S.preset === 'custom' || !PRESETS[S.preset] ? '設定画面の内容で遊びます' : PRESETS[S.preset].desc}</p>
      ${isPortrait() && S.w > S.h ? `<div class="tallTip">縦長の画面なので、盤も縦長（横${S.h}×縦${S.w}）にするとコマが大きく見えます <button class="btn sub" id="tTall">縦長にする</button></div>` : ''}
      <div class="titleTile"><div class="ttl">CPUの強さ</div><div class="lvBtns" id="tLvBtns">${titleLevelKeys().map((k) => `<button class="lvBtn ${S.cpuLevel === k ? 'on' : ''}${['weak', 'normal', 'strong', 'expert', 'cheat'].includes(k) ? '' : ' alt'}" data-lv="${k}" aria-pressed="${S.cpuLevel === k}">${LEVELS[k].replace(/（.*/, '')}</button>`).join('')}</div></div>
      <div class="titleTile"><div class="ttl">盤の大きさ</div><select id="tSize" class="bigSel">${titleSizeOptions()}</select></div>
      <div class="modes">
        <div class="mode" role="button" tabindex="0" data-m="cpu"><b>CPUと対戦</b><span>強さ：<span id="tLvName">${LEVELS[S.cpuLevel] || ''}</span>（上で選べます）</span></div>
        <div class="mode" role="button" tabindex="0" data-m="pvp"><b>ふたりで対戦</b><span>1台を交互に。カーソルの色で手番がわかります</span></div>
        <div class="mode" role="button" tabindex="0" data-m="solo"><b>ひとりで全消し</b><span>全部消すまでの手数を競う。ベストは保存されます${S.daily ? '（今日の盤面）' : ''}</span></div>
        ${/*NET{*/window.UraNet && window.UraNet.available() ? '<div class="mode net" role="button" tabindex="0" id="tNet"><b>あいことばで対戦</b><span>2台のスマホやパソコンで。同じあいことばを入れた人と遊べます</span></div>' : /*}NET*/''}
        <div class="mode" role="button" tabindex="0" data-m="watch"><b>CPU同士を観戦</b><span>左：<select id="tLv1">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${S.cpuLevel1 === k ? 'selected' : ''}>${v.replace(/（.*/, '')}</option>`).join('')}</select> 右はCPUの強さ</span></div>
      </div>
      <div class="btns"><button class="btn sub" id="tSet">設定</button><button class="btn sub" id="tRule">ルールとうらコマ</button><button class="btn sub" id="tRec">ひとりモードの記録</button>${M && !M.over ? '<button class="btn sub" id="tBack">ゲームに戻る</button>' : ''}</div>
      <p class="note" style="text-align:center;margin-top:10px">操作：クリック または 矢印キー＋スペース。Z＝ストック、X＝切り札、Esc＝メニュー</p></div>`, 'title');
    // ふわふわ動いているコマを押すと、コマの柄（マーク）が順に切り替わる。選んだ柄はそのまま試合に使う
    document.querySelectorAll('.themeSw .thBtn').forEach((b) => b.onclick = () => {
      S.theme = b.dataset.th; saveSettings(); applyTheme();
      document.querySelectorAll('.themeSw .thBtn').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
    });
    const tm = $('#tMarks');
    const nextMarks = () => { const ks = Object.keys(Icons.SETS); S.markSet = ks[(ks.indexOf(S.markSet) + 1) % ks.length]; saveSettings(); tm.innerHTML = titleIcons(); $('#tMarkName').textContent = `コマの柄：${setName()}（上のコマを押すと切り替え）`; if (M) render(); };
    tm.onclick = nextMarks; tm.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextMarks(); } };
    const tt = $('#tTall'); if (tt) tt.onclick = () => { const w = S.w; S.w = S.h; S.h = w; S.preset = 'custom'; saveSettings(); showTitle(); };
    document.querySelectorAll('.preset').forEach((b) => b.onclick = () => {
      const k = b.dataset.p; S.preset = k; if (PRESETS[k]) PRESETS[k].apply(S); saveSettings(); showTitle();
    });
    ['tLv1'].forEach((id) => { const el = $('#' + id); el.onclick = (e) => e.stopPropagation(); el.onchange = () => { S.cpuLevel1 = el.value; saveSettings(); }; });
    // CPUの強さ：ボタンをどれか1つ押して選ぶ
    document.querySelectorAll('#tLvBtns .lvBtn').forEach((b) => b.onclick = () => {
      S.cpuLevel = b.dataset.lv; saveSettings();
      document.querySelectorAll('#tLvBtns .lvBtn').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
      $('#tLvName').textContent = LEVELS[S.cpuLevel];
    });
    // 盤の大きさ：設定画面に入らずに選べる（選ぶとプリセットは「カスタム」になる）
    $('#tSize').onchange = (e) => { const [w, h] = e.target.value.split('x').map(Number); S.w = w; S.h = h; S.preset = 'custom'; saveSettings(); showTitle(); };
    /*NET{*/{ const tn = $('#tNet'); if (tn) { const go = () => window.UraNet.open(); tn.onclick = go; tn.onkeydown = (e) => { if (e.key === 'Enter') go(); }; } }/*}NET*/
    document.querySelectorAll('.mode[data-m]').forEach((b) => { const go = (e) => { if (e.target.closest('select')) return; S.mode = b.dataset.m; saveSettings(); startMatch(); }; b.onclick = go; b.onkeydown = (e) => { if (e.key === 'Enter') go(e); }; });
    $('#tSet').onclick = () => showSettings(showTitle); $('#tRule').onclick = () => showRules(showTitle); $('#tRec').onclick = () => showRecords(showTitle);
    if ($('#tBack')) $('#tBack').onclick = closeToGame;
  }
  function nextTurnResume() { runToken++; if (M && !M.over) { hideEvals(); fx.innerHTML = ''; render(); updateHud(); nextTurn(); } }

  // ---------- 設定 ----------
  function row(label, help, ctrl) { return `<div class="row"><label>${label}${help ? `<small>${help}</small>` : ''}</label>${ctrl}</div>`; }
  function sel(key, opts, val) { return `<select data-k="${key}">${opts.map(([v, l]) => `<option value="${v}" ${String(val) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`; }
  function sw(key, val) { return `<label class="sw"><input type="checkbox" data-k="${key}" ${val ? 'checked' : ''}><span></span></label>`; }
  function showSettings(back) {
    back = typeof back === 'function' ? back : closeSub;
    const pt = isPortrait();
    const ordered = SIZES.filter(([w, h]) => (h > w) === pt).concat(SIZES.filter(([w, h]) => (h > w) !== pt));
    const sizeOpts = ordered.map(([w, h]) => [w + 'x' + h, `横${w}×縦${h}（${w * h}マス）${w === 8 && h === 6 ? '・基本' : ''}${h > w ? '・縦長' : ''}${h > w && pt ? '（この画面におすすめ）' : ''}${w * h > CANVAS_MIN ? '・特大' : ''}`]).concat([['custom', '自由に入力']]);
    const inList = SIZES.some(([w, h]) => w === S.w && h === S.h);
    const recN = Ura.recommendedMoves(buildCfg(0));
    const spRows = Ura.SPECIAL_KEYS.map((k) => `<div class="row"><span class="ic">${Icons.special[k]}</span><label>${Ura.SPECIALS[k].name}<small>${Ura.SPECIALS[k].short}</small>${k === 'KOZUCHI' ? `<small id="kzNote" class="kzWarn">${S.comboBonus ? '' : 'いまはコンボボーナスがオフなので、盤には出ません'}</small>` : ''}</label>${sw('sp.' + k, S.specials[k])}</div>`).join('');
    const itRows = Ura.ITEM_KEYS.map((k) => `<div class="row"><span class="ic">${Icons.item[k]}</span><label>${Ura.ITEMS[k].name}<small>${Ura.ITEMS[k].short}</small></label>${sw('it.' + k, S.items[k])}</div>`).join('');
    overlay(`<div class="dlg" id="setDlg"><h2>設定</h2>
      <p class="note">変更は次の試合から反映されます。いずれかを変えるとプリセットは「カスタム」になります。</p>
      <h3>基本</h3><div class="form">
        ${row('盤面の大きさ', pt ? 'いまの画面は縦長なので、縦長の盤（縦長と書いたもの）を上に並べています。特大の盤は拡大・縮小とスクロールで遊べます' : '特大の盤は拡大・縮小とスクロールで遊べます', sel('size', sizeOpts, inList ? S.w + 'x' + S.h : 'custom'))}
        ${row('横×縦（自由に入力）', '横3〜120・縦3〜80', `<span><input type="number" min="3" max="120" data-k="cw" value="${S.w}" style="width:64px"> × <input type="number" min="3" max="80" data-k="ch" value="${S.h}" style="width:64px"></span>`)}
        ${row('柄の数', '少ないほど揃いやすい', sel('kinds', [2, 3, 4, 5, 6, 7, 8].map((k) => [k, k + '種類']), S.kinds))}
        ${row('マーク', '<span class="preview" id="pv"></span>', sel('markSet', Object.entries(Icons.SETS).map(([k, v]) => [k, v.name]), S.markSet))}
        ${row('1人の手数を自動で決める', `いまの設定のおすすめは <b>${recN}手</b>（READMEに根拠）`, sw('movesAuto', S.movesAuto))}
        ${row('1人の手数（手動）', '自動がオフのときだけ使います', `<input type="number" min="1" max="60" data-k="moves" value="${S.moves}" style="width:70px" ${S.movesAuto ? 'disabled' : ''}>`)}
        ${row('先に何勝で優勝', '', sel('winsNeeded', [1, 2, 3, 4, 5].map((k) => [k, k + '勝']), S.winsNeeded))}
        ${row('制限時間（1手）', '時間切れはめくらずに相手の番', sel('timer', Object.entries(TIMERS), S.timer))}
        ${row('CPUの強さ（対戦相手）', '', sel('cpuLevel', Object.entries(LEVELS), S.cpuLevel))}
        ${row('1Pの名前', '', `<input type="text" data-k="p1Name" value="${escapeHtml(S.p1Name)}">`)}
        ${row('2Pの名前（ふたりで対戦）', '', `<input type="text" data-k="p2Name" value="${escapeHtml(S.p2Name)}">`)}
      </div>
      <h3>うらコマ（めくったときだけ出る）</h3>
      <div class="form">${row('うらコマの量', '盤の広さに比例して増えます。ゴールド7は48マスに1個', sel('density', [['low', '少なめ'], ['normal', 'ふつう'], ['high', '多め']], S.density))}
      ${row('おそろいスプレーで塗りかえる最大数', 'スプレーがあった場所に近い順に塗りかえます。自動は盤の広さから決めた数（READMEに根拠）', sel('bookMax', [[0, `自動（この盤なら${Ura.autoBookCap(S.w * S.h)}個）`]].concat([2, 3, 4, 5, 6, 8, 10, 15, 20].map((n) => [n, n + '個'])).concat([[9999, '無制限（全部）']]), S.bookMax || 0))}
      ${row('ゴールド7以外も消えたらまた隠れる', 'オフにすると1回きり', sw('respawn', S.respawn))}</div>
      <div class="form">${spRows}</div>
      <h3>アイテム</h3>
      <div class="form">${row('アイテムを使う', 'オフだと「たからばこ」も出ません', sw('itemsOn', S.itemsOn))}
      ${row('切り札（両者が1試合に1回）', '', sel('trump', [['NONE', 'なし'], ['RANDOM_SAME', 'ランダム（ふたりおそろい）'], ['RANDOM', 'ランダム（それぞれ別）']].concat(Ura.ITEM_KEYS.filter((k) => !Ura.ITEMS[k].noTrump).map((k) => [k, Ura.ITEMS[k].name])), S.trump))}</div>
      <p class="note">たからばこから出るアイテム：</p><div class="form">${itRows}</div>
      <h3>追加ルール（Claudeの提案・オンオフ）</h3><div class="form">
        ${row('レインボー7', '盤に10枚以上あるときにゴールド7を引くと、1%でレインボー7に昇華。ルーレットで選ばれた柄のコマを盤からぜんぶ消す（7つのきんのラッパで呼んだゴールド7は昇華しない）', sw('rainbow7', S.rainbow7))}
        ${row('連鎖', '消えたあとに落ちてきたコマが、3つ以上の新しいつながりを作ると自動で消えて追加点（2段目まで。落ちていない遠くの塊は消えない）', sw('cascade', S.cascade))}
        ${row('コンボボーナス', '自分が続けて点を取ると +1, +3, +5, +8, +11…と上乗せ（n回目は n の1.5乗）', sw('comboBonus', S.comboBonus))}
        ${row('ラスト1手は2倍', '最後の1手で大逆転が起きやすくなる', sw('lastTurnDouble', S.lastTurnDouble))}
        ${row('逆転のゴールド7', '負けている側の番では、ゴールド7が「隣の多い場所」に隠れやすい', sw('catchUp', S.catchUp))}
        ${row('うらコマの隠れ直し先', 'ふつう：盤から無作為、4個以上の塊は2回まで引き直す／小さな塊を優先：ひとりぼっちか2〜3個の塊に隠れる', sel('relocSmall', [['', 'ふつう'], ['1', '小さな塊を優先']], S.relocSmall ? '1' : ''))}
        ${row('最初の先手をランダムに', 'オフなら1Pが先手', sw('randomFirst', S.randomFirst))}
        ${row('2ラウンド目からの先手', '何ラウンドか勝つまで続けるとき', sel('firstRule', [['alternate', '交互'], ['loser', '前のラウンドで負けた側（引き分けなら交互）'], ['same', '毎回同じ']], S.firstRule || 'alternate'))}
        ${row('時間がだんだん短く', '手番が進むごとに制限時間が0.5秒ずつ短く（最短4秒）', sw('timerSpeedup', S.timerSpeedup))}
        ${row('ひとりモードを「今日の盤面」に', '日付で盤面が決まる。毎日1回の記録あそび', sw('daily', S.daily))}
      </div>
      <h3>表示・演出</h3><div class="form">
        ${row('うらコマ・アイテムの説明欄', '盤の横に、その盤にあるうらコマのあおり文と残り数を表示（たためます）', sw('legend', S.legend))}
        ${row('元の柄を小さく表示', '裏返したコマの表の柄・のぞいた裏を右下に表示', sw('showOther', S.showOther))}
        ${row('ヒントの目', 'あなたの番に、各コマの「期待される点」を表示（練習用）', sw('hint', S.hint))}
        ${row('CPUの読みを見せる', 'CPUが何点を見込んだかを一瞬表示', sw('cpuThoughts', S.cpuThoughts))}
        ${row('表示の明るさ', '自動なら端末の設定（ライト／ダーク）に合わせる。タイトル画面の右上でも切り替えられる', sel('theme', Object.entries(THEMES), S.theme || 'auto'))}
        ${row('実況コメント', '', sw('commentary', S.commentary))}
        ${row('大量得点の花火', '1手で30点以上（ひとりモードは30枚以上）とると、打ち上げ花火が5発あがる', sw('fireworks', S.fireworks))}
        ${row('演出の速さ', '', sel('animSpeed', [['slow', 'ゆっくり'], ['normal', 'ふつう'], ['fast', 'はやい']], S.animSpeed))}
        ${row('画面のゆれ', '', sw('shake', S.shake))}
        ${row('音量', '', `<input type="range" min="0" max="1" step="0.05" data-k="volume" value="${S.volume}">`)}
      </div>
      <div class="btns"><button class="btn" id="sClose">閉じる</button><button class="btn sub" id="sReset">初期設定に戻す</button></div></div>`, 'settings');
    const pv = () => { $('#pv').innerHTML = Array.from({ length: S.kinds }, (_, i) => `<div>${Icons.face(S.markSet, i)}</div>`).join(''); };
    pv();
    $('#setDlg').querySelectorAll('[data-k]').forEach((el) => {
      el.addEventListener(el.type === 'text' || el.type === 'range' ? 'input' : 'change', () => {
        const k = el.dataset.k; let v = el.type === 'checkbox' ? el.checked : el.value;
        if (k === 'size') { if (v === 'custom') return; const [w, h] = v.split('x').map(Number); S.w = w; S.h = h; const a = $('#setDlg [data-k="cw"]'), b = $('#setDlg [data-k="ch"]'); if (a) a.value = w; if (b) b.value = h; }
        else if (k === 'cw' || k === 'ch') {
          const n = parseInt(v, 10); if (!n) return;
          if (k === 'cw') S.w = Math.max(3, Math.min(120, n)); else S.h = Math.max(3, Math.min(80, n));
          const sz = $('#setDlg [data-k="size"]'); if (sz) sz.value = SIZES.some(([w, h]) => w === S.w && h === S.h) ? S.w + 'x' + S.h : 'custom';
        }
        else if (k.startsWith('sp.')) S.specials[k.slice(3)] = v;
        else if (k.startsWith('it.')) S.items[k.slice(3)] = v;
        else if (k === 'bookMax') S.bookMax = parseInt(v, 10) || 0;
        else if (['kinds', 'winsNeeded', 'moves'].includes(k)) S[k] = Math.max(1, parseInt(v, 10) || 1);
        else if (k === 'relocSmall') S.relocSmall = !!v;
        else if (k === 'volume') { S.volume = +v; Sfx.setVolume(S.volume); }
        else S[k] = v;
        if (!['volume', 'animSpeed', 'shake', 'showOther', 'hint', 'cpuThoughts', 'commentary', 'fireworks', 'p1Name', 'p2Name', 'legend', 'theme'].includes(k)) S.preset = 'custom';
        saveSettings(); pv();
        if (['size', 'kinds', 'movesAuto', 'cw', 'ch'].includes(k) || k.startsWith('sp.')) { const n = Ura.recommendedMoves(buildCfg(0)); const lab = el.closest('.dlg').querySelector('b'); if (lab) lab.textContent = n + '手'; }
        if (k === 'movesAuto') { const mi = $('#setDlg [data-k="moves"]'); if (mi) mi.disabled = !!v; }
        if (k === 'markSet' && M) render();
        if (k === 'theme') applyTheme();
        if (k === 'comboBonus') { const kn = $('#kzNote'); if (kn) kn.textContent = S.comboBonus ? '' : 'いまはコンボボーナスがオフなので、盤には出ません'; }
        if (k === 'showOther' && M) render();
        if (k === 'legend' && M) { buildLegend(); updateHud(); }
      });
    });
    $('#sClose').onclick = back;
    $('#sReset').onclick = () => { S = JSON.parse(JSON.stringify(DEFAULTS)); saveSettings(); Sfx.setVolume(S.volume); showSettings(back); };
  }
  function escapeHtml(s) { return String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function showRules(back) {
    back = typeof back === 'function' ? back : closeSub;
    const sp = Ura.SPECIAL_KEYS.map((k) => `<tr><td><span class="ic">${Icons.special[k]}</span></td><td><b>${Ura.SPECIALS[k].name}</b></td><td>${Ura.SPECIALS[k].short}</td></tr>`).join('');
    const it = Ura.ITEM_KEYS.map((k) => `<tr><td><span class="ic">${Icons.item[k]}</span></td><td><b>${Ura.ITEMS[k].name}</b></td><td>${Ura.ITEMS[k].short}</td></tr>`).join('');
    overlay(`<div class="dlg"><h2>ルール</h2>
      <p>コマには表と裏があります。コマを選ぶと裏返り、<b>隣のコマと同じ柄になれば、つながった同じ柄がまとめて消えて点になります</b>（消えた数＝点）。そろわなければ裏返ったまま残り、次にそのコマを選ぶと表に戻ります。表と裏が同じ柄のこともあります。</p>
      <p>消えたあとは上のコマが落ち、空いた列は左に詰まります。1人の手数（横8×縦6なら7手）を交互に使い切ったら、点の多いほうがラウンドの勝ち。先に決めた数だけ勝つと優勝です。うらコマが盤になく、表裏どの面でも隣と揃わない並びになると、手数が残っていても終わります（残り1個でも、その裏にうらコマがいれば続きます）。</p>
      <p>どこかのコマの裏に<b>ゴールド7</b>が隠れています。引き当てると、上→左→下→右の順に、隣のコマとそれにつながる同じ柄の塊が次々に7に変わって全部消えます。消えたゴールド7は、また別のコマの裏に隠れます（いま大きくつながっているコマは避けやすい）。一度見た裏の柄の上に隠れることもあるので、右下の小さな柄は「前に見えた柄」です。</p>
      <p><b>ひとりで全消し</b>では点ではなく手数を数えます。ひとつだけ取り残されたコマも、いずれゴールド7が隠れるので必ず全消しできます。</p>
      <h3>うらコマ</h3><table class="tbl">${sp}</table>
      <h3>アイテム</h3><p class="note">たからばこで1つストックできます（持っていれば上書き）。切り札は設定で選んだアイテムを両者が1試合に1回だけ使えます。どちらもめくる前に使い、手数は減りません。</p><table class="tbl">${it}</table>
      <h3>CPUの強さ</h3><p>よわい：ほとんど適当にめくり（85%）、アイテムもあまり使わない。ふつう：半分近く（45%）は適当にめくり、残りも4割は上位のどれかを選ぶ（おばけにとりつかれても半分は気にしない、アイテムを使い忘れることがある）。つよい：見えている情報から、いちばん点が期待できるコマをめくる。もっとつよい：さらに「相手に大きなつながりを渡さないか」まで読む。イカサマ：裏の柄とゴールド7の場所を知った上で「もっとつよい」と同じ読みをする。</p>
      <div class="btns"><button class="btn" id="rClose">閉じる</button></div></div>`, 'rules');
    $('#rClose').onclick = back;
  }
  function showRecords(back) {
    back = typeof back === 'function' ? back : closeSub;
    const rec = loadRecords(); const keys = Object.keys(rec).sort();
    overlay(`<div class="dlg"><h2>ひとりで全消し の記録</h2>
      ${keys.length ? `<table class="tbl"><tr><th>設定</th><th>ベスト</th><th>日付</th></tr>${keys.map((k) => `<tr><td>${escapeHtml(k)}</td><td><b>${rec[k].best}手</b></td><td>${rec[k].date}</td></tr>`).join('')}</table>` : '<p>まだ記録がありません。</p>'}
      <div class="btns"><button class="btn" id="cClose">閉じる</button>${keys.length ? '<button class="btn sub" id="cDel">記録を消す</button>' : ''}</div></div>`, 'records');
    $('#cClose').onclick = back;
    if ($('#cDel')) $('#cDel').onclick = (ev) => { const b = ev.currentTarget; if (b.dataset.sure) { saveRecords({}); showRecords(back); } else { b.dataset.sure = '1'; b.textContent = 'もう一度押すと全部消えます'; } };
  }

  // ---------- 上のボタン ----------
  $('#bMenu').onclick = () => showTitle();
  $('#bSet').onclick = () => showSettings();
  $('#bRule').onclick = () => showRules();
  const sndBtn = $('#bSnd');
  const setSnd = () => { sndBtn.textContent = S.muted ? '🔇' : '🔊'; };
  setSnd();
  sndBtn.onclick = () => { S.muted = !S.muted; Sfx.setMuted(S.muted); saveSettings(); setSnd(); Sfx.ensure(); };
  const relayout = () => {
    if (legendCovering) return; // 盤を隠している間は大きさを計算しない
    const w = $('#boardWrap'); const key = w.clientWidth + 'x' + w.clientHeight;
    if (!M || key === lastWrap) return; lastWrap = key;
    if (CV) { relayoutNow(); return; }
    layoutSize(); for (const el of els.values()) setPos(el, el._x, el._y); placeCursor(cursor.x, cursor.y);
  };
  $('#boardWrap').addEventListener('scroll', () => req());
  $('#boardWrap').addEventListener('wheel', (e) => { if (CV && (e.ctrlKey || e.metaKey)) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
  $('#bZin').onclick = () => zoomBy(1.25); $('#bZout').onclick = () => zoomBy(0.8); $('#bZfit').onclick = () => zoomBy(0);
  window.addEventListener('resize', () => { applyLegendCover(); relayout(); });
  if (window.ResizeObserver) new ResizeObserver(relayout).observe($('#boardWrap'));
  document.addEventListener('contextmenu', (e) => { if (targeting) { e.preventDefault(); cancelTargeting(); msg(''); } });

  /*NET{*/
  // ---------- あいことば対戦（2台で1つの試合） ----------
  // 2台とも同じ設定・同じ乱数の種で試合を作り、手を1つずつ「何手目か・何をしたか」で送り合う。
  // 受け取った手は自分の盤にそのまま当てはめる。乱数は試合の中の1本だけなので、うらコマもたからばこの中身も2台で同じになる。
  // 手を当てはめる前に、送った側が「その手の直前の盤」を短い数字（ハッシュ）にしたものと比べ、ちがえば試合を止める。
  // 時間切れは手番の人の端末が決める。その端末が止まった（スマホを閉じた）ときは、待っている側が少し待ってから代わりに「時間切れ」を書く。
  // 同じ番号の手は1回しか書けない（データベースのルール）ので、本人の手と代わりの時間切れがぶつかっても、先に書けたほうだけが残る。
  const NET_CLAIM_MS = 15000;
  function netHash() {
    let h = 2166136261;
    const add = (v) => { const t = String(v); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= 124; h = Math.imul(h, 16777619); };
    add(M.round); add(M.turn); add(M.inBonus ? 1 : 0); add(JSON.stringify(M.flags)); add(String(M.cursed) + '/' + String(M.cursedNext)); add(M.kozuchiNext == null ? '-' : M.kozuchiNext);
    M.players.forEach((p) => { add(p.score); add(p.movesLeft); add(p.stock); add(p.trump); add(p.trumpUsed ? 1 : 0); add(p.combo); add(p.streak); add(p.wins); });
    M.state.cols.forEach((c, x) => { add('|' + x); c.forEach((t) => { add(t.id); add(t.front); add(t.back); add(t.showing); add(t.seen); }); });
    return (h >>> 0).toString(36);
  }
  // 相手から届いた設定を、知っている項目と範囲だけに整える（2台とも同じ関数を通すので、結果も同じになる）
  function netCleanCfg(c) {
    c = c || {};
    const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
    const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
    const bool = (v) => v === true;
    const pick = (keys, o) => Object.fromEntries(keys.map((k) => [k, bool(o && o[k])]));
    const trumps = ['NONE', 'RANDOM', 'RANDOM_SAME'].concat(Ura.ITEM_KEYS);
    return {
      w: int(c.w, 3, 120, 8), h: int(c.h, 3, 80, 6), kinds: int(c.kinds, 2, 8, 5), moves: int(c.moves, 0, 60, 0), winsNeeded: int(c.winsNeeded, 1, 5, 2), shiftCols: true,
      specials: pick(Ura.SPECIAL_KEYS, c.specials), density: num(c.density, 0.1, 3, 1), respawn: bool(c.respawn), items: pick(Ura.ITEM_KEYS, c.items),
      trump: trumps.includes(c.trump) ? c.trump : 'NONE', cascade: bool(c.cascade), rainbow7: bool(c.rainbow7), comboBonus: bool(c.comboBonus), lastTurnDouble: bool(c.lastTurnDouble), catchUp: bool(c.catchUp),
      alternateFirst: bool(c.alternateFirst), firstRule: ['same', 'alternate', 'loser'].includes(c.firstRule) ? c.firstRule : 'alternate', randomFirst: bool(c.randomFirst), relocSmall: bool(c.relocSmall), bookMax: int(c.bookMax, 0, 9999, 0),
      seed: int(c.seed, 0, 4294967295, 0) >>> 0, netTimer: Object.prototype.hasOwnProperty.call(TIMER_SEC, c.netTimer) ? c.netTimer : 'normal', netSpeedup: bool(c.netSpeedup),
    };
  }
  // 部屋の画面で、先に入った人（ホスト）がいまの設定で遊ぶための材料
  function netSetup() {
    const c = buildCfg(0); c.netTimer = S.timer; c.netSpeedup = !!S.timerSpeedup;
    return { cfg: netCleanCfg(c), lines: netSummary(), name: S.p1Name };
  }
  function netSummary() {
    const c = buildCfg(0);
    const pr = PRESETS[S.preset] && S.preset !== 'custom' ? PRESETS[S.preset].label + (S.h > S.w ? '（縦長）' : '（横長）') : 'カスタム';
    const sp = Ura.SPECIAL_KEYS.filter((k) => c.specials[k]).map((k) => Ura.SPECIALS[k].name);
    const its = Ura.ITEM_KEYS.filter((k) => c.items[k]);
    const tr = c.trump === 'NONE' ? 'なし' : c.trump === 'RANDOM' ? 'ランダム（それぞれ別）' : c.trump === 'RANDOM_SAME' ? 'ランダム（ふたりおそろい）' : (Ura.ITEMS[c.trump] ? Ura.ITEMS[c.trump].name : c.trump);
    const rules = [['cascade', '連鎖'], ['comboBonus', 'コンボボーナス'], ['lastTurnDouble', 'ラスト1手は2倍'], ['catchUp', '逆転のゴールド7'], ['rainbow7', 'レインボー7']].filter(([k]) => c[k]).map(([, v]) => v);
    return [
      `${pr}：横${c.w}×縦${c.h}・${c.kinds}種類`,
      `1人 ${c.moves > 0 ? c.moves : Ura.recommendedMoves(c)}手・先に${c.winsNeeded}勝で優勝・制限時間 ${TIMERS[S.timer]}${S.timerSpeedup ? '（だんだん短く）' : ''}`,
      `うらコマ：${sp.length ? sp.join('・') : 'なし'}`,
      `アイテム：${its.length ? its.length + '種類' : 'なし'}・切り札：${tr}`,
      `追加ルール：${rules.length ? rules.join('・') : 'なし'}`,
    ];
  }
  function netOptions() {
    return {
      groups: PRESET_GROUPS.map(([g, ks]) => [g, ks.filter((k) => PRESETS[k]).map((k) => [k, PRESETS[k].label, PRESETS[k].desc])]),
      preset: S.preset, size: S.w + 'x' + S.h, sizes: SIZES.filter(([w, h]) => w * h <= 400).map(([w, h]) => [w + 'x' + h, `横${w}×縦${h}${h > w ? '（縦長）' : ''}`]),
      timer: S.timer, timers: Object.entries(TIMERS), wins: S.winsNeeded, name: S.p1Name,
    };
  }
  function netSetOpt(k, v) {
    if (k === 'preset') { if (!PRESETS[v]) return; S.preset = v; PRESETS[v].apply(S); }
    else if (k === 'size') { const [w, h] = String(v).split('x').map(Number); if (!w || !h) return; S.w = w; S.h = h; S.preset = 'custom'; }
    else if (k === 'timer') { if (!TIMERS[v]) return; S.timer = v; }
    else if (k === 'wins') { S.winsNeeded = Math.max(1, Math.min(5, parseInt(v, 10) || 2)); }
    else if (k === 'name') { S.p1Name = String(v || '').slice(0, 12); }
    saveSettings();
  }
  // net.js が試合を始める：o = { cfg, names: [ホスト, ゲスト], me: 自分の番号, match: 試合の番号, write: 手を書く関数 }
  function netStart(o) {
    runToken++; paused = false; stopTimer(); hideOverlay(); hideEvals(); cancelTargeting(); trumpArriving.clear(); document.querySelectorAll('.trumpIntro,.tiFly,.lostBox,.fwLayer').forEach((e) => e.remove());
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { /* noop */ }
    Sfx.ensure();
    if (NET && NET.claimT) clearTimeout(NET.claimT);
    NET = { me: o.me, n: 0, queue: new Map(), idle: false, writing: false, claimT: null, write: o.write, match: o.match, done: false };
    cfgUsed = netCleanCfg(o.cfg); lastSeed = cfgUsed.seed;
    M = Ura.newMatch(cfgUsed, o.names.map((nm, i) => ({ name: nm, type: i === o.me ? 'human' : 'remote' })), { solo: false });
    startLog(); logNo = 0;
    buildHud();
    // スマホのキーボードが閉じて画面の高さが戻ってから、盤の大きさを測り直す（小さいまま始まらないように）
    [300, 800, 1600].forEach((ms) => setTimeout(() => { if (M && NET && NET.match === o.match) { lastWrap = ''; relayout(); } }, ms));
    startRound();
  }
  // 手を書く。書けたら true。同じ番号の手がもう書かれていたら（相手が代わりに時間切れを書いた）false で、届いたほうを当てはめる
  async function netWrite(a) {
    if (!NET || NET.writing) return false;
    const n = NET.n, tk = runToken, mine = Ura.cur(M).idx === NET.me;
    NET.writing = true;
    let res = 'error';
    try { res = await NET.write({ n, r: M.round, h0: netHash(), a }); } catch (e) { res = 'error'; }
    if (!NET || tk !== runToken) return false;
    NET.writing = false;
    if (res === 'ok') return NET.n === n;
    if (res === 'taken') { netPump(); setTimeout(() => { if (NET && tk === runToken && NET.n === n && NET.idle && mine && !NET.queue.has(n)) netRetryLocal(); }, 4000); return false; }
    if (mine) { msg('送れませんでした。通信のぐあいを見て、もう一度選んでください'); netRetryLocal(); }
    return false;
  }
  function netRetryLocal() { if (!NET || !M || M.over) return; busy = false; updateHud(); startTimer(); }
  function netBegin() { if (!NET) return; NET.idle = false; NET.n++; if (NET.claimT) clearTimeout(NET.claimT); NET.claimT = null; }
  function netWatch() {
    if (NET.claimT) clearTimeout(NET.claimT); NET.claimT = null;
    startTimer(null, true);
    const sec = turnSeconds();
    if (sec) { const n = NET.n, tk = runToken; NET.claimT = setTimeout(() => netClaim(n, tk), sec * 1000 + NET_CLAIM_MS); }
  }
  function netNextTurn(p) {
    NET.idle = true;
    if (p.idx === NET.me) { if (NET.claimT) clearTimeout(NET.claimT); NET.claimT = null; busy = false; updateHud(); sfx.turn(); startTimer(); }
    else { busy = true; updateHud(); netWatch(); }
    netPump();
  }
  function netAfterItem(isCpu) { if (!NET) return; NET.idle = true; if (isCpu) netWatch(); netPump(); }
  async function netClaim(n, tk) {
    if (!NET || tk !== runToken || NET.n !== n || !NET.idle || NET.writing || !M || M.over || Ura.cur(M).idx === NET.me) return;
    if (await netWrite({ k: 'p', claim: 1 })) await doPass();
  }
  // 相手の手が届いた（net.js から。自分が書いた手は届かない）
  function netRemote(ev) {
    if (!NET || !ev || ev.m !== NET.match || !Number.isInteger(ev.n) || ev.n < NET.n) return;
    if (!NET.queue.has(ev.n)) NET.queue.set(ev.n, ev);
    netPump();
  }
  async function netPump() {
    if (!NET || !NET.idle || NET.writing || !M || M.over) return;
    const ev = NET.queue.get(NET.n); if (!ev) return;
    NET.queue.delete(NET.n);
    const p = Ura.cur(M), a = ev.a || {};
    if (p.idx === NET.me && !(a.k === 'p' && a.claim)) { netBroken('こちらの番に、相手から手が届きました'); return; }
    if (ev.h0 !== netHash()) { netBroken('2台の盤面がずれてしまいました'); return; }
    NET.idle = false;
    const tk = runToken;
    await waitUncovered();
    if (!NET || tk !== runToken) return;
    if (a.k === 'f') {
      if (!Number.isInteger(a.x) || !Number.isInteger(a.y) || !Ura.getT(M.state, a.x, a.y)) { netBroken('届いた手のマスが盤にありません'); return; }
      await moveCursorTo(a.x, a.y, p.idx); if (!NET || tk !== runToken) return;
      await doFlip(a.x, a.y, true);
    } else if (a.k === 'i' && (a.slot === 'stock' || a.slot === 'trump')) {
      const t = Array.isArray(a.t) && a.t.every(Number.isInteger) ? a.t : null;
      await doItem(a.slot, t, true);
    } else if (a.k === 'p') await doPass();
    else netBroken('知らない手が届きました');
  }
  // 対戦をやめる（試合の中の処理を止めて、盤を動かなくする）
  function netQuit() {
    runToken++; stopTimer(); cancelTargeting(); hideEvals();
    if (NET && NET.claimT) clearTimeout(NET.claimT);
    NET = null; busy = true; cur.style.display = 'none';
    if (M && !M.over) M.over = true;
  }
  function netExit(kind) {
    netQuit();
    if (kind === 'again') { showTitle(); if (window.UraNet) window.UraNet.again(); } else { if (window.UraNet) window.UraNet.leave(); showTitle(); }
  }
  function netEndDialog(title, note) {
    overlay(`<div class="dlg" style="text-align:center"><h2>${escapeHtml(title)}</h2>${note ? `<p>${escapeHtml(note)}</p>` : ''}
      <div class="btns"><button class="btn" id="oNetAgain">部屋にもどる</button>${logButtonsHTML()}<button class="btn sub" id="oNetMenu">メニュー</button></div>${logBoxHTML()}</div>`, 'netEnd');
    wireLog();
    $('#oNetAgain').onclick = () => { hideOverlay(); showTitle(); if (window.UraNet) window.UraNet.again(); };
    $('#oNetMenu').onclick = () => { hideOverlay(); if (window.UraNet) window.UraNet.leave(); showTitle(); };
  }
  function netBroken(why) {
    if (!NET) return;
    logLine(`   ずれを見つけたので止めた：${why}（${NET.n + 1}手目）`);
    netQuit();
    if (window.UraNet) window.UraNet.abort(why);
    netEndDialog(why, '試合はここで終わりです。部屋にもどって、もう一度はじめてください。');
  }
  // 相手が抜けた・通信が切れたまま戻らない・相手の端末がずれを見つけた（net.js から）
  function netPeerGone(text) {
    if (!NET) return;
    if (NET.done) { const d = $('#overlay .dlg'); if (d && !d.querySelector('.netGone')) d.insertAdjacentHTML('beforeend', `<p class="note netGone">${escapeHtml(text)}</p>`); return; }
    logLine(`   ${text}`);
    netQuit();
    netEndDialog(text, '');
  }
  function netMenu() {
    overlay(`<div class="dlg" style="text-align:center"><h2>あいことば対戦の途中です</h2><p>やめると、相手にも「退出しました」と伝わります。</p>
      <div class="btns"><button class="btn" id="oNetBack">ゲームにもどる</button><button class="btn sub" id="oNetQuit">対戦をやめる</button></div></div>`, 'title');
    $('#oNetBack').onclick = hideOverlay;
    $('#oNetQuit').onclick = () => netExit('menu');
  }
  window.__uraNetApp = {
    start: netStart, remote: netRemote, peerGone: netPeerGone, setup: netSetup, options: netOptions, setOpt: netSetOpt, cleanCfg: netCleanCfg,
    openSettings: (back) => showSettings(back), get inMatch() { return !!(NET && M && !NET.done); } /* ラウンドの合間も試合中に数える */, get busyNet() { return NET ? { n: NET.n, idle: NET.idle, writing: NET.writing, queue: NET.queue.size } : null; }, hash: () => (M ? netHash() : ''),
  };
  /*}NET*/

  // 自動テスト用
  applyTheme();
  window.__ura = { get M() { return M; }, get busy() { return busy; }, get canvas() { return !!CV; }, clickTile: (x, y) => { const t = M && Ura.getT(M.state, x, y); if (t) onTileClick(els.get(t.id)); }, startMatch, showTitle, fireworks, get legendCovering() { return legendCovering; }, get timerLeft() { return timerLeft; }, get timerPaused() { return timerPaused; }, get log() { return LOG; }, settings: () => S, setSettings: (o) => { Object.assign(S, o); saveSettings(); }, els };

  showTitle();
})();
