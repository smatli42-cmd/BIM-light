# Akceptační listy k návrhům po kontrolách (30. 12. 2026)

K seznamu [návrhů](navrhy-po-kontrolach-2026-12-30.md); čísla A a B jsou z něj. **Nic se nedělá, dokud uživatel neřekne ano.**
Co odmítne, se z balíčku jen vyřadí. Ověřeno v kódu `2a6d21e68`: žádný bod program ještě neumí.

## Společná pravidla

- **Před začátkem** sloučit schválené náhledy. `kresba-stavby` má dnes střet v kótě celé stěny (`commands/dimension/whole-wall.ts`):
  odstup celkové kóty nechat z `main` (`totalStep`) a kolem něj ponechat `spaced` z náhledu; zlaté snímky přegenerovat.
- Každý bod je samostatný commit s testem. Názvy testů začínají „návrhy 12-30 / A5: …“.
- **Formát dat se nemění u žádného bodu.** A11, A12 a A17 přidávají jen novou hodnotu do existujícího seznamu (sloupec, zdroj řádku, značka).
  Kdyby test formátu přesto hlásil změnu, `SCHEMA_VERSION` +1 a převod v tomtéž commitu; čísla si balíčky berou po sobě.
- Výchozí kresbu mění jen A4 a A16, výchozí obsah nových výkazů B1. Všechno ostatní nechá zlaté snímky beze změny.
- Každý balíček má vlastní soubor scénáře AI a vlastní stránky nápovědy. `docs/STAV.md` nepíše nikdo.

## Rozdělení

| Balíček | Body | Smí měnit | Velikost |
| --- | --- | --- | --- |
| 1 Kreslení a ovládání | A5–A10, A19, B3, B4, výběr z B2 | `apps/web`: `interaction/`, `keys/`, `help/`, `ui/kit/typed-number`, `ui/layout/tool-defs`, nastavení nástrojů | velký, asi 900 řádků, 4 dávky |
| 2 Výkresy a tisk | A1–A4 | `core`: `sheet/`, `commands/sheet/`, `schedule/source-sheets`; `apps/web`: `ui/pdf-export/`, `ui/content/`, panel výkresu | střední, asi 500 řádků, 2 dávky |
| 3 Výkazy, IFC, kontrola | A11–A14, B1 | `core`: `schedule/` bez `source-sheets`, `roof-edge/`, `parapet/`, `check/`; `packages/ifc`; `apps/web`: `ui/schedule/`, `ui/content-list/new-schedule` | střední, asi 600 řádků, 3 dávky |
| 4 Dům, krov, panely | A15–A18, A20, B2, B5, B6 | `core`: nový příkaz celého domu, `commands/room/`, `commands/group/`, `roof-frame/`, `electro/`, `sun/`, `standards/`, `commands/wall-type/`; `apps/web`: panely desky, spotřebiče, schodiště, `ui/standards/`, `ui/layout/command-row-defs` | velký, asi 900 řádků, 4 dávky |

Společný zůstává jen registr příkazů (`commands/all.ts`) a test nástrojů AI. Přidává se tam po řádku, střet se řeší ponecháním obojího.
Je-li sessions méně, pořadí podle užitku je 3, 1, 2, 4.

---

## Balíček 1 – kreslení a ovládání

**A5 Krátká a obří stěna.** Ovládání: nástroj Stěna, délka a Enter. AI: `wall.create`, `wall.chain` beze změny; hlášku dává program.

1. Délka `4` a Enter: stěna 4 mm vznikne, hláška „Stěna je dlouhá 4 mm. Míry jsou v milimetrech.“ s tlačítkem *Změnit na 4 000*.
2. Tlačítko: délka 4 000, směr stejný, jeden krok Zpět vrátí stav před stěnou.
3. `3,5` nabídne 3 500; `49` hlášku dá, `50` ne.
4. `10000001` se odmítne („příliš velké číslo“) a rozkreslená řada zůstane.
5. Stěna 40 mm nakreslená klikem na dva úchyty hlášku nedostane; platí jen pro napsané číslo.

