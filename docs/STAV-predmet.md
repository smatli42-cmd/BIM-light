# STAV – jednotný předmět (model + uložení + funkce)

Návrh: `docs/navrh-jednotny-predmet.md`. Navazuje P2b vlastní šablony (`docs/STAV-p2b.md`).

## Stav

- 2026-12-18: **návrh schválen** uživatelem („souhlasím, je to velký krok, že se to sjednotí“). Rozhodl Code
  1–18 (návrh kap. 8) potvrzené.
- Pořadí (odpověď na otázku kap. 10, „Nejdřív převést dnešní věci na jednotný předmět, pak ostatní“):
  **J1 → J2 → J3**, pak **P2b PS2** (s J6), pak zbytek (J4, J5, PS3–PS8, J8 po PS4, J7 a P5 později).
- Okna, dveře a otvory ve stěnách, deskách a střechách se nemění (základ 19) – v návrhu jsou jen pro srovnání.
- J3 a J5 začnou až po sloučení oprav skříní a posuvných dveří (`cabinet/accessories.ts`, `cabinet/handles.ts`).

## Etapy

| Etapa | Obsah | Stav |
|---|---|---|
| J1 | uložení jako data (`Item.mount`, `followMounts`, `faceFrame`) | **schváleno 2026-12-18**, zapnuto natrvalo |
| J2 | výřez z modelu (role dílu výřez, dřez a varná deska) | **schváleno 2026-12-18**, v `main` 2026-12-19 |
| J3 | doplňky stolu jako předměty | **schváleno 2026-12-19** se zbytkem náhledu `nahledy/predmet-j2`, v `main` |
| J4 | funkce jako data (IFC, výkaz, elektro značka) | **schváleno 2026-12-20**, v `main` (SCHEMA 134) |
| J5 | úchytky z modelu | – |
| J6 | do P2b PS2 (funkce, povolená uložení, díl výřez, svislý líc) | **schváleno 2026-12-19** s PS2, v `main` |
| J7, J8 | kování na dílci; značky po pohledech, štafáž, zařizovací předměty | – |

## Postup řady J (pokyn uživatele 2026-12-18)

Schválené etapy se staví na sobě v jedné náhledové větvi `nahledy/predmet-j2` (náhled
`…/nahled/predmet-j2/`) a do `main` se sloučí najednou později – na web se nedávají po jedné. Uživatel:
„všechno funguje, ale není potřeba to dávat na web, protože nedělám žádné projekty. Pokud se to může sloučit
až později a ušetří se tím tokeny, tak to nedělej. Pokračuje J3.“

## J1 – akceptační list (testy `item/mount.test.ts`, scénář `ai/scenario-predmet.test.ts`)

1. Mikrovlnka s `mount { kind: 'face' }` nad pracovní deskou → uložení na horním líci desky, výška = horní líc
   (návrh 3.2).
2. Posun skříní s deskou → mikrovlnka jde s nimi (návrh 3.3).
3. Tiskárna na stole → hostitel = deska stolu; posun stolu ji posune, změna výšky stolu ji zvedne.
4. Digestoř `side: 'bottom'` pod horní skříňkou → horní hrana kusu na spodním líci skříňky.
5. Smazaná pracovní deska nebo zmenšený stůl → kus zůstane volně na místě s hláškou, příkaz nepadá (RC5).
6. `item.update`: posun po ploše projde; bod mimo plochu = chyba; `elevation` u kusu na ploše = chyba (RC6).
7. Kopie stolu s tiskárnou → kopie tiskárny leží na kopii stolu.
8. `item.list` / `appliance.list` vrací `mount` (volný = `{ kind: 'free' }`); vestavný spotřebič = `kind: 'slot'`.

Ukázka `?ukazka=predmet` (přepínač `predmet` zapnut natrvalo 2026-12-18): řádek Uložení v info boxu a pokládání
na plochu nástrojem Předmět. Data (`Item.mount` místo `Item.host`) platí i bez přepínače.

## Schválení J1 a připomínky (2026-12-18)

- Uživatel: „Tiskárna na stole se pohybuje se stolem, jak má.“ „Jinak je to OK.“ → přepínač `predmet` zapnut.
- **Opraveno:** „mikrovlnka je na desce, ale když pohnu skříní a deska, která je na skříni, odjede, tak
  mikrovlnka je na místě“. Příčina: soustava pracovní desky byla soustava její *první* skříňky; posun jiné
  skříňky (té pod mikrovlnkou) desku nad ní přepočítal, ale mikrovlnku ne – a posun první skříňky naopak
  mikrovlnku odvezl. Teď si uložení na desce pamatuje skříňku pod kusem (`mount.host.cabinet`, Rozhodl Code 9);
  testy `item/mount.test.ts` 11–12 a krok scénáře AI. Myš i AI posouvají týmž příkazem `selection.move`.
