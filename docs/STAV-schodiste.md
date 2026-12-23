# Schodiště a zábradlí – stav práce

Návrh a etapy: `docs/katalog-schodiste-zabradli.md` (rozbor `docs/schodiste-rozbor.md`, screenshoty Arditu
v části 9a). Nápověda `docs/napoveda/prvky/schodiste.md`.

## Hotovo

### Čáry v půdorysu tenké (2026-12-09, pokyn uživatele) – scéna `?ukazka=schodiste-tenke-cary`

Schodiště i zábradlí pod i nad rovinou řezu perem 1; pero je ve významech čar „Schodiště a zábradlí…“
(podrobnosti a Rozhodl Code T1–T4 v `STAV-zobrazeni.md`).

### Obrázky voleb v Editoru typů (2026-12-09) – scéna `?ukazka=schodiste-obrazky-typu`

**Nahrazeno 23. 12. 2026** oknem s velkým náhledem (schváleno 23. 12. 2026, `docs/editor-typu-schodiste.md`), kód
`type-picture/` je smazaný.

- Požadavek uživatele 2026-12-09: u nastavení schodiště obrázky „co které nastavení znamená a jak vypadá“, jako
  Archicad; zakončení v řezu. **Průzkum:** Archicad (Nastavení schodiště) má u každého panelu (Struktura,
  Stupně, Schodnice, Zakončení dole / nahoře) náhled, který se mění podle zvolené volby a ukazuje zakončení
  v řezu; Revit má u Type Properties jen jeden náhled celého typu (Preview), volby nemají obrázky. Zdroj:
  nápověda obou programů z paměti modelu, na webu neověřeno. **Plán = provedení:** Archicad – obrázek u sekce,
  mění se podle volby pod myší a podle hodnoty.
- Jádro `type-picture/`: vzorové schodiště (scéna, rovné s mezipodestou mezi podlahami 120 mm, zábradlí vpravo;
  díl Prut na vzoru vřetenového), do kopie se vloží upravovaný typ a výřez se nakreslí řezem nebo půdorysem přes
  funkci grafiky (`drawSection` / `drawView`) – stejný mechanismus jako náhled Nastavení zobrazení. Výřezy:
  nástup, výstup, rameno, stupně, podesta, příčný řez, půdorys, pohled na zábradlí, madlo, pata sloupku, vřeteno.
  Co volba mění = obrys barvou motivu (`currentColor`). Katalog voleb typu, dílů skladby (i zakončení) a zábradlí
  s větou do bubliny; test hlídá, že nové pole typu nebo dílu bez obrázku neprojde.
- Editor typů › Schodiště: vlastnosti přes celou šířku, u každé sekce obrázek vlevo (Archicad); Zábradlí:
  obrázek nad poli sekce. V info boxu obrázky nejsou (úzký). Rozhodl Code 161–166. Testy
  `type-picture/pictures.test.ts`, e2e `schodiste-obrazky.spec.ts`; nápověda `prvky/schodiste.md`, `zabradli.md`.

### Oprava 2026-12-09: rameno a podesta jedno těleso, 3D bez spár – scéna `?ukazka=schodiste-podesta-teleso`

- Hlášení uživatele: zub na spodním líci u napojení ramene na podestu a ve 3D vidět kusy tělesa. Řez, 3D
  i půdorys berou tělesa z jednoho místa (`stair/solids.ts`, `parts/`): konec ramene na podestě dostane klín
  pod podestou do průsečíku spodních líců (`parts/body-landing.ts`), skladba s obkladem bez mezery pod první
  a poslední podstupnicí, výchozí typ Monolitické měří tloušťku od kořenů stupňů jako skladba.
- 3D hrany `stair/solid-edges.ts`: jen skutečné hrany tvaru sjednocení kusů jednoho materiálu (spáry, hrany
  uvnitř a jemný lom oblouku pod 20° ne) – schodiště i zábradlí. Rozhodl Code 167–169; testy
  `parts/landing-join.test.ts`, `solid-edges.test.ts`. Zlaté snímky: jen řezy a pohledy se schodištěm.

