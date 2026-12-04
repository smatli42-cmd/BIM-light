# Návrh – schodiště „geometrie rukou, konstrukce promptem“ a AI v aplikaci

Průzkum 2026-12-04 (Claude Code, vedlejší session). **Návrh k rozhodnutí uživatele, nic se neprogramuje.**
Navazuje na nový směr uživatele (2026-12-04): AI je nezbytná; u složitých prvků se ručně kreslí jen hlavní
geometrie, konstrukce a vzhled se zadají promptem. Stav schodišť: `docs/STAV-schodiste.md`, katalog
`docs/katalog-schodiste-zabradli.md`. Zdroje z praxe jsou u každého řádku; **NEOVĚŘENO** = zdroj se nenašel.

## Shrnutí

- V české praxi RD a BD převládají čtyři skupiny: **monolitické ŽB s obkladem** (dlažba, kámen, dřevo –
  „schody na beton“), **samonosné dřevěné** (schodnicové / bočnicové), **ocelová schodnice + dřevěné stupně**
  a **výrobková** (vřetenová, půdní skládací). Konzolové a zavěšené jsou okrajové.
- Konstrukci jde složit z **10 dílů** (nosná deska, schodnice, bočnice, nášlap, podstupnice, obklad, podesta,
  podpora, kotvení, sokl) s několika proměnnými. Dnešní typ schodiště jich zná asi polovinu – slovník je
  rozšíření, ne přestavba.
- Architekt v DSP / DPS určuje **geometrii, počet a rozměr stupňů, materiál a povrch**; konstrukční detaily
  a výrobní výkres dělá výrobce **po zaměření na stavbě**. Program má tedy hlídat hlavně geometrii a skladbu
  vrstev (obklad mění první a poslední stupeň), ne výrobní detail.
- **Hranice:** rukou obrys a výška (čára nebo obrys ramen, podesty, směr výstupu), stupně dělí jádro podle
  ČSN; promptem **typ konstrukce** = skladba z dílů, uložená jako běžný typ, znovu použitelná bez AI.
- AI zapisuje **jen přes registr příkazů** (už existuje, 448 nástrojů). Nový je jen „návrh → náhled →
  potvrzení → jeden krok Zpět“ a klíč uživatele uložený jen u něj. Typický dotaz na schodiště stojí
  odhadem **0,05–0,15 USD** (Sonnet 5.5).
- **První etapa:** jeden typ konstrukce („dřevěné nášlapy na ŽB desce“) zadaný promptem v Claude Code přes
  registr, bez okna v aplikaci – ověří slovník dřív, než se staví rozhraní.

---

## Část A – schodiště v české praxi

### A1. Konstrukce, které se v RD a BD staví

