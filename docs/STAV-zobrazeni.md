# Stav – jednotné nastavení zobrazení (NZ)

Návrh: `docs/navrh-nastaveni-zobrazeni.md` (+ `-soupis.md`, `-pruzkum.md`). Rozhodnutí uživatele 2026-12-08:
**každý styl má jednu sadu hodnot položek; podrobnost je jen předloha továrních hodnot; styl ukládá jen odchylky.**
Scény `?ukazka=nastaveni-zobrazeni` a `?ukazka=nastaveni-zobrazeni-okno`, nápověda
`docs/napoveda/anotace/nastaveni-zobrazeni.md`.

## Hotovo

### NZ6 – kóty, výškové kóty, razítka, popisky, značky řezů a elektro (schváleno uživatelem 2026-12-25, v `main`, formát 171) – scéna [`?ukazka=koty-styly`](https://smatli42-cmd.github.io/BIM-light/?ukazka=koty-styly)

Nastavení kót, písmo výkresu a textů, razítko místnosti, plné praporky a popisky terénu jsou položky kresby
(`dimension.*`, `levelDim.*`, `room.stamp`, `section.mark*`, `electro.*`, `compositionTag.*`, `tag.wall`, `text.*`). Zrušené
příkazy: `style.setDimensionSettings`, `style.setDrawingFont`, `style.setTextSettings`, `style.setLevelMarkFill`,
`style.setTerrainLabels`, `style.setRoomStamp`; dotaz `style.dimensionSettings`; parametr `dimension` u `style.create`
(teď `items`). Vše umí `display.setItems` / `display.items`. Ráčna 12 → 4. Akceptační list:

1. Bez úprav se nezmění žádný výkres (zlaté snímky beze změny, přibyl jen snímek scény).
2. Styl: Zakončení kóty šipka, Číslo kóty v metrech na 2 místa → změní se ve všech pohledech stylu; stejné hodnoty jdou
   nastavit jen v tomto pohledu a dají stejnou kresbu.
3. Kóty mají jedno nastavení na styl; okno Nastavení kót je zkratka k týmž položkám.
4. Výšková kóta: počet míst 0–3, znaménko plus vždy / nikdy, nula „±0,000“ / „0,000“.
5. Studie skryje označení okruhu u zásuvek, výška zůstane; ve druhém stylu je označení vidět.
6. Razítko: údaje a jejich pořadí ve stylu i místně; skryté razítko nemá odkaz a nejde vybrat klikem.
7. Značka řezu: konce, šipka a písmeno zvlášť, každé s velikostí.
8. „Proč“ řekne patro (velikosti na papíře projektu → styl → pohled), Obnovit výchozí hodnotu vrátí.
9. Totéž příkazem `display.setItems` (scénář `ai/scenario-display-annotations.test.ts`).

**Typy textu (TX)** navážou na položky s písmem a velikostí (`text.draft`, `dimension.text`, `levelDim.text`, `room.stamp`,
`compositionTag.text`, `electro.mark`, `electro.height`): dostanou volbu „typ textu“, která velikost a písmo nahradí; volby
`size` a `font` zůstanou jako odchylka. Všechny jdou jedním pomocníkem `style/items/paper-option.ts`.

### NZ5 – schodiště, zábradlí a krov (2026-12-23, náhled `nahledy/nz5`, čeká na schválení) – scéna `?ukazka=nz5-schodiste-krov`

Značka schodiště (`style.stairSymbol`, 7 voleb), zakryté čáry, madlo, řez schodištěm a zábradlím a značka krovu jsou
položky kresby. Příkaz `style.setStairSymbol` a dotaz `style.stairSymbol` zrušeny, vše umí `display.setItems` /
`display.items`. Ráčna 23 → 12. Akceptační list:

1. Bez úprav se nezmění žádný výkres (zlaté snímky beze změny, přibyl jen snímek scény).
2. Styl: Zlom schodiště dvojitý, Výstupní čára s kroužkem 4 mm a šipkou 6 mm → značka se změní ve všech pohledech stylu.
3. Tento pohled: Zakrytá konstrukce schodiště skrytá → zmizí jen v tomto půdorysu; jde ji i zapnout v hrubé podrobnosti.
4. Madlo zábradlí osou, nebo dvěma čarami nezávisle na podrobnosti.
5. Řez: bez hranic dílů a šrafy zůstane jen obrys schodiště; druhý řez beze změny.
6. Info box › Značka schodiště ukazuje platné hodnoty a mění styl, nebo místní úpravu, když ji pohled má.
7. Každá položka jde v pohledu zapnout i vypnout a „proč“ řekne patro.
8. Totéž příkazem `display.setItems` (scénář `ai/scenario-display-stairs.test.ts`).

### NZ4 – stěny, desky, střechy a trámy (2026-12-22, schváleno uživatelem 2026-12-22) – scéna `?ukazka=nz4-konstrukce`

Šablona vrstvených konstrukcí (`layered/`): stěna, deska a střecha mají stejných 7 položek, trám 8 vlastních;
platí v půdorysu i řezu. Konstrukční zobrazení a průchozí materiál jsou místní úprava pohledu nebo řezu (dřív
volba obrazovky). Akceptační list:

1. Bez úprav se nezmění žádný výkres (zlaté snímky beze změny, přibyl jen snímek scény).
2. Styl odvozený ze Studie: zapnu Hranice vrstev a Výplň a šrafa stěn → půdorys je má; vypnu → zmizí.
3. Řez › Konstrukční zobrazení › Jen jádro: jen nosné vrstvy stěn, desek a střechy; druhý řez a půdorys celé.
4. Jen jádro nosných: nenosná příčka s otvory zmizí v půdorysu i v řezu.
5. Průchozí materiál vypnutý: dělicí čára mezi stěnami ze stejného zdiva, jen v tomto pohledu; Zpět ji vrátí.
6. Každá položka jde v pohledu zapnout i vypnout a „proč“ řekne patro.
7. Totéž příkazem `display.setItems` (scénář `ai/scenario-display-structure.test.ts`).

### Panel Vrstvy – Sloupce (2026-12-22, schváleno uživatelem 2026-12-22) – scéna `?ukazka=panel-hladin`

Maketa A z `docs/maketa-panel-hladin.md`; nahradil dřívější strom s okem a nabídkou. Web `apps/web/src/ui/layers/`, vzhled
`styles/layers-cols.css`, pravidla v jádru `view/layer-panel.ts`; formát dat beze změny.

**Akceptační list** (e2e `panel-hladin*.spec.ts`, jádro `layer-panel.test.ts`, AI `scenario-panel-hladin.test.ts`):
1. Ikony, zámky, názvy i počty všech řádků leží ve stejných sloupcích, odsazuje se jen název (zadání).
2. Klik na ikonu nastaví stav bez nabídky, druhý klik na aktivní ikonu rodiče sjednotí podkategorie (1–3).
3. Tah přes sloupec změní 4 vrstvy jedním krokem Zpět, Esc ho zruší; Shift + klik po řádek (4, 5).
4. Všechny vrstvy mění vše i se skupinami anotací a nehýbou se; Alt + klik jen tato a zpět (6, 7).
5. Modrá tečka vrátí jednu vrstvu; děti zamčeného rodiče samy odemknout nejdou (9, 11).
6. Úzký panel schová počty a akce kombinací dá pod Další ▾ (13); hledání podtrhne shodu, Esc ho zruší (14).
7. Celý seznam jde ovládat klávesami; 3D, řez, výkres obkladu, kombinace stylu a zamčený pohled jako dřív.

**Maketa × program** (px při velikosti Střední; snímky A1–A7 vedle sebe má koordinátor):

