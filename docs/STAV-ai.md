# AI – most (MCP) a okno AI v aplikaci – stav práce

Etapa K0 (most) a K6 (okno AI) návrhu `docs/navrh-schodiste-ai-2.md` (část 3 a 6, rozhodnutí v `navrh-schodiste-ai-2-rozhodnuti.md`).
Nápověda *Most k AI* (`docs/napoveda/zaciname/most-k-ai.md`), postup zkoušky s AI v `packages/mcp/eval/README.md`.

## Hotovo

### Zápis bez včasné odpovědi (2027-01-02, nález z praxe)

- Když stránka do 60 s neodpoví, most si zápis pamatuje a `app_state › lateCalls` řekne, jak dopadl: `done`, `failed`,
  `skipped` (neprovedl se), `waiting`, `unknown` (stránka se odpojila nebo přišlo Zpět). Dřív se pozdní odpověď zahodila.
- Stejný zápis zopakovaný dřív, než je jasno, se podruhé nespustí: chyba `pending`, po doběhnutí první výsledek.
- Kód `packages/mcp/src/late-calls.ts`, test vedle. Stránka ani formát zpráv se nezměnily.

### Připojení samo (2026-12-28, pokyn uživatele: „potřebuji, aby to fungovalo bez mých zásahů“)

- Po jednom *Připojit AI* se stránka připojuje znovu sama (`apps/web/src/ai/live/live-again.ts`): po konci mostu
  i po novém načtení, jakmile je otevřený týž projekt. Odpojit nebo *Nepřipojovat AI samo* to vypne.
- Zkouší naposledy použitý port a tři další po 10 s (skrytá záložka 30 s), obyčejným dotazem místo WebSocketu, aby
  Chromium nezdržovalo ruční připojení. Zavřený port prohlížeč do konzole vypíše vždy, stránka to vypnout neumí.
- Most: `BIM_LIGHT_LIVE_STAY=1` = port hned při startu a volání, kdykoli není připojená stránka. Stránka, která most
  jen zkouší, lhůtu 2 min neprodlužuje (starší most ano, dokud se okno nespustí znovu).
- Testy: `live-again.test.ts`, `live-port.test.ts`, `stdio.test.ts`, e2e `most-samo.spec.ts`.

### Kontrola mostu (2026-12-23, pokyn uživatele: je server v pořádku a nešel by vylepšit?)

Každý nástroj kromě `app_*` se zavolal přes skutečný stdio server na vymyšleném projektu; `app_*` hlídají testy
s falešnou stránkou a e2e `most-nazivo`. Větší vylepšení jen jako návrh: `docs/navrh-mcp-2.md`.

- **1 Pokyny:** měly 8 607 znaků, Claude Code je uřízne na 4 096 (starší verze na 2 048) – práci v programu, soubory, PDF,
  šablony ani výkresy AI neviděla. Teď do 3 000 znaků (kde pracovat, registr, dávka, ověření) a podrobnosti po tématech
  v novém nástroji `guide {topic}` (`guides.ts`). Délku a existenci jmenovaných nástrojů hlídá `instructions.test.ts`.
- **2 Zastaralý most:** při startu (v pokynech), v `app_list`, `app_use`, `project_open` a `project_newFromTemplate` pole
  `update` {problem, tellUser}: složka mostu za `origin/main` (formát dat nebo přes 30 změn jádra a mostu), okno se starým
  mostem nad novou složkou (stačí restart), jiný formát připojené stránky. Bez sítě, nic neaktualizuje (`freshness.ts`).
- **3** `command_find` (i `guide`) jde bez projektu.
- **4 Které okno volá:** složka projektu od Claude Code (`CLAUDE_PROJECT_DIR`) místo složky procesu (`system32`)
  a `app_list {label}` = čemu se AI v okně věnuje; obojí v tlačítku nabídky Připojit AI („BIM-light – pult recepce“).
- **Hledání** (`command-search.ts`, `command-words.ts`): slova v různých tvarech, slovesa, názvy příkazů a popisy
  parametrů; „kopírovat“, „zrcadlit“, „otočit“, „polička“ dřív nevrátily nic. `sheet.place` v popisu neměl 3D pohled.
- **Chyby, které mohly škodit:** po odpojení programu šel další zápis potichu do dřív otevřeného souboru (teď
  `disconnected`, dokud AI nezavolá `app_use` / `project_open`); uložení přepsalo soubor, který mezitím uložilo jiné okno
  (`changed-on-disk`); `drawing_render {path}` přepsal cizí obrázek (jen s `overwrite`); po zavření Claude Code most
  s připojeným programem běžel dál a držel port (teď skončí a stránku odpojí).
- **Odpovědi:** zápis beze změny vrací `unchanged`; `command_run` u dotazů `fields`, `limit`, `offset`; `template_update`
  a `project_newFromTemplate` nevypisují shodné položky; neznámý parametr vypíše, které jdou; překlep v parametru nástroje
  mostu se odmítne (dřív se ignoroval); pád nástroje je chyba `exception`.
- **MCP anotace:** `destructiveHint` a `openWorldHint` u všech nástrojů (bez uvedení by podle specifikace platily za
  ničivé a s přístupem na internet); `clipboard_saveFile` a `app_use` už nejsou „jen čtení“.
- **Závislosti:** SDK 1.32.3, ws 8.23.4, `npm audit fix`; zbylé nálezy jsou jen v nástrojích sestavení webu (`@preact/preset-vite`).
- Bezpečnost beze změny: most poslouchá jen na 127.0.0.1, kontroluje adresu stránky (Origin), spojení otevírá uživatel.
  Texty z projektu a PDF jsou v pokynech označené jako data.

