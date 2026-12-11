#!/usr/bin/env node
/* ===== KapiPasta - Bazy Danych: budowanie kursu =====
   1) wczytuje content/_common.js i content/NN_*.js (vm),
   2) tworzy wersje PL i EN (teksty T(), «pl|en», słownik DICT, fragmenty ⟦…⟧ i luki __{…}__),
   3) uruchamia wszystko w tych samych silnikach co aplikacja (KapiSQL, KapiPHP, Python + mysql.connector):
      przykłady działają, odpowiedzi „Co zwróci?” są liczone z uruchomienia, rozwiązania dają wzorcowy wynik,
      kod startowy i wersje z błędem – nie,
   4) zapisuje js/data/course.js (odpowiedzi jako skróty i zaplombowane teksty – js/seal.js).
   Opcje: --only=NN, --fast (tylko PL), --check (bez zapisu), --force (zapis mimo problemów) */
'use strict';
const DEF_LANG = 'php'; // domyślny język zadań w tej aplikacji
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const K = require('./ksql-node.js');
require('../js/php/php.js'); require('../js/py/kpy.js'); require('../js/dbcheck.js');
const { runPython } = require('./pyrun.js');
const Seal = require('../js/seal.js');
const KCHK = globalThis.KCHK;
const ARGS = process.argv.slice(2);
const opt = k => { const a = ARGS.find(x => x === '--' + k || x.startsWith('--' + k + '=')); return a ? (a.includes('=') ? a.split('=')[1] : true) : null; };
const ONLY = opt('only'), FAST = !!opt('fast'), CHECKONLY = !!opt('check');
const LGS = FAST ? ['pl'] : ['pl', 'en'];
const CID = 'sql';
const problems = []; const P = (w, m) => problems.push(`${w}: ${m}`);

/* ---------- wczytanie treści ---------- */
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'content', '_common.js'), 'utf8'), ctx, { filename: '_common.js' });
const files = fs.readdirSync(path.join(ROOT, 'content')).filter(f => /^\d+.*\.js$/.test(f)).sort();
for (const f of fs.readdirSync(path.join(ROOT, 'content')).filter(f => /^_db.*\.js$/.test(f)).sort()) vm.runInContext(fs.readFileSync(path.join(ROOT, 'content', f), 'utf8'), ctx, { filename: f });
for (const f of files) {
  vm.runInContext(`CUR=${JSON.stringify(f)};`, ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'content', f), 'utf8'), ctx, { filename: f });
  if (ONLY && !ONLY.split(',').some(n => f.startsWith(n.padStart(2, '0')))) ctx.COURSE[ctx.COURSE.length - 1].__skip = true;
}
const COURSE = ctx.COURSE, DICT = ctx.DICT, SN = ctx.SN, ERS = ctx.ERS, DBS = ctx.DBS;

