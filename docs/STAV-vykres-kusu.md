# STAV – Výkres kusu nábytku (připomínka uživatele 2026-12-26)

Uživatel: samostatný pultík byl v modelu podruhé jen kvůli výkresu. „Jak to nějak elegantně vyřešit, protože na takový
problém, kde bude potřeba udělat samostatný výkres pro nějaký detail, se určitě ještě u nábytku narazí.“

Ukázka `?ukazka=vykres-kusu` (vymyšlený šikmý pult s lamelami a nástavcem), nápověda
`docs/napoveda/prvky/vykres-kusu.md`, scénář `ai/scenario-vykres-kusu.test.ts`. Formát dat 180.
V `main` od 27. 12. 2026.

## Co je hotové

| Bod zadání | Stav |
| --- | --- |
| 1–6 výkres kusu a jeho části, jen kus, v osách kusu, jeden kus v modelu, na list najednou, smazání | hotovo |
| 7 otočení kresby na listu | hotovo, po 90° |
| 8 zakryté dílce jen u jednoho kusu | hotovo |
| 9 zákryt za obkladem (PK-11) | hotovo |
| 10 popiska s více odkazovými čárami | hotovo u obyčejné popisky |
| 11 kóta na oblouk, roh obrysu a lamelu; posun čísla v řezu a pohledu | hotovo |
| VK2712-1 společné řady kót výkresu sestavy (ukázka `?ukazka=vykres-linky`) | hotovo |
| Projekt → Pohledy → Výkresy (připomínka 2026-12-27) | hotovo |
| 12 čára rámečku listu jde vypnout; čelní dílec s obloukem v editoru | hotovo |

## Jak to dělají jiní

- **Revit – Assembly Views:** z vybraných prvků se udělá sestava a program k ní založí pohledy, řezy, 3D a list. Pohledy
  ukazují jen sestavu a jsou natočené podle jejích os; stejné sestavy sdílejí jeden typ. Kresba na listu má
  *Rotation on Sheet* (žádné, 90° po směru, 90° proti směru).
- **Archicad:** pohled z půdorysu nebo řezu s výběrem prvků, natočení pohledu patří pohledu. Samostatný „výkres kusu“ nemá.
- Převzato z Revitu: pohledy jsou skutečné řezy projektu s vazbou na kus. Kóty, texty, měřítko a styl fungují stejně.

## Rozhodl Code (1–20 schváleno uživatelem 27. 12. 2026: „Schvaluji obojí“)

1. **Kus víckrát v projektu** (stejné označení a tvar) má výkres jeden, u něj počet kusů.
2. **Smazání kusu:** výkres převezme další stejný kus. Když není, zanikne i s kótami a na listech; hláška to řekne, Zpět vrátí.
3. **Pohledy předem zaškrtnuté:** půdorys, čelo, zleva, svislý řez. Řez jde prostředkem mimo příčky a police.
4. **Měřítko:** kus do 1 300 mm 1 : 10, do 3 600 mm 1 : 20, větší 1 : 25; jde změnit.
5. **Rozložení na listu** podle ČSN EN ISO 5456-2: čelo vlevo nahoře, boky a řezy vpravo, půdorys pod čelem; nejmenší
   formát A4 až A0.
6. **Kóty po dílcích** jsou ve výkresu kusu zapnuté (`cabinet.setViewChains`).
7. **Značky řezů** A, B… se počítají v každém výkresu kusu znovu a jinde v projektu nejsou vidět.
8. **Otočení na listu** jen po 90°, střed rámečku drží; texty se čtou zdola nebo zprava. Výkaz a legenda se neotáčejí.
9. **Zakryté dílce** u jednoho kusu jsou ruční přepis v pohledu, má přednost před stylem.
10. **Víc odkazových čar** jen u obyčejné popisky; popiska kusu (kolečko A01) má čáru jednu.
11. **Číslo kóty** se posouvá jen po kótovací čáře; blízko středu skočí doprostřed. Klik na čáru vedle čísla kótu jen vybere (dřív u krátké kóty
    otevřel hodnotu a pole číslo zakrylo).
