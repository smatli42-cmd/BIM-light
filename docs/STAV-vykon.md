# Stav – výkon a překreslování (opravy z revize, bod 3 z TOP 5)

Zdroj: `docs/revize/99-souhrn.md` (TOP 5, bod 3 „Překreslování“). Bod 3 je rozdělen na dvě kola, obě hotová
2026-12-03: **3a** mezipaměť hotové kresby (nálezy 54-1, 61-2, 45-2) a **3b** zbytek překreslování (58-1, 64-1,
51-1, 52-4, 53-2, 65-1, 65-2, 54-2 a 52-3). K vyzkoušení: `?ukazka=dum`.

## První kresba řezu, fasády a povrchy místností (RP3112-1, 2027-01-02)

Medián ms, obě verze počítané zároveň na stejném počítači; před = `7078c37ef`. Velký model = 12 bytů, 100 místností.

| Co | Dům před → po | Podkroví před → po | Velký model před → po |
| --- | --- | --- | --- |
| První řez po otevření | 344 → 312 | 575 → 462 | 444 → 375 |
| Další řezy | 1 217 → 990 (7) | 760 → 584 (1) | 744 → 662 (1) |
| První fasáda | 444 → 423 | 748 → 635 | 719 → 599 |
| Další fasády (3) | 1 007 → 857 | 1 316 → 1 062 | 1 327 → 1 183 |
| Povrchy místností od nuly | 85 → 75 | 68 → 58 | 164 → 144 |
| Povrchy po posunu stěny | 20 → 19 | 18 → 16 | 79 → 66 |
| Řez / fasáda po posunu stěny | 91 → 85 / 117 → 114 | 179 → 177 / 295 → 281 | 68 → 68 / 191 → 192 |

Úplně první kresba po spuštění programu (studený start): 991 → 963, 1 568 → 1 395, 1 707 → 1 581 ms.

O kolik by byl některý měřený případ pomalejší bez dané úpravy:

- **Průniky ploch (32 %):** do knihovny jdou jen plochy, které se obdélníkem dotknou (`section/ring-box.ts`) a neleží celé
  v jiné (`section/inner-rings.ts`); viditelná část stěny se počítá, jen když je líc k divákovi.
- **Obdélníky (16 %):** průnik dvou obdélníků se spočítá přímo, na bit stejně jako knihovnou (`covering/rect-clip.ts`).
- **Stěny nad podlahou (15 %):** hledají se jednou pro místnost, ne pro každý líc (`room/hanging.ts`).
- **Skříně (11 %):** tělesa jednou pro všechny řezy a pohledy (`sharedBuild` v `solids-3d/scene-track.ts`).

Zkoušené a vrácené (pod 10 %): smyčky v zakrývání hran (6–9 %), obal dílce (2–7 %). Otisk všech ukázek i velkého modelu,
i po posunu a smazání stěny: 28 021 položek, 0 rozdílů; text IFC všech 339 modelů stejný.

**Povrchy držené po místnostech – návrh, neuděláno.** Se vstupy zapsanými automaticky (`solids-3d/scene-track.ts`) vyšly
povrchy od nuly o 74–151 % pomaleji a po posunu stěny 4× pomaleji: místnost čte přes stěny a střechy skoro celý dům.
Muselo by se ručně vypsat, na čem místnost závisí (obrys, její stěny s výškou a otvory, střecha a podhled nad ní).
Odhad: po posunu stěny ve velkém modelu asi polovina z 66 ms, v domě jen jednotky ms. Dokud to při práci nevadí, nevyplatí se.

## Dávka kót přes AI (2027-01-02)

**Nález:** ve vydání 7 se při vkládání kót přes AI do řezu velkého měřítka stránka odpojila a program spadl. Samotný pád
se na ukázkách napodobit nepodařilo. Změřené je dlouhé zablokování stránky po každé kótě, ze tří zbytečných výpočtů:

- **Šrafa v řezu velkého měřítka** se kreslila celá, i mimo obrazovku. Jedna stěna v 1 : 5 má desítky tisíc značek
  a uzavření značky (`closePath`) prochází v Chromiu celou dosavadní cestu. Nově se kreslí jen to, co je vidět, a cesta se
  po 400 značkách dělí (`hatch/paint.ts`).
