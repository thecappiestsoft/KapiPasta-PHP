// Bazy danych używane w kursie. Każda: CREATE DATABASE + tabele + dane (te same dla każdej przygody).
DICT_ADD({
  biblioteka: 'library', autorzy: 'authors', ksiazki: 'books', czytelnicy: 'readers', wypozyczenia: 'loans', kategorie: 'categories',
  imie: 'first_name', nazwisko: 'last_name', kraj: 'country', tytul: 'title', autor_id: 'author_id', kategoria_id: 'category_id', rok_wydania: 'year_published', cena: 'price', strony: 'pages', egzemplarze: 'copies',
  nazwa: 'name', miasto: 'city', email: 'email', telefon: 'phone', data_urodzenia: 'birth_date', data_zapisu: 'join_date',
  ksiazka_id: 'book_id', czytelnik_id: 'reader_id', data_wypozyczenia: 'loan_date', data_zwrotu: 'return_date', kara: 'fine',
  hotel: 'hotel', goscie: 'guests', pokoje: 'rooms', rezerwacje: 'bookings', uslugi: 'services', zamowione_uslugi: 'ordered_services',
  numer: 'number', pietro: 'floor', typ: 'type', liczba_osob: 'beds', cena_doba: 'price_per_night', widok: 'view',
  gosc_id: 'guest_id', pokoj_nr: 'room_no', przyjazd: 'arrival', wyjazd: 'departure', zaplacono: 'paid', rezerwacja_id: 'booking_id', usluga_id: 'service_id', ilosc: 'quantity',
  skryptorium: 'scriptorium', skrybowie: 'scribes', rekopisy: 'manuscripts', klasztory: 'monasteries', przepisania: 'copyings',
  klasztor_id: 'monastery_id', skryba_id: 'scribe_id', rekopis_id: 'manuscript_id', jezyk: 'language', wiek_powstania: 'century', karty: 'leaves', zalozony: 'founded', zakon: 'order_name', staz: 'years_active', iluminacje: 'illuminations', ukonczono: 'finished', data_rozpoczecia: 'start_date',
  sklep: 'shop', produkty: 'products', klienci: 'customers', zamowienia: 'orders', pozycje: 'order_items', produkt_id: 'product_id', klient_id: 'customer_id', zamowienie_id: 'order_id', data_zamowienia: 'order_date', stan: 'stock', status: 'status', opis: 'description',
  szkola: 'school', uczniowie: 'students', klasy: 'classes', przedmioty: 'subjects', oceny: 'grades', klasa_id: 'class_id', uczen_id: 'student_id', przedmiot_id: 'subject_id', ocena: 'grade', data_oceny: 'grade_date', wychowawca: 'form_tutor', profil: 'profile', srednia: 'average',
  wedkarstwo: 'angling', ryby: 'fish', lowisko: 'fishery', okres_ochronny: 'closed_season', wystepowanie: 'habitat', styl_zywienia: 'diet', ryby_id: 'fish_id', akwen: 'water_body', wojewodztwo: 'province', rodzaj: 'kind', od_miesiaca: 'from_month', do_miesiaca: 'to_month', wymiar_ochronny: 'min_size',
});

