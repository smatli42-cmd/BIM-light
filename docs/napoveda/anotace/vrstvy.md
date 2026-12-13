---
id: vrstvy
nazev: Vrstvy (hladiny) a kategorie
oddil: Anotace a pohledy
poradi: 12
skupiny: []
---
**Vrstvy** (v Archicadu *hladiny*) určují, co je v pohledu vidět a co jde vybrat. Jsou to **kategorie
a podkategorie** jako ve *Visibility/Graphics* v Revitu: *Stěny a sloupy › Stěny, Sloupy, Lehké obvodové
pláště*, *Nábytek › Skříně na míru, Předměty*, *Anotace › Značky řezů, Kóty, Výškové kóty, Popisky, Texty,
Čáry a šrafy*. Prvek do vrstvy nikdy nepřiřazuješ ručně – patří do ní podle toho, co je (stěna, kóta,
značka řezu…).

## Panel Vrstvy

- **▸ / ▾** rozbalí podkategorie, **Rozbalit vše / Sbalit** celý strom.
- **Oko u rodiče** skryje celou větev (děti si pamatují svůj stav). **◐** = část podkategorií je skrytá;
  klik na ◐ ukáže všechno.
- **Zámek** – vrstvu nejde vybrat ani upravit; zamčený rodič zamkne i děti.
- **Číslo** za názvem = kolik prvků podkategorie je v tomto podlaží; prázdné jsou šedé.
- **Modrá tečka** = vrstva je upravená jen v tomto pohledu (oproti stylu). **× Zrušit úpravy** vrátí styl.
- **Hledání** prohledá celý strom i skupiny anotací (najde i „řez“, „kót“, „hladina“, „popiska“).
- Ve **3D** okně je strom bez Anotací a skupin anotací.

## Normální, šedá, skrytá

Každý řádek stromu má **tři stavy** (zatím s `?flags=h1b`): **👁 Normální**, **◑ Šedá** a **– Skrytá** – jako
*Halftone* ve *Visibility/Graphics* Revitu. Šedá vrstva se kreslí **polotónem**: barva čar a výplně se
prolne s bílou, **tloušťka pera zůstane**. Hodí se jako podklad – stavba pod elektrem nebo nábytkem, nebo
na kontrolu, co do které vrstvy patří. Šedý rodič zešedne i podkategorie; stav patří kombinaci vrstev stylu,
nebo jen pohledu (modrá tečka), ne prvku. Sady **Elektro** a **Nábytek** mají stavbu šedou právě takhle
(◑ u kategorií, v Nábytku i *Značky řezů*); vzhled šedé si sada nese ve stylu. Vyber prvek a v info boxu
› *Zobrazení* uvidíš, která vrstva ho zešedla. Vyzkoušej na [ukázce šedé](ukazka:hladiny-sede).

## Dvě osy anotací

Kóta nebo značka řezu je vidět, když je vidět **její kategorie** (Anotace › Kóty…) **i její skupina
anotací** (dole v oddílu *Skupiny anotací*: Kóty a popisky – studie / DSP a PPS / PPS / nábytek, Řezy
a pohledy). Kategorie říká *co to je*, skupina *k čemu to patří*. Sada **Nábytek** tak skryje celou
kategorii **Výškové kóty**, značky řezů nechá.

## Řezy podle účelu

Každý řez má **Účel**: *Stavební*, *Nábytek* (výkresy pro truhláře) nebo *Zařizovací předměty* – jako
*Discipline* v Revitu. Značky řezů jsou podle něj ve třech podkategoriích *Anotace › Značky řezů ›
Stavební řezy / Řezy nábytku / Řezy zařizovacích předmětů*:

- Studie, Projekt a Elektro ukazují jen **stavební řezy**; Nábytek stavební i **řezy nábytku**. Řezy
  zařizovacích předmětů jsou zatím ve výchozích sadách skryté – zapneš je ve stylu nebo v pohledu.
- Řez nakreslený, když je zapnutá sada **Nábytek**, dostane účel Nábytek sám. Jinak volíš v info boxu
  nástroje Řez (*Účel: podle sady*), u hotového řezu v jeho info boxu (`section.setPurpose`).
- V **Obsahu › Řezy** jsou řezy seskupené podle účelu, jakmile projekt má i jiné než stavební.
- Každý účel má **vlastní řadu označení**: stavební řezy A, B, C… (řez nábytku je nepřeskočí), řezy
  nábytku N1, N2…, zařizovací předměty Z1, Z2…. Označení přepíšeš v info boxu řezu (*Označení*,
  `section.setMark`); výchozí název „Řez A“ se změní s ním. Stejné označení dvakrát v jedné řadě program
  dovolí, ale upozorní. Změna účelu dá řezu další volné označení nové řady.

V sadách **Nábytek** a **Elektro** se stěny kreslí **hrubě** – jen obrys bez hranic vrstev, aby výkres
truhláře nebo elektra nerušily skladby stěn. Mění se v *Nastavení zobrazení › styl › Stěny* (podle
předlohy / hrubá / střední / jemná).

Vyzkoušej na ukázce [kuchyně se stavebními řezy a řezy nábytku](ukazka:hladiny).

## Ovládání přes AI

AI přečte strom dotazem `layers.tree` (stav v pohledu, odkud je – pohled / styl, počty) a skrývá uzly
příkazem `view.setLayerStates` (`mode`: `normal` / `halftone` = šedá / `hidden`); kombinaci stylu mění `layerCombination.setStates`. Označení řezu mění
`section.setMark`, podrobnost stěn ve stylu `style.setOptions` › `categoryDetail`.

Související: [Styly a sady](napoveda:styly-sady), [Uložené pohledy](napoveda:ulozene-pohledy),
[Výkres interiéru](napoveda:vykres-interieru).
