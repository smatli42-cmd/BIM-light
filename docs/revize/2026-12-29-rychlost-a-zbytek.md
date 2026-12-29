# Revize: rychlost velkého projektu a dosud nekontrolované oblasti (2026-12-29)

Opravy hledej podle věty v `git log`.

## 1. Rychlost na velkém projektu

Vymyšlený bytový dům z příkazů (`packages/core/src/testing/block-house.ts`): 6 podlaží, 48 bytů, 408 stěn, 288 otvorů, 198
místností, 144 předmětů, 144 kuchyňských skříněk, 504 kót, 8 výkresů, sedlová střecha. Druhá velikost má 2 podlaží,
takže jde vidět, jak čas roste, když je model třikrát větší.

Průměr dvou střídavých běhů původního a nového programu (v každém nejrychlejší pokus), ms (Node, počítač sdílený s dalšími třemi sessions, rozptyl asi ±10 %):

| Operace | Dům | Bytový dům dřív → teď | Růst při 3× větším modelu |
|---|---|---|---|
| Otevření / uložení souboru | 5 / 3 | 22 / 12 | 3 |
| Posun stěny (příkaz) | 32 | 409 → 262 | 4,4 → 3,0 |
| Tah stěny (náhled a půdorys, jeden krok myši) | 96 | 653 → 500 | 2,4 → 2,0 |
| Půdorys po posunu / přepnutí podlaží | 54 / 41 | 211 / 184 → 190 / 161 | 1,5 |
| Řez po posunu stěny | 142 | 1 251 → 732 | 4,3 → 3,0 |
| 3D po posunu stěny (celé od začátku) | 314 | 2 700 → 2 740 | 3 |
| Všechny výkazy | 153 | 1 587 → 948 | 4,7 → 3,2 |
| Kopie podlaží | 159 | 1 934 → 603 | – |
| Zpět | pod 1 | pod 1 | – |
| IFC / PDF všech výkresů | 235 / – | 1 540 / 10 430 → 1 610 / 10 050 | 3 |

### Opraveno (výsledky beze změny)

- Stěny kolem místnosti, otvory stěny a pořadí podlaží se hledaly průchodem celého domu pro každou místnost, stěnu a výšku.
  Teď se najdou jednou.
- Spodek a vršek stěny zkoušel všechny stropy domu, i ty o pět podlaží výš. Teď jen stropy ve výšce stěny.
- Hrana desky se zkoušela proti každé stěně. Teď jen proti stěnám na její čáře (24 768 → pod 3 000 dvojic při kopii malého domu).
- Řez počítal obálky všech prvků pro každou malovanou plochu znovu. Teď jednou na výkres.
- Výkaz kopíroval celou skupinu s každým řádkem.

Otisk všech ukázek před a po (model, půdorysy, řezy, výkazy, 3D, IFC; znovu po posunu stěny a kopii podlaží): 17 990 položek,
**žádný rozdíl**. V CI hlídá `testing/block-house.test.ts` počty výpočtů, ne čas.

### Zůstává

- **Tah stěny v bytovém domě trvá asi 0,5 s na krok (střední):** po každé změně se přepočítají podlahy všech podlaží, i když se
  týká jen jednoho. Roste úměrně modelu. Zrychlení by chtělo zjistit, na čem podlaha kterého podlaží závisí.
- **První otevření 3D asi 2,7 s (nízká):** většinu bere hledání hran nábytku, u každé stejné skříňky zvlášť.
- **PDF asi 1,2 s na výkres (nízká):** třetinu bere komprese souboru, zbytek kresba.
