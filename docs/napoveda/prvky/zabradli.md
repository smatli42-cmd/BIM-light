---
id: zabradli
nazev: Zábradlí
oddil: Prvky stavby
poradi: 43
nastroje: [railing]
skupiny: [Zábradlí]
---
**Zábradlí** je samostatný prvek s **trasou**. Trasa se skládá z úseků: **strana schodiště** (vede souvisle po
ramenech i podestách), **hrana desky** (balkon, galerie, okraj otvoru) nebo **volná čára** v podlaží. Úsek na
schodišti nebo desce jde za svým hostitelem – když změníš šířku schodiště nebo obrys balkonu, zábradlí se
přepočítá samo (jako asociativní zábradlí v Archicadu). Jedno zábradlí může vést ze schodiště rovnou po hraně
balkonu.

## Jak na to

1. Nejrychleji: u schodiště nastav *Zábradlí po nakreslení* (vlevo / vpravo / obě strany) – zábradlí se
   vytvoří se schodištěm.
2. Nástroj **Zábradlí** v paletě vlevo (*Shift+R*), v info boxu zvol trasu:
   - **Volně** – kliky body trasy, nebo směr myší, délka a Enter (`2500` Enter, dolů `1200` Enter; *Tab* = úhel).
     Enter bez čísla / dvojklik trasu dokončí, Backspace ubere číslici, pak bod;
   - **Na schodiště** – klik do schodiště u strany, kam zábradlí patří;
   - **Po hraně desky** – klik na první a poslední hranu desky (Enter = jen jedna hrana).
3. Výšku madla nech prázdnou – spočítá se podle normy; vyplň ji jen, když chceš jinou.

**Zábradlí po hraně desky drží své hrany.** Když obrys desky upravíš (přidáš nebo ubereš bod, posuneš hranu,
desku zrcadlíš), zábradlí zůstane na hranách, kde bylo; bod přidaný uvnitř jeho úseku do trasy patří. Když
hrana se zábradlím z obrysu zmizí, úsek zábradlí zanikne a program to řekne hláškou (Zpět ho vrátí).
Vyzkoušej ve scéně [Zábradlí na hraně desky](ukazka:zabradli-hrana-desky).

**Zábradlí ve skupině.** Balkon s volným zábradlím a stěnami označ a dej **Ctrl+G**; kopie na další podlaží má
zábradlí ve stejné výšce nad svou podlahou a změna v jednom patře se projeví ve všech. Zábradlí po hraně desky vezmi
do skupiny i s deskou; zábradlí na schodišti jde se schodištěm samo.

## Přesná poloha volného zábradlí: dočasné kóty

Vybrané volné zábradlí ukáže odstup **osy** svého nejdelšího úseku od stěny, hrany desky nebo otvoru.
Klik na číslo, nová hodnota a **Enter** posune celou trasu. Zábradlí na schodišti a na hraně
desky kóty nemá, polohu mu drží hostitel. Vyzkoušej ve scéně [Dočasné kóty dalších prvků](ukazka:docasne-koty-prvky-2).

## Výška podle ČSN 74 3305

Program spočítá **volnou hloubku** – o kolik je spodek zábradlí nad nejbližší deskou pod volnou stranou (bez
desky nad terénem ±0,000). Podle ní je výška **900** (do 3 m), **1000** (do 12 m) nebo **1100** mm. Na
schodišti se měří svisle od přední hrany stupně, na podestě a desce od nášlapu; přechod ze šikmé části do
vodorovné je plynulé zalomení jeden stupeň před ramenem.

## Typ zábradlí

Na rameni stojí sloupek **na stupni** – na každém n-tém stupni a na všech **na stejném místě** (u přední hrany,
uprostřed, u zadní hrany); n je největší, při kterém rozteč po sklonu nepřesáhne největší rozteč typu, poslední
stupeň ramene sloupek má vždy. Sloupek stojí **na nášlapu** (kotvení shora), nebo je **kotvený z boku** do
schodnice – pak celé zábradlí leží **vně okraje** ramene nebo desky a sloupek sahá pod nášlap o délku
kotvení. Vršek sloupku a prutů je **seříznutý podle madla**, takže ve sklonu ramene na madlo navazuje. Na podestě a desce jsou sloupky v lomech, na koncích a mezi nimi
rovnoměrně.