### MS1 materiály dílů v řezu a spojování podle priorit (2026-12-08) – scéna `?ukazka=schodiste-materialy-rez`

- Návrh `docs/navrh-schodiste-materialy-rez.md` schválen 2026-12-08 („Ano, podle priorit“). Řez: díly schodiště
  se šrafou a barvou materiálu (dřív jen obrys – migrace 81 → 82), překryv s deskou, podlahou a stěnou podle
  priorit spojování – jedna funkce `section/joins.ts` (trámy beze změny), sloupec `sectionJoin` v tabulce druhů;
  stejný materiál bez čáry i pro pohledové hrany na spáře (`section/merged-seams.ts`).
- Zlaté snímky se změnily jen u řezů se schodištěm a půdorysu ocelového schodiště (šrafa sloupků a patek).
- Rozhodl Code 155–160. Testy `stair/section-joins.test.ts` (nástup na potěru, výstup do stropu, vetknutí do
  zdi, Z1, Z3, spára), `style/migrate-v81.test.ts`; nápověda `prvky/schodiste.md`.

### K6b okno AI: kresba zpět AI jako obrázek (2026-12-08)

- AI si navržené schodiště nakreslí a prohlédne obrázek půdorysu; podrobně v `docs/STAV-ai.md` (K6b, 19–21).

### K6a okno AI v aplikaci (2026-12-08) – scéna `?ukazka=schodiste-ai-okno&ai`

- Schodiště jde zadat slovy v okně AI (pravá lišta › AI, vlastní klíč): náhled půdorysu, n × h × b a nálezy
  `stair.check` před zápisem, Potvrdit = jeden krok Zpět. Podrobně a rozhodnutí v `docs/STAV-ai.md` (K6a, 10–18).

### K5b úprava značky, podlaží nad, detaily, výpis (2026-12-07) – scény `?ukazka=schodiste-znacka-uprava`, `schodiste-detaily`

- **E11:** `stair.setPlanMark` (zlom na stupni č., natočení zlomu, posun a natočení popisu ramene, zámek) a
  `stair.resetPlanMark` (Obnovit výchozí); tažení popisu a zlomu myší u vybraného schodiště
  (`select/stair-mark-mode.ts`), info box › Úprava značky; úchyty v `stair.drawing` s viewId.
- **E12:** styl › Značka schodiště › Podlaží nad: celé schodiště / jen od zlomu výš (`stair/draw.ts` › `planBreak`).
- **Detaily** nástupu a výstupu (`stair.details`, 1 : 20, jemně, oříznutý rozsah) a **výpis schodišť a dílů**
  (zdroje výkazů `stairs`, `stair-parts`); tlačítka v info boxu › Výkres; dům má detaily i výpisy.
- Rozhodl Code 149–154. Testy `plan-mark`, `details-schedule`, scénář `ai/scenario-stair-k5.test.ts`, e2e
  `schodiste-k5`.

### K5a výkres schodiště – kóty, řez, E6, E7 (2026-12-07) – scény `?ukazka=schodiste-vykres`, `schodiste-rez-tocite`

- **Kóty v půdorysu** (`stair.dimension`, info box › Výkres › Okótovat schodiště): délky ramen a podest, šířky
  ramen a zrcadlo, celkové rozměry, výška podesty v rámečku; kóty se drží hran schodiště (obrys `stair`,
  `stair/dim-edges.ts`), jdou s ním a zaniknou se smazáním. Dotaz `stair.drawing` (hrany, kóty, výšky, řezy).
- **Řez schodištěm** (`stair.section`, tlačítko Řez schodištěm): osou nástupního ramene, 1 : 50, řezané se šrafou,
  druhé rameno v pohledu, zakryté hrany schodiště čárkovaně (`section/hidden-parts.ts`), popis ramen podél sklonu
  (`stair/section-labels.ts`), výšky podest čistá / hrubá a světlé výšky (`stair/section-annotations.ts`);
  točité celé v pohledu. Výškové kóty mají nový odkaz `stair` (zóna podesty, `stair/levels.ts`).
