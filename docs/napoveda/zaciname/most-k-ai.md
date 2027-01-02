---
id: most-k-ai
nazev: Most k AI – schodiště z Claude Code
oddil: Začínáme
poradi: 40
---
**Most k AI** je malý program (MCP server), přes který AI – například **Claude Code** – pracuje s tvým
projektem stejnými nástroji jako program sám: buď **naživo v otevřeném programu** (změny vidíš hned na
plátně), nebo se souborem `.bim` mimo program. Napíšeš větu („v tomto projektu udělej
schodiště…“), AI přečte okolí, zadá schodiště, nechá ho zkontrolovat podle ČSN, pošle ti **obrázek půdorysu
a řezu** a soubor uloží. Ten pak otevřeš tady přes *Soubor › Otevřít*. MCP (Model Context Protocol) je
dohodnutý způsob, jak AI volá nástroje cizího programu.

Nejlépe umí **schodiště** (vlastní sada nástrojů, etapa K0): AI nepočítá souřadnice stupňů, jen zadá stopu
(kde jsou ramena a podesty) a pravidla dělení – stupně spočítá program. Podrobnosti o schodišti:
[Schodiště](napoveda:schodiste). **Všechno ostatní, co jde udělat myší** (stěny, desky, podlaží, místnosti,
okna a dveře, střechy, kóty, pohledy, sady…), AI udělá přes obecné nástroje: `command_find` najde příkaz
programu a jeho parametry, `command_run` ho spustí – se stejnou kontrolou, rozdílem a krokem Zpět (čtení jde přes
`query_run`, které nic nemění a nemusíš ho potvrzovat). Např.
„zvětši budovu o metr doprava“: AI najde posun stěny, posune ji a desky, které stěnu sledují, jdou s ní.

## Jak na to

1. Na počítači s Claude Code mít stažený BIM-light (`git clone`, `npm install` – návod v README).
2. Jednou zapojit most do Claude Code (v příkazové řádce, cestu uprav podle sebe):
   `claude mcp add --scope user bim-light -- node D:/Claude/BIM-light/packages/mcp/bin/bim-light-mcp.mjs`
3. Spustit Claude Code (kdekoli) a napsat úkol s cestou k souboru, např.
   „Otevři D:/projekty/dum.bim a v 1.NP udělej přímé schodiště podél levé stěny haly, zábradlí na volné straně.“
4. Na zkoušku bez vlastního projektu: „Založ D:/zkouska/hala.bim z ukázky schodiste-ai-hala a udělej
   dvouramenné schodiště s mezipodestou, 18 stupňů.“ – ukázka [hala pro schodiště](ukazka:schodiste-ai-hala)
   (a [hala do L](ukazka:schodiste-ai-hala-l)) je i tady v programu.
5. Výsledný soubor otevři tady: *Soubor › Otevřít*.

## Jak na to – naživo v otevřeném programu

AI pracuje přímo v projektu, který máš otevřený, jako MCP pro 3ds Max nebo Blender: změny vidíš hned.

1. Most zapojený v Claude Code jako výše (nic dalšího se neinstaluje); Claude Code běží.
2. Nejdřív napiš ve svém okně Claude Code **„připoj se k BIM-light“** (AI zavolá `app_list`; teprve tím okno
   otevře spojení – okna, která program nepotřebují, žádný port nedrží). Pak tady *Soubor › Připojit AI*.
   Program najde most na tomto počítači (hledání samo zkouší asi 10 sekund, **Zrušit** ho ukončí) a nahoře se ukáže pruh
   **„AI připojena (Claude Code · složka) · Odpojit“**. Běží-li víc oken Claude Code, pruh nabídne, ke kterému se
   připojit: tlačítko ukáže složku okna, čas spuštění a port, např. „Claude Code · BIM-light · od 10:42 ·
   nejnovější · port 17323“. Po `app_list` most toho okna 2 minuty **volá**: v nabídce je první, tučně
   s „· volá vás“, a když volá jen on, program se k němu připojí sám bez výběru (i když nabídku už máš
   otevřenou). Když se do 2 minut nepřipojíš, most spojení zase zavře – stačí znovu „připoj se“. Za složkou může být krátký popis práce, který doplní AI („BIM-light – pult recepce“).
   Stránka od mostu dostane jen název složky (poslední část cesty), ne celou cestu; „nejnovější“ se
   ukáže, jen když čas znají všechny mosty.
   Chrome se u webové verze při prvním připojení zeptá na přístup k místní síti – povol.
