# Schodiště a zábradlí – stav práce

Návrh a etapy: `docs/katalog-schodiste-zabradli.md` (rozbor `docs/schodiste-rozbor.md`, screenshoty Arditu
v části 9a). Nápověda `docs/napoveda/prvky/schodiste.md`.

## Hotovo

### K1c zabíhavé stupně v novém modelu, značka, fronta (2026-12-07) – scény `?ukazka=schodiste-zabihave-zony`, `schodiste-pulkrouzek-cisla`

- **Zabíhavá zóna ze dvou obecných okrajů** (`walk-edges.ts`, `winders.ts`): výstupní čára od vnějšího okraje podle
  ČSN 73 4130 (300 / 400 / třetina) s obloukem v lomu, b po tětivě (E8), hrany stupňů přes dělicí body, vyrovnání
  na ≥ 130; okraje s různým počtem lomů (zkosený roh), libovolný úhel; `division.walkline` platí i v zabíhavé zóně.
- **Lom „podesta / zabíhavé stupně“** (`footprint-turn.ts`): `stair.setFootprint {turn, as}`, volba *V zalomení*
  v nástroji (L i U) a *Lom N* v info boxu, `stair.get › turns`; kontrola nabízí opravy úzkého stupně
  (`fixes-winders.ts`). Dnešní zabíhavá schodiště beze změny kresby (test na otisku, b ±1,5 mm).
- Zábradlí, sloupky, schodnice a podhled zabíhavé zóny po okrajích kostry (fronta K1a-1, K1a-2).
- **Značka:** půlkroužek výstupní čáry, když nástup ramene leží pod hranou podlahy výstupu (`plan-marks.ts`);
  čísla stupňů průběžně přes schodiště nad sebou (`numbering.ts`, styl *Číslování*, `stair.get › below,
  firstNumber`). Úchop začátku druhého ramene U posune rameno přes podestu (test + e2e, jádro to už umělo).
- Fronta R1207-1 až 3 a K1a-3 (část) – viz `fronta-nalezu.md`; schodiště v `dum` po zónách.
- Testy: `walk-edges`, `winders-migrate`, `footprint-turn`, `symbol-k1c`, `stair-k1c-sample`, scénář
  `ai/scenario-stair-k1c.test.ts`, e2e `schodiste-k1c`.

### K1b nástroj, úchopy, značka, díly podle kostry (2026-12-07) – scény `?ukazka=schodiste-kresleni`, `schodiste-uchopy`, `schodiste-u-znacka`, `schodiste-zabradli-okraje`

- **Nástroj** (metoda *Výstupní čárou*): klik = konec ramene, podesta se doplní sama podle směru dalšího kliku
  (rovně / do L / do U), stopa se ukládá po zónách (`stair/footprint-draw.ts`, `interaction/tools/stair-draw.ts`);
  mezerník přepíná polohu čáry (levý okraj / osa / pravý okraj), konec ramene se chytá na celé stupně, líc stěny
  a hranu otvoru ve stropě (`draw-stops.ts`, E2); šedě zbývající stupně a tracker „Stupně 9 / 18 · b · h · 2h + b ·
  Délka“ (E1); Backspace ubere rameno, Enter vytvoří dřív. Předvolba tvaru se také uloží po zónách.
- **Úchopy hranic** hotového schodiště (`footprint-grips.ts`, `landing-edit.ts`): začátek, konec a okraje ramene,
  body obrysu podesty; vše jedním `stair.setFootprint` (jeden krok Zpět); b přizpůsobit → stupně se natáhnou,
  b pevné → přibude vodorovný kus (E3). Nekonvexní podesta (zub) se ve 3D a řezu rozloží na konvexní desky.
- **Půdorysná značka podle ČSN 01 3420 z kostry** (`plan-marks.ts`, `plan-labels.ts`, `symbol.ts`): výstupní čára
  po ramenech s kroužkem a šipkou, popis „9 × 166,7 × 296“ u každého ramene nad výstupní čarou (výstupní stupeň jiné
  délky „+ h × b“), čísla prvního a posledního stupně ramene, zlom jednou čarou se zalomením, u `flush` se zadní hrana
  výstupního stupně nekreslí a šipka končí na jeho přední hraně, v podlaží nad bez popisu. Nastavení je ve **stylu
  pohledu** (`style.setStairSymbol`, dotaz `style.stairSymbol`, sekce *Značka v půdorysu* v info boxu).
- **Díly podle kostry** (nálezy K1a-1, K1a-2): zábradlí na stopě po zónách po okrajích ramen a obrysu podesty
  (`railing/stair-side-edges.ts`); nášlapy, podstupnice, schodnice pod stupni, sloupky zábradlí a čáry schodnic
  berou výšku a polohu stupně z kostry (`stair/run-steps.ts`) a šířku ramene, ne schodiště.
- Testy: `footprint-draw`, `footprint-grips`, `symbol-draw`, `railing/stair-side-edges`, scénář
  `ai/scenario-stair-k1b.test.ts`, e2e `schodiste-nastroj`, `schodiste-uchopy`, `schodiste-znacka`.

### K1a stopa → kostra (2026-12-06) – nové pojetí podle `navrh-schodiste-ai-2-rozhodnuti.md`; scény `?ukazka=schodiste-z1`, `schodiste-spendlik`, `schodiste-stavajici`

- **Data (migrace 74 → 75):** schodiště nese `footprint` (stopa = zóny od nástupu k výstupu: rameno `left` / `right`,
  podesta `outline` nebo `auto`), `footprintFrom` (`line` / `zones`), `division` (`risers` auto / číslo, `going` fit /
  číslo, `top` below / flush, `walkline`) a `steps` (výjimky stupňů: `level`, `riserLine`). Špendlíky jsou u zón:
  `risers` u ramene, `level` u podesty. Migrace vytvoří stopu z dnešní čáry stejným výpočtem – rozvržení všech
  ukázek se schodištěm je beze změny (`stair/footprint-from-line.test.ts`).
- **Kostra** (`stair/skeleton*.ts`, `division.ts`): počet výšek, rozdělení mezi ramena podle délek zón, E9 (rameno
  s n výškami má n − 1 stupnic, součet ramen = celkem), E7 (`flush`), úrovně lineárně mezi pevnými body (podesty,
  výjimky stupňů), hrany stupňů přímého ramene rovnoměrně mezi připíchnutými hranami; zabíhavé zóny dnešním
  `winders.ts`. Stopa je pevná, nic se samo neposouvá.
