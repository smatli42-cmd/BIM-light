---
id: nabytek-panel
nazev: Nábytek – panel Přidat a Nastavit
oddil: Prvky stavby
poradi: 45
---
Nový levý panel editoru nábytku. Zatím se zapíná adresou s `?flags=nabytek-menu`. Vyzkoušej ve scéně
[Levý panel nábytku](ukazka:menu-nabytku): dvojklik na skříň otevře editor.

## Přidat

- Přehled má **dvanáct skupin** s obrázky: Vnitřek, Čela, Vzhled čel, Úchytky, Desky a tvary, Čalounění, Doplňky,
  Vestavby, Sokl a nohy, Lišty a šikmina, Díly z AI, Šablony a atypy. Stůl má vlastní skupiny (Deska stolu, Podnož,
  Doplňky desky).
- Klik na skupinu ji otevře místo přehledu, šipka vlevo nahoře vrací zpět.
- Pole **Najít funkci** hledá i podle běžného slova: „polštář“ najde čalounění, „madlo“ úchytku, „věšák“ šatní tyč.
- Úzká paleta vlevo má zkratky nejčastějších funkcí, stejné obrázky i chování.
- Rozšíříš-li panel tažením za pravý okraj, zůstane seznam skupin vlevo a otevřená skupina vpravo.

## Obrázek, místo, hotovo

1. Klikni na obrázek (třeba *Příčka*). Nahoře v panelu se ukáže, co nástroj dělá.
2. Najeď do skříně. Pod kurzorem je náhled nové desky a míry po obou stranách.
3. Klikni. Věc se vloží přesně tam, kde byl náhled, je hned vybraná a nástroj skončí.

Druhý klik na stejný obrázek nebo Esc nástroj vypne. Každé vložení je jeden krok Zpět.

- **Police** (pevná i nastavitelná) sedne na výšku kliknutí. Ručně umístěné police srovná *Srovnat police*
  v Nastavit přihrádky.
- **Víc naráz** vloží zvolený počet příček nebo polic a rozdělí přihrádku na stejné díly.
- **Příčka pod polici** stojí jen pod kliknutou policí, **Police v části šířky** jde jen do poloviny přihrádky.
- **Sloučit přihrádky** zruší jen přepážku, na kterou klikneš. Ostatní zůstanou stát.
- **Srovnat na stejné** rozdělí celou řadu přihrádek na stejné šířky nebo výšky.

## Vybraná věc zúží nabídku

Klikni v kresbě na přihrádku nebo díl. Panel nabídne jen to, co k němu patří:

- **přihrádka:** příčka, police, výsuvná police, šatní tyče, čela, vestavby,
- **příčka:** *Deska vlevo*, *Deska vpravo*, *Deska na obě strany*, zdvojení, rozdělení, výřez,
- **police:** příčka pod ni, šatní tyč, konzole, skryté trny,
- **bok:** deska k ploše, výřez, profil hrany,
- **šatní tyč, čelo, čalounění:** panel otevře rovnou *Nastavit*.

*Všechno, co jde přidat* dole výběr zruší a vrátí celý přehled. Koš nahoře díl smaže, křížek zruší výběr.
Esc postupně vypne nástroj, zavře stránku a zruší výběr.

## Čalouněný panel, sedák a díly rukou

Vyzkoušej ve scéně [Čalouněný panel](ukazka:calouneny-panel).

1. **Čalounění › Panel.** Nastav míry, vzor a potah.
2. Najeď na desku v pohledu Čelo, Řez, Půdorys nebo ve 3D. Modře svítí deska, na které panel bude držet, a míry od hran.
3. Klikni. Panel se přichytí na hranu, osu desky a sousední panel.

- **Přesně číslem:** napiš vzdálenost zleva, Tab, vzdálenost shora a Enter. Mezerník otočí o 90°, C nabídne další místo
  k přichycení, Alt přichycení vypne, Esc nástroj ukončí.
- **Deska, na kterou z pohledu nevidíš:** vyber ji v *Na čem drží*. Kresba ji ukáže rozvinutou. Stejně vybereš jinou skříň
  nebo stěnu za kusem.
- **Sedák a opěrák mezi skříně:** klikni do mezery. Šířka se převezme z mezery, výšku sedu nastavíš v poli.
- **Na stěnu za kusem:** *Panel na stěnu* – visí na stěně, ale patří kusu a jde s ním.
- **V sestavě:** editor sestavy má tytéž dlaždice ve skupině *Čalounění a díly*. Sedák a opěrák mezi skříněmi patří
  sestavě; volné skříně program nabídne spojit.

V projektu má panel jen souhrn, *Upravit v editoru* a *Smazat*.

Hotový panel posuneš tažením. V *Nastavit* jsou míry od čtyř hran, úhel, řada a mřížka, *Vyplnit desku*, *Podle osy*
(druhý panel zrcadlově) a *Přesunout jinam*.

**Díly z AI** mají stejné umístění: ozdoba, noha, úchytka nebo podpěra na kteroukoli desku, s otočením, zrcadlením
a počtem pod sebou. *Vyměnit* dá na stejné místo jiný díl.

**Nechat AI vymodelovat…**

1. Vyber, k čemu díl bude, popiš ho a zadej míry.
2. *Zkopírovat zadání* a vlož ho do okna AI, které je připojené k programu (Soubor › Připojit AI). Skicu přilož tam.
3. Hotový díl se v panelu sám ukáže. *Umístit* ho dá do ruky, *Zkopírovat úpravu* pošle AI další přání.

## Nastavit

- **Celý kus:** šířka, výška, hloubka, *Změnit slovy…* a řádky Materiály, Označení a poloha, Kóty a výkres,
  Výpisy, Zámky a smazané díly, Uložit do knihovny.
- **Přihrádka:** světlá šířka a výška. Změna posune příčku nebo pevnou polici, ostatní přihrádky se dopočítají.
  *Rovnoměrná* znamená, že se přihrádka dělí o zbytek s ostatními.
- **Díl:** rozměry, poloha, role, dekor, výřezy a hrany. Ručně upravený díl drží zámek.

Příkazy pro AI: `cabinet.addInside`, `cabinet.equalizeSpaces`, `cabinet.joinSpaces`, `cabinet.setSpaceSize`,
`item.place`, `item.update`, `item.array`, `item.fillFace`, `item.mirrorOnFace`.
Ostatní o skříni: [Nábytek na míru](napoveda:nabytek).
