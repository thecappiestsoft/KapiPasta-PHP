/* ===== KapiSQL – konsola: wiersz poleceń XAMPP (Windows) i klient mysql =====
   Bez DOM: przyjmuje wiersze tekstu, zwraca tekst. Używane w aplikacji i w tools/build.js. */
(function (K) {
'use strict';
const lc = s => String(s).toLowerCase();
const HELP_MYSQL = `General information about MariaDB can be found at
http://mariadb.org

List of all client commands:
Note that all text commands must be first on line and end with ';'
?         (\\?) Synonym for \`help'.
clear     (\\c) Clear the current input statement.
connect   (\\r) Reconnect to the server. Optional arguments are db and host.
ego       (\\G) Send command to MariaDB server, display result vertically.
exit      (\\q) Exit mysql. Same as quit.
go        (\\g) Send command to MariaDB server.
help      (\\h) Display this help.
quit      (\\q) Quit mysql.
source    (\\.) Execute an SQL script file. Takes a file name as an argument.
status    (\\s) Get status information from the server.
system    (\\!) Execute a system shell command.
use       (\\u) Use another database. Takes database name as argument.
warnings  (\\W) Show warnings after every statement.`;

class Console {
  // o: { srv, files: { 'nazwa.sql': '...' }, cwd, lang }
  constructor(o = {}) {
    this.srv = o.srv || K.createServer();
    this.files = o.files || {};
    this.cwd = o.cwd || 'C:\\xampp';
    this.mode = 'shell'; this.sess = null; this.buf = ''; this.pending = null; this.showWarn = false;
    this.history = [];
  }
  prompt() {
    if (this.pending) return this.pending.prompt;
    if (this.mode === 'shell') return `${this.cwd}>`;
    if (this.buf) return '    -> ';
    return `MariaDB [${this.sess && this.sess.db ? this.srv.db(this.sess.db).name : '(none)'}]> `;
  }
  banner() { return `Welcome to the MariaDB monitor.  Commands end with ; or \\g.\nYour MariaDB connection id is 8\nServer version: ${K.VERSION} mariadb.org binary distribution\n\nCopyright (c) 2000, 2018, Oracle, MariaDB Corporation Ab and others.\n\nType 'help;' or '\\h' for help. Type '\\c' to clear the current input statement.\n`; }
  /* wiersz od użytkownika -> tekst odpowiedzi (może być pusty) */
  input(line) {
    this.history.push(line);
    if (this.pending) { const p = this.pending; this.pending = null; return p.fn(line); }
    return this.mode === 'shell' ? this.shell(line) : this.mysql(line);
  }
  /* ---------- wiersz poleceń Windows ---------- */
  shell(line) {
    const l = line.trim(); if (!l) return '';
    const m = /^(\S+)\s*(.*)$/.exec(l); const cmd = lc(m[1]); const arg = m[2];
    if (cmd === 'cls' || cmd === 'clear') return '\f';
    if (cmd === 'cd') { if (!arg) return this.cwd; const a = arg.replace(/\//g, '\\'); if (a === '..') { this.cwd = this.cwd.replace(/\\[^\\]+$/, '') || 'C:\\'; if (/^C:$/i.test(this.cwd)) this.cwd = 'C:\\'; } else if (/^[a-z]:\\/i.test(a)) this.cwd = a.replace(/\\$/, ''); else this.cwd = (this.cwd.replace(/\\$/, '') + '\\' + a).replace(/\\$/, ''); return ''; }
    if (cmd === 'dir' || cmd === 'ls') { const names = Object.keys(this.files).sort(); return ` Katalog: ${this.cwd}\n\n` + names.map(n => `2026-06-15  10:00    ${String(this.files[n].length).padStart(10)} ${n}`).join('\n') + `\n               ${names.length} plik(ów)`; }
    if (cmd === 'type' || cmd === 'cat' || cmd === 'more') { const f = this.file(arg); return f === null ? `Nie można odnaleźć określonego pliku.` : f; }
    if (cmd === 'echo') return arg;
    if (cmd === 'help') return 'cd, dir, type, cls, mysql, mysqldump';
    if (cmd === 'exit') return '';
    if (/^mysql(\.exe)?$/.test(cmd) || /^mysqldump(\.exe)?$/.test(cmd)) return this.mysqlCmd(cmd.replace('.exe', ''), arg);
    return `'${m[1]}' is not recognized as an internal or external command,\noperable program or batch file.`;
  }
  file(name) {
    if (!name) return null; name = name.trim().replace(/^["']|["']$/g, '').replace(/^.*[\\/]/, '');
    const k = Object.keys(this.files).find(f => lc(f) === lc(name)); return k ? this.files[k] : null;
  }
  mysqlCmd(cmd, arg) {
    // opcje: -u user, -p[hasło], -h host, --user=, --password=, baza, < plik, > plik, --databases, -e "..."
    let redirIn = null, redirOut = null;
    arg = arg.replace(/\s*<\s*(\S+)\s*$/, (m, f) => { redirIn = f; return ''; }).replace(/\s*>\s*(\S+)\s*$/, (m, f) => { redirOut = f; return ''; });
    const toks = (arg.match(/"[^"]*"|'[^']*'|\S+/g) || []).map(t => t.replace(/^["']|["']$/g, ''));
    const o = { user: 'ODBC', host: 'localhost', pass: undefined, askPass: false, dbs: [], e: null, all: false, multiDb: false };
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i];
      if (t === '-u') o.user = toks[++i]; else if (/^-u./.test(t)) o.user = t.slice(2);
      else if (t.startsWith('--user=')) o.user = t.slice(7);
      else if (t === '-p') o.askPass = true; else if (/^-p./.test(t)) o.pass = t.slice(2);
      else if (t.startsWith('--password=')) o.pass = t.slice(11); else if (t === '--password') o.askPass = true;
      else if (t === '-h') o.host = toks[++i]; else if (t.startsWith('--host=')) o.host = t.slice(7);
      else if (t === '-e' || t === '--execute') o.e = toks[++i];
      else if (t === '--databases' || t === '-B') o.multiDb = true;
      else if (t === '--all-databases' || t === '-A') o.all = true;
      else if (t.startsWith('-')) { }
      else o.dbs.push(t);
    }
    if (o.host === '127.0.0.1') o.host = 'localhost';
    const go = (pass) => {
      if (pass !== undefined) o.pass = pass;
      let sess;
      try { sess = this.srv.session({ user: o.user, host: o.host, pass: o.pass === undefined ? '' : o.pass, db: cmd === 'mysql' ? o.dbs[0] : undefined }); }
      catch (e) { return `ERROR ${e.code} (${e.state}): ${e.message}`; }
      if (cmd === 'mysqldump') {
        try {
          const list = o.all ? Object.values(this.srv.dbs).map(d => d.name) : o.dbs.slice(0, o.multiDb ? undefined : 1);
          if (!list.length) return 'Usage: mysqldump [OPTIONS] database [tables]\nOR     mysqldump [OPTIONS] --databases [OPTIONS] DB1 [DB2 DB3...]';
          for (const db of list) { if (!this.srv.db(db)) return `mysqldump: Got error: 1049: "Unknown database '${db}'" when selecting the database`; if (!K.canSeeDb(sess, db)) return `mysqldump: Got error: 1044: "Access denied for user '${o.user}'@'${o.host}' to database '${db}'" when selecting the database`; }
          const text = list.map(db => K.dump(this.srv, db, { db: o.multiDb || o.all })).join('\n');
          if (redirOut) { this.files[redirOut.replace(/^.*[\\/]/, '')] = text; return ''; }
          return text;
        } catch (e) { return String(e); }
      }
      if (redirIn !== null) { const src = this.file(redirIn); if (src === null) return 'System nie może odnaleźć określonego pliku.'; return this.runScript(sess, src, true); }
      if (o.e !== null) return this.runScript(sess, o.e, true);
      this.sess = sess; this.mode = 'mysql'; this.buf = '';
      return this.banner();
    };
    if (o.askPass) { this.pending = { prompt: 'Enter password: ', secret: true, fn: p => go(p) }; return ''; }
    return go();
  }
  runScript(sess, src, batch) {
    const out = [];
    for (const r of sess.script(src)) {
      if (r.err) { out.push(`ERROR ${r.err.code} (${r.err.state}) at line ${r.line}: ${r.err.message}`); break; }
      if (r.res.cols && r.res.cols.length && batch) { out.push(r.res.cols.map(c => c.name).join('\t')); r.res.rows.forEach(row => out.push(row.map(v => { const f = K.fmtVal(v); return f === null ? 'NULL' : f; }).join('\t'))); }
    }
    return out.join('\n');
  }
  /* ---------- klient mysql ---------- */
  mysql(line) {
    const t = line.trim();
    if (!this.buf) {
      const m = /^(\\q|exit|quit)\s*;?$/i.exec(t); if (m) { this.mode = 'shell'; this.sess = null; return 'Bye'; }
      if (/^(\\h|\\\?|help|\?)\s*;?$/i.test(t)) return HELP_MYSQL;
      if (/^(\\s|status)\s*;?$/i.test(t)) return `--------------\nmysql  Ver 15.1 Distrib ${K.VERSION}, for Win64 (AMD64)\n\nConnection id:\t\t8\nCurrent database:\t${this.sess.db ? this.srv.db(this.sess.db).name : ''}\nCurrent user:\t\t${this.sess.user.user}@localhost\nServer:\t\t\tMariaDB\nServer version:\t\t${K.VERSION} mariadb.org binary distribution\nConnection:\t\tlocalhost via TCP/IP\nServer characterset:\tutf8mb4\nTCP port:\t\t3306\n--------------`;
      let m2 = /^(?:use|\\u)\s+`?([\w$\u0080-\uffff]+)`?\s*;?$/i.exec(t);
      if (m2) return this.exec1(`USE \`${m2[1]}\``);
      m2 = /^(?:source|\\\.)\s+(.+?)\s*;?$/i.exec(t);
      if (m2) { const src = this.file(m2[1]); if (src === null) return `ERROR: Failed to open file '${m2[1].trim()}', error: 2`; return this.sourceRun(src); }
      if (/^(\\W|warnings)\s*;?$/i.test(t)) { this.showWarn = true; return 'Show warnings enabled.'; }
      if (/^(system|\\!)\s+cls/i.test(t)) return '\f';
      if (!t) return '';
    }
    if (/\\c\s*$/.test(t)) { this.buf = ''; return ''; }
    this.buf += (this.buf ? '\n' : '') + line;
    // instrukcja kończy się ; albo \G albo \g (poza napisami)
    const parts = []; let cur = '', q = null, vert = false; const s = this.buf;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { cur += c; if (c === '\\' && q !== '`') { cur += s[++i] || ''; continue; } if (c === q) q = null; continue; }
      if (c === "'" || c === '"' || c === '`') { q = c; cur += c; continue; }
      if (c === '-' && s[i + 1] === '-' && /\s/.test(s[i + 2] || ' ')) { while (i < s.length && s[i] !== '\n') i++; cur += '\n'; continue; }
      if (c === '#') { while (i < s.length && s[i] !== '\n') i++; cur += '\n'; continue; }
      if (c === ';') { parts.push({ sql: cur, vert: false }); cur = ''; continue; }
      if (c === '\\' && (s[i + 1] === 'G' || s[i + 1] === 'g')) { parts.push({ sql: cur, vert: s[i + 1] === 'G' }); cur = ''; i++; continue; }
      cur += c;
    }
    if (!parts.length) return '';
    this.buf = cur.trim() ? cur : '';
    return parts.filter(p => p.sql.trim()).map(p => this.exec1(p.sql, p.vert)).join('\n\n');
  }
  exec1(sql, vert) {
    const t0 = Date.now();
    try {
      const res = this.sess.query(sql);
      let out = K.consoleText({ res, warnings: this.sess.lastWarnings || [] }, { vertical: vert, t: (Date.now() - t0) / 1000 });
      if (this.showWarn && (this.sess.lastWarnings || []).length) out += '\n' + this.sess.lastWarnings.map(w => `${w.level} (Code ${w.code}): ${w.msg}`).join('\n');
      return out;
    } catch (e) {
      if (!(e instanceof K.SqlError)) throw e;
      return `ERROR ${e.code} (${e.state}): ${e.message}`;
    }
  }
  sourceRun(src) {
    const out = [];
    for (const part of K.splitScript(src)) { const r = this.exec1(part.sql); if (r) out.push(r); }
    return out.join('\n\n');
  }
}
K.Console = Console;
})(typeof window !== 'undefined' ? (window.KSQL = window.KSQL || {}) : (globalThis.KSQL = globalThis.KSQL || {}));