### Port mostu naživo na požádání, 20 portů (2026-12-09, hlášení: šesté okno Claude Code se nepřipojilo)

- Most při startu port neotevírá (`packages/mcp/src/live-port.ts`): otevře ho první nástroj `app_*` (app_list
  „volá“, app_use…); bez stránky ho po 2 min zavře, po odpojení poslední stránky taky po 2 min (čas na nové
  připojení); připojená stránka ho drží. Okna, která jen programují a testují, žádný port nedrží.
- Porty 17321–17340 (20), pořadí nejdřív 17321–17325 (starší stránka je najde); protokol beze změny (verze 1).
  Stránka zkouší všechny najednou (`probeAll`): změřeno v Chromiu na Windows – most odpoví do ~20 ms, zavřený
  port hlásí chybu až za 1–5 s, proto hledání končí 0,4 s po prvním volajícím mostu, nejpozději za 6 s (DS2-7).
- Všechny porty obsazené: `app_list › bridgeError` („všech 20 portů drží jiná okna Claude Code; zavři nebo
  archivuj okno…“), ne tiché `bridge: null`. `BIM_LIGHT_LIVE_PORTS` dál pro testy.
- Testy: `live-port.test.ts` (falešné hodiny), `stdio.test.ts` (skutečný port: zavřený do app_list),
  stránka `live-calling.test.ts` (most na 17335, mlčící porty nezdrží), e2e na portu 17335.
  **Všechna okna Claude Code je třeba jednou spustit znovu** (starý most drží port od startu).

### Celý registr pro AI: command_find / command_run (2026-12-09, hlášení uživatele: AI nezvětšila budovu a přepsala soubor .bim jako text)

- Změna rozhodnutí K0 schválená uživatelem: k sadě schodiště přibyly dva obecné nástroje sezení AI (soubor
  i program) – `command.find` {query?, area?, limit?} hledá v celém registru (bez dotazu oblasti s počty,
  s dotazem jméno, readOnly, popis a zkrácené parametry, přesné jméno úplné schéma a příklady) a `command.run`
  {name, args, dryRun?} spustí libovolný příkaz nebo dotaz registru stejnou cestou jako nástroje sady
  (kontrola schématu, diff + findings, dryRun, dávka = jeden krok Zpět, mimo dávku krok „AI: …“).
- Stránka (most naživo) přijme `command.find` / `command.run`; `command.run` spustí jen jméno z registru,
  jiné (soubory, `app.*`, kód) odmítne. Sada schodiště a opravy `stair.check` beze změny.
- Instrukce mostu zkrácené, nový odstavec: na cokoli mimo schodiště `command_find` + `command_run`, soubor .bim
  nikdy nepřepisovat jako text. Nápověda *Most k AI*: co AI umí mimo schodiště.
- Testy: jádro `ai-session/command-tools.test.ts`, scénář „zvětši budovu“ `ai/scenario-command-run.test.ts`
  (posun stěny, podlaha i strop jdou se stěnou, jeden krok Zpět), stránka `live-command.test.ts`, most
  `command-tools.test.ts` a `live.test.ts`, e2e `most-nazivo.spec.ts` (posun stěny v připojené stránce).
  Okna Claude Code je třeba spustit znovu (nový most).

### Soubor vs. připojený program (2026-12-09, hlášení uživatele: AI přidala schodiště do souboru, plátno beze změny)

- `project_open` / `project_newFromTemplate` při připojené stránce: soubor se otevře (neodmítá), výsledek nese
  `liveWarning` „Přepnuto na soubor; změny se v programu neukážou…“.
- `project_save` v režimu soubor: stránka se stejným projektem (GlobalId) dostane obsah souboru (`call` nástroje
  `app.reload`, není v sadě pro AI) a načte ho jako Soubor › Otevřít (verze „otevřeno“ v prohlížeči, nové
  sezení). Neuložené změny v programu = dotaz; Zrušit = nic se nemění, AI dostane `program › refused`.
  Výsledek `project_save › program` {reloaded, reason, tellUser}. Jiný projekt / starší stránka = rada
  Soubor › Otevřít. Během dávky AI nebo náhledu okna AI se nenačítá (`busy`).
- Stránka posílá v `hello` a `status` nepovinné `projectId`; protokol zůstal ve verzi 1.
- Instrukce mostu a popisy `project_open`, `project_save`, `project_newFromTemplate`: když je program připojený,
  pracuj v programu (`app_use`), soubor jen na výslovný pokyn.
- Fronta MV1209-1: po `app_use` a po vypršení 2 min most stránkám pošle `welcome` bez „volá vás“.
- Testy: protokol (jádro), most (`live-reload.test.ts`), stránka (`live-reload.test.ts`), e2e
  `most-nazivo.spec.ts` (varování, odmítnutí, načtení); e2e pomocníci rozděleni do `most-nazivo-helpers.ts`.
  Okna Claude Code je třeba spustit znovu (nový most).

### Výběr mostu „okno, které volá“ (2026-12-09, připomínka uživatele: čtyři tlačítka se stejnou složkou)

- `app_list` v okně, které ještě nepracuje ve stránce, zapne „volá vás“ na 2 minuty a vrátí `calling`
  {until, tellUser} – AI řekne uživateli „klikni Soubor › Připojit AI“.
- `welcome` má nepovinné `calling: true`; most ho pošle znovu i stránkám, které už u něj jsou (otevřená
  nabídka). Verze protokolu zůstala 1; starší most pole nemá = nevolá.
- Stránka: volající most je v nabídce první, tučně a „· volá vás“; jediný volající = připojení rovnou bez
  výběru (toast „AI připojena (…)“), i když se volání ozve až při otevřené nabídce. Most, který skončí, z nabídky zmizí.