| Prvek | Maketa | Program |
|---|---|---|
| Hlava panelu | 32 px, titul 16,5 px, křížek 30 × 30 v rámečku | shoda |
| „Vrstvy · Studie (upraveno)“, × Zrušit úpravy vpravo | 13,2 px | shoda; ve 3D, řezu a výkresu obkladu jejich název |
| Hledání | 31 px, lupa 17 px, při psaní modrý rám a × | shoda |
| Řádek Všechny vrstvy | tři ikony, zámek, text 13,2 px šedě, dvojité šipky 14 px, čára dole | shoda; stav společný všem je tmavý (PH6) |
| Řádek vrstvy | 31 px, najetí `--hover`, zaoblení 7 px | shoda (31,2 px = `--h-sm`) |
| Tři ikony | buňka 22 px, ikona 18 px, tah 1,8; aktivní tmavá, ostatní `#b3bac5` / `#4a515d` | shoda (`--layer-off`) |
| Tvar ikon | plné oko, čárkované s plnou zornicí, přeškrtnuté | stejné křivky |
| Ikona pod myší | modrý rám a podklad, bublina pod řádkem | shoda |
| Smíšený rodič | tečka 4 px pod ikonou, ikona šedá | shoda |
| Zámek | 22 px, mezera 3 px; u dětí zamčeného šedý zavřený; u Šraf není | shoda |
| Název | odsazení 6 + 14 px na úroveň, rozbalený tučně, barva stavu | shoda |
| Modrá tečka | 6 px, `#1f6fd1` / `#4a8dff` | shoda; klik chytá celou výšku řádku |
| Počet | 13,2 px vpravo, nula světlá | shoda |
| Šipka | 12 px na pravém okraji, dolů / nahoru | shoda |
| Skupiny anotací | nadpis 13,2 px tučně, čára nahoře | shoda; skupiny podle projektu (maketa měla 5) |
| Tažení | modrý pás přes sloupec, „Skrytá · 4 vrstvy“, věta dole v liště | shoda |
| Fokus klávesnice | modrý rám řádku 2 px | shoda (rám je uvnitř řádku, neořízne ho okraj) |
| Patička | Kombinace vrstev s tečkou, výběr 31 px, čtyři odkazy, čára, dvě nastavení | shoda |
| Úzký panel | bez počtů, menší odsazení, Uložit jako… a Další ▾ | shoda, hranice 25 rem |
| Posuvník | tenký, 4 px | posuvník prohlížeče (PH7) |

**Rozhodl Code (PH1–PH10, schváleno uživatelem 2026-12-22):**

- PH1. Vrácení jedné vrstvy = `null` místo stavu v `view.setLayerStates` (i 3D, řez, výkres obkladu); jde tak i přes AI.
- PH2. Když klik vrátí vrstvu na stav podle stylu, modrá tečka zmizí (dřív zůstala, i když se nic nelišilo).
- PH3. U Úprav povrchů je počet úprav přiřazených místnostem (maketa má číslo, dřív tam nebylo nic).
- PH4. Tažení bere řádky od prvního po ten pod kurzorem; za okrajem seznamu se seznam posouvá. Zámek se při tažení
  řídí prvním řádkem. Stejně Shift + klik.
- PH5. 1, 2, 3 se poznají podle místa na klávesnici (česká bez Shiftu píše + ě š); háček u písmen nevadí.
- PH6. Všechny vrstvy: má-li vše stejný stav, jeho ikona je tmavá; zámek vše zamkne, je-li vše zamčené, odemkne.
- PH7. Posuvník kreslí prohlížeč jako v ostatních panelech; vnitřek seznamu má stálou šířku, sloupce se nehnou.
- PH8. Klik na ikonu nebere klávesy výkresu; fokus dá až klik na název, najetí na kresbu (i řez, výkres obkladu a 3D) ho pustí.
- PH9. Zamčený pohled: ikony nic nemění, rozbalovat a hledat jde. Vlastní bubliny jen v seznamu, jinde systémové.
- PH10. Sytější barvy skryté vrstvy a tečky v tmavém motivu (proměnné motivu).

### NZ3 – okna a dveře řízené stylem (2026-12-17, náhled `nahledy/nz3`) – scéna `?ukazka=nz3-okna-dvere`

- Okna a dveře mají **každé svou skupinu položek** (`window.*` Okna, `door.*` Dveře); otvor bez výplně
  (`opening.above` / `below`) se ukazuje v obou. Nové položky: rám a sklo okna v půdorysu, rám dveří
  (obrys / profily), profily křídel dveří, okno / dveře v řezu (tvar obrys / profily, sklo osa / tabule),
  rozeta a zámek v pohledu; kování, parapety, zábradlí a značky pohledu zvlášť pro okna a dveře.
- **Volby:** otevírání dveří oblouk / přímka / bez a úhel 15–180° (výchozí oblouk 90°).
- Generátory (`window/plan-draw.ts`, `plan-marks.ts`, `plan-symbol.ts`, `view-marks.ts`, `section/fill-cut.ts`,
  `draw-fills.ts`, `roof-windows.ts`) se už neptají na podrobnost ani nemají pevné čáry – ráčna 38 → 30.
- „Proč“ (`element.graphics`) u dveří ukazuje jen položky dveří, u okna jen okna.
- Bez úprav stylu je kresba beze změny (zlaté snímky shodné); `SCHEMA_VERSION` +1, `DISPLAY_SCHEMA_VERSION` 16.
- Testy `window/nz3-items.test.ts`, scénář `ai/scenario-display-doors.test.ts`, nápověda `prvky/okna-dvere.md`.

### Ovládání uložených pohledů jako v Revitu (2026-12-12, zapnuto natrvalo) – scéna `?ukazka=pohledy-ovladani`

- Návrh `docs/navrh-pohledy-ovladani.md`, schválen uživatelem 2026-12-12; **rozhodnutí uživatele: jeden klik
  v seznamu pohled rovnou otevře**. Funkci uživatel schválil 2026-12-12 („ovladani pohledu OK“), přepínač
  `pohledy-ovladani` zapnut natrvalo (staré + Uložit pohled a otevírání dvojklikem jsou pryč).
- Obsah › Pohledy: **+ Nový pohled z okna** (kopie okna, hned otevřená, název k přepsání) a **Nový prázdný
  pohled…**; otevřený pohled tučně se štítkem „otevřený“; ⋯ / pravé tlačítko Otevřít · Duplikovat · Přejmenovat
  · Smazat; Delete na řádku smaže pohled (ne prvky). Okno: pruh „Uložený pohled … · úpravy se ukládají do tohoto
  pohledu“ + **← Pracovní okno**, záložka „· pracovní“, seznam v hlavičce po skupinách, ikona = Nový pohled z okna.
- Jádro: `view.save` z uloženého pohledu pojmenuje kopii „<název> (2)“; `view.list › sheets` (výkresy, na kterých
  pohled je, `view/on-sheets.ts`). Akce v `apps/web/src/session/view-actions.ts`; scénář
  `ai/scenario-views-ovladani.test.ts`, e2e `pohledy-ovladani.spec.ts`, nápověda `anotace/ulozene-pohledy.md`.

**Rozhodl Code – potvrdil uživatel 2026-12-12:**

- PO1. Smazání se ptá jen u pohledu na výkresu (zůstane tam „chybí pohled“), jinak maže hned a vrací Zpět (Revit).
- PO2. Filtr seznamu je výchozí „Všechny sady“ (Revit ukazuje všechny pohledy; nový pohled jiného stylu by
  v seznamu jinak zmizel).
