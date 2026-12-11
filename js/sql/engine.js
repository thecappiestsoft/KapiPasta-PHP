/* ===== KapiSQL – serwer, sesje, SELECT i modyfikacja danych =====
   Tryb jak w XAMPP (MariaDB 10.4, sql_mode z STRICT_TRANS_TABLES), porównania utf8mb4_polish_ci. */
(function (K) {
'use strict';
const E = (code, state, msg) => new K.SqlError(code, state, msg);
const lc = s => String(s).toLowerCase();
const { ev, cmp, num, str, Dec, keyOf, sortCmp } = K;
const SYS_DBS = ['information_schema', 'mysql', 'performance_schema', 'phpmyadmin', 'test'];

/* ---------- serwer ---------- */
class Server {
  constructor() {
    this.dbs = {};          // nazwa małymi literami -> { name, tables: {}, charset, collate }
    this.users = {};        // 'user@host' -> { user, host, hash, glob:Set, dbp:{}, tbp:{}, colp:{}, grant:{} }
    this.clock = null;      // stały czas (sprawdzanie zadań)
    this.seed = 1;
    this.addUser('root', 'localhost', '');
    this.users['root@localhost'].glob = new Set(['ALL']); this.users['root@localhost'].grant['*.*'] = true;
    this.db0('test');
  }
  db0(name) { this.dbs[lc(name)] = { name, tables: {} }; }
  db(name) { return this.dbs[lc(name)] || null; }
  addUser(user, host, pass, hash) { this.users[lc(user) + '@' + lc(host)] = { user, host, hash: hash !== undefined ? hash : K.passHash(pass || ''), glob: new Set(), dbp: {}, tbp: {}, colp: {}, grant: {} }; }
  session(o = {}) { return new Session(this, o); }
  now() { if (this.clock) return K.parseDT(this.clock); const d = new Date(); return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds(), hasTime: true }; }
  /* zapis / odczyt stanu (localStorage, migawki do sprawdzania) */
  toJSON() { return { dbs: this.dbs, users: Object.fromEntries(Object.entries(this.users).map(([k, u]) => [k, Object.assign({}, u, { glob: [...u.glob], dbp: mapSets(u.dbp), tbp: mapSets(u.tbp), colp: Object.fromEntries(Object.entries(u.colp).map(([t, o]) => [t, mapSets(o)])) })])), clock: this.clock }; }
  static fromJSON(o) {
    const s = new Server(); const j = typeof o === 'string' ? JSON.parse(o) : JSON.parse(JSON.stringify(o));
    s.dbs = j.dbs; for (const d of Object.values(s.dbs)) for (const t of Object.values(d.tables)) if (t.rows) t.rows = t.rows.map(r => r.map(K.unJSON));
    s.users = {}; for (const [k, u] of Object.entries(j.users)) s.users[k] = Object.assign({}, u, { glob: new Set(u.glob), dbp: unSets(u.dbp), tbp: unSets(u.tbp), colp: Object.fromEntries(Object.entries(u.colp || {}).map(([t, o2]) => [t, unSets(o2)])) });
    s.clock = j.clock || null; return s;
  }
  clone() { return Server.fromJSON(JSON.stringify(this)); }
}
const mapSets = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [...v]]));
const unSets = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, new Set(v)]));
K.Server = Server;
K.createServer = () => new Server();

/* ---------- sesja (połączenie klienta) ---------- */
class Session {
  constructor(srv, o) {
    this.srv = srv; this.db = o.db ? lc(o.db) : null; this.vars = {}; this.lastId = 0; this.rowCount = -1; this.foundRows = 0; this.warnings = []; this.tx = null; this.lcTime = 'en_US';
    const u = o.user || 'root', h = o.host || 'localhost';
    const acc = srv.users[lc(u) + '@' + lc(h)] || srv.users[lc(u) + '@%'];
    if (!acc || (o.pass !== undefined && acc.hash !== K.passHash(o.pass))) throw E(1045, '28000', `Access denied for user '${u}'@'${h}' (using password: ${o.pass ? 'YES' : 'NO'})`);
    this.user = { user: acc.user, host: acc.host }; this.acc = acc;
    if (this.db && !srv.db(this.db)) throw E(1049, '42000', `Unknown database '${o.db}'`);
  }
  warn(code, msg, level) { this.warnings.push({ level: level || 'Warning', code, msg }); }
  now() { return this.srv.now(); }
  lcNames() { return this.lcTime; }
  rand(seed) { if (seed !== undefined && seed !== null) this.srv.seed = num(seed) * 7919 + 13; let x = this.srv.seed = (this.srv.seed * 1103515245 + 12345) % 2147483648; return x / 2147483648; }
  uuid() { const h = () => Math.floor(this.rand() * 65536).toString(16).padStart(4, '0'); return `${h()}${h()}-${h()}-${h()}-${h()}-${h()}${h()}${h()}`; }
  sysvar(n) {
    n = lc(n).replace(/^(session|global)\./, '');
    const V = { version: K.VERSION, version_comment: 'mariadb.org binary distribution', autocommit: 1, sql_mode: 'STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION', character_set_server: 'utf8mb4', collation_server: 'utf8mb4_polish_ci', port: 3306, hostname: 'localhost', datadir: 'C:\\xampp\\mysql\\data\\', lc_time_names: this.lcTime, foreign_key_checks: 1, time_zone: 'SYSTEM', default_storage_engine: 'InnoDB', lower_case_table_names: 1, max_connections: 151 };
    if (n in V) return V[n];
    throw E(1193, 'HY000', `Unknown system variable '${n}'`);
  }
  curDb() { if (!this.db) throw E(1046, '3D000', 'No database selected'); const d = this.srv.db(this.db); if (!d) throw E(1046, '3D000', 'No database selected'); return d; }
  dbOf(name) { if (!name) return this.curDb(); const d = this.srv.db(name); if (!d) throw E(1049, '42000', `Unknown database '${name}'`); return d; }
  table(dbn, tn, quiet) {
    const d = dbn ? this.srv.db(dbn) : (this.db ? this.srv.db(this.db) : null);
    if (!d) { if (!dbn) throw E(1046, '3D000', 'No database selected'); if (quiet) return null; throw E(1146, '42S02', `Table '${dbn}.${tn}' doesn't exist`); }
    const t = d.tables[lc(tn)];
    if (!t) { if (quiet) return null; throw E(1146, '42S02', `Table '${d.name}.${lc(tn)}' doesn't exist`); }
    return t;
  }
  /* jedna instrukcja -> wynik */
  query(sql) {
    let st;
    try { st = typeof sql === 'string' ? K.parse(sql) : sql; } catch (e) { if (e instanceof K.SqlError) this.lastWarnings = [{ level: 'Error', code: e.code, msg: e.message }]; throw e; }
    const sw = st.k === 'show' && st.what === 'warnings';
    if (!sw) this.warnings = [];
    try { const r = K.exec(this, st); if (!sw) this.lastWarnings = this.warnings.slice(); return r; }
    catch (e) { if (e instanceof K.SqlError) this.lastWarnings = [{ level: 'Error', code: e.code, msg: e.message }]; throw e; }
  }
  /* skrypt: wiele instrukcji; zatrzymuje się na pierwszym błędzie (jak mysql < plik.sql) */
  script(src, o = {}) {
    const out = [];
    for (const part of K.splitScript(src)) {
      try { const r = this.query(part.sql); out.push({ sql: part.sql, line: part.line, res: r, warnings: this.warnings.slice() }); }
      catch (e) { if (!(e instanceof K.SqlError)) throw e; out.push({ sql: part.sql, line: part.line, err: e }); if (!o.force) break; }
    }
    return out;
  }
}
K.Session = Session;