DBDEF('biblioteka', `
CREATE DATABASE biblioteka;
USE biblioteka;
CREATE TABLE kategorie (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nazwa VARCHAR(40) NOT NULL UNIQUE
);
CREATE TABLE autorzy (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  imie VARCHAR(30) NOT NULL,
  nazwisko VARCHAR(40) NOT NULL,
  kraj VARCHAR(30) DEFAULT 'Polska'
);
CREATE TABLE ksiazki (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tytul VARCHAR(100) NOT NULL,
  autor_id INT UNSIGNED,
  kategoria_id INT UNSIGNED,
  rok_wydania SMALLINT,
  strony SMALLINT UNSIGNED,
  cena DECIMAL(6,2),
  egzemplarze TINYINT UNSIGNED NOT NULL DEFAULT 1,
  FOREIGN KEY (autor_id) REFERENCES autorzy(id),
  FOREIGN KEY (kategoria_id) REFERENCES kategorie(id)
);
CREATE TABLE czytelnicy (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  imie VARCHAR(30) NOT NULL,
  nazwisko VARCHAR(40) NOT NULL,
  miasto VARCHAR(30),
  email VARCHAR(60),
  data_urodzenia DATE,
  data_zapisu DATE NOT NULL
);
CREATE TABLE wypozyczenia (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ksiazka_id INT UNSIGNED NOT NULL,
  czytelnik_id INT UNSIGNED NOT NULL,
  data_wypozyczenia DATE NOT NULL,
  data_zwrotu DATE,
  kara DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  FOREIGN KEY (ksiazka_id) REFERENCES ksiazki(id),
  FOREIGN KEY (czytelnik_id) REFERENCES czytelnicy(id)
);
INSERT INTO kategorie (nazwa) VALUES ('Powieść'), ('Fantastyka'), ('Poezja'), ('Kryminał'), ('Przygoda'), ('Popularnonaukowa');
INSERT INTO autorzy (imie, nazwisko, kraj) VALUES
('Adam', 'Mickiewicz', 'Polska'), ('Henryk', 'Sienkiewicz', 'Polska'), ('Bolesław', 'Prus', 'Polska'),
('Stanisław', 'Lem', 'Polska'), ('Andrzej', 'Sapkowski', 'Polska'), ('Olga', 'Tokarczuk', 'Polska'),
('J.R.R.', 'Tolkien', 'Wielka Brytania'), ('Agatha', 'Christie', 'Wielka Brytania'), ('Juliusz', 'Verne', 'Francja'),
('Wisława', 'Szymborska', 'Polska'), ('Terry', 'Pratchett', 'Wielka Brytania'), ('Ursula', 'Le Guin', 'USA');
INSERT INTO ksiazki (tytul, autor_id, kategoria_id, rok_wydania, strony, cena, egzemplarze) VALUES
('Pan Tadeusz', 1, 3, 1834, 384, 29.99, 4),
('Quo vadis', 2, 1, 1896, 560, 35.50, 3),
('Krzyżacy', 2, 1, 1900, 720, 39.90, 2),
('Lalka', 3, 1, 1890, 680, 32.00, 3),
('Solaris', 4, 2, 1961, 240, 27.50, 2),
('Cyberiada', 4, 2, 1965, 310, 31.00, 1),
('Ostatnie życzenie', 5, 2, 1993, 332, 39.99, 5),
('Bieguni', 6, 1, 2007, 454, 42.00, 1),
('Hobbit', 7, 5, 1937, 320, 34.90, 3),
('Władca Pierścieni', 7, 2, 1954, 1216, 89.00, 2),
('Morderstwo w Orient Expressie', 8, 4, 1934, 256, 24.99, 2),
('Dziesięciu Murzynków', 8, 4, 1939, 272, 26.50, 1),
('W 80 dni dookoła świata', 9, 5, 1873, 240, 19.99, 2),
('Dwadzieścia tysięcy mil podmorskiej żeglugi', 9, 5, 1870, 480, 29.00, 1),
('Wiersze wybrane', 10, 3, 1997, 180, 25.00, 2),
('Kolor magii', 11, 2, 1983, 288, 36.00, 2),
('Czarnoksiężnik z Archipelagu', 12, 2, 1968, 224, 33.00, 1),
('Księgi Jakubowe', 6, NULL, 2014, 912, 69.90, 1);
INSERT INTO czytelnicy (imie, nazwisko, miasto, email, data_urodzenia, data_zapisu) VALUES
('Anna', 'Nowak', 'Kraków', 'anna.nowak@poczta.pl', '2008-03-14', '2023-09-01'),
('Jan', 'Kowalski', 'Warszawa', 'jan.k@poczta.pl', '2007-11-02', '2022-10-15'),
('Zofia', 'Wiśniewska', 'Kraków', NULL, '2009-06-21', '2024-01-10'),
('Piotr', 'Wójcik', 'Gdańsk', 'piotr.w@poczta.pl', '2006-01-30', '2021-05-20'),
('Maja', 'Kamińska', 'Poznań', 'maja.k@poczta.pl', '2010-08-08', '2025-02-03'),
('Kacper', 'Lewandowski', 'Kraków', 'kacper.l@poczta.pl', '2008-12-12', '2023-03-18'),
('Ola', 'Zielińska', 'Wrocław', NULL, '2007-04-25', '2022-09-05'),
('Tomasz', 'Szymański', 'Warszawa', 'tomek@poczta.pl', '1990-07-07', '2020-11-11'),
('Natalia', 'Dąbrowska', 'Łódź', 'natalia.d@poczta.pl', '2009-10-19', '2024-06-28'),
('Igor', 'Kozłowski', NULL, 'igor.k@poczta.pl', '2008-02-29', '2025-04-01');
INSERT INTO wypozyczenia (ksiazka_id, czytelnik_id, data_wypozyczenia, data_zwrotu, kara) VALUES
(1, 1, '2026-03-02', '2026-03-20', 0.00),
(5, 1, '2026-04-11', '2026-05-30', 6.50),
(9, 2, '2026-04-15', '2026-04-29', 0.00),
(7, 3, '2026-05-04', NULL, 0.00),
(10, 4, '2026-02-01', '2026-03-15', 12.00),
(11, 5, '2026-05-20', '2026-06-01', 0.00),
(2, 6, '2026-05-25', NULL, 0.00),
(4, 2, '2026-06-01', NULL, 0.00),
(13, 7, '2026-01-10', '2026-01-24', 0.00),
(16, 9, '2026-05-30', NULL, 0.00),
(5, 6, '2026-06-03', NULL, 0.00),
(1, 8, '2026-04-20', '2026-05-28', 4.50),
(12, 1, '2026-06-05', NULL, 0.00),
(9, 4, '2026-03-21', '2026-04-02', 0.00);
`);

