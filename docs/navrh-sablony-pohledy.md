# Návrh: šablony projektu, styly jako úplné sady a uložené pohledy (2026-12-08, schváleno uživatelem)

Zadání uživatele (2026-12-08):

1. „Pokud změním něco ve vykreslování, potřebuji, aby se to dalo uložit do aktuálního projektu, ale pokud to
   budu chtít používat vždy, tak v nějaké šabloně projektu.“
2. „Kombinace vrstev musí být spojena se Studií, Projektem a Elektro stejně jako nastavení zobrazení, ale musí
   se dát udělat i vlastní varianta mimo tyto tři. Ještě jsme totiž nedělali pohledy, kde se tohle všechno
   využije, protože můžu mít na pohledy úplně specifické požadavky, co a jak má být vidět, a to musí jít nastavit.“
3. „Udělej návrh šablon a toto do toho zakomponuj.“

**Schváleno uživatelem 2026-12-08** odpovědí na otázku části 10 („Ano, s označením“ = první možnost:
úpravy v uloženém pohledu se ukládají rovnou do pohledu s označením „upraveno oproti stylu“, zámek je volba).
Navazuje na `navrh-nastaveni-zobrazeni.md` (dál jen „návrh NZ“; položky kresby, významy čar, okno Nastavení
zobrazení, etapy NZ1–NZ8) a na `koncepce-rozhrani.md` část 4 (sady, pohledy, výkresy). Co se v nich mění,
shrnuje část 8.

## 0. Návrh v pěti větách

1. **Tři úrovně uložení:** pohled (jen tento pohled) → styl v projektu (všechny pohledy stylu) → **šablona
   projektu** (všechny budoucí projekty). Každá úprava jde jedním tlačítkem posunout o úroveň výš.
2. **Styl = úplná sada** všeho, co určuje vzhled: kombinace vrstev (i skupin anotací), kombinace přepisů,
   předloha podrobnosti, položky kresby, významy čar, kóty, písmo, měřítko. Studie / Projekt / Elektro jsou
   jen první tři styly; vlastní styl se založí, zduplikuje, přejmenuje a smaže s náhradou.
3. **Uložený pohled = místo + styl + vlastní úpravy nad stylem** (vrstvy, položky, přepisy, pravidla jen pro
   tento pohled, skryté prvky). Program u pohledu jasně ukáže, co je „upraveno oproti stylu“, umí to vrátit,
   uložit jako nový styl nebo přenést do stylu; pohled jde zamknout „přesně podle stylu“.
4. **Šablona projektu** je soubor projektu bez prvků (styly, vrstvy, pera, typy, materiály, šrafy, podlaží,
   uložené pohledy…). Nový projekt vzniká ze šablony; vlastní šablona se uloží ze současného projektu.
5. **Převzít nastavení** z jiného projektu nebo šablony jde po částech (s náhledem a jasným pravidlem pro
   stejná jména); model prvků se nemění. Projekt si pamatuje svou šablonu a umí ukázat, co se v ní od té doby
   změnilo.

## 1. Jak to dělá praxe (průzkum)

### 1.1 Archicad

