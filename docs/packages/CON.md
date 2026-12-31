# Pachetul CON: concurenta si consistenta

In momentul in care prima persoana a apasat pe Rezerva, un timer de 15 minute tine locul blocat. Pentru o persoana care apasa cu cateva momente dupa prima va aparea un mesaj in care ne cerem scuze si o informam ca nu mai este disponibil acel loc. Chiar daca apasa in aceeasi clipa, nu primesc amandoi locul, pentru ca locul este unul singur si se aloca persoanei a carei cerere ajunge prima la server. A doua cerere asteapta, apoi verifica din nou daca locul mai este liber. De aceea propunem varianta A, blocarea pesimista pe eveniment. Ea rezolva si cazul in care o rezervare este confirmata exact cand expira.

| Varianta | Cum functioneaza | Avantaje | Dezavantaje |
| --- | --- | --- | --- |
| A. Blocare pesimista (propusa) | `SELECT ... FOR UPDATE` pe randul evenimentului; operatiile critice pe acelasi eveniment trec pe rand | O singura regula pentru rezervare, confirmare, expirare si anulare; usor de verificat | Cererile la acelasi eveniment asteapta una dupa alta |
| B. Control optimist | Citeste fara blocare, scrie doar daca locul este inca liber, altfel reincearca | Nu blocheaza la citire; bun cand conflictele sunt rare | La cerere mare reincearca mult si poate refuza utilizatori desi mai sunt locuri |
| C. `SKIP LOCKED` pe locuri | Fiecare cerere sare peste locurile blocate de alta cerere | Cea mai rapida | Poate refuza o cerere daca locurile sunt blocate de o tranzactie care apoi esueaza; anularea evenimentului cere o blocare separata |

## Masuratori pe prototip

Eveniment cu 10 locuri, cereri simultane de cate un loc, 40 de runde pentru fiecare caz. Sunt masurate doar tranzactiile SQL, fara HTTP, pe PostgreSQL 16.

| Varianta | Cereri | Locuri vandute (min-max) | p95 | Reincercari in total |
| --- | --- | --- | --- | --- |
| A | 20 | 10-10 | 32 ms | 0 |
| A | 50 | 10-10 | 41 ms | 0 |
| B | 20 | 7-10 | 43 ms | 2.969 |
| B | 50 | 10-10 | 91 ms | 6.182 |
| C | 20 | 10-10 | 9 ms | 0 |
| C | 50 | 10-10 | 17 ms | 0 |

Nicio varianta nu a vandut acelasi loc de doua ori. Varianta B a lasat insa locuri nevandute, desi erau destule cereri. Varianta C este mai rapida, dar A ramane mult sub tinta de 300 ms si acopera cu aceeasi blocare si cursa dintre confirmare si expirare.

In 300 de curse intre confirmare si expirare, varianta A a dat 187 de confirmari, 113 expirari si niciun rezultat incorect. Masuratorile se pot repeta cu `scripts/comparatie-con.mjs`; timpii difera de la un calculator la altul.

## Detaliu de implementare

Termenul trebuie comparat cu `clock_timestamp()`, nu cu `now()`. In PostgreSQL, `now()` ramane fixat la inceputul tranzactiei. In prototip, o confirmare care a asteptat blocarea pana dupa termen a fost acceptata gresit cu `now()` si refuzata corect cu `clock_timestamp()`.

## De ce PostgreSQL si nu SQLite

SQLite permite o singura scriere odata in toata baza de date si nu are `SELECT ... FOR UPDATE`. Rezervarile la doua evenimente diferite ar astepta una dupa alta. PostgreSQL blocheaza doar evenimentul cerut, iar celelalte merg in paralel. Pentru volumul din fisa ar ajunge si SQLite; alegerea este justificata de pachetul CON si cere aprobarea profesorului.
