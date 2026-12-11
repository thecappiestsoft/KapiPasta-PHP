/* ===== Projektant diagramów E/R (KapiER) – osobny moduł =====
   Działa samodzielnie (er/index.html) i wbudowany w KapiPasta - Bazy Danych.
   ER.svg(spec, o)    – rysunek diagramu (notacja „kurza stopka” albo Chena), bez interakcji
   ER.mount(el, o)    – interaktywny projektant: encje, atrybuty, klucze, związki z liczebnością, SQL
   spec: { ents: [{ n, x, y, a: [[nazwa, typ, 'pk,ai,nn,uq,fk']] }], rels: [{ a, b, ca: '1'|'0..1', cb: 'N'|'1'|'0..N'|'M', n }] } */
(function (G) {
'use strict';
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const L10N = {
  pl: { title: 'Projektant diagramów E/R', addEnt: '＋ Encja', addRel: '＋ Związek', del: 'Usuń', sql: 'SQL', notation: 'Notacja', crow: 'Kurza stopka', chen: 'Chen', ent: 'Encja', name: 'Nazwa', attrs: 'Atrybuty', type: 'Typ', addAttr: '＋ atrybut', rel: 'Związek', from: 'Od', to: 'Do', card: 'Liczebność', verb: 'Opis', copy: 'Kopiuj SQL', save: 'Zapisz plik', open: 'Otwórz plik', png: 'Zapisz obraz SVG', newd: 'Nowy diagram', sample: 'Przykład: biblioteka', hint: 'Przeciągaj encje myszką. Kliknij encję albo linię związku, aby je edytować.', pkT: 'klucz główny', aiT: 'AUTO_INCREMENT', nnT: 'NOT NULL', uqT: 'UNIQUE', fkT: 'klucz obcy', legend: 'Legenda', one: 'dokładnie jeden', zeroOne: 'zero albo jeden', many: 'wiele (jeden lub więcej)', zeroMany: 'zero lub więcej', fromSql: 'Wczytaj z CREATE TABLE', pasteSql: 'Wklej polecenia CREATE TABLE:', copied: 'Skopiowano!' },
  en: { title: 'E/R diagram Designer', addEnt: '＋ Entity', addRel: '＋ Relationship', del: 'Delete', sql: 'SQL', notation: 'Notation', crow: 'Crow’s foot', chen: 'Chen', ent: 'Entity', name: 'Name', attrs: 'Attributes', type: 'Type', addAttr: '＋ attribute', rel: 'Relationship', from: 'From', to: 'To', card: 'Cardinality', verb: 'Label', copy: 'Copy SQL', save: 'Save file', open: 'Open file', png: 'Save SVG image', newd: 'New diagram', sample: 'Sample: library', hint: 'Drag entities with the mouse. Click an entity or a relationship line to edit it.', pkT: 'primary key', aiT: 'AUTO_INCREMENT', nnT: 'NOT NULL', uqT: 'UNIQUE', fkT: 'foreign key', legend: 'Legend', one: 'exactly one', zeroOne: 'zero or one', many: 'many (one or more)', zeroMany: 'zero or more', fromSql: 'Load from CREATE TABLE', pasteSql: 'Paste CREATE TABLE statements:', copied: 'Copied!' },
};
const TYPES = ['INT', 'INT UNSIGNED', 'TINYINT', 'SMALLINT', 'BIGINT', 'DECIMAL(8,2)', 'FLOAT', 'DOUBLE', 'VARCHAR(50)', 'VARCHAR(100)', 'CHAR(2)', 'TEXT', 'DATE', 'DATETIME', 'TIME', 'YEAR', 'BOOLEAN', "ENUM('a','b')"];
const flagsOf = a => String(a[2] || '').split(',').map(s => s.trim()).filter(Boolean);
const has = (a, f) => flagsOf(a).includes(f);
const BOXW = 190, ROWH = 20, HEADH = 26;
function layout(spec) {
  const ents = spec.ents || []; let i = 0;
  for (const e of ents) { if (e.x === undefined || e.y === undefined) { e.x = 20 + (i % 3) * 250; e.y = 20 + Math.floor(i / 3) * 190; } i++; }
  return spec;
}
const entH = e => HEADH + Math.max(1, (e.a || []).length) * ROWH + 6;
function bounds(spec) { let w = 300, h = 160; for (const e of spec.ents || []) { w = Math.max(w, e.x + BOXW + 30); h = Math.max(h, e.y + entH(e) + 30); } return { w, h }; }
// punkt na krawędzi prostokąta w stronę punktu (tx,ty)
function edge(e, tx, ty) {
  const cx = e.x + BOXW / 2, cy = e.y + entH(e) / 2, hw = BOXW / 2, hh = entH(e) / 2;
  const dx = tx - cx, dy = ty - cy; if (!dx && !dy) return { x: cx, y: cy, side: 'r' };
  const sx = hw / Math.abs(dx || 1e-9), sy = hh / Math.abs(dy || 1e-9);
  if (sx < sy) return { x: cx + Math.sign(dx) * hw, y: cy + dy * sx, side: dx > 0 ? 'r' : 'l' };
  return { x: cx + dx * sy, y: cy + Math.sign(dy) * hh, side: dy > 0 ? 'b' : 't' };
}
// symbol liczebności (kurza łapka) na końcu linii: p – punkt na encji, dir – wektor jednostkowy od encji
function crowEnd(p, dir, card) {
  const nx = -dir.y, ny = dir.x; const at = d => ({ x: p.x + dir.x * d, y: p.y + dir.y * d });
  const bar = (d) => { const q = at(d); return `<line x1="${q.x + nx * 7}" y1="${q.y + ny * 7}" x2="${q.x - nx * 7}" y2="${q.y - ny * 7}"/>`; };
  const circ = (d) => { const q = at(d); return `<circle cx="${q.x}" cy="${q.y}" r="5" class="er-o"/>`; };
  const crow = () => { const q = at(14); return `<line x1="${q.x}" y1="${q.y}" x2="${p.x + nx * 8}" y2="${p.y + ny * 8}"/><line x1="${q.x}" y1="${q.y}" x2="${p.x - nx * 8}" y2="${p.y - ny * 8}"/>`; };
  const c = String(card).toUpperCase();
  if (c === '1') return bar(8) + bar(14);
  if (c === '0..1') return bar(8) + circ(20);
  if (c === '0..N' || c === '0..M' || c === '0..*') return crow() + circ(22);
  return crow() + bar(20); // N, M, 1..N
}
function svgCrow(spec, T) {
  const B = bounds(spec); const ents = spec.ents || []; const byN = n => ents.find(e => e.n.toLowerCase() === String(n).toLowerCase());
  let lines = '';
  (spec.rels || []).forEach((r, k) => {
    const A = byN(r.a), Bx = byN(r.b); if (!A || !Bx) return;
    if (A === Bx) { const x = A.x + BOXW, y = A.y + 12; lines += `<g class="er-rel" data-rel="${k}"><path d="M${x} ${y} h30 v40 h-30" fill="none"/>${crowEnd({ x, y }, { x: 1, y: 0 }, r.ca)}${crowEnd({ x, y: y + 40 }, { x: 1, y: 0 }, r.cb)}${r.n ? `<text x="${x + 34}" y="${y + 24}" class="er-lbl">${esc(r.n)}</text>` : ''}</g>`; return; }
    const ca = { x: A.x + BOXW / 2, y: A.y + entH(A) / 2 }, cb = { x: Bx.x + BOXW / 2, y: Bx.y + entH(Bx) / 2 };
    const pa = edge(A, cb.x, cb.y), pb = edge(Bx, ca.x, ca.y);
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 1; const d = { x: (pb.x - pa.x) / len, y: (pb.y - pa.y) / len };
    const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
    lines += `<g class="er-rel" data-rel="${k}"><line x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}" class="er-hit"/><line x1="${pa.x}" y1="${pa.y}" x2="${pb.x}" y2="${pb.y}"/>${crowEnd(pa, d, r.ca)}${crowEnd(pb, { x: -d.x, y: -d.y }, r.cb)}${r.n ? `<text x="${mx}" y="${my - 6}" text-anchor="middle" class="er-lbl">${esc(r.n)}</text>` : ''}</g>`;
  });
  const boxes = ents.map((e, k) => {
    const rows = (e.a || []).map((a, i) => { const y = e.y + HEADH + i * ROWH + 14; const pk = has(a, 'pk'), fk = has(a, 'fk'); return `<text x="${e.x + 8}" y="${y}" class="er-k">${pk ? 'PK' : fk ? 'FK' : ''}</text><text x="${e.x + 32}" y="${y}" class="er-a ${pk ? 'pk' : ''}">${esc(a[0])}</text><text x="${e.x + BOXW - 8}" y="${y}" text-anchor="end" class="er-t">${esc(String(a[1] || '').toLowerCase())}${has(a, 'nn') || pk ? '' : ''}</text>`; }).join('');
    return `<g class="er-ent" data-ent="${k}"><rect x="${e.x}" y="${e.y}" width="${BOXW}" height="${entH(e)}" rx="6" class="er-box"/><rect x="${e.x}" y="${e.y}" width="${BOXW}" height="${HEADH}" rx="6" class="er-head"/><rect x="${e.x}" y="${e.y + HEADH - 6}" width="${BOXW}" height="6" class="er-head"/><text x="${e.x + BOXW / 2}" y="${e.y + 17}" text-anchor="middle" class="er-n">${esc(e.n)}</text><line x1="${e.x}" y1="${e.y + HEADH}" x2="${e.x + BOXW}" y2="${e.y + HEADH}" class="er-sep"/>${rows}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="er-svgc" viewBox="0 0 ${B.w} ${B.h}" width="${B.w}" height="${B.h}" role="img" aria-label="E/R"><g class="er-lines">${lines}</g>${boxes}</svg>`;
}
function svgChen(spec, T) {
  // encje – prostokąty, związki – romby, atrybuty – elipsy (klucz podkreślony)
  const ents = spec.ents || []; const byN = n => ents.find(e => e.n.toLowerCase() === String(n).toLowerCase());
  const pos = {}; ents.forEach((e, i) => { pos[e.n] = { x: e.x + 60, y: e.y + 70 }; });
  let W = 400, H = 220; let out = '';
  ents.forEach((e, k) => {
    const p = pos[e.n]; const n = (e.a || []).length;
    (e.a || []).forEach((a, i) => {
      const ang = Math.PI * (0.15 + 0.7 * (n === 1 ? 0.5 : i / (n - 1))); const rx = p.x + Math.cos(ang + Math.PI) * 95, ry = p.y - Math.sin(ang) * 62;
      const w = Math.max(40, String(a[0]).length * 6.6 + 16);
      out += `<line x1="${p.x}" y1="${p.y}" x2="${rx}" y2="${ry}" class="er-cl"/><ellipse cx="${rx}" cy="${ry}" rx="${w / 2}" ry="12" class="er-attr"/><text x="${rx}" y="${ry + 4}" text-anchor="middle" class="er-a ${has(a, 'pk') ? 'pku' : ''}">${esc(a[0])}</text>`;
      W = Math.max(W, rx + w / 2 + 10); H = Math.max(H, ry + 20);
    });
  });
  (spec.rels || []).forEach((r, k) => {
    const A = byN(r.a), B = byN(r.b); if (!A || !B) return; const pa = pos[A.n], pb = pos[B.n];
    const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2 + (A === B ? 70 : 0); const lbl = r.n || '';
    const w = Math.max(70, lbl.length * 7 + 30);
    out += `<g class="er-rel" data-rel="${k}"><line x1="${pa.x}" y1="${pa.y}" x2="${mx}" y2="${my}" class="er-cl"/><line x1="${pb.x}" y1="${pb.y}" x2="${mx}" y2="${my}" class="er-cl"/><polygon points="${mx - w / 2},${my} ${mx},${my - 22} ${mx + w / 2},${my} ${mx},${my + 22}" class="er-dia"/><text x="${mx}" y="${my + 4}" text-anchor="middle" class="er-lbl">${esc(lbl)}</text><text x="${(pa.x + mx) / 2 + 6}" y="${(pa.y + my) / 2 - 6}" class="er-card">${esc(chenCard(r.ca))}</text><text x="${(pb.x + mx) / 2 + 6}" y="${(pb.y + my) / 2 - 6}" class="er-card">${esc(chenCard(r.cb))}</text></g>`;
    H = Math.max(H, my + 30);
  });
  ents.forEach((e, k) => { const p = pos[e.n]; const w = Math.max(90, e.n.length * 8 + 24); out += `<g class="er-ent" data-ent="${k}"><rect x="${p.x - w / 2}" y="${p.y - 16}" width="${w}" height="32" class="er-box chen"/><text x="${p.x}" y="${p.y + 5}" text-anchor="middle" class="er-n">${esc(e.n)}</text></g>`; W = Math.max(W, p.x + w / 2 + 10); H = Math.max(H, p.y + 40); });
  return `<svg xmlns="http://www.w3.org/2000/svg" class="er-svgc" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="E/R">${out}</svg>`;
}
const chenCard = c => ({ '0..N': 'N', '0..M': 'M', '0..1': '1', '1..N': 'N' }[String(c).toUpperCase()] || String(c).toUpperCase());
function svg(spec, o = {}) { spec = layout(JSON.parse(JSON.stringify(spec || { ents: [], rels: [] }))); return (o.notation === 'chen' ? svgChen : svgCrow)(spec, L10N[o.lang] || L10N.pl); }

/* ---------- SQL z diagramu ---------- */
function toSql(spec) {
  const ents = (spec.ents || []).map(e => ({ n: e.n, a: (e.a || []).map(a => a.slice()) }));
  const byN = n => ents.find(e => e.n.toLowerCase() === String(n).toLowerCase());
  const pkOf = e => e.a.filter(a => has(a, 'pk'));
  const extra = [];
  const fks = {};
  for (const r of spec.rels || []) {
    const A = byN(r.a), B = byN(r.b); if (!A || !B) continue;
    const many = c => /N|M|\*/i.test(c);
    const fkType = t => String(t || 'INT').replace(/\s*AUTO_INCREMENT/i, '');
    if (many(r.ca) && many(r.cb)) { // N:M – tabela pośrednicząca
      const pa = pkOf(A)[0], pb = pkOf(B)[0]; if (!pa || !pb) continue;
      const jn = `${A.n}_${B.n}`; const ca = `${A.n}_${pa[0]}`.replace(/_id_id$/, '_id'), cb = `${B.n}_${pb[0]}`.replace(/_id_id$/, '_id');
      extra.push({ n: jn, a: [[ca, fkType(pa[1]), 'pk,nn'], [cb, fkType(pb[1]), 'pk,nn']], fk: [[ca, A.n, pa[0]], [cb, B.n, pb[0]]] });
      continue;
    }
    // 1:N albo 1:1 – klucz obcy po stronie „wiele” (albo B przy 1:1)
    const [P, Ch] = many(r.ca) && !many(r.cb) ? [B, A] : [A, B];
    const pp = pkOf(P)[0]; if (!pp) continue;
    let col = Ch.a.find(a => has(a, 'fk') && (fks[Ch.n] || []).every(f => f[0] !== a[0]) && new RegExp('^' + P.n.replace(/[^\w]/g, '').slice(0, 5), 'i').test(a[0])) || Ch.a.find(a => a[0].toLowerCase() === `${P.n}_${pp[0]}`.toLowerCase());
    if (!col) { col = [`${P.n.replace(/e$|y$|i$/, '')}_${pp[0]}`, fkType(pp[1]), 'fk']; Ch.a.push(col); }
    const one = !many(r.ca) && !many(r.cb);
    (fks[Ch.n] = fks[Ch.n] || []).push([col[0], P.n, pp[0], one, String(many(r.ca) ? r.cb : r.ca).startsWith('0')]);
  }
  const all = ents.concat(extra);
  const order = []; const seen = new Set();
  const deps = e => (fks[e.n] || []).map(f => f[1]).concat((e.fk || []).map(f => f[1]));
  const visit = (e, st = new Set()) => { if (seen.has(e.n) || st.has(e.n)) return; st.add(e.n); for (const d of deps(e)) { const p = all.find(x => x.n === d); if (p && p !== e) visit(p, st); } seen.add(e.n); order.push(e); };
  all.forEach(e => visit(e));
  return order.map(e => {
    const pk = e.a.filter(a => has(a, 'pk')).map(a => a[0]);
    const L = e.a.map(a => `  ${a[0]} ${String(a[1] || 'INT').toUpperCase().replace(/^ENUM/, 'ENUM')}${has(a, 'nn') || has(a, 'pk') ? ' NOT NULL' : ''}${has(a, 'ai') ? ' AUTO_INCREMENT' : ''}${has(a, 'uq') ? ' UNIQUE' : ''}`);
    if (pk.length) L.push(`  PRIMARY KEY (${pk.join(', ')})`);
    for (const f of fks[e.n] || []) { if (f[3]) L.push(`  UNIQUE (${f[0]})`); L.push(`  FOREIGN KEY (${f[0]}) REFERENCES ${f[1]}(${f[2]})`); }
    for (const f of e.fk || []) L.push(`  FOREIGN KEY (${f[0]}) REFERENCES ${f[1]}(${f[2]})`);
    return `CREATE TABLE ${e.n} (\n${L.join(',\n')}\n);`;
  }).join('\n\n') + '\n';
}
/* ---------- diagram z poleceń CREATE TABLE (wymaga KapiSQL) ---------- */
function fromSql(sql) {
  const K = G.KSQL; if (!K) throw new Error('KapiSQL');
  const srv = K.createServer(); const s = srv.session(); s.query('CREATE DATABASE er_tmp'); s.query('USE er_tmp');
  const r = s.script(sql); const bad = r.find(x => x.err); if (bad) throw bad.err;
  const d = srv.db('er_tmp'); const ents = [], rels = [];
  for (const t of Object.values(d.tables)) {
    if (t.view) continue;
    const fkc = new Set((t.fks || []).flatMap(f => f.cols.map(c => c.toLowerCase())));
    ents.push({ n: t.name, a: t.cols.map(c => [c.name, K.typeStr(c.type).toUpperCase().replace('INT(11)', 'INT').replace('INT(10) UNSIGNED', 'INT UNSIGNED'), [(t.pk || []).some(p => p.toLowerCase() === c.name.toLowerCase()) ? 'pk' : '', c.ai ? 'ai' : '', c.notNull ? 'nn' : '', fkc.has(c.name.toLowerCase()) ? 'fk' : ''].filter(Boolean).join(',')]) });
    for (const f of t.fks || []) { const uq = (t.uniques || []).some(u => u.cols.length === 1 && u.cols[0].toLowerCase() === f.cols[0].toLowerCase()); const nn = t.cols.find(c => c.name.toLowerCase() === f.cols[0].toLowerCase()).notNull; rels.push({ a: f.refTable, b: t.name, ca: nn ? '1' : '0..1', cb: uq ? '0..1' : '0..N', n: '' }); }
  }
  return layout({ ents, rels });
}

/* ---------- interaktywny projektant ---------- */
function mount(root, o = {}) {
  const T = L10N[o.lang] || L10N.pl;
  const KEY = 'kapier-diagram';
  let spec = o.spec ? JSON.parse(JSON.stringify(o.spec)) : (() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } })() || SAMPLE(o.lang);
  layout(spec);
  let notation = o.notation || 'crow'; let sel = null; let drag = null;
  root.classList.add('er-app'); if (o.dark) root.classList.add('er-dark');
  root.innerHTML = `<div class="er-tools"><button data-er="addEnt">${T.addEnt}</button><button data-er="addRel">${T.addRel}</button><span class="er-sep2"></span><label>${T.notation}: <select data-er="notation"><option value="crow">${T.crow}</option><option value="chen">${T.chen}</option></select></label><span class="er-sp"></span><button data-er="fromSql">${T.fromSql}</button><button data-er="new">${T.newd}</button><button data-er="sample">${T.sample}</button><button data-er="saveFile">${T.save}</button><label class="er-filebtn">${T.open}<input type="file" accept=".json" data-er="openFile"></label><button data-er="svgFile">${T.png}</button></div>
<div class="er-main"><div class="er-canvas" tabindex="0"></div><div class="er-side"><div class="er-props"></div><div class="er-sqlbox"><div class="er-sqlh"><b>${T.sql}</b><button data-er="copy">${T.copy}</button></div><pre class="er-sql"></pre></div><div class="er-legend"></div></div></div><div class="er-hint">${T.hint}</div>`;
  const $ = s => root.querySelector(s);
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(spec)); } catch (e) { } };
  function draw() {
    $('.er-canvas').innerHTML = svg(spec, { notation, lang: o.lang });
    if (sel) { const q = sel.k === 'ent' ? `.er-ent[data-ent="${sel.i}"]` : `.er-rel[data-rel="${sel.i}"]`; const n = $('.er-canvas').querySelector(q); if (n) n.classList.add('sel'); }
    $('.er-sql').textContent = toSql(spec);
    $('.er-legend').innerHTML = notation === 'crow' ? `<b>${T.legend}</b><div class="er-leg">${[['1', T.one], ['0..1', T.zeroOne], ['N', T.many], ['0..N', T.zeroMany]].map(([c, t]) => `<div><svg width="60" height="20" class="er-svgc"><g class="er-lines"><line x1="0" y1="10" x2="60" y2="10"/>${crowEnd({ x: 60, y: 10 }, { x: -1, y: 0 }, c)}</g></svg> ${t}</div>`).join('')}</div>` : `<b>${T.legend}</b><div class="er-leg"><div>▭ ${T.ent}</div><div>◇ ${T.rel}</div><div>⬭ ${T.attrs} (<u>PK</u>)</div><div>1 · N · M – ${T.card}</div></div>`;
    persist(); if (o.onChange) o.onChange(spec);
  }
  function props() {
    const P = $('.er-props');
    if (!sel) { P.innerHTML = `<div class="er-muted">${T.hint}</div>`; return; }
    if (sel.k === 'ent') {
      const e = spec.ents[sel.i]; if (!e) { sel = null; return props(); }
      P.innerHTML = `<div class="er-ph"><b>${T.ent}</b><button data-er="delEnt">🗑 ${T.del}</button></div><label>${T.name} <input data-f="n" value="${esc(e.n)}"></label><div class="er-ah"><b>${T.attrs}</b></div>
<table class="er-at"><thead><tr><th>${T.name}</th><th>${T.type}</th><th title="${T.pkT}">PK</th><th title="${T.aiT}">AI</th><th title="${T.nnT}">NN</th><th title="${T.uqT}">UQ</th><th title="${T.fkT}">FK</th><th></th></tr></thead><tbody>${(e.a || []).map((a, i) => `<tr data-ai="${i}"><td><input data-af="0" value="${esc(a[0])}"></td><td><input data-af="1" list="er-types" value="${esc(a[1])}"></td>${['pk', 'ai', 'nn', 'uq', 'fk'].map(f => `<td><input type="checkbox" data-fl="${f}" ${has(a, f) ? 'checked' : ''}></td>`).join('')}<td><button data-er="delAttr" data-i="${i}">✕</button></td></tr>`).join('')}</tbody></table><button data-er="addAttr">${T.addAttr}</button><datalist id="er-types">${TYPES.map(t => `<option value="${esc(t)}">`).join('')}</datalist>`;
    } else {
      const r = spec.rels[sel.i]; if (!r) { sel = null; return props(); }
      const opts = v => spec.ents.map(e => `<option ${e.n === v ? 'selected' : ''}>${esc(e.n)}</option>`).join('');
      const cards = v => ['1', '0..1', 'N', '0..N', 'M'].map(c => `<option ${c === v ? 'selected' : ''}>${c}</option>`).join('');
      P.innerHTML = `<div class="er-ph"><b>${T.rel}</b><button data-er="delRel">🗑 ${T.del}</button></div><label>${T.from} <select data-r="a">${opts(r.a)}</select></label><label>${T.card} <select data-r="ca">${cards(r.ca)}</select></label><label>${T.to} <select data-r="b">${opts(r.b)}</select></label><label>${T.card} <select data-r="cb">${cards(r.cb)}</select></label><label>${T.verb} <input data-r="n" value="${esc(r.n || '')}"></label>`;
    }
  }
  root.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.f === 'n' && sel && sel.k === 'ent') { const e0 = spec.ents[sel.i]; const old = e0.n; e0.n = t.value.replace(/[^\w\u0080-￿$]/g, '_'); spec.rels.forEach(r => { if (r.a === old) r.a = e0.n; if (r.b === old) r.b = e0.n; }); draw(); }
    if (t.dataset.af !== undefined && sel) { const i = +t.closest('tr').dataset.ai; spec.ents[sel.i].a[i][+t.dataset.af] = t.value; draw(); }
    if (t.dataset.r && sel) { spec.rels[sel.i][t.dataset.r] = t.value; draw(); }
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.fl && sel) { const i = +t.closest('tr').dataset.ai; const a = spec.ents[sel.i].a[i]; const f = new Set(flagsOf(a)); if (t.checked) f.add(t.dataset.fl); else f.delete(t.dataset.fl); a[2] = [...f].join(','); draw(); }
    if (t.dataset.er === 'notation') { notation = t.value; draw(); }
    if (t.dataset.er === 'openFile' && t.files[0]) { t.files[0].text().then(x => { try { spec = layout(JSON.parse(x)); sel = null; draw(); props(); } catch (err) { alert(err); } }); }
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-er]'); if (!b) return; const k = b.dataset.er;
    if (k === 'addEnt') { let n = 'encja', i = 1; while (spec.ents.some(x => x.n === n + i)) i++; spec.ents.push({ n: n + i, x: 30 + (spec.ents.length % 3) * 240, y: 30 + Math.floor(spec.ents.length / 3) * 180, a: [['id', 'INT UNSIGNED', 'pk,ai,nn']] }); sel = { k: 'ent', i: spec.ents.length - 1 }; draw(); props(); }
    if (k === 'addRel' && spec.ents.length) { spec.rels.push({ a: spec.ents[0].n, b: (spec.ents[1] || spec.ents[0]).n, ca: '1', cb: 'N', n: '' }); sel = { k: 'rel', i: spec.rels.length - 1 }; draw(); props(); }
    if (k === 'delEnt' && sel) { const n = spec.ents[sel.i].n; spec.ents.splice(sel.i, 1); spec.rels = spec.rels.filter(r => r.a !== n && r.b !== n); sel = null; draw(); props(); }
    if (k === 'delRel' && sel) { spec.rels.splice(sel.i, 1); sel = null; draw(); props(); }
    if (k === 'addAttr' && sel) { spec.ents[sel.i].a.push(['nowy', 'VARCHAR(50)', '']); draw(); props(); }
    if (k === 'delAttr' && sel) { spec.ents[sel.i].a.splice(+b.dataset.i, 1); draw(); props(); }
    if (k === 'new') { spec = { ents: [], rels: [] }; sel = null; draw(); props(); }
    if (k === 'sample') { spec = SAMPLE(o.lang); sel = null; draw(); props(); }
    if (k === 'copy') { try { navigator.clipboard.writeText(toSql(spec)); b.textContent = T.copied; setTimeout(() => { b.textContent = T.copy; }, 1200); } catch (err) { } }
    if (k === 'saveFile') download('diagram.json', JSON.stringify(spec, null, 2), 'application/json');
    if (k === 'svgFile') download('diagram.svg', svg(spec, { notation, lang: o.lang }).replace('<svg ', '<svg style="background:#fff;font-family:Arial" '), 'image/svg+xml');
    if (k === 'fromSql') { const x = prompt(T.pasteSql, ''); if (x) { try { spec = fromSql(x); sel = null; draw(); props(); } catch (err) { alert(String(err)); } } }
  });
  // przeciąganie encji i zaznaczanie
  const cv = $('.er-canvas');
  const pt = ev => { const s = cv.querySelector('svg'); const r = s.getBoundingClientRect(); const vb = s.viewBox.baseVal; return { x: (ev.clientX - r.left) * vb.width / r.width, y: (ev.clientY - r.top) * vb.height / r.height }; };
  cv.addEventListener('pointerdown', ev => {
    const g = ev.target.closest('.er-ent'); const rl = ev.target.closest('.er-rel');
    if (g) { const i = +g.dataset.ent; sel = { k: 'ent', i }; const p = pt(ev); const e0 = spec.ents[i]; drag = { i, dx: p.x - e0.x, dy: p.y - e0.y }; cv.setPointerCapture(ev.pointerId); props(); draw(); return; }
    if (rl) { sel = { k: 'rel', i: +rl.dataset.rel }; props(); draw(); return; }
    sel = null; props(); draw();
  });
  cv.addEventListener('pointermove', ev => { if (!drag || notation !== 'crow') return; const p = pt(ev); const e0 = spec.ents[drag.i]; e0.x = Math.max(4, Math.round((p.x - drag.dx) / 5) * 5); e0.y = Math.max(4, Math.round((p.y - drag.dy) / 5) * 5); draw(); });
  cv.addEventListener('pointerup', () => { drag = null; });
  $('[data-er="notation"]').value = notation;
  draw(); props();
  const api = { get spec() { return spec; }, set spec(v) { spec = layout(v); sel = null; draw(); props(); }, sql: () => toSql(spec), svg: () => svg(spec, { notation }) };
  ER.current = api;
  return api;
}
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function SAMPLE(lang) {
  const en = lang === 'en';
  return layout({ ents: [
    { n: en ? 'authors' : 'autorzy', x: 20, y: 30, a: [['id', 'INT UNSIGNED', 'pk,ai,nn'], [en ? 'first_name' : 'imie', 'VARCHAR(30)', 'nn'], [en ? 'last_name' : 'nazwisko', 'VARCHAR(40)', 'nn']] },
    { n: en ? 'books' : 'ksiazki', x: 300, y: 30, a: [['id', 'INT UNSIGNED', 'pk,ai,nn'], [en ? 'title' : 'tytul', 'VARCHAR(100)', 'nn'], [en ? 'author_id' : 'autor_id', 'INT UNSIGNED', 'fk'], [en ? 'price' : 'cena', 'DECIMAL(6,2)', '']] },
    { n: en ? 'readers' : 'czytelnicy', x: 300, y: 230, a: [['id', 'INT UNSIGNED', 'pk,ai,nn'], [en ? 'last_name' : 'nazwisko', 'VARCHAR(40)', 'nn']] },
  ], rels: [{ a: en ? 'authors' : 'autorzy', b: en ? 'books' : 'ksiazki', ca: '1', cb: '0..N', n: en ? 'writes' : 'pisze' }, { a: en ? 'books' : 'ksiazki', b: en ? 'readers' : 'czytelnicy', ca: 'N', cb: 'M', n: en ? 'loan' : 'wypożyczenie' }] });
}
const ER = { svg, mount, toSql, fromSql, layout, SAMPLE, current: null };
G.ER = ER;
if (typeof module !== 'undefined') module.exports = ER;
})(typeof window !== 'undefined' ? window : globalThis);
