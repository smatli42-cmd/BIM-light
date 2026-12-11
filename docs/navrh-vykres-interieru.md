# Návrh: výkres interiéru místnosti – atypy nábytku, malby, spárořez – schváleno 2026-12-11 („schvaluji“)

Pořadí (koordinátor): I1 začne, až bude nábytek (`nahledy/nabytek`) schválený a v `main`; poběží souběžně
s V2 a tlačítko na list doplní po V2.

Pokyn uživatele 2026-12-11 (přes koordinátora): „Nábytek se bude vytvářet v editoru, ale aby se docílilo
tohoto výsledku, bude potřeba dát dohromady jednotlivé pohledy z půdorysu a řezů. Musí být jeden výkres,
na kterém se to všechno složí dohromady. Bude muset mít svůj vlastní styl zobrazení, jako má například
Elektro, svoje značky, jako jsou boty, postava, ramínka a podobné věci. Stejný systém bude potřeba pro malby
a spárořezy, kde budou zase zařizovací předměty, tak se to použije dvakrát.“ Doplnění: do horní lišty
k Studii, Projektu a Elektru přibude **Nábytek** a **Zařizovací předměty**, protože sady musí jít odlišit,
hlavně kóty, řezy a popisky (koordinátor potvrdil).

Velká věc (víc oblastí, formát dat): návrh ke schválení, pak série funkcí. Navazuje na schválené
`docs/navrh-vykresove-listy.md` (V1 v náhledu, V2 nezačala), `docs/navrh-editor-skrine.md` (E1–E3
v náhledu `nahledy/nabytek`), `docs/navrh-nabytek-na-miru.md` (kap. 3a, 3b – rozbor vzorů výkresu),
`docs/navrh-ovladani-vykresu-obkladu.md` (okno výkresu obkladu, 3.4 příprava na předměty a popisky) a
`docs/koncepce-rozhrani.md` (přepínač sad, skupiny anotací).

## 1. Vzor uživatele (rozbor PDF šatny, bez údajů zakázky)

Jeden list 2× A4, měřítko 1:25, razítko. PDF obsahuje údaje klientky – v repu není, ukázková data se vymyslí.

| Část listu | Co na něm je | Co z toho plyne |
|---|---|---|
| Půdorys | Šatna oříznutá kousek za líci stěn, stěny v řezu, skříně shora, **zelené značky atypů A12 / A14**, **červené značky pohledů 01–04** (trojúhelník s číslem). | Plný půdorys podlaží s ořezem na místnost ve stejném měřítku jako pohledy (ne zjednodušený orientační). |
| Pohledy 01–04 | Rozvinuté pohledy na stěny zevnitř: skříně před stěnou, šikmina podkroví, kóty řetězové i celkové. | Pohled na stěnu musí kreslit **prvky před stěnou** (skříně, předměty), ne jen povrch stěny jako dnes. |
| Popisky dílců | „nast. police – dřevodekor“, „fixní police – dřevodekor“, „ZÁDA BÍLÁ“, „ŠATNÍ TYČ“, „ZÁSUVKA“, „ZRCADLO“, „BOTNÍK“. | Text z role a dekoru dílce, ne ručně psaný. |
| Barvy | Skříně azurové čáry, doplňky fialové, postava černá silueta, kóty černé. | Sada s vlastními pravidly grafiky (jako Elektro – podklad šedě). |
| Doplňky | Ramínka na tyčích, boty na policích, holínky, zrcadlo šrafou. | Část se odvodí z obsahu skříně, část se vkládá ručně. |

## 2. Co program už má a co chybí (soupis 2026-12-11)

- **Výkres obkladu** (`packages/core/src/room-elevation/`, v `main`): `RoomElevation` = odkaz na místnost,
  styl, měřítko 1:25, `face` (jedna stěna / celá místnost), **výřezy** (pohled na každou stěnu, podlaha,
  strop, legenda, orientační půdorys) s automatickým rozmístěním a uloženým posunem `offsets`
  (`viewports.ts`, příkazy `roomElevation.moveViewport / resetLayout`). Písmena pohledů A, B, C
  (`panels.ts › markOf`). Orientační půdorys je zjednodušený a v polovičním měřítku (`key-plan.ts`).
  Panel kreslí **jen povrch stěny** (zóny, spárořez, otvory, kóty) – nábytek a šikminu střechy nekreslí.
