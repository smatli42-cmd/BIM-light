# BIM-light – Maketa: panel Vrstvy (hladiny)

**Stav: hotovo a zapnuto, schváleno uživatelem 2026-12-22 včetně PH1–PH10** (varianta A). Stav
`docs/STAV-zobrazeni.md`. Maketa:
[artifact](https://claude.ai/artifact/7Lm4F2HatYYPuM2noybfuP) – plátno s 19 obrázky: tři srovnávací listy
(dnes × A × B × C), okna programu pro každou variantu (A 7, B 4, C 4) a list dílů s pravidly ovládání.
Kód se dělá přesně podle varianty A; B a C se nedělají.

Zadání uživatele (2026-12-22): tři ikony voleb rovnou před názvem hladiny, nelíbí se šipky na rozbalení stromu,
v normálním zobrazení mají být všechny hladiny zarovnané. Z toho pevně platí:

- tři ikony stavu (**Normální, Šedá, Skrytá**) jsou vidět před názvem každé vrstvy a stav se mění jedním klikem
  bez nabídky,
- ve sbaleném seznamu stojí ikony i názvy všech vrstev pod sebou, ať vrstva podkategorie má, nebo ne,
- strom se rozbaluje jinak než šipkou před okem.

Díly rozhraní jsou z `prirucka-vzhledu.md`, barvy a míry z `apps/web/src/styles/theme.css`. Názvy vrstev jsou
výchozí strom programu (`packages/core/src/style/presets/`), počty prvků jsou vymyšlené.

## 1. Dnešní panel: co umí a co nesmí zmizet

Stav před variantou A (soubory `LayerTree.tsx` a `LayerModeMenu.tsx` už v programu nejsou).

| Co | Jak dnes | V návrzích |
|---|---|---|
| Hlava | „Vrstvy · Studie (upraveno)“, ve 3D „Vrstvy · 3D · …“, u řezu a výkresu obkladu jeho název | beze změny |
| Zrušit úpravy | tlačítko pod hlavou, jen když má pohled místní úpravy | na řádku hlavy vpravo |
| Zamčený pohled | věta „Pohled je zamčený na styl…“ a strom nejde měnit | beze změny (v maketě není) |
| Úprava kombinace stylu | jiná hlava, věta o dosahu a tlačítko Hotovo | beze změny (v maketě není) |
| Hledání | shody s rodiči a podkategoriemi, synonyma hladina, tag, popiska | zůstává; u C ploché výsledky s cestou |
| Rozbalit vše / Sbalit | dva textové odkazy nad stromem | dvě ikony na řádku Všechny vrstvy (u C nejsou potřeba) |
| Strom | kořeny → podkategorie → třetí úroveň (Anotace › Značky řezů › Stavební řezy); šipka ▸ před okem | A, B strom bez šipky vlevo; C stránky |
| Stav vrstvy | klik na oko otevře nabídku Normální / Šedá / Skrytá; pravý klik skrýt / zobrazit | tři ikony, jeden klik; pravý klik zůstává zkratkou |
| Smíšený stav | tečka u oka rodiče; „Normální“ v nabídce sjednotí větev | značka u ikon stavů, které mají podkategorie; druhý klik sjednotí |
| Rodič a děti | skrytý rodič skryje děti, šedý je zešedí, děti si svůj stav pamatují | beze změny, děti rodiče jsou ztlumené |
| Zámek | u každého řádku kromě Šraf; zamčený rodič zamkne děti | zůstává; u dětí zamčeného rodiče šedý zámek |
| Počet prvků | číslo v závorce za názvem, prázdné vrstvy šedě | číslo vpravo; viz pravidlo 12 |
| Odchylka od stylu | modrá tečka za názvem, modrá tečka u Kombinace vrstev | beze změny; klik na tečku vrátí vrstvu (pravidlo 9) |
| Skupiny anotací | oddíl pod stromem (Kresba 2D, Kóty a popisky – studie…), ve 3D není | beze změny |
| Kombinace vrstev | výběr pod stromem, Uložit jako…, Přejmenovat, Přepsat, Smazat | beze změny; v úzkém panelu Uložit jako… a Další ▾ |
| Odkazy | Nastavení zobrazení…, Nastavení kót… | beze změny |
| Okno, které panel řídí | půdorys, 3D, řez nebo pohled, výkres obkladu | beze změny |
| AI | `layers.tree`, `view.setLayerStates`, `layerCombination.*` | beze změny, návrh mění jen rozhraní |

**Aktivní vrstva** v programu není: prvek patří do vrstvy podle toho, co je, a nová kóta jde do skupiny anotací
podle stylu. Značka aktivní skupiny (✎ v `navrh-hladiny-kategorie.md` 4.5) ani Alt + klik „jen tato“ dnes v kódu
nejsou. Návrh pro ně nechává místo (pravidlo 7), jinak je neřeší.

## 2. Průzkum: jak to mají jinde

Z veřejných stránek nápovědy a fór (2026-12-22). Programy nebyly spuštěné; co se nepodařilo doložit, je označené
„nedoloženo“.

| Program | Stavy viditelnosti | Kde jsou ikony | Strom | Hromadně | Rodič a děti |
|---|---|---|---|---|---|
| Archicad | zobrazit / skrýt; zvlášť zámek a drátový model ve 3D | oko vlevo od názvu, klik přepíná | složky hladin (od verze 26) | výběr víc řádků, klik na ikonu | složka má **smíšenou ikonu** oka i zámku |
| Revit (Viditelnost / zobrazení) | zaškrtnutí Viditelné a zvlášť sloupec Polotóny | zaškrtávátko u kategorie, polotón ve vlastním sloupci | kategorie s podkategoriemi | Vše, Nic, Invertovat, Rozbalit vše | odškrtnutý rodič skryje podkategorie |
| AutoCAD | Zapnuto, Zmrazeno, Zamčeno – tři nezávislé přepínače | každý ve vlastním sloupci | plochý seznam, filtry zvlášť | výběr řádků, klik na ikonu | – |
| Rhino 8 | zapnuto / vypnuto, zvlášť zámek | sloupce ikon | podvrstvy | Ctrl / Shift výběr, klik na žárovku | rodič přebije děti, děti si stav **pamatují** a mají „poloviční“ ikonu |
| SketchUp (Tags) | oko otevřené / zavřené | oko u názvu | složky značek | Ctrl / Shift výběr, jeden přepínač | oko složky řídí její značky |
| Vectorworks | **Viditelná / Neviditelná / Šedá** | **tři sloupce**, klik do sloupce nastaví stav | hierarchické třídy | Alt + klik = všechny; výběr řádků | záhlaví skupiny nastaví stav všem podtřídám |
| Illustrator | zobrazit / skrýt, obrysový režim (Ctrl + klik na oko); zvlášť zámek | oko a zámek ve sloupcích vlevo od názvu | podvrstvy | tažení přes sloupec zámků; Alt + klik na oko = jen tato | skrytý rodič skryje obsah |
| Photoshop | zobrazit / skrýt; zámky zvlášť | sloupec očí vlevo | skupiny | **tažení přes sloupec očí**; Alt + klik = jen tato, znovu vrátí | oči dětí skryté skupiny šednou |
| Figma | zobrazit / skrýt; zvlášť zámek | ikony se ukážou až při najetí | šipka vlevo od názvu | tažení přes zámky; u očí uživatelé hlásí chyby | skrytá vrstva šedá, zámek rodiče platí pro děti |
| Ardit Designer | panel vrstev na veřejné stránce není | – | – | – | má jen trojí volbu viditelnosti podlaží |

Zdroje: [Archicad – hladiny](https://help.graphisoft.com/AC/29/INT/_AC29_Help/025_Attributes/025_Attributes-5.htm),
[Revit – polotóny](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-CFE335EC-D17A-447C-999D-4D2E91C62C77.htm),
[AutoCAD – hladiny](https://help.autodesk.com/cloudhelp/2024/ENU/AutoCAD-LT/files/GUID-B297EBD9-D68C-47E1-87CE-1B3798496599.htm),
[Rhino – Layer](https://docs.mcneel.com/rhino/8/help/en-us/commands/layer.htm),
[SketchUp – Tags](https://help.sketchup.com/en/sketchup/controlling-visibility-tags),
[Vectorworks – sloupce viditelnosti](https://app-help.vectorworks.net/2025/eng/VW2025_Guide/Basic2/Visibility_columns.htm),
[Photoshop Elements – vrstvy](https://helpx.adobe.com/photoshop-elements/desktop/working-with-layers/editing-layers.html),
[Figma – zámek](https://help.figma.com/hc/en-us/articles/360041596573),
[W3C – strom a klávesnice](https://www.w3.org/WAI/ARIA/apg/patterns/treeview/).
Nedoloženo: zda ikony zůstávají ve sloupcích při libovolné hloubce stromu (z textu nápověd to nejde poznat)
a tažení přes sloupec v CAD programech.

**Co z toho plyne**

1. Tři stavy ve třech sloupcích před názvem má Vectorworks, tedy program, ve kterém architekti běžně pracují.
   Revit má totéž jako dva sloupce (Viditelné, Polotóny). Požadavek uživatele je zavedený vzor, ne výstřednost.
2. Zámek je všude samostatný přepínač, ne čtvrtý stav.
3. Rodič přebije děti a děti si svůj stav pamatují (Rhino, Revit). Tak to BIM-light už má; je potřeba to jen
   ukázat: ztlumené ikony dětí a značka smíšeného stavu u rodiče (Archicad).
4. Hromadné přepnutí: grafické programy tažením přes sloupec, CAD programy výběrem řádků. Navrhujeme obojí
   (tažení a Shift + klik) a k tomu řádek Všechny vrstvy, aby vše šlo levým klikem.
5. Alt + klik „jen tato“ je společný zvyk Photoshopu, Illustratoru i Vectorworks a už je v návrhu hladin 4.5.
6. Šipka stromu: doporučení pro stromy říkají nechat ji stále viditelnou a rozbalovat i klikem na název. Proto ji
   návrhy neschovávají, jen ji stěhují na pravý okraj, kde ničím nehýbe.
7. Varování z fór Photoshopu: zešedlé oko dítěte se plete s běžným okem. Ikony tří stavů se proto liší tvarem
   (plné oko, čárkované oko s plnou zornicí, přeškrtnuté oko), ne jen odstínem.

## 3. Tři návrhy

Společné všem: řádek 2,6 rem (31 px) jako dnes, tři ikony stavu vždy vidět, klik nastaví stav, název vrstvy mění
barvu podle stavu (běžná, šedá, světlá), modrá tečka odchylky za názvem, počet prvků vpravo, nad seznamem řádek
**Všechny vrstvy**. Kombinace vrstev a odkazy pod stromem zůstávají.

| | A – Sloupce | B – Přepínač | C – Zanoření |
|---|---|---|---|
| Tři ikony | tři tenké ikony ve třech sloupcích; aktivní tmavá, zbylé dvě světlé | tři ikony v jednom rámečku; aktivní na modrém podkladu | aktivní v plném tmavém kroužku, zbylé dvě světlé |
| Zámek | čtvrtý sloupec před názvem | za rámečkem před názvem | čtvrtý sloupec před názvem |
| Rozbalení | šipka na pravém okraji nebo klik na název; odsazuje se jen název | tlačítko se šipkou vpravo nebo klik na název; **nic se neodsazuje**, podkategorie leží v podbarveném bloku s modrou linkou | klik na název nebo › otevře podkategorie **na vlastní stránce**, zpět vede cesta nahoře |
| Smíšený stav rodiče | tečka pod ikonou stavu, který mají některé podkategorie | modrá tečka v rohu ikony | prázdný kroužek kolem ikony |
| Hledání | strom jen se shodami, rodiče rozbalení | totéž | ploché výsledky pod nadpisy s cestou |
| Šířka na název (panel 341 px; dnes 216 px s počtem, 237 bez) | 184 px s počtem, 214 bez | 172 px s počtem, 211 bez | 184 px s počtem, 214 bez |
| Síla | nejklidnější, nejblíž Vectorworks a Illustratoru; sloupce se čtou shora dolů jako tabulka | vybraný stav je nejčitelnější; strom zůstane zarovnaný i ve třetí úrovni | absolutní zarovnání, krátké seznamy |
| Slabina | v druhé a třetí úrovni se zkrátí nejdelší názvy („Řezy zařizovacích před…“) | 21 rámečků pod sebou je vizuálně těžších; úroveň stromu je poznat jen podle linky a podbarvení | strom není vidět celý, víc klikání, chybí Rozbalit vše |

**Doporučení: A – Sloupce.** Splní všechny tři požadavky s nejmenším množstvím nové grafiky, sloupce jdou číst
i přetahovat jako tabulka a je to vzor, který architekt zná z Vectorworks. Z B stojí za zvážení jen jedna věc:
kdyby aktivní ikona v A působila málo výrazně, dá se jí přidat podklad (`--accent-soft`) bez změny rozvržení.

Proti dnešku berou tři ikony a zámek o 23 px víc šířky než šipka, oko a zámek (název začíná 112 px od okraje
panelu místo 89 px). Ve výchozí šířce (341 až 360 px) se všechny kořenové názvy vejdou celé.

## 4. Pravidla chování (schváleno uživatelem 2026-12-22)

Platí pro všechny tři varianty, liší se jen vzhled. Vše důležité jde levým klikem; klávesy a pravý klik jsou
zkratky navíc.

1. **Klik na ikonu stavu** nastaví stav vrstvy. Nabídka se neotvírá. Klik na už aktivní ikonu vrstvy bez
   podkategorií nic nedělá.
2. **Rodič:** klik nastaví stav rodiče, podkategorie si pamatují svůj. Skrytý rodič skryje vše pod sebou, šedý
   zešedí i normální podkategorie (jako dnes). Jejich ikony jsou pak ztlumené a bublina říká proč („Skrytá kvůli
   Nábytek“).
3. **Smíšený stav:** rodič má značku u těch stavů, ve kterých jsou některé podkategorie vidět jinak než on.
   **Druhý klik na aktivní ikonu rodiče sjednotí podkategorie** na jeho stav. Je to dnešní „Normální sjednotí
   větev“, nově pro všechny tři stavy. Bublina: „Normální · 1 podkategorie skrytá – druhý klik sjednotí
   podkategorie“.
4. **Tažení přes sloupec:** stisk na ikoně a tah nahoru nebo dolů nastaví stejný stav všem řádkům, přes které
   kurzor přejde. Platí i pro sloupec zámků. Je to jeden krok Zpět. Bublina u kurzoru říká „Skrytá · 4 vrstvy“.
5. **Shift + klik** na ikonu nastaví stav všem řádkům od naposledy kliknutého po tento.
6. **Řádek Všechny vrstvy** (nad seznamem, nepohybuje se s posuvníkem): klik na jeho ikonu nastaví stav nebo zámek
   všem vrstvám včetně skupin anotací. Vpravo má Rozbalit vše a Sbalit vše. Je to levým klikem dostupná náhrada
   za Alt + klik.
7. **Alt + klik** na ikonu Normální = jen tato: ostatní vrstvy téže úrovně se skryjí, druhý Alt + klik je vrátí
   (návrh hladin 4.5, Photoshop, Illustrator). Zkratka navíc, v nápovědě.
8. **Rozbalení:** klik na název vrstvy s podkategoriemi nebo na šipku vpravo. Rozbalený rodič má název tučně.
   Rozbalení si pamatuje rozhraní, ne model (jako dnes).
9. **Modrá tečka:** klik na ni vrátí tuto jednu vrstvu ke stavu podle stylu nebo kombinace. „× Zrušit úpravy“
   dál vrací všechny najednou.
10. **Pravý klik** na ikonu stavu zůstává zkratkou skrýt / zobrazit.
11. **Zámek** přepíná klik. U Šraf není. Podkategorie zamčeného rodiče mají šedý zavřený zámek a samy odemknout
    nejdou.
12. **Prázdná vrstva** (0 prvků v podlaží) má šedou jen nulu. Název zůstává v barvě stavu, protože šedý název
    nově znamená stav Šedá. Dnes šednou oba.
13. **Úzký panel** (pod 25 rem, například velikost Velké v okně 1366 px): počty prvků se schovají do bubliny,
    odsazení podkategorií se zmenší a akce kombinací se sbalí na Uložit jako… a Další ▾ (levý klik otevře
    Přejmenovat, Přepsat, Smazat). Dlouhý název se zkrátí třemi tečkami a celý je v bublině.
14. **Hledání** nechává ikony ve sloupcích, shodu v názvu podtrhne a ztuční. Esc hledání zruší. Bez výsledku:
    „Nic takového tu není.“
15. **Bubliny:** „Normální“, „Šedá – barva prolnutá s bílou, pero zůstane“, „Skrytá“; u modré tečky „Upraveno jen
    v tomto pohledu – klik vrátí podle stylu“.

**Klávesnice** (strom podle doporučení W3C):

| Klávesa | Co udělá |
|---|---|
| ↑ ↓ | předchozí a další řádek |
| → | rozbalí vrstvu; je-li rozbalená, skočí na první podkategorii (u C otevře stránku) |
| ← | sbalí vrstvu; jinak skočí na rodiče (u C zpět o úroveň) |
| 1, 2, 3 | Normální, Šedá, Skrytá pro řádek s fokusem |
| Mezerník | skrýt / zobrazit |
| Z | zamknout / odemknout |
| Shift + ↑ ↓ | rozšíří výběr řádků; 1, 2, 3 a Z pak platí pro všechny |
| Home, End | první a poslední řádek |
| písmeno | skočí na vrstvu, která jím začíná |
| Ctrl + F | do pole Hledat; Esc hledání zruší a vrátí fokus do seznamu |

Klávesy platí jen s fokusem v seznamu vrstev, takže se nepletou s klávesami kreslení. Fokus je vidět jako modrý
rám řádku (obrázek A7).

## 5. Obrázky na plátně

| Obrázek | Stav | Velikost, motiv |
|---|---|---|
| S0 | srovnání sbaleného seznamu: dnes, A, B, C | panely 341 px, světlý |
| S1 | srovnání rozbaleného stromu se třemi úrovněmi: dnes, A, B, C | světlý |
| S2 | totéž v tmavém motivu: A, B, C | tmavý |
| A1 | A: sbalený seznam | 1366, světlý |
| A2 | A: rozbalený Nábytek, smíšený rodič, zamčená a šedá vrstva, modrá tečka, najetí s bublinou | 1366, světlý |
| A3 | A: hledání „řez“ | 1366, tmavý |
| A4 | A: tažení přes sloupec Skrytá, čtyři vrstvy jedním tahem | 1366, světlý |
| A5 | A: velikost rozhraní Velké | 1366, tmavý |
| A6 | A: tři úrovně stromu, bublina u smíšeného rodiče | 1920, světlý |
| A7 | A: zamčená větev, fokus klávesnice | 1920, tmavý |
| B1, B2 | B: sbalený; rozbalený Nábytek s najetím | 1366, světlý |
| B3 | B: hledání „řez“ | 1366, tmavý |
| B4 | B: tři úrovně bez odsazení | 1920, tmavý |
| C1, C2 | C: plochý seznam; stránka kategorie Anotace s najetím | 1366, světlý |
| C3 | C: hledání „řez“ s cestami | 1366, tmavý |
| C4 | C: třetí úroveň Značky řezů | 1920, tmavý |
| D1 | list: tři ikony zvětšené 2× ve všech stavech, značky, myš, klávesnice, A v panelu 240 px | – |

Ve všech oknech jsou stejné stavy: Stěny a sloupy zamčené, Okna šedá s modrou tečkou, Střechy a Elektro skryté,
Nábytek se skrytou podkategorií Předměty, Situace šedá, ve Šrafách skrytý Spárořez, v Anotacích skryté Řezy
nábytku a šedé Výškové kóty. Půdorys vlevo stavy kreslí (šedá okna, bez předmětů). V oknech jde kliknout na název
vrstvy s podkategoriemi; přepne na sousední obrázek.

## 6. Co maketa určila navíc a co neřeší

- **Míry:** buňka ikony stavu 22 × 31 px (1,85 × 2,6 rem), ikona 18 px (1,5 rem), zámek o 3 px dál, název 6 px
  za zámkem, odsazení úrovně 14 px, sloupec šipky 22 px na pravém okraji. Počty jsou zarovnané vpravo před šipkou.
- **Barvy:** aktivní ikona `--ink`, neaktivní nová proměnná (světlý motiv `#b3bac5`, tmavý `#4a515d`), při najetí
  na řádek `--muted`. Řádek pod kurzorem `--hover` (dnes `--accent-soft`). `--layer-hidden` potřebuje tmavou
  hodnotu (`#5d6675`), dnes je v tmavém motivu světlejší než šedý název. `--layer-local` v tmavém motivu `#4a8dff`.
- **Zrušit úpravy** je na řádku hlavy vpravo a patička kombinací má akce jako textové odkazy v jednom řádku. Strom
  tak má v okně 1366 × 768 výšku 321 px (10 řádků), při 1920 × 1080 633 px (20 řádků).
- Neřeší: zamčený pohled a režim úpravy kombinace stylu (stejná hlava jako dnes nad novým stromem), panel vrstev
  Editoru 2D, velikosti Malé a Největší, okno užší než 1366 px a dotykové ovládání.
- Při velikosti Velké a okně 1366 × 768 zbude na strom 7 řádků. Je to dáno šířkou panelu nejvýš 25 % okna
  a výškou patičky, ne návrhem řádku.

## 7. Zdroj makety

Skript mimo repo (složka poznámek sessions, `hladiny-maketa/`): `build.mjs` (19 obrázků), `lui.mjs` (strom, řádky
tří variant, okno programu, půdorys), `lcss.mjs` (styly panelu), `notes.mjs` (lístky plátna), `shot.cjs` (snímky
a kontrola). Kontrola u každého snímku měří levé hrany ikon, zámků a názvů a pravé hrany počtů: ve všech panelech
A, B i C vychází pro každý sloupec jediná hodnota na setinu pixelu a nic nepřetéká. Snímky byly prohlédnuty
v obou motivech, v 1366 a 1920 a při velikosti Velké. Artifact sám v prohlížeči zkontrolovaný není (chce
přihlášení), prohlédnuté jsou místní snímky téhož HTML.
