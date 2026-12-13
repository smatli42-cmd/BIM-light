# Návrh: vrstvy jako strom kategorií a podkategorií (2026-12-12, otázka rozhodnuta uživatelem)

Zadání uživatele (2026-12-12): „když si nakreslím řez, tak jeho značka není vidět. Chci, aby v projektu
vidět byla, ale aby se potom v pohledu dala skrýt v hladinách. To předpokládá do hladin přidat kategorie,
třeba do předmětů stoly, židle, květiny atd. Značka řezu je popiska (pak v popiskách budou jejich jednotlivé
druhy) nebo nevím, co to přesně je, to zjisti, jak to má Revit nebo Archicad. Aby se dalo dobře ovládat, co
má být vidět a co ne.“

Pojmy: **vrstva** = to, čemu uživatel říká hladina (panel Vrstvy, Archicad *Layer*); **kategorie** = druh
věci (stěny, nábytek, kóty; Revit *Category*); **podkategorie** = jemnější dělení uvnitř kategorie (židle,
stoly; Revit *Subcategory*); **skupina anotací** = dnešní anotační vrstva podle účelu (Kóty a popisky –
studie / DSP / PPS, základ 28); **kombinace vrstev** = uložený stav všech vrstev pod názvem; je nezávislá na stylu (pokyn uživatele
13. 12. 2026, kap. 8), styl nese jen výchozí kombinaci a pohled si může vybrat jinou.

## 0. Návrh v pěti větách

1. Panel Vrstvy se změní na **strom**: kategorie → podkategorie, u každého řádku oko a zámek, rozbalení
   a hledání (Revit *Visibility/Graphics*, Archicad 26+ složky hladin).
2. **Anotace dostanou vlastní kategorie** jako v Revitu: Značky řezů, Značky pohledů, Kóty, Výškové kóty,
   Popisky (po druzích), Texty, Kresba 2D. Značka řezu tedy **není popiska**, je to samostatná kategorie
   anotací (Revit *Sections*), kterou jde skrýt bez skrytí ostatních anotací.
3. Dnešní **skupiny anotací zůstávají** jako druhá osa (podle účelu: studie / DSP / PPS / Nábytek). Anotace je
   vidět, když je vidět **její kategorie i její skupina**.
4. **Předměty** se dělí podle šablony (Židle a křesla, Stoly, Sedačky, Lůžka, Úložný nábytek, Rostliny…),
   importované podle kategorie v souboru; vlastní podkategorie si uživatel přidá a přiřadí typu předmětu.
5. **Výchozí stav: vše vidět**, i nově přidaná podkategorie; skrývá se v kombinaci vrstev (kap. 8) nebo jen
   v pohledu, pravým tlačítkem „Skrýt v pohledu › kategorii“ a přes AI stejně jako myší.

## 1. Proč značka řezu není vidět (zjištění)

- Na `main` se značka řezu v půdorysu kreslí ve Studii, Projektu i Elektru (ověřeno: nový řez
  `section.create` → v každém stylu 5 čar „značka řezu“). Řídí ji **skupina anotací „Řezy a pohledy“**
  (`ann-sections`), viditelná ve všech stylech.
- **Příčina:** v náhledu `nahledy/interier` má nová sada **Nábytek** skupinu „Řezy a pohledy“ skrytou
  (test „v Nábytku skryté řezy a výškové kóty“). Ta skupina ale nese **všechno** kolem řezů: značky řezů
  v půdorysu, výškové a délkové kóty v řezu, popisy skladby. Kdo chtěl v Nábytku skrýt výškové kóty řezů,
  skryl tím i značky řezů. Přesně to je chyba „jedna vrstva = moc různých věcí“, kterou řeší tento návrh.
- Další dvě místa, kde značka „chybí“, a patří sem: **pohled (fasáda) nemá v půdorysu značku vůbec**
  (`section/mark.ts`, nástroj Řez to hlásí jen toastem) a řez s **rozsahem výšky** se kreslí jen
  v podlažích, která protíná (správně, jako Revit).
- **Hned (bez čekání na návrh):** session interiéru by v sadě Nábytek neměla skrývat celou skupinu
  `ann-sections`, dokud nevznikne kategorie Výškové kóty (H1). Ohlásí koordinátor.

## 2. Jak to dělá praxe (průzkum)

### 2.1 Revit