DBDEF('hotel', `
CREATE DATABASE hotel;
USE hotel;
CREATE TABLE pokoje (
  numer SMALLINT UNSIGNED NOT NULL PRIMARY KEY,
  pietro TINYINT NOT NULL,
  typ ENUM('jedynka', 'dwójka', 'rodzinny', 'apartament') NOT NULL,
  liczba_osob TINYINT UNSIGNED NOT NULL,
  cena_doba DECIMAL(7,2) NOT NULL,
  widok VARCHAR(20)
);
CREATE TABLE goscie (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  imie VARCHAR(30) NOT NULL,
  nazwisko VARCHAR(40) NOT NULL,
  miasto VARCHAR(30),
  kraj VARCHAR(30) NOT NULL DEFAULT 'Polska',
  telefon VARCHAR(15),
  email VARCHAR(60)
);
CREATE TABLE rezerwacje (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  gosc_id INT UNSIGNED NOT NULL,
  pokoj_nr SMALLINT UNSIGNED NOT NULL,
  przyjazd DATE NOT NULL,
  wyjazd DATE NOT NULL,
  zaplacono BOOLEAN NOT NULL DEFAULT FALSE,
  FOREIGN KEY (gosc_id) REFERENCES goscie(id),
  FOREIGN KEY (pokoj_nr) REFERENCES pokoje(numer)
);
CREATE TABLE uslugi (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nazwa VARCHAR(40) NOT NULL,
  cena DECIMAL(6,2) NOT NULL
);
CREATE TABLE zamowione_uslugi (
  rezerwacja_id INT UNSIGNED NOT NULL,
  usluga_id INT UNSIGNED NOT NULL,
  ilosc TINYINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (rezerwacja_id, usluga_id),
  FOREIGN KEY (rezerwacja_id) REFERENCES rezerwacje(id) ON DELETE CASCADE,
  FOREIGN KEY (usluga_id) REFERENCES uslugi(id)
);
INSERT INTO pokoje VALUES
(101, 1, 'jedynka', 1, 180.00, 'parking'), (102, 1, 'dwójka', 2, 260.00, 'ogród'), (103, 1, 'dwójka', 2, 240.00, 'parking'),
(201, 2, 'jedynka', 1, 190.00, 'ogród'), (202, 2, 'rodzinny', 4, 420.00, 'jezioro'), (203, 2, 'dwójka', 2, 300.00, 'jezioro'),
(301, 3, 'apartament', 3, 650.00, 'jezioro'), (302, 3, 'rodzinny', 5, 480.00, 'góry'), (303, 3, 'dwójka', 2, 320.00, 'góry'),
(401, 4, 'apartament', 4, 890.00, 'góry');
INSERT INTO goscie (imie, nazwisko, miasto, kraj, telefon, email) VALUES
('Marta', 'Nowicka', 'Kraków', 'Polska', '601200300', 'marta.n@poczta.pl'),
('Paweł', 'Zając', 'Lublin', 'Polska', '602111222', NULL),
('Hans', 'Müller', 'Berlin', 'Niemcy', '491701234', 'hans@mail.de'),
('Ewa', 'Krawczyk', 'Kraków', 'Polska', NULL, 'ewa.k@poczta.pl'),
('John', 'Smith', 'Londyn', 'Wielka Brytania', '447700900', 'john@mail.uk'),
('Karolina', 'Mazur', 'Gdynia', 'Polska', '603444555', 'karo@poczta.pl'),
('Lukas', 'Novak', 'Praga', 'Czechy', '420601111', NULL),
('Adam', 'Pawlak', 'Rzeszów', 'Polska', '604777888', 'adam.p@poczta.pl'),
('Julia', 'Król', 'Warszawa', 'Polska', '605999000', 'julia.krol@poczta.pl'),
('Bartek', 'Wieczorek', 'Kraków', 'Polska', NULL, NULL);
INSERT INTO rezerwacje (gosc_id, pokoj_nr, przyjazd, wyjazd, zaplacono) VALUES
(1, 102, '2026-06-01', '2026-06-04', TRUE),
(2, 101, '2026-06-02', '2026-06-03', TRUE),
(3, 301, '2026-06-05', '2026-06-12', FALSE),
(4, 202, '2026-06-10', '2026-06-15', TRUE),
(5, 203, '2026-06-12', '2026-06-14', FALSE),
(1, 401, '2026-07-01', '2026-07-08', FALSE),
(6, 103, '2026-06-14', '2026-06-16', TRUE),
(7, 302, '2026-06-20', '2026-06-27', FALSE),
(8, 201, '2026-06-15', '2026-06-18', TRUE),
(9, 303, '2026-08-02', '2026-08-09', FALSE),
(4, 102, '2026-08-10', '2026-08-12', FALSE),
(3, 203, '2026-05-01', '2026-05-05', TRUE);
INSERT INTO uslugi (nazwa, cena) VALUES ('Śniadanie', 45.00), ('Kolacja', 70.00), ('Parking', 30.00), ('Spa', 150.00), ('Rower', 40.00), ('Pralnia', 25.00);
INSERT INTO zamowione_uslugi VALUES (1, 1, 3), (1, 3, 3), (3, 1, 7), (3, 4, 2), (4, 1, 5), (4, 2, 5), (5, 5, 2), (6, 1, 7), (6, 4, 3), (7, 3, 2), (8, 1, 7), (9, 6, 1), (12, 1, 4);
`);

