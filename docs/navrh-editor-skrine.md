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

## 7. E4 – police, deska na stěnu, prosklená dvířka, výřezy, hloubka zásuvky (návrh 2026-12-13, ke schválení)

Připomínky uživatele 2026-12-13. Chyba „zeslabená deska korpusu nejde zarovnat“ je opravená zvlášť (drobnost).

### 7.1 Praxe (průzkum)

- **Čela** (Imos, Corpus, Cabinet Vision, Mozaik): čelo má model – plné, rámové (svislé a vodorovné vlysy, výplň
  sklo v drážce) nebo celoskleněné. Hliníkové rámy 19–45 mm. Sklo = světlost rámu + drážka. Celoskleněná
  dvířka z kaleného skla 4–6 mm na závěsech na sklo (Blum, Salice, Häfele).
- **Výřezy**: v Chief Architectu, Winneru (Compusoft) i Mozaiku dřez nebo umyvadlo vložené na skříňku desku
  vyřízne sám. V Revitu rodina řeže hostitele dutinou (void), v Archicadu objekt ořízne desku. Častá chyba:
  výřez podle obrysu včetně lemu, proto **rozměr výřezu = údaj typu**, menší než obrys.
- **Skříňka pod umyvadlo** (Blum): kratší zásuvka nebo zásuvka do U kolem sifonu, bez zad nebo záda
  s výřezem, nahoře místo stropu dvě nosné lišty. Délka výsuvu po 50 mm.
- **Police**: nástěnná na konzolích, plovoucí na skrytém kování (trny do zdi, deska 25–40 mm), korpus bez zad.
  Průhyb hlídá pravidlo rozpětí (např. DTD 18 mm do ~800 mm pod knihami).
- **Věšáková stěna**: deska na skryté liště na stěně, na ní lepené zrcadlo, háčky, věšáková lišta, polička.

### 7.2 Návrh

1. **Police** jsou nové šablony skříně (2.6): *police nástěnná*, *police plovoucí* (35 mm) a *korpus bez zad*.
   Je to skříň bez korpusu, jen z dílců, takže editor, kóty, legenda a 3D platí beze změny.
   - Uchycení je **kování** v novém seznamu skříně `fittings`: konzole (2 ks na polici, další od rozpětí 800 mm,
     100 mm od konců) a skryté kování (trny). V pohledu se kreslí jako značka, v legendě jako řádek kování.
   - Bez zad: dno a strop jdou do plné hloubky (dnes zůstane mezera po zádech).
   - Průhyb je jen hláška. Rozpětí mezi podporami nad limit tabulky (DTD 18: 800, DTD 25: 1000, MDF 19: 750,
     masiv 20: 900, sklo 8: 600 mm) → „Police d3: rozpětí 1 100 mm, pro DTD 18 doporučeno do 800 mm“.
     Tabulka jsou data, jde upravit.
2. **Deska na stěnu**: šablona s jedním svislým dílcem (nová role *obkladová deska*, 18 mm), skryté zavěšení na
   liště.
   - Doplňky jako kování `fittings`: háček (počet, rozteč, výška), věšáková lišta (délka, výška), úchyt zrcadla.
   - Polička je obyčejný dílec. Zrcadlo je dílec s novou rolí *zrcadlo* (4 mm, materiál zrcadlo) nalepený
     na desku, nová role *sklo* je pro skleněné police.
   - Háčky a lišta jsou ve 3D malá tělesa jako úchytky.
3. **Prosklená dvířka** jsou vlastnost čela přihrádky `glazing` (jako pant a úchytka, platí pro všechna čela
   přihrádky).
   - `frame`: šířka svislých a vodorovných vlysů zvlášť (výchozí 60 / 60), druh skla (čiré, satinato, kouřové,
     reflexní), tloušťka skla 4. V legendě se dvířka rozpadnou na 2 + 2 vlysy (materiál dvířek) a sklo
     (světlost + 2 × 8 mm drážka).
   - `frameless`: dvířka jsou jeden dílec role sklo, tloušťka 6, v legendě kování *závěs na sklo* (počet
     jako u pantů).
   - Kresba: v pohledu obrys a vnitřní hrana rámu, sklo položkou grafiky *sklo* (jako u oken). V řezu rám
     v tloušťce dvířek a sklo v ose. Ve 3D průhledné sklo materiálem.