- **Fronta po P2b PS6 a A5 sestavách – kuchyňská linka jako sestava.** Uživatel: „podle mě by se měla dělat
  i kuchyňská linka jako sestava v editoru nábytku, až bude hotový, a pak to možná bude fungovat trochu
  jinak“. Teď se nic nemění; po editoru šablon (PS6) a sestavách (A5) navrhnout linku (skříňky + deska +
  spotřebiče) jako sestavu a znovu posoudit, k čemu se váže kus na desce.
- **Značky předmětů v Editoru 2D** (zapsáno do etapy J8): značka typu (`ItemType.planSymbols`) bude blok účelu
  „Značka“ v okně Editoru 2D (`docs/STAV-editor-2d.md`, ED2) a malý editor značek zanikne. Uživatel:
  „rozhodně to tam chci přesunout, protože v tomto malinkém editoru jsou velice omezené možnosti kreslení“.
  Malý editor se do J8 neupravuje.
- Drobnost do fronty: `docs/fronta-nalezu-2.md` PR-J1-1.

## Rozhodl Code (k potvrzení) – J1

1. `mount` je nepovinný – chybí = volně stojící kus; dotazy vracejí `{ kind: 'free' }`, příkazy ho přijmou.
   `point`, `rotation` a `elevation` zůstávají na kusu jako dopočtený stav (kreslení a výkazy se nemění).
2. Přihrádka (`kind: 'slot'`) nese dnešní vazbu spotřebiče beze změny (cabinetId, path, space). Parametr
   příkazů `host` nahradil `mount` – dvě cesty vedle sebe nejsou.
3. V J1 jen horní a spodní líc; boční líce a hostitel „jiný předmět“ přijdou s J3 / J8.
4. Soustava plochy: pracovní deska = soustava skříňky pod kusem (bod 9); dílec = soustava skříně posunutá do rohu
   dílce. `u, v` = střed kusu, `angle` = natočení kusu proti skříni (jako hostitelská plocha v Revitu).
5. Výška: horní líc = líc − zapuštění výřezu (u varné desky), spodní líc = líc − výška kusu.
6. Bez `host` se plocha vybere pod středem kusu: nahoře přednost pracovní deska, pak nejvyšší vodorovný dílec;
   dole nejnižší.
7. Posun nebo kopie samotného kusu plochu přepočte; vyjede-li mimo plochu, zůstane volně s hláškou. Výslovný
   `item.update` s bodem mimo plochu je chyba. Změna parametrů drží střed kusu na místě.
8. Změna velikosti stolu zachová id desky stolu (ověřeno testem), takže tiskárna zůstane uložená.
9. (Oprava 2026-12-18) Uložení na pracovní desce nese i skříňku pod středem kusu (`host: { worktop, cabinet }`);
   kus jde s ní, posun jiných skříněk pod deskou ho nechá stát (jako kus hostovaný na části plochy v Revitu).
   Vypadne-li skříňka z desky (smazaná), uložení se přepočte z dnešní polohy – kus zůstane na místě, nebo
   volně s hláškou, když už pod ním deska není. Bez `cabinet` (parametr příkazu) se skříňka najde pod kusem.
   Posun samotného kusu na jinou skříňku ho převáže k ní.

## J2 – akceptační list (testy `cutout/item-cut.test.ts`, scénář `ai/scenario-predmet.test.ts`)

Výchozí commit `369395bf`. Návrh: etapa J2, kap. 3.1, 4 ř. 2–3, Rozhodl Code 2–6 a 13.

1. Dřez a varná deska bez `mount` nad pracovní deskou → `item.place` je uloží na horní líc desky (`mount face`);
   výřez v desce dává díl výřez modelu (dřez 600 × 500 → 560 × 460 R10, varná deska 590 × 520 → 560 × 490),
   střed výřezu = střed kusu, lem / sklo na horním líci – rozměry a výšky jako před J2.
2. Posun skříňky, na které dřez leží (`selection.move`), posune dřez i výřez; posun jiné skříňky pod deskou
   je nechá stát (chyba z J1 nesmí vzniknout znovu). Posun skříní s deskou posune vše.
3. Dřez mimo desku: `item.place` bez plochy pod kusem = chyba příkazu; `item.update` bodem mimo plochu = chyba;
   tah kusu mimo plochy → volně s hláškou a výřez zmizí; tah na jinou pracovní desku → převáže se k ní a výřez
   je v ní.
4. Smazaná pracovní deska → dřez volně na místě s hláškou, výřez nikde (ani ve stropu skříňky pod ním).
   Volně stojící dřez (`mount free`) výřez nedělá; zbouraný také ne.
5. Umyvadlo na skříňce bez pracovní desky → výřez ve stropu skříňky (hostitel = dílec).
6. Digestoř: komínová bez `elevation` nad pracovní deskou stojí volně se spodkem 650 nad deskou, jinde 1 500;
   vestavná pod horní skříňkou se uloží na její spodní líc; `appliance.placeHood` beze změny.
7. Výřez v řezu a 3D jako dnes (zlaté snímky beze změny). `itemType.setCutout` a výřez v datech typu zanikly
   (rozměr výřezu = parametry modelu); `SCHEMA_VERSION` 127 (po sloučení do main, kde byla 126 pracovní deska).