- **Odběratelé:** adaptér `skeleton-layout.ts` (kostra → `StairLayout`); řez, 3D, IFC, zábradlí, otvor ve stropě,
  podpory a půdorys čtou šířku, b a h **po ramenech** (ramena se po úpravě stopy nebo špendlíkem můžou lišit).
- **Kontroly** (`checks-steps.ts`, `fixes.ts`): 2h + b, b a sklon po ramenech; nové nálezy `going` (ramena mají
  různé b), `rise` (nestejné výšky), `zone` (stupně přes konec zóny), `pins` (špendlík nejde dodržet). Nálezy nesou
  opravy `{command, args, effect}`. Sada pravidel „Stávající schodiště (bez kontrol)“ nehlásí nic. Kontrola nikdy
  nebrání příkazu ani kresbě.
- **Příkazy a dotazy:** `stair.setFootprint` (celá stopa / jedna zóna / délka ramene), `stair.setDivision` (pravidla
  a špendlíky), `stair.setStep` (výjimka stupně), `stair.create` s `footprint`; `stair.get` (záměr a kostra,
  `detail: 'steps'`), `stair.check` (jen nálezy s opravami). Dnešní `stair.*` a nástroj fungují dál. Scénář AI
  `ai/scenario-stair-footprint.test.ts`.
- **Info box:** sekce *Dělení stupňů* (počty výšek po ramenech, špendlík počtu výšek ramene a výšky podesty – pole
  z popisu parametrů `STAIR_PIN_FIELDS`, prázdné = dopočítat), v *Kontrole* tlačítka oprav; u stopy po zónách se
  skryjí pole čáry a šířky a úchopy bodů čáry. E2E `apps/web/e2e/schodiste-stopa.spec.ts`.
- **Kontrola kroku** (`kontrola-rozdilu`, 2026-12-06): bez chyb; hned opraveno – oprava „prodloužit zónu“ se nenabízí
  zabíhavému rameni, „o výšku méně / více“ jen když je aspoň jedno rameno bez špendlíku, IFC `IfcStairFlight` nese h a b
  svého ramene, text „čára je krátká“ počítá s b posledního ramene; test `commands/stair/fixes.test.ts` (každá nabídnutá
  oprava jde provést). Do fronty: K1a-1 až K1a-3 (`docs/fronta-nalezu.md`).

### S4a zabíhavé stupně (2026-12-04) – `?ukazka=schodiste-zabihave`

- **Zabíhavé stupně v lomu** do L, do U i trojramenné; každý lom zvlášť podesta / zabíhavé (`corners`, info box
  *Lom 1, Lom 2…*). Ramena spojená zabíhavými lomy jsou jedno rameno (`stair/layout-units.ts`).
- **Výstupní čára** (`stair/walk.ts`) podle ČSN 73 4130 od vnějšího okraje (300 / 400 / třetina / osa), v lomu
  oblouk kolem vnitřního rohu; šířka stupně b se měří po ní.
- **Vyrovnání stupňů** (`stair/winders.ts`): metoda úměrnosti (výchozí) a metoda rozvinutí (`winderMethod`);
  pásmo kosých stupňů roste, dokud nejužší stupeň u vnitřního okraje nemá aspoň `winderMin` (130) nebo b/2.
- **Kontrola ČSN** „nejužší zabíhavý stupeň“ (`winderMin` v sadách pravidel); jasné odmítnutí, když se kosé
  stupně do lomu nevejdou nebo se kříží.
- Půdorys (kosé hrany, výstupní čára s obloukem, zlom v rovině řezu, čísla stupňů), 3D a řez všech čtyř konstrukcí
  (nekonvexní stupeň u rohu se rozloží na konvexní tělesa), otvor ve stropě, zábradlí po okraji (stoupá s kosými
  stupni, sloupky na nášlapech), IFC (`WINDER`, `QUARTER_` / `HALF_WINDING_STAIR`).
- Předvolby **do L / do U se zabíhavými stupni**, trojramenné; lomy s podestou jen rovné / pravoúhlé, zabíhavé
  do 150°.
- `stair.list` › `treads` (číslo, rameno, obrys), `runs.winders`, `runs.narrowest`, `winderMethod`; AI scénář
  `ai/scenario-stair-winders.test.ts`; e2e `schodiste-zabihave.spec.ts`; nápověda `prvky/schodiste.md`.
- Migrace **73 → 74**: `stair.winderMethod`, `stairRules.winderMin`.
- Z fronty: R1204-9 (pomocná čára úchopu sloupku), 24-3 (kontrola mezí `stairRules.update`).

### S5a ocelové schodiště – sloupek pod podestou, patky, kotvení zábradlí ke schodnici (2026-12-04) – `?ukazka=schodiste-ocelove`

- Hotovo už 2026-12-02 (čtyři konstrukce): boční a středové schodnice, rovné / zubové, otevřené stupně s dřevěnými
  nášlapy, podesta rámem ve 3D, řezu a IFC. Teď doplněno:
- **Sloupek pod podestou** (`stair/supports.ts`): profil z ocelových typů trámů (výchozí jekl 100/100/5), vršek na
  spodku schodiště nad bodem, spodek `bottomOffset` pod nástupem, patka; 3D, řez, půdorys (`plan-supports.ts`),
  IFC IfcMember POST; příkazy `stair.addSupport / updateSupport / deleteSupport`; úchop v půdorysu
  (`stair-grips.ts`); info box *Podpory a patky*; kontrola „sloupek neleží pod schodištěm“; jde se schodištěm
  při přesunu, kopii, zrcadlení (dřív zůstával na místě).
- **Patka pod nástupem** a **patka sloupku** – betonové bloky (IfcFooting PAD_FOOTING), v půdorysu skrytou čarou.
- `stair.list` › `supportParts` (profil, spodek, vršek, délka, patka), `startFootingAt`; AI scénář
  `ai/scenario-stair-steel.test.ts`; e2e `schodiste-ocelove.spec.ts`; nápověda `prvky/schodiste.md`.
- **Ocel v řezu** schodiště a zábradlí vyčerněná v hrubé a střední podrobnosti (jako ocelový trám).
- **Kotvení zábradlí z boku** k vnějšímu líci boční schodnice a od její horní hrany (bod 39 splněn).
- Z fronty: 24-1 (smazaná stěna – vazba konzolového zrušena), 07-2 (kopie konzolového se váže na stěnu u sebe).
- `SCHEMA_VERSION` beze změny (data z migrace 68 → 69 stačila).

