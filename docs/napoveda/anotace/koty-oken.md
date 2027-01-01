---
id: koty-oken
nazev: Kóty oken a dveří
oddil: Anotace a pohledy
poradi: 10
skupiny: []
---
Okna a dveře se kótují podle **ČSN 01 3420** (výkresy pozemních staveb): kóta šířky otvoru má **nad
kótovací čarou šířku a pod ní výšku** otvoru a za ní v závorce parapet, např. **2 200** nad čarou
a **1 980 (850)** pod ní. Kóty jsou
asociativní: po posunu nebo změně okna se přepočítají samy.

## Co kóta otvoru ukazuje

- **Šířka nad čarou, výška pod čarou** – rozměr stavebního otvoru. U **bezrámového okna** (stěna přes rám) se
  kótuje **nejužší místo** – světlost mezi stěnou, ne šířka za ní, kde sedí rám. Šířka i výška. Zalomené
  a šikmé ostění otvor rozšiřuje, kótuje se stavební otvor.
- **Parapet v závorce** – výška spodní hrany otvoru nad podlahou podlaží (čistá podlaha); jen když je > 0.
- **Dveře** mají v kótě jen šířku stavebního otvoru; výška a průchod jsou v popisce dveří.
- U okna v **obloukové stěně** se kóta měří **po oblouku** líce.
- Zlomek dostane **každá** kóta mezi počátkem a koncem téhož otvoru: z příkazu Okótovat otvory, z kóty
  celé stěny i ručně zadaná kóta k oběma hranám otvoru. Posun čísla kóty posune i text pod čarou. Čísla kót mají mezeru tisíců.

## Písmo a umístění čísla

Čísla kót a ostatní texty výkresu jsou písmem **ISOCPEUR**, číslo leží **1 mm nad kótovací čarou** (na papíře,
v každém měřítku stejně). Mezeru, výšku čísla, zakončení i jednotky mění [Nastavení kót](napoveda:nastaveni-kot). ISOCPEUR se použije, když je nainstalované
v počítači; jinak program vezme přiložené volné písmo osifont (také podle ISO 3098). Výška textu (např. 2,5 mm)
je výška číslic a velkých písmen.

## Jak okótovat

- **Okótovat otvory** – vyber okna a dveře (Shift+klik) a dole v panelu klikni na tlačítko; pro AI
  `dimension.openings`. Vybraná okna a dveře dostanou kótu šířky (otvory jedné stěny
  v jedné řadě), nebo celá stěna řetěz *líc – otvor – pilíř – … – líc*. Řada stojí 600 mm před vnějším
  lícem okna.
- **Okótovat celou stěnu** (`dimension.wholeWall`) – řetěz i celková délka; otvory v řetězu mají i výšku pod čarou.
- **Výškové kóty parapetu a nadpraží** v řezu a pohledu: info box řezu › *Popsat najednou* › **Okótovat
  parapety a nadpraží** (`levelDim.openings`; všechny otvory, které řez protíná nebo jsou v pohledu vidět), nebo
  nástroj Výšková kóta – klik na parapet nebo nadpraží okna.
  Praporek parapetu je nad čarou, nadpraží pod ní; **jde s oknem** – posun okna nebo změna parapetu ho
  posune.

## Osa okna, jádro stěny, střešní okno

Nástroj **Kóta** (D) bere kromě líců a hran i místa, která na výkrese nemají vlastní obrys. Co klik vezme, píše
nápověda dole („Klik vezme: osu otvoru“).

- **Osa okna a dveří** – najeď doprostřed otvoru ve stěně. Kóta drží osu, i když okno posuneš nebo mu změníš šířku.
  Číslo mezi osou a hranou téhož otvoru mění šířku na obě strany.
- **Hranice vrstev ve stěně** (líc zdiva, příčka s přizdívkou) – přibliž si stěnu, až jsou vrstvy zřetelně od sebe, a
  klikni na čáru mezi nimi. Z dálky se bere líc jako dřív. Pohled musí vrstvy kreslit (Projekt ano, Studie ne). Po změně
  skladby kóta drží svou vrstvu; když vrstva zmizí, kóta zmizí s ní a program to napíše.
- **Střešní okno** – klikni na rám nebo na osu okna: kóta měří **rozměr okna** (780). Stavební otvor ve střeše je
  o spáru větší (830) a jde okótovat při velkém přiblížení, kdy se od rámu oddělí.
- **Řada kót** se posouvá celá: táhni kteroukoli její kótu. S **Altem** se posune jen ta jedna a z řady vystoupí.

Pro AI: `dimension.targets` vypíše kótovatelná místa stěny nebo střešního okna, `dimension.create` a
`dimension.createSet` je berou, `dimension.place` posune řadu (`detach` jen jednu kótu). Vyzkoušej na
[ukázce kót na osu](ukazka:koty-osy).

## Zobrazení – položky sady

Co se ukazuje, je volba **sady** – panel **Vrstvy** → nabídka vedle výběru kombinace → **Nastavení zobrazení…** › „Kóty oken a dveří“
(sloupec *Tento pohled* = změna jen v pohledu, **Uložit jako novou sadu…** z ní udělá sadu), pro AI `style.setParts` / `view.setParts` a dotaz `style.parts`:

| Položka | Studie | Projekt |
| --- | --- | --- |
| výška otvoru pod čarou | ano | ano |
| parapet v závorce | ne | ano |
| výškové kóty otvorů v řezu a pohledu | ne | ano |

**Typický postup:** vyber stěnu → Okótovat celou stěnu → otevři pohled fasády → `levelDim.openings` →
posuň okno a sleduj, jak jdou kóty s ním. Vyzkoušej na [ukázce kót oken](ukazka:koty-oken); souvisí
[Okna a dveře](napoveda:okna-dvere).
