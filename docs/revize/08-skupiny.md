# 08 – Skupiny prvků

Rozsah: `packages/core/src/group/` (21 souborů) a `commands/group/` (9 souborů). Cesty jsou od `packages/core/src/`.

Pojmy: **instance skupiny** = jedno umístění skupiny v modelu; **propojené instance** sdílejí typ skupiny
a změna obsahu jedné se přenese do ostatních. **Přenos** (`propagate`) = prvky ostatních instancí se smažou
a nahradí kopiemi prvků změněné instance.

Co se nehlásí, protože je to zapsané rozhodnutí: přenos změny nahrazuje prvky kopiemi s novými id a kóty
a napojení vedoucí mimo skupinu se v ostatních instancích ztratí (STAV-skupiny, Rozhodl Code 3 – k potvrzení).
K tomu jen doplněk v 08-2.

## Nálezy

**08-1 | group/delete.ts:8–21, group/content.ts:10–20 a 37–50, group/storeys.ts:24–63, commands/group/create.ts:30–37 | A | vysoký | jisté**
Schodiště může být členem skupiny (`group/members.ts:36–47` ho pozná, `selectionOf` ho kopíruje), ale čtyři
funkce skupin ho neznají:
- `deleteMembers` schodiště nemaže. Při přenosu změny do propojené instance se staré schodiště cílové instance
  nesmaže a přibude kopie ze zdroje – po každé úpravě skupiny je v každé další instanci o jedno schodiště
  (a jeho zábradlí a otvor ve stropě) víc, přes sebe na stejném místě. Staré kusy už do skupiny nepatří.
- Ze stejného důvodu `group.delete` nechá schodiště v modelu a skupina s ním přežije.
- `recordOf` a `anchors` schodiště nevidí: změna schodiště v jedné instanci se nepozná a do ostatních se
  nepřenese; posun skupiny tvořené jen schodištěm nezmění umístění skupiny.
- `retarget` (kopie skupiny na jiná podlaží) schodišti nepřepíše podlaží ani vazbu výšky – kopie zůstane
  na původním podlaží.
Testy skupin schodiště neobsahují. Návrh: doplnit schodiště do všech čtyř míst (lépe: jedna tabulka druhů
členů s funkcemi „záznam, kotvy, smazat, přepsat podlaží“, aby nový druh nešel přidat napůl) a test
„skupina se schodištěm: úprava, smazání, kopie na podlaží“. Do opravy schodiště jako člena skupiny odmítat.

**08-2 | group/follow.ts:113–146 | A | střední | jisté**
Doplněk k Rozhodl Code 3: přenos smaže a znovu vytvoří prvky všech ostatních instancí při každé úpravě jedné
z nich. Kromě kót a napojení (zapsáno) tím v ostatních instancích zaniknou i značky typu stěn, výškové kóty
a popisy skladby v řezech, vazby desek na stěny, skrytí a přepisy grafiky prvku v pohledech (zůstanou tam
odkazy na neexistující id) a GlobalId prvků se při každé úpravě změní (základ 1 žádá stabilní id; export IFC
dá pokaždé jiná id). Zamčená kóta vedoucí mimo skupinu se smaže bez hlášky, uživatel vidí jen „Změněno ve
všech N instancích“. Návrh: při přenosu zachovat id prvků cílové instance (párovat podle pořadí členů, jak už
to dělá `excluded`), a když přenos smaže kótu nebo značku mimo skupinu, říct to v hlášce (Revit varuje).

**08-3 | group/follow.ts:148–167 (+ commands/editor.ts:122–155) | C | střední | podezření**
`followGroups` běží po každém příkazu i při každém náhledu tažení. Když se táhne prvek propojené skupiny,
každý pohyb myši smaže a znovu zkopíruje obsah všech ostatních instancí (kopie stěn včetně napojení, otvorů,
trámů). U skupiny s desítkami instancí (vazba krovu, typická koupelna) to bude při tažení znát.
Návrh: v náhledu přenos nepočítat (stačí zdrojová instance), provést ho až při potvrzení příkazu; změřit.

**08-4 | group/follow.ts:157–159 | A | nízký | podezření**
Zdrojem přenosu je první změněná instance typu v pořadí záznamů. Když jeden příkaz změní prvky ve dvou
propojených instancích zároveň (hromadná změna vlastností přes výběr z obou), vyhraje první a změna ve druhé
se přepíše bez hlášky. Návrh: při změně ve více instancích téhož typu příkaz odmítnout, nebo druhou instanci
odpojit (jako u chyby kopie v `propagate`).

**08-5 | group/storeys.ts:13–14, 64–90 | D | nízký | jisté**
Kopie skupiny na jiné podlaží používá stejnou okliku jako `storey.duplicate` (kopie o 10 km stranou, přepsání
podlaží, posun zpět) – viz 06-6. Kód okliky je ve dvou souborech dvakrát.
Návrh: společná funkce „kopie na podlaží bez napojování“.

**08-6 | group/copy.ts:21 (+ group/members.ts:36–47) | D | nízký | jisté**
`selectionOf` počítá s 2D kresbou (`draftIds`) a rozhraní posílá do `group.create` i zábradlí, ale `memberKind`
2D kresbu ani zábradlí nezná – příkaz skončí hláškou „Prvek … neexistuje“, ačkoli prvek existuje.
Návrh: rozhodnout, zda mohou být členy; podle toho je doplnit do `MEMBER_KINDS`, nebo hlášku změnit na
„tento druh prvku do skupiny nejde“ a mrtvou větev smazat.

## Bez nálezů

`group/types.ts`, `members.ts` (index člen → skupina je uložený v mezipaměti podle záznamu skupin, cykly
ve vnoření jsou ošetřené), `placement.ts`, `excluded.ts`, `in-place.ts`, `dims.ts`, `regroup.ts`, `project.ts`;
`commands/group/shared.ts`, `edit.ts`, `copy.ts`, `exclude.ts`, `origin.ts`, `transform.ts`, `type.ts`, `all.ts`.
Chyba kopie při přenosu (`CommandFailure`) cílovou instanci jen odpojí a její prvky nechá – data se neztratí.
