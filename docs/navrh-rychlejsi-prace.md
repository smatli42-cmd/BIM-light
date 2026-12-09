# Návrh: rychlejší práce – jedna věc najednou ve vlastní větvi (schválil uživatel 2026-12-09)

> **NAHRAZENO 2026-12-09** postupem v `docs/pracovni-postup.md` (tři stupně úkolů, 2–3 sessions souběžně,
> limit „nejvýš 2 věci čekají na schválení“) podle `docs/vyzkum-postup-ai.md`. **WIP 1 a jedna stálá větev
> `nahled` se „zapracuj“ neplatí.** Zrychlení CI (část 5, R1) zůstává. Text níže je jen záznam.

Podnět uživatele 2026-12-09: „každá i malá úprava trvá neúměrně dlouho, co jsem na začátku dělal hodinu, trvá
den … vybrat jednu část, oddělit ji, odladit a pak zapracovat do programu; mezitím se nebude pracovat na ničem
jiném.“ Návrh skládá běžné postupy z vývoje softwaru: **vlastní větev pro jednu funkci** (feature branch),
**jedna rozpracovaná věc** (WIP limit 1 z metody Kanban), **rychlé testy při práci a plné na konci** (test
pyramid) a **souběžná CI** (sharding – rozdělení testů na části, které běží zároveň).

## 1. Kam jde čas dnes (změřeno 2026-12-09)

| Příčina | Dnes | Proč to brzdí |
|---|---|---|
| CI na GitHubu | jedna úloha, vše za sebou: typy, lint, formát, velikost, 578 souborů testů jádra, sestavení, 699 testů v prohlížeči; **~22 min** | Každý push čeká 22 min, než je „na webu“; `pracovni-postup.md` ještě uvádí 2–3 min |
| Souběžné sessions | 2–4 sessions pushují do `main` zároveň | Novější push zruší rozběhnutou CI staršího (`cancel-in-progress`), dnes nejméně 3×; čekání znovu; spory v `STAV.md`, chybovosti, frontě; obsazené porty mostu |
| Plné testy v session | `npm run check` + celé e2e, často 2× (náhodně spadlý test) | 15–30 min na každý krok, i na opravu jedné čáry |
| Papírování u každého kroku | kontrola rozdílu, STAV, STAV oblasti, chybovost, nápověda, ukázková scéna, fronta, Rozhodl Code | U drobnosti víc práce než oprava sama |
| Ověřování CI | dotazy na API (limit 60 / h pro všechny sessions), čekací kola | Sessions čekají a budí koordinátora |

Velikost programu sama o sobě není hlavní příčina: testy jádra se dají pouštět jen pro dotčenou část během
sekund. Brzdí pevná režie, kterou dnes platí každý krok bez ohledu na velikost.

## 2. Návrh

### 2.1 Jedna rozpracovaná věc (WIP 1)

- Uživatel vybere **balík** = jedna ucelená věc, kterou chce řešit (např. „desky DS2“, „tenké čáry“,
  „most – porty“). Dokud balík není zapracovaný, **na ničem jiném se nepracuje** – žádné další sessions
  s kódem. Souběžně smí běžet jen čtení (průzkum, návrh dokumentu), které nesahá na kód.
- Balík dělá **jedna session** od začátku do konce (i opravy po zkoušce uživatele – má kontext).
- Připomínky k jiným částem se mezitím jen zapisují do `docs/fronta-pripominek.md`.
- Výjimka: **naléhavá oprava** rozbitého webu (program nejde otevřít, ztráta dat) jde hned do `main`.

### 2.2 Oddělená větev a náhled

- Balík se dělá ve větvi **`nahled`** (jedna stálá větev – při WIP 1 víc není potřeba). `main` a web
  https://smatli42-cmd.github.io/BIM-light/ se během práce nemění.
- **Náhled pro uživatele:** CI nasadí větev `nahled` na adresu **`…/BIM-light/nahled/`** (stejné Pages,
  podsložka). Uživatel zkouší a připomínkuje tam; ukázky `…/BIM-light/nahled/?ukazka=<klíč>`.
