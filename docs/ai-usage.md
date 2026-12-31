# Utilizarea AI

## Instrument

Claude (Anthropic), folosit in conversatie, cu rularea codului si a testelor.

## Ce a facut AI-ul la M1

- Prima versiune a documentatiei, a schemei bazei de date si a contractului API.
- Prototipul si masuratorile pentru variantele CON.
- Scheletul aplicatiei: server, interfata, simulator de email si teste.

## Ce a hotarat echipa

Decizii luate de Iancu Andrei, cu motivul lor:

| Decizie | Motiv |
| --- | --- |
| Rezervarea tine 15 minute | Un termen cunoscut, ca la biletele CFR |
| Cel mult 6 locuri de om la un eveniment | Ajunge pentru un grup, fara sa blocheze sala |
| Anulare cu cel putin 24 de ore inainte | De completat |
| Rolul de organizator il da doar administratorul | Cea mai sigura varianta |
| Filtrarea jurnalului pe eveniment | Administratorul trebuie sa poata urmari ce s-a intamplat la un eveniment |

## Caz tehnic: Iancu Andrei

De scris de Andrei, cu cuvintele lui. Punctele de atins, din ce s-a intamplat la limita de 6 locuri:

- Cerinta: un utilizator nu trebuie sa poata bloca sala.
- Interventia AI: a propus maximum 6 locuri pe rezervare.
- Problema: dupa confirmare, acelasi om putea rezerva din nou 6 locuri, fara limita.
- Remediere: limita numara toate locurile utilizatorului la acel eveniment (regula R14).
- Verificare: numaratoarea a fost incercata in baza de date; testul T18 se scrie la M2.

## Caz tehnic: Halangau Alexandru

De completat.

## Caz tehnic: Holban Sebastian

De completat.
