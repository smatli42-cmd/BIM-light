---
id: okna-dvere
nazev: Okna a dveře
oddil: Prvky stavby
poradi: 40
nastroje: [window, door]
skupiny: [Okno]
---
Okno a dveře jsou **výplň otvoru ve stěně**: otvor stěnu vyřízne, okno do něj sedne podle typu (rám, křídla,
ostění, parapety). Půdorysná značka, řez, pohled, 3D i [výpis oken a výpis dveří](napoveda:vypis-oken-dveri) se počítají z modelu.

## Okno v obloukové stěně

Volby jsou v panelu vybraného okna nebo dveří ve skupině **Podlaha a tvar otvoru**.

- **Ostění v oblouku**: *kolmo k oblouku* (výchozí) nebo *rovnoběžně s osou
  otvoru*. Okno samo je rovné – leží na tětivě mezi ostěními.
- **Podlaha v otvoru k podlaze:** každá místnost má podlahu do osy stěny. U širokého otvoru, na který navazuje příčka,
  dostane každá místnost jen svůj úsek.
- **Tvar parapetu** (*Vnitřní parapet* a *Vnější parapet*, jen v obloukové stěně) – vnitřní a vnější zvlášť:
  - *podle stěny* (výchozí): přední i zadní hrana sledují oblouk, přesah před líc je stejný po celé délce,
    boky míří do středu oblouku;
  - *rovný*: přímý parapet podél rámu; přesah se měří od líce tam, kde líc vybíhá nejdál, takže nikde
    nezajede do stěny.
- Příkaz `opening.setSillShape` (stejně pro AI), tvar vrací dotaz `window.list` i `opening.list`.

**Typický postup:** vyber okno v obloukové stěně → v panelu rozbal *Podlaha a tvar otvoru* → přepni *Vnější parapet* na *rovný* → půdorys,
3D i pohled se překreslí. Vyzkoušej na [ukázce okna v oblouku](ukazka:okna-oblouk).

## Půdorysná značka okna

- **Značka** podle vzoru: rám (čtverce 50 × 50), křídlo posunuté dovnitř, sklo, klička a otevírání drobně
  čárkovaně – od závěsu k otevřenému rohu a obloučkem zpět; pevné okno jen rám a sklo. Ve Studii bez
  křídel: rám, sklo a otevírání. Typ čáry otevírání změníš v *Nastavení zobrazení › Okna*.
- **Vyklápění:** sklopné a otvíravě-sklopné křídlo má navíc drobně čárkovaný obdélník přes šířku křídla
  (u otvíravě-sklopného obojí zároveň). Hloubku obdélníku nastavíš v *Nastavení zobrazení › Naznačení
  vyklápění okna v půdorysu* (0 = jako pootevřené křídlo z boku), tam ho i skryješ.
- **Šipky u vybraného okna:** šipka před vnějším lícem přehodí otevírání *dovnitř ↔ ven*, šipka za vnitřním
  lícem *levé ↔ pravé*. Pro AI `opening.flipFill` (`side` / `hand`).
- **Úprava typu** je v jednom okně, v **Editoru typů**: *Upravit typ…* v info panelu okna, nebo **dvojklik** na
  okno (i **Ctrl+T**), který rovnou otevře sekci *Členění a otevírání*. Pro AI `app_editor` (`open`: `types` /
  `graphic` = členění / `none`).
- **Dvoukřídlé okno bez sloupku:** nástroj *Štulp*, u rozděleného pole přepínač *Spoj křídel* (sloupek / štulp).
  Bezrámové okno a zateplení přes rám jsou v sekci *Osazení a ostění*, parapety v sekci *Parapety a zábradlí*.
- **Nesymetrické okno:** šířky křídel nastavíš tažením sloupku / štulpu v náhledu (sekce *Členění a otevírání*),
  nebo číslem v poli *Šířky křídel*: krajní díl od okraje otvoru, vnitřní osa k ose, prázdné pole = zbytek.
  Půdorysná značka, pohled, řez i 3D se překreslí samy. Pro AI `windowType.setSplit` › `sizes: [500, null]`.
- **Parapety:** vnější i vnitřní mají zvlášť *přesah* přes líc stěny a *přesah do stran* za ostění
  (výchozí 20 mm, 0 = končí v ostění) – v Editoru typů v sekci *Parapety a zábradlí*. Pro AI `windowType.update` › `sills.outer.side` / `sills.inner.side`. Tvar parapetu kopíruje
  ostění své strany: u šikmého ostění je lichoběžník, u zalomeného vede do ozubu.
