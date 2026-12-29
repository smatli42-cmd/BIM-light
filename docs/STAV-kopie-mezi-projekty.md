# Stav – kopie prvků mezi projekty (schránka s plnými daty)

Zadání koordinátora 2026-12-08 (schváleno uživatelem): přenést prvky z jednoho projektu do druhého – hlavní
příklad schodiště ze zkušebního projektu do skutečného. Hotovo 2026-12-08. K vyzkoušení `?ukazka=kopie-mezi-projekty`,
nápověda Začínáme › Kopie mezi projekty, most k AI `clipboard_saveFile` / `clipboard_pasteFile`.
Uložený tvar projektu ani `SCHEMA_VERSION` se nezměnily.

## Jak to dělá praxe (průzkum)

- **Revit:** Ctrl+C v jednom projektu, Ctrl+V (nebo *Paste Aligned*) ve druhém. Rodiny a typy, které cíl nemá,
  se zkopírují; typ stejného jména, který v cíli už je, se **vezme z cíle** a obsah ze zdroje se zahodí
  (Revit na to upozorní). Hromadný přenos typů a nastavení je zvlášť: *Transfer Project Standards* s volbou
  *Overwrite* / *New Only*. Prvky s hostitelem (okno) jdou jen s hostitelem.
  Zdroje: [Autodesk – Copying and overwriting types](https://forums.autodesk.com/t5/revit-api/copying-and-overwriting-types-between-projects/m-p/4830249),
  [Revit API – DuplicateTypeAction](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-API-MainReference/files/html/2fa855ba-6a1a-b0af-8079-10415ff7e2d3.htm),
  [Transfer Project Standards](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-CC21A1E8-4B33-4109-B382-59A667B87469.htm).
- **Archicad:** kopie mezi soubory přes schránku nebo modul (`.mod`, *Uložit výběr jako modul*, *Vložit modul*).
  Atribut (materiál, skladba, šrafa, hladina) stejného jména se použije z cíle; **liší-li se obsah**, vznikne
  nový s příponou „(2)“. Úklid a přenos atributů dělá *Attribute Manager* (Append / Overwrite by Index / by Name).
  Zdroje: [Graphisoft – Attribute Manager](https://help.graphisoft.com/AC/30/INT/Topics/025_Attributes/025_Attributes-80.html),
  [Graphisoft – Copy/paste attributes](https://helpcenter.graphisoft.com/?p=25589),
  [Komunita – duplicitní atributy „(1)“](https://community.graphisoft.com/t5/Project-data-BIM/Where-do-duplicate-attributes-1-come-from/m-p/572654).

## Co je teď

- **Balíček výběru** (`core/src/clipboard/`): JSON `bim-light-vyber` se `SCHEMA_VERSION` – prvky výběru, prvky
  na nich závislé (okna ve stěně, zábradlí na schodišti, povrchy místnosti), celé skupiny, podlaží a budovy,
  vztahy napojení a **všechno, na co odkazují**: typy, skladby, materiály, šrafy, hladiny, sady pravidel.
  Co přibalit, nehledá ruční seznam: kontrola celistvosti hlásí chybějící cíle odkazů a balíček je doplňuje,
  dokud není celý (registr druhů `rules/` + `integrity/`). Starší balíček se při vložení převede migracemi
  projektu.
- **Příkaz `clipboard.paste`** (jedno Zpět) a dotazy `clipboard.pack` (zabalí výběr), `clipboard.inspect`
  (co balíček obsahuje a co se stane s typy). Vložení: nové id všem prvkům, definice podle pravidel níže,
  na podlaží aktivního pohledu s přepočtem výšek stejnou cestou jako dnešní vložení na jiné podlaží
  (`selection.copy` se `storeyId`), poloha podle kurzoru (`point`) nebo posunu (`vector`).
- **Aplikace:** Ctrl+C / Ctrl+V funguje i mezi dvěma kartami prohlížeče (sdílená schránka v úložišti
  prohlížeče). *Soubor ▸ Uložit výběr do souboru…* (`.bimmod`) a *Vložit ze souboru…*. Náhled při vkládání
  z jiného projektu ukazuje obrys stěn a obdélník výběru.
- **Most k AI:** `clipboard_saveFile` (výběr do `.bimmod`) a `clipboard_pasteFile` (vložení, umí `dryRun`,
  vrací rozdíl a co se stalo s typy); uvnitř volají `clipboard.pack` / `clipboard.inspect` / `clipboard.paste`
  z registru, které má k dispozici i AI v aplikaci.
- Vyřešen otevřený bod ze `STAV-schranka-koty.md` „Schránka drží jen id originálů“: po smazání originálů
  se vkládá z balíčku.

## Rozhodl Code

- **Typ stejného jména s jiným obsahem → kopie „Název (2)“** (Archicad), ne převzetí typu z cíle (Revit):
  vložený prvek vypadá stejně jako ve zdroji a nic se tiše nezmění. Stejný obsah (bez ohledu na id) nebo stejný
  původ z knihovny (`source`) se stejným obsahem → použije se cílový záznam. Druhé vložení „(2)“ znovu použije.
- Stejný původ z knihovny, ale upravený obsah → také kopie „(2)“ (obsah rozhoduje, ne původ).
- Hladiny se párují podle jména a druhu; typy čar jsou vestavěná knihovna (nekopírují se); šrafy se přibalí
  podle odkazů v datech; vazba materiálu na výškovou úroveň se převede podle jména úrovně.
- Nová definice si nechá čitelné id knihovny (`mat-roof-tiles`), pokud je v cíli volné; GlobalId vždy nové.
- Hostovaný prvek bez hostitele se odmítne se zprávou („Okno se do jiného projektu kopíruje jen se stěnou –
  vyber i stěnu.“). Kóty a popisky bez svých prvků se vynechají (Revit/Archicad je také nevloží).
- Vršek stěny vázaný na nekopírovanou desku → pevná výška stejné hodnoty; nepovinné vazby (např. na
  nekopírovaný prvek) se zahodí; povinné → odmítnutí se zprávou, co přibrat.
- Skupina se kopíruje celá jako nová instance téhož typu skupiny (jako ve stejném projektu).
- Ve stejném projektu, kde originály ještě existují, jde Ctrl+V dál starou cestou (`selection.copy`), jinak
  z balíčku. Přípona souboru `.bimmod` (obdoba modulu Archicadu).
- Mezi prohlížeči a jinými programy se systémová schránka nepoužívá (jen karty téhož prohlížeče a soubor).
- **Výběr přes víc podlaží (2026-12-30, k potvrzení):** nejnižší podlaží výběru jde na cílové, vyšší na podlaží nad ním
  (Revit *Paste Aligned* u modelu přes víc úrovní). Dřív se dům vložil naskládaný do jednoho podlaží. Chybí-li v cíli
  podlaží, vložení se odmítne a řekne které. Totéž u kopie v projektu; je-li cílové podlaží mezi podlažími výběru,
  zůstane každý prvek na svém.
- **Označení oken a dveří (2026-12-30, k potvrzení):** vložené okno si nechá O05, je-li v cíli volné, jinak dostane nejmenší volné číslo.
  Místnosti a nábytek se dál číslují podle cíle.

## Otevřené

- Volba „použít typ z cíle“ (Revit) a hromadný přenos standardů (Transfer Project Standards / Attribute
  Manager) – samostatná funkce, jen na pokyn uživatele.
- *Paste Aligned to Selected Levels* (vložení na víc podlaží najednou) – zatím jen aktivní podlaží.
- Náhled při vkládání z balíčku ukazuje jen obrysy stěn a rámeček, ne celou kresbu.