**A6 Klik mimo stěnu.** Okno, dveře, otvor.

1. Prázdný výkres, klik: „Klikni na stěnu, okno patří do stěny.“ Model beze změny.
2. Klik 5 px vedle líce stěny okno vloží jako dnes.
3. Dveře a otvor mají stejnou hlášku se svým názvem. Tři kliky po sobě ukážou jednu hlášku, ne tři.

**A7 Kóty.** AI už umí: `dimension.wholeWall`, `dimension.openings`.

1. Nabídka Kóta má navíc *Celá stěna*. Zvolí nástroj Kóta s volbou „Celou stěnu“; dosavadních devět položek zůstane.
2. Další klik na nástroj Kóta bez nabídky použije naposledy zvolený způsob, jako dnes.
3. Vybraná dvě okna 900 a 1 500 v jedné stěně, tlačítko *Okótovat otvory*: dvě kóty v jedné řadě, 900 a 1 500.
4. Okna ve dvou stěnách: u každé stěny vlastní řada. Výsledek je shodný s příkazem pro AI, jeden krok Zpět.

**A8 Délka zábradlí.** Nástroj Zábradlí › Volně.

1. Klik, směr doprava, `2500`, Enter: úsek 2 500 mm. Pak dolů `1200`: druhý úsek 1 200 mm.
2. Enter bez čísla zábradlí dokončí jako dnes. Backspace maže nejdřív číslici, pak bod.
3. Tab přepne na úhel jako u stěny. AI: `railing.create` beze změny.

**A9 Výpočet v poli.** Všechna číselná pole panelů a okna s mírami. AI posílá číslo, nic se pro ni nemění.

1. `1200+300` zapíše 1 500; `3000/4` 750; `2*(600+18)` 1 236; `2,5*1000` 2 500.
2. `4600-300-300` zapíše 4 000. Samotné `-300` zůstane záporné číslo.
3. `10/0`, `5+` a `abc` se odmítnou, původní hodnota zůstane.
4. Meze platí pro výsledek: `60+60` v poli sklonu do 90° se odmítne.

**A10 Hledání v nápovědě.**

1. „kreslit stěnu“ najde První kroky; „stěny kreslení“ najde totéž.
2. „stena“ bez háčků najde stejné stránky jako „stěna“.
3. Stránka se slovem v názvu je před stránkou se slovem v textu; celá fráze před rozházenými slovy.
4. Hledání, které dnes něco najde, najde dál aspoň totéž. „xyzq“ nenajde nic.

**B3 Stav podle pohledu.** Volba *Stav nových prvků* zůstane, přibude v ní *podle pohledu* (výchozí).

1. Fáze *stávající stav*: nová stěna je stávající a je vidět. *Bourací práce*, *plánovaný*, *nový*, *srovnávací* i pohled bez fáze: nová.
2. Stejně okno, místnost, skříň, zásuvka i schodiště.
3. Ruční volba *bourání* v pohledu bez fáze platí do přepnutí pohledu; pak je zase *podle pohledu*.
4. Řez založený z půdorysu ve fázi *bourací práce* má stejnou fázi. Z půdorysu bez fáze ji nemá. Dosavadní řezy se nemění.
5. AI: `status` v příkazu platí vždy; bez něj *nový* jako dnes. `section.create` dostane nepovinnou fázi, kterou dnes umí `section.update`.

**B4 Ctrl+Z při kreslení.** Podle standardu kreslení 2.12, kde přibude věta.

1. Řetězová čára, šest bodů, Ctrl+Z: pět bodů, projekt beze změny. Totéž šrafa, deska, řez, zábradlí, volná křivka.
2. Šestkrát Ctrl+Z: rozkreslené zmizí, nástroj zůstane, projekt se nezměnil. Sedmé vrátí poslední krok projektu.
3. Na výkresu a v Editoru 2D stejně jako v půdorysu i řezu.
4. Stěny dál vracejí poslední úsek. Ctrl+Y v rozkresleném tvaru nedělá nic a nic neztratí.
5. Rozepsané číslo: Ctrl+Z ho smaže, bod nechá.

