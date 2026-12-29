# Ukládání projektu – stav (rozhodnutí 17, sekce 17 a 17a, etapa 1)

Zadání: sekce 17 a 17a v `rozhodnuti-platforma-ui-vystupy.md`, základy 13 a 35, etapa 1 v
`postup-etapy-bim-light.md`. Krok vybral uživatel 2026-11-29 (první skutečný projekt: půdní vestavba).

## Ověření zadání proti kódu (2026-11-29)

- **Bylo:** `serializeProject` / `parseProject` s migracemi (`persistence/project-file.ts`), rozhraní `Platform`
  s cestami (`readText`, `writeTextAtomic`…) a `MemoryPlatform`, `saveProject` (hlavní soubor + datovaná verze),
  záchranné stažení. Prohlížečová platforma uměla jen stažení, čtení hlásilo „zatím není“.
- **Chybělo:** otevření souboru v prohlížeči, Uložit / Uložit jako, úložiště verzí (IndexedDB), průběžné ukládání,
  obnova po pádu, nabídka, hvězdička, varování při zavření, kontrola tvaru po migraci.
- **Lišilo se:** cestové rozhraní `Platform` v prohlížeči nejde (prohlížeč nezná cesty ani složky, jen odkaz na
  vybraný soubor). Proto vedle něj nové rozhraní `ProjectPlatform` (soubory přes odkaz + úložiště verzí); `Platform`
  s cestami zůstává pro Tauri a export (Rozhodl Code 1).
- Otevřít původně nepočítalo s otevřením „na místě“: sezení drží mnoho stavu nástrojů vázaného na model, proto
  otevření projektu založí nové sezení (Rozhodl Code 2).

## Hotovo (2026-11-29)

- **Jádro** (`packages/core/src/persistence/`): `archive.ts` (rozhraní úložiště verzí `ArchiveStore`, druhy verzí,
  `QuotaError`), `project-files.ts` (`ProjectFiles`, `FileRef`, `ProjectPlatform`), `project-archive.ts`
  (`ProjectArchive`: atomický zápis – verze vedle staré, ověření přečtením zpět, pak přepnutí ukazatele; posledních
  20 průběžných verzí, ruční všechny; poškozená poslední → předchozí; hlídání místa; `persist()` při prvním uložení),
  `project-io.ts` (Otevřít / Uložit / Uložit jako + datovaná verze), `memory-archive.ts` (falešná platforma pro testy).
  `parseProject` nově hlásí `migratedFrom`, chytá pád migrace a kontroluje tvar výsledku.
- **Prohlížeč** (`apps/sandbox/src/platform/`): `idb.ts` (databáze `bim-light-projekty`, oddělená od nastavení
  rozhraní), `archive-idb.ts` (verze, kvóta přes `navigator.storage.estimate`, `persist`), `files-browser.ts`
  (File System Access v Chrome / Edge – přepis na místě; jinde výběr souboru a stažení; odkaz na soubor se pamatuje
  v IndexedDB), `project-platform.ts`.
- **Sezení** (`session/project.ts`, `app/boot.ts`): stav souboru, hvězdička (model ≠ uložený), průběžné ukládání
  1 s po poslední změně (model se mění jen příkazem, tah myší je náhled), uložení hned při skrytí záložky a před
  Nový / Otevřít / ukázkou. Otevření = nové sezení (Zpět začíná čistě).
- **Rozhraní** (`ui/project/`): nabídka **Soubor** – Nový, Otevřít…, Uložit (Ctrl+S), Uložit jako… (Ctrl+Shift+S),
  Verze v prohlížeči…, Poslední projekty (s × smazat z prohlížeče); název projektu s hvězdičkou v horní liště i v názvu
  záložky, propiska s názvem souboru a časem uložení v prohlížeči; varování při zavření záložky s neuloženými změnami;
  nabídka obnovy při startu (Obnovit / Teď ne); okno verzí (čas, druh, datovaný název, Vrátit se k této verzi,
  Uklidit staré verze). Hláška při málo místě (průběžné ukládání se zastaví, nic se tiše neztratí).
- Testy: `persistence/project-archive.test.ts`, `persistence/project-io.test.ts` (atomický zápis, N verzí, poškozená
  verze, migrace nad kopií, kvóta přes falešnou platformu, trvalé úložiště, obnova, datovaná verze, neplatný / novější
  soubor), e2e `apps/sandbox/e2e/ukladani.spec.ts` (uložit → nový → otevřít, Ctrl+S, obnova po znovunačtení,
  ukázka nepřepíše rozdělaný projekt, neplatný soubor, návrat k verzi).

