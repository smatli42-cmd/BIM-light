# 99 – Souhrn revize kódu

> **Revize je uzavřená (2026-12-04).** Opravená kola 1–8 jsou v `docs/STAV.md`; neopravené nálezy jsou ve
> frontě `docs/fronta-nalezu.md` a berou se s běžnou prací v dané oblasti. Nové kontroly dělá průběžně
> pomocník podle `docs/kontrola-kroku.md`. Tento adresář zůstává beze změny jako archiv.

Revize proběhla 2026-12-02 nad stavem větve `main` (schéma verze 73). Prošla 71 částí podle
`00-plan.md`: jádro (`packages/core`), export IFC (`packages/ifc`), sandbox (`apps/sandbox`), testy
v prohlížeči, nástroje a CI – asi 2 000 souborů a 170 000 řádků. Kód, testy ani dokumenty se neměnily.

Výchozí stav byl zelený: `npm run check` bez chyb (2 860 testů jádra), CI úspěšné.

Jak číst čísla: každá část říká v odstavci „Jak jsem část četl“, co bylo čteno řádek po řádku a co jen na
stavbu nebo strojově. Velké výpočetní moduly geometrie, recepty ukázek, panely info boxu a jednotlivé testy
v prohlížeči jsem nečetl celé – tam mohou být další nálezy. Nálezy označené „jisté“ jsou ověřené v kódu,
některé i během dočasným testem (ukázky, export IFC, čas kresby); „podezření“ (27 nálezů) je třeba ověřit.

## Počty

| | vysoký | střední | nízký | celkem |
|---|---|---|---|---|
| A – chyby a riziko pro data | 2 | 32 | 60 | 94 |
| B – architektura a model | 0 | 10 | 28 | 38 |
| C – výkon | 2 | 24 | 24 | 50 |
| D – čitelnost a testy | 0 | 11 | 41 | 52 |
| celkem | 4 | 77 | 153 | 234 |

## Nálezy s dopadem „vysoký“

| ID | Kde | Co se stane | Návrh | Pracnost |
|---|---|---|---|---|
| 05-1 | `apps/sandbox/src/ui/project/actions.ts:50–63`, `lessons/runner.ts:56–58` | Ctrl+S (nebo Uložit) během cvičné lekce přepíše soubor projektu na disku cvičným projektem a ohlásí „Uloženo“; zavření záložky nevaruje. Původní práce zůstane jen ve verzích v prohlížeči. | Hned: uložení, záchranné stažení a opuštění projektu odmítnout, když model nepatří otevřenému projektu. Potom: lekci otevírat jako samostatné sezení. | malá (pojistka), střední (samostatné sezení) |
| 08-1 | `packages/core/src/group/delete.ts:8–21`, `group/content.ts`, `group/storeys.ts`, `commands/group/create.ts` | Schodiště jde dát do skupiny, ale mazání, přenos změn a kopie na podlaží ho neznají: po každé úpravě skupiny přibude v každé propojené instanci další schodiště (se zábradlím a otvorem ve stropě) na stejném místě; smazání skupiny ho nechá v modelu. | Doplnit schodiště do všech čtyř míst, lépe jednou tabulkou druhů členů; do opravy schodiště ve skupině odmítat. | střední |
| 54-1 | `apps/sandbox/src/render/renderer.ts:27`, `canvas/DrawingCanvas.tsx:55` | Celá kresba se počítá z modelu znovu při každém pohybu myši, ve všech otevřených oknech najednou. Na ukázkovém domě 24 ms na půdorys; u většího projektu bude práce myší trhat. | Hotovou kresbu držet podle trojice model × pohled × volby okna; při pohybu myši jen vykreslit. | střední |
| 61-2 | `apps/sandbox/src/ui/section/SectionCanvas.tsx:125–165` | Totéž pro okno řezu: asi 155 ms na jedno sestavení řezu domu při každém pohybu myši v kterémkoli okně. | Součást 54-1 (mezipaměť podle model × řez). | malá (po 54-1) |

## Opakující se vzorce

