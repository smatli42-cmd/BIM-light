# Okna a dveře – rozbor (Revit, Archicad, Vectorworks, Ardit × BIM-light)

Úkol uživatele 2026-11-29: okna a dveře (etapa 4) celou cestou – editor prvku s parametry a 3D náhledem,
šablony nejběžnějších oken a dveří, členění, velikost, nadpraží, otevírání, zalomené ostění vně / uvnitř,
vlevo / vpravo / nahoře „a další věci, které jsem nevyjmenoval“. Tento rozbor shrnuje, co umějí jiné
programy a české zvyklosti; rozhodnutí a fáze jsou v `docs/katalog-okna-dvere.md`.
Zadání v dokumentech: rozhodnutí sekce 2 (`rozhodnuti-koncepce-model-zobrazeni.md`), základy 18, 19, 21,
etapa 4 (`postup-etapy-bim-light.md`), okno nastavení složitého prvku (`koncepce-rozhrani.md`, část 1 bod 3).

## 1. Jak to dělají jiné programy

**Revit – rodina okna / dveří (Window / Door family)**
- Okno je **rodina hostovaná ve stěně**; otvor ve stěně vyřízne sama rodina (Opening Cut). Typ nese šířku,
  výšku, rám, materiály; instance polohu, parapet (Sill Height), nadpraží (Head Height), převrácení
  **Flip Facing** (vnější / vnitřní strana) a **Flip Hand** (levé / pravé).
- Členění, otevírání, ostění a parapety jsou v kódu rodiny (Family Editor) – každý výrobce / kancelář si
  rodiny kreslí sám. Parametrické okno s mřížkou polí Revit sám nemá (jen pomocí vnořených rodin nebo
  „Curtain Wall“ jako okna). **Nevýhoda, kterou nechceme** (rozhodnutí 2: žádný editor rodin).
- Půdorys: rodina má vlastní 2D symboliku pro hrubou / střední / jemnou podrobnost; nad rovinou řezu se
  okno ukáže jen přes nastavení pohledu. Značka okna / dveří (Tag) = značka typu nebo instance.
- Výkaz oken a dveří (Window / Door Schedule) z parametrů; IFC IfcWindow / IfcDoor, IfcOpeningElement +
  IfcRelVoidsElement + IfcRelFillsElement, Pset_WindowCommon / Pset_DoorCommon.

**Archicad – okno a dveře (GDL objekty) a Window / Door Builder**
- Nástroj Okno / Dveře, knihovna parametrických objektů: typ (jednokřídlé, dvoukřídlé, se štulpem,
  posuvné, HS, oblouk, kruh, trojúhelník, lichoběžník, střešní…), **Window / Door Builder** – mřížka polí
  (Custom Window Panels) s dělením sloupky a příčkami, pole s vlastním otevíráním, profily rámu.
- Panely nastavení (Window Settings): **Rozměry** (šířka, výška, parapet nebo nadpraží, referenční strana),
  **Rám** (šířka, hloubka, materiál), **Křídla**, **Zasklení**, **Ostění** (Reveal: rovné, polodrážka =
  zalomené, šikmé – zvlášť vlevo / vpravo / nahoře, vnější i vnitřní, hloubka a úhel), **Parapet a nadpraží**
  (vnitřní parapetní deska, vnější plech, přesahy), **Šambrány / obklady** (Casing, Trim),
  **Překlad** (Lintel), **Otevírání ve 2D** (symbol podle normy: oblouk, rovné křídlo, čárkovaně),
  **Otevírání ve 3D / v pohledu** (trojúhelníky otvírání, ČSN / DIN / ANSI), **Značka** (Window / Door Marker
  – číslo, rozměry, parapet), **Ve 2D** – podrobnosti podle měřítka (Model View Options).
- Osazení v tloušťce stěny: **Reveal depth** od vnějšího líce (nebo od jádra), **Anchor** okna na
  vnější / vnitřní stranu; zrcadlení okna (otevírání) a otočení strany (Flip).
- Rozměry: „Wall Opening“ (stavební otvor) vs. „Unit size“ (rozměr rámu) – připojovací spára (Gap).

**Vectorworks – nástroj Window / Door**
- Jeden objekt s mnoha záložkami: Configuration (typ okna: casement, sash, awning, sliding, fixed,
  bay…), Sash, Muntins (příčky ve skle), Sill, Jamb and Trim (ostění, šambrány), Lintel, Shutters,
  Interior / Exterior Trim, Data (výpis), Classes. Bitmapy náhledu v okně nastavení.
- Šablony uložené jako „styly“ (Window Style): co je ve stylu, je zamčené pro instanci (obdoba typu).