8. `item.list` vrací u kusu `cutout` (hostitel, id, tvar a rozměr výřezu) – AI výřez vidí.

## Rozhodl Code (k potvrzení) – J2

1. Díl výřez = `ItemShape.cuts` (kvádr nebo válec v soustavě kusu) vedle těles `boxes` – kresba, řez a 3D těla
   se nemění. Horní podstava dílu = líc plochy (návrh 3.1: díly pod lícem); výška kusu na horním líci =
   líc − horní podstava výřezu. Výřez se dělá jen v hostiteli z uložení (RC4), nikdy podle bodu.
2. Šablona s dílem výřez bez `mount` se položí na horní líc pod středem kusu (jako hostovaný prvek v Revitu);
   výslovně `mount { kind: "free" }` = stojí volně bez výřezu. Skříňka pod dřez s lištami bez desky plochu
   nemá → chyba příkazu (dřív tam výřez také nevznikl).
3. Tah kusu na ploše mimo jeho plochu (rozšíření J1 RC7): leží-li střed nad jinou plochou, kus se k ní převáže
   (jako gravitace v Archicadu); jinak volně s hláškou. Smazaný hostitel kus nepřeváže – zůstane volně (RC5).
4. Velikost výřezu jen z parametrů modelu; úprava dílu výřez přijde s editorem šablon (P2b PS6 / J6).
5. Digestoř (RC13): komínová = volně, spodek 650 nad pracovní deskou pod středem, jinak 1 500 (šablona);
   vestavná = spodní líc horní skříňky nad ní, jinak volně 1 500. Nástroj Předmět digestoř na horní líc
   desky nepokládá (o uložení rozhodne jádro).
6. Výřez od kusu má id kusu (další díly výřez `id-2`, `id-3` …) a `source` = id kusu jako dosud.

## Schválení J2 (2026-12-18)

- Uživatel: „všechno funguje“ → J2 schválena, Rozhodl Code J2 1–6 potvrzené. Do `main` zatím nejde (postup
  řady J výše).

## J3 – akceptační list (testy `cabinet/atyp-a4-table.test.ts`, `item/table-accessories.test.ts`, scénář `ai/scenario-atyp-a4.test.ts`)

Výchozí commit `835b25d9` (J1 + J2). Návrh: etapa J3, kap. 3.2, 3.4, 4 ř. 4, 5.2.

1. Čtyři vestavěné šablony předmětů (druh doplněk) s rozměry z A4 RC 8: průchodka kabelů `grommet` ø 60,
   výklopný blok zásuvek 3× 230 V + 2× USB `powerBlock` 420 × 130 × 100, zásuvka pod deskou `deskDrawer`
   500 × 400 × 90, kabelový žlab `cableTray` 800 × 130 × 100. IFC: průchodka, zásuvka a žlab
   `IfcDiscreteAccessory` (kování), blok `IfcOutlet.POWEROUTLET` (el. přístroj).
2. `item.place` bez `mount` nad deskou stolu: průchodka a blok se položí na horní líc desky a vyříznou výřez
   z dílu výřez modelu (kruh ø 60; obdélník 420 × 130 R5 přes celou tloušťku), víko bloku v líci desky;
   zásuvka a žlab visí pod spodním lícem desky. Bez desky pod bodem = chyba příkazu. `mount.u, v` položí kus
   na plochu bodem v soustavě plochy (klik v editoru stolu, AI „200 mm od levé hrany“).
3. Výřez je v `board.cutouts` desky stolu se `source` = id kusu. Výřez, který by přesáhl plochu (průchodka na
   hraně desky), je chyba příkazu `item.place` / `item.update` – platí i pro dřez na pracovní desce.
4. Posun stolu posune doplňky i výřezy, změna výšky stolu je zvedne. Tah levé nebo přední hrany desky nechá
   doplňky stát v půdorysu (jako A4). Zmenšení stolu, po kterém doplněk nebo jeho výřez vyjde z desky → kus
   zůstane volně na místě s hláškou, výřez zmizí (J1 bod 5).
5. Výpis kování stolu (`cabinet.parts`, výkaz atypů, panel Dílce) čte předměty-kování a el. přístroje uložené
   na dílcích stolu; řádky jako dnes („Průchodka kabelů ø 60 mm“, „Výklopný blok zásuvek 3× 230 V + 2× USB
   420 × 130 mm“, „Zásuvka pod deskou 500 × 400 mm“). Tiskárna na stole v kování není.
6. Editor stolu: panel Stůl › Doplňky desky – tlačítko čeká na klik do desky v půdorysu editoru
   (`item.place`), seznam ukazuje kusy na desce, × kus smaže (`item.delete`). Pohledy editoru doplňky kreslí.
7. Zrušeno: `Cabinet.accessories`, `TableAccessory`, `cabinet/accessories.ts`, příkazy
   `cabinet.addAccessory / updateAccessory / removeAccessory`, výřezy `acc-*`. `cabinet.table` vrací místo
   doplňků `items` (kusy na desce stolu). `SCHEMA_VERSION` beze změny (vývojová fáze).
