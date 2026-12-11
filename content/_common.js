// Wspólne pomocniki treści kursu KapiPasta - Bazy Danych (ładowane przez tools/build.js w kontekście vm).
// Teksty: T('po polsku', 'in English'). W kodzie: «pl|en»; identyfikatory po polsku tłumaczy DICT (wersja EN).
// Kod ucznia w zadaniach „napisz”: fragment ⟦…⟧ (w kodzie startowym zastępuje go komentarz TODO);
// bez ⟦…⟧ cały kod jest rozwiązaniem, a uczeń zaczyna od pustego edytora (albo od o.start).
// Luki w zadaniach „uzupełnij”: __{odpowiedź}__ (alternatywy: __{a|||b}__).
var T = (pl, en) => ({ pl, en: en === undefined ? pl : en });
var COURSE = [];
var CUR = null;
function CH(o) { COURSE.push(o); return o; }
function LES(id, title, o) { return Object.assign({ id, title }, o); }
var DICT = {};
function DICT_ADD(o) { Object.assign(DICT, o); }

/* ---------- bazy danych kursu: skrypt SQL tworzący bazę z danymi ---------- */
var DBS = {};
function DBDEF(name, sql) { DBS[name] = sql.replace(/^\n+/, ''); return name; }
// tabela z danymi w skrócie: TBL('ksiazki', 'id INT ... , tytul VARCHAR(80)', [[1,'Lalka'],...])
function q(v) { return v === null ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/'/g, "''") + "'"; }
function ROWS(table, rows, cols) { if (!rows.length) return ''; return `INSERT INTO ${table}${cols ? ' (' + cols + ')' : ''} VALUES\n` + rows.map(r => '(' + r.map(q).join(', ') + ')').join(',\n') + ';\n'; }

/* ---------- przykłady i zadania ---------- */
// EX: przykład do uruchomienia; o: { db: 'nazwa' | ['a','b'], lang: 'sql'|'php'|'py'|'cli', post, get, files, cap }
function EX(title, code, o) { return Object.assign({ title, code }, o || {}); }
// quiz: pierwsza opcja poprawna (kolejność losowana w aplikacji); o.code – kod do pokazania, o.lang, o.svg – rysunek
function QZ(l, q, opts, why, o) { return Object.assign({ t: 'quiz', l, q, opts, why }, o || {}); }
// „Co zwróci zapytanie / co wyświetli skrypt?” – poprawna odpowiedź liczona z uruchomienia; wrong – błędne odpowiedzi
function OUT(l, q, code, wrong, why, o) { return Object.assign({ t: 'quiz', kind: 'out', l, q, code, wrong, why }, o || {}); }
// „Uzupełnij lukę”: luki __{…}__; poprawna też każda luka, po której wynik jest taki sam jak wzorca
function FILL(l, q, code, why, o) { return Object.assign({ t: 'fill', l, q, code, why }, o || {}); }
// „Znajdź błąd”: code – wersja poprawna, bug – [fragment poprawny, fragment z błędem] (w jednej linii)
function BUG(l, q, code, bug, why, o) { return Object.assign({ t: 'bug', l, q, code, bug, why }, o || {}); }
// „Napisz kod”: code – rozwiązanie; o: { db, lang, mode: 'rows'|'ordered'|'state'|'ddl', probe:[...], must:[...], mustNot:[...], start, hint, names }
function CODE(l, q, code, o) { return Object.assign({ t: 'code', l, q, code }, o || {}); }
// akapity teorii
var KEY = (t) => `<div class="key">🔑 ${t}</div>`;
var TIP = (t) => `<div class="tip">💡 ${t}</div>`;
var WARN = (t) => `<div class="warn">⚠️ ${t}</div>`;
var EXAM = (t) => `<div class="exam">🎓 ${t}</div>`;
function TABLE(head, rows) { return `<table class="tt"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
var C = s => `<code>${String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</code>`;
// fragment kodu w teorii (podświetlany); o: { lang, db (pokazuje przycisk ▶ i wynik), title }
var SN = [];
function SNIP(code, o) { SN.push(Object.assign({ code }, o || {})); return `@@S${SN.length - 1}@@`; }
// diagram E/R (rysowany przez Projektanta E/R): { ents:[{n, a:[['id','INT','pk'],...], x, y}], rels:[{a,b,ca:'1',cb:'N',n}] }
var ERS = [];
function ER(spec, o) { ERS.push(Object.assign({ spec }, o || {})); return `@@E${ERS.length - 1}@@`; }
