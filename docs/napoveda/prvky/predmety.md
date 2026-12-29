---
id: predmety
nazev: Volný nábytek (předměty)
oddil: Prvky stavby
poradi: 45
nastroje: [item]
skupiny: [Nábytek]
---
**Předmět** je kus volného nábytku – židle, křeslo, pohovka (rovná i rohová s lehátkem), stůl, konferenční
stolek, psací stůl, postel, noční stolek, komoda nebo TV stolek. Na rozdíl od skříně na míru se
neskládá z dílců: tvar dává **šablona** podle několika parametrů (šířka, výška sedu, počet židlí…).

Vyzkoušej ve scéně [Volný nábytek](ukazka:predmety): obývák s pohovkou, křeslem, konferenčním stolkem
(vlastní oválná značka) a TV stolkem, dva jídelní stoly, postel s nočními stolky a komoda.

## Jak vložit

1. V paletě vlevo klikni na **Nábytek** dvakrát po sobě a v nabídce zvol **Předmět**; v levém panelu rozbal
   **Typ, natočení a šablona** a vyber šablonu a natočení čela (0 = čelo dolů).
   **Mezerník** otočí vkládaný předmět o 90°.
2. Klikni do půdorysu: bod kliku je **střed zadní hrany** – předmět stojí zády k bodu, čelem do místnosti.
   U stěny se předmět **přichytí** zády k líci, u skříně nebo jiného předmětu bokem k boku (jen posun,
   natočení zůstává); stejně při přesunu tažením. **Alt** přichycení vypne.
3. První kus šablony založí **typ** (Ž1, K1, S1, P1, L1, NS1, KO1, TV1…); další kusy ho použijí.
   Rohová pohovka má lehátko vlevo; **zrcadlením** ho dáš vpravo.

## Typ a kus

- **Typ** dává výchozí rozměry nových kusů a **materiály** podle role (deska, podnož, rám, čalounění…).
- **Rozměry jsou u kusu:** v info boxu vybraného předmětu změníš jen tento kus, typ ani ostatní kusy se nemění
  (delší stůl se 6 židlemi vedle běžného). Nový typ vznikne jen výslovně (duplikovat typ).
- Nesmyslné hodnoty program odmítne s vysvětlením (výška sedu nad výškou židle, 8 židlí ke krátkému stolu).
- Natočení, zrcadlení (područka a přehyb přikrývky na druhé straně), posun, kopie a mazání jako u ostatních prvků.
- **Mezerník** otočí vybraný nábytek o 90° – předměty i skříně, víc kusů najednou kolem jejich společného
  středu (stůl se židlemi zůstane pohromadě). Ctrl+Z vrátí.
- **Výška nad podlahou** (mm) v info boxu zvedne skříň, u předmětu je to *Označení a poloha › Nad podlahou* (nástěnná polička, závěsná skříňka); projeví
  se ve 3D, v řezu i v pohledu.

## Dočasné kóty: přesná poloha

**Dočasná kóta** je světle modrý odstup, který se ukáže jen u vybraného kusu. Má ji každý nábytek – skříň,
stůl, židle, postel, umyvadlo, spotřebič, vlastní šablona i celá nábytková sestava – na čtyři strany k nejbližšímu
líci stěny nebo k sousednímu nábytku.

- **Klik na číslo**, nová hodnota a **Enter** posune vybraný kus, soused stojí. **0** ho přirazí ke stěně nebo
  k sousedovi, **Esc** nic nezmění, Ctrl+Z vrátí.
- Natočený kus měří kolmo na své strany. Strana, kterou se kus něčeho dotýká, kótu nemá.
- Kus na stole nebo na pracovní desce měří k hranám desky a zůstane na ní.
- Klik na sestavu měří a posouvá celou sestavu, **Tab** a klik jen jeden její kus. U více vybraných kusů kóty nejsou.
- Kóty se ukazují i při tažení a při vkládání nástroji Předmět a Nový kus nábytku.
- Soused v jiné výšce (horní skříňka nad stolem) se přeskočí; dveřní křídla a popisky se neměří.
- Spotřebič v přihrádce a společný díl sestavy odstupy ukážou, ale posouvá se skříň nebo celá sestava.

