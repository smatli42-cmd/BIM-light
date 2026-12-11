# Návrh: editor skříně (okno pro návrh nábytku na míru) – schváleno 2026-12-11

Pokyn uživatele 2026-12-11: „ano editor do n2 a protoze to bude slozitejsi nez okna zkus se podivat na
internetu jestli nenajdes nejaky software na vytvareni nabytku kde se budes moci inspirovat ovladanim a jeho
designem aby to bylo uzivatelsky privetive“. Navazuje na `docs/navrh-nabytek-na-miru.md` (etapa N2)
a na okno výkresu obkladu (`docs/navrh-ovladani-vykresu-obkladu.md`), ze kterého přebírá rozložení okna.

## 1. Co jsme zjistili (průzkum 2026-12-11)

| Program | Jak se skříň navrhuje | Co převzít |
|---|---|---|
| **Polyboard** (Wood Designer) | Nová skříň ze šablony (kvádr, L, rohová, volný tvar) → hotový korpus. Klik do vnitřního **objemu** (zmodrá) → přidat polici, příčku, dvířka, zásuvky; poloha poměrná nebo pevná od sousedního dílce; dělení vytvoří nové objemy. Šikmina úhlem, víc sklonů, výřez kolem trámu. Rozměry v panelu Vlastnosti – vnější i vnitřní světlost. | Dělení objemu, poměrná / pevná poloha, světlost, šikmina jako vlastnost skříně. |
| **Mozaik** | Čelo: Split svisle / vodorovně, Multi-Split na n; každý otvor má typ (otevřený, dvířka, pár dvířek, zásuvka, panel). Vnitřek „podle čela“ a „Lock to Split“. **Klik na kótu = přepsat číslo.** Náhled 2D / 3D a kusovník přímo v editoru. Uživatelé: rychlé, ale „cesty matou“. | Typ otvoru, kóty jako políčka, vnitřek svázaný s čelem. |
| **Vectorworks / interiorcad** | Čelo = mřížka sloupců a boxů; 1. klik sloupec, 2. klik box, Shift přidá; „stejné šířky“ jedním tlačítkem; zadaná šířka jednoho sloupce rozpočítá zbytek. | Výběr ve dvou úrovních, „srovnat na stejné“. |
| **Blum Cabinet Configurator** (web) | Police a příčky se **táhnou** s přichycením, prodlouží se k sousednímu dílci; kontrola kolizí; kusovník a výkresy. | Tah jen jako doplněk čísla, vždy s přichycením. |
| **SketchUp + OpenCutList** | Model z desek, doplněk z nich udělá kusovník a výkresy dílců; popisky v exportech se rozjíždějí. | Varování: dva oddělené nástroje = rozjeté výstupy. |
| **Archicad (Cadimage) / Revit Casework** | Objekt / rodina ovládaná dialogem, prostory a do nich dvířka / zásuvky; výrobní výkres z toho nejde. | Varování: jen dialog bez práce v pohledu. |
| **IKEA PAX** | Pevný postup korpus → dvířka → úchytky → vnitřek; chválí se jednoduchost a 3D náhled. | Krokový postup pro začátek, 3D vedle. |
| KD Max, Cabinet Vision, Pytha, imos | Málo doložené; stížnosti „moc kroků“, „skříň po uložení nejde upravit“ (KD Max); Pytha generuje vestavbu i pod šikminu klikem na stěnu. | Varování; skříň musí zůstat živá. |

Zdroje: wooddesigner.org (help centre: basic design, side slope), Mozaik online help (Product Editor),
app-help.vectorworks.net 2026 (Creating custom cabinets), blum.com (Cabinet Configurator), forums.sketchup.com,
cadimage.zendesk.com, ikea.com (PAX), woodweb.com (fóra). Ovládání Pythy, imos a Pro100 se ověřit nepodařilo.

**Hlavní poučení:** nikdo z dobrých programů nekreslí desky jednu po druhé. Uživatel **dělí prostor**
(přihrádky) a říká, co v přihrádce je – desky vzniknou samy. Kreslení volného dílce je až doplněk pro
nepravidelné věci. Čísla se píšou přímo do kót v pohledu, ne do dialogů.

