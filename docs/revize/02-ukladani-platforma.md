# 02 – Ukládání, verze v prohlížeči, platforma

Rozsah: `packages/core/src/persistence/` (15 souborů) a `apps/sandbox/src/platform/` (9 souborů).
Jednotlivé migrace prvků jsou v části 03, automatické ukládání v sandboxu v části 04.

Pojmy: **IndexedDB** = databáze v prohlížeči, kam se ukládají průběžné verze projektu. **Ukazatel (head)** =
záznam, která verze je poslední dobrá. **Kvóta** = místo, které prohlížeč webu povolí.

Co se nehlásí, protože je to známé: dvě rozhraní platformy (STAV-ukladani, Rozhodl Code 1), dvě záložky se
stejným projektem (STAV-ukladani, Otevřené), ruční verze se nemažou (Rozhodl Code 11).

## Nálezy

**02-1 | packages/core/src/persistence/project-file.ts:25–33 | A | střední | jisté**
Kontrola tvaru po načtení (`shapeProblem`) ověří jen údaje projektu, že pět částí jsou objekty a že existuje
pohled. Chybějící nebo poškozené `display`, `materials`, `openings`, `relations`, `dimensions` a dalších asi
35 částí projde; projekt se „úspěšně“ otevře a spadne až při kreslení nebo prvním příkazu. Záložní cesta
`loadLatest` (starší verze při poškozené poslední) se v tom případě nepoužije, protože poškození nepozná.
Návrh: ověřit, že každá část `Model` existuje a je objekt (seznam klíčů vzít z nového prázdného projektu),
u prvků aspoň `id`, `category` a existující `storeyId`.

**02-2 | packages/core/src/persistence/project-file.ts:13–15 (+ project-archive.ts:100–101) | A | střední | podezření**
`JSON.stringify` zapíše `NaN` a `Infinity` jako `null`. Když výpočet v příkazu vyrobí nečíslo (dělení nulou
u nulové délky apod.), model v paměti funguje dál, ale uložený soubor má v souřadnicích `null` a po otevření
se rozbije. Ověření po zápisu porovnává jen text s textem, obsah nekontroluje.
Návrh: před zápisem projít model a nečísla odmítnout s hláškou (nebo po zápisu zkusit `parseProject` a porovnat);
stejnou kontrolu dát do editoru po každém příkazu v testech.

**02-3 | packages/core/src/persistence/project-archive.ts:81 (+ project-io.ts:65, 87) | A | střední | jisté**
Klíč projektu v prohlížeči je `project.id`. Kopie souboru na disku („Dům A.bim“ → „Dům B.bim“, běžný způsob
založení varianty) má stejné id, takže oba soubory sdílejí jednu řadu verzí, jeden ukazatel, jednu nabídku obnovy
po pádu a jeden zapamatovaný odkaz na soubor. Rozpracovaná práce z A se po otevření B přestane nabízet k obnově
a 20 průběžných verzí si oba soubory přepisují navzájem. Vyplývá z Rozhodl Code 3 ve STAV-ukladani (k potvrzení).
Návrh: při otevření souboru, jehož id už v úložišti patří jinému názvu souboru, nabídnout „je to kopie → nové id“;
nebo klíč složit z id a názvu souboru.

**02-4 | apps/sandbox/src/platform/archive-idb.ts:31–34 | C | střední | jisté**
`listVersions` načte z IndexedDB všechny verze projektu i s celým textem a text zahodí až v JavaScriptu.
Volá se při každém průběžném uložení (`prune` → `versions`, project-archive.ts:125): u projektu 2 MB s 20
průběžnými a desítkami ručních verzí to je čtení desítek až stovek MB po každé změně modelu.
Návrh: údaje o verzi (bez textu) držet ve vlastním úložišti nebo číst jen klíče přes index; text číst až při otevření verze.

**02-5 | packages/core/src/persistence/project-archive.ts:83–84 | A | střední | jisté**
Když dochází místo, `save` skončí chybou dřív, než zkusí uvolnit staré průběžné verze (úklid `prune` běží až po
úspěšném zápisu). Ruční verze se nemažou nikdy, takže úložiště časem doroste ke kvótě a od té chvíle přestane
fungovat průběžné ukládání i obnova po pádu, dokud uživatel ručně neuklidí.
Návrh: při nedostatku místa nejdřív smazat průběžné verze nad minimum (např. 3) a zápis zkusit znovu; teprve pak chyba.