/* ---------- uprawnienia ---------- */
const PRIV_ORDER = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'RELOAD', 'SHUTDOWN', 'PROCESS', 'FILE', 'REFERENCES', 'INDEX', 'ALTER', 'SHOW DATABASES', 'SUPER', 'CREATE TEMPORARY TABLES', 'LOCK TABLES', 'EXECUTE', 'REPLICATION SLAVE', 'REPLICATION CLIENT', 'CREATE VIEW', 'SHOW VIEW', 'CREATE ROUTINE', 'ALTER ROUTINE', 'CREATE USER', 'EVENT', 'TRIGGER', 'CREATE TABLESPACE', 'DELETE HISTORY'];
const DB_PRIVS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'REFERENCES', 'INDEX', 'ALTER', 'CREATE TEMPORARY TABLES', 'LOCK TABLES', 'EXECUTE', 'CREATE VIEW', 'SHOW VIEW', 'CREATE ROUTINE', 'ALTER ROUTINE', 'EVENT', 'TRIGGER', 'DELETE HISTORY'];
const TB_PRIVS = ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'REFERENCES', 'INDEX', 'ALTER', 'CREATE VIEW', 'SHOW VIEW', 'TRIGGER', 'DELETE HISTORY'];
K.PRIV_ORDER = PRIV_ORDER;
function hasPriv(sess, priv, db, tb, col) {
  const u = sess.acc; if (!u) return true;
  if (u.glob.has('ALL') || u.glob.has(priv)) return true;
  if (db) { const d = u.dbp[lc(db)]; if (d && (d.has('ALL') || d.has(priv))) return true; }
  if (db && tb) { const t = u.tbp[lc(db) + '.' + lc(tb)]; if (t && (t.has('ALL') || t.has(priv))) return true; }
  if (db && tb && col) { const c = u.colp[lc(db) + '.' + lc(tb)]; if (c && c[priv] && c[priv].has(lc(col))) return true; }
  return false;
}
function anyColPriv(sess, priv, db, tb) { const c = sess.acc && sess.acc.colp[lc(db) + '.' + lc(tb)]; return !!(c && c[priv] && c[priv].size); }
function needTable(sess, priv, d, t, cols) {
  if (hasPriv(sess, priv, d.name, t.name)) return;
  if (cols && anyColPriv(sess, priv, d.name, t.name)) {
    for (const c of cols) if (!hasPriv(sess, priv, d.name, t.name, c)) throw E(1143, '42000', `${priv} command denied to user '${sess.user.user}'@'${sess.user.host}' for column '${c}' in table '${t.name}'`);
    return;
  }
  throw E(1142, '42000', `${priv} command denied to user '${sess.user.user}'@'${sess.user.host}' for table '${t.name}'`);
}
function needDb(sess, priv, dbname) { if (!hasPriv(sess, priv, dbname)) throw E(1044, '42000', `Access denied for user '${sess.user.user}'@'${sess.user.host}' to database '${dbname}'`); }
function canSeeDb(sess, dbname) {
  const u = sess.acc; if (u.glob.size) return true;
  const l = lc(dbname); if (u.dbp[l] && u.dbp[l].size) return true;
  return Object.keys(u.tbp).some(k => k.startsWith(l + '.') && u.tbp[k].size) || Object.keys(u.colp).some(k => k.startsWith(l + '.'));
}
K.hasPriv = hasPriv; K.canSeeDb = canSeeDb;

/* ---------- SELECT ---------- */
// ramka: jeden wiersz jednej tabeli w FROM
const frameOf = (alias, db, t, vals, hide) => ({ alias: lc(alias), db: db ? lc(db) : null, tname: t.name, cols: t.cols.map(c => c.name), lc: t.cols.map(c => lc(c.name)), vals, hide, tdef: t });
function nullFrame(f) { return Object.assign({}, f, { vals: f.cols.map(() => null), row: null }); }