8. `item.list` vrací `cutouts` (všechny výřezy kusu, ne jen první). Ukázka `atyp-stoly` staví doplňky
   předměty a vypadá jako dřív.

## Rozhodl Code (k potvrzení) – J3

1. Šuplík a žlab pod deskou: šablona nese `under` – bez `mount` (a s `mount face` bez `side`) visí na
   spodním líci plochy, na které by stál (deska stolu, pracovní deska), ne na nejnižším dílci skříně.
2. Kus na ploše leží celý výřezem v ploše (dřív A4 RC 6 „doplněk mimo desku = chyba“): výřez přes hranu je
   chyba příkazu; tah kusu nebo zmenšení plochy, po kterém výřez přesáhne, kus uvolní s hláškou (J1 RC5).
   Tělo kusu bez výřezu smí přes hranu přesahovat (lampa, tiskárna – rozhoduje střed jako v J1).
3. Zmenšení stolu s doplňkem mimo desku už příkaz neodmítne (dřív A4 RC 6): doplněk zůstane volně s hláškou
   – schválené J1 bod 5 má přednost před návrhem kap. 3.2 („mimo plochu = chyba“).
4. Tah levé / přední hrany desky stolu posune počátek stolu; kusy na desce se přepočtou tak, aby stály
   v půdorysu na místě (jako dřív doplňky A4 a hostované prvky v Revitu při protažení hostitele). Změna
   šířky panelem / `cabinet.setTable` drží kus vůči rohu desky (návrh 3.2).
5. Do kování atypu patří kusy s IFC kování (`IfcDiscreteAccessory`) a el. přístroj (`IfcOutlet`) uložené na
   jeho dílcích; funkce jako data (J4) to později nahradí, název řádku = název šablony + rozměr.
6. `mount.u, v, angle` (nepovinné) = střed a natočení kusu v soustavě plochy; s nimi není třeba `point`.
7. Doplňky se v půdorysu kreslí jako předměty (průchodka a blok obrysem, zásuvka a žlab pod deskou
   čárkovaně) – dřív v půdorysu stolu nebyly. V řezu předmět nezakrývá dílce stolu (jako mikrovlnka na desce):
   v řezu A domu zmizela čárkovaná hrana lubu za zásuvkou. Pohledy stolu jsou beze změny.
8. Testy J2 a spotřebičů měly dřez a varnou desku přes přední hranu desky o 80 mm; podle bodu 2 je to chyba,
   kusy v testech posunuté o 120–160 mm ke stěně (kontroly beze změny).
9. Seznam Doplňky desky ukazuje jen kování a el. přístroje na stole (jako výpis kování) – tiskárna nebo lampa
   na stole v něm není. Smazaný stůl nechá doplňky volně na místě s hláškou (J1 bod 5); kopie samotného stolu
   doplňky nekopíruje, kopie stolu s doplňky je položí na kopii (Revit: prvky na ploše hostitele).
10. Připomínka 2026-12-18: doplňky ve 3D jako šedá tělesa (průchodka plochým kruhovým víčkem bez límce,
   blok a žlab skříní); editor stolu 3D bere i kusy na desce. Podnož a luby pod deskou v půdorysu skrytou
   čarou `cabinet.hidden` (zakrývá je deska); svislá noha v půdorysu průřezem 40 × 40. Modrý obrys průchodky
   a bloku byl pomocný obrys výřezu v editoru, ne výběr – výřez doplňku obtahuje doplněk sám (černě).
   Ukázková zásuvka posunuta za přední lub (v 300); kontrola kolize kusu pod deskou s podnoží jde jako
   samostatná věc později.

## Předávka J2

- J1 je na webu (přepínač `predmet` zapnut natrvalo; odstranění přepínače podle `zapnout-flag` později).
- Kus na pracovní desce nese `host.cabinet` (skříňka pod kusem) – výřez dřezu / varné desky v J2 jde se stejnou
  skříňkou; `faceMountAt` / `facePose` z `item/face-frame.ts` to už řeší.

- Výřez v pracovní desce se dnes hledá podle bodu (`cutout/follow.ts`); v J2 ho vezme z `mount` kusu
  (varná deska a dřez s `mount face` na desce). `cutoutSpecOf` je už exportovaný (používá `face-frame.ts`).
- `appliance.placeHood` a výška digestoře nad deskou → digestoř s `mount face bottom` pod skříňkou nebo volně.
- Varná deska se dnes ještě pokládá bez `mount` (scéna `spotrebice`); J2 ji převede.

## Předávka J3

- J2 je v náhledu `nahledy/predmet-j2` (`SCHEMA_VERSION` 127 po sloučení do main). Výřez od kusu počítá `itemCutouts` v
  `cutout/follow.ts` z `ItemShape.cuts` a `mount face top`; nová šablona s dílem výřez nepotřebuje nic dalšího.
