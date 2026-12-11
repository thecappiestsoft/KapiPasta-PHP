# KapiPasta - PHP

Kurs PHP z kapibarą Kapi: od pierwszego `echo` do skryptów, które łączą się z bazą danych. Kod uruchamia się w przeglądarce – bez instalowania XAMPP-a. Wynik widać tak, jak na prawdziwej stronie (z podglądem źródła HTML).

Materiał obejmuje **podstawy i rozszerzenie do egzaminu zawodowego INF.03** (programowanie aplikacji internetowych po stronie serwera):
- ramki „Na egzaminie INF.03”,
- zadania w stylu arkuszy CKE,
- przegląd do części pisemnej,
- arkusze próbne części praktycznej.

## Co jest w środku

- **15 działów, ponad 530 zadań**, na trzech poziomach trudności:
  1. Start: XAMPP, `echo`, HTML z PHP, błędy
  2. Zmienne, typy, stałe
  3. Operatory
  4. Napisy i `htmlspecialchars`
  5. Warunki: `if`, `switch`, `match`, `??`
  6. Pętle
  7. Tablice
  8. Funkcje: parametry, typy, zasięg, referencje, funkcje anonimowe, rekurencja
  9. Liczby i daty: `round`, `number_format`, `date`, `mktime`, `strtotime`, `DateTime`
  10. Formularze: GET/POST, walidacja, `filter_var`, formularz w jednym pliku
  11. Sesje i ciasteczka: logowanie, `password_hash`, przekierowania
  12. Pliki i `include`/`require`, CSV
  13. Programowanie obiektowe: klasy, dziedziczenie, interfejsy, wyjątki
  14. PHP i baza danych: `mysqli`, zapytania przygotowane, SQL injection
  15. Arkusz INF.03
- **Typy zadań:**
  - quiz,
  - „co pokaże strona” (odpowiedź z prawdziwego wykonania),
  - uzupełnianie luk,
  - wskazywanie błędnej linii,
  - pisanie skryptów.

  Rozwiązanie jest sprawdzane przez uruchomienie i porównanie widocznego tekstu strony (albo struktury HTML), kolejnych odsłon przy kilku żądaniach, a także sesji, ciasteczek, plików i zawartości bazy.
- **KapiPHP** – interpreter PHP 8.2 (podzbiór) w JavaScripcie:
  - typy i ich konwersje, napisy, tablice, funkcje, klasy (z interfejsami, klasami abstrakcyjnymi, traitami), wyjątki, `match`;
  - `$_GET`, `$_POST`, sesje, ciasteczka, przekierowania;
  - wirtualne pliki i `include`;
  - daty (zegar kursu: 15.06.2026, 10:00);
  - `mysqli` (proceduralnie i obiektowo, z zapytaniami przygotowanymi);
  - komunikaty błędów jak w PHP.
- **KapiSQL** – silnik bazy zgodny z MariaDB 10.4 (XAMPP) z bazami kursu: pogoda, filharmonia, hotel, biblioteka, sklep, wędkarstwo.
- **Plac zabaw** z żywym podglądem: formularze i linki na stronie wynikowej naprawdę wysyłają żądania do skryptu.
- **Trzy przygody:** Muzyk, Meteorolog, Sędzia. Do tego:
  - postęp i odznaki,
  - panel nauczyciela z efektami kształcenia INF.03,
  - odblokowywanie działów,
  - plik postępu ucznia z weryfikacją rozwiązań.

## Uruchomienie

Aplikacja jest statyczna. Wystarczy dowolny serwer HTTP w katalogu repozytorium:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Jest też wersja w jednym pliku: `node tools/bundle.js` tworzy `dist/kapipasta-php.html`.

## Budowanie treści

Treść kursu leży w `content/*.js` (po polsku, z angielskim tłumaczeniem w `T('pl', 'en')`). Bazy danych kursu są w `content/_dbs.js`.

```bash
node tools/build.js            # buduje js/data/course.js (PL i EN)
node tools/build.js --check    # tylko sprawdza, nic nie zapisuje
node tools/build.js --only=10  # tylko wybrane działy
```

Build uruchamia każdy przykład, fragment teorii i wzorcowe rozwiązanie na KapiPHP. Odpowiedzi do zadań „co pokaże strona” wylicza z prawdziwego wykonania. Zgłasza błędy, gdy:
- coś nie działa,
- błędna opcja jest równa poprawnej,
- wersja „z błędem” daje ten sam wynik co poprawna,
- dział ma mniej niż 30 zadań.

## Struktura

- `js/php/` – KapiPHP
- `js/sql/` – KapiSQL (baza dla `mysqli`)
- `js/dbcheck.js` – sprawdzanie rozwiązań
- `js/dbui.js` – widoki lekcji, zadań i placu zabaw
- `content/` – treść kursu, `tools/` – build i bundle

## Licencja

MIT – zobacz plik [LICENSE](LICENSE).
