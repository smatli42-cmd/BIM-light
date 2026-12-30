# STAV – Editor 2D (sada 2D nástrojů a okno Editoru 2D)

Návrh: `navrh-editor-2d-1.md` (průzkum) a `navrh-editor-2d-2.md` (pojetí, etapy ED1–ED9), schválený
uživatelem 2026-12-15.

## ED1 – Úpravy 2D kresby všude (zapnuto natrvalo 2026-12-15, ukázka `?ukazka=ed1`)

### Akceptační list (z návrhu `-2`, ED1)
1. Dvě čáry v pravém úhlu, Zaoblit, R 20 → tečný oblouk R 20, čáry zkrácené k němu; jeden krok Zpět.
2. Zaoblit s volbou Křivka na obdélníku 600 × 400, R 50 → čtyři oblouky, pořád jedna uzavřená křivka.
3. Zaoblit dvě rovnoběžky 40 mm od sebe → půlkruh R 20 na jejich koncích.
4. Odsadit křivku s obloukem o 18 mm ven → nová křivka s ostrými rohy a soustředným obloukem R + 18.
5. Zkosit roh 30 / 30 → úsečka délky 42,4; Zkosit 30 a 45° → stejný výsledek.
6. Rozdělit čáru 1000 v bodě 400 → dvě položky 400 a 600; kružnice mezi dvěma body → oblouk.
7. Spojit 4 čáry, které na sebe navazují → uzavřená křivka; Rozložit ji → zase 4 čáry.
8. Měřítko s referencí: úsečka 2 400, „nová délka“ 3 000 → celý výběr × 1,25.
9. Polární pole 6 kopií kolem středu → kopie po 60° (otočené).
10. Totéž v řezu, na výkrese a v razítku (hlídač 4.6, `tools/kresleni-plochy.test.mjs`).

### Rozhodl Code (k potvrzení)
1. **Úpravy kresby v jejích vlastních souřadnicích:** výběr, který obsahuje jen 2D kresbu, se otáčí, zrcadlí,
   mění měřítko a násobí polárně / mřížkou v souřadnicích svého vlastníka (půdorys x, y; řez u, z; papír
   výkresu a razítka). Dřív se kresba řezu a papíru při otočení nehýbala. Smíšený výběr (stěny + kresba)
   jde dál společnou službou K1 v půdorysu; měřítko smíšeného výběru jádro odmítne (stěny mají `wall.scale`).
2. **Zaoblit** bere dvě samostatné čáry / oblouky, dva sousední úseky jedné křivky, nebo volbou Křivka všechny
   rohy křivky (rohy mezi rovnými úseky; krátký úsek se přeskočí jako v AutoCADu). Čára + úsek jiné křivky
   se odmítne s hláškou (AutoCAD je nejdřív spojí – u nás Spojit). Kružnice se zaoblí bez oříznutí.
   Poloměr se táhne kurzorem od rohu, nebo se napíše (pokyn uživatele 2026-12-15); R 0 = ostrý roh.
3. **Rovnoběžky** se zaoblí půlkruhem na konci první čáry, který je blíž místu kliknutí; druhá čára se
   prodlouží / zkrátí k půlkruhu; zadaný poloměr se pomine (AutoCAD).
4. **Zkosit** jen rovné úseky (AutoCAD CHAMFER); úhel se měří od první čáry.
5. **Odsadit** křivku jako celek s ostrými rohy (prodloužení úseků); úsek, který se odsazením „obrátí“
   (oblouk s poloměrem ≤ vzdálenost), jádro odmítne s hláškou. Strana = bod kliknutí.
6. **Rozdělit** jedním bodem: čára, oblouk a otevřená křivka → dvě položky; uzavřená křivka se v bodě otevře.
   Dvěma body: vyřízne kus mezi nimi; kružnice → oblouk (vyřízne se kus od prvního ke druhému bodu proti
   směru hodin, AutoCAD).
7. **Spojit:** konce do 0,1 mm; výsledek přebírá id a vlastnosti první položky; souosé navazující úsečky
   se sloučí do jedné, rovné vrcholy uvnitř křivky zmizí. Oblouky se společným středem zůstanou dva úseky
   křivky (sloučení oblouku v kružnici až s ED3).
