/* ================= KapiPasta - Bazy Danych ================= */
const LS = 'kapiphp-v1', LST = 'kapiphp-teacher-v1';
const COURSE_IDS = ['php'];
const CINFO = {
  php: { name: 'PHP 8.2', ide: 'pma', ext: 'php', logo: 'PHP', fw: 'Apache 2.4 · PHP 8.2 · XAMPP' },
};
// pola postępu trzymane osobno dla każdego kursu
const PERK = ['xp', 'done', 'stars', 'badges', 'combo', 'bestCombo', 'codeRuns', 'sbRuns', 'drafts', 'proofs', 'time', 'away', 'clip', 'unlockedCh', 'grades', 'created', 'stage'];
const PERDEF = () => ({ xp: 0, done: {}, stars: {}, badges: {}, combo: 0, bestCombo: 0, codeRuns: 0, sbRuns: 0, drafts: {}, proofs: {}, time: {}, away: {}, clip: {}, unlockedCh: [], grades: null, created: 0, stage: 1 });
const DEF = Object.assign({ onboarded: false, name: '', cls: '', theme: 'muzyk', mode: null, lang: 'pl', sound: true, course: 'php', dbview: 'pma', cliOn: 0, cppfw: 'cppunit', per: {}, unlockAll: false, appMs: 0, clipA: { c: 0, p: 0 }, rc: {}, rcA: 0, leaves: 0, leaveMs: 0, streak: { last: '', n: 0 }, today: { d: '', xp: 0 }, lastSeen: 0 }, PERDEF());
function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
let S = Object.assign(JSON.parse(JSON.stringify(DEF)), lsGet(LS) || {});
if (!S.lockV) { S.unlockAll = false; S.lockV = 1; } // od wersji z blokadą działów: tematy odblokowuje postęp albo kod nauczyciela
const THEMES = ['muzyk', 'meteorolog', 'sedzia'];
const THICO = { muzyk: '🎻', meteorolog: '🌦️', sedzia: '⚖️' };
if (!THEMES.includes(S.theme)) S.theme = 'muzyk';
if (!COURSE_IDS.includes(S.course)) S.course = 'php';
const normStage = v => ([1, 2, 3].includes(+v) ? +v : 1);
S.stage = normStage(S.stage);
if (!S.mode) S.mode = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
function stashCourse() { const o = {}; PERK.forEach(k => { o[k] = S[k]; }); S.per[S.course] = o; }
function loadCourse(cid) { const o = Object.assign(PERDEF(), S.per[cid] || {}); PERK.forEach(k => { S[k] = o[k]; }); S.course = cid; S.stage = normStage(S.stage); }
loadCourse(S.course);
const save = () => { S.lastSeen = Date.now(); stashCourse(); lsSet(LS, S); };
window.S = S;
const ideOf = () => CINFO[S.course].ide;

