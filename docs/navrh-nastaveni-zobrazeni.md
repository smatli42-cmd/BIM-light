# Návrh: jednotné nastavení zobrazení (2026-12-08, k odsouhlasení)

Zadání uživatele (2026-12-08): změna toho, jak se něco kreslí, nemá vyžadovat programování. Nastavit má jít
každá půdorysná značka (okna, dveře, schodiště, elektro, kóty, čáry nad rovinou řezu a vše, co přibude)
a stěny, desky a střechy v půdorysu i řezu: tloušťka a typ čáry, vzhled ve stylech Studie / Projekt / Elektro
a podle podrobnosti, případně skrytí. Co je dnes nastavené jinde, se má do systému zakomponovat.

Přílohy: `navrh-nastaveni-zobrazeni-soupis.md` (co je dnes kde nastavené a co je natvrdo v kódu),
`navrh-nastaveni-zobrazeni-pruzkum.md` (Revit, Archicad, Allplan, česká praxe, se zdroji).
**Tento dokument je návrh. Kód se nemění, dokud ho uživatel neschválí. Rozhodnutí v `docs/` neměním.**

## 0. Návrh v pěti větách

1. Každá čára, výplň a text na výkrese patří jedné **položce kresby** (například „Dveře › oblouk otvírání“).
   Položky jsou v jednom **katalogu**; každý generátor (kód, který kreslí prvek) tam své položky vyhlásí s popisem.
2. Položka má stejné vlastnosti jako všude jinde: **vidět / skrýt, pero, typ čáry, barva**, a k tomu případně
   **vlastní volby** (tvar zlomu schodiště, oblouk nebo úsečka u dveří).
3. Hodnoty se hledají ve stejných **šesti patrech** jako dnes (výchozí → styl → pravidla → pohled → prvek)
   a program u každé umí říct **proč** (které patro rozhodlo). Žádné sedmé místo nepřibude, naopak šest dnešních
   zvláštních míst se do pater sloučí.
4. **Podrobnost** (hrubá / střední / jemná) přestane být podmínkou v kódu. Stane se z ní sloupec výchozích
   hodnot v katalogu, který styl použije jako předlohu a dál si ho upraví.
5. Jedno okno **Nastavení zobrazení** se celé vygeneruje z katalogu: tabulka položek, sloupce Studie / Projekt /
   Elektro vedle sebe, živý náhled, značka „upraveno“ a „obnovit výchozí“.

## 1. Soupis dneška (shrnutí, podrobně v příloze)

| Kde je nastavení dnes | Co umí | Dosah | Co s tím |
|---|---|---|---|
| Funkce grafiky (6 pater) | tři pera, barva, typ čáry, výplň, šrafa **celého prvku** | projekt, styl, pravidla, pohled, prvek | zůstává, naučí se položky |
| `DRAWING_PARTS` (14 položek) | jen zapnout / vypnout | styl, pohled | sloučí se do katalogu |
| `StairSymbol` (7 voleb) | tvar značky schodiště | jen styl | sloučí se (volby položek) |
| `DimensionSettings` (17 polí) | kóty | jen styl | sloučí se (volby položek) |
| `LINE_USE`, `ABOVE_PEN` | typ čáry podle významu, pero nad řezem | konstanty v kódu | změní se v data |
| `PaperSizes` | velikosti textů a značek v mm na papíře | jen projekt | zůstává, položky ho berou jako výchozí |
| jednotlivá pole stylu (`tileJoints`, `levelMarkFilled`, `terrainLabels`, `roomStamp`, `labels`) a grafiky stěny (`endLines`, `refLine`) | po jedné volbě | styl | sloučí se |
| Konstrukční zobrazení, průchozí materiál | celá skladba / jen jádro | okno aplikace, neukládá se, jen půdorys | sloučí se (volba položky, i v řezu) |
| asi 45 podmínek „když je podrobnost hrubá…“ v generátorech | co se při které podrobnosti kreslí | kód | změní se ve výchozí hodnoty katalogu |

Tři největší mezery: funkce grafiky nezná části prvku (pero rámu, skla a oblouku určuje kód), čáry nad rovinou
řezu obcházejí všech šest pater a okno s dveřmi jsou pro grafiku jedna kategorie „otvor“ (styl ani pravidlo
je nerozliší).

## 2. Model nastavení

### 2.1 Tři pojmy

| Pojem | Co to je | Příklad |
|---|---|---|
| **Položka kresby** | pojmenovaná část kresby prvku; patří druhu prvku a říká, ve kterých zobrazeních existuje (půdorys, řez, pohled) | `door.swing` Dveře › oblouk otvírání |
| **Význam čáry** | co čára znamená; z něj položka bere pero a typ čáry, dokud nemá vlastní | obrys řezu, viditelná hrana, hranice vrstvy, nad rovinou řezu, zakrytá hrana, osa |
| **Volba položky** | vlastní parametr položky s popisem (typ, výčet hodnot, rozsah) – popis parametrů podle základu 15 | zlom schodiště: se zalomením / dvojitý / jednoduchý |