- PO3. Smazaný otevřený pohled vrátí okno do pracovního okna svého podlaží (dřív do prvního pohledu projektu).
- PO4. Kopie kopie se jmenuje „Název (3)“, ne „Název (2) (2)“.
- PO5. Název kopie „<název> (2)“ dává příkaz jádra `view.save`, platí tedy i bez přepínače (AI, dřívější
  z otevřeného uloženého pohledu); dřív vznikal „Půdorys <podlaží> (n)“.
- PO6. Výčet úprav, Nastavení pohledu i zdroj „Přenést úpravy z …“ vždy otevřenému pohledu.

### Tenké čáry schodiště a zábradlí (2026-12-09, pokyn uživatele) – scéna `?ukazka=schodiste-tenke-cary`

- Pokyn: „všechny čáry schodiště a zábradlí na tenké, i nad i pod hladinou řezu“, jako výchozí nastavení programu.
- Tři nové významy čar `stairs`, `stairsAbove`, `stairsHidden` (pero 1; typ prvku / dvojčerchovaná / čárkovaná);
  nové položky `stair.lines`, `stair.supportCut`, `railing.lines`. Generátory už pero kategorie nepoužívají.
- Migrace projektu 83 → 84, balíčku zobrazení 13 → 14 (`style/migrate-v83.ts`): ručně změněné hodnoty zůstanou.

**Rozhodl Code (k potvrzení):**

- T1. Jen půdorys; řez a pohled beze změny (obrys řezu i pohledové hrany z grafiky prvku jako dosud).
- T2. Vlastní významy čar místo pera u kategorie (Revit: Object Styles má schodiště zvlášť; Archicad: pera
  u prvku) – kategorie by ztenčila i řez a pohledy; v okně jde vše vrátit na třech řádcích.
- T3. Tenký je i obrys sloupku proříznutého rovinou řezu (dřív pero řezu; v hrubé a střední je vyčerněný).
- T4. Kdo si dřív změnil význam „nad rovinou řezu“ / „zakrytá hrana“, tomu schodiště zůstane podle toho
  (nově založený ukázkový dům má schodiště tenké i ve Studii, kde jsou ostatní čáry nad řezem perem 3).

### SP4 – převzít nastavení (2026-12-09, návrh `navrh-sablony-pohledy.md` části 5, 6, 9)

- **Jedno slučování definic** (`clipboard/definitions.ts` + `def-decide.ts`, `def-rules.ts`): totéž mapování id
  jako kopie prvků mezi projekty, nově se třemi režimy (přepsat / jen nové / ponechat obě) a s názvem jako
  identitou. Nad ním `core/src/standards/`: části a jejich skupiny (`parts.ts`), balíček se závislostmi,
  přenos s kontrolou celistvosti (`transfer.ts`), `applyStandards`, `mergeIntoTemplate`, přesný náhled
  (`preview.ts` – stejná funkce jako příkaz) a otisky položek (`fingerprint.ts`, `prints.ts`).
- **Příkazy a dotazy:** `project.applyStandards` (jeden krok Zpět), `project.linkTemplate`; dotazy
  `project.standardsPreview`, `project.templateStatus`, `template.merge` (i `previewOnly`). AI scénář
  `ai/scenario-standards.test.ts`.
- **Testy vlastností** (`standards/fuzz.test.ts`): 220 náhodných převzetí a 80 uložení do šablony – projde
  kontrola celistvosti, nevybrané části jsou tytéž objekty, prvky se nemění, náhled = skutečný rozdíl, druhé
  převzetí je „Není co převzít“, Zpět vrátí tentýž model, Znovu tentýž výsledek.
- **Aplikace** (`ui/standards/`): Soubor › Převzít nastavení… a Uložit do šablony… (jeden dialog dvěma směry:
  zdroj šablona / projekt v prohlížeči / soubor, strom částí a položek se stavem, ⚠ u přepsaného typu a stylu,
  režim po částech, rychlé volby), „šablona má změny od verze N“ v nabídce Soubor i v dialogu. E2E
  `prevzit-nastaveni.spec.ts`, scéna `prevzit`, nápověda `zaciname/prevzit-nastaveni.md`.
- **Most k AI** (`mcp/src/standards-tools.ts`): `project_applyStandards` (šablona nebo soubor, `dryRun`; i
  v otevřeném programu), `project_templateStatus`, `template_update`.
- S sebou: nález SP1-1 – název stylu je v projektu jedinečný (`commands/view/style-name.ts`).

### SP3 – šablony projektu (2026-12-08, návrh `navrh-sablony-pohledy.md` části 4, 6, 9)

- **Jádro** (`core/src/template/`): šablona = projekt bez prvků ve stejném tvaru (`templateModel`, části
  podlaží / pohledy / prvky), soubor `.bimtpl` (`serializeTemplate`, `parseTemplate` přes `parseProject` –
  stejné migrace, kontrola tvaru i celistvosti; novější nebo poškozený soubor se odmítne), `TemplateStore`
  přes `Platform` (složka `sablony/`, verze +1 při přepsání, nahrání ze souboru, poškozený soubor v seznamu),
  vestavěné *BIM-light – základní* a *Ukázková – rodinný dům* z kódu, `projectFromTemplate` (nová id projektu,
  budovy a podlaží) a `project.templateRef` pro SP4 (nepovinné, bez migrace). Dotazy `template.pack`,
  `template.inspect`; AI scénář `ai/scenario-templates.test.ts`.
- **Aplikace** (`ui/templates/`): Soubor › Nový… (výchozí nahoře, náhled styly / podlaží / pohledy / typy),
  Uložit jako šablonu… (části, přepsat = nová verze, nastavit výchozí), Šablony… (výchozí, přejmenovat,
  smazat, stáhnout, nahrát). Šablony v IndexedDB (`platform/template-platform.ts`), výchozí v uloženém
  nastavení (`template-files.ts`). E2E `sablony.spec.ts`, scéna `sablona`, nápověda `zaciname/sablony-projektu.md`.
- **Most k AI:** `template_list`, `template_saveAs`, `project_newFromTemplate` (`mcp/src/template-tools.ts`).

### SP2 – uložené pohledy (2026-12-08, návrh `navrh-sablony-pohledy.md` části 3, 6, 9)

- **Data pohledu:** nepovinné `folder` (složka), `locked` (zámek „přesně podle stylu“), `local.ruleIds` (pravidla
  jen pro pohled). Bez migrace (nepovinná pole jako `hiddenElements`); celistvost hlídá `local.ruleIds` → pravidla.
- **Výčet úprav** (`view/diff.ts`, dotaz `view.diff`): vrstvy, položky, pravidla pohledu, grafika kategorií,
  podrobnost, kombinace přepisů, filtr rekonstrukce; id „část:klíč“. Úprava shodná se stylem se nepočítá.
- **Pravidla pohledu v patře 3:** po kombinaci přepisů stylu, před filtrem rekonstrukce; „proč“ = „pravidlo
  pohledu <název>: …“. Zlaté snímky beze změny (jen 88 nových řádků nových pohledů).
- **Příkazy:** `view.resetOverrides`, `view.copyOverrides`, `view.setRules`, `rule.create`,
  `style.applyViewOverrides`, `view.setLock { onConflict }`, `view.setFolder`, `view.setMany { styleId, scale,
  folder, locked, reset }`; `view.resetToStyle` vrací i fázi; `style.saveFromView` bere pravidla pohledu
  a fázi. Zamčený pohled odmítne každou místní úpravu vzhledu (`editableViewOf` v `commands/lookup.ts`).
  **Dotazy** `view.list`, `view.diff`; `view.info` vrací i `overrides`, `locked`, `folder`, `ruleIds`.
