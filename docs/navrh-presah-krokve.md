# Návrh: krokve v přesahu střechy (oprava PR1209-1)

Připomínka uživatele 2026-12-09 (`docs/fronta-pripominek.md`, PR1209-1): v řezu u okapu přesah „není
pokračování střechy, ale nějaká chyba“. Jde o **návrh bez programování**. Navazuje na
`docs/navrh-presah-strechy.md` (P1 + P2, hotovo 2026-12-01) a mění jeho bod 3 z „Rozhodl Code“
v `docs/STAV-strechy.md`. Kód přijde jako další balík po DS2, až uživatel návrh schválí.

## 1. Co je dnes špatně

Typ R1 má skladbu odspodu: SDK 13 – parozábrana 1 – **krokve s TI 200 (nosná)** – pojistná HI 1 –
kontralatě 40 – latě 40 – krytina 30. Referenční rovina střechy je spodní líc nosné vrstvy.

Dnešní pravidlo *auto* (P1): nad nosnou vrstvou pokračuje, **nosná vrstva a vše pod ní končí**. Krokve
v přesahu měl ukázat krov (generátor krovu). Výsledek v řezu u okapu:

```
         krytina, latě, kontralatě, HI ─────────────────────╲   pokračují
                                     ┃                      ╲
   krokve s TI (izolační šrafa) ═════┃   (prázdno)            ╲
                                     ┃═══════════════════════  podbití pod referenční rovinou
                           líc zdi ──┃
```

- Nosná vrstva je jedna „smíšená“ vrstva (krokve i izolace mezi nimi jedním materiálem). Pravidlo umí jen
  *celá pokračuje* nebo *celá končí*; to, že **krokve pokračují a izolace končí**, vyjádřit neumí.
- Bez krovu (to je běžné v DSP / DPS 1:50, krov se modeluje až pro tesaře) je mezi HI a podbitím 200 mm
  díra. Podbití je na správném místě (pod krokvemi), jen krokve chybí.
- I s krovem se díra může ukázat: řez obvykle vede mezi krokvemi a krokev za řezem zakryje obálka střechy
  (P1 bod 5: zakrývání v pohledu bere obálku včetně přesahu). Ověří se v etapě (bod 7).

## 2. Jak to vypadá v praxi

**Stavba (okap, izolace mezi krokvemi):** krokve leží na pozednici a pokračují přes líc zdi do přesahu
(případně s námětky). Tepelná izolace, parozábrana a SDK končí nad zdí, obvykle v rovině vnějšího líce
zateplení stěny, ukončené zarážkou (prkno, dřevovláknitá deska), aby obálka byla spojitá. Nad krokvemi
jde pojistná HI, kontralatě (větraná mezera), latě a krytina až k okapu. Zespodu **podbití** z prken nebo
palubek připevněné **na spodní líc krokví** (rovnoběžně), nebo vodorovné na podkladních latích, s větrací
mřížkou; na čele krokví čelní prkno, žlabové háky, okapní plech.
**Štít:** přesah nese **krajní (štítová) krokev** na vystrčených vaznicích / pozednicích; mezi ní a štítovou
zdí je dutina uzavřená shora laťováním s HI a zespodu podbitím štítu.

**Výkresy (české DSP / DPS, detaily výrobců):**
- Řez 1:50 kolmo k okapu kreslí krokev v přesahu jako **pás dřeva navazující na nosnou vrstvu** – čte se
  jako „krokev pokračuje“. Izolace končí svislou čarou nad zdí. Podbití přiléhá ke spodku krokví.
- Detail okapu 1:10 (ČVUT FA – Pozemní stavitelství IV, DEK – TOPDEK, Rockwool, Knauf) ukazuje totéž
  podrobněji: krokev proříznutá podélně (šrafa dřeva), izolace mezi krokvemi za ní, zarážka izolace,
  větrací mezera, podbití, čelní prkno.
- Řez rovnoběžně s okapem (přes štít) ukazuje krokve **příčně** – obdélníky; v přesahu štítu jen krajní
  krokev u čela, mezi ní a zdí prázdná dutina.

