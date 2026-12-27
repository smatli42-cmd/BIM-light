# Kontrola nabídek: co se po předělání grafiky ztratilo

Stav k 25. 12. 2026. Podnět uživatele: při předělávání grafiky mohly z nabídek vypadnout hotové funkce.
Srovnává se stav **před** (`c24e5e1b2`, 17. 12. 2026) a **teď** (`07e514b56`), navíc 68 mezistavů mezi nimi,
aby se našlo i to, co mezitím přibylo a hned zase zmizelo.

## 1. Výsledek

- **Ztracené: 1** – rovné spoje pracovní desky (nábytek). Mimo nábytek se neztratila žádná funkce.
- **Zrušené na pokyn uživatele: 2** – *Výkres atypu* v editoru skříně a *Kóty skříní po dílcích* v řezu.
- **Přesunuté nebo nahrazené: 32** – fungují, jen jsou jinde (kapitola 2).
- **Hůř se hledají: 10** – v programu jsou, ale jen přes pravé tlačítko, bez popisku nebo schované (kapitola 3).
- Vráceno nic: jediná ztráta je v editoru sestavy, který dostává nové menu. Je v seznamu pro nábytek (kapitola 5).

**Jak se to zjišťovalo.** Rozbor zdrojáků: příkazy dosažitelné od spuštění programu, i jména skládaná z částí
(před 543, teď 699 zápisových příkazů), značky ovládacích prvků, popisky, zkratky, nabídky. Pak běh obou verzí
v prohlížeči nad ukázkovým domem: všechny nástroje, výběr každého druhu prvku, nabídky, panely, řez, výkres
obkladu, výkres, 3D, editor skříně, okna nastavení. V běhu se neprošla situace s pozemkem, průvodce zaměřením
a editor sestavy (ukázkový dům je nemá); ty jsou ověřené jen ve zdrojácích.

Žádný nástroj z palety nezmizel a žádná klávesová zkratka nezmizela.

## 2. Co zmizelo ze starého místa

