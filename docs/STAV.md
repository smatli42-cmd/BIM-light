# BIM-light – stav práce

Aktualizuje Claude Code na konci každého kroku. Poslední změna: 2026-12-09 – deska sleduje stěny DS2: rozhraní vazby hran (`docs/STAV-desky.md`); most k AI: port naživo na požádání (jen okno, které program potřebuje; 20 portů, srozumitelná hláška při obsazení, `docs/STAV-ai.md`); čáry schodiště a zábradlí v půdorysu tenké (`docs/STAV-zobrazeni.md`); most k AI: celý registr přes `command_find` / `command_run` (stěny, desky, podlaží…; `docs/STAV-ai.md`); most k AI: soubor vs. připojený program (varování, načtení programu po uložení souboru, `docs/STAV-ai.md`); deska sleduje stěny DS1b: nová / posunutá stěna naváže volnou hranu desky, rozdělení hrany, kopie se stěnami, `slab.setEdgeLink`, `slab.edges`, `wall.slabs` (`docs/STAV-desky.md`); výběr mostu „okno, které volá“: app_list zvýrazní tlačítko svého okna, jediný volající se připojí sám (`docs/STAV-ai.md`); výběr mostu při víc oknech Claude Code (`docs/STAV-ai.md`); návrh Deska sleduje stěny schválen s pravidlem dotyku (`docs/navrh-deska-sleduje-steny.md`); šablony SP4: Soubor › Převzít nastavení…, Uložit do šablony…, „šablona má změny“, most k AI (`docs/STAV-zobrazeni.md`); obrázky voleb schodiště v Editoru typů (`docs/STAV-schodiste.md`); 2026-12-08 – šablony SP3: Soubor › Nový ze šablony, Uložit jako šablonu, Šablony…, `.bimtpl`, most k AI (`docs/STAV-zobrazeni.md`); pohledy SP2: Obsah › Pohledy, upraveno oproti stylu, zámek, pravidla pohledu (`docs/STAV-zobrazeni.md`); styly SP1: styl jako sada, správa stylů, výchozí fáze (`docs/STAV-zobrazeni.md`); nastavení zobrazení NZ2: okno s náhledem, Podrobnosti, Jednoduché / Podrobné, barva, „proč“ v info boxu (`docs/STAV-zobrazeni.md`); dělení ploch D1: nástroj Dělit, díly i do L, n × m, Sloučit, migrace ploch přes zóny (`docs/STAV-povrchy.md`); most k AI naživo M2: snímek plátna 2D / 3D (`app_capture`), `app_view`, `app_selection`, chyby programu v `app_state` (`docs/STAV-ai.md`); M1: Soubor › Připojit AI, dávka = jeden krok Zpět, zámek, Přerušit; nastavení zobrazení NZ1: položky kresby, významy čar, okno Nastavení zobrazení (`docs/STAV-zobrazeni.md`); kopie prvků mezi projekty: schránka s plnými daty, Ctrl+C / Ctrl+V mezi kartami, soubor `.bimmod`, most k AI (`docs/STAV-kopie-mezi-projekty.md`); návrh mostu k AI naživo (`docs/navrh-most-nazivo.md`, k potvrzení); 2026-12-07 – schodiště K5 výkres: kóty, řez, úprava značky, detaily, výpis (`docs/STAV-schodiste.md`); výkres obkladu: rozpiska se vzorky, posun počátku spárořezu, volné dělení stěny, křížek na křížení spár a křížek každé části, úzké řezy volitelně, strop vždy a niky v rozpisce (`docs/STAV-povrchy.md`); povrchy v pohledu na stěnu (`docs/STAV-povrchy.md`); schodiště K2 skladba a díly (`docs/STAV-schodiste.md`); řezy dál: kóty terénu v řezu, plné praporky, Řez A / B ve 3D (`docs/STAV-rezy.md`); most k AI K0 (`docs/STAV-ai.md`); starší změny viz Hotovo níže.

Etapa 0 (kroky 1–4, skupina A, doplněk šraf) a její rozhodnutí jsou v `docs/STAV-etapa-0.md`.
Stěny Z1–Z5 (hotovo a rozhodnutí, Z4 a Z5 k potvrzení) jsou v `docs/STAV-steny.md`.
Rozhraní UI1–UI5 je v `docs/STAV-rozhrani.md`, šrafy v `docs/STAV-srafy.md` (hotovo i rozhodnutí k potvrzení).

## Hotovo

### Rychlejší práce R1 – souběžná CI a náhled větve `nahled` (2026-12-09)

- Náhled: https://smatli42-cmd.github.io/BIM-light/nahled/ (větev `nahled`); hlavní web z `main` beze změny adresy.
- CI před (5 úspěšných běhů, průměr): **20,7 min** v jedné úloze – testy jádra 8,4 min, testy v prohlížeči 10 min,
  typy 47 s, formát 22 s, lint 20 s, prohlížeč 30 s, `npm ci` 6 s, sestavení 2 s; nasazení 10 s.
