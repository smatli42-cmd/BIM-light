# Návrh – most k AI naživo: AI pracuje v otevřeném programu a ověří, co udělala

Stav: **schváleno uživatelem 2026-12-08** (i Rozhodl Code 1–7; zapsáno 2026-12-08 na pokyn uživatele „zapiš návrh“). Navazuje na most K0
(`STAV-ai.md`, `napoveda/zaciname/most-k-ai.md`) a okno AI K6. Etapy M1–M3 níže.

**Proč:** dnešní most pracuje jen se souborem `.bim` mimo program. AI dostane kresbu z jádra (SVG → PNG), ale
nevidí, co je v programu: jak se prvek kreslí na plátně, ve 3D, co je vybrané, jestli program hlásí chybu.
Uživatel to zná z MCP pro 3ds Max, který pracuje v běžícím Maxu a po každém kroku si udělá snímek viewportu.

## 1. Jak to dělají jiné programy (průzkum praxe)

- **3ds Max MCP** (instalace u uživatele, `C:\Program Files\3dsmax-mcp`): v Maxu běží posluchač
  (`mcp_server.ms`), MCP server s ním mluví přes **pojmenovanou rouru** (místní kanál mezi dvěma programy).
  Instance Maxu se hlásí, AI si vybere (`list_max_instances`, `select_max_instance`). Ověření: `capture_viewport`,
  `capture_screen`, `capture_multi_view` (snímky) a dotazy na scénu. Příkaz běží v otevřené scéně, Zpět v Maxu.
- **Blender MCP** ([ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp)): doplněk v Blenderu otevře
  místní soket, MCP server se k němu připojí; nástroje `get_scene_info`, `get_object_info`,
  `get_viewport_screenshot`. Stejný vzor: program je „posluchač“, AI se dívá snímkem.
- **Revit MCP** (komunitní doplňky): doplněk v Revitu poslouchá na místním portu, změny jdou v transakci
  Revitu (= jeden krok Zpět), dotazy vrací prvky aktuálního pohledu.