- Most naživo startuje před stdio (první `app_list` zná port). `live-link.ts` rozdělen (`live-probe.ts`).
- Testy: protokol (jádro), most (`live-calling.test.ts`), stránka (`live-calling.test.ts`, `live-label.test.ts`),
  e2e M1 (připojení bez výběru); e2e se přeskočí, když testovací port drží most jiného okna.

### Výběr mostu při víc oknech Claude Code (2026-12-09, připomínka uživatele „jak poznám, který mám připojit“)

- Most posílá ve `welcome` složku okna (poslední část cesty, kde Claude Code běží) a čas spuštění; nepovinné,
  starší most bez nich funguje dál (jen port). Verze protokolu zůstala 1.
- Tlačítko v pruhu: „Claude Code · složka · od 10:42 · nejnovější · port 17323“; pruh po připojení
  „AI připojena (Claude Code · složka)“.
- `app_list` vrací `bridge` {port, folder, startedAt} – okno Claude Code uživateli řekne, které tlačítko je jeho.
- Testy: protokol (jádro), most (`live.test.ts`), stránka (`live.test.ts`, `live-label.test.ts`), e2e pruh.

### M2 most naživo – ověření snímkem (2026-12-08) – scéna `?ukazka=most-nazivo-snimek`

Návrh `docs/navrh-most-nazivo.md` etapa M2 (část 3, 4, Rozhodl Code 7).

- **`app_capture`** {target: active / plan / 3d / id pohledu, maxSize}: PNG plátna, jak ho vidí uživatel – 2D okno
  půdorysu překreslené hned (výběr, úchopy, kóty), 3D okno vykreslené na požádání a přečtené ve stejném snímku
  (bez trvalého `preserveDrawingBuffer`); delší strana nejvýš 1 600 px. Most vrátí obrázek MCP (`image`) a popis
  (druh, pohled, podlaží, měřítko, velikost, počet vybraných). Plátna se zapisují do `ai/live/live-surfaces.ts`.
- **`app_view`** {viewId, storey (id nebo název), mode 2d / 3d, zoomTo id / all} a **`app_selection`** {ids}:
  stejné funkce rozhraní jako myš, mění jen pohled a výběr (model ani Zpět ne); `ai/live/live-view.ts`.
- **`app_state › errors`**: chyby programu od připojení – hranice chyb, `console.error`, nezachycené výjimky
  a sliby (posledních 20 + `errorCount`; `ai/live/live-errors.ts`).
- **Pokyny mostu** (`packages/mcp/src/instructions.ts`): ověřovací smyčka – po každém zápisu `app_capture`
  a `app_state` (chyby), čísla z `stair_get` / `stair_check`, nejvýš tři kola oprav.
- **Testy:** popisy a příklady (`live-protocol.test.ts`, scénář `ai/scenario-live.test.ts`), most s falešnou
  stránkou – obrázek projde jako `image` (`mcp/src/live-capture.test.ts`), stránka – pohled, podlaží, 3D, výběr,
  rady snímku, chyby (`apps/web/src/ai/live/live-m2.test.ts`), hlídač obsluhy `app.*` ve stránce
  (`tools/ui-commands.test.mjs`), e2e: snímek 2D i 3D velikosti plátna a ne jedné barvy, podlaží, 3D, výběr,
  chyba z konzole v `app_state` (`e2e/most-nazivo.spec.ts`, testy souboru běží po sobě – stránka zkouší všechny
  porty). Nápověda *Most k AI*: oddíl „AI si výsledek prohlédne snímkem“.
- Opravy z kontroly: čekání na plátno časovačem (na skryté záložce rAF nepřijde), volání od mostu ve stránce
  po jednom (zápis nepředběhne rozpracovaný `app_view`), hranice chyb hlásí přes obecný hák (`setBoundaryReporter`).

### M1 most naživo – spojení a zápis v otevřeném programu (2026-12-08) – scéna `?ukazka=most-nazivo`

Návrh `docs/navrh-most-nazivo.md` (schválen uživatelem 2026-12-08 i s Rozhodl Code 1–7), etapa M1.

- **Most** (`packages/mcp`): server WebSocket (balíček `ws`) jen na 127.0.0.1, první volný port 17321–17325,
  přijme jen stránku ze známých adres (hlavička Origin, jinak 403); `hello` → `welcome` (jméno klienta MCP),
  jiná verze protokolu = `refuse`. Přepínač soubor / program (`router.ts`): nástroje `app_list`, `app_use`
  (jediná stránka se vybere sama, i bez otevřeného souboru), `app_state`; ostatní nástroje sady se v programu
  pošlou stránce (stejná jména a výsledky, kresba dál jako PNG); `project_open` s cestou přepne zpět na soubor;
  `project_save` a přenos `.bimmod` v programu jen poradí. Odpojení během volání = chyba `disconnected`.
- **Jádro:** typy a kontrola tvaru zpráv, porty a adresy na jednom místě (`ai-session/live-protocol.ts`), popisy
  nástrojů `app.*` a seznam, co stránka přijme (`live-tools.ts`); `AiSession` umí pracovat nad cizím editorem
  (`editor`), kroky Zpět s předponou „AI: “ (`stepPrefix`) a vrátit dávku (`abortBatch`).
- **Web:** *Soubor › Připojit AI* / *Odpojit AI*, klient WebSocket (`ai/live/live-link.ts`), pruh „AI připojena
  (Claude Code) · Odpojit“ / „AI upravuje projekt · Přerušit“ (při více mostech výběr); nástroje běží
  AiSession nad živým editorem (`ai/live/live-runner.ts`), `app_state` (`live-state.ts`): projekt, pohled,
  okna, výběr, nástroj, 10 kroků Zpět, dávka, počty. Zámek ručních úprav během dávky (`session/edit-lock.ts`:
  příkazy rozhraní, Zpět / Znovu, Nový / Otevřít; pohled ne), okno AI K6 a most se vylučují, Přerušit
  a odpojení dávku vrátí.
