# Návrh: přesah střechy jen z části skladby (okap a štít)

Úkol uživatele 2026-12-01: „U stěny končí třeba izolace a spodní části konstrukce a dále do přesahu
pokračuje už jenom podbití a krytina. To samé pro přesah přes štít domu.“ Jde o **návrh bez programování**.

## 1. Jak se to dělá jinde

- **Archicad:** střecha má jednu složenou skladbu po celé ploše. Zúžený přesah se proto obvykle modeluje
  **dvěma střechami nad sebou**: plná skladba končí u líce zdi a tenká střecha (krytina, latě, pojistná fólie)
  jde až do přesahu. Podbití se kreslí zvlášť (deska, střecha nebo profil). Obě střechy se musí ručně
  hlídat: sklon, hřeben a přesah. Ve výkazech jsou to dva prvky.
- **Revit:** podobně. Skladba střechy (Edit Assembly) platí v celé ploše. Podbití je samostatný prvek
  **Roof Soffit**, čelní prkno a okap jsou **Fascia / Gutter** (profily tažené po hraně). Izolace ukončená
  u zdi se řeší druhou střechou nebo ručně v detailu.
- **Stavební praxe (šikmá střecha s podkrovím):**
  - **Okap:** krokve leží na pozednici a pokračují do přesahu (s námětky). Nad nimi zůstávají pojistná
    hydroizolace, kontralatě, latě a krytina. **Tepelná izolace, parozábrana a SDK končí u líce stěny**
    (nad pozednicí, kde navazují na zateplení stěny). Zespodu je **podbití**, rovnoběžné s krokvemi nebo
    vodorovné, s větrací mřížkou.
  - **Štít:** přesah nese **krajní krokev** (štítová krokev) na vystrčených vaznicích, pozednicích nebo
    hřebeni. Skladba nad ní je stejná jako nad okapem. Zespodu je podbití štítu, na čele čelní prkno.

## 2. Doporučení: jedna střecha, vrstvy po zónách

Žádné dvě střechy. Přesah je **zóna téže střechy se zúženou skladbou**, dopočítaná z modelu (základ 4) stejným
mechanismem jako zóna nad napojeným stropem (`slab-roof/`). Vrstva skladby se ořízne svislou rovinou
na hranici přesahu, další vrstvy pokračují dál.

### Co uloží uživatel

- U **každé vrstvy skladby střechy** volba **„V přesahu“**: *pokračuje* / *končí u stěny*. Výchozí podle
  polohy vůči nosné vrstvě (krokvím):
  - nad nosnou vrstvou pokračuje: pojistná hydroizolace, kontralatě, latě, krytina;
  - nosná vrstva a vše pod ní končí: krokve s izolací, parozábrana, SDK.
- Krokve samotné do přesahu jdou jako **prvky krovu** (generátor krovu je tam už dnes, včetně krajní
  krokve v přesahu štítu). Vrstva „krokve s tepelnou izolací“ tedy končí u stěny a v přesahu jsou vidět
  krokve z krovu.
- U **typu střechy** zvlášť **Podbití okapu** a **Podbití štítu**: materiál, tloušťka a poloha
  (*rovnoběžně s krokvemi* = pod krokvemi, nebo *vodorovně* od líce zdi k čelu přesahu). Podbití není
  vrstva skladby, protože v ploše střechy není a jinak by posunulo ostatní vrstvy.

### Kde se zóna počítá

- **Hranice přesahu** je svislá rovina nad **referenční čárou** hrany střechy. Ta je dnes v BIM-light
  vnější líc zdi (pozednice), takže vazbu na stěnu není potřeba nic přidávat. Volitelně **odsazení hranice**
  (± mm), třeba když izolace končí na vnitřním líci zateplení.
- Platí pro **okap** (hrana se sklonem) i **štít** (hrana štítu). U polovalby pro obě části.
- Výpočet: tělesa vrstev roviny (`roof/solids.ts`) dostanou ořez poloprostorem jako u stropu. Vrstvy
  „končí“ se oříznou na hranici, vrstvy „pokračuje“ zůstanou celé. Podbití je těleso mezi hranicí
  a čelem přesahu.

### Náčrt – řez okapem

