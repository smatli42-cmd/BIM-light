# BIM-light – návrh nápovědy (k rozhodnutí)

Stav: **schváleno uživatelem 2026-11-30** (všech pět doporučení z části 9); sepsal Claude Code 2026-11-30 na pokyn uživatele: „je na čase
vytvořit nápovědu, než toho bude hodně… líbila by se mi i interaktivní verze… funkce přibývají a program
nebudu používat jenom já“. Postup realizace: `docs/STAV-napoveda.md`. Navazuje na koncepci rozhraní
(`docs/koncepce-rozhrani.md`, část 1 bod 6 „Nápověda na místě“ a UI5 „průvodce prostředím“).

Rozhodnutí jsou v části 9, etapa N1 je v `docs/STAV-napoveda.md`.

## 0. Shrnutí v deseti řádcích

1. Nápověda = **stránky podle prvků a nástrojů** (Stěny, Desky, Střechy, Krov, Okna a dveře…), každá se
   stejnými oddíly: co to je, jak kreslit, metody, úpravy, vlastnosti, klávesy, typické postupy.
2. **Polovina každé stránky se generuje** z dat, která už program má (registr příkazů, popisy parametrů,
   zkratky, metody nástrojů, ukázkové scény); ručně se píše jen „co to je“ a „jak na to“.
3. **CI hlídá**, že každý nástroj a každá skupina příkazů má stránku – stejně jako dnes `ai/tools.test.ts`
   hlídá popis pro AI. Nová funkce bez odstavce nápovědy neprojde.
4. Texty jsou **markdown v repu** (`docs/napoveda/`), do aplikace se přibalí → funguje offline, jde je
   překládat, AI z nich odpovídá.
5. **Obrázky se kreslí z modelu** (stejná scéna z příkazů jako `?ukazka=`), takže nestárnou.
6. **Interaktivní ukázka „Ukaž mi to“**: otevře cvičný projekt a přehraje příkazy postupně s komentářem.
7. **Průvodce „Zkus si to“**: zvýrazní tlačítko, řekne „klikni sem“, **počká na příkaz** (např. `wall.create`)
   a pokračuje – rozšíření lekcí, které už v programu jsou (`apps/sandbox/src/lessons/`).
8. Interaktivně jen tam, kde to má smysl (asi 10 témat), ne u všeho.
9. **F1 / „?“** otevře stránku k aktivnímu nástroji nebo vybranému prvku; bublina ikony zůstává krátká
   (název + klávesa), delší popis až po chvilce v kartě s odkazem „Více…“.
10. Etapy N1–N5, první dvě malé (kostra + generované seznamy), interaktivita až potom.

## 1. Jak to dělají jiné programy

| Program | Co má | Co si vzít |
|---|---|---|
| **Revit** | F1 = kontextová nápověda k aktivnímu nástroji / dialogu (online). **Rozšířené bubliny**: krátká bublina, po chvilce se rozbalí s obrázkem nebo krátkou animací postupu. Domovská stránka s „Co je nového“. Hledání v nápovědě. | F1 podle kontextu; dvoustupňová bublina s animací; „Co je nového“. |
| **Archicad** | Referenční příručka po nástrojích (Stěna: nastavení, metody, úpravy) – vše stejně členěné. F1 nad dialogem otevře jeho stránku. Info box má ikonu „?“. Sady videí (Learn). | Pevná struktura stránky u každého nástroje; „?“ u části info boxu. |
| **Ardit Designer** | Průvodní lekce s modrým rámečkem kolem části okna a bublinou; krátké a vizuální. Bubliny ikon stručné. | Už převzato do lekcí (2026-11-26). Rozšířit o čekání na akci. |
| **Figma** | Interaktivní onboarding v souboru „Playground“: úkoly přímo na plátně, kontrola splnění. Panel „?“ s klávesovými zkratkami (Ctrl+Shift+?), zvýrazní ty, které už uživatel použil. | Cvičný projekt s úkoly; generovaný přehled kláves. |
| **Blender** | Bubliny ukazují i technický název operátoru (Python); F3 hledání operátorů; ruční příručka po oblastech, obrázky často zastaralé. | Hledání příkazů = Ctrl+K už máme; poučení: screenshoty stárnou → kreslit z modelu. |
| **VS Code / aplikace obecně** | „Walkthroughs“: seznam kroků se zaškrtnutím, krok se splní sám, když uživatel provede příkaz. | Průvodce čeká na událost z registru příkazů. |