## Rozhodl Code (k potvrzení)

1. **Dvě rozhraní platformy:** `Platform` (cesty – Tauri, export) a `ProjectPlatform` (soubor přes odkaz + úložiště
   verzí). Tauri později implementuje obě; složka záloh a OneDrive přijdou s desktopem.
2. **Otevření projektu = nové sezení** (bez obnovení stránky): historie Zpět, výběr, nástroje i 3D začínají čistě.
3. **Projekt v prohlížeči má klíč = GlobalId projektu.** Uložit jako s jiným názvem je stále týž projekt (jedna řada
   verzí); Nový a každá ukázka mají nový GlobalId, takže se navzájem nepřepíší.
4. **Ukázka je samostatný neuložený projekt** („Ukázka – …“ v záhlaví). Ukládá se do prohlížeče až po první změně;
   rozdělaný projekt zůstane a při startu se nabídne k obnovení i s ukázkou v adrese. Po otevření jiného projektu
   zmizí `?ukazka` z adresy (obnovení stránky ukázku znovu nepostaví).
5. **Nový / Otevřít / ukázka se neptají** na neuložené změny: práce se před tím uloží do prohlížeče (Poslední projekty).
   Zeptají se jen, když uložení do prohlížeče selhalo.
6. **Nabídka obnovy** se ukáže při startu, když v prohlížeči je projekt se změnami neuloženými do souboru (jako
   Archicad / Revit po pádu). „Teď ne“ nabídku zruší, práce zůstane v Posledních projektech. Ukáže se i v bezpečném
   režimu (nic se neotevře samo; uživatel volí).
7. **Datovaná verze při ručním uložení** (`Projekt_2026-11-29_1405.bim`) je v prohlížeči jako ruční verze; do složky
   verzí na disku ji zapíše až desktop (prohlížeč nesmí psát vedle vybraného souboru bez přístupu ke složce).
8. **Bez souborového API** (Firefox, Safari): Uložit = stažení souboru (každé uložení nové stažení), Otevřít = výběr
   souboru. Zpráva řekne „Staženo“ místo „Uloženo“.
9. **Varování při zavření záložky** jen při změnách neuložených do souboru (průběžné uložení v prohlížeči nestačí –
   jako Revit). Při skrytí záložky se rozpracovaná verze uloží hned.
10. **Návrat k verzi** otevře zvolenou verzi a hned ji uloží jako nejnovější; novější verze zůstanou v seznamu.
11. **Úklid** nechá 3 nejnovější průběžné verze projektu, ruční uložení nemaže. Smazat celý projekt z prohlížeče jde
    křížkem v Posledních projektech (s potvrzením; soubor na disku zůstane).
12. Nabídka se jmenuje **Soubor** (jako Archicad / Revit); „Projekt“ je už název sady zobrazení vedle.
13. Uložit / Otevřít nejsou příkazy modelu (model nemění), proto nejsou v registru pro AI (stejně jako záchranné
    stažení, `STAV-odolnost.md` bod 1). Testovací scéna se nepřidává (krok nemění model).
14. Odhad místa: zápis se nezačne, když volné místo < dvojnásobek velikosti verze (text v prohlížeči je UTF-16).
15. **Soubor změněný jinde** (revize 2026-12-24, 1): program si pamatuje otisk naposledy přečteného nebo zapsaného
    souboru. Liší-li se při Uložit soubor na disku, zeptá se; výchozí je Uložit jako kopii.
16. **Projekt ve dvou kartách** (2): kdo ho má otevřený, pozná zámek prohlížeče (Web Locks). Druhá karta otevře
    samostatnou kopii s novým označením a bez souboru; platí pro Otevřít, Poslední projekty i návrat k verzi.
17. **Neuložená práce při Otevřít** (3): zeptá se na práci, nebo soubor. Odložená práce zůstane ve Verzích natrvalo; když
    ji odložit nejde, soubor se neotevře. „Teď ne“ nabídku jen odloží, práce je dál neuložená.

### Pracovní verze (2026-12-27, postup `postup-ci-prepinace.md` 8)

18. **Kanál sestavení = cesta:** jen `BIM_BASE=/BIM-light/prace/` zapne vlastní jména v úložišti. Nedá se zapomenout
    zvlášť a náhled téhož jména (`nahled/prace`) ho nezapne.