```
                         ╱ krytina, latě, kontralatě, pojistná HI  (pokračují do přesahu)
                       ╱╱
          krokve s TI ╱╱╱   ← končí na hranici (svisle nad lícem zdi)
     parozábrana, SDK╱╱╱
   ─ ─ ─ ─ ─ ─ ─ ─ ─┃╱╱───────────────╲
                    ┃ krokev z krovu    ╲  přesah
   vnitřek  [zeď]   ┃═══════════════════  podbití (rovnoběžně / vodorovně)
                    ┃ pozednice
                    ┃← líc zdi = referenční čára = hranice přesahu
```

### Náčrt – řez štítem (kolmo na hřeben)

```
   krytina … pojistná HI ═══════════════════╗  ← pokračují až k čelu
   krokve s TI, parozábrana, SDK ═══╗       ║
                                    ║ krajní krokev (krov) v přesahu
                       štítová zeď ┃═══════  podbití štítu
                                   ┃← líc štítu = hranice
```

### Ve výstupech

- **Řez a pohled:** v přesahu jen zbylé vrstvy, krokve z krovu a podbití. Izolace končí čistě svisle
  u líce zdi, bez čáry mezi stejnými materiály (jako u stropu).
- **3D:** stejná tělesa. Čelo přesahu je svislé, kolmé nebo vodorovné jako dnes (úhel řezu okapu).
- **Výkazy:** plocha střechy po vrstvách a zónách (krytina včetně přesahu, izolace jen nad vnitřkem),
  **plocha podbití** okapu a štítu (pro tesaře a klempíře). Výkaz střech je dnes otevřený bod; přesah
  do něj přidá sloupce.
- **IFC:** roviny střechy jako tělesa po vrstvách (Brep), stejně jako u stropu. Podbití jako `IfcCovering`
  (CEILING / pod přesahem) s hostitelem střechou.
- **Popis skladby** v přesahu ukáže jen zbylé vrstvy a podbití.

## 3. Alternativy

- **A – Druhá skladba pro přesah (Archicad / Revit styl „skladba zóny“):** typ střechy má vedle hlavní
  skladby ještě *skladbu přesahu* (vlastní vrstvy, podbití uvnitř). Je to volnější (jiné materiály
  v přesahu), ale dvě skladby se musí ručně držet v souladu (stejná krytina, stejné výšky vrstev).
  Doporučuji ji jen jako pozdější rozšíření, pokud příznak u vrstvy nebude stačit.
- **B – Dvě střechy nad sebou (jak to dělal Archicad):** nic nového v jádře, ale dva prvky, ruční hlídání
  sklonů, přesahů a hřebenů a dvojí výkazy. **Nedoporučuji.**

## 4. Etapy

1. **P1 – okap a štít:** volba „V přesahu“ u vrstvy (výchozí podle krokví), ořez těles, řez, 3D, IFC,
   popis skladby, scéna `presah-strechy`, AI příkaz a dotaz, migrace (doplní výchozí hodnoty).
2. **P2 – podbití:** podbití okapu a štítu u typu střechy (rovnoběžně / vodorovně), 3D, řez, IFC `IfcCovering`.
3. **P3 – výstupy:** výkaz střech s plochami po zónách a podbitím. Volitelně čelní prkno a okapní žlab
   jako profil po hraně (Revit Fascia / Gutter).

## 5. Otázky pro uživatele (nejvýš 5)

1. Má hranice přesahu ležet na **vnějším líci zdi** (dnešní referenční čára), nebo jinde, třeba na líci
   nosného zdiva pod zateplením?
2. Podbití výchozí **rovnoběžně s krokvemi**, nebo **vodorovně** (vodorovné podbití okapu)?
3. Vrstva „krokve s tepelnou izolací“ je dnes jedna vrstva. Stačí, že v přesahu končí a krokve jsou vidět
   z krovu? Nebo ji rozdělit na krokve + izolaci, aby šly krokve do přesahu i bez krovu?
4. Má mít přesah přes **štít** stejné vrstvy jako okap, nebo jinou volbu (třeba bez kontralatí)?
5. Začít **P1 bez podbití**, nebo rovnou P1 + P2 najednou?