function sourceRows(sess, item, outer, ctxBase) {
  if (item.k === 'table') {
    const d = item.db ? sess.dbOf(item.db) : sess.curDb();
    const t = d.tables[lc(item.name)];
    if (!t) throw E(1146, '42S02', `Table '${d.name}.${lc(item.name)}' doesn't exist`);
    if (t.view) {
      needTable(sess, 'SELECT', d, t);
      const r = runSelect(sess, t.view, null);
      const pseudo = { name: t.name, cols: (t.viewCols || r.cols.map(c => c.name)).map(n => ({ name: n })) };
      return { frames: [frameOf(item.alias || t.name, d.name, pseudo, null)], rows: r.rows.map(row => [frameOf(item.alias || t.name, d.name, pseudo, row)]) };
    }
    let allow = null;
    if (!hasPriv(sess, 'SELECT', d.name, t.name)) {
      const cp = sess.acc && sess.acc.colp[lc(d.name) + '.' + lc(t.name)];
      if (cp && Object.values(cp).some(x => x.size)) allow = cp.SELECT || new Set();
      else needTable(sess, 'SELECT', d, t, null);
    }
    const alias = item.alias || t.name;
    const hasChar = t.cols.some(c => c.type.base === 'CHAR');
    const fdb = item.alias ? null : d.name;
    const f0 = frameOf(alias, fdb, t, null); if (allow) f0.allow = { set: allow, who: sess.user };
    return { frames: [f0], rows: t.rows.map(r => { const f = frameOf(alias, fdb, t, hasChar ? r.map((v, ci2) => (t.cols[ci2].type.base === 'CHAR' && typeof v === 'string' ? v.replace(/ +$/, '') : v)) : r); f.row = r; if (allow) f.allow = { set: allow, who: sess.user }; return [f]; }) };
  }
  if (item.k === 'subq') {
    const r = runSelect(sess, item.q, outer);
    const seen = new Set(); r.cols.forEach(c => { const l = lc(c.name); if (seen.has(l)) throw E(1060, '42S21', `Duplicate column name '${c.name}'`); seen.add(l); });
    const pseudo = { name: item.alias, cols: r.cols.map(c => ({ name: c.name })) };
    return { frames: [frameOf(item.alias, null, pseudo, null)], rows: r.rows.map(row => [frameOf(item.alias, null, pseudo, row)]) };
  }
  // JOIN
  const A = sourceRows(sess, item.a, outer, ctxBase), Bx = sourceRows(sess, item.b, outer, ctxBase);
  const aliases = new Set(); for (const f of A.frames.concat(Bx.frames)) { if (aliases.has(f.alias)) throw E(1066, '42000', `Not unique table/alias: '${f.tname === f.alias ? f.tname : f.alias}'`); aliases.add(f.alias); }
  let using = item.using;
  if (item.natural) { const la = new Set(A.frames.flatMap(f => f.lc)); using = Bx.frames.flatMap(f => f.cols).filter(c => la.has(lc(c))); }
  const right = item.type === 'RIGHT';
  const L = right ? Bx : A, R = right ? A : Bx;
  const usingL = using ? using.map(lc) : null;
  // ukrycie powtórzonych kolumn z USING w SELECT *
  const hideSide = (frames, cols) => frames.map(f => Object.assign({}, f, { hide: new Set([...(f.hide || []), ...cols.filter(c => f.lc.includes(c))]) }));
  const outRows = [];
  const cond = (lrow, rrow) => {
    const env = { frames: right ? rrow.concat(lrow) : lrow.concat(rrow), outer };
    if (usingL) { for (const c of usingL) { const lv = findIn(lrow, c, item, true), rv = findIn(rrow, c, item, false); if (cmp(lv, rv) !== 0) return false; } return true; }
    if (!item.on) return true;
    return K.truthy(ev(item.on, Object.assign({}, ctxBase, { env, clause: 'on clause', grp: null, al: null }))) === true;
  };
  for (const lrow of L.rows) {
    let hit = false;
    for (const rrow of R.rows) { if (cond(lrow, rrow)) { hit = true; outRows.push(right ? rrow.concat(lrow) : lrow.concat(rrow)); } }
    if (!hit && (item.type === 'LEFT' || right)) { const nulls = R.frames.map(nullFrame); outRows.push(right ? nulls.concat(lrow) : lrow.concat(nulls)); }
  }
  if (!L.rows.length && !R.rows.length) { }
  let frames = A.frames.concat(Bx.frames);
  if (usingL) {
    // w SELECT * kolumny z USING raz (z lewej tabeli; przy RIGHT JOIN z prawej)
    const hideIn = right ? A.frames : Bx.frames;
    const hideAliases = new Set(hideIn.map(f => f.alias));
    const fix = row => row.map(f => (hideAliases.has(f.alias) ? Object.assign({}, f, { hide: new Set([...(f.hide || []), ...usingL.filter(c => f.lc.includes(c))]) }) : f));
    void hideSide;
    if (right) { /* przy RIGHT JOIN kolumna wspólna z prawej tabeli jest pierwsza */ return { frames: fix(frames), rows: outRows.map(r => fix(r)), usingFirst: Bx.frames.map(f => f.alias) }; }
    return { frames: fix(frames), rows: outRows.map(r => fix(r)) };
  }
  return { frames, rows: outRows };
}
function findIn(row, c, item, left) {
  for (const f of row) { const i = f.lc.indexOf(c); if (i >= 0) return f.vals[i]; }
  throw E(1054, '42S22', `Unknown column '${c}' in 'from clause'`);
}

function expandStar(cols, frames, sessDb) {
  const out = [];
  for (const c of cols) {
    if (c.e.k === 'star') {
      const fs = c.e.t ? frames.filter(f => f.alias === lc(c.e.t)) : frames;
      if (c.e.t && !fs.length) throw E(1051, '42S02', `Unknown table '${c.e.t}'`);
      if (!frames.length) throw E(1096, 'HY000', 'No tables used');
      for (const f of fs) f.cols.forEach((n, i) => { if (!c.e.t && f.hide && f.hide.has(f.lc[i])) return; out.push({ e: { k: 'col', t: f.alias, n, viaStar: true }, name: n, orgTable: f.tname }); });
    } else out.push({ e: c.e, name: c.alias !== null && c.alias !== undefined ? c.alias : (c.e.k === 'col' ? c.e.n : (c.src || '').replace(/\s+/g, ' ')), alias: c.alias, orgTable: c.e.k === 'col' ? c.e.t : null });
  }
  return out;
}

K.runSub = function (q, ctx, mode) {
  // podzapytanie: dostęp do wiersza zewnętrznego (zapytania skorelowane)
  return runSelect(ctx.sess, q, ctx.env, mode);
};

