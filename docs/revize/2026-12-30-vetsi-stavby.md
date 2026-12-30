# Zkušební stavby 10 a 11 – bytový dům a složitý půdorys (2026-12-30)

Vymyšlené stavby, míry spočítané ručně předem. Navazuje na `2026-12-30-vykresy.md` (stavba 9).

**Jak se stavělo.** Zdi, desky, okna, schodiště a místnosti jsou založené příkazy programu na přesné souřadnice
(stejné příkazy volá myš). Myší a klávesnicí v prohlížeči: obvod domu čísly z klávesnice, duplikace a vkládání
podlaží, přepínání pohledů, mazání schodiště, výběr, tah příčky, pokus o seskupení, uložení, otevření a export
PDF. Kreslení myší prošly stavby 1–9.

## Stavba 10 – bytový dům

24 × 14 m, 1.PP + 5 NP po 3 m, čtyři byty na patře (zrcadlené), dvouramenné schodiště, výtahová šachta 2 × 2 m,
čtyři instalační šachty s předstěnou, balkony 2,6 × 1,5 m, plochá střecha s atikou 600 mm. Celkem 169 stěn a
desek, 140 oken a dveří, 94 místností.

| Kontrola | Ručně | Program |
|---|---|---|
| Obývací pokoj 5,2 × 6,55 | 34,06 m² | 34,06 |
| Ložnice 4,075 × 2,7 | 11,00 m² | 11,00 |
| Koupelna 1,875 × 3,2 | 6,00 m² | 6,00 |
| Předsíň 2,075 × 3,725 | 7,73 m² | 7,73 |
| Byt celkem | 58,79 m² | 58,79 |
| Po posunu příčky o 300: obývací / ložnice / koupelna | 35,96 / 10,19 / 5,04 | 35,96 / 10,19 / 5,04 |

Obývací pokoj po posunu má 36,03 m² bez 0,07 m² šachty: otvor ve stropě zůstal na místě a zasahuje do pokoje.

### Opravené chyby

| Č. | Co bylo špatně | Teď |
|---|---|---|
| 10-1 | Kopie podlaží přečíslovala místnosti podle bytů „1A.01“ na pořadí „2.01, 2.02…“. | „2A.01“, stejně „101“ → „201“; i při vložení na jiné podlaží. |
| 10-2 | **V 5.NP klik na schodiště vybral schodiště ze 4.NP pod ním a Delete ho tam smazal.** Totéž zábradlí. | Klik bere prvek otevřeného podlaží, spodní až pak. |
| 10-3 | Zdi a příčky posledního patra prostupovaly plochou střechou až na její povrch (3D, řez). | Střecha s nosným jádrem na nich leží jako strop. Atika ji dál ořízne. |
| 10-4 | Kopie skupiny na jiná podlaží číslovala místnosti jako zdrojové patro (3.NP = „2.03“). | Čísla cílového podlaží; po změně typického patra zůstanou, i ručně přepsaná. |
| 10-5 | Výkazy řadily podlaží podle abecedy: 1.NP, 1.PP, 2.NP. | Podle výšky, suterén první. |

### Změna typického podlaží

- **Duplikované podlaží** je samostatné, změna se do ostatních nepřenese (stejně Revit i Archicad).
- **Skupina „Typické podlaží“** zkopírovaná na 3.–5. NP změnu přenáší. Posun příčky se projevil ve všech čtyřech
  patrech za 146 ms a program to oznámil. Výměna 8 oken 1500 × 1500 ve 2.NP
  za trojdílná 2100 × 1800 (dodatečně na vývojovém webu) změnila okna ve všech čtyřech patrech, celkem 32, za 161 ms.
  1.NP mimo skupinu zůstalo. Jedno Zpět vrátí všechna, výpis oken i čistá plocha fasády 2.NP (52,38 m²) sedí.
  Francouzské okno na parapet 900 mm program správně odmítne, nevejde se pod vršek stěny.

### Rychlost (zkušební sestavení, ne web)