- **Zapracování:** až uživatel řekne „hotovo“ (nebo „zapracuj“), session větev sloučí do `main` (rebase,
  žádné souběžné změny = žádné spory), CI jednou, web se aktualizuje. Větev `nahled` se pak srovná s `main`.
- Uložené projekty: náhled a hlavní web sdílí úložiště prohlížeče. Ve vývojové fázi to nevadí – uživatel
  pracuje jen s testovacími projekty a kompatibilita se nehlídá (pokyn 2026-12-09, `pracovni-postup.md`).
  Migrace se nepíšou, což zkracuje každý krok, který mění formát.

### 2.3 Testy: rychle při práci, plně jednou

- **Během práce** session pouští jen dotčené testy: `vitest related <soubory>` nebo složku oblasti
  (sekundy), e2e jen spec dotčené oblasti. Žádné celé `npm run check` po každé změně.
- **Push do `nahled`:** CI pustí rychlou část (typy, lint, formát, velikost, testy jádra, sestavení)
  a nasadí náhled; testy v prohlížeči jen dotčené spec (nebo žádné) – cíl **do 5 min**.
- **Před sloučením do `main`:** celé `npm run check` + celé e2e jednou, kontrola rozdílu jednou
  (výchozí commit = začátek balíku). CI na `main` pak pustí vše.
- Náhodně padající test (flaky) se nepouští dokola: zapíše se do fronty s hlídačem a opraví se jako
  samostatná drobnost.

### 2.4 Rychlejší CI (souběžné části)

- Úloha „Kontrola a testy“ se rozdělí na souběžné úlohy: **statické** (typy, lint, formát, velikost),
  **testy jádra**, **sestavení + e2e rozdělené na 4 části** (Playwright `--shard 1/4` … `4/4`).
  Nasazení počká na všechny. Odhad **6–8 min** místo 22 (ověří se měřením po zavedení).
- `cancel-in-progress` zůstane jen pro `nahled` (rychlé opakované pushe); na `main` při WIP 1 nebude
  co rušit.

### 2.5 Dva režimy kroku

| | **Balík** (funkce, etapa) | **Drobnost** (jedna čára, slovo, výchozí hodnota, malá oprava) |
|---|---|---|
| Kde | větev `nahled`, náhled pro uživatele | rovnou `main` (nebo do běžícího balíku) |
| Testy | dotčené při práci, celé jednou před sloučením | test na opravu + dotčené testy; celé jen CI |
| Kontrola rozdílu | jednou před sloučením | jen nad ~100 změněných řádků kódu |
| Dokumenty | jednou na konci: STAV, STAV oblasti, nápověda, scéna, chybovost, Rozhodl Code | jeden řádek do `STAV.md`; nápověda jen když se mění ovládání |
| Model | podle `modely-chybovost.md` | nejlevnější (Sonnet, medium), případně koordinátor sám |

Pravidla, která zůstávají beze změny: test ke každému pravidlu, oprava = nejdřív test, vše ovladatelné přes
AI, grafika přes jednu funkci, velikost souborů, veřejné repo bez reálných dat.

### 2.6 Měření

- Řádek v `docs/modely-chybovost.md` dostane sloupec **doba** (zadání → zapracováno do `main`) a počet kol
  připomínek. Po 5 balících koordinátor porovná se dneškem; když se nezrychlí, návrh se upraví.
- Měří se tři čísla (koordinátor je bere z času založení a poslední aktivity session a ze stránky Actions):
  **A** zadání → první verze k vyzkoušení (web / náhled), **B** počet kol připomínek do „hotovo“,
  **C** zadání → zapracováno do `main`. K tomu doba CI a počet zrušených běhů.

**Výchozí stav – kroky 2026-12-09 postaru (A = C, zadání → na webu):**

