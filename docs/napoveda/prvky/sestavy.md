---
id: sestavy
nazev: Nábytkové sestavy
oddil: Prvky stavby
poradi: 45
nastroje: []
skupiny: []
---
**Nábytková sestava** spojí několik atypů nábytku do jednoho celku – kuchyňská linka ze skříněk, pracovní místo ze
stolu, kontejneru a paravanů. Sestava má označení (např. **A05**), její kusy **A05.1, A05.2…**, stejné kusy stejné (zdola
nahoru, v řadě zleva). Ukázka `?ukazka=sestavy`.

- **Vytvořit sestavu** – vyber skříně nebo stoly (žádný nesmí být v jiné sestavě) › info box › **Vytvořit
  sestavu rovnou**. Totéž udělá *Seskupit (N. sestava)*, jen se napřed zeptá na název. Všechny kusy musí být na jednom podlaží.
- **Výběr** – klik na kterýkoli kus vybere celou sestavu i se společnými díly; **Tab** přepne na jeden kus.
  Posun, otočení, kopie a smazání pak platí pro celou sestavu (předměty na deskách jdou s ní). Kopie celé
  sestavy je nová sestava.
- **Info box sestavy** – označení, název, seznam kusů a společných dílů (klik vybere kus), **Výkres kusu**, **Rozpustit sestavu** (kusy
  zůstanou samostatně, společné díly se smažou).
- **Vyjmout ze sestavy** – vyber kus Tabem › Vyjmout ze sestavy: dostane vlastní označení, společné díly se
  zkrátí a pracovní deska se rozdělí (dřez i varná deska zůstanou nad svou skříňkou). Smazaný kus ze sestavy vypadne; sestava bez kusů zanikne i se společnými díly.
- **Společné díly** (ukázka `?ukazka=spolecne-dily`) – dílec přes víc kusů
  sestavy: **krycí deska**, **sokl** (vlastní sokly kusů zmizí, na volném konci vratka), **krycí bok**,
  **krycí záda**, **lišta** pod horními skříňkami, **čalouněný sedák** a **opěrák** (podklad + pěna + potah,
  výpis pro čalouníka) nebo vlastní dílec. Info box sestavy › **+ Společný díl ▾**. Délka a poloha se
  počítají z kusů: rozšíříš skříňku a deska se prodlouží. Vybraný díl (Tab) má řadu, **Od kusu / Do kusu**,
  odsazení začátku a konce a rozměry (tloušťka, přesah, výška, pěna, zaoblení); díl delší než 2800 mm
  dostane varování. Označení dílu je **A05.S1**. Druh soklu všech kusů najednou, roh dvou linek na pokos
  a přerušení u myčky: [Sokl na nožkách](napoveda:sokl-na-nozkach).
- **Přidat a odebrat kus** – kus vyber **Tabem** a klikni **Vyjmout ze sestavy** (jde to i v editoru sestavy; společný
  díl se tam smaže). **+ Přidat kus** a klik na volné atypy je přidá (Esc ukončí). Vybraný atyp mimo
  sestavu má **Přidat do sestavy ▾** (nejbližší sestava první). Dvojklik na kus sestavy otevře jeho editor.
- **Editor nábytku** (ukázka `?ukazka=editor-sestavy`) – info box
  sestavy › **Upravit v editoru** (nebo dvojklik na sestavu) otevře záložku se všemi dílci kusů i společných dílů: **čelo**, **řez**
  vybraným kusem, **půdorys** a **3D** (malé náhledy vpravo prohodíš klikem; ve 3D režim zobrazení a **otevřít
  dvířka**). Klik na kus nebo díl (i ve 3D) ho vybere v panelu, **dvojklik** otevře editor kusu (zpět do sestavy vrátí tlačítko *← N. sestava* nebo Esc). V půdorysu vybraného dílu **táhni
  úchop konce** (nebo na něj klikni, pusť a veď myší): přichytí se k hranám kusů, číslo + Enter zadá
  odsazení, Esc zruší; celý tah je jeden krok Zpět (Ctrl+Z). Sokl má úchop i na čele – **zapuštění** pod
  skříňky (přichytí se k líci korpusu a čel); **délku vratky** zadáš v panelu. Vybraný díl ukáže
  **dočasné kóty** – klik na číslo, nová hodnota a Enter díl přesně posune. Kolečko přibližuje, prostřední
  tlačítko posouvá. **Kóta** v paletě: v půdorysu nebo čele klikni na hranu, na druhou hranu a třetím
  klikem usaď kótu; bod se přichytí k rohu skříňky, konci dílu nebo hraně (čtvereček s popiskem, Alt
  přichycení vypne) a kóta s číslem jde za myší; kóta jde s dílem. Klik na její číslo ji vybere (Delete smaže), druhý klik číslo otevře –
  nová hodnota a Enter posune konec společného dílu, ke kterému kóta vede (vybraný díl má přednost). Stejné úchopy má vybraný díl i v hlavním půdorysu. AI: `app_editor` › `open: assembly`.