| Úkon | Čas |
|---|---|
| Duplikovat podlaží | 264–344 ms |
| Přepnout podlaží | 99–133 ms |
| Pohled na fasádu (první kresba) | 402–502 ms |
| Řez celým domem | 151 ms |
| Otevřít 3D (než okno odpoví; vykreslení modelu dobíhá) | 341 ms |
| Tah příčky | medián 17 ms na snímek, nejdelší 21 ms |
| Kontrola modelu | 11 ms |
| Uložit (375 kB) | 10–11 ms |
| PDF, 12 výkresů A3 | 6,8 s |

## Stavba 11 – dům do L

Obrys (0,0) – (12,0) – (14,3) – (14,7) – (7,7) – (7,12) – oblouk se vzepětím 1,4 m – (0,12). Zdivo 300, podlahy
±0 a +0,6 m, střecha 35° a 45° s úžlabím, garáž 6 × 4 m o 300 mm níž za dilatací 50 mm, terasa.

| Kontrola | Ručně | Program |
|---|---|---|
| Vnitřní plocha bez příčky | 121,65 m² | 121,65 |
| Obě místnosti po vložení příčky | 120,85 m² | 85,08 + 35,76 |
| Zdivo domu + garáže | 45,263 + 15,228 = 60,491 m³ | 60,491 |
| Zdivo domu dotažené ke střeše | 49,39 m³ (součet po 20 mm) | 49,37 |
| Hřeben 35° / 45° nad okapem | 2,451 / 3,500 m | 2,451 / 3,500 |
| Úžlabí | 4,926 m | 4,926 |
| Roviny střechy J / S / Z / V | 56,50 / 35,15 / 47,03 / 34,90 m² | 56,50 / 35,14 / 47,03 / 34,90 |
| Nejvyšší bod v řezech a pohledech | +4,780 / +6,440 / +6,940 | stejně |

**Bez chyby.** Zdi u dilatace se samy nespojily, kontrola modelu nic nehlásí. Místnost nad půlpatrem a garáž potřebují
ručně zadat výšku podlahy a vršek, potom sedí i objem (85,83 a 49,57 m³).

## Náhled `nahledy/kresba-stavby` proti dnešnímu `main`

- Náhled jsem zkusmo sloučil s dnešním `main` včetně oprav 10-1 až 10-5. Mění **270 kreseb, přesně těch 270**, které
  měnil už proti svému výchozímu stavu. **Žádná nepřibyla:** po sloučení uživatel uvidí jen čtyři popsané změny.
- Web náhledu je ale starší než `main` a opravy od té doby v něm nejsou. Z 270 kreseb změnil 19 i `main`: ukázky atika,
  odvodnění, skupiny a půdorysy podhledů. Rozdíly proti vývojovému webu v nich proto nejsou jen ze čtyř změn.
- Při sloučení je jeden konflikt v kódu, `commands/dimension/whole-wall.ts`: vzít `step = totalStep(…)` z `main` a nechat
  `spaced` z náhledu. Zlaté snímky přegenerovat.

## Návrhy (nestavěno)

1. **Zábradlí balkonu ve skupině.** Typické podlaží s balkony přes Ctrl+A a Ctrl+G seskupit nejde: „Zábradlí jde do
   skupiny jen se schodištěm“. Musí se vynechat a do pater dodělat zvlášť. Pro bytové domy nejdůležitější návrh.
2. **Ctrl+A bere i schodiště ze spodního podlaží**, které je v půdorysu vidět; Delete by ho smazal. Návrh: jen prvky
   otevřeného podlaží.
3. **Výkaz ploch po bytech.** Výpis místností má mezisoučty po podlažích, ne po bytech. Návrh: údaj Byt u místnosti
   (změna formátu dat).
4. **Šachta vázaná na příčku**, nebo aspoň upozornění, že otvor ve stropě zasahuje do pokoje.
5. **Výška podlahy místnosti z desky**, která podle ní vznikla; dnes se zadává dvakrát.

## Co jsem nezkoušel

- Jiné 1.NP: má stejné byty jako typické patro, jen není ve skupině.
- Otevření obou domů na pomalém počítači, IFC export, rychlost PDF na webu.
- Vpusti a spád střechy na bytovém domě.