12. **Staré příkazy pro výkres atypu** (`cabinet.createDrawingViews`, `cabinet.createDrawingSheet`,
    `assembly.createDrawingViews`, dotaz `cabinet.drawing`) jsou pryč, aby v programu nebyly dvě podobné cesty. Tlačítko
    zrušil uživatel už 21. 12. Neumí se z nich: silueta člověka a pohled s okolím (okolí ukáže běžný řez). Legenda dílců
    zůstává zvlášť. Dřív založené pohledy v projektu zůstanou jako obyčejné řezy.
13. **Nová verze atypu z knihovny:** výkres sestavy i její části a kóty v něm přejdou na nové kusy.
14. **Čísla krátkých úseků v řetězu po dílcích** se nekryjí (VK2612-1): dlouhé úseky drží číslo uprostřed, krátké se
    zvedne nad sousedy nebo jde pod čáru. Když nestačí ani to, posune se podél čáry a k jeho úseku vede čárka. Kreslí je
    stejná funkce jako číslo posunuté rukou; nic se neukládá, místo se počítá z měřítka a velikosti písma.
15. **Se zakrýváním podle výšky si nepřekáží:** *Zakryté dílce* řídí jen vnitřek jednoho kusu v jednom pohledu, *Pořadí
    v půdorysu* jen zakrytí mezi kusy v půdorysu podlaží. Výkres kusu pořadí nečte, zakrývá se v něm skutečnou výškou
    (test `piece-drawing/with-cover.test.ts`).
16. **Posuvné dveře:** tloušťka dvou křídel za sebou má v boku, řezu a půdorysu číslo; „1/2“ zůstává jen pro stejně široká
    nebo vysoká čela vedle sebe a nad sebou.
17. **Velikost nového listu** počítá i s názvy kreseb, ať nepřetečou rámeček.
18. **Výkres sestavy z více skříní** (VK2712-1) má společné řady kót vně celku:
    - Vodorovně dole dílce, skříně a celek; nahoře horní skříňky, jen když se jejich míry od spodních liší.
    - Boky dvou sousedů těsně u sebe jsou jedno číslo „2×18“, ne „18 18“ ani „36“.
    - Svisle sloupce po stranách: výšky skříní, desky a mezery nad ní na sebe navazují, stejná míra je jednou. Jiné dělení
      polic nebo zásuvek má další sloupec na straně, ke které má skříň blíž.
    - Kótují se dílce, které řadu dělí tloušťkou (bok, příčka, dno, police, záda, čelo). Vnitřek zásuvek, zapuštění soklu
      a polic a šířky čel jsou jen ve výkresu jedné skříně. Čela mají výšku, jen když jsou nad sebou aspoň dvě.
    - Skříň celá schovaná za jinou (v boku a řezu další kusy řady) se nekótuje.
    - Celková míra počítá i pracovní desku a společné díly (sokl, krycí deska), dolištování ne.
    - Rozsah nožky „90–120“ se v řezu sestavy nepíše, ležel by v kresbě; ve výkresu jedné skříně zůstává.
19. **Smazání automatické kóty:** levý klik na její číslo nebo čáru ve výkresu kusu › *Smazat kótu*; vrátí ji Zpět nebo
    *Obnovit smazané kóty*. Patří vždy jedné skříni (`hiddenDims`), formát dat se nemění. Šířka a výška skříně smazaná ve
    výkresu sestavy zmizí i ve výkresu a editoru té skříně a naopak (dosavadní klíč), ostatní společné kóty jen v tom
    pohledu. *Obnovit smazané kóty* vrátí všechny smazané kóty skříní v pohledu, i smazané jinde.