- **Testy:** protokol a sezení nad živým editorem (`ai-session/live-protocol.test.ts`), scénář
  `ai/scenario-live.test.ts`, most s falešnou stránkou bez sítě (`mcp/src/live.test.ts`), server – porty
  a Origin (`live-server.test.ts`), web – dávka, zámek, Přerušit, vyloučení s oknem AI, odpojení
  (`apps/web/src/ai/live/live.test.ts`), e2e stránka + spuštěný most + klient MCP (`e2e/most-nazivo.spec.ts`).
  Nápověda *Most k AI*: oddíl naživo a bezpečnost (localhost).

### K6b obrázek zpět AI, odolnost, průběh (2026-12-08) – scéna `?ukazka=schodiste-ai-okno&ai`

- Kresba z `drawing.render` jde AI jako **obrázek PNG** (canvas v prohlížeči, `ai/svg-png.ts`, delší strana nejvýš
  1 600 px) s popisem; AI si výsledek prohlédne a opraví sama. Když převod selže, dostane aspoň popis.
- Okno: „AI pracuje… kolo 3 / 12 · 25 s“, nástroje česky s kódem v závorce, cena celého rozhovoru; panel na výšku
  okna (náhled a rozhovor se posouvají, pole zadání a Potvrdit / Zahodit vždy vidět).
- Opravy z kontroly K6a: výjimka nástroje jde AI zpět jako chyba (rozhovor se nerozbije), výjimka při přehrání
  vrátí editor před dávku, po chybě API se další zpráva spojí s nezodpovězenou, Potvrdit po ruční změně projektu
  zapíše nad současný stav a řekne to. Testy `ai-k6b.test.ts`, e2e `okno-ai-k6b.spec.ts` (pomocník `ai-mock.ts`).

### K6a okno AI v aplikaci (2026-12-08) – scéna `?ukazka=schodiste-ai-okno&ai`

- Pravá lišta › **AI**: rozhovor, vlastní klíč k API Claude (Nastavení AI: klíč, model, strop kol), zadání slovy.
  AI pracuje nástroji registru (stejná sada jako most K0, sdílené popisy `ai-session/api-tools.ts` a pokyny
  `ai-session/instructions.ts`) nad **kopií** projektu; projekt se nemění.
- **Náhled dávky**: kresba půdorysu každého dotčeného schodiště (`drawing.render`), n × h × b, nálezy kontroly,
  seznam příkazů; **Potvrdit** = přehrání zápisů do projektu jako jeden krok Zpět (`replayWrites`, stejná id),
  **Zahodit** = beze stopy (AI se to dozví v dalším dotazu).
- Chyby API česky (neplatný klíč, limit, síť, kredit, přetížení), Přerušit, strop kol, odhad ceny dotazu.
- Jádro: záznam zápisů sezení (`WriteLog`), `Editor.withIds`, `batchPreview`; scénář `ai/scenario-stair-k6.test.ts`.
  Web: `apps/web/src/ai/` (klient SDK, smyčka nástrojů, stav, akce), `ui/ai/` (panel, nastavení, náhled), e2e
  `okno-ai.spec.ts` s náhradou API (žádný klíč ani síť v testech). Nápověda *Okno AI* (`zaciname/okno-ai.md`).

### K3b návrh z prostoru (2026-12-07)

- Sada mostu +1 nástroj (25): `stair.propose` – 3–5 variant tvaru pro prostor s hotovým voláním `stair_create`;
  pokyny AI: když uživatel tvar nezadá, navrhnout z prostoru; podlahy `auto`. Zkušební zadání
  `a-navrh-z-prostoru` – `npm run eval:ai` 19 / 19.

### K3a tvary z kresby a kolize (2026-12-07)

- Sada mostu +1 nástroj (24): `input.shapes` („ukázat místo popsat“ – co uživatel nakreslil 2D kresbou, uzavřenost,
  body, plocha, nad kterými stupni tvar leží); `stair.setStep` umí obrys stupně (`outline`, `shapeId`, `extend`
  + `round`, `lock`). `stair.check` hlásí kolize se stěnami a prostor dveří s opravami vyzkoušenými nanečisto
  (fronta K0-1); `stair.context` má `limit` 40 položek na skupinu (fronta K0-2). Pokyny AI doplněné.
- Zkušební zadání +3 (`eval/cases-k3.ts`): nástupní stupeň podle nakresleného tvaru (U4), kolize se stěnou
  a dveřmi, oprava u stěny nevede za líc – `npm run eval:ai` 18 / 18. Scénář `ai/scenario-stair-k3.test.ts`.

### K2 nástroje skladby (2026-12-07)

- Sada mostu +4 nástroje (23): `stairAssembly.library`, `stair.parts`, `stair.setAssembly`, `stair.setPart`
  (příklady v registru, `dryRun`); pokyny AI doplněné o skladbu. Zkušební zadání +3 (`eval/cases-k2.ts`): Z3 dva
  středové pásy, Z1 s obkladem upraveným zvlášť, zakončení desky – `npm run eval:ai` 15 / 15.

### K0 most k AI (2026-12-07) – scény `?ukazka=schodiste-ai-hala`, `schodiste-ai-hala-l`