- **Ostění** vně a uvnitř: *rovné*, *zalomené* (ozub do stěny – otvor je u líce širší, rám dosedá na zbylou
  zeď a křídlo s klikou projde kolem ostění) nebo *šikmé*. *Hloubka ozubu od líce* = jak hluboko od líce
  ozub sahá, 0 = až k rámu. Po přepnutí druhu se doplní ozub 50 mm až k rámu (šikmé 100 mm na stranu). Stěnu
  přes celý rám má *bezrámové* okno. Nastavíš
  ho v Editoru typů v sekci *Osazení a ostění*; půdorys v náhledu se hned překreslí.
- Pro AI: `windowType.splitPanel` › `bar: 0` (štulp), `windowType.update` › `frameless`. Vyzkoušej na
  [ukázce značek oken](ukazka:okna-znacky).

## Venkovní žaluzie

Žaluzie se v bednění (*kastlíku*) schová do zateplení nad oknem. Program podle výšky okna sám spočítá svazek, kastlík i výřez v izolaci
a nakreslí je v řezu, půdorysu, pohledu i ve 3D. Nosnou stěnu ani překlad neřeže.

- **Zapnutí:** vyber okno → *Vlastnosti › Stínění* → žaluzie *Z-90*, *C-80* nebo *Z-70* (tvar a šířka lamely). Ještě před volbou je pod
  polem napsané, jak kastlík vyjde.
- **Předokenní roleta a screen** (stínicí látka) jsou ve stejném seznamu. Roleta má čtvercovou schránku podle výšky okna, screen
  má vždy 110 mm.
- **Celá fasáda:** *Použít na › Okna této fasády*. Najetím na tlačítko se okna předem zvýrazní; jsou to okna obvodových stěn stejného směru
  ve všech podlažích. *Celý typ* uloží nastavení do typu okna.
- **Provedení** se volí podle stěny: *za obkladem*, *pod omítkou*, a kde zateplení není, *přiznaný* v ostění – tam světlá výška okna
  klesne a program napíše o kolik.
- **Stažení** v procentech ukáže žaluzii v řezu, na pohledu a ve 3D; vytažená je schovaná a na pohledu jsou vidět jen lišty.
- **Míry kastlíku…** jsou výška, hloubka, desky, odsazení a izolace za kastlíkem. Prázdné pole = spočítaná hodnota.
- **Hloubka kastlíku** se řídí lamelou: *Z-90* a *C-80* mají uvnitř 130 mm, *Z-70* 120 mm. Když se kastlík před nosnou stěnu nevejde,
  program napíše nejbližší hloubku, která se vejde, a kolik izolace za ní zbude; u okna bez stínění ji nabídne tlačítkem. Mělčí kastlík,
  než udávají výrobci, nebo méně než 30 mm izolace program dovolí, jen upozorní. Dřív založené žaluzie svou hloubku nemění.
- V půdorysu je nad oknem obrys kastlíku a zkratka **VŽ** (roleta **VR**, screen **VS**). Čáry i zkratku vypneš v *Nastavení zobrazení*.
- Kulaté, obloukové a střešní okno ani okno v obloukové stěně žaluzii mít nemůže.
- **Upozornění** nahoře v panelu: kastlík naráží na jiné okno, balkon nebo střechu, za kastlíkem zbývá málo izolace, žaluzie je mimo
  vyráběné rozměry nebo je na kliku moc velká.
- **Výpis stínění:** *Obsah › Výkazy › + › Stínění oken* sečte stejné kusy s objednací mírou (šířka × výška i se svazkem). Výpis oken má
  sloupec *Stínění*, který si přidáš v nastavení výkazu. Export IFC zapíše stínění jako *IfcShadingDevice*.
- Pro AI `window.setShading` (okna, typ, nebo fasáda) a dotaz `window.facade`. Vyzkoušej na [ukázce žaluzií](ukazka:zaluzie).

## Editor typů s velkým náhledem

Otevřeš ho v panelu vpravo: **Knihovna › Typy › Otevřít Editor typů** (dole).