8. **Rozložit:** křivka a obdélník → úsečky a oblouky; šrafa → obrys a ostrůvky jako uzavřené křivky
   (šrafa zmizí, AutoCAD). Kóty na rozloženou položku se smažou (jako po oříznutí).
9. **Měřítko** mění i výšku textu a popisky (návrh -2, 4.2); pero zůstává (základ 29).
10. **Protáhnout** posune body uvnitř okna; oblouk drží vyboulení (bulge), kružnice a text se posunou,
    když je uvnitř jejich střed / vložný bod.
11. **Kopírovat vlastnosti:** pero, typ čáry, barva, skupina anotací; mezi šrafami navíc šrafa, pero šrafy,
    výplň a obrys; mezi texty a popiskami výška a písmo.
12. **Měřit** je dotaz `draft.measure` (nic nemění): body → vzdálenost, úhel, a od tří bodů plocha a obvod
    mnohoúhelníku; položky → délka, u uzavřených plocha (šrafa bez ostrůvků).
13. **Nástroje úprav v plochách:** jeden motor `interaction/tools/draft-edit/` s hostitelem plochy (jako
    `DraftEngine` u kreslení); hlídač `tools/kresleni-plochy.test.mjs` kontroluje, že každý hostitel 2D
    kresby motor připojuje a že lišty nabízejí celý seznam `DRAFT_EDIT_TOOLS`.
14. **Ovládání jako AutoCAD, bez zkratek příkazů:** volby písmenem (B bodem, K řetězová čára, O bez ořezu,
    U úhel, R reference), čísla se píšou (Tab = druhé pole), Enter potvrdí, Esc vrátí krok. Zkratky typu
    `F`, `O`, `BR` přijdou s příkazovým řádkem (ED2).
15. **Otočit / Měřítko v půdorysu** jsou pro 2D kresbu samostatná tlačítka vedle Otočit / Měřítka stěn
    (výběr jen z kresby); sloučení do jednoho nástroje až po schválení ED1.
16. **Spojit** nesloučí dva oblouky se stejným středem v jeden (AutoCAD ano) – zůstanou dva úseky řetězové
    čáry.
17. **Pořadí úprav (pokyn uživatele 2026-12-15, standard-rucni-kresleni 2.13):** výběr kliky → živý náhled
    → klik nebo číslo + Enter. Velikost podle kurzoru: Zaoblit / Zkosit vzdálenost od rohu (u volby K od
    nejbližšího vrcholu), Odsadit vzdálenost od položky, Měřítko poměr vzdáleností od základního bodu
    (kurzor / referenční bod), Otočit úhel od středu. Pamatuje se jen to, co myš nezadá (počet v polárním
    poli, řady a sloupce mřížky); poloměr ani vzdálenost se nepamatují, aby nepřebily kurzor.
18. **Výběr v úpravách:** klik přidá / ubere a zvýrazní; okno tahem nebo dvěma kliky do prázdna (zleva celé,
    zprava i protnuté); Enter, mezerník nebo pravé tlačítko výběr ukončí. Gumová čára jen od zadaného bodu.
19. **Ikony:** vlastní sada `ui/icons/paths-cad.ts` podle zvyklostí AutoCADu / BricsCADu / LibreCADu
    (obrázek výsledku úpravy). Cizí ikony nepřevzaty: LibreCAD je GPL v2 (vyžadoval by GPL celé aplikace),
    u FreeCADu je licence ikon smíšená; Autodesk je chráněný. Sadu použije i paleta Editoru 2D (ED2).

## ED2 – Okno Editor 2D a blok (ED2a schváleno a zapnuto 2026-12-15, ukázka `?ukazka=ed2`)

Mění formát dat (`model.blocks`, vlastník kresby `block`, `pen: null` = Podle stylu, `role`; SCHEMA 111),
proto náhled, ne `auto/`.

### Akceptační list (z návrhu `-2`, ED2)
1. Knihovna 2D › Nový symbol → okno přes celé pracovní okno, zoom kolečkem, nástroje ED1 i kreslení;
   Hotovo zavře (jeden krok Zpět), Zahodit vrátí stav při otevření.