- Hostitel plochy dílce skříně je `{ board: [cabinetId, boardId] }` – doplněk stolu (průchodka, blok zásuvek)
  může ležet na desce stolu stejně a díl výřez mu vyřízne otvor v dílci (výřez se uloží do `board.cutouts`).
- Výchozí uložení při vložení: `defaultFaceSide` v `item/place-default.ts` (díl výřez → horní líc); J3 tam
  přidá doplňky stolu, ať se položí na desku stolu samy.
- Zrušené: `itemType.setCutout`, `ItemType.cutout`, `appliance/hood.ts` (přesunuto do `item/place-default.ts`).
- Nezměněno (patří J3 / J5): `cabinet/accessories.ts`, `cabinet/handles.ts`.
- `item.list` vrací u kusu jen první díl výřez (`cutout`); kdyby šablona J3 měla dílů víc, vrátit seznam.

## Předávka P2b PS2 (s J6)

- J3 je v náhledu `nahledy/predmet-j2` nad J2 (`SCHEMA_VERSION` 126 beze změny). Doplněk = vestavěná šablona
  (`item/templates/table-accessories.ts`) s dílem výřez (`ItemShape.cuts`) a příznakem `under` v
  `TemplateSpec` (visí pod plochou). PS2 + J6: vlastní šablona převezme `kind`, povolená uložení (`mounts`)
  a díl výřez; adaptér na `ItemTemplate` pak `under` nahradí povoleným uložením `faceBottom`.
- Uložení na ploše: `item.place` / `item.update` s `mount { kind: 'face', host, side?, u?, v?, angle? }`
  (`commands/item/mount.ts`); výchozí strana `defaultFaceSide` a `hangsUnder` v `item/place-default.ts`.
  Výřez musí celý ležet v ploše (`item/face-cuts.ts`, volá ho `facePose`) – vlastní šablona s výřezem to má
  zadarmo.
- Kování atypu z předmětů: `cabinet/item-fittings.ts` (`itemsOnCabinet`, `itemFittingRows` podle IFC
  `IfcDiscreteAccessory` / `IfcOutlet`); J4 „funkce jako data“ to nahradí funkcí šablony.
- `item.list` vrací `cutouts` (všechny výřezy kusu). `cabinet.table` vrací `items` místo `accessories`.
- Panel stolu (`apps/web/src/ui/cabinet-editor/TableProps.tsx`) má výčet čtyř šablon natvrdo; s PS2 ho
  nahradí šablony druhu doplněk z knihovny.
- Nezměněno (J5): úchytky v `cabinet/handles.ts` – soubor jen přidává řádky kování z předmětů.

## Rozhodl Code (k potvrzení) – PS2 + J6

Akceptace: scénář `ai/scenario-sablony.test.ts`, scéna `?ukazka=sablony` (`samples/sablony-sample.test.ts`).

1. Vlastní šablona je v modelu `Model.itemTemplates` (`SCHEMA_VERSION` 127 společně s J2, J3 a J6 – v `main` už byla 126 pracovní deska); typ odkazuje `source: { custom: id }`
   místo `{ template }`. `item.place { template }` bere klíč vestavěné šablony i id vlastní.
2. Funkce šablony (6 hodnot) dává druh kusu a třídu IFC; když chybí `ifcClass`, platí výchozí třída funkce.
3. Povolená uložení: vlastní šablona dovolí jen svá (výchozí `['free']`), první je výchozí; `faceBottom` bez
   `faceTop` = visí pod plochou. Vestavěné šablony se nehlídají (jako dosud).
4. Svislý líc (J6): hostitel = svislý dílec skříně (bok, čelo), vnější líc (od středu skříně). `u` = podél dílce
   od jeho rohu, `v` = výška středu kusu nad spodní hranou dílce; kus hledí ven, úhel v rovině líce není.
   Díly výřez za lícem (y < 0) = obdélníkový výřez `dx × dz` v dílci; výřez mimo dílec = chyba. Bez `host`
   svislý líc nejde (plochu nelze odhadnout z bodu).
5. Změna šablony přepočítá kusy jako změna rodiny v Revitu: odebraná míra zmizí (hláška), hodnota mimo nový
   rozsah se posune na mez (hláška). Kus, který neprojde kontrolou, dostane `Item.stale` (chyba) a drží starý
   tvar, dokud se neopraví – nic se nemaže.
6. Definice je platná, když se při výchozích mírách spočítá bez chyb a projde kontrolami; jinak create /
   update vrátí chybu s cestou (`derived[0].formula …`).
7. Míra ano/ne je 0 / 1 (v info boxu zaškrtávátko). Mimo rozsah při vložení či změně kusu = chyba.
8. Chybějící šablona (rozbitý soubor) = zástupný kvádr a chyba kontroly celistvosti.
9. Názvy šablon jsou jedinečné: kopie a stejné jméno = „Název (2)“; přejmenování na obsazené jméno = chyba.
10. Smazání šablony, kterou používá typ, se odmítne s výčtem typů (jako Revit: rodina v projektu).
11. Bez přepínače `?flags=`: změna formátu dat jde jen do náhledu `nahledy/predmet-j2` (postup řady J).
12. Úprava šablony, která odebere uložení používané kusy (např. `faceSide`, když zásuvka sedí v boku), se
    odmítne s počtem kusů – nejdřív je přesuň nebo smaž (jako Revit: rodina hostovaná plochou nejde změnit na
    jiného hostitele, dokud v projektu stojí kusy). Chybějící `params` / `roles` / `parts` v definici = prázdné.