Typicky: vyber stolek před pohovkou, klikni na číslo mezi nimi a napiš 450. Vyzkoušej ve scéně
[Dočasné kóty nábytku](ukazka:docasne-koty).

## Předmět na ploše

**Uložení**: předmět může ležet na ploše jiného prvku – mikrovlnka
na pracovní desce, tiskárna na desce stolu, digestoř pod horní skříňkou (spodní líc). Pak jde s hostitelem
jako v Revitu prvek na hostitelské ploše: posun, otočení i změna výšky stolu ho vezmou s sebou a výšku mu dává
plocha. Vyzkoušej ve scéně [Jednotný předmět](ukazka:predmet).

- Nástroj **Předmět**: klik nad pracovní desku nebo stůl položí kus na plochu (náhled hlásí *Na ploše*).
- V info boxu v řádku *Typ a šablona* část **Uložení** řekne, na čem kus leží; **Uvolnit** ho odpojí – zůstane stát, kde je.
- Posuneš-li kus mimo plochu, zůstane volně s upozorněním; stejně když hostitele smažeš nebo zmenšíš.
  Přetáhneš-li ho nad jinou plochu (druhá pracovní deska), položí se na ni.

### Výřez z modelu (dřez, varná deska)

**Díl výřez** je část modelu předmětu, která se nekreslí, ale vyřízne otvor v ploše, na které kus leží – dřez
o lem menší než obrys, varná deska o 15 mm na stranu menší než sklo. Dřez a varná deska se při vložení samy
položí na pracovní desku (nebo strop skříňky bez desky) a výřez udělají jen v ní. Posuneš-li skříňku pod dřezem,
jde s ní dřez i výřez; posun sousední skříňky je nechá stát. Mimo plochu dřez vložit ani posunout příkazem
nejde (chyba); tažením mimo plochy zůstane volně s upozorněním a bez výřezu. Smazaná deska výřez odnese –
dřez zůstane volně. **Digestoř** se na desku nepokládá: vestavná visí pod horní skříňkou, komínová stojí volně
650 mm nad deskou. Vyzkoušej ve scéně [Jednotný předmět](ukazka:predmet) – posuň skříňky linky.

**Doplňky stolu** (průchodka kabelů, výklopný blok zásuvek, zásuvka pod deskou, kabelový žlab) jsou také
předměty na ploše: průchodka a blok leží na desce stolu a vyříznou v ní otvor, zásuvka a žlab visí pod
deskou. Výřez musí celý ležet v desce – u hrany se kus nevloží; zmenšíš-li stůl, kus zůstane volně a výřez
zmizí. Přidávají se v editoru stolu (*Přidat › Doplňky desky*) nebo nástrojem Předmět nad stolem; v seznamu
dílců stolu jsou v kování. Vyzkoušej ve scéně [Stoly na míru](ukazka:atyp-stoly).

## Jak se kreslí

- **Půdorys** ve třech podrobnostech: hrubá = obrys, střední = zjednodušená značka (sedák a opěradlo, deska se
  židlemi, rám s matrací a polštáři), jemná = podrobná (nohy pod deskou čárkovaně, dělení sedáků, přehyb
  přikrývky). Vždy ve skutečné velikosti; rovina řezu nábytek neřeže.
- **Pohled a řez** kreslí skutečnou geometrii předmětu – průmět jeho 3D těles (i šikmo natočeného); co je za
  stěnou, zakryje stěna. Předmět proťatý řezem se řeže jako skříň (šrafa materiálu role). Na hrany průmětu
  se přichytí kóta.
- **3D:** tělesa šablony v barvě materiálu role.
- Pera a čáry: Nastavení zobrazení › skupina Nábytek (Předmět – obrys, vnitřní čáry, zakryté části, výplň).

## Vlastní značka typu

Půdorysnou značku jde upravit jako 2D symbol rodiny v Revitu nebo objektu v Archicadu: vyber předmět, v info
boxu v řádku *Typ a šablona* zvol podrobnost (hrubá / střední / jemná) a klikni **Upravit v Editoru 2D**.

- Značka patří **typu** – změna platí pro všechny jeho kusy. Upravuje se zvlášť pro každou podrobnost;
  ostatní zůstanou generované. Kreslí se jen pohled **shora** (půdorys); pohled a řez jdou z 3D těles.
