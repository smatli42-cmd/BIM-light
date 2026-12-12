# Katalog typů čar (úkol uživatele 2026-12-01)

Slova uživatele: „U všech čar … se nemění při změně měřítka například u čárkované čáry velikost čárek, což by
mělo, aby čára byla vždycky stejně. Nastuduj si, jak mají správně čáry na výkresech vypadat, přidej ty, co se
běžně používají, a udělej, ať se správně mění s měřítkem.“

Kód: `packages/core/src/line-type/` (knihovna, přizpůsobení vzoru, použití v generátorech), vykreslení
`apps/web/src/render/line-dash.ts`, dotaz `lineType.list`, scéna `?ukazka=typy-car`.

## 1. Nastudováno

### ISO 128-20 (ČSN ISO 128-20, základní konvence pro čáry)

- 15 základních typů (01 plná … 15). Délky prvků jsou **násobky tloušťky čáry d**: tečka ≤ 0,5d
  (v CAD knihovnách, např. FreeCAD TechDraw, 1d), mezera 3d, krátká čárka 6d, čárka 12d, dlouhá čárka 24d,
  velká mezera 18d.
- Sestavy: 02 čárkovaná (čárka, mezera), 03 čárkovaná řídká (čárka, velká mezera), 04 čerchovaná (dlouhá
  čárka, mezera, tečka, mezera), 05 dvojčerchovaná, 06 trojčerchovaná, 07 tečkovaná, 08 dlouhá + krátká
  čárka, 10 čárka-tečka (krátká čerchovaná) …
- Čára **začíná a končí čárkou**, osy a čerchované čáry se **protínají v čárkách**; krátké osy se smí kreslit
  plnou tenkou čarou. Délka čárek, teček a mezer jednoho typu je na celém výkresu stejná.
- ISO 128-21 popisuje, jak vzor napasovat na délku čáry (celý počet opakování + čárka).

### ISO 128-23 / ČSN 01 3420 (čáry ve stavebních výkresech; ČSN 01 3420 je stále platná, část pravidel
převzala ČSN EN ISO 7519 z 2024)

| Typ | Použití ve stavebních výkresech |
| --- | --- |
| 01 plná tlustá / velmi tlustá | obrysy řezaných konstrukcí, tlusté konce stopy řezu |
| 01 plná tenká | viditelné hrany pod rovinou řezu, kóty, šrafy, odkazové čáry |
| 02 čárkovaná | skryté hrany pod rovinou řezu, bourání, hranice |
| 04 čerchovaná tenká | osy, osy souměrnosti, stopa roviny řezu mezi tlustými konci |
| 05 dvojčerchovaná | **všechny konstrukce nad rovinou řezu** (překlady, trámy, otvory ve stropě…; tlustá, pero `ABOVE_PEN`), hranice pozemku (tlustá), obrysy přilehlých částí, krajní polohy pohyblivých částí *(nad řezem: U1 2026-12-06, opraveno téhož dne z jedné tečky na dvě, zdroj skripta ČVUT FA, Jirka, Pozemní stavitelství I, 2021)* |
| 07 tečkovaná | ISO 128-23: obrysy částí **před** rovinou řezu; pomocné a orientační čáry |

Poměr tlouštěk tenká : tlustá : velmi tlustá = 1 : 2 : 4 (ČSN 01 3420).

### Revit a Archicad

- **Revit** – Line Patterns: čárka / tečka / mezera v délce **na papíře**, nezávislé na měřítku pohledu
  („délka při tisku“); tloušťky čar modelu se měřítkem mění (tabulka Line Weights).
- **Archicad** – Line Types: *Scale Independent* (vzor na papíře stejný v každém měřítku, čárky mění počet)
  nebo *Scale with Plan / Scale dependent* (vzor v jednotkách modelu, při změně měřítka se mění na papíře).

Zdroje: ISO 128-20:1996 (náhled iTeh), FreeCAD `TechDraw/LineGroup/ISO.128.20.1996.*.csv`, podklad VUT FAST
„Výkresy, čáry, písmo, šrafy“ (AH01), tzb-info přehled norem třídy 01 34, nápověda Revit „Line Patterns“,
fórum Graphisoft „Line type scales“.

## 2. Stav před úpravou (zjištěno v kódu)

- Typ čáry nesla každá čára kresby (`Stroke.lineType`: plná, čárkovaná, tečkovaná, čerchovaná).
- Sandbox kreslil čárkování **pevným polem v pixelech obrazovky** (`DASH` v `render/primitives.ts`), proto se
  čárky neměnily s měřítkem pohledu ani se zoomem a čára nezačínala čárkou.
- Generátory (stěna, deska, střecha, trám nad řezem, otvor, značka řezu, osa…) psaly „dashed“ / „dash-dot“
  přímo v kódu, každý zvlášť.

## 3. Knihovna typů čar (vzor v mm na papíře)