| Funkce | Kde byla | Kde je teď | Verdikt | Opraveno |
| --- | --- | --- | --- | --- |
| **Rovné spoje desky** (mm od levého konce) | info box pracovní desky | nikde; umí je jen příkaz `worktop.update` | **ZTRACENO** (`0ac10824e`) | ne – patří do nového menu nábytku |
| Výkres atypu skříně | hlava editoru skříně | – | zrušeno: „Smazat“ (`STAV-nabytek.md` bod 82) | ne, nevracet |
| Kóty skříní po dílcích | info box řezu | – | zrušeno, týž pokyn | ne, nevracet |
| Popsat nábytek (vybraný, místnost, vše) | info box nábytku | *Popiska nábytku › Přidat popisku*, u místnosti *Popsat nábytek*, *Popsat najednou* | nahrazeno novými popiskami | – |
| Vlastní půdorysná značka předmětu | okno Značka | info box předmětu *Značka shora › Upravit v Editoru 2D* | nahrazeno | – |
| Načíst typ stěny z knihovny | Typy › Stěny | Editor typů › *Nový ▾* se vzory, *Ze vzoru…* | nahrazeno | – |
| Načíst skladbu ploché střechy | Typy › Desky | Editor typů › Desky › *Nový ▾* | nahrazeno | – |
| Nastavení kót (písmo, pera, zakončení) | Nastavení › Kóty | *Nastavení ▾ › Kóty…*, pole stejná | nahrazeno položkami stylu (NZ6) | – |
| Písmo výkresu, styly textu | Nastavení › Kóty | totéž okno | nahrazeno položkami stylu | – |
| Razítko místnosti | info box místnosti | info box místnosti, stejné volby | nahrazeno položkami stylu | – |
| Značka schodiště | info box schodiště | info box schodiště | nahrazeno položkami stylu | – |
| Seznamy typů stěn, desek, střech | záložka Typy | okno *Editor typů* (Vše, Obvodové, Vnitřní…) | přesunuto | – |
| Vyčistit nepoužité typy | pod seznamem typů | Editor typů › *⋯* | přesunuto | – |
| Proměnná vrstva, prodloužení vrstvy | řádek vrstvy typu | Editor typů, sekce Skladba | přesunuto (`editor-typu-skladby.md`) | – |
| Přesah a podbití střechy | typ střechy | Editor typů › Střechy | přesunuto | – |
| Atika a pochozí střecha | typ desky | Editor typů › Desky | přesunuto | – |
| Typy vikýřů, schodišť, zábradlí | záložka Typy | Editor typů | přesunuto (`editor-typu-schodiste.md`) | – |
| Typy povrchů a spárořez | záložka Typy | Editor typů › Úpravy povrchů | přesunuto (`editor-typu-povrchy.md`) | – |
| Členění okna, převzít členění | samostatný editor okna | Editor typů › Okna, sekce Členění | přesunuto (`editor-typu-okna.md`) | – |
| Nové okno a dveře: rozměry, typ, strana | info box nástroje | panel okna vlevo | přesunuto | – |
| Nové střešní okno: parapet, kotvení | info box nástroje | panel nového střešního okna | přesunuto | – |
| Trám, sloupek, pásek  | info box nástroje | panel trámů vlevo | přesunuto (`editor-typu-tramy.md`) | – |
| Seznam materiálů | Typy › Materiály | pravá lišta › *Materiály* | přesunuto | – |
| Viditelnost a zámek vrstev | oko a zámek v řádku | tlačítka Normální / Šedě / Skrytá a zámek nad seznamem | přesunuto | – |
| Skupiny anotací | dole ve Vrstvách | Vrstvy, pod stromem | přesunuto | – |
| Skupina anotací pohledu | horní lišta | info box pohledu (nic není vybráno) | přesunuto | – |
| Lišta uloženého pohledu | nad výkresem | info box pohledu | přesunuto | – |
| Filtr „co jde vybrat“ | spodní lišta | info box pohledu › Co jde vybrat | přesunuto | – |
| Mřížka, rozteč, vodítka | spodní lišta | *Přichytávání ▾* | přesunuto | – |
| Krok kurzoru a krok úhlu | spodní lišta | *Přichytávání ▾* | přesunuto | – |
| Další tvary 2D (tečna, elipsa, křivka…) | skupina Kreslit | šipky u Čáry, Oblouku a Obdélníku; na výkresu přímo v paletě | přesunuto | – |
| Kóty 2D (zarovnaná, úhel, hodnota) | skupina Kóty 2D | paleta › Kóta, šipka | přesunuto | – |
| Úpravy 2D (odsadit, zaoblit, zkosit…) | paleta výkresu a okna | horní lišta *Upravit 2D ▾*, *Prodloužit ▾*, *Rozdělit ▾* | přesunuto | – |
| Vlastnosti výkresu (formát, okraje, rám) | postranní panel výkresu | info box výkresu | přesunuto | – |
| Razítko, číslo, údaje výkresu | postranní panel výkresu | info box výkresu › Razítko | přesunuto | – |

Řádků přesunuto nebo nahrazeno je 32. Rozbor mezistavů nenašel žádný další příkaz, který by přibyl
po 17. 12. a dnes chyběl. Zmizelé značky ovládacích prvků patří oknům, která nahradila novější podoba
(uložení do Mých atypů, seznam kusů sestavy, editor popisek).

## 3. Je v programu, ale těžko se hledá

**Doplněno 26. 12. 2026:** řádky s ✔ už mají ovládání na levý klik, pravé tlačítko zůstalo jako zkratka.

Příručka vzhledu (1.5) říká: volby otevírá levý klik, pravý je jen zkratka. První tři řádky to nesplňují.
Nabídky na pravé tlačítko byly stejné už před 17. 12., předělání je nezhoršilo.