3. V Claude Code napiš úkol **bez cesty k souboru**: „v otevřeném projektu udělej přímé schodiště podél levé
   stěny se zábradlím“. AI si najde připojený program (`app_list`, `app_use`) a pracuje v něm.
4. Během úpravy je pruh **„AI upravuje projekt · Přerušit“**: ruční úpravy a Zpět počkají, pohled (posun,
   zoom, podlaží, 3D) jde dál. **Přerušit** vrátí vše, co AI v této úpravě udělala.
5. Celá úprava podle jedné věty je **jeden krok Zpět** „AI: …“ – Ctrl+Z ji vrátí celou.
6. Ukládáš ty: *Soubor › Uložit*. Most na disk nesahá; AI ti to připomene.
7. **Odpojit** v pruhu (nebo *Soubor › Odpojit AI*) spojení ukončí; rozpracovaná úprava AI se přitom vrátí.

### Připojíš jednou, dál se připojuje samo

*Připojit AI* stačí kliknout **jednou**. Program si zapamatuje složku okna Claude Code a otevřený projekt; když
spojení skončí (zavřel jsi okno AI, začal nové) nebo stránku načteš znovu a otevřeš týž projekt, připojí se do
chvíle sám. Pruh „AI připojena“ je vidět vždy, **Přerušit** a **Odpojit** fungují stejně.

- Připojí se jen k oknu, které volá a má **stejnou složku**. K cizímu oknu, nebo když volají dvě okna téže
  složky, se samo nepřipojí – vyber ho přes *Připojit AI*.
- Z víc záložek se připojí jen ta s projektem, který byl připojený.
- **Odpojit** to vypne, dokud znovu neklikneš *Připojit AI*. Když AI zrovna připojená není, vypneš čekání přes
  *Soubor › Nepřipojovat AI samo*.
- Na záložce, kterou nevidíš, se zkouší méně často; po návratu na ni hned.
- Aby okno AI volalo pořád, ne jen 2 minuty po „připoj se“, přidej mostu proměnnou `BIM_LIGHT_LIVE_STAY=1`
  (`claude mcp add … --env BIM_LIGHT_LIVE_STAY=1 …`). Dej ji jen oknu, které pracuje v programu – port pak drží
  po celou dobu běhu.

Okno AI v programu ([Okno AI](napoveda:okno-ai)) a most naživo nepracují současně – když jeden upravuje
projekt, druhý počká. Zkus to na ukázce [Most naživo](ukazka:most-nazivo). Nástroj `app_state` dává AI stav
programu (projekt, pohled, výběr, nástroj, kroky Zpět a chyby programu od připojení).

### AI si výsledek prohlédne snímkem

Jako MCP pro 3ds Max: po každém zápisu si AI udělá **snímek plátna** a podívá se, jestli výsledek odpovídá
zadání; když ne, opraví ho (nejvýš tři kola, pak se zeptá tebe). Snímek vidíš i ty v Claude Code.

- `app_capture` – snímek toho, co vidíš: půdorys nebo řez v aktivním okně s výběrem, úchopy a kótami, nebo 3D okno
  (delší strana nejvýš 1 600 px). Když cíl není vidět (3D zavřené), AI dostane radu, jak ho ukázat.
- `app_view` – AI přepne pohled, podlaží, 2D / 3D a přiblíží na prvek, aby si ho prohlédla. Mění jen to, co
  program ukazuje – model ani Zpět ne. Můžeš si to pak přepnout zpět jako obvykle.
  Snímky jdou i ze záložky, která je zrovna schovaná za jiným oknem.
- `app_selection` – AI vybere prvky, o kterých mluví (jako klik myší); vidíš je zvýrazněné.
- `app_state › errors` – chyby programu od připojení (pád části rozhraní, chyba v konzoli); AI pozná, že
  program něco nezvládl, i když kresba vypadá dobře.
- `app_state › lateCalls` – změny, na které program neodpověděl včas (dlouhý výpočet), a jestli se provedly.
  Stejnou změnu most podruhé nespustí, dokud to není jasné, takže se v modelu neobjeví dvakrát.
- `app_log` – posledních 50 kroků programu. Když program spadne, AI z nich pozná, při čem skončil;
  `disconnects` řekne, kdy se stránka odpojila a na co AI čekala. Názvy ani rozměry z projektu v záznamu nejsou.