## J5 – akceptační list (testy `cabinet/handle-type.test.ts`, scénář `ai/scenario-cabinet.test.ts`; schváleno 2026-12-19)

1. Madlo ze šablony skříně vypadá stejně – tělesa, pohled na čelo, zlaté snímky beze změny.
2. Výpis kování má stejné texty („Madlo rozteč 160 mm“, „Knoflík Ø 30 mm“, „Úchytková lišta 564 mm“).
3. Madlo 160 na dvou přihrádkách = jeden typ U1; madlo 320 = typ U2 s vlastním řádkem kování.
4. Kopie typu U1 přejmenovaná na „Madlo nerez“ s roztečí 192 na jedné přihrádce = vlastní řádek kování.
5. `itemType.update` rozteče U1 změní všechna madla U1 (tělesa i kování).
6. Tlačný otvírač = bez typu, bez tělesa, řádek „Tlačný otvírač“.
7. Typ použitý jako úchytka nejde smazat; `item.place` šablony úchytky je chyba s radou.
8. Kopie skříně do jiného projektu nese typ úchytky; `cabinet.parts` vrací `typeId`; krok ve scénáři AI.

## Rozhodl Code (schváleno 2026-12-19) – J5

1. Vestavěné šablony `handleBar` (Madlo, rozteč 32–1200), `handleKnob` (Knoflík, Ø 10–100), `handleEdge`
   (Úchytková lišta, délka 0 = celá hrana); předpona U, IFC `IfcDiscreteAccessory`.
2. Úchytky nejsou v katalogu Předmět (šablona `front: true`); `item.place` úchytky = chyba.
3. Uložené pravidlo `{typeId?, orient, place, side, edge}`; druh (madlo / knoflík / lišta / tlačný) se odvodí
   ze šablony typu.
4. `cabinet.setSpace` / `setFront` › `handle` přijme `{typeId}` nebo `{template, params}`: najde typ se stejnou
   šablonou a parametry, jinak založí nový (U1, U2…); `{template: 'push'}` = tlačný otvírač.
5. Úprava parametrů typu změní všechna čela, která ho používají (jako typ v Revitu).
6. Řádek kování = název typu (lišta + délka, je-li „celá hrana“).
7. Typy úchytek jsou v seznamu typů předmětů (přejmenovat, kopírovat, upravit).
8. Změna formátu = náhled `nahledy/predmet-j5`, `SCHEMA_VERSION` 131 (vývojová fáze bez převodu).
9. Pevné kvádry úchytek v `cabinet/handles.ts` jsou smazané ve stejné změně.

## J4 – akceptační list (testy `electro/legend-rows.test.ts`, `electro/draw-furniture.test.ts`, scénář `ai/scenario-predmet-j4.test.ts`; schváleno 2026-12-19)

Výchozí commit `edf96099`. Návrh: kap. 3.3, J4. Ukázka `?ukazka=predmet-funkce`, nápověda `prvky/elektro.md`.

1. Blok el. zásuvek v desce stolu (el. přístroj, `electroTypeId` = El. zásuvka) je v legendě elektro (Ks +1,
   výška 750 = horní líc desky) i ve výpisu kování stolu.
2. Nepočítá dvakrát: 2 zásuvky na stěně + 1 blok → Ks 3, výšky „300 / 750“; blok nevytvoří prvek Elektro.
3. Styl Elektro: blok = ČSN značka zásuvky v barvě skupiny s popiskem +750; Projekt / Studie bez značky.
4. IFC jedním mapováním (`item/functions.ts`): madlo IfcDiscreteAccessory, blok IfcOutlet, typ smí upřesnit.
5. `itemType.update { function: 'hardware' }` → blok zmizí z legendy, v kování zůstane; Zpět vrátí. Doplněk
   (tiskárna) není v kování ani v legendě.
6. Výkazy podle funkce, ne podle místa.
7. AI: `itemType.update { function, electroTypeId, ifcClass }`, dotazy `item.functions`, `electro.legend`.
8. Ukázka a nápověda.
9. (doplnění uživatele 2026-12-19) Legenda má sloupec **Umístění** (stěna / strop / volně / nábytek se značkou
   kusu); přístroje v nábytku jdou ve stylu Elektro odfiltrovat; AI totéž (`display.setItems`,
   `electro.legend { withoutFurniture }`).

## Rozhodl Code – J4 (body 1–7 schváleny 2026-12-19; J4 schváleno 2026-12-20; body 8–14 potvrzeno jako základ, elektro upřesní uživatel později)

