# BIM-light – Základy: průzkum a návrh

**Stav: schváleno uživatelem 2026-12-23**, i s odpovědí na otázku z kap. 12: ztracené bednění je součást pasu.
Programuje se po krocích, stav v `STAV-zaklady.md`.
Maketa: [artifact](https://claude.ai/artifact/9G9B1XyiPdE4V8BK2SwvWG), popis obrazovek `maketa-zaklady.md`.
Navazuje na `navrh-teren.md` (jáma a rýhy) a na `rozhodnuti-prvky-stavby.md` kap. 12. Stav kódu: `main` b44aada8b,
formát dat 151.

Značky u zdrojů: **(souhrn)** = stránku jsem neotevřel, znám jen výtah z vyhledávače; **[N]** = nedoloženo.
Znění norem ČSN jsem neměl v ruce, hodnoty jsou z výuky ČVUT, příruček ČKAIT a odborných webů.

## 0. Shrnutí

**Jak je to dnes.** Program umí desku a stěnu, základy ne. Pas se dá jen obejít stěnou a patku má jedině schodiště.
Výkres základů ani výkaz betonu nejde udělat.

**Co navrhuji.** Nový prvek **Základ** ve dvou tvarech: **pas** pod stěnou a **patka** pod sloupkem. Základová deska
zůstane deskou, jen dostane funkci *základová*.

- **Založíš celý dům najednou.** Tlačítko *Založit pod stěnami* najde nosné stěny nejnižšího podlaží, ukáže seznam
  a náhled a udělá pasy i desku jedním krokem Zpět.
- **Pas jde se stěnou.** Posuneš stěnu, posune se. Změníš její tloušťku, změní se šířka. Rohy, T a křížení se spojí
  samy a beton v průniku se počítá jednou.
- **Pas má části po výšce:** dole prostý beton, nad ním ztracené bednění. Šířku, výšku a materiál zadáváš ty.
- **Půdorys základů je vlastní pohled** podle českých zvyklostí: pohled shora bez stěn a zeminy, s kótami, výškovými
  kótami a popisy.
- **Kontrola upozorní** na nosnou stěnu bez základu, mělkou základovou spáru a pas mimo stěnu.
- **Statiku program nenavrhuje.** Rozměry v typech jsou příklad, ne doporučení.

**Postup:** pět etap. První dá pasy pod stěnami, řez, půdorys základů a výkaz. Funguje bez terénu.

**Otázka z kap. 12 je zodpovězená** (2026-12-23): ztracené bednění je součást pasu, ne samostatná stěna.

## 1. Co v programu je a na co se naváže

| Věc | Dnes | V návrhu |
|---|---|---|
| Deska | funkce nosná, podlaha, podhled, střešní; hrany vázané na stěny; v knihovně „ŽB základová deska 300“ | přibude funkce **základová** |
| Stěna | příznak nosná, funkce i „základová“ a „opěrná“, výškové pásy typu | příznak nosná řekne, kde má být základ; stěna sama se nemění |
| Pata stěny | stěna sjede k nosné desce přes podlahu do 300 mm | beze změny, základ začíná pod nosnou vrstvou desky |
| Vztahy | jediný druh: napojení stěn | druhý druh: **základ – stěna / sloupek** |
| Sloupek | role trámu | patka se váže na něj; sloup jako vlastní prvek není součást návrhu |
| Patky schodiště | díl schodiště 500 × 500 × 800 | zůstanou schodišti, ale půdorys základů a výkaz je vezmou s sebou |
| Otvor | jeden mechanismus otvoru v desce a stěně | prostup základem ho použije |
| Pohled | půdorys, řez, pohled, 3D | přibude druh **půdorys základů** |
| Terén | jen čísla RT a UT u kót | hloubka se měří od UT; po terénu z něj |
| Editor typů | 12 záložek | třináctá **Základy** |

Chybí i materiály *ztracené bednění* a *pěnové sklo*.

## 2. Průzkum praxe

### 2.1 Jak to dělají jiné programy

| Věc | Revit | Archicad | Allplan |
|---|---|---|---|
| Nástroj | [základ pod stěnou](https://help.autodesk.com/cloudhelp/2022/ENU/Revit-StructEng/files/GUID-6E880218-AFC9-41CE-8923-F244A2116D20.htm), patka, [deska](https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-E4FEE15E-1C83-4A98-836B-19A2E5469EBB.htm) | vlastní zřejmě [nemá](https://community.graphisoft.com/t5/Wishlist/Specialized-Foundation-Tools-Footings-Piles-and-Grade-Beams/idi-p/690796) (souhrn), obchází se stěnou nebo [profilem](https://community.graphisoft.com/t5/Modeling/Foundation-Method/td-p/9282/page/3) (souhrn) | [pas](https://help.allplan.com/Allplan/2020-1/1033/Allplan/10364.htm), [patka](https://help.allplan.com/Allplan/2026-1/1033/Allplan/10365.htm), [deska](https://help.allplan.com/Allplan/2020-0/1033/Allplan/10366.htm) |
| Vazba | na nosnou stěnu, jde s ní | žádná | pod střed stěny, horní hrana podle prvku |
| Tvar pasu | [šířka, tloušťka, přesahy](https://help.autodesk.com/cloudhelp/2026/ENU/Revit-StructEng/files/GUID-BA5CCD13-82D2-421B-A3FA-B7155A916E4C.htm), jen obdélník | profil | obdélník, stupňovitý, zkosený, profil |
| Víc stěn najednou | [Select Multiple](https://forums.autodesk.com/t5/revit-structure-forum/add-wall-strip-footings-to-multiple-walls/td-p/11531798) (souhrn) | ne | [N] |
| Rohy | uživatelé hlásí [nespojené rohy](https://forums.autodesk.com/t5/revit-structure-forum/wall-foundations-not-joining-properly/m-p/11587269) (souhrn) | jako stěny | podle priority průniku |
| Konec pasu | [přesah jen u nenapojeného konce](https://help.autodesk.com/cloudhelp/2014/ENU/Revit/files/GUID-5B9D026E-49C4-4F5B-A1EA-B16633A3094F.htm) | ručně | [N] |
| Posun osy | [excentricita](https://help.autodesk.com/cloudhelp/2020/ENU/Revit-Model/files/GUID-615AB37C-044C-4104-85BC-7FA8E29A5AE0.htm) u kusu | ručně | ano |
| Odskoky ve svahu | nástroj [není](https://www.autodesk.com/blogs/aec/2017/01/12/stepped-foundations-in-revit/) (souhrn) | [ručně](https://community.graphisoft.com/t5/Design-forum/Stepped-strip-footings/td-p/247577) (souhrn) | [N] |

**Co si beru:** vazbu, přesah konce a excentricitu z Revitu, tvary průřezu z Allplanu. **Co chci lépe:** jeden příkaz
pro celý dům, spolehlivě spojené rohy, víc částí nad sebou a odskoky jako vlastnost pasu.

### 2.2 Jak se zakládá rodinný dům

| Věc | Běžně | Zdroj |
|---|---|---|
| Hloubka spáry pod terénem | nejméně 0,80 m, u jílů F7 a F8 1,60 m | [ČKAIT TP 1.9.5](https://profesis.ckait.cz/dokumenty-ckait/tp-1-9-5/) |
| | 0,8 / 1,0 / 1,6 m podle zeminy, uvnitř domu až 0,5 m | [ČVUT, K124](https://kps.fsv.cvut.cz/upload/files/ps01-16-zakldn1.pdf) |
| | 0,80 / 1,00 / 1,20 m podle mrazové oblasti | [ČVUT, FA](https://www.fa.cvut.cz/studium/predmety/pozemni-stavitelstvi-ii/cviceni/2122_ps2_6ul_zaklady.pdf) |
| Pas | nejméně 500 × 500, přesah přes stěnu aspoň 100 na stranu | [estav.cz](https://www.estav.cz/cz/8688.zaklady-pro-rodinny-dum-hloubka-vyska-a-sirka-zakladoveho-pasu-1) |
| Výška pasu z prostého betonu | 1,73 × přesah (roznášení 60°) | ČVUT, FA |
| Ztracené bednění | tvárnice výšky 250, šířky 150–500, zálivka od C16/20, betonovat po 1 m | [estav.cz](https://www.estav.cz/cz/8719.zaklady-pro-rodinny-dum-betonove-ztracene-bedneni-pro-zaklady-3) |
| Deska na terénu (podkladní beton) | nejméně 100, běžně 150, síť 150 × 150 | [estav.cz](https://www.estav.cz/cz/8809.zaklady-pro-rodinny-dum-vyztuzeni-podkladniho-beotnu-3) |
| Štěrk pod deskou | 150–200, frakce 16/32 | [kolikmaterialu.cz](https://kolikmaterialu.cz/jaky-sterk-pod-zakladovou-desku/) (souhrn) |
| Deska místo pasů | na [XPS 2 × 120](https://www.estav.cz/cz/6321.zakladani-rodinneho-domu-na-polstari-z-tepelne-izolace-z-extrudovaneho-polystyrenu) nebo na [pěnovém skle](https://www.ceskestavby.cz/clanky/jak-se-zakladaji-stavby-na-sterku-z-penoveho-skla-25803.html) od 150 | odkazy v řádku |
| Sokl | izolace pod terén aspoň 800, hydroizolace 300 nad terén, fasáda přesahuje sokl o 30–50 | [dozor-brno.cz](https://dozor-brno.cz/poradna-detail-soklu.html) (komerční web) |
| Odstupňování ve svahu | po 500–600, asi 1 : 1 | ČVUT, FA |
| Prostup | potrubí volně, bez spoje uvnitř základu, posoudí statik | [diskuse TZB-info](https://forum.tzb-info.cz/115842-pruchod-kanalizace-pod-zakladovym-pasem) |
| Základový zemnič | pásek 30 × 3,5 nebo drát 10, krytí 50, uzavřený okruh, vývody | [DEHN](https://www.dehn-international.com/sites/default/files/media/files/DS162-zakladovy-zemnic-CZ.pdf) |

ČSN 73 1001 je zrušená. Platí Eurokód 7 a od července 2020 [ČSN 73 1004](https://www.tzb-info.cz/normy/csn-73-1004-2020-07).
Zdroje se v hloubkách liší, proto program hloubku **nevybírá**. Hlídá jen číslo, které zadáš.

### 2.3 Jak se kreslí výkres základů

Zdroje: výňatek z ČSN 01 3420 ([ČVUT, KPS](https://kps.fsv.cvut.cz/upload/files/zakreslovani_podklady.pdf)),
výuka [SPŠ stavební](https://www.spspb.cz/wp-content/uploads/2020/06/VY_32_INOVACE_SV_POS_17.pdf) a ČVUT FA (výše).

- **Není to řez ve výšce, ale pohled shora** s odmyšlenými stěnami a zeminou. Proto je to v programu vlastní druh pohledu.
- Obrys v základové spáře velmi tlustě, další hrany shora tlustě, skryté čárkovaně, prostupy čárkovaně.
- Nosné stěny nad základy se kreslí čerchovaně. Zdroje se neshodnou, zda tlustě (SPŠ), nebo tence (FA). U pasu
  vystředěného pod stěnou by se kryly s bedněním, proto se kryjící čáry kreslí jednou.
- **Půdorys se nešrafuje.** Šrafu mají jen sklopené řezy a detaily.
- Výšky jsou v dvojitém rámečku: nahoře vrch základu, dole základová spára.
- Odskok spáry čárkovaně, s rámečkem výšky na obou stranách a rozvinutým řezem.
- Měřítko 1 : 50, detail paty 1 : 10 až 1 : 20. Výkres základů patří do dokumentace pro povolení i pro provedení
  ([vyhláška 131/2024](https://www.zakonyprolidi.cz/cs/2024-131), přílohy 1 a 9).

### 2.4 Jak se vykazuje

Podle [pravidel ÚRS](https://podminky.urs.cz/redirect?catalogId=CMjHtsGjAzXyitaDuMNM&categoryId=CMjHtsGjAzXyitaDuMNM&sectionId=3wmEmnifuV2L6diTwmUZ&textId=B1uCGza66FaGeM5L9dbQ&type=text&versionId=jzaBmBwf3UXi6iZDQJTH)
se beton měří v m³ konstrukce, průnik dvou pasů jednou a výztuž se neodečítá. Při betonáži přímo do výkopu se přidává
3,5 %. Bednění se měří v m² rozvinuté plochy, [ztracené bednění](https://podminky.urs.cz/item/CS_URS_2023_01/279113144)
v m² stěny. Ceny a kódy položek program neřeší.

## 3. Návrh: jak se to bude chovat

### 3.1 Nástroj Základy

V paletě za Deskou: **Pas**, **Patka**, **Prostup základem** a **Založit pod stěnami…**

- **Pas:** klik na nosnou stěnu založí celý pas. Klik na volné místo začne čáru (pod zídku, zeď plotu, komín).
- **Patka:** klik na sloupek ji vystředí pod něj, klik jinam ji položí volně. Dnes je sloupek jen trám s rolí sloupku.
- Info box má typ, osu, přesah, horní líc a základovou spáru. Nejčastější volby jsou nahoře.
- Kreslení má stejné pomůcky jako ostatní plochy (`standard-rucni-kresleni.md`).

### 3.2 Založit pod stěnami

Dialog ukáže **nosné stěny nejnižšího podlaží bez základu** a u každé typ a délku. Náhled je hned v půdorysu.
Příčky jsou v seznamu odškrtnuté s poznámkou „stojí na desce“ a dají se přidat.

Dole se zadá horní líc, základová spára a volitelně základová deska. Řádek pod tím řekne, co vznikne a kolik je to
betonu. V ukázkovém domě 5 pasů, deska a 14,78 m³. Vše je **jeden krok Zpět**. Druhé spuštění nabídne jen stěny, které
základ ještě nemají.

Stěna je „nejnižší“, když pod ní žádná jiná nosná stěna není. Podsklepená část se tak založí pod suterénem a zbytek
domu pod přízemím.

### 3.3 Části pasu po výšce

Typ má části shora dolů. Každá má materiál, tvar, šířku a výšku.

| Část | Výchozí | Výška |
|---|---|---|
| Ztracené bednění | šířka nosné vrstvy stěny (300) | **zbytek**, po modulu 250 |
| Pas | stěna + 150 na každou stranu, nejméně 500 | pevná 500 |
| Podkladní beton, štěrk | vypnuto, dá se přidat | pevná |

- **Jedna část bere zbytek výšky**, stejně jako dnes výškový pás stěny. Nevyjde-li násobek 250, rozdíl dostane pas
  a program to napíše.
- Tvar části: obdélník, stupňovitý, zkosený. Bez bednění má typ jedinou část.
- Šířka se počítá z **nosné vrstvy** stěny, ne ze zateplení.

### 3.4 Vazba na stěnu, rohy a konce

- **Jeden pas na jednu stěnu**, propojený vztahem. Stěnu posuneš, prodloužíš, otočíš nebo ohneš a pas ji následuje.
- **Rozdělíš stěnu**, rozdělí se i pas. **Smažeš stěnu**, zmizí i její pas (Revit: **[N]**, volím to jako předvídatelné);
  ručně upravený pas zůstane a ohlásí ho kontrola.
- **Roh, T a kříž** převezme pas z napojení stěn, nic se nekreslí. Obrysy stejné výšky se sloučí do jednoho.
  Jednotlivý styk jde vypnout (dilatace, starý a nový dům).
- **Různé výšky ve styku:** hlubší pas jde pod mělčí, čára odskoku se nakreslí sama.
- **Volný konec** přesahuje stěnu o 150. Pod dveřmi a okny pas pokračuje; přerušit jde ručně.
- **Osa:** střed nosné vrstvy, vnější nebo vnitřní líc a odsazení kusu (dům na hranici pozemku).
- **Ruční úprava se zamkne** (základ 16): vlastní šířka, spára nebo odsazení přežije další přepočet a jde vrátit.
  Vypnuté *Jde se stěnou* pas osamostatní.

### 3.5 Úprava tažením

V půdorysu se táhne hrana (šířka), konec (přesah), osa (odsazení) a roh patky. V řezu a v rozvinutém pasu horní líc,
základová spára a svislá hrana odskoku. Každé tažení má číselné pole a jde i příkazem.

### 3.6 Odskoky ve svahu

Pas má seznam odskoků: vzdálenost od začátku a výška. Výška skáče po 250, aby vyšlo bednění. Beton se v odskoku
překryje, výchozí 600 **[N]**, číslo určí statik. Vedle půdorysu se otevře **rozvinutý pas**, kde se odskoky táhnou.
Horní líc zůstává rovný, mění se jen spára a výška bednění.

### 3.7 Deska, hydroizolace, podlaha a sokl

- **Základová deska** je dnešní deska s funkcí *základová*. Hrany drží na lících nosné vrstvy stěn jako dnes.
- **Horní líc základu = spodek nosné vrstvy desky.** Štěrk a izolace pod deskou končí u líce základu, neprocházejí jím.
  Totéž pravidlo ořízne i dnešní typ se štěrkem.
- **Hydroizolace** je horní vrstva základové desky a běží i pod stěnami. Svislou část nahoru drží sokl stěny
  (výškový pás typu). V řezu na sebe navazují jednou čarou.
- **Podlaha** je dál samostatná deska nad hydroizolací.
- **Sokl:** fasáda, sokl a deska mají každý svůj líc. Svislá izolace základu je volitelná vrstva na vnější straně
  bednění a jde až na pas.
- **Deska bez pasů:** typ s vrstvami XPS nebo pěnového skla. Vrstvy pod betonem smějí přesahovat okraj o zadanou míru.
  Zesílený okraj desky udělá pas bez bednění, spojený s deskou.

### 3.8 Patky

Obdélník, stupňovitá nebo zkosená, s odsazením a natočením kusu. Horní líc *pod sloupkem* nebo vlastní výška. Kotvení
sloupku je v řezu jen značka. Patka pod sloupem uvnitř desky se s deskou počítá jednou.

### 3.9 Prostupy

Prostup je otvor v základu (jeden mechanismus otvoru, základ 19): obdélník nebo kruh, poloha po délce, výška dna,
označení PR1 a profese. Objem se odečte. V půdorysu má tence vyznačené úhlopříčky a popis, v řezu otvor. Leží-li
v základové spáře nebo blízko ní, kontrola připomene statika. Až budou v programu rozvody, prostup se z nich navrhne sám.

### 3.10 Kam základ patří

Základ patří **podlaží, jehož stěny nese**, většinou 1.NP. Žádné umělé podlaží „Základy“ nevzniká. V půdorysu 1.NP se
základy nekreslí, jde je zapnout jako podklad.

**Půdorys základů** je položka u podlaží. Založí se s prvním základem a má vlastní styl. Kreslí:

| Co | Čára | Pero výchozí |
|---|---|---|
| Obrys v základové spáře | plná | 0,70 |
| Horní hrany, bednění | plná | 0,35 |
| Skryté hrany, odskok, prostup | čárkovaná | 0,35 |
| Osy, sloupky nad patkami | čerchovaná | 0,25 / 0,18 |
| Zemnicí pásek (volitelně) | čárkovaná, kroužek = vývod | 0,35, barva elektro |

Vše jde přes funkci grafiky a styl (základy 11, 30, 32), pera i čáry jdou změnit. Kóty, dvojité rámečky s výškami
a popisy se doplní tlačítkem a dál jsou to běžné kóty a popisky, které se s modelem přepočítají.

### 3.11 Řez, 3D, výkaz, popisky, vrstvy

- **Řez:** každá část se šrafou materiálu, spojené pasy bez dělicí čáry. Zemina kolem je do terénu jen naznačený pruh.
- **3D:** základy jsou vidět zespodu, tlačítko *Jen základy* schová zbytek domu.
- **Výkaz Základy:** označení, prvek, kusy, délka, rozměr, beton m³, bednění m², materiál. Sloupec *+3,5 % do výkopu* je
  samostatný, aby se nepletl do skutečného objemu. Ukázkový dům:

| Prvek | Množství |
|---|---|
| Pasy (sloučený obrys 29,55 m² × 0,5 m) | 14,78 m³ |
| Ztracené bednění, 49,55 m | 24,78 m² |
| Patky, 2 kusy | 0,40 m³ |
| Základová deska 150 | 14,62 m³, bednění okraje 5,99 m² |
| Štěrk 150 | 12,39 m³ |

- **Popisky:** druh *Základ* v editoru popisek (označení, rozměr, beton, horní líc, spára).
- **Vrstvy:** skupina *Základy*: Pasy, Patky, Podkladní vrstvy, Prostupy, Zemnič. Základová deska zůstane
  v *Stropní a základové desky*.

### 3.12 Kontroly

Jen upozorňují, nic nemění a každá nabídne opravu jedním kliknutím, když existuje.

| Kontrola | Kdy | Oprava |
|---|---|---|
| Nosná stěna nebo sloupek bez základu | pod prvkem není základ, základová deska ani jiná nosná stěna | Založit |
| Základ mělčí než zadaná mez | obvod výchozí 800, uvnitř 500 pod upraveným terénem | – |
| Základ mimo stěnu | nosná vrstva přesahuje přes okraj, nebo je přesah pod 100 | Vrátit pod stěnu |
| Pas prostého betonu nízký na svůj přesah | výška pod 1,73 × přesah | – |
| Prostup v základové spáře nebo u rohu | vzdálenost pod zadanou mezí | – |
| Odskok vyšší než část pasu | beton v odskoku nenavazuje | – |

Meze jsou nastavení projektu. U každé stojí „rozměry a únosnost posoudí statik“.

## 4. Datový model ve tvaru IFC

| Věc v programu | IFC | Proč |
|---|---|---|
| Pas | [IfcFooting](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcstructuralelementsdomain/lexical/ifcfooting.htm), STRIP_FOOTING | [typ](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcstructuralelementsdomain/lexical/ifcfootingtypeenum.htm) přesně pro pas pod stěnou |
| Patka | IfcFooting, PAD_FOOTING | stejně, stejná jako dnešní patka schodiště |
| Základová deska | IfcSlab, [BASESLAB](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcsharedbldgelements/lexical/ifcslabtypeenum.htm) | norma ji řadí k deskám, proto ne nový prvek |
| Vazba na stěnu a sloupek | [IfcRelConnectsElements](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcproductextension/lexical/ifcrelconnectselements.htm) | obecné spojení dvou prvků; volba je můj závěr |
| Prostup | IfcOpeningElement + [IfcRelVoidsElement](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcproductextension/lexical/ifcrelvoidselement.htm) | jako okno ve stěně |
| Objem, plocha | [Qto_FootingBaseQuantities](https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcstructuralelementsdomain/qset/qto_footingbasequantities.htm) | výkaz v jiném programu sedí |

Části pasu jdou do IFC jako tělesa jednoho základu, každé se svým materiálem.

```text
footingTypes: [{ id, mark, name, shape: 'strip' | 'pad',
  parts: [{ id, name, materialId, profile: 'rect' | 'step' | 'taper',
            width: { from: 'host', left, right, min } | { fixed }, height: number | 'rest', module? }],
  axis: 'center' | 'outer' | 'inner', endExtension: 150, stepOverlap: 600,
  concreteClass, pour: 'formwork' | 'pit', earthStrip? }]
footings: [{ id, globalId, typeId, storeyId, layerId, mark, status, locks[],
  place: { on: 'host' } | { on: 'line', points[] } | { on: 'point', x, y, angle },
  offset, top: { at: 'slab' | 'host' | 'level', offset }, bottom,      // bottom od podlahy podlaží
  ends?: [start, end], steps?: [{ at, drop }], openings?: [ … ] }]
relations: [ …, { id, globalId, kind: 'foundation', footingId, hostId } ]
view: { …, kind: 'foundation' }      slab.slabFunction: … | 'base'
```

- Osa, šířka, rohy a sloučený obrys se **neukládají**, počítají se ze stěn (základ 4).
- Kusy i vztah mají GlobalId. Typ je kopie s odkazem na knihovnu (základ 21).
- Knihovna začne typy: pas 600 s bedněním, pas 400 bez nadezdívky, stupňovitý 800, zkosený 800, patka 500 × 500,
  stupňovitá patka 900.

## 5. Rozhraní na terén a zemní práce

`navrh-teren.md` počítá v etapách V1 až V4 s jámou a rýhami, dno bere ze základů. Základy proto dají jediný dotaz
`foundation.excavation` a o výkopu samy nic neukládají:

| Údaj | Obsah |
|---|---|
| Obrys dna | sloučené obrysy na stejné úrovni, včetně desky a patek schodiště; `kind` rýha, jáma, patka |
| Úroveň dna | spodní líc **nejnižší** vrstvy (podkladní beton, štěrk), v odskocích po úsecích |
| Pracovní prostor | po stranách zvlášť: 0 při betonáži do výkopu, jinak výchozí 600 |
| Podkladní vrstvy | materiál, tloušťka, objem |
| Objem konstrukcí | co se odečte od jámy, zbytek je zásyp |
| Zdroj | id základů, aby se jáma po změně přepočítala |

- **Sedí s návrhem terénu** v bodech 3.6 a 3.7: kope se po spodní líc skladby a každá zemina se počítá jednou.
- **Bez terénu** se hloubka měří od čísla UT zadaného u podlaží nebo kóty, jako dnes. Všechny etapy Z1 až Z4 fungují.
- **S terénem** se hloubka měří v nejnižším bodě upraveného terénu podél pasu (`terrain.heightAt`) a program navrhne
  odskoky. Návrh se potvrzuje, sám se nepřepíše.
- Předpis ([NV 591/2006](https://www.tzb-info.cz/docu/predpisy/download/NV591-2006.pdf)) chce šířku výkopu s pohybem lidí
  aspoň 0,8 m. Hlídání patří zemním pracím, ne základům.

## 6. Etapy

Celek je „velká věc“, každá etapa se schvaluje zvlášť a je za přepínačem `zaklady`.

| Etapa | Co dá | Formát dat | Velikost |
|---|---|---|---|
| **Z1** Pasy pod stěnami | založení domu, řez, 3D, půdorys základů, typy, výkaz, kontroly | **ano** (+1) | velká, 4 kroky |
| **Z2** Patky a deska | patky, funkce základová, ořez štěrku, kreslení čárou, tažení | **ano** (+1): funkce desky | střední |
| **Z3** Prostupy a odskoky | otvory, odskoky, rozvinutý pas, různé výšky ve styku | **ano** (+1): `openings`, `steps` | střední |
| **Z4** Výkres a detail | automatické popisky, sklopené řezy, zemnič, izolace základu a sokl | **ano** (+1): druh popisky, `earthStrip` | střední |
| **Z5** S terénem | hloubka z terénu, návrh odskoků, ověření jámy | ne | malá, po T3 a V4 |

Z5 potřebuje terén, ostatní ne. Z výkopů potřebuje základy jen V4, a z nich jen Z1, protože `foundation.excavation` vznikne už tam.

### Z1 Pasy pod stěnami
Kroky: **1a** data, příkaz, řez a 3D; **1b** půdorys základů; **1c** Editor typů a info box; **1d** výkaz a kontroly.
1. Ukázkový dům → *Založit pod stěnami* → 5 pasů, beton 14,78 m³, bednění 24,78 m². Jedno Zpět vše vrátí.
2. Stěna o 500 vedle → pas o 500 vedle, roh i T zůstanou spojené.
3. Zdivo 300 → 250: pas 550. Při 150 by vyšlo 450, drží se nejmenší šířka 500.
4. Dva pasy v rohu: objem je plocha sloučeného obrysu × výška, ne součet dvou pasů.
5. Volný konec přesahuje stěnu o 150, konec v rohu ne.
6. Půdorys základů: obrys perem 0,70, žádná šrafa, žádné stěny ani nábytek; kóty 600, 10 530, 600.
7. Řez obvodem: deska, bednění 2 × 250, pas 500, spára −1,300.
8. Smazaný pas pod střední stěnou → kontrola „nosná stěna nemá základ“ a tlačítko Založit.
9. Věta pro AI „založ dům na pasech 600, spára −1,3“ = jeden příkaz se stejným výsledkem.
10. `foundation.excavation` vrátí obrys 29,55 m² na úrovni −1,300; po změně spáry vrátí novou úroveň.

### Z2 Patky, deska, kreslení
1. Patka 500 × 500 × 800 pod sloupkem: 0,20 m³. Sloupek posunu, patka jde s ním.
2. Deska *základová* se exportuje jako BASESLAB. Stávající desky se nezmění.
3. Štěrk končí u líce základu: 12,39 m³, ne plocha celé desky.
4. Pas čarou pod zídku bez stěny, se stejnými pomůckami kreslení jako stěna.
5. Tažení hrany patky na 600 = zadání 600 v poli = příkaz.
6. Patky schodiště jsou v půdorysu základů a ve výkazu právě jednou.

### Z3 Prostupy a odskoky
1. Prostup 250 × 250 v pasu šířky 600 ubere 0,0375 m³.
2. Prostup jde s pasem a drží vzdálenost od jeho začátku.
3. Dva odskoky po 500: tři úrovně spáry, překrytí betonu 600, objem sedí s řezem.
4. Odskok 300 → program nabídne 250 nebo 500.
5. Pasy v různých výškách se v T stýkají, čára odskoku je čárkovaná a na každé straně je výška.

### Z4 Výkres a detail
1. *Popsat základy* doplní kóty, výškové rámečky a popisy; podruhé nic nezdvojí.
2. Dvě stejné patky mají jeden popis s počtem kusů.
3. Sklopený řez pasem v půdorysu má šrafu, půdorys kolem ne.
4. Detail paty 1 : 20: hydroizolace pod stěnou a na soklu na sebe navazuje.
5. Zemnicí pásek: délka ve výkazu, vypnutí ve stylu i u typu.

### Z5 S terénem
1. Bez terénu se výsledky nezmění.
2. Terén klesá o 1 m podél pasu → návrh dvou odskoků po 500, až po potvrzení.
3. Hlubší pas → větší jáma a jiný výkaz zemních prací bez dalšího zásahu.

## 7. Příkazy a dotazy pro AI

| Příkaz | Co dělá | Etapa |
|---|---|---|
| `foundation.createUnderWalls` | založí stěny (výběr nebo všechny nosné), typ, spára, deska | Z1 |
| `footing.create`, `update`, `delete`, `setType`, `resetManual` | jednotlivý základ, návrat ruční úpravy | Z1, Z2 |
| `footingType.create`, `update`, `duplicate`, `delete` | typy | Z1 |
| `footing.addStep`, `updateStep`, `removeStep` | odskoky | Z3 |
| `footing.addOpening`, `updateOpening`, `removeOpening` | prostupy | Z3 |
| `foundation.annotate` | kóty, výšky a popisy půdorysu základů | Z4 |

Dotazy: `foundation.list` (základy s vazbou, výškami a objemem), `foundation.unsupported` (stěny a sloupky bez
základu), `foundation.outline` (sloučený obrys po úrovních), `foundation.excavation` (kap. 5). Kontroly jdou do
`model.check`. Každá etapa přidá krok do scénáře AI.

## 8. Na co dát pozor v kódu

- **Sloučený obrys** je jádro celé věci: půdorys, řez, 3D, výkaz i výkop ho musí brát z jedné funkce.
- **Pořadí přepočtu:** stěny → napojení → deska → základy. Pas nesmí zpětně hýbat stěnou.
- Ořez štěrku základem mění vzhled dnešních řezů s deskou až ve chvíli, kdy v projektu nějaký základ je.
- Nový druh pohledu zasáhne výběr pohledů, styly, export do PDF a uložené výkresy.
- Klávesová zkratka zatím není. Shift+Z, která se nabízí, už patří značkám.
- Čáry půdorysu a šrafy nesmějí mít pevná čísla v generátoru.

## 9. Rozhodl Code (k potvrzení)

1. Pas a patka jsou jeden nový prvek. Základová deska zůstává deskou s novou funkcí.
2. Základ patří podlaží, jehož stěny nese. Umělé podlaží nevzniká.
3. Půdorys základů je vlastní druh pohledu, ne půdorys s nižší rovinou řezu.
4. Jeden pas na jednu stěnu. Styky přebírá z napojení stěn.
5. Smazání stěny smaže i její pas, pokud není ručně upravený.
6. Šířka se počítá z nosné vrstvy stěny, výchozí přesah 150, nejméně 500.
7. Horní líc je spodek nosné vrstvy desky. Štěrk a izolace pod deskou končí u základu.
8. Výchozí meze kontroly: obvod 800, uvnitř 500, přesah 100. Jde je změnit.
9. Čáry stěn, které se kryjí s hranou základu, se kreslí jednou.
10. Příčky se nezakládají, stojí na desce. Přidat je jde.
11. Přirážka 3,5 % je zvláštní sloupec výkazu, ne součást objemu.
12. Zemnicí pásek je jen vlastnost pasu pro kresbu a délku, ne návrh uzemnění.
13. Piloty, mikropiloty, výztuž a únosnost do návrhu nepatří.

## 10. Co zůstalo nedoložené

- Přesné články norem (ČSN 73 1004, ČSN 01 3420); hodnoty jsou jen z druhotných zdrojů.
- Délka překrytí betonu v odskoku (600) a sklon 1 : 2, který se někdy uvádí.
- Zkratky pro základovou spáru na výkrese. Proto rámeček se dvěma čísly a vysvětlivkou v legendě.
- Štítek prostupu „PR1, 250 × 250, dno“ je zvyklost, ne norma. Rozměry chrániček v základu také ne.
- Šrafa štěrku. Použil jsem oblázky jako dnešní knihovna programu.
- Chování Revitu při smazání stěny a při posunu sloupu s patkou.
- Doporučený postup Graphisoftu pro základy v Archicadu.
- Kódy a jednotky ÚRS pro štěrk, sítě a základovou desku.

## 11. Co je mimo tento návrh

Sloup jako samostatný prvek, opěrné stěny s patou, piloty, výztuž, anglické dvorky, jáma a rýhy (`navrh-teren.md`).

## 12. Jediná otázka (zodpovězena 2026-12-23: součást pasu)

**Má být ztracené bednění nad pasem součást pasu, nebo samostatná základová stěna?**
Doporučuji **součást pasu**: jeden prvek, jedna vazba, výška se dopočítá sama a výkaz má beton i bednění pohromadě.
Samostatná stěna by dovolila jiný typ v každém úseku, ale musel bys hlídat dva prvky a dvojí rohy. Vysoká suterénní zeď
zůstane stěnou v obou případech. Odpověď je potřeba před Z1, protože mění formát dat.
