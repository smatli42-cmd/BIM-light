---
id: nastaveni-kot
nazev: Nastavení kót
oddil: Anotace a pohledy
poradi: 11
skupiny: []
---
**Nastavení kót** určuje, jak kóty vypadají: zakončení, pera čar, velikost a tučnost čísla, odkazové
čáry a jednotky. Je to obdoba *typu kóty* v Revitu nebo nastavení kót v Archicadu. Nastavení patří
**stylu** pohledu, takže platí pro všechny pohledy a řezy se stejným stylem. Výchozí hodnoty odpovídají
ČSN 01 3420.

## Jak na to

- Nejrychleji od kóty: vyber kótu a v info boxu klikni na **Kótovací styl…**, nebo na kótě klikni pravým
  tlačítkem › **Kótovací styl…** (jako *Upravit typ* v Revitu). U kóty v pohledu nebo řezu se otevře styl
  toho pohledu (třeba **Nábytek**), u kóty v půdorysu styl půdorysu. Platí i pro kóty k dílcům skříně.
- Jinak **Nastavení ▸ Nastavení kót…** nebo tlačítko **Nastavení kót…** v panelu **Vrstvy** – upravují styl
  aktivního pohledu půdorysu.
- Každá změna se hned projeví na výkrese a **Ctrl+Z** ji vrátí. Číslo potvrdíš klávesou Enter nebo
  přechodem do dalšího pole.
- Tlačítko **Výchozí (ČSN)** vrátí hodnoty podle normy. **Uložit jako styl…** založí nový styl s tímto
  nastavením a použije ho v pohledu, ze kterého se okno otevřelo; původní styl se nezmění.

## Položky a výchozí hodnoty

Velikosti jsou v mm **na papíře** a nemění se s měřítkem. Měřítko mění jen tloušťky čar.

| Položka | Výchozí | Poznámka |
| --- | --- | --- |
| Zakončení | šikmá čárka 45° | také tečka, plná šipka, otevřená šipka (ISO 129-1) |
| Velikost zakončení | 2 mm | délka čárky nebo šipky; tečka má průměr polovinu |
| Pero zakončení | jako kótovací čára | vlastní pero zvýrazní čárku (Revit *Tick Mark Line Weight*) |
| Pero kótovací čáry | podle grafiky stylu | pravidla a přepisy grafiky dál platí |
| Pero odkazových čar | jako kótovací čára | |
| Výška čísla | 2,5 mm | výška číslic (ISO 3098); běžně 2,5 nebo 3,5 |
| Tučné číslo | ne | |
| Mezera čísla nad čarou | 1 mm | |
| Mezera odkazové čáry od prvku | 1 mm | |
| Přesah odkazové čáry za kótovací | 1,5 mm | |
| Přesah kótovací čáry za odkazovou | 0 mm | ČSN kreslí bez přesahu; s šipkami se nepoužívá |
| Pevná délka odkazové čáry | vypnuto | všechny odkazové čáry stejně dlouhé od kótovací čáry |
| Jednotky | mm | také cm a m, bez značky jednotky |
| Desetinná místa | 1 | celé číslo se píše bez desetin |
| Koncové nuly | ne | zapnuto: „2,20“ místo „2,2“ |
| Mezera mezi tisíci | ano | „12 450“ |
| Písmo čísla | jako písmo výkresu | jméno písma, např. Arial (Revit *Text Font*) |
| Písmo textů výkresu (stylu) | ISOCPEUR | všechny texty výkresu – kóty, popisky, razítka |

## Písmo

Písmo se vybírá jménem písma nainstalovaného v počítači. Klikni do pole **Písmo textů výkresu** nebo
**Písmo čísla**. Seznam ukazuje náhled každého písma. Tlačítko **Písma z Windows…** načte všechna písma
z Windows; Chrome a Edge se nejdřív zeptají na povolení. Když prohlížeč seznam nedá, vyber z běžných písem,
nebo napiš jméno a stiskni Enter.

Ukládá se jen jméno písma, ne soubor. Když písmo v počítači chybí (projekt otevřený jinde), program použije
ISOCPEUR, bez něj přiložený osifont. Výška čísla platí pro výšku číslic v každém písmu, takže číslo zůstane
stejně vysoké i stejně daleko nad čarou.

Kóty v **řezu** se řídí stylem řezu. Výškové kóty (trojúhelník) mají vlastní velikosti a toto nastavení
nepoužívají.

## Pro AI

Dotaz `style.dimensionSettings` vrátí hodnoty, výchozí hodnoty, české názvy, písmo výkresu a běžná písma.
Písmo výkresu stylu nastaví `style.setDrawingFont`, písmo čísla `style.setDimensionSettings` s `fontFamily`. Příkaz
`style.setDimensionSettings` nastaví více položek najednou; `reset` vrátí výchozí. Nový styl s nastavením:
`style.create` s `dimension`.

**Typický postup:** otevři Nastavení kót → zakončení *Plná šipka*, výška čísla 3,5 → Uložit jako styl… →
přepni pohledy, které mají šipky mít. Vyzkoušej na [ukázce nastavení kót](ukazka:nastaveni-kot) a [ukázce písma](ukazka:pismo-kot); souvisí
[Kóty oken a dveří](napoveda:koty-oken).
