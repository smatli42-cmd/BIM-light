# Stav – povrchy místností: výkres obkladu (rozvinutý pohled)

Starší kroky povrchů (zóny, přiřazení, spárořez v půdorysu, výkazy) jsou v `docs/STAV-archiv-2.md`, spáry ve 3D
v `docs/STAV-3d.md`. Zadání: `docs/rozhodnuti-prvky-stavby.md` sekce 9.

## Průzkum praxe (2026-12-07, krátký, web)

- Kladečský plán / „spárořez“ je běžný výstup návrhářů koupelen pro obkladače: pohledy stěn, plán dlažby,
  materiály, lišty a spárovací hmota; spárořez odsouhlasuje investor
  ([ptacek.sk katalog](https://www.ptacek.sk/media/sd_attachment/s/k/sk-katalog-kupelni-26.pdf),
  [smlouvy.gov.cz – rekonstrukce místnosti](https://smlouvy.gov.cz/smlouva/soubor/26798159/P%C5%99%C3%ADloha%20%C4%8D.%201.%20Rekonstrukce%20m%C3%ADstnosti.pdf),
  [estav.cz](https://www.estav.cz/cz/2175.jak-si-ne-oblozit-koupelnu/gallery?thumbs=1)).
- Sada výkresů koupelny: půdorys, **čtyři pohledy stěn každý zvlášť** (rozvinutý pás jsem nenašel), schéma
  obkladu; pohled se jmenuje podle směru pohledu
  ([coohom](https://www.coohom.com/article/working-drawings-for-bathroom-design-secrets-pros-swear-by)).
- Rozvržení: od osy stěny posunuté tak, aby u rohů nezbyl úzký řez; mez ořezu asi třetina dlaždice nebo
  ~50 mm (obkladači „ne pod 10 cm“); vodorovné spáry podle dolní a horní řady, horní řez pod půl dlaždice →
  posun o půl výšky ([Fine Homebuilding](https://www.finehomebuilding.com/project-guides/tiling/tiling-bathroom-walls-layout),
  [denik.cz](https://www.denik.cz/bydleni/obloz-a-poloz-si-sam-20140711.html)). Spára 2 mm (do 150 mm), 2–8 mm
  u velkých formátů ([hornbach.cz](https://hornbach.cz/navody/jak-pripravit-podklad-pro-dlazbu-a-obklady)).
- Revit: Split Face + Paint, nebo Parts / Divide Parts (citlivé na změny stěny); Archicad: 2D výplň, vektorová
  šrafa materiálu, nebo obklad jako tenká stěna; řezy a plochy počítá jen doplněk ArchiTiles
  ([Autodesk](https://help.autodesk.com/cloudhelp/2022/ENU/Revit-Model/files/GUID-4EA91033-A8E8-47F3-8D1C-2AB92CA7A935.htm),
  [Graphisoft fórum](https://community.graphisoft.com/t5/Modeling/What-is-the-best-way-to-tile-a-bathroom/td-p/39668)).
- Strop: pohled nahoru zrcadlově (reflected ceiling plan) = orientace půdorysu
  ([RoomSketcher](https://www.roomsketcher.com/?p=23428), [Bricsys](https://help.bricsys.com/en-us/document/bricscad-bim/design-documentation/define-reflected-ceiling-plan)).
- Nenalezeno (rozhodnuto podle Revitu / Archicadu, viz Rozhodl Code): značení stěn A–D, symbol počátku,
  zvýraznění úzkých řezů, legenda, měřítko, tloušťky čar.

## Hotovo (výkres obkladu, 2026-12-07; scéna `?ukazka=vykres-obkladu`, koupelna i v `?ukazka=dum`)

- Jádro `room-elevation/`: pohled projektu `model.roomElevations` (místnost + stěna `wallId:strana` nebo
  celá místnost, měřítko výchozí 1:25, styl, místní úpravy; migrace 75 → 76). Kresba `drawRoomElevation` se
  počítá z ploch povrchů a spárořezu (nic se neukládá): panel na každý úsek líce (pohled zevnitř), výplně zón,
  hranice zón přerušené v otvorech, obrysy otvorů, obrys perem řezu; střední podrobnost + spáry, úzké řezy
  (výplň) a počátek (křížek s kroužkem); jemná + rozměry řezaných kusů. Kóty: výšky zón vlevo, výšky otvorů
  vpravo, řetězec otvorů a délka dole, nadpis „Pohled A“. U celé místnosti druhá řada: dlažba podlahy a obklad
  stropu (pohled nahoru zrcadlově), mají-li formát. Pod výkresem legenda úprav (formát, spára, m², celé +
  řezané, úzké řezy). Grafika jen přes funkci grafiky (`look.ts`).
- Příkazy `roomElevation.create / update / delete` (update i podrobnost), dotaz `roomElevation.list` (stěny,
  otvory, počátky a jejich poloha ve výkresu). Smazání místnosti smaže i její výkresy.
- Posun počátku: `elevationOrigins` + `originParams` → stejný příkaz `covering.setOrigin` jako v půdorysu.
- Aplikace: výkres v okně jako řez (záložka, výběr, styl, podrobnost, měřítko), tažení křížku s náhledem
  a jedním příkazem (jedno Ctrl+Z), Obsah → Projekt → Výkresy obkladu (klik, dvojklik přejmenuje, Delete),
  info box místnosti → Povrchy → Výkres obkladu / Pohled na stěnu.
- Testy `room-elevation/*.test.ts`, AI `ai/scenario-tile-drawing.test.ts`, ukázka
  `samples/vykres-obkladu-sample.test.ts`, e2e `vykres-obkladu.spec.ts`; nápověda `napoveda/prvky/sparorez.md`.

## Rozhodl Code (k potvrzení)

1. Stěny každá zvlášť vedle sebe (praxe), ne spojitý rozvinutý pás; mezera 32 mm na papíře.
2. Označení A, B, C…: A = stěna, na kterou se díváme nejvíc k +Y (sever modelu), dál po směru hodin = stěna
   vpravo (Revit Interior Elevation má 4 šipky S, V, J, Z); pohled na jednu stěnu si označení ponechá.
3. Úzký řez = světle červená výplň (`NARROW_CUT_FILL`) jako vlastní výchozí grafika (patro 1); pravidlo
   nebo styl ji přepíše. Mez úzkého řezu beze změny (`narrowLimit`: třetina, aspoň 50 mm).
4. Počátek spárořezu = křížek s kroužkem 4 mm na papíře (`paperSizes.tileOriginMark`), pero pohledu úpravy.
5. Podlaha (půdorys dlažby) a strop (zrcadlově) se v pohledu celé místnosti kreslí jen s formátem dlaždic;
   strop se svislým posunem obráceně (tah nahoru ve výkresu = křížek jde s myší).
6. Výchozí styl výkresu: styl prvního půdorysu, je-li hrubý (Studie), tak první se střední podrobností
   (Projekt) – výkres obkladu bez spár nedává smysl. Měřítko 1:25 (praxe 1:20–1:25).
7. Kóty jsou generované (ne uložené kóty), stejná kresba jako délková kóta v řezu, nastavení kót stylu.
8. Smazání místnosti smaže i její výkresy obkladu (pohled bez místnosti nemá co kreslit), smazání stěny
   výkres jedné stěny nesmaže – jako Revit (pohled zůstane, kreslí hlášku); celistvost modelu je čistá.
9. Změna stylu výkresu zruší místní úpravy včetně podrobnosti (stejně jako u řezu).

## Otevřené

- Kazetový podhled s rastrem: druh `ceiling` nemá formát dlaždic (`TILED_KINDS`); obklad stropu jde dnes
  přiřazením typu obkladu stropu. Přidat formát i podhledu = změna `TILED_KINDS` bez přidání formátu
  existujícím podhledům (SDK).
- Zařizovací předměty (vana, WC, umyvadlo) v pohledu – až budou v modelu.
- Ostění v pohledu (boky a nadpraží jako proužky kolem okna), vazba spárořezu přes roh (spára navazuje na
  sousední stěnu), zarovnání na osu zařizovacího předmětu.
- Výkres obkladu na listu (etapa 7), tisk / PDF; uložené kóty a popisky v pohledu (anotace pohledu).
- Výběr a karta prvku v okně výkresu (dnes jen tažení počátku a posun / zoom).
- Fronta nálezů: R1207-4 (výkon tažení počátku), R1207-5 (výkres smazané stěny).