function tr(k, p) {
  let s = (UI[S.lang] && UI[S.lang][k] !== undefined) ? UI[S.lang][k] : (UI.pl[k] !== undefined ? UI.pl[k] : k);
  if (p && typeof s === 'string') for (const x in p) s = s.split('{' + x + '}').join(p[x]);
  return s;
}
window.tr = tr;
const pick = a => a[Math.floor(Math.random() * a.length)];
const W = () => WORDS[S.theme][S.lang] || WORDS[S.theme].pl;
const COURSE_DATA = window.COURSE || {}; try { delete window.COURSE; } catch (e) { window.COURSE = undefined; }
/* dane kursu: COURSE[kurs][język] (Kotlin i Java mają własny kod); id zadania = "<kurs>:<id>" (osobny postęp) */
const COURSE_CACHE = {};
function courseOf(cid) {
  const D0 = COURSE_DATA[cid] || {}; const lg = D0[S.lang] ? S.lang : 'pl'; const key = cid + '|' + lg; if (COURSE_CACHE[key]) return COURSE_CACHE[key];
  const D = D0[lg] || [];
  const C = D.map(ch => Object.assign({}, ch, { lessons: ch.lessons.map(L => Object.assign({}, L, { tasks: L.tasks.map(t => Object.assign({}, t, { id: cid + ':' + t.id, base: t.id, lg })) })) }));
  return (COURSE_CACHE[key] = C);
}
const course = () => courseOf(S.course);
const hasCourse = cid => courseOf(cid).length > 0;
const sec = t => Seal.open(t);
const isRightOpt = (t, oi) => Seal.h(t.id, t.opts[oi]) === t.ah;
const todayStr = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const stageTasks = L => L.tasks.filter(t => t.l <= S.stage);
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('').slice(0, 26);
const snake = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join('_').slice(0, 28);
function fname(ci, li, L) { // nazwa lekcji w drzewie projektu, kartach i ścieżce: „1. Romb: maksimum, moduł, parzystość”
  return `${li + 1}. ${L.title}`;
}
const chName = ch => ch.name[S.theme] || ch.name.neutral;
const chIcon = ch => (typeof ch.icon === 'string' ? ch.icon : ch.icon[S.theme] || ch.icon.neutral || '📁');
const projName = (ci, ch) => `${String(ci + 1).padStart(2, '0')}-${slug(ch.name.neutral || ch.name[S.theme]).replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
const solName = () => 'kapi';

/* ===== progress math ===== */
/* lesson stars = school grades 1–6 in half-stars: ½★ = 1 (<30%), ★ = 2 (30%), ★½ = 3 (50%), ★★ = 4 (75%), ★★½ = 5 (90%), ★★★ = 6 (100%).
   The thresholds can be changed by the teacher – they travel inside the unlock code (S.grades). */
const GRADE_MIN = [0, 0.3, 0.5, 0.75, 0.9, 1]; // lowest share of tasks for grades 1..6 (default)
const curMins = () => (Array.isArray(S.grades) && S.grades.length === 6 ? S.grades : GRADE_MIN);
function gradeOf(r, mins = curMins()) { for (let g = 6; g >= 1; g--) if (r >= mins[g - 1] - 1e-9) return g; return 1; }
function starsFor(ts, done) {
  const n = ts.length, d = ts.filter(t => done[t.id] && done[t.id].ok).length, first = ts.filter(t => done[t.id] && done[t.id].ok && done[t.id].first).length;
  const r = n ? d / n : 1; const grade = d ? gradeOf(r) : 0;
  return { d, n, first, grade, stars: grade / 2, perfect: n > 0 && d === n && first === n };
}
function lessonStars(L) { const ts = stageTasks(L); if (!ts.length) return null; const st = starsFor(ts, S.done); return st.d ? st : null; }
const perfectIco = big => `<i class="cpy-grad ${big ? 'big' : ''}" title="${esc(tr('perfectTip'))}" aria-label="${esc(tr('perfectTip'))}"></i>`;
function starsHtml(st, big) { const h = starRow(st.grade) + (st.perfect ? perfectIco() : ''); return big ? h : `<span class="stars ${st.grade === 6 ? 'max' : ''}" title="${esc(tr('starsTip', { d: st.d, n: st.n, f: st.first, g: st.grade }))}">${h}</span>`; }
function starRow(grade) { let h = ''; for (let i = 0; i < 3; i++) { const v = grade - 2 * i; h += v >= 2 ? '<b class="sf">★</b>' : v === 1 ? '<b class="sh">★</b>' : '<b class="se">★</b>'; } return h; }
/* time on tasks (only while the task is on screen and the tab is visible; one stretch counts max 10 min) */
const TT = { id: null, since: 0 };
const TT_CAP = 10 * 60 * 1000;
function timeTick(id) {
  const now = Date.now();
  if (TT.id && !(S.done[TT.id] && S.done[TT.id].ok)) { S.time = S.time || {}; S.time[TT.id] = (S.time[TT.id] || 0) + Math.min(now - TT.since, TT_CAP); }
  TT.id = id && !(S.done[id] && S.done[id].ok) ? id : null; TT.since = now;
}
// live time of the task on screen (saved time + the current stretch, same 10-min cap as timeTick)
function liveSec(id) { let ms = (S.time || {})[id] || 0; if (TT.id === id && !document.hidden) ms += Math.min(Date.now() - TT.since, TT_CAP); return Math.floor(ms / 1000); }
setInterval(() => { const el = document.getElementById('ttimer'); if (!el) return; const id = el.dataset.id; if (S.done[id] && S.done[id].ok) return; el.textContent = '⏱ ' + fmtDur(liveSec(id)); el.classList.toggle('paused', TT.id !== id); }, 1000);
function taskSec(id) { const d = S.done[id]; if (d && d.sec !== undefined) return d.sec; return Math.round(((S.time || {})[id] || 0) / 1000); }
function fmtDur(sec) { sec = Math.round(sec || 0); if (sec < 60) return sec + ' s'; const m = Math.floor(sec / 60); if (m < 60) return m + ' min' + (sec % 60 && m < 10 ? ' ' + (sec % 60) + ' s' : ''); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; }
/* whole-app counters: active time in the app (tab visible, window focused, some input in the last 5 min)
   and every time the student leaves the app (other tab, other window, minimised) – shown in the status bar,
   on the start page and in the profile, saved in the progress file for the teacher */
const APP = { since: 0, lastInput: Date.now(), out: 0 };
const APP_IDLE = 5 * 60 * 1000;
const appActive = () => !document.hidden && document.hasFocus() && S.onboarded;
function appTick() {
  const now = Date.now();
  if (APP.since) { const until = Math.min(now, APP.lastInput + APP_IDLE); if (until > APP.since) S.appMs = (S.appMs || 0) + (until - APP.since); }
  APP.since = appActive() && now - APP.lastInput < APP_IDLE ? now : 0;
}
function appLeft() { appTick(); APP.since = 0; if (APP.out || !S.onboarded) return; APP.out = Date.now(); S.leaves = (S.leaves || 0) + 1; save(); liveCounters(); }
function appBack() {
  if (!appActive()) return;
  if (APP.out) {
    const ms = Math.min(Date.now() - APP.out, 4 * 3600 * 1000); S.leaveMs = (S.leaveMs || 0) + ms; APP.out = 0; save();
    // Kapi tells the student right away that the exit was recorded
    const t = AWAY_TASK; AWAY_TASK = null;
    let msg = tr('kapiLeft', { n: S.leaves || 0, t: fmtDur(ms / 1000) });
    if (t) msg += '<br>' + tr('awayNote', { n: t.n });
    kapiSay('👀 ' + msg, 'think'); liveCounters();
  }
  APP.lastInput = Date.now(); appTick();
}
/* update every counter on screen at once (status bar, start page, profile, task chips) – no re-render, no reload needed */
/* copy / cut / paste in the whole app – Ctrl+C / Ctrl+X / Ctrl+V, the mouse menu or Shift+Insert all fire the same
   browser events, so every way is counted (like leaving the app). Total for the app + per task, saved in the
   progress file and shown to the teacher. Kapi notes every one. The app's own "copy" buttons and dialogs do not count. */
let CLIP_SELF = 0;
function clipSelf(f) { CLIP_SELF = 1; try { return f(); } finally { CLIP_SELF = 0; } }
const clipOf = id => (S.clip || {})[id] || { c: 0, p: 0 };
const clipAll = () => S.clipA || (S.clipA = { c: 0, p: 0 });
const clipInTasks = () => Object.values(S.clip || {}).reduce((a, x) => ({ c: a.c + x.c, p: a.p + x.p }), { c: 0, p: 0 });
const clipPack = () => Object.fromEntries(Object.entries(S.clip || {}).filter(([, x]) => x.c || x.p).map(([k, x]) => [k, [x.c, x.p]]));
const clipUnpack = o => Object.fromEntries(Object.entries(o || {}).map(([k, a]) => [k, { c: a[0] || 0, p: a[1] || 0 }]));
function clipHtml() { const a = clipAll(), t = clipInTasks(); return `${a.c} / ${a.p ? `<span style="color:var(--bad)">${a.p}</span>` : 0}` + (t.c || t.p ? ` <small class="muted">(${tr('clipInTasks')}: ${t.c} / ${t.p})</small>` : ''); }
function clipTask() { if (V.view !== 'lesson' || V.phase !== 'tasks' || typeof curTask !== 'function') return null; const t = curTask(); return t && !(S.done[t.id] && S.done[t.id].ok) ? t : null; }
/* Only text copied OUTSIDE the app counts. The browser cannot read the clipboard while the student is away, so the app
   remembers what was copied inside it (Ctrl+C / Ctrl+X / mouse / its own copy buttons); a paste of anything else
   is text brought in from outside: a new text = one copy from outside, every such paste = one paste. */
const clipNorm = s => String(s || '').replace(/\s+/g, ' ').trim();
function clipHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
function clipRemember(txt) { const n = clipNorm(txt).slice(0, 4000); if (!n) return; S.clipIn = (S.clipIn || []).filter(x => x !== n); S.clipIn.push(n); while (S.clipIn.length > 40) S.clipIn.shift(); save(); }
function copiedText(e) {
  const d = (e.target && e.target.ownerDocument) || document; const a = d.activeElement;
  try { if (a && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.selectionEnd > a.selectionStart) return a.value.slice(a.selectionStart, a.selectionEnd); } catch (x) { /* input without selection */ }
  const sel = d.getSelection && d.getSelection(); return sel ? sel.toString() : '';
}
const onCopyIn = e => clipRemember(copiedText(e));                                   // before the editors handle it
const onCopyInLate = e => { try { const t = e.clipboardData && e.clipboardData.getData('text/plain'); if (t) clipRemember(t); } catch (x) { /* no data */ } }; // what the editor put there
const fromInside = txt => { const n = clipNorm(txt); return !n || (S.clipIn || []).some(x => x === n || x.includes(n)); };
function onPaste(e) {
  if (CLIP_SELF || !S.onboarded || V.view === 'teacher' || (e.target && e.target.closest && e.target.closest('#ov'))) return;
  let txt = ''; try { txt = e.clipboardData.getData('text/plain'); } catch (x) { /* no data */ }
  if (fromInside(txt)) return;                                                          // copied inside the app – not counted
  const h = clipHash(clipNorm(txt)); const isNew = !(S.clipOut || []).includes(h);
  if (isNew) { S.clipOut = (S.clipOut || []).concat(h).slice(-200); }
  const a = clipAll(); if (isNew) a.c++; a.p++;
  const t = clipTask(); let x = null;
  if (t) { S.clip = S.clip || {}; x = S.clip[t.id] || (S.clip[t.id] = { c: 0, p: 0 }); if (isNew) x.c++; x.p++; }
  save(); clipLive();
  let msg = tr('kapiPaste', { n: a.p });
  if (x) msg += '<br>' + tr('clipTaskNote', { n: x.p });
  kapiSay('📋 ' + msg + '<br>' + tr('clipTry'), 'think');
}
const clipListen = d => { d.addEventListener('copy', onCopyIn, true); d.addEventListener('cut', onCopyIn, true); d.addEventListener('copy', onCopyInLate); d.addEventListener('cut', onCopyInLate); d.addEventListener('paste', onPaste, true); };
clipListen(document);
// previews in frames (same origin): their copy/paste events do not reach this document, so hook them too
function clipHookFrame(f) { try { const d = f.contentDocument; if (!d || d.__clipHook) return; d.__clipHook = 1; clipListen(d); d.addEventListener('contextmenu', onRc); } catch (e) { /* other origin */ } }
document.addEventListener('load', e => { if (e.target && e.target.tagName === 'IFRAME') clipHookFrame(e.target); }, true);
setInterval(() => document.querySelectorAll('iframe').forEach(clipHookFrame), 1000);
function clipLive() {
  document.querySelectorAll('[data-cnt=clip]').forEach(e => { e.innerHTML = clipHtml(); });
  const sb = document.getElementById('appclip'); if (sb) { const a = clipAll(); sb.textContent = '📋 ' + a.c + '/' + a.p; }
  clipChip();
}
function clipChip() {
  const tm = document.getElementById('ttimer') || document.getElementById('tt'); const t = V.view === 'lesson' && V.phase === 'tasks' && typeof curTask === 'function' ? curTask() : null;
  let c = document.getElementById('tclipchip'); if (!tm || !t) return;
  const x = clipOf(t.id); if (!x.c && !x.p) { if (c) c.remove(); return; }
  if (!c || c.dataset.id !== t.id) { if (c) c.remove(); c = document.createElement('span'); c.id = 'tclipchip'; c.className = 'chip'; c.dataset.id = t.id; c.title = tr('clipLive'); tm.parentNode.insertBefore(c, tm.nextSibling); }
  c.textContent = '📋 ' + x.c + ' / ' + x.p; c.style.color = x.p ? 'var(--bad)' : '';
}
setInterval(clipChip, 1000);
/* right mouse button: counted when the browser's own menu opens (copy / paste / inspect…), in the whole app and per task.
   The app's own context menus (e.g. the window designer) prevent the browser menu and are not counted. */
const rcOf = id => (S.rc || {})[id] || 0;
const rcInTasks = () => Object.values(S.rc || {}).reduce((a, n) => a + n, 0);
function rcHtml() { const t = rcInTasks(); return `${S.rcA || 0}` + (t ? ` <small class="muted">(${tr('clipInTasks')}: ${t})</small>` : ''); }
function onRc(e) {
  if (e.defaultPrevented || !S.onboarded || V.view === 'teacher' || (e.target && e.target.closest && e.target.closest('#ov'))) return;
  S.rcA = (S.rcA || 0) + 1; const t = clipTask(); let n = 0;
  if (t) { S.rc = S.rc || {}; n = S.rc[t.id] = (S.rc[t.id] || 0) + 1; }
  save(); rcLive();
  kapiSay('🖱️ ' + tr('kapiRc', { n: S.rcA }) + (t ? '<br>' + tr('clipTaskNote', { n }) : ''), 'think');
}
document.addEventListener('contextmenu', onRc); // bubble phase: the app's own menus have already called preventDefault
function rcLive() {
  document.querySelectorAll('[data-cnt=rclick]').forEach(e => { e.innerHTML = rcHtml(); });
  const sb = document.getElementById('apprc'); if (sb) sb.textContent = '🖱️ ' + (S.rcA || 0);
  const tm = document.getElementById('tclipchip') || document.getElementById('ttimer') || document.getElementById('tt'); const t = V.view === 'lesson' && V.phase === 'tasks' && typeof curTask === 'function' ? curTask() : null;
  let c = document.getElementById('trcchip'); if (!tm || !t) return; const n = rcOf(t.id); if (!n) { if (c) c.remove(); return; }
  if (!c || c.dataset.id !== t.id) { if (c) c.remove(); c = document.createElement('span'); c.id = 'trcchip'; c.className = 'chip'; c.dataset.id = t.id; c.title = tr('rcLive'); tm.parentNode.insertBefore(c, tm.nextSibling); }
  c.textContent = '🖱️ ' + n;
}
setInterval(rcLive, 1000);
function liveCounters() {
  const set = (sel, txt) => document.querySelectorAll(sel).forEach(e => { e.textContent = txt; });
  set('[data-cnt=leaves]', String(S.leaves || 0)); set('[data-cnt=apptime]', fmtDur(appSecNow()));
  set('[data-cnt=away]', String(Object.values(S.away || {}).reduce((x, a) => x + a.n, 0)));
  const lv = document.getElementById('appleaves'); if (lv) lv.textContent = '🚪 ' + (S.leaves || 0);
  const tm = document.getElementById('ttimer');
  if (tm) { const n = awayOf(tm.dataset.id).n; let c = document.getElementById('tawaychip'); if (n) { if (!c) { c = document.createElement('span'); c.id = 'tawaychip'; c.className = 'chip'; c.title = tr('awayLive'); tm.after(c); } c.textContent = '👀 ' + n; } }
}
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { const idle = Date.now() - APP.lastInput >= APP_IDLE; APP.lastInput = Date.now(); if (idle || !APP.since) appTick(); }, { passive: true, capture: true }));
const appSecNow = () => Math.floor(((S.appMs || 0) + (APP.since ? Math.max(0, Math.min(Date.now(), APP.lastInput + APP_IDLE) - APP.since) : 0)) / 1000);
setInterval(() => { appTick(); const el = document.getElementById('apptime'); if (el) el.textContent = '🕒 ' + fmtDur(appSecNow()); document.querySelectorAll('[data-cnt=apptime]').forEach(e => { e.textContent = fmtDur(appSecNow()); }); }, 1000);
setInterval(save, 30000);
/* leaving the app during a task */
const AW = { id: null, since: 0 };
let AWAY_TASK = null; // the task left during the last exit (for Kapi's message)
function taskOnScreen() { const t = V.view === 'lesson' && V.phase === 'tasks' && typeof curTask === 'function' ? curTask() : null; return t && !(S.done[t.id] && S.done[t.id].ok) ? t : null; }
function goneAway() { if (AW.id) return; const t = taskOnScreen(); timeTick(null); if (!t) return; AW.id = t.id; AW.since = Date.now(); S.away = S.away || {}; const a = S.away[t.id] || (S.away[t.id] = { n: 0, ms: 0 }); a.n++; AWAY_TASK = { id: t.id, n: a.n }; save(); liveCounters(); }
function cameBack() {
  if (document.hidden || !document.hasFocus()) return;
  if (AW.id) { const a = (S.away || {})[AW.id]; if (a) a.ms += Math.min(Date.now() - AW.since, 4 * 3600 * 1000); AW.id = null; save(); }
  const t = taskOnScreen(); timeTick(t ? t.id : null);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { goneAway(); appLeft(); } else { cameBack(); appBack(); } });
window.addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus()) { goneAway(); appLeft(); } }, 150));
window.addEventListener('focus', () => { cameBack(); appBack(); });
setTimeout(appBack, 0);
function awayOf(id) { const a = (S.away || {})[id]; return a ? { n: a.n, sec: Math.round(a.ms / 1000) } : { n: 0, sec: 0 }; }
window.addEventListener('pagehide', () => { timeTick(null); appTick(); save(); });
function lessonProg(L) { const ts = stageTasks(L); const d = ts.filter(t => S.done[t.id] && S.done[t.id].ok).length; return { d, n: ts.length }; }
function chapStars(ch) { const ts = ch.lessons.flatMap(L => stageTasks(L)); const st = starsFor(ts, S.done); return st.d ? st : null; }
function chapGradeHtml(ch, withNum) { const st = chapStars(ch); if (!st) return ''; return `<span class="stars ${st.grade === 6 ? 'max' : ''}" title="${esc(tr('chapGradeTip', { g: st.grade, d: st.d, n: st.n, p: Math.round(st.d / st.n * 100) }))}">${starRow(st.grade)}${withNum ? ` <b class="gnum">${st.grade}</b>` : ''}${st.perfect ? perfectIco() : ''}</span>`; }
function chapProg(ch) { let d = 0, n = 0; ch.lessons.forEach(L => { const p = lessonProg(L); d += p.d; n += p.n; }); return { d, n, p: n ? d / n : 0 }; }
// postęp całego kursu (do kart na stronie startowej) – liczony z zapisanych danych kursu, nie tylko bieżącego
function courseProg(cid) {
  const C = courseOf(cid); const st = cid === S.course ? S : Object.assign(PERDEF(), S.per[cid] || {}); const stage = normStage(st.stage);
  let d = 0, n = 0; C.forEach(ch => ch.lessons.forEach(L => L.tasks.forEach(t => { if (t.l > stage) return; n++; if (st.done[t.id] && st.done[t.id].ok) d++; })));
  return { d, n, p: n ? d / n : 0, xp: st.xp || 0 };
}
/* unlock codes from the teacher: KAPI-<course letter><chapters as a base36 bit mask>[-G<grade thresholds>]-<check>
   grade part: 5 × 2 base36 chars = thresholds (%) for grades 2..6; a new code replaces the previous one (also the thresholds) */
const CLET = { php: 'P' };
const unlockSum = m => (parseInt(fnv(SALT + '|unlock|' + m), 16) % 1296).toString(36).toUpperCase().padStart(2, '0');
function gradePart(g) { if (!g || g.length !== 6 || g.every((x, i) => Math.abs(x - GRADE_MIN[i]) < 1e-9)) return ''; return 'G' + g.slice(1).map(x => Math.round(x * 100).toString(36).toUpperCase().padStart(2, '0')).join(''); }
function makeUnlockCode(indexes, grades, cid = S.course) { let m = 0; indexes.forEach(i => { m += 2 ** i; }); const b = CLET[cid] + m.toString(36).toUpperCase(); const g = gradePart(grades); const body = g ? `${b}-${g}` : b; return `KAPI-${body}-${unlockSum(body)}`; }
function parseUnlockCode(code) {
  const x = String(code || '').trim().toUpperCase().match(/^KAPI-([CSPJ])([0-9A-Z]+)(?:-(G[0-9A-Z]{10}))?-([0-9A-Z]{2})$/); if (!x) return null;
  const body = x[3] ? `${x[1]}${x[2]}-${x[3]}` : x[1] + x[2]; if (unlockSum(body) !== x[4]) return null;
  const cid = Object.keys(CLET).find(k => CLET[k] === x[1]);
  const m = parseInt(x[2], 36); const C = courseOf(cid);
  let grades = null; if (x[3]) { const v = [0]; for (let i = 0; i < 5; i++) v.push(parseInt(x[3].slice(1 + i * 2, 3 + i * 2), 36) / 100); if (v.slice(1).every((y, i) => y > 0 && y <= 1 && (i === 0 || y > v[i]))) grades = v; }
  return { cid, ids: C.map((ch, i) => (Math.floor(m / 2 ** i) % 2 ? ch.id : null)).filter(Boolean), grades };
}
function applyUnlockCode(code) {
  const r = parseUnlockCode(code); if (!r) { toast('⚠️ ' + tr('unlockBad')); return false; }
  if (r.cid !== S.course) switchCourse(r.cid, true);
  S.unlockedCh = r.ids; S.grades = r.grades; save(); render();
  const names = course().filter(ch => r.ids.includes(ch.id)).map(ch => chName(ch));
  toast('🔓 ' + CINFO[r.cid].name + ': ' + (names.length ? tr('unlockOk', { list: names.join(', ') }) : tr('unlockNone')) + (r.grades ? '<br>📝 ' + tr('gradesFromCode', { list: [2, 3, 4, 5, 6].map(g => `${g}: ${Math.round(r.grades[g - 1] * 100)}%`).join(' · ') }) : ''), 5000); return true;
}
/* dział jest dostępny, gdy: to pierwszy dział, nauczyciel go odblokował (kod/link), albo uczeń ukończył połowę poprzedniego */
function unlocked(ci) { const C = course(); if (ci === 0 || !C[ci] || S.unlockAll || (S.unlockedCh || []).includes(C[ci].id)) return true; return chapProg(C[ci - 1]).p >= 0.5; }
const LVT = k => 50 * k * (k + 1);
function levelOf(xp) { let l = 0; while (xp >= LVT(l + 1)) l++; return { lv: l + 1, cur: xp - LVT(l), need: LVT(l + 1) - LVT(l) }; }
const lvTitle = lv => W().lv[Math.min(lv - 1, 9)];
function statsOf(st) {
  const C = course(); let okCount = 0, first = 0, codeOk = 0, bugOk = 0, layOk = 0, outOk = 0;
  const types = {}; C.forEach(ch => ch.lessons.forEach(L => L.tasks.forEach(t => types[t.id] = t)));
  for (const id in st.done) { const d = st.done[id]; if (d.ok) { okCount++; if (d.first) first++; const t = types[id]; if (!t) continue; if (t.t === 'code') codeOk++; if (t.t === 'bug') bugOk++; if (t.kind === 'layout') layOk++; if (t.kind === 'out') outOk++; } }
  const perfect = Object.values(st.stars || {}).filter(x => x >= 3).length;
  return { okCount, first, codeOk, bugOk, layOk, outOk, perfect, bestCombo: st.bestCombo || 0, streak: (S.streak && S.streak.n) || 0, xp: st.xp || 0, sbRuns: st.sbRuns || 0, studioRuns: S.studioRuns || 0, srcViews: S.srcViews || 0 };
}
function switchCourse(cid, silent) {
  if (!COURSE_IDS.includes(cid) || cid === S.course) return;
  timeTick(null); stashCourse(); loadCourse(cid); save();
  V.view = 'welcome'; V.tabs = []; V.ans = {}; V.open = {}; SB.files = null; SB.ftab = null; SB.res = null; SB.out = null;
  if (!silent) { render(); kapiSay(tr('courseNow', { c: CINFO[cid].name }), 'wow'); }
}

/* ===== sound / fx ===== */
let AC = null;
function beep(type) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const seq = { ok: [[660, .08], [880, .12]], bad: [[220, .15]], lvl: [[523, .1], [659, .1], [784, .1], [1046, .2]], click: [[500, .03]] }[type] || [];
    let t = AC.currentTime;
    seq.forEach(([f, d]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type === 'bad' ? 'sawtooth' : 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d); t += d; });
  } catch (e) { }
}
function confetti(n = 60) {
  const cols = { robot: ['#3ddc84', '#90a4ae', '#e53935', '#ffca28', '#42a5f5'], mechanik: ['#455a64', '#ffca28', '#ff7043', '#90a4ae', '#26a69a'], profesor: ['#212121', '#ffca28', '#5c6bc0', '#e53935', '#8d6e63'] }[S.theme] || ['#3ddc84', '#ffca28', '#e53935'];
  for (let i = 0; i < n; i++) { const c = document.createElement('div'); c.className = 'confetti'; c.style.left = Math.random() * 100 + 'vw'; c.style.background = pick(cols); c.style.animationDuration = (1.6 + Math.random() * 1.6) + 's'; c.style.animationDelay = Math.random() * .4 + 's'; document.body.appendChild(c); setTimeout(() => c.remove(), 3600); }
}
function toast(html, ms = 2600) { let box = document.querySelector('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); } const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html; box.appendChild(t); setTimeout(() => t.remove(), ms); }
function kapiSay(msg, mood = 'happy') { KAPI = { msg, mood }; const p = document.getElementById('kp'); if (p && p.offsetParent !== null) { p.innerHTML = kapiInner(); } else toast(`${capy({ size: 44, mood })}<span>${msg}</span>`, 3000); }
let KAPI = null;
function kapiInner() { const k = KAPI || { msg: `<b>${tr('kapiSays')}</b><br>${pick(tr('tips'))}`, mood: 'happy' }; return `<div class="bubble">${k.msg}</div><div class="kp-capy">${capy({ size: 160, mood: k.mood })}</div>`; }

/* ===== XP / rewards ===== */
const BASE = { quiz: 10, fill: 15, bug: 15, code: 25 };
function touchStreak() { const td = todayStr(); if (S.streak.last === td) return; const y = new Date(); y.setDate(y.getDate() - 1); S.streak.n = (S.streak.last === todayStr(y)) ? S.streak.n + 1 : 1; S.streak.last = td; }
function addXP(n) {
  const before = levelOf(S.xp).lv; S.xp += n;
  const td = todayStr(); if (S.today.d !== td) S.today = { d: td, xp: 0 };
  const wasGoal = S.today.xp >= 50; S.today.xp += n; touchStreak();
  const after = levelOf(S.xp).lv;
  if (after > before) setTimeout(() => { beep('lvl'); confetti(90); modal(`<div class="mb" style="text-align:center">${capy({ size: 170, mood: 'wow' })}<h2>🎉 ${tr('levelUp')}</h2><h1>${tr('level')} ${after} – ${lvTitle(after)}</h1></div><div class="mf"><button class="btn pri" data-act="close">${tr('ok')}</button></div>`); }, 700);
  if (!wasGoal && S.today.xp >= 50) setTimeout(() => toast('🎯 ' + tr('dailyDone')), 1200);
}
function checkBadges() {
  const st = statsOf(S);
  const all = BADGES.map(b => ({ id: b.id, ico: b.ico, name: b[S.lang][0], ok: b.f(st) }));
  course().forEach(ch => { const p = chapProg(ch); all.push({ id: 'ch_' + ch.id, ico: chIcon(ch), name: chName(ch), ok: p.n > 0 && p.d === p.n }); });
  all.forEach(b => { if (b.ok && !S.badges[b.id]) { S.badges[b.id] = Date.now(); setTimeout(() => { beep('lvl'); toast(`<span style="font-size:26px">${b.ico}</span><span>${tr('newBadge')}<br>${b.name}</span>`, 3500); }, 900); } });
}
function award(t, extra = {}) {
  const prev = S.done[t.id] || { tries: 0 }; if (prev.ok) return 0;
  timeTick(t.id); const sec = Math.round(((S.time || {})[t.id] || 0) / 1000);
  const first = (prev.tries || 0) === 0 && !prev.revealed;
  let xp = BASE[t.t] + (t.l - 1) * 5 + (first ? 5 : 0);
  if (prev.revealed || extra.self) xp = Math.round(xp / 2);
  S.done[t.id] = { ok: 1, first: first ? 1 : 0, tries: (prev.tries || 0) + 1, ts: Date.now(), sec };
  if (first) { S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo); } else S.combo = 0;
  addXP(xp);
  if (first && S.combo > 0 && S.combo % 5 === 0) { addXP(10); setTimeout(() => toast('🔥 ' + tr('combo', { n: S.combo, xp: 10 })), 500); }
  checkBadges(); save(); beep('ok');
  return xp;
}
function fail(t) { const d = S.done[t.id] || { tries: 0 }; if (!d.ok) { d.tries = (d.tries || 0) + 1; S.done[t.id] = d; } S.combo = 0; save(); beep('bad'); }
function reveal(t) { const d = S.done[t.id] || { tries: 0 }; if (!d.ok) { d.revealed = 1; S.done[t.id] = d; save(); } }

/* ===== syntax highlight: Python, C#, Java, C++ ===== */
const PYKW = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case'.split(' '));
const PYCTL = new Set('if elif else for while try except finally return break continue raise with yield import from pass match case assert'.split(' '));
const PYBI = new Set('print input int str float bool list dict set tuple len range sum min max sorted reversed enumerate zip map filter abs round open isinstance type super object Exception ValueError KeyError TypeError ZeroDivisionError IndexError any all self cls'.split(' '));
function hlPy(code) {
  const re = /(#[^\n]*)|([rbfRBF]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'))|(@[\w.]+)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(\s*\()?|(\s+|[^\w\s]+)/g;
  let out = '', m;
  while ((m = re.exec(code))) {
    if (m[1]) out += `<span class="c">${esc(m[1])}</span>`;
    else if (m[2]) {
      if (/^[fF]|^[rR][fF]|^[fF][rR]/.test(m[2])) out += `<span class="s">${esc(m[2]).replace(/\{([^{}]*)\}/g, '</span><span class="ip">{</span>$1<span class="ip">}</span><span class="s">')}</span>`;
      else out += `<span class="s">${esc(m[2])}</span>`;
    } else if (m[3]) out += `<span class="d">${esc(m[3])}</span>`;
    else if (m[4]) out += `<span class="n">${m[4]}</span>`;
    else if (m[5]) {
      const w = m[5];
      if (PYKW.has(w)) out += `<span class="${PYCTL.has(w) ? 'k2' : 'k'}">${w}</span>`;
      else if (m[6] !== undefined) out += `<span class="${PYBI.has(w) ? 't' : 'f'}">${w}</span>`;
      else if (PYBI.has(w)) out += `<span class="t">${w}</span>`;
      else if (/^[A-Z]/.test(w)) out += `<span class="t">${w}</span>`;
      else out += esc(w);
      if (m[6]) out += esc(m[6]);
    } else out += esc(m[7]);
  }
  return out;
}
const CKW = {
  cs: 'abstract as base bool break byte case catch char class const continue decimal default delegate do double else enum event explicit false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using var virtual void volatile while async await get set',
  kt: 'abstract actual annotation as break by catch class companion const constructor continue crossinline data delegate do dynamic else enum expect external false field file final finally for fun get if import in infix init inline inner interface internal is lateinit noinline null object open operator out override package param private property protected public receiver reified return sealed set setparam super suspend tailrec this throw true try typealias typeof val value var vararg when where while it',
  java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new null package private protected public return short static super switch synchronized this throw throws transient true false try var void volatile while',
  cpp: 'auto bool break case catch char class const constexpr continue default delete do double else enum explicit extern false float for friend if inline int long namespace new nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while std string vector size_t',
};
const CCTL = new Set('if else for foreach while do switch case break continue return throw try catch finally goto using import namespace package when'.split(' '));
function hlC(code, lang) {
  const kw = new Set((CKW[lang] || CKW.cs).split(' '));
  const re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(@"(?:[^"]|"")*"|\$?"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])')|(^\s*#\s*\w+[^\n]*)|(\[[A-Z]\w*(?:\([^\]\n]*\))?\]|@[A-Z]\w*)|(\b\d+(?:\.\d+)?[fFdDmMLl]?\b)|([A-Za-z_]\w*)(\s*[(<])?|(\s+|[^\w\s]+)/gm;
  let out = '', m;
  while ((m = re.exec(code))) {
    if (m[1]) out += `<span class="c">${esc(m[1])}</span>`;
    else if (m[2]) out += `<span class="s">${esc(m[2])}</span>`;
    else if (m[3]) out += `<span class="d">${esc(m[3])}</span>`;
    else if (m[4]) out += `<span class="d">${esc(m[4])}</span>`;
    else if (m[5]) out += `<span class="n">${m[5]}</span>`;
    else if (m[6]) {
      const w = m[6];
      if (kw.has(w)) out += `<span class="${CCTL.has(w) ? 'k2' : 'k'}">${w}</span>`;
      else if (m[7] && m[7].trim() === '(') out += `<span class="f">${w}</span>`;
      else if (/^[A-Z]/.test(w)) out += `<span class="t">${w}</span>`;
      else out += esc(w);
      if (m[7]) out += esc(m[7]);
    } else out += esc(m[8]);
  }
  return out;
}
function langOf(name) { const e = (String(name).match(/\.(\w+)$/) || [])[1] || S.course; return { py: 'py', cs: 'cs', java: 'java', kt: 'kt', kts: 'kt', cpp: 'cpp', h: 'cpp', hpp: 'cpp', txt: 'text', md: 'text', csv: 'text', ini: 'text', cfg: 'text', toml: 'text', xml: 'xml', json: 'text', pro: 'text' }[e] || 'text'; }
function hlXml(code) {
  return esc(code).replace(/(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?)([\w.:-]+)|([\w.:-]+)(=)(&quot;[^&]*?&quot;|"[^"\n]*")|(\/?&gt;)/g, (m, cm, lt, tag, an, eq, av, gt) => {
    if (cm) return `<span class="c">${cm}</span>`; if (lt) return `${lt}<span class="k">${tag}</span>`; if (an) return `<span class="${/^android:|^app:|^tools:|^xmlns/.test(an) ? 'd' : 'f'}">${an}</span>${eq}<span class="s">${av}</span>`; return m; });
}
function hl(code, lang) { if (lang === 'py') return hlPy(code); if (lang === 'xml') return hlXml(code); if (lang === 'text') return esc(code); return hlC(code, lang === 'kotlin' ? 'kt' : lang); }
function fileIco(name) {
  const n = String(name);
  if (/\.sql$/.test(n)) return '<span class="fi sql">🗄</span>'; if (/\.php$/.test(n)) return '<span class="fi php">php</span>'; if (/\.(html?)$/.test(n)) return '<span class="fi xml">&lt;/&gt;</span>'; if (/\.kts?$/.test(n)) return '<span class="fi kt">K</span>'; if (/\.xml$/.test(n)) return '<span class="fi xml">&lt;/&gt;</span>'; if (/\.py$/.test(n)) return '<span class="fi py">🐍</span>'; if (/\.cs$/.test(n)) return '<span class="fi cs">C#</span>'; if (/\.java$/.test(n)) return '<span class="fi java">J</span>';
  if (/\.(cpp|h|hpp)$/.test(n)) return '<span class="fi cpp">C++</span>'; if (/\.(txt|md|csv)$/.test(n)) return '<span class="fi txt">≡</span>'; return '<span class="fi txt">📄</span>';
}
const isTestName = f => /(^|\/)test[^/]*$|_test\.\w+$|Tests?\.\w+$|_tests?\.\w+$/.test(f);
function codeBlock(code, o = {}) {
  const lines = code.split('\n'); const hlines = hl(code, o.lang || langOf(o.title || 'x.' + CINFO[S.course].ext)).split('\n');
  const gut = lines.map((_, i) => `<div>${i === 0 && o.run ? `<span class="rg" data-act="${o.run}" data-a="${o.runArg || ''}" title="Run">▶</span>` : ''}${i + 1}</div>`).join('');
  const body = hlines.map((h, i) => `<div class="ln" data-ln="${i}">${h || ' '}</div>`).join('');
  const title = o.title || 'main.' + CINFO[S.course].ext;
  return `<div class="code ${o.cls || ''}">${o.head !== false ? `<div class="code-head">${fileIco(title)} <span>${esc(title)}</span>${isTestName(title) ? `<span class="chip tst">🧪</span>` : ''}<span class="sp"></span>${o.right || ''}</div>` : ''}<div class="code-body"><div class="gutter">${gut}</div><div class="lines">${body}</div></div></div>`;
}
// kolejność plików: najpierw testowany kod, potem testy
const fileOrder = files => Object.keys(files).sort((a, b) => isTestName(a) - isTestName(b));
function filesBlock(key, files, o = {}) {
  const names = fileOrder(files); const cur = V.ftab[key] && files[V.ftab[key]] !== undefined ? V.ftab[key] : (o.main && files[o.main] !== undefined ? o.main : names[0]);
  if (names.length === 1) return codeBlock(files[cur], Object.assign({ title: cur }, o));
  return `<div class="code-files">${fileTabs(key, names, cur)}${codeBlock(files[cur], Object.assign({ title: cur }, o))}</div>`;
}
function fileTabs(key, names, cur) { return `<div class="ftabs">${names.map(f => `<button class="ftab ${f === cur ? 'on' : ''}" data-act="ftab" data-a="${key}|${esc(f)}">${fileIco(f)} ${esc(f)}</button>`).join('')}</div>`; }

/* ===== running: test results window (Eksplorator testów / Run) and the console ===== */
const engine = () => window.ENG && ENG[S.course];
const E = { script: (f, m, s) => engine().script(f, m, s) };
function engBadge() { const e = engine(); const st = e ? e.state : 'none'; return st === 'loading' ? `<span class="chip">⏳ ${tr('rtLoading')}</span>` : st === 'fail' ? `<span class="chip bad">⚠ ${tr('rtFail')}</span>` : st === 'busy' ? '<span class="chip">⏳</span>' : ''; }
function wireEngine() { Object.values(window.ENG || {}).forEach(e => e.onState && e.onState(() => { document.querySelectorAll('.engst').forEach(x => { x.innerHTML = engBadge(); }); const sb = document.querySelector('.statusbar .rt'); if (sb && engine()) sb.innerHTML = engine().state === 'loading' ? '⏳ ' + tr('rtLoading') : '⚙ ' + engine().label; })); }
function errHint(name) { if (!name) return ''; const h = tr('hint_' + name); return h !== 'hint_' + name ? `<div class="errhint"><i class="cpy"></i> ${h}</div>` : ''; }
const stIco = s => (s === 'pass' ? '<i class="ti ok">✔</i>' : s === 'skip' ? '<i class="ti sk">⊘</i>' : s === 'error' ? '<i class="ti er">!</i>' : '<i class="ti bad">✘</i>');
const testFileOf = (files, fallback) => Object.keys(files || {}).find(isTestName) || fallback || 'tests';
/* res = { tests, err, file, line, tb } (brief or full). o: { title, files, live } */
function testWin(res, o = {}) {
  res = res || { tests: [] };
  const ts = res.tests || []; const s = KCheck.summary(res);
  const ide = ideOf(); const pl = S.lang === 'pl';
  const tf = testFileOf(o.files, o.title);
  const ms = ts.reduce((a, x) => a + (x.ms || 0), 0);
  const groups = {}; ts.forEach(x => { const g = x.cls || tf.replace(/\.\w+$/, ''); (groups[g] = groups[g] || []).push(x); });
  const failed = ts.filter(x => x.status === 'fail' || x.status === 'error');
  const bad = s.fail > 0 || res.err;
  const state = res.err ? tr('twErr') : !s.n ? tr('twNone') : bad ? tr('twFailed', { f: s.fail, p: s.pass, n: s.n }) : tr('twPassed', { n: s.n });
  const tree = Object.entries(groups).map(([g, xs]) => { const gb = xs.some(x => x.status === 'fail' || x.status === 'error'); return `<li class="tg">${stIco(gb ? 'fail' : 'pass')}<b>${esc(g)}</b><ul>${xs.map(x => `<li class="tt-${x.status}">${stIco(x.status)}<span class="tn">${esc(x.name)}</span>${o.live ? `<span class="tms">${x.ms || 0} ms</span>` : ''}${x.msg && (x.status !== 'pass') ? `<div class="tmsg">${esc(x.msg)}${x.file ? ` <span class="muted">(${esc(x.file)}:${x.line})</span>` : ''}</div>` : ''}</li>`).join('')}</ul></li>`; }).join('');
  const errBox = res.err ? `<pre class="err tw-err">${esc(res.tb || res.err)}${errWhere(res)}</pre>${errHint(res.etype || String(res.err).split(':')[0])}` : '';
  const head = ide === 'vs'
    ? `<div class="tw-h vs"><span class="tw-t">🧪 ${pl ? 'Eksplorator testów' : 'Test Explorer'}</span><span class="sp"></span><span class="engst">${engBadge()}</span>${o.rerun ? `<button class="btn sm ghost" data-act="${o.rerun}" title="${pl ? 'Uruchom wszystkie testy' : 'Run All Tests'}">▶▶</button>` : ''}</div>
       <div class="tw-sum vs"><span>${pl ? 'Testy' : 'Tests'}: <b>${s.n}</b></span><span class="okc">✔ ${s.pass}</span><span class="badc">✘ ${s.fail}</span>${s.skip ? `<span>⊘ ${s.skip}</span>` : ''}<span class="sp"></span><span class="muted">${pl ? 'Czas trwania' : 'Duration'}: ${ms} ms</span></div>`
    : `<div class="tw-h jb"><span class="tw-t">▶ Run:</span> <b>${esc(ide === 'pycharm' ? (o.fw === 'pytest' ? 'pytest' : 'Python tests') : 'JUnit')} in ${esc(tf)}</b><span class="sp"></span><span class="engst">${engBadge()}</span>${o.rerun ? `<button class="btn sm ghost" data-act="${o.rerun}" title="Rerun">↻</button>` : ''}</div>
       <div class="tw-sum jb ${bad ? 'bad' : s.n ? 'ok' : ''}">${bad ? '✘' : s.n ? '✔' : '•'} ${esc(state)}${o.live ? ` – ${ms} ms` : ''}</div>`;
  const detail = failed.length && ide === 'vs' ? `<div class="tw-det"><b>${pl ? 'Podsumowanie szczegółów testu' : 'Test Detail Summary'}</b>${failed.slice(0, 3).map(x => `<div>✘ <b>${esc(x.name)}</b><br><span class="mono">${esc(x.msg || '')}</span></div>`).join('')}</div>` : '';
  return `<div class="tw tw-${ide}">${head}<div class="tw-body"><ul class="ttree"><li class="tg root">${stIco(bad ? 'fail' : 'pass')}<b>${esc(ide === 'vs' ? solName() + '.Tests' : 'Test Results')}</b><ul>${tree}</ul></li></ul>${errBox}${detail}</div></div>`;
}
// miejsce błędu pod komunikatem: Python – „File …, line …”; C# – ślad stosu .NET (błędy kompilacji mają już plik i linię)
function errWhere(r) {
  if (!r.file || r.tb) return '';
  if (S.course === 'py') return `\n  File "${esc(r.file)}", line ${r.line}`;
  if (S.course === 'java' || S.course === 'cpp') return '';
  if (/\(\d+,\d+\)/.test(r.err) || !r.line) return '';
  return `\n   at ${esc(r.file.replace(/\.\w+$/, ''))} in ${esc(projDir())}\\${esc(r.file)}:line ${r.line}`;
}
function consoleWin(r, o = {}) {
  const cs = S.course === 'cs' || S.course === 'cpp';
  const cmd = S.course === 'py' ? `python ${o.main || 'main.py'}` : S.course === 'cpp' ? `.\\x64\\Debug\\Kapi.exe` : cs ? 'dotnet run' : S.course === 'java' ? `"C:\\Program Files\\Java\\jdk-21\\bin\\java.exe" -Dfile.encoding=UTF-8 -classpath out\\production\\${solName()} ${(o.main || 'Main.java').replace(/\.java$/, '')}` : o.main || 'program';
  let h = `<span class="cmd">${esc(promptStr())}${esc(cmd)}</span>\n${esc(r.out || '')}`;
  if (r.err) h += `<span class="err">${esc(r.tb || r.err)}${errWhere(r)}</span>\n`;
  const code = S.course === 'cpp' ? (r.exitCode !== undefined ? r.exitCode : r.err ? 3 : 0) : r.err ? (cs ? (r.phase === 'compile' ? 1 : -532462766) : 1) : 0;
  const exe = S.course === 'cpp' ? `${esc(projDir())}\\x64\\Debug\\Kapi.exe` : `${esc(projDir())}\\bin\\Debug\\net8.0\\${solName()}.exe`;
  h += cs ? (r.phase === 'compile' ? `\n<span class="fin">${S.lang === 'pl' ? 'Kompilacja nie powiodła się. Napraw błędy i uruchom ponownie.' : 'The build failed. Fix the build errors and run again.'}</span>` : `\n<span class="fin">${exe} (process 4242) exited with code ${code}.</span>`) : `\n<span class="fin">Process finished with exit code ${code}</span>`;
  return `<div class="run"><div class="run-h"><span class="ri">▶</span> ${tr('runTitle')}: <b>${esc((o.main || 'main').replace(/\.\w+$/, ''))}</b><span class="sp"></span><span class="engst">${engBadge()}</span></div><pre class="run-out">${h}</pre>${r.err ? errHint(r.etype) : ''}</div>`;
}
const projDir = () => (ideOf() === 'pma' ? 'C:\\xampp\\htdocs\\kapi' : ideOf() === 'vs' ? 'C:\\Users\\Kapi\\source\\repos\\' + solName() : ideOf() === 'intellij' ? 'C:\\Users\\Kapi\\AndroidStudioProjects\\' + solName() : 'C:\\Users\\Kapi\\PycharmProjects\\' + solName());
const promptStr = () => `PS ${projDir()}> `;
const busyWin = () => `<div class="tw tw-${ideOf()}"><div class="tw-h"><span class="tw-t">⏳ ${tr('runningTests')}</span><span class="sp"></span><span class="engst">${engBadge()}</span></div></div>`;
const norm = s => (s || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '');

/* ===== view state ===== */
const V = { view: 'welcome', ci: 0, li: 0, phase: 'theory', ti: 0, tabs: [], open: {}, drawer: false, ans: {}, ftab: {}, exrun: {} };
function openLesson(ci, li, phase = 'theory') {
  V.view = 'lesson'; V.ci = ci; V.li = li; V.phase = phase; V.ti = firstUndone(course()[ci].lessons[li]); V.ans = {}; V.exrun = {};
  const key = ci + ':' + li; if (!V.tabs.includes(key)) V.tabs.push(key); if (V.tabs.length > 6) V.tabs.shift();
  V.open[course()[ci].id] = true; V.drawer = false; render(); scrollTop();
}
function firstUndone(L) { const ts = stageTasks(L); const i = ts.findIndex(t => !(S.done[t.id] && S.done[t.id].ok)); return i < 0 ? 0 : i; }
function go(view) { V.view = view; V.drawer = false; render(); scrollTop(); }
const scrollTop = () => { const e = document.querySelector('.editor-scroll'); if (e) e.scrollTop = 0; };

/* ===== render frame ===== */
function render() {
  stopAllScenes();
  document.body.className = `${S.theme} ${S.mode} ide-${ideOf()} c-${S.course}`;
  document.documentElement.lang = S.lang;
  if (!S.onboarded) { document.getElementById('app').innerHTML = frame(onboardView()); return; }
  document.getElementById('app').innerHTML = frame(mainView());
  afterRender();
}
function renderMain() { stopAllScenes(); const m = document.querySelector('.editor-scroll'); if (!m) return render(); const sc = m.scrollTop; m.innerHTML = mainView(); m.scrollTop = sc; afterRender(); const t = document.querySelector('.tabs'); if (t) t.outerHTML = tabsHtml(); const tr2 = document.getElementById('proj'); if (tr2) tr2.innerHTML = treeHtml(); const sb = document.querySelector('.statusbar'); if (sb) sb.outerHTML = statusHtml(); }
function modeBtn() { return `<button class="tb-btn" data-act="mode" title="${S.mode === 'dark' ? tr('modeLight') : tr('modeDark')}" aria-label="${S.mode === 'dark' ? tr('modeLight') : tr('modeDark')}">${S.mode === 'dark' ? '☀️' : '🌙'}</button>`; }
function langSeg() { return `<div class="seg" role="group" aria-label="language"><button class="${S.lang === 'pl' ? 'on' : ''}" data-act="lang" data-a="pl">PL</button><button class="${S.lang === 'en' ? 'on' : ''}" data-act="lang" data-a="en">EN</button></div>`; }
const IDE_NAME = { vs: 'Visual Studio 2022', pycharm: 'PyCharm', intellij: 'Android Studio', pma: 'Visual Studio Code' };
function frame(inner) {
  const C = course(); const ide = ideOf();
  const proj = V.view === 'lesson' && C[V.ci] ? chName(C[V.ci]) : solName();
  const ob = S.onboarded;
  const menu = tr(ide === 'vs' ? 'vsMenu' : 'jbMenu').map(m => `<span>${m}</span>`).join('');
  const navBtns = ob ? `<button class="tb-btn ${V.view === 'sandbox' ? 'on' : ''}" data-act="go" data-a="sandbox" title="${tr('sandbox')}">🏖️</button><button class="tb-btn ${V.view === 'profile' ? 'on' : ''}" data-act="go" data-a="profile" title="${tr('profile')}">🏅</button><button class="tb-btn" data-act="progress" title="${tr('progress')}">💾</button><button class="tb-btn ${V.view === 'teacher' ? 'on' : ''}" data-act="go" data-a="teacher" title="${tr('teacher')}">🧑‍🏫</button>` : '';
  const titlebar = `<header class="titlebar">
 <button class="tb-btn menu-btn" data-act="drawer" aria-label="menu">☰</button>
 <button class="tb-logo" data-act="go" data-a="welcome"><span class="lg">${logoSvg()}</span><span class="tb-name">KapiPasta - ${tr('appShort')}</span></button>
 <nav class="menubar desk-only">${menu}</nav>
 ${ide === 'vs' ? `<span class="vs-search desk-only">🔍 ${S.lang === 'pl' ? 'Wyszukaj (Ctrl+Q)' : 'Search (Ctrl+Q)'}</span><span class="tb-proj desk-only">${esc(solName())}</span>` : `<span class="vs-search desk-only">🔍 ${S.lang === 'pl' ? 'Szukaj wszędzie' : 'Search Everywhere'} (Shift Shift)</span><span class="tb-proj desk-only">${esc(proj)}</span>`}
 <span class="tb-sp"></span>
 ${langSeg()}${modeBtn()}
 ${ob ? `<button class="tb-btn" data-act="settings" title="${tr('settings')}">⚙️</button>` : ''}