*Editor typů ▸ Okna a dveře* (nebo *Upravit typ…* u vybraného okna) má vlevo **seznam typů s obrázkem** a
počtem kusů, uprostřed **velký náhled** (*Pohled · Půdorys · Řez · 3D*, *Zevnitř / Zvenku*) a vpravo sekce. Otevřená
je vždy jedna, zavřené ukazují souhrn.

- **Najeď na pole:** náhled se přepne na pohled, kde je míra vidět, a ukáže ji oranžově; věta pod náhledem řekne, co
  pole znamená. Při psaní se obrázek mění hned, **Enter** zapíše, **Esc** vrátí.
- **Klikni do náhledu:** na kótu – přepíšeš ji na místě; na díl (parapet, překlad, klika, ostění) – otevře se
  jeho sekce.
- **Osazení, ostění, tvar, kování, montáž a ostění střešního okna** se volí klikem na obrázek.
- **Kolik kusů se změní** říká pruh pod názvem. *Vybrat kusy* je označí v modelu; *Upravit jen kopii…* založí kopii
  a přiřadí ji kusům, které máš v modelu vybrané – ostatní zůstanou.
- **Nový ▾** ukáže šablony jako obrázky. Smazání typu je pod **⋯**. **Ctrl+Z** platí v celém okně.
- Členění a křídla se mění přímo v náhledu (viz níže).

**Typický postup:** dvě okna z šesti mají mít šikmé ostění → vyber je ve výkresu → *Upravit typ…* →
*Upravit jen kopii…* → *Vytvořit kopii* → sekce *Osazení a ostění* → *Ostění uvnitř: šikmé*. Vyzkoušej na
[ukázce typů](ukazka:editor-typu-okna). Pro AI `windowType.duplicate` ›
`openingIds` a `windowType.update`.

## Členění přímo v náhledu a info panel

Vyzkoušej na [ukázce členění](ukazka:editor-typu-okna-2).

**Členění** – v Editoru typů otevři sekci *Členění a otevírání*, nad obrázkem se objeví nástroje:

- **Výběr** – klik na pole ho vybere, vpravo zvolíš *otevírání*, *závěsy* a *výplň* obrázkem.
- **Sloupek, Štulp, Příčka** – klik do pole ho v tom místě rozdělí; čárkovaná čára předem ukáže kde a přichytí se na
  půlku, třetinu nebo osu. Nástroj zůstává, **Esc** ho vrátí na Výběr.
- **Dělení chyť a táhni:** přichytí se na osu otvoru, stejná pole a sousední dělení (**C** = další cíl, **Alt** = bez
  přichycení). Napiš číslo a **Enter** = přesná velikost dílu vlevo (nahoře). Jeden tah = jeden krok Zpět.
- **Kótu dílu přepiš** v obrázku nebo v poli vpravo; prázdné pole = zbytek.
- **Zvenku** je obrázek zrcadlově a všechno v něm platí tak, jak to vidíš.
- **Delete** zruší vybraný díl, místo dostane soused; na konci sekce je *Zrušit dělení pole*, *Zrušit celé členění*
  a *Převzít členění z typu…*.
- **3D** otočíš tahem, kolečko přibližuje, dvojklik vrátí výchozí pohled.

**Info panel** vybraného okna, dveří i střešního okna:

- Nahoře je obrázek kusu; najetí na pole přepne pohled a míru ukáže oranžově.
- Před vložením nového okna nebo dveří přehodí levé a pravé dlaždice **zrcadlit** v sekci *Co vkládám*, nebo mezerník.
- **Parapet** se měří od podlaží. Když změníte spodek stěny, okno i dveře zůstanou, kde byly.
- *Tento kus* mění jen vybrané kusy: typ, parapet, otevírání (**mezerník** = levé ↔ pravé), stav.
  Víc kusů s různou hodnotou ukáže „— různé —“ a nic se nezapíše, dokud hodnotu nezadáš.
- *Ostění a zateplení* má zateplení přes rám a v ostění jen pro vybrané kusy, na stranách a nahoře zvlášť.
- *Typ* je jen ke čtení: **Upravit typ…** otevře Editor typů, **Kopie typu pro tento kus** založí nový typ a dá ho
  jen vybraným kusům.
- *Označení* má číslo okna, přečíslování a typ popisky; *Zobrazení* skrytí, seskupení a kreslení v půdorysu.
- Nástroj *Okno*, *Dveře* a *Střešní okno* mají stejný panel: typ nebo šablona s obrázkem, parapet a stav nových kusů.

