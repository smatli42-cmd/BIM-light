# Revize: situace, terén a most k AI (30. 12. 2026)

**Výsledek: vydání nic nebrání.** Souřadnice, výšky, odstupy i výměry sedí s vlastním výpočtem. Most k AI při zkoušce
nanečisto nic nemění a zahozená dávka vrátí projekt beze zbytku. Opravené jsou tři drobnosti.

## K rozhodnutí (jedna otázka)

**Mají se stíny ve 3D řídit skutečným severem?** Síť S-JTSK je proti zeměpisnému severu pootočená: v Praze o 7,8°,
v Aši o 9,5°, v Ostravě o 4,9°. Program to dnes zanedbává (zapsané rozhodnutí *Terén* 6). U projektu s polohou jsou
proto stíny podle data a času asi o půl hodiny jinde.
**Doporučuji ano:** opravit jen slunce podle data a času. Situace, severka a IFC zůstanou na síti S-JTSK, jak je u nás
zvykem. Do rozhodnutí se nic nemění.

## Co se opravilo

| Co se dělo | Dnes |
| --- | --- |
| průběh terénu v řezu na posledním bodě čáry někdy hlásil „mimo terén“ | vrátí výšku |
| AI mohla poslat prázdné označení typu nebo kategorie; prvek pak ukazoval na nic a kontrola hlásila chybu | odmítne se: „nesmí být prázdné“ |
| poškozená definice šablony nábytku skončila u AI anglickým pádem nástroje | česká věta, že se model nezměnil, a důvod |

---

# Příloha

## Přenos v prohlížeči (dodatek ke zprávě o přenosu)

- **Ctrl+C a Ctrl+V mezi dvěma kartami:** pět dvojic projektů s jinou knihovnou i prázdný cíl. Vložily se stěny, okna,
  místnosti, nábytek, linka, kóty i zábradlí, kontrola bez chyb, jedno Ctrl+Z vrátilo původní stav.
- **Cizí soubor místo výběru `.bimmod` nebo DXF** (obrázek, prázdný, PDF, dopis): česká hláška a projekt beze změny.
  Přenos přes platný `.bimmod` a výběr zaměření hlídají testy v prohlížeči. PDF jako podklad program neumí, čte ho jen AI.
- DXF ve Windows kódování s názvem *Kresba č. 1* v souřadnicích S-JTSK se vložil správně.
- **Ctrl+A nevybere podhled přes celou místnost**, protože v půdorysu nemá čáru. Při kopii celého podlaží proto chybí.
  Je to zapsané chování. **Návrh na později:** brát podhled do kopie spolu s jeho místností.

## Terén a situace

Náhodná poloha v ČR, natočení −180 až 360°, šikmý svah do 21 %, tři domy, 220 poloh:

| Co | Největší odchylka |
| --- | --- |
| výška terénu v bodě a průběh mezi dvěma body | 5 mm (výšky jsou uložené na cm) |
| průběh terénu v řezu, i zalomeném a z obou stran (3 710 bodů) | 5 mm |
| vrstevnice | 0,1 m do strany, z téhož zaokrouhlení |
| odstupy od hranic (698 kót) | pod 6 mm, nejkratší odstup nikdy nechybí |
| přesah stavby přes hranici | vždy správně |
| odstupy v situaci otočené podle domu | stejné jako se severem nahoře |
| terén v IFC přepočtený zpět do S-JTSK a Bpv | 5 mm |
| výměra parcely v IFC | pod 0,001 m² |
| převod S-JTSK na zeměpisné souřadnice proti příkladu z registru EPSG | asi 2 mm |

Odstup se měří od domu; opěrná zídka terasy nebo plot, které místnost neuzavírají, se nepočítají (zapsané chování).
**Výkopy a násypy program nemá**, etapa T3 je odložená.

**Neprověřeno výpočtem:** čára terénu v pohledu na fasádu (hlídají ji jen dosavadní testy) a vzhled výkresu situace.

## Most k AI

- **339 zápisových příkazů** s parametry z ukázek: nanečisto se model nezměnil a odpověď byla stejná jako u ostrého
  běhu (nové prvky, rozdíl, nálezy, upozornění). Dávka zahozená po dvou zápisech vrátila model beze zbytku.
- **Přes 15 000 poškozených vstupů** (chybějící údaj, špatný druh, neznámé id, záporná a velká čísla): odmítnutý
  příkaz nikdy nezměnil model a důvod řekl česky.
- **Nesmyslně velká míra** (rameno schodiště 1 000 km, ostění 500 m a víc) výpočet zdrží nebo zastaví. Do 50 m je
  v pořádku. Nechal jsem být.
- Příkazy, které žádná ukázka nepoužívá, tahle zkouška nekryje.

Hlídají to testy `ai-session/revize-1230.test.ts` a `terrain/drawing/section.test.ts`.
