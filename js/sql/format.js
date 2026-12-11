/* ===== KapiSQL – wyświetlanie wyników jak w kliencie mysql (MariaDB) ===== */
(function (K) {
'use strict';
const str = K.str;
K.fmtVal = v => (v === null || v === undefined ? null : v instanceof K.Dec ? v.toString() : typeof v === 'number' ? K.fmtNum(v) : String(v));
const w = s => [...String(s)].reduce((a, c) => a + (/[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦\u{1f300}-\u{1faff}]/u.test(c) ? 2 : 1), 0);
const padR = (s, n) => s + ' '.repeat(Math.max(0, n - w(s)));
const padL = (s, n) => ' '.repeat(Math.max(0, n - w(s))) + s;
// tabela ASCII: +----+------+
K.asciiTable = function (res, o = {}) {
  const names = res.cols.map(c => c.name);
  const cells = res.rows.map(r => r.map(v => { const f = K.fmtVal(v); return f === null ? 'NULL' : f.replace(/\n/g, '\\n'); }));
  const num = res.cols.map((_, i) => res.rows.length > 0 && res.rows.every(r => r[i] === null || K.isNum(r[i])) && res.rows.some(r => r[i] !== null));
  const W = names.map((n, i) => Math.max(w(n), ...cells.map(r => w(r[i]))));
  if (o.vertical) {
    const nw = Math.max(...names.map(w));
    return cells.map((r, k) => `*************************** ${k + 1}. row ***************************\n` + r.map((v, i) => padL(names[i], nw) + ': ' + v).join('\n')).join('\n');
  }
  const line = '+' + W.map(x => '-'.repeat(x + 2)).join('+') + '+';
  const out = [line, '| ' + names.map((n, i) => padR(n, W[i])).join(' | ') + ' |', line];
  for (const r of cells) out.push('| ' + r.map((v, i) => (num[i] ? padL(v, W[i]) : padR(v, W[i]))).join(' | ') + ' |');
  out.push(line);
  return out.join('\n');
};
const secs = t => `(${(t || 0).toFixed(3)} sec)`;
// pełny tekst odpowiedzi klienta mysql dla jednego wyniku
K.consoleText = function (r, o = {}) {
  if (r.err) return `ERROR ${r.err.code} (${r.err.state})${o.atLine ? ' at line ' + o.atLine : ''}: ${r.err.message}`;
  const res = r.res; const wn = (r.warnings || []).length; const ws = wn ? `, ${wn} warning${wn > 1 ? 's' : ''}` : '';
  if (res.cols && res.cols.length) {
    if (!res.rows.length) return `Empty set${ws} ${secs(o.t)}`;
    return K.asciiTable(res, o) + `\n${res.rows.length} row${res.rows.length === 1 ? '' : 's'} in set${ws} ${secs(o.t)}`;
  }
  if (res.msg === 'Database changed') return 'Database changed';
  const n = res.affected || 0;
  let s = `Query OK, ${n} row${n === 1 ? '' : 's'} affected${ws} ${secs(o.t)}`;
  if (res.info) s += '\n' + res.info;
  return s;
};
// skrócony opis wyniku do porównań w zadaniach
K.resultKey = function (res, ordered) {
  const rows = res.rows.map(r => r.map(v => { const f = K.fmtVal(v); return f === null ? '␀' : f; }).join('␟'));
  if (!ordered) rows.sort();
  return res.cols.length + '|' + rows.join('␞');
};
K.resultKeyNamed = function (res, ordered) { return res.cols.map(c => c.name.toLowerCase()).join(',') + '#' + K.resultKey(res, ordered); };
})(typeof window !== 'undefined' ? (window.KSQL = window.KSQL || {}) : (globalThis.KSQL = globalThis.KSQL || {}));