19. **Jména úložiště** mají místo `bim-light` předponu `bim-light-prace` (databáze, klíče, zámky). Data z kořene se do
    pracovní verze nepřenášejí; přenos jde přes soubor (projekt, šablona, export Mých atypů).
20. **Označení vydání** je šedý text vedle názvu programu v horní liště, bez zavírání.
21. **Trvalé sestavení** jako soubor u vydání na GitHubu, ne artefakt ani větev s hotovým webem: nevyprší a nezvětšuje repo.
22. **Hlídač převodů** porovnává otisk tvaru z typů programu (všechna pole, i ta, která žádná ukázka nemá) a vzorové
    soubory (skutečná data). Ukázky si vybere sám podle pokrytí polí, nejvýš 16.
23. **Záloha před převodem = stažení původního souboru** při prvním Uložit, bez dotazu. Prohlížeč smí psát jen do
    vybraného souboru, druhý dialog by zdržoval. Pozná se podle obsahu souboru na disku, takže platí i po obnovení
    stránky a z Posledních projektů. Zrušené stažení program nepozná, proto je původní text vždy i ve Verzích
    v prohlížeči (ověřený přečtením); když tam nejde zapsat, soubor se nepřepíše. Mez: Uložit jako přes **jiný** než
    otevřený soubor zálohu neudělá, Chrome ho vyprázdní už při potvrzení „nahradit“.
24. **Soubor z novějšího programu** se neotevře ani nepřepíše, jen Uložit jako kopii. V prohlížeči se otevře poslední
    čitelná verze s upozorněním a novější se neuklidí.
25. **Most k AI** převede soubor staršího formátu jen s `overwrite: true` a původní nechá vedle.

### Ikona Uložit a zálohy na disku (2026-12-28)

Zadání uživatele: jednoduché ukládání ikonou a automatické zálohy několika verzí zpět jako v Revitu.

26. **Pořadí:** záloha předchozího obsahu → ověření přečtením → zápis souboru → úklid nejstarší zálohy. Nezměněný obsah
    a opakovaný pokus po spadlém zápisu další zálohu nedělají, takže nevytlačí starší.
27. **Jedna složka pro všechny projekty**, ne složka projektu: vybírá se jednou a povoluje se jedna. V ní „Dům – zálohy“
    podle názvu souboru; přípona chrání případnou vlastní složku uživatele „Dům“.
28. **Vlastnictví:** v podsložce je seznam `bim-light-zalohy.json` s GlobalId projektu a otisky záloh. Maže se jen soubor
    ze seznamu, jehož obsah souhlasí s otiskem. Podsložka jiného projektu nebo bez seznamu se nepoužije, založí se „(2)“.
    Uložit jako pod jiným názvem má vlastní podsložku a vlastní počet; v okně Zálohy jsou obě.
29. **Selhání zálohy uložení nezastaví.** Oznámí se jednou, znovu až po další povedené záloze nebo novém spuštění.
    Odmítnuté povolení se do obnovení stránky znovu nežádá, jen z Nastavení.
30. **Záloha před převodem** jde do složky záloh, do počtu se nepočítá a nemaže se. Bez složky zůstává stažení (bod 23);
    kopie mezi verzemi v prohlížeči zůstává vždy.
31. **Nastavení** (Nastavení › Zálohy…) platí pro všechny projekty a leží v databázi projektů, takže ho Obnovit rozhraní
    nesmaže a bezpečný režim nezmění. Nabídka složky po „Teď ne“ se vrátí po týdnu.
32. **Obnovit** zálohu z disku ji otevře s klíčem a souborem otevřeného projektu, ať se soubor zálohy jmenuje jakkoli.
    Záloha otevřená přes Otevřít… je dál samostatná kopie (jako v Revitu), aby Uložit nepřepsalo projekt.
33. **Čas zálohy** = kdy byl zálohovaný stav uložený (čas souboru), ne kdy vznikla záloha.
34. **Povolení v Chrome** (podle dokumentace Chrome, ručně zatím neověřeno): platí do zavření poslední karty programu. Pak se při prvním Uložit zeptá a nabídne „Povolit při
    každé návštěvě“; dotaz vypisuje soubor i složku najednou. Když se neobnoví obojí, ptá se na soubor a na složku zvlášť;
    nestihne-li se druhý dotaz do několika sekund po kliku, záloha se udělá až při dalším Uložit.