### Konstrukce schodiště – čtyři typy, přepnutí typu, Kontrola ČSN dolů (připomínka uživatele 2026-12-02) – `?ukazka=schodiste-konstrukce`

- **Chyba „přepínám typy a nic se neděje“**: 3D, řez ani půdorys konstrukci typu nebraly (vše monolit) a projekt
  měl jeden typ. Test napřed (`stair/structure.test.ts`), oprava: tělesa podle konstrukce.
- **Čtyři konstrukce** (`structure`: slab / carriage / cantilever / stringers) jako typy knihovny – s prvním
  schodištěm se zkopírují všechny (`STAIR_TYPE_LIBRARY`, `stairType.create { from }`); název typu
  „Monolitické 170/290“; konzolové s vazbou na stěnu `stair.wallId` (sama se naváže, kontrola `wall`,
  `stair/wall.ts`); migrace 72 → 73.
- Kresba: 3D a řez po dílech a materiálech (`stair/solids-assembled.ts`, nášlapy, podstupnice, schodnice pod
  stupni rovné / zubové, boční schodnice, podesta rámem); půdorys – boční schodnice plně, schodnice pod stupni
  skrytou čarou (`stair/plan-structure.ts`); IFC `IfcStair` (PredefinedType z tvaru) + `IfcStairFlight`, `IfcSlab`
  LANDING, `IfcMember` STRINGER, `IfcStairType`, Pset_StairCommon, vazba na zábradlí `IfcRelConnectsElements`.
- Info box: *Typ a konstrukce* nahoře v Instanci (výběr typu, stěna konzolového), sekce Nášlapy / Schodnice /
  Podesta v typu, Nový typ z knihovny; **Kontrola ČSN na konci**. Editor typů › Schodiště › Nový typ z knihovny.

### Zábradlí – připomínky uživatele 2026-12-02 (6 bodů) – `?ukazka=zabradli-upravy`

1. **Úchopy konců**: `railing.setEnd` (bod → prodloužení / zkrácení po trase), `extendStart / extendEnd`
   u instance (`railing/ends.ts`); funguje i po schodišti a hraně desky; úchopy v sandboxu (`railing-ops.ts`).
2. **Vršek sloupku a prutů podle madla**: svislý prut nese sklon madla (`RailBar.slope`), vršek tělesa seříznutý.
3. **Profily sloupku** (jekl, trubka, plochá ocel, dřevěný hranol) a 4. **profily madla** (kovová trubka, jekl,
   plochá ocel, ovál, dřevěné kulaté / hranaté) – `railing/profiles.ts`, `railingType.setProfile` (tvar, rozměry,
   materiál), dotaz `railingProfile.list`; v info boxu i v Editoru typů.
5. **Přesah madla zvlášť na začátku a na konci** v typu (`extensionStart / extensionEnd`) i u instance (null = z typu),
   kontroly `extensionStart` / `extensionEnd` (ČSN 73 4130); migrace 71 → 72.
6. **Kotvení z boku nefungovalo** (osa zůstávala na místě): test napřed (`stair-posts.test.ts`), oprava `railOffset`
   – osa vně okraje o polovinu sloupku + 10 mm.

### Oprava S3: sloupky na stupních, Editor typů › Zábradlí (připomínka uživatele 2026-12-02) – `?ukazka=zabradli`

- Sloupky na rameni stály na čáře předních hran stupňů (uprostřed stupně až o výšku stupně nad nášlapem, „ve
  vzduchu“) a rozmisťovaly se jen podle rozteče. Teď stojí na každém n-tém stupni vždy na stejném místě
  (`railing/stair-posts.ts`), spodek na nášlapu, nebo kotvené z boku o délku kotvení pod nášlap; sloupky na
  podestě stojí na podestě. Typ: `posts.mount` (shora / z boku), `posts.onTread` (u přední hrany / uprostřed /
  u zadní hrany), `posts.anchor`; migrace 70 → 71.
- Editor typů › Zábradlí (`ui/type-editor/RailingTypes.tsx`): seznam, náhled pohledu z dílů jádra, nový typ
  z knihovny, název, značka, sekce typu, Duplikovat, Smazat; v info boxu tlačítko *Správce typů…*.

### S3 zábradlí (2026-12-02) – scéna `?ukazka=zabradli`, zábradlí i v `dum`

- Jádro `packages/core/src/railing/`: prvek `model.railings` (IfcRailing) s trasou z úseků – strana schodiště
  (souvisle přes ramena a podesty), hrana desky (balkon, galerie, otvor), volná čára; hostované úseky jdou za
  hostitelem. Typy `model.railingTypes` (madlo, sloupky, výplň pruty / lanka / sklo / plech, přesah a zakončení
  madla; knihovna Ocel – svislé pruty, Ocel – vodorovná lanka, Sklo s madlem), sada pravidel ČSN 74 3305
  `model.railingRules` (`verified: false`); migrace 69 → 70.
- Výška madla podle volné hloubky spočtené z modelu (900 / 1000 / 1100), na rameni od přední hrany stupně,
  plynulé zalomení u podest; kontroly výšky, mezery výplně a spodní mezery (koule 120), lezitelnosti (lanka),
  přesahu madla; schodiště bez zábradlí hlásí výstrahu.
- Příkazy `railing.create / createOnStair / update / delete`, `railingType.create / update / duplicate / delete`,
  `railingRules.update`; `stair.create(Preset)` › `railings` vytvoří zábradlí po nakreslení (i `railingTypeId`);
  `selection.delete / move / copy / transform` › `railingIds`; dotazy `railing.list` (výška, volná hloubka, délky,
  sloupky, plocha výplně, délka madla, kontroly), `railingType.list`, `railingRules.list`; AI scénář
  `ai/scenario-railing.test.ts`.
- Kresba: půdorys (madlo jednou čarou, jemná dvě čáry a sloupky, nad rovinou řezu čárkovaně, v podlaží nad
  plně), řez a pohled (konvexní tělesa – společně se schodištěm v `section/convex-solids.ts`), 3D (po materiálech),
  IFC `IfcRailing` GUARDRAIL + `IfcRailingType` + `Pset_RailingCommon`.