**02-6 | packages/core/src/persistence/project-archive.ts:106–118 | A | nízký | jisté**
`save` slibuje výsledek `{ ok: false }`, ale chyba v `getMeta`, `putMeta` nebo `prune` (po zapsání verze) vyletí
jako výjimka. Při chybě v `prune` je navíc verze uložená a ukazatel přepnutý, a přesto volající dostane selhání.
Návrh: zabalit zbytek funkce do `try`; chybu úklidu jen zalogovat a vrátit `ok: true`.

**02-7 | apps/sandbox/src/platform/archive-idb.ts:20–25 (+ files-browser.ts:109–111, core project-archive.ts:65) | B | nízký | jisté**
Základ 35a žádá u každého čtení z IndexedDB verzi a kontrolu tvaru. Záznamy projektů a odkazy na soubory se čtou
přetypováním bez kontroly; jeden záznam bez `updatedAt` shodí řazení v `projects()` a tím nabídku obnovy
i Poslední projekty. (Texty verzí kontrolu mají přes `parseProject`.)
Návrh: funkce `parseMeta` (jako `StoredSpec.parse`), vadný záznam přeskočit a zalogovat.

**02-8 | apps/sandbox/src/platform/idb.ts:26–39 | A | nízký | podezření**
Spojení s databází se otevře jednou a drží napořád. Když ho prohlížeč zavře (uvolnění paměti, smazání dat webu,
budoucí povýšení verze databáze z jiné záložky), všechny další zápisy selžou až do obnovení stránky – průběžné
ukládání přestane fungovat. Chybí `db.onclose` a `db.onversionchange`.
Návrh: v obou událostech zahodit uložené spojení (`opening = null`), při `versionchange` spojení zavřít.

**02-9 | apps/sandbox/src/platform/idb.ts:60–74 (+ archive-idb.ts:46–50) | A | nízký | jisté**
`deleteByIndex` nemá `onabort`, při přerušené transakci se slib nikdy nedokončí. `removeProject` jsou tři
samostatné transakce: selže-li druhá, zůstane projekt v seznamu bez jediné verze („není žádná čitelná verze“).
Návrh: doplnit `onabort`; mazat nejdřív záznam projektu, potom verze (sirotčí verze nevadí), nebo jednou transakcí.

**02-10 | apps/sandbox/src/platform/safe-start.ts:24–37 | A | nízký | podezření**
Počítadlo nedokončených startů je společné pro všechny záložky. Když prohlížeč po spuštění obnoví tři záložky
BIM-light naráz (nebo uživatel třikrát rychle zmáčkne F5), třetí napočítá „dva nedokončené starty“ a spustí se
v bezpečném režimu, i když nic nespadlo. Návrh: ke značce ukládat čas a počítat jen starty starší než pár
sekund, nebo značku vést pro každou záložku zvlášť (`sessionStorage`).

**02-11 | packages/core/src/persistence/project-archive.ts:125 | A | nízký | jisté**
Původní text souboru před migrací (druh `original`) se uklízí stejně jako průběžné verze – po 19 dalších
změnách zmizí. Odpovídá sekci 17a („původní verze zůstane jako jedna z N“), ale když uživatel mezitím soubor
přepíše (Uložit), nezbude nikde podoba před migrací a chybu migrace už nejde napravit.
Návrh (na pokyn uživatele): poslední `original` každého projektu z úklidu vyjmout.

**02-12 | apps/sandbox/src/platform/stored.ts:112 | D | nízký | jisté**
Projekty se od nastavení rozhraní odlišují předponou `bim-light.project` bez oddělovače. Budoucí klíč nastavení
jako `bim-light.projectPanel` by Obnovit rozhraní nikdy nesmazalo. Návrh: porovnávat `bim-light.project.`
(s tečkou) nebo přesný název.

## Bez nálezů

`persistence/migrate.ts` (chybějící krok, novější verze i výjimka v kroku končí srozumitelnou chybou),
`migrations.ts` (řada 1–72 je souvislá, hlídají ji testy načtení starších verzí), `project-io.ts`,
`platform.ts`, `project-files.ts`, `archive.ts`, `memory-*.ts` (testovací náhrady), `stored.ts` (kromě 02-12),
`files-browser.ts`, `browser.ts`, `project-platform.ts`. Přímý přístup k `localStorage` / `indexedDB` mimo
`platform/` v sandboxu ani v jádru není.
