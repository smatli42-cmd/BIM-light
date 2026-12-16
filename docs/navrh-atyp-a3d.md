# Návrh A3d – ohýbaná deska a lamely po dráze (k odsouhlasení)

Stupeň **funkce v řadě atypu** (2026-12-16), etapa zařazená uživatelem hned po A3b, před A3c
(`STAV-nabytek-atyp.md` › A3d). Navazuje na `navrh-atyp-nabytek-2.md` (kap. 3.1, 3.2, 4, A3) a na A3b
(`nahledy/a3b`: dílec z obrysu, profilový dílec, dráha z Editoru 2D, SCHEMA 116). Kód až po schválení
návrhu a po sloučení A3b do `main`.

**Vzor:** výkres obslužného pultu pro truhláře (1:20, půdorys, čelní a boční pohled, řez) od uživatele.
Do repa jde jen tvar a rozměry jako vymyšlený **„pult recepce“**: celkem 3 000 × 1 700, výška 750 =
nohy 140 + lamelový obklad 585 + pracovní deska 25 (LTD 18 + přesah); levá část se zaobleným koncem,
přední hrana z rovného úseku přes oblouk do rovné části 2 000; obklad z lamel dřevodekor na černém filcu.

## 1. Průzkum praxe

### 1.1 Výrobní programy

| Program | Ohýbaná deska | Lamely / opakovaný dílec | Co převezmeme |
|---|---|---|---|
| **Polyboard** | Ohýbaný dílec neumí; doporučení výrobce: aproximace segmenty (každý segment = samostatný dílec), nebo obrys z DXF jen jako tvar hrany / výřez. | – | Neopakovat: segmenty místo oblouku dávají špatný výpis. |
| **Cabinet Vision** | „Advanced shape editor“ – oblé skříně dle uživatelů fóra běžně (neověřeno dokumentací). | – | Oblouk jako tvar dráhy, ne segmenty. |
| **imos iX, TopSolid Wood** | Veřejná dokumentace k ohýbaným dílcům nenalezena (neověřeno). Obecně: dílec = náčrt + tloušťka, tažení po dráze. | Pole / rozmístění po křivce (neověřeno). | Dílec tažený po dráze (máme z A3b). |
| **SketchUp + OpenCutList** | Model z ploch; výpis bere **obalový kvádr** – ohýbaný dílec ve výpisu nesedí, rozvinutí se dělá ručně a „vnitřní a vnější líc mají jinou délku“ (fórum). | Kopie komponent (Follow Me, pole). | Výpis musí znát **rozvinutou délku**, ne obal. |
| **Revit / Archicad** | Stěna / obklad po oblouku; Revit „Sweep“ po dráze. | Revit: mřížka lehké obvodové stěny – rozmístění **pevná vzdálenost / pevný počet / největší vzdálenost** + zarovnání začátek / střed / konec. Archicad: profil a „Rozvinutý pohled“ interiéru. | Volby rozmístění lamel podle Revitu. |

### 1.2 Lamelové obklady (výrobci)

- **Akustické lamelové panely** (Wood UPP Akupanel a podobné): lamely z MDF s dýhou / dekorem nalepené
  v pevné rozteči na **černý akustický filc** (PET). Lamela 27 × 13 mm, délka 240 cm (katalog výrobce);
  panel obvykle 600 mm široký, tloušťka celkem ~21 mm (12 lamela + 9 filc – údaj obdobného výrobce).
  Rozteč ~40 mm (mezera ~13 mm) je obecná znalost, neověřeno katalogem.
- **Na oblouk:** filc drží rozteč, panel jde ohnout **vypukle** (lamely ven, mezery se vpředu otevřou);
  výrobce flexibilního panelu doporučuje poloměr ≥ 300 mm. Pevný MDF podklad se láme pod R 3–4 m –
  na oblouk jen filc nebo textilie. Na **vyduté** ploše se lamely vpředu k sobě přibližují, až se dotknou.
- **Kotvení:** šrouby přes filc (6–9 na panel) nebo lepidlo na rub; panel se **řeže na výšku** (u pultu
  585) a zbytek se použije jinde – truhlář počítá panely, ne jednotlivé lamely.
- Samostatné lamely (masiv, MDF) se lepí / šroubují na podklad v rozteči podle šablony – na oblouku je
  rozteč „přesná práce“, měří se po podkladu.

### 1.3 Ohýbané desky