- Sandbox: nástroj Zábradlí (Shift+R; Volně / Na schodiště / Po hraně desky), výběr v půdorysu, řezu i 3D,
  info box Instance / Typ s Kontrolou ČSN 74 3305, Delete, přesun; nápověda `docs/napoveda/prvky/zabradli.md`.

### S2c výběr, úchopy, přesun / kopie / zrcadlení, schodiště v domě (2026-12-01) – `?ukazka=dum`

- Výběr klikem do nášlapu nebo podesty v půdorysu (podlaží nástupu i nad), v řezu (průřez i pohledové plochy)
  a ve 3D; Tab mezi prvky pod kurzorem, zvýraznění výběru, záhlaví info boxu „Schodiště“, info box Instance / Typ
  s Kontrolou ČSN (i podchodná výška), Delete. Úchopy = body zadané čáry (tažení → `stair.update`), tažení
  schodiště posune výběr.
- Společná služba přesunu a kopie (`transform/movers-stair.ts`): `selection.move / copy / copyArray /
  transform` se `stairIds` (zrcadlení prohodí čáru vlevo ↔ vpravo), `selection.delete` se `stairIds`, schodiště
  ve skupinách (druh člena `stair`). Otvory ve stropě jdou se schodištěm (přepočet po příkazu).
- Ukázkový dům: dvouramenné U s podestou z 1.NP do 2.NP u nosné zdi (šířka 900), otvor ve stropě vyřízlý
  schodištěm místo ručního otvoru D3, kóta od hrany otvoru k nosné zdi zůstala.

### S2b nástroj Schodiště a info box (2026-12-01)

- Nástroj Schodiště (paleta, Shift+S; `interaction/tools/stair-tool.ts`): výstupní čárou (vytvoří se samo, jakmile
  se stupně vejdou; Enter / dvojklik dřív, Backspace ubere bod) a předvolba tvaru (nástup + směr); náhled stejným
  příkazem, tracker Délka / Úhel / Stupně / Chybí, přichytávání, Shift pravé úhly, čísla.
- Info box (`ui/stair/`): Kontrola ČSN 73 4130 nahoře (✓ / ⚠ s mezí), Tvar schodiště, Výstupní čára vlevo / osa /
  vpravo, V zalomení, Úroveň, Ramena a stupně, Výška (prázdné = podlaží), Zábradlí po nakreslení, Typ
  (Duplikovat, Vybrat instance, Smazat typ, Správce typů), Konstrukce, Zobrazení v půdorysu. Editor typů ›
  Schodiště. Ikona `stair` (vlastní kresba ve stylu palety – k odsouhlasení v galerii ikon).

### S2a kresba v půdorysu, otvor ve stropě, řez a pohled (2026-12-01) – scény `?ukazka=schodiste-pudorys`, `?ukazka=schodiste-otvor`

- Půdorys (`stair/plan-lines.ts`, `draw.ts`, `draw-view.ts`): v podlaží nástupu část pod rovinou řezu plně, nad
  ní čárkovaně (`LINE_USE.above`), šikmá čára řezu dvojitá / jednoduchá / bez s úhlem z typu, výstupní čára
  s kroužkem a šipkou (za zlomem čárkovaně), volba Zobrazit (obě / pod / nad / celé plně), rovina řezu nad
  nástupem z typu; v podlaží nad celé schodiště plně. Střední podrobnost + popis „n × h/b“, jemná + čísla stupňů.
- Otvor ve stropě (`stair/opening.ts`, `follow.ts`): sjednocení nášlapů a podest, nad kterými spodní líc desky
  nesplní podchodnou výšku; generátor se zámkem (ruční úprava obrysu zamkne, smazání schodiště smaže odemčený
  otvor). Kreslí se jen obrysem (bez úhlopříček). `stair.list` › `holes`.
- Řez a pohled (`stair/section.ts`, `section/stairs.ts`): průřez stupňů a desky se šrafou materiálu, za rovinou
  pohledové hrany stupňů a podest se zakrýváním.

### S1 jádro a výpočet (2026-12-01) – scény `?ukazka=schodiste-rovne`, `?ukazka=schodiste-u`

- Data `packages/core/src/stair/`: `model.stairs` (čára, poloha čáry vlevo / osa / vpravo, šířka, zalomení,
  hloubka mezipodesty, vazba výšky na podlaží, zábradlí po nakreslení), `model.stairTypes` (Instance / Typ jako
  Ardit: max. výška a min. hloubka stupně, konstrukce, tloušťka desky, materiál, sada pravidel, zobrazení
  v půdorysu), `model.stairRules` (sady ČSN 73 4130 jako data, `verified: false`); migrace 67 → 68.
- Výpočet (`calc.ts`): n = nejmenší s h ≤ max. výška, h = H / n přesně, b = 630 − 2h dolů na mm (≥ min.
  hloubka); rozvržení ramen a podest (`layout.ts`), osa z čáry vlevo / vpravo (`path.ts`), předvolby rovné,
  s mezipodestou, L a U se zrcadlem (`presets.ts`).
- Kontroly (`checks.ts`, `headroom.ts`): 2h + b, výška a šířka stupně, sklon, stupňů v rameni, šířka ramene,
  hloubka mezipodesty, podchodná výška ke spodnímu líci desek (otvor v desce ji uvolní), krátká čára,
  zabíhavé stupně (zatím podesta). Texty jako Ardit „2h + b = 630 mm (600–650, ideál 630)“.
- Příkazy `stair.create`, `stair.createPreset`, `stair.update`, `stair.delete`, `stairType.create / update /
  duplicate / delete`, `stairRules.update`; dotazy `stair.list` (výsledek, ramena, podesty, kontroly),
  `stair.solve` (varianty), `stairType.list`, `stairRules.list`; AI scénář `ai/scenario-stair.test.ts`.
- 3D: stupně jako konvexní hranoly s podhledem desky rovnoběžným se sklonem, podesty deskou (`solids.ts`,
  sandbox `view3d/stair-solids.ts`), barva materiálu typu (Železobeton), vrstva Schodiště a zábradlí.

### Data pro cílový vzor (2026-12-01, katalog 9b) – migrace 68 → 69

- Typ: `treads` (otevřené stupně, tloušťka, přesah, materiál zvlášť), `stringers` (boční / středová, rovná /
  zubová, plech, výška, odsazení, materiál), `landing` (deska / rám); schodiště: `supports` (sloupky pod
  podestou s profilem z typů trámů, patkou) a `startFooting` (patka pod nástupem). Příkazy `stairType.*`,
  `stair.create / update` je zadají, `stair.list` / `stairType.list` je ukážou; AI scénář cílového vzoru.
  Ve 3D zatím monolit (S5a).