- **Sada Elektro** (`electro/display.ts`): vrstva Elektro + skupina anotací `ann-electro` + pravidlo
  „Elektro – stavba šedě“ + kombinace vrstev + styl; ostatní styly mají vrstvu a skupinu skrytou.
  Předvolby stylů jsou data (`style/presets/styles.ts`, `from-preset.ts`, `STYLE_PRESET_KEYS`).
- **Skupiny anotací** (základ 28): kóty, popisky (`tag/`) i řezy (`section.annotationLayerId`) patří
  skupině; nová kóta jde do aktivní skupiny pohledu (`view/effective.ts › activeAnnotationLayer`). Elektro
  dnes sdílí se všemi skupinu řezů `ann-sections` a výškových kót `ann-levels`.
- **Skříň** (náhled `nahledy/nabytek`, ne `main`): dílce s rolí, dekorem a hranou, přihrádky, šatní tyč
  (kování), zásuvky, úchytky, šikmina, pohled a řez skříní jádrem řezů, automatické kóty skříně (položka
  kresby `cabinet.viewDims`), legenda dílců jako výkaz, označení atypu.
- **Výkresové listy** (schválené): V1 informace o projektu v náhledu, V2 Organizátor a výkresy nezačala.
- **Chybí:** pohled na stěnu s prvky před ní, plný půdorys s ořezem na místnosti, značky pohledů v půdorysu
  podlaží, sady Nábytek a Zařizovací předměty, popisky dílců, doplňky, prvky „zařizovací předmět“ (v
  rejstříku rozhodnutí je zdroj nábytku a zařizovacích předmětů zatím otevřená otázka).

## 3. Jak to dělají jinde (průzkum 2026-12-11)

| | Archicad | Revit | Poučení |
|---|---|---|---|
| Rozvinuté pohledy | Nástroj **Interior Elevation**: obdélník kolem místnosti vytvoří **skupinu pohledů** (jeden na každou stěnu), značka společná pro skupinu nebo pro každý pohled zvlášť; vodorovný rozsah po hranici místnosti, svislý rozsah podle zóny („Detect and Fit to Zones“, zóna pod šikminou dá každému pohledu jinou výšku). Uživatelé hlásí, že detekce zón bere i sousední místnosti → raději ruční rozsah. | **Interior Elevation** marker uprostřed místnosti, 4 zaškrtávací pohledy (každý samostatný pohled), ořez sám na hranici místnosti, rovina pohledu jde posunout. Úvodní značka ukazuje moc údajů – kanceláře si ji upravují. | Jedna akce nad místností vytvoří všechny pohledy; svislý rozsah z místnosti **i se šikminou**; rozsah musí jít ručně přepsat. |
| Vzhled | Pohled si nese kombinaci vrstev, přepisy, pera, výplně řezu a nepřeřezaných prvků. | **View Template** pro všechny interiérové pohledy najednou (skryje osnovu, nastaví podrobnost). | Vzhled = styl sady, jedno místo pro všechny pohledy výkresu (základ 26). |
| Popisky | **Popisky s Autotextem** vlastností prvku a objektu (truhlářské prvky čtou parametry objektu). | **Keynote / Material tag**: text z parametru prvku nebo materiálu, jeden popisek může mít víc odkazů na stejné prvky. | Popisek = text z vlastností (role, dekor), ne psaný; stejné dílce popsat jednou. |
| Postava, doplňky | Objekty knihovny 2D/3D (postavy, předměty). | Postavy RPC do pohledů a řezů **vložit nejde**; kancelář si dělá **2D detail komponenty** (siluety černou výplní, s/bez oblečení), viditelné jen v jednom pohledu. | Doplněk patří do modelu místnosti (vidět ve všech pohledech), ne do jednoho pohledu – vložit jednou, ne čtyřikrát. |
| Sady | Kombinace vrstev a přepisů podle účelu (výkresy interiéru jako zvláštní mapa pohledů). | Typy pohledů a šablony podle profese. | Sada = úplný styl (vrstvy, skupiny anotací, pravidla, podrobnost). |