- **Kolize nábytku celého domu** se počítaly dvakrát po každém zápisu AI. Kóta je nemění, takže se berou z mezipaměti
  (`ai-session/diff.ts`).
- **Výšky nábytku** se pro každou existující kótu počítaly znovu při každém překreslení (`level-dim/furniture-level.ts`).

Jeden krok dávky přes skutečný most v Chromiu (tento počítač):

| Ukázka, otevřený řez | před | po |
| --- | --- | --- |
| `dum`, 60 kót | 27–42 ms | 9–36 ms |
| `dum` 1 : 5, přiblížený, 30 kót | 370–398 ms | 10–24 ms |
| `dum` 1 : 2, přiblížený, 15 kót | 800–818 ms | 12–21 ms |
| `calouneny-panel` | 360 → 800 ms, roste (30 kót) | 6–21 ms (60 kót), první 193 ms |

Paměť: `dum` po 60 kótách 74 → 78 MB (před opravou 77 → 88 MB). Ani 40 kol obrázků řezů a přepínání 3D paměť trvale
nezvedlo.

**Kresba:** otisky ukázek stejné. Šrafa stará a nová se v Chromiu liší nejvýš o jeden stupeň vyhlazení hrany, jen
čárkovaná šrafa s víc než asi milionem čárek se dřív nakreslila plná (mez Chromia) a teď je čárkovaná, jak má být.

**Testy:** `ai-session/dims-batch.test.ts`, `ai-session/findings-memo.test.ts`, `level-dim/furniture-level.test.ts`,
`hatch/visible.test.ts`, e2e `most-davka-kot.spec.ts`. Zápis bez včasné odpovědi: `STAV-ai.md`.

## Zakrývání hran v řezu a pohledu (2027-01-02)

**Nález:** ve víceplošné střeše bere přes polovinu času řezu a pohledu otázka „co je před touto hranou“ (`section/occlude.ts`).
Hloubka téhož bodu se počítala znovu pro každou plochu a stěna pod střechou se při každém dotazu celá převáděla do výkresu.

**Oprava:** hloubka kresleného prvku jednou na bod (`section/last-point.ts`), obrys stěny převedený jednou, obdélník plochy
se zkouší první. Kresba všech ukázek (3 971 otisků, i po odebrání stěny) je stejná. Všechny pohledy, řezy a půdorysy ukázky
`vikyr` 390 → 280 ms, `dum-podkrovi` 2 540 → 2 045 ms.

**Zakryté prvky v pohledu na fasádu:** co jedna plná stěna celé zakryje (nábytek, schodiště, stropy, značky, barvy
obkladů), se v pohledu nezakrývá ani nešrafuje (`section/covered.ts`). Okno, dveře ani otvor nezakrývají nic; počítá se dál
i prvek, v jehož obrysu běží čára něčeho před fasádou (přesah střechy, zábradlí, střešní okno). Bez téhle podmínky by se
ušetřilo asi 28 % místo 16 %, ale zmizela by jedna čára nakreslená dvakrát přes sebe. Venkovní pohledy `dum-podkrovi`
dohromady asi 1 350 → 1 130 ms; 40 192 otisků (i bez stěny, s přidaným a posunutým oknem, se skrytými kategoriemi) stejných.
Řezů se to netýká.

## Pomalé testy v CI (2026-12-28)

**Hotovo:** tři soubory, které kreslí všechny ukázky (dohromady 55 % času jádra), jsou rozdělené po ukázkách do dílů:
`tools/golden-drawings-<k>` (6), `samples/samples-draw-<k>` (4), `samples/roof-3d-sample-<k>` (2). Díl k bere každou
n-tou ukázku (`testing/sample-part.ts`), úplnost hlídá `tools/sample-parts.test.mjs`. Vitest jeden soubor na víc
procesů nedělí – proto dělení na soubory. Kdyby některý díl narostl, zvedni počet dílů a přidej soubor.

**Testy v prohlížeči** se nedělily: s `fullyParallel` rozdává Playwright díly i procesy po jednotlivých testech, takže
`ukazky-vsechna-okna.spec.ts` (255 s) se už rozděluje sám a víc souborů by nic nezměnilo.

