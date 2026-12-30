# Návrh: kaslík na trám a rovný podhled pod šikminou

Stav: **návrh ke schválení**, verze 2 (30. 12. 2026). Vychází z nálezu z praxe a ze dvou detailů uživatele. Obrázek je
překreslený schematicky, míry v příkladech jsou vymyšlené.

![Kaslík na zlomu podhledu a pod rovným podhledem](navrh-rovny-podhled-kaslik.svg)

## Co detaily říkají

- Sádrokarton obchází trám **jednou souvislou čarou**: rovný podhled, čelo dolů, dno pod trámem. Nad trámem žádný není.
- Parozábrana jde stejně, hned za sádrokartonem. Trám zasahuje do izolace a izolace ho obklopí.
- **A. Trám na zlomu:** kaslík má jen jedno čelo. Na dno rovnou navazuje šikmý podhled, šikmina začíná na hraně kaslíku.
- **B. Trám pod rovným podhledem:** kaslík má dvě čela a podhled pokračuje na obou stranách ve stejné výšce. Šířka se bere
  podle celého trámu i s ocelovými profily po stranách.

## Jak je to dnes

Kaslík se skládá z tenkých desek, v každé místnosti zvlášť. Rovný podhled za průsečík se šikmým protáhnout nejde, protože
otvor ve střeše řeže i krytinu. Obejití nechává obrys na fasádě a čáry navíc v řezu.

## Co bude nové

**Prvek Kaslík.** *Podhled › Kaslík na trám*, klik na trám a hotovo. Víc trámů vedle sebe (dřevo a ocelové profily) jde vybrat
najednou, kaslík je obejde společně. Kde trám v modelu není, zadá se osa, šířka a hloubka.

- **Rozměr** se počítá z trámu: mezera kolem něj (výchozí 10 mm) a tloušťka obložení. Šířku i dno jde přepsat.
- **Skladba** se převezme ze sousedního podhledu: jen sádrokarton a parozábrana, bez izolace.
- **Strany** se poznají samy: u rovného podhledu vznikne čelo, u šikmého navazuje dno přímo na šikminu.
- **Rovný podhled se protáhne až ke kaslíku.** Co je pod ním ze šikmé střechy, se odebere jen zespodu, krytina zůstane celá.
- Jeden kaslík vede přes víc místností; příčky ho nepřeruší v řezu ani ve výkazu.
- Posun nebo změna trámu posune i kaslík.

## Příklady, co má vyjít

1. **Případ A:** střecha 22°, světlá výška 3 000, dno kaslíku 2 825 (hloubka 175). Šikmina začíná na zadní hraně kaslíku, to je
   **433 mm** za místem, kde by rovný podhled protnul šikminu. Čelo je jen jedno.
2. **Případ B:** trám 150 a po stranách dva profily šířky 55: obejde se celých 260 mm. S mezerou 10 a deskou 12,5 na každé straně
   má kaslík zvenku **305 mm**.
3. Řez: sádrokarton je v obou případech jedna souvislá čára bez dělicích čar, parozábrana také. Nad trámem deska není.
4. Fasáda a 3D zvenku beze stopy, plocha krytiny ve výkazu je stejná.
5. Půdorys: hrany kaslíku tence čárkovaně, žádný přeškrtnutý obdélník.
6. Trám vyšší o 20 mm dolů: dno klesne o 20 mm a u případu A se začátek šikminy posune o 50 mm.
7. Místnost: plocha se nemění, světlá výška pod kaslíkem je 2 825. Výkaz: čela a dno mají vlastní řádek „kaslík“ s délkou a plochou.
8. Konec kaslíku přesně v líci příčky: řez je bez silných čar ve vatě.
9. AI: totéž jedním příkazem se stejným výsledkem. Zpět je vždy jeden krok.

## Na co program upozorní

- Krokev nebo jiný prvek krovu vyčnívá pod rovný podhled nebo do kaslíku; kontrola napíše o kolik. Sám nic neřeže.
- Dno kaslíku je výš než spodek trámu, nebo na něj podhled z žádné strany nenavazuje.

## Rozhodl Code (změnitelné)

- Výřez střechy zespodu nepůjde zakládat zvlášť. Vznikne jen s kaslíkem, ať je v nabídce jedna věc místo dvou.
- Kaslík půjde navázat na podhled i na strop z desky s izolací, protože se používá obojí.
- Dosavadní pruhy a kaslíky z desek se samy nepřevedou; nahradí se ručně nebo přes AI.

## Dopad

- **Formát souborů se zvýší o 1.** Starší soubory se otevřou beze ztráty. Soubor uložený novou verzí vydání 3 neotevře, proto
  se kaslík do pracovní verze dostane až s vydáním 4.
- **Rozsah:** odhadem 900 řádků ve čtyřech dávkách: 1. kaslík pod rovným podhledem (B), 2. kaslík na zlomu a výřez střechy (A),
  3. místnosti, výkazy, kontrola a IFC, 4. ovládání, AI, ukázka a nápověda.
- **Pořadí:** až po opravách napojení stropu na střechu, protože sahá do stejných míst programu.
- **Riziko:** vodorovné vyříznutí střechy zespodu je nové. Ověří se na začátku druhé dávky.

## K rozhodnutí

Souhlasíš s kaslíkem podle obrázku?
