---
id: vyskove-koty
nazev: Výškové kóty v řezu
oddil: Anotace a pohledy
poradi: 5
nastroje: [levelDim]
skupiny: []
---
**Výšková kóta** ukazuje výšku hrany nad ±0,000 v metrech. Výchozí zápis má 3 desetinná místa a znaménko
(*+7,951*, *−0,150*, *±0,000*); změnit ho jde v sadě, viz *Zápis výšky* níže. Hodnota se počítá z modelu – po změně výšky prvku nebo skladby se sama
přepočítá. V řezu má dva tvary značky:

- **Praporek** (ČSN 01 3420) – trojúhelník hrotem na úrovni, text nad ním. Výchozí, pro řezy a pohledy.
- **Šipka s odkazovou čarou** – otevřená šipka (dvě čárky do „V“) hrotem na hraně, z hrotu svislá čára
  a vodorovné rameno, hodnota nad ramenem. Pro **detaily a skladby**, hlavně vodorovné vrstvy střech
  a podlah, kde praporek nemá místo.

## Jak na to

1. V okně řezu zvol nástroj **Výšková kóta**. V info boxu nástroje vyber **Tvar v řezu** (praporek / šipka).
2. Klikni na hranu prvku, na úroveň podlaží nebo na **hranici vrstev skladby** desky či střechy –
   čárkovaná čára ukáže, co se chytí. Klik do plochy prvku vezme jeho bližší líc.
3. Kóta je hned vložená. **Esc** ukončí nástroj.

Vrstvu střechy jde okótovat až po její nakreslený konec: na hraně okapu i tam, kde se střecha vikýře napojí na hlavní
střechu. Klik těsně vedle konce vezme konec.

Střecha **viditelná za řezem** nebo v pohledu (hřeben, okap, hrana štítu) a **dno kaslíku na trám** se zkouší
s přepínačem `koty-v-rezu`, viz [ukázka kót podkroví](ukazka:koty-v-rezu).

## Úpravy

- **Tažení šipky** – hrot zůstane na hraně, táhne se **rameno s hodnotou**: nahoru / dolů mění výšku lomu,
  přes hrot doleva / doprava přehodí stranu ramene. Myš pod hranou = šipka zespodu (hrotem nahoru).
- **Tažení praporku** ho posune po hraně; myš pod hranou = praporek pod hranou.
- V info boxu kóty: **Tvar v řezu**, **Strana ramene**, absolutní kóta (m n. m. Bpv), zámek. **Del** smaže.
- Zamčenou kótu nejde posunout ani změnit, smazat jde.

## Rostlý terén (RT) z terénu nebo ručně

Je-li v projektu [terén](napoveda:teren), kóta terénu v půdorysu (značka kroužek) má u **RT** volbu:

- **z terénu** – výchozí, RT je výška terénu v bodě kóty. Po výměně nebo načtení podkladu se sama přepíše.
- **ručně** – tvoje číslo, zůstane i po výměně podkladu. Liší-li se od terénu o víc než 5 cm, ohlásí to *Kontrola
  modelu* a nabídne přepnutí na hodnotu z terénu.

V řezu a pohledu klikni nástrojem **Výšková kóta** na čáru terénu: vznikne **RT=…** v tom místě. **UT** (upravený
terén) se zadává ručně.

## Kóty terénu v řezu

S terénem v projektu stačí v info boxu řezu **Okótovat ▸ Terén u domu**. Bez kót v půdorysu vloží RT na čáru terénu po
obou stranách domu.

Jinak se terén v řezu kótuje z **kót terénu u nároží v půdorysu** (kroužek s RT / UT, nástroj Výšková kóta
v půdorysu, značka kroužek): u každého rohu,
který je v řezu vidět (v šířce řezu, na rovině řezu nebo za ní), přibude plný praporek **UT=−0,150** nad
čarou a **RT=−0,350** pod ní. U pohledu (fasády) se přední a zadní roh promítnou na stejné místo – kótu dostane
bližší (přední). Praporky stojí kousek od rohu ven od budovy (vlevo za značkami podlaží) a jdou s rohem.
Hodnotu i popisek berou z kóty v půdorysu: změníš RT / UT v půdorysu (nebo popisky terénu v sadě) a řez
se přepočítá; smažeš kótu terénu – zmizí i její praporky v řezech. Co se vkládá (RT, UT, obojí), říká
nastavení popisků terénu v sadě. Stejně jde jedním klikem okótovat **Parapety a nadpraží** všech
viditelných oken a dveří.

## Plné praporky

Podle ČSN 01 3420 je relativní kóta (k ±0,000) **prázdný** trojúhelník, absolutní kóta (m n. m.) a terén
**plný**. Volba sady **Značka výškové kóty › Vždy plný trojúhelník** vyplní všechny praporky (jako v Arditu).
Platí pro všechny řezy a pohledy se stejnou sadou; Ctrl+Z vrátí.

## Zápis výšky a vzhled v sadě

**Sada ▾ › Nastavení sady…** ▸ skupina **Výškové kóty**. Platí pro sadu, nebo jen pro *Tento pohled*:

- **Hodnota výškové kóty** – velikost, písmo, desetinná místa, znaménko plus a zápis nuly.
- **Značka výškové kóty** – velikost, čára a *Vždy plný trojúhelník*.
- **Kóta terénu** – co se píše (RT, UT, obojí) a jejich popisky.

Vyzkoušej na [ukázce kót ve dvou sadách](ukazka:koty-styly).

## Typický postup – detail skladby střechy

Otevři řez detailu (měřítko 1:20), nástroj Výšková kóta, tvar **šipka**, klik na horní líc skladby – vznikne
kóta jako *+7,951* nad ramenem. Další šipky dej na rozhraní vrstev (např. EPS / ŽB) a rameno táhni tak,
aby se texty nepřekrývaly. Vyzkoušej v ukázce [Výšková kóta šipkou](ukazka:vyskova-sipka).

## Typický postup – terén v řezu

V půdorysu 1.NP dej k nárožím kóty terénu (kroužek, RT a UT), otevři Řez A, **Okótovat ▸ Terén u domu**. Praporky,
které překáží, táhni po výkrese. Vyzkoušej v ukázce [Řez – kóty terénu a plné praporky](ukazka:rezy-praporky).

## Pro AI

`planLevelDim.update` s `rtSource: "terrain" | "manual"` přepne RT; kóta na čáře terénu má
`ref: { kind: "ground" }`, výšky terénu podél řezu vrátí dotaz `terrain.profile`. `levelDim.terrain` (sectionId, volitelně planLevelDimIds a which: ut / rt / both) vloží kóty terénu s odkazem
`ref: { kind: "terrainMark", planLevelDimId, which }`; plné praporky, zápis výšky a popisky terénu
nastaví `display.setItems` (položky `levelDim.mark` a `levelDim.text`), stav ukáže `display.items`. `levelDim.create` s `marker: "arrow"` (volitelně `rise` v mm papíru a `side`), cíle včetně hranic vrstev
(`ref: { kind: "layer", elementId, boundary }`, 0 = horní líc) vrací dotaz `levelDim.targets`.
