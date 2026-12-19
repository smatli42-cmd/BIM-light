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
- **Řez (Revit Levels):** čára úrovně se chytá u praporku vlevo – tažení mění úroveň po 10 mm
  (`storey.update elevation`), dvojklik přejmenuje (`ui/section/section-storey-level.ts`).
- Testy: `storey-insert.test.ts`, `section/storey-levels.test.ts`, AI scénář `scenario-storeys.test.ts`,
  e2e `podlazi.spec.ts` (upravené `vyska`, `lista`, `ukazky`, `nahled-3d-rozsah` kvůli 1.PP v domě).

## Rozhodl Code (k potvrzení)

1. **Kam roste budova (Archicad):** *Vložit nad* = nové podlaží na vršku vybraného, podlaží nad se posunou
   nahoru. *Vložit pod* podlaží na ±0,000 nebo podzemní = budova roste **dolů** (1.PP, 2.PP), nic nad se
   nehne; *Vložit pod* nadzemní podlaží = nové na jeho místě, vybrané a vyšší se zvednou. Smazání je opak:
   nad ±0,000 sjedou vyšší podlaží dolů, pod ±0,000 vyjedou nižší nahoru. (Revit podlaží neposouvá, Archicad ano;
   BIM-light má podlaží naskládaná jako Archicad už od Z3.)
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
6. **Řez:** čára úrovně se chytá jen v pásu praporku vlevo (mimo budovu), aby nekolidovala s výběrem prvků;
   krok 10 mm, Alt / přichytávání zatím ne. Přejmenování dvojklikem otevře jednoduchý dotaz prohlížeče.
7. **Nabídka:** okno je v Nastavení (Návrh ▸ v liště zatím není); hlavička Podlaží v Obsahu má ⚙ místo „+“.
8. **Číselná pole (2026-12-19, připomínka „změna výšky 1.NP nic neudělá“):** hodnota se zapíše Enterem i
   opuštěním pole (Tab, klik na Hotovo) – jako Revit a Archicad; dřív jen Enter a Hotovo napsané zahodilo.
9. **Úrovně v pohledech a řezech (2026-12-19, akceptační list schválen „Schvaluji úrovně“, vzor Revit Levels,
   ČSN 01 3420):** značka na obou koncích čáry (styl `storeyLevelEnds` left / right / both, příkaz
   `style.setStoreyLevelEnds`), praporek a nad ním dva řádky – název a výška, písmo 2,5 mm (nová velikost
   `paperSizes.storeyLevelText`, ostatní výškové kóty beze změny), u ±0,000 „= 285,450 Bpv“, když je zadaná
   poloha projektu. Texty rostou od praporku ven z kresby. Vypnutá položka *Úrovně podlaží v řezu* skryje
   čáru i značky. Tažení u kterékoli značky, klik na výšku = nová úroveň v mm, dvojklik na název = název.
   Kóta terénu jde i vpravo za značky. Rozvinutí místností a 3D úrovně nekreslí.
   **Náhled místo přepínače:** kresba řezu je v jádře (`drawSection`) a volá ji vyrovnávací paměť, výkresy,
   AI i náhledy bez nastavení prohlížeče; přepínač `?flags=` by musel vést všemi cestami, a výchozí vzhled
   kresby podle pravidel funkce stejně jde do náhledu `nahledy/urovne-pohledy`.

## Otevřené

- Smazat podlaží, ke kterému vedou vršky stěn z podlaží pod ním, nejde (pravidlo Z3). Archicad by stěny
  převázal na další podlaží; navrhuji to po potvrzení uživatelem (vršek „končí na mazaném“ → stejné N míří
  na další podlaží, výška se nezmění).
- Řez: přichytávání úrovně k hranám prvků, číslo v trackeru při tažení, Tab / výběr úrovně jako prvku,
  přepnutí konců značek v okně stylu (zatím jen příkazem `style.setStoreyLevelEnds`).
- Úrovně „jen vpravo“: značka nejvyššího bodu konstrukcí zůstává vlevo; kóta terénu vytvořená dřív se po
  změně konců neposune (odsazení se počítá při vytvoření).
- Více budov: okno ukazuje podlaží budovy aktivního podlaží; přepínač budov chybí (zatím jedna budova).
