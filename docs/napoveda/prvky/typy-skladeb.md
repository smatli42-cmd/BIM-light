---
id: typy-skladeb
nazev: Typy stěn, desek a střech
oddil: Prvky stavby
poradi: 12
---
**Typ** stěny, desky nebo střechy určuje hlavně **skladbu** – vrstvy materiálů a jejich tloušťky. Změna typu se
projeví na všech jeho kusech v modelu.

## Editor typů s velkým náhledem

*Editor typů ▸ Stěny / Desky / Střechy* má vlevo **seznam typů** s obrázkem a počtem kusů, uprostřed **velký
náhled** a vpravo sekce; zavřené ukazují souhrn. Vyzkoušej na [ukázce typů](ukazka:editor-typu-skladby).

- **Najeď na vrstvu** v seznamu nebo v řezu – zvýrazní se obojí. Kótu v náhledu přepíšeš kliknutím; **Enter**
  zapíše, **Esc** vrátí.
- **Pořadí vrstev:** stěna **zvenku dovnitř**, deska a střecha **shora dolů** – stejně jako v řezu. Příkazy, AI
  a výkaz *Typy stěn* je počítají obráceně, od vnitřní nebo spodní strany (vrstva 0 je uvnitř / dole).
- **Klikni na číslo vrstvy** (nebo na vrstvu v řezu): pod řádkem se ukáže posun, *Rozdělit*, *Kopie*, *Smazat*,
  funkce a další podrobnosti. **Tažením za číslo** vrstvu přesuneš. *Přidat vrstvu* ji dá pod vybranou.
- **Skladbu sdílí víc typů?** Věta pod seznamem to řekne; *Jen pro …* dá typu vlastní kopii.
- **Nový ▾** ukáže vzory jako obrázky. **⋯** typ smaže – použitý nejdřív nahradíš jiným – nebo vyčistí všechny
  nepoužité typy. *Upravit jen kopii…* změní jen kusy, které máš v modelu vybrané.
- **Ctrl+Z** v okně vrací po jednom kroku.

## Co má který druh

- **Stěna:** *Celá výška* ukazuje prodloužení vrstev nahoře a dole, *Půdorys* referenční čáru – po ní se kreslí
  nové stěny. Stěna s více výškovými pásy (zatím jen přes AI) má nad seznamem přepínač *Pás stěny*.
- **Plochá střecha** (deska druhu *plochá střecha*): pohled *Od vpusti k atice*, **spádová vrstva** s nejmenší
  tloušťkou u vpusti, vytažení hydroizolace a pochozí provoz. Víc na stránce
  [Plochá střecha](napoveda:plocha-strecha).
- **Šikmá střecha:** pohledy *Okap* a *Štít*, přesah, podbití, **čelní prkno** a **okapní žlab**. Délku přesahu
  má každá hrana svou, viz [Přesah střechy](napoveda:presah-strechy). U vrstvy, která v přesahu pokračuje *jen
  krokve*, se pod ní vybírá i materiál krokví.

## Tepelná technika

**U** (součinitel prostupu tepla: čím menší, tím líp konstrukce izoluje) se počítá z tloušťky a λ materiálů. Je
orientační – bez tepelných mostů. Materiál bez λ se nezapočte a editor ho vyjmenuje; λ doplníš v *Materiály…*.
Hodnoty požadované normou program neukazuje, ověř je v platném znění ČSN 73 0540-2.

**Typický postup:** tlustší zateplení jen na severní stěně → vyber ji v modelu → *Editor typů ▸ Stěny* →
*Upravit jen kopii…* → u vrstvy izolace přepiš tloušťku → *Tepelná technika* ukáže nové U.

## Příkazy

<!-- generuje: prikazy Skladba -->
