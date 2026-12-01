# BIM-light – stav: vikýř

Zadání: `docs/rozhodnuti-prvky-stavby.md` sekce 15 (Otvory ve střeše, Vikýře) a plán „Hned po krovu – vikýř“
v `docs/STAV-krov.md`. Pokyn uživatele 2026-11-30: „Ano, vikýř“ – jeho první projekt je půdní vestavba se
zachovaným krovem (stojatá stolice), nová střecha a **pultový vikýř s francouzskými okny**.

## Průzkum (2026-11-30)

- **Revit:** vikýř se staví z dílů – střecha vikýře (Roof by Extrusion), stěny čela a bočnic s *Attach Top* ke
  střeše vikýře a *Attach Base* k hlavní střeše, *Join/Unjoin Roof* napojí střechu vikýře na hlavní střechu,
  nástroj *Dormer Opening* vyřízne otvor do hlavní střechy (svisle podle obrysu dílů). Každý díl je samostatný
  prvek (výkaz stěn, střech). Okno je běžné okno ve stěně čela.
- **Archicad:** knihovní prvek *Dormer* (typy sedlový, valbový, pultový, volské oko…) s parametry šířka, výška
  čela, sklon a přesahy střechy, okno; nebo vikýř z nástrojů Stěna + Střecha s oříznutím ke střeše (SEO, *Trim
  to Roof*). Pultový vikýř = střecha s jedním sklonem, boky a záda jako štít.
- **Česká praxe kreslení:** v půdorysu podkroví se čelo a bočnice kreslí řezem, pokud je rovina řezu protne,
  jinak čárkovaně (nad rovinou řezu); obrys otvoru v hlavní střeše čárkovaně. V řezu vikýř řezem – čelo s oknem,
  střecha vikýře, otvor v hlavní střeše, výměny. V pohledu čelo s okny, bočnice jako trojúhelníky na střeše,
  napojení na hlavní střechu oplechováním (úžlabí / lemování).
- **Konstrukce:** krokve v místě otvoru se přeruší a uloží na **výměny** (dolní u čela, horní u úžlabí), výměny
  nesou krajní (často zdvojené) krokve vedle otvoru; bočnice stojí na krajních krokvích, čelo na dolní výměně,
  krokve vikýře na pozednici čela a na horní výměně / krokvích hlavní střechy. Francouzské okno do podlahy
  znamená čelo v líci fasády (přeruší okap a nadezdívku), jinak je parapet nad krytinou hlavní střechy.

## Hotovo

### Vikýř – pultový vikýř, otvor ve střeše, výměny v krovu, nástroj a úchyty, 2026-11-30 (scéna `?ukazka=vikyr`, vikýř i v `dum`)

- **Prvek vikýř** (`dormer/`): generátor uložený v modelu (`model.dormers`, migrace **58 → 59**) navázaný na
  okapovou hranu (rovinu) hlavní střechy; nastavení: typ (zatím jen pultový, data připravená pro další),
  **čelo na střeše / v líci fasády**, spodek čela nad podlažím (u fasády), šířka, výška čela, odstup od okapu,
  sklon a přesahy střechy vikýře, typ stěn a typ střechy, poloha středu čela podél okapu.
- **Díly jsou samostatné prvky** se zámkem (základ 16, klíče `front`, `cheekA`, `cheekB`, `roof`, `hole`):
  čelní stěna, dvě bočnice, střecha vikýře (běžná střecha – kreslí se ve všech výstupech a třech podrobnostech
  jako každá střecha), otvor v hlavní střeše. Ručně upravený díl se zamkne, smazaný si vikýř pamatuje; *Vrátit
  generátoru*, *Odpojit* (díly zůstanou jako ruční prvky), *Smazat vikýř*. Smazání hlavní střechy vikýř zruší.
- **Spodek stěny na střeše** (Revit *Attach Base*, `wall.roofBase`, příkaz `wall.attachRoofBase`): spodek
  sleduje horní líc skladby střechy – bočnice je trojúhelník mezi hlavní střechou a střechou vikýře. Půdorys
  (část nad rovinou řezu čárkovaně), řez, pohled, 3D, výkazy i IFC počítají šikmý spodek.
- **Otvor ve střeše** (základ 19, `roof/holes.ts`): stejný prvek jako otvor v desce (SlabOpening) s hostitelem
  střechou, svislý řez obrysem. Vrstvy střechy se kolem otvoru rozdělí na kusy (3D, řez); půdorys střechy kreslí
  obrys otvoru na horním líci (nad rovinou řezu čárkovaně) a průsečík s rovinou řezu v otvoru vynechá.
- **Napojení na hlavní střechu:** střecha vikýře končí svisle tam, kde se potkají spodní líce obou střech
  (schovaná ve skladbě hlavní střechy); otvor v hlavní střeše končí, kde se potkají horní líce (úžlabí).
- **Výměny v krovu** (`roof-frame/trimmers.ts`, „Vytvořit výměny“ v okně krovu – dřív zašedlé): u každého
  otvoru krajní krokve vedle otvoru, krokve v otvoru přerušené na dolní a horní výměně (průřez krokví),
  pozednice přetnutá otvorem (čelo v líci fasády) rozdělená. Výměny a krajní krokve mají stav *nový* i ve
  stávajícím krovu. Střecha vikýře dostane vlastní krov s krokvemi, když ho má hlavní střecha. **Kusovník
  krovu** je počítá (role Výměna, krokve vikýře).
- **Okno v čele:** při vložení okna rovnoměrně po šířce (výchozí jedno; u čela v líci fasády francouzské
  s parapetem 0, jinak dvoukřídlé s parapetem nad krytinou); okno je běžná výplň otvoru v čele (info box okna).
  Při změně šířky se okna rozloží poměrně.
