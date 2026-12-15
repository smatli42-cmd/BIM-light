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