## Rozhodl Code (k potvrzení)

Doporučené odpovědi na otázky 1–8 katalogu (část 11) – použité v S1, platí, dokud uživatel nerozhodne jinak:

1. Schodiště se ukládá **čárou** (Archicad) a ramena, podesty a stupně se počítají; díly Revitu nahradí úchopy
   na dílech (S2) a náčrt (S4).
2. Hodnoty ČSN 73 4130 jsou **data sad pravidel „k ověření“** (`stairRules`, `verified: false`); uživatel je
   porovná s normou a opraví (`stairRules.update`, v S2 i v okně).
3. **h přesně** (popis na 0,1 mm), **b dolů na celé mm**, nejméně min. hloubka typu (Ardit 170/290).
4. **Odpověděl uživatel 2026-12-01:** v první fázi stačí rovné a do U / L s podestou (S1 a S2); **cílem je
   venkovní ocelové schodiště** podle jeho vizualizace (katalog 9b) – pořadí S2 → S3 → S5a → S4 → S5b.
5. Výchozí sada **„ČSN – rodinný dům a byt“**; u půdní vestavby přepnout ručně na „vedlejší a do podkroví“.
6. Zábradlí v S3 na obecném **profilu po trase**, v rozhraní zatím jen nástroj Zábradlí.
7. Výška zábradlí **automaticky z volné hloubky** (900 / 1000 / 1100), lze přepsat (S3).
8. Část nad rovinou řezu **čárkovaně** (výchozí „obě části“), volba v typu jako Ardit (Zobrazit, Čára řezu,
   Úhel 30°) – data v S1, kresba v S2.

Další rozhodnutí S1:

9. Schodiště je **samostatný seznam** `model.stairs` (jako vikýře, místnosti), ne v `model.elements` – nemění
   stávající výběr, vrstvy a kresbu stěn / desek; povinné vlastnosti prvku (kategorie, profese, stav, varianta)
   má. Výběr ve 3D a v půdorysu přijde v S2.
10. **Výpočet podle Arditu** (max. výška stupně + min. hloubka v typu) místo „cílové výšky“ z bodu 12 katalogu
    (katalog upraven).
11. V S1 jen **rovné a pravoúhlé lomy**; jiné úhly se odmítnou s vysvětlením (S4). Zabíhavé stupně jdou zadat,
    zatím se z nich udělá podesta a kontrola to hlásí.
12. Úsek mezi dvěma lomy kratší než jeden stupeň je **podesta** (U se zrcadlem); zrcadlo předvolby U musí být
    menší než šířka stupně.
13. Když se stupně do čáry nevejdou, **prodlouží se poslední rameno** a kontrola „čára je krátká o … mm“.
14. Podchodná výška se měří svisle nad přední hranou nášlapu (kraje a střed) ke spodnímu líci desek; deska,
    v jejíž tloušťce nášlap leží, dá 0. Střecha a trámy krovu se přidají s automatickým otvorem (S2).
15. Konstrukce „desky stupňů na schodnicích“ jde zvolit, ve 3D se zatím kreslí jako deska (schodnice v S5).
16. Ukázkový projekt `dum` schodiště zatím **nemá**: stávající otvor 2800 × 1200 ve stropě neodpovídá žádnému
    tvaru S1 a bez kresby v půdorysu by schodiště bylo vidět jen ve 3D. Doplní se v S2 s automatickým otvorem.
17. Ocelové schodiště: podpora a patka jsou **díly schodiště** (jdou s ním, IFC IfcMember / IfcFooting), ne
    samostatné prvky; profil sloupku se bere z typů trámů (ocelové profily už jsou v knihovně).

18. Čára řezu v půdorysu leží v rameni, kde přední hrany stupňů dosáhnou roviny řezu; úhel = odklon od
    kolmice k ose ramene (Ardit 30°). Dvojitá čára má mezeru 1 mm papíru. Výstupní čára za zlomem čárkovaně,
    šipka na posledním viditelném bodě (při „jen pod rovinou“ u zlomu).
19. Popis „n × h/b“ stojí vedle prvního ramene (vpravo ve směru výstupu), čísla stupňů uvnitř ramene; velikost
    písma popisu = popisky (`labelText`), čísla 0,8 ×.
20. Otvor ve stropě = sjednocení obdélníků nášlapů a podest, nad kterými je spodní líc desky níž než nášlap +
    podchodná výška (max. z vzorce a sady pravidel); otvor nemá přídavek kolem (zábradlí přidá S3). Smazaný
    generovaný otvor se při další změně vrátí – trvalá změna = úprava obrysu (zámek).

21. Kontrola v nástroji počítá rovné schodiště pro výšku podlaží (bez podchodné výšky a délky čáry – ty
    závisí na poloze); po nakreslení ukáže úplnou kontrolu vybrané schodiště.
22. Pole typu (max. výška stupně, konstrukce, zobrazení) mění **typ** i z info boxu nástroje (jako Ardit);
    dokud projekt typ nemá, ukáže se jen poznámka – typ vznikne s prvním schodištěm.
23. Klávesa nástroje **Shift+S** (S = Deska).

24. Úchopy schodiště jsou zatím jen body zadané čáry; šířku ramene a počet stupňů mění info box (úchop šířky
    a šipka „+/− stupeň“ jako v Revitu přijdou s další úpravou – Otevřené).
25. Výběr schodiště se řídí filtrem „Vybírat desky“ (schodiště leží jako deska nad podlahou).
26. Ve 3D se schodiště skryje filtrem fází a pravidly grafiky; barvy povrchu fází (bourání žlutě) zatím ne.
27. Ukázkový dům: do podkroví schodiště není – dům nemá podlaží podkroví (strop podkroví je deska nad 2.NP);
    ukáže se s prvním podlažím podkroví v projektu.

28. Zábradlí je **samostatný seznam** `model.railings` (jako schodiště); trasa = seznam úseků, hostované úseky
    se neukládají jako body, počítají se z hostitele (Archicad asociativní zábradlí). Úsek na stěně (atika, madlo
    na stěně) zatím není.
