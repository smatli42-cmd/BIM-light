# BIM-light – stav: atyp nábytku 2 (A1–A6)

Zadání: `docs/navrh-atyp-nabytek-2.md` (schváleno uživatelem 2026-12-15, Rozhodl Code 1–15 potvrzeny, A0
zrušena, pořadí A1 → A2 → A3 → A4 → A5 → A6). Stabilní verze s PDF výkresu atypu po A1 + A2.

## Čalouněný panel kamkoli (náhled `nahledy/calouneny-panel`, ukázka `?ukazka=calouneny-panel`)

Zadání uživatele 2026-12-26, jádrová část etapy 4 menu nábytku. Akceptační list: 1 panel jako šablona předmětu,
2 kterákoli plocha dílce z obou stran, 3 přesah a kontrola, 4 stěna, 5 sedák a opěrák mezi skříněmi, 6 řada a mřížka,
7 kresba, výpis, IFC, 8 AI. Testy „STAV-nabytek-atyp / panel N“.

### Rozhodl Code (k potvrzení)

1. **Uložení:** ukládá se skutečná strana dílce (top, bottom, left, right, front, back); bez strany vodorovný dílec
   nahoru, svislý ven. Vzdálenosti `edges` při pohledu na plochu, nezadaný směr = střed. Sklo a zrcadlo panel odmítne.
2. **Přesah:** stačí, že na dílci leží 10 % rubu. Kontrola zkouší čela otevřená na 6, 50 a 100 %.
3. **Stěna:** bez výšky spodek 500 mm. Panel odtažený víc než 300 mm od svislé plochy přejde na blízkou stěnu, nebo
   zůstane volně s hláškou. Po rozdělení stěny drží na nové.
4. **Mezi skříněmi:** mezera mezi dílci v pásmu panelu (bez čel), vůle 2 × 2 mm; sedák 450 mm nad podlahou, opěrák na
   výšce sedu, bez sedáku 500. Panel užší o víc než 10 mm už nedrží. Podpěry = 2 lišty délky panelu. Přepsaná šířka
   přestane jít z mezery. Zánik mezery nebo smazaná skříň: poslední míra zůstane a kontrola to hlásí (koordinátor).
   Deska pod sedákem je součást tloušťky panelu, vypne ji nosná deska 0.
5. **Stejné panely mají stejné označení** (jako stejné skříně; přepsání jednoho změní
   všechny) a rozměr šířka × výška × tloušťka, ať leží jakkoli.
6. **Řada a mřížka** je jeden kus s počtem polí a jednou mezerou (maketa 4.9), výpis počítá pole. Nejvýš 100 polí.
   Sedák z víc polí má jednu společnou desku. Tvar z AI řadu dělá ze samostatných kusů (maketa 4.7).
7. **Rohy R** líce jdou nastavit zvlášť od zaoblení hran, i u čalounění dílců.
8. **Uvolněný panel** zůstane ležet nebo otočený přesně tam, kde byl; volně ho jde i postavit, položit nebo obrátit.
   Samotný panel mezi skříněmi se neotáčí, otočí se s nimi.

## A5b – Moje atypy (náhled `nahledy/moje-atypy`, ukázka `?ukazka=moje-atypy`)

Zadání: návrh 3.13, A5 bod 5, kap. 6 body 1–5, P10. Akceptační list 1–8 a Rozhodl Code A5b-1 až A5b-8 schváleny
uživatelem 2026-12-19 („Schvaluji A5b“). Položka = `ClipPackage` (párování, „(2)“, kopie sestavy), úložiště
`atypy/` přes Platform (prohlížeč IndexedDB), bez sad; odkaz `library {itemId, version, name}` na atypu
a sestavě → SCHEMA 133 → 134 bez převodu. Příkazy `atypLibrary.save / place / update`, dotazy
`atypLibrary.pack / list`, scénář `ai/scenario-atyp-library.test.ts`, e2e `moje-atypy.spec.ts`.
Web: Uložit atyp… / Uložit sestavu… (info box, editor skříně, panel editoru sestavy), Nábytek › Moje atypy
(záložky Skříně / Stoly / Sestavy, nástroj `atyp`: obrys, mezerník 90°, atyp u zdi zády ke stěně, sestava
středem), Z knihovny + Aktualizovat, Spravovat… (přejmenovat, smazat, soubor položky i knihovny, nahrát).

## A5a – sestavy nábytku (hotovo, ukázka `?ukazka=sestavy`)

Zadání koordinátora 2026-12-19: návrh kap. 3.11, kap. 5 A5 body 1–4 a 6, kap. 6 bod 4; ukládání sestavy do
knihovny je A5b. Akceptační list schválen uživatelem 2026-12-19 (paravan = jedna deska, v sestavě jich může
být víc). Formát `Model.furnitureAssemblies`, `Worktop.assemblyId / role` → SCHEMA 127 → 128 bez převodu.
Příkazy `assembly.create / setName / addMember / removeMember / dissolve / addSharedPart /
createDrawingViews`, dotaz `assembly.list`; scénář `ai/scenario-atyp-a5.test.ts`. **Schváleno 2026-12-19**
(náhled), přepínač `sestavy` zapnut natrvalo, SCHEMA 128 jde do main s touto změnou.

### A5a – Rozhodl Code (potvrzeno 2026-12-19 kromě bodu 3)

1. **Výběr a pohyb (Revit skupina):** sestava nemá vlastní polohu; klik na člena vybere celou sestavu
   (členy + společné díly), Tab jeden kus. Posun, otočení, kopie a smazání jdou stávajícími příkazy výběru;
   kopie všech členů = nová sestava, kopie jen společného dílu = obyčejná deska.
2. **Označení:** sestava dostane další volné A (obsazená označení členů se počítají – 4 skříňky A01–A04 →
   sestava A05), členové `A05.1…` po řadách zdola (pásy 300 mm), v řadě zleva podél osy prvního člena.
   Vyjmutý člen dostane vlastní volné označení.
3. **Horní krycí deska** = pracovní deska s rolí `topCover` (18 mm, přesah vpředu 20 mm, LTD dub) přes
   členy, jejichž horní hrana je do 50 mm od nejvyšší. Vyjmutý člen ji zkrátí. *Nepotvrzeno – nahradí A5c.*
4. **Zánik:** smazaný člen vypadne; prázdná sestava zanikne i se společnými díly (hláška). Rozpustit
   (Revit Ungroup) uvolní členy a smaže společné díly.
5. **Členové** jen skříně a stoly (atypy) na jednom podlaží; skříň nejvýš v jedné sestavě.
6. **Výpis:** řádek sestavy (druh „sestava“, bez rozměrů a počtu) jako nadpis, pod ním členové podle
   označení a společné díly (druh „společný díl“); řazení skrytým polem Pořadí.
7. **Výkres atypu sestavy:** půdorys výřezem kolem všech členů + 600, pohled A na celou sestavu podél osy
   prvního člena, řez B… přes každého člena, legenda členů; ve složce Atypy, opakované volání nic nezdvojí.

## A5d – editor sestavy (přepínač `editor-sestavy`, ukázka `?ukazka=editor-sestavy`)

Akceptační list a maketa Fable schváleny uživatelem 2026-12-19. Bez změny formátu dat. Jádro
`furniture-assembly/shared-ends.ts` (polohy po ose, úchopy a tah konce dílu), `assembly.list` vrací `axis`.

### A5d – Rozhodl Code (k potvrzení)

1. **Editor je jen pohled** (Revit Edit Group): sestava nemá vlastní data ani Hotovo.
2. **Paleta** jen Výběr, Přidat kus, Společný díl ▸, Kóta; Rozpustit sestavu v Další ▾. Výběr rozbalí
   jeho skupinu panelu a druhou sbalí. Desky kusu se upravují v editoru kusu.
3. **Tah konce dílu** jen po ose; přichycení k hranám kusů a stěn má přednost před krokem 10 mm (Alt bez
   kroku). Konec na vlastní hraně kusu řady díl naváže (Od / Do kusu, odsazení 0). Díl kratší než 50 mm se
   odmítne hláškou. Krycí bok vlevo / vpravo úchopy nemá (nemá délku po ose).