</header>`;
  const runLbl = ide === 'pma' ? `▶ ${tr('run')}` : ide === 'vs' ? `▶ ${S.lang === 'pl' ? 'Uruchom' : 'Start'}` : '▶ Run';
  const cfg = ide === 'pma' ? `<span class="vt-dd desk-only">🖥️ Apache: localhost</span><span class="vt-dd desk-only">📁 htdocs/kapi</span>` : ide === 'vs' ? `<span class="vt-dd desk-only">Debug ▾</span><span class="vt-dd desk-only">Any CPU ▾</span>` : `<span class="vt-dd desk-only">📱 app ▾</span><span class="vt-dd desk-only">🤖 Medium Phone API 35 ▾</span>`;
  const vsTool = ob ? `<div class="vstool">${cfg}<button class="vt-run" data-act="runcur">${runLbl}</button><span class="vt-dd desk-only">${esc(fwLabel())}</span><span class="vt-sep"></span>${navBtns}<span class="tb-sp"></span><button class="tb-btn" data-act="go" data-a="welcome" title="Home">🏠</button></div>` : '';
  const tree = ob ? `<aside class="project ${V.drawer ? 'show' : ''}" id="proj">${treeHtml()}</aside>` : '';
  const kapi = ob ? `<aside class="kapi-panel"><div class="pane-title"><span><i class="cpy"></i> Kapi Assistant</span></div><div class="kp-body" id="kp">${kapiInner()}</div></aside>` : '';
  const main = `<div class="main-col">${ob ? tabsHtml() : ''}<div class="editor-scroll">${inner}</div></div>`;
  const ws = `<div class="workspace">${tree}${main}${kapi}</div>`;
  return `<div id="ide">${titlebar}${vsTool}${ws}${statusHtml()}<footer><a href="https://cappysoft.pl" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${tr('footer')}</a></footer></div>`;
}
function fwLabel() { return CINFO[S.course].fw; }
function statusHtml() {
  const lv = levelOf(S.xp); const ide = ideOf();
  const left = ide === 'vs' ? `<span class="it">✔ ${S.lang === 'pl' ? 'Gotowe' : 'Ready'}</span>` : `<span class="it">${esc(solName())} › ${V.view === 'lesson' && course()[V.ci] ? esc(fname(V.ci, V.li, course()[V.ci].lessons[V.li])) : 'README.md'}</span>`;
  return `<div class="statusbar">
 ${left}
 ${S.onboarded ? `<span class="it">⭐ ${tr('level')} ${lv.lv} · ${esc(lvTitle(lv.lv))}</span>
 <span class="it"><span class="xpbar"><i style="width:${Math.round(lv.cur / lv.need * 100)}%"></i></span> ${S.xp} XP</span>
 <span class="it">🔥 ${S.streak.n}</span>
 <span class="it" id="apptime" title="${esc(tr('appTime'))}">🕒 ${fmtDur(appSecNow())}</span>
 <span class="it" id="appleaves" title="${esc(tr('appLeaves'))}">🚪 ${S.leaves || 0}</span>
 <span class="it" id="appclip" title="${esc(tr('clipTip'))}">📋 ${clipAll().c}/${clipAll().p}</span>
 <span class="it" id="apprc" title="${esc(tr('rcTip'))}">🖱️ ${S.rcA || 0}</span>
 <span class="it">🎯 ${tr('daily')} ${Math.min(S.today.d === todayStr() ? S.today.xp : 0, 50)}/50</span>` : ''}
 <span class="tb-sp"></span><span class="it desk-only rt">⚙ ${esc(engine() ? engine().label : CINFO[S.course].name)}</span><span class="it desk-only">UTF-8</span><span class="it desk-only">${ide === 'vs' ? 'CRLF' : 'LF'}</span><span class="it desk-only">${IDE_NAME[ide]}</span>
