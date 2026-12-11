/* ===== KapiSQL – struktura bazy (DDL), SHOW, użytkownicy i uprawnienia, zrzut bazy ===== */
(function (K) {
'use strict';
const E = (code, state, msg) => new K.SqlError(code, state, msg);
const lc = s => String(s).toLowerCase();
const { ev, str, num, Dec } = K;
const SYS_DBS = ['information_schema', 'mysql', 'performance_schema', 'phpmyadmin', 'test'];
const q = n => '`' + n + '`';
const ok = (affected = 0, extra) => Object.assign({ ok: true, affected }, extra || {});
const rows = (names, data) => ({ cols: names.map(n => ({ name: n })), rows: data });

/* ---------- definicja kolumny ---------- */
function literalDefault(sess, c, d, t) {
  if (!c.hasDef) return;
  const e = c.def;
  if (e.k === 'lit' && e.v === null) { if (c.notNull) throw E(1067, '42000', `Invalid default value for '${c.name}'`); c.def = null; return; }
  if (e.k === 'fn' && /^(NOW|CURRENT_TIMESTAMP|LOCALTIMESTAMP|CURDATE|CURTIME|UUID)$/.test(e.n)) {
    if (!/DATETIME|TIMESTAMP|DATE|TIME|CHAR/.test(c.type.base)) throw E(1067, '42000', `Invalid default value for '${c.name}'`);
    c.defExpr = e; c.def = e.n === 'CURDATE' ? 'curdate()' : e.n === 'CURTIME' ? 'curtime()' : e.n === 'UUID' ? 'uuid()' : 'current_timestamp()'; return;
  }
  let v;
  try { v = ev(e, { sess }); } catch (x) { throw E(1067, '42000', `Invalid default value for '${c.name}'`); }
  try { c.def = K.coerce(sess, d || { name: '?' }, t || { name: '?' }, c, v, 1); } catch (x) { throw E(1067, '42000', `Invalid default value for '${c.name}'`); }
}
function mkCol(sess, cd, d, t) {
  const c = { name: cd.name, type: cd.type };
  if (cd.notNull) c.notNull = true;
  if (cd.ai) { c.ai = true; if (!K.isIntType(cd.type) && !/FLOAT|DOUBLE/.test(cd.type.base)) throw E(1063, '42000', `Incorrect column specifier for column '${cd.name}'`); }
  if (cd.comment) c.comment = cd.comment;
  if (cd.onUpdate) c.onUpdate = true;
  if (cd.type.base === 'TIMESTAMP' && !cd.nullExplicit) c.notNull = true;
  if (cd.hasDef) { c.hasDef = true; c.def = cd.def; literalDefault(sess, c, d, t); delete c.hasDef; }
  if (c.def === undefined && cd.hasDef === undefined) delete c.def;
  if (/TEXT|BLOB|JSON/.test(cd.type.base) && cd.hasDef && c.def !== null) throw E(1101, '42000', `BLOB, TEXT, GEOMETRY or JSON column '${cd.name}' can't have a default value`);
  return c;
}
function validateTable(sess, d, t) {
  const seen = new Set();
  for (const c of t.cols) { if (seen.has(lc(c.name))) throw E(1060, '42S21', `Duplicate column name '${c.name}'`); seen.add(lc(c.name)); }
  if (!t.cols.length) throw E(1113, '42000', 'A table must have at least 1 column');
  const keyCols = new Set([...(t.pk || []), ...(t.uniques || []).flatMap(u => [u.cols[0]]), ...(t.indexes || []).map(i => i.cols[0]), ...(t.fks || []).map(f => f.cols[0])].map(lc));
  const ai = t.cols.filter(c => c.ai);
  if (ai.length > 1 || (ai.length && !keyCols.has(lc(ai[0].name)))) throw E(1075, '42000', 'Incorrect table definition; there can be only one auto column and it must be defined as a key');
  const allKeys = [t.pk || [], ...(t.uniques || []).map(u => u.cols), ...(t.indexes || []).map(i => i.cols), ...(t.fks || []).map(f => f.cols)];
  for (const k of allKeys) for (const c of k) { const i = K.ci(t, c); if (i < 0) throw E(1072, '42000', `Key column '${c}' doesn't exist in table`); if (/TEXT|BLOB/.test(t.cols[i].type.base) && k === t.pk) throw E(1170, '42000', `BLOB/TEXT column '${t.cols[i].name}' used in key specification without a key length`); }
  for (const c of t.pk || []) t.cols[K.ci(t, c)].notNull = true;
}
function addFk(sess, d, t, fk, cname, n) {
  const pdb = fk.db ? sess.srv.db(fk.db) : d;
  const p = pdb && (lc(fk.table) === lc(t.name) && pdb === d ? t : pdb.tables[lc(fk.table)]);
  const name = cname || `${t.name}_ibfk_${n}`;
  const fail = () => E(1005, 'HY000', `Can't create table \`${d.name}\`.\`${t.name}\` (errno: 150 "Foreign key constraint is incorrectly formed")`);
  if (!p) throw fail();
  const refCols = fk.cols && fk.cols.length ? fk.cols : (p.pk || []);
  if (refCols.length !== fk.childCols.length) throw E(1239, '42000', `Incorrect foreign key definition for '${name}': Key reference and table reference don't match`);
  refCols.forEach((rc, i) => {
    const pc = p.cols[K.ci(p, rc)], cc = t.cols[K.ci(t, fk.childCols[i])];
    if (!pc || !cc) throw fail();
    const intLike = ty => K.isIntType(ty);
    if (intLike(pc.type) !== intLike(cc.type) || (intLike(pc.type) && (pc.type.base !== cc.type.base || !!pc.type.unsigned !== !!cc.type.unsigned))) throw fail();
    if (K.isStrType(pc.type) !== K.isStrType(cc.type)) throw fail();
    if (pc.type.base === 'DECIMAL' && (cc.type.base !== 'DECIMAL' || pc.type.len !== cc.type.len || pc.type.scale !== cc.type.scale)) throw fail();
    if (K.isDateType(pc.type) !== K.isDateType(cc.type)) throw fail();
  });
  // kolumna(y) rodzica muszą być indeksowane (zwykle klucz główny / UNIQUE)
  const lead = lc(refCols[0]);
  const indexed = (p.pk && lc(p.pk[0]) === lead) || (p.uniques || []).some(u => lc(u.cols[0]) === lead) || (p.indexes || []).some(i => lc(i.cols[0]) === lead);
  if (!indexed) throw fail();
  if ((fk.onDel === 'SET NULL' || fk.onUpd === 'SET NULL') && fk.childCols.some(c => t.cols[K.ci(t, c)].notNull)) throw fail();
  if ((t.fks || []).some(f => lc(f.name) === lc(name))) throw E(1826, 'HY000', `Duplicate foreign key constraint name '${name}'`);
  const f = { name, cols: fk.childCols.map(c => t.cols[K.ci(t, c)].name), refTable: p.name, refCols: refCols.map(c => p.cols[K.ci(p, c)].name), onDel: fk.onDel || 'RESTRICT', onUpd: fk.onUpd || 'RESTRICT' };
  if (pdb !== d) f.refDb = pdb.name;
  (t.fks = t.fks || []).push(f);
  // indeks na kolumnie klucza obcego (InnoDB tworzy go sam)
  const has = (t.pk && lc(t.pk[0]) === lc(f.cols[0])) || (t.uniques || []).some(u => lc(u.cols[0]) === lc(f.cols[0])) || (t.indexes || []).some(i => lc(i.cols[0]) === lc(f.cols[0]));
  if (!has) (t.indexes = t.indexes || []).push({ name: cname || f.cols[0], cols: f.cols.slice(), auto: true });
  return f;
}
function nextFkNo(t) { let n = 1; while ((t.fks || []).some(f => f.name === `${t.name}_ibfk_${n}`)) n++; return n; }
function uniqName(t, base) { let n = base, k = 2; const used = new Set([...(t.uniques || []), ...(t.indexes || [])].map(i => lc(i.name))); while (used.has(lc(n))) n = base + '_' + k++; return n; }
function applyCons(sess, d, t, c) {
  switch (c.k) {
    case 'pk': if (t.pk && t.pk.length) throw E(1068, '42000', 'Multiple primary key defined'); t.pk = c.cols.map(x => { const i = K.ci(t, x); if (i < 0) throw E(1072, '42000', `Key column '${x}' doesn't exist in table`); return t.cols[i].name; }); break;
    case 'unique': { const cols = c.cols.map(x => { const i = K.ci(t, x); if (i < 0) throw E(1072, '42000', `Key column '${x}' doesn't exist in table`); return t.cols[i].name; }); (t.uniques = t.uniques || []).push({ name: c.name || uniqName(t, cols[0]), cols }); break; }
    case 'index': { const cols = c.cols.map(x => { const i = K.ci(t, x); if (i < 0) throw E(1072, '42000', `Key column '${x}' doesn't exist in table`); return t.cols[i].name; }); if (c.name && [...(t.indexes || []), ...(t.uniques || [])].some(i => lc(i.name) === lc(c.name))) throw E(1061, '42000', `Duplicate key name '${c.name}'`); (t.indexes = t.indexes || []).push({ name: c.name || uniqName(t, cols[0]), cols }); break; }
    case 'fk': { c.cols.forEach(x => { if (K.ci(t, x) < 0) throw E(1072, '42000', `Key column '${x}' doesn't exist in table`); }); addFk(sess, d, t, Object.assign({ childCols: c.cols }, c.ref, { table: c.ref.table, cols: c.ref.cols }), c.name, nextFkNo(t)); break; }
    case 'check': { let nm = c.name; if (!nm) { let n = 1; while ((t.checks || []).some(x => x.name === 'CONSTRAINT_' + n)) n++; nm = 'CONSTRAINT_' + n; } (t.checks = t.checks || []).push({ name: nm, col: c.col, e: c.e, src: exprSrc(c.e) }); break; }
  }
}
function exprSrc(e) { return e.src || K.exprToSql(e); }

function createTable(sess, s) {
  const d = s.db ? sess.dbOf(s.db) : sess.curDb();
  K.needDbPriv(sess, 'CREATE', d.name);
  if (d.tables[lc(s.t)]) { if (s.ine) { sess.warn(1050, `Table '${lc(s.t)}' already exists`, 'Note'); return ok(); } throw E(1050, '42S01', `Table '${lc(s.t)}' already exists`); }
  if (s.t.length > 64) throw E(1059, '42000', `Identifier name '${s.t}' is too long`);
  const t = { name: lc(s.t), cols: [], pk: [], uniques: [], indexes: [], fks: [], checks: [], rows: [], ai: 1, engine: (s.opts.engine || 'InnoDB'), charset: s.opts.charset || 'utf8mb4', collate: s.opts.collate || null, comment: s.opts.comment };
  if (/^myisam$/i.test(t.engine)) t.engine = 'MyISAM'; else if (/^innodb$/i.test(t.engine)) t.engine = 'InnoDB'; else if (/^memory$/i.test(t.engine)) t.engine = 'MEMORY'; else if (/^aria$/i.test(t.engine)) t.engine = 'Aria'; else throw E(1286, '42000', `Unknown storage engine '${t.engine}'`);
  if (s.opts.ai) t.ai = s.opts.ai;
  for (const cd of s.cols) {
    const c = mkCol(sess, cd, d, t); t.cols.push(c);
  }
  // ograniczenia przy kolumnach i na końcu
  for (const cd of s.cols) {
    if (cd.pk) applyCons(sess, d, t, { k: 'pk', cols: [cd.name] });
    if (cd.unique) applyCons(sess, d, t, { k: 'unique', cols: [cd.name] });
    if (cd.check) applyCons(sess, d, t, { k: 'check', e: cd.check, name: cd.name, col: cd.name });
  }
  for (const c of s.cons) if (c.k !== 'fk') applyCons(sess, d, t, c);
  let ctas = null;
  if (s.asSelect) { // CREATE TABLE … AS SELECT: kolumny wyniku (typy kolumn źródłowych, bez kluczy i AUTO_INCREMENT)
    ctas = K.runSelect(sess, s.asSelect, null);
    const srcT = []; (function walk(o) { if (!o || typeof o !== 'object') return; if (o.k === 'table' && o.name) { const sd = sess.srv.dbs[lc(o.db || sess.db || '')]; const st = sd && sd.tables[lc(o.name)]; if (st) srcT.push(st); } for (const v of Object.values(o)) walk(v); })(s.asSelect);
    ctas.cols.forEach((rc, i) => {
      if (K.ci(t, rc.name) >= 0) return;
      let sc = null; for (const st of srcT) { const j = K.ci(st, rc.name); if (j >= 0) { sc = st.cols[j]; break; } }
      t.cols.push(sc ? { name: rc.name, type: sc.type, notNull: sc.notNull, def: sc.ai ? (sc.notNull ? 0 : undefined) : sc.def, defExpr: sc.defExpr } : { name: rc.name, type: guessType(ctas.rows.map(x => x[i])) });
    });
  }
  validateTable(sess, d, t);
  d.tables[t.name] = t; // klucz obcy może wskazywać na tę samą tabelę
  try {
    for (const c of s.cons) if (c.k === 'fk') { if (t.engine !== 'InnoDB') continue; applyCons(sess, d, t, c); }
    for (const cd of s.cols) if (cd.ref && t.engine === 'InnoDB') { /* REFERENCES przy kolumnie: InnoDB je ignoruje */ }
    if (s.asSelect) {
      const r = ctas;
      for (const row of r.rows) { const vals = t.cols.map(c => { const j = r.cols.findIndex(rc => lc(rc.name) === lc(c.name)); return j >= 0 ? row[j] : undefined; }); t.rows.push(t.cols.map((c, i) => (vals[i] === undefined ? K.defaultFor(sess, d, t, c) : K.coerce(sess, d, t, c, vals[i], 1)))); }
      if (r.rows.length) return ok(r.rows.length, { info: `Records: ${r.rows.length}  Duplicates: 0  Warnings: 0` });
    }
  } catch (e) { delete d.tables[t.name]; throw e; }
  return ok();
}
function guessType(vals) {
  const v = vals.find(x => x !== null && x !== undefined);
  if (v === undefined) return K.normType({ base: 'VARCHAR', len: 255 });
  if (v instanceof Dec) return K.normType({ base: 'DECIMAL', len: 15, scale: v.s });
  if (typeof v === 'number') return Number.isInteger(v) ? K.normType({ base: Math.abs(v) > 2147483647 ? 'BIGINT' : 'INT' }) : K.normType({ base: 'DOUBLE' });
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return K.normType({ base: 'DATE' });
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(v)) return K.normType({ base: 'DATETIME' });
  return K.normType({ base: 'VARCHAR', len: Math.max(1, ...vals.filter(x => x !== null).map(x => String(x).length)) });
}

function alterTable(sess, s) {
  const d = s.db ? sess.dbOf(s.db) : sess.curDb(); const t0 = d.tables[lc(s.t)];
  if (!t0) throw E(1146, '42S02', `Table '${d.name}.${lc(s.t)}' doesn't exist`);
  K.needTablePriv(sess, 'ALTER', d, t0);
  return K.atomic(sess, () => {
    const t = d.tables[lc(s.t)];
    for (const op of s.ops) {
      switch (op.op) {
        case 'addcol': {
          if (K.ci(t, op.c.name) >= 0) { if (op.ine) { sess.warn(1060, `Duplicate column name '${op.c.name}'`, 'Note'); break; } throw E(1060, '42S21', `Duplicate column name '${op.c.name}'`); }
          const c = mkCol(sess, op.c, d, t);
          let at = t.cols.length; if (op.first) at = 0; else if (op.after) { const i = K.ci(t, op.after); if (i < 0) throw E(1054, '42S22', `Unknown column '${op.after}' in '${t.name}'`); at = i + 1; }
          t.cols.splice(at, 0, c);
          const fill = c.def !== undefined ? (c.defExpr ? ev(c.defExpr, { sess }) : c.def) : (c.notNull ? K.IMPLICIT(c.type) : null);
          t.rows.forEach(r => r.splice(at, 0, c.ai ? null : fill));
          if (op.c.pk) applyCons(sess, d, t, { k: 'pk', cols: [c.name] });
          if (op.c.unique) applyCons(sess, d, t, { k: 'unique', cols: [c.name] });
          if (c.ai) { let n = 1; t.rows.forEach(r => { r[at] = n++; }); t.ai = n; }
          if (op.c.check) applyCons(sess, d, t, { k: 'check', e: op.c.check, name: op.c.name, col: op.c.name });
          break;
        }
        case 'dropcol': {
          const i = K.ci(t, op.name); if (i < 0) { if (op.ie) { sess.warn(1091, `Can't DROP COLUMN \`${op.name}\`; check that it exists`, 'Note'); break; } throw E(1091, '42000', `Can't DROP COLUMN \`${op.name}\`; check that it exists`); }
          const n = lc(t.cols[i].name);
          const fk = (t.fks || []).find(f => f.cols.some(c => lc(c) === n)); if (fk) throw E(1828, 'HY000', `Cannot drop column '${t.cols[i].name}': needed in a foreign key constraint '${fk.name}'`);
          for (const ch of K.childrenOf(sess, d, t)) if (ch.f.refCols.some(c => lc(c) === n)) throw E(1829, 'HY000', `Cannot drop column '${t.cols[i].name}': needed in a foreign key constraint '${ch.f.name}' of table '${ch.t.name}'`);
          if (t.cols.length === 1) throw E(1090, '42000', "You can't delete all columns with ALTER TABLE; use DROP TABLE instead");
          t.cols.splice(i, 1); t.rows.forEach(r => r.splice(i, 1));
          const strip = l => l.filter(c => lc(c) !== n);
          t.pk = strip(t.pk || []); t.uniques = (t.uniques || []).map(u => Object.assign(u, { cols: strip(u.cols) })).filter(u => u.cols.length); t.indexes = (t.indexes || []).map(u => Object.assign(u, { cols: strip(u.cols) })).filter(u => u.cols.length);
          break;
        }
        case 'modify': {
          const i = K.ci(t, op.name); if (i < 0) throw E(1054, '42S22', `Unknown column '${op.name}' in '${t.name}'`);
          const old = t.cols[i]; const c = mkCol(sess, op.c, d, t);
          if (lc(c.name) !== lc(old.name) && K.ci(t, c.name) >= 0) throw E(1060, '42S21', `Duplicate column name '${c.name}'`);
          if ((t.pk || []).some(p => lc(p) === lc(old.name))) c.notNull = true;
          t.rows.forEach((r, k) => {
            let v = r[i];
            if (v === null && c.notNull) { if (c.ai) return; throw E(1265, '01000', `Data truncated for column '${c.name}' at row ${k + 1}`); }
            try { r[i] = K.coerce(sess, d, t, c, v, k + 1); } catch (e) { if (e.code === 1406 || e.code === 1366 || e.code === 1264 || e.code === 1292) throw E(e.code === 1406 ? 1265 : e.code, e.state, e.code === 1406 ? `Data truncated for column '${c.name}' at row ${k + 1}` : e.message); throw e; }
          });
          // zmiana nazwy w kluczach
          if (lc(c.name) !== lc(old.name)) {
            const ren = l => l.map(x => (lc(x) === lc(old.name) ? c.name : x));
            t.pk = ren(t.pk || []); (t.uniques || []).forEach(u => { u.cols = ren(u.cols); }); (t.indexes || []).forEach(u => { u.cols = ren(u.cols); }); (t.fks || []).forEach(f => { f.cols = ren(f.cols); });
            for (const ch of K.childrenOf(sess, d, t)) ch.f.refCols = ren(ch.f.refCols);
          }
          // typ zgodny z kluczami obcymi
          for (const f of t.fks || []) if (f.cols.some(x => lc(x) === lc(c.name))) { const p = d.tables[lc(f.refTable)]; const pc = p && p.cols[K.ci(p, f.refCols[f.cols.findIndex(x => lc(x) === lc(c.name))])]; if (pc && (pc.type.base !== c.type.base || !!pc.type.unsigned !== !!c.type.unsigned) && K.isIntType(pc.type)) throw E(1832, 'HY000', `Cannot change column '${c.name}': used in a foreign key constraint '${f.name}'`); }
          for (const ch of K.childrenOf(sess, d, t)) { const j = ch.f.refCols.findIndex(x => lc(x) === lc(c.name)); if (j >= 0) { const cc = ch.t.cols[K.ci(ch.t, ch.f.cols[j])]; if (K.isIntType(cc.type) && (cc.type.base !== c.type.base || !!cc.type.unsigned !== !!c.type.unsigned)) throw E(1833, 'HY000', `Cannot change column '${c.name}': used in a foreign key constraint '${ch.f.name}' of table '${ch.d.name}.${ch.t.name}'`); } }
          t.cols[i] = c;
          if (op.first || op.after) { t.cols.splice(i, 1); t.rows.forEach(r => { r.__m = r.splice(i, 1)[0]; }); let at = 0; if (op.after) { const j = K.ci(t, op.after); if (j < 0) throw E(1054, '42S22', `Unknown column '${op.after}' in '${t.name}'`); at = j + 1; } t.cols.splice(at, 0, c); t.rows.forEach(r => { r.splice(at, 0, r.__m); delete r.__m; }); }
          if (op.c.pk) applyCons(sess, d, t, { k: 'pk', cols: [c.name] });
          if (op.c.unique) applyCons(sess, d, t, { k: 'unique', cols: [c.name] });
          if (c.ai) { const aiOk = (t.pk || []).concat((t.uniques || []).map(u => u.cols[0]), (t.indexes || []).map(x => x.cols[0])).some(x => lc(x) === lc(c.name)); if (!aiOk) throw E(1075, '42000', 'Incorrect table definition; there can be only one auto column and it must be defined as a key'); const mx = Math.max(0, ...t.rows.map(r => num(r[K.ci(t, c.name)]) || 0)); t.ai = Math.max(t.ai || 1, mx + 1); }
          break;
        }
        case 'renamecol': { const i = K.ci(t, op.a); if (i < 0) throw E(1054, '42S22', `Unknown column '${op.a}' in '${t.name}'`); if (K.ci(t, op.b) >= 0) throw E(1060, '42S21', `Duplicate column name '${op.b}'`); const c = Object.assign({}, t.cols[i], { name: op.b }); t.cols[i] = c; const ren = l => l.map(x => (lc(x) === lc(op.a) ? op.b : x)); t.pk = ren(t.pk || []); (t.uniques || []).forEach(u => { u.cols = ren(u.cols); }); (t.indexes || []).forEach(u => { u.cols = ren(u.cols); }); (t.fks || []).forEach(f => { f.cols = ren(f.cols); }); for (const ch of K.childrenOf(sess, d, t)) ch.f.refCols = ren(ch.f.refCols); break; }
        case 'rename': { const nd = op.to.db ? sess.dbOf(op.to.db) : d; const nn = lc(op.to.name); if (nd.tables[nn] && nd.tables[nn] !== t) throw E(1050, '42S01', `Table '${nn}' already exists`); delete d.tables[lc(t.name)]; for (const ch of K.childrenOf(sess, d, t)) ch.f.refTable = nn; t.name = nn; nd.tables[nn] = t; break; }
        case 'addcons': {
          const c = op.c;
          if (c.k === 'pk') { applyCons(sess, d, t, c); const clash = K.checkUniqueRows(t); if (clash) throw E(1062, '23000', `Duplicate entry '${clash}' for key 'PRIMARY'`); for (const x of t.pk) { const i = K.ci(t, x); t.cols[i].notNull = true; if (t.rows.some(r => r[i] === null)) throw E(1138, '22004', 'Invalid use of NULL value'); } break; }
          if (c.k === 'unique') { applyCons(sess, d, t, c); const clash = K.checkUniqueRows(t); if (clash) throw E(1062, '23000', `Duplicate entry '${clash}' for key '${t.uniques[t.uniques.length - 1].name}'`); break; }
          if (c.k === 'fk') {
            applyCons(sess, d, t, c); const f = t.fks[t.fks.length - 1];
            const p = d.tables[lc(f.refTable)];
            for (const r of t.rows) { const vals = f.cols.map(x => r[K.ci(t, x)]); if (vals.some(v => v === null)) continue; if (!p.rows.some(pr => f.refCols.every((x, i) => K.cmp(pr[K.ci(p, x)], vals[i]) === 0))) throw E(1452, '23000', `Cannot add or update a child row: a foreign key constraint fails (\`${d.name}\`.\`#sql-1f38_8\`, CONSTRAINT \`${f.name}\` FOREIGN KEY (${f.cols.map(q).join(', ')}) REFERENCES \`${f.refTable}\` (${f.refCols.map(q).join(', ')}))`); }
            break;
          }
          if (c.k === 'check') { applyCons(sess, d, t, c); const ck = t.checks[t.checks.length - 1]; t.rows.forEach(r => { const env = { frames: [{ alias: t.name, cols: t.cols.map(x => x.name), lc: t.cols.map(x => lc(x.name)), vals: r }] }; if (K.truthy(ev(ck.e, { sess, env })) === false) throw E(4025, '23000', `CONSTRAINT \`${ck.name}\` failed for \`${d.name}\`.\`${t.name}\``); }); break; }
          applyCons(sess, d, t, c); break;
        }
        case 'droppk': if (!t.pk || !t.pk.length) throw E(1091, '42000', "Can't DROP INDEX `PRIMARY`; check that it exists"); if (t.cols.some(c => c.ai && t.pk.some(p => lc(p) === lc(c.name)))) throw E(1075, '42000', 'Incorrect table definition; there can be only one auto column and it must be defined as a key'); if (K.childrenOf(sess, d, t).length) throw E(1025, 'HY000', `Error on rename of '.\\${d.name}\\#sql-1f38_8' to '.\\${d.name}\\${t.name}' (errno: 150 "Foreign key constraint is incorrectly formed")`); t.pk = []; break;
        case 'dropfk': { const i = (t.fks || []).findIndex(f => lc(f.name) === lc(op.name)); if (i < 0) { if (op.ie) break; throw E(1091, '42000', `Can't DROP FOREIGN KEY \`${op.name}\`; check that it exists`); } t.fks.splice(i, 1); break; }
        case 'dropindex': {
          if (lc(op.name) === 'primary') { s.ops.push({ op: 'droppk' }); break; }
          let i = (t.indexes || []).findIndex(x => lc(x.name) === lc(op.name));
          if (i >= 0) { const ix = t.indexes[i]; if ((t.fks || []).some(f => lc(f.cols[0]) === lc(ix.cols[0])) && !(t.pk && lc(t.pk[0]) === lc(ix.cols[0])) && !(t.uniques || []).some(u => lc(u.cols[0]) === lc(ix.cols[0]))) throw E(1553, 'HY000', `Cannot drop index '${ix.name}': needed in a foreign key constraint`); t.indexes.splice(i, 1); break; }
          i = (t.uniques || []).findIndex(x => lc(x.name) === lc(op.name)); if (i >= 0) { t.uniques.splice(i, 1); break; }
          if (op.ie) break; throw E(1091, '42000', `Can't DROP INDEX \`${op.name}\`; check that it exists`);
        }
        case 'dropcons': { let i = (t.checks || []).findIndex(c => lc(c.name) === lc(op.name)); if (i >= 0) { t.checks.splice(i, 1); break; } i = (t.fks || []).findIndex(f => lc(f.name) === lc(op.name)); if (i >= 0) { t.fks.splice(i, 1); break; } i = (t.uniques || []).findIndex(f => lc(f.name) === lc(op.name)); if (i >= 0) { t.uniques.splice(i, 1); break; } if (op.ie) break; throw E(1091, '42000', `Can't DROP CONSTRAINT \`${op.name}\`; check that it exists`); }
        case 'renameindex': { const ix = [...(t.indexes || []), ...(t.uniques || [])].find(x => lc(x.name) === lc(op.a)); if (!ix) throw E(1176, '42000', `Key '${op.a}' doesn't exist in table '${t.name}'`); ix.name = op.b; break; }
        case 'setdef': { const i = K.ci(t, op.name); if (i < 0) throw E(1054, '42S22', `Unknown column '${op.name}' in '${t.name}'`); const c = t.cols[i]; const tmp = { name: c.name, type: c.type, notNull: c.notNull, hasDef: true, def: op.e }; literalDefault(sess, tmp, d, t); c.def = tmp.def; if (tmp.defExpr) c.defExpr = tmp.defExpr; break; }
        case 'dropdef': { const i = K.ci(t, op.name); if (i < 0) throw E(1054, '42S22', `Unknown column '${op.name}' in '${t.name}'`); delete t.cols[i].def; delete t.cols[i].defExpr; break; }
        case 'opts': { if (op.o.engine) t.engine = /^myisam$/i.test(op.o.engine) ? 'MyISAM' : 'InnoDB'; if (op.o.ai) t.ai = Math.max(op.o.ai, 1 + Math.max(0, ...t.rows.map(r => num(r[t.cols.findIndex(c => c.ai)]) || 0))); if (op.o.comment !== undefined) t.comment = op.o.comment; if (op.o.charset) t.charset = op.o.charset; break; }
      }
    }
    validateTable(sess, d, t);
    return ok(0, { info: `Records: ${t.rows.length}  Duplicates: 0  Warnings: 0` });
  });
}
K.checkUniqueRows = function (t) {
  const keys = [{ cols: t.pk || [] }, ...(t.uniques || [])].filter(k => k.cols.length);
  for (const k of keys) { const idx = k.cols.map(c => K.ci(t, c)); const seen = new Set(); for (const r of t.rows) { const v = idx.map(i => r[i]); if (v.some(x => x === null)) continue; const key = v.map(K.keyOf).join('|'); if (seen.has(key)) return v.map(str).join('-'); seen.add(key); } }
  return null;
};

/* ---------- uprawnienia pomocnicze ---------- */
K.needDbPriv = function (sess, priv, dbname) { if (!K.hasPriv(sess, priv, dbname)) throw E(1044, '42000', `Access denied for user '${sess.user.user}'@'${sess.user.host}' to database '${dbname}'`); };
K.needTablePriv = function (sess, priv, d, t) { if (!K.hasPriv(sess, priv, d.name, t.name)) throw E(1142, '42000', `${priv} command denied to user '${sess.user.user}'@'${sess.user.host}' for table '${t.name}'`); };
const userKey = u => lc(u.user) + '@' + lc(u.host);
const userStr = u => `'${u.user}'@'${u.host}'`;
const PRIV_OK = new Set(K.PRIV_ORDER.concat(['ALL', 'USAGE', 'GRANT OPTION', 'SHOW VIEW', 'CREATE VIEW']));
function normPriv(p) { p = p.replace(/\s+/g, ' ').toUpperCase(); if (p === 'ALL PRIVILEGES') p = 'ALL'; if (!PRIV_OK.has(p)) throw K.syntax(p); return p; }
function grantStmt(sess, s, revoke) {
  const isRoot = sess.acc.glob.has('ALL');
  if (!isRoot && !(sess.acc.grant['*.*'] || sess.acc.grant[(s.on.db || sess.db) + '.*']) && s.on.tb && s.on.tb !== '*') throw E(1142, '42000', `${revoke ? 'REVOKE' : 'GRANT'} command denied to user '${sess.user.user}'@'${sess.user.host}' for table '${lc(s.on.tb)}'`);
  if (!isRoot && !(sess.acc.grant['*.*'] || sess.acc.grant[(s.on.db || sess.db) + '.*'])) throw E(1044, '42000', `Access denied for user '${sess.user.user}'@'${sess.user.host}' to database '${s.on.db || sess.db || ''}'`);
  let db = s.on.db, tb = s.on.tb;
  if (db === null) { if (!sess.db) throw E(1046, '3D000', 'No database selected'); db = sess.srv.db(sess.db).name; }
  const level = db === '*' ? 'glob' : tb === '*' ? 'db' : 'tb';
  let tdef = null;
  if (level !== 'glob' && !revoke) { const d = sess.srv.db(db); if (level === 'tb') { if (!d) throw E(1146, '42S02', `Table '${db}.${tb}' doesn't exist`); tdef = d.tables[lc(tb)]; if (!tdef) throw E(1146, '42S02', `Table '${lc(db)}.${lc(tb)}' doesn't exist`); } }
  const privs = s.privs.map(p => ({ priv: normPriv(p.priv), cols: p.cols }));
  for (const p of privs) {
    if (level === 'db' && p.priv !== 'ALL' && p.priv !== 'USAGE' && p.priv !== 'GRANT OPTION' && !DBP.has(p.priv)) throw E(1221, 'HY000', 'Incorrect usage of DB GRANT and GLOBAL PRIVILEGES');
    if (level === 'tb' && p.priv !== 'ALL' && p.priv !== 'USAGE' && p.priv !== 'GRANT OPTION' && !TBP.has(p.priv)) throw E(1144, '42000', 'Illegal GRANT/REVOKE command; please consult the manual to see which privileges can be used');
    if (p.cols && !/^(SELECT|INSERT|UPDATE|REFERENCES)$/.test(p.priv)) throw E(1221, 'HY000', 'Incorrect usage of COLUMN GRANT and NON-COLUMN PRIVILEGES');
    if (p.cols && tdef) for (const c of p.cols) if (K.ci(tdef, c) < 0) throw E(1054, '42S22', `Unknown column '${c}' in '${tdef.name}'`);
  }
  for (const u of s.users) {
    let acc = sess.srv.users[userKey(u)];
    if (!acc && !revoke && (u.pass !== undefined || u.hash)) { sess.srv.addUser(u.user, u.host, u.pass || '', u.hash); acc = sess.srv.users[userKey(u)]; } // GRANT … IDENTIFIED BY tworzy konto
    if (!acc) { if (revoke) throw E(1141, '42000', `There is no such grant defined for user '${u.user}' on host '${u.host}'`); throw E(1133, '28000', "Can't find any matching row in the user table"); }
    if (u.pass !== undefined) acc.hash = K.passHash(u.pass);
    const dk = lc(db), tk = lc(db) + '.' + lc(tb);
    let bucket = level === 'glob' ? acc.glob : level === 'db' ? (acc.dbp[dk] = acc.dbp[dk] || new Set()) : (acc.tbp[tk] = acc.tbp[tk] || new Set());
    const gkey = level === 'glob' ? '*.*' : level === 'db' ? dk + '.*' : tk;
    let had = false;
    for (const p of privs) {
      if (p.priv === 'USAGE') continue;
      if (p.priv === 'GRANT OPTION') { if (revoke) { had = had || !!acc.grant[gkey]; delete acc.grant[gkey]; } else acc.grant[gkey] = true; continue; }
      if (p.cols) {
        const cp = acc.colp[tk] = acc.colp[tk] || {}; const set = cp[p.priv] = cp[p.priv] || new Set();
        for (const c of p.cols) { if (revoke) { had = had || set.has(lc(c)); set.delete(lc(c)); } else set.add(lc(c)); }
        if (!set.size) delete cp[p.priv];
        continue;
      }
      if (revoke) {
        if (p.priv === 'ALL') { had = had || bucket.size > 0; bucket.clear(); }
        else if (bucket.has('ALL')) { had = true; bucket.delete('ALL'); (level === 'glob' ? K.PRIV_ORDER : level === 'db' ? [...DBP] : [...TBP]).forEach(x => { if (x !== p.priv) bucket.add(x); }); }
        else { had = had || bucket.has(p.priv); bucket.delete(p.priv); }
      } else { if (p.priv === 'ALL') { bucket.clear(); bucket.add('ALL'); } else if (!bucket.has('ALL')) bucket.add(p.priv); }
    }
    if (revoke && !had) throw E(1141, '42000', `There is no such grant defined for user '${u.user}' on host '${u.host}'`);
    if (!revoke && s.grantOpt) acc.grant[gkey] = true;
  }
  return ok();
}
const DBP = new Set(['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'REFERENCES', 'INDEX', 'ALTER', 'CREATE TEMPORARY TABLES', 'LOCK TABLES', 'EXECUTE', 'CREATE VIEW', 'SHOW VIEW', 'CREATE ROUTINE', 'ALTER ROUTINE', 'EVENT', 'TRIGGER', 'DELETE HISTORY']);
const TBP = new Set(['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'CREATE', 'DROP', 'REFERENCES', 'INDEX', 'ALTER', 'CREATE VIEW', 'SHOW VIEW', 'TRIGGER', 'DELETE HISTORY']);
function sortPrivs(set, scope) { const all = [...set]; if (all.includes('ALL')) return ['ALL PRIVILEGES']; return K.PRIV_ORDER.filter(p => set.has(p)); }
function showGrants(sess, u) {
  const acc = u ? sess.srv.users[userKey(u)] : sess.acc;
  if (!acc) throw E(1141, '42000', `There is no such grant defined for user '${u.user}' on host '${u.host}'`);
  const who = `\`${acc.user}\`@\`${acc.host}\``;
  const out = [];
  const g = sortPrivs(acc.glob);
  out.push(`GRANT ${g.length ? g.join(', ') : 'USAGE'} ON *.* TO ${who}${acc.hash ? ` IDENTIFIED BY PASSWORD '${acc.hash}'` : ''}${acc.grant['*.*'] ? ' WITH GRANT OPTION' : ''}`);
  for (const [db, set] of Object.entries(acc.dbp)) { const p = sortPrivs(set); if (!p.length && !acc.grant[db + '.*']) continue; out.push(`GRANT ${p.length ? p.join(', ') : 'USAGE'} ON \`${dbName(sess, db)}\`.* TO ${who}${acc.grant[db + '.*'] ? ' WITH GRANT OPTION' : ''}`); }
  const tkeys = new Set([...Object.keys(acc.tbp), ...Object.keys(acc.colp)]);
  for (const tk of tkeys) {
    const set = acc.tbp[tk] || new Set(); const cp = acc.colp[tk] || {};
    const parts = sortPrivs(set);
    for (const pr of K.PRIV_ORDER) if (cp[pr] && cp[pr].size && !set.has(pr) && !set.has('ALL')) parts.push(`${pr} (${[...cp[pr]].map(c => colName(sess, tk, c)).map(c => '`' + c + '`').join(', ')})`);
    const ordered = K.PRIV_ORDER.map(pr => parts.find(x => x === pr || x.startsWith(pr + ' ('))).filter(Boolean);
    if (parts.includes('ALL PRIVILEGES')) ordered.unshift('ALL PRIVILEGES');
    if (!ordered.length && !acc.grant[tk]) continue;
    const [db, tb] = tk.split('.');
    out.push(`GRANT ${ordered.length ? ordered.join(', ') : 'USAGE'} ON \`${dbName(sess, db)}\`.\`${tb}\` TO ${who}${acc.grant[tk] ? ' WITH GRANT OPTION' : ''}`);
  }
  return rows([`Grants for ${acc.user}@${acc.host}`], out.map(x => [x]));
}
const dbName = (sess, l) => { const d = sess.srv.db(l); return d ? d.name : l; };
const colName = (sess, tk, c) => { const [db, tb] = tk.split('.'); const d = sess.srv.db(db); const t = d && d.tables[tb]; const i = t ? K.ci(t, c) : -1; return i >= 0 ? t.cols[i].name : c; };

/* ---------- SHOW CREATE TABLE / DESCRIBE ---------- */
function defSql(c) {
  if (c.def === undefined) return c.notNull ? '' : ' DEFAULT NULL';
  if (c.def === null) return ' DEFAULT NULL';
  if (c.defExpr) return ' DEFAULT ' + c.def;
  if (K.isNum(c.def) && K.isNumType(c.type)) return ' DEFAULT ' + str(c.def);
  return " DEFAULT '" + str(c.def).replace(/'/g, "''") + "'";
}
function colSql(c) { return `  ${q(c.name)} ${K.typeStr(c.type)}${c.notNull ? ' NOT NULL' : ''}${c.ai ? ' AUTO_INCREMENT' : defSql(c)}${c.onUpdate ? ' ON UPDATE current_timestamp()' : ''}${c.comment ? " COMMENT '" + c.comment.replace(/'/g, "''") + "'" : ''}${(c._ck || []).map(x => ' CHECK (' + x + ')').join('')}`; }
K.showCreate = function (t, dname) {
  if (t.view) return `CREATE ALGORITHM=UNDEFINED DEFINER=\`root\`@\`localhost\` SQL SECURITY DEFINER VIEW \`${t.name}\` AS ${t.viewSql}`;
  const L = t.cols.map(c => colSql(Object.assign({}, c, { _ck: (t.checks || []).filter(x => x.col && lc(x.col) === lc(c.name)).map(x => x.src) })));
  if (t.pk && t.pk.length) L.push(`  PRIMARY KEY (${t.pk.map(q).join(',')})`);
  for (const u of t.uniques || []) L.push(`  UNIQUE KEY ${q(u.name)} (${u.cols.map(q).join(',')})`);
  for (const i of t.indexes || []) L.push(`  KEY ${q(i.name)} (${i.cols.map(q).join(',')})`);
  for (const f of t.fks || []) L.push(`  CONSTRAINT ${q(f.name)} FOREIGN KEY (${f.cols.map(q).join(', ')}) REFERENCES ${f.refDb ? q(f.refDb) + '.' : ''}${q(f.refTable)} (${f.refCols.map(q).join(', ')})${f.onDel !== 'RESTRICT' ? ' ON DELETE ' + f.onDel : ''}${f.onUpd !== 'RESTRICT' ? ' ON UPDATE ' + f.onUpd : ''}`);
  for (const c of (t.checks || []).filter(x => !x.col)) L.push(`  CONSTRAINT ${q(c.name)} CHECK (${c.src})`);
  const ai = t.cols.some(c => c.ai) && t.ai > 1 ? ` AUTO_INCREMENT=${t.ai}` : '';
  return `CREATE TABLE ${q(t.name)} (\n${L.join(',\n')}\n) ENGINE=${t.engine || 'InnoDB'}${ai} DEFAULT CHARSET=${t.charset || 'utf8mb4'}${t.collate ? ' COLLATE=' + t.collate : ' COLLATE=utf8mb4_polish_ci'}${t.comment ? " COMMENT='" + t.comment.replace(/'/g, "''") + "'" : ''}`;
};
function keyOfCol(t, c) {
  const n = lc(c.name);
  if ((t.pk || []).some(x => lc(x) === n)) return 'PRI';
  if ((t.uniques || []).some(u => lc(u.cols[0]) === n)) return (t.uniques.find(u => lc(u.cols[0]) === n).cols.length === 1 && c.notNull && !(t.pk || []).length) ? 'PRI' : 'UNI';
  if ((t.indexes || []).some(u => lc(u.cols[0]) === n)) return 'MUL';
  return '';
}
K.keyOfCol = keyOfCol;
function describe(sess, s) {
  const d = s.db ? sess.dbOf(s.db) : sess.curDb(); const t = d.tables[lc(s.t)];
  if (!t) throw E(1146, '42S02', `Table '${d.name}.${lc(s.t)}' doesn't exist`);
  if (!K.hasPriv(sess, 'SELECT', d.name, t.name) && !K.canSeeDb(sess, d.name)) throw E(1142, '42000', `SELECT command denied to user '${sess.user.user}'@'${sess.user.host}' for table '${t.name}'`);
  if (t.view) { const r = K.runSelect(sess, t.view, null); return rows(['Field', 'Type', 'Null', 'Key', 'Default', 'Extra'], r.cols.map((c, i) => [c.name, guessTypeStr(r.rows.map(x => x[i])), 'YES', '', null, ''])); }
  let cols = t.cols; if (s.col) cols = cols.filter(c => K.like(c.name, s.col));
  return rows(['Field', 'Type', 'Null', 'Key', 'Default', 'Extra'], cols.map(c => [c.name, K.typeStr(c.type), c.notNull ? 'NO' : 'YES', keyOfCol(t, c), c.def === undefined || c.def === null ? (c.def === null || !c.notNull ? 'NULL' : null) : (c.defExpr ? c.def : str(c.def)), c.ai ? 'auto_increment' : c.onUpdate ? 'on update current_timestamp()' : '']));
}
const guessTypeStr = vals => K.typeStr(guessType(vals));

/* ---------- zrzut bazy (mysqldump) ---------- */
function sqlVal(v, c) { if (v === null || v === undefined) return 'NULL'; if (K.isNum(v) && (!c || K.isNumType(c.type))) return str(v); return "'" + str(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'"; }
K.sqlVal = sqlVal;
K.dump = function (srv, dbname, o = {}) {
  const d = srv.db(dbname); if (!d) throw E(1049, '42000', `Unknown database '${dbname}'`);
  const L = [`-- KapiSQL dump (zgodny z mysqldump)`, `--`, `-- Host: localhost    Database: ${d.name}`, `-- ------------------------------------------------------`, `-- Server version\t${K.VERSION}`, ''];
  if (o.db) L.push(`CREATE DATABASE IF NOT EXISTS ${q(d.name)} DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_polish_ci;`, `USE ${q(d.name)};`, '');
  // kolejność: najpierw tabele bez kluczy obcych
  const order = []; const seen = new Set();
  const visit = t => { if (seen.has(t.name)) return; seen.add(t.name); for (const f of t.fks || []) { const p = d.tables[lc(f.refTable)]; if (p && p !== t) visit(p); } order.push(t); };
  Object.values(d.tables).filter(t => !t.view).sort((a, b) => a.name.localeCompare(b.name)).forEach(visit);
  for (const t of order) {
    L.push(`--`, `-- Table structure for table ${q(t.name)}`, `--`, '', `DROP TABLE IF EXISTS ${q(t.name)};`, K.showCreate(t, d.name) + ';', '');
    if (t.rows.length) { L.push(`--`, `-- Dumping data for table ${q(t.name)}`, `--`, '', `INSERT INTO ${q(t.name)} VALUES ` + t.rows.map(r => '(' + r.map((v, i) => sqlVal(v, t.cols[i])).join(',') + ')').join(',\n') + ';', ''); }
  }
  for (const t of Object.values(d.tables).filter(x => x.view)) L.push(`DROP VIEW IF EXISTS ${q(t.name)};`, `CREATE VIEW ${q(t.name)} AS ${t.viewSql};`, '');
  L.push('-- Dump completed');
  return L.join('\n') + '\n';
};
K.exprToSql = function exprToSql(e) {
  if (!e) return '';
  if (e.src) return e.src;
  switch (e.k) {
    case 'lit': return e.v === null ? 'NULL' : typeof e.v === 'number' ? String(e.v) : "'" + String(e.v).replace(/'/g, "''") + "'";
    case 'col': return (e.t ? '`' + e.t + '`.' : '') + '`' + e.n + '`';
    case 'cmp': return `${exprToSql(e.a)} ${e.op} ${exprToSql(e.b)}`;
    case 'and': return `${exprToSql(e.a)} and ${exprToSql(e.b)}`;
    case 'or': return `${exprToSql(e.a)} or ${exprToSql(e.b)}`;
    case 'not': return `!(${exprToSql(e.a)})`;
    case 'bin': return `${exprToSql(e.a)} ${e.op} ${exprToSql(e.b)}`;
    case 'between': return `${exprToSql(e.a)}${e.neg ? ' not' : ''} between ${exprToSql(e.lo)} and ${exprToSql(e.hi)}`;
    case 'in': return `${exprToSql(e.a)}${e.neg ? ' not' : ''} in (${(e.l || []).map(exprToSql).join(',')})`;
    case 'like': return `${exprToSql(e.a)}${e.neg ? ' not' : ''} like ${exprToSql(e.b)}`;
    case 'fn': return `${e.n.toLowerCase()}(${e.args.map(exprToSql).join(',')})`;
  }
  return '?';
};

/* ---------- wykonanie instrukcji DDL / administracyjnych ---------- */
K.execDDL = function (sess, s) {
  const srv = sess.srv;
  switch (s.k) {
    case 'use': { const d = srv.db(s.db); if (!d) throw E(1049, '42000', `Unknown database '${s.db}'`); if (!K.canSeeDb(sess, d.name) && !SYS_DBS.includes(lc(d.name))) throw E(1044, '42000', `Access denied for user '${sess.user.user}'@'${sess.user.host}' to database '${s.db}'`); sess.db = lc(s.db); return ok(0, { msg: 'Database changed' }); }
    case 'createdb': {
      K.needDbPriv(sess, 'CREATE', s.db);
      if (srv.db(s.db) || SYS_DBS.includes(lc(s.db)) && lc(s.db) !== 'test') { if (s.ine) { sess.warn(1007, `Can't create database '${s.db}'; database exists`, 'Note'); return ok(0); } throw E(1007, 'HY000', `Can't create database '${s.db}'; database exists`); }
      if (!/^[\w$\u0080-￿]+$/.test(s.db)) throw E(1102, '42000', `Incorrect database name '${s.db}'`);
      srv.dbs[lc(s.db)] = { name: lc(s.db), tables: {}, charset: s.charset || 'utf8mb4', collate: s.collate || null };
      return ok(1);
    }
    case 'alterdb': return ok(1);
    case 'dropdb': {
      const d = srv.db(s.db); K.needDbPriv(sess, 'DROP', s.db);
      if (!d) { if (s.ie) { sess.warn(1008, `Can't drop database '${s.db}'; database doesn't exist`, 'Note'); return ok(0); } throw E(1008, 'HY000', `Can't drop database '${s.db}'; database doesn't exist`); }
      const n = Object.keys(d.tables).length; delete srv.dbs[lc(s.db)]; if (sess.db === lc(s.db)) sess.db = null; return ok(n);
    }
    case 'createtable': return createTable(sess, s);
    case 'createlike': {
      const d = s.db ? sess.dbOf(s.db) : sess.curDb(); if (d.tables[lc(s.t)]) { if (s.ine) return ok(); throw E(1050, '42S01', `Table '${lc(s.t)}' already exists`); }
      const src = sess.table(s.src.db, s.src.name); const t = JSON.parse(JSON.stringify(src)); t.name = lc(s.t); t.rows = []; t.ai = 1; t.fks = []; d.tables[t.name] = t; return ok();
    }
    case 'createview': {
      const d = s.db ? sess.dbOf(s.db) : sess.curDb(); if (d.tables[lc(s.t)]) throw E(1050, '42S01', `Table '${lc(s.t)}' already exists`);
      const r = K.runSelect(sess, s.q, null); const cols = s.cols || r.cols.map(c => c.name);
      d.tables[lc(s.t)] = { name: lc(s.t), view: s.q, viewSql: s.sql, viewCols: s.cols, cols: cols.map(n => ({ name: n, type: { base: 'VARCHAR', len: 255 } })), rows: [] };
      return ok();
    }
    case 'createindex': return alterTable(sess, { db: s.db, t: s.t, ops: [{ op: 'addcons', c: { k: s.unique ? 'unique' : 'index', name: s.name, cols: s.cols } }] });
    case 'droptable': {
      const d0 = sess.curDbOrNull ? null : null; void d0;
      const missing = [];
      // sprawdzenie wszystkich tabel przed usunięciem
      const list = s.l.map(nm => { const d = nm.db ? srv.db(nm.db) : (sess.db ? srv.db(sess.db) : null); if (!nm.db && !d) throw E(1046, '3D000', 'No database selected'); const t = d && d.tables[lc(nm.name)]; if (!t) missing.push(`${d ? d.name : nm.db}.${lc(nm.name)}`); return { d, t }; });
      if (missing.length && !s.ie) throw E(1051, '42S02', `Unknown table '${missing.join(',')}'`);
      for (const x of list) if (x.t) { K.needTablePriv(sess, 'DROP', x.d, x.t); const ch = K.childrenOf(sess, x.d, x.t).filter(c => !list.some(y => y.t === c.t)); if (ch.length && !(ch.length === 1 && ch[0].t === x.t)) throw E(1451, '23000', `Cannot delete or update a parent row: a foreign key constraint fails`); }
      for (const x of list) if (x.t) delete x.d.tables[lc(x.t.name)];
      if (missing.length) sess.warn(1051, `Unknown table '${missing.join(',')}'`, 'Note');
      return ok();
    }
    case 'truncate': {
      const d = s.db ? sess.dbOf(s.db) : sess.curDb(); const t = sess.table(d.name, s.t); K.needTablePriv(sess, 'DROP', d, t);
      const ch = K.childrenOf(sess, d, t).filter(c => c.t !== t);
      if (ch.length) throw E(1701, '42000', `Cannot truncate a table referenced in a foreign key constraint (\`${ch[0].d.name}\`.\`${ch[0].t.name}\`, CONSTRAINT \`${ch[0].f.name}\`)`);
      t.rows = []; t.ai = 1; return ok();
    }
    case 'renametable': {
      for (const [a, b] of s.l) { const d = a.db ? sess.dbOf(a.db) : sess.curDb(); const t = sess.table(d.name, a.name); const nd = b.db ? sess.dbOf(b.db) : d; if (nd.tables[lc(b.name)]) throw E(1050, '42S01', `Table '${lc(b.name)}' already exists`); delete d.tables[lc(t.name)]; for (const ch of K.childrenOf(sess, d, t)) ch.f.refTable = lc(b.name); t.name = lc(b.name); nd.tables[t.name] = t; }
      return ok();
    }
    case 'alter': return alterTable(sess, s);
    case 'describe': return describe(sess, s);
    case 'show': return show(sess, s);
    case 'createuser': {
      if (!sess.acc.glob.has('ALL') && !sess.acc.glob.has('CREATE USER')) throw E(1227, '42000', 'Access denied; you need (at least one of) the CREATE USER privilege(s) for this operation');
      const fail = []; for (const u of s.users) { if (srv.users[userKey(u)]) { if (s.ine) { sess.warn(1973, `Can't create user '${u.user}'@'${u.host}'; it already exists`, 'Note'); continue; } fail.push(userStr(u)); continue; } srv.addUser(u.user, u.host, u.pass || '', u.hash); }
      if (fail.length) throw E(1396, 'HY000', `Operation CREATE USER failed for ${fail.join(',')}`);
      return ok();
    }
    case 'dropuser': {
      if (!sess.acc.glob.has('ALL') && !sess.acc.glob.has('CREATE USER')) throw E(1227, '42000', 'Access denied; you need (at least one of) the CREATE USER privilege(s) for this operation');
      const fail = []; for (const u of s.users) { if (!srv.users[userKey(u)]) { if (s.ie) { sess.warn(1974, `Can't drop user '${u.user}'@'${u.host}'; it doesn't exist`, 'Note'); continue; } fail.push(userStr(u)); continue; } delete srv.users[userKey(u)]; }
      if (fail.length) throw E(1396, 'HY000', `Operation DROP USER failed for ${fail.join(',')}`);
      return ok();
    }
    case 'alteruser': { const fail = []; for (const u of s.users) { const a = srv.users[userKey(u)]; if (!a) { if (s.ie) continue; fail.push(userStr(u)); continue; } if (u.pass !== undefined) a.hash = K.passHash(u.pass); } if (fail.length) throw E(1396, 'HY000', `Operation ALTER USER failed for ${fail.join(',')}`); return ok(); }
    case 'renameuser': { for (const [a, b] of s.l) { const acc = srv.users[userKey(a)]; if (!acc || srv.users[userKey(b)]) throw E(1396, 'HY000', `Operation RENAME USER failed for ${userStr(a)}`); delete srv.users[userKey(a)]; acc.user = b.user; acc.host = b.host; srv.users[userKey(b)] = acc; } return ok(); }
    case 'setpass': { const acc = s.u ? srv.users[userKey(s.u)] : sess.acc; if (!acc) throw E(1133, '28000', "Can't find any matching row in the user table"); acc.hash = K.passHash(str(s.pass)); return ok(); }
    case 'grant': return grantStmt(sess, s, false);
    case 'revoke': return grantStmt(sess, s, true);
    case 'revokeall': { for (const u of s.users) { const acc = srv.users[userKey(u)]; if (!acc) throw E(1133, '28000', "Can't find any matching row in the user table"); acc.glob = new Set(); acc.dbp = {}; acc.tbp = {}; acc.colp = {}; acc.grant = {}; } return ok(); }
  }
  throw K.syntax(s.k);
};
function show(sess, s) {
  const srv = sess.srv;
  switch (s.what) {
    case 'databases': { let l = [...new Set(SYS_DBS.filter(x => x !== 'test' || srv.db('test')).concat(Object.values(srv.dbs).map(d => d.name)))].filter(n => K.canSeeDb(sess, n) || n === 'information_schema'); l.sort(); if (s.like) l = l.filter(n => K.like(n, s.like)); return rows(['Database'], l.map(n => [n])); }
    case 'tables': { const d = s.db ? sess.dbOf(s.db) : sess.curDb(); let l = Object.values(d.tables).map(t => t.name).filter(n => K.hasPriv(sess, 'SELECT', d.name, n) || K.canSeeDb(sess, d.name)).sort(); if (s.like) l = l.filter(n => K.like(n, s.like)); return rows([`Tables_in_${d.name}${s.like ? ' (' + s.like + ')' : ''}`], l.map(n => [n])); }
    case 'createtable': { const t = sess.table(s.db, s.t); return t.view ? rows(['View', 'Create View', 'character_set_client', 'collation_connection'], [[t.name, K.showCreate(t), 'utf8mb4', 'utf8mb4_general_ci']]) : rows(['Table', 'Create Table'], [[t.name, K.showCreate(t)]]); }
    case 'createdb': { const d = sess.dbOf(s.db); return rows(['Database', 'Create Database'], [[d.name, `CREATE DATABASE \`${d.name}\` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_polish_ci */`]]); }
    case 'index': {
      const t = sess.table(s.db, s.t); const out = [];
      const add = (name, cols, uniq) => cols.forEach((c, i) => out.push([t.name, uniq ? 0 : 1, name, i + 1, t.cols[K.ci(t, c)].name, 'A', t.rows.length, null, null, t.cols[K.ci(t, c)].notNull ? '' : 'YES', 'BTREE', '', '']));
      if (t.pk && t.pk.length) add('PRIMARY', t.pk, true); (t.uniques || []).forEach(u => add(u.name, u.cols, true)); (t.indexes || []).forEach(u => add(u.name, u.cols, false));
      return rows(['Table', 'Non_unique', 'Key_name', 'Seq_in_index', 'Column_name', 'Collation', 'Cardinality', 'Sub_part', 'Packed', 'Null', 'Index_type', 'Comment', 'Index_comment'], out);
    }
    case 'grants': return showGrants(sess, s.u);
    case 'warnings': return rows(['Level', 'Code', 'Message'], (sess.lastWarnings || []).map(w => [w.level, w.code, w.msg]));
    case 'variables': { const names = ['autocommit', 'character_set_server', 'collation_server', 'datadir', 'foreign_key_checks', 'hostname', 'lc_time_names', 'lower_case_table_names', 'max_connections', 'port', 'sql_mode', 'version', 'version_comment']; let l = names; if (s.like) l = l.filter(n => K.like(n, s.like)); return rows(['Variable_name', 'Value'], l.map(n => [n, str(sess.sysvar(n))])); }
    case 'tablestatus': { const d = s.db ? sess.dbOf(s.db) : sess.curDb(); return rows(['Name', 'Engine', 'Rows', 'Auto_increment', 'Collation', 'Comment'], Object.values(d.tables).map(t => [t.name, t.view ? null : t.engine, t.view ? null : t.rows.length, t.cols && t.cols.some(c => c.ai) ? t.ai : null, t.view ? null : 'utf8mb4_polish_ci', t.view ? 'VIEW' : (t.comment || '')])); }
    case 'engines': return rows(['Engine', 'Support', 'Comment'], [['InnoDB', 'DEFAULT', 'Supports transactions, row-level locking, foreign keys'], ['MyISAM', 'YES', 'Non-transactional engine with good performance and small data footprint'], ['MEMORY', 'YES', 'Hash based, stored in memory'], ['Aria', 'YES', 'Crash-safe tables with MyISAM heritage']]);
    case 'privileges': return rows(['Privilege', 'Context', 'Comment'], K.PRIV_ORDER.map(p => [p, DBP.has(p) ? 'Databases,Tables' : 'Server Admin', '']));
    case 'processlist': return rows(['Id', 'User', 'Host', 'db', 'Command', 'Time', 'State', 'Info'], [[8, sess.user.user, 'localhost', sess.db, 'Query', 0, 'starting', 'SHOW PROCESSLIST']]);
  }
  throw K.syntax(s.what);
}

})(typeof window !== 'undefined' ? (window.KSQL = window.KSQL || {}) : (globalThis.KSQL = globalThis.KSQL || {}));
