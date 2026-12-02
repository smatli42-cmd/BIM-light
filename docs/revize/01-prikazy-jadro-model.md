# 01 – Příkazy (editor, registr, schéma), model, id, vztahy, zámky

Rozsah: `packages/core/src/commands/` (kořen), `model/`, `ids/`, `relation/`, `meta/`, `constraints/` – 31 souborů.
Cesty níže jsou od `packages/core/src/`. K editoru jsem dočetl i řetěz navázaných přepočtů (`*/follow.ts`),
protože běží po každém příkazu; jejich vnitřek se hodnotí v částech jednotlivých prvků.

Pojmy: **snímek** = uložený stav modelu před příkazem a po něm (z nich se skládá Zpět / Znovu).
**Neměnný model** = příkaz starý model nikdy nepřepisuje, vrací nový objekt; díky tomu snímky nic nestojí.

## Nálezy

**01-1 | commands/editor.ts:189 | A | střední | jisté**
`rollback(from)` (Zrušit v režimu Upravit skupinu) nemaže zásobník Znovu. Když uživatel v režimu úprav udělá
Zpět a pak Zrušit, zůstane ve Znovu krok, jehož `after` obsahuje zrušené úpravy; Znovu je vrátí a další Zpět
skočí do stavu, který v historii není. Test `group.test.ts:125` kryje jen případ s prázdným Znovu.
Návrh: v `rollback` nastavit `this.redoStack = []` a přidat test „Zpět uvnitř úprav → Zrušit → Znovu nejde“.

**01-2 | commands/editor.ts:174 (+ 180, 189; volá apps/sandbox/src/session/groups.ts:168) | A | střední | jisté**
`squash` a `rollback` berou pozici v historii jako index (`history.length` na začátku úprav). Po dosažení
limitu 200 kroků `commit` zahodí nejstarší krok (`shift`), všechny indexy se posunou o 1 a sloučení / zrušení
pak začne o krok později: první krok úprav skupiny zůstane v modelu i po Zrušit.
Návrh: místo indexu vracet značku (odkaz na poslední `HistoryEntry` nebo pořadové číslo kroku) a hledat podle ní;
test s `historyLimit: 3`.

**01-3 | commands/editor.ts:95 (+ commands/wall/create.ts:125) | A | střední | podezření**
Parametry příkazu se předávají odkazem a příkaz si je může uložit do modelu (`wall.create` ukládá `path: p.path`).
Kdyby volající tentýž objekt později změnil (např. bod přepisovaný při tažení myší), změní se model i všechny
snímky Zpět bez příkazu. Nikde v jádru není kopie ani zmrazení (`structuredClone`, `Object.freeze` se nepoužívá).
Návrh: v `execute` a `preview` parametry zkopírovat (`structuredClone`, jsou to JSON data); v testech navíc model
hluboce zmrazit, aby se nechtěný zápis projevil chybou.

**01-4 | commands/editor.ts:101 | A | nízký | jisté**
`lockViolations(model)` kontroluje celý výsledný model, ne rozdíl proti stavu před příkazem (na rozdíl od
`openingViolations` a `wallShapeViolation`). Když je některá zamčená kóta porušená už před příkazem (starší
soubor, měření vrátí NaN), odmítne se každý příkaz v projektu, i nesouvisející; projde jen odemčení nebo smazání
té kóty. Návrh: odmítat jen zámky nově porušené příkazem; staré porušení hlásit jako upozornění.

**01-5 | commands/editor.ts:100 | A | nízký | podezření**
V `execute` běží `follow()` mimo blok `try`, v `preview` (ř. 127) uvnitř. `CommandFailure` vyhozená z navázaného
přepočtu tak v `execute` vyletí jako výjimka místo odmítnutí příkazu. Dnes ji `group/follow.ts` chytá sám,
ostatní přepočty `fail` nevolají přímo – jde o past pro další rozvoj.
Návrh: přesunout `follow` do `try` stejně jako v `preview`.

**01-6 | commands/editor.ts:114 | D | nízký | jisté**
`commit` přidá krok Zpět vždy, i když příkaz vrátil tentýž model (nic se nezměnilo). Vznikají prázdné kroky,
u kterých Zpět „nic neudělá“. Návrh: když `model === this.current`, krok nepřidávat (a vrátit `ok`).

**01-7 | commands/editor.ts:122–155 | C | střední | podezření**
`preview` (62 volání v sandboxu, hlavně při pohybu myši) spouští celý řetěz 10 přepočtů nad celým modelem.
Většina má rychlý návrat, ale při změně jakéhokoli prvku `followSlabs` (slab/link.ts) znovu počítá tvar každé
desky vázané na místnost nebo stěny a `followBeamPlaces` (beam/follow.ts) až třikrát projde všechny prvky.
U většího modelu to bude znát při tažení. Návrh: přepočty omezit na prvky dotčené změnou (porovnat odkazy
prvků před a po) a změřit na ukázce `dum`.