</div>`;
}
function tabsHtml() {
  const C = course();
  const t = [`<button class="tab ${V.view === 'welcome' ? 'on' : ''}" data-act="go" data-a="welcome">🏠 ${S.lang === 'pl' ? 'Strona startowa' : 'Start Page'}</button>`];
  V.tabs.forEach(k => { const [ci, li] = k.split(':').map(Number); const L = C[ci] && C[ci].lessons[li]; if (!L) return; const on = V.view === 'lesson' && V.ci === ci && V.li === li;
    t.push(`<button class="tab ${on ? 'on' : ''}" data-act="lesson" data-a="${k}">${fileIco('.' + CINFO[S.course].ext)}<span class="tnm" title="${esc(fname(ci, li, L))}">${esc(fname(ci, li, L))}</span><span class="x" data-act="closetab" data-a="${k}">✕</span></button>`); });
  if (V.view === 'sandbox') t.push(`<button class="tab on">🏖️ ${tr('sandbox')}</button>`);
  if (V.view === 'profile') t.push(`<button class="tab on">🏅 BADGES.md</button>`);
  if (V.view === 'teacher') t.push(`<button class="tab on">🧑‍🏫 ${S.lang === 'pl' ? 'nauczyciel' : 'teacher'}</button>`);
  return `<div class="tabs">${t.join('')}</div>`;
}
function treeHtml() {
  const C = course(); const ide = ideOf();
  const title = ide === 'vs' ? tr('solExp') : ide === 'pma' ? (S.lang === 'pl' ? 'Kurs' : 'Course') : 'Project';
  let h = `<div class="pane-title"><span>${title}</span><span class="chip">${tr('st' + S.stage)}</span></div><ul class="tree">`;
  if (ide === 'vs') h += `<li class="open"><div data-act="go" data-a="welcome"><span class="tw">▶</span><span class="sln">⊞</span> <span class="nm"><b>${S.lang === 'pl' ? 'Rozwiązanie' : 'Solution'} „${solName()}”</b> <span class="muted">(2 ${S.lang === 'pl' ? 'projekty' : 'projects'})</span></span></div><ul>`;
  else h += `<li class="open"><div data-act="go" data-a="welcome"><span class="tw">▶</span><span class="sln">📁</span> <span class="nm"><b>${solName()}</b> <span class="muted">${esc(projDir().replace(/\\[^\\]+$/, ''))}</span></span></div><ul>`;
  if (!C.length) return h + `<li><div class="muted">${tr('soonShort')}</div></li></ul></li></ul>`;
  C.forEach((ch, ci) => {
    const p = chapProg(ch), ul = unlocked(ci), open = V.open[ch.id];
    h += `<li class="${open ? 'open' : ''} ${ul ? '' : 'lock'}"><div data-act="${ul ? 'fold' : 'locked'}" data-a="${ch.id}"><span class="tw">▶</span>${ul ? chIcon(ch) : '🔒'} <span class="nm" title="${ci + 1}. ${esc(chName(ch))}">${ci + 1}. ${esc(chName(ch))}</span>${chapStars(ch) ? chapGradeHtml(ch) : `<span class="pct">${Math.round(p.p * 100)}%</span>`}</div>`;
    if (open && ul) {
      h += '<ul>';
      ch.lessons.forEach((L, li) => { const lp = lessonProg(L); const st = lessonStars(L); const sel = V.view === 'lesson' && V.ci === ci && V.li === li;
        h += `<li><div class="${sel ? 'sel' : ''}" data-act="lesson" data-a="${ci}:${li}">${fileIco('.' + CINFO[S.course].ext)}<span class="nm" title="${esc(fname(ci, li, L))}">${esc(fname(ci, li, L))}</span>${st ? starsHtml(st) : `<span class="pct">${lp.d}/${lp.n}</span>`}</div></li>`; });
      h += '</ul>';
    }
    h += '</li>';
  });
  return h + '</ul></li></ul>';
}
function mainView() { switch (V.view) { case 'lesson': return lessonView(); case 'sandbox': return sandboxView(); case 'profile': return profileView(); case 'teacher': return teacherView(); default: return welcomeView(); } }

/* ===== onboarding ===== */
function stageChoices() { return [1, 2, 3].map(i => `<button class="choice ${S.stage === i ? 'on' : ''}" data-act="setstage" data-a="${i}"><span class="ce">${['🌱', '🚀', '🏆'][i - 1]}</span><b>${tr('st' + i)}</b><small>${tr('st' + i + 'd')}</small></button>`).join(''); }
function themeChoices() { return THEMES.map(x => `<button class="choice ${S.theme === x ? 'on' : ''}" data-act="settheme" data-a="${x}"><span class="ce">${THICO[x]}</span><b>${tr('th_' + x)}</b><small>${tr('th_' + x + 'd')}</small></button>`).join(''); }
function courseCards(big) {
  return `<div class="ccards ${big ? 'big' : ''}">${COURSE_IDS.map(cid => { const I = CINFO[cid]; const ok = hasCourse(cid); const p = courseProg(cid);
    return `<button class="ccard2 ${S.course === cid ? 'on' : ''} ${ok ? '' : 'soon'}" data-act="setcourse" data-a="${cid}"><span class="clogo l-${cid}">${I.logo}</span><span class="cinfo"><b>${I.name}</b><small>${esc(typeof I.fw === 'string' ? I.fw : Object.values(I.fw).join(' / '))} · ${IDE_NAME[I.ide]}</small>${ok ? `<span class="pbar"><i style="width:${Math.round(p.p * 100)}%"></i></span><small class="muted">${p.d}/${p.n} · ${p.xp} XP</small>` : `<small class="soon-l">🚧 ${tr('soon')}</small>`}</span></button>`; }).join('')}</div>`;
}
function cppFwChoices() { return ''; if (S.course !== 'cpp') return ''; return `<div class="choices">${Object.entries(CINFO.cpp.fw).map(([k, n]) => `<button class="choice ${S.cppfw === k ? 'on' : ''}" data-act="setcppfw" data-a="${k}"><span class="ce">🧪</span><b>${n}</b><small>${tr('fw_' + k)}</small></button>`).join('')}</div>`; }
function onboardView() {
  return `<div class="doc"><div class="banner">${capy({ size: 160, mood: 'wow' })}<div><h1>${tr('tagline')}</h1><p>${tr('intro')}</p></div></div>
