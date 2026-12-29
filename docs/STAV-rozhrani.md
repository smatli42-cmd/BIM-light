# BIM-light – stav práce: rozhraní UI1–UI5 (archiv)

Přesunuto z `docs/STAV.md` (2026-11-26, rozdělení kvůli velikosti, základ 33; se souhlasem uživatele).
Tady jsou hotové kroky rozhraní UI1–UI5 (a úpravy vzhledu) a jejich rozhodnutí „Rozhodl Code“. Aktuální stav, otevřené body
a další krok jsou v `docs/STAV.md`.

## Hotovo (rozhraní)

### Revize rozhraní R8: uříznuté texty a zbylé drobnosti (2026-12-28, drobnosti schváleny „Zapnout drobnosti“ a zapnuty natrvalo 2026-12-28)

Hlídač `e2e/uriznute-texty.spec.ts` (1117, 1366, 1920 px). Platí hned: širší levá lišta („Dokumentovat“ celé), názvy
hladin Editoru 2D se zalomí, zkrácené popisky mají celý text v bublině, bubliny neopakují název.

| Nález | Dřív | Teď | Vzor |
|---|---|---|---|
| 04-4 | přepnutí sady a otevření podlaží je krok Zpět | Zpět vrátí poslední úpravu, sada zůstane | Archicad (nastavení pohledu není v historii) |
| K4-1 | Ctrl+Z v okně Pera, Kóty, Zobrazení a Podlaží vrací i starší úpravy výkresu | jen změny od otevření okna | Revit, Archicad |
| K5-5 | kóty a popisy v řezu nejdou skrýt | Skrýt v pohledu i Alt+H jako v půdorysu | Revit |
| ikona | Značka 2D má stejnou židli jako Předmět | strom | – |

- Rozhodl Code: přepnutí sady dál označí projekt jako neuložený, protože se ukládá s ním. V úpravě skupiny a v otevřeném
  okně krokem Zpět zůstává (Zrušit vrací stav při otevření).
- Rozhodl Code: ED2b-1 beze změny – `draft.create` bez pera dává pero 1, AI píše null (bod 30 v STAV-editor-2d).
- Rozhodl Code: PS-2 (povrchy myší), 29-2 (posun stěny a desky číslem kóty v řezu) a R1208-8 (panel výkresu obkladu)
  nejsou drobnosti, ale nové funkce na pokyn uživatele.

### Revize rozhraní R5: info box pohledu, výkresu a razítka (2026-12-18, schváleno a zapnuto natrvalo)

Maketa Schváleno, vlastnosti A. Kód `ui/infopanel/` (ViewInfo, SheetInfo, BlockInfo, ScheduleInfo, skupiny
v `parts.tsx`), `sheet/sheet-ui.ts` (stav výkresu a editoru razítka mimo okno), `hover-avoid.ts` +
`keep-inside.ts` (placeAway), `bottom/GridItems.tsx`, styl `styles/infopanel.css`; testy
`e2e/rozhrani-infobox.spec.ts`, `keep-inside.test.ts`, `infopanel/summaries.test.ts`; ukázka
`?ukazka=rozhrani-infobox`. Příkazy a testid beze změny; bez přepínače staré rozložení.
- Rozhodl Code: navíc proti maketě řádek Nastavení kót (zadání R5), pero a ořez rámu, Nečíslovat, skupina
  vybrané kresby a panel editoru razítka (maketa je nemá, funkce existují). Orientace listu štítky. Okno
  výkresu bez záhlaví (výkres se volí záložkou nebo v Obsahu); výška řezu s „mm“; editor razítka patří oknu.
- Rozhodl Code: výkaz – sloupce a filtr dál v okně výkazu (široká tabulka), info box ukáže souhrn.
- Rozhodl Code: mřížka (zapnutí, rozteč) z panelu nástroje do nabídky ▾ u F3 – patří k přichytávání.
- Rozhodl Code: lišta uloženého pohledu skrytá, návrat do pracovního okna je v hlavičce info boxu
  (s vybraným prvkem v uloženém pohledu chybí – vrátí se Esc). Karta prvku se zatím vyhýbá jen stěnám.
- Rozhodl Code: obsah info boxu vybraného prvku (kostra Tahle stěna / Celý typ z makety) přijde později podle
  předání návrhu; R5 nechává dosavadní vlastnosti prvku. „Kóty do“ jen v info boxu, ne ve spodní liště; info box
  pod přepínačem výchozí šířka podle makety (280 px při Střední), tažení dělítka beze změny.

### Revize rozhraní – etapy R2 + R4: horní lišta, záložky, záhlaví a řádek příkazů (2026-12-17, schváleno a zapnuto natrvalo 2026-12-17)

Varianta podle volby uživatele: lišta A (jedna horní lišta, záložky v jednom pruhu přes celé okno), příkazy B
(řádek s popisky). Kód `ui/layout/TopBar.tsx`, `TabStrip.tsx` (+ `tab-groups.ts`, `fit-tabs.ts`),
`CommandRow.tsx` (+ `command-row-defs.ts`), `ui/kit/Dropdown.tsx`, styl `styles/rozhrani-lista.css`; test
`e2e/rozhrani-lista.spec.ts`. Staré rozložení (AppBar, CommandBar, záhlaví okna, výběr pohledu a řezu) smazáno.

- Rozhodl Code: bez výběru šedne jen skupina úprav vybraného (Přesunout … Velikost); nástroje, které prvek
  vybírají klikem (Zarovnat, Do rohu, Prodloužit, Spojit, Rozdělit), zůstávají aktivní jako v Revitu; ve 3D
  šedne, co tam nejde (stejné pravidlo jako dosud).
- Rozhodl Code: záhlaví pohledu odpadá celé – výběr pohledu a řezu nahrazují záložky, styl řezu nahrazuje
  **Sada** v horní liště, měřítko a Nový pohled z okna jsou vpravo v pruhu záložek. „Plné praporky“, druhý
  přepínač stylu a „Okótovat…“ z rozhraní mizí, příkazy zůstávají v registru pro AI. Ostatní záhlaví
  (výkaz, výkres, editor skříně, pohled na stěny místnosti) a Editor 2D (R7) beze změny.
- Rozhodl Code: šířku dostává záložka, ne okno (připomínka uživatele 2026-12-17): společný strop pro
  všechny záložky, zkracují se nejdřív nejdelší názvy, nezužovanou záložku měří prohlížeč sám; jen když se
  nic nevejde ani na nejmenší šířku, dělí se lišta mezi okna podle potřeby; záložka se zúží nejvýš na 10,5 rem, otevřená se nezužuje, co se nevejde, je v seznamu „+N ▾“.
  „Pracovní okno“ je jen v bublině. Zavřít ostatní nechá v každém okně jen otevřenou záložku.