| Funkce | Kde je dnes | Kam by patřila |
| --- | --- | --- |
| ✔ Kóta: přepnout stranu, vrátit skutečnou hodnotu, číslo doprostřed, rozdělit rovnoměrně, vyjmout ze skupiny | jen pravé tlačítko na kótě (zamknout a přepsat text jde i klikem na zámek a na číslo) | info box kóty, dnes má jen *Kótovací styl…* a *Smazat* |
| ✔ Stěna: okótovat celou stěnu, i se všemi stěnami | jen pravé tlačítko na stěně (podobně kóta *Celou stěnu* v paletě) | info box stěny |
| ✔ Oblouková stěna: vyrovnat, kóta poloměru a tětivy | jen pravé tlačítko na stěně | info box obloukové stěny |
| ✔ Hrana desky: vazba na jinou čáru stěny, odsazení | jen pravé tlačítko na hraně (odpojit a obnovit jde i klikem na značku) | info box desky |
| ✔ Zrcadlit nové okno a dveře | slovo „mezerník“ v poznámce panelu; dřív zaškrtávátko | tlačítko s ikonou v panelu |
| ✔ Stěna: vybrat stejný typ (27. 12.) | jen pravé tlačítko na stěně | info box stěny pod typem |
| ✔ Kóta v řezu a pohledu: číslo doprostřed (27. 12.) | jen pravé tlačítko na kótě | info box kóty v řezu |
| ✔ Odkazová čára místnosti: odebrat jeden z lomů (27. 12.) | pravé tlačítko na lomu nebo Delete při tažení | info box místnosti |
| Mřížka, vodítka, krok úhlu | uvnitř *Přichytávání ▾* | stačí v nápovědě; je to schválená podoba |
| Kóty 2D, další tvary 2D | šipka u ikony v paletě | stačí bublina; schválená podoba |
| Knihovna nábytku, založit pasy pod stěnami | šipka nebo ikona bez popisku v paletě | nábytek řeší nové menu |
| Značka 2D | poslední ikona palety, stejná jako Předmět | vlastní ikona |
| Nadpis Dokumentovat v paletě | na displeji 1366 × 768 se ořízne | kratší slovo |

## 4. Příkazy, které rozhraní nevolá

Zápisových příkazů bez ovládání myší je 74. Většinou nic nechybí: stejnou práci dělá jiný příkaz (mazání
a posun přes `selection.*`, podlaží přes vložit nad / pod) nebo jde o hromadnou podobu pro AI. Žádný z nich
neměl ovládání ani 17. 12. (kromě zrušených a nahrazených z kapitoly 2).

**Uživatel by je rozumně čekal i ručně:**

| Oblast | Co chybí | Příkaz |
| --- | --- | --- |
| Výkresy | ✔ smazat výkres, smazat složku (⋯ v seznamu výkresů, 26. 12. 2026) | `sheet.delete`, `sheetFolder.delete` |
| Pohledy a řezy | ✔ duplikovat řez a výkres obkladu (⋯ v Obsahu › Projekt, 26. 12. 2026) | `section.duplicate`, `roomElevation.duplicate` |
| Místnosti | ✔ vlastní funkce místností: přidat, barva, smazat (info box místnosti, Kategorie › Upravit funkce, 26. 12. 2026) | `roomCategory.create / update / delete` |
| Místnosti | ✔ hranice světlé výšky podkroví (info box místnosti pod šikminou, 26. 12. 2026) | `project.setRoomAreaRules` |
| Elektro | ✔ kopie, úprava a smazání vlastního typu značky (info box, Upravit typ, 26. 12. 2026) | `electroType.create / duplicate / update / delete` |
| Stěny | ✔ odpojit vršek od desky (info box, Výška a úroveň, 26. 12. 2026) | `wall.detachTop` |
| Vzhled | ✔ přepsat barvu, čáru nebo šrafu jen vybrané stěny (info box, Vlastní vzhled, 26. 12. 2026) | `element.setGraphicOverride` |
| Zobrazení | ✔ velikosti textů na papíře, načíst balíček zobrazení (dole v Nastavení zobrazení, 26. 12. 2026) | `display.setPaperSizes`, `display.import` |
| Střechy | ✔ smazat typ vpusti; meze spádu pro kontrolu (info box ploché střechy, 26. 12. 2026) | `drainType.delete`, `project.setDrainageRules` |
| Střešní okna | ✔ meze kontroly parapetu (info box střešního okna, 26. 12. 2026) | `project.setRoofWindowRules` |
| Základy | ✔ vrátit ručně posunutý pas pod stěnu (info box základu, 26. 12. 2026) | `footing.alignToWall` |
| Řezy | ✔ výškové kóty parapetů a nadpraží najednou (info box řezu, Popsat najednou, 26. 12. 2026) | `levelDim.openings` |