DBDEF('sklep', `
CREATE DATABASE sklep;
USE sklep;
CREATE TABLE kategorie (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, nazwa VARCHAR(30) NOT NULL);
CREATE TABLE produkty (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nazwa VARCHAR(60) NOT NULL,
  kategoria_id INT UNSIGNED NOT NULL,
  cena DECIMAL(8,2) NOT NULL,
  stan INT UNSIGNED NOT NULL DEFAULT 0,
  opis TEXT,
  FOREIGN KEY (kategoria_id) REFERENCES kategorie(id)
);
CREATE TABLE klienci (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, imie VARCHAR(30) NOT NULL, nazwisko VARCHAR(40) NOT NULL, miasto VARCHAR(30), email VARCHAR(60) UNIQUE);
CREATE TABLE zamowienia (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  klient_id INT UNSIGNED NOT NULL,
  data_zamowienia DATE NOT NULL,
  status ENUM('nowe', 'wysłane', 'dostarczone', 'anulowane') NOT NULL DEFAULT 'nowe',
  FOREIGN KEY (klient_id) REFERENCES klienci(id)
);
CREATE TABLE pozycje (
  zamowienie_id INT UNSIGNED NOT NULL,
  produkt_id INT UNSIGNED NOT NULL,
  ilosc SMALLINT UNSIGNED NOT NULL,
  cena DECIMAL(8,2) NOT NULL,
  PRIMARY KEY (zamowienie_id, produkt_id),
  FOREIGN KEY (zamowienie_id) REFERENCES zamowienia(id) ON DELETE CASCADE,
  FOREIGN KEY (produkt_id) REFERENCES produkty(id)
);
INSERT INTO kategorie (nazwa) VALUES ('Owoce'), ('Warzywa'), ('Napoje'), ('Słodycze'), ('Pieczywo');
INSERT INTO produkty (nazwa, kategoria_id, cena, stan, opis) VALUES
('Pomarańcze', 1, 6.99, 120, 'Soczyste, z Hiszpanii'), ('Jabłka', 1, 3.49, 300, 'Polskie, odmiana Ligol'), ('Banany', 1, 5.29, 0, NULL),
('Marchew', 2, 2.99, 150, 'Myta'), ('Pomidory', 2, 8.90, 60, 'Malinowe'), ('Ogórki', 2, 6.50, 45, NULL),
('Woda mineralna', 3, 1.99, 500, 'Niegazowana 1,5 l'), ('Sok pomarańczowy', 3, 7.49, 80, '100% soku'), ('Herbata', 3, 12.99, 40, NULL),
('Czekolada gorzka', 4, 5.99, 70, '70% kakao'), ('Krówki', 4, 14.90, 25, 'Ciągutki 500 g'), ('Chleb żytni', 5, 7.20, 30, 'Na zakwasie'), ('Bułka kajzerka', 5, 0.89, 200, NULL);
INSERT INTO klienci (imie, nazwisko, miasto, email) VALUES
('Alicja', 'Bąk', 'Kraków', 'alicja@sklep.pl'), ('Michał', 'Sowa', 'Wrocław', 'michal@sklep.pl'), ('Iga', 'Lis', 'Kraków', 'iga@sklep.pl'),
('Robert', 'Kot', 'Opole', NULL), ('Weronika', 'Wilk', 'Gdańsk', 'wera@sklep.pl'), ('Kapibara', 'Kapi', 'Kraków', 'kapi@sklep.pl');
INSERT INTO zamowienia (klient_id, data_zamowienia, status) VALUES
(1, '2026-05-02', 'dostarczone'), (2, '2026-05-10', 'dostarczone'), (1, '2026-05-21', 'wysłane'), (3, '2026-06-01', 'nowe'),
(5, '2026-06-03', 'anulowane'), (6, '2026-06-05', 'nowe'), (6, '2026-06-10', 'wysłane'), (4, '2026-06-11', 'nowe');
INSERT INTO pozycje VALUES
(1, 1, 3, 6.99), (1, 10, 2, 5.99), (2, 7, 6, 1.99), (2, 12, 1, 7.20), (3, 5, 2, 8.90), (3, 9, 1, 12.99), (4, 2, 10, 3.49),
(5, 11, 1, 14.90), (6, 1, 12, 6.99), (6, 8, 4, 7.49), (6, 10, 3, 5.99), (7, 1, 6, 6.99), (8, 13, 10, 0.89), (8, 4, 2, 2.99);
`);