- Rozhodl Code: úpravy 2D kresby ve skupině Upravit (Otočit podle úsečky, Pole kruhové / mřížkou, Měřítko
  podle úsečky, Protáhnout) jsou aktivní i bez výběru – vybírají si samy až po spuštění, jako v AutoCADu.
- Rozhodl Code: Nábytek a lekce zůstávají v horní liště do R3 / R6; „O projektu“ a „Panel vpravo“
  z makety se vynechávají (zatím pro ně v programu není mechanismus).

### Revize rozhraní – etapa R1: stavebnice tlačítek, nabídek a okna (2026-12-17, náhled `nahledy/revize-r1`)

**R1 hotovo (schváleno 2026-12-17).** Uživatel náhled schválil, R1 je v `main`, větev `nahledy/revize-r1` je
smazaná. Díly [R1] v `prirucka-vzhledu.md` odpovídají kódu (`ui/kit/`, `kit.css`, `.seg` v `controls.css`).

- **Stavebnice** `apps/web/src/ui/kit/` (`Button`, `Menu`, `Dialog`) a `styles/kit.css`: tlačítko hlavní /
  běžné / nebezpečné / odkaz (ikonové = stávající `IconButton`), řádek nabídky ikona · text · zkratka · ›
  s oddělovači, okno ve velikosti sm / md / lg s hlavičkou, obsahem a patičkou. Převedeny nabídky Soubor,
  Nastavení, Nábytek, Zobrazení ⋯, nabídka vrstvy a okna Soubor (šablony, nový projekt, verze), Organizátor,
  Editor typů, výkres, razítko, vrstvy a kombinace, Měřítko, lekce. Příkazy a `data-testid` beze změny.
- Tmavý motiv: `var(--panel,#fff)` a `var(--panel-bg,#fff)` → `var(--surface)`. Výjimky hlídače 82 → 15.
- **Připomínky uživatele 2026-12-17 (ve stejném náhledu):** Nastavení zobrazení ve velkém okně, řádky
  pruhované (`--surface` / `--surface-2`, funguje i v tmavém motivu), první sloupec i hlavička zamrzlé, vybraná
  buňka se po kliku posune do viditelné části (`ui/display-settings/keep-visible.ts`). Segmentový přepínač
  `.seg` vypadá stejně i mimo `.panel` (editor skříně: sokl, dvířka) – jen CSS, rozložení editoru beze změny
  (R7). Razítko: popisek 60 % šířky panelu bez zalomení, Smazat razítko nebezpečné v patičce. Organizátor ve
  velkém okně, nápověda o tažení v jednom řádku hlavičky (celá v bublině). Test `e2e/revize-r1-pripominky`.
- **Druhé kolo připomínek 2026-12-17:** pravý panel editoru skříně má třídu `panel` (sekce šipka + text
  bez rámečku, pole pod popiskem jako v info boxu, tlačítka R1), šířka beze změny – přeuspořádání panelu
  přijde zvlášť. Panel výkresu: výběr razítka na vlastním řádku přes celou šířku, Upravit / Nové razítko pod
  ním; popisky okrajů v jednom řádku (společná třída `pi-props` s panelem razítka).
- Rozhodl Code: nabídka nápovědy `? ▾` zůstává do R2 (přesouvá se s horní lištou); šířka popisku pole
  `min(11rem, 42 %)`; zapnutý přepínač = světle modré pozadí `--accent-soft`; v Editoru typů na kartě Okna
  není patička Hotovo (okno má být stejně vysoké jako editor okna, Rozhodl Code 34); okno po otevření dostane
  fokus, aby Esc zavřel hned. Ve výjimkách zůstávají písma kreslená do SVG (schéma trámů, krov, editor okna),
  editor skříně a Editor 2D (R7) a „pilulka“ 999px v hledání.

### Revize rozhraní – schválení návrhu a etapa R0 (2026-12-17)

- **Schváleno uživatelem:** návrh `docs/navrh-revize-rozhrani.md` odpovědí „Po etapách“ – revize poběží jako
  etapy R0 → R1 → … R8, každá schvalovaná zvlášť. Koncepce (`docs/koncepce-rozhrani.md`) se nemění, upraví se
  až na pokyn uživatele.
- **Schválené body „Rozhodl Code“ (návrh kap. 8):** 1. sady jako jeden seznam „Sada ▾“ místo segmentů
  (rozhodnutí 11.3 platí, mění se jen podoba); 2. Nábytek z horní lišty do palety C a do F' Knihovna;
  3. výkres a razítko bez vlastní palety a pruhu vlastností v okně, vlastnosti v info boxu; 4. F' sloučit na
  6 sekcí s Knihovnou, Editor typů zůstává oknem; 5. paleta jeden sloupec se sbalováním skupin; 6. popisky
  v liště B volitelné v nastavení, výchozí jen ikony; 7. rozměry, písmo a zaoblení jen z proměnných
  v `theme.css`, hlídané testem. Body 5 a 6 nahradil výběr grafiky níže.
- **Schválená grafika od Fable (2026-12-17):** maketa https://claude.ai/artifact/C9sxwSED1dQn67StPdgmWq
  (záložka Schváleno), výběr uživatele: lišta A, nástroje B, příkazy B, vlastnosti A, pravý panel obě chování
  jako volba (výchozí „vyjíždí“), editory A, panel skříně A. Tím se mění bod 5: paleta podle varianty B, v nízkém
  okně se příbuzné nástroje slučují pod jednu ikonu. Mění se i bod 6: příkazy podle varianty B s popisky,
  volba „jen ikony“ odpadá. Etapy R2–R7 se programují podle předání od Fable a podle `docs/prirucka-vzhledu.md`.
- **R0 hotovo (beze změny vzhledu):** `apps/web/src/styles/theme.css` má výšky `--h-sm/--h/--h-lg`, ikony
  `--icon/--icon-lg`, mezery `--gap-1…4`, písmo `--fs-xs…--fs-xl`, stíny `--shadow-1/2` a barvy `--overlay`,
  `--preview-bg/-ink` (náhled kresby na bílém papíře), `--danger-strong`, `--temp-frame`, `--reveal…` aj.
  Vše v rem, takže volba „Aa“ (`--ui-scale`) mění i nové proměnné. Převedeno 93 pevných hodnot
  (náhradní hodnoty `var(--x, #…)` u definovaných proměnných, velikosti písma 11/12/13/15 px, pevné barvy).
