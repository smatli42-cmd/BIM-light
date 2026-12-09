# Přesuňte limit z kódování na lidské schválení

## 1. Shrnutí

**Hlavní závěr: drobnost netrvá ~60 minut kvůli psaní kódu. Trvá tak dlouho, protože každý krok projde stejným rituálem a čeká na člověka.** Medián kroku 2026-12-09 byl ~60 min „od zadání po web“, bez ohledu na velikost změny. Změna jedné výchozí hodnoty trvala 79 min ([navrh-rychlejsi-prace.md](navrh-rychlejsi-prace.md)). Balík dnes prochází asi **28 povinnými kroky**, z toho je **5 lidských bran** (místa, kde agent stojí a čeká na uživatele). Pravidlo WIP 1 (jen jedna rozpracovaná věc najednou) přitom brzdí levnou část práce, totiž kódování. Úzké hrdlo je ale jinde: pozornost uživatele. Výzkum (DORA, trunk-based development, praxe Anthropicu) se shoduje na čtyřech změnách. Zaprvé malé změny slučovat do `main` hned, jak projde automatická kontrola (CI). Zadruhé nehotové funkce schovat za přepínač (feature flag). Zatřetí pustit 2–3 pracovní sessions souběžně, každou v jiné oblasti a ve vlastní pracovní kopii. Začtvrté omezit počet věcí, které čekají na lidské schválení, ne počet sessions, které programují. Člověk má být **vlastník produktu a tester**: píše příklady „co má vyjít“, dívá se na obrázky a odkazy a schvaluje dávkově. Nemá volit model, připomínat `/clear` ani přenášet zprávy mezi chaty. Pravidla, na kterých záleží, patří do testů, hooků a CI. Prozaických pravidel má být méně, protože si dnes ve **12 bodech odporují**. Cíl (můj odhad, ne naměřená hodnota): drobnost do 15–20 min na webu, funkce sloučená týž den.

## 2. Co je doložené a co je jen názor

Ne všechny zdroje mají stejnou váhu. Tabulka odděluje měření od názorů jednotlivých praktiků. Zkratka: **CI** (průběžná integrace) je automatické spuštění kontrol a testů na GitHubu po každém pushi.

