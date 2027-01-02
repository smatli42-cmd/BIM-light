# Nastavení kót – průzkum, položky, Rozhodl Code (pokyn uživatele 2026-11-30)

Pokyn: „dej do programu nastavení kót… dej tam všechna nastavení, která u kót běžně nastavuji. Najdi si to
na internetu.“ Scéna `?ukazka=nastaveni-kot`, nápověda `docs/napoveda/anotace/nastaveni-kot.md`.

## Průzkum (2026-11-30)

**Revit – Dimension Type Properties** (help.autodesk.com, Revit 2023, *Dimension Type Properties*):
Graphics: Tick Mark (styl zakončení), Line Weight (kótovací čára), Tick Mark Line Weight, Dimension Line
Extension (přesah kótovací čáry za odkazové), Flipped Dimension Line Extension (jen šipky), Witness Line
Control (Gap to Element / Fixed to Dimension Line), Witness Line Length, Witness Line Gap to Element, Witness
Line Extension (přesah za kótovací čáru), Witness Line Tick Mark, Interior Tick Mark, Centerline Symbol /
Pattern / Tick Mark, Color, Dimension Line Snap Distance. Text: Width Factor, Underline, Italic, **Bold**,
**Text Size**, **Text Offset** (odsazení od kótovací čáry), Read Convention, **Text Font**, Text Background.
Dále Units Format (jednotky, zaokrouhlení, potlačení nul, oddělovač tisíců), Alternate Units, Prefix /
Suffix, Equality Text (EQ), symboly průměru a poloměru (Ø, R). Výchozí hodnoty stránka uvádí jen u Color
(černá) a Equality Text.

**Archicad – Linear Dimension Tool Settings** (help.graphisoft.com, AC 22–29): Dimension Type (druh
značky – čárka, tečka, šipky…, Extend Witness Line), Marker and Witness Line Options (velikost značky na
papíře v mm, mezera odkazové čáry od prvku, vlastní délka odkazové čáry, bez odkazových čar / podle značky /
vlastní), Pens (pero kótovací čáry a značky, pero odkazových čar), Text Style (písmo, výška v mm, pero, tučně,
umístění textu nad / v / pod čarou), Dimension Details (jednotky a zaokrouhlení v Project Preferences).

**ČSN 01 3420 / ISO 129-1, ISO 3098:** kótovací a odkazové čáry tenké; zakončení ve stavebních výkresech
šikmá čárka pod 45° (ISO 129-1 dovoluje i šipku, otevřenou šipku a tečku); číslo nad kótovací čarou, rovnoběžně
s ní, čitelné zdola a zprava; výška číslic 2,5 mm (3,5 mm u menších měřítek, řada ISO 3098); kóty v mm bez
jednotky, výšky v m. Text normy nebyl přes internet dostupný (placená norma, skripta jen jako obrázky);
hodnoty mezer a přesahů ponechány z dosavadního nastavení projektu (číslo 1 mm nad čarou – pokyn uživatele
2026-11-30).

## Položky v BIM-light (styl → `dimension`, `style/dimension-settings.ts`)

Velikosti v mm na papíře (základ 29), pera jen číslem (základ 32); null = pero z grafiky stylu.

