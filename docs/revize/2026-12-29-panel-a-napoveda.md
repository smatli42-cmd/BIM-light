# Kontrola panelu vlastností a nápovědy proti skutečnému chování (2026-12-29)

Samostatná kontrola bez nových funkcí. Panel: program sám prošel všechna pole, seznamy a tlačítka info boxu u prvků ze
všech ukázek (22 druhů výběru, 201 textových a číselných polí, přes 26 tisíc zápisů) a zvlášť výběr dvou různých kusů
téhož druhu (7 tisíc zápisů). Nápověda: všech 81 stránek přečteno celých a porovnáno s kódem.

## Opraveno v programu

| Co bylo špatně | Jak je to teď |
| --- | --- |
| Počet výšek schodiště „777“ (překlep) u ramene po oblouku zamrazil program na minuty | Nejvýš 100 výšek v rameni, 200 v celém schodišti a výška 30 m; víc se odmítne |
| 137 číselných polí zahodilo „abc“, „10+5“ nebo prázdno bez slova | Pole vrátí původní hodnotu a řekne proč |
| 99 999 999 mm se zapsalo do 53 polí | Číslo nad 10 milionů (10 km) se odmítne jako překlep |
| Předstěna šla nastavit na výšku 0 i −5 mm; typ vpusti na prázdný název; typ vpusti jako číslo | Meze ve schématu byly napsané slovem, které kontrola nezná. Opraveno a hlídá to test nad všemi příkazy |
| Hlášky „params.width: víc než 0“ | „Šířka: musí být víc než 0“ (AI dostává dál původní text) |
| Tloušťka lichoběžníkové stěny, počátek spárořezu, poloha zásuvky, překrytí odskoku a výška střešního okna ukazovaly 124 místo zapsaných 123,5; dílec skříně 965,4862258953169 | Pole ukáže zapsanou hodnotu, spočítanou nejvýš na setiny |
| DN vpusti, tloušťka stěny a krok posunu: 0 a záporné číslo se tiše zahodily; dolištování a odskok se tiše změnily na 0 | Odmítne se s důvodem |
| Předmět ve skříni měl pole Natočení, Výška a Zrcadlově, která nic nedělala; na desce a na stěně je program odmítal technickou hláškou | Pole bez účinku se neukáže a panel řekne, čím je poloha daná |
| Přímé schodiště nabízelo „V zalomení“ bez účinku | Volba je jen u zalomeného |
| U víc vybraných schodišť nebylo poznat, že dělení, stupně a sloupky patří jen prvnímu | Panel to řekne |
| Nápověda slibuje, že klik na nález kolize schodiště vybere stěnu nebo dveře; nešlo to | Jde to |
| Volba okna „nad rovinou (čárkovaně)“ – kreslí se dvojčerchovaně | Popisek opraven |
| Hledání v nápovědě posílalo na Ctrl+K pro příkazy (Ctrl+K je Změnit velikost); hlášky a popisy ukázek na neexistující „Upravit obrys“, „Informace o projektu“ a „Co je ve stylu vidět“ | Texty odkazují na skutečné názvy |

## Opraveno v nápovědě

Nepřesné věty na 36 stránkách: názvy tlačítek a sekcí, cesty, meze (středový úhel 720°, posuvné dveře před korpusem nejvýš
2 koleje), co dělá Esc u přípojky, kde je překlad okna, knihovna skříní a *Moje atypy*, výběr materiálu, podbití a přesah
střechy, editor šablon (panel je vlevo), tabulka významů čar (chyběly tři), filtr výběru, nástroje ve 3D. Zastaralá
tvrzení („vkládání symbolů přijde později“, „volnou desku jen přes AI“) jsou pryč.

## Prošlo bez nálezu

- Jeden krok Zpět vrátí každou změnu pole. Jediná výjimka je *Upravit v Editoru 2D* u značky typu: otevře jiné okno
  s vlastním Zpět, záměrně.
- Opuštění nedotčeného pole nic nezmění, ani u výběru různých kusů; změna jednoho pole nesáhla na jiná.
- Desetinná čárka, tečka, mezery a dlouhé minus se čtou stejně.
- Žádný pád panelu. Odkazy na stránky a ukázky v nápovědě platí (hlídá test).

## K rozhodnutí

1. **Víc kusů s různou hodnotou:** desky (horní hrana), schodiště (šířka) a zábradlí (prodloužení) ukážou hodnotu
   prvního kusu, ne „různé“. Enter v takovém poli ji zapíše všem. Doporučuji všude „různé“ jako u nábytku a stěn.
2. **Okótovat otvory** umí jen AI. Doporučuji tlačítko vedle *Okótovat celou stěnu*.
3. **Vestavná nika spotřebiče** je v panelu jen ke čtení, mění ji AI. Doporučuji pole v *Údaje spotřebiče*.
4. **Poloha výstupní čáry** v *Dělení stupňů* chybí v panelu, mění ji AI.
5. **Štětec ve výkresu obkladu:** nástroj Plocha typ štětce zapomene a dá typ zóny, i když kód s typem štětce počítá.
   Nápověda teď popisuje dnešní chování. Doporučuji typ štětce pamatovat.
6. **Dvě tlačítka „Uložit do knihovny…“** v editoru skříně: v hlavě do *Moje atypy*, v *Další ▾* typ skříně v projektu.
   Doporučuji druhé přejmenovat na *Uložit jako typ skříně*.
7. **Výrazy v polích** („10+5“) program nepočítá, jen odmítne. Revit i Archicad je počítají.

## Neověřeno

- Panely nástrojů před vložením prvku, Editor typů a editory nábytku a šablon: společná pole mají stejnou opravu, ale
  automaticky prošel jen info box vybraných prvků.
- Nápověda je porovnaná čtením kódu, ne klikáním. Bez ověření zůstal popis jazyka šablon, odpovědi služeb ČÚZK, hodnoty
  z norem a obsah souboru IFC.
