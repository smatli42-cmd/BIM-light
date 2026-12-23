# BIM-light – Zemní práce a výkres výkopů: průzkum a návrh

**Stav: schváleno (uživatel 2026-12-23).** Druhá část návrhu `navrh-teren.md`, bez kódu programu. Maketa:
[artifact](https://claude.ai/artifact/6emxR8UvnJGXARZ9ReMJbY), obrazovky `VY1` až `VY4`, popis `maketa-teren.md`.
Navazuje na `rozhodnuti-prvky-stavby.md` kap. 12.

## 0. Shrnutí

**Výkop je samostatný prvek**, stejně jako stěna. Má číslo, dno, stěny, zeminu a objem. Není to jen díra v terénu,
protože díra se nedá okótovat, vypsat do tabulky ani vyměnit za jinou.

**Druhy:** jáma, rýha, patka, zářez, násyp, ornice. Zásyp kolem konstrukcí se dopočítá sám.

**Jak výkop vznikne:** z obrysu domu s odsazením, nebo ho nakreslíš. **Ze základů** půjde, až budou v programu základy.
Základy mají vlastní návrh, tady je jen rozhraní mezi nimi (kap. 5). Ručně i z domu fungují výkopy bez nich.

**Co dostaneš:** půdorys výkopů, řez výkopem, schéma násypů a výkopů a tabulku objemů. Všechno je z jednoho modelu:
změníš dno a přepíše se výkres, řez i kubatury.

**Etapy:** V1 výkopy a objemy · V2 výkres výkopů · V3 násypy a bilance · V4 výkopy ze základů. Přijdou po situaci (T4),
terén kvůli nim nečeká. Formát dat terénu s nimi ale počítá od začátku (kap. 4.4).

## 1. Co v programu je

| Co už je | Kde | K čemu |
| --- | --- | --- |
| Kategorie `earthwork` a vrstva „Zemní práce“ | `model/categories.ts`, `style/presets/layers.ts` | připravené, bez prvků |
| Výkazy s výměnnými zdroji | `schedule/source-*.ts` | přibude zdroj „Zemní práce“, vzorce, součty a CSV jsou hotové |
| Listy, razítko, PDF s vrstvami | `sheet/`, `pdf/` | beze změny |
| Pomůcky kreslení | `standard-rucni-kresleni.md`, služba `interaction` | obrys výkopu se kreslí jako obrys desky |
| **Základy** | – | **nejsou.** Slovo „základová“ je dnes jen vlastnost stěny |

## 2. Průzkum praxe

**[N]** = nedoloženo, můj úsudek. Hlavní zdroje jsou výukové, protože ČSN 01 3420 je placená a skutečný výkres výkopů z
praxe se mi otevřít nepodařilo. Plné znění průzkumu je v poznámkách (`teren-maketa/pruzkum-vykopy.md`).

### 2.1 Český výkres výkopů

Podle výuky SPŠ Příbram k ČSN 01 3420
([zásady](https://old.spspb.cz/wp-content/uploads/dumy/pos/VY_32_INOVACE_SV_POS_19.pdf),
[příklad](https://old.spspb.cz/wp-content/uploads/dumy/pos/VY_32_INOVACE_JJ_POS_20.pdf)):

- **Pracovní plocha** je povrch, od kterého se kope: rostlý terén, terén po sejmutí ornice, nebo hrubě upravený terén.
  Její výška musí být na výkrese.
- **Figura** je část výkopu s dnem v jedné výšce. Jáma je hlavní figura, rýhy a patky v jejím dně jsou dílčí. Figury se
  číslují a podle čísel se počítají objemy.
- **Řez** je buď sklopený přímo v půdorysu, nebo svislý řez vedle.

| Prvek | Jak se kreslí |
| --- | --- |
| Dno jámy | velmi tlustá plná |
| Dno rýhy a patky, horní hrana svahu | tlustá plná |
| Svah | čárky od horní hrany, nebo šipka a poměr 1 : x |
| Budoucí stavba | tlustá čerchovaná se dvěma tečkami |
| Výška dna | číslo figury a pod ním kóta v rámečku, od ±0,000; nadmořská se přidává podle potřeby |
| Řez: obrys výkopu a pracovní plocha | velmi tlustá plná; plocha nad jámou tence čerchovaně se dvěma tečkami |
| Řez: hladina vody | tenká čerchovaná se dvěma tečkami, s kótou |

- **Čáry** mají poměr 1 : 2 : 4, například 0,13 / 0,25 / 0,5 mm
  ([VUT](https://www.fce.vutbr.cz/pst/hlavsa.p/AH01_vykresyCaryPismoSrafy.pdf)).
- **Šrafy:** původní zemina šikmé čáry ve skupinách, nasypaná krátké čárky různým směrem
  ([ČVUT](https://kps.fsv.cvut.cz/upload/files/kp1_zakreslovani_podklady.pdf)). Rozdíl mezi zásypem a násypem jsem
  nenašel **[N]**.
- **Pracovní prostor** je v příkladu 600 mm. VUT dává 600 mm na každou stranu rýhy s bedněním; zbude-li mezi rýhami
  méně než 2 m, spojí se v jednu ([VUT](https://www.fce.vutbr.cz/TST/X_TXT_Predmet_BW51_1_zemni-prace.pdf)).
- **Pažená jáma** ukazuje osy a čísla zápor, rozpěry nebo kotvy a dno
  ([ČVUT](https://geotechnika.fsv.cvut.cz/wp-content/uploads/2024/05/05_pj1_zaporove_pazeni.pdf)).
- **Hrubé terénní úpravy** mají ve [studentské práci FA
  ČVUT](https://www.fa.cvut.cz/galerie/diplomove-prace/2022-1-julie-soukroma-zahrada-pekov-98457/f5-bp-2022-smetanova-julie-smetanova_bakalarska_prace.pdf)
  stávající vrstevnice šedě, nové červeně, okraj úprav čárkovaně, popisky „výkop“ a „násyp“ a vytyčovací síť.

### 2.2 Předpisy

- **Vyhláška 131/2024**, příloha 8, bod D.1.1.3 d): „stavební jámy a výkopy – hrubé terénní úpravy“. Měřítko ani obsah
  nepředepisuje. Bilance zemin je v B.10 j). Rodinný dům má totéž v příloze 9, bod D.1.3 a)
  ([znění](https://www.zakonyprolidi.cz/cs/2024-131)).
- **Pozor, mění se:** vyhlášku 131/2024 ruší [zákon 215/2026](https://www.zakonyprolidi.cz/cs/2026-215) s účinností od
  1. 1. 2027. Podle [komentáře](https://www.qikstavba.cz/almanach/novela-stavebniho-zakona) se podle ní postupuje dál,
     než vyjde nařízení vlády, nejdéle do konce roku 2027. Přechodné ustanovení jsem v zákoně nenašel **[N]**. Program
     proto nemá čísla příloh nikde napevno, jsou jen v šabloně složek výkresů.
- **Pažení:** svislá stěna strojního výkopu od 0,8 m, vstupuje-li do něj člověk ([NV
  591/2006](https://www.zakonyprolidi.cz/cs/2006-591)).

### 2.3 Zemina a objemy

- **Těžitelnost** má dnes tři třídy: I běžné stroje, II rozrývač nebo kladivo, III trhací práce. Starých sedm tříd je
  ze zrušené ČSN 73 3050. Rozpočty píšou obojí, například „třída I, skupina 3“; převod se podle zdroje liší
  ([ÚRS](https://www.urs.cz/data/download/zemni-prace-2020.pdf),
  [Jablonec](https://www.mestojablonec.cz/data/files/bd/35f/bd316e3e69c3e887ceaf2c6e31f7449496c/priloha6-prevodnik-mezi-tridami-tezitelnosti.pdf)).
- **Výkop se měří v rostlém stavu**, od terénu po sejmutí ornice; rýhy v jámě až ode dna jámy ([RTS
  800-1](https://www.cenovasoustava.cz/files/HSV_800-1.pdf)). Přesně tak počítá i návrh.
- **Nakypření** (o kolik má vykopaná zemina větší objem) je tamtéž orientačně 15 % pro skupiny 1–2, 22 % pro 3, 30 %
  pro 4, 37 % pro 5 a 47 % pro 6–7.
- **Ornice** se v ÚRS od roku 2020 účtuje v m² podle tloušťky. Výkaz proto ukáže m² i m³.
- **Pod základem** bývá 50–100 mm podkladního betonu ([ČVUT](https://kps.fsv.cvut.cz/upload/files/kp2k-zklady2.pdf)).
  Štěrk pod pasem
  [ESTAV](https://www.estav.cz/cz/8774.zaklady-pro-rodinny-dum-podkladni-betonova-deska-a-jeji-podsyp-3) nedoporučuje.

### 2.4 Revit a Archicad

- **Revit:** terén vyřízne podlaha, střecha nebo jiný terén, objem jde do výkazu
  ([výkop](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-Model/files/GUID-21047A44-6030-49E8-B1B9-03366EA6A0C2.htm),
  [objem](https://help.autodesk.com/cloudhelp/2025/ENU/Revit-Model/files/GUID-CF284C55-7CBF-40DD-B4D5-4DB6DED7A843.htm)).
  Samostatný výkop se svahem a pracovním prostorem jsem v nápovědě nenašel.
- **Archicad:** těleso se od terénu odečte, půdorys se tím ale nezmění
  ([nápověda](https://help.graphisoft.com/AC/26/INT/_AC26_Help/040_ElementsVB/040_ElementsVB-327.htm)). Výkres výkopů
  se proto nejspíš dokresluje ručně **[N]**.

**Závěr:** právě výkres výkopů je místo, kde oba programy architekta nechávají samotného. Výkop jako prvek s vlastní
kresbou to řeší.

## 3. Návrh: jak se to bude chovat

### 3.1 Druhy výkopů

| Druh | Jak se zadá | Značka |
| --- | --- | --- |
| Jáma | obrys dna, výška dna, stěny | J1 |
| Rýha | čára a šířka, výška dna; může být ve spádu | R1 |
| Patka | bod nebo obdélník, výška dna | P1 |
| Zářez | vzniká z plošiny (T3), která jde pod terén | Z1 |
| Násyp | vzniká z plošiny, která jde nad terén; nebo obrys a výška | N1 |
| Ornice | plocha a tloušťka; výchozí plocha je všude, kde se terén mění | O1 |

Značky dá program sám a jdou přepsat, i na čísla figur podle normy.

### 3.2 Odkud se vezme obrys

1. **Z domu.** Klikneš na dům, program vezme vnější líc obvodových stěn nejnižšího podlaží a odsadí ho o pracovní
   prostor (výchozí 600 mm). Výška dna je spodní líc skladby podlahy. Jáma se domu drží: posuneš stěnu a jáma jde s ní.
2. **Kreslit.** Obrys, čára nebo bod s celou sadou pomůcek z `standard-rucni-kresleni.md` (délka a úhel číslem,
   přichycení, oblouk, odsazení, úchopy). Rýha jde i „vybrat stěny“: čára se vezme z jejich os.
3. **Ze základů.** Až po nich, viz kap. 5. Do té doby je volba vidět šedě s vysvětlením.

Vazba na dům jde kdykoli rozpojit, výkop pak zůstane tak, jak je.

### 3.3 Dno a stěny

- **Výška dna** od ±0,000, vedle ní nadmořská. Jde ji psát i jako hloubku pod terénem.
- **Stěny:** svah (poměr 1 : x) nebo svislé s pažením (typ a tloušťka). Každá strana jámy může být jiná, třeba u
  souseda pažení a jinde svah.
- **Horní hranu program vždy dopočítá** tam, kde svah potká pracovní plochu. Když terén klesne pod dno, jáma tam skončí
  sama. V maketě je to vidět: dům stojí ve svahu, takže se kope jen v jeho horní části.
- **Pracovní plochu** určuje pořadí: ornice → zářez pro plošinu → jáma → rýhy a patky. Jde zvolit i „rovnou z terénu“.
- **Sklon** podle zeminy program nenavrhuje, určuje ho projektant nebo geolog. Výchozí 1 : 0,5 je jen začátek k
  přepsání **[N]**.
- **Upozornění:** svislá stěna nad 0,8 m bez pažení, svah za hranicí pozemku, dno pod hladinou vody (je-li zadaná), dvě
  rýhy blíž než 2 m od sebe.

### 3.4 Fáze

Čtyři stavy, mezi kterými jde přepnout každý pohled: **rostlý terén → výkop → zásyp a násyp → upravený terén**.
Neukládají se čtyři terény, program je skládá ze stejných prvků. Každý výkres si pamatuje svou fázi. Obrazovka `VY2`.

### 3.5 Objemy

Zdroj výkazu „Zemní práce“, stejný mechanismus jako ostatní výkazy.

- **Řádky:** ornice (m² a m³), zářez, jámy, rýhy, patky, zásyp, násyp. Na konci přebytek k odvozu, nebo kolik zeminy
  chybí.
- **Sloupce:** značka, druh, výška dna, plocha, objem v rostlém stavu, volitelně nakypřený, těžitelnost.
- **Každá zemina se počítá jednou**, v pořadí fází. Rýha v jámě až ode dna jámy.
- **Zásyp** = výkop bez konstrukcí po upravený terén. Dokud nejsou základy, program odečte jen dům a výkaz to napíše:
  „bez objemu základů“. Nic netvrdí potichu.
- **Nakypření** se předvyplní podle skupiny zeminy (skupina 3 = 22 %) a jde přepsat.
- Ukázkový dům: ornice 72,5 · zářez 20,3 · jáma 40,1 · rýhy 11,5 · zásyp 11,3 · násyp 198,8 · chybí 138,2 m³.

### 3.6 Výkresy

- **Půdorys výkopů:** nový druh půdorysu se stylem *Výkopy*. Dům ukáže jen obrysem. Kreslí dna, hrany, svahy, výšky v
  rámečku, pracovní plochu a rozměry dna. Rostlý terén zůstane vrstevnicemi.
- **Řez výkopem:** běžný řez s fází „výkop“. Sklopený řez v půdorysu je volba u čáry řezu.
- **Schéma násypů a výkopů:** barevná plocha s čísly rozdílu v síti (výchozí 3 m), pro zprávu a rozhodování.
- **Tabulky na výkrese:** vytyčovací body v S-JTSK (rohy domu a jámy) a kubatury. Tabulku kubatur přímo na výkrese jsem
  nedoložil **[N]**, proto jde vypnout.
- **Kóty a výšky jsou vázané na výkop.** Po změně dna se přepíšou. Pero, čára, šrafa i barvy jsou ve stylu.
- **Barvy:** na výkrese černobíle, na obrazovce výkop oranžově a násyp modře. Česká norma barev nedoložena **[N]**.
- **PDF a DXF:** výkopy, výšky, vytyčení a terén ve vlastních vrstvách.

### 3.7 Co zatím ne

Návrh a posouzení pažení, stabilita svahu, čerpání vody, sjezd do jámy jako zvláštní prvek (jde nakreslit jako rýha ve
spádu), geologické vrstvy v řezu, výkopy pro přípojky s předepsaným obsypem.

## 4. Datový model

### 4.1 Co se ukládá

```text
earthwork: { id, globalId, layerId, status, variant, mark: 'J1',
  kind: 'pit' | 'trench' | 'footing' | 'cut' | 'fill' | 'topsoil',
  shape: { from: 'manual', ring | path + width | point + size }
       | { from: 'walls', wallIds, offset: 600 }
       | { from: 'foundations', foundationIds, offset: 600 },      // až V4
  bottom: { z, slope?, steps?, under: { blinding: 0, cushion: 0 } },       // podkladní beton, polštář
  sides: { default: { kind: 'slope', n: 0.5 } | { kind: 'vertical', shoring? }, perEdge? },
  start: 'auto' | 'natural' | earthworkId,                         // pracovní plocha
  soil: { class: 1, group: 3, swell: 22 }, backfill: 'auto' | 'none' }
```

Horní hrana, svahy, objem ani zásyp se neukládají, dopočítají se (základ 4). Souřadnice jsou v osách stavby v
milimetrech.

### 4.2 Podoba v IFC

| V programu | IFC 4.3 | Typ |
| --- | --- | --- |
| Jáma | [IfcEarthworksCut](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcEarthworksCut.htm) | BASE_EXCAVATION |
| Rýha | IfcEarthworksCut | TRENCH (norma jmenuje přímo základové pasy) |
| Patka | IfcEarthworksCut | EXCAVATION |
| Zářez | IfcEarthworksCut | CUT |
| Ornice | IfcEarthworksCut | TOPSOILREMOVAL |
| Zásyp | [IfcEarthworksFill](https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcEarthworksFill.htm) | BACKFILL |
| Násyp | IfcEarthworksFill | EMBANKMENT |

**Proč takhle.** `IfcEarthworksCut` je v normě prázdný prostor po odebrané zemině a patří k prvkům, které ubírají
jinému prvku, stejně jako otvor ve stěně. Připojí se proto vztahem k rostlému terénu a využije společný mechanismus
otvoru (základ 19). `IfcEarthworksFill` je naopak hmota, která přibyla. Dnešní zařazení celé kategorie pod
`IfcEarthworksElement` se tím opraví: výkop pod něj v normě nepatří. Těžitelnost, nakypření a pažení jdou jako
vlastnosti.

### 4.3 Proč ne díra v terénu

Díra nemá číslo ani dno, které jde okótovat, nedá se zapnout jen pro jednu fázi a po výměně terénu by zmizela.
Samostatný prvek přežije i výměnu orientačních dat ČÚZK za zaměření: jen se znovu dopočítá horní hrana.

### 4.4 Co musí umět už první etapy terénu

- Pozemek má vlastní značku a rostlý terén vlastní `globalId`, na který se výkop připojí.
- Dotaz na výšku má od začátku parametr stavu: `terrain.heightAt { point, state: 'natural' | 'excavated' | 'graded' }`.
  V T1 vrací všechny totéž.
- Rostlý terén se úpravou ani výkopem nikdy nepřepíše.
- Prázdný seznam `earthworks` se do formátu nedává předem. Přidá ho až V1 (+1).

## 5. Rozhraní na základy

Základy mají vlastní návrh `navrh-zaklady.md`. Všechno potřebné vrátí jediný dotaz `foundation.excavation` (tamtéž
kap. 5). Výkop z něj bere:

| Co základ poskytne | K čemu | Než základy budou |
| --- | --- | --- |
| Obrys v půdorysu (pas = čára a šířka, patka, deska) | tvar rýhy, patky a jámy | nakreslíš, nebo z obvodu domu |
| Úroveň základové spáry, v odskocích po úsecích | výška dna; rýha má dno po stejných úsecích | napíšeš číslo |
| Podkladní beton, tloušťka | dno klesne o ni; výchozí stav určuje typ základu (vypnuto) | číslo u výkopu, výchozí 0 |
| Štěrkový polštář, tloušťka | dno klesne o ni; výchozí 0 | číslo u výkopu, výchozí 0 |
| Pracovní prostor po stranách | šířka rýhy a jámy; 0 při betonáži do výkopu, jinak 600 mm | číslo u výkopu |
| Objem konstrukcí | odečte se ze zásypu | výkaz napíše „bez objemu základů“ |

**Dno výkopu = základová spára − podkladní beton − polštář.** Základ o výkopu nic neví, vztah vede jen jedním směrem.
Základy tedy nemusejí na výkopy čekat ani se kvůli nim měnit. Podkladní beton a polštář patří základu (jsou to vrstvy s
materiálem a výkazem), výkop je jen přečte.

Až základy budou, u ručního výkopu se nabídne „Navázat na základ“. Sám se nic nepřepojí. Potom také zásyp odečte
skutečný objem základů.

## 6. Etapy

Za přepínačem `?flags=vykopy`, každá s ukázkovou scénou a nápovědou. Pořadí celé řady: T1a → T1b → T1c → T2 → T3 → T4 →
V1 → V2 → V3, V4 až po základech. V1 potřebuje jen T1a a T1b. Kdybys výkres výkopů potřeboval dřív než situaci, jde V1
a V2 předsunout.

### V1 Výkopy a objemy
Formát dat: seznam `earthworks` (+1).
1. Jáma 10 × 8 m, hloubka 2 m, svislé stěny, rovný terén: 160 m³.
2. Tatáž jáma se svahem 1 : 1 má 242,7 m³.
3. Rýha 10 m × 0,6 m, 0,5 m pod dnem jámy: 3,0 m³ a jáma se nezmění.
4. Jáma z domu s odsazením 600 mm: posunu stěnu o 1 m, jáma i objem se změní, jedno Zpět vrátí obojí.
5. Obrys nakreslím myší s délkou napsanou číslem; příkaz dá tentýž výkop.
6. Jedna strana s pažením a tři se svahem: horní hrana u pažené strany leží nad dnem.
7. Terén klesne pod dno: jáma tam skončí a objem není záporný.
8. Ornice 100 m² × 0,20 m: 20 m³ a jáma pod ní je o tolik menší.
9. Svislá stěna 0,9 m bez pažení vyvolá upozornění.
10. Výkaz jde na výkres i do CSV a uvádí, z jakého terénu počítá.

### V2 Výkres výkopů
Formát dat: styl *Výkopy*, fáze u pohledu, sklopený řez, vytyčovací body (+1).
1. Dno jámy je nejsilnější čára, dno rýhy a horní hrana střední, svah čárkami od horní hrany.
2. Každá figura má značku a výšku dna v rámečku. Změním dno a výška se přepíše v půdorysu, řezu i tabulce.
3. Řez ve fázi „výkop“ nemá dům ani základy, ve fázi „upravený terén“ nemá jámu.
4. Souřadnice rohu domu v tabulce sedí na 1 cm s polohou projektu.
5. Dům je jen obrysem, tlustě čerchovaně se dvěma tečkami.
6. PDF 1 : 50 i 1 : 100 sedí na měřítko a vrstvy jdou vypnout.
7. Kóta dna se nepřekrývá s vedlejší, nebo jde odtáhnout na odkazovou čáru.

### V3 Násypy, schéma a bilance
Potřebuje T3. Formát dat: ruční násyp a síť schématu (+1).
1. Plošina 10 × 10 m o 1 m výš na rovině: násyp 144,2 m³ ve výkazu.
2. Barevné schéma a výkaz dají stejný součet do 1 %.
3. Výkop 100 m³ a násyp 60 m³: přebytek 40 m³, s nakypřením 22 % 48,8 m³.
4. Žádná zemina není ve výkazu dvakrát (součet fází = rozdíl rostlého terénu a dna výkopů).

### V4 Výkopy ze základů
Až po základech, stačí jejich etapa Z1. Formát dat: zdroj obrysu `foundations` (+1).
1. Z pasu 0,5 m vznikne rýha s pracovním prostorem podle nastavení.
2. Snížím základovou spáru o 100 mm: dno klesne o 100 mm.
3. Přidám podkladní beton 100 mm: dno klesne o dalších 100 mm, základ se nehne.
4. Zásyp odečte objem základů.
5. Pas se dvěma odskoky dá rýhu se třemi úrovněmi dna.
6. Ruční výkop jde na základ navázat a zase odpojit.

**Odhad:** V1 a V2 velké, V3 střední, V4 malá.

## 7. Příkazy a dotazy pro AI

| Příkaz | Co dělá | Etapa |
| --- | --- | --- |
| `earthwork.create`, `update`, `delete` | jáma, rýha, patka, ornice, násyp | V1, V3 |
| `earthwork.fromWalls` | jáma z obvodu domu | V1 |
| `earthwork.setSide` | svah nebo pažení jedné strany | V1 |
| `earthwork.detach` | rozpojí vazbu na dům nebo základ | V1 |
| `view.setTerrainPhase` | fáze pohledu | V2 |
| `earthwork.fromFoundations`, `earthwork.linkFoundation` | výkop ze základů | V4 |

Dotazy: `earthwork.list` (značka, dno, plocha, objem), `earthwork.balance` (bilance), `earthwork.stakeout` (vytyčovací
body).

## 8. Rozhodl Code (k potvrzení)

1. Výkop je samostatný prvek, v IFC podle druhu `IfcEarthworksCut` nebo `IfcEarthworksFill`.
2. Čtyři fáze jsou jen způsob zobrazení, ne čtyři uložené terény.
3. Výchozí obrys je z domu, 600 mm kolem. Výchozí svah 1 : 0,5.
4. Značky J, R, P, Z, N, O a číslo; čísla figur podle normy jako volba.
5. Nejsilnější čára je dno jámy, podle výuky k ČSN 01 3420.
6. Těžitelnost se ukládá jako třída i skupina, nakypření se předvyplní podle skupiny.
7. Objemy v rostlém stavu, nakypřený jen jako sloupec navíc.
8. Výkres černobíle, barvy jen na obrazovce a ve schématu.
9. Podkladní beton a polštář patří základu, výkop je čte.
10. Výkopy až po situaci, výkopy ze základů až po základech.

## 9. Co zůstalo nedoložené

- Přesné znění ČSN 01 3420, hlavně kapitoly o výkopech a úpravách terénu. Čáry jsou z výuky.
- Tabulka kubatur přímo na výkrese, značky sondy, lavičky a sjezdu.
- Rozdílná šrafa zásypu a násypu, české barvy.
- Pravidlo rozpočtových soustav pro šířku pracovního prostoru a pro odečet základů ze zásypu.
- Jak přesně zní přechod na nové předpisy po 1. 1. 2027.

Otázku pro tuto část nemám. Jediná otázka celého návrhu je v `navrh-teren.md` kap. 11.