**Krok „Prohlížeč pro e2e“ 12 min (běh ef5bbbfc9):** Chromium v mezipaměti je (`playwright-Linux-<verze>`, 293 MB, z
`main`), obvykle krok trvá 9–28 s. Zdržela se nejspíš instalace systémových balíků (`--with-deps`, server balíků
Ubuntu); záznam běhu jde číst jen po přihlášení, takže to není ověřené. Vypnout `--with-deps` by ubralo písma, na
kterých může záviset kresba v testech; nechává se.

### Návrh: méně opakovaných běhů při předbíhání větví (neprovedeno)

**Příčina:** když se `main` posune, zelená větev `auto/…` se přestaví a testuje celá znovu. Navíc jeden běh má 11
úloh a účet zdarma pouští nejvýš 20 najednou – při třech a více větvích úlohy čekají ve frontě (naměřeno až 7 min).

1. **Doporučeno – společný vlak (nejbezpečnější).** Jedna úloha vezme všechny čekající větve `auto/…`, poskládá je
   na `main` za sebe, pustí CI jednou a `main` posune na přesně otestovaný commit. Spadne-li, větve se pustí
   jednotlivě jako dnes. Testuje se stejně jako teď, jen méně krát. Cena: nový workflow a jeho testy.
2. **Hned a bez změny CI:** koordinátor spojí hotové drobnosti do jedné větve a pushne je najednou.
3. **Nedoporučeno – nepřeskakovat testy po přestavění.** Ani „změnily se jen dokumenty“ není bezpečné: testy čtou
   `docs/` (nápověda, rozhodnutí).
4. Merge queue od GitHubu jde jen u repozitářů organizace, tady ne.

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

## Rozhodl Code v kole 3a (k potvrzení)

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

## Známá omezení kola 3a

- Náhled rozdělaného nástroje a vykreslování oken při každé změně sezení řešilo kolo 3b (níže).
- `Gallery.tsx` a `JoinPreviewView.tsx` volají `drawView` / `drawSection` přímo (nepřekreslují se při pohybu
  myši, mezipaměť nepotřebují).

## Kolo 3b – zbytek překreslování (2026-12-03)

**Co bylo špatně:** i s hotovou kresbou stál jeden pohyb myši asi 42 ms. Při každém pohybu se znovu sestavovala
geometrie všech stěn podlaží (4×), seznamy pro hledání prvku pod kurzorem, rozložení všech trvalých kót (kvůli
zámečku), překreslilo se neaktivní okno i okno řezu a všech 19 částí rozhraní; náhled nástroje byl celý příkaz
při každém vykreslení.

**Co je teď:** pohyb myši bez změny modelu jen hledá bod v hotových datech a kreslí aktivní plátno.

| Bod | Nález | Co se změnilo | Kde |
| --- | ----- | ------------- | --- |
| 2 | 52-3 | Geometrie stěn podlaží, seznam vybratelných stěn a místnosti pro zásah (obrysy, rámečky razítek) jednou pro model a pohled | `packages/core/src/memo/model-memo.ts`, `wall/geometry.ts`, `selection/pick.ts`, `room/pick.ts` |
| 3 | 54-2 | Rozložení trvalých kót pohledu jednou pro model a pohled; na obrazovku se převádí jen vybrané a blikající kóty | `core/src/view/dimension-layouts.ts`, `sandbox/src/interaction/hits.ts`, `render/renderer.ts` |
| 4 | 58-1, 64-1 | Oznámení změn dvojího druhu: „stav“ a „kurzor“; panely, neaktivní okno a řez se při „kurzoru“ nepřekreslí | `sandbox/src/session/notify.ts`, `interaction/cursor-only.ts`, `render/window-paint.ts`, `ui/use-session.ts` |
| 5 | 51-1, 52-4, 53-2 | Náhled se pamatuje v editoru: stejný příkaz a parametry nad stejným modelem = tentýž zkušební model | `core/src/commands/editor.ts` (`preview`) |
| 6 | 65-1, 65-2 | Tabulka výkazu jednou pro model a výkaz; kontrola výchozího nastavení schodiště podle zkušebního modelu | `core/src/schedule/table.ts`, `sandbox/src/ui/stair/tool-checks.ts` |

### Co je klíčem každé mezipaměti

