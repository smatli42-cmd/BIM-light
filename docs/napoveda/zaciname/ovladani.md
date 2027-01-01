---
id: ovladani
nazev: Ovládání myší a klávesnicí
oddil: Začínáme
poradi: 2
---
## Myš

- **Kolečko** přibližuje k místu kurzoru, **prostřední tlačítko** posouvá výkres.
- Na **touchpadu** přibližuje posun dvěma prsty i štípnutí.
- **Klik** na prvek ho vybere, **Shift+klik** přidá další, **tažení z prázdného místa** vybere rámečkem.
- **Podržení** myši nad prvkem ukáže kartu s jeho údaji (délka, plocha…).
- **Prvky nad sebou** (místnost na desce, trám v desce, prvek ve skupině): **Tab** předvybere další prvek pod
  kurzorem, **Shift+Tab** předchozí. Karta se hned přepne na tento prvek a dole ukáže pořadí, např.
  „2 / 3 – Tab další“; **klik** vybere právě ten prvek. Pohyb myší mimo prvek Tab zruší. Platí v půdorysu,
  v řezu i ve 3D a v nástrojích, které čekají klik na prvek (Trám). Typicky: najeď na popisku místnosti, Tab →
  deska pod ní, klik → vlastnosti desky.
- **Tažení posune vybraný prvek**, i když je nad ním nebo pod ním jiný (klik bez tažení vybírá jako obvykle).
- Kreslení: klik = bod, další klik = další bod; **Enter** nebo dvojklik dokončí.
- **Okno řezu a pohledu** se ovládá stejně jako půdorys: šipky posunou výběr (vodorovně po řezu a svisle),
  **Home** ukáže celý řez, **Z** vybrané, **F3** vypne přichytávání, **F8** drží vodorovně / svisle, **Esc** bez
  rozdělaného kroku vrátí Výběr. Vložit (Ctrl+V) a Měřítko jdou jen v půdorysu.

## Výběr rámečkem a Ctrl+A

- **Rámeček** = tažení myší z prázdného místa. **Zleva doprava** vybere jen prvky, které jsou v rámečku celé;
  **zprava doleva** i ty, kterých se rámeček jen dotkne.
- Rámeček bere **všechny druhy prvků**, které jsou v pohledu vidět a nejsou zamčené: stěny, okna a dveře,
  desky a otvory v nich, střechy, trámy, schodiště, zábradlí, místnosti, kóty, výškové kóty, značky řezů
  i 2D kresbu. Co je skryté (vrstva, skrytí v pohledu, jiný styl pohledu), se nevybere.
- **Shift + rámeček** přidá k tomu, co už je vybrané – nic se neubere. Stejně **Shift+klik** přidá nebo ubere
  jeden prvek.
- **Ctrl+A** vybere vše, co jde v pohledu vybrat a **patří otevřenému podlaží**. Schodiště z podlaží pod ním, které
  je v půdorysu vidět, nevezme; vybereš ho klikem. **Delete** pak smaže celý výběr najednou a **Ctrl+Z** ho jedním
  krokem vrátí.
- U domu s **více podlažími** nechá Ctrl+A stát i značky řezů a pohledů, protože patří celému domu. Stavový řádek to
  napíše. Značku řezu přidá **Shift+klik**. Dům s jedním podlažím bere značky řezů také.
- **Filtr výběru** (stěny, desky, místnosti, kóty) vypne celou kategorii pro klik i rámeček; druhy bez
  přepínače (schodiště, zábradlí, střechy, 2D kresba, řezy) se vybírají vždy.
- V režimu **Izolovat popisy** jde vybrat jen kóty. Značky pohledů zatím vybrat nejdou.
- Typicky: vyber rámečkem půl místnosti, Shift + rámečkem přidej schodiště, **M** přesune vše dohromady.
  Zkus na [ukázce](ukazka:registr-druhu).

## Skrýt a izolovat výběr, vrstvy označených

- Vybraný prvek je na plátně modře obtažený – stěna, deska, střecha, trám, schodiště (nášlapy) i zábradlí
  (osa madla), ať jsi ho vybral klikem, rámečkem nebo Ctrl+A.
- **Alt+H** vybrané v okně dočasně skryje, **Alt+I** ukáže jen vybrané (izolace), **Alt+R** vrátí vše. Totéž
  je v info boxu (oddíl Zobrazení v okně) a v nabídce pravého tlačítka. **Skrýt v pohledu** skryje trvale –
  pohled si to pamatuje – a **Odkrýt vše** to vrátí.
- Jde to pro **všechny druhy** ve výběru: stěny, okna a dveře, desky, střechy, trámy, schodiště, zábradlí,
  místnosti, kóty, značky řezů i 2D kresbu, v okně řezu také jeho kóty a popisy. Izolace prvku stavby nechá
  kóty a 2D kresbu být.
- **Vrstvy označených** (spodní lišta › ikona Rychlé volby vrstev): **Skrýt vrstvy označených** skryje vrstvu každého vybraného
  prvku, **Skrýt ostatní vrstvy** nechá jen je. Vrstva je přepínač viditelnosti celé kategorie prvků; bere se
  z druhu prvku, u kót a 2D kresby je to jejich skupina anotací. Funguje s jakýmkoli vybraným prvkem – i s deskou,
  střechou, trámem, schodištěm a zábradlím.