function runSelect(sess, q, outer, mode) {
  if (q.k === 'union') return runUnion(sess, q, outer);
  const base = { sess };
  let src;
  if (q.from) src = sourceRows(sess, q.from, outer, base);
  else src = { frames: [], rows: [[]] };
  let rows = src.rows.map(fr => ({ frames: fr, outer }));
  // WHERE
  if (q.where) {
    if (K.hasAgg(q.where)) throw E(1111, 'HY000', 'Invalid use of group function');
    rows = rows.filter(env => K.truthy(ev(q.where, { sess, env, clause: 'where clause' })) === true);
  }
  const cols = expandStar(q.cols, src.frames);
  // sprawdzenie nieznanych kolumn także przy pustym wyniku
  const probeEnv = { frames: src.frames.map(nullFrame), outer };
  const aggMode = !!(q.group || cols.some(c => K.hasAgg(c.e)) || (q.having && K.hasAgg(q.having)) || (q.order && q.order.some(o => K.hasAgg(o.e))));
  let out = [];
  if (!aggMode) {
    if (!rows.length) for (const c of cols) { try { ev(c.e, { sess, env: probeEnv, clause: 'field list' }); } catch (e) { if (e instanceof K.SqlError && (e.code === 1054 || e.code === 1052)) throw e; } }
    for (const env of rows) {
      const ctx = { sess, env, clause: 'field list' };
      const vals = cols.map(c => ev(c.e, ctx));
      out.push({ vals, env, grp: null });
    }
    if (q.having) {
      out = out.filter(r => { const al = alMap(cols, r.vals); return K.truthy(ev(q.having, { sess, env: r.env, al, clause: 'having clause', preferAlias: false })) === true; });
    }
  } else {
    let groups;
    if (q.group) {
      const gm = new Map();
      for (const env of rows) {
        const ctx = { sess, env, clause: 'group statement', al: null };
        const key = q.group.map(g => {
          if (g.k === 'lit' && typeof g.v === 'number' && Number.isInteger(g.v)) { const c = cols[g.v - 1]; if (!c) throw E(1054, '42S22', `Unknown column '${g.v}' in 'group statement'`); return ev(c.e, ctx); }
          if (g.k === 'col' && !g.t) { const al = cols.find(c => c.alias && lc(c.alias) === lc(g.n)); if (al && !K.lookup(ctx, g)) { if (K.hasAgg(al.e)) throw E(1056, '42000', `Can't group on '${g.n}'`); return ev(al.e, ctx); } }
          return ev(g, ctx);
        });
        const k = key.map(keyOf).join('\u0001');
        if (!gm.has(k)) gm.set(k, { key, envs: [] });
        gm.get(k).envs.push(env);
      }
      groups = [...gm.values()];
      if (!q.order) groups.sort((a, b) => { for (let i = 0; i < a.key.length; i++) { const c = sortCmp(a.key[i], b.key[i]); if (c) return c; } return 0; });
      if (!rows.length) for (const c of cols) { try { ev(c.e, { sess, env: probeEnv, grp: [], clause: 'field list' }); } catch (e) { if (e instanceof K.SqlError && (e.code === 1054 || e.code === 1052)) throw e; } }
    } else groups = [{ envs: rows }];
    for (const g of groups) {
      const env = g.envs[0] || (q.group ? null : null);
      const ctx = { sess, env: env || (rows.length ? null : null), grp: g.envs, clause: 'field list' };
      if (!env) ctx.env = null;
      if (!env && !rows.length) {
        // pusta tabela bez GROUP BY: jeden wiersz (COUNT = 0, reszta NULL); nieznane kolumny nadal są błędem
        for (const c of cols) { try { ev(c.e, { sess, env: probeEnv, grp: [], clause: 'field list' }); } catch (e) { if (e instanceof K.SqlError && (e.code === 1054 || e.code === 1052)) throw e; } }
      }
      const vals = cols.map(c => ev(c.e, ctx));
      out.push({ vals, env: ctx.env, grp: g.envs });
    }
    if (q.having) out = out.filter(r => K.truthy(ev(q.having, { sess, env: r.env, grp: r.grp, al: alMap(cols, r.vals), clause: 'having clause' })) === true);
  }
  // DISTINCT
  if (q.distinct) { const seen = new Set(); out = out.filter(r => { const k = r.vals.map(keyOf).join('\u0001'); if (seen.has(k)) return false; seen.add(k); return true; }); }
  // ORDER BY
  if (q.order && q.order.length) {
    const keys = out.map(r => q.order.map(o => orderVal(o.e, r, cols, sess, aggMode)));
    const idx = out.map((_, i) => i);
    idx.sort((i, j) => { for (let k = 0; k < q.order.length; k++) { const c = sortCmp(keys[i][k], keys[j][k]); if (c) return q.order[k].desc ? -c : c; } return i - j; });
    out = idx.map(i => out[i]);
  }
  sess.foundRows = out.length;
  if (q.limit) { const n = limitNum(q.limit.n), off = limitNum(q.limit.off); out = out.slice(off, off + n); }
  const res = { cols: cols.map(c => ({ name: c.name, table: c.orgTable || '' })), rows: out.map(r => r.vals) };
  if (q.into) { if (res.rows.length > 1) throw E(1172, '42000', 'Result consisted of more than one row'); q.into.forEach((v, i) => { sess.vars[v.slice(1)] = res.rows.length ? res.rows[0][i] : null; }); return { cols: [], rows: [], into: true }; }
  return res;
}
const limitNum = v => (v && typeof v === 'object' ? 0 : v || 0);
function alMap(cols, vals) { const m = {}; cols.forEach((c, i) => { const k = lc(c.alias || c.name); if (!(k in m)) m[k] = vals[i]; }); return m; }
function orderVal(e, r, cols, sess, aggMode) {
  if (e.k === 'lit' && typeof e.v === 'number' && Number.isInteger(e.v) && !e.dec) { if (e.v < 1 || e.v > cols.length) throw E(1054, '42S22', `Unknown column '${e.v}' in 'order clause'`); return r.vals[e.v - 1]; }
  if (e.k === 'col' && !e.t) { const i = cols.findIndex(c => lc(c.alias || (c.e.k === 'col' ? '' : c.name)) === lc(e.n) && (c.alias || c.e.k !== 'col')); if (i >= 0) return r.vals[i]; }
  const al = alMap(cols, r.vals);
  return ev(e, { sess, env: r.env, grp: aggMode ? r.grp : null, al, clause: 'order clause' });
}
function runUnion(sess, q, outer) {
  let res = null; let rows = [];
  for (const part of q.parts) {
    const r = runSelect(sess, part.q, outer);
    if (!res) { res = { cols: r.cols }; rows = r.rows; continue; }
    if (r.cols.length !== res.cols.length) throw E(1222, '21000', 'The used SELECT statements have a different number of columns');
    if (part.op === 'INTERSECT') { const s = new Set(r.rows.map(x => x.map(keyOf).join('\u0001'))); rows = rows.filter(x => s.has(x.map(keyOf).join('\u0001'))); }
    else if (part.op === 'EXCEPT') { const s = new Set(r.rows.map(x => x.map(keyOf).join('\u0001'))); rows = rows.filter(x => !s.has(x.map(keyOf).join('\u0001'))); }
    else rows = rows.concat(r.rows);
    if (!part.all) { const seen = new Set(); rows = rows.filter(x => { const k = x.map(keyOf).join('\u0001'); if (seen.has(k)) return false; seen.add(k); return true; }); }
  }
  if (q.order) {
    const keys = rows.map(r => q.order.map(o => {
      if (o.e.k === 'lit' && Number.isInteger(o.e.v)) return r[o.e.v - 1];
      if (o.e.k === 'col') { const i = res.cols.findIndex(c => lc(c.name) === lc(o.e.n)); if (i < 0) throw E(1054, '42S22', `Unknown column '${o.e.n}' in 'order clause'`); return r[i]; }
      throw E(1054, '42S22', `Unknown column '${o.e.src || '?'}' in 'order clause'`);
    }));
    const idx = rows.map((_, i) => i); idx.sort((i, j) => { for (let k = 0; k < q.order.length; k++) { const c = sortCmp(keys[i][k], keys[j][k]); if (c) return q.order[k].desc ? -c : c; } return i - j; }); rows = idx.map(i => rows[i]);
  }
  if (q.limit) rows = rows.slice(limitNum(q.limit.off), limitNum(q.limit.off) + limitNum(q.limit.n));
  return { cols: res.cols, rows };
}
K.runSelect = runSelect;