<div class="readme"><label class="lbl">${tr('yourName')}</label><input class="inp" id="ob-name" maxlength="30" placeholder="${tr('namePh')}" value="${esc(S.name)}">
<label class="lbl">${tr('yourClass')}</label><input class="inp" id="ob-cls" maxlength="12" placeholder="${tr('classPh')}" value="${esc(S.cls)}">
<h3 style="margin-top:16px">${tr('chooseCourse')}</h3>${courseCards(true)}${cppFwChoices()}
<h3 style="margin-top:16px">${tr('chooseStage')}</h3><div class="choices">${stageChoices()}</div>
<h3 style="margin-top:16px">${tr('chooseTheme')}</h3><div class="choices">${themeChoices()}</div>
<div class="row-btns" style="justify-content:space-between;margin-top:18px"><button class="btn ghost" data-act="teacherstart">${tr('teacherLink')}</button><button class="btn pri" data-act="startapp">${tr('start')}</button></div></div></div>`;
}

/* ===== welcome ===== */
function welcomeView() {
  const C = course(), lv = levelOf(S.xp);
  const tx = S.today.d === todayStr() ? S.today.xp : 0;
  const cols = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#00897b', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60', '#6d4c41', '#546e7a', '#26a69a', '#5c6bc0', '#ef6c00', '#7cb342'];
  let next = null; C.some((ch, ci) => unlocked(ci) && ch.lessons.some((L, li) => { const p = lessonProg(L); if (p.d < p.n) { next = [ci, li]; return true; } }));
  return `<div class="doc welcome">
<div class="banner">${capy({ size: 130 })}<div style="flex:1"><h1>${tr('hello', { name: esc(S.name || 'Kapi') })}</h1><div class="muted">${tr('kapiSays')} ${pick(tr('tips'))}</div>
${next ? `<div class="row-btns"><button class="btn pri" data-act="lesson" data-a="${next[0]}:${next[1]}">▶ ${esc(C[next[0]].lessons[next[1]].title)}</button></div>` : ''}</div>
<div class="ring" style="--p:${Math.min(100, tx * 2)}"><span>${Math.min(tx, 50)}/50</span></div></div>
<h2>🧭 ${tr('chooseCourse')}</h2>${courseCards()}${cppFwChoices()}
${C.length ? `<div class="statgrid">
 <div class="stat"><div class="l">⭐ ${tr('level')} ${lv.lv}</div><div class="v">${esc(lvTitle(lv.lv))}</div><div class="xpbar" style="width:100%;margin-top:6px"><i style="width:${Math.round(lv.cur / lv.need * 100)}%"></i></div></div>
 <div class="stat"><div class="l">💎 XP</div><div class="v">${S.xp}</div></div>
 <div class="stat"><div class="l">🔥 ${tr('streak')}</div><div class="v">${S.streak.n}</div></div>
 <div class="stat"><div class="l">🏅 ${tr('badges')}</div><div class="v">${Object.keys(S.badges).length}</div></div>
 <div class="stat" title="${esc(tr('appTimeD'))}"><div class="l">🕒 ${tr('appTime')}</div><div class="v" data-cnt="apptime">${fmtDur(appSecNow())}</div></div>
 <div class="stat" title="${esc(tr('appLeavesD'))}"><div class="l">🚪 ${tr('appLeaves')}</div><div class="v" data-cnt="leaves">${S.leaves || 0}</div></div><div class="stat" title="${esc(tr('clipTip'))}"><div class="l">📋 ${tr('clipCnt')}</div><div class="v" data-cnt="clip">${clipHtml()}</div></div><div class="stat" title="${esc(tr('rcTip'))}"><div class="l">🖱️ ${tr('rcCnt')}</div><div class="v" data-cnt="rclick">${rcHtml()}</div></div>
</div>
<div class="quick">
 <button class="qk" data-act="go" data-a="sandbox"><span class="e">🏖️</span><span><b>${tr('sandbox')}</b><small>${tr('sandboxD')}</small></span></button>
 <button class="qk" data-act="go" data-a="profile"><span class="e">🏅</span><span><b>${tr('profile')}</b><small>${tr('profileD')}</small></span></button>
 <button class="qk" data-act="progress"><span class="e">💾</span><span><b>${tr('progress')}</b><small>${tr('progressD')}</small></span></button>
 <button class="qk" data-act="go" data-a="teacher"><span class="e">🧑‍🏫</span><span><b>${tr('teacher')}</b><small>${tr('teacherD')}</small></span></button>
</div>
<div><h2>📁 ${W().ch} – ${esc(CINFO[S.course].name)}</h2><div class="projlist">${C.map((ch, ci) => { const p = chapProg(ch), ul = unlocked(ci);
  return `<button class="proj ${ul ? '' : 'lk'}" data-act="${ul ? 'opench' : 'locked'}" data-a="${ci}"><span class="pi" style="background:${cols[ci % cols.length]}">${ul ? chIcon(ch) : '🔒'}</span><span style="flex:1;min-width:0"><span class="pn">${W().ch} ${ci + 1}: ${esc(chName(ch))}</span><br><span class="pp">${esc(ch.topic)}</span></span><span class="pb"><span class="pbar"><i style="width:${Math.round(p.p * 100)}%"></i></span><small class="muted">${p.d}/${p.n}</small>${chapGradeHtml(ch, true)}</span></button>`; }).join('')}</div></div>`
  : `<div class="readme soonbox">${capy({ size: 110, mood: 'think' })}<div><h2>🚧 ${tr('soonTitle', { c: CINFO[S.course].name })}</h2><p>${tr('soonText')}</p><div class="row-btns">${COURSE_IDS.filter(hasCourse).map(c => `<button class="btn pri" data-act="setcourse" data-a="${c}">${CINFO[c].name} →</button>`).join('')}</div></div></div>`}</div>`;
}

/* ===== lesson ===== */
function lessonView() {
  const C = course(), ch = C[V.ci], L = ch && ch.lessons[V.li]; if (!L) { V.view = 'welcome'; return welcomeView(); }
  const ts = stageTasks(L), lp = lessonProg(L);
  const head = `<div class="crumb">// ${esc(chName(ch))} › ${esc(fname(V.ci, V.li, L))}</div><h1>${chIcon(ch)} ${W().les} ${V.ci + 1}.${V.li + 1}: ${esc(L.title)}</h1>
<div class="lesson-nav"><button class="${V.phase === 'theory' ? 'on' : ''}" data-act="phase" data-a="theory">📖 ${tr('theory')}</button><button class="${V.phase !== 'theory' ? 'on' : ''}" data-act="phase" data-a="tasks">🧩 ${tr('tasks')} (${lp.d}/${lp.n})</button></div>`;
  if (V.phase === 'theory') {
    const exs = L.ex.filter(e => !e.lvl || e.lvl <= S.stage);
    let h = `<div class="readme">${L.theory}</div>`;
    if (L.more) h += S.stage >= 2 ? `<div class="readme more"><b>${tr('more')}</b>${L.more}</div>` : `<details class="readme more"><summary>${tr('more')}</summary>${L.more}</details>`;
    exs.forEach((ex, i) => {
      const k = 'ex' + i;
      h += `<h3>🧪 ${tr('example')} ${i + 1}</h3>`;
      const runBtns = `<button class="btn sm ghost" data-act="tryex" data-a="${i}" title="${esc(tr('tryIt'))}">✏️</button><button class="btn sm" data-act="runex" data-a="${i}" style="color:var(--ok)">▶ ${ex.main ? tr('runProg') : tr('runTests')}</button>`;
      h += filesBlock(L.id + '-' + k, ex.files, { right: runBtns, main: ex.main });
      const live = V.exrun[k];
      h += `<div id="exout-${i}">${live ? (live.busy ? busyWin() : ex.main ? consoleWin(live.r, { main: ex.main }) : testWin(live.r, { files: ex.files, live: true, fw: ex.fw, rerun: 'runex' })) : ex.main ? consoleWin({ out: ex.out, err: ex.err }, { main: ex.main }) : ex.res ? testWin(ex.res, { files: ex.files, fw: ex.fw }) : ''}</div>`;
      if (ex.scene) h += `<div class="scene-head"><i class="cpy"></i> Kapi Preview</div>` + renderScene(ex.scene, ex);
    });
    h += `<div class="row-btns"><button class="btn pri" data-act="phase" data-a="tasks">${tr('toTasks', { n: ts.length })}</button></div>`;
    return `<div class="doc">${head}${h}</div>`;
  }
  if (V.phase === 'done') return `<div class="doc">${head}${doneView(L)}</div>`;
  if (!ts.length) return `<div class="doc">${head}<p class="muted">—</p></div>`;
  if (V.ti >= ts.length || V.ti < 0) V.ti = 0;
  const t = ts[V.ti];
  const dots = ts.map((x, i) => { const d = S.done[x.id]; return `<i class="${d && d.ok ? 'ok' : d && d.tries ? 'fail' : ''} ${i === V.ti ? 'cur' : ''}" data-act="gotask" data-a="${i}" title="${i + 1}"></i>`; }).join('');
  return `<div class="doc">${head}<div class="tprog">${dots}</div>${taskView(t, ts)}</div>`;
}
const TICO = t => ({ quiz: t.kind === 'res' ? '🧪' : t.kind === 'out' ? '🖥️' : '❓', fill: '✍️', bug: '🐞', code: t.kind === 'tests' ? '🧪' : '🛠️' }[t.t]);
function typeChip(t) { const k = t.t === 'quiz' ? (t.kind === 'res' ? 't_quizRes' : t.kind === 'out' ? 't_quiz' : 't_quizGen') : t.t === 'code' ? (t.kind === 'tests' ? 't_tests' : 't_impl') : 't_' + t.t; return `<span class="chip acc">${TICO(t)} ${tr(k)}</span>`; }
function seeded(id) { let h = 2166136261; for (const c of id) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return () => { h ^= h << 13; h >>>= 0; h ^= h >> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; }
function editorHtml(id, code, minLines = 8, lang) {
  const nl = Math.max(minLines, code.split('\n').length + 1);
  return `<div class="ed-wrap"><div class="gutter" id="${id}g">${Array.from({ length: nl }, (_, i) => `<div>${i + 1}</div>`).join('')}</div><textarea class="ed" id="${id}" data-lang="${lang || 'py'}" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" rows="${nl}">${esc(code)}</textarea></div>${keysBar(lang)}`;
}
function curSrc(t) { const d = S.drafts[t.id]; return typeof d === 'string' ? d : t.start; }
function taskView(t, ts) {
  const A = V.ans[t.id] || (V.ans[t.id] = {});
  const done = S.done[t.id] && S.done[t.id].ok;
  let h = `<div class="task"><div class="qh">${typeChip(t)}<span class="chip">${tr('q', { i: V.ti + 1, n: ts.length })}</span><span class="chip">${'●'.repeat(t.l)}${'○'.repeat(3 - t.l)}</span>${t.fw === 'pytest' ? '<span class="chip">pytest</span>' : ''}${done ? `<span class="chip" style="color:var(--ok)">✔</span>${taskSec(t.id) ? `<span class="chip" title="${esc(tr('timeSpent'))}">⏱ ${fmtDur(taskSec(t.id))}</span>` : ''}` : `<span class="chip ttimer" id="ttimer" data-id="${t.id}" title="${esc(tr('timeLive'))}">⏱ ${fmtDur(liveSec(t.id))}</span>${awayOf(t.id).n ? `<span class="chip" id="tawaychip" title="${esc(tr('awayLive'))}">👀 ${awayOf(t.id).n}</span>` : ''}`}</div><div class="qt">${t.q}</div>`;
  if (t.t === 'quiz') {
    if (t.files) h += filesBlock(t.id, t.files, { main: t.main });
    else if (t.code) h += codeBlock(t.code, { title: t.file || 'main.' + CINFO[S.course].ext });
    const rnd = seeded(t.id), order = t.opts.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const multi = t.opts.some(o => String(o).includes('\n'));
    h += `<div class="opts ${multi || t.kind ? 'mono' : ''}">${order.map((oi, k) => { const cls = (A.right || done) && isRightOpt(t, oi) ? 'right' : (A.wrong || []).includes(oi) ? 'wrong' : '';
      return `<button class="opt ${cls}" data-act="quiz" data-a="${oi}" ${A.right ? 'disabled' : ''}><span class="lt">${'ABCD'[k]}</span>${multi ? `<pre>${esc(t.opts[oi])}</pre>` : esc(t.opts[oi])}</button>`; }).join('')}</div>`;
  } else if (t.t === 'fill') {
    const fn = t.file; const src = t.files[fn];
    const parts = src.split('___'); let html = '';
    parts.forEach((p, i) => { html += hl(p, langOf(fn)); if (i < parts.length - 1) { const v = A.vals ? A.vals[i] : ''; const w = Math.max(3, (t.answ || [])[i] || 3) + 1;
      html += `<input class="blank ${A.res ? (A.res[i] ? 'okb' : 'badb') : ''}" data-blank="${i}" style="width:${w + 1}ch" value="${esc(v || '')}" autocapitalize="off" autocomplete="off" spellcheck="false" ${A.right ? 'disabled' : ''}>`; } });
    const lines = html.split('\n');
    const rest = Object.assign({}, t.files); delete rest[fn];
    if (Object.keys(rest).length) h += filesBlock(t.id + '-ctx', rest);
    h += `<div class="code"><div class="code-head">${fileIco(fn)} <span>${esc(fn)}</span></div><div class="code-body"><div class="gutter">${lines.map((_, i) => `<div>${i + 1}</div>`).join('')}</div><div class="lines">${lines.map(l => `<div class="ln">${l || ' '}</div>`).join('')}</div></div></div>`;
    if (!A.right) h += `<div class="row-btns"><button class="btn pri" data-act="checkfill">${tr('check')}</button>${(S.done[t.id] && S.done[t.id].tries >= 2) ? `<button class="btn ghost" data-act="revealfill">${tr('showAns')}</button>` : ''}</div>`;
  } else if (t.t === 'bug') {
    if (t.main) { if (t.err) h += `<div class="pybox e">${tr('exTalks')}<br><code>${esc(t.err)}</code></div>`; else h += `<div class="pybox l">${tr('logicBug')}${t.got !== undefined && t.got !== '' ? `<br>${tr('prints')} <code>${esc(t.got).replace(/\n/g, ' ⏎ ')}</code>` : ''}</div>`; }
    else h += testWin(t.res, { files: t.files, fw: t.fw });
    h += `<div class="muted" style="font-size:13px;margin-top:8px">${tr('clickLine', { f: esc(t.file) })}</div>`;
    const rest = Object.assign({}, t.files); delete rest[t.file];
    if (Object.keys(rest).length) h += filesBlock(t.id + '-ctx', rest);
    h += codeBlock(t.files[t.file], { title: t.file, cls: 'bug' }).replace(/<div class="ln" data-ln="(\d+)">/g, (m, n) => `<div class="ln ${A.right && Seal.h(t.id, +n) === t.lh ? 'right' : (A.wrong || []).includes(+n) ? 'wrong' : ''}" data-ln="${n}" data-act="${A.right ? '' : 'bugline'}" data-a="${n}">`);
  } else if (t.t === 'code') {
    const src = curSrc(t);
    if (Object.keys(t.files || {}).length) h += `<div class="ctx-h">${t.kind === 'tests' ? tr('ctxCode') : tr('ctxTests')}</div>` + filesBlock(t.id + '-ctx', t.files);
    h += `<div class="code"><div class="code-head">${fileIco(t.edit)} <span>${esc(t.edit)}</span>${isTestName(t.edit) ? `<span class="chip tst">🧪</span>` : ''}<span class="chip acc">✏️ ${tr('yourFile')}</span><span class="sp"></span><button class="btn sm ghost" data-act="resetcode">${tr('reset')}</button></div>${editorHtml('ed', src, 10, langOf(t.edit))}</div>`;
    h += `<div class="row-btns"><button class="btn" data-act="runcode" style="color:var(--ok)">▶ ${tr('runTests')}</button><button class="btn pri" data-act="checkcode" ${A.busy ? 'disabled' : ''}>${A.busy ? '⏳ ' + tr('checking') : tr('check')}</button>${t.hint ? `<button class="btn ghost" data-act="hint">${tr('hint')}</button>` : ''}${((S.done[t.id] && S.done[t.id].tries >= 2) || done) ? `<button class="btn ghost" data-act="showsol">${tr('showSol')}</button>` : ''}</div>`;
    if (t.kind === 'tests' && (t.mut || []).length) h += `<div class="muted" style="font-size:12.5px">🧬 ${tr('mutInfo', { n: t.mut.length })}</div>`;
    if (A.hint) h += `<div class="pybox l">💡 ${t.hint}</div>`;
    if (A.busy) h += busyWin();
    else if (A.run) h += testWin(A.run, { files: Object.assign({}, t.files, { [t.edit]: src }), live: true, fw: t.fw, rerun: 'runcode' });
    if (A.chk) h += checkReport(t, A.chk);
    if (A.sol) h += `<h3>${tr('solution')}</h3>` + codeBlock(sec(t).sol, { title: t.edit });
  }
  if (A.right || (done && A.showDone)) h += feedback(t, A);
  else if (A.badMsg) h += `<div class="fb badf"><div class="big">🙈 ${A.badMsg}</div>${tr('retry')}</div>`;
  if (done && !A.right) h += `<div class="row-btns"><button class="btn pri" data-act="nexttask">${V.ti === ts.length - 1 ? tr('finish') : tr('next')}</button></div>`;
  return h + '</div>';
}
function checkReport(t, chk) {
  let h = '<div class="tests">';
  chk.msgs.forEach(m => { h += `<div class="trow badt">❌ ${esc(m)}</div>`; });
  (chk.mut || []).forEach((m, i) => { h += `<div class="trow ${m.killed ? 'okt' : 'badt'}">${m.killed ? '🧬✅' : '🧬❌'} ${tr('mutant', { i: i + 1 })}: ${m.killed ? tr('mutKilled') : tr('mutAlive', { d: esc(m.d) })}</div>`; });
  if (chk.ok) h += `<div class="trow okt">✅ ${t.kind === 'tests' ? tr('testsOk') : tr('allOk')}</div>`;
  return h + '</div>';
}
function feedback(t, A) {
  return `<div class="fb good"><div class="big">🎉 ${A.praise || ''} ${A.xp ? `<span class="xpfly">+${A.xp} XP</span>` : ''}</div>${sec(t).why ? `<div><b>${tr('why')}</b> ${sec(t).why}</div>` : ''}${t.t === 'bug' && sec(t).fix ? `<div style="margin-top:6px"><b>${tr('fixIs')}</b> <code>${esc(sec(t).fix.trim())}</code></div>` : ''}
<div class="row-btns"><button class="btn pri" data-act="nexttask">${V.ti === stageTasks(course()[V.ci].lessons[V.li]).length - 1 ? tr('finish') : tr('next')}</button></div></div>`;
}
function keysBar(lang) { const k = lang === 'cpp' ? ['⇥', '{', '}', '(', ')', ';', '[', ']', '=', '"', '.', ',', '<', '>', '::', '<<', '&', S.cppfw === 'gtest' ? 'EXPECT_EQ' : 'Assert::'] : lang === 'py' ? ['⇥', ':', '(', ')', '[', ']', '=', '"', "'", '.', ',', '_', '#', '@', 'self.', 'assert'] : lang === 'java' ? ['⇥', '{', '}', '(', ')', ';', '[', ']', '=', '"', '.', ',', '<', '>', '->', '@Test', 'assert'] : ['⇥', '{', '}', '(', ')', ';', '[', ']', '=', '"', '.', ',', '<', '>', '::', 'Assert']; return `<div class="keys">${k.map(x => `<button data-key="${esc(x)}">${esc(x)}</button>`).join('')}</div>`; }
function doneView(L) {
  const ts = stageTasks(L); const st = starsFor(ts, S.done), first = st.first, perfect = st.perfect;
  const secs = ts.reduce((a, t) => a + taskSec(t.id), 0);
  const C = course(); let nxt = null;
  if (V.li + 1 < C[V.ci].lessons.length) nxt = [V.ci, V.li + 1]; else if (V.ci + 1 < C.length && unlocked(V.ci + 1)) nxt = [V.ci + 1, 0];
  return `<div class="task" style="text-align:center">${capy({ size: 170, mood: 'wow' })}<h1>${tr('done')}</h1><div style="font-size:42px;letter-spacing:4px">${starRow(st.grade)}${perfect ? perfectIco(true) : ''}</div><p style="font-weight:700;margin:4px 0">📝 ${tr('grade')}: ${st.grade}</p>${perfect ? `<p style="font-weight:700;margin:4px 0">🎓 ${tr('perfectTip')}</p>` : ''}
<p class="muted">${tr('accuracy')}: ${first}/${ts.length} · ⏱ ${tr('timeSpent')}: ${fmtDur(secs)}</p>${!perfect ? `<p class="muted" style="font-size:13px">${tr('starsHow')}</p>` : ''}<div class="row-btns" style="justify-content:center">${nxt ? `<button class="btn pri" data-act="lesson" data-a="${nxt[0]}:${nxt[1]}">${tr('nextLesson')}</button>` : ''}<button class="btn" data-act="go" data-a="welcome">${tr('backMap')}</button><button class="btn ghost" data-act="gotask" data-a="0">${tr('again')}</button></div></div>`;
}
function finishLesson() {
  const L = course()[V.ci].lessons[V.li], ts = stageTasks(L);
  if (ts.every(t => S.done[t.id] && S.done[t.id].ok)) { const stars = starsFor(ts, S.done).stars; S.stars[L.id] = Math.max(S.stars[L.id] || 0, stars); checkBadges(); save(); V.phase = 'done'; confetti(); beep('lvl'); kapiSay(pick(tr(starsFor(ts, S.done).perfect ? 'correct' : 'lessonDone')), 'wow'); }
  else { V.ti = firstUndone(L); }
  renderMain(); scrollTop();
}