**Významy čar** nahrazují konstanty `LINE_USE` a `ABOVE_PEN`. Jsou to data projektu, styl je může přepsat:

| Význam | Pero (výchozí = dnešek) | Typ čáry | Kdo ho používá |
|---|---|---|---|
| obrys řezu | pero řezu prvku | podle prvku | řezané konstrukce, rám okna, křídlo dveří |
| viditelná hrana | pero pohledu prvku | podle prvku | hrany pod rovinou řezu, sklo, parapet, stupně |
| hranice vrstvy (tenká) | pero vrstev prvku | podle prvku | vrstvy skladeb, odkazové čáry |
| nad rovinou řezu | 5 | dvojčerchovaná | stěna, deska, střecha, trám, otvor, schodiště nad řezem |
| zakrytá hrana | pero pohledu prvku | čárkovaná | hrany pod jiným prvkem, otvor pod rovinou řezu, otevírání od pozorovatele |
| osa | pero vrstev prvku | čerchovaná | osa trámu, referenční čára stěny |
| stopa řezu | pero pohledu prvku | čerchovaná | značka řezu |
| hranice | pero vrstev prvku | čárkovaná | čára 1,30 m v podkroví, hranice pozemku |

Dvě úrovně jemnosti tak stačí na obě časté potřeby: „všechny čáry nad řezem tenčeji“ je jedna změna významu
čáry, „jen oblouk dveří tenčeji“ je změna jedné položky.

### 2.2 Záznam v katalogu (co programátor napíše jednou)

```ts
{ key: 'door.swing', kind: 'door', group: 'Dveře', label: 'Oblouk otvírání',
  description: 'Půdorys: dráha otvíravého křídla.',
  views: ['plan'], line: 'projection',                       // význam čáry
  defaults: { coarse: { visible: true }, medium: { visible: true }, fine: { visible: true } },
  options: { shape: { enum: ['arc', 'line'], description: 'čtvrtkruh / úsečka' } } }
```

Každý druh prvku má katalog ve své složce (`window/draw-items.ts`, `stair/draw-items.ts`…), `style/items/`
je jen sbírá a hlídá jedinečnost klíčů. Hodnota položky má vždy stejný tvar:
`{ visible?, line?, pen?, lineType?, color?, options? }`; co chybí, bere se z nižšího patra.

### 2.3 Kde se hodnoty ukládají a jak se hledají (6 pater, základ 11)

Každé patro dostane vedle dnešní „grafiky prvku“ druhou přihrádku „hodnoty položek“. Pořadí pater se nemění:

| Patro | Grafika prvku (dnes) | Hodnoty položek (nově) |
|---|---|---|
| 1 výchozí | materiál, kategorie, výchozí grafika projektu | významy čar projektu; **tovární hodnota položky pro podrobnost** (katalog); později i úprava výchozích hodnot v projektu |
| 2 styl | grafika kategorie ve stylu | významy čar stylu; `style.items` |
| 3 pravidla | efekt pravidla (i fáze) | pravidlo smí mířit na položky (`effect.items`) |
| 4 pohled | místní úprava pohledu, vzdálená oblast řezu | `view.local.items` („upraveno“, Vrátit) |
| 5, 6 prvek | přepis prvku všude / v pohledu | přepis prvku smí mířit na položky |

Výpočet jedné vlastnosti položky (pero, typ čáry, barva):

1. **Začne se u významu čáry.** U významů „podle prvku“ (řez, pohled, vrstva) se vezme výsledek dnešní funkce
   grafiky pro prvek přes všech šest pater. Proto dál fungují pravidla fází, „Elektro – stavba šedě“ i přepis
   jedné stěny. U ostatních významů (nad řezem, zakrytá, osa…) se pero a typ vezmou z tabulky významů
   (projekt → styl; tabulka může odkázat na pero prvku), barva z prvku.
2. **Potom se projdou hodnoty položky** od patra 1 po patro 6; co je nastavené výš, vyhrává.
3. **Viditelnost:** položka je vidět, když je vidět prvek a zároveň položka (skrytí prvku pravidlem nebo
   vrstvou má vždy přednost).

Funkce vrátí i **proč** pro každou vlastnost, například „pero 1 · patro 2 styl Studie · položka Oblouk
otvírání“ nebo „typ čáry dvojčerchovaná · patro 1 význam čáry Nad rovinou řezu“. Stejný text ukáže info box
i dotaz pro AI.

Důsledek, který je dobré znát: když má položka **vlastní** pero, pravidlo na celý prvek jí pero nezmění (barvu
ano, tu položky obvykle vlastní nemají). Pravidlo, které má změnit i ji, na ni zamíří výslovně. Revit i Archicad
to řeší hůř (přepis zploští celý prvek), viz průzkum.

