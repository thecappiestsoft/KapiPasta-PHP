/* ===== KapiPy – Python (Pyodide w przeglądarce, python3 w tools/build.js) połączony z KapiSQL =====
   Moduł mysql.connector to cienka nakładka w Pythonie (KPY.SHIM), która wysyła zapytania do KapiSQL
   przez most JSON (KPY.bridge). Wartości wracają z typami jak w prawdziwym konektorze: Decimal, date, None. */
(function (G) {
'use strict';
const K = G.KSQL;
const SHIM = String.raw`
import json as _json, decimal as _decimal, datetime as _dt, sys as _sys, types as _types

def _call(req):
    return _json.loads(_kapisql_bridge(_json.dumps(req)))

def _val(x):
    if isinstance(x, dict):
        t, v = x.get('t'), x.get('v')
        if t == 'd': return _decimal.Decimal(v)
        if t == 'D': return _dt.date.fromisoformat(v) if not v.startswith('0000') else None
        if t == 'T': return _dt.datetime.fromisoformat(v) if not v.startswith('0000') else None
        if t == 'tm':
            neg = v.startswith('-'); h, m, s = (int(p) for p in v.lstrip('-').split(':'))
            d = _dt.timedelta(hours=h, minutes=m, seconds=s); return -d if neg else d
        if t == 'f': return float(v)
    return x

def _lit(v):
    if v is None: return 'NULL'
    if isinstance(v, bool): return '1' if v else '0'
    if isinstance(v, (int, float, _decimal.Decimal)): return str(v)
    if isinstance(v, (_dt.date, _dt.datetime)): return "'" + str(v) + "'"
    s = str(v).replace('\\', '\\\\').replace("'", "\\'")
    return "'" + s + "'"

class Error(Exception):
    def __init__(self, msg=None, errno=None, sqlstate=None):
        self.msg = msg; self.errno = errno; self.sqlstate = sqlstate
        super().__init__(msg)
    def __str__(self):
        if self.errno is None: return str(self.msg)
        return '%s (%s): %s' % (self.errno, self.sqlstate, self.msg) if self.sqlstate else '%s: %s' % (self.errno, self.msg)

class Warning(Exception): pass
class InterfaceError(Error): pass
class DatabaseError(Error): pass
class InternalError(DatabaseError): pass
class OperationalError(DatabaseError): pass
class ProgrammingError(DatabaseError): pass
class IntegrityError(DatabaseError): pass
class DataError(DatabaseError): pass
class NotSupportedError(DatabaseError): pass

def _raise(e):
    code = e.get('code'); st = e.get('state', '')
    cls = ProgrammingError
    if code in (1062, 1451, 1452, 1048, 1364, 4025, 1216, 1217): cls = IntegrityError
    elif code in (1264, 1265, 1366, 1406, 1292, 1365): cls = DataError
    elif code in (1045, 1049, 2003, 2005): cls = ProgrammingError if code in (1045, 1049) else InterfaceError
    raise cls(msg=e.get('msg'), errno=code, sqlstate=st)

class _errors_mod: pass
errors = _types.SimpleNamespace(Error=Error, InterfaceError=InterfaceError, DatabaseError=DatabaseError, ProgrammingError=ProgrammingError, IntegrityError=IntegrityError, DataError=DataError, OperationalError=OperationalError, NotSupportedError=NotSupportedError, InternalError=InternalError)

class MySQLCursor:
    def __init__(self, conn, dictionary=False, buffered=False):
        self._c = conn; self._dict = dictionary; self._rows = []; self._pos = 0
        self.description = None; self.column_names = (); self.rowcount = -1; self.lastrowid = None; self.statement = None; self._closed = False
    def execute(self, operation, params=None, multi=False):
        if self._closed: raise ProgrammingError(msg='Cursor is not connected', errno=-1)
        sql = operation
        if params is not None:
            if isinstance(params, dict):
                for k, v in params.items(): sql = sql.replace('%(' + k + ')s', _lit(v))
            else:
                if not isinstance(params, (tuple, list)): raise ProgrammingError(msg='Could not process parameters: %s(%s), it must be of type list, tuple or dict' % (type(params).__name__, params))
                parts = sql.split('%s')
                if len(parts) - 1 != len(params): raise ProgrammingError(msg='Not all parameters were used in the SQL statement')
                sql = parts[0] + ''.join(_lit(v) + parts[i + 1] for i, v in enumerate(params))
        self.statement = sql
        r = _call({'op': 'exec', 'id': self._c._id, 'sql': sql})
        if 'err' in r: _raise(r['err'])
        if 'cols' in r and r['cols']:
            self.column_names = tuple(r['cols'])
            self.description = [(n, 253, None, None, None, None, 1, 0) for n in r['cols']]
            rows = [tuple(_val(v) for v in row) for row in r['rows']]
            self._rows = [dict(zip(self.column_names, row)) for row in rows] if self._dict else rows
            self._pos = 0; self.rowcount = -1
        else:
            self._rows = []; self.description = None; self.column_names = ()
            self.rowcount = r.get('affected', 0); self.lastrowid = r.get('insertId') or None
    def executemany(self, operation, seq_params):
        total = 0
        for p in seq_params:
            self.execute(operation, p); total += max(self.rowcount, 0)
        self.rowcount = total
    def fetchone(self):
        if self._pos >= len(self._rows): return None
        r = self._rows[self._pos]; self._pos += 1
        if self.rowcount == -1 or self.rowcount is None: self.rowcount = self._pos
        else: self.rowcount = self._pos
        return r
    def fetchall(self):
        r = self._rows[self._pos:]; self._pos = len(self._rows); self.rowcount = len(self._rows); return r
    def fetchmany(self, size=1):
        r = self._rows[self._pos:self._pos + size]; self._pos += len(r); self.rowcount = self._pos; return r
    def __iter__(self):
        while True:
            r = self.fetchone()
            if r is None: return
            yield r
    def close(self): self._closed = True; return True
    def __enter__(self): return self
    def __exit__(self, *a): self.close()

class MySQLConnection:
    def __init__(self, **kw):
        r = _call({'op': 'connect', 'host': kw.get('host', '127.0.0.1'), 'user': kw.get('user', ''), 'password': kw.get('password', kw.get('passwd', '')), 'database': kw.get('database', kw.get('db'))})
        if 'err' in r: _raise(r['err'])
        self._id = r['id']; self.database = kw.get('database'); self._open = True; self.autocommit = bool(kw.get('autocommit', False))
        _call({'op': 'autocommit', 'id': self._id, 'v': self.autocommit})
    def cursor(self, dictionary=False, buffered=False, prepared=False):
        if not self._open: raise OperationalError(msg='MySQL Connection not available.')
        return MySQLCursor(self, dictionary=dictionary)
    def commit(self): _call({'op': 'commit', 'id': self._id})
    def rollback(self): _call({'op': 'rollback', 'id': self._id})
    def close(self):
        if self._open: _call({'op': 'close', 'id': self._id})
        self._open = False
    disconnect = close
    def is_connected(self): return self._open
    def __setattr__(self, k, v):
        object.__setattr__(self, k, v)
        if k == 'autocommit' and getattr(self, '_id', None) is not None: _call({'op': 'autocommit', 'id': self._id, 'v': bool(v)})
    def __enter__(self): return self
    def __exit__(self, *a): self.close()

def connect(**kw): return MySQLConnection(**kw)
`;
// most: jedno żądanie JSON -> odpowiedź JSON (wspólne dla Pyodide i python3)
function bridge(srv) {
  const conns = {}; let next = 1;
  const enc = v => (v === null || v === undefined ? null : v instanceof K.Dec ? { t: 'd', v: v.toString() } : typeof v === 'number' ? (Number.isInteger(v) ? v : { t: 'f', v: String(v) }) : v);
  const typed = (v, col) => {
    if (v === null || v === undefined) return null;
    if (v instanceof K.Dec) return { t: 'd', v: v.toString() };
    if (typeof v === 'number') return Number.isInteger(v) ? v : { t: 'f', v: K.fmtNum(v) };
    if (col && col.type && col.type.base === 'DATE') return { t: 'D', v };
    if (col && col.type && /DATETIME|TIMESTAMP/.test(col.type.base)) return { t: 'T', v: v.replace(' ', 'T') };
    if (col && col.type && col.type.base === 'TIME') return { t: 'tm', v };
    if (/^\d{4}-\d{2}-\d{2}$/.test(v) && col && col.date) return { t: 'D', v };
    return v;
  };
  return function handle(json) {
    const q = JSON.parse(json);
    try {
      if (q.op === 'connect') {
        let host = String(q.host || 'localhost'); if (host === '127.0.0.1') host = 'localhost';
        if (host !== 'localhost') return JSON.stringify({ err: { code: 2003, state: 'HY000', msg: `Can't connect to MySQL server on '${q.host}:3306' (10061)` } });
        const sess = srv.session({ user: q.user || 'root', host: 'localhost', pass: q.password || '', db: q.database || undefined });
        const id = next++; conns[id] = { sess, auto: false, inTx: false }; return JSON.stringify({ id });
      }
      const c = conns[q.id]; if (!c) return JSON.stringify({ err: { code: 2006, state: 'HY000', msg: 'MySQL server has gone away' } });
      switch (q.op) {
        case 'autocommit': c.auto = !!q.v; if (c.auto && c.inTx) { c.sess.query('COMMIT'); c.inTx = false; } return '{}';
        case 'commit': if (c.inTx) { c.sess.query('COMMIT'); c.inTx = false; } return '{}';
        case 'rollback': if (c.inTx) { c.sess.query('ROLLBACK'); c.inTx = false; } return '{}';
        case 'close': if (c.inTx) { c.sess.query('ROLLBACK'); c.inTx = false; } delete conns[q.id]; return '{}';
        case 'exec': {
          const st = K.parse(q.sql);
          const dml = /^(insert|update|delete)$/.test(st.k) || (st.k === 'select' && false);
          if (dml && !c.auto && !c.inTx) { c.sess.query('START TRANSACTION'); c.inTx = true; }
          if (/^(createtable|droptable|alter|createdb|dropdb|truncate|renametable|createuser|grant|revoke)$/.test(st.k) && c.inTx) { c.sess.query('COMMIT'); c.inTx = false; } // DDL zatwierdza transakcję
          const r = c.sess.query(st);
          if (r.cols && r.cols.length) {
            // typy kolumn do konwersji dat
            const colDefs = r.cols.map(col => findCol(c.sess, col));
            return JSON.stringify({ cols: r.cols.map(x => x.name), rows: r.rows.map(row => row.map((v, i) => typed(v, colDefs[i]))) });
          }
          return JSON.stringify({ affected: r.affected || 0, insertId: r.insertId || c.sess.lastId || 0 });
        }
      }
      return '{}';
    } catch (e) {
      if (e instanceof K.SqlError) return JSON.stringify({ err: { code: e.code, state: e.state, msg: e.message } });
      return JSON.stringify({ err: { code: 2013, state: 'HY000', msg: String(e && e.message || e) } });
    }
  };
  void enc;
}
function findCol(sess, col) {
  // szukamy definicji kolumny po nazwie tabeli i kolumny, żeby rozpoznać DATE/DATETIME
  try {
    const d = sess.db ? sess.srv.db(sess.db) : null; if (!d) return null;
    const first = col.table ? [d.tables[String(col.table).toLowerCase()]].filter(Boolean) : [];
    for (const t of first.concat(Object.values(d.tables))) { if (!t || !t.cols) continue; const i = K.ci(t, col.name); if (i >= 0 && t.cols[i].type) return t.cols[i]; }
  } catch (e) { }
  return null;
}
G.KPY = { SHIM, bridge };
})(typeof window !== 'undefined' ? window : globalThis);