**A19 Vybrat vše.** Ovládání: Ctrl+A. AI vybírá podle podlaží už dnes.

1. 5.NP se schodištěm z 4.NP v půdorysu: ve výběru není ani schodiště, ani jeho zábradlí. Delete 4.NP nezmění.
2. Klik na totéž schodiště ho vybere jako dnes. Prvky 5.NP jsou ve výběru všechny.

**Výběr z B2.** Dva půdorysy, *Vybrat vše* v jednom: značky řezů a pohledů ve výběru nejsou a stavový řádek to řekne. Dům s jedním
podlažím je bere jako dnes. Klik nebo Shift+klik na značku funguje vždy.

---

## Balíček 2 – výkresy a tisk

**A1 Založit výkres z exportu.** AI: `sheet.create` a `sheet.place` už jsou; tlačítko je pustí jako jeden krok.

1. Projekt bez výkresu, půdorys 1.NP v 1:100, dům 10 × 8 m: vznikne list A3 na šířku s půdorysem, export ho má rovnou zaškrtnutý.
2. Dům 60 × 20 m v 1:100: formát podle „Nejmenší, kam se vejde“, kresba celá v rámečku.
3. Otevřený řez: tlačítko zní „s tímto řezem“. Otevřené 3D: „s tímto 3D pohledem“.
4. Jeden krok Zpět výkres odebere. Existuje-li výkres, tlačítko v okně není.

**A2 Kopie výkresu a přesun kresby.** Ovládání: *⋯* u výkresu › *Duplikovat*; u kresby *Přesunout na výkres…*. AI: nové `sheet.duplicate`,
`sheet.transferDrawing`.

1. D.1.1.01 se dvěma kresbami: kopie dostane další volné číslo ve složce, název „… (kopie)“, stejný formát, razítko, polohy, ořez i titulky.
2. Texty a 2D kresba na výkresu se zkopírují. Kresby ukazují na tytéž pohledy, model se nezmění.
3. Přesun kresby z 01 na 02: bod 120; 80 mm zůstane 120; 80, titulek a ořez také. Z 01 zmizí.
4. Přesun na menší list, kde kresba přečnívá: provede se a program upozorní.
5. Rozdělený výkaz (díl 1 a 2) při kopii výkresu zůstane s vlastní návazností. Zpět je vždy jeden krok.

**A3 Seznam výkresů.** AI: sloupce v `schedule.update`.

1. Nové sloupce *Datum* a *Změna*. Výkres s datem 15. 1. 2027 a změnou B je ukáže stejně jako razítko.
2. Prázdné datum výkresu bere údaj projektu, stejně jako razítko.
3. Dosavadní seznam i nově založený mají výchozí sloupce beze změny; CSV má totéž co výkres.

**A4 Stavba v razítku.** AI: `project.setInfo` a dotaz na razítko beze změny.

1. Název projektu „Dvořák 2027“, Název stavby „Novostavba RD“: obě razítka CZ ukážou „Novostavba RD“, PDF také.
2. Název stavby prázdný: „Dvořák 2027“ jako dnes. Vlastní razítko uživatele se nezmění.
3. Všechny ukázky bez vyplněného názvu stavby mají snímek beze změny.

---

## Balíček 3 – výkazy, IFC a kontrola

**B1 Bourané ve výkazech.** Ovládání: *Stav* v nastavení výkazu. AI: `schedule.create` bez filtru = stejná předvolba, hodnota jde zadat.

