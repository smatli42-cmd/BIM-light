# STAV – Výkres kusu nábytku (připomínka uživatele 2026-12-26)

Uživatel: samostatný pultík byl v modelu podruhé jen kvůli výkresu. „Jak to nějak elegantně vyřešit, protože na takový
problém, kde bude potřeba udělat samostatný výkres pro nějaký detail, se určitě ještě u nábytku narazí.“

Náhled `nahledy/vykres-kusu`, ukázka `?ukazka=vykres-kusu` (vymyšlený šikmý pult s lamelami a nástavcem), nápověda
`docs/napoveda/prvky/vykres-kusu.md`, scénář `ai/scenario-vykres-kusu.test.ts`. Formát dat 179.

## Co je hotové

| Bod zadání | Stav |
| --- | --- |
| 1–6 výkres kusu a jeho části, jen kus, v osách kusu, jeden kus v modelu, na list najednou, smazání | hotovo |
| 7 otočení kresby na listu | hotovo, po 90° |
| 8 zakryté dílce jen u jednoho kusu | hotovo |
| 9 zákryt za obkladem (PK-11) | hotovo |
| 10 popiska s více odkazovými čárami | hotovo u obyčejné popisky |
| 11 kóta na oblouk, roh obrysu a lamelu; posun čísla v řezu a pohledu | hotovo |
| 12 čára rámečku listu jde vypnout; čelní dílec s obloukem v editoru | hotovo |

## Jak to dělají jiní

- **Revit – Assembly Views:** z vybraných prvků se udělá sestava a program k ní založí pohledy, řezy, 3D a list. Pohledy
  ukazují jen sestavu a jsou natočené podle jejích os; stejné sestavy sdílejí jeden typ. Kresba na listu má
  *Rotation on Sheet* (žádné, 90° po směru, 90° proti směru).
- **Archicad:** pohled z půdorysu nebo řezu s výběrem prvků, natočení pohledu patří pohledu. Samostatný „výkres kusu“ nemá.
- Převzato z Revitu: pohledy jsou skutečné řezy projektu s vazbou na kus. Kóty, texty, měřítko a styl fungují stejně.

## Rozhodl Code (k potvrzení)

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

## Zůstává

- Kóty ve výkresu sestavy z více skříní: společné řady vně celku (fronta VK2712-1).
- Popiska kusu s více čarami, otočení na listu o libovolný úhel.
- Kóta na vrchol obrysu svislého dílce v půdorysu podlaží (v pohledu a řezu jde).
