/* ===== KapiPHP – interpreter podzbioru PHP 8.2 (jak w XAMPP) z mysqli połączonym z KapiSQL =====
   Zakres: to, czego używają skrypty z egzaminu INF.03 – zmienne, tablice, pętle, funkcje, formularze ($_GET/$_POST),
   mysqli (proceduralnie i obiektowo), HTML przeplatany z PHP. Wynik: tekst HTML jak z serwera Apache. */
(function (G) {
'use strict';
const K = G.KSQL;
const FILE = 'C:\\xampp\\htdocs\\kapi\\index.php';

class PArr {
  constructor() { this.m = new Map(); this.next = 0; }
  static from(list) { const a = new PArr(); list.forEach(v => a.push(v)); return a; }
  static assoc(o) { const a = new PArr(); for (const [k, v] of Object.entries(o)) a.set(k, v); return a; }
  key(k) { if (k && typeof k === 'object' && 'f' in k) k = Math.trunc(k.f); if (typeof k === 'boolean') return +k; if (k === null || k === undefined) return ''; if (typeof k === 'number') return Math.trunc(k); if (typeof k === 'string' && /^(0|-?[1-9]\d*)$/.test(k) && Math.abs(+k) < 2 ** 53) return +k; return String(k); }
  set(k, v) { k = this.key(k); this.m.set(k, v); if (typeof k === 'number' && k >= this.next) this.next = k + 1; }
  push(v) { this.m.set(this.next, v); this.next++; }
  get(k) { return this.m.get(this.key(k)); }
  has(k) { return this.m.has(this.key(k)); }
  del(k) { this.m.delete(this.key(k)); }
  get size() { return this.m.size; }
  copy() { const a = new PArr(); for (const [k, v] of this.m) a.m.set(k, v instanceof PArr ? v.copy() : v); a.next = this.next; return a; }
  keys() { return [...this.m.keys()]; }
  vals() { return [...this.m.values()]; }
}
class PObj { constructor(cls, props) { this.cls = cls; this.p = props || {}; } }
class PhpError extends Error { constructor(kind, msg, line, cls) { super(msg); this.kind = kind; this.line = line; this.cls = cls; } }
class Exit { constructor(v) { this.v = v; } }
class Ret { constructor(v) { this.v = v; } }
class Brk { constructor(n) { this.n = n; } }
class Cont { constructor(n) { this.n = n; } }
class Thrown { constructor(obj, line) { this.obj = obj; this.line = line; } }

/* ---------- lekser ---------- */
function lex(src) {
  const T = []; let i = 0, line = 1; const n = src.length;
  const push = (k, v, extra) => T.push(Object.assign({ k, v, line }, extra || {}));
  while (i < n) {
    // HTML poza <?php ?>
    let j = src.indexOf('<?', i);
    while (j >= 0 && !(src.startsWith('<?php', j) || src.startsWith('<?=', j) || /^<\?\s/.test(src.slice(j, j + 3)))) j = src.indexOf('<?', j + 2);
    const html = src.slice(i, j < 0 ? n : j);
    if (html) push('html', html);
    line += (html.match(/\n/g) || []).length;
    if (j < 0) break;
    let echo = false;
    if (src.startsWith('<?php', j)) i = j + 5; else if (src.startsWith('<?=', j)) { i = j + 3; echo = true; } else i = j + 2;
    if (echo) push('w', 'echo');
    // kod PHP do ?>
    for (;;) {
      if (i >= n) return T.concat([{ k: 'eof', line }]);
      const c = src[i];
      if (src.startsWith('?>', i)) { push(';', ';'); i += 2; if (src[i] === '\n') { i++; line++; } break; }
      if (c === '\n') { line++; i++; continue; }
      if (/\s/.test(c)) { i++; continue; }
      if (c === '#' || (c === '/' && src[i + 1] === '/')) { while (i < n && src[i] !== '\n' && !src.startsWith('?>', i)) i++; continue; }
      if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const s = src.slice(i, e < 0 ? n : e + 2); line += (s.match(/\n/g) || []).length; i = e < 0 ? n : e + 2; continue; }
      if (c === '$' && /[A-Za-z_\u0080-\uffff]/.test(src[i + 1] || '')) { const m = /^\$[A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*/.exec(src.slice(i))[0]; push('var', m.slice(1)); i += m.length; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) { const m = /^(0x[0-9a-f]+|\d[\d_]*\.?[\d_]*(e[+-]?\d+)?|\.\d+(e[+-]?\d+)?)/i.exec(src.slice(i))[0]; const raw = m.replace(/_/g, ''); push('num', /^0x/i.test(raw) ? parseInt(raw, 16) : +raw, { flt: /[.e]/i.test(raw) && !/^0x/i.test(raw) }); i += m.length; continue; }
      if (/[A-Za-z_\\\u0080-\uffff]/.test(c)) { const m = /^\\?[A-Za-z_\u0080-\uffff][\w\u0080-\uffff\\]*/.exec(src.slice(i))[0]; push('w', m.replace(/^\\/, '')); i += m.length; continue; }
      if (c === "'") { let v = ''; i++; while (i < n && src[i] !== "'") { if (src[i] === '\\' && (src[i + 1] === "'" || src[i + 1] === '\\')) { v += src[i + 1]; i += 2; continue; } if (src[i] === '\n') line++; v += src[i++]; } i++; push('str', v); continue; }
      if (c === '"') { let v = ''; const st = line; i++; while (i < n && src[i] !== '"') { if (src[i] === '\\') { v += src[i] + src[i + 1]; i += 2; continue; } if (src[i] === '\n') line++; v += src[i++]; } i++; T.push({ k: 'istr', v, line: st }); continue; }
      if (src.startsWith('<<<', i)) { const m = /^<<<\s*(["']?)(\w+)\1\r?\n/.exec(src.slice(i)); if (m) { const end = new RegExp('\\n[ \\t]*' + m[2] + '\\b').exec(src.slice(i + m[0].length)); const body = src.slice(i + m[0].length, i + m[0].length + (end ? end.index : 0)); T.push({ k: m[1] === "'" ? 'str' : 'istr', v: body, line }); line += (src.slice(i, i + m[0].length + (end ? end.index + end[0].length : 0)).match(/\n/g) || []).length; i += m[0].length + (end ? end.index + end[0].length : 0); continue; } }
      const ops = ['<=>', '===', '!==', '**=', '...', '??=', '<<=', '>>=', '==', '!=', '<>', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '.=', '%=', '->', '=>', '::', '??', '**', '<<', '>>', '?->'].sort((a, b) => b.length - a.length);
      const op = ops.find(o => src.startsWith(o, i)) || c;
      push('op', op); i += op.length;
    }
  }
  T.push({ k: 'eof', line });
  return T;
}

/* ---------- parser ---------- */
function parse(src) {
  const T = lex(src); let p = 0;
  const pk = (o = 0) => T[p + o];
  const isO = (v, o = 0) => T[p + o].k === 'op' && T[p + o].v === v;
  const isW = (v, o = 0) => T[p + o].k === 'w' && T[p + o].v.toLowerCase() === v;
  const err = (t = T[p]) => new PhpError('parse', `syntax error, unexpected ${t.k === 'eof' ? 'end of file' : t.k === 'var' ? 'variable "$' + t.v + '"' : t.k === 'str' || t.k === 'istr' ? 'double-quoted string "' + t.v + '"' : 'token "' + t.v + '"'}`, t.line);
  const O = v => { if (!isO(v)) throw err(); p++; };
  const optO = v => (isO(v) ? (p++, true) : false);
  const optW = v => (isW(v) ? (p++, true) : false);
  const semi = () => { if (T[p].k === ';') { p++; return; } if (isO(';')) { p++; return; } if (T[p].k === 'html' || T[p].k === 'eof') return; throw err(); };

  function typeSkip() { let t = optO('?') ? '?' : ''; if (T[p].k === 'w') { t += T[p++].v; while ((isO('|') || isO('&')) && T[p + 1].k === 'w') { t += T[p].v + T[p + 1].v; p += 2; } } return t; }
  const PVIS = ['public', 'private', 'protected', 'readonly'];
  function params() {
    O('('); const ps = [];
    while (!isO(')')) {
      let promote = null, ro = false;
      while (T[p].k === 'w' && PVIS.includes(T[p].v.toLowerCase())) { const w = T[p++].v.toLowerCase(); if (w === 'readonly') ro = true; else promote = w; }
      if (ro && !promote) promote = 'public';
      let type = null; if (T[p].k === 'w' || isO('?')) type = typeSkip();
      const ref = optO('&'); const variadic = optO('...');
      const v = T[p]; if (v.k !== 'var') throw err(); p++;
      let def; if (optO('=')) def = expr();
      ps.push({ n: v.v, def, ref, variadic, promote, ro, type });
      if (!optO(',')) break;
    }
    O(')'); return ps;
  }
  function retType() { if (optO(':')) typeSkip(); }
  function classDecl(t) {
    let abstract = false; while (isW('abstract') || isW('final') || isW('readonly')) { if (isW('abstract')) abstract = true; p++; }
    const kind = T[p++].v.toLowerCase(); const name = T[p++].v; let parent = null; const ifaces = [];
    if (optW('extends')) { parent = T[p++].v; while (optO(',')) ifaces.push(T[p++].v); }
    if (optW('implements')) { do { ifaces.push(T[p++].v); } while (optO(',')); }
    O('{'); const consts = [], props = [], methods = [], traits = [];
    while (!isO('}')) {
      if (T[p].k === 'eof') throw err();
      if (optW('use')) { do { traits.push(T[p++].v); } while (optO(',')); semi(); continue; }
      let vis = 'public', st = false, abs = false, ro = false;
      while (T[p].k === 'w') { const m = T[p].v.toLowerCase(); if (m === 'public' || m === 'private' || m === 'protected') vis = m; else if (m === 'static') st = true; else if (m === 'abstract') abs = true; else if (m === 'readonly') ro = true; else if (m !== 'final' && m !== 'var') break; p++; }
      if (optW('const')) { if (T[p].k === 'w' && T[p + 1].k === 'w') p++; do { const n = T[p++].v; O('='); consts.push({ n, e: expr(), vis }); } while (optO(',')); semi(); continue; }
      if (optW('function')) { optO('&'); const line = T[p].line; const mname = T[p++].v; const ps = params(); retType(); let body = null; if (isO('{')) body = block(); else semi(); methods.push({ name: mname, params: ps, body, vis, st, abs: abs || !body, line }); continue; }
      let typed = false, type = null; if (T[p].k !== 'var') { type = typeSkip(); typed = true; }
      do { const v = T[p]; if (v.k !== 'var') throw err(); p++; let def; if (optO('=')) def = expr(); props.push({ n: v.v, def, vis, st, typed, ro, type }); } while (optO(','));
      semi();
    }
    p++;
    return { k: 'class', kind, name, parent, ifaces, abstract: abstract || kind === 'interface', consts, props, methods, traits, line: t.line };
  }
  function block() { // { ... } albo pojedyncza instrukcja
    if (optO('{')) { const b = []; while (!isO('}')) { if (T[p].k === 'eof') throw err(); b.push(stmt()); } p++; return b; }
    return [stmt()];
  }
  function altBlock(...ends) { const b = []; while (!ends.some(e => isW(e))) { if (T[p].k === 'eof') throw err(); b.push(stmt()); } return b; }
  function stmt() {
    const t = T[p];
    if (t.k === 'html') { p++; return { k: 'echo', l: [{ k: 'lit', v: t.v }], line: t.line }; }
    if (t.k === ';' || isO(';')) { p++; return { k: 'nop' }; }
    if (isO('{')) return { k: 'block', b: block() };
    if (t.k === 'w') {
      const w = t.v.toLowerCase();
      if (w === 'echo' || w === 'print') { p++; const l = [expr()]; while (optO(',')) l.push(expr()); if (!(T[p].k === ';' || isO(';') || T[p].k === 'html' || T[p].k === 'eof')) { const e2 = err(); e2.message += w === 'echo' ? ', expecting "," or ";"' : ', expecting ";"'; throw e2; } semi(); return { k: 'echo', l, line: t.line }; }
      if (w === 'if') {
        p++; O('('); const c = expr(); O(')');
        if (optO(':')) {
          const then = altBlock('elseif', 'else', 'endif'); const ifs = [[c, then]]; let els = null;
          for (;;) { if (optW('elseif')) { O('('); const c2 = expr(); O(')'); O(':'); ifs.push([c2, altBlock('elseif', 'else', 'endif')]); continue; } if (optW('else')) { if (isW('if')) { p++; O('('); const c2 = expr(); O(')'); O(':'); ifs.push([c2, altBlock('elseif', 'else', 'endif')]); continue; } O(':'); els = altBlock('endif'); } break; }
          p++; semi(); return { k: 'if', ifs, els };
        }
        const ifs = [[c, block()]]; let els = null;
        for (;;) {
          if (isW('elseif') || (isW('else') && isW('if', 1))) { p += isW('elseif') ? 1 : 2; O('('); const c2 = expr(); O(')'); ifs.push([c2, block()]); continue; }
          if (optW('else')) els = block();
          break;
        }
        return { k: 'if', ifs, els };
      }
      if (w === 'while') { p++; O('('); const c = expr(); O(')'); if (optO(':')) { const b = altBlock('endwhile'); p++; semi(); return { k: 'while', c, b }; } return { k: 'while', c, b: block() }; }
      if (w === 'do') { p++; const b = block(); if (!optW('while')) throw err(); O('('); const c = expr(); O(')'); semi(); return { k: 'dowhile', c, b }; }
      if (w === 'for') {
        p++; O('('); const ini = [], cond = [], step = [];
        if (!isO(';')) { ini.push(expr()); while (optO(',')) ini.push(expr()); } O(';');
        if (!isO(';')) { cond.push(expr()); while (optO(',')) cond.push(expr()); } O(';');
        if (!isO(')')) { step.push(expr()); while (optO(',')) step.push(expr()); } O(')');
        if (optO(':')) { const b = altBlock('endfor'); p++; semi(); return { k: 'for', ini, cond, step, b }; }
        return { k: 'for', ini, cond, step, b: block() };
      }
      if (w === 'foreach') {
        p++; O('('); const arr = expr(); if (!optW('as')) throw err();
        let kv = null, vv; let ref = optO('&'); vv = expr(); if (optO('=>')) { kv = vv; ref = optO('&'); vv = expr(); } O(')');
        if (optO(':')) { const b = altBlock('endforeach'); p++; semi(); return { k: 'foreach', arr, kv, vv, ref, b, line: t.line }; }
        return { k: 'foreach', arr, kv, vv, ref, b: block(), line: t.line };
      }
      if (w === 'switch') {
        p++; O('('); const e = expr(); O(')'); const alt = !isO('{'); if (alt) O(':'); else O('{');
        const cases = []; while (!(alt ? isW('endswitch') : isO('}'))) { let c = null; if (optW('case')) c = expr(); else if (!optW('default')) throw err(); if (!optO(':')) O(';'); const b = []; while (!isW('case') && !isW('default') && !(alt ? isW('endswitch') : isO('}'))) b.push(stmt()); cases.push({ c, b }); }
        p++; if (alt) semi(); return { k: 'switch', e, cases };
      }
      if (w === 'break' || w === 'continue') { p++; let n = 1; if (T[p].k === 'num') n = T[p++].v; semi(); return { k: w, n }; }
      if (w === 'return') { p++; let e = null; if (!isO(';') && T[p].k !== ';' && T[p].k !== 'eof') e = expr(); semi(); return { k: 'return', e }; }
      if (w === 'function' && (T[p + 1].k === 'w' || (isO('&', 1) && T[p + 2].k === 'w'))) {
        p++; optO('&'); const name = T[p++].v; const ps = params(); retType();
        const body = block(); return { k: 'fn', name, params: ps, body, line: t.line };
      }
      if (w === 'global') { p++; const l = []; do { l.push(T[p++].v); } while (optO(',')); semi(); return { k: 'global', l }; }
      if (w === 'static' && T[p + 1].k === 'var') { p++; const n = T[p++].v; let e = null; if (optO('=')) e = expr(); semi(); return { k: 'static', n, e }; }
      if (w === 'unset') { p++; O('('); const l = [expr()]; while (optO(',')) l.push(expr()); O(')'); semi(); return { k: 'unset', l }; }
      if (w === 'try') {
        p++; const b = block(); const catches = []; let fin = null;
        while (optW('catch')) { O('('); const types = [T[p++].v]; while (optO('|')) types.push(T[p++].v); let v = null; if (T[p].k === 'var') v = T[p++].v; O(')'); catches.push({ types, v, b: block() }); }
        if (optW('finally')) fin = block();
        return { k: 'try', b, catches, fin };
      }
      if (w === 'throw') { p++; const e = expr(); semi(); return { k: 'throw', e, line: t.line }; }
      if (w === 'declare') { p++; O('('); while (!isO(')')) p++; O(')'); semi(); return { k: 'nop' }; }
      if (w === 'namespace' || w === 'use') { while (!isO(';') && T[p].k !== ';') p++; semi(); return { k: 'nop' }; }
      if ((w === 'class' || w === 'interface' || w === 'trait') && T[p + 1].k === 'w' || ((w === 'abstract' || w === 'final' || w === 'readonly') && T[p + 1].k === 'w' && /^(class|abstract|final|readonly)$/i.test(T[p + 1].v))) return classDecl(t);
      if (w === 'const' && T[p + 1].k === 'w') { p++; const l = []; do { const n = T[p++].v; O('='); l.push({ n, e: expr() }); } while (optO(',')); semi(); return { k: 'gconst', l, line: t.line }; }
    }
    const e = expr(); semi(); return { k: 'expr', e, line: t.line };
  }
  // pierwszeństwo operatorów
  function expr() { return lowOr(); }
  function lowOr() { let a = lowXor(); while (isW('or')) { p++; a = { k: 'or', a, b: lowXor() }; } return a; }
  function lowXor() { let a = lowAnd(); while (isW('xor')) { p++; a = { k: 'xor', a, b: lowAnd() }; } return a; }
  function lowAnd() { let a = assign(); while (isW('and')) { p++; a = { k: 'and', a, b: assign() }; } return a; }
  const ASG = ['=', '+=', '-=', '*=', '/=', '.=', '%=', '**=', '??='];
  function assign() {
    const st = p; const a = ternary();
    if (T[p].k === 'op' && ASG.includes(T[p].v) && (a.k === 'var' || a.k === 'idx' || a.k === 'prop' || a.k === 'sprop' || a.k === 'list' || a.k === 'arr')) { const op = T[p++].v; if (op === '=' && isO('&')) p++; const b = assign(); return { k: 'assign', op, a, b, line: T[st].line }; }
    return a;
  }
  function ternary() {
    let c = coalesce();
    while (isO('?')) { p++; if (optO(':')) { c = { k: 'elvis', a: c, b: coalesce() }; continue; } const a = assign(); O(':'); const b = assign(); c = { k: 'tern', c, a, b }; }
    return c;
  }
  function coalesce() { const a = orE(); if (optO('??')) return { k: 'coal', a, b: coalesce() }; return a; }
  function orE() { let a = andE(); while (isO('||')) { p++; a = { k: 'or', a, b: andE() }; } return a; }
  function andE() { let a = bor(); while (isO('&&')) { p++; a = { k: 'and', a, b: bor() }; } return a; }
  function bor() { let a = band(); while (isO('|')) { p++; a = { k: 'bin', op: '|', a, b: band() }; } return a; }
  function band() { let a = eq(); while (isO('&') ) { p++; a = { k: 'bin', op: '&', a, b: eq() }; } return a; }
  function eq() { let a = rel(); while (['==', '!=', '===', '!==', '<>', '<=>'].some(o => isO(o))) { const op = T[p++].v; a = { k: 'bin', op: op === '<>' ? '!=' : op, a, b: rel() }; } return a; }
  function rel() { let a = concat(); while (['<', '>', '<=', '>='].some(o => isO(o))) { const op = T[p++].v; a = { k: 'bin', op, a, b: concat() }; } return a; }
  function concat() { let a = shift(); while (isO('.')) { p++; a = { k: 'bin', op: '.', a, b: shift() }; } return a; }
  function shift() { let a = add(); while (isO('<<') || isO('>>')) { const op = T[p++].v; a = { k: 'bin', op, a, b: add() }; } return a; }
  function add() { let a = mul(); while (isO('+') || isO('-')) { const op = T[p++].v; a = { k: 'bin', op, a, b: mul() }; } return a; }
  function mul() { let a = inst(); while (isO('*') || isO('/') || isO('%')) { const op = T[p++].v; a = { k: 'bin', op, a, b: inst() }; } return a; }
  function inst() { let a = unary(); while (isW('instanceof')) { p++; const c = T[p++].v; a = { k: 'instof', a, c }; } return a; }
  function unary() {
    if (optO('!')) return { k: 'not', a: unary() };
    if (optO('-')) return { k: 'neg', a: unary() };
    if (optO('+')) return { k: 'pos', a: unary() };
    if (optO('@')) return { k: 'silence', a: unary() };
    if (isO('++') || isO('--')) { const op = T[p++].v; return { k: 'pre', op, a: unary() }; }
    if (isO('(') && T[p + 1].k === 'w' && /^(int|integer|float|double|string|bool|boolean|array)$/i.test(T[p + 1].v) && isO(')', 2)) { const ty = T[p + 1].v.toLowerCase(); p += 3; return { k: 'cast', ty, a: unary() }; }
    if (isW('new')) { p++; const ct = T[p++]; const c = ct.k === 'var' ? null : ct.v; const cv = ct.k === 'var' ? { k: 'var', n: ct.v } : null; const args = isO('(') ? argList() : []; return { k: 'new', c, cv, args, line: ct.line }; }
    if (isW('print')) { p++; return { k: 'print', a: assign() }; }
    if (isW('clone')) { p++; return { k: 'clone', a: unary(), line: T[p - 1].line }; }
    return pow();
  }
  function pow() { const a = postfix(); if (optO('**')) return { k: 'bin', op: '**', a, b: unary() }; return a; }
  function argList() { O('('); const l = []; while (!isO(')')) { if (optO('...')) { l.push({ k: 'spread', a: expr() }); if (!optO(',')) break; continue; } if (T[p].k === 'w' && isO(':', 1) && !isO('::', 1)) p += 2; l.push(expr()); if (!optO(',')) break; } O(')'); return l; }
  function postfix() {
    let a = primary();
    for (;;) {
      if (isO('[')) { p++; if (optO(']')) { a = { k: 'idx', a, i: null }; continue; } const i = expr(); O(']'); a = { k: 'idx', a, i }; continue; }
      if (isO('{') && a.k === 'var' && false) continue;
      if (isO('->') || isO('?->')) { const ns = T[p].v === '?->'; p++; let name; if (T[p].k === 'w') name = T[p++].v; else if (T[p].k === 'var') { name = { k: 'var', n: T[p++].v }; } else throw err(); if (isO('(')) { a = { k: 'mcall', o: a, m: name, args: argList(), ns, line: T[p - 1].line }; continue; } a = { k: 'prop', o: a, n: name, ns }; continue; }
      if (isO('::')) { p++; const c = a.k === 'const' ? a.n : null; const co = c === null ? a : null; const n = T[p];
        if (n.k === 'var') { p++; a = { k: 'sprop', c, co, n: n.v, line: n.line }; continue; }
        p++;
        if (isO('(')) { a = { k: 'scall', c, co, m: n.v, args: argList(), line: n.line }; continue; }
        if (n.v.toLowerCase() === 'class') { a = { k: 'clsname', c, co }; continue; }
        a = { k: 'cconst', c, co, n: n.v, line: n.line }; continue; }
      if (isO('++') || isO('--')) { const op = T[p++].v; a = { k: 'post', op, a }; continue; }
      if (isO('(') && (a.k === 'var' || a.k === 'closure' || a.k === 'idx' || a.k === 'prop')) { a = { k: 'dcall', f: a, args: argList(), line: T[p - 1].line }; continue; }
      return a;
    }
  }
  function primary() {
    const t = T[p];
    if (t.k === 'var') { p++; return { k: 'var', n: t.v, line: t.line }; }
    if (t.k === 'num') { p++; return { k: 'lit', v: t.v, flt: t.flt }; }
    if (t.k === 'str') { p++; return { k: 'lit', v: t.v }; }
    if (t.k === 'istr') { p++; return interp(t.v, t.line); }
    if (isO('(')) { p++; const e = expr(); O(')'); return e; }
    if (isO('[')) { p++; const items = []; while (!isO(']')) { if (optO('...')) { items.push({ spread: expr() }); } else { let k = null, v = expr(); if (optO('=>')) { k = v; v = expr(); } items.push({ k, v }); } if (!optO(',')) break; } O(']'); return { k: 'arr', items }; }
    if (optO('&')) return primary();
    if (t.k === 'w') {
      const w = t.v.toLowerCase(); p++;
      if (w === 'true') return { k: 'lit', v: true }; if (w === 'false') return { k: 'lit', v: false }; if (w === 'null') return { k: 'lit', v: null };
      if (w === 'array' && isO('(')) { p++; const items = []; while (!isO(')')) { let k = null, v = expr(); if (optO('=>')) { k = v; v = expr(); } items.push({ k, v }); if (!optO(',')) break; } O(')'); return { k: 'arr', items }; }
      if (w === 'list' && isO('(')) { p++; const items = []; while (!isO(')')) { items.push(isO(',') ? null : expr()); if (!optO(',')) break; } O(')'); return { k: 'list', items }; }
      if (w === 'match' && isO('(')) { O('('); const subj = expr(); O(')'); O('{'); const arms = []; while (!isO('}')) { let conds = null; if (optW('default')) { } else { conds = [expr()]; while (optO(',')) { if (isO('=>')) break; conds.push(expr()); } } O('=>'); arms.push({ conds, e: expr() }); if (!optO(',')) break; } O('}'); return { k: 'match', subj, arms, line: t.line }; }
      if (w === 'isset') { const l = argList(); return { k: 'isset', l }; }
      if (w === 'empty') { const l = argList(); return { k: 'empty', a: l[0] }; }
      if (w === 'exit' || w === 'die') { let a = null; if (isO('(')) { const l = argList(); a = l[0] || null; } return { k: 'exit', a }; }
      if ((w === 'static') && (isW('function') || isW('fn'))) { return primary(); }
      if (w === 'function' || w === 'fn') { const ps = params(); const uses = []; if (optW('use')) { O('('); while (!isO(')')) { optO('&'); uses.push(T[p++].v); if (!optO(',')) break; } O(')'); } retType(); if (w === 'fn') { O('=>'); const e = expr(); return { k: 'closure', params: ps, body: [{ k: 'return', e }], uses: null }; } return { k: 'closure', params: ps, body: block(), uses }; }
      if (w === 'include' || w === 'require' || w === 'include_once' || w === 'require_once') { const e = expr(); return { k: 'include', e, kw: w, line: t.line }; }
      if (isO('(')) return { k: 'call', n: t.v, args: argList(), line: t.line };
      return { k: 'const', n: t.v, line: t.line };
    }
    throw err();
  }
  // "Tekst $zmienna {$tab['x']} $tab[klucz] $obj->pole"
  function interp(s, line) {
    const parts = []; let buf = ''; let i = 0;
    const flush = () => { if (buf) { parts.push({ k: 'lit', v: buf }); buf = ''; } };
    while (i < s.length) {
      const c = s[i];
      if (c === '\\') { const d = s[i + 1]; const map = { n: '\n', t: '\t', r: '\r', v: '\v', e: '\x1b', f: '\f', '\\': '\\', $: '$', '"': '"', '0': '\0' }; if (d in map) { buf += map[d]; i += 2; continue; } if (d === 'u' && s[i + 2] === '{') { const e = s.indexOf('}', i); buf += String.fromCodePoint(parseInt(s.slice(i + 3, e), 16)); i = e + 1; continue; } if (d === 'x') { const m = /^[0-9a-f]{1,2}/i.exec(s.slice(i + 2)); if (m) { buf += String.fromCharCode(parseInt(m[0], 16)); i += 2 + m[0].length; continue; } } buf += c; i++; continue; }
      if (c === '{' && s[i + 1] === '$') { let depth = 0, j = i; for (; j < s.length; j++) { if (s[j] === '{') depth++; else if (s[j] === '}') { depth--; if (!depth) break; } } flush(); const sub = parse('<?php ' + s.slice(i + 1, j) + ';'); parts.push(sub.body[0].e); i = j + 1; continue; }
      if (c === '$' && /[A-Za-z_\u0080-\uffff]/.test(s[i + 1] || '')) {
        flush(); const m = /^\$([A-Za-z_\u0080-\uffff][\w\u0080-\uffff]*)/.exec(s.slice(i)); let node = { k: 'var', n: m[1], line }; i += m[0].length;
        if (s[i] === '[') { const e = s.indexOf(']', i); let key = s.slice(i + 1, e); if (/^['"]/.test(key)) throw new PhpError('parse', 'syntax error, unexpected string content "", expecting "-" or identifier or variable or number', line); let kn; if (/^-?\d+$/.test(key)) kn = { k: 'lit', v: +key }; else if (key[0] === '$') kn = { k: 'var', n: key.slice(1) }; else kn = { k: 'lit', v: key.replace(/^'|'$/g, '') }; node = { k: 'idx', a: node, i: kn }; i = e + 1; }
        else if (s[i] === '-' && s[i + 1] === '>' && /[A-Za-z_]/.test(s[i + 2] || '')) { const m2 = /^->([A-Za-z_]\w*)/.exec(s.slice(i)); node = { k: 'prop', o: node, n: m2[1] }; i += m2[0].length; }
        parts.push(node); continue;
      }
      buf += c; i++;
    }
    flush();
    if (!parts.length) return { k: 'lit', v: '' };
    if (parts.length === 1 && parts[0].k === 'lit') return parts[0];
    return { k: 'interp', parts };
  }
  const body = []; while (T[p].k !== 'eof') body.push(stmt());
  return { body };
}

/* ---------- konwersje typów PHP ---------- */
const isInt = v => typeof v === 'number' && Number.isInteger(v) && !(v instanceof Number) && !v.__f;
function fltStr(v) {
  if (!isFinite(v)) return isNaN(v) ? 'NAN' : v > 0 ? 'INF' : '-INF';
  if (Object.is(v, -0)) return '-0';
  let s = String(+v.toPrecision(14)); if (/e/.test(s)) { s = s.replace(/e\+?/, 'E+').replace('E+-', 'E-'); }
  return s;
}
// liczby zmiennoprzecinkowe trzymamy jako obiekt { f: number }, żeby 5.0 różniło się od 5
class F { constructor(v) { this.f = v; } valueOf() { return this.f; } }
const fl = v => new F(v);
const numOf = v => (v instanceof F ? v.f : v);
function toStr(v) {
  if (v === null || v === undefined) return '';
  if (v === true) return '1'; if (v === false) return '';
  if (v instanceof F) return fltStr(v.f);
  if (typeof v === 'number') return String(v);
  if (v instanceof PArr) return 'Array';
  if (v instanceof PObj) { if (v.toStringFn) return v.toStringFn(); if (v.cls === 'stdClass' || !v.p.message) throw new PhpError('fatal', `Uncaught Error: Object of class ${v.cls} could not be converted to string`); return v.p.message; }
  return String(v);
}
function toNum(v, warn) {
  if (v === null || v === undefined || v === false) return 0;
  if (v === true) return 1;
  if (typeof v === 'number' || v instanceof F) return v;
  if (v instanceof PArr) throw new PhpError('fatal', 'Uncaught TypeError: Unsupported operand types: array + int');
  const s = String(v).trim(); const m = /^[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?/i.exec(s);
  if (!m) { if (warn) warn(`A non-numeric value encountered`); return 0; }
  if (m[0].length !== s.length && warn) warn(`A non-numeric value encountered`);
  return /[.e]/i.test(m[0]) ? fl(+m[0]) : +m[0];
}
function truthy(v) { if (v instanceof F) return v.f !== 0; if (v instanceof PArr) return v.size > 0; return !!v && v !== '0'; }
const isNumericStr = s => typeof s === 'string' && /^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i.test(s);
function looseEq(a, b) {
  if (a instanceof F) a = a.f; if (b instanceof F) b = b.f;
  if (a === null && b === null) return true;
  if (typeof a === 'boolean' || typeof b === 'boolean' || a === null || b === null) return truthy(a) === truthy(b);
  if (typeof a === 'number' && typeof b === 'number') return a === b;
  if (typeof a === 'number' && typeof b === 'string') return isNumericStr(b) ? a === +b : String(a) === b;
  if (typeof b === 'number' && typeof a === 'string') return isNumericStr(a) ? b === +a : String(b) === a;
  if (typeof a === 'string' && typeof b === 'string') return isNumericStr(a) && isNumericStr(b) ? +a === +b : a === b;
  if (a instanceof PArr && b instanceof PArr) return a.size === b.size && a.keys().every(k => b.has(k) && looseEq(a.get(k), b.get(k)));
  if (a instanceof PObj && b instanceof PObj) return a === b || (a.cls === b.cls && Object.keys(a.p).length === Object.keys(b.p).length && Object.keys(a.p).every(k => k in b.p && looseEq(a.p[k], b.p[k])));
  return a === b;
}
function strictEq(a, b) { if (a instanceof F && b instanceof F) return a.f === b.f; if (a instanceof F || b instanceof F) return false; if (a instanceof PArr && b instanceof PArr) return a.size === b.size && a.keys().every((k, i) => b.keys()[i] === k && strictEq(a.get(k), b.get(k))); return a === b; }
function cmpVals(a, b) {
  if (typeof a === 'string' && typeof b === 'string' && !(isNumericStr(a) && isNumericStr(b))) return a < b ? -1 : a > b ? 1 : 0;
  if (a === null && typeof b === 'string') return b === '' ? 0 : -1;
  const x = numOf(typeof a === 'string' ? toNum(a) : a === null || typeof a === 'boolean' ? +!!a : a), y = numOf(typeof b === 'string' ? toNum(b) : b === null || typeof b === 'boolean' ? +!!b : b);
  return x < y ? -1 : x > y ? 1 : 0;
}

/* ---------- interpreter ---------- */
function run(code, o = {}) {
  const out = []; let ast;
  const file = o.file || FILE;
  const env = { vars: new Map(), statics: new Map() };
  const globals = env;
  const funcs = new Map();
  const srv = o.srv;
  let curLine = 1; let silent = 0;
  const echo = s => out.push(s);
  const notice = (kind, msg, line) => { if (silent) return; echo(`<br />\n<b>${kind}</b>:  ${msg} in <b>${file}</b> on line <b>${line || curLine}</b><br />\n`); };
  const warnFn = msg => notice('Warning', msg);
  const fatal = (msg, line) => new PhpError('fatal', msg, line || curLine);
  // superglobale
  const deepP = v => (Array.isArray(v) ? PArr.from(v.map(deepP)) : v && typeof v === 'object' && !(v instanceof PArr) ? PArr.assoc(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deepP(x)]))) : v);
  const mk = o2 => deepP(o2 || {});
  globals.vars.set('_GET', mk(o.get)); globals.vars.set('_POST', mk(o.post));
  const req = PArr.assoc(Object.assign({}, o.get || {}, o.post || {})); globals.vars.set('_REQUEST', req);
  globals.vars.set('_SERVER', mk({ REQUEST_METHOD: o.post ? 'POST' : 'GET', PHP_SELF: '/kapi/index.php', SCRIPT_NAME: '/kapi/index.php', SERVER_NAME: 'localhost', HTTP_HOST: 'localhost', REQUEST_URI: '/kapi/index.php', SERVER_SOFTWARE: 'Apache/2.4.58 (Win64) OpenSSL/3.1.3 PHP/8.2.12', DOCUMENT_ROOT: 'C:/xampp/htdocs' }));
  globals.vars.set('_COOKIE', mk(o.cookie)); if (o.sessionAlways) globals.vars.set('_SESSION', mk(o.session)); globals.vars.set('_FILES', new PArr());
  globals.vars.set('GLOBALS', new PArr());

  try { ast = parse(code); }
  catch (e) { if (e instanceof PhpError) { return { html: `<br />\n<b>Parse error</b>:  ${e.message} in <b>${file}</b> on line <b>${e.line}</b><br />\n`, err: { kind: 'parse', msg: e.message, line: e.line } }; } throw e; }
  for (const s of ast.body) if (s.k === 'fn') funcs.set(s.name.toLowerCase(), s);
  const classes = new Map(), pendingClasses = new Map(), included = new Set(); let objId = 0;
  for (const s of ast.body) if (s.k === 'class') pendingClasses.set(s.name.toLowerCase(), s);

  // --- zmienne i l-wartości ---
  function getVar(scope, n, line) { if (n === 'this') { if (!scope.thisObj) throw fatal('Uncaught Error: Using $this when not in object context', line); return scope.thisObj; } if (!scope.vars.has(n)) { notice('Warning', `Undefined variable $${n}`, line); return null; } return scope.vars.get(n); }
  function ref(scope, e, create) {
    // zwraca { get(), set(v) } dla l-wartości
    if (e.k === 'var') return { get: () => (scope.vars.has(e.n) ? scope.vars.get(e.n) : undefined), set: v => scope.vars.set(e.n, v) };
    if (e.k === 'idx') {
      const base = ref(scope, e.a, true);
      const cont = () => { let a = base.get(); if (a === undefined || a === null || a === '') { a = new PArr(); base.set(a); } return a; };
      return {
        get: () => { const a = base.get(); if (!(a instanceof PArr)) return undefined; if (e.i === null) return undefined; return a.get(ev(scope, e.i)); },
        set: v => { const a = cont(); if (typeof a === 'string') throw fatal('Uncaught Error: [] operator not supported for strings'); if (!(a instanceof PArr)) throw fatal('Uncaught Error: Cannot use a scalar value as an array'); if (e.i === null) a.push(v); else a.set(ev(scope, e.i), v); },
      };
    }
    if (e.k === 'prop') { const obj = ev(scope, e.o); const n = typeof e.n === 'string' ? e.n : toStr(ev(scope, e.n)); return { get: () => (obj instanceof PObj ? obj.p[n] : undefined), set: v => { if (!(obj instanceof PObj)) throw fatal(`Uncaught Error: Attempt to assign property "${n}" on ${typeName(obj)}`); propWrite(scope, obj, n, v); } }; }
    if (e.k === 'sprop') { const own = spropOwner(scope, e); return { get: () => own.statics.get(e.n), set: v => own.statics.set(e.n, v) }; }
    throw fatal('Uncaught Error: Cannot assign to this expression');
  }
  const copyVal = v => (v instanceof PArr ? v.copy() : v);
  function assignTo(scope, target, v) {
    if (target.k === 'list' || target.k === 'arr') {
      const items = target.k === 'list' ? target.items.map((x, i) => x && { k: null, v: x, i }) : target.items.map((x, i) => ({ k: x.k, v: x.v, i }));
      items.forEach((it, i) => { if (!it) return; const key = it.k ? ev(scope, it.k) : i; assignTo(scope, it.v, v instanceof PArr ? copyVal(v.get(key)) ?? null : null); });
      return v;
    }
    ref(scope, target, true).set(copyVal(v)); return v;
  }
  function arith(op, a, b) {
    if (op === '.') return toStr(a) + toStr(b);
    if (op === '+' && a instanceof PArr && b instanceof PArr) { const r = a.copy(); for (const k of b.keys()) if (!r.has(k)) r.set(k, b.get(k)); return r; }
    const x = toNum(a, warnFn), y = toNum(b, warnFn);
    const flt = x instanceof F || y instanceof F; const X = numOf(x), Y = numOf(y);
    switch (op) {
      case '+': return flt ? fl(X + Y) : X + Y;
      case '-': return flt ? fl(X - Y) : X - Y;
      case '*': return flt ? fl(X * Y) : X * Y;
      case '/': { if (Y === 0) throw fatal('Uncaught DivisionByZeroError: Division by zero'); const r = X / Y; return Number.isInteger(r) && !flt ? r : fl(r); }
      case '%': { const xi = Math.trunc(X), yi = Math.trunc(Y); if (yi === 0) throw fatal('Uncaught DivisionByZeroError: Modulo by zero'); return xi % yi; }
      case '**': { const r = Math.pow(X, Y); return flt || Y < 0 || !Number.isInteger(r) ? fl(r) : r; }
      case '<<': return X << Y; case '>>': return X >> Y; case '&': return X & Y; case '|': return X | Y;
    }
  }
  // tryb niestriktny PHP: int → float, liczba → string, napis liczbowy → int/float; inaczej TypeError
  function coerce(type, v, what) {
    if (!type) return v; let t = type.toLowerCase(); const nullable = t[0] === '?'; if (nullable) t = t.slice(1);
    if (v === null && (nullable || /\bnull\b|mixed/.test(t))) return v;
    const types = t.split('|');
    const ok = x => types.some(tt => tt === 'mixed' || (tt === 'int' && typeof x === 'number') || (tt === 'float' && x instanceof F) || (tt === 'string' && typeof x === 'string') || (tt === 'bool' && typeof x === 'boolean') || (tt === 'array' && x instanceof PArr) || (tt === 'callable' && (x && x.closure || typeof x === 'string')) || (tt === 'object' && x instanceof PObj) || (tt === 'iterable' && x instanceof PArr) || (tt === 'true' && x === true) || (tt === 'false' && x === false) || (x instanceof PObj && isA(x, tt)));
    if (ok(v)) return v;
    if (types.includes('float') && typeof v === 'number') return fl(v);
    if (typeof v === 'string' && isNumericStr(v)) { if (types.includes('int') && /^\s*[+-]?\d+\s*$/.test(v)) return +v; if (types.includes('float')) return fl(+v); if (types.includes('int') && Number.isInteger(+v)) return +v; }
    if (types.includes('int') && v instanceof F && Number.isInteger(v.f)) return v.f;
    if (types.includes('string') && (typeof v === 'number' || v instanceof F)) return toStr(v);
    if (types.includes('bool') && (typeof v === 'number' || typeof v === 'string' || v instanceof F)) return truthy(v);
    if ((types.includes('int') || types.includes('float')) && typeof v === 'boolean') return types.includes('int') ? +v : fl(+v);
    throw fatal(`Uncaught TypeError: ${what(typeName(v))}`);
  }
  let depth = 0, pwSeq = 0;
  function callUser(fn, args, line, ctx) {
    if (++depth > 300) { depth = 0; throw fatal('Allowed memory size of 134217728 bytes exhausted (tried to allocate 262144 bytes)', line); }
    try { return callUser0(fn, args, line, ctx); } finally { depth = Math.max(0, depth - 1); }
  }
  function callUser0(fn, args, line, ctx) {
    ctx = ctx || fn.ctx || {};
    const scope = { vars: new Map(), statics: fn.__statics || (fn.__statics = new Map()), fname: fn.name, thisObj: ctx.thisObj || null, cls: ctx.cls || null, lateCls: ctx.lateCls || ctx.cls || null };
    if (fn.closureVars) for (const [k, v] of fn.closureVars) scope.vars.set(k, v);
    fn.params.forEach((pp, i) => {
      if (pp.variadic) { scope.vars.set(pp.n, PArr.from(args.slice(i).map(x => copyVal(x.v)))); return; }
      if (i < args.length && pp.type && !pp.ref) args[i] = { v: coerce(pp.type, args[i].v, g => `${fn.name || '{closure}'}(): Argument #${i + 1} ($${pp.n}) must be of type ${pp.type}, ${g} given, called in ${file} on line ${line}`) };
      if (i < args.length) { if (pp.ref && args[i].__ref) { scope.refs = scope.refs || {}; scope.refs[pp.n] = args[i].__ref; scope.vars.set(pp.n, args[i].__ref.get()); } else scope.vars.set(pp.n, copyVal(args[i].v)); }
      else if (pp.def !== undefined) scope.vars.set(pp.n, ev(scope, pp.def));
      else throw fatal(`Uncaught ArgumentCountError: Too few arguments to function ${fn.name || '{closure}'}(), ${args.length} passed in ${file} on line ${line} and ${fn.params.some(x => x.def !== undefined) ? 'at least' : 'exactly'} ${fn.params.filter(x => x.def === undefined && !x.variadic).length} expected`, line);
      if (pp.promote && scope.thisObj) { const o2 = scope.thisObj; o2.vis[pp.n] = { vis: pp.promote, owner: scope.cls, ro: pp.ro, typed: true, type: pp.type }; o2.p[pp.n] = scope.vars.get(pp.n); }
    });
    try { execBlock(scope, fn.body); }
    catch (r) { if (r instanceof Ret) { syncRefs(scope); return r.v; } throw r; }
    syncRefs(scope);
    return null;
  }
  function syncRefs(scope) { if (scope.refs) for (const [n, r] of Object.entries(scope.refs)) r.set(scope.vars.get(n)); }
  function evArgs(scope, args) { return args.flatMap(a => { if (a.k === 'spread') { const s2 = ev(scope, a.a); return s2 instanceof PArr ? s2.vals().map(v => ({ v })) : []; } const v = ev(scope, a); const r = (a.k === 'var' || a.k === 'idx') ? ref(scope, a) : null; return { v, __ref: r }; }); }


  /* ---------- klasy i obiekty ---------- */
  const BUILTIN_EXC = { exception: 'throwable', error: 'throwable', errorexception: 'exception', invalidargumentexception: 'logicexception', logicexception: 'exception', domainexception: 'logicexception', lengthexception: 'logicexception', outofrangeexception: 'logicexception', badfunctioncallexception: 'logicexception', badmethodcallexception: 'badfunctioncallexception', runtimeexception: 'exception', rangeexception: 'runtimeexception', overflowexception: 'runtimeexception', underflowexception: 'runtimeexception', unexpectedvalueexception: 'runtimeexception', outofboundsexception: 'runtimeexception', jsonexception: 'exception', typeerror: 'error', valueerror: 'error', arithmeticerror: 'error', divisionbyzeroerror: 'arithmeticerror', argumentcounterror: 'typeerror', mysqli_sql_exception: 'runtimeexception' };
  const EXC_NAME = {}; for (const k of Object.keys(BUILTIN_EXC)) EXC_NAME[k] = k.replace(/(^|_)(\w)/g, (m, a, b) => a + b.toUpperCase()).replace(/exception$/i, 'Exception').replace(/error$/i, 'Error').replace('Invalidargument', 'InvalidArgument').replace('Outofrange', 'OutOfRange').replace('Badfunctioncall', 'BadFunctionCall').replace('Badmethodcall', 'BadMethodCall').replace('Unexpectedvalue', 'UnexpectedValue').replace('Outofbounds', 'OutOfBounds').replace('Divisionbyzero', 'DivisionByZero').replace('Argumentcount', 'ArgumentCount').replace('Json', 'Json').replace('Mysqli_sql_Exception', 'mysqli_sql_exception');
  const parentOf = d => (d && d.parent ? classes.get(d.parent.toLowerCase()) || null : null);
  function declare(d) {
    const k = d.name.toLowerCase();
    if (classes.has(k)) { if (classes.get(k) === d) return; throw fatal(`Cannot declare class ${d.name}, because the name is already in use`, d.line); }
    for (const dep of [d.parent, ...d.ifaces, ...d.traits].filter(Boolean)) { const dk = dep.toLowerCase(); if (!classes.has(dk) && !(dk in BUILTIN_EXC) && dk !== 'throwable' && dk !== 'countable' && dk !== 'stringable' && dk !== 'jsonserializable') { const pd = pendingClasses.get(dk); if (pd && pd !== d) declare(pd); else throw fatal(`Uncaught Error: ${d.traits.includes(dep) ? 'Trait' : d.ifaces.includes(dep) ? 'Interface' : 'Class'} "${dep}" not found`, d.line); } }
    d.lc = k; d.statics = new Map(); d.mmap = new Map(); d.cmap = new Map();
    for (const tn of d.traits) { const td = classes.get(tn.toLowerCase()); for (const m of td.methods) d.mmap.set(m.name.toLowerCase(), Object.assign({}, m, { owner: d })); d.props = td.props.concat(d.props); }
    for (const m of d.methods) { m.owner = d; d.mmap.set(m.name.toLowerCase(), m); }
    classes.set(k, d);
    for (const c of d.consts) d.cmap.set(c.n, { e: c.e, v: undefined });
    for (const pr of d.props) if (pr.st) d.statics.set(pr.n, pr.def !== undefined ? ev(clsScope(d), pr.def) : null);
    if (d.kind === 'class' && !d.abstract) { const miss = abstractMissing(d); if (miss.length) throw fatal(`Class ${d.name} contains ${miss.length} abstract method${miss.length > 1 ? 's' : ''} and must therefore be declared abstract or implement the remaining methods (${miss.join(', ')})`, d.line); }
  }
  const clsScope = d => ({ vars: new Map(), statics: new Map(), cls: d, lateCls: d });
  function findMethod(d, lc) { for (let c = d; c; c = parentOf(c)) { const m = c.mmap.get(lc); if (m) return m; } return null; }
  function ancestors(name) {
    const out = new Set();
    const add = n => { if (!n) return; const k = n.replace(/^\\/, '').toLowerCase(); if (out.has(k)) return; out.add(k); const d = classes.get(k); if (d) { add(d.parent); d.ifaces.forEach(add); } else if (k in BUILTIN_EXC) add(BUILTIN_EXC[k]); };
    add(name); return out;
  }
  const isA = (obj, t) => obj instanceof PObj && ancestors(obj.cls).has(String(t).replace(/^\\/, '').toLowerCase());
  function abstractMissing(d) {
    const need = new Map();
    const walkI = n => { const x = classes.get(n.toLowerCase()); if (!x) return; x.methods.forEach(m => need.set(m.name.toLowerCase(), x.name + '::' + m.name)); if (x.parent) walkI(x.parent); x.ifaces.forEach(walkI); };
    const chain = []; for (let c = d; c; c = parentOf(c)) chain.unshift(c);
    for (const c of chain) { c.ifaces.forEach(walkI); c.methods.forEach(m => { if (m.abs) need.set(m.name.toLowerCase(), c.name + '::' + m.name); }); }
    return [...need].filter(([lc]) => { const m = findMethod(d, lc); return !m || m.abs; }).map(x => x[1]);
  }
  function classConst(d, n, line) {
    for (let c = d; c; c = parentOf(c)) {
      const x = c.cmap.get(n); if (x) { if (x.v === undefined) x.v = ev(clsScope(c), x.e); return x.v; }
      for (const i of c.ifaces) { const id = classes.get(i.toLowerCase()); if (id) { try { return classConst(id, n, line); } catch (e) { } } }
    }
    throw fatal(`Uncaught Error: Undefined constant ${d.name}::${n}`, line);
  }
  function clsRef(scope, name, line) {
    const l = name.replace(/^\\/, '').toLowerCase(); let d;
    if (l === 'self') d = scope.cls; else if (l === 'static') d = scope.lateCls || scope.cls; else if (l === 'parent') { d = parentOf(scope.cls); if (!d && scope.cls) throw fatal(`Uncaught Error: Cannot use "parent" when current class scope has no parent`, line); }
    else d = classes.get(l) || (pendingClasses.get(l) && (declare(pendingClasses.get(l)), classes.get(l)));
    if (!d) { if (l === 'self' || l === 'static' || l === 'parent') throw fatal(`Uncaught Error: Cannot use "${l}" when no class scope is active`, line); throw fatal(`Uncaught Error: Class "${name}" not found`, line); }
    return d;
  }
  function canAccess(scope, owner, vis) {
    if (vis === 'public' || !owner) return true; const c = scope.cls; if (!c) return false;
    if (vis === 'private') return c === owner;
    return ancestors(c.name).has(owner.lc) || ancestors(owner.name).has(c.lc);
  }
  const fromWhere = scope => (scope.cls ? 'scope ' + scope.cls.name : 'global scope');
  function propWrite(scope, obj, n, v) {
    const vi = obj.vis && obj.vis[n];
    if (vi) {
      if (!canAccess(scope, vi.owner, vi.vis)) throw fatal(`Uncaught Error: Cannot ${vi.ro ? 'modify' : 'access'} ${vi.vis} property ${obj.cls}::$${n}`);
      if (vi.ro && (n in obj.p || scope.cls !== vi.owner)) throw fatal(`Uncaught Error: Cannot modify readonly property ${obj.cls}::$${n}`);
      if (vi.type) v = coerce(vi.type, v, g => `Cannot assign ${g} to property ${obj.cls}::$${n} of type ${vi.type}`);
    } else if (obj.ucls && !(n in obj.p)) notice('Deprecated', `Creation of dynamic property ${obj.cls}::$${n} is deprecated`);
    obj.p[n] = v;
  }
  function spropOwner(scope, e) {
    const d = e.co ? objCls(ev(scope, e.co), e.line) : clsRef(scope, e.c, e.line);
    for (let c = d; c; c = parentOf(c)) if (c.statics.has(e.n)) { const pr = c.props.find(x => x.st && x.n === e.n); if (pr && !canAccess(scope, c, pr.vis)) throw fatal(`Uncaught Error: Cannot access ${pr.vis} property ${d.name}::$${e.n}`, e.line); return c; }
    throw fatal(`Uncaught Error: Access to undeclared static property ${d.name}::$${e.n}`, e.line);
  }
  const objCls = (o2, line) => { if (o2 instanceof PObj && o2.ucls) return o2.ucls; if (typeof o2 === 'string') return clsRef(globals, o2, line); throw fatal('Uncaught Error: Cannot access class constant on non-object', line); };
  function callMethod(obj, m, args, line, lateCls) {
    if (m.abs) throw fatal(`Uncaught Error: Cannot call abstract method ${m.owner.name}::${m.name}()`, line);
    const fn = { name: m.owner.name + '::' + m.name, params: m.params, body: m.body, __statics: m.__statics || (m.__statics = new Map()) };
    return callUser(fn, args, line, { thisObj: obj, cls: m.owner, lateCls: lateCls || (obj ? obj.ucls : m.owner) });
  }
  function newUser(d, args, line) {
    if (d.kind === 'interface') throw fatal(`Uncaught Error: Cannot instantiate interface ${d.name}`, line);
    if (d.kind === 'trait') throw fatal(`Uncaught Error: Cannot instantiate trait ${d.name}`, line);
    if (d.abstract) throw fatal(`Uncaught Error: Cannot instantiate abstract class ${d.name}`, line);
    const obj = new PObj(d.name, {}); obj.ucls = d; obj.id = ++objId; obj.vis = {};
    const chain = []; for (let c = d; c; c = parentOf(c)) chain.unshift(c);
    const exc = ancestors(d.name).has('throwable');
    if (exc) { obj.p.message = ''; obj.p.code = 0; obj.p.line = line || curLine; excMethods(obj); for (const n of ['message', 'code', 'line']) obj.vis[n] = { vis: 'protected', owner: null, hidden: n === 'line' }; }
    const order = [];
    for (const c of chain) { for (const pr of c.props) if (!pr.st) { order.push(pr.n); if (pr.def !== undefined) obj.p[pr.n] = coerce(pr.type, ev(clsScope(c), pr.def), g => `Cannot use ${g} as default value for property ${c.name}::$${pr.n} of type ${pr.type}`); else if (!pr.typed) obj.p[pr.n] = null; obj.vis[pr.n] = { vis: pr.vis, owner: c, ro: pr.ro, typed: pr.typed, type: pr.type }; } const ct = c.mmap.get('__construct'); if (ct && ct.owner === c) ct.params.forEach(pp => { if (pp.promote) order.push(pp.n); }); }
    const toS = findMethod(d, '__tostring'); if (toS) obj.toStringFn = () => toStr(callMethod(obj, toS, [], curLine));
    const ctor = findMethod(d, '__construct');
    if (ctor) callMethod(obj, ctor, args, line);
    else if (exc) { if (args[0]) obj.p.message = toStr(args[0].v); if (args[1]) obj.p.code = args[1].v; }
    const np = {}; for (const k of order) if (k in obj.p) np[k] = obj.p[k]; for (const k of Object.keys(obj.p)) if (!(k in np)) np[k] = obj.p[k]; obj.p = np;
    return obj;
  }
  function ev(scope, e) {
    switch (e.k) {
      case 'lit': return e.flt ? fl(e.v) : e.v;
      case 'interp': return e.parts.map(x => toStr(ev(scope, x))).join('');
      case 'var': { if (e.line) curLine = e.line; const v = getVar(scope, e.n, e.line); return v === undefined ? null : v; }
      case 'idx': {
        const a = ev(scope, e.a);
        if (e.i === null) throw fatal('Uncaught Error: Cannot use [] for reading');
        const k = ev(scope, e.i);
        if (a instanceof PArr) { if (!a.has(k)) { notice('Warning', `Undefined array key ${typeof a.key(k) === 'number' ? a.key(k) : '"' + a.key(k) + '"'}`); return null; } return a.get(k); }
        if (typeof a === 'string') { const i = Math.trunc(numOf(toNum(k))); const ch = [...a]; const j = i < 0 ? ch.length + i : i; if (j < 0 || j >= ch.length) { notice('Warning', `Uninitialized string offset ${i}`); return ''; } return ch[j]; }
        if (a === null) { notice('Warning', `Trying to access array offset on value of type null`); return null; }
        if (a instanceof PObj && a.cls === 'mysqli_result') throw fatal('Uncaught Error: Cannot use object of type mysqli_result as array');
        notice('Warning', `Trying to access array offset on value of type ${typeName(a)}`); return null;
      }
      case 'prop': {
        const obj = ev(scope, e.o); const n = typeof e.n === 'string' ? e.n : toStr(ev(scope, e.n));
        if (obj === null && e.ns) return null;
        if (!(obj instanceof PObj)) { notice('Warning', `Attempt to read property "${n}" on ${typeName(obj)}`); return null; }
        if (obj.getter) { const g = obj.getter(n); if (g !== undefined) return g; }
        const vi = obj.vis && obj.vis[n];
        if (vi) { if (!canAccess(scope, vi.owner, vi.vis) && !(vi.owner === null && scope.cls && isA(obj, scope.cls.name))) throw fatal(`Uncaught Error: Cannot access ${vi.vis} property ${obj.cls}::$${n}`); if (vi.typed && !(n in obj.p)) throw fatal(`Uncaught Error: Typed property ${vi.owner.name}::$${n} must not be accessed before initialization`); }
        if (!(n in obj.p)) { notice('Warning', `Undefined property: ${obj.cls}::$${n}`); return null; }
        return obj.p[n];
      }
      case 'arr': { const a = new PArr(); for (const it of e.items) { if (it.spread) { const s = ev(scope, it.spread); if (s instanceof PArr) s.vals().forEach(v => a.push(v)); continue; } const v = copyVal(ev(scope, it.v)); if (it.k) a.set(ev(scope, it.k), v); else a.push(v); } return a; }
      case 'assign': {
        if (e.line) curLine = e.line;
        if (e.op === '=') return assignTo(scope, e.a, ev(scope, e.b));
        const r = ref(scope, e.a); let cur = r.get();
        if (e.op === '??=') { if (cur !== undefined && cur !== null) return cur; const v = ev(scope, e.b); r.set(v); return v; }
        if (cur === undefined) { if (e.a.k === 'var') notice('Warning', `Undefined variable $${e.a.n}`); cur = null; }
        const v = arith(e.op.slice(0, -1), cur, ev(scope, e.b)); r.set(v); return v;
      }
      case 'bin': {
        const a = ev(scope, e.a), b = ev(scope, e.b);
        switch (e.op) {
          case '==': return looseEq(a, b); case '!=': return !looseEq(a, b);
          case '===': return strictEq(a, b); case '!==': return !strictEq(a, b);
          case '<': return cmpVals(a, b) < 0; case '>': return cmpVals(a, b) > 0; case '<=': return cmpVals(a, b) <= 0; case '>=': return cmpVals(a, b) >= 0;
          case '<=>': return cmpVals(a, b);
        }
        return arith(e.op, a, b);
      }
      case 'and': return truthy(ev(scope, e.a)) && truthy(ev(scope, e.b));
      case 'or': return truthy(ev(scope, e.a)) || truthy(ev(scope, e.b));
      case 'xor': return truthy(ev(scope, e.a)) !== truthy(ev(scope, e.b));
      case 'not': return !truthy(ev(scope, e.a));
      case 'neg': { const v = toNum(ev(scope, e.a), warnFn); return v instanceof F ? fl(-v.f) : -v; }
      case 'pos': return toNum(ev(scope, e.a), warnFn);
      case 'silence': { silent++; try { return ev(scope, e.a); } finally { silent--; } }
      case 'tern': return truthy(ev(scope, e.c)) ? ev(scope, e.a) : ev(scope, e.b);
      case 'elvis': { const v = ev(scope, e.a); return truthy(v) ? v : ev(scope, e.b); }
      case 'coal': { silent++; let v; try { v = ev(scope, e.a); } finally { silent--; } return v === null || v === undefined ? ev(scope, e.b) : v; }
      case 'pre': case 'post': {
        const r = ref(scope, e.a); let cur = r.get(); if (cur === undefined) cur = null;
        let nv; if (cur === null) nv = e.op === '++' ? 1 : null; else { const n = toNum(cur); nv = n instanceof F ? fl(n.f + (e.op === '++' ? 1 : -1)) : n + (e.op === '++' ? 1 : -1); }
        r.set(nv); return e.k === 'pre' ? nv : cur;
      }
      case 'cast': { const v = ev(scope, e.a); switch (e.ty) { case 'int': case 'integer': return Math.trunc(numOf(toNum(v))); case 'float': case 'double': return fl(numOf(toNum(v))); case 'string': return toStr(v); case 'bool': case 'boolean': return truthy(v); case 'array': return v instanceof PArr ? v : v === null ? new PArr() : PArr.from([v]); } return v; }
      case 'isset': return e.l.every(x => { silent++; try { const v = issetVal(scope, x); return v !== null && v !== undefined; } finally { silent--; } });
      case 'empty': { silent++; try { const v = issetVal(scope, e.a); return v === null || v === undefined || !truthy(v); } finally { silent--; } }
      case 'exit': { const v = e.a ? ev(scope, e.a) : null; if (typeof v === 'string') echo(v); throw new Exit(v); }
      case 'print': echo(toStr(ev(scope, e.a))); return 1;
      case 'const': { const n = e.n.toUpperCase(); const C = { PHP_EOL: '\n', PHP_VERSION: '8.2.12', PHP_INT_MAX: 9223372036854775807, M_PI: fl(Math.PI), MYSQLI_ASSOC: 1, MYSQLI_NUM: 2, MYSQLI_BOTH: 3, E_ALL: 32767, PHP_OS: 'WINNT', SORT_STRING: 2, SORT_NUMERIC: 1, SORT_REGULAR: 0, JSON_PRETTY_PRINT: 128, JSON_UNESCAPED_UNICODE: 256, ENT_QUOTES: 3, FILE_APPEND: 8, FILE_IGNORE_NEW_LINES: 2, FILE_SKIP_EMPTY_LINES: 4, LOCK_EX: 2, INPUT_POST: 1, INPUT_GET: 2, E_USER_ERROR: 256, E_USER_WARNING: 512, E_USER_NOTICE: 1024, PHP_SESSION_ACTIVE: 2, PHP_SESSION_NONE: 1, PHP_FLOAT_EPSILON: fl(Number.EPSILON), PHP_INT_MIN: -9223372036854775808, M_E: fl(Math.E), M_SQRT2: fl(Math.SQRT2), PHP_ROUND_HALF_UP: 1, COUNT_RECURSIVE: 1, ARRAY_FILTER_USE_KEY: 2, ARRAY_FILTER_USE_BOTH: 1, MYSQLI_REPORT_OFF: 0, MYSQLI_REPORT_ERROR: 1, MYSQLI_REPORT_STRICT: 2, MYSQLI_REPORT_ALL: 255, STR_PAD_LEFT: 0, STR_PAD_RIGHT: 1, STR_PAD_BOTH: 2, FILTER_VALIDATE_EMAIL: 274, PATHINFO_DIRNAME: 1, PATHINFO_BASENAME: 2, PATHINFO_EXTENSION: 4, PATHINFO_FILENAME: 8, PASSWORD_DEFAULT: '2y', PASSWORD_BCRYPT: '2y', FILTER_VALIDATE_INT: 257, FILTER_VALIDATE_FLOAT: 259, FILTER_VALIDATE_URL: 273, FILTER_VALIDATE_BOOLEAN: 258, FILTER_VALIDATE_BOOL: 258, FILTER_NULL_ON_FAILURE: 134217728, FILTER_DEFAULT: 516, PHP_INT_MIN: -9223372036854775808, M_E: fl(Math.E) }; if (n in C) return C[n]; if (scope.consts && e.n in scope.consts) return scope.consts[e.n]; if (globals.consts && e.n in globals.consts) return globals.consts[e.n]; throw fatal(`Uncaught Error: Undefined constant "${e.n}"`, e.line); }
      case 'call': if (e.line) curLine = e.line; return callFn(scope, e.n, e.args, e.line);
      case 'dcall': { const f = ev(scope, e.f); if (f && f.closure) return callUser(f.closure, evArgs(scope, e.args), e.line); if (typeof f === 'string') return callFn(scope, f, e.args, e.line); throw fatal('Uncaught Error: Value not callable'); }
      case 'closure': { const c = { name: '{closure}', params: e.params, body: e.body, ctx: { thisObj: scope.thisObj, cls: scope.cls, lateCls: scope.lateCls } }; if (e.uses) c.closureVars = new Map(e.uses.map(u => [u, copyVal(scope.vars.get(u))])); else c.closureVars = new Map(scope.vars); return { closure: c }; }
      case 'mcall': { if (e.line) curLine = e.line; const obj = ev(scope, e.o); if (obj === null && e.ns) return null; const mname = typeof e.m === 'string' ? e.m : toStr(ev(scope, e.m)); if (!(obj instanceof PObj)) throw fatal(`Uncaught Error: Call to a member function ${mname}() on ${typeName(obj)}`, e.line);
        if (obj.ucls) { const um = findMethod(obj.ucls, mname.toLowerCase()); if (um) { if (!canAccess(scope, um.owner, um.vis)) throw fatal(`Uncaught Error: Call to ${um.vis} method ${obj.cls}::${um.name}() from ${fromWhere(scope)}`, e.line); return callMethod(um.st ? null : obj, um, evArgs(scope, e.args), e.line, obj.ucls); } if (obj.p[mname] && obj.p[mname].closure) return callUser(obj.p[mname].closure, evArgs(scope, e.args), e.line); if (!(obj.methods && obj.methods[mname.toLowerCase()])) throw fatal(`Uncaught Error: Call to undefined method ${obj.cls}::${mname}()`, e.line); }
        e = Object.assign({}, e, { m: mname });
        const m = obj.methods && obj.methods[e.m.toLowerCase()]; if (!m) throw fatal(`Uncaught Error: Call to undefined method ${obj.cls}::${e.m}()`, e.line); return m(evArgs(scope, e.args), e.line); }
      case 'new': {
        if (e.line) curLine = e.line;
        let cn = e.c; if (e.cv) { const cvv = ev(scope, e.cv); if (cvv instanceof PObj) cn = cvv.cls; else cn = toStr(cvv); }
        const l = cn.replace(/^\\/, '').toLowerCase();
        const d = (l === 'self' || l === 'static' || l === 'parent') ? clsRef(scope, cn, e.line) : (classes.get(l) || (pendingClasses.has(l) ? (declare(pendingClasses.get(l)), classes.get(l)) : null));
        const a = evArgs(scope, e.args);
        if (d) return newUser(d, a, e.line);
        return newObj(cn, a.map(x => x.v), a);
      }
      case 'scall': {
        if (e.line) curLine = e.line;
        const l = (e.c || '').toLowerCase();
        if (l === 'parent' && scope.cls && !parentOf(scope.cls) && scope.cls.parent && ancestors(scope.cls.parent).has('throwable')) {
          const a = evArgs(scope, e.args); const me = scope.thisObj;
          if (e.m.toLowerCase() === '__construct' && me) { if (a[0]) me.p.message = toStr(a[0].v); if (a[1]) me.p.code = a[1].v; return null; }
          if (me && me.methods && me.methods[e.m.toLowerCase()]) return me.methods[e.m.toLowerCase()](a);
          throw fatal(`Uncaught Error: Call to undefined method ${scope.cls.parent}::${e.m}()`, e.line);
        }
        const d = e.co ? objCls(ev(scope, e.co), e.line) : clsRef(scope, e.c, e.line);
        const m = findMethod(d, e.m.toLowerCase());
        if (!m) throw fatal(`Uncaught Error: Call to undefined method ${d.name}::${e.m}()`, e.line);
        if (!canAccess(scope, m.owner, m.vis)) throw fatal(`Uncaught Error: Call to ${m.vis} method ${d.name}::${m.name}() from ${fromWhere(scope)}`, e.line);
        const args = evArgs(scope, e.args);
        if (m.st) return callMethod(null, m, args, e.line, (l === 'parent' || l === 'self') ? (scope.lateCls || d) : d);
        if (scope.thisObj && isA(scope.thisObj, d.name)) return callMethod(scope.thisObj, m, args, e.line, scope.lateCls);
        throw fatal(`Uncaught Error: Non-static method ${d.name}::${m.name}() cannot be called statically`, e.line);
      }
      case 'sprop': { const own = spropOwner(scope, e); return own.statics.get(e.n); }
      case 'match': { const v = ev(scope, e.subj); for (const arm of e.arms) { if (arm.conds === null) continue; if (arm.conds.some(c => strictEq(v, ev(scope, c)))) return ev(scope, arm.e); } const d = e.arms.find(x => x.conds === null); if (d) return ev(scope, d.e); throw fatal(`Uncaught UnhandledMatchError: Unhandled match case ${typeof v === 'string' ? JSON.stringify(v) : toStr(v)}`, e.line); }
      case 'cconst': { const d = e.co ? objCls(ev(scope, e.co), e.line) : clsRef(scope, e.c, e.line); return classConst(d, e.n, e.line); }
      case 'clsname': { if (e.co) { const v = ev(scope, e.co); return v instanceof PObj ? v.cls : toStr(v); } const l = e.c.toLowerCase(); return (l === 'self' || l === 'static' || l === 'parent') ? clsRef(scope, e.c).name : e.c.replace(/^\\/, ''); }
      case 'clone': {
        const v = ev(scope, e.a); if (!(v instanceof PObj)) throw fatal('Uncaught Error: __clone method called on non-object', e.line);
        const c = new PObj(v.cls, {}); for (const [k, x] of Object.entries(v.p)) c.p[k] = copyVal(x);
        c.ucls = v.ucls; c.vis = v.vis; c.id = ++objId; if (v.methods) excMethods(c);
        if (v.ucls) { const ts = findMethod(v.ucls, '__tostring'); if (ts) c.toStringFn = () => toStr(callMethod(c, ts, [], curLine)); const cl = findMethod(v.ucls, '__clone'); if (cl) callMethod(c, cl, [], e.line); }
        return c;
      }
      case 'instof': { const v = ev(scope, e.a); if (!(v instanceof PObj)) return false; const l = e.c.toLowerCase(); const cn = (l === 'self' || l === 'static' || l === 'parent') ? clsRef(scope, e.c).name : e.c; return isA(v, cn); }
      case 'include': { const f = toStr(ev(scope, e.e)); const fn0 = f.replace(/^.*[\\/]/, ''); const src = (o.files && o.files[fn0] !== undefined) ? o.files[fn0] : fs[fn0]; if (src === undefined) { const kw = e.kw || 'include'; if (/^require/.test(kw)) { notice('Warning', `${kw}(${f}): Failed to open stream: No such file or directory`, e.line); throw fatal(`Uncaught Error: Failed opening required '${f}' (include_path='C:\\xampp\\php\\PEAR')`, e.line); } notice('Warning', `${kw}(${f}): Failed to open stream: No such file or directory`, e.line); notice('Warning', `${kw}(): Failed opening '${f}' for inclusion (include_path='C:\\xampp\\php\\PEAR')`, e.line); return false; } if (/_once$/.test(e.kw || '') && included.has(f)) return true; const sub = parse(src); for (const s of sub.body) { if (s.k === 'fn') { const nm = s.name.toLowerCase(); if (funcs.has(nm)) throw fatal(`Cannot redeclare ${s.name}() (previously declared in C:\\xampp\\htdocs\\kapi\\${fn0}:${funcs.get(nm).line || 1})`, s.line); funcs.set(nm, s); } if (s.k === 'class') pendingClasses.set(s.name.toLowerCase(), s); } included.add(f); execBlock(scope, sub.body); return 1; }
      case 'list': throw fatal('Uncaught Error: Cannot use list() outside assignment');
    }
    throw fatal('KapiPHP: unsupported expression ' + e.k);
  }
  function issetVal(scope, e) {
    if (e.k === 'var') return scope.vars.get(e.n);
    if (e.k === 'idx') { const a = issetVal(scope, e.a); if (a instanceof PArr) return a.get(ev(scope, e.i)); if (typeof a === 'string') { const i = numOf(toNum(ev(scope, e.i))); return i < a.length ? a[i] : null; } return null; }
    if (e.k === 'prop') { const o2 = issetVal(scope, e.o); return o2 instanceof PObj ? (o2.getter && o2.getter(e.n) !== undefined ? o2.getter(e.n) : o2.p[e.n]) : null; }
    return ev(scope, e);
  }
  const typeName = v => (v === null || v === undefined ? 'null' : typeof v === 'boolean' ? 'bool' : v instanceof F ? 'float' : typeof v === 'number' ? 'int' : typeof v === 'string' ? 'string' : v instanceof PArr ? 'array' : v instanceof PObj ? v.cls : 'mixed');

  // --- instrukcje ---
  function execBlock(scope, list) { for (const s of list) exec(scope, s); }
  function loopBody(scope, b) { try { execBlock(scope, b); } catch (x) { if (x instanceof Brk) { if (x.n > 1) throw new Brk(x.n - 1); return 'break'; } if (x instanceof Cont) { if (x.n > 1) throw new Cont(x.n - 1); return 'cont'; } throw x; } return null; }
  let steps = 0; const MAXSTEPS = o.maxSteps || 2e6;
  const tick = () => { if (++steps > MAXSTEPS) throw fatal('Maximum execution time of 30 seconds exceeded'); };
  function exec(scope, s) {
    if (s.line) curLine = s.line;
    switch (s.k) {
      case 'nop': case 'fn': return;
      case 'class': declare(s); return;
      case 'gconst': globals.consts = globals.consts || {}; for (const c of s.l) { if (c.n in globals.consts) { notice('Warning', `Constant ${c.n} already defined`, s.line); continue; } globals.consts[c.n] = ev(scope, c.e); } return;
      case 'echo': for (const e of s.l) echo(toStr(ev(scope, e))); return;
      case 'expr': ev(scope, s.e); return;
      case 'block': execBlock(scope, s.b); return;
      case 'if': for (const [c, b] of s.ifs) if (truthy(ev(scope, c))) { execBlock(scope, b); return; } if (s.els) execBlock(scope, s.els); return;
      case 'while': while (truthy(ev(scope, s.c))) { tick(); const r = loopBody(scope, s.b); if (r === 'break') break; } return;
      case 'dowhile': do { tick(); const r = loopBody(scope, s.b); if (r === 'break') break; } while (truthy(ev(scope, s.c))); return;
      case 'for': for (s.ini.forEach(e => ev(scope, e)); s.cond.length ? s.cond.map(e => ev(scope, e)).map(truthy).pop() : true; s.step.forEach(e => ev(scope, e))) { tick(); const r = loopBody(scope, s.b); if (r === 'break') break; } return;
      case 'foreach': {
        const a = ev(scope, s.arr);
        if (a instanceof PObj && a.iter) { for (const [k, v] of a.iter()) { tick(); if (s.kv) assignTo(scope, s.kv, k); assignTo(scope, s.vv, v); const r = loopBody(scope, s.b); if (r === 'break') break; } return; }
        if (!(a instanceof PArr)) { notice('Warning', `foreach() argument must be of type array|object, ${typeName(a)} given`, s.line); return; }
        const src = s.ref ? a : a.copy();
        for (const k of src.keys()) {
          tick(); if (s.kv) assignTo(scope, s.kv, k);
          assignTo(scope, s.vv, src.get(k));
          const r = loopBody(scope, s.b);
          if (s.ref) { const v = ref(scope, s.vv).get(); const arrRef = ref(scope, s.arr); const real = arrRef.get(); if (real instanceof PArr) real.set(k, v); }
          if (r === 'break') break;
        }
        return;
      }
      case 'switch': { const v = ev(scope, s.e); let on = false; try { for (const c of s.cases) { if (!on && (c.c === null ? false : looseEq(v, ev(scope, c.c)))) on = true; if (on) execBlock(scope, c.b); } if (!on) { const d = s.cases.findIndex(c => c.c === null); if (d >= 0) for (let i = d; i < s.cases.length; i++) execBlock(scope, s.cases[i].b); } } catch (x) { if (x instanceof Brk) { if (x.n > 1) throw new Brk(x.n - 1); return; } if (x instanceof Cont) { if (x.n > 1) throw new Cont(x.n - 1); return; } throw x; } return; }
      case 'break': throw new Brk(s.n);
      case 'continue': throw new Cont(s.n);
      case 'return': throw new Ret(s.e ? ev(scope, s.e) : null);
      case 'global': for (const n of s.l) { if (!globals.vars.has(n)) globals.vars.set(n, null); scope.vars.set(n, globals.vars.get(n)); scope.refs = scope.refs || {}; scope.refs[n] = { get: () => globals.vars.get(n), set: v => globals.vars.set(n, v) }; } return;
      case 'static': { if (!scope.statics.has(s.n)) scope.statics.set(s.n, s.e ? ev(scope, s.e) : null); scope.vars.set(s.n, scope.statics.get(s.n)); scope.refs = scope.refs || {}; scope.refs[s.n] = { get: () => null, set: v => scope.statics.set(s.n, v) }; return; }
      case 'unset': for (const e of s.l) { if (e.k === 'var') scope.vars.delete(e.n); else if (e.k === 'idx') { const a = ev(scope, e.a); if (a instanceof PArr) a.del(ev(scope, e.i)); } } return;
      case 'try': {
        try { execBlock(scope, s.b); }
        catch (x) {
          let obj = null;
          if (x instanceof Thrown) obj = x.obj; else if (x instanceof PhpError && x.cls) obj = new PObj(x.cls, { message: x.msgOnly || x.message, code: x.code || 0 });
          else if (x instanceof PhpError && x.kind === 'fatal' && /^Uncaught (\w+): /.test(x.message)) { const mm = /^Uncaught (\w+): ([\s\S]*)$/.exec(x.message); obj = new PObj(mm[1], { message: mm[2], code: 0, line: x.line }); }
          else throw x;
          const c = s.catches.find(c2 => c2.types.some(t => isA(obj, t)));
          if (!c) throw x;
          excMethods(obj);
          if (c.v) scope.vars.set(c.v, obj);
          execBlock(scope, c.b);
        } finally { if (s.fin) execBlock(scope, s.fin); }
        return;
      }
      case 'throw': { const v = ev(scope, s.e); throw new Thrown(v, s.line); }
    }
    throw fatal('KapiPHP: unsupported statement ' + s.k);
  }
  function excMethods(obj) { obj.methods = { getmessage: () => obj.p.message, getcode: () => obj.p.code || 0, getline: () => obj.p.line || curLine, getfile: () => file }; return obj; }
  function newObj(cls, args, rawArgs) {
    const c = cls.toLowerCase();
    if (c === 'mysqli') return mysqliConnect(args[0], args[1], args[2], args[3]);
    if (c in BUILTIN_EXC && c !== 'mysqli_sql_exception') { const ob = excMethods(new PObj(EXC_NAME[c] || cls, { message: toStr(args[0] ?? ''), code: args[1] || 0, line: curLine })); ob.id = ++objId; return ob; }
    if (c === 'stdclass') return new PObj('stdClass', {});
    if (c === 'datetime' || c === 'datetimeimmutable') { const src = args[0] === undefined || args[0] === null ? 'now' : toStr(args[0]); const ts = relTime(src || 'now', nowTs()); if (ts === false) throw fatal(`Uncaught Exception: DateTime::__construct(): Failed to parse time string (${src}) at position 0 (${src[0] || ''}): The timezone could not be found in the database`); return mkDateTime(ts, c === 'datetime' ? 'DateTime' : 'DateTimeImmutable'); }
    if (c === 'dateinterval') return mkInterval(toStr(args[0]));
    throw fatal(`Uncaught Error: Class "${cls}" not found`);
  }
  const srvNow = () => (srv ? srv.now() : K.parseDT('2026-06-15 10:00:00'));
  /* ---------- daty: strtotime z formatami względnymi, DateTime, DateInterval ---------- */
  const tsOf = t => Math.floor(Date.UTC(t.y, t.mo - 1, t.d, t.h || 0, t.mi || 0, t.s || 0) / 1000);
  const nowTs = () => tsOf(srvNow());
  function relTime(str, base) {
    let s = String(str).trim().toLowerCase(); let d = new Date(base * 1000);
    const m0 = /^(\d{4}-\d{1,2}-\d{1,2}(?:[ t]\d{1,2}:\d{2}(?::\d{2})?)?|\d{1,2}\.\d{1,2}\.\d{4})/.exec(s);
    if (m0) { let src = m0[1]; const pm = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(src); if (pm) src = `${pm[3]}-${pm[2]}-${pm[1]}`; const t = K.parseDT(src.replace('t', ' ')); if (!t) return false; d = new Date(tsOf(t) * 1000); s = s.slice(m0[1].length).trim(); }
    const U = { sec: 1, second: 1, min: 60, minute: 60, hour: 3600, day: 86400, week: 604800, fortnight: 1209600 };
    const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const midnight = () => d.setUTCHours(0, 0, 0, 0);
    while (s) {
      let m;
      if ((m = /^(now)\b/.exec(s))) { }
      else if ((m = /^(today|midnight)\b/.exec(s))) midnight();
      else if ((m = /^noon\b/.exec(s))) d.setUTCHours(12, 0, 0, 0);
      else if ((m = /^tomorrow\b/.exec(s))) { midnight(); d.setUTCDate(d.getUTCDate() + 1); }
      else if ((m = /^yesterday\b/.exec(s))) { midnight(); d.setUTCDate(d.getUTCDate() - 1); }
      else if ((m = /^(first|last) day of (next|last|previous|this) month\b/.exec(s))) { const k = m[2] === 'next' ? 1 : m[2] === 'this' ? 0 : -1; d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + k); if (m[1] === 'last') d.setUTCDate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()); midnight(); }
      else if ((m = /^(next|last|previous|this)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(s))) { const w = WD.indexOf(m[2]); const cur = d.getUTCDay(); let diff = w - cur; if (m[1] === 'next') { if (diff <= 0) diff += 7; } else if (m[1] === 'last' || m[1] === 'previous') { if (diff >= 0) diff -= 7; } else if (diff < 0) diff += 7; midnight(); d.setUTCDate(d.getUTCDate() + diff); }
      else if ((m = /^(next|last) (day|week|month|year)\b/.exec(s))) { const n = m[1] === 'next' ? 1 : -1; if (m[2] === 'month') d.setUTCMonth(d.getUTCMonth() + n); else if (m[2] === 'year') d.setUTCFullYear(d.getUTCFullYear() + n); else d.setTime(d.getTime() + n * U[m[2]] * 1000); }
      else if ((m = /^([+-]?\s*\d+)\s*(sec|second|min|minute|hour|day|week|fortnight|month|year)s?(\s+ago)?\b/.exec(s))) { let n = parseInt(m[1].replace(/\s/g, ''), 10); if (m[3]) n = -n; if (m[2] === 'month') d.setUTCMonth(d.getUTCMonth() + n); else if (m[2] === 'year') d.setUTCFullYear(d.getUTCFullYear() + n); else d.setTime(d.getTime() + n * U[m[2]] * 1000); }
      else if ((m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\b/.exec(s))) d.setUTCHours(+m[1], +m[2], +(m[3] || 0), 0);
      else return false;
      s = s.slice(m[0].length).trim();
    }
    return Math.floor(d.getTime() / 1000);
  }
  const compOf = ts => { const d = new Date(ts * 1000); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() }; };
  function mkInterval(spec) {
    const iv = new PObj('DateInterval', { y: 0, m: 0, d: 0, h: 0, i: 0, s: 0, f: fl(0), invert: 0, days: false }); iv.id = ++objId;
    if (spec) { const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(spec); if (!m) throw fatal(`Uncaught Exception: DateInterval::__construct(): Unknown or bad format (${spec})`); iv.p.y = +(m[1] || 0); iv.p.m = +(m[2] || 0); iv.p.d = +(m[4] || 0) + 7 * +(m[3] || 0); iv.p.h = +(m[5] || 0); iv.p.i = +(m[6] || 0); iv.p.s = +(m[7] || 0); }
    iv.methods = { format: a => toStr(a[0].v).replace(/%([%aRrYyMmDdHhIiSs])/g, (x, c) => ({ '%': '%', a: iv.p.days === false ? '(unknown)' : String(iv.p.days), R: iv.p.invert ? '-' : '+', r: iv.p.invert ? '-' : '', Y: String(iv.p.y).padStart(4, '0'), y: String(iv.p.y), M: String(iv.p.m).padStart(2, '0'), m: String(iv.p.m), D: String(iv.p.d).padStart(2, '0'), d: String(iv.p.d), H: String(iv.p.h).padStart(2, '0'), h: String(iv.p.h), I: String(iv.p.i).padStart(2, '0'), i: String(iv.p.i), S: String(iv.p.s).padStart(2, '0'), s: String(iv.p.s) })[c]) };
    return iv;
  }
  function addInterval(ts, iv, sign) { const d = new Date(ts * 1000); const k = sign * (iv.p.invert ? -1 : 1); d.setUTCFullYear(d.getUTCFullYear() + k * iv.p.y); d.setUTCMonth(d.getUTCMonth() + k * iv.p.m); d.setUTCDate(d.getUTCDate() + k * iv.p.d); d.setTime(d.getTime() + k * (iv.p.h * 3600 + iv.p.i * 60 + iv.p.s) * 1000); return Math.floor(d.getTime() / 1000); }
  function diffTs(a, b) {
    const iv = mkInterval(null); let x = a, y = b; if (b < a) { iv.p.invert = 1; x = b; y = a; }
    const A = compOf(x), B = compOf(y);
    let yy = B.y - A.y, mm = B.mo - A.mo, dd = B.d - A.d, hh = B.h - A.h, ii = B.mi - A.mi, ss = B.s - A.s;
    if (ss < 0) { ss += 60; ii--; } if (ii < 0) { ii += 60; hh--; } if (hh < 0) { hh += 24; dd--; }
    if (dd < 0) { dd += new Date(Date.UTC(B.y, B.mo - 1, 0)).getUTCDate(); mm--; } if (mm < 0) { mm += 12; yy--; }
    Object.assign(iv.p, { y: yy, m: mm, d: dd, h: hh, i: ii, s: ss, days: Math.floor((y - x) / 86400) });
    return iv;
  }
  function mkDateTime(ts, cls = 'DateTime') {
    const o2 = new PObj(cls, {}); o2.id = ++objId; o2.ts = ts; const self = () => o2;
    const imm = cls === 'DateTimeImmutable'; const ret = nts => { if (imm) return mkDateTime(nts, cls); o2.ts = nts; return o2; };
    o2.methods = {
      format: a => phpDate(toStr(a[0].v), compOf(o2.ts)),
      gettimestamp: () => o2.ts,
      modify: a => { const r = relTime(toStr(a[0].v), o2.ts); if (r === false) { notice('Warning', `DateTime::modify(): Failed to parse time string (${toStr(a[0].v)}) at position 0`); return false; } return ret(r); },
      add: a => ret(addInterval(o2.ts, a[0].v, 1)), sub: a => ret(addInterval(o2.ts, a[0].v, -1)),
      diff: a => diffTs(o2.ts, a[0].v.ts),
      setdate: a => { const c = compOf(o2.ts); return ret(tsOf({ y: numOf(a[0].v), mo: numOf(a[1].v), d: numOf(a[2].v), h: c.h, mi: c.mi, s: c.s })); },
      settime: a => { const c = compOf(o2.ts); return ret(tsOf({ y: c.y, mo: c.mo, d: c.d, h: numOf(a[0].v), mi: numOf(a[1].v), s: a[2] ? numOf(a[2].v) : 0 })); },
    };
    o2.p = {}; o2.getter = n => (n === 'date' ? phpDate('Y-m-d H:i:s.000000', compOf(o2.ts)) : undefined);
    return o2;
  }


  /* ---------- mysqli ---------- */
  let lastConn = null;
  const mysqliErr = (e) => { const x = new PhpError('fatal', `Uncaught mysqli_sql_exception: ${e.message}`, curLine, 'mysqli_sql_exception'); x.msgOnly = e.message; x.code = e.code; return x; };
  function mysqliConnect(host, user, pass, db) {
    host = host === null || host === undefined ? 'localhost' : toStr(host); if (host === '127.0.0.1') host = 'localhost';
    if (!srv) throw fatal('KapiPHP: brak serwera bazy danych');
    if (!/^localhost(:3306)?$/i.test(host)) { const e = new K.SqlError(2002, 'HY000', 'php_network_getaddresses: getaddrinfo for ' + host + ' failed: Nieznany host.'); throw mysqliErr(e); }
    let sess; try { sess = srv.session({ user: toStr(user ?? 'root'), host: 'localhost', pass: toStr(pass ?? ''), db: db ? toStr(db) : undefined }); }
    catch (e) { if (e instanceof K.SqlError) throw mysqliErr(e); throw e; }
    const conn = new PObj('mysqli', { connect_error: null, connect_errno: 0, error: '', errno: 0, affected_rows: 0, insert_id: 0, host_info: 'localhost via TCP/IP', server_info: K.VERSION });
    conn.sess = sess; conn.open = true;
    conn.getter = n => (n === 'affected_rows' ? conn.aff : n === 'insert_id' ? sess.lastId : n === 'error' ? (conn.lastErr || '') : n === 'errno' ? (conn.lastErrno || 0) : undefined);
    conn.methods = {
      query: (a) => mQuery(conn, toStr(a[0].v)),
      close: () => { conn.open = false; return true; },
      real_escape_string: a => escStr(toStr(a[0].v)), escape_string: a => escStr(toStr(a[0].v)),
      set_charset: () => true, select_db: a => { try { sess.query('USE `' + toStr(a[0].v) + '`'); return true; } catch (e) { throw mysqliErr(e); } },
      prepare: a => mPrepare(conn, toStr(a[0].v)),
      begin_transaction: () => (sess.query('START TRANSACTION'), true), commit: () => (sess.query('COMMIT'), true), rollback: () => (sess.query('ROLLBACK'), true),
      multi_query: a => { const r = sess.script(toStr(a[0].v)); const bad = r.find(x => x.err); if (bad) throw mysqliErr(bad.err); return true; },
    };
    lastConn = conn; return conn;
  }
  const escStr = s => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\0/g, '\\0');
  function needConn(conn) { if (!(conn instanceof PObj) || conn.cls !== 'mysqli') throw fatal(`Uncaught TypeError: mysqli_query(): Argument #1 ($mysql) must be of type mysqli, ${typeName(conn)} given`); if (!conn.open) throw fatal('Uncaught Error: mysqli object is already closed'); }
  function mQuery(conn, sql) {
    needConn(conn);
    let r;
    try { r = conn.sess.query(sql); } catch (e) { if (e instanceof K.SqlError) { conn.lastErr = e.message; conn.lastErrno = e.code; throw mysqliErr(e); } throw e; }
    conn.lastErr = ''; conn.lastErrno = 0;
    if (r.cols && r.cols.length) { conn.aff = r.rows.length; return mkResult(r); }
    conn.aff = r.affected || 0; return true;
  }
  const phpVal = v => (v === null || v === undefined ? null : K.fmtVal(v)); // mysqli zwraca napisy
  function mkResult(r) {
    const res = new PObj('mysqli_result', { num_rows: r.rows.length, field_count: r.cols.length });
    res.r = r; res.pos = 0;
    const rowAssoc = row => { const a = new PArr(); r.cols.forEach((c, i) => a.set(c.name, phpVal(row[i]))); return a; };
    const rowNum = row => PArr.from(row.map(phpVal));
    const rowBoth = row => { const a = new PArr(); r.cols.forEach((c, i) => { a.set(i, phpVal(row[i])); a.set(c.name, phpVal(row[i])); }); return a; };
    const next = f => { if (res.pos >= r.rows.length) return null; return f(r.rows[res.pos++]); };
    res.methods = {
      fetch_assoc: () => next(rowAssoc), fetch_row: () => next(rowNum),
      fetch_array: a => { const m = a[0] ? numOf(a[0].v) : 3; return next(m === 1 ? rowAssoc : m === 2 ? rowNum : rowBoth); },
      fetch_all: a => { const m = a[0] ? numOf(a[0].v) : 2; const out = PArr.from(r.rows.slice(res.pos).map(m === 1 ? rowAssoc : m === 2 ? rowNum : rowBoth)); res.pos = r.rows.length; return out; },
      fetch_object: () => next(row => { const o2 = new PObj('stdClass', {}); r.cols.forEach((c, i) => { o2.p[c.name] = phpVal(row[i]); }); return o2; }),
      data_seek: a => { res.pos = numOf(a[0].v); return true; }, free: () => null, close: () => null,
      fetch_fields: () => PArr.from(r.cols.map(c => { const o2 = new PObj('stdClass', { name: c.name, table: c.table || '' }); return o2; })),
    };
    res.iter = function* () { let i = 0; while (res.pos < r.rows.length) yield [i++, rowAssoc(r.rows[res.pos++])]; };
    return res;
  }
  function mPrepare(conn, sql) {
    needConn(conn);
    try { K.parse(sql.replace(/\?/g, 'NULL')); } catch (e) { if (e instanceof K.SqlError) throw mysqliErr(e); }
    const st = new PObj('mysqli_stmt', { affected_rows: 0, insert_id: 0, num_rows: 0, error: '' });
    st.params = null; st.result = null;
    st.getter = n => (n === 'affected_rows' ? st.aff : n === 'insert_id' ? conn.sess.lastId : n === 'num_rows' ? (st.result ? st.result.r.rows.length : 0) : undefined);
    st.methods = {
      bind_param: a => { st.types = toStr(a[0].v); st.params = a.slice(1); if (st.types.length !== st.params.length) throw fatal('Uncaught ArgumentCountError: The number of elements in the type definition string must match the number of bind variables'); return true; },
      execute: a => {
        const vals = a && a[0] ? a[0].v.vals() : (st.params || []).map((p, i) => { const v = p.__ref ? p.__ref.get() : p.v; return { t: st.types[i], v }; });
        let i = 0; const q = sql.replace(/'(?:\\.|[^'])*'|"(?:\\.|[^"])*"|\?/g, m => { if (m !== '?') return m; const x = vals[i++]; const v = x && x.t ? x.v : x; const t = x && x.t; if (v === null || v === undefined) return 'NULL'; if (t === 'i' || t === 'd') return toStr(toNum(v)); return "'" + escStr(toStr(v)) + "'"; });
        const r = mQuery(conn, q); st.aff = conn.aff; if (r instanceof PObj) st.result = r; return true;
      },
      get_result: () => st.result || false,
      store_result: () => true, close: () => true,
      bind_result: a => { st.binds = a; return true; },
      fetch: () => { if (!st.result) return null; const row = st.result.methods.fetch_row(); if (!row) return null; st.binds.forEach((b, i) => b.__ref && b.__ref.set(row.get(i))); return true; },
    };
    return st;
  }

  /* ---------- funkcje wbudowane ---------- */
  const A = a => a.map(x => x.v);
  const strArgs = a => a.map(x => toStr(x.v));
  function phpDate(f, t) {
    const wd = new Date(Date.UTC(t.y, t.mo - 1, t.d)).getUTCDay(); const pad = (n, w = 2) => String(n).padStart(w, '0');
    const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], L = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    let out = '';
    for (let i = 0; i < f.length; i++) {
      const c = f[i]; if (c === '\\') { out += f[++i] || ''; continue; }
      out += ({ d: pad(t.d), j: String(t.d), D: D[wd], l: L[wd], N: String(wd || 7), w: String(wd), m: pad(t.mo), n: String(t.mo), M: M[t.mo - 1].slice(0, 3), F: M[t.mo - 1], Y: String(t.y), y: pad(t.y % 100), H: pad(t.h || 0), G: String(t.h || 0), i: pad(t.mi || 0), s: pad(t.s || 0), W: (() => { const d0 = new Date(Date.UTC(t.y, t.mo - 1, t.d)); const day = (d0.getUTCDay() + 6) % 7; d0.setUTCDate(d0.getUTCDate() - day + 3); const fy = new Date(Date.UTC(d0.getUTCFullYear(), 0, 4)); return pad(1 + Math.round(((d0 - fy) / 864e5 - 3 + ((fy.getUTCDay() + 6) % 7)) / 7)); })(), U: String(Math.floor(Date.UTC(t.y, t.mo - 1, t.d, t.h || 0, t.mi || 0, t.s || 0) / 1000)), A: (t.h || 0) < 12 ? 'AM' : 'PM', a: (t.h || 0) < 12 ? 'am' : 'pm', t: String(new Date(Date.UTC(t.y, t.mo, 0)).getUTCDate()), L: String(+((t.y % 4 === 0 && t.y % 100 !== 0) || t.y % 400 === 0)), U: String(Math.floor(Date.UTC(t.y, t.mo - 1, t.d, t.h || 0, t.mi || 0, t.s || 0) / 1000)), z: String(Math.floor((Date.UTC(t.y, t.mo - 1, t.d) - Date.UTC(t.y, 0, 1)) / 864e5)) })[c] ?? c;
    }
    return out;
  }
  function sprintf(fmt, args) {
    let i = 0;
    return fmt.replace(/%(?:(\d+)\$)?([-+ 0]|'.)*(\d+)?(?:\.(\d+))?([bcdeEfFgGosuxX%])/g, (m, pos, flag, w, prec, t) => {
      if (t === '%') return '%';
      const flags = (m.match(/^%(?:\d+\$)?((?:[-+ 0]|'.)*)/) || [])[1] || '';
      const v = args[pos ? +pos - 1 : i++];
      let s;
      switch (t) {
        case 'd': case 'u': { const n = Math.trunc(numOf(toNum(v))); s = (flags.includes('+') && n >= 0 ? '+' : '') + String(n); break; }
        case 'f': case 'F': { const n = numOf(toNum(v)); s = (flags.includes('+') && n >= 0 ? '+' : '') + n.toFixed(prec === undefined ? 6 : +prec); break; }
        case 'e': case 'E': s = numOf(toNum(v)).toExponential(prec === undefined ? 6 : +prec).replace(/e([+-])(\d)$/, 'e$1$2'); if (t === 'E') s = s.toUpperCase(); break;
        case 'g': case 'G': s = String(+numOf(toNum(v)).toPrecision(prec === undefined ? 6 : +prec || 1)); break;
        case 's': s = toStr(v); if (prec !== undefined) s = s.slice(0, +prec); break;
        case 'x': s = Math.trunc(numOf(toNum(v))).toString(16); break; case 'X': s = Math.trunc(numOf(toNum(v))).toString(16).toUpperCase(); break;
        case 'o': s = Math.trunc(numOf(toNum(v))).toString(8); break; case 'b': s = Math.trunc(numOf(toNum(v))).toString(2); break;
        case 'c': s = String.fromCharCode(numOf(toNum(v))); break;
      }
      if (w && s.length < +w) { const padc = flags.includes('0') && !flags.includes('-') ? '0' : (/'(.)/.exec(flags) || [])[1] || ' '; if (flags.includes('-')) s = s + ' '.repeat(+w - s.length); else if (padc === '0' && /^[+-]/.test(s)) s = s[0] + '0'.repeat(+w - s.length) + s.slice(1); else s = padc.repeat(+w - s.length) + s; }
      return s;
    });
  }
  function printR(v, ind = '') {
    if (v instanceof PArr) { let s = 'Array\n' + ind + '(\n'; for (const k of v.keys()) s += `${ind}    [${k}] => ${printR(v.get(k), ind + '        ')}\n`; return s + ind + ')\n'; }
    if (v instanceof PObj) { let s = `${v.cls} Object\n${ind}(\n`; for (const [k, x] of Object.entries(v.p)) { const vi = v.vis && v.vis[k]; if (vi && vi.hidden) continue; const lab = !vi || vi.vis === 'public' ? k : vi.vis === 'protected' ? k + ':protected' : `${k}:${vi.owner.name}:private`; s += `${ind}    [${lab}] => ${printR(x, ind + '        ')}\n`; } return s + ind + ')\n'; }
    return toStr(v);
  }
  function varDump(v, ind = '') {
    if (v === null || v === undefined) return ind + 'NULL\n';
    if (typeof v === 'boolean') return `${ind}bool(${v})\n`;
    if (v instanceof F) return `${ind}float(${fltStr(v.f)})\n`;
    if (typeof v === 'number') return `${ind}int(${v})\n`;
    if (typeof v === 'string') return `${ind}string(${new TextEncoder().encode(v).length}) "${v}"\n`;
    if (v instanceof PArr) { let s = `${ind}array(${v.size}) {\n`; for (const k of v.keys()) s += `${ind}  [${typeof k === 'number' ? k : '"' + k + '"'}]=>\n` + varDump(v.get(k), ind + '  '); return s + ind + '}\n'; }
    if (v instanceof PObj) { const ents = Object.entries(v.p).filter(([k]) => !(v.vis && v.vis[k] && v.vis[k].hidden)); let s = `${ind}object(${v.cls})#${v.id || 1} (${ents.length}) {\n`; for (const [k, x] of ents) { const vi = v.vis && v.vis[k]; const lab = !vi || vi.vis === 'public' ? `"${k}"` : vi.vis === 'protected' ? `"${k}":protected` : `"${k}":"${vi.owner.name}":private`; s += `${ind}  [${lab}]=>\n` + varDump(x, ind + '  '); } return s + ind + '}\n'; }
    return '';
  }
  const sortArr = (arr, cmp, keepKeys, byKey) => { const ents = arr.keys().map(k => [k, arr.get(k)]); ents.sort((x, y) => cmp(byKey ? x[0] : x[1], byKey ? y[0] : y[1])); arr.m = new Map(); arr.next = 0; ents.forEach(([k, v]) => (keepKeys ? arr.set(k, v) : arr.push(v))); return true; };
  const php_cmp = (x, y) => cmpVals(x, y);
  const BUILTIN = {
    strlen: a => new TextEncoder().encode(toStr(a[0].v)).length, mb_strlen: a => [...toStr(a[0].v)].length,
    strtoupper: a => toStr(a[0].v).replace(/[a-z]+/g, m => m.toUpperCase()), strtolower: a => toStr(a[0].v).replace(/[A-Z]+/g, m => m.toLowerCase()), mb_strtoupper: a => toStr(a[0].v).toUpperCase(), mb_strtolower: a => toStr(a[0].v).toLowerCase(),
    ucfirst: a => { const s = toStr(a[0].v); return (/[a-z]/.test(s.charAt(0)) ? s.charAt(0).toUpperCase() : s.charAt(0)) + s.slice(1); }, lcfirst: a => { const s = toStr(a[0].v); return s.charAt(0).toLowerCase() + s.slice(1); },
    ucwords: a => toStr(a[0].v).replace(/(^|\s)(\S)/g, (m, p, c) => p + c.toUpperCase()),
    trim: a => trimChars(toStr(a[0].v), a[1] ? toStr(a[1].v) : ' \t\n\r\0\x0B', 3), ltrim: a => trimChars(toStr(a[0].v), a[1] ? toStr(a[1].v) : ' \t\n\r\0\x0B', 1), rtrim: a => trimChars(toStr(a[0].v), a[1] ? toStr(a[1].v) : ' \t\n\r\0\x0B', 2), chop: a => trimChars(toStr(a[0].v), ' \t\n\r\0\x0B', 2),
    str_replace: a => { const rep = (s, f, r) => (f instanceof PArr ? f.vals().reduce((acc, ff, i) => acc.split(toStr(ff)).join(r instanceof PArr ? toStr(r.vals()[i] ?? '') : toStr(r)), s) : s.split(toStr(f)).join(toStr(r))); const subj = a[2].v; return subj instanceof PArr ? PArr.from(subj.vals().map(x => rep(toStr(x), a[0].v, a[1].v))) : rep(toStr(subj), a[0].v, a[1].v); },
    str_ireplace: a => toStr(a[2].v).replace(new RegExp(toStr(a[0].v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), toStr(a[1].v)),
    substr: a => { const s = toStr(a[0].v); let st = numOf(toNum(a[1].v)); if (st < 0) st = Math.max(0, s.length + st); if (!a[2] || a[2].v === null) return s.slice(st); let l = numOf(toNum(a[2].v)); return l < 0 ? s.slice(st, s.length + l) : s.substr(st, l); },
    mb_substr: a => { const s = [...toStr(a[0].v)]; let st = numOf(toNum(a[1].v)); if (st < 0) st = Math.max(0, s.length + st); const l = a[2] && a[2].v !== null ? numOf(toNum(a[2].v)) : undefined; return (l === undefined ? s.slice(st) : l < 0 ? s.slice(st, s.length + l) : s.slice(st, st + l)).join(''); },
    strpos: a => { const i = toStr(a[0].v).indexOf(toStr(a[1].v), a[2] ? numOf(a[2].v) : 0); return i < 0 ? false : i; }, stripos: a => { const i = toStr(a[0].v).toLowerCase().indexOf(toStr(a[1].v).toLowerCase()); return i < 0 ? false : i; },
    strrpos: a => { const i = toStr(a[0].v).lastIndexOf(toStr(a[1].v)); return i < 0 ? false : i; },
    str_contains: a => toStr(a[0].v).includes(toStr(a[1].v)), str_starts_with: a => toStr(a[0].v).startsWith(toStr(a[1].v)), str_ends_with: a => toStr(a[0].v).endsWith(toStr(a[1].v)),
    str_repeat: a => toStr(a[0].v).repeat(Math.max(0, numOf(a[1].v))), strrev: a => [...toStr(a[0].v)].reverse().join(''),
    str_pad: a => { const s = toStr(a[0].v), n = numOf(a[1].v), p = a[2] ? toStr(a[2].v) : ' ', t = a[3] ? numOf(a[3].v) : 1; if (n <= s.length) return s; const need = n - s.length; const mk2 = k => p.repeat(Math.ceil(k / p.length)).slice(0, k); if (t === 0) return mk2(need) + s; if (t === 2) return mk2(Math.floor(need / 2)) + s + mk2(Math.ceil(need / 2)); return s + mk2(need); },
    str_split: a => { const s = toStr(a[0].v), n = a[1] ? numOf(a[1].v) : 1; const out = []; for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n)); return PArr.from(out); },
    str_word_count: a => (toStr(a[0].v).match(/[A-Za-z'-]+/g) || []).length,
    wordwrap: a => toStr(a[0].v), nl2br: a => toStr(a[0].v).replace(/(\r\n|\n)/g, '<br />$1'),
    strcmp: a => { const x = toStr(a[0].v), y = toStr(a[1].v); return x < y ? -1 : x > y ? 1 : 0; }, strcasecmp: a => { const x = toStr(a[0].v).toLowerCase(), y = toStr(a[1].v).toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; },
    implode: a => { let sep = a[0].v, arr = a[1] ? a[1].v : null; if (sep instanceof PArr) { const t = sep; sep = arr === null ? '' : arr; arr = t; } return arr.vals().map(toStr).join(toStr(sep)); },
    join: a => BUILTIN.implode(a),
    explode: a => { const d = toStr(a[0].v); if (d === '') throw fatal('Uncaught ValueError: explode(): Argument #1 ($separator) cannot be empty'); let p = toStr(a[1].v).split(d); if (a[2]) { const l = numOf(a[2].v); if (l > 0 && p.length > l) p = p.slice(0, l - 1).concat([p.slice(l - 1).join(d)]); else if (l < 0) p = p.slice(0, l); } return PArr.from(p); },
    htmlspecialchars: a => toStr(a[0].v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;'), htmlentities: a => BUILTIN.htmlspecialchars(a),
    strip_tags: a => toStr(a[0].v).replace(/<[^>]*>/g, ''), addslashes: a => escStr(toStr(a[0].v)), stripslashes: a => toStr(a[0].v).replace(/\\(.)/g, '$1'),
    sprintf: a => sprintf(toStr(a[0].v), A(a.slice(1))), printf: a => { const s = sprintf(toStr(a[0].v), A(a.slice(1))); echo(s); return s.length; }, number_format: a => { const n = numOf(toNum(a[0].v)); const d = a[1] ? numOf(a[1].v) : 0; const dp = a[2] ? toStr(a[2].v) : '.'; const ts = a[3] ? toStr(a[3].v) : ','; const s = (Math.round(Math.abs(n) * 10 ** d + 1e-9) / 10 ** d).toFixed(d); const [i, f] = s.split('.'); return (n < 0 && +s !== 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ts) + (f ? dp + f : ''); },
    count: a => { const v = a[0].v; if (v instanceof PArr) { if (a[1] && numOf(a[1].v) === 1) { const rc = x => x.vals().reduce((n, y) => n + 1 + (y instanceof PArr ? rc(y) : 0), 0); return rc(v); } return v.size; } if (v instanceof PObj && v.cls === 'mysqli_result') return v.r.rows.length; throw fatal(`Uncaught TypeError: count(): Argument #1 ($value) must be of type Countable|array, ${typeName(v)} given`); }, sizeof: a => BUILTIN.count(a),
    in_array: a => (a[1].v instanceof PArr ? a[1].v.vals().some(x => (a[2] && truthy(a[2].v) ? strictEq(x, a[0].v) : looseEq(x, a[0].v))) : false),
    array_search: a => { const arr = a[1].v; for (const k of arr.keys()) if (looseEq(arr.get(k), a[0].v)) return k; return false; },
    array_keys: a => PArr.from(a[0].v.keys()), array_values: a => PArr.from(a[0].v.vals()), array_key_exists: a => a[1].v instanceof PArr && a[1].v.has(a[0].v), key_exists: a => BUILTIN.array_key_exists(a),
    array_sum: a => a[0].v.vals().reduce((s, v) => arith('+', s, v), 0), array_product: a => a[0].v.vals().reduce((s, v) => arith('*', s, v), 1),
    array_merge: a => { const r = new PArr(); for (const x of a) for (const k of x.v.keys()) (typeof k === 'number' ? r.push(x.v.get(k)) : r.set(k, x.v.get(k))); return r; },
    array_push: a => { const arr = a[0].__ref.get(); for (const x of a.slice(1)) arr.push(copyVal(x.v)); return arr.size; },
    array_pop: a => { const arr = a[0].__ref.get(); if (!arr.size) return null; const k = arr.keys().pop(); const v = arr.get(k); arr.del(k); arr.next = Math.max(0, ...arr.keys().filter(x => typeof x === 'number').map(x => x + 1)); return v; },
    array_shift: a => { const arr = a[0].__ref.get(); if (!arr.size) return null; const k = arr.keys()[0]; const v = arr.get(k); arr.del(k); const rest = arr.keys().map(x => [x, arr.get(x)]); arr.m = new Map(); arr.next = 0; rest.forEach(([x, y]) => (typeof x === 'number' ? arr.push(y) : arr.set(x, y))); return v; },
    array_unshift: a => { const arr = a[0].__ref.get(); const rest = arr.keys().map(x => [x, arr.get(x)]); arr.m = new Map(); arr.next = 0; a.slice(1).forEach(x => arr.push(x.v)); rest.forEach(([x, y]) => (typeof x === 'number' ? arr.push(y) : arr.set(x, y))); return arr.size; },
    array_reverse: a => { const r = new PArr(); a[0].v.keys().reverse().forEach(k => (typeof k === 'number' ? r.push(a[0].v.get(k)) : r.set(k, a[0].v.get(k)))); return r; },
    array_slice: a => { const ks = a[0].v.keys(); let st = numOf(a[1].v); if (st < 0) st = ks.length + st; const l = a[2] && a[2].v !== null ? numOf(a[2].v) : undefined; const r = new PArr(); ks.slice(st, l === undefined ? undefined : l < 0 ? ks.length + l : st + l).forEach(k => (typeof k === 'number' ? r.push(a[0].v.get(k)) : r.set(k, a[0].v.get(k)))); return r; },
    array_unique: a => { const r = new PArr(); const seen = []; for (const k of a[0].v.keys()) { const v = a[0].v.get(k); if (!seen.some(x => looseEq(x, v) && toStr(x) === toStr(v))) { seen.push(v); r.set(k, v); } } return r; },
    array_map: a => { const f = a[0].v; const arr = a[1].v; const r = new PArr(); for (const k of arr.keys()) r.set(k, callAny(f, [{ v: arr.get(k) }])); return r; },
    array_filter: a => { const arr = a[0].v; const r = new PArr(); for (const k of arr.keys()) { const v = arr.get(k); if (a[1] ? truthy(callAny(a[1].v, [{ v }])) : truthy(v)) r.set(k, v); } return r; },
    array_column: a => { const r = new PArr(); for (const row of a[0].v.vals()) if (row instanceof PArr && row.has(a[1].v)) { if (a[2]) r.set(row.get(a[2].v), row.get(a[1].v)); else r.push(row.get(a[1].v)); } return r; },
    array_combine: a => { const r = new PArr(); const ks = a[0].v.vals(), vs = a[1].v.vals(); ks.forEach((k, i) => r.set(k, vs[i])); return r; },
    array_fill: a => { const r = new PArr(); for (let i = 0; i < numOf(a[1].v); i++) r.set(numOf(a[0].v) + i, a[2].v); return r; },
    array_flip: a => { const r = new PArr(); for (const k of a[0].v.keys()) r.set(a[0].v.get(k), k); return r; },
    array_count_values: a => { const r = new PArr(); for (const v of a[0].v.vals()) r.set(v, (r.get(v) || 0) + 1); return r; },
    range: a => { const st = a[0].v, en = a[1].v, step = a[2] ? Math.abs(numOf(a[2].v)) || 1 : 1; const r = new PArr(); if (typeof st === 'string' && /^[a-z]$/i.test(st)) { const s = st.charCodeAt(0), e = toStr(en).charCodeAt(0); for (let c = s; s <= e ? c <= e : c >= e; c += s <= e ? step : -step) r.push(String.fromCharCode(c)); return r; } const s = numOf(toNum(st)), e = numOf(toNum(en)); for (let x = s; s <= e ? x <= e + 1e-9 : x >= e - 1e-9; x += s <= e ? step : -step) r.push(Number.isInteger(x) ? x : fl(x)); return r; },
    sort: a => sortArr(a[0].__ref.get(), php_cmp, false), rsort: a => sortArr(a[0].__ref.get(), (x, y) => php_cmp(y, x), false),
    asort: a => sortArr(a[0].__ref.get(), php_cmp, true), arsort: a => sortArr(a[0].__ref.get(), (x, y) => php_cmp(y, x), true),
    ksort: a => sortArr(a[0].__ref.get(), php_cmp, true, true), krsort: a => sortArr(a[0].__ref.get(), (x, y) => php_cmp(y, x), true, true),
    usort: a => sortArr(a[0].__ref.get(), (x, y) => numOf(toNum(callAny(a[1].v, [{ v: x }, { v: y }]))), false),
    shuffle: a => { const arr = a[0].__ref.get(); const vs = arr.vals(); for (let i = vs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [vs[i], vs[j]] = [vs[j], vs[i]]; } arr.m = new Map(); arr.next = 0; vs.forEach(v => arr.push(v)); return true; },
    max: a => { const l = a.length === 1 && a[0].v instanceof PArr ? a[0].v.vals() : A(a); return l.reduce((m, v) => (cmpVals(v, m) > 0 ? v : m)); },
    min: a => { const l = a.length === 1 && a[0].v instanceof PArr ? a[0].v.vals() : A(a); return l.reduce((m, v) => (cmpVals(v, m) < 0 ? v : m)); },
    abs: a => { const n = toNum(a[0].v); return n instanceof F ? fl(Math.abs(n.f)) : Math.abs(n); },
    round: a => { const n = numOf(toNum(a[0].v)), d = a[1] ? numOf(a[1].v) : 0; const f = 10 ** d; return fl(Math.sign(n) * Math.round(Math.abs(n) * f + 1e-9) / f); },
    floor: a => fl(Math.floor(numOf(toNum(a[0].v)))), ceil: a => fl(Math.ceil(numOf(toNum(a[0].v)))),
    sqrt: a => fl(Math.sqrt(numOf(toNum(a[0].v)))), pow: a => arith('**', a[0].v, a[1].v), intdiv: a => Math.trunc(numOf(toNum(a[0].v)) / numOf(toNum(a[1].v))), fmod: a => fl(numOf(toNum(a[0].v)) % numOf(toNum(a[1].v))),
    pi: () => fl(Math.PI), intval: a => { const v = a[0].v; if (typeof v === 'string') { const m = /^\s*[+-]?\d+/.exec(v); return m ? +m[0] : 0; } return Math.trunc(numOf(toNum(v))); }, floatval: a => fl(numOf(toNum(a[0].v))), boolval: a => truthy(a[0].v), strval: a => toStr(a[0].v),
    is_numeric: a => typeof a[0].v === 'number' || a[0].v instanceof F || isNumericStr(a[0].v), is_int: a => isInt(a[0].v), is_integer: a => isInt(a[0].v), is_float: a => a[0].v instanceof F, is_string: a => typeof a[0].v === 'string', is_bool: a => typeof a[0].v === 'boolean', is_array: a => a[0].v instanceof PArr, is_null: a => a[0].v === null || a[0].v === undefined, is_object: a => a[0].v instanceof PObj,
    gettype: a => { const t = typeName(a[0].v); return { int: 'integer', float: 'double', bool: 'boolean', null: 'NULL' }[t] || (a[0].v instanceof PObj ? 'object' : t); }, get_debug_type: a => typeName(a[0].v),
    rand: a => (a.length >= 2 ? numOf(a[0].v) + Math.floor(rnd() * (numOf(a[1].v) - numOf(a[0].v) + 1)) : Math.floor(rnd() * 2147483647)), mt_rand: a => BUILTIN.rand(a), random_int: a => BUILTIN.rand(a),
    date: a => { const ts = a[1] ? fromTs(numOf(toNum(a[1].v))) : srvNow(); return phpDate(toStr(a[0].v), ts); },
    time: () => Math.floor(Date.UTC(srvNow().y, srvNow().mo - 1, srvNow().d, srvNow().h, srvNow().mi, srvNow().s) / 1000),
    mktime: a => { const n = srvNow(); const g = (i, d) => (a[i] ? numOf(toNum(a[i].v)) : d); return Math.floor(Date.UTC(g(5, n.y), g(3, n.mo) - 1, g(4, n.d), g(0, n.h), g(1, n.mi), g(2, n.s)) / 1000); },
    strtotime: a => relTime(toStr(a[0].v), a[1] ? numOf(toNum(a[1].v)) : nowTs()),
    checkdate: a => { const m = numOf(a[0].v), d = numOf(a[1].v), y = numOf(a[2].v); return m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate(); },
    date_default_timezone_set: () => true, error_reporting: () => 32767, ini_set: () => false, set_time_limit: () => true, header: () => null, session_start: () => true, ob_start: () => true, mysqli_report: () => true, setlocale: () => 'pl_PL',
    print_r: a => { const s = printR(a[0].v); if (a[1] && truthy(a[1].v)) return s; echo(s); return true; }, var_dump: a => { a.forEach(x => echo(varDump(x.v))); return null; },
    var_export: a => { const s = (function ex(v) { if (v === null) return 'NULL'; if (typeof v === 'boolean') return v ? 'true' : 'false'; if (typeof v === 'string') return "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"; if (v instanceof PArr) return 'array (\n' + v.keys().map(k => `  ${typeof k === 'number' ? k : "'" + k + "'"} => ${ex(v.get(k))},`).join('\n') + '\n)'; return toStr(v); })(a[0].v); if (a[1] && truthy(a[1].v)) return s; echo(s); return null; },
    json_encode: a => (function je(v) { if (v === null || v === undefined) return 'null'; if (typeof v === 'boolean') return String(v); if (v instanceof F) return fltStr(v.f); if (typeof v === 'number') return String(v); if (typeof v === 'string') return JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u007f-\uffff]/g, c => (a[1] && (numOf(a[1].v) & 256) ? c : '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))); if (v instanceof PArr) { const ks = v.keys(); if (ks.every((k, i) => k === i)) return '[' + ks.map(k => je(v.get(k))).join(',') + ']'; return '{' + ks.map(k => JSON.stringify(String(k)) + ':' + je(v.get(k))).join(',') + '}'; } if (v instanceof PObj) return '{' + Object.entries(v.p).map(([k, x]) => JSON.stringify(k) + ':' + je(x)).join(',') + '}'; return 'null'; })(a[0].v),
    json_decode: a => { const conv = x => (Array.isArray(x) ? PArr.from(x.map(conv)) : x && typeof x === 'object' ? PArr.assoc(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, conv(v)]))) : typeof x === 'number' && !Number.isInteger(x) ? fl(x) : x); try { return conv(JSON.parse(toStr(a[0].v))); } catch (e) { return null; } },
    md5: a => K.md5(toStr(a[0].v)), sha1: a => K.sha1hex(toStr(a[0].v)),
    uniqid: () => '6750a1b2c3d4e', function_exists: a => funcs.has(toStr(a[0].v).toLowerCase()) || toStr(a[0].v).toLowerCase() in BUILTIN,
    define: a => { globals.consts = globals.consts || {}; globals.consts[toStr(a[0].v)] = a[1].v; return true; }, defined: a => !!(globals.consts && toStr(a[0].v) in globals.consts),
    filter_var: a => {
      const v = toStr(a[0].v); const f = a[1] ? numOf(a[1].v) : 516;
      let opt = {}; if (a[2] && a[2].v instanceof PArr) { const oo = a[2].v.get('options'); if (oo instanceof PArr) for (const [k, x] of oo.m) opt[k] = x; }
      const t = v.trim();
      if (f === 274) return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/.test(v) && !/\.\./.test(v) ? v : false;
      if (f === 257) { if (!/^[+-]?(0|[1-9]\d*)$/.test(t)) return false; const n = parseInt(t, 10); if (opt.min_range !== undefined && n < numOf(opt.min_range)) return false; if (opt.max_range !== undefined && n > numOf(opt.max_range)) return false; return n; }
      if (f === 259) { if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return false; const n = parseFloat(t); if (opt.min_range !== undefined && n < numOf(opt.min_range)) return false; if (opt.max_range !== undefined && n > numOf(opt.max_range)) return false; return fl(n); }
      if (f === 273) return /^[a-z][a-z0-9+.-]*:\/\/[^\s/?#]+[^\s]*$/i.test(v) ? v : false;
      if (f === 258) { const l = t.toLowerCase(); if (['1', 'true', 'on', 'yes'].includes(l)) return true; if (['0', 'false', 'off', 'no', ''].includes(l)) return false; return a[2] && numOf(a[2].v) === 134217728 ? null : false; }
      return v;
    },
    preg_match: a => { const m = toRe(toStr(a[0].v)).exec(toStr(a[1].v)); if (a[2] && a[2].__ref) a[2].__ref.set(m ? PArr.from([...m]) : new PArr()); return m ? 1 : 0; },
    preg_replace: a => toStr(a[2].v).replace(toRe(toStr(a[0].v), 'g'), toStr(a[1].v).replace(/\$(\d)/g, '$$$1')),
    preg_split: a => PArr.from(toStr(a[1].v).split(toRe(toStr(a[0].v)))),
    chr: a => String.fromCharCode(numOf(a[0].v)), ord: a => toStr(a[0].v).charCodeAt(0) || 0, dechex: a => numOf(a[0].v).toString(16), hexdec: a => parseInt(toStr(a[0].v), 16), decbin: a => numOf(a[0].v).toString(2), bindec: a => parseInt(toStr(a[0].v), 2),
    array_key_first: a => a[0].v.keys()[0] ?? null, array_key_last: a => a[0].v.keys().slice(-1)[0] ?? null, current: a => a[0].v.vals()[0] ?? false, reset: a => a[0].v.vals()[0] ?? false, end: a => a[0].v.vals().slice(-1)[0] ?? false,
    compact: (a, scope) => { const r = new PArr(); a.forEach(x => { const n = toStr(x.v); if (scope.vars.has(n)) r.set(n, scope.vars.get(n)); }); return r; },
    // mysqli – styl proceduralny
    mysqli_connect: a => mysqliConnect(...A(a)),
    mysqli_connect_error: () => null, mysqli_connect_errno: () => 0,
    mysqli_query: a => { needConn(a[0].v); return mQuery(a[0].v, toStr(a[1].v)); },
    mysqli_fetch_assoc: a => resM(a[0].v, 'fetch_assoc')([]), mysqli_fetch_row: a => resM(a[0].v, 'fetch_row')([]), mysqli_fetch_array: a => resM(a[0].v, 'fetch_array')(a.slice(1)), mysqli_fetch_all: a => resM(a[0].v, 'fetch_all')(a.slice(1)), mysqli_fetch_object: a => resM(a[0].v, 'fetch_object')([]),
    mysqli_num_rows: a => { const r = a[0].v; if (!(r instanceof PObj) || r.cls !== 'mysqli_result') throw fatal(`Uncaught TypeError: mysqli_num_rows(): Argument #1 ($result) must be of type mysqli_result, ${typeName(r)} given`); return r.r.rows.length; },
    mysqli_num_fields: a => a[0].v.r.cols.length, mysqli_data_seek: a => resM(a[0].v, 'data_seek')(a.slice(1)), mysqli_free_result: () => null,
    mysqli_affected_rows: a => { needConn(a[0].v); return a[0].v.aff || 0; }, mysqli_insert_id: a => { needConn(a[0].v); return a[0].v.sess.lastId; },
    mysqli_error: a => (a[0].v && a[0].v.lastErr) || '', mysqli_errno: a => (a[0].v && a[0].v.lastErrno) || 0,
    mysqli_close: a => { needConn(a[0].v); a[0].v.open = false; return true; },
    mysqli_real_escape_string: a => escStr(toStr(a[1].v)), mysqli_escape_string: a => escStr(toStr(a[1].v)),
    mysqli_set_charset: () => true, mysqli_select_db: a => a[0].v.methods.select_db([a[1]]),
    mysqli_prepare: a => mPrepare(a[0].v, toStr(a[1].v)),
    mysqli_stmt_bind_param: a => a[0].v.methods.bind_param(a.slice(1)), mysqli_stmt_execute: a => a[0].v.methods.execute(a.slice(1)), mysqli_stmt_get_result: a => a[0].v.methods.get_result([]), mysqli_stmt_close: () => true, mysqli_stmt_affected_rows: a => a[0].v.aff || 0,
    mysqli_multi_query: a => a[0].v.methods.multi_query([a[1]]),
  };
  const toRe = (s, extra = '') => { const m = /^(.)(.*)\1([imsxu]*)$/s.exec(s); if (!m) throw fatal('preg: bad pattern'); return new RegExp(m[2], m[3].replace(/[xu]/g, '') + extra); };
  const trimChars = (s, chars, mode) => { const set = new Set(chars); let a = 0, b = s.length; if (mode & 1) while (a < b && set.has(s[a])) a++; if (mode & 2) while (b > a && set.has(s[b - 1])) b--; return s.slice(a, b); };
  const fromTs = ts => { const d = new Date(ts * 1000); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds() }; };
  let seed = o.seed || 42; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

  /* ---------- sesje, ciasteczka, nagłówki, pliki (wirtualny dysk) i brakujące funkcje ---------- */
  const resState = { headers: [], cookies: {}, sessionStarted: false, status: 200 };
  const fs = Object.assign({}, o.fs || {}); const fsName = f => toStr(f).replace(/^.*[\\/]/, '');
  const handles = new Map(); let nextH = 1;
  const sessArr = () => globals.vars.get('_SESSION');
  const bool = v => !!v;
  const arrOf = v => (v instanceof PArr ? v : new PArr());
  const strCase = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  Object.assign(BUILTIN, {
    session_start: () => { if (resState.sessionStarted) { notice('Notice', 'session_start(): Ignoring session_start() because a session is already active'); return true; } resState.sessionStarted = true; const toP = v => (v && typeof v === 'object' && !(v instanceof PArr) && !(v instanceof F) ? (Array.isArray(v) ? PArr.from(v.map(toP)) : PArr.assoc(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toP(x)])))) : typeof v === 'number' && !Number.isInteger(v) ? fl(v) : v); globals.vars.set('_SESSION', toP(o.session || {})); return true; },
    session_destroy: () => { resState.sessionStarted = false; resState.destroyed = true; return true; },
    session_unset: () => { globals.vars.set('_SESSION', new PArr()); return true; },
    session_id: () => (resState.sessionStarted ? 'kapi5e5510n1d' : ''),
    session_status: () => (resState.sessionStarted ? 2 : 1),
    setcookie: a => { const n = toStr(a[0].v); const v = a[1] ? toStr(a[1].v) : ''; const exp = a[2] ? numOf(toNum(a[2].v)) : 0; resState.cookies[n] = { value: v, expires: exp, deleted: exp !== 0 && exp < BUILTIN.time([]) }; return true; },
    header: a => { const h = toStr(a[0].v); resState.headers.push(h); const m = /^Location:\s*(.*)$/i.exec(h); if (m) { resState.location = m[1]; resState.status = 302; } return null; },
    http_response_code: a => { const old = resState.status; if (a[0]) resState.status = numOf(toNum(a[0].v)); return old; },
    headers_sent: () => false,
    file_exists: a => fsName(a[0].v) in fs, is_file: a => fsName(a[0].v) in fs, is_readable: a => fsName(a[0].v) in fs, is_writable: () => true, is_dir: a => /^(\.?\/?|.*\/)$/.test(toStr(a[0].v)),
    scandir: a => PArr.from(['.', '..', ...Object.keys(fs).sort()]),
    glob: a => { const re = new RegExp('^' + toStr(a[0].v).replace(/^.*[\\/]/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$'); return PArr.from(Object.keys(fs).sort().filter(n => re.test(n))); },
    pathinfo: a => { const pth = toStr(a[0].v); const base = pth.replace(/^.*[\\/]/, ''); const dir = pth.includes('/') ? pth.replace(/\/[^/]*$/, '') : '.'; const dot = base.lastIndexOf('.'); const info = { dirname: dir, basename: base }; if (dot > 0) info.extension = base.slice(dot + 1); info.filename = dot > 0 ? base.slice(0, dot) : base; if (a[1]) { const f = numOf(a[1].v); return f === 1 ? info.dirname : f === 2 ? info.basename : f === 4 ? (info.extension ?? '') : info.filename; } return PArr.assoc(info); },
    filesize: a => { const f = fsName(a[0].v); if (!(f in fs)) { notice('Warning', `filesize(): stat failed for ${toStr(a[0].v)}`); return false; } return new TextEncoder().encode(fs[f]).length; },
    file_get_contents: a => { const f = fsName(a[0].v); if (!(f in fs)) { notice('Warning', `file_get_contents(${toStr(a[0].v)}): Failed to open stream: No such file or directory`); return false; } return fs[f]; },
    file_put_contents: a => { const f = fsName(a[0].v); const v = a[1].v instanceof PArr ? a[1].v.vals().map(toStr).join('') : toStr(a[1].v); const flags = a[2] ? numOf(a[2].v) : 0; fs[f] = (flags & 8 && f in fs ? fs[f] : '') + v; return new TextEncoder().encode(v).length; },
    file: a => { const f = fsName(a[0].v); if (!(f in fs)) { notice('Warning', `file(${toStr(a[0].v)}): Failed to open stream: No such file or directory`); return false; } const flags = a[1] ? numOf(a[1].v) : 0; let lines = fs[f].split(/(?<=\n)/); if (flags & 2) lines = lines.map(l => l.replace(/\r?\n$/, '')); if (flags & 4) lines = lines.filter(l => l.replace(/\r?\n$/, '') !== ''); return PArr.from(lines); },
    unlink: a => { const f = fsName(a[0].v); if (!(f in fs)) { notice('Warning', `unlink(${toStr(a[0].v)}): No such file or directory`); return false; } delete fs[f]; return true; },
    rename: a => { const f = fsName(a[0].v), g = fsName(a[1].v); if (!(f in fs)) return false; fs[g] = fs[f]; delete fs[f]; return true; },
    copy: a => { const f = fsName(a[0].v); if (!(f in fs)) return false; fs[fsName(a[1].v)] = fs[f]; return true; },
    mkdir: () => true, basename: a => toStr(a[0].v).replace(/^.*[\\/]/, ''), fopen: a => { const f = fsName(a[0].v); const mode = toStr(a[1].v).replace('b', ''); if (mode[0] === 'r' && !(f in fs)) { notice('Warning', `fopen(${toStr(a[0].v)}): Failed to open stream: No such file or directory`); return false; } if (mode[0] === 'w') fs[f] = ''; if (mode[0] === 'a' && !(f in fs)) fs[f] = ''; if (mode[0] === 'x') { if (f in fs) { notice('Warning', `fopen(${toStr(a[0].v)}): Failed to open stream: File exists`); return false; } fs[f] = ''; } const h = new PObj('resource', {}); h.res = { f, mode, pos: mode[0] === 'a' ? fs[f].length : 0, id: ++nextH }; handles.set(h.res.id, h.res); return h; },
    fclose: a => { const h = a[0].v; if (h && h.res) { handles.delete(h.res.id); h.res.closed = true; } return true; },
    fwrite: a => { const r = a[0].v && a[0].v.res; if (!r || r.closed) throw fatal('Uncaught TypeError: fwrite(): supplied resource is not a valid stream resource'); if (r.mode === 'r') { notice('Notice', 'fwrite(): Write of ' + toStr(a[1].v).length + ' bytes failed with errno=9 Bad file descriptor'); return false; } const v = toStr(a[1].v); const cur = fs[r.f]; if (r.mode[0] === 'a') { fs[r.f] = cur + v; r.pos = fs[r.f].length; } else { fs[r.f] = cur.slice(0, r.pos) + v + cur.slice(r.pos + v.length); r.pos += v.length; } return new TextEncoder().encode(v).length; },
    fgets: a => { const r = a[0].v && a[0].v.res; if (!r) return false; const t = fs[r.f]; if (r.pos >= t.length) return false; const e = t.indexOf('\n', r.pos); const line = e < 0 ? t.slice(r.pos) : t.slice(r.pos, e + 1); r.pos += line.length; return line; },
    fgetc: a => { const r = a[0].v && a[0].v.res; const t = fs[r.f]; if (r.pos >= t.length) return false; return t[r.pos++]; },
    fread: a => { const r = a[0].v && a[0].v.res; const n = numOf(a[1].v); const t = fs[r.f]; const v = t.slice(r.pos, r.pos + n); r.pos += v.length; return v; },
    feof: a => { const r = a[0].v && a[0].v.res; return !r || r.pos >= fs[r.f].length; },
    rewind: a => { const r = a[0].v && a[0].v.res; if (r) r.pos = 0; return true; },
    fputs: a => BUILTIN.fwrite(a), fputcsv: a => { const dl = a[2] ? toStr(a[2].v) : ','; const v = a[1].v.vals().map(x => { const s2 = toStr(x); return (s2.includes(dl) || /["\s\\]/.test(s2)) ? '"' + s2.replace(/"/g, '""') + '"' : s2; }).join(dl) + '\n'; return BUILTIN.fwrite([a[0], { v }]); },
    fgetcsv: a => { const line = BUILTIN.fgets([a[0]]); if (line === false) return false; const sep = a[2] ? toStr(a[2].v) : ','; const out = []; let cur = '', q = false; const L = line.replace(/\r?\n$/, ''); for (let i = 0; i < L.length; i++) { const c = L[i]; if (q) { if (c === '"' && L[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; } else if (c === '"') q = true; else if (c === sep) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return PArr.from(out); },
    strstr: a => { const h = toStr(a[0].v), n = toStr(a[1].v); const i = h.indexOf(n); if (i < 0) return false; return a[2] && truthy(a[2].v) ? h.slice(0, i) : h.slice(i); },
    stristr: a => { const h = toStr(a[0].v), n = toStr(a[1].v); const i = h.toLowerCase().indexOf(n.toLowerCase()); if (i < 0) return false; return a[2] && truthy(a[2].v) ? h.slice(0, i) : h.slice(i); },
    strrchr: a => { const h = toStr(a[0].v); const i = h.lastIndexOf(toStr(a[1].v)[0]); return i < 0 ? false : h.slice(i); },
    substr_count: a => { const h = toStr(a[0].v), n = toStr(a[1].v); if (!n) throw fatal('Uncaught ValueError: substr_count(): Argument #2 ($needle) cannot be empty'); return h.split(n).length - 1; },
    substr_replace: a => { const s2 = toStr(a[0].v); let st = numOf(a[2].v); if (st < 0) st = Math.max(0, s2.length + st); let len = a[3] ? numOf(a[3].v) : s2.length; if (len < 0) len = Math.max(0, s2.length - st + len); return s2.slice(0, st) + toStr(a[1].v) + s2.slice(st + len); },
    strncmp: a => strCase(toStr(a[0].v).slice(0, numOf(a[2].v)), toStr(a[1].v).slice(0, numOf(a[2].v))),
    strcasecmp: a => strCase(toStr(a[0].v).toLowerCase(), toStr(a[1].v).toLowerCase()),
    strncasecmp: a => strCase(toStr(a[0].v).toLowerCase().slice(0, numOf(a[2].v)), toStr(a[1].v).toLowerCase().slice(0, numOf(a[2].v))),
    strnatcmp: a => toStr(a[0].v).localeCompare(toStr(a[1].v), 'en', { numeric: true }), strnatcasecmp: a => toStr(a[0].v).toLowerCase().localeCompare(toStr(a[1].v).toLowerCase(), 'en', { numeric: true }),
    similar_text: a => { const x = toStr(a[0].v), y = toStr(a[1].v); const sim = (s1, s2) => { if (!s1.length || !s2.length) return 0; let max = 0, p1 = 0, p2 = 0; for (let i = 0; i < s1.length; i++) for (let j = 0; j < s2.length; j++) { let k = 0; while (i + k < s1.length && j + k < s2.length && s1[i + k] === s2[j + k]) k++; if (k > max) { max = k; p1 = i; p2 = j; } } return max ? max + sim(s1.slice(0, p1), s2.slice(0, p2)) + sim(s1.slice(p1 + max), s2.slice(p2 + max)) : 0; }; const r = sim(x, y); if (a[2] && a[2].__ref) a[2].__ref.set(fl(x.length + y.length ? r * 2 * 100 / (x.length + y.length) : 0)); return r; },
    levenshtein: a => { const x = toStr(a[0].v), y = toStr(a[1].v); const d = Array.from({ length: x.length + 1 }, (_, i) => [i]); for (let j = 1; j <= y.length; j++) d[0][j] = j; for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1)); return d[x.length][y.length]; },
    html_entity_decode: a => toStr(a[0].v).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&'),
    htmlspecialchars_decode: a => BUILTIN.html_entity_decode(a),
    urlencode: a => encodeURIComponent(toStr(a[0].v)).replace(/%20/g, '+').replace(/[!'()*~]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()), rawurlencode: a => encodeURIComponent(toStr(a[0].v)).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()), urldecode: a => decodeURIComponent(toStr(a[0].v).replace(/\+/g, ' ')),
    http_build_query: a => arrOf(a[0].v).keys().map(k => encodeURIComponent(k) + '=' + encodeURIComponent(toStr(a[0].v.get(k))).replace(/%20/g, '+')).join('&'),
    base64_encode: a => { const b = new TextEncoder().encode(toStr(a[0].v)); let bin = ''; b.forEach(x => (bin += String.fromCharCode(x))); return btoa(bin); }, base64_decode: a => { try { const bin = atob(toStr(a[0].v)); return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))); } catch (e) { return false; } },
    nl2br: a => toStr(a[0].v).replace(/(\r\n|\n)/g, '<br />$1'),
    uasort: a => sortArr(a[0].v, (x, y) => numOf(toNum(callAny(a[1].v, [{ v: x }, { v: y }]))), true), uksort: a => sortArr(a[0].v, (x, y) => numOf(toNum(callAny(a[1].v, [{ v: x }, { v: y }]))), true, true),
    natsort: a => sortArr(a[0].v, (x, y) => toStr(x).localeCompare(toStr(y), 'en', { numeric: true }), true), natcasesort: a => sortArr(a[0].v, (x, y) => toStr(x).toLowerCase().localeCompare(toStr(y).toLowerCase(), 'en', { numeric: true }), true),
    array_splice: a => { const arr = a[0].v; const vals = arr.vals(); let off = numOf(a[1].v); if (off < 0) off = Math.max(0, vals.length + off); let len = a[2] && a[2].v !== null ? numOf(a[2].v) : vals.length - off; if (len < 0) len = Math.max(0, vals.length - off + len); const repl = a[3] ? (a[3].v instanceof PArr ? a[3].v.vals() : [a[3].v]) : []; const removed = vals.splice(off, len, ...repl); const strKeys = arr.keys().filter(k => typeof k === 'string'); const old = new Map(arr.m); arr.m = new Map(); arr.next = 0; vals.forEach(v => { const sk = strKeys.find(k => old.get(k) === v && !arr.m.has(k)); if (sk !== undefined) arr.set(sk, v); else arr.push(v); }); return PArr.from(removed); },
    array_walk: a => { const arr = a[0].v; for (const k of arr.keys()) { let cur = arr.get(k); const r2 = { get: () => cur, set: v => { cur = v; } }; callAny(a[1].v, [{ v: cur, __ref: r2 }, { v: k }].concat(a[2] ? [a[2]] : [])); arr.set(k, cur); } return true; },
    array_reduce: a => { let acc = a[2] ? a[2].v : null; for (const v of arrOf(a[0].v).vals()) acc = callAny(a[1].v, [{ v: acc }, { v }]); return acc; },
    array_diff: a => { const out = new PArr(); const others = a.slice(1).flatMap(x => arrOf(x.v).vals().map(toStr)); for (const k of arrOf(a[0].v).keys()) if (!others.includes(toStr(a[0].v.get(k)))) out.set(k, a[0].v.get(k)); return out; },
    array_diff_key: a => { const out = new PArr(); for (const k of arrOf(a[0].v).keys()) if (!a.slice(1).some(x => arrOf(x.v).has(k))) out.set(k, a[0].v.get(k)); return out; },
    array_diff_assoc: a => { const out = new PArr(); for (const k of arrOf(a[0].v).keys()) if (!a.slice(1).some(x => arrOf(x.v).has(k) && toStr(x.v.get(k)) === toStr(a[0].v.get(k)))) out.set(k, a[0].v.get(k)); return out; },
    array_intersect: a => { const out = new PArr(); for (const k of arrOf(a[0].v).keys()) if (a.slice(1).every(x => arrOf(x.v).vals().map(toStr).includes(toStr(a[0].v.get(k))))) out.set(k, a[0].v.get(k)); return out; },
    array_intersect_key: a => { const out = new PArr(); for (const k of arrOf(a[0].v).keys()) if (a.slice(1).every(x => arrOf(x.v).has(k))) out.set(k, a[0].v.get(k)); return out; },
    array_fill_keys: a => { const out = new PArr(); for (const k of arrOf(a[0].v).vals()) out.set(k, copyVal(a[1].v)); return out; },
    array_pad: a => { const vals = arrOf(a[0].v).vals(); const n = numOf(a[1].v); const fill = Array(Math.max(0, Math.abs(n) - vals.length)).fill(a[2].v); return PArr.from(n < 0 ? fill.concat(vals) : vals.concat(fill)); },
    array_rand: a => { const ks = arrOf(a[0].v).keys(); const n = a[1] ? numOf(a[1].v) : 1; if (n === 1) return ks[Math.floor(rnd() * ks.length)]; return PArr.from(ks.slice(0, n)); },
    array_product: a => arrOf(a[0].v).vals().reduce((x, y) => arith('*', x, y), 1),
    array_key_last: a => { const ks = arrOf(a[0].v).keys(); return ks.length ? ks[ks.length - 1] : null; },
    count_chars: a => { const out = new PArr(); const counts = {}; for (const c of new TextEncoder().encode(toStr(a[0].v))) counts[c] = (counts[c] || 0) + 1; Object.keys(counts).map(Number).sort((x, y) => x - y).forEach(k => out.set(k, counts[k])); return out; },
    next: a => { const r = a[0].v; if (!(r instanceof PArr)) return false; r.__pos = (r.__pos || 0) + 1; const ks = r.keys(); return r.__pos < ks.length ? r.get(ks[r.__pos]) : false; },
    prev: a => { const r = a[0].v; r.__pos = (r.__pos || 0) - 1; const ks = r.keys(); return r.__pos >= 0 && r.__pos < ks.length ? r.get(ks[r.__pos]) : false; },
    key: a => { const r = a[0].v; const ks = arrOf(r).keys(); const i = r.__pos || 0; return i < ks.length ? ks[i] : null; },
    settype: a => { const t = toStr(a[1].v).toLowerCase(); const v = a[0].v; const nv = t === 'int' || t === 'integer' ? Math.trunc(numOf(toNum(v))) : t === 'float' || t === 'double' ? fl(numOf(toNum(v))) : t === 'string' ? toStr(v) : t === 'bool' || t === 'boolean' ? truthy(v) : t === 'array' ? (v instanceof PArr ? v : PArr.from(v === null ? [] : [v])) : null; if (a[0].__ref) a[0].__ref.set(nv); return true; },
    vsprintf: a => sprintf(toStr(a[0].v), arrOf(a[1].v).vals()), vprintf: a => { const s2 = sprintf(toStr(a[0].v), arrOf(a[1].v).vals()); echo(s2); return s2.length; },
    get_class: a => (a[0] && a[0].v instanceof PObj ? a[0].v.cls : false), get_parent_class: a => { const o2 = a[0].v; const d = o2 instanceof PObj ? o2.ucls : classes.get(toStr(o2).toLowerCase()); return d && d.parent ? d.parent : false; },
    method_exists: a => { const o2 = a[0].v; const d = o2 instanceof PObj ? o2.ucls : classes.get(toStr(o2).toLowerCase()); const m = toStr(a[1].v).toLowerCase(); return !!(d && findMethod(d, m)) || !!(o2 instanceof PObj && o2.methods && o2.methods[m]); },
    property_exists: a => { const o2 = a[0].v; const n = toStr(a[1].v); if (o2 instanceof PObj) return n in o2.p || !!(o2.vis && o2.vis[n]); const d = classes.get(toStr(o2).toLowerCase()); for (let c = d; c; c = parentOf(c)) if (c.props.some(x => x.n === n)) return true; return false; },
    class_exists: a => { const k = toStr(a[0].v).toLowerCase(); return (classes.has(k) && classes.get(k).kind === 'class') || pendingClasses.has(k) || k in BUILTIN_EXC || k === 'stdclass' || k === 'datetime'; },
    interface_exists: a => { const d = classes.get(toStr(a[0].v).toLowerCase()); return !!(d && d.kind === 'interface'); },
    get_object_vars: a => { const o2 = a[0].v; const out = new PArr(); if (o2 instanceof PObj) for (const [k, v] of Object.entries(o2.p)) { const vi = o2.vis && o2.vis[k]; if (!vi || canAccess(a.__scope || globals, vi.owner, vi.vis)) out.set(k, v); } return out; },
    get_class_methods: a => { const o2 = a[0].v; const d = o2 instanceof PObj ? o2.ucls : classes.get(toStr(o2).toLowerCase()); const out = []; const seen = new Set(); for (let c = d; c; c = parentOf(c)) for (const m of c.mmap.values()) if (!seen.has(m.name.toLowerCase()) && m.vis === 'public') { seen.add(m.name.toLowerCase()); out.push(m.name); } return PArr.from(out); },
    is_subclass_of: a => { const o2 = a[0].v; const cn = o2 instanceof PObj ? o2.cls : toStr(o2); const t = toStr(a[1].v).toLowerCase(); return cn.toLowerCase() !== t && ancestors(cn).has(t); },
    is_a: a => isA(a[0].v, toStr(a[1].v)),
    spl_object_id: a => (a[0].v instanceof PObj ? a[0].v.id || 0 : 0),
    is_callable: a => { const f = a[0].v; return !!(f && f.closure) || (typeof f === 'string' && (funcs.has(f.toLowerCase()) || f.toLowerCase() in BUILTIN)); },
    call_user_func: a => callAny(a[0].v, a.slice(1)), call_user_func_array: a => callAny(a[0].v, arrOf(a[1].v).vals().map(v => ({ v }))),
    func_get_args: () => new PArr(), filter_input: a => { const src = numOf(a[0].v) === 1 ? 'post' : 'get'; const v = (o[src] || {})[toStr(a[1].v)]; if (v === undefined) return null; return a[2] ? BUILTIN.filter_var([{ v }, a[2]]) : v; },
    trigger_error: a => { notice(a[1] && numOf(a[1].v) === 256 ? 'Fatal error' : a[1] && numOf(a[1].v) === 512 ? 'Warning' : 'Notice', toStr(a[0].v)); return true; },
    cal_days_in_month: a => new Date(Date.UTC(numOf(a[2].v), numOf(a[1].v), 0)).getUTCDate(),
    usleep: () => null, sleep: () => 0, flush: () => null, ob_get_clean: () => '', ob_end_flush: () => true,
    array_is_list: a => arrOf(a[0].v).keys().every((k, i) => k === i),
    password_hash: a => { const B = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; const enc = h => h.match(/../g).map(x => B[parseInt(x, 16) % 64]).join(''); const salt = enc(K.sha1hex('salt' + (++pwSeq)) + K.sha1hex('s' + pwSeq)).slice(0, 22); return '$2y$10$' + salt + enc(K.sha1hex(salt + toStr(a[0].v)) + K.sha1hex(toStr(a[0].v) + salt)).slice(0, 31); },
    password_verify: a => { const h = toStr(a[1].v); if (!/^\$2y\$10\$.{53}$/.test(h)) return false; const B = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; const enc = x => x.match(/../g).map(y => B[parseInt(y, 16) % 64]).join(''); const salt = h.slice(7, 29); return h.slice(29) === enc(K.sha1hex(salt + toStr(a[0].v)) + K.sha1hex(toStr(a[0].v) + salt)).slice(0, 31); },
    password_get_info: a => PArr.assoc({ algo: '2y', algoName: 'bcrypt' }),
    sha1: a => K.sha1hex ? K.sha1hex(toStr(a[0].v)) : '', crc32: a => { let c, crc = 0xFFFFFFFF; for (const b of new TextEncoder().encode(toStr(a[0].v))) { c = (crc ^ b) & 0xFF; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xFFFFFFFF) >>> 0; },
    iterator_to_array: a => (a[0].v instanceof PArr ? a[0].v.copy() : new PArr()),
  });
  for (const k of ['strstr', 'stristr']) BUILTIN[k] = BUILTIN[k];
  function resM(r, m) { if (!(r instanceof PObj) || r.cls !== 'mysqli_result') return () => { throw fatal(`Uncaught TypeError: mysqli_${m}(): Argument #1 ($result) must be of type mysqli_result, ${typeName(r)} given`); }; return a => r.methods[m](a); }
  function callAny(f, args) { if (f && f.closure) return callUser(f.closure, args, curLine); const n = toStr(f).toLowerCase(); if (funcs.has(n)) return callUser(funcs.get(n), args, curLine); if (BUILTIN[n]) return BUILTIN[n](args, globals); throw fatal(`Uncaught Error: Call to undefined function ${f}()`); }
  function callFn(scope, name, args, line) {
    const n = name.toLowerCase();
    if (funcs.has(n)) return callUser(funcs.get(n), evArgs(scope, args), line);
    const b = BUILTIN[n];
    if (!b) throw fatal(`Uncaught Error: Call to undefined function ${name}()`, line);
    return b(evArgs(scope, args), scope);
  }

  // --- uruchomienie ---
  let err = null;
  try { execBlock(globals, ast.body); }
  catch (x) {
    if (x instanceof Exit) { }
    else if (x instanceof Thrown) { const ob = x.obj; echo(`<br />\n<b>Fatal error</b>:  Uncaught ${ob.cls}: ${ob.p.message} in ${file}:${x.line}\nStack trace:\n#0 {main}\n  thrown in <b>${file}</b> on line <b>${x.line}</b><br />\n`); err = { kind: 'exception', msg: ob.p.message, line: x.line }; }
    else if (x instanceof PhpError) { const ln = x.line || curLine; echo(`<br />\n<b>Fatal error</b>:  ${x.message}${/^Uncaught/.test(x.message) ? ` in ${file}:${ln}\nStack trace:\n#0 {main}\n  thrown` : ''} in <b>${file}</b> on line <b>${ln}</b><br />\n`); err = { kind: 'fatal', msg: x.message, line: ln, sql: x.cls === 'mysqli_sql_exception' }; }
    else if (x instanceof Brk || x instanceof Cont) { echo(`<br />\n<b>Fatal error</b>:  'break' not in the 'loop' or 'switch' context in <b>${file}</b> on line <b>${curLine}</b><br />\n`); err = { kind: 'fatal', msg: 'break', line: curLine }; }
    else if (x instanceof Ret) { }
    else if (x instanceof RangeError) { echo(`<br />\n<b>Fatal error</b>:  Allowed memory size of 134217728 bytes exhausted (tried to allocate 262144 bytes) in <b>${file}</b> on line <b>${curLine}</b><br />\n`); err = { kind: 'fatal', msg: 'memory', line: curLine }; }
    else throw x;
  }
  const html = out.join('');
  const sess = globals.vars.get('_SESSION') || new PArr(); const toPlain = v => (v instanceof PArr ? Object.fromEntries(v.keys().map(k => [k, toPlain(v.get(k))])) : v instanceof F ? v.f : v instanceof PObj ? '[' + v.cls + ']' : v);
  return { html, err, warnings: (html.match(/<b>Warning<\/b>/g) || []).length, session: resState.destroyed ? {} : (resState.sessionStarted ? toPlain(sess) : (o.session || {})), sessionStarted: resState.sessionStarted, cookies: resState.cookies, headers: resState.headers, location: resState.location || null, status: resState.status, fs };
}

G.KPHP = { run, parse, lex };
})(typeof window !== 'undefined' ? window : globalThis);