1. Zkušební rekonstrukce, nový výpis místností: 47,81 m². Dosavadní výpis: 71,02 m² a pod názvem „včetně bouraných“.
2. Nový projekt i nově založený výkaz: *stávající* a *nový* zaškrtnuto. Platí pro všechny výkazy, které stav mají.
3. Dosavadní výkaz bez bouraných prvků: žádná poznámka, tabulka shodná na bod.
4. Výkaz jen s *bourání*: jen bourané, bez poznámky.
5. Soubory z vydání 1 a 2: všechna čísla výkazů stejná. Projekt ze starší šablony si nechá filtr šablony.
6. Rozdíl poznámka × rozměr: tabulka na výkresu se nesmí posunout, poznámka patří do řádku názvu.

**A11 Plocha krytiny.** Sloupec v *Roviny střech*, výchozí vypnutý u dosavadních i nových.

1. Ukázka Široký vikýř: rovina 118,99, krytina 107,46 m². Shoda s krytinou ve 3D do 0,01.
2. Střecha bez vikýře a oken: obě čísla stejná. Střešní okno odečítají obě (70,00 → 66,50 m²).
3. Střecha vikýře má vlastní řádek a krytina se nepočítá dvakrát.

**A12 Oplechování atiky.** Nový druh řádku v *Klempířské prvky*.

1. Ukázka Atika 12 × 8 m: oplechování 40,00 m, po stěnách 12 + 8 + 12 + 8.
2. Stěna bez oplechování řádek nemá. Oblouková stěna, kde oplechování nejde, také ne.
3. Změna délky stěny 12 → 13 m: součet 42,00 m. Šikmá střecha má řádky jako dnes.
4. Plocha plechu ani rozvinutá šířka se zatím nepočítají.

**A13 Rozešlé rohy.** Panel Kontrola a dotaz `model.check`.

1. Dvě stěny zapsané jako napojené, konce 500 mm od sebe: „Stěny jsou napojené, ale nedotýkají se (500 mm)“; klik obě vybere.
2. Mezera do 1 mm se nehlásí. Tupé napojení na líc a křížení se nehlásí.
3. Bourané, dilatace, zakázané napojení a čelo vikýře mlčí. Všechny ukázky bez nového nálezu.
4. Kontrola nic neopravuje. Posun stěny o 10 mm a zpět roh spojí a nález zmizí.

**A14 IFC.** Soubor › Exportovat IFC; AI stejný export.

1. Ukázka Odvodnění: dvě vpusti jako `IfcWasteTerminal` druhu ROOFDRAIN, na svém místě a výšce, ve správném podlaží.
2. Adresa stavby v `IfcBuilding`, stavebník jako vlastnost projektu. Prázdná pole se nezapíšou.
3. Objemy a počty ostatních prvků beze změny. Kontrola schématu IFC4 projde, druhý export je shodný.
4. Adresa a stavebník jsou jen tam, kde je uživatel vyplnil; okno exportu napíše, že v souboru budou.

---

## Balíček 4 – dům, krov a panely

**B2 Celý dům.** Ovládání: *Přesunout ▾* a *Otočit ▾* › *Celý dům*. AI: nový příkaz `building.transform` (posun, úhel, střed).

1. Dům 10 × 8 m, dvě podlaží, otočení o 15° kolem 0; 0: roh 10 000; 0 je v 9 659; 2 588 v obou podlažích.
2. Řez z 5 000; −1 000 do 5 000; 9 000 začíná v 5 088; 328 a protíná stejné zdi. Otočí se jednou.
3. Kóty mají stejná čísla. Výkazy, objemy a plochy se nezmění. Pohledy kolem domu se otočí s ním.
4. Terén, pozemky, sítě a natočení projektu zůstanou na místě; program to po provedení napíše.
5. Skryté prvky a jiné sady se otočí také (stropní svítidlo skryté ve Studii). Zamčená kóta ani skupina nebrání.
6. Jeden krok Zpět vrátí přesně původní model. 15° a −15° dá původní míry do 0,01 mm.

**A15 Přečíslovat místnosti.** Ovládání: vybraná místnost nebo podlaží › *Přečíslovat…*. AI: nové `room.renumber`.