| Tvrzení | Druh důkazu | Zdroj |
|---|---|---|
| Malé dávky, krátké větve (hodiny, nejvýš ~2 dny), slučování do hlavní větve aspoň denně a nejvýš 3 aktivní větve souvisí s vyšší rychlostí i stabilitou | Průzkum DORA (data 2016–2017) | [DORA: Trunk-based development](https://dora.dev/capabilities/trunk-based-development/) |
| AI zvyšuje propustnost, ale také nestabilitu, pokud chybí silné automatické testy a rychlá zpětná vazba | Průzkum DORA 2025 (~5 000 lidí) | [Google Cloud: DORA 2025](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report) |
| Čím víc souběžných instrukcí, tím hůř je model plní; i nejlepší modely splní při 500 instrukcích jen ~68 % | Studie IFScale (NeurIPS 2025, syntetická úloha) | [arXiv 2507.11538](https://arxiv.org/abs/2507.11538) |
| Lidé odhadují svou rychlost s AI chybně: měřeno −19 %, sami si mysleli +20 % | Randomizovaná studie METR | [METR](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/) |
| S AI roste počet sloučených PR (+98 %), ale stejně rychle roste i doba revize (+91 %) | Telemetrie dodavatele Faros | [Faros](https://www.faros.ai/blog/ai-productivity-paradox-report-2025) |
| AI revize se vyplácí hlavně u velkých změn: u PR nad 1 000 řádků najde něco v 84 % případů, u PR pod 50 řádků v 31 % | Interní data Anthropicu, hlášená samotným dodavatelem | [Claude blog: Code Review](https://claude.com/blog/code-review) |
| CLAUDE.md krátký (pod ~200 řádků), jen to, co agent nezjistí z kódu; pravidla „nikdy/vždy“ patří do hooků, ne do zdůrazněné prózy | Oficiální doporučení Anthropicu (kvalitativní) | [Claude Code: Best practices](https://code.claude.com/docs/en/best-practices) |
| Agent dává nejlepší výsledky, když má kontrolu typu „prošlo / neprošlo“, kterou si sám spustí; tvůrce Claude Code udává zlepšení 2–3× | Oficiální doporučení + výrok jednoho člověka | [Best practices](https://code.claude.com/docs/en/best-practices); [InfoQ](https://www.infoq.com/news/2026/01/claude-code-creator-workflow) |
| 3–10 souběžných agentů; skutečný limit je, kolik toho člověk stihne zkontrolovat | Názory praktiků (Cherny, Steinberger, Willison, Osmani) | [InfoQ](https://www.infoq.com/news/2026/01/claude-code-creator-workflow); [Willison](https://simonwillison.net/2025/Oct/5/parallel-coding-agents/); [Osmani](https://addyosmani.com/blog/orchestration-tax/) |
| Nástroje pro „vývoj podle specifikace“ (Spec Kit, Kiro) jsou na menší úkoly příliš těžké | Hodnocení jednoho praktika (Thoughtworks) | [Böckeler](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html) |
| Feature flagy oddělí nasazení kódu od zapnutí funkce | Ustálená inženýrská praxe, ne měření | [Fowler: Feature Toggles](https://martinfowler.com/articles/feature-toggles.html) |

Pro vaši situaci z toho plyne jedno důležité omezení. **Žádný zdroj neměří, jak si neprogramátor vede na projektu s tisíci soubory.** Doporučení níže proto přenášejí obecně doložené principy (malé dávky, rychlá zpětná vazba, kontroly prováděné strojem) na váš projekt. Konkrétní čísla, počty sessions a cílové časy jsou **odvozené**, ne naměřené.

Zdroje si ve třech bodech odporují:

**Krátký, nebo dlouhý soubor s instrukcemi?** Anthropic radí pod 200 řádků ([Best practices](https://code.claude.com/docs/en/best-practices)). HumanLayer má hlavní CLAUDE.md pod 60 řádků ([HumanLayer](https://humanlayer.com/blog/writing-a-good-claude-md)). Steinberger naopak udržuje ~800řádkový AGENTS.md jako „organizační jizvy“ a sám ho chce zkracovat ([Just Talk To It](https://steipete.me/posts/just-talk-to-it)). Rozpor je menší, než vypadá: Steinbergerův soubor obsahuje znalosti o produktu a konvencích, ne procesní rituály. **Doporučení:** krátký CLAUDE.md (příkazy a nečekaná rozhodnutí). Znalosti o jednotlivých oblastech dát do souborů, které se načtou jen při práci v dané oblasti. Rituály převést na skripty.

**Worktree, nebo jedna společná složka?** Anthropic a Cherny dávají každé session vlastní pracovní kopii. Steinberger pracuje s 3–8 agenty v jedné složce a říká, že je to rychlejší ([Just Talk To It](https://steipete.me/posts/just-talk-to-it)). **Doporučení pro vás: worktree.** Worktree je druhá pracovní složka téhož repozitáře na jiné větvi. Steinberger umí řešit kolize sám a čte kód. Vy kód nečtete. A váš projekt má sdílené zlaté snímky a porty mostu, kde se sessions prokazatelně srazily (kap. 3).

**Přidat pravidlo po každé chybě?** „Compound engineering“ z Every radí převést každé poučení na trvalé zlepšení systému ([every.to](https://every.to/guides/compound-engineering)). IFScale ale ukazuje, že každé další prozaické pravidlo snižuje dodržování všech ostatních ([arXiv 2507.11538](https://arxiv.org/abs/2507.11538)). **Doporučení:** poučení se stane testem, ESLint pravidlem nebo hookem, ne další větou v dokumentu.

## 3. Diagnóza: 28 kroků, 5 bran a jedna fronta

Čísla jsou z rozboru repozitáře a `git log` k 2026-12-09 (1 098 commitů od 2026-11-20, 16 aktivních dnů). Kde je uveden jen soubor, je zdrojem rozbor v [project_diagnosis.md](https://github.com/smatli42-cmd/BIM-light/ Postup%20vývoje%20s%20AI%20agenty/project_diagnosis.md).

**Rituál má pevnou cenu bez ohledu na velikost změny.** Balík prochází 7 kroky před kódováním, 6 během něj, 11 na konci a 4 při sloučení. Asi 20 z 28 kroků není kód funkce. Jsou to dokumenty, kontroly a předávky. Typický krok od 2026-12-04 vytvoří 4–5 commitů, z toho 2–3 rituální (STAV, „opravy z kontroly“, „fronta + chybovost“). Příklad z 2026-12-09: krok DS1a měl 7 commitů, 4 z nich rituální. Drobnost má oficiálně lehčí cestu (~10 kroků). Starší texty ale pořád říkají „každý krok“, a agenti proto často jedou celý rituál.

**Dokumenty rostou rychleji, než se dají číst.** 54 % commitů se týká dokumentů (28 % jen dokumentů, 26 % smíšených). Složka `docs/` narostla o 26 500 řádků na 2,35 MB ve 222 souborech. `STAV.md` byl změněn ve 327 commitech, tedy ve 30 % všech commitů. Na začátku session agent povinně čte ~63 KB a u balíku 100–150 KB instrukcí a stavu, ještě než otevře kód (odhad ~35–50 tisíc tokenů). Řada těchto souborů je na hraně vlastního limitu velikosti. Dalších 57 commitů jen dělí soubory kvůli limitu 250/400 řádků.

**Lidské brány za sebou řadí celou práci.** Pět bran: volba modelu a effortu s čekáním na přepnutí, připomínka `/clear`, schválení průzkumu praxe, screenshot z Arditu a test náhledu s pokynem „zapracuj“. Při WIP 1 a jedné větvi `nahled` každá brána zastaví veškeré programování. Uživatel má tarif Max, ale nevyužije ho, protože práce běží za sebou, ne vedle sebe. **Odvození:** nevyužitá kapacita je příznak sériové práce, ne malé poptávky.

**Testy a CI už nejsou hlavní brzda, místní plný běh ano.** CI se 2026-12-09 zrychlila z 20,7 min na ~5 min na `main` a 3–5 min na `nahled` ([STAV.md](STAV.md)). Session ale před sloučením pouští celé `npm run check` a celé e2e místně, „často 2×“ kvůli náhodně padajícím testům: 15–30 min na krok, i na opravu jedné čáry ([navrh-rychlejsi-prace.md](navrh-rychlejsi-prace.md)). E2E (end-to-end) jsou testy, které ovládají skutečný prohlížeč jako uživatel. Projekt má 668 testových souborů, 154 e2e specifikací a 1 692 zlatých snímků kresby. Zlatý snímek je uložená vzorová kresba, se kterou test porovnává nový výsledek. Jeden zapsaný krok uvádí, že z 40 minut připadlo ~20 min na čekání na testy a CI ([modely-chybovost.md](modely-chybovost.md)).

**Revize se z jednoho velkého výbuchu změnila na stálý poplatek.** Revize celého kódu 2026-12-01 až 04 našla 235 nálezů a s 8 opravnými koly zabrala tři dny na nejdražším modelu ([fronta-nalezu.md](fronta-nalezu.md)). Nahradila ji revize po každém kroku. Ta od 12-03 přidala 27 commitů „opravy z kontroly“. Ve frontách čeká ~105 otevřených nálezů.

**Měření se zavedlo, ale nevyplňuje.** Sloupec „CI napoprvé“ je prázdný v 53 z 68 řádků tabulky chybovosti ([modely-chybovost.md](modely-chybovost.md)). Koordinátor podle ní měl vybírat modely, ale nemá z čeho.

**Pravidla si odporují ve 12 bodech.** Nejvážnější rozpory: WIP 1 proti „mezitím smí běžet další balík“ (oboje přidáno 2026-12-09); jedna větev náhledu proti souběžné práci; kontrolní seznam recenzenta pořád vyžaduje migrace, které od 2026-12-09 neplatí; paměť tvrdí, že CI trvá ~20 min a má se pushovat přímo na `main`; politika modelu „silnější v pochybnosti“ proti „nejlevnější“. Rozbor uvádí jako příčinu **pravidla, která se jen přidávají**: každý incident přidá pravidlo na 2–4 místa a staré znění zůstane. Lze odvodit, že levnější model se pak snadno řídí zastaralou verzí.

**Úklid zaostává.** V repozitáři zůstalo 66 worktree, 82 složek v `.claude/worktrees` a 69 lokálních větví `claude/*`. Přerušená session jednou nechala běžet e2e na pozadí a další běh dostal „178 pádů ze sdíleného serveru“.

| Ztráta času | Velikost | Je vyřešená? |
|---|---|---|
| Pevný rituál kroku | ~20 z 28 kroků; medián ~60 min i pro jeden řádek | Ne |
| Lidské brány při WIP 1 | 5 bran, každá zastaví všechno | Ne |
| Místní plný běh testů | 15–30 min na krok, často 2× | Částečně (pravidlo „jen dotčené“ existuje, ale odporuje si) |
| Čekání na CI | 21 → 5 min | Ano (2026-12-09) |
| Revize a opravná kola | 3 dny jednorázově, pak ~1 commit na krok | Částečně |
| Údržba dokumentů | 54 % commitů, 327× STAV.md | Ne |
| Kolize souběžných sessions | Sdílené soubory `scenes.ts`, `zlate-snimky.json`, `STAV.md`, `SCHEMA_VERSION`, porty | „Vyřešeno“ zákazem souběhu (WIP 1) |

**Odvození:** nové změny R1/R2 (paralelní CI, větev `nahled`) běží teprve od večera 2026-12-09. Zatím nejsou data, jak změnily medián. Pevná cena kroku ale zůstává, protože CI byla jen jednou z položek.

## 4. Cílový postup pro BIM-light

### 4.1 Role: člověk schvaluje výsledky, ne proces

**Uživatel = vlastník produktu + tester.** Rozhoduje, co se má stát a jak to má vypadat, a kontroluje výsledek očima. Podle Anthropicu člověku zůstává „spustit práci, rozhodnout, co tentokrát znamená hotovo, a schválit sloučení“ ([Best practices](https://code.claude.com/docs/en/best-practices)). Ve vašem případě to znamená tři činnosti. Zaprvé u funkce napsat 3–8 příkladů v řeči architekta („stěna 300 mm se potká se stěnou 450 mm pod 45°, v půdoryse čekám…“), ideálně se screenshotem. Zadruhé jednou nebo dvakrát denně projít dávku „ke schválení“: odkazy a obrázky před/po. Zatřetí hlásit chyby screenshotem. Nevolí model ani effort, nepřipomíná `/clear` a nepřenáší zprávy mezi chaty. Osmani radí dávat kontrole „nejlepší hodiny, ne zbytky minut mezi agenty“ a kontrolovat dávkově, protože je to levnější než kontrolovat po jednom ([Orchestration Tax](https://addyosmani.com/blog/orchestration-tax/)).

**Koordinační chat = správce fronty.** Drží seznam úkolů, ke každému určí stupeň (4.2) a oblast a spouští pracovní sessions. Sestavuje denní dávku ke schválení. Sám neprogramuje a nečte celé dokumenty. **Odvození:** u drobnosti je koordinátor zbytečný mezistupeň. Anthropic upozorňuje, že nový subagent si musí znovu sesbírat kontext, a proto „může být pomalejší než udělat úkol na místě“ ([Best practices](https://code.claude.com/docs/en/best-practices)). Drobnost proto uživatel zadá rovnou pracovní session.

**Pracovní sessions = vývojáři.** Každá má jednu oblast, vlastní worktree a vlastní větev a dodá jeden PR (pull request, tedy žádost o sloučení větve do `main`, kterou GitHub zkontroluje). Model a effort mají pevně nastavené: výchozí Opus 5.5 s effortem medium. Anthropic uvádí medium jako výchozí, `low` pro rychlé zkoušení a vyšší jen pro záludné chyby a změny schématu. Steinberger po zkušenostech jedno střední nastavení nechává ([Best practices](https://code.claude.com/docs/en/best-practices); [Just Talk To It](https://steipete.me/posts/just-talk-to-it)).

### 4.2 Tři stupně úkolu: cesta podle rizika, ne jeden rituál pro všechno

| | **Drobnost** | **Funkce** | **Velká věc** |
|---|---|---|---|
| Co to je | Jedna věc do ~100 řádků, bez změny formátu dat, chování je jasné ze zadání (oprava, výchozí hodnota, text, posun ovládacího prvku) | Nová schopnost v jedné oblasti, hotová do ~1 dne, dá se schovat za přepínač | Víc oblastí, změna formátu dat nebo nové jádro (např. nové pojetí schodiště) |
| Zadání | 1–2 věty + screenshot | Akceptační list: 3–8 příkladů + odkaz na rozhodnutí v `docs/` | Rozhovor → `SPEC.md` (Claude se ptá, dokud nemůže napsat specifikaci) → plán rozdělený na funkce |
| Lidské brány před sloučením | **0** | 1: akceptační list (co znamená hotovo) | 1: schválení plánu; dál jako funkce |
| Práce | Test, který chybu chytí, nebo snímek před/po → oprava | Za přepínačem (vypnuto) + ukázková scéna + odstavec nápovědy **ve stejném PR** | Série funkcí, víc sessions souběžně |
| Kontrola | Dotčené testy + Stop hook; celé CI na PR | Totéž + nezávislý recenzent (`kontrola-rozdilu`) jednou na PR | Totéž + na konci revize celé řady |
| Sloučení | Auto-merge, když je CI zelená | Auto-merge s vypnutým přepínačem; schválení = zapnutí přepínače | Po funkcích |
| Dokumenty | Jen zpráva commitu / PR | PR popis + nápověda; STAV oblasti jen při rozhodnutí | SPEC jako záznam rozhodnutí |
| Cíl doby (odhad) | 15–20 min na webu | Sloučeno týž den, schváleno do dne | Podle plánu |

Rozdělení podle velikosti podporují Anthropic („jedna funkce na session“), Hashimoto („nekreslit sovu v jedné mega session“) i Kent Beck (malé časté commity, strukturální a funkční změna nikdy v jednom) ([Effective harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents); [Hashimoto](https://mitchellh.com/writing/my-ai-adoption-journey); [Beck](https://newsletter.kentbeck.com/p/augmented-coding-beyond-the-vibes)). Böckeler ukázal, že těžká specifikace udělala z malé chyby 4 uživatelské příběhy a 16 kritérií, „jako louskat ořech perlíkem“ ([Böckeler](https://www.martinfowler.com/articles/exploring-gen-ai/sdd-3-tools.html)). Proto drobnost žádnou specifikaci nemá.

**Průzkum praxe a screenshot z Arditu** zůstávají, ale jen u velké věci, u nového prvku a u nového rozvržení rozhraní. Nejsou to brány u každé funkce. Tím odpadá rozpor s pravidlem „málo otázek“.

### 4.3 Souběh: tři sessions, každá v jiné oblasti

**Kolik:** 2–3 programující sessions najednou, plus libovolně mnoho sessions, které kód nemění (průzkum, specifikace, zpevňování testů). DORA doporučuje „tři nebo méně aktivních větví“ ([DORA](https://dora.dev/capabilities/trunk-based-development/)). Osmani a Willison říkají, že správný počet je tolik, kolik člověk stihne zkontrolovat, obvykle jednotky. Willison zvládne „soustředěně kontrolovat jednu významnou změnu najednou“, jiné úkoly ale paralelně běží bez velké zátěže ([Willison](https://simonwillison.net/2025/Oct/5/parallel-coding-agents/)). Cherny jich má 10–15, ale je programátor ([InfoQ](https://www.infoq.com/news/2026/01/claude-code-creator-workflow)). **Doporučení:** začít třemi, přidat jen tehdy, když fronta „čeká na člověka“ zůstává krátká.

**Kde je limit (WIP):** WIP 1 nahradit dvěma limity. **Nejvýš 2 funkce čekající na vaše schválení** a **nejvýš 3 otevřené větve s kódem**. Když je fronta ke schválení plná, sessions nezačínají nové funkce. Dělají práci, kterou nemusíte kontrolovat: testy, rozdělení souborů, opravy z fronty nálezů. To je postup teorie omezení „přestaň začínat, začni dokončovat“ ([Scrum.org](https://www.scrum.org/resources/blog/ai-coding-made-code-review-bottleneck-now-what)).

**Oddělení oblastí:** jedna oblast (např. stěny a kreslení, střechy a schodiště, rozhraní a most AI, výkresy a styly) má najednou jen jednu session. **Odvození z diagnózy:** sessions se srážejí hlavně ve sdílených souborech, ne ve zdrojovém kódu oblastí. Proto rozdělit:

- `samples/scenes.ts`: každá scéna ve vlastním souboru, seznam se sestaví automaticky ze složky.
- `zlate-snimky.json` (1 692 položek): jeden soubor na ukázku.
- `STAV.md`: pracovní sessions do něj nepíšou (4.8).
- `SCHEMA_VERSION`: najednou smí být otevřený jen jeden PR, který mění formát dat. Hlídá to CI kontrola.
- Port mostu AI a dev server: odvodit z názvu worktree, aby dvě sessions nespustily stejný server. Ronacher kvůli tomu upravil správce procesů, aby odmítl druhé spuštění ([Ronacher](https://lucumr.pocoo.org/2025/6/12/agentic-coding/)).

**Technika:** Claude Code umí `claude --worktree <název>` a desktopová aplikace spustí sessions vedle sebe ([Common workflows](https://code.claude.com/docs/en/common-workflows)). Nastavení `worktree.symlinkDirectories` sdílí `node_modules`, takže každá worktree nemusí instalovat znovu ([Best practices](https://code.claude.com/docs/en/best-practices)). Pravidlo trunk-based developmentu platí pro každou worktree zvlášť: větev žije nejvýš ~2 dny ([TBD](https://trunkbaseddevelopment.com/short-lived-feature-branches/)). Nejdřív uklidit 66 starých worktree a 69 větví.

### 4.4 Náhledy podle větve a přepínače funkcí

**Feature flag (přepínač funkce)** je zapínač v kódu: nová funkce je v `main` a na webu, ale je vypnutá, dokud ji nezapnete. Fowler tomu říká „release toggle“, tedy dočasný přepínač, který odděluje nasazení od zveřejnění a žije typicky týden nebo dva ([Fowler](https://martinfowler.com/articles/feature-toggles.html)). Pro BIM-light navrhuji (**odvození**, zdroj pro statický web neexistuje):

- jeden soubor `flags.ts` se záznamy `{název, výchozí: false, vlastník, platí do}`;
- malou funkci v jádru, která čte výchozí hodnoty a přepsání z URL `?flags=a,b`, podobně jako dnešní `?ukazka=` a `?bezpecne`;
- test, který selže, když přepínač překročí datum platnosti, a limit asi 5 aktivních přepínačů. Fowler doporučuje „časované bomby“ a limity, protože přepínače jsou dluh ([Fowler](https://martinfowler.com/articles/feature-toggles.html)).

Schválení funkce je pak jen odkaz `…/BIM-light/?flags=nazev&ukazka=klic` **na produkčním webu**. Zapnutí přepínače natrvalo je drobnost. E2E testy běží ve výchozím stavu a pro každý přepínač jen se zapnutým přepínačem na scénách, kterých se týká, ne ve všech kombinacích ([Fowler](https://martinfowler.com/articles/feature-toggles.html)).

**Náhled podle větve** (preview) je samostatná webová adresa s verzí z jedné větve. Přepínač neschová změnu formátu dat, velký refaktor ani změnu výchozího vzhledu kresby pro všechny. Na ty jsou potřeba náhledy. Nejmenší změna vychází z dnešního `pages.yml`, který už skládá `main` a `nahled` do jednoho webu. Stačí ho rozšířit na N míst `/BIM-light/nahled/<větev>/`, kam se stáhne poslední zelené sestavení každé otevřené větve s náhledem ([parallel_work_integration.md](https://github.com/smatli42-cmd/BIM-light/ Postup%20vývoje%20s%20AI%20agenty/parallel_work_integration.md), vlastní rozbor `pages.yml`). Alternativy: akce `rossjrw/pr-preview-action` vyžaduje přepnout Pages na „Deploy from branch“ ([pr-preview-action](https://github.com/rossjrw/pr-preview-action)). Cloudflare Pages dá adresu každé větvi automaticky, ale znamená další účet ([Cloudflare](https://developers.cloudflare.com/pages/configuration/preview-deployments/)). **Doporučení:** N míst v `pages.yml`. Omezení: každé nasazení přepíše celý web a nasazení jdou za sebou. Jak dlouho GitHub uchovává sestavení, jsem neověřil.

### 4.5 Slučování: zelená CI stačí, člověk schvaluje jen to, co je vidět

**Auto-merge** je funkce GitHubu, která PR sloučí sama, jakmile projdou povinné kontroly ([GitHub Docs](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/automatically-merging-a-pull-request)). Pravidla:

- **Bez lidského schválení:** drobnosti, funkce za vypnutým přepínačem, rozdělení souborů, nové testy, opravy z fronty nálezů. Ochrana větve `main` vyžaduje zelenou CI a větev aktuální vůči `main`. Když aktuální není, agent ji sám přestaví nad nový `main` (rebase) a CI běží znovu. Při ~5 min CI to vychází levně.
- **S lidským schválením před sloučením:** jen změny, které nejdou schovat za přepínač a mění to, co vidíte (výchozí vzhled kresby, formát dat, změna mnoha zlatých snímků najednou). Ty jdou přes náhled.
- **E2E musí běžet na každém PR,** ne jen na `main` jako dnes. Jinak by auto-merge pustil do `main` kód bez prohlížečových testů.

Merge queue (fronta slučování na GitHubu) **tomuto repozitáři k dispozici není**. Je jen pro veřejné repozitáře patřící organizaci, a vaše repo patří osobnímu účtu ([GitHub Docs](https://docs.github.com/en/enterprise-cloud@latest/pull-requests/how-tos/merge-and-close-pull-requests/merging-a-pull-request-with-a-merge-queue)). Při několika PR za hodinu ji nepotřebujete. Kdyby se kolize množily, lze repo převést do bezplatné organizace.

Větev `nahled` jako stálá sběrná větev zaniká. DORA ji počítá mezi úskalí, protože vytváří „fázi integrace“ a asynchronní schvalování s dávkováním ([DORA](https://dora.dev/capabilities/trunk-based-development/)).

### 4.6 Testování: rychle u agenta, celé v CI

**Uvnitř session (vnitřní smyčka):** `vitest related <změněné soubory>`, tedy jen testy, které změněné soubory používají, plus e2e specifikace dotčené oblasti. Vitest hledá dotčené testy podle importů ([flaviocopes](https://flaviocopes.com/vitest-changed/)). Testy, ke kterým vede cesta jen přes textový registr (váš registr příkazů), takové hledání mine ([dev.to](https://dev.to/kazutaka-dev/why-vitest-changed-misses-some-tests-and-how-runtime-coverage-fixes-it-jjm)). Proto je **celé CI na každém PR pojistka a brána**. Místní plný běh před sloučením zrušit, protože CI stejnou sadu stejně spustí znovu.

**Stop hook:** hook je skript, který Claude Code spustí automaticky. Stop hook se spustí, když chce agent skončit. Když skript selže (návratový kód 2), agent musí pokračovat ([Best practices](https://code.claude.com/docs/en/best-practices)). Do Stop hooku patří `typecheck` + `vitest related`, tedy levné a jisté kontroly. Celé e2e je na Stop hook příliš pomalé.

**Důkaz místo věty „testy prošly“:** závěrečná zpráva agenta obsahuje spuštěný příkaz a jeho výstup, obrázky dotčených scén před a po a odkaz `?ukazka=` / `?flags=`. „Všechny testy prošly“ samo o sobě říká málo ([Best practices](https://code.claude.com/docs/en/best-practices)). Agent si scény vyfotí sám přes `app_capture`, což projekt už umí.

**Testy vlastností pro geometrii:** property-based test vygeneruje stovky náhodných vstupů a hlídá pravidlo, které musí platit vždy. U napojení stěn a desek: „pro libovolné dvě stěny pod libovolným úhlem a v libovolné tloušťce je obrys uzavřený, sám sebe neprotíná, nemá mezeru ani přesah k hraně desky a při zrcadlení je souměrný“. Kombinace náhodných a příkladových testů chytí víc hraničních případů než příklady samotné ([arXiv 2510.25297](https://arxiv.org/html/2510.25297v1)). **Odvození:** zlatý snímek řekne jen „něco se změnilo“, test vlastnosti řekne „co je špatně“ a poběží v milisekundách. Studie přímo pro CAD geometrii neexistuje.

**Zlaté snímky:** generovat je jen v CI kontejneru (Linux). Nejčastější chyba je pořídit vzory na jiném systému, než na kterém se porovnávají ([Argos](https://argos-ci.com/blog/playwright-visual-regression-testing-ci)). Každá změna vzoru musí v PR přijít s obrázkem před/po. Nevysvětlená změna vzoru je přesně cesta, kudy projde chyba.

**Náhodně padající testy (flaky)** jsou testy, které se stejným kódem jednou projdou a jednou ne. Google naměřil flakiness u ~16 % testů, víc u velkých e2e ([Google Testing Blog](https://testing.googleblog.com/2016/05/)). Pravidlo: po prvním náhodném pádu test přesunout do karantény (seznam s vlastníkem a datem revize), pokud ho nejde hned opravit ([GitLab](https://docs.gitlab.com/development/testing_guide/unhealthy_tests/); [Nx](https://nx.dev/docs/kb/flaky-tests-in-ci)). CI zopakuje jen padlý soubor, ne celou sadu.

**Ochrana proti „podvádění“:** agenti někdy test smažou nebo oslabí, místo aby opravili kód ([Beck](https://tidyfirst.substack.com/p/augmented-coding-beyond-the-vibes); [Willison](https://simonwillison.net/2025/Oct/7/vibe-engineering/)). CI kontrola má v PR označit smazané nebo přeskočené testy a změněné zlaté snímky a vyžadovat zdůvodnění.

### 4.7 Revize: nezávislý recenzent jen tam, kde se vyplatí

Nezávislý recenzent pomáhá, protože „neviděl vaše uvažování“. Stejný úkol předaný subagentovi ale lepší výsledek nedá ([Best practices](https://code.claude.com/docs/en/best-practices)). U malých PR najde AI revize něco v 31 % případů s průměrem 0,5 nálezu, u velkých v 84 % se 7,5 nálezu ([Claude blog](https://claude.com/blog/code-review)). Průmyslové studie: AI komentáře vedou ke změně kódu v 39 % případů oproti 44 % u lidí ([arXiv 2601.01129](https://arxiv.org/html/2601.01129v1)). V jiné studii prodloužily dobu uzavření PR z 5 h 52 min na 8 h 20 min ([arXiv 2412.18531](https://arxiv.org/abs/2412.18531)).

**Doporučení:**

- `kontrola-rozdilu` jednou na PR u funkce a velké věci. U drobnosti ne.
- Recenzent dostane akceptační list, ne jen rozdíl v kódu. Má hlásit jen chyby správnosti („skip style“) a každý nález doložit testem nebo konkrétním místem. Recenzent, který má hledat problémy, „vždycky něco najde“, a oprava každého nálezu vede ke zbytečným vrstvám ([Best practices](https://code.claude.com/docs/en/best-practices)).
- Neopravené nálezy nepsat do fronty v markdownu. Buď se opraví hned, nebo se zapíšou jako GitHub issue se štítkem oblasti.
- Pravidelnou velkou revizi nahradit týdenní úklidovou session s nástroji na duplicity a mrtvý kód (jscpd, knip). Steinberger tomu věnuje ~20 % času ([Just Talk To It](https://steipete.me/posts/just-talk-to-it)). GitClear ukazuje, že s AI ubývá refaktoringu a přibývá duplicit ([LeadDev](https://leaddev.com/software-quality/how-ai-generated-code-accelerates-technical-debt)).

Placená vícenásobná revize (~15–25 USD za PR) má smysl jen u velké věci.

### 4.8 Dokumenty: co škrtnout, co převést na hooky, skills a CI

**CLAUDE.md zkrátit ze 143 na ~60–80 řádků.** Zůstanou přesné příkazy (včetně spuštění jednoho testu), stupně úkolů jedním odstavcem, nečekaná rozhodnutí a odkaz na základy 1–35. Pryč půjde popis struktury složek (Anthropic: „Claude čte repo sám“), procesní rituály a vše, co už hlídá ESLint nebo test ([Best practices](https://code.claude.com/docs/en/best-practices)). Základy 1–35 jsou produktová rozhodnutí. Zůstanou v `docs/rozhodnuti-bim-light.md`, v CLAUDE.md jen ty, které agenti opakovaně porušují. Anthropic radí psát hlavně to, „co jste museli opravit už dvakrát“.

**Postupy převést na skills.** Skill je pojmenovaný postup, ze kterého je v kontextu stále jen název a popis. Celý obsah se načte, až když je potřeba ([Best practices](https://code.claude.com/docs/en/best-practices)). Návrh: `/drobnost`, `/funkce`, `/zapnout-flag`, `/davka-ke-schvaleni`.

**Pravidla oblastí přesunout do `.claude/rules/` s filtrem `paths:`.** Načtou se jen při práci v dané složce, např. pravidla nápovědy u `docs/napoveda/` a pravidla ukázek u `samples/`.

**`STAV.md` zredukovat na jednu obrazovku „Teď a dál“.** Dnes má 37 KB a slouží jako kronika. Historii nese git log a popisy PR. Pracovní sessions do STAV.md nepíšou. Aktualizuje ho koordinátor jednou denně. Soubory `STAV-<oblast>.md` zůstanou jako záznam rozhodnutí a mění se jen při rozhodnutí.

**`modely-chybovost.md` zrušit jako ruční tabulku** a nahradit automatickým měřením (4.9).

**Paměť uklidit:** smazat zastaralé poznámky (`parallel-streams.md`, „CI ~20 min“, „push na main“, volba modelu před každým kolem, připomínka `/clear`). Anthropic doporučuje příkaz `/doctor prompt-audit`, který najde instrukce, které si odporují nebo jsou psané pro starší modely ([Best practices](https://code.claude.com/docs/en/best-practices)).

Pravidlo pro budoucí poučení: **každé nové poučení se stane testem, ESLint pravidlem nebo hookem. Do prózy jen tehdy, když to jinak nejde, a pak se jiná věta smaže.** Opírá se to o IFScale a o Anthropic („kdo přidává důraz a Claude to stejně přehlíží, ten řádek patří do hooku“).

### 4.9 Měření: jedno číslo, které vypovídá

Studie METR ukazuje, že pocit rychlosti klame o ~40 procentních bodů ([METR](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)). Měřit proto automaticky z GitHubu, ne ručním zápisem:

- **Lead time:** doba od vytvoření úkolu nebo PR po nasazení na web. Medián týdně, zvlášť pro drobnost a funkci.
- **Čekání na člověka:** počet PR a přepínačů čekajících na schválení a jejich stáří.
- **CI napoprvé:** podíl PR, kterým CI prošla hned.
- **Chyby nalezené uživatelem:** za týden.

Skript v `tools/` načte data přes autentizované `gh api`. Neautentizovaný limit 60 dotazů za hodinu už jednou vyčerpala smyčka ([check-ci.md](C:/Users/smatl/.claude/projects/D--Claude-BIM-light/memory/check-ci.md)). DORA doporučuje sledovat počet aktivních větví, podíl větví sloučených týž den a dobu schválení ([DORA](https://dora.dev/capabilities/trunk-based-development/)).

### 4.10 Pravidla ke zrušení nebo sloučení

Rozhodnutí v `docs/` se podle CLAUDE.md mění jen na pokyn uživatele. Tabulka je proto návrh k potvrzení.

| Dnešní pravidlo | Kde | Návrh |
|---|---|---|
| WIP 1 (jedna session s kódem) | CLAUDE.md, pracovni-postup, paměť | **Zrušit**; nahradit limity „≤2 čeká na schválení, ≤3 větve“ |
| Jedna stálá větev `nahled`, do `main` až po „zapracuj“ | pracovni-postup, navrh-rychlejsi-prace | **Zrušit**; PR + auto-merge + přepínač / náhled podle větve |
| Volba modelu a effortu před každým krokem s čekáním | paměť `model-effort-per-round`, pracovni-postup | **Zrušit**; pevný výchozí model a effort, výjimku zdůvodní session sama |
| Připomínat `/clear` před kolem | paměť `clear-before-round` | **Zrušit**; nová session = čistý kontext automaticky |
| Číst 3 dokumenty na začátku každé session | CLAUDE.md | **Zrušit**; krátký CLAUDE.md + pravidla oblasti podle cesty |
| Průzkum praxe ke schválení před každou funkcí | pracovni-postup, paměť | **Zúžit** na velkou věc a nový prvek |
| Screenshot z Arditu u každé nové funkce | CLAUDE.md, koncepce-rozhrani | **Zúžit** na nové rozvržení rozhraní |
| Kontrola zadání proti kódu před každým krokem | pracovni-postup, paměť | **Sloučit** do akceptačního listu funkce |
| Aktualizace STAV.md na konci každého kroku/balíku | CLAUDE.md, STAV.md | **Zrušit** pro sessions; denní souhrn koordinátora |
| Řádek do `modely-chybovost.md` | CLAUDE.md, pracovni-postup | **Zrušit**; automatické měření |
| Zápis nálezů do `fronta-nalezu*.md` | CLAUDE.md, kontrola-kroku | **Nahradit** GitHub issues se štítkem oblasti |
| `kontrola-rozdilu` „na konci každého kroku“ | `.claude/agents/kontrola-rozdilu.md` | **Sjednotit**: jednou na PR u funkce a velké věci |
| Migrace v kontrolním seznamu bodu 15; „SCHEMA_VERSION s migracemi“ v základu 9 | kontrola-kroku, CLAUDE.md | **Opravit** podle pokynu 2026-12-09 (bez migrací ve vývoji) |
| Plné `npm run check` + celé e2e místně před sloučením | pracovni-postup | **Zrušit**; místně dotčené testy, celé v CI |
| Ukázková scéna nahoru do `scenes.ts`, doplnit `house.ts` | CLAUDE.md | **Ponechat**, ale scéna jako samostatný soubor ve stejném PR |
| Odstavec nápovědy ke každé funkci | CLAUDE.md | **Ponechat** ve stejném PR; přesunout do skill / rules |
| Rozdělit soubor nad 250 řádků hned, samostatným commitem | CLAUDE.md | **Zmírnit**: 400 zůstane tvrdý limit v CI, 250 jen varování; dělení jako samostatný PR s auto-merge |
| Paměť „push na main po každé úpravě“, „CI ~20 min“, „dva paralelní proudy“ | paměť | **Smazat** (zastaralé) |
| „Každé pravidlo = test“, „oprava = nejdřív test“, vše přes příkaz z registru | CLAUDE.md | **Ponechat**; jsou to kontroly, které stroj vynutí |

## 5. Plán zavedení: pět kroků podle dopadu

Odhady pracnosti jsou hrubé (**odvození**) a počítají s jednou pracovní session na krok.

**Krok 1: úklid pravidel a stupně úkolů (největší dopad, ~1 session, 2–3 h).** Sepsat `pracovni-postup.md` znovu na jednu stránku se třemi stupni (4.2). Zkrátit CLAUDE.md. Opravit 12 rozporů a smazat zastaralou paměť (4.10). Zrušit bránu modelu a effortu, připomínky `/clear` a ruční chybovost. Potřebuje váš souhlas, protože mění rozhodnutí v `docs/`. Hned potom poběží drobnosti bez rituálu, i když se zbytek ještě nezmění.

**Krok 2: PR s auto-merge a rychlá vnitřní smyčka (~1 session, 2–4 h).** Zapnout auto-merge a ochranu `main` (povinné kontroly, aktuální větev). Pouštět e2e na každém PR. Přidat Stop hook (`typecheck` + `vitest related`) a kontrolu smazaných testů a změněných zlatých snímků. Zrušit místní plný běh. Tím by drobnost měla klesnout k ~15–20 min (CI ~5 min + nasazení ~5,5 min + práce). To je **odhad**, ověří ho měření z kroku 5.

**Krok 3: souběh bez kolizí (~1–2 sessions).** Uklidit 66 worktree a 69 větví. Nastavit `worktree.symlinkDirectories`. Rozdělit sdílené soubory (scény po souborech, zlaté snímky po ukázkách) a přidat port podle worktree a CI hlídání jednoho PR se `SCHEMA_VERSION`. Pak spustit tři sessions v různých oblastech.

**Krok 4: přepínače a náhledy podle větve (~1–2 sessions).** Přidat `flags.ts`, čtení z URL, test platnosti a limit počtu. Rozšířit `pages.yml` na N náhledových míst. Zavést denní „dávku ke schválení“ (jedna stránka nebo zpráva s odkazy a obrázky).

**Krok 5: měření a kvalita geometrie (průběžně, 2–3 sessions).** Skript lead time z `gh api`. Karanténa flaky testů. Generování zlatých snímků jen v CI. Testy vlastností (fast-check) pro napojení stěn a desek. Týdenní úklidová session. Po dvou týdnech porovnat medián lead time s dnešními ~60 min.

## 6. Rizika a co sledovat

**Víc změn znamená víc nestability, pokud kontroly nestačí.** DORA 2025 uvádí, že AI zvyšuje propustnost i nestabilitu a že silné systémy těží, slabé se zhoršují ([Google Cloud](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report)). Váš projekt má silný základ: 668 testových souborů, zlaté snímky, ESLint pravidla. Slabé místo jsou geometrické regrese, které test projde a vy je najdete očima. Proto patří testy vlastností a galerie klíčových scén do kroku 5, ne „někdy“. **Sledovat:** chyby nalezené uživatelem za týden. Když porostou, zpomalit auto-merge pro jádro geometrie (vyžadovat náhled).

**Auto-merge se spoléhá na úplnost CI.** `vitest related` mine testy dostupné přes registr, takže celé CI na PR je nepostradatelné. Žádný „rychlý průchod“ mimo CI nesmí existovat. Ochrana větve to vynutí, próza ne.

**Přepínače se hromadí.** Bez data platnosti a limitu z nich bude trvalý dluh ([Fowler](https://martinfowler.com/articles/feature-toggles.html)). **Sledovat:** počet aktivních přepínačů (cíl ≤5) a stáří nejstaršího.

**Únava z dohledu.** Souběžní agenti jsou „překvapivě efektivní, ale mentálně vyčerpávající“ ([Willison](https://simonwillison.net/2025/Oct/7/vibe-engineering/)). Studie mluví o „AI brain fry“ a rozhodovací únavě ([Built In](https://builtin.com/articles/ai-brain-fry-software-developers)). Hashimoto vypnul upozornění agentů, protože „je na člověku, kdy agenta vyruší“ ([Hashimoto](https://mitchellh.com/writing/my-ai-adoption-journey)). **Sledovat:** frontu „čeká na schválení“. Když přeroste 2, ubrat sessions, ne přidávat čas.

**Kolize v nových místech.** I s worktree zůstává sdílený `main`, fronta CI a nasazení Pages, které jdou za sebou. **Sledovat:** počet zrušených nebo opakovaných běhů CI za den (2026-12-09 to byly 4).

**Náhledy jsou veřejné.** Repo je veřejné, takže náhledy i přepínače uvidí kdokoli s odkazem. To odpovídá pravidlu „žádná reálná data klientů“, ale ukázková data v náhledech musí zůstat vymyšlená.

**Zahozené pokusy jsou normální.** Cherny zahodí 10–20 % sessions. Anthropic radí po dvou neúspěšných opravách začít znovu s lepším zadáním místo třetí opravy ([InfoQ](https://www.infoq.com/news/2026/01/claude-code-creator-workflow); [Best practices](https://code.claude.com/docs/en/best-practices)). Lehký postup dělá restart levným. Těžký rituál z něj dělá ztrátu hodiny.

**Nejistota doporučení.** Neexistuje studie, která by měřila lead time před a po odstranění rituálů u týmu s agenty. Doporučení stojí na průzkumech DORA, doporučeních Anthropicu a zkušenostech jednotlivců. Proto je krok 5 (měření) povinný. Pokud medián drobnosti po krocích 1–2 neklesne pod ~25 min, hledat příčinu v datech, ne přidávat pravidla.

## Závěr

Projekt nemá problém s kvalitou agentů ani se zdrojem testů. Má je až nadbytek. Problém je, že každé poučení přidalo pravidlo, a ne automatickou kontrolu, takže pevná cena kroku rostla, až převážila samotnou práci. Totéž říká oficiální doporučení Anthropicu: rada, která začne působit jako zbytečná byrokracie (busywork), patří do seznamu věcí, které už není potřeba dělat. Největší posun nepřinese rychlejší model ani další dokument. Přinese ho přesun dvou věcí: limitu z programování na lidské schválení a pravidel z prózy do CI a hooků. Pak může tarif Max pracovat ve třech souběžných proudech a vy se díváte jen na hotové obrázky a odkazy.