- CI po: `main` **5 min** (#449; testy jádra po částech 1,8–3,9 min, prohlížeč 3,2–4,3 min, statické 1,5 min),
  na webu za 5,5 min; `nahled` **3–5 min** (#450, #452, #454, bez testů v prohlížeči), v náhledu za 4–6 min.
- Otevřené: první pokus nasazení občas selže na straně GitHubu a projde až druhý (fronta R1209-3).
- Rozhodl Code: `docs/navrh-rychlejsi-prace.md`, část 5, body 5–10. Pravidla práce (R2) se zatím neměnila.

### Deska sleduje stěny DS2 – Podle místnosti pro každou funkci, Shift+klik = celý obvod, čára stěny a odsazení, řetízek a nabídka hrany; deska končící na ose už nemění výšku stěny, hrana desky pod stěnou se v půdorysu nekreslí (2026-12-09) – v `docs/STAV-desky.md` (Rozhodl Code 17–25, otázka k automatice „stěna na nosné desce“), scéna `?ukazka=deska-ovladani-hran`
### Most naživo: Připojit AI hledá trpělivěji (až ~10 s, samo opakuje, Zrušit funguje); opraven náhodný pád e2e v CI (2026-12-09) – v `docs/STAV-ai.md` (Rozhodl Code 60)
### Čáry schodiště a zábradlí v půdorysu tenké, migrace v84 (2026-12-09) – v `docs/STAV-zobrazeni.md` (Rozhodl Code T1–T4), scéna `?ukazka=schodiste-tenke-cary`
### Most naživo: port na požádání, 20 portů – okna bez programu port nedrží, `app_list › bridgeError` při obsazení (2026-12-09) – v `docs/STAV-ai.md` (Rozhodl Code 56–59), zkouška `?ukazka=most-nazivo`; okna Claude Code jednou spustit znovu
### Most k AI: celý registr – `command_find` / `command_run`, AI zvětší budovu příkazy místo přepisu souboru (2026-12-09) – v `docs/STAV-ai.md` (Rozhodl Code 49–55), zkouška `?ukazka=most-nazivo`
### Deska sleduje stěny DS1b – dotyk od stěny: nová / posunutá / prodloužená stěna naváže volnou hranu desky, rozdělení hrany při rozjetí částí, kopie se stěnami (2026-12-09) – v `docs/STAV-desky.md` (Rozhodl Code 14–16), scéna `?ukazka=deska-dotyk-od-steny`
### Deska sleduje stěny DS1a – vazba hran na stěny dotykem, migrace v83, příkazy a dotazy pro AI (2026-12-09) – v `docs/STAV-desky.md` (Rozhodl Code 1–13), scéna `?ukazka=deska-sleduje-steny`
### Most: soubor vs. připojený program – `project_open` varuje, po `project_save` se program s týmž projektem sám načte (2026-12-09) – v `docs/STAV-ai.md` (Rozhodl Code 43–48)
### Výběr mostu „okno, které volá“ – app_list zvýrazní tlačítko svého okna „· volá vás“, jediný volající se připojí bez výběru (2026-12-09) – v `docs/STAV-ai.md` (Rozhodl Code 41–42)
### Výběr mostu při víc oknech Claude Code – složka a čas spuštění na tlačítku, `app_list › bridge` (2026-12-09) – v `docs/STAV-ai.md` (Rozhodl Code 39–40)
### Šablony SP4 – Převzít nastavení, Uložit do šablony, „šablona má změny“ (2026-12-09) – v `docs/STAV-zobrazeni.md` (Rozhodl Code 52–65), scéna `?ukazka=prevzit`
### Šablony SP3 – `.bimtpl`, Nový ze šablony, Uložit jako šablonu, Šablony…, most k AI (2026-12-08) – v `docs/STAV-zobrazeni.md` (Rozhodl Code 41–51), scéna `?ukazka=sablona`
### Pohledy SP2 – složky, výčet úprav ↺ / ↥, pravidla pohledu, zámek na styl, hromadné změny (2026-12-08) – v `docs/STAV-zobrazeni.md` (Rozhodl Code 31–40), scéna `?ukazka=pohledy-upravy`
### Styly SP1 – styl jako sada, nový / duplikovat / přejmenovat / smazat s náhradou, výchozí fáze (2026-12-08) – v `docs/STAV-zobrazeni.md` (Rozhodl Code 23–30), scéna `?ukazka=styly-vlastni`
### Ovládání výkresu obkladu VO1 / VO2 – nástroje a panel výběru v okně (2026-12-08) – v `docs/STAV-povrchy.md`, scéna `?ukazka=ovladani-vykresu-obkladu`
### Dělení ploch D1 – stěny svisle a vodorovně, n × m, slučování do L (2026-12-08) – v `docs/STAV-povrchy.md` (Rozhodl Code D1 1–7), scéna `?ukazka=deleni-ploch`, stěna C v `?ukazka=dum`
### Most k AI naživo M1 a M2 – zápis a ověření snímkem v otevřeném programu (2026-12-08) – v `docs/STAV-ai.md` (Rozhodl Code 22–38), scény `?ukazka=most-nazivo`, `most-nazivo-snimek`
### Nastavení zobrazení NZ1 – jádro a významy čar (2026-12-08) – v `docs/STAV-zobrazeni.md` (Rozhodl Code 1–13, návod pro NZ2–NZ8), scéna `?ukazka=nastaveni-zobrazeni`
### Kopie prvků mezi projekty (2026-12-08) – v `docs/STAV-kopie-mezi-projekty.md` (průzkum Revit / Archicad, Rozhodl Code), scéna `?ukazka=kopie-mezi-projekty`
### Skladba × úprava povrchu (2026-12-08) – v `docs/STAV-povrchy.md` (Rozhodl Code 37–47), scéna `?ukazka=skladba-uprava`
### Okno AI K6b – kresba zpět AI jako obrázek, kolo a čas běhu, cena rozhovoru, opravy z kontroly (2026-12-08) – v `docs/STAV-ai.md` (Rozhodl Code 19–21), scéna `?ukazka=schodiste-ai-okno&ai`
### Okno AI K6a – vlastní klíč, zadání slovy, náhled dávky, Potvrdit / Zahodit (2026-12-08) – v `docs/STAV-ai.md` (Rozhodl Code 10–18), scéna `?ukazka=schodiste-ai-okno&ai`
### Nástroj Materiály – záložka v Editoru typů, „…“ u výběru, λ ρ c μ, knihovna, hromadné přidání (2026-12-08) – v `docs/STAV-materialy.md` (Rozhodl Code 1–13), scéna `?ukazka=materialy`
### Schodiště K5b – úprava zlomu a popisu, podlaží nad od zlomu, detaily nástupu a výstupu, výpis (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 149–154), scény `?ukazka=schodiste-znacka-uprava`, `schodiste-detaily`
### Schodiště K5a – kóty v půdorysu, řez schodištěm, E6, E7 (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 140–148), scény `?ukazka=schodiste-vykres`, `schodiste-rez-tocite`
### Výkres obkladu – připomínky uživatele: A rozpiska se vzorky, B posun počátku spárořezu, C volné dělení stěny, doplnění 1–3, D strop a niky (2026-12-07) – v `docs/STAV-povrchy.md` (Rozhodl Code 3, 4, 5, 27–36), scény `?ukazka=rozpiska-obkladu`, `?ukazka=pocatek-sparorezu`, `?ukazka=deleni-steny`, `?ukazka=krizek-sparorezu`, `?ukazka=nika-strop`
### Schodiště K3b – návrh tvaru z prostoru, skladby podlah u nástupu a výstupu (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 117–123), scény `?ukazka=schodiste-navrh`, `schodiste-ai-navrh`
### Povrchy v pohledu na stěnu – výška obkladu tažením, štětec, rozsah místnost / stěna (2026-12-07) – v `docs/STAV-povrchy.md` (návrh `navrh-pohled-steny-edit.md`, Rozhodl Code 20–26), scéna `?ukazka=pohled-steny-edit`
### Schodiště K3a – atyp stupně, kolize se stěnami a dveřmi (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 107–116 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-kolize`, `schodiste-atyp`, `schodiste-ai-atyp`
### Schodiště K2 – skladba a díly, zakončení, zkouška Z3 (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 94–105 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-skladby`, `schodiste-z3`
### Řezy dál – kóty terénu v řezu, plné praporky, Řez A / B ve 3D (2026-12-07) – v `docs/STAV-rezy.md` (Rozhodl Code „Řezy dál“ 1–6), scény `?ukazka=rezy-praporky`, `?ukazka=rez-3d&3d`
### Most k AI K0 – MCP server, nástroje schodiště pro Claude Code, obrázek půdorysu a řezu (2026-12-07) – v `docs/STAV-ai.md` (Rozhodl Code 1–9 tamtéž), scény `?ukazka=schodiste-ai-hala`, `schodiste-ai-hala-l`
### Schodiště K1b, K1c – nástroj, úchopy, značka podle ČSN, zabíhavé stupně v novém modelu (2026-12-07) – v `docs/STAV-schodiste.md` (Rozhodl Code 82–93 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-zabihave-zony`, `schodiste-pulkrouzek-cisla`, `schodiste-kresleni`, `schodiste-uchopy`, `schodiste-u-znacka`
### Schodiště K1a – stopa ze zón, dělení se špendlíky, kostra (2026-12-06) – v `docs/STAV-schodiste.md` (Rozhodl Code 68–81 v `STAV-schodiste-rozhodnuti.md`), scény `?ukazka=schodiste-z1`, `schodiste-spendlik`, `schodiste-stavajici`
### Oprava U1: nad rovinou řezu dvojčerchovaně (2026-12-06), scéna `?ukazka=cara-nad-rezem`
### Čára nad rovinou řezu čerchovaně – U1 (2026-12-06; typ čáry viz oprava výše)
### Přejmenování pískoviště (2026-12-04)
### Schodiště S4a – zabíhavé stupně (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 62–67 v `STAV-schodiste-rozhodnuti-s.md`), scéna `?ukazka=schodiste-zabihave`
### Schodiště S5a – ocelové: sloupek pod podestou, patky, kotvení zábradlí ke schodnici (2026-12-04) – v `docs/STAV-schodiste.md` (Rozhodl Code 51–61 v `STAV-schodiste-rozhodnuti-s.md`), scéna `?ukazka=schodiste-ocelove`
### Kolo 8 oprav z revize – chyby v příkazech a geometrii (2026-12-04) – v `docs/STAV-chyby-prikazu.md` (Rozhodl Code 1–14), scény `?ukazka=rozdeleni-steny`, `?ukazka=zabradli-hrana-desky`
### Kolo 7 oprav z revize – schránka na jiném podlaží, kóty při sloučení stěn (2026-12-04) – v `docs/STAV-schranka-koty.md` (Rozhodl Code 1–15), scény `?ukazka=schranka-podlazi`, `?ukazka=slouceni-koty`
### Kolo 6 oprav z revize – odolnost kresby a testy ukázek (2026-12-04) – v `docs/STAV-odolnost-kresby.md` (Rozhodl Code 1–12), zkusit `?ukazka=vikyr-strecha` (pohled Východní)
### Kolo 5 (5a–5c) oprav z revize – registr druhů prvků (2026-12-03) – v `docs/STAV-registr-druhu.md` (Rozhodl Code 1–9, 5b-1 až 5b-8, 5c-1 až 5c-8), scéna `?ukazka=registr-druhu`

Podrobnosti kroků od „Dělení ploch D1“ výše a následujících jsou v `docs/STAV-archiv-4.md` (starší v `STAV-archiv*.md`):

### Kola 2–4 oprav z revize (2026-12-03)
### Starší kroky 2026-11-30 až 2026-12-02 (schodiště S1–S3 a zábradlí, tvary stěn, typy čar, 2D kresba, střechy, vikýř, podlaží, krov S4c–S4d, kóty, nápověda N1, okna a dveře, rozhraní) – nadpisy i podrobnosti v `docs/STAV-archiv-4.md`
### Starší kroky 2026-11-26 až 2026-11-29 (okna a dveře F1–F4, ukládání, krov, skupiny, střechy, řezy, desky, stěny, šrafy) – nadpisy v `docs/STAV-archiv-2.md`

## Rozhodl Code (k potvrzení)

V `docs/STAV-rozhodnuti.md` (vyčleněno 2026-11-28 kvůli velikosti); přesun a kopie (K1) v `docs/STAV-presun-kopie.md`; napojení stěn 1–8 v `docs/STAV-napojeni.md`; odolnost 1–8 v `docs/STAV-odolnost.md`; rovina řezu v místě otvoru 1–5 v `docs/STAV-rovina-rezu.md`. Kontrola celistvosti 1–10 v `docs/STAV-celistvost.md`, kontrola při otevření souboru 10–13 v `docs/STAV-odolnost.md`.

## Další krok

**Deska sleduje stěny – schváleno 2026-12-09** (`docs/navrh-deska-sleduje-steny.md`): rozhodnutí uživatele
„každá deska, která se dotýká stěny, se s ní pohybuje při změně rozměru“ – vazba po hranách zakládaná dotykem,
migrace naváže stávající desky. **DS1a, DS1b a DS2 hotové 2026-12-09** (`docs/STAV-desky.md`, `?ukazka=deska-sleduje-steny`,
`deska-dotyk-od-steny`, `deska-ovladani-hran`). K rozhodnutí: automatické prodloužení stěny k nosné desce; vazba
střechy na obrys budovy.

**Dělení ploch D2 a D3** (`docs/navrh-deleni-ploch.md`, schváleno 2026-12-08; D1 hotová): D2 šikmé čáry,
výběr a mazání čáry, přichycení na spáry; D3 podlaha a strop.

**Opravná kola revize jsou ukončená** (kola 1–9, poslední 2026-12-04: ukládání, migrace a styly –
`docs/STAV-ukladani-migrace.md`). Další práce podle etap; nálezy se berou průběžně z `docs/fronta-nalezu.md`
(oblast kroku, malé s sebou). Na konci každého kroku kontrola rozdílu (`docs/kontrola-kroku.md`, pomocník
`kontrola-rozdilu`) a řádek do `docs/modely-chybovost.md`. K vyzkoušení z kol 7–8: `?ukazka=rozdeleni-steny`,
`zabradli-hrana-desky`, `schranka-podlazi`, `slouceni-koty` (08-2 zachování id čeká na rozhodnutí).
Aplikace je od 2026-12-04 v `apps/web` (dřív `apps/sandbox`).
**Schodiště (nové pojetí):** K1a hotové 2026-12-06, K1b a K1c 2026-12-07 (`?ukazka=schodiste-zabihave-zony`, `schodiste-pulkrouzek-cisla`); K0, K2 a K3 hotové 2026-12-07; K4 (točité a vřetenové, `?ukazka=schodiste-tocite`, `schodiste-vretenove`) hotové 2026-12-07; K5 (výkres: kóty, řez, úprava značky, detaily, výpis – `?ukazka=schodiste-vykres`, `schodiste-detaily`) hotové 2026-12-07; K6 okno AI v aplikaci hotové 2026-12-08 (`?ukazka=schodiste-ai-okno&ai`); most naživo M1 a M2 hotové 2026-12-08 (`?ukazka=most-nazivo`, `most-nazivo-snimek`), M3 na pokyn uživatele; další etapa na pokyn uživatele – `docs/navrh-schodiste-ai-2-rozhodnuti.md` část 4. Stará řada S je zastavená.
**Schodiště – materiály dílů v řezu:** MS1 hotová 2026-12-08 (`?ukazka=schodiste-materialy-rez`, `docs/STAV-schodiste.md`); MS2, MS3 na pokyn. Oprava 2026-12-09: rameno a podesta jedno těleso, 3D bez spár (`?ukazka=schodiste-podesta-teleso`).
**Jednotné nastavení zobrazení:** NZ1 hotové 2026-12-08 (`docs/STAV-zobrazeni.md`, `?ukazka=nastaveni-zobrazeni`). NZ2 (okno: náhled, podrobnosti, jednoduché / podrobné, barva, „proč“ v info boxu) hotové 2026-12-08 (`?ukazka=nastaveni-zobrazeni-okno`, Rozhodl Code 14–22); další SP1 (stejné okno) nebo NZ3–NZ6 podle návodu ve STAV-zobrazeni; řada O1–O3 je nezávislá. K potvrzení: Rozhodl Code 1–16 návrhu a 1–13 STAV-zobrazeni, doplnění základů 5 a 11 (čeká na pokyn).
**Šablony projektu, styly a uložené pohledy – návrh k odsouhlasení** (`docs/navrh-sablony-pohledy.md`, 2026-12-08): styl jako úplná sada (vlastní styly, kombinace vrstev ve stylu), uložené pohledy s úpravami nad stylem („upraveno oproti stylu“, pravidla pohledu, zámek), šablona projektu `.bimtpl`, Převzít nastavení; etapy SP1–SP4. **Schváleno 2026-12-08**; SP1–SP4 hotové.
**Most k AI naživo:** návrh `docs/navrh-most-nazivo.md` schválen 2026-12-08; M1 (spojení a zápis naživo) a M2 (ověření snímkem) hotové 2026-12-08 (`docs/STAV-ai.md`, `?ukazka=most-nazivo-snimek`); M3 zkouška se skutečnou AI na pokyn uživatele.

Stav k 2026-12-02 (sedmý přechod na jiný počítač): vše je v `main`, CI zelené, žádná session neběží.
Na novém počítači stačí napsat „pokračuj“ (postup v `CLAUDE.md`), pracovní pokyny jsou v `docs/pracovni-postup.md`.
Na počítači z 2026-12-02 stačilo nainstalovat přes winget `Git.Git`, `OpenJS.NodeJS.LTS`, `GitHub.cli` a `gh auth login`.
**Hotovo 2026-12-02, k vyzkoušení** (podrobnosti v Hotovo výše a v `docs/STAV-schodiste.md`):
- **Zábradlí S3** – nástroj Shift+R, výška podle ČSN 74 3305, trasa schodiště → hrana balkonu (`?ukazka=zabradli`);
  připomínky uživatele 1–6: úchopy konců, sloupek seříznutý podle madla, profily sloupku a madla (kov / dřevo),
  přesah madla na každém konci, oprava kotvení z boku (`?ukazka=zabradli-upravy`).
- **Schodiště – čtyři konstrukce** a **S5a ocelové** (sloupek pod podestou, patky; `?ukazka=schodiste-konstrukce`,
  `?ukazka=schodiste-ocelove`). Ikony schodiště a zábradlí čekají na odsouhlasení (`#ikony`).
**Hotovo 2026-12-01:** schodiště S1 + S2, podlaží, tvary stěn, 2D kresba, typy čar ISO 128, rovina řezu u otvorů,
strop podkroví, přesah střechy, nástroj ve 3D, ikony (podrobně v Hotovo).
**Odloženo / pozastaveno:**
- Schodiště S4b a dál – nahrazuje návrh 2 (stopa → kostra → díly, AI); závazné shrnutí a další kroky
  `docs/navrh-schodiste-ai-2-rozhodnuti.md` (2026-12-06), zdůvodnění `navrh-schodiste-ai-2*.md`. Čeká na pokyn.
- Vikýř etapy 2–4 – uživatel studuje skladby (`docs/STAV-vikyr.md`).
- Formulář pravidel kresby oken – uživatel promýšlí zadání (`docs/formular-okna-dvere*.json`); okna v řezu
  hotová 2026-12-07 podle výchozích hodnot formuláře.
Nábytek na míru (skříně, kuchyně, vestavby): koncepční rozbor k rozhodnutí v `docs/navrh-nabytek-na-miru.md` (upřesněno uživatelem: místo truhlářského výkresu zjednodušený výkres s kótami a všemi prvky; doporučena varianta A – skříň z dílců, etapy N1–N4; rozbor dvou vzorových výkresů uživatele, měřítko 1:25, označení dílců pro AI v 3ds Max).
Zapsáno do plánu (pokyn uživatele, zatím nedělat): režim řezu / pohledu skryté hrany / čárový / stínovaný se
sluncem a povrchy zap./vyp. (`katalog-pohledy-styly-zobrazeni.md`), šrafa řezu a povrchu zvlášť (`katalog-sraf-materialu.md`).
Zbývá ze skrývání: skryté prvky červeně i v půdorysu a řezu (dnes jen 3D).
Nově k potvrzení (2026-12-01): podlaží 1–7, trasování (potvrzeno), rovina řezu 1–5, 2D kresba 1–14, typy čar 1–5,
tvar stěny 1–14, přesah střechy 1–7, schodiště a zábradlí 1–37 (STAV-schodiště), vikýř 12–23.

**Čeká na rozhodnutí uživatele:** (body z 2026-11-27 a 2026-11-28 vyřízeny 2026-11-28)
- Zbylé body „Rozhodl Code“ bez potvrzení: napojení stěn 1–8 (`docs/STAV-napojeni.md`), Prodloužit / Oříznout 1–11 (`docs/STAV-upravy.md`), elektro 1, 4–9 (`docs/STAV-elektro.md`), řezy – automatické
  pohledy, uložení stropu, kóty v řezu, záložky (`docs/STAV-rezy.md`).
- Nově k potvrzení: ukládání 1–14 (`docs/STAV-ukladani.md`), okna a dveře 1–14 (`docs/STAV-okna-dvere.md`),
  krov – pásky, Tab, kóty trámů (`docs/STAV-krov.md`).
- Nápověda: pravidlo „ke každé nové funkci odstavec nápovědy“ do `CLAUDE.md` (rozhodnutí 4a, text v
  `docs/navrh-napovedy.md` 4.4) čeká na pokyn uživatele; ostatní body návrhu schváleny 2026-11-30.
- Legenda značek uživatele (Corel SVG, zdroj tvarů elektro značek) je jen na původním počítači
  v `D:\Download\legenda elektro znacek.svg` (mimo repo, repo je veřejné); tvary už jsou v knihovně jádra.

0. **Vikýř: Etapy 2–4 pozastaveny 2026-12-01 – uživatel studuje skladby vikýře; nepokračovat bez jeho pokynu.** Vikýř hotový 2026-11-30 (`docs/STAV-vikyr.md`, `?ukazka=vikyr`) – čeká na vyzkoušení uživatelem; další
   typy vikýřů, oplechování a otvor ve střeše v IFC v Otevřené `docs/STAV-vikyr.md`. Krov S4c a S4d hotové. S4a (trám) a S4b (generátor
   s oknem průvodce, migrace 47 → 48) hotovo 2026-11-28. Zbývá i mansarda, vložení bodu obrysu, vazba střechy na stěny.
1. **Řezy – dál:** ~~kóty terénu, plné praporky, Řez A / B ve 3D~~ hotovo 2026-12-07 (`?ukazka=rezy-praporky`,
   `rez-3d&3d`); ~~okna a dveře v řezu s překladem~~ hotovo 2026-12-07 (`?ukazka=rez-okno-dvere`, v `docs/STAV-rezy.md`);
   zbývá terén jako prvek (situace).
2. ~~**Spáry ve 3D**~~ hotovo 2026-12-07 (tlačítko Spáry v liště 3D, `view3d.setTileJoints`, scéna `?ukazka=sparorez-3d&3d`) – v `docs/STAV-3d.md`.
3. ~~**Výkres obkladu**~~ (rozvinutý pohled místnosti se spárořezem) hotovo 2026-12-07 (`?ukazka=vykres-obkladu`) – v `docs/STAV-povrchy.md`.
3b. ~~**Povrchy v pohledu na stěnu**~~ (výška obkladu tažením, štětec, rozsah místnost / stěna) hotovo 2026-12-07 (`?ukazka=pohled-steny-edit`) – v `docs/STAV-povrchy.md`; zbývá svislé dělení zóny (obklad jen v části délky stěny).
3a. ~~**Povrchy – typy úprav**~~ (okno typů, vazba a natočení, ostění a spáry přes roh, kazetový podhled) hotovo 2026-12-07 (`?ukazka=povrchy-typy`) – v `docs/STAV-povrchy.md`.
4. Zbylé body „Rozhodl Code (k potvrzení)“ projít s uživatelem (viz výše).
5. **Elektro, krok 2** (po probrání se screenshoty Arditu): nástroj pro vkládání a výběr elektro prvků, vlastní sestavy rámečku,
   vazby vypínač → svítidla, okruhy a rozvaděč, legenda značek (vzor legendy Arditu, nový zdroj výkazu) – podrobně „Další krok“ v `docs/STAV-elektro.md`.

**Uživatel může vyzkoušet** (ukázky `…/BIM-light/?ukazka=<klíč>`): `vykres-bez-steny`, `rez-okno-dvere`, `schodiste-ocelove`, `zpet-znovu`, `schodiste-konstrukce`, `zabradli-upravy`, `zabradli`, `nastroj-3d`, `trasovani`, `vikyr`, `skupiny`, `prodlouzit-oriznout`, `presun-kopie`, `krov-pudorys`, `skryti-pohled` (s `&3d`), `strechy-pozednice`, `krov-csn`, `krov-generator`, `krov-spojit`, `strechy-typy-rez`, `krov-rez`, `krov`, `strechy-s3`, `vyskove-koty-styly`, `elektro-barvy`, `priority-spojovani`, `strechy-polovalba`, `strechy-nastroj`, `strechy`, `popis-skladeb`, `rezy-uchopy`, `elektro`, `rezy`, `podlaha-dvere`, `typy-desek`, `desky-vazba`,
`sparorez`, `povrchy`, `mistnosti`, `desky-d4`, `desky-presny-otvor`, `desky-otvory`, `desky-kresleni`,
`desky`, `dum` (i s `&3d`). Starší seznam „vyzkouší“ je v `docs/STAV-archiv.md`.

## Otevřené

- **Kontrola celistvosti (kolo 2 oprav z revize):** opravný příkaz na sirotky, 06-5, 07-2, 01-12, 19-2 –
  v `docs/STAV-celistvost.md` (Otevřené).
- **Chyby příkazů (kolo 8):** 08-2 zachování id při přenosu skupin (čeká na rozhodnutí), kóta k hraně desky
  po rozdělení stěny, pozednice na dělené stěně – v `docs/STAV-chyby-prikazu.md` (Otevřené).
- **Schránka a kóty při sloučení (kolo 7):** samotné okno na jiné podlaží, číslo místnosti při Duplikovat
  podlaží – v `docs/STAV-schranka-koty.md` (Otevřené).
- **Odolnost kresby (kolo 6):** 3D okno a výkazy s vadným prvkem, jiné druhy než stěna – v
  `docs/STAV-odolnost-kresby.md` (Otevřené).
- **Rovina řezu:** místní rovina řezu (Revit Plan Region), pás vícepásové stěny ve zvednuté rovině, výšková
  kóta parapetu v půdorysu – v `docs/STAV-rovina-rezu.md` (Otevřené).
- **Okna a dveře v řezu a formulář pravidel kresby** odloženy 2026-12-01 (uživatel promýšlí zadání); rozdělaná
  práce ve větvi `claude/okna-v-rezu-0515ea`, formulář `docs/formular-okna-dvere*.json`.

- **Podlaží:** smazání podlaží, ke kterému vedou vršky stěn zespodu, a přichytávání úrovně v řezu – v
  `docs/STAV-podlazi.md` (Otevřené).
- **Výšková kóta šipkou:** polohu hrotu po hraně mění zatím jen příkaz (`levelDim.move` s `at`); úchop hrotu
  v okně řezu, až o to uživatel řekne. Výchozí tvar ve stylu (Projekt = šipka v detailech) nezaveden – viz
  Rozhodl Code v `docs/STAV-rezy.md`.
- **Ikony:** nepoužité ikony (rezerva v `ui/icons/catalog.ts`) ponechat, nebo smazat – rozhodne uživatel.
- **Odolnost:** ukládání projektu do IndexedDB podle sekce 17a (atomicky, N verzí, persist, kvóta), hlášky na úrovni aplikace – `docs/STAV-odolnost.md`.
- **Přesun a kopie:** Otočit / Zrcadlit / Změnit velikost dál jen se stěnami; elektro výběr v sandboxu; podrobně v `docs/STAV-presun-kopie.md`.
- **Priority spojování:** výjimka priority u vrstvy skladby (teď ne, pokyn uživatele), další v `docs/STAV-materialy.md`.
- **Popis skladby v půdorysu (podkroví):** v půdorysu podkroví je střecha proříznutá rovinou řezu; popis by
  šel stejným jádrem (`composition-tag/cross.ts`) s kolmicí k průsečnici střechy, až o to uživatel řekne.

- **Detail napojení 1:5–1:10** (pokyn uživatele): kreslí se zvlášť jako 2D detail nad výřezem řezu (Revit
  Callout + 2D kresba, základ 22); model dává základní napojení pro 1:50 a 1:100. Zatím nedělat.
- **Uložení stropu – zbývá:** zateplení přes čelo u stěny s vazbou vršku na desku (D4), uložení v půdorysu,
  věnec / pozednice jako samostatný prvek, atika (přesah stěny nad deskou jiného podlaží).
- **Terén:** zatím není v modelu – RT / UT u kóty terénu a výška terénu v řezu jsou čísla zadaná u značky;
  až bude terén (situace, etapa), vezmou se z něj.
- **Řezy – zbývá:** čára terénu v řezu (dnes jen praporky terénu z kót u nároží; přijde s terénem jako
  prvkem), hloubka pohledu řezu ve 3D (kvádr místo roviny), výběr řezu rámečkem, přidání / ubrání zalomení u hotového
  řezu, úchyty hloubky pohledu v půdorysu, popis skladby v půdorysu, materiály a terén
  ve fasádě, okolní zástavba, šikmé střechy a schodiště (až budou prvky), hrany prvků za
  rovinou podrobněji (rohy šikmo viděných stěn, ostění u fasády), místnosti a kóty v řezu, výškové kóty
  parapetů a nadpraží na fasádě, uložení vlastní polohy výškových kót.

- **Povrchy – zbývá:** zbytek výkresu obkladu a typů úprav
  v `docs/STAV-povrchy.md` (Otevřené), navázání natočeného obkladu přes roh a do ostění,
  IfcCovering v exportu IFC, ostění u otvoru s obecným obrysem, plochy nad započítaným výklenkem,
  povrchy ve 3D (3D proud).

- **Místnosti – zbývá:** (šikmé stropy pod střechou hotovo v S3) volba 1 desetinného místa v nastavení
  projektu (funkce `areaM2` ji umí); úprava ručního obrysu myší (příkaz je); místnosti ve variantách v kresbě.
- **Desky – zbývá:** záložka Typ desky v info boxu (dnes tlačítko do editoru typů), Nový typ desky a načtení
  z knihovny v editoru, oblouky v obrysu; vršek stěny po tvaru šikmé desky;
  délková kóta hrany desky (dnes jen vzdálenost); vazba vršku v IFC (IfcRelConnectsElements) zatím není.
- **Z10 zbývá:** kontrola překryvu oblouků, mezery v obrysu místnosti (s místnostmi), import ze
  zaměřování a kouzelná hůlka (etapa 3).
- **Skladby – další:** výpočty u skladby podle vzoru Arditu (U, R, plošná hmotnost, CO₂e, cena,
  kondenzace, Rw) – vyžadují vlastnosti materiálů (λ, hustota…); seznam samotných skladeb (bez typu)
  v okně a jejich přímé zakládání; desky a střechy skladby použijí, až budou.
- **Lineární prvek stěny (nápad uživatele 2026-11-26):** přidání nebo vybrání hmoty podle profilu (sokl,
  římsa, drážka) jako Obklad stěny / Drážka v Revitu; profil jako položka knihovny, součást typu nebo
  instance, vybrání přes společný mechanismus otvorů (základ 19). Zařadit po oknech a dveřích.
- Z8: výběr a tažení značky typu myší (dnes jen info box a příkaz); legenda skladeb jako kresba (řez
  skladbou se šrafami) na výkrese – s etapou 7 (listy); export XLSX
  (dnes CSV); výkazy po variantách vedle sebe (porovnání A / B).
- Z7: hledání a výběr podle vlastností (nosná, funkce) v Najít a vybrat a pravidla grafiky podle
  vlastností (např. nosné stěny tučněji) – patří k Z9 a k přepisům vzhledu. Součinitel prostupu tepla
  (ThermalTransmittance) se zatím nepočítá – přijde s výpočty skladby.
- Šrafy podle ČSN 01 3406 (k rozhodnutí): převládající hmota bez šrafy (předvolba pravidla ve stylu),
  tenké vrstvy (hydroizolace, plech) vyčernit automaticky pod danou tloušťkou na papíře, sousední
  konstrukce ze stejného materiálu se šrafou otočenou o 90°.
- Připojení AI přes MCP (etapa 6): server nad jádrem a souborem projektu, nástroje Undo / Redo, uložení.

- Skupina zarovnaných kót zatím nedrží společnou polohu čáry po změně geometrie (kóty 4, druhá věta):
  poloha čáry je odsazení od středu líce, po prodloužení stěny se řada může rozejít. Návrh: uložit polohu
  skupiny v modelu (nová verze schématu + migrace) – k rozhodnutí.
- Z6: pás vícepásového typu stěny v půdorysu podle roviny řezu (dnes 1000 mm) – vyžaduje rovinu řezu
  v napojování a otvorech; čelní čára u volného konce se schová jen v přímé části čela.
- UI1: hledání příkazů (Ctrl+K) je zatím jen neaktivní ikona (UI3); panel Podlaží je provizorní místo
  Obsahu (UI3); úpravy Studie / Projekt jsou zatím jen dva styly bez Elektro.
- UI4: trasování kreslí odkaz bez kót; zpět změnu vrstev jen přes Zpět editoru; sady per, gravitace,
  konstrukční zobrazení, fáze a 3D podle tabulky v koncepci později; volby okna (přichytávání, krok…) se po
  obnovení stránky nepamatují (trasování už ano). Průsečík vlastní stěny se stěnou odkazu se nenabízí.
- UI3: uložené sady kritérií Najít a vybrat zatím nejsou; řezy, pohledy, 3D a výpisy v Obsahu přibudou
  s etapami; Organizátor s etapou 7; hledání příkazů Ctrl+K přesunuto do UI5.
- UI2: metody natočený obdélník a oblouk středem (jsou ve vzoru) zatím nejsou; tracker u tečného oblouku
  a oblouku bodem jen ukazuje poloměr a úhel (číslo napsat nejde); rychlý výběr typu zatím jen u Stěny.
- Úprava vzhledu fází (2026-11-26, odloženo uživatelem): vzhled je v pravidlech grafiky projektu (data,
  ne kód), okno na úpravu zatím není. Návrh: „Fáze › Upravit fáze…“ – tabulka stav × fáze (zobrazit /
  skrýt, barva a typ čáry, výplň, šrafa) jako Renovation Filter Options v Archicadu; udělat spolu
  s návrhem přepisů vzhledu.
- Přepisy vzhledu (pravidla grafiky, vlastní styly) – uživatel je ještě promýšlí; rozhraní pro ně se
  navrhne zvlášť (koncepce rozhraní, část 4).
- Oblouk se zatím nedá kreslit „středem a poloměrem“ ani zadat tětivu číslem po zadání konce (jen při
  zadávání konce); případně doplnit podle zkušenosti.

## Chybělo

- Z5: nic z pozdějších kroků; primitivum oblouku v kresbě (rozhodnuto lomenou čarou, viz Rozhodl Code).
- Z2: nic z pozdějších kroků nebylo potřeba; desky (rozhodnutí E) se napojení v půdorysu netýkají.
- Z3 (rozhodnutí E): **desky** – vršek stěny nejde přichytit ke stropu, „omítka pod strop“ je jen číslo
  prodloužení. ~~Ukládání projektu v sandboxu~~ – hotovo 2026-11-29 (`docs/STAV-ukladani.md`).
- Z4: **okna a dveře** (etapa 4) – ostění se počítá bez výplně; obalení podle polohy okna doplní etapa 4.
  **Výšková kóta** (parapet) v půdorysu zatím neexistuje. **Řez** – otvor se v řezu kreslí jako prázdný
  (parapet, nadpraží); výplň okna / dveří až s etapou 4.

## Největší soubory (po desce DS2, 2026-12-09)

Pět největších: `apps/web/e2e/most-nazivo.spec.ts` 250, `ai-session/session.ts` 250, `dimension/layout.ts` 250,
`mcp/src/standards-tools.ts` 250, `ui/section/section-input.ts` 249.

**Návrh rozdělení (k souhlasu uživatele):** `docs/STAV.md` má po M1 40,7 KB (nad ~40 KB) – podrobné Hotovo kroků
2026-12-08 (kopie mezi projekty, skladba × úprava, okno AI K6a / K6b, materiály) přesunout do `docs/STAV-archiv-4.md`
(zde nadpisy), jako u předchozích rozdělení.

Most naživo M2: nové soubory v `apps/web/src/ai/live/` do 120 řádků (`live-runner.ts` 119), `view3d/viewer.ts` 248.
Most naživo M1: `session/session.ts` 250 → 241 (přepnutí vzhledu `setLook` přesunuto do `session/look.ts`, místo
pro zámek úprav).

**Rozděleno 2026-12-08 (podruhé) se souhlasem uživatele:** `docs/STAV.md` (41,5 KB) – podrobné Hotovo kroků
2026-12-06 a 2026-12-07 (schodiště K1a–K5b, výkres obkladu, povrchy v pohledu, řezy, most k AI) je
v `docs/STAV-archiv-4.md` (29 KB), zde nadpisy; STAV.md teď 37 KB.

**Rozděleno 2026-12-08 se souhlasem uživatele:** `docs/STAV-schodiste-rozhodnuti.md` (40 KB) – Rozhodl Code 1–67
(stará řada S1–S5) je v `docs/STAV-schodiste-rozhodnuti-s.md` (14 KB), zde K1a dál (27 KB).

**Rozděleno 2026-12-08 se souhlasem uživatele:** `docs/STAV.md` (42 KB) – podrobné Hotovo kroků 2026-12-03 až
2026-12-06 je v `docs/STAV-archiv-4.md` (zde nadpisy), STAV.md teď 38 KB; `docs/fronta-nalezu.md` (42 KB) – oblasti
aplikace, 3D, rozhraní a testů v `docs/fronta-nalezu-2.md` (33 + 9 KB).

**Rozděleno 2026-12-01 se souhlasem uživatele (základ 33):** `docs/STAV.md` měl 41 KB – podrobné Hotovo kroků
2026-11-29 a 2026-11-30 je v `docs/STAV-archiv-3.md` (zde jen nadpisy); STAV.md teď 29 KB. Tabulka níže beze změny
(session.ts po trasování dál 250 řádků).

Dřív: Rozděleno 2026-11-28 se souhlasem uživatele: „Rozhodl Code (k potvrzení)“ je v `docs/STAV-rozhodnuti.md`. `docs/STAV-strechy.md` (42 KB) rozdělen 2026-11-28 se souhlasem uživatele: krov S4 do `docs/STAV-krov.md`.
**Rozděleno 2026-11-30 se souhlasem uživatele:** podrobnosti kroků z 2026-11-27 v `docs/STAV-archiv-2.md`
(`STAV-archiv.md` je u limitu); krov S4a / S4b a jejich Rozhodl Code (2026-11-28) v `docs/STAV-krov-s4.md`.

| Řádky | Soubor |
|---|---|
| 250 | apps/web/src/session/session.ts (další stav okna do vlastního souboru `session/*.ts`) |
| 250 | packages/core/src/dimension/layout.ts (kolo 8 – další změna rozvržení kót do vlastního souboru) |
| 249 | apps/web/src/ui/section/section-input.ts (po kole 4: zrušení rozdělané operace po Zpět) |
| 249 | packages/core/src/commands/wall/merge-dims.test.ts (kolo 7 – další test do nového souboru) |
| 249 | packages/core/src/samples/scenes-strechy.ts (další scéna střech do nového souboru) |

NZ1: tabulka beze změny; `style/types.ts` 247 (další pole stylu do `style/items/types.ts`), `samples/scenes.ts` 237, `section/draw.ts` 224.

Povrchy v pohledu (2026-12-07): `apps/web/src/session/session.ts` 250 (pole `elevationEdit`; další stav okna do vlastního souboru `session/*.ts`), `samples/house.ts` 245.
Okna v řezu (2026-12-07): tabulka beze změny; `WindowTypeFields.tsx` (247, se skupinou Překlad by přerostl 250 → 187) – popisky do `window-type-labels.ts`, díly okna z `window/solids.ts` do `window/prisms.ts` (společné pro 3D a řez).

K6a: `commands/editor.ts` 246 (fronta id `withIds`; další stav editoru do vlastního souboru), `ai-session/session.ts` 197.

K2: `stair/library.ts` (252 → 249) – název typu `stairTypeName` přesunut do `stair/parts/sync.ts`.

Rozděleno 2026-12-04 (kolo 8): `commands/editor.ts` → `commands/follow.ts`, `commands/wall/copy.ts` → `paste.ts`. Kolo 6: `section/draw.ts` (249 → 200) → `section/items.ts`. Rozděleno 2026-12-03 (kolo 4): `commands/editor.ts` → `history.ts` (247), `session/session.ts` → `snap-cache.ts` (243). Kolo 5c: obrysy výběru z `render/overlay.ts` (248 → 220) do `outlines.ts`.

Rozděleno 2026-12-01: `commands/all.ts` (příkazy podlaží do `commands/project/all.ts`), `samples/scenes.ts` (scény Z9 / Z10
do `scenes-steny-z.ts`). Zábradlí S3: `session/selection.ts` zkrácen (seznamy výběru jedním polem), `select-tool.ts`
zůstal na 250. **Rozděleno 2026-12-02 se souhlasem uživatele:** STAV.md měl 41 KB – nadpisy Hotovo z 2026-11-26 až 2026-11-29 jsou v
`docs/STAV-archiv-2.md` (sekce Přehled kroků 2026-11-26 až 2026-11-29).