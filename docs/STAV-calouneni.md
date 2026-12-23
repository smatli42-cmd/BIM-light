# STAV – čalounění desky nábytku

Pokyn uživatele 2026-12-22: „u nabytku. potrebuji udelat polstrovani coz by byl asi nejlepe opet 3d model
vymodelovany ve 3d modelari a nasaditelny na desku.“ Navazuje na `docs/STAV-tvary-3d.md` (D) a na čalouněný sedák
sestavy (`docs/STAV-nabytek-atyp.md`, A5c). Doplněk uživatele 2026-12-23: „pokud pujde vymodelovat vlastni tvar kdyz
calouneni nepujde vytvorit nastrojem tak je to vlastne jedno.“ – vlastní tvar je stejně důležitý jako vzory (body 10–12). Přepínač `calouneni`, ukázka `?ukazka=calouneni&flags=calouneni`, náhled
`nahledy/calouneni`, formát dat 149 bez převodu. Čeká na schválení uživatelem.

## 1. Jak to dělá praxe (průzkum 2026-12-22)

| Co | Doloženo | V programu |
|---|---|---|
| Rozteč knoflíků | 5–10″ (127–254 mm), nejčastěji 8″ = 203 mm [1] | 200 × 200, rozsah 100–400 |
| Pěna pod hluboké prošití | 2″ (50 mm) [1, 3], 2–3″ (50–75 mm) [2] | 60 |
| Podklad čela a panelu | překližka nebo MDF 12–19 mm [1, 2, 3]; dřevotříska 8 mm [8], HDF 5 mm [7] | 0 = přímo na desku, volitelně do 30 |
| Šířka kanálu | 4–16″ (100–400 mm) [5]; opěrák 48″ na 6 dílků ≈ 203 mm [4]; vodorovně 6″ = 150 mm [5] | 150, rozsah 60–400 |
| Tloušťka opěráku lavice | 3″ (76 mm) celkem [4] | pěna 40 + deska |
| Stěnové panely | celkem 30–37 mm: Mollis 37 mm [6], Soform 30 mm [7], Muralo 8 + 25 mm [8] | pěna 25–40 |
| Sedák lavice na míru | 60–80 mm [9] | 60 |
| Lem (kedr) | šňůra 5/32″ ≈ 4 mm, silnější látky 5–6 mm, prodává se 3–8 mm [10] | 5, rozsah 3–12 |
| Upevnění | suchý zip nebo lepidlo (panely) [4, 6], závěsná lišta, závěsná oka (čela) [2] | nekreslí se |

Zdroje: [1] addicted2decorating.com (how to make a diamond tufted upholstered headboard), [2] remodelaholic.com (how to
make a diamond tufted headboard), [3] home-dzine.co.za (diamond tufted), [4] webstaurantstore.com (channel back booth
898CHS481821), [5] chefsdeal.com (JustChair, WCI booths), [6] hornbach.cz (čalouněný panel Mollis), [7] vox.pl (Soform),
[8] kaufland.cz (Muralo), [9] nejremeslnici.cz (sedáky na lavice), [10] sailrite.com, jamiltonupholstery.co.uk (piping cord).

**Odhady** (nedoloženo): spára mezi poli 5 mm, potah 2 mm, hloubka prošití kanálů 18 a čtverců 12 mm, zaoblení hran,
pěna dvířek 15–20 mm (závěsy se vyrábějí na dvířka kolem 19 mm, silnější potřebují jiný).
**Přídavek potahu na prošití** zdroje uvádějí od 2″ na kosočtverec po 6″ na knoflík, tedy několikanásobně jinak. Výpis
proto uvádí čistou plochu s poznámkou „bez přídavku na prošití a záložky“.

## 2. Akceptační list

Testy: `item-template/cushion.test.ts`, `example-upholstery.test.ts`, `cabinet/upholstery*.test.ts`, `mesh/exposed.test.ts`,
`furniture-assembly/shared-upholstery.test.ts`, `ai/scenario-calouneni.test.ts`, `samples/calouneni-sample.test.ts`,
`apps/web/e2e/calouneni.spec.ts`, `calouneni-tvar.spec.ts`.

1. „K čemu slouží“ v editoru šablon má volbu **čalounění desky**: převezme šířku a výšku plochy, tloušťku drží svou;
   osy a převzaté míry jsou popsané jako u podnože.
2. U vybraného dílce **Přidat › Čalounění**: vzor z obrázků (knihovna i projekt), strana desky, odsazení od hran, počet
   polí se spárou, tloušťka, potah a pěna. Změna desky čalounění přizpůsobí.
3. Šest vzorů: hladké, svislé a vodorovné kanály, prošité čtverce, kosočtverce s knoflíky, hladké s lemem. Počet dílků
   vyjde z rozměru a rozteče, krajní dílek je celý.
4. **Měkký povrch** je tvar šablony: jde použít samostatně v editoru šablon a přes `itemTemplate.language / evaluate /
   flex`. Síť je uzavřená, chyby mají cestu a mez, kus zůstane pod 20 000 trojúhelníků a stejné kusy sdílejí síť.
5. Půdorys, pohled, řez, 3D a výkres atypu kreslí skutečný tvar: v pohledu švy a knoflíky, v řezu podklad, pěnu
   a potah, v hrubé podrobnosti jen obrys.
6. Výpis pro čalouníka: vzor, rozteč, knoflíky, podklad, pěna, čistá plocha potahu v m², počet polí.
7. Kontrola hlásí náraz do dílce, dvířek i jiného vlastního dílu a úchytku na čalouněné ploše.
8. Společný sedák a opěrák sestavy použije stejné vzory; hladká pěna zůstává výchozí a dnešní projekty se nezmění.
9. Vše jde jedním příkazem se stejným výsledkem, Zpět po jednom kroku; schránka, Moje atypy, jiný projekt i IFC díl
   přenesou.