- **Obsah › Pohledy** (`ui/content-list/`, dříve `ui/content/ViewsTab.tsx`; `BulkFooter`, `ViewChanges`, `ViewRules`): složky,
  filtr sada / všechny sady, hledání, ● N / 🔒, klik vybere, dvojklik otevře, hromadné změny zaškrtnutých,
  výčet úprav s ↺ a ↥, Vrátit vše, Uložit do stylu…, Uložit jako nový styl…, zámek s otázkou, pravidla pohledu.
  Záložka okna má ● / 🔒; panel Vrstvy a sloupec „Tento pohled“ jsou u zamčeného pohledu jen ke čtení;
  „upraveno oproti stylu (N)“ v okně počítá celý výčet (vyřízen Rozhodl Code 21).
- Scéna `pohledy-upravy`, dům má tři uložené pohledy ve složkách; AI scénář `ai/scenario-views.test.ts`, e2e
  `pohledy-upravy.spec.ts`, nápověda `anotace/ulozene-pohledy.md`.

### SP1 – styly jako sady (2026-12-08, návrh `navrh-sablony-pohledy.md` části 2, 6, 9)

- **Styl = úplná sada:** nová pole `phaseFilterId` (výchozí filtr rekonstrukce), `order`, `hidden` (jen pro
  výkresy, ne v přepínači), `presetOf` (Studie / Projekt / Elektro). Migrace projektu 80 → 81; balíček zobrazení
  zůstává 13 (pole jsou nepovinná), při importu pořadí patří projektu (`remapStyle`, `renumberStyles`).
- **Fáze pohledu:** `null` = podle stylu, `"all"` (`PHASE_ALL`) = vše i proti stylu; účinná fáze `phaseFilterOf`
  (funkce grafiky, view.info › phaseFilter, lišty Fáze, 3D, Nastavení pohledu přes `phaseChoice`).
- **Příkazy:** `style.create { preset: study | project | electro | empty }` vedle `fromStyleId`, `style.duplicate`
  (vlastní kopie kombinace vrstev i přepisů, `shareCombinations`), `style.rename`, `style.delete { replaceWith,
  purgeCombinations }` (pohledy, 3D, řezy, pohledy místnosti přejdou i s úpravami), `style.setOptions`,
  `layerCombination.setStates`. **Dotaz** `style.summary`. AI scénář `ai/scenario-styles.test.ts`.
- **Okno Nastavení zobrazení:** název stylu „Projekt ▾“ v hlavičce sloupce otevře nabídku stylu (`StyleOptions.tsx`,
  `StyleManage.tsx`); ✎ u kombinace vrstev přepne panel Vrstvy do režimu „upravit kombinaci“ (`layers-edit.ts`).
  Přepínač sad a výběry stylu v pořadí stylu, bez skrytých. Scéna `styly-vlastni`, e2e `styly-sady.spec.ts`,
  nápověda `anotace/styly-sady.md`. Zlaté snímky: jen nové řádky scény.

### NZ2 – okno (2026-12-08)

- **Sloupce:** *Styly* (vedle sebe), *Tento pohled*, nově *Podrobnosti* (tovární hrubá / střední / jemná, jen ke
  čtení; `detailItemRows`, dotaz `display.items { detail }`).
- **Hlavička sloupce** (`ColumnHead.tsx`): název, předloha podrobnosti, měřítko, kombinace vrstev; ↺ skupina;
  nabídka ⋯ z `columnActions` (actions.ts) – styl: *Uložit jako nový styl…* (`style.create`), *Obnovit výchozí –
  celý styl*; pohled: *Uložit jako nový styl…* (`style.saveFromView`), *Vrátit položky k stylu*. SP1 sem přidá
  správu stylu bez změny hlavičky. Sloupec pohledu ukáže **● upraveno oproti stylu (N)**.
- **Jednoduché / Podrobné:** jednoduché = jen kreslit / skryto a volby, podrobné i pero, typ čáry, barva.
- **Detail buňky:** barva (`ColorField`), obecný formulář voleb položky z `ItemOption` (`ItemFields.tsx`),
  „proč“ i pro barvu a volby, *Obnovit ve všech stylech* (`display.resetItems { keys, allStyles: true }`).
- **Náhled** (`display-preview/preview.ts`, `PreviewPanel.tsx`): vzorek skupiny = ukázka z receptu, kreslená
  `drawView` / `drawSection` s nastavením zobrazení projektu, v každém sloupci vedle sebe, půdorys / řez.
  Dotaz pro AI `display.preview` (SVG).
- **„Proč“ v info boxu:** sekce *Položky kresby* u jednoho vybraného prvku (`DrawItemsInfo.tsx`, jádro
  `elementGraphicsData` = dotaz `element.graphics`), odkaz *Upravit ve stylu…* otevře okno na řádku ve sloupci
  stylu pohledu.
- Hledání je v řádku lišty (dřív na vlastním řádku). AI scénář `ai/scenario-display-window.test.ts`, e2e
  `nastaveni-zobrazeni-okno.spec.ts`, scéna `nastaveni-zobrazeni-okno`. Zlaté snímky: jen nové řádky scény.

### NZ1 – jádro a významy čar (2026-12-08)

- **Katalog položek kresby** (`style/items/catalog.ts`): položka = klíč `druh.název`, skupina, název, tovární
  viditelnost podle podrobnosti, význam čáry. Každý druh prvku má svůj `<druh>/draw-items.ts`.
- **Významy čar jsou data:** řez, pohled, vrstvy, nad řezem, zakryté, osa, rovina řezu, hranice. Úplná tabulka
  v projektu (`display.lineMeanings`), styl ukládá jen odchylky (`style.lineMeanings`). Konstanty `LINE_USE`
  a `ABOVE_PEN` jsou pryč (`line-type/uses.ts` smazán) – vyřízen nález U1-1.
- **Funkce grafiky zná položky:** generátor dostane `ElementGraphics { effect, item(klíč) }`; `item` vrátí pero,
  barvu a typ čáry, nebo `null` (položka je vypnutá). Hodnota prochází šesti patry: katalog → styl → pravidlo
  grafiky → pohled → přepis prvku v projektu → přepis prvku v pohledu. „Proč“ řekne patro i pro položku.
- **Úložiště:** `style.items`, `style.lineMeanings`, `view.local.items`, `effect.items` u pravidel a přepisů.
  Migrace projektu 78 → 79 (staré `parts` → `items`), balíček zobrazení 12 → 13.
- **Příkazy:** `display.setItems` (styl nebo pohled), `display.resetItems` (položky, skupina, významy čar),
  `display.setLineMeanings` (projekt nebo styl). **Dotazy:** `display.items`, `display.compare` (styly vedle sebe),
  `element.graphics` vrací `items` s důvodem. Staré `style.setParts` / `view.setParts` fungují dál (zapisují do
  `items`), zruší je NZ7.
- **Převod generátorů:** čáry nad a pod rovinou řezu, osy, zakryté hrany a čáry řezu (stěna, deska, prostup,
  střecha, trám, otvor, schodiště, zábradlí, místnost, řez) berou vzhled z položek. Kresba se nezměnila
  (zlaté snímky před převodem a po něm shodné).
- **Zlaté snímky kresby** (`tools/golden-drawings.test.mjs`, `tools/vzory/zlate-snimky/<ukázka>.json`): otisk každého
  půdorysu, řezu a pohledu všech ukázek v každém stylu. **Změněný i chybějící otisk je chyba.**
- **Ráčna ESLint** (`tools/display-ratchet.*`): v generátorech nesmí přibýt pevné pero, pevný typ čáry ani
  podmínka na podrobnost. Dnešní stav: 26 souborů, 40 míst; počet smí jen klesat.