| id | název | ISO | vzor (mm na papíře) | použití |
| --- | --- | --- | --- | --- |
| solid | plná | 01 | – | obrysy, viditelné hrany, kóty |
| dashed | čárkovaná | 02 | 6 / 1,5 | skryté hrany pod rovinou řezu, bourání |
| dashed-short | čárkovaná krátká | z 02 | 3 / 1,5 | drobné skryté hrany, otevírání |
| dashed-fine | čárkovaná drobná | z 02 | 0,6 / 0,3 | otevírání okna v půdorysu (vzor uživatele 2026-12-10) |
| dashed-long | čárkovaná dlouhá | z 02 | 12 / 3 | dlouhé skryté hrany ve velkém měřítku |
| dashed-spaced | čárkovaná řídká | 03 | 6 / 9 | orientační hranice |
| dash-dot | čerchovaná | 04 | 12 / 1,5 / 0,5 / 1,5 | osy, stopa roviny řezu |
| dash-dot-short | čerchovaná krátká | 10 | 6 / 1,5 / 0,5 / 1,5 | osy malých prvků |
| long-short-dash | čerchovaná s čárkou | 08 | 12 / 1,5 / 3 / 1,5 | osy, kde tečka zaniká |
| dash-double-dot | dvojčerchovaná | 05 | 12 / 1,5 / 0,5 / 1,5 / 0,5 / 1,5 | konstrukce nad rovinou řezu, hranice pozemku, přilehlé části |
| dash-double-dot-fine | dvojčerchovaná drobná | z 05 | 3 / 0,5 / 0,25 / 0,5 / 0,25 / 0,5 | výchozí „Nad rovinou řezu“ a střešní okna v půdorysu (připomínka uživatele 2026-12-12, STAV-okna-dvere RC 50) |
| dotted | tečkovaná | 07 | 0,5 / 1,5 | části před rovinou řezu, pomocné čáry |

Použití v generátorech je na jednom místě (`line-type/uses.ts`, `LINE_USE`): nad řezem dvojčerchovaně,
osa a stopa řezu čerchovaně, skryté hrany a hranice (čára 1,30 m v podkroví) čárkovaně. **Čára nad rovinou řezu je
vždy ve všech výkresech čerchovaná se dvěma tečkami (ISO 128-2 typ 05), nehledě na prvek** (U1 2026-12-06 zadala
„čerchovaně“, opraveno téhož dne na dvě tečky; zdroj: skripta ČVUT FA, Jirka, Pozemní stavitelství I, 2021: „nad:
čerchovaně se 2 tečkami, osy prvků: čerchovaně s 1 tečkou, zakryté hmotou: čárkovaně“; pořadí při splývání: řezové
a viditelné > zakryté > hrany nad > řezová rovina > osy). **Tloušťka:** jedno číslo pera `ABOVE_PEN` v `uses.ts`
(výchozí 5 = tlustá podle skript; uživatel si tloušťku ověří, změna = jedna hodnota; všechny generátory berou čáru
z `aboveStroke()`). Rozhodl Code: pero je konstanta jádra, ne nastavení stylu pohledu (to by chtělo novou kategorii
grafiky; zatím nepotřeba).

## 4. Rozhodl Code (k potvrzení)

1. **Vzor v mm na papíře, ne v násobcích tloušťky pera.** Základ 29 říká, že měřítko mění jen tloušťky čar;
   kdyby vzor byl násobkem d, měnil by se s tabulkou per v každém měřítku. Proto pevné mm na papíře jako
   Revit a Archicad *Scale Independent*; hodnoty jsou prvky ISO 128-20 pro **referenční d = 0,5 mm** (stejně
   jako AutoCAD `acad_iso…w100` v měřítku 0,5). Tlustá čerchovaná (stopa řezu) má stejný vzor, liší se perem.
2. **Čára začíná a končí čárkou** (ISO 128-20, ISO 128-21): vzor se natáhne nebo zkrátí stejným poměrem
   (nejvýš na polovinu / dvojnásobek), aby se do délky vešel celý počet opakování + čárka. Čára kratší
   než polovina „čárka + vzor“ je plná (ISO: krátké osy plnou čarou). U lomené čáry a obrysu se počítá
   celková délka (rohy nemusí padnout do čárky – Otevřené 2).
3. **Na obrazovce se čárky zvětšují se zoomem** jako texty a šrafy (jsou na papíře); tloušťka čáry
   zůstává stálá v pixelech (jako dosud). Při velkém oddálení se vzor nezmenší pod 8 px, aby čárkovaná čára
   nezšedla do plné.
4. **Bez migrace:** původní ids (solid, dashed, dotted, dash-dot) zůstaly, nové typy jsou nová ids;
   neznámé id se kreslí plně.
5. Pomocné čáry rozhraní (náhledy nástrojů v řezu, výběrový obdélník) jdou stejným vykreslením, takže
   i jejich čárky jsou na papíře; vlastní čárkování trackeru a přichytávání (overlay) zůstalo v px obrazovky.

## 5. Otevřené

1. Vlastní typy čar v projektu (editor, kopie z knihovny jako u šraf, základ 21) – zatím jen vestavěná
   knihovna v jádře.
2. Osy a obrysy se protínají v čárkách jen u přímé čáry; u lomené čáry a při křížení dvou os to vyžaduje
   posun vzoru podle průsečíků (ISO 128-20) – zatím ne.
3. Typ čáry v pravidlech grafiky stylu: data i schéma už znají celou knihovnu, v rozhraní chybí editor
   pravidel stylu; výběr ze seznamu s náhledem je zatím u 2D kresby. Volba „použití → typ čáry“ ve stylu
   (např. nad řezem tečkovaně podle ISO 128-23) by šla přes `LINE_USE` ve stylu.
4. Tisk a export (PDF, DXF): vzor v mm na papíře je připravený, export zatím není.
