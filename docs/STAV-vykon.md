# Stav – výkon a překreslování (opravy z revize, bod 3 z TOP 5)

Zdroj: `docs/revize/99-souhrn.md` (TOP 5, bod 3 „Překreslování“), nálezy 54-1, 61-2, 45-2. Bod 3 je rozdělen
na dvě kola: **3a** (hotovo 2026-12-03, tento soubor) a **3b** (zbývá, viz konec).

## Kolo 3a – mezipaměť hotové kresby půdorysu a řezu (2026-12-03)

**Co bylo špatně:** každá změna sezení (pohyb myši, posun, zoom) překreslila všechna otevřená okna a každé
okno si kresbu spočítalo celou znovu z modelu, i když se model nezměnil.

**Co je teď:** hotová kresba (seznam primitiv) se drží v mezipaměti jádra `packages/core/src/draw-cache/`
(třída `DrawingCache`). Z modelu se kresba počítá jen poprvé pro daný model, pohled a volby okna; pohyb myši,
posun a zoom ji jen vykreslí na plátno. Překryv (kurzor, přichytávání, tracker, úchyty, výběr) se kreslí
zvlášť nad ní jako dřív. Sandbox si kresbu bere jen přes `apps/sandbox/src/render/drawings.ts`
(`viewDrawing`, `sectionDrawing`); jádro plátno nezná.

### Co je klíčem mezipaměti

- **Model – identita objektu.** Model je neměnný a každý příkaz vrací nový objekt, takže stejný objekt =
  stejná data. V modelu jsou i všechna nastavení pohledu: podlaží, měřítko, styl, podrobnost, rovina řezu,
  filtr fází, stavy vrstev a skupin anotací, skryté prvky; dále styly, pravidla grafiky a tabulka per.
  Změna čehokoli z toho je příkaz → nový model → nová kresba.
- **Půdorys:** pohled (`viewId`) + volby okna, které v modelu nejsou: průchozí materiál (`mergeMaterials`)
  a konstrukční zobrazení (`structure`). Funkce `viewDrawingKey`.
- **Řez / pohled:** jen řez (`sectionId`); měřítko, styl, směr i hloubka jsou data řezu v modelu.
  Funkce `sectionDrawingKey`.
- **Trasování** je kresba jiného pohledu (vlastní položka); intenzita a pořadí se uplatní až při vykreslení.
- **Do klíče nevstupuje** (uplatní se až při vykreslení): posun a zoom výřezu, podklad, vlasové čáry, izolace
  popisů, odhalení skrytých, režim úprav skupiny, výběr, kurzor.

### Omezení velikosti

- Nejvýš 12 kreseb skutečného modelu (`DRAWING_CACHE_LIMIT`); při zaplnění vypadne nejdéle nepoužitá.
  Stačí na okna × trasování × několik posledních kroků, takže Zpět / Znovu vrací hotovou kresbu.
- Náhled rozdělaného nástroje (zkušební model, při tažení každým pohybem jiný) má vlastní přihrádku 4 kreseb
  (`PREVIEW_CACHE_LIMIT`) – kresbu skutečného modelu nikdy nevytlačí a po ukončení nástroje je kresba
  skutečného modelu hned zpět bez počítání.

### Změřeno na ukázkovém domě (`?ukazka=dum`, tento počítač, Node, plátno bez prohlížeče)

| Měření                                                        | Před          | Po           |
| ------------------------------------------------------------- | ------------- | ------------ |
| Sestavení půdorysu při 100 pohybech myši                      | 100           | 0            |
| Sestavení řezu při 100 pohybech myši (v kterémkoli okně)      | 100           | 0            |
| Půdorys s trasováním: 100 pohybů + 20 posunů + 20× zoom       | 280           | 0            |
| Čas 100 pohybů myši, otevřený půdorys a řez                   | 11,1 s        | asi 4,2 s    |
| 100× kresba půdorysu a řezu pro překreslení                   | asi 7,8 s     | pod 1 ms     |
| Jedno sestavení: půdorys / řez                                | 21 ms / 57 ms | beze změny   |

