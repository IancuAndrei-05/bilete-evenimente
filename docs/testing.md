# Plan de teste

Fiecare regula din [requirements.md](requirements.md) are cel putin un test automat. Testele de integrare ruleaza pe un PostgreSQL real, deoarece blocarile si indecsii unici nu pot fi verificati cu o baza simulata.

Instrumente: Vitest si Supertest pentru backend, React Testing Library pentru interfata, Playwright pentru testul end-to-end si k6 pentru incarcare. Pragurile din specificatia generala sunt cel putin 70% statement coverage si 60% branch coverage pe backend. Migrarile si configurarile se exclud, iar excluderile se documenteaza.

| ID | Test | Reguli | Nivel | Etapa |
| --- | --- | --- | --- | --- |
| T1 | Flux complet: rezervare, confirmare, bilete vizibile | R2, R3 | Integrare | M2 |
| T2 | 20 de cereri simultane la 10 locuri: 10 reusite, 10 refuzate | R1, R3 | Concurenta | M2 |
| T3 | Confirmare si expirare in acelasi moment, repetat de 300 de ori: castiga exact una | R6, R7 | Concurenta | M2 |
| T4 | Confirmarea asteapta blocarea pana dupa termen: este refuzata | R6 | Concurenta | M2 |
| T5 | Doua confirmari simultane ale aceleiasi rezervari: aceleasi bilete | R8 | Concurenta | M2 |
| T6 | A doua rezervare activa la acelasi eveniment: 409 | R4 | Integrare | M2 |
| T7 | Rezervarea expirata elibereaza locurile; termenul nu trece de inceperea evenimentului | R5 | Integrare | M2 |
| T8 | Permisiuni: fiecare rol pe fiecare ruta protejata | R12 | Integrare | M2 |
| T9 | Intrari invalide: 0 sau 7 locuri, text in loc de numar, email gresit, campuri in plus | R2 | Integrare | M2 |
| T10 | Eroare provocata la scrierea auditului: schimbarea nu se salveaza | R13 | Integrare | M2 |
| T11 | Anulare de bilet cu 25 de ore inainte: reusita, locul poate fi rezervat din nou; cu 23 de ore inainte: refuzata. Rezervarea neconfirmata se anuleaza in ambele cazuri | R9 | Integrare | M3 |
| T12 | Anularea evenimentului in timp ce se fac rezervari: nu ramane nicio rezervare activa | R10 | Concurenta | M3 |
| T13 | Capacitatea creste dupa publicare, dar nu poate scadea | R11 | Integrare | M3 |
| T14 | Istoricul unui bilet emis, apoi anulat, reconstruit doar din audit, este identic cu tabelul | R13 | Integrare | M3 |
| T15 | UPDATE si DELETE pe `audit_log` sunt refuzate | R13 | Baza de date | M2 |
| T16 | Interfata: rezervare, numaratoare inversa, recomandarea de a confirma cu 15 secunde inainte, confirmare, mesaj la expirare | R5, R6 | Interfata | M3 |
| T17 | Scenariile S1-S4 cu raport p95 | R1, R7 | Incarcare | M3 |
| T18 | Dupa 6 bilete confirmate, a doua rezervare la acelasi eveniment este refuzata; la alt eveniment este acceptata; dupa 2 bilete anulate se pot lua din nou 2 | R14 | Integrare | M2 |
| T19 | Reguli fara baza de date: termenul de 15 minute, limita de 6 locuri, pragul de 24 de ore, tranzitiile de stare | R5, R7, R9, R14 | Unitate | M2 |
| T20 | O cerere refuzata apare in jurnal cu rezultatul REFUSED si motivul ei | R13 | Integrare | M2 |
| T21 | In browser: autentificare, rezervare, confirmare si biletul vizibil in cont | R2, R3 | End-to-end | M3 |
| T22 | Simulatorul de email raspunde cu eroare sau prea tarziu: biletele raman valabile, iar dupa 3 incercari emailul este marcat FAILED | R15 | Integrare | M2 |
| T23 | Acelasi email retrimis cu aceeasi cheie ajunge o singura data | R15 | Integrare | M2 |

Dupa fiecare test de concurenta sau de incarcare se verifica direct in baza de date: niciun loc cu doua bilete valabile, niciun bilet valabil la o rezervare neconfirmata, numarul de locuri ocupate egal cu suma rezervarilor active si a biletelor valabile.