- **Balíček `packages/mcp`** – MCP server (oficiální SDK `@modelcontextprotocol/sdk`, stdio): otevře soubor
  projektu (`.bim`, JSON jako ukládá web), drží model v paměti, nástroje volají jádro přes registr, `project_save`
  zapíše soubor (přes dočasný soubor a přejmenování). K souborům sahá jen `src/files.ts`. Spuštění
  `npm run mcp`, zapojení `claude mcp add --scope user bim-light -- node <repo>/packages/mcp/bin/bim-light-mcp.mjs`.
- **Kurátorovaná sada (19 nástrojů)** z popisů registru (`core/src/ai-session/toolset.ts`): `project.open / save /
  summary`, `stair.context` (nový dotaz – výška k překonání, spodní líc stropu, desky s otvory, líce stěn, dveře
  a okna, místnosti, schodiště v okolí), `stair.get / check / create / update / delete / setFootprint /
  setDivision / setStep`, `railing.createOnStair`, seznamy typů a sad pravidel, `drawing.render`, `ai.batch`,
  `history.undo`. Každý nástroj má 2–3 příklady (`examples` v registru, test je ověří schématem), směry jako výčty.
- **Odpověď zápisu** (`AiSession`, `core/src/ai-session/`): rozdíl modelu (přibylo / ubylo / změněno po částech),
  souhrn schodišť (popis, výšky po ramenech) a nálezy kontroly – které přibyly, které zmizely, kolik zbývá.
  `dryRun: true` u každého zápisu: provede a vrátí (mark + rollback), model ani Zpět se nezmění.
- **`ai.batch`** begin / commit / rollback: celá dávka = jeden krok Zpět (squash), commit vrátí souhrnný rozdíl;
  Zpět a uložení uvnitř dávky se odmítnou.
- **`drawing.render`** (dotaz jádra) → SVG (`core/src/drawing/svg.ts`, pera a typy čar z tabulek jako web) → PNG
  v Node (`@resvg/resvg-js`, hotové binárky, bez kompilace): půdorys výřezu kolem schodiště 1:50 v jemné podrobnosti
  se všemi čísly stupňů a hlavními kótami (vnější rozměr, šířka ramene), řez v ose prvního ramene s kótou H.
- **Zkušební zadání** (`packages/mcp/eval/`): 12 zadání z U1, U2, U5 a zkušebních schodišť Z1, Z2 (C5); „hráč“
  volá jen nástroje mostu jako klient MCP; `npm run eval:ai` a test `eval.test.ts` (v CI). Postup s AI ručně.
- **Testy:** sada a příklady, rozdíl a nálezy, nanečisto, dávka = jeden krok Zpět (`ai-session/session.test.ts`),
  SVG (`drawing/svg.test.ts`), scénář AI `ai/scenario-stair-k0.test.ts`, most (`bridge.test.ts`), skutečný
  stdio klient (`stdio.test.ts`). CI: typecheck, lint i testy zahrnují `packages/mcp`.

## Běhy s AI

| Datum | Model | Prošlo napoprvé | Co AI pokazila / změna pokynů |
|---|---|---|---|
| – | – | – | zatím neproběhl (uživatel) |

## Rozhodl Code (k potvrzení)

1. Jména nástrojů v MCP mají `_` místo tečky (`stair_create`) – MCP povoluje jen `[a-zA-Z0-9_-]`; opravy ze
   `stair.check` dostanou navíc pole `tool` s tímto jménem.
2. Sada obsahuje i `stair.update`, `stair.delete` a seznamy typů / sad pravidel: opravy kontroly je volají a AI
   musí znát platná `typeId` a `rulesetId`.
3. `dryRun` = provést, změřit, vrátit (mark + rollback): smaže Znovu (Redo), Zpět zůstane.
4. Otevřená dávka brání uložení i otevření jiného souboru (potvrdit nebo zahodit). Neuložené změny brání
   otevření jiného souboru, dokud AI neuloží nebo nepošle `discard: true`.
5. `project_open` s `create: true` nepřepíše existující soubor a zapíše hned; `sample` založí soubor z ukázky
   (recept z `samples/`). Cesta musí být úplná, přípona `.bim` nebo `.json`. Uložit jako do existujícího
   souboru jen s `overwrite` a jen když ten soubor je projekt BIM-light (jiný `.json` nikdy).
6. Šrafy v obrázku jen plnou výplní barvy materiálu (vzor šrafy v SVG až s exportem výkresu).
7. Obrázek kreslí pracovní kopie pohledu (`__ai_render__`) s jemnou podrobností a čísly všech stupňů; projekt ani
   jeho pohledy se nemění. Řez míří ke středu schodiště, hloubka pohledu = dosah schodiště.
8. Server běží přes `tsx` (jádro používá zápis TypeScriptu, který Node bez kompilace neumí); obrázek přes resvg
   se systémovým písmem (bez písma je kresba bez textů).
9. Zkušební „hráč“ vybírá opravy kontroly bez změny stopy, změnu stopy až nakonec (jako pokyn AI: půdorys jen
   po potvrzení).

10. Okno AI pracuje nad kopií modelu a Potvrdit **přehraje** zaznamenané příkazy do projektu se stejnými id
    (`Editor.withIds`) jako jeden krok Zpět – žádný nový příkaz „vlož model“, každá změna jde dál přes registr
    (základ 6). Když se projekt mezitím změnil a přehrání selže, nic se nezapíše a okno to řekne.
11. Sada okna je sada mostu bez `ai.batch` a `history.undo` (dávku a Zpět řídí okno: Potvrdit / Zahodit).
12. Okno je sekce pravého panelu (vzor Autodesk Assistant / Archicad AI Assistant – panel vedle výkresu), ne
    plovoucí okno; `?ai` v adrese ho otevře.