- E6 ověřeno testem (stejný materiál schodiště × deska bez čáry), E7 výstupní stupeň v řezu s popisem.
- Dům: schodiště okótované a „Řez C – schodiště“. Rozhodl Code 140–148. Testy `dim-plan`, `section-k5`,
  `section-e6-e7`, scénář `ai/scenario-stair-k5.test.ts`, e2e `schodiste-k5`.

### K4b vřetenové, díly po oblouku, řez, IFC, AI (2026-12-07) – scény `?ukazka=schodiste-vretenove`, `schodiste-vretenove-450`, `schodiste-oblouk-skladba`, `schodiste-ai-hala-ctverec`

- **Vřetenové** (`stair.createPreset` › `spiral`, nástroj › Předvolba › Vřetenové): typ se skladbou Vřetenové
  (`spiral-type.ts`), díl `member` vřeteno (`parts/member.ts`) ve 3D, půdorysu a IFC; úhel podle podchodné výšky
  nad sebou; až dvě otáčky (E14). Kontroly vřetena a podchodné výšky nad sebou (`checks-spindle.ts`).
- **Díly skladby na zabíhavém rameni a po oblouku** (`parts/winder.ts`, fronta K2-2): těleso, obklad, pásy po
  úsecích a vřeteno s materiály dílů; monolit a podhled s volbami dílu (`MonoOpts`).
- IFC `CURVED_RUN_STAIR` / `SPIRAL_STAIR`, ramena `CURVED` / `SPIRAL`; řez přes oblouk po ploškách (test).
- AI: `stair.createPreset` v sadě nástrojů, pokyny, zkušební zadání `k4-tocite`, `k4-vretenove`, scénář AI.
- Rozhodl Code 131–139. Testy: `spiral`, `parts/winder`, `section-arc`, IFC `stair.test`, scénář
  `ai/scenario-stair-k4.test.ts`, e2e `schodiste-k4`. Běželo na Opus 5.5 místo plánovaného Fable 5.2.

### K4a točité – rameno po oblouku (2026-12-07) – scény `?ukazka=schodiste-tocite`, `schodiste-oblouk-rameno`

- **Zóna po oblouku** (`stair/arc-zone.ts`, `footprint.ts` › `arc`): střed + středový úhel, okraje jako soustředné
  oblouky; kostra (`skeleton-arc.ts`) dělí úhel na stupně se stejným b po tětivě na výstupní čáře (400 od vnějšího
  / 300 od vnitřního okraje), pevné b se zbytkem jako podesta, nejužší stupeň u vnitřního okraje.
- **Předvolba Točité** (`presets-arc.ts`, `stair.createPreset` › `curved`, `radius`, `sweep`), nástroj › Předvolba;
  úchopy konce a okrajů (`footprint-grips-arc.ts`), `stair.setFootprint` › `sweep` / `inner` / `outer`, oprava
  úzkého stupně vnitřním poloměrem (`fixes-arc.ts`). `stair.get` vrací u ramene `arc` (poloměry, výstupní čára).
- Půdorys, zábradlí, otvor a řez přes obecné rameno (`winders` + polyliny po 3°); okraje kreslené souvisle;
  3D monolit se šroubovým podhledem z rovinných plošek (`solids-arc.ts`). Rozhodl Code 124–130.
- Testy: `skeleton-arc`, `arc-edit`, `stair-k4-sample`, scénář `ai/scenario-stair-k4.test.ts`, e2e `schodiste-k4`.
- Běželo na Opus 5.5 místo plánovaného Fable 5.2.

### K3b návrh z prostoru, skladby podlah (2026-12-07) – scény `?ukazka=schodiste-navrh`, `schodiste-ai-navrh`

- **`stair.propose`** (`stair/propose.ts`, `propose-fit.ts`, dotaz `queries/stair-propose.ts`): pro obrys prostoru
  (`space` nebo `roomId`) 3–5 tvarů z předvoleb vložených do rohů, nanečisto založených a zkontrolovaných; vrací
  n × h/b, rozměry, nálezy a hotové volání `stair.create` (zóny + zábradlí na volné straně). Nic nezapisuje.