1.–7. viz akceptační list v poznámkách koordinátora: tabulka funkcí v `item/functions.ts`; `ItemType.function`
   místo `kind`, `ifcClass?`, `electroTypeId?`, SCHEMA 134 (hlídač pustí jen +1 proti main) bez migrace; zdroj výkazu `electro-legend` (sloupec
   Značka až s úkolem Legenda elektro); 1 kus = 1 kus elektro typu; blok má výchozí El. zásuvku; značku kreslí
   `electro/draw-view.ts`; doplněk bez IFC a výkazu.
8. **Filtr přístrojů v nábytku = položka zobrazení `electro.inFurniture` „Přístroje v nábytku“** (skupina
   Elektro, jen půdorys) – jako podkategorie ve Viditelnosti/Grafice Revitu. Vypíná se ve stylu i v pohledu
   (`display.setItems`); filtr podle parametru by vyžadoval nový mechanismus filtrů pohledu.
9. **Legenda: jeden řádek na symbol**, Umístění = spojený text („stěna, nábytek (S01)“), počet v nábytku
   v poli „Z toho v nábytku“ (skrytý sloupec). Dotaz `electro.legend` umí `location` a `withoutFurniture`.
10. Změna funkce na neelektrickou zahodí `electroTypeId`; neznámý elektro typ je chyba; `electroType.delete`
    odmítne typ použitý typem předmětu. Úprava vlastní šablony přepíše funkci a IFC jejích typů (typ = kopie
    šablony, ruční `ifcClass` typu se tím ztratí) a neelektrická funkce zahodí i `electroTypeId`.
11. Značka v nábytku je **virtuální volný elektro prvek** ve středu kusu s natočením kusu (žádný ElectroElement
    se nevytváří); výška = horní líc plochy uložení nad podlažím, popisek jen když se liší od výchozí výšky typu.
12. Info box typu předmětu má volby **Funkce** a **Elektro typ** („bez elektro typu – není v legendě“).
13. `minDetail` v tabulce funkcí je zatím u všech funkcí „hrubá“ a kresba ho nečte; kování „od jemné“ přijde
    s vrstvou Doplňky (J8), ať se teď nemění vzhled výkresů.
14. `item.list` vrací u typu `ifc` jen třídu (IfcOutlet), `item.templates` třídu s PredefinedType
    (IfcOutlet.POWEROUTLET); sjednotit při exportu IFC.

## Osazení do nábytku – akceptační list (zadání a návrh schváleny 2026-12-22, náhled `nahledy/osazeni`)

Návrh a soupis: `navrh-jednotny-predmet.md` kap. 11. Testy `item/seating/seating.test.ts` (čísla v názvech),
`item/seating/preview.test.ts`, `item/seating/rule.test.ts`, `item-template/seating.test.ts`, scénář `ai/scenario-osazeni.test.ts`, e2e
`osazeni.spec.ts`. Ukázka `?ukazka=osazeni`, nápověda `prvky/predmety.md`.

1. Umyvadlová mísa **na desku** stojí celá nahoře, v desce jen otvor odpadu ø 45 (jako dosud).
2. **Zapuštěná** s 20 mm nad deskou: horní okraj 20 mm nad lícem, otvor podle obrysu mísy v rovině desky; 0 = do roviny.
3. **Pod desku**: okraj na spodním líci, otvor podle vnitřku mísy; spodek se řídí tloušťkou desky.
4. Změna osazení typu přepočte všechny kusy i otvory, jedno Zpět vrátí obojí.
5. Posun, natočení, zrcadlení, změna rozměru, skříňka bez desky a smazaná deska se chovají jako dosud; otvor přes
   hranu desky je chyba.
6. Půdorys pod deskou: hrubá otvor, střední co je otvorem vidět, jemná i zakrytý okraj čárkovaně.
7. Mísa, která pod deskou narazí do stropu, police nebo zásuvky, to hlásí v info boxu, v Kontrole modelu i AI.
8. AI: `item.templates` a `item.list` vrátí povolené volby; `item.place` a `itemType.update { seating }` osazení nastaví.
9. Vlastní šablona osazení popíše (`seating { kinds, above, maxAbove, rim }`), editor šablon ho ukáže, `evaluate` upozorní,
   když chybí.
10. Hlídač: vestavěná šablona s výřezem v ploše bez osazení neprojde testem.
11. **Deska v náhledu** (doplnění uživatele 2026-12-22): předmět s osazením má v náhledu i kus desky s otvorem – pod mísou,
    kolem ní, nebo na jejím okraji. Platí pro dlaždice Vlastních šablon v Knihovně, nástroj Předmět, typ a editor šablon;
    změna osazení nebo míry nad deskou náhled hned překreslí. Předmět bez osazení má náhled beze změny.
12. Deska je jen v náhledu: nemění model, míry, výkaz ani IFC. V editoru šablon jde přepnout na jiné osazení nebo vypnout.

Doplnění 2026-12-22 (uživatel na náhledu volbu nenašel), testy `furniture/under.test.ts`, `item/seating/only-item.test.ts`,
`interaction/select-seated.test.ts`, e2e `osazeni.spec.ts` „14“:

13. **Jeden klik:** klik dovnitř předmětu v desce nebo na ní vybere předmět (půdorys, řez, pohled, 3D), vedle něj skříň;
    předvýběr ukáže totéž. Čára řezu bere klik jen do 5 px od sebe.
14. **Volba na očích:** Osazení do desky je první sekce předmětu, tři dlaždice s řezem, v okně 1366 × 768 bez rolování;
    v nástroji Předmět hned pod šablonou.
15. **Jen tento kus:** jeden příkaz (`item.update { seating }`) změní jeden kus, ostatní kusy typu zůstanou.
16. **Od skříně k předmětu:** skříň, deska a sestava mají řádek „V desce: …“, klik předmět vybere.

## Rozhodl Code – osazení (k potvrzení)

1. **Osazení je na typu** (jako v Revitu): totéž umyvadlo jinak osazené = druhý typ; `item.place { seating }` ho najde,
   nebo založí jako kopii s názvem „… – pod desku“. Přepnutí typu změní všechny jeho kusy.
2. Šablona „Umyvadlo na desku“ se jmenuje **„Umyvadlová mísa“** (jde i zapustit); klíč `washbasinTop` zůstal.
3. Otvor je vždy **průchozí** a bez montážní vůle; polodrážka pro osazení do roviny je ve frontě.
4. Meze „nad deskou“: dřez 0–10 (výchozí 10), varná deska 0–6 (výchozí 6), umyvadlová mísa výchozí 20.
5. Dřez má **dutou vanu jen pod deskou**; výchozí zapuštěný dřez se kreslí jako dosud.
6. Náraz do skříňky **jen upozorňuje**. Zásuvka se počítá jako plný objem (mísa uvnitř by ji nenechala vysunout);
   nosná lišta se hlásí až při zásahu přes 50 mm, u vany se běžně vykrojí.
7. **Elektro** v nábytku se nemění, nehlídá a volbu neukazuje; vlastní elektro šablony se neupozorňují.
8. Osazení, které šablona po úpravě přestane dovolovat, se u typu vrátí na výchozí a program to ohlásí.
9. Umyvadla, dřez i varná deska bez volby zůstala, jak byla; výkaz a IFC se nemění.
10. Výchozí osazení nechá předmět přesně, jak je nakreslený v šabloně (i s dílem pod deskou, např. sifonem).
11. První vložení s jiným než výchozím osazením založí jediný typ; další typ vznikne, až když v projektu už jiný je.
    Kopie se od původního typu liší jen osazením, typ jiného výrobku se stejnými mírami se nepoužije.
12. Náhled s deskou je **pohled zepředu s deskou v řezu** středem otvoru – rozdíl je vidět i na malé dlaždici; ve 3D
    editoru je deska poloprůhledná. Tloušťka 38 mm, přesah 15 % předmětu (25–90 mm).
13. Nástroj Předmět a typ obrázek dosud neměly; dostaly ho jen předměty s osazením, ostatní zůstaly bez něj.
14. Dlaždice ukazuje výchozí osazení šablony; volba Deska v editoru je jen pro zobrazení a neukládá se.
15. Osazení je ve formátu 147 spolu s typy popisek oken a dveří (jedno zvýšení `SCHEMA_VERSION`), bez převodu.
16. **Pořadí kliku v půdorysu:** z nábytku a předmětů pod kurzorem je první ten, který leží nahoře na jiném – předmět
    uložený na horním líci, nebo kus, jehož spodek dosedá (do 10 mm) na vršek jiného (tiskárna, nástavec). Nad sebou platí
    vyšší. Předmět na polici schované ve skříni nahoře není. Ostatní jako dosud: hrana pracovní desky, skříň, předměty na zemi. Pracovní a krycí deska se nezvedají, klik do
    nich dál vybere skříň. Závěsná skříňka nad umyvadlem ho nezakryje. Skupiny a sestavy se nemění (umyvadlo ve skupině =
    klik vybere skupinu). V řezu, pohledu a 3D rozhoduje, co je blíž – tam bylo pořadí správně.
17. **Značka řezu** má dál přednost do 5 px od čáry (jako čára v Revitu) a předvýběr ji nově ukáže; Tab z ní přejde na prvek
    pod ní. Je-li čára řezu
    v pohledu vypnutá (`section.markLine`), chytají se jen konce značky.
18. **Jen tento kus** je přepínač vedle věty, pro kolik kusů změna platí: po stisku platí další volba jen pro vybraný kus,
    ten přejde na druhý typ (najde se, nebo se založí). Typ s jediným kusem tlačítko nemá. Dosavadní typ se nemění, i když
    mu žádný kus nezbude.
19. Řádek u skříně píše osazení stejným slovem jako volba („– zapuštěné“), ne v rodě předmětu; předmět, který na desce jen
    stojí, má „Na desce: …“.
20. V ukázce `osazeni` je v půdorysu čára řezů vypnutá, zůstaly konce značek; řezy vedou dál středem předmětů.