| # | Položka | Výchozí | Zdroj |
| --- | --- | --- | --- |
| 1 | Zakončení: šikmá čárka 45° / tečka / plná šipka / otevřená šipka | šikmá čárka | ČSN 01 3420, ISO 129-1, Revit Tick Mark, Archicad Marker |
| 2 | Velikost zakončení | 2 mm | dosavadní `paperSizes.dimensionTick`, Archicad Marker Size |
| 3 | Pero zakončení | jako kótovací čára | Revit Tick Mark Line Weight, Archicad Pens |
| 4 | Pero kótovací čáry | podle grafiky stylu | Revit Line Weight; základ 11 |
| 5 | Pero odkazových čar | jako kótovací čára | Archicad Pens |
| 6 | Výška čísla | 2,5 mm | ISO 3098, ČSN 01 3420, Revit Text Size |
| 7 | Tučné číslo | ne | Revit Bold, Archicad Text Style |
| 8 | Mezera čísla nad čarou | 1 mm | pokyn uživatele 2026-11-30, Revit Text Offset |
| 9 | Mezera odkazové čáry od prvku | 1 mm | Revit Witness Line Gap to Element, Archicad |
| 10 | Přesah odkazové čáry za kótovací | 1,5 mm | Revit Witness Line Extension |
| 11 | Přesah kótovací čáry za odkazovou | 0 mm | Revit Dimension Line Extension |
| 12 | Pevná délka odkazové čáry | vypnuto | Revit Witness Line Control, Archicad Custom Witness Line |
| 13 | Jednotky mm / cm / m | mm | Revit Units Format, ČSN 01 3420 |
| 14 | Desetinná místa | 1 | Revit Units Format (rounding) |
| 15 | Koncové nuly | ne | Revit Suppress trailing 0's |
| 16 | Mezera mezi tisíci | ano | vzor uživatele 2026-11-30 (Revit Digit grouping) |
| 17 | Písmo výkresu stylu (všechny texty výkresu) | ISOCPEUR | pokyn uživatele 2026-11-30, Archicad Text Style |
| 18 | Písmo čísla kót | jako písmo výkresu (null) | Revit Text Font |

(Od NZ6, 2026-12-25, `display.setItems` s položkami `dimension.*` – `docs/STAV-zobrazeni.md`; dál původní znění.)
Příkaz `style.setDimensionSettings` (reset = výchozí), dotaz `style.dimensionSettings`, `style.create` s
`dimension` (Uložit jako styl). Okno **Nastavení kót** (Nastavení, panel Vrstvy, info box vybraných kót).
Migrace zobrazení 10 → 11 a projektu 55 → 56: každý styl dostane úplné nastavení z dosavadních velikostí na
papíře – vzhled se nezmění.

## Rozhodl Code (k potvrzení)

1. **Nastavení patří stylu** (jako Revit typ kóty, ale jeden na styl): všechny kóty pohledu se řídí stylem
   pohledu; kóta sama typ nemá. Místní úprava v pohledu se nedělá – „Uložit jako styl…“ v okně založí nový styl.
2. **Vynechané položky** (méně běžné v české praxi): šířka písma, kurzíva, podtržení, pozadí textu, umístění textu v čáře / pod čarou (ČSN: nad čarou),
   alternativní jednotky, předpona / přípona, symbol osy, EQ, horní index pro 5 mm. Dají se doplnit.
3. **Kóty v řezu** se řídí nastavením stylu řezu (zakončení, pera, číslo, jednotky, přesah kótovací čáry);
   jejich krátké odkazové čáry mají délku přesahu (bez mezery od prvku a pevné délky). Čísla kót v řezu mají
   nově mezeru tisíců jako kóty v půdorysu („3 000“, dřív „3000“). Šikmá čárka v řezu zůstává „/“ i u svislé kóty.
4. **Výškové kóty** (trojúhelník) nastavení kót nepoužívají – mají vlastní velikosti na papíře (`levelMark`,
   `levelText`), stejně jako v Revitu Spot Elevation je jiný typ.
5. **Výchozí (ČSN)** vrátí hodnoty z velikostí na papíře projektu (dnes = tabulka výše).
6. **Tečka** má průměr polovinu velikosti zakončení (2 mm → tečka 1 mm), šipka úhel hrotu 30° (ISO 129-1).
7. **Přesah kótovací čáry** se kreslí jen u kót s odkazovými čarami (ne u poloměru a průměru) a jen u přímé
   čáry; čárka zůstává v průsečíku s odkazovou čarou.
