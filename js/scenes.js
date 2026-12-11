/* ===== Kapibara + sceny ===== */
const HATS = {
  // mage: tall pointed hat with stars and a moon
  mage: '<g transform="translate(70,-5) rotate(6 26 34)"><path d="M2 34 Q24 26 50 34 Q44 38 26 38 Q8 38 2 34 Z" fill="#3d2a8a"/><path d="M10 33 L30 -4 Q34 -8 34 0 L42 33 Z" fill="#5b3fc4"/><path d="M30 -4 Q38 -10 44 -2" stroke="#5b3fc4" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M12 30 Q26 26 41 30" stroke="#f5c542" stroke-width="2.4" fill="none"/><path d="M24 12 l1.4 3 3.2 .3 -2.4 2.1 .8 3.1 -3 -1.7 -2.8 1.7 .7 -3.1 -2.4 -2.1 3.2 -.3z" fill="#f5c542"/><circle cx="34" cy="22" r="1.6" fill="#fff6c2"/><path d="M18 22 a3.2 3.2 0 1 0 2.6 -4.6 a2.6 2.6 0 1 1 -2.6 4.6z" fill="#fff6c2"/></g>',
  // rogue: dark green hood + a thin domino mask
  rogue: '<path d="M64 46 Q60 16 88 12 Q116 10 122 38 Q116 30 104 28 Q84 24 74 34 Q68 40 70 52 Z" fill="#2f4f3a"/><path d="M64 46 Q60 16 88 12 Q100 11 110 16 Q90 14 80 24 Q70 34 70 52 Z" fill="#23402d"/>',
  // cleric: golden halo
  cleric: '<ellipse cx="96" cy="14" rx="20" ry="5.5" fill="none" stroke="#f2c14e" stroke-width="3.2"/><ellipse cx="96" cy="14" rx="20" ry="5.5" fill="none" stroke="#fff3c4" stroke-width="1" opacity=".8"/>'
};
// klimaty KapiPasta - Django
HATS.informatyk = '<path d="M82 25 Q97 13 114 31" stroke="#2b2f36" stroke-width="4.5" fill="none" stroke-linecap="round"/>';
HATS.lekarz = '<path d="M76 34 Q94 10 113 30 L111 35 Q94 24 78 38 Z" fill="#ffffff" stroke="#b0bec5" stroke-width="1.2"/><rect x="91" y="24.9" width="6" height="2.2" fill="#e5534b"/><rect x="92.9" y="23" width="2.2" height="6" fill="#e5534b"/>';
HATS.sprzedawca = '<path d="M76 34 Q95 8 114 31 Z" fill="#e5534b"/><path d="M108 30 Q126 28 131 35 Q118 35 106 33 Z" fill="#a62a24"/><circle cx="95" cy="19" r="2.6" fill="#a62a24"/>';
const EXTRA = {
  informatyk: '<circle cx="82" cy="30" r="7.5" fill="#3574f0"/><circle cx="82" cy="30" r="3.8" fill="#2b2f36"/><path d="M80 37 Q84 60 103 60" stroke="#2b2f36" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="104" cy="60" r="3" fill="#2b2f36"/>',
  lekarz: '<path d="M82 62 Q90 82 104 76 Q113 72 111 63" stroke="#455a64" stroke-width="2.2" fill="none"/><circle cx="104" cy="78" r="3.8" fill="#90a4ae" stroke="#455a64" stroke-width="1"/>',
  sprzedawca: '<rect x="68" y="62" width="18" height="10" rx="2" fill="#fff" stroke="#e5534b" stroke-width="1.2"/><text x="70" y="69.5" font-size="5.5" font-family="Arial" font-weight="700" fill="#333">KAPI</text>',
};

