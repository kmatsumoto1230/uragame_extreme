/* 絵柄（すべてコードで描いたオリジナルの SVG / 絵文字） */
(function (root) {
  'use strict';
  const S = (inner, defs) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${defs ? '<defs>' + defs + '</defs>' : ''}${inner}</svg>`;
  const rg = (id, c1, c2, cx, cy) => `<radialGradient id="${id}" cx="${cx || 35}%" cy="${cy || 30}%" r="75%"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient>`;
  const lg = (id, stops, x2, y2) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2 == null ? 0 : x2}" y2="${y2 == null ? 1 : y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const SEVEN = 'M20 16 H82 V30 C66 46 56 64 52 88 H31 C35 64 46 46 60 31 H20 Z';
  const spark = (x, y, r, c) => `<path d="M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z" fill="${c || '#fff'}"/>`;

  // ---- スロット ----
  const slot = [
    // さくらんぼ
    S(`<path d="M52 16 C47 34 38 46 33 58" stroke="#2e7d32" stroke-width="5" fill="none" stroke-linecap="round"/>
       <path d="M52 16 C58 34 64 48 68 60" stroke="#2e7d32" stroke-width="5" fill="none" stroke-linecap="round"/>
       <path d="M52 17 C62 6 80 8 86 16 C74 24 60 24 52 17 Z" fill="#43a047"/>
       <circle cx="31" cy="69" r="18" fill="url(#gCh)" stroke="#7f0000" stroke-width="2"/>
       <circle cx="69" cy="71" r="18" fill="url(#gCh)" stroke="#7f0000" stroke-width="2"/>
       <ellipse cx="25" cy="62" rx="5" ry="3.5" fill="#fff" opacity=".8"/><ellipse cx="63" cy="64" rx="5" ry="3.5" fill="#fff" opacity=".8"/>`,
      rg('gCh', '#ff6f61', '#c00000')),
    // プルーン
    S(`<ellipse cx="50" cy="58" rx="31" ry="32" fill="url(#gPl)" stroke="#311b92" stroke-width="2"/>
       <path d="M50 27 Q43 58 50 89" stroke="#311b92" stroke-width="3" fill="none" opacity=".35"/>
       <ellipse cx="38" cy="45" rx="8" ry="5" fill="#fff" opacity=".55" transform="rotate(-30 38 45)"/>
       <path d="M50 27 L52 14" stroke="#5d4037" stroke-width="4" stroke-linecap="round"/>
       <path d="M52 18 C60 8 76 10 80 16 C70 22 60 22 52 18 Z" fill="#558b2f"/>`,
      rg('gPl', '#b388ff', '#4a148c')),
    // ベル
    S(`<path d="M50 12 c-5 0-7 3-7 7 c-15 4-23 17-23 33 c0 13-4 19-11 25 h82 c-7-6-11-12-11-25 c0-16-8-29-23-33 c0-4-2-7-7-7z" fill="url(#gBe)" stroke="#8d6e00" stroke-width="2.5"/>
       <rect x="13" y="73" width="74" height="7" rx="3" fill="#ffb300" stroke="#8d6e00" stroke-width="2"/>
       <circle cx="50" cy="86" r="8" fill="#ffca28" stroke="#8d6e00" stroke-width="2.5"/>
       <path d="M34 32 C30 42 30 52 31 62" stroke="#fff" stroke-width="5" fill="none" opacity=".6" stroke-linecap="round"/>`,
      lg('gBe', [[0, '#fff59d'], [0.5, '#ffd54f'], [1, '#ffa000']], 1, 0)),
    // カエル
    S(`<ellipse cx="50" cy="64" rx="38" ry="27" fill="url(#gFr)" stroke="#1b5e20" stroke-width="2.5"/>
       <circle cx="30" cy="38" r="15" fill="url(#gFr)" stroke="#1b5e20" stroke-width="2.5"/>
       <circle cx="70" cy="38" r="15" fill="url(#gFr)" stroke="#1b5e20" stroke-width="2.5"/>
       <circle cx="30" cy="37" r="9" fill="#fff"/><circle cx="70" cy="37" r="9" fill="#fff"/>
       <circle cx="32" cy="38" r="5" fill="#111"/><circle cx="68" cy="38" r="5" fill="#111"/>
       <circle cx="33.5" cy="36" r="1.6" fill="#fff"/><circle cx="69.5" cy="36" r="1.6" fill="#fff"/>
       <path d="M28 66 Q50 82 72 66" stroke="#1b5e20" stroke-width="3.5" fill="none" stroke-linecap="round"/>
       <ellipse cx="22" cy="64" rx="6" ry="4" fill="#ff8a80" opacity=".7"/><ellipse cx="78" cy="64" rx="6" ry="4" fill="#ff8a80" opacity=".7"/>`,
      rg('gFr', '#b9f6ca', '#2e7d32')),
    // 赤い7
    S(`<path d="${SEVEN}" fill="url(#gS7)" stroke="#5d0000" stroke-width="4" stroke-linejoin="round"/>
       <path d="M26 21 H76" stroke="#fff" stroke-width="3" opacity=".55" stroke-linecap="round"/>`,
      lg('gS7', [[0, '#ff5252'], [1, '#b71c1c']])),
    // スイカ
    S(`<path d="M8 36 A42 42 0 0 0 92 36 Z" fill="#2e7d32"/>
       <path d="M15 36 A35 35 0 0 0 85 36 Z" fill="#e8f5e9"/>
       <path d="M19 36 A31 31 0 0 0 81 36 Z" fill="url(#gWm)"/>
       <g fill="#212121"><ellipse cx="35" cy="46" rx="2.5" ry="4"/><ellipse cx="50" cy="52" rx="2.5" ry="4"/><ellipse cx="65" cy="46" rx="2.5" ry="4"/><ellipse cx="42" cy="58" rx="2.5" ry="4"/><ellipse cx="58" cy="58" rx="2.5" ry="4"/></g>`,
      rg('gWm', '#ff8a80', '#e53935', 50, 10)),
    // レモン
    S(`<path d="M12 52 C14 40 22 26 50 24 C78 26 86 40 88 52 C86 64 78 78 50 80 C22 78 14 64 12 52 Z" fill="url(#gLe)" stroke="#9e7c00" stroke-width="2.5"/>
       <path d="M8 52 L14 49 L14 55 Z M92 52 L86 49 L86 55 Z" fill="#c6a700"/>
       <ellipse cx="38" cy="40" rx="12" ry="5" fill="#fff" opacity=".6" transform="rotate(-15 38 40)"/>`,
      rg('gLe', '#fff9c4', '#fbc02d')),
    // BAR
    S(`<rect x="10" y="26" width="80" height="48" rx="7" fill="#212121" stroke="#000" stroke-width="2"/>
       <rect x="14" y="30" width="72" height="40" rx="4" fill="none" stroke="#fff" stroke-width="2.5"/>
       <text x="50" y="61" text-anchor="middle" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="26" fill="#fff" letter-spacing="1">BAR</text>`),
  ];

  // ---- かたち ----
  const shp = (d, c1, c2) => S(`<path d="${d}" fill="url(#g${c1.slice(1)})" stroke="rgba(0,0,0,.45)" stroke-width="3" stroke-linejoin="round"/>`, rg('g' + c1.slice(1), c1, c2));
  const shapes = [
    shp('M50 14 A36 36 0 1 0 50.01 14 Z', '#ff7a7a', '#d32f2f'),
    shp('M50 12 L90 84 H10 Z', '#64b5f6', '#1565c0'),
    shp('M16 16 H84 V84 H16 Z', '#81c784', '#2e7d32'),
    shp('M50 8 L90 50 L50 92 L10 50 Z', '#fff176', '#f9a825'),
    shp('M50 8 L61 38 L93 38 L67 57 L77 89 L50 70 L23 89 L33 57 L7 38 L39 38 Z', '#ce93d8', '#7b1fa2'),
    shp('M50 86 C20 64 8 48 12 32 C16 16 38 12 50 30 C62 12 84 16 88 32 C92 48 80 64 50 86 Z', '#f48fb1', '#c2185b'),
    shp('M30 12 H70 L90 50 L70 88 H30 L10 50 Z', '#ffb74d', '#e65100'),
    shp('M38 10 H62 V38 H90 V62 H62 V90 H38 V62 H10 V38 H38 Z', '#4dd0e1', '#00838f'),
  ];

  const txt = (ch, color, size) => S(`<text x="50" y="${size ? 50 + size * 0.36 : 76}" text-anchor="middle" font-size="${size || 72}" fill="${color}" font-family="'Hiragino Sans','Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif">${ch}</text>`);
  const pth = (d, c) => S(`<path d="${d}" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width="2" stroke-linejoin="round"/>`);
  const cards = [
    pth('M50 10 C30 35 12 45 12 60 C12 74 28 80 40 72 C38 80 34 86 28 90 H72 C66 86 62 80 60 72 C72 80 88 74 88 60 C88 45 70 35 50 10 Z', '#212121'),
    pth('M50 86 C20 64 8 48 12 32 C16 16 38 12 50 30 C62 12 84 16 88 32 C92 48 80 64 50 86 Z', '#e53935'),
    pth('M50 8 L84 50 L50 92 L16 50 Z', '#1e88e5'),
    S(`<g fill="#2e7d32"><circle cx="50" cy="30" r="17"/><circle cx="30" cy="57" r="17"/><circle cx="70" cy="57" r="17"/><path d="M45 55 L38 90 H62 L55 55 Z"/><circle cx="50" cy="52" r="10"/></g>`),
    pth('M50 8 L61 38 L93 38 L67 57 L77 89 L50 70 L23 89 L33 57 L7 38 L39 38 Z', '#f9a825'),
    pth('M70 13 A38 38 0 1 0 70 87 A44 44 0 0 1 70 13 Z', '#6a1b9a'), // 三日月（円弧の半径が弦の半分より小さいと端末ごとに形が崩れるので、どちらの弧も十分な半径にする）
    S(`<g fill="#00897b"><ellipse cx="36" cy="76" rx="15" ry="11" transform="rotate(-20 36 76)"/><rect x="45" y="14" width="7" height="62"/><path d="M52 14 C62 22 78 26 76 46 C72 36 62 32 52 32 Z"/></g>`),
    S(`<g fill="#d81b60">${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="50" cy="28" rx="13" ry="20" transform="rotate(${r} 50 52)"/>`).join('')}</g><circle cx="50" cy="52" r="11" fill="#ffd54f"/>`),
  ];
  const emo = (list) => list.map((e) => txt(e, '#000', 68));
  const fruit = emo(['🍎', '🍇', '🍊', '🍌', '🍓', '🍑', '🍈', '🍍']);
  const animal = emo(['🐱', '🐶', '🐰', '🐻', '🦊', '🐼', '🐸', '🐧']);
  const sweets = emo(['🍩', '🍰', '🍪', '🍫', '🍬', '🍮', '🧁', '🍡']);
  const space = emo(['🪐', '🌍', '🌙', '⭐', '☄️', '🚀', '🛸', '👽']);

  // ---- 特殊コマ ----
  const gold7 = S(`<path d="${SEVEN}" fill="url(#gG7)" stroke="#6d4c00" stroke-width="4" stroke-linejoin="round"/>
      <path d="M26 21 H76" stroke="#fffde7" stroke-width="3.5" opacity=".9" stroke-linecap="round"/>
      ${spark(84, 70, 10)}${spark(16, 80, 7)}${spark(86, 12, 7, '#fff8e1')}`,
    lg('gG7', [[0, '#fffde7'], [0.35, '#ffe082'], [0.6, '#ffb300'], [1, '#c77800']], 1, 1));

  // ものまねオウム：体の色を、まねした柄の色に変えられる
  const parrot = (c1, c2) => S(`<path d="M30 92 L40 66 L50 92 Z" fill="${c2}" stroke="#263238" stroke-width="2.5"/>
       <path d="M50 92 L56 70 L66 90 Z" fill="${c1}" stroke="#263238" stroke-width="2.5"/>
       <ellipse cx="50" cy="58" rx="22" ry="26" fill="${c1}" stroke="#263238" stroke-width="3"/>
       <path d="M36 52 C30 64 34 78 46 80 C40 70 40 60 44 52 Z" fill="${c2}" stroke="#263238" stroke-width="2"/>
       <circle cx="56" cy="28" r="18" fill="${c1}" stroke="#263238" stroke-width="3"/>
       <path d="M44 14 C46 4 56 2 60 10 C64 4 72 8 68 16" fill="${c2}" stroke="#263238" stroke-width="2.5"/>
       <circle cx="60" cy="25" r="6" fill="#fff" stroke="#263238" stroke-width="2"/><circle cx="62" cy="25" r="3" fill="#000"/>
       <path d="M72 26 C86 24 90 36 82 44 C80 38 76 36 72 36 Z" fill="#ffca28" stroke="#5d4037" stroke-width="2.5"/>
       <path d="M86 12 q6 -2 8 4 M84 6 q8 -4 12 4" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`);
  // ロケット（右向き）。ななめロケット・じゅうじロケットの絵と、飛んでいく演出に使う
  const rocketG = (c) => `<path d="M8 0 C8 -9 24 -12 40 0 C24 12 8 9 8 0 Z" fill="#eceff1" stroke="#263238" stroke-width="2.5"/>
       <path d="M40 0 C36 -5 30 -7 26 -7 L26 7 C30 7 36 5 40 0 Z" fill="${c}" stroke="#263238" stroke-width="2"/>
       <circle cx="20" cy="0" r="3.5" fill="#4fc3f7" stroke="#263238" stroke-width="1.5"/>
       <path d="M10 -6 L2 -12 L6 -3 Z M10 6 L2 12 L6 3 Z" fill="${c}" stroke="#263238" stroke-width="1.5"/>
       <path d="M8 -3 L-6 0 L8 3 Z" fill="#ffb300"/><path d="M8 -1.5 L-1 0 L8 1.5 Z" fill="#fff59d"/>`;
  const rocket = (c) => S(`<g transform="translate(30 50) scale(1.6)">${rocketG(c)}</g>`);
  const rockets4 = (c, diag) => S(`<circle cx="50" cy="50" r="9" fill="${c}" stroke="#263238" stroke-width="2.5"/>${[0, 90, 180, 270].map((a) => `<g transform="translate(50 50) rotate(${a + (diag ? 45 : 0)}) translate(10 0) scale(.95)">${rocketG(c)}</g>`).join('')}`);
  const special = {
    G7: gold7,
    X: rockets4('#e53935', true),
    BOOK: S(`<rect x="30" y="36" width="34" height="56" rx="8" fill="url(#gSp)" stroke="#004d40" stroke-width="3"/>
       <rect x="30" y="52" width="34" height="18" fill="#f48fb1" stroke="#004d40" stroke-width="2"/>
       <path d="M36 61 h22" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
       <path d="M36 36 C36 28 58 28 58 36 Z" fill="#b0bec5" stroke="#37474f" stroke-width="2.5"/>
       <rect x="41" y="20" width="12" height="11" rx="2" fill="#eceff1" stroke="#37474f" stroke-width="2.5"/>
       <path d="M53 24 h5" stroke="#37474f" stroke-width="3"/>
       <circle cx="68" cy="22" r="5" fill="#80deea"/><circle cx="78" cy="16" r="4" fill="#f48fb1"/><circle cx="80" cy="28" r="4.5" fill="#fff59d"/>
       <circle cx="89" cy="20" r="3" fill="#80deea"/><circle cx="90" cy="32" r="2.5" fill="#f48fb1"/><circle cx="72" cy="34" r="3" fill="#c5e1a5"/>
       <path d="M36 42 V86" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>`,
      lg('gSp', [[0, '#4dd0e1'], [1, '#00897b']], 1, 0)),
    CHEST: S(`<path d="M12 44 C12 24 88 24 88 44 Z" fill="url(#gCt)" stroke="#3e2723" stroke-width="3"/>
       <rect x="12" y="44" width="76" height="40" rx="3" fill="url(#gCt)" stroke="#3e2723" stroke-width="3"/>
       <rect x="12" y="44" width="76" height="7" fill="#ffca28" stroke="#3e2723" stroke-width="2"/>
       <rect x="44" y="40" width="12" height="20" rx="2" fill="#ffca28" stroke="#3e2723" stroke-width="2"/><circle cx="50" cy="52" r="2.5" fill="#3e2723"/>
       <path d="M24 30 V84 M76 30 V84" stroke="#ffb300" stroke-width="4"/>`,
      lg('gCt', [[0, '#a1887f'], [1, '#5d4037']])),
    CHEST_OPEN: S(`<path d="M12 40 L22 14 H78 L88 40 Z" fill="#6d4c41" stroke="#3e2723" stroke-width="3"/>
       <ellipse cx="50" cy="44" rx="34" ry="8" fill="#fff59d"/>
       <rect x="12" y="44" width="76" height="40" rx="3" fill="#795548" stroke="#3e2723" stroke-width="3"/>
       <rect x="12" y="44" width="76" height="7" fill="#ffca28" stroke="#3e2723" stroke-width="2"/>
       ${spark(30, 30, 9, '#fffde7')}${spark(70, 26, 7, '#fffde7')}${spark(50, 18, 11, '#fff59d')}`),
    BOMB: S(`<circle cx="45" cy="58" r="30" fill="url(#gBm)" stroke="#000" stroke-width="2"/>
       <rect x="54" y="22" width="16" height="14" rx="3" transform="rotate(40 62 29)" fill="#616161" stroke="#000" stroke-width="2"/>
       <path d="M66 22 C72 12 80 12 84 18" stroke="#8d6e63" stroke-width="4" fill="none"/>
       ${spark(86, 14, 11, '#ffeb3b')}${spark(86, 14, 5, '#ff5722')}
       <ellipse cx="34" cy="46" rx="8" ry="5" fill="#fff" opacity=".35" transform="rotate(-35 34 46)"/>`,
      rg('gBm', '#757575', '#111')),
    ROOK: rockets4('#1e88e5', false),
    RAINBOW: S(`${['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'].map((c, i) => `<path d="M${10 + i * 6} 78 A${40 - i * 6} ${40 - i * 6} 0 0 1 ${90 - i * 6} 78" stroke="${c}" stroke-width="6.5" fill="none"/>`).join('')}
       <ellipse cx="18" cy="80" rx="14" ry="8" fill="#fff" stroke="#b0bec5" stroke-width="2"/><ellipse cx="82" cy="80" rx="14" ry="8" fill="#fff" stroke="#b0bec5" stroke-width="2"/>`),
    HOURGLASS: S(`<rect x="20" y="8" width="60" height="9" rx="3" fill="#8d6e63" stroke="#3e2723" stroke-width="2"/><rect x="20" y="83" width="60" height="9" rx="3" fill="#8d6e63" stroke="#3e2723" stroke-width="2"/>
       <path d="M28 17 H72 C72 36 56 44 54 50 C56 56 72 64 72 83 H28 C28 64 44 56 46 50 C44 44 28 36 28 17 Z" fill="#e3f2fd" stroke="#455a64" stroke-width="3"/>
       <path d="M36 28 H64 C60 38 52 44 50 48 C48 44 40 38 36 28 Z" fill="#ffca28"/><path d="M34 80 C38 70 46 66 50 64 C54 66 62 70 66 80 Z" fill="#ffca28"/><path d="M50 48 V64" stroke="#ffca28" stroke-width="2.5"/>`),
    SKULL: S(`<path d="M50 10 C26 10 14 28 14 46 C14 58 20 66 28 70 V84 C28 88 32 90 36 90 H64 C68 90 72 88 72 84 V70 C80 66 86 58 86 46 C86 28 74 10 50 10 Z" fill="#f5f5f5" stroke="#212121" stroke-width="3"/>
       <ellipse cx="35" cy="48" rx="10" ry="11" fill="#212121"/><ellipse cx="65" cy="48" rx="10" ry="11" fill="#212121"/>
       <path d="M50 58 L44 70 H56 Z" fill="#212121"/><path d="M40 78 V90 M50 78 V90 M60 78 V90" stroke="#212121" stroke-width="3"/>
       <circle cx="37" cy="45" r="2.5" fill="#e53935"/><circle cx="67" cy="45" r="2.5" fill="#e53935"/>`),
    MAGNET: S(`<path d="M18 14 H40 V54 C40 62 44 66 50 66 C56 66 60 62 60 54 V14 H82 V54 C82 74 68 88 50 88 C32 88 18 74 18 54 Z" fill="url(#gMg)" stroke="#5d0000" stroke-width="3"/>
       <rect x="18" y="14" width="22" height="16" fill="#cfd8dc" stroke="#37474f" stroke-width="3"/><rect x="60" y="14" width="22" height="16" fill="#cfd8dc" stroke="#37474f" stroke-width="3"/>
       <path d="M8 8 l6 6 M92 8 l-6 6 M50 2 v8" stroke="#ffeb3b" stroke-width="3" stroke-linecap="round"/>`,
      lg('gMg', [[0, '#ff5252'], [1, '#b71c1c']], 1, 0)),
    COPY: parrot('#43a047', '#e53935'),
    BIGBOMB: S(`<circle cx="46" cy="58" r="36" fill="url(#gBB)" stroke="#000" stroke-width="2.5"/>
       <rect x="58" y="14" width="20" height="16" rx="3" transform="rotate(40 68 22)" fill="#616161" stroke="#000" stroke-width="2"/>
       <path d="M72 14 C78 4 88 4 92 10" stroke="#8d6e63" stroke-width="4" fill="none"/>
       ${spark(92, 8, 10, '#ffeb3b')}${spark(92, 8, 5, '#ff5722')}
       <text x="46" y="70" text-anchor="middle" font-size="30" font-weight="900" fill="#ffeb3b" stroke="#b71c1c" stroke-width="2" font-family="Arial Black,Arial">5×5</text>
       <ellipse cx="30" cy="40" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-35 30 40)"/>`,
      rg('gBB', '#e57373', '#4a0000')),
    KOZUCHI: S(`<defs><linearGradient id="gKz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff59d"/><stop offset="1" stop-color="#ffa000"/></linearGradient></defs><rect x="46" y="44" width="10" height="48" rx="4" fill="#8d6e63" stroke="#4e342e" stroke-width="3" transform="rotate(-30 51 68)"/><g transform="rotate(-30 50 36)"><rect x="18" y="20" width="64" height="34" rx="14" fill="url(#gKz)" stroke="#a1700b" stroke-width="4"/><path d="M30 22 V52 M70 22 V52" stroke="#a1700b" stroke-width="3"/><circle cx="50" cy="37" r="7" fill="#e53935"/></g><ellipse cx="78" cy="80" rx="9" ry="6" fill="#ffd54f" stroke="#a1700b" stroke-width="2"/><ellipse cx="22" cy="84" rx="7" ry="5" fill="#ffd54f" stroke="#a1700b" stroke-width="2"/>`),
    SNAKE: S(`<path d="M14 80 C14 62 40 62 40 72 C40 84 64 86 64 70 C64 56 40 54 42 40 C44 26 70 24 76 34" stroke="url(#gSn)" stroke-width="14" fill="none" stroke-linecap="round"/>
       <ellipse cx="80" cy="34" rx="13" ry="10" fill="#7cb342" stroke="#33691e" stroke-width="2.5"/>
       <circle cx="83" cy="30" r="3" fill="#fff"/><circle cx="84" cy="30" r="1.6" fill="#000"/>
       <path d="M92 36 l7 -2 M92 36 l7 3" stroke="#e53935" stroke-width="2.5" stroke-linecap="round"/>
       <path d="M22 70 l4 4 M50 78 l4 -4 M54 54 l-4 -4 M50 32 l4 4" stroke="#c5e1a5" stroke-width="3" stroke-linecap="round"/>`,
      lg('gSn', [[0, '#9ccc65'], [1, '#33691e']], 1, 1)),
    GHOST: S(`<path d="M22 86 V44 C22 24 36 12 50 12 C64 12 78 24 78 44 V86 L70 78 L62 88 L54 78 L46 88 L38 78 L30 88 Z" fill="#f5f5f5" stroke="#5e35b1" stroke-width="3"/>
       <ellipse cx="40" cy="42" rx="6" ry="8" fill="#311b92"/><ellipse cx="60" cy="42" rx="6" ry="8" fill="#311b92"/>
       <circle cx="42" cy="39" r="2" fill="#fff"/><circle cx="62" cy="39" r="2" fill="#fff"/>
       <path d="M40 60 C46 66 54 66 60 60" stroke="#311b92" stroke-width="3" fill="#ef9a9a"/>
       <path d="M54 62 C56 70 62 70 62 64" fill="#e57373" stroke="#311b92" stroke-width="2"/>
       <ellipse cx="32" cy="54" rx="5" ry="3" fill="#f8bbd0" opacity=".8"/><ellipse cx="68" cy="54" rx="5" ry="3" fill="#f8bbd0" opacity=".8"/>
       <path d="M84 18 q6 4 2 10 M90 30 q5 3 1 8" stroke="#b39ddb" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
    NAMAZU: S(`<path d="M80 52 L96 38 L94 66 Z" fill="#6d4c41" stroke="#3e2723" stroke-width="2.5"/>
       <path d="M12 54 C12 36 34 28 54 30 C72 32 84 42 84 54 C84 66 72 76 54 78 C34 80 12 72 12 54 Z" fill="url(#gNz)" stroke="#3e2723" stroke-width="3"/>
       <path d="M40 30 C46 20 60 20 66 32" fill="#8d6e63" stroke="#3e2723" stroke-width="2.5"/>
       <path d="M30 70 C44 76 64 76 76 66" stroke="#d7ccc8" stroke-width="3" fill="none" opacity=".7"/>
       <circle cx="30" cy="48" r="5" fill="#fff" stroke="#3e2723" stroke-width="2"/><circle cx="29" cy="48" r="2.5" fill="#000"/>
       <path d="M14 58 C18 62 24 62 28 58" stroke="#3e2723" stroke-width="2.5" fill="none"/>
       <path d="M16 56 C8 58 4 66 6 74 M18 60 C14 68 16 76 22 80" stroke="#3e2723" stroke-width="2.5" fill="none" stroke-linecap="round"/>
       <path d="M4 20 l6 4 M2 32 l7 1 M14 10 l3 7" stroke="#ffeb3b" stroke-width="3" stroke-linecap="round"/>`,
      lg('gNz', [[0, '#a1887f'], [1, '#5d4037']])),
    FUJIN: S(`<path d="M44 82 C26 84 14 72 18 58 C8 54 8 38 20 34 C20 18 40 12 50 22 C58 10 80 14 82 30 C94 34 94 52 84 58 C88 74 72 86 58 80 C54 86 48 86 44 82 Z" fill="url(#gFj)" stroke="#2e7d32" stroke-width="3"/>
       <path d="M34 34 C38 30 44 30 46 34 M58 34 C62 30 68 30 70 34" stroke="#1b5e20" stroke-width="3" fill="none" stroke-linecap="round"/>
       <circle cx="40" cy="42" r="4" fill="#1b5e20"/><circle cx="64" cy="42" r="4" fill="#1b5e20"/>
       <ellipse cx="30" cy="58" rx="9" ry="8" fill="#c5e1a5" stroke="#2e7d32" stroke-width="2"/><ellipse cx="74" cy="58" rx="9" ry="8" fill="#c5e1a5" stroke="#2e7d32" stroke-width="2"/>
       <circle cx="52" cy="60" r="5" fill="#1b5e20"/>
       <path d="M44 60 C30 56 18 60 4 58 M44 64 C30 66 16 72 2 70 M44 56 C32 48 20 46 8 44" stroke="#e0f7fa" stroke-width="4" fill="none" stroke-linecap="round"/>
       <path d="M10 40 c-6 0 -6 -8 0 -8" stroke="#e0f7fa" stroke-width="3" fill="none"/>`,
      lg('gFj', [[0, '#aed581'], [1, '#558b2f']])),
    METEOR: S(`<path d="M4 6 C30 18 50 30 74 44 L52 82 C36 58 20 34 4 6 Z" fill="url(#gMf)"/>
       <path d="M14 14 C34 28 48 38 66 52 L56 70 C42 52 28 34 14 14 Z" fill="#fff59d" opacity=".85"/>
       <circle cx="64" cy="66" r="29" fill="#ff7043" opacity=".45"/>
       <circle cx="64" cy="66" r="24" fill="url(#gMt)" stroke="#3e2723" stroke-width="3"/>
       <circle cx="56" cy="60" r="4.5" fill="#4e342e"/><circle cx="72" cy="74" r="5.5" fill="#4e342e"/><circle cx="73" cy="58" r="3" fill="#4e342e"/>`,
      lg('gMf', [[0, '#ffeb3b'], [0.5, '#ff9800'], [1, '#e53935']], 1, 1) + rg('gMt', '#a1887f', '#3e2723')),
  };

  const item = {
    AGAIN: S(`<g stroke="#0d47a1" stroke-width="3" stroke-linejoin="round"><g fill="#42a5f5"><path d="M20 80 V42 Q20 24 34 24 Q48 24 48 42 V54 L55 46 Q62 42 64 50 L52 68 V80 Z"/></g><rect x="18" y="76" width="32" height="12" rx="3" fill="#fff"/></g><g stroke="#880e4f" stroke-width="3" stroke-linejoin="round" transform="translate(106 0) scale(-1 1)"><g fill="#f06292"><path d="M20 80 V42 Q20 24 34 24 Q48 24 48 42 V54 L55 46 Q62 42 64 50 L52 68 V80 Z"/></g><rect x="18" y="76" width="32" height="12" rx="3" fill="#fff"/></g>`), // ふたごのてぶくろ
    LUCKY7: S(`<defs><linearGradient id="gTp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff59d"/><stop offset="1" stop-color="#f9a825"/></linearGradient></defs><g stroke="#a1700b" stroke-width="3" stroke-linejoin="round" fill="url(#gTp)"><rect x="16" y="44" width="50" height="12" rx="5"/><path d="M60 46 L90 22 Q94 50 90 78 L60 54 Z"/><rect x="30" y="32" width="6" height="14" rx="2"/><rect x="40" y="32" width="6" height="14" rx="2"/><rect x="50" y="32" width="6" height="14" rx="2"/><circle cx="12" cy="50" r="6"/></g><text x="80" y="58" text-anchor="middle" font-size="20" font-weight="900" fill="#d50000" font-family="Arial Black, Arial, sans-serif">7</text><path d="M18 22 l3 -8 M10 30 l-6 -4 M26 18 l1 -8" stroke="#ffca28" stroke-width="3" stroke-linecap="round"/>`), // 7つのきんのラッパ
    DOUBLE: S(`<path d="M36 54 h28 v24 q0 12 -14 12 q-14 0 -14 -12 z" fill="#fff3e0" stroke="#8d6e63" stroke-width="3"/><path d="M10 56 Q10 12 50 12 Q90 12 90 56 Z" fill="#e53935" stroke="#8e0000" stroke-width="3" stroke-linejoin="round"/><circle cx="32" cy="34" r="7" fill="#fff"/><circle cx="58" cy="26" r="6" fill="#fff"/><circle cx="72" cy="44" r="5" fill="#fff"/><circle cx="46" cy="66" r="2.5" fill="#4e342e"/><circle cx="56" cy="66" r="2.5" fill="#4e342e"/><text x="84" y="94" text-anchor="middle" font-size="22" font-weight="900" fill="#ffd54f" stroke="#5d4037" stroke-width="1.5" font-family="Arial Black, Arial, sans-serif">×2</text>`), // ばいばいキノコ
    GPEEK: S(`<circle cx="42" cy="42" r="26" fill="#fff8e1" stroke="#f9a825" stroke-width="8"/><text x="42" y="56" text-anchor="middle" font-size="38" font-weight="900" fill="#e53935" font-family="Arial Black, Arial, sans-serif">7</text><path d="M61 61 L86 86" stroke="#c49000" stroke-width="12" stroke-linecap="round"/><path d="M28 30 A16 16 0 0 1 40 22" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M80 12 L83 20 L91 23 L83 26 L80 34 L77 26 L69 23 L77 20 Z" fill="#ffd54f"/>`),
    PEEK: S(`<circle cx="42" cy="42" r="26" fill="#e1f5fe" stroke="#37474f" stroke-width="7"/><path d="M61 61 L86 86" stroke="#6d4c41" stroke-width="12" stroke-linecap="round"/><path d="M30 34 A14 14 0 0 1 44 24" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>`),
    SWAP: S(`<ellipse cx="44" cy="82" rx="34" ry="8" fill="#212121"/><path d="M22 80 L26 34 H62 L66 80 Z" fill="#263238" stroke="#000" stroke-width="2.5"/><rect x="25" y="62" width="38" height="8" fill="#e53935"/><path d="M70 14 L54 40" stroke="#212121" stroke-width="6" stroke-linecap="round"/><path d="M70 14 L66 21" stroke="#fff" stroke-width="6" stroke-linecap="round"/>${spark(80, 16, 9, '#ffd54f')}${spark(88, 34, 6, '#fff59d')}<path d="M10 30 q8 -10 16 0" stroke="#ef6c00" stroke-width="3" fill="none"/><path d="M24 30 l3 -5 l-6 1 Z" fill="#ef6c00"/>`),
    BOMB: S(`<circle cx="42" cy="60" r="28" fill="#37474f" stroke="#000" stroke-width="3"/><rect x="50" y="26" width="14" height="12" rx="2" transform="rotate(40 57 32)" fill="#90a4ae" stroke="#000" stroke-width="2"/><path d="M61 26 C66 16 74 16 78 22" stroke="#8d6e63" stroke-width="4" fill="none"/>${spark(80, 18, 10, '#ffeb3b')}<path d="M74 70 h18 M84 60 l8 10 l-8 10" stroke="#ef6c00" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="32" cy="50" rx="7" ry="4" fill="#fff" opacity=".4" transform="rotate(-35 32 50)"/>`),
    STEAL: S(`<path d="M62 80 C82 82 88 66 80 56" stroke="#424242" stroke-width="7" fill="none" stroke-linecap="round"/><ellipse cx="46" cy="68" rx="24" ry="20" fill="#616161" stroke="#212121" stroke-width="2.5"/><path d="M24 40 L22 14 L38 28 Z M68 40 L70 14 L54 28 Z" fill="#616161" stroke="#212121" stroke-width="2.5"/><ellipse cx="46" cy="42" rx="24" ry="19" fill="#757575" stroke="#212121" stroke-width="2.5"/><rect x="22" y="34" width="48" height="10" rx="4" fill="#212121"/><circle cx="36" cy="39" r="3.5" fill="#fff"/><circle cx="56" cy="39" r="3.5" fill="#fff"/><path d="M42 50 L46 53 L50 50" stroke="#212121" stroke-width="2" fill="#f48fb1"/><path d="M30 52 h-12 M30 55 l-11 4 M62 52 h12 M62 55 l11 4" stroke="#212121" stroke-width="1.5"/><path d="M78 70 C78 60 92 60 92 70 C92 82 78 82 78 70 Z" fill="#a1887f" stroke="#3e2723" stroke-width="2"/><text x="85" y="76" text-anchor="middle" font-size="11" font-weight="900" fill="#ffd54f" font-family="Arial Black,Arial">?</text>`),
  };

  const SETS = {
    slot: { name: 'スロット', faces: slot },
    shapes: { name: 'かたち（色＋形）', faces: shapes },
    cards: { name: 'トランプ', faces: cards },
    fruit: { name: 'フルーツ（絵文字）', faces: fruit },
    animal: { name: 'どうぶつ（絵文字）', faces: animal },
    sweets: { name: 'おかし（絵文字）', faces: sweets },
    space: { name: 'うちゅう（絵文字）', faces: space },
  };
  // 柄ごとの代表色（パーティクルや光の色）
  const COLORS = {
    slot: ['#e53935', '#7e57c2', '#ffb300', '#43a047', '#d32f2f', '#66bb6a', '#fdd835', '#424242'],
    shapes: ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa', '#ec407a', '#fb8c00', '#00acc1'],
    cards: ['#424242', '#e53935', '#1e88e5', '#2e7d32', '#f9a825', '#6a1b9a', '#00897b', '#d81b60'],
  };
  function face(set, i) { const s = SETS[set] || SETS.slot; return s.faces[i % s.faces.length]; }
  function color(set, i) { const c = COLORS[set] || ['#ef5350', '#ab47bc', '#ffca28', '#66bb6a', '#42a5f5', '#ff7043', '#26c6da', '#8d6e63']; return c[i % c.length]; }

  root.Icons = { parrot, rocket, SETS, face, color, special, item, gold7 };
})(typeof window !== 'undefined' ? window : globalThis);
