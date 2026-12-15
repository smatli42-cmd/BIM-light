# STAV – Editor 2D (sada 2D nástrojů a okno Editoru 2D)

Návrh: `navrh-editor-2d-1.md` (průzkum) a `navrh-editor-2d-2.md` (pojetí, etapy ED1–ED9), schválený
uživatelem 2026-12-15.

## ED1 – Úpravy 2D kresby všude (přepínač `?flags=ed1`, ukázka `?ukazka=ed1`)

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

## ED2 – Okno Editor 2D a blok (přepínač `?flags=ed2`, ukázka `?ukazka=ed2`, náhled `nahledy/ed2`)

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
25. **F-klávesy platí v celém programu** (přepínač ed2): F8 obrací Shift (ortho), F10 vypne polární úhly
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