| Konstrukce (jak se o ní mluví) | Popis | Materiály | Častost v RD / BD | Dnes v BIM-light | Zdroj |
|---|---|---|---|---|---|
| **Monolitické ŽB deskové** („betonové schody“) | deska ramene se stupni, součást hrubé stavby | ŽB + obklad dlažba, kámen, dřevo, PVC, koberec | běžné; v BD prakticky vždy | `slab` (bez obkladu jako vrstvy) | [eStav 2473](https://www.estav.cz/cz/2473.konstrukcni-reseni-vnitrnich-schodist), [ČS 2618](https://www.ceskestavby.cz/clanky/vybirate-schodiste-2618.html) |
| **Obklad betonového schodiště dřevem** („schody na beton“) | na hotový beton se lepí nášlap a podstupnice vyrobené po zaměření | dub / buk spárovka 28–40 mm, podstupnice dřevo nebo bílá deska / stěrka | v poptávkách velmi časté (anekdoticky) | nášlap jako díl ano, obklad jako vrstva ne | [nejřemeslníci 778135](https://www.nejremeslnici.cz/reference/778135-schody), [727811](https://www.nejremeslnici.cz/reference/727811-oblozeni-schodiete) |
| **Samonosné dřevěné – schodnicové** | stupně na 1 středové nebo 2 schodnicích pod stupni | dřevo (buk, dub, jasan) | podle eStavu „nejčastěji do RD“ (samonosné celkem) | `carriage` | [eStav 2473](https://www.estav.cz/cz/2473.konstrukcni-reseni-vnitrnich-schodist) |
| **Samonosné dřevěné – bočnicové** (zadlabané, sedlové) | stupně mezi dvěma bočnicemi, zadlabané nebo nasedlané, s podstupnicí i bez | dřevo, kov | běžné | `stringers` (bez zadlabání / sedla) | [ČS 5685](https://www.ceskestavby.cz/clanky/schody-5685.html), [eStav 2760](https://www.estav.cz/cz/2760.konstrukce-vyroba-a-montaz-dreveneho-schodiste) |
| **Ocelová schodnice + dřevěné stupně** („kombinované“) | středová nebo boční ocelová schodnice, stupně šroubované (M12) | ocel + dřevo | „oblíbená, vzdušná a variabilní“ | `carriage` / `stringers`, S5a | [ČS 2618](https://www.ceskestavby.cz/clanky/vybirate-schodiste-2618.html), [Kaufland](https://www.kaufland.cz/product/537165662/) |
| **Konzolové** (vetknuté, „vzdušné“) | stupně vetknuté do nosné stěny | dřevo, kámen, ocel | méně časté; vyžaduje pevnou stěnu | `cantilever` | [ČS 6322](https://www.ceskestavby.cz/clanky/schody-zabradli-schodiste-6322.html) |
| Zavěšené | táhla ke stropu / podestě | dřevo, ocel | okrajové | ne | [eStav 2473](https://www.estav.cz/cz/2473.konstrukcni-reseni-vnitrnich-schodist) |
| **Vřetenové / točité výrobkové** | kolem sloupu, montované | ocel, dřevo, kámen, sklo | oblíbené při malém prostoru | ne (S4 rozpracováno) | [ČS 2618](https://www.ceskestavby.cz/clanky/vybirate-schodiste-2618.html) |
| **Půdní skládací** | výrobek do otvoru ve stropě | dřevo, kov | samostatná kategorie (Fakro, Dolle) | ne (katalog bod 10) | [Fakro](https://www.fakro.sk/att/LOCAL/CZECH/FAKRO_Pudni-schody.pdf) |
| Prefabrikované ŽB | dílce / stupně, konfigurátor na míru | beton | NEOVĚŘENO | ne | [Presbeton](https://flexi.presbeton.cz/file/preview/27-schodistove-stupne-montovana-schodiste), [ČS 30724](https://www.ceskestavby.cz/clanky/diskuze/video-betonove-schodiste-na-miru-vyzkousejte-novy-konfigurator-30724.html) |
| Celokovové | hlavně pomocná, venkovní, únikové | ocel, plech | okrajové v RD | `stringers` + kovové nášlapy | [ČS 2618](https://www.ceskestavby.cz/clanky/vybirate-schodiste-2618.html) |

**Pojmy pro prompt** (zdroje výše + [eStav 2480 názvosloví](https://www.estav.cz/cz/2480.schodiste-rozumite-jeho-nazvoslovi)):
monolitické / betonové, schody na beton, obklad, samonosné, schodnicové, středová / boční schodnice, bočnice,
zadlabané, sedlové, konzolové, vetknuté, zavěšené, vřetenové, točité, půdní, nášlap, stupnice, podstupnice,
otevřené (bez podstupnic), podesta, mezipodesta, zrcadlo, konstrukční výška (KV), zábradlí, madlo.
Bez zdroje (z běžné řeči, NEOVĚŘENO): přesah / nos, sokl, lišta, plovoucí schody.

### A2. Slovník konstrukce – díly a proměnné

Návrh: typ schodiště = **nosná konstrukce + seznam dílů**, každý díl s proměnnými. AI (i ruka v Editoru
typů) skládá jen z těchto dílů – nic, co jádro neumí nakreslit, spočítat a vyvést do IFC.

| Díl | Proměnné | Typické hodnoty z praxe | Zdroj | Dnes v typu |
|---|---|---|---|---|
| **Nosná deska** (ŽB) | tloušťka kolmo, materiál, tvar spodku (rovný / zubový) | rameno 150, podesta 220 (příklad ČVUT) | [ČVUT cv08](https://people.fsv.cvut.cz/~holanjak/vyuka/BK01/prezentace/ZS24/cv08.pdf) | `slabThickness`, `materialId` |
| **Schodnice pod stupni** | počet / poloha (1 střed, 2), tvar (rovná / zubová), profil nebo průřez, materiál | ocel plech 3–10 mm / plochá ocel 250×10; dřevo NEOVĚŘENO | [Kaufland](https://www.kaufland.cz/product/537165662/), [TZB fórum](https://forum.tzb-info.cz/158563-schodiste) | `stringers` (layout center) |
| **Bočnice** | tloušťka, výška, odsazení, uložení stupňů (zadlabané / sedlové / na konzolkách), materiál | dřevo; venkovní bočnice 80–100 mm (fórum DE) | [eStav 2760](https://www.estav.cz/cz/2760.konstrukce-vyroba-a-montaz-dreveneho-schodiste), [bau.de](https://bau.de/forum/neubau/12465.php) | `stringers` (layout sides) bez uložení |
| **Nášlap** (stupeň) | tloušťka, materiál, přesah přes nižší stupeň, hrana (ostrá / zaoblená), protiskluz | masiv samonosný 40–50 mm; obklad 28–40 mm; přesah 25–40 (NEOVĚŘENO pro CZ) | [ČS 6322](https://www.ceskestavby.cz/clanky/schody-zabradli-schodiste-6322.html), [poradte](https://www.poradte.cz/domacnost-a-bydleni/61620-sklon-schodu-pridani-jednoho-schodu.html) | `treads.thickness / nosing / materialId` |
| **Podstupnice** | ano / ne, tloušťka, materiál, poloha (za / pod nášlapem) | volitelná; bez ní lehčí, méně bezpečné pro děti; tloušťka NEOVĚŘENO | [eStav 2480](https://www.estav.cz/cz/2480.schodiste-rozumite-jeho-nazvoslovi) | jen `treads.open` |
| **Obklad** (vrstva na nosné desce) | tloušťka nášlapu a podstupnice, lepidlo / podklad, materiál; **vyrovnání prvního a posledního stupně** | dlažba 10 + lepidlo 5, dřevo 20–40 (NEOVĚŘENO) | [poradte 34078](https://www.poradte.cz/domacnost-a-bydleni/34078-jak-upravit-betonove-schody-s-naslapy.html) | ne |
| **Podesta** | deska / rám, tloušťka, pochozí vrstva (jako nášlap) | ŽB 200–220; ocel rám + dřevo | [ČVUT cv08](https://people.fsv.cvut.cz/~holanjak/vyuka/BK01/prezentace/ZS24/cv08.pdf) | `landing` slab / frame |
| **Podpora** | sloupek (profil), patka | jekl 100/100/5 (S5a) | NEOVĚŘENO z praxe | `supports`, `startFooting` |
| **Kotvení** | do stěny / do stropu / do podlahy, druh (vetknutí, chemická kotva, konzolka) | jen kvalitativně | [ČS 6322](https://www.ceskestavby.cz/clanky/schody-zabradli-schodiste-6322.html) | jen `cantilever` + `wallId` |
| **Sokl / lišta** | výška, tloušťka, materiál, strana | NEOVĚŘENO | – | ne |
| Zábradlí (jen napojení) | strana, kotvení shora / z boku | výška 1000 (900–1100), průsvit ≤ 120 | [eStav 2480](https://www.estav.cz/cz/2480.schodiste-rozumite-jeho-nazvoslovi) | samostatný prvek `railing` |

Předloha pro výčty: Archicad dělí konstrukci schodiště na **monolit / schodnice / bočnice / konzola** a u každé
nastavuje profil, tvar spodku a tloušťku ([Graphisoft nápověda](https://help.graphisoft.com/AC/29/CZE/_AC29_Help/060_ElementParameters/060_ElementParameters-30.htm)) –
odpovídá dnešním čtyřem `structure`. **Konfigurátory výrobců** (Bauhaus, Wellhöfer) se ptají na
KV / výšku podlaží, otvor ve stropě, tvar, dřevinu, zábradlí a madlo; tloušťky a přesahy volí výrobce
([Bauhaus konfigurátory](https://www.bauhaus.info/konfiguratoren/treppenkonfiguratoren),
[Wellhöfer](https://www.energie-fachberater.de/helfer/raumspartreppen-konfigurator.php)). Konfigurátory
českých výrobců se dohledat nepodařilo.

**Úskalí z praxe, která má jádro hlídat:**

| Úskalí | Co z toho plyne pro jádro | Zdroj |
|---|---|---|
| Obklad zvedá první stupeň a snižuje poslední; 1 cm je při chůzi znát | výšky stupňů počítat **od hotové podlahy k hotové podlaze**; ŽB stupně nižší o obklad; kontrola „první / poslední stupeň“ | [poradte 61620](https://www.poradte.cz/domacnost-a-bydleni/61620-sklon-schodu-pridani-jednoho-schodu.html), [eStav 1966](https://www.estav.cz/cz/1966) |
| Odchylky betonu 3–25 mm, dodatečně těžko opravitelné | výrobce zaměřuje; v programu stačí geometrie a skladba, ne výrobní přesnost | [ČS 2618](https://www.ceskestavby.cz/clanky/vybirate-schodiste-2618.html), [eStav 2760](https://www.estav.cz/cz/2760.konstrukce-vyroba-a-montaz-dreveneho-schodiste) |
| Otevřené stupně – prach, bezpečnost dětí | upozornění, ne chyba | [ČS 5685](https://www.ceskestavby.cz/clanky/schody-5685.html) |
| Konzolové jen do pevné stěny | kontrola materiálu / tloušťky hostitelské stěny | [ČS 6322](https://www.ceskestavby.cz/clanky/schody-zabradli-schodiste-6322.html) |

### A3. Co architekt kreslí a předepisuje × co nechává výrobci

| Kde | Architekt (DSP / DPS) | Výrobce | Zdroj |
|---|---|---|---|
| Zadání | KV od hotové podlahy k hotové podlaze, počet stupňů, h × b, sklon, šířka, materiál a povrch, zábradlí | návrh na míru podle zaměření | [ČS 2618](https://www.ceskestavby.cz/clanky/vybirate-schodiste-2618.html), [TZB-info](https://www.tzb-info.cz/docu/tabulky/0001/000146_help.html) |
| Zaměření | – | na stavbě po hrubé stavbě, u obkladu i po podlahách | [nejřemeslníci 727811](https://www.nejremeslnici.cz/reference/727811-oblozeni-schodiete), [553142](https://www.nejremeslnici.cz/reference/553142-vyroba-a-montaz-schodu) |
| Certifikace | – | výrobce (ČSN EN 16481 dřevěná, geometrie ČSN 73 4130) | [eStav 2760](https://www.estav.cz/cz/2760.konstrukce-vyroba-a-montaz-dreveneho-schodiste) |
| Výrobní výkres, spoje, šrouby | – | výrobce (NEOVĚŘENO výslovně, odpovídá praxi) | – |
| Půdorys, řez, detail, výpis | podle zvyklosti: půdorys s čísly stupňů, výstupní čárou a zlomem; řez s KV, h × b, podchodnou výškou; detail nástupu / výstupu a skladby obkladu; výpis (typ, materiál) | – | **NEOVĚŘENO** – vzorový český výkres schodiště se nenašel |

**Porovnání s dnešní kresbou BIM-light** (`docs/STAV-schodiste.md`): půdorys (čísla stupňů, výstupní čára,
zlom v rovině řezu, skryté schodnice), řez po dílech a materiálech, otvor ve stropě, IFC a `stair.list`
pokrývají vše, co architekt kreslí. **Chybí:** skladba obkladu v řezu (nášlap + lepidlo na ŽB) a vyrovnání
prvního / posledního stupně, kóta KV „hotová → hotová podlaha“, detail nástupu, výpis schodišť (S5b).
**Přebývá vůči praxi:** výrobní podrobnosti, které dělá výrobce (patky, profily sloupků) – mohou zůstat,
ale nemají být v cestě architektovi.

### A4. Hranice ruka × prompt

| Co | Kdo | Proč |
|---|---|---|
| Obrys a poloha: výstupní čára **nebo** obrys ramen, podesty, směr výstupu, šířka | **ruka** | geometrii architekt vidí a ladí v půdorysu; AI ji z textu odhaduje špatně (viz B1) |
| Výška: vazba na podlaží (KV) | **ruka / výchozí** | už dnes z podlaží (základ 12) |
| Rozdělení na stupně (n, h, b, zabíhavé) | **jádro podle ČSN** | deterministické, opakovatelné; AI jen čte výsledek a kontrolu |
| Přepsání počtu stupňů, metody zabíhání | ruka i prompt (stejný příkaz `stair.update`) | „o stupeň víc“ je parametr, ne kresba |
| Konstrukce, materiály, tloušťky, přesahy, podstupnice, obklad | **prompt** → typ | slovník A2; výsledek je **typ schodiště** v projektu, znovu použitelný bez AI |
| Jeden stupeň jinak (širší první stupeň, jiný materiál, bez podstupnice) | prompt nebo info box → **výjimka dílu** `overrides['tread:1']` se zámkem | katalog bod 8 už počítá s `overrides`; nemění typ, přepočet zamčený díl nechá |
| Kontrola ČSN | **jádro**, AI ji dostane jako zpětnou vazbu | AI navrhne, jádro rozhodne, co splňuje |

Doporučení: ruční kreslení zjednodušit na **čáru nebo obrys + šířku + výšku** (dnešní nástroj to umí,
přebývají v něm nastavení konstrukce). Všechno ostatní je typ, ten jde vybrat ze seznamu, upravit v Editoru
typů, nebo **popsat promptem**.

### A5. Co z dnešního kódu zůstane

| Část (`packages/core/src/stair/`, 42 souborů, ~4400 ř.) | Osud | Poznámka |
|---|---|---|
| Výpočet `calc`, `layout`, `winders`, `walk`, `checks`, `headroom`, sady pravidel | **zůstává** | jádro „rozděl stupně podle ČSN“ – přesně to, co má zůstat deterministické |
| Výstupní čára `points`, `lineAt`, `corners`, předvolby `presets` | **zůstává** | ruční geometrie; předvolby slouží AI i ruce |
| Typ `StairType` (`structure`, `treads`, `stringers`, `landing`) | **rozšíří se** | na slovník dílů (A2): obklad, podstupnice zvlášť, uložení v bočnici, sokl; migrace |
| 3D / řez po dílech `solids-assembled`, `section`, IFC | **zůstává, rozšíří se** | nový díl = nové těleso; obklad jako vrstva |
| Podpory, patky (S5a) | zůstává | výrobní detail, ale neškodí |
| Příkazy `stair.*`, `stairType.*`, `stairRules.update` (12) | zůstávají | AI je volá už dnes; přibude `stairType.compose` nebo rozšíření `stairType.create` o díly |
| Nástroj a info box (`apps/web/src/ui/stair/`, ~940 ř.) | **zjednoduší se** | sekce konstrukce (Nášlapy / Schodnice / Podesta) se přesunou do Editoru typů a promptu |
| Náčrt (S4b), točité / vřetenové | odloženo | rozhodne uživatel (otázka 3) |

---

## Část B – AI uvnitř aplikace

### B1. AI v BIM a CAD dnes

| Nástroj | Co AI dělá | Co se osvědčilo | Stížnosti | Zdroj |
|---|---|---|---|---|
| Archicad AI Assistant (29 beta, 30) | chat k ovládání, hledání prvků | správně vyfiltroval dveře užší než mez | jen hledání, ne výpočty; zná jen vestavěné vlastnosti | [Architosh](https://architosh.com/2026/02/product-review-archicad-29-with-ai-assistant-beta/) |
| Archicad AI Visualizer | render z modelu | inspirace v rané fázi | „odvádí od oprav jádra“ | [Graphisoft fórum](https://community.graphisoft.com/t5/Archicad-AI-Visualizer/Archicad-AI-Visualiser-is-there-a-purpose-for-it/m-p/591272) |
| Tapir / `archicad-mcp` (komunita) | LLM volá JSON API Archicadu | 137–173 příkazů přes MCP | vyžaduje doplněk | [PyPI tapir-archicad-mcp](https://pypi.org/project/tapir-archicad-mcp/), [archicad-mcp](https://pypi.org/project/archicad-mcp/) |
| Autodesk Assistant (Revit 2027, náhled) | chat | – | sám dokument varuje před nepochopením; uživatelé: slabší než pluginy s MCP | [Autodesk omezení](https://help.autodesk.com/cloudhelp/ENU/Assistant-User-Guide/files/assistant-topics/AA_Limitations.html), [Revit Ideas](https://forums.autodesk.com/t5/revit-ideas/remove-autodesk-ai-assistant/idi-p/14083991) |
| Revit Public MCP Server (2027, náhled) | **jen čtení** modelu; zápis plánují zvlášť | oficiální | zápis zatím není | [Autodesk blog 2026-06](https://www.autodesk.com/blogs/aec/2026/06/17/revit-public-mcp-server/) |
| Snaptrude AI agent | z hmot BIM model | tvrzení výrobce (LoD 400 za minuty) | úzké hrdlo je kontrola výsledku | [MarketScale](https://www.marketscale.com/industries/engineering-and-construction/snaptrude-says-its-new-ai-agent-builds-lod-400-bim-models-in-minutes.md) |
| Text2BIM (výzkum) | víc agentů volá nástroje BIM programu | sémantika místo „hezkého tvaru“ | výsledek musí zkontrolovat odborník | [arXiv 2408.08054](https://arxiv.org/html/2408.08054) |

Závěr: obor jde cestou **„AI volá pojmenované příkazy“** (MCP), odděluje čtení a zápis a narazil na
**kontrolu výsledku**. BIM-light má registr s JSON schématy od začátku (základy 6, 15) – to, o co se ostatní
teprve snaží. Vectorworks a Hypar / Finch / Maket se ověřit nepodařilo.

### B2. Jak AI připojit

**Klíč a cesta k API**

| | Web (teď) | Desktop Tauri (později) |
|---|---|---|
| Klíč | uživatel vloží svůj klíč; uložen jen v jeho prohlížeči (IndexedDB přes `Platform`, základ 13), nikdy v repu ani na serveru | klíčenka systému (Windows Credential Manager / Keychain) přes Rust; `localStorage` ve WebView je nešifrovaný soubor ([dev.to](https://dev.to/hiyoyok/storing-api-keys-safely-in-a-tauri-app-dont-just-use-localstorage-2i71)); alternativa plugin [Stronghold](https://v2.tauri.app/plugin/stronghold) |
| Volání | přímo z prohlížeče na `api.anthropic.com` s hlavičkou `anthropic-dangerous-direct-browser-access: true`; SDK chce `dangerouslyAllowBrowser` ([Simon Willison](https://simonwillison.net/2024/Aug/23/anthropic-dangerous-direct-browser-access), [SDK TS](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript.md)). Pro „vlastní klíč uživatele“ přijatelné; riziko = únik klíče přes XSS | z Rustu (HTTP), klíč frontend nevidí, bez CORS |
| MCP | – | obálka Tauri může vystavit registr jako MCP server (rozhodnutí platforma, obálka „až se bude napojovat AI přes MCP“) → AI zvenku (Claude Desktop / Code) |

Žádný sdílený klíč ani vlastní server: repo je veřejné a projekt nemá backend.

**Cena** – ceník [platform.claude.com/…/pricing](https://platform.claude.com/docs/en/about-claude/pricing),
načteno 2026-12-04 (USD za milion tokenů):

| Model | Vstup | Výstup | Čtení z cache |
|---|---|---|---|
| Haiku 5.5 (prompt do 100 tis.) | 0,10 | 0,50 | 0,01 |
| Sonnet 5.5 | 2 | 10 | 0,10 |
| Opus 5.5 | 4 | 20 | 0,20 |

Odhad (výpočet, ne měření): celý registr = 448 nástrojů, **432 KB JSON ≈ 130–150 tis. tokenů** – posílat
všechno nejde, AI dostane jen **sadu nástrojů úlohy** (schodiště: 16 nástrojů `stair*`, 27 KB ≈ 8–9 tis.
tokenů). Dotaz „konstrukce schodiště promptem“: ~12 tis. tokenů vstupu × 3–4 kola volání (definice nástrojů
z cache) + ~2 tis. výstupu → **Sonnet 5.5 asi 0,05–0,10 USD, Opus 5.5 asi 0,10–0,20 USD** za dotaz.
Minimální nákup kreditu 5 USD (ceník).

**Soukromí a offline**

- API data Anthropic podle obchodních podmínek **netrénuje** ([Commercial Terms](https://www.anthropic.com/legal/commercial-terms));
  smazání do 30 dnů, výjimky (porušení pravidel, zpětná vazba) – [privacy.claude.com](https://privacy.claude.com/en/articles/7996866).
- Odchází jen to, co AI dotazy přečte (výřez modelu), ne celý soubor. V nápovědě jedna jasná věta, co se posílá;
  AI zapnout až výslovně (výchozí vypnuto).
- Offline: AI nejde, **program funguje celý bez ní** – typ vzniklý promptem je běžný typ v projektu.

**Jak AI zapisuje do modelu** (vzor: MCP „člověk ve smyčce“ –
[MCP spec](https://modelcontextprotocol.io/specification/draft/server/tools), oddělení čtení / zápisu u Autodesku):

1. Dotazy (`readOnly`) běží hned, bez potvrzení.
2. Příkazy AI se **nesepisují rovnou**: sbírají se do dávky a přehrají na kopii modelu (`Editor.preview`
   už existuje); aplikace ukáže **náhled** (vykreslený prvek) a seznam změn „nový typ SCH2, schodiště 1 → SCH2“.
3. **Potvrdit** = celá dávka jako **jeden krok Zpět** (historie umí `mark` / `squash` – už se používá u úprav
   skupiny). **Zahodit** = `rollback`.
4. Chyby jádra (`invalid-params`, `not-found`) a **Kontrola ČSN** se vrací AI jako výsledek nástroje – AI
   opraví sama, než ukáže náhled.
5. Schémata nástrojů s `strict: true` ([strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use));
   smysl (stupeň mimo schodiště) hlídá stejně jádro.

### B3. Co musí poskytnout jádro

| Potřeba | Stav | Co doplnit |
|---|---|---|
| Popis a schéma každého příkazu a dotazu | **hotovo** (`ToolDescription`, test `ai/tools.test.ts`) | – |
| Čitelné chyby | hotovo (`unknown-tool`, `invalid-params`, `not-found`) | – |
| **Sady nástrojů po úlohách** | ne | skupina nástrojů podle druhu (registr druhů 5a už je) – „schodiště“, „stěny“… |
| **Slovník konstrukce jako schéma** | ne | díly A2 jako JSON schéma typu; výčty materiálů z knihovny; popis dílů česky pro AI |
| Kontrola ČSN jako zpětná vazba | částečně (`stair.list` › kontroly) | dotaz `stair.check` vracející jen porušení a návrh opravy |
| Náhled dávky a jeden krok Zpět | základ ano (`preview`, `mark`/`squash`) | příkaz pro dávku (`batch.apply`) se seznamem změn |
| Znovupoužití bez AI | ano (typ v projektu, knihovna, základ 21) | uložit k typu i původní prompt (jen text, pro dohledání) |

---

## Doporučený postup v malých etapách

| Etapa | Obsah | Jak vyzkoušet |
|---|---|---|
| **AI-0** (nejmenší) | Jeden typ „**dřevěné nášlapy a podstupnice na ŽB desce**“ (obklad) zadaný promptem **v Claude Code** přes existující registr (`aiClient` / scénář), bez okna v aplikaci. Doplní se jen díl **obklad** + vyrovnání prvního a posledního stupně. | scénář `ai/scenario-*.test.ts` + ukázka `?ukazka=…`; uživatel napíše prompt Claude Code, výsledek vidí na webu |
| AI-1 | Slovník konstrukce: všechny díly A2 jako schéma typu, migrace, kresba 3D / řez / IFC nových dílů | Editor typů ručně; Claude Code promptem |
| AI-2 | Okno AI v aplikaci (web): vlastní klíč, sada nástrojů schodiště, náhled dávky, Potvrdit / Zahodit, jeden krok Zpět | na webu se svým klíčem |
| AI-3 | Výjimka jednoho stupně (`overrides`) promptem i v info boxu; zjednodušení nástroje schodiště (jen geometrie) | prompt „první stupeň o 100 mm širší“ |
| AI-4 | Další prvky (nábytek, krov, okna) stejnou cestou; Tauri + MCP server | – |

---

## Otázky pro uživatele

1. **Souhlasíte s hranicí A4** – rukou čára / obrys + výška, stupně počítá jádro podle ČSN, konstrukce a
   vzhled promptem jako **typ**?
2. **První etapa AI-0** s konstrukcí „dřevo na ŽB“ (nejčastější v RD), nebo „ocelová schodnice + dřevěné stupně“
   (váš vzor 9b)?
3. Náčrt (S4b), točité a vřetenové schodiště: **odložit** za AI-2, nebo zrušit (vřetenová jsou výrobky z katalogu)?
4. Klíč k API: souhlasíte, že **každý uživatel vloží svůj klíč** a bez něj program funguje jen bez AI?
5. Máte **vzorový výkres schodiště** z vlastní praxe (půdorys, řez, detail, výpis)? Podle něj se doladí A3.

## Co se ověřit nepodařilo

- Konfigurátory a katalogové hodnoty českých výrobců (Kalužík, Mobirolo, Atrium, Fontanot) – vyhledávání je
  nevrátilo; tloušťka podstupnice, přesah, kotvení, sokl jsou bez českého zdroje.
- Zvyklost výkresu schodiště v DSP / DPS (vzorový výkres).
- Hodnoty ČSN 73 4130 a ČSN EN 16481 z textu normy.
- Oficiální dokument Anthropicu k hlavičce pro volání z prohlížeče (jen sekundární zdroj).
- AI ve Vectorworks a nástroje Hypar / Finch / Maket.
