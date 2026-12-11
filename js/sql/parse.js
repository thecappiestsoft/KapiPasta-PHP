/* ===== KapiSQL – lekser i parser dialektu MySQL / MariaDB =====
   Wspólny dla aplikacji (przeglądarka) i tools/build.js (Node). Przestrzeń nazw: KSQL. */
(function (K) {
'use strict';

class SqlError extends Error {
  constructor(code, state, msg) { super(msg); this.code = code; this.state = state; }
  toString() { return `ERROR ${this.code} (${this.state}): ${this.message}`; }
}
K.SqlError = SqlError;
const syntax = (near, line) => new SqlError(1064, '42000', `You have an error in your SQL syntax; check the manual that corresponds to your MariaDB server version for the right syntax to use near '${near}' at line ${line || 1}`);
K.syntax = syntax;

/* ---------- lekser ---------- */
const OPS = ['<=>', '<=', '>=', '<>', '!=', ':=', '||', '&&', '<<', '>>', '=', '<', '>', '+', '-', '*', '/', '%', '(', ')', ',', '.', ';', '!', '~', '^', '&', '|'];
function lex(src) {
  const T = []; let i = 0, line = 1; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if ((c === '-' && src[i + 1] === '-' && (i + 2 >= n || /\s/.test(src[i + 2]))) || c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const stop = e < 0 ? n : e + 2; for (let j = i; j < stop; j++) if (src[j] === '\n') line++; i = stop; continue; }
    const st = i;
    if (c === "'" || c === '"') {
      let v = ''; i++;
      for (;;) {
        if (i >= n) throw syntax(src.slice(st, st + 40), line);
        const d = src[i];
        if (d === '\\' && i + 1 < n) { const e = src[i + 1]; v += ({ n: '\n', t: '\t', r: '\r', '0': '\0', b: '\b', Z: '\x1a' })[e] !== undefined ? ({ n: '\n', t: '\t', r: '\r', '0': '\0', b: '\b', Z: '\x1a' })[e] : e; i += 2; continue; }
        if (d === c) { if (src[i + 1] === c) { v += c; i += 2; continue; } i++; break; }
        if (d === '\n') line++;
        v += d; i++;
      }
      T.push({ k: 's', v, s: st, e: i, line }); continue;
    }
    if (c === '`') { const e = src.indexOf('`', i + 1); if (e < 0) throw syntax(src.slice(i, i + 40), line); T.push({ k: 'w', v: src.slice(i + 1, e), q: true, s: st, e: e + 1, line }); i = e + 1; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(0x[0-9a-f]+|\d*\.?\d+(?:e[+-]?\d+)?|\d+\.)/i.exec(src.slice(i));
      const raw = m[0];
      if (/[a-z_$]/i.test(src[i + raw.length] || '') && !/^0x/i.test(raw) && !/e/i.test(raw)) { /* identyfikator zaczynający się cyfrą */ const w = /^[\w$]+/.exec(src.slice(i))[0]; T.push({ k: 'w', v: w, s: st, e: i + w.length, line }); i += w.length; continue; }
      T.push({ k: 'n', v: raw, s: st, e: i + raw.length, line }); i += raw.length; continue;
    }
    if (c === '@') { const m = /^@@?[\w$.]+/.exec(src.slice(i)) || /^@'[^']*'/.exec(src.slice(i)); if (m) { T.push({ k: 'v', v: m[0].replace(/'/g, '').toLowerCase(), s: st, e: i + m[0].length, line }); i += m[0].length; continue; } }
    if (/[\w$\u0080-￿]/.test(c)) { const m = /^[\w$\u0080-￿]+/.exec(src.slice(i)); T.push({ k: 'w', v: m[0], s: st, e: i + m[0].length, line }); i += m[0].length; continue; }
    if (c === '?') { T.push({ k: 'p', v: '?', s: st, e: i + 1, line }); i++; continue; }
    const op = OPS.find(o => src.startsWith(o, i));
    if (!op) throw syntax(src.slice(i, i + 40), line);
    T.push({ k: 'o', v: op, s: st, e: i + op.length, line }); i += op.length;
  }
  T.push({ k: 'eof', v: '', s: n, e: n, line });
  return T;
}
K.lex = lex;

/* podział skryptu na instrukcje (średniki poza napisami i komentarzami) */
function splitScript(src) {
  const out = []; let i = 0, st = 0; const n = src.length; let line = 1, stLine = 1;
  const push = (end) => { const s = src.slice(st, end); if (s.replace(/(--[ \t][^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|\s)+/g, '').length) out.push({ sql: s.trim(), line: stLine + (s.match(/^\s*/)[0].match(/\n/g) || []).length }); };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === "'" || c === '"' || c === '`') { i++; while (i < n && src[i] !== c) { if (src[i] === '\\' && c !== '`') i++; if (src[i] === '\n') line++; i++; } i++; continue; }
    if ((c === '-' && src[i + 1] === '-' && /\s/.test(src[i + 2] || ' ')) || c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const stop = e < 0 ? n : e + 2; for (let j = i; j < stop; j++) if (src[j] === '\n') line++; i = stop; continue; }
    if (c === ';') { push(i); st = i + 1; stLine = line; i++; continue; }
    i++;
  }
  push(n);
  return out;
}
K.splitScript = splitScript;

/* słowa, które nie mogą być aliasem bez AS */
const RESERVED = new Set('SELECT FROM WHERE GROUP BY HAVING ORDER LIMIT OFFSET UNION ALL DISTINCT JOIN INNER LEFT RIGHT OUTER CROSS NATURAL ON USING AS AND OR NOT XOR IN IS NULL LIKE BETWEEN EXISTS CASE WHEN THEN ELSE END INTO VALUES VALUE SET UPDATE DELETE INSERT CREATE DROP ALTER TABLE DATABASE ASC DESC FOR KEY PRIMARY FOREIGN REFERENCES DEFAULT REGEXP RLIKE DIV MOD WITH STRAIGHT_JOIN LOCK WINDOW'.split(' '));
K.RESERVED = RESERVED;

