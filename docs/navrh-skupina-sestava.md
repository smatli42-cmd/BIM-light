# BIM-light – Návrh: skupina a sestava nábytku sjednotit

**Stav: návrh ke schválení (2026-12-21), kód až po schválení.** Podnět uživatele 2026-12-21: poloostrov kuchyně
v ukázce `?flags=menu-skupiny&ukazka=menu-skupiny` je obyčejná skupina (`scenes-deska-spoje.ts`, `group.create`),
proto se pro něj neotevře editor sestavy. Dvě cesty k témuž jsou nepřehledné; uživatel schválil směr „sjednotit“.

**Sestava** = kuchyňská linka nebo pracovní místo složené z kusů nábytku (IFC IfcElementAssembly), má editor
sestavy, společné díly, výkres atypu a jde uložit do knihovny. **Skupina** = libovolné prvky držené pohromadě
(IFC IfcGroup), umí propojené kopie a režim Úprava skupiny.

## 1. Průzkum praxe

| Program | Obecná skupina | Celek nábytku | Jak se celek upravuje |
|---|---|---|---|
| Revit | Model Group (Ctrl+G není, Create Group; propojené instance, Edit Group s panelem Add / Remove / Finish) | Assembly (Create Assembly: jen vybrané kategorie, např. Casework; sama dostane výkresy Assembly Views) | Edit Assembly v podobném režimu jako skupina; kopie se stejným obsahem dostanou stejný název typu, jinak nový |
| Revit | – | vnořená rodina (linka jako jedna rodina skříněk) | editor rodin, v projektu nejde rozdělit |
| Archicad | Group (Ctrl+G, Alt+G pozastaví), bez režimu úprav | Module / Hotlink (celek z jiného souboru, propojené kopie) | Hotlink se upraví ve zdrojovém souboru a aktualizuje |
| Winner Flex, 2020 Design, Configura CET | žádná obecná skupina | **řada (run)** skříněk u stěny, ostrov / poloostrov je další řada | klik na skříňku = její vlastnosti; deska, sokl, lišta se generují přes celou řadu a mají vlastní režim (spoj klikem na místo, hrana úchopem) |

Co z toho plyne:

1. Kuchyňské programy obecnou skupinu nemají – celek nábytku je vždy „řada / linka“ s generovanými společnými
   díly. Uživatel nikdy nevolí mezi dvěma druhy celku.
2. Revit oba druhy má, ale Assembly přijme jen některé kategorie a nabízí výkresy; Model Group je pro zbytek.
   Skupina může obsahovat assembly (vnoření), opačně ne.
3. Propojené kopie celků nábytku (10 stejných pracovišť) řeší Revit názvem typu, Archicad Hotlinkem – tj.
   knihovnou mimo model, ne propojenou skupinou.
4. Prvek uvnitř celku se ve všech programech vybírá klikem / Tabem a upravuje ve vlastních vlastnostech.

## 2. Co dnes v kódu je

| Věc | Kde | Stav |
|---|---|---|
| Skupina: `model.groups` + `model.groupTypes`, typ + instance + umístění, vnoření, vyloučení | `core/src/group/`, `commands/group/` (14 příkazů `group.*`) | v main |
| Výběr: klik vybere celou skupinu, jinak celou sestavu (`groups.ts › afterPick`, skupina má přednost) | `apps/web/src/session/groups.ts`, `assembly-pick.ts` | v main |
| Dvojklik: na vybranou skupinu → Úprava skupiny; na vybranou sestavu → editor sestavy | `group-actions.ts › editOnDouble`, `frame-dialog.ts` | v main |
| Sestava: `model.furnitureAssemblies`, bez vlastní polohy, členové jen skříně a stoly (atypy), skříň v nejvýš jedné sestavě, označení A05 / A05.1 | `core/src/furniture-assembly/`, `commands/assembly/` (12 příkazů `assembly.*`) | v main (A5a, A5c, A5d) |
| Editor sestavy (půdorys, čelo, 3D, paleta Přidat kus / Společný díl / Kóta) | `apps/web/src/ui/assembly-editor/`, `session/assembly-editor.ts` | v main (A5d) |
| Pracovní deska je člen skupiny (`groupMember`), skupina ze skříněk desku doplní | E4f, `STAV-nabytek-e4f.md` 3 | v main |
| Pracovní deska na členech sestavy jde se sestavou (sleduje skříňky, balí se do knihovny) | `atyp-library/pack.ts` | v main |
| Menu skupiny: seznam Prvky skupiny, „‹ Skupina“, karta Úprava skupiny v liště, menu desky a značky spojů | přepínač `menu-skupiny`, `STAV-menu-skupiny.md` | čeká na schválení |
| Knihovna nábytku: karta Nábytek, Uložit do knihovny (skříň, stůl, **sestava**) | přepínač `moje-atypy`, `STAV-nabytek-a5b1.md` | čeká na schválení |

