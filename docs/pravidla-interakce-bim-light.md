# BIM-light – obecná pravidla interakce (doplněk ke katalogům)

Doplňuje `rozhodnuti-bim-light.md` (základ 20; základ 25 je zapsán i tam) a `katalog-kresleni-sten-kotovani.md`. Tento soubor zůstává jako podrobný popis chování interakce (kóty, výběr, příkazy). Při rozporu se staršími texty platí tento soubor.

## Jak se pracuje (domluveno 2026-11-23)
Uživatel nechce chování po malých krůčcích zkoušet a vysvětlovat. **Standardní chování BIM programů (Revit, Archicad) se dělá rovnou v celé dávce.** Před každou další dávkou se proto projde kontrolní seznam níže: co se u daného prvku (stěna, kóta…) v BIM programech běžně dělá, co už máme a co chybí. Chybějící položky se dělají všechny najednou, uživatel jen dolaďuje detaily. Seznam se doplňuje, když se objeví něco, co v něm chybělo.
**Klik nikdy nedělá dvě věci najednou** (např. umístění kóty a zároveň výběr líce pro další kótu). Co vzniká, vzniká jen na výslovný klik.

## ⚠ Základ 25 – Vybraná entita se pohybuje, všechno ostatní zůstává na místě [R, 2026-11-23]

Platí v celém programu pro každý prvek a pro každý způsob změny (tažení, číslo v kótě, trvalá kóta, odsazení, příkaz).
- Při změně se pohne **právě ta entita, kterou uživatel vybral**. Co s ní má uložený vztah (navazující stěny, prvky na hostiteli – základ 24), se přizpůsobí. Vše ostatní stojí.
- Trvalá kóta mezi dvěma prvky: při změně hodnoty se hýbe ten z dvojice, který je **právě vybraný**; když není vybraný žádný, ten, který kótu vytvořil.
- Platí i pro přesun, otočení a šipky: pohnou se vybrané stěny, navazující stěny se natáhnou (na konci i uprostřed), nic dalšího se nehýbe.
- **Platí i pro umísťování kót: hýbe se jen to, co právě vzniká (nová kóta, nebo celá právě tvořená řada). Už usazené kóty z dřívějších sad stojí.**
- **Změna délky stěny: posune se ten konec, který uživatel uchopí** (tažením uzlu / koncového čtverečku) [R, 2026-11-23]. Přepínač trojúhelníkem u kóty zůstává jen pro zadání čísla do kóty.

## Kóty – pravidla [R, 2026-11-23]
1. **Zámek kóty se mění jen kliknutím na zámeček** (nebo v nabídce kóty). Změna čísla zámek nikdy sama nezapne ani nevypne.
2. **Každá nová kóta se po vytvoření nese na myši** bez držení tlačítka; klik ji umístí. Esc ji nechá na místě a ukončí řetěz.
3. **Kóty se samy zarovnávají** s čárou jiné rovnoběžné kóty poblíž (přichycení + světle modré vodítko). Zarovnání s dřívější řadou se uplatní po usazení řady.
4. **Zarovnané kóty tvoří skupinu a hýbou se spolu**, když se táhne už usazená kóta; Alt při tažení kótu vyjme. Skupina drží společnou polohu čáry i po změně geometrie.
5. Pole pro zadání čísla je čitelné (tmavý text).
6. **Kótu lze vybrat** (kliknutí na čáru nebo číslo), **smazat** (Del) a má **nabídku na pravé tlačítko:** Zamknout/Odemknout, Vyjmout ze skupiny zarovnání, Rozdělit rovnoměrně, Přepsat text kóty, Smazat kótu.
7. **Řetězová kóta (jako v Revitu):** v nástroji Kóta se klikají líce, **každý jen jednou**; od druhého líce vzniká řada kót a **celá řada se nese na myši**. **Klik do prázdna (mimo líc) řadu umístí a ukončí**; další klik na líc začíná novou, samostatnou sadu. Shift+klik na líc přeskočí úsek (např. tloušťku stěny). Líc se vybírá s tolerancí 12 px. Esc řadu nechá na místě a ukončí.
8. **Rozdělit rovnoměrně** (nabídka kóty ve skupině): mezilehlé stěny se posunou tak, aby všechny úseky řady byly stejně dlouhé (jednorázová akce).
9. **Úhlová kóta** (nástroj Úhel, U): klik na dvě stěny; číslo se mění kliknutím (otočí se vybraná stěna, jinak druhá), zámek funguje (0,05°).
10. **Přepsání textu kóty** (nabídka kóty); „Vrátit skutečnou hodnotu“ text zruší.
11. **Na jednom prvku (stejné dvojici líců, stejné délce) může být libovolně mnoho kót** (druhé sady) – duplicita se nikdy neodmítá.
12. **Kóty lze vybírat rámečkem spolu se stěnami**, Shift+klik na kótu přidá/ubere; **Del smaže všechny vybrané kóty (a vybrané stěny) najednou.** Jedna kliknutím vybraná kóta se maže samostatně.
13. **Skupina anotací (základ 28):** každá kóta patří podlaží a má skupinu anotací (např. studie / DSP a PPS / PPS); nová kóta jde do aktivní skupiny. **Skupina anotací (vrstva, viditelnost podle stylu) a skupina zarovnání (pravidlo 4, hýbou se spolu) jsou dvě různé věci.** Zarovnání kót a úhlové kóty jsou uložené jako vlastnost kóty v modelu (základy 1, 4).