**Pro generátor** se mění jediné: místo `{ pen: g.projectionPen, … }` a podmínek na podrobnost napíše
`const it = g.item('door.swing'); if (it) …` a dostane hotovou čáru a volby, nebo nic, když je položka skrytá.

### 2.4 Styl × podrobnost

Dnes má styl jednu podrobnost (Studie hrubá, Projekt a Elektro střední; jemnou zatím žádný styl nepoužívá)
a pohled ji může místně změnit. Navrhuji:

- **Podrobnost = předloha.** Katalog má pro každou položku tři tovární hodnoty (hrubá / střední / jemná).
  Styl si zvolí předlohu a ukládá jen to, co má **jinak** (jedna hodnota na položku, ne tři).
- Pohled, který si místně přepne podrobnost, vezme jinou předlohu; výslovné úpravy stylu platí dál.
- Kdo chce změnit, co „hrubá“ znamená pro všechny styly najednou, upraví výchozí hodnoty v projektu (patro 1;
  až v poslední etapě, do té doby stačí upravit styl).
- Základ 29 se nemění: měřítko mění jen tloušťky čar, o obsahu rozhoduje styl.

Tovární hodnoty budou přesně dnešní chování (dnešní podmínky v kódu se přepíší do katalogu), takže po převodu
se žádný výkres nezmění. Hlídá to test se „zlatými snímky“ kresby (porovnání s uloženým výsledkem).

### 2.5 Co se sloučí, co zůstane, migrace

| Dnes | Po změně | Migrace dat |
|---|---|---|
| `DRAWING_PARTS`, `style.parts`, `view.local.parts` | položky katalogu, `items[klíč].visible` | přejmenování klíčů podle tabulky |
| `Style.stairSymbol` | volby položek `stair.breakLine`, `stair.walkLine`, `stair.label`, `stair.numbers`, `stair.upper` | pole → volby; „žádný“ → skryto |
| `Style.dimension` (17 polí) | položky `dimension.line`, `.extension`, `.marker`, `.text` s volbami | pole → volby |
| `LINE_USE`, `ABOVE_PEN` | tabulka významů čar v projektu a ve stylu | doplní se dnešní hodnoty |
| `endLines`, `refLine`, `tileJoints`, `levelMarkFilled`, `terrainLabels`, `roomStamp`, `labels` | položky a jejich volby | pole → položky |
| Konstrukční zobrazení, průchozí materiál (volby okna) | volby položky „Skladba“ v pohledu a ve stylu; platí i v řezu | nic (dnes se neukládá) |
| Kategorie „otvor“ pro okna i dveře | druh položek `window` / `door`; pravidla dostanou podmínku „typ výplně“ | nic |
| `PaperSizes` | **zůstává** jako velikosti na papíře projektu; volby velikostí mají výchozí „podle projektu“ | nic |
| Zlom v typu schodiště (`plan.cutLine`), značka u schodiště (`planMark`) | **zůstává** (tvar značky jednoho schodiště je úprava prvku, ne styl) | nic |
| Výplň a šrafa řezu (`fillColor`, `hatch`) | **zůstává** v grafice prvku; položka „Šrafa“ jen říká, zda se kreslí | nic |

Každá etapa má vlastní migraci schématu projektu i balíčku zobrazení (základ 31); starý balíček jde dál
importovat. Staré příkazy (`style.setParts`, `style.setStairSymbol`, `style.setDimensionSettings`…) nahradí
jeden příkaz `display.setItems`; odstraní se až v etapě, která jejich data převede.

### 2.6 První návrh katalogu (položky podle soupisu; ★ = nová možnost)