/* ---------- zapis wartości do kolumny (tryb ścisły) ---------- */
const IMPLICIT = ty => (K.isNumType(ty) ? (ty.base === 'DECIMAL' ? new Dec(0, ty.scale) : 0) : ty.base === 'DATE' ? '0000-00-00' : ty.base === 'DATETIME' || ty.base === 'TIMESTAMP' ? '0000-00-00 00:00:00' : ty.base === 'TIME' ? '00:00:00' : ty.base === 'ENUM' ? ty.values[0] : '');
K.IMPLICIT = IMPLICIT;
function coerce(sess, d, t, col, v, rowNo, o = {}) {
  const ty = col.type; const at = ` at row ${rowNo || 1}`; const colRef = `\`${d.name}\`.\`${t.name}\`.\`${col.name}\``;
  if (v === null || v === undefined) {
    if (col.notNull && !o.allowNull) {
      if (col.ai || ty.base === 'TIMESTAMP') return null;
      throw E(1048, '23000', `Column '${col.name}' cannot be null`);
    }
    return null;
  }
  if (Array.isArray(v)) throw E(1241, '21000', 'Operand should contain 1 column(s)');
  const strict = !o.lenient;
  const bad = (code, msg) => { if (strict) throw E(code, code === 1366 || code === 1292 ? 'HY000' : code === 1264 ? '22003' : code === 1406 ? '22001' : '01000', msg); sess.warn(code, msg); };
  if (K.isIntType(ty) || ty.base === 'YEAR' || ty.base === 'BIT') {
    let n;
    if (typeof v === 'string') { const s = v.trim(); if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) { if (ty.base === 'YEAR' && /^\d{4}/.test(s)) n = +s.slice(0, 4); else { bad(1366, `Incorrect integer value: '${v}' for column ${colRef}${at}`); n = num(v); } } else n = +s; }
    else n = num(v);
    n = Math.round(n);
    if (ty.base === 'YEAR') { if (n > 0 && n < 70) n += 2000; else if (n >= 70 && n < 100) n += 1900; if (n !== 0 && (n < 1901 || n > 2155)) { bad(1264, `Out of range value for column '${col.name}'${at}`); n = 0; } return n; }
    if (ty.base === 'BIT') return n;
    const R = K.INT_RANGE[ty.base]; const lo = ty.unsigned ? 0 : R[0], hi = ty.unsigned ? R[2] : R[1];
    if (n < lo || n > hi) { bad(1264, `Out of range value for column '${col.name}'${at}`); n = Math.max(lo, Math.min(hi, n)); }
    return n;
  }
  if (ty.base === 'DECIMAL') {
    let n;
    if (typeof v === 'string' && !/^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*$/i.test(v)) { bad(1366, `Incorrect decimal value: '${v}' for column ${colRef}${at}`); n = num(v); } else n = num(v);
    const r = K.roundTo(n, ty.scale);
    const maxInt = Math.pow(10, ty.len - ty.scale) - Math.pow(10, -ty.scale);
    if (Math.abs(r) > maxInt + 1e-9 || (ty.unsigned && r < 0)) { bad(1264, `Out of range value for column '${col.name}'${at}`); return new Dec(Math.sign(r) * maxInt, ty.scale); }
    return new Dec(r, ty.scale);
  }
  if (ty.base === 'FLOAT' || ty.base === 'DOUBLE') {
    if (typeof v === 'string' && !/^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*$/i.test(v)) bad(1366, `Incorrect double value: '${v}' for column ${colRef}${at}`);
    let n = num(v); if (ty.len !== undefined && ty.scale !== undefined) n = K.roundTo(n, ty.scale); else if (ty.base === 'FLOAT') n = +Math.fround(n).toPrecision(6);
    if (ty.unsigned && n < 0) { bad(1264, `Out of range value for column '${col.name}'${at}`); n = 0; }
    return n;
  }
  if (ty.base === 'DATE' || ty.base === 'DATETIME' || ty.base === 'TIMESTAMP') {
    const s = str(v);
    if (/^0000-00-00( 00:00:00)?$/.test(s)) return ty.base === 'DATE' ? '0000-00-00' : '0000-00-00 00:00:00';
    const d2 = K.parseDT(v);
    if (!d2) { bad(1292, `Incorrect ${ty.base === 'DATE' ? 'date' : 'datetime'} value: '${s}' for column ${colRef}${at}`); return IMPLICIT(ty); }
    if (ty.base === 'DATE') { if (d2.hasTime && (d2.h || d2.mi || d2.s)) sess.warn(1265, `Data truncated for column '${col.name}'${at}`, 'Note'); return K.dStr(d2); }
    return K.dtStr(d2);
  }
  if (ty.base === 'TIME') { const s = K.parseTime(v); if (s === null) { bad(1292, `Incorrect time value: '${str(v)}' for column ${colRef}${at}`); return '00:00:00'; } return K.tStr(s); }
  if (ty.base === 'ENUM') {
    if (K.isNum(v)) { const i = num(v); if (i >= 1 && i <= ty.values.length) return ty.values[i - 1]; bad(1265, `Data truncated for column '${col.name}'${at}`); return ''; }
    const s = str(v); const hit = ty.values.find(x => K.scmp(x, s) === 0);
    if (hit === undefined) { bad(1265, `Data truncated for column '${col.name}'${at}`); return ''; }
    return hit;
  }
  if (ty.base === 'SET') { const parts = str(v).split(',').filter(Boolean); const out = []; for (const p of parts) { const hit = ty.values.find(x => K.scmp(x, p) === 0); if (hit === undefined) { bad(1265, `Data truncated for column '${col.name}'${at}`); continue; } if (!out.includes(hit)) out.push(hit); } return ty.values.filter(x => out.includes(x)).join(','); }
  // napisy
  let s = str(v);
  const max = ty.len !== undefined && /CHAR|BINARY/.test(ty.base) ? ty.len : ty.base === 'TINYTEXT' ? 255 : ty.base === 'TEXT' ? 65535 : ty.base === 'MEDIUMTEXT' ? 16777215 : null;
  if (max !== null && [...s].length > max) { if (/CHAR/.test(ty.base) && !s.slice(max).trim()) s = [...s].slice(0, max).join(''); else { bad(1406, `Data too long for column '${col.name}'${at}`); s = [...s].slice(0, max).join(''); } }
  return s;
}
K.coerce = coerce;

