# Cerinte

## Actori

Aplicatia are cinci actori: vizitatorul, trei roluri autentificate si un proces automat.

| Actor | Ce poate face | Ce nu poate face |
| --- | --- | --- |
| Vizitator (neautentificat) | Vede evenimentele publicate si locurile libere; isi face cont | Sa rezerve |
| Utilizator (`USER`) | Rezerva, confirma si anuleaza; isi vede rezervarile si biletele proprii | Sa vada sau sa modifice datele altui utilizator; sa creeze evenimente |
| Organizator (`ORGANIZER`) | Tot ce poate un utilizator; creeaza, publica, modifica si anuleaza evenimentele proprii; vede biletele lor | Sa modifice evenimentele altui organizator; sa citeasca jurnalul de audit |
| Administrator (`ADMIN`) | Tot ce poate un organizator, pentru orice eveniment; schimba roluri; citeste auditul si istoricul oricarui bilet | Sa modifice sau sa stearga jurnalul de audit |
| Sistem (proces automat) | Expira rezervarile neconfirmate la timp | Orice altceva |

Un cont nou primeste mereu rolul `USER`. Doar administratorul poate schimba un rol. Primul administrator este creat de scriptul de date initiale (seed).

## Cazuri de utilizare

![Cazurile de utilizare](./img/cazuri-de-utilizare.png)

Cazurile colorate tin de pachetele CON si AUD. Rolurile se mostenesc: organizatorul are si cazurile utilizatorului, iar administratorul pe toate cele umane.

### UC3: Rezerva temporar locuri

1. Utilizatorul alege un eveniment publicat si cere intre 1 si 6 locuri.
2. Sistemul blocheaza evenimentul, expira rezervarile depasite si cauta locuri libere.
3. Sistemul creeaza rezervarea `HELD`, ii atribuie locurile si scrie auditul.
4. Utilizatorul vede termenul pana la care poate confirma si recomandarea sa confirme cu cel putin 15 secunde inainte de final.

Exceptii: locuri insuficiente, rezervare activa deja existenta, limita de 6 locuri pe utilizator depasita, eveniment anulat sau inceput. In toate cazurile raspunsul este 409 si nu se rezerva nimic.

### UC4: Confirma rezervarea

1. Utilizatorul apasa Confirma inainte de termen.
2. Sistemul blocheaza evenimentul si verifica din nou starea si termenul.
3. Rezervarea devine `CONFIRMED` si se emite cate un bilet pentru fiecare loc.

Exceptii: termen depasit (409 `HOLD_EXPIRED`). O confirmare repetata intoarce aceleasi bilete.

### UC5: Anuleaza rezervare sau bilet

1. Utilizatorul anuleaza o rezervare intreaga sau un singur bilet. Pentru bilete, cu cel putin 24 de ore inainte de eveniment; altfel primeste 409.
2. Sistemul schimba starea si elibereaza locurile in aceeasi tranzactie.

### UC12: Reconstruieste un bilet

1. Administratorul cere istoricul unui bilet.
2. Sistemul citeste din jurnal toate schimbarile rezervarii si ale biletului, in ordine.
3. Sistemul recompune starea finala doar din jurnal si o compara cu cea din tabel.

### UC13: Expira rezervarile

1. Procesul automat cauta periodic rezervarile `HELD` cu termenul depasit.
2. Pentru fiecare eveniment afectat, blocheaza evenimentul, trece rezervarile in `EXPIRED` si elibereaza locurile.

### Criterii de acceptare

| Flux | Este gata cand |
| --- | --- |
| Rezervare si confirmare (UC3, UC4) | Utilizatorul vede timerul, confirma la timp si gaseste biletele in cont; dupa termen primeste un mesaj clar, iar locurile redevin libere |
| Anulare (UC5) | Biletul anulat cu peste 24 de ore inainte apare ca anulat si locul poate fi rezervat de altcineva; mai tarziu, anularea este refuzata cu explicatie |
| Publicare eveniment (UC7, UC8) | Organizatorul creeaza, publica si modifica doar evenimentele lui; un utilizator obisnuit primeste 403 |
| Reconstructia unui bilet (UC12) | Administratorul vede toate schimbarile in ordine, cu autor si ora, iar starea refacuta din jurnal este cea din tabel |

## Reguli de business

![Starile unei rezervari](./img/stari-rezervare.png)

`EXPIRED` si `CANCELLED` sunt stari finale. Regulile R1, R3, R6, R7 si R13 sunt invariantele critice din fisa temei.

| ID | Regula | Unde este impusa |
| --- | --- | --- |
| R1 | Un loc are cel mult un bilet valabil. | Baza de date: index unic partial |
| R2 | Se rezerva doar la evenimente publicate si neincepute, intre 1 si 6 locuri. | Serviciu; cantitatea si in baza de date |
| R3 | Rezervarea primeste toate locurile cerute sau niciunul. | Tranzactie |
| R4 | Un utilizator are cel mult o rezervare `HELD` pe eveniment. | Baza de date: index unic partial |
| R5 | Rezervarea expira dupa `HOLD_TTL_SECONDS` (implicit 900, adica 15 minute; in teste 5), dar nu mai tarziu de inceperea evenimentului. | Serviciu |
| R6 | Confirmarea este valida doar din `HELD` si inainte de termen. Termenul se compara cu ceasul bazei de date, citit dupa obtinerea blocarii. | Serviciu, in tranzactie |
| R7 | O rezervare fie se confirma, fie expira, niciodata ambele. | Blocare pe eveniment |
| R8 | Confirmarea repetata intoarce aceleasi bilete si nu emite altele. | Serviciu |
| R9 | Biletele se pot anula cu cel putin 24 de ore inainte de eveniment; o rezervare neconfirmata se poate anula oricand. Anularea elibereaza locul. Dupa ultimul bilet anulat, rezervarea devine `CANCELLED`. | Serviciu, in tranzactie |
| R10 | Anularea unui eveniment anuleaza rezervarile active si biletele valabile ale acestuia. | Tranzactie |
| R11 | Dupa publicare, capacitatea poate doar sa creasca; data si locatia nu se mai schimba. | Serviciu |
| R12 | Rezervarea sau biletul altui utilizator raspunde cu 404; o operatie nepermisa rolului raspunde cu 403. | Middleware si serviciu |
| R13 | Orice schimbare critica scrie auditul in aceeasi tranzactie. Daca auditul esueaza, schimbarea se anuleaza. | Tranzactie |
| R14 | Un utilizator are cel mult 6 locuri la acelasi eveniment, adunate din toate rezervarile lui. Locurile anulate sau expirate nu se numara. | Serviciu, in tranzactie, dupa blocarea evenimentului |
| R15 | Dupa confirmare se trimite un singur email cu biletele, in cel mult 3 incercari. Daca emailul esueaza, biletele raman valabile. | Serviciu, dupa COMMIT; unicitatea in baza de date |