/* ---------- parser ---------- */
function Parser(src) {
  const T = lex(src); let p = 0;
  const pk = (o = 0) => T[p + o];
  const nearAt = (t) => (t.k === 'eof' ? '' : src.slice(t.s, Math.min(src.length, t.s + 80)).split('\n')[0]);
  const err = (t = T[p]) => syntax(nearAt(t), t.line);
  const isW = (w, o = 0) => { const t = T[p + o]; return t.k === 'w' && !t.q && t.v.toUpperCase() === w; };
  const isO = (o, k = 0) => { const t = T[p + k]; return t.k === 'o' && t.v === o; };
  const optW = (...ws) => { if (!ws.every((w, i) => isW(w, i))) return false; p += ws.length; return true; };
  const optO = (o) => (isO(o) ? (p++, true) : false);
  const W = (...ws) => { for (const w of ws) { if (!isW(w)) throw err(); p++; } };
  const O = (o) => { if (!isO(o)) throw err(); p++; };
  const ident = () => { const t = T[p]; if (t.k !== 'w') throw err(); if (!t.q && RESERVED.has(t.v.toUpperCase()) && !/^(VALUE|KEY|DATABASE)$/i.test(t.v)) throw err(); p++; return t.v; };
  const identAny = () => { const t = T[p]; if (t.k !== 'w') throw err(); p++; return t.v; };
  const strOrIdent = () => { const t = T[p]; if (t.k === 's' || t.k === 'w') { p++; return t.v; } throw err(); };
  const num = () => { const t = T[p]; if (t.k !== 'n') throw err(); p++; return +t.v; };

  /* --- wyrażenia --- */
  function expr() { return orE(); }
  function orE() { let a = xorE(); while (isW('OR') || isO('||')) { p++; a = { k: 'or', a, b: xorE() }; } return a; }
  function xorE() { let a = andE(); while (optW('XOR')) a = { k: 'xor', a, b: andE() }; return a; }
  function andE() { let a = notE(); while (isW('AND') || isO('&&')) { p++; a = { k: 'and', a, b: notE() }; } return a; }
  function notE() { if (optW('NOT')) return { k: 'not', a: notE() }; return predE(); }
  function predE() {
    let a = bitE();
    for (;;) {
      const t = T[p];
      if (t.k === 'o' && ['=', '<=>', '<', '>', '<=', '>=', '<>', '!='].includes(t.v)) {
        p++;
        if (isW('ANY') || isW('SOME') || isW('ALL')) { const q = T[p].v.toUpperCase(); p++; O('('); const sub = selectStmt(); O(')'); a = { k: 'quant', op: t.v, q: q === 'SOME' ? 'ANY' : q, a, sub }; continue; }
        a = { k: 'cmp', op: t.v === '!=' ? '<>' : t.v, a, b: bitE() }; continue;
      }
      if (isW('IS')) { p++; const neg = optW('NOT'); let what; if (optW('NULL')) what = 'NULL'; else if (optW('TRUE')) what = 'TRUE'; else if (optW('FALSE')) what = 'FALSE'; else if (optW('UNKNOWN')) what = 'NULL'; else throw err(); a = { k: 'is', a, what, neg }; continue; }
      let neg = false; const save = p;
      if (isW('NOT')) { neg = true; p++; }
      if (optW('IN')) {
        O('(');
        if (isW('SELECT') || isO('(') && isW('SELECT', 1)) { const sub = selectStmt(); O(')'); a = { k: 'in', a, sub, neg }; continue; }
        const l = [expr()]; while (optO(',')) l.push(expr()); O(')'); a = { k: 'in', a, l, neg }; continue;
      }
      if (optW('BETWEEN')) { const lo = bitE(); W('AND'); const hi = bitE(); a = { k: 'between', a, lo, hi, neg }; continue; }
      if (optW('LIKE')) { const b = bitE(); let esc = null; if (optW('ESCAPE')) esc = prim(); a = { k: 'like', a, b, esc, neg }; continue; }
      if (optW('REGEXP') || optW('RLIKE')) { a = { k: 'regexp', a, b: bitE(), neg }; continue; }
      if (neg) { p = save; }
      return a;
    }
  }
  function bitE() { let a = bandE(); while (isO('|')) { p++; a = { k: 'bin', op: '|', a, b: bandE() }; } return a; }
  function bandE() { let a = shE(); while (isO('&')) { p++; a = { k: 'bin', op: '&', a, b: shE() }; } return a; }
  function shE() { let a = addE(); while (isO('<<') || isO('>>')) { const op = T[p++].v; a = { k: 'bin', op, a, b: addE() }; } return a; }
  function addE() {
    let a = mulE();
    for (;;) {
      if (isO('+') || isO('-')) {
        const op = T[p++].v;
        if (isW('INTERVAL')) { p++; const e = expr(); const unit = identAny().toUpperCase(); a = { k: 'dateadd', a, n: e, unit, sign: op === '-' ? -1 : 1 }; continue; }
        a = { k: 'bin', op, a, b: mulE() }; continue;
      }
      return a;
    }
  }
  function mulE() { let a = xbE(); for (;;) { if (isO('*') || isO('/') || isO('%')) { const op = T[p++].v; a = { k: 'bin', op, a, b: xbE() }; continue; } if (isW('DIV') || isW('MOD')) { const op = T[p++].v.toUpperCase(); a = { k: 'bin', op: op === 'MOD' ? '%' : 'DIV', a, b: xbE() }; continue; } return a; } }
  function xbE() { let a = unE(); while (isO('^')) { p++; a = { k: 'bin', op: '^', a, b: unE() }; } return a; }
  function unE() {
    if (optO('-')) { const b = unE(); if (b.k === 'lit' && typeof b.v === 'number') return { k: 'lit', v: -b.v, dec: b.dec }; return { k: 'neg', a: b }; }
    if (optO('+')) return unE();
    if (optO('!')) return { k: 'not', a: unE() };
    if (optO('~')) return { k: 'bnot', a: unE() };
    if (optW('BINARY')) return { k: 'fn', n: 'BINARY', args: [unE()] };
    return colE();
  }
  function colE() { const a = prim(); if (optW('COLLATE')) strOrIdent(); return a; }
  const withSrc = (st, node) => { node.src = src.slice(T[st].s, T[p - 1].e); return node; };
  function prim() {
    const st = p, t = T[p];
    if (t.k === 'n') { p++; if (/^0x/i.test(t.v)) return { k: 'lit', v: parseInt(t.v, 16) }; const isDec = /[.]/.test(t.v) && !/e/i.test(t.v); return { k: 'lit', v: +t.v, dec: isDec ? (t.v.split('.')[1] || '').length : undefined, flt: /e/i.test(t.v) }; }
    if (t.k === 's') { p++; let v = t.v; while (T[p].k === 's') v += T[p++].v; return { k: 'lit', v }; }
    if (t.k === 'p') { p++; return { k: 'param' }; }
    if (t.k === 'v') { p++; if (optO(':=')) return { k: 'setvar', n: t.v, e: expr() }; return { k: 'var', n: t.v }; }
    if (t.k === 'o' && t.v === '(') {
      p++;
      if (isW('SELECT')) { const q = selectStmt(); O(')'); return withSrc(st, { k: 'sub', q }); }
      const e = expr();
      if (isO(',')) { const l = [e]; while (optO(',')) l.push(expr()); O(')'); return { k: 'row', l }; }
      O(')'); return withSrc(st, Object.assign({}, e, { paren: true }));
    }
    if (t.k === 'o' && t.v === '*') { p++; return { k: 'star' }; }
    if (t.k !== 'w') throw err();
    const U = t.q ? '' : t.v.toUpperCase();
    if (U === 'NULL') { p++; return { k: 'lit', v: null }; }
    if (U === 'TRUE') { p++; return { k: 'lit', v: 1 }; }
    if (U === 'FALSE') { p++; return { k: 'lit', v: 0 }; }
    if (U === 'EXISTS' && isO('(', 1)) { p += 2; const q = selectStmt(); O(')'); return { k: 'exists', q }; }
    if (U === 'CASE') {
      p++; let base = null; if (!isW('WHEN')) base = expr();
      const whens = []; while (optW('WHEN')) { const c = expr(); W('THEN'); whens.push([c, expr()]); }
      let els = null; if (optW('ELSE')) els = expr(); W('END');
      return withSrc(st, { k: 'case', base, whens, els });
    }
    if (U === 'INTERVAL' && !isO('(', 1)) { p++; const e = expr(); const unit = identAny().toUpperCase(); return { k: 'interval', n: e, unit }; }
    if ((U === 'DATE' || U === 'TIME' || U === 'TIMESTAMP') && T[p + 1].k === 's') { p++; return { k: 'lit', v: T[p++].v }; }
    if ((U === 'CURRENT_DATE' || U === 'CURRENT_TIME' || U === 'CURRENT_TIMESTAMP' || U === 'LOCALTIME' || U === 'LOCALTIMESTAMP' || U === 'CURRENT_USER') && !isO('(', 1)) { p++; return withSrc(st, { k: 'fn', n: U === 'CURRENT_DATE' ? 'CURDATE' : U === 'CURRENT_TIME' ? 'CURTIME' : U === 'CURRENT_USER' ? 'CURRENT_USER' : 'NOW', args: [] }); }
    if (isO('(', 1)) {
      // wywołanie funkcji
      p += 2; const fn = U || t.v.toUpperCase();
      if (fn === 'CAST' || fn === 'CONVERT') {
        const e = expr();
        if (fn === 'CONVERT' && optO(',')) { const ty = typeSpec(); O(')'); return withSrc(st, { k: 'cast', e, ty }); }
        if (fn === 'CONVERT' && optW('USING')) { identAny(); O(')'); return withSrc(st, e); }
        W('AS'); const ty = typeSpec(); O(')'); return withSrc(st, { k: 'cast', e, ty });
      }
      if (fn === 'EXTRACT') { const unit = identAny().toUpperCase(); W('FROM'); const e = expr(); O(')'); return withSrc(st, { k: 'fn', n: 'EXTRACT', args: [e], unit }); }
      if (fn === 'TRIM' && (isW('BOTH') || isW('LEADING') || isW('TRAILING'))) { const mode = T[p++].v.toUpperCase(); let rem = null; if (!isW('FROM')) rem = expr(); W('FROM'); const e = expr(); O(')'); return withSrc(st, { k: 'fn', n: 'TRIM', args: [e], mode, rem }); }
      if (fn === 'POSITION') { const a = bitE(); W('IN'); const b = expr(); O(')'); return withSrc(st, { k: 'fn', n: 'LOCATE', args: [a, b] }); }
      if ((fn === 'TIMESTAMPDIFF' || fn === 'TIMESTAMPADD') ) { const unit = identAny().toUpperCase(); O(','); const a = expr(); O(','); const b = expr(); O(')'); return withSrc(st, { k: 'fn', n: fn, args: [a, b], unit }); }
      if ((fn === 'DATE_ADD' || fn === 'DATE_SUB' || fn === 'ADDDATE' || fn === 'SUBDATE')) {
        const a = expr(); O(',');
        let n, unit = 'DAY';
        if (optW('INTERVAL')) { n = expr(); unit = identAny().toUpperCase(); } else n = expr();
        O(')'); return withSrc(st, { k: 'dateadd', a, n, unit, sign: /SUB/.test(fn) ? -1 : 1 });
      }
      const node = { k: 'fn', n: fn, args: [] };
      if (fn === 'COUNT' && isO('*')) { p++; node.star = true; O(')'); return withSrc(st, node); }
      if (optW('DISTINCT')) node.distinct = true; else optW('ALL');
      if (!isO(')')) {
        node.args.push(expr());
        while (optO(',')) node.args.push(expr());
      }
      if (fn === 'GROUP_CONCAT') {
        if (optW('ORDER', 'BY')) node.order = orderList();
        if (optW('SEPARATOR')) { node.sep = T[p].v; p++; }
      }
      O(')');
      if (isW('OVER')) throw new SqlError(1235, '42000', "This version of MariaDB doesn't yet support 'window functions in this course'");
      return withSrc(st, node);
    }
    // kolumna: a, t.a, db.t.a, t.*
    p++;
    if (isO('.')) {
      p++;
      if (isO('*')) { p++; return withSrc(st, { k: 'star', t: t.v }); }
      const b = identAny();
      if (isO('.')) { p++; if (isO('*')) { p++; return withSrc(st, { k: 'star', t: b, db: t.v }); } const c = identAny(); return withSrc(st, { k: 'col', db: t.v, t: b, n: c }); }
      return withSrc(st, { k: 'col', t: t.v, n: b });
    }
    if (!t.q && RESERVED.has(U) && !/^(VALUE|KEY|DATABASE|DEFAULT)$/.test(U)) { p--; throw err(); }
    if (U === 'DEFAULT') return { k: 'default' };
    return withSrc(st, { k: 'col', n: t.v });
  }
  K._exprParserOk = true;

  /* --- typy kolumn --- */
  function typeSpec() {
    const name = identAny().toUpperCase();
    const ty = { base: name };
    if (name === 'DOUBLE') optW('PRECISION');
    if (name === 'CHARACTER' || name === 'NATIONAL') { const n2 = identAny().toUpperCase(); ty.base = n2 === 'VARYING' ? 'VARCHAR' : 'CHAR'; }
    if (isO('(')) {
      p++;
      if (ty.base === 'ENUM' || ty.base === 'SET') { ty.values = [strOrIdent()]; while (optO(',')) ty.values.push(strOrIdent()); }
      else { ty.len = num(); if (optO(',')) ty.scale = num(); }
      O(')');
    }
    for (;;) {
      if (optW('UNSIGNED')) { ty.unsigned = true; continue; }
      if (optW('SIGNED')) continue;
      if (optW('ZEROFILL')) { ty.zerofill = true; ty.unsigned = true; continue; }
      if (optW('CHARACTER', 'SET') || optW('CHARSET')) { strOrIdent(); continue; }
      if (optW('COLLATE')) { strOrIdent(); continue; }
      if (ty.base === 'CHAR' && optW('BINARY')) continue;
      break;
    }
    return K.normType(ty);
  }

  /* --- SELECT --- */
  function orderList() { const l = []; do { const e = expr(); let desc = false; if (optW('DESC')) desc = true; else optW('ASC'); l.push({ e, desc }); } while (optO(',')); return l; }
  function selectCore() {
    if (isO('(')) { p++; const q = selectStmt(); O(')'); return q; }
    W('SELECT');
    const q = { k: 'select', cols: [] };
    for (;;) { if (optW('DISTINCT') || optW('DISTINCTROW')) { q.distinct = true; continue; } if (optW('ALL') || optW('SQL_CALC_FOUND_ROWS') || optW('HIGH_PRIORITY') || optW('STRAIGHT_JOIN') || optW('SQL_NO_CACHE')) continue; break; }
    do {
      const st = p; const e = expr(); let alias = null;
      if (optW('AS')) alias = strOrIdent();
      else if ((T[p].k === 'w' && (T[p].q || !RESERVED.has(T[p].v.toUpperCase()))) || T[p].k === 's') alias = T[p++].v;
      q.cols.push({ e, alias, src: src.slice(T[st].s, T[alias ? p - 1 : p - 1].e) });
      if (alias) q.cols[q.cols.length - 1].src = src.slice(T[st].s, e.src ? T[st].s + e.src.length : T[st].e);
    } while (optO(','));
    // nazwa nagłówka = tekst wyrażenia
    q.cols.forEach(c => { if (!c.alias) c.src = c.e.src || c.src; });
    if (optW('INTO')) { if (T[p].k === 'v') { q.into = []; do { q.into.push(T[p++].v); } while (optO(',')); } else throw err(); }
    if (optW('FROM')) {
      if (optW('DUAL')) q.from = null; else q.from = fromList();
    }
    if (optW('WHERE')) q.where = expr();
    if (optW('GROUP', 'BY')) { q.group = []; do { q.group.push(expr()); if (optW('DESC')) { } else optW('ASC'); } while (optO(',')); if (optW('WITH', 'ROLLUP')) q.rollup = true; }
    if (optW('HAVING')) q.having = expr();
    return q;
  }
  function selectStmt() {
    let q = selectCore();
    if (isW('UNION') || isW('EXCEPT') || isW('INTERSECT')) {
      const parts = [{ q }]; q = { k: 'union', parts };
      while (isW('UNION') || isW('EXCEPT') || isW('INTERSECT')) { const op = T[p++].v.toUpperCase(); let all = false; if (optW('ALL')) all = true; else optW('DISTINCT'); parts.push({ q: selectCore(), all, op }); }
    }
    if (optW('ORDER', 'BY')) q.order = orderList();
    if (optW('LIMIT')) { const a = limitVal(); if (optO(',')) q.limit = { off: a, n: limitVal() }; else if (optW('OFFSET')) q.limit = { n: a, off: limitVal() }; else q.limit = { n: a, off: 0 }; }
    if (optW('FOR', 'UPDATE')) { }
    if (optW('INTO') && T[p].k === 'v') { q.into = []; do { q.into.push(T[p++].v); } while (optO(',')); }
    return q;
  }
  function limitVal() { if (T[p].k === 'p') { p++; return { k: 'param' }; } return num(); }
  function tableRef() {
    let a = tablePrimary();
    for (;;) {
      let type = null, natural = false;
      if (optW('NATURAL')) { natural = true; type = 'INNER'; if (optW('LEFT')) type = 'LEFT'; else if (optW('RIGHT')) type = 'RIGHT'; optW('OUTER'); W('JOIN'); }
      else if (optW('JOIN') || optW('INNER', 'JOIN') || optW('STRAIGHT_JOIN')) type = 'INNER';
      else if (optW('CROSS', 'JOIN')) type = 'CROSS';
      else if (optW('LEFT')) { optW('OUTER'); W('JOIN'); type = 'LEFT'; }
      else if (optW('RIGHT')) { optW('OUTER'); W('JOIN'); type = 'RIGHT'; }
      else if (optW('FULL')) throw err(T[p - 1]);
      else return a;
      const b = tablePrimary();
      const j = { k: 'join', type, a, b, natural };
      if (optW('ON')) j.on = expr();
      else if (optW('USING')) { O('('); j.using = [identAny()]; while (optO(',')) j.using.push(identAny()); O(')'); }
      a = j;
    }
  }
  function tablePrimary() {
    if (isO('(')) {
      p++;
      if (isW('SELECT')) { const q = selectStmt(); O(')'); optW('AS'); if (T[p].k !== 'w') throw new SqlError(1248, '42000', 'Every derived table must have its own alias'); const alias = identAny(); return { k: 'subq', q, alias }; }
      const r = tableRef(); O(')'); return r;
    }
    const nm = tableName(); let alias = null;
    if (optW('AS')) alias = identAny(); else if (T[p].k === 'w' && (T[p].q || !RESERVED.has(T[p].v.toUpperCase())) && !/^(USE|IGNORE|FORCE)$/i.test(T[p].v)) alias = T[p++].v;
    while ((isW('USE') || isW('IGNORE') || isW('FORCE')) && (isW('INDEX', 1) || isW('KEY', 1))) { p += 2; O('('); while (!isO(')')) p++; O(')'); }
    return { k: 'table', db: nm.db, name: nm.name, alias };
  }
  function fromList() { let a = tableRef(); while (optO(',')) a = { k: 'join', type: 'CROSS', a, b: tableRef(), comma: true }; return a; }
  function tableName() { const a = ident(); if (isO('.')) { p++; return { db: a, name: identAny() }; } return { name: a }; }

  /* --- definicje kolumn i ograniczeń --- */
  function refAction() { if (optW('CASCADE')) return 'CASCADE'; if (optW('SET', 'NULL')) return 'SET NULL'; if (optW('SET', 'DEFAULT')) return 'SET DEFAULT'; if (optW('RESTRICT')) return 'RESTRICT'; if (optW('NO', 'ACTION')) return 'NO ACTION'; throw err(); }
  function references() {
    const t = tableName(); const cols = []; if (optO('(')) { cols.push(identAny()); while (optO(',')) cols.push(identAny()); O(')'); }
    const r = { table: t.name, db: t.db, cols, onDel: 'RESTRICT', onUpd: 'RESTRICT' };
    for (;;) { if (optW('ON', 'DELETE')) { r.onDel = refAction(); continue; } if (optW('ON', 'UPDATE')) { r.onUpd = refAction(); continue; } if (optW('MATCH')) { identAny(); continue; } break; }
    return r;
  }
  function colDef() {
    const name = identAny(); const ty = typeSpec(); const c = { name, type: ty };
    for (;;) {
      if (optW('NOT', 'NULL')) { c.notNull = true; continue; }
      if (optW('NULL')) { c.notNull = false; c.nullExplicit = true; continue; }
      if (optW('DEFAULT')) { c.hasDef = true; c.def = isO('(') ? (p++, (() => { const e = expr(); O(')'); return e; })()) : unE(); continue; }
      if (optW('AUTO_INCREMENT')) { c.ai = true; continue; }
      if (optW('PRIMARY', 'KEY') || optW('PRIMARY')) { c.pk = true; continue; }
      if (optW('UNIQUE')) { optW('KEY'); c.unique = true; continue; }
      if (optW('KEY')) { c.pk = true; continue; }
      if (optW('COMMENT')) { c.comment = T[p++].v; continue; }
      if (optW('ON', 'UPDATE')) { c.onUpdate = unE(); continue; }
      if (optW('REFERENCES')) { c.ref = references(); continue; }
      if (optW('CHECK')) { O('('); c.check = expr(); O(')'); continue; }
      if (optW('CONSTRAINT')) { if (!isW('CHECK')) identAny(); continue; }
      if (optW('CHARACTER', 'SET') || optW('CHARSET') || optW('COLLATE')) { strOrIdent(); continue; }
      if (optW('INVISIBLE') || optW('VISIBLE')) continue;
      break;
    }
    return c;
  }
  function idxCols() { O('('); const l = []; do { l.push(identAny()); if (optO('(')) { num(); O(')'); } optW('ASC') || optW('DESC'); } while (optO(',')); O(')'); return l; }
  function constraint() {
    // zwraca obiekt ograniczenia albo null, gdy to nie ograniczenie
    const st = p; let cname = null;
    if (optW('CONSTRAINT')) { if (!isW('PRIMARY') && !isW('FOREIGN') && !isW('UNIQUE') && !isW('CHECK')) cname = identAny(); }
    if (optW('PRIMARY', 'KEY')) { if (T[p].k === 'w' && !isO('(')) identAny(); return { k: 'pk', cols: idxCols() }; }
    if (optW('FOREIGN', 'KEY')) { let nm = cname; if (T[p].k === 'w') nm = identAny(); const cols = idxCols(); W('REFERENCES'); return { k: 'fk', name: nm, cols, ref: references() }; }
    if (optW('UNIQUE')) { optW('KEY') || optW('INDEX'); let nm = cname; if (T[p].k === 'w') nm = identAny(); return { k: 'unique', name: nm, cols: idxCols() }; }
    if (optW('CHECK')) { O('('); const e = expr(); O(')'); return { k: 'check', name: cname, e }; }
    if (cname === null && (optW('INDEX') || optW('KEY') || optW('FULLTEXT') || optW('SPATIAL'))) { optW('INDEX') || optW('KEY'); let nm = null; if (T[p].k === 'w') nm = identAny(); return { k: 'index', name: nm, cols: idxCols() }; }
    p = st; return null;
  }
  function tableOptions() {
    const o = {};
    for (;;) {
      optO(',');
      if (optW('ENGINE') || optW('TYPE')) { optO('='); o.engine = identAny(); continue; }
      if (optW('DEFAULT')) continue;
      if (optW('CHARACTER', 'SET') || optW('CHARSET')) { optO('='); o.charset = strOrIdent(); continue; }
      if (optW('COLLATE')) { optO('='); o.collate = strOrIdent(); continue; }
      if (optW('AUTO_INCREMENT')) { optO('='); o.ai = num(); continue; }
      if (optW('COMMENT')) { optO('='); o.comment = T[p++].v; continue; }
      if (optW('ROW_FORMAT')) { optO('='); identAny(); continue; }
      break;
    }
    return o;
  }

  /* --- instrukcje --- */
  function userSpec() { const u = strOrIdent(); let host = '%'; if (T[p].k === 'v' && T[p].v.startsWith('@')) { host = T[p].v.slice(1).replace(/^['`"]|['`"]$/g, ''); p++; } else if (isO('@')) { p++; host = strOrIdent(); } return { user: u, host }; }
  function userSpecs() { const l = []; do { const u = userSpec(); if (optW('IDENTIFIED')) { if (optW('BY')) { if (optW('PASSWORD')) u.hash = T[p++].v; else u.pass = T[p++].v; } else if (optW('WITH')) { identAny(); if (optW('BY') || optW('AS')) u.pass = T[p++].v; } } l.push(u); } while (optO(',')); return l; }
  function privList() {
    const l = [];
    do {
      let words = [];
      while (T[p].k === 'w' && !isW('ON') && !isW('FROM') && !isW('TO')) { words.push(T[p].v.toUpperCase()); p++; if (isO('(') || isO(',') || isW('ON')) break; }
      let priv = words.join(' ').replace(/ PRIVILEGES$/, '');
      if (!priv) throw err();
      let cols = null; if (isO('(')) { p++; cols = [identAny()]; while (optO(',')) cols.push(identAny()); O(')'); }
      l.push({ priv, cols });
    } while (optO(','));
    return l;
  }
  function privTarget() {
    optW('TABLE');
    let db = '*', tb = '*';
    if (isO('*')) { p++; if (optO('.')) { O('*'); db = '*'; tb = '*'; } else { db = null; tb = '*'; } }
    else { const a = identAny(); if (optO('.')) { if (isO('*')) { p++; tb = '*'; } else tb = identAny(); db = a; } else { db = null; tb = a; } }
    return { db, tb };
  }

  function statement() {
    const st = p; const t = T[p];
    if (t.k === 'o' && t.v === '(') return selectStmt();
    if (t.k !== 'w') throw err();
    const U = t.v.toUpperCase();
    switch (U) {
      case 'SELECT': return selectStmt();
      case 'WITH': throw new SqlError(1064, '42000', "WITH (CTE) is not used in this course – write a subquery instead");
      case 'USE': { p++; return { k: 'use', db: identAny() }; }
      case 'SHOW': return showStmt();
      case 'DESCRIBE': case 'DESC': case 'EXPLAIN': { p++; if (isW('SELECT')) return { k: 'explain', q: selectStmt() }; const nm = tableName(); let col = null; if (T[p].k === 'w') col = identAny(); return { k: 'describe', db: nm.db, t: nm.name, col }; }
      case 'CREATE': return createStmt();
      case 'DROP': return dropStmt();
      case 'ALTER': return alterStmt();
      case 'TRUNCATE': { p++; optW('TABLE'); const nm = tableName(); return { k: 'truncate', db: nm.db, t: nm.name }; }
      case 'RENAME': {
        p++;
        if (optW('USER')) { const l = []; do { const a = userSpec(); W('TO'); l.push([a, userSpec()]); } while (optO(',')); return { k: 'renameuser', l }; }
        W('TABLE'); const l = []; do { const a = tableName(); W('TO'); l.push([a, tableName()]); } while (optO(',')); return { k: 'renametable', l };
      }
      case 'INSERT': case 'REPLACE': return insertStmt(U === 'REPLACE');
      case 'UPDATE': return updateStmt();
      case 'DELETE': return deleteStmt();
      case 'GRANT': {
        p++; const privs = privList(); W('ON'); const on = privTarget(); W('TO'); const users = userSpecs(); let grantOpt = false; if (optW('WITH', 'GRANT', 'OPTION')) grantOpt = true;
        return { k: 'grant', privs, on, users, grantOpt };
      }
      case 'REVOKE': {
        p++; const privs = privList(); let on = null;
        if (privs.length === 1 && privs[0].priv === 'ALL' && optO(',')) { W('GRANT', 'OPTION'); W('FROM'); return { k: 'revokeall', users: userSpecs() }; }
        if (isW('FROM') && privs.some(x => /^ALL/i.test(x.priv)) && privs.some(x => /GRANT\s+OPTION/i.test(x.priv))) { W('FROM'); return { k: 'revokeall', users: userSpecs() }; }
        W('ON'); on = privTarget(); W('FROM'); return { k: 'revoke', privs, on, users: userSpecs() };
      }
      case 'SET': {
        p++;
        if (optW('PASSWORD')) { let u = null; if (optW('FOR')) u = userSpec(); O('='); let pass; if (optW('PASSWORD')) { O('('); pass = T[p++].v; O(')'); } else pass = T[p++].v; return { k: 'setpass', u, pass }; }
        if (optW('NAMES') || optW('CHARACTER', 'SET') || optW('CHARSET')) { strOrIdent(); if (optW('COLLATE')) strOrIdent(); return { k: 'noop' }; }
        if (optW('AUTOCOMMIT')) { O('='); const v = expr(); return { k: 'autocommit', v }; }
        const l = [];
        do {
          optW('SESSION') || optW('GLOBAL') || optW('LOCAL');
          if (T[p].k === 'v') { const n = T[p++].v; if (!optO('=')) O(':='); l.push({ n, e: expr() }); }
          else { const n = identAny(); while (optO('.')) identAny(); optO('=') || O(':='); l.push({ n: '@@' + n.toLowerCase(), e: expr(), sys: true }); }
        } while (optO(','));
        return { k: 'set', l };
      }
      case 'START': { p++; W('TRANSACTION'); return { k: 'begin' }; }
      case 'BEGIN': { p++; optW('WORK'); return { k: 'begin' }; }
      case 'COMMIT': { p++; optW('WORK'); return { k: 'commit' }; }
      case 'ROLLBACK': { p++; optW('WORK'); return { k: 'rollback' }; }
      case 'FLUSH': { p++; while (T[p].k === 'w') p++; return { k: 'noop', msg: 'flush' }; }
      case 'LOCK': case 'UNLOCK': { while (T[p].k !== 'eof') p++; return { k: 'noop' }; }
      case 'SOURCE': throw new SqlError(1064, '42000', 'SOURCE is a client command');
      default: throw err();
    }
  }
  function showStmt() {
    p++;
    optW('FULL');
    if (optW('DATABASES') || optW('SCHEMAS')) { let like = null; if (optW('LIKE')) like = T[p++].v; return { k: 'show', what: 'databases', like }; }
    if (optW('TABLES')) { let db = null; if (optW('FROM') || optW('IN')) db = identAny(); let like = null; if (optW('LIKE')) like = T[p++].v; return { k: 'show', what: 'tables', db, like }; }
    if (optW('COLUMNS') || optW('FIELDS')) { W('FROM') ; const nm = tableName(); let db = nm.db; if (optW('FROM') || optW('IN')) db = identAny(); return { k: 'describe', db, t: nm.name }; }
    if (optW('INDEX') || optW('INDEXES') || optW('KEYS')) { optW('FROM') || W('IN'); const nm = tableName(); return { k: 'show', what: 'index', db: nm.db, t: nm.name }; }
    if (optW('CREATE', 'TABLE')) { const nm = tableName(); return { k: 'show', what: 'createtable', db: nm.db, t: nm.name }; }
    if (optW('CREATE', 'DATABASE')) { return { k: 'show', what: 'createdb', db: identAny() }; }
    if (optW('CREATE', 'VIEW')) { const nm = tableName(); return { k: 'show', what: 'createtable', db: nm.db, t: nm.name }; }
    if (optW('GRANTS')) { let u = null; if (optW('FOR')) { if (optW('CURRENT_USER')) { if (optO('(')) O(')'); } else u = userSpec(); } return { k: 'show', what: 'grants', u }; }
    if (optW('WARNINGS')) return { k: 'show', what: 'warnings' };
    if (optW('ERRORS')) return { k: 'show', what: 'warnings' };
    if (optW('VARIABLES') || optW('SESSION', 'VARIABLES') || optW('GLOBAL', 'VARIABLES')) { let like = null; if (optW('LIKE')) like = T[p++].v; return { k: 'show', what: 'variables', like }; }
    if (optW('TABLE', 'STATUS')) { let db = null; if (optW('FROM')) db = identAny(); return { k: 'show', what: 'tablestatus', db }; }
    if (optW('PRIVILEGES')) return { k: 'show', what: 'privileges' };
    if (optW('ENGINES')) return { k: 'show', what: 'engines' };
    if (optW('PROCESSLIST')) return { k: 'show', what: 'processlist' };
    throw err();
  }
  function createStmt() {
    p++;
    optW('OR', 'REPLACE');
    if (optW('DATABASE') || optW('SCHEMA')) { const ine = optW('IF', 'NOT', 'EXISTS'); const db = identAny(); const o = tableOptions(); return { k: 'createdb', db, ine, charset: o.charset, collate: o.collate }; }
    if (optW('USER')) { const ine = optW('IF', 'NOT', 'EXISTS'); return { k: 'createuser', users: userSpecs(), ine }; }
    if (optW('TEMPORARY')) { }
    if (optW('TABLE')) {
      const ine = optW('IF', 'NOT', 'EXISTS'); const nm = tableName();
      if (optW('LIKE')) { const src = tableName(); return { k: 'createlike', db: nm.db, t: nm.name, src, ine }; }
      if (isW('SELECT') || isW('AS')) { optW('AS'); return { k: 'createtable', db: nm.db, t: nm.name, ine, cols: [], cons: [], opts: {}, asSelect: selectStmt() }; }
      O('(');
      const cols = [], cons = [];
      do { const c = constraint(); if (c) cons.push(c); else cols.push(colDef()); } while (optO(','));
      O(')');
      const opts = tableOptions();
      let asSelect = null; if (optW('AS') || isW('SELECT')) asSelect = selectStmt();
      return { k: 'createtable', db: nm.db, t: nm.name, ine, cols, cons, opts, asSelect };
    }
    const uniq = optW('UNIQUE'); optW('FULLTEXT');
    if (optW('INDEX')) { const name = identAny(); W('ON'); const nm = tableName(); const cols = idxCols(); return { k: 'createindex', name, db: nm.db, t: nm.name, cols, unique: uniq }; }
    while (optW('ALGORITHM') || optW('DEFINER') || optW('SQL')) { optO('='); if (T[p].k !== 'w' || !isW('VIEW')) { userSpec ? (T[p].k === 's' ? userSpec() : identAny()) : null; } optW('SECURITY') && identAny(); }
    if (optW('VIEW')) { const nm = tableName(); let cols = null; if (isO('(')) { p++; cols = [identAny()]; while (optO(',')) cols.push(identAny()); O(')'); } W('AS'); const st = p; const q = selectStmt(); return { k: 'createview', db: nm.db, t: nm.name, cols, q, sql: src.slice(T[st].s, T[p - 1].e) }; }
    throw err();
  }
  function dropStmt() {
    p++;
    if (optW('DATABASE') || optW('SCHEMA')) { const ie = optW('IF', 'EXISTS'); return { k: 'dropdb', db: identAny(), ie }; }
    if (optW('USER')) { const ie = optW('IF', 'EXISTS'); const l = []; do { l.push(userSpec()); } while (optO(',')); return { k: 'dropuser', users: l, ie }; }
    optW('TEMPORARY');
    if (optW('TABLE') || optW('TABLES')) { const ie = optW('IF', 'EXISTS'); const l = []; do { l.push(tableName()); } while (optO(',')); optW('CASCADE') || optW('RESTRICT'); return { k: 'droptable', l, ie }; }
    if (optW('VIEW')) { const ie = optW('IF', 'EXISTS'); const l = []; do { l.push(tableName()); } while (optO(',')); return { k: 'droptable', l, ie, view: true }; }
    if (optW('INDEX')) { const name = identAny(); W('ON'); const nm = tableName(); return { k: 'alter', db: nm.db, t: nm.name, ops: [{ op: 'dropindex', name }] }; }
    throw err();
  }
  function alterStmt() {
    p++;
    if (optW('USER')) { const ie = optW('IF', 'EXISTS'); return { k: 'alteruser', users: userSpecs(), ie }; }
    if (optW('DATABASE') || optW('SCHEMA')) { let db = null; if (T[p].k === 'w' && !isW('DEFAULT') && !isW('CHARACTER') && !isW('CHARSET') && !isW('COLLATE')) db = identAny(); const o = tableOptions(); return { k: 'alterdb', db, o }; }
    optW('IGNORE');
    W('TABLE'); const nm = tableName(); const ops = [];
    do {
      if (optW('ADD')) {
        const c = constraint(); if (c) { ops.push({ op: 'addcons', c }); continue; }
        optW('COLUMN');
        const ine = optW('IF', 'NOT', 'EXISTS');
        if (isO('(')) { p++; do { ops.push({ op: 'addcol', c: colDef(), ine }); } while (optO(',')); O(')'); continue; }
        const c2 = colDef(); const o = { op: 'addcol', c: c2, ine }; if (optW('FIRST')) o.first = true; else if (optW('AFTER')) o.after = identAny(); ops.push(o); continue;
      }
      if (optW('DROP')) {
        if (optW('PRIMARY', 'KEY')) { ops.push({ op: 'droppk' }); continue; }
        if (optW('FOREIGN', 'KEY')) { const ie = optW('IF', 'EXISTS'); ops.push({ op: 'dropfk', name: identAny(), ie }); continue; }
        if (optW('INDEX') || optW('KEY')) { const ie = optW('IF', 'EXISTS'); ops.push({ op: 'dropindex', name: identAny(), ie }); continue; }
        if (optW('CONSTRAINT') || optW('CHECK')) { const ie = optW('IF', 'EXISTS'); ops.push({ op: 'dropcons', name: identAny(), ie }); continue; }
        optW('COLUMN'); const ie = optW('IF', 'EXISTS'); ops.push({ op: 'dropcol', name: identAny(), ie }); continue;
      }
      if (optW('MODIFY')) { optW('COLUMN'); const c = colDef(); const o = { op: 'modify', c, name: c.name }; if (optW('FIRST')) o.first = true; else if (optW('AFTER')) o.after = identAny(); ops.push(o); continue; }
      if (optW('CHANGE')) { optW('COLUMN'); const old = identAny(); const c = colDef(); const o = { op: 'modify', c, name: old }; if (optW('FIRST')) o.first = true; else if (optW('AFTER')) o.after = identAny(); ops.push(o); continue; }
      if (optW('RENAME', 'COLUMN')) { const a = identAny(); W('TO'); ops.push({ op: 'renamecol', a, b: identAny() }); continue; }
      if (optW('RENAME', 'INDEX') || optW('RENAME', 'KEY')) { const a = identAny(); W('TO'); ops.push({ op: 'renameindex', a, b: identAny() }); continue; }
      if (optW('RENAME')) { optW('TO') || optW('AS'); ops.push({ op: 'rename', to: tableName() }); continue; }
      if (optW('ALTER')) { optW('COLUMN'); const name = identAny(); if (optW('SET', 'DEFAULT')) { const e = isO('(') ? (p++, (() => { const x = expr(); O(')'); return x; })()) : unE(); ops.push({ op: 'setdef', name, e }); continue; } W('DROP', 'DEFAULT'); ops.push({ op: 'dropdef', name }); continue; }
      if (optW('CONVERT', 'TO')) { optW('CHARACTER', 'SET') || optW('CHARSET'); strOrIdent(); if (optW('COLLATE')) strOrIdent(); continue; }
      const o = tableOptions(); if (Object.keys(o).length) { ops.push({ op: 'opts', o }); continue; }
      throw err();
    } while (optO(','));
    return { k: 'alter', db: nm.db, t: nm.name, ops };
  }
  function insertStmt(replace) {
    p++;
    let ignore = false; for (;;) { if (optW('IGNORE')) { ignore = true; continue; } if (optW('LOW_PRIORITY') || optW('DELAYED') || optW('HIGH_PRIORITY')) continue; break; }
    optW('INTO');
    const nm = tableName(); let cols = null;
    if (isO('(') && !isW('SELECT', 1)) { p++; cols = []; if (!isO(')')) { cols.push(identAny()); while (optO(',')) cols.push(identAny()); } O(')'); }
    const s = { k: 'insert', db: nm.db, t: nm.name, cols, replace, ignore };
    if (optW('VALUES') || optW('VALUE')) {
      s.rows = [];
      do { O('('); const r = []; if (!isO(')')) { r.push(expr()); while (optO(',')) r.push(expr()); } O(')'); s.rows.push(r); } while (optO(','));
    } else if (optW('SET')) {
      s.cols = []; const r = []; do { s.cols.push(identAny()); O('='); r.push(expr()); } while (optO(',')); s.rows = [r];
    } else if (isW('SELECT') || isO('(')) { s.select = selectStmt(); }
    else throw err();
    if (optW('ON', 'DUPLICATE', 'KEY', 'UPDATE')) { s.dup = []; do { const c = identAny(); O('='); s.dup.push({ c, e: expr() }); } while (optO(',')); }
    return s;
  }
  function updateStmt() {
    p++; optW('LOW_PRIORITY'); const ignore = optW('IGNORE');
    const from = fromList();
    W('SET'); const sets = [];
    do { const st = p; const a = identAny(); let tb = null, c = a; if (optO('.')) { tb = a; c = identAny(); } O('='); sets.push({ t: tb, c, e: expr() }); } while (optO(','));
    const s = { k: 'update', from, sets, ignore };
    if (optW('WHERE')) s.where = expr();
    if (optW('ORDER', 'BY')) s.order = orderList();
    if (optW('LIMIT')) s.limit = num();
    return s;
  }
  function deleteStmt() {
    p++; optW('LOW_PRIORITY'); optW('QUICK'); const ignore = optW('IGNORE');
    let targets = null;
    if (!isW('FROM')) { targets = []; do { const a = identAny(); if (optO('.')) { O('*'); } else if (optO('.')) { } targets.push(a); } while (optO(',')); }
    W('FROM');
    let from;
    if (targets) from = fromList();
    else {
      const first = tableName();
      if (isO(',') || isW('JOIN') || isW('INNER') || isW('LEFT') || isW('USING')) { // DELETE FROM t1, t2 USING ...
        targets = [first.name]; while (optO(',')) targets.push(tableName().name);
        if (optW('USING')) from = fromList(); else throw err();
      } else { let alias = null; if (optW('AS')) alias = identAny(); else if (T[p].k === 'w' && !RESERVED.has(T[p].v.toUpperCase())) alias = T[p++].v; from = { k: 'table', db: first.db, name: first.name, alias }; }
    }
    const s = { k: 'delete', from, targets, ignore };
    if (optW('WHERE')) s.where = expr();
    if (optW('ORDER', 'BY')) s.order = orderList();
    if (optW('LIMIT')) s.limit = num();
    return s;
  }
  return {
    statement() { const s = statement(); optO(';'); if (T[p].k !== 'eof') throw err(); return s; },
    expr() { const e = expr(); if (T[p].k !== 'eof') throw err(); return e; },
    typeSpec,
  };
}
K.parse = (sql) => Parser(sql).statement();
K.parseExpr = (sql) => Parser(sql).expr();
K.parseType = (sql) => Parser(sql).typeSpec();

/* ---------- typy ---------- */
const ALIAS = { INTEGER: 'INT', BOOL: 'TINYINT', BOOLEAN: 'TINYINT', DEC: 'DECIMAL', NUMERIC: 'DECIMAL', FIXED: 'DECIMAL', REAL: 'DOUBLE', 'DOUBLE PRECISION': 'DOUBLE', MIDDLEINT: 'MEDIUMINT', INT4: 'INT', INT8: 'BIGINT', INT2: 'SMALLINT', INT1: 'TINYINT', INT3: 'MEDIUMINT' };
const KNOWN = new Set('TINYINT SMALLINT MEDIUMINT INT BIGINT DECIMAL FLOAT DOUBLE BIT CHAR VARCHAR BINARY VARBINARY TINYTEXT TEXT MEDIUMTEXT LONGTEXT TINYBLOB BLOB MEDIUMBLOB LONGBLOB ENUM SET DATE DATETIME TIMESTAMP TIME YEAR JSON'.split(' '));
const INT_DW = { TINYINT: 4, SMALLINT: 6, MEDIUMINT: 9, INT: 11, BIGINT: 20 };
K.INT_RANGE = { TINYINT: [-128, 127, 255], SMALLINT: [-32768, 32767, 65535], MEDIUMINT: [-8388608, 8388607, 16777215], INT: [-2147483648, 2147483647, 4294967295], BIGINT: [-9223372036854775808, 9223372036854775807, 18446744073709551615] };
K.normType = function (ty) {
  const raw = ty.base;
  if (raw === 'BOOL' || raw === 'BOOLEAN') { ty.base = 'TINYINT'; ty.len = 1; }
  ty.base = ALIAS[ty.base] || ty.base;
  if (!KNOWN.has(ty.base)) throw syntax(raw.toLowerCase() + (ty.len ? '(' + ty.len + ')' : ''));
  const b = ty.base;
  if (INT_DW[b] && ty.len === undefined) ty.len = INT_DW[b] - (ty.unsigned && b !== 'BIGINT' ? 1 : 0);
  if (b === 'DECIMAL') { if (ty.len === undefined) ty.len = 10; if (ty.scale === undefined) ty.scale = 0; if (ty.len > 65) throw new SqlError(1426, '42000', `Too big precision ${ty.len} specified for column. Maximum is 65.`); if (ty.scale > ty.len) throw new SqlError(1427, '42000', `For float(M,D), double(M,D) or decimal(M,D), M must be >= D`); }
  if (b === 'VARCHAR' && ty.len === undefined) throw syntax(')');
  if (b === 'CHAR' && ty.len === undefined) ty.len = 1;
  if (b === 'YEAR') ty.len = 4;
  if (b === 'BIT' && ty.len === undefined) ty.len = 1;
  return ty;
};
K.typeStr = function (ty) {
  const b = ty.base.toLowerCase();
  if (ty.base === 'ENUM' || ty.base === 'SET') return `${b}(${ty.values.map(v => "'" + v.replace(/'/g, "''") + "'").join(',')})`;
  let s = b;
  if (INT_DW[ty.base] || ty.base === 'CHAR' || ty.base === 'VARCHAR' || ty.base === 'BINARY' || ty.base === 'VARBINARY' || ty.base === 'YEAR' || ty.base === 'BIT') s += `(${ty.len})`;
  else if (ty.base === 'DECIMAL') s += `(${ty.len},${ty.scale})`;
  else if ((ty.base === 'FLOAT' || ty.base === 'DOUBLE') && ty.len !== undefined) s += `(${ty.len},${ty.scale || 0})`;
  if (ty.unsigned) s += ' unsigned';
  if (ty.zerofill) s += ' zerofill';
  return s;
};
K.isNumType = ty => !!(INT_DW[ty.base] || ty.base === 'DECIMAL' || ty.base === 'FLOAT' || ty.base === 'DOUBLE' || ty.base === 'BIT' || ty.base === 'YEAR');
K.isIntType = ty => !!INT_DW[ty.base];
K.isStrType = ty => /CHAR|TEXT|ENUM|SET|BLOB|BINARY|JSON/.test(ty.base);
K.isDateType = ty => /^(DATE|DATETIME|TIMESTAMP|TIME)$/.test(ty.base);

})(typeof window !== 'undefined' ? (window.KSQL = window.KSQL || {}) : (globalThis.KSQL = globalThis.KSQL || {}));
