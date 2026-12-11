/* ===== KapiSQL – wartości, porównania, wyrażenia i funkcje ===== */
(function (K) {
'use strict';
const E = (code, state, msg) => new K.SqlError(code, state, msg);

/* DECIMAL: liczba + liczba miejsc po przecinku (wyświetlana jak w MySQL: 3.5000) */
class Dec {
  constructor(v, s) { this.s = Math.max(0, Math.min(30, s | 0)); this.v = roundTo(+v, this.s); }
  toString() { return fixed(this.v, this.s); }
  valueOf() { return this.v; }
  toJSON() { return { $d: this.toString() }; }
}
K.Dec = Dec;
function roundTo(v, s) { if (!isFinite(v)) return v; const f = Math.pow(10, s); const r = Math.round(Math.abs(v) * f + 1e-9) / f; return v < 0 ? -r : r; }
function fixed(v, s) { if (!isFinite(v)) return String(v); let t = Math.abs(v).toFixed(s); if (+t === 0) return (0).toFixed(s); return (v < 0 ? '-' : '') + t; }
K.roundTo = roundTo;
const isDec = v => v instanceof Dec;
const isNum = v => typeof v === 'number' || isDec(v);
K.isNum = isNum;
const scaleOf = v => (isDec(v) ? v.s : 0);
K.unJSON = v => (v && typeof v === 'object' && '$d' in v ? new Dec(v.$d, (String(v.$d).split('.')[1] || '').length) : v);

/* liczba z napisu jak w MySQL: wiodący fragment liczbowy, inaczej 0 */
function strNum(s) { const m = /^\s*[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s); return m ? +m[0] : 0; }
const num = v => (v === null || v === undefined ? null : typeof v === 'number' ? v : isDec(v) ? v.v : typeof v === 'boolean' ? +v : strNum(String(v)));
K.num = num;
function str(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return fmtNum(v);
  return String(v);
}
K.str = str;
function fmtNum(v) {
  if (Number.isInteger(v)) return String(v);
  if (!isFinite(v)) return String(v);
  let s = String(+v.toPrecision(15));
  if (/e/.test(s)) { const [m, e] = s.split('e'); s = m + 'e' + (e[0] === '-' ? e : '+' + e.replace('+', '')); }
  return s;
}
K.fmtNum = fmtNum;
const truthy = v => { if (v === null || v === undefined) return null; const n = num(v); return n !== 0; };
K.truthy = truthy;
const B = b => (b === null ? null : b ? 1 : 0);

/* porównanie napisów: utf8mb4_polish_ci – bez rozróżniania wielkości liter, z polską kolejnością */
const COLL = typeof Intl !== 'undefined' ? new Intl.Collator('pl', { sensitivity: 'accent' }) : null;
const scmp = (a, b) => { a = a.replace(/ +$/, ''); b = b.replace(/ +$/, ''); return COLL ? COLL.compare(a, b) : (a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0); };
K.scmp = scmp;
const looksDate = s => /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/.test(s);
function cmp(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return null;
  if (isNum(a) && isNum(b)) { const x = num(a), y = num(b); return x < y ? -1 : x > y ? 1 : 0; }
  if (isNum(a) || isNum(b)) {
    const s = isNum(a) ? b : a;
    if (looksDate(String(s))) { /* liczba vs data: porównanie napisów */ }
    else { const x = num(a), y = num(b); return x < y ? -1 : x > y ? 1 : 0; }
  }
  const c = scmp(String(a), String(b)); return c < 0 ? -1 : c > 0 ? 1 : 0;
}
K.cmp = cmp;
// do sortowania: NULL najpierw (jak w MySQL przy ASC)
K.sortCmp = (a, b) => { if (a === null || a === undefined) return (b === null || b === undefined) ? 0 : -1; if (b === null || b === undefined) return 1; return cmp(a, b); };
// klucz do grupowania / DISTINCT (bez rozróżniania wielkości liter)
K.keyOf = v => (v === null || v === undefined ? '\u0000N' : isNum(v) ? 'n' + num(v) : 's' + String(v).replace(/ +$/, '').toLocaleLowerCase('pl'));

/* ---------- daty ---------- */
const pad = (n, w = 2) => String(Math.abs(n)).padStart(w, '0');
function parseDT(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' || isDec(v)) { const s = String(Math.trunc(num(v))); if (/^\d{8}$/.test(s)) v = s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6); else if (/^\d{14}$/.test(s)) v = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)} ${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12)}`; else return null; }
  const m = /^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2})(?:\.\d+)?)?)?\s*$/.exec(String(v));
  if (!m) { const m2 = /^\s*(\d{4})(\d{2})(\d{2})\s*$/.exec(String(v)); if (!m2) return null; return mk(+m2[1], +m2[2], +m2[3], 0, 0, 0, false); }
  return mk(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), m[4] !== undefined);
}
function mk(y, mo, d, h, mi, s, hasTime) {
  if (mo < 1 || mo > 12 || d < 1 || d > daysIn(y, mo) || h > 23 || mi > 59 || s > 59) return null;
  return { y, mo, d, h, mi, s, hasTime };
}
const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
K.parseDT = parseDT;
const dStr = t => `${pad(t.y, 4)}-${pad(t.mo)}-${pad(t.d)}`;
const dtStr = t => `${dStr(t)} ${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}`;
K.dStr = dStr; K.dtStr = dtStr;
const toMs = t => Date.UTC(t.y, t.mo - 1, t.d, t.h || 0, t.mi || 0, t.s || 0);
const fromMs = (ms, hasTime) => { const d = new Date(ms); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), hasTime }; };
const dayNo = t => Math.floor(toMs(t) / 86400000);
function parseTime(v) { const m = /^\s*(-?)(\d{1,3}):(\d{1,2})(?::(\d{1,2}))?\s*$/.exec(String(v)); if (!m) { const t = parseDT(v); return t ? (t.h * 3600 + t.mi * 60 + t.s) : null; } return (m[1] ? -1 : 1) * (+m[2] * 3600 + +m[3] * 60 + +(m[4] || 0)); }
const tStr = sec => { const neg = sec < 0; sec = Math.abs(sec); return (neg ? '-' : '') + pad(Math.floor(sec / 3600)) + ':' + pad(Math.floor(sec / 60) % 60) + ':' + pad(sec % 60); };
K.parseTime = parseTime; K.tStr = tStr;
function addInterval(t, n, unit) {
  unit = unit.replace(/S$/, '');
  if (unit === 'YEAR' || unit === 'MONTH' || unit === 'QUARTER') {
    const months = unit === 'YEAR' ? n * 12 : unit === 'QUARTER' ? n * 3 : n;
    let tot = t.y * 12 + (t.mo - 1) + months; const y = Math.floor(tot / 12), mo = tot - y * 12 + 1;
    return Object.assign({}, t, { y, mo, d: Math.min(t.d, daysIn(y, mo)) });
  }
  const sec = { SECOND: 1, MINUTE: 60, HOUR: 3600, DAY: 86400, WEEK: 604800 }[unit];
  if (!sec) throw K.syntax(unit);
  const r = fromMs(toMs(t) + n * sec * 1000, t.hasTime || sec < 86400);
  return r;
}
const DAYN = { pl: ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const MONN = { pl: ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
function dateFormat(t, f, lc) {
  const L = lc === 'pl_PL' ? 'pl' : 'en';
  const wd = new Date(toMs(t)).getUTCDay();
  return f.replace(/%(.)/g, (m, c) => ({
    Y: pad(t.y, 4), y: pad(t.y % 100), m: pad(t.mo), c: String(t.mo), d: pad(t.d), e: String(t.d), H: pad(t.h), k: String(t.h), i: pad(t.mi), s: pad(t.s), S: pad(t.s),
    h: pad(((t.h + 11) % 12) + 1), I: pad(((t.h + 11) % 12) + 1), l: String(((t.h + 11) % 12) + 1), p: t.h < 12 ? 'AM' : 'PM', T: `${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}`, r: `${pad(((t.h + 11) % 12) + 1)}:${pad(t.mi)}:${pad(t.s)} ${t.h < 12 ? 'AM' : 'PM'}`,
    W: DAYN[L][wd], a: DAYN[L][wd].slice(0, 3), w: String(wd), M: MONN[L][t.mo - 1], b: MONN[L][t.mo - 1].slice(0, 3), j: pad(dayNo(t) - dayNo({ y: t.y, mo: 1, d: 1 }) + 1, 3), '%': '%',
    D: t.d + (t.d % 10 === 1 && t.d !== 11 ? 'st' : t.d % 10 === 2 && t.d !== 12 ? 'nd' : t.d % 10 === 3 && t.d !== 13 ? 'rd' : 'th'),
  })[c] ?? c);
}

/* ---------- operacje arytmetyczne ---------- */
function arith(op, a, b, sess) {
  if (a === null || b === null || a === undefined || b === undefined) return null;
  const x = num(a), y = num(b);
  const dec = (isDec(a) || isDec(b) || (typeof a === 'string' && /\./.test(a)) || (typeof b === 'string' && /\./.test(b)));
  const flt = (typeof a === 'number' && !Number.isInteger(a)) || (typeof b === 'number' && !Number.isInteger(b)) || typeof a === 'string' || typeof b === 'string';
  switch (op) {
    case '+': case '-': case '*': {
      const r = op === '+' ? x + y : op === '-' ? x - y : x * y;
      if (isDec(a) || isDec(b)) { const s = op === '*' ? scaleOf(a) + scaleOf(b) : Math.max(scaleOf(a), scaleOf(b)); return new Dec(r, s); }
      if (flt && !dec) return r;
      return r;
    }
    case '/': {
      if (y === 0) { if (sess) sess.warn(1365, 'Division by 0'); return null; }
      if ((typeof a === 'number' && !Number.isInteger(a) && !isDec(a)) || (typeof b === 'number' && !Number.isInteger(b) && !isDec(b)) || typeof a === 'string' || typeof b === 'string') return x / y;
      return new Dec(x / y, scaleOf(a) + 4);
    }
    case 'DIV': { if (y === 0) { if (sess) sess.warn(1365, 'Division by 0'); return null; } return Math.trunc(x / y); }
    case '%': { if (y === 0) { if (sess) sess.warn(1365, 'Division by 0'); return null; } const r = x % y; return isDec(a) || isDec(b) ? new Dec(r, Math.max(scaleOf(a), scaleOf(b))) : r; }
    case '^': return (x ^ y) >>> 0;
    case '&': return (x & y) >>> 0;
    case '|': return (x | y) >>> 0;
    case '<<': return (x << y) >>> 0;
    case '>>': return x >>> y;
  }
  throw K.syntax(op);
}
K.arith = arith;

function likeRe(pat, esc) {
  esc = esc || '\\'; let re = '';
  for (let i = 0; i < pat.length; i++) { const c = pat[i]; if (c === esc && i + 1 < pat.length) { re += pat[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); continue; } re += c === '%' ? '[\\s\\S]*' : c === '_' ? '[\\s\\S]' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  return new RegExp('^' + re + '$', 'i');
}
// LIKE bez rozróżniania wielkości liter, ale z rozróżnianiem ogonków (jak utf8mb4_polish_ci)
K.like = (s, pat, esc) => likeRe(String(pat), esc).test(String(s));

/* ---------- agregaty ---------- */
const AGG = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'GROUP_CONCAT', 'STD', 'STDDEV', 'STDDEV_POP', 'VARIANCE', 'VAR_POP', 'BIT_AND', 'BIT_OR']);
K.AGG = AGG;
function hasAgg(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.k === 'fn' && AGG.has(e.n)) return true;
  if (e.k === 'sub' || e.k === 'exists' || e.k === 'in' && e.sub) { if (e.k === 'in') return hasAgg(e.a); return false; }
  for (const k of ['a', 'b', 'lo', 'hi', 'n', 'e', 'base', 'els', 'esc']) if (e[k] && hasAgg(e[k])) return true;
  if (e.args && e.args.some(hasAgg)) return true;
  if (e.l && e.l.some(hasAgg)) return true;
  if (e.whens && e.whens.some(w => hasAgg(w[0]) || hasAgg(w[1]))) return true;
  return false;
}
K.hasAgg = hasAgg;

