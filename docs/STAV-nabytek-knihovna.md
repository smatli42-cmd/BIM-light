# STAV – vlastní knihovna skříní (SK)

Zadal uživatel 2026-12-14: „vytvořím si skříň, v editoru nábytku ji uložím, a v novém projektu si ji otevřu jako
jednu skříň ze sady skříní a vložím ji do projektu.“ Pro sady skříněk kuchyňských linek; spotřebiče v přihrádkách
jdou se skříní. Stupeň **Funkce**, přepínač `?flags=knihovna-skrini`, ukázka `?ukazka=knihovna-skrini`.
Staví na spotřebičích (`STAV-nabytek-spotrebice.md`).

## Akceptační list SK

1. **Uložení:** v editoru skříně „Uložit do knihovny…“ → název a sada (např. „Kuchyň – spodní“). V knihovně je
   celá skříň: rozměry, korpus, sokl, přihrádky, čela, kování, dekory a materiály rolí a spotřebiče v přihrádkách
   (typ spotřebiče jako data, vazba na stálé id přihrádky). Pracovní deska se neukládá.
2. **Mimo projekt:** knihovna je v programu (prohlížeč: IndexedDB, složka `skrine/`), ne v souboru projektu.
   Nový projekt ji vidí celou. Poškozený soubor se v seznamu ukáže s důvodem, nic se nesmaže (základ 35).
3. **Vložení:** nástroj Skříň › oddíl „Moje skříně“ (sady jako skupiny) → vyberu skříň a klik do půdorysu ji
   vloží stejně jako dnes (u stěny zády ke stěně, volně levým předním rohem, mezerník otočí, přichycení).
   Spotřebiče jsou v přihrádkách, typy spotřebičů a materiály se zkopírují do projektu; stejné jméno s jiným
   obsahem = „Název (2)“ (jako přenos mezi projekty). Vložená skříň dostane označení podle projektu.
4. **Odkaz (základ 21):** vložená skříň je kopie s odkazem na knihovnu; info box ukáže „Z knihovny: <název>“
   (verze) a „Aktualizovat z knihovny“. Změna v knihovně sama nic nepřepíše.
5. **Aktualizace:** „Aktualizovat z knihovny“ nahradí tělo skříně a její spotřebiče novou verzí z knihovny;
   poloha, natočení, výška nad podlahou, podlaží, označení, stav a varianta zůstanou. Jeden krok Zpět.
6. **Správa:** přejmenovat, přesunout do jiné sady, smazat (s potvrzením); export celé knihovny nebo jedné sady
   do souboru `.bimskrine` a import zpět (záloha, jiný počítač). Import stejné položky nepřepíše novější verzi.
7. **AI:** příkazy `cabinetLibrary.save`, `cabinetLibrary.place`, `cabinetLibrary.update`; dotazy
   `cabinetLibrary.pack` (položka ze skříně) a `cabinetLibrary.list` (souhrn knihovny). Krok ve scénáři AI.

## Rozhodl Code

1. **Položka knihovny = balíček kopie mezi projekty** (`ClipPackage` skříně a jejích spotřebičů). Revit
   Load Family / Archicad Oblíbené nesou závislosti s sebou; u nás to už umí přenos mezi projekty, takže
   párování typů, materiálů, šraf a „Název (2)“ je stejné a migrace balíčku také (základ 9).
2. **Soubory:** položka `skrine/<id>.bimskr` (`format: bim-light-skrin`), export knihovny / sady
   `*.bimskrine` (`format: bim-light-knihovna-skrini`, seznam položek). Jako šablony projektu (`TemplateStore`).
3. **Sada = textový název složky** (ne strom). Prázdná sada = „Bez sady“. Archicad Oblíbené mají složky.
4. **Uložit znovu:** položka se stejným názvem ve stejné sadě (nebo skříň už z té položky) se po potvrzení
   přepíše – nová verze, stejné id. Jinak vznikne nová položka. Jako „Uložit“ rodiny v Revitu.
5. **Odkaz na skříni** `Cabinet.library = { libraryId: 'moje-skrine', itemId, version, name }` (SCHEMA +1).
   Uložená skříň dostane odkaz také (je to teď ona položka). Kopie skříně odkaz nese dál (Revit: instance
   rodiny). Typ skříně v projektu (`cabinetType.save`) odkaz neukládá.
6. **Aktualizace** (Revit Reload Family): nahradí se tělo (korpus, dílce, přihrádky, role, kování, kóty
   editoru) a spotřebiče hostované ve skříni; instance si nechá polohu, natočení, výšku nad podlahou,
   podlaží, označení, stav a variantu. Pracovní deska se přizpůsobí sama (sleduje skříně).
7. **Neznámá verze:** info box porovná verzi odkazu s knihovnou – novější v knihovně = „v knihovně je
   novější verze“. Položka smazaná z knihovny = odkaz zůstane, tlačítko se nenabídne („v knihovně už není“).
8. **AI:** knihovna je mimo model, proto příkazy berou položku jako parametr (stejně jako `clipboard.paste`
   balíček) a `cabinetLibrary.list` souhrn souboru knihovny. Nástroj mostu, který čte složku knihovny na
   disku (jako `template_list`), je samostatná pozdější práce.
9. **Kde ve UI:** „Moje skříně“ je oddíl info boxu nástroje Skříň (kde jsou rozměry nové skříně); výběr položky
   změní obrys kurzoru na rozměry uložené skříně. Správa (přejmenovat, sada, smazat, export, import) je okno
   „Moje skříně…“ z téhož oddílu. Nabídka Nábytek zůstává pro typy skříní projektu a šablony.
10. **Kóty a popisky při aktualizaci:** kóta k dílci, který v nové verzi není, se smaže stejně jako u ubrané
    police (navázaný přepočet kót skříně). Dílec se stejným id v nové verzi kótu převezme. Spotřebiče se
    nahradí novými, takže popisky starých spotřebičů zmizí jako při jejich smazání. Spotřebiče dostanou stav
    a variantu skříně.
