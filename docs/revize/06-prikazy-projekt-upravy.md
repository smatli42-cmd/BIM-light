# 06 – Příkazy projektu a úprav, mazání, průřezová pravidla

Rozsah: `commands/project/`, `commands/edit/`, `rules/`, `trim/`, `check/` – 23 souborů.
Cesty jsou od `packages/core/src/`.

Pojmy: **kaskáda mazání** = co všechno zanikne spolu se smazaným prvkem. **Sirotek** = záznam, který odkazuje
na prvek nebo podlaží, které už v modelu není; nikde se nekreslí, ale zůstává v souboru.

Co se nehlásí, protože je to známé: smazání podlaží, ke kterému vedou vršky stěn zespodu (STAV-podlazi,
Otevřené); kontrola překryvu obloukových stěn (STAV, Z10).

## Nálezy

**06-1 | commands/project/storey-edit.ts:69–92 | A | střední | jisté**
`storey.delete` má smazat jen prázdné podlaží. `storeyDependents` ale počítá jen stěny, ostatní `elements`,
místnosti, elektro, kóty a 2D kresbu. Schodiště, zábradlí, otvory v deskách, výškové kóty v půdorysu
(`planLevelDims`) a skupiny mají také `storeyId` a nepočítají se. Podlaží, na kterém zbylo třeba jen schodiště,
se smaže a schodiště zůstane v modelu jako sirotek s neexistujícím podlažím: nekreslí se, nejde vybrat ani
smazat z rozhraní, a zůstane v souboru (geometrie vrátí text chyby, aplikace nespadne). Odkazy na smazané
podlaží mohou zůstat i ve výškových kótách (`ref.kind = 'storey'`) a ve 3D pohledech (`storeyIds`).
Návrh: počítat všechny záznamy se `storeyId` jednou společnou funkcí (stejnou pro smazání i duplikaci, viz 06-5)
a po smazání vyčistit odkazy ve 3D pohledech; test „podlaží jen se schodištěm smazat nejde“.

**06-2 | commands/edit/delete.ts:100 (proti commands/section/section.ts:105–128) | A | nízký | jisté**
Řez se maže dvěma cestami s různou kaskádou. `section.delete` smaže i výškové kóty, délkové kóty, popisy
skladby a 2D kresbu řezu. `selection.delete` (klávesa Delete nad vybranou značkou řezu) smaže jen řez samotný
a anotace řezu zůstanou v modelu jako sirotci.
Návrh: jedna funkce `deleteSection(model, id)` v jádru řezu, volaná z obou příkazů.

**06-3 | rules/delete.ts:54–63 | A | nízký | jisté**
Při smazání stěny nebo desky zaniknou výškové kóty k jejím hranám a popisy skladby, ale délkové kóty v řezu
(`sectionDims` s odkazem na bok prvku `elementId`) ne. Zůstanou jako neviditelní sirotci
(`section-dim/draw.ts:125–133` je nenakreslí). Uklízí se jen při smazání řezu nebo 2D kresby.
Návrh: doplnit `sectionDims` do `withoutAnnotationsOf`.

**06-4 | rules/cross-rules.ts:6–7, 38–165 | B | střední | jisté**
Tabulka „pravidlo × typ prvku“ (základ 7) má řádky pro 9 druhů (stěna, deska, střecha, trám, otvor, místnost,
kóta, značka, elektro). Schodiště, zábradlí, vikýř, krov, otvor v desce, 2D kresba, řez a výškové kóty řádek
nemají; jejich mazání je ručně v `selection.delete` (edit/delete.ts:96–100). Z dvanácti sloupců tabulky kód čte
jen čtyři (`dimensionFaces`, `onDelete`, `snaps` jen u stěny, `selectable`); `movable`, `offsettable`,
`lockable`, `lengthDimension`, `angularDimension`, `deletable` a `hosts` nečte nic. Tabulka tedy průřezová
pravidla ve skutečnosti neřídí a nové prvky ji obcházejí – odtud rozdíly v 06-1, 06-2, 06-5 a 04-3.
Návrh: buď tabulku doplnit o všechny druhy a pravidla z ní opravdu číst (mazání, přesun, výběr, „co patří
podlaží“), nebo nepoužité sloupce smazat a základ 7 upravit podle skutečnosti (na pokyn uživatele).

**06-5 | commands/project/storey-duplicate.ts:20–37 | B | nízký | jisté**
`storey.duplicate` kopíruje `elements`, otvory, místnosti, elektro, kóty, otvory v deskách, výškové kóty
půdorysu a 2D kresbu. Schodiště a zábradlí (mají `storeyId`) nekopíruje, popis příkazu je také nezmiňuje.
Seznam „co patří podlaží“ je tu jiný než v `storeyDependents` (06-1). Návrh: společná funkce, viz 06-1.

**06-6 | commands/project/storey-duplicate.ts:16–17, 56–69 | D | nízký | jisté**
Kopie podlaží se dělá oklikou: prvky se zkopírují o 10 km stranou (aby se nenapojily na originály), přepíše
se jim podlaží a posunou se zpět. Sčítání a odčítání 1e7 mění souřadnice v řádu 1e-9 mm, takže kopie nejsou
bit po bitu nad originálem, a postup závisí na tom, že se nic cestou nenapojí.
Návrh: funkce kopie s parametrem „cílové podlaží“ a „nenapojovat“ místo posunu tam a zpět.

## Bez nálezů

`commands/project/storey.ts`, `storey-insert.ts`, `room-area.ts`, `all.ts`; `commands/edit/move-copy.ts`,
`copy-array.ts` (počet kopií omezen na 500), `transform.ts`, `edge-level.ts`, `extend-trim.ts`;
`trim/station.ts`, `trim/boundaries.ts`, `trim/plan.ts` (oblouk se prodlužuje po kružnici); `check/walls.ts`
(kvadratické porovnání stěn po podlažích, běží jen na vyžádání dotazem). Smazání stěny s otvory projde jen
tehdy, když příkaz otvory smaže s ní – jinak ho editor odmítne (`openingViolations`), takže otvor bez
hostitele vzniknout nemůže.