**Ardit Designer (screenshoty uživatele 2026-11-29)**
- **Editor okna** je režim pracovního okna: lišta **Výběr / Sloupek / Příčka**, přepínač **Zvenku / Zevnitř**,
  **Hotovo**. Uprostřed pohled na okno s kótami šířky a výšky a symbolem otvírání (trojúhelníky).
- Vpravo **Okno – členění**: výchozí rozměry rámu (šířka 80, hloubka 90), sloupek a příčka „jako rám“,
  barva a materiál rámu, nápověda (klik vybere pole / rám / sloupek / příčku, Shift přidá, nástrojem dělí,
  „+“ vedle rámu přidá část okna 500 mm), Otvor (šířka, výška, horní hrana rovná / …), Zrušit členění,
  **Převzít členění** z jiného okna.
- Vlevo info box **Typ okna (IfcWindowType)**, přepínač **Instance / Typ**: název typu, počet instancí,
  Duplikovat, Vybrat instance, Smazat typ, Správce typů; Rozměry; Členění a otevírání („1 pole:
  otvíravě-sklopné“, Upravit graficky…); Osazení od vnějšího líce (výchozí střed); Parapet a nadpraží
  (přesah vnějšího 50, vnitřního 30); Značka a překlad (výrobek, značka T / Z); Zobrazení (podlaží, pera
  a výplně řezu a pohledu, povrch 3D, šrafa, typ čáry); Vlastnosti Pset_WindowCommon; Klasifikace;
  Dokumenty; **Sluneční maska okna** (diagram oslunění, volná obloha, přesah pro letní stín).

## 2. České zvyklosti

- **ČSN 01 3420** (výkresy pozemních staveb): okno v půdorysu = rám (dvě čáry v tloušťce stěny), sklo
  tenkou čarou, parapet; **dveře = křídlo + oblouk otvírání** (čtvrtkruh tenkou čarou, u posuvných šipka),
  prahy a zárubně podle měřítka (1:100 zjednodušeně, 1:50 rám a zárubeň, 1:20 profily). Otvory nad
  rovinou řezu čárkovaně (např. nadsvětlík v koupelně).
- **Značky otvírání v pohledu** (ČSN 01 3420, ČSN EN ISO 7519): trojúhelník s vrcholem u závěsů – plná
  čára = otvíravé, sklopné = vrchol dole, vyklápěcí = vrchol nahoře; otvíravě-sklopné = oba; posuvné =
  šipka; pevné = bez značky (někdy křížek „F“).
- **Levé / pravé dveře** (ČSN EN 12519, ČSN 74 6401): při pohledu ze strany, **na kterou se dveře otvírají**,
  jsou závěsy vlevo = levé, vpravo = pravé. U oken (ČSN EN 12519) se určuje **pohledem zevnitř**.
- **Stavební otvor vs. rám:** výpis uvádí rozměr stavebního otvoru (š × v) a výrobní rozměr rámu;
  mezi nimi **připojovací spára** (u oken obvykle 10–15 mm po obvodu, ČSN 74 6077 – montáž oken).
- **Zárubně dveří:** ocelová (rohová, obložková), dřevěná obložková; jmenovitý rozměr dveří „80/197“
  (šířka křídla / výška v cm), stavební otvor pro ocelovou zárubeň 80 obvykle 900 × 2 000 (od čisté podlahy).
- **Osazení okna v tloušťce stěny:** do roviny izolace / k vnějšímu líci jádra (předsazená montáž), do středu
  zdiva, k vnitřnímu líci; v rekonstrukcích často v polodrážce (zalomené ostění = „ozub“ zdiva vně).
- **Ostění** (boční plochy otvoru), **nadpraží** (horní plocha), **parapet** vnitřní (deska) a vnější
  (plech s okapnicí, přesah přes líc ~30–50 mm), **překlad** nad otvorem (Porotherm KP, ŽB, ocelové I),
  **šambrána** (obklad kolem okna na fasádě), **práh** dveří (0–20 mm, bezbariérově do 20 mm).
- **Výpis oken a dveří** (součást DPS / DPS): pozice (O1, D1), počet, schéma pohledu zvenku se značkou
  otvírání, rozměr otvoru a rámu, parapet, materiál a barva rámu, zasklení (Ug), Uw, požární odolnost,
  bezpečnostní třída, kování, poznámka (levé / pravé).
- **Francouzské okno** = okno do podlahy (parapet 0) s pevným zábradlím (výška 1000 mm podle ČSN 74 3305),
  v podkroví často ve vikýři. **Balkonové dveře** = prosklené dveře na balkon (u nás mezi okny i dveřmi –
  ve výpisu obvykle mezi okny, v IFC IfcDoor). **HS portál** = zdvižně-posuvné dveře.

## 3. Tabulka funkcí