**01-8 | model/update.ts:15, 23–79 | C | střední | jisté**
`putElements` a ostatní `put*` vkládají po jednom přes `reduce(put)`; každé vložení kopíruje celý záznam.
Vložení k prvků do n prvků stojí n × k kopií (krov s 200 trámy v modelu o 2 000 prvcích = 400 000 kopií
na jeden příkaz i náhled). Návrh: záznam zkopírovat jednou a položky do kopie přiřadit.

**01-9 | commands/schema.ts:43 | A | nízký | jisté**
Kontrola `additionalProperties: false` hledá klíč přes `s.properties?.[key]`, což najde i zděděné vlastnosti
objektu. Parametr s klíčem `constructor`, `toString` nebo `__proto__` projde jako „známý“ bez kontroly obsahu
a příkaz ho může uložit do modelu. Návrh: použít `Object.hasOwn(s.properties, key)`; test s `{"constructor": 1}`.

**01-10 | model/types.ts:128 | B | střední | jisté**
`Element` (a `model.elements`) jsou jen stěna, deska, střecha a trám. Otvory, schodiště, zábradlí, místnosti,
elektro, vikýře a krov leží ve vlastních záznamech modelu a `ElementBase` nerozšiřují (pole kategorie, stav,
varianta si opisují; `Dormer` a `RoofFrame` nemají `category` ani `discipline` – základ 2). Každé průřezové
pravidlo (mazání, přesun, výběr, varianty, skupiny, IFC) tak musí vyjmenovat kolem dvanácti záznamů a každý
nový druh prvku se musí doplnit na všech místech ručně (základ 7). Návrh: společný typ „prvek modelu“ a jedna
funkce „všechny prvky / prvek podle id“; záznamy mohou zůstat oddělené. Rozsah dopadu ověřím v částech 06–08.

**01-11 | relation/types.ts:39 | B | střední | jisté**
Samostatným uloženým vztahem je jen napojení stěn. Otvor–hostitel (`hostId`), vršek stěny na desce
(`HeightTop.slabId`), zábradlí–schodiště, trám–stěna / střecha a elektro–stěna jsou pole uvnitř prvku, proti
základu 1 („vztahy jsou samostatné objekty“). Důsledek: úklid po smazání hostitele řeší každý prvek vlastním
`follow` a nejde se jedním dotazem zeptat „co na tomto prvku visí“. Návrh: buď základ 1 upravit podle
skutečnosti (na pokyn uživatele), nebo zavést jednu funkci „odkazy prvku“ nad všemi druhy vazeb.

**01-12 | model/storey-stack.ts:48–64 | A | nízký | jisté**
Při vložení nebo smazání podlaží se vršky „podlaží + N“ přečíslují jen stěnám a místnostem. Schodiště má
stejnou vazbu (`stair/types.ts:172`), ale přečíslování ho vynechá; schodiště přes dvě a více podlaží po vložení
podlaží mezi ně změní výšku. Návrh: v `rebindTops` projít i `model.stairs` (lépe: všechny prvky s `HeightBinding`
jednou funkcí) a přidat test.

**01-13 | model/create.ts:96 (+ ř. 55–75, 100–115) | D | nízký | jisté**
Nový projekt se skládá přes ručně vedené seznamy vynechaných polí (`Omit`) a končí přetypováním
`as unknown as Model`. Když přibude pole modelu a zapomene se doplnit, překladač to nepozná a pole bude
`undefined` až za běhu. Ř. 27 navíc bere knihovnu oceli z migračního souboru `beam/migrate-v50.ts`.
Návrh: skládat po částech se správnými typy bez přetypování, nebo test „nový projekt má všechna pole `Model`“.

**01-14 | model/storey-names.ts:35 | D | nízký | jisté**
Komentář říká, že se s podlažím přejmenují jen pracovní (neuložená) okna, kód ale přejmenuje každé okno,
jehož název začíná názvem podlaží, tedy i uložená a uživatelem pojmenovaná („1.NP – Elektro“).
Návrh: rozhodnout, co platí, a doplnit podmínku `!v.saved` nebo opravit komentář.

**01-15 | commands/editor.test.ts, commands/preview.test.ts | D | střední | jisté**
K historii chybí testy hraničních případů: limit historie (200), `squash` / `rollback` po Zpět, výjimka
v posluchači, příkaz bez změny. `preview` má dva testy a nekryje zámky ani navázané přepočty.
Návrh: doplnit spolu s opravami 01-1, 01-2 a 01-6.

## Bez nálezů

`commands/registry.ts`, `commands/types.ts`, `commands/lookup.ts`, `commands/all.ts`, `ids/global-id.ts`,
`model/categories.ts`, `model/storeys.ts`, `model/layers.ts`, `constraints/locks.ts` (kromě 01-4), `meta/`.
Sandbox vytváří id náhodně (`createGlobalId`), pořadová id se používají jen v testech, galerii a ukázkách.