- **Hlídač** `tools/css-tokeny.test.mjs` (běží v `npm run test`): mimo `theme.css` žádná pevná barva ani
  velikost písma, zaoblení jen `--r-*`, 0, 50 %; v `ui/` totéž ve `style={{…}}`. Zbylých 82 míst je
  v `tools/css-tokeny.json` (60 písmo mimo stupnici, 16 zaoblení v px, 6 barev) a smí jen ubývat.
- Rozhodl Code: hodnota, jejíž převod na token by změnil vzhled (písmo 1,15 rem, 0,85 em, zaoblení 4 px,
  tři různé stíny), zůstává ve výjimkách a sjednotí se v R1. `var(--panel, #fff)` a `var(--panel-bg, #fff)`
  odkazují na neexistující proměnnou, takže v tmavém motivu svítí bíle (Nastavení zobrazení, pohledy na
  stěny). Je to chyba pro R1, v R0 zůstává kvůli stejnému vzhledu. Barvy dat (paleta barev čar, barvy
  materiálů ve `style`) nejsou vzhled ovládání a hlídač je nepočítá.

### Oprava: malinké ikony v tlačítkách info boxu (hlášení uživatele 2026-12-01, podruhé)
- Příčina: obecné pravidlo `.panel button` dává tlačítkům vodorovný okraj 1,2 rem; v tlačítku 3,8 rem zbylo na
  ikonu jen ~1,2 rem šířky a SVG se zúžilo (kresba se zmenší podle užší strany) – ikona měla 15 px místo 29 px.
  Oprava v `styles/controls.css`: `.panel .icon-btn` bez okrajů, ikona se nesmrskne (`flex: none`).
  Dřívější test (`9245aec`) měřil jen výšku SVG, proto chybu nechytil.
- E2E `infobox-tlacitka.spec.ts`: u všech tlačítek s ikonou v info boxu Stěny, Desky, Střechy a Řezu je menší
  strana ikony 60–80 % tlačítka, při nejmenší i největší velikosti rozhraní.
- **Ikony potvrzeny uživatelem 2026-12-01** („Ikony jsou v pořádku.“).

### Nové ikony prvků podle volby uživatele (potvrzeno 2026-12-01)
- V `ui/icons/paths.ts`: Stěna (pás se šikmou šrafou), Okno (pohled zepředu, 4 pole, parapet), Otvor (dva
  šrafované kusy stěny), Střecha (dvojitá čára), Řez (šipky a tečky), Pohled (domek a šipka z boku), Výšková
  kóta (bez čárky nahoře), Trám (vazba, krokve přesahují), Vikýř (stříška se spádem dolů k čelu – poznámka
  uživatele), Místnost (tvar L s popisem). Galerie bez návrhu a výběru (jen platné ikony); pravidlo 6a.4 doplněno
  o šrafu čarami. Uložená volba `bim-light.icon-choice` v prohlížeči se už nečte (smaže ji Obnovit rozhraní).

### Oprava: souhrn Kopírovat volbu neobsahoval výběr z Návrhu k odsouhlasení (hlášení uživatele 2026-12-01)
- Příčina: souhrn vypisoval jen ikony, na které uživatel klikl, a text říkal „bez kliku platí N1“ – kdo byl
  s N1 spokojený, v souhrnu ho neviděl; poznámky prvního kola přitom zůstaly nahoře.
- Teď (`gallery/choice-summary.ts`): u **každé** navržené ikony platná volba (dnes / N1–N3 / vlastní, bez kliku
  „N1 – bez kliku“) a dole **tvary SVG** vybraných ikon; ostatní ikony jedním řádkem; poznámky k návrhu zvlášť
  (nové pole `draftNotes`); poznámky 1. kola pod nadpisem **„Starší poznámky (zapracováno)“**.
- Uložená volba: verze 2 s migrací z verze 1 – výběr, vlastní SVG i poznámky zůstanou. E2E: výběr obměny →
  v souhrnu, po načtení stránky výběr i poznámka zůstanou.
- Rozhodl Code: starší poznámky se v souhrnu nechávají (oddělené nadpisem), aby bylo dohledatelné, z čeho návrh
  vznikl; výběr A / B / C z 1. kola u navržené ikony platí jako N1 návrhu (N1 je právě vybraná varianta).

### Galerie ikon – Návrh k odsouhlasení podle volby uživatele (2026-12-01)
- Volba uživatele (Kopírovat volbu): Trám C, Vikýř A (zvětšit vikýř), Místnost C; Deska, Dveře, Kóta, Úhel,
  Popis skladby, Elektro zůstávají; podle poznámek nové Stěna, Okno, Otvor, Střecha, Řez, Pohled, Výšková kóta.
- `ui/icons/drafts.ts`: u 10 ikon návrh N1 a obměny N2, N3 (hustota šrafy, parapet / zasklení, velikost šipky…);
  galerie nahoře rámeček **Návrh k odsouhlasení**: dnes vs. N1–N3 ve 48 / paleta / 24 / 20 / 16 a tmavě, výběr
  klikem a poznámka, vpravo **celá paleta nástrojů dnes a s návrhem** (světle i tmavě). Ikony v programu
  (`paths.ts`) beze změny – přepnou se po souhlasu uživatele.
- Rozhodl Code: bez kliku platí N1; šrafa stěny a otvoru je kreslená čarami (výjimka z „bez výplní“ jen
  významem – znázorňuje materiál). Tečky Řezu N1 jsou v 16 px skoro neviditelné, proto obměna N2 čerchovaná.

### Galerie ikon – výběr podoby BIM ikon klikem, vlastní SVG, souhrn ke zkopírování (připomínka uživatele 2026-12-01)
- Rámeček **Vyber podobu ikon prvků** nahoře v `#ikony` (výrazně oddělený, návod): Deska, Trám, Vikýř,
  Místnost – dnes / A / B / C velké 48 px, v tlačítku palety a 16 px; klik vybere (zvýrazní), druhý zruší.
- **+ Přidat vlastní**: SVG textem nebo souborem .svg, náhled 16 / 24 / 48 světle i tmavě, upozornění podle
  pravidel stylu (`ui/icons/icon-check.ts` – viewBox 24, výplň, barva, okraj 2, transform, počet tahů);
  poznámka textem. U dalších 12 BIM ikon (stěna, okno, dveře, otvor, střecha, řez, pohled, kóty, popis
  skladby, elektro) jen dnes / vlastní.
- Souhrn „Moje volba ikon: …“ i s SVG a poznámkami, **Kopírovat volbu**. Testy `gallery/icon-choice.test.ts`,
  e2e `ikony.spec.ts`, nápověda Galerie ikon.