| Skupina | Položky (v závorce volby) |
|---|---|
| **Vrstvené konstrukce** – stěna, deska, střecha, trám; stejná sada v půdorysu i řezu | obrys řezu · hranice vrstev · hranice jádra · dělicí čára stejného materiálu · šrafa · skladba (rozsah: celá / bez povrchů / jen jádro / jen jádro nosných) · pod rovinou řezu · nad rovinou řezu · hrany v pohledu |
| Stěna navíc | čelní čára volného konce · značka referenční čáry |
| Deska, střecha navíc | kříž otvoru · spárořez dlažby · hrany střechy (okap, hřeben, nároží, úžlabí) · ★ vrstvy desky v půdorysu |
| **Okno** | rám (obdélník / profily) · sloupek · sklo (★ jedna / dvě čáry; v řezu osa / obrys) · profily křídel · parapet vnitřní · parapet vnější · kování · zábradlí · popiska O01 · značka otevírání v pohledu (hlavní směr / vše) · nad a pod rovinou řezu · ★ omítka v ostění · ★ zateplení v ostění |
| **Dveře** | křídlo (★ úhel otevření) · oblouk (★ čtvrtkruh / úsečka) · posuvné křídlo a šipka · ★ práh · kování · popiska šířka / výška · označení D01 · ★ zárubeň · ★ obložky · ★ pouzdro posuvných dveří |
| **Schodiště, zábradlí** | stupně · nad řezem · zlom (tvar, velikost) · výstupní čára (přes podestu, kroužek, šipka) · popis n × h × b (po ramenech / jeden) · čísla stupňů (která, číslování) · podlaží nad (celé / od zlomu) · zakrytá konstrukce · sloupky a patky · popis v řezu · madlo (osa / dvě čáry) · sloupky zábradlí |
| **Kóty** | kótovací čára · odkazové čáry (mezera, přesah, pevná délka) · zakončení (druh, velikost) · číslo (písmo, výška, jednotky, formát) · výška otvoru a parapet u kóty · výšková kóta (plná značka, formát) · výškové kóty otvorů · kóta terénu |
| **Popisky a značky** | razítko místnosti (řádky) · odkaz popisky · značka typu stěny · popis skladby · značka a popis prvku krovu · značka řezu · úrovně podlaží v řezu · osa trámu · čára 1,30 m |
| **Elektro** | značka (velikost) · označení · výška · odkazová čára · vnitřní značky rozvaděče |

Asi 90 položek; úplný seznam vznikne v etapách převodem dnešních podmínek. Položky vrstvených konstrukcí jsou
jedna šablona použitá pro stěnu, desku, střechu a trám – nový vrstvený prvek je jeden řádek.

**Stěny, desky a střechy po podrobnostech** (tovární hodnoty = dnešek, vše jde ve stylu změnit):

| Položka | Hrubá | Střední | Jemná |
|---|---|---|---|
| obrys řezu | ano | ano | ano |
| hranice vrstev | ne | ano | ano |
| hranice jádra (perem řezu) | ne | ne | ano |
| šrafa materiálu | ne | ano | ano |
| výplň (z grafiky kategorie ve stylu) | Studie: šedá | – | – |
| skladba – rozsah | celá | celá | celá |

Jedna plocha s výplní ve Studii tedy není zvláštní režim: jsou to vypnuté hranice vrstev a šrafa. Stejná
tabulka platí v řezu pro desky a střechy; když má řez vypadat jinak než půdorys, dostane vlastní styl
(to jde už dnes, řez má svůj styl).

## 3. Hranice stavba × kresba

**Pravidlo:** co má objem, materiál nebo cenu, je **stavba** a patří do modelu (typ, prvek, skladba). Vzniká
z ní 3D, řez i výkaz. **Styl jen říká, zda a jak se to v pohledu nakreslí.** Zkouška: změnil by se po vypnutí
výkaz nebo 3D? Pokud ano, není to nastavení zobrazení.

Průzkum ukázal, že Revit i Archicad mají tuhle hranici rozmazanou (zalomení vrstev je vidět jen v půdorysu,
do výkazu se nedostane) a uživatelé to obcházejí falešnými díly. U nás je základ už správně: povrchové vrstvy
se do ostění zalamují samy a přetažení zateplení přes rám je v typu okna.

| Stavební detail | Data (návrh) | Kde se projeví | Položky kresby |
|---|---|---|---|
| **Ostění – návaznost vrstev** | Vrstva skladby: příznak „zalamuje se do ostění“ (výchozí podle funkce: povrch ano, izolace ano, jádro ne). Typ okna a dveří: napojení vně a uvnitř – „podle stěny / nezalamovat“, přetažení izolace přes rám (dnes `insulationOverlap`), tloušťka izolace v ostění. U otvoru jde přepsat jako dnes. Musí platit i pro tvarované otvory a ostění s ozubem (dnes ne). | 3D, řez (nadpraží, parapet), půdorys, plochy omítek a obkladů ostění ve výkazu povrchů | okno › omítka v ostění, zateplení v ostění |
| **Zárubeň a obložky** | Typ dveří: druh zárubně (ocelová / obložková / rámová / skrytá / bez), profil, šířka a tloušťka obložek; u obložkové rozsah tloušťky stěny. Průchod a stavební otvor se dopočítají. | 3D, řez, výpis dveří (druh zárubně, tloušťka stěny) | dveře › zárubeň (při hrubé skryta, střední obrys, jemná profil), obložky |
| **Pouzdro posuvných dveří** | Typ dveří: posuvné po stěně / do pouzdra; pouzdro – délka, tloušťka, strana, jedno nebo dvoukřídlé. Pouzdro nahradí skladbu stěny v délce pouzdra. | 3D, řez stěnou, výpis (stavební pouzdro jako položka), kontrola kolizí (do pouzdra nepatří elektro krabice, otvor ani napojená příčka) | dveře › pouzdro (obrys ve stěně), křídlo v zasunuté poloze (zakrytá hrana) |