35. Uložit a zálohy nejsou příkazy modelu ani nemají ukázku (jako bod 13). Rozhraní složky (`BackupPlace`, `BackupDir`)
    je v jádru, desktop dodá vlastní.
36. **Okno Zálohy** (připomínka koordinátora 28. 12.): stejný obsah jen jednou (přednost má disk), průběžné verze sbalené
    pod jedním řádkem, sekundy jen u řádků ze stejné minuty. Nic se tím nemaže. Uložit beze změny nezakládá další ruční
    verzi v prohlížeči, i bez přepínače. Verze ze staršího programu nemají otisk obsahu a ukážou se všechny.
37. **Nová verze webu a stará stránka** (ZN2812-1): když se část programu nestáhne (export PDF, 3D na výkrese, odečítání
    těles), porovná se `verze.txt` s běžícím sestavením. Jiná verze = lišta „Vyšla nová verze programu“ s Uložit
    a Načíst znovu; stejná = lišta řekne jen, že se část nestáhla; bez připojení jen hláška. Načíst znovu dopíše práci
    do prohlížeče (když to nejde, nenačte nic) a otevře tentýž projekt. Kroky Zpět se načtením ztratí.
38. **Soubor změněný někým jiným** (schválil uživatel 28. 12.): kontrola hned po otevření, při návratu do okna a po 30 s,
    dokud je stránka vidět. Obsah se čte, jen když se změnilo datum nebo velikost. Lišta nabídne Načíst, nic se nenačte
    samo; neuložená práce zůstane mezi verzemi natrvalo, a když ji tam nejde odložit, nenačte se nic. Načtená verze si
    nechá pohled, přiblížení i 3D kameru; editory (skříň, sestava, šablona) se zavřou a kroky Zpět zmizí. Načíst čeká na
    konec dávky AI, návrhu v okně AI, úpravy skupiny a Editoru 2D. Co se nedá zjistit (smazaný nebo nedostažený soubor,
    chybějící povolení), se nehlásí. **Mez:** po novém spuštění bez trvalého povolení prohlížeče program soubor číst
    nesmí a ptát se sám nemá, takže změnu pozná až po prvním Uložit (to se zeptá, bod RD-25) nebo po Otevřít….
    Firefox a Safari k souboru přístup nemají nikdy.
39. **Nabídka obnovy po startu** (pád vlaku 1866, 29. 12.): projekt, který při startu drží jiná karta, se hlídá ještě 15 s,
    protože po obnovení stránky může zámek držet stará stránka. Jakmile se uvolní, práce se nabídne. Dřív se program
    podíval jen dvakrát během jedné vteřiny a nabídka se pak neukázala vůbec; práce zůstala v Posledních projektech.
40. **Průběžné ukládání selhalo** (zpráva `revize/2026-12-29-ukladani.md`): vedle krátké hlášky zůstane nahoře lišta
    s důvodem, Uložit a Zálohy…, dokud se práce neuloží do prohlížeče nebo do souboru. Zavřít nejde, práce je v tu chvíli jen
    v paměti karty. Po úklidu starých verzí se ukládání zkusí hned znovu.
41. **Ztracený obrázek** (letecký snímek, mapa, grafika) v prohlížeči projekt otevřít nezabrání, ale ohlásí ho pruh Kontrola
    modelu a pošle uživatele k souboru. Uložení by jinak zapsalo projekt bez obrázku i tam.

## Otevřené

- **Riziko:** ruční kopie souboru se **stejným názvem** v jiné složce má stejné GlobalId a prohlížeč cestu neprozradí,
  takže ji program bere jako týž projekt (už dnes u verzí v prohlížeči). Obě pak sdílejí i řadu záloh a jejich počet.
  Varianta s jiným názvem je v pořádku.
- Desktop (Tauri): složka záloh přes rozhraní z bodu 35, automatická záloha v intervalu (výchozí 10 min,
  posledních 20), datované verze jako soubory vedle projektu.
- Trvalý přístup k souboru po obnovení stránky: Chrome se při prvním Ctrl+S zeptá na povolení zápisu (odkaz na soubor
  je uložený); „Povolit při každé návštěvě“ je volba prohlížeče.
- Příkaz `project.rename` (název projektu v modelu) zatím není; záhlaví ukazuje název souboru.
- PWA / offline instalace (sekce 8) zatím není.