**Není potřeba (řeší jiný příkaz nebo jen pro AI):**

- Stěny: `wall.chain`, `wall.connect`, `wall.cross`, `wall.setTopProfile` (zatím jen data), `wall.attachRoofBase`, `wallType.load`.
- Desky a střechy: `slab.setOutline`, `slab.linkRoom`, `slab.linkWalls`, `slab.linkByContact`, `slabOpening.setOutline`,
  `slabType.load`, `drain.move`, `roof.setOutline`.
- Schodiště: `stair.setAssembly`, `stairRules.update`, `railingRules.update` (normové hodnoty).
- Povrchy: `covering.updateRegion`, `covering.removeRegion`, `style.setTileJoints` (vrstva Šrafy › Spárořez).
- Kóty: `dimension.setOffset` (tah myší), `dimension.openings`, `levelDim.delete`.
- Terén: `terrain.update`, `terrain.importSurvey` (průvodce zaměřením jde vlastní cestou).
- Styly a materiály: `view.setDetail` (podrobnost z lišty vyřadil uživatel 26. 11.), `view.setParts`, `style.setParts`,
  `material.createMany`, `material.setPriorities`, `composition.delete`, `windowType.setGrid`.
- Ostatní: `storey.create`, `electro.move`, `electro.delete`, `group.transform`, `symbol.copyTo`.
- Nábytek: kapitola 5.

## 5. Seznam pro nové menu nábytku

Levý panel ani paleta editoru se tu neměnily, připravuje se jejich nová podoba.

1. **Vrátit rovné spoje pracovní desky** (seznam vzdáleností od levého konce v mm, `worktop.update › joints`).
   Editor sestavy dnes nabízí jen spoj v rohu a do T. Nápověda pole dál slibuje:
   `napoveda/prvky/nabytek.md` a `nabytek-deska-spoje.md`.
2. *Výkres atypu* a *Kóty skříní po dílcích* **nevracet**, uživatel je zrušil. Nápověda o tlačítku ale pořád mluví:
   `napoveda/zaciname/vykresy.md` (Výkres atypu skříně) a `napoveda/prvky/stoly.md`. *Výkres atypu sestavy* zůstal.
3. Pracovní deska má v projektu jen *Upravit v editoru*; založit ji jde jen v editoru sestavy (rozhodnutí 21. 12.).
4. Umí jen příkaz, v nabídce není:
   - zaoblené rohy desky (`worktop.setCorners`; panel na to jen textem upozorní),
   - volná pracovní deska bez skříní (`cabinet.createTop`) a horní deska pultu (`cabinet.addLedge`),
   - úprava profilového dílu po vložení (`cabinet.setProfilePart`),
   - tabulka rozpětí polic (`cabinet.setShelfSpans`),
   - založit a smazat styl čela (`frontStyle.create / delete`),
   - digestoř nad varnou desku (`appliance.placeHood`), obecné typy spotřebičů (`appliance.library`),
   - založit a smazat typ předmětu (`itemType.create / delete`), vlastní šablona předmětu (`itemTemplate.create / update`).
5. Knihovna nábytku a *Předmět* jsou v paletě pod jednou rodinou s malým trojúhelníkem, ikonu *Předmět* má i Značka 2D.

## 6. Pojistka

`tools/ui-prikazy.json` drží příkazy (701), které jde spustit z rozhraní. Test `tools/ui-prikazy.test.mjs` v CI
seznam srovná se zdrojáky. Zmizelý příkaz test zastaví. Je-li to úmysl, seznam obnoví
`node tools/ui-prikazy.mjs --obnovit` a zpráva commitu musí mít řádek `Rozhraní: <důvod>` (`tools/hlidac-zmen.mjs`).
Nespoléhá na to, že soubor existuje: komponenta, kterou nikdo nevykreslí, se nepočítá.

Zkouška na stavu ze 17. 12.: pojistka ohlásila všech 12 příkazů z kapitoly 2 a žádný navíc.

**Co nepozná:** ztrátu jednoho pole nebo tlačítka, když týž příkaz volá ještě něco jiného. Přesně tak zmizely
rovné spoje desky. Při předělání panelu proto dál platí tabulka „staré → nové“ jako u Editoru typů.