DBDEF('wedkarstwo', `
CREATE DATABASE wedkarstwo;
USE wedkarstwo;
CREATE TABLE ryby (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, nazwa VARCHAR(30) NOT NULL, wystepowanie VARCHAR(60), styl_zywienia TINYINT UNSIGNED NOT NULL COMMENT '1 – drapieżna, 2 – spokojnego żeru');
CREATE TABLE okres_ochronny (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, ryby_id INT UNSIGNED NOT NULL, od_miesiaca TINYINT UNSIGNED NOT NULL, do_miesiaca TINYINT UNSIGNED NOT NULL, wymiar_ochronny TINYINT UNSIGNED NOT NULL, FOREIGN KEY (ryby_id) REFERENCES ryby(id));
CREATE TABLE lowisko (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, ryby_id INT UNSIGNED NOT NULL, akwen VARCHAR(40) NOT NULL, wojewodztwo VARCHAR(30) NOT NULL, rodzaj TINYINT UNSIGNED NOT NULL COMMENT '1 – jezioro, 2 – rzeka, 3 – zalew, 4 – staw', FOREIGN KEY (ryby_id) REFERENCES ryby(id));
INSERT INTO ryby (nazwa, wystepowanie, styl_zywienia) VALUES
('Szczupak', 'stawy, rzeki', 1), ('Karp', 'stawy, jeziora', 2), ('Sandacz', 'rzeki, jeziora', 1), ('Okoń', 'rzeki', 1),
('Leszcz', 'jeziora, zalewy', 2), ('Pstrąg potokowy', 'górskie potoki', 1), ('Lin', 'stawy', 2), ('Węgorz', 'rzeki, jeziora', 1);
INSERT INTO okres_ochronny (ryby_id, od_miesiaca, do_miesiaca, wymiar_ochronny) VALUES
(1, 1, 4, 50), (3, 1, 5, 45), (6, 9, 12, 30), (7, 0, 0, 25), (8, 0, 0, 50), (2, 0, 0, 30), (4, 0, 0, 15);
INSERT INTO lowisko (ryby_id, akwen, wojewodztwo, rodzaj) VALUES
(1, 'Jezioro Mamry', 'warmińsko-mazurskie', 1), (2, 'Stawy Milickie', 'dolnośląskie', 4), (3, 'Zalew Zegrzyński', 'mazowieckie', 3),
(4, 'Wisła', 'małopolskie', 2), (5, 'Zalew Wiślany', 'pomorskie', 3), (6, 'Dunajec', 'małopolskie', 2), (1, 'Jezioro Śniardwy', 'warmińsko-mazurskie', 1),
(3, 'Jezioro Wigry', 'podlaskie', 1), (7, 'Staw Rybny', 'śląskie', 4), (8, 'Odra', 'opolskie', 2);
`);