**Archicad:** složená střecha má jednu skladbu po celé ploše. Fórum Graphisoftu radí přesah modelovat
**zvlášť** (druhá střecha pro horní vrstvy, krokve jako trámy nebo komplexní profil, ořez SEO); nevýhoda
je ruční hlídání dvou prvků a napojení stěn. Krokve dělá doplněk Krov (Roof Maker) jako samostatné prvky.

**Revit:** skladba střechy (Edit Assembly) platí v celé ploše; zakončení okapu jen parametr **Rafter Cut**
(Plumb Cut / Two Cut – Plumb / Two Cut – Square) a **Fascia Depth**. Podbití je samostatný prvek **Roof
Soffit**, čelní prkno a žlab **Fascia / Gutter**. Ukončení izolace u zdi Revit neumí – obchází se druhou
střechou pro přesah nebo kresbou v detailu.

**Závěr:** ani Archicad ani Revit to v jednom prvku neumí; BIM-light už přesah po zónách má, chybí jen
třetí chování vrstvy: **„v přesahu jen krokve“**.

## 3. Návrh

### 3.1 Data – třetí volba „V přesahu“ u vrstvy

`WallLayer.overhang` (jen skladba střechy) dostane třetí hodnotu:

| Volba | Okap | Štít |
|---|---|---|
| *pokračuje* | vrstva celá do přesahu | celá do přesahu |
| **jen krokve** (nové) | vrstva pokračuje **materiálem krokví** (pás po celé šířce) | jen **krajní krokev** u čela přesahu (pás šířky krokve), mezi ní a zdí dutina |
| *končí u stěny* | končí na hranici přesahu | končí na hranici |

- **Auto:** nad nosnou vrstvou *pokračuje*, **nosná vrstva *jen krokve***, pod nosnou *končí u stěny*.
  Platí pro R1, R2 (krokve s TI) i R3 (studená střecha, nosná vrstva Dřevo 160 – v přesahu štítu je
  ve skutečnosti také jen krajní krokev).
- **Materiál krokví v přesahu:** nová volitelná vlastnost vrstvy `overhangMaterialId`. Bez hodnoty:
  materiál vrstvy, když je kategorie *Dřevo*; jinak materiál **Dřevo** projektu (knihovna střech ho
  zakládá). Smíšená vrstva „Krokve s tepelnou izolací“ tedy v přesahu bez nastavování přejde na Dřevo.
- **Šířka krajní krokve** (štít): typ střechy `overhang.rafterWidth`, výchozí **80 mm**. Má-li střecha krov
  s krokvemi, bere se šířka typu krokví krovu (model má přednost před číslem v typu).
- Hranice přesahu, odsazení a podbití se nemění. Podbití rovnoběžně už dnes leží pod referenční rovinou,
  tedy **přesně pod krokvemi** – po opravě na ně přiléhá bez mezery. Vodorovné podbití okapu zůstává
  (trojúhelník mezi ním a krokvemi je dutina jako ve skutečnosti).
- Vývojová fáze: žádná migrace; jen `SCHEMA_VERSION` + 1. Uložené *auto* se přepočítá samo.

### 3.2 Náčrt – řez okapem po opravě

```
                          ╱ krytina, latě, kontralatě, pojistná HI
                        ╱╱
       krokve s TI ═══╗╱╱╱╲
       (izol. šrafa)  ║ krokev v přesahu (šrafa dřeva) ╲
   parozábrana, SDK ══╝════════════════════════════════  podbití (rovnoběžně)
                     ┃┃
             zeď     ┃┃← líc zdi = hranice přesahu (± odsazení)
```

### 3.3 Náčrt – řez přes štít (rovnoběžně s okapem)

```
   krytina … pojistná HI ════════════════════╗  ← pokračují k čelu
   krokve s TI ════════╗   dutina      ┌──┐  ║
   parozábrana, SDK ═══╝               │kk│  ║  kk = krajní krokev (pás šířky krokve)
                     ┃ štítová zeď ════╧══╧══╝  podbití štítu
```

### 3.4 Výstupy

