# Bilete la evenimente

Proiect Tehnologii Web 2026-2027, tema 3, pachetele CON si AUD.
Echipa: Iancu Andrei, Halangau Alexandru, Holban Sebastian.

Stadiu: M1. Aplicatia porneste, creeaza baza de date si afiseaza evenimentele. Rezervarile se implementeaza la M2.

## Instalare

Ai nevoie de [Node.js](https://nodejs.org) 22 sau mai nou si de [PostgreSQL](https://www.postgresql.org/download/) 14 sau mai nou. La instalarea PostgreSQL alegi o parola: tine-o minte.

1. Copiaza `.env.example` cu numele `.env` si inlocuieste `parola` cu parola ta de PostgreSQL, in ambele adrese. Pune o parola de test la `SEED_PASSWORD`.
2. Ruleaza, pe rand, in folderul proiectului:

```
npm install
npm run db:create
npm run db:migrate
npm run db:seed
npm run dev
```

3. Deschide http://localhost:5173. Ar trebui sa vezi 6 evenimente.

Daca parola de PostgreSQL contine caractere ca `@`, `#`, `/` sau `:`, adresa nu mai este valida. Cel mai simplu este sa alegi o parola doar cu litere si cifre.

## Comenzi

| Comanda | Ce face |
| --- | --- |
| `npm run dev` | Porneste serverul (3000), interfata (5173) si simulatorul de email (4000) |
| `npm test` | Ruleaza testele. Sterge si reface baza `bilete_test`, nu si baza `bilete` |
| `npm run coverage` | Testele, cu raport de coverage in `server/coverage` |
| `npm run con:compare` | Compara variantele CON; ruleaza intai `npm test` |
| `npm run build` | Construieste interfata pentru productie |
| `npm start` | Porneste serverul. Cu `NODE_ENV=production` serveste si interfata construita |

Testul de incarcare cu k6 si testul end-to-end se adauga la M3.

In PowerShell, modul productie se porneste cu `$env:NODE_ENV="production"; npm start`, dupa `npm run build`.

`npm install` afiseaza cateva avertismente de severitate moderata, venite din dependentele Sequelize si umzug. Nu rula `npm audit fix --force`: ar instala o versiune veche de Sequelize.

## Conturi de test

`admin@bilete.test`, `organizator1@bilete.test`, `organizator2@bilete.test` si `user1@bilete.test` pana la `user200@bilete.test`. Parola este cea din `SEED_PASSWORD`. Autentificarea se adauga la M2.

## Structura

| Folder | Continut |
| --- | --- |
| `server` | API Express, modele Sequelize, migrari, teste |
| `client` | Interfata React |
| `mail-simulator` | Serviciul extern simulat |
| `scripts` | Masuratorile pentru pachetul CON |
| `docs` | Cerinte, arhitectura, teste, capacitate, pachete, utilizarea AI |