## Výběr [R-standard, 2026-11-23]
- Klik = jeden prvek (všechny druhy, půdorys, řez i 3D), Shift+klik i Ctrl+klik přidá/ubere [2026-11-29], tažení z prázdného místa = rámeček (stěny i kóty; zleva doprava jen celé, zprava doleva i protnuté), Ctrl+A vše, Esc zruší, Del smaže vybrané.
- Při více vybraných se dočasné kóty nezobrazují; typ, tloušťka a strana v panelu platí pro všechny vybrané stěny.
- **Tab jako v Revitu [R, 2026-11-29]:** kurzor nad překrývajícími se prvky (všechny druhy; půdorys i okno řezu) →
  Tab posouvá **předvýběr** (zvýraznění) po kandidátech pod kurzorem, klik vybere zvýrazněného, Shift / Ctrl+klik ho
  přidá / ubere. Prvek ve skupině nabídne nejdřív celou skupinu, jednotlivé prvky skupin jsou až za ostatními
  kandidáty. Kandidát je ve stavovém řádku („Tab 2/5: Trám – vaznice“). Posun kurzoru na jiné prvky začne znovu,
  Esc zruší. Bez Tabu se kurzor zvýrazní první kandidát (u prvku skupiny celá skupina).
- Pravé tlačítko na stěně: nabídka (Vybrat stejný typ, Přesunout, Kopírovat, Otočit, Zrcadlit, Pole, Smazat).
- Prvek ve skupině: klik vybere celou skupinu (půdorys, řez, 3D), Tab → klik (nebo dvojklik) jen prvek pod
  kurzorem – viz Skupiny prvků.

## Skupiny prvků [R, 2026-11-29]
Platí pro všechny druhy prvků (stěny, desky, střechy, trámy krovu, otvory, místnosti, kóty) i pro skupinu ve skupině.
Skupina i typ skupiny jsou záznamy v modelu; prvek ví, ve které skupině je; propojená instance = odkaz na typ
skupiny + umístění (posun, otočení, zrcadlení).
1. **Výběr:** Shift+klik i Ctrl+klik přidá / ubere prvek (u skupiny celou skupinu), rámeček jako dosud.
2. **Seskupit:** Ctrl+G nebo pravé tlačítko → Seskupit; zadá se název (např. „Plná vazba V1“), přejmenovat jde
   v info boxu. Ctrl+Shift+G skupinu zruší, prvky zůstanou.
3. **Klik** na prvek ve skupině vybere celou skupinu (v půdorysu, řezu i 3D); **Tab** zvýrazní jen jeden prvek
   uvnitř a klik ho vybere. **Dvojklik** na vybranou skupinu = Upravit skupinu [rozbor 9]. **Alt+G** (přepínač
   ve spodní liště) skupiny pozastaví – klik pak vybírá jednotlivé prvky (Archicad) [rozbor 18].
   Kóty a přichytávání fungují na prvky uvnitř skupiny.
4. Přesun, kopie, vícenásobná kopie, pole, otočení, zrcadlení a smazání fungují na celou skupinu (služba K1)
   a na všechny druhy prvků (stěny, desky, střechy, trámy, otvory, místnosti, elektro, kóty) [rozbor 13].
   Otočení / zrcadlení na místě zachová prvky (id), zrcadlení obrátí stranu tloušťky stěny a bok trámu.
5. **Kopie skupiny:** volba Propojená / Samostatná (výchozí = poslední použitá).
   - Propojená sdílí s originálem typ skupiny; úprava obsahu jedné instance se projeví ve všech. „Odpojit“
     udělá z instance samostatnou skupinu.
   - Samostatná = nezávislá skupina se stejným obsahem, název s pořadovým číslem (V1-2, V1-3…).