Všechny stojí na tomtéž jako mezipaměť kresby: model je neměnný, příkaz vrací nový objekt, takže identita
modelu + klíč = stejný výsledek. Společná pomůcka `modelMemo` / `viewMemo` / `ModelLru` (`core/src/memo/`).

- **Geometrie stěn podlaží** (`allWallGeometry`): model + podlaží + rovina řezu. Nejvýš 12 výsledků.
- **Vybratelné stěny** a **místnosti pro zásah**: model + pohled (id; pohled je data modelu – vrstvy, zámky,
  měřítko, styl razítka). Upravená kopie pohledu, která v modelu není, se počítá vždy znovu. Nejvýš 12.
- **Rozložení trvalých kót** (`viewDimensionLayouts`): model + pohled; v mm modelu, výřez do něj nevstupuje.
- **Náhled příkazu** (`Editor.preview`): model + název příkazu + parametry (JSON) + varianta. Nejvýš 8
  (`PREVIEW_MEMO_LIMIT`); pamatuje se i „nejde“ (null). Neplatné parametry se nepočítají vůbec.
- **Tabulka výkazu** (`scheduleTable`): model + id výkazu (definice výkazu je v modelu). Nejvýš 12.
- **Kontrola schodiště**: zkušební model (slabý odkaz – zanikne s modelem).
- **Podpis neaktivního okna půdorysu** (kdy ho vykreslit): hotová kresba (objekt z mezipaměti = model, pohled,
  volby okna), výřez a velikost, podklad, vlasové čáry, tabulka per, měřítko, hustota pixelů. Vynuceně se
  kreslí po změně velikosti plátna a po načtení písma.

Žádná z mezipamětí neroste bez omezení: drží pevný počet posledních výsledků, nejdéle nepoužitý vypadne.

### Oznámení „stav“ × „kurzor“

- `Session.changed()` = „stav“ (jako dřív, překreslí všechno). `Session.changed('cursor')` posílá jen
  `Controller` při pohybu myši, posunu a zoomu aktivního okna.
- „Kurzor“ překreslí: aktivní plátno, překryv u kurzoru (tracker, karta prvku, palety – `useCursor`), nápovědu
  se souřadnicemi ve spodní liště a procento přiblížení. Nic jiného; hlídá to test (`useCursor` jen ve třech
  souborech).
- Pojistka: před pohybem myši v nástroji a po něm se porovná otisk stavu sezení (počet oznámení „stav“, model,
  výběr, všechna pole sezení kromě kurzoru). Když nástroj při pohybu změní cokoli z toho, oznámí se „stav“.
- Okno řezu se při každém „stavu“ kreslí celé (do jeho vykreslení vstupuje výběr, nástroj, vlastní náhledy
  a úchopy – podpis by byl dlouhý a křehký); vlastní myš a kolečko si překresluje samo jako dřív.

### Změřeno na ukázkovém domě (`?ukazka=dum`, tento počítač, Node, plátno bez prohlížeče)

| Měření | Před 3b | Po 3b |
| ------ | ------- | ----- |
| Jeden pohyb myši, otevřený půdorys a řez | asi 42 ms (měřeno znovu 38 ms) | asi 1,2 ms |
| Jeden pohyb myši, dva půdorysy a řez | – | asi 1,2 ms |
| Hledání pod kurzorem v nástroji Výběr (`tool.move`) | 15–18 ms | 0,7 ms |
| Vykreslení aktivního půdorysu | 18–21 ms | 0,7 ms |
| Sestavení geometrie stěn podlaží za 20 pohybů | 80 | 0 |
| Seznamy pro zásah za 20 pohybů (stěny / místnosti) | 40 / 80 | 0 / 0 |
| Rozložení kót za 30 překreslení (pohyb, posun, zoom) | 540 | 0 |
| Volání plátna neaktivního okna a řezu za 20 pohybů | 66 960 | 0 |
| Oznámení panelům za 20 pohybů | 20 | 0 |
| Zkušební běh příkazu: 5 překreslení + 5 pohybů ve stejném bodě | 10 | 0 |
| Překreslení při stojící myši s náhledem Přesunu | příkaz + kresba | 0,5 ms |
| Náhled při tažení, nový bod (jiné parametry) | beze změny | asi 80 ms (příkaz 33 + kresba 45) |