Typický postup: „v otevřeném projektu vyber schodiště, ukaž ho ve 3D a pošli mi snímek“, nebo „prodluž
schodiště o stupeň a zkontroluj to snímkem“. Zkus to na ukázce [Most – snímek](ukazka:most-nazivo-snimek).

## Co AI dostane

Sadu nástrojů pro schodiště a soubor (asi 40) a k tomu obecný přístup k celému registru programu
(`command_find`, `command_run`, `query_run` – asi 900 příkazů a dotazů, tytéž, které volá myš). Sada: soubor (`project_open`, `project_save`), přehled
(`project_summary`), okolí schodiště (`stair_context` – výška k překonání, spodní líc stropu, líce stěn,
dveře a okna, místnosti; u velkého projektu nejvýš 40 položek na skupinu), co jsi nakreslil 2D kresbou
(`input_shapes` – „ukázat místo popsat“: tvar stupně nakreslíš, AI ho předá jako `shapeId`), návrh tvaru
z prostoru (`stair_propose` – 3–5 variant s hotovým voláním, nic nezapíše), schodiště (`stair_get`, `stair_check`, `stair_create`, `stair_setFootprint`,
`stair_setDivision`, `stair_setStep`, `stair_update`, `stair_delete`), skladba a díly (`stairAssembly_library`,
`stair_setAssembly`, `stair_setPart`, `stair_parts`), zábradlí (`railing_createOnStair`),
obrázek (`drawing_render` – půdorys se všemi čísly stupňů a kótami, řez v ose prvního ramene), dávku
(`ai_batch`, `history_undo`), přenos výběru mezi soubory (`clipboard_saveFile`, `clipboard_pasteFile`)
šablony projektu (`template_list`, `template_saveAs`, `project_newFromTemplate` – [Šablony
projektu](napoveda:sablony-projektu); šablony má most ve složce Dokumenty/BIM-light/sablony) a převzetí
nastavení (`project_applyStandards` ze šablony nebo ze souboru `.bim` / `.bimtpl`, s `dryRun` jen přesný
náhled; `project_templateStatus` – má šablona změny?; `template_update` – nastavení projektu do šablony jako
nová verze – [Převzít nastavení](napoveda:prevzit-nastaveni)).

- **Kolize:** `stair_check` hlásí i zásah do stěny a do prostoru před dveřmi, s opravami vyzkoušenými nanečisto.
- **Každý zápis vrátí rozdíl a nálezy kontroly** – co přibylo a co zmizelo; oprava z `stair_check` je hotové
  volání, AI ho jen vybere.
- **Nanečisto:** každý zápis jde pustit s `dryRun: true` – AI uvidí výsledek, model se nezmění.
- **Dávka = jeden krok Zpět:** celou úpravu podle jedné věty dělá AI v dávce (`ai_batch` begin / commit);
  `rollback` ji zahodí celou.
- AI se drží pravidla: nejvýš tři kola oprav, změnu půdorysu, kterou jsi nezadal, s tebou nejdřív potvrdí.
- **Návody po tématech:** AI při připojení dostane jen krátké zásady; podrobnosti (práce v programu, soubor, schodiště,
  nábytek, PDF, výkresy, přenos) si přečte nástrojem `guide`, až když je potřebuje.
- **Mimo schodiště:** `command_find` bez dotazu ukáže oblasti (wall, slab, storey, room…) s počty, s dotazem
  („posun stěny“) příkazy a jejich zkrácené parametry; `command_run {name, args}` příkaz spustí. Soubor `.bim`
  AI nikdy nepřepisuje jako text – každá změna jde přes příkazy programu.
- **Tvar z výkresu PDF:** napiš „postav desku podle D:/podklady/pult.pdf“. AI výkres otevře (`pdf_open`),
  najde uzavřené obrysy (`pdf_outlines` – body a oblouky přepočtené měřítkem) a fakta (`pdf_facts` – tloušťky,
  řady lamel s roztečí, legendu, který pohled patří ke kterému půdorysu). Obrys předá příkazu odkazem
  `{ "$sheet": … }`, takže čísla nepřepisuje ručně; v odpovědi uvidí, který obrys použila (`resolved`).

## AI a PDF výkres