## 2. Návrh – jak to bude fungovat

### 2.1 Otevření

- Dvojklik na skříň v půdorysu nebo ve 3D, tlačítko **Upravit v editoru** v info boxu skříně, nebo
  Obsah → Projekt → Nábytek. Okno je záložka jako výkres obkladu (víc skříní = víc záložek).
- Nová skříň: nástroj **Skříň** v půdorysu (dnes) → po umístění nabídne šablonu a otevře editor.

### 2.2 Rozložení okna

```
┌─ okno: [záložky] Editor skříně · A14 Úložný prostor ▾        podrobnost ▾   1:20 ▾   [Výkres atypu] ─┐
│ ┌──┐ ┌───────────────── Čelo (hlavní) ─────────────────┐ ┌─ Řez A ──┐ ┌─ Vlastnosti ─────────────┐ │
│ │⬉ │ │   ├──── 400 ────┼──── 420 ────┤   ← kóty-políčka │ │    ╱│    │ │ Přihrádka 2 · sloupec 1  │ │
│ │──│ │  ┌──────────────┬──────────────┐                 │ │   ╱ │    │ │ Šířka  [ 400 ] ⇔ rovnom. │ │
│ │╫ │ │  │      1       │              │ ┬               │ │  │  │    │ │ Výška  [ 650 ]           │ │
│ │═ │ │  ├──────────────┤      3       │ 650             │ │  │  │    │ │ Obsah [Police ×2      ▾] │ │
│ │▯ │ │  │ ░░░ 2 ░░░░░░ │  (dvířka)    │ ┴               │ └──────────┘ │ ─ Rozdělit ───────────── │ │
│ │☰ │ │  ├──────────────┤              │                 │ ┌─ Půdorys ┐ │ [Svisle] [Vodorovně] [n] │ │
│ │▭ │ │  │      4       │              │                 │ │ ▭▭▭▭▭▭▭  │ │ [Srovnat na stejné]      │ │
│ │──│ │  └──────────────┴──────────────┘                 │ └──────────┘ │ ─ Skříň ──────────────── │ │
│ │🔒│ │   └ sokl 80                                      │ ┌─ 3D ─────┐ │ 820 × 1500 × 280 vnější  │ │
│ └──┘ │  ┌──────────────────────────────────────┐        │ │  (otevřít│ │ šikmina: ze střechy 🔓   │ │
│      │  │ ╫ Dělit svisle – klik do přihrádky   │ ← štítek│ │  dvířka) │ │                          │ │
│      └──┴──────────────────────────────────────┴────────┘ └──────────┘ └──────────────────────────┘ │
│ ┌─ Dílce ──────────────────────────────────────────────────────────────────────────────────────────┐ │
│ │ poz. │ role          │ název        │ materiál     │ d × š × t        │ ks │ 🔒 │                │ │
│ │  1   │ korpus – bok  │ bok levý     │ LTD bílá     │ 1500 × 280 × 18  │ 2  │    │                │ │
│ └──────────────────────────────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

- **Uprostřed velký pohled na čelo** = pracovní plocha (Polyboard, Mozaik). Vpravo od něj tři malé pohledy
  pod sebou: **svislý řez** (místo řezu jde posunout), **půdorys** shora, **3D** (otáčení myší, přepínač
  *otevřít dvířka*). Klik na malý pohled ho prohodí s hlavním – pracovat jde v každém z nich (řez je
  potřeba pro hloubku polic a šikminu).
- **Vlevo svislý panel nástrojů** jako u výkresu obkladu (stejné ikony 32 px, bubliny, klávesy, štítek
  aktivního nástroje, po akci zpět Výběr, zámek nástroje L).
- **Vpravo panel Vlastnosti** podle výběru: přihrádka, dílec, víc dílců, nic (= celá skříň).
- **Dole seznam dílců** (dnešní seznam z info boxu, sbalitelný): klik na řádek vybere dílec ve všech
  pohledech; roli, název a materiál jde přepsat přímo v tabulce. Sloupec 🔒 ukazuje ručně upravené dílce.
- **Vpravo nahoře v záhlaví** tlačítko **Výkres atypu** – vytvoří nebo otevře list skříně (N2, kap. 3a
  návrhu nábytku) se třemi výřezy, kótami a legendou. Nic se nepřekresluje.

### 2.3 Přihrádky – hlavní způsob práce

- **Přihrádka** = vnitřní prostor korpusu mezi dílci. Celá skříň začíná jednou přihrádkou (nebo podle
  šablony). Přihrádky jsou **mřížka polí** (základ 18) – stejný mechanismus jako okno a prosklená stěna.
- **Výběr:** klik dovnitř = nejmenší přihrádka pod kurzorem (zmodrá jako v Polyboardu); **Tab** přepne na
  nadřazenou (sloupec → celá skříň), jako přepínání výběru v Revitu; Shift přidá další přihrádku. Klik do
  5 px od hrany dílce vybere **dílec** (přednost má dílec, jako dělicí čára ve výkresu obkladu).
- **Rozdělit:** nástroj Dělit (X, mezerník = svisle / vodorovně) a klik do přihrádky, nebo v panelu
  *Svisle / Vodorovně* + počet *n*. Vznikne příčka nebo police (fyzická deska) nebo jen **čelo bez desky**
  (dělení čela pro dvě dvířka nad sebou – „nulový dílec“ z Polyboardu).
- **Obsah přihrádky** (rozbalovací seznam v panelu, nebo nástroje vlevo):
  *otevřená · police × n (fixní / nastavitelné) · dvířka (levá / pravá) · pár dvířek · zásuvky × n ·
  šatní tyč · výplň (čelo bez otevírání)*. Desky, dvířka a značky otevírání se vytvoří samy.
- **Velikost přihrádek:** každá je buď **rovnoměrná** (dělí si zbytek), nebo **pevná** (číslo, ikona ⇔ /
  🔒 u kóty). Tlačítko *Srovnat na stejné*. Zadání jedné šířky rozpočítá zbytek mezi rovnoměrné (Vectorworks).
- **Vnitřek podle čela:** police a příčky se drží dělení čela (Mozaik „Lock to Split“) – posun dělení
  čela posune i desku za ním.

### 2.4 Kóty a čísla

- Kolem čela jsou **trvale řetězové kóty**: celková šířka / výška, sloupce, přihrádky, sokl. **Klik na číslo
  kóty = políčko** pro novou hodnotu (Enter potvrdí, Esc zruší); sousední rovnoměrné přihrádky se přepočítají.
- U vybraného dílce dočasné kóty k sousedním dílcům (jako dnes ve výkresu obkladu u dělicí čáry).
- **Tah myší** (police, příčka, hrana skříně) je doplněk: vždy s přichycením (k dílcům, k polovině, ke
  krokům 32 mm u nastavitelných polic) a s kótou, do které jde psát. Shift = bez přichycení.
- V panelu Skříň jdou zadat **vnější rozměry i vnitřní světlost**; dílce se dopočítají (Polyboard).

### 2.5 Volné dílce a ruční úpravy (nepravidelné konstrukce)

- Nástroj **Dílec** (R): tah obdélníku v kterémkoli pohledu = nový dílec (role podle výběru v panelu).
  Pro vybavení, které se do přihrádek nevejde (dolištování, lišta, deska přes dvě skříně).
- Dílec vytvořený z přihrádky jde upravit i ručně (úchopy, čísla); taková úprava dostane **zámek**
  (základ 16) a přestavba přihrádek ho nepřepíše. Zrušení zámku = dílec se vrátí k přihrádce.
- Šikmina: v panelu Skříň *ze střechy / ručně* (sklon, výška u čela a vzadu), ruční = zámek; v řezu
  i na čele se šikmina kreslí a jde za ni táhnout. Zaklopení šikminy = šikmý dílec (pokyn 2026-12-11).

### 2.6 Šablony na začátek

Po umístění nové skříně (nebo *Nová ze šablony* v editoru) výběr s obrázky: **skříň s dvířky**, **šatní
skříň** (tyč + police), **podkrovní** (šikmina ze střechy), **kuchyňská spodní / horní**, **vestavba mezi
stěny** (šířka a výška se vezmou z místa). Šablona je jen výchozí rozdělení přihrádek – skříň zůstává živá
a vše jde změnit (poučení z KD Max). Šablony jsou data v knihovně (jako typy), uživatel si uloží vlastní.

### 2.7 Pravidla, která platí jako všude v programu

- Každá akce je pojmenovaný příkaz s Undo a jde zadat přes AI (`cabinet.split`, `cabinet.setSpace`,
  `cabinet.setSpaceSize`, `cabinet.fromTemplate`, …; dotaz `cabinet.spaces`); krok ve scénáři AI.
- Editor je jen jiný pohled na tentýž model: změna v editoru je hned v půdorysu, 3D, seznamu i na výkrese.
- Grafika přes funkci grafiky a styl okna (podrobnost, měřítko); žádné pevné čáry.

## 3. Čemu se vyhnout (z průzkumu)

- Hluboké dialogy a „moc kroků“ (Cabinet Vision, Mozaik) → vše v pohledu a v jednom panelu vpravo.
- Skříň, kterou po uložení nejde upravit (KD Max) → šablona je jen začátek.
- Objekt jen přes dialog bez práce v pohledu (Revit, Cadimage).
- Oddělený modelář a kusovník (SketchUp + OpenCutList) → seznam dílců a výkres z jednoho modelu.
- Pevný rastr rozměrů (IKEA PAX) → na míru, rastr jen jako přichycení.

## 4. Rozhodl Code (k potvrzení)

1. Přihrádky se ukládají ve skříni jako strom dělení (mřížka polí, základ 18); dílce z nich se generují,
   ruční dílce a zamčené úpravy se ukládají zvlášť. Změna formátu → `SCHEMA_VERSION` +1, náhled
   `nahledy/nabytek`.
2. Tím se do N2 přesouvá z N3 „pomůcky police / dělení / čela“ a „zámek ručních úprav“; N3 zůstane tvar
   dílce z obrysu (zkosení, výřez, oblouk) a napojení dílců.
3. Přepínání výběru přihrádka → sloupec → skříň klávesou Tab (Revit), ne druhým klikem (Vectorworks) – druhý
   klik se v programu už používá pro úpravu.
4. Nastavitelné police se přichytávají po 32 mm (systém 32, běžný u výrobců kování); vypínatelné v panelu.
5. Výchozí měřítko editoru 1:20, podrobnost jemná (editor je pracovní, ne výkres).

## 5. Etapy (E = editor)

| Etapa | Obsah |
|---|---|
| **E1 – okno** | Záložka editoru, čelo + řez + půdorys + 3D, výběr dílce, panel Vlastnosti dílce a skříně, seznam dílců dole, kóty ke čtení, tlačítko Výkres atypu. |
| **E2 – přihrádky** | Strom přihrádek, výběr (klik, Tab, Shift), Dělit, obsah přihrádky, rovnoměrná / pevná velikost, kóty-políčka, vnitřek podle čela, zámek ručních úprav. |
| **E3 – pohodlí** | Tah s přichycením (32 mm), nástroj Dílec, šikmina v řezu tahem, šablony s obrázky, 3D s otevřenými dvířky. |

Každá etapa: příkazy + dotaz + krok AI, scéna `?ukazka=editor-skrine`, nápověda, přepínač `?flags=nabytek`.

## 6. Otázka pro uživatele – zodpovězeno 2026-12-11

Hlavní pracovní plocha: uživatel zvolil **velký pohled na čelo a vedle malé řez / půdorys / 3D (prohoditelné
klikem)** („Velké čelo + malé“). Tím je návrh schválený; etapy E1–E3 patří do N2 nábytku.
