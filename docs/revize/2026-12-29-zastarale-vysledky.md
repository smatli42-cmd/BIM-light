# Revize: zastaralé výsledky a nábytek proti vlastnímu výpočtu (2026-12-29)

Opravy hledej podle věty v `git log`.

## 1. Neukazuje program starý výsledek?

Zrychlení stojí na pamětech. Otázka zněla, jestli po některém příkazu nezůstane na obrazovce nebo ve výkazu stav
z předchozího kroku. Porovnávalo se to, co ukáže běžící program, s týmž modelem otevřeným z čistého souboru.

| Zkouška | Rozsah | Výsledek |
|---|---|---|
| Náhodné příkazy, po každém i Zpět a Znovu: půdorysy, řezy, pohledy, 3D, výkazy, výkresy a 253 dotazů (kontroly, legendy, popisy, výměry) | 139 řad příkazů, 1 174 provedených příkazů, přes 540 druhů | žádný starý výsledek |
| Běžící program: okno 3D, půdorys, řez, panely Údaje, Obsah, Vrstvy a rámeček vlastností | 238 řad přes ukázky v jednom sezení | žádný starý výsledek |
| Totéž ve dvou procesech, v opačném pořadí modelů (paměti podle obsahu) | 45 modelů, 12 656 výstupů | žádný rozdíl |
| Paměť prohlížeče: dům s 506 prvky otevřený opakovaně | 45 otevření | po 10. otevření 40 MB, od 45. stojí na 72 MB; únik není |

Ukázky mají stejná Id a střídaly se v jednom sezení, takže zkouška zároveň kryje otevření jiného souboru. Schválně rozbitou
paměť hran ve 3D zkouška našla.

Opraveno:

- **Oříznout a Prodloužit:** náhled si pamatoval výsledek jen podle místa kliknutí. Po Zpět nebo jiné změně zvýraznil kus,
  který už neexistoval.
- **Společný sokl a krycí deska:** po další změně sestavy ztratily materiál. Nastavit jim materiál podle role nešlo vůbec.
- **Čalouněný panel mezi skříněmi,** který do mezery zrovna nesedí: posun celé dvojice i s panelem zrušil jeho vazbu.
- **Pořadí řad v sestavě** (dvě řady zády k sobě) se po otočení mohlo prohodit a společný sokl pak vedl i pod druhou řadou.

## 2. Ztracený kus na šikmé hraně (nejdůležitější nález)

Po otočení nebo posunu se konce vodorovné hrany liší o miliardtinu miliontiny mm. Knihovna na průniky ploch ji pak bere jako
šikmou, a když přes ni vede jiná šikmá hrana, může bez chyby zahodit celý kus. Projevilo se to na boku skříně pod nárožím
střechy: část za nárožím ve 3D i ve výpisu chyběla. Stejným výpočtem procházejí stěny pod střechou, povrchy, řezy i 3D.

Ve zkoušce s náhodnými obdélníky chyběl kus až v 5 % případů, po opravě v žádném. Srovnají se jen takové hrany, ostatní tvary
zůstávají do bitu stejné.

## 3. Nábytek proti vlastnímu výpočtu

Vlastní výpočet z dat skříně se porovnal s 3D, výpisem dílců a výkazem: všechny ukázky (565 skříní, 49 desek) a přes 1 000 řad
náhodných úprav nábytku. Celek se pak posunul, otočil a zrcadlil; výpis, objem i poloha dílců musí zůstat.
Výkres kusu proti 3D: 233 kusů, 848 pohledů, porovnaná celková šířka a výška. V 796 pohledech sedí, zbylých 52 má vysvětlení:
řez zabírá i pracovní desku, dřez nebo spotřebič, nebo naopak neprochází madlem; nožky porovnání vynechalo; kolečka posuvných
dveří ve 3D přesahují horní hranu o 6,5 mm a v pohledu chybí. Objem v IFC hlídají už dřívější testy.

Opraveno:

- **Deska ve tvaru L s výřezem přesně v polovině obou stran** se ve 3D, v řezu a v objemu brala jako plný obdélník (75 místo 57 dm³).
  Stejný výpočet používají ploché střechy a místnosti.
- **Zrcadlený stůl:** šikmá noha se posunula o 5 mm a kuželová uprostřed kratší strany stála vzhůru nohama.
- **Zrcadlená sestava:** sokl jen pod ostrůvkem vedl po zrcadlení pod jinými skříňkami.
- **Skříňka bez boků a dna** zvedla společný sokl až ke svému stropu (844 mm místo 100).
- **Deska vlastního tvaru po velkém zmenšení** se přehodila přes sebe. Teď se zmenší poměrně.
- **Návštěvnická deska** hlubší, než kolik se kolem rohu vejde, měla obrys přeložený přes sebe. Příkaz ji teď odmítne s vysvětlením.

## 4. Dlouhé seznamy

Místa ze seznamu session Revize novinek (šrafy v PDF, porovnání s výkresem, 3D pásy, skryté čáry, napojení stěn) už nespadnou nad
100 000 body.

## 5. Zůstává

- **Různě vysoké sokly v jedné sestavě (nízká):** výšku společného soklu určuje první skříňka zleva. Po zrcadlení je první jiná, takže
  se výška změní (100 na 80). Je to dosavadní pravidlo, neměnil jsem ho.
- **Zásuvky přes dva sloupce skříně (nízká):** korpusy zásuvek se vejdou do levého sloupce, po zrcadlení také do levého. Druhý
  sloupec dostane police.
- **Ručně rozříznutá nebo smazaná bočnice zásuvky (nízká):** délka výsuvu ve výpisu se bere z levé bočnice, po zrcadlení je
  levou ta druhá.
- **Klipy společného soklu (nízká):** klipy jsou jen ve výpisu, ve 3D se nekreslí.
- **Kolečka posuvných dveří (nízká):** ve 3D vyčnívají 6,5 mm nad horní hranu skříně, výkres kusu je neukazuje.
- **Obrys desky, který se dotýká sám sebe (nízká):** `cabinet.createTop` ho přijme a objem ve 3D pak nesedí s plochou (76 místo
  43 dm³). Bylo to tak i dřív, rozumná deska takový obrys nemá.
- **Dílec s ručně změněnou rolí, ale odemčený (nízká):** při zrcadlení se přepočte zpět na původní (záda). Zámek tomu brání.
- 33 příkazů při náhodné zkoušce neprošlo ani jednou (například `storey.delete`, `wallType.setBand`, `cabinet.setFront`,
  `terrain.importSurvey`). Jejich vliv na paměti tato zkouška neověřila.

## 6. Rychlost

Srovnání hran stojí 0,3–1,4 % času půdorysu, řezu, výkazů a 3D bytového domu. Ostatní opravy se počítají jen v místě změny.

## 7. Co hlídá CI

- `packages/ifc/src/zatez.test.ts`: k dosavadním šesti ukázkám tři řady změn typů, materiálů, nastavení a podlaží.
- `apps/web/src/testing/live-session.test.ts`: běžící program proti čistému souboru, 6 kroků. Dlouhý běh: `LIVE_DO=60 LIVE_KEYS=dum,kuchyn`.
- `packages/ifc/src/outputs/furniture.test.ts`: nábytek pěti ukázek, i posunutý, otočený a zrcadlený.
- `packages/core/src/covering/polygon-noise.test.ts`: průnik ploch se šumem.
- Dlouhá zkouška `node tools/zatez.mjs --mezipameti` teď porovnává i výkresy, pohledy na stěny a všechny dotazy.