29. Obecný „profil po trase“ (`sweep/`, katalog 29) zatím **nevznikl**: díly zábradlí počítá `railing/parts.ts`;
    obecný mechanismus se vyčlení až s lištami, sokly a římsami (jedno použití nestojí za abstrakci).
30. **Volná hloubka** = výška spodku zábradlí nad nejvyšší deskou 300 mm za osou na volné straně (otvor v desce
    desku přeruší); bez desky terén ±0,000 (terén v modelu není), pod ±0 nejnižší podlaží. Volný úsek měří obě
    strany. Meze 500 / 3000 / 12000 a výšky 900 / 1000 / 1100 jsou data sady pravidel k ověření.
31. **Plynulé zalomení**: přímka přes přední hrany stupňů se protne s podestou jeden stupeň před první
    podstupnicí ramene; ve vnitřním rohu bez podesty zůstane svislý skok o výšku stupně (Revit bez Gooseneck).
32. Sloupky na začátku, konci a v každém lomu v půdorysu, mezi nimi rovnoměrně s roztečí nejvýš z typu; sloupek
    stojí na nižším bodě; výplň je v poli mezi líci sloupků. Přesah madla jen na koncích šikmé trasy.
33. Nástroj Schodiště má výchozí **Zábradlí po nakreslení = obě strany** (Revit); změna volby u hotového
    schodiště zábradlí nepřidá ani nesmaže (jen uloží) – přidá ho nástroj Zábradlí › Na schodiště.
34. Kopie schodiště vezme s sebou zábradlí, která jsou jen na kopírovaných schodištích; zrcadlení prohodí stranu.
    Přesun zábradlí posune jen volné úseky. Smazání hostitele vypustí úsek, zábradlí bez úseků se smaže.
35. Klávesa nástroje **Shift+R** (R = Otočit); ikona zábradlí vlastní kresba – k odsouhlasení v galerii ikon.
36. Ve 3D se překryvy zábradlí s jinými tělesy neřeší (jako okna); kulatý průřez = osmiúhelník.
37. IFC: tělo jako IfcFacetedBrep z těles dílů; vazba ke schodišti (`IfcRelConnectsElements`) až s exportem
    schodiště (S5b).

38. Sloupek na rameni = Revit *Baluster per tread*: na stupních 1, 1 + n, 1 + 2n… a vždy na posledním stupni
    ramene; n = největší, při kterém n × délka stupně po sklonu ≤ největší rozteč typu. Místo na stupni 20 / 50 /
    80 % hloubky stupně od přední hrany. Konce trasy na rameni sloupek nemají (nejbližší je na stupni).
39. Kotvení z boku: sloupek ve stejné ose, spodek o délku kotvení (výchozí 150) pod nášlapem; skutečná schodnice
    ve 3D přijde v S5a – pak se kotvení vztáhne k jejímu boku.
40. Pruty výplně a lanka dál měří spodní mezeru od čáry předních hran (ČSN měří výšku i mezery od ní).

41. Kotvení z boku = osa zábradlí vně okraje ramene / desky o polovinu průřezu sloupku napříč + 10 mm (Revit
    Baluster on stringer); odsazení instance se pak nepoužije.
42. Konec trasy se ukládá jako délka po trase (extendStart / extendEnd), ne jako bod – hostovaná trasa tak zůstane
    asociativní; prodloužení pokračuje přímo krajním úsekem (i ve sklonu), zkrácení nechá nejméně 100 mm.
43. Přesah madla z typu platí jen na konci na rameni schodiště; zadaný u instance platí na konci vždy (Revit
    Extension Beginning / End). Kontrola přesahu jen na koncích na rameni.
44. Profil = tvar + typické rozměry + materiál z knihovny (ocel / dřevo); oválné a kulaté jako osmiúhelník ve 3D,
    sloupek trubka v půdorysu kruhem. Šířka sloupku = podél trasy, výška = napříč.
45. Vršek svislého sloupku a prutu je rovina rovnoběžná s madlem (sklon spodku trasy v místě sloupku).

46. Čtyři konstrukce podle Revitu: Monolithic (slab), Assembled s Carriage (schodnice pod stupni) a se
    Stringer (boční schodnice), konzolové jako Assembled bez podpor s vazbou na stěnu (Archicad „konzolová
    konstrukce“). Dosavadní „desky stupňů na schodnicích“ se středovou schodnicí = schodnicové (migrace).
47. Knihovna: monolit ŽB 150; schodnicové ocel 15 × 200 zubová středová, dřevěné nášlapy 50 / přesah 30, podesta
    rámem; konzolové dřevěné nášlapy 60; boční schodnice ocel 12 × 300, dřevěné nášlapy 40, podesta rámem.
    Nášlap s tloušťkou 0 má u skládaných konstrukcí 40 mm, podstupnice 20 mm, rám podesty 150 mm.
48. Konzolové: stěna se naváže sama, je-li její líc do 300 mm od okraje prvního ramene; vazba je uložená
    (základ 24), kontrola hlásí chybějící nebo vzdálenou stěnu. Stupně do stěny ve 3D nezasahují (otvory pro
    vetknutí ve zdi až s detaily).
49. Cíl uživatele (katalog 9b) = typ s bočními schodnicemi; středová zubová schodnice z vizualizace je typ
    schodnicový. Sloupek pod podestou a patka (S5a) zbývají.
50. IFC: tvar do L = QUARTER_TURN_STAIR, U = HALF_TURN_STAIR, rovné s mezipodestou = TWO_STRAIGHT_RUN_STAIR;
    konstrukce v ObjectType / ElementType (IFC 4 nemá výčet konstrukce).

51. Sloupek je svislý díl natočený podle prvního ramene; vršek = nejnižší spodní plocha těles schodiště nad osou
    (svislý paprsek, tolerance půl profilu) – rám podesty, schodnice nebo deska. Sloupek mimo schodiště se nekreslí,
    kontrola ho hlásí.
52. Nový sloupek bez bodu: vnější roh první podesty (nejdál od konců ramen), osa 50 mm od hran (líc jeklu v líci
    podesty, pod rámem). Příkazy dávají sloupek bez patky (jako `stair.update › supports`), tlačítko info boxu
    *Přidat sloupek* s patkou. Výchozí profil jekl 100/100/5 z materiálu schodnic. Typ trámu použitý sloupkem
    nejde smazat (`beamTypeUsage` počítá i sloupky).
53. Patka sloupku 500 × 500 × 800 (nezámrzná hloubka), horní líc = spodek sloupku; rozměry pevné (data mají jen
    ano / ne), proto beze změny `SCHEMA_VERSION`.