- V Editoru 2D je kresba značky a tence pod ní **podklad** – průmět 3D geometrie typu; podklad se neukládá.
  Kreslíš všemi nástroji Editoru 2D (čára, oblouk, obdélník, šrafa, zaoblení, oříznutí…).
- Výplň s **ostrůvkem** (otvorem) ho má i ve značce typu – otvorem je vidět, co je pod předmětem.
- **Hotovo** uloží značku do typu; kus s jinou šířkou nebo hloubkou ji **natáhne**.
- **Obnovit generovanou** (v řádku *Typ a šablona*) vrátí značku ze šablony. Každá úprava jde vrátit Ctrl+Z.

## Zařizovací předměty

Vložení ke stěně s mírou na osu, uchycení a kontrola: [Zařizovací předměty ke stěně](napoveda:zarizovaci-predmety).

Šablony **umyvadlo** (závěsné), **umyvadlová mísa, WC kombi, WC závěsné a vana** (skupina Zařizovací předměty
v nástroji Předmět) mají skutečný tvar – mísu, okraj, sedátko, sifon – ve 3D, v řezu i v pohledu; půdorys je značka
podle podrobnosti (hrubá obrys, střední mísa, jemná výpust a sedátko). V IFC se ukládají jako IfcSanitaryTerminal.
Ukázky: `?ukazka=koupelna`, `?ukazka=zarizovaci-predmety`.

- **Umyvadlo:** Baterie a Sifon jde vypnout; sifon vede do stěny ve výšce osy odpadu a zmizí, když se pod mísu nevejde.
- **Umyvadlová mísa** si najde pracovní desku pod sebou a vyřízne do ní otvor podle osazení (níže); Zaoblení rohů
  udělá z hranaté oválnou. Baterie k němu je samostatný kus z vlastní šablony (vzor v ukázce koupelna).
- **WC:** vypnutý **Poklop zavřený** poklop zvedne; závěsné má navíc Tlačítko splachování na stěně.
- **Vana** je skořepina s vanovým panelem, výpust je u nohou (Zrcadlit ji přehodí na druhou stranu).

- Parametr **Odpad** = výška osy odpadu nad podlahou; je ve výkazu a posune sifon nebo přípojku. Do výkresu
  se nekreslí. Čerchovanou osu v řezu a pohledu zapneš v [Nastavení zobrazení](napoveda:nastaveni-zobrazeni) ›
  Nábytek › **Předmět – osa odpadu**.
- Výkaz **Zařizovací předměty** vypíše typy, počty a výšku odpadu.
- Šablony v nástroji Předmět jsou ve skupinách **Nábytek / Zařizovací předměty / Doplňky a spotřebiče /
  Vlastní**.

## Osazení do desky

Klikni na umyvadlo, dřez nebo varnou desku: nahoře v info boxu je **Osazení do desky** – obrázek předmětu s kusem
desky, dlaždice s řezem a míra. Tytéž dlaždice má nástroj Předmět hned pod výběrem šablony, takže osazení zvolíš i před
vložením. Otvor v desce si program spočítá z tvaru předmětu.

- **Na desku:** mísa stojí celá nahoře, v desce je jen otvor odpadu.
- **Zapuštěné:** míra **Nad deskou** říká, kolik mm okraje zůstane nad deskou (0 = do roviny); zbytek je pod
  povrchem a otvor kopíruje tělo předmětu.
- **Pod desku:** okraj je pod deskou, otvor odpovídá vnitřku mísy. V půdorysu je vidět jen to, co je otvorem vidět;
  zakrytý okraj kreslí jemná podrobnost čárkovaně.

Obrázek nad dlaždicemi ukáže předmět zepředu i s **kusem desky** v řezu a hned se změní podle osazení a míry. Deska je
jen v náhledu, do projektu se nevkládá; stejně ji ukážou dlaždice vlastních šablon v Knihovně.

Osazení patří **typu**, takže se změní u všech jeho kusů; kolik jich je, píše věta pod volbou. Chceš-li změnit jedno
umyvadlo, stiskni vedle ní **Jen tento kus** a pak vyber osazení: kus dostane vlastní typ („Umyvadlová mísa – pod
desku“), ostatní zůstanou. Dřez umí zapuštěné a pod desku, varná deska
jen zapuštěné, proto ukáže jen míru Nad deskou.

