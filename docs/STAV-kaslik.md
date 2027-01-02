# Stav – kaslík na trám

Návrh `docs/navrh-rovny-podhled.md` (schválený, příklady 1–9 = akceptační list). Ukázka `kaslik`.
Schválil uživatel 31. 12. 2026 (sdělil koordinátor), přepínač `kaslik` smazaný, funkce je natrvalo.

## Hotovo (2026-12-31)

- **Data** (formát 198): `beamBoxes` – trámy nebo osa, mezery, ručně zadaná šířka a dno, skladba, čela, konce. Tvar se neukládá.
- **Jeden výpočet** `beam-box/solve.ts` a tělesa `bodies.ts`; berou z nich půdorys, řez, 3D, výkaz i IFC. Aby se nezacyklil, počítá
  se z modelu bez kaslíků (`plain.ts`) a kaslík pak podhled, strop a střechu upraví (`cuts.ts`, `roof-cut.ts`, `underside.ts`).
- **Příkazy** `beamBox.create / update / setHost / delete`, **dotaz** `beamBox.list`; `room.clearHeight` a `ceiling.quantities` kaslík
  znají, `model.check` hlásí `beamBox`.
- **Rozhraní:** nástroj Podhled › Kaslík na trám, tlačítko *Obložit kaslíkem* v panelu trámů, panel kaslíku, výběr klikem na hranu.
- **Testy:** `beam-box/flat`, `edit`, `fold`, `rooms`, `place`, `ai/scenario-kaslik`, `ifc/beam-box`, `beam-box-tool`, `beam-box-info`.

## Rozhodl Code (k potvrzení)

1. Výřez střechy zdola vzniká jen s kaslíkem, samostatně se nezakládá.
2. Kaslík navazuje na podhled na roštu i na strop z desky s izolací.
3. Dosavadní pruhy a kaslíky z desek se samy nepřevádějí; postup výměny je v nápovědě podhledů.
4. Vrstvy střechy se nad kaslíkem odeberou jen po nosnou vrstvu. Krokev program neřeže, jen napíše, o kolik zasahuje.
5. Kaslík přes víc místností se ve výpisu po místnostech dělí podle toho, kolik ho v které je.
6. Kaslík, který drží trám, nejde posunout sám; posouvá se s trámem. Kaslík podle osy posunout jde.
7. V IFC je kaslík `IfcCovering` MOLDING v podlaží (jde přes víc místností), se skladbou, délkou a plochou.
8. Kreslený kaslík bez trámu má výchozí šířku 250 a hloubku 200 mm.
9. Kaslík není členem skupiny, stejně jako podhled: jde za trámem, který ve skupině je. Kopie skupiny ho nezaloží.
10. Kaslík působí jen tam, kde je jeho dno pod střechou. Kde trám zajede do šikminy, kaslík na ní skončí bez čela.
11. Podhled v paletě zapne první klik jako dřív, nabídku s kaslíkem otevře až druhý; jinak by zakryla panel podhledu.

## Opravy podle zkoušky podkroví (2026-12-31, k potvrzení)

1. Nadezdívka pod čelem vikýře se přeruší až ke střeše (výška otvoru v panelu zůstává podle zadané výšky stěny). Štít,
   který střecha zvedá víc než o dvě tloušťky stěny, se takhle neotevře.
2. Dva stropy vedle sebe se k téže střeše prodlouží každý svým pruhem po spádu; za roh k sousedovi nejdou.
3. Nad stropem napojeným na hlavní střechu nemá zateplení ani střecha vikýře, jen krytinu s podkladem.
4. Zkrácený otvor pod odpojeným vikýřem: krytina hlavní střechy dojde ke spodnímu líci vikýře. Nad zatepleným stropem
   pod vikýř nepokračuje.

## Strany v panelu (2026-12-31, připomínka koordinátora)

V datech a příkazech jsou strany podle osy trámu. Panel je při otevřeném řezu napříč ukáže tak, jak jsou vidět v řezu;
v řezu podél trámu, v půdorysu, ve 3D a u výběru kaslíků opačného směru platí osa. Pole strany, na kterém je myš nebo
které se upravuje, tu stranu zvýrazní ve všech pohledech (`beam-box/plates.ts`, `session/box-side.ts`).