2. Bod vložení klikem nebo číslem; úchop „bod vložení“; kóta od bodu vložení k rohu, přepis 120 → 150 posune roh.
3. `O` Enter → Odsadit s výzvou „Vzdálenost <10>“ a volbami ke kliknutí; `F` Enter → Zaoblit; F8 ortho, F3 přichycení.
4. Půdorys › vybrat kresbu › Vytvořit blok z výběru › bod vložení → symbol, kresba v půdorysu zůstane.
5. Okno nad 8 m kresbou recepce: celek i detail 1 mm (zoom 0,02–200 px/mm).
6. Čára 0,5 mm červená z info boxu → stejně v Editoru 2D, půdorysu i na výkrese; „vše šedě“ ji přebarví a grafika
   řekne proč; „Podle stylu“ vrátí dnešní chování.
7. Skutečná tloušťka čar vypnutá → vlasové čáry v půdorysu, řezu, na výkrese, ve výkresu obkladu i v Editoru 2D.

### Rozhodl Code (k potvrzení)
20. **Jeden hostitel:** okno Editoru 2D kreslí hostitelem papíru (`PaperDraft`, vlastník blok) a kóty vstupem
    kót razítka (rám = razítko nebo blok); hlídač `tools/kresleni-plochy.test.mjs`. Plocha tvarů A3a se nepřebírá
    celá – jen výřez se zoomem 0,02–200 px/mm.
21. **Blok** je zatím jen kresba + bod vložení + pomocné kóty; účel hotový jen Symbol (ostatní v seznamu
    „později“). Jednotky: mm papíru (symbol) nebo mm modelu (blok z půdorysu / řezu). Vytvořit blok z výběru
    kresbu posune tak, že bod vložení je 0,0; originál zůstane (vkládání až ED6).
22. **Tloušťka v mm** je dál číslo pera řady ISO 128 (základ 32) – info box ukazuje mm, ne číslo pera; „Podle
    stylu“ = `pen: null` (pero kategorie Kresba 2D). Výchozí barva nových čar = automatická černá (na tmavém
    papíru bílá), ne pevná `#000`. Nová kresba s ed2 začíná 0,25 mm; poslední volba tloušťky a barvy se pamatuje.
23. **Role čar** (Obrys, Vnitřní, Zakrytá, Výplň, Pomocná, Text, Podle vložení) jsou jen volitelný štítek
    v bloku; jejich účinek (pomocná se netiskne, podle vložení) přijde s ED6 / ED7.
24. **Příkazový řádek:** písmena jdou nejdřív do voleb aktivního nástroje (AutoCAD), jinak do řádku; Enter
    i mezerník spustí, prázdný zopakuje. Bod vložení číslem „x;y“ (středník, ne čárka – desetinná čárka).
    Přesunout / Kopírovat / Zrcadlit (`M`, `CO`, `MI`) zatím nejsou – kresba se přesouvá tahem; přijdou s ED3.
25. **F-klávesy platí v celém programu**: F8 obrací Shift (ortho), F10 vypne polární úhly
    (v řezu jen ortho), F7 zapne rastr půdorysu (poslední rozteč, jinak 100 mm), v okně Editoru 2D jemný rastr
    1 mm papíru / 10 mm modelu.
26. **Hotovo / Zahodit** jako režim úprav skupiny: Hotovo sloučí změny v okně do kroku Zpět „Upravit blok“,
    Zahodit vrátí model do stavu při otevření (nový symbol z Knihovny zůstane prázdný). AI otevírá okno
    `app.editor {open: 'editor2d', blockId}`.
27. **F3 / F7 / F9 (pokyn uživatele 2026-12-15):** krok kurzoru z dolní lišty i rozteč rastru přitahují kurzor jen
    s F9 (krok rastru); bez F9 se volný bod zaokrouhlí jen neviditelně (nejvýš 2 px). Rozteč F9: půdorys =
    rastr, jinak krok kurzoru, jinak 100 mm; papír 1 mm, blok v mm modelu a kresba půdorysu / řezu na papíře
    10 mm. F3 vypnutý vypne jen body prvků (ortho, polární úhly a F9 platí), Alt vypne vše. Zvýraznění pod
    kurzorem po opuštění plochy zhasne až dalším pohybem nebo změnou nástroje.