13. Klíč: `localStorage` pod předponou `bim-light-secret.` (nemaže ho Obnovit rozhraní ani bezpečný start), volba
    „nepamatovat“ = jen do zavření stránky; v okně jen zkrácený (`sk-ant-…abcd`), tlačítko Smazat klíč. Do
    projektu, exportu, logu ani adresy se nedostane (hlídá test zdrojů `ai-settings.test.ts`).
14. Modely: Claude Opus 5.5 (výchozí, nejlepší výsledky) a Sonnet 5.5 (levnější); effort `high`, `max_tokens`
    16 000, bez streamování (odpovědi jsou krátké, nástroje vrací jádro); záložní model při přetížení (`fallbacks`)
    zapnutý; mezipaměť promptu (pokyny + nástroje ≈ 18 tisíc tokenů se platí jednou za 5 minut).
15. Strop 12 kol na dotaz (nastavitelný 3–40); po stropu zůstane rozpracovaný náhled a AI jde říct „pokračuj“.
16. Ke každému dotazu jde AI řádek „Kontext aplikace“ (aktivní podlaží, vybrané prvky), aby „v tomto otvoru“
    šlo najít bez dotazu.
17. Po Potvrdit rozhovor pokračuje nad novou kopií (AI ví, co se zapsalo); Nový rozhovor začne načisto.
18. Cena dotazu je odhad z ceníku (vstup, výstup, mezipaměť); přesná čísla jsou v Claude Console. Cena
    rozhovoru se počítá cenou právě zvoleného modelu.
19. Obrázek pro AI: PNG z canvasu, bílé pozadí, delší strana nejvýš 1 600 px (víc obrázek nezlepší, ≈ 2 000 tokenů).
20. Potvrdit po ruční změně projektu během návrhu: neblokuje se (zamknout projekt by zdržovalo; návrh se použije na
    současný stav); příkazy, které už nesedí, dávku celou odmítnou, jinak se zapíše s upozorněním v okně.
21. Během běhu AI zůstává projekt ovladatelný (AI pracuje na kopii); okno ukazuje kolo a čas, Přerušit platí hned.

## Rozhodl Code – most naživo M1 (k potvrzení)

22. *Připojit AI* není příkaz registru (model nemění, jako Otevřít / Uložit – `ui/project/actions.ts`); je
    v nabídce Soubor. Pravidlo základu 15 platí pro zápisy, ty jdou dál jen registrem.
23. Povolené adresy stránky: `http://localhost:5173` (vývoj), `http://localhost:4317` (náhled sestavení a e2e)
    a `https://smatli42-cmd.github.io`; adresa s cestou nebo podobná doména se odmítne.
24. Běží-li víc mostů (víc oken Claude Code), pruh nabídne výběr podle portu; při jednom se stránka připojí
    rovnou. Proměnná `BIM_LIGHT_LIVE_PORTS` mostu je jen pro testy (e2e nepotká most uživatele).
25. „Při jedné stránce se vybere sama“ (RC 5): když AI zavolá nástroj sady bez otevřeného souboru, nebo
    `app_state`, a připojená je právě jedna stránka. S otevřeným souborem rozhoduje `app_use` / `project_open`.
26. Zámek během dávky brání i Zpět / Znovu, odchodu z projektu (Nový, Otevřít, Poslední) a spuštění lekce
    (cvičný projekt by vyměnil model pod dávkou); hláška řekne
    „Přerušit v pruhu nahoře“. Výběr, nástroje bez zápisu a pohled jdou dál.
27. Po Přerušit dostane AI při dalším zápisu chybu `aborted` (jednou), aby věděla, že dávka je pryč; čtení jde.
28. Okno AI K6 s čekajícím náhledem (nebo během běhu) = zápisy mostu se odmítnou `busy`, čtení jde; dávka mostu
    = okno AI zprávu nepošle a Potvrdit se odmítne s hláškou zámku (RC 3).
29. `clipboard_saveFile` / `pasteFile` v programu zatím jen poradí (režim souboru) – přenos `.bimmod` naživo
    až podle potřeby.
30. Rozpracovaná operace nástroje skončí po každém zápisu AI (jako po Zpět – `historyChanged`).

## Rozhodl Code – výběr mostu (k potvrzení)

39. Okno se pozná podle složky a času spuštění mostu, ne podle názvu session – ten most od Claude Code nedostane.
    „Nejnovější“ se ukáže, jen když čas znají všechny (aspoň dva) mosty – starší most bez času mohl běžet později; čas místně, jiný den i s datem.
40. Scéna ani krok AI scénáře se nepřidaly: výběr mostu potřebuje běžící Claude Code, ukázka by ho nenahradila;
    `app_list › bridge` hlídá test mostu.

41. „Volá“ zapne `app_list` (žádný nový nástroj): AI ho volá jako první krok vždy, takže uživatel jen napíše
    „připoj se k BIM-light“. Volá se, dokud okno nepracuje ve stránce (`app_use` nebo samovýběr volání vypne),
    platnost 2 minuty. Opakované `welcome` místo nové zprávy – starší stránka ho ignoruje.
42. Nabídka se znovu neskenuje: stránky s otevřenou nabídkou drží spojení se všemi mosty, takže volání dostanou
    hned novým `welcome`. Dva volající najednou = výběr (volající první).

## Rozhodl Code – celý registr pro AI (k potvrzení)

49. Obecný přístup jsou dva nástroje, ne ~460 nástrojů v seznamu MCP: seznam by klient nesl v každém promptu
    a AI by v něm hůř vybírala. Sada schodiště zůstává (pečlivé popisy a příklady), opravy `stair.check` jen z ní.