/* ---------- ewaluacja ----------
   ctx: { sess, env (wiersz: ramki), grp (lista wierszy grupy), al (wartości aliasów), clause } */
function lookup(ctx, e) {
  let env = ctx.env; const tn = e.t ? e.t.toLowerCase() : null, n = e.n.toLowerCase();
  let depth = 0;
  while (env) {
    let hit = null, cnt = 0;
    for (const f of env.frames) {
      if (tn && f.alias !== tn) continue;
      if (tn && e.db && f.db && f.db !== e.db.toLowerCase()) continue;
      const i = f.lc.indexOf(n);
      if (i >= 0 && !(f.hide && f.hide.has(n) && !tn)) { cnt++; if (!hit) hit = [f, i]; }
    }
    if (cnt > 1) throw E(1052, '23000', `Column '${e.n}' in ${ctx.clause || 'field list'} is ambiguous`);
    if (hit) { if (depth) ctx.correlated = true; const al = hit[0].allow; if (al && !al.set.has(n)) throw E(1143, '42000', `SELECT command denied to user '${al.who.user}'@'${al.who.host}' for column '${hit[0].cols[hit[1]]}' in table '${hit[0].tname}'`); return hit; }
    env = env.outer; depth++;
  }
  return null;
}
K.lookup = lookup;
function colVal(ctx, e) {
  // aliasy z listy SELECT (HAVING / ORDER BY)
  if (!e.t && ctx.al && Object.prototype.hasOwnProperty.call(ctx.al, e.n.toLowerCase()) && ctx.preferAlias) return ctx.al[e.n.toLowerCase()];
  if (!ctx.env && ctx.grp) return null;
  const h = lookup(ctx, e);
  if (h) { if (ctx.grp && ctx.grp.length && ctx.nonAggRef) ctx.nonAggRef(e); return h[0].vals[h[1]]; }
  if (!e.t && ctx.al && Object.prototype.hasOwnProperty.call(ctx.al, e.n.toLowerCase())) return ctx.al[e.n.toLowerCase()];
  throw E(1054, '42S22', `Unknown column '${e.t ? e.t + '.' : ''}${e.n}' in '${ctx.clause || 'field list'}'`);
}