- **Okno Nastavení zobrazení** (Zobrazení ⋯, horní lišta ⚙, panel Vrstvy): skupiny vlevo, tabulka se styly
  vedle sebe nebo „Tento pohled“, detail buňky (vidět, pero, typ čáry, proč), tečka „upraveno“, obnovit buňku,
  skupinu nebo sloupec, hledání, „jen upravené“. Celé se generuje z katalogu, zapisuje jen příkazy registru.
- Scénář AI `ai/scenario-display-items.test.ts`, e2e `apps/web/e2e/nastaveni-zobrazeni.spec.ts`, dům: Studie
  kreslí čáry nad řezem perem 3.

## Rozhodl Code (k potvrzení)

Řídil jsem se body 1–16 a částí 9 návrhu. K tomu při práci:

1. **Klíče 14 dřívějších podprvků se nepřejmenovaly** (např. `window.planHardware`); migrace jen přesouvá
   `parts` → `items`. V katalogu mají příznak `quick` (rychlé přepínače v Zobrazení ⋯).
2. **Položka bez čáry** (kóta okna, popis) má jen viditelnost; pero a typ čáry okno u ní nenabízí.
3. **Tovární významy čar = dnešní kresba:** nad řezem pero 5 čerchovaná se dvěma tečkami, zakryté pero pohledu
   čárkovaná, osa pero vrstev čerchovaná, rovina řezu pero pohledu čerchovaná, hranice pero vrstev čárkovaná.
4. **`display.setItems` má cíl styl nebo pohled.** Pravidlo a přepis prvku nesou položky ve svém efektu
   (`effect.items`, příkazy `rule.*` a `element.setGraphicOverride`); přímý cíl pravidlo / prvek až NZ7.
5. **Styl ukládá jen to, co bylo nastaveno;** `null` v příkazu (celá položka, jedna vlastnost, jedna volba) vrací
   výchozí. Hodnota nastavená shodně s tovární se sama nemaže (zůstane „upraveno“, dokud ji uživatel neobnoví).
6. **Sloupec tabulky projektu se jmenuje „Tabulka projektu“** (styl se může jmenovat „Projekt“).
7. **Podpěry schodiště (zakryté a nad řezem) jsou od střední podrobnosti z katalogu,** ne z podmínky v generátoru.
8. **Vypnutá čára výšky 1,30 m v podkroví skryje i svůj popis;** vypnutá čára úrovně podlaží v řezu nechá praporek.
9. **Řezané konstrukce zatím berou čáry z efektu prvku** (`CutItem.g`); na položky je převede NZ4.
10. **Zlaté snímky jsou přísné** (nová ukázka bez otisku = chyba), aby nešla přidat scéna mimo hlídání.
11. **Ukázkový dům:** Studie má čáry nad řezem perem 3 (tenčí než Projekt), aby byl rozdíl stylů vidět.
12. **Balíček zobrazení ze starší verze programu nepřepíše významy čar projektu** ani v režimu „nahradit“
    (balíček je nikdy nenesl; z kontroly rozdílu). Balíček z dnešní verze je přenese.
13. **`display.compare` vrací hodnoty podle id stylu** (názvy stylů se mohou opakovat), názvy jsou ve `styles`.

Etapa NZ2:

14. **Náhled kreslí existující ukázky** (tabulka skupina → ukázka v `display-preview/preview.ts`), ne zvláštní
    vzorek; test hlídá, že každá skupina má náhled ve všech zobrazeních, kde má položky.
15. **Klik na čáru v náhledu zatím položku nevybírá:** primitiva klíč položky nenesou (hlídač 3 návrhu, NZ7);
    přidat ho teď by změnilo všechny zlaté snímky.
16. **Náhled podrobnosti** kreslí první styl projektu bez jeho úprav položek a významů čar (grafika kategorií
    zůstává ze stylu).
17. **Náhled je pod tabulkou,** ne vpravo nahoře jako v nákresu: tři styly vedle sebe potřebují šířku.
18. **Výchozí je Podrobné** (jako NZ1); u Významů čar je vždy podrobné (jiné vlastnosti nemají).
19. **Obnovit řádek = ve všech stylech** jedním příkazem (`allStyles`), jeden krok Zpět.
20. **Hlavička stylu je zatím jen ke čtení** (předloha, měřítko, vrstvy); změnu předlohy, přejmenování
    a smazání dělá SP1 (`style.setOptions` aj.).
21. **„Upraveno oproti stylu (N)“ počítá jen položky kresby;** jiné místní úpravy pohledu ukáže jen nápověda
    štítku. Úplný výčet (`view.diff`) je SP2.
22. **Volby položek:** formulář je hotový, ale katalog žádnou volbu nemá – v prohlížeči ho ověří až první
    volba (NZ3).

**Návrh doplnění základů (čeká na pokyn, `rozhodnuti-bim-light.md` jsem neměnil):** základ 11 „funkce grafiky
zná položku kresby a vrací její čáru i důvod“; základ 5 „podrobnost je předloha továrních hodnot položek,
styl má jednu sadu hodnot“.

Etapa SP1 (návrh šablon a pohledů; body 1–18 návrhu platí):

23. **Kombinace „patří“ stylu, když se jmenuje jako styl a jiný styl ji nepoužívá** – jen ty se přejmenují se
    stylem a smažou s ním (tovární „Bez přepisů“ a fáze se nikdy nesmažou); kombinace přepisů použitá pohledem zůstane.
24. **„Vše“ výslovně v pohledu = `"all"`;** `null` u pohledu dřív znamenalo vše a dnes „podle stylu“ – protože
    žádný styl po migraci fázi nemá, kresba se nemění.
25. **Prázdná předloha** = vše vidět (i skupiny kót), bez přepisů a úprav, střední podrobnost, 1:50.
26. **Předlohy Studie / Projekt nad cizím projektem párují vrstvy podle názvu** (id vrstev má každý projekt jiná);
    vrstva Elektro je v nich skrytá, Řezy a pohledy viditelné.
27. **Nový a duplikovaný styl je v přepínači poslední;** pořadí se mění šipkami ◀ ▶ v nabídce stylu.
28. **Poslední viditelný styl nejde skrýt z přepínače;** zvolený skrytý styl se v přepínači ukáže, dokud je zvolen.
29. **✎ kombinace vrstev zavře okno a otevře panel Vrstvy** v režimu úpravy kombinace; Hotovo okno znovu otevře.
30. **Nabídka stylu plave nad tabulkou** (pevná poloha pod názvem), protože tabulka se posouvá a ořezávala by ji.

Etapa SP2 (uložené pohledy; body 1–18 návrhu platí):

31. **Nová pole pohledu jsou nepovinná a bez migrace** (`folder`, `locked`, `local.ruleIds`) – starší projekt
    je čte jako „bez složky, odemčeno, bez pravidel“; souběžné MS1 tak nekoliduje v číslech migrací.
32. **Pravidla pohledu jsou za kombinací stylu a před filtrem rekonstrukce** (fáze má přednost dál, jak bylo
    rozhodnuto 2026-11-26).
33. **Přepisy prvků v pohledu a skryté prvky nepatří do výčtu úprav** ani pod zámek (vztah k prvku, ne ke
    stylu; návrh 3.4 to říká pro skrytí).
34. **Filtr rekonstrukce je úprava oproti stylu** (když se liší od výchozí fáze stylu); „Vrátit vše“ ho vrací
    na „podle stylu“.
35. **Uložit do stylu zapisuje vrstvy a pravidla do kombinace vrstev / přepisů stylu**; sdílí-li ji jiný styl,
    změní se i on (stejně jako ✎ v okně SP1). Pravidla pohledu jdou na začátek kombinace (zachovají přednost).
