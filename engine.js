/* うらがめ（個人用リメイク） ゲームロジック
 * DOM を使わない純粋なロジック。ブラウザでは window.Ura、Node では module.exports。
 */
(function (root) {
  'use strict';

  // ---------- 乱数 ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randInt(rng, n) { return Math.floor(rng() * n); }
  function shuffle(rng, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = randInt(rng, i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ---------- 定義 ----------
  // rate: 48マス（横8×縦6）あたりの平均個数（「ふつう」のとき）
  const SPECIALS = {
    G7:        { name: 'ゴールド7', rate: 1.0, min: 1, short: '隣のコマと、それにつながる同じ柄をまとめて7に変えて消す' },
    X:         { name: 'ななめロケット', rate: 0.35, min: 0, short: '斜め4方向にロケットが飛んで、線上のコマを盤の端まで全部消す' },
    BOOK:      { name: 'おそろいスプレー', rate: 0.35, min: 0, short: '1点とって、近くのひとりぼっちのコマを上限の数まで、隣とおそろいの柄に塗りかえ、もう1回めくれる' },
    CHEST:     { name: 'たからばこ', rate: 0.75, min: 0, short: '1点とって、アイテムを1つストック（持っていれば上書き）' },
    BOMB:      { name: 'ばくだん', rate: 0.3, min: 0, short: 'まわり8マス（3×3）を吹き飛ばす。吹き飛んだうらコマはこなごなで隠れ直さない（ゴールド7が0個になるときだけ1個隠れ直す）' },
    ROOK:      { name: 'じゅうじロケット', rate: 0.25, min: 0, short: '上下左右にロケットが飛んで、縦と横の線上のコマを全部消す' },
    RAINBOW:   { name: 'ばけばけにじ', rate: 0.35, min: 0, short: 'どの柄にもなれる。隣でいちばん大きくつながる柄になって消える' },
    HOURGLASS: { name: 'すなどけい', rate: 0.25, min: 0, short: '1点とって、手数が1回ふえる（ひとりモードは1手もどる）' },
    SKULL:     { name: 'ドクロ', rate: 0.2, min: 0, short: 'めくった人は3点うしなう（ひとりモードは2手ふえる）' },
    MAGNET:    { name: 'ひきよせマグネ', rate: 0.25, min: 0, short: '同じ縦の列でいちばん多い柄を全部引き寄せて消す' },
    COPY:      { name: 'ものまねオウム', rate: 0.25, min: 0, short: 'となりでいちばん大きくつながる柄をまねして、自分と上下左右をその柄にし、つながった塊ごと消す' },
    BIGBOMB:   { name: 'パワーデカばくだん', rate: 0, fixedCount: true, min: 0, short: 'まわり5×5を吹き飛ばす。吹き飛んだうらコマはこなごなで隠れ直さない（ゴールド7が0個になるときだけ1個隠れ直す）。数は盤の広さで決まり、横12×縦8より小さい盤には出ない' },
    METEOR:    { name: 'いんせき', rate: 0.25, min: 0, short: 'めくった場所から真下へ落ちて、下のコマを全部消す。いちばん下で3×3の爆発（下の段なので2×3）。巻き込んだうらコマはこなごなで隠れ直さない（ゴールド7が0個になるときだけ1個隠れ直す）' },
    GHOST:     { name: 'いたずらおばけ', rate: 0.25, min: 0, short: '1点とって、相手にとりつく。相手が次の番に取った点は、ぜんぶ自分のものになる。ただし5%の確率できまぐれを起こして、めくった本人にとりつき、本人の次の番の点がぜんぶ相手のものになる（ひとりモードでは1点だけ）' },
    NAMAZU:    { name: 'ぐらぐらナマズ', rate: 0.2, min: 0, short: '1点とって、盤をぐらぐらゆらす。高い列のてっぺんのコマが低い列へ落ちてきて、どの列も高さの差が1以内になるまで平らにならされる。動いたコマは、わかっていた裏もわからなくなる' },
    FUJIN:     { name: 'びゅうびゅう風神', rate: 0.2, min: 0, short: '1点とって、右から突風をふかせる。右のほうの列のコマが吹き飛ばされて、左の列から順に盤の高さいっぱいまで積まれ、盤が左に寄って縦長になる。動いたコマは、わかっていた裏もわからなくなる' },
    SNAKE:     { name: 'コマへび', rate: 0.3, min: 0, short: 'めくった場所から、来た道を戻らずにくねくね進んでコマを食べる。おそろいスプレーの上限の数までは必ず食べ、そのあとは上限の3倍まで、1個ごとに80%・64%・51%…と確率を下げながら食べ続ける' },
    KOZUCHI:   { name: 'うちでのこづち', rate: 0.2, min: 0, short: '1点とって、この番にもう1回めくれる。その1回でコマを消せたら、コンボを3段階進めたボーナスがつく（前の手がミスなら3連続分、前まで3連続なら6連続分）。ミスならコンボはふつうどおり切れる。コンボボーナスがオンのときだけ盤に出る' },
  };
  const SPECIAL_KEYS = Object.keys(SPECIALS);

  const ITEMS = {
    AGAIN:  { name: 'ふたごのてぶくろ', short: 'このターンは、揃っても揃わなくても2回めくれる', target: 0 },
    LUCKY7: { name: '7つのきんのラッパ', short: '次にめくったコマが必ずゴールド7になる', target: 0, noTrump: true, chestWeight: 3 }, // 切り札にすると強すぎるので切り札からは外し、たからばこでは3倍出やすくする（2人対戦で全アイテムありなら1/3）
    DOUBLE: { name: 'ばいばいキノコ', short: 'このターンの得点が2倍', target: 0, noSolo: true },
    GPEEK:  { name: 'きんののぞきめがね', short: '盤に隠れているゴールド7のうち、ランダムに1つの場所がわかる（みんなに見える）。使ったあともそのまま自分の番', target: 0 },
    PEEK:   { name: 'のぞきめがね', short: '選んだ場所のまわり3×3の裏をのぞける（みんなに見える）', target: 1 },
    SWAP:   { name: 'すりかえ手品', short: '隣り合う2つのコマの場所を入れ替える', target: 2 },
    STEAL:  { name: 'どろぼうネコ', short: '相手のストックしているアイテムをうばう', target: 0, noSolo: true, needsOpponentStock: true },
    BOMB:   { name: 'ばくだん', short: '選んだ場所のまわり3×3を吹き飛ばして点をとる（手数は減らない）。吹き飛んだうらコマはこなごなで隠れ直さない（ゴールド7が0個になるときだけ1個隠れ直す）', target: 1 },
  };
  const ITEM_KEYS = Object.keys(ITEMS);

  const DEFAULT_CONFIG = {
    w: 8, h: 6, kinds: 5,
    moves: 7,                 // 1人あたりの手数（0 なら自動）
    winsNeeded: 2,
    shiftCols: true,          // 空いた列を左へ詰める
    specials: { G7: true, X: false, BOOK: false, CHEST: false, BOMB: false, ROOK: false, RAINBOW: false, HOURGLASS: false, SKULL: false, MAGNET: false, COPY: false, BIGBOMB: false, SNAKE: false, KOZUCHI: false, METEOR: false, GHOST: false, NAMAZU: false, FUJIN: false },
    density: 1.0,             // うらコマの量の倍率
    respawn: true,            // ゴールド7以外のうらコマも消えたら再び隠れる
    items: { AGAIN: true, LUCKY7: true, DOUBLE: true, PEEK: true, SWAP: true, STEAL: true, BOMB: true },
    trump: 'NONE',            // 両者が1試合に1回使える切り札（NONE / RANDOM / アイテム名）
    // 追加ルール（オンオフ）
    cascade: false,           // 落ちてきて揃った柄も自動で消える（連鎖）
    comboBonus: false,        // 同じ人が続けて消すとボーナス
    lastTurnDouble: false,    // 最後の1手は得点2倍
    catchUp: false,           // 負けている側のゴールド7が出やすい
    alternateFirst: false,    // 先手をラウンドごとに交代（ふだんは毎回1Pが先手）
    randomFirst: false,       // 1ラウンド目の先手をランダムに決める
    rainbow7: false,          // レインボー7（盤に10枚以上あるときゴールド7が1%で昇華し、ルーレットで選んだ柄をぜんぶ消す）
    firstRule: null,          // 2ラウンド目からの先手：'same'（毎回同じ）/'alternate'（交互）/'loser'（前のラウンドで負けた側。引き分けなら交互）。nullならalternateFirstに従う
    relocSmall: false,
    bookMax: 0,
    seed: null,
  };

  function cloneConfig(c) { return JSON.parse(JSON.stringify(c)); }

  // ---------- タイル ----------
  function vis(t) { return t.showing === 'front' ? t.front : t.back; }
  function hid(t) { return t.showing === 'front' ? t.back : t.front; }
  function setHid(t, v) { if (t.showing === 'front') t.back = v; else t.front = v; }
  function setVis(t, v) { if (t.showing === 'front') t.front = v; else t.back = v; }
  function isSpecial(v) { return typeof v === 'string'; }
  // seen：隠れている側について「みんなが知っている柄」（裏返したときに見えた柄・のぞいた柄）。
  function known(t) { return t.seen !== undefined && t.seen !== null; }

  function getT(st, x, y) {
    const c = st.cols[x];
    return c && y >= 0 && y < c.length ? c[y] : null;
  }
  const DIR4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  function forEachTile(st, fn) {
    for (let x = 0; x < st.cols.length; x++) { const c = st.cols[x]; for (let y = 0; y < c.length; y++) fn(c[y], x, y); }
  }
  function tileCount(st) { let n = 0; for (const c of st.cols) n += c.length; return n; }
  function posOf(st, id) {
    for (let x = 0; x < st.cols.length; x++) { const c = st.cols[x]; for (let y = 0; y < c.length; y++) if (c[y].id === id) return { x, y }; }
    return null;
  }
  function posMap(st) { const m = new Map(); forEachTile(st, (t, x, y) => m.set(t.id, { x, y })); return m; }

  // 同じ柄のつながり（始点だけ柄を face として扱う）
  function flood(st, x0, y0, face) {
    const seen = new Set([x0 * 1024 + y0]);
    const out = [[x0, y0]];
    for (let i = 0; i < out.length; i++) {
      const [x, y] = out[i];
      for (const [dx, dy] of DIR4) {
        const nx = x + dx, ny = y + dy, k = nx * 1024 + ny;
        if (seen.has(k)) continue;
        const t = getT(st, nx, ny);
        if (!t) continue;
        if (vis(t) === face) { seen.add(k); out.push([nx, ny]); }
      }
    }
    return out;
  }
  // 柄 face の普通のつながり（始点は実際の柄）
  function groupAt(st, x, y) { const t = getT(st, x, y); return flood(st, x, y, vis(t)); }

  // ---------- 盤面 ----------
  const STEAL_OTHERS = 0.75;
  const CROWD_BASE = 5, CROWD_FREE = ['G7', 'CHEST', 'BIGBOMB'];
  // コンボボーナス：n回目のコンボの上乗せは n の1.5乗を四捨五入（+1, +3, +5, +8, +11, +15, +19, +23, +27, +32…）。自然数より大きく、平方数より小さい
  const comboBonusPts = (n) => Math.round(Math.pow(n, 1.5));
  const RAINBOW7_RATE = 0.01, RAINBOW7_MIN_TILES = 10;
  const GHOST_BACKFIRE = 0.05; // いたずらおばけが「きまぐれ」で、めくった本人にとりつく確率
  const SNAKE_DECAY = 0.8, SNAKE_MAX_MUL = 3; // コマへび：上限を超えた n 個目を食べる確率は 0.8^n、最大で上限の3倍
  function specialCounts(cfg, rng, area) {
    const f = area / 48 * (cfg.density == null ? 1 : cfg.density);
    const out = {};
    // 切り札にどろぼうネコがあるラウンドは、盗むストックが生まれやすいように、たからばこを2倍（最低2個）にして、
    // ゴールド7とたからばこ以外のうらコマを3/4に減らす（パワーデカばくだんの数は変えない）
    const steal = !!cfg.stealBoost;
    // 種類が多いほど1種類あたりを減らして、全体の量が増えすぎないようにする（ゴールド7・たからばこ・パワーデカばくだんは除く）。
    // 「ほかのうらコマ」が5種類までならそのまま、それより多いときは √(5÷種類数) 倍（11種類のわいわいで約0.75倍、全種類で約0.56倍）
    const others = SPECIAL_KEYS.filter((k) => cfg.specials[k] && !CROWD_FREE.includes(k) && !(k === 'KOZUCHI' && !cfg.comboBonus)).length;
    const crowd = Math.min(1, Math.sqrt(CROWD_BASE / Math.max(1, others)));
    for (const k of SPECIAL_KEYS) {
      if (!cfg.specials[k] && !(steal && k === 'CHEST')) continue;
      if (k === 'KOZUCHI' && !cfg.comboBonus) continue; // うちでのこづちはコンボボーナスがオンのときだけ出る
      const exp = SPECIALS[k].rate * f * (CROWD_FREE.includes(k) ? 1 : crowd) * (steal ? (k === 'CHEST' ? 2 : k === 'G7' ? 1 : STEAL_OTHERS) : 1);
      let n = Math.floor(exp);
      if (rng() < exp - n) n++;
      if (steal && k === 'CHEST') n = Math.max(2, n);
      if (k === 'G7') n = Math.max(1, Math.round(SPECIALS[k].rate * f));
      if (k === 'BIGBOMB') n = bigBombCount(area, cfg.density == null ? 1 : cfg.density);
      out[k] = Math.max(SPECIALS[k].min, n);
    }
    return out;
  }

  // パワーデカばくだんの数は面積に比例させない（強すぎるため）。
  // 小さい盤（96マス未満＝横12×縦8より小さい）は0個、ふつう〜大きい盤（400マス未満）は1個、
  // 特大の盤（400マス以上）は √(マス数÷300) を四捨五入（40×30で2個、60×40で3個、100×60で4個）。量の設定は特大の盤だけに効く
  function bigBombCount(area, dens) {
    if (area < 96) return 0;
    if (area < 400) return 1;
    return Math.max(1, Math.round(Math.sqrt(area / 300) * dens));
  }

  function createBoard(cfg, rng) {
    const st = { w: cfg.w, h: cfg.h, kinds: cfg.kinds, cols: [], nextId: 1, pending: [], cfg, rng };
    const cap = Math.ceil(1.875 * cfg.w * cfg.h / cfg.kinds); // 48マス・5種で1種18個まで
    const left = Array(cfg.kinds).fill(cap);
    for (let x = 0; x < cfg.w; x++) st.cols.push([]);
    for (let y = 0; y < cfg.h; y++) {
      for (let x = 0; x < cfg.w; x++) {
        let f = randInt(rng, cfg.kinds);
        for (let k = 0; k < 20 && left[f] <= 0; k++) f = randInt(rng, cfg.kinds);
        left[f]--;
        // 裏は表と独立に一様（表と同じ柄のこともある）
        st.cols[x].push({ id: st.nextId++, front: f, back: randInt(rng, cfg.kinds), showing: 'front', seen: undefined });
      }
    }
    st.specialTotals = specialCounts(cfg, rng, cfg.w * cfg.h);
    for (const k in st.specialTotals) for (let i = 0; i < st.specialTotals[k]; i++) st.pending.push(k);
    relocatePending(st, null);
    return st;
  }

  // 消えたうらコマを、どこかのコマの裏へ隠し直す
  // 盤のコマから一様に選び、そのコマの今のつながりが4個以上なら引き直し（2回まで）。
  // 選んだコマの隠れている側を書き換える（元の柄は失われる。seen は書き換えない）。
  function relocatePending(st, prefer) {
    const left = [];
    while (st.pending.length) {
      const sp = st.pending.shift();
      const pool = [];
      forEachTile(st, (t, x, y) => { if (!isSpecial(hid(t))) pool.push([t, x, y]); });
      if (!pool.length) { left.push(sp); continue; }
      let cand = pool;
      if (prefer && sp === 'G7') { const p2 = pool.filter(([t]) => prefer(t)); if (p2.length && st.rng() < 0.6) cand = p2; }
      let pick = null;
      if (st.cfg.relocSmall) {
        // 追加ルール：ひとりぼっちか、2〜3個の小さな塊のコマを優先して隠す（選ばれやすい場所＝「運がいい」と感じやすい）
        const small = cand.filter(([, x, y]) => groupAt(st, x, y).length <= 3);
        if (small.length) cand = small;
        pick = cand[randInt(st.rng, cand.length)];
        setHid(pick[0], sp);
        continue;
      }
      for (let tries = 0; tries < 3; tries++) {
        pick = cand[randInt(st.rng, cand.length)];
        if (groupAt(st, pick[1], pick[2]).length < 4) break;
      }
      setHid(pick[0], sp);
    }
    st.pending = left;
  }

  function hiddenSpecialCounts(st) {
    const out = {}; let unknown = 0; const knownOf = {};
    forEachTile(st, (t) => {
      if (!known(t)) unknown++;
      else if (isSpecial(t.seen)) knownOf[t.seen] = (knownOf[t.seen] || 0) + 1;
      const h = hid(t);
      if (isSpecial(h)) out[h] = (out[h] || 0) + 1;
    });
    return { counts: out, unknown, knownOf };
  }


  function removeIds(st, ids) {
    const set = ids instanceof Set ? ids : new Set(ids);
    st._lab = null;
    // 消えたコマの裏に隠れていたうらコマは、もう一度どこかに隠れる
    forEachTile(st, (t, x, y) => {
      if (set.has(t.id) && isSpecial(hid(t))) {
        st.pending.push(hid(t));
        (st._lost || (st._lost = [])).push({ id: t.id, sp: hid(t), x, y });
      }
    });
    for (let x = 0; x < st.cols.length; x++) st.cols[x] = st.cols[x].filter((t) => !set.has(t.id));
    if (st.cfg.shiftCols) st.cols = st.cols.filter((c) => c.length > 0);
    else {
      // 列は詰めない（空の列はそのまま）。末尾の空列だけ残しても描画は問題ない
    }
  }

  function settleEv(st) {
    const pos = []; forEachTile(st, (t, x, y) => pos.push([t.id, x, y]));
    return { type: 'settle', pos };
  }

  function cloneState(st, rng) {
    return {
      w: st.w, h: st.h, kinds: st.kinds, nextId: st.nextId, cfg: st.cfg, rng: rng || st.rng,
      pending: st.pending.slice(), specialTotals: st.specialTotals,
      cols: st.cols.map((c) => c.map((t) => ({ id: t.id, front: t.front, back: t.back, showing: t.showing, seen: t.seen }))),
    };
  }

  // ---------- 1回めくる ----------
  // 戻り値: { events, points, matched, extraMoves, scoreDelta, item, special }
  // opt.forceG7: このめくりをゴールド7にする / opt.force: 隠れ側の値をこれにする（CPUの読み用）
  function flipAt(st, x, y, opt) {
    opt = opt || {};
    const t = getT(st, x, y);
    if (!t) return null;
    const ev = [];
    const res = { events: ev, points: 0, matched: false, extraMoves: 0, scoreDelta: 0, item: null, special: null, removed: 0 };
    if (opt.forceG7) {
      // ほかのコマに隠れているゴールド7を1つ、このコマの裏へ移す
      let moved = hid(t) === 'G7';
      forEachTile(st, (u) => { if (!moved && u !== t && hid(u) === 'G7') { setHid(u, randInt(st.rng, st.kinds)); moved = true; } });
      if (!moved && st.pending.includes('G7')) { st.pending.splice(st.pending.indexOf('G7'), 1); moved = true; }
      const prev = hid(t);
      if (isSpecial(prev) && prev !== 'G7') st.pending.push(prev);
      if (!moved && prev !== 'G7') {
        // ゴールド7が見つからない（数が0）ときは、このめくりだけ特別に出す
      }
      setHid(t, 'G7');
    }
    if (opt.force !== undefined) setHid(t, opt.force);
    st._lost = []; st._lab = null; st._forceR7 = !!opt.forceRainbow7 || !!st._testR7; // _testR7 は画面のテスト用
    st._noR7 = !!opt.forceG7; // 7つのきんのラッパで呼んだゴールド7は、レインボー7に昇華しない
    const val = hid(t);
    if (isSpecial(val)) {
      ev.push({ type: 'flip', id: t.id, to: val, special: true });
      res.special = val;
      applySpecial(st, x, y, t, val, res);
      if (val !== 'G7' && !st.cfg.respawn) { const i = st.pending.indexOf(val); if (i >= 0) st.pending.splice(i, 1); }
      res.specialsLeft = countHiddenSpecials(st);
      pushLost(st, t.id, res);
      relocatePending(st, opt.preferG7);
      return res;
    }
    // ふつうのコマ
    const was = vis(t);
    t.showing = t.showing === 'front' ? 'back' : 'front';
    t.seen = was;
    ev.push({ type: 'flip', id: t.id, to: val, showing: t.showing });
    const g = groupAt(st, x, y);
    if (g.length >= 2) {
      const ids = g.map(([gx, gy]) => getT(st, gx, gy).id);
      ev.push({ type: 'match', origin: t.id, ids, face: val });
      res.matched = true;
      res.points += ids.length;
      res.removed += ids.length;
      const before = st.cfg.cascade ? { comp: compOf(st), pos: posMap(st) } : null;
      removeIds(st, ids);
      ev.push(settleEv(st));
      if (st.cfg.cascade) doCascade(st, res, before);
    } else {
      ev.push({ type: 'nomatch', id: t.id });
    }
    res.specialsLeft = countHiddenSpecials(st);
    pushLost(st, t.id, res);
    if (st.pending.length) relocatePending(st, opt.preferG7);
    return res;
  }

  function pushLost(st, originId, res) {
    const lost = (st._lost || []).filter((l) => l.id !== originId);
    st._lost = [];
    // 盤にコマが残っていないとき（全消し）は隠れ直す先がないので、演出も出さない
    if (lost.length && tileCount(st) > 0) { res.lost = lost; res.events.push({ type: 'lost', list: lost }); }
  }

  function countHidden(st, sp) { let n = 0; forEachTile(st, (t) => { if (hid(t) === sp) n++; }); return n; }
  function countHiddenSpecials(st) { let n = 0; forEachTile(st, (t) => { if (isSpecial(hid(t))) n++; }); return n; }
  function noPairsLeft(st) {
    let any = false;
    const faces = (t) => [t.front, t.back].filter((v) => !isSpecial(v));
    forEachTile(st, (t, x, y) => {
      if (any) return;
      const a = faces(t);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const u = getT(st, x + dx, y + dy); if (!u) continue;
        const b = faces(u);
        if (a.some((v) => b.includes(v))) { any = true; return; }
      }
    });
    return !any;
  }

  // 連鎖：落ちたあと、3つ以上つながった柄が自動で消える（追加ルール）
  // 連鎖（追加ルール）：消えたあとに「落ちてきたコマ」を含む、新しくできた3つ以上のつながりだけが消える。
  // 落ちていない遠くのつながりや、もとからあった塊（列が左に寄っただけのものも含む）は消さない。連鎖は2段目まで
  function compOf(st) { const m = new Map(); let c = 0; const seen = new Set(); forEachTile(st, (t, x, y) => { if (seen.has(t.id)) return; for (const [gx, gy] of groupAt(st, x, y)) { const u = getT(st, gx, gy); seen.add(u.id); m.set(u.id, c); } c++; }); return m; }
  const CASCADE_MAX = 2;
  function doCascade(st, res, before) {
    let prevComp = before.comp, prevPos = before.pos;
    for (let step = 1; step <= CASCADE_MAX; step++) {
      const fell = new Set();
      forEachTile(st, (t, x, y) => { const p = prevPos.get(t.id); if (p && y < p.y) fell.add(t.id); });
      if (!fell.size) break;
      const seen = new Set(); let all = [];
      forEachTile(st, (t, x, y) => {
        if (seen.has(t.id)) return;
        const ids = groupAt(st, x, y).map(([gx, gy]) => getT(st, gx, gy).id);
        ids.forEach((id) => seen.add(id));
        if (ids.length < 3 || !ids.some((id) => fell.has(id))) return;
        const c0 = prevComp.get(ids[0]);
        if (ids.every((id) => prevComp.get(id) === c0)) return; // 消える前から同じ塊だった
        all = all.concat(ids);
      });
      if (!all.length) break;
      // 連鎖は消えた数 × 段数の半分を加点
      const pts = Math.ceil(all.length * (1 + step) / 2);
      res.events.push({ type: 'cascade', ids: all, step, points: pts });
      res.points += pts; res.removed += all.length;
      prevComp = compOf(st); prevPos = posMap(st);
      removeIds(st, all);
      res.events.push(settleEv(st));
    }
  }

  // おそろいスプレーで書き換える上限（0 なら盤の広さから自動）
  function bookCap(st) {
    const v = st.cfg.bookMax;
    if (v && v > 0) return v;
    return autoBookCap(st.cfg.w * st.cfg.h);
  }
  // sim/special_power.js：書き換え1個あたり平均1.2個が新しく塊に入る。スプレーの値打ち（1点＋増えた塊）が
  // その盤でのゴールド7の平均得点（8x6で5.9、16x12で7.4、40x30で8.6）と同じくらいになる個数
  function autoBookCap(area) { return Math.max(2, Math.round(4 + 0.5 * Math.log2(Math.max(1, area / 48)))); }
  function idsAt(st, list) { return list.map(([x, y]) => getT(st, x, y).id); }

  // ばくだん・パワーデカばくだん・いんせき（アイテムのばくだんも）：巻き込まれたうらコマは隠れ直さずに消える（こなごな）。
  // ただしゴールド7が盤から1個もなくなってしまうときだけ、ゴールド7を1個隠れ直させる
  function shatter(st, before, origin) {
    const blasted = (st._lost || []).slice(before).filter((l) => l.id !== origin);
    for (const l of blasted) { const i = st.pending.lastIndexOf(l.sp); if (i >= 0) st.pending.splice(i, 1); l.gone = true; }
    const g7Left = countHidden(st, 'G7') + st.pending.filter((v) => v === 'G7').length;
    if (g7Left === 0) { const g = blasted.find((l) => l.sp === 'G7'); if (g) { g.gone = false; st.pending.push('G7'); } }
  }

  function applySpecial(st, x, y, t, sp, res) {
    const ev = res.events;
    const origin = t.id;
    const finishRemove = (idsList, extra) => {
      const set = new Set(idsList);
      res.points += set.size; res.removed += set.size;
      ev.push(Object.assign({ type: 'remove', ids: Array.from(set), origin, special: sp }, extra || {}));
      removeIds(st, set);
      ev.push(settleEv(st));
    };
    if (sp === 'G7') {
      // 端から順に7へ変える。最後に自分も7になり、7をまとめて消す（得点 = 1 + 7に変わった数）
      const waves = [[origin]];
      const all = new Set([origin]);
      for (const [dx, dy] of [[0, 1], [-1, 0], [0, -1], [1, 0]]) {
        const u0 = getT(st, x + dx, y + dy);
        if (!u0 || all.has(u0.id)) continue;
        const w = [];
        for (const [gx, gy] of flood(st, x + dx, y + dy, vis(u0))) { const u = getT(st, gx, gy); if (!all.has(u.id)) { all.add(u.id); w.push(u.id); } }
        if (w.length) waves.push(w);
      }
      // レインボー7：盤に10枚以上あるとき、1%でゴールド7が昇華する。ルーレットは「いま盤に見えている柄」の種類で等分され、
      // 止まった柄のコマを盤からぜんぶ消す（得点はふつうと同じく消えた枚数。レインボー7自身の1点を含む）
      const r7 = st.cfg.rainbow7 && !st._noR7 && tileCount(st) >= RAINBOW7_MIN_TILES && (st._forceR7 || st.rng() < RAINBOW7_RATE);
      st._forceR7 = false;
      if (r7) {
        const faces = [];
        forEachTile(st, (u) => { const f = vis(u); if (u.id !== origin && typeof f === 'number' && !faces.includes(f)) faces.push(f); });
        faces.sort((a, b) => a - b);
        if (faces.length) {
          const pick = faces[randInt(st.rng, faces.length)];
          const ids = [origin];
          forEachTile(st, (u) => { if (u.id !== origin && vis(u) === pick) ids.push(u.id); });
          res.rainbow7 = { face: pick, count: ids.length };
          ev.push({ type: 'rainbow7', origin, faces, pick, ids });
          finishRemove(ids);
          return;
        }
      }
      ev.push({ type: 'g7', origin, waves });
      finishRemove(Array.from(all));
      return;
    }
    if (sp === 'X' || sp === 'ROOK') {
      const dirs = sp === 'X' ? DIAG : DIR4;
      const waves = [[origin]]; const all = [origin];
      const H = Math.max(st.h, ...st.cols.map((c) => c.length));
      for (let k = 1; k < 64; k++) {
        const w = [];
        for (const [dx, dy] of dirs) {
          const nx = x + dx * k, ny = y + dy * k;
          if (nx < 0 || nx >= st.cols.length || ny < 0 || ny >= H) continue;
          const u = getT(st, nx, ny);
          if (u) { w.push(u.id); all.push(u.id); }
        }
        if (w.length) waves.push(w);
        const anyIn = dirs.some(([dx, dy]) => { const nx = x + dx * k, ny = y + dy * k; return nx >= 0 && nx < st.cols.length && ny >= 0 && ny < H; });
        if (!anyIn) break;
      }
      ev.push({ type: sp === 'X' ? 'xbeam' : 'rook', origin, waves });
      finishRemove(all);
      return;
    }
    if (sp === 'BOMB') {
      const all = [origin]; const ring = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const u = getT(st, x + dx, y + dy); if (u) { all.push(u.id); ring.push(u.id); }
      }
      const before = (st._lost || []).length;
      ev.push({ type: 'bomb', origin, ids: ring });
      finishRemove(all);
      shatter(st, before, origin); // ふつうのばくだんも、巻き込んだうらコマはこなごな
      return;
    }
    if (sp === 'BIGBOMB') {
      // まわり5×5を吹き飛ばす。巻き込まれたうらコマは隠れ直さずに消える（ゴールド7が1個もなくなるときだけ1個隠れ直す）
      const all = [origin]; const ring = [];
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
        if (!dx && !dy) continue;
        const u = getT(st, x + dx, y + dy); if (u) { all.push(u.id); ring.push(u.id); }
      }
      const before = (st._lost || []).length;
      ev.push({ type: 'bigbomb', origin, ids: ring });
      finishRemove(all);
      shatter(st, before, origin);
      return;
    }
    if (sp === 'FUJIN') {
      // びゅうびゅう風神：いちばん右のコマのある列のてっぺんから1枚ずつ、盤の高さに空きのあるいちばん左の列へ移す。
      // 左の列から盤の高さいっぱいまで詰まったら止める（盤が左に寄って縦長になる）
      ev.push({ type: 'fujin', origin });
      finishRemove([origin]);
      const cols = st.cols; const moved = []; const H = st.h;
      for (let guard = 0; guard < 100000; guard++) {
        let lo = -1, hi = -1;
        for (let i = 0; i < cols.length; i++) if (cols[i].length < H) { lo = i; break; }
        for (let i = cols.length - 1; i >= 0; i--) if (cols[i].length) { hi = i; break; }
        if (lo < 0 || hi <= lo) break;
        const t = cols[hi].pop(); cols[lo].push(t); moved.push(t.id);
        t.seen = undefined; // どう吹き寄せられるかは読めないので、わかっていた裏もわからなくなる
      }
      if (st.cfg.shiftCols) st.cols = st.cols.filter((c) => c.length > 0);
      st._lab = null;
      ev.push({ type: 'gust', moved });
      ev.push(settleEv(st));
      return;
    }
    if (sp === 'NAMAZU') {
      // ぐらぐらナマズ：いちばん高い列のてっぺんのコマを、いちばん低い列の上へ1枚ずつ移す。
      // どの列も高さの差が1以内になったら止める（高い列が同じなら右の列から、低い列が同じなら左の列へ）
      ev.push({ type: 'namazu', origin });
      finishRemove([origin]);
      const cols = st.cols; const moved = [];
      for (let guard = 0; guard < 100000 && cols.length > 1; guard++) {
        let hi = 0, lo = 0;
        for (let i = 0; i < cols.length; i++) { if (cols[i].length >= cols[hi].length) hi = i; if (cols[i].length < cols[lo].length) lo = i; }
        if (cols[hi].length - cols[lo].length <= 1) break;
        const t = cols[hi].pop(); cols[lo].push(t); moved.push(t.id);
        t.seen = undefined; // どう落ちるかは読めないので、わかっていた裏もわからなくなる
      }
      st._lab = null;
      ev.push({ type: 'quake', moved });
      ev.push(settleEv(st));
      return;
    }
    if (sp === 'GHOST') {
      // いたずらおばけ：1点とって、相手にとりつく（とりつきの処理は playFlip）
      ev.push({ type: 'ghost', origin });
      finishRemove([origin]);
      return;
    }
    if (sp === 'METEOR') {
      // めくった場所から真下へ落ちて、下のコマを全部消す。いちばん下（y=0）で3×3の爆発（盤の外は無いので2×3）
      const fall = [];
      for (let yy = y - 1; yy >= 0; yy--) { const u = getT(st, x, yy); if (u) fall.push(u.id); }
      const blast = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const u = getT(st, x + dx, dy); if (u && u.id !== origin && !fall.includes(u.id)) blast.push(u.id);
      }
      ev.push({ type: 'meteor', origin, fall, blast, x });
      const before = (st._lost || []).length;
      finishRemove([origin].concat(fall, blast));
      shatter(st, before, origin); // いんせきもパワーデカばくだんと同じく、巻き込んだうらコマはこなごな
      return;
    }
    if (sp === 'SNAKE') {
      // めくった場所から、来た道を戻らないランダムウォークでコマを食べる。
      // おそろいスプレーの上限の数までは必ず食べ、そのあとは上限の3倍まで、1個ごとに確率を下げながら食べ続ける
      // （上限+1個目は80%、+2個目は64%、+3個目は51%…＝0.8のn乗。外れたらそこで止まる。平均は上限より約1.7個多い）
      const cap = bookCap(st);
      const maxN = Number.isFinite(cap) ? cap * SNAKE_MAX_MUL : cap;
      const eaten = new Set([origin]); const path = [];
      let cx = x, cy = y, back = null;
      for (let k = 0; k < maxN; k++) {
        if (k >= cap && !(st.rng() < Math.pow(SNAKE_DECAY, k - cap + 1))) break;
        const opts = DIR4.filter(([dx, dy]) => !(back && dx === back[0] && dy === back[1])).filter(([dx, dy]) => { const u = getT(st, cx + dx, cy + dy); return u && !eaten.has(u.id); });
        if (!opts.length) break;
        const [dx, dy] = opts[randInt(st.rng, opts.length)];
        cx += dx; cy += dy; back = [-dx, -dy];
        const u = getT(st, cx, cy); eaten.add(u.id); path.push(u.id);
      }
      ev.push({ type: 'snake', origin, path, cap, max: maxN });
      finishRemove([origin].concat(path));
      return;
    }
    if (sp === 'KOZUCHI') {
      ev.push({ type: 'kozuchi', origin });
      finishRemove([origin]);
      return;
    }
    if (sp === 'BOOK') {
      ev.push({ type: 'book', origin });
      finishRemove([origin]);
      // ひとりぼっちのコマを、スプレーがあった場所に近い順に、上限の数まで隣の柄へ書き換える
      const cap = bookCap(st);
      const order = [];
      forEachTile(st, (u, x2, y2) => order.push([Math.abs(x2 - x) + Math.abs(y2 - y), y2, x2]));
      order.sort((p1, p2) => p1[0] - p2[0] || p2[1] - p1[1] || p1[2] - p2[2]);
      const rewrites = [];
      for (const [, y2, x2] of order) {
        if (rewrites.length >= cap) break;
        const u = getT(st, x2, y2); if (!u) continue;
        const f = vis(u);
        let lonely = true; const nbf = {};
        for (const [dx, dy] of DIR4) {
          const v = getT(st, x2 + dx, y2 + dy);
          if (!v) continue;
          const g = vis(v);
          if (g === f) { lonely = false; break; }
          nbf[g] = (nbf[g] || 0) + flood(st, x2 + dx, y2 + dy, g).length;
        }
        const keys = Object.keys(nbf);
        if (!lonely || !keys.length) continue;
        keys.sort((p1, p2) => nbf[p2] - nbf[p1]);
        const nf = +keys[0];
        setVis(u, nf); st._lab = null;
        rewrites.push({ id: u.id, face: nf });
      }
      ev.push({ type: 'rewrite', list: rewrites, from: [x, y], cap });
      return;
    }
    if (sp === 'CHEST') {
      const enabled = ITEM_KEYS.filter((k) => st.cfg.items[k] && !(st.solo && ITEMS[k].noSolo) && !(ITEMS[k].needsOpponentStock && st.solo));
      let item = null;
      if (enabled.length) {
        const wt = enabled.map((k) => ITEMS[k].chestWeight || 1);
        let r = st.rng() * wt.reduce((a, b) => a + b, 0);
        for (let i = 0; i < enabled.length; i++) { r -= wt[i]; if (r < 0) { item = enabled[i]; break; } }
        if (!item) item = enabled[enabled.length - 1];
      }
      res.item = item;
      ev.push({ type: 'chest', origin, item });
      finishRemove([origin]);
      return;
    }
    if (sp === 'RAINBOW' || sp === 'COPY') {
      // 隣の柄ごとに、できるつながりの大きさを数える
      let best = -1, bestFace = null, bestList = null;
      const tried = new Set();
      for (const [dx, dy] of DIR4) {
        const u = getT(st, x + dx, y + dy);
        if (!u) continue;
        const f = vis(u);
        if (tried.has(f)) continue; tried.add(f);
        const g = flood(st, x, y, f);
        if (g.length > best) { best = g.length; bestFace = f; bestList = g; }
      }
      if (sp === 'RAINBOW') {
        if (bestList == null) { ev.push({ type: 'rainbow', origin, face: null, waves: [[origin]] }); finishRemove([origin]); return; }
        const ids = idsAt(st, bestList);
        ev.push({ type: 'rainbow', origin, face: bestFace, waves: [[origin], ids.filter((i) => i !== origin)] });
        finishRemove(ids, { face: bestFace });
        return;
      }
      // COPY：となりでいちばん大きくつながる柄を、自分と上下左右のコマに写し、上下左右につながった塊ごと消す
      if (bestFace == null) { ev.push({ type: 'copy', origin, face: null, painted: [] }); finishRemove([origin]); return; }
      const painted = [];
      for (const [dx, dy] of DIR4) {
        const u = getT(st, x + dx, y + dy);
        if (u && vis(u) !== bestFace) { setVis(u, bestFace); painted.push(u.id); }
      }
      st._lab = null;
      const g = flood(st, x, y, bestFace);
      const ids = idsAt(st, g);
      ev.push({ type: 'copy', origin, face: bestFace, painted, ids });
      finishRemove(ids, { face: bestFace });
      return;
    }
    if (sp === 'MAGNET') {
      // 同じ列で、このコマの真下・真上にある「隣の柄」と同じ柄を引き寄せる
      // 実装：この列の中で、いちばん多い柄（自分以外）を全部ひとまとめにして消す
      const col = st.cols[x]; const cnt = {};
      col.forEach((u) => { if (u !== t) cnt[vis(u)] = (cnt[vis(u)] || 0) + 1; });
      const keys = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
      if (!keys.length) { ev.push({ type: 'magnet', origin, ids: [], face: null }); finishRemove([origin]); return; }
      const f = +keys[0];
      const ids = col.filter((u) => u !== t && vis(u) === f).map((u) => u.id);
      ev.push({ type: 'magnet', origin, ids, face: f });
      finishRemove([origin].concat(ids), { face: f });
      return;
    }
    if (sp === 'HOURGLASS') {
      res.extraMoves += 1;
      ev.push({ type: 'hourglass', origin });
      finishRemove([origin]);
      return;
    }
    if (sp === 'SKULL') {
      res.scoreDelta -= 3;
      ev.push({ type: 'skull', origin });
      // ドクロ自身は点にならない
      ev.push({ type: 'remove', ids: [origin], origin, special: sp });
      removeIds(st, [origin]);
      res.removed += 1;
      ev.push(settleEv(st));
      return;
    }
  }

  // ---------- 試合 ----------
  function newMatch(cfg, players, opts) {
    cfg = Object.assign(cloneConfig(DEFAULT_CONFIG), cloneConfig(cfg || {}));
    const seed = cfg.seed != null ? cfg.seed : (Math.random() * 4294967296) >>> 0;
    const m = {
      cfg, seed, rng: mulberry32(seed), round: 0, solo: !!(opts && opts.solo),
      players: players.map((p, i) => ({ name: p.name, type: p.type || 'human', level: p.level || 'normal', wins: 0, score: 0, movesLeft: 0, stock: null, trump: null, trumpUsed: false, idx: i })),
      turn: 0, flags: {}, cursed: [false, false], cursedNext: [false, false], inBonus: false, over: false, matchOver: false, history: [], log: [],
    };
    return m;
  }

  function movesFor(cfg) { return cfg.moves > 0 ? cfg.moves : recommendedMoves(cfg); }

  function startRound(m) {
    m.round++;
    const cfg = m.cfg;
    const mv = m.solo ? Infinity : movesFor(cfg);
    m.movesPerPlayer = mv;
    // ふたりおそろいのランダム切り札：1回だけ引いて、両者に同じものを配る
    const ksT = ITEM_KEYS.filter((k) => !ITEMS[k].noTrump && !(m.solo && ITEMS[k].noSolo));
    const same = m.round === 1 && cfg.trump === 'RANDOM_SAME' ? ksT[randInt(m.rng, ksT.length)] : null;
    if (m.round === 1) m.firstTurn = cfg.randomFirst && !m.solo ? randInt(m.rng, 2) : 0; // 1ラウンド目の先手（ランダムにもできる）
    m.players.forEach((p) => {
      p.score = 0; p.movesLeft = mv; p.stock = null; p.combo = 0; p.streak = 0;
      if (m.round === 1 && same) { p.trumpUsed = false; p.trump = same; } else if (m.round === 1) {
        p.trumpUsed = false;
        if (cfg.trump === 'RANDOM' || (ITEMS[cfg.trump] && ITEMS[cfg.trump].noTrump)) {
          // ふたりバラバラのランダムでは、きんののぞきめがねは強すぎるので候補から外す（おそろいなら公平なので残す）
          const ksR = ksT.filter((k) => k !== 'GPEEK');
          p.trump = ksR[randInt(m.rng, ksR.length)];
        } else p.trump = cfg.trump && cfg.trump !== 'NONE' && !(m.solo && ITEMS[cfg.trump] && ITEMS[cfg.trump].noSolo) ? cfg.trump : null;
      }
    });
    // 盤は切り札が決まってから作る（どろぼうネコが切り札にあるラウンドは、たからばこを増やすため）
    m.stealBoost = !m.solo && m.players.some((p) => p.trump === 'STEAL' && !p.trumpUsed);
    m.state = createBoard(m.stealBoost ? Object.assign({}, cfg, { stealBoost: true }) : cfg, m.rng);
    m.state.cfg = cfg;
    m.state.solo = m.solo;
    m.startTiles = tileCount(m.state);
    const rule = cfg.firstRule || (cfg.alternateFirst ? 'alternate' : 'same');
    const lastH = m.history[m.history.length - 1];
    if (m.solo) m.turn = 0;
    else if (m.round === 1 || m.roundFirst == null || rule === 'same') m.turn = m.firstTurn; // ふだんは毎ラウンド1Pが先手
    else if (rule === 'loser' && lastH && lastH.winner != null) m.turn = 1 - lastH.winner; // 前のラウンドの負けた側が先手
    else m.turn = 1 - m.roundFirst; // 交互（「負けた側」で引き分けのときも交互）
    m.roundFirst = m.turn;
    m.cursed = [false, false]; m.cursedNext = [false, false]; m.kozuchiNext = null;
    m.flags = { again: false, lucky7: false, double: false };
    m.inBonus = false; m.over = false; m.flips = 0; m.turnsTaken = 0;
    m.lastScorer = null;
    m.trace = [];
    return m;
  }

  function cur(m) { return m.players[m.turn]; }
  function opp(m) { return m.players.length > 1 ? m.players[1 - m.turn] : null; }

  // 盤に隠れていて、まだ裏が知られていないゴールド7のコマ
  function unseenG7(st) { const out = []; forEachTile(st, (t, x, y) => { if (hid(t) === 'G7' && t.seen !== 'G7') out.push([t, x, y]); }); return out; }
  function canUse(m, slot) {
    if (m.over) return false;
    const p = cur(m);
    const it = slot === 'stock' ? p.stock : (p.trumpUsed ? null : p.trump);
    if (!it) return false;
    if (it === 'STEAL') { const o = opp(m); return !!(o && o.stock); }
    if (it === 'SWAP' && tileCount(m.state) < 2) return false;
    if (it === 'BOMB' && tileCount(m.state) < 1) return false;
    if (it === 'GPEEK' && !unseenG7(m.state).length) return false; // まだ知られていないゴールド7が盤にないときは使えない
    if ((it === 'AGAIN' && m.flags.again) || (it === 'LUCKY7' && m.flags.lucky7) || (it === 'DOUBLE' && m.flags.double)) return false;
    return true;
  }

  // targets: PEEK は [x,y]、SWAP は [x1,y1,x2,y2]
  function useItem(m, slot, targets) {
    if (!canUse(m, slot)) return null;
    const p = cur(m); const st = m.state;
    const it = slot === 'stock' ? p.stock : p.trump;
    const ev = [];
    if (it === 'GPEEK') {
      // きんののぞきめがね：まだ知られていないゴールド7のうち、ランダムに1つの裏をみんなに見せる
      const list = unseenG7(st);
      if (!list.length) return { error: 'まだ見つかっていないゴールド7が盤にありません' };
      const [t, gx, gy] = list[randInt(st.rng, list.length)];
      t.seen = 'G7';
      ev.push({ type: 'gpeek', id: t.id, x: gx, y: gy });
    } else if (it === 'PEEK') {
      if (!targets) return { needTarget: 1, item: it };
      const [cx, cy] = targets; const ids = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const u = getT(st, cx + dx, cy + dy);
        if (u && (!known(u) || u.seen !== hid(u))) { u.seen = hid(u); ids.push(u.id); }
      }
      ev.push({ type: 'peek', ids, center: getT(st, cx, cy) ? getT(st, cx, cy).id : null });
    } else if (it === 'SWAP') {
      if (!targets) return { needTarget: 2, item: it };
      const [x1, y1, x2, y2] = targets;
      if (Math.abs(x1 - x2) + Math.abs(y1 - y2) !== 1) return { error: 'となり合うコマを選んでください' };
      const a = getT(st, x1, y1), b = getT(st, x2, y2);
      if (!a || !b) return { error: 'コマがありません' };
      st.cols[x1][y1] = b; st.cols[x2][y2] = a; st._lab = null;
      ev.push({ type: 'swap', a: a.id, b: b.id });
    } else if (it === 'BOMB') {
      // アイテムのばくだん：選んだ場所のまわり3×3を吹き飛ばして点をとる（手数は減らない）
      if (!targets) return { needTarget: 1, item: it };
      const [cx, cy] = targets; const c = getT(st, cx, cy);
      if (!c) return { error: 'コマを選んでください' };
      st._lost = []; st._lab = null;
      const ids = [];
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const u = getT(st, cx + dx, cy + dy); if (u) ids.push(u.id); }
      const ring = ids.filter((id) => id !== c.id);
      ev.push({ type: 'bomb', origin: c.id, ids: ring, item: true });
      const pts = ids.length * (m.flags.double && !m.solo ? 2 : 1);
      ev.push({ type: 'remove', ids, origin: c.id, special: 'BOMB' });
      removeIds(st, ids);
      shatter(st, 0, null); // 巻き込んだうらコマはこなごな（選んだ真ん中のコマも）
      ev.push(settleEv(st));
      let stolenB = 0;
      if (m.solo) p.score += ids.length; else { stolenB = ghostTake(m, p, pts); p.score += pts - stolenB; }
      if (stolenB) ev.push({ type: 'ghostSteal', from: p.idx, to: 1 - p.idx, pts: stolenB });
      const res = { events: ev };
      pushLost(st, null, res);
      relocatePending(st, null);
      const out = { events: ev, item: it, slot, points: pts };
      if (slot === 'stock') p.stock = null; else p.trumpUsed = true;
      m.trace.push({ t: 'item', p: p.idx, item: it, slot, targets });
      const earlyEnd = !m.solo && countHiddenSpecials(st) === 0 && st.pending.length === 0 && noPairsLeft(st);
      if (earlyEnd) out.earlyEnd = true;
      if (tileCount(st) === 0 || earlyEnd) endRound(m, out);
      return out;
    } else if (it === 'STEAL') {
      const o = opp(m); const got = o.stock; o.stock = null; p.stock = null;
      if (slot === 'stock') p.stock = got; else p.stock = got;
      ev.push({ type: 'steal', item: got, from: o.idx, to: p.idx });
    } else if (it === 'AGAIN') { m.flags.again = true; ev.push({ type: 'itemOn', item: it });
    } else if (it === 'LUCKY7') { m.flags.lucky7 = true; ev.push({ type: 'itemOn', item: it });
    } else if (it === 'DOUBLE') { m.flags.double = true; ev.push({ type: 'itemOn', item: it }); }
    if (slot === 'stock') { if (it !== 'STEAL') p.stock = null; } else p.trumpUsed = true;
    m.trace.push({ t: 'item', p: p.idx, item: it, slot, targets: targets || null });
    return { events: ev, item: it, slot };
  }

  function catchUpPrefer(m) {
    if (!m.cfg.catchUp || m.solo) return null;
    // 次の手番の人が負けていれば、ゴールド7が「その人がめくりそうな場所」=ランダム、ではなく
    // 大きなつながりの隣に隠れやすくする
    const st = m.state;
    return (t) => {
      const p = posOf(st, t.id); if (!p) return false;
      let n = 0; for (const [dx, dy] of DIR4) if (getT(st, p.x + dx, p.y + dy)) n++;
      return n >= 3;
    };
  }

  // いたずらおばけにとりつかれている人が点を取ったら、その点は相手のものになる。戻り値は横取りされた点
  function ghostTake(m, p, delta) {
    if (m.solo || !m.cursed || !m.cursed[p.idx] || delta <= 0) return 0;
    const o = m.players[1 - p.idx]; if (!o) return 0;
    o.score += delta;
    return delta;
  }

  // きまぐれおばけ：自分にとりついた人の「次の番」が始まるところで、とりつきを有効にする
  function startTurnHaunt(m) {
    const q = m.turn;
    if (m.cursedNext && m.cursedNext[q]) { m.cursedNext[q] = false; m.cursed[q] = true; }
  }
  function playFlip(m, x, y) {
    if (m.over) return null;
    const st = m.state; const p = cur(m);
    if (!getT(st, x, y)) return null;
    const isLastMove = !m.solo && p.movesLeft === 1 && !m.inBonus;
    const trailing = !m.solo && opp(m) && opp(m).score < p.score; // 次に番が来る相手が負けている
    const r = flipAt(st, x, y, { forceG7: m.flags.lucky7, preferG7: trailing ? catchUpPrefer(m) : null });
    m.flags.lucky7 = false;
    m.flips++;
    let pts = r.points;
    const notes = [];
    const isKozuchi = r.special === 'KOZUCHI';
    const kozuchiNow = !m.solo && m.kozuchiNext === p.idx && !isKozuchi; // うちでのこづちのあとの追加の1手
    if (!isKozuchi && m.kozuchiNext === p.idx) m.kozuchiNext = null;
    if (pts > 0 && isKozuchi) {
      // うちでのこづち自体の1点は、コンボを進めも切りもしない
    } else if (pts > 0) {
      let mul = 1;
      if (m.flags.double) { mul *= 2; notes.push('ばいばいキノコ'); }
      if (m.cfg.lastTurnDouble && isLastMove) { mul *= 2; notes.push('ラスト2倍'); }
      pts *= mul;
      // 連続して点を取った回数（streak）。コンボボーナスは streak が2回目から、n回目のコンボで n の1.5乗
      const prev = m.lastScorer === p.idx ? (p.streak || 0) : 0;
      if (kozuchiNow) {
        // うちでのこづち：コンボを3段階進めた状態のボーナス（ミスのあとなら3連続分、3連続のあとなら6連続分）
        p.streak = prev + 3; p.combo = p.streak - 1;
        const cb = comboBonusPts(p.combo); pts += cb; notes.push(`うちでのこづち ${p.streak}連続+${cb}`);
      } else {
        p.streak = prev + 1; p.combo = p.streak - 1;
        if (m.cfg.comboBonus && p.combo > 0) { const cb = comboBonusPts(p.combo); pts += cb; notes.push(`${p.combo}コンボ+${cb}`); }
      }
      m.lastScorer = p.idx;
    } else if (!m.solo && m.lastScorer === p.idx && !isKozuchi) {
      // 自分でめくって点が取れなかったら、連続（コンボ）は切れる
      p.combo = 0; p.streak = 0; m.lastScorer = null;
    }
    const delta = pts + r.scoreDelta;
    if (m.solo) {
      // ひとりモード：点ではなく手数
      if (r.extraMoves) m.flips = Math.max(0, m.flips - 1 * r.extraMoves);
      if (r.scoreDelta < 0) m.flips += 2;
      p.score += r.removed;
    } else {
      const stolen = ghostTake(m, p, delta);
      p.score = Math.max(0, p.score + delta - stolen);
      p.movesLeft += r.extraMoves;
      if (stolen) r.events.push({ type: 'ghostSteal', from: p.idx, to: opp(m).idx, pts: stolen });
    }
    if (r.item) p.stock = r.item;
    const out = { events: r.events, points: pts, delta, notes, result: r, player: p.idx, bonusNext: false };
    if (r.special === 'GHOST' && !m.solo && opp(m)) {
      if (st.rng() < GHOST_BACKFIRE) {
        // きまぐれ：めくった本人にとりつく。本人の「次の番」（ボーナスの手も含む）に取った点が相手のものになる
        m.cursedNext[p.idx] = true;
        r.events.push({ type: 'haunt', from: p.idx, to: p.idx, self: true });
        out.ghostBackfire = true;
      } else {
        // とりつき：相手の次の番（ボーナスの手も含む）に取った点を横取りする
        m.cursed[opp(m).idx] = true;
        r.events.push({ type: 'haunt', from: p.idx, to: opp(m).idx });
      }
    }
    m.trace.push({ t: 'flip', p: p.idx, x, y, pts: delta, special: r.special || null });
    // 手番の処理
    if (!m.inBonus && !m.solo) p.movesLeft--;
    if (isKozuchi) {
      // うちでのこづち：この番にもう1回めくれる（手数は減らない）。その1回で消せたらコンボ3段階ぶんのボーナス
      if (m.solo) m.flips = Math.max(0, m.flips - 1);
      else { m.inBonus = true; out.bonusNext = true; out.kozuchiBonus = true; m.kozuchiNext = p.idx; }
    } else if (r.special === 'BOOK') {
      // おそろいスプレーのごほうび：書き換えのすぐあとに、引いた人がもう1回めくれる（手数は減らない）。
      // 追加の手でまたスプレーを引いたら、そのたびにもう1回（スプレーは数が少ないので続いても1〜2回）
      if (m.solo) m.flips = Math.max(0, m.flips - 1);
      else { m.inBonus = true; out.bonusNext = true; out.bookBonus = true; }
    } else if (m.flags.again) {
      // ふたごのてぶくろ：揃っても揃わなくても、このターンはもう1回めくれる（手数は減らない）
      m.flags.again = false; m.inBonus = true; out.bonusNext = true; out.againBonus = true;
      if (m.solo) m.flips = Math.max(0, m.flips - 1); // ひとりモードでは、2回目は数えない
    } else {
      m.inBonus = false;
      m.flags.again = false; m.flags.double = false;
      m.turnsTaken++;
      if (m.cursed[p.idx]) { m.cursed[p.idx] = false; out.ghostEnd = p.idx; } // とりつかれた番が終わった
      if (!m.solo) {
        const o = opp(m);
        if (o && o.movesLeft > 0) m.turn = 1 - m.turn;
        startTurnHaunt(m);
      }
    }
    // うらコマが盤になく、誰も消せない並び（1個だけ残った場合を含む）になったら、手数を残してもラウンド終了
    const earlyEnd = !m.solo && r.specialsLeft === 0 && noPairsLeft(st);
    if (earlyEnd) out.earlyEnd = true;
    if (tileCount(st) === 0 || earlyEnd || (!m.solo && !m.inBonus && m.players.every((q) => q.movesLeft <= 0))) endRound(m, out);
    return out;
  }

  // 時間切れ：めくらずに手番が移る
  function passTurn(m) {
    if (m.over) return null;
    const p = cur(m);
    if (!m.solo) p.movesLeft--;
    m.flags = { again: false, lucky7: false, double: false };
    m.inBonus = false; m.kozuchiNext = null;
    if (m.cursed[p.idx]) m.cursed[p.idx] = false;
    m.trace.push({ t: 'pass', p: p.idx });
    const out = { events: [{ type: 'timeout' }], points: 0, player: p.idx };
    const o = opp(m);
    if (o && o.movesLeft > 0) m.turn = 1 - m.turn;
    startTurnHaunt(m);
    if (m.players.every((q) => q.movesLeft <= 0)) endRound(m, out);
    return out;
  }

  function endRound(m, out) {
    m.over = true;
    if (m.solo) { out.roundOver = true; out.cleared = tileCount(m.state) === 0; return; }
    const [a, b] = m.players;
    let winner = null;
    if (a.score > b.score) winner = 0; else if (b.score > a.score) winner = 1;
    if (winner != null) m.players[winner].wins++;
    m.history.push({ round: m.round, scores: [a.score, b.score], winner });
    out.roundOver = true; out.roundWinner = winner;
    if (m.players.some((p) => p.wins >= m.cfg.winsNeeded)) { m.matchOver = true; out.matchOver = true; out.matchWinner = a.wins > b.wins ? 0 : 1; }
  }

  // ---------- CPU ----------
  // 公開情報だけで考える（cheat=true なら裏を全部知っている）
  // そのコマをめくって点が取れる確率（うらコマはドクロ以外は点になる。ふつうの柄は、となりに同じ柄があれば揃う）
  function scoreProb(st, x, y, cheat, hs) {
    const t = getT(st, x, y); if (!t) return 0;
    let p = 0;
    for (const [v, pr] of outcomesFor(st, t, cheat, hs)) {
      if (typeof v === 'string') { if (v !== 'SKULL') p += pr; continue; }
      if (DIR4.some(([dx, dy]) => { const u = getT(st, x + dx, y + dy); return u && vis(u) === v; })) p += pr;
    }
    return Math.min(1, p);
  }
  function outcomesFor(st, t, cheat, hs) {
    const h = hid(t);
    if (cheat) return [[h, 1]];
    if (known(t)) return [[t.seen, 1]];
    const K = st.kinds; const out = [];
    let pS = 0;
    if (hs.unknown > 0) {
      for (const k in hs.counts) {
        // 既知の場所に隠れているうらコマは除く
        const knownN = (hs.knownOf && hs.knownOf[k]) || 0;
        const n = Math.max(0, hs.counts[k] - knownN);
        if (n > 0) { const p = n / hs.unknown; out.push([k, p]); pS += p; }
      }
    }
    const pn = (1 - pS) / K;
    for (let f = 0; f < K; f++) out.push([f, pn]);
    return out;
  }

  const SPECIAL_BONUS = { CHEST: 2.5, HOURGLASS: 2.5, SKULL: -3, BOOK: 5, GHOST: 2.6, KOZUCHI: 6 }; // おばけは5%で自分にとりつくぶん少し下げる
  const quietRng = () => 0.37;

  // 盤全体の「同じ柄のつながり」に番号を振る（CPUの計算を速くするため。大きな盤でも1回 O(マス数)）
  function labelComponents(st) {
    const comp = new Map(); const sizes = [];
    forEachTile(st, (t, x, y) => {
      if (comp.has(t.id)) return;
      const g = flood(st, x, y, vis(t)); const c = sizes.length; sizes.push(g.length);
      for (const [gx, gy] of g) comp.set(getT(st, gx, gy).id, c);
    });
    return { comp, sizes };
  }
  function labOf(st) { if (!st._lab) st._lab = labelComponents(st); return st._lab; }
  // (x,y) の見える柄が f に変わったら、何個つながるか
  function sizeIf(st, lab, x, y, f) {
    const t = getT(st, x, y); const own = lab.comp.get(t.id);
    if (vis(t) === f) return lab.sizes[own];
    let n = 1; const used = new Set();
    for (const [dx, dy] of DIR4) {
      const u = getT(st, x + dx, y + dy);
      if (!u || vis(u) !== f) continue;
      const c = lab.comp.get(u.id); if (used.has(c)) continue;
      used.add(c); n += lab.sizes[c];
    }
    return n;
  }
  // ゴールド7をここで引いたら何点か（隣4つそれぞれの塊の和集合＋自分）
  function g7Gain(st, lab, x, y) {
    const t = getT(st, x, y); const own = lab.comp.get(t.id);
    let n = 0, self = false; const used = new Set();
    for (const [dx, dy] of DIR4) {
      const u = getT(st, x + dx, y + dy); if (!u) continue;
      const c = lab.comp.get(u.id); if (used.has(c)) continue;
      used.add(c); n += lab.sizes[c]; if (c === own) self = true;
    }
    return n + (self ? 0 : 1);
  }

  function gainOf(st, x, y, v, exact) {
    if (!isSpecial(v)) {
      const g = sizeIf(st, labOf(st), x, y, v);
      return g >= 2 ? g : 0;
    }
    if (v === 'G7') return g7Gain(st, labOf(st), x, y);
    if (!exact || tileCount(st) > 300) {
      const approx = { X: 5, ROOK: 6, BOMB: 6, BIGBOMB: 15, SNAKE: 5, METEOR: 7, GHOST: 4, NAMAZU: 2, FUJIN: 2, RAINBOW: 4, COPY: 5, MAGNET: 3, BOOK: 6, CHEST: 3.5, HOURGLASS: 3.5, SKULL: -3, KOZUCHI: 7 };
      return approx[v] || 2;
    }
    const c = cloneState(st, quietRng);
    c.pending = [];
    const r = flipAt(c, x, y, { force: v });
    return r.points + r.scoreDelta + (SPECIAL_BONUS[v] || 0);
  }

  function evalTile(st, x, y, cheat, hs, exact) {
    const t = getT(st, x, y);
    let ev = 0;
    for (const [v, p] of outcomesFor(st, t, cheat, hs)) if (p > 0) ev += p * gainOf(st, x, y, v, exact);
    return ev;
  }

  function allEvals(st, cheat, exact) {
    const hs = hiddenSpecialCounts(st); const out = [];
    forEachTile(st, (t, x, y) => out.push({ x, y, ev: evalTile(st, x, y, cheat, hs, exact) }));
    return out;
  }

  function bestEV(st, cheat) {
    let b = 0; const hs = hiddenSpecialCounts(st);
    forEachTile(st, (t, x, y) => { const e = evalTile(st, x, y, cheat, hs, false); if (e > b) b = e; });
    return b;
  }

  // 次の1手を決める。戻り値 { kind:'item', slot, targets } または { kind:'flip', x, y }
  function cpuDecide(m, rng) {
    rng = rng || Math.random;
    const st = m.state; const p = cur(m); const level = p.level;
    const cheat = level === 'cheat';
    const o = opp(m);
    // アイテム
    // 強さ：よわい＝ほとんど適当／ふつう＝ときどき適当・ときどき2番手／つよい＝いちばん点が期待できる手／もっとつよい・イカサマ＝相手の次の1手まで読む
    const careless = level === 'weak' ? 0.85 : level === 'normal' ? 0.45 : 0; // 適当にめくる割合
    if (!m.solo && m.cursed && m.cursed[p.idx] && level !== 'weak' && !(level === 'normal' && rng() < 0.5)) {
      // いたずらおばけにとりつかれている番：取った点は相手のものになるので、なるべく取らない手を選ぶ（アイテムも使わない）
      const evs0 = allEvals(st, cheat, true);
      if (!evs0.length) return null;
      const lo = Math.min(...evs0.map((e) => e.ev));
      const low = evs0.filter((e) => e.ev <= lo + 1e-9);
      const e = low[randInt(rng, low.length)];
      return { kind: 'flip', x: e.x, y: e.y };
    }
    const it = tryItem(m, rng);
    if (it) return it;
    const evs = allEvals(st, cheat, level !== 'weak');
    if (!evs.length) return null;
    if (careless && rng() < careless) { const e = evs[randInt(rng, evs.length)]; return { kind: 'flip', x: e.x, y: e.y }; }
    if (level !== 'weak') {
      // 場所がばれているゴールド7（きんののぞきめがね等）は、放っておくと相手に取られるので先に取る
      let g = null; forEachTile(st, (t, x, y) => { if (!g && t.seen === 'G7' && hid(t) === 'G7') g = [x, y]; });
      if (g) return { kind: 'flip', x: g[0], y: g[1] };
    }
    if (level === 'weak') {
      // 確実に取れる手（表に戻す等）だけ見る
      const det = evs.filter((e) => { const t = getT(st, e.x, e.y); return known(t); }).sort((a, b) => b.ev - a.ev);
      if (det.length && det[0].ev > 0) return { kind: 'flip', x: det[0].x, y: det[0].y };
      const e = evs[randInt(rng, evs.length)]; return { kind: 'flip', x: e.x, y: e.y };
    }
    evs.sort((a, b) => b.ev - a.ev);
    if (level === 'normal') {
      // ふつう：いちばん良い手を見落として、上位のどれかを選ぶことがある
      if (rng() < 0.4) { const e = evs[randInt(rng, Math.min(evs.length, 6))]; return { kind: 'flip', x: e.x, y: e.y }; }
      const top = evs.filter((e) => e.ev >= evs[0].ev - 1e-9);
      const e = top[randInt(rng, top.length)];
      return { kind: 'flip', x: e.x, y: e.y };
    }
    // コンボボーナスがあるとき（つよい以上）：確実に取れる小さな手でコンボをつなぐ値打ち、相手のコンボを切る値打ちを足す
    if (m.cfg.comboBonus && !m.solo && level !== 'normal') {
      const hs = hiddenSpecialCounts(st);
      const mine = m.lastScorer === p.idx ? (p.combo || 0) + 1 : 0;
      const theirs = o && m.lastScorer === o.idx ? (o.combo || 0) + 1 : 0;
      const keep = mine ? comboBonusPts(mine) + 0.8 * comboBonusPts(mine + 1) : 0;
      const cut = theirs ? 0.6 * comboBonusPts(theirs) : 0;
      for (const e of evs) { const ps = scoreProb(st, e.x, e.y, cheat, hs); e.ev += ps * (keep + cut); }
      evs.sort((a, b) => b.ev - a.ev);
    }
    if (level === 'strong') {
      const top = evs.filter((e) => e.ev >= evs[0].ev - 1e-9);
      const e = top[randInt(rng, top.length)];
      return { kind: 'flip', x: e.x, y: e.y };
    }
    // expert（もっとつよい）/ cheat：相手の次の1手を引いて考える
    const oppHasMove = o && (o.movesLeft > 0);
    const lam = oppHasMove ? 0.8 : 0;
    const big = tileCount(st) > 400; // 大きな盤では読む候補を絞って軽くする
    const huge = tileCount(st) > 2000;
    const cand = evs.slice(0, Math.min(evs.length, huge ? 3 : big ? 5 : 10));
    // 何も取れない手からも、相手に渡す量が少ない手を探すため、低EVの手をいくつか混ぜる
    const extra = shuffle(rng, evs.slice(cand.length)).slice(0, huge ? 1 : big ? 2 : 6);
    let best = null, bestScore = -1e9;
    const hs = hiddenSpecialCounts(st);
    for (const e of cand.concat(extra)) {
      let score = e.ev;
      if (lam > 0) {
        const t = getT(st, e.x, e.y);
        let oppV = 0;
        for (const [v, pr] of outcomesFor(st, t, cheat, hs)) {
          if (pr < (big ? 0.08 : 0.02)) continue;
          const c = cloneState(st, quietRng);
          flipAt(c, e.x, e.y, { force: v });
          oppV += pr * bestEV(c, cheat);
        }
        score -= lam * oppV;
      }
      score += rng() * 0.01;
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return { kind: 'flip', x: best.x, y: best.y };
  }

  function tryItem(m, rng) {
    const st = m.state; const p = cur(m); const level = p.level;
    if ((level === 'weak' && rng() < 0.8) || (level === 'normal' && rng() < 0.4)) return null; // 弱いほどアイテムを使い忘れる
    const cheat = level === 'cheat';
    const slots = [];
    if (canUse(m, 'stock')) slots.push(['stock', p.stock]);
    if (canUse(m, 'trump')) slots.push(['trump', p.trump]);
    if (!slots.length) return null;
    const lastMove = !m.solo && p.movesLeft <= 1;
    const nearEnd = !m.solo && p.movesLeft <= 3; // 切り札は使わずに終わると損なので、終わりが近いほど使いやすくする
    let evs = null; const getEvs = () => evs || (evs = allEvals(st, cheat, false).sort((a, b) => b.ev - a.ev));
    for (const [slot, it] of slots) {
      const conservative = slot === 'trump' && !lastMove && m.round < 99;
      if (it === 'AGAIN' && !m.inBonus) {
        const e = getEvs()[0];
        if (!conservative || lastMove || e.ev >= 3) return { kind: 'item', slot }; // 追加の1手なので、良い手があるときに使う
      }
      if (it === 'LUCKY7') {
        let bestG = 0;
        forEachTile(st, (t, x, y) => { const g = gainOf(st, x, y, 'G7', true); if (g > bestG) bestG = g; });
        if (bestG >= (conservative ? 9 : 6) || (lastMove && bestG >= 4)) return { kind: 'item', slot };
      }
      if (it === 'DOUBLE') {
        const e = getEvs()[0];
        if (e.ev >= (conservative ? 5 : 3.5) || lastMove) return { kind: 'item', slot };
      }
      if (it === 'STEAL') return { kind: 'item', slot }; // 相手がストックを持っている（canUse で確認ずみ）。持たせておくと相手が使うので、すぐうばう
      if (it === 'BOMB') {
        // いちばん多く吹き飛ばせる場所（同じなら、見えていないうらコマを巻き込みにくい場所）
        let best = null, bn = 0;
        forEachTile(st, (t, x, y) => {
          let n = 0;
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (getT(st, x + dx, y + dy)) n++;
          if (n > bn) { bn = n; best = [x, y]; }
        });
        const e = getEvs()[0];
        if (best && (bn >= Math.max(conservative ? 9 : 7, Math.min(9, e.ev + 2)) || lastMove)) return { kind: 'item', slot, targets: best };
      }
      if (it === 'GPEEK' && unseenG7(st).length) return { kind: 'item', slot }; // 見つけたゴールド7はそのまま自分で取りにいく
      if (it === 'PEEK') {
        // 分からない裏がいちばん多い場所
        let best = null, bn = 0;
        forEachTile(st, (t, x, y) => {
          let n = 0;
          for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const u = getT(st, x + dx, y + dy); if (u && !known(u)) n++; }
          if (n > bn) { bn = n; best = [x, y]; }
        });
        if (best && bn >= (lastMove ? 99 : nearEnd ? 4 : conservative ? 8 : 5)) return { kind: 'item', slot, targets: best };
      }
      if (it === 'SWAP' && tileCount(st) <= 400) {
        // 入れかえたあとの「いちばん良い手」が、いまより十分よくなるなら使う。
        // 切り札は終わりが近いほど小さな得でも使う（使わずに終わるのがいちばん損）
        const base = bestEV(st, cheat);
        const need = lastMove ? 0.01 : nearEnd ? 1 : conservative ? 2.5 : 1.5;
        let best = null, bg = base + need;
        const pairs = [];
        for (let x = 0; x < st.cols.length; x++) for (let y = 0; y < st.cols[x].length; y++) {
          const a = getT(st, x, y), r = getT(st, x + 1, y), u = getT(st, x, y + 1);
          if (r && vis(r) !== vis(a)) pairs.push([x, y, x + 1, y]);
          if (u && vis(u) !== vis(a)) pairs.push([x, y, x, y + 1]);
        }
        const sample = pairs.length > 400 ? shuffle(rng, pairs.slice()).slice(0, 400) : pairs;
        for (const pr of sample) {
          const c = cloneState(st, quietRng);
          const a = c.cols[pr[0]][pr[1]]; c.cols[pr[0]][pr[1]] = c.cols[pr[2]][pr[3]]; c.cols[pr[2]][pr[3]] = a;
          const v = bestEV(c, cheat);
          if (v > bg) { bg = v; best = pr; }
        }
        if (best) return { kind: 'item', slot, targets: best };
      }
    }
    return null;
  }

  // ひとりモードのヒント／CPU用：全消しに向けた簡易評価（期待値最大）
  function hintMap(st, cheat) {
    return allEvals(st, !!cheat, true);
  }

  // ---------- 手数のおすすめ（sim/moves_sim.js の結果） ----------
  let MOVES_TABLE = {};
  function recommendedMoves(cfg) {
    const key = cfg.w + 'x' + cfg.h;
    const party = SPECIAL_KEYS.some((k) => k !== 'G7' && cfg.specials[k]) ? 'party' : 'classic';
    const row = MOVES_TABLE[party + ':' + key] || MOVES_TABLE['classic:' + key];
    if (row && row[cfg.kinds] != null) return row[cfg.kinds];
    // 表にない大きさは、表の 8x6 と 16x12 の比から「面積の何乗で増えるか」を柄の数ごとに求めて延ばす
    const area = cfg.w * cfg.h, k = Math.max(2, Math.min(8, cfg.kinds));
    const r1 = (MOVES_TABLE[party + ':8x6'] || {})[k], r2 = (MOVES_TABLE[party + ':16x12'] || {})[k];
    if (r1 && r2) {
      const e = Math.max(0.3, Math.min(1, Math.log(r2 / r1) / Math.log(4)));
      const base = area >= 192 ? [192, r2] : [48, r1];
      return Math.max(1, Math.round(base[1] * Math.pow(area / base[0], e)));
    }
    return Math.max(3, Math.round(7 * Math.sqrt(area / 48)));
  }
  function setMovesTable(t) { MOVES_TABLE = t || {}; }

  const api = {
    mulberry32, randInt, shuffle, SPECIALS, SPECIAL_KEYS, ITEMS, ITEM_KEYS, DEFAULT_CONFIG, cloneConfig,
    vis, hid, known, getT, forEachTile, tileCount, posOf, posMap, flood, groupAt, createBoard, cloneState, flipAt,
    hiddenSpecialCounts, relocatePending, newMatch, startRound, cur, opp, canUse, useItem, playFlip, passTurn,
    autoBookCap, bigBombCount, cpuDecide, allEvals, evalTile, hintMap, recommendedMoves, setMovesTable, movesFor, removeIds,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Ura = api;
})(typeof window !== 'undefined' ? window : globalThis);