54. Patka pod nástupem: `length` napříč ramenem, `width` ve směru výstupu od 100 mm před první podstupnicí, horní líc
    = nástup, dolů o `height`; materiál Beton prostý. Info box zapne šířku ramene + 200 × 500 × 150.
55. Půdorys: sloupek proříznutý rovinou řezu jako ocelový trám (vyčernění / šrafa, ČSN 01 3420), sloupek pod
    podestou a patky skrytou čarou (ISO 128-20) od střední podrobnosti; v podlaží nad nic.
56. Řez: ocelové díly schodiště i zábradlí (materiál se šrafou Kovy) v hrubé a střední podrobnosti vyčerněné.
57. IFC: sloupek IfcMember POST, patky IfcFooting PAD_FOOTING, agregované do IfcStair (rozhodnutí 17).
58. Kotvení z boku na bočních schodnicích: osa vně líce schodnice (okraj − odsazení) o půl sloupku + 10; spodek
    sloupku o délku kotvení pod horní hranou schodnice (60 mm nad čárou předních hran). Na podestě beze změny.
59. Úchopy vybraného schodiště: body čáry, za nimi sloupky.
60. Ukázkový dům ocelové schodiště nemá – nemá balkon ani vstup ve 2.NP; doplní se s balkonem (fronta 45-5).
61. Stupně konzolového do zdi ve 3D odloženy do fronty: řez neodečítá schodiště od stěny (šrafa by se překryla)
    a v IFC by se tělesa protínala; patří k otvorům pro vetknutí (bod 48).
62. (S4a, nahrazuje bod 11) Výstupní čára zakřiveného ramene podle ČSN 73 4130 od vnějšího okraje (do 900 → 300,
    do 1200 → 400, do 1800 → třetina, širší → osa; citováno podle Dashöfer / estav.cz, ověřit v textu normy);
    v lomu oblouk se středem ve vnitřním rohu ramene. Lomy na různé strany (S) → výstupní čára v ose.
63. Vyrovnání: hrany stupňů procházejí body výstupní čáry po b; v pásmu kolem lomu jdou z bodu na vnitřním okraji
    (rozdělení podle metody) přes bod výstupní čáry k vnějšímu okraji. Pásmo roste po stupni, dokud nejužší
    stupeň nemá max(`winderMin`, b/2); hranice pásma je v polovině ke sousednímu lomu. Výchozí metoda úměrnosti.
64. Zabíhavé lomy do 150°, podesta jen v rovném nebo pravoúhlém lomu; lomy na stejnou stranu blíž než 1,5 b
    (U bez mezery) mají jedno pásmo.
65. Monolit: podhled každého kosého stupně je rovina skloněná po tětivě výstupní čáry (spodní líc je lomený,
    ne zborcená plocha).
66. Zubová schodnice na zabíhavém rameni se kreslí rovně (jako boční); boční schodnice jdou po celých okrajích
    ramene, nášlapy přes celou šířku (u bočních schodnic se do schodnice nezkracují – fronta).
67. Ukázkový dům zabíhavé schodiště nemá: U s podestou v chodbě drží otvor a kótu k nosné zdi (D4); ukázka je
    ve scéně `schodiste-zabihave`.

68. (K1a) **Adaptér kostra → `StairLayout`** místo přepisu odběratelů: řez, 3D, IFC, zábradlí, otvor a půdorys čtou
    ramena, podesty a stupně jako dosud, vstupem je kostra. Rameno nese navíc `width`, `going`, `rise`, `zEnd`.
69. Čára se šířkou zůstává u schodiště jako **rychlé vytvoření stopy** (`footprintFrom: 'line'`): `stair.update`
    s čárou, šířkou, polohou čáry nebo lomy vytvoří stopu znovu z čáry (dnešní nástroj a úchopy fungují dál). Změna
    výšky nebo typu stopu nemění – dřív se poslední rameno samo prodloužilo, teď to ohlásí kontrola s opravou.
    U stopy `zones` jsou `points` jen osa pro odběratele; `stair.update` se šířkou, polohou čáry nebo lomy se
    odmítne s odkazem na `stair.setFootprint`.
70. Špendlíky jsou uložené u zón: rameno `risers`, podesta `level` = výška **nad nástupem** (Revit *Relative
    Height*); výjimky stupňů ve `steps` podle čísla výšky od nástupu.
71. Špendlík výšky podesty platí **přesně**; h se pak mezi úseky liší a kontrola nabídne „dát na násobek h“ nebo
    „zrušit špendlík“. Zaokrouhlení na násobek h by špendlík tiše měnilo.
72. Špendlík, který nejde dodržet (podesta mimo sousední úrovně, hrana mimo rameno), příkaz odmítne; stane-li se
    nedodržitelným později (změna výšky), kostra ho vynechá a kontrola hlásí nález `pins`.
73. Pevné b (`going` číslem): stupně od začátku zóny; zbytek zóny je vodorovný kus v úrovni horního konce ramene,
    přesah zóny je nález `zone` s opravami (prodloužit zónu / b podle zóny).
74. Podesta `auto` = plocha mezi rameny z průsečíků okrajů (rovně, do L). Ramena proti sobě (U) plochu nedají –
    chyba „zadejte obrys“.
75. Rameno s jedinou výškou bez stupnice je zóna s okraji nulové délky (směr výstupu kolmo k hraně).
76. Adresování v příkazech: `zone` od 1 (`stair.setFootprint`), `flight` od 1 a `landing` k = podesty nad ramenem k
    (`stair.setDivision`), `step` = číslo výšky od nástupu (`stair.setStep`).
77. Opravy míří na b = max(nejmenší b sady, ⌊ideál 2h + b − 2h⌋); první rameno se mění u nástupu, ostatní u svého
    konce (podesta se nehýbe). Vždy se nabízí i „o výšku méně / více“ a zrušení špendlíku.
78. „Stávající schodiště (bez kontrol)“ je další sada pravidel (`silent`), přiřazuje se typu jako ostatní; migrace
    ji doplní do projektů, které už sady mají.
79. Výsledek příkazu nálezy nenese (tvar výsledku je společný všem příkazům) – AI volá `stair.check`. Zvážit v K0.
80. Půdorysná kresba (značka, popis, výstupní čára) zůstává dnešní, jen čte b a šířku po ramenech; popis podle U2,
    `flush` v kresbě a výstupní čára podle E8 patří do K1b.