- **Figma** ([cursor-talk-to-figma-mcp](https://github.com/grab/cursor-talk-to-figma-mcp)): webový / desktopový
  program nemůže sám poslouchat, proto **plugin ve Figmě se připojí přes WebSocket** k místnímu serveru
  a MCP server přes něj posílá příkazy; připojení spustí uživatel v pluginu (kanál). Oficiální Dev Mode MCP
  Figmy běží jako místní server v desktopové aplikaci. Nejbližší vzor pro nás – BIM-light je webová stránka.
- **Prohlížeč obecně** ([Playwright MCP](https://github.com/microsoft/playwright-mcp),
  [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp)): AI ovládá celý prohlížeč
  (klikání, snímky, konzole). Hodí se na test rozhraní, ne na práci s modelem – nezná příkazy a data programu.

**Závěr:** standard je „program se připojí k místnímu serveru AI, příkazy běží v otevřeném projektu se Zpět,
ověření = dotaz na stav + snímek obrazovky programu“. U webu spojení otevírá stránka (WebSocket), jako Figma.

## 2. Jak to bude fungovat pro uživatele

1. Most je zapojený v Claude Code jako dnes (`claude mcp add … bim-light …`), nic dalšího se neinstaluje.
2. V BIM-light: **Soubor › Připojit AI** (i na webu GitHub Pages). Stránka najde běžící most a připojí se;
   nahoře se ukáže pruh **„AI připojena (Claude Code) · Odpojit“**.
   - Chrome se při prvním připojení z webu zeptá na **přístup k místní síti** – jednou povolit. Lokální verze
     (`npm run dev`) se neptá.
3. V Claude Code napíšu úkol bez cesty k souboru („v otevřeném projektu udělej schodiště do haly“). AI pracuje
   v projektu, který mám otevřený – změny vidím hned na plátně.
4. AI si po zápisu **udělá snímek** a přečte stav programu, porovná se zadáním a případně opraví (nejvýš tři
   kola, jako dnes). Celá úprava podle jedné věty = **jeden krok Zpět**.
5. Během úpravy AI je projekt pro ruční úpravy zamčený (pruh „AI upravuje projekt · Přerušit“); Přerušit =
   vrátit vše, co AI v dávce udělala. Pohled (posun, zoom, přepnutí podlaží) jde dál.
6. Práce se souborem zůstává (`project_open` s cestou) – bez prohlížeče, pro dávky a pro testy v CI.

## 3. Nástroje mostu naživo

Stávající nástroje (schodiště, `project_summary`, `stair_check`, `drawing_render`, `ai_batch`, `history_undo`…)
mají stejná jména a stejné výsledky; liší se jen, **kde běží** – v souboru, nebo v otevřeném programu.

Nové nástroje:

| Nástroj | Co dělá |
|---|---|
| `app_list` | připojené stránky BIM-light: název projektu, adresa, verze programu, zda je obsazená dávkou |
| `app_use` {appId} | pracovat v této stránce (při jedné připojené se vybere sama); `project_open` přepne zpět na soubor |
| `app_state` | aktivní pohled, podlaží, styl, měřítko, 2D / 3D; výběr (id, druh, název); nástroj; otevřená okna a panely; poslední kroky Zpět; neuložené změny; chyby programu od připojení (hranice chyb, konzole) |
| `app_capture` {target?, maxSize?} | **snímek plátna**, jak ho vidí uživatel (výběr, úchopy, kóty, 3D): `active` / `plan` / `3d` / id pohledu; PNG, delší strana nejvýš 1 600 px |
| `app_view` {viewId?, storey?, mode?, zoomTo?} | přepnout pohled / podlaží / 2D–3D a přiblížit na prvky, aby si AI mohla výsledek prohlédnout (mění jen pohled, ne model) |
| `app_selection` {ids} | vybrat prvky (aby uživatel viděl, o čem AI mluví, a snímek ukázal úchopy) |

- Zápisy do modelu jdou dál jen příkazy registru (základ 6); `app_view` a `app_selection` jsou příkazy rozhraní
  ze stejného registru UI jako myš (základ 15, hlídá `tools/ui-commands.test.mjs`).
- Klikání myší a psaní do rozhraní most **nedělá** – na test rozhraní je Playwright (e2e) a vestavěný prohlížeč
  Claude.

## 4. Technické řešení

```
Claude Code ──stdio──► most (Node, packages/mcp) ──WebSocket 127.0.0.1:17321──◄ stránka BIM-light (apps/web)
                         │ soubor .bim (dnes)                                     │ editor, registr, plátno
```

- **Most = server, stránka = klient.** Stránka poslouchat nemůže, proto se připojuje ona (jako Figma plugin).
- **Port:** most zkusí 17321–17325 a vezme první volný (víc oken Claude Code najednou); stránka při
  *Připojit AI* zkusí všech pět a ukáže, co našla (obvykle jeden most → připojí se rovnou).
- **Protokol:** JSON zprávy `{id, tool, args}` → `{id, ok, data | error}`; první zpráva stránky `hello`
  (verze protokolu, verze programu, `SCHEMA_VERSION`, název projektu). Typy protokolu v jádře
  (`core/src/ai-session/live-protocol.ts`, bez DOM), přenos jen v `apps/web` a `packages/mcp` (základ 9, 13).
- **V programu** běží nástroje stejným `AiSession` a registrem jako okno AI K6 (`apps/web/src/ai/`), ale nad
  živým modelem editoru: `ai_batch begin` = začátek skupiny Zpět, `commit` = jeden krok Zpět, `rollback` = vrácení.
  Zápis mimo dávku = samostatný krok Zpět s názvem „AI: …“.
- **Snímek:** 2D plátno `toDataURL` po překreslení; 3D (WebGL) vykreslit snímek na požádání a přečíst ve stejném
  snímku (bez trvalého `preserveDrawingBuffer`, který zpomaluje). Zmenšení na 1 600 px jako `ai/svg-png.ts`.
- **Most v Node:** server WebSocket z balíčku `ws` (Node 22 umí jen klienta). Přepínač „soubor / program“
  v `Bridge` – nástroje sady se buď volají na `AiSession` souboru, nebo se pošlou stránce.

### Bezpečnost

- Server poslouchá **jen na 127.0.0.1** a přijme spojení jen ze známých adres stránky (hlavička `Origin`:
  `http://localhost:5173`, `https://smatli42-cmd.github.io`); cizí web se k mostu nepřipojí.
- Spojení otevírá **jen uživatel** (Soubor › Připojit AI), nikdy samo; pruh „AI připojena · Odpojit“ je vidět vždy.
  Volitelně trvalé povolení „připojit při startu“ v Nastavení (výchozí vypnuto).
- Stránka přijme jen nástroje sady mostu (seznam z registru), žádný kód ani přístup k souborům. Klíče se nepřenáší
  (AI je Claude Code uživatele, okno AI K6 s vlastním klíčem je oddělené).
- Nápověda *Most k AI*, oddíl Bezpečnost, se upraví: most nově sahá na místní síť (jen localhost).

## 5. Rozhodl Code (schváleno 2026-12-08)

1. Změny AI se v programu dějí **hned** (jako 3ds Max, Revit), ne v náhledu s Potvrdit jako okno AI K6 – jinak by
   snímek neukázal výsledek. Pojistka = dávka jako jeden krok Zpět a Přerušit.
2. Během dávky AI jsou ruční úpravy modelu zamčené, pohled ne (Revit: externí transakce blokuje úpravy).
3. Okno AI K6 a most naživo současně nepracují: když je otevřená dávka jednoho, druhý hlásí „projekt upravuje
   AI (most / okno)“.
4. `project_save` v živém režimu vrátí hlášku „ukládá program – Soubor › Uložit“; most na disk nesahá.
5. Více záložek s BIM-light: každá je samostatná položka `app_list`; AI pracuje v té, kterou vybere (`app_use`),
   při jedné se vybere sama.
6. Odpojení uprostřed dávky = rollback dávky v programu a chyba `disconnected` pro AI.
7. Pokyny mostu (`packages/mcp/src/instructions.ts`): po každém zápisu v živém režimu `app_capture` a `app_state`
   (chyby), čísla dál z `stair_get` / `stair_check`; nejvýš tři kola oprav.

## 6. Etapy

- **M1 – spojení a zápis naživo:** server WebSocket v mostu (porty, Origin, `hello`), Soubor › Připojit AI,
  pruh, `app_list`, `app_use`, `app_state`; nástroje sady nad živým modelem, dávka = krok Zpět, zámek, odpojení.
  Testy: protokol (jádro), most s falešnou stránkou (bez sítě), e2e: stránka + spuštěný most, AI-skript
  zapíše schodiště a `app_state` ho ukáže. Scéna `?ukazka=most-nazivo`, nápověda.
- **M2 – ověření snímkem:** `app_capture` (2D i 3D), `app_view`, `app_selection`, chyby programu do `app_state`,
  pokyny ověřovací smyčky. Testy: snímek není prázdný a má velikost, 3D snímek, e2e.
- **M3 – zkouška se skutečnou AI:** zkušební zadání z `packages/mcp/eval` v živém režimu (Claude Code + otevřený
  web), výsledek do tabulky Běhy s AI; úprava pokynů podle chyb.

Další nástroje (okna, stěny, desky) přibudou samy, jak se rozšíří sada mostu – živý režim je jen jiné místo běhu.

## 7. Otevřené

- Desktopová verze (Tauri) později: tam může most běžet přímo v aplikaci bez WebSocketu; protokol zůstane.
- Snímek celé obrazovky programu (panely, dialogy) – zatím jen plátno; rozhraní kontroluje e2e.