| Způsob | Tloušťky | Nejmenší poloměr (zdroj) | Poznámka |
|---|---|---|---|
| **Ohýbaná překližka** (bending ply, „luan“, ohyb po vláknech) | 5, 8 mm | 8 mm: **R 80** (dodavatel UK); jiný výrobce: R 12″ ≈ 300 mm | 2–3 vrstvy lepené na šablonu, navrch dýha / laminát. |
| **Flexi MDF** (nářezy po ~5 mm na rubu) | 6, 9 mm (obvykle) | Výrobce udává „nejtěsnější poloměry“ bez čísla; vlhčení líce pro menší R. | Vždy 2 vrstvy nářezy k sobě (Topan Form). |
| **Nářezy do běžné desky** (kerf) | 12–19 mm | Podle hustoty nářezů – zkouška na vzorku | Méně materiálu mezi nářezy = menší R, slabší dílec. |
| **Lamino / LTD** | 18 mm | **neohýbá se** | Rovné úseky pultu. |

**Konstrukce oblého pultu v praxi** (WoodWeb, víc truhlářů): horní a spodní deska vyříznutá do oblouku,
svislá žebra po ~300 mm, plášť **2 vrstvy ohýbané překližky** lepené a sešité na žebra, **rovné úseky
z běžné desky**, spoj v tečném bodě (zakrytý lištou nebo obkladem). Ve výrobní dokumentaci: poloměr,
středový úhel, rozvinutá délka, materiál a počet vrstev; výpis „ohýbaná, tvar dle výkresu / šablony“.
Doporučení dodavatelů: nejmenší poloměr ověřit vzorkem → u nás **kontrola s nastavitelnou mezí, hláška,
nic se nezablokuje**.

**Shrnutí:** výrobní programy ohýbané dílce řeší slabě (segmenty, obal). Truhlář potřebuje: **kusy dle
druhu úseku** (rovný z desky, oblouk z ohýbaného materiálu), **rozvinutou délku**, poloměr a úhel; u lamel
**počet, délku, rozteč a počet panelů** k objednání.

## 2. Pojetí

Atyp z dílců (návrh kap. 3) dostane dva nové druhy dílce, oba po **dráze v půdorysu** z A3b (body +
oblouky + křivka z Editoru 2D, `part-path.ts`, blok *Dráha* v okně Editoru 2D):

1. **Ohýbaná deska** – svislý pás výšky *h* a tloušťky *t* po dráze. Dráha leží na zvoleném líci (vnější /
   osa / vnitřní). Dělí se na **kusy v tečných bodech**: rovný úsek = obyčejný dílec z materiálu role,
   oblouk = ohýbaný kus z **materiálu ohybu** (ohýbaná překližka, flexi MDF, nářezy) s počtem vrstev.
2. **Lamelový obklad** – lamely z **profilu knihovny** (A3a/ED5) svisle (kolmo na dráhu, radiálně) v rozteči
   po dráze, s **podkladem** (filc / MDF / žádný). Hostitel = ohýbaná deska (líc), líc rovné desky nebo
   samostatná dráha. Lamela je jeden profil, v datech se neukládá každá zvlášť – počet a polohy počítá jádro.

Dráha jde i **podle obrysu dílce** (např. pracovní desky z A3b): úsek obrysu + odsazení (přesah desky 25).
Dráha pak **sleduje obrys** (základ 4 – geometrie k hostiteli); ruční úprava dráhy vazbu zruší.

## 3. Datový model (SCHEMA +1, bez migrací – vývojová fáze)

