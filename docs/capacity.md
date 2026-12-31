# Profil de sarcina si capacitate

Aplicatia trebuie sa duca 200 de rezervari intr-o sesiune demonstrativa si cel putin 20 de cereri simultane pe locuri insuficiente. Ambele valori vin din fisa temei; restul sunt propuse de noi.

| Scenariu | Ce ruleaza | Rezultat asteptat |
| --- | --- | --- |
| S1 Sesiune normala | 200 de rezervari de la 200 de utilizatori, pe 5 evenimente a cate 100 de locuri, in 10 minute, cu termenul de expirare redus la 2 minute | Toate rezervarile reusesc; nicio eroare 5xx |
| S2 Capacitate insuficienta | 20, apoi 50 de cereri simultane de cate un loc, la un eveniment cu 10 locuri | Exact 10 raspunsuri 201; restul 409 `INSUFFICIENT_CAPACITY` |
| S3 Expirare in masa | 40 de rezervari cu termen de 5 secunde, neconfirmate | Toate devin `EXPIRED`, iar locurile pot fi rezervate din nou |
| S4 Citire | 50 de utilizatori simultani pe lista si pe detaliile evenimentelor, in timpul S2 | Citirile nu sunt blocate de rezervari |

## Volume estimate pentru S1

Cu 2 locuri in medie pe rezervare, din care 140 confirmate, 40 expirate si 20 anulate inainte de confirmare:

| Date | Randuri | Calcul |
| --- | --- | --- |
| Locuri ocupate | 400 din 500 | 200 × 2 |
| Bilete | 280 | 140 × 2 |
| Audit | 680 | 200 creari + 140 confirmari + 280 bilete + 40 expirari + 20 anulari |

## Tinte propuse

- Rezervare si confirmare: p95 sub 300 ms.
- Liste si detalii: p95 sub 200 ms.
- Zero erori 5xx si zero incalcari ale invariantelor dupa fiecare scenariu.

Pentru estimarea capacitatii (M3), scenariul S2 se repeta cu 5, 10, 20, 50 si 100 de cereri simultane. Capacitatea este ultimul nivel la care p95 ramane sub 300 ms. La fiecare nivel se raporteaza throughput, p50, p95, rata erorilor, procesorul si memoria, impreuna cu descrierea calculatorului. Blocajul probabil este coada de la blocarea evenimentului.