// klimaty KapiPasta - Testy jednostkowe
HATS.strazak = '<path d="M74 34 Q92 4 116 30 Z" fill="#d32f2f"/><path d="M66 35 Q92 29 126 33 Q122 39 92 38 Q70 39 66 35 Z" fill="#b71c1c"/><path d="M95 9 Q98 21 96 32" stroke="#ff8a80" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="88" cy="25" r="4" fill="#ffd54f" stroke="#b8860b" stroke-width="1"/>';
HATS.fotograf = '<path d="M77 31 Q88 13 112 22 Q121 27 113 31 Q96 26 77 34 Z" fill="#37474f"/><circle cx="97" cy="15" r="2.4" fill="#37474f"/>';
HATS.nauczyciel = '<circle cx="95" cy="40" r="6.2" fill="rgba(200,230,255,.25)" stroke="#3e2723" stroke-width="1.9"/><path d="M101.2 40 L110 39" stroke="#3e2723" stroke-width="1.7"/><path d="M88.8 40 L82 36.5" stroke="#3e2723" stroke-width="1.7"/>';
EXTRA.strazak = '<rect x="64" y="58" width="10" height="17" rx="3.5" fill="#e53935"/><rect x="66.5" y="54.5" width="5" height="4.5" fill="#424242"/><path d="M72 56 q7 -3 9 4" stroke="#424242" stroke-width="1.7" fill="none"/><rect x="66" y="63" width="6" height="4" fill="#fff" opacity=".85"/>';
EXTRA.fotograf = '<path d="M84 52 Q86 66 96 69 Q106 71 110 62" stroke="#263238" stroke-width="1.6" fill="none"/><rect x="87" y="65" width="19" height="13" rx="2.5" fill="#263238"/><circle cx="96.5" cy="71.5" r="4.3" fill="#90caf9" stroke="#eceff1" stroke-width="1.3"/><rect x="101" y="63" width="4" height="3" fill="#263238"/><circle cx="103.5" cy="68" r="1" fill="#ffca28"/>';
EXTRA.nauczyciel = '<rect x="62" y="60" width="19" height="14" rx="1.6" fill="#1565c0"/><rect x="64" y="62" width="15" height="10" fill="#e3f2fd"/><path d="M71.5 62 v10" stroke="#1565c0" stroke-width="1"/><path d="M65.5 65 h4 M65.5 68 h4 M73.5 65 h4" stroke="#90a4ae" stroke-width=".8"/><text x="73.5" y="70.6" font-size="4.5" font-family="Arial" font-weight="700" fill="#e53935">6</text>';
// klimaty KapiPasta - Algorytmy
HATS.bilety = '<path d="M73 32 Q74 16 95 15 Q117 16 118 31 Z" fill="#1f3a68"/><rect x="73" y="27" width="45" height="5.5" rx="1.5" fill="#d4a017"/><path d="M102 31 Q120 29 130 36 Q115 37.5 101 34.5 Z" fill="#14284a"/><circle cx="94" cy="21.5" r="3.2" fill="#d4a017" stroke="#8a6500" stroke-width=".8"/>';
HATS.odkrywca = '<path d="M72 33 Q75 12 96 11 Q117 12 120 33 Z" fill="#cdb582"/><path d="M63 34 Q96 26.5 131 34 Q123 40 96 38 Q71 40 63 34 Z" fill="#a8915c"/><path d="M73 30.5 Q96 25.5 119 30.5" stroke="#6d5a33" stroke-width="2.6" fill="none"/><path d="M86 16 Q96 12 106 16" stroke="#e8d6a8" stroke-width="1.6" fill="none" opacity=".8"/>';
HATS.plywak = '<path d="M70 42 Q69 18 94 15.5 Q118 16 120 37 Q105 28.5 88 30.5 Q76 32.5 72 44 Z" fill="#1e88e5"/><path d="M80 23 Q92 17 106 20" stroke="#90caf9" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="87.5" y="34.5" width="15" height="10.5" rx="5.2" fill="rgba(120,220,255,.5)" stroke="#0d47a1" stroke-width="1.9"/><path d="M87.5 39.5 L72 37.5" stroke="#0d47a1" stroke-width="2.1"/>';
EXTRA.bilety = '<g transform="rotate(-10 76 67)"><rect x="63" y="60" width="25" height="12" rx="1.6" fill="#fff3c4" stroke="#c08a00" stroke-width="1"/><path d="M81 60 v12" stroke="#c08a00" stroke-width=".9" stroke-dasharray="1.6 1.2"/><text x="65" y="68.2" font-size="5.2" font-family="Arial" font-weight="700" fill="#7a4f00">KAPI</text><circle cx="84.5" cy="66" r="1.4" fill="#c08a00"/></g>';
EXTRA.odkrywca = '<path d="M84 52 Q87 63 96 65.5" stroke="#6d4c41" stroke-width="1.5" fill="none"/><circle cx="97" cy="70" r="6.2" fill="#ffe082" stroke="#8d6e63" stroke-width="1.4"/><path d="M97 65.2 L98.7 70 L97 74.8 L95.3 70 Z" fill="#e53935"/><path d="M97 70 L98.7 70 L97 74.8 Z" fill="#455a64"/>';
EXTRA.plywak = '<path d="M86 54 L94 65.5 M107 54 L99 65.5" stroke="#e53935" stroke-width="2.4"/><circle cx="96.5" cy="70" r="5.8" fill="#ffca28" stroke="#c79100" stroke-width="1.2"/><text x="94.3" y="72.4" font-size="6.2" font-weight="700" font-family="Arial" fill="#8d6e00">1</text>';
const ROGUE_MASK = '<path d="M84 37 Q96 33 112 35 Q117 36 118 40 Q113 42 108 41 Q102 45 95 44 Q88 43 84 41 Z" fill="#1d2b22"/><ellipse cx="95.5" cy="39.5" rx="4" ry="3" fill="#b98258"/>';
const CLERIC_SYMBOL = '<path d="M73 50 Q76 64 88 68 Q98 70 104 64" stroke="#e0b23a" stroke-width="1.8" fill="none" stroke-dasharray="2.2 1.3" stroke-linecap="round"/><path d="M88 68 v3" stroke="#e0b23a" stroke-width="1.4"/><circle cx="88" cy="77" r="5.6" fill="#fff8dc" stroke="#e0b23a" stroke-width="1.4"/><path d="M88 73.4 v7.2 M84.4 77 h7.2" stroke="#e0b23a" stroke-width="1.6" stroke-linecap="round"/>';
const MAGE_WAND = '<path d="M112 64 L126 50" stroke="#7a4f31" stroke-width="3" stroke-linecap="round"/><path d="M126.5 46 l1 2.2 2.4 .3 -1.8 1.6 .5 2.4 -2.1 -1.2 -2.1 1.2 .5 -2.4 -1.8 -1.6 2.4 -.3z" fill="#f5c542"/>';
const EAR = '<ellipse cx="82" cy="27" rx="6.5" ry="5.5" fill="#7a4f31"/><ellipse cx="82" cy="28" rx="3.5" ry="3" fill="#5d3a22"/>';
HATS.robot = '<path d="M95 24 V11" stroke="#546e7a" stroke-width="2.2"/><circle cx="95" cy="9.5" r="3.6" fill="#e53935" stroke="#b71c1c" stroke-width="1"/><rect x="75" y="23" width="40" height="10" rx="4" fill="#b0bec5" stroke="#546e7a" stroke-width="1.4"/><circle cx="81" cy="28" r="1.8" fill="#3ddc84"/><circle cx="87" cy="28" r="1.8" fill="#ffca28"/><rect x="94" y="26.5" width="16" height="3" rx="1.5" fill="#546e7a"/>';
HATS.mechanik = '<path d="M74 33 Q75 14 95 13 Q115 14 116 31 Z" fill="#455a64"/><path d="M104 30.5 Q122 27 132 34 Q118 36.5 102 34 Z" fill="#263238"/><rect x="88" y="19" width="14" height="7" rx="2" fill="#ffca28"/><path d="M91 22.5 h8" stroke="#455a64" stroke-width="1.6"/>';
HATS.profesor = '<path d="M80 27 L80 34 Q95 39 110 34 L110 27 Z" fill="#37474f"/><path d="M67 23 L95 12 L124 23 L95 33 Z" fill="#212121"/><circle cx="95" cy="22.5" r="1.8" fill="#ffca28"/><path d="M95 22.5 Q112 24 117 27 V36" stroke="#ffca28" stroke-width="1.6" fill="none"/><circle cx="117" cy="37.5" r="2.4" fill="#ffca28"/><circle cx="104" cy="44" r="5" fill="rgba(200,230,255,.25)" stroke="#3e2723" stroke-width="1.5"/><path d="M109 43.5 L114 43" stroke="#3e2723" stroke-width="1.3"/>';
EXTRA.robot = '<rect x="63" y="55" width="15" height="24" rx="3" fill="#263238"/><rect x="65" y="58" width="11" height="17" rx="1.5" fill="#3ddc84"/><path d="M67.5 63 q3 -3 6 0" stroke="#1b5e20" stroke-width="1.2" fill="none"/><circle cx="68.3" cy="66" r=".9" fill="#1b5e20"/><circle cx="72.7" cy="66" r=".9" fill="#1b5e20"/>';
EXTRA.mechanik = '<g transform="rotate(-35 72 66)"><rect x="69.5" y="58" width="5" height="22" rx="2" fill="#90a4ae" stroke="#546e7a" stroke-width="1"/><path d="M66 58 a6 6 0 1 1 12 0 l-3 0 l0 3.5 l-6 0 l0 -3.5 Z" fill="#90a4ae" stroke="#546e7a" stroke-width="1"/></g>';
EXTRA.profesor = '<g transform="rotate(-8 74 68)"><rect x="61" y="59" width="24" height="17" rx="1.5" fill="#6d4c41"/><rect x="63" y="61" width="20" height="13" fill="#fff8e1"/><path d="M73 61 v13" stroke="#6d4c41" stroke-width="1"/><path d="M65 64.5 h6 M65 67.5 h6 M75 64.5 h6 M75 67.5 h5" stroke="#a1887f" stroke-width=".9"/></g>';
// klimaty KapiPasta - Bazy Danych (przygody: Bibliotekarz, Recepcjonista, Skryba)
// bibliotekarz: ołówek za uchem i okulary-połówki na łańcuszku; w łapkach stos książek z zakładką
HATS.bibliotekarz = '<g transform="rotate(-28 82 20)"><rect x="66" y="17.5" width="30" height="4.6" rx="1" fill="#f9c74f" stroke="#b07d12" stroke-width=".8"/><rect x="63" y="17.5" width="4" height="4.6" rx="1.2" fill="#f28482"/><rect x="66.5" y="17.5" width="2" height="4.6" fill="#b0bec5"/><path d="M96 17.5 L101 19.8 L96 22.1 Z" fill="#f4d6a8"/><path d="M99.4 19 L101 19.8 L99.4 20.6 Z" fill="#2b2f36"/></g>'
  + '<path d="M89 41.5 Q89 46.5 94.5 46.5 Q100 46.5 100.5 41.5 Z" fill="rgba(200,230,255,.3)" stroke="#6d4c41" stroke-width="1.6" stroke-linejoin="round"/><path d="M100.5 41.5 L108 40.5" stroke="#6d4c41" stroke-width="1.5"/><path d="M89 41.5 L83 39" stroke="#6d4c41" stroke-width="1.4"/>'
  + '<path d="M83.5 39.5 Q76 52 84 61" stroke="#d4a017" stroke-width="1.1" fill="none" stroke-dasharray="1.2 1.1"/>';