4. **Výkon (riziko A5c-1):** při tahu jen náhled, příkaz a přepočet sestavy až po puštění.
5. **Půdorys** je řez ve výšce 1 100 mm nad podlahou (výchozí Archicadu): horní skříňky čárkovaně nad řezem.
6. **Odchylky od makety:** úchytky se nekreslí (J5), zásuvky A08.2 jsou police, Kóta jen automatické
   kóty, posun kusu tahem v editoru není (posun v půdorysu), popisek „hrana A08.1“ jen při přichycení.
7. **Zapuštění soklu** (připomínka): úchop na čele, přichytí se k líci korpusu a čel, jinak krok 10 mm;
   čelo blíž než 50 mm k zádům se odmítne. Úchopy konců i zapuštění jdou zvednout klikem a vést bez držení.
8. **Hloubka vratek** `depth` volitelná (0 / chybí = k zádům kusů), bez zvýšení SCHEMA_VERSION.
9. **Dočasné kóty dílu** (Revit): konec k nejbližší jiné hraně kusu / líci stěny, u soklu zapuštění od líce
   korpusu; klik na číslo + Enter díl posune, strana se zachová.
10. **Připomínka 2:** dočasné kóty dílu i na čele; čelo skříňky bez dvířek ukáže hrany desek korpusu; malé 3D
   = týž prohlížeč s materiály; 3D sestavy má režim zobrazení, „otevřít dvířka“ a klik vybere kus / díl.
11. **Připomínka 3** (mění 9): kóta konce dílu od vnějšího okraje sestavy, k hranám kusů jen přichycení
   úchopu; v půdorysu kóty u desky dílu.
12. **Nástroj Kóta sestavy** (`assembly.dims`, volitelné, bez SCHEMA): 2 body v půdorysu / čele + klik usadí
   čáru; bod drží odkaz na hranu dílu, na kterém leží (konec dílu má přednost). Přepsané číslo posune konec
   společného dílu (`assembly.setDimValue`); bez živého náhledu (jen body).
13. **Připomínka 4** (mění 12): přichycení bodu kóty přes službu `interaction` (`plane-pick.ts`, jádro
   `assemblyDimSnap`): roh skříňky / konec dílu > nejbližší bod hrany, 10 px, značka s popiskem, Alt bez
   přichycení; živý náhled spojnice a kóty s číslem za myší. Celá čelní hrana konce dílu = „konec“. Číslo
   hýbe vybraným dílem, vede-li k němu kóta (Revit, `move`), jinak dílem na 2. bodě, jinak na 1.

## A5c – společné díly sestavy (schváleno 2026-12-19, v main, ukázka `?ukazka=spolecne-dily`)

Pokyn uživatele 2026-12-19: „nechtěl jsem jenom krycí desku, ale ty společné díly mohou být různé“. Akceptační
list schválen 2026-12-19 (krycí deska, sokl, krycí bok, záda, lišta, čalouněná lavice, od–do, info box s ×,
Přidat kus, Přidat do sestavy). SCHEMA 130.

### A5c – Rozhodl Code (potvrzeno 2026-12-19)
1. Společný díl = atyp s vazbou `shared` na sestavu (druh, plocha, řada, od–do, odsazení, parametry); poloha
   a délka se přepočítají z kusů po každém příkazu. Krycí deska jako pracovní deska sestavy zrušena (nahrazuje A5a-3).
2. Výchozí hodnoty podle druhu (tabulka `SHARED_DEFAULTS`): deska 18 / přesah 20, sokl 16 zapuštěný 50 (výška
   ze soklu kusů, jinak 100), lišta 40 × 18, sedák podklad 18 + pěna 60, R20.
3. Výchozí rozsah = celá řada (spodní / horní / vše); od–do vybírá krajní kusy, odsazení zkracuje či prodlužuje.
4. Označení společného dílu `A05.S1`, `A05.S2`; ve výpisu pod sestavou jako 1 kus.
5. Díl delší než 2800 mm dostane varování (deska se musí nastavit).
6. Potah čalounění = horní líc + obvodové boky.
7. Osa sestavy = rámec prvního kusu; řady do L, U a ostrůvek od 2026-12-22 (`navrh-nozky.md` kap. 6). Editor celé sestavy (dílce všech kusů v jednom
   editoru) zatím ne – dvojklik otevře editor kusu nebo dílu; celé = další etapa (A5d).

**Další: A5d** – editor celé sestavy (dílce všech kusů v jednom editoru, společné díly jako dílce) a tažení
konce společného dílu myší v půdorysu (mění odsazení). Pak A5b (sestava do knihovny) a A6.

## Posuvné dveře skříně (schváleno 2026-12-18, zapnuto, ukázka `?ukazka=posuvne-dvere`)

Schváleno uživatelem 2026-12-18 na náhledu („dveře fungují, jenom jim chybí pojezdy“): pojezdy doplněny
(Rozhodl Code 9), přepínač `posuvne-dvere` zapnut natrvalo a náhled smazán; SCHEMA 124 jde do main s touto změnou.

Zadání koordinátora 2026-12-18 (po druhém testu recepce): posuvné dveře šatní skříně, příkaz pro AI,
výpis kování. Formát dat `Cabinet.sliding` (SCHEMA 123 → 124), proto náhled.

### Akceptační list

1. Skříň 2000 × 2400 × 600, 2 křídla mezi boky: každé 997 mm (překryv 30), různé koleje, police za zónou kolejí.
2. 3 křídla: prostřední na přední koleji, krajní vzadu.
3. Montáž před korpusem: křídla přes celou šířku, korpus ustoupí o hloubku kolejí (70 mm).
4. Kování: spodní kolejnice a horní profil v délce skříně, vozík a vodítko (pár na křídlo), bez závěsů.
5. Půdorys: osy kolejí a šipky posunu, žádné oblouky otevírání; pohled: vodorovná šipka na křídle.
6. 3D otevřená skříň: přední křídla přejedou přes zadní (o šířku křídla − překryv), zadní stojí.
7. `sliding: null` vrátí otvíravá dvířka.
8. AI najde příkaz `cabinet.setSliding` přes command.find; scénář kování zrcadlové skříně.

### Rozhodl Code (potvrzeno 2026-12-18)

1. Výchozí montáž *mezi boky* (vložené), 2 koleje (lze 3), 2 – 6 křídel stejné šířky, překryv 30 mm; křídlo
   užší než 300 mm program odmítne, i když skříň potom zmenšíte (šířka, výška, hloubka, šablona); kolejí nejvýš
   tolik, kolik je křídel.
2. Rozměry podle běžného kování šatních skříní: hloubka koleje 12 + 5 mm okraj na každou kolej (2 koleje
   = 70 mm zóna před policemi), odpočet výšky křídla 10 mm dole (vozík) a 30 mm nahoře (vodítko).
3. Křídla střídají koleje od zadní (0 = zadní); u lichého počtu jsou krajní vzadu a prostřední vpředu.
4. Výplň zrcadlo / sklo = role dílce mirror / glass, hliníkový rám je řádek kování (W × H křídla); posuvná
   křídla nemají úchytky (mušle se dělají frézou, přijdou s A6).
5. Přihrádky za posuvnými dveřmi vlastní čela nemají (nastavení se ignoruje, ne maže); zásuvky zůstanou
   jako vnitřní.
6. Kresba: v půdorysu osy kolejí (význam čáry osa) a šipky posunu před křídly, v pohledu vodorovná šipka
   uprostřed výšky křídla (vlastní položky grafiky *Osy kolejí posuvných dveří*, *Šipka posunu křídla*).
7. 3D otevřená: křídla na přední koleji se odsunou doleva přes sousední zadní (o šířku − překryv).
8. Nosná kolejnice nahoře (*carrier: top*, závěsný systém) mění jen texty kování, rozměry stejné.
9. Pojezdy (připomínka uživatele 2026-12-18 „dveře fungují, jenom jim chybí pojezdy“): spodní kolejnice
   v pásu 10 mm pod křídly a horní profil v pásu 30 mm nad nimi, přes šířku otvoru a v hloubce zóny kolejí;
   tělesa kování `track:bottom` / `track:top` (3D, řez, pohled; nosná podle montáže, druhá vodicí). Pohled
   a řez podle podrobnosti položkou „Pojezdy posuvných dveří“ (Studie bez nich, Projekt a jemná s nimi), 3D
   vždy. Půdorys beze změny – osy kolejí ukazují koleje, kolejnice leží pod a nad rovinou řezu. Dotaz
   `cabinet.parts` vrací `tracks`.