1. **Ruční výčty druhů prvků.** Model má čtyři „prvky stavby“ a asi dvanáct dalších samostatných záznamů
   (01-10); každá služba si druhy vyjmenovává sama a některý vynechá: mazání podlaží (06-1), kopie podlaží
   (06-5), tabulka průřezových pravidel (06-4), výběr oknem a Ctrl+A (07-4, 50-5, 52-1), výběr v sandboxu
   s poziční řadou parametrů (04-3, 52-2), skupiny (08-1), skrytí v pohledu (34-2), dotazy `element.*`
   (41-2), 3D (55-3, 57-2), info box (59-3), vrstvy (63-1), editor typů (62-3), skupiny v IFC (48-2).
   Z tohoto vzorce pochází oba „vysoké“ nálezy v jádře a většina středních chyb kategorie A.
2. **Zpět má jednu historii, ale mnoho vstupů a žádná pravidla.** Volá se přímo ze šesti míst (60-2);
   v úpravách skupiny, v dialogu a během rozdělaného nástroje vrátí i to, co nemá (04-1, 62-1, 50-2, 50-3);
   jedna akce udělá víc kroků (60-1); slučování kroků se rozchází s limitem historie (01-1, 01-2).
3. **Kopie nesou, co nést nemají, a odkazy míří na pořadí.** Kopie si nechá značku generátoru, popisku
   nebo vazbu na cizí prvek (07-1, 07-2, 16-1, 18-2, 08-2); odkazy přes pořadové číslo se po úpravě obrysu
   posunou (07-3, 19-3, 25-1).
4. **Mazání a „je to použité?“ nevidí všechny odkazy** – vznikají záznamy mířící na neexistující prvek
   (06-1, 06-3, 11-1, 13-1), navazující data se při sloučení stěn a zániku hostitele ztrácejí (09-2, 39-1)
   a nic to nenajde: kontrola celistvosti modelu neexistuje (41-1), kontrola souboru při načtení je mělká
   (02-1).
5. **Výkon stojí na mezipamětech podle objektu modelu.** Každý příkaz i každý náhled je nový objekt modelu,
   takže se všechno počítá znovu (11-2, 12-1, 26-1, 34-3, 56-1); drahé výpočty nemají mezipaměť vůbec
   (19-1, 31-1, 54-1, 65-1); hledání bez indexu roste s druhou mocninou (01-8, 10-1, 14-1, 26-1, 38-1,
   56-2); a to vše běží při každém pohybu myši, protože se překresluje celé rozhraní (58-1) a náhled je celý
   příkaz (01-7, 51-1). Změřeno: 10 ms na příkaz a 24 ms na kresbu půdorysu už u malého domu (45-2, 54-1).
6. **Jedna chyba složí celý výkres.** Kresba půdorysu, řezu ani export IFC nemají zachycení chyby po
   prvcích (34-1, 48-1); stačí kóta s neplatným odkazem (28-1), stěna bez typu (10-3) nebo selhání knihovny
   mnohoúhelníků – to se už děje v ukázce „vikyr-strecha“, východní pohled (47-1).
7. **Chování závislé na textu a volná schémata.** Role primitiv a popisky příkazů se porovnávají jako
   české texty (36-1, 54-3, 63-2, 58-3), materiál se hledá podle názvu (03-4); vnořené parametry příkazů
   jsou jen „objekt“ bez kontroly (09-1, 44-1), barvy bez kontroly tvaru (13-2).
8. **Vzhled zapsaný napevno mimo funkci grafiky** (základy 11, 32): typ čáry `solid` na 14 místech (30-1,
   22-1), barvy a materiál oken (15-1); hlídač vidí jen čtvrtinu generátorů (71-1).
9. **Dvě cesty pro totéž.** Příkazy jen pro stěny vedle společné služby výběru (53-1), dva mechanismy
   otvorů (17-1), dvě mazání řezu (06-2), druhá obsluha myši a kláves v okně řezu (61-1), tělesa stěn
   a desek zvlášť v sandboxu a zvlášť v IFC (56-3).
10. **Testy míjejí rizikové cesty.** Migrace se zkoušejí na dnešních datech (03-1, 70-2), ukázky se
    nevykreslují (45-1, 68-1), testy v prohlížeči nehlídají chyby stránky (67-1), nástroje a okno řezu
    nemají jednotkové testy (51-2, 61-3), scénáře AI neověřují celistvost modelu (43-2) a hlídače pravidel
    jsou slabší než jejich název (44-1, 71-1, 71-2).