EXTRA.bibliotekarz = '<g transform="rotate(-6 74 70)"><rect x="59" y="71" width="29" height="7" rx="1.2" fill="#2e7d32"/><rect x="59" y="72.6" width="29" height="1.2" fill="#a5d6a7" opacity=".7"/><rect x="61" y="64" width="26" height="7" rx="1.2" fill="#8e24aa"/><rect x="61" y="65.6" width="26" height="1.2" fill="#e1bee7" opacity=".7"/><rect x="62" y="57.5" width="23" height="6.5" rx="1.2" fill="#c62828"/><rect x="62" y="59" width="23" height="1.1" fill="#ffcdd2" opacity=".7"/><path d="M78 57.5 v9 l1.6 -1.8 1.6 1.8 v-9" fill="#f9c74f"/></g>';
// recepcjonista: czapka boya hotelowego z paskiem pod brodą, mucha; w łapkach dzwonek recepcji
HATS.recepcjonista = '<g transform="rotate(-12 95 22)"><rect x="82" y="12" width="26" height="15" rx="2.5" fill="#c62828"/><ellipse cx="95" cy="12" rx="13" ry="3.2" fill="#e53935"/><rect x="82" y="22.5" width="26" height="3.2" fill="#f2c14e"/><circle cx="95" cy="18" r="1.8" fill="#f2c14e"/><ellipse cx="95" cy="27" rx="13" ry="2.4" fill="#8e1b1b"/></g>'
  + '<path d="M84 30 Q86 50 100 60" stroke="#2b2f36" stroke-width="1.1" fill="none" opacity=".75"/>';