81. Info box: táž oprava se nabízí jen u prvního nálezu; schodiště se stopou po zónách nenabízí úchopy bodů čáry
    (tažení by stopu vytvořilo znovu z čáry).
82. (K1b) **Nástroj:** klik = konec ramene (hrana přesně v kliku, C4); druh podesty podle směru dalšího kliku – odklon
    pod 45° rovně, do 135° do L, víc do U (Revit *Run* + Archicad *zalomení*). Hloubka podesty = šířka ramene, zrcadlo
    U = pole *Zrcadlo (U)*; zalomení „kosé stupně“ v rohu L sloučí obě ramena do jedné zabíhavé zóny, u U je podesta.
    Mezerník = poloha čáry (jako u stěn), přichycení konce ramene 12 px, otvory ve stropě téhož a horního podlaží.
83. Předvolba tvaru se uloží po zónách (`footprintFrom: 'zones'`), podesty mezi rameny sloučené v jednu (konvexní
    obal); počty výšek ramen se nepřipíchnou (dělení je dál volné).
84. **Úchopy:** konec ramene posune jeho hranu; sousední podesta (jen sousední zóna) hranu sleduje – u L a rovného
    zůstane obdélníkem, u U, kde zadní hranu sdílejí obě ramena, dostane zub (druhé rameno stojí, základ 25). Bok
    ramene posune body podesty v jeho přímce. Schodiště z čáry má dál úchopy bodů čáry.
85. **Značka patří stylu pohledu** (U4, E10), výchozí podle ČSN: zlom se zalomením, výstupní čára po ramenech, popis
    po ramenech, čísla krajních stupňů. Typ může zlom určit sám (*Čára řezu* jiná než „podle stylu“ – dřív
    „výchozí (dvojitá)“). Popis a čísla od střední podrobnosti, v hrubé jen čáry a výstupní čára.
86. Výstupní čára nad řezem zůstává čerchovaná se dvěma tečkami (`LINE_USE.above`, pravidlo projektu 2026-12-06),
    i když norma uvádí „plná i nad řezem“ – k rozhodnutí uživatele (Otevřené).
87. Popis ramene „n × h × b“ (h na 0,1 mm, b na mm, desetinná čárka); výstupní stupeň (`flush`) se stejnou délkou jako
    ostatní se nepíše zvlášť, s jinou délkou „(n − 1) × h × b + h × b′“. Číslo stupně = číslo výšky od nástupu.
88. Zábradlí po okrajích kostry jen u stopy po zónách bez zabíhavé zóny; schodiště z čáry a zabíhavé zóny drží dnešní
    trasu z osy (výsledek u nich stejný; zabíhavé v K1c). Ve vnitřním rohu bez místa na zalomení svislý skok
    o výšku stupně (jako dosud).
89. (K1c) Schéma beze změny: zóny už obecné; b po tětivě změní b dnešních zabíhavých o ≤ 1,5 mm a hrany ≤ 15 mm.
    Stopa z čáry dál řeže zóny podle délky oblouku. Přetečení posledního stupně se hlásí až nad 0,25 b.
90. Lom = sousední ramena přes podestu nebo zalomení v zabíhavé zóně (stejná strana, mezera < šířka). Převod na
    zabíhavé: L průsečíky přímek okrajů, U vnější okraj po hloubce podesty, vnitřní přímo přes zrcadlo.
91. Oprava „jiná metoda vyrovnání“ se nabízí, jen když spočítaný nejužší stupeň splní mez.
92. Půlkroužek jen v podlaží výstupu (celé schodiště plně), když přímka hrany výstupu prochází nástupem ramene
    (±5 mm) a rameno vede od podlahy; kreslí se polovina na straně ramene.
93. Číslování průběžně (výchozí, ČSN): schodiště navazuje, když spodní končí ve výšce nástupu (±1 mm), je ve stejné
    budově a půdorysy se překrývají; volba stylu „každé od 1“. Souběh čar dvou schodišť nad sebou zůstává otevřený.

## Otevřené

- **Po K1c:** souběh dvou schodišť nad sebou v půdorysu (plná čára vyhrává); výstupní čára „plná i nad řezem“
  (norma) × pravidlo projektu `LINE_USE.above` – k rozhodnutí uživatele; ruční posun značky zlomu a popisu (E11),
  rovina řezu 2/3 výšky (E12); popis v řezu; `flush` ověřit v řezu a 3D; výjimka obrysu stupně (K3); nálezy
  v odpovědi příkazu (K0); připíchnutá hrana v zabíhavé zóně (K1a-3); `STAV-schodiste.md` přes 40 KB – návrh rozdělit
  „Rozhodl Code“ do `STAV-schodiste-rozhodnuti.md`.
- Ověřit hodnoty sad pravidel v textu ČSN 73 4130 a ČSN 74 3305 (uživatel).
- Screenshoty Arditu ještě chybí: půdorys schodiště 1:100 / 1:50 a řez (pro S2), zábradlí na hraně desky (S3).
- Úchop šířky ramene a šipka „+/− stupeň“ na konci ramene; barvy fází schodiště ve 3D.
- Zábradlí – zbývá: úchopy vnitřních bodů trasy, úsek na stěně, *Ohraničuje místnosti*, spojení madla v zalomení (Ardit),
  Editor typů › Zábradlí a 3D náhled typu, zábradlí ve skupinách, výkaz zábradlí (S5b), madlo na stěně.
- Ověřit hodnoty ČSN 74 3305 (volná hloubka, výšky, koule, přesah madla) v textu normy (uživatel).
- Ocelové schodiště – zbývá: rozměry patek v datech (dnes pevné), sloupek pod ramenem s šikmým kotvením, kotvení
  podesty do zdi, stupně konzolového do zdi (fronta), ocelové schodiště v `dum` s balkonem.
- S4a – zbývá: **točité** (rameno po oblouku) a **vřetenové** schodiště (střed, poloměr, úhel, vřeteno, kontrola
  ČSN); zubová schodnice po kosých stupních; nášlapy zabíhavého ramene zkrátit k bočním schodnicím; ověřit
  polohu výstupní čáry a 130 mm v textu ČSN 73 4130 (uživatel).
- Další krok podle pořadí 9b: **S4b náčrt a skládací schodiště** (a dokončení točitého / vřetenového), pak S5b
  (výkazy, kusovník).