8. **Pevná délka odkazové čáry**: odkazová čára začíná nejvýš danou délku před kótovací čarou; když je prvek
   blíž, platí mezera od prvku.
9. Velikosti na papíře projektu (`paperSizes.dimension*`) zůstávají jako výchozí pro nové styly a reset;
   kreslí se jen podle stylu.
10. **Písmo** (navazující pokyn 2026-11-30 „písmo, co mám ve Windows“, mění bod 2): ukládá se jméno rodiny
    písma (bez uvozovek a středníků, nejvýš 100 znaků), ne soubor. Písmo výkresu je ve stylu (`drawingFont`),
    písmo čísla v nastavení kót (`fontFamily`, null = písmo výkresu). Textové primitivum nese jméno písma jen
    když není výchozí; vykreslení dá jméno před náhrady ISOCPEUR → osifont → Arial Narrow → bezpatkové.
11. **Seznam písem** přes rozhraní `Platform.listFonts` (základ 13): v prohlížeči Local Font Access API
    (`queryLocalFonts`, Chrome / Edge s povolením). Bez API nebo bez povolení běžná písma (ISOCPEUR, osifont,
    Arial, Arial Narrow, Calibri, Segoe UI, Times New Roman) a ruční zadání; seznam se načte až tlačítkem
    „Písma z Windows…“, aby se prohlížeč neptal hned po otevření okna.
12. **Výška číslic** se měří pro každé písmo a tučnost zvlášť (poměr výšky „0“ k velikosti písma), takže výška
    čísla i mezera 1 mm nad čarou platí v každém písmu. Migrace zobrazení 11 → 12 a projektu 56 → 57 doplní
    stylům ISOCPEUR a písmo čísla null – vzhled beze změny. Náhled kreslené kóty (při vkládání) má výchozí písmo.

## Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení)

1. **Řada kót zůstane řadou i po změně stěn:** co leželo v jedné čáře, v ní leží i po změně tloušťky; vede ji kóta
   kotvená nejblíž čáře (u kótovaného líce).
2. **Kóta k prvku, který fáze pohledu nekreslí, se nekreslí** (4-8, Revit): ve výkresu bourání dřív visely kóty
   nových zdí ve vzduchu. Od 2. 1. 2027 platí totéž pro každé skrytí prvku, i vrstvou a stylem (níže, skryté prvky).

## Rozhodl Code (osa otvoru, vrstvy, střešní okno, 1. 1. 2027, potvrzeno uživatelem 1. 1. 2027)

Přání z projektu podkroví, scéna `?ukazka=koty-osy`, formát 209. Starší kóty se nemění.

1. **Osa okna a dveří** je střed šířky otvoru (Revit „Center“). Myší se bere, jen když je kurzor blíž ose než hranám a
   líci a otvor je na obrazovce aspoň 24 px široký.
2. **Hranice vrstev** (Revit „Faces of core“) se bere, jen když je od líce i sousední hranice aspoň 8 px a pohled vrstvy
   kreslí. Zarážka proti tomu, aby kóta z dálky chytila omítku místo líce.
3. Po změně skladby kóta drží stejnou dvojici vrstev, jinak stejný líc jádra, jinak se smaže s hláškou.
4. **Střešní okno** se myší kótuje podle rámu, který půdorys kreslí; stavební otvor až při přiblížení. Dřív se bral
   otvor, který na výkrese není vidět. Příkazem jdou obě.
5. Číslo mezi osou a hranou téhož otvoru mění šířku na obě strany, osa stojí.
6. `dimension.place` posune celou řadu jako tažení myší, `detach` jen jmenovanou kótu (pravidla-interakce, kóty 4).
7. Rozdělit rovnoměrně řadu k otvorům odmítne; dřív by posunulo celou stěnu.
8. Zrcadlení střechy drží kótu na stejném boku střešního okna, u rámu i u staršího odkazu na stavební otvor (dřív boky
   zaměnilo). Do ukázkového domu se nepřidává, ať se neměnil jeho výkres; stačí vlastní scéna.

