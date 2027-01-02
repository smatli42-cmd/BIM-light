# Editor typů – Stěny, Desky a Střechy: stav a rozhodnutí

Zadání `docs/maketa-editor-typu-ostatni.md`, oddíly 2.1–2.3 a kroky 1–2 z oddílu 6. Schváleno a zapnuto
natrvalo 2026-12-22 (staré formuláře stěn, desek a střech jsou smazané), ukázka `?ukazka=editor-typu-skladby`.
Formát dat beze změny. Výškové pásy a zakončení vrstev jsou samostatná funkce níže (formát 164).

## Kde co je

- `apps/web/src/ui/type-editor/layer-types/` – okno pro stěny, desky a střechy v kostře `shell/`: `LayerList.tsx`
  společný seznam vrstev, `fields.ts` tabulka číselných polí (klíč míry, pohled, příkaz), `help.ts` věty pod
  náhled, `summary.ts` souhrny, `sec-*.tsx` sekce, `head.tsx` hlava a ⋯, `TemplateMenu.tsx` Nový ▾.
- `apps/web/src/ui/layer-picture/` – kresby: řez, celá výška, půdorys, od vpusti k atice, okap, štít, 3D, dlaždice.
- `packages/core/src/type-cut/` – geometrie řezů ze stejných generátorů jako výkres; `composition/thermal.ts` výpočet
  U a dotaz `type.thermal`; `wall-type/bands.ts` pásy typu, `wall/band-model.ts` stěna v dané výšce; `commands/composition/layer-tools.ts` rozdělit, kopie, vlastní skladba.

## Co bylo × kde je teď

| Starý formulář | Teď |
| --- | --- |
| Seznam typů, hledání, počet použití | seznam vlevo se skupinami, miniaturou a počtem |
| Značka, název, Duplikovat | hlava typu |
| Nový, knihovna typů, Ze vzoru (ploché střechy) | Nový ▾ s obrázky vzorů; Ze vzoru… u ploché střechy |
| Smazat typ, vyčistit nepoužité | ⋯; použitý typ jde nahradit jiným a smazat |
| Skladba (výběr), „Sdílí N typů“ | sekce Skladba, názvy typů po najetí na větu; „Jen pro S1“ dá typu vlastní kopii |
| Vrstva: vzorek, materiál (i „…“), tloušťka | řádek vrstvy; „…“ je poslední položka výběru materiálu |
| Funkce vrstvy, ↑ ↓ ×, + vrstva | pod vybranou vrstvou, pořadí i tažením; Přidat vrstvu pod seznamem |
| Prodloužení nahoře / dole, proměnná vrstva | pod vybranou vrstvou |
| Celková tloušťka | „celkem“ pod seznamem a v řezu |
| Referenční čára | vlastní sekce, čtyři dlaždice |
| Vlastnosti typu stěny (5 polí) | Vlastnosti a výpis |
| Název skladby, použít pro stěnu / desku / střechu | Vlastnosti a výpis |
| Deska: funkce, nosná | Druh desky |
| Vytažení hydroizolace, pochozí | Okraj a provoz |
| Střecha: hranice přesahu, krokve a jejich materiál, krajní krokev | Přesah |
| V přesahu (u vrstvy), materiál krokví | „V přesahu pokračuje“ a „Materiál krokví“ pod vybranou vrstvou |
| Podbití okapu a štítu | Podbití |
| Náhled půdorys / řez / 3D | záložky nad náhledem |
| Stěna s více výškovými pásy (jen data) | sekce Výškové pásy a Pás stěny nad seznamem vrstev |

Nové: rozdělit a kopírovat vrstvu, U, čelní prkno, žlab, Nový u střech, kopie jen pro vybrané kusy.

## Rozhodl Code (k potvrzení)

1. **Požadované hodnoty U** nejsou. Vydání ČSN 73 0540-2:2011 přestalo platit 1. 9. 2025 a hodnoty nového se
   nepodařilo doložit. Sekce ukazuje U, λ a R vrstev a hmotnost.
2. **Vrstva bez λ** se nezapočte, editor ji vyjmenuje a souhrn píše „U ≤“ (skutečné U je nižší).
3. **Šrafy a řezy** jsou z knihovny projektu a z generátorů výkresu, proto vypadají jinak než v maketě: krytina, latě a
   kontralatě jsou souvislé vrstvy, krokve jsou jen v pohledu Řez a ve 3D (rozteč 620 mm, jen pro představu).
4. **Spád** v náhledu nemá procenta („spád nastavuje deska“) – typ je nezná, má je každá deska.
5. **Délka přesahu** ve vzoru je 600 mm u okapu a 400 mm u štítu, sklon ve 3D 30°.
6. **Výška čelního prkna** se měří od spodku podbití nahoru, jak ji počítá model; maketa říká „od horního líce krokve
   dolů“.