- **Skladby podlah u nástupu a výstupu** (`stair/floors.ts`, `floors-checks.ts`): nosná úroveň dílů z desek
  modelu (`foot` / `head` › `auto`, info box *Podle skladby podlahy*), informace o hrubém prvním a posledním
  stupni a nález nesouladu s opravou. Ukázkový dům: těleso dole podle podlahy.
- Po kontrole K3a: zúžený atyp monolitu, mezipaměť kontrol, kolize jen se stěnami v okolí, odmítnuté kombinace
  parametrů (`move`, `outline: null`). Rozhodl Code 117–123.
- Testy: `floors`, `propose`, `stair-k3-sample`, scénář `ai/scenario-stair-k3.test.ts`, eval `a-navrh-z-prostoru`,
  e2e `schodiste-k3`.

### K3a atyp stupně a kolize (2026-12-07) – scény `?ukazka=schodiste-kolize`, `schodiste-atyp`, `schodiste-ai-atyp`

- **Vlastní obrys stupně** (`stair.setStep` › `outline` / `shapeId` z 2D kresby / `extend` + `round`, `lock`;
  `stair/step-outline.ts`, `step-shape.ts`): kostra nese obrys (`custom`), půdorys kreslí obrys stupně
  (`plan-custom.ts`), 3D blok + stupnice (`solids-custom.ts`), výběr a otvor ve stropě z obrysu. Zamčený obrys
  stojí, odemčený jde s přední hranou. Info box › *Atyp stupně* (`StairStepSection.tsx`).
- **Přenesení schodiště v jádře** (`transform-map.ts`, `stair.setFootprint` › `move`) – posun celého schodiště
  i s atypy jedním příkazem (opravy kolizí).
- **Kolize se stěnami a s prostorem dveří** (`clash-geom.ts`, `clash.ts`, `clash-checks.ts`): nálezy `clash`
  a `door` v Kontrole s hloubkou a stupni, klik vybere stěnu / dveře; opravy posun / zkrácení ramene jen
  vyzkoušené nanečisto; hlídač oprav ostatních nálezů (fronta K0-1). Hloubka prostoru dveří v sadě pravidel
  (`doorClearance`).
- Dotaz `input.shapes` (tvary 2D kresby pro AI i info box), `stair.context` › `limit` (fronta K0-2).
- Ukázkový dům: schodiště přestavěné mezi příčku a nosnou zeď (kontrola našla kolize). Rozhodl Code 107–116.
- Testy: `step-custom`, `clash`, `stair-k3-sample`, scénář `ai/scenario-stair-k3.test.ts`, eval
  `mcp/eval/cases-k3.ts`, e2e `schodiste-k3`.

### K2 skladba a díly, zakončení, zkouška Z3 (2026-12-07) – scény `?ukazka=schodiste-skladby`, `schodiste-z3`

- **Skladba = seznam dílů typu** (`StairType.assembly`, `stair/parts/`): těleso pod stupni `body` (tloušťka kolmo
  od kořenů stupňů, spodek rovný / zubatý – lomenice / vodorovný), schodnice `stringer` (boční po stranách nebo pásy
  pod stupni – počet, odsazení od okrajů, tloušťka × výška, rovná / zubová), stupnice `tread` (tloušťka, přesah vpřed
  a do stran) a podstupnice `riser`. Každý díl má svůj materiál a upravuje se sám; stupnice a podstupnice na tělese
  jsou obklad (těleso se zmenší, hrany zůstanou na kostře). Na podestách deska, pochozí vrstva, rám.
- **Knihovna čtyř skladeb (C7):** ŽB deska, ŽB deska s obkladem, dvě bočnice se stupnicemi, dva středové pásy se
  stupnicemi (Z3). Bez skladby platí dosavadní konstrukce typu beze změny; pole konstrukce se ze skladby odvozují.
- **Zakončení dole a nahoře (C6)** u nosných dílů: na nosnou desku (dosedací plocha), do líce, ozub; nosná úroveň
  = podlaha − skladba podlahy (nosná na nosnou); bez tělesových operací (U5).