### Testy 3b

- Hlídaný test výkonu: `apps/sandbox/src/render/mouse-work.test.ts` (počítadla jádra `workCounts`, volání
  plátna, oznámení) – čtyři testy, v historii nejdřív `it.fails`, přepnuty v commitech s opravou.
- Správnost v jádře: `memo/model-memo.test.ts`, `selection/pick-memo.test.ts`,
  `view/dimension-layouts.test.ts`, `commands/preview-memo.test.ts`, `schedule/table.test.ts`.
- Správnost na úrovni oken: `interaction/hits-dims.test.ts`, `interaction/cursor-only.test.ts`,
  `render/window-paint.test.ts`, `render/preview-memo.test.ts`, `ui/stair/tool-checks.test.ts`.
- V prohlížeči: `apps/sandbox/e2e/prekreslovani-kurzor.spec.ts` (tracker a náhled při tažení, panely po puštění,
  zámek kóty po změně modelu myší, druhé okno po změně a po Zpět / Znovu).
- Zkouška testů schválnou chybou (112 testů 3b): mezipaměť bez identity modelu – 13 spadlo; bez klíče – 15;
  pohyb myši vždy jen „kurzor“ – 1; podpis neaktivního okna bez kresby – 3; okno řezu nereaguje na „stav“ – 5.

## Rozhodl Code v kole 3b (k potvrzení)

1. Zadání uvádělo u bodu 2 nálezy 52-4 a 53-2; ty jsou ale o náhledu (stejné jako 51-1). Hledání pod
   kurzorem je nález 52-3 – opravena jeho příčina (opakované sestavování geometrie), 52-4 a 53-2 řeší bod 5.
2. Návrh 52-3 „zvýraznění vzít z prvního kandidáta Tabu“ jsem neudělal: pořadí zvýraznění a pořadí Tabu se
   dnes liší (2D čára, razítko) a sjednocení by změnilo chování. Dvojí hledání teď stojí 0,7 ms.
3. Mezipaměti jsou seznam posledních výsledků s pevným limitem (ne slabé odkazy jako starší mezipaměti jádra):
   velikost je přesně testovatelná a historie Zpět (200 kroků) v nich nedrží geometrii každého kroku.
4. Náhled se pamatuje přímo v `Editor.preview` – všech 62 míst, která náhled volají, se nemuselo měnit.
   Schodiště, Zábradlí a Vikýř ztratily vlastní mezipaměť podle parametrů (po Zpět ukazovala starý model).
5. Posun a zoom aktivního okna jsou oznámení „kurzor“ (týkají se jen jeho plátna a překryvu).
6. Výchozí je „stav“: co neprošlo `Controller.move` / `wheel`, překreslí všechno. Odjetí myši z plátna také.
7. Šířka souřadnic a procenta přiblížení se mění bez přepočtu přetečení spodní lišty (ten běží jen při „stavu“
   a změně šířky okna); dřív běžel s měřením rozvržení při každém pohybu myši.
8. Kontrola schodiště je přesunuta ze `StairInfo.tsx` do `tool-checks.ts` (čisté rozdělení kvůli testu).
9. Scéna do `samples/scenes.ts` ani odstavec nápovědy nevznikly: změna se netýká modelu ani ovládání.

## Známá omezení a co zbývá

- **Náhled při tažení do nového bodu** počítá zkušební příkaz a kresbu nového modelu; příkaz zrychlilo kolo
  jádra 2026-12-22 (níže), kresba půdorysu nového modelu zůstává.
- Okno řezu se kreslí při každém oznámení „stav“ (klik, klávesa), i když se ho změna netýká (asi 5 ms).
- Hledání pod kurzorem stále prochází všechny stěny podlaží bod po bodu (0,7 ms v ukázkovém domě); u velkých
  projektů by pomohl prostorový index.
- 52-3: dvojí hledání pod kurzorem (kandidáti Tabu + zvýraznění) zůstává, viz Rozhodl Code 2.
- `Store` v `draw-cache/cache.ts` a `ModelLru` v `memo/` dělají totéž – dá se sjednotit.
- `Gallery.tsx` a `JoinPreviewView.tsx` volají `drawView` / `drawSection` přímo (při pohybu myši se nepřekreslují).
- Přebarvení kresby trasování se počítá při každém vykreslení aktivního okna (levné).