7. **Celá výška** je bez pásů, se zvětšeným koncem stěny a kótami prodloužení.
8. **Podrobnosti vrstvy** otevře klik na číslo nebo na vrstvu v náhledu, ne psaní v poli (seznam by poskakoval).
9. **Nová vrstva** přijde pod vybranou, uvnitř jádra je také jádro (jádro musí být souvislé).
10. **Ze vzoru…** a Nový ▾ zakládají vždy nový typ, otevřený typ se nezmění. Prázdný typ má jednu vrstvu 200 mm.
11. **Duplikovat** desku nebo střechu dá kopii i vlastní skladbu; jinak by změna kopie změnila i původní typ.
12. **„auto“ u přesahu** má pod sebou větu, co to znamená u vybrané vrstvy.
13. **Zvýraznění** při najetí na nejmenší tloušťku patří jen tomu poli; maketa zvýrazní i dlaždice nad ním.
14. **Stěna s více pásy** otevře horní (hlavní) pás a U se počítá pro něj; `type.thermal` umí i jiný (`bandIndex`).
15. **Typ, který drží jen vikýř**, to v pruhu řekne („typ vikýře V1“); při mazání přejde i vikýř na náhradu.

## Výškové pásy a zakončení vrstev (formát 164, schváleno 25. 12. 2026, v `main`)

Zadání: maketa editoru typů, stěna, varianta A (sekce `bands` a `ends`, oddíl 6 bod 6), základ 10
a `rozhodnuti-prvky-stavby.md` („skládaná stěna“). Praxe: Revit má skládanou stěnu z podstěn s odsazením a zvlášť
volbu zahnutí vrstev „u vložených prvků“ a „na koncích“; Archicad kreslí složený profil v půdorysu podle výšky roviny
řezu. Sokl bývá aspoň 300 mm vysoký, s tenčí nenasákavou izolací a okapní hranou.

### Akceptační list

Stěna z ukázky: hlavní pás omítka 10 · zdivo 300 · izolace 160 · omítka 10 (480), sokl 300 mm vysoký s XPS 140
(460), líc jádra průběžný, výška stěny 3000, délka 4000.

1. **Pásy v editoru.** „+ Přidat pás“ udělá z jednoho pásu dva: sokl 300 a hlavní pás ve zbytku, se stejnou skladbou.
   Pás jde rozdělit (800 → 400 + 400), přejmenovat výškou (300 → 500) a smazat (zbylý pás převezme výšku). Vrstvy
   každého pásu se mění zvlášť. Každý krok je jeden příkaz a jeden krok Zpět.
2. **Ustoupení soklu 20** nastaví XPS na 140, jádro se nehne. 0 vrátí 160. Pás bez vnější izolace se posune celý.
3. **Půdorys** v rovině řezu 1000 ukáže hlavní pás (480), v rovině 200 sokl (460). **Řez** ukáže obě skladby nad sebou,
   zdivo přes hranici bez čáry, XPS a izolaci s hranicí v 300. **Pohled** má v 300 vodorovnou čáru, **3D** ustoupený líc.
4. **Čísla:** izolace 160 = 4 × 2,7 × 0,16 = 1,728 m³, XPS = 4 × 0,3 × 0,14 = 0,168 m³, zdivo 3,6 m³. Stejně ve
   výkazu vrstev, ve 3D i v IFC. U má každý pás svoje a stěna průměr podle výšky pásů.
5. **Zakončení:** volný konec i otvor umí žádné / vnější / vnitřní / obě. Výchozí „obě“ je přesně dnešní kresba.
   „Vnější“ na volném konci přetáhne vnější omítku přes celé čelo, „žádné“ nechá vrstvy rovně useknuté.
6. **Napojení:** roh i T se počítá v každé výšce s pásy, které tam jsou, bez mezer a překryvů, i když má soused jeden
   pás nebo jinou výšku soklu. Dveře přes hranici pásů proříznou oba pásy a rám zůstane v jedné rovině. Totéž u
   obloukové a lichoběžníkové stěny.
7. **AI** založí pásy, ustoupení i zakončení příkazy a přečte je dotazem `wallType.list`.
8. **Stěna s jedním pásem** se nezmění: všechny dosavadní zlaté snímky zůstávají.

### Maketa × program

