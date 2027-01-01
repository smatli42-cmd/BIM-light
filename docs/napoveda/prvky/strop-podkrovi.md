---
id: strop-podkrovi
nazev: Strop podkroví a napojení na střechu
oddil: Prvky stavby
poradi: 34
---
**Strop podkroví** je deska s funkcí *Strop podkroví*.
Má stejnou konstrukci jako šikmá střecha, jen bez krytiny a jejího podkladu: výchozí typ **S1 Strop podkroví,
krokve s izolací** = sádrokarton, parozábrana a krokve s tepelnou izolací (vrstvy odspodu jako u střechy R1).
V IFC je to `IfcSlab` FLOOR (nosná vodorovná konstrukce, ne podhled).

Strop se **napojí na střechu** jedním klikem (jako v Archicadu *Spojit / oříznout ke střeše*):

- strop se **prodlouží nebo ořízne** až ke střeše – nakreslit ho stačí zhruba;
- vrstvy **společné** stropu a střeše (porovnávají se odspodu, stejný materiál) se potkají v pokosu a plynule
  přejdou ze stropu do střechy – v řezu **bez dělicí čáry**, izolace i SDK jsou jedna plocha;
- **nad stropem** (k hřebeni a do štítu) pokračují ve střeše jen vrstvy, které strop nemá: pojistná
  hydroizolace, laťování, kontralatě a krytina. Popis skladby střechy nad stropem ukáže jen tyto vrstvy.

Napojení je uložený vztah (strop → střecha a její roviny), ne shoda souřadnic: po změně výšky stropu, sklonu
nebo skladby střechy se vše přepočítá samo.

## Jak na to

1. Nástroj **Deska**, v info boxu typ **S1 Strop podkroví** (nebo v Editoru typů › Desky skupina *Stropy
   podkroví*). Horní hrana k podlaží je výchozí výška podlaží; zadej např. 2200.
2. Nakresli obrys stropu (obdélník mezi štíty stačí).
3. Napoj: nástroj **Spojit prvky** (E) – klik na strop, pak na střechu (pořadí je jedno), v půdorysu, řezu
   i 3D. Nebo vyber strop → info box › **Napojení na střechu** › *Napojit na střechu*.
4. Zrušit napojení: info box stropu › *Zrušit napojení* – strop má zase nakreslený obrys, střecha celou skladbu.

Strop se napojí na všechny šikmé roviny, nad kterými leží (sedlová střecha obě, valbová všechny čtyři). Dva stropy
vedle sebe se ke střeše prodlouží každý svým pruhem a nepřekryjí se. Nad stropem nemá zateplení ani střecha vikýře.
V půdorysu se kreslí nakreslený obrys (ten upravuješ úchyty); prodloužení ke střeše je vidět v řezu, 3D,
výkazu a IFC.

Prodloužení skončí nejdál na líci stěny, která prochází výškou stropu, na sousedním stropě nebo na obrysu
střechy. Střecha přijde o společné vrstvy jen nad stropem: nad stěnou vedle něj zůstane celá skladba a připojená
stěna k ní dosáhne. Stejně je to nad schodištěm, kolem kterého jdou zdi až ke střeše. Otvor ve stropu platí i pro prodlouženou část. Dva stropy stejné skladby na sraz a stejný
materiál stropu a střechy jsou v řezu jedna plocha bez dělicí čáry.

**Příčka vyšší než spodek stropu** z něj vyřízne sádrokarton i izolaci do své výšky, nad ní izolace pokračuje. Po posunu
nebo změně výšky příčky se výřez přepočítá. Stejně vyřízne i vatu mezi stropem a kaslíkem. Jinde v šikmině příčku připoj ke střeše. Desce s podhledem nech funkci *Strop
podkroví*: desku *Nosnou* stěna přeruší v celé tloušťce a kaslík na trám se jí nedrží.

## Typický postup – podkroví se stropem pod hřebenem

1. Podlaží podkroví, sedlová střecha R1 (viz [Podlaží](napoveda:podlazi)).
2. Strop S1 ve výšce 2200 nad podlahou podkroví, Spojit prvky (E): strop → střecha.
3. Otvor pro půdní schody: nástroj Otvor v desce do stropu – vyřízne strop ve 3D, v řezu, výkazu i IFC.
4. Řez podkrovím a popis skladby: pod stropem celá skladba R1, nad stropem jen krytina a podklad, strop S1.

Zkus si to ve scéně [strop napojený na střechu](ukazka:strop-strecha).

## Časté potíže

- *Strop se se střechou nespojil plynule* – společné vrstvy se hledají **odspodu** podle materiálu: první
  vrstva stropu musí mít stejný materiál jako první vrstva střechy (SDK). Bez společných vrstev se strop jen
  ořízne ke spodnímu líci střechy.
<!-- generuje: prikazy Deska -->