Typ určuje **madlo** (kulaté / obdélníkové i ploché), **sloupky** (průřez, největší rozteč – sloupky jsou vždy
na začátku, konci a v každém lomu trasy), **výplň** (svislé pruty, vodorovná lanka ve sklonu ramene, sklo,
plech, bez výplně) se spodní mezerou a **přesah madla** za první a poslední stupeň. V knihovně jsou typy *Ocel –
svislé pruty*, *Ocel – vodorovná lanka* a *Sklo s madlem*. Typy upravíš v **Editoru typů › Zábradlí** (tlačítko
*Správce typů…* v info boxu). Velký náhled v něm zvýrazní, co mění pole pod myší; podrobně
[Typy trámů a zábradlí](napoveda:typy-tramu).

## Profily, přesah a konce

**Profil madla** vybereš z nabídky: kovová trubka, jekl, plochá ocel, ovál, dřevěné kulaté a dřevěné hranaté;
**profil sloupku**: jekl, trubka, plochá ocel, dřevěný hranol. Volba nastaví i rozměry a materiál (ocel / dřevo),
rozměry pak můžeš změnit.

**Přesah madla** se zadává zvlášť **na začátku** a **na konci**. Z typu platí na konci na rameni schodiště (přes
první a poslední stupeň); u vybraného zábradlí ho jde zadat i jinde (prázdné = z typu). Kontrola ČSN hlásí
krátký přesah na každém konci zvlášť.

Vybrané zábradlí má na **koncích modré úchopy**: tažením konec **prodloužíš** (ve směru krajního úseku, na rameni
ve sklonu) nebo **zkrátíš** – i u zábradlí po schodišti a po hraně desky. Délku jde zadat i číslem v info boxu
(*Madlo a konce*). Ukázka: [úpravy zábradlí](ukazka:zabradli-upravy).

## Kontrola ČSN 74 3305

Info box ukazuje nahoře **Kontrolu ČSN 74 3305**: výška madla proti požadované, mezera výplně a spodní mezera
(koule 120 mm), **lezitelnost** výplně (vodorovná lanka jsou výstraha tam, kde se pohybují děti) a přesah
madla. Kontrola **upozorní, nebrání**. Hodnoty jsou zatím z druhotných zdrojů a čekají na ověření v textu
normy (příkaz `railingRules.update`). Schodiště bez zábradlí hlásí výstrahu ve své kontrole.

## Kresba

V půdorysu se madlo kreslí **jednou čarou** v ose, v jemné podrobnosti **dvěma čarami** a se sloupky. Část nad
rovinou řezu (na rameni nad zlomem) je dvojčerchovaně jako schodiště, v podlaží nad je zábradlí schodiště celé
plně. Všechny čáry jsou tenké (pero 1); změníš je v [Nastavení zobrazení](napoveda:nastaveni-zobrazeni) ›
*Významy čar* › *Schodiště a zábradlí…* V řezu a ve 3D se kreslí madlo, sloupky a výplň; do IFC jde jako
**IfcRailing**.

## Typický postup

1. Nakresli schodiště se *Zábradlím po nakreslení* na volné straně.
2. Vyber zábradlí, v záložce *Typ* zvol výplň (např. lanka) a průřez madla.
3. U balkonu přidej k trase hranu desky (AI: `railing.update` s dalším úsekem), nebo nakresli zábradlí po hraně
   desky nástrojem.
4. Zkontroluj výšku a výplň v Kontrole ČSN a výsledek ve 3D. Ukázka: [zábradlí](ukazka:zabradli).

## Příkazy

<!-- generuje: prikazy Zábradlí -->
