---
id: steny-tvar
nazev: Tvary stěny
oddil: Prvky stavby
poradi: 12
---
Stěna má v BIM-light stejně jako v Archicadu několik **geometrií**: **rovná** (stálá tloušťka podle typu),
**zakřivená** (oblouk), **lichoběžníková** (různá tloušťka na začátku a na konci – v půdorysu klín) a
**z obrysu** (libovolný uzavřený tvar z úseček a oblouků, jeden materiál).

## Lichoběžníková stěna

Lichoběžníková stěna je **přímá** stěna, která má na začátku jinou tloušťku než na konci. Skladba zůstává:
mění se jen **proměnná vrstva** (výchozí nosná – nejtlustší jádro, jako vrstva „Variable“ v Revitu), omítky
a izolace drží tloušťku. **Referenční čára** stojí; šikmý je líc na straně tloušťky (u referenční čáry v ose
oba líce souměrně).

Stěna se chová jako každá jiná: napojí se v rozích a v T (i na šikmý líc), otvory mají ostění kolmo na
referenční čáru, řez, pohled, 3D, výkaz stěn (plochy a objemy) i export IFC (IfcWall s tělem lichoběžníku)
počítají se skutečným tvarem.

### Jak na to

1. Nástroj **Stěna**, v info boxu **Geometrická metoda › Lichoběžníková**.
2. V sekci **Lichoběžníková stěna** napiš **tloušťku na začátku** a **na konci** (Enter). Tracker u kurzoru je
   ukazuje vedle délky a úhlu.
3. Klikni začátek a konec stěny (délku lze napsat jako u rovné stěny).

Existující přímou stěnu změníš na lichoběžníkovou v info boxu vybrané stěny, sekce **Geometrie stěny**
(tloušťky na začátku a na konci). Vybraná lichoběžníková stěna má na rozích šikmého líce **kosočtverečné
úchyty**: tažení mění tloušťku na svém konci (číslo = tloušťka, Enter). Tlačítko **Rovná** vrátí tloušťku
podle typu.

### Typické postupy

- **Klín u terasy nebo opěrná zídka:** metoda Lichoběžníková, tloušťky 400 a 250, výška pevně 1 000.
- **Zesílení zdi v místě nosníku:** rozděl stěnu (X) a jedné části nastav lichoběžník.
- Rozdělení stěny zachová tloušťku v místě řezu, sloučení (Smazat uzel) vrátí jeden lichoběžník.

### Časté potíže

- **Zakřivit lichoběžníkovou stěnu nejde** (jako v Archicadu) – nejdřív **Rovná**, pak zakřivit.
- **Tloušťka se odmítne**, když by byla menší než stálé vrstvy skladby (proměnná vrstva musí zůstat kladná).

Vyzkoušej ve scéně [Lichoběžníková stěna](ukazka:stena-lichobeznik).

## Stěna z obrysu

Stěna z obrysu (v Archicadu „mnohoúhelníková“) má **libovolný uzavřený obrys** z úseček a oblouků – pilíř,
sloup, zaoblená zídka, záhon. Má **jeden materiál** (typ s jednou vrstvou, např. *ŽB stěna 200* nebo
*Zdivo 300*), **výšku a vazby** jako každá stěna (podlaží, vršek k podlaží, pevná výška). Se sousedními
stěnami se **nenapojuje vrstvami**; kde se překrývají, vyhraje vyšší **priorita materiálu** (železobeton
ořízne zdivo), při shodě obyčejná stěna.

### Jak na to

- **Obrysem:** nástroj **Stěna › Z obrysu**. Klikej body obrysu jako u řetězové čáry (M = oblouk, číslo =
  délka, Tab = úhel). Klik na první bod nebo Enter obrys uzavře a vznikne stěna.
- **Kouzelnou hůlkou:** **Stěna › Kouzelná hůlka** a klik do oblasti, kterou ohraničují 2D čáry nebo líce
  stěn – vznikne stěna přesně v ní (oblouky se rozloží na krátké úsečky).
