# BIM-light – stav: výkres interiéru (atypy nábytku)

Zadání: `docs/navrh-vykres-interieru.md` (schváleno 2026-12-11). Funkce za přepínačem `?flags=interier`,
náhled `nahledy/interier` (…/nahled/interier/), scéna `?ukazka=interier`.

Pokyn uživatele 2026-12-12 (přes koordinátora): „koty u nabytku se zadne neobjevi ani pri zapnuti zatrzitka
a ja potrebuji kotovat, pridavat popisky, texty, znacky a vse ostatni rovnou v pohledu … budu chtit mit
moznost nastavit si vlastni kotovaci styl vcetne barvy kot“; dřív „pri pohledu z boku na skrin daly zapnout
skryte hrany a u nich volba zobrazeni“, „u rezu u nabytku potrebuji vypnout tlustou caru“. Řezy si uživatel
dělá sám a skříně do nich vkládá sám – proto I1 nejdřív anotace v pohledu a řezu, výkres místnosti (4.2)
a popisky dílců generované (4.4) až další krok.

## I1 – anotace v pohledu a řezu, kótovací styl, sada Nábytek

Akceptační list:

0. **Chyba (drobnost `auto/koty-skrini-rez`):** zaškrtnuté *Kóty skříní po dílcích* v řezu ve střední
   podrobnosti (výchozí řez uživatele) kreslí kóty po dílcích i celkové.
1. **Kóta k dílcům skříně:** nástroj Kóta v okně řezu / pohledu se přichytí k levé a pravé hraně
   i horní a spodní hraně každého viditelného dílce skříně (bok, police, dno, čelo…); kóta drží odkaz na
   dílec – po změně skříně (výška, posun police) se přepočítá. Výšková kóta se přichytí k horní a spodní
   hraně dílce (pracovní deska, police).
2. **Text** v okně řezu i v půdorysu: nástroj *Text* (2D kresba), klik → napsat text; výška písma
   v mm papíru (výchozí 2,5), patří řezu / podlaží a aktivní skupině anotací (základ 28), jde přesunout
   a přepsat.
3. **Popiska** (text s odkazovou čarou): klik na hrot, klik na zalomení, text; klik hrotem do dílce
   skříně předvyplní text z role a dekoru („nast. police – dřevodekor“, „ZÁDA BÍLÁ“), jde přepsat.
4. **Kótovací styl:** Nastavení kót stylu má navíc *Barva kót* a *Typ čáry kót*; platí pro ruční kóty
   v půdorysu, řezu a pohledu, pro automatické kóty skříní i pro kóty v editoru skříně; uloží se do stylu
   (Uložit do stylu / Uložit jako nový styl) a přenese balíčkem zobrazení.
5. **Sada Nábytek** v přepínači sad (za přepínačem): jemná podrobnost, 1:25, skupina anotací
   „Kóty a popisky – nábytek“ (nové anotace v ní), značky řezů vidět (připomínka uživatele 2026-12-12,
   v pohledu jdou skrýt v hladinách), výškové kóty Projektu skryté, kóty skříní
   zapnuté, stavba šedě (pravidlo grafiky), nábytek černě, kóty modře (barva kót stylu; pokyn uživatele
   2026-12-12), řez nábytkem tence.
6. **Skryté hrany nábytku** (položka stylu, dřív *Dílce za dvířky*): dílce zakryté bližším dílcem
   (dvířky, bokem, zády) čárkovaně – i v pohledu z boku na skříň; zap/vyp, typ čáry (výchozí jemně
   čárkovaná), pero, barva.
7. **Řez nábytkem tlustou čarou** (položka stylu): vypnutá = obrys řezaných dílců perem pohledu (tence);
   výchozí zapnutá ve Studii a Projektu, vypnutá v Nábytku.

## Rozhodl Code (k potvrzení)

1. **Odkaz kóty na dílec** = nový druh odkazu kóty v řezu `{ kind: 'board', elementId, boardId, side }`
   (jako bok stěny); smazaný dílec kótu zneplatní stejně jako smazaná stěna (kóta se nekreslí).
2. **Text a popiska jsou 2D kresba** (základ 22: jedno jádro) – nové tvary `text` a `label` položky
   kresby; platí v půdorysu i řezu, bez nového druhu dat. Popiska v I1 není asociativní (hrot je bod
   výkresu); text z dílce se předvyplní při vložení.
3. **Zaškrtnuté *Kóty skříní po dílcích*** je výslovná volba pohledu – kóty vzniknou i tam, kde je
   podrobnost stylu skrývá.
4. Barva kót `null` = barva z grafiky kategorie kót – dosavadní vzhled. Položka *Kóty skříně* je od
   2026-12-12 jen zapnout / vypnout; pero, barvu a čáru mají kóty skříně z nastavení kót jako ostatní kóty.
5. **Kóty nábytku běžnou kótou** (pokyn uživatele 2026-12-12 přes koordinátora): v půdorysu nový druh
   obrysu kóty `cabinet` (skříň + dílec; hrany 0–3 obrys dílce, 4 osa po šířce, 5 osa po hloubce, rohy);
   při shodě os vyhraje dílec svislý v půdorysu. V řezu osa dílce jen napříč jeho tenkou stranou (police
   výškově, bok po výkrese). Řetěz v řezu jako v půdorysu: klik na cíl přidá, klik do volna usadí (jeden
   krok Zpět), Esc vrátí poslední cíl. Odkazová čára kóty k dílci vede od okraje dílce s mezerou.
6. Číslo kóty mezi dílci téže skříně se nepřepisuje (rozměry mění editor skříně); mezi skříní a stavbou
   posune celou skříň.
7. **Zarovnání kót v řezu a pohledu** (připomínka uživatele 2026-12-12): jako v půdorysu – čára se do 8 px
   přichytí na rovnoběžnou kótu téhož řezu, jsou-li kóty podél čáry do 5 m od sebe; uloží se jen poloha
   (skupina zarovnání jako v půdorysu ne). **Kótovací styl…** u vybrané kóty otevře Nastavení kót stylu
   pohledu, ve kterém kóta leží.
8. **Značky řezů v sadě Nábytek vidět** (připomínka uživatele 2026-12-12, mění bod 5): skupina anotací
   *Řezy a pohledy* je v kombinaci vrstev Nábytek zapnutá; skrýt jde v pohledu (Vrstvy). Výškové kóty
   Projektu zůstávají skryté – jsou to kóty stavby, interiér má vlastní.
   Nové kóty a popisy v řezu jdou dál do skupiny nábytku: styl má nepovinnou *skupinu anotací v řezu*
   (`sectionAnnotationLayerId`), Nábytek ji má nastavenou; bez ní platí Řezy a pohledy.
9. **Písmo textu a popisky** (připomínka uživatele 2026-12-12; Revit Text Type): styl má *Texty a popisky*
   (výchozí výška 2,5 mm, písmo = písmo výkresu stylu); nový text bez výšky ji dostane, písmo se bere živě
   (text bez vlastního písma změní písmo se stylem). Text a popiska mají nepovinné písmo, tučně, kurzívu;
   text zarovnání vlevo / na střed / vpravo; popiska barvu textu (chybí = barva čáry) a zakončení tečka
   (výchozí, ČSN) / šipka (ISO 129, 2,5 mm) / nic. Automatické kóty skříně (položka *Kóty skříně*) jsou
   výchozí vypnuté ve všech stylech i v sadě Nábytek; editor skříně si celkovou hloubku zapíná sám.
