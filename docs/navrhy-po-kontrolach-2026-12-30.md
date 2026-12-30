# Návrhy po kontrolách 29. a 30. 12. 2026

Z 21 zprávy zbylo toto. Hotové, opakované a odložené věci tu nejsou. **Stačí odpovědět: „A ano, B ano“** a případně
napsat čísla, se kterými nesouhlasíš. Čtyři náhledy ke schválení a vydání 3 jsou zvlášť.

## A. Doporučuji udělat všechno

Nic z toho nemění hotovou kresbu, kromě bodů označených **●**.

**Tisk a výkresy**

1. Export PDF bez výkresu nabídne tlačítko **Založit výkres s tímto půdorysem**. Dnes jen napíše, kam jít.
2. Výkres půjde zkopírovat a kresba přesunout na jiný výkres i s titulkem a ořezem.
3. Seznam výkresů bude umět sloupce **Datum** a **Změna**.
4. **●** Razítko ukáže v poli Stavba *Název stavby*, když je vyplněný. Dnes vždy píše název projektu.

**Kreslení**

5. Stěna kratší než 50 mm se ozve: „Míry jsou v milimetrech“, s tlačítkem na opravu 4 → 4 000. Nad 10 km se odmítne.
6. Klik oknem, dveřmi nebo otvorem mimo stěnu řekne, že je třeba kliknout na stěnu. Dnes se nestane nic.
7. *Celou stěnu* přibude do nabídky Kóta. Vybraná okna půjde okótovat tlačítkem, dnes to umí jen AI.
8. U volného zábradlí půjde napsat délka jako u stěny.
9. Pole s mírou spočítá `1200+300`. Dnes to odmítne.
10. Nápověda najde stránku i podle slov v jiném pořadí nebo s jinou koncovkou.

**Výkazy a kontrola**

11. Výkaz střech dostane sloupec **Plocha krytiny**, bez krytiny pod vikýřem (široký vikýř: rovina 118,99, krytina
    107,46 m²).
12. Oplechování atiky se objeví ve výkazu klempířských prvků. Dnes v něm chybí.
13. Kontrola ohlásí napojené stěny, které se v rohu rozešly. Mohlo je to potkat ve vydání 2.
14. Do IFC půjdou střešní vpusti, adresa stavby a stavebník. Dnes tam chybí a program to neřekne.

**Model a panely**

15. Místnosti půjde přečíslovat najednou podle polohy.
16. **●** Kleština, která by ve vikýři končila ve vzduchu, se při přepočtu krovu vynechá. Ubude i v kusovníku.
17. Knihovna elektra dostane křížový přepínač č. 7 (ovládání ze tří míst).
18. Drobnosti v panelech: horní hranu desky půjde vrátit na „podle funkce“, vestavnou niku spotřebiče a polohu
    výstupní čáry schodiště půjde zadat ručně, vrstva typu tlustší než 10 m se odmítne.
19. *Vybrat vše* vezme jen prvky otevřeného podlaží. Dnes vezme i schodiště z podlaží pod ním a Delete by ho smazal.
20. Zábradlí balkonu půjde do skupiny. Dnes se *Typické podlaží* s balkony seskupit nedá a zábradlí se dělá v každém patře.

## B. Šest rozhodnutí

Seřazeno podle toho, kolik práce ušetří. Bez rozhodnutí zůstane všechno jako dnes.

### 1. Bourané prvky ve výkazech

- **Dnes:** výkaz sečte stávající, nové i bourané dohromady a nenapíše to. Výpis místností ve zkušební rekonstrukci ukázal
  71,02 m² místo 47,81 m².
- **Návrh:** nový výkaz počítá jen stávající a nové. Bourané si zapneš nebo dáš do vlastního výkazu. Dříve založený
  výkaz čísla nezmění, jen se pod názvem objeví „včetně bouraných“.
- **Když se nerozhodne:** u každé přestavby je třeba filtr nastavit ručně. Kdo zapomene, objedná špatně.

### 2. Otočení a posun celého domu

- **Dnes:** dům se otáčí po podlažích. Značky řezů patří všem podlažím, takže se u dvoupodlažního domu otočí
  dvakrát: místo o 15° o 30° a řez jde stěnami šikmo.
- **Návrh:** příkaz **Celý dům**, který posune nebo otočí všechna podlaží, řezy i kóty jedním krokem. Terén, pozemky a sítě
  zůstanou. *Vybrat vše* na jednom podlaží vícepodlažního domu už značky řezů nevezme.
- **Když se nerozhodne:** značky je třeba z výběru pokaždé vyjmout.

### 3. Stav nových prvků podle pohledu

- **Dnes:** v pohledu *Stávající stav* nakreslíš stěnu, je „nová“ a v pohledu není vidět.
  Program jen napíše proč; stav se přepíná zvlášť.
- **Návrh:** v pohledu *Stávající stav* vzniká stávající prvek, v ostatních nový. Ruční volba má přednost, dokud nepřepneš
  pohled. Nový řez převezme fázi půdorysu, ze kterého vznikl. Revit to dělá podobně.
- **Když se nerozhodne:** zůstanou dvě přepínání. Mění to tvoje rozhodnutí z 26. 11. 2026.

### 4. Ctrl+Z uprostřed kreslení

- **Dnes:** u stěn vrátí poslední úsek. U čar a šraf v půdorysu zahodí celý rozkreslený tvar a k tomu ještě předchozí krok.
  Na výkresu vrátí krok projektu a rozkreslené nechá.
