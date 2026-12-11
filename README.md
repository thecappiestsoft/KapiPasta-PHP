# KapiPasta - Bazy Danych

Kurs baz danych i SQL z kapibarą Kapi. Teoria, zadania, phpMyAdmin, konsola `mysql`, PHP i Python działają w przeglądarce, bez instalowania XAMPP-a.

Materiał przygotowuje do **egzaminu zawodowego INF.03** (część: bazy danych) zgodnie z podstawą programową:
- ramki „Na egzaminie INF.03”,
- zadania w stylu arkuszy CKE,
- przegląd do części pisemnej,
- arkusze próbne części praktycznej (kwerendy i skrypt PHP).

## Co jest w środku

- **20 działów, ponad 740 zadań**, na trzech poziomach trudności:
  1. Serwer i konsola: XAMPP, phpMyAdmin, klient `mysql`, przywracanie bazy, `mysqldump`
  2. Pojęcia: tabela, klucze, typy danych
  3. SELECT, aliasy, DISTINCT, ORDER BY, LIMIT
  4. WHERE: porównania, LIKE, IN, BETWEEN, NULL
  5. Funkcje tekstowe, liczbowe i daty
  6. INSERT
  7. UPDATE
  8. DELETE
  9. Bazy w PHP (mysqli, formularze) i w Pythonie (mysql.connector)
  10. Etapy projektowania, CREATE DATABASE, CREATE TABLE
  11. Normalizacja: anomalie, 1NF, 2NF
  12. Normalizacja: 3NF, BCNF, 4NF, denormalizacja
  13. Diagramy E/R (notacje Chena i kurzej stopki)
  14. Typy danych, ograniczenia, klucze obce, indeksy
  15. ALTER, RENAME, TRUNCATE, DROP
  16. Złączenia (JOIN)
  17. Funkcje agregujące, GROUP BY, HAVING
  18. Podzapytania
  19. Użytkownicy i uprawnienia (GRANT, REVOKE)
  20. Arkusz INF.03
- **Typy zadań:**
  - quiz,
  - „co zwróci zapytanie / co pokaże strona / co wypisze program” (odpowiedź z prawdziwego wykonania),
  - uzupełnianie luk,
  - wskazywanie błędnej linii,
  - pisanie zapytań, skryptów PHP i programów w Pythonie.

  Rozwiązanie jest sprawdzane przez wykonanie go na świeżej kopii bazy i porównanie wyniku: wierszy zapytania, zawartości tabel, struktury (DESCRIBE, klucze), kont i uprawnień albo strony wygenerowanej przez PHP.
- **KapiSQL** – własny silnik SQL w JavaScripcie, zgodny z MariaDB 10.4 (XAMPP): DDL i DML, złączenia, podzapytania, agregaty, klucze obce z CASCADE / SET NULL, CHECK, tryb ścisły, użytkownicy i uprawnienia do kolumn, komunikaty błędów jak w MariaDB.
- **phpMyAdmin albo konsola** – wyniki w widoku phpMyAdmin lub w oknie `cmd` z klientem `mysql` (przełącznik na pasku).
- **🗄️ Podgląd bazy** w każdym zadaniu: dane i struktura tabel.
- **KapiPHP** – interpreter PHP 8.2 (podzbiór) z `mysqli` (proceduralnym i obiektowym, z zapytaniami przygotowanymi) i formularzami `$_POST` / `$_GET`.
- **Python** – Pyodide w przeglądarce z modułem `mysql.connector` podłączonym do KapiSQL.
- **Projektant E/R** (przycisk 🧩): rysowanie encji i związków, generowanie `CREATE TABLE` z diagramu i diagramu z istniejących tabel.
- **Trzy przygody:** Bibliotekarz, Recepcjonista, Skryba. Do tego postęp, odznaki, panel nauczyciela z efektami kształcenia, odblokowywanie działów i plik postępu ucznia z weryfikacją rozwiązań.

## Uruchomienie

Aplikacja jest statyczna. Wystarczy dowolny serwer HTTP w katalogu repozytorium:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Jest też wersja w jednym pliku: `node tools/bundle.js` tworzy `dist/kapipasta-bazy-danych.html`. Python (Pyodide) pobiera się z CDN przy pierwszym uruchomieniu programu.

## Budowanie treści

Treść kursu leży w `content/*.js` (po polsku, z angielskim tłumaczeniem w `T('pl', 'en')`). Bazy danych kursu są w `content/_dbs.js`.

```bash
node tools/build.js            # buduje js/data/course.js (PL i EN)
node tools/build.js --check    # tylko sprawdza, nic nie zapisuje
node tools/build.js --only=16  # tylko wybrane działy
```

Build wykonuje każdy przykład, fragment teorii i wzorcowe rozwiązanie każdego zadania na silniku KapiSQL / KapiPHP / Pythonie. Odpowiedzi do zadań „co zwróci” wylicza z prawdziwego wykonania. Zgłasza błędy, gdy:
- coś nie działa,
- błędna opcja jest równa poprawnej,
- wersja „z błędem” daje ten sam wynik co poprawna,
- dział ma mniej niż 30 zadań.

Do sprawdzania zadań w Pythonie potrzebny jest `python3`.

## Struktura

- `js/sql/` – KapiSQL: parser, silnik, DDL, formatowanie wyników, konsola `mysql`
- `js/php/` – KapiPHP
- `js/py/` – moduł `mysql.connector` dla Pythona
- `js/dbcheck.js` – sprawdzanie rozwiązań
- `js/dbui.js` – widoki lekcji, zadań i placu zabaw
- `er/` – projektant E/R
- `content/` – treść kursu, `tools/` – build i bundle

## Licencja

MIT – zobacz plik [LICENSE](LICENSE).