**Typický postup:** okno 1200 na tři pole → vyber ho → *Upravit typ…* → *Členění a otevírání* → *Sloupek*, klik do třetiny,
klik do půlky zbytku → **Esc** → klik na krajní pole → *otvíravě-sklopné*. Pro AI `windowType.splitPanel` (`inRow`),
`windowType.setSplit` (`sizes`, `part`), `windowType.setPanel`, `opening.setFill`, `roofWindow.update` (`ids`).

## Popisky a zateplení přes rám

- **Popiska okna:** kroužek s označením (O01, O02… podle pořadí, jak okna přidáváš) a čára do okna. Kroužek
  chyť a táhni jinam – jde dál s oknem; zpět ho vrátí info panel (*Označení › Popiska na výchozí místo*). Označení přepíšeš
  v info boxu (*Označení*; stejné jako u jiného okna nejde), *Přečíslovat okna* je seřadí podle polohy.
- **Popiska dveří:** čára středem dveří, nad ní šířka dveří (průchod, např. 800), pod ní výška otvoru (1 970).
- **Co v popisce stojí a jak vypadá**, určuje její typ; v info boxu jde vybrat jiný a otevřít jeho úpravu:
  [Popisky prvků](napoveda:popisky-prvku).
- **Zateplení přes rám:** vnější izolace stěny přesahuje přes rám okna (výchozí 30 mm) v půdorysu, řezu i 3D;
  hodnota je v info panelu okna (*Ostění a zateplení*) a v typu, na stranách a nahoře zvlášť.
- Pro AI: `opening.setTag`, `opening.renumberTags`, `opening.setTagOffset`, `opening.setInsulationOverlap`;
  označení a přetažení vrací `window.list`. Vyzkoušej na [ukázce popisek](ukazka:okna-popisky).

## Omítka a zateplení v ostění

Vrstvy stěny pokračují do ostění až k rámu – i u oblouku, zkosení a zalomeného ostění. Stejně je ukáže
půdorys, řez, pohled i 3D a jejich plocha je ve výkazu.

**Kde se to nastavuje:** celý typ v *Editor typů › Okna a dveře › Osazení a ostění*, jen jeden kus v panelu vybraného
okna v sekci *Ostění a zateplení* (odkaz dole v ní otevře typ rovnou na správném místě), které vrstvy se zalamují
v typu stěny.

- **Které vrstvy se zalomí**, říká typ stěny: *Editor typů › Stěny › Skladba*, rozbalená vrstva, *Zalomit do
  ostění* (auto / ano / ne). *Auto* = omítka u líce a vnější zateplení ano, jádro a vnitřní izolace ne. Stěna se
  soklem použije v ostění vrstvy toho pásu, kterým okno prochází.
- **Napojení na okno nebo dveře** je v typu okna, sekce *Osazení a ostění*: *Vrstvy stěny vně / uvnitř*
  (podle stěny / nezalamovat), *Zateplení přes rám* a *Zateplení v ostění* – nejmenší tloušťka zateplení, když je
  rám hlouběji než zateplení stěny (0 = stejná jako přes rám).
- **Na stranách a nahoře zvlášť:** obojí má druhé pole *nahoře* pro nadpraží. Prázdné = stejné jako na stranách,
  0 = nahoře zateplení rám nepřekrývá. Najetí na pole *nahoře* ukáže řez, na pole *na stranách* půdorys. U půlkruhu
  tloušťka od paty k vrcholu plynule přejde, nízký oblouk má horní míru celý; kulaté okno má jednu míru dokola. Dole
  zateplení není, je tam parapet.
- **Jen jedno okno:** vyber ho, sekce *Ostění a zateplení* má stejná pole; vymazané pole platí zase podle typu.
- **Skrýt nebo přebarvit v jednom výkresu:** *Nastavení zobrazení › Okna* (nebo *Dveře*) › *Omítka v ostění* a
  *Zateplení v ostění*. Mění jen kresbu, 3D a výkaz zůstanou.
- **Plochy:** výkaz oken má sloupce *Povrch v ostění vně / uvnitř* a *Zateplení v ostění*; povrchy místností
  počítají ostění od líce omítky k rámu.