### Zalamování tlačítek v info boxu a větší ikony v tlačítkách (připomínky uživatele 2026-12-01)
- Řady tlačítek info boxu (`.ib-buttons`: metody stěny, desky, střechy, otvoru, řezu, vikýře, kresby,
  referenční čára) se při úzkém panelu **zalomí na další řádek**, nic se neořízne. E2E `infobox-tlacitka.spec.ts`
  (panel 200 = nejužší i 270 = výchozí, úzké okno 1000 px, metody stěny a desky, referenční čára).
- **Ikona vyplní tlačítko:** skupiny tlačítek nastaví velikost ikony proměnnou CSS `--icon-size` (`Icon.tsx`),
  kresba ikon beze změny.

### Připomínky uživatele k rozhraní, 2026-11-30 (scéna `?ukazka=ui-pripominky`, s `&3d` i 3D okno)
- **Aktivní ikona při najetí myší** (chyba): obecná pravidla `:hover` měla vyšší specifičnost než aktivní stav
  (`aria-pressed` / `.active`), takže zapnutá ikona po najetí zbledla. Hover pravidla teď aktivní tlačítka
  vynechávají, aktivní tlačítko jen jemně ztmavne (`styles/active-hover.css`). Přepínače Propojená / Samostatná
  (`.seg` s `aria-pressed`) mají nově stejné modré podbarvení jako ostatní přepínače.
- **Karta prvku pro všechny druhy:** okno a dveře (značka, typ, otvor š × v, parapet, rám, otevírání L / P),
  trám (role, průřez, délka osy, sklon, materiál), elektro prvek (typ, značka, výška, skupina), otvor v desce;
  u všech podlaží a **stav** (stávající / bourání / nový). Data z jádra (`elementInfo` +
  `selection/element-info-more.ts`, dotaz AI `element.info`, scénář `ai/scenario-hover-info.test.ts`); v půdorysu,
  řezu i 3D. Prodleva 0,5 s (dřív 0,8 s). Vypínač zůstává: spodní lišta a „i“ ve 3D.
- **Zobrazení v okně** (info box dole): malá tlačítka, která se zalomí do úzkého panelu; zkratky Alt+H / I / R
  jsou v bublině místo na tlačítku.
- **Záhlaví 3D okna** z 6 řádků (záložky, hlavička, 4 řádky lišty v úzkém okně) na 3 (v širokém na 2):
  tlačítka Zobrazit vše / výběr / Zavřít jsou v řádku záložek, samostatná hlavička zmizela, název „3D · Celý
  model“ je štítek v rohu modelu; pohled, fáze a podlaží jsou jedna nabídka „3D · fáze · podlaží ›“; volba
  roviny řezu je vidět jen při zapnutém Řezu; nástroje tečou v jedné zalamované řadě, užší tlačítka.

### Rozhraní: UI5 část 2 hotovo, 2026-11-26 (Změnit velikost a průvodní lekce podle Arditu)
- **Ctrl+K = Změnit velikost** (jako Resize v Archicadu; „hledání příkazů“ z plánu vypuštěno, v Arditu
  Ctrl+K není). Jádro: příkaz **`wall.scale`** (vybrané stěny, výchozí bod, poměr; tloušťky a výšky
  zůstávají; otvory drží poměrnou polohu středu, šířka jen se `scaleOpenings`), `scalePath` v geometrii,
  krok scénáře AI. Sandbox: okno Měřítko (%) + Změnit i rozměry oken, dveří a otvorů → Pokračovat →
  klik výchozího bodu (náhled kolem kurzoru); ikona v liště B za Polem.
- **Průvodní lekce** (ikona ? v horní liště): seznam lekcí s počtem kroků, budoucí zašedlé
  („připravujeme“). Krok = modrý rámeček kolem části okna + bublina (Zpět / Další / Ukončit).
  **Prostředí aplikace** (8 kroků) a **Výběr a úpravy** (4 kroky, cvičný projekt – místnost s oknem;
  po ukončení se vrátí původní projekt i s historií Zpět: `Editor.saveState / restoreState` v jádře).
- Testy: jádro a nástroje 680, prohlížeč 130 (nové `velikost.spec.ts`, `lekce.spec.ts`).

### Rozhraní: UI5 část 1 hotovo, 2026-11-26 (plovoucí prvky podle screenshotů z Arditu)
- **Paleta u uzlu** (`interaction/tools/select/pet.ts`, `ui/PetPalette.tsx`): klik (ne tažení) na koncový
  uzel vybrané stěny spustí posun uzlu a ukáže paletu – nahoře Posun uzlu (běží), Odpojit roh a
  Spojovat / Nespojovat (jen u napojeného konce), Smazat uzel; dole Přesunout, Kopírovat, Otočit,
  Zrcadlit, Pole. **Paleta u hrany** (klik na líc): Odsadit (běží), Přidat bod, Zakřivit + stejný dolní řádek.
- **Karta prvku** (`ui/HoverCard.tsx`): kurzor stojí 0,8 s nad stěnou / otvorem → souhrn (stěna: délka ·
  čistá plocha boku, tloušťka, výška, skladba, plocha boku / čistá, vrstva; otvor: šířka × výška,
  parapet, spodní hrana, stěna, vrstva). Pohyb kartu schová. **Vypínač ve spodní liště** (ikona karty).
  Data počítá jádro `selection/element-info.ts`; pro AI nový dotaz **`element.info`** (+ krok scénáře).
- **Tracker jako panel** (řádky popis – číslo, aktivní modře): při kreslení stěny Délka, Úhel, ΔX, ΔY;
  při posunu uzlu Délka, Vzdálenost, ΔX, ΔY. Karta, tracker i paleta se u okraje okna překlopí dovnitř.
- Testy: jádro a nástroje 672, prohlížeč 126 (nové `plovouci.spec.ts`).

### Rozhraní: pracovní plocha, 2026-11-26 (pokyn uživatele)
- **Panely bez mezer:** paleta, info box, okna a Obsah těsně vedle sebe, oddělené čarou; zaoblená
  zůstávají jen pole, tlačítka a plovoucí nabídky. Rámeček aktivního okna (při dvou oknech) je uvnitř.
- **Šířka info boxu a Obsahu tažením dělítka** (`ui/layout/Splitter.tsx`, `ui/panel-sizes.ts`):
  200–600 px, dvojklik vrátí výchozí (270 / 300 px); pamatuje se v prohlížeči (volba obrazovky, ne model).
- **Dvě okna vedle sebe – poměr tažením dělítka** (`ui/layout/WindowSplitter.tsx`): 15–85 %, dvojklik
  vrátí půlky, pamatuje se v prohlížeči.