- **Visibility/Graphics (VG / VV)** má karty Modelové kategorie, Kategorie anotací, Importované, Filtry,
  Revit Links, Worksets. Seznam je **strom kategorie → podkategorie** se zaškrtávátkem u každé; vypnutá
  kategorie skryje i podkategorie. Nahoře „Filter list“ podle profese a od **Revitu 2022.1 hledání** (stačí
  část názvu, hledá i v podkategoriích, jen na aktuální kartě).
  [VG](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-CFE335EC-D17A-447C-999D-4D2E91C62C77.htm),
  [hledání 2022.1](https://help.autodesk.com/cloudhelp/2022/ENU/Revit-WhatsNew/files/GUID-3F99BF01-3952-456E-B372-A4D5883EAAFC.htm)
- **Kategorie jsou pevné** (přes 100 modelových); pro interiér Furniture, Furniture Systems, Casework
  (skříně na míru), Planting (rostliny), Specialty Equipment, Plumbing a Lighting Fixtures, Entourage.
  **Vlastní podkategorie ano** (editor rodiny › Object Styles), **vlastní kategorie ne** (dlouholeté přání).
  [podkategorie](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-8C1F9882-E4AB-4E03-A735-8C44F19E194B.htm),
  [přání vlastních kategorií](https://forums.autodesk.com/t5/revit-ideas/new-categories-or-possibility-create-custom-categories/idi-p/8361913)
- **Anotace mají každá svou kategorii:** Sections (značky řezů), Elevations (značky pohledů), Callouts,
  Grids, Levels, Dimensions, Spot Elevations (výškové kóty), Text Notes; **popisky (tagy) zvlášť po druzích**
  – Door Tags, Window Tags, Room Tags, Furniture Tags, Multi-Category Tags.
- **Značka řezu** je vidět v půdorysu, pohledu i jiném řezu, kterým řez prochází; má volbu **„Hide at scales
  coarser than“** (v hrubším měřítku zmizí).
  [značka řezu](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-0191EE82-E7A3-43EE-9BB9-B8A4D8CC4721.htm)
- **Skrytí v jednom pohledu:** pravé tlačítko › *Hide in View › Elements / Category*; dočasně HH / HI
  (prvek), **HC / IC (kategorie)**, HR vše zpět; žárovka *Reveal Hidden* ukáže skryté barevně.
  [dočasné skrytí](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-A5E51D5E-8E18-4834-8A2F-8B4E3E6379A1.htm)
- **Filtry** (kategorie + pravidlo nad parametrem) dělají viditelnost i grafiku; pořadí rozhoduje, ale
  skrytí kterýmkoli filtrem vyhrává.
  [filtry](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-87A63C25-99A6-428D-A0FF-112E4FC9C3D7.htm)
- **Praxe – židle vs. stoly:** v Revitu se většinou **nedělí podkategoriemi, ale filtrem** podle názvu rodiny
  nebo parametru („Loose / Fixed“), protože stažené rodiny mají nejednotné podkategorie.
  [fórum: fitted vs loose](https://forums.autodesk.com/t5/revit-architecture-forum/fitted-vs-loose-furniture/td-p/11187237)

### 2.2 Archicad

- **Hladina** má zobrazit / skrýt, zamknout, 3D plně / drátově a číslo průnikové skupiny. **Kombinace hladin**
  = pojmenovaný stav všech hladin, uložený pohled nese jednu.
  [hladiny](https://help.graphisoft.com/AC/28/INT/_AC28_Help/025_Attributes/025_Attributes-5.htm),
  [kombinace](https://help.graphisoft.com/AC/27/INT/_AC27_Help/025_Attributes/025_Attributes-6.htm)
- **Od Archicadu 26 mají hladiny víceúrovňové složky**: klik na složku nastaví všechny hladiny v ní, smíšený
  stav má zvláštní ikonu, seznam jde zobrazit stromem nebo plochý; je i hledání.
  [novinky AC26](https://help.graphisoft.com/AC/26/INT/_AC26_Help/005_NewFeatures/005_NewFeatures-2.htm),
  [složky hladin](https://community.graphisoft.com/t5/Modeling/Layers-Folder-view/td-p/581070)
- **Značka řezu a pohledu leží na hladině, kterou uživatel zvolí v nastavení řezu** (stejně jako u nás
  „Vrstva značky“); popisky mají své hladiny. Uživatelé si stěžují, že značky nejdou oddělit podle fáze.
  [fórum](https://community.graphisoft.com/t5/Project-data-BIM/separate-layers-for-Section-markers-in-Renovation-projects/td-p/289356)
- Vedle hladin: **Model View Options** (např. značky oken a dveří, otevírání) a **grafické přepisy**
  (pravidla podle kritérií, vyšší vyhrává).
  [přepisy](https://help.graphisoft.com/AC/28/INT/_AC28_Help/050_ViewsVB/050_ViewsVB-139.htm)

### 2.3 Praxe a normy

- **Počty:** Revit pevně přes 100 kategorií, architekt reálně používá asi 20–30 (odhad); kancelářská šablona
  Archicadu pro bydlení **asi 65 hladin a 50 kombinací**. Rada praktiků: co nejméně vrstev, jasné názvy.
  [Graphisoft](https://graphisoft.com/us/?p=111386),
  [fórum: kolik hladin](https://community.graphisoft.com/t5/Project-data-BIM/How-many-layers-do-you-use/td-p/49929/page/2)
- **Co se v praxi nejčastěji skrývá:** značky řezů, pohledů a výřezů v prezentačních výkresech a pohledech
  interiéru; volný nábytek ve stavebních výkresech; popisky po druzích; kóty a značky oken v jiných
  výkresech. [fórum Revit](https://forums.autodesk.com/t5/revit-architecture-forum/how-to-hide-different-elevation-and-sections-tags-on-plan/m-p/8738128)
- **Norma pojmenování vrstev:** ČSN EN ISO 13567-1, -2 (profese · prvek · zobrazení · stav). Bereme z ní
  jen myšlenku „prvek ≠ zobrazení“; kódy pro architekta nepoužíváme.
  [ISO 13567](https://www.iso.org/standard/70181.html)

### 2.4 Co si bereme

| Potřeba | Vzor | U nás |
|---|---|---|
| kategorie → podkategorie, oko u obou, vypnutý rodič skryje děti | Revit VG, Archicad 26 složky | strom vrstev (4.1) |
| anotace po druzích (řezy, kóty, výškové kóty, popisky po druzích) | Revit kategorie anotací | kategorie Anotace (4.3) |
| anotace podle účelu (studie / DSP / PPS) | Archicad hladiny kót | **dnešní skupiny anotací zůstávají** (4.4) |
| židle vs. stoly | Revit filtr podle parametru, Archicad hladina | podkategorie **automaticky podle šablony** (4.2), filtr = pravidlo (4.7) |
| vlastní podkategorie | Revit Object Styles | ano, pod pevnou kategorií (4.2) |
| hledání | Revit 2022.1 | ano, přes celý strom, i v anotacích (4.5) |
| skrýt kategorii v jednom pohledu, dočasně | Revit Hide in View › Category, HC | pravé tlačítko (4.7) |
| značka řezu v hrubém měřítku pryč | Revit Hide at scales coarser than | později (H4) |

## 3. Stav v BIM-light

- **Vrstva** (`style/types.ts` `Layer`): `kind: 'category'` = modelová vrstva se seznamem kategorií
  (Stěny a sloupy = `wall`, `column`, `curtain-wall`…), `kind: 'annotation'` = skupina anotací. Výchozí
  vrstvy v `style/presets/layers.ts`: 10 modelových (Stěny a sloupy, Okna, Dveře, Desky, Střechy, Schodiště
  a zábradlí, Místnosti, Nábytek, Situace, Značky) + Elektro a skupiny Kresba 2D, Kóty a popisky – studie /
  DSP a PPS / PPS; společné `ann-sections` „Řezy a pohledy“ a dřívější `ann-levels`.
- Prvek do vrstvy **nepřiřazuje uživatel**: modelový podle kategorie z registru druhů (`view/item-layer.ts`),
  anotace podle své `annotationLayerId`. Kategorie jsou pevné (`model/categories.ts`, blízké IFC).
- **Stav vrstvy v pohledu** (`view/effective.ts` `layerState`): místní úprava pohledu, jinak kombinace vrstev
  stylu, jinak vidět. Panel Vrstvy je **plochý seznam** s okem, zámkem a hledáním; v režimu „upravit
  kombinaci“ (✎ u stylu) píše do kombinace stylu.
- **Co je vidět** (`DrawingParts`, `view.setParts`): podprvky kresby po skupinách (okna a dveře, razítko
  místnosti…) – jiný mechanismus než vrstvy.
- **Skrytí prvků:** trvale `view.hideElements` (Revit Hide in View › Elements), dočasně Alt+H / Alt+I
  (`view.hideTemporary`). Skrytí kategorie v pohledu dnes jen přes panel Vrstvy.
- **Pravidla grafiky** (patro 3) umí podmínku na kategorii, typ, materiál, fázi… a efekt `visible: false`.
- **Nábytek:** jedna vrstva „Nábytek“ (`furniture`) nese skříně na míru i předměty. Předměty
  (`nahledy/predmety`) mají typ se šablonou: `chair`, `armchair`, `sofa`, `cornerSofa`, `table`,
  `coffeeTable`, `desk`, `bed`, `nightstand`, `dresser`, `tvStand`; druh `furniture | accessory | fixture`;
  import GLB (P5) nese pole `kategorie`.
- **Anotace v registru druhů** (`rules/kinds-annot.ts`): kóta, výšková kóta v půdorysu, značka typu stěny,
  2D kresba, řez / pohled, výšková a délková kóta v řezu, popis skladby.

## 4. Návrh

### 4.1 Strom vrstev

Vrstva dostane **rodiče** a **pravidlo, co do ní patří**. Kořeny jsou dnešní modelové vrstvy (kategorie)
a nová kořenová kategorie **Anotace**; podkategorie se plní **automaticky** podle druhu prvku, šablony nebo
položky kresby – prvky se do vrstev ručně nepřiřazují (zůstává zásada dneška). Prvek patří do **nejužší**
podkategorie, která na něj sedí; nesedí-li žádná, patří rovnou kategorii.

**Viditelnost:** prvek je vidět, když je vidět jeho podkategorie **i všichni její rodiči**; u anotace navíc
její skupina anotací. Zámek stejně (zamčený rodič zamkne děti).

### 4.2 Výchozí strom modelových kategorií

| Kategorie (dnešní vrstva) | Podkategorie (★ nové) | Čím se plní |
|---|---|---|
| Stěny a sloupy | Stěny · Sloupy · Lehké obvodové pláště | kategorie prvku |
| Okna | Okna · Střešní okna · Niky a prázdné otvory | druh, kategorie |
| Dveře | – | |
| Desky | Desky · Podlahy a podhledy (povrchy) · Spárořez | kategorie, položka kresby |
| Střechy | Střechy · Krov · Vikýře | druh |
| Schodiště a zábradlí | Schodiště · Zábradlí | kategorie |
| Místnosti | – (razítko je v Anotace › Popisky) | |
| **Nábytek** | **Skříně na míru** · **Předměty** › (viz níže) | druh `cabinet` / `item` |
| Situace | Terén · Zemní práce | kategorie |
| Značky | – | |
| Elektro | podle dnešních skupin značek elektra (zásuvky, světla, vypínače…) | typ prvku elektra |

**Předměty › podkategorie podle skupiny šablon** (tabulka je data v jádře, ne kód kreslení):

| Podkategorie | Šablony a zdroje |
|---|---|
| Židle a křesla | `chair`, `armchair` |
| Stoly | `table`, `coffeeTable`, `desk` |
| Sedačky | `sofa`, `cornerSofa` |
| Lůžka | `bed` |
| Úložný nábytek | `nightstand`, `dresser`, `tvStand` |
| Doplňky (koberce, svítidla, dekorace) | druh `accessory` (I2) |
| Rostliny | doplněk s kategorií „rostlina“ (I2, import) |
| Zařizovací předměty | druh `fixture` (I3: umyvadlo, WC, vana) |
| Importované bez kategorie | import P5, když pole `kategorie` chybí nebo neodpovídá žádné podkategorii |

- Importovaný model jde do podkategorie podle pole `kategorie` z návrhu volného nábytku 4.11 (`zidle` →
  Židle a křesla, `rostlina` → Rostliny…).
- **Vlastní podkategorie:** uživatel ji přidá pod kterýkoli uzel Předmětů nebo Nábytku (např. „Jídelní
  židle“, „Kancelářský nábytek“). Přiřazuje se **typu předmětu** v jeho nastavení (pole „Vrstva“), ne kusu –
  jako Revit (podkategorie patří rodině) a IFC (`PredefinedType` na typu).
- Výchozí podkategorie (Stěny, Sloupy…) jde přejmenovat, ne smazat; vlastní jde smazat (prvky se
  vrátí do rodiče).

### 4.3 Kategorie Anotace (★ nová kořenová kategorie)

| Podkategorie | Co do ní patří (registr druhů) | Revit |
|---|---|---|
| **Značky řezů** | `section` s `kind: 'section'` v půdorysu (a později v jiných řezech) | Sections |
| **Značky pohledů** | `section` s `kind: 'elevation'` (značka fasády v půdorysu – H4) | Elevations |
| Kóty | `dimension`, `sectionDim` | Dimensions |
| Výškové kóty | `planLevelDim`, `levelDim` | Spot Elevations |
| **Popisky** › Razítko místnosti · Popis okna a dveří · Značka typu stěny · Popis skladby · Popis schodiště · Popis předmětu | `tag`, `compositionTag`, položky kresby místnosti, oken, schodiště; popis předmětu (P-etapy) | Room / Door / Window / Furniture Tags |
| Texty | text 2D kresby (`drafting/text.ts` z interiéru) | Text Notes |
| Kresba 2D | čáry a šrafy 2D kresby | Detail Items, Lines |

- **Značka řezu není popiska.** Popiska (tag) popisuje prvek a jde s ním; značka řezu je samostatný prvek,
  odkaz na jiný pohled. Proto vlastní podkategorie hned pod Anotace, jako v Revitu.
- Popisky, které jsou dnes **položkou kresby** (razítko místnosti, popis okna v „Co je vidět“), mají v stromu
  řádek, který **ovládá tutéž položku** (`view.setParts`) – jeden údaj, dvě místa, kde ho přepnout. „Co je
  vidět“ pod panelem zůstává pro podrobnosti (otevírání, nadpraží…).

### 4.4 Dvě osy anotací: kategorie × skupina anotací

```
                     Studie   DSP a PPS   PPS   Nábytek   Řezy a pohledy (společná)
Kóty                   ●         ●         ●       ●            ●
Výškové kóty           ●         ●         ●       ●            ●
Značky řezů                                                     ●
Popisky › …            ●         ●         ●       ●            ●
```

- **Kategorie** říká *co to je* (Revit), **skupina** *k čemu to patří* (Archicad hladina kót, základ 28).
  Anotace je vidět, když jsou vidět obě. Sada Nábytek tak skryje **Výškové kóty** a značky řezů nechá.
- Panel ukazuje skupiny anotací pod stromem v samostatném oddílu **„Skupiny anotací“** (dnes jsou promíchané
  s vrstvami). Do skupiny se kreslí jako dnes (aktivní skupina pohledu).
- Skupina „Řezy a pohledy“ zůstává (značky řezů a anotace v řezech do ní spadají); styl ji už nemá důvod
  skrývat.

### 4.5 Panel Vrstvy

```
Vrstvy · Studie (upraveno)            [× Zrušit úpravy]
[🔍 Hledat…                ]  [Rozbalit vše] [Sbalit]
▾ 👁 🔓 Stěny a sloupy
▸ 👁 🔓 Okna
▾ ◐ 🔓 Nábytek                                   ← smíšený stav: některé děti skryté
     👁 🔓 Skříně na míru
   ▾ ◐ 🔓 Předměty
        👁 🔓 Židle a křesla                (12)
        –  🔓 Stoly                          (3)   ← skrytá jen v tomto pohledu (modrá tečka)
        👁 🔓 Rostliny                       (0)   ← prázdná = šedě
        + Přidat podkategorii
▾ 👁 🔓 Anotace
     👁 🔓 Značky řezů
     👁 🔓 Značky pohledů
     👁 🔓 Kóty
     👁 🔓 Výškové kóty
   ▸ 👁 🔓 Popisky
──── Skupiny anotací ────  (aktivní ✎ = kam jde nová kóta)
     👁 🔓 ✎ Kóty a popisky – studie
     –  🔓   Kóty a popisky – DSP a PPS
     👁 🔓   Řezy a pohledy
```

- **Oko u rodiče** přepne celou větev; smíšený stav ◐ (jako Archicad 26). Klik na ◐ = vše vidět.
- **Alt+klik na oko** = „jen tato“ (izolovat větev, ostatní kategorie skrýt; Revit IC trvale) – zrušit Zpět
  nebo „× Zrušit úpravy“.
- **Hledání** filtruje celý strom (i Anotace a skupiny), zobrazí shody s jejich rodiči rozbalené; hledá
  i podle synonym (hladina, tag, popiska, značka). Prázdné pole = poslední rozbalení.
- **Počet prvků** v podlaží pohledu u podkategorií; prázdné šedě (nepřekážejí, ale jsou vidět).
- **Modrá tečka** u řádku = místní úprava pohledu oproti stylu (navazuje na „upraveno oproti stylu“, SP2).
- Rozbalení si pamatuje rozhraní (ne model).
- Ve **3D** okně stejný strom, oddíl Anotace a Skupiny anotací se nezobrazí.
- V režimu **„upravit kombinaci“** (✎ u stylu v Nastavení zobrazení) stejný strom, píše do kombinace stylu.

### 4.6 Výchozí stav

- **Vše vidět.** Stav, který kombinace vrstev nemá, je „vidět“ – nově přidaná podkategorie (i vlastní nebo
  z importu) je tedy vidět ve všech stylech a pohledech, dokud ji někdo neskryje.
- Značky řezů **vidět ve všech výchozích sadách** (Studie, Projekt, Elektro, Nábytek); skrýt jdou v pohledu
  nebo ve vlastním stylu. Značky pohledů stejně.
- Výchozí sady skrývají jen to, co dnes (Elektro skrývá stavební anotace, Studie / Projekt skupiny druhých);
  návrh výchozí vzhled nemění.

### 4.7 Vztah ke „Skrýt v pohledu“, Alt+H a pravidlům grafiky

Pořadí (od nejsilnějšího): **dočasné skrytí** (Alt+H / Alt+I, tyrkysový rámeček) → **skryté prvky v pohledu**
(`hideElements`) → **vrstva / kategorie** (pohled, jinak styl) → **pravidla grafiky**. Co je skryté vyšším,
nižší nezobrazí (Revit: filtr neukáže prvek ve skryté kategorii).

- **Pravé tlačítko na prvku › Skrýt v pohledu ›** *Prvek* (dnes) · ★ *Kategorii „Židle a křesla“* ·
  ★ *Kategorii „Předměty“* (celá cesta stromu, nabídne podkategorii i rodiče). Skrytí kategorie = místní
  úprava pohledu (`view.setLayerState`), stejné jako oko v panelu.
- ★ **Dočasně skrýt / izolovat kategorii** (Revit HC / IC) v témže menu; žádná nová klávesa (Alt+H dál
  pro prvky). Alt+R / „zobrazit vše“ vrací i to.
- **Pravidla grafiky:** podmínky dostanou vlastnost **`vrstva`** (podkategorie včetně rodičů) – „Předměty
  šedě, jen Židle a křesla černě“, nebo skrýt podle parametru („nábytek s profesí interiér“). Kategorie řeší
  *co* je vidět, pravidla *jak* a *podle vlastnosti* (Revit filtry). Grafiku podle podkategorie zatím jen
  přes pravidlo (ne nový sloupec stylu).
- **„Proč to není vidět“:** info o prvku (a dotaz AI) řekne, co ho skrývá: „skrytá podkategorie Stoly v tomto
  pohledu“ / „skupina anotací PPS skrytá ve stylu Studie“ / „pravidlo X“ (navazuje na „proč“ funkce grafiky,
  základ 11).

### 4.8 Ovládání přes AI (základy 6, 15)

| Příkaz / dotaz | Co dělá |
|---|---|
| `view.setLayerState`, `view.setLayerStates`, `layerCombination.setStates` (dnešní) | fungují pro každý uzel stromu beze změny parametrů; děti stav rodiče dědí při kreslení, nepřepisují se |
| ★ `layer.create { parentId, name }` | vlastní podkategorie (jen pod Nábytkem / Předměty a pod Anotace › Popisky) |
| ★ `layer.rename`, `layer.delete { layerId }` | smazat jde jen vlastní; prvky a typy se vrátí do rodiče |
| ★ `itemType.setLayer { typeId, layerId \| null }` | typ předmětu do vlastní podkategorie (null = podle šablony) |
| ★ `view.hideCategoryOf { viewId, elementIds, level: 'leaf' \| 'parent' }` | „Skrýt v pohledu › kategorii“ jedním příkazem |
| ★ `view.hideTemporaryCategory { viewId, layerIds, isolate }` | dočasné skrytí / izolace kategorie |
| ★ dotaz `layers.tree { viewId? }` | strom: klíč, název, rodič, druh, stav v pohledu a jeho zdroj (pohled / styl), počet prvků |
| ★ dotaz `element.visibility { viewId, elementId }` | cesta vrstev prvku a co ho případně skrývá („proč“) |

Krok ve scénáři AI: „skryj v pohledu Půdorys 1.NP stoly a značky řezů, nech židle“ → `layers.tree` →
`view.setLayerStates` → kontrola kresby.

### 4.9 Formát dat a SCHEMA

```ts
interface Layer {
  id; name; kind: 'category' | 'annotation'; categories: Category[];   // dnes
  parentId?: Id;        // ★ uzel stromu; chybí = kořen
  key?: string;         // ★ stálý klíč výchozího uzlu ('ann.sectionMarks', 'item.seating') – párování
                        //    mezi projekty, šablonami a předlohami stylů (dnes se páruje podle názvu)
  match?: LayerMatch;   // ★ co do podkategorie patří
  custom?: true;        // ★ vlastní podkategorie (jde smazat)
}
type LayerMatch = {
  kinds?: ElementKind[];                     // druh z registru (section, dimension, cabinet, item…)
  sectionKind?: 'section' | 'elevation';
  itemGroups?: string[];                     // skupina šablon předmětů ('seating', 'tables'…)
  itemKinds?: ('furniture' | 'accessory' | 'fixture')[];
  part?: string;                             // položka kresby (razítko místnosti, popis okna)
};
// ItemType: ★ layerId?: Id   (vlastní podkategorie typu; chybí = podle šablony)
```

- **Vlastní kategorie (kořen) uživatel nezakládá** – jako Revit; kořeny jsou pevné a blízké IFC (základ 1).
- **SCHEMA_VERSION +1** (vývojová fáze: bez migrace). Výchozí uzly se doplní při otevření projektu stejně jako
  dnes skupina „Řezy a pohledy“ (`withSectionLayer`) – doplnění chybějících výchozích položek, ne migrace.
- **Kombinace vrstev beze změny tvaru:** `states` dál `{ [layerId]: { visible, locked } }`; chybějící = vidět.
- Šablona projektu a „Převzít nastavení“ (SP3, SP4) přenesou strom; párování podle `key`, vlastní podle názvu
  a rodiče.
- Velikost: strom a pravidlo shody v novém `style/layer-tree.ts`, výchozí uzly v `presets/layer-tree.ts`,
  panel rozdělit na `LayersPanel` + `LayerTree` (limit 250 řádků).

### 4.10 Nápověda, ukázka, testy

- Scéna `?ukazka=hladiny-kategorie`: obývák s židlemi, stolem, sedačkou, skříní, dvěma řezy a pohledem;
  uložený pohled „Prezentace“ se skrytými značkami řezů a stoly.
- Nápověda `vrstvy.md` (strom, oko rodiče, skupiny anotací, Skrýt v pohledu › kategorii).
- Testy „navrh-hladiny-kategorie 4.x: …“: skrytý rodič skryje děti; nová podkategorie vidět; značka řezu
  vidět ve všech výchozích sadách; anotace = kategorie ∧ skupina; předmět podle šablony a podle typu;
  pravidlo s vlastností `vrstva`; AI scénář; e2e klikem (rozbalit, skrýt Stoly v pohledu, hledat „řez“).

## 5. Etapy

Přepínač `?flags=hladiny-kategorie`; formát dat se mění, proto náhled `nahledy/hladiny-kategorie`.

| Etapa | Obsah | Odhad | Závisí na |
|---|---|---|---|
| **H1 – strom a anotace** | `parentId`, `key`, `match`; výchozí podkategorie modelu (4.2 bez Předmětů) a celá Anotace (4.3 bez Značek pohledů); viditelnost po cestě a ∧ skupina; panel stromem (oko, ◐, rozbalení, hledání, počty, modrá tečka, oddíl Skupiny anotací); režim úpravy kombinace; `layers.tree`; scénář AI; SCHEMA +1. Sada Nábytek přejde ze skrytí `ann-sections` na skrytí Výškových kót. | 1 den | sloučení `nahledy/interier` (sada Nábytek, texty 2D) |
| **H2 – předměty po druzích** | Předměty › podkategorie podle šablon, doplňky, rostliny, zařizovací, importované; vlastní podkategorie (`layer.create/rename/delete`), `itemType.setLayer`, pole Vrstva v nastavení typu. | 0,5–1 den | předměty P1/P2 na `main` |
| **H3 – skrýt kategorii a pravidla** | Pravé tlačítko › Skrýt v pohledu › kategorii, dočasně skrýt / izolovat kategorii, Alt+klik izolace; vlastnost `vrstva` v pravidlech; „proč není vidět“ v info a `element.visibility`. | 0,5 den | H1 |
| H4 – značky pohledů a měřítko (později) | Značka pohledu (fasády) v půdorysu; značky řezů v jiných řezech a pohledech; „skrýt v měřítku hrubším než“ u řezu. | 1 den | H1 |

Kolize: H1 sahá do `style/presets/*` a panelu Vrstvy – souběžně s interiérem jen po jeho sloučení. H2 sahá
do typů předmětů – až po sloučení předmětů, nebo jako navazující krok session předmětů.

## 6. Rozhodl Code (k potvrzení)

1. **Název zůstává „Vrstvy“** (panel, nápověda); „hladina“ najde hledání i nápověda jako synonymum. Důvod:
   v programu je slovo Vrstvy všude a skladby stěn mají „vrstvy skladby“ jinde – změna názvu by mátla víc.
2. **Kořenové kategorie pevné, podkategorie i vlastní** (Revit). Archicadovské volné hladiny ne: prvky by se
   musely přiřazovat ručně a strom by se v každém projektu lišil (AI i šablony by ho hůř četly).
3. **Dvě osy u anotací** (kategorie × skupina) místo nahrazení skupin: skupiny podle účelu (studie / DSP /
   PPS) jsou schválené (základ 28) a uživatel je používá.
4. **Předměty se dělí automaticky podle šablony**, vlastní podkategorie na typu (ne na kusu).
5. **Vypnutý rodič skryje děti a pamatuje si jejich stav** (zapnutí rodiče vrátí, jak děti byly) – Revit
   i Archicad.
6. **Popisky z položek kresby** ovládá řádek stromu i „Co je vidět“ (stejný údaj); nic se nezdvojuje v datech.
7. **Grafika podle podkategorie jen přes pravidla** (vlastnost `vrstva`), ne nový sloupec stylu – méně míst,
   kde se grafika nastavuje (základ 11).
8. **Žádná nová klávesa** pro skrytí kategorie; menu pravého tlačítka a Alt+klik na oko.
9. **Prázdné podkategorie se ukazují šedě** (ne schované) – uživatel vidí, co jde skrýt dřív, než to nakreslí.

## 7. Rozhodnutí uživatele (2026-12-12)

Otázka „dělit předměty automaticky podle šablony, nebo jen podle vlastních podkategorií?“ je uzavřená.
Uživatel odpověděl: **„Dělit předměty automaticky podle šablony“**. Platí tedy kap. 4.2 a Rozhodl Code 4:
Předměty › Židle a křesla, Stoly, Sedačky, Lůžka, Úložný nábytek, Doplňky, Rostliny, Zařizovací předměty
a Importované bez kategorie podle šablony, druhu nebo pole `kategorie` importu. Vlastní podkategorie lze
přidat a přiřadit typu předmětu. Etapy H1–H3 spustí koordinátor jako nové sessions; H1 až po sloučení
interiéru do `main`.

## 8. Rozhodnutí uživatele (2026-12-13): kombinace vrstev nezávislé na stylu

Rozhodnutí „kombinace vrstev patří stylu“ (kap. 3, 4.5) uživatel 13. 12. 2026 změnil: **kombinace vrstev jsou
nezávislé na stylech** jako v Archicadu a může jich být libovolně. Uložení stavů vrstev nesmí přepsat ani
založit hlavní styl v horní liště (dřívější „Uložit jako styl“ v panelu Vrstvy).

- Pod stromem Vrstev výběr uložených kombinací, „Uložit jako…“, přejmenovat, přepsat a smazat.
- Výběr kombinace přepne stavy vrstev aktivního pohledu a pohled si ji pamatuje: **pohled = styl + kombinace**
  (`View.layerCombinationId`, prázdné = výchozí kombinace stylu). Místní úpravy pohledu (modrá tečka) zůstávají
  nad kombinací.
- **Styl nese výchozí kombinaci** (`Style.layerCombinationId`), takže Elektro a Nábytek po přepnutí stylu dál
  šedí stavbu; pohled si může vybrat jinou.
- Hlavní styly jdou upravit a do šablony se ukládají spolu s kombinacemi (převzetí nastavení, části *Styly*
  a *Kombinace vrstev*).
- AI: `layerCombination.create / rename / save / delete`, `view.setLayerCombination`, dotaz
  `layerCombination.list`. Provedení: etapa H1b, `docs/STAV-hladiny.md`.
