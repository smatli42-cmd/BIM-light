---
id: informace-o-projektu
nazev: Informace o projektu
oddil: Začínáme
poradi: 23
---
**Informace o projektu** jsou údaje celé zakázky na jednom místě: název, číslo zakázky, stupeň dokumentace,
stavba, investor, kancelář, projektanti, vlastník dokumentu. Odtud je bude brát razítko výkresu, takže je
vyplníš jednou a na všech listech budou stejné. Vzor je panel *Informace o projektu* v Arditu a *Project
Info* v Archicadu ([ukázka](ukazka:informace-o-projektu)).

## Jak na to

- V pravé liště klikni na **Údaje** (domeček), nebo otevři **Nastavení ▾ › O projektu…** Pole jsou po **skupinách**
  (Projekt, Stavba, Investor a objednatel, Zpracovatel, Projektanti, Vlastník dokumentu, Prezentace);
  skupinu sbalíš klikem na nadpis, **(i)** u pole řekne, co do něj patří.
- Hodnota se zapíše, když pole opustíš (Tab nebo klik jinam). Každé pole je jeden krok **Zpět**.
- **Stupeň dokumentace** vybereš ze seznamu (studie, DUR, DSP, DPZ, DPS, DSPS); **vlastní…** dovolí napsat
  jiný. **Datum** má kalendář. Adresy, parcelní čísla a údaje projektanta mají víc řádků.
- **Logo** kanceláře (skupina Zpracovatel) je obrázek PNG, JPEG nebo SVG do 300 kB; ukáže se v razítku. *Odebrat*
  ho smaže.
- **+ Přidat pole** na konci skupiny přidá vlastní pole: přepiš jeho název, šipkami ho posuneš mezi vlastními
  poli skupiny, **✕** ho smaže. Pole má trvalý klíč, takže přejmenování nic nerozbije.

## Kancelářský standard

- **Uložit jako standard…** stáhne soubor `.biminfo.json` se skupinami **Zpracovatel**, **Projektanti**
  a **Vlastník dokumentu** (i s vlastními poli těchto skupin). Údaje stavby a investora v něm nejsou.
- **Načíst ze standardu…** tyto tři skupiny v projektu nahradí; ostatní údaje zůstanou. Vrátíš jedním Zpět.
- Totéž jde ze šablony: [Převzít nastavení](napoveda:prevzit-nastaveni) › Pera, čáry a obecná nastavení ›
  *Informace o projektu – kancelář a projektanti*.

## Co jde do IFC

**Soubor › Exportovat IFC** zapíše **adresu stavby** (*Adresa a č. p.*) k budově a **stavebníka** (*Investor /
stavebník*) jako vlastnost projektu. Je-li něco z toho vyplněné, program před exportem údaje ukáže a zeptá se; *Zrušit*
nic nestáhne. Nechceš-li je v souboru, pole před exportem smaž a potom dej **Zpět**. Prázdná pole a ostatní údaje
(adresa investora, kancelář, projektanti) se do IFC nezapisují.

## Pro AI

Klíče polí a hodnoty vrací dotaz `project.info` (část *info*); zapisuje `project.setInfo` (jedno i víc polí
najednou), vlastní pole `project.addInfoField`, `project.updateInfoField`, `project.moveInfoField`,
`project.deleteInfoField`; standard `project.infoStandard` a `project.applyInfoStandard`.