Společné rysy, které stojí za převzetí: **(a)** stejně členěná stránka u každého nástroje, **(b)** F1 podle
kontextu, **(c)** krátká bublina + rozšířená bublina s náhledem, **(d)** hledání v nápovědě spojené s hledáním
příkazů, **(e)** „Co je nového“, **(f)** interaktivní úkoly, které se splní provedením akce.
Typická slabina všech: nápověda zaostává za verzí programu. Proto je u nás jádrem návrhu část 4.

## 2. Co už máme a na čem nápověda stojí

| Zdroj v kódu | Co obsahuje | K čemu v nápovědě |
|---|---|---|
| Registr příkazů `packages/core/src/commands/` (≈ 260 příkazů) | `name`, `label`, `description`, `group` (Stěna, Krov, Zobrazení…), `icon`, `shortcut`, `params` (JSON schéma s `description` u polí) | Seznam „Co se s prvkem dá dělat“, tabulka parametrů, klávesy. |
| Dotazy `packages/core/src/queries/` (≈ 70) | co AI (a nápověda) umí z modelu přečíst | Oddíl „Pro AI / pro pokročilé“. |
| Paleta a lišta příkazů `apps/sandbox/src/ui/layout/tool-defs.ts` | nástroje, ikony, odkaz na příkaz, klávesa | Rozcestník nástrojů, F1 u nástroje. |
| Klávesy `apps/sandbox/src/interaction/keyboard.ts` + `shortcut` v registru | zkratky (jen ≈ 30 je v registru, zbytek natvrdo v kódu) | Přehled kláves – **nejdřív je potřeba sjednotit do jedné tabulky** (viz 4.3). |
| Info box a okna nastavení prvku (generované z popisu parametrů, základ 15) | sekce a pole | Odkaz z pole / sekce na odstavec nápovědy („i“). |
| Ukázky `packages/core/src/samples/` (`?ukazka=<klíč>`, `Sample` = recept z příkazů) | ukázkový dům + ≈ 40 scén s popisem „co zkusit“ | Obrázky ke stránkám, „Ukaž mi to“, odkaz „otevřít ukázku“. |
| Lekce `apps/sandbox/src/lessons/` (Prostředí, Výběr a úpravy; cvičný projekt, návrat původního projektu) | kroky = CSS selektor + nadpis + text + příprava | Základ interaktivního průvodce (část 5). |
| `Editor.subscribe` v jádře | oznámení o změně modelu | Rozšířit na oznámení „proveden příkaz X s parametry“ (pro průvodce). |
| Scénáře AI `packages/core/src/ai/scenario*.test.ts` | ověřené postupy příkazy | Vzor „typického postupu“ a kontrola, že postup v nápovědě funguje. |

## 3. Struktura nápovědy

### 3.1 Rozcestník