- **Záhlaví úzkého okna se neořezává:** název pohledu se zkrátí (…); pod 260 px zmizí tlačítko Nový
  pohled a ikona, pod 160 px i název – měřítko zůstane vždy celé (dotaz na šířku kontejneru v CSS).
- **Podrobnost (hrubá / střední / jemná) odebrána ze spodní lišty**; v jádře a pro AI zůstává
  (`view.setDetail`, základ 5), nastavovat se bude jinde. Koncepce rozhraní, tabulka G, řádek 13 upraven.
- Testy: jádro 668, prohlížeč 120 (4 nové v `rozhrani.spec.ts`).

### Rozhraní: moderní vzhled, 2026-11-26 (připomínka uživatele podle vzoru)
- **Tři roviny barev** v obou motivech (`styles/theme.css`): podklad aplikace < panely (karty) a v nich
  barevně odlišená **pole k vyplnění** (`--field`, v tmavém tmavší, ve světlém bílá) a **tlačítka**
  (`--btn`, v tmavém světlejší, ve světlém bílá se stínem). Nadpisy sekcí tmavomodré (`--heading`).
- **Zaoblení** přes `--r-sm` / `--r` / `--r-lg` (6 / 9 / 14 px): panely, paleta a okna jsou karty s
  mezerou 6 px na podkladu; lišty A, B, G leží na podkladu bez čar. Rozbalovací pole mají vlastní šipku,
  zaměřené pole modrý prstenec, tenké posuvníky. Přepínače Studie / Projekt a Instance / Typ jsou
  segmentové „kapsle“ (`.seg`). Modrý rámeček aktivního okna jen při dvou oknech.
- `panels.css` (631 ř.) rozdělen na `panels.css`, `floating.css`, `infobox-content.css`, `find-bar.css`.
- Testy beze změny zelené: jádro 668, prohlížeč 116.

### Rozhraní: UI4 hotovo, 2026-11-26 (spodní lišta a okna, podle tabulky v koncepci, část 2 G)
- **Jádro:** příkazy `view.setLayerCombination` (kombinace vrstev okna, null = podle stylu) a
  `view.setLayerStates` (víc vrstev najednou, jeden krok Zpět); `drawView(…, { mergeMaterials })` –
  průchozí materiál jde vypnout (mezi stěnami stejného materiálu se pak kreslí dělicí čára).
- **Spodní lišta** (`ui/bottom/`): zoom s % (100 % = skutečná velikost v měřítku) a nabídka Vše / Výběr /
  Oknem / 100 %; **jedno / dvě okna vedle sebe**; **trasování** (Níž / Výš / podlaží, intenzita, nad /
  pod aktivním, prohodit odkaz); **pomocné prvky, přichytávání a krok** (vyp., 10–500 mm); **kombinace
  vrstev** a **rychlé volby** (přepnout zobrazené / skryté, skrýt vrstvy označených, skrýt ostatní, zpět
  změnu vrstev); **skutečná tloušťka / vlasové čáry**, **průchozí materiál**, **izolovat popisy** (model
  v polotónu, nevybíratelný), **Pera a barvy** (dialog tabulky per × měřítek); **grafické přepisy**,
  **podrobnost**, šrafy ×, řez, kóty do; **Odhalit** (skryté stěny purpurově čárkovaně, jdou vybrat).
- **Okna:** stav oken v sezení (`session/windows.ts`), každé okno má svůj pohled a výřez; neaktivní okno
  kreslí jen svůj pohled a klikem / kolečkem se stane aktivním (modrý rámeček). Volby okna
  (`session/screen.ts`) nejsou data modelu.
- **Oprava po vyzkoušení:** přepnutí sady (Studie / Projekt) měnilo jen aktivní okno; teď dostanou styl
  sady všechna okna, která ukazují pracovní okno podlaží (uložené pohledy se nemění).
- Testy: jádro 668, prohlížeč 116 (nové `lista.spec.ts`).

### Rozhraní: UI3 hotovo, 2026-11-25 (Obsah, uložené pohledy, sady, Najít a vybrat)
- **Jádro:** pohled má příznak `saved` – pracovní okno podlaží (false, jedno na podlaží, vzniká s
  podlažím v `storey.create`) a uložené pohledy (true). Příkazy `view.save` (Uložit pohled z okna, název
  „Půdorys 1.NP“, „… (2)“), `view.loadSettings`, `view.rename`, `view.delete` (pracovní okno smazat nejde);
  `view.create` má `saved`. Schéma 9 → 10 (`view/migrate-v9.ts`: první pohled podlaží = pracovní okno).
  Dotaz **`element.find`** (`selection/find.ts`): druh, podlaží, typ stěny, materiál, ID / název obsahuje,
  oblouková, rozsahy tloušťky, výšky a šířky otvoru. `project.info` vrací u pohledů `saved`. Krok scénáře AI.
- **Obsah vpravo** (`ui/content/`): záložky **Projekt** (podlaží → pracovní okno, nastavení podlaží) a
  **Pohledy** (uložené pohledy aktuální sady s měřítkem, + Uložit pohled, **Nastavení pohledu**: název,
  zdroj, styl, měřítko, řezná rovina, Fáze a Varianta „podle okna“ připravené, Načíst nastavení
  aktuálního okna, Smazat pohled); Výkresy a Export zašedlé (etapa 7).
- **Přepínač sad nahoře** (`session/sets.ts`): překreslí pracovní okno stylem sady a filtruje Pohledy;
  uložené pohledy jiných sad se nemění. Stav u uloženého pohledu ukáže „pohled: název · styl“.
- **Najít a vybrat** pod lupou (`ui/find/`): čipy typu prvku, kritéria, „Nalezeno N prvků“, + Vybrat /
  − Odebrat / Nahradit výběr / Vymazat; počítá stejný dotaz jádra jako AI.
- Testy: jádro 658, prohlížeč 110 (nové `obsah.spec.ts`; záložka Podlaží → Obsah `tab-contents`).

### Rozhraní: UI2 hotovo, 2026-11-25 (paleta a info box)
- **Info box po sekcích** (`ui/infobox/`): sbalitelné sekce s (i); přepínač **Instance / Typ** (Typ =
  editor skladby typu). Obsah podle situace: příkaz nad výběrem → jeho volby (kopie, pole); výběr →
  vlastnosti (stěny: typ, referenční čára, konstrukce, výška a úroveň, zobrazení; otvory; kóty); nástroj
  Stěna → „Výchozí nastavení nových prvků“ (typ, metoda, referenční čára, souhrn skladby); Výběr bez
  výběru → metoda výběru a mřížka.