## Kolo jádra – nálezy kategorie C (2026-12-22)

Bez změny chování a kresby. Ověřeno otiskem všech ukázek před a po (model, půdorysy, řezy, místnosti, náhled,
příkaz, Zpět / Znovu; 7 431 otisků): kresby totožné, u krovu a vikýře se liší jen pořadí klíčů uvnitř prvku.

Velký model: 4 podlaží, 348 prvků (344 stěn), 192 místností; čas původní → nové verze, měřeno po sobě na
vytíženém počítači (rozhoduje poměr, ne milisekundy).

| Měření | Před | Po |
| ------ | ---- | -- |
| Kresba řezu, velký model | 24 276 ms | 866 ms |
| Kresba řezu, ukázkový dům | 1 642 ms | 502 ms |
| Náhled posunu stěny, ukázkový dům | 127 ms | 27 ms |
| Náhled posunu střechy s krovem a vikýřem | 79 ms | 46 ms |
| Náhled stěny ve skupině se 40 propojenými kopiemi | 2 835 ms | 585 ms |
| Přichycení u kurzoru (90 stěn podlaží) | 4,8 ms | 0,3 ms |
| Místnosti podlaží / `roomInfo` v cyklu | 252 / 617 ms | 15 / 15 ms |
| Samočinné napojení konce stěny | 17,9 ms | 0,5 ms |
| Řezy stěna × deska | 354 ms | 145 ms |

- **Mezipaměti:** geometrie a výška stěny (model + objekt stěny + rovina řezu), místnosti podlaží, řezy stěna ×
  deska a kresba řezu přes `modelMemo` (nejvýš 12, kresba řezu 6 posledních). Rejstřík napojení a seznam stěn
  slabým odkazem podle neměnného `relations` / `elements`.
- **Nepotvrzeno:** 19-1 (geometrie střechy už mezipaměť měla). 08-3 jen zčásti: prvek mimo skupiny instance
  nekopíruje (asi 1,4 ms na 41 skupin), drahý byl přenos změny člena do kopií.
- **Hlídače:** testy `*-work.test.ts` počítají výpočty (`memo/work-counts.ts`), ne čas.
- **Zbývá:** přenos do mnoha kopií skupiny je dál nejdelší náhled; řezy stěna × deska se po každé změně modelu
  počítají celé znovu.

## Kolo jádra 2 – mezipaměti podle částí modelu (2026-12-28)

Bez změny chování a kresby: otisk všech 311 ukázek před a po (model, půdorysy, řezy, výběr a přichytávání v řezu,
výšky a geometrie stěn, základy, 3D; po příkazu, Zpět a Znovu) má 25 616 položek a žádný rozdíl.

Model po příkazu je nový objekt, a tím se zahodily všechny mezipaměti, i když se změnila jen kóta. `sameParts`
(`memo/model-parts.ts`) najde dřívější model se stejnými částmi, které výpočet čte. Seznam nečtených částí hlídají
testy se záznamem čtení (`trackModel`); nová část modelu se porovnává sama.

Medián v ms (rozptyl asi ±10 %), původní a nové jádro střídavě v jednom procesu; velký model = 4 ukázkové domy, 468 prvků, 52 místností.

| Měření | Dům před | Dům po | Velký před | Velký po |
| ------ | -------- | ------ | ---------- | -------- |
| Po kótě: kresba půdorysu | 85 | 65 | 848 | 346 |
| Po kótě: výběr v řezu | 192 | 0 | 1 166 | 0 |
| Po kótě: přichytávání v řezu | 125 | 0 | 846 | 0 |
| Po kótě: kresba řezu | 522 | 469 | 2 475 | 2 383 |
| Po kótě: řez, výběr a přichytávání dohromady | 788 | 544 | 2 309 | 1 962 |
| Po kótě: výšky všech stěn | 17 | 0 | 478 | 0,5 |
| Náhled posunu stěny | 72 | 64 | 673 | 696 |
| 3D po posunu stěny | 529 | 539 | 2 097 | 2 099 |

Zkosené základy (`zaklady-zkosene`) po změně mimo stavbu: 22 → 0 ms; po změně stavby se počítají dál celé.