```
Nápověda
├─ Začínáme           – prostředí, první dům za 10 minut, ovládání myší a klávesnicí, ukládání
├─ Prvky stavby       – Stěny · Desky · Střechy · Krov a trámy · Okna a dveře · Otvory · Místnosti
│                       a povrchy · Skupiny · (Schodiště, Vikýře – až budou)
├─ Anotace            – Kóty · Úhly · Výškové kóty · Popis skladby · (Texty, popisky)
├─ Pohledy            – Půdorys a podlaží · Řezy a pohledy · 3D okno · Výkazy a výpisy
├─ Úpravy             – Výběr a Najít · Přesun / kopie / otočit / zrcadlit / pole · Prodloužit /
│                       Oříznout · Spojit · Rozdělit · Zarovnat · Zpět
├─ Zobrazení a styly  – Sady Studie / Projekt / Elektro · Styly a pravidla grafiky · Vrstvy · Pera a
│                       tloušťky · Šrafy a materiály · Fáze (stávající / bourání / nový)
├─ Typy a knihovny    – Editor typů (skladby stěn, desek, střech) · Materiály · Šrafy · Profily
├─ Elektro            – značky, typy, legenda
├─ Projekt a soubory  – Nový / Otevřít / Uložit, verze v prohlížeči, obnova, export IFC, bezpečný start
├─ AI                 – co umí, jak zadávat, seznam příkazů a dotazů (generovaný)
├─ Přehledy           – všechny klávesy · všechny příkazy · slovníček pojmů (generované / ruční)
└─ Co je nového       – z `docs/STAV.md` „Hotovo“ (zkrácené, s odkazem na ukázku)
```

### 3.2 Stránka prvku – pevná osnova (vzor Archicad)

Každá stránka prvku nebo nástroje má stejné oddíly; ručně psané jsou označené ✍, generované ⚙:

1. **Co to je** ✍ – dvě tři věty, vztah k IFC (např. „Stěna = IfcWall“) a k dalším prvkům.
2. **Obrázek** ⚙ – vykreslený z ukázkové scény (půdorys / řez / 3D), viz 6.3.
3. **Jak kreslit** ✍ – nástroj, klávesa ⚙, krok za krokem (klik – klik – Enter), tracker (čísla z klávesnice).
4. **Metody** ✍+⚙ – ikony metod nástroje (u stěny jedna / řetěz / obdélník / oblouk / z čáry) s jednou větou.
5. **Úpravy** ✍+⚙ – co jde s hotovým prvkem: úchopy, paleta u uzlu a hrany, lišta příkazů; seznam
   příkazů skupiny z registru ⚙ (název, klávesa, popis).
6. **Vlastnosti** ⚙ – tabulka polí info boxu / okna nastavení (název, jednotka, rozsah, popis z `params`),
   přepínač Instance / Typ ✍.
7. **Klávesy** ⚙ – zkratky platné v nástroji a nad vybraným prvkem.
8. **Typické postupy** ✍ – 2–5 receptů („obvod domu z obdélníku“, „příčka napojená na obvodovou stěnu“,
   „změna skladby u všech stěn typu“). Každý postup má vedle sebe **„Ukaž mi to“** (část 5).
9. **Zobrazení** ✍ – jak prvek vypadá v podrobnostech hrubá / střední / jemná, v řezu, ve fázích.
10. **Časté potíže** ✍ – „proč se stěny nenapojily“, „proč je pole zašedlé“ (z hlášek a připomínek uživatelů).
11. **Pro AI a pokročilé** ⚙ – technické názvy příkazů a dotazů s parametry (sbalené).
12. **Související** ✍ – odkazy (Stěny → Typy stěn, Napojení, Okna).

### 3.3 Obsah hlavních stránek (výtah, co se na ně nejdřív napíše)