/* ---------- tłumaczenie ---------- */
const pickT = (x, lg) => (x && typeof x === 'object' && !Array.isArray(x) && ('pl' in x) ? x[lg] : x);
let DRE = null;
function tx(s, lg) {
  if (s == null) return s;
  s = String(s).replace(/«([^«»|]*)\|([^«»]*)»/g, (m, a, b) => (lg === 'en' ? b : a));
  if (lg === 'en' && Object.keys(DICT).length) {
    if (!DRE) DRE = new RegExp('(?<![\\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ])(' + Object.keys(DICT).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ])', 'g');
    s = s.replace(DRE, m => DICT[m]);
  }
  return s;
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const asArr = d => (d === undefined || d === null ? [] : Array.isArray(d) ? d : [d]);
function resolveHtml(html, lg) {
  return String(html || '').replace(/@@S(\d+)@@/g, (m, n) => { const s = SN[+n]; const code = tx(s.code, lg).replace(/^\n+|\s+$/g, ''); return `<pre class="snip" data-lang="${s.lang || DEF_LANG}"${s.db ? ` data-db="${esc(asArr(s.db).map(n => tx(n, lg)).join(','))}"` : ''}${s.title ? ` data-title="${esc(tx(pickT(s.title, lg), lg))}"` : ''}>${esc(code)}</pre>`; })
    .replace(/@@E(\d+)@@/g, (m, n) => { const e = ERS[+n]; return `<div class="erd" data-er="${esc(tx(JSON.stringify(e.spec), lg))}"${e.title ? ` data-title="${esc(tx(pickT(e.title, lg), lg))}"` : ''}${e.notation ? ` data-notation="${e.notation}"` : ''}></div>`; });
}
const TT = (x, lg) => resolveHtml(tx(pickT(x, lg), lg), lg);
const MARK_RE = /⟦([\s\S]*?)⟧/g;
const solOf = c => c.replace(MARK_RE, '$1').replace(/__\{([^}]*)\}__/g, (m, a) => a.split('|||')[0]);
const commentFor = lang => (lang === 'php' || lang === 'py' ? (lang === 'py' ? '# TODO' : '// TODO') : lang === 'cli' ? 'rem TODO' : '-- TODO');
function startOf(c, lang) { if (!/⟦/.test(c)) return ''; return c.replace(MARK_RE, (m, inner) => { const indent = (/^\n?([ \t]*)/.exec(inner) || [])[1] || ''; return (/^\n/.test(inner) ? '\n' : '') + indent + commentFor(lang); }); }
function shuffleSeeded(a, seed) { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } const r = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const norm = s => String(s == null ? '' : s).replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim();

/* ---------- uruchamianie (wspólne z aplikacją: js/dbcheck.js) ---------- */
let DB_LG = {}, CUR_LG = 'pl', DB_NEEDS = {};
const dbn = d => asArr(d).map(n => tx(n, CUR_LG));
// pliki zadań: '@dump:baza' = zrzut mysqldump bazy kursu, '@dump:baza:db' = z CREATE DATABASE / USE
function resolveFiles(files) { if (!files) return files; const o = {}; for (const [k, v] of Object.entries(files)) { const m = /^@dump:([\w$\u0080-\uffff]+)(:db)?$/.exec(v); o[k] = m ? K.dump(KCHK.freshServer(DB_LG, [m[1]]), m[1], { db: !!m[2] }) : v; } return o; }
const specOf = (t, lg) => {
  const s = { lang: t.lang || DEF_LANG, db: dbn(t.db) };
  for (const k of ['use', 'mode', 'names', 'inMysql', 'user', 'allowErr', 'out', 'stdin']) if (t[k] !== undefined) s[k] = (k === 'use' || k === 'user') ? tx(t[k], CUR_LG) : t[k];
  if (t.probe) s.probe = t.probe.map(p => tx(p, lg));
  if (t.post) s.post = JSON.parse(tx(JSON.stringify(t.post), lg));
  if (t.get) s.get = JSON.parse(tx(JSON.stringify(t.get), lg));
  for (const k of ['reqs', 'session', 'cookie', 'fs']) if (t[k]) s[k] = JSON.parse(tx(JSON.stringify(t[k]), lg));
  if (t.files) s.files = resolveFiles(JSON.parse(tx(JSON.stringify(t.files), lg)));
  if (s.lang === 'sql' && !s.mode) s.mode = 'auto';
  return s;
};
// „auto”: SELECT -> zbiór wierszy (kolejność gdy ORDER BY), inne instrukcje -> stan bazy
function resolveMode(spec, sol) {
  if (spec.lang !== 'sql' || spec.mode !== 'auto') return spec;
  const last = K.splitScript(sol).pop(); let st = null; try { st = K.parse(last.sql); } catch (e) { }
  const isSel = st && (st.k === 'select' || st.k === 'union' || st.k === 'show' || st.k === 'describe');
  const isDdl = st && /^(createtable|alter|droptable|createdb|dropdb|createindex|renametable|createview|createlike)$/.test(st.k);
  spec.mode = isSel ? (KCHK.hasOrder(sol) ? 'ordered' : 'rows') : isDdl ? 'ddl' : 'state';
  return spec;
}
async function keyOf(spec, code) {
  if (spec.lang === 'py') {
    const srv = KCHK.freshServer(DB_LG, spec.db);
    const r = await runPython(code, srv, { stdin: spec.stdin });
    if (spec.mode === 'state') { const db = spec.use || spec.db[0]; const probes = spec.probe || KCHK.defaultProbes(srv, db); return { key: probes.map(p => KCHK.probe(srv, p, db)).join('\n') + (spec.out ? '\n' + norm(r.out) : ''), out: r.out, err: r.err || null }; }
    return { key: norm(r.out), out: r.out, err: r.code ? r.err : null };
  }
  return KCHK.taskKey(spec, code, { dbs: DB_LG, lg: CUR_LG });
}
function miniTable(res) {
  // zwięzły zapis wyniku do odpowiedzi w quizie
  if (res.cols.length === 1 && res.rows.length === 1) return K.fmtVal(res.rows[0][0]) === null ? 'NULL' : K.fmtVal(res.rows[0][0]);
  if (!res.rows.length) return 'Empty set';
  return K.asciiTable(res);
}
function sqlOutAnswer(run, show) {
  const rs = run.results; const err = rs.find(x => x.err);
  if (err) return `ERROR ${err.err.code} (${err.err.state}): ${err.err.message}`;
  const last = rs.filter(x => x.res && x.res.cols && x.res.cols.length).pop();
  if (show === 'count') return last ? String(last.res.rows.length) : '0';
  if (show === 'ncols') return last ? String(last.res.cols.length) : '0';
  if (show && show.startsWith('header:')) return last ? last.res.cols[+show.slice(7) - 1].name : '';
  if (!last) { const l = rs[rs.length - 1]; return K.consoleText(l).replace(/ \(\d\.\d{3} sec\)/, ''); }
  if (show === 'table') return K.asciiTable(last.res);
  return miniTable(last.res);
}

