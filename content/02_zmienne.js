// Dział 2: Zmienne, typy danych, stałe, rzutowanie
DICT_ADD({ tytul: 'title', cena: 'price', ilosc: 'quantity', wiek: 'age', opady: 'rainfall', wynik: 'result', suma: 'total', srednia: 'average', liczba: 'number', nazwisko: 'surname', sygnatura: 'case_no', kara: 'fine', grzywna: 'penalty', tempo: 'tempo', czy_gra: 'is_playing', pomiar: 'reading', wiatr: 'wind' });
CH({
  id: 'zmienne', icon: { neutral: '📦', muzyk: '🎹', meteorolog: '🌡️', sedzia: '🗂️' },
  name: { neutral: T('Zmienne i typy danych', 'Variables and data types'), muzyk: T('Pięciolinia', 'The stave'), meteorolog: T('Odczyty przyrządów', 'Instrument readings'), sedzia: T('Akta sprawy', 'Case files') },
  topic: T('Zmienne $nazwa, przypisanie, typy int/float/string/bool/null/array, var_dump i gettype, stałe define i const, rzutowanie (int)/(float)/(string), konwersja typów', 'Variables $name, assignment, int/float/string/bool/null/array types, var_dump and gettype, constants define and const, casting, type juggling'),
  ek: ['2.4', '4.1', '4.2'],
  lessons: [
    LES('zm1', T('Zmienne', 'Variables'), {
      theory: T(`
<p><b>Zmienna</b> to nazwane miejsce na wartość. W PHP nazwa zmiennej zaczyna się od <code>$</code>, a typ ustala się sam, gdy przypiszesz wartość:</p>
${SNIP("<?php\n$utwor = \"Bolero\";\n$tempo = 72;\n$cena = 49.90;\necho \"Dziś gramy $utwor w tempie $tempo, bilet: $cena zł\";\n$tempo = 80;   // nowa wartość zastępuje starą\necho \"<br>Nowe tempo: \" . $tempo;", { title: 'index.php' })}
<ul><li>nazwa: litery, cyfry i <code>_</code>, nie może zaczynać się cyfrą (<code>$1miejsce</code> – błąd), wielkość liter ma znaczenie,</li>
<li><code>=</code> to <b>przypisanie</b> (wstaw wartość), a nie porównanie,</li>
<li>w napisie w <b>cudzysłowie</b> <code>"…"</code> PHP wstawia wartości zmiennych, w <b>apostrofach</b> <code>'…'</code> – nie,</li>
<li>kropka <code>.</code> łączy napisy (konkatenacja),</li>
<li>użycie zmiennej, której nie ma, daje ostrzeżenie <i>Warning: Undefined variable</i>, a wartością jest <code>null</code>.</li></ul>
${TIP('Nadawaj nazwy, z których wynika treść: <code>$temperatura</code> zamiast <code>$t</code>.')}`,
      `<p>A <b>variable</b> is a named place for a value. PHP variable names start with <code>$</code>, and the type is set when you assign a value:</p>
${SNIP("<?php\n$utwor = \"Bolero\";\n$tempo = 72;\n$cena = 49.90;\necho \"Tonight we play $utwor at tempo $tempo, ticket: $cena zł\";\n$tempo = 80;   // the new value replaces the old one\necho \"<br>New tempo: \" . $tempo;", { title: 'index.php' })}
<ul><li>name: letters, digits and <code>_</code>, cannot start with a digit (<code>$1miejsce</code> – error), case matters,</li>
<li><code>=</code> is <b>assignment</b> (store a value), not comparison,</li>
<li>inside <b>double quotes</b> <code>"…"</code> PHP inserts variable values, inside <b>single quotes</b> <code>'…'</code> it does not,</li>
<li>the dot <code>.</code> joins strings (concatenation),</li>
<li>using a variable that does not exist gives <i>Warning: Undefined variable</i>, and the value is <code>null</code>.</li></ul>
${TIP('Choose names that tell what is inside: <code>$temperatura</code> instead of <code>$t</code>.')}`),
      ex: [EX(T('Cudzysłów i apostrofy', 'Double and single quotes'), "<?php\n$miasto = \"Zakopane\";\n$temperatura = -4;\necho \"W $miasto jest $temperatura °C<br>\";\necho 'W $miasto jest $temperatura °C<br>';\necho 'W ' . $miasto . ' jest ' . $temperatura . ' °C';")],
      tasks: [
        QZ(1, T('Która nazwa zmiennej jest poprawna w PHP?', 'Which PHP variable name is valid?'), ['$liczba_widzow', 'liczba_widzow', '$1widz', '$liczba-widzow'], T('Zmienna zaczyna się od $, potem litera lub _; myślnik jest niedozwolony.', 'A variable starts with $, then a letter or _; a dash is not allowed.')),
        QZ(1, T('Co robi zapis <code>$wynik = 10;</code>?', 'What does <code>$wynik = 10;</code> do?'), [T('zapisuje 10 w zmiennej $wynik', 'stores 10 in $wynik'), T('sprawdza, czy $wynik jest równe 10', 'checks whether $wynik equals 10'), T('wypisuje 10', 'prints 10'), T('tworzy stałą', 'creates a constant')], T('Pojedyncze = to przypisanie.', 'A single = is assignment.')),
        QZ(2, T('Czym różni się <code>"Cena: $cena"</code> od <code>\'Cena: $cena\'</code>?', 'How does <code>"Cena: $cena"</code> differ from <code>\'Cena: $cena\'</code>?'), [T('w cudzysłowie wstawi się wartość zmiennej, w apostrofach zostanie tekst $cena', 'double quotes insert the value, single quotes keep the text $cena'), T('niczym', 'nothing'), T('apostrofy są szybsze, więc wstawią wartość szybciej', 'single quotes are faster so they insert it faster'), T('cudzysłów jest błędem', 'double quotes are an error')], T('Interpolacja działa tylko w "…" (i heredoc).', 'Interpolation works only in "…" (and heredoc).')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$wykonawca = \"Kwartet Kapi\";\necho \"Gra: $wykonawca\";\n?>", ['Gra: $wykonawca', 'Gra:', 'Kwartet Kapi'], T('W cudzysłowie PHP wstawia wartość zmiennej.', 'Inside double quotes PHP inserts the value.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$opady = 12;\necho 'Opady: $opady mm';\n?>", ['Opady: 12 mm', 'Opady: mm', 'Opady: 12'], T('W apostrofach nazwa zmiennej zostaje zwykłym tekstem.', 'Inside single quotes the variable name stays plain text.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$kara = 200;\n$kara = 500;\necho \"Grzywna: \" . $kara . \" zł\";\n?>", ['Grzywna: 200 zł', 'Grzywna: 200500 zł', 'Grzywna: 700 zł'], T('Drugie przypisanie zastępuje pierwszą wartość.', 'The second assignment replaces the first value.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$imie = \"Kapi\";\necho \"Witaj, $Imie!\";\n?>", ['Witaj, Kapi!', 'Witaj, $Imie!', 'Witaj, !'], T('$Imie to inna zmienna niż $imie – nie istnieje, więc jest ostrzeżenie i pusty tekst w jej miejscu.', '$Imie is not $imie – it does not exist, so there is a warning and nothing in its place.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$a = \"Do\";\n$b = \"Re\";\n$a = $a . $b;\necho $a . $b;\n?>", ['DoRe', 'DoReDoRe', 'ReDoRe'], T('$a = "DoRe", a potem wypisujemy "DoRe" . "Re".', '$a becomes "DoRe", then we print "DoRe" . "Re".')),
        CODE(1, T('Utwórz zmienną <code>$miasto</code> z wartością <code>Gdańsk</code> i zmienną <code>$wiatr</code> z liczbą <code>35</code>. Wypisz: <code>Gdańsk: wiatr 35 km/h</code>.', 'Create <code>$miasto</code> = <code>Gdańsk</code> and <code>$wiatr</code> = <code>35</code>. Print: <code>Gdańsk: wiatr 35 km/h</code>.'), "<?php\n$miasto = \"Gdańsk\";\n$wiatr = 35;\necho \"$miasto: wiatr $wiatr km/h\";\n?>", { must: ['\\$miasto', '\\$wiatr'] }),
        CODE(2, T('Zmienne <code>$imie</code> i <code>$nazwisko</code> już są. Wypisz <code>Sędzia: Anna Nowak</code>, łącząc napisy <b>kropką</b> (bez wstawiania zmiennych w cudzysłów).', '<code>$imie</code> and <code>$nazwisko</code> are given. Print <code>Sędzia: Anna Nowak</code> joining strings with <b>dots</b> (no variables inside quotes).'), "<?php\n$imie = \"Anna\";\n$nazwisko = \"Nowak\";\n⟦echo 'Sędzia: ' . $imie . ' ' . $nazwisko;⟧\n?>", { must: ['\\.\\s*\\$imie', '\\$nazwisko'], mustNot: ['echo[^;]*"[^"]*\\$'] }),
        FILL(1, T('Uzupełnij, aby strona pokazała <code>Tempo: 120</code>.', 'Fill in so the page shows <code>Tempo: 120</code>.'), "<?php\n__{$tempo}__ = 120;\necho \"Tempo: \" __{.}__ $tempo;\n?>", T('Zmienna $tempo i kropka łącząca napisy.', '$tempo and the joining dot.')),
        BUG(1, T('Strona kończy się błędem „Parse error: syntax error, unexpected integer "1"”. Kliknij linię z błędem.', 'The page fails with “Parse error: syntax error, unexpected integer "1"”. Click the wrong line.'), "<?php\n$miejsce1 = \"Złoty medal\";\necho $miejsce1;\n?>", ['$miejsce1 = "Złoty medal";', '$1miejsce = "Złoty medal";'], T('Nazwa zmiennej nie może zaczynać się cyfrą.', 'A variable name cannot start with a digit.')),
        BUG(2, T('Zamiast <code>Sprawa: K-15</code> strona pokazuje <code>Sprawa: $sygnatura</code>. Kliknij linię z błędem.', 'Instead of <code>Sprawa: K-15</code> the page shows <code>Sprawa: $sygnatura</code>. Click the wrong line.'), "<?php\n$sygnatura = \"K-15\";\necho \"Sprawa: $sygnatura\";\n?>", ['echo "Sprawa: $sygnatura";', "echo 'Sprawa: $sygnatura';"], T('W apostrofach zmienne nie są zastępowane wartościami.', 'Single quotes do not insert variables.')),
      ],
    }),
    LES('zm2', T('Typy danych', 'Data types'), {
      theory: T(`
${TABLE(['Typ', 'Przykład', 'Opis'], [['int', '<code>72</code>, <code>-4</code>', 'liczba całkowita'], ['float', '<code>49.90</code>, <code>1.5e3</code>', 'liczba zmiennoprzecinkowa (z kropką!)'], ['string', '<code>"Bolero"</code>', 'napis'], ['bool', '<code>true</code>, <code>false</code>', 'wartość logiczna'], ['null', '<code>null</code>', 'brak wartości'], ['array', '<code>[1, 2, 3]</code>', 'tablica (osobny dział)']])}
${SNIP("<?php\n$tempo = 72;\n$cena = 49.90;\n$czy_gra = true;\n$pomiar = null;\nvar_dump($tempo, $cena, $czy_gra, $pomiar);\necho \"<br>\" . gettype($cena);", { title: 'index.php' })}
<ul><li>${C('var_dump($x)')} – typ i wartość (do sprawdzania kodu), ${C('gettype($x)')} – nazwa typu jako napis,</li>
<li>${C('is_int')}, ${C('is_float')}, ${C('is_string')}, ${C('is_bool')}, ${C('is_null')}, ${C('is_numeric')} – sprawdzanie typu (true/false),</li>
<li>echo <code>true</code> wypisuje <code>1</code>, a echo <code>false</code> i <code>null</code> – <b>nic</b>,</li>
<li>ułamki zapisujemy z <b>kropką</b>: <code>3.5</code>, a nie <code>3,5</code>.</li></ul>`,
      `${TABLE(['Type', 'Example', 'Description'], [['int', '<code>72</code>, <code>-4</code>', 'integer'], ['float', '<code>49.90</code>, <code>1.5e3</code>', 'floating-point number (with a dot!)'], ['string', '<code>"Bolero"</code>', 'text'], ['bool', '<code>true</code>, <code>false</code>', 'logical value'], ['null', '<code>null</code>', 'no value'], ['array', '<code>[1, 2, 3]</code>', 'array (its own chapter)']])}
${SNIP("<?php\n$tempo = 72;\n$cena = 49.90;\n$czy_gra = true;\n$pomiar = null;\nvar_dump($tempo, $cena, $czy_gra, $pomiar);\necho \"<br>\" . gettype($cena);", { title: 'index.php' })}
<ul><li>${C('var_dump($x)')} – type and value (for checking code), ${C('gettype($x)')} – the type name as a string,</li>
<li>${C('is_int')}, ${C('is_float')}, ${C('is_string')}, ${C('is_bool')}, ${C('is_null')}, ${C('is_numeric')} – type checks (true/false),</li>
<li>echo <code>true</code> prints <code>1</code>; echo <code>false</code> and <code>null</code> print <b>nothing</b>,</li>
<li>write fractions with a <b>dot</b>: <code>3.5</code>, not <code>3,5</code>.</li></ul>`),
      tasks: [
        QZ(1, T('Jakiego typu jest wartość <code>18.5</code>?', 'What type is <code>18.5</code>?'), ['float', 'int', 'string', 'bool'], T('Liczba z kropką to float.', 'A number with a dot is a float.')),
        QZ(1, T('Jakiego typu jest wartość <code>"18"</code>?', 'What type is <code>"18"</code>?'), ['string', 'int', 'float', 'bool'], T('W cudzysłowie – to napis, nawet jeśli wygląda jak liczba.', 'In quotes it is a string, even if it looks like a number.')),
        QZ(2, T('Która funkcja pokaże <b>typ i wartość</b> zmiennej?', 'Which function shows the <b>type and value</b>?'), ['var_dump()', 'echo', 'print()', 'strlen()'], T('var_dump to podstawowe narzędzie do sprawdzania zmiennych.', 'var_dump is the basic tool for inspecting variables.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$temperatura = 21.5;\necho gettype($temperatura);\n?>", ['float', 'int', 'string'], T('PHP nazywa ten typ "double" – historyczna nazwa typu float.', 'PHP reports "double" – the historical name for float.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump(72);\n?>", ['int', '72', 'float(72)'], T('var_dump pokazuje typ i wartość: int(72).', 'var_dump shows type and value: int(72).')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$czy_gra = true;\n$pauza = false;\necho \"[\" . $czy_gra . \"][\" . $pauza . \"]\";\n?>", ['[true][false]', '[1][0]', '[][]'], T('true jako napis to "1", a false – pusty napis.', 'true becomes "1", false becomes an empty string.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump(\"Kapi\");\n?>", ['string("Kapi")', 'string(5) "Kapi"', 'Kapi'], T('var_dump podaje długość napisu w bajtach: string(4) "Kapi".', 'var_dump gives the length in bytes: string(4) "Kapi".')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump(\"wyrok\");\n?>", ['string(4) "wyrok"', 'string(6) "wyrok"', 'string "wyrok"'], T('5 liter, każda po 1 bajcie: string(5).', '5 letters, 1 byte each: string(5).')),
        OUT(3, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump(\"sąd\");\n?>", ['string(3) "sąd"', 'string(5) "sąd"', 'string(2) "sąd"'], T('Polska litera „ą” zajmuje w UTF-8 2 bajty, więc „sąd” ma 4 bajty.', 'The Polish “ą” takes 2 bytes in UTF-8, so “sąd” has 4 bytes.')),
        OUT(3, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump(is_numeric(\"12.5\"), is_int(\"12\"));\n?>", ['bool(true) bool(true)', 'bool(false) bool(false)', 'bool(false) bool(true)'], T('"12.5" wygląda jak liczba (is_numeric), ale "12" to napis, a nie int.', '"12.5" is numeric, but "12" is a string, not an int.')),
        CODE(2, T('Zmienna <code>$pomiar</code> ma wartość <code>1013.25</code>. Wypisz jej typ funkcją <code>gettype</code>.', '<code>$pomiar</code> is <code>1013.25</code>. Print its type with <code>gettype</code>.'), "<?php\n$pomiar = 1013.25;\n⟦echo gettype($pomiar);⟧\n?>", { must: ['gettype'] }),
        FILL(2, T('Uzupełnij, aby strona pokazała <code>bool(false)</code>.', 'Fill in so the page shows <code>bool(false)</code>.'), "<?php\n$czy_gra = __{false}__;\n__{var_dump}__($czy_gra);\n?>", T('var_dump(false) → bool(false).', 'var_dump(false) → bool(false).')),
        BUG(2, T('Zamiast <code>float(3.5)</code> skrypt kończy się błędem składni. Kliknij linię z błędem.', 'Instead of <code>float(3.5)</code> the script fails with a syntax error. Click the wrong line.'), "<?php\n$ocena = 3.5;\nvar_dump($ocena);\n?>", ['$ocena = 3.5;', '$ocena = 3,5;'], T('Część ułamkową oddziela kropka.', 'Use a dot for the decimal part.')),
      ],
    }),
    LES('zm3', T('Stałe i rzutowanie', 'Constants and casting'), {
      theory: T(`
<p><b>Stała</b> ma wartość, której nie da się zmienić. Nazwy stałych zwykle piszemy WIELKIMI literami i <b>bez $</b>:</p>
${SNIP("<?php\ndefine(\"VAT\", 0.23);\nconst MIASTO = \"Kraków\";\necho \"Stawka VAT: \" . VAT * 100 . \"%<br>\";\necho \"Filharmonia w mieście \" . MIASTO;", { title: 'index.php' })}
<p><b>Rzutowanie</b> zmienia typ wartości: <code>(int)</code>, <code>(float)</code>, <code>(string)</code>, <code>(bool)</code>. PHP często zmienia typy sam (np. <code>"5" + 3</code> daje <code>8</code>):</p>
${TABLE(['Wyrażenie', 'Wynik', 'Dlaczego'], [['<code>(int) "42 km"</code>', '42', 'liczba z początku napisu'], ['<code>(int) 9.99</code>', '9', 'obcina część ułamkową (nie zaokrągla)'], ['<code>(float) "3.5"</code>', '3.5', 'napis liczbowy → float'], ['<code>(bool) "0"</code>', 'false', '"0", "", 0, 0.0, null, [] to fałsz'], ['<code>"5" + 3</code>', '8', '+ dodaje liczby'], ['<code>"5" . 3</code>', '"53"', '. łączy napisy']])}
${TIP('Funkcje <code>intval()</code>, <code>floatval()</code>, <code>strval()</code> robią to samo co rzutowanie.')}`,
      `<p>A <b>constant</b> holds a value that cannot change. Constant names are usually UPPERCASE and have <b>no $</b>:</p>
${SNIP("<?php\ndefine(\"VAT\", 0.23);\nconst MIASTO = \"Kraków\";\necho \"VAT rate: \" . VAT * 100 . \"%<br>\";\necho \"Concert hall in \" . MIASTO;", { title: 'index.php' })}
<p><b>Casting</b> changes the type: <code>(int)</code>, <code>(float)</code>, <code>(string)</code>, <code>(bool)</code>. PHP often converts types itself (e.g. <code>"5" + 3</code> gives <code>8</code>):</p>
${TABLE(['Expression', 'Result', 'Why'], [['<code>(int) "42 km"</code>', '42', 'the number at the start of the string'], ['<code>(int) 9.99</code>', '9', 'cuts the fraction (does not round)'], ['<code>(float) "3.5"</code>', '3.5', 'numeric string → float'], ['<code>(bool) "0"</code>', 'false', '"0", "", 0, 0.0, null, [] are false'], ['<code>"5" + 3</code>', '8', '+ adds numbers'], ['<code>"5" . 3</code>', '"53"', '. joins strings']])}
${TIP('<code>intval()</code>, <code>floatval()</code>, <code>strval()</code> do the same as casting.')}`),
      tasks: [
        QZ(1, T('Jak poprawnie zdefiniować stałą?', 'How do you define a constant?'), ['define("LIMIT", 50);', '$LIMIT = const 50;', 'constant LIMIT = 50;', 'define($LIMIT, 50);'], T('define("NAZWA", wartość) albo const NAZWA = wartość;', 'define("NAME", value) or const NAME = value;')),
        QZ(1, T('Jak odwołać się do stałej <code>MIASTO</code>?', 'How do you use the constant <code>MIASTO</code>?'), ['MIASTO', '$MIASTO', '"MIASTO"', '$_MIASTO'], T('Stałe piszemy bez znaku $.', 'Constants are written without $.')),
        QZ(2, T('Która wartość po rzutowaniu na bool daje <code>true</code>?', 'Which value cast to bool gives <code>true</code>?'), ['"false"', '"0"', '0', '""'], T('Niepusty napis inny niż "0" to prawda – także "false".', 'A non-empty string other than "0" is true – even "false".')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho (int) 9.99;\n?>", ['10', '9.99', '9.9'], T('Rzutowanie na int obcina ułamek: 9.', 'Casting to int cuts the fraction: 9.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho \"5\" + 3;\n?>", ['53', '5 + 3', '"8"'], T('+ dodaje liczby – PHP zamienia "5" na 5.', '+ adds numbers – PHP converts "5" to 5.')),
        OUT(1, T('Co wyświetli strona?', 'What will the page show?'), "<?php\necho \"5\" . 3;\n?>", ['8', '5 3', '15'], T('Kropka łączy napisy: "53".', 'The dot joins strings: "53".')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\n$wiatr = \"42 km/h\";\necho (int) $wiatr + 8;\n?>", ['42 km/h8', '8', '0'], T('(int) "42 km/h" to 42; 42 + 8 = 50.', '(int) "42 km/h" is 42; 42 + 8 = 50.')),
        OUT(2, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nconst KARA = 300;\ndefine(\"DNI\", 3);\necho KARA * DNI;\n?>", ['300 * 3', '3003', '303'], T('Stałe zachowują się jak liczby: 900.', 'Constants behave like numbers: 900.')),
        OUT(3, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump((bool) \"0\", (bool) \"0.0\");\n?>", ['bool(false) bool(false)', 'bool(true) bool(true)', 'bool(true) bool(false)'], T('"0" to fałsz, ale "0.0" to zwykły niepusty napis – prawda.', '"0" is false, but "0.0" is an ordinary non-empty string – true.')),
        OUT(3, T('Co wyświetli strona?', 'What will the page show?'), "<?php\nvar_dump(\"10\" + 2.5);\n?>", ['string(4) "12.5"', 'int(12)', 'float(12)'], T('int/napis + float daje float: float(12.5).', 'Adding a float gives a float: float(12.5).')),
        CODE(1, T('Zdefiniuj stałą <code>BILET</code> o wartości <code>60</code> i wypisz <code>Bilet: 60 zł</code>.', 'Define the constant <code>BILET</code> = <code>60</code> and print <code>Bilet: 60 zł</code>.'), "<?php\ndefine(\"BILET\", 60);\necho \"Bilet: \" . BILET . \" zł\";\n?>", { must: ['define|const'] }),
        CODE(2, T('Zmienna <code>$pomiar</code> zawiera napis <code>"17.8 °C"</code>. Wypisz samą liczbę zaokrągloną <b>w dół</b> do całości (rzutowanie na int).', '<code>$pomiar</code> holds <code>"17.8 °C"</code>. Print the number cut to an integer (cast to int).'), "<?php\n$pomiar = \"17.8 °C\";\n⟦echo (int) $pomiar;⟧\n?>", { must: ['\\(int\\)|intval'] }),
        FILL(2, T('Uzupełnij, aby strona pokazała <code>8</code>.', 'Fill in so the page shows <code>8</code>.'), "<?php\n$a = \"5\";\necho (__{int}__) $a __{+}__ 3;\n?>", T('Rzutowanie na int i dodawanie.', 'Cast to int and add.')),
        BUG(2, T('Strona pokazuje <code>[Warning: Undefined variable $LIMIT (linia 3)]</code>. Kliknij linię z błędem.', 'The page shows <code>[Warning: Undefined variable $LIMIT (line 3)]</code>. Click the wrong line.'), "<?php\ndefine(\"LIMIT\", 100);\necho \"Limit opadów: \" . LIMIT;\n?>", ['echo "Limit opadów: " . LIMIT;', 'echo "Limit opadów: " . $LIMIT;'], T('Stałej używamy bez $.', 'Use a constant without $.')),
      ],
    }),
  ],
});