- **Návrh:** všude ubere poslední bod. Příklad: šestý bod vedle, Ctrl+Z, zůstane pět bodů a kreslíš dál. Teprve
  bez rozkresleného tvaru vrací kroky projektu.
- **Když se nerozhodne:** jedna klávesa se dál chová třemi způsoby a může vzít i hotovou práci.

### 5. Změna skladby v šabloně

- **Dnes:** změníš v šabloně izolaci stěny ze 160 na 200 mm. *Převzít nastavení* změnu ukáže, ale stěny v projektu nechá,
  dokud u typů nepřepneš na *přepsat*.
- **Návrh:** u šablony, ze které projekt vznikl, bude přepsání předvolené. Okno předem napíše „změní 14 prvků“. Co sis
  v projektu upravil sám, zůstane.
- **Když se nerozhodne:** nic se nepokazí, jen se na přepnutí dá zapomenout.

### 6. Stíny podle skutečného severu

- **Dnes:** program bere sever sítě S-JTSK. V Praze se od skutečného liší o 7,8°, v Ostravě o 4,9°. Stíny podle data a času
  jsou v Praze asi o půl hodiny jinde.
- **Návrh:** opravit jen slunce. Situace, severka a IFC zůstanou v síti S-JTSK.
- **Když se nerozhodne:** vadí to jen u studie zastínění.

## C. Na později

- **Výkaz ploch po bytech:** údaj Byt u místnosti a mezisoučty; dnes jen po podlažích.
- **Výška podlahy místnosti z desky** a upozornění, že šachta ve stropě zasahuje do pokoje.
- **Legenda bouraných a nových konstrukcí** na výkres; dnes se kreslí ručně.
- **Rohová skříňka** do linky L a upozornění na dvířka zakrytá druhým ramenem.
- **Export do DXF**; dnes program DXF jen načítá.
- **Živý krov a vikýř při kopii** do jiného projektu; dnes se zkopírují jako samostatné trámy a stěny.
- **Otisk v souboru**, který pozná poškození; přidat při nejbližší změně formátu.
- **Terén po stejných trojúhelnících** v řezu i ve vrstevnicích; v prudkém zlomu se dnes liší až o 0,78 m.
- **Elektrické okruhy** a vazba vypínač – svítidlo.
- **Vlastní adresa webu**, až program dostanou další lidé; do té doby je klíč k AI v pořádku.
- **Dlouhé dokumenty projektu** rozdělit a hotové etapy uložit do archivu.

---

## Příloha

### Co navrhuji nechat, jak je

- Šedé čáry se v černobílém PDF tisknou černě (rozhodnuto dřív). Pero LED pásku a čáry úrovní v řezu zůstanou.
- Popiska smazané skříně zůstane, kopie stěny nebere značku skladby, podhled se nevybere přes *Vybrat vše*.
- Místnost ve stavu *stávající* ukazuje i v Novém stavu plochu před přestavbou, stejně jako v Revitu.
- Severka přes dům, pořadí titulního listu a rovnání kreseb po otočení listu: jde to rukou a stane se to jednou za projekt.

### Co už program umí nebo je mezitím opravené

- Sloučit rozdělenou stěnu: *Smazat uzel* na společném konci.
- „Různé“ u více vybraných desek, schodišť a zábradlí; stav nábytku a předmětů; výkaz podle podlaží; dvě podlahy na sobě
  po zrušení příčky; kresba mimo rámeček výkresu.
- Okótovat celou stěnu i s okny: tlačítko u vybrané stěny.

### Odkud body jsou

| Bod | Zpráva (`docs/revize/`) |
| --- | --- |
| A1, A5, A6, A7, A10 | `2026-12-30-uklid-a-prvni-kroky.md` |
| A2, A3, A4 | `2026-12-30-vykresy.md` (9-5, 9-7 a návrhy) |
| A5 (horní mez), A8 | `2026-12-29-kresleni.md`, část 3 |
| A7 (vybraná okna), A9, A18 (nika, výstupní čára) | `2026-12-29-panel-a-napoveda.md` |
| A11 | `2026-12-29-vystupy.md`, `2026-12-29-nemennost.md` |
| A12, A14 (vpusti) | `2026-12-29-zkusebni-stavby.md`, stavba 6 |
| A13 | `2026-12-29-vydani-3.md`, návrh na konci |
| A14 (adresa, stavebník) | `2026-12-30-knihovna.md` |
| A15, A16, A17 | `2026-12-29-zkusebni-stavby.md`, stavby 8, 3 (3-3) a 7 |
| A18 (horní hrana, 10 m) | `2026-12-29-editory.md` |
| A19, A20 | `2026-12-30-vetsi-stavby.md`, stavba 10 |
| B1 | `2026-12-29-zastarale-vysledky.md` 6; stavby 2 (2-13) a 4 (4-12) |
| B2 | stavba 8 (8-5) |
| B3 | stavba 2 (2-3) a 4 (návrhy) |
| B4 | `2026-12-29-kresleni.md`, část 3 |
| B5 | `2026-12-30-prenos-a-podklady.md` |
| B6 | `2026-12-30-situace-a-most.md` |

Zkoušky s čísly a rozdělení práce: [akceptační listy](akceptace-po-kontrolach-2026-12-30.md).
