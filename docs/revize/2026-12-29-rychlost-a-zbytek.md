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

- **PDF asi 0,8 s na výkres (nízká):** polovinu bere komprese. Jiná komprese by změnila bajty souboru, takže zůstala.
- **První otevření 3D bytového domu asi 3,3 s výpočtu (nízká):** rozložené do mnoha malých kroků (tělesa stěn, sítě, stíny, hrany),
  žádný už nevyčnívá.
- **Tah konce stěny asi 0,1 s na krok (nízká):** při něm se kreslí skutečný náhled spojů, ne jen obrys jako při tahu celé stěny.

### Druhé kolo: tah stěny, 3D a prohlížeč

Tabulka výše je stav po prvním kole. Druhé kolo na stejném bytovém domě, ms (Node; tah a 3D jedním měřením před a po):

| Operace | Dřív → teď |
|---|---|
| Krok tahu stěny: přepočet modelu + půdorys | 525 + 374 → asi 40 + 45 (při zátěži počítače 60 + 70) |
| 3D poprvé: tělesa | 1 960 → asi 1 000 |
| 3D poprvé: hrany a sítě v okně | celé okno 5 200 → 3 300 |
| PDF 8 výkresů | 6 900 → 6 450 |

- **Tah:** výška stěny, místnosti a podlahy se počítají jen tam, kde se změnil jejich skutečný vstup (stěna, její spoj, strop nad
  ní, typ), ne při každé změně modelu. Náhodný tah stěn, otvorů a desek se po každém kroku i po Zpět porovnává s výpočtem od začátku
  (`testing/stress/drag.ts`): vazby na strop, střecha s vikýřem, schodiště, kopie skupin. V CI krátký běh, místně přes všechny ukázky.
- **3D:** hrany stejných skříněk se hledají jednou; hrana dlouhé stěny se nezkouší proti otvorům na jejím druhém konci. Hrany
  a tělesa všech ukázek vyšly do bitu stejně.
- **Starší chyba, opraveno:** po změně priorit materiálů zůstaly spoje stěn ve starém tvaru, dokud se některou stěnou nepohnulo
  nebo se soubor neotevřel znovu. Data v souboru byla v pořádku, špatná byla jen kresba a výměry do té doby.

**Skutečný prohlížeč** (Chromium bez okna a bez grafické karty, sestavená aplikace, bytový dům; čas do dalšího snímku, takže
nejméně 17–33 ms):

| Co uživatel dělá | ms |
|---|---|
| Pohyb myši, posun pohledu | 33 |
| Přiblížení kolečkem | 50 (nejvíc 82) |
| Podlaží poprvé / znovu | 155 / 50 |
| Klik na stěnu (panel vlastností) | 80–105 |
| Tah stěny, tah okna – krok | 33 |
| Puštění stěny | 230 |
| Tah konce stěny – krok | 120–135 |
| Psaní do pole / potvrzení hodnoty | 17 / 150 |
| 3D poprvé | 5 500 → 4 100–4 400 |
| 3D zavřené a znovu otevřené | 5 600 → 1 000–1 700, z toho výpočet 0,2 s |

Znovu otevřené 3D dřív počítalo všechno od začátku, protože paměť scény zanikla s oknem. Teď patří sezení. Cena: tělesa 3D zůstanou
v paměti i po zavření okna. Zbytek času 3D je tu kreslení bez grafické karty, na běžném počítači bude kratší (neměřeno).

## 2. Terén, základy, plochá střecha, elektro, situace

Čísla programu proti vlastnímu výpočtu z geometrie (vzorky a mřížka, ne funkce výkazu), pak posun, otočení o 90° a 23,7° a zrcadlení.

| Oblast | Co se porovnalo | Výsledek |
|---|---|---|
| Základy (8 ukázek) | objem každého základu: výkaz × 3D × IFC × podklad výkopů; dvojí počítání v rozích a v T; boky bednění proti obvodu těles; deska a štěrk pod ní | sedí |
| Plochá střecha (13 střech v ukázkách, 60 náhodných i s otvorem, tvar L, natočené) | výška povrchu, objem spádové a vyrovnávací vrstvy, kačírkový pás (ruční dělicí čáry spádu jen objem) | tvar sedí, objem opraven (níže) |
| Situace | nejmenší odstup ve 300 polohách a natočeních domu, přesah hranice, délka přípojek na pozemcích | sedí |
| Elektro (21 ukázek) | počty kusů v legendě proti prvkům modelu, nic dvakrát (přístroje v nábytku jen na dvojí počítání) | sedí |
| Terén (6 ukázek) | výška vrstevnic proti výšce v bodě | rozdíl v prudkém svahu (níže) |
| Neměnnost (24 ukázek) | výkazy, odkazy, podklad výkopů, souhrn spádu, varování odvodnění, legenda elektro | beze změny |

**Co v programu není, a nešlo to tedy kontrolovat:** výkop jako prvek, násypy a bilance zeminy (`navrh-teren-zemni-prace.md`, V1–V4)
a elektrické okruhy. Kubatury dává jen podklad pro výkopy ze základů.

### Opraveno

- **Souhrn spádu ploché střechy neodečítal otvory:** objem spádové a vyrovnávací vrstvy v panelu desky a v dotazu pro AI byl
  i se světlíkem nebo prostupem za plnou plochu (v ukázce 6,45 m³ místo 6,34), stejně tak plocha vegetace. Výkaz desek byl
  správně už předtím. Hlídá `flat-roof/p4.test.ts`.

### Zůstává

- **Řez a vrstevnice nemají v prudkém svahu stejnou výšku (nízká až střední).** Řez, dotaz na výšku a výškové kóty prokládají
  mezi čtyřmi body sítě hladkou plochu, vrstevnice a 3D dva trojúhelníky. `STAV-teren` 22 počítá s rozdílem do pár centimetrů.
  Uprostřed polí sítě v ukázce `situace-vykresy` je rozdíl obvykle 2 cm, v 95 % do 8 cm, ale u zlomu svahu až 0,78 m.
  V ostatních ukázkách je do 5 mm. Neopraveno: změnila by se čára terénu ve výkresech.
- **Ukázka `teren`:** parcely 12/1, 12/3 a 12/4 mají vymyšlenou výměru, která neodpovídá jejich obrysu (4 300 × 2 670 m² u 12/1).
  Chyba výpočtu to není, výměra je údaj z katastru.

### Návrhy pro uživatele (nic z toho není postavené)

1. Počítat výšku terénu všude na stejných trojúhelnících. Řez, vrstevnice i 3D by pak seděly přesně.
2. Upozornit u parcely, když se výměra z katastru liší od plochy obrysu víc, než dovoluje přesnost mapy.