36. **Zamknutí zahodí i úpravy shodné se stylem,** aby zamčený pohled sledoval styl přesně i po jeho změně.
    Zamknout jde jen uložený pohled.
37. **Klik v seznamu pohled vybere, dvojklik otevře** (dřív klik otevřel; návrh 3.2 = pohledová mapa Archicadu).
38. **Složka se přiřazuje polem** (Nastavení pohledu › Složka, hromadně v liště), ne přetažením – přetažení
    doplní NZ8 / výkresy, data jsou stejná.
39. **Nové pravidlo v okně je jednoduché „vrstva → barva čar“** (`rule.create` s kategoriemi vrstvy); úplný
    editor pravidel je NZ8. AI umí `rule.create` s libovolnými podmínkami a efektem.
40. **Hromadné změny jsou jeden příkaz `view.setMany`** (jeden krok Zpět); hromadné zamknutí s úpravami se
    zeptá a použije `reset`.

Etapa SP3 (šablony; body 9–12, 17 návrhu platí):

41. **Prvek = vše, co není definice** (`rules/parts.ts`) + napojení stěn a rozvinuté pohledy místností; pohledy
    v šabloně bez skrytých prvků a přepisů prvků. Automatické pohledy 1–4 se v novém projektu obnoví samy.
42. **Bez části „podlaží“ zůstane podlaží nejblíž ±0,000**, bez „pohledů“ jeden pohled na podlaží (pracovní
    okno); „včetně prvků“ ponechá všechna podlaží (prvky by jinak visely ve vzduchu).
43. **Nový projekt ze šablony: nová id projektu, budovy a podlaží** (IFC instance stavby); typy, styly,
    materiály a pohledy si id nechají jako v Revitu – SP4 podle nich páruje převzetí.
44. **`templateRef { id, name, version }` je nepovinné pole projektu bez migrace**; zapíše ho Nový ze šablony.
45. **Úprava šablony = Nový z ní + Uložit jako šablonu › přepsat** (dialog to předvybere, verze +1); zvláštní
    režim „Upravujete šablonu“ s pruhem se nezavádí (méně režimů, stejný výsledek).
46. **Ctrl+N není** – prohlížeč zkratku nepustí (otevře nové okno); doplnit v Tauri.
47. **Vestavěné šablony mají verzi = SCHEMA_VERSION**; v Šablony… jdou jen nastavit jako výchozí a stáhnout.
48. **Výchozí šablona je v uloženém nastavení pod `bim-light.project.sablona-vychozi`** – Obnovit rozhraní ji
    nesmaže; chybí-li šablona, Nový použije *BIM-light – základní* a řekne to.
49. **Nahrání ze souboru se stejným id nepřepíše novější verzi starší**; přejmenování verzi nemění.
50. **Šablony v prohlížeči jsou v IndexedDB** (úložiště `sablony`, databáze verze 2); most má složku
    Dokumenty/BIM-light/sablony (`BIM_LIGHT_SABLONY`, parametr `dir`). V režimu programu `template_saveAs` jen
    poradí Soubor › Uložit jako šablonu (most na stránku neukládá).
51. **Údaje projektu (adresa, investor) model zatím nemá;** šablona nuluje jen georeferenci.
52. **Podlaží se nepřebírají, jen párují podle názvu**; mimo převzetí jsou i budovy, typy skupin, sady variant,
    vztahy a pohledy na stěny místností (patří stavbě, ne standardu). 3D pohledy se přebírají.
53. **Název je identita.** Položky se párují podle názvu (pohledy v rámci podlaží, vrstvy v rámci druhu); stejný
    obsah pod jiným názvem se nepoužije. Mezi projektem a jeho vlastní šablonou se páruje i podle id, takže
    přejmenování v šabloně je přepsání, ne nová položka.
54. **Vrstvy a skupiny anotací se nikdy nezdvojují** – „ponechat obě“ u nich použije vrstvu projektu.
55. **„Ponechat obě“ podruhé nepřidá „(3)“**: číslovaná kopie se stejným obsahem se použije znovu.
56. **Položka projektu použitá v jednom převzetí se v něm už nepřepíše** (dva stejně pojmenované záznamy zdroje
    by se jinak přepisovaly navzájem a druhé převzetí by nebylo prázdné).
57. **Výchozí režimy:** zobrazení a pohledy *přepsat*, materiály, skladby, typy a knihovna *jen nové* (přepsaný
    typ mění prvky). Společné tabulky (pera, významy čar…) se přepisují celé; úrovně priorit napojení se slučují
    podle názvu.
58. **Nová položka si nechá id zdroje, když je v projektu volné** (příští převzetí ji pozná); jinak nové id.
59. **Prázdné převzetí příkaz odmítne** („Není co převzít“) – žádný prázdný krok Zpět; dialog má tlačítko šedé.
60. **Otisky položek jsou v `project.templateRef.items`** („část/id“ → otisk obsahu; nepovinné, bez migrace);
    zapíše je Nový ze šablony, převzetí a uložení do šablony. Třícestný stav (změna v šabloně / v projektu /
    na obou stranách) se počítá jen směrem šablona → projekt.
61. **Odkaz na šablonu se převzetím přepne jen u projektu bez šablony nebo se stejnou šablonou**; převzetí
    z cizí šablony nebo z projektu odkaz nemění.
62. **Zdroj „jiný otevřený projekt“ = Projekty v prohlížeči** (poslední uložený stav každého projektu, i toho
    v jiné kartě) + soubor `.bim` / `.bimtpl`; živé spojení mezi kartami se nezavádí.
63. **„Šablona má změny“ je v nabídce Soubor u Převzít nastavení…** (okno informací o projektu program nemá).
64. **Uložit jako šablonu › přepsat u projektu z téže šablony zapíše projektu její novou verzi**
    (`project.linkTemplate`), jinak by projekt hlásil změny, které sám udělal.
65. **Most:** `project_applyStandards` a `project_templateStatus` fungují se souborem i v otevřeném programu
    (zdroj čte most z disku), `template_update` jen se souborem – v programu poradí Soubor › Uložit do šablony.
66–68. **Skryté hrany – zrušeno uživatelem (2026-12-17).** Volba „Skryté hrany: kreslit čárkovaně / nekreslit“
    (přepínač `skryte-hrany`, příkaz `display.setHiddenEdges`) byla globální přepínač pro všechny styly;
    uživatel: „…bude lepší si nastavit, sice trochu pracně, ale vlastní styl skrytých hran třeba jen pro
    nábytek. Tak tu volbu zruš.“ Platí: zakryté hrany se nastavují ve stylu položkami *Skryté hrany nábytku*
    (`cabinet.viewHidden`) a *Zakryté hrany za rovinou řezu* (`section.hiddenEdge`). Kód odstraněn revertem.

69. **NZ3: okna a dveře zvlášť (`window.*` / `door.*`)** jako kategorie Okna a Dveře v Revitu – akceptační
    list 5. Typ okna s dveřním polem (balkonové dveře jako okno) bere položky oken. Rozdělení klíčů je změna
    uložených dat; ve vývojové fázi bez migrace (pokyn 2026-12-09), takže dřívější úpravy `window.planSwing`,
    `doorLabel`, `doorTag` ve stylech přestanou působit (klíč zůstane, kresba ho nečte) – proto náhled `nahledy/nz3`, ne přepínač.
70. **Úhel otevření dveří** jen v půdorysu; oblouk od otevřeného křídla do zavřené polohy, „přímka“ = tětiva
    téhož oblouku (Archicad „2D symbol – čára otvírání“). 90° dává přesně dřívější kresbu.
