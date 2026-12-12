Aplikacja do zapamiętywania słówek.

Język aplikacji: angielski

# Technologia
Node.js + React
Storage: pliki json.
Dostęp bez uwierzytelnienia, jeden uzytkownik na raz.
Biblioteka csv-parse dla obsługi CSV.

# Załadowanie słówek
Pozwala załadowac (upload) swoją listę słówek z pliku CSV posiadającego dwie kolumny.
W kazdej kolumnie jest słowo w danym języku.
Uzytkownik określa, jakie języki są w danej kolumnie.
Aplikacja zapisuje sobie dane jako nowy zestaw słówek.
Mozna mieć wiele zestawów słówek.
Zestaw zawiera:
- listę słówek
- informacje o języki
- postępy: status słówka: dobrze znane, bywały błędy, nieznane.

# Nauka
Wybieramy zestaw słówek i język, ktory ma się wyświetlać jako pierwszy.
Aplikacja wybiera losowe 10 słówek i pokazuje kazde slowko po kolei.
Zanim wyświetli się kolejne słowo uzytkownik musi sam określić, czy zna słowo, czy nie (powinny być do tego duze przyciski).
Po określeniu aplikacja wyświetla słowo w drugim języki.
Uzytkownik znów określa, czy zna, czy nie dane słowo.
Kolejna wersja aplikacji będzie wymagała wypowiedzenia słowa.
Ekran nauki wyświetla tylko te elementy:
- klawisze: Następny, Poprzedni (mozna przecodzić między słówkami)
- klawisz Znam/Nie znam (wyświetlają się przed pokazaniem słówka w drugim języku jak i po - aby potwierdzić swoje przypuszczenia).
- klawisz Zakończ, aby zakończyć naukę i wrócić do ekranu głównego (lista zestawów słówek)