Tyto tři věci jsou **samostatná řada etap** (část 7, O1–O3). Nastavení zobrazení na ně nečeká: položky se do
katalogu přidají ve chvíli, kdy vznikne stavební část. Navazují na odložený formulář pravidel oken a dveří
(`formular-okna-dvere.md` uvádí zárubně jako „chybí data“).

## 4. Okno Nastavení zobrazení

Plovoucí okno jako Editor typů (stejné rozložení: vlevo seznam, uprostřed obsah, vpravo náhled a vlastnosti).
Celé se generuje z katalogu (základ 15); nová položka se v něm objeví sama.

```
┌ Nastavení zobrazení ─────────────────────────────────────────────────────────────────┐
│ Sloupce: (•) Styly  ( ) Tento pohled  ( ) Podrobnosti      [Jednoduché|Podrobné]  🔍 │
├──────────────┬──────────────────────────────────────────────┬────────────────────────┤
│ Významy čar  │ Dveře              Studie   Projekt  Elektro │ Náhled: Studie Projekt │
│ Stěny        │ Křídlo             ━ 5      ━ 5      ━ 3     │        Elektro         │
│ Desky        │ Oblouk otvírání    ─ 3      ─ 1 •    ─ 1     │ (vzorek nakreslený     │
│ Střechy      │ Kování             skryto   ─ 3      skryto  │  skutečným generátorem)│
│ Okna         │ Popiska š / v      skryto   ano      skryto  ├────────────────────────┤
│ Dveře      ◂ │ Zárubeň            skryto   obrys    skryto  │ Oblouk · Projekt       │
│ Schodiště    │ …                                            │ vidět ☑  pero [1]      │
│ Kóty         │                                              │ typ čáry [plná]        │
│ Popisky      │                                              │ tvar [čtvrtkruh ▾]     │
│ Elektro      │                                              │ proč: styl Projekt     │
│              │                                              │ [Obnovit výchozí]      │
└──────────────┴──────────────────────────────────────────────┴────────────────────────┘
```

- **Tabulka:** řádky položky, sloupce styly vedle sebe – to je porovnání Studie / Projekt / Elektro. Buňka
  ukazuje vzorek čáry (pero, typ, barva) nebo „skryto“; tečka = upraveno oproti výchozímu.
- **Přepínač sloupců:** *Styly* · *Tento pohled* (účinná hodnota a místní úprava, tlačítko Vrátit) ·
  *Podrobnosti* (tovární hrubá / střední / jemná; úprava až v poslední etapě).
- **Jednoduché / Podrobné:** jednoduché ukáže jen viditelnost a hlavní volbu položky, podrobné vše
  (vzor: Archicad u značek schodišť).
- **Náhled:** malý vzorek pro vybranou skupinu (stěna s oknem a dveřmi, schodiště…), nakreslený stejným jádrem
  jako výkres, ve vybraných stylech vedle sebe. Klik na čáru v náhledu vybere její položku.
- **Detail buňky:** pole vygenerovaná z popisu položky, řádek „proč“ a **Obnovit výchozí** (buňka, řádek,
  skupina, celý styl). Filtr „jen upravené“ a hledání.
- **Skupina Významy čar:** stejná tabulka, řádky = významy (nad rovinou řezu, zakrytá, osa…).
- **Hlavička sloupce stylu:** název, předloha podrobnosti, výchozí měřítko, „Uložit jako nový styl“.

**Kde se otevírá:** nabídka Zobrazení ⋯ ve spodní liště; ikona u přepínače stylu; info box vybraného prvku
(sekce Zobrazení: seznam položek prvku s „proč“ a odkaz „Upravit ve stylu…“, který okno otevře na správném
řádku); panel Vrstvy (dnešní zaškrtávátka zůstanou jako rychlá volba pro pohled, pod nimi odkaz do okna).
Okno Nastavení kót, značka schodiště v info boxu a volby konstrukčního zobrazení se postupně stanou skupinami
tohoto okna; Pera a barvy (tabulka pero × měřítko) zůstane zvlášť, okno na ně odkazuje.

Okno neřeší editor pravidel grafiky („Grafické přepisy“) – ten je podle `koncepce-rozhrani.md` samostatný návrh.
Pravidlo mířící na položku půjde do té doby zadat příkazem a přes AI.

## 5. Jednoduchost budoucích změn