**Česká praxe** (projekty interiérů, zadávací dokumentace, ateliérové práce FA ČVUT, nabídky studií):
interiér je samostatná část dokumentace (půdorys, rozvinuté pohledy po stěnách, výkresy atypických prvků
v 1:25 až 1:20, výpis atypů); **truhlářské atypy** mají v půdorysu značku s označením (A01…), na výkrese
pohledy na čelo a stěnu s kótami a popisky materiálu, a poznámku, že výkres nenahrazuje výrobní dokumentaci
dodavatele; **koupelny a kuchyně** mají kladečský plán / spárořez obkladu na rozvinutých stěnách se
zařizovacími předměty, výškami jejich os a vývodů (spárořez odsouhlasuje investor); **malby** = barevné
řešení stěn (plochy odstínů s kódem NCS / RAL a legendou), často na stejném rozvinutí jako obklad.
Zdroje: help.graphisoft.com (AC 19–29 Interior Elevation Tool Settings, Interior Elevations and Zone Shape),
community.graphisoft.com (Detect and Fit to Zones), help.autodesk.com (Revit About Elevation Views,
People in Rendering, Detail Component, Keynotes), forums.autodesk.com (2D silhouettes), vdci.edu a
nobledesktop.com (Revit interior elevations, view templates), e-zakazky.cz a zakazky.muml.cz (zadávací
dokumentace interiérů), fa.cvut.cz (ateliérové práce), nejremeslnici.cz a ceskestavby.cz (rozsah
interiérových studií). Neověřeno: česká norma přímo pro výkres atypů (nenašel jsem žádnou, platí ČSN EN ISO
128 a zvyklosti kanceláří), Ardit k interiérovým výkresům.

## 4. Návrh

### 4.1 Jeden mechanismus, tři použití

**Výkres místnosti** = dnešní výkres obkladu zobecněný: vybraná místnost → půdorys oříznutý kolem
místnosti + rozvinuté pohledy na stěny 01–04 se značkami pohledů v půdorysu + legendy, vše jako posuvné
výřezy. Vzhled a obsah určí **sada**, ve které výkres vznikne; druh dat je jeden (`RoomElevation`).

| Použití | Sada | Co výkres kreslí navíc proti dnešku |
|---|---|---|
| **Atypy nábytku** (vzor šatny) | Nábytek | Skříně v pohledu před stěnou jemně (dílce, otevírání, skryté police), automatické kóty skříní, popisky dílců, doplňky, značky atypů, legenda dílců. Obklad jen obrysem zón. |
| **Spárořez** (koupelna, kuchyně) | Zařizovací předměty | Dnešní spárořez a rozpiska obkladu + zařizovací předměty v pohledu (umyvadlo, WC, vana, kuchyňská linka), kóty výšek os a vývodů. Skříně zjednodušeně (obrys a čela). |
| **Malby** (pokoje) | Zařizovací předměty | Plochy maleb barvou odstínu s popiskem kódu (M1 – NCS S 0502-Y), legenda maleb, nábytek a předměty obrysem. |

Spárořez a malby jsou v jedné sadě (kresba se jim nebije – v koupelně bývá obklad do výšky a nad ním malba);
co výkres ukazuje, určí přepínače **obsahu výkresu** (4.2). Dnešní výkresy obkladu zůstanou, jak jsou
(mají svůj styl); nové vznikají v sadě, která je zapnutá nahoře.

### 4.2 Výkres místnosti – skladba a nastavení

