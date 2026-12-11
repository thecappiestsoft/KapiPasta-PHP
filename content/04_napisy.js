// Dział 4: Napisy – cudzysłowy, interpolacja, heredoc, funkcje napisowe, sprintf, number_format, htmlspecialchars
DICT_ADD({ tekst: 'text', zdanie: 'sentence', slowa: 'words', nazwa: 'name', kompozytor: 'composer', prognoza: 'forecast', opis: 'description', strona: 'page', kod: 'code', login: 'login', haslo: 'password', komunikat: 'message', akta: 'files', powod: 'plaintiff', pozwany: 'defendant' });
CH({
  id: 'napisy', icon: { neutral: '🔤', muzyk: '🎤', meteorolog: '📰', sedzia: '✍️' },
  name: { neutral: T('Napisy', 'Strings'), muzyk: T('Słowa piosenki', 'Song lyrics'), meteorolog: T('Komunikat pogodowy', 'The weather bulletin'), sedzia: T('Protokół z rozprawy', 'The hearing record') },
  topic: T('Cudzysłów i apostrofy, znaki specjalne, {$zmienna}, heredoc, strlen/mb_strlen, strtoupper/mb_strtoupper, ucfirst, trim, substr, strpos, str_replace, explode/implode, str_repeat, str_pad, sprintf/printf, number_format, htmlspecialchars, nl2br', 'Quotes, escape sequences, {$var}, heredoc, string functions, sprintf, number_format, htmlspecialchars, nl2br'),
  ek: ['2.4', '2.6', '4.2'],
  lessons: [
    LES('na1', T('Zapis napisów', 'Writing strings'), {
      theory: T(`
${TABLE(['Zapis', 'Co robi'], [['<code>"Temp: $t °C"</code>', 'wstawia wartości zmiennych'], ['<code>"{$tab[\'max\']} °C"</code>, <code>"{$obj->pole}"</code>', 'klamry – dla elementów tablic i pól obiektów albo gdy zaraz po nazwie są litery: <code>"{$t}st"</code>'], ['<code>\'$t\'</code>', 'apostrofy – tekst dosłownie (szybkie, bez zamian)'], ['<code>"\\"cytat\\""</code>, <code>\'It\\\'s\'</code>', 'ukośnik wsteczny „ucieka” znak'], ['<code>"\\n"</code>, <code>"\\t"</code>', 'nowy wiersz, tabulator (tylko w cudzysłowie)'], ['<code>"\\$x"</code>', 'dosłowny znak $']])}
<p><b>Heredoc</b> – wygodny dla dłuższych fragmentów HTML; zmienne są w nim wstawiane:</p>
${SNIP("<?php\n$utwor = \"Bolero\";\n$kompozytor = \"Ravel\";\necho <<<HTML\n<div class=\"afisz\">\n  <h2>$utwor</h2>\n  <p>Kompozytor: {$kompozytor}</p>\n</div>\nHTML;", { title: 'index.php' })}
${TIP('Nowdoc (<code>&lt;&lt;&lt;\'TXT\'</code>) działa jak heredoc, ale bez wstawiania zmiennych – jak apostrofy.')}`,
      `${TABLE(['Form', 'What it does'], [['<code>"Temp: $t °C"</code>', 'inserts variable values'], ['<code>"{$tab[\'max\']} °C"</code>, <code>"{$obj->pole}"</code>', 'braces – for array items and object fields, or when letters follow the name: <code>"{$t}st"</code>'], ['<code>\'$t\'</code>', 'single quotes – text as is (fast, no replacing)'], ['<code>"\\"quote\\""</code>, <code>\'It\\\'s\'</code>', 'backslash escapes a character'], ['<code>"\\n"</code>, <code>"\\t"</code>', 'new line, tab (only in double quotes)'], ['<code>"\\$x"</code>', 'a literal $']])}
<p><b>Heredoc</b> – handy for longer HTML; variables are inserted:</p>
${SNIP("<?php\n$utwor = \"Bolero\";\n$kompozytor = \"Ravel\";\necho <<<HTML\n<div class=\"afisz\">\n  <h2>$utwor</h2>\n  <p>Composer: {$kompozytor}</p>\n</div>\nHTML;", { title: 'index.php' })}
${TIP('Nowdoc (<code>&lt;&lt;&lt;\'TXT\'</code>) works like heredoc but inserts no variables – like single quotes.')}`),
      tasks: [
        QZ(1, T('Jak wypisać cudzysłów wewnątrz napisu w cudzysłowie?', 'How do you put a double quote inside a double-quoted string?'), ['"Sala \\"Kameralna\\""', '"Sala "Kameralna""', '"Sala ""Kameralna"""', '"Sala /"Kameralna/""'], T('Ukośnik wsteczny przed cudzysłowem.', 'A backslash before the quote.')),
        QZ(2, T('Kiedy trzeba użyć klamer <code>{$…}</code> w napisie?', 'When do you need braces <code>{$…}</code> in a string?'), [T('np. dla elementu tablicy z kluczem napisowym albo gdy zaraz po nazwie stoją litery', 'e.g. for an array item with a string key or when letters follow the name'), T('zawsze przy liczbach', 'always for numbers'), T('tylko w apostrofach', 'only in single quotes'), T('nigdy – to błąd', 'never – it is an error')], T('"{$t}st" i "{$tab[\'max\']}".', '"{$t}st" and "{$tab[\'max\']}".')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$sala = \"Kameralna\";\necho \"Koncert w sali \\\"$sala\\\"\";\n?>", ['Koncert w sali $sala', 'Koncert w sali \\"Kameralna\\"', 'Koncert w sali Kameralna'], T('\\" wypisuje cudzysłów.', '\\" prints a quote.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$t = 25;\necho \"Upał: {$t}°C, odczuwalna $tst\";\n?>", ['Upał: 25°C, odczuwalna 25st', 'Upał: {25}°C, odczuwalna $tst', 'Upał: 25°C, odczuwalna'], T('$tst to inna (nieistniejąca) zmienna – ostrzeżenie i pusty tekst; poprawnie: {$t}st.', '$tst is a different (missing) variable – warning and empty text; correct: {$t}st.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$pozwany = \"Kowalski\";\necho <<<TXT\n<p>Pozwany: $pozwany</p>\nTXT;\necho <<<'TXT'\n<p>Pozwany: $pozwany</p>\nTXT;\n?>", ['Pozwany: Kowalski\nPozwany: Kowalski', 'Pozwany: $pozwany\nPozwany: $pozwany', 'Pozwany: $pozwany\nPozwany: Kowalski'], T('Heredoc wstawia zmienne, nowdoc (w apostrofach) – nie.', 'Heredoc inserts variables, nowdoc does not.')),
        CODE(2, T('Wypisz heredokiem akapit <code>&lt;p&gt;Jutro: ZACHMURZENIE&lt;/p&gt;</code>, gdzie słowo pochodzi ze zmiennej <code>$prognoza</code>.', 'Print with heredoc the paragraph <code>&lt;p&gt;Jutro: ZACHMURZENIE&lt;/p&gt;</code>, taking the word from <code>$prognoza</code>.'), "<?php\n$prognoza = \"ZACHMURZENIE\";\n⟦echo <<<HTML\n<p>Jutro: $prognoza</p>\nHTML;⟧\n?>", { must: ['<<<'], mode: 'html' }),
        BUG(2, T('Strona kończy się błędem składni. Kliknij linię z błędem.', 'The page fails with a syntax error. Click the wrong line.'), "<?php\necho 'To jest sala \\'A\\'';\n?>", ["echo 'To jest sala \\'A\\'';", "echo 'To jest sala 'A'';"], T('Apostrof wewnątrz apostrofów trzeba poprzedzić ukośnikiem.', 'A single quote inside single quotes needs a backslash.')),
      ],
    }),
    LES('na2', T('Funkcje napisowe', 'String functions'), {
      theory: T(`
${TABLE(['Funkcja', 'Wynik dla <code>$s = "  Bolero Ravela  "</code>'], [
  ['<code>strlen($s)</code>', 'długość w <b>bajtach</b> (polskie litery liczą się podwójnie)'],
  ['<code>mb_strlen($s)</code>', 'długość w <b>znakach</b>'],
  ['<code>trim($s)</code>, <code>ltrim</code>, <code>rtrim</code>', 'usuwa białe znaki z brzegów: "Bolero Ravela"'],
  ['<code>strtoupper($s)</code> / <code>strtolower</code>', 'WIELKIE / małe litery (tylko a–z)'],
  ['<code>mb_strtoupper($s)</code>', 'WIELKIE litery także dla ą, ę, ł…'],
  ['<code>ucfirst($s)</code>, <code>ucwords($s)</code>', 'wielka pierwsza litera napisu / każdego słowa'],
  ['<code>substr($s, 2, 6)</code>', 'fragment od pozycji 2, długości 6: "Bolero"'],
  ['<code>strpos($s, "R")</code>', 'pozycja pierwszego wystąpienia (od 0) albo false'],
  ['<code>str_contains</code>, <code>str_starts_with</code>, <code>str_ends_with</code>', 'czy zawiera / zaczyna się / kończy się (true/false)'],
  ['<code>str_replace("a", "A", $s)</code>', 'zamienia wszystkie wystąpienia'],
  ['<code>str_repeat("-", 5)</code>, <code>strrev</code>', 'powtórzenie / odwrócenie'],
  ['<code>explode(" ", $s)</code>, <code>implode(", ", $t)</code>', 'napis → tablica / tablica → napis']])}
${SNIP("<?php\n$zdanie = \"burza nad tatrami\";\necho ucfirst($zdanie) . \"<br>\";\necho strtoupper(\"tatry\") . \"<br>\";\necho str_replace(\"burza\", \"tęcza\", $zdanie) . \"<br>\";\n$slowa = explode(\" \", $zdanie);\necho count($slowa) . \" słowa, pierwsze: \" . $slowa[0];", { title: 'index.php' })}
${WARN('Pozycje w napisie liczymy od 0. <code>strpos</code> może zwrócić 0 (początek!), więc sprawdzaj <code>!== false</code>, a nie samo <code>if (strpos(...))</code>.')}`,
      `${TABLE(['Function', 'Result for <code>$s = "  Bolero Ravela  "</code>'], [
  ['<code>strlen($s)</code>', 'length in <b>bytes</b> (Polish letters count double)'],
  ['<code>mb_strlen($s)</code>', 'length in <b>characters</b>'],
  ['<code>trim($s)</code>, <code>ltrim</code>, <code>rtrim</code>', 'removes whitespace from the ends: "Bolero Ravela"'],
  ['<code>strtoupper($s)</code> / <code>strtolower</code>', 'UPPER / lower case (a–z only)'],
  ['<code>mb_strtoupper($s)</code>', 'UPPER case also for ą, ę, ł…'],
  ['<code>ucfirst($s)</code>, <code>ucwords($s)</code>', 'capital first letter of the string / of each word'],
  ['<code>substr($s, 2, 6)</code>', 'a part from position 2, length 6: "Bolero"'],
  ['<code>strpos($s, "R")</code>', 'position of the first occurrence (from 0) or false'],
  ['<code>str_contains</code>, <code>str_starts_with</code>, <code>str_ends_with</code>', 'contains / starts with / ends with (true/false)'],
  ['<code>str_replace("a", "A", $s)</code>', 'replaces every occurrence'],
  ['<code>str_repeat("-", 5)</code>, <code>strrev</code>', 'repeat / reverse'],
  ['<code>explode(" ", $s)</code>, <code>implode(", ", $t)</code>', 'string → array / array → string']])}
${SNIP("<?php\n$zdanie = \"storm over the tatras\";\necho ucfirst($zdanie) . \"<br>\";\necho strtoupper(\"tatry\") . \"<br>\";\necho str_replace(\"storm\", \"rainbow\", $zdanie) . \"<br>\";\n$slowa = explode(\" \", $zdanie);\necho count($slowa) . \" words, the first: \" . $slowa[0];", { title: 'index.php' })}
${WARN('Positions start at 0. <code>strpos</code> can return 0 (the start!), so check <code>!== false</code>, not just <code>if (strpos(...))</code>.')}`),
      tasks: [
        QZ(1, T('Która funkcja zwraca długość napisu w znakach (także dla polskich liter)?', 'Which function returns the length in characters (also for Polish letters)?'), ['mb_strlen()', 'strlen()', 'count()', 'length()'], T('strlen liczy bajty; mb_strlen – znaki.', 'strlen counts bytes; mb_strlen – characters.')),
        QZ(1, T('Która funkcja dzieli napis na tablicę według separatora?', 'Which function splits a string into an array by a separator?'), ['explode()', 'implode()', 'split_str()', 'substr()'], T('explode(separator, napis).', 'explode(separator, string).')),
        QZ(2, T('Dlaczego <code>if (strpos($s, "B"))</code> nie wykryje litery B na początku napisu?', 'Why does <code>if (strpos($s, "B"))</code> miss a B at the very start?'), [T('strpos zwraca wtedy 0, a 0 to fałsz', 'strpos returns 0 then, and 0 is false'), T('strpos szuka od końca', 'strpos searches from the end'), T('strpos nie rozróżnia wielkości liter', 'strpos is case-insensitive'), T('strpos zwraca napis', 'strpos returns a string')], T('Trzeba pisać strpos(...) !== false albo str_contains.', 'Use strpos(...) !== false or str_contains.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho strlen(\"Kapi\");\n?>", ['5', '3', 'Kapi'], T('4 znaki ASCII = 4 bajty.', '4 ASCII characters = 4 bytes.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho substr(\"Symfonia\", 0, 3);\n?>", ['ymf', 'Symf', 'nia'], T('Od pozycji 0 trzy znaki: „Sym”.', 'Three characters from position 0: “Sym”.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho str_replace(\"deszcz\", \"śnieg\", \"Jutro deszcz, pojutrze deszcz\");\n?>", ['Jutro śnieg, pojutrze deszcz', 'Jutro deszcz, pojutrze śnieg', 'śnieg'], T('str_replace zamienia wszystkie wystąpienia.', 'str_replace replaces every occurrence.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho strlen(\"Łódź\"), \" \", mb_strlen(\"Łódź\");\n?>", ['4 4', '8 8', '6 4'], T('Ł, ó i ź zajmują po 2 bajty: 2+2+1+2 = 7 bajtów, 4 znaki.', 'Ł, ó, ź take 2 bytes each: 7 bytes, 4 characters.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho strtoupper(\"sąd okręgowy\"), \"<br>\", mb_strtoupper(\"sąd okręgowy\");\n?>", ['SĄD OKRĘGOWY\nSĄD OKRĘGOWY', 'sąd okręgowy\nSĄD OKRĘGOWY', 'SąD OKRęGOWY\nSąD OKRęGOWY'], T('strtoupper zmienia tylko litery a–z; polskie litery obsłuży mb_strtoupper.', 'strtoupper changes only a–z; mb_strtoupper handles Polish letters.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$slowa = explode(\",\", \"Bach,Mozart,Chopin\");\necho $slowa[1] . \" / \" . count($slowa);\n?>", ['Bach / 3', 'Mozart / 2', 'Mozart,Chopin / 3'], T('Indeksy od 0: [1] to Mozart; elementy są 3.', 'Indexes start at 0: [1] is Mozart; 3 items.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho implode(\" – \", [\"Wiosna\", \"Lato\", \"Jesień\"]);\n?>", ['Wiosna, Lato, Jesień', 'Wiosna – Lato – Jesień –', 'Array'], T('implode skleja elementy separatorem.', 'implode joins items with the separator.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$s = \"   Kapi   \";\necho \"[\" . trim($s) . \"][\" . strlen(trim($s)) . \"]\";\n?>", ['[   Kapi   ][10]', '[Kapi][10]', '[Kapi][3]'], T('trim usuwa spacje z obu stron: "Kapi", długość 4.', 'trim strips both sides: "Kapi", length 4.')),
        OUT(3, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump(strpos(\"Burza\", \"B\"), strpos(\"Burza\", \"x\"));\n?>", ['int(1) int(-1)', 'int(0) int(0)', 'bool(true) bool(false)'], T('B jest na pozycji 0; brak znaku → false.', 'B is at position 0; not found → false.')),
        OUT(3, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho substr(\"Wyrok skazujący\", -8), \" | \", substr(\"Wyrok\", 1, -1);\n?>", ['skazujący | yro', 'zujący | yrok', 'skazujący | Wyro'], T('Ujemny start liczy od końca w bajtach (ą to 2 bajty: „kazujący”); długość −1 pomija ostatni znak: „yro”.', 'A negative start counts bytes from the end; length −1 drops the last char.')),
        CODE(1, T('Wypisz długość napisu ze zmiennej <code>$utwor</code> w <b>znakach</b>.', 'Print the length of <code>$utwor</code> in <b>characters</b>.'), "<?php\n$utwor = \"Pieśń o ziemi\";\n⟦echo mb_strlen($utwor);⟧\n?>", { must: ['mb_strlen'] }),
        CODE(2, T('W zmiennej <code>$protokol</code> zamień każde słowo <code>pozwany</code> na <code>oskarżony</code> i wypisz wynik.', 'In <code>$protokol</code> replace every word <code>pozwany</code> with <code>oskarżony</code> and print it.'), "<?php\n$protokol = \"Pozwany milczy. Sąd pyta, czy pozwany się przyznaje.\";\n⟦echo str_ireplace(\"pozwany\", \"oskarżony\", $protokol);⟧\n?>", { must: ['replace'], hint: T('Słowo występuje raz wielką literą – str_ireplace nie zwraca uwagi na wielkość liter.', 'The word appears once capitalised – str_ireplace ignores case.') }),
        CODE(2, T('Napis <code>$dane = "12;15;9;20"</code> zawiera pomiary oddzielone średnikami. Wypisz je oddzielone przecinkiem ze spacją: <code>12, 15, 9, 20</code>.', '<code>$dane = "12;15;9;20"</code> holds semicolon-separated readings. Print them comma-separated: <code>12, 15, 9, 20</code>.'), "<?php\n$dane = \"12;15;9;20\";\n⟦echo implode(\", \", explode(\";\", $dane));⟧\n?>", { must: ['explode|str_replace'] }),
        CODE(3, T('Wypisz nazwisko kompozytora ze zmiennej <code>$k = "wolfgang amadeusz mozart"</code> tak, by każde słowo zaczynało się wielką literą, a na końcu dopisz liczbę słów w nawiasie: <code>Wolfgang Amadeusz Mozart (3)</code>.', 'Print <code>$k = "wolfgang amadeusz mozart"</code> with each word capitalised and the word count in brackets: <code>Wolfgang Amadeusz Mozart (3)</code>.'), "<?php\n$k = \"wolfgang amadeusz mozart\";\n⟦echo ucwords($k) . \" (\" . count(explode(\" \", $k)) . \")\";⟧\n?>", { must: ['ucwords'] }),
        FILL(2, T('Uzupełnij, aby strona pokazała <code>3</code> (pozycja litery m).', 'Fill in so the page shows <code>3</code> (position of m).'), "<?php\necho __{strpos}__(\"Kammerton\", \"m\") + 1;\n?>", T('strpos zwraca 2 (od zera), +1 daje 3.', 'strpos returns 2 (from zero), +1 gives 3.')),
        BUG(2, T('Strona miała pokazać „ŚNIEG”, a pokazuje „śNIEG”. Kliknij linię z błędem.', 'The page should show “ŚNIEG” but shows “śNIEG”. Click the wrong line.'), "<?php\n$opad = \"śnieg\";\necho mb_strtoupper($opad);\n?>", ['echo mb_strtoupper($opad);', 'echo strtoupper($opad);'], T('strtoupper nie zna polskich liter.', 'strtoupper does not know Polish letters.')),
      ],
    }),
    LES('na3', T('Formatowanie i bezpieczne wypisywanie', 'Formatting and safe output'), {
      theory: T(`
${TABLE(['Funkcja', 'Przykład', 'Wynik'], [
  ['<code>sprintf</code>', '<code>sprintf("%.2f zł", 3.5)</code>', '3.50 zł'],
  ['', '<code>sprintf("%05d", 42)</code>', '00042'],
  ['', '<code>sprintf("%s ma %d lat", "Kapi", 5)</code>', 'Kapi ma 5 lat'],
  ['<code>printf</code>', 'jak sprintf, ale od razu wypisuje', ''],
  ['<code>number_format</code>', '<code>number_format(12345.678, 2, ",", " ")</code>', '12 345,68'],
  ['<code>str_pad</code>', '<code>str_pad("7", 3, "0", STR_PAD_LEFT)</code>', '007'],
  ['<code>htmlspecialchars</code>', '<code>htmlspecialchars("&lt;b&gt;")</code>', '&amp;lt;b&amp;gt;'],
  ['<code>nl2br</code>', '<code>nl2br("a\\nb")</code>', 'a&lt;br /&gt;b'],
  ['<code>strip_tags</code>', '<code>strip_tags("&lt;b&gt;Hej&lt;/b&gt;")</code>', 'Hej']])}
<p>Znaczniki w sprintf: <code>%s</code> napis, <code>%d</code> liczba całkowita, <code>%f</code> / <code>%.2f</code> ułamek (2 miejsca), <code>%5d</code> szerokość 5, <code>%05d</code> dopełnienie zerami, <code>%%</code> znak procentu.</p>
${KEY('<b>htmlspecialchars</b> zamienia <code>&lt; &gt; &amp; " \'</code> na encje – tekst od użytkownika wypisany bez niej może wstrzyknąć HTML lub JavaScript (atak <b>XSS</b>).')}`,
      `${TABLE(['Function', 'Example', 'Result'], [
  ['<code>sprintf</code>', '<code>sprintf("%.2f zł", 3.5)</code>', '3.50 zł'],
  ['', '<code>sprintf("%05d", 42)</code>', '00042'],
  ['', '<code>sprintf("%s is %d", "Kapi", 5)</code>', 'Kapi is 5'],
  ['<code>printf</code>', 'like sprintf but prints at once', ''],
  ['<code>number_format</code>', '<code>number_format(12345.678, 2, ",", " ")</code>', '12 345,68'],
  ['<code>str_pad</code>', '<code>str_pad("7", 3, "0", STR_PAD_LEFT)</code>', '007'],
  ['<code>htmlspecialchars</code>', '<code>htmlspecialchars("&lt;b&gt;")</code>', '&amp;lt;b&amp;gt;'],
  ['<code>nl2br</code>', '<code>nl2br("a\\nb")</code>', 'a&lt;br /&gt;b'],
  ['<code>strip_tags</code>', '<code>strip_tags("&lt;b&gt;Hi&lt;/b&gt;")</code>', 'Hi']])}
<p>sprintf markers: <code>%s</code> string, <code>%d</code> integer, <code>%f</code> / <code>%.2f</code> fraction (2 places), <code>%5d</code> width 5, <code>%05d</code> zero padding, <code>%%</code> a percent sign.</p>
${KEY('<b>htmlspecialchars</b> turns <code>&lt; &gt; &amp; " \'</code> into entities – user text printed without it can inject HTML or JavaScript (<b>XSS</b>).')}`),
      ex: [EX(T('Komunikat z formularza bez i z htmlspecialchars', 'Form text without and with htmlspecialchars'), "<?php\n$komunikat = $_GET['k'];\necho \"<p>Bez: $komunikat</p>\";\necho \"<p>Z: \" . htmlspecialchars($komunikat) . \"</p>\";\n?>", { get: { k: '<b>Uwaga</b> & burza' } })],
      tasks: [
        QZ(1, T('Który znacznik sprintf wypisze liczbę z dwoma miejscami po przecinku?', 'Which sprintf marker prints a number with two decimal places?'), ['%.2f', '%2d', '%s2', '%f2'], T('%.2f – float z dokładnością 2.', '%.2f – float with 2 decimals.')),
        QZ(2, T('Po co wypisywać dane od użytkownika przez <code>htmlspecialchars</code>?', 'Why print user input through <code>htmlspecialchars</code>?'), [T('żeby wpisany HTML/JavaScript nie wykonał się na stronie (XSS)', 'so typed HTML/JavaScript does not run on the page (XSS)'), T('żeby tekst był pogrubiony', 'to make the text bold'), T('żeby usunąć polskie litery', 'to remove Polish letters'), T('żeby skrócić tekst', 'to shorten the text')], T('< i > zamieniają się na &lt; i &gt;.', '< and > become &lt; and &gt;.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho sprintf(\"Bilet: %.2f zł\", 45);\n?>", ['Bilet: 45 zł', 'Bilet: 45.0 zł', 'Bilet: %.2f zł'], T('%.2f dopisuje dwa miejsca: 45.00.', '%.2f adds two places: 45.00.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nprintf(\"Sprawa nr %04d\", 37);\n?>", ['Sprawa nr 37', 'Sprawa nr 3700', 'Sprawa nr %04d'], T('%04d dopełnia zerami do 4 cyfr: 0037.', '%04d pads with zeros to 4 digits: 0037.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho number_format(1234567.891, 2, \",\", \" \");\n?>", ['1234567.89', '1,234,567.89', '1 234 567,8'], T('Separator dziesiętny „,”, tysięcy „ ”: 1 234 567,89.', 'Decimal “,”, thousands “ ”: 1 234 567,89.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho number_format(2.5), \" \", number_format(3.5);\n?>", ['2 3', '2.5 3.5', '2 4'], T('Bez miejsc po przecinku zaokrągla „od piątki w górę”: 3 i 4.', 'Without decimals it rounds half up: 3 and 4.')),
        OUT(2, T('Co wyświetli strona (tekst w przeglądarce)?', 'What will the browser show?'), "<?php\n$tekst = \"<b>Wyrok</b>\";\necho htmlspecialchars($tekst);\n?>", ['Wyrok', '&lt;b&gt;Wyrok&lt;/b&gt;', '<b>Wyrok</b> pogrubione'], T('Znaczniki zamieniły się w encje, więc przeglądarka pokaże je jako zwykły tekst: <b>Wyrok</b>.', 'Tags became entities, so the browser shows them as text.')),
        OUT(3, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nprintf(\"%-6s|%6s|%5.1f%%\", \"Wiatr\", \"N\", 12.345);\n?>", ['Wiatr | N|12.3%', 'Wiatr|N|12.3%', 'Wiatr |     N| 12.3%%'], T('Wyrównanie do lewej i prawej; spacje w HTML zlewają się w jedną: „Wiatr | N| 12.3%”.', 'Left/right alignment; HTML collapses spaces.')),
        CODE(1, T('Wypisz cenę <code>$cena = 89.9</code> w formacie <code>89.90 zł</code> – użyj <code>sprintf</code> albo <code>number_format</code>.', 'Print <code>$cena = 89.9</code> as <code>89.90 zł</code> using <code>sprintf</code> or <code>number_format</code>.'), "<?php\n$cena = 89.9;\n⟦echo sprintf(\"%.2f zł\", $cena);⟧\n?>", { must: ['sprintf|printf|number_format'] }),
        CODE(2, T('Tekst <code>$opis</code> przyszedł od użytkownika. Wypisz go w akapicie <code>&lt;p&gt;…&lt;/p&gt;</code> bezpiecznie (htmlspecialchars), zamieniając nowe wiersze na <code>&lt;br&gt;</code> (nl2br).', '<code>$opis</code> came from a user. Print it in <code>&lt;p&gt;…&lt;/p&gt;</code> safely (htmlspecialchars) with new lines as <code>&lt;br&gt;</code> (nl2br).'), "<?php\n$opis = \"Grad <wielkości> orzecha\\nUwaga na drogach!\";\n⟦echo \"<p>\" . nl2br(htmlspecialchars($opis)) . \"</p>\";⟧\n?>", { must: ['htmlspecialchars', 'nl2br'], mode: 'html' }),
        FILL(2, T('Uzupełnij, aby strona pokazała <code>007</code>.', 'Fill in so the page shows <code>007</code>.'), "<?php\necho __{str_pad}__(\"7\", 3, \"0\", STR_PAD_LEFT);\n?>", T('str_pad dopełnia napis do długości 3.', 'str_pad pads to length 3.')),
        BUG(3, T('Gdy użytkownik wpisze <code>&lt;script&gt;</code>, skrypt wykona się na stronie. Kliknij linię z błędem.', 'If a user types <code>&lt;script&gt;</code>, it runs on the page. Click the wrong line.'), "<?php\n$imie = $_GET['imie'];\necho \"<p>Witaj, \" . htmlspecialchars($imie) . \"</p>\";\n?>", ['echo "<p>Witaj, " . htmlspecialchars($imie) . "</p>";', 'echo "<p>Witaj, " . $imie . "</p>";'], T('Dane od użytkownika trzeba przepuścić przez htmlspecialchars.', 'User data must go through htmlspecialchars.'), { get: { imie: '<i>Kapi</i>' } }),
      ],
    }),
  ],
});