**Výběr:** klik dovnitř předmětu, který leží na desce nebo je v ní, vybere předmět. Skříň vybereš klikem vedle něj, nebo
klávesou **Tab**. U vybrané skříně, desky a sestavy je nahoře řádek „V desce: Umyvadlová mísa – zapuštěné“ – klik na něj
předmět vybere.

Když část pod deskou **narazí do skříňky** (strop, police, zásuvka), upozorní na to info box i Kontrola modelu a poradí,
co změnit; vložit předmět můžeš i tak. Skříňce pod umyvadlo dej nahoře lišty místo stropu.
Vyzkoušej ve scéně [Osazení do desky](ukazka:osazeni): totéž umyvadlo třikrát vedle sebe, dřez a varná deska.

U vlastní šablony osazení nastavíš v [editoru šablon](napoveda:editor-sablon), sekce Předmět.

## Vlastní šablona (zadaná daty)

**Vlastní šablona** je šablona předmětu popsaná daty místo kódu – jako parametrická rodina v Revitu: míry
s rozsahy (šířka 600–2000), odvozené hodnoty a kontroly vzorcem („Police musí být pod deskou.“) a díly (kvádr,
zaoblený kvádr, válec…) s polohou a rozměry ze vzorců, se zrcadlením, opakováním a podmínkou (police jen když
je zapnutá). Zakládá ji AI přes MCP nebo ty v [editoru šablon](napoveda:editor-sablon); v nástroji **Předmět** je pak v seznamu s označením „(vlastní)“
a kusy se vkládají a mění jako u vestavěných šablon (míra ano/ne je zaškrtávátko).

- **Funkce** šablony (nábytek, spotřebič, zařizovací předmět, elektro, osvětlení, ostatní) určí druh kusu
  a třídu IFC; **uložení** říká, kam kus smí (volně, na horní nebo spodní líc, na svislý líc dílce, do přihrádky).
- **Díl s rolí výřez** se nekreslí, ale vyřízne otvor do plochy hostitele – tak se dělá dřez nebo zásuvka.
- **Zásuvka do boku skříňky:** šablona s uložením na svislý líc se položí na vnější líc boku (nebo čela)
  skříňky a krabice za ní vyřízne otvor v dílci. Výřez musí celý ležet v dílci, jinak program kus nevloží.
- **Změna šablony** přepočítá všechny kusy: odebraná míra z kusů zmizí, hodnota mimo nový rozsah se posune
  na mez – obojí program ohlásí. Kus, který po změně neprojde kontrolou, drží starý tvar a nese chybu, dokud
  ho neopravíš. Šablonu, kterou používá nějaký typ, smazat nejde.

Vyzkoušej ve scéně [Vlastní šablona předmětu](ukazka:sablony): dva konferenční stolky ze šablony (s policí
a bez) a zásuvka v boku komody.

**Tvary dílů:** kromě kvádru a zaobleného kvádru umí díl **válec** (vepsaný do svého kvádru, osa x / y / z,
8–64 stěn), **vytažený obrys** (obrys z bodů nebo z profilu knihovny, vytažený podél osy; „natažený“ obrys
se roztáhne do rozměrů dílu, „přesný“ bere body v mm) a **profil po dráze** (trubka nebo jekl z knihovny
profilů vedený body, které mohou být vzorce – noha stolu se prodlouží s výškou). Díl výřez umí kvádr, válec
(kruhový otvor) a obrys s osou z (otvor libovolného tvaru).

**Zkouška rozsahů:** program při uložení šablonu přepočítá na krajích rozsahů (každá míra na min, výchozí
a max, pak vše na min a vše na max) a ohlásí, kde selže kontrola, rozměr vyjde nekladný nebo díl volně
stojícího předmětu skončí pod podlahou. Šablona se uloží i tak – chyba se týká jen krajních hodnot.

Tvary vyzkoušej ve scéně [Tvary dílů šablony](ukazka:sablony-tvary): kulatý stůl, křeslo s boky z obrysu,
stolek s nohami z trubky a průchodka a vanička v pracovní desce.