### Skutečné kování a míry (schváleno uživatelem 2026-12-26, SCHEMA 177)

Průzkum, zdroje a výchozí míry: `docs/navrh-posuvne-dvere.md`. Nahrazuje body 2, 8 a 9 výše.

**Rozhodl Code (potvrzeno se schválením 2026-12-26):**

1. Pět druhů kování místo volby „mezi boky / před korpusem“: deska a rám mezi boky, před korpusem, malá skříňka mezi
   boky a s dveřmi vpředu. Skříň do 1500 mm výšky dostane malé kování sama, vyšší deskové nebo rámové.
2. Zrcadlo a sklo si mezi boky vezmou rámové kování, deska deskové; rozpor zadaný najednou program odmítne.
3. Dveře před korpusem jen ve 2 kolejích, se soklem nebo zavěšením aspoň 60 mm (malá skříňka 30), bez předsazeného soklu.
   Sokl (i společný sokl sestavy), kolečka a nohy stojí za vodítkem i při ručně zadaném menším odstupu, strop
   ustoupí za pojezd. Když se kolečka odeberou, skříň na zemi dostane sokl stejné výšky.
4. Ruční míry přebije jen uživatel; jiné kování začne se svými. Ručně zúžená kolejnice stáhne křídla k sobě.
5. Křídlo mimo rozsah výrobce je upozornění, ne chyba.
6. Vozíky a vodítka jen v jemné podrobnosti a ve 3D, dolní kolejnice v půdorysu čárkovaně, schované kolejnice se
   v pohledu nekreslí.
7. Vestavěný spotřebič, do kterého by posuvná křídla narazila, skříň jen ohlásí (panel, příkaz, `cabinet.parts`), nic
   nepřesune. Vložení spotřebiče za posuvné dveře je proto nechá, dřív je potichu sundalo.
8. Čelo v editoru ukazuje na posuvném křídle šipku posunu, dřív omylem úhlopříčky pantu.

## A4 – stoly a doplňky (schváleno 2026-12-18, zapnuto)

Schváleno uživatelem 2026-12-18 („stoly základ je dobrý … v tento okamžik OK“): Rozhodl Code A4 1–11
potvrzeny, přepínač `atyp-stoly` zapnut natrvalo, náhled `nahledy/atyp-stoly` smazán.

**Budoucí rozšíření (poznámka uživatele, ne práce teď):** podrobnější nastavování samotných stolů i doplňků
na ně (např. tvar a rozměry výřezů, vlastnosti doplňků, detaily podnože).

**Pokyn uživatele pro A5 – sestavy (2026-12-18):** „až se budou dělat sestavy, tak do toho zapracovat i
stoly, protože u těch budou sestavy stolu a kontejneru a paravanu“. Sestava stolu = stůl + kontejner
(pojízdný nebo stojící zásuvkový kontejner pod deskou) + paravan (dělicí nebo čelní stěna na desce).


- **Kód 2026-12-18** (náhled `nahledy/atyp-stoly`, přepínač `atyp-stoly` – zapnuto 2026-12-18), ukázka `?ukazka=atyp-stoly`
  (kancelář: pracovní stůl S1 s rámem z jeklu a doplňky, kulatý stůl S2 s centrální nohou). Formát dat
  (`Cabinet.kind / table / accessories`, role `tableTop` a `base`, `gen` a `locked` u profilového dílce)
  → SCHEMA 122 → 123 bez převodu. Příkazy `cabinet.createTable`, `setTable`, `addAccessory`,
  `updateAccessory`, `removeAccessory`; dotaz `cabinet.table`; šablony stolů v Nábytek › Stoly; šablona
  profilu `tube-80x3`. Testy `cabinet/atyp-a4-table.test.ts`, scénář `ai/scenario-atyp-a4.test.ts`.

### A4 – Rozhodl Code (potvrzeno 2026-12-18)

1. **Stůl = skříň druhu `table`** s vlastním generátorem (`cabinet/table.ts`): deska a patka jsou dílce,
   nohy, luby a sloup profilové dílce; bez korpusu a přihrádek. Panel editoru místo skupin skříně ukáže
   panel Stůl (tvar, rozměry, podnož, profil, doplňky).
2. **Role a materiály:** deska stolu LTD dub 25 mm, hrana ABS 2 mm; podnož ocel, práškový lak černý mat,
   patka tl. 10 mm.
3. **Nohy 50 mm od hrany desky** (osa nohy = 50 + polovina profilu). Kulatý stůl: nohy na vepsaném čtverci.
4. **Rám:** 4 nohy + 4 luby na tupo mezi nohami, horní líc lubu pod deskou; u obdélníkového profilu
   vyšší strana svisle (jekl 60 × 30 na výšku).
5. **Centrální noha:** trubka ø 80 × 3 a kruhová patka ø 0,55 × menší rozměr desky (zaokrouhleno na 10,
   400–800 mm).
6. **Tah hrany desky mění velikost stolu** (ne zámek desky); tah levé / přední hrany posune počátek stolu,
   doplňky drží polohu v půdorysu. Doplněk mimo novou desku = chyba, změna se neprovede.
7. **Ručně upravená noha nebo lub se zamkne** a přestavba ho nechá; smazaná noha se znovu nevytvoří.
8. **Doplňky (výchozí rozměry):** průchodka ø 60 (výřez), výklopný blok zásuvek 3× 230 V + 2× USB výřez
   420 × 130 a těleso 100 pod deskou, zásuvka pod deskou 500 × 400 × 90, kabelový žlab 800 × 130 × 100.
   Ve výpisu jsou v kování; zásuvka zatím jako koupený díl (ne skříňka z dílců).
9. **Výpis:** stejné nohy a luby jsou v jednom řádku s počtem; poznámka nese profil.
10. **Šablony stolů:** pracovní 1 600 × 800 × 750 (rám jekl 40 × 40), jídelní 1 800 × 900 (4 nohy jekl
    60 × 30), kulatý ø 1 200 (centrální noha), konferenční 1 200 × 600 × 450.
11. **Nápověda** na nové stránce `napoveda/prvky/stoly.md` – stránka Nábytek má 40 KB.

## A3d – ohýbaná deska a lamely po dráze (schváleno 2026-12-17, zapnuto)

**Schváleno uživatelem 2026-12-17** („Schvaluji A3d“; zobrazení lamel v půdorysu po opravě v pořádku):
Rozhodl Code A3d 1–12 potvrzeny, přepínač `a3d` zapnut natrvalo, náhled `nahledy/a3d` smazán. Další na řadě A3c.

**Rozhodnutí uživatele 2026-12-16** („Ano, hned po A3b“): nová etapa **A3d hned po A3b**, před A3c. Pořadí
A3b → A3d → A3c → A4 → A5 → A6. Podnět: obslužný pult knihovny (výkres pro truhláře + realizace) –
zaoblená pracovní deska, **zakřivená přední stěna** a **lamelový obklad** po rovné i zakřivené ploše.

- **Ohýbaná deska** – svislý dílec po dráze nakreslené v půdorysu (oblouky i rovné úseky); ve výpisu
  rozvinutá délka a „ohýbaná, tvar dle výkresu“.
- **Lamely po dráze** – profil lamely, rozestup, výška; rozmístění po ploše dílce nebo po dráze; ve výpisu
  počet kusů a délka.
- Staví na kreslení dráhy v Editoru 2D z A3b. Před kódem průzkum praxe (výrobní programy, výrobci lamel
  a ohýbaných desek) a návrh k odsouhlasení. Ukázka jen s tvarem a rozměry pultu, bez jmen a adres.