Stav: ✅ hned (tato etapa) · 🟡 zjednodušeně hned · ⏳ později. Pořadí fází F1–F4 v katalogu.

| Funkce | Revit | Archicad | Ardit | U nás |
|---|---|---|---|---|
| Okno / dveře na otvoru ve stěně (hostitel) | rodina | objekt | ano | ✅ výplň otvoru (základ 19), IfcWindow / IfcDoor |
| Typ (O1, D1) + instance (poloha, parapet, stav) | ano | „favorit“ | ano | ✅ rozhodnutí 2 |
| Šablony (jedno-, dvoukřídlé, štulp, francouzské, kulaté…) | rodiny | knihovna | ano | ✅ knihovna šablon v kódu (základ 21: kopie s odkazem) |
| Mřížka polí: sloupky, příčky, dělení pole | ne (rodina) | Builder | ano | ✅ obecná mřížka (základ 18 – i pro plášť) |
| Otevírání po polích (O, S, OS, V, posuvné, pevné, levé / pravé) | rodina | ano | ano | ✅ |
| Štulp (dvoukřídlé bez sloupku) | rodina | ano | ? | ✅ dělení bez sloupku |
| Tvar: rovný, oblouk, segment, šikmý, kruh | rodiny | ano | „horní hrana“ | ✅ rovný, půlkruh, segment, šikmý, kruh; ⏳ lichoběžník, trojúhelník |
| Rám: šířka, hloubka, barva, materiál; křídlo | rodina | ano | ano | ✅ |
| Stavební otvor vs. rám (připojovací spára) | rodina | ano | ? | ✅ spára v typu, výpis obojí |
| Osazení v tloušťce (od líce, střed, k jádru) | rodina | ano | ano | ✅ |
| Strana otvírání (Flip Facing), levé / pravé (Flip Hand) | ano | ano | ano | ✅ instance |
| Ostění rovné / zalomené (polodrážka) vně / uvnitř | rodina | ano | ? | ✅ vlevo / vpravo / nahoře zvlášť |
| Ostění šikmé (rozšíření) vlevo / vpravo / nahoře | rodina | ano | ? | ✅ v půdorysu i 3D; nahoře ve 3D schodovitě |
| Parapet vnitřní / vnější, přesahy | rodina | ano | ano | ✅ |
| Nadpraží rovné / obloukové / šikmé | rodina | ano | ano | ✅ podle tvaru okna |
| Překlad (výrobek, výška, uložení) | rodina | ano | ano | 🟡 údaje ve výpisu; ⏳ kresba v řezu |
| Šambrána / obklad ostění | rodina | ano | ? | ⏳ |
| Zárubeň dveří (ocelová, obložková), práh | rodina | ano | ? | ✅ rám dveří + práh; ⏳ obložková zárubeň přes líc |
| Zábradlí francouzského okna | rodina | ano | ? | ✅ jednoduché (madlo + příčle) |
| Příčky ve skle (Muntins, „špros“) | rodina | ano | ? | ⏳ |
| Žaluzie, rolety, okenice, sítě | rodina | ano | ? | ⏳ (pole v datech „stínění“ později) |
| Kování: klika / madlo, rozeta / štít, zámek a vložka, závěsy, samozavírač, mikroventilace, dětská pojistka | rodina (vnořená) | Hardware v objektu | ? | ✅ parametr typu z knihovny kování, 3D v jemné podrobnosti, výpis (doplněk uživatele 2026-11-29) |
| Půdorysná značka ČSN ve 3 podrobnostech | rodina | ano | ano | ✅ přes funkci grafiky |
| Oblouk otvírání dveří, posuvné šipkou | ano | ano | ano | ✅ |
| Okno nad rovinou řezu čárkovaně | nastavení | ano | ? | ✅ jedno pravidlo pro všechny otvory |
| Značka otvírání v pohledu (trojúhelníky) | rodina | ano | ano | ✅ v editoru, ve výpisu, ve fasádě 🟡 |
| Popis okna (značka, š × v, parapet) | Tag | Marker | ano | ✅ |
| 3D těleso (rám, křídla, sklo, parapety) | ano | ano | ano | ✅ |
| Editor se 3D náhledem, dělení klikem | – | Builder | ano (2D) | ✅ 2D pohled + 3D náhled |
| Převzít členění z jiného okna | – | – | ano | ✅ |
| Výpis oken a dveří (obecný výkaz) | ano | ano | ano | ✅ |
| IFC IfcWindow / IfcDoor, typy, Pset, lining | ano | ano | ano | ✅ |
| Okno v řezu (rám, sklo, parapety) | ano | ano | ano | ✅ zjednodušeně (obrysy) |
| Výškové kóty parapetu a nadpraží v řezu | ano | ano | ? | ⏳ (řezy „Další krok“ 1) |
| Pset_WindowCommon / DoorCommon | ano | ano | ano | ✅ |
| Klasifikace, dokumenty | ano | ano | ano | ⏳ (obecně pro všechny prvky) |
| Sluneční maska okna | – | – | ano | ⏳ nápad (máme `sun/`) |
| Vlastní 3D výplň (OBJ / GLB, AI skript) | – | GDL | – | ⏳ rozhodnutí 2 – později |
| Střešní okno (kolmo k rovině střechy) | rodina | ano | ano | ⏳ s otvory ve střeše (základ 19) |
| Rohové okno, arkýř (bay) | rodina | ano | ? | ⏳ |