/* ===== sandbox: own code + own tests ===== */
const SB = { files: null, ftab: null, res: null, out: null, busy: false, fw: 'unittest' };
const SB_DEF = () => ({
  py: { 'kapi.py': S.lang === 'pl' ? 'def ile_pomaranczy(dni):\n    """Kapi zjada 3 pomarańcze dziennie."""\n    return dni * 3\n\n\ndef main():\n    dni = int(input("Ile dni? "))\n    print("Pomarańcze:", ile_pomaranczy(dni))\n\n\nif __name__ == \'__main__\':\n    main()\n' : 'def ile_pomaranczy(dni):\n    """Kapi eats 3 oranges a day."""\n    return dni * 3\n\n\ndef main():\n    dni = int(input("How many days? "))\n    print("Oranges:", ile_pomaranczy(dni))\n\n\nif __name__ == \'__main__\':\n    main()\n',
    'test_kapi.py': 'import unittest\nfrom kapi import ile_pomaranczy\n\n\nclass TestKapi(unittest.TestCase):\n    def test_ile_pomaranczy_dwa_dni_zwraca_6(self):\n        # Arrange\n        dni = 2\n        # Act\n        wynik = ile_pomaranczy(dni)\n        # Assert\n        self.assertEqual(wynik, 6)\n\n    def test_ile_pomaranczy_zero_dni_zwraca_0(self):\n        self.assertEqual(ile_pomaranczy(0), 0)\n\n\nif __name__ == \'__main__\':\n    unittest.main()\n' },
  cs: { 'Kapi.cs': S.lang === 'pl'
      ? 'namespace KapiTesty\n{\n    public class Kapi\n    {\n        // Kapi zjada 3 pomarańcze dziennie\n        public static int IlePomaranczy(int dni)\n        {\n            return dni * 3;\n        }\n    }\n}\n'
      : 'namespace KapiTesty\n{\n    public class Kapi\n    {\n        // Kapi eats 3 oranges a day\n        public static int IlePomaranczy(int dni)\n        {\n            return dni * 3;\n        }\n    }\n}\n',
    'Program.cs': S.lang === 'pl' ? 'using KapiTesty;\n\nConsole.Write("Ile dni? ");\nint dni = int.Parse(Console.ReadLine());\nConsole.WriteLine("Pomarańcze: " + Kapi.IlePomaranczy(dni));\n' : 'using KapiTesty;\n\nConsole.Write("How many days? ");\nint dni = int.Parse(Console.ReadLine());\nConsole.WriteLine("Oranges: " + Kapi.IlePomaranczy(dni));\n',
    'KapiTests.cs': 'using Microsoft.VisualStudio.TestTools.UnitTesting;\n\nnamespace KapiTesty.Tests\n{\n    [TestClass]\n    public class KapiTests\n    {\n        [TestMethod]\n        public void IlePomaranczy_DwaDni_Zwraca6()\n        {\n            // Arrange\n            int dni = 2;\n            // Act\n            int wynik = Kapi.IlePomaranczy(dni);\n            // Assert\n            Assert.AreEqual(6, wynik);\n        }\n\n        [TestMethod]\n        public void IlePomaranczy_ZeroDni_Zwraca0()\n        {\n            Assert.AreEqual(0, Kapi.IlePomaranczy(0));\n        }\n    }\n}\n' },
  java: { 'Kapi.java': S.lang === 'pl'
      ? 'package kapi;\n\npublic class Kapi {\n    // Kapi zjada 3 pomarańcze dziennie\n    public static int ilePomaranczy(int dni) {\n        return dni * 3;\n    }\n}\n'
      : 'package kapi;\n\npublic class Kapi {\n    // Kapi eats 3 oranges a day\n    public static int ilePomaranczy(int dni) {\n        return dni * 3;\n    }\n}\n',
    'Main.java': S.lang === 'pl' ? 'package kapi;\n\nimport java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        System.out.print("Ile dni? ");\n        int dni = sc.nextInt();\n        System.out.println("Pomarańcze: " + Kapi.ilePomaranczy(dni));\n    }\n}\n' : 'package kapi;\n\nimport java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        System.out.print("How many days? ");\n        int dni = sc.nextInt();\n        System.out.println("Oranges: " + Kapi.ilePomaranczy(dni));\n    }\n}\n',
    'KapiTest.java': 'package kapi;\n\nimport org.junit.jupiter.api.Test;\n\nimport static org.junit.jupiter.api.Assertions.*;\n\nclass KapiTest {\n\n    @Test\n    void ilePomaranczy_dwaDni_zwraca6() {\n        // Arrange\n        int dni = 2;\n        // Act\n        int wynik = Kapi.ilePomaranczy(dni);\n        // Assert\n        assertEquals(6, wynik);\n    }\n\n    @Test\n    void ilePomaranczy_zeroDni_zwraca0() {\n        assertEquals(0, Kapi.ilePomaranczy(0));\n    }\n}\n' },
  cpp: { 'Kapi.h': S.lang === 'pl' ? '#pragma once\n\n// Kapi zjada 3 pomarańcze dziennie\ninline int ilePomaranczy(int dni)\n{\n    return dni * 3;\n}\n' : '#pragma once\n\n// Kapi eats 3 oranges a day\ninline int ilePomaranczy(int dni)\n{\n    return dni * 3;\n}\n',
    'main.cpp': S.lang === 'pl' ? '#include <iostream>\n#include "Kapi.h"\n\nusing namespace std;\n\nint main()\n{\n    int dni;\n    cout << "Ile dni? ";\n    cin >> dni;\n    cout << "Pomarańcze: " << ilePomaranczy(dni) << endl;\n    return 0;\n}\n' : '#include <iostream>\n#include "Kapi.h"\n\nusing namespace std;\n\nint main()\n{\n    int dni;\n    cout << "How many days? ";\n    cin >> dni;\n    cout << "Oranges: " << ilePomaranczy(dni) << endl;\n    return 0;\n}\n',
    'KapiTest.cpp': S.cppfw === 'gtest'
      ? '#include "pch.h"\n#include "Kapi.h"\n\nTEST(KapiTest, IlePomaranczy_DwaDni_Zwraca6)\n{\n    // Arrange\n    int dni = 2;\n    // Act\n    int wynik = ilePomaranczy(dni);\n    // Assert\n    EXPECT_EQ(6, wynik);\n}\n\nTEST(KapiTest, IlePomaranczy_ZeroDni_Zwraca0)\n{\n    EXPECT_EQ(0, ilePomaranczy(0));\n}\n'
      : '#include "pch.h"\n#include "CppUnitTest.h"\n#include "Kapi.h"\n\nusing namespace Microsoft::VisualStudio::CppUnitTestFramework;\n\nnamespace KapiTesty\n{\n    TEST_CLASS(KapiTest)\n    {\n    public:\n        TEST_METHOD(IlePomaranczy_DwaDni_Zwraca6)\n        {\n            // Arrange\n            int dni = 2;\n            // Act\n            int wynik = ilePomaranczy(dni);\n            // Assert\n            Assert::AreEqual(6, wynik);\n        }\n\n        TEST_METHOD(IlePomaranczy_ZeroDni_Zwraca0)\n        {\n            Assert::AreEqual(0, ilePomaranczy(0));\n        }\n    };\n}\n' },
}[S.course] || { 'main.txt': '' });
function sbFiles() { if (!SB.files) SB.files = SB_DEF(); return SB.files; }
function sandboxView() {
  const f = sbFiles(); const names = fileOrder(f); const cur = SB.ftab && f[SB.ftab] !== undefined ? SB.ftab : names[0]; SB.ftab = cur;
  const prog = f['Program.cs'] !== undefined ? 'Program.cs' : f['Main.java'] !== undefined ? 'Main.java' : f['main.cpp'] !== undefined ? 'main.cpp' : names.find(n => !isTestName(n));
  if (!engine()) return `<div class="doc"><div class="crumb">// ${tr('sandbox')}</div><div class="readme soonbox">${capy({ size: 100, mood: 'think' })}<p>🚧 ${tr('soonTitle', { c: CINFO[S.course].name })}</p></div></div>`;
  return `<div class="doc"><div class="crumb">// ${tr('sandbox')}</div><h1>🏖️ ${tr('sbTitle')}</h1><p class="muted">${tr('sbDesc')}</p>
<div class="code">${fileTabs('sb', names, cur)}<div class="code-head">${fileIco(cur)} <span>${esc(cur)}</span><span class="sp"></span>${S.course === 'py' ? `<select class="inp sm" id="sbfw" style="width:auto"><option value="unittest" ${SB.fw === 'unittest' ? 'selected' : ''}>unittest</option><option value="pytest" ${SB.fw === 'pytest' ? 'selected' : ''}>pytest</option></select>` : ''}<button class="btn sm ghost" data-act="sbreset">${tr('reset')}</button></div>${editorHtml('ed', f[cur], 12, langOf(cur))}</div>
<div class="row-btns"><button class="btn pri" data-act="sbtests">▶ ${tr('runTests')}</button>${prog ? `<button class="btn" data-act="sbrun" style="color:var(--ok)">▶ ${tr('runProg')}</button>` : ''}</div>
${prog ? `<label class="lbl">⌨ ${tr('stdin')}</label><textarea class="inp" id="sbin" rows="2" placeholder="${esc(tr('stdinPh'))}">${esc(SB.stdin || '2\n')}</textarea>` : ''}
${SB.busy ? busyWin() : ''}${SB.res ? testWin(SB.res, { files: f, live: true, fw: SB.fw, rerun: 'sbtests' }) : ''}${SB.out ? consoleWin(SB.out, { main: prog }) : ''}</div>`;
}