- **Návrh** `docs/navrh-atyp-a3d.md` (2026-12-16) schválen uživatelem 2026-12-16 („Jen nábytek“).
- **Kód 2026-12-17** (náhled `nahledy/a3d`, přepínač `a3d` – zapnuto 2026-12-17), ukázka `?ukazka=a3d` (pult recepce).
  Formát dat (`Cabinet.bentBoards`, `Cabinet.slatClads`, dráha `follow`) → SCHEMA 116 → 117 bez převodu.
  Příkazy `cabinet.addBentBoard`, `setBentBoard`, `deleteBentBoard`, `editBentPath`, `applyBentPath`,
  `addSlats`, `setSlats`, `deleteSlats`; dotazy `cabinet.bentBoards`, `cabinet.slats`; šablony profilů
  `lamela-27x13`, `lamela-40x20`, `pulkulata-30`; materiály knihovny Ohýbaná překližka, Flexi MDF, Filc
  akustický černý. Rozmístění obecně `geometry/slat-layout.ts` + `geometry/bulge-path.ts`. Testy
  `cabinet/atyp-a3d.test.ts`, `geometry/slat-layout.test.ts`, scénář `ai/scenario-atyp-a3d.test.ts`,
  ukázka `samples/atyp-a3d-sample.test.ts`, e2e `apps/web/e2e/atyp-a3d.spec.ts`.

### A3d – Rozhodl Code (potvrzeno 2026-12-17; návrh kap. 8 platí, tady jen to, co návrh neřešil)

1. **Formát desky:** bez `maxPiece` se kus nedělí, jen hláška „delší než formát desky 2 800“ (akceptační
   bod 2 chce celý pás jako jeden kus 4 121); zadaný `maxPiece` rozdělí kus na stejné díly bez hlášky.
2. **Rozteč lamel po líci podkladu** (u pultu 4 135 po filcu, 103 lamel); délka podkladu ve výpisu po líci
   hostitele (4 121).
3. **Dotyk na vyduté ploše** se počítá z předních rohů lamel (úhel rozteče proti úhlu šířky lamely).
   Příklad z návrhu (R 150, rozteč 40, filc 9) má vpředu mezeru ~9 mm – hláška tam nevyjde; test bere R 150
   s roztečí 29 (dotyk) a 40 (bez hlášky). Hláška při mezeře ≤ 0,5 mm; mezera je v dotazu `frontGap`.
4. **Mez poloměru** se porovnává s poloměrem líce na vnitřní straně ohybu (nejtěsnější), ve výpisu je R dráhy.
5. **Lamely na rovné desce:** `face: front` = líc k −y (čelo, záda) / −x (bok), `back` = opačný; lamely
   výšky dílce. Vodorovný dílec hostitelem být nemůže (hláška).
6. **Výchozí podklad** filc 9 mm (materiál z knihovny se načte do projektu); `backing: null` = bez podkladu.
   Změna druhu rozmístění bez čísla vezme 40 mm (rozteč) / 50 ks (počet).
7. **Dráha desky v Editoru 2D** = týž blok Dráha lišty jako A3b; okno ukáže živou dráhu (i podle obrysu),
   Hotovo ji uloží a vazbu na obrys zruší – jen když se kresba změnila (Hotovo bez úpravy vazbu nechá).
8. **Půdorys:** pás desky po kusech (hranice kusů = tečné body), lamely jako dílce skříně (připomínka
   uživatele 2026-12-17 „nejsou vidět“): kde se kreslí dílce jednotlivě (Studie, podrobná) průřezem každé
   lamely a pás podkladu, kde skříň obrysem (Projekt, Elektro) obalem s čarou líce lamel. Pohled, řez a 3D z těles
   (tětivy po 3°) – lamely za ohybem skryje průmět. Kóta poloměru v půdorysu a editoru v A3d není
   (navazující práce).
9. **IFC:** tělesa ohýbané desky a lamel jdou se skříní jako dosud (IfcFurniture); samostatné
   IfcSystemFurnitureElement podle návrhu RC 9 přijde s dílci v IFC (N4).
10. **Ukázka:** pult jen s pracovní deskou (ostatní dílce korpusu smazané), deska L 3 025 × 1 575 se zaoblením
    R 1 025, čelo 25 za hranou = R 1 000; nohy nejsou (A4). Ukázkový dům ohýbanou desku nemá (jako A3b RC 9).
11. **Mez lamel:** jeden obklad nejvýš 2 000 lamel, rozteč aspoň 1 mm (ochrana 3D a výpisu); víc = víc obkladů.
12. **Vazba na obrys po změně obrysu** (nález A3d-1): hrany se přemapují podle geometrie – rovná hrana = stejná
    přímka a směr, oblouk = nejbližší oblouk se stejným smyslem; beze změny počtu hran pořadí zůstane (změna
    poloměru, rozměru). Zmizí-li sledovaná hrana, čelo / lamely zůstanou na místě s pevnou dráhou a příkaz
    změny obrysu to ohlásí (jako Revit u prvku, jehož hostitelská plocha zmizí).

## A3c – styly čel (náhled `nahledy/a3c`, přepínač `a3c`, ukázka `?ukazka=a3c`)

Model `frontStyles` (SCHEMA +1), `styleId` u pole čela; příkazy `frontStyle.create/update/delete`,
`cabinet.setFrontStyle`, dotaz `frontStyle.list`; UI *Styl čela* v editoru skříně za přepínačem.

### A3c – Rozhodl Code (k potvrzení)

1. Styly jsou v `model.frontStyles` (položka knihovny `bim-light-styly-cel`, foundation 21); `styleId` je na
   poli čela (dvířka, pár, zásuvky) a platí pro všechna jeho čela.
2. Styl má přednost před prosklením E4c; `cabinet.setFrontStyle` a `cabinet.setGlazing` se navzájem ruší.
3. Prosklení E4c se počítá jako rovnocenný styl (rám tupý bez čepu s výplní sklo / celoskleněné) – výpis, 3D
   i kresba stejné jako dřív; uložené prosklení se nepřevádí (vývojová fáze), převod až s odstraněním E4c.
4. Pokos = vlysy jako lichoběžníkové hranoly (bez ořezu šikminou); tupý spoj = vodorovný vlys mezi svislými
   + 2 × čep.
5. Výplň v drážce 8 mm (otvor + 2 × 8); lamely svisle, rozmístěné na střed otvoru.
6. Plný styl s materiálem nahradí materiál role čela; vlysy z materiálu stylu (šablony dub: Dub masiv, výplň
   MDF dýha dub – nové materiály knihovny).
7. Profil vlysu je ve výpisu („profil …“) a od 26. 12. 2026 i v řezu, čele a 3D („Skutečné tvary profilů
   a kování“); šablony profil nepřipojují, jde zadat `profileId` / `profileTemplate`.
8. Styl používaný čely nejde smazat; vlysy, které se do čela nevejdou, příkaz odmítne.
9. Materiál skla stylu se řídí druhem skla. `cabinet.setFrontStyle › template` použije styl projektu ze
   stejné šablony, jinak ho založí (jeden krok Zpět).
10. Později: přenos stylů vložením / .bimmod (A5).

## A1 – řídicí kóty, tah hran, Na plochu (schváleno 2026-12-15, zapnuto)

**Schváleno uživatelem 2026-12-15** („jinak vše OK“ po druhém kole připomínek): Rozhodl Code 1–15 potvrzeny,
přepínač `atyp-a1` zapnut natrvalo, náhled `nahledy/atyp-a1` smazán. Další na řadě A2.

Formát dat se mění (`CabinetDim.anchors`, `CabinetDim.locked`) → SCHEMA 108 → 109, krok migrace bez
převodu (vývojová fáze). Ukázka `?flags=atyp-a1&ukazka=atyp-a1`, nápověda `prvky/nabytek.md` › Atyp.
Testy jádra `cabinet/atyp-a1.test.ts`, `cabinet/atyp-a1-view.test.ts`, scénář AI `ai/scenario-atyp-a1.test.ts`,
ukázka `samples/atyp-a1-sample.test.ts`, e2e `apps/web/e2e/atyp-a1.spec.ts`.