| Změna | Kolik míst v kódu | Co vznikne samo |
|---|---|---|
| Jiná hodnota (pero, typ čáry, skrytí, volba) | **žádné** – okno, příkaz nebo AI | – |
| Nová volba položky (např. dveře otevřené o 45°) | 2 ve složce prvku: popis volby v katalogu, použití v generátoru | pole v okně, kontrola příkazu, dotaz pro AI, schéma balíčku, řádek nápovědy |
| Nová položka (např. práh) | 3: řádek katalogu, kreslení v generátoru, prvek ve vzorku náhledu | totéž + sloupce všech stylů, „proč“, migrace není potřeba (chybí = výchozí) |
| Nový druh prvku se značkou | složka prvku s katalogem a generátorem, jeden řádek v seznamu katalogů | skupina v okně |
| Jiné tovární hodnoty | 1: řádek katalogu | – |

**Hlídače:**

1. **Čáru nejde vyrobit jinak než přes položku.** Typ čáry v kresbě (`Stroke`) půjde vytvořit jen funkcí
   grafiky; generátor, který si pero napíše sám, neprojde kontrolou typů.
2. **ESLint v generátorech:** zákaz podmínek na podrobnost, zákaz pevných typů čar a čísel per. Zavede se jako
   „ráčna“: seznam dosud nepřevedených souborů se smí jen zkracovat; po poslední etapě je to chyba všude.
3. **Test katalog × kresba:** ve zkušební scéně se všemi druhy prvků musí každá položka při zapnutí něco
   nakreslit a při vypnutí nic, v každém zobrazení, kam patří; každé primitivum musí nést klíč položky
   z katalogu (nahradí dnešní volný text role, nález 36-1).
4. **Test „volba něco dělá“:** každá hodnota každé výčtové volby musí změnit kresbu. Brání nastavením, která
   nic nedělají (stížnost na Archicad a Allplan).
5. **Zlaté snímky:** tovární hodnoty po převodu dají stejnou kresbu jako před ním (ukázkové scény × styly ×
   půdorys a řez).
6. **Úplnost popisu:** každá položka má název, popis a tři tovární hodnoty; nápověda (přehled položek) se
   generuje z katalogu.

## 6. AI – příkazy a dotazy

| Příkaz | Co dělá |
|---|---|
| `display.setItems` | zapíše hodnoty položek; cíl `styleId` / `viewId` (místní úprava) / `ruleId` / `elementId` (přepis prvku), později `detail` (výchozí projektu) |
| `display.resetItems` | vrátí položky, skupinu nebo celý cíl na výchozí |
| `display.setLineMeanings` | pero a typ čáry významu čáry v projektu nebo ve stylu |

| Dotaz | Co vrací |
|---|---|
| `display.items` | katalog s popisy a volbami + účinné hodnoty pro styl nebo pohled, příznak „upraveno“ a „proč“ |
| `display.compare` | rozdíly položek mezi styly (to, co ukazuje tabulka) |
| `element.graphics` (rozšíření) | položky jednoho prvku v pohledu s důvodem každé vlastnosti |

Jeden příkaz pro všechny značky znamená, že věta „ve Studii schovej kování a dej oblouky dveří tence“ je jedno
volání s náhledem, a že nová položka je pro AI dostupná bez dalšího kódu. Do scénáře `ai/scenario*.test.ts`
přibude krok „změň položku, ověř kresbu a důvod“. Staré příkazy zmizí v etapě, která jejich data převede.

## 7. Etapy

**NZ4 schváleno uživatelem 2026-12-22.** Každá etapa končí ukázkovou scénou a jde vyzkoušet na webu. Pracnost: 1 díl ≈ jedna vedlejší session.

| Etapa | Obsah | Co uživatel vyzkouší | Dílů | Model |
|---|---|---|---|---|
| **NZ1 Jádro a významy čar** | katalog, položky ve funkci grafiky a „proč“, úložiště ve stylu a pohledu, příkazy a dotazy; převod `DRAWING_PARTS`, `LINE_USE`, `ABOVE_PEN`; zlaté snímky, ráčna ESLint; první podoba okna (významy čar + dnešních 14 položek) | pero a typ čar nad rovinou řezu po stylech; zaškrtávátka v panelu Vrstvy beze změny | 2 | Fable 5.2 high |
| **NZ2 Okno** | tabulka se styly vedle sebe, náhled, jednoduché / podrobné, upraveno, obnovit výchozí, „proč“ v info boxu | celé okno nad položkami z NZ1 | 1–2 | Opus 5.5 high |
| **NZ3 Okna a dveře** | převod generátoru v půdorysu, řezu a pohledu; rozlišení okno × dveře; nové volby (oblouk, úhel křídla, sklo, práh) | Studie × Projekt u oken a dveří, tenčí oblouk, skrytí rámů | 2 | Opus 5.5 high |
| **NZ4 Stěny, desky, střechy, trámy** | šablona vrstvených konstrukcí v půdorysu i řezu; konstrukční zobrazení a průchozí materiál do stylu a pohledu, i v řezu | hranice vrstev ve Studii, jen jádro v řezu, šrafy po stylech | 2 | Opus 5.5 high (napojení stěn hlídají zlaté snímky) |
| **NZ5 Schodiště, zábradlí, krov** | převod `StairSymbol`, velikosti zlomu, kroužku a šipky, zakryté čáry, madlo | značka schodiště po stylech i místně v pohledu | 1 | Opus 5.5 high |
| **NZ6 Kóty, popisky, elektro** | převod `DimensionSettings` a polí stylu; výškové kóty, razítka, značky řezů, elektro | kóty po stylech i v pohledu, formát výškových kót | 2 | Opus 5.5 high |
| **NZ7 Dokončení** | pravidla a přepisy prvků mířící na položku, výchozí hodnoty po podrobnostech v projektu, ESLint naostro, odstranění starých příkazů, nápověda | pravidlo „bourané dveře bez oblouku“, úprava „co je hrubá“ | 1 | Opus 5.5 high |
| **O1 Ostění** | návaznost vrstev jako stavba: příznak vrstvy, napojení v typu okna, tvarované otvory, řez, 3D, výkaz | omítka a izolace v ostění v půdorysu, řezu a 3D | 2 | Fable 5.2 high (geometrie) |
| **O2 Zárubně a obložky** | data typu dveří, 3D, řez, výpis, položky | obložková × ocelová zárubeň | 1–2 | Opus 5.5 high |
| **O3 Pouzdro posuvných dveří** | data, dutina ve stěně, kolize, výpis, položky | dveře do pouzdra v půdorysu a řezu | 1–2 | Opus 5.5 high |