function ev(e, ctx) {
  switch (e.k) {
    case 'lit': if (e.dec !== undefined && typeof e.v === 'number') return new Dec(e.v, e.dec); return e.v;
    case 'col': return colVal(ctx, e);
    case 'var': {
      if (e.n.startsWith('@@')) return ctx.sess.sysvar(e.n.slice(2));
      const v = ctx.sess.vars[e.n.slice(1)]; return v === undefined ? null : v;
    }
    case 'setvar': { const v = ev(e.e, ctx); ctx.sess.vars[e.n.slice(1)] = v; return v; }
    case 'param': throw E(1210, 'HY000', 'Incorrect arguments to EXECUTE');
    case 'default': throw E(1064, '42000', "DEFAULT is only allowed in INSERT/UPDATE");
    case 'neg': { const v = ev(e.a, ctx); if (v === null) return null; return isDec(v) ? new Dec(-v.v, v.s) : -num(v); }
    case 'not': { const v = truthy(ev(e.a, ctx)); return v === null ? null : B(!v); }
    case 'bnot': { const v = ev(e.a, ctx); return v === null ? null : (~num(v)) >>> 0; }
    case 'and': { const a = truthy(ev(e.a, ctx)); if (a === false) return 0; const b = truthy(ev(e.b, ctx)); if (b === false) return 0; return a === null || b === null ? null : 1; }
    case 'or': { const a = truthy(ev(e.a, ctx)); if (a === true) return 1; const b = truthy(ev(e.b, ctx)); if (b === true) return 1; return a === null || b === null ? null : 0; }
    case 'xor': { const a = truthy(ev(e.a, ctx)), b = truthy(ev(e.b, ctx)); return a === null || b === null ? null : B(a !== b); }
    case 'cmp': {
      const a = ev(e.a, ctx), b = ev(e.b, ctx);
      if (e.op === '<=>') { if (a === null || b === null) return B(a === null && b === null); return B(cmp(a, b) === 0); }
      if (Array.isArray(a) || Array.isArray(b)) return rowCmp(e.op, a, b);
      const c = cmp(a, b); if (c === null) return null;
      return B({ '=': c === 0, '<>': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[e.op]);
    }
    case 'row': return e.l.map(x => ev(x, ctx));
    case 'is': {
      const v = ev(e.a, ctx); let r;
      if (e.what === 'NULL') r = v === null || v === undefined; else { const t = truthy(v); r = e.what === 'TRUE' ? t === true : t === false; }
      return B(r !== e.neg);
    }
    case 'in': {
      const a = ev(e.a, ctx); if (a === null) return null;
      let vals;
      if (e.sub) { const r = K.runSub(e.sub, ctx); if (r.cols.length !== 1) throw E(1241, '21000', 'Operand should contain 1 column(s)'); vals = r.rows.map(x => x[0]); }
      else vals = e.l.map(x => ev(x, ctx));
      let sawNull = false;
      for (const v of vals) { const c = Array.isArray(a) ? (rowCmp('=', a, v) ? 0 : 1) : cmp(a, v); if (c === 0) return B(!e.neg); if (c === null) sawNull = true; }
      return sawNull ? null : B(e.neg);
    }
    case 'between': {
      const a = ev(e.a, ctx), lo = ev(e.lo, ctx), hi = ev(e.hi, ctx);
      const c1 = cmp(a, lo), c2 = cmp(a, hi); if (c1 === null || c2 === null) return null;
      return B((c1 >= 0 && c2 <= 0) !== e.neg);
    }
    case 'like': { const a = ev(e.a, ctx), b = ev(e.b, ctx); if (a === null || b === null) return null; const esc = e.esc ? str(ev(e.esc, ctx)) : null; return B(K.like(str(a), str(b), esc) !== e.neg); }
    case 'regexp': { const a = ev(e.a, ctx), b = ev(e.b, ctx); if (a === null || b === null) return null; let re; try { re = new RegExp(str(b), 'i'); } catch (x) { throw E(1139, '42000', `Got error 'invalid regex' from regexp`); } return B(re.test(str(a)) !== e.neg); }
    case 'exists': { const r = K.runSub(e.q, ctx, 1); return B(r.rows.length > 0); }
    case 'sub': {
      const r = K.runSub(e.q, ctx, 2);
      if (r.cols.length !== 1) throw E(1241, '21000', 'Operand should contain 1 column(s)');
      if (r.rows.length > 1) throw E(1242, '21000', 'Subquery returns more than 1 row');
      return r.rows.length ? r.rows[0][0] : null;
    }
    case 'quant': {
      const a = ev(e.a, ctx); const r = K.runSub(e.sub, ctx); if (r.cols.length !== 1) throw E(1241, '21000', 'Operand should contain 1 column(s)');
      const vals = r.rows.map(x => x[0]); const op = e.op;
      const test = v => { const c = cmp(a, v); if (c === null) return null; return { '=': c === 0, '<>': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[op]; };
      if (e.q === 'ALL') { let nul = false; for (const v of vals) { const t = test(v); if (t === false) return 0; if (t === null) nul = true; } return nul ? null : 1; }
      let nul = false; for (const v of vals) { const t = test(v); if (t === true) return 1; if (t === null) nul = true; } return nul ? null : 0;
    }
    case 'bin': return arith(e.op, ev(e.a, ctx), ev(e.b, ctx), ctx.sess);
    case 'case': {
      if (e.base) { const b = ev(e.base, ctx); for (const [w, r] of e.whens) if (cmp(b, ev(w, ctx)) === 0) return ev(r, ctx); }
      else for (const [w, r] of e.whens) if (truthy(ev(w, ctx)) === true) return ev(r, ctx);
      return e.els ? ev(e.els, ctx) : null;
    }
    case 'cast': return castTo(ev(e.e, ctx), e.ty, ctx.sess);
    case 'interval': throw K.syntax('INTERVAL');
    case 'dateadd': {
      const a = ev(e.a, ctx), n = ev(e.n, ctx); if (a === null || n === null) return null;
      const t = parseDT(a); if (!t) { ctx.sess.warn(1292, `Incorrect datetime value: '${str(a)}'`); return null; }
      let r;
      if (/_/.test(e.unit)) { // DAY_HOUR itp. – rzadkie: liczymy ostatnią jednostkę
        const parts = String(str(n)).split(/[^\d]+/).map(Number); const units = e.unit.split('_'); r = t; parts.forEach((v, i) => { r = addInterval(r, e.sign * v, units[i] || units[units.length - 1]); });
      } else r = addInterval(t, e.sign * Math.trunc(num(n)), e.unit);
      return r.hasTime || t.hasTime ? dtStr(r) : dStr(r);
    }
    case 'fn': return K.callFn(e, ctx);
    case 'star': throw K.syntax('*');
  }
  throw K.syntax(e.k);
}
K.ev = ev;
function rowCmp(op, a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) throw E(1241, '21000', `Operand should contain ${Array.isArray(a) ? a.length : 1} column(s)`);
  for (let i = 0; i < a.length; i++) { const c = cmp(a[i], b[i]); if (c === null) return null; if (c !== 0) return B(op === '<>' ? true : op === '<' || op === '<=' ? c < 0 : op === '>' || op === '>=' ? c > 0 : false); }
  return B(op === '=' || op === '<=' || op === '>=');
}

function castTo(v, ty, sess) {
  if (v === null) return null;
  switch (ty.base) {
    case 'CHAR': case 'VARCHAR': case 'TEXT': case 'BINARY': return ty.len ? str(v).slice(0, ty.len) : str(v);
    case 'INT': case 'BIGINT': case 'TINYINT': case 'SMALLINT': { const n = Math.round(num(v)); return ty.unsigned && n < 0 ? n + 18446744073709551616 : n; }
    case 'DECIMAL': return new Dec(num(v), ty.scale || 0);
    case 'DOUBLE': case 'FLOAT': return num(v);
    case 'DATE': { const t = parseDT(v); return t ? dStr(t) : null; }
    case 'DATETIME': case 'TIMESTAMP': { const t = parseDT(v); return t ? dtStr(t) : null; }
    case 'TIME': { const s = parseTime(v); return s === null ? null : tStr(s); }
  }
  if (/^(SIGNED|UNSIGNED)$/.test(ty.base)) return Math.trunc(num(v));
  return v;
}
K.castTo = castTo;

/* ---------- funkcje ---------- */
function aggVals(e, ctx) {
  const out = [];
  for (const env of ctx.grp) {
    const c = Object.assign({}, ctx, { env, grp: null, al: null });
    if (e.star) { out.push(1); continue; }
    const vals = e.args.map(a => ev(a, c));
    if (e.n === 'COUNT' && vals.length > 1) { if (vals.every(v => v !== null && v !== undefined)) out.push(vals.length === 1 ? vals[0] : vals); continue; }
    out.push(e.n === 'GROUP_CONCAT' ? { v: vals, o: (e.order || []).map(o => ev(o.e, c)) } : vals[0]);
  }
  return out;
}
function agg(e, ctx) {
  if (!ctx.grp) throw E(1111, 'HY000', 'Invalid use of group function');
  let vals = aggVals(e, ctx);
  if (e.n === 'GROUP_CONCAT') {
    vals = vals.filter(x => x.v.every(y => y !== null && y !== undefined));
    if (e.distinct) { const seen = new Set(); vals = vals.filter(x => { const k = x.v.map(K.keyOf).join('|'); if (seen.has(k)) return false; seen.add(k); return true; }); }
    if (e.order) vals.sort((a, b) => { for (let i = 0; i < e.order.length; i++) { const c = K.sortCmp(a.o[i], b.o[i]); if (c) return e.order[i].desc ? -c : c; } return 0; });
    if (!vals.length) return null;
    return vals.map(x => x.v.map(str).join('')).join(e.sep !== undefined ? e.sep : ',');
  }
  vals = vals.filter(v => v !== null && v !== undefined);
  if (e.distinct) { const seen = new Set(); vals = vals.filter(v => { const k = Array.isArray(v) ? v.map(K.keyOf).join('|') : K.keyOf(v); if (seen.has(k)) return false; seen.add(k); return true; }); }
  switch (e.n) {
    case 'COUNT': return vals.length;
    case 'SUM': { if (!vals.length) return null; const s = vals.reduce((a, v) => a + num(v), 0); const anyFloat = vals.some(v => typeof v === 'number' && !Number.isInteger(v) || typeof v === 'string'); if (anyFloat) return s; return new Dec(s, Math.max(0, ...vals.map(scaleOf))); }
    case 'AVG': { if (!vals.length) return null; const s = vals.reduce((a, v) => a + num(v), 0) / vals.length; const anyFloat = vals.some(v => typeof v === 'number' && !Number.isInteger(v) || typeof v === 'string'); if (anyFloat) return s; return new Dec(s, Math.max(0, ...vals.map(scaleOf)) + 4); }
    case 'MIN': return vals.length ? vals.reduce((m, v) => (cmp(v, m) < 0 ? v : m)) : null;
    case 'MAX': return vals.length ? vals.reduce((m, v) => (cmp(v, m) > 0 ? v : m)) : null;
    case 'STD': case 'STDDEV': case 'STDDEV_POP': case 'VARIANCE': case 'VAR_POP': {
      if (!vals.length) return null; const n = vals.map(num); const m = n.reduce((a, b) => a + b, 0) / n.length; const v = n.reduce((a, b) => a + (b - m) * (b - m), 0) / n.length; return /VAR/.test(e.n) ? v : Math.sqrt(v);
    }
    case 'BIT_AND': return vals.reduce((a, v) => a & num(v), -1) >>> 0;
    case 'BIT_OR': return vals.reduce((a, v) => a | num(v), 0) >>> 0;
  }
}
const nn = (a, f) => (a.some(v => v === null || v === undefined) ? null : f(...a));
const FN = {
  CONCAT: a => nn(a, (...x) => x.map(str).join('')),
  CONCAT_WS: a => (a[0] === null ? null : a.slice(1).filter(v => v !== null).map(str).join(str(a[0]))),
  UPPER: a => nn(a, s => str(s).toLocaleUpperCase('pl')), UCASE: a => FN.UPPER(a),
  LOWER: a => nn(a, s => str(s).toLocaleLowerCase('pl')), LCASE: a => FN.LOWER(a),
  LENGTH: a => nn(a, s => new TextEncoder().encode(str(s)).length), OCTET_LENGTH: a => FN.LENGTH(a),
  CHAR_LENGTH: a => nn(a, s => [...str(s)].length), CHARACTER_LENGTH: a => FN.CHAR_LENGTH(a),
  SUBSTRING: a => nn(a, (s, p, l) => { s = [...str(s)]; p = Math.trunc(num(p)); if (p === 0) return ''; const st = p > 0 ? p - 1 : s.length + p; if (st < 0) return ''; return s.slice(st, l === undefined ? undefined : st + Math.max(0, Math.trunc(num(l)))).join(''); }),
  SUBSTR: a => FN.SUBSTRING(a), MID: a => FN.SUBSTRING(a),
  LEFT: a => nn(a, (s, n) => [...str(s)].slice(0, Math.max(0, num(n))).join('')),
  RIGHT: a => nn(a, (s, n) => { const c = [...str(s)]; n = Math.max(0, num(n)); return n ? c.slice(-n).join('') : ''; }),
  LTRIM: a => nn(a, s => str(s).replace(/^ +/, '')), RTRIM: a => nn(a, s => str(s).replace(/ +$/, '')),
  REPLACE: a => nn(a, (s, f, t) => (str(f) === '' ? str(s) : str(s).split(str(f)).join(str(t)))),
  REVERSE: a => nn(a, s => [...str(s)].reverse().join('')),
  REPEAT: a => nn(a, (s, n) => str(s).repeat(Math.max(0, num(n)))),
  SPACE: a => nn(a, n => ' '.repeat(Math.max(0, num(n)))),
  LPAD: a => nn(a, (s, n, p) => { s = str(s); n = num(n); p = str(p); if (s.length >= n) return s.slice(0, n); if (!p) return null; let pre = ''; while (pre.length < n - s.length) pre += p; return pre.slice(0, n - s.length) + s; }),
  RPAD: a => nn(a, (s, n, p) => { s = str(s); n = num(n); p = str(p); if (s.length >= n) return s.slice(0, n); if (!p) return null; let post = ''; while (post.length < n - s.length) post += p; return s + post.slice(0, n - s.length); }),
  LOCATE: a => nn(a, (sub, s, pos) => { const st = pos === undefined ? 0 : num(pos) - 1; const i = str(s).toLowerCase().indexOf(str(sub).toLowerCase(), Math.max(0, st)); return i + 1; }),
  INSTR: a => nn(a, (s, sub) => str(s).toLowerCase().indexOf(str(sub).toLowerCase()) + 1),
  POSITION: a => FN.LOCATE(a),
  ASCII: a => nn(a, s => (str(s).length ? str(s).charCodeAt(0) : 0)),
  CHAR: a => a.filter(v => v !== null).map(v => String.fromCharCode(num(v))).join(''),
  STRCMP: a => nn(a, (x, y) => { const c = scmp(str(x), str(y)); return c < 0 ? -1 : c > 0 ? 1 : 0; }),
  FIELD: a => { if (a[0] === null) return 0; for (let i = 1; i < a.length; i++) if (cmp(a[0], a[i]) === 0) return i; return 0; },
  ELT: a => { const n = num(a[0]); return n >= 1 && n < a.length ? a[n] : null; },
  FIND_IN_SET: a => nn(a, (s, l) => str(l).split(',').findIndex(x => scmp(x, str(s)) === 0) + 1),
  FORMAT: a => nn(a.slice(0, 2), (v, d) => { d = Math.max(0, Math.trunc(num(d))); const s = fixed(roundTo(num(v), d), d); const [i, f] = s.replace('-', '').split('.'); const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, a[2] && /^pl|de/i.test(str(a[2])) ? '.' : ','); return (num(v) < 0 ? '-' : '') + g + (f ? (a[2] && /^pl|de/i.test(str(a[2])) ? ',' : '.') + f : ''); }),
  ABS: a => nn(a, v => (isDec(v) ? new Dec(Math.abs(v.v), v.s) : Math.abs(num(v)))),
  SIGN: a => nn(a, v => Math.sign(num(v))),
  ROUND: a => nn(a, (v, d) => { d = d === undefined ? 0 : Math.trunc(num(d)); const r = roundTo(num(v), d); if (isDec(v)) return new Dec(r, Math.max(0, Math.min(d, v.s))); if (typeof v === 'number' && Number.isInteger(v)) return d >= 0 ? v : r; if (typeof v === 'number') return r; return r; }),
  TRUNCATE: a => nn(a, (v, d) => { d = Math.trunc(num(d)); const f = Math.pow(10, d); const r = Math.trunc(num(v) * f + (num(v) >= 0 ? 1e-9 : -1e-9)) / f; return isDec(v) ? new Dec(r, Math.max(0, Math.min(d, v.s))) : r; }),
  CEIL: a => nn(a, v => Math.ceil(num(v))), CEILING: a => FN.CEIL(a), FLOOR: a => nn(a, v => Math.floor(num(v))),
  MOD: (a, c) => arith('%', a[0], a[1], c.sess),
  POW: a => nn(a, (x, y) => Math.pow(num(x), num(y))), POWER: a => FN.POW(a),
  SQRT: a => nn(a, v => (num(v) < 0 ? null : Math.sqrt(num(v)))),
  EXP: a => nn(a, v => Math.exp(num(v))), LN: a => nn(a, v => (num(v) <= 0 ? null : Math.log(num(v)))), LOG10: a => nn(a, v => Math.log10(num(v))), LOG2: a => nn(a, v => Math.log2(num(v))),
  LOG: a => nn(a, (b, v) => (v === undefined ? Math.log(num(b)) : Math.log(num(v)) / Math.log(num(b)))),
  PI: () => new Dec(Math.PI, 6), SIN: a => nn(a, v => Math.sin(num(v))), COS: a => nn(a, v => Math.cos(num(v))), TAN: a => nn(a, v => Math.tan(num(v))),
  GREATEST: a => nn(a, (...x) => x.reduce((m, v) => (cmp(v, m) > 0 ? v : m))),
  LEAST: a => nn(a, (...x) => x.reduce((m, v) => (cmp(v, m) < 0 ? v : m))),
  RAND: (a, c) => c.sess.rand(a[0]),
  CONV: a => nn(a, (v, f, t) => parseInt(str(v), num(f)).toString(num(t)).toUpperCase()),
  BIN: a => nn(a, v => Math.trunc(num(v)).toString(2)), HEX: a => nn(a, v => (isNum(v) ? Math.trunc(num(v)).toString(16).toUpperCase() : [...new TextEncoder().encode(str(v))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase())),
  IF: a => (truthy(a[0]) === true ? a[1] : a[2]),
  IFNULL: a => (a[0] === null || a[0] === undefined ? a[1] : a[0]),
  NVL: a => FN.IFNULL(a),
  NULLIF: a => (cmp(a[0], a[1]) === 0 ? null : a[0]),
  COALESCE: a => { for (const v of a) if (v !== null && v !== undefined) return v; return null; },
  ISNULL: a => B(a[0] === null || a[0] === undefined),
  NOW: (a, c) => dtStr(c.sess.now()), SYSDATE: (a, c) => dtStr(c.sess.now()), CURRENT_TIMESTAMP: (a, c) => dtStr(c.sess.now()), LOCALTIMESTAMP: (a, c) => dtStr(c.sess.now()), LOCALTIME: (a, c) => dtStr(c.sess.now()),
  CURDATE: (a, c) => dStr(c.sess.now()), CURRENT_DATE: (a, c) => dStr(c.sess.now()),
  CURTIME: (a, c) => { const t = c.sess.now(); return `${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}`; }, CURRENT_TIME: (a, c) => FN.CURTIME(a, c),
  UTC_DATE: (a, c) => dStr(c.sess.now()),
  DATE: a => nn(a, v => { const t = parseDT(v); return t ? dStr(t) : null; }),
  TIME: a => nn(a, v => { const t = parseDT(v); if (t) return `${pad(t.h)}:${pad(t.mi)}:${pad(t.s)}`; const s = parseTime(v); return s === null ? null : tStr(s); }),
  YEAR: a => nn(a, v => { const t = parseDT(v); return t ? t.y : null; }),
  MONTH: a => nn(a, v => { const t = parseDT(v); return t ? t.mo : null; }),
  DAY: a => nn(a, v => { const t = parseDT(v); return t ? t.d : null; }), DAYOFMONTH: a => FN.DAY(a),
  HOUR: a => nn(a, v => { const t = parseDT(v); if (t) return t.h; const s = parseTime(v); return s === null ? null : Math.floor(Math.abs(s) / 3600); }),
  MINUTE: a => nn(a, v => { const t = parseDT(v); if (t) return t.mi; const s = parseTime(v); return s === null ? null : Math.floor(Math.abs(s) / 60) % 60; }),
  SECOND: a => nn(a, v => { const t = parseDT(v); if (t) return t.s; const s = parseTime(v); return s === null ? null : Math.abs(s) % 60; }),
  QUARTER: a => nn(a, v => { const t = parseDT(v); return t ? Math.ceil(t.mo / 3) : null; }),
  DAYOFWEEK: a => nn(a, v => { const t = parseDT(v); return t ? new Date(toMs(t)).getUTCDay() + 1 : null; }),
  WEEKDAY: a => nn(a, v => { const t = parseDT(v); return t ? (new Date(toMs(t)).getUTCDay() + 6) % 7 : null; }),
  DAYOFYEAR: a => nn(a, v => { const t = parseDT(v); return t ? dayNo(t) - dayNo({ y: t.y, mo: 1, d: 1 }) + 1 : null; }),
  WEEK: a => nn([a[0]], v => { const t = parseDT(v); if (!t) return null; const jan1 = new Date(Date.UTC(t.y, 0, 1)).getUTCDay(); const doy = dayNo(t) - dayNo({ y: t.y, mo: 1, d: 1 }); return Math.floor((doy + jan1) / 7); }),
  DAYNAME: (a, c) => nn(a, v => { const t = parseDT(v); return t ? DAYN[c.sess.lcNames() === 'pl_PL' ? 'pl' : 'en'][new Date(toMs(t)).getUTCDay()] : null; }),
  MONTHNAME: (a, c) => nn(a, v => { const t = parseDT(v); return t ? MONN[c.sess.lcNames() === 'pl_PL' ? 'pl' : 'en'][t.mo - 1] : null; }),
  LAST_DAY: a => nn(a, v => { const t = parseDT(v); return t ? dStr({ y: t.y, mo: t.mo, d: daysIn(t.y, t.mo) }) : null; }),
  DATEDIFF: a => nn(a, (x, y) => { const t1 = parseDT(x), t2 = parseDT(y); return t1 && t2 ? dayNo(t1) - dayNo(t2) : null; }),
  TIMEDIFF: a => nn(a, (x, y) => { const t1 = parseDT(x), t2 = parseDT(y); if (t1 && t2) return tStr(Math.round((toMs(t1) - toMs(t2)) / 1000)); const s1 = parseTime(x), s2 = parseTime(y); return s1 === null || s2 === null ? null : tStr(s1 - s2); }),
  DATE_FORMAT: (a, c) => nn(a.slice(0, 2), (v, f) => { const t = parseDT(v); return t ? dateFormat(t, str(f), c.sess.lcNames()) : null; }),
  STR_TO_DATE: a => nn(a, (s, f) => { const m = str(f).replace(/%[dmYyHisS]/g, x => '(\\d+)'); const r = new RegExp('^' + m + '$').exec(str(s)); if (!r) return null; const keys = str(f).match(/%[dmYyHisS]/g); const o = { y: 0, mo: 1, d: 1, h: 0, mi: 0, s: 0 }; keys.forEach((k, i) => { const v = +r[i + 1]; ({ '%d': () => o.d = v, '%m': () => o.mo = v, '%Y': () => o.y = v, '%y': () => o.y = 2000 + v, '%H': () => o.h = v, '%i': () => o.mi = v, '%s': () => o.s = v, '%S': () => o.s = v })[k](); }); const t = mk(o.y, o.mo, o.d, o.h, o.mi, o.s, /%[HisS]/.test(str(f))); return t ? (t.hasTime ? dtStr(t) : dStr(t)) : null; }),
  MAKEDATE: a => nn(a, (y, d) => dStr(fromMs(Date.UTC(num(y), 0, num(d)), false))),
  UNIX_TIMESTAMP: (a, c) => Math.floor(toMs(a.length ? parseDT(a[0]) : c.sess.now()) / 1000),
  FROM_UNIXTIME: a => nn(a, v => dtStr(fromMs(num(v) * 1000, true))),
  TO_DAYS: a => nn(a, v => { const t = parseDT(v); return t ? dayNo(t) + 719528 : null; }),
  DATABASE: (a, c) => c.sess.db ? c.sess.srv.db(c.sess.db).name : null, SCHEMA: (a, c) => FN.DATABASE(a, c),
  USER: (a, c) => `${c.sess.user.user}@${c.sess.user.host === '%' ? 'localhost' : c.sess.user.host}`, SESSION_USER: (a, c) => FN.USER(a, c), SYSTEM_USER: (a, c) => FN.USER(a, c),
  CURRENT_USER: (a, c) => `${c.sess.user.user}@${c.sess.user.host}`,
  VERSION: () => K.VERSION,
  CONNECTION_ID: () => 8,
  LAST_INSERT_ID: (a, c) => (a.length ? (c.sess.lastId = num(a[0])) : c.sess.lastId),
  ROW_COUNT: (a, c) => c.sess.rowCount, FOUND_ROWS: (a, c) => c.sess.foundRows,
  MD5: a => nn(a, s => K.md5(str(s))), SHA1: a => nn(a, s => K.sha1hex(str(s))), SHA: a => FN.SHA1(a),
  PASSWORD: a => nn(a, s => K.passHash(str(s))),
  UUID: (a, c) => c.sess.uuid(),
  BINARY: a => a[0],
  CHARSET: () => 'utf8mb4', COLLATION: () => 'utf8mb4_polish_ci',
  BIT_LENGTH: a => nn(a, s => 8 * new TextEncoder().encode(str(s)).length),
  INSERT: a => nn(a, (s, p, l, n) => { s = str(s); p = num(p); l = num(l); if (p < 1 || p > s.length) return s; return s.slice(0, p - 1) + str(n) + s.slice(p - 1 + l); }),
  SUBSTRING_INDEX: a => nn(a, (s, d, n) => { s = str(s); d = str(d); n = Math.trunc(num(n)); if (!n) return ''; const p = s.split(d); return n > 0 ? p.slice(0, n).join(d) : p.slice(n).join(d); }),
  QUOTE: a => (a[0] === null ? 'NULL' : "'" + str(a[0]).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'"),
  TIMESTAMPDIFF: null, EXTRACT: null, TRIM: null,
};
K.FN_NAMES = Object.keys(FN);
K.callFn = function (e, ctx) {
  if (AGG.has(e.n)) return agg(e, ctx);
  const a = e.args.map(x => ev(x, ctx));
  switch (e.n) {
    case 'TRIM': {
      if (a[0] === null) return null; let s = str(a[0]); const rem = e.rem ? str(ev(e.rem, ctx)) : ' '; const mode = e.mode || 'BOTH';
      if (rem === '') return s;
      if (mode !== 'TRAILING') while (s.startsWith(rem)) s = s.slice(rem.length);
      if (mode !== 'LEADING') while (s.endsWith(rem)) s = s.slice(0, -rem.length);
      return s;
    }
    case 'EXTRACT': { const t = parseDT(a[0]); if (!t) return null; return { YEAR: t.y, MONTH: t.mo, DAY: t.d, HOUR: t.h, MINUTE: t.mi, SECOND: t.s, QUARTER: Math.ceil(t.mo / 3), WEEK: FN.WEEK([a[0]]), YEAR_MONTH: t.y * 100 + t.mo }[e.unit]; }
    case 'TIMESTAMPDIFF': {
      if (a[0] === null || a[1] === null) return null; const t1 = parseDT(a[0]), t2 = parseDT(a[1]); if (!t1 || !t2) return null;
      const u = e.unit.replace(/S$/, '');
      if (u === 'YEAR' || u === 'MONTH' || u === 'QUARTER') { let m = (t2.y - t1.y) * 12 + (t2.mo - t1.mo); const rest2 = [t2.d, t2.h, t2.mi, t2.s], rest1 = [t1.d, t1.h, t1.mi, t1.s]; const cmpR = rest2.join(':').localeCompare(rest1.join(':'), undefined, { numeric: true }); const sgn = m >= 0 ? 1 : -1; if (m > 0 && (t2.d < t1.d || (t2.d === t1.d && toMs({ y: 2000, mo: 1, d: 1, h: t2.h, mi: t2.mi, s: t2.s }) < toMs({ y: 2000, mo: 1, d: 1, h: t1.h, mi: t1.mi, s: t1.s })))) m--; else if (m < 0 && (t2.d > t1.d)) m++; void cmpR; void sgn; return u === 'YEAR' ? Math.trunc(m / 12) : u === 'QUARTER' ? Math.trunc(m / 3) : m; }
      const sec = { SECOND: 1, MINUTE: 60, HOUR: 3600, DAY: 86400, WEEK: 604800 }[u]; return Math.trunc((toMs(t2) - toMs(t1)) / 1000 / sec);
    }
    case 'TIMESTAMPADD': { const t = parseDT(a[1]); if (!t || a[0] === null) return null; const r = addInterval(t, Math.trunc(num(a[0])), e.unit); return r.hasTime || t.hasTime ? dtStr(r) : dStr(r); }
  }
  const f = FN[e.n];
  if (!f) {
    if (ctx.sess && ctx.sess.db) throw E(1305, '42000', `FUNCTION ${ctx.sess.srv.db(ctx.sess.db).name}.${e.n.toLowerCase()} does not exist`);
    throw E(1046, '3D000', 'No database selected');
  }
  return f(a, ctx);
};

/* ---------- hasła MySQL: '*' + SHA1(SHA1(hasło)) ---------- */
function sha1bytes(bytes) {
  const ml = bytes.length * 8; const withPad = new Uint8Array(((bytes.length + 9 + 63) >> 6) << 6); withPad.set(bytes); withPad[bytes.length] = 0x80;
  const dv = new DataView(withPad.buffer); dv.setUint32(withPad.length - 4, ml >>> 0); dv.setUint32(withPad.length - 8, Math.floor(ml / 4294967296));
  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0; const w = new Uint32Array(80);
  for (let i = 0; i < withPad.length; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = dv.getUint32(i + j * 4);
    for (let j = 16; j < 80; j++) { const x = w[j - 3] ^ w[j - 8] ^ w[j - 14] ^ w[j - 16]; w[j] = (x << 1) | (x >>> 31); }
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let j = 0; j < 80; j++) {
      const f = j < 20 ? (b & c) | (~b & d) : j < 40 ? b ^ c ^ d : j < 60 ? (b & c) | (b & d) | (c & d) : b ^ c ^ d;
      const k = j < 20 ? 0x5A827999 : j < 40 ? 0x6ED9EBA1 : j < 60 ? 0x8F1BBCDC : 0xCA62C1D6;
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[j]) >>> 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  const out = new Uint8Array(20); const o = new DataView(out.buffer); [h0, h1, h2, h3, h4].forEach((h, i) => o.setUint32(i * 4, h)); return out;
}
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
K.sha1hex = s => hex(sha1bytes(new TextEncoder().encode(s)));
K.passHash = s => (s === '' ? '' : '*' + hex(sha1bytes(sha1bytes(new TextEncoder().encode(s)))).toUpperCase());
K.md5 = function (s) {
  const b = new TextEncoder().encode(s); const n = ((b.length + 8 >> 6) + 1) * 16; const x = new Array(n).fill(0);
  for (let i = 0; i < b.length; i++) x[i >> 2] |= b[i] << ((i % 4) * 8);
  x[b.length >> 2] |= 0x80 << ((b.length % 4) * 8); x[n - 2] = b.length * 8;
  const K2 = [], S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]; for (let i = 0; i < 64; i++) K2[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let i = 0; i < n; i += 16) {
    let A = a0, Bv = b0, C = c0, D = d0;
    for (let j = 0; j < 64; j++) {
      let F, g; if (j < 16) { F = (Bv & C) | (~Bv & D); g = j; } else if (j < 32) { F = (D & Bv) | (~D & C); g = (5 * j + 1) % 16; } else if (j < 48) { F = Bv ^ C ^ D; g = (3 * j + 5) % 16; } else { F = C ^ (Bv | ~D); g = (7 * j) % 16; }
      F = (F + A + K2[j] + x[i + g]) | 0; A = D; D = C; C = Bv; const sh = S[(j >> 4) * 4 + (j % 4)]; Bv = (Bv + ((F << sh) | (F >>> (32 - sh)))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + Bv) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  return [a0, b0, c0, d0].map(v => [0, 1, 2, 3].map(k => ((v >>> (k * 8)) & 255).toString(16).padStart(2, '0')).join('')).join('');
};
K.VERSION = '10.4.32-MariaDB';

})(typeof window !== 'undefined' ? (window.KSQL = window.KSQL || {}) : (globalThis.KSQL = globalThis.KSQL || {}));