## Kresba stavby (zkušební stavby 2026-12-29, schváleno 30. 12. 2026)

1. **Čísla řady kót se nekryjí ani v půdorysu:** číslo krátké kóty (příčka 125 v 1 : 100) se zvedne nad sousední,
   případně jde pod čáru nebo vedle s čárkou – stejná funkce jako v řezu (`section-dim/spread.ts`), ČSN 01 3130.
   Počítá se při kreslení, neukládá se; číslo posunuté rukou zůstane, kde je. Samostatná kóta beze změny.
   Číslo, které ustoupí, nejde na číslo žádné jiné kóty podlaží; hotový výkres se tím nesmí zhoršit (test
   `dimension/number-clashes.test.ts` přes všechny ukázky a měřítka).
   Kótě, kterou pohled nekreslí (skrytá fáze, skupina anotací, skrytí v pohledu), číslo neustupuje.
2. **Okótovat celou stěnu:** nová celková délka je aspoň 8 mm papíru za řetězem (ČSN 7 mm, o 1 víc kvůli výšce otvorů
   pod čarou), jen když je tam volno; jinak dosavadní polovina vzdálenosti kliknutí. Uložené kóty se neposouvají.

## Rozhodl Code (kóty v řezu na hranice vrstev a na šikmou střechu, 1. 1. 2027; schváleno uživatelem 1. 1. 2027)

Přání z fronty, scéna `?ukazka=koty-rez`, formát 211. Starší kóty se nemění. Praxe: Revit *Aligned Dimension* měří kolmo
mezi rovnoběžnými líci i hranicemi vrstev; Archicad u šikmé střechy v řezu nabízí vodorovně, svisle a rovnoběžně s hranou.

1. **Směr:** úroveň a vrstva desky svisle, bok a vrstva stěny vodorovně, rovnoběžné šikmé čáry střechy kolmo k nim. Jiný
   směr na šikmině volí Tab nebo panel nástroje v okně řezu; volba platí i pro další kóty.
2. **Místo měření:** svisle a vodorovně se na šikmé čáře měří tam, kde se na ni kliklo; rovnoběžné čáry jedné kóty
   sdílejí místo prvního kliku, jinak by se do tloušťky přičetl sklon.
3. **Kolmá kóta** si pamatuje patu na referenční rovině střechy. Celá řada je v jedné přímce i po změně sklonu.
4. **Vrstvy z dálky:** hranice blíž než 7 px k líci prvku se nenabídne, při shodě má přednost hrana (jako v půdorysu).
   Vrstva, kterou pohled nekreslí, se nekótuje.
5. Po změně skladby kóta drží stejnou dvojici vrstev a líc zůstane lícem; zaniklá hranice kótu smaže s hláškou.
6. V pohledu jdou líce střechy viděné přesně z boku (štít); vrstvy jen v řezu. Podbití, prkna a žlab ne.
7. **Otočený směr řezu** (2. 1. 2027, [zkouška](revize/2027-01-02-zkouska-novinek.md)): překlopí se celý
   výkres, viz rozhodnutí z 2. 1. 2027 níže.
8. **Plochá střecha ve spádu:** horní povrch jde chytit, tloušťka vrstvy se měří svisle v místě prvního kliku, dvě místa
   téhož povrchu dají převýšení. Hrana desky je dál její nejnižší místo.
7. Přepsat číslo kóty na vrstvu nejde, tloušťka se mění ve skladbě.
8. Čísla kót na vrstvy ustupují sousedním stejně jako v půdorysu (`section-dim/spread.ts`); ostatní kóty v řezu beze změny.
9. Živá kóta řetězu ukazuje úseky v pořadí klikání, tedy přesně to, co vznikne; dřív je v náhledu seřadila.

