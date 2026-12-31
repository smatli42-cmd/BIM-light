---
id: prevzit-nastaveni
nazev: Převzít nastavení
oddil: Začínáme
poradi: 25
---
**Převzít nastavení** přenese do otevřeného projektu vybrané části nastavení z [šablony](napoveda:sablony-projektu)
nebo z jiného projektu: styly, vrstvy a jejich kombinace, pravidla, pera a významy čar, šrafy, materiály,
skladby, typy stěn, desek, oken…, profily, styly čel, značky 2D, razítka, loga, Moje atypy, předlohy podhledů, uložené pohledy a složky. Prvky modelu se nepřenášejí ani nemění. Vzor je
*Transfer Project Standards* v Revitu a *Správce atributů* v Archicadu.

Opačným směrem jde **Uložit do šablony**: vybrané položky projektu se zapíšou do uložené šablony jako její
další verze. Oba směry jsou jeden dialog a jedno pravidlo slučování.

## Jak na to

- **Soubor › Převzít nastavení…** – nahoře vyber **zdroj**: šablonu, jiný projekt uložený v tomto prohlížeči,
  nebo **Ze souboru…** (`.bim` projekt nebo `.bimtpl` šablona).
- Seznam je po **částech** (Styly, Typy stěn, Materiály…). Část zaškrtni celou, nebo ji rozbal šipkou a vyber
  jednotlivé položky. U každé položky je **stav** proti tvému projektu (*nové*, *liší se*, *stejné*) a co se
  stane (*přidá se*, *přepíše se*, *zůstane*).
- **Závislosti jdou samy** – styl si vezme svou kombinaci vrstev, pravidla a šrafy, typ své materiály, značka
  2D a razítko svou kresbu, styl čela profil a materiál.
  V seznamu jsou zaškrtnuté šedě se slovem *závislost*.
- **Při stejném názvu** s jiným obsahem máš tři režimy, u každé části zvlášť (nebo jeden pro všechno dole):
  **přepsat** (položka projektu dostane obsah zdroje a zůstane na svém místě – pohledy a prvky ji dál
  používají), **jen nové** (co už projekt má, zůstane) a **ponechat obě** (zdroj se přidá jako „Název (2)“).
  Zobrazení a pohledy se ve výchozím stavu přepisují, knihovny a typy jsou *jen nové*.
- Tlačítka **Vše, co se liší**, **Jen nové** a **Nic** vyberou položky podle stavu; **Skrýt stejné** zkrátí
  seznam. Dole je shrnutí: kolik položek přibude a kolik se přepíše.
- **Převzít** je jeden příkaz – celé převzetí vrátíš jedním **Zpět**.

## ⚠ Přepsaný typ mění prvky

Model se převzetím nemění – s jedinou výjimkou: když necháš **přepsat typ** (stěny, desky, okna…), změní se
všechny prvky, které ho používají. Dialog to u položky vždy vyznačí „⚠ změní 14 prvků“ a ve shrnutí sečte;
u stylu podobně „⚠ změní 7 pohledů“. Proto jsou typy ve výchozím stavu *jen nové*.

## Značky 2D, razítka a loga

[Značka 2D](napoveda:editor-2d), vlastní razítko i kreslený profil přijdou **i s kresbou**; liší-li se jen
kresba, má položka stav *liší se*. *Přepsat* vymění kresbu a vložené značky a výkresy ji hned ukážou (u razítka
dialog napíše, kolika výkresů se změna týká). Různá nahraná loga se často jmenují stejně, proto je u nich
výchozí *ponechat obě*; společný režim dole se jich netýká, změníš ho jen přímo u části.

## Složky a informace o projektu

- **Složky pohledů a výkresů** se přenesou jako struktura bez obsahu: název a pořadí, u výkresů i číslování.
- Z [Informací o projektu](napoveda:informace-o-projektu) jde jen zpracovatel, projektanti, vlastník dokumentu
  a **názvy** vlastních polí. Investora, stavbu ani jiné údaje klienta převzetí nepřenese a v projektu nezmění.
- Nepřenáší se, co patří stavbě: prvky, podlaží, varianty, typy skupin (nesou prvky, přenes je
  Ctrl+C / Ctrl+V), sestavy nábytku, výkresy a terén.

## Uložené pohledy

Pohled patří podlaží; při převzetí se páruje s podlažím **podle názvu** (1.NP ke 1.NP). Pohled k podlaží,
které projekt nemá, se přeskočí a dialog to pod částí napíše. Podlaží se nepřenášejí.

## Uložit do šablony

**Soubor › Uložit do šablony…** je stejný dialog obráceně: zdroj je otevřený projekt, cíl uložená šablona
(vestavěné šablony přepsat nejdou). Vyber, co do šablony patří – třeba jen jeden upravený styl – a potvrď.
Šablona se uloží jako **další verze** a projekt si zapíše, že její stav zná. Na rozdíl od *Uložit jako
šablonu… › přepsat* se zbytek šablony nemění.

## Šablona má změny

Projekt si pamatuje, ze které šablony a verze vznikl (nebo ze které naposledy převzal), a u každé položky i
její tehdejší obsah. Když je šablona novější, nabídka Soubor to u *Převzít nastavení…* napíše („šablona má
změny od verze 3“) a dialog **předvybere jen položky, které se změnily v šabloně**. Co jsi mezitím změnil
v projektu, má stav *změna v projektu* a zůstává; položka změněná na obou stranách je označená *změněno na
obou stranách* a ve výchozím stavu se nepřebírá. U předvybraných typů a knihoven je rovnou nastavené *přepsat*
a okno píše, kolika prvků se to dotkne; bez potvrzení se nic nestane. Samo se nikdy nic neaktualizuje.

## Co je dobré vědět

- Položky se poznají **podle názvu** (pohledy v rámci podlaží, vrstvy v rámci druhu). Mezi projektem a jeho
  vlastní šablonou i podle označení – přejmenování v šabloně se proto přenese jako přepsání, ne jako nová položka.
- Shodný obsah se nepřepisuje ani nezdvojuje. Když není co převzít, tlačítko Převzít je šedé.
- Pera, významy čar a ostatní společné tabulky (část *Pera, čáry a obecná nastavení*) se přepisují vždy
  celé; režim při stejném názvu pro ně neplatí.
- AI umí totéž přes most: `project_applyStandards` (nanečisto `dryRun` vrátí přesný náhled),
  `project_templateStatus` a `template_update` – viz [Most k AI](napoveda:most-k-ai).

## Typický postup – nový standard do rozpracovaného projektu

1. Otevři ukázku [převzít nastavení](ukazka:prevzit): styl Projekt má dvojnásobnou šrafu, typ „Zdivo 300“
   jinou značku než šablona.
2. *Soubor › Převzít nastavení…*, zdroj „Ukázková – rodinný dům“. Zaškrtni **Styly** – Projekt se přepíše,
   „Pro statika“ (šablona ho nemá) zůstane.
3. Zaškrtni **Typy stěn**: „Zdivo 300“ ve výchozím režimu zůstane. Přepni u části režim na *přepsat* – řádek
   ohlásí ⚠ změní 4 prvky.
4. **Převzít**. Jedno *Zpět* vrátí všechno.