Rozpor: Ctrl+G nad skříňkami dnes vytvoří skupinu. Skupina ze skříněk nemá editor sestavy, společné díly, výkres
atypu ani uložení do knihovny – a sestava zase nemá kartu Úprava skupiny. Uživatel tedy vidí dvě různé věci pro
týž poloostrov.

## 3. Návrh

### 3.1 Kdy vznikne sestava a kdy skupina

1. **Seskupit (Ctrl+G, pravé tlačítko › Seskupit) nad výběrem jen z nábytku** (skříně, stoly, volné desky,
   pracovní desky, společné díly) **vytvoří sestavu** (`assembly.create`). Okno s názvem ukáže „Vznikne
   nábytková sestava A05“ a nabídne název. Platí jen pro **volný** nábytek (pokyn uživatele 2026-12-21).
   **Je-li ve výběru aspoň jedna nábytková sestava** (dvě sestavy, sestava + volné skříně, sestava + stěna),
   **Seskupit vytvoří skupinu** (pokyn uživatele 2026-12-21): sestavy do ní jdou celé (vnoření, 3.5), volné
   skříně jako prvky. Sloučit sestavy a přidat skříň do sestavy jde jen v editoru nábytku (**Sloučit s jinou
   sestavou**, **Přidat skříň do sestavy**; příkazy `assembly.create` se sestavami a `assembly.addMember`).
   V rozhraní se „Sestava“ píše **Nábytková sestava** (úzké popisky „N. sestava“); id příkazů a formát dat
   zůstávají.
2. **Výběr se stěnami, deskami stropu, kótami apod. vytvoří skupinu** (`group.create`) jako dnes. Nábytek, který
   už je v sestavě, do ní vejde **celou sestavou** (vnoření, 3.5). Volná skříňka mimo sestavu vejde jako prvek.
3. **Pracovní deska ve výběru doplní své skříňky** (stejné pravidlo jako E4f 3). Deska, jejíž skříňky by byly ve
   dvou sestavách, sestavě nepatří – zůstane samostatná a sleduje skříňky jako dnes (hláška při vzniku).
4. Ctrl+Shift+G na sestavě = Rozpustit sestavu (`assembly.dissolve`), na skupině = Zrušit skupinu jako dnes.

### 3.2 Nábytek v existující skupině

- Info box skupiny, jejíž členové jsou jen nábytek, ukáže nahoře tlačítko **Převést na sestavu** (příkaz
  `group.toAssembly`). Skupina zanikne, členové stojí, vznikne sestava se stejným názvem. Jeden krok Zpět.
- **Automatický převod při otevření souboru není** (vývojová fáze: bez migrací). Ukázkové scény se přepíšou
  na `assembly.create` (poloostrov v `deska-spoje` hned v etapě 1).
- Propojené instance skupiny z nábytku: každá instance se převede zvlášť na samostatnou sestavu; hláška
  „propojení zaniká, stejné sestavy drž přes knihovnu (Aktualizovat)“.

### 3.3 Jak se otevře editor sestavy

| Akce | Výsledek |
|---|---|
| Klik na kus | vybere celou sestavu (jako dnes) |
| Tab + klik, nebo klik na řádek v seznamu členů | vybere jeden kus; info box kusu má nahoře „‹ Sestava A05 Poloostrov“ (Esc zpět) |
| Dvojklik na vybranou sestavu | editor sestavy (jako dnes) |
| Info box sestavy › první tlačítko **Upravit v editoru** | editor sestavy |
| Info box kusu › Upravit v editoru | editor kusu (skříně / stolu), jako dnes |

### 3.4 Menu skupiny × editor sestavy

Z menu skupiny (`menu-skupiny`) **se pro sestavu převezme** to, co je společné výběru:

- seznam **Členové sestavy** v info boxu (kusy, společné díly, pracovní desky; 4 řádky + „další N“), klik na řádek
  vybere prvek bez otevření editoru – stejná součástka `MemberList`;
- odkaz zpět „‹ Sestava …“ v info boxu prvku a Esc;
- menu pracovní desky a značky spojů (E4f) zůstávají v info boxu desky – deska je člen jako ostatní.

**Karta Úprava skupiny v liště zůstane jen pro skupiny.** Pro sestavu ji nahradí editor sestavy: přidat kus,
společný díl, kóty, rozpustit – to už editor umí (A5d). Přidat / odebrat kus mimo editor: info box sestavy ›
Přidat do sestavy / Vyjmout (příkazy `assembly.addMember / removeMember` už jsou).

### 3.5 Sestava ve skupině

Byt nebo podlaží jako skupina (stěny + kuchyň) může obsahovat sestavu jako člena, stejně jako skupinu ve
skupině. Klik vybere vnější skupinu, Tab sestavu, dvojklik na vybranou sestavu otevře editor sestavy. Kopie
propojené skupiny kopíruje i sestavu (nová sestava se stejným obsahem v každé instanci). Opačně (skupina
uvnitř sestavy) ne – sestava drží jen nábytek.

### 3.6 Pracovní deska přes víc skříněk

- Deska patří sestavě, leží-li **všechny její skříňky** v téže sestavě; pak je v seznamu členů, jde se sestavou
  při posunu, kopii a do knihovny (`pack.ts` to už dělá).
- Deska přes dvě sestavy (např. linka u stěny + ostrov spojené jednou deskou) se nepřipustí – v kuchyňských
  programech je to jedna řada. Uživatel buď sestavy spojí (editor nábytku › Sloučit s jinou sestavou), nebo
  desku rozdělí spojem (E4f). Pracovní deska je vždy součást nábytkové sestavy, ve výkresu samostatně není
  (pokyn uživatele 2026-12-21).
- Volná deska (`cabinet.createTop`) je kus sestavy jako stůl.
- **Veškerá práce s nábytkem v editoru** (pokyn uživatele 2026-12-21: „myslel jsem, že pracovní deska se bude
  také přidávat v editoru nábytku. Prostě chci veškerou práci s nábytkem mít v editoru.“): tvorba a úpravy
  nábytku včetně pracovní desky, jejích spojů a výřezů jsou v editoru sestavy; v projektu zůstává výběr,
  souhrn a tlačítko Upravit v editoru.

### 3.7 AI příkazy

| Příkaz / dotaz | Změna |
|---|---|
| `group.create` | výběr jen z nábytku odmítne s opravou `findings.fix = assembly.create {memberIds}` (myš i AI dojdou ke stejnému výsledku) |
| `assembly.create` | přijme i pracovní desky (doplní skříňky) a volné desky; více sestav ve výběru = sloučení (myší jen z editoru nábytku) |
| `group.toAssembly {groupId}` | nový: převod skupiny z nábytku na sestavu |
| `group.create` se sestavou | člen může být id sestavy (vnoření, etapa 2) |
| dotaz `selection.wholeKind` | nový: co by Seskupit vytvořilo (`assembly` / `group`) a proč – pro AI i okno s názvem |
| dotaz `assembly.list` | `joinAssemblyIds` / `joinCabinetIds`: co jde sloučit / přidat (stejné podlaží a skupina) |

Scénář `ai/scenario-*.test.ts`: kuchyň z příkazů → Seskupit → sestava → Upravit v editoru → převod staré skupiny.

### 3.8 Dopad na knihovnu A5b-1 (`moje-atypy`)

Žádná změna knihovny: ukládá se sestava. Nově jde uložit i poloostrov, který dřív byl skupina (po převodu).
Skupina do knihovny nejde (to je Archicad Module / Revit Group file – mimo rozsah). V dialogu Uložit do
knihovny zůstává druh „sestava“.

### 3.9 Formát dat

- **Etapa 1 bez změny formátu** (sestava, skupina i deska už data mají).
- **Etapa 2** (sestava jako člen skupiny): `Group.memberIds` může obsahovat id sestavy → `SCHEMA_VERSION` +1
  v jednom commitu, bez převodu (vývojová fáze).

## 4. Etapy

