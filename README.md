# Adventná dedinka 2026

Ilustrovaný adventný kalendár s 24 okienkami. Každá splnená výzva rozsvieti jeden predmet nočnej dedinky. Na mobile vedie cesta uličkou, trhom a popri potoku. Stránka používa HTML, CSS, JavaScript a lokálne ilustrácie.

## Spustenie na počítači

V koreňovom priečinku repozitára spusti `python -m http.server 8000 --bind 127.0.0.1 --protocol HTTP/1.1` a otvor `http://127.0.0.1:8000/`. Na načítanie kresieb a výziev je potrebný HTTP server.

Overenie pravidiel spustíš príkazom `node --test tests/calendar.test.mjs` v Node.js 22.7 alebo novšom. Node.js slúži iba na testy.

## Pravidlá a ukladanie

- Dátum sa riadi časovým pásmom `Europe/Bratislava`. Okienko sa sprístupní v pridelený decembrový deň a zostáva dostupné aj po Vianociach.
- Otvorenie a splnenie sa ukladajú zvlášť. Neskoré otvorenie zanechá tmavý rámik aj po rozsvietení. Označenie splnenia môžeš zmeniť.
- Prvé okienko je od 1. decembra predvolene otvorené a splnené. Pri aktualizácii uloženého kalendára sa stav 1. decembra jednorazovo upraví a prípadná známka neskorého otvorenia zmizne. Pri ostatných okienkach sa hviezdička rozsvieti až po ručnom označení výzvy.
- Po splnení všetkých 24 výziev sa od 24. decembra 2026 zobrazí jednorazová vianočná oslava.
- Každý prehliadač a jeho profil má vlastný kalendár pre danú adresu stránky. Kľúč `adventna-dedinka-2026` v `localStorage` uchováva verziu údajov, náhodný seed, rozloženie a priradené ID, čas otvorenia, neskoré otvorenia, splnenie, zvuk a stav oslavy. Vymazaním údajov stránky sa vymaže aj postup.

## Úprava výziev

Celý dočasný obsah je v súbore `challenges.json`. Objekt `fixed` obsahuje záznamy pre dni `1` a `24`. Pole `pool` musí obsahovať aspoň 23 platných záznamov. Kalendár z neho vyberie 22 rôznych výziev.

| Pole | Obsah |
|---|---|
| `id` | Jedinečné trvalé ID z malých písmen bez diakritiky, číslic a pomlčiek. |
| `category` | Interný názov kategórie. |
| `title`, `challenge` | Slovenský názov a text výzvy. |
| `extra.type`, `extra.text` | Doplnkový text označený ako `fact`, `quote` alebo `reflection`. |
| `extra.attribution`, `extra.source` | Voliteľné meno autora alebo zdroj ako obyčajný text. |

Pri úprave textu ponechaj pôvodné ID, aby sa zmeny zobrazili aj v rozbehnutých kalendároch. Novej výzve priraď nové ID. Ak pôvodný záznam zmažeš alebo poškodíš, už pridelené okienko zobrazí náhradnú správu a zachová uložené otvorenie aj splnenie. Pridanie položiek ovplyvní výber v nových kalendároch.

## Štruktúra

- `index.html`, `styles.css`, `app.js` tvoria rozhranie, ovládanie a zvukové efekty.
- `calendar.js` obsahuje pravidlá dátumov, náhodný výber a čítanie uloženého stavu.
- `challenges.json` obsahuje texty výziev. V `assets/` sú nočné scenérie vo formáte WebP a v `assets/objects/` 24 samostatných ilustrácií predmetov.
- `tests/calendar.test.mjs` overuje dátumy, priradenia, postup aj podmienky oslavy.

## Nasadenie na GitHub Pages

1. Commitni súbory vrátane `.nojekyll` do vetvy `main` a odošli ju príkazom `git push origin main`.
2. Na GitHube otvor **Settings → Pages** v repozitári `MatejSkultety/matejskultety.github.io`.
3. V časti **Build and deployment** nastav **Source** na **Deploy from a branch**, vyber vetvu **main** a priečinok **/(root)** a klikni na **Save**.
4. Po úspešnom nasadení otvor [Adventnú dedinku](https://matejskultety.github.io/).

Stránka sa zverejní priamo zo súborov v repozitári bez zostavovania. [Dokumentácia GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
