/* ===== KapiPasta - PHP: lekcje, zadania, podgląd strony w przeglądarce, plac zabaw =====
   Nadpisuje ogólne widoki z js/app.js. Zapytania wykonuje KapiSQL (js/sql), PHP – KapiPHP, Python – Pyodide;
   sprawdzanie zadań: js/dbcheck.js (to samo co w tools/build.js). */
const DEF_LANG = 'php';
const DBS_ALL = window.COURSE_DBS || {};
const dbsLang = () => DBS_ALL[S.lang] || DBS_ALL.pl || {};
const unescH = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
let CUR_DB = null; // baza pokazywana na pasku (ostatnio użyta)
window.curDbName = () => CUR_DB || (S.lang === 'en' ? 'library' : 'biblioteka');

/* ---------- podświetlanie składni: SQL, PHP, konsola ---------- */
const SQL_KW = new Set('SELECT FROM WHERE AND OR NOT XOR IN IS NULL LIKE BETWEEN EXISTS AS DISTINCT ORDER BY GROUP HAVING LIMIT OFFSET ASC DESC JOIN INNER LEFT RIGHT OUTER CROSS NATURAL ON USING UNION ALL INSERT INTO VALUES VALUE UPDATE SET DELETE CREATE TABLE DATABASE SCHEMA DROP ALTER ADD COLUMN MODIFY CHANGE RENAME TO PRIMARY KEY FOREIGN REFERENCES UNIQUE INDEX DEFAULT AUTO_INCREMENT CONSTRAINT CHECK CASCADE RESTRICT ACTION NO IF USE SHOW TABLES DATABASES DESCRIBE DESC GRANT REVOKE PRIVILEGES USER IDENTIFIED WITH OPTION FLUSH TRUNCATE VIEW CASE WHEN THEN ELSE END ENGINE CHARSET CHARACTER COLLATE TRUE FALSE UNSIGNED START TRANSACTION COMMIT ROLLBACK SOURCE INTERVAL DIV MOD REPLACE IGNORE DUPLICATE FIRST AFTER COMMENT ROLLUP GRANTS FOR PASSWORD EXPLAIN'.split(' '));
const SQL_TY = new Set('INT INTEGER TINYINT SMALLINT MEDIUMINT BIGINT DECIMAL NUMERIC FLOAT DOUBLE REAL BIT BOOL BOOLEAN CHAR VARCHAR TEXT TINYTEXT MEDIUMTEXT LONGTEXT BLOB ENUM DATE DATETIME TIMESTAMP TIME YEAR JSON'.split(' '));
function hlSql(code) {
  return String(code).replace(/(--[ \t][^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|('(?:\\.|''|[^'\\])*'|"(?:\\.|""|[^"\\])*")|(`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w$]*)(\s*\()?|([<>&])/g, (m, cm, st, bq, nu, w, par, sp) => {
    if (cm) return `<span class="c">${esc(cm)}</span>`; if (st) return `<span class="s">${esc(st)}</span>`; if (bq) return `<span class="f">${esc(bq)}</span>`; if (nu) return `<span class="n">${nu}</span>`;
    if (sp) return esc(sp);
    const U = w.toUpperCase();
    if (SQL_TY.has(U)) return `<span class="t">${w}</span>${par || ''}`;
    if (par && KSQL.FN_NAMES.includes(U) || par && KSQL.AGG.has(U)) return `<span class="fn">${w}</span>${par}`;
    if (SQL_KW.has(U)) return `<span class="k">${w}</span>${par || ''}`;
    return w + (par || '');
  });
}
const PHP_KW = new Set('echo print if else elseif endif while endwhile for endfor foreach endforeach as function return true false null new isset empty die exit and or break continue switch case default require include global try catch throw array'.split(' '));
function hlPhpCode(code) {
  return String(code).replace(/(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|(\$[A-Za-z_]\w*)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)(\s*\()?|([<>&])/g, (m, cm, st, vr, nu, w, par, sp) => {
    if (cm) return `<span class="c">${esc(cm)}</span>`;
    if (st) return `<span class="s">${esc(st).replace(/(\$[A-Za-z_]\w*)/g, '<span class="v">$1</span>')}</span>`;
    if (vr) return `<span class="v">${vr}</span>`; if (nu) return `<span class="n">${nu}</span>`; if (sp) return esc(sp);
    if (PHP_KW.has(w.toLowerCase())) return `<span class="k">${w}</span>${par || ''}`;
    if (par) return `<span class="fn">${w}</span>${par}`;
    return w;
  });
}
function hlPhp(code) {
  // HTML poza <?php ?> podświetlany jak XML
  let out = ''; let i = 0; const s = String(code);
  while (i < s.length) {
    const j = s.indexOf('<?', i);
    if (j < 0) { out += hlXml(s.slice(i)); break; }
    out += hlXml(s.slice(i, j));
    const e = s.indexOf('?>', j); const end = e < 0 ? s.length : e + 2;
    const tag = s.startsWith('<?=', j) ? '<?=' : s.startsWith('<?php', j) ? '<?php' : '<?';
    out += `<span class="ph">${esc(tag)}</span>` + hlPhpCode(s.slice(j + tag.length, e < 0 ? s.length : e)) + (e < 0 ? '' : '<span class="ph">?&gt;</span>');
    i = end;
  }
  return out;
}
function hlCli(code) { return String(code).split('\n').map(l => (/^\s*(rem\b|::|--|#)/i.test(l) ? `<span class="c">${esc(l)}</span>` : l.replace(/^(\s*)(\S+)(.*)$/, (m, a, b, c) => esc(a) + `<span class="k">${esc(b)}</span>` + hlSql(c)))).join('\n'); }
const _hl0 = hl;
hl = function (code, lang) { if (lang === 'sql') return hlSql(code); if (lang === 'php') return hlPhp(code); if (lang === 'cli') return hlCli(code); if (lang === 'html') return hlXml(code); return _hl0(code, lang); };
const LANG_FILE = { sql: 'kwerendy.sql', php: 'index.php', py: 'main.py', cli: 'XAMPP Shell', html: 'index.html' };
const langTitle = (lang, db) => (lang === 'sql' && db ? `${db} › SQL` : LANG_FILE[lang] || 'kwerendy.sql');
const kh = l => ({ sql: ['⇥', ';', ',', '*', '(', ')', "'", '=', '<', '>', 'SELECT', 'FROM', 'WHERE', 'ORDER BY', 'GROUP BY', 'JOIN', 'ON'], php: ['⇥', '$', ';', '(', ')', '{', '}', '[', ']', "'", '"', '.', '=', '->', '=>', '<?php', '?>'], py: ['⇥', ':', '(', ')', '[', ']', '=', '"', "'", '.', ',', '%s'], cli: ['-u', 'root', '-p', '<', '>', ';', 'mysql', 'mysqldump', 'source'] }[l] || []);
keysBar = function (lang) { const k = kh(lang); return k.length ? `<div class="keys">${k.map(x => `<button data-key="${esc(x)}">${esc(x)}</button>`).join('')}</div>` : ''; };

/* ---------- wyniki zapytań: phpMyAdmin albo konsola ---------- */
const secsStr = () => (S.lang === 'pl' ? '0,0004' : '0.0004');
function cellHtml(v) { const f = KSQL.fmtVal(v); if (f === null) return '<i class="nul">NULL</i>'; return esc(f).replace(/\n/g, '<br>'); }
function gridHtml(res) {
  const num = res.cols.map((_, i) => res.rows.length && res.rows.every(r => r[i] === null || KSQL.isNum(r[i])));
  return `<div class="pma-grid"><table><thead><tr>${res.cols.map(c => `<th>${esc(c.name)}</th>`).join('')}</tr></thead><tbody>${res.rows.map(r => `<tr>${r.map((v, i) => `<td class="${num[i] ? 'r' : ''}">${cellHtml(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function pmaOne(x) {
  const q = `<div class="pma-sql">${hlSql(x.sql)}</div>`;
  if (x.err) return `<div class="pma-msg err"><b>${S.lang === 'pl' ? 'Błąd' : 'Error'}</b><div class="pma-sub">${S.lang === 'pl' ? 'Zapytanie SQL' : 'SQL query'}:</div>${q}<div class="pma-sub">${S.lang === 'pl' ? 'MySQL zwrócił komunikat:' : 'MySQL said:'}</div><code class="pma-err">#${x.err.code} - ${esc(x.err.message)}</code></div>`;
  const r = x.res; const wn = (x.warnings || []).length;
  const warn = wn ? `<div class="pma-msg warn">⚠ ${x.warnings.map(w => `${esc(w.level)} #${w.code} ${esc(w.msg)}`).join('<br>')}</div>` : '';
  if (r.cols && r.cols.length) {
    if (!r.rows.length) return `<div class="pma-msg ok">✔ ${tr('pmaEmpty', { s: secsStr() })}</div>${q}${gridHtml(r)}${warn}`;
    return `<div class="pma-msg ok">✔ ${tr('pmaOk', { n: r.rows.length - 1, t: r.rows.length, s: secsStr() })}</div>${q}${gridHtml(r)}${warn}`;
  }
  if (r.msg === 'Database changed') return `<div class="pma-msg ok">✔ ${S.lang === 'pl' ? 'Zapytanie SQL zostało wykonane pomyślnie.' : 'Your SQL query has been executed successfully.'}</div>${q}`;
  return `<div class="pma-msg ok">✔ ${tr('pmaAff', { n: r.affected || 0, s: secsStr() })}${r.insertId ? ` ${S.lang === 'pl' ? 'Identyfikator wstawionego wiersza' : 'Inserted row id'}: ${r.insertId}` : ''}${r.info ? '<br><span class="muted">' + esc(r.info) + '</span>' : ''}</div>${q}${warn}`;
}
function cliOne(x, db) {
  const p = `MariaDB [${db || '(none)'}]> `;
  const lines = x.sql.split('\n'); const cmd = lines.map((l, i) => (i ? '    -> ' : p) + l).join('\n') + ';';
  return `<span class="cmd">${esc(cmd)}</span>\n${esc(KSQL.consoleText(x, {}))}\n`;
}
function resultsHtml(results, o = {}) {
  if (!results || !results.length) return '';
  if (S.dbview === 'cli') {
    let db = o.db0 || null; let h = '';
    for (const x of results) { h += cliOne(x, db); if (x.res && x.res.msg === 'Database changed') { const m = /use\s+`?([\w$\u0080-\uffff]+)/i.exec(x.sql); if (m) db = m[1].toLowerCase(); } }
    return `<div class="cli-out"><div class="cli-h">⌨️ ${S.lang === 'pl' ? 'Wiersz polecenia – mysql' : 'Command prompt – mysql'}</div><pre>${h}</pre></div>`;
  }
  return `<div class="pma-out">${results.map(pmaOne).join('')}</div>`;
}
// strona z PHP: kontekst żądania, podgląd w przeglądarce (każde żądanie osobno), źródło HTML i stan po wykonaniu
const PL = () => S.lang === 'pl';
function phpVal(v) { return esc(typeof v === 'string' ? v : JSON.stringify(v)); }
function reqLabel(q, i) {
  const qs = q.get ? '?' + new URLSearchParams(q.get).toString() : '';
  return `${q.post ? 'POST' : 'GET'} /kapi/index.php${qs}${q.post ? ' · ' + phpVal(q.post) : ''}`;
}
// opis tego, z czym startuje skrypt: dane formularza, kolejne żądania, sesja, ciasteczka, pliki na dysku
function phpCtx(o) {
  const L = [];
  if (o.reqs && o.reqs.length) L.push(`🔁 ${PL() ? 'Kolejne żądania przeglądarki' : 'Browser requests in turn'}: <ol class="reqs">${o.reqs.map((q, i) => `<li><code>${reqLabel(q, i)}</code></li>`).join('')}</ol>`);
  else if (o.post || o.get) L.push(`📨 ${tr('formData')}: <code>${phpVal(o.post || o.get)}</code> (${o.post ? 'POST' : 'GET'})`);
  if (o.session && Object.keys(o.session).length) L.push(`🗝️ ${PL() ? 'Sesja na starcie' : 'Session at start'}: <code>$_SESSION = ${phpVal(o.session)}</code>`);
  if (o.cookie && Object.keys(o.cookie).length) L.push(`🍪 ${PL() ? 'Ciasteczka wysłane przez przeglądarkę' : 'Cookies sent by the browser'}: <code>${phpVal(o.cookie)}</code>`);
  if (o.fs && Object.keys(o.fs).length) L.push(`📂 ${PL() ? 'Pliki w folderze kapi' : 'Files in the kapi folder'}: ${Object.entries(o.fs).map(([f, c]) => `<details class="fsf"><summary><code>${esc(f)}</code></summary><pre>${esc(c)}</pre></details>`).join('')}`);
  if (o.files && Object.keys(o.files).length) L.push(`📄 ${PL() ? 'Inne pliki PHP projektu' : 'Other PHP files of the project'}: ${Object.entries(o.files).map(([f, c]) => `<details class="fsf"><summary><code>${esc(f)}</code></summary>${codeBlock(String(c).replace(/\s+$/, ''), { title: f, lang: 'php' })}</details>`).join('')}`);
  return L.length ? `<div class="php-ctx">${L.map(x => `<div>${x}</div>`).join('')}</div>` : '';
}
function pageDoc(html) { return /<html/i.test(html) ? html : `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:Segoe UI,Arial,sans-serif;font-size:14px;margin:12px;color:#222}table{border-collapse:collapse}td,th{border:1px solid #999;padding:3px 8px}</style></head><body>${html}</body></html>`; }
function phpHtml(r, o = {}) {
  const reqs = o.reqs && o.reqs.length ? o.reqs : [{ get: o.get, post: o.post }];
  const pages = r.pages && r.pages.length ? r.pages : [r.html];
  let h = `<div class="php-out">`;
  pages.forEach((pg, i) => {
    const q = reqs[i] || {};
    h += `<div class="br-bar"><span class="dots"><i></i><i></i><i></i></span>${pages.length > 1 ? `<b class="reqno">${i + 1}.</b>` : ''}<span class="url">localhost/kapi/index.php${q.get ? '?' + esc(new URLSearchParams(q.get).toString()) : ''}</span>${q.post ? '<span class="meth">POST</span>' : ''}</div>`;
    h += o.live ? `<iframe class="php-frame live" sandbox="allow-scripts allow-forms" srcdoc="${esc(liveDoc(pageDoc(pg)))}"></iframe><div class="muted" style="font-size:12px">🖱️ ${PL() ? 'Strona działa: wyślij formularz albo kliknij odnośnik, a skrypt uruchomi się ponownie z nowymi danymi.' : 'The page is live: submit a form or click a link and the script runs again with the new data.'}</div>` : `<iframe class="php-frame" sandbox="" srcdoc="${esc(pageDoc(pg))}"></iframe>`;
    h += `<details class="srcv" data-src="1"><summary>${tr('phpSrc')}</summary>${codeBlock(pg.replace(/\s+$/, '') || ' ', { title: 'view-source', lang: 'html' })}</details>`;
  });
  const after = [];
  if (r.location) after.push(`↪️ ${PL() ? 'Przekierowanie' : 'Redirect'}: <code>Location: ${esc(r.location)}</code>`);
  if (r.sessionStarted || (r.session && Object.keys(r.session).length)) after.push(`🗝️ <code>$_SESSION = ${phpVal(r.session || {})}</code>`);
  if (r.cookieOut && Object.keys(r.cookieOut).length) after.push(`🍪 ${PL() ? 'Ciasteczka w przeglądarce' : 'Cookies in the browser'}: <code>${phpVal(r.cookieOut)}</code>`);
  if (r.fs && Object.keys(r.fs).length && JSON.stringify(r.fs) !== JSON.stringify(o.fs || {})) after.push(`📂 ${PL() ? 'Pliki po wykonaniu' : 'Files afterwards'}: ${Object.entries(r.fs).map(([f, c]) => `<details class="fsf" open><summary><code>${esc(f)}</code></summary><pre>${esc(c)}</pre></details>`).join('')}`);
  if (after.length) h += `<div class="php-ctx after"><div class="muted">${PL() ? 'Stan po wykonaniu skryptu' : 'State after the script'}:</div>${after.map(x => `<div>${x}</div>`).join('')}</div>`;
  return h + '</div>';
}
// „żywa” strona w placu zabaw: formularze i odnośniki wracają do skryptu PHP jako nowe żądanie
const LIVE_JS = `<script>(function(){function send(m){parent.postMessage({kapiPhp:m},'*');}
document.addEventListener('submit',function(e){e.preventDefault();var f=e.target,o={};var fd=new FormData(f);fd.forEach(function(v,k){if(k.slice(-2)==='[]'){k=k.slice(0,-2);(o[k]=o[k]||[]).push(String(v));}else o[k]=String(v);});if(e.submitter&&e.submitter.name)o[e.submitter.name]=e.submitter.value||'';send({method:(f.getAttribute('method')||'get').toLowerCase(),action:f.getAttribute('action')||'',data:o});},true);
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href');if(/^(https?:)?\\/\\//.test(h)||h.charAt(0)==='#')return;e.preventDefault();send({method:'get',action:h,data:null});},true);})();<\/script>`;
function liveDoc(doc) { return /<\/body>/i.test(doc) ? doc.replace(/<\/body>/i, LIVE_JS + '</body>') : doc + LIVE_JS; }
window.addEventListener('message', e => {
  const m = e.data && e.data.kapiPhp; if (!m || V.view !== 'sandbox' || SBX.lang !== 'php') return;
  const qs = (m.action.split('?')[1] || ''); const get = Object.fromEntries(new URLSearchParams(qs));
  if (m.method === 'get' && m.data) Object.assign(get, m.data);
  SBX.req = m.method === 'post' ? { get: Object.keys(get).length ? get : undefined, post: m.data } : { get };
  sbRun();
});
document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.src && d.open && window.S) { S.srcViews = (S.srcViews || 0) + 1; if (window.checkBadges) checkBadges(); } }, true);
function pyHtml(r) { return `<div class="run"><div class="run-h"><span class="ri">▶</span> Run: <b>main</b></div><pre class="run-out"><span class="cmd">PS C:\\Users\\Kapi\\PycharmProjects\\kapi_db&gt; python main.py</span>\n${esc(r.out || '')}${r.err ? `<span class="err">${esc(r.err)}</span>` : ''}\n<span class="fin">Process finished with exit code ${r.err ? 1 : 0}</span></pre></div>`; }
function cliRunHtml(r) { return `<div class="cli-out"><div class="cli-h">⌨️ XAMPP Shell</div><pre>${esc(r.out)}</pre></div>`; }

/* ---------- Python (Pyodide, wczytywany dopiero przy pierwszym użyciu) ---------- */
const PY = { st: 'none', p: null, py: null };
PY.load = function () {
  if (this.p) return this.p;
  this.st = 'loading';
  const URL0 = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
  this.p = new Promise((res, rej) => {
    const go = async () => {
      try {
        const py = await loadPyodide({ indexURL: URL0 });
        py.runPython(`
import js, types, sys, traceback
SHIM = ${JSON.stringify(KPY.SHIM)}
mod = types.ModuleType('mysql.connector'); mod.__dict__['_kapisql_bridge'] = lambda s: js.kapiBridge(s)
exec(compile(SHIM, 'mysql/connector/__init__.py', 'exec'), mod.__dict__)
pkg = types.ModuleType('mysql'); pkg.connector = mod; pkg.__path__ = []
sys.modules['mysql'] = pkg; sys.modules['mysql.connector'] = mod; sys.modules['mysql.connector.errors'] = mod.errors
def _kapi_run(src):
    g = {'__name__': '__main__'}
    try:
        exec(compile(src, 'main.py', 'exec'), g)
    except SystemExit:
        pass
    except BaseException as e:
        tb = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == 'main.py']
        sys.stdout.flush()
        print('Traceback (most recent call last):', file=sys.stderr)
        for f in tb: print('  File "%s", line %d, in %s' % (f.filename, f.lineno, f.name), file=sys.stderr)
        name = type(e).__name__ if type(e).__module__ in ('builtins', '__main__') else type(e).__module__ + '.' + type(e).__name__
        if type(e).__module__ == 'mysql.connector': name = 'mysql.connector.errors.' + type(e).__name__
        print('%s: %s' % (name, e), file=sys.stderr)
`);
        this.py = py; this.st = 'ready'; res(py);
      } catch (e) { this.st = 'fail'; this.p = null; rej(e); }
    };
    if (window.loadPyodide) return go();
    const s = document.createElement('script'); s.src = URL0 + 'pyodide.js'; s.onload = go; s.onerror = () => { this.st = 'fail'; this.p = null; rej(new Error('pyodide')); }; document.head.appendChild(s);
  });
  return this.p;
};
async function pyRun(code, srv, stdin) {
  const py = await PY.load();
  window.kapiBridge = KPY.bridge(srv);
  let out = '', err = ''; const inp = String(stdin || '').split('\n');
  py.setStdout({ batched: s => { out += s + '\n'; } }); py.setStderr({ batched: s => { err += s + '\n'; } }); py.setStdin({ stdin: () => (inp.length ? inp.shift() : null) });
  py.globals.get('_kapi_run')(code);
  return { out, err: err.trim() ? err : '', code: err.trim() ? 1 : 0 };
}

/* ---------- uruchamianie kodu w aplikacji ---------- */
async function runCode(code, o) {
  // o: { lang, db:[...], use, post, get, files, inMysql, stdin }
  const lang = o.lang || DEF_LANG; const dbs = dbsLang(); S.codeRuns = (S.codeRuns || 0) + 1; saveSoon();
  if (o.db && o.db.length) CUR_DB = o.db[0];
  if (lang === 'sql') { const r = KCHK.runSql(code, { dbs, db: o.db || [], use: o.use, user: o.user, force: true }); return { lang, results: r.results, srv: r.srv, db0: o.use || (o.db && o.db[0]) }; }
  if (lang === 'php') { const r = KCHK.runPhp(code, { dbs, db: o.db || [], post: o.post, get: o.get, files: o.files, reqs: o.reqs, session: o.session, cookie: o.cookie, fs: o.fs }); return { lang, html: r.html, err: r.err, srv: r.srv, pages: r.pages, session: r.session, sessionStarted: r.sessionStarted, cookieOut: r.cookie, fs: r.fs, location: r.location }; }
  if (lang === 'cli') { const r = KCHK.runCli(code, { dbs, db: o.db || [], files: o.files, inMysql: o.inMysql, use: o.use }); return { lang, out: r.out, srv: r.srv }; }
  if (lang === 'py') { const srv = KCHK.freshServer(dbs, o.db || []); try { const r = await pyRun(code, srv, o.stdin); return Object.assign({ lang, srv }, r); } catch (e) { return { lang, out: '', err: tr('pyFail'), code: 1 }; } }
}
function runHtml(r, o = {}) {
  if (!r) return '';
  if (r.busy) return `<div class="busyrun">⏳ ${r.lang === 'py' && PY.st !== 'ready' ? tr('pyLoading') : '…'}</div>`;
  if (r.lang === 'sql') return resultsHtml(r.results, { db0: r.db0 });
  if (r.lang === 'php') return phpHtml(r, o);
  if (r.lang === 'py') return pyHtml(r);
  if (r.lang === 'cli') return cliRunHtml(r);
  return '';
}

/* ---------- lekcja: teoria z wykonywalnymi fragmentami, przykłady ---------- */
V.snip = V.snip || {};
function snips(html, key) {
  let n = 0;
  return String(html || '').replace(/<pre class="snip" data-lang="(\w+)"(?: data-db="([^"]*)")?(?: data-title="([^"]*)")?>([\s\S]*?)<\/pre>/g, (m, lg, db, title, code) => {
    const k = key + ':' + (n++); const c = unescH(code);
    const run = db ? `<button class="btn sm" data-act="runsnip" data-a="${esc(k)}" style="color:var(--ok)">▶ ${tr('run')}</button>` : '';
    V.snipSrc = V.snipSrc || {}; V.snipSrc[k] = { code: c, lang: lg, db: db ? db.split(',') : [] };
    return codeBlock(c, { title: title ? unescH(title) : langTitle(lg, db ? db.split(',')[0] : ''), lang: lg, right: run + (db ? `<button class="btn sm ghost" data-act="trysnip" data-a="${esc(k)}" title="${esc(tr('tryIt'))}">✏️</button>` : '') }) + `<div id="snipout-${cssId(k)}">${V.snip[k] ? runHtml(V.snip[k]) : ''}</div>`;
  }).replace(/<div class="erd" data-er="([^"]*)"(?: data-title="([^"]*)")?(?: data-notation="(\w+)")?><\/div>/g, (m, spec, title, nt) => erBlock(unescH(spec), title ? unescH(title) : '', nt));
}
const cssId = k => String(k).replace(/[^\w-]/g, '_');
function erBlock(specJson, title, notation) {
  let spec; try { spec = JSON.parse(specJson); } catch (e) { return ''; }
  V.erSpecs = V.erSpecs || []; V.erSpecs.push(spec); const i = V.erSpecs.length - 1;
  return `<div class="er-box">${title ? `<div class="er-title">${esc(title)}</div>` : ''}<div class="er-svg">${window.ER ? ER.svg(spec, { notation: notation || 'crow', lang: S.lang }) : ''}</div><div class="row-btns" style="margin:6px 0 0"><button class="btn sm ghost" data-act="eropen" data-a="${i}">🧩 ${tr('erOpen')}</button></div></div>`;
}
function lessonView() {
  const C = course(), ch = C[V.ci], L = ch && ch.lessons[V.li]; if (!L) { V.view = 'welcome'; return welcomeView(); }
  V.erSpecs = [];
  const ts = stageTasks(L), lp = lessonProg(L);
  const head = `<div class="crumb">// ${esc(chName(ch))} › ${esc(fname(V.ci, V.li, L))}</div><h1>${chIcon(ch)} ${W().les} ${V.ci + 1}.${V.li + 1}: ${esc(L.title)}</h1>
<div class="lesson-nav"><button class="${V.phase === 'theory' ? 'on' : ''}" data-act="phase" data-a="theory">📖 ${tr('theory')}</button><button class="${V.phase !== 'theory' ? 'on' : ''}" data-act="phase" data-a="tasks">🧩 ${tr('tasks')} (${lp.d}/${lp.n})</button></div>`;
  if (V.phase === 'theory') {
    let h = `<div class="readme">${snips(L.theory, 'th' + L.id)}</div>`;
    if (L.more) h += S.stage >= 2 ? `<div class="readme more"><b>${tr('more')}</b>${snips(L.more, 'mo' + L.id)}</div>` : `<details class="readme more"><summary>${tr('more')}</summary>${snips(L.more, 'mo' + L.id)}</details>`;
    (L.ex || []).forEach((ex, i) => {
      h += `<h3>🧪 ${tr('exTitle')} ${i + 1}${ex.title ? ': ' + esc(ex.title) : ''}</h3>`;
      if (ex.cap) h += `<div class="excap">${capy({ size: 54 })}<div class="bubble">${ex.cap}</div></div>`;
      const runL = ex.lang === 'php' ? tr('runPhp') : ex.lang === 'py' ? tr('runPy') : ex.lang === 'cli' ? tr('runCli') : tr('run');
      h += codeBlock(ex.code, { title: langTitle(ex.lang, ex.db[0]), lang: ex.lang, right: `<button class="btn sm ghost" data-act="tryex" data-a="${i}" title="${esc(tr('tryIt'))}">✏️</button><button class="btn sm" data-act="runex" data-a="${i}" style="color:var(--ok)">▶ ${runL}</button>` });
      if (ex.lang === 'php') h += phpCtx(ex);
      h += `<div id="exout-${i}">${V.exrun['ex' + i] ? runHtml(V.exrun['ex' + i], ex) : ''}</div>`;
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

/* ---------- zadania ---------- */
const TICO2 = t => ({ quiz: t.kind === 'out' ? '🔮' : '❓', fill: '✍️', bug: '🐞', code: t.lang === 'php' ? '🐘' : t.lang === 'py' ? '🐍' : t.lang === 'cli' ? '⌨️' : '🛠️' }[t.t]);
function typeChip(t) { const k = t.t === 'quiz' ? (t.kind === 'out' ? 't_out' + (t.lang && t.lang !== 'sql' ? t.lang : '') : 't_quiz') : t.t === 'code' ? 't_code' + (t.lang && t.lang !== 'sql' ? t.lang : '') : 't_' + t.t; return `<span class="chip acc">${TICO2(t)} ${tr(k)}</span>`; }
const dbChip = db => (db && db.length ? `<span class="chip">🗄️ ${esc(db.join(', '))}</span>` : '');
function curSrc(t) { const d = S.drafts[t.id]; return typeof d === 'string' ? d : (t.start || ''); }

/* ---------- podgląd bazy w zadaniu: tabele, dane i struktura (stan początkowy) ---------- */
const DBB = { srv: {} };
function dbbServer(names) { const k = S.lang + '|' + names.join(','); if (!DBB.srv[k]) DBB.srv[k] = KCHK.freshServer(dbsLang(), names); return DBB.srv[k]; }
function dbBrowse(id, names, code) {
  names = (names || []).filter(Boolean); if (!names.length) return '';
  const pl = S.lang === 'pl'; V.dbb = V.dbb || {}; const st = V.dbb[id] || (V.dbb[id] = { open: !!DBB.pref, db: names[0], tbl: null, mode: 'data' });
  let h = `<div class="dbb"><button class="btn sm ghost" data-act="dbbopen">${st.open ? '▾' : '▸'} 🗄️ ${pl ? 'Podgląd bazy' : 'Browse database'}: <b>${esc(names.filter(n => !/^(konta|accounts)$/.test(n)).join(', ') || names.join(', '))}</b></button>`;
  if (!st.open) return h + '</div>';
  let srv; try { srv = dbbServer(names); } catch (e) { return h + '</div>'; }
  { const full = names.filter(n => srv.db(n) && Object.keys(srv.db(n).tables).length); if (full.length) { names = full; if (!names.includes(st.db)) st.db = names[0]; } }
  const d = srv.db(st.db) || srv.db(names[0]); if (!d) return h + '</div>';
  const tabs = Object.keys(d.tables).sort((a, b) => a.localeCompare(b));
  if (!st.tbl || !d.tables[st.tbl]) { const m = String(code || '').match(/\b(?:FROM|JOIN|INTO|UPDATE|TABLE)\s+`?([\w$\u0080-\uffff]+)/i); const hit = m && tabs.find(n => n.toLowerCase() === m[1].toLowerCase()); const plain = x => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l'); const pc = plain(code || ''); st.tbl = hit || tabs.find(n => new RegExp('\\b' + n + '\\b', 'i').test(code || '')) || tabs.find(n => n.length > 4 && new RegExp('\\b' + plain(n).slice(0, 5)).test(pc)) || tabs[0] || null; }
  h += `<div class="dbb-box"><div class="dbb-bar">${names.length > 1 ? names.map(n => `<button class="dbb-db ${n === d.name ? 'on' : ''}" data-act="dbbdb" data-a="${esc(n)}">🛢️ ${esc(n)}</button>`).join('') + '<span class="dbb-sep"></span>' : ''}${tabs.map(n => `<button class="dbb-t ${n === st.tbl ? 'on' : ''}" data-act="dbbtbl" data-a="${esc(n)}">▦ ${esc(n)} <span class="muted">${d.tables[n].rows.length}</span></button>`).join('') || `<span class="muted">${pl ? 'Baza nie ma jeszcze tabel.' : 'The database has no tables yet.'}</span>`}</div>`;
  if (st.tbl) {
    h += `<div class="dbb-modes"><button class="${st.mode === 'data' ? 'on' : ''}" data-act="dbbmode" data-a="data">▤ ${pl ? 'Przeglądaj' : 'Browse'}</button><button class="${st.mode === 'struct' ? 'on' : ''}" data-act="dbbmode" data-a="struct">🏗️ ${pl ? 'Struktura' : 'Structure'}</button><span class="muted dbb-note">${pl ? 'stan bazy przed wykonaniem kodu z zadania' : 'database state before the task\'s code runs'}</span></div>`;
    const sess = srv.session({ db: d.name }); const r = sess.script((st.mode === 'struct' ? 'DESCRIBE ' : 'SELECT * FROM ') + '`' + st.tbl + '`;')[0];
    h += r && r.res && r.res.cols ? (r.res.rows.length ? gridHtml(r.res) : `<div class="pma-msg ok">✔ ${tr('pmaEmpty', { s: secsStr() })}</div>`) : '';
  }
  return h + '</div></div>';
}
function taskView(t, ts) {
  const A = V.ans[t.id] || (V.ans[t.id] = {});
  const done = S.done[t.id] && S.done[t.id].ok;
  const ck = t.ck || {};
  let h = `<div class="task"><div class="qh">${typeChip(t)}<span class="chip">${tr('q', { i: V.ti + 1, n: ts.length })}</span><span class="chip">${'●'.repeat(t.l)}${'○'.repeat(3 - t.l)}</span>${dbChip(ck.db || t.db)}${done ? `<span class="chip" style="color:var(--ok)">✔</span>${taskSec(t.id) ? `<span class="chip" title="${esc(tr('timeSpent'))}">⏱ ${fmtDur(taskSec(t.id))}</span>` : ''}` : `<span class="chip ttimer" id="ttimer" data-id="${t.id}" title="${esc(tr('timeLive'))}">⏱ ${fmtDur(liveSec(t.id))}</span>`}</div>`;
  h += `<div class="qtext">${snips(t.q, 'q' + t.id)}</div>`;
  if (t.er) h += erBlock(JSON.stringify(t.er), '', t.notation);
  if ((t.lang || DEF_LANG) === 'php') h += phpCtx(t.kind === 'out' || !t.ck ? t : t.ck);
  h += dbBrowse(t.id, ck.db || t.db, (t.code || '') + '\n' + (t.q || '') + '\n' + (t.start || ''));
  if (t.svg) h += `<div class="er-box">${t.svg}</div>`;
  const lock = A.right;
  if (t.t === 'quiz') {
    if (t.code) h += codeBlock(t.code, { title: langTitle(t.lang || DEF_LANG, (t.db || [])[0]), lang: t.lang || DEF_LANG });
    const rnd = seeded(t.id), order = t.opts.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const multi = t.kind === 'out' || t.opts.some(o => String(o).includes('\n'));
    h += `<div class="opts ${multi ? 'mono' : ''}">${order.map((oi, k) => { const cls = (A.right || done) && isRightOpt(t, oi) ? 'right' : (A.wrong || []).includes(oi) ? 'wrong' : '';
      return `<button class="opt ${cls}" data-act="quiz" data-a="${oi}" ${lock ? 'disabled' : ''}><span class="lt">${'ABCDEF'[k]}</span><span class="ot">${multi ? `<pre class="optpre">${esc(t.opts[oi])}</pre>` : esc(t.opts[oi])}</span></button>`; }).join('')}</div>`;
    if (t.kind === 'out' && (A.right || done)) { h += `<div class="row-btns"><button class="btn" style="color:var(--ok)" data-act="runout">▶ ${tr('run')}</button></div><div id="tout">${A.run ? runHtml(A.run, t) : ''}</div>`; }
  } else if (t.t === 'fill') {
    const parts = t.code.split('___'); let html = '';
    parts.forEach((part, i) => { html += hl(part, t.lang || DEF_LANG); if (i < parts.length - 1) { const v = A.vals ? A.vals[i] : ''; html += `<input class="blank ${A.res ? (A.res[i] ? 'okb' : 'badb') : ''}" data-blank="${i}" style="width:${Math.max(4, (v || '').length + 2)}ch" value="${esc(v || '')}" autocapitalize="off" autocomplete="off" spellcheck="false" ${A.right ? 'disabled' : ''}>`; } });
    const lines = html.split('\n');
    h += `<div class="code"><div class="code-head">${fileIco(LANG_FILE[t.lang || DEF_LANG])} <span>${esc(langTitle(t.lang || DEF_LANG, (ck.db || [])[0]))}</span></div><div class="code-body"><div class="gutter">${lines.map((_, i) => `<div>${i + 1}</div>`).join('')}</div><div class="lines">${lines.map(l => `<div class="ln">${l || ' '}</div>`).join('')}</div></div></div>`;
    if (!A.right) h += `<div class="row-btns"><button class="btn pri" data-act="checkfill">${tr('check')}</button>${(S.done[t.id] && S.done[t.id].tries >= 2) ? `<button class="btn ghost" data-act="revealfill">${tr('showAns')}</button>` : ''}</div>`;
    else if (t.ck) h += `<div class="row-btns"><button class="btn" style="color:var(--ok)" data-act="runfill">▶ ${tr('run')}</button></div>`;
    h += `<div id="tout">${A.run ? runHtml(A.run, t.ck || {}) : ''}</div>`;
  } else if (t.t === 'bug') {
    h += `<div class="muted" style="font-size:13px;margin-top:4px">${tr('clickLine', { f: esc(LANG_FILE[t.lang || DEF_LANG]) })}</div>`;
    h += codeBlock(t.code, { title: langTitle(t.lang || DEF_LANG, (ck.db || [])[0]), lang: t.lang || DEF_LANG, cls: 'bug' }).replace(/<div class="ln" data-ln="(\d+)">/g, (m, n) => { const ln = +n + 1; const right = (A.right || done) && Seal.h(t.id, ln) === t.lh; return `<div class="ln ${right ? 'right' : (A.wrong || []).includes(ln) ? 'wrong' : ''}" data-ln="${n}" data-act="${A.right ? '' : 'bugline'}" data-a="${ln}">`; });
    if (t.ck) h += `<div class="row-btns"><button class="btn" style="color:var(--ok)" data-act="runbug">▶ ${tr('runBuggy')}</button></div><div id="tout">${A.run ? runHtml(A.run, t.ck) : ''}</div>`;
  } else if (t.t === 'code') {
    const src = curSrc(t); const lang = t.lang || DEF_LANG;
    if (lang === 'cli') h += `<div class="muted" style="font-size:12.5px">ℹ️ ${tr('cliHint')}</div>`;
    h += `<div class="code"><div class="code-head">${fileIco(LANG_FILE[lang])} <span>${esc(langTitle(lang, (ck.db || [])[0]))}</span><span class="chip acc">✏️ ${tr('yourFile')}</span><span class="sp"></span><button class="btn sm ghost" data-act="resetcode">${tr('reset')}</button></div>${editorHtml('ed', src, lang === 'sql' ? 5 : 10, lang)}</div>`;
    h += `<div class="row-btns"><button class="btn" data-act="runcode" style="color:var(--ok)" ${A.busy ? 'disabled' : ''}>▶ ${lang === 'php' ? tr('runPhp') : tr('run')}</button><button class="btn pri" data-act="checkcode" ${A.busy ? 'disabled' : ''}>${A.busy ? '⏳ ' + tr('checking') : tr('check')}</button>${t.hint ? `<button class="btn ghost" data-act="hint">${tr('hint')}</button>` : ''}${((S.done[t.id] && S.done[t.id].tries >= 2) || done) ? `<button class="btn ghost" data-act="showsol">${tr('showSol')}</button>` : ''}</div>`;
    if (A.hint) h += `<div class="pybox l">💡 ${t.hint}</div>`;
    if (A.chk) h += `<div class="tests">${A.chk.msgs.map(m => `<div class="trow ${A.chk.ok ? 'okt' : 'badt'}">${A.chk.ok ? '✅' : '❌'} ${m}</div>`).join('')}</div>`;
    h += `<div id="tout">${A.run ? runHtml(A.run, ck) : ''}</div>`;
    if (A.sol) { const sol = sec(t).sol || ''; h += `<h3>${tr('solution')}</h3>` + codeBlock(sol, { title: LANG_FILE[lang], lang }); }
  }
  if (A.right || (done && A.showDone)) h += feedback(t, A);
  else if (A.badMsg) h += `<div class="fb badf"><div class="big">🙈 ${A.badMsg}</div>${tr('retry')}</div>`;
  if (done && !A.right) h += `<div class="row-btns"><button class="btn pri" data-act="nexttask">${V.ti === ts.length - 1 ? tr('finish') : tr('next')}</button></div>`;
  return h + '</div>';
}

/* ---------- sprawdzanie ---------- */
async function keyFor(t, code) {
  const ck = t.ck; const dbs = dbsLang();
  if (ck.lang === 'py') {
    const srv = KCHK.freshServer(dbs, ck.db || []); const r = await pyRun(code, srv, ck.stdin);
    const n = s => String(s || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').trim();
    if (ck.mode === 'state') { const db = ck.use || ck.db[0]; const probes = ck.probe || KCHK.defaultProbes(srv, db); return { key: probes.map(p => KCHK.probe(srv, p, db)).join('\n') + (ck.out ? '\n' + n(r.out) : ''), run: Object.assign({ lang: 'py', srv }, r) }; }
    return { key: n(r.out), err: r.code ? r.err : null, run: Object.assign({ lang: 'py', srv }, r) };
  }
  const k = KCHK.taskKey(ck, code, { dbs });
  const run = ck.lang === 'sql' || !ck.lang ? { lang: 'sql', results: k.run.results, db0: ck.use || (ck.db && ck.db[0]) } : ck.lang === 'php' ? { lang: 'php', html: k.html, err: k.err } : { lang: 'cli', out: k.out };
  return Object.assign({}, k, { run });
}
window.dbVerify = async function (t, src) { if (!t.ck || !t.kh) return false; const k = await keyFor(t, typeof src === 'string' ? src : ''); return !k.err && Seal.h(t.id, k.key) === t.kh; };
async function codeRun() {
  const t = curTask(); if (!t || t.t !== 'code') return; const A = V.ans[t.id];
  syncEditor(); const src = curSrc(t); const ck = t.ck || {};
  A.run = { busy: true, lang: ck.lang }; renderMain();
  A.run = await runCode(src, ck); renderMain();
}
async function codeCheck() {
  const t = curTask(); if (!t) return; const A = V.ans[t.id];
  syncEditor(); const src = curSrc(t);
  if (!src.replace(/(--[^\n]*|#[^\n]*|\/\/[^\n]*|rem\b[^\n]*)/gi, '').trim()) { bad(t, A, tr('notSql')); renderMain(); return; }
  A.busy = true; A.chk = null; renderMain();
  const msgs = []; let ok = false;
  try {
    for (const re of t.must || []) if (!new RegExp(re, 'i').test(src)) msgs.push(tr('mustMiss', { w: `<code>${esc(re.replace(/\\s\+/g, ' ').replace(/\\b|\\/g, ''))}</code>` }));
    for (const re of t.mustNot || []) if (new RegExp(re, 'i').test(src)) msgs.push(tr('mustNot', { w: `<code>${esc(re.replace(/\\s\+/g, ' ').replace(/\\b|\\/g, ''))}</code>` }));
    const k = await keyFor(t, src); A.run = k.run;
    if (k.err) msgs.unshift(esc(k.err.code ? `#${k.err.code} - ${k.err.message}` : (k.err.msg || String(k.err)).split('\n').pop()));
    else if (Seal.h(t.id, k.key) !== t.kh) { msgs.push(tr('wrongResult') + (t.meta && k.res ? ' ' + tr('expectRows', { r: t.meta.rows, c: t.meta.cols }) : '')); }
    ok = !msgs.length;
  } catch (e) { msgs.push(esc(String(e.message || e))); }
  A.busy = false; A.chk = { ok, msgs: ok ? [tr('allOk')] : msgs };
  if (ok) { A.badMsg = null; S.proofs = S.proofs || {}; S.proofs[t.id] = src; good(t, A); }
  else bad(t, A, msgs[0] && msgs[0].replace(/<[^>]+>/g, ''));
  renderMain();
}
// luka: zgodna z jedną z odpowiedzi albo daje ten sam wynik co wzorzec
async function fillCheck() {
  const t = curTask(); if (!t) return; const A = V.ans[t.id];
  const vals = [...document.querySelectorAll('input.blank')].map(i => i.value); A.vals = vals;
  const res = vals.map((v, i) => t.ansh[i].includes(Seal.h(t.id + '#' + i, Seal.nrm(v))));
  let ok = res.every(Boolean);
  if (!ok && t.ck && t.kh && vals.every(v => v.trim())) {
    let i = 0; const code = t.code.replace(/___/g, () => vals[i++]);
    try { const k = await keyFor(t, code); if (!k.err && Seal.h(t.id, k.key) === t.kh) { ok = true; } A.run = k.run; } catch (e) { }
  }
  A.res = ok ? vals.map(() => true) : res;
  if (ok) good(t, A); else bad(t, A);
  renderMain();
}
function syncEditor() {
  const ed = document.getElementById('ed'); if (!ed) return;
  if (V.view === 'sandbox') { SBX.code[SBX.lang] = ed.value; saveSoon(); return; }
  const t = curTask(); if (!t || t.t !== 'code') return;
  S.drafts[t.id] = ed.value; saveSoon();
}

/* ---------- plac zabaw: własne zapytania na bazach kursu ---------- */
const SBX = { lang: 'php', db: null, code: {}, run: null, srv: null, con: null, conLog: '', sess: {}, cookie: {}, fs: {}, req: {} };
function sbDefaults() {
  const db = SBX.db || Object.keys(dbsLang())[0] || 'biblioteka';
  return {
    sql: S.lang === 'en' ? `-- Your queries – each ends with a semicolon\nSELECT * FROM ${Object.keys(KCHK.freshServer(dbsLang(), [db]).db(db).tables)[0] || 'x'} LIMIT 5;\n` : `-- Twoje zapytania – każde kończ średnikiem\nSELECT * FROM ${Object.keys(KCHK.freshServer(dbsLang(), [db]).db(db).tables)[0] || 'x'} LIMIT 5;\n`,
    php: S.lang === 'en' ? `<!DOCTYPE html>\n<html>\n<body>\n<h1>Hello from PHP!</h1>\n<form method="post">\n  Your name: <input name="imie">\n  <button>Send</button>\n</form>\n<?php\nif (isset($_POST['imie'])) {\n    $imie = htmlspecialchars($_POST['imie']);\n    echo "<p>Nice to meet you, $imie!</p>";\n}\necho "<p>Today is " . date('d.m.Y') . "</p>";\n?>\n</body>\n</html>\n` : `<!DOCTYPE html>\n<html>\n<body>\n<h1>Witaj w PHP!</h1>\n<form method="post">\n  Twoje imię: <input name="imie">\n  <button>Wyślij</button>\n</form>\n<?php\nif (isset($_POST['imie'])) {\n    $imie = htmlspecialchars($_POST['imie']);\n    echo "<p>Miło Cię poznać, $imie!</p>";\n}\necho "<p>Dziś jest " . date('d.m.Y') . "</p>";\n?>\n</body>\n</html>\n`,
    py: `import mysql.connector\n\nconn = mysql.connector.connect(host="localhost", user="root", password="", database="${db}")\ncur = conn.cursor()\ncur.execute("SHOW TABLES")\nfor (nazwa,) in cur:\n    print(nazwa)\nconn.close()\n`,
    cli: `mysql -u root ${db} -e "SHOW TABLES"\nmysqldump -u root ${db} > kopia.sql\ndir\n`,
  };
}
function sbServer() { if (!SBX.srv) { const names = Object.keys(dbsLang()); SBX.srv = KCHK.freshServer(dbsLang(), names); } return SBX.srv; }
function sandboxView() {
  const names = Object.keys(dbsLang()); if (!SBX.db || !names.includes(SBX.db)) SBX.db = names[0];
  const def = sbDefaults(); const code = SBX.code[SBX.lang] !== undefined ? SBX.code[SBX.lang] : def[SBX.lang];
  const langs = [['php', '🐘 PHP'], ['sql', '🗄️ SQL']];
  return `<div class="doc"><h1>🏖️ ${tr('sandbox')}</h1><p class="muted">${tr('sbDescA')}</p>
<div class="sb-bar"><div class="seg">${langs.map(([k, n]) => `<button class="${SBX.lang === k ? 'on' : ''}" data-act="sblang" data-a="${k}">${n}</button>`).join('')}</div>
<label class="muted">${tr('dbPick')}: <select id="sbdb" data-act="sbdb">${names.map(n => `<option ${n === SBX.db ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
<span class="sp"></span><button class="btn sm ghost" data-act="dbreset">♻️ ${tr('dbReset')}</button></div>
<div class="code"><div class="code-head">${fileIco(LANG_FILE[SBX.lang])} <span>${esc(langTitle(SBX.lang, SBX.db))}</span></div>${editorHtml('ed', code, 10, SBX.lang)}</div>
<div class="row-btns"><button class="btn pri" data-act="sbrun">▶ ${SBX.lang === 'php' ? tr('runPhp') : tr('run')}</button><button class="btn ghost" data-act="sbnew">📄 ${tr('sbNew')}</button></div>
<div id="tout">${SBX.run ? runHtml(SBX.run, Object.assign({ live: true }, SBX.run.req || {})) : ''}</div>${SBX.lang === 'php' ? `<div class="row-btns"><button class="btn sm ghost" data-act="sbclear">🧹 ${S.lang === 'pl' ? 'Nowa przeglądarka (bez sesji, ciasteczek i plików)' : 'Fresh browser (no session, cookies or files)'}</button></div>` : ''}</div>`;
}
async function sbRun() {
  syncEditor(); S.sbRuns = (S.sbRuns || 0) + 1; checkBadges(); save();
  const code = SBX.code[SBX.lang] !== undefined ? SBX.code[SBX.lang] : sbDefaults()[SBX.lang];
  const srv = sbServer(); CUR_DB = SBX.db;
  SBX.run = { busy: true, lang: SBX.lang }; renderMain();
  if (SBX.lang === 'sql') { const s = srv.session({ db: SBX.db }); SBX.run = { lang: 'sql', results: s.script(code, { force: true }), db0: SBX.db }; }
  else if (SBX.lang === 'php') {
    const q = SBX.req || {}; const r = KPHP.run(code, { srv, get: q.get, post: q.post, session: SBX.sess, cookie: SBX.cookie, fs: SBX.fs });
    SBX.sess = r.session || {}; SBX.fs = r.fs || {}; for (const [k, c] of Object.entries(r.cookies || {})) { if (c.deleted || c.value === '') delete SBX.cookie[k]; else SBX.cookie[k] = c.value; }
    SBX.run = { lang: 'php', html: r.html, err: r.err, pages: [r.html], session: r.session, sessionStarted: r.sessionStarted, cookieOut: Object.assign({}, SBX.cookie), fs: r.fs, location: r.location, live: true, req: q };
    if (r.location && !/^https?:/i.test(r.location)) { SBX.req = { get: Object.fromEntries(new URLSearchParams((r.location.split('?')[1] || ''))) }; }
  }
  else if (SBX.lang === 'cli') { if (!SBX.con) SBX.con = new KSQL.Console({ srv, files: {}, cwd: 'C:\\xampp\\mysql\\bin' }); SBX.con.srv = srv; let out = ''; for (const l of code.split('\n')) { if (!l.trim()) continue; const p = SBX.con.prompt(); const r = SBX.con.input(l); out += p + l + '\n' + (r ? r + '\n' : ''); } SBX.run = { lang: 'cli', out }; }
  else if (SBX.lang === 'py') { try { SBX.run = Object.assign({ lang: 'py' }, await pyRun(code, srv)); } catch (e) { SBX.run = { lang: 'py', out: '', err: tr('pyFail') }; } }
  renderMain();
}

/* ---------- Projektant diagramów E/R (er/) ---------- */
function openStudio(spec, from) {
  closeStudio();
  const d = document.createElement('div'); d.className = 'studio-ov'; d.id = 'studio';
  d.innerHTML = `<div class="studio-bar"><span class="lg">${logoSvg()}</span><b>${S.lang === 'pl' ? 'Projektant E/R' : 'E/R Designer'}</b><span class="muted">(${tr('studioD')})</span><span class="sp"></span>${from === 'sb' ? `<button class="btn sm pri" data-act="studiosql">⬇ ${S.lang === 'pl' ? 'Wstaw SQL do placu zabaw' : 'Put SQL into the playground'}</button>` : ''}<button class="btn sm ghost" data-act="studioclose" aria-label="${tr('close')}">✕</button></div><div class="studio-body" id="studiobody"></div>`;
  document.body.appendChild(d); S.studioRuns = (S.studioRuns || 0) + 1; checkBadges(); save();
  if (window.ER) ER.mount(document.getElementById('studiobody'), { spec, lang: S.lang, dark: S.mode === 'dark' });
}
function closeStudio() { const d = document.getElementById('studio'); if (d) d.remove(); }

/* ---------- zdarzenia (przed ogólną obsługą z app.js) ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, a = el.dataset.a;
  const own = ['runex', 'runcur', 'tryex', 'runsnip', 'trysnip', 'runout', 'runfill', 'runbug', 'runcode', 'checkcode', 'checkfill', 'sbrun', 'sbnew', 'sbclear', 'sblang', 'dbreset', 'dbview', 'studio', 'studioclose', 'studiosql', 'eropen', 'resetcode', 'revealfill', 'dbbopen', 'dbbdb', 'dbbtbl', 'dbbmode'];
  if (!own.includes(act)) return;
  e.stopImmediatePropagation();
  const C = course(); const L = V.view === 'lesson' && C[V.ci] ? C[V.ci].lessons[V.li] : null;
  switch (act) {
    case 'runcur':
      if (V.view === 'sandbox') return sbRun();
      if (V.view === 'lesson' && V.phase === 'tasks') { const t = curTask(); if (t && t.t === 'code') return codeRun(); return; }
      if (V.view === 'lesson' && L && L.ex && L.ex[0]) { V.exrun.ex0 = await runCode(L.ex[0].code, L.ex[0]); renderMain(); return; }
      go('sandbox'); return;
    case 'runex': { const ex = L && L.ex[+a]; if (!ex) return; V.exrun['ex' + a] = { busy: true, lang: ex.lang }; renderMain(); V.exrun['ex' + a] = await runCode(ex.code, ex); renderMain(); return; }
    case 'runsnip': { const s = V.snipSrc && V.snipSrc[a]; if (!s) return; V.snip[a] = await runCode(s.code, s); renderMain(); return; }
    case 'tryex': case 'trysnip': { const src = act === 'tryex' ? L && L.ex[+a] : V.snipSrc && V.snipSrc[a]; if (!src) return; SBX.lang = src.lang || DEF_LANG; if (src.db && src.db[0]) SBX.db = src.db[0]; SBX.code[SBX.lang] = src.code + '\n'; SBX.fs = Object.assign({}, src.fs || {}); SBX.sess = JSON.parse(JSON.stringify(src.session || {})); SBX.cookie = Object.assign({}, src.cookie || {}); SBX.req = src.reqs && src.reqs[0] ? src.reqs[0] : { get: src.get, post: src.post }; SBX.run = null; SBX.srv = null; go('sandbox'); return; }
    case 'runout': { const t = curTask(); if (!t) return; const A = V.ans[t.id]; A.run = await runCode(t.code, { lang: t.lang, db: t.db, use: t.use, user: t.user, post: t.post, get: t.get, files: t.files, inMysql: t.inMysql, reqs: t.reqs, session: t.session, cookie: t.cookie, fs: t.fs }); renderMain(); return; }
    case 'runfill': { const t = curTask(); if (!t || !t.ck) return; const sol = sec(t).sol || []; let i = 0; const code = t.code.replace(/___/g, () => sol[i++] || ''); V.ans[t.id].run = await runCode(code, t.ck); renderMain(); return; }
    case 'runbug': { const t = curTask(); if (!t || !t.ck) return; V.ans[t.id].run = await runCode(t.code, t.ck); renderMain(); return; }
    case 'runcode': return codeRun();
    case 'checkcode': return codeCheck();
    case 'checkfill': return fillCheck();
    case 'sbrun': SBX.req = {}; return sbRun();
    case 'sbclear': SBX.sess = {}; SBX.cookie = {}; SBX.fs = {}; SBX.req = {}; SBX.run = null; renderMain(); return;
    case 'sbnew': SBX.code[SBX.lang] = ''; SBX.run = null; renderMain(); return;
    case 'sblang': syncEditor(); SBX.lang = a; SBX.run = null; renderMain(); return;
    case 'dbreset': SBX.srv = null; SBX.con = null; SBX.run = null; toast('♻️ ' + tr('dbReset')); renderMain(); return;
    case 'dbview': S.dbview = a === 'cli' ? 'cli' : 'pma'; if (S.dbview === 'cli') S.cliOn = (S.cliOn || 0) + 1; checkBadges(); save(); render(); return;
    case 'studio': openStudio(null, a); return;
    case 'dbbopen': case 'dbbdb': case 'dbbtbl': case 'dbbmode': { const t = curTask(); if (!t) return; const st = (V.dbb || {})[t.id]; if (!st) return; if (act === 'dbbopen') { st.open = !st.open; DBB.pref = st.open; } else if (act === 'dbbdb') { st.db = a; st.tbl = null; } else if (act === 'dbbtbl') st.tbl = a; else st.mode = a; renderMain(); return; }
    case 'eropen': openStudio(V.erSpecs && V.erSpecs[+a], 'er'); return;
    case 'studioclose': closeStudio(); return;
    case 'studiosql': { const sql = window.ER && ER.current ? ER.current.sql() : ''; closeStudio(); SBX.lang = 'sql'; SBX.code.sql = sql; SBX.run = null; go('sandbox'); return; }
    case 'resetcode': { const t = curTask(); if (!t) return; delete S.drafts[t.id]; const A = V.ans[t.id]; if (A) { A.chk = null; A.run = null; } save(); renderMain(); return; }
    case 'revealfill': { const t = curTask(); reveal(t); const A = V.ans[t.id]; A.vals = (sec(t).sol || []).slice(); A.res = null; renderMain(); return; }
  }
}, true);
document.addEventListener('change', e => { if (e.target && e.target.id === 'sbdb') { syncEditor(); SBX.db = e.target.value; CUR_DB = SBX.db; SBX.run = null; renderMain(); } });
/* status silnika na pasku stanu */
window.ENG = { sql: { label: `KapiSQL · MariaDB ${KSQL.VERSION.split('-')[0]}`, state: 'ready', onState() { return () => {}; } } };