- Co nakreslíš v režimu **Upravit skupinu** (stěnu, desku, trám i schodiště se zábradlím), patří po **Hotovo**
  skupině.
- Typicky: vyber schodiště → Alt+I → uprav ho bez okolí → Alt+R. Nebo vyber desku → Skrýt vrstvy označených →
  desky z půdorysu zmizí. Zkus na [ukázce](ukazka:registr-druhu).
- Pro AI totéž příkazy `view.hideTemporary`, `view.isolateTemporary`, `view.hideElements`
  a `view.setLayerStates`.

## Nástroj ve 3D okně

Ve 3D okně zatím jde jen **vybírat**, kreslit **trám**, vložit **střešní okno** a **spojit prvky**. Když klikneš do 3D okna s nástrojem,
který tam nejde (Stěna, Deska, Střecha, Okno, Kóta…), přepne se nástroj na **Výběr** – klik na prvek ho vybere
a info box ukáže jeho vlastnosti. Nástroje, které ve 3D nejdou, jsou v paletě zašedlé s bublinou „ve 3D zatím
nejde“ a jejich klávesa nic nezapne. Kurzor ve 3D ukazuje nástroj: šipka = Výběr, kříž = Trám / Střešní okno / Spojit.
Po **návratu do půdorysu** (klik do jeho okna) se vrátí nástroj, se kterým jsi tam pracoval – jako v Archicadu,
který si nástroj pamatuje po okně. Když jsi ve 3D zvolil jiný nástroj (Trám), zůstane.

## Klávesnice první

- Klávesy jdou vždy do výkresu, výkres si bere fokus při najetí myší.
- Do číselného pole panelu, okna i kóty jde napsat **výpočet**: `1200+300`, `3000/4`, `2*(600+18)`. Enter zapíše
  výsledek; co spočítat nejde (`10/0`, `5+`), se odmítne a zůstane původní číslo.
- Během kreslení se **čísla píšou rovnou** do trackeru u kurzoru (délka, úhel, ΔX / ΔY); **Tab** přepne pole,
  **Enter** potvrdí.
- **Míry jsou v milimetrech.** Napíšeš-li stěně délku kratší než 50 (třeba `4`), stěna vznikne a hláška nabídne
  *Změnit na 4 000*.
- **Ctrl+Z** vrátí poslední změnu, **Ctrl+Y** ji zopakuje – co vrátí v úpravách skupiny, v dialogu
  a při kreslení, je na stránce [Zpět a Znovu](napoveda:zpet-znovu).
- **C** přepíná, ke kterému bodu se kurzor přichytí, když je jich víc.

## Směr při kreslení a tažení rohu

Čára i tažená hrana se sama srovná vodorovně, svisle nebo po kroku úhlu. **Shift** drží jen vodorovně a svisle,
**Alt** přichytávání vypne a napsaná délka nebo úhel má přednost.

**Zkouší se** (adresa s `?flags=smer-u-kurzoru`): směr se srovná, jen když je kurzor do 4 bodů obrazovky od přesného
směru. Roh desky s hranou 13 m tak jde posunout i o 100 mm a zůstane, kde ho pustíš. Když chceš jemnější posun,
**přibliž si výkres**. Zkus na [ukázce](ukazka:dlouha-hrana).

## Otočení výběru

**Otočit (R)** platí pro všechny prvky (stěny, desky, okna, nábytek, 2D kresbu…). Střed otáčení se přichytí
ke **středu výběru** (střed obdélníku kolem všech vybraných prvků, při výběru ho ukazuje značka), ke středu
každého prvku, k jeho rohům, koncům a středům hran. Pak klikni výchozí a koncový směr: úhel skáče **po 45°**.
Krok změníš ve spodní liště v nabídce **Přichytávání ▾** (**Krok úhlu otáčení** 5–90°), **Shift** nebo vypnuté
přichytávání (F3) dovolí volný úhel a přesný úhel jde napsat a potvrdit Enterem. Stejně se chová střed
a úhel radiálního **Pole (P)**.

**Přesunout (M)** a **Kopírovat (K)** přichytávají stejně: bod odkud i bod kam se chytí ke středu výběru,
ke středům prvků, k jejich rohům, koncům a středům hran.

**Celý dům** otočíš nebo posuneš bez vybírání: **Otočit ▾ › Celý dům…** (úhel a střed otáčení, výchozí je střed
domu) a šipkou **▾** vedle Přesunout › **Přesunout celý dům…** (o kolik doprava a nahoru). Vezme všechna podlaží i se skrytými a zamčenými
prvky, řezy, pohledy kolem domu, kóty a 2D kresbu; míry, výkazy a objemy se nezmění. **Terén, pozemky, sítě
a natočení projektu zůstanou na místě.** Spáry dlažby drží směr z typu povrchu, ty natočíš v povrchu. Jeden krok
Zpět všechno vrátí.

<!-- generuje: klavesy Celá aplikace, Výkres -->

## Editory

Všechny editory mají jeden rámeček. Editor skříně, Editor 2D a razítko
mají nad kresbou řádek s názvem, *Další ▾* a tlačítky *Zahodit* / *Hotovo*. Značka předmětu
má *Hotovo* v patičce okna.

## Související

- [Všechny klávesy](napoveda:klavesy) · [Prostředí aplikace](napoveda:prostredi)