50. `command.find` hledá i česky: kmeny slov → oblast (stěn → wall, desk / podlah / strop → slab, podlaž →
    storey, místnost → room, okn / dveř → opening…); bez diakritiky; výchozí 12 výsledků, nejvýš 40. Zkrácené
    schéma = řádek na parametr (typ, výčet, vnořené klíče s * u povinných, začátek popisu).
51. `command.run` odmítne nástroje sezení (`ai.batch`, `history.undo`) s radou volat je přímo; jméno mimo
    registr (`project.open`, `app.*`, cokoli) = `unknown-tool` s pěti nejpodobnějšími jmény. `dryRun` je vedle
    `name`, ne v `args` (args jdou beze změny do schématu příkazu).
52. Okno AI v aplikaci (K6) obecné nástroje nedostane (`sessionTools: []`) – pracuje s náhledem a sadou
    schodiště; rozšíření jen na pokyn uživatele.
53. `command_run` má v seznamu MCP `destructiveHint` (může mazat). Výsledek `command_run` s `drawing.render`
    je obrázek PNG jako u `drawing_render`.
54. Ve stránce se `command.find` a `command.run` s dotazem počítají za čtení: jdou i při náhledu okna AI a po
    Přerušit (jako dotazy sady).
55. Nová scéna se nepřidala (jako 40 a 47): chování potřebuje běžící most; zkouší se na `?ukazka=most-nazivo`.
    MV1209-2 až -4 jsem nevzal – týkají se výběru a načítání stránek, ne registru; zůstávají ve frontě.

## Rozhodl Code – kontrola mostu (k potvrzení)

61. Podrobnosti pokynů vrací nástroj `guide`, ne zdroje (resources) MCP: nástroj AI volá sama, zdroje čte Claude Code
    hlavně na zmínku uživatele.
62. Stáří mostu se bere z `origin/main`, jak ji složka zná; most sám nic nestahuje ani neaktualizuje (návrh 1 v `navrh-mcp-2.md`).
63. Po odpojení se nová stránka nevezme sama (může v ní být jiný projekt) – až `app_use`. Neuložené změny souboru z doby
    před připojením programu uloží `project_save` i po odpojení.
64. Obrázek, který uložil tento most, smí při další kontrole přepsat bez `overwrite`; cizí ne.
65. Stránka při hledání posílá `choosing: true` a za připojenou platí až po prvním `status` (fronta MV1209-2); protokol
    zůstal ve verzi 1, starší stránka i most fungují dál.

## Rozhodl Code – port na požádání (k potvrzení)

56. Port otevírá každý nástroj `app_*` (i app_state, app_capture); práce se souborem ho neotevře. Uživatel tedy
    nejdřív napíše v okně „připoj se k BIM-light“, pak klikne Připojit AI – samotné kliknutí bez AI okno nenajde.
57. Nečinnost = 2 min (jako „volá vás“), po app_list i po odpojení; zavření portu ukončí i „volání“.
58. Hledání ve stránce: konec 400 ms po prvním volajícím mostu („volá vás“; stihnou odpovědět i ostatní); když
    odpověděl jen nevolající, čeká se na všechny porty, nejdéle 6 s (fronta DS2-7: volající, kterého prohlížeč
    zdržel, by jinak přišel pozdě a stránka by se připojila jinam). Hledání bez volajícího je tím delší.
59. MV1209-2 (stránka ve výběru se počítá za připojenou) jsem nevzal – mění zápis stránky ve všech testech mostu;
    zůstává ve frontě. MV1209-3 až -5 se portu netýkají. Scéna nová není (jako 55): zkouší se na `?ukazka=most-nazivo`.