| Stránka | Kreslení / metody | Úpravy | Typické postupy |
|---|---|---|---|
| **Stěny** | W; jedna, řetěz (úsečka / tečný oblouk / oblouk bodem), obdélník, oblouk, z čáry; referenční čára vně / osa / uvnitř, převrácení | úchopy konců a líce, odsazení, přidání bodu, zakřivit, rozdělit, napojení (Pokos / Na tupo / Průběžně), Prodloužit / Oříznout, vršek ke střeše / podlaží | obvod domu, příčky, změna typu, bourání části stěny |
| **Desky** | deska obrysem, podle místnosti, podle stěn; vazba a zámek | úchopy obrysu, otvor v desce, typ desky | strop nad podlažím, podlaha podle místností |
| **Střechy** | H; vícerovinná, podle obrysu budovy, tažení hrany, polovalba | sklony hran, domovské podlaží, stěny pod střechou (štít, nadezdívka) | sedlová, valbová, střecha nad L-půdorysem |
| **Krov a trámy** | generátor krovu (okno průvodce), ruční trám v řezu i půdorysu, role (krokev, vaznice, sloupek, pásek, kleština…) | spoje, pole kopií, pásky a kleštiny parametricky, kóty posouvají trámy | stojatá stolice, zaměření stávajícího krovu |
| **Okna a dveře** | Shift+O / Shift+D; šablony O1/D1, osazení, parapet | info box Instance / Typ, editor okna (dělení, 3D náhled), kování, převrácení otevírání | okno v obvodové stěně, francouzské okno, výpis oken |
| **Místnosti a povrchy** | místnost klikem do obrysu | razítko, povrchy stěn po zónách, spárořez | obklad koupelny, plochy místností |
| **Kóty** | D; řetězová, celková, výškové kóty, úhel; skupiny anotací | číslo kóty posune prvek, zámek kóty | okótování půdorysu, kóta v řezu |
| **Řezy a pohledy** | nástroj Řez, automatické pohledy | úchopy v řezu (výška stěny, parapet), styl řezu | řez schodištěm / střechou |
| **3D okno** | F4 / Ctrl+F4, orbit | skrýt / izolovat (Alt+H / Alt+I / Alt+R), výběr, Del a Ctrl+Z | kontrola střechy a krovu |
| **Styly a zobrazení** | sady, kombinace vrstev, přepisy, pera × měřítko | pravidla grafiky (podmínka + efekt) | výkres pro DSP, elektro podklad šedě |
| **Projekt a soubory** | Soubor › Nový / Otevřít / Uložit (Ctrl+S) | verze v prohlížeči, obnova po pádu, `?bezpecne` | přenos na jiný počítač, záloha |

## 4. Jak ji udržet aktuální, když funkce přibývají

Princip: **co program ví sám o sobě, se nepíše ručně**. Ručně se píše jen to, co se z kódu vyčíst nedá
(smysl, postup, rada). A to ruční **hlídá CI**, aby nechybělo.

### 4.1 Generuje se (⚙)

| Co | Odkud | Kde se ukáže |
|---|---|---|
| Seznam příkazů po skupinách (název, popis, klávesa, ikona) | registr (`label`, `description`, `group`, `shortcut`, `icon`) | oddíl Úpravy, přehled „Všechny příkazy“ |
| Tabulka vlastností prvku | `params` – JSON schéma s `description`, `enum`, `minimum`… | oddíl Vlastnosti |
| Klávesové zkratky | jedna tabulka kláves (4.3) | oddíl Klávesy, přehled kláves, bubliny |
| Nástroje a jejich metody | `tool-defs.ts` + popis metod nástroje (nové pole) | rozcestník, oddíl Metody |
| Seznam dotazů pro AI | `listQueries()` | oddíl Pro AI |
| Obrázky | ukázkové scény → kresba / 3D z jádra (6.3) | oddíl Obrázek |
| Odkazy na ukázky | `SCENES` (klíč, název, popis „co zkusit“) – nové pole `help: 'steny'` | „Otevřít ukázku“ u stránky |
| Co je nového | `docs/STAV.md` „Hotovo“ – nadpisy s datem a klíčem scény | stránka Co je nového |

Generátor = malý skript v `tools/` (běží v buildu), který z registru vyrobí JSON „help-data“; stránka
v aplikaci ho spojí s ručním markdownem. Nic generovaného se necommituje ručně psané → nemůže zastarat.

### 4.2 Píše se ručně (✍)

Markdown po stránkách `docs/napoveda/<oddíl>/<stránka>.md`, v hlavičce přiřazení:

```md
---
id: steny
nazev: Stěny
nastroje: [wall, rect, arc, pickline]       # F1 z těchto nástrojů vede sem
skupiny: [Stěna, Typ stěny]                  # příkazy z registru → oddíl Úpravy (generovaný)
prvky: [IfcWall]                             # F1 nad vybraným prvkem vede sem
ukazky: [napojeni-sten, prodlouzit-oriznout] # scény → obrázek a „Otevřít ukázku“
pruvodce: steny-zaklad                       # interaktivní průvodce (nepovinné)
---
## Co to je
…
<!-- generuje: prikazy -->      ← sem se vloží tabulka příkazů skupiny
```