/* ===== profile ===== */
function profileView() {
  const st = statsOf(S), lv = levelOf(S.xp), total = course().reduce((a, ch) => a + chapProg(ch).n, 0);
  const list = BADGES.map(b => ({ ico: b.ico, n: b[S.lang][0], d: b[S.lang][1], ok: !!S.badges[b.id] }));
  course().forEach(ch => list.push({ ico: chIcon(ch), n: chName(ch), d: '100% ' + W().ch, ok: !!S.badges['ch_' + ch.id] }));
  return `<div class="doc"><div class="crumb">// BADGES.md · ${esc(CINFO[S.course].name)}</div><div class="banner">${capy({ size: 120 })}<div><h1>${esc(S.name)}</h1><div class="muted">${S.cls ? esc(S.cls) + ' · ' : ''}${esc(CINFO[S.course].name)} · ${tr('st' + S.stage)} · ${tr('level')} ${lv.lv} ${esc(lvTitle(lv.lv))}</div></div></div>
<h2>📊 ${tr('stats')}</h2><div class="statgrid"><div class="stat"><div class="l">💎 XP</div><div class="v">${S.xp}</div></div><div class="stat"><div class="l">✅ ${tr('tasksDone')}</div><div class="v">${st.okCount}/${total}</div></div>
<div class="stat"><div class="l">🎯 ${tr('accuracy')}</div><div class="v">${st.okCount ? Math.round(st.first / st.okCount * 100) : 0}%</div></div><div class="stat"><div class="l">🔥 ${tr('bestCombo')}</div><div class="v">${S.bestCombo}</div></div>
<div class="stat"><div class="l">📅 ${tr('streak')}</div><div class="v">${S.streak.n}</div></div><div class="stat"><div class="l">👀 ${tr('awayCount')}</div><div class="v" data-cnt="away">${Object.values(S.away || {}).reduce((x, a) => x + a.n, 0)}</div></div><div class="stat"><div class="l">⏱ ${tr('timeSpent')}</div><div class="v">${fmtDur(Object.keys(S.done).filter(id => S.done[id].ok).reduce((x, id) => x + taskSec(id), 0))}</div></div><div class="stat"><div class="l">▶ ${tr('codeRuns')}</div><div class="v">${S.codeRuns}</div></div></div>
<div class="statgrid" style="margin-top:10px"><div class="stat"><div class="l">🕒 ${tr('appTime')}</div><div class="v" data-cnt="apptime">${fmtDur(appSecNow())}</div></div><div class="stat"><div class="l">🚪 ${tr('appLeaves')}</div><div class="v"><span data-cnt="leaves">${S.leaves || 0}</span>${S.leaveMs ? ` <small class="muted">(${fmtDur(S.leaveMs / 1000)})</small>` : ''}</div></div><div class="stat" title="${esc(tr('clipTip'))}"><div class="l">📋 ${tr('clipCnt')}</div><div class="v" data-cnt="clip">${clipHtml()}</div></div><div class="stat" title="${esc(tr('rcTip'))}"><div class="l">🖱️ ${tr('rcCnt')}</div><div class="v" data-cnt="rclick">${rcHtml()}</div></div></div>
<p class="muted" style="font-size:12px">ℹ️ ${tr('awayInfo')}</p><h2>📝 ${tr('chapGrades')}</h2>${S.grades ? `<p class="muted" style="font-size:12px">📝 ${tr('gradesFromCode', { list: [2, 3, 4, 5, 6].map(g => `${g}: ${Math.round(S.grades[g - 1] * 100)}%`).join(' · ') })}</p>` : ''}<div class="grades">${course().map((ch, i) => `<div><span>${chIcon(ch)} ${i + 1}. ${esc(chName(ch))}</span>${chapGradeHtml(ch, true) || '<span class="muted">—</span>'}</div>`).join('')}</div><h2>🏅 ${tr('badges')}</h2><div class="badges">${list.map(b => `<div class="badge ${b.ok ? '' : 'off'}"><div class="bi">${b.ico}</div><b>${esc(b.n)}</b><small>${esc(b.d)}</small></div>`).join('')}</div>
<div class="row-btns" style="margin-top:18px"><button class="btn pri" data-act="progress">💾 ${tr('progress')}</button><button class=\"btn\" style=\"color:var(--bad)\" data-act=\"resetall\">🗑️ ${tr('resetProg')}</button></div></div>`;
}

/* ===== modal ===== */
function modal(html, cls = '') { closeModal(); const o = document.createElement('div'); o.className = 'ov'; o.id = 'ov'; o.innerHTML = `<div class="modal ${cls}">${html}</div>`; o.addEventListener('click', e => { if (e.target === o) closeModal(); }); document.body.appendChild(o); }
function closeModal() { const o = document.getElementById('ov'); if (o) o.remove(); }
function confirmBox(msg, onYes) { modal(`<div class="mb">${capy({ size: 80, mood: 'think' })}<p>${msg}</p></div><div class="mf"><button class="btn" data-act="close">${tr('no')}</button><button class="btn pri" id="yesbtn">${tr('yes')}</button></div>`); document.getElementById('yesbtn').onclick = () => { closeModal(); onYes(); }; }
let SETTAB = 'look';
function settingsModal() {
  const secs = {
    look: `<h3>${tr('chooseTheme')}</h3><div class="choices">${themeChoices()}</div>
      <div class="switch"><span>${tr('sound')}</span><input type="checkbox" data-set="sound" ${S.sound ? 'checked' : ''}></div>`,
    learn: `<label class="lbl">${tr('yourName')}</label><input class="inp" data-set="name" value="${esc(S.name)}" maxlength="30"><label class="lbl">${tr('yourClass')}</label><input class="inp" data-set="cls" value="${esc(S.cls)}" maxlength="12">
      <h3 style="margin-top:14px">${tr('chooseCourse')}</h3>${courseCards()}${cppFwChoices()}
      <h3 style="margin-top:14px">${tr('chooseStage')}</h3><div class="choices">${stageChoices()}</div>
      <h3 style="margin-top:14px">🔓 ${tr('unlockCode')}</h3><p class="muted" style="font-size:13px">${tr('unlockCodeD')}</p>
      <div class="row-btns"><input class="inp" id="ucode" placeholder="KAPI-…" style="max-width:260px;text-transform:uppercase" autocomplete="off"><button class="btn pri" data-act="unlockcode">${tr('apply')}</button></div>
      ${(S.unlockedCh || []).length ? `<p class="muted" style="font-size:13px">${tr('unlockNow')}: ${course().filter(ch => S.unlockedCh.includes(ch.id)).map(ch => esc(chName(ch))).join(', ')}</p>` : ''}${S.grades ? `<p class="muted" style="font-size:13px">📝 ${tr('gradesFromCode', { list: [2, 3, 4, 5, 6].map(g => `${g}: ${Math.round(S.grades[g - 1] * 100)}%`).join(' · ') })}</p>` : ''}`,
    prog: `<div class="row-btns"><button class="btn pri" data-act="progress">💾 ${tr('progress')}</button></div><div class="row-btns"><button class="btn" style="color:var(--bad)" data-act="resetall">🗑️ ${tr('resetProg')}</button></div>`
  };
  modal(`<div class="mh">⚙️ ${tr('settings')}<button class="btn sm ghost" data-act="close">✕</button></div><div class="settings"><nav>${[['look', '🎨 ' + tr('look')], ['learn', '🎓 ' + tr('learnTab')], ['prog', '💾 ' + tr('progress')]].map(([k, n]) => `<button class="${SETTAB === k ? 'on' : ''}" data-act="settab" data-a="${k}">${n}</button>`).join('')}</nav><section>${secs[SETTAB]}</section></div><div class="mf"><button class="btn pri" data-act="close">${tr('close')}</button></div>`, 'wide');
}