- **Nástroj Vikýř** (paleta vlevo, ikona vikýře): náhled celého vikýře pod kurzorem, klik do roviny střechy
  = střed čela; info box nástroje s poli z popisu parametrů jádra (základ 15), počtem oken a šablonou.
  **Info box vybraného dílu** → sekce *Vikýř* (všechna pole, poloha, spočítané výšky, zámky, tlačítka).
  **Úchyty v půdorysu:** střed čela posune vikýř, konce čela mění šířku (pohne se uchopený konec, základ 25).
- **Příkazy** `dormer.create`, `dormer.update`, `dormer.delete`, `dormer.detach`, `dormer.restore`,
  `wall.attachRoofBase`; **dotaz** `dormer.list` (díly, zámky, okna, výšky spodku čela a krokví nad čelem, hloubka).
- **Kontrola stěn** nehlásí nenapojené konce stěn, které se výškově nepotkají (stěna vikýře nad obvodovou
  zdí), ani mezi díly jednoho vikýře.
- Testy `dormer/dormer.test.ts`, `roof/holes.test.ts`, `samples/krov-sample.test.ts`, AI
  `ai/scenario-dormer.test.ts`, e2e `vikyr.spec.ts`; nápověda `docs/napoveda/prvky/vikyr.md`.

## Rozhodl Code (k potvrzení)

1. **Vikýř = generátor dílů** (Revit: díly; rozhodnutí 15: „každá část je samostatný BIM prvek“), ne jeden
   prvek s vlastní kresbou. Díly se kreslí stávajícími generátory stěn a střech (tři podrobnosti, styly, IFC).
2. **Výška čela** = od spodku čela (horní líc hlavní střechy na vnějším líci čela; u čela v líci fasády spodek
   stěny) ke **spodnímu líci krokví vikýře** (referenční čára střechy vikýře) na vnějším líci čela.
3. **Odstup od okapu** se měří vodorovně od referenční čáry okapu hlavní střechy (líc zdi) k vnějšímu líci čela.
4. **Čelo na střeše:** čelo i bočnice stojí na horním líci skladby hlavní střechy (krytina se k nim lemuje),
   otvor je mezi vnitřními líci stěn. **Čelo v líci fasády:** čelo stojí rovně (spodek nad podlažím, výchozí 0),
   otvor zasahuje přes celou šířku vikýře i přes okap, bočnice sahají na spodní líc hlavní střechy. Nadezdívku
   pod čelem si uživatel přeruší sám (stěnu vikýř nemění).
5. **Napojení střechy vikýře** na hlavní střechu je zjednodušené (Revit *Join Roof* přesně ořízne): střecha
   vikýře končí svisle v místě, kde se potkají spodní líce, otvor v hlavní střeše končí, kde se potkají horní
   líce. Při různé tloušťce skladeb je mezi nimi malý klín, kde se obě skladby v řezu překrývají.
6. **Stěny vikýře** mají typ „Stěna vikýře 200“ (dřevo 25 + minerální vata 160 + sádrokarton 12,5; vrstvy od
   vnějšího líce) – do projektu se zkopíruje při prvním vikýři (výchozí knihovna typů se neměnila, aby se
   neposunula id). Střecha vikýře má výchozí typ hlavní střechy.
7. **Styk čela a bočnic** je na tupo (bočnice od vnitřního líce čela) bez uloženého napojení stěn.
8. **Výměny** mají průřez krokví; krajní krokve vedle otvoru jsou jednoduché (ne zdvojené). Výměny se
   generují u každého otvoru ve střeše (i komín, prostup), ve stávajícím krovu jako nové prvky. Migrace zapnula
   „Vytvořit výměny“ ve všech krovech (dřív bez účinku – otvory ve střeše nebyly).
9. **Krov vikýře:** jen krokve (bez pozednice, vaznic a kleštin), rozteč a průřez z hlavní střechy.
10. **Výchozí hodnoty:** šířka 2600, výška čela 1800, odstup od okapu z kliku (u fasády 0), sklon 15°, přesah
    nad čelem 400, po stranách 250; okno u fasády francouzské (parapet 0), jinak dvoukřídlé (parapet nad
    krytinou na vnitřním líci čela + 50).
11. **Úchyty:** jen v půdorysu (střed čela a konce čela); výška čela a sklon se mění v info boxu.

## Otevřené

- **Návrh dalšího postupu** (podnět uživatele 2026-12-01: AI, nebo náčrt? skladby, napojení, krov): `docs/navrh-vikyre.md` –
  doporučení typ vikýře + parametrický generátor, etapy a otázky; čeká na odpovědi uživatele.
- Další typy vikýře: sedlový, valbový, trojúhelníkový, volské oko (data připravená – `kind`).
- Oplechování a úžlabí jako prvky (dnes jen napojení geometrií), přesné oříznutí střechy vikýře hlavní
  střechou (Revit Join Roof), napojení stěn čela a bočnic jako uložené vztahy.
- Otvor ve střeše v IFC (IfcOpeningElement k IfcRoof) – dnes se exportuje jen otvor v desce; v IFC je hlavní
  střecha zatím celá.
- Samostatný otvor ve střeše nástrojem (komín, prostup, střešní okno) – mechanismus je hotový, chybí nástroj.
- Zdvojené krajní krokve a výměny podle statiky; přerušení vaznic a kleštin, které otvor zasáhne.
- Úchyty vikýře v řezu a ve 3D; posun výšky čela tažením.