- **Řez:** okap – pás krokve se šrafou dřeva navazuje na nosnou vrstvu; mezi izolací a dřevem svislá čára
  (konec izolace). Štít – krajní krokev proříznutá jako obdélník, dutina bez výplně (uzavřou ji čáry HI,
  podbití a zdi). Proříznuté pásy používají stejný styl vrstev jako zbytek střechy (pero, šrafa přes
  grafiku, základ 11).
- **Pohled a zakrývání:** obálka střechy pro zakrývání v přesahu = HI až podbití; dutina štítu
  nezakrývá. Krokve krovu za řezem musí být vidět (bod 7 etapy).
- **3D:** stejná tělesa: na okapu deska ze dřeva přes celou šířku (zespodu ji kryje podbití, na čele
  vypadá jako čelní prkno), na štítu pás krajní krokve. Má-li střecha krov, tělesa vrstvy a trámy krovu se
  překrývají stejně jako dnes v ploše střechy (krokve krovu uvnitř vrstvy s izolací) – nic nového.
- **Popis skladby:** v přesahu okapu „… pojistná HI 1, krokve – Dřevo 200“, v přesahu štítu „… pojistná
  HI 1, krajní krokev 80 / dutina“. Bod mimo přesah beze změny. Strop podkroví napojený na střechu
  (`slab-roof/zone.ts`) leží uvnitř hranice, popis nad ním se nemění; zóna jen musí umět vrátit i jiný
  materiál vrstvy v přesahu.
- **Výkazy:** krokve v přesahu nejsou plocha izolace (izolace jen uvnitř hranice). Výkaz střech po
  zónách je P3 – sloupec „plocha izolace“ a „plocha přesahu“ tam vezmou novou zónu. Délky a kusy krokví dál
  jen z krovu (Kusovník krovu).
- **IFC:** tělesa vrstev po zónách (Brep) jako dnes; pás krokví v přesahu s materiálem Dřevo uvnitř `IfcRoof`.
  Žádné `IfcMember` – skutečné prvky krovu exportuje krov.
- **Vikýř** (střecha napojená na jinou střechu): přesah po zónách zatím nemá (P1 bod 6); oprava se ho
  netýká a otevřený bod zůstává.

### 3.5 Jádro (pro programátora)

- `roof-overhang/clips.ts`: `layerOverhang` vrací i `'rafters'`; ořez vrstvy „jen krokve“ dá **vnitřní díl**
  (původní materiál, jako *končí*) a **díly v přesahu**: okap = rozdíl s vnitřkem rozložený na disjunktní
  konvexní kusy (pro hranu i: vně hrany i a uvnitř hran před ní), štít = pás mezi čelem přesahu
  a rovinou posunutou o šířku krokve dovnitř. Novou logiku dát do `roof-overhang/rafters.ts` (clips.ts má
  114 řádků).
- `roof-overhang/zone.ts`: místo „první vrstvy“ vrátit seznam vrstev v přesahu i s materiálem a druhem
  (okap / štít) – použije popis skladby a `slab-roof/zone.ts`.
- `roof/section.ts`: dutina štítu se do zakrývání nebere; krokve krovu za řezem ověřit.
- Příkazy: `roofType.setLayerOverhang` přijme `rafters` a volitelný `materialId`; `roofType.setOverhang`
  přijme `rafterWidth`. Dotaz `roof.overhang` vrátí u vrstev chování (i auto → skutečné) a materiál
  v přesahu – AI vidí totéž co uživatel (základy 6, 15). Editor typů › Střechy: volba *jen krokve*, materiál
  v přesahu, šířka krajní krokve.

## 4. Rozhodl Code (k potvrzení)

1. Nové chování vrstvy **jen krokve**; auto u nosné vrstvy = jen krokve (nahrazuje P1 bod 3 „nosná končí,
   krokve ukáže krov“). Důvod: bez krovu (běžný stav v DSP) jinak vzniká díra.
2. Na okapu pás dřeva po celé šířce (konvence řezu 1:50 i detailu – krokev podélně); na štítu jen krajní
   krokev u čela, jinak dutina (řez krokve příčně).
