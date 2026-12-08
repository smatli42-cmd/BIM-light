# Nastavení zobrazení – průzkum praxe (2026-12-08)

Podklad pro `navrh-nastaveni-zobrazeni.md`. Otázka: jak programy řeší nastavení toho, **jak se prvky kreslí**
(pera, typy čar, co je vidět při které podrobnosti), na co si uživatelé stěžují a co říká česká praxe.
Co se nepodařilo ověřit ze zdroje, je označeno **(neověřeno)**. Fóra Autodesku a Graphisoftu se nedala otevřít
celá (chyba 403), tvrzení z nich jsou z úryvků ve výsledcích hledání.

## 1. Shrnutí – sedm zjištění, která určila návrh

1. **Všechny velké programy dělí prvek na pojmenované části** a nastavují každou zvlášť: Revit podkategorie
   (dveře: křídlo v půdorysu, rám, sklo), Archicad součásti značky schodiště, Vectorworks díly symbolu.
   Kde to chybí, uživatelé si stěžují (Archicad: grafický přepis umí jen celý prvek, nejde zachovat zvlášť
   pero rámu a skla).
2. **Nejvíc stížností je na otázku „proč to takhle vypadá“.** Revit má deset míst, kde jde grafiku přepsat,
   pořadí je popsané jen zčásti a program neumí říct, které vyhrálo. Archicad má tři zdroje pravdy (volby
   zobrazení modelu, nastavení prvku, grafické přepisy) a celé návody „proč prvek není vidět“.
   BIM-light už funkci „proč“ má; návrh ji musí zachovat i pro části prvku.
3. **Podrobnost (hrubá / střední / jemná) je všude vlastnost pohledu a díly se k ní hlásí.** V Revitu má
   každý kus geometrie rodiny zaškrtávátka hrubá / střední / jemná, ve Vectorworks je každý díl symbolu
   přiřazen k nízké / střední / vysoké podrobnosti. Stěna při hrubé = obrys s jednou výplní, vrstvy až od střední.
4. **Nastavení, které „nic nedělá“, je častá bolest.** Objekty Archicadu reagují na volby zobrazení jen tehdy,
   když je tak autor naprogramoval; makra Allplanu „neznají typ výkresu“. Každý generátor proto musí brát
   každou volbu a musí to hlídat test.
5. **Jména částí musí být z jednoho seznamu.** V Revitu si každá rodina přinese vlastní podkategorie a úklid
   je pracný. U nás generátory píšeme sami, takže seznam může být jeden.
6. **Hranice stavba × kresba je i ve velkých programech nejasná.** Zalomení vrstev stěny do ostění je v Revitu
   vidět jen v půdorysu (ne v řezu, ne ve výkazu), nápověda Archicadu říká „jen 2D“, ale omítka se v řezu
   ukáže. Uživatelé to obcházejí falešnými díly. Je to příležitost udělat to čistě.
7. **Česká praxe zná tři tloušťky čar a značkovou čáru** (velmi tlustá : tlustá : tenká = 4 : 2 : 1). Norma
   neurčuje pera pro prvky ani rozdíl studie × prováděcí výkres; to je zvyk kanceláře. Rozdíl mezi 1 : 100
   a 1 : 50 v ČSN 01 3420 se z veřejných zdrojů doložit nepodařilo – proto musí být nastavitelný.

## 2. Revit