20. **Projekt → Pohledy → Výkresy** (připomínka uživatele 2026-12-27, vzor Archicad: mapa projektu → mapa pohledů → výkresy):
    - Založení výkresu kusu dá pohledy jen do Projektu. Do Pohledů je zařadí nabídka ⋯ nebo tažení v Organizátoru, jeden
      pohled i celý kus. Přidaný další pohled se do Pohledů sám nezařadí.
    - *Na list* je zkratka: co položí, zařadí i mezi Pohledy. Pohled odebraný z Pohledů, který na listu už leží, při
      doplnění jiných nevrací. Když ho na list pokládá znovu, zařadí ho.
    - **Rozdíl proti obyčejnému řezu:** řez domem položený z Projektu rovnou na výkres (`sheet.place`) se do Pohledů
      nezařazuje a zůstalo to tak. Pohled kusu se zařadí i takto, ať na listu není nic, co v Pohledech chybí.
    - Tažení názvu kusu ze sloupce Pohledy položí jen jeho pohledy, které v Pohledech jsou; ze sloupce Projekt všechny.
    - Řádky se jmenují krátce (čelo, půdorys, zleva, svislý řez A), titulek kresby na listu má dál celý název.
      Přejmenovaný pohled má název od uživatele, kopie je „půdorys (2)“ i po přejmenování kusu; celý název je v bublině.
    - 3D pohled kusu je v kartě Projekt jen u kusu, ve skupině 3D ne; přejmenuje ho ⋯.
    - Formát dat se nemění, použilo se dosavadní zařazení řezů a 3D pohledů (`inViews`).

## Rozhodl Code – řez editoru nábytku a výkresu kusu (připomínka uživatele 27. 12. 2026, k potvrzení)

1. **Řez editoru se dívá doleva** (čelo vlevo, záda vpravo, podle schválené makety okna). Dřív se obrázek kreslil doleva, ale
   výběr klikem a kresba stolů z jádra doprava; teď platí jeden směr všude.
2. **Za rovinou řezu** je tence všechno, co ukáže řez projektu, i se zakrýváním; kreslí to stejné jádro.
3. **Bez posunutí** jde řez v 60 % šířky vybrané přihrádky (dřív 40 %), aby při pohledu doleva ukázal i tyč uprostřed.
4. **Značka řezu** v půdorysu a v čele je stejná jako na výkrese, bez písmene. Přes čelo čára nevede (jako ve výkresu kusu),
   aby nerušila kresbu; jsou tam jen konce se šipkami.
5. **Klik na šipku značky řez otočí** (jako v Revitu), klik na čáru nebo písmeno ho ve výkresu kusu vybere, tah posune.
   Totéž umí tlačítko *Otočit směr* a číslo nad velkým řezem editoru i v panelu otevřeného řezu.
6. **Směr slovy podle čela kusu:** svislý řez doleva / doprava, řez podél čela dozadu / dopředu. Vodorovný řez se dívá
   vždy dolů, posunout jde; pohled vzhůru by potřeboval zrcadlovou kresbu.
7. **Nový výkres skříně** převezme polohu i směr řezu z editoru, potom jsou na sobě nezávislé. Sestava a volný předmět
   řez v editoru nemají: řez jde prostředkem mimo příčky a dívá se doprava jako dosud.
8. **Otočení nechá kóty a texty řezu** na místě listu; jen se překreslí obraz. Řez posunutý tahem se přichytí ke středu
   kusu a přihrádek (mezera pod 40 mm není přihrádka), jinak jde po celých milimetrech.

## Zůstává

- Popiska kusu s více čarami, otočení na listu o libovolný úhel.
- Kóta na vrchol obrysu svislého dílce v půdorysu podlaží (v pohledu a řezu jde).

Rozhodl Code (zkušební stavby 2026-12-29, k potvrzení): výkres kusu bere styl půdorysu; když v něm nábytek
šedne nebo je skrytý (sada Elektro), vezme styl Projekt. Řez linkou do L kótuje jen část desky za rovinou řezu.