/* ---------- ograniczenia: klucze, klucze obce, CHECK ---------- */
const ci = (t, name) => t.cols.findIndex(c => lc(c.name) === lc(name));
K.ci = ci;
const keyStr = vals => vals.map(v => (v === null ? 'NULL' : str(v))).join('-');
function uniqueKeys(t) { const l = []; if (t.pk && t.pk.length) l.push({ name: 'PRIMARY', cols: t.pk }); for (const u of t.uniques || []) l.push(u); return l; }
function checkUnique(t, rows, exceptIdx) {
  for (const u of uniqueKeys(t)) {
    const idx = u.cols.map(c => ci(t, c)); const seen = new Map();
    for (let r = 0; r < rows.length; r++) {
      const vals = idx.map(i => rows[r][i]); if (vals.some(v => v === null)) continue;
      const k = vals.map(keyOf).join('\u0001');
      if (seen.has(k)) return { key: u.name, vals, row: r, other: seen.get(k) };
      seen.set(k, r);
    }
  }
  return null;
}
const fkDesc = (d, t, f) => `\`${d.name}\`.\`${t.name}\`, CONSTRAINT \`${f.name}\` FOREIGN KEY (${f.cols.map(c => '`' + c + '`').join(', ')}) REFERENCES \`${f.refTable}\` (${f.refCols.map(c => '`' + c + '`').join(', ')})${f.onDel !== 'RESTRICT' ? ' ON DELETE ' + f.onDel : ''}${f.onUpd !== 'RESTRICT' ? ' ON UPDATE ' + f.onUpd : ''}`;
K.fkDesc = fkDesc;
function fkChildOk(sess, d, t, row) {
  for (const f of t.fks || []) {
    const vals = f.cols.map(c => row[ci(t, c)]); if (vals.some(v => v === null)) continue;
    const pdb = f.refDb ? sess.srv.db(f.refDb) : d; const p = pdb && pdb.tables[lc(f.refTable)];
    const ok = p && p.rows.some(pr => f.refCols.every((c, i) => cmp(pr[ci(p, c)], vals[i]) === 0));
    if (!ok) throw E(1452, '23000', `Cannot add or update a child row: a foreign key constraint fails (${fkDesc(d, t, f)})`);
  }
}
function checkChecks(sess, d, t, row) {
  for (const c of t.checks || []) {
    const env = { frames: [frameOf(t.name, d.name, t, row)] };
    const v = K.truthy(ev(c.e, { sess, env, clause: 'check' }));
    if (v === false) throw E(4025, '23000', `CONSTRAINT \`${c.name}\` failed for \`${d.name}\`.\`${t.name}\``);
  }
}
// tabele, które odwołują się do tabeli t (klucze obce w całym serwerze)
function childrenOf(sess, d, t) {
  const out = [];
  for (const db of Object.values(sess.srv.dbs)) for (const c of Object.values(db.tables)) for (const f of c.fks || []) if (lc(f.refTable) === lc(t.name) && lc(f.refDb || db.name) === lc(d.name)) out.push({ d: db, t: c, f });
  return out;
}
K.childrenOf = childrenOf;
// usunięcie / zmiana wierszy rodzica: RESTRICT, CASCADE, SET NULL
function parentChange(sess, d, t, oldRows, newRows, depth = 0) {
  if (depth > 15) throw E(1451, '23000', 'Foreign key cascade delete/update exceeds max depth of 15.');
  for (const ch of childrenOf(sess, d, t)) {
    const { f } = ch; const pidx = f.refCols.map(c => ci(t, c)); const cidx = f.cols.map(c => ci(ch.t, c));
    oldRows.forEach((orow, k) => {
      const nrow = newRows ? newRows[k] : null;
      const ov = pidx.map(i => orow[i]);
      if (nrow && pidx.every((i, j) => cmp(nrow[i], ov[j]) === 0 && str(nrow[i]) === str(ov[j]))) return; // klucz bez zmian
      const refs = ch.t.rows.filter(r => cidx.every((i, j) => r[i] !== null && cmp(r[i], ov[j]) === 0));
      if (!refs.length) return;
      const act = nrow ? f.onUpd : f.onDel;
      if (act === 'CASCADE') {
        if (!nrow) { const before = refs.map(r => r.slice()); ch.t.rows = ch.t.rows.filter(r => !refs.includes(r)); parentChange(sess, ch.d, ch.t, before, null, depth + 1); }
        else { const before = refs.map(r => r.slice()); refs.forEach(r => cidx.forEach((i, j) => { r[i] = nrow[pidx[j]]; })); parentChange(sess, ch.d, ch.t, before, refs, depth + 1); }
      } else if (act === 'SET NULL') {
        const before = refs.map(r => r.slice()); refs.forEach(r => cidx.forEach(i => { if (ch.t.cols[i].notNull) throw E(1451, '23000', `Cannot delete or update a parent row: a foreign key constraint fails (${fkDesc(ch.d, ch.t, f)})`); r[i] = null; })); parentChange(sess, ch.d, ch.t, before, refs, depth + 1);
      } else throw E(1451, '23000', `Cannot delete or update a parent row: a foreign key constraint fails (${fkDesc(ch.d, ch.t, f)})`);
    });
  }
}

/* ---------- transakcje i atomowość instrukcji ---------- */
function snapshot(sess) { return JSON.stringify(sess.srv.dbs); }
function restore(sess, snap) { sess.srv.dbs = JSON.parse(snap); for (const d of Object.values(sess.srv.dbs)) for (const t of Object.values(d.tables)) if (t.rows) t.rows = t.rows.map(r => r.map(K.unJSON)); }
function atomic(sess, fn) { const snap = snapshot(sess); try { return fn(); } catch (e) { restore(sess, snap); throw e; } }
K.atomic = atomic; K.snapshotDbs = snapshot; K.restoreDbs = restore;