## Opravy podle vydání 4 (2026-12-31, k potvrzení)

1. Trám nebo kaslík skrz zeď pod střechou v ní nechá otvor jen ve svém průřezu, zdivo nad ním pokračuje až ke střeše.
   Když by nad ním zbylo méně než 100 mm, leží trám na koruně zdi a nic se nad ním nekreslí.
2. Kde kaslík míjí konec příčné zdi a rovný strop se k němu protahuje jen z jedné strany, dojde strop přes celou
   tloušťku zdi až k druhému stropu.
3. Strop napojený na střechu s malým sklonem má ve 3D, ve výkazu a v IFC svislé čelo stejně vysoké jako v řezu.
4. Vrstva *Podhledy* vznikne i s prvním kaslíkem. V souborech z vydání 4 se doplní při první úpravě.
5. Příčka, která sahá do stropu, kaslík nezmění.

## K čelu dojde strop, nebo šikmina (2026-12-31)

Schválil uživatel 1. 1. 2027 (sdělil koordinátor), přepínač `kaslik-sikmina` smazaný, funkce je natrvalo. Ukázka `kaslik-sikmina`.

- **Data** (formát 203): kaslík smí mít `upTo` (`left` / `right`: `slope`). Zapisuje se jen odchylka, výchozí je rovný strop.
- **Příkaz** `beamBox.update` a `create`: `upToLeft`, `upToRight` = `ceiling` / `slope`; `beamBox.list` vrací `upTo`.
- **Testy:** `beam-box/up-to-slope`, `ai/scenario-kaslik`, `ifc/beam-box`, `beam-box/up-to` (panel).

Rozhodl Code (potvrdil uživatel 1. 1. 2027):

1. Pole je v panelu jen u boku, od kterého šikmina stoupá. Kde šikmina klesá nebo je rovný strop, není co volit.
2. Výška schodu se nezadává: vyjde z místa trámu, mezery a obložení. Jiný schod udělá šířka kaslíku nebo dno.
3. Bez schodu není volba a k čelu dojde rovný strop: šikmina se zvedá podél kaslíku (čelo by mělo po délce různou výšku), nebo je
   dno výš než šikmina u jeho hrany.
4. Konec kaslíku pod samotnou šikminou má čelo jen po její obložení, izolace střechy nad ním zůstane celá.
5. Kaslík v podhledu na roštu, který má jen šikminy (trám v hřebeni), z nich odebere desky pod sebou. Dřív tam zůstávaly dvakrát;
   platí i bez volby.

## Opravy podkroví podle vydání 5 (1. 1. 2027, k potvrzení)

1. Strop dotažený ke kaslíku snižuje jen střechu, pod jejíž šikminou se protáhl. Boční zeď vikýře tak nad ním pokračuje
   až ke střeše vikýře.
2. Zdi kolem výřezu schodiště připojené ke střeše končí u podhledu šikminy i těsně u nároží. Proužek stropu do 150 mm
   mezi zdí a výřezem a konec zdi kratší než její tloušťka se bere jako součást kraje, izolaci neprorazí.
3. Příčka s pevnou výškou vyřízne mezi koncem rovného stropu a čelem kaslíku i vrstvy střechy, do své výšky a podle pořadí
   spojování jako strop. Platí pro obě volby čela. Za kaslíkem v šikmině střechu dál neřeže, tam se ke střeše připojí.
4. Zeď připojená ke střeše, která pod okraj rovného stropu zasáhne o méně než svou tloušťku, končí celá u podhledu šikminy.
   Delší část pod stropem jde jako dřív až k vrstvám nad ním.
5. Krátké silné čáry desek a fólie v řezu do 50 mm od místa, kde se mění bok kaslíku (bok vikýře, konec trámu), byly chybou
   kresby řezu: řez sítí vynechal roh fólie. Tvar tělesa, 3D, výkaz ani IFC se nemění.

## Různá šířka (1. 1. 2027, potvrdil uživatel 1. 1. 2027 „Schvaluji všechno“)