EXTRA.recepcjonista = '<path d="M80 60 L72 55.5 L72 64.5 Z M80 60 L88 55.5 L88 64.5 Z" fill="#c62828" stroke="#8e1b1b" stroke-width=".8" stroke-linejoin="round"/><circle cx="80" cy="60" r="2.2" fill="#8e1b1b"/>'
  + '<rect x="55" y="78" width="28" height="3.6" rx="1.4" fill="#5d4037"/><path d="M58 78 Q58 66 69 66 Q80 66 80 78 Z" fill="#f2c14e" stroke="#b8860b" stroke-width="1.1"/><path d="M62.5 72 Q64 68.5 68 68" stroke="#fff3c4" stroke-width="1.4" fill="none" stroke-linecap="round"/><rect x="67.6" y="62.6" width="2.8" height="3.6" rx=".8" fill="#b8860b"/><circle cx="69" cy="62.4" r="1.9" fill="#f2c14e" stroke="#b8860b" stroke-width=".8"/>';
// skryba: miękki średniowieczny beret; w łapkach kałamarz z gęsim piórem
HATS.skryba = '<path d="M74 31 Q70 14 92 12 Q116 10 120 24 Q121 30 113 31 Q96 27 74 31 Z" fill="#7b1f3a"/><path d="M78 26 Q86 15 102 15" stroke="#a83a5c" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M73 31.5 Q96 26 116 30.5 Q116 34.5 96 32.8 Q78 34 73 31.5 Z" fill="#5a1429"/><circle cx="94" cy="11.6" r="2" fill="#5a1429"/>';
EXTRA.skryba = '<path d="M70 66 Q61 46 47 33 Q50 45 57 53 Q51 51 49 46 Q52 57 62 60 Q57 60 55 58 Q60 65 69 67 Z" fill="#fdfdf8" stroke="#9e9e9e" stroke-width=".9" stroke-linejoin="round"/><path d="M70 67 Q60 50 48 34" stroke="#9e9e9e" stroke-width=".9" fill="none"/>'
  + '<path d="M62 69 h14 v2 q4 2 4 7 v3 h-22 v-3 q0 -5 4 -7 Z" fill="#263238" stroke="#11171a" stroke-width=".8"/><rect x="63" y="66.5" width="12" height="3" rx="1" fill="#37474f"/><path d="M61.5 75 q2 -2.5 5 -2.5" stroke="#546e7a" stroke-width="1.1" fill="none" stroke-linecap="round"/>';