## Rozhodl Code (skryté prvky a otočený řez, rozhodl koordinátor 2. 1. 2027)

1. **Kóta ke skrytému prvku se nekreslí** a po odkrytí se vrátí, v datech zůstává (Revit). Platí pro každý druh prvku
   a každé skrytí (prvek, kategorie, sada, dočasně, fáze), v půdorysu, řezu, pohledu i na výkresu; u okna i při skryté
   stěně. Skrytý prvek se ke kótování nenabízí. Kóty úrovní podlaží a terénu na prvcích nezávisí.
2. **Otočený směr řezu překlopí celý výkres:** kóty, 2D kresbu, šrafy, značky, popisy skladby, posunuté popisky, skryté
   čáry, konce úrovní a ořez na listu. Texty zůstanou čitelné a zarovnají se z druhé strany; dvojí otočení vrátí původní
   stav. Revit při zrcadlení projektu překlápí i anotace, chování šipky řezu nepopisuje; Archicad kresbu nepřeklápí.
   Blokům se zrcadlí kresba jako při *Zrcadlit*. Poloha kresby na papíře se nemění.
3. **Popisek skrytého prvku se nekreslí** stejně jako kóta: popis skladby v řezu, popiska nábytku, předmětu a základu,
   značka typu stěny. Popisek společný skupině stejných základů zůstane, dokud je vidět aspoň jeden z nich. Volné texty
   a popisky bez vazby na prvek zůstávají.
4. **Desetiny u šikmých kót** (3 029,9) nejsou chyba: všechny délkové kóty v půdorysu i v řezu zaokrouhluje stejná položka
   *Číslo kóty › Desetinná místa* sady, výchozí 1. Šikmý rozměr jen málokdy vyjde na celé mm.

## Rozhodl Code (kóty skutečného podkroví, 2. 1. 2027, schváleno týž den)

Uživatel schválil 2. 1. 2027, zapnuto natrvalo (přepínač `koty-v-rezu` zrušen). Přání z praxe, scéna
`?ukazka=koty-v-rezu`, formát beze změny. Praxe: Revit *Aligned Dimension*
mezi koncovými body, Archicad kóta podél šikminy.

1. **Opravené chyby:** výšková kóta na vrstvu střechy jde až po nakreslený konec (okap kolmý, svislý
   i vodorovný, napojení vikýře). V přesahu a pod stropem, kde spodní vrstvy chybí, ukazovala o 14 až 17 mm jinou výšku, než je
   nakreslená; **hotové kóty v těch místech se opraví samy**.
2. **Myš i příkazy nabízejí tytéž cíle** (dotazy `levelDim.targets`, `sectionDim.sides`, `sectionDim.points`).
3. **Délka po spádu** se měří mezi konci téže nebo rovnoběžné čáry, kóta leží podél ní. Číslo přepsat nejde, mění ho
   sklon, přesah nebo konec trámu.
4. **Střecha za řezem:** horní hrana = nejvyšší hřeben, spodní = nejnižší hrana okapu; líce krytiny a skladby se měří na
   okapu, nebo na hraně štítu v místě kliku. Hotová kóta na líc střechy, kterou řez už neřeže, se
   dřív nekreslila, teď ukáže viditelnou hranu.
5. **Bok kaslíku u šikminy** je místo, kde na ní končí viditelné dno, ne skrytá výplň za ním. Výškovou kótu má jen dno.
6. **Nejde zatím:** hřeben v půdorysu (chtělo by změnu formátu; hřeben se kótuje v pohledu), nižší hřebeny
   složené střechy a nároží výškovou kótou.

## Otevřené

1. **Délková kóta v řezu na značky terénu RT / UT** dál nejde (`section-dim/targets.ts`), výšková ano.
2. **Výšková kóta na hranici vrstev** po změně pořadí vrstev drží pořadí, ne vrstvu (délkové kóty vrstvu drží).
