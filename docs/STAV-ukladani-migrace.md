# Stav – ukládání, migrace a styly (kolo 9 oprav z revize, 2026-12-04)

Poslední opravné kolo revize (`docs/revize/`). Výchozí commit `f12d7c8`. Další nálezy se berou průběžně
z `docs/fronta-nalezu.md`. `SCHEMA_VERSION` (73) ani `DISPLAY_SCHEMA_VERSION` (12) se **neměnily**, uložený tvar
dat je stejný.

## Nálezy kola

### 01-3 Parametry příkazu odkazem (podezření → prokázáno)

- **Bylo:** editor předal příkazu objekt parametrů volajícího; `wall.create` si `path` uložil do modelu. Test
  změnil bod po provedení příkazu a stěna v modelu se posunula na 1234 bez příkazu (i snímky Zpět).
- **Je:** `execute` i `preview` pracují s hlubokou kopií parametrů (`commands/params-copy.ts`; `structuredClone`
  jádro nemá – lib ES2022 bez DOM). Klíč mezipaměti náhledu se dál počítá z textu parametrů.
- Test: `commands/editor.test.ts` „revize 01-3 …“ (model i náhled).

### 02-2 Nečíslo se uloží jako `null` (podezření → mechanismus prokázán, spouštěč ne)

- **Bylo:** `serializeProject` zapsal NaN / nekonečno jako `null`, soubor se pak otevřel s prázdnou souřadnicí.
  Parametry příkazů nečísla odmítaly už dřív (`commands/schema.ts`), nečíslo by vzniklo jen výpočtem v příkazu.
- **Spouštěč neprokázán:** celá sada testů (3314 testů, AI scénáře, stavba všech ukázek) s novou pojistkou
  v editoru prošla – žádný dnešní příkaz nečíslo nevyrobí. Pojistka zůstává, protože škoda by byla trvalá.
- **Je:** editor odmítne příkaz, jehož výsledek má nečíslo v **změněných** záznamech (`model/non-finite.ts`,
  cena úměrná změně), kód `invalid`, hláška s cestou („project › roomArea › atticLimit“); náhled vrátí `null`.
  Uložení do souboru i do prohlížeče nečíslo odmítne s cestou; záchranné stažení projde vždy (`{ rescue: true }`).
- Test: `persistence/non-finite.test.ts`.

### 02-3 Kopie souboru sdílí verze v prohlížeči (opraveno)

- **Bylo:** klíč projektu v prohlížeči = id projektu; „Dům A.bim“ zkopírovaný na „Dům B.bim“ sdílel řadu verzí,
  ukazatel, nabídku obnovy i zapamatovaný soubor.
- **Je:** `persistence/project-copy.ts`: otevřený soubor, jehož projekt v prohlížeči patří souboru s jiným
  názvem, dostane nové id projektu (i v uloženém textu verze „otevřená / původní“) a vlastní řadu verzí;
  sandbox ukáže hlášku. Originál, jeho verze a nabídka obnovy se nemění.
- Test: `persistence/project-copy.test.ts`. Nápověda: `napoveda/zaciname/ukladani.md`.

### 03-3 Staré kroky migrací volají dnešní knihovny (hlídač + oprava kroku 16 → 17)

- **Bylo:** testy migrací vyráběly „starý soubor“ z dnešního modelu (03-1), změna knihovny by potichu změnila
  výsledek starých kroků.
- **Je:** skutečné soubory starých verzí v `packages/core/src/persistence/vzory/` – projekt `projekt-v<N>.json`
  (verze 1, 13, 16, 34, 37, 62) a balíček zobrazení `zobrazeni-p<N>.json` (16, 34, 37, 62). Uložil je tehdejší
  program: jádro z posledního commitu dané verze, `fixture()` + `room()`, `serializeProject`
  (nástroj `node tools/vzory/make-sample.mjs <verze>`, výsledek je byte po bytu stejný).
- Test `persistence/old-files.test.ts`: (1) každý vzor se otevře bez porušení celistvosti, (2) **otisky** výsledku
  každého kroku migrace na vzorech (275 otisků, `vzory/otisky-migraci.json`) – změna dnešní knihovny, kterou
  volá starý krok, test shodí s názvem kroku (ověřeno: změna názvu typu desky shodila „16 → 17“).
- **Nalezená chyba:** soubor verze 1 se otevřel se třemi poškozenými skladbami desek – krok 16 → 17 hledal
  štěrk, anhydrit a minerální vatu, které projekt z verze 1 nemá (do knihovny přibyly bez migrace). Krok je
  teď doplní z hodnot zapsaných v `slab/migrate-v16-data.ts` (opsáno ze vzoru verze 16) i s šrafami.