Připomínky uživatele k náhledu (2026-12-15, opraveno v A1, schvaluje se celé najednou): 1 dílec s otvorem
bez švů v pohledu, řezu a půdorysu (`cabinet/board-cutout-view.test.ts`); 2 kóty k hranám otvoru, rozměr
dílce a otvoru přepisem (`cabinet/atyp-a1-cutout-dims.test.ts`); 3 značka přichycení, obrys a hrana
(`editor-snap.ts`); 4 klik na kótovací čáru vybere, Delete smaže; 5 ikona Vybrat, Esc kdekoli v okně
editoru; 6 nabídka u čísla kóty uvnitř okna (`menu-place.test.ts`). E2e `apps/web/e2e/atyp-a1-pripominky.spec.ts`.

Druhé kolo připomínek (2026-12-15): přitažené dílce jdou s posunutým lícem (`cabinet/board-attach.ts`,
test `cabinet/board-attach.test.ts`, krok ve scénáři AI), výběr dílce klikem ve 3D editoru
(`editor-3d-pick.ts`, e2e `atyp-a1-pripominky.spec.ts`).

**Navazující práce (výběr dílce ve 3D modelu):** 3D okno projektu má skříň jako jeden prvek; výběr dílce
tam = tělesa po dílcích s id `skříň#dílec`, druhý klik / Tab z výběru skříně na dílec (jako přepínání
výběru ve 3D, skupiny-rozbor 19), zvýraznění dílce a panel dílce v info boxu. Odhad: funkce na ~1 den.

**Navazující práce (bod 5 „všude“):** půdorys a výkres obkladu už Esc → Výběr mají (`keys/key-table.ts`).
Ostatní editory (okno, typy, výkres) mají každý vlastní nástroje – sjednotit přes službu `interaction`
je samostatná práce, ne jedno místo.

### Akceptační list (z návrhu kap. 5 A1)

1. Kóta od levého boku k levé hraně police (čelo) se drží police po posunu tahem (+100 → 218).
2. Vybraná police, číslo kóty → 450: police se posune, bok stojí; jeden krok Zpět.
3. Kóta bok – příčka, vybraná příčka, nové číslo → změní se šířka přihrádky, příčka bez zámku.
4. Zamčená kóta mezi policemi: posun spodní posune i horní; zamčený úsek nejde přepsat; kruh zámků = hláška
   a nic se nezmění.
5. Smazaná police → kóta k ní zmizí; kóta k volnému bodu zůstane.
6. AI: `cabinet.setDimValue { cabinetId, dimId, segment: 0, value: 450, move: "d7" }` = stejný výsledek;
   dotaz `cabinet.dims` (úseky, odkazy konců, zámek).
7. Vybraná police, tah úchopu pravé hrany k příčce → přichytí se na líc (popisek „líc · délka …“).
8. Alt = bez přichycení po 1 mm; číslo během tahu = posun o přesnou délku (služba tahu RK2).
9. ~~Tah hrany ve 3D náhledu editoru~~ – odloženo (Rozhodl Code 7).
10. Na plochu › Rozdělit, klik na bočnici ve výšce 1 200 → dva dílce 0–1 200 a 1 200–konec.
11. Na plochu › Přidat desku, klik na bočnici → police od bočnice k nejbližší příčce, tloušťka role police.
12. Na plochu › Otvor, klik na záda → obdélníkový výřez 100 × 60 na místě kliku, rozměr pak v info boxu.

### Rozhodl Code (k potvrzení)

1. **Odkaz kóty = hrana kvádru dílce** (`x0`…`z1` v lokální soustavě skříně). Souřadnice podél kóty se bere
   z hrany, napříč z uloženého bodu sevřeného do rozsahu dílce (vynášecí čára zůstane u dílce).
2. **Nástroj Kóta s přepínačem** dá odkaz bodu přichycenému k hraně dílce (přednost má dílec, ke kterému se
   bod přichytil); AI `attach: true` najde hrany sama (při shodném líci přednost menší dílec – police před
   bokem).
3. **Zámek dotahují** přepis kóty, `cabinet.setBoard` (tah police, desky, info box) a `cabinet.setBoardEdge`.
   Změna velikosti přihrádky tahem příčky zámky nedotahuje (přestavba hýbe mnoha dílci najednou). Dotažený
   dílec se posune a zamkne.
4. **Úsek řetězu** = pořadí podél kóty zleva / zdola (index 0 první); zámek se ukládá po úsecích.
5. **Přidat desku:** nová deska má střed tloušťky v místě kliku, plocha hostitele = strana dovnitř skříně;
   hloubka podle hostitele a protějšku, zkrácená o záda / dvířka; bez protějšku 400 mm. Role: na bok, záda
   police pevná, na dno / strop příčka.
6. **Rozdělit:** čára kolmo na delší stranu dílce v pohledu, Shift = druhý směr; první díl si nechá id
   (vygenerovaný se zamkne), druhý je ruční „<název> 2“; výřezy podle polohy středu, kování zůstane na prvním.
7. **3D náhled editoru** (tah hrany po ose, Na plochu paprskem) v A1 není – pohledy čelo / řez / půdorys
   pokrývají vše; 3D přijde s A3 (editor dílce z obrysu), pokud ho uživatel bude chtít dřív, samostatně.
8. **Číslo při tahu hrany** = posun hrany o délku (jednotné chování služby tahu); délku dílce ukazuje popisek
   a přesnou délku zadá kóta nebo Rozměry.
9. **Zámek váže jen dílce** – úsek s koncem u otvoru zamknout nejde (otvor se hýbe s dílcem sám).
10. **Rozměr přepisem** – úsek s oběma konci u jednoho dílce / otvoru mění jeho rozměr, levý / spodní konec
    stojí (Revit: pevný začátek, kóta táhne konec). Natočený výřez (ne po 90°) a výřez předmětu se nekótují.
11. **Výběr kóty klikem jen na kótovací čáru** – vynášecí čáry vedou přes dílce, klik tam vybírá dílec.
12. **Přichycení v pořadí roh → střed hrany → hrana** (dílec i otvor), značka čtvereček s popiskem podle
    standardu 2.11; obrys světle, hrana výrazně.
13. **Kóty k otvoru po rozdělení dílce** jdou s otvorem do poloviny, kam otvor připadl.
14. **Přitažené dílce** – líc dílce = plocha kolmá na jeho tloušťku; dílec, jehož hrana (ne líc) na ní
    leží (±0,5 mm, překryv v ostatních osách), posune tu hranu s ním, protější stojí (Revit: připojené
    prvky, Archicad: napojení). Platí pro `cabinet.setBoard` (tah, info box), `setBoardEdge`,
    `setDimValue` a `setSpaceSize` (tah příčky); ruční a zamčené dílce, vygenerované bez zámku řeší
    generátor (natažený vygenerovaný dílec se zamkne). Výřezy zůstanou na místě ve skříni. Kratší než
    50 mm = hláška, nic se nezmění. Tah hrany police příčku nehýbe (hýbe se hrana, ne líc). Změna
    rozměrů korpusu (`setCorpus`) dílce nenatahuje. Otvor, který by po zkrácení vyšel z dílce = hláška.
    Hlídá se jen natažená osa. Platí v jádře bez přepínače (jádro přepínače nezná) – proto je A1 v náhledu.
15. **Výběr ve 3D editoru** – paprsek prohlížeče jako ve 3D okně projektu; klik do 4 px vybere, tažení
    otáčí. Úchopy hran ve 3D nejsou (Rozhodl Code 7), tah hran zůstává v čele, řezu a půdorysu.

## A2 – šatní tyče a nezávislá čela (schváleno 2026-12-15, zapnuto)

**Schváleno uživatelem 2026-12-15** („jinak OK“ s připomínkou ke značce zásuvky v půdorysu, opraveno –
Rozhodl Code 9): Rozhodl Code 1–9 potvrzeny, přepínač `atyp-a2` zapnut natrvalo, náhled `nahledy/atyp-a2`
smazán. Další na řadě A3.