Po změně modelu se kresba sestaví jednou na okno (půdorys 21 ms, řez 57 ms) – to zůstává.
Zbylých asi 42 ms na jeden pohyb myši už není sestavení kresby: předzvýraznění prvku pod kurzorem v nástroji
Výběr 18 ms, trvalé kóty pro zámky 10 ms (nález 54-2), ostatní překryv asi 9 ms, vykreslení okna řezu 5 ms.

### Testy

- `packages/core/src/draw-cache/cache.test.ts`, `cache-section.test.ts` – správnost: příkaz, Zpět / Znovu,
  jiný pohled / podlaží / měřítko / styl / podrobnost / skupina anotací, volby okna, dvě okna, omezení
  velikosti, náhledy, chyba při sestavení.
- `apps/sandbox/src/render/drawings.test.ts` – totéž na úrovni oken (skutečné překreslování, plátno bez
  prohlížeče z `apps/sandbox/src/testing/`), náhled nástroje v půdorysu i v řezu.
- `apps/sandbox/src/render/redraw-perf.test.ts` – hlídaný test výkonu: počet sestavení při pohybu myši,
  posunu a zoomu = 0; čas jen s velkou rezervou (100× hotová kresba do 200 ms).
- `apps/sandbox/e2e/prekreslovani.spec.ts` – v prohlížeči: po tažení uzlu stěny myší, Zpět a Znovu jsou
  na plátně správné pixely; řez ve druhém okně se po změně modelu a po Zpět překreslí.
- Zkouška testů: se schválně rozbitým klíčem (bez identity modelu) spadne 15 z 21 testů.

## Rozhodl Code (k potvrzení)

1. Jedna mezipaměť na sezení, společná pro všechna okna; sezení → mezipaměť drží sandbox mimo `session.ts`
   (ten je na 250 řádcích).
2. Omezený počet položek (12 + 4) místo slabých odkazů: chování je přesně testovatelné a Zpět / Znovu má
   kresbu posledních kroků hotovou.
3. Zkušební model nástroje se pozná tak, že to není model sezení. Stejný zkušební model při dalším
   překreslení se znovu nepočítá; nový zkušební model (každý pohyb při tažení) ano – to je část 3b.
4. Počty primitiv pro prohlížečové testy se v okně řezu zapisují jen u nové kresby (část návrhu 61-2);
   převod souřadnic se zapisuje dál při každém vykreslení, testy ho potřebují po zoomu.
5. Test výkonu hlídá počty sestavení. Časový limit na celý pohyb myši jsem nedal – zbytek času je mimo 3a
   a na pomalejším CI by test jen plašil.
6. Vykreslení řezu je přesunuto ze `SectionCanvas.tsx` do `section-paint.ts` (čisté rozdělení kvůli testu).
7. Scéna do `samples/scenes.ts` ani odstavec nápovědy nevznikly: změna se netýká modelu ani ovládání.

## Známá omezení

- Náhled rozdělaného nástroje (tažení úchopu, přesun, kopie): každý pohyb myši vyrobí nový model a jeho
  kresba se počítá znovu (půdorys 21 ms, řez 57 ms). Řeší 3b (51-1).
- Okna se dál vykreslují při každé změně sezení, jen už z hotové kresby. Přeskočit vykreslení okna, kterého
  se změna netýká, patří k 58-1 (3b).
- `Gallery.tsx` a `JoinPreviewView.tsx` volají `drawView` / `drawSection` přímo (nepřekreslují se při pohybu
  myši, mezipaměť nepotřebují).

## Zbývá pro 3b

- **58-1** překreslování celého rozhraní při každé změně sezení (i vykreslení neaktivních oken).
- **51-1** (a 01-7) náhled nástroje = celý příkaz při každém pohybu myši; společná mezipaměť náhledů.
- **52-4, 53-2** výběr a předzvýraznění při pohybu myši (dnes 18 ms na pohyb v ukázkovém domě).
- **54-2** trvalé kóty pro zámky se počítají při každém vykreslení (10 ms) – malý nález vedle 54-1.
- **64-1, 65-1, 65-2** výkaz a drobné panely.
- Přebarvení kresby trasování se počítá při každém vykreslení (levné, jen přemapování barev).