### 35-1 Import balíčku „nahradit“ (jisté → upřesněno a opraveno)

- **Bylo:** revize tvrdila, že starý balíček se odmítne. Na skutečných starých balíčcích se **neodmítl**, ale
  režim „nahradit“ z projektu smazal velikosti výškových kót a elektro značek a grafiku desek, střech, trámů
  a elektra (balíček z verze 16; z verze 34 a 37 část z toho).
- **Je:** „nahradit“ přepíše jen to, co balíček má (`replacedGlobals` v `style/package-merge.ts`): velikosti na
  papíře a výchozí grafika po klíčích, grafika kategorií po kategoriích (kategorie celá), tabulka per celá.
- Testy: `style/package-old.test.ts`, AI scénář `ai/scenario-ukladani.test.ts`.

## Vzato z fronty navíc

- **35-2** opakovaný import „ponechat obě“ dával druhé „… (2)“ – teď první volné číslo („(3)“…).
- **02-6** chyba záznamu projektu v úložišti (`putMeta`) vyletěla jako výjimka – teď `{ ok: false }`, ukazatel
  zůstane, nová verze bez ukazatele se smaže; chyba úklidu starých verzí uložení nezmaří.
- **03-1** z velké části (vzory a test otevření); zbytek ve frontě snížen na nízký.

## Rozhodl Code (k potvrzení)

1. **Pojistka proti nečíslu v editoru** (02-2): příkaz s nečíslem ve výsledku se odmítne celý (jako neplatná
   geometrie v Revitu), ne opraví. Uložení s nečíslem se odmítne; záchranné stažení ne (sekce 17a).
2. **Kopie souboru = jiný název souboru** (02-3): porovnává se název bez přípony a velikosti písmen, přípona
   stažení „ (1)“ se nepočítá. Projekt bez souboru (ukázka, nový) kopii nemá. Po Uložit jako „B“ a otevření
   staré „A“ dostane A nové id – dva soubory, dvě řady verzí. Bez dialogu (Revit kopii pozná také sám).
3. **Staré kroky migrací se nepřepisují předem** (03-3): jsou zajištěné otisky na vzorech. Když otisk nesedí,
   tehdejší hodnoty se zapíšou do souboru migrace (vzor `slab/migrate-v16-data.ts`), otisk se nepřepisuje.
   Nový krok migrace = doplnit otisky (test je vypíše).
4. **Doplněné materiály kroku 16 → 17** mají id `material-<klíč knihovny>` a původ v knihovně
   (`bim-light-basic`), aby je pozdější kroky našly.
5. **„Nahradit“ u balíčku zobrazení** (35-1) přepisuje jako Přenést standardy projektu v Revitu: jen položky
   v balíčku; grafika jedné kategorie se nahrazuje celá (chybějící vlastnost = „podle výchozí“).
6. **Vzory jsou místnost ze 4 stěn** z testovacího pomocníka tehdejší verze (vymyšlená data); bohatší vzor
   (ukázka `dum`) zůstává v 03-1.
7. **Ukázková scéna se nepřidala:** změny jdou vidět jen přes soubor (starý projekt, kopie souboru, balíček
   zobrazení – ten nemá v rozhraní tlačítko, jen příkaz `display.import`). Krok v AI scénáři ano.

## Otevřené

- 03-2 (fronta): kombinace vrstev ze starého balíčku nemají stavy vrstev Elektro – po importu „nahradit“
  balíčku z verze 16 nebo 34 jsou elektro vrstvy ve Studii vidět (chybějící stav = viditelná).
- 03-4 (fronta): kroky 62 → 63 a 64 → 65 hledají materiály podle názvu.
- Kontrola rozdílu (pomocník `kontrola-rozdilu`, bez chyb): R1204-7 soubor přejmenovaný na disku se otevře jako
  kopie (záměr: název je jediné, co prohlížeč o souboru ví; nic se neztratí), R1204-8 cena pojistky 02-2
  v náhledu u velkého modelu – obojí ve frontě. Tabulka per se při „nahradit“ přepisuje celá záměrně
  (Rozhodl Code 5); klíč náhledu s nečíslem nevznikne (parametry nečíslo odmítne kontrola schématu dřív).
- Nová pojistka 02-2 hlídá jen změněné záznamy; model načtený ze souboru nečíslo mít nemůže (JSON ho neumí).