Pošli AI výkres nábytku v PDF a napiš např. „Tady je výkres pultu D:/podklady/pult.pdf, postav ho.“ AI:

1. **Přečte list** – oblasti (půdorys, pohledy, legenda, razítko) s měřítkem z kót, obrysy dílů, legendu
   a kóty. Výsledek ukáže v tabulce **„co jsem přečetl“**: pohledy a měřítko, díly s rozměry a materiálem
   a **otázky** – např. „kóta 2 000 měří 1 950 při 1:25“ (přepsaná kóta) nebo rozměr, který výkres
   neukazuje. Nejasnost ti řekne, ale stavět kvůli ní nečeká.
2. **Postaví** prvek příkazy programu (skříň, desky, lamely…); obrys desky převezme rovnou z výkresu.
3. **Porovná** model s výkresem nástrojem `pdf_compare`: obrysy dílů v pohledu (půdorys, pohled zepředu…)
   proti obrysům výkresu ve skutečných mm. Odpověď říká, který díl kolik nesedí a kterým směrem –
   „bok levý vlevo 40 mm (hrana 1)“ –, co ve výkrese chybí v modelu (`missing`) a co v modelu přebývá
   (`extra`). Díly zakryté jinými (bok pod deskou v půdorysu) se nepočítají.
4. **Opraví** nesedící díly a porovná znovu – nejvýš tři kola, cíl do 5 mm. Co ani pak nesedí, ti předá
   s odchylkami.

Odchylky se počítají po hranách (oblouky po křivce), hrana 1 je od prvního bodu obrysu k druhému. Výkres
posunutý jinam na listu nevadí – porovnání ho srovná na model podle největšího dílu.

Co dál AI z výkresu umí:

- **Upřesněné měřítko:** když všechny kóty měří o kousek víc (nebo míň) stejným směrem, `pdf_dims` nabídne
  měřítko spočtené z kót (`refined`) – výkres vytištěný „skoro“ v 1:25 se tím srovná.
- **Hladiny obrysů:** má-li výkres hladinu nábytku, obrysy se berou jen z ní, takže židle ani zařízení desku
  nerozbijí; odpověď řekne, které hladiny použila a které vynechala. Čárkované (skryté) díly, např. skříňky
  pod deskou, přidá volba `hidden: true`.
- **Zakryté díly:** deska částečně schovaná pod jinou se v `pdf_compare` porovná jen viditelnou částí, jako
  ji ukazuje výkres.
- **Zaoblené rohy pracovní desky:** příkaz `worktop.setCorners` zaoblí roh poloměrem, nebo převezme oblouky
  z obrysu výkresu (`contour` s odkazem `$sheet`).
- Body obrysu příkazy přijmou jako `[x, y]` i `{x, y}`; při chybném tvaru chyba řekne, co čekala.

## Přenos schodiště do jiného projektu

Schodiště vyladěné ve zkušebním souboru přeneseš do skutečného projektu i s typy, skladbou a materiály
(podrobně [Kopie mezi projekty](napoveda:kopie-mezi-projekty)). Stačí napsat např. „Přenes schodiště
ze D:/zkouska/hala.bim do D:/projekty/dum.bim do 1.NP k levé stěně haly.“ AI pak:

1. `project_open` zkušební soubor, `clipboard_saveFile` – výběr (id schodiště, zábradlí jde s ním) do souboru
   `.bimmod` vedle projektu,
2. `project_open` cílový projekt, `clipboard_pasteFile` s podlažím a bodem (nejdřív klidně `dryRun: true`),
3. `stair_check` v novém okolí a `project_save`.

Typ stejného jména s jiným obsahem vznikne jako „Název (2)“ – AI ti řekne, co se s typy stalo.

## Bezpečnost

- Most pracuje **jen se souborem, který mu zadáš** (úplná cesta, přípona `.bim`); jiný existující soubor
  (ani obrázek) nepřepíše bez výslovného `overwrite`. Uložil-li tvůj otevřený soubor mezitím někdo jiný (program, jiné
  okno AI), most ho nepřepíše a zeptá se. Neumí spouštět kód.
