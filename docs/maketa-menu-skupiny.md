# BIM-light – Maketa: menu skupiny a pracovní desky

**Stav: schváleno uživatelem 2026-12-21 – varianta A (karta Upravit skupinu v liště příkazů)** (návrh Fable 2026-12-21). Maketa:
[artifact](https://claude.ai/artifact/XvpbEBXwGH2KQKi6XjN91w) – plátno s 10 obrázky 1366 × 768. Schválena
**varianta A**; kód až po sloučení E4f do main.

Podnět (uživatel 2026-12-21, náhled E4f): lišta Upravit skupinu plave uprostřed výkresu mimo menu, deska ve
skupině nejde upravit bez znalosti klávesy Tab, okolí má při úpravě zešednout místo zprůhlednění.

Díly rozhraní jsou z `prirucka-vzhledu.md`, pravidla skupin z `pravidla-interakce-bim-light.md` (Skupiny prvků).
Rozměry bez jednotky jsou v rem (1 rem = 12 px při velikosti Střední). Scéna v maketě je vymyšlená podle ukázky
`deska-spoje`.

## 1. Průzkum praxe

| Program | Kde je ovládání režimu | Co je mimo skupinu | Prvek uvnitř |
|---|---|---|---|
| Revit, Edit Group | panel Edit Group u pásu karet: Add, Remove, Attach, Finish, Cancel | zešedlé a nejde vybrat, pozadí výkresu změní barvu | Tab vybere prvek, vlastnosti v paletě Properties |
| Archicad | režim úpravy skupiny nemá, jen přepínač Suspend Groups (Alt+G) | nic se nemění | po pozastavení skupin se vybírá jako volný prvek |
| Archicad, schodiště a lehký obvodový plášť | vlastní režim úprav s plovoucí paletou a tlačítkem ukončení | ztlumené | klikem, nastavení v info boxu |
| SketchUp | žádný panel, dvojklik dovnitř a klik vedle ven | vybledlé, míra se nastavuje („Fade rest of model“), jde i skrýt | po vstupu klikem |
| AutoCAD, REFEDIT | panel Edit Reference přidaný na pás karet: Save, Discard | vybledlé (nastavitelná míra) | po vstupu klikem |
| Winner Flex, Configura, Chief Architect (kuchyně) | deska má vlastní režim nebo nástroj: spoj se vloží klikem na místo, hrana a roh úchopem | – | deska se vybírá přímo, do skupin se nezavírá |

Závěr pro BIM-light:

1. Ovládání režimu patří k příkazům nahoře a je na stálém místě (Revit, AutoCAD). Plovoucí rámeček nemá žádný
   z nich, kromě Archicadu u schodiště.
2. Okolí je vždy plné a potlačené barvou, ne průhledné. Průhlednost nikdo nepoužívá, protože se v ní pletou hrany
   za sebou.
3. Vlastnosti prvku uvnitř skupiny se upravují tam, kde vždy (info box), ne v panelu režimu.
4. Spoj a roh desky se v kuchyňských programech mění klikem na místo v půdorysu desky.

## 2. Co se navrhuje (stejné pro obě varianty)

1. **Seznam Prvky skupiny v info boxu vybrané skupiny.** Klik na řádek vybere prvek uvnitř skupiny, stejně jako
   Tab a klik ve výkresu. Deska je tak dostupná jedním klikem bez režimu úpravy.
2. **Odkaz zpět.** Info box prvku vybraného uvnitř skupiny má nahoře řádek „‹ Skupina <název>“. Klik nebo Esc
   vrátí výběr na skupinu.
3. **Upravit skupinu** je první tlačítko v info boxu skupiny. Režim slouží k přidání, odebrání a posunu prvků
   vůči sobě; vlastnosti prvku ho nepotřebují.
4. **Značka režimu ve výkresu:** rámeček 2 px `--accent` kolem plochy výkresu a štítek „Úprava skupiny: <název>“
   vedle štítku pohledu. Plovoucí lišta `group-edit-bar` se ruší.
5. **Okolí šedé a plné** místo průhledného, v půdorysu, řezu i 3D (kap. 6).
6. **Pracovní deska má pět sekcí se souhrnem** (kap. 5) a **značku spoje ve výkresu**: klik na značku otevře
   nabídku druhu spoje.
7. **Stavový řádek napovídá:** u vybrané skupiny „Tab + klik vybere jeden prvek uvnitř, dvojklik skupinu otevře
   k úpravě.“; v režimu „klikni na prvek. Šedé prvky do skupiny nepatří.“

## 3. Varianta A – karta v liště příkazů (doporučení)

Obrázky „Varianta A“ (tři: 3D, půdorys s vybranou deskou, 3D v tmavém motivu).

- Při úpravě skupiny přibude v řádku příkazů za posledním příkazem (Měřit) **karta Úprava skupiny**: rámeček
  `--accent`, podklad `--accent-soft`, zaoblení `--r`.
- Obsah zleva: ikona skupiny, dvouřádkový popisek („Úprava skupiny“ `--accent` tučně, pod ním název skupiny,
  delší se zkrátí třemi tečkami), příkazy **Přidat** a **Odebrat** (ikona nad popiskem jako ostatní příkazy), dělicí
  čára, tlačítka **Zrušit** a **Hotovo** (`primary`, vpravo).
- Přidat je zašedlé, dokud není vybraný prvek mimo skupinu; Odebrat, dokud není vybraný prvek skupiny. Bubliny:
  „Přidat vybrané prvky do skupiny“, „Odebrat vybrané prvky ze skupiny“.
- Ostatní příkazy zůstávají na místě a platí pro prvky uvnitř. Když se řádek nevejde (úzké okno, velikost Velké),
  schovávají se pod „⋯“ běžné příkazy od konce, karta zůstává celá.
- Info box je celý pro to, co je vybrané: bez výběru seznam Prvky skupiny, po výběru prvek s odkazem zpět.

Proč A: Hotovo a Zrušit jsou pořád na stejném místě, ať je vybrané cokoli. Info box o výšce 587 px (okno 768)
potřebuje celou výšku pro sekce desky. Odpovídá Revitu a AutoCADu.

## 4. Varianta B – karta v info boxu

Obrázky „Varianta B“ (dva).

- Řádek příkazů se nemění. Nahoře v info boxu je **karta režimu** (rámeček `--accent`, podklad `--accent-soft`):
  popisek a název skupiny, řádek Přidat vybrané / Odebrat, řádek Zrušit / Hotovo. Pod ní seznam Prvky skupiny.
- Po výběru prvku uvnitř se karta **smrskne na jeden řádek**: odkaz zpět se jménem skupiny, Zrušit, Hotovo.
  Přidat a Odebrat v tu chvíli vidět nejsou.

Slabiny B: karta bere výšku sekcím vybraného prvku, mění tvar podle výběru a Odebrat je až po kroku zpět.

## 5. Menu pracovní desky

Obrázky „Deska vybraná ze seznamu“, „Pracovní deska – spoj klikem na značku“, „Pracovní deska – sekce“.

Info box desky = hlavička (ikona, „Pracovní deska PD2“, pod ní „ve skupině · 2 kusy“) a pět řádků sekcí podle
příručky, kap. 5. Otevřená je vždy jedna. Sekce obsahují jen to, co deska umí dnes (E4e, E4f).

| Sekce | Souhrn v řádku | Obsah |
|---|---|---|
| Rozměr a přesah | „tl. 38 mm · přesah vpředu 20 mm“ | Tloušťka; čtyři přesahy kolem obrázku desky (vzadu nahoře, vpředu dole, vlevo, vpravo); věta „Horní líc 908 mm nad podlahou – podle skříněk pod deskou.“ |
| Spoje | „roh na pokos · 2 kusy“ | obrázek obrysu desky s očíslovanými značkami; řádek na spoj: číslo, „Roh u S1“ / „T u S8“, výběr druhu; rovné spoje jako řádky „Rovný, 1 200 mm zleva“ s ×; akce Přidat rovný spoj |
| Rohy | „ostré“ / „1 zaoblený R 50“ | obrázek obrysu s body v rozích, klik vybere roh; pole Poloměr; akce Zaoblit všechny volné rohy, Ostré rohy |
| Výřezy | „dřez, obdélník“ | řádky výřezů; výřez od předmětu má zámek a text „od předmětu Dřez D1“, ruční má ×; akce Přidat výřez |
| Materiál a označení | „Dub přírodní · PD2 · nový“ | tlačítko se vzorkem materiálu, Označení, Název, Stav |

**Značka spoje ve výkresu.** U vybrané desky je v každém rohu do L a v každém T kolečko 26 px (rám `--accent`,
ikona spoje). Levý klik otevře nabídku „Spoj v rohu u skříňky S1“ se čtyřmi řádky s obrázkem: Bez spoje – jeden
kus, Na pokos, Na tupo – končí tahle řada, Na tupo – končí druhá řada; platný má zatržítko. V T chybí Na pokos.
Pravé tlačítko na desce › Spoj otevře totéž. Značka je v půdorysu i ve 3D.

## 6. Okolí při úpravě skupiny

Obrázek „Okolí při úpravě skupiny – dnes a návrh“.

- **3D:** tělesa mimo skupinu plná, jednou šedou (světlý motiv plochy `#e9ebee` / `#dcdfe4` / `#cfd3d9`, hrany
  `#a9afb9`; tmavý motiv `#3b414c` / `#333945` / `#2c313b`, hrany `#5c6474`), bez materiálu, vzoru a nátěru.
  Skupina zůstává v barvách.
- **Půdorys a řez:** kresba mimo skupinu jedním šedým perem (`#b4bac4`, tmavý motiv `#555d6c`), bez výplní a šraf.
- Barvy patří do `theme.css` jako nové proměnné (návrh `--edit-rest`, `--edit-rest-edge`, `--edit-rest-pen`).

**Odhad ceny: levné, zhruba půl dne i s testy.**

- 3D: `editedSolids` v `view3d/reveal.ts` dnes nastaví krytí 0,18. Nově nastaví barvu, `materialId: null` a krytí 1
  (stejně, jako to dělá `revealSolids` pro „ostatní“).
- K tomu dvě místa, která barvu a vzor doplňují podle prvku a pro okolí se musí přeskočit:
  `view3d/surface-colors-3d.ts` (nátěry ploch) a `view3d/surface-pattern-lines.ts` (vzory obkladů).
- Nejistota: barva hran. Pokud prohlížeč 3D kreslí hrany jednou barvou pro všechna tělesa, zůstanou hrany okolí
  tmavé; i tak je výsledek čitelný. Šedé hrany by pak byly úprava navíc.
- Půdorys a řez: `drawEdited` v `render/screen-layers.ts` dnes kreslí okolí s krytím 0,25. Nově ho pošle přes
  hotovou šedou kresbu trasování (`traceDrawing`, jádro `trace/look.ts`). Řez volá stejnou funkci.

## 7. Prvek makety × kde v kódu

| Prvek makety | Kde v kódu | Co se mění |
|---|---|---|
| Plovoucí lišta Upravit skupinu | `ui/GroupDialogs.tsx` (`EditBar`), `styles/groups.css` | zrušit; okno názvu skupiny zůstává |
| A: karta Úprava skupiny v řádku příkazů | `ui/layout/CommandRow.tsx`, `ui/layout/command-row-defs.ts` | nová část řádku, vidět jen při `groupUi(s).edit`; nepodléhá schování pod „⋯“ |
| A: Přidat, Odebrat, Hotovo, Zrušit | `session/groups.ts` (`editMembers`, `finishEdit`) | funkce beze změny, jen nové místo tlačítek |
| B: karta režimu a její jednořádková podoba | `ui/infobox/InfoContent.tsx`, nový díl vedle `GroupInfo.tsx` | jen ve variantě B |
| Rámeček a štítek režimu ve výkresu | plocha výkresu a 3D okno (`view3d/View3DWindow.tsx`), štítek pohledu | nový štítek vedle dnešního |
| Info box skupiny: Upravit skupinu, sekce | `ui/infobox/GroupInfo.tsx` | přestavět na sekce (příručka kap. 5): Prvky skupiny, Umístění, Kopie a propojení |
| Seznam Prvky skupiny | `ui/infobox/GroupInfo.tsx`, `leafMembers` (jádro), `selectIds` v `session/groups.ts` | nový seznam; klik = výběr jednoho prvku jako Tab + klik |
| Odkaz zpět „‹ Skupina …“ | `ui/infobox/InfoContent.tsx` | nový řádek nad info boxem prvku, když prvek patří do skupiny |
| Info box v režimu úpravy bez výběru | `ui/infobox/InfoContent.tsx` | ukázat skupinu se seznamem prvků |
| Sekce desky | `ui/worktop/WorktopInfo.tsx`, `ui/worktop/WorktopJunctions.tsx`, `ui/cutout/CutoutList.tsx` (větev `nahledy/e4f`) | pole přeskupit do pěti sekcí; příkazy `worktop.update` a `worktop.setJunction` beze změny |
| Obrázek obrysu desky se značkami | nový díl; obrys z `worktopOutlines` (jádro) | přesahy kolem obrázku, značky spojů, body rohů |
| Značka spoje ve výkresu a nabídka | `interaction/tools/select/worktop-ops.ts`, `worktopJunctionEnds` (jádro), nabídka `ui/kit/Menu.tsx` | nové; volba spustí `worktop.setJunction` |
| Okolí šedé ve 3D | `view3d/reveal.ts` (`editedSolids`), `surface-colors-3d.ts`, `surface-pattern-lines.ts` | kap. 6 |
| Okolí šedé v půdorysu a řezu | `render/screen-layers.ts` (`drawEdited`), `ui/section/section-paint.ts` | kap. 6 |
| Nápověda ve stavovém řádku | texty nástroje Výběr a režimu úpravy | nové věty z kap. 2, bod 7 |
| Pravidla | `docs/pravidla-interakce-bim-light.md`, Skupiny prvků 3 a 6 | po schválení doplnit seznam prvků a místo ovládání |

## 8. Rozhodl Fable

1. Režim Upravit skupinu zůstává i s klávesami: dvojklik, Hotovo, Zrušit, jeden krok Zpět. Mění se jen místo
   ovládání.
2. V režimu úpravy bez výběru ukazuje info box jen seznam prvků; Umístění a Kopie a propojení jsou vidět
   u vybrané skupiny mimo režim.
3. Seznam prvků má první čtyři řádky a „další N“; v režimu úpravy je celý.
4. Tlačítka Přidat a Odebrat v kartě A mají krátký text; celé znění je v bublině.
5. Nové prvky ovládání jsou jen dva: karta režimu a značka spoje. Ostatní je z dílů příručky.

**Předpoklad k ověření při kódu:** prvek vybraný Tabem jde v info boxu upravovat i mimo režim úpravy. Pokud to
dnes u desky neplatí, patří to k této funkci. U propojené skupiny info box napíše, že se změna projeví ve všech
instancích.

## 9. Co maketa neřeší

- Nové schopnosti desky (hrana, zástěna, profil čela) – sekce ukazují jen dnešní vlastnosti.
- Úprava skupiny ve skupině a vyloučení prvku z instance (Del na prvku vybraném Tabem) – beze změny.
- Info box skříňky a odkládací desky uvnitř skupiny – dostanou jen odkaz zpět.

## 10. Otázka ke schválení

Varianta A (karta v liště příkazů), nebo B (karta v info boxu)?