/* ===== events ===== */
document.addEventListener('click', async e => {
  const kb = e.target.closest('[data-key]');
  if (kb && kb.tagName === 'BUTTON') { const ed = document.getElementById('ed'); if (ed) { const k = kb.dataset.key === '⇥' ? '    ' : kb.dataset.key; insertAt(ed, k); } return; }
  const pb = e.target.closest('[data-play]'); if (pb) { playScene(pb.dataset.play); return; }
  const rb = e.target.closest('[data-reset]'); if (rb) { resetScene(rb.dataset.reset); return; }
  const el = e.target.closest('[data-act]'); if (!el || !el.dataset.act) { if (V.drawer && !e.target.closest('#proj')) { V.drawer = false; document.getElementById('proj')?.classList.remove('show'); } return; }
  const act = el.dataset.act, a = el.dataset.a;
  const C = course();
  switch (act) {
    case 'close': closeModal(); render(); break;
    case 'drawer': V.drawer = !V.drawer; document.getElementById('proj')?.classList.toggle('show', V.drawer); e.stopPropagation(); break;
    case 'go': if (a === 'teacher') return openTeacher(); go(a); break;
    case 'lang': S.lang = a; save(); render(); if (document.getElementById('ov')) closeModal(); break;
    case 'mode': S.mode = S.mode === 'dark' ? 'light' : 'dark'; save(); render(); break;
    case 'settings': SETTAB = 'look'; settingsModal(); break;
    case 'settab': SETTAB = a; settingsModal(); break;
    case 'setstage': S.stage = normStage(a); save(); if (S.onboarded) { settingsModal(); render(); } else render(); break;
    case 'settheme': S.theme = a; save(); render(); if (S.onboarded && document.getElementById('ov')) settingsModal(); break;
    case 'setcourse': { const inModal = !!document.getElementById('ov'); if (a === S.course) break; if (!S.onboarded) { stashCourse(); loadCourse(a); save(); render(); break; } switchCourse(a); if (inModal) settingsModal(); break; }
    case 'setcppfw': S.cppfw = a; save(); render(); if (S.onboarded && document.getElementById('ov')) settingsModal(); break;
    case 'startapp': S.name = (document.getElementById('ob-name').value || '').trim() || 'Kapi'; S.cls = (document.getElementById('ob-cls').value || '').trim(); S.onboarded = true; S.created = S.created || Date.now(); touchStreak(); save(); confetti(); render(); kapiSay(tr('hello', { name: esc(S.name) }) + ' <i class="cpy"></i>'); break;
    case 'teacherstart': S.onboarded = true; save(); openTeacher(); break;
    case 'fold': V.open[a] = !V.open[a]; document.getElementById('proj').innerHTML = treeHtml(); break;
    case 'locked': beep('bad'); kapiSay('🔒 ' + tr('locked'), 'sad'); break;
    case 'unlockcode': { const v = (document.getElementById('ucode') || {}).value; if (applyUnlockCode(v)) settingsModal(); break; }
    case 'opench': { const ci = +a; V.open[C[ci].id] = true; const L = C[ci].lessons; let li = L.findIndex(x => { const p = lessonProg(x); return p.d < p.n; }); openLesson(ci, li < 0 ? 0 : li); break; }
    case 'lesson': { const [ci, li] = a.split(':').map(Number); if (!C[ci]) break; if (!unlocked(ci)) { kapiSay('🔒 ' + tr('locked'), 'sad'); break; } openLesson(ci, li); break; }
    case 'closetab': e.stopPropagation(); V.tabs = V.tabs.filter(x => x !== a); if (V.view === 'lesson' && a === V.ci + ':' + V.li) V.view = 'welcome'; render(); break;
    case 'phase': V.phase = a; if (a === 'tasks') V.ti = firstUndone(C[V.ci].lessons[V.li]); renderMain(); scrollTop(); break;
    case 'gotask': V.phase = 'tasks'; V.ti = +a; renderMain(); break;
    case 'ftab': {
      const [key, f] = a.split('|');
      if (key === 'sb') { syncEditor(); SB.ftab = f; renderMain(); break; }
      V.ftab[key] = f; renderMain(); break;
    }
    case 'runex': case 'runcur': {
      if (V.view === 'sandbox') return sbTests();
      if (V.view === 'lesson' && V.phase !== 'theory') { if (document.getElementById('ed')) return codeRun(); return; }
      if (V.view !== 'lesson') { go('sandbox'); return; }
      const L = C[V.ci].lessons[V.li]; const exs = L.ex.filter(x => !x.lvl || x.lvl <= S.stage); const i = act === 'runcur' || !a ? 0 : +a; const ex = exs[i]; if (!ex) return;
      runExample(i, ex); break; }
    case 'tryex': { const L = C[V.ci].lessons[V.li]; const ex = L.ex.filter(x => !x.lvl || x.lvl <= S.stage)[+a]; SB.files = Object.assign({}, ex.files); SB.ftab = fileOrder(ex.files)[0]; SB.res = null; SB.out = null; SB.fw = ex.fw || 'unittest'; SB.stdin = ex.stdin || ''; go('sandbox'); break; }
    case 'quiz': quizAnswer(+a); break;
    case 'checkfill': fillCheck(); break;
    case 'revealfill': { const t = curTask(); reveal(t); const A = V.ans[t.id]; A.vals = sec(t).ans.map(x => x[0]); A.res = null; renderMain(); break; }
    case 'bugline': bugAnswer(+a); break;
    case 'runcode': codeRun(); break;
    case 'checkcode': codeCheck(); break;
    case 'hint': V.ans[curTask().id].hint = true; renderMain(); break;
    case 'showsol': { const t = curTask(); if (!(S.done[t.id] && S.done[t.id].ok)) reveal(t); V.ans[t.id].sol = true; renderMain(); break; }
    case 'resetcode': { const t = curTask(); delete S.drafts[t.id]; save(); renderMain(); break; }
    case 'nexttask': { const ts = stageTasks(C[V.ci].lessons[V.li]); if (V.ti < ts.length - 1) { V.ti++; renderMain(); scrollToTask(); } else finishLesson(); break; }
    case 'sbtests': sbTests(); break;
    case 'sbrun': sbRun(); break;
    case 'sbreset': SB.files = null; SB.ftab = null; SB.res = null; SB.out = null; renderMain(); break;
    case 'progress': progressModal(); break;
    case 'resetall': confirmBox(tr('resetQ'), () => { APP.since = 0; APP.out = 0; S.appMs = 0; S.leaves = 0; S.leaveMs = 0; S.clipA = { c: 0, p: 0 }; S.rc = {}; S.rcA = 0; S.per[S.course] = PERDEF(); loadCourse(S.course); save(); V.view = 'welcome'; V.tabs = []; render(); }); break;
    case 'copy': copyText(el.dataset.src ? document.getElementById(el.dataset.src).textContent : ''); el.textContent = '✔ ' + tr('copied'); break;
    case 'dl': downloadProgress(); break;
    case 'pickfile': document.getElementById(a).click(); break;
    case 'impcode': importStudentText(document.getElementById('impta').value); break;
    default: if (typeof teacherAct === 'function') teacherAct(act, a, el);
  }
});
document.addEventListener('change', e => {
  const s = e.target.dataset.set;
  if (s) { S[s] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; save(); if (s !== 'name' && s !== 'cls') render(); return; }
  if (e.target.id === 'sbfw') { SB.fw = e.target.value; return; }
  if (e.target.id === 'impfile' && e.target.files[0]) e.target.files[0].text().then(importStudentText);
  if (e.target.id === 'tfile') teacherFiles(e.target.files);
});
function syncEditor() {
  const ed = document.getElementById('ed'); if (!ed) return;
  if (V.view === 'sandbox') { const f = sbFiles(); if (SB.ftab) f[SB.ftab] = ed.value; const si = document.getElementById('sbin'); if (si) SB.stdin = si.value; return; }
  const t = curTask(); if (!t || t.t !== 'code') return;
  S.drafts[t.id] = ed.value; saveSoon();
}
document.addEventListener('input', e => {
  if (e.target.id === 'ob-name') S.name = e.target.value;
  if (e.target.id === 'ob-cls') S.cls = e.target.value;
  if (e.target.id === 'sbin') SB.stdin = e.target.value;
  if (e.target.id === 'ed') {
    syncEditor();
    const v = e.target.value; const g = document.getElementById('edg'); const n = Math.max(8, v.split('\n').length + 1);
    if (g && g.children.length !== n) g.innerHTML = Array.from({ length: n }, (_, i) => `<div>${i + 1}</div>`).join(''); e.target.rows = n;
  }
  if (e.target.classList.contains('blank')) { const t = curTask(); const A = V.ans[t.id]; A.vals = A.vals || []; A.vals[+e.target.dataset.blank] = e.target.value; e.target.classList.remove('okb', 'badb'); }
});
document.addEventListener('keydown', e => {
  if (e.target.id === 'ed') {
    const ed = e.target; const py = ed.dataset.lang === 'py';
    if (e.key === 'Tab') { e.preventDefault(); insertAt(ed, '    '); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); V.view === 'sandbox' ? sbTests() : codeRun(); }
    else if (e.key === 'Enter') {
      const pos = ed.selectionStart, before = ed.value.slice(0, pos), line = before.split('\n').pop();
      let ind = (line.match(/^\s*/) || [''])[0]; if (py && /:\s*(#.*)?$/.test(line)) ind += '    '; else if (/[{([]\s*$/.test(line)) ind += '    '; else if (py && /^\s*(return|pass|break|continue|raise)\b/.test(line)) ind = ind.slice(0, Math.max(0, ind.length - 4));
      e.preventDefault(); insertAt(ed, '\n' + ind);
    } else if (e.key === '}' || e.key === ')' || e.key === ']') {
      const pos = ed.selectionStart, before = ed.value.slice(0, pos), line = before.split('\n').pop();
      if (/^\s{4,}$/.test(line)) { e.preventDefault(); ed.setRangeText(line.slice(4) + e.key, pos - line.length, pos, 'end'); ed.dispatchEvent(new Event('input', { bubbles: true })); }
    }
  }
  if (e.key === 'F5' && S.onboarded) { e.preventDefault(); const r = document.querySelector('[data-act="runcur"]'); if (r) r.click(); }
  if (e.target.classList && e.target.classList.contains('blank') && e.key === 'Enter') { e.preventDefault(); fillCheck(); }
  if (e.key === 'Escape') closeModal();
});
let saveT; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 500); };
function insertAt(ed, s) { const a = ed.selectionStart, b = ed.selectionEnd; ed.setRangeText(s, a, b, 'end'); ed.dispatchEvent(new Event('input', { bubbles: true })); ed.focus(); }
function curTask() { if (V.view !== 'lesson') return null; const L = course()[V.ci] && course()[V.ci].lessons[V.li]; return L ? stageTasks(L)[V.ti] : null; }
function scrollToTask() { const t = document.querySelector('.task'); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function afterRender() {
  { const t = V.view === 'lesson' && V.phase === 'tasks' && !document.hidden ? curTask() : null; const id = t ? t.id : null; if (id !== TT.id || !id) timeTick(id); }
}

/* ===== running examples, tasks and the sandbox ===== */
async function runExample(i, ex) {
  if (!engine()) return;
  const k = 'ex' + i; V.exrun[k] = { busy: true }; beep('click'); S.codeRuns++; saveSoon();
  const out = () => document.getElementById('exout-' + i);
  if (out()) out().innerHTML = busyWin();
  const r = ex.main ? await E.script(ex.files, ex.main, ex.stdin || '') : await E.tests(ex.files, ex.fw);
  V.exrun[k] = { r };
  if (out()) out().innerHTML = ex.main ? consoleWin(r, { main: ex.main }) : testWin(r, { files: ex.files, live: true, fw: ex.fw, rerun: 'runex' });
}
async function codeRun() {
  const t = curTask(); if (!t || t.t !== 'code' || !engine()) return; const A = V.ans[t.id];
  syncEditor(); A.busy = true; A.chk = null; renderMain(); S.codeRuns++;
  A.run = await E.tests(Object.assign({}, t.files, { [t.edit]: curSrc(t) }), t.fw);
  A.busy = false; renderMain();
}
async function codeCheck() {
  const t = curTask(); if (!t || !engine()) return; const A = V.ans[t.id];
  syncEditor(); const src = curSrc(t);
  A.busy = true; A.chk = null; A.run = null; renderMain();
  try {
    const chk = await KCheck.codeTask(t, src, E, S.lang);
    A.busy = false; A.chk = chk; A.run = chk.run;
    if (chk.ok) { A.badMsg = null; S.proofs = S.proofs || {}; S.proofs[t.id] = src; good(t, A); A.praise = (t.kind === 'tests' ? tr('testsOk') : tr('allOk')) + ' ' + A.praise; } else bad(t, A, chk.msgs[0]);
  } catch (e) { A.busy = false; A.chk = { ok: false, msgs: [String(e.message || e)] }; }
  renderMain();
}
async function sbTests() { if (!engine()) return; syncEditor(); SB.busy = true; SB.out = null; S.sbRuns++; checkBadges(); save(); renderMain(); SB.res = await E.tests(Object.assign({}, sbFiles()), SB.fw); SB.busy = false; renderMain(); }
async function sbRun() { if (!engine()) return; syncEditor(); const f = sbFiles(); const prog = fileOrder(f).find(n => !isTestName(n)); SB.busy = true; SB.res = null; S.sbRuns++; save(); renderMain(); SB.out = await E.script(Object.assign({}, f), prog, SB.stdin || ''); SB.busy = false; renderMain(); }

/* ===== answer handlers ===== */
/* praise depends on how the task went: 'Flawless!' only for the first try, otherwise praise for not giving up */
function praiseFor(t, prev = {}) { const d = S.done[t.id] || {}; return pick(tr(d.first ? 'correct' : (prev.revealed || d.rv) ? 'correctShown' : 'correctRetry')); }
function good(t, A) { const prev = Object.assign({}, S.done[t.id]); A.xp = award(t); A.right = true; A.praise = praiseFor(t, prev); kapiSay(`<b>${A.praise}</b>${A.xp ? ` +${A.xp} XP` : ''}`, 'happy'); if (A.xp) confetti(25); }
function bad(t, A, msg) { fail(t); A.badMsg = msg || pick(tr('wrong')); kapiSay(A.badMsg + (sec(t).why && (S.done[t.id].tries >= 2) ? '<br><small>' + sec(t).why + '</small>' : ''), 'sad'); }
function quizAnswer(oi) { const t = curTask(), A = V.ans[t.id]; if (isRightOpt(t, oi)) { A.badMsg = null; good(t, A); } else { A.wrong = (A.wrong || []).concat(oi); bad(t, A); } renderMain(); }
function fillCheck() {
  const t = curTask(), A = V.ans[t.id];
  document.querySelectorAll('.blank').forEach(b => { A.vals = A.vals || []; A.vals[+b.dataset.blank] = b.value; });
  A.res = t.ansh.map((acc, i) => acc.includes(Seal.h(t.id + '#' + i, Seal.nrm((A.vals || [])[i]))));
  if (A.res.every(Boolean)) { A.badMsg = null; good(t, A); } else bad(t, A);
  renderMain();
}
function bugAnswer(n) { const t = curTask(), A = V.ans[t.id]; if (Seal.h(t.id, n) === t.lh) { A.badMsg = null; good(t, A); } else { A.wrong = (A.wrong || []).concat(n); bad(t, A); } renderMain(); }

/* ===== progress encode / decode ===== */
const SALT = 'CappySoft.pl/KapiDroid#2026';
const PFX = 'KAPIPHP1';
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16).padStart(8, '0'); }
const xorb = b => { const k = new TextEncoder().encode(SALT); return b.map((x, i) => x ^ k[i % k.length] ^ (i * 7 & 255)); };
const b64e = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64d = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const r = atob(s); const b = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; };
async function zip(b, mode) { const st = mode === 'c' ? new CompressionStream('deflate-raw') : new DecompressionStream('deflate-raw'); return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(st)).arrayBuffer()); }
function payload() {
  const done = {}; for (const id in S.done) { const d = S.done[id]; done[id] = [d.ok ? 1 : 0, d.first ? 1 : 0, d.tries || 0, d.ok ? taskSec(id) : Math.round(((S.time || {})[id] || 0) / 1000), awayOf(id).n, awayOf(id).sec]; }
  const proof = {}; for (const id in (S.proofs || {})) if (S.done[id] && S.done[id].ok) proof[id] = S.proofs[id];
  return { app: 'kapiphp', v: 1, course: S.course, name: S.name, cls: S.cls, stage: S.stage, xp: S.xp, done, stars: S.stars, badges: Object.keys(S.badges), streak: S.streak.n, appt: [Math.round(appSecNow()), S.leaves || 0, Math.round((S.leaveMs || 0) / 1000)], bestCombo: S.bestCombo, codeRuns: S.codeRuns, clip: clipPack(), clipA: [clipAll().c, clipAll().p], rc: Object.fromEntries(Object.entries(S.rc || {}).filter(([, n]) => n)), rcA: S.rcA || 0, proof, created: S.created, ts: Date.now(), lang: S.lang, theme: S.theme };
}
async function encodeProgress(obj) {
  const json = JSON.stringify(obj); const sum = fnv(SALT + json); let bytes = new TextEncoder().encode(json); let fl = 'p';
  if (window.CompressionStream) { try { bytes = await zip(bytes, 'c'); fl = 'z'; } catch (e) { bytes = new TextEncoder().encode(json); } }
  return `${PFX}.${fl}.${sum}.${b64e(xorb(bytes))}`;
}
async function decodeProgress(text) {
  const m = (text || '').replace(/\s+/g, '').match(new RegExp(PFX + '\\.([pz])\\.([0-9a-f]{8})\\.([A-Za-z0-9_-]+)')); if (!m) throw new Error('fmt');
  let bytes = xorb(b64d(m[3])); if (m[1] === 'z') bytes = await zip(bytes, 'd');
  const json = new TextDecoder().decode(bytes); if (fnv(SALT + json) !== m[2]) throw new Error('sum');
  const o = JSON.parse(json); if (o.app !== 'kapiphp') throw new Error('app'); if (!COURSE_IDS.includes(o.course)) o.course = 'php'; return o;
}
let DL = null;
const IN_CLAUDE = !!(window.claude && window.claude.use);
const canSave = () => !!DL || !IN_CLAUDE;
async function saveFile(filename, data, mime = 'text/plain') {
  if (DL) { await DL.save({ filename, data }); return; }
  const url = URL.createObjectURL(new Blob([data], { type: mime + ';charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
(async () => { try { if (window.claude && claude.use) DL = await claude.use('downloads'); } catch (e) { DL = null; } })();
function fileName() { return `kapipasta-php-${(S.name || 'uczen').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_')}${S.cls ? '-' + S.cls.replace(/[^\w-]+/g, '') : ''}-${todayStr()}.txt`; }
async function progressModal() {
  const code = await encodeProgress(payload());
  const fileTxt = `# KapiPasta - ${tr('appShort')} (${CINFO[S.course].name}) – ${S.lang === 'en' ? 'student progress (encoded file, do not edit)' : 'postęp ucznia (plik zakodowany, nie edytuj)'}\n# ${S.name}${S.cls ? ' / ' + S.cls : ''} · ${new Date().toLocaleString()}\n${code.match(/.{1,76}/g).join('\n')}\n`;
  window._PF = fileTxt;
  modal(`<div class="mh">💾 ${tr('progress')} · ${esc(CINFO[S.course].name)}<button class="btn sm ghost" data-act="close">✕</button></div><div class="mb">
<h3>📤 ${tr('expTitle')}</h3><p class="muted">${tr('expDesc', { c: CINFO[S.course].name })}</p><p class="muted" style="font-size:12px">ℹ️ ${tr('awayInfo')}</p>
<div class="row-btns">${canSave() ? `<button class="btn pri" data-act="dl">${tr('dlFile')}</button>` : ''}<button class="btn" data-act="copy" data-src="pcode">${tr('copyCode')}</button></div>
${canSave() ? '' : `<p class="muted" style="font-size:12px">${tr('dlNo')}</p>`}<div class="codeout" id="pcode">${esc(code)}</div>
<h3 style="margin-top:18px">📥 ${tr('impTitle')}</h3><p class="muted">${tr('impDesc')}</p>
<input type="file" id="impfile" accept=".txt,.kapi,text/plain" hidden><div class="row-btns"><button class="btn" data-act="pickfile" data-a="impfile">${tr('pickFile')}</button></div>
<textarea class="inp" id="impta" placeholder="${tr('pasteCode')}"></textarea><div class="row-btns"><button class="btn pri" data-act="impcode">${tr('load')}</button></div>
<h3 style="margin-top:18px">🗑️ ${tr('resetProg')}</h3><p class="muted">${tr('resetD')}</p><div class="row-btns"><button class="btn" style="color:var(--bad)" data-act="resetall">🗑️ ${tr('resetProg')}</button></div></div>`);
}
async function downloadProgress() { if (!canSave()) return; try { await saveFile(fileName(), window._PF); toast('✔ ' + tr('saved')); } catch (e) { if (e && (e.code === 'unavailable' || e.code === 'not_granted')) { DL = null; progressModal(); } } }
function copyText(s) { clipRemember(s); const done = () => toast('📋 ' + tr('copied')); try { navigator.clipboard.writeText(s).then(done, () => fallbackCopy(s)); } catch (e) { fallbackCopy(s); } }
function fallbackCopy(s) { const ta = document.createElement('textarea'); ta.value = s; document.body.appendChild(ta); ta.select(); try { clipSelf(() => document.execCommand('copy')); toast('📋 ' + tr('copied')); } catch (e) { } ta.remove(); }
async function importStudentText(text) {
  let o; try { o = await decodeProgress(text); } catch (e) { toast('⚠️ ' + tr('badCode')); return; }
  confirmBox(tr('impQ', { name: esc(o.name), xp: o.xp, c: CINFO[o.course].name }), () => {
    const done = {}, time = {}, away = {}; for (const id in o.done) { const d = o.done[id]; done[id] = { ok: d[0], first: d[1], tries: d[2] }; if (d[3] !== undefined) { if (d[0]) done[id].sec = d[3]; time[id] = d[3] * 1000; } if (d[4]) away[id] = { n: d[4], ms: (d[5] || 0) * 1000 }; }
    if (o.course !== S.course) { stashCourse(); loadCourse(o.course); }
    if (o.cppfw) S.cppfw = o.cppfw;
    Object.assign(S, { name: o.name, cls: o.cls || '', stage: normStage(o.stage), xp: o.xp, done, stars: o.stars || {}, bestCombo: o.bestCombo || 0, codeRuns: o.codeRuns || 0, onboarded: true, created: o.created || Date.now() });
    S.proofs = o.proof || {}; S.clip = clipUnpack(o.clip); S.clipA = { c: (o.clipA || [])[0] || 0, p: (o.clipA || [])[1] || 0 }; S.rc = o.rc || {}; S.rcA = o.rcA || 0; S.time = time; S.away = away; S.appMs = ((o.appt || [])[0] || 0) * 1000; S.leaves = (o.appt || [])[1] || 0; S.leaveMs = ((o.appt || [])[2] || 0) * 1000; APP.since = 0; S.badges = {}; (o.badges || []).forEach(b => S.badges[b] = Date.now()); S.streak = { last: todayStr(), n: o.streak || 1 };
    save(); V.view = 'welcome'; V.tabs = []; render(); confetti(); toast('✔ ' + tr('impOk'));
  });
}
function logoSvg() {
  return `<svg viewBox="0 0 100 100" width="22" height="22" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="20" fill="#1f2937"/><ellipse cx="38" cy="30" rx="29" ry="17" fill="#8892bf"/><ellipse cx="38" cy="30" rx="26" ry="14.5" fill="none" stroke="#4f5b93" stroke-width="1.6"/><text x="38" y="37" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="900" font-style="italic" font-size="19" fill="#fff">php</text><text x="80" y="22" text-anchor="middle" font-family="Consolas,monospace" font-weight="700" font-size="13" fill="#f0c674">&lt;?</text><g transform="translate(42 58)"><ellipse cx="18" cy="19" rx="16" ry="10" fill="#b98258"/><rect x="6" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="11.5" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><rect x="21" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="26" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><ellipse cx="14" cy="15" rx="10" ry="4" fill="#c8946a" opacity=".55"/><ellipse cx="27" cy="13" rx="9" ry="8" fill="#b98258"/><rect x="28" y="8" width="13" height="13" rx="6" fill="#a3714b"/><ellipse cx="23" cy="6" rx="3.2" ry="2.8" fill="#7a4f31"/><ellipse cx="23" cy="6.4" rx="1.7" ry="1.5" fill="#5d3a22"/><circle cx="29" cy="11.5" r="1.9" fill="#2b1a10"/><circle cx="29.6" cy="10.9" r=".6" fill="#fff"/><ellipse cx="38.6" cy="12.6" rx=".9" ry="1.5" fill="#3b2414"/><circle cx="31.5" cy="16.5" r="2" fill="#ff8fa3" opacity=".5"/><path d="M35 17.5 q2 1.8 4 0" stroke="#5a3a24" stroke-width=".8" fill="none"/></g></svg>`;
}

// link from the teacher: …#unlock-kapi-XXX[-gYYYYYYYYYY]-ZZ
function checkUnlockHash() {
  const h = decodeURIComponent(location.hash || '').match(/^#unlock-(kapi-[a-z][0-9a-z]+(?:-g[0-9a-z]{10})?-[0-9a-z]{2})$/i);
  if (h) { applyUnlockCode(h[1]); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } }
}
window.addEventListener('DOMContentLoaded', () => { wireEngine(); render(); checkUnlockHash(); });
window.addEventListener('hashchange', checkUnlockHash);
