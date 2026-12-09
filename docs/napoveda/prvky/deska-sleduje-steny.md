---
id: deska-sleduje-steny
nazev: Deska sleduje stěny
oddil: Prvky stavby
poradi: 31
skupiny: [Deska]
---
**Každá deska, která se dotýká stěny, se s ní pohybuje při změně rozměru** – podlaha, strop, podhled
i nosná deska, ať vznikla jakkoli (mnohoúhelníkem, obdélníkem, podle stěn). Deska si pamatuje u každé
**hrany** obrysu, ke které stěně patří (*vazba hrany*); když stěnu posunete, změníte její délku, tloušťku
nebo skladbu, hrana jde s ní a sousední hrany se znovu protnou. Platí i pro obloukovou stěnu (hrana je
pak oblouk).

- **Dotyk vazbu jen založí.** Hrana leží rovnoběžně se stěnou na jejím líci, hranici jádra, ose nebo
  uvnitř tloušťky (tolerance 1 mm) a překrývá se s ní po délce aspoň 100 mm; deska a stěna se musí
  dotýkat i ve výšce (nosná deska pod skladbou podlahy nese stěny nad sebou). Dotyk jen v rohu vazbu
  nedělá. Potom už rozhoduje uložená vazba, ne souřadnice.
- **Deska podle místnosti** jde s místností celá (obrys od líce k líci i s ostrovy) – pro každou funkci.
- **Úprava tvaru desky** (bod, kóta, nový obrys) a **posun samotné desky** vazbu nezamykají: vazby se
  určí znovu dotykem. Hrana, která se stěny přestala dotýkat, se uvolní a program na to upozorní.
- **Posun výběru se stěnami:** vyberete-li celou místnost i s deskou, deska jde s ní a vazby drží.
  Vyberete-li desku jen s částí stěn, deska se sama neposune – navázané hrany jdou za svými stěnami.
- **Stěna, která se desky dotkne, ji naváže.** Nakreslíte-li stěnu podél volné hrany, posunete-li ji na
  ni, nebo ji prodloužíte tak, že se s hranou překryje aspoň 100 mm, hrana se na ni naváže (program to
  ohlásí). Tvar desky se nezmění. Hrana, kterou jste odpojili (zámek), se znovu nenaváže.
- **Smazaná stěna** nechá svou hranu v poslední poloze bez vazby; nová stěna na tom místě ji naváže
  zpět. Rozdělená stěna drží hranu oběma částmi; když se části rozjedou, hrana se v místě styku rozdělí
  na dvě (při rovnoběžném posunu přibude krátká volná hrana – schod). Sloučená stěna hranu převezme.
- **Kopie:** deska zkopírovaná i se stěnami jde za kopiemi stěn. Samotná deska (do jiného místa, podlaží
  nebo projektu) vazby na původní stěny nenese – naváže se dotykem tam, kde ho najde.
- **Obrys nejde spočítat** (hrany se po změně neprotnou nebo se obrys přetne): deska zůstane v posledním
  platném tvaru, program to ohlásí a vazbu nesmaže – po vrácení stěny zase jde s ní.

## Jak na to

1. Nakreslete stěny a desku (nástroj Deska, **S**) tak, aby hrany ležely na lících stěn – přichytávání
   to udělá samo. Nic dalšího se nenastavuje.
2. Klik na desku: v info boxu *Vazba obrysu* ukáže „navázáno 4 ze 4 hran na stěny“.
3. **Zrušit vazbu** odpojí všechny hrany (zámek – dotyk je znovu nenaváže); **Obnovit vazbu** je naváže
   podle dotyku. Jednu hranu odpojí nebo naváže na zvolenou stěnu příkaz `slab.setEdgeLink`.
4. Projekty uložené dřív se při otevření navážou podle dotyku samy; tvar desek se nezmění.

Zkus si to ve scéně [deska sleduje stěny](ukazka:deska-sleduje-steny): posuňte pravou stěnu – podlaha,
strop i terasa jdou s ní.

## Časté potíže

- *Deska stěnu nesleduje* – hrana se stěny nedotýká (mezera, šikmo, jen v rohu) nebo je odpojená. Dotaz
  `slab.edges` ukáže u každé hrany, co sleduje (*wall*, *free*, *detached*).
- Stěna nakreslená k desce hranu nenavázala – překryv po délce je menší než 100 mm (dotyk jen v rohu),
  stěna není rovnoběžná nebo je hrana odpojená. *Obnovit vazbu* nebo `slab.linkByContact` dotyk
  vyhledá znovu.

<!-- generuje: prikazy Deska -->