## ED2b – Editor 2D à la AutoCAD: hladiny, Vlastnosti, typy čar s náhledem (schváleno 2026-12-16, zapnuto natrvalo; ukázka `?ukazka=ed2b`)

Pokyn uživatele 2026-12-15 (vzor CADcraft): „celé okno a ovládání se přepne do režimu à la AutoCAD včetně
hladin“, „pořádek v názvech čar … vidět náhled, jak čára vypadá“. Mění formát dat (`Layer.line`,
`DraftItem.lineType` null; SCHEMA 112), proto náhled `nahledy/ed2b`.

### Akceptační list
1. Hladina „Bourání“ 0,5 mm červená čárkovaná → čáry s „Dle hladiny“ se tak kreslí v Editoru 2D, půdorysu
   i na papíře; grafika řekne „hladina Bourání“. Vlastní tloušťka 0,18 přebije hladinu, barva a typ zůstanou.
2. Hladina bez vlastností → Dle hladiny vypadá jako dřív Podle stylu (styl ji může přešedit).
3. Panel Hladiny: + Nová, ● aktuální → nová čára v okně je na ní a Dle hladiny; dvojklik přejmenuje.
4. Vybraná čára → Vlastnosti Barva / Hladina / Typ čáry / Tloušťka; změna hladiny ji přesune.
5. Typ čáry: seznam s náhledem v každé položce, základní typy ISO 01/02/04/05/07, varianty odsazené pod
   nimi; tloušťka s proužkem v mm. Stejný výběr v info boxu, Nastavení zobrazení a nastavení kót.
6. Okno: vlevo paleta Kreslit / Šrafy / Blok / Upravit / Text / Kóta (sbalitelné, jeden seznam); vpravo
   Hladiny, Vlastnosti, Blok; dole příkazový řádek a lišta F3 F7 F8 F9 F10 F11 Tloušťky, bez x, y.
7. AI: `annotationLayer.create / rename / setLine`, dotaz `annotationLayer.list`, `draft.create` s null =
   Dle hladiny – stejný výsledek jako myš (scénář `scenario-editor-2d-ed2b`).
8. Oko skryje hladinu jen v okně, zámek ji zamkne (kresbu nejde vybrat).

### Rozhodl Code (k potvrzení)
28. **Hladina = skupina anotací** (vrstva `kind: 'annotation'` stromu H1), žádný druhý systém. Nese volitelně
    `line: { pen, color, lineType }`; chybějící pole = podle stylu. Funkce grafiky má nové patro 1 „hladina X“
    mezi kategorií Kresba 2D a vlastní grafikou čáry. Pořadí: vlastní hodnota → hladina → styl → pravidla
    a přepisy pohledu (ty smějí dál přepsat vše, např. Studie šedě).
29. **„Dle hladiny“ = null** u `pen`, `color` i `lineType` (dřív pen null = Podle stylu, color null =
    automatická). Hladina bez vlastností dá totéž co dřív, proto stará data vypadají stejně. „Podle stylu“ jako
    samostatná volba zmizela – je to Dle hladiny na hladině bez vlastností. Barva „Černá“ je pevná `#000000`
    (na tmavém podkladu se jen zobrazí světle, jako dřív automatická).
30. **Nová kresba s ed2b je Dle hladiny** ve všech třech (AutoCAD ByLayer) na aktuální hladině; bez ed2b
    zůstává ED2 (0,25 mm, poslední použitá). Příkaz `draft.create` bez parametrů dál dává pero 1 a plnou
    čáru (AI zadává null výslovně) – aby se neměnily stávající scény a testy.
31. **Oko a zámek** v panelu Hladiny platí jen v okně Editoru 2D a neukládají se (AutoCAD on/off, lock).
    Viditelnost a šedou kresby v pohledech dál řídí strom vrstev a styl (H1); druhý uložený stav viditelnosti
    by se s ním hádal. Zamčená hladina se kreslí, ale nejde vybrat ani upravit.
32. **Aktuální hladina** nové kresby je stav rozhraní (jako tloušťka nové kresby), výchozí „Kresba 2D“; platí
    pro kreslení v okně i v půdorysu / řezu / na výkrese. Hladina se nemaže (AutoCAD maže jen prázdnou) –
    přijde s úklidem stromu vrstev.
