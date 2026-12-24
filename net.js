/* うらがめ あいことば対戦：2台が同じあいことばの部屋に入って、1つの試合を交互に遊ぶ
   - 部屋の名前は、あいことばを SHA-256 にした64けたの16進（あいことばそのものはどこにも書かない）
   - rooms/$room/players/$uid … 部屋にいる人（本人だけが書ける）。通信が切れると消える
   - rooms/$room/events/$eid  … 合図と手（1回きり・from は自分）。手は「試合の番号＋何手目」を名前にするので、同じ手番に2つは書けない
   - Firebase の部品は「入る」を押したときにはじめて読みこむ。ひとりプレイ・CPU戦・1台での2人対戦・保存データには関わらない */
(function () {
  'use strict';
  const V = '10.12.2';
  const ROOM_SALT = 'uragame-extreme-room:';
  const GRACE_S = 45;        // 相手の通信が切れてから、退出とみなすまで待つ秒数
  const $ = (id) => document.getElementById(id);
  const App = () => window.__uraNetApp;
  const cfgOk = () => { const c = window.URA_FIREBASE || {}; return !!(c.apiKey && c.databaseURL); };
  const wantOnline = () => { try { return /(^|[?&])online(=|&|$)/.test(String(location.search).slice(1)); } catch (e) { return false; } };

  let fb = null, me = null, myAt = null, room = null, offs = [], offset = 0;
  let joining = false, joinGen = 0;
  let players = {}, host = false, peer = null, match = null, matchPeer = null, peerSeen = false;
  let connected = true, wasConnected = false, graceT = null, graceLeft = 0, startedOnce = false;
  const seenEv = new Set();
  const nowS = () => Date.now() + offset;
  const why = (e) => String((e && (e.code || e.message)) || e);

  // ---------- 画面（部屋） ----------
  let panel = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function build() {
    if (panel) return;
    panel = document.createElement('div');
    panel.id = 'net'; panel.style.display = 'none';
    panel.innerHTML = `<div class="dlg netDlg">
      <h2>あいことばで対戦</h2>
      <p class="note">2台で同じあいことばを入れると、同じ部屋に入って対戦できます。先に入った人が設定を決めて「はじめる」を押します。</p>
      <div class="netRow"><label for="netName">なまえ</label><input id="netName" type="text" maxlength="12" autocomplete="off" placeholder="なまえ（12文字まで）"></div>
      <div class="netRow"><label for="netWord">あいことば</label><input id="netWord" type="text" maxlength="40" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ふたりで決めたことば"><button class="btn" id="netJoin">入る</button></div>
      <p class="netStatus" id="netStatus">まだ入っていません</p>
      <p class="netPeer" id="netPeer"></p>
      <p class="netLog" id="netLog"></p>
      <div id="netHost" style="display:none"><h3>設定（あなたが決めます）</h3><div id="netOpts"></div></div>
      <div id="netSumBox" style="display:none"><h3 id="netSumH">設定</h3><ul class="netSum" id="netSum"></ul></div>
      <div class="btns"><button class="btn" id="netStart" style="display:none" disabled>はじめる</button><button class="btn sub" id="netBack">もどる</button></div>
    </div>`;
    document.body.appendChild(panel);
    $('netBack').onclick = () => { hidePanel(); resetAll(); };
    $('netJoin').onclick = join;
    $('netStart').onclick = start;
    $('netName').addEventListener('input', () => { const a = App(); if (a) a.setOpt('name', $('netName').value.trim()); pushMe(); });
    // 日本語入力の変換を確定するEnterでは入らない（そこで入ると、変換中の文字が二重に確定してしまう）
    let composing = false, composedAt = -1e9;
    const w = $('netWord');
    w.addEventListener('compositionstart', () => { composing = true; });
    w.addEventListener('compositionend', () => { composing = false; composedAt = Date.now(); });
    w.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (composing || e.isComposing || e.keyCode === 229 || Date.now() - composedAt < 80) return;
      e.preventDefault(); join();
    });
    panel._composing = () => composing;
  }
  function showPanel() { build(); panel.style.display = 'flex'; refresh(); }
  function hidePanel() { if (panel) panel.style.display = 'none'; }
  const status = (t) => { if (panel) $('netStatus').textContent = t; };
  const log = (t) => { if (panel) $('netLog').textContent = t; };
  function freshView() {
    $('netWord').value = ''; status('まだ入っていません'); log('');
    $('netPeer').textContent = ''; $('netHost').style.display = 'none'; $('netSumBox').style.display = 'none';
    $('netStart').style.display = 'none'; $('netStart').disabled = true;
    const a = App(); const nm = a ? a.options().name : '';
    $('netName').value = nm && nm !== 'あなた' ? nm : '';
  }
  // ホストの設定欄（プリセット・盤の大きさ・制限時間・何勝）
  function buildOpts() {
    const a = App(); if (!a) return;
    const o = a.options();
    const box = $('netOpts');
    box.innerHTML = `${o.groups.map(([g, ks]) => `<div class="netPg"><span class="pgl">${esc(g)}</span>${ks.map(([k, l, d]) => `<button class="preset ${o.preset === k ? 'on' : ''}" data-np="${k}" title="${esc(d)}">${esc(l)}</button>`).join('')}</div>`).join('')}
      <div class="netRow"><label>盤の大きさ</label><select data-no="size">${o.sizes.some(([v]) => v === o.size) ? '' : `<option value="${o.size}" selected>横${o.size.replace('x', '×縦')}（いまの設定）</option>`}${o.sizes.map(([v, l]) => `<option value="${v}" ${v === o.size ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="netRow"><label>制限時間（1手）</label><select data-no="timer">${o.timers.map(([v, l]) => `<option value="${v}" ${v === o.timer ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      <div class="netRow"><label>先に何勝で優勝</label><select data-no="wins">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === o.wins ? 'selected' : ''}>${n}勝</option>`).join('')}</select></div>
      <div class="btns"><button class="btn sub" id="netMore">くわしい設定</button></div>`;
    box.querySelectorAll('[data-np]').forEach((b) => b.onclick = () => { a.setOpt('preset', b.dataset.np); buildOpts(); pushMe(); refresh(); });
    box.querySelectorAll('[data-no]').forEach((el) => el.onchange = () => { a.setOpt(el.dataset.no, el.value); buildOpts(); pushMe(); refresh(); });
    $('netMore').onclick = () => { hidePanel(); a.openSettings(() => { showPanel(); buildOpts(); pushMe(); }); };
  }
  function showSum(lines, title) {
    $('netSumBox').style.display = lines && lines.length ? '' : 'none';
    $('netSumH').textContent = title;
    $('netSum').innerHTML = (lines || []).map((l) => `<li>${esc(l)}</li>`).join('');
  }

  // ---------- Firebase ----------
  async function load() {
    if (fb) return fb;
    if (window.__NET_MOCK__) { fb = await window.__NET_MOCK__(); return fb; }   // テスト用のにせ Firebase
    const [app, auth, db] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`),
    ]);
    const a = app.initializeApp(window.URA_FIREBASE);
    // タブごとに別の人になるように（同じパソコンの2つのタブでも対戦を試せる）
    const au = auth.initializeAuth(a, { persistence: auth.browserSessionPersistence });
    fb = { auth: au, A: auth, db: db.getDatabase(a), D: db };
    return fb;
  }
  async function roomName(word) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ROOM_SALT + word.trim()));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const R = (p) => fb.D.ref(fb.db, `rooms/${room}/${p}`);
  function send(ev) {
    if (!fb || !room) return Promise.resolve();
    return fb.D.push(R('events'), Object.assign({ from: me, at: fb.D.serverTimestamp() }, ev)).catch((e) => log('送れませんでした：' + why(e)));
  }
  // この版のゲームの「指紋」：ゲームの中身の関数から作る。2台で版がちがうと、同じ手でも結果がずれるので始めない
  let revCache = null;
  function rev() {
    if (revCache) return revCache;
    let h = 2166136261;
    const U = window.Ura || {};
    const txt = Object.keys(U).sort().map((k) => k + ':' + (typeof U[k] === 'function' ? U[k].toString() : JSON.stringify(U[k]))).join('\n');
    for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 16777619); }
    revCache = (h >>> 0).toString(36);
    return revCache;
  }
  function myInfo() {
    const a = App(); const s = a ? a.setup() : { lines: [], name: '' };
    const nm = ($('netName') && $('netName').value.trim()) || '';
    return { on: true, name: nm.slice(0, 12), rev: rev(), sum: host ? s.lines : null };
  }
  let pushT = null;
  function pushMe() {
    if (!fb || !room || !me) return;
    clearTimeout(pushT);
    pushT = setTimeout(() => { if (fb && room && me) fb.D.update(R(`players/${me}`), myInfo()).catch(() => {}); }, 120);
  }

  // ---------- 部屋の表示 ----------
  function order() { const ids = Object.keys(players); return ids.sort((x, y) => ((players[x].at || 0) - (players[y].at || 0)) || (x < y ? -1 : 1)); }
  function refresh() {
    if (!panel) return;
    const a = App();
    const ids = order();
    const wasHost = host;
    host = !!room && ids[0] === me;
    const others = ids.filter((k) => k !== me);
    const pid = others.length ? others[0] : null;
    const inMatch = !!(a && a.inMatch);
    // 試合中に相手がいなくなった：少し待つ（短い通信切れなら戻ってくる）
    if (inMatch && matchPeer) {
      if (!players[matchPeer]) startGrace(); else stopGrace();
    }
    if (pid && pid !== peer && !inMatch) log('');   // 新しい相手が来たら、前の「相手が退出しました」は消す
    if (peer && !pid && !inMatch && room) log('相手が退出しました');
    peer = pid;
    if (pid) peerSeen = true;
    if (!room) { $('netHost').style.display = 'none'; $('netSumBox').style.display = 'none'; $('netStart').style.display = 'none'; return; }
    if (host !== wasHost) { if (host) buildOpts(); pushMe(); }
    $('netHost').style.display = host ? '' : 'none';
    $('netStart').style.display = host ? '' : 'none';
    const sameRev = !pid || !players[pid].rev || players[pid].rev === rev();
    $('netStart').disabled = !(host && pid && sameRev);
    if (host) showSum(a ? a.setup().lines : [], 'この設定で遊びます');
    else if (ids[0] && players[ids[0]] && players[ids[0]].sum) showSum(players[ids[0]].sum, '相手が決めた設定');
    else showSum([], '');
    if (!connected) { status('通信が切れています。つなぎ直しています…'); return; }
    if (!pid) { status('入りました。相手を待っています…'); $('netPeer').textContent = ''; return; }
    status('つながった！');
    const pn = players[pid].name || '相手';
    $('netPeer').textContent = (ids.length > 2 ? `部屋に${ids.length}人います（遊べるのは先に入った2人です）・` : '') + `相手：${pn}`;
    if (!sameRev) { log('相手とゲームの版がちがいます。両方のページを読みこみ直してください'); return; }
    if (host) log(peerSeen && !startedOnce ? '設定を決めて「はじめる」を押してください' : '「はじめる」で次の試合です');
    else if (ids.indexOf(me) > 1) log('この部屋はもう2人がそろっています');
    else log('相手が「はじめる」を押すのを待っています');
  }

  // ---------- 通信切れ ----------
  let banner = null;
  function setBanner(t) {
    if (!banner) { banner = document.createElement('div'); banner.id = 'netBanner'; document.body.appendChild(banner); }
    banner.textContent = t || ''; banner.style.display = t ? 'block' : 'none';
  }
  function startGrace() {
    if (graceT) return;
    graceLeft = GRACE_S;
    setBanner(`相手の通信が切れています。もどるのを待っています…（あと${graceLeft}秒）`);
    graceT = setInterval(() => {
      graceLeft--;
      if (graceLeft > 0) { setBanner(`相手の通信が切れています。もどるのを待っています…（あと${graceLeft}秒）`); return; }
      stopGrace();
      const a = App(); if (a && a.inMatch) a.peerGone('相手との通信が切れたままになりました');
      match = null; matchPeer = null;
    }, 1000);
  }
  function stopGrace() { if (graceT) { clearInterval(graceT); graceT = null; } setBanner(connected ? '' : '通信が切れています。つなぎ直しています…'); }

  // ---------- 合図を読む ----------
  function onEvent(snap) {
    const key = snap.key;
    if (key) { if (seenEv.has(key)) return; seenEv.add(key); }
    const ev = snap.val() || {};
    const cutoff = myAt ? myAt - 1000 : nowS() - 15000;
    if (!ev.at || ev.at < cutoff) return;   // 入る前の合図は読まない
    const a = App(); if (!a) return;
    if (ev.type === 'start') {
      if (!Array.isArray(ev.p) || !Array.isArray(ev.names) || typeof ev.id !== 'string') return;
      const idx = ev.p.indexOf(me);
      if (idx < 0) { log('ほかの2人が対戦を始めました'); return; }
      if (ev.p[0] !== ev.from) return;
      match = ev.id; matchPeer = ev.p[1 - idx]; startedOnce = true;
      for (const k of Array.from(seenEv)) if (k.startsWith('a_') && !k.startsWith('a_' + match + '_')) seenEv.delete(k);
      stopGrace(); log('');
      hidePanel();
      a.start({ cfg: ev.cfg, names: ev.names.map((n, i) => String(n || (i ? 'プレイヤー2' : 'プレイヤー1')).slice(0, 12)), me: idx, match, write });
      return;
    }
    if (ev.from === me) return;
    if (ev.type === 'act') { if (ev.m === match && ev.from === matchPeer) a.remote(ev); return; }
    if (ev.type === 'leave' && ev.from === matchPeer && (ev.m === match || !ev.m)) { a.peerGone('相手が退出しました'); stopGrace(); return; }
    if (ev.type === 'abort' && ev.m === match && ev.from === matchPeer) { a.peerGone('相手の画面で、盤面のずれが見つかりました'); }
  }
  // 手を1つ書く。'ok'＝書けた / 'taken'＝その手番はもう書かれていた / 'error'＝書けなかった
  function write(o) {
    if (!fb || !room || !match) return Promise.resolve('error');
    const id = `a_${match}_${String(o.n).padStart(5, '0')}`;
    // 自分の手は書けたら自分で当てはめる（届いても from が自分なので読まない）。
    // ここで「読んだ」印をつけてはいけない：同じ番号に相手の代わりの時間切れが先に書かれていたら、それを読む必要がある
    return fb.D.set(R('events/' + id), { type: 'act', from: me, at: fb.D.serverTimestamp(), m: match, n: o.n, r: o.r, h0: o.h0, a: o.a })
      .then(() => 'ok', (e) => (/PERMISSION|permission/.test(why(e)) ? 'taken' : 'error'));
  }

  // ---------- 入る・出る ----------
  async function leave(inJoin) {
    joinGen++; if (!inJoin) joining = false;
    stopGrace(); clearTimeout(pushT);
    if (fb && room && me && match) { try { await send({ type: 'leave', m: match }); } catch (e) { /* noop */ } }
    seenEv.clear();
    offs.forEach((f) => { try { f(); } catch (e) { /* noop */ } }); offs = [];
    if (fb && room && me) { try { await fb.D.onDisconnect(R(`players/${me}`)).cancel(); } catch (e) { /* noop */ } try { await fb.D.remove(R(`players/${me}`)); } catch (e) { /* noop */ } }
    room = null; match = null; matchPeer = null; peer = null; players = {}; host = false; peerSeen = false; myAt = null; startedOnce = false; connected = true; wasConnected = false;
    setBanner('');
  }
  async function resetAll() {
    const p = leave();   // 表示はすぐまっさらにして、部屋から抜けるのはそのあと
    if (panel) freshView();
    await p;
  }
  async function join() {
    const word = $('netWord').value;
    if (word !== word.trim()) $('netWord').value = word.trim();
    if (!word.trim()) { status('あいことばを入れてください'); return; }
    if (joining) return;   // つないでいる途中にもう一度押されても無視
    joining = true;
    const a = App(); if (a) a.setOpt('name', $('netName').value.trim());
    try { if (!panel._composing() && document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) { /* noop */ }
    const gen = joinGen + 1;
    await leave(true);
    if (gen !== joinGen) return;
    status('つないでいます…'); log('');
    try {
      const { auth, A, db, D } = await load();
      if (!auth.currentUser) await A.signInAnonymously(auth);
      if (gen !== joinGen) return;
      me = auth.currentUser.uid;
      const r = await roomName(word);
      if (gen !== joinGen) return;
      room = r;
      offs.push(D.onValue(D.ref(db, '.info/serverTimeOffset'), (s) => { offset = +s.val() || 0; }));
      const myRef = R(`players/${me}`);
      await D.onDisconnect(myRef).remove();
      if (gen !== joinGen) return;
      await D.set(myRef, Object.assign(myInfo(), { at: D.serverTimestamp() }));
      if (gen !== joinGen) { D.remove(myRef).catch(() => {}); return; }   // 入ったとたんに「もどる」：すぐ抜ける
      status('入りました。相手を待っています…');
      // 通信が切れて戻ったら、部屋にいる印を書き直す（入った時刻はそのまま）
      offs.push(D.onValue(D.ref(db, '.info/connected'), (s) => {
        const on = !!s.val();
        if (on && wasConnected && !connected && room && me) {
          D.onDisconnect(myRef).remove().then(() => D.set(myRef, Object.assign(myInfo(), { at: myAt || D.serverTimestamp() }))).catch(() => {});
        }
        if (on) wasConnected = true;
        connected = on || !wasConnected;
        setBanner(connected ? (graceT ? banner && banner.textContent : '') : '通信が切れています。つなぎ直しています…');
        refresh();
      }));
      let listening = false;
      offs.push(D.onValue(R('players'), (snap) => {
        if (gen !== joinGen) return;
        players = snap.val() || {};
        if (players[me] && players[me].at && !myAt) myAt = players[me].at;
        if (!listening && myAt) {
          listening = true;
          const q = D.query ? D.query(R('events'), D.orderByChild('at'), D.startAt(myAt - 1000)) : R('events');
          offs.push(D.onChildAdded(q, onEvent, (e) => log('合図を読めませんでした：' + why(e))));
        }
        refresh();
      }, (e) => status('読めませんでした：' + why(e))));
    } catch (e) { if (gen === joinGen) status('つなげませんでした：' + why(e)); }
    finally { if (gen === joinGen) joining = false; }
  }
  function start() {
    const a = App();
    if (!host || !peer || !a || $('netStart').disabled) return;
    const s = a.setup();
    const cfg = Object.assign({}, s.cfg, { seed: (Math.random() * 4294967296) >>> 0 });
    const mine = ($('netName').value.trim() || 'プレイヤー1').slice(0, 12);
    let theirs = ((players[peer] && players[peer].name) || 'プレイヤー2').slice(0, 12);
    if (theirs === mine) theirs = (theirs.slice(0, 10) + '２');
    $('netStart').disabled = true;
    send({ type: 'start', id: Math.random().toString(36).slice(2, 10), cfg, names: [mine, theirs], p: [me, peer], rev: rev() });
  }

  window.UraNet = {
    available: () => (cfgOk() && wantOnline()) || !!window.__NET_MOCK__,
    open: () => { build(); if (!room && !joining) freshView(); showPanel(); },
    again: () => { match = null; matchPeer = null; stopGrace(); showPanel(); if (host) buildOpts(); refresh(); },
    leave: () => { hidePanel(); resetAll(); },
    abort: (w) => { if (match) send({ type: 'abort', m: match, why: String(w || '').slice(0, 60) }); },
    get state() { return { room: !!room, me, host, peer, match, connected, players: Object.keys(players).length }; },
  };
})();