```
┌─ okno: [záložky] Šatna – atypy ▾      sada: Nábytek   1:25 ▾   obsah ▾   značky: 01 ▾   [Na výkres] ─┐
│ ┌──┐ ┌─ Půdorys ─────────────┐                                               ┌─ Vlastnosti ────────┐ │
│ │⬉ │ │   ▼01                 │                                               │ Výkres místnosti    │ │
│ │  │ │ ┌───────────────┐     │                                               │ Půdorys: plný ▾     │ │
│ │T │ │ │ (A12)  ▭▭▭▭▭▭ │ ◀02 │                                               │  měřítko jako pohl. │ │
│ │🧍│ │ │ ▭      (A14)  │     │                                               │ Pohledy: 01–04 ▾    │ │
│ │  │ │ └───────────────┘     │                                               │  hloubka: ½ místn.  │ │
│ │  │ │        ▲03            │                                               │ Obsah: ☑ skříně     │ │
│ │  │ └───────────────────────┘                                               │  ☑ popisky dílců    │ │
│ │  │ ┌─ 01 ──────┐ ┌─ 02 ─────────┐ ┌─ 03 ─────┐ ┌─ 04 ──────┐               │  ☑ doplňky ☐ obklad │ │
│ │  │ │ ╱‾‾‾‾‾‾╲  │ │  ┌──┬──┬──┐  │ │          │ │  ┌────┐   │  ← podlahy na │  ☐ malby  ☑ legenda│ │
│ │  │ │ │ ZÁDA  │ │ │  │╲ │  │ ╱│  │ │  🧍      │ │  │BOT.│   │    jedné čáře │  ☑ poznámky         │ │
│ └──┘ └─┴───────┴─┘ └──┴──┴──┴──┴──┘ └──────────┘ └──┴────┴───┘               └─────────────────────┘ │
│ Legenda dílců (výkaz) · Poznámky (text)                                                                │
└────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Vznik:** info box místnosti › *Výkres místnosti* (dnes *Výkres obkladu*), Obsah › Projekt › Výkresy
  místností, nebo příkaz. Výkres dostane sadu zapnutou nahoře; jméno podle obsahu: „Šatna – atypy“,
  „Koupelna – spárořez“, „Pokoj – malby“ (jde přepsat).
- **Půdorys** má dvě podoby (nastavení výkresu): *orientační* (dnešní, zjednodušený, poloviční měřítko –
  výchozí pro výkres obkladu) a **plný** = kresba podlaží stylem sady s ořezem 300 mm za vnější líc stěn
  místnosti, ve stejném měřítku jako pohledy (výchozí v Nábytku a Zařizovacích předmětech). V plném
  půdorysu jsou skříně, předměty, doplňky, značky atypů a značky pohledů.
- **Pohledy na stěny** kreslí nově i **prvky před stěnou**: rovina pohledu leží rovnoběžně se stěnou,
  výchozí v polovině místnosti (Revit: značka uprostřed místnosti), hloubka k líci stěny. Co je mezi
  rovinou a stěnou, se kreslí jako pohled (skříně, předměty, doplňky, dveře a okna ve stěně); co rovinu
  protne, jako řez. Kreslí to **jádro řezů** (stejné jako pohled a řez skříní v N2a), ořezané na úsek
  stěny – žádná druhá kresba. Obrys stěny se ořízne **šikminou** (spodní líc střechy nad místností).
  Rovinu jde u každé stěny posunout tahem šipky značky v půdorysu (číslo = vzdálenost od stěny).
- **Značky pohledů:** styl čísel ze seznamu (*01, 02…* / *1, 2…* / *A, B…*); výchozí Nábytek a Zařizovací
  předměty *01*, výkres obkladu *A* (dnes). Pořadí po směru hodinových ručiček od stěny se vstupními
  dveřmi (jako dnes písmena). Značka = trojúhelník s číslem, šipka ke stěně; grafika z položky stylu
  *Značka pohledu* (barva v Nábytku červená). Značky jsou v půdorysu výkresu vždy; v půdorysu podlaží
  jen tam, kde je vidět skupina anotací sady (4.3) – v Projektu tedy ne.
- **Obsah výkresu** (přepínače, výchozí podle sady): skříně jemně / obrysem, popisky dílců, kóty skříní,
  doplňky, obklad (spárořez), malby, zařizovací předměty, legenda dílců, legenda obkladu, legenda maleb,
  poznámky (text z předvolby sady, např. „Výkres nenahrazuje výrobní dokumentaci dodavatele…“).
- **Rozmístění** jako dnes (automaticky + uložený posun), nově s **projekční vazbou**: pohledy 01–04
  v řadě pod půdorysem s podlahou na jedné vodorovné čáře, tah pohledu se k ní přichytí (Alt bez
  přichycení); půdorys se přichytí osou k pohledu, nad kterým leží. Výchozí pořadí řady 01–04.
- **Stěny bez obsahu** (žádná skříň ani předmět v pohledu) jde skrýt: *Pohledy: všechny / jen se
  skříněmi / vybrané*. Výchozí v Nábytku *jen se skříněmi*, jinde *všechny*.

### 4.3 Sady Nábytek a Zařizovací předměty

Horní lišta: **Studie · Projekt · Elektro · Nábytek · Zařizovací předměty**. Každá sada je postavená jako
Elektro (`electro/display.ts`) – jen data, žádný zvláštní kód kresby:

| Součást | Nábytek | Zařizovací předměty |
|---|---|---|
| Styl (předloha `presetOf`) | `furniture`, podrobnost jemná, 1:25 | `fixtures`, podrobnost střední, 1:25 |
| Skupina anotací | `ann-furniture` „Kóty a popisky – nábytek“ | `ann-fixtures` „Kóty a popisky – zařizovací předměty“ |
| Kombinace vrstev | vše modelové + Doplňky + `ann-furniture` + Kresba 2D | vše modelové + `ann-fixtures` + Kresba 2D; Doplňky skryté |
| Pravidla grafiky (kombinace přepisů) | „Nábytek – stavba tence“ (stěny bez šraf, tenký řez), „Nábytek – skříně azurově“, „Doplňky fialově“ | „Zařizovací předměty – stavba tence“; obklad a malby barvou materiálu |
| Položky kresby | dílce, otevírání, skryté police, kóty skříní, popisky dílců, značka atypu – zapnuté | skříň obrysem a čely, popisky dílců vypnuté, kóty výšek předmětů zapnuté |
| Značky | značka pohledu červeně, značka atypu zeleně | značka pohledu černě |

- **Vlastní anotace sady:** kóta, popisek, text, značka pohledu i **řez** vytvořené v sadě dostanou její
  skupinu anotací (`annotationLayerId`, jako dnes kóty – aktivní skupina pohledu). Studie, Projekt
  a Elektro mají `ann-furniture` a `ann-fixtures` skryté; Nábytek a Zařizovací předměty mají skryté
  ostatní skupiny **včetně** společných `ann-sections` a `ann-levels` (na rozdíl od Elektra – výkres atypu
  nemá mít řezy A–A z Projektu). Kdo je chce, zapne je v kombinaci vrstev sady.
- **Model je jeden:** skříně, předměty, doplňky, povrchy jsou ve všech sadách; sada mění jen vzhled
  a co je vidět (koncepce rozhraní, „Model je jeden“).
- Barvy (azurová, fialová, červená, zelená) jsou **hodnoty pravidel a položek stylu** (data, základ 30),
  žádná pevná barva v generátoru (základ 11). Uživatel je změní v Nastavení zobrazení.
- Sady jdou v přepínači skrýt (dnešní `hidden`), kdo interiéry nedělá, je nevidí.

### 4.4 Popisky dílců a značka atypu (I1)

- **Automatický popisek dílce** se kreslí v pohledu a řezu skříně (výkres místnosti, řez, editor skříně)
  jako položka kresby `cabinet.partLabels` (generuje se při kreslení jako kóty skříně, neukládá se).
- **Text z vlastností** podle tabulky popisků v sadě (data, Nastavení zobrazení › Nábytek › Popisky dílců):

| Role / kování | Šablona (výchozí) | Příklad |
|---|---|---|
| police nastavitelná | `nast. police – {dekor}` | nast. police – dřevodekor |
| police pevná | `fixní police – {dekor}` | fixní police – dřevodekor |
| záda | `ZÁDA {DEKOR}` | ZÁDA BÍLÁ |
| šatní tyč | `ŠATNÍ TYČ` | ŠATNÍ TYČ |
| čelo zásuvky | `ZÁSUVKA` | ZÁSUVKA |
| dvířka se zrcadlem | `ZRCADLO` | ZRCADLO |
| přihrádka s obsahem boty | `BOTNÍK` | BOTNÍK |
| korpus, sokl, dolištování, zaklopení | vypnuto | – |

  Řádek tabulky: zapnuto ☑, šablona (pole `{role}`, `{dekor}`, `{materiál}`, `{tloušťka}`, `{označení}`;
  velkými písmeny = hodnota velkými), kde (pohled / řez / oba). Velikost písma z papíru (základ 29).
- **Poloha:** v pohledu uprostřed viditelné plochy dílce (záda mezi policemi, čelo zásuvky), v řezu nad
  deskou police; text vodorovně, u úzkého svislého dílce svisle. **Stejné dílce popsat jednou:** nastavitelné
  police v jedné přihrádce mají jeden popisek (u nejvyšší); nastavení *každý dílec* to vypne.
- **Ruční úprava** (základ 16): popisek jde táhnout, skrýt (Delete) nebo přepsat text; úprava se uloží
  jako **přepis popisku** v pohledu (klíč výřezu + skříň + klíč dílce → posun / skrytý / text) se zámkem
  🔒. *Zrušit ruční úpravu* vrátí automatiku. Smazaný dílec přepis tiše odstraní.
- **Značka atypu** (A12, A14) v půdorysu: položka kresby `cabinet.planMark` (zapnutá v Nábytku),
  text = označení atypu skříně, rámeček z položky stylu (výchozí kroužek, zelená). Skříně se stejným
  označením (sestava) mají jednu značku uprostřed obálky. Značku jde posunout (přepis se zámkem jako
  u popisku, uloží se u skříně – značka v půdorysu podlaží i na výkrese je jedna).

### 4.5 Doplňky (I2)

**Automatické z obsahu skříně** (kreslí se při kreslení skříně, neukládají se; položka kresby
`cabinet.accessories`, v Nábytku zapnutá):
- **Šatní tyč → ramínka:** v pohledu na čelo řada ramínek s oblečením (silueta, rozteč 100 mm, délka
  oděvu podle světlé výšky pod tyčí – krátké 1000 / dlouhé 1400 mm, nejvýš ke dnu přihrádky); v půdorysu
  čáry ramínek napříč tyčí (rozteč 100 mm, šířka 450 mm); v řezu jedno ramínko z boku.
- **Obsah přihrádky** (nové pole přihrádky v editoru, seznam): *nic · boty · holínky · kufr · složené
  prádlo*. Boty = řada párů na každé polici přihrádky (pohled zepředu, v řezu z boku); holínky a kufr
  jednou na dně přihrádky. Popisek BOTNÍK z tabulky 4.4.
- **Zrcadlo:** materiál dílce „Zrcadlo“ (knihovna, šrafa // jako samostatná položka, základ 34) – dvířka
  s tímto materiálem mají v pohledu šrafu a popisek ZRCADLO. Nejde o doplněk v datech, jen o materiál.

**Ruční doplňky** (postava, ramínko, boty, holínky, kufr, …):
- Nový lehký prvek **Doplněk** (kategorie `accessory`, vrstva **Doplňky**): symbol z knihovny, bod,
  natočení, výška nad podlahou, podlaží, místnost (dopočítaná). Vkládá se nástrojem v půdorysu i v pohledu
  výkresu místnosti (klik do pohledu = bod na stěně + hloubka 300 mm od ní, jde změnit).
- **Je v modelu, ne v jednom pohledu** (poučení z Revitu): vložená postava je vidět v půdorysu, ve všech
  pohledech a řezech, kudy prochází. **Do výkazů se nepočítá**, do IFC se neexportuje, ve 3D se zatím
  nekreslí (později plochou siluetou).
- **Symbol** = data v knihovně (jako šrafy a typy čar): kresba **shora**, **zepředu** a **z boku** jako
  2D primitiva v mm skutečné velikosti (postava 1750 mm, ne papírová značka – mění se s měřítkem jako
  model). Pohled vybere nejbližší ze čtyř stran podle natočení doplňku k rovině pohledu (zezadu = zrcadlo
  zepředu). Výchozí knihovna: postava muž / žena / dítě, ramínko s oděvem krátké / dlouhé, pár bot,
  holínky, kufr, taška. Vlastní symbol *Uložit 2D kresbu jako doplněk* až později (4.8).
- Grafika přes funkci grafiky (kategorie `accessory`): čára perem 1, výplň podle položky stylu
  (postava černá výplň v Nábytku, jinde obrys). Sada doplňky skryje vrstvou (výchozí viditelné ve Studii
  a Nábytku, skryté v Projektu, Elektru a Zařizovacích předmětech).
- **Jeden mechanismus pro předměty:** prvek Doplněk je zároveň základ **zařizovacích předmětů** v I3
  (stejný symbol se třemi pohledy + 3D obálka), liší se jen kategorií a tím, že předmět se do výkazů
  počítá a ve 3D kreslí.

### 4.6 Malby a spárořez (I3)

- **Zařizovací předmět** (kategorie `furniture`, IFC `IfcFurniture` / `IfcSanitaryTerminal` podle
  podkategorie): symbol knihovny se třemi 2D pohledy + 3D kvádrová obálka (rozměr ze symbolu), výška osy
  a vývodů jako vlastnosti (umyvadlo 850, WC 400, baterie sprchy 1100 …). Výchozí knihovna: umyvadlo,
  WC závěsné / stojící, bidet, vana, sprchový kout, pisoár, dřez, sporák, myčka, lednice, pračka.
  Tím se uzavře otevřená otázka „zdroj nábytku a zařizovacích předmětů“ pro 2D symbol + 3D kvádr; import ze
  souboru a převzetí ze zaměřování zůstávají na později.
- **Spárořez v sadě Zařizovací předměty:** dnešní výkres obkladu + předměty v pohledu (jádro řezů jako
  u skříní), **kóty výšek** os předmětů a vývodů od čisté podlahy (položka kresby, generované), popisek
  předmětu (název z knihovny, šablona jako 4.4).
- **Malby:** povrch se zónou s materiálem druhu *malba* (barva a kód odstínu jsou vlastnosti materiálu)
  se v pohledu kreslí plochou barvy materiálu a popiskem `{označení} – {kód}` (M1 – NCS S 0502-Y);
  legenda maleb = výkaz povrchů filtrovaný na malby (stejný mechanismus jako rozpiska obkladu, základ 8).
  Strop s malbou se kreslí ve výřezu Strop jako dnes podhled.

### 4.7 Na výkres (navazuje na V2) a rozšíření 3.8 výkresových listů

- **Tlačítko *Na výkres*** v okně výkresu místnosti, ***Výkres interiéru*** v info boxu místnosti
  a ***Výkres atypů*** v editoru skříně (místo dnešního *Výkres atypu*). Jedna akce = jeden krok Zpět:
  1. najde místnost (u skříně místnost, ve které stojí);
  2. vytvoří nebo najde výkres místnosti v sadě Nábytek (z editoru skříně) / v zapnuté sadě (z místnosti);
  3. vytvoří nebo otevře **výkres (list)** ve složce **Atypy** (u Zařizovacích předmětů ve složce
     **Interiér**), měřítko 1:25, nejmenší formát, razítko z Informací o projektu, název „Šatna – atypy
     A12, A14“ (označení atypů ve výkresu);
  4. umístí výkres místnosti jako **jednu kresbu** (výřezy uvnitř drží projekční vazbu z 4.2), legendu
     dílců filtrovanou na atypy výkresu a poznámky.
- **Kresba výkresu místnosti na listu** je živá (V2, rozhodnutí 1): posun výřezů uvnitř kresby jde dělat
  přímo na listu a ukládá se do výkresu místnosti (`offsets`) – v okně výkresu místnosti i na listu je
  tedy stejné rozložení. Jednotlivou stěnu jde na list dát i samostatně (pohled místnosti s `face`).
- **Rozšíření 3.8 `navrh-vykresove-listy.md` (Výkres atypu skříně):** výchozí obsah výkresu atypu už
  nejsou tři izolované pohledy skříně, ale **výkres místnosti v sadě Nábytek** – všechny atypy v místnosti
  na jednom listu (vzor šatny: A12 a A14 spolu), půdorys místnosti se značkami atypů a pohledů, rozvinuté
  pohledy 01–04, legenda dílců, poznámky. Původní obsah 3.8 (půdorys oříznutý kolem skříně, čelo, svislý
  řez) zůstává pro **skříň mimo místnost** a jako volitelná kresba *+ Řez skříní* pro složitější vnitřek.
  Měřítko 1:25 a razítko beze změny. Dokument výkresových listů neměním – změna platí po schválení
  tohoto návrhu (koordinátor ji tam doplní odkazem).
- **Co musí umět V2 navíc** (malé): kresba typu *výkres místnosti* (vedle uloženého pohledu) a složky
  Atypy / Interiér v předvolbě složek. Nic dalšího.

### 4.8 AI, příkazy a dotazy

Každá akce je pojmenovaný příkaz s Undo a jde přes AI (základy 6, 15):
`roomElevation.create` (+ `styleId`, `planMode`, `markStyle`, `contents`, `walls`),
`roomElevation.update`, `roomElevation.setViewPlane` (rovina pohledu stěny), `room.createInteriorSheet`
(4.7 kroky 1–4), `cabinet.createSheet` (totéž z editoru), `cabinet.setSpaceContent` (boty / kufr …),
`partLabel.override` / `partLabel.reset`, `cabinet.setMarkOffset`, `accessory.place / update / delete`,
`fixture.place / update / delete` (I3); dotazy `roomElevation.contents` (výřezy, značky, co je v pohledu),
`partLabel.list { viewId }`, `accessory.library`, `accessory.list`, `fixture.library`. Krok ve scénáři AI:
„udělej výkres atypů šatny, dej do botníku boty a postavu ke stěně 02“.

### 4.9 Teď ne (vědomě)

Export PDF (pokyn uživatele u výkresů), doplňky ve 3D a v IFC, vlastní symboly z 2D kresby, automatické
rozmístění popisků bez překryvů (jen pravidlo polohy 4.4 a ruční posun), výrobní výkresy dílců (vrtání,
kování), import zařizovacích předmětů ze souboru, převzetí ze zaměřování.

## 5. Rozhodl Code (k potvrzení)

1. **Jeden druh dat:** výkres místnosti = rozšířený `RoomElevation` (nová pole `planMode`, `markStyle`,
   `contents`, `walls`, `viewPlanes`, `labelOverrides`), ne nový druh vedle výkresu obkladu.
2. **Pohled na stěnu kreslí jádro řezů** s rovinou v polovině místnosti a ořezem na úsek stěny – skříň
   tak v pohledu místnosti vypadá stejně jako v editoru a v řezu (jedna kresba, základ 22).
3. **Spárořez a malby v jedné sadě** Zařizovací předměty; co výkres ukazuje, řídí obsah výkresu.
4. Sady Nábytek a Zařizovací předměty **neukazují společné řezy a výškové kóty** (`ann-sections`,
   `ann-levels`); řez vytvořený v sadě patří její skupině anotací.
5. Značky pohledů výchozí *01–04* v nových sadách, *A, B…* u výkresu obkladu (beze změny dneška).
6. **Plný půdorys** ve stejném měřítku jako pohledy (vzor uživatele), orientační zůstává volbou.
7. **Popisky dílců jsou generované**; ruční úprava = přepis v pohledu se zámkem (základ 16); značka atypu
   = přepis u skříně (jedna značka pro všechny pohledy).
8. **Doplněk je prvek modelu** (vidět ve všech pohledech), ne kresba jednoho pohledu; bez výkazů, IFC a 3D.
9. Symboly doplňků a předmětů v **mm skutečné velikosti** (model), ne v mm papíru (nejde o značku).
10. **Zařizovací předmět = doplněk se 3D obálkou a výkazem** – jeden mechanismus (4.5, 4.6).
11. Výkres místnosti je na listu **jedna kresba** s vnitřními výřezy (projekční vazba drží výkres
    místnosti, list ji jen umístí).
12. Formát dat: nové styly a skupiny anotací, `accessory`, přihrádka `content`, pole výkresu místnosti
    → `SCHEMA_VERSION` +1 v jedné etapě (vývojová fáze bez migrace); skupina anotací bez uloženého stavu
    v kombinaci vrstev starého projektu = skrytá.

## 6. Etapy (přepínač `?flags=interier`, náhled `nahledy/interier` – mění formát dat a výchozí kresbu)

| Etapa | Obsah | Co uživatel uvidí |
|---|---|---|
| **V2** (výkresové listy) | Organizátor, výkresy se složkami a razítkem, kresby uložených pohledů; navíc kresba *výkres místnosti* a složky Atypy / Interiér (4.7). | List s razítkem, na který jde dát půdorys, řez a výkres obkladu. |
| **I1 – výkres interiéru + sada Nábytek + popisky** | Sada Nábytek v liště (styl, skupina anotací, pravidla, položky), výkres místnosti: plný půdorys, pohledy 01–04 s prvky před stěnou a šikminou, rovina pohledu, značky pohledů, obsah výkresu, projekční vazba; popisky dílců a tabulka popisků, značka atypu, přepisy se zámkem; *Výkres interiéru* / *Výkres atypů* → list ve složce Atypy (po V2). Scéna `?ukazka=interier` (vymyšlená šatna s A12 a A14). | Po kliknutí *Výkres atypů* hotový výkres šatny jako ve vzoru – bez ramínek, bot a postavy; kóty, popisky a značky jen v sadě Nábytek. |
| **I2 – doplňky** | Ramínka z tyče, obsah přihrádky (boty, holínky, kufr), zrcadlo materiálem, prvek Doplněk s knihovnou symbolů (postava, …), vrstva Doplňky, nástroj v půdorysu i v pohledu. | Šatna s ramínky, botami a postavou jako ve vzoru; v Projektu nejsou vidět. |
| **I3 – Zařizovací předměty: spárořez a malby** | Sada Zařizovací předměty, prvek zařizovací předmět s knihovnou sanity a kuchyně, předměty v pohledech výkresu obkladu, kóty výšek os a vývodů, malby plochou s kódem a legendou maleb, list ve složce Interiér. | Koupelna se spárořezem, umyvadlem a WC s výškovými kótami; pokoj s výkresem maleb a legendou odstínů. |

- **Závislosti:** I1 stojí na skříni (`nahledy/nabytek` – před I1 musí být schválená a v `main`, nebo se
  I1 postaví na její větev) a pro list na V2. Výkres místnosti v sadě Nábytek (vše kromě tlačítka na
  list) na V2 nečeká – oblasti se nepotkají (`room-elevation/` a `style/` proti `sheet/`).
- Každá etapa: příkazy + dotazy + krok AI, scéna, nápověda, `kontrola-rozdilu`, testy pravidel s odkazem
  na tento návrh („navrh-vykres-interieru 4.4: …“).

## 7. Otázka pro uživatele

Schvaluješ návrh tak, že **I1 začne souběžně s V2** (výkres interiéru nejdřív v okně jako dnešní výkres
obkladu, tlačítko na list s razítkem se doplní po V2), nebo má I1 počkat, až bude V2 hotová?