- **Opraveno:** 11-2, 32-1, 32-2, ZK-1. „Kóta“ zastupuje každou změnu mimo stavbu: popisku, 2D kresbu, měřítko
  pohledu; výšky stěn a základy platí i po změně nábytku a místnosti.
- **Změřeno, nemá smysl:** 12-2, 13-3, 14-1, 15-2, 21-2, 31-2, 35-3, R1204-8, R1208-3, V3-2 (čísla ve frontě).
- **Posun stěny, posun prvku ve 3D ani kresbu řezu žádný z nálezů nezdržoval.** Co je zdržuje: VJ-1,
  VJ-2, VJ-3 a V3-1 (opravené, další části).

### Posun stěny: desky u stěn (VJ-2, VJ-3; 2026-12-28)

| Náhled posunu stěny (medián ms) | Před | Po  |
| ------------------------------- | ---- | --- |
| Dům                             | 36   | 25  |
| Velký model (468 prvků)         | 364  | 244 |

- **VJ-2:** volná hrana desky dostane vazbu, jen když se jí dotkne změněná stěna. Zkoušejí se proto nejdřív jen
  změněné stěny; všechny (sousedé na téže čáře) až po dotyku (`slab/wall-contact.ts`). Test porovnává s úplným hledáním.
- **VJ-3:** deska podle místnosti bere jen obrys (`roomShape`, `roomFloorOutline`), ne výšky, podkroví a objem. Jediný
  rozdíl: místnost s vadnou výškou, třeba nečíslem (jen poškozený soubor), desku dál vede, dřív deska zůstala stát.
- Mezipaměť žádná nepřibyla. Kresba půdorysu a 3D po posunu stěny beze změny (281 → 298 a 261 → 258 ms, šum).

### Posun stěny: ořezy a zarážky trámů (VJ-1, V3-1; 2026-12-28)

| Medián ms                   | Dům před | Dům po | Velký model před | Velký model po |
| --------------------------- | -------- | ------ | ---------------- | -------------- |
| Náhled posunu stěny         | 26       | 15     | 242              | 70             |
| Půdorys po posunu stěny     | 40       | 31     | 276              | 104            |
| Řez po posunu stěny | 606 | 252 | 2 597 | 1 491 |
| 3D po posunu stěny (tělesa) | 254      | 156    | 1 329            | 945            |

- **VJ-1:** tvar trámu, o který se stěna zarazí, se drží podle objektu trámu (`wall-roof/beam-stops.ts`): závisí jen na
  trámu, jeho typu a podlaží. Trám s koncem seříznutým k jinému prvku se počítá pro každý model znovu. Trámy mimo
  obálku stěny se neořezávají.
- **V3-1:** místnosti se dál přepočítávají všechny, ale ořezy mnohoúhelníků se berou z paměti podle souřadnic
  (`covering/clip-memo.ts`), takže nezměněná místnost skoro nic nestojí. Výsledek závisí jen na vstupu operace, ne na
  modelu, proto nemůže zastarat. Paměť je společná všem ořezům přes `covering/polygon.ts` (stěny, střechy, řez) a drží
  nejvýš 2 × 1 000 000 čísel (400 000 velkému modelu nestačilo); nejdéle nepoužité vypadne. Vynechávat celé místnosti by chtělo znát jejich závislosti.
- Testy porovnávají výsledek po každé změně, Zpět a Znovu s výpočtem od začátku (`clip-memo.test.ts`,
  `beam-stop-memo.test.ts`). Otisk všech ukázek před a po: 25 694 položek, 0 rozdílů.

### Řez po kótě a po posunu stěny (3. kolo; 2026-12-28)

| Medián ms                    | Dům před | Dům po | Velký model před | Velký model po |
| ---------------------------- | -------- | ------ | ---------------- | -------------- |
| Řez po kótě                  | 88       | 4      | 438              | 3              |
| Řez po posunu stěny          | 113      | 78     | 661              | 331            |
| 3D po posunu stěny (tělesa)  | 184      | 108    | 753              | 325            |

Po úpravě 3D (níže) je řez po posunu stěny ještě o něco níž: dům 102 → 71, velký model 581 → 273.