Formát dat se mění (`CabinetSpace.rails` místo `rail`, `Cabinet.fronts`) → SCHEMA 109 → 110, krok migrace bez
převodu (vývojová fáze). Ukázka `?ukazka=atyp-a2`, nápověda `prvky/nabytek.md` ›
Atyp: šatní tyče a nezávislá čela. Testy jádra `cabinet/atyp-a2.test.ts`, `cabinet/atyp-a2-fronts.test.ts`,
scénář AI `ai/scenario-atyp-a2.test.ts`, ukázka `samples/atyp-a2-sample.test.ts`, e2e
`apps/web/e2e/atyp-a2.spec.ts`. Příkazy `cabinet.setRails`, `cabinet.setFrontsIndependent`,
`cabinet.splitFront`, `cabinet.mergeFront`, `cabinet.setFrontSize`, `cabinet.setFront`; dotazy
`cabinet.fronts`, `cabinet.spaces` (tyče s výškou od spodku i nad podlahou a délkou).

### Akceptační list (z návrhu kap. 5 A2)

1. Přihrádka se dvěma pevnými tyčemi 1 000 a 2 000 nad podlahou; tah tyče po 10 mm, přichytí se k 1 000 /
   1 700 / 2 000, popisek „osa … nad podlahou“; jeden krok Zpět.
2. Řídicí kóta k ose tyče: přepis čísla posune tyč.
3. Výsuvná tyč v hloubce 600 → délka 450, kolmo ke dvířkům pod horní deskou.
4. Výpis kování: „Šatní tyč ovál 30 × 15, délka L mm (2 držáky)“ a „Výsuvná šatní tyč, délka L mm“.
5. Zapnutí nezávislých čel zkopíruje dnešní čela; rozdělit na 3 dvířka nahoře přes přihrádky 600 + 400 →
   hlášky „pant na příčce chybí“ / „dvířka přes příčku“, nic se nezablokuje.
6. Zásuvky přes 2 přihrádky → hláška, výsuv podle přihrádky s největším překryvem.
7. Tah hrany čela nebo přepis kóty posune spáru, soused se zmenší; pod 50 mm hláška.
8. Pant strana, druh pantu, úchytka, prosklení fungují i u nezávislých čel; vypnutí vrátí čela přihrádek.
9. AI: stejné výsledky příkazy z registru, dotaz `cabinet.fronts` (buňky, dělení, hlášky).

### Rozhodl Code (k potvrzení)

1. **Délka výsuvné tyče** = hloubka korpusu − 100, dolů po 50 mm, 250–550 (katalogové délky výsuvů);
   pod 250 tyč nevznikne. Výsuvná je vždy pod horní deskou přihrádky, výšku nemá; víc výsuvných v jedné
   přihrádce se rozloží rovnoměrně po šířce.
2. **Další pevná tyč bez výšky** = 900 mm pod nejnižší stávající (obvyklé dvojité věšení).
3. **Id tyče** `rail:<přihrádka>:<tyč>`; řídicí kóta k ose tyče (`axis`). Zámek kót tyče neváže.
4. **Rozdělení přihrádky na řádky** nechá tyče jen v horní části.
5. **Čela nezávislá** mají vlastní mřížku a klíče dílců `face:`; korpus a vnitřek dál podle přihrádek.
   Box zásuvek patří přihrádce s největším překryvem, ta pak nemá police.
6. **Pant na příčce** se hledá s tolerancí 4 mm; dvířka bez boku / příčky za hranou závěsu = hláška.
7. **Tah hrany / kóta na čele** posune spáru mezi čely (soused se změní), zámek kót čela neváže.
8. Přepínač se jmenuje `atyp-a2` (v návrhu pracovně `atyp-cela`), tyče i čela pod jedním. Ukázkový dům
   dostal druhou tyč ve skříni A1, nezávislá čela jen ukázka `atyp-a2`.
9. **Značka zásuvky v půdorysu** (připomínka uživatele 2026-12-15, obrázek): čárkovaný obdélník vysunutí před
   čelem v šířce čela, hloubka 25 % hloubky korpusu (volba položky `cabinet.drawerOpening › share`), šipka ze
   středu čela ven s otevřeným hrotem (položka `cabinet.drawerArrow`, tenké plné pero 1) – kreslí se jako
   otevírání dvířek ve všech stylech a podrobnostech; zásuvky nad sebou = jedna značka. Oblouk dvířek u čela
   zásuvky odpadl. Test `cabinet/drawer-plan-mark.test.ts`.

### A2 – skutečný tvar šatní tyče (připomínka uživatele 2026-12-25; schváleno uživatelem 26. 12. 2026)

Akceptační list (testy `cabinet/rail-shape.test.ts`, web `view-shapes.test.ts`, IFC `furniture-parts.test.ts`):
1. výchozí tyč ovál 15 × 30 v řezu, pohledu, 3D i IFC; 2. profil z knihovny přesně svým obrysem (i dutý
a nesouměrný), úprava hned všude; 3. čelo a půdorys obrysové hrany a držáky; 4. řez z kovu přes funkci
grafiky; 5. výsuvná = lišta, vodicí tyč, čela výsuvu; 6. výběr, tah, kóty, náraz a výpis beze změny.

Rozhodl Code: tvar se čte živě z profilu projektu (kopie v tyči drží jméno a rozměr), formát dat se nemění.
Průřez: x profilu do hloubky skříně, na výšku střed obalu = osa tyče. Držák = ovál s přesahem 8 mm (u profilu nad 32 mm čtvrtina jeho menší strany), tl. 5 mm,
u desky seříznutý. Tyč má materiál Ocel (jinak první kov projektu); šrafu v řezu dá jen styl, který ji má
u nábytku zapnutou (výchozí styly nábytek nešrafují). Obrys s odchylkou do 0,05 mm, ať je tah plynulý. Náraz se
hlídá podle obalu tyče.

Stejné zjednodušení jinde je opravené v další části.

### Skutečné tvary profilů a kování (náhled `nahledy/tvary-profilu`, ukázka `?ukazka=tvary-profilu`)

Skutečné tvary schváleny uživatelem 26. 12. 2026.

Akceptační list (testy `cabinet/real-shapes.test.ts`, `cabinet/real-shapes-hardware.test.ts`,
`samples/tvary-profilu-sample.test.ts`, IFC `furniture-parts.test.ts`): 1. dutý profil nohy, lubu, lišty a lamely (jekl, trubka) má v řezu, 3D a IFC stěnu
i dutinu, L a U svůj průřez i v půdorysu; 2. vlysy čela s profilem se v řezu a 3D kreslí profilem, v čele je
vidět jeho hrana, bez profilu beze změny; 3. úchytky, háčky, věšáková lišta, kolečka a nožky mají tvar výrobku
v dosavadním obalu, madlo od AI má přednost; 4. hrubá podrobnost zůstane čistá; 5. ukázka se všemi tvary;
6. náraz, tah, kóty a výpis beze změny.

Rozhodl Code (k potvrzení):
1. **Základ společný s tyčí:** průřezy `shape-section.ts`, tažení a soustružený tvar `shape-pieces.ts`; každý
   kus nese i zjednodušené těleso (`bulk`), podle kterého se hlídá náraz. Formát dat se nemění.
2. **Podrobnost:** nová položka `cabinet.viewShapes` (pohled a řez od střední podrobnosti) a `cabinet.hardware`
   (půdorys jen v jemné). Hrubá = kování jen vnějším obrysem, profily a vlysy plným obalem;
   stejně zjednodušené jsou zakryté (čárkované) hrany v každé podrobnosti.
3. **Vlys:** x profilu od vnější hrany čela k výplni, y od zad k líci; profil se protáhne na šířku vlysu
   a tloušťku čela jako profil hrany (co tak protáhnout nejde, zůstane obdélník). Tupý spoj = vodorovný vlys
   vybraný podle svislého (protiprofil), pokos = šikmý konec. Výplň sahá do drážky, nejvýš 8 mm; do drážky užší
   než výplň nesahá. Vlys seříznutý šikminou hranu profilu nekreslí.
4. **Tvary kování:** madlo = tyč Ø 12 na dvou nožkách Ø 9; knoflík = krček a zaoblená hlava; úchytková lišta =
   hliníkové L 2,5 mm přes horní hranu; háček = destička a pásovina do J; věšáková lišta = pás s háčky po 150 mm;
   kolečko = destička, otočná hlava, vidlice, kolo 2/3 výšky, nejvýš Ø 50 (vyšší kolečko má
   delší čep, protože obal pro náraz je pevný); nožka = talířek, dřík, příruba.
