# BIM-light – stav: nábytek E4f (pracovní deska: spoj v rohu a v T, deska ve skupinách, výřez dílce)

Pokračování `docs/STAV-nabytek.md` (E4e). Zadání koordinátora 2026-12-20. Náhled `nahledy/e4f`
(formát SCHEMA 137, krok 136 → 137 bez převodu), ukázka `?ukazka=deska-spoje`, nápověda
`docs/napoveda/prvky/nabytek-deska-spoje.md`.

## Průzkum praxe (krátce)

Kuchyňské programy (KD Max, Winner Flex, Palette CAD) i výroba desek: roh do L se spojuje buď **na tupo**
(jedna deska jde rohem celá, druhá k ní přiléhá – volí se, která „vede“), nebo **na pokos** (úhlopříčka od
vnitřního k vnějšímu rohu; u postformingu nutné, u kompaktu a kamene běžné). Poloostrov do T je vždy na tupo.
Spára je vlastnost spoje dvou dílů, ne čára; při posunu linky se přepočítá. Revit / Archicad nemají pracovní
desku jako prvek (rodina / objekt GDL), proto se postup bere z kuchyňských programů; vztah je obdobou
napojení stěn (základ 24).

## Akceptační list

Testy `cabinet/board-cutout-plan.test.ts`, `worktop/junctions.test.ts`, `worktop/group.test.ts`, scénář AI
`ai/scenario-e4f.test.ts`, scéna `samples/deska-spoje-sample.test.ts`.

1. Výřez uprostřed vodorovného dílce = druhý uzavřený obrys perem dílce; výřez u hrany = zářez v obrysu
   (projekt i editor skříně; pomocná čára editoru zrušena).
2. Roh do L na pokos: šikmá spára od vnitřního rohu (přední hrany s přesahem) k vnějšímu (zadní hrany), dva
   kusy, plocha kusů = plocha desky.
3. Na tupo: řada se spojem končí na přední hraně druhé řady, druhá jde rohem celá (1 800 × 580 v testu).
4. T: kratší řada končí na hraně dlouhé; pokos v T příkaz odmítne s vysvětlením; volný konec odmítne.
5. `kind: none` spoj zruší; smazání skříňky spoj zruší; kopie skupiny spoj přemapuje na kopie skříněk.
6. Pracovní deska je členem skupiny (skupina ze skříněk ji vezme), posun / kopie / smazání skupiny jdou
   s deskou; Volná deska jako skříň.
7. Info box desky: u každého konce řady, který naráží na jinou řadu, volba bez spoje / pokos / na tupo;
   dotaz `worktop.list` › `junctionEnds`.

## Rozhodl Code E4f

1. Výřez vodorovného dílce v půdorysu = otvor (rozdíl obrysu dílce a výřezu), pero dílce; pomocná čára
   editoru (AUX) zrušena, otvor je vidět stejně v projektu i v editoru.
2. Zářez v horní hraně **svislého** dílce se při pohledu shora nekreslí (v půdorysu je to hrana, ne otvor) –
   vidět je v pohledu skříně.
3. Pracovní deska je člen skupiny (sloupec `groupMember` v registru druhů); skupina ze skříněk desku
   doplní, výběr desky do skupiny doplní její skříňky – deska bez skříněk ve skupině nedává smysl.
4. Spoj = `Worktop.junctions[]` { cabinetId, end start / end, kind miter / butt }: konec řady skříňky, která
   se napojuje (jako ATSTART / ATEND u stěn). Jeden roh = jeden spoj, nový nahradí starý.
5. T jen na tupo (pokos v T nemá výrobní smysl); konec, který nenaráží na jinou řadu, spoj nemá.
6. Rovné spoje „mm od levého konce“ dělí jen část desky rovnoběžnou s osou měření (první řada); ostatní
   části mezi spoji v rohu jsou jeden kus měřený ve vlastní soustavě.
7. Spoj, jehož skříňka chybí nebo konec už nenaráží na jinou řadu (posun), se ignoruje (roh jeden kus);
   smazání skříňky spoj odstraní, kontrola celistvosti hlídá odkaz na skříňku.
8. Ukázkový dům se nedoplňuje – vše ve scéně `deska-spoje`. Výřez jako otvor ale mění půdorysy ukázek, kde
   už vodorovný dílec s výřezem je (dům, sestavy, atyp-stoly…): o obrys otvoru víc, zlaté snímky přepsány.
9. Info box ukazuje spoj rohu z obou konců: pokos u obou, na tupo uložené na druhém konci jako „na tupo
   (druhá řada končí)“. Otočení / zrcadlení skupiny bere desku s sebou; zrcadlení prohodí levý a pravý
   konec spoje. Zaoblené rohy a rovné spoje desky se při zrcadlení nepřepočítávají (zrcadlená kuchyň je
   v praxi vzácná; rovné spoje i rohy jdou upravit v info boxu).
10. **Vyjmutí skříňky z linky (revize 29. 12. 2026):** deska se rozdělí. Nad zbylými kusy zůstane dosavadní, vyjmuté kusy
    dostanou vlastní se stejným nastavením a číslem dalším v řadě, dřez a varná deska jdou se svou skříňkou. Dřív deska
    ležela přes kus mimo sestavu a z výkresu kusu zmizela. Přes skříňku vyjmutou zprostřed řady vede deska vcelku.
11. **Rovné spoje drží místo v půdorysu**, když krajní skříňka zmizí. Spoj na hraně skříňky jde při změně její šířky
    s hranou; vedle nově vložené skříňky zůstane.