```ts
// Cabinet – nová pole (chybí = nic); kvádrová logika desek (kóty, tah, přihrádky) se jich netýká (A3b RC 6).
bentBoards?: readonly BentBoard[];
slatClads?: readonly SlatClad[];

interface PartPathFollow { boardId: string; from: number; to: number; offset: number } // úsek obrysu

interface BentBoard extends PartPathData {     // path, arcs, closed (A3b), rovina vždy půdorys
  id: string; name: string; role: BoardRole;   // výchozí role 'panel'
  pathBlockId?: Id; follow?: PartPathFollow;
  z: number; height: number; thickness: number;
  face: 'outer' | 'center' | 'inner';          // kde leží dráha vůči tloušťce (výchozí outer)
  materialId?: Id | null;                      // rovné kusy; chybí = podle role
  bend: { kind: 'bendPly' | 'flexMdf' | 'kerf'; layers: number; materialId?: Id | null; minRadius?: number };
  split?: 'tangent' | 'none';                  // kusy v tečných bodech (výchozí) / celý pás ohýbaný
  maxPiece?: number;                           // nejdelší kus (formát desky), výchozí 2 800
}

interface SlatClad {
  id: string; name: string; role: BoardRole;   // výchozí 'panel'; materiál lamel z role nebo materialId
  host: { kind: 'bent'; id: string } | { kind: 'board'; id: string; face: 'front' | 'back' }
      | ({ kind: 'path'; pathBlockId?: Id; follow?: PartPathFollow } & PartPathData);
  profileId: Id;                               // průřez lamely (šablony lamela-27x13, lamela-40x20, pulkulata-30)
  z: number; height: number;                   // spodek a délka lamely
  from?: number; to?: number;                  // odsazení od začátku / konce dráhy
  layout: { kind: 'pitch' | 'count' | 'maxPitch'; value: number; justify: 'start' | 'center' | 'end' };
  backing?: { kind: 'felt' | 'board'; thickness: number; materialId?: Id | null };
  supply?: { kind: 'slats'; stock: number } | { kind: 'panels'; width: number; length: number };
  materialId?: Id | null;
}
```

- Nová role dílce se **nezavádí** (`panel` = obklad, materiál a dekor z role jako dnes); filc = nový
  materiál knihovny *Filc akustický černý* (barva u materiálu, šrafa samostatně – základ 34).
- Výpočet: `cabinet/bent-board.ts` (kusy, rozvinuté délky, poloměry), `geometry/slat-layout.ts` (**obecné
  rozmístění po dráze – mimo `cabinet/`**, ať ho později převezmou povrchy a stěny), `cabinet/slat-clad.ts`.
- Tělesa: ohýbaná deska po tětivách 3° (jako lišta A3b); lamela = konvexní kusy profilu × výška, jedno
  těleso sdílené všemi lamelami (instance), polohy z rozmístění.

## 4. Příkazy pro AI a dotazy (základy 6, 15)

| Příkaz / dotaz | Co dělá |
|---|---|
| `cabinet.addBentBoard {cabinetId, path, arcs?, blockId?, follow?, z, height, thickness, face?, bend?}` | Přidá ohýbanou desku |
| `cabinet.setBentBoard {cabinetId, id, …}`, `cabinet.deleteBentBoard` | Úprava, smazání (lamely na ní se smažou s ní, hláška) |
| `cabinet.editBentPath` / `cabinet.applyBentPath` | Dráha v okně Editoru 2D (stejný blok *Dráha* jako lišta A3b, jeden krok Zpět) |
| `cabinet.addSlats {cabinetId, host, profileId, z, height, layout, backing?, supply?}` | Přidá lamelový obklad |
| `cabinet.setSlats`, `cabinet.deleteSlats` | Úprava, smazání |
| dotaz `cabinet.bentBoards` | Kusy (rovný / ohýbaný), rozvinutá délka po líci a ose, R, úhel, hlášky |
| dotaz `cabinet.slats` | Počet, délka, skutečná rozteč, bm, panely, hlášky (dotyk na vyduté ploše) |

Šablony profilů lamel jako ED5 (`profile.fromTemplate`). Krok ve scénáři `ai/scenario-atyp-a3d.test.ts`:
„pult recepce“ jednou dávkou – deska z obrysu, ohýbaná deska podle obrysu, lamely, výpis.

## 5. Grafika (vše přes funkci grafiky, žádná pevná pera ani barvy – základy 11, 32)

| Kde | Ohýbaná deska | Lamely |
|---|---|---|
| **Půdorys projektu** | Pás mezi líci (oblouky skutečné), čárkou spoj kusů v tečném bodě jen v podrobné | Hrubá a střední: obalová čára obkladu (pás lamel + podklad); podrobná (1:20 a víc): zuby lamel |
| **Pohled** (editor atypu, výkres atypu) | Obrys průmětu; tečné body tenkou čarou | **Průmět každé lamely** (svislé hrany) – na oblouku se samy zhušťují jako na výkresu vzoru; lamely za ohybem skryté |
| **Řez** | Šrafa materiálu ohybu, vrstvy tenkou čarou | Průřez profilu lamely se šrafou materiálu, filc výplní materiálu |
| **3D** | Plné těleso po tětivách 3° | Každá lamela; podklad jako pás |

- Kóty: půdorys a editor dostanou **kótu poloměru** k oblouku dráhy (2D jádro kót, A3b); v pohledu výška
  obkladu a odskok od podlahy jako dosud.