4. **Výřezy** jsou jeden mechanismus (základ 19): dílec dostane `cutouts` – obdélník se zaoblením, kruh
   nebo ovál v rovině desky, průchozí.
   - **Ruční**: nástroj *Výřez* v editoru (tah na dílci, čísla v panelu) a pomůcka *výřez pro sifon*
     (v zádech nebo polici, podle osy odpadu).
   - **Od předmětu**: nové šablony zařizovacích předmětů (`kind: 'fixture'`, navazuje na
     navrh-volny-nabytek 4.6) – dřez a umyvadlo na desku nebo zápustné, a varná deska. Typ nese rozměr
     výřezu. Předmět vložený na desku se přichytí na horní líc a výřez je s ním svázaný (`source`): posun
     předmětu posune výřez, smazání předmětu výřez smaže (kontrola celistvosti).
   - **Pracovní deska** je nová role (38 mm), zatím dílec jedné skříně.
   - Šablona *skříňka pod umyvadlo*: nosné lišty místo stropu, bez zad, horní zásuvka zkrácená.
   - Kresba: obrys výřezu v pohledu a půdorysu, ve 3D otvor v hranolu desky. V legendě poznámka k dílci
     („výřez 560 × 490, R10“).
5. **Hloubka zásuvky** je vlastnost přihrádky `drawerDepth` (délka výsuvu 250–650 po 50 mm, chybí = podle
   hloubky jako dnes). Hlubší, než se vejde, příkaz odmítne česky. Kótuje se v řezu.

Každá část dostane příkaz (`cabinet.setFitting`, `cabinet.setGlazing`, `cabinet.addCutout` / `removeCutout`,
`cabinet.setSpace drawerDepth`), dotaz pro AI a krok ve scénáři AI.

### 7.3 Formát dat a přepínač

Nové role (sklo, zrcadlo, obkladová deska, pracovní deska), `Cabinet.fittings`, `Board.cutouts`,
`CabinetSpace.glazing` a `drawerDepth` a šablony předmětů s výřezem. Je to změna formátu, takže každá
etapa jde do náhledu `nahledy/nabytek-e4` a při sloučení `SCHEMA_VERSION` +1 nad main. Nástroje a panely jsou
za přepínačem `?flags=nabytek-e4`, ukázka `?ukazka=nabytek-e4` (koupelna a kuchyňská linka).

### 7.4 Etapy

| Etapa | Obsah | Odhad |
|---|---|---|
| E4a | hloubka zásuvky, korpus bez zad do plné hloubky | ½ dne |
| E4b | police a deska na stěnu: šablony, kování `fittings`, role sklo a zrcadlo, hláška průhybu | 1–1½ dne |
| E4c | prosklená dvířka (rám, bez rámu), kresba, 3D, legenda | 1 den |
| E4d | ruční výřezy (data, nástroj, kresba, 3D, legenda), výřez pro sifon | 1 den |
| E4e | dřez, umyvadlo a varná deska s výřezem, pracovní deska, šablona pod umyvadlo | 1–1½ dne |

### 7.5 Rozhodl Code (k potvrzení)

1. Police a deska na stěnu jsou skříň bez korpusu (šablona), ne nový prvek – jeden mechanismus dílců.
2. Háčky, konzole a lišty jsou kování (jako úchytky a tyč), ne dílce; zrcadlo a sklo jsou dílce.
3. Rámová dvířka: vlysy v legendě zvlášť (truhlářský kusovník). Hliníkový rám je jen jiný materiál vlysů.
4. Výřez od předmětu má rozměr z typu předmětu, ne z jeho obrysu (lem leží na desce).
5. Hloubka zásuvky platí pro celou přihrádku (všechny zásuvky v ní stejně).

### 7.6 Otázka pro uživatele

**Má být kuchyňská pracovní deska samostatný prvek přes víc skříněk** (jako v Archicadu a Revitu: jedna
deska se natáhne podle skříněk pod ní, přesah a spáry se nastaví) **, nebo stačí deska jako dílec jedné
skříně s ručním rozměrem?** Návrh počítá s dílcem, protože je rychlejší (E4e). Samostatný prvek by přidal
asi 1–2 dny.