**Object Styles (styly objektů) – základ pro celý projekt.** Pro každou kategorii a podkategorii tloušťka čáry
v pohledu a v řezu (číslo pera 1–16), barva, vzor čáry, materiál.
[Autodesk](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-C214002D-786D-4E5A-B89B-F60AB04A4460.htm)
Podkategorie řídí viditelnost a grafiku částí rodiny, například oblouk otvírání dveří v pohledu.
[Autodesk](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-55A3626E-D458-48BA-9169-915F53014006.htm)
Změna je globální pro všechny typy dveří najednou.
[BIM Pure](https://www.bimpure.com/blog/12-tips-to-master-revit-door-families)

**Přepisy v pohledu a jejich pořadí.** Autodesk uvádí pořadí od nejsilnějšího: nástroj Linework → polotón
prvku → obrysové hrany → přepis prvku → filtry pohledu → čára „za rozsahem pohledu“ → přepisy fází → čáry
řezu vrstev hostitele → přepis kategorie v pohledu → styly objektů. Sám dodává, že seznam nemusí pokrýt
všechny případy.
[Autodesk](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-67D3D6DB-E78D-4711-B9C3-4D30F1C22205.htm)
Přepis čar řezu vrstev stěny, střechy a podlahy (Override Host Layers) patří jen jednomu pohledu.
[Autodesk](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-DocumentPresent/files/GUID-8CA58805-3960-48F1-9F61-40B537AE5C82.htm)

**Šablony pohledů.** Každá vlastnost má zaškrtávátko „zahrnout“; zahrnutá je v pohledech zamčená.
[Autodesk](https://help.autodesk.com/cloudhelp/2024/ENU/RevitLT-Customize/files/GUID-66D789A8-AB92-4AF0-B884-DF3A3302E117.htm)
Stížnosti: zaškrtávátka jsou hrubá, podkategorii nejde vypnout ve více šablonách najednou (řeší se skriptem).
[fórum](https://forums.autodesk.com/t5/revit-architecture-forum/uncheck-a-model-sub-category-in-all-or-multiple-view-templates/td-p/10276488)

**Podrobnost.** Každé měřítko patří k hrubé, střední nebo jemné; nový pohled ji dostane podle měřítka a jde
v pohledu změnit.
[Autodesk](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-0BB861D5-27CB-4276-93AE-F2E949B0D466.htm)
Stěny, podlahy a střechy: při hrubé jen obrys vyplněný „výplní pro hrubé měřítko“ z typu, vrstvy až při
střední a jemné; přepisy vrstev při hrubé nedělají nic.
[Autodesk](https://help.autodesk.com/cloudhelp/2016/ENU/Revit-Model/files/GUID-08E47F82-BFA1-4CAB-B2EA-6C8DC9049AD8.htm)
V rodině má každý kus geometrie zaškrtávátka: půdorys (i „když je řezán“), zepředu, z boku, hrubá / střední / jemná.
[Autodesk](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-749AEB1E-1B01-46BC-9790-3473BC769211.htm)
Rodina nezná měřítko pohledu; různé značky pro 1 : 100 a 1 : 50 se proto dělají přes podrobnost.
[Novedge](https://novedge.com/blogs/design-news/revit-tip-scale-dependent-revit-families-using-detail-level-representations)

**Zalomení vrstev stěny do otvoru (Wrapping).** Vrstva má zaškrtávátko „zalamuje se“, typ stěny volbu
„zalomení u vložených prvků“ (vně / uvnitř / obojí / ne) a „na koncích“. Kam až zalomení sahá, určuje rovina
v rodině okna. Nefunguje u šikmých stěn ani u podlah a střech.
[Autodesk](https://help.autodesk.com/cloudhelp/2025/ENU/Revit-Model/files/GUID-69B6DC75-56A9-4F35-BE24-80048360E2BB.htm)
Typ okna má parametr „uzavření stěny“: podle stěny, nebo vlastní.
[Autodesk](https://help.autodesk.com/cloudhelp/2025/ENU/Revit-Model/files/GUID-2D0B8D5D-2F15-44EC-94FA-0AE5B4C1A76F.htm)
Stížnosti: zalomení je vidět jen v půdorysu, ne v řezu; přetažení izolace přes rám se obchází izolačním rámem
v rodině okna, rozdělením izolace na dvě vrstvy nebo maskou; do výkazu se nedostane.
[fórum 1](https://forums.autodesk.com/t5/revit-architecture-forum/wrapping-insulation-around-inserts/m-p/8926292),
[fórum 2](https://forums.autodesk.com/t5/revit-architecture-forum/controlling-wall-wraps-at-window-reveals/m-p/4361883)

**Tloušťky čar.** 16 per; modelové čáry mají tabulku pero × měřítko, anotační na měřítku nezávisí, délky
vzorů čar také ne.
[Autodesk](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-402A7037-BE0C-4061-B4CF-598467BBF6D3.htm)
BIM-light to má stejně (základy 29, 32).

**Schodiště – vzor pro čáry nad řezem.** Podkategorie jsou dvojí: nad řezem (značka zlomu, čáry stupňů, obrys,
šipka) a pod řezem. Výchozí hodnoty jsou špatné (vše nad řezem stejně čárkovaně jako čáry pod řezem) a nápověda
je skoro nepopisuje.
[RevitCat](https://revitcat.blogspot.com/2015/10/revit-stair-subcategory-visibility.html)

**Na co si uživatelé stěžují nejvíc.**
- „Proč je ta čára tlustá?“ – oprava je pokaždé jinde (pera šraf jen ve stylech objektů, někde pomůže jen filtr).
  [fórum](https://forums.autodesk.com/t5/revit-architecture-forum/control-hatch-pattern-line-weights/m-p/11336274)
- Přepisy prvků nejsou vidět a špatně se hledají; přání „odhalit přepsané prvky“ není splněné.
  [Camilion](https://camilion.eu/?p=1970),
  [přání](https://forums.autodesk.com/t5/revit-ideas/reveal-overridden-elements/idc-p/8415206)
- Program neumí říct, který z filtrů prvek ovládá, ani přes API; přání ukazovat zdroj přepisu ve vlastnostech
  splněné není.
  [fórum API](https://forums.autodesk.com/t5/revit-api-forum/check-if-a-graphics-is-controlled-by-a-view-filter/m-p/9249593)
- Chaos v podkategoriích z cizích rodin.
  [Arkance](https://www.arkance.us/blog/revit-content-cleanup-aka-dont-trust-the-internet)

## 3. Archicad

**Volby zobrazení modelu (Model View Options).** Pojmenované kombinace uložené s pohledem, jdou exportovat.
[Graphisoft](https://help.graphisoft.com/AC/28/INT/_AC28_Help/050_ViewsVB/050_ViewsVB-112.htm)
Obsah: sloup se značkou, trám obrys / osa, čáry mezi deskami, razítko zóny; zvlášť pro dveře a pro okna
„celý prvek (+ popiska) / jen otvor (+ obrysy) / skrýt v půdorysu“.
[Graphisoft](https://help.graphisoft.com/AC/29/INT/_AC29_Help/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-39.htm)
Podrobnost značek dveří a oken, až pět typů čar otevírání zvlášť pro 2D a pro řez, orientace k závěsům nebo ke klice.
[Graphisoft](https://help.graphisoft.com/MEP/30/INT/Topics/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-40.html)
Každé okno může mít podrobnost „podle voleb zobrazení“ nebo „pevnou“, která volby ignoruje – zdroj zmatku.
[Graphisoft](https://help.graphisoft.com/AC/29/INT/_AC29_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-31.htm)
Svítidla a TZB umějí značku „realistická / elektro / podhled“ – hotový přepínač pro výkres elektro.
[Graphisoft](https://help.graphisoft.com/AC/21/INT/AC21Help/Appendix_Settings/Appendix_Settings-77.htm)
Objekty na volby reagují jen tehdy, když jsou tak naskriptované.
[GDL](https://gdl.graphisoft.com/tips-and-tricks/model-view-options-in-general/)

**Značka schodiště – tabulka součástí.** Volby zobrazení mají jednoduchý režim (mřížka, konstrukce, výstupní
čára, zábradlí) a pokročilý se všemi součástmi; viditelné části berou typ čáry „viditelná“, části nad zlomem
„skrytá“.
[Graphisoft](https://help.graphisoft.com/AC/30/INT/Topics/040_ElementsVB/040_ElementsVB-201.html)
U schodiště jde součásti nastavit „podle voleb zobrazení“ nebo vlastní; každá součást má atributy viditelné
a skryté části, zlom má polohu a úhel, čísla volbu stupnic / podstupnic.
[Graphisoft](https://help.graphisoft.com/AC/26/INT/_AC26_Help/040_ElementsVB/040_ElementsVB-201.htm)

**Grafické přepisy.** Pravidlo = kritéria + styl (typ čáry, pero, šrafa a její pera, povrch); kombinace je
seřazený seznam, vyšší vyhrává, nekolidující se sčítají; fáze rekonstrukce jsou pevně nejníž.
[pravidla](https://help.graphisoft.com/AC/29/INT/_AC29_Help/050_ViewsVB/050_ViewsVB-120.htm),
[kombinace](https://help.graphisoft.com/AC/29/INT/_AC29_Help/050_ViewsVB/050_ViewsVB-121.htm)
Stížnosti: přepis platí jen na celý prvek (nelze zvlášť rám, sklo, obložku okna); přepis neumí prvek skrýt;
po přejmenování pravidla pohledy hlásí „chybí“.
[komunita](https://community.graphisoft.com/t5/Libraries-objects/Help-Removing-Graphic-Overrides-on-Library-Parts/td-p/275367)
Ve verzi 20 Archicad zrušil zvláštní panel „zobrazení šraf“ a převedl ho na grafické přepisy – tedy sloučil
dvě cesty do jedné, stejně jako navrhujeme my.
[Graphisoft](https://help.graphisoft.com/AC/20/INT/AC20Help/MigrationGuide/MigrationGuide-16.htm)

**Sady per.** 255 per (barva + tloušťka), sady laděné pro měřítka; přepnutím sady dostane tentýž pohled jiné
tloušťky.
[Graphisoft](https://help.graphisoft.com/AC/26/INT/_AC26_Help/025_Attributes/025_Attributes-27.htm)
Praktici od sad per ustupují ve prospěch přepisů (Shoegnome; jen úryvek).

**Částečné zobrazení konstrukce.** Celý model / bez povrchů / jen jádro / jen jádro nosných prvků; ukládá se
s pohledem.
[Graphisoft](https://help.graphisoft.com/MEP/30/INT/Topics/050_ViewsVB/050_ViewsVB-94.html)
Vrstvy skladby mají příznak jádro / povrch / ostatní; uživatelé chtějí i režim „jen povrchy“.
[Graphisoft](https://help.graphisoft.com/AC/30/INT/Topics/050_ViewsVB/050_ViewsVB-97.html)
BIM-light má totéž jako volbu okna aplikace, zatím neuloženou (viz soupis).

**Rovina řezu a čáry nad ní.** Prvek má „zobrazení v půdorysu“: průmět s částí nad řezem / průmět / jen řez /
symbolický řez / jen obrysy / vše nad řezem, a vlastní pera a typy čar pro „neřezané“ a „nad řezem“.
[Graphisoft](https://help.graphisoft.com/AC/29/INT/_AC29_Help/050_ViewsVB/050_ViewsVB-14.htm)
Past: okno nad rovinou řezu není vidět, dokud má stěna „symbolický“ režim – nastavení dvou prvků se bijí.
[komunita](https://community.graphisoft.com/t5/Modeling/Projected-with-Overhead-window-not-showing-in-plan/td-p/283015)

**Okno a stěna (Wall Closure).** U vrstvené stěny: typ uzavření, zalomení vrstev vlevo / vpravo, počet vrstev,
izolační pásek, „zalomit omítku“ (omítka se pozná podle příznaku povrch nebo podle tloušťky). Obložky (Casing)
a zalomení omítky nejde kombinovat. Nápověda tvrdí, že uzavření ovlivňuje jen 2D, ale zalomená omítka je vidět
v řezu a ve 3D jen s volbou „zobrazit ve 3D“.
[Graphisoft](https://help.graphisoft.com/AC/29/INT/_AC29_Help/151_DoorWindowCustomSettings/151_DoorWindowCustomSettings-17.htm)

**Co všechno nese pohled.** Kombinace vrstev, měřítko, zobrazení konstrukce, sada per, volby zobrazení modelu,
grafické přepisy, filtr rekonstrukce, rovina řezu, kótovací standard.
[Graphisoft](https://help.graphisoft.com/AC/28/INT/_AC28_Help/140_UserInterfaceDialogBoxes/140_UserInterfaceDialogBoxes-77.htm)
Typické příčiny „prvek není vidět“: filtr rekonstrukce, vrstvy, zobrazení na podlažích, rozsah roviny řezu,
volby zobrazení, domovské podlaží.
[Graphisoft](https://support.graphisoft.com/hc/en-us/articles/18837745335825-Elements-not-displayed-in-view)

## 4. Allplan, Vectorworks, CADKON+, Ardit

- **Allplan – typy výkresu.** Typ výkresu řídí vzhled prvků; plošné styly (šrafa, vzor, výplň) a čárové styly
  (pero, čára, barva) jdou určit pro rozsahy měřítek nebo pro typ výkresu.
  [Allplan](https://help.allplan.com/Allplan/2015-0/1033/Allplan/5854.htm)
  Stížnosti (úryvky z fóra): „makra SmartPart neznají typ výkresu“, přepíná se jen viditelnost fólií podle
  měřítka; styly fungují jen s nastavením „podle hladiny“; okna se po převodu na bourání nepřekreslí.
  [fórum](https://connect.allplan.com/de/forum/themen/topic/topics/cad-smartparts/smartparts-kennen-keine-zeichnungstypen-ist-das-in-planung.html)
- **Vectorworks – podrobnost podle měřítka.** Nízká při 1 : 100 a menším, střední mezi 1 : 25 a 1 : 100,
  vysoká nad 1 : 25; vrstvy stěn, desek a střech jen při střední a vysoké; stávající a bourané prvky jde
  nechat v nízké podrobnosti. Každý díl symbolu je přiřazen k nízké / střední / vysoké.
  [Vectorworks](https://app-help.vectorworks.net/2026/eng/VW2026_Guide/Preferences/Setting_document_preferences.htm)
- **CADKON+** (česká nadstavba): ve verzi 2025 přibyla viditelnost objektů podle měřítka; podrobnosti
  o přepínání značek oken a dveří se dohledat nepodařilo **(neověřeno)**.
- **Ardit Designer:** webový BIM nástroj Ing. arch. Martina Rosy ([designer.ardit.cz](https://designer.ardit.cz),
  autor blogu [ardit.cz](https://ardit.cz)); označený jako ukázka technologie. O nastavení stylů, měřítek
  a podrobnosti není veřejně nic. Vzor rozhraní proto známe jen ze snímků uživatele (panel Vrstvy, okno
  Grafické přepisy) – seznam potřebných snímků je v návrhu, část 8.

## 5. Česká praxe

**Stav norem.** ČSN 01 3420 (kreslení výkresů stavební části, 2004) platí; ČSN 01 3406 (značení hmot v řezu)
platí od 2015.
[tzb-info](https://www.tzb-info.cz/normy/trida-01-34)
Plné texty jsou placené; pravidla níže jsou z výukových materiálů, které normu citují.

**Tloušťky čar.** Tři tloušťky v poměru 4 : 2 : 1 a čára pro značky mezi tenkou a tlustou. Skupiny: 0,25
(0,13 / 0,25 / 0,5; značky 0,18) a 0,35 (0,18 / 0,35 / 0,7; značky 0,25); volí se podle druhu, velikosti
a měřítka výkresu. Hmoty se šrafují jen v řezu, převládající hmota může zůstat bez šrafy, legenda hmot je
vždy na výkresu. Písmo nejméně 2,5 mm.
[VUT FAST, Hlavsa](https://www.fce.vutbr.cz/pst/hlavsa.p/AH01_vykresyCaryPismoSrafy.pdf)

**Okna v půdorysu** (list SPŠ Příbram podle ČSN 01 3420): obrys ostění v řezu velmi tlustě; obrys parapetu
tlustě; nadpraží a jeho zalomení tlustou čerchovanou; uložení překladu tlustou čerchovanou se dvěma tečkami;
výplň okna tlustě; kóta šířka nad čarou, výška pod ní, parapet v závorce; značka v kroužku. V pohledu značka
otevírání čárkovaně dovnitř, plně ven.
[SPŠ Příbram – okna](https://www.spspb.cz/wp-content/uploads/2020/06/VY_32_INOVACE_JJ_POS_11.pdf)
**Dveře:** stejná pravidla čar, práh tlustě, zárubeň ocelová / rámová / obložková podle obrázku, šířka nad
osou a výška pod ní, osa s kroužkem.
[SPŠ Příbram – dveře](https://www.spspb.cz/wp-content/uploads/2020/06/VY_32_INOVACE_JJ_POS_13.pdf)

**Kóty:** délky v mm, výšky v m na tři místa; tenké čáry, šikmá čárka 45°, odkazové čáry přesahují o 2–4 mm,
číslo 1–2 mm nad čarou.
[SPŠ Příbram – kóty](https://old.spspb.cz/wp-content/uploads/dumy/pos/VY_32_INOVACE_JJ_POS_08.pdf)

**Měřítka podle vyhlášky 131/2024 Sb.:** dokumentace pro povolení měřítko půdorysů neurčuje; prováděcí
dokumentace „1 : 50, výjimečně 1 : 100“, detaily 1 : 20 až 1 : 5; výkresy TZB včetně elektro „1 : 100, 1 : 50“
(znění ověřit v předpisu).
[tzb-info](https://www.tzb-info.cz/pravni-predpisy/vyhlaska-c-131-2024-sb-o-dokumentaci-staveb)
Styl Elektro proto nesmí být svázaný s jedním měřítkem.

**Zateplení u ostění:** poradna doporučuje přetažení izolace přes rám asi 20 mm a nejméně 40 mm izolace
v ostění; výrobci to kreslí v detailech 1 : 5 a 1 : 10.
[České stavby – poradna](https://www.ceskestavby.cz/poradna/uprava-spalety-u-vkzs-drive-osazenych-novych-oken-7264.html),
[Rockwool](https://www.rockwool.com/syssiteassets/rw-cz/dokumenty/cad-detaily/rw-detaily-kontaktni-fasady-etics.pdf)
BIM-light má výchozí přetažení 30 mm, nastavitelné v typu okna i u okna.

**Co se doložit nepodařilo (neověřeno):**
- že norma dovoluje při 1 : 100 a menším řez vyčernit – je to běžný zvyk, zdroj nenalezen;
- pravidla ČSN lišící se podle měřítka (okno jednou nebo dvěma čarami, dveře jen křídlem, zárubeň až v 1 : 50);
- kreslení posuvných dveří a dveří do pouzdra podle ČSN;
- obecné pravidlo ČSN pro trámy a přesahy střech nad rovinou řezu (v projektu je zdroj skripta ČVUT FA,
  viz `katalog-typu-car.md`);
- norma, podle které je ve výkresu elektro stavba tence a šedě – zvyk, zdroj nenalezen.

Důsledek: rozdíl Studie × Projekt × Elektro je **zvyk kanceláře, ne norma**. Výchozí hodnoty nastavíme podle
vzorů z Arditu (`katalog-pohledy-styly-zobrazeni.md`) a vše musí jít změnit bez programování.

## 6. Co přebíráme a čemu se vyhýbáme

| Přebíráme | Odkud |
|---|---|
| Prvek rozdělený na pojmenované části z jednoho seznamu, každá s viditelností, perem, typem čáry | Revit podkategorie, Archicad součásti schodiště |
| Část se hlásí k podrobnosti (tabulka část × hrubá / střední / jemná) | Revit viditelnost v rodině, Vectorworks |
| Stěna při hrubé jako jedna plocha, vrstvy od střední; zobrazení jen jádra jako vlastnost pohledu | Revit, Archicad, Vectorworks |
| Zvláštní řada částí „nad rovinou řezu“ | Revit schodiště, Archicad čáry nad řezem |
| Jednoduchý a pokročilý režim téhož nastavení | Archicad – značky schodišť |
| Seřazená pravidla, která se sčítají; fáze jako pravidla | Archicad (už máme) |
| Zalomení vrstev: příznak vrstvy + výchozí u stěny + přepis u okna | Revit |
| Přenositelné kombinace nastavení v textovém souboru | Archicad (už máme, základ 31) |

| Vyhýbáme se | Proč |
|---|---|
| Více zdrojům pravdy bez viditelného vítěze | hlavní stížnost v Revitu i Archicadu; jedna funkce a „proč“ |
| Přepisu jen na celý prvek | stížnost v Archicadu; pravidlo smí mířit na část |
| Pravidlům, která neumějí skrýt | stížnost v Archicadu |
| „Pevné“ podrobnosti u jednotlivého prvku, která ignoruje styl | zmatek v Archicadu; výjimka jen jako viditelný přepis prvku |
| Volbám, na které generátor nereaguje | Archicad, Allplan; hlídá test |
| Volným názvům částí | chaos podkategorií v Revitu |
| Zalomení vrstev jen jako 2D kresbě | Revit, Archicad; u nás je to stavba (3D, řez, výkaz) |
| Podrobnosti určené jen měřítkem | základ 29 [R]; měřítko může podrobnost nabídnout, neurčuje ji |