- **Šablona `.tpl`** je běžný projekt uložený přes *Soubor › Uložit jako* s typem TPL. Nese nastavení
  projektu, výchozí nastavení nástrojů, atributy (hladiny, pera, typy čar, šrafy, skladby, materiály),
  strukturu Navigátoru (pohledová mapa, kniha výkresů) i umístěné prvky. *Soubor › Nový* nabídne šablonu;
  nový projekt je bez názvu a šablona zůstane nedotčená. Výchozí šablona leží ve složce Defaults a je
  v seznamu první. [Graphisoft – Template Files](https://help.graphisoft.com/AC/28/INT/_AC28_Help/020_Configuration/020_Configuration-28.htm),
  [Komunita – Template Files](https://community.graphisoft.com/t5/Project-data-BIM/Template-Files/ta-p/303446)
- **Správce atributů** přenáší atributy mezi soubory: dva seznamy vedle sebe, import nejdřív do dočasného
  seznamu, pak výběr, co přidat a co přepsat (podle jména nebo indexu). **Strukturu Navigátoru nepřenáší** –
  pohledová mapa a kniha výkresů se v novém souboru staví ručně. [Graphisoft – Attribute Manager](https://help.graphisoft.com/AC/28/INT/_AC28_Help/026_AttributeManager/026_AttributeManager-1.htm)
- **Pohledová mapa** ukládá pohled = místo (podlaží, řez…) + kombinace hladin, konstrukční zobrazení, sada
  per, volby zobrazení modelu, kombinace grafických přepisů, filtr rekonstrukce, rovina řezu, měřítko,
  přiblížení. Otevření pohledu z pohledové mapy zapne všechna jeho nastavení; otevření místa z mapy projektu
  použije nastavení, které je zrovna zapnuté. Uložené nastavení se nemění, dokud ho uživatel výslovně nezmění.
  [Graphisoft – Navigator View Map](https://helpcenter.graphisoft.com/guides/archicad-21/archicad-21-reference-guide/interaction/navigation/pop-up-navigator/navigator-view-map)
- **Slabiny, na které si uživatelé stěžují:** pohled odkazuje na pojmenovanou kombinaci hladin; když se
  hladiny v okně změní, kombinace se přepne na „Vlastní“ a není jasné, co se liší. Nastavení jednoho pohledu
  nejde zkopírovat na jiný jinak než přes dialog. [Komunita – Layer Settings saved with View change to Custom](https://community.graphisoft.com/t5/Documentation/Layer-Settings-saved-with-View-change-to-Custom/m-p/392873),
  [Komunita – Coping settings from one view to another](https://community.graphisoft.com/t5/Modeling/Coping-settings-from-one-view-to-another/td-p/235023)

### 1.2 Revit

- **Šablona projektu `.rte`**: nový projekt se zakládá ze šablony; firma má vlastní (typy, styly objektů,
  tloušťky čar, materiály, šablony pohledů, filtry, listy). Šablona je jen výchozí bod, s projektem pak
  není spojená. [Autodesk – Transfer Project Standards](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-2A49FE80-1B07-4C95-A0FE-42CE2001F3C2.htm)
- **Transfer Project Standards:** v cílovém projektu se vybere zdrojový otevřený projekt a druhy standardů
  (typy, tloušťky čar, materiály, šablony pohledů, styly objektů…). Co vybraná položka odkazuje, přenese se
  s ní. Při shodě jmen **Overwrite** (přepsat) nebo **New Only** (jen nové). Šablonu se dá „aktualizovat“ jen
  tak, že se projekt ze šablony otevře a standardy se přenesou ručně; známá chyba: přepsané šablony pohledů
  ztratí filtry. [Autodesk – co zvážit při přenosu](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-CC21A1E8-4B33-4109-B382-59A667B87469.htm),
  [Autodesk – přenos nepřepíše šablony pohledů](https://autodesk.com/support/technical/article/caas/sfdcarticles/sfdcarticles/Transfer-Project-Standards-are-not-overwriting-the-view-templates-in-Revit.html)
- **View Templates (šablony pohledů):** pojmenovaná sada vlastností pohledu (Visibility/Graphics, filtry,
  podrobnost, měřítko, rozsah pohledu, fáze…). U každé vlastnosti zaškrtávátko **Include** – zda ji šablona
  řídí. **Přiřazená** šablona řízené vlastnosti v pohledu zamkne (zešednou) a její změna se propíše do všech
  pohledů; **použitá** (Apply) jen jednou zkopíruje hodnoty. Nezahrnuté vlastnosti zůstávají pohledu.
  [Autodesk – View Template Properties](https://help.autodesk.com/cloudhelp/2024/ENU/Revit-Customize/files/GUID-66D789A8-AB92-4AF0-B884-DF3A3302E117.htm),
  [Autodesk – View Templates](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-HaveYouTried/files/GUID-DD1AF833-EAA0-4C91-8CF3-EA8BB8B5C3D5.htm),
  [Revit API – ViewTemplateId](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-API-MainReference/files/html/2559f20b-87d4-e879-3139-7f555b251b71.htm)
- **Slabina:** buď je vlastnost celá řízená šablonou, nebo celá pohledu – „vše podle šablony, jen tahle
  kategorie jinak“ nejde a uživatelé kvůli jedné výjimce zakládají další šablonu.
  [Fórum Autodesk – výchozí hodnoty a změna šablony uprostřed projektu](https://forums.autodesk.com/t5/revit-architecture-forum/view-templates-default-parameter-values-when-nothing-assigned/m-p/13777665)

### 1.3 Vectorworks

- **Uložené pohledy** pamatují výřez, přiblížení a viditelnost hladin (vrstev) a tříd; třídy, které přibyly po
  uložení pohledu, se v něm ukážou jako viditelné. [Vectorworks – Creating saved views](https://app-help.vectorworks.net/2023/eng/VW2023_Guide/Structure/Creating%20saved_views.htm)
- **Viewport na listu** má vlastní **přepisy tříd** (viditelnost a vzhled) jen pro sebe; seznam ukazuje, která
  třída je „stejná jako v dokumentu“ a která má přepis, a nabízí **Revert** (vrátit). Přepisy se dají kapátkem
  přenést na jiný viewport. [Vectorworks – class overrides ve viewportu](https://app-help.vectorworks.net/2019/eng/VW2019_Guide/Viewports2/Changing_the_Class_Properties_of_Sheet_Layer_or_Design_Layer.htm)

### 1.4 Ardit (princip ovládání, `koncepce-rozhrani.md`)

Sada zobrazení = vrstvy + přepisy + rozsah skladby + značky (návrh NZ část 9); přepínač sad nahoře, spodní lišta
s rychlými volbami. Pohledy se ukládají z pracovního okna, výkresy berou jen uložené pohledy.

### 1.5 Co si z toho bereme

| Potřeba | Vzor | U nás |
|---|---|---|
| šablona = projekt bez prvků, Nový ze šablony | Archicad, Revit | stejně (část 4) |
| přenos nastavení po částech, závislosti s sebou, přepsat / jen nové | Revit TPS, Archicad Správce atributů | stejně + třetí volba „ponechat obě (2)“ (už je u balíčku zobrazení a schránky) |
| přenos i uložených pohledů | Archicad neumí | **umíme** (pohled se páruje s podlažím podle názvu) |
| pohled odkazuje na sadu, změna sady se propíše | Revit přiřazená šablona, Archicad kombinace | styl = šablona pohledu (část 3) |
| výjimka jen v jednom pohledu bez nové šablony | Vectorworks přepisy viewportu | místní úpravy pohledu **po jednotlivých položkách** (ne celá vlastnost jako Revit Include) |
| jasně vidět, co je jinak | Vectorworks „stejné / přepis“, Revit zešednutí | štítek „upraveno oproti stylu“ s výčtem a Vrátit (část 3.3) |
| zamknout pohled na sadu | Revit přiřazená šablona | zámek „přesně podle stylu“ (část 3.4) |
| aktualizovat projekt ze změněné šablony | nikdo neumí pohodlně | projekt si pamatuje šablonu a verzi (část 5.3) |

## 2. Styl jako úplná sada

### 2.1 Co styl obsahuje (dnes a nově)

Styl (`Style`, základ 27) už dnes nese většinu: kombinaci vrstev (`layerCombinationId`), kombinaci přepisů
(`overrideCombinationId`), podrobnost, grafiku kategorií, položky kresby a významy čar (NZ1), kóty, písmo,
výchozí měřítko, měřítko šraf a skupinu anotací pro nové kóty. Kombinace vrstev **je se stylem spojená už
teď** – chybí jen to, aby to bylo vidět a dalo se to upravit na jednom místě.

| Součást stylu | Dnes | Nově |
|---|---|---|
| Kombinace vrstev (i skupiny anotací – co je vidět a zamčené) | odkaz na pojmenovanou kombinaci | beze změny dat; upravuje se ve stylu (část 2.3) |
| Kombinace přepisů (pravidla, pořadí) | odkaz | beze změny; editor pravidel = NZ8 |
| Předloha podrobnosti, položky kresby, významy čar, grafika kategorií | ano (NZ1) | beze změny |
| Kóty, písmo, měřítko šraf, razítko místnosti, spárořez… | pole stylu | převádí se na položky (NZ5, NZ6) |
| Výchozí měřítko, skupina anotací pro nové kóty | ano | beze změny |
| Rozsah skladby (konstrukční zobrazení), průchozí materiál | jen okno aplikace | volba položky „Skladba“ (návrh NZ bod 9, NZ4) |
| **Výchozí filtr rekonstrukce** (fáze) | jen pohled | ★ `phaseFilterId` ve stylu – např. styl „Bourací práce“ (pohled ho smí přepsat) |
| **Sada per** | jedna tabulka v projektu | ★ odkaz na sadu per, až vzniknou sady per (koncepce část 2 G, etapa 7); do té doby nic |
| **Pořadí a viditelnost v přepínači sad** | pevné | ★ `order`, `hidden` (styl jen pro výkresy, nepřepíná se nahoře) |
| **Předloha** | `source` (odkaz na knihovnu) | ★ `presetOf: 'study' \| 'project' \| 'electro' \| null` – z které tovární předvolby vznikl (pro „Obnovit podle předlohy“) |

### 2.2 Studie, Projekt, Elektro a vlastní styly

- Studie / Projekt / Elektro jsou **obyčejné styly** vzniklé z továrních předvoleb (základ 27). Dají se
  upravit, přejmenovat i smazat; tovární předvolby zůstávají v programu jako **předlohy** pro nový styl.
- **Nový styl** = z předlohy (Studie / Projekt / Elektro / prázdný) nebo kopie existujícího stylu.
- **Duplikovat** vytvoří styl „Název (kopie)“ **i s vlastní kopií kombinace vrstev a kombinace přepisů**
  pojmenovaných stejně jako styl, aby úprava kopie nezměnila původní styl (Archicadu se to stává, protože
  pohledy sdílejí jednu kombinaci). Volba „sdílet kombinace s původním stylem“ zůstává.
- **Přejmenovat**, **změnit pořadí** v přepínači, **skrýt z přepínače**.
- **Smazat s náhradou:** dialog řekne, kolik pohledů styl používá, a nabídne náhradní styl; pohledy přejdou
  na něj i se svými místními úpravami. Poslední styl smazat nejde. Kombinace vrstev a přepisů, které už nikdo
  nepoužívá, nabídne smazat zaškrtávátkem (výchozí ano, jen u kopií vytvořených s tímto stylem).
- Vlastní styl je v přepínači sad nahoře hned za třemi základními (koncepce část 4: „uživatel si přidá
  vlastní, např. Bourací práce, Pro statika“).

### 2.3 Kde se styl upravuje

Žádné nové okno. **Okno Nastavení zobrazení** (NZ1, NZ2) má sloupce = styly; **hlavička sloupce** dostane
nabídku stylu (návrh NZ část 9 to už předjímá):

```
┌ Projekt ▾ ─────────────────────────────┐
│ Předloha podrobnosti   [střední ▾]     │
│ Kombinace vrstev       [DSP a PPS ▾] ✎ │  ← ✎ otevře panel vrstev v režimu „upravit kombinaci“
│ Kombinace přepisů      [Projekt ▾]   ✎ │  ← NZ8
│ Filtr rekonstrukce     [Vše ▾]         │
│ Výchozí měřítko 1:[50]  Šrafy ×[1,0]   │
│ Kóty do                [Kóty DSP ▾]    │
│ ─────────────────────────────────────  │
│ Nový styl… · Duplikovat · Přejmenovat  │
│ Smazat… · Uložit do šablony…           │
└────────────────────────────────────────┘
```

Panel Vrstvy a spodní lišta › Vrstvy zůstávají rychlou volbou **pro pohled** (místní úprava) s tlačítkem
„Uložit do stylu“ (část 3.3).

## 3. Uložené pohledy

### 3.1 Co pohled je (základ 26 se nemění, jen se doplňuje)

Pohled = **místo** (podlaží nebo řez / pohled na stěnu, výřez, rovina řezu) + **měřítko** + **styl** +
**úpravy nad stylem**. Dnes to tak už je (`View.local`, `elementOverrides`, `hiddenElements`,
`phaseFilterId`, příkazy `view.save`, `view.loadSettings`, `view.resetToStyle`). Chybí: přehled pohledů, výčet
úprav, pravidla jen pro pohled, zámek a přenos úprav do stylu.

| Úprava nad stylem | Dnes | Nově |
|---|---|---|
| stav vrstev (viditelnost, zámek; i skupiny anotací) | `local.layerStates` | beze změny |
| jiná kombinace přepisů, podrobnost (předloha), grafika kategorií | `local.*` | beze změny |
| položky kresby (vidět, pero, typ čáry, volby) | `local.items` (NZ1) | beze změny |
| **pravidla jen pro tento pohled** | – | ★ `local.ruleIds`: pravidla, která platí **před** kombinací stylu (Revit filtry pohledu). Příklad: „v tomto pohledu elektro okruh 3 červeně“ bez nového stylu |
| filtr rekonstrukce | `phaseFilterId` (pohled) | ★ `null` = podle stylu (část 2.1) |
| přepis prvku jen v pohledu, skryté prvky | `elementOverrides`, `hiddenElements` | beze změny |
| rozsah skladby (konstrukční zobrazení) | okno aplikace | položka „Skladba“ (NZ4) |
| **skupina** pohledu | – | ★ `folder`: složka v seznamu (např. „Půdorysy DSP“, „Pro statika“) |

Úpravy pohledu jsou po **jednotlivých položkách** (jedna vrstva, jedna položka, jedna kategorie), ne celé
vlastnosti jako Revit Include: „vše podle stylu Projekt, jen kóty schodiště skryté“ je jedna úprava a zbytek
pohledu dál sleduje změny stylu. Pořadí pater grafiky se nemění (pohled = patro 4; pravidla pohledu jsou v patře
3 nad pravidly stylu).

### 3.2 Seznam pohledů (Obsah › Pohledy)

Obsah F › záložka Pohledy (koncepce část 2 F) dostane skutečný seznam – obdoba pohledové mapy:

```
Pohledy                          [Sada: Projekt ▾] [+ Uložit pohled]
▾ Půdorysy DSP
   Půdorys 1.NP          1:50  Projekt
   Půdorys 2.NP          1:50  Projekt   ● 3 úpravy
▾ Pro statika
   Stropy 1.NP           1:50  Statika   🔒
   Elektro 1.NP – okruhy 1:50  Elektro   ● 1 pravidlo
```

- Filtr podle sady (přepínač nahoře, koncepce část 4) a „všechny sady“; hledání; složky přetažením.
- Sloupce: název, měřítko, styl, značka úprav (● s počtem) nebo zámku (🔒).
- **Dvojklik** otevře pohled se všemi jeho nastaveními (Archicad pohledová mapa). Úpravy v okně uloženého
  pohledu se **ukládají do pohledu** (jako dnes); pracovní okno podlaží se dál neukládá.
- Hromadně (víc vybraných pohledů): změnit styl, měřítko, složku; **Vrátit k stylu**; zamknout.
- **Přenést úpravy z pohledu na pohledy** (kapátko Vectorworks): vybrané úpravy jednoho pohledu se zkopírují
  na vybrané pohledy (dnes `view.loadSettings` kopíruje vše).

### 3.3 „Upraveno oproti stylu“

Pod seznamem (nastavení vybraného pohledu) a v info boxu okna pohledu:

```
Pohled: Půdorys 2.NP · styl Projekt · ● upraveno oproti stylu (3)
   Vrstvy:  Nábytek skryto                         [↺]
   Položky: Schodiště › čísla stupňů skryto         [↺]
   Pravidla pohledu: Okruh 3 červeně                [↺]
   [Vrátit vše k stylu]  [Uložit do stylu Projekt…]  [Uložit jako nový styl…]
```

- **Výčet** počítá jádro (dotaz `view.diff`): každá úprava jedním řádkem, s cestou k místu v okně Nastavení
  zobrazení (klik otevře správný řádek). ↺ vrátí jednu úpravu, „Vrátit vše“ = dnešní `view.resetToStyle`.
- **Uložit do stylu…** přenese vybrané úpravy do stylu; dialog upozorní „změní se i dalších N pohledů stylu“.
  Úpravy se z pohledu odeberou (už jsou ve stylu).
- **Uložit jako nový styl…** = dnešní `style.saveFromView` (rozšířený o pravidla pohledu); pohled se na nový
  styl přepne a je „beze změn“.
- Štítek okna (`Půdorys · 2.NP`) dostane tečku ●, když má pohled úpravy – uživatel vždy ví, že nevidí čistý styl.

### 3.4 Zámek pohledu podle stylu

Volba pohledu **„Přesně podle stylu“** (🔒, Revit přiřazená šablona se všemi zahrnutými vlastnostmi):
místní úpravy jsou zakázané, ovládání vrstev a položek v okně je zašedlé s nápovědou „pohled je zamčený
na styl Projekt – odemkněte, nebo upravte styl“. Zamčení pohledu s úpravami se zeptá: vrátit k stylu, nebo
uložit do stylu. Skrytí prvků (`hiddenElements`) a dočasné skrytí (HH / HI) zámek **nebrání** – nejsou to
nastavení vzhledu, ale výběr obsahu. Výchozí stav nového pohledu: odemčený (pohodlnější; firma, která chce
disciplínu, zamyká).

### 3.5 Pohledy a výkresy (listy)

Výkresy zatím nejsou (koncepce část 4: etapa 7). Návrh je s nimi slučitelný: na list se vkládá **uložený
pohled**, takže co je vidět na listu, určuje styl + úpravy pohledu; vlastní přepisy „jen na listu“
(Vectorworks viewport) **nezavádím** – byla by to druhá cesta ke stejné věci. Kdo potřebuje dva vzhledy, uloží
dva pohledy. Šablona pak ponese i listy s rozpiskou (až budou).

## 4. Šablona projektu

### 4.1 Co šablona obsahuje

Šablona = **projekt bez prvků** se stejným tvarem souboru (`SCHEMA_VERSION`, stejné migrace – základy 9, 31, 35).

| Část | V šabloně | Poznámka |
|---|---|---|
| Nastavení zobrazení – styly, vrstvy, kombinace vrstev a přepisů, pravidla, pera, významy čar, velikosti na papíře, vzdálená oblast řezu, šrafy | ano | celé `display` |
| Typy (stěny, desky, střechy, okna, dveře, schodiště, zábradlí, trámy…), skladby, materiály, profily | ano | s odkazem na původ v knihovně (základ 21) |
| Skupiny anotací | ano | jsou to vrstvy |
| Budova a podlaží (názvy, úrovně, výšky) | ano, volitelně | typický bytový dům: 1.PP–3.NP; při Nový ze šablony jdou upravit |
| Uložené pohledy (bez prvků) | ano | pohled odkazuje na podlaží šablony; s podlažím se přenese |
| Pravidla ploch místností, nastavení výpisů a legend (základ 8) | ano | |
| Údaje projektu (adresa, investor), georeference | **ne** | patří stavbě; šablona nese jen prázdná pole a výchozí S-JTSK / Bpv |
| Prvky (stěny, kóty, 2D kresba…) | **ne** (výchozí) | volba „včetně prvků“ pro firemní razítko nebo typický detail – rozhodl Code 12 |

### 4.2 Ovládání

- **Soubor › Nový** otevře výběr šablony: **Výchozí šablona** (nahoře, nastavitelná), **BIM-light – základní**
  (dnešní `createEmptyProject`), **Ukázková – rodinný dům** (nastavení `samples/house.ts` bez prvků),
  vlastní šablony. Pod seznamem náhled: styly, počet typů, podlaží, pohledy. Ctrl+N = výchozí šablona bez dialogu.
- **Soubor › Uložit jako šablonu…** uloží aktuální projekt jako šablonu: název, popis, zaškrtávátka částí
  z tabulky 4.1 (výchozí podle tabulky), „nastavit jako výchozí“.
- **Soubor › Šablony…** správa: přejmenovat, smazat, nastavit výchozí, **stáhnout jako soubor** `.bimtpl`
  a **nahrát ze souboru** (přenos mezi počítači a kolegy), otevřít šablonu k úpravám (otevře se jako projekt
  s pruhem „Upravujete šablonu“; Uložit zapíše šablonu a zvýší její verzi).
- **„Uložit do šablony…“** u stylu, typu nebo celé skupiny v okně Nastavení zobrazení: zapíše vybrané do
  zvolené šablony stejným mechanismem jako Převzít nastavení (část 5) obráceným směrem. To je přímá odpověď
  na požadavek 1: změnu uložím do projektu (stačí ji udělat), a když ji chci vždy, jedním tlačítkem i do šablony.

### 4.3 Uložení a verze

- Šablony se ukládají **jen přes rozhraní `Platform`** (základ 13) do složky `sablony/` (prohlížeč: úložiště
  stránky jako dnes projekty; Tauri: složka v dokumentech uživatele). `Platform` se nemění – stačí `list`,
  `readText`, `writeTextAtomic`, `remove`.
- Soubor `.bimtpl` = JSON `{ format: 'bim-light-template', id, name, description, version, savedAt,
  schemaVersion, project }`. `id` je trvalé (GlobalId), `version` se zvyšuje každým uložením šablony.
- Načtení starší šablony projde **migracemi projektu** (`persistence/migrations.ts`); novější než program =
  odmítnutí se srozumitelnou hláškou (jako u projektu). Neplatný soubor se nenačte a nic nezmění (základ 35).
- Výchozí šablona se pamatuje v nastavení programu (`platform/stored.ts`, s verzí a kontrolou tvaru).
  Chybí-li soubor, použije se „BIM-light – základní“ a program to řekne.
- **Vestavěné šablony se negenerují do repa jako soubory**: vznikají z kódu (`createEmptyProject`, ukázka bez
  prvků), takže je vždy drží aktuální testy a migrace.

## 5. Převzít nastavení z projektu nebo šablony

### 5.1 Dialog

**Soubor › Převzít nastavení…** → zdroj: šablona ze seznamu, soubor projektu, nebo jiný otevřený projekt
(karta prohlížeče, stejně jako schránka mezi projekty).

```
┌ Převzít nastavení z: Šablona „Kancelář 2027“ (verze 7) ─────────────────────────┐
│ ☑ Styly (3)              Projekt        přepíše  ⚠ změní 12 pohledů             │
│                          Pro statika    nový                                     │
│ ☐ Kombinace vrstev (8)   … se stylem jdou ty, na které odkazuje (šedé ☑)        │
│ ☑ Pera a významy čar     přepíše                                                 │
│ ☐ Typy stěn (14)         ☐ Porotherm 44 T Profi   stejné                         │
│                          ☑ SZ 300 + EPS 160       jiný obsah  ⚠ 23 prvků         │
│ ☐ Uložené pohledy (6)    podlaží podle názvu: 1.NP ✓  2.NP ✓  3.NP ✗ (přeskočí)  │
│ Při stejném názvu: (•) přepsat  ( ) jen nové  ( ) ponechat obě „(2)“             │
│                                                     [Zrušit]  [Převzít]          │
└──────────────────────────────────────────────────────────────────────────────────┘
```

- **Části:** stejné jako obsah šablony (tabulka 4.1); každou jde rozbalit a vybrat jednotlivé položky.
- **Závislosti jdou samy** (Revit): styl s sebou vezme svou kombinaci vrstev, pravidla, šrafy; typ své
  materiály a šrafy. Mechanismus je hotový u schránky (`clipboard/definitions.ts`: kontrola celistvosti
  hledá chybějící cíle odkazů) a u balíčku zobrazení (`style/package-merge.ts`).
- **Stejný název** – tři režimy, výchozí **přepsat** (zachová id, takže pohledy a prvky dál fungují):
  *přepsat* / *jen nové* (Revit New Only) / *ponechat obě* „(2)“ (Archicad). Shodný obsah se nepřepisuje ani
  neduplikuje (dnešní pravidlo schránky).
- **Uložené pohledy** se párují s podlažím **podle názvu**; pohled k podlaží, které v cíli není, se přeskočí
  (dialog to řekne). Archicad tohle neumí a uživatelé si pohledovou mapu staví ručně.
- **Model se nemění** – s jedinou výjimkou, kterou dialog vždy vyznačí ⚠: **přepsaný typ** změní prvky, které ho
  používají (počet prvků v řádku; výchozí u typů je proto *jen nové*). Celé převzetí je **jeden krok Zpět**.

### 5.2 Uložit do šablony (obrácený směr)

Tentýž dialog se zdrojem = aktuální projekt a cílem = šablona. Po potvrzení se šablona uloží s novou verzí.

### 5.3 Aktualizace projektu ze změněné šablony

- Projekt si pamatuje **`templateRef { id, name, version }`** (z čeho vznikl, nebo z čeho naposledy převzal);
  položky převzaté ze šablony nesou `source` (základ 21, dnes `LibraryRef`).
- Když je šablona novější (`version` výš), info o projektu a dialog Převzít nastavení ukážou
  **„Šablona má změny od verze 5“** a předvyberou jen položky, které se ve šabloně od té doby změnily.
- Položku změněnou **v šabloně i v projektu** dialog označí „změněno na obou stranách“ a výchozí je
  **ponechat projekt** (místní práce se nikdy tiše nepřepíše).
- Automaticky se nic neaktualizuje (Archicad ani Revit to nedělají a projekt v rozpracovanosti by se měnil pod
  rukama); jen se nabídne.

## 6. AI – příkazy a dotazy (základy 6, 15)

Každé tlačítko výše = jeden příkaz registru; okno se generuje z popisů. Nové:

| Příkaz | Co dělá |
|---|---|
| `style.rename`, `style.duplicate` (`shareCombinations?`), `style.delete` (`replaceWith`, `purgeCombinations?`) | správa stylů |
| `style.setOptions` | předloha podrobnosti, kombinace vrstev a přepisů, filtr rekonstrukce, měřítko, šrafy, skupina anotací, pořadí, skrytí v přepínači |
| `style.create` (rozšíření) | `preset: 'study' \| 'project' \| 'electro' \| 'empty'` vedle `fromStyleId` |
| `style.applyViewOverrides` | přenese vybrané úpravy pohledu do stylu (`viewId`, `parts?`) |
| `view.setRules` | pravidla jen pro pohled (seřazený seznam) |
| `view.setLock` | zámek „přesně podle stylu“ (`onConflict: 'reset' \| 'toStyle'`) |
| `view.resetOverrides` | vrátí jednu nebo vybrané úpravy (`view.resetToStyle` zůstává pro „vše“) |
| `view.copyOverrides` | přenese vybrané úpravy z pohledu na pohledy |
| `view.setFolder`, `view.setMany` | složka; hromadně styl, měřítko, složka |
| `project.applyStandards` | převzetí nastavení: zdroj (balíček v JSON), výběr částí a položek, režim při shodě; vrací rozdíl |

Šablony jako soubory nejsou příkaz modelu (nemění model): **akce aplikace** `template.saveAs`,
`template.newProject`, `template.list`, `template.setDefault` přes `Platform`, hlídané `tools/ui-commands.test.mjs`;
na mostě k AI nástroje `template_list`, `template_saveAs`, `project_newFromTemplate`.

| Dotaz | Co vrací |
|---|---|
| `style.summary` | úplná sada stylu (všechny součásti z tabulky 2.1) a počet pohledů, které ho používají |
| `view.list` | uložené pohledy: místo, měřítko, styl, složka, zámek, počet úprav |
| `view.diff` | úpravy pohledu proti stylu, každá s cestou a popisem (štítek „upraveno“) |
| `project.standardsPreview` | náhled převzetí: co přibude, co se přepíše, co se přeskočí, kolik prvků změní přepsaný typ |
| `project.templateStatus` | šablona projektu, verze, co se v ní od té doby změnilo |

Scénář AI (`ai/scenario-templates.test.ts`): „Udělej styl Pro statika z Projektu bez nábytku a elektra, ulož
pohledy stropů 1.NP a 2.NP v 1:50, v pohledu 2.NP navíc zvýrazni trámy červeně jen tam“ → ověřit styl, dva
pohledy, `view.diff` u 2.NP = jedno pravidlo, a že pohled 1.NP je „beze změn“.

## 7. Nápověda, ukázky, testy

- **Nápověda** (`docs/napoveda/`): odstavce *Styly a sady*, *Uložené pohledy* (upraveno oproti stylu, zámek,
  pravidla pohledu), *Šablony projektu*, *Převzít nastavení*; typický postup „firemní standard: upravím styl
  v projektu → Uložit do šablony → další projekt Nový ze šablony“.
- **Ukázky:** `?ukazka=styly-vlastni` (styl Pro statika), `pohledy-upravy` (pohled s úpravami a zamčený pohled),
  `sablona` (projekt vzniklý z ukázkové šablony; Převzít nastavení z vestavěné šablony). Dům: pohledy ve
  složkách, jeden vlastní styl.
- **Testy** (název začíná „navrh-sablony-pohledy / část N: …“): šablona tam a zpět beze ztráty (porovnání
  kromě prvků); stará šablona projde migracemi; převzetí ve třech režimech; závislosti; pohledy podle názvu
  podlaží; přepsaný typ = jeden krok Zpět; `view.diff` sedí s kresbou (každá úprava něco změní – stejný princip
  jako test „volba něco dělá“ z návrhu NZ); zámek odmítne místní úpravu; zlaté snímky se nemění.

## 8. Co se mění v jiných dokumentech (po schválení, na pokyn)

| Dokument | Změna |
|---|---|
| `navrh-nastaveni-zobrazeni.md` část 4 a 9 | hlavička sloupce stylu = nabídka stylu z části 2.3 (správa stylů, kombinace, filtr rekonstrukce); „Uložit do šablony“ v okně. Sloupec „Tento pohled“ ukáže i pravidla pohledu. Etapy NZ beze změny. |
| `koncepce-rozhrani.md` část 4 | „tři nezávislé osy uloženého pohledu“: osa sada / styl dostane zámek; fáze bere výchozí ze stylu; Obsah › Pohledy podle části 3.2; Soubor › Nový ze šablony, Uložit jako šablonu, Převzít nastavení. |
| `rozhodnuti-bim-light.md` | doplnění základu 26 („pohled = místo + měřítko + styl + výčtem úprav nad stylem; pohled lze zamknout na styl“) a základu 21 („šablona projektu je projekt bez prvků; převzetí nastavení zachová id při přepsání“). |
| `STAV-zobrazeni.md` Otevřené | „pohled z listu výkresu zatím vybrat nejde“ – řeší seznam pohledů v části 3.2 (list až s výkresy). |

## 9. Etapy

Pořadí: styly → pohledy → šablony → převzetí. Šablony a převzetí na NZ2–NZ8 nečekají (přenášejí data, ať mají
jakýkoli tvar); SP1 je vhodné dělat po NZ2 (stejné okno). 1 díl ≈ jedna vedlejší session.

| Etapa | Obsah | Co uživatel vyzkouší | Dílů | Model |
|---|---|---|---|---|
| **SP1 Styly jako sady** | `style.rename / duplicate / delete / setOptions`, předlohy, filtr rekonstrukce a pořadí ve stylu (migrace), nabídka stylu v hlavičce okna Nastavení zobrazení, úprava kombinace vrstev ze stylu, vlastní styl v přepínači sad, `style.summary` | založit styl Pro statika, smazat ho s náhradou | 1 | Opus 5.5 medium |
| **SP2 Pohledy** | Obsah › Pohledy (složky, filtr, hromadné změny), `view.diff` a štítek „upraveno“, vrátit jednu úpravu, uložit do stylu, pravidla pohledu (`local.ruleIds`, patro 3), zámek, přenos úprav mezi pohledy, `view.list` | pohled s úpravami vs. zamčený pohled, změna stylu se propíše | 2 | Opus 5.5 high (patra grafiky) |
| **SP3 Šablony** | formát `.bimtpl`, ukládání přes `Platform`, vestavěné šablony, Soubor › Nový / Uložit jako šablonu / Šablony…, výchozí šablona, migrace, nástroje mostu k AI | uložit vlastní šablonu, nový projekt z ní | 1 | Opus 5.5 medium |
| **SP4 Převzít nastavení** | dialog, části a položky, závislosti, tři režimy, pohledy podle podlaží, typy s ⚠, `project.applyStandards`, Uložit do šablony, `templateRef` a „šablona má změny“ | převzít styl a typy ze šablony, aktualizovat projekt po změně šablony | 2 | Fable 5.2 high (sloučení id a závislostí – chyba tu poškodí projekt) |

Celkem asi 6 dílů. Fable 5.2 jen pro SP4; ostatní Opus 5.5.

## 10. Rozhodnutí

### Rozhodl Code (k potvrzení)

1. **Žádná zvláštní „šablona pohledu“:** její roli hraje styl (Revit View Template ≈ náš styl); pohled na něj
   odkazuje a změna stylu se propíše do všech jeho pohledů.
2. **Úpravy pohledu po jednotlivých položkách** (vrstva, položka, kategorie, pravidlo), ne Revit Include po celých
   vlastnostech.
3. **Pravidla jen pro pohled** (`local.ruleIds`) platí před kombinací stylu ve stejném patře 3; nové patro nevzniká.
4. **Zámek „přesně podle stylu“** je volba pohledu, výchozí odemčeno; skrytí prvků zámek neblokuje.
5. **Studie / Projekt / Elektro jsou obyčejné styly;** tovární předvolby zůstávají jako předlohy (`presetOf`).
6. **Duplikace stylu kopíruje i kombinace vrstev a přepisů** (volba sdílet); smazání stylu vyžaduje náhradu.
7. **Filtr rekonstrukce má výchozí hodnotu ve stylu,** pohled ho smí přepsat.
8. **Přepisy „jen na listu“ nezavádím;** list ukazuje uložený pohled, jiný vzhled = jiný pohled.
9. **Šablona = projekt bez prvků** ve stejném formátu a se stejnými migracemi; soubor `.bimtpl`, `id` + `version`.
10. **Vestavěné šablony vznikají z kódu** (základní a ukázková), ne jako uložené soubory.
11. **Údaje projektu a georeference do šablony nepatří;** podlaží a pohledy ano (volitelně).
12. **Prvky v šabloně jen na výslovnou volbu** „včetně prvků“.
13. **Převzetí: výchozí režim „přepsat“** (zachová id), u typů „jen nové“; shodný obsah se nikdy neduplikuje.
14. **Pohledy se při převzetí párují s podlažím podle názvu,** nenalezené se přeskočí s hlášením.
15. **Převzetí je jeden krok Zpět;** model mění jen přepsaný typ a dialog to vždy vyznačí počtem prvků.
16. **Aktualizace ze šablony se jen nabízí,** nikdy neproběhne sama; při změně na obou stranách vyhrává projekt.
17. **Šablony přes `Platform` (složka `sablony/`),** rozhraní `Platform` se nemění.
18. **Uložení do šablony a převzetí ze šablony je jeden mechanismus** dvěma směry.

### Jedna otázka pro uživatele

**Odpověď uživatele 2026-12-08: první možnost** – úpravy rovnou v pohledu s označením „upraveno oproti stylu“.

**Mají se úpravy v uloženém pohledu (třeba skrytá vrstva nábytku) ukládat do pohledu rovnou, s tečkou
„upraveno oproti stylu“ – nebo má být uložený pohled vždy zamčený na svůj styl a každá výjimka se musí udělat
jako nový styl?**

Doporučuji první možnost (navrženo v části 3): je to pohodlnější, výjimka je vždy vidět a jedním klikem jde
vrátit nebo převést na styl; kdo chce přísnost, pohled zamkne. Druhá možnost je Revit s přiřazenými šablonami
pohledů – víc pořádku, ale pro každou drobnost nový styl. Rozhoduje to o výchozím chování všech pohledů, proto
se ptám před programováním.