| Etapa | Obsah | Odhad | Přepínač |
|---|---|---|---|
| **S1** | Seskupit nad nábytkem → sestava; `group.create` odmítne čistý nábytek; `group.toAssembly` + tlačítko Převést na sestavu; info box sestavy: Upravit v editoru nahoře, seznam členů, „‹ Sestava“; poloostrov v ukázce = sestava; dotaz `selection.wholeKind`; scénář AI, nápověda, e2e | ~1 den | `sestava-seskupit` |
| **S2** | Sestava jako člen skupiny (vnoření, kopie propojené skupiny), Seskupit více sestav = sloučení | ~0,5 dne | náhled `nahledy/sestava-ve-skupine` (SCHEMA +1) |
| **S3** | Pracovní deska v editoru sestavy: přidat (vybrané skříňky / spodní řada), menu desky, značky spojů, smazat; v projektu jen souhrn a Upravit v editoru (pokyn 2026-12-21, kap. 3.6) | ~0,5 dne | `sestava-seskupit` |

Pořadí: S1 až po schválení `menu-skupiny` (bere z něj `MemberList` a „‹ zpět“) – jinak by se kód stejné součástky
psal dvakrát. `moje-atypy` na S1 nečeká.

## 5. Rozhodl Code

1. **Sestava nemá propojené kopie** (Revit Assembly, kuchyňské programy). Stejné sestavy drží knihovna
   (Aktualizovat z knihovny, A5b) – Archicad Hotlink.
2. **Seskupit volí druh podle obsahu výběru** (kuchyňské programy: uživatel nevolí). Nábytek = skříň, stůl,
   volná deska, pracovní deska, společný díl; spotřebič a předmět jdou se svou skříní, samostatně nejsou
   „nábytek“ pro toto pravidlo (zůstanou prvkem skupiny).
3. **Žádný automatický převod skupin při načtení** – jen příkazem, aby se nic nezměnilo bez vědomí uživatele.
4. **Karta Úprava skupiny nepatří sestavě** – editor sestavy je její režim úprav (Revit: Edit Assembly vs. Edit
   Group jsou dva režimy).
5. **Deska přes dvě sestavy se odmítne** s nabídkou sloučit sestavy nebo vložit spoj.
6. **Sestava může být ve skupině, skupina v sestavě ne** (Revit: assembly ve skupině ano).
7. ~~Seskupit dvě sestavy = sloučení do jedné~~ – zrušeno pokynem uživatele 2026-12-21: Seskupit se sestavou
   ve výběru dělá skupinu; sloučení (označení zůstane otevřené sestavě, členové se přečíslují) je v editoru
   nábytku.
8. Skupina ze smíšeného výběru, kde je volná skříňka, ji nechá jako prvek (bez nucené sestavy); hint v okně
   „Nábytek bez sestavy – pro editor sestavy ho nejdřív seskup zvlášť“.
9. **Pracovní deska mimo sestavu** (pokyn 2026-12-21, k potvrzení): jádro odmítne `worktop.create / update`
   nad skříněmi dvou sestav nebo sestavy a volných skříní („spoj je v editoru nábytku“). V projektu nad volnými
   skříněmi není tlačítko Pracovní deska, jen nápověda „Seskupit › Upravit v editoru › Pracovní desky“
   (varianta „odmítnout s nápovědou“, ne automatické seskupení – Seskupit má zůstat vědomý krok). Deska nad
   samými volnými skříněmi příkazem AI zatím projde: vynutit to v jádře mění ~35 souborů testů a ukázek
   (víc než 150 řádků), zůstává jako samostatný úkol.

## 6. Rozhodující otázka

**Má Ctrl+G nad samotným nábytkem vždy vytvořit sestavu (doporučuji – jedna cesta, jako kuchyňské programy),
nebo chcete v okně Seskupit volbu „Sestava / Skupina“ (Revit – možnost propojených kopií nábytku ve skupině)?**

**Rozhodnuto (uživatel, 21. 12. 2026):** Ctrl+G nad samotným nábytkem **vždy vytvoří sestavu**, v okně Seskupit
žádná volba Sestava / Skupina. Podnět uživatele z 21. 12.: v ukázce `menu-skupiny` se poloostrov neotevřel
v editoru nábytku (byl to skupina, ne sestava) – S1 z něj dělá sestavu (`?flags=sestava-seskupit`).