60. Trpělivé hledání (fronta DS2-6, pád CI #455 a #467): příčina je zdržování nových spojení WebSocket
    v Chromiu (náhodně až 5 s; napoprvé jen poslední porty, po neúspěšném hledání všechny), s limitem 2 s se
    poslouchající most nenašel a nepomáhalo ani nové kliknutí. Bez nálezu teď pokus čeká 6 s a opakuje se
    s rostoucí pauzou (nové pokusy do 10 s), „nenalezen“ se hlásí až potom; **Zrušit** hledání opravdu ukončí.
    E2E vidí jen svůj most (port 17335–17340 podle souběžného běhu).

## Rozhodl Code – soubor vs. program (k potvrzení)

43. Týž projekt = shoda GlobalId projektu (`project.id`), ne názvu – název „Nový projekt“ mají skoro všechny
    projekty. Stránka bez `projectId` (starší) se nenačítá, AI dostane radu Soubor › Otevřít.
44. Načtení po uložení jde do všech stránek s týmž projektem (fronta MV1209-4); stránka s jiným názvem souboru
    (kopie z Uložit jako má stejné GlobalId) si nechá svůj. Stránka načtená před 28. 12. název neporovnává. Režim mostu zůstane „soubor“ (AI si soubor
    zvolila), varování ji posílá do `app_use`.
45. Dotaz na neuložené změny je `window.confirm` jako u ostatních odchodů z projektu; most čeká na odpověď až
    5 minut, ale OK po víc než 60 s od uložení (limit klienta MCP) už nic nenačte a poradí Soubor › Otevřít – AI
    mohla soubor mezitím uložit znovu (fronta MV1209-3). Rozpracovaná práce zůstane ve verzích v prohlížeči (průběžné uložení před načtením).
46. Po načtení se odkaz na soubor nepřenáší (most posílá jen jméno, ne cestu): první Ctrl+S = Uložit jako,
    nic cizího se nepřepíše. Bez kontroly „kopie projektu“ (Otevřít ji dělá) – jde o týž projekt, který AI
    uložila. Změní-li se program mezi dotazem a načtením (úprava, dávka), nenačte se (`changed`).
47. Nová scéna se nepřidala (jako 40): chování potřebuje běžící most; hlídá ho test mostu a e2e.
48. MV1209-2 (stránka ve výběru se počítá za připojenou) jsem nevzal – mění, kdy most stránku vidí, a tím
    všechny testy mostu; zůstává ve frontě.

## Rozhodl Code – most naživo M2 (k potvrzení)

31. `app_view` a `app_selection` nejsou příkazy registru jádra (model nemění, jako posun a zoom) – „registr
    příkazů rozhraní“ zatím v aplikaci není. Obsluha je v jedné tabulce stránky (`live-runner.ts › UI_TOOLS`)
    a volá stejné funkce jako myš (Obsah › pohled, záložka 3D, výběr kliknutím, přiblížení); hlídač
    `tools/ui-commands.test.mjs` ověří, že každý nástroj `app.*`, který stránka přijímá, má obsluhu.
32. `app_capture` pohled nemění: když cíl není vidět (3D zavřené, pohled v žádném okně), vrátí chybu s radou
    `app_view` – snímek je to, co vidí uživatel, a přepnutí by ho překvapilo.
33. `preserveDrawingBuffer` z 3D okna odstraněn (byl tam trvale, nic jiného ho nepotřebovalo); snímek volá
    `renderNow` a čte plátno ve stejné úloze. Celé e2e prošlo beze změny.
34. Snímek má bílý podklad tam, kde je plátno průhledné; `maxSize` 200–1 600 px.
34a. (2026-12-31) Snímek i `app_view` umí řez. Na skryté záložce se nečeká časovačem (`platform/hidden-tab.ts`). Volání
    nese `until`: co do vypršení času nezačalo, stránka zahodí, ať se zápis neprovede dvakrát.
35. Chyby se zapisují jen během připojení (při připojení se vynulují): posledních 20, zpráva zkrácená na
    400 znaků, celkový počet `errorCount`; hranice chyb zapisuje sama (její výpis do konzole se nezdvojí).
36. `app_view` dělá kroky v pořadí viewId → storey → mode → zoomTo; `storey` přijme id i název (bez ohledu na
    velikost písmen) a otevře půdorys podlaží, který už je v některém okně, jinak první pohled podlaží.
37. `zoomTo` v půdorysu počítá obálku z kresby pohledu (primitiva prvku) – funguje pro všechny druhy (Home jen
    pro stěny); prvek mimo pohled = `not-in-view`. Ve 3D kamera na obálku těles prvků, `all` = jako při otevření.
38. `app_selection` vybere i prvek jiného podlaží (jako výběr ve 3D), neznámé id vrátí v `missing`; nástroj
    zůstane (výběr přes API nemění nástroj – Archicad).

## Rozhodl Code – dotazy mostu (fronta 42-2, MV1209-5; k potvrzení)

69. Čtení má vlastní nástroj `query_run` (`readOnlyHint`), protože `command_run` umí i mazat a klient ho smí nechat
    potvrdit pokaždé. Most ho převede na `command.run`, takže funguje i se starší stránkou; zápis a export PDF odmítne.
70. Dotaz s `dryRun: true` je chyba s radou, ne tiché spuštění. `project.info › counts` má všechny druhy prvků, i nulové.

## Otevřené

- **Most naživo M3** (zkouška se skutečnou AI v otevřeném webu, výsledek do tabulky Běhy s AI) – na pokyn
  uživatele. Snímek celé obrazovky programu (panely, dialogy) zatím ne – jen plátno.
- Běh zkušebních zadání se skutečnou AI (Claude Code) – výsledek do tabulky výše; opakovaná chyba = změna pokynů
  (`packages/mcp/src/instructions.ts`) nebo popisu nástroje.
- Kontrola nevidí schodiště za lícem stěny – oprava „prodloužit rameno“ může vést do zdi (fronta K0-1, K3).
- `stair.context` bez `region` vrátí celé podlaží (fronta K0-2).
- `stair.context` zatím neříká, kde je nástup / výstup vůči dveřím (průchodná výška nad dveřmi až v K3).
- Okno AI: ukládat rozhovor s projektem? (teď platí do zavření stránky); streamování textu odpovědi.
- `most-samo.spec.ts` na vytíženém počítači kolísá (2026-12-31): požadavku vyprší 60 s, na čistém `main` 2 z 12 běhů,
  s opravou snímků 3 z 12; jednou se stránka ohlásila jako `app-2` místo `app-1` (jen s opravou, příčina neověřena).
- Běh okna AI se skutečným klíčem (uživatel) – výsledek do tabulky Běhy s AI.
- Další nástroje mostu podle etap K1–K3 (štítky, vazby k hraně, kontrola kolizí); obrázek 3D až s 3D v jádře.

## Rozhodl Code – připojení samo (pokyn uživatele 2026-12-28, podrobnosti k potvrzení)

66. **Mění zásadu** „spojení otevírá jen uživatel, nikdy samo“ (`navrh-most-nazivo.md` část 2 a 4) podle pokynu uživatele
    2026-12-28 „potřebuji, aby to fungovalo bez mých zásahů“: souhlas dá jednou kliknutím *Připojit AI*, dál se
    spojení obnovuje samo. Zůstává: jen 127.0.0.1, kontrola adresy stránky, pruh „AI připojena“, Přerušit, Odpojit.
67. Okno se pozná podle složky bez popisu práce za „ – “ a musí volat; most bez složky se nepamatuje. Záložka se pozná
    podle GlobalId projektu; po Nový / Otevřít v připojené stránce platí povolení pro nově otevřený projekt.
    Pamatuje se jedno, naposledy ručně připojené okno.
68. Ukázka z adresy dostane při každém načtení nové GlobalId, proto se po načtení sama nepřipojí.
