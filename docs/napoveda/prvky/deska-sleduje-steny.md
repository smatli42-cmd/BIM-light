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
- **Smazaná stěna** nechá svou hranu v poslední poloze bez vazby. Rozdělená stěna drží hranu oběma
  částmi, sloučená stěna ji převezme.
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
- Nová stěna nakreslená k už hotové desce ji zatím nenaváže – použijte *Obnovit vazbu* nebo
  `slab.linkByContact` (automaticky to přijde v další etapě).

<!-- generuje: prikazy Deska -->
