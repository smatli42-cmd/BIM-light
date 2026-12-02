# 07 – Přesun, kopie, otočení, zrcadlení a výběr

Rozsah: `packages/core/src/transform/` (18 souborů) a `selection/` (10 souborů). Cesty jsou od `packages/core/src/`.

Pojmy: **mover / shaper** = popis, jak se jeden druh prvku posouvá / otáčí a kopíruje; všechny jsou v jednom
seznamu (`MOVERS`, `SHAPERS`). **Generovaný prvek** = prvek, který si vytvořil jiný (schodiště otvor ve stropě,
krov trámy) a nese odkaz `generator` na svého původce (základ 16).

Dobrý vzor: `transform/registry.ts` a `shape-registry.ts` mají jeden seznam pro všech 14 druhů výběru
(`SELECTION_KEYS`) a příkazy `selection.move / copy / transform` z něj skládají schéma i chování. Takhle by měla
vypadat i ostatní průřezová pravidla (viz 06-4, 04-3).

Co se nehlásí, protože je to známé: Otočit / Zrcadlit / Změnit velikost u dalších prvků (STAV, Přesun a kopie).

## Nálezy

**07-1 | transform/movers-hosted.ts:50–62 a transform/shapers-other.ts:38–50 | A | střední | jisté**
Kopie otvoru v desce přebírá všechna pole originálu včetně `generator`. Kopie otvoru, který vytvořilo schodiště
(`stair-hole:…`), tak tvrdí, že patří témuž schodišti se stejným klíčem. Hned po příkazu ji `followStairs`
(`stair/follow.ts:33–59`) vezme jako „svůj“ otvor a přepíše ji zpět na místo a hostitele schodiště; originál
zůstane také. Výsledek: kopie se neobjeví tam, kam ji uživatel dal, a v desce jsou dva stejné otvory přes sebe
(dvakrát ve výkazu a v IFC). Totéž nastane při `storey.duplicate`, které otvory v deskách kopíruje, ale
schodiště ne (06-5). Trámy to řeší správně (`commands/beam/edit.ts:128` odkaz na generátor u kopie odebere).
Návrh: v obou funkcích `copy` u otvoru v desce `generator` odebrat; test „kopie otvoru schodiště je samostatný otvor“.

**07-2 | transform/movers-stair.ts:19–29 a 60–78 | A | nízký | jisté**
Kopie schodiště přebírá `wallId` (stěna, do které jsou vetknuté stupně konzolového schodiště, `stair/types.ts:179`)
beze změny. Kopie posunutá jinam je dál vázaná na původní stěnu; nepřemapuje se ani na kopii stěny, když se
kopíruje spolu se schodištěm (mapy id originál → kopie jsou k dispozici, zábradlí je používají).
Návrh: `wallId: map.get(s.wallId) ?? null`.

**07-3 | transform/movers-build.ts:16–23 | D | nízký | podezření**
`mapOpenings` páruje otvory originální stěny s otvory kopie podle pořadí v seznamu (první s prvním…), ne podle
toho, který otvor z kterého vznikl. Kdyby kopie stěny některý otvor nepřevzala nebo je vytvořila v jiném pořadí,
kóty a výškové kóty kopírované s výběrem by se navázaly na jiný otvor. Dnes pořadí sedí.
Návrh: nechat `wall.copy` vracet mapu id otvorů originál → kopie a použít ji.

**07-4 | selection/box.ts:53–61 | B | nízký | jisté**
Výběr rámečkem v jádru vrací 7 druhů (stěny, kóty, otvory, desky, otvory v deskách, místnosti, trámy), kdežto
přesun a kopie umějí 14 druhů. Střechy, schodiště, zábradlí, elektro, 2D kresbu a řezy si musí doplnit rozhraní
samo. Další ručně vedený seznam druhů (stejný vzorec jako 04-3). Návrh: `boxSelect` vracet `SelectionIds`
se stejnými klíči jako `SELECTION_KEYS` a každý druh ať dodá funkci „obrys pro výběr“ do registru.

**07-5 | selection/box.ts:13–17 | A | nízký | podezření**
`boundsOf` volá `Math.min(...xs)` nad polem všech bodů. Rozbalení pole do parametrů má v prohlížeči strop
(řádově 100 000 hodnot), nad ním funkce spadne. Volá ji přiblížení na celý výkres (`interaction/keyboard.ts:33–41`)
se všemi body obrysů stěn podlaží. U běžného domu nehrozí, u velkého modelu ano.
Návrh: spočítat meze jedním průchodem smyčkou.

**07-6 | transform/*.test.ts | D | nízký | podezření**
Testy přesunu a kopie kryjí stěny, trámy, kóty, desky a otvory ve stěnách; schodiště má vlastní test
(`stair/transform.test.ts`). Pro kopii otvoru v desce, elektro prvku, místnosti, 2D kresby a výškové kóty
půdorysu jsem test přes `selection.copy / transform` nenašel – chyba 07-1 by jím byla zachycena.
Návrh: jeden tabulkový test, který pro každý klíč `SELECTION_KEYS` provede přesun, kopii a otočení.

## Bez nálezů

`transform/types.ts`, `registry.ts`, `shape-registry.ts`, `similar.ts`, `section-vector.ts`,
`movers-beam.ts` (kopie trámu přepojí zakončení a odebere odkaz na generátor, přesun generovaný trám zamkne),
`movers-railing.ts`, `movers-annot.ts`, `movers-draft.ts` (zamčená kresba se odmítne), `shapers-build.ts`
(kopie desky odebere vazbu obrysu), `selection/pick.ts`, `pick-opening.ts`, `find.ts`, `element-info.ts`,
`element-info-more.ts`. Oblouk stěny se při zrcadlení správně obrací (`mapPath` mění znaménko vyboulení).
