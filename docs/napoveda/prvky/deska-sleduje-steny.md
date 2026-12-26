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

1. Nakreslete stěny a desku (nástroj Deska, **S**). Metoda určuje jen tvar – hrany, které leží na stěnách,
   se naváží samy:
   - **Mnohoúhelník / obdélník** – body po lících stěn (přichytávání pomůže).
   - **Podle stěn** – klikejte na stěny kolem desky a potvrďte Enterem, nebo **Shift+klik na stěnu**: deska
     vznikne rovnou po celém obvodu prostoru (strana stěny, na kterou kliknete). V info boxu předem zvolte,
     po které čáře stěn obrys povede (*vnitřní líc, hrana jádra, osa stěny, vnější líc*) a případné odsazení
     do desky.
   - **Podle místnosti** – klik do místnosti. Funkci desky (podlaha, nosná deska, strop podkroví) určuje
     zvolený typ.
2. Klik na desku: u navázaných hran je **řetízek**, u odpojených přeškrtnutý; info box *Vazba obrysu* ukáže
   „navázáno 4 ze 4 hran na stěny“. Klik do plochy místnosti vybere rovnou desku (místnost se vybírá jen za popisku).
3. **Jedna hrana:** klik na řetízek ji odpojí, klik na přeškrtnutý vazbu obnoví. Čáru stěny
   a odsazení změníte v info boxu *Vazba obrysu*: klikněte do vybrané desky těsně u hrany, nebo hranu vyberte
   v poli **Hrana** (ve výkresu se zvýrazní) a nastavte **Čára stěny** (*vnitřní líc … vnější líc*)
   a **Odsazení do desky**; *Navázat na jinou stěnu…* pak čeká klik na stěnu. Pravé tlačítko na hraně nabízí totéž.
4. **Celá deska:** *Zrušit vazbu* odpojí všechny hrany (zámek – dotyk je znovu nenaváže), *Obnovit vazbu*
   naváže odpojené hrany podle dotyku; ručně navázané hrany nechá být.

Zkus si to ve scéně [ovládání hran desky](ukazka:deska-ovladani-hran) a
[deska sleduje stěny](ukazka:deska-sleduje-steny): posuňte stěnu – desky jdou s ní.

## Časté potíže

- *Deska stěnu nesleduje* – hrana se stěny nedotýká (mezera, šikmo, jen v rohu) nebo je odpojená. Dotaz
  `slab.edges` ukáže u každé hrany, co sleduje (*wall*, *free*, *detached*).
- Stěna nakreslená k desce hranu nenavázala – překryv po délce je menší než 100 mm (dotyk jen v rohu),
  stěna není rovnoběžná nebo je hrana odpojená. *Obnovit vazbu* nebo `slab.linkByContact` dotyk
  vyhledá znovu.
- *Spodek stěny sjel pod ±0 podlaží* – stěna stojí na nosné desce: leží-li deska do 300 mm pod spodkem stěny a
  pod její osou z obou stran, stěna k ní sahá (mezera patří skladbě podlahy). Deska končící přesně na ose
  stěny (obrys po ose) spodek ani vršek nemění.
- *Hranu desky v půdorysu nevidím* – vede pod stěnou, ta ji zakrývá (v dveřním otvoru vidět je). Vyberte desku,
  obrys se ukáže celý.
- *Příčka se neposunula se stěnou* – její konec na stěnu není napojený (např. byla nakreslená dřív než
  stěna). Přetáhněte konec příčky znovu na líc stěny.

<!-- generuje: prikazy Deska -->