Ruční text odkazuje na příkazy **jménem** (`wall.create`), ne opsaným popisem → když se popis změní,
změní se i v nápovědě.

### 4.3 Kontroly v CI (testy, jako `ai/tools.test.ts`)

Název testu podle pravidla projektu, např. „návrh-nápovědy 4.3: …“:

1. **Každý nástroj palety a lišty příkazů** (`PALETTE`, `EDITS`) je v hlavičce `nastroje` některé stránky.
2. **Každá skupina příkazů** (`group` v registru) patří některé stránce (`skupiny`). Nová skupina = nová
   stránka nebo zařazení.
3. **Každá třída prvku** v modelu (IfcWall, IfcSlab, IfcRoof, IfcBeam, IfcWindow…) má stránku (`prvky`).
4. **Odkazy platí**: jméno příkazu v textu existuje v registru, klíč ukázky v `SCENES`, odkaz na jinou
   stránku existuje, `pruvodce` existuje.
5. **Klávesy bez kolize**: jedna tabulka, žádná zkratka dvakrát ve stejném kontextu (vedlejší užitek).
6. **Průvodci projdou**: každý interaktivní průvodce se v testu přehraje (kroky = příkazy) bez chyby –
   jako dnes scény v `samples.test.ts`. Když se příkaz přejmenuje, test selže dřív, než to zjistí uživatel.
7. **Velikost**: stránka do ~40 KB (základ 33), kontrola stejným `check:size`.

Kontroly 1–3 jsou „pojistka proti zapomenutí“: funkce bez nápovědy CI nepustí, stejně jako dnes příkaz bez
popisu pro AI.

### 4.4 Pravidlo do `CLAUDE.md` (návrh textu, po schválení)

> **Nápověda (návrh-nápovědy):** ke každé nové funkci odstavec nápovědy v `docs/napoveda/` (co to je, jak
> na to, typický postup) a zařazení nástroje / skupiny příkazů do hlavičky stránky; generované části
> (příkazy, vlastnosti, klávesy) se nepíšou. U nové funkce s ukázkou doplň `help:` ve scéně. Hlídá
> `tools/help.test.mjs`.

Ke stávajícímu kroku „příkaz + dotaz + scénář“ tak přibude čtvrtá věc: **odstavec nápovědy**.

### 4.5 Kdo co píše

- Claude Code píše první verzi odstavce s každou funkcí (je to součást kroku, jako test a scéna).
- Uživatel (architekt) projde stránky prvků jednou za čas a opraví odbornou češtinu a postupy z praxe;
  oprava je jen úprava markdownu.
- Připomínky uživatelů „nevěděl jsem, jak…“ → oddíl Časté potíže.

## 5. Interaktivní verze

Dvě úrovně, obě postavené na tom, co už je (ukázky z příkazů + lekce s modrým rámečkem):

### 5.1 „Ukaž mi to“ (přehrávání)

- U typického postupu tlačítko **▶ Ukaž mi to**. Otevře **cvičný projekt** (jako dnes lekce s
  `practice: true` – po skončení se vrátí původní projekt i s historií Zpět) a **přehraje recept** krok po
  kroku: každý příkaz se provede s pauzou ~0,6 s, nad výkresem bublina „Teď se kreslí řetěz stěn…“,
  zvýrazní se nástroj v paletě, který by to udělal myší.
- Ovládání přehrávání: ⏸ / ▶, krok zpět / vpřed (= Zpět / Znovu v editoru), rychlost, „Zkusím sám“
  (přepne na 5.2 od aktuálního kroku).
- Recept = stejný tvar jako `Sample.build` (seznam `run('wall.chain', …)`), jen každý krok má navíc
  `text` a `ukaz` (který prvek rozhraní zvýraznit). Recept se tedy **testuje v CI** jako scény.