## 3a. Kování (doplněk uživatele 2026-11-29)

- **Revit:** klika je vnořená rodina v rodině dveří, výška a typ jsou parametry typu; v půdorysu 1:100 / 1:50
  se nekreslí, ve 3D a v pohledu jen v jemné podrobnosti. **Archicad:** „Handle / Hardware“ v nastavení
  okna a dveří – typ kliky, výška (dveře výchozí 1050 mm), strana podle otvírání, zobrazení jen ve 3D a pohledu.
- **Česká praxe:** dveřní kování je klika–klika, klika–koule (vchodové dveře zvenku koule), madlo (vchodové
  dveře zvenku, dlouhé svislé), okenní klika (u OS uprostřed boku křídla), posuvné madlo (HS, posuvné dveře,
  u dveří do pouzdra mušle). Rozeta (kulatá) nebo štít (dlouhý); zámek: bez zámku, obyčejný (dozický klíč),
  cylindrická vložka (FAB), WC zámek (otočný knoflík a signálka). Závěsy (panty) 2 u vnitřních dveří, 3
  u vchodových a těžkých; strana závěsů = levé / pravé podle ČSN EN 12519, klika na opačné straně.
  Samozavírač (požární a vchodové dveře), mikroventilace (OS kování), dětská pojistka (uzamykatelná klika).
  Výška kliky dveří 1050 mm nad čistou podlahou (běžná praxe; bezbariérově 800–1100 mm).
- **Výpis oken a dveří** uvádí kování textem (např. „klika–klika, rozeta, vložka FAB, 3 závěsy“).

## 4. Šablony (knihovna)

Dveře: jednokřídlé plné, jednokřídlé prosklené, s nadsvětlíkem, s bočním světlíkem, dvoukřídlé, posuvné
(po stěně), vchodové (s bočním světlíkem, otvírání ven), balkonové (prosklené OS), HS portál.
Okna: jednokřídlé OS, dvoukřídlé se sloupkem, dvoukřídlé se štulpem, trojdílné s nadsvětlíkem, pevné,
francouzské (do podlahy, se zábradlím), půlkruhové (oblouk), kruhové, šikmé (pod střechou).
Střešní okno (kolmo ke střeše) až s otvory ve střeše.

## 5. Ostění a nadpraží – tvary

- **Rovné** (výchozí): plochy kolmo k líci.
- **Zalomené (polodrážka, ozub):** u zvoleného líce (vně / uvnitř) je otvor o `šířka` užší do hloubky
  `hloubka`; okno se schová za ozub. Zvlášť vlevo / vpravo / nahoře.
- **Šikmé (rozšíření, špaleta):** od okna k líci se otvor rozšiřuje o `šířka` (úhel se dopočítá); typicky
  uvnitř u starých domů, aby šlo víc světla. Zvlášť vlevo / vpravo / nahoře.
- **Nadpraží** sleduje tvar okna (rovné, oblouk, segment, šikmé); otvor ve stěně má tvar okna + spára.

## Zdroje

Shrnuto z nápověd výrobců (bez přesných odkazů – stránky se mění s verzemi): Autodesk Revit Help
(Window / Door families, Flip Hand / Flip Facing, Window Schedule), Graphisoft Archicad Help (Window / Door
Settings – Reveal, Sill & Board, Lintel, Casing; Custom Window / Door Panel Builder; Marker), Vectorworks
Help (Window / Door tool, Window Styles), buildingSMART IFC4 (IfcWindow, IfcDoor, IfcWindowType,
IfcWindowLiningProperties, IfcWindowPanelProperties, Pset_WindowCommon, Pset_DoorCommon, IfcRelFillsElement),
screenshoty Ardit Designer od uživatele (2026-11-29). Normy jen názvem (text není v repu): ČSN 01 3420
Výkresy pozemních staveb; ČSN EN 12519 Okna a dveře – terminologie; ČSN 74 6077 Okna a vnější dveře –
požadavky na zabudování; ČSN 74 3305 Ochranná zábradlí.