33. **Typy čar** zůstaly (data beze změny), seřazené do dvou úrovní `LINE_TYPE_GROUPS`: základní typ ISO 128-20
    01 / 02 / 04 / 05 / 07 a pod ním varianta krátkým názvem („krátká“, „řídká · ISO 03“, „s čárkou · ISO 08“).
    Výběr je vlastní seznam s náhledem (nativní `<select>` náhled neumí).
34. **Paleta** je jeden seznam `ui/editor2d/palette.ts`; ED3 / ED4 přidají nástroj jednou položkou. Ikony
    ze sdílené sady `paths-cad.ts`, nové Hladiny a Bod vložení. Info box okna je teď panel **Vlastnosti**
    vpravo (stejné komponenty jako v půdorysu); bez výběru a bez nástroje ukazuje vlastnosti nové kresby.
35. **Nastavení úchopů F3** (které body: konec, střed, průsečík, kolmo, tečna, kvadrant…) se odkládá do ED3 –
    patří k motoru úchopů, který ED3 právě rozšiřuje (nové body tečna a kvadrant elipsy); v ED2b by se obě
    etapy přetahovaly o tytéž soubory.

## ED3 + ED4 – Kreslení a kóty 2D (schváleno a zapnuto 2026-12-16, ukázka `?ukazka=ed34`)

Pokyn uživatele 2026-12-15: „Nejdou kótovat oblouky. Šrafy by měly mít možnost automaticky vybrat uzavřenou
oblast…“ Kóta 2D je nový druh kresby (`shape.kind: 'dim'`, SCHEMA +1), proto náhled, ne `auto/`. Nápověda
`napoveda/anotace/kresleni-koty-2d.md`.

### Akceptační list (z návrhu `-2`, ED3 a ED4)
1. TAN na kružnice R 100 a R 60 → vnější tečna; TTR R 30 mezi čarami pod 60° → kružnice se dotýká obou.
2. ARCT od konce úsečky → oblouk navazuje bez zlomu (klikem i poloměrem + úhlem).
3. POL 6 opsaný R 50 → hrana 57,7; EL 400 × 250 natočená 30° → uzavřená křivka; SPL přes body.
4. BH klik do obdélníku ze 4 čar s kružnicí uvnitř → šrafa s ostrůvkem; klik mimo uzavřenou oblast → hláška.
5. M, CO (vícenásobně), MI (originál zůstane, S smaže) na výběru kresby.
6. DDI na kružnici → Ø 250, DRA na oblouk → R 40; DV 300 na průměr → kružnice R 150.
7. DAN mezi čarami 37,5°; DV 45 otočí druhou čáru. DAL šikmé hrany → 707,1; DAR → ⌒ 314,2.
8. V bloku kóta od bodu vložení k rohu, DV posune roh; kopie kóty i s čarou měří kopii; smazaná čára → kóta
   zůstane odpojená. Vše v půdorysu, řezu, na výkrese, v razítku i v okně Editoru 2D (hlídač 4.6).

### Rozhodl Code (k potvrzení)
36. **Elipsa a volná křivka** se ukládají jako řetězová čára z oblouků (AutoCAD PELLIPSE = 1, PEDIT Fit):
    formát se nemění a fungují na ně všechny úpravy ED1. Elipsa 24 oblouky, křivka Catmull-Rom po trojicích.
37. **Kóta 2D je položka kresby** s body podle druhu (poslední bod = poloha). Navázaná kóta (`refs`) měří
    živě; kopie s kótovaným tvarem se přepojí na kopii, jinak se odpojí; po smazání tvaru zůstane odpojená
    s poslední hodnotou (Revit / AutoCAD DIMASSOC). Úhel a délka oblouku měří výseč, ve které leží poloha.
38. **Hodnota kóty (DV)** je řídicí jako u kót bloku: poloměr / průměr změní poloměr, délka oblouku konec
    oblouku, úhel otočí druhou čáru kolem vrcholu, zarovnaná posune druhý úchyt (v bloku k bodu vložení roh).
39. **Šrafa klikem:** nejmenší uzavřená oblast kolem bodu z čar, oblouků, kružnic a křivek plochy; spoj do
    0,1 mm; ostrůvky jen nejvnější (AutoCAD „Normal“), I = bez ostrůvků; obrys se nekreslí (šrafa má svůj).