- Animace kreslení (stěna „roste“ od bodu k bodu) je až druhý krok; nejdřív stačí příkaz po příkazu.

### 5.2 „Zkus si to“ (průvodce s čekáním na akci)

Rozšíření `LessonStep` o čekání:

```ts
interface GuideStep {
  target: string;                 // co zvýraznit (data-testid), jako dnes
  title: string; text: string;    // bublina
  setup?: (s) => void;            // příprava (vybrat stěnu…), jako dnes
  waitFor?: {                     // NOVÉ: krok se splní sám
    command?: string | string[];  //   proveden příkaz z registru, např. 'wall.chain'
    check?: (model, params) => boolean;  // volitelně: „aspoň 4 stěny“, „uzavřený obrys“
    tool?: string;                //   nebo zapnut nástroj (klik na ikonu)
    selection?: string;           //   nebo vybrán prvek dané třídy
  };
  hint?: string;                  // když uživatel tápe (> 20 s nebo špatný příkaz): „Klikni na ikonu Stěna vlevo“
  showMe?: Recipe;                // „Ukaž mi tenhle krok“ – provede ho za uživatele
}
```

- Jádro dostane **oznámení o provedeném příkazu** (`editor.onCommand(name, params, result)`), rozšíření
  dnešního `Editor.subscribe`. Průvodce poslouchá, nic do modelu nezapisuje sám (základ 6 platí).
- Protože všechno jde přes příkazy, je jedno, jestli uživatel stěnu nakreslí myší, napíše Ctrl+K, nebo ji
  udělá AI – krok se splní stejně.
- Průvodce je panel vpravo dole: seznam kroků se zaškrtnutím (vzor VS Code / Figma), aktuální krok
  rozbalený, tlačítka „Ukaž mi“, „Přeskočit“, „Ukončit“. Modrý rámeček a bublina jako dnešní `LessonGuide`.
- Výběr z nápovědy: na stránce Stěny je dole oddíl **„Vyzkoušej si“** se dvěma až čtyřmi úkoly
  (Nakresli obvod · Přidej příčku · Změň typ · Ořízni přesah). To je to „vyberu si stěny a ukáže se, co se
  s nimi dá dělat“.

### 5.3 Kde interaktivita má smysl (a kde ne)

| Téma | Ukaž mi to | Zkus si to | Proč |
|---|---|---|---|
| Prostředí aplikace | – | ✔ (už je lekce) | orientace v okně |
| Stěny – obvod, příčky, napojení | ✔ | ✔ | první věc, kterou každý dělá |
| Desky podle stěn / místností | ✔ | ✔ | vazba není vidět, je potřeba ji ukázat |
| Střecha nad obrysem, sklony | ✔ | ✔ | prostorová představa |
| Generátor krovu | ✔ | – | okno průvodce už vede samo; stačí přehrát |
| Okna a dveře + editor okna | ✔ | ✔ | hodně voleb, krátký postup |
| Kóty a posun prvku číslem kóty | ✔ | ✔ | neobvyklé chování (kóta hýbe prvkem) |
| Řez a úchopy v řezu | ✔ | ✔ | práce ve dvou oknech |
| Přesun / kopie s pomocnou čarou, pole | ✔ | ✔ | klávesnice + tracker |
| Skupiny (propojené / samostatné) | ✔ | – | stačí vidět |
| Styly, přepisy, pera | – | – | lépe statická stránka s obrázky před / po |
| Ukládání, verze, IFC | – | – | krátký text stačí |
| Elektro značky | ✔ | – | jednoduché |

Zhruba **10 témat** s průvodcem; ostatní jen text + obrázek + odkaz na ukázku.

## 6. Kontextová nápověda, formát a umístění

### 6.1 F1 a „?“

- **F1** (a ikona „?“ v hlavičce info boxu) otevře stránku podle kontextu, v pořadí:
  1. otevřené okno nastavení prvku nebo dialog → jeho stránka (oddíl podle záložky),
  2. aktivní nástroj ≠ Výběr → stránka s tímto nástrojem v `nastroje`, oddíl Jak kreslit / Metody,
  3. vybraný prvek → stránka s jeho třídou v `prvky`, oddíl Úpravy,
  4. jinak rozcestník.