71. **Rám dveří „obrys“** = jeden obdélník hloubky rámu tenkou čarou (Studie), „profily“ = ostění a sloupky
    čarou řezu. Skryté otevírání dveří = dveřní křídla se nekreslí (jako dřív vypnutý podprvek).
72. **Okno / dveře v řezu skryté** = výplň se v řezu nekreslí vůbec (otvor zůstane).
73. **Rozeta a zámek** v pohledu jsou dvě položky: rozeta od střední, zámek od jemné podrobnosti (dřív pevně).

74. **NZ4: položky zvlášť pro stěny, desky a střechy**; rychlé přepínače v Zobrazení ⋯ nastaví všechny tři
    najednou. Hodnota shodná se stylem se neukládá – pohled dál sleduje styl. Různé hodnoty = „Různé“.
75. **Konstrukční zobrazení a průchozí materiál patří pohledu** (Archicad Model View Options), ne obrazovce: uloží
    se s projektem, jdou do Zpět, platí pro aktivní okno (ve 3D pro podkladový půdorys jako celé Nastavení
    zobrazení) a u pohledu „přesně podle stylu“ jsou zamčené.
76. **Rozsah skladby platí pro řezané plochy**, hrany za rovinou řezu zůstanou celé (vypíná je *Hrany v pohledu*).
    V řezu
    nejde skrytou vrstvu ani vybrat a nepřichytí se na ni. Skladba bez jádra se kreslí celá; oplechování, podbití a žlab se berou jako povrch; trámy zůstávají.
77. **Jen jádro nosných** vynechá nenosné stěny s otvory a v řezu nenosné desky; půdorys desek beze změny.
78. **Skrytá „Skladba v řezu“** = řezaná plocha se nekreslí (jako bod 72); skrytá šrafa nechá výplň stylu.
79. **Zapnutá šrafa přebije „bez šrafy“** stejného nebo nižšího patra (Studie ji má v grafice stěn); pravidlo
    grafiky a přepis prvku z vyššího patra platí dál.
80. **Podrobnost kategorie** (stěny hrubě v sadách Nábytek a Elektro) = předloha položek té kategorie.
81. **Hranici mezi dvěma prvky** kreslí ten, který ji má zapnutou (stačí jeden).

Etapa NZ5:

82. **Skrytý zlom má přednost před typem schodiště;** jinak tvar zlomu v typu (*Čára řezu*) přebije styl jako dosud.
83. **Zlom a výstupní čára jsou samostatné položky** (Revit: podkategorie), nezávislé na čarách stupňů; skrytá
    výstupní čára skryje i svou část nad rovinou řezu.
84. **Velikosti značek jsou v mm na papíře,** 0 = bez kroužku / šipky; zalomení je nejvýš čtvrtina šířky ramene.
85. **Skryté „Schodiště v podlaží nad“** = nekreslí se ani nejde vybrat schodiště a jeho zábradlí.
86. **Zakryté hrany schodiště v řezu** zůstávají společnou položkou řezu, ukázanou i ve skupině Schodiště a zábradlí.
87. **Hrana schodiště s nenosnou vrstvou** (podlaha) je v jemné podrobnosti perem řezu jako u stěn – vlastní položka.
88. **Info box mění styl;** má-li pohled položku upravenou místně, mění místní úpravu a řekne to.
89. **Dřívější nastavení značky ve stylech se nepřevádí** (vývojová fáze), platí výchozí podle ČSN.
90. **Značka krovu** bere čáru z významu hranice vrstvy a jde jí změnit pero a barvu; vypnutá zůstává výchozí.
91. **Podrobnost kategorie** (bod 80) platí i pro položky schodiště a zábradlí; nastavit ji jde jen příkazem, žádný
    tovární styl ji u nich nemá.

Etapa NZ6:

92. **Každá část kóty je samostatná** (kótovací čára, odkazové čáry, zakončení, číslo); pero odkazových čar a zakončení
    už nenásleduje kótovací čáru, výchozí je u všech pero z grafiky stylu (dnešní kresba).
93. **Okno Nastavení kót** zapíše barvu do všech čtyř částí a do výškových kót (jako dřív v řezu) a typ čáry do obou čar
    najednou; jednotlivě to jde v okně Nastavení zobrazení. „Výchozí (ČSN)“ vrátí styl i místní úpravu pohledu; „Uložit
    jako styl“ převezme i místní úpravu kót a písem.
94. **Rychlé volby** (okno kót, razítko v info boxu, Plné praporky) mění styl; má-li pohled položku upravenou místně, mění
    místní úpravu (jako bod 88).
95. **Výchozí velikosti** značek a textů jsou „velikosti na papíře“ projektu = patro 1; styl a pohled je přebijí.
96. **Písmo výkresu a texty 2D kresby** jsou položky jen s volbami, skrýt nejdou (na to je skupina anotací).
97. **Znaménko minus se píše vždy;** volba řídí jen plus. Stejný zápis má praporek, šipka, půdorys i kóta terénu.
98. **Co se nekreslí, nejde vybrat:** razítko, výšková kóta, kóta terénu, popis skladby, elektro značka, délková kóta
    bez všech částí i značka řezu (chytá se jen za viditelnou část). **Bez šipky** stojí písmeno řezu u konce čáry.
99. **Kóta terénu** bere čáru a písmo ze značky a hodnoty výškové kóty; vlastní má jen slova RT / UT a co se píše.
100. **Styl Nábytek** má modré i výškové kóty v půdorysu (dřív jen v řezu) – jedna barva pro celou skupinu.
101. **Náhled skupin anotací** v okně kreslí vzorek z ukázky `koty-styly` se všemi skupinami anotací zapnutými, i když je
     styl skrývá – jinak by nebylo vidět, co se nastavuje.
102. **Dřívější nastavení kót a razítka ve stylech se nepřevádí** (vývojová fáze), platí výchozí.

## Otevřené

- NZ4: čelní čára konce stěny a referenční čára zůstávají v grafice prvku (`endLines`, `refLine`, příkaz
  `style.setWallDrawing`) – sjednotit v NZ7; spáry obkladu (`covering/draw-joints.ts`) zatím podle podrobnosti.

- NZ3: plochy rámu a skla v pohledu / fasádě (výplně) a nadpraží / ostění zatím nejsou položky; šrafy
  rámu v řezu jdou přes šrafy materiálu (skupina Šrafy). Ukázkový dům styl s volbami dveří nemá (zlaté snímky).
- NZ3: dveřní pole v typu okna (balkonové dveře) kreslí oblouk 90° pevně – nejde skrýt ani změnit úhel
  (dřív `window.planSwing`); případně položka `window.planDoorSwing` v NZ4+.

- SP4: zkratka „Uložit do šablony…“ přímo u stylu nebo typu (okno Nastavení zobrazení, Editor typů) – dnes
  jen Soubor › Uložit do šablony… s výběrem položky; smazání položky šablony z projektu (stav „v projektu
  smazáno“ se jen ukáže); zdroj z právě otevřené jiné karty bere poslední uložený stav, ne neuložené změny.
- SP3: šablony v Tauri ve složce dokumentů; Ctrl+N (Tauri). Náhled ukázkové šablony se poprvé staví z receptu
  (asi sekundu).
- SP1: „Obnovit podle předlohy“ (`presetOf`) a výběr předlohy u existujícího stylu zatím nejsou; editor
  kombinace přepisů (pravidla) je NZ8.

- `element.setGraphicOverride` umí jen stěny a místnosti (stávající omezení); přepis položky u jiného prvku
  jde zatím jen v pohledu (`view.elementOverrides`). Rozšířit v NZ7.