- **Rozvinutý pohled** pásu (rovná „mapa“ lamel pro výrobce) v A3d **není** – průmět stačí (vzor má
  průmět); jde přidat jako navazující funkci.

## 6. Výpis dílců

| Řádek | Příklad (pult recepce) |
|---|---|
| Rovný kus ohýbané desky | „Čelo pultu 1 · LTD 18 · 550 × 585 × 18“ |
| Ohýbaný kus | „Čelo pultu 2 · flexi MDF 2 × 9 · 1 571 × 585 × 18 · R 1 000 / 90°, vnější líc 1 571, vnitřní 1 543; tvar dle výkresu“ |
| Lamely | „Lamela 27 × 13 · délka 585 · 103 ks · rozteč 40 · celkem 60,3 bm“ |
| Podklad | „Filc černý 9 mm · pás 4 121 × 585 · 2,41 m²“ |
| Nákup (volitelně) | panely 600 × 2 400: „2 ks (7 dílů 600 × 585, 4 díly z panelu)“ / pruty 2 400: „26 ks“ |

Délka ohýbaného kusu = **po líci, na kterém leží dráha** (výchozí vnější), druhý líc v poznámce. Přířez
bez přídavku (přídavek si přidá výrobce, volba `bend.allowance` pro pozdější rozšíření).

## 7. Akceptační list (ukázka `?flags=a3d&ukazka=a3d` – pult recepce)

1. Pracovní deska pultu z obrysu (A3b) → **Ohýbaná deska › Podle obrysu**: vyberu přední hranu od
   levého konce po pravý, odsazení 25 → pás 140–725 nad podlahou po rovném úseku 550, oblouku R 1 000
   a rovném 2 000; ve 3D, půdorysu, pohledu i řezu.
2. Výpis: tři kusy – 550 a 2 000 z LTD 18, oblouk 1 571 z flexi MDF 2 × 9 s poznámkou R / úhel
   / líce. Volba *celý pás ohýbaný* → jeden kus 4 121.
3. Změna oblouku pracovní desky na R 800 (Upravit obrys) → čelo i lamely jdou s ní; jeden krok Zpět
   vrátí obojí.
4. Poloměr R 60 u flexi MDF (mez 100) → hláška „poloměr pod mezí materiálu“ u dílce i ve výpisu, dílec
   zůstane.
5. **Lamely** na čelo: profil Lamela 27 × 13, rozteč 40 na střed, filc 9 mm černý → 103 lamel délky 585;
   v pohledu zhuštěné na oblouku; výpis lamely, bm a filc m²; panely 600 × 2 400 → počet panelů.
6. Rozmístění *pevný počet 80* → skutečná rozteč v info boxu a v dotazu; *největší rozteč 45* →
   rovnoměrně, rozteč ≤ 45.
7. Lamely na vyduté straně oblouku R 150 → hláška „lamely se vpředu dotýkají“; lamely na líci rovné
   desky (dvířka) fungují taky.
8. AI: celý pult jedním `ai_batch` příkazy z registru, dotazy `cabinet.bentBoards` a `cabinet.slats` dají
   stejná čísla jako výpis; krok ve scénáři AI.

## 8. Rozhodl Code (k potvrzení; každé je nastavitelné)

1. **Kusy v tečných bodech** – rovné úseky z desky role, oblouky z materiálu ohybu (praxe WoodWeb);
   volba `split: 'none'` = celý pás ohýbaný. Kus delší než `maxPiece` (2 800) se dělí na půl s hláškou.
2. **Dráha = vnější líc** (strana obkladu), volba osa / vnitřní líc.
3. **Meze poloměru** podle druhu ohybu jako data (nastavitelné u materiálu ohybu): ohýbaná překližka 8 mm
   R 80, flexi MDF R 100, nářezy R 300, deska bez úpravy oblouk = hláška. Jen hláška, nic se nezablokuje.
4. **Lamela kolmo na dráhu, rozteč po líci podkladu** (filc drží rozteč, vpředu se mezery otevřou).
   Výchozí rozmístění *pevná rozteč 40, na střed* (symetrické zbytky na koncích, Revit).
5. **Lamely se neukládají po kusech** – jen pravidlo; ruční vyjmutí jedné lamely (vynechat u dvířek)
   v A3d není, jde přes `from` / `to` nebo dva obklady.