5. **Obloukové madlo** knihovna jako samostatný druh nemá (nový druh = změna šablon předmětů); v ukázce je
   šablona z profilu po dráze. Oblouk z více kusů má v pohledu jeden obrys.
6. **Půdorys:** kování pod deskou čárkovaně, u kolečka i kolo. V hrubé a střední podrobnosti ne, jako dřív.
7. **Zůstává zjednodušené:** konzole a trny polic, úchyt zrcadla, pojezdy posuvných dveří, předměty ze šablon
   s dutým profilem po dráze (plné), rektifikační nožky soklu (válec), schematické obrázky skříně v panelu a nabídkách.

## A3b – dílce z obrysu, profil hrany, profilové dílce (schváleno a zapnuto 2026-12-16, ukázka `?ukazka=a3b`)

Uživatel 2026-12-16: „schvaluji“ (včetně rozšíření o lištu po dráze z Editoru 2D); přepínač `a3b` zapnut natrvalo.

Body 1 a 6 kapitoly A3 (editor profilu, šatní tyč) hotové v ED5, bod 5 (styly čel) = A3c. Formát dat se mění
(`Board.outline`, `Board.outlineBlockId`, `Board.edgeProfiles`, `Cabinet.profileParts`, účel bloku
`boardOutline`, dráha lišty `arcs` / `closed` / `plane` / `pathBlockId`, účel bloku `profilePath`) → SCHEMA
115 → 116 bez převodu. Ukázka `?flags=a3b&ukazka=a3b`, nápověda `prvky/nabytek.md`
› Atyp: tvarované dílce, profil hrany a lišty. Testy jádra `cabinet/atyp-a3b.test.ts`, scénář AI
`ai/scenario-atyp-a3b.test.ts`, ukázka `samples/atyp-a3b-sample.test.ts`, e2e `apps/web/e2e/atyp-a3b.spec.ts`.
Příkazy `cabinet.setBoardOutline`, `cabinet.editBoardOutline`, `cabinet.applyBoardOutline`,
`cabinet.setEdgeProfile`, `cabinet.addProfilePart`, `cabinet.setProfilePart`, `cabinet.deleteProfilePart`;
dotaz `cabinet.boardEdges`; šablony profilů `hrana-r3`, `sokl-tvarovany`.

### Akceptační list (návrh kap. 5 A3 body 2–4, 8)

1. Bočnice › Upravit obrys… otevře obrys v okně Editoru 2D (všechny nástroje, hladiny, kóty, úchopy F3);
   oblouk R 200 na horním rohu → řez, pohled, 3D i výpis (obalový rozměr + „tvar dle výkresu“). Chyba
   obrysu nechá okno otevřené s hláškou, dílec se nezmění.
2. Profil hrany R3 (Knihovna 2D › Profily, šablona Hrana R3) na přední hraně police → v řezu zaoblená hrana,
   ve výpisu „hrana: R3 (přední)“.
3. Profilový dílec: lišta z profilu „sokl tvarovaný“ po levém boku, čele a pravém boku, v rozích pokos;
   výpis po kusech s délkou na dlouhé straně.
4. AI: každá akce příkaz z registru, dotaz `cabinet.boardEdges`, krok ve scénáři AI.
5. (rozšíření na pokyn uživatele 2026-12-16) Lišta po dráze z Editoru 2D: Nakreslit dráhu… otevře blok Dráha
   lišty; čáry, oblouky, křivka, otevřená i uzavřená, v půdorysu, na čele nebo na boku. Rohy s pokosem,
   oblouky plynule; výpis rozvinutou délkou a „tvar dle výkresu“; 3D, řez, půdorys po křivce. AI
   `cabinet.addProfilePart` › path + arcs / blockId, `cabinet.editProfilePath`, `cabinet.applyProfilePath`.
   Ukázka: recepce R1 s deskou se zaobleným čelem, boční hrany R3 a ozdobná lišta po oblouku.

### Rozhodl Code (k potvrzení)

1. **Obrys v okně Editoru 2D** = blok účelu *Obrys dílce* (mm modelu, bod vložení = roh dílce, x po délce,
   y po šířce). Hotovo spustí `cabinet.applyBoardOutline` v témže kroku Zpět (jako profil ED5 RC 51);
   s chybou okno zůstane, *Zavřít bez použití* nechá dílec v předchozím tvaru. Blok je jen pracovní kresba
   (data nese dílec): další Upravit obrys kresbu nechá, odpovídá-li dílci, jinak ji překreslí. Samostatně ho
   smazat, přejmenovat ani kopírovat nejde; v Knihovně 2D není.
2. **Rozměr tvarovaného dílce** = obalový obdélník obrysu, roh dílce se posune o začátek obalu. Tah hrany
   a přestavba obrys protáhnou jako Stretch (body za středem obalu se posunou). Vygenerovaný dílec se po
   změně tvaru nebo profilu hrany zamkne (přestavba ho nepřepíše).
3. **Půdorys**: vodorovný tvarovaný dílec se kreslí obrysem, svislé obdélníkem (shora vypadají stejně);
   profilový dílec obalem každého kusu. Řez, pohled a 3D jdou z těles (konvexní kusy, bez švů).
4. **Profil hrany = pás hrany**: obal profilu x0 napojení na desku, x1 líc hrany, y přes tloušťku; jiná
   tloušťka desky profil protáhne (body nad středem). Jen přímé hrany; hloubka nejvýš polovina dílce.
5. **Roh dvou profilovaných hran = pokos**, u neprofilované sousední hrany končí pás po ní. Nový obrys nechá
   profil na hraně na stejné přímce (seříznutý roh ji jen zkrátí), zaniklá hrana profil ztratí.
6. **Profilové dílce zvlášť** v `Cabinet.profileParts` (návrh kap. 4 je měl v `boards`): desky mají
   kvádrovou logiku kót, tahu, přichycení a přihrádek. Výběr klikem v pohledu zatím není – seznam, Smazat
   a + Lišta jsou v panelu skříně bez výběru dílce; dráhu bodů zadá AI (`path`).
7. **Poloha profilu na dráze**: x profilu vpravo od směru dráhy, y nahoru, bod vložení na dráze. Kolem
   skříně levý bok zezadu dopředu → čelo → pravý bok dozadu po obalu dílců ve výšce z (lišta vně). Jen
   pokos; tupý spoj přijde s rámem stolu (A4).
8. **Výpis lišty** (truhlářská praxe): každý kus řádek, délka na dlouhé straně pokosu, šířka × tloušťka
   = obal profilu, poznámka „profil …; pokos 45° / 45°“.
9. **Ukázkový dům** tvarované dílce nemá (jako ED5 RC 56 – profily odkazují na bloky Editoru 2D); ukázka
   je `?ukazka=a3b`. Profil hrany a lišta čtou tvar profilu živě; používaný profil smazat nejde (`usedBy`).
10. **Dráha lišty = body + oblouky** (`path` + `arcs`, vyboulení jako obrys, `closed`) v rovině `plane`:
    půdorys, čelo, levý / pravý bok, vždy při pohledu zvenku. Volná křivka Editoru 2D je už uložená jako
    křivka z oblouků (ED3), takže se ukládá beze ztráty. Pro tělesa se oblouk rozloží na tětivy po 3°
    (odchylka u R 500 pod 0,2 mm).
11. **Natočení profilu po dráze**: x profilu vpravo od směru dráhy v rovině, y k divákovi roviny (půdorys
    nahoru – jako dosud, čelo dopředu, bok ven); `roll` dál otáčí kolem dráhy. Dráha z okna Editoru 2D je
    pracovní blok Dráha lišty (jako obrys dílce, Rozhodl Code 1); poloha roviny (výška, líc čela / boku)
    zůstává z dosavadní dráhy. Jiná rovina začne výchozí vodorovnou čarou po čele / boku.
12. **Kus lišty** = úseky mezi ostrými lomy (tečny se liší o víc než 1°): po oblouku a křivce plynule (bez
    švu), v lomu pokos (rovina půlí úhel). Uzavřená dráha bez lomu = prstenec („uzavřená“).