- **Kresba:** 3D, řez (po materiálech; hrubá = jeden obrys) a půdorys (boční schodnice plně, pásy pod stupni skrytě
  – střední osou, jemná oba líce; přesah stupnic do stran), IFC (pásy = IfcMember STRINGER).
- **Příkazy a dotazy:** `stair.setAssembly`, `stair.setPart` (sdílený typ se zkopíruje), `stairType.setAssembly`,
  `stairType.setPart`; `stair.parts` (díly, počty, objemy, délky pásů), `stairAssembly.library`. Info box › Typ ›
  **Skladba** (pole dílů z popisu parametrů). Most k AI: 4 nové nástroje (23 celkem), 3 zkušební zadání.
- Ukázkový dům: schodiště ŽB deska s dřevěným obkladem, dole na nosnou desku pod podlahou 100.
- Testy: `stair/parts/parts.test.ts`, `ifc/stair.test.ts` (Z3), scénář `ai/scenario-stair-k2.test.ts`, eval
  `mcp/eval/cases-k2.ts`, e2e `schodiste-k2`. Rozhodl Code 94–105.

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
  pohledu** (od NZ5 položky `stair.*`, příkaz `display.setItems`; sekce *Značka schodiště* v info boxu).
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
- Editor typů › Zábradlí: od 23. 12. 2026 okno s velkým náhledem (`ui/type-editor/member-types/`, schváleno
  uživatelem 23. 12. 2026, `docs/editor-typu-tramy.md`); v info boxu tlačítko *Správce typů…*. Obrázky voleb
  zábradlí z `type-picture/` nahradil náhled.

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

V `docs/STAV-schodiste-rozhodnuti.md` (přesunuto 2026-12-07, číslování pokračuje); 1–67 (stará řada S) v `STAV-schodiste-rozhodnuti-s.md`.

## Otevřené

- **Materiály dílů – MS2 a MS3** (`docs/navrh-schodiste-materialy-rez.md`, na pokyn): přepis materiálu dílu u schodiště, `stairFacts` se všemi materiály dílů, dotaz `section.joins`; půdorys se šrafou řezaných dílů, zábradlí a díly uvnitř schodiště do spojování, výkaz objemu podle materiálu.
- **Po K5:** kóta poloměru ramene po oblouku (dnes jen nástupní a výstupní hrana); odkazy kót na zóny při vložení
  zóny uprostřed (fronta K5a-1); úchyt natočení popisu a zlomu přímo ve výkresu (dnes číslem v info boxu);
  úprava značky jen jedna na schodiště (ne podle pohledu / měřítka); výpis zábradlí (40-3); popis detailů
  (odkazy detailů v řezu 1 : 50).
- **Po K4:** podestový poslední stupeň vřetenového (dnes atyp stupně ručně), distanční kroužky pod stupni,
  zakončení dílů (ozub, svislý řez) a přesah stupnice na zabíhavém rameni, 
  ověřit s ČSN výstupní čáru po oblouku a posouzení vřetenových stupňů.
- **Po K2:** díly `member` (jiná pravidla než vřeteno), `frame`, `free`, výjimky dílů u jednotlivých stupňů
  (atyp stupně je hotový v K3a, díly skladby po atypu zatím blok + stupnice), převod čtyř konstrukcí na skladby migrací; rozměry Z3 od uživatele; tloušťka dosavadního monolitu (fronta
  K2-1).
- **Po K1c:** souběh dvou schodišť nad sebou v půdorysu (plná čára vyhrává); výstupní čára „plná i nad řezem“
  (norma) × pravidlo projektu `LINE_USE.above` – k rozhodnutí uživatele; rovina řezu 2/3 výšky;  `flush` ověřit v řezu a 3D; výjimka obrysu stupně (K3); nálezy
  v odpovědi příkazu (K0 – hotovo v mostu k AI, `STAV-ai.md`); připíchnutá hrana v zabíhavé zóně (K1a-3); `STAV-schodiste.md` přes 40 KB – návrh rozdělit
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
