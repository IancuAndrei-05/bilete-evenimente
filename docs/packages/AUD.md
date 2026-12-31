# Pachetul AUD: jurnalizare si reconstructie

Jurnalul ne permite sa tinem evidenta rezervarilor si a tuturor schimbarilor realizate. In el scriem modificarile importante: adaugare de bilet, anulare, schimbare de rol etc. Il pastram ca sa putem verifica ce s-a intamplat in cazul unei plangeri. Daca se salveaza biletul fara jurnal, este o eroare, pentru ca nu mai stim cine a facut schimbarea. Daca se salveaza jurnalul fara bilet, este tot o eroare, pentru ca jurnalul descrie ceva ce nu s-a intamplat. De aceea se salveaza impreuna sau deloc. Propunem varianta A, un jurnal scris de aplicatie in aceeasi tranzactie cu schimbarea. Istoricul complet al unui bilet trebuie sa poata fi refacut doar din audit.

| Varianta | Cum functioneaza | Avantaje | Dezavantaje |
| --- | --- | --- | --- |
| A. Jurnal in aceeasi tranzactie (propusa) | Serviciul scrie in `audit_log` inainte de COMMIT | Stie cine a facut operatia si de ce; schimbarea si auditul se salveaza impreuna sau deloc | Programatorul poate uita un apel; testele T10 si T14 acopera riscul |
| B. Triggere in baza de date | PostgreSQL scrie automat la fiecare INSERT sau UPDATE | Prinde si schimbarile facute direct in baza | Nu cunoaste utilizatorul si cererea HTTP fara configurare suplimentara; mai greu de testat |
| C. Event sourcing | Se salveaza doar evenimentele, iar starea se calculeaza din ele | Istoric complet prin constructie | Prea complex pentru acest proiect; orice citire cere o proiectie |
| D. Fisier de log | Aplicatia scrie linii intr-un fisier | Foarte simplu | Se poate pierde sau modifica; nu este legat de tranzactie |

## Ce contine o inregistrare

| Intrebare | Camp |
| --- | --- |
| Cine? | `actor_type`, `actor_id` |
| Ce? | `action`, `entity_type`, `entity_id` |
| Cand? | `occurred_at` |
| Din ce cerere? | `request_id` |
| Ce s-a schimbat? | `before_state`, `after_state` |
| De ce rezervare tine? | `reservation_id` |
| Cu ce rezultat? | outcome (SUCCESS sau REFUSED), reason |

## Exemplu: istoricul unui bilet anulat

| Ordine | Actiune | Actor | Inainte | Dupa |
| --- | --- | --- | --- | --- |
| 1 | `RESERVATION_CREATED` | Utilizator | - | `HELD`, 1 loc |
| 2 | `RESERVATION_CONFIRMED` | Utilizator | `HELD` | `CONFIRMED` |
| 3 | `TICKET_ISSUED` | Utilizator | - | `VALID`, locul 7 |
| 4 | `TICKET_CANCELLED` | Utilizator | `VALID` | `CANCELLED` |
| 5 | `RESERVATION_CANCELLED` | Utilizator | `CONFIRMED` | `CANCELLED` |

Ruta `GET /admin/tickets/{ticketId}/history` intoarce aceasta lista, starea recompusa din ea si campul `matches`, care arata daca jurnalul si tabelul coincid.

Cererile refuzate de o regula (409) se noteaza cu rezultatul `REFUSED` si cu motivul lor. Ele se scriu separat, dupa anularea tranzactiei, altfel ar disparea odata cu ea.

Limite cunoscute: triggerul opreste modificarea jurnalului din aplicatie, dar un administrator al bazei de date il poate dezactiva. Daca serverul pica exact dupa un refuz, acel refuz poate lipsi din jurnal; schimbarile reusite nu pot lipsi.
