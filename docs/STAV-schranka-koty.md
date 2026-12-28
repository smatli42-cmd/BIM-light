# Stav – schránka na jiném podlaží a kóty při sloučení stěn (opravy z revize, kolo 7)

Zdroj: `docs/revize/50-interakce-zaklad.md` (50-1), `docs/revize/09-steny-prikazy.md` a `docs/STAV-celistvost.md`
(09-2 zbytek). Hotovo 2026-12-04. K vyzkoušení: `?ukazka=schranka-podlazi`, `?ukazka=slouceni-koty`; nápověda
Začínáme › Podlaží (Vložení ze schránky na jiné podlaží) a Prvky stavby › Tvary stěny (Sloučení dvou stěn
a kóty). Uložený tvar modelu ani `SCHEMA_VERSION` se nezměnily.

## Co bylo špatně

- **50-1:** Ctrl+C v 1.NP a Ctrl+V ve 2.NP vložilo do 2.NP jen samotné stěny (`wall.paste`). Výběr s deskou,
  trámem, místností, kótou nebo jiným druhem šel přes `selection.copy`, který podlaží neznal – kopie vznikla
  zpět v 1.NP, kde ji uživatel v aktivním pohledu neviděl.
- **Cestou (stejná příčina jako u 50-1, společná služba kopie):** Duplikovat podlaží a kopie skupiny na jiná
  podlaží posunuly kótovací čáry kopií kót o 10 km (kopie se staví daleko mimo výkres a při návratu se kóty
  posunuly dvakrát – se stěnou i samy).
- **09-2 zbytek:** Smazat uzel (`wall.deleteNode`) smazal všechny půdorysné kóty, které se dotýkaly druhé
  stěny – i kóty jejích oken a příčné kóty k jiným stěnám. Kóty první stěny, jejichž první líc byl její líc,
  se navíc posunuly (poloha čáry se počítá od středu líce a ten se sloučením posunul). Kóta terénu navázaná
  na roh první stěny v uzlu přeskočila na vzdálený konec sloučené stěny.

## Co je teď

**Vložení na jiné podlaží (50-1)** – `selection.copy` má parametr `storeyId` (cílové podlaží). Když některý
vybraný prvek leží jinde, jde kopie cestou kopie podlaží (`transform/storey-copy.ts`): vznikne daleko mimo
výkres, převáže se na cílové podlaží (`retarget` ze `group/storeys.ts`, druhy podle registru `rules/`) a vrátí
se na místo. Sandbox (`paste-tool.ts`) posílá `storeyId` aktivního pohledu vždy. Jeden příkaz = jedno Zpět.

- Výšky drží vztah k podlaží (základ 12): stěna „do dalšího podlaží“ zůstane vázaná, spodek s odsazením také.
- Kopie stěn se na cílovém podlaží napojí na volné konce tamních stěn; místnost dostane číslo podle cíle
  (2.01); výšková kóta v půdorysu čte úroveň pod sebou v cíli.
- Odkazy kopie na prvky původního podlaží najde kontrola celistvosti spuštěná nad modelem bez ostatních
  podlaží (`transform/storey-relink.ts`) – žádný ruční seznam polí: odkaz na prvek kopírovaný zároveň se
  přepojí na jeho kopii, volitelná vazba se zruší, jinak se příkaz odmítne celý.
- Prvek bez svého nositele se nekopíruje a příkaz se odmítne celý s hláškou („Otvor se na jiné podlaží
  kopíruje jen se stěnou – vyber i stěnu.“).

**Kóty při sloučení stěn (09-2)** – `wall/merge-dims.ts` a `wall/merge-dim-chain.ts`, volá je `wall.deleteNode`:

- Odkazy na druhou stěnu se převážou na sloučenou: vzdálené čelo → čelo sloučené stěny, líce podle polohy
  (u stěny nakreslené proti směru se ref / opp prohodí), osa → osa, hrany oken a dveří (u opačného směru
  se prohodí začátek a konec otvoru). Úhlová kóta dostane sloučenou stěnu.
- Kótovací čára každé dotčené kóty (i kót první stěny) zůstane ve výkresu tam, kde byla.
- Čelo ve společném uzlu zaniká: dvě kóty jedné řady (stejná skupina zarovnání, nebo čáry v jedné přímce),
  které k němu vedly z opačných stran, se spojí v jednu mezi zbylými hranami; kóta s jediným zbylým odkazem
  se smaže. Dvě shodné kóty po sloučení (stejné odkazy, stejná poloha čáry) zůstanou jednou.
- Kóta terénu u rohu: roh na vzdáleném konci druhé stěny přejde na sloučenou, roh v uzlu se změní na pevný bod.
- Jedno Zpět vrátí obě stěny i všechny kóty; kontrola celistvosti je po sloučení čistá.

## Rozhodl Code (k potvrzení)

Vložení na jiné podlaží (vzor Revit „Vložit zarovnaně na podlaží“, Archicad vložení do jiného podlaží):

1. `selection.copy` má `storeyId`; cesta přes podlaží se použije, jen když některý vybraný prvek leží jinde.
   Kopie v témže podlaží se chová jako dřív. Nulový vektor je mezi podlažími dovolen (vložení na stejné místo).