/* ---------- budowa ---------- */
const OUTD = {}; const DBOUT = {};
let ntask = 0, nex = 0;
(async () => {
  for (const lg of LGS) {
    DB_LG = {}; for (const [k, v] of Object.entries(DBS)) DB_LG[tx(k, lg)] = tx(v, lg); CUR_LG = lg;
    DB_NEEDS = {};
    for (const k of Object.keys(KCHK.SRV_CACHE)) delete KCHK.SRV_CACHE[k];
    DBOUT[lg] = DB_LG;
    // każda baza musi się zbudować
    for (const k of Object.keys(DB_LG)) { try { KCHK.freshServer(DB_LG, (DB_NEEDS[k] || []).concat([k])); } catch (e) { P('db/' + k + '/' + lg, String(e.message || e)); } }
    // fragmenty kodu w teorii z przyciskiem ▶ muszą działać
    SN.forEach((sn, i) => { if (!sn.db || (sn.lang && sn.lang !== 'sql') || sn.err) return; try { const r = KCHK.runSql(tx(sn.code, lg), { dbs: DB_LG, db: dbn(sn.db) }); const bad = r.results.find(x => x.err); if (bad) P(`snippet#${i}/${lg}`, String(bad.err) + ' :: ' + bad.sql.slice(0, 80)); } catch (e) { P(`snippet#${i}/${lg}`, String(e.message || e)); } });
    const out = OUTD[lg] = [];
    for (let ci = 0; ci < COURSE.length; ci++) {
      const ch = COURSE[ci];
      const CHo = { id: ch.id, icon: ch.icon, name: Object.fromEntries(Object.entries(ch.name).map(([k, v]) => [k, tx(pickT(v, lg), lg)])), topic: tx(pickT(ch.topic, lg), lg), ek: ch.ek || [], lessons: [] };
      out.push(CHo);
      if (ch.__skip) { CHo.__skip = true; continue; }
      for (const L of ch.lessons) {
        const LL = { id: L.id, title: tx(pickT(L.title, lg), lg), theory: TT(L.theory, lg), ex: [], tasks: [] };
        if (L.more) LL.more = TT(L.more, lg);
        CHo.lessons.push(LL);
        for (const [k, ex] of (L.ex || []).entries()) {
          const w = `${ch.id}/${L.id}/ex${k}/${lg}`;
          const E = { title: tx(pickT(ex.title, lg), lg), code: tx(ex.code, lg).replace(/^\n+|\s+$/g, ''), lang: ex.lang || DEF_LANG, db: dbn(ex.db) };
          for (const kk of ['use', 'inMysql', 'user']) if (ex[kk] !== undefined) E[kk] = typeof ex[kk] === 'string' ? tx(ex[kk], lg) : ex[kk];
          if (ex.post) E.post = JSON.parse(tx(JSON.stringify(ex.post), lg)); if (ex.get) E.get = JSON.parse(tx(JSON.stringify(ex.get), lg)); if (ex.files) E.files = resolveFiles(JSON.parse(tx(JSON.stringify(ex.files), lg)));
          for (const kk of ['reqs', 'session', 'cookie', 'fs']) if (ex[kk]) E[kk] = JSON.parse(tx(JSON.stringify(ex[kk]), lg));
          if (ex.cap) E.cap = TT(ex.cap, lg);
          if (ex.err) E.err = true;
          LL.ex.push(E); if (lg === LGS[0]) nex++;
          try {
            if (E.lang === 'sql') { const r = KCHK.runSql(E.code, { dbs: DB_LG, db: E.db, use: E.use, force: true }); const bad = r.results.find(x => x.err); if (bad && !ex.err) P(w, 'example fails: ' + bad.err + ' :: ' + bad.sql.slice(0, 80)); if (!bad && ex.err) P(w, 'example should fail'); }
            else if (E.lang === 'php') { const r = KCHK.runPhp(E.code, { dbs: DB_LG, db: E.db, post: E.post, get: E.get, files: E.files , reqs: E.reqs, session: E.session, cookie: E.cookie, fs: E.fs }); if ((r.err || /<b>(Warning|Fatal error|Parse error)<\/b>/.test(r.html)) && !ex.err) P(w, 'php example: ' + (r.err ? r.err.msg : 'warning') + ' ' + r.html.slice(0, 200)); }
            else if (E.lang === 'py') { const r = await runPython(E.code, KCHK.freshServer(DB_LG, E.db)); if (r.code && !ex.err) P(w, 'py example: ' + r.err.slice(-300)); E.out = r.out; }
            else if (E.lang === 'cli') { KCHK.runCli(E.code, { dbs: DB_LG, db: E.db, files: E.files, inMysql: E.inMysql, use: E.use }); }
          } catch (e) { P(w, 'example crash: ' + (e.stack || e)); }
        }
        for (const [k, t] of L.tasks.entries()) {
          const id = `${L.id}.${k + 1}`; const w = `${ch.id}/${id}/${lg}`; const tid = CID + ':' + id;
          if (![1, 2, 3].includes(t.l)) P(w, 'bad level ' + t.l);
          const o = { id, t: t.t, l: t.l }; if (t.kind) o.kind = t.kind;
          o.q = TT(t.q, lg);
          if (t.er) o.er = JSON.parse(tx(JSON.stringify(t.er), lg)); if (t.notation) o.notation = t.notation;
          const sec = {};
          if (t.why) sec.why = TT(t.why, lg); else if (t.t !== 'code') P(w, 'missing why');
          if (t.hint) o.hint = TT(t.hint, lg);
          if (lg === LGS[0]) ntask++;
          try {
            switch (t.t) {
              case 'quiz': {
                if (t.svg) o.svg = t.svg;
                if (t.kind === 'out') {
                  const spec = specOf(t, lg); const code = tx(t.code, lg).replace(/^\n+|\s+$/g, '');
                  o.code = code; o.lang = spec.lang; o.db = spec.db; if (spec.post) o.post = spec.post; if (spec.get) o.get = spec.get; if (spec.files) o.files = spec.files; for (const k of ['reqs', 'session', 'cookie', 'fs']) if (spec[k]) o[k] = spec[k]; if (t.use) o.use = t.use; if (spec.user) o.user = spec.user; if (t.inMysql) o.inMysql = true;
                  let shown;
                  if (spec.lang === 'sql') shown = sqlOutAnswer(KCHK.runSql(code, { dbs: DB_LG, db: spec.db, use: spec.use, user: spec.user }), t.show);
                  else if (spec.lang === 'php') { const r = KCHK.runPhp(code, { dbs: DB_LG, db: spec.db, post: spec.post, get: spec.get, files: spec.files , reqs: spec.reqs, session: spec.session, cookie: spec.cookie, fs: spec.fs }); shown = t.show === 'html' ? r.html.trim() : KCHK.pageText(r.html, lg); }
                  else if (spec.lang === 'py') { const r = await runPython(code, KCHK.freshServer(DB_LG, spec.db)); shown = norm(r.out + (r.code ? r.err.split('\n').pop() : '')); }
                  else if (spec.lang === 'cli') { const r = KCHK.runCli(code, { dbs: DB_LG, db: spec.db, files: spec.files, inMysql: t.inMysql, use: t.use }); shown = norm(norm(r.out).split('\n').slice(-((t.lastLines || 999))).join('\n')); }
                  shown = norm(shown);
                  if (process.env.SHOWOUT) console.log('  [' + lg + '] ' + (t.q ? String(pickT(t.q, lg)).slice(0, 40) : '') + ' => ' + JSON.stringify(shown));
                  if (!shown) P(w, 'out: empty value');
                  const wrong = (t.wrong || []).map(x => norm(tx(pickT(x, lg), lg)));
                  const opts = [shown].concat(wrong);
                  if (new Set(opts).size !== opts.length) P(w, 'out: a wrong option equals the right one / duplicates: ' + JSON.stringify(opts));
                  o.opts = shuffleSeeded(opts, id); o.ah = Seal.h(tid, shown);
                  break;
                }
                const opts = t.opts.map(x => tx(pickT(x, lg), lg));
                if (new Set(opts).size !== opts.length) P(w, 'duplicate opts');
                if (t.code) { o.code = tx(pickT(t.code, lg), lg).replace(/^\n+|\s+$/g, ''); o.lang = t.lang || DEF_LANG; }
                o.opts = shuffleSeeded(opts, id); o.ah = Seal.h(tid, opts[0]);
                break;
              }
              case 'fill': {
                const code = tx(t.code, lg).replace(/^\n+|\s+$/g, '');
                if (!/__\{/.test(code)) { P(w, 'fill: no blanks'); break; }
                const blanks = []; const shown = code.replace(/__\{([^}]*)\}__/g, (m, a) => { blanks.push(a.split('|||')); return '___'; });
                o.code = shown; o.lang = t.lang || DEF_LANG; o.n = blanks.length;
                o.ansh = blanks.map((alts, i) => alts.map(x => Seal.h(tid + '#' + i, Seal.nrm(x))));
                sec.sol = blanks.map(a => a[0]);
                const spec = resolveMode(specOf(t, lg), solOf(code));
                if (spec.db.length || spec.lang !== 'sql') {
                  const r = await keyOf(spec, solOf(code));
                  if (r.err && !spec.allowErr) P(w, 'fill: solution fails: ' + (r.err.message || r.err.msg || r.err));
                  else { o.ck = spec; o.kh = Seal.h(tid, r.key); }
                }
                break;
              }
              case 'bug': {
                const code = solOf(tx(t.code, lg)).replace(/^\n+|\s+$/g, '');
                const [good, bad] = t.bug.map(x => tx(x, lg));
                const lines = code.split('\n'); const ln = lines.findIndex(l => l.includes(good));
                if (ln < 0) { P(w, 'bug: fragment not found: ' + good); break; }
                if (lines.filter(l => l.includes(good)).length !== 1) P(w, 'bug: fragment not unique: ' + good);
                if (good === bad) P(w, 'bug: good == bad');
                const buggy = lines.slice(); buggy[ln] = buggy[ln].replace(good, bad);
                o.code = buggy.join('\n'); o.lang = t.lang || DEF_LANG; o.lh = Seal.h(tid, ln + 1);
                sec.fix = lines[ln].trim(); sec.line = ln + 1;
                const spec = resolveMode(specOf(t, lg), code);
                if (spec.db.length || spec.lang !== 'sql' && !t.static) {
                  const a = await keyOf(spec, code), b = await keyOf(spec, o.code);
                  if (a.err && !spec.allowErr) P(w, 'bug: correct version fails: ' + (a.err.message || a.err.msg || a.err));
                  if (!b.err && a.key === b.key && !t.static) P(w, 'bug: buggy version gives the same result');
                  o.ck = spec; o.db = spec.db;
                } else {
                  // bez bazy: przynajmniej składnia poprawnej wersji
                  if (spec.lang === 'sql' && !t.static) for (const p of K.splitScript(code)) { try { K.parse(p.sql); } catch (e) { P(w, 'bug: correct version syntax: ' + e); } }
                }
                break;
              }
              case 'code': {
                const raw = tx(t.code, lg).replace(/^\n+|\s+$/g, '');
                const lang = t.lang || DEF_LANG;
                const sol = solOf(raw);
                const start = t.start !== undefined ? tx(t.start, lg) : startOf(raw, lang);
                const spec = resolveMode(specOf(t, lg), sol);
                o.start = start; o.lang = lang; o.ck = spec;
                if (t.must) o.must = t.must.map(x => tx(x, lg)); if (t.mustNot) o.mustNot = t.mustNot.map(x => tx(x, lg));
                for (const re of o.must || []) if (!new RegExp(re, 'i').test(sol)) P(w, 'code: solution misses must ' + re);
                for (const re of o.mustNot || []) if (new RegExp(re, 'i').test(sol)) P(w, 'code: solution has mustNot ' + re);
                sec.sol = sol;
                const a = await keyOf(spec, sol);
                if (a.err && !spec.allowErr) { P(w, 'code: solution fails: ' + (a.err.message || a.err.msg || a.err)); break; }
                o.kh = Seal.h(tid, a.key);
                if (a.res) o.meta = { rows: a.res.rows.length, cols: a.res.cols.length };
                const b = await keyOf(spec, start);
                if (!b.err && b.key === a.key && !(o.must || []).some(re => !new RegExp(re, 'i').test(start))) P(w, 'code: starter already passes');
                break;
              }
              default: P(w, 'unknown type ' + t.t);
            }
          } catch (e) { P(w, 'crash: ' + (e.stack || e)); }
          o.x = Seal.seal(tid + '/' + lg, sec);
          LL.tasks.push(o);
        }
      }
    }
  }
  COURSE.forEach((ch, ci) => { if (ch.__skip) return; const n = ch.lessons.reduce((a, L) => a + L.tasks.length, 0); const lv = [1, 2, 3].map(l => ch.lessons.reduce((a, L) => a + L.tasks.filter(t => t.l === l).length, 0)); console.log(`${String(ci + 1).padStart(2)} ${ch.id.padEnd(14)} ${String(n).padStart(3)} zadań (poziomy ${lv.join('/')})`); if (n < 30) P(ch.id, `only ${n} tasks (< 30)`); });
  console.log(`${COURSE.length} działów · ${ntask} zadań · ${nex} przykładów · ${Object.keys(DBS).length} baz`);
  if (problems.length) { console.log('\nPROBLEMY (' + problems.length + '):'); problems.slice(0, 150).forEach(p => console.log(' - ' + p)); if (!opt('force')) process.exit(1); }
  if (CHECKONLY || ONLY || FAST) { console.log('OK (nothing written)'); process.exit(0); }
  fs.mkdirSync(path.join(ROOT, 'js', 'data'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'js', 'data', 'course.js'), '/* Wygenerowane przez tools/build.js – nie edytuj ręcznie */\nwindow.COURSE = ' + JSON.stringify({ [CID]: OUTD }) + ';\nwindow.COURSE_DBS = ' + JSON.stringify(DBOUT) + ';\n');
  console.log('written js/data/course.js ' + Math.round(fs.statSync(path.join(ROOT, 'js', 'data', 'course.js')).size / 1024) + ' KB');
})().catch(e => { console.error(e); process.exit(2); });