/* ---------- INSERT ---------- */
function defaultFor(sess, d, t, col, rowNo) {
  if (col.ai) return null;
  if (col.def !== undefined) { if (col.defExpr) return ev(col.defExpr, { sess }); return col.def; }
  if (col.type.base === 'TIMESTAMP' && col.notNull) return K.dtStr(sess.now());
  if (!col.notNull) return null;
  throw E(1364, 'HY000', `Field '${col.name}' doesn't have a default value`);
}
K.defaultFor = defaultFor;
function insertRow(sess, d, t, vals, o) {
  // vals: tablica wartości dla wszystkich kolumn (undefined = domyślna)
  const row = t.cols.map((c, i) => {
    let v = vals[i];
    if (v === undefined) v = defaultFor(sess, d, t, c, o.rowNo);
    if (c.ai && (v === null || v === 0 || v === '0')) { v = t.ai || 1; }
    return coerce(sess, d, t, c, v, o.rowNo);
  });
  const aiIdx = t.cols.findIndex(c => c.ai);
  if (aiIdx >= 0) { const v = num(row[aiIdx]); if (v >= (t.ai || 1)) t.ai = v + 1; if (!o.noLastId && (vals[aiIdx] === undefined || vals[aiIdx] === null || num(vals[aiIdx]) === 0)) { if (!o.firstId) o.firstId = v; } }
  checkChecks(sess, d, t, row);
  fkChildOk(sess, d, t, row);
  return row;
}
function execInsert(sess, s) {
  const d = s.db ? sess.dbOf(s.db) : sess.curDb(); const t = d.tables[lc(s.t)];
  if (!t) throw E(1146, '42S02', `Table '${d.name}.${lc(s.t)}' doesn't exist`);
  if (t.view) throw E(1471, 'HY000', `The target table ${t.name} of the INSERT is not insertable-into`);
  let colIdx;
  if (s.cols) { colIdx = s.cols.map(c => { const i = ci(t, c); if (i < 0) throw E(1054, '42S22', `Unknown column '${c}' in 'field list'`); return i; }); const dup = colIdx.find((x, k) => colIdx.indexOf(x) !== k); if (dup !== undefined) throw E(1110, '42000', `Column '${t.cols[dup].name}' specified twice`); }
  else colIdx = t.cols.map((_, i) => i);
  needTable(sess, 'INSERT', d, t, colIdx.map(i => t.cols[i].name));
  let srcRows;
  if (s.select) { const r = runSelect(sess, s.select, null); if (r.cols.length !== colIdx.length) throw E(1136, '21S01', 'Column count doesn\'t match value count at row 1'); srcRows = r.rows.map(x => x.map(v => ({ v }))); }
  else srcRows = s.rows.map((r, k) => { if (r.length !== colIdx.length) throw E(1136, '21S01', `Column count doesn't match value count at row ${k + 1}`); return r; });
  return atomic(sess, () => {
    let affected = 0, dups = 0; const o = { rowNo: 0 }; let warnings = 0;
    srcRows.forEach((r, k) => {
      o.rowNo = k + 1;
      const vals = new Array(t.cols.length).fill(undefined);
      r.forEach((x, j) => {
        const i = colIdx[j];
        if (x && x.k === 'default') { vals[i] = undefined; return; }
        // wartości z wcześniejszych kolumn tego samego wiersza
        const env = { frames: [frameOf(t.name, d.name, t, vals.map((v, ii) => (v === undefined ? (t.cols[ii].def !== undefined ? t.cols[ii].def : null) : v)))] };
        vals[i] = x && 'v' in x && !x.k ? x.v : ev(x, { sess, env, clause: 'field list' });
      });
      const row = insertRow(sess, d, t, vals, o);
      const all = t.rows.concat([row]); const clash = checkUnique(t, all);
      if (clash) {
        const other = t.rows[clash.other];
        if (s.replace) { const before = [other.slice()]; parentChange(sess, d, t, before, null); t.rows = t.rows.filter(x => x !== other); t.rows.push(row); affected += 2; return; }
        if (s.dup) {
          const env = { frames: [frameOf(t.name, d.name, t, other)] }; const insEnv = row;
          const nrow = other.slice();
          for (const a of s.dup) { const i = ci(t, a.c); if (i < 0) throw E(1054, '42S22', `Unknown column '${a.c}' in 'field list'`); const vctx = { sess, env: { frames: [frameOf(t.name, d.name, t, nrow)] }, clause: 'field list', values: insEnv, valueCols: t.cols }; nrow[i] = coerce(sess, d, t, t.cols[i], ev(valuesFix(a.e, t, insEnv), vctx), k + 1); }
          void env;
          const changed = nrow.some((v, i) => str(v) !== str(other[i]));
          if (changed) { parentChange(sess, d, t, [other.slice()], [nrow]); Object.assign(other, nrow); fkChildOk(sess, d, t, other); affected += 2; }
          return;
        }
        if (s.ignore) { dups++; warnings++; sess.warn(1062, `Duplicate entry '${keyStr(clash.vals)}' for key '${clash.key}'`); return; }
        throw E(1062, '23000', `Duplicate entry '${keyStr(clash.vals)}' for key '${clash.key}'`);
      }
      t.rows.push(row); affected++;
    });
    if (o.firstId) sess.lastId = o.firstId;
    sess.rowCount = affected;
    const n = srcRows.length;
    return { ok: true, affected, insertId: o.firstId || 0, info: (n > 1 || s.select) ? `Records: ${n}  Duplicates: ${dups}  Warnings: ${warnings + sess.warnings.length - warnings}` : '' };
  });
}
// VALUES(kolumna) w ON DUPLICATE KEY UPDATE
function valuesFix(e, t, row) {
  if (!e || typeof e !== 'object') return e;
  if (e.k === 'fn' && e.n === 'VALUES' && e.args[0] && e.args[0].k === 'col') { const i = ci(t, e.args[0].n); return { k: 'lit', v: i >= 0 ? row[i] : null }; }
  const o = Array.isArray(e) ? [] : {};
  for (const [k, v] of Object.entries(e)) o[k] = Array.isArray(v) ? v.map(x => valuesFix(x, t, row)) : (v && typeof v === 'object' ? valuesFix(v, t, row) : v);
  return o;
}