10. **Vlastní tvar:** čalouněním je šablona z kteréhokoli tvaru modeláře (kvádr, zaoblený kvádr, válec, obrys, přechod,
    rotace, trubka, odečtení, skořepina, měkký povrch) i z víc dílů. Míra, která se nepřevezme, zůstane pevná.
11. **Myší od začátku:** prázdný předmět v editoru šablon → „Čalounění desky“ → opěrák s oblým horním okrajem a bočními
    křídly → na desku skříně. První díl rovnou vyplní plochu desky.
12. Stejný tvar složí AI (`itemTemplate.language › exampleUpholsteryShape`) a v ukázce je na křesle U1. Výpis počítá
    **plochu potahu a objem pěny ze skutečného tvaru**.

## 3. Rozhodl Code

**Nasazení**
- Výchozí strana: vodorovná deska nahoře, deska po čele vpředu, bok dovnitř kusu. Druhé čalounění téže desky jde samo na
  volnou stranu.
- Odsazení se měří při pohledu na plochu zvenku; u vodorovné desky je „nahoře“ zadní hrana.
- Na sklo a zrcadlo čalounění nejde. S dvířky se otevírá, při zrcadlení nábytku se zrcadlí i strana a odsazení.
- Celkový rozměr nábytku se dál počítá jen z desek, čalounění se do něj nepočítá.

**Vzor a materiál**
- Nový vzor si potah, pěnu i podklad nechá. Knoflíky a lem jdou podle potahu, dokud nemají vlastní materiál.
- Změna materiálu najde nebo založí jiný typ, ostatní kusy zůstanou.
- Míry vzoru (rozteč, prošití, podklad…) jdou změnit jen pro jeden kus, bez kopie šablony.
- Zaoblení a prošití se u tenké pěny a malé plochy samo zmenší, aby změna desky tvar nerozbila.
- Pole stejného rozměru sdílejí síť; jemnost sítě klesá s počtem dílků.

**Vlastní tvar**
- Potah = povrch, který je vidět: bez zad na desce a bez míst, kde se díly dotýkají nebo překrývají. Pěna = objem všech
  dílů, překryv jednou. Otevřená skořepina se potahuje jen zvenku.
- Díl z materiálu dřevo, kov, sklo, zdivo, beton nebo omítka je rám, ne pěna. Bez materiálu je díl měkký.
- Převzatá míra musí vyjít přesně, tvar sám smí plochu přesahovat (oblouk nad deskou, křídla). Pevná míra sedí na středu
  pole.
- Přepnutí ze vzoru na vlastní tvar a zpět nechá potah; u vlastního tvaru se materiály v panelu jmenují podle skupin
  šablony.
- První díl v šabloně čalounění vyplní šířku, výšku i tloušťku a obrys míří od desky ven; další díly se staví doprostřed
  jako dosud.
- V podrobnosti Vše jsou v půdorysu vidět díly zvlášť, v hrubší jen společný obrys.
- Vzor křesla má oblouk nad horní hranou desky, aby její rohy nečněly.

**Kresba**
- Pěna a podklad jsou celé pod potahem: kreslí se jen v řezu, ve 3D ne.
- Švy v pohledu od podrobnosti Projekt, v půdorysu až v podrobnosti Vše. Styl pohledu je umí vypnout (dvě nové
  položky kresby skříně).
- Řez v hrubé podrobnosti je jedna plocha s materiálem pěny.
- Šrafa řezu se řídí stylem jako u desek: dnešní styly ji u nábytku vypínají, takže ani pěna šrafu nemá. Materiály ji
  nesou (pěna, překližka) a styl, který ji u nábytku zapne, ji ukáže i u čalounění.
- Vzor, který se na společný sedák nebo opěrák nevejde (záporné pole, pěna mimo meze šablony), příkaz odmítne; hladká
  pěna zůstane. Neznámá míra vzoru v `params` je chyba s výčtem měr, které vzor má.
- Dvířka změněná na sklo: čalounění samo nezmizí, kontrola ho nahlásí. Přesun na jinak otočený dílec vezme jeho
  výchozí stranu.
- Knoflík má okraj nad potahem, aby byl v pohledu celý.

**Společný sedák a opěrák**
- Vzor nahradí hladkou pěnu ve všech polích naráz, tloušťka pěny je jedna pro díl i vzor, zaoblení určuje vzor.

**Rozhraní**
- U vybraného čalounění se neukazuje paleta dekorů desek, potah má vlastní pole.
- „Měkký povrch“ v nabídce Přidat díl je za přepínačem, příkazy pro AI ho znají vždy.
- Ukázkový dům se neměnil; ukázka je samostatná scéna s vymyšlenými rozměry.

## 4. Omezení

- Myší jde složit kvádr, zaoblený kvádr, válec, obrys, měkký povrch a výřez. Přechod, rotaci, trubku, odečtení a
  skořepinu zatím zakládá jen AI (editor šablon je ukazuje ke čtení, stejně jako u ostatních předmětů).
- Hrany vlastního tvaru jsou ostré, kromě oblouků v obrysu a zaobleného kvádru; měkké hrany dá díl Měkký povrch.
- Velké čelo s hustým prošitím v jednom kuse má hrubší síť (limit 20 000 trojúhelníků), v řezu je oblouk mezi knoflíky
  lomený; rozdělení na pole ho zjemní.
- Rohový sedák do L a zakřivená deska nejdou, čalounění je vždy obdélník na rovné ploše.
- Upevnění (suchý zip, lišta) se nekreslí ani nevykazuje.
- Příčné prošití potahu a látka bez švů (vzor látky, směr vlasu) se neřeší.