Fable 5.2 je nutný jen pro NZ1 (návrh rozhraní, které pak používají všechny generátory, a migrace) a O1
(geometrie ostění). Pořadí NZ3–NZ6 jde měnit podle toho, co uživatele pálí nejvíc; řada O je nezávislá
a může běžet souběžně od NZ3. Před O2 a O3 krátký průzkum výrobců (zárubně, stavební pouzdra).

## 8. Rozhodnutí

### Rozhodl Code (k potvrzení)

1. **Položka kresby je jednotkou nastavení** pro všechny prvky; názvy položek jsou jen z katalogu.
2. **Významy čar jsou data** (projekt, styl) místo konstant; položka z nich bere pero a typ, dokud nemá vlastní.
3. **Šest pater se nemění,** jen každé dostane hodnoty položek; „proč“ platí i pro položky.
4. **Položka s vlastní hodnotou má přednost před grafikou celého prvku,** skrytí prvku má přednost vždy.
5. **Styl ukládá jednu hodnotu na položku;** podrobnost je předloha (část 2.4) – viz otázka níže.
6. **Tovární hodnoty = dnešní kresba;** po převodu se žádný výkres nezmění.
7. **Stejné položky pro půdorys i řez** u řezaných konstrukcí; jiný vzhled řezu = jiný styl řezu.
8. **Okno a dveře se pro grafiku rozliší** (dnes společná kategorie „otvor“); pravidla dostanou podmínku na typ výplně.
9. **Konstrukční zobrazení a průchozí materiál se uloží** do pohledu a stylu a začnou platit i v řezu.
10. **`PaperSizes`, výplň a šrafa řezu, zlom v typu schodiště zůstávají,** kde jsou.
11. **Velikosti značek v mm modelu** (kování, šipka posuvných dveří) se převedou na mm na papíře jako volby položek (základ 29).
12. **Kóty zůstávají jedním nastavením na styl** (ne pojmenované typy kót jako v Revitu); nově je jde místně upravit v pohledu.
13. **Měřítko dál neurčuje obsah** (základ 29); žádné automatické přepínání podrobnosti podle měřítka.
14. **Ostění, zárubně a pouzdro jsou stavba** (typ, skladba), ne nastavení zobrazení; samostatná řada O.
15. **Jeden příkaz `display.setItems`** nahradí `style.setParts`, `view.setParts`, `style.setStairSymbol`,
    `style.setDimensionSettings`, `style.setWallDrawing` a pole stylu.
16. **Editor pravidel grafiky není součástí** tohoto návrhu (zůstává samostatný, jak říká koncepce rozhraní).

Po schválení by se do rozhodnutí zapsalo doplnění základu 11 („funkce grafiky zná položku kresby“) a základu 5
(„podrobnost je předloha hodnot položek“). Zapíšu až na pokyn.

### Jedna otázka pro uživatele

**Stačí, aby měl každý styl jednu sadu hodnot** (Studie, Projekt, Elektro; podrobnost slouží jen jako
předloha, ze které styl vychází), **nebo chcete v každém stylu zvlášť nastavovat hrubou, střední i jemnou
podrobnost?**

Doporučuji první možnost: tabulka má tři sloupce místo devíti a přesně odpovídá cíli „Studie zjednodušená
oproti Projektu“. Druhá možnost je potřeba jen tehdy, když chcete v jednom stylu běžně přepínat podrobnost
pohledů a mít pro každou jiné úpravy. Rozhoduje to o tvaru dat, proto se ptám před programováním.

