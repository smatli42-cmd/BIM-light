---
id: nastaveni-kot
nazev: Nastavení kót
oddil: Anotace a pohledy
poradi: 11
skupiny: []
---
**Nastavení kót** určuje, jak kóty vypadají: zakončení, pera čar, velikost a tučnost čísla, odkazové
čáry a jednotky. Je to obdoba *typu kóty* v Revitu nebo nastavení kót v Archicadu. Nastavení patří
**sady** pohledu, takže platí pro všechny pohledy a řezy se stejnou sadou. Výchozí hodnoty odpovídají
ČSN 01 3420.

Okno je zkratka: tytéž hodnoty jsou v [Nastavení zobrazení](napoveda:nastaveni-zobrazeni) ve skupině **Kóty** jako
položky *Kótovací čára*, *Odkazové čáry kóty*, *Zakončení kóty* a *Číslo kóty*. Tam jdou nastavit i jen pro jeden pohled, každé
části vlastní barva a u hodnoty vidíš, odkud je.

## Jak na to

- Nejrychleji od kóty: vyber kótu a v info boxu klikni na **Kótovací styl…**, nebo na kótě klikni pravým
  tlačítkem › **Kótovací styl…** (jako *Upravit typ* v Revitu). U kóty v pohledu nebo řezu se otevře sada
  toho pohledu (třeba **Nábytek**), u kóty v půdorysu sada půdorysu. Platí i pro kóty k dílcům skříně.
- Ostatní úpravy vybrané kóty jsou v info boxu hned nad tím: *Přepnout stranu kóty*, *Číslo kóty doprostřed*,
  *Vrátit skutečnou hodnotu*, *Rozdělit rovnoměrně* a *Vyjmout ze skupiny zarovnání*. Vidíš jen ty, které na
  kótu jdou. Celou stěnu okótuješ v info boxu stěny, sekce **Kóty** (*Okótovat celou stěnu*, i *se všemi stěnami*;
  u obloukové stěny také *Kóta poloměru*, *Kóta tětivy* a *Vyrovnat stěnu*).
- Jinak **Nastavení ▾ › Kóty…** v horní liště nebo **Nastavení kót…** v nabídce vedle výběru kombinace v panelu **Vrstvy** – upravují sadu
  aktivního pohledu půdorysu.
- Každá změna se hned projeví na výkrese a **Ctrl+Z** ji vrátí. Číslo potvrdíš klávesou Enter nebo
  přechodem do dalšího pole.
- Má-li pohled kóty upravené jen pro sebe (sloupec *Tento pohled*), okno mění tuto místní úpravu a řekne to.
- Tlačítko **Výchozí (ČSN)** vrátí hodnoty podle normy, v sadě i v místní úpravě pohledu. **Uložit jako sadu…** založí novou sadu s tímto
  nastavením a použije ji v pohledu, ze kterého se okno otevřelo; původní sada se nezmění.

## Položky a výchozí hodnoty

Velikosti jsou v mm **na papíře** a nemění se s měřítkem. Měřítko mění jen tloušťky čar.

| Položka | Výchozí | Poznámka |
| --- | --- | --- |
| Zakončení | šikmá čárka 45° | také tečka, plná šipka, otevřená šipka (ISO 129-1) |
| Velikost zakončení | 2 mm | délka čárky nebo šipky; tečka má průměr polovinu |
| Pero zakončení | podle grafiky sady | vlastní pero zvýrazní čárku (Revit *Tick Mark Line Weight*) |
| Pero kótovací čáry | podle grafiky sady | pravidla a přepisy grafiky dál platí |
| Pero odkazových čar | podle grafiky sady | |
| Výška čísla | 2,5 mm | výška číslic (ISO 3098); běžně 2,5 nebo 3,5 |
| Tučné číslo | ne | |
| Mezera čísla nad čarou | 1 mm | |
| Mezera odkazové čáry od prvku | 1 mm | |
| Přesah odkazové čáry za kótovací | 1,5 mm | |
| Přesah kótovací čáry za odkazovou | 0 mm | ČSN kreslí bez přesahu; s šipkami se nepoužívá |
| Pevná délka odkazové čáry | vypnuto | všechny odkazové čáry stejně dlouhé od kótovací čáry |
| Jednotky | mm | také cm a m, bez značky jednotky |
| Desetinná místa | 1 | celé číslo se píše bez desetin; 0 = celé milimetry, hodí se u kót na šikmině (3 029,9 → 3 030) |
| Koncové nuly | ne | zapnuto: „2,20“ místo „2,2“ |
| Mezera mezi tisíci | ano | „12 450“ |
| Písmo čísla | jako písmo výkresu | jméno písma, např. Arial (Revit *Text Font*) |
| Písmo textů výkresu (sady) | ISOCPEUR | všechny texty výkresu – kóty, popisky, razítka |

## Písmo

Písmo se vybírá jménem písma nainstalovaného v počítači. Klikni do pole **Písmo textů výkresu** nebo
**Písmo čísla**. Seznam ukazuje náhled každého písma. Tlačítko **Písma z Windows…** načte všechna písma
z Windows; Chrome a Edge se nejdřív zeptají na povolení. Když prohlížeč seznam nedá, vyber z běžných písem,
nebo napiš jméno a stiskni Enter.

Ukládá se jen jméno písma, ne soubor. Když písmo v počítači chybí (projekt otevřený jinde), program použije
ISOCPEUR, bez něj přiložený osifont. Výška čísla platí pro výšku číslic v každém písmu, takže číslo zůstane
stejně vysoké i stejně daleko nad čarou.

Kóty v **řezu** se řídí stylem řezu. Výškové kóty (trojúhelník) mají vlastní skupinu v okně Nastavení
zobrazení – viz [Výškové kóty](napoveda:vyskove-koty).

## Pro AI

Dotaz `display.items` (sada nebo pohled) vrátí položky `dimension.line`, `dimension.extension`, `dimension.marker`,
`dimension.text` a písmo výkresu `text.drawing` s volbami, českými názvy a důvodem; bez parametrů celý katalog a běžná
písma. Zápis je `display.setItems`, návrat `display.resetItems` se skupinou `Kóty`, nová sada s nastavením
`style.create` s `items`.

**Typický postup:** otevři Nastavení kót → zakončení *Plná šipka*, výška čísla 3,5 → Uložit jako sadu… →
přepni pohledy, které mají šipky mít. Vyzkoušej na [ukázce nastavení kót](ukazka:nastaveni-kot) a [ukázce písma](ukazka:pismo-kot); souvisí
[Kóty oken a dveří](napoveda:koty-oken).