6. **Upravit skupinu:** ostatní prvky ztlumené (půdorys, řez, 3D), přidat / odebrat prvek, co se nakreslí,
   patří skupině; Hotovo / Zrušit; celá úprava = jeden krok Undo [rozbor 10].
   - Úprava prvku vybraného Tabem mimo režim úprav se přenese do všech instancí a ohlásí se hláškou [rozbor 11].
   - **Tab + Del = vyloučit prvek z této instance** (Revit Exclude): v typu i jiných instancích zůstane, tady
     se nekreslí, nevybírá a nepočítá; info box › Obnovit vyloučené [rozbor 8].
7. Prvky ve skupině si nechávají vlastní stav (stávající / bourání / nový), zámek generátoru i typ; ve výkazech
   a kusovníku se počítají jednotlivě.
8. **IFC:** IfcGroup + IfcRelAssignsToGroup (vyloučené prvky se neexportují).
9. **Instance v info boxu** [rozbor 12, 14, 16]: typ skupiny (záměna – obsah typu v počátku instance), Vybrat
   všechny instance, počátek (značka v půdorysu; posun a natočení patří typu, prvky stojí), odsazení od
   podlaží, Kopie na podlaží (propojená, výšky vůči podlaží stejné). Kóta vedoucí ven ze skupiny do ní nepatří.
10. **Obsah › Skupiny** (typy a počet instancí, klik vybere, Vložit) [rozbor 15]; výkaz „Skupiny“ a sloupec
    Skupina ve výkazech [rozbor 17]; Ctrl+C / V skupiny = nová instance [chyba 4]; název typu je jedinečný.

## Příkazy nad výběrem a úpravy (prototyp v8)
Lišta vlevo + klávesy: Přesun **M**, Kopie **K**, Otočit **R**, Zrcadlit **F** (Shift+klik původní stěny nahradí), Pole **P**, Zarovnat **L**, Do rohu **T**, Prodloužit **Shift+E**, Oříznout **Shift+T**, Rozdělit **X**, Obdélník **B**, Úhel **U**. Základní bod se přichytává, vzdálenost/úhel/rozměry lze psát a potvrdit Enterem. Ctrl+C / Ctrl+V / Ctrl+D, šipky posouvají výběr (10 mm, Shift 100, Ctrl 1000). Pohled: Home, Z, tlačítka Výběr / Okno.

## Prodloužit a oříznout [R, 2026-11-29]
Zadání uživatele: stěna (čára) se prodlouží na nejbližší entitu; při oříznutí se ořízne k nejbližší entitě, která ji protíná. Standard AutoCAD EXTEND / TRIM v rychlém režimu, Revit „Oříznout / prodloužit jeden prvek“, Archicad „Upravit k hraně“.
- **Prodloužit (Shift+E)**, **Oříznout (Shift+T)** – ikony v liště úprav vedle Do rohu (T). Hranice se nevybírají: jsou to všechny viditelné stěny pohledu (a trámy podlaží). Při najetí myší se ukáže výsledek, klik ho provede, klikání pokračuje na další prvky, Esc končí, Ctrl+Z vrátí. **Shift** při najetí a kliknutí přepne Prodloužit ↔ Oříznout.
- **Prodloužit:** klik na prvek u konce, který se má prodloužit. Konec jde po ose (oblouková stěna po kružnici, základ 23) k první stěně, kterou prodloužení protne, a skončí na jejím bližším líci; uloží se napojení T (základ 24). Trám se prodlouží k nejbližšímu trámu (zakončení k líci, jako Spojit prvky).
- **Oříznout:** klik na část stěny, která se má odstranit. Část u konce se zkrátí k nejbližší protínající stěně (konec na líci, který je blíž zbylé části, kříž se změní na T). Část mezi dvěma protínajícími stěnami se vyřízne – stěna se rozdělí na dvě, obě napojené v T.
- Když nic není (prodloužení nic neprotne, stěnu nic neprotíná, klik přímo v průsečíku), přijde hláška s vysvětlením. Zamčená kóta, která by se změnila, změnu odmítne (pravidlo kót 1, základ 28).
- AI: příkazy `element.extend` / `element.trim`, dotazy `element.extendTarget` / `element.trimTarget` (náhled cíle).