- Okno: klik na čáru v náhledu → položka (NZ7, klíč položky v primitivech); úprava továrních hodnot
  podrobností v projektu (NZ7).
- SP2: složky přetažením, úplný editor pravidel (NZ8), mazání pravidel; zámek a pravidla pohledu zatím jen pro
  půdorysy (řez a 3D pohled mají místní úpravy bez zámku); hlídač, který by u nového příkazu s `viewId`
  vynutil `editableViewOf`, zatím není (fronta SP2-1).
- Sloupec „Tento pohled“ = půdorys nebo řez v aktivním okně; ve 3D okně je to podkladový půdorys (3D pohled
  položky kresby nemá). Pohled z listu výkresu zatím vybrat nejde (seznam pohledů je hotový, listy až s výkresy).
- Ráčna: 4 místa – spáry obkladu, popisky pohledu místnosti (převod nábytku) a skladba řezu podle podrobnosti (NZ7).
- NZ6: kóty dílců skříně v řezu a pohledu místnosti mají vlastní volby skříně (převod nábytku).

## Návod pro NZ2–NZ8

**Nová položka.** Do `<druh>/draw-items.ts` přidej řádek (klíč, skupina, název, `visible: ALWAYS | NEVER |
FROM.medium | FROM.fine`, `line: 'projection' | 'above' | …` nebo nic). Okno, dotazy, balíček i nápověda
příkazů ji uvidí samy; `style/items/catalog.test.ts` hlídá jedinečnost klíčů a českých názvů.

**Převod generátoru** (vzor `wall/draw-extras.ts`, `beam/draw.ts`):

```ts
export function drawX(el: X, gx: ElementGraphics, …): Primitive[] {
  const g = gx.effect; // výplně, šrafy a čáry řezu jako dřív
  const axis = gx.item('beam.axis'); // null = položka vypnutá
  if (axis) out.push({ kind: 'line', …, stroke: axis.stroke, ...axis.options });
}
```

Volající předává celé `ElementGraphics` (dřív `.effect`). Podmínka `detail === 'fine'` se smaže a přejde do
katalogu jako `FROM.fine`. Pevné `pen: 2` / `lineType: 'dashed'` nahradí význam čáry u položky.

**Testy.** V testu generátoru použij `plainGraphics(effect, 'medium')` (`style/items/plain.ts`). Změnu položky
ověř přes příkaz a výkres (vzor `style/items/drawing.test.ts`). Název testu začíná
„navrh-nastaveni-zobrazeni / část N: …“.

**Ráčna.** Po převodu souboru spusť `node tools/display-ratchet-count.mjs > tools/display-ratchet.json`
a sniž `MAX_TOTAL` v `tools/display-ratchet.test.mjs`. Soubor bez míst ze seznamu zmizí a ESLint ho hlídá naostro.

**Zlaté snímky.** Převod nesmí kresbu změnit: `npx vitest run tools/golden-drawings` musí projít bez zápisu.
Zapsat nové otisky (`ZLATE_SNIMKY=zapis npx vitest run tools/golden-drawings`) jen když se kresba mění záměrně
nebo přibyla scéna; do commitu napsat, které řádky se změnily a proč.

**Přejmenování nebo rozdělení klíče** (NZ3: okno × dveře): krok migrace projektu (`persistence/migrations.ts`,
nové číslo `SCHEMA_VERSION`, otisky v `persistence/vzory/otisky-migraci.json`) a krok migrace balíčku
(`style/items/migrate-v12.ts` je vzor). Starý klíč v uložených datech nesmí tiše zmizet.

**Volby položek** (NZ3–NZ6: velikosti, úhly, formáty): mechanismus je hotový a prochází všemi patry – v katalogu
`options: { název: { label, description, enum | type + min / max } }` (`ItemOption`), hodnoty v `ItemValue.options`,
generátor čte `gx.item('…')?.options`. Katalog zatím žádnou volbu nemá a okno je nekreslí (obecný formulář, NZ2).

**Pořadí pater a „proč“** jsou v `style/items/resolve.ts`; nové patro se nepřidává.

**Rozhodl Code 30. 12. 2026 (k potvrzení):** barva a pero nastavené položkou povrchové šrafy mají přednost před
povrchem (Revit V/G); vlastní kombinace vrstev pohledu zůstane i po uložení úpravy do stylu; pero nejvýš 10 mm, text
100 mm. Podrobně `revize/2026-12-30-vzhled-a-3d.md`.

**Rozhodl Code 1. 1. 2027 – sada okna v liště (potvrdil uživatel 1. 1. 2027, zapnuto natrvalo; scéna `?ukazka=sada-okna`):**
pracovní okna všech podlaží mají dál sadu společnou a její přepnutí nedělá krok Zpět (04-4); u pohledu, řezu, 3D
a výkresu obkladu je to jeden krok. Stejná sada znovu nic nedělá (příkaz by zrušil úpravy). Jiná kombinace vrstev než
v sadě je úprava `layerCombination:layers` ve výčtu `view.diff`: ↺ a zámek s návratem ji zruší, ↥ přepíše stavy
vrstev v kombinaci sady, kombinace jiné sady se nemění. Přepnutí sady ji zruší a řekne to (3D pohledu zůstane). Dřív
zamčený pohled s vlastní kombinací má hvězdičku, vrátí ji jen uživatel. `view.resetToStyle` vrací i kombinaci vrstev a umí
i řez, 3D a výkres obkladu. Sadě zobrazení se v rozhraní říká všude „sada“; „styl řezu“, „styl čela“ a „kótovací styl“
jsou jiné věci a zůstávají. Platí to i v názvech příkazů v historii a v nápovědě; jména příkazů (`style.*`) zůstávají.

**Rozhodl Code 1. 1. 2027 – skrýt v sadě (potvrdil uživatel 1. 1. 2027; scéna `?ukazka=skryt-v-sade`, formát 210):**
1. Seznam skrytých prvků sady je v projektu vedle sad (`Model.setHidden`), ne v sadě: do balíčku, šablony ani jiného
   projektu odkazy na prvky nejdou. Ruční skrytí dál patří pohledu a platí ve všech sadách (Revit Hide in View).
2. „Uložit skryté do sady“ prvky přesune: v pohledu už ručně skryté nejsou, takže jiná sada je zase ukáže.
3. Rozdělená stěna zůstane skrytá celá (i ručně skrytá v pohledu), kopie prvku je vidět, kopie sady skrývá totéž.
4. Smazaný prvek se nepočítá, ale v seznamu zůstane, aby ho Zpět vrátilo skrytý.
5. Skryté čáry se do sady neukládají: čára je zapsaná podle geometrie jednoho výkresu, v jiném pohledu tatáž čára není.
6. Výkres obkladu kreslí místnost celou (sada v něm skryje jen zařizovací předměty), proto se v něm Skrýt v sadě nenabízí.
7. Skrytí se zamčeného pohledu netýká (jako Skrýt v pohledu): je to obsah, ne vzhled.

**Rozhodl Code 1. 1. 2027 – výplň jen pro řezané části (potvrdil uživatel 1. 1. 2027; scéna `?ukazka=vypln-rez`, formát 208,
zobrazení 19):** pravidlo grafiky má podmínku
`part` (`cut` / `view`), generátory berou řezanou část přes `cutGraphics`. Studie nového projektu používá kombinaci „Řezané
konstrukce šedě“ (deska, střecha, trám, základ, schodiště, podhled; stěna má výplň ze sady dál). Nábytek, okna a terén
šedé nejsou. Uložené projekty se nemění. Kdo ve Studii vymění kombinaci přepisů, o šedou přijde (stěnám zůstane).
