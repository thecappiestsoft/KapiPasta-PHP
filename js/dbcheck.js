/* ===== KapiPasta - Bazy Danych: wspólne uruchamianie i sprawdzanie (aplikacja + tools/build.js) =====
   Kod ucznia działa na świeżej kopii bazy zadania. Wynik porównujemy z wynikiem rozwiązania wzorcowego:
   - SQL „rows”: zbiór wierszy (kolejność ważna, gdy wzorzec ma ORDER BY),
   - SQL „state”: stan bazy po wykonaniu (sondy: zawartość tabel, struktura, klucze obce, uprawnienia…),
   - PHP / Python / konsola: wypisany tekst albo stan bazy. */
(function (G) {
'use strict';
const K = G.KSQL; const DEF_LANG = 'php';
const lc = s => String(s).toLowerCase();
const CLOCK = '2026-06-15 10:00:00';
const SRV_CACHE = {};
// świeży serwer z bazami zadania (skrypty z COURSE_DBS)
function freshServer(dbs, names, extra) {
  const key = (names || []).join(',') + '|' + (extra || '');
  if (!SRV_CACHE[key]) {
    const srv = K.createServer(); srv.clock = CLOCK; const s = srv.session();
    for (const n of names || []) { const sql = dbs[n]; if (sql === undefined) throw new Error('unknown db ' + n); const r = s.script(sql); const bad = r.find(x => x.err); if (bad) throw new Error(`db ${n}: ${bad.err} :: ${bad.sql.slice(0, 120)}`); }
    if (extra) { const r = s.script(extra); const bad = r.find(x => x.err); if (bad) throw new Error('extra: ' + bad.err); }
    SRV_CACHE[key] = JSON.stringify(srv);
  }
  const srv = K.Server.fromJSON(SRV_CACHE[key]); srv.clock = CLOCK; return srv;
}
const fmtCell = v => { const f = K.fmtVal(v); return f === null ? 'NULL' : f; };
// skrót wyniku: kolumny + wiersze
function resKey(res, ordered, names) {
  const rows = res.rows.map(r => r.map(fmtCell).join('\u241f'));
  if (!ordered) rows.sort();
  return (names ? res.cols.map(c => lc(c.name)).join(',') : String(res.cols.length)) + '#' + rows.join('\u241e');
}
const hasOrder = sql => { try { const st = K.parse(lastStmt(sql)); return !!(st.order && st.order.length); } catch (e) { return /\border\s+by\b/i.test(sql); } };
function lastStmt(sql) { const parts = K.splitScript(sql); return parts.length ? parts[parts.length - 1].sql : ''; }

/* ---------- sondy stanu bazy ---------- */
function probe(srv, p, db) {
  const s = srv.session({ db: db && srv.db(db) ? db : undefined });
  const [kind, arg] = p.includes(':') ? [p.slice(0, p.indexOf(':')), p.slice(p.indexOf(':') + 1)] : [p, ''];
  const tbl = n => { const [d, t] = n.includes('.') ? n.split('.') : [db, n]; const D = srv.db(d); return D && D.tables[lc(t)]; };
  switch (kind) {
    case 'rows': { const t = tbl(arg); if (!t) return `rows ${arg}: brak tabeli`; return `rows ${arg}: ` + t.rows.map(r => r.map(fmtCell).join('|')).sort().join(' / '); }
    case 'rowsc': { const t = tbl(arg); if (!t) return `rowsc ${arg}: brak tabeli`; return `rowsc ${arg}: ` + t.rows.map(r => t.cols.map((c, i) => c.name.toLowerCase() + '=' + fmtCell(r[i])).sort().join(',')).sort().join(' / '); }
    case 'count': { const t = tbl(arg); return `count ${arg}: ` + (t ? t.rows.length : 'brak'); }
    case 'desc': { const t = tbl(arg); if (!t) return `desc ${arg}: brak tabeli`; return `desc ${arg}: ` + t.cols.map(c => [lc(c.name), K.typeStr(c.type), c.notNull ? 'NO' : 'YES', K.keyOfCol(t, c) === 'PRI' ? 'PRI' : '', c.def === undefined || c.def === null ? '' : (c.defExpr ? c.def : fmtCell(c.def)), c.ai ? 'ai' : ''].join(' ')).join(' | '); }
    case 'cols': { const t = tbl(arg); if (!t) return `cols ${arg}: brak tabeli`; return `cols ${arg}: ` + t.cols.map(c => lc(c.name) + ' ' + K.typeStr(c.type)).join(', '); }
    case 'colnames': { const t = tbl(arg); if (!t) return `colnames ${arg}: brak tabeli`; return `colnames ${arg}: ` + t.cols.map(c => lc(c.name)).join(','); }
    case 'pk': { const t = tbl(arg); return `pk ${arg}: ` + (t ? (t.pk || []).map(lc).join(',') : 'brak'); }
    case 'uniq': { const t = tbl(arg); return `uniq ${arg}: ` + (t ? (t.uniques || []).map(u => u.cols.map(lc).join('+')).sort().join(',') : 'brak'); }
    case 'fks': { const t = tbl(arg); return `fks ${arg}: ` + (t ? (t.fks || []).map(f => `${f.cols.map(lc).join('+')}->${lc(f.refTable)}(${f.refCols.map(lc).join('+')})${f.onDel !== 'RESTRICT' && f.onDel !== 'NO ACTION' ? ' del:' + f.onDel : ''}${f.onUpd !== 'RESTRICT' && f.onUpd !== 'NO ACTION' ? ' upd:' + f.onUpd : ''}`).sort().join(', ') : 'brak'); }
    case 'engine': { const t = tbl(arg); return `engine ${arg}: ` + (t ? lc(t.engine) : 'brak'); }
    case 'ai': { const t = tbl(arg); return `ai ${arg}: ` + (t ? t.ai : 'brak'); }
    case 'tables': { const D = srv.db(arg || db); return `tables ${arg || db}: ` + (D ? Object.keys(D.tables).sort().join(',') : 'brak bazy'); }
    case 'dbs': return 'dbs: ' + Object.values(srv.dbs).map(d => lc(d.name)).sort().join(',');
    case 'db': return `db ${arg}: ` + (srv.db(arg) ? 'jest' : 'brak');
    case 'users': return 'users: ' + Object.keys(srv.users).sort().join(',');
    case 'grants': { const [u, h] = arg.split('@'); try { const r = s.query(`SHOW GRANTS FOR '${u}'@'${h || 'localhost'}'`); return `grants ${arg}: ` + r.rows.map(x => x[0].replace(/ IDENTIFIED BY PASSWORD '[^']*'/, '')).sort().join(' ; '); } catch (e) { return `grants ${arg}: brak`; } }
    case 'pass': { const [u, h] = arg.split('@'); const a = srv.users[lc(u) + '@' + lc(h || 'localhost')]; return `pass ${arg}: ` + (a ? a.hash : 'brak'); }
    case 'sql': { try { const r = s.query(arg); return `sql ${arg}: ` + resKey(r, hasOrder(arg), false); } catch (e) { return `sql ${arg}: ERROR ${e.code || e.message}`; } }
    case 'file': return `file ${arg}: ` + (srv.__files && srv.__files[arg] !== undefined ? 'jest' : 'brak');
  }
  return 'unknown probe ' + p;
}
// domyślne sondy dla DML: zawartość wszystkich tabel bazy
function defaultProbes(srv, db, kind) {
  const D = srv.db(db); if (!D) return ['dbs'];
  const tabs = Object.keys(D.tables).sort();
  if (kind === 'ddl') return ['tables:' + db].concat(tabs.flatMap(t => ['desc:' + t, 'fks:' + t, 'uniq:' + t]));
  return tabs.map(t => 'rows:' + t);
}

/* ---------- uruchomienie kodu ucznia ---------- */
// o: { lang, dbs, db:[nazwy], use, post, get, stdin, files }
// wynik: { results:[{sql,res|err}] (SQL), html (PHP), out/err (Python/konsola), srv }
function runSql(code, o) {
  const srv = freshServer(o.dbs, o.db || []);
  const s = srv.session({ db: o.use || (o.db && o.db[0]) });
  if (o.user) s.user = { user: o.user.split('@')[0], host: 'localhost' }, s.acc = srv.users[lc(o.user.split('@')[0]) + '@localhost'] || s.acc;
  const results = s.script(code, { force: !!o.force });
  return { results, srv, sess: s };
}
// Uruchamia skrypt PHP raz albo kilka razy (o.reqs = kolejne żądania przeglądarki); sesja, ciasteczka i pliki przechodzą między żądaniami.
function runPhp(code, o) {
  const srv = freshServer(o.dbs, o.db || []);
  const reqs = o.reqs && o.reqs.length ? o.reqs : [{ get: o.get, post: o.post }];
  let session = JSON.parse(JSON.stringify(o.session || {})), cookie = Object.assign({}, o.cookie || {}), fs = Object.assign({}, o.fs || {});
  let r = null; const pages = [];
  for (const q of reqs) {
    r = G.KPHP.run(q.code !== undefined ? q.code : code, { srv, post: q.post, get: q.get, files: o.files, session, cookie: Object.assign({}, cookie, q.cookie || {}), fs });
    session = r.session || {}; fs = r.fs || fs;
    for (const [k, c] of Object.entries(r.cookies || {})) { if (c.deleted || c.value === '') delete cookie[k]; else cookie[k] = c.value; }
    pages.push(r.html); if (r.err) break;
  }
  return { html: r.html, err: r.err, srv, session, cookie, fs, pages, headers: r.headers, location: r.location, sessionStarted: r.sessionStarted };
}
// sondy stanu dla PHP: session, cookie, fs:plik, files, location
function phpProbe(run, p) {
  const sortObj = v => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, k) => (a[k] = sortObj(v[k]), a), {}) : v);
  if (p === 'session') return 'session ' + JSON.stringify(sortObj(run.session || {}));
  if (p === 'cookie') return 'cookie ' + JSON.stringify(sortObj(run.cookie || {}));
  if (p === 'files') return 'files ' + Object.keys(run.fs || {}).sort().join(',');
  if (p.startsWith('fs:')) { const f = p.slice(3); return 'fs ' + f + ' ' + (f in (run.fs || {}) ? JSON.stringify(run.fs[f].replace(/\r\n/g, '\n')) : '<brak>'); }
  if (p === 'location') return 'location ' + (run.location || '');
  if (p === 'pages') return 'pages ' + run.pages.map(h => visibleText(h)).join(' ‖ ');
  return null;
}
function runCli(code, o) {
  const srv = freshServer(o.dbs, o.db || []);
  const files = Object.assign({}, o.files || {});
  const con = new K.Console({ srv, files, cwd: 'C:\\xampp\\mysql\\bin' });
  if (o.inMysql) { con.input('mysql -u root' + (o.use ? ' ' + o.use : '')); }
  const lines = String(code).split('\n'); let out = '';
  for (const l of lines) { if (/^\s*(--|#|rem\b|::)/i.test(l) && con.mode === 'shell') continue; const p = con.prompt(); const r = con.input(l); out += (con.pending ? '' : '') + p + l + '\n' + (r ? r + '\n' : ''); }
  srv.__files = files;
  return { out, srv, con };
}
// tekst widoczny na stronie (porównanie wyników PHP): bez znaczników, z normalizacją odstępów
// tekst strony tak, jak pokaże go przeglądarka: zwykłe \n i spacje w HTML zlewają się w jedną spację,
// nowe linie robią <br>, bloki (<p>, <h1>, <li>, <tr>…) i <pre>; komórki tabeli oddziela „ | ”
function visibleText(html) {
  let s = String(html).replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<head[\s\S]*?<\/head>/gi, '').replace(/<title[\s\S]*?<\/title>/gi, '');
  s = s.replace(/(<pre[^>]*>)([\s\S]*?)(<\/pre>)/gi, (m, a, c, b) => a + c.replace(/\n/g, '\u0001').replace(/ /g, '\u0002') + b);
  s = s.replace(/\s+/g, ' ');
  const BL = 'p|div|tr|li|h\\d|table|ul|ol|dl|dt|dd|form|section|header|footer|main|nav|article|aside|pre|blockquote|hr|fieldset|legend|figure|figcaption|caption|thead|tbody|label-block';
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(new RegExp('</?(' + BL + ')(\\s[^>]*)?>', 'gi'), '\n').replace(/<\/t[dh]>/gi, ' | ');
  s = s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/\u0001/g, '\n').replace(/\u0002/g, ' ');
  return s.split('\n').map(l => l.replace(/[ \t]+/g, ' ').replace(/\s*\|\s*$/, '').trim()).filter(Boolean).join('\n');
}
// tekst strony z komunikatami PHP w skróconej postaci: „Warning: Undefined variable $x (linia 3)”
function pageText(html, lg) {
  lg = lg || (G.S && G.S.lang) || 'pl';
  const h = String(html).replace(/<br \/>\n<b>([A-Za-z ]+)<\/b>:\s+([\s\S]*?) in <b>[^<]*<\/b> on line <b>(\d+)<\/b><br \/>\n/g, (m, kind, msg, ln) => `<br>[${kind}: ${msg.replace(/^([\s\S]*) in C:\\[^\n]*?:\d+\nStack trace:[\s\S]*thrown$/, '$1').replace(/C:\\xampp\\htdocs\\kapi\\/g, '').trim()} (${lg === 'en' ? 'line' : 'linia'} ${ln})]<br>`);
  return visibleText(h);
}
// HTML strukturalnie: nazwy znaczników i tekst (do zadań, w których liczy się tabela HTML)
function htmlShape(html) { return String(html).replace(/\s+/g, ' ').replace(/>\s+</g, '><').replace(/<(\w+)[^>]*>/g, '<$1>').toLowerCase().trim(); }

/* klucz porównania wyniku zadania (ten sam w build i w aplikacji) */
function taskKey(spec, code, o) {
  const lang = spec.lang || DEF_LANG;
  if (lang === 'sql') {
    const run = runSql(code, Object.assign({}, o, { db: spec.db, use: spec.use, user: spec.user }));
    const err = run.results.find(x => x.err);
    if (spec.mode === 'rows' || spec.mode === 'ordered' || !spec.mode) {
      if (err) return { err: err.err, run };
      const last = run.results.filter(x => x.res && x.res.cols && x.res.cols.length).pop();
      if (!last) return { err: { code: 0, message: 'noresult' }, run };
      return { key: resKey(last.res, spec.mode === 'ordered', !!spec.names), res: last.res, run };
    }
    // stan bazy
    if (err && !spec.allowErr) return { err: err.err, run };
    const db = spec.use || (spec.db && spec.db[0]);
    const probes = spec.probe || defaultProbes(run.srv, db, spec.mode === 'ddl' ? 'ddl' : 'dml');
    return { key: probes.map(p => probe(run.srv, p, db)).join('\n'), probes, run };
  }
  if (lang === 'php') {
    const run = runPhp(code, Object.assign({}, o, { db: spec.db, post: spec.post, get: spec.get, reqs: spec.reqs, session: spec.session, cookie: spec.cookie, fs: spec.fs, files: spec.files }));
    if (spec.mode === 'state') { const db = spec.use || (spec.db && spec.db[0]); const probes = spec.probe || defaultProbes(run.srv, db); return { key: probes.map(p => phpProbe(run, p) ?? probe(run.srv, p, db)).join('\n') + (spec.out ? '\n' + pageText(run.html, o.lg) : ''), html: run.html, err: run.err, run }; }
    const pg = h => (spec.mode === 'html' ? htmlShape(h) : pageText(h, o.lg));
    let key = run.pages.length > 1 ? run.pages.map(pg).join('\n‖\n') : pg(run.html);
    const extra = (spec.probe || []).filter(p => p !== 'pages'); if (extra.length) key += '\n' + extra.map(p => phpProbe(run, p) ?? probe(run.srv, p, spec.use || (spec.db && spec.db[0]))).join('\n');
    return { key, html: run.html, err: run.err, run };
  }
  if (lang === 'cli') {
    const run = runCli(code, Object.assign({}, o, { db: spec.db, files: spec.files, inMysql: spec.inMysql, use: spec.use }));
    const db = spec.use || (spec.db && spec.db[0]);
    const probes = spec.probe || defaultProbes(run.srv, db);
    return { key: probes.map(p => probe(run.srv, p, db)).join('\n'), out: run.out, run };
  }
  throw new Error('lang ' + lang);
}
G.KCHK = { freshServer, runSql, runPhp, runCli, probe, phpProbe, defaultProbes, resKey, visibleText, pageText, htmlShape, taskKey, hasOrder, CLOCK, SRV_CACHE };
})(typeof window !== 'undefined' ? window : globalThis);