- **(i) u sekce info boxu** (už v koncepci) otevře oddíl Vlastnosti na místě dané sekce.
- Nápověda se otevře jako **panel v pravé liště (sekce F')**, ne nové okno → výkres zůstane vidět a jde
  hned zkoušet. Tlačítko „Otevřít v okně“ pro čtení na druhém monitoru.

### 6.2 Bubliny

- Zůstává rozhodnutí uživatele (2026-11-25): bublina = **jen název – zkratka**.
- Nově **rozšířená bublina** po ~1,5 s podržení (vzor Revit): jedna věta z `description` + malý obrázek
  ze scény + „F1 – více“. Vypnutelná v nastavení. (Otázka 3.)

### 6.3 Formát, umístění, obrázky

- **Zdroj**: markdown v repu `docs/napoveda/` (jeden soubor na stránku, do ~40 KB). Je to čitelné i na
  GitHubu, verzuje se s kódem, změna nápovědy je ve stejném commitu jako funkce.
- **V aplikaci**: build přibalí markdown + vygenerovaný JSON (příkazy, klávesy, vlastnosti) → stránka se
  ukáže **offline**, bez serveru. Hledání = jednoduchý index v prohlížeči (názvy, nadpisy, texty, jména
  příkazů); **Ctrl+K hledá příkazy i nápovědu** v jednom seznamu.
- **Jazyky**: texty jsou česky; struktura připravená na `docs/napoveda/en/…` se stejnými `id`. Generované
  části přebírají jazyk z registru (až budou texty rozhraní přeložené – koncepce, zásada 7).
- **Obrázky kreslené z modelu**: stránka uvede `obrazek: { ukazka: 'napojeni-sten', pohled: 'pudorys',
  vyrez: [...], podrobnost: 'stredni' }`; při buildu (nebo až při zobrazení) se scéna postaví příkazy a
  vykreslí stejným jádrem jako výkres (seznam primitiv → SVG). Když se změní kresba stěn, obrázky se
  změní samy. Screenshoty rozhraní (lišty, info box) se nedělají – místo nich se v aplikaci zvýrazní
  skutečný prvek rámečkem („ukaž, kde to je“).
- **Odkaz zvenku**: `…/BIM-light/?napoveda=steny` (jako `?ukazka=`), jde poslat kolegovi.

### 6.4 Provázání s AI

- AI dostane nápovědu jako znalost: dotaz `help.search(text)` a `help.get(id)` v registru dotazů
  (jen čtení, základ 15) → odpovídá z nápovědy a cituje stránku („viz Stěny → Napojení“).
- Opačně: v nápovědě u postupu tlačítko „Udělej to za mě (AI)“ až s etapou AI – AI provede stejný recept.
- Generovaný oddíl „Pro AI“ (jména příkazů a parametry) slouží i lidem, kteří chtějí program ovládat
  příkazy.

## 7. Etapy realizace

| Etapa | Obsah | Rozsah (odhad) | Hotovo = |
|---|---|---|---|
| **N1 – kostra a generované přehledy** | panel Nápověda v pravé liště, rozcestník, čtení markdownu, generátor JSON z registru; přehledy **Všechny příkazy** a **Všechny klávesy**; **sjednocení kláves do jedné tabulky** (dnes část v registru, část v `keyboard.ts` a `tool-defs.ts`); `?napoveda=` | 1 session (≈ 1 den) | přehledy z registru v aplikaci, test kolize kláves |
| **N2 – stránky prvků** | osnova 3.2, ručně Stěny, Desky, Střechy, Krov, Okna a dveře, Kóty, Řezy, 3D, Projekt a soubory, Začínáme; generované oddíly Úpravy / Vlastnosti / Klávesy; testy 4.3 (1–5); pravidlo do `CLAUDE.md` | 1–2 sessions | každý nástroj palety má stránku, CI hlídá |
| **N3 – obrázky z modelu a ukázky** | obrázek ze scény → SVG, odkaz „Otevřít ukázku“, pole `help` ve scénách; Co je nového ze `STAV.md` | 1 session | obrázky se mění s kresbou |
| **N4 – kontextová F1 a bubliny** | F1 / „?“ podle kontextu (6.1), (i) u sekcí, rozšířená bublina; Ctrl+K hledá i v nápovědě | 1 session | F1 z nástroje i výběru vede na správný oddíl (e2e) |
| **N5 – interaktivní průvodce** | `editor.onCommand`, `GuideStep.waitFor`, panel kroků, „Ukaž mi to“ (přehrávání receptu), první 3 průvodci (Stěny, Okna a dveře, Kóty); test „průvodce projde“ | 2 sessions | uživatel projde Stěny myší i přes Ctrl+K |
| **N6 – další průvodci a AI** | zbylých ~7 průvodců z 5.3, `help.search` / `help.get` pro AI, animace kreslení, angličtina | průběžně | – |

N1–N2 jdou dělat souběžně s ostatní prací (nové soubory, kód se dotkne jen `tool-defs.ts` a kláves).
N5 sahá do jádra (`Editor`) – spouštět, až neběží velký krok v `commands/`.

## 8. Rizika

- **Ruční text zastará**: zmírňuje generování + odkazy jménem + test průvodců; zbytek je disciplína
  (pravidlo v `CLAUDE.md`).
- **Moc textu, nikdo nečte**: stránky krátké, nahoře obrázek a „Ukaž mi to“, detaily sbalené.
- **Průvodce se rozbije změnou rozhraní** (jiné `data-testid`): test průvodců kontroluje i existenci
  zvýrazněných prvků (e2e).
- **Velikost aplikace**: markdown + JSON jsou desítky KB; obrázky se kreslí až při zobrazení.

## 9. Rozhodnuto 2026-11-30

Uživatel schválil všech pět doporučení („Ano, všech pět“):

1. **1a** – nápověda je panel v pravé liště (sekce F') vedle výkresu, s tlačítkem „Otevřít v okně“.
2. **2b** – v první vlně „Ukaž mi to“ i „Zkus si to“ (čekání na akci) u Stěn, Oken a dveří a Kót.
3. **Ano** – rozšířená bublina po podržení (věta + obrázek + F1), v nastavení vypínatelná; krátká bublina
   „název – zkratka“ se nemění.
4. **4a** – odborné texty píše Claude Code s každou funkcí, uživatel občas opraví; pravidlo do `CLAUDE.md`,
   hlídá CI.
5. **Začít hned N1**, N2 průběžně po prvcích.

### Původní otázky (s doporučením)

1. **Kde se nápověda ukazuje?** (a) panel v pravé liště vedle výkresu, (b) samostatné okno / záložka
   prohlížeče. — *Doporučuji (a)* s tlačítkem „Otevřít v okně“: jde číst a hned zkoušet.
2. **Jak velká interaktivita v první vlně?** (a) jen „Ukaž mi to“ (přehrání), (b) i „Zkus si to“ s čekáním
   na akci u 3 témat (Stěny, Okna a dveře, Kóty), (c) průvodci u všech ~10 témat hned. — *Doporučuji (b)*.
3. **Rozšířená bublina** po podržení (věta + obrázek + F1)? Dosud platí „jen název – zkratka“.
   — *Doporučuji ano, s možností vypnout*; krátká bublina se nemění.
4. **Kdo píše odborný text?** (a) Claude Code s každou funkcí, uživatel občas opraví, (b) uživatel píše
   a Claude jen generované části. — *Doporučuji (a)*; pravidlo do `CLAUDE.md` a kontrola v CI.
5. **Pořadí:** začít N1 + N2 hned (souběžně s krovem a okny), nebo až po etapě oken a dveří?
   — *Doporučuji hned N1* (sjednocení kláves pomůže i jinde) a N2 průběžně po prvcích.