40. **Mnohoúhelník** výchozí vepsaný (AutoCAD), O = opsaný; počet stran si pamatuje (výchozí 6).
41. **Zrcadlit nechá originál** (AutoCAD „Vymazat zdrojové objekty? Ne“), S ho smaže.
42. **Úchop středu** se nabídne i z dosahu 1/3 poloměru (ne jen na obvodu), jako AutoCAD při najetí.
43. **Nástroje ED3/ED4 jedou motorem úprav** (`draft-edit/ops-draw|ops-move|ops-dim.ts`), proto jsou na
    každé ploše bez kódu plochy; hostitel úprav dodá vlastníka nové kresby (`owner()`).
44. **Mimo rozsah** (další etapy): kružnice 2 body a TTT, pomocná přímka, víceřádkový text, úchopy
    prodloužení / od bodu / M2P, řetězové a souřadnicové kóty 2D.
45. **Kóta podle toho, na co se klikne** (potvrzeno 2026-12-16, standard 2.20): chycený bod = bod, klik na
    čáru = čára. Dvě rovnoběžné čáry → kolmá vzdálenost (tolerance 0,5°), nerovnoběžné → úhel, jedna čára →
    délka. Dva body: lineární kóta vodorovně / svisle podle polohy (nový druh `linear`, SCHEMA 115),
    zarovnaná jen volbou Z. Kóta čar = `aligned` s vazbami na úseky (`refs` s `edge`); klik na úchyt nebo
    střed úseku je bod (do 0,01 mm), rovnoběžnost do 0,5°. Hodnota kóty (DV) čáry posune konec úseku,
    u kóty k čáře celou čáru kolmo.

## Úchopy F3 a jedno Přesunout / Kopírovat / Zrcadlit (přepínač `osnap`, ukázka `?ukazka=osnap`)

Odloženo z ED2b (bod 35) a ED3/ED4. Pokyn uživatele: „Chci mít přichytávání zvlášť rastr a zvlášť objekty.
Předpokládám, že časem bude sofistikovanější nastavení přichytávání.“ Formát dat beze změny. Nápověda
`napoveda/anotace/uchopy.md`, standard ručního kreslení 2.19.

### Akceptační list
1. Šipka ▾ u F3 (levý klik; pravý klik na F3 totéž) → seznam 11 druhů úchopu se značkou a zkratkou,
   Vybrat vše / Zrušit vše; F3 dál zapíná a vypíná úchopy celé.
2. Vypnutý Střed → u středu čáry ani stěny se v půdorysu, řezu, na výkrese, v razítku ani v Editoru 2D
   bod nenabídne; ostatní body ano.
3. Obnovení stránky → nastavení zůstane; soubor projektu se nezmění.
4. Editor 2D, rozkreslená čára, `END` Enter → příští bod jen koncový (i s vypnutým F3), po kliku zpět
   nastavení; bez nástroje `TAN` dál spustí tečnu.
5. Zapnuté Prodloužení → za koncem čáry bod „prodloužení“ s tečkovanou pomocnou čárou od konce.
6. AI `app.osnap {modes | add | remove | preset}` → stejný výsledek jako seznam.
7. Půdorys: vybraná stěna i čára 2D kresby → v liště jedno Přesunout / Kopírovat / Zrcadlit, pohne obojím,
   jeden krok Zpět; zdvojená tlačítka úprav 2D kresby v půdorysu zmizí.

### Rozhodl Code (k potvrzení)
45. **Výchozí sada = dosavadní chování**: všechny druhy kromě Prodloužení (nové). Nejbližší (bod na čáře,
    líc stěny) zůstává zapnutý, i když ho AutoCAD ve výchozím stavu nemá – kreslení stěn na líc ho potřebuje.
    Líc a osa stěny patří k Nejbližšímu, úchyty vybraných prvků k Uzlu, bod vložení textu a bloku k Bodu vložení.