**Oblé tvary:** **rotace profilu** otočí obrys kolem osy jako hrnčířský kruh – umyvadlo, sifon, nožička. Profil se
zadává jako poloměr a výška, smí mít oblouky (zaoblený okraj) nebo být z knihovny profilů; měřítko v jednom směru
udělá z kruhu ovál a úhel menší než 360° jen část s rovnými čely. **Trubka po dráze** vede kruhový průřez body
s poloměrem ohybu; s tloušťkou stěny je dutá a v řezu je vidět stěna. Ve 3D jsou oblé plochy hladké a
mají obrys podle směru pohledu (i v režimu Skryté hrany), v pohledu se kreslí jen obrys a ostré nebo vyznačené hrany (vnitřní okraj mísy), v řezu skutečný tvar stěny. Díl výřez oblé
tvary neumí – otvor zadej válcem nebo obrysem. Vyzkoušej ve scéně [3D tvary předmětů](ukazka:tvary3d): kulaté
a oválné umyvadlo na desce, trubkový sifon a tvary zblízka.

**Přechod mezi obrysy** (v Revitu Blend, v Archicadu RULED) spojí 2–8 obrysů nad sebou stěnou: dole hranatá pata,
nahoře ovál. Obrys nemusíš kreslit – stačí **obrysová funkce** s mírami: zaoblený obdélník, elipsa, superelipsa
(„polštář“ mezi elipsou a obdélníkem) nebo **D** s rovnými zády u stěny a oblým předkem (WC, sedátko); jde i vlastní
obrys z bodů, profilu nebo výkresu PDF a obrys **odsazený** o zadanou míru. Zaoblení okraje a spodku je jen číslo.
S volbou **hladký** jde stěna plynule přes všechny obrysy, vyznačený obrys v ní udělá hranu. Když se zaoblení nebo
odsazení nevejde, hláška řekne, který obrys to je a kolik se vejde nejvíc. V téže scéně je tělo závěsného WC
a mýdlenka.

**Hrany ve 3D** se vyberou samy: kreslí se obrys, ostré hrany, otvory a okraj mísy. Zaoblené dno, spáry mezi díly
stejného materiálu a dvojitá čára tenkého okraje se nekreslí, i když je půdorys má. Nehodí-li se to, dá se hrana
obrysu nebo profilu **vypnout** (nikde) nebo **vynutit** (vždy i ve 3D).

**Prohlubeň** udělá z přechodu nádobu – vanu, mísu umyvadla, dřez. Přidáš vnitřní obrysy od okraje ke dnu: dno menší
a posunuté dá sklon zad vany, zaoblení dna a vnitřní hrany okraje jsou čísla. Stěna, okraj i dno jsou jeden kus, takže
v řezu je vidět skutečná tloušťka. Program ji hlídá: tenčí stěna nebo dno než zadané minimum (výchozí 3 mm) je chyba,
která řekne kde a o kolik obrys zmenšit. Rohová vana = obrys z bodů a uvnitř tentýž obrys **odsazený**; dvojdřez =
dva díly vedle sebe; **průchozí** prohlubeň je otvor skrz (sedátko, rám). V téže scéně je závěsné umyvadlo, rohová
vana a dvojdřez.

Stěnu nemusíš počítat: místo dalšího obrysu zadej její **sklon** ve stupních (90 = kolmá), stejný po celém obvodu, nebo
zvlášť vlevo, vpravo, vzadu a vpředu. Zlom u kteréhokoli vnitřního obrysu jde **zaoblit** poloměrem, třeba dno se spádem
k výpusti.

**Skořepina** (v CADu Shell) udělá z plného tělesa duté: stěna má všude zadanou tloušťku, i kolem prohlubně, a jedna
strana je otevřená – spodek (umyvadlo, vana), nebo záda (závěsné WC; jen u přechodu po výšce). V řezu je pak vidět skutečná keramika a dutina.
Místo, kam se dutina nevejde, zůstane plné. V téže scéně je umyvadlo duté zespodu a **Řez dutým umyvadlem**.

**Odečtení tvaru** (v Revitu Void) vyřízne jeden díl z ostatních: otvor baterie, přepad, výpust, kapsu pro sifon zezadu
nebo přípojky WC. Díl dostane roli **Odečíst**, nekreslí se a smí mít jakýkoli tvar; odečte se ze všech dílů, kterých se
dotýká, nebo jen z vyjmenovaných. Otvor jde opakovat, zrcadlit i vypnout mírou. Aby prošel skrz, nech díl přesahovat přes
povrch. Role **Výřez** je něco jiného: řeže desku nebo skříňku, na které předmět leží. V téže scéně je umyvadlo s otvory.

