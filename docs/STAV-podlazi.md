# Správa podlaží – stav (připomínka uživatele 2026-12-01)

Připomínka: „zjistil jsem, že v programu není základní možnost, jak vytvořit podlaží“. Dřív byl jen panel
dole v Obsahu ▸ Projekt (+ Nové podlaží nad nejvyšší, úroveň, výška, Otevřít, Smazat). Screenshot z Arditu
nebyl, rozhraní je podle Archicadu (Nastavení podlaží) a Revitu (Levels). Scéna `?ukazka=podlazi`,
1.PP i v ukázkovém domě `?ukazka=dum`, nápověda `docs/napoveda/zaciname/podlazi.md`.

## Hotovo (2026-12-01)

- **Jádro:** `storey.insert` (nad / pod vybrané, výška, název), `storey.duplicate` (s prvky nebo prázdné),
  `storey.update` přejmenuje i pracovní okno, `storey.delete` posune zbytek budovy a přečísluje.
  Pravidla v `model/storey-stack.ts` (posun, převázání vršků) a `model/storey-names.ts` (číslování).
  Dotazy `storey.list` (číslo, název, automatický název, úroveň, výška, Bpv, počet prvků, pracovní okno)
  a `section.storeyLevels` (čáry úrovní v řezu). Bez migrace (číslování podle tvaru názvu).
- **Okno Nastavení podlaží** (`ui/storeys/`): tabulka odshora (Č., Název, Úroveň, Výška, Bpv), výběr řádku,
  Vložit nad / Vložit pod / Duplikovat / Smazat / Otevřít / Hotovo. Otevření: Nastavení ▸ Nastavení podlaží…,
  ⚙ u nadpisu Podlaží v Obsahu, pravý klik na podlaží v Obsahu. V Obsahu dvojklik podlaží přejmenuje.
  Starý panel dole v Projektu (`StoreysPanel.tsx`) je zrušený.
- **Řez (Revit Levels, 2026-12-19):** modré pomocné značky jen na obrazovce (`interaction/section/select/storey-level.ts`,
  `render/storey-level.ts`); tažení názvu mění úroveň po 10 mm (`storey.update elevation`), šipka posune konec
  (`section.setStoreyLevelExtent`), klik na výšku ji přepíše, dvojklik na název přejmenuje.
- Testy: `storey-insert.test.ts`, `section/storey-levels.test.ts`, AI scénář `scenario-storeys.test.ts`,
  e2e `podlazi.spec.ts` (upravené `vyska`, `lista`, `ukazky`, `nahled-3d-rozsah` kvůli 1.PP v domě).

## Rozhodl Code (k potvrzení)

1. **Kam roste budova (Archicad):** *Vložit nad* = nové podlaží na vršku vybraného, podlaží nad se posunou
   nahoru. *Vložit pod* podlaží na ±0,000 nebo podzemní = budova roste **dolů** (1.PP, 2.PP), nic nad se
   nehne; *Vložit pod* nadzemní podlaží = nové na jeho místě, vybrané a vyšší se zvednou. Smazání je opak:
   nad ±0,000 sjedou vyšší podlaží dolů, pod ±0,000 vyjedou nižší nahoru. (Revit podlaží neposouvá, Archicad ano;
   BIM-light má podlaží naskládaná jako Archicad už od Z3.)
   Změna výšky nebo úrovně podzemního podlaží drží jeho strop: ±0,000 stojí, hne se podlaha a podlaží pod ní
   (zkušební stavby 6-1, 2026-12-29).
2. **Vršky „podlaží + N“** (stěny, místnosti): po vložení míří dál na stejné podlaží; prvek, jehož vršek končí
   přesně v místě vložení, vede k novému podlaží (výška se nezmění, jako Archicad *Home + N*). Prvek, který
   místem vložení prochází, se prodlouží o výšku nového podlaží.
3. **Číslování:** podzemní je podlaží, jehož střed leží pod ±0,000; nadzemní 1.NP, 2.NP… odspodu, podzemní
   1.PP, 2.PP… od ±0,000 dolů. Přečíslují se jen názvy ve tvaru „číslo.NP / číslo.PP“ (po vložení, smazání a
   změně úrovně či výšky); ruční název (Podkroví) zůstane. Rozlišení podle tvaru názvu = bez migrace dat; kdo
   ručně napíše „5.NP“, tomu se také přečísluje. Sloupec Č. v okně: 1, 2… / −1, −2… (Archicad čísluje od 0,
   pro české názvy je to matoucí).