1. 1.NP s čísly 1.01, 1.05, 1.07: po přečíslování 1.01, 1.02, 1.03, po řádcích zleva shora.
2. Jen vybrané podlaží; 2.NP zůstane. Začátek jde zadat (`1.10` → 1.10, 1.11, 1.12).
3. Bouraná a nová místnost na stejném místě nedostanou stejné číslo. Číslo se neopakuje.
4. Výpis, popisky a výkres místnosti ukážou nové číslo. Jeden krok Zpět.

**A16 Kleština ve vikýři.** Průvodce krovem, přepočet krovu.

1. Sklon 40°, vikýř 4 000, kleštiny ve výšce 3 080: žádná kleština nekončí v otvoru; vynechá se celý pár.
2. Kleština, která vede pod vikýřem mezi dvěma celými krokvemi, zůstane. Krov bez vikýře má stejné trámy jako dřív.
3. Ručně zamčená nebo upravená kleština zůstane a kontrola na ni upozorní.
4. Dosavadní soubor se otevřením nezmění, až přepočtem; hláška řekne, kolik párů ubylo. Kusovník sedí s 3D.

**A17 Přepínač č. 7.** Knihovna elektro. AI: `electro.create` s novým typem.

1. Značka podle ČSN EN 60617, vlastní řádek legendy za č. 6, výpis počítá kusy.
2. Dva č. 6 a jeden č. 7 v chodbě: legenda má dva řádky, počty 2 a 1. Dosavadní legendy se nemění.
3. Tvar značky ověřit na dvou zdrojích a ukázat uživateli snímek.

**A20 Zábradlí ve skupině.** Ovládání: Ctrl+G. AI: `group.create` zábradlí přijme.

1. Balkon 2,6 × 1,5 m s volným zábradlím a stěnami: skupina vznikne, kopie na 3.–5.NP má zábradlí v každém patře ve správné výšce.
2. Změna zábradlí v jednom patře se projeví ve všech, výkaz počítá čtyři kusy. Zpět je jeden krok.
3. Zábradlí na schodišti jde dál jen se schodištěm. Rušení skupiny zábradlí nechá.

**A18 Panely.** AI tyto míry už umí.

1. Nová deska: horní hrana ručně 200, pak prázdné pole: „podle funkce“ (podlaha 0, strop podle podlaží). Platí i po změně typu.
2. Trouba: nika š 560–568, v 585–595, hl 550 jde zadat; opačné meze (570–560) se odmítnou.
3. Výstupní čára: *podle normy*, *od levého*, *od pravého*, *od osy* a míra; „od pravého 300“ dá totéž co příkaz pro AI.
4. Vrstva 99 999 mm se odmítne („nejvýš 10 000“), 10 000 projde. Dosavadní soubor s větší hodnotou se otevře beze změny.

**B5 Šablona.** Okno *Převzít nastavení*. AI: `project.templateStatus` tuhle volbu už vrací, okno se s ní srovná.

1. Šablona změní izolaci 160 → 200, projekt typ neměnil: předvoleno *přepsat*, okno píše „změní 14 prvků“.
2. Typ změněný v projektu nebo na obou stranách: předvoleno *zůstane*.
3. Jiná šablona než ta, ze které projekt vznikl, nebo jiný projekt: vše jako dnes.
4. Nic se nestane bez potvrzení. Po něm jeden krok Zpět vrátí všechno.

**B6 Slunce.** AI: směr slunce 3D pohledu stejný jako v okně.

1. Praha (y 742 000, x 1 043 000), 21. 6., 13:00, dům bez natočení: azimut od skutečného severu 177,9°, v síti 185,7°.
2. Ostrava (y 470 000, x 1 102 000), stejný čas: 185,9° → 190,7°. Výška slunce se nemění.
3. Ručně zadaný azimut a projekt bez polohy: beze změny.
4. Severka, situace, terén a `TrueNorth` v IFC: beze změny. Změní se jen snímky 3D se sluncem podle data; vypsat které.
5. V `docs/STAV-teren.md` bod 6 doplnit výjimku pro slunce (až po souhlasu uživatele).