**Sloučení dílů** spojí dva a víc dílů do jednoho tělesa a spoj zaoblí zadaným poloměrem – ucho křesla přejde plynule
do područky a ve spoji není čára. Poloměr 0 díly jen sloučí a zlom se kreslí. Když se poloměr nevejde, hláška řekne
největší možný. Výsledek má materiál dílu, ke kterému se připojuje.

**Přechod po dráze** (sweep) vede obrysy po křivce nebo lomené čáře s ohyby: područka, opěrák, zahnutá noha. V každém
bodě dráhy může být jiný obrys, mezi nimi je přechod plynulý. Ohyb ostřejší, než obrys dovolí, program ohlásí.

**Lem a šev** vedou po povrchu hotového tělesa: po hraně, v rovině, nebo zadanými body. **Kedr** je šňůra se zadaným
průměrem a vlastním materiálem, **šev** jen čára. V hrubé podrobnosti se nekreslí, ve střední je lem jedna čára,
v jemné obrys šňůry.

Tyhle tři tvary se nezadávají myší – popiš předmět AI („ušák 880 × 800, uši plynule do područek, kedr 7 mm“). Hotový kus
pak měníš mírami jako jiný předmět. Vyzkoušej ve scéně [Křeslo ušák](ukazka:kreslo-usak). Tak složitá šablona se po
úpravě přepočítává několik sekund.

**Kresba vlastní šablony** se skládá ze skutečných dílů (jako rodina v Revitu nebo objekt v Archicadu):
hrubá podrobnost = jeden obrys celého předmětu (sjednocení dílů), střední = navíc viditelné hrany dílů
shora (kruh desky, boky a opěradlo křesla, schod boku), jemná = navíc čárkovaně zakryté díly (nohy a patka
pod deskou, nohy z trubky). Obrys výřezu (průchodka, vanička) je čárkovaný od střední podrobnosti; kování
na boku nebo zespodu desky se kreslí jen v jemné. Díl zapuštěný pod líc desky se kreslí jen čárkovaně
v jemné. Vlastní značka typu dál přebíjí kresbu z dílů. V řezu se díly proříznou (obrys řezu a šrafa),
co je za řezem, kreslí se jako dohled; ve scéně je **Řez předměty ze šablon** a **Pohled na předměty ze
šablon**.

**Kus nábytku přes AI:** stačí AI napsat, co chceš („konferenční stolek 1200×600, deska 40, 4 nohy 50×50,
police 150 nad podlahou“). AI si přečte popis jazyka šablon, šablonu spočítá a vyzkouší na krajích rozsahů,
pak ji uloží a kus vloží – celé jedním krokem Zpět „AI: …“. Překlep ve vzorci AI vrátí s návrhem („myslel
jste „tloušťka“?“) a nic se nezapíše. Tvar desky může AI převzít z výkresu PDF: obrys z půdorysu se uloží
jako body (oblouky zůstanou oblouky, čelo je vpředu); otvor v obrysu se nevynechá – AI to ohlásí.
Vyzkoušej ve scéně [Vlastní kus nábytku přes AI](ukazka:sablony-ai): stolek s policí a stůl s deskou z výkresu.

**Sdílení šablony**: klikni na umístěný kus – v panelu v řádku
*Typ a šablona* je část **Šablona** s tlačítkem **Exportovat šablonu…**, které ji uloží jako `.json` (totéž v nástroji Předmět
pro šablonu vybranou v seznamu); v jiném projektu ji **Importovat šablonu…** načte a vybere.
Stejná šablona podruhé se použije stávající, jiný obsah se stejným názvem dostane „Název (2)“. Parametrický
profil (trubka, hranol) jede v souboru se šablonou; šablonu s kresleným profilem přenes schránkou – zkopíruj kus
(Ctrl+C) a vlož ho v jiném projektu (Ctrl+V), přijde i šablona a profil. Soubor se jen čte jako data: upravený
soubor, třeba s `eval(…)` ve vzorci, skončí českou chybou s cestou a nic nezaloží. Šablony předmětů a
profily (i kreslené) převezmeš i přes **Soubor › Převzít nastavení…** (přepsaná šablona přepočítá kusy).
Vyzkoušej ve scéně [Sdílení šablon předmětů](ukazka:sablony-sdileni).

