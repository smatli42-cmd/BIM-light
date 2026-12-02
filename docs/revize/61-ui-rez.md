# 61 – Sandbox: okno řezu a pohledu

Rozsah: `apps/sandbox/src/ui/section/` – 19 souborů (2 700 řádků). Cesty jsou od této složky.

Jak jsem část četl: plátno řezu (`SectionCanvas.tsx`), rozdělování událostí (`section-input.ts`) a zkratky
(`section-tool-key.ts`) řádek po řádku; výběr, úchopy, kóty, popisy skladby, trám v řezu, přesun / kopie
a 2D kresbu v řezu na volané příkazy a náhledy.

Obecně: i v řezu platí „jedna akce = jeden příkaz registru“ (tažení úchopu je jeden krok Zpět) a kresba se
bere z jádra (`drawSection`) přes stejné vykreslení primitiv jako půdorys. Úrovně, ke kterým se chytá výšková
kóta, mají mezipaměť podle modelu.

## Nálezy

**61-1 | section-input.ts:91–119 (`down`), :197–222 (`key`), section-select.ts, section-grips.ts, section-transform.ts, section-draft.ts, section-tool-key.ts | B | střední | jisté**
Okno řezu má vlastní, druhou obsluhu myši a kláves vedle společné služby půdorysu (nástroj + režim +
tracker, základ 20): vlastní výběr a Tab, úchopy, přesun / kopii / pole, 2D kresbu, přichycení, Ctrl+A,
Del, Esc i Ctrl+Z. O tom, co klik udělá, rozhoduje řada asi dvaceti podmínek za sebou podle pořadí
(`down`) a podobná řada u kláves. Každé pravidlo interakce se tak musí napsat a opravovat dvakrát (50-2
– Zpět během rozdělané operace, 60-2 – Zpět na šesti místech, 52-1 – výběr po druzích) a pořadí podmínek je
křehké: nový nástroj v řezu znamená najít správné místo v obou řadách.
Návrh: řez napojit na stejné rozhraní nástrojů a režimů jako půdorys; rozdíl (souřadnice v rovině řezu,
jiné přichycení) schovat do „prostoru“, který nástroj dostane. Postupně – začít výběrem a přesunem.

**61-2 | SectionCanvas.tsx:125–165 (`painter`), :200 | C | vysoký | jisté**
Součást 54-1: plátno řezu je přihlášené k oznámení každé změny sezení a při každém překreslení volá
`drawSection` bez mezipaměti (31-1). Na ukázkovém domě asi 155 ms na jedno sestavení řezu – tedy při každém
pohybu myši v kterémkoli okně, dokud je okno řezu otevřené. Při každém překreslení se navíc do plátna zapisují
údaje pro prohlížečové testy (počty primitiv, převod souřadnic jako text JSON).
Návrh: viz 54-1 – kresbu řezu držet podle dvojice model × řez; testovací údaje zapisovat jen v testovacím
režimu.

**61-3 | ui/section/ (celá složka) | D | střední | jisté**
2 700 řádků stavové logiky (pořadí zpracování kliku, tažení úchopů, řetěz kót, kreslení trámu dvěma body)
nemá žádný jednotkový test, jen testy v prohlížeči. Totéž co 51-2.
Návrh: třídy `Section*` nemají závislost na DOM kromě plátna v `SectionCanvas` – testovat je ve Vitestu
s falešným sezením.

## Bez nálezů

`SectionWindowView.tsx`, `beam-grips.ts`, `section-beam.ts`, `section-beam-methods.ts`, `section-card.ts`,
`section-dim-input.ts`, `section-draft.ts`, `section-grips.ts`, `section-level-actions.ts`,
`section-level-hit.ts`, `section-level-preview.ts`, `section-select.ts`, `section-storey-level.ts`,
`section-tag-input.ts`, `section-transform.ts`, `snap-mark.ts` (vše kromě 61-1 a 61-3).