| Krok | Model | A | Pozn. |
|---|---|---|---|
| DS1a – deska sleduje stěny | Opus high | 72 min | větší krok, migrace |
| Most – okno, které volá | Opus medium | 50 min | |
| DS1b – nová stěna naváže desku | Sonnet high | ~60 min | CI zrušena souběžným pushem, čekal na cizí běh |
| Most – soubor vs. program | Opus medium | 51 min | |
| Most – všechny příkazy | Opus high | 44 min | |
| Tenké čáry schodiště | Sonnet high | 79 min | malá změna výchozí hodnoty; CI zrušena, flaky test 3× |
| Most – port na požádání | Opus medium | 60 min | CI zrušena souběžným pushem |

Medián **~60 min** na krok bez ohledu na velikost; CI 21–23 min, 4 zrušené běhy za den. Cíl po zavedení:
drobnost do 20 min, balík A do 45 min, CI ~5 min, 0 zrušených běhů.

## 3. Co se změní v pravidlech (po schválení)

- `docs/pracovni-postup.md`: oddíl „Web místo lokálního náhledu“ (náhled `…/nahled/`, push do `nahled`),
  „Ověřit CI“ (doba CI, rychlá a plná část), „Koordinátor a vedlejší sessions“ (WIP 1 místo souběžných
  proudů; souběžně jen čtení), „Úspora tokenů“ (testy dotčené / celé jednou), „Průběžná kontrola“ (jednou
  na balík; drobnost jen nad ~100 řádků). Nový oddíl „Balík a drobnost“ (tabulka 2.5).
- `CLAUDE.md`: věty „Průběžná kontrola“, „Ukázky“, „Nápověda“ a „Na konci každého kroku aktualizuj
  STAV.md“ → „na konci balíku“; odkaz na tento návrh. Délka do 150 řádků.
- `docs/kontrola-kroku.md`: výchozí commit = začátek balíku.
- Paměť koordinátora: „Dva paralelní proudy“ a automatické navazování sessions přestanou platit.

## 4. Zavedení

| Krok | Obsah | Model / effort |
|---|---|---|
| **R1 – CI a náhled** | rozdělení CI na souběžné úlohy + 4 části e2e; větev `nahled`, nasazení do `…/BIM-light/nahled/` (sestavení s cestou `/BIM-light/nahled/`), rychlá CI pro `nahled`; změřit dobu před a po | Sonnet 5.5, high |
| **R2 – pravidla** | úpravy dokumentů podle části 3 (jen dokumenty) | koordinátor sám, hned po R1 |

Rozběhnuté věci (tenké čáry, port mostu) se dokončí ještě postaru. Další práce už jako balík.

## 5. Rozhodl Code (k potvrzení)

1. Jedna stálá větev `nahled` místo větve na každý balík – při WIP 1 jednodušší a náhled má stálou adresu.
2. Náhled na podsložce téhož webu (GitHub Pages umí jeden web na repozitář).
3. Hranice „drobnosti“ pro kontrolu rozdílu ~100 změněných řádků kódu (bez testů a dokumentů).
4. Souběžně s balíkem smí běžet jen průzkum a návrh (dokumenty), nikdy kód.
5. Skutečná doba po R1 (2026-12-09): `main` **21 min → 5,5 min** od pushe po web (CI 5 min, nasazení 0,5 min),
   `nahled` **4–6 min** (CI 3–5 min). Nejdelší jsou třetí část testů jádra (3,8 min, části nejsou stejně
   velké) a první část testů v prohlížeči (4,3 min).
6. Nasazuje zvláštní workflow `pages.yml` po zeleném CI, vždy z `main`: prostředí `github-pages` jinou větev
   nepustí a nastavení repozitáře se tak neměnilo. Skládá poslední otestované sestavení obou větví (uložené
   90 dní; kdyby u `main` vypršelo, spustí se CI na `main` ručně). Po chybě má jeden druhý pokus.
7. Na 4 části jsou rozdělené i testy jádra (8,4 min byly druhá nejdelší položka).
8. Sestavení si dělá každá část testů v prohlížeči sama (2 s), místo předávání mezi úlohami.
9. Na `nahled` testy v prohlížeči neběží vůbec, jen ručním spuštěním CI (pak všechny, ne jen dotčené).
10. Na webu i v náhledu je `verze.txt` (commit a větev) pro ověření nasazení bez API GitHubu.