2. Vršek vázaný na desku, která se nekopíruje, a vršek „podlaží + N“, které nad cílem není, se změní na
   pevnou výšku (stejná výška prvku jako u originálu). Platí i pro místnosti.
3. Bez nositele se nekopíruje: okno a dveře bez stěny, otvor v desce bez desky, elektro na stěně bez stěny,
   zábradlí na schodišti / hraně desky bez nich. Příkaz se odmítne celý, nic se nevloží napůl.
4. Otvor ve stropě, který vyřízlo vybrané schodiště, se nekopíruje – kopii schodiště ho generátor vyřízne sám.
5. Značky řezů se tiše přeskočí (patří budově), kóta se kopíruje jen se svými prvky (jako dosud).
6. Trám uložený na stěně nebo pod střechou je v cíli volný trám (umístění se zruší) – stejně jako u
   Duplikovat podlaží. Vetknuté schodiště bez své stěny ztratí vazbu na stěnu.
7. Celá skupina vložená na jiné podlaží je tam nová instance téže skupiny.
8. Schránka jen se stěnami jde dál přes `wall.paste` (beze změny).
9. Oprava cestou: kopie kót při Duplikovat podlaží a kopii skupiny na podlaží drží polohu čáry vůči stěně.

Kóty při sloučení stěn (bod 10 je rozhodnutí koordinátora podle Revitu, zapsané k potvrzení):

10. Odkazy na geometrii druhé stěny, která po sloučení existuje, se převážou a čára zůstane na místě; odkaz
    na čelo v uzlu se z řady odebere a sousední úseky se spojí; kóta s méně než dvěma odkazy se smaže. Totéž
    platí pro kóty první stěny k jejímu zanikajícímu čelu.
11. „Stejná řada“ pro spojení = stejná skupina zarovnání, nebo rovnoběžné čáry ve stejné poloze (do 1 mm).
    Spojená kóta nese id, vrstvu a skupinu prvního úseku; přepsaný text a posun čísla se zahodí (platily
    pro jiný rozměr). Skupiny zarovnání obou úseků splynou v jednu.
12. Zámek: dva zamčené úseky → zamčená kóta se součtem; jeden zamčený → spojená kóta je odemčená.
13. Zamčená kóta, jejíž hodnota by se sloučením změnila (např. zamčená délka líce jedné části), sloučení
    zastaví hláškou o zámku – stejně jako dosud u kót první stěny. Dřív kóta druhé stěny tiše zmizela.
14. Úsek k čelu v uzlu bez protějšku (např. celková délka jen jedné části) se smaže, neprodlužuje se.
15. Délkové a úhlové kóty obou stěn, které jsou po sloučení shodné, zůstanou jednou (ta z první stěny).

## Testy

- `transform/storey-copy.test.ts` (15), `transform/storey-relink.test.ts` (2), `commands/project/storey-duplicate.test.ts`
  (poloha čáry kopie kóty) – názvy „revize 50-1: …“; po vložení vždy kontrola celistvosti.
- `commands/wall/merge-dims.test.ts` (10) – názvy „revize 09-2: …“: řetěz, opačný směr, kóta jen k uzlu,
  příčné kóty, délkové a úhlové, zámky a Zpět, kóta terénu. `samples/slouceni-koty-sample.test.ts` – scéna.
- AI scénáře: `ai/scenario-move-copy.test.ts` (vložení se `storeyId`), `ai/scenario-integrity.test.ts` (kóty).
- Prohlížeč: `e2e/schranka-podlazi.spec.ts` (2), `e2e/slouceni-koty.spec.ts` (1).

## Otevřené

- ~~Schránka drží jen id originálů~~ – vyřešeno 2026-12-08 (`STAV-kopie-mezi-projekty.md`): po smazání originálu se vkládá z balíčku s plnými daty.
- Samotné okno vložené na jiné podlaží se odmítne; šlo by ho nabídnout do stěny pod kurzorem (jako nástroj Okno).
- ~~Seříznutí trámu střechou se při kopii na jiné podlaží ruší~~ – od 28. 12. 2026 trám seřízne střecha cílového podlaží, leží-li jeho konec pod ní (K7-2).
- `storey.duplicate` dává kopii místnosti číslo zdrojového podlaží („1.02“ ve 2.NP) – vložení ze schránky čísluje podle cíle.
- Kopie v témže podlaží: kóta terénu zůstane navázaná na roh původní stěny, konzolové schodiště na původní
  stěnu (nález 07-2, mimo zadání).
- ~~`wall.split` posune čáru příčné kóty~~ – opraveno v kole 8 (09-3, `docs/STAV-chyby-prikazu.md`).
- „Okótovat celou stěnu“ nejde na stěnu spojenou v přímce s další (konec není kolmý líc) – čelo v uzlu jde
  kótovat jen příkazem `dimension.createSet` nebo kótou vzniklou před spojením.
- Úhlová kóta k druhé stěně může po sloučení ukázat doplňkový úhel, když vrchol leží uvnitř sloučené stěny
  (neověřeno testem).
- Kóty po oblouku (`arc`) k čelu v uzlu se nespojují, jen mažou.
- `commands/wall/merge-dims.test.ts` má 249 řádků – další test už do nového souboru.