// Bazy przygód kursu PHP: stacje pogodowe i filharmonia
DICT_ADD({ pogoda: 'weather', filharmonia: 'philharmonic', stacja_id: 'station_id', wysokosc: 'altitude', koncert_id: 'concert_id', kompozytor: 'composer', sala: 'hall', miejsca: 'seats', liczba_biletow: 'tickets_count' });
DBDEF('pogoda', `
CREATE DATABASE pogoda;
USE pogoda;
CREATE TABLE stacje (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nazwa VARCHAR(30) NOT NULL,
  wojewodztwo VARCHAR(30) NOT NULL,
  wysokosc SMALLINT NOT NULL
);
CREATE TABLE pomiary (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  stacja_id INT UNSIGNED NOT NULL,
  data DATE NOT NULL,
  temp DECIMAL(4,1) NOT NULL,
  opady DECIMAL(4,1) NOT NULL DEFAULT 0,
  wiatr TINYINT UNSIGNED NOT NULL,
  FOREIGN KEY (stacja_id) REFERENCES stacje(id)
);
INSERT INTO stacje (nazwa, wojewodztwo, wysokosc) VALUES
('Hel', 'pomorskie', 1), ('Łeba', 'pomorskie', 2), ('Śnieżka', 'dolnośląskie', 1603), ('Kraków', 'małopolskie', 237), ('Suwałki', 'podlaskie', 184);
INSERT INTO pomiary (stacja_id, data, temp, opady, wiatr) VALUES
(1, '2026-06-13', 16.5, 0, 18), (2, '2026-06-13', 15.8, 1.2, 22), (3, '2026-06-13', 4.5, 6.0, 64), (4, '2026-06-13', 22.1, 0, 7), (5, '2026-06-13', 18.0, 0.4, 12),
(1, '2026-06-14', 17.5, 0, 25), (2, '2026-06-14', 16.0, 0, 20), (3, '2026-06-14', 6.5, 2.5, 48), (4, '2026-06-14', 24.3, 3.8, 9), (5, '2026-06-14', 19.2, 0, 10),
(1, '2026-06-15', 18.2, 0.2, 14), (3, '2026-06-15', 8.0, 0, 35), (4, '2026-06-15', 25.6, 0, 5);
`);
DBDEF('filharmonia', `
CREATE DATABASE filharmonia;
USE filharmonia;
CREATE TABLE koncerty (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tytul VARCHAR(60) NOT NULL,
  kompozytor VARCHAR(40) NOT NULL,
  data DATE NOT NULL,
  sala VARCHAR(20) NOT NULL,
  cena DECIMAL(6,2) NOT NULL,
  miejsca SMALLINT UNSIGNED NOT NULL
);
CREATE TABLE bilety (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  koncert_id INT UNSIGNED NOT NULL,
  imie VARCHAR(30) NOT NULL,
  nazwisko VARCHAR(40) NOT NULL,
  liczba_biletow TINYINT UNSIGNED NOT NULL,
  FOREIGN KEY (koncert_id) REFERENCES koncerty(id)
);
INSERT INTO koncerty (tytul, kompozytor, data, sala, cena, miejsca) VALUES
('Cztery pory roku', 'Vivaldi', '2026-06-20', 'Duża', 90.00, 400), ('Nokturny', 'Chopin', '2026-06-27', 'Kameralna', 70.00, 120),
('Halka', 'Moniuszko', '2026-07-04', 'Duża', 120.00, 400), ('Bolero', 'Ravel', '2026-07-11', 'Duża', 85.00, 400), ('Kwartety smyczkowe', 'Beethoven', '2026-07-18', 'Kameralna', 60.00, 120);
INSERT INTO bilety (koncert_id, imie, nazwisko, liczba_biletow) VALUES
(1, 'Anna', 'Kowalska', 2), (1, 'Piotr', 'Nowak', 4), (2, 'Ewa', 'Wiśniewska', 1), (3, 'Jan', 'Zieliński', 3), (1, 'Ola', 'Mazur', 2), (4, 'Marek', 'Lis', 5), (2, 'Kasia', 'Wójcik', 2);
`);