- **Naživo – jen localhost:** most poslouchá jen na tomto počítači (adresa 127.0.0.1, porty 17321–17340) a přijme
  spojení jen od stránky BIM-light (místní vývojová verze nebo web na GitHub Pages); cizí web ani jiný počítač se
  nepřipojí. Poprvé spojení otevřeš jen ty (*Soubor › Připojit AI*); pak se k oknu AI se stejnou složkou obnovuje samo,
  dokud nedáš *Odpojit* nebo *Soubor › Nepřipojovat AI samo*. Pruh nahoře vždy ukazuje, že je AI připojená. Stránka přijme jen nástroje sady a příkazy registru programu (žádný kód, žádné soubory).
- Žádné klíče ani hesla: AI je tvoje Claude Code, most běží u tebe na počítači.

## Časté potíže

- **AI hlásí „most je starší než program“** – složka, ze které most běží, nemá poslední verzi. AI řekne, která složka to je;
  stačí v ní `git pull --ff-only` a `npm install` (AI to může udělat za tebe) a okno Claude Code spustit znovu. Píše-li
  „stačí restart“, spusť jen znovu okno.
- **AI hlásí „program je odpojený“** – rozdělaná úprava se vrátila a AI dál nic nezapisuje, dokud program znovu nepřipojíš
  (*Soubor › Připojit AI*).
- **Připojit AI hlásí „Most k AI nenalezen“** – v okně Claude Code jsi ještě nenapsal „připoj se k BIM-light“
  (most otevře spojení až na požádání AI, nejvýš 2 minuty bez připojení), Claude Code s mostem neběží, nebo
  běží starší most (spusť Claude Code znovu po `git pull`). Porty 17321–17340 nesmí blokovat jiný program.
- **AI hlásí, že všech 20 portů drží jiná okna** – zavři nebo archivuj okno Claude Code, které program
  nepotřebuje. Od 2026-12-09 port drží jen okna, která se k programu připojují, takže se to běžně nestává;
  okna spuštěná dřív drží port od startu – spusť je jednou znovu.
- **Claude Code nástroje nevidí** – `claude mcp list` musí ukázat `bim-light` jako připojený; po přidání
  spusť Claude Code znovu. Most potřebuje Node 22+ a `npm install` v repozitáři.
- **AI hlásí, že nástroj chybí (most je starší)** – most běží ze složky zapsané v `claude mcp add`, ne z té,
  ve které se právě pracuje. `pdf_open` v odpovědi (`bridge`) ukáže tu složku a poslední commit. Aktualizuj ji
  (`git pull`, `npm install`), nebo most zapoj znovu s cestou k aktuálnímu kódu (`claude mcp remove --scope user
  bim-light`, pak `claude mcp add …` jako výše), a spusť Claude Code znovu.
- **V nabídce mostů je jen „Claude Code · port …“ bez složky** – to je starší most; po `git pull` spusť to
  okno Claude Code znovu.
- **Tlačítko „volá vás“ se neukáže** – okno Claude Code běží se starším mostem; po `git pull` ho spusť znovu.
- **Nové nástroje (`app_capture`…) AI nevidí** – po `git pull` spusť Claude Code znovu, most se načte jen
  při startu.
- **AI změnila soubor, program ukazuje starý stav** – okno Claude Code otevřelo soubor (`project_open`)
  místo práce v programu. Most to AI teď hlásí (změny se v programu neukážou) a po uložení souboru se program
  s týmž projektem načte sám – při neuložených změnách se zeptá (Zrušit = program zůstane, jak je). Odpovíš-li
  až po minutě, soubor se už nenačte (AI ho mohla změnit) a otevřeš ho *Soubor › Otevřít*; kopie projektu
  otevřená pod jiným názvem souboru zůstane. Jiný
  projekt nebo starší stránka: Soubor › Otevřít a vyber uložený soubor. Chceš-li práci rovnou na plátně,
  řekni AI „pracuj v otevřeném programu“.
- **AI hlásí, že uživatel právě upravuje skupinu nebo Editor 2D** – po dobu těchto úprav AI jen čte, aby Zrušit
  nezahodilo její práci. Dokonči je (Hotovo nebo Zrušit) a řekni AI, ať pokračuje.
- **Snímek 3D hlásí „Okno 3D není otevřené“** – AI má nejdřív zavolat `app_view` s `mode: 3d`; řekni jí to.
- **Obrázek bez textů** – na počítači chybí systémové písmo (Arial / DejaVu Sans); kresba je jinak úplná.
- **Kontrola kvality nástrojů:** `npm run eval:ai` projde sadu zkušebních zadání bez AI (postup s AI je
  v `packages/mcp/eval/README.md`).