4. **Duplikovat** vloží kopii nad vybrané podlaží (Revit Duplicate / Archicad kopie podlaží) a zkopíruje
   stěny s otvory, desky, střechy, trámy, místnosti, elektro a kóty službou přesunu a kopie K1 (jako kopie
   skupiny na podlaží). Skupiny se kopírují jako samostatné prvky; 2D kresba a popisky podlaží se nekopírují.
   Vršky kopií mají stejné N jako originál (kopie novým podlažím neprochází).
5. **Smazání** zůstává jen pro prázdné podlaží (pravidlo Z3); nově se počítají i střechy, trámy, místnosti
   a elektro (dřív jen stěny a desky – podlaží s trámem šlo smazat a trám zůstal bez podlaží).
6. **Řez:** úroveň se chytá jen za značku na konci čáry (mimo budovu), aby nekolidovala s výběrem prvků;
   krok 10 mm, Alt / přichytávání zatím ne. Přejmenování dvojklikem otevře jednoduchý dotaz prohlížeče.
7. **Nabídka:** okno je v Nastavení (Návrh ▸ v liště zatím není); hlavička Podlaží v Obsahu má ⚙ místo „+“.
8. **Číselná pole (2026-12-19, připomínka „změna výšky 1.NP nic neudělá“):** hodnota se zapíše Enterem i
   opuštěním pole (Tab, klik na Hotovo) – jako Revit a Archicad; dřív jen Enter a Hotovo napsané zahodilo.
9. **Úrovně v pohledech a řezech (2026-12-19, pokyn uživatele „pouze informativní značky, modré, na výkresu
   nebudou“, vzor Revit Levels):** úroveň podlaží je pomocná značka okna řezu / pohledu, ne kresba: do
   `drawSection` (výkresy, PDF, AI, náhledy) nejde, zlaté snímky ji nemají. Modrá (barva pomocných čar),
   čárkovaná čára přes kresbu, výchozí konce 6 mm papíru za kresbou na obou stranách; na každém konci šipka
   hrotem na konci čáry, odkazová čára šikmo ven a vodorovně pod textem, nad ní název a výška.
   Konce se ukládají u pohledu (`section.storeyLevelExtents`, `SCHEMA_VERSION` 133), `null` vrátí výchozí.
   **Bez Bpv:** hlavička úrovně v Revitu ukazuje jednu výšku (od základního bodu projektu); nadmořská výška
   je v okně Nastavení podlaží. **Písmo** pevné na obrazovce (12 px jako úchopy a ostatní pomocné značky),
   ne 2,5 mm papíru jako hlavička v Revitu – značka se netiskne, tak má být čitelná při každém přiblížení.
   Značka nejvyššího bodu konstrukcí a kóta terénu zůstávají ve výkresu beze změny. Vypnutá položka
   *Úrovně podlaží v řezu* skryje značky. **Náhled místo přepínače:** mění se formát dat (konce u pohledu)
   i výchozí kresba řezu (úrovně z ní zmizí) – to přepínač neschová.
10. **Přejmenování podlaží a okna (2026-12-22, fronta 01-14, vzor Revit „přejmenovat odpovídající pohledy“):**
    s podlažím se přejmenují všechna jeho okna pojmenovaná po něm („1.NP – …“), i uložená; ostatní názvy zůstanou.
- **Přečíslovat místnosti** (návrhy 30. 12., A15; `room.renumber`): řádek tvoří místnosti, které začínají nad
  polovinou nejvyšší z nich; pořadí nový stav → varianty → bourané, aby řada nového stavu neměla mezery. Číslo
  obsazené na jiném podlaží se přeskočí. Výkres místnosti nazvaný číslem se přejmenuje, vlastní název zůstane.

## Otevřené

- Smazat podlaží, ke kterému vedou vršky stěn z podlaží pod ním, nejde (pravidlo Z3). Archicad by stěny
  převázal na další podlaží; navrhuji to po potvrzení uživatelem (vršek „končí na mazaném“ → stejné N míří
  na další podlaží, výška se nezmění).
- Řez: přichytávání úrovně k hranám prvků, číslo v trackeru při tažení, Tab / výběr úrovně jako prvku.
- Úrovně: uložené konce smazaného podlaží v pohledu zůstanou (nevadí, nekreslí se) – úklid při mazání podlaží.
- Úrovně: `sectionStoreyLevels` počítá rozsah kresby vlastním `drawSection` (po změně modelu podruhé, ne při
  pohybu myši); při pomalých řezech vzít rozsah z mezipaměti kresby okna.
- Úrovně: přichytávání konce k hranám kresby a zarovnání konců všech úrovní najednou (Revit zámek konců).
- Více budov: okno ukazuje podlaží budovy aktivního podlaží; přepínač budov chybí (zatím jedna budova).