/* ---------- UPDATE ---------- */
function targetTables(sess, from) {
  // lista { alias, d, t } z klauzuli FROM w UPDATE / DELETE
  const out = [];
  (function walk(it) { if (it.k === 'table') { const d = it.db ? sess.dbOf(it.db) : sess.curDb(); const t = d.tables[lc(it.name)]; if (!t) throw E(1146, '42S02', `Table '${d.name}.${lc(it.name)}' doesn't exist`); out.push({ alias: lc(it.alias || it.name), d, t }); } else if (it.k === 'join') { walk(it.a); walk(it.b); } else throw E(1288, 'HY000', 'The target table of the UPDATE is not updatable'); })(from);
  return out;
}
function execUpdate(sess, s) {
  const tabs = targetTables(sess, s.from);
  const single = tabs.length === 1;
  // które tabele są modyfikowane
  const sets = s.sets.map(a => {
    let tg;
    if (a.t) { tg = tabs.find(x => x.alias === lc(a.t)); if (!tg) throw E(1054, '42S22', `Unknown column '${a.t}.${a.c}' in 'field list'`); }
    else { const hits = tabs.filter(x => ci(x.t, a.c) >= 0); if (!hits.length) throw E(1054, '42S22', `Unknown column '${a.c}' in 'field list'`); if (hits.length > 1) throw E(1052, '23000', `Column '${a.c}' in field list is ambiguous`); tg = hits[0]; }
    const i = ci(tg.t, a.c); if (i < 0) throw E(1054, '42S22', `Unknown column '${a.t ? a.t + '.' : ''}${a.c}' in 'field list'`);
    return { tg, i, e: a.e };
  });
  for (const x of sets) needTable(sess, 'UPDATE', x.tg.d, x.tg.t, [x.tg.t.cols[x.i].name]);
  return atomic(sess, () => {
    const src = sourceRows(sess, s.from, null, { sess });
    // wiersze tabel docelowych odnajdujemy po tożsamości obiektu wiersza
    let envs = src.rows.map(fr => ({ frames: fr }));
    if (s.where) envs = envs.filter(env => K.truthy(ev(s.where, { sess, env, clause: 'where clause' })) === true);
    if (s.order && single) { const keys = envs.map(env => s.order.map(o => ev(o.e, { sess, env, clause: 'order clause' }))); const idx = envs.map((_, i) => i); idx.sort((a, b) => { for (let k = 0; k < s.order.length; k++) { const c = sortCmp(keys[a][k], keys[b][k]); if (c) return s.order[k].desc ? -c : c; } return a - b; }); envs = idx.map(i => envs[i]); }
    if (s.limit !== undefined && single) envs = envs.slice(0, s.limit);
    let matched = 0, changed = 0; const done = new Set();
    const byTable = new Map();
    for (const env of envs) {
      const touched = new Map();
      for (const x of sets) {
        const fr = env.frames.find(f => f.alias === x.tg.alias);
        const realRow = fr && fr.row;
        if (!realRow) continue;
        if (!touched.has(realRow)) touched.set(realRow, { tg: x.tg, old: realRow.slice(), nrow: realRow.slice() });
        const rec = touched.get(realRow);
        // w MySQL kolejne przypisania widzą już nowe wartości
        const env2 = { frames: env.frames.map(f => (f.alias === x.tg.alias ? Object.assign({}, f, { vals: rec.nrow }) : f)) };
        let v = x.e.k === 'default' ? defaultFor(sess, x.tg.d, x.tg.t, x.tg.t.cols[x.i]) : ev(x.e, { sess, env: env2, clause: 'field list' });
        rec.nrow[x.i] = coerce(sess, x.tg.d, x.tg.t, x.tg.t.cols[x.i], v, matched + 1);
      }
      for (const [row, rec] of touched) {
        if (done.has(row)) continue; done.add(row); matched++;
        if (rec.nrow.every((v, i) => str(v) === str(row[i]))) continue;
        // ON UPDATE CURRENT_TIMESTAMP
        rec.tg.t.cols.forEach((c, i) => { if (c.onUpdate && str(rec.nrow[i]) === str(row[i])) rec.nrow[i] = K.dtStr(sess.now()); });
        if (!byTable.has(rec.tg.t)) byTable.set(rec.tg.t, { tg: rec.tg, olds: [], news: [], rows: [] });
        const b = byTable.get(rec.tg.t); b.olds.push(rec.old); b.news.push(rec.nrow); b.rows.push(row);
        changed++;
      }
    }
    for (const [t, b] of byTable) {
      b.rows.forEach((row, k) => { checkChecks(sess, b.tg.d, t, b.news[k]); fkChildOk(sess, b.tg.d, t, b.news[k]); });
      const after = t.rows.map(r => { const k = b.rows.indexOf(r); return k >= 0 ? b.news[k] : r; });
      const clash = checkUnique(t, after); if (clash) throw E(1062, '23000', `Duplicate entry '${keyStr(clash.vals)}' for key '${clash.key}'`);
      parentChange(sess, b.tg.d, t, b.olds, b.news);
      b.rows.forEach((row, k) => { row.splice(0, row.length, ...b.news[k]); });
      const aiIdx = t.cols.findIndex(c => c.ai); if (aiIdx >= 0) { const mx = Math.max(0, ...t.rows.map(r => num(r[aiIdx]) || 0)); if (mx >= (t.ai || 1)) t.ai = mx + 1; }
    }
    sess.rowCount = changed;
    return { ok: true, affected: changed, info: `Rows matched: ${matched}  Changed: ${changed}  Warnings: ${sess.warnings.length}` };
  });
}
function srcIndex(t, vals) { return t.rows.indexOf(vals); }

/* ---------- DELETE ---------- */
function execDelete(sess, s) {
  const tabs = targetTables(sess, s.from);
  const targets = s.targets ? s.targets.map(n => { const x = tabs.find(tb => tb.alias === lc(n)); if (!x) throw E(1109, '42S02', `Unknown table '${n}' in MULTI DELETE`); return x; }) : [tabs[0]];
  for (const x of targets) needTable(sess, 'DELETE', x.d, x.t);
  return atomic(sess, () => {
    const src = sourceRows(sess, s.from, null, { sess });
    let envs = src.rows.map(fr => ({ frames: fr }));
    if (s.where) envs = envs.filter(env => K.truthy(ev(s.where, { sess, env, clause: 'where clause' })) === true);
    if (s.order) { const keys = envs.map(env => s.order.map(o => ev(o.e, { sess, env, clause: 'order clause' }))); const idx = envs.map((_, i) => i); idx.sort((a, b) => { for (let k = 0; k < s.order.length; k++) { const c = sortCmp(keys[a][k], keys[b][k]); if (c) return s.order[k].desc ? -c : c; } return a - b; }); envs = idx.map(i => envs[i]); }
    if (s.limit !== undefined) envs = envs.slice(0, s.limit);
    let affected = 0;
    for (const x of targets) {
      const del = new Set();
      for (const env of envs) { const fr = env.frames.find(f => f.alias === x.alias); if (fr && fr.row) del.add(fr.row); }
      if (!del.size) continue;
      const before = [...del].map(r => r.slice());
      x.t.rows = x.t.rows.filter(r => !del.has(r));
      parentChange(sess, x.d, x.t, before, null);
      affected += del.size;
    }
    sess.rowCount = affected;
    return { ok: true, affected };
  });
}

/* ---------- wykonanie instrukcji ---------- */
K.exec = function (sess, st) {
  switch (st.k) {
    case 'select': case 'union': {
      if (st.from) checkSelectPrivs(sess, st);
      const r = runSelect(sess, st, null);
      if (r.into) return { ok: true, affected: 1 };
      return r;
    }
    case 'explain': { const r = runSelect(sess, st.q, null); return { cols: ['id', 'select_type', 'table', 'type', 'possible_keys', 'key', 'key_len', 'ref', 'rows', 'Extra'].map(n => ({ name: n })), rows: [[1, 'SIMPLE', '', 'ALL', null, null, null, null, r.rows.length, '']] }; }
    case 'insert': return execInsert(sess, st);
    case 'update': return execUpdate(sess, st);
    case 'delete': return execDelete(sess, st);
    case 'set': {
      for (const a of st.l) {
        if (a.sys) { if (/lc_time_names/.test(a.n)) sess.lcTime = str(ev(a.e, { sess })); else if (/foreign_key_checks|sql_mode|autocommit|names|time_zone/.test(a.n)) { } continue; }
        sess.vars[a.n.slice(1)] = ev(a.e, { sess });
      }
      return { ok: true, affected: 0 };
    }
    case 'begin': sess.tx = snapshot(sess); return { ok: true, affected: 0 };
    case 'commit': sess.tx = null; return { ok: true, affected: 0 };
    case 'rollback': if (sess.tx) { restore(sess, sess.tx); sess.tx = null; } return { ok: true, affected: 0 };
    case 'autocommit': case 'noop': return { ok: true, affected: 0 };
  }
  return K.execDDL(sess, st);
};
function checkSelectPrivs(sess, st) { /* sprawdzane w sourceRows */ }

})(typeof window !== 'undefined' ? (window.KSQL = window.KSQL || {}) : (globalThis.KSQL = globalThis.KSQL || {}));