## TOP 5 – co opravit nejdřív

| Pořadí | Co | Proč teď | Nálezy | Pracnost |
|---|---|---|---|---|
| 1 | **Pojistky ukládání**: uložení jen modelu, který patří otevřenému projektu; opuštění projektu a obnova verze vždy přes stejnou kontrolu; ruční uložení zařadit do fronty automatického ukládání. | Jediné místo, kde lze běžnou klávesou přijít o soubor projektu. | 05-1, 05-2, 05-3, 05-4, 04-2, 02-5 | malá |
| 2 | **Kontrola celistvosti modelu** jako funkce jádra a dotaz; pouštět ji po každém scénáři AI, po stavbě každé ukázky a při otevření souboru. Podle ní opravit cesty, které celistvost porušují – nejdřív skupiny se schodištěm. | Jeden test odhalí celou třídu chyb (vzorce 3 a 4) a zabrání jejich návratu; uživatel se o poškozeném souboru dozví při otevření, ne o měsíc později. | 41-1, 43-2, 02-1, 08-1, 06-1, 07-1, 13-1, 16-1, 18-2, 09-2 | střední |
| 3 | **Překreslování**: mezipaměť hotové kresby (půdorys, řez, výkaz), oddělit „pohnul se kurzor“ od „změnil se model“, společná mezipaměť náhledů nástrojů; hlídaný test výkonu na ukázkovém domě. | Dnes neviditelné, s prvním skutečným projektem začne aplikace trhat; oprava je na několika málo místech. | 54-1, 61-2, 58-1, 64-1, 51-1, 52-4, 53-2, 65-1, 65-2, 45-2 | střední |
| 4 | **Jedna metoda Zpět / Znovu v sezení** s pravidly: hranice pro úpravy skupiny a dialogy, ukončení rozdělaného nástroje, zákaz během lekce; úpravy více stěn jedním příkazem. | Zpět je záchranná brzda – nesmí dělat nic, co uživatel nevidí; malá změna odstraní šest nálezů. | 60-2, 04-1, 62-1, 50-2, 50-3, 60-1, 01-1, 01-2 | malá až střední |
| 5 | **Registr druhů prvků**: jedna tabulka „druh → záznam v modelu, podlaží, kotvy, smazání, kopie, výběr, panel“, ze které si služby berou seznam místo vlastních výčtů; výběr v sandboxu po druzích místo poziční řady. | Kořen vzorce 1; bez něj každý nový prvek (elektro, zábradlí, další) znovu vynechá některou službu. Dělat postupně, služba po službě. | 01-10, 04-3, 52-2, 06-1, 06-4, 06-5, 07-4, 34-2, 41-2, 50-5, 59-3, 63-1 | velká |

K tomu levně a hned (malá pracnost, každé samostatně): zachycení chyby po prvcích v kresbě a v exportu IFC
(34-1, 48-1) s opravou pohledu v ukázce (47-1); testy v prohlížeči selžou při chybě stránky a otevřou všechny
ukázky (67-1, 68-1, 45-1); vložení ze schránky na jiném podlaží (50-1); pozadí záhlaví výkazu (66-1);
CI nespouštět celé při změně dokumentů (71-3).

Podle pravidla projektu „oprava chyby = nejdřív test, který ji chytí“ je seznam chybějících testů v 69-1.

## Co je v pořádku

Základy 6, 13 a 15 se drží důsledně: sandbox, AI, ukázky i testy mění model jen příkazy registru se
schématem, jádro nesahá na prohlížeč ani disk, formuláře a klávesy se generují z popisů. Model je neměnný
a příkaz, který selže, nic nezapíše. Soubory mají verzi a 72 migrací, ukládání má verze v prohlížeči,
bezpečný start a hranice chyb. Export IFC prošel zkouškou na všech 91 ukázkách bez chyby a bez zdvojených
GlobalId. Testů je hodně a jsou stabilní (2 860 v jádře, 409 v prohlížeči), velikost souborů se hlídá
a žádný soubor limit nepřekračuje.