function capy(o = {}) {
  const mood = o.mood || 'happy', hat = o.hat === undefined ? (window.S ? S.theme : 'robot') : o.hat;
  const eye = mood === 'happy' ? '<path d="M92 39 q3 -4 6 0" stroke="#2b1a10" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    : mood === 'sad' ? '<circle cx="95" cy="40" r="2.8" fill="#2b1a10"/><path d="M95 45 q-1 4 0 6 q1 -2 0 -6" fill="#6cc4ff"/>'
    : mood === 'wow' ? '<circle cx="95" cy="40" r="3.6" fill="#2b1a10"/><circle cx="96" cy="39" r="1.2" fill="#fff"/>'
    : '<circle cx="95" cy="40" r="2.8" fill="#2b1a10"/><circle cx="96" cy="39" r="1" fill="#fff"/>';
  const mouth = mood === 'sad' ? '<path d="M108 58 q4 -3 8 0" stroke="#5a3a24" stroke-width="1.6" fill="none"/>'
    : '<path d="M108 56 q4 4 8 0" stroke="#5a3a24" stroke-width="1.6" fill="none"/>';
  const item = o.item ? `<text x="112" y="80" font-size="20">${o.item}</text>` : '';
  return `<svg class="capy ${o.cls || ''}" viewBox="0 -14 134 114" width="${o.size || 110}" aria-hidden="true">
<ellipse cx="62" cy="93" rx="44" ry="5" fill="rgba(0,0,0,.15)"/>
<rect x="30" y="68" width="11" height="24" rx="5" fill="#8a5c3b"/><rect x="47" y="70" width="11" height="22" rx="5" fill="#7a4f31"/>
<rect x="76" y="68" width="11" height="24" rx="5" fill="#8a5c3b"/><rect x="90" y="70" width="10" height="21" rx="5" fill="#7a4f31"/>
<ellipse cx="60" cy="58" rx="45" ry="28" fill="#b98258"/><ellipse cx="55" cy="50" rx="30" ry="12" fill="#c8946a" opacity=".55"/>
${hat === 'rogue' ? '<path d="M80 40 Q58 25 32 31 Q15 36 12 56 Q11 62 13 66 Q19 58 28 55 Q50 48 78 50 Z" fill="#2f4f3a"/><path d="M30 33 Q20 40 17 56 M48 30 Q36 38 32 52" stroke="#23402d" stroke-width="2" fill="none" stroke-linecap="round"/>' : ''}
<ellipse cx="92" cy="46" rx="24" ry="20" fill="#b98258"/>
<rect x="98" y="38" width="24" height="24" rx="11" fill="#a3714b"/>

${hat === 'rogue' ? HATS.rogue + ROGUE_MASK : ''}${hat === 'rogue' ? EAR : ''}${eye}<ellipse cx="117" cy="46" rx="1.8" ry="2.8" fill="#3b2414"/><ellipse cx="111" cy="46" rx="1.4" ry="2.4" fill="#3b2414"/>
${mouth}<circle cx="101" cy="54" r="4.5" fill="#ff8fa3" opacity=".45"/>${hat === 'cleric' ? CLERIC_SYMBOL : ''}${hat === 'mage' ? MAGE_WAND : ''}
${hat === 'rogue' ? '' : HATS[hat] || ''}${hat === 'rogue' ? '' : EAR}${EXTRA[hat] || ''}${item}</svg>`;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* animated scene registry: id -> {n, step(k), reset()} */
const PLAYERS = {};
let PID = 0;
function player(n, step, reset) { const id = 'p' + (++PID); PLAYERS[id] = { n, step, reset, k: 0, timer: null }; return id; }
function ctrl(id) { return `<div class="pctrl"><button class="pbtn" data-play="${id}" aria-label="play">▶</button><button class="pbtn ghost" data-reset="${id}" aria-label="reset">↺</button><span class="pstep" id="${id}-st"></span></div>`; }
function playScene(id) {
  const P = PLAYERS[id]; if (!P) return;
  if (P.timer) { clearInterval(P.timer); P.timer = null; return; }
  if (P.k >= P.n) { P.reset(); P.k = 0; }
  const tick = () => { if (P.k >= P.n) { clearInterval(P.timer); P.timer = null; return; } try { P.step(P.k); } catch (e) { clearInterval(P.timer); P.timer = null; delete PLAYERS[id]; return; } P.k++; const st = document.getElementById(id + '-st'); if (st) st.textContent = P.k + ' / ' + P.n; };
  tick(); P.timer = setInterval(tick, 900);
}
function stopAllScenes() { for (const id in PLAYERS) { clearInterval(PLAYERS[id].timer); delete PLAYERS[id]; } }
function resetScene(id) { const P = PLAYERS[id]; if (!P) return; clearInterval(P.timer); P.timer = null; P.k = 0; try { P.reset(); } catch (e) { } const st = document.getElementById(id + '-st'); if (st) st.textContent = ''; }
const $id = i => document.getElementById(i);

/* scenes: say · cards · boxes · row · pipe · tree · flow · loop (event loop) · db · http · preview */
function renderScene(sc, ex) {
  if (!sc) return '';
  const L = t => tr(t);
  const outLines = (ex.out || '').split('\n').filter(x => x !== '');
  const wrap = (inner, mood, extra = '') => `<div class="scene sc-${sc.s}">${extra}<div class="scene-row"><div class="scene-capy">${capy({ mood: mood || 'happy' })}</div><div class="scene-main">${inner}</div></div><div class="scene-cap">🐾 ${sc.cap || ''}</div></div>`;
  switch (sc.s) {
    case 'tests': { // tablica wyników testów: zapalają się po kolei
      const ts = (ex.res && ex.res.tests) || (sc.items || []).map(([name, status]) => ({ name, status }));
      const id = player(ts.length, k => { const e = $id(`${id}-t${k}`); if (e) e.classList.add('on'); }, () => ts.forEach((_, k) => { const e = $id(`${id}-t${k}`); if (e) e.classList.remove('on'); }));
      const bad = ts.some(x => x.status !== 'pass');
      return wrap(`<div class="tboard">${ts.map((x, k) => `<div class="tlamp st-${x.status}" id="${id}-t${k}"><i></i><span>${esc(x.name)}</span></div>`).join('')}</div>${ctrl(id)}`, bad ? 'think' : 'happy');
    }
    case 'aaa': { // Arrange – Act – Assert
      const st = sc.steps || [['Arrange', ''], ['Act', ''], ['Assert', '']];
      const id = player(st.length, k => { const e = $id(`${id}-s${k}`); if (e) e.classList.add('on'); }, () => st.forEach((_, k) => { const e = $id(`${id}-s${k}`); if (e) e.classList.remove('on'); }));
      return wrap(`<div class="aaa">${st.map((x, k) => `<div class="aaa-s s${k}" id="${id}-s${k}"><b>${esc(x[0])}</b><code>${esc(x[1])}</code>${x[2] ? `<small>${esc(x[2])}</small>` : ''}</div>`).join('<span class="arrow">→</span>')}</div>${ctrl(id)}`);
    }
    case 'bva': { // oś liczbowa: przedział [lo, hi] i punkty testowe
      const lo = sc.lo, hi = sc.hi, pts = sc.pts || [];
      const min = Math.min(lo, ...pts) - (sc.pad || 1), max = Math.max(hi, ...pts) + (sc.pad || 1);
      const X = v => ((v - min) / (max - min) * 100).toFixed(2) + '%';
      const id = player(pts.length, k => { const e = $id(`${id}-p${k}`); if (e) e.classList.add('on'); }, () => pts.forEach((_, k) => { const e = $id(`${id}-p${k}`); if (e) e.classList.remove('on'); }));
      return wrap(`<div class="bva"><div class="bva-line"><div class="bva-in" style="left:${X(lo)};width:calc(${X(hi)} - ${X(lo)})"></div>${pts.map((v, k) => `<div class="bva-pt ${v >= lo && v <= hi ? 'in' : 'out'}" id="${id}-p${k}" style="left:${X(v)}"><i></i><span>${esc(String(v))}</span></div>`).join('')}</div><div class="bva-lbl"><span>${esc(sc.lbl || '')}</span></div></div>${ctrl(id)}`);
    }
    case 'say': {
      const txt = ex.err ? `<span class="bad">${esc(ex.err)}</span>` : esc(ex.out || '');
      return wrap(`<div class="sign"><div class="sign-board">${txt.replace(/\n/g, '<br>') || '&nbsp;'}</div><div class="sign-pole"></div></div>`, ex.err ? 'sad' : 'happy');
    }
    case 'cards':
      return wrap(`<div class="cards">${sc.items.map(c => `<div class="ccard"><code>${esc(c[0])}</code><span class="arrow">→</span><b>${esc(c[1])}</b>${c[2] ? `<small>${esc(c[2])}</small>` : ''}</div>`).join('')}</div>`);
    case 'boxes':
      return wrap(`<div class="boxes">${sc.vars.map(v => `<div class="vbox t-${v[2] || 'obj'}"><div class="vname">${esc(v[0])}</div><div class="vval">${esc(v[1])}</div>${v[2] ? `<div class="vtype">${esc(v[2])}</div>` : ''}</div>`).join('')}</div>`);
    case 'row': {
      const n = sc.items.length, hl = sc.hl || [-1, -1];
      return wrap(`<div class="rowlbl">${esc(sc.label || '')}</div><div class="row">${sc.items.map((x, i) => `<div class="cell ${i >= hl[0] && i < hl[1] ? 'hl' : ''}"><small>${i}</small><span>${esc(x)}</span></div>`).join('')}</div>`, 'wow');
    }
    case 'pipe': { // map / filter / reduce: stages of an array
      const st = sc.stages; // [[label, [items]], ...]
      const id = player(st.length, k => { st.forEach((_, i) => { const e = $id(`${id}-${i}`); e.classList.toggle('cur', i === k); if (i < k) e.classList.add('done'); }); }, () => st.forEach((_, i) => $id(`${id}-${i}`).classList.remove('cur', 'done')));
      return `<div class="scene sc-pipe"><div class="pipe">${st.map((s, i) => `<div class="pstage" id="${id}-${i}"><code>${esc(s[0])}</code><div class="pitems">${[].concat(s[1]).map(x => `<span>${esc(x)}</span>`).join('')}</div></div>`).join('<span class="parr">→</span>')}</div>${ctrl(id)}<div class="scene-cap">🐾 ${sc.cap}</div></div>`;
    }
    case 'tree': { // component tree: [name, props, [children]]
      const node = (n, d) => `<div class="tnode" style="--d:${d}"><div class="tbox"><b>&lt;${esc(n[0])}&gt;</b>${n[1] ? `<small>${esc(n[1])}</small>` : ''}</div>${n[2] && n[2].length ? `<div class="tkids">${n[2].map(c => node(c, d + 1)).join('')}</div>` : ''}</div>`;
      return `<div class="scene sc-tree"><div class="ctree">${node(sc.root, 0)}</div><div class="scene-row" style="justify-content:center">${capy({ size: 64, mood: 'wow' })}</div><div class="scene-cap">🐾 ${sc.cap}</div></div>`;
    }
    case 'flow': { // request through middleware: steps [[name, note]]
      const s = sc.steps;
      const id = player(s.length, k => { s.forEach((_, i) => { const e = $id(`${id}-${i}`); e.classList.toggle('cur', i === k); if (i < k) e.classList.add('done'); }); $id(id + '-cp').style.transform = `translateX(${k * 100}%)`; }, () => { s.forEach((_, i) => $id(`${id}-${i}`).classList.remove('cur', 'done')); $id(id + '-cp').style.transform = 'translateX(0)'; });
      return `<div class="scene sc-compile"><div class="pipe">${s.map((x, i) => `<div class="pstage" id="${id}-${i}">${esc(x[0])}${x[1] ? `<small>${esc(x[1])}</small>` : ''}</div>`).join('<span class="parr">→</span>')}</div><div class="pwalk"><div class="pwalker" id="${id}-cp" style="width:${100 / s.length}%">${capy({ size: 50 })}</div></div>${ctrl(id)}<div class="scene-cap">🐾 ${sc.cap}</div></div>`;
    }
    case 'loop': { // event loop: lines appear one by one, grouped by queue
      const groups = sc.groups || [['sync', outLines]];
      const all = []; groups.forEach(([g, ls], gi) => ls.forEach(l => all.push([gi, l])));
      const id = player(all.length, k => { const [gi, l] = all[k]; $id(`${id}-g${gi}`).insertAdjacentHTML('beforeend', `<div class="qi pop">${esc(l)}</div>`); $id(id + '-out').textContent += (k ? '\n' : '') + l; }, () => { groups.forEach((_, gi) => { $id(`${id}-g${gi}`).innerHTML = ''; }); $id(id + '-out').textContent = ''; });
      return wrap(`<div class="evloop">${groups.map(([g], gi) => `<div class="evq"><b>${esc(g)}</b><div id="${id}-g${gi}"></div></div>`).join('')}</div><pre class="console" id="${id}-out"></pre>${ctrl(id)}`, 'think');
    }
    case 'db': // documents of a collection
      return wrap(`<div class="dbcoll"><div class="dbh">🍃 ${esc(sc.name)}</div>${sc.docs.map(d => `<pre class="dbdoc">${esc(typeof d === 'string' ? d : JSON.stringify(d, null, 1).replace(/\n\s*/g, ' '))}</pre>`).join('')}</div>`, 'wow');
    case 'http': // request -> response
      return wrap(`<div class="httpx"><div class="hreq"><b>${esc(sc.req[0])}</b> <code>${esc(sc.req[1])}</code>${sc.req[2] ? `<pre>${esc(sc.req[2])}</pre>` : ''}</div><div class="harr">⇄</div><div class="hres"><b class="st${String(sc.res[0])[0]}">${esc(sc.res[0])}</b>${sc.res[1] ? `<pre>${esc(sc.res[1])}</pre>` : ''}</div></div>`);
    case 'preview':
      return `<div class="scene sc-wpf"><div class="scene-row"><div class="scene-capy">${capy({ mood: 'wow', size: 90 })}</div><div class="scene-main"><b>🌐 ${L('sc_preview')}</b><div class="muted" style="font-size:13px">${sc.cap || ''}</div></div></div></div>`;
  }
  return '';
}
// klimaty KapiPasta - PHP (przygody: Muzyk, Meteorolog, Sędzia)
// muzyk: słuchawki z nutką; w łapkach skrzypce ze smyczkiem
HATS.muzyk = '<path d="M73 40 Q73 17 94 16 Q113 16 115 30" stroke="#263238" stroke-width="3.6" fill="none" stroke-linecap="round"/><rect x="67" y="33" width="10" height="15" rx="4" fill="#e53935" stroke="#8e1b1b" stroke-width="1"/><rect x="69.5" y="36" width="5" height="9" rx="2" fill="#ff8a80" opacity=".6"/>'
  + '<g fill="#5e35b1"><ellipse cx="121" cy="9" rx="3.2" ry="2.4" transform="rotate(-20 121 9)"/><path d="M123.6 8 V-4 L130 -2 V1 L125 -0.5 V8 Z"/></g>';
EXTRA.muzyk = '<g transform="rotate(-38 70 66)"><ellipse cx="70" cy="73" rx="8.5" ry="7" fill="#b5651d" stroke="#6d3a0f" stroke-width="1"/><ellipse cx="70" cy="61" rx="6.5" ry="5.8" fill="#b5651d" stroke="#6d3a0f" stroke-width="1"/><rect x="66.5" y="65" width="7" height="3.5" fill="#b5651d"/><path d="M67 71 q-1.5 2 0 4 M73 71 q1.5 2 0 4" stroke="#3e2108" stroke-width=".9" fill="none"/><rect x="68.6" y="38" width="2.8" height="19" rx="1" fill="#3e2723"/><circle cx="70" cy="37" r="2.2" fill="#3e2723"/><path d="M69 42 V78 M71 42 V78" stroke="#eceff1" stroke-width=".5"/></g>'
  + '<path d="M50 52 L92 79" stroke="#8d6e63" stroke-width="1.6" stroke-linecap="round"/><path d="M51 53.5 L91 78" stroke="#f5f5f5" stroke-width=".7"/>';
// meteorolog: żółty sztormiak; w łapkach wiatromierz z czaszami
HATS.meteorolog = '<path d="M78 25 Q80 9 95 9 Q110 9 112 24 Z" fill="#fbc02d" stroke="#c49000" stroke-width="1"/><path d="M84 13 Q95 8 106 13" stroke="#fff59d" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M66 27 Q95 16 124 26 Q122 31 95 28.5 Q70 31 66 27 Z" fill="#f9a825" stroke="#c49000" stroke-width="1"/><path d="M76 30 Q74 44 80 56" stroke="#c49000" stroke-width="1" fill="none"/>';
EXTRA.meteorolog = '<rect x="62.6" y="50" width="2.8" height="32" rx="1.2" fill="#78909c"/><circle cx="64" cy="49" r="2.3" fill="#546e7a"/><path d="M50 49 H78 M64 49 L57 41 M64 49 L71 41" stroke="#546e7a" stroke-width="1.4"/>'
  + '<path d="M46 49 a4 4 0 0 1 8 0 Z" fill="#29b6f6" stroke="#0277bd" stroke-width=".8"/><path d="M74 49 a4 4 0 0 1 8 0 Z" fill="#29b6f6" stroke="#0277bd" stroke-width=".8"/><path d="M53 41 a4 4 0 0 1 8 0 Z" fill="#29b6f6" stroke="#0277bd" stroke-width=".8" transform="rotate(-45 57 41)"/><path d="M67 41 a4 4 0 0 1 8 0 Z" fill="#29b6f6" stroke="#0277bd" stroke-width=".8" transform="rotate(45 71 41)"/>'
  + '<g transform="translate(118 2)"><circle cx="0" cy="0" r="4" fill="#ffd54f"/><path d="M-6 6 a4 4 0 0 1 5 -4 a5 5 0 0 1 9 2 a3.5 3.5 0 0 1 -1 7 h-12 a3 3 0 0 1 -1 -5 Z" fill="#eceff1" stroke="#b0bec5" stroke-width=".8"/></g>';
// sędzia: biała peruka z lokami i żabot; w łapkach młotek sędziowski
HATS.sedzia = '<g fill="#fafafa" stroke="#bdbdbd" stroke-width=".9"><circle cx="78" cy="30" r="6"/><circle cx="85" cy="23" r="6.2"/><circle cx="94" cy="20" r="6.4"/><circle cx="103" cy="20" r="6"/><circle cx="111" cy="24" r="5.2"/><circle cx="73" cy="38" r="5.6"/><circle cx="71" cy="47" r="5.2"/><circle cx="72" cy="56" r="4.8"/><circle cx="76" cy="63" r="4.2"/></g><path d="M80 25 q3 -3 6 0 M90 21 q3 -3 6 0 M99 21 q3 -3 6 0" stroke="#bdbdbd" stroke-width=".8" fill="none"/>';
EXTRA.sedzia = '<path d="M95 63 L101 72 L107 63 Z" fill="#fff" stroke="#9e9e9e" stroke-width=".8"/><path d="M98 63 L101 68 L104 63" stroke="#bdbdbd" stroke-width=".7" fill="none"/>'
  + '<g transform="rotate(-30 64 66)"><rect x="62.5" y="58" width="3.2" height="24" rx="1.4" fill="#6d4c41"/><rect x="55" y="51" width="18" height="8.5" rx="2.5" fill="#5d4037" stroke="#3e2723" stroke-width=".9"/><rect x="57" y="51" width="2.2" height="8.5" fill="#c9a227"/><rect x="68.8" y="51" width="2.2" height="8.5" fill="#c9a227"/></g>'
  + '<rect x="48" y="80" width="26" height="4" rx="1.5" fill="#4e342e"/><ellipse cx="61" cy="80" rx="9" ry="2.2" fill="#6d4c41"/>';