Před = `main` `de681b309`, měřeno střídavě na jednom počítači; při zatíženém počítači jsou čísla 2–4× vyšší, poměr stejný.

- **Po kótě:** stavba řezu (`buildBody` v `section/draw.ts`) i obsah pro popisy skladby se drží, dokud se nezmění prvky,
  typy nebo nastavení kresby. Kóty, popisky a 2D kresba se skládají zvlášť. Co stavba nesmí číst, hlídá
  `section/body-work.test.ts` (našel čtení výkresu podhledů – ten je teď součást klíče).
- **Po posunu stěny:** nábytek a značky skříní po kusech (`section/furniture.ts`, stejný zápis vstupů jako ve 3D), ostění
  nezměněných otvorů se neřeže znovu (`reveal/section.ts`), neprotnutá stěna se vynechá, zakrývání se zkouší jen proti
  blízkým plochám.
- **Mezivýsledek jako vstup (`memo/read-value.ts`):** skříň pod střechou a schodiště četly všechny desky domu, takže je
  přepočítala každá posunutá stěna. Teď se porovná jen to, co z nich opravdu berou (líc střech, podlaha u schodiště).
  Pomohlo to i 3D.
- **Dům po posunu stěny je o třetinu níž, ne o polovinu.** Zbytek je rozdrobený: asi 25 ms jsou napojení stěn, uložení
  stropů a místnosti, které půdorys potřebuje stejně, a 16 ms plochy úprav (`covering/surfaces.ts`), které se počítají pro
  celou místnost, i když řez chce jen líce stěn. Místnost po místnosti by šly držet, až budou známé jejich závislosti.
- **K3-1:** neaktivní okno řezu se při oznámení „stav“ kreslí, jen když se změnilo něco, co do něj vstupuje
  (`ui/section/section-paint.ts`); aktivní vždy.
- Otisk všech ukázek před a po: 25 694 položek, 0 rozdílů.

### 3D po posunu stěny (3. kolo; 2026-12-28)

| Medián ms                      | Dům před | Dům po | Velký model před | Velký model po |
| ------------------------------ | -------- | ------ | ---------------- | -------------- |
| 3D po posunu stěny (celý obsah) | 156      | 72     | 719              | 227            |

Před = `main` `de681b309` (před 3. kolem); celý obsah = tělesa, povrchy místností, spáry a šrafy.

- S posunutou stěnou jdou i desky a ty četla každá skříň, schodiště, zábradlí i střecha celé. Teď čtou jen to, na čem
  závisí (`memo/read-value.ts`): líc střech, podlahu u schodiště, volnou hloubku pod zábradlím, stropy napojené na střechu
  a stěny pod její hranou. V domě se po posunu stěny znovu počítají už jen otvory posunutých stěn.
- Ověřeno jednorázově na všech 312 ukázkách: po odebrání jednoho prvku od každého druhu je scéna stejná jako od začátku.
  Natrvalo hlídá `solids-3d/scene-narrow.test.ts` a `view3d/scene-inputs.test.ts`.
- Povrchy místností se počítají pro všechny místnosti; zrychlené 2027-01-02, držení po místnostech viz RP3112-1 výše.

### Kratší kontroly na GitHubu (2. 1. 2027)

Náhled pouští jen dotčené testy jádra, vlak nekontroluje podruhé tentýž strom souborů (`postup-ci-prepinace.md` 10).

- **Náhled s malou změnou řezu:** 4,1 min; dřív 6,4 a 8,3 min (dva náhledy z téhož dne). Nejdelší část jádra 195 s místo
  471 s. Kratší už to výběrem testů nebude, statické kontroly samy trvají 3 min.
- **Zkouška na dřívějších pádech:** 12 spadlých testů jádra z 11 kontrol od 31. 12. do 2. 1., výběr by pustil všechny.

Rozhodl Code (k potvrzení):

- V jádru se za dotčený bere test, který změněný soubor používá přímo nebo přes jeden další soubor. Přes víc souborů
  vede cesta k 90 % sady a náhled by se nezkrátil. Co takhle uteče, najde `auto/…` před sloučením.
- Sdílený základ = soubor, který přímo používá 20 a více složek; jeho změna pustí celou sadu.
- Zelená kontrola stejného stromu platí 24 hodin.