6. **Výpis lamel po typech** (profil × délka × počet), panely / pruty jen když je zvolen nákup.
7. **Podle obrysu** dráha sleduje obrys dílce (vazba `follow`); zrušení vazby ruční úpravou dráhy.
8. Půdorys: lamely jednotlivě jen v **podrobné** kresbě (základ 5), jinak obal obkladu.
9. **IFC:** ohýbaná deska `IfcSystemFurnitureElement` s `IfcFixedReferenceSweptAreaSolid` (obdélník t × h
   po `IfcCompositeCurve` z úseček a oblouků); obklad jeden `IfcSystemFurnitureElement` „Lamelový obklad“
   s `IfcMappedItem` lamely × n a vlastnostmi počet / délka / rozteč.
10. Přepínač `a3d`, náhled `nahledy/a3d` (formát dat), ukázka pult recepce, nápověda `prvky/nabytek.md`
    › Atyp: ohýbaná deska a lamely.

## 9. Odhad a rizika

- **Odhad:** ~2,5 dne – A3d1 ohýbaná deska + podle obrysu (1 den), A3d2 lamely + výpis + grafika
  (1–1,5 dne). SCHEMA o +1 nad `main` po sloučení A3b (dnes by to bylo 117).
- **Výkon:** ~100 lamel × kusy profilu; řešení sdílené těleso lamely a kreslení průmětu bez skrytých hran
  zvlášť po lamelách (cíl < 50 ms, `STAV-vykon.md`).
- **Skryté čáry v pohledu** u lamel za ohybem – jednoduché pravidlo podle normály, ne obecný výpočet.
- **Sledování obrysu** při A3b natažení obrysu s obloukem (riziko A3b-1) – dráha se přepočítá z výsledku.
- **Velikost souborů** `cabinet/` u limitu – vše nové do nových souborů (základ 33).
- **Souběh:** A3c (styly čel) sahá do stejné složky – až po A3d (pořadí uživatele).
- Čísla výrobců (rozteč 40, meze poloměru flexi MDF a nářezů) nejsou ověřená katalogem – proto data
  s možností změny.

## 10. Otázka pro uživatele

**Mají lamely po dráze umět hned i obklad stěny v místnosti (povrchy), nebo v A3d jen nábytek?**
Doporučení: v A3d jen nábytek (pult), výpočet rozmístění je ale obecný (`geometry/slat-layout.ts`),
takže obklad stěny lamelami pak přijde jako malá navazující funkce v površích.

**Odpověď uživatele 2026-12-16: „Jen nábytek“.** A3d = jen nábytek; obklad stěny lamelami je navazující
funkce v površích (fronta). Kód A3d až po sloučení A3b.

## Zdroje

- Polyboard, ohýbaná dvířka: https://wooddesigner.org/forum/polyboard/curved-doors/ ; tvarování desek:
  https://wooddesigner.org/how-to-shape-boards-in-polyboard/
- Cabinet Vision, oblé skříně (fórum): https://www.woodweb.com/cgi-bin/forums/cad.pl?read=766255
- SketchUp / OpenCutList rozvinutí: https://community.sketchucation.com/post/1311055
- Lamely Wood UPP (rozměr lamely, filc): https://woodupp.eu/products/installation-products-lamella-stone-240-cm.oembed
- Flexibilní lamelový panel, R 300: https://www.thepanelhub.com/products/acoustic-slat-wood-wall-panels-white-felt ;
  Woodflex 21 mm (12 + 9 filc): https://archipro.com.au/product/woodflex-flexible-acoustic-wood-slat-wall-panel-walnut-veneer-2700mm-x-600mm-modern-furniture
- Lamely na textilii a pevný podklad R 3–4 m: https://stavrosdecor.com/articles/reechnye-paneli-dlya-radiusnykh-fasadov-reshenie-dlya-gnutoy-mebeli-bez-slozhnoy-frezerovki/
- Ohýbaná překližka 8 mm R 80: https://sheetmaterialswholesale.co.uk/?p=4753 ; R 12″:
  https://www.columbiaforestproducts.com/plywood/radius-bending-plywood
- Flexi MDF: https://www.designingbuildings.co.uk/wiki/Flexible_MDF ; Topan Form:
  https://fries24.de/out/media/verarbeitungshinweise_topan_form.pdf
- Konstrukce oblého pultu: https://woodweb.com/knowledge_base/Building_a_Curved_Reception_Desk.html ;
  https://www.woodweb.com/knowledge_base/Building_a_Curved_Countertop_Reception_Desk.html
- Nářezy: https://www.woodsmith.com/article/the-secrets-of-kerf-bending/