- **Metoda Stěny** (jen u stěny): jedna stěna / řetěz / obdélník / oblouk třemi body; zkratky B a A
  přepnou metodu, v paletě zůstává jedno tlačítko Stěna (Oblouková stěna a Obdélník z palety zmizely).
- **Řetěz – plovoucí nabídka druhu úseku** po prvním kliku: úsečka / tečný oblouk (navazuje na předchozí
  úsek) / oblouk bodem (bod na oblouku, pak konec); M přepíná, Esc zruší rozkliknutý bod oblouku.
- **Rychlý výběr typu**: podržení, dvojklik nebo pravé tlačítko na nástroji Stěna otevře typy stěn.
- **Referenční čára jako ikony** (líc / osa / líc jádra) + přehození strany; **bubliny jen „název –
  zkratka“**.
- **Referenční čára vně / uprostřed / uvnitř** + převrácení (podle vzoru); v jádře nová hodnota
  `opp-face` (protilehlý líc), schéma 8 → 9 (`wall/migrate-v8.ts`, data beze změny). **Dvojitá šipka**
  u vybrané stěny (před referenčním lícem, kousek vedle středu) ji klikem převrátí.
- Rozdělení: stav řetězu a napojení úseku do `wall-chain.ts`. Testy: jádro 639, prohlížeč 106 (nové
  `rozhrani.spec.ts`; volby příkazů se v testech nastavují až při aktivním příkazu).

### Rozhraní: UI1 hotovo, 2026-11-25 (kostra podle `docs/koncepce-rozhrani.md`)
- **Rozložení A–G** (`apps/sandbox/src/ui/layout/`): A horní lišta (název, projekt, sady Studie / Projekt /
  Elektro = styl aktivního okna, Zpět / Znovu, Exportovat IFC, podklad výkresu, motiv), B lišta příkazů
  (hledání – zatím neaktivní, UI3; přesunout, kopírovat, otočit, zrcadlit, pole | zarovnat, do rohu,
  rozdělit), C paleta nástrojů (jen ikony s bublinou název – zkratka – popis z registru), D info box
  (název nástroje / výběru + dosavadní panel Vlastnosti), E okno pohledu (záložka s výběrem pohledu,
  nový pohled, měřítko, štítek „Půdorys · 1.NP (±0)“), F panel sekcí + F' svislá lišta (Podlaží, Vrstvy,
  Typy stěn, Materiály, Šrafy; křížek panel skryje), G spodní lišta (zoom, šrafy ×, rovina řezu, kóty do,
  nápověda, souřadnice).
- **Motivy** (`styles/theme.css`): barvy jen jako proměnné; světlý výchozí, tmavý přes `data-theme`.
  **Podklad výkresu** papír / tmavý (`render/paper.ts`): na tmavém se jen při zobrazení zesvětlí tmavé
  čáry a texty a ztlumí výplně; data a export beze změny. Volba se pamatuje v prohlížeči.
- **Ikony** (`ui/icons/`): vlastní sada ~50 SVG ikon (24 px, čára 1,5, barva z motivu), komponenta
  `Icon` a `IconButton`.
- Styly rozdělené na `theme.css`, `layout.css`, `controls.css`, `panels.css`; staré `Toolbar`,
  `SidePanel`, `ViewBar` nahrazeny (`ViewControls.tsx` drží ovládání pohledu).
- Testy: prohlížečové testy mají okno 1700 × 1000 (širší rozložení); testovací háček hledá plátno výkresu
  podle `data-testid` (v info boxu je i náhled skladby); nové testy rozložení a motivu. Jádro 639,
  prohlížeč 102, vše zelené.

## Rozhodl Code (k potvrzení, rozhraní)

Galerie ikon – výběr podoby ikon (připomínka uživatele 2026-12-01):
- **Volba je nastavení aplikace, ne projektu:** pamatuje se jen v prohlížeči (`bim-light.icon-choice`,
  `platform/stored.ts`, základ 35a). Ikony jsou stejné pro všechny projekty; do projektu by patřily, jen kdyby
  si každý projekt nesl vlastní vzhled rozhraní (Revit ani Archicad to nemají). Program se podle volby zatím
  nepřekresluje – volba se předá souhrnem do chatu a vybrané tvary se přenesou do sady (`paths.ts`).
- **Vlastní SVG se nevkládá jako HTML:** převezmou se jen čáry (path, circle, rect, line, polyline, polygon,
  ellipse) do tvarů sady a vykreslí je komponenta ikony; skripty, obrázky, text a styly se zahodí (bezpečnost
  i jednotný tah). Soubor .svg se čte výběrem souboru v prohlížeči (jen text), ne přes `Platform` – galerie
  je vývojová stránka a nic neukládá do souborů.
- Druhý klik na vybranou variantu volbu zruší (žádné tlačítko „zrušit“ navíc).

Velikost ikon v tlačítkách – připomínka uživatele 2026-12-01 (úprava koncepce rozhraní 6):
- **Skupiny tlačítek** (info box, paleta nástrojů C, paleta u uzlu): ikona **24** (2,4 rem), tlačítko info boxu
  38 × 36, paleta C 34 × 34, paleta u uzlu 34 × 32 – ikona zabere asi 2/3 až 3/4 tlačítka (Revit / Archicad
  mají v paletách ikonu přes celé tlačítko s okrajem 4–6 px). Tah zůstává 1,5.
- **Lišty** (A nahoře, B příkazy, G spodní, záhlaví oken): beze změny 20 v tlačítku 30 (také 2/3) – spodní lišta
  musí zůstat v jednom řádku (připomínka 2026-11-30); seznamy 16.
- Zalamování: tlačítko „Převrátit stranu“ u referenční čáry zůstává vpravo, při úzkém panelu spadne na další řádek.