46. **Jedno Přesunout / Kopírovat / Zrcadlit** v liště půdorysu volá `selection.move` / `selection.copy` /
    `selection.transform` se vším vybraným (jádro to umělo už dřív, jeden krok Zpět); tlačítka
    úprav 2D kresby Přesunout / Kopírovat / Zrcadlit se v půdorysu vynechají. V řezu, na výkrese, v razítku
    a v Editoru 2D zůstávají (tam je kresba jediný obsah). Příkazy pro AI beze změny (`wall.move` dál existuje).
    Zrcadlit má s přepínačem náhled celého výsledku včetně kresby.
47. **Jednorázové zkratky** jdou jen v příkazovém řádku Editoru 2D – půdorys příkazový řádek nemá (písmena
    jsou tam klávesové zkratky nástrojů). Prodloužení se nabízí do 40 × dosahu přichycení od konce čáry
    (AutoCAD ho ukáže po najetí na konec; tady stačí blízký konec).
48. **AI nastavuje úchopy nástrojem mostu `app.osnap`** (jako `app.view`): nastavení je uživatelské, ne model,
    proto není příkazem registru s krokem Zpět.
57. **Oříznout / Prodloužit ve 2D (připomínka 2026-12-16)**: nástroje `draftTrim` / `draftExtend` volají
    `element.trim` / `element.extend`; hranice = předem vybrané, jinak všechno. Shift přepne na opačný nástroj
    (AutoCAD). Ořez plotem (tah přes víc čar) zatím ne. V půdorysu zůstávají dosavadní nástroje prvků.
58. **Levá paleta bez rolování**: kreslení, šrafy a kóty 2D jsou tři tlačítka s nabídkou na klik (jako svislá
    lišta výkresu), tvář = naposledy použitý nástroj. Nevejde-li se paleta na výšku, přejde do dvou sloupců
    (Archicad Toolbox); druhý sloupec si bere šířku z info boxu, výkres zůstane stejně široký. V okně nižším
    než 800 px (notebook) zůstane jeden sloupec s rolováním. Celková revize ovládání je na později.
59. **Oříznout po kusech (připomínka 2026-12-16)**: vrchol řetězové čáry řez zastaví – zmizí jen kus úseku pod
    kurzorem mezi nejbližšími průsečíky nebo vrcholy; otevřená řetězová čára se rozpadne na dvě, uzavřená se
    otevře. AutoCAD by u řetězové čáry řezal až k průsečíkům přes vrcholy; uživatel ale chce odstranit jen jednu
    čáru (jako po Rozložit). Prvek bez průsečíku uvnitř délky (dotyk jen konci) se smaže celý (AutoCAD 2021+).
    Náhled zvýrazní jen kus, který zmizí (u Prodloužit jen nový kus). Ikona Kóty 2D = lineární kóta (DIMLINEAR).

## ED5 – Profil v Editoru 2D (schváleno a zapnuto 2026-12-16, ukázka `?ukazka=ed5`)

Nahrazuje neschválený A3a (Rozhodl Code návrhu -2 bod 10): jádro profilů a šablon převzaté z větve
`nahledy/atyp-a3a`, kreslený profil = blok účelu **Profil** v okně Editoru 2D. Mění formát dat
(`model.profiles`, `SpaceRail.profile`; SCHEMA 114), proto náhled.

### Akceptační list (A3a 1–8 + návrh -2 ED5 1–4 + připomínky uživatele k A3a)
1. Šablona Vlys 70 × 20 s drážkou 8 × 10 → blok v okně Editoru 2D; horní hrana Zaoblit R 3, kóta R 3 (DRA)
   a kóta od bodu vložení k rohu; přepis celkové kóty 70 → 60 tvar natáhne, drážka zůstane 8 × 10; Hotovo →
   profil 60 × 20 („Vlys 60“).
2. Obrys nakreslený čarami (ne křivkou) → kontrola „uzavřený obrys ✓“ (spojí se sám, do 0,1 mm); mezera
   0,5 mm → hláška „Obrys není uzavřený – volný konec u [x; y]“ s červenou značkou, profil se nepoužije.
3. Kružnice uvnitř obrysu = otvor; křížení hran, dva samostatné obrysy a otvor přes obrys → česká hláška.
4. Řídicí kóty všech druhů v profilu: délka (block.addDim i DAL), poloměr, průměr, úhel a kóta k bodu
   vložení – přepis čísla změní tvar, po Hotovo i profil.