- **Převodem 2D čáry:** vyber uzavřenou 2D čáru (uzavřená řetězová čára, obdélník, kružnice, obrys šrafy)
  a v info boxu **Převést na stěnu**. Čára zůstane.

Vybraná stěna z obrysu má **úchyty v uzlech obrysu** – tažení uzel posune. Přesun, kopie, otočení
a zrcadlení fungují jako u ostatních prvků; konce ani zakřivení referenční čáry se netáhnou.

### Časté potíže

- **Typ s více vrstvami nejde** – stěna z obrysu má jen jeden materiál; zvol jednovrstvý typ.
- **Otvor do stěny z obrysu zatím vložit nejde.**
- **Kouzelná hůlka nic nenašla** – oblast musí být úplně uzavřená (čáry se musí dotýkat nebo křížit).

Vyzkoušej ve scéně [Stěna z obrysu](ukazka:stena-obrys).

## Rozdělení stěny a co na ní visí

Nástroj **Rozdělit** (klávesa X) a klik na stěnu ji rozdělí na dvě stěny spojené v uzlu. Stejně pracuje
**Vybourat úsek stěny** a **Oříznout** uprostřed stěny. Všechno, co na stěně viselo, zůstane na místě a patří
té části, u které leží:

- **Okna, dveře a elektro prvky** přejdou na svou část i s kótami k jejich hranám.
- **Kóty** měří dál totéž: kóta k čelu na konci stěny přejde na novou část, kótovací čáry se nepohnou.
  Délková kóta líce (jedna stěna = jedna délka) zůstane u první části.
- **Značka typu** zůstane, kde byla; druhou část označíš tlačítkem *Označit všechny stěny*.
- **Deska s obrysem podle stěn** sleduje obě části (obrys dostane v místě rozdělení bod).
- **Pozednice** na koruně dělené stěny zůstane celá na místě jako volný trám (vazbu na zeď ztratí).
- **Stěna ve skupině:** obě části zůstanou ve skupině a rozdělení se přenese do všech propojených skupin.

Když příkaz cestou něco smaže, **řekne to hláškou** – například „Se stěnou zanikl 1 elektro prvek“ po smazání
stěny se zásuvkou, nebo že přenos změny do propojených skupin smazal kótu či značku, která nebyla součástí
skupiny. Jedno **Zpět** vrátí vše.

Vyzkoušej ve scéně [Rozdělení stěny](ukazka:rozdeleni-steny).

## Sloučení dvou stěn a kóty

Dvě stěny stejného typu, které leží v jedné přímce a stýkají se v uzlu, sloučíš do jedné: vyber stěnu,
klikni na její uzel a v paletě zvol **Smazat uzel** (opak rozdělení stěny, klávesa X). Otvory, elektro,
značka typu i výškové kóty zůstanou na místě.

**Půdorysné kóty zůstanou také** (jako v Revitu): kóty k lícům, ose, vzdálenému čelu a k oknům a dveřím
druhé stěny se převážou na sloučenou stěnu a kótovací čára se ve výkresu nepohne. **Čelo ve společném
uzlu zaniká** – dvě kóty jedné řady, které k němu vedly z obou stran, se spojí v jednu (1 000 + 2 500 →
3 500); kóta, která vedla jen k němu a nemá souseda, se smaže. Dvě stejné délkové kóty obou stěn zůstanou
jednou. Jedno **Zpět** vrátí obě stěny i všechny kóty.

- **Sloučení se odmítne kvůli zamčené kótě**, když by se její hodnota změnila (např. zamčená délka jedné
  části) – kótu nejdřív odemkni.
- Dvě zamčené kóty k uzlu se spojí v jednu zamčenou se součtem; je-li zamčená jen jedna, spojená je odemčená.

Vyzkoušej ve scéně [Kóty při sloučení stěn](ukazka:slouceni-koty).

<!-- generuje: prikazy Stěna -->