**Díl nábytku:** šablona nemusí být samostatný kus. V editoru šablon v sekci *Předmět* volba **Slouží jako** určí,
kde ji program nabídne:

- **úchytka na čelo** – ve skříni, skupina *Úchytky*;
- **podnož stolu** – ve stole, Podnož. Vršek dosedne pod desku;
- **podpěra police** – vyber konzolu pod policí, *Tvar konzole*. Vršek dosedne pod polici, zadní strana na stěnu nebo záda.

U podnože a podpěry pod tím zvolíš, která míra šablony **převezme** šířku, hloubku a výšku stolu nebo hloubku
police; *pevná* se nemění. Rám, který stojí na obou koncích stolu, kresli úzký v šířce a dej *Pod stůl patří: Dvě*.
Úprava šablony změní všechna použití. Použitou šablonu program nesmaže a vypíše, kde je. Díl jde s nábytkem do
schránky, do Moje atypy i do jiného projektu, je ve výpisu kování s materiálem a kontrola hlásí náraz do dílce.
Vyzkoušej ve scéně [Vlastní díly nábytku](ukazka:vlastni-dily): rámy X, lichoběžník, trubková podnož a konzole.

**Vlastní madlo:** šablona, která **slouží jako úchytka na čelo**, se dá použít jako úchytka dvířek a zásuvek – jako vestavěné
madlo, knoflík nebo lišta. Osy šablony: šířka = napříč madlem, délka = podél čela, výška = odstup od čela.
V editoru skříně ve skupině *Úchytky* se vlastní madla projektu objeví jako další
dlaždice s kresbou zepředu; poloha (svisle / vodorovně, nahoře / uprostřed / dole, strana, odsazení) se
nastavuje stejně jako u vestavěného madla. Změna šablony (např. rozteče) se projeví na všech čelech. Madlo
větší než čelo program nezkrátí, jen ohlásí. Výpis kování počítá madla po typech. AI udělá madlo z popisu
(„oblé třmenové madlo, rozteč 128, a dej ho na dvířka“) jedním krokem Zpět.
Vyzkoušej ve scéně [Vlastní madla](ukazka:vlastni-madla): třmen, plochý profil a knopek na kuchyňské lince.

## Pro AI

Dotaz `item.templates` vypíše šablony s parametry, rozsahy a výchozími hodnotami; `item.list` typy a kusy;
`item.symbol` platnou značku typu pro podrobnost. Příkazy `item.place`, `item.update` (oba s `mount`: `{ kind: 'face', host?, side? }` = na ploše,
`{ kind: 'slot', cabinetId, path? }` = v přihrádce, `{ kind: 'free' }` = volně), `item.rotate90`
(otočit předměty a skříně o 90°), `item.delete`,
`itemType.create`, `itemType.update` (`seating` = osazení všech kusů typu; jen jeden kus: `item.update` se `seating`), `itemType.duplicate`, `itemType.delete`, `itemType.setSymbol`,
`itemType.resetSymbol`. Dřez a varná deska bez `mount` leží na ploše pod sebou; `item.list` u nich vrátí
`cutout` (hostitel a výřez v jeho rovině).
Vlastní šablony: `itemTemplate.create`, `itemTemplate.update`, `itemTemplate.rename`, `itemTemplate.duplicate`,
`itemTemplate.delete`, `itemTemplate.import` (šablona ze souboru); dotazy `itemTemplate.get`, `itemTemplate.export`
(soubor šablony), `item.schedule` (řádky pro výkaz nábytku: značka, rozměry, parametry, materiály rolí), `itemTemplate.evaluate` (spočítá definici předem – díly,
obálka, chyby), `itemTemplate.flex` (zkouška rozsahů: případy a co v nich selže), `itemTemplate.usage` a `itemTemplate.language`
(popis jazyka šablon: vzorce, funkce, osy, tvary, meze, postup a vzorový stolek). Obrys dílu vytaženého s osou z
smí být odkaz na výkres `{"$sheet": {sheet, region, at, frame}}` – most ho převede na body. Svislý líc: `mount: { kind: 'face', side: 'side', host: { board:
[skříň, dílec] }, u, v }`.