[Návrh](navrh-podkrovi-detaily.md) 2, ukázka `kaslik-sirka`. Formát dat se nemění, šířka po délce se počítá (`beam-box/reach.ts`).

- **Testy:** `beam-box/stepped`, `ai/scenario-kaslik`, `ifc/beam-box`, `beam-box/widths` (panel).

Rozhodl Code (potvrdil uživatel 1. 1. 2027):

1. Kaslík se rozšíří o mezeru 10 mm a obložení před začátkem oceli, stejně jako přesahuje konec trámu.
2. Každá strana se počítá zvlášť. Rozdíl pod 20 mm a zúžení kratší než 300 mm se nedělá, platí tam větší šířka; širší místo se
   nikdy neužší. Délka se měří jen v části, kde je kaslík vidět, ne ve zdi.
3. Zadaná šířka platí po celé délce. Pole *Šířka* je u různé šířky prázdné a pod ním jsou všechny šířky.
4. Dva trámy za sebou s mezerou mezi nimi: v mezeře je kaslík široký jako užší z nich, i když jsou přesazené do strany.
5. Výkaz má jeden řádek s oběma šířkami („205 / 365“), plocha počítá i příčná čela. Stejný název má kaslík v IFC.
6. Smazání trámů nechá kaslík na místě v jedné, největší šířce: osa bez trámu má jen jednu.
7. Kde širší část už navazuje dnem na šikminu, sahá příčné čelo jen pod ni.
8. Ve 3D zmizely čáry na švech mezi díly kaslíku, i u dosavadních kaslíků přes příčku.

## Dvě ruční šířky (2. 1. 2027, schválil uživatel 2. 1. 2027 „Schvaluji“)

Zadal uživatel 2. 1. 2027 („Kaslík dvou šířek“). Schválení sdělil koordinátor, funkce je natrvalo. Ukázka `kaslik-dve-sirky`.

- **Data** (formát 213): kaslík smí mít `partWidths` – šířku a trámy, které v té části leží. Starší kaslíky ji nemají a nemění se.
- **Příkaz** `beamBox.update`: `partWidths` (`beamIds`, `width` nebo `auto`); `beamBox.list` vrací `parts` s názvem, trámy a šířkou.
- **Kód:** části `beam-box/parts.ts`, zápis a přenos při změně trámů `beam-box/part-widths.ts`, názvy `beam-box/part-names.ts`.
- **Testy:** `beam-box/part-widths`, `ai/scenario-kaslik`, `ifc/beam-box`, `ui/beam-box/part-widths` (panel).

Rozhodl Code (k potvrzení):

1. Část určují trámy, které v ní leží, ne vzdálenost od začátku. Oba konce se samotným trámem mají jedno společné pole a s ocelí
   se posune i místo změny šířky. Dva samostatné kusy oceli na různých místech mají každý své pole („u oceli 1“, „u oceli 2“).
2. Zadaná šířka se rozdělí na obě strany stejně jako u jedné ruční šířky, střed je střed šířky podle trámu v té části.
   Ocel jen z jedné strany proto posune širší část k ní.
3. Ocel, která na jedné straně začíná o kousek dřív než na druhé, není další část. Část se zadanou šířkou zůstane, i když je
   kratší než 300 mm.
4. Šířka po celé délce šířky částí zruší, i *Vrátit podle trámu* u pole *Šířka*. Opačně: má-li kaslík jednu ruční šířku a příkaz
   zadá jen jednu část, ostatní si ji nechají.
5. Smazaná ocel vezme s sebou i svou hodnotu. Vyměněná ocel ve stejném místě ji převezme, přidaná ocel jinde je podle trámu.
6. Prodloužená ocel, která zakryje celý trám, hodnotu „u trámu“ jen schová; po zkrácení se vrátí. Zruší ji *Vrátit podle trámu*
   u pole *Šířka*.
7. Kontrola nově hlásí ruční šířku, do které se trám s obložením nevejde, u části i u jedné šířky po celé délce. Dosud hlásila
   jen dno.
8. Pole částí jsou jen u jednoho vybraného kaslíku; u víc kaslíků najednou je vidět jen řádek se šířkami.