3. Materiál v přesahu: vlastní, jinak materiál vrstvy kategorie Dřevo, jinak Dřevo projektu.
4. Šířka krajní krokve: krov, jinak typ střechy (výchozí 80 mm).
5. S krovem se nic neskrývá – tělesa vrstvy a trámy se překrývají jako dnes v ploše.
6. Zakončení čela krokve dál podle úhlu okapu střechy (svislý / kolmý / vodorovný, obdoba Revit Rafter
   Cut). Čelní prkno a žlab zůstávají v P3.
7. Bez migrace (vývojová fáze), `SCHEMA_VERSION` + 1.

## 5. Etapa

**P4 – krokve v přesahu** (jeden **balík**, větev `nahled`): jádro (`rafters.ts`, zóna, řez, 3D, IFC,
popis skladby), příkazy a dotaz, editor typů, nápověda `docs/napoveda/prvky/presah-strechy.md`, scéna
`presah-strechy` (okap i štít, bez krovu a s krovem) a `dum`, krok ve scénáři AI, e2e řez okapem.
Odhad ~300–400 řádků kódu včetně testů, jedna session.
**Model a effort:** Opus 5.5, střední effort (geometrie rozkladu přesahu a štítu, napojení na řez a zóny);
UI a nápověda by zvládl i Sonnet, ale dělit balík nemá smysl.

Testy (název začíná „navrh-presah-krokve N: …“):
1. auto: nad nosnou pokračuje, nosná jen krokve, pod nosnou končí (R1, R2, R3);
2. okap: mezi spodkem HI a horním lícem podbití v přesahu není mezera (součet těles = celá výška);
3. okap: materiál krokví v přesahu = Dřevo; vlastní materiál má přednost;
4. štít: pás šířky 80 mm u čela, s krovem šířka typu krokví;
5. popis skladby v přesahu okapu a štítu;
6. řez: svislá čára konce izolace v hranici přesahu, šrafa dřeva v přesahu;
7. pohled: krokev krovu za řezem v přesahu je vidět;
8. AI: `roofType.setLayerOverhang` s `rafters` a `roof.overhang` vrátí skutečné chování.

## 6. Zdroje

- ČVUT FA, Pozemní stavitelství IV – Šikmé střechy, konstrukční řešení detailů:
  https://www.fa.cvut.cz/studium/predmety/pozemni-stavitelstvi-iv/prednasky/psiv_2021_06-sikme-strechy-konstrukcni-reseni-detailu.pdf
- DEK, Šikmé střechy (TOPDEK): https://www.dek.cz/data/docs/publikace/sikme_strechy-TOPDEK_leden_2012.pdf
- Rockwool, CAD detaily šikmé střechy: https://www.rockwool.com/syssiteassets/rw-cz/dokumenty/cad-detaily/rw-detaily-sikme-strechy.pdf
- Knauf, CAD detaily zateplení mezi krokvemi: https://knauf.com/cs-CZ/reseni/strechy/sikme-strechy/zatepleni-krokve/cad-detaily/standardni-zatepleni-sikme-strechy
- Autodesk Revit – Change the Eave Cut (Rafter Cut, Fascia Depth):
  https://help.autodesk.com/cloudhelp/2023/ENU/Revit-ArchDesign/files/GUID-AAEDDF4E-C84B-4DEF-90CF-B38480AFEA31.htm
- Autodesk Revit – Adding Roof Fascia: https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-AC61490D-F98E-481F-8779-FC14AF912E95.htm
- Graphisoft Community – Roof and rafter: https://community.graphisoft.com/t5/Modeling/Roof-and-rafter/td-p/225203
- Graphisoft Community – Modeling Eaves: https://community.graphisoft.com/t5/Modeling/Modeling-Eaves/td-p/293861

## 7. Otázka pro uživatele – rozhodnuto

Na **okapu** kreslit krokev v přesahu jako **pás dřeva** (krokev podélně, jako v detailu – doporučuji), nebo
jako **dutinu s krokví v pohledu** (řez mezi krokvemi, slabé pohledové čáry bez šrafy)?

**Rozhodnutí uživatele 2026-12-09: pás dřeva.** Návrh schválen, implementace = balík P4 po DS2.