### Snímky z Arditu, které by pomohly

1. Okno **Grafické přepisy** s rozbaleným jedním pravidlem (jaké vlastnosti pravidlo nastavuje).
2. Místo, kde se v Arditu nastavuje **podrobnost nebo vzhled značek** oken, dveří a schodišť pro pohled nebo
   styl (obdoba „voleb zobrazení modelu“), pokud takové je.
3. Dialog **Pera a barvy** a přepínání sad per.
4. Nastavení **okna**: záložky půdorysné značky, ostění, parapetů; a jak vypadá okno ve vrstvené zateplené stěně.
5. Nastavení **dveří**: zárubeň, obložky, posuvné dveře do pouzdra.
6. Nastavení **schodiště** – půdorysná značka (součásti, zlom, čísla).
7. Nastavení **kót** (styl kóty).
8. **Konstrukční zobrazení** – stejný výřez jako celá skladba a jen jádro, v půdorysu a v řezu.
9. Nastavení **stěny, desky a střechy** pro půdorys: čáry nad a pod rovinou řezu.
10. **Tentýž výřez** (stěna s oknem a dveřmi, schodiště) ve Studii, Projektu a Elektru, přiblížený na ostění.

## 9. Doplněk podle snímků z Arditu (2026-12-08, koordinátor; k potvrzení)

Uživatel dodal šest snímků: panel Vrstvy, okno Nová sada vlastností, Značky oken a dveří, přepínač Volby
zobrazení modelu (spodní lišta), okno Grafické přepisy a přepínač Konstrukční zobrazení (spodní lišta).

| Snímek | Co ukazuje | Důsledek pro návrh |
|---|---|---|
| Vrstvy | vrstvy s viditelností a zámkem, vlastní vrstvy, anotační vrstvy po stupních (kóty a popisy studie / DSP / PPS); sada zobrazení určuje i viditelné vrstvy | u nás už je: styl má kombinaci vrstev (`layerCombinationId`), anotace mají skupiny (základ 28). **Doplnit:** hlavička sloupce stylu v okně ukáže a změní i kombinaci vrstev, kombinaci přepisů a rozsah skladby – vše, z čeho se styl skládá, na jednom místě |
| Volby zobrazení modelu, Grafické přepisy | kombinace přepisů (Šrafy, Prezentace, Barvy hmot ČSN 01 3406, Tepelná obálka, Statika, Elektro…), pravidla, pořadí pravidel v kombinaci (shora má přednost), rychlý přepínač ve spodní liště | stejný model jako naše patro 3 (základ 30). **Změna bodu 16:** editor pravidel podle tohoto snímku se přidává jako etapa NZ8 – bez něj by pravidla šla zadat jen přes AI, což odporuje cíli „bez programování“ |
| Konstrukční zobrazení | celá skladba / bez povrchů / jen jádro / jen jádro nosných prvků; jen zobrazení, model beze změny | shodné s volbou „skladba (rozsah)“ v části 2.6 a s bodem 9; přepínač ve spodní liště zůstane rychlou volbou pohledu |
| Značky oken a dveří | tři zaškrtávátka (značky v půdorysu, dělený kroužek T / Z a P / L, písmena otevírání v pohledu) | Ardit zde nabízí méně, než uživatel chce; potvrzuje režim „Jednoduché“. Do katalogu ★: dělený kroužek značky, písmena otevírání v pohledu |
| Nová sada vlastností | vlastní vlastnosti prvků (IfcPropertySet) se vzorci; hodnoty v panelu, výpisech a IFC | není nastavení zobrazení. Souvisí jen tím, že pravidlo přepisu může mít podmínku na vlastnost (např. splnění U). Mimo tento návrh; otevřené: samostatný návrh „vlastní vlastnosti prvků“ |

- **Ardit nemá pojem podrobnosti:** sada zobrazení = vrstvy + přepisy + rozsah skladby + značky. Podporuje to
  doporučení „jedna sada hodnot na styl“ (bod 5, otázka pro uživatele).
- **Nová etapa NZ8 Grafické přepisy** (po NZ7; 1–2 díly, Opus 5.5 high): okno Kombinace / Pravidla / pořadí,
  podmínka + efekt z popisu (základ 15), efekt smí mířit na položku, přepínač kombinace ve spodní liště,
  knihovna předvoleb (Prezentace, Barvy hmot ČSN 01 3406). Vyzkoušení: pravidlo „bourané dveře bez oblouku“
  naklikané v okně.
- Ze seznamu snímků výše stále chybí: rozbalené pravidlo přepisu (jaké vlastnosti nastavuje), pera a barvy,
  nastavení okna a dveří (ostění, zárubeň), značka schodiště, nastavení kót. Etapu NZ1 neblokují.