- **Výpis nábytku** – sestava je nadpis, pod ní její kusy a společné díly. Stejné sestavy jsou sečtené, počet je u názvu: „Kuchyňská linka (2×)“.
- **Výkres sestavy** – oddíl *Výkres kusu* v info boxu: pohledy jen na sestavu, i jen na její část ([podrobně](napoveda:vykres-kusu)).
- AI: `assembly.create`, `assembly.setName`, `assembly.addMember`, `assembly.removeMember`,
  `assembly.addSharedPart`, `assembly.updateSharedPart`, `assembly.removeSharedPart`, `assembly.dissolve`; dotaz `assembly.list`.
- **Pracovní deska v editoru**: v editoru nábytku vyber skříňky
  (Ctrl / Shift + klik přidá nebo ubere, tah myší oknem – zleva celé kusy, zprava i protnuté; Ctrl+A vše, Esc
  zruší; **Delete** vybrané skříňky, díl nebo desku smaže) a dej skupinu **Pracovní deska** › dlaždice **Pracovní deska** – bez výběru vznikne nad spodní řadou. Vynecháš-li skříňku uprostřed řady,
  deska nevznikne a hláška řekne, kterou doplnit. Klik na
  desku ukáže menu desky a Smazat desku, značky spojů v půdorysu nabídnou druh spoje. V projektu deska ukáže
  souhrn a **Upravit v editoru**.
- **Seskupit nábytek**: vyber jen volné skříňky a Ctrl+G (tlačítko **Seskupit (N. sestava)**) – vznikne
  rovnou nábytková sestava (okno ukáže její označení). Info box sestavy má nahoře **Upravit v editoru** a
  seznam **Členové sestavy**; klik na řádek vybere kus, „‹ Nábytková sestava“ nebo Esc vrátí sestavu. Starou
  skupinu ze samého nábytku převede tlačítko **Převést na nábytkovou sestavu**. AI: `group.toAssembly`,
  dotaz `selection.wholeKind`. Je-li ve výběru i něco jiného než volný nábytek, tlačítko se jmenuje **Seskupit do
  skupiny**: prvky se jen vybírají a posouvají spolu. Rozdíl říká věta pod tlačítkem.
- **Nábytková sestava ve skupině** (ukázka `?ukazka=sestava-ve-skupine`) – je-li ve výběru aspoň jedna
  nábytková sestava (dvě sestavy, sestava + volné skříně, sestava + stěna), Ctrl+G vytvoří **skupinu**:
  sestavy do ní jdou celé, volné skříně jako prvky (okno to řekne, tlačítko ukáže důvod v bublině). Klik
  vybere skupinu, **Tab** sestavu, další Tab jeden kus; Esc vrací výběr o patro výš. V seznamu **Prvky
  skupiny** je sestava jeden řádek – klik ji vybere, dvojklik otevře editor nábytku. Propojená kopie skupiny
  má vlastní sestavu s vlastním označením; změna kusu v jedné kopii se přenese do ostatních. Skupina do
  sestavy nejde.
- **Sloučit sestavy a přidat skříň** – jen v editoru nábytku, skupina **Kusy**: **Připojit sestavu** (sestavy na
  stejném podlaží a ve stejné skupině, nejbližší první) – zůstane označení otevřené sestavy, kusy se
  přečíslují a společné díly druhé sestavy přejdou s ní; **Skříň z půdorysu** přidá volnou skříň.
  AI: `assembly.create` s víc sestavami, `assembly.addMember`; dotaz `assembly.list` vrátí kandidáty
  (`joinAssemblyIds`, `joinCabinetIds`).
- **Pracovní deska patří sestavě** – desku zakládáš jen v editoru nábytku; v projektu vybrané volné skříňky
  místo tlačítka ukážou cestu Seskupit › Upravit v editoru › Pracovní deska. Desku přes skříně dvou sestav
  (nebo sestavy a volné skříně) program odmítne – nejdřív je slouč v editoru.
- **Čalounění patří nábytku stejně**: panel, sedák a opěrák mezi skříněmi zakládáš
  v editoru sestavy, skupina **Čalounění**. Sestava je posouvá, kopíruje, maže i ukládá s sebou. Víc:
  [Čalounění](napoveda:calouneni).

## Související

[Nábytek na míru (skříň)](napoveda:nabytek) · [Čalounění a vzory sedáku](napoveda:calouneni) · [Stůl na míru](napoveda:stoly)