| Maketa (ST3, ST4) | Program | Shoda |
| --- | --- | --- |
| Sekce Výškové pásy: ikona, souhrn „2 pásy: sokl 800 · hlavní“ | stejně | ano |
| Řádky shora dolů: číslo, tučný název, výběr skladby, mm nebo „zbytek“ | stejně, klik na číslo vybere pás | ano |
| – | pod vybraným pásem Rozdělit a Smazat | navíc (22) |
| Pole Ustoupení soklu, „+ Přidat pás“, poznámka | stejně; u třetího pásu „Ustoupení pásu 2“ | ano |
| Skladba: přepínač Pás stěny (Hlavní / Sokl) | stejně | ano |
| Celá výška: názvy pásů, kóty 800 a zbytek, strop, podlaha ±0,000, terén | stejně, pata stěny je na ±0,000 bez vlnovky | odchylka (23) |
| Velký kruh „přechod pásů, zvětšeno“ s kótou 20 | stejně | ano |
| Najetí na pás nebo ustoupení je zvýrazní v obrázku a naopak | stejně | ano |
| Sekce Zakončení vrstev: ikona, souhrn „u otvorů obě · na konci obě“ | stejně | ano |
| Dvě řady po čtyřech dlaždicích s obrázkem a popiskem | stejně; „vnější“ a „vnitřní“ na volném konci překryje celé čelo | odchylka (24) |
| Poznámka o vrstvách s funkcí povrch | stejně | ano |
| Půdorys s volným koncem a otvorem, zvýrazněné hrany | stejně, šrafy z knihovny projektu | ano (3) |

### Rozhodl Code (k potvrzení)

16. **Hlavní pás je nejvyšší.** Referenční čára patří jemu, ostatní pásy se zarovnají na vnitřní líc jádra (jako Revit
    „líc jádra“). Jedna hodnota `offset` u pásu ho posune ven nebo dovnitř.
17. **Ustoupení soklu** mění tloušťku vnější izolace pásu, protože jádro v praxi stojí nad sebou. Bez izolace se posune
    celý pás. Sdílená skladba dostane vlastní kopii, aby se nezměnil jiný typ.
18. **Kóty, místnosti a výběr** čtou stěnu ve výšce 1000 mm nad podlažím jako dosud, půdorys kreslí pás ve své rovině.
19. **Okno a dveře** mají jednu polohu rámu podle pásu ve výšce 1000 mm, i když otvor prochází soklem.
20. **IFC:** jedna `IfcWall` s tělesy po pásech a materiály jako `IfcMaterialConstituentSet` s podíly; sada vrstev
    (`IfcMaterialLayerSetUsage`) umí jen stálou skladbu. Stěny s jedním pásem se vyvážejí beze změny.
21. **Hranice s ostěním (etapa O1):** tady je jen přetažení povrchu přes volný konec a do otvoru. Tvar ostění, zateplení
    přes rám, parapet a nadpraží zůstávají u typu okna.
22. **Rozdělit a Smazat** jsou pod vybraným pásem jako u vrstev; maketa je nekreslí, zadání je chce.
23. **Celá výška** je skutečný řez typem: stěna začíná na ±0,000, protože typ výšku paty pod podlahou nezná. Kreslí se
    3000 mm, u vysokých spodních pásů tolik, aby z hlavního zbylo 800 mm.
24. **Jedna strana přes volný konec** překryje celé čelo. Maketa kreslí jen půlku a zbytek by zůstal holý.
25. **Náhled 3D** ukazuje vybraný pás se všemi vrstvami, celou stěnu s pásy ukazuje Celá výška a model.
26. **Hlavní pás je výchozí:** příkaz vrstvy bez čísla pásu mění hlavní pás, tloušťka stěny je tloušťka hlavního pásu
    a „líc jádra“ se řídí jádrem hlavního pásu. Přetřený líc soklu jde při dělení a mazání pásů se svým pásem.

## Čára vrstvy v řezu (formát 212)

Uživatel ukázku schválil 2. 1. 2027, čára je v hlavní verzi bez přepínače.

Přání uživatele 1. 1. 2027: ve Studii oddělit čárou jen zvolenou vrstvu, nejlépe u každé skladby. Praxe: Archicad má
u kompozitu vlastní pero pro každou hranici vrstev (co vidět nemá, schovává se bílým perem), Revit má vrstvu *Membrane*
s nulovou tloušťkou, tedy jednu čáru.

27. **Čáru drží vrstva** (`WallLayer.line`: `inner` spodní / vnitřní hrana, `outer` horní / vnější), ne hranice mezi dvěma
    vrstvami: při přesunu vrstvy jde s ní. Jedna vrstva má čáru nejvýš na jedné hraně, druhou dá soused.
28. **Fólie do 5 mm** je jedna čára. Druhou hranu nekreslí ani sada se zapnutými hranicemi vrstev.
29. **Podél obrysu se čára tenké vrstvy neopakuje** (vzduchová mezera nad stropem), trámy a pozednice ji přeruší.
30. **Stejný materiál dvou prvků** čáru nedostane, plocha je tam jedna.
31. **Pero** je pero vrstev prvku. Čáry vypíná položka kresby `wall.mark`, `slab.mark`, `roof.mark`, tovární zapnutá.
32. **Rozdělená vrstva** má čáru dál jen na své původní hraně, kopie vrstvy také.
33. **Kóta v řezu** dá u dvou hranic bližších než 4 px přednost té se zapnutou a kreslenou čárou, druhou nabídne Tab
    (u rozdělané kóty šikmé střechy Tab nad čárou přepíná hranici, jinde směr).

Výpočet U je jeden (`thermalOf`), berou ho i popisky a výkaz stěn (`wallUValue`).