## Přesun a kopie s pomocnou čarou – pro všechny prvky [R, 2026-11-29]
Platí pro stěny, otvory, desky, otvory v deskách, střechy, trámy, místnosti, elektro prvky, kóty, výškové kóty v půdorysu a řezy (řez jen přesun), v půdorysu i v okně řezu. Jedna společná služba v jádře (registr posunovačů, `packages/core/src/transform/`); nový druh prvku dodá své úchyty a „jak se posunout o vektor“.
1. **Pomocná čára:** po kliknutí základního bodu vede čára od základního bodu ke kurzoru. Směr se přichytí vodorovně / svisle, po 15° a rovnoběžně / kolmo k hranám jiných prvků (polární a objektové sledování). Základní i cílový bod se přichytávají k úchytům prvků – **i k vybraným prvkům (originálu)**, ne jen k ostatním.
2. **Číslo na čáře:** napsaná vzdálenost platí ve směru čáry, Enter potvrdí; **Tab** přepíná vzdálenost / úhel (°, od vodorovné proti směru hodin). Pole trackeru je čitelné (tmavý text, aktivní pole barvou zvýraznění).
3. **Rovina:** posun je vektor 3D (X, Y, Z); rovina zadání aktivního pohledu určuje rovinu pohybu. V půdorysu se Z nemění; v řezu se prvek hýbe jen v rovině řezu (po čáře řezu a svisle), kolmo k řezu nic. Svislý posun zvedne stěnu (spodek i vršek), desku (horní líc), střechu (referenční čára), otvor (parapet) a trám.
4. **Vícenásobná kopie:** po kopii zůstane příkaz zapnutý, další klik / číslo = další kopie. Volba v panelu „Další kopie od“: originálu (pomocná čára od základního bodu) / poslední kopie. Esc ukončí.
5. **Pole (P):** počet + rozteč, nebo počet + celková délka (kopie se rozdělí rovnoměrně), podél pomocné čáry – např. 6 × 4200.
6. **Základ 25:** hýbe se jen vybrané; prvky s uloženou vazbou (základ 24 – napojené stěny, otvory ve stěně, otvory v deskách, elektro na stěně) se přizpůsobí, nic dalšího. Prvek, jehož hostitel se posouvá s ním, posune hostitel (nehýbe se dvakrát).
7. **Kopie prvku s vazbami:** vazba se v cíli znovu připojí, je-li tam vhodný prvek (kopie sloupku pod jinou vaznici → zakončení k ní; kopie s vaznicí → ke kopii vaznice; stěna k volnému konci; otvor ke stěně pod sebou), jinak se uvolní (trám kolmým řezem). Zámky kót se nikdy tiše nerozbijí – kolize se odmítne s vysvětlením (`lock-violation`).
8. **Jeden příkaz:** každá operace = jeden příkaz (Undo vrátí celou), v registru s popisem pro nápovědu a AI: `selection.move`, `selection.copy`, `selection.copyArray`; dotazy `selection.grips`, `section.moveVector`. Staré `wall.move`, `wall.copy`, `opening.move`… zůstávají kvůli kompatibilitě.

## Okótování celé stěny (návrh k potvrzení, až budou otvory)
Jedním příkazem se podél vybrané stěny vytvoří řady kót podle standardu (Archicad „automatic dimensioning“): (1) celková délka, (2) úseky mezi navazujícími stěnami a příčkami, (3) otvory (šířka otvoru, vzdálenosti mezi otvory a od rohů; u oken parapet jako výšková kóta). Vyžaduje **otvory ve stěně (základ 19) a okna/dveře (sekce 2)**, proto se dělá až s nimi a ověří se na nich.
K rozhodnutí až s otvory: k čemu se otvor kótuje (hrany otvoru / osa / ostění), která strana stěny a kolik řad, zda je kóta asociativní (přepočítává se při změně stěny) nebo se jen vytvoří, jak se chovají zámky a zarovnání u vygenerovaných kót (použít stejný mechanismus skupiny zarovnaných kót).

## Kontrolní seznam standardního chování (stav po prototypu v12)

**Hotovo v prototypu (v pískovišti se dělá znovu a čistě):** vše výše + kreslení stěny řetězem s trackerem a přichytáváním, dočasné kóty + změna číslem, trvalé kóty se zámkem, posun uzlu, odsazení líce s natažením navazujících stěn, přidání bodu, změna tloušťky/typu, mezerník strana, Undo/Redo.

**V prototypu chybělo; patří do etapy 0 (pískoviště) (já):** přepnutí strany odkazových čar kóty, filtr výběru podle kategorie, vybrat čáru → stěna, radiální pole, otočení s kopií, přesun tažením celého výběru myší.

**Mimo etapu 0 (potřebují otvory, okna, oblouk nebo 3D):** okótování celé stěny (viz výše), výškové kóty, kóta poloměru, oblouk (kreslení), okna a dveře.

## Potvrzeno z prototypu [R, 2026-11-23]
- Úhel v trackeru: **90° = zatáčka doprava, 270° doleva**.
- Změna délky stěny: posune se konec, který uživatel uchopí (viz základ 25).