Trasování – připomínka uživatele 2026-12-01 (scéna `?ukazka=trasovani`, nápověda Podlaží › Trasování) –
**potvrzeno uživatelem 2026-12-01** („trasování funguje“):
- **Vzhled odkazu:** celý odkaz jednou šedou (Archicad „odkaz v barvě“, Revit Underlay polotón), ne průsvitně.
  Čáry a texty šedou čáry, **výplně řezu i šrafy jako plná světlejší šedá bez vzoru** (vzor šrafy by v šedé
  jen rušil vlastní kresbu; Archicad v barvě odkazu kreslí i výplně jednou barvou). Kóty odkazu se nekreslí.
  Intenzita = odstín šedi (slabá #c8c8c8 / střední #a0a0a0 / silná #787878, výplně o stupeň světlejší) –
  tabulka `TRACE_LOOK` je nastavení obrazovky, jádro (`trace/look.ts`) jen přebarví kresbu.
- **Přichytávání k odkazu** (výchozí zapnuto, volba „Přichytávání › k prvkům odkazu“ v nabídce): kandidáti
  odkazu mají stejné druhy a pořadí jako vlastní prvky, ve stejném bodě má **přednost vlastní prvek**.
  Kandidát nenese id prvku – stěna nakreslená do bodu odkazu se **nenapojí** na stěnu jiného podlaží
  (napojení je vztah v rámci podlaží, základ 24). Bod se bere jen x, y (rovina aktivního podlaží).
  Průsečíky vlastních a odkazových prvků se nenabízejí (jen průsečíky uvnitř odkazu a uvnitř vlastních).
- **Trasování je volba obrazovky, ne pohledu** (jako Trasování v Archicadu, které se neukládá do pohledu):
  proto žádný příkaz do modelu. AI se ptá dotazem `trace.reference` (co je odkaz) a přichytí bod
  dotazem `plan.snapPoint` s `traceStoreyId`.
- **Zapamatování:** volby trasování (zapnuto, odkaz, intenzita, nad / pod, přichytávání) se ukládají přes
  `platform/stored.ts` (klíč `bim-light.trace`). Zapamatované konkrétní podlaží, které v otevřeném projektu
  není, se bere jako Níž (auto). Ostatní volby okna (přichytávání, krok…) se zatím nepamatují.
- **Shift+F2** (podle koncepce rozhraní) zapne / vypne trasování; klávesa je v tabulce kláves.

Připomínky 2026-11-30:
- **Karta prvku jen v nástroji Výběr** (jako Info Tag v Archicadu, který se při kreslení neukazuje): v nástroji
  kreslení by překážela trackeru; zmizí při pohybu o víc než 4 px, kliknutí i tažení.
- **Prodleva karty 0,5 s** (Archicad i Revit ukazují tooltip zhruba po půl sekundě).
- **Záhlaví 3D okna:** Ardit má nad 3D jen jednu lištu; méně používané volby (pohled, fáze, podlaží) jsou v jedné
  nabídce, jejich stav je vidět v popisku tlačítka. Do nabídky „…“ jsem nic dalšího neschoval – všechny nástroje
  zůstávají vidět jedním klikem; v úzkém okně se lišta zalomí na 2 řádky.
- **Otvor ve stěně s oknem** má kartu okna (okno je výplň otvoru); prázdný otvor a nika mají kartu otvoru.

- **Změnit velikost:** mění se jen půdorysné vzdálenosti; výšky stěn, výšky otvorů a parapety stojí
  (zaškrtnutí změní jen šířku otvoru). Volba „Změnit i velikost textu“ z Arditu vynechána – volné texty
  zatím nejsou a kóty mají text pevně na papíře (základ 29). Okno se otevře jen s vybranými stěnami.
- **Lekce:** jen pro hotové funkce; ostatní v seznamu zašedlé s poznámkou, kdy přibudou. Lekce se
  nespouští sama při prvním otevření (jen tlačítkem ?).
- **UI5 paleta u uzlu:** horní řádek jsem podle vzoru naplnil našimi příkazy uzlu (Posun uzlu, Odpojit
  roh, Spojovat / Nespojovat, Smazat uzel); dolní řádek = příkazy celé stěny. Kolečko zakřivení a
  nabídka na pravé tlačítko zatím zůstávají (koncepce je chce paletou nahradit – po vyzkoušení odebrat).
  Karta prvku po 0,8 s; při běžícím příkazu nebo otevřené paletě se neukazuje; volba se nepamatuje
  po obnovení stránky (stejně jako ostatní volby okna).
- **Vzhled:** rámeček aktivního okna se ukazuje jen při dvou oknech vedle sebe (u jednoho okna rušil);
  písmo Segoe UI Variable (Windows), jinak systémové – bez stahování webového písma.
Rozhraní UI2 (2026-11-25):
- **Uvnitř = líc u první vrstvy skladby** (výchozí „líc“ dosavadních stěn), **vně = líc u poslední vrstvy**.
  U knihovních typů je první vrstva vnitřní omítka, takže to odpovídá; u vlastních typů rozhoduje pořadí
  vrstev v editoru skladby.
- **Líc jádra** z info boxu zmizel (vzor ho nemá); zůstává v datech, pro AI a ve výběru v editoru typu.
- Dvojitá šipka je jen u jedné vybrané stěny; u více vybraných převrací tlačítko v info boxu.

### Revize rozhraní R7 A: společný rámeček editorů a panel skříně var. A (2026-12-17, zapnuto natrvalo 2026-12-17)

Kód `ui/kit/EditorHead.tsx` (`EditorHead`, `EditorFoot`), `ui/cabinet-panel/`, styly `editor-head.css`,
`cabinet-panel.css`, `cabinet-fields.css`, `cabinet-pics.css`; ukázka `?ukazka=panel-skrine`; testy
`ui/cabinet-panel/summary.test.ts`, `elevation.test.ts`, `e2e/rozhrani-editory.spec.ts`. Přepínač
`rozhrani-editory` po schválení uživatelem (2026-12-17) odstraněn, dosavadní editor skříně smazán.

- Rozhodl Code (zapnutí): skupina Vzhled čel drží výběr přihrádky jako Vnitřek a Čela (poloha úchytky
  a prosklení platí pro vybranou přihrádku); tažení po malém pohledu okna neprohodí (připomínka 2026-12-11 / 4);
  editor okna má ve společném rámu velikost editoru typů a přepínač ⇄ dole uprostřed (Rozhodl Code 34).

- Rozhodl Code: panel skříně je s R7 vlevo (23,4 rem, dělítkem až 60 rem), skupiny jako akordeon, otevřená vždy jedna; vybraný dílec
  ukáže dosavadní vlastnosti dílce s „‹ Zpět na skříň“.
- Rozhodl Code: čela, styl a úchytka platí pro vybranou přihrádku; výběr je společný s výkresem (`pickSpaces`).
  Krokovač „přihrádky vedle sebe“ jen u prostého dělení do sloupců, jinak dělení v kresbě.
- Rozhodl Code: tři řádky materiálů (korpus, čela, sokl a lišty) nastavují skupiny rolí dílců.
- **Podle schválené makety var. A (2026-12-17):** dlaždice s kresbou a názvem, obrázky z dílců jádra
  (`elevation.ts`), při otevřeném editoru skříně se Vlastnosti (info box) skryjí (`ui/layout/LeftPanel.tsx`).
  Odchylky od makety, které plynou z programu:
  - styl čela a úchytka patří přihrádce (maketa je měla pro celou skříň) – pod úchytkami je věta, pro kterou platí;
  - „Přihrádek vedle sebe“ je u různých přihrádek zamčené (R7-2), maketa počet měnila vždy;
  - „Upravit styl“ má navíc výplň, sklo a délku čepu, které program už uměl;
  - návrh změny od AI se potvrzuje v okně AI, ne přímo v panelu;
  - nejmenší písmo je 13 px (`--fs-xs`), maketa měla u vysvětlivek dlaždic 12 px;
  - šikmina se v obrázcích panelu nekreslí (je ve výkresu vedle);
  - Vlastnosti se vrátí, když se pracuje v druhém okně nebo ve 3D – tam patří vybranému prvku.
- **Celé okno editoru skříně podle makety okna (2026-12-17):** paleta `cabinet-editor/EditorPalette.tsx`
  (`palette-groups.ts`), velká kresba `EditorStage.tsx` (obrázek z dílců jádra pod průhledným plátnem, které drží
  klik, tahy a kóty – `stage-look.ts`, `local-viewport.ts`), malé pohledy `EditorThumb.tsx`, lišta `EditorBar.tsx`,
  styl `cabinet-window.css`; testy `palette-groups.test.ts`, `view-shapes.test.ts`, `e2e/rozhrani-okno-skrine.spec.ts`.
  Rozhodl Code – odchylky od makety:
  - příkazy *Vlastnosti* a *Měřit* v řádku nahoře jsou šedé (v maketě zapnuté): pracují jen ve výkrese, skříň
    měří nástroj *Kóta*;
  - rodina nástrojů v paletě se klikem jen otevře, skříň změní až volba (nástroje jsou okamžité úpravy); *Kóta* se
    zapne rovnou;
  - velké 3D zůstává skutečný otočný model s materiály a otevíráním dvířek, maketa tu měla ilustraci;
  - v půdorysu je navíc čára řezu k tažení; řez jde vybranou přihrádkou (2/5 šířky, mimo spáru dvířek),
    bez výběru první zleva; řez dotažený přesně do středu skříně se bere jako neposunutý;
  - políčka dekorů z dřívější lišty jsou v panelu vybraného dílce (celé skupiny dílců řeší *Materiály*);
  - řez a půdorys ukazují i čela, zásuvky a lišty dolištování, které skříň opravdu má;
  - *Další* má navíc *Ukázat ve 3D otevřenou* a *Seznam dílců* (seznam proto není trvale dole);
  - čela s výřezem nebo vlastním tvarem, profily, ohýbané desky a lamely kreslí dosavadní kresba jádra; šikminu
    a výřezy v zádech umí i nová kresba (`solid-shapes.ts`), obrázek 3D a obrázky v panelu šikminu nemají;
  - visící skříň nemá čáru podlahy; procenta v liště jsou k měřítku 1 : 20, ve 3D je místo nich „3D“;
  - v úzkém okně (dvě okna vedle sebe) se schovají malé pohledy a *Výkres atypu*, velká kresba zůstane;
  - jiná skupina než Vnitřek a Čela zruší výběr přihrádky, ať paleta nemění přihrádku, která není modrá.
- Rozhodl Code: Editor 2D a razítko mají záhlaví `EditorHead` nad kresbou; editor okna (velký dialog) a značka
  předmětu (střední) mají *Hotovo* v patičce `EditorFoot` – původní klávesy a fokus zůstaly; editor typů
  (patička s Hotovo) už vyhovoval.

### Revize rozhraní R3: paleta C ve skupinách (2026-12-18, za přepínačem `rozhrani-paleta`)

- Jedna komponenta `ui/palette/GroupPalette` v hlavním okně, na výkrese, v razítku, Editoru 2D i editoru skříně;
  sbalení zespodu podle výšky jako maketa. Nábytek z horní lišty do palety. Ukázka `?ukazka=paleta-c`.
- Rozhodl Code – odchylky od makety: Elektro v rodině Nábytek (v maketě chybí); Předmět a Kóta jsou tlačítka
  s nabídkou (Knihovna nábytku, kóty 2D – maketa je v plné výšce nenabízí); Knihovna nábytku jako seznam vedle
  palety do R6; Umístit pohled / výkaz otevře Organizér; Kóta na výkrese = zarovnaná 2D; Editor 2D a razítko
  mají skupinu Upravit do R7, razítko navíc Razítko (Pole, Logo).

### Kontrola editorů (2026-12-29, větev auto/kontrola-editoru)

- Rozhodl Code (k potvrzení): výběr více kusů ukáže u každého pole, kde se liší, „různé“ (číslo, výběr ze seznamu,
  zaškrtnutí i vzhled čáry) – jako stěny a nábytek; Enter v nedotčeném poli nic nezapíše, nová hodnota je sjednotí.
- Rozhodl Code (k potvrzení): typ schodiště v záložce Instance platí všem vybraným schodištím; lomy a stěna pro
  vetknutí patří dál jen prvnímu a panel to říká.
- Rozhodl Code (k potvrzení): pole panelu nástroje má meze z popisu parametru příkazu, který prvek vloží (sklon střechy
  1–85°, šířka ramene od 300 mm, zábradlí od 300 mm…); mimo meze zůstane původní hodnota a hláška řekne proč. Úrovně,
  které platí podle místa (základová spára, parapet, dno prostupu), posoudí až klik do výkresu.
- Rozhodl Code (k potvrzení): panel schodiště u *Předvolby tvaru* neukazuje čáru, zalomení ani zrcadlo a otočení tam,
  kde je tvar nemá – dřív šly nastavit a nic neudělaly.
- Rozhodl Code (k potvrzení): Enter v krátkém formuláři stiskne hlavní tlačítko (Revit, Archicad), ne u mazání; v okně
  s více mírami (krov, import DXF, Založit pod stěnami) Enter v poli zapíše míru a okno potvrdí jen mimo pole; formulář nezavře klik vedle okna. Esc a *Zrušit* zahodí jen krátký formulář bez ptaní, průvodce
  krovem se při Esc s rozdělanou změnou zeptá. Editor typů a okna nastavení zapisují hned, rozdělaná změna v nich není.
- Rozhodl Code (k potvrzení): háčky a věšáková lišta musí zůstat celé na své desce, jinak se míra odmítne. Spoj za
  koncem pracovní desky se neodmítne (platí STAV-nabytek E4e 5), jen se to řekne. Díl položený rukou se po své desce
  posouvá a otáčí volně, na jinou stranu jen když to dovolí šablona.
- Rozhodl Code (k potvrzení): knihovna skříní dál nese jen kus bez předmětů na něm, uložení je ale vyjmenuje.
