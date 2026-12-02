# 54 – Sandbox: kreslení na plátno

Rozsah: `apps/sandbox/src/render/` – 20 souborů (z toho 6 testů); k tomu místa, odkud se kreslení volá
(`canvas/DrawingCanvas.tsx`, `ui/section/SectionCanvas.tsx`). Cesty jsou od `apps/sandbox/src/`.

Jak jsem část četl: `renderer.ts`, `primitives.ts`, `screen-layers.ts` a začátek `hatch-paint.ts` řádek po
řádku; `overlay.ts`, `overlay-dims.ts`, `roof-labels.ts` a pomůcky čar, písma a podkladu na stavbu. Čas kresby
jsem změřil dočasným testem v Node na ukázkovém domě (126 prvků); v prohlížeči se čísla mohou lišit, řád ne.

Obecně: kreslení drží základ 22 a 32 – plátno dostává jen seznam primitiv z jádra (čára, výplň, šrafa, text)
s číslem pera, tloušťku počítá jedna funkce z tabulky per a měřítka, tmavý podklad barvy jen přemapuje pro
zobrazení. Vrstvy se kreslí v pevném pořadí (výplně, šrafy, čáry a texty). Šrafování má pojistku na počet
čar. Pomůcky čar, šraf a písma mají testy.

## Nálezy

**54-1 | render/renderer.ts:27 a 110–118, render/screen-layers.ts:42, canvas/DrawingCanvas.tsx:55, ui/section/SectionCanvas.tsx:131 a 200 | C | vysoký | jisté**
Kresba se při každém překreslení počítá celá znovu z modelu a překreslení spouští každá změna sezení – tedy
i každý pohyb myši, posun a přiblížení výkresu, i když se model nezměnil. Platí to pro všechna otevřená okna
najednou: každé plátno (i neaktivní a každé okno řezu) je přihlášené ke stejnému oznámení. Změřeno na ukázkovém
domě: půdorys 1.NP 24 ms na jedno sestavení kresby (opakovaně, se zahřátými mezipaměťmi jádra), řez domem
asi 155 ms; se zapnutým trasováním se navíc sestavuje kresba druhého podlaží. Už na malém domě je to víc než
jeden snímek obrazovky (16 ms) a s otevřeným řezem vedle půdorysu jde o zlomky sekundy na každý pohyb myši;
u projektu desetkrát většího bude aplikace při práci s myší viditelně trhat.
Návrh: hotovou kresbu (seznam primitiv) držet v mezipaměti podle trojice model × pohled × volby okna a při
pohybu myši, posunu a přiblížení jen znovu vykreslit primitiva na plátno; neaktivní okna a řezy překreslovat
jen při změně modelu nebo svého pohledu. Náhled při tažení (jiný objekt modelu) zůstane dražší – řeší 51-1.

**54-2 | render/renderer.ts:91–95, interaction/hits.ts:98–106 | C | nízký | jisté**
V nástroji Výběr se při každém překreslení spočítá rozložení všech trvalých kót podlaží jen proto, aby se
nakreslil zámeček u vybraných kót (a kót, které právě brání změně). Rozložení týchž kót se přitom počítá už
v kresbě pohledu.
Návrh: rozložení počítat jen pro vybrané a blikající kóty.

**54-3 | render/renderer.ts:33–36 | B | nízký | jisté**
Plátno poznává 2D kresbu a šrafy podle českého textu role primitiva (`'kresba 2D'`, `'šrafa'`). Stejný
vzorec jako 36-1: přejmenování role v jádře potichu rozbije zvýraznění výběru.
Návrh: výčet rolí exportovaný z jádra (konstanty), ne texty.

## Bez nálezů

`primitives.ts`, `screen-layers.ts` (kromě 54-1), `overlay.ts`, `overlay-dims.ts`, `roof-labels.ts`,
`frame-locks.ts`, `grid.ts`, `hatch.ts`, `hatch-paint.ts`, `line-dash.ts`, `line-width.ts`, `paper.ts`,
`drawing-font.ts` a testy. Dřívější poznámka 34-3 (trasování kreslí cizí pohled se změněným měřítkem): tady
ověřeno – trasování volá `drawView` s nezměněným pohledem z modelu a měřítko přepisuje až na hotové kresbě,
takže mezipaměť viditelných stěn dostane správný klíč.