5. Profil 2 400 × 900 (recepce) v okně celý a čitelný (okno přes celou plochu, zoom 0,02–200 px/mm).
6. Knihovna 2D › záložka Profily s ikonou Profil (průřez lišty s drážkou a křížkem bodu vložení): Nový ze
   šablony, dvojklik na kreslený otevře Editor 2D; parametrický (ovál, trubka, jekl…) se mění čísly
   a „Kreslit v Editoru 2D“ ho převede.
7. Šatní tyč › Profil (výběr z knihovny) › Upravit… otevře profil v Editoru 2D; výpis kování nese název,
   rozměr tyče podle profilu. Používaný profil smazat nejde (hláška s místy použití).
8. AI: `profile.create / update / duplicate / toDrawn / apply / delete`, dotaz `profile.list` (obrys,
   kontrola, použití) a kresba bloku `draft.*` / `block.*` – stejný výsledek jako myš.

### Rozhodl Code (k potvrzení)
49. **Profil = položka knihovny `model.profiles`** (id, název, tvar, šablona). Parametrický tvar nese
    rozměry; kreslený odkaz na **blok účelu Profil** (`blockId`, jednotky mm modelu) a **uložený obrys** =
    poslední platný obrys odvozený z kresby (kopie pro tyč, 3D a výpisy). Bod vložení profilu = bod vložení
    bloku. Řídicí kóty A3a mezi vrcholy (`ProfileDim`) a příkazy addRing / setVertex / addDim / setDimValue
    odpadly – nahradila je kresba a kóty Editoru 2D.
50. **Odvození obrysu z kresby** (`profile/from-drafts.ts`): čáry, oblouky, kružnice a křivky bloku mimo role
    Pomocná; texty, kóty a šrafy se nepočítají. Konce do 0,1 mm se spojí (jako Spojit). Největší uzavřený
    obrys je vnější, ostatní musí ležet uvnitř (otvory, ne v sobě navzájem). Chyby: volný konec (místo),
    křížení hran (místo), samostatný druhý obrys, otvor přes obrys, nic k odvození.
51. **Použít profil** = příkaz `profile.apply` (obrys z kresby → profil a kopie u tyčí). Hotovo v okně ho
    spustí v témže kroku Zpět; s chybou okno zůstane otevřené s hláškami a červenými značkami, „Zavřít bez
    použití“ ponechá profil v předchozím tvaru (kresba se uloží).
52. **Smazat blok profilu** samostatně nejde (`block.delete` odmítne – smaže se s profilem `profile.delete`);
    kopie profilu kopíruje i blok.
53. **Délková kóta v profilu protahuje** (Revit / Archicad Stretch, A3a Rozhodl Code 4): přepis kóty bloku
    (`block.setDimValue`) i zarovnané kóty 2D (`DV`) posune všechny body kresby za středem kóty, drážka jde
    s hranou. Bod vložení stojí – pohne se strana, na které není. Převrácení tvaru se odmítne. Mimo profil
    zůstává chování ED2 / ED4 (posune se jen kótovaný bod).
54. **Poloměr a úhel v profilu drží obrys spojený**: poloměr zaoblení (v křivce i oblouk mezi dvěma čarami)
    posune konce oblouku po sousedních úsecích, oblouk zůstane tečný (AutoCAD znovu Zaoblit); úhel otočí
    konec druhé čáry i s body, které na něm leží (navazující čára). Zaoblení v křivce jde řídit i mimo profil.
55. **Upravit profil… u tyče s výchozím oválem** nejdřív založí profil „Tyč ovál 30 × 15“ ze šablony a přiřadí
    ho tyči (dva kroky Zpět před oknem); parametrický profil se při Upravit… převede na kreslený.
56. **Profily se zatím nepřebírají se standardy** (Převzít nastavení / šablona): kreslený profil odkazuje na blok
    Editoru 2D, který část standardů nenese. Ukázkový dům profil nemá; ukázka je `?ukazka=ed5`.
57. **Otočená vodorovná / svislá kóta 2D drží své číslo** (AutoCAD): po otočení o jiný úhel než 90° je z ní zarovnaná;
    kóta šikmých bodů se přitom odpojí od kresby (revize 30. 12. 2026).