**Typický postup:** okno je zapuštěné do zdiva a ostění chceš zateplit 40 mm → *Upravit typ…* → *Osazení a
ostění* → *Zateplení v ostění na stranách* 40, nahoře se bere totéž. Pro AI `opening.setReveal` (`overlapTop`,
`insulationTop`), `windowType.update` › `insulationReveal`, `insulationOverlapTop`, `insulationRevealTop`, `revealWrap`,
`wallType.updateLayer` › `reveal`, dotaz `opening.reveal`. Vyzkoušej na [ukázce ostění](ukazka:osteni).

## Co je vidět – směr otevírání, kování, parapety, popis

Co se u oken a dveří kreslí, určuje **sada** pohledu (Studie, Projekt…), ne program natvrdo. Okna a dveře
mají v *Nastavení zobrazení* každé **svou skupinu** (Okna, Dveře) jako kategorie v Revitu – skrytí kování
oken neskryje kování dveří. Položky s volbami:

- **Otevírání dveří v půdorysu:** *Čára otevírání* oblouk / přímka (tětiva) / bez (jen křídlo) a *Úhel
  otevření* 15–180° (výchozí oblouk 90°).
- **Zárubeň a sloupky dveří v půdorysu:** *Tvar* obrys (jedna tenká čára kolem hloubky rámu, Studie) nebo profily (ostění
  a sloupky čarou řezu, Projekt).
- **Rám a sloupky okna** a **Zasklení okna v půdorysu:** každé zvlášť – skrýt, jiné pero nebo barva.
- **V řezu:** *Tvar* obrys / profily a *Sklo* čára v ose / obrys tabule (jemná podrobnost).

Výchozí hodnoty dává podrobnost sady:

| Položka | Kde | Studie | Projekt |
|---|---|---|---|
| Křídlo a otevírání dveří | půdorys | ano | ano |
| Kování (klika, madlo) | půdorys | ne | ano |
| Směr otevírání | pohled, fasáda, řez | ano | ano |
| Kování | pohled, fasáda, řez | ne | ano |
| Parapety | půdorys, pohled | ne | ano |
| Popiska okna (kroužek O01) | půdorys | ne | ano |
| Popiska dveří (šířka / výška) | půdorys | ne | ano |
| Označení dveří (kroužek D01) | půdorys | ne | ne |
| Popisky oken a dveří v řezu a pohledu | pohled, fasáda, řez | ne | ne |

Značka otevírání v pohledu: obě čáry vycházejí z rohů u pantů a sbíhají se uprostřed strany kliky
(sklopné vrcholem nahoru, vyklápěcí dolů), posuvné šipka; zevnitř
i zvenku **drobně čárkovaně** (obě položky – k pozorovateli i od něj – mají typ čáry nastavitelný zvlášť).

**Ve 3D** jsou kličky oken a kliky dveří vidět vždy, bez ohledu na sadu; polohu a druh určuje otevírání a kování typu.
Ve Studii i v Projektu se kreslí všechny značky; volba sady **Jen hlavní směr** (u položky Směr otevírání
v pohledu) nechá u otvíravě-sklopného okna jen značku z boku.

- **Ručně:** panel **Vrstvy** → nabídka vedle výběru kombinace → **Nastavení zobrazení…** › skupina Okna nebo Dveře – zaškrtni, co chceš vidět.
  Sloupec *Tento pohled* platí jen v pohledu (sada je „upraveno“), sloupec sady ve všech jejích pohledech;
  **Uložit jako novou sadu…** (⋯ u sloupce *Tento pohled*) z úpravy udělá novou sadu.
- **Slovně přes AI:** popiš, co má být vidět (např. „sada pro stavební povolení: okna s otevíráním, bez
  kování“). AI najde položky dotazem `style.parts`, založí sadu `style.create` a nastaví je `style.setParts`.
  Vznikne běžná sada, kterou dál upravíš ručně.

Vyzkoušej na [ukázce otevírání oken](ukazka:okna-otevirani) a [voleb dveří v sadě](ukazka:nz3-okna-dvere).

## Kóty

Okna a dveře se kótují podle ČSN 01 3420 – nad čarou šířka, pod ní výška (parapet), v řezu a pohledu výškovými kótami
parapetu a nadpraží – viz [Kóty oken a dveří](napoveda:koty-oken).

## Příkazy

<!-- generuje: prikazy Okno -->

Sady (co je vidět): `style.create`, `style.setParts`, `view.setParts`.