13. **Výpis**: délka kusu rozvinutá po dráze na dlouhé straně profilu; kus s obloukem „tvar dle výkresu“.
    Půdorys: lišta v půdorysné rovině pásem mezi krajními čarami (tvar oblouku), ve svislé obalem kusu.
    Profil hrany zůstává jen na přímých hranách; hranu po oblouku řeší lišta po stejné dráze (nákližek).

### Rozhodl Code – drobnosti z testů nábytku přes MCP (2026-12-17)

- **Výšky korpusů zásuvek** (148 / 166 / 132 / 150 při čelech 206,3) jsou záměr: korpus = výška čela − 40 mm
  (10 dole, 30 nahoře; 166), ale ořízne se světlostí přihrádky (dno korpusu skříně, police). Čela jsou celá,
  korpus jen v dosahu výsuvu.
- Hrana ABS dílce následuje dekor (přebarvení čel změní „ABS 2 mm dub“ na „… bílá“); dekor lamel s vlastním
  materiálem se jmenuje podle materiálu. Společná pracovní deska je ve výpisu `cabinet.parts › worktops`
  u každé její skříně (ne jako řádek dílců).

### Rozhodl Code – mezery z testu pult recepce přes MCP (2026-12-18, ukázka `?ukazka=pult-2v`)

- **Kování čel ve výpisu:** závěsy dvířek podle výšky (jako u skla, `hingeCount`; celoskleněná dvířka mají
  vlastní řádek), výsuvy po párech podle délky – „Výsuv zásuvky L mm (pár)“, „Výsuv police L mm (pár)“.
- **Kolize nábytku** (`cabinet.check`, `model.check`, findings v zápisech AI): skříň × stěna a skříň × skříň
  na témže podlaží s tolerancí 2 mm; horní skříň nad spodní není kolize (výškové pásy se nepřekrývají).
  Oprava posune skříň ven o hloubku překryvu (`cabinet.update › position`).
- **Rovina pohledu A atypu** stojí před lícem zdi před čelem: 100 mm od líce, při užší mezeře v její půlce;
  bez zdi 900 před čelem jako dřív.
- **Pult o dvou výškách = jeden prvek** (jako „transaction top“ pultu v Revitu / Archicadu): návštěvnická
  deska je dílec `cover` téže skříně (`cabinet.addLedge`), obrys pás podél vybraných hran pracovní desky
  (i oblouk); výchozí horní líc 1 100, hloubka 300, přesah 50 přes čelo, tloušťka 25. Obrys se počítá při
  vložení, změnu pracovní desky nesleduje (smazat a vložit znovu). Čelo pod ni zvedne
  `cabinet.setBentBoard › height`. Formát dat beze změny, přepínač není (jen příkaz AI a ukázka).
- **Výsuvná police přímo v přihrádce:** `cabinet.setSpace › pullOuts` (0–8) – spodní police přihrádky na
  výsuvech, bez pevné police; deska užší o 2 × 13 (výsuvy), hloubka = délka výsuvu po 50 (250–650); bez
  kolíků. Ve výpisu „police výsuvná“. `SCHEMA_VERSION` 122.
- **Dělení přihrádky bez pevné police** = `cabinet.splitSpace › frontOnly` (existovalo, AI ho nenašla):
  popis příkazu teď říká, že tak vznikne zásuvka nad dvířky / otevřenou policí bez desky.

### Rozhodl Code – mezery z druhého testu recepce (2026-12-18)

- **Kolize skříň × skříň po tělesech dílců:** dvě skříně kolidují, jen když se protnou tělesa jejich dílců
  (ne obalové kvádry); skříňka pod deskou stolu nebo pultu kolize není. Oprava = nejmenší posun ze čtyř
  směrů, po kterém se dílce nedotýkají.
- **Ohýbaná deska ve výpisu:** dekor a hrana podle jejího vlastního materiálu (jako rovný dílec), ne podle
  korpusu.
- **Značky řezů:** velikost dál podle měřítka (výška popisu × měřítko, základ 29). Překrývají-li se
  písmena značek řezů skoro na jedné přímce, posune se ozdoba konce po přímce řezu ven a k řezu ji vede
  tenká odkazová čára (jako v Revitu / Archicadu).
- **Přesah horní desky pultu do strany:** `cabinet.addLedge › overhangStart / overhangEnd` (mm, výchozí 0)
  prodlouží pás na začátku / konci po tečně; záporná hodnota pás zkrátí (ustoupí). Popis příkazu má slova
  „recepční pult, horní deska pultu“.
- **Zaoblená bočnice = obrys svislého dílce** (`cabinet.setBoardOutline`, x po hloubce, y po výšce); jádro to
  umělo, chyběl jen popis pro AI.
- **Radiátor a tiskárna** jsou šablony předmětů (knihovna volného nábytku, ne skříň): radiátor deskový =
  zařizovací předmět IfcSpaceHeater.RADIATOR (odstup od stěny 40, spodek 150 mm), tiskárna kancelářská =
  doplněk IfcCommunicationsAppliance.PRINTER (450 × 420 × 380). Do přihrádky skříně se nevkládají
  (to jen spotřebiče s nikou); na výsuvnou polici ji AI postaví zadáním `elevation`.

### Rozhodl Code – lavice, pult a doplňky na bok (2026-12-26, ukázka `?ukazka=lavice-pult`)

Jádro pro etapy 3, 4 a 6 menu nábytku (`docs/kontrola-menu.md` 5). Formát dat beze změny.

- **Strana doplňku** (`cabinet.addFitting › side`): háčky, lišta a úchyty zrcadla na ploše front / back / left / right,
  konzole a trny za kteroukoli hranou police. Bez `side` deska po čele vpředu, bok dovnitř kusu, police vzadu.
  Na boku a příčce je `x` vzdálenost od čela; řada bez rozteče se na úzký bok stáhne. Zrcadlo s úchyty a polička
  s konzolemi = `cabinet.addAccessory`.
- **Půdorys a náraz** doplňku jen se zadanou stranou nebo na boku; kování na čele bez strany se v půdorysu dál
  nekreslí a nehlídá. Háčky na dvířkách se ve 3D otevírají s nimi.
- **Lavice** (`bench`): sed 450 i s pěnou 60, opěrák do 900, pole skříňky do 900 mm, výchozí vzor svislé kanály. Skříňka
  otevřená, zásuvky nebo dvířka; **výklopný sedák jádro neumí**.
- **Recepční pult** (`counter`): práce 750, zvýšená deska 1100 × 300 s přesahem 50, čelní deska k návštěvníkovi, vlevo
  skříňka 450 se třemi zásuvkami, zbytek volný na nohy; nejužší 1000. Hloubka = pracovní deska bez čelní desky.
- Sedák, opěrák a desky pultu jsou dílce s klíčem `kit:…`: přepočtou se s korpusem, ručně upravený zůstane.
- **Volná deska** (`top-supports`) na dvou deskových podpěrách s výztuhou a **police na konzolích** (`shelf-wall`):
  jiný rozměr = Stretch (hrany za středem se posunou, tloušťky zůstanou).
- **Tvar desky stolu** drží při změně rozměrů i tloušťky: zaoblení podle rohů (poloměr zůstane), ovál ze čtyř poloměrů
  se spočítá znovu, vlastní obrys Stretch, křivka bez rovné hrany úměrně. Nakreslený obrys desku stolu nezamkne,
  stůl převezme jeho obal. Nohy a podnož se přisunou, aby nečněly ven.
- Ukázkový dům se nemění (pokyn uživatele: ukázky nevylepšovat, co se překreslí).

### Rozhodl Code – nábytek proti vlastnímu výpočtu (2026-12-29, `docs/revize/2026-12-29-zastarale-vysledky.md`)

- Deska vlastního tvaru se při velkém zmenšení, kdy by se body přehodily přes sebe, zmenší poměrně (jinak Stretch jako dosud).
- Návštěvnická deska hlubší, než kolik se kolem rohu vejde, se odmítne; Revit takový obrys také nepřijme.
- Díl s rozsahem od – do vede po zrcadlení pod týmiž kusy; konce se podle potřeby doplní.
